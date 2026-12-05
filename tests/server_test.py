"""Servertests (nur Standardbibliothek): Einrichtung, Anmeldung und Sperre, Abgleich je Feld, Konflikte, Rollen,
unveränderliche Prüfungen, Dateien und Papierkorb, Pfadschutz, Ereignisspeicher-Leser, Prüfbuch-Übernahme, Sicherung.
Aufruf: python tests/server_test.py"""
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
tmp = tempfile.mkdtemp()
for x in ("server.py", "lib", "web"):
    (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(tmp, x))
with socket.socket() as s:
    s.bind(("127.0.0.1", 0)); PORT = s.getsockname()[1]
json.dump({"adresse": "127.0.0.1", "port": PORT, "https_port": 0}, open(os.path.join(tmp, "einstellungen.json"), "w"))
proc = subprocess.Popen([sys.executable, "server.py"], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
URL = "http://127.0.0.1:%d" % PORT
ok = 0


def req(pfad, daten=None, token=None, methode=None, roh=None, kopf=None):
    body = roh if roh is not None else (json.dumps(daten).encode() if daten is not None else None)
    r = urllib.request.Request(URL + pfad, data=body, method=methode or ("POST" if body is not None else "GET"))
    r.add_header("Content-Type", "application/octet-stream" if roh is not None else "application/json")
    for k, v in (kopf or {}).items():
        r.add_header(k, v)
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


def pruefe(bed, text):
    global ok
    if not bed:
        raise AssertionError(text)
    ok += 1


try:
    for _ in range(50):
        try:
            req("/api/status"); break
        except Exception:
            time.sleep(0.1)
    s, x = req("/api/status"); pruefe(s == 200 and not x["eingerichtet"], "Status vor Einrichtung")
    s, x = req("/api/sync?seit=0"); pruefe(s == 401, "ohne Anmeldung gesperrt")
    s, x = req("/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": "kurz"}); pruefe(s == 400, "Passwort zu kurz")
    s, x = req("/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": "geheim123"}); pruefe(s == 200, "Einrichtung"); A = x["token"]
    s, x = req("/api/einrichten", {"login": "x", "name": "X", "passwort": "geheim123"}); pruefe(s == 409, "nur einmal einrichten")
    for i in range(5):
        req("/api/anmelden", {"login": "admin", "passwort": "falsch"})
    s, x = req("/api/anmelden", {"login": "admin", "passwort": "geheim123"}); pruefe(s == 429, "Sperre nach 5 Fehlversuchen")

    # Abgleich und Zusammenführen
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {"bez": "BMA", "standort": "Keller"}}]}, A)
    pruefe(s == 200 and x["ergebnisse"][0]["v"] > 0, "anlegen"); v1 = x["ergebnisse"][0]["v"]
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": v1, "felder": {"bez": "BMA Haus"}}]}, A)
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": v1, "felder": {"standort": "EG"}}]}, A)
    pruefe(x["ergebnisse"][0]["d"] == {"bez": "BMA Haus", "standort": "EG"} and not x["ergebnisse"][0]["konflikt"], "verschiedene Felder zusammengeführt")
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": v1, "felder": {"bez": "BMA Alt"}}]}, A)
    pruefe(x["ergebnisse"][0]["konflikt"] == ["bez"], "Konflikt erkannt")
    s, x = req("/api/konflikte", token=A); pruefe(len(x["liste"]) == 1 and json.loads(x["liste"][0]["verworfen"]) == "BMA Haus", "verworfener Wert aufgehoben")
    s, x = req("/api/sync", {"aenderungen": [{"id": "../x", "art": "anlage", "basis": 0, "felder": {}}]}, A); pruefe(x["fehler"][0]["code"] == 400, "ungültige Kennung")
    s, x = req("/api/sync", {"aenderungen": [{"id": "z1", "art": "boese", "basis": 0, "felder": {}}]}, A); pruefe(x["fehler"][0]["code"] == 400, "unbekannte Art")
    s, x = req("/api/sync?seit=0", token=A); pruefe(len(x["eintraege"]) == 1 and not x["mehr"], "holen")
    s, x = req("/api/sync?seit=%d" % x["bis"], token=A); pruefe(x["eintraege"] == [], "nichts Neues")

    # Rollen
    s, x = req("/api/benutzer", {"login": "leser", "name": "Lea Leser", "rolle": "Benutzer", "passwort": "start1234"}, A); pruefe(s == 200, "Benutzer anlegen")
    s, x = req("/api/anmelden", {"login": "leser", "passwort": "start1234"}); L = x["token"]
    s, x = req("/api/sync?seit=0", token=L); pruefe(s == 403 and x.get("wechseln"), "Startpasswort muss geändert werden")
    s, x = req("/api/passwort", {"alt": "start1234", "neu": "lesen1234"}, L); L = x["token"]
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {"bez": "X"}}]}, L); pruefe(x["fehler"][0]["code"] == 403, "Benutzer darf nicht schreiben")
    s, x = req("/api/benutzer/" + "uX", {"rolle": "Benutzer"}, A, "PUT"); pruefe(s == 404, "unbekannter Benutzer")
    s, x = req("/api/benutzer", token=A); aid = [b for b in x["liste"] if b["login"] == "admin"][0]["id"]
    s, x = req("/api/benutzer/" + aid, {"rolle": "Techniker"}, A, "PUT"); pruefe(s == 409, "letzter Administrator bleibt")

    # Prüfung unveränderlich nach Abschluss
    req("/api/sync", {"aenderungen": [{"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "status": "laufend"}}]}, A)
    s, x = req("/api/sync", {"aenderungen": [{"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen", "zustand": "gut"}}]}, A); pruefe(not x["fehler"], "abschließen")
    s, x = req("/api/sync", {"aenderungen": [{"id": "p1", "art": "pruefung", "basis": 0, "felder": {"zustand": "anders"}}]}, A); pruefe(x["fehler"][0]["code"] == 409, "abgeschlossen unveränderlich")
    s, x = req("/api/sync", {"aenderungen": [{"id": "p1", "art": "pruefung", "basis": 0, "felder": {"storno": {"grund": "falsch"}}}]}, A); pruefe(not x["fehler"], "Storno erlaubt")

    # Dateien
    s, x = req("/api/dateien?anlage=a1&name=test.exe", token=A, roh=b"x"); pruefe(s == 400, "Endung gesperrt")
    s, x = req("/api/dateien?anlage=a1&name=plan.pdf&kat=Plan&id=fabc123", token=A, roh=b"%PDF-1.4 test"); pruefe(s == 200, "hochladen")
    s, x = req("/api/dateien?anlage=a1&name=plan.pdf&kat=Plan&id=fabc123", token=A, roh=b"%PDF-1.4 test"); pruefe(x.get("schon"), "doppelt gesendet")
    s, x = req("/api/dateien?anlage=a1", token=A); pruefe(len(x["liste"]) == 1, "Liste")
    s, x = req("/api/dateien/fabc123", token=A); pruefe(s == 200 and x == b"%PDF-1.4 test", "herunterladen")
    s, x = req("/api/dateien/fabc123", token=L, methode="DELETE"); pruefe(s == 403, "Benutzer darf nicht löschen")
    s, x = req("/api/dateien/fabc123", token=A, methode="DELETE"); pruefe(s == 200, "löschen (Papierkorb)")
    s, x = req("/api/dateien?anlage=a1", token=A); pruefe(x["liste"] == [], "im Papierkorb")

    # Pfadschutz und Kopfzeilen
    s, x = req("/../server.py"); pruefe(s == 404, "kein Zugriff außerhalb von web")
    r = urllib.request.urlopen(URL + "/"); pruefe("frame-ancestors 'none'" in r.headers.get("Content-Security-Policy", ""), "CSP gesetzt")

    # Ereignisspeicher am Server (Hekatron Revisionsliste) und Fehlerfall
    xml = '<?xml version="1.0"?><Revision><RevisionEntry Typ="Melder" ElementNumber="2" IndicatorNumber="2" State="1x geprüft" Start="2026.03.26 12:29:36" End="2026.03.26 12:29:36"/></Revision>'.encode()
    s, x = req("/api/ereignislog", token=A, roh=xml, kopf={"X-Dateiname": "rev.xml"})
    pruefe(s == 200 and x["ereignisse"][0]["mg"] == 3 and x["ereignisse"][0]["nr"] == 2, "Hekatron-Revisionsliste gelesen")
    s, x = req("/api/ereignislog", token=A, roh=b"Unsinn ohne Format", kopf={"X-Dateiname": "x.txt"}); pruefe(s == 422 and x["fehler"], "unbekanntes Format")
    nx = "Adresse:\tElementtyp:\tOrtsbezeichnung:\tGruppennummer:\tMeldernummer:\tGruppentext:\nRing 1/Melder 1\tOPTISCH\tFlur\t3\t1\tFlur EG\n".encode("cp1252")
    s, x = req("/api/melderquelle", token=A, roh=nx, kopf={"X-Dateiname": "notifier.xls"}); pruefe(s == 200 and x["rows"][1][:3] == ["3", "1", "ORM"], "Notifier-Export gelesen")
    s, x = req("/api/einrichten", {"login": "y", "name": "Y", "passwort": "yyyyyyyy"}); pruefe(s in (400, 409), "Passwort gleich Anmeldename abgelehnt")
    s, x = req("/api/benutzer", {"login": "ada2", "name": "Ada  admin", "rolle": "Techniker", "passwort": "start1234"}, A); pruefe(s == 409 and x.get("doppelt"), "gleiche Person wird erkannt")
    s, x = req("/api/sync", {"aenderungen": [{"id": "a1", "art": "anlage", "basis": 0, "felder": {"_intern": 1}}]}, A); pruefe(x["fehler"][0]["code"] == 400, "interne Felder abgelehnt")
    r = urllib.request.urlopen(URL + "/js/app.js"); pruefe(r.headers.get("Content-Type", "").startswith("text/javascript"), "JavaScript mit festem Inhaltstyp")

    # Prüfbuch-Übernahme
    sich = json.load(open(os.path.join(HIER, "beispieldaten", "pruefbuch_sicherung.json"), encoding="utf-8"))
    s, x = req("/api/import/pruefbuch?probe=1", sich, A); pruefe(s == 200 and x["bericht"]["anzahl"]["anlage"] == 2, "Probe")
    s, x = req("/api/import/pruefbuch", sich, A); pruefe(s == 200, "Übernahme")
    s, x = req("/api/import/pruefbuch", sich, A); pruefe(s == 200, "zweite Übernahme ohne Fehler")
    s, x = req("/api/import/pruefbuch", {"app": "anders"}, A); pruefe(s == 422, "falsche Datei abgelehnt")
    s, x = req("/api/daten/a2", token=A); pruefe(x["d"]["typ"] == "RWA", "Anlage übernommen")

    # Sicherung
    s, x = req("/api/sicherung", {}, A); pruefe(s == 200 and x["datei"].endswith(".db"), "Sicherung")
    s, x = req("/api/sicherung", {}, L); pruefe(s == 403, "Sicherung nur Administrator")
    s, x = req("/api/export", token=A); pruefe(s == 200 and len(x["daten"]) > 5, "Export"); EXP = x

    # Servicebuch-Export auf einem Server einlesen (hier derselbe: alles schon vorhanden, nichts geht verloren)
    s, x = req("/api/import/servicebuch?probe=1", EXP, A); pruefe(s == 200 and x["bericht"]["anzahl"].get("anlage", 0) >= 2, "Servicebuch-Export: Probe")
    s, x = req("/api/import/servicebuch", EXP, A); pruefe(s == 200, "Servicebuch-Export übernommen")
    s, x = req("/api/import/servicebuch", {"app": "BMA Prüfbuch"}, A); pruefe(s == 422, "falsche Exportdatei abgelehnt")
    s, x = req("/api/import/servicebuch", EXP, L); pruefe(s == 403, "Export einlesen nur Administrator")

    # Aufbewahrung: Anlage mit jungem Protokoll lässt sich nicht löschen, ohne Protokoll schon
    heute = time.strftime("%Y-%m-%d")
    req("/api/sync", {"aenderungen": [{"id": "a9", "art": "anlage", "basis": 0, "felder": {"bez": "Alt"}}, {"id": "p9", "art": "pruefung", "basis": 0, "felder": {"anlage": "a9", "status": "abgeschlossen", "datum": heute}}]}, A)
    s, x = req("/api/sync", {"aenderungen": [{"id": "a9", "art": "anlage", "basis": 0, "felder": {}, "weg": True}]}, A); pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and "aufbewahrt" in x["fehler"][0]["fehler"], "Aufbewahrungsfrist schützt Anlage")
    req("/api/sync", {"aenderungen": [{"id": "a8", "art": "anlage", "basis": 0, "felder": {"bez": "Leer"}}]}, A)
    s, x = req("/api/sync", {"aenderungen": [{"id": "a8", "art": "anlage", "basis": 0, "felder": {}, "weg": True}]}, A); pruefe(not x["fehler"], "Anlage ohne Protokoll löschbar")

    # Geräte: Liste, Abmelden, Fernlöschung (410), Offline-Frist in der Anmeldung
    s, x = req("/api/anmelden", {"login": "leser", "passwort": "lesen1234", "geraet": "Tablet Lea"}); L2 = x["token"]; pruefe(x.get("offline_tage") == 14, "Offline-Frist wird mitgeteilt")
    s, x = req("/api/geraete", token=L); pruefe(s == 200 and all(g["name"] == "Lea Leser" for g in x["liste"]) and len(x["liste"]) >= 2, "eigene Geräte sichtbar")
    s, x = req("/api/geraete", token=A); tab = [g for g in x["liste"] if g["geraet"] == "Tablet Lea"][0]
    adm = [g for g in x["liste"] if g["dieses"]][0]
    s, x = req("/api/geraete/" + adm["k"], {"aktion": "abmelden"}, L); pruefe(s == 403, "fremdes Gerät nur Administrator")
    s, x = req("/api/geraete/" + tab["k"], {"aktion": "loeschen"}, A); pruefe(s == 200, "Fernlöschung angeordnet")
    s, x = req("/api/sync?seit=0", token=L2); pruefe(s == 410 and x.get("loeschen"), "Gerät erhält Löschauftrag")
    s, x = req("/api/sync?seit=0", token=L2); pruefe(s == 401, "danach abgemeldet")
    s, x = req("/api/geraete/" + adm["k"], {"aktion": "loeschen"}, A); pruefe(s == 409, "eigenes Gerät nicht fernlöschen")
    s, x = req("/api/geraete", token=L); k = x["liste"][0]["k"]
    s, x = req("/api/geraete/" + k, {"aktion": "abmelden"}, A); pruefe(s == 200, "Gerät abgemeldet")

    # --- Version 1.3: Rechte je Benutzer (nur zugewiesene Anlagen, Tätigkeiten), Registrierung, Abgleichsdatei, Service-Assistant-Datenbank, verschlüsselte Sicherung
    import base64
    req("/api/sync", {"aenderungen": [{"id": "rk1", "art": "kunde", "basis": 0, "felder": {"name": "Rechte GmbH"}}, {"id": "ro1", "art": "objekt", "basis": 0, "felder": {"kunde": "rk1", "name": "Halle"}},
                                      {"id": "ra1", "art": "anlage", "basis": 0, "felder": {"objekt": "ro1", "typ": "BMA", "bez": "Meine", "techniker": "Tom Technik"}},
                                      {"id": "ra2", "art": "anlage", "basis": 0, "felder": {"objekt": "ro1", "typ": "BMA", "bez": "Fremde", "techniker": "Fritz Fremd"}},
                                      {"id": "rm2", "art": "mangel", "basis": 0, "felder": {"anlage": "ra2", "text": "fremder Mangel"}}]}, A)
    s, x = req("/api/benutzer", {"login": "tom", "name": "Tom Technik", "rolle": "Techniker", "passwort": "tomtom123"}, A); tid = x["id"]
    s, x = req("/api/benutzer/%s" % tid, {"rechte": {"zugewiesen": True, "taetig": ["wartung"]}}, A, "PUT"); pruefe(s == 200, "Rechte setzen")
    s, x = req("/api/anmelden", {"login": "tom", "passwort": "tomtom123"}); s, y = req("/api/passwort", {"alt": "tomtom123", "neu": "tomneu1234"}, x["token"]); TT = y["token"]; pruefe(x["benutzer"]["rechte"].get("zugewiesen") is True, "Rechte in der Anmeldung")
    s, x = req("/api/sync?seit=0", token=TT); assert "eintraege" in x, (s, x); ids = {e["id"] for e in x["eintraege"]}
    pruefe("ra1" in ids and "ra2" not in ids and "rm2" not in ids, "nur zugewiesene Anlage samt Mängeln sichtbar")
    pruefe("ro1" in ids and "rk1" in ids, "Objekt und Kunde der eigenen Anlage sichtbar")
    pruefe(x["sicht"] != "alle" and x["rechte"]["taetig"] == ["wartung"], "Sichtsignatur und Rechte im Abgleich")
    s, x = req("/api/sync", {"aenderungen": [{"id": "ra2", "art": "anlage", "basis": 0, "felder": {"bez": "gekapert"}}]}, TT); pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "fremde Anlage nicht änderbar")
    s, x = req("/api/sync", {"aenderungen": [{"id": "rauf1", "art": "auftrag", "basis": 0, "felder": {"anlage": "ra1", "titel": "x"}}]}, TT); pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "Tätigkeit Aufträge gesperrt")
    s, x = req("/api/sync", {"aenderungen": [{"id": "ra1", "art": "anlage", "basis": 0, "felder": {"bem": "ok"}}]}, TT); pruefe(not x["fehler"], "eigene Anlage änderbar")
    s, x = req("/api/daten/ra2", token=TT); pruefe(x.get("fehlt") and "d" not in x, "fremde Anlage nicht abrufbar")
    req("/api/sync", {"aenderungen": [{"id": "ra2", "art": "anlage", "basis": 0, "felder": {"techniker": "Tom Technik"}}]}, A)
    s, x2 = req("/api/sync?seit=0", token=TT); pruefe("ra2" in {e["id"] for e in x2["eintraege"]}, "neue Zuweisung wird sichtbar")
    s, x = req("/api/benutzer/%s" % tid, {"rechte": {}}, A, "PUT")
    s, x = req("/api/sync?seit=0", token=TT); pruefe(x["sicht"] == "alle" and "a9" in {e["id"] for e in x["eintraege"]}, "ohne Einschränkung alles sichtbar")

    s, x = req("/api/registrieren", {"login": "neu1", "name": "Nora Neu", "passwort": "nora12345"}); pruefe(s == 403, "Registrierung standardmäßig aus")
    req("/api/sync", {"aenderungen": [{"id": "vorgaben", "art": "einstellung", "basis": 0, "felder": {"registrierung": True}}]}, A)
    s, x = req("/api/status"); pruefe(x.get("registrierung") is True, "Status meldet Registrierung")
    s, x = req("/api/registrieren", {"login": "neu1", "name": "Nora", "passwort": "nora12345"}); pruefe(s == 400, "Vor- und Nachname nötig")
    s, x = req("/api/registrieren", {"login": "neu1", "name": "Nora Neu", "passwort": "neu1"}); pruefe(s == 400, "schwaches Passwort abgelehnt")
    s, x = req("/api/registrieren", {"login": "neu1", "name": "Nora Neu", "passwort": "nora12345", "bemerkung": "Kollegin Nord"}); pruefe(s == 200, "Registrierung beantragt")
    s, x = req("/api/anmelden", {"login": "neu1", "passwort": "nora12345"}); pruefe(s in (401, 403), "vor Freigabe keine Anmeldung")
    s, x = req("/api/benutzer", token=A); nb = [b for b in x["liste"] if b["login"] == "neu1"][0]; pruefe(nb["antrag"] and nb["antrag"]["bemerkung"] == "Kollegin Nord" and not nb["aktiv"], "Antrag für Administrator sichtbar")
    s, x = req("/api/benutzer/%s" % nb["id"], {"aktiv": True, "antrag": None}, A, "PUT"); pruefe(s == 200, "Antrag freigeben")
    s, x = req("/api/anmelden", {"login": "neu1", "passwort": "nora12345"}); pruefe(s == 200 and x["benutzer"]["rolle"] == "Benutzer", "nach Freigabe Anmeldung als Benutzer")

    s, x = req("/api/sync?seit=0", token=A); kenn = x["kennung"]
    datei = {"art": "abgleichsdatei", "kennung": kenn, "von": "Tablet Keller", "aenderungen": [{"id": "ra1", "art": "anlage", "basis": 0, "felder": {"bem": "aus der Datei"}}],
             "dateien": [{"id": "fab1", "name": "foto.jpg", "anlage": "ra1", "kat": "Foto", "inhalt": base64.b64encode(b"\xff\xd8\xff Bild").decode()}]}
    s, x = req("/api/abgleichsdatei", datei, TT); pruefe(s == 200 and x["uebernommen"] == 1 and x["dateien"] == 1, "Abgleichsdatei übernommen")
    s, x = req("/api/daten/ra1", token=A); pruefe(x["d"]["bem"] == "aus der Datei", "Änderung aus der Datei angekommen")
    s, x = req("/api/abgleichsdatei", dict(datei, kennung="anderer"), TT); pruefe(s == 409, "Datei eines fremden Servers abgelehnt")
    s, x = req("/api/abgleichsdatei", {"art": "etwas"}, TT); pruefe(s == 422, "keine Abgleichsdatei erkannt")

    enc = base64.b64encode(open(os.path.join(HIER, "beispieldaten", "sa_beispiel.enc"), "rb").read()).decode()
    s, x = req("/api/import/serviceassistant", {"passwort": "Test-Passwort1!", "datei": enc}, TT); pruefe(s == 403, "SA-Übernahme nur Administrator")
    s, x = req("/api/import/serviceassistant?probe=1", {"passwort": "falsch", "datei": enc}, A); pruefe(s == 422 and "Passwort" in x["fehler"], "falsches Passwort erkannt")
    s, x = req("/api/import/serviceassistant?probe=1", {"passwort": "Test-Passwort1!", "datei": enc}, A); pruefe(s == 200 and x["bericht"]["anzahl"]["anlage"] == 2, "Probe meldet zwei Anlagen")
    s, x = req("/api/daten/sa-a1", token=A); pruefe(x.get("fehlt"), "Probe schreibt nichts")
    s, x = req("/api/import/serviceassistant", {"passwort": "Test-Passwort1!", "datei": enc}, A); pruefe(s == 200, "SA-Datenbank übernommen")
    s, x = req("/api/daten/sa-a1", token=A); pruefe(s == 200 and x["d"]["gruppen"], "SA-Anlage mit Meldegruppen")
    s, x = req("/api/daten/katalog", token=A); pruefe(s == 200 and any(t.get("name") == "Videoüberwachung" for t in x["d"]["typen"].values()), "eigener SA-Anlagentyp angelegt")

    sys.path.insert(0, os.path.join(BASIS, "lib")); import sa_import as SA
    roh = os.urandom(5000)
    blob = SA.sicherung_verschluesseln(roh, "Sicher!2026"); pruefe(blob[:4] == b"SBV1" and roh not in blob, "Sicherung verschlüsselt")
    pruefe(SA.sicherung_entschluesseln(blob, "Sicher!2026") == roh, "Sicherung entschlüsselt")
    try:
        SA.sicherung_entschluesseln(blob[:-1] + bytes([blob[-1] ^ 1]), "Sicher!2026"); pruefe(False, "Manipulation erkannt")
    except SA.SaFehler:
        pruefe(True, "Manipulation erkannt")
    try:
        SA.sicherung_entschluesseln(blob, "falsch"); pruefe(False, "falsches Sicherungspasswort")
    except SA.SaFehler:
        pruefe(True, "falsches Sicherungspasswort")

    # --- 1.3.1: Unveränderlichkeit, Rechte bei neuen Einträgen, Dokumentablage, Konfliktliste
    req("/api/benutzer/%s" % tid, {"rechte": {"zugewiesen": True}}, A, "PUT")
    req("/api/sync", {"aenderungen": [{"id": "ra2", "art": "anlage", "basis": 0, "felder": {"techniker": "Fritz Fremd"}},
                                      {"id": "rp1", "art": "pruefung", "basis": 0, "felder": {"anlage": "ra1", "status": "abgeschlossen", "datum": "2026-01-10", "art": "Wartung"}}]}, A)
    for f, text in (({"status": "laufend"}, "abgeschlossene Prüfung nicht wieder öffnen"), ({"storno": {"grund": " "}}, "Storno ohne Begründung abgewiesen"), ({"bem": "nachträglich"}, "abgeschlossene Prüfung nicht ändern")):
        s, x = req("/api/sync", {"aenderungen": [{"id": "rp1", "art": "pruefung", "basis": 0, "felder": f}]}, A); pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, text)
    s, x = req("/api/sync", {"aenderungen": [{"id": "rp1", "art": "pruefung", "basis": 0, "felder": {"storno": {"grund": "falsche Anlage", "datum": "2026-02-01", "von": "Ada"}}}]}, A); pruefe(not x["fehler"], "Storno mit Begründung")
    s, x = req("/api/sync", {"aenderungen": [{"id": "rp1", "art": "pruefung", "basis": 0, "felder": {"storno": None}}]}, A); pruefe(x["fehler"], "Storno nicht zurücknehmen")
    s, x = req("/api/sync", {"aenderungen": [{"id": "rm9", "art": "mangel", "basis": 0, "felder": {"anlage": "ra2", "text": "x"}}]}, TT); pruefe(x["fehler"] and x["fehler"][0]["code"] == 403, "kein neuer Mangel an fremder Anlage")
    s, x = req("/api/sync", {"aenderungen": [{"id": "rm8", "art": "mangel", "basis": 0, "felder": {"anlage": "ra1", "text": "x"}}]}, TT); pruefe(not x["fehler"], "Mangel an eigener Anlage")
    s, x = req("/api/sync", {"aenderungen": [{"id": "rm8", "art": "mangel", "basis": 0, "felder": {"anlage": "ra2"}}]}, TT); pruefe(x["fehler"], "Mangel nicht an fremde Anlage umhängen")
    s, x = req("/api/sync", {"aenderungen": [None, 7]}, TT); pruefe(s == 200 and len(x["fehler"]) == 2, "Unsinn in der Änderungsliste ohne Serverfehler")
    s, x = req("/api/dateien?anlage=ra2&name=a.pdf", token=TT, roh=b"%PDF"); pruefe(s == 403, "kein Hochladen zu fremder Anlage")
    s, x = req("/api/dateien?anlage=ra2&name=plan.pdf", token=A, roh=b"%PDF fremd"); fid = x["id"]
    s, x = req("/api/dateien/" + fid, token=TT); pruefe(s == 404, "fremde Datei nicht abrufbar")
    s, x = req("/api/dateien/" + fid, token=TT, methode="DELETE"); pruefe(s == 404, "fremde Datei nicht löschbar")
    s, x = req("/api/dateien?anlage=vorlagen&bezug=vorlage%3Amgverz&name=v.docx", token=TT, roh=b"PK"); pruefe(s == 403, "Firmenvorlage nur Administrator")
    s, x = req("/api/sync", {"aenderungen": "x"}, TT); s2, x2 = req("/api/import/serviceassistant", [1, 2], A); pruefe(s == 400 and s2 == 400, "kein JSON-Objekt → 400")
    print("Servertests bestanden: %d Prüfungen" % ok)
finally:
    proc.terminate()
    shutil.rmtree(tmp, ignore_errors=True)
