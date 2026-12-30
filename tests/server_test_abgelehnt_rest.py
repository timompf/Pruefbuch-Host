"""Abgelehnte Änderungen an vorhandenen Einträgen und abgelehnte Dateien (31.12.2026): nichts geht verloren. Änderungen stehen je Feld unter Konflikte;
Fotos und Dateien ohne Berechtigung hebt der Server auf, ab Projektleiter ansehen, übernehmen, verwerfen. Nur erfundene Testdaten.
Aufruf: python tests/server_test_abgelehnt_rest.py"""
import json, os, sys
from urllib.parse import urlencode
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, warte

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:500])


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    A, T, P, B = U.A, U.tok["tom"], U.tok["paula"], U.tok["bob"]
    H = U.host
    liste = lambda tok=A, ds=None: [z for z in req(H, "/api/konflikte", None, tok)[1]["liste"] if ds is None or z["datensatz"] == ds]
    datei = lambda fid: os.path.join(U.tmp, "daten", "dateien", fid[:2], fid)

    def rechte(login, r):
        s, x = req(H, "/api/benutzer/" + U.id[login], {"rechte": r}, A, "PUT"); assert s == 200, x

    def hoch(tok, fid, name="foto.jpg", roh=b"\xff\xd8erfunden", basis=None, **q):
        return req(basis or H, "/api/dateien?" + urlencode(dict({"id": fid, "name": name, "anlage": "a1", "kat": "Foto"}, **q)), None, tok, "POST", roh=roh)

    # ---- Änderung an einem vorhandenen Eintrag: Recht fehlt inzwischen
    U.sync(H, A, {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "alt", "status": "Beauftragt", "techniker": "Tom Tech"}})
    rechte("tom", {"taetig": ["wartung"]})
    v = U.hol(H, A, "au1")["v"]
    x = U.sync(H, T, {"id": "au1", "art": "auftrag", "basis": v, "felder": {"titel": "neu vom Techniker", "status": "Beauftragt"}})
    L = liste(ds="au1")
    pruefe(x["fehler"][0]["code"] == 403 and x["fehler"][0].get("aufgehoben") == "aenderung", "Änderung abgelehnt, mit Kennzeichen", x["fehler"])
    pruefe([z["feld"] for z in L] == ["titel"] and json.loads(L[0]["verworfen"]) == "neu vom Techniker" and "Tom Tech" in L[0]["von"] and "nicht freigegeben" in L[0]["von"], "nur das geänderte Feld, mit Absender und Grund", L)
    pruefe(U.hol(H, A, "au1")["d"]["titel"] == "alt", "am Server bleibt der bisherige Wert")
    U.sync(H, T, {"id": "au1", "art": "auftrag", "basis": v, "felder": {"titel": "neu vom Techniker"}})
    pruefe(len(liste(ds="au1")) == 1, "erneut gesendet: nicht doppelt")
    x = U.sync(H, T, {"id": "au1", "art": "auftrag", "basis": v, "felder": {"titel": "alt"}})
    pruefe(not x["fehler"][0].get("aufgehoben") and len(liste(ds="au1")) == 1, "ohne Unterschied zum Server: nichts aufzuheben", x["fehler"])
    lang = "x" * 250000
    U.sync(H, T, {"id": "au1", "art": "auftrag", "basis": v, "felder": {"text": lang}})
    pruefe([json.loads(z["verworfen"]) for z in liste(ds="au1") if z["feld"] == "text"] == [lang], "langer Text ungekürzt")

    # ---- ungültiger Wert (400), Löschen, Löschantrag, falsche Art
    x = U.sync(H, A, {"id": "au1", "art": "auftrag", "basis": v, "felder": {"pausiert": "vielleicht"}})
    pruefe(x["fehler"][0]["code"] == 400 and [z for z in liste(ds="au1") if z["feld"] == "pausiert"], "ungültiger Wert aufgehoben", x["fehler"])
    vor = len(liste())
    U.sync(H, T, {"id": "au1", "art": "auftrag", "basis": v, "weg": True, "felder": {}})
    U.sync(H, T, {"id": "au1", "art": "notiz", "basis": v, "felder": {"text": "falsche Art"}})
    pruefe(len(liste()) == vor, "abgelehntes Löschen und fremde Kennung heben nichts auf")

    # ---- Datei ohne Berechtigung: aufheben, ansehen, übernehmen
    rechte("tom", {"anlagen": ["a1"]})
    s, x = hoch(T, "fx1", anlage="a2", bezug="vorgang:e1", meta=json.dumps({"titel": "Melder 7"}))
    L = liste(ds="fx1")
    pruefe(s == 403 and x.get("aufgehoben") is True and len(L) == 1 and L[0]["feld"] == "_datei" and L[0]["von"] == "Tom Tech", "Foto abgelehnt und aufgehoben", (s, x, L))
    pruefe(not req(H, "/api/dateien?anlage=a2", None, A)[1]["liste"] and req(H, "/api/dateien/fx1", None, A)[0] == 404, "steht nicht bei der Anlage")
    s, x = hoch(T, "fx1", roh=b"anders", anlage="a2")
    pruefe(s == 403 and len(liste(ds="fx1")) == 1 and open(datei("fx1"), "rb").read() == b"\xff\xd8erfunden", "erneut gesendet: Inhalt bleibt, nicht doppelt")
    i = L[0]["id"]
    s, b = req(H, "/api/konflikte/%d/datei" % i, None, P); pruefe(s == 200 and b == b"\xff\xd8erfunden", "Projektleiterin sieht das Foto", s)
    s, b = req(H, "/api/konflikte/%d/datei" % i, None, T); pruefe(s == 403, "Techniker nicht", s)
    pruefe(not [z for z in req(H, "/api/konflikte?marken=1", None, A)[1]["liste"] if z["datensatz"] == "fx1"], "keine Marke")
    s, x = req(H, "/api/konflikte/%d/uebernehmen" % i, {}, P)
    F = req(H, "/api/dateien?anlage=a2", None, A)[1]["liste"]
    pruefe(s == 200 and len(F) == 1 and F[0]["von"] == "Tom Tech" and F[0]["bezug"] == "vorgang:e1" and F[0]["kat"] == "Foto" and F[0]["meta"].get("titel") == "Melder 7", "übernommen, mit Angaben und Urheber", (s, x, F))
    pruefe(req(H, "/api/dateien/fx1", None, A)[1] == b"\xff\xd8erfunden" and not liste(ds="fx1"), "Inhalt da, Konflikt erledigt")
    pruefe(hoch(T, "fx1", anlage="a2")[0] == 403 and not liste(ds="fx1"), "später erneut gesendet: kein neuer Konflikt")

    # ---- eingeschränkte Sicht, Verwerfen, Aufräumen nach der Frist
    hoch(T, "fx2", anlage="a2"); i = liste(ds="fx2")[0]["id"]
    rechte("paula", {"anlagen": ["a1"]})
    pruefe(not liste(P, "fx2") and req(H, "/api/konflikte/%d/datei" % i, None, P)[0] == 403 and req(H, "/api/konflikte/%d/uebernehmen" % i, {}, P)[0] == 403, "eingeschränkte Sicht: weder sehen noch übernehmen")
    rechte("paula", {})
    s, _ = req(H, "/api/konflikte/%d" % i, None, P, "POST")
    pruefe(s == 200 and not liste(ds="fx2") and os.path.exists(datei("fx2")), "verworfen: Inhalt bleibt bis zum Ende der Frist")
    c = U.hostdb(); c.execute("UPDATE konflikte SET erledigt_am='2026-01-01T00:00:00' WHERE erledigt=1"); c.commit(); c.close()
    import subprocess
    r = subprocess.run([sys.executable, "-c", "import sys; sys.path[:0]=['.','lib']\nimport server as S\nS.cfg.update(S.STANDARD); S.cfg['daten']='daten'; S.db_start(); S.papierkorb_leeren()"], cwd=U.tmp, capture_output=True, text=True)
    pruefe(r.returncode == 0 and not os.path.exists(datei("fx2")) and os.path.exists(datei("fx1")), "nach 90 Tagen entfernt, die übernommene bleibt", r.stderr[-400:])

    # ---- was der Server nicht aufheben darf: Dateityp, Firmenvorlage, zu groß
    for t, q in (("Dateityp", {"name": "x.exe", "anlage": "a2"}), ("Firmenvorlage", {"name": "l.png", "anlage": "vorlagen", "bezug": "vorlage:logo"})):
        s, x = hoch(T, "fx9", **q)
        pruefe(s in (400, 403) and not x.get("aufgehoben") and not liste(ds="fx9") and not os.path.exists(datei("fx9")), t + ": nicht am Server aufgehoben", (s, x))

    # ---- gekoppeltes Gerät: Recht am Server inzwischen entzogen
    rechte("bob", {"anlagen": ["a3"]})
    G = U.koppeln("laptop", "bob"); g = U.url("laptop"); U.jetzt("laptop", G)
    U.stopp("host")
    s, x = hoch(G, "fx3", basis=g, anlage="a3"); assert s == 200, x
    U.start_host(); U.admin_neu(); A = U.A
    rechte("bob", {"anlagen": ["a1"]})
    U.jetzt("laptop", G); warte(lambda: liste(A, "fx3"), 20)
    L = liste(A, "fx3")
    pruefe(len(L) == 1 and L[0]["von"].startswith("Bob Bau · "), "Foto vom Gerät am Server aufgehoben", L)
finally:
    U.ende()
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
