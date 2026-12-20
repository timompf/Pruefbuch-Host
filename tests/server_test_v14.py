"""Servertests Version 1.4 (Nachbau Service Assistant v87–v89): Revisionen der Protokolle, interne Auftragsnummern, Tätigkeiten je Einsatzart
und je Hersteller, Auswahl des Geräts beim Abgleich, Kennungssuche, Pläne als PDF, Mail-Versand mit Postausgang und Versandnachweis.
Aufruf: python tests/server_test_v14.py"""
import json, os, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time, urllib.request, urllib.error

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
tmp = tempfile.mkdtemp()
for x in ("server.py", "lib", "web"):
    (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(tmp, x))


def frei():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


PORT, SMTP_PORT = frei(), frei()
json.dump({"adresse": "127.0.0.1", "port": PORT, "https_port": 0, "mail_takt_min": 1}, open(os.path.join(tmp, "einstellungen.json"), "w"))
proc = subprocess.Popen([sys.executable, "server.py"], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
URL = "http://127.0.0.1:%d" % PORT
ok = 0
POST = []          # empfangene Mails: (von, [an], daten)


class Smtp(socketserver.StreamRequestHandler):
    """Sehr kleiner SMTP-Testserver (ohne Verschlüsselung, ohne Anmeldung)."""
    def handle(self):
        w = lambda t: (self.wfile.write((t + "\r\n").encode()), self.wfile.flush())
        w("220 test"); von, an = "", []
        while True:
            z = self.rfile.readline()
            if not z:
                return
            b = z.decode("utf-8", "replace").strip(); u = b.upper()
            if u.startswith("EHLO") or u.startswith("HELO"): w("250 test")
            elif u.startswith("MAIL FROM"): von = b[10:]; w("250 ok")
            elif u.startswith("RCPT TO"): an.append(b[8:].strip("<> ")); w("250 ok")
            elif u == "DATA":
                w("354 los"); daten = b""
                while True:
                    z = self.rfile.readline()
                    if z in (b".\r\n", b".\n", b""): break
                    daten += z
                POST.append((von, an, daten)); von, an = "", []; w("250 ok")
            elif u == "QUIT": w("221 bye"); return
            else: w("250 ok")


def req(pfad, daten=None, token=None, methode=None, roh=None):
    body = roh if roh is not None else (json.dumps(daten).encode() if daten is not None else None)
    r = urllib.request.Request(URL + pfad, data=body, method=methode or ("POST" if body is not None else "GET"))
    r.add_header("Content-Type", "application/octet-stream" if roh is not None else "application/json")
    if token:
        r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r) as x:
            b = x.read()
            return x.status, (json.loads(b) if x.headers.get_content_type() == "application/json" else b)
    except urllib.error.HTTPError as e:
        b = e.read()
        try:
            return e.code, json.loads(b)
        except ValueError:
            return e.code, b


def pruefe(bed, text, zeig=None):
    global ok
    if not bed:
        raise AssertionError("%s %s" % (text, zeig if zeig is not None else ""))
    ok += 1


def sync(token, *aend):
    s, x = req("/api/sync", {"aenderungen": list(aend)}, token)
    assert s == 200, (s, x)
    return x


def hol(token, rid):
    return req("/api/daten/" + rid, token=token)[1]


def konto(A, login, name, rolle, rechte=None):
    s, x = req("/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, A); assert s == 200, x
    bid = x["id"]
    s, x = req("/api/anmelden", {"login": login, "passwort": "start12345"}); assert s == 200, x
    s, x = req("/api/passwort", {"alt": "start12345", "neu": "geheim12345"}, x["token"]); assert s == 200, x
    if rechte is not None:
        s, y = req("/api/benutzer/" + bid, {"rechte": rechte}, A, "PUT"); assert s == 200, y
    return x["token"], bid


SIG = lambda ts: {"name": "T", "bild": "data:image/png;base64,AAAA", "ts": ts}
try:
    for _ in range(80):
        try:
            req("/api/status"); break
        except Exception:
            time.sleep(0.1)
    s, x = req("/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": "geheim123"}); A = x["token"]
    T, tid = konto(A, "tech", "Tom Tech", "Techniker")
    sync(A, {"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Kunde", "nr": "1"}},
         {"id": "o1", "art": "objekt", "basis": 0, "felder": {"kunde": "k1", "name": "Objekt", "kontakte": [{"name": "Herr Meier", "email": "meier@kunde.example", "haupt": True}]}},
         {"id": "a1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "kunde": "k1", "bez": "BMA 1", "typ": "BMA", "hersteller": "Hekatron", "modell": "Integral IP", "techniker": "Tom Tech", "qr": "ABCDEFGH234567AB"}},
         {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "kunde": "k1", "bez": "BMA 2", "typ": "BMA", "hersteller": "Esser", "techniker": "Ada Admin", "qr": "BBBBBBBB22222222"}})

    # ---------------------------------------------------------------- Revision einer Prüfung
    sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "jahr": 2026, "quartal": 4, "status": "laufend", "punkte": {"x": {"e": "Geprüft"}},
                                                                    "rev_nr": 7, "rev_log": [1]}})
    pruefe("rev_nr" not in hol(T, "p1")["d"], "Revisionsnummern kann ein Gerät nicht selbst setzen")
    sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("2026-12-01 10:00:00")}, "zustand": "Voll funktionsfähig"}})
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"punkte": {"x": {"e": "Defekt"}}}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "abgeschlossene Prüfung bleibt unveränderlich")
    s, k = req("/api/konflikte", token=A); pruefe(any(z["datensatz"] == "p1" and z["feld"] == "punkte" for z in k["liste"]), "abgelehnte Änderung am Protokoll ist als Konflikt aufgehoben")
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "laufend", "rev": {"grund": "Nachprüfung", "bem": "MG 3 nachgeprüft", "html": "<p>alt</p>", "basis": {"gefaelscht": 1}}}})
    pruefe(not x["fehler"], "Revision starten", x)
    p = hol(T, "p1")["d"]
    pruefe(p["status"] == "laufend" and p["rev"]["nr"] == 2 and p["rev"]["grund"] == "Nachprüfung" and p["rev"]["von"] == "Tom Tech", "Revision R02 läuft", p.get("rev"))
    pruefe(p["rev"]["basis"]["status"] == "abgeschlossen" and "gefaelscht" not in p["rev"]["basis"] and p["rev"]["sigAlt"] == ["2026-12-01 10:00:00"], "Sicherung der gültigen Fassung stammt vom Server")
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "weg": True, "felder": {}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "Prüfung in Revision lässt sich nicht löschen")
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgebrochen"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "Prüfung in Revision lässt sich nicht abbrechen")
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"punkte": {"x": {"e": "Defekt"}}, "rev": {"nr": 9}}})
    p = hol(T, "p1")["d"]; pruefe(not x["fehler"] and p["punkte"]["x"]["e"] == "Defekt" and p["rev"]["nr"] == 2, "in der Revision ändern; die Revisionsangaben ändert das Gerät nicht")
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen"}})
    pruefe(x["fehler"] and "neue Unterschrift" in x["fehler"][0]["fehler"], "Abschluss der Revision nur mit neuer Unterschrift", x)
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("2026-12-05 09:00:00")}}})
    p = hol(T, "p1")["d"]
    pruefe(not x["fehler"] and p["status"] == "abgeschlossen" and p.get("rev") is None and p["rev_nr"] == 2 and p["rev_log"][0]["grund"] == "Nachprüfung", "Revision abgeschlossen: R02", p.get("rev_log"))
    pruefe(p["rev_alt"][0]["nr"] == 1 and p["rev_alt"][0]["html"] == "<p>alt</p>", "frühere Fassung R01 bleibt erhalten")
    # zweite Revision und verwerfen
    sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "laufend", "rev": {"grund": "frei erfunden", "html": "<p>r2</p>"}}})
    p = hol(T, "p1")["d"]; pruefe(p["rev"]["nr"] == 3 and p["rev"]["grund"] == "", "dritte Fassung, unbekannte Begründung entfällt")
    sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"punkte": {"x": {"e": "Geprüft"}}, "neu_feld": "x"}})
    x = sync(T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"rev": {"verwerfen": True}}})
    p = hol(T, "p1")["d"]
    pruefe(not x["fehler"] and p["status"] == "abgeschlossen" and p.get("rev") is None and p["punkte"]["x"]["e"] == "Defekt" and "neu_feld" not in p and p["rev_nr"] == 2, "Verwerfen stellt die gültige Fassung her", p)
    # Rechte: Benutzer (nur lesen) darf keine Revision starten; ohne Tätigkeit „revision“ auch der Techniker nicht
    B, _ = konto(A, "leser", "Lea Leser", "Benutzer")
    x = sync(B, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "laufend", "rev": {}}}); pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "Benutzer startet keine Revision")
    T2, _ = konto(A, "tech2", "Tina Tech", "Techniker", {"taetig": ["wartung", "instandsetzung"], "taetigV": 2})
    x = sync(T2, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "laufend", "rev": {}}}); pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "ohne Tätigkeit „Revision“ keine Revision")

    # ---------------------------------------------------------------- Revision eines Einsatzes
    sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "instandsetzung", "titel": "Störung", "status": "offen", "arbeiten": "x"}})
    sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("t1"), "kunde": SIG("k1")}, "protokoll": "<p>e R01</p>"}})
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "offen", "rev": {"grund": "Anpassung", "html": "<p>e R01</p>"}}})
    e = hol(T, "e1")["d"]; pruefe(not x["fehler"] and e["status"] == "offen" and e["rev"]["nr"] == 2 and sorted(e["rev"]["sigAlt"]) == ["k1", "t1"], "Einsatz in Revision", e.get("rev"))
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "abgeschlossen", "arbeiten": "y", "protokoll": "<p>e R02</p>"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "alte Unterschrift zählt nicht")
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "abgeschlossen", "arbeiten": "y", "protokoll": "<p>e R02</p>", "unterschriften": {"techniker": SIG("t2")}}})
    e = hol(T, "e1")["d"]; pruefe(not x["fehler"] and e["rev_nr"] == 2 and e["arbeiten"] == "y" and e["rev_alt"][0]["html"] == "<p>e R01</p>", "Einsatz R02 abgeschlossen")
    x = sync(A, {"id": "e1", "art": "einsatz", "basis": 0, "weg": True, "felder": {}}); pruefe(x["fehler"], "abgeschlossener Einsatz wird nicht gelöscht")
    # ohne Verbindung begonnen, geändert, unterschrieben und abgeschlossen: kommt als eine Änderung an
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "abgeschlossen", "rev": {"grund": "Korrektur eines Eingabefehlers", "fertig": True}, "arbeiten": "z", "protokoll": "<p>e R03</p>", "unterschriften": {"techniker": SIG("t2")}}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "Revision in einem Zug: alte Unterschrift zählt nicht")
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "abgeschlossen", "rev": {"grund": "Korrektur eines Eingabefehlers", "fertig": True}, "arbeiten": "z", "protokoll": "<p>e R03</p>", "unterschriften": {"techniker": SIG("t3")}}})
    e = hol(T, "e1")["d"]; pruefe(not x["fehler"] and e["rev_nr"] == 3 and e["arbeiten"] == "z" and e["rev_alt"][1]["html"] == "<p>e R02</p>" and e.get("rev") is None and e["status"] == "abgeschlossen", "Revision in einem Zug: R03", [e.get("rev_nr"), e.get("rev_alt")])
    x = sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"status": "offen", "rev": {"grund": "Anpassung"}, "arbeiten": "mit Start geändert"}})
    e = hol(T, "e1")["d"]; pruefe(e["rev"]["nr"] == 4 and e["arbeiten"] == "mit Start geändert" and e["rev"]["basis"]["arbeiten"] == "z" and e["rev"]["html"] == "<p>e R03</p>", "Start mit Änderungen in einer Sendung")
    sync(T, {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"rev": {"verwerfen": True}}})
    pruefe(hol(T, "e1")["d"]["arbeiten"] == "z", "verworfen")

    # ---------------------------------------------------------------- interne Auftragsnummern
    sync(T, {"id": "u1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "IA26491001", "intern": True, "titel": "Störung"}})
    x = sync(T, {"id": "u2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "IA26491001", "intern": True, "titel": "Zweiter"}})
    pruefe(x["ergebnisse"][0]["d"]["nummer"] == "IA26490001", "doppelte interne Nummer: der Server vergibt die nächste freie", x["ergebnisse"][0]["d"]["nummer"])
    x = sync(T, {"id": "u3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "IA26491001", "intern": True}})
    pruefe(x["ergebnisse"][0]["d"]["nummer"] == "IA26490002", "… und zählt weiter")
    x = sync(T2, {"id": "u4", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "IA26492001", "intern": True}})
    pruefe(not x["fehler"], "interner Auftrag braucht die Tätigkeit „Aufträge“ nicht", x)
    x = sync(T2, {"id": "u5", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "4711"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "echter Auftrag ohne Tätigkeit abgelehnt")
    x = sync(T, {"id": "u1", "art": "auftrag", "basis": 0, "felder": {"nummer": "2026-100", "intern": False}})
    pruefe(not x["fehler"] and x["ergebnisse"][0]["d"]["intern"] is False, "interner Auftrag in echten Auftrag umgewandelt")

    # ---------------------------------------------------------------- Tätigkeiten je Einsatzart und je Hersteller/Fabrikat
    x = sync(T2, {"id": "e2", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "stoerung", "status": "offen"}}); pruefe(not x["fehler"], "Störungseinsatz erlaubt")
    x = sync(T2, {"id": "e3", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "abnahme", "status": "offen"}}); pruefe(x["fehler"] and "Sachverständigenabnahme" in x["fehler"][0]["fehler"], "Abnahme nicht freigegeben", x)
    # Teil F (19.12.2026): die Tätigkeit „Errichtung / Montage“ entfällt – frühere Errichtungen zählen zur Instandsetzung; die Abnahme heißt „Begleitung Sachverständigenabnahme“
    x = sync(T2, {"id": "e3a", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "errichtung", "status": "offen"}}); pruefe(not x["fehler"], "frühere Errichtung zählt zur Instandsetzung", x)
    s, i = req("/api/ich", token=T2); pruefe("errichtung" not in i["taetigkeiten"] and i["taetigkeiten"].get("abnahme") == "Begleitung Sachverständigenabnahme", "Tätigkeiten ohne Errichtung; Sachverständigenabnahme", i["taetigkeiten"])
    T3, _ = konto(A, "tech3", "Theo Tech", "Techniker", {"taetig": ["wartung", "einsaetze"]})      # Rechte aus Version 1.3
    x = sync(T3, {"id": "e4", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "abnahme", "status": "offen"}}); pruefe(not x["fehler"], "alte Rechte: „Einsätze“ deckt alle Einsatzarten")
    T4, _ = konto(A, "tech4", "Tara Tech", "Techniker", {"taetig": ["wartung", "inspektion"], "taetigV": 2, "taetigHer": {"Hekatron": ["inspektion"], "Hekatron|Integral IP": ["inbetriebnahme"]}})
    x = sync(T4, {"id": "p4", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "status": "laufend"}}); pruefe(x["fehler"], "Fabrikat-Regel: Wartung an Hekatron Integral IP gesperrt")
    x = sync(T4, {"id": "p5", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Inbetriebnahme", "status": "laufend"}}); pruefe(not x["fehler"], "Fabrikat-Regel: Inbetriebnahme erlaubt", x)
    x = sync(T4, {"id": "p6", "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Wartung", "status": "laufend"}}); pruefe(not x["fehler"], "anderer Hersteller: allgemeine Liste gilt", x)
    s, i = req("/api/ich", token=T); pruefe("revision" in i["taetigkeiten"] and "abnahme" in i["taetigkeiten"] and "rev_gruende" in i["server"], "neue Tätigkeiten und Vorgaben am Server")

    # ---------------------------------------------------------------- Auswahl des Geräts beim Abgleich, Kennung nachladen
    s, x = req("/api/sync?seit=0", token=A); alle = {e["id"] for e in x["eintraege"]}; sig0 = x["sicht"]
    pruefe({"a1", "a2"} <= alle and sig0 == "alle", "Administrator bekommt alles")
    s, x = req("/api/sync?seit=0&umfang=zugewiesen", token=A); ids = {e["id"] for e in x["eintraege"]}
    pruefe("a2" in ids and "a1" not in ids and "p1" not in ids and x["sicht"] != sig0, "Gerät lädt nur zugewiesene Anlagen (auch beim Administrator)", ids)
    s, x = req("/api/sync?seit=0&umfang=zugewiesen&plus=a1", token=A); ids = {e["id"] for e in x["eintraege"]}
    pruefe({"a1", "a2", "p1"} <= ids, "nachgeladene Anlage kommt dazu")
    s, x = req("/api/qr/ABCDEFGH234567AB", token=A); pruefe(s == 200 and x["anlage"] == "a1", "Kennung führt zur Anlage")
    s, x = req("/api/qr/serviceassistant://a/ABCDEFGH234567AB", token=A)
    s, x = req("/api/qr/ZZZZZZZZ22222222", token=A); pruefe(s == 404, "unbekannte Kennung")
    E, _ = konto(A, "eng", "Emil Eng", "Techniker", {"anlagen": ["a2"]})
    s, x = req("/api/qr/ABCDEFGH234567AB", token=E); pruefe(s == 404, "Kennung einer nicht freigegebenen Anlage bleibt unbekannt")
    s, x = req("/api/sync?seit=0&umfang=zugewiesen&plus=a1", token=E); pruefe("a1" not in {e["id"] for e in x["eintraege"]}, "„plus“ erweitert die Rechte nicht")
    s, x = req("/api/zugang", token=A); pruefe(s == 200 and isinstance(x["adressen"], list) and x["kennung"], "Zugangsdaten für den QR-Code")
    s, x = req("/api/zugang", token=T); pruefe(s == 200 and "ports" in x, "Serveradressen zum Koppeln für jedes Konto (seit 1.5.5)")

    # ---------------------------------------------------------------- Pläne als PDF
    PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
    from urllib.parse import urlencode
    q = lambda **k: "/api/dateien?" + urlencode(k)
    s, x = req(q(anlage="a1", name="plan.pdf", kat="Plan", meta=json.dumps({"nurPdf": True, "titel": "EG", "planart": "Plan"})), token=T, roh=b"kein pdf"); pruefe(s == 422, "Plan: nur PDF (Prüfung am Dateianfang)", x)
    s, x = req(q(anlage="a1", name="plan.pdf", kat="Plan", meta=json.dumps({"nurPdf": True, "klein": True, "titel": "EG", "planart": "Plan", "rev": "Index A"})), token=T, roh=PDF)
    pruefe(s == 200 and "vorher" in x and x["nachher"] <= x["vorher"], "Plan angenommen, Verkleinern gemeldet", x); plan1 = x["id"]
    s, x = req(q(anlage="a1", name="plan-b.pdf", kat="Plan", meta=json.dumps({"nurPdf": True, "titel": "EG", "ersetzt": plan1})), token=T, roh=PDF); plan2 = x["id"]
    s, x = req("/api/dateien?anlage=a1", token=T); L = {f["id"]: f for f in x["liste"]}
    pruefe(L[plan1]["meta"]["gueltig"] is False and L[plan1]["meta"]["ersetztDurch"] == plan2 and L[plan1]["meta"]["planart"] == "Plan", "neue Version ersetzt die alte", L[plan1]["meta"])

    # ---------------------------------------------------------------- Mail
    s, x = req("/api/mail/senden", {"an": "a@b.example", "betreff": "x", "text": "y"}, T); pruefe(s == 409, "ohne Einstellungen kein Versand")
    s, x = req("/api/mail/einstellungen", {"absender": "kein-absender", "server": "127.0.0.1"}, T, "PUT"); pruefe(s == 400, "ungültige Absenderadresse")
    s, x = req("/api/mail/einstellungen", {"absender": "tom@firma.example", "absender_name": "Tom Tech", "server": "127.0.0.1", "port": SMTP_PORT, "sicherheit": "keine", "passwort": "streng-geheim", "signatur": "Gruß Tom", "kopie_an_mich": True}, T, "PUT"); pruefe(s == 200, "Einstellungen gespeichert", x)
    s, x = req("/api/mail/einstellungen", token=T); pruefe(x["pw_gesetzt"] is True and "pw" not in x and "passwort" not in json.dumps(x) and "streng-geheim" not in json.dumps(x), "Passwort verlässt den Server nie", x)
    s, x = req("/api/mail/einstellungen", token=A); pruefe(not x.get("absender"), "Einstellungen gelten je Konto")
    s, x = req("/api/mail/vorschlag?anlage=a1", token=T); pruefe(x["empfaenger"][0]["email"] == "meier@kunde.example" and x["signatur"] == "Gruß Tom" and "BMA 1" in x["anlage"], "Empfängervorschlag aus dem Objekt", x)
    # Ausgangsserver nicht erreichbar → Postausgang
    s, x = req("/api/mail/senden", {"anlage": "a1", "an": "meier@kunde.example; zwei@kunde.example", "betreff": "Plan EG – BMA 1", "text": "Anbei.", "dateien": [plan2]}, T)
    pruefe(s == 202 and x["wartet"], "ohne Ausgangsserver: Postausgang", x)
    s, x = req("/api/mail/postausgang", token=T); pruefe(len(x["liste"]) == 1 and x["liste"][0]["namen"] == ["plan-b.pdf"], "Mail liegt im Postausgang", x)
    s, x = req("/api/mail/postausgang", token=A); pruefe(x["liste"] == [], "Postausgang je Konto")
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", SMTP_PORT), Smtp); threading.Thread(target=srv.serve_forever, daemon=True).start()
    s, x = req("/api/mail/postausgang/senden", {}, T); pruefe(x["gesendet"] == 1, "Postausgang gesendet", x)
    pruefe(len(POST) == 1 and set(POST[0][1]) == {"meier@kunde.example", "zwei@kunde.example", "tom@firma.example"} and b"plan-b.pdf" in POST[0][2], "Mail mit Anhang angekommen, Kopie an mich")
    s, x = req("/api/mail/postausgang", token=T); pruefe(x["liste"] == [], "Postausgang leer")
    s, x = req("/api/mail/versand?anlage=a1", token=T); pruefe(len(x["liste"]) == 1 and x["liste"][0]["status"] == "gesendet" and x["liste"][0]["dateien"] == [plan2], "Versandnachweis", x)
    s, x = req("/api/dateien?anlage=a1", token=T); pruefe([f for f in x["liste"] if f["id"] == plan2][0]["versand"]["an"].startswith("meier@"), "Versandnachweis am Dokument")
    s, x = req("/api/mail/test", {}, T); pruefe(s == 200 and len(POST) == 2, "Testmail")
    s, x = req("/api/mail/senden", {"anlage": "a1", "an": "kaputt", "betreff": "x", "text": "y"}, T); pruefe(s == 400, "ungültiger Empfänger")
    s, x = req("/api/mail/senden", {"anlage": "a2", "an": "a@b.example", "betreff": "x", "text": "y"}, E); pruefe(s == 409, "anderes Konto braucht eigene Einstellungen")
    s, st = req("/api/mail/einstellungen", token=T)
    s, x = req("/api/mail/senden", {"anlage": "a1", "an": "meier@kunde.example", "betreff": "Protokoll", "text": "Anbei.", "protokolle": [{"name": "Wartung Q4/2026", "html": "<!DOCTYPE html><html><body><h1>Protokoll</h1></body></html>", "bezug": "p1"}]}, T)
    if st["pdf"]:
        pruefe(s == 200 and b"Wartung Q4_2026.pdf" in POST[-1][2].replace(b"/", b"_") or b".pdf" in POST[-1][2], "Protokoll als PDF versendet", x)
    else:
        pruefe(s == 503, "ohne Browser am Server keine PDF-Umwandlung (verständliche Meldung)", x)
    s, x = req("/api/mail/senden", {"anlage": "a1", "an": "a@b.example", "betreff": "x", "text": "y"}, T2)
    pruefe(s in (403, 409), "Mail-Versand ohne Tätigkeit „mail“ bzw. ohne Einstellungen abgelehnt")
    for p_, d_ in (("/api/mail/senden", [1]), ("/api/mail/einstellungen", "x")):
        s, x = req(p_, d_, T, "PUT" if "einst" in p_ else "POST"); pruefe(s == 400, "kaputte Anfrage ergibt 400 statt 500")
    print("Servertests 1.4 bestanden: %d Prüfungen" % ok)
finally:
    proc.terminate()
    shutil.rmtree(tmp, ignore_errors=True)
