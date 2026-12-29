"""Servertests Version 1.7.0: Aufträge mit mehreren Anlagen (B1), Buchungen und Lieferscheine (B4/B5), Pläne (C1), Marker und Messpunkte,
Firmenlogo (E2). Gerüst wie tests/sicherheit_test.py. Aufruf: python tests/server_test_v16.py"""
import os, sys, json, base64, shutil, subprocess, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def sync_roh(U, tok, *aend):
    return req(U.host, "/api/sync", {"aenderungen": list(aend)}, tok)


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "bob"))
    # tom sieht nur a1, bob alles
    # Kette Stufe 1 (18.12.2026): „Aufträge anlegen und ändern“ gilt für Techniker nur noch, wenn es ausdrücklich eingetragen ist
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a1"], "taetig": ["auftraege", "wartung", "inspektion", "inbetriebnahme", "instandsetzung", "errichtung", "abnahme", "uebergabe", "revision", "maengel", "mail"]}}, U.A, "PUT")
    U.tok["tom"] = req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[1]["token"]
    # ---------------- B1: Auftrag mit mehreren Anlagen
    U.sync(U.host, U.A, {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-1", "titel": "Erweiterung", "datum": "2026-12-08"}},
           {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2", "titel": "nur a1", "datum": "2026-12-08"}})
    s, x = sync_roh(U, U.tok["tom"], {"id": "au1", "art": "auftrag", "basis": 99, "felder": {"titel": "geändert"}})
    pruefe(s == 200 and x["fehler"] and x["fehler"][0]["code"] == 403, "Techniker ohne Recht an Anlage 2 kann den Auftrag mit Anlage 2 nicht ändern", x)
    s, x = sync_roh(U, U.tok["tom"], {"id": "au2", "art": "auftrag", "basis": 99, "felder": {"titel": "geändert"}})
    pruefe(s == 200 and not x["fehler"], "Auftrag nur mit eigener Anlage änderbar", x)
    s, x = sync_roh(U, U.tok["tom"], {"id": "au2", "art": "auftrag", "basis": 99, "felder": {"anlagen": ["a1", "a3"]}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "fremde Anlage nicht hinzufügbar", x)
    s, x = sync_roh(U, U.tok["tom"], {"id": "au3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-3", "titel": "neu", "datum": "2026-12-08"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "neuer Auftrag mit fremder zweiter Anlage abgelehnt", x)
    # bob (alle Anlagen) – Auftrag mit a3 zuerst, a1 als zweite: tom sieht ihn
    U.sync(U.host, U.A, {"id": "au4", "art": "auftrag", "basis": 0, "felder": {"anlage": "a3", "anlagen": ["a3", "a1"], "nummer": "A-4", "titel": "zweite Anlage a1", "datum": "2026-12-08"}})
    ids = {e["id"] for e in req(U.host, "/api/sync?seit=0", None, U.tok["tom"])[1].get("eintraege", [])}
    pruefe("au4" in ids and "au1" in ids, "Auftrag erscheint bei jeder seiner Anlagen (auch als zweite Anlage)", sorted(ids))
    if os.environ.get("V16_TEIL") == "B1":
        raise SystemExit
    # ---------------- B4/B5: Buchungen und Lieferscheine
    req(U.host, "/api/benutzer", {"login": "ben", "name": "Ben Nutzer", "rolle": "Benutzer", "passwort": "start12345"}, U.A)
    tb = req(U.host, "/api/anmelden", {"login": "ben", "passwort": "start12345"})[1]["token"]
    tb = req(U.host, "/api/passwort", {"alt": "start12345", "neu": "bengeheim12"}, tb)[1]["token"]
    s, x = sync_roh(U, tb, {"id": "bu0", "art": "buchung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "typ": "stunde", "datum": "2026-12-08", "techniker": "Ben", "std": 2}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 403, "Rolle „Benutzer“ darf keine Buchung schreiben", x)
    # seit 21.12.2026 buchen Techniker nur an Aufträgen, für die sie zuständig sind – hier geht es um den Abgleich, also das Recht „an allen Aufträgen buchen“
    sync_roh(U, U.A, {"id": "rollenrechte", "art": "einstellung", "basis": 999, "felder": {"Techniker": {"verw": ["buchen"]}}})
    s, x = sync_roh(U, U.tok["tom"], {"id": "bu1", "art": "buchung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "typ": "stunde", "datum": "2026-12-08", "techniker": "Tom Tech", "std": 7.5}})
    pruefe(not x.get("fehler"), "Techniker darf Buchung schreiben", x)
    # zwei Geräte offline: je eine Buchung am selben Auftrag → beide vorhanden
    sync_roh(U, U.tok["tom"], {"id": "bu2", "art": "buchung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "typ": "lieferung", "datum": "2026-12-08", "pid": "p0", "menge": 2}})
    sync_roh(U, U.tok["bob"], {"id": "bu3", "art": "buchung", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "typ": "lieferung", "datum": "2026-12-08", "pid": "p0", "menge": 3}})
    alle = [e for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"] if e["art"] == "buchung"]
    pruefe({e["id"] for e in alle} >= {"bu1", "bu2", "bu3"}, "zwei Geräte buchen am selben Auftrag: keine verlorenen Buchungen", [e["id"] for e in alle])
    s, x = sync_roh(U, U.tok["tom"], {"id": "ls1", "art": "lieferschein", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "nummer": "LS-77", "datum": "2026-12-08"}})
    pruefe(not x.get("fehler"), "Lieferschein speicherbar", x)
    s, x = sync_roh(U, U.tok["tom"], {"id": "bu9", "art": "buchung", "basis": 0, "felder": {"anlage": "a2", "auftrag": "au1", "typ": "stunde", "datum": "2026-12-08", "std": 1}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 403, "Buchung an fremder Anlage abgelehnt", x)
    if os.environ.get("V16_TEIL") == "B5":
        raise SystemExit
    # ---------------- C1: Planbibliothek (PDF-Seiten als Bilder)
    hier = os.path.dirname(os.path.abspath(__file__))
    pdf = open(os.path.join(hier, "beispieldaten", "plan_2seiten.pdf"), "rb").read()
    s, x = req(U.host, "/api/plan/seiten?anlage=a1&name=Grundriss.pdf", None, U.tok["tom"], "POST", roh=pdf)
    if shutil.which("gs") or shutil.which("gswin64c"):
        pruefe(s == 200 and len(x.get("seiten", [])) == 2, "2-seitige PDF ergibt zwei Seitenbilder", (s, x))
    else:
        pruefe(s in (422, 501) and "Ghostscript" in (x.get("fehler") or ""), "ohne Ghostscript klare Fehlermeldung statt Absturz", (s, x))
    sys.path.insert(0, os.path.join(os.path.dirname(hier), "lib")); import pdfwandler
    pdfwandler.EIGEN["gs"] = "/nicht/vorhanden/gs"
    try:
        pdfwandler.pdf_seiten(pdf); pruefe(False, "ohne Ghostscript: KeinGhostscript")
    except pdfwandler.KeinGhostscript as e:
        pruefe("Ghostscript" in str(e), "ohne Ghostscript klare Fehlermeldung statt Absturz")
    png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
    s, x = req(U.host, "/api/plan/seiten?anlage=a1&name=Bild.png", None, U.tok["tom"], "POST", roh=png)
    pruefe(s == 200 and len(x.get("seiten", [])) == 1, "Bild (PNG) ergibt eine Seite", (s, x))
    s, x = req(U.host, "/api/plan/seiten?anlage=a2&name=Bild.png", None, U.tok["tom"], "POST", roh=png)
    pruefe(s == 403, "Plan an fremder Anlage abgelehnt", (s, x))
    # Melder erkennen (23.12.2026): Texte der PDF mit ihrer Lage, beim Hochladen und nachträglich
    pdfwandler.EIGEN["gs"] = ""
    from helfer.plan_pdf import plan_pdf, MELDER
    beschriftet = plan_pdf([MELDER, [(421, 297.5, "2/1", 10)], []])
    if pdfwandler.gs_pfad():
        s, x = req(U.host, "/api/plan/seiten?anlage=a1&name=Melder.pdf", None, U.tok["tom"], "POST", roh=beschriftet)
        T = x.get("texte") or []
        w = {t[0]: t for t in (T[0]["t"] if T else [])}
        pruefe(s == 200 and len(T) == 3 and {"1/1", "001/003", "5/2 DKM", "DKM"} <= set(w) and T[2]["t"] == [], "Beschriftungen je Seite gelesen, leere Seite bleibt leer", (s, T))
        pruefe(abs(w["1/1"][1] - 156 / 842) < 0.01 and abs(w["1/1"][2] - (595 - 423) / 595) < 0.01 and T[1]["t"][0][:1] == ["2/1"] and abs(T[1]["t"][0][2] - 0.495) < 0.01, "Lage relativ zur Seite", (w.get("1/1"), T[1]))
        s, y = req(U.host, "/api/plan/texte?anlage=a1", None, U.tok["tom"], "POST", roh=beschriftet)
        pruefe(s == 200 and [[t[0] for t in q["t"]] for q in y["texte"]] == [[t[0] for t in q["t"]] for q in T] and abs(y["texte"][0]["t"][0][1] - T[0]["t"][0][1]) < 0.005, "nachträglich gelesen: dieselben Texte an derselben Stelle", y)
        # Leerzeichen zwischen den Zeichen oder nicht, auch wenn Gruppe, Trenner und Nummer einzeln gezeichnet sind (Rückmeldung vom 24.12.2026)
        stuecke = [q for i, g in enumerate((0, 3, 6, 9, 12)) for q in ((60, 500 - i * 30, "4", 9), (65 + g, 500 - i * 30, "/-"[i % 2], 9), (68 + 2 * g, 500 - i * 30, str(20 + i), 9))]
        s, y = req(U.host, "/api/plan/texte?anlage=a1", None, U.tok["tom"], "POST", roh=plan_pdf([stuecke + [(60, 100, "3   -   7", 9), (300, 100, "5/1", 9), (320, 100, "5/2", 9)]]))
        t = [q[0] for q in y["texte"][0]["t"]]
        pruefe([q.replace(" ", "") for q in t[:5]] == ["4/20", "4-21", "4/22", "4-23", "4/24"] and t[5:] == ["3 - 7", "5/1", "5/2"], "einzeln gezeichnete Stücke zusammengesetzt, benachbarte Beschriftungen getrennt", t)
    if pdfwandler.gs_pfad():   # Scan ohne Text (29.12.2026): feinere Seitenbilder, damit das Gerät die Nummern lesen kann; mit Text bleibt es bei 110 dpi
        from helfer.plan_pdf import scan_pdf
        scan = scan_pdf(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "plan_schilder.png"), "rb").read())
        s, x = req(U.host, "/api/plan/seiten?anlage=a1&name=Scan.pdf", None, U.tok["tom"], "POST", roh=scan)
        bild = req(U.host, "/api/dateien/" + x["seiten"][0], None, U.tok["tom"])[1] if s == 200 else b""
        pruefe(s == 200 and len(x["seiten"]) == 1 and bild[:2] == b"\xff\xd8", "Scan: Seite als feines JPEG", (s, x, str(bild)[:80]))
        g = pdfwandler.pdf_seiten_fein(scan, [(842, 595)]); g0 = pdfwandler.pdf_seiten_fein(scan, [(842, 595)] * 21)
        pruefe(len(g) == 1 and g0 == [], "über 20 Seiten bleibt es bei der groben Auflösung")
    nit = lambda *t: pdfwandler.nummern_im_text([{"r": 1, "t": [[x, 0.1, 0.1, 0.01] for x in t]}, {}])
    pruefe(nit("3/12", "3 - 13", "4/1") and nit("K 3A/2", "K 3B/2", "3A.4") and nit("MG 1/2", "MG 1/3", "MG 1/4"), "Beschriftungen wie 3/12 und K 3A/2 im Text erkannt")
    pruefe(not nit("Flur", "Lager") and not nit("29.12.2026", "1.4.2026", "M 1/100", "1/50", "Tel. 0123/45678", "2.01", "1.25", "0.80", "3/12"), "Schriftfeld (Datum, Maßstab, Telefon) und Maße zählen nicht")
    s, x = req(U.host, "/api/plan/texte?anlage=a1", None, U.tok["tom"], "POST", roh=png)
    pruefe(s == 422 and "PDF" in x.get("fehler", ""), "Beschriftungen lesen: Bild abgelehnt", (s, x))
    s, x = req(U.host, "/api/plan/texte?anlage=a2", None, U.tok["tom"], "POST", roh=beschriftet)
    pruefe(s == 403, "Beschriftungen lesen an fremder Anlage abgelehnt", (s, x))
    for art in ("plan", "marker", "messpunkt"):
        s, x = sync_roh(U, U.tok["tom"], {"id": art + "1", "art": art, "basis": 0, "felder": {"anlage": "a1", "name": "x"}})
        pruefe(not x.get("fehler"), "Datensatzart %s speicherbar" % art, x)
    if os.environ.get("V16_TEIL") == "C1":
        raise SystemExit
    # ---------------- E2: Firmenlogo nur vom Administrator
    s, x = req(U.host, "/api/dateien?anlage=vorlagen&name=logo.png&kat=Vorlage&bezug=vorlage:logo", None, U.tok["tom"], "POST", roh=png)
    pruefe(s == 403, "Techniker darf das Firmenlogo nicht ablegen", (s, x))
    s, x = req(U.host, "/api/dateien?anlage=vorlagen&name=logo.png&kat=Vorlage&bezug=vorlage:logo", None, U.A, "POST", roh=png)
    pruefe(s == 200, "Administrator legt das Firmenlogo ab", (s, x))
    # ---------------- Review-Fix 5: Dokument-PDF lädt keine lokalen Dateien oder Netzadressen
    import tempfile as _tf
    geheim = os.path.join(_tf.mkdtemp(), "geheim.txt"); open(geheim, "w").write("STRENGGEHEIM4711")
    bh = pdfwandler.html_bereinigen('<html><head><base href="file:///"><meta http-equiv="refresh" content="0;url=file:///etc/passwd"></head><body onload="x()"><iframe src="file://%s"></iframe><img src="file://%s"><object data="x"></object><script>1</script><a href="http://127.0.0.1/">a</a><div style="background:url(file:///etc/passwd)">t</div><img class="logo" src="data:image/png;base64,AAAA"></body></html>' % (geheim, geheim))
    pruefe(not re.search(r"<iframe|<script|<object|<base|refresh|onload|file:|http://", bh, re.I) and "data:image/png;base64,AAAA" in bh and "Content-Security-Policy" in bh, "HTML für die PDF bereinigt (keine Frames, Skripte, Datei- oder Netzadressen; CSP)", bh[:300])
    pdfwandler.EIGEN["gs"] = ""
    s, x = req(U.host, "/api/dokument/pdf?anlage=a1&name=Test", None, U.tok["tom"], "POST", roh=('<html><body><p>SICHTBAR</p><iframe src="file://%s"></iframe><object data="file://%s" type="text/plain"></object></body></html>' % (geheim, geheim)).encode())
    if s == 200:
        import urllib.request
        rq = urllib.request.Request(U.host + "/api/dateien/" + x["id"], headers={"Authorization": "Bearer " + U.tok["tom"]})
        pdfb = urllib.request.urlopen(rq, timeout=60).read()
        tf = os.path.join(_tf.mkdtemp(), "d.pdf"); open(tf, "wb").write(pdfb)
        gefunden = pdfb[:5] == b"%PDF-"
        txt = subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=txtwrite", "-sOutputFile=-", tf], capture_output=True, text=True).stdout if shutil.which("gs") else ""
        pruefe("SICHTBAR" in txt or not shutil.which("gs"), "Text der PDF lesbar (Prüfung aussagekräftig)", txt[:200])
        pruefe(gefunden and "STRENGGEHEIM" not in txt, "Dokument-PDF enthält keine lokale Datei", txt[:200])
        # Liste 13.12.2026 (D7): Plan unter Dokumente ablegen – die PDF bekommt die Kategorie „Plan“; andere Angaben bleiben „Dokumentation“
        s2, x2 = req(U.host, "/api/dokument/pdf?anlage=a1&name=Grundriss&kat=Plan&bezug=plan:p1", None, U.tok["tom"], "POST", roh=b"<html><body><p>PLAN</p></body></html>")
        s3, x3 = req(U.host, "/api/dokument/pdf?anlage=a1&name=Sonst&kat=Vertrag", None, U.tok["tom"], "POST", roh=b"<html><body><p>X</p></body></html>")
        s4, dl = req(U.host, "/api/dateien?anlage=a1", None, U.tok["tom"])
        kat = {d["id"]: d.get("kat") for d in (dl if isinstance(dl, list) else dl.get("liste", []))}
        pruefe(s2 == 200 and s3 == 200 and kat.get(x2["id"]) == "Plan" and kat.get(x3["id"]) == "Dokumentation" and kat.get(x["id"]) == "Dokumentation", "PDF-Ablage mit kat=Plan landet in der Kategorie „Plan“, sonst „Dokumentation“", [kat.get(x2.get("id")), kat.get(x3.get("id")), str(dl)[:200]])
        # Lastenheft 16.12.2026 (2.6): neue PDF desselben Dokuments (nach einer nachgeholten Unterschrift) ersetzt die vorige
        s5, x5 = req(U.host, "/api/dokument/pdf?anlage=a1&name=Prot&bezug=dokument:d77", None, U.tok["tom"], "POST", roh=b"<html><body><p>A</p></body></html>")
        s6, x6 = req(U.host, "/api/dokument/pdf?anlage=a1&name=Prot&bezug=dokument:d77", None, U.tok["tom"], "POST", roh=b"<html><body><p>B</p></body></html>")
        s7, dl = req(U.host, "/api/dateien?anlage=a1", None, U.tok["tom"])
        ids = [d["id"] for d in (dl if isinstance(dl, list) else dl.get("liste", []))]
        pruefe(s5 == 200 and s6 == 200 and x6["id"] in ids and x5["id"] not in ids and x2["id"] in ids, "neue PDF eines Dokuments ersetzt die vorige, andere bleiben", (s5, s6))
    else:
        pruefe(s == 422, "ohne PDF-Wandler klare Meldung", (s, x)); print("   PDF-Antwort:", s, x)
except SystemExit:
    pass
finally:
    U.ende()
print("Servertests 1.7.0: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
