"""Tests Version 1.5 / 1.5.1: Kopplung eines Geräts (Android-App, geraet.py) mit dem Server und Arbeiten ohne Verbindung.
Einmal-Code, Bindung an ein Konto, Abgleich in beide Richtungen (Daten, Dateien), Server aus → weiterarbeiten → Server an → nachtragen,
Revision ohne Verbindung, Umbinden, Sperren (Administrator und eigenes Konto), Bereinigen, Fernlöschung, Sperrfrist (einstellbar; danach bleiben die
Daten verschlüsselt, bis der Server erreichbar ist), Verschlüsselung der Gerätedaten, Code anfordern mit Freigabe, Abgleich über Bluetooth
(Stammdaten, Nachladen auf Anforderung, große Dateien nur über das Netzwerk; der Funkweg ist durch SB_BT_TEST ersetzt).
Aufruf: python tests/kopplung_test.py"""
import json, os, shutil, socket, sqlite3, subprocess, sys, tempfile, time, urllib.request, urllib.error

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
tmp = tempfile.mkdtemp()
for x in ("server.py", "geraet.py", "lib", "web"):
    (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(tmp, x))


def frei():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


HP, GP = frei(), frei()
json.dump({"adresse": "127.0.0.1", "port": HP, "https_port": 0, "passwortregeln": "einfach"}, open(os.path.join(tmp, "einstellungen.json"), "w"))
HOST, GER = "http://127.0.0.1:%d" % HP, "http://127.0.0.1:%d" % GP
GDATEN = os.path.join(tmp, "gd")
ok = 0
procs = {}


def start(wer, takt="0.5"):
    cmd = [sys.executable, "server.py"] if wer == "host" else [sys.executable, "geraet.py", "--port", str(GP), "--daten", GDATEN, "--takt", takt]
    procs[wer] = subprocess.Popen(cmd, cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=dict(os.environ, SB_BT_TEST=HOST))
    for _ in range(100):
        try:
            urllib.request.urlopen((HOST if wer == "host" else GER) + "/api/status", timeout=1).read(); return
        except Exception:
            time.sleep(0.1)
    raise SystemExit(wer + " startet nicht")


def stopp(wer):
    procs[wer].terminate(); procs[wer].wait(timeout=10)


def req(basis, pfad, daten=None, token=None, methode=None, roh=None, art="Bearer"):
    body = roh if roh is not None else (json.dumps(daten).encode() if daten is not None else None)
    r = urllib.request.Request(basis + pfad, data=body, method=methode or ("POST" if body is not None else "GET"))
    r.add_header("Content-Type", "application/octet-stream" if roh is not None else "application/json")
    if token:
        r.add_header("Authorization", art + " " + token)
    try:
        with urllib.request.urlopen(r, timeout=120) as x:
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


def sync(basis, token, *aend):
    s, x = req(basis, "/api/sync", {"aenderungen": list(aend)}, token); assert s == 200, x
    return x


def hol(basis, token, rid):
    return req(basis, "/api/daten/" + rid, None, token)[1]


def jetzt(token, voll=False):
    s, x = req(GER, "/api/geraet/jetzt", {"voll": voll}, token); assert s == 200, x
    return x


def warte(f, text, sek=20):
    ende = time.time() + sek
    while time.time() < ende:
        try:
            if f():
                return pruefe(True, text)
        except Exception:
            pass
        time.sleep(0.2)
    pruefe(False, text + " (Zeit abgelaufen)")


SIG = lambda t: {"name": "Tom Tech", "ts": t, "sid": t, "bild": "data:image/png;base64,AAAA"}
try:
    start("host"); start("geraet")
    s, x = req(HOST, "/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": "geheim123"}); A = x["token"]; ADMIN = x["benutzer"]["id"]
    s, x = req(HOST, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, A); assert s == 200, x
    TOM = [b for b in req(HOST, "/api/benutzer", None, A)[1]["liste"] if b["login"] == "tom"][0]["id"]
    sync(HOST, A, {"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Kunde Eins", "nr": "1001"}},
         {"id": "o1", "art": "objekt", "basis": 0, "felder": {"name": "Objekt Eins", "kunde": "k1"}},
         {"id": "a1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Halle", "techniker": "Tom Tech", "qr": "ABCDEFGHIJKLMNOP"}},
         {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Büro", "techniker": "Ada Admin", "qr": "QRSTUVWXYZ234567"}},
         {"id": "n1", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vom Server"}})
    s, x = req(HOST, "/api/dateien?anlage=a1&name=plan.pdf&kat=Plan", None, A, "POST", roh=b"%PDF-1.4 Serverdatei"); assert s == 200, x; F1 = x["id"]

    # ---------------------------------------------------------------- Gerät vor dem Koppeln
    s, st = req(GER, "/geraet/status"); pruefe(s == 200 and st["geraet"] and not st["gekoppelt"] and not st["eingerichtet"], "Gerät: frisch, nicht gekoppelt", st)
    s, x = req(GER, "/api/status"); pruefe(s == 200 and x["geraet"] and not x["eingerichtet"], "Gerät hat ein eigenes Servicebuch")
    s, x = req(HOST, "/geraet/status"); pruefe(x == {"geraet": False}, "Server ist kein Gerät")
    s, x = req(GER, "/"); pruefe(s == 200 and b"BMA Servicebuch" in x, "Gerät liefert die Oberfläche")
    import http.client
    c = http.client.HTTPConnection("127.0.0.1", GP, timeout=10); c.request("GET", "/geraet/status", headers={"Host": "boese.example"}); r = c.getresponse(); r.read(); c.close()
    pruefe(r.status == 403, "Gerät antwortet nur unter 127.0.0.1 (kein Zugriff über fremde Namen)")
    s, x = req(GER, "/api/hub/koppeln", {"code": "AAAAAAAA", "geraet": "a" * 24}); pruefe(s == 409, "ein Gerät ist kein Server für andere Geräte", x)

    # ---------------------------------------------------------------- Einmal-Code
    s, x = req(HOST, "/api/anmelden", {"login": "tom", "passwort": "start12345"}); T_HOST = x["token"]
    s, x = req(HOST, "/api/kopplung", {"benutzer": TOM}, T_HOST); pruefe(s == 403, "Einmal-Code erzeugt nur der Administrator", x)
    s, x = req(HOST, "/api/kopplung", {"benutzer": "gibtsnicht"}, A); pruefe(s == 422, "Code nur für ein vorhandenes Konto")
    s, x = req(HOST, "/api/kopplung", {"benutzer": TOM}, A); CODE = x["code"]
    pruefe(s == 200 and len(CODE) == 8 and x["gueltig_min"] == 15 and x["benutzer"]["login"] == "tom", "Einmal-Code für Tom", x)
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": "AAAAAAAA", "name": "Tablet 7"}); pruefe(s == 403 and "ungültig" in x["fehler"], "falscher Code wird abgelehnt", x)
    s, x = req(GER, "/geraet/koppeln", {"adresse": "http://127.0.0.1:1", "code": CODE}); pruefe(s == 502, "Server nicht erreichbar: verständlicher Fehler", x)
    s, x = req(GER, "/geraet/koppeln", {"qr": "%s/#k=%s-%s" % (HOST, CODE[:4], CODE[4:]), "name": "Tablet 7"}); pruefe(s == 200 and x["benutzer"]["login"] == "tom", "Koppeln mit QR-Inhalt (Adresse + Code)", x)
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": CODE}); pruefe(s == 403, "Code gilt nur einmal", x)
    s, st = req(GER, "/geraet/status"); pruefe(st["gekoppelt"] and st["gebunden"] == "Tom Tech" and st["server"] == HOST.replace("http:", "https:") and st["eingerichtet"], "Gerät gekoppelt und an Tom gebunden", st)
    s, x = req(HOST, "/api/kopplung/geraete", None, A); G = x["liste"][0]
    pruefe(len(x["liste"]) == 1 and G["name"] == "Tablet 7" and G["benutzer"] == TOM and G["benutzer_name"] == "Tom Tech", "Server: gekoppeltes Gerät mit Zuordnung", x)
    s, x = req(HOST, "/api/kopplung/geraete", None, T_HOST); pruefe(len(x["liste"]) == 1 and not x["admin"], "Tom sieht nur seine Geräte")
    con = sqlite3.connect(os.path.join(GDATEN, "servicebuch.db"), timeout=30)
    TOKEN = con.execute("SELECT v FROM meta WHERE k='hub_token'").fetchone()[0]
    s, x = req(HOST, "/api/benutzer", None, TOKEN, art="Geraet"); pruefe(s == 403, "Geräte-Kennwort gilt nur für den Abgleich", x)
    s, x = req(HOST, "/api/hub/stamm", None, A); pruefe(s == 403, "Geräte-Schnittstellen nicht für Sitzungen")
    s, x = req(HOST, "/api/hub/stamm", None, TOKEN, art="Geraet")
    pruefe(s == 200 and all("hash" not in b and "salz" not in b and "pwv" in b for b in x["benutzer"]), "kein Passwort-Prüfwert im Stamm (seit 1.5.2), nur der Passwortstand")

    # ---------------------------------------------------------------- Anmelden am Gerät
    s, x = req(GER, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); pruefe(s == 403 and "gebunden" in x["fehler"], "anderes Konto kann sich am Gerät nicht anmelden", x)
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "falsch"}); pruefe(s == 401, "falsches Passwort")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "start12345"}); T = x["token"]; pruefe(s == 200 and x["benutzer"]["wechseln"], "Tom meldet sich am Gerät an (Startpasswort)", x)
    s, x = req(GER, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, T); T = x["token"]; pruefe(s == 200, "Passwort am Gerät geändert", x)
    s, x = req(HOST, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T_HOST = x["token"]; pruefe(s == 200 and not x["benutzer"]["wechseln"], "… gilt auch am Server")
    s, x = req(GER, "/api/benutzer", {"login": "neu", "name": "Neu Neu", "rolle": "Benutzer", "passwort": "abcdefgh1"}, T); pruefe(s in (403, 409), "Benutzer führt der Server")

    # ---------------------------------------------------------------- Abgleich Server → Gerät
    st = jetzt(T); pruefe(not st["fehler"] and st["netz"] and st["offen"] == 0, "Abgleich ohne Fehler", st)
    pruefe(hol(GER, T, "a1")["d"]["name"] == "BMZ Halle" and hol(GER, T, "n1")["d"]["text"] == "vom Server" and hol(GER, T, "k1")["d"]["nr"] == "1001", "Daten des Servers liegen auf dem Gerät")
    s, x = req(GER, "/api/dateien/" + F1, None, T); pruefe(s == 200 and x == b"%PDF-1.4 Serverdatei", "Datei des Servers liegt auf dem Gerät")
    s, x = req(GER, "/api/techniker", None, T); pruefe({"Ada Admin", "Tom Tech"} <= {b["name"] for b in x["liste"]}, "Namen aller Konten für die Auswahl")
    s, x = req(HOST, "/api/benutzer", {"login": "spaeter", "name": "Sina Später", "rolle": "Techniker", "passwort": "abcdefgh1"}, A); pruefe(s in (200, 201), "Konto nach dem Koppeln am Server angelegt", x)
    jetzt(T); s, x = req(GER, "/api/techniker", None, T); pruefe("Sina Später" in {b["name"] for b in x["liste"]}, "nach dem nächsten Abgleich kennt das Gerät das neue Konto")
    roh = [r[0] for r in con.execute("SELECT d FROM g_daten")]
    pruefe(roh and all(v.startswith("sbw:") for v in roh) and not any("Kunde Eins" in v or "BMZ Halle" in v for v in roh), "Gerät: Inhalte der Datenbank liegen verschlüsselt", roh[:1])
    with open(os.path.join(GDATEN, "dateien", F1[:2], F1), "rb") as fh:
        b = fh.read()
    pruefe(b[:4] == b"SBT\x02" and b"Serverdatei" not in b, "Gerät: Dateien liegen verschlüsselt")
    pruefe(not con.execute("SELECT name FROM g_dateien").fetchone()[0].startswith("plan"), "Gerät: auch Dateinamen sind verschlüsselt")
    s, st = req(GER, "/geraet/status"); pruefe(st["offen_daten"] and st["verfahren"].startswith("AES"), "Status nennt das Verfahren", st.get("verfahren"))
    pruefe(con.execute("SELECT COUNT(*) FROM tresor").fetchone()[0] == 1 and con.execute("SELECT v FROM meta WHERE k='tresor_srv'").fetchone()[0], "Schlüssel: mit dem Passwort eingepackt und am Server hinterlegt")
    hroh = sqlite3.connect(os.path.join(tmp, "daten", "servicebuch.db"), timeout=30).execute("SELECT d FROM daten WHERE id='k1'").fetchone()[0]
    pruefe("Kunde Eins" in hroh, "am Server bleibt die Datenbank wie bisher (unverschlüsselt)")
    # Neustart des Geräts: Daten sind verschlossen, bis sich das Konto anmeldet (ohne Server möglich, solange die Sperrfrist läuft)
    stopp("geraet"); start("geraet")
    pruefe(req(GER, "/api/ich", None, T)[0] == 401 and not req(GER, "/geraet/status")[1]["offen_daten"], "nach dem Neustart des Geräts sind die Daten verschlossen")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x["token"]; pruefe(s == 200 and hol(GER, T, "k1")["d"]["nr"] == "1001", "Anmelden öffnet sie wieder", x)
    sync(HOST, A, {"id": "n1", "art": "notiz", "basis": hol(HOST, A, "n1")["v"], "felder": {"text": "am Server geändert"}})
    jetzt(T); pruefe(hol(GER, T, "n1")["d"]["text"] == "am Server geändert", "Änderung des Servers kommt an")

    s, x = req(HOST, "/api/mail/einstellungen", {"server": "smtp.example.org", "port": 587, "sicherheit": "starttls", "benutzer": "tom@example.org", "passwort": "mailgeheim", "absender": "tom@example.org"}, T_HOST, "PUT"); pruefe(s == 200, "Mail-Einstellungen am Server", x)
    jetzt(T); s, x = req(GER, "/api/mail/einstellungen", None, T); pruefe(s == 200 and x.get("server") == "smtp.example.org" and not x["pw_gesetzt"], "Mail-Einstellungen kommen aufs Gerät – ohne das Passwort", x)
    pruefe("mailgeheim" not in str(con.execute("SELECT d,pw FROM g_kontomail").fetchone()[:]) and con.execute("SELECT d FROM g_kontomail").fetchone()[0].startswith("sbw:"), "… und die Einstellungen liegen dort verschlüsselt")

    # ---------------------------------------------------------------- Abgleich Gerät → Server (von selbst, im Hintergrund)
    sync(GER, T, {"id": "m1", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "Melder 3/2 defekt", "status": "offen"}})
    warte(lambda: hol(HOST, A, "m1").get("d", {}).get("text") == "Melder 3/2 defekt", "Mangel vom Gerät erscheint am Server")
    s, x = req(HOST, "/api/konflikte", None, A); pruefe(not x["liste"], "ohne Konflikte", x)
    s, x = req(GER, "/api/dateien?anlage=a1&name=foto.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8Geraetefoto"); F2 = x["id"]
    warte(lambda: req(HOST, "/api/dateien/" + F2, None, A)[1] == b"\xff\xd8Geraetefoto", "Foto vom Gerät erscheint am Server")

    # ---------------------------------------------------------------- Fotos nur im WLAN (abgleichtakt.py), Senden beim Wechsel in den Hintergrund
    st = req(GER, "/geraet/status")[1]; pruefe(st["dateiregel"] == "" and st["wlan_wartet"] == 0, "Standard: Fotos nur im WLAN, spätestens nach einem Tag", st)
    con.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('hub_test_mobil','1')"); con.commit()
    s, x = req(GER, "/api/dateien?anlage=a1&name=mobil.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8mobil"); FM = x["id"]
    sync(GER, T, {"id": "n7", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "über mobile Daten"}})
    warte(lambda: hol(HOST, A, "n7").get("d", {}).get("text") == "über mobile Daten", "mobile Daten: Datensätze gehen trotzdem gleich an den Server")
    st = jetzt(T); pruefe(st["wlan_wartet"] == 1 and st["offen"] == 1 and req(HOST, "/api/dateien/" + FM, None, A)[0] == 404, "mobile Daten: das neue Foto wartet auf WLAN", st)
    con.execute("UPDATE g_dateien SET zeit=? WHERE id=?", ("2020-01-01T00:00:00", FM)); con.commit()
    s, x = req(GER, "/api/geraet/dateiregel", {"regel": "wlan"}, T); pruefe(s == 200 and x["dateiregel"] == "wlan" and x["wlan_wartet"] == 1, "„nur im WLAN“: auch nach einem Tag kein Upload über mobile Daten", x)
    s, x = req(GER, "/api/geraet/dateiregel", {"regel": ""}, T); pruefe(s == 200 and x["wlan_wartet"] == 0 and req(HOST, "/api/dateien/" + FM, None, A)[1] == b"\xff\xd8mobil", "Standard: nach einem Tag geht das Foto auch über mobile Daten", x)
    con.execute("DELETE FROM meta WHERE k='hub_test_mobil'"); con.commit()
    s, x = req(GER, "/api/geraet/eilig", {}, T); pruefe(s == 200 and "offen" in x, "Senden beim Wechsel in den Hintergrund (eilig)", x)

    # ---------------------------------------------------------------- Server aus: weiterarbeiten
    stopp("host")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x["token"]; pruefe(s == 200, "Anmelden ohne Verbindung zum Server", x)
    sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "status": "laufend", "datum": "2026-12-05", "techniker": "Tom Tech", "punkte": {"x": {"e": "i. O."}}}})
    sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"punkte": {"x": {"e": "Mangel"}}, "bem": "eins"}})
    sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"bem": "zwei"}})
    sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("s1")}, "protokoll": "<p>R01</p>"}})
    # Revision ohne Verbindung: öffnen, ändern, mit neuer Unterschrift abschließen
    x = sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "laufend", "rev": {"grund": "Nachprüfung", "bem": "nachgeprüft", "html": "<p>R01</p>"}}}); pruefe(not x["fehler"], "Revision am Gerät gestartet", x)
    sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"bem": "drei"}})
    x = sync(GER, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("s2")}, "protokoll": "<p>R02</p>"}}); pruefe(not x["fehler"], "Revision am Gerät abgeschlossen", x)
    sync(GER, T, {"id": "n2", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "ohne Netz"}}, {"id": "n1", "art": "notiz", "basis": hol(GER, T, "n1")["v"], "felder": {"text": "am Gerät geändert"}})
    s, x = req(GER, "/api/dateien?anlage=a1&name=offline.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8offline"); F3 = x["id"]
    st = jetzt(T); pruefe(not st["netz"] and st["offen"] >= 8 and not st["fehler"], "ohne Verbindung: Änderungen warten, kein Fehler", st)
    p = hol(GER, T, "p1")["d"]; pruefe(p["status"] == "abgeschlossen" and p["rev_nr"] == 2 and p["bem"] == "drei", "Gerät: Revision R02 abgeschlossen", p.get("rev_nr"))
    s, x = req(GER, "/api/qr/QRSTUVWXYZ234567", None, T); pruefe(s == 200 and x["anlage"] == "a2", "Kennung einer geladenen Anlage ohne Verbindung")
    F1P = os.path.join(GDATEN, "dateien", F1[:2], F1); os.rename(F1P, F1P + ".weg")      # Inhalt noch nicht auf dem Gerät: die Oberfläche nennt den Grund (ladehinweis.js)
    s, x = req(GER, "/api/dateien/" + F1, None, T); pruefe(s == 404 and x.get("grund") == "offline", "Plan noch nicht geladen, ohne Verbindung: Grund „offline“", x)
    s, x = req(GER, "/api/dateien/fnochnichtda", None, T); pruefe(s == 404 and x.get("grund") == "unterwegs", "Datei noch nicht abgeglichen: Grund „unterwegs“", x)

    # ---------------------------------------------------------------- Server wieder an: nachtragen
    start("host")
    s, x = req(HOST, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); A = x["token"]
    warte(lambda: req(GER, "/geraet/status")[1]["offen"] == 0 and hol(HOST, A, "n2").get("d", {}).get("text") == "ohne Netz", "nach der Rückkehr des Servers wird von selbst nachgetragen", 90)
    s, x = req(GER, "/api/dateien/" + F1, None, T); pruefe(s == 200 and x == b"%PDF-1.4 Serverdatei", "… und die fehlende Datei beim Ansehen nachgeladen")
    p = hol(HOST, A, "p1")["d"]
    pruefe(p["status"] == "abgeschlossen" and p["rev_nr"] == 2 and p["bem"] == "drei" and p["punkte"]["x"]["e"] == "Mangel" and p.get("rev") is None and len(p["rev_alt"]) == 1, "Server: Prüfung samt Revision R02 wie am Gerät", {k: p.get(k) for k in ("status", "rev_nr", "bem")})
    pruefe(hol(HOST, A, "n1")["d"]["text"] == "am Gerät geändert", "Server: Änderung an vorhandenem Datensatz")
    s, x = req(HOST, "/api/konflikte", None, A); pruefe(not x["liste"], "Nachtragen ohne Scheinkonflikte", x)
    warte(lambda: req(HOST, "/api/dateien/" + F3, None, A)[1] == b"\xff\xd8offline", "Server: Foto, das ohne Verbindung entstand")
    jetzt(T); pg = hol(GER, T, "p1")["d"]; pruefe(pg["rev_log"] == p["rev_log"] and pg["rev_alt"] == p["rev_alt"], "Gerät übernimmt die Fassung des Servers (Zeiten, Nummern)")

    # ---------------------------------------------------------------- Dateien: Angaben und Löschen
    s, x = req(GER, "/api/dateien/" + F2, None, T, "DELETE"); pruefe(s == 200, "Foto am Gerät gelöscht")
    s, x = req(HOST, "/api/dateien/" + F1, {"titel": "Lageplan EG", "kat": "Plan"}, A, "PUT"); assert s == 200
    jetzt(T)
    pruefe(F2 not in [f["id"] for f in req(HOST, "/api/dateien?anlage=a1", None, A)[1]["liste"]], "… ist auch am Server gelöscht")
    pruefe([f for f in req(GER, "/api/dateien?anlage=a1", None, T)[1]["liste"] if f["id"] == F1][0]["meta"].get("titel") == "Lageplan EG", "Angaben einer Datei vom Server übernommen")

    # ---------------------------------------------------------------- P1.2: Änderung ohne Verbindung an einem inzwischen am Server gelöschten Datensatz
    # belebt ihn nicht wieder (hub_aus ohne Kennzeichen): der Server lehnt ab und hebt die Felder als Konflikt auf; das Gerät übernimmt „gelöscht“.
    sync(GER, T, {"id": "m5", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "vor dem Löschen", "status": "offen"}})
    warte(lambda: hol(HOST, A, "m5").get("d", {}).get("text") == "vor dem Löschen" and req(GER, "/geraet/status")[1]["offen"] == 0, "Mangel m5 vom Gerät am Server")
    stopp("host")
    sync(GER, T, {"id": "m5", "art": "mangel", "basis": hol(GER, T, "m5")["v"], "felder": {"text": "ohne Netz geändert"}})
    hdb = sqlite3.connect(os.path.join(tmp, "daten", "servicebuch.db"), timeout=30)       # „Administrator löscht m5 am Server“, während das Gerät keine Verbindung hat
    seq = int(hdb.execute("SELECT v FROM meta WHERE k='seq'").fetchone()[0]) + 1
    hdb.execute("UPDATE meta SET v=? WHERE k='seq'", (str(seq),))
    hdb.execute("UPDATE daten SET weg=1, v=?, von='Ada Admin', zeit='2026-12-15T10:00:00' WHERE id='m5'", (seq,)); hdb.commit(); hdb.close()
    abgelehnt = req(GER, "/geraet/status")[1]["abgelehnt"]
    start("host")
    s, x = req(HOST, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); A = x["token"]
    warte(lambda: req(GER, "/geraet/status")[1]["offen"] == 0 and req(GER, "/geraet/status")[1]["abgelehnt"] > abgelehnt, "Gerät: Änderung an gelöschtem Mangel vom Server nicht übernommen", 90)
    st = req(GER, "/geraet/status")[1]
    pruefe("Dieser Eintrag wurde inzwischen gelöscht (am 15.12.2026 von Ada Admin)" in st["hinweis"], "Gerät: Hinweis nennt die Löschung", st["hinweis"])
    hdb = sqlite3.connect(os.path.join(tmp, "daten", "servicebuch.db"), timeout=30)
    pruefe(hdb.execute("SELECT weg FROM daten WHERE id='m5'").fetchone()[0] == 1, "Server: m5 bleibt gelöscht")
    pruefe(hdb.execute("SELECT COUNT(*) FROM konflikte WHERE datensatz='m5' AND feld='text' AND verworfen=?", (json.dumps("ohne Netz geändert", ensure_ascii=False),)).fetchone()[0] == 1, "Server: Fassung des Geräts als Konflikt aufgehoben")
    hdb.close()
    # Die Ablehnung kommt mit dem Senden, die Löschung erst mit dem Abholen danach: darauf warten
    warte(lambda: hol(GER, T, "m5").get("weg") is True, "Gerät: m5 ist danach auch dort gelöscht")
    pruefe(con.execute("SELECT COUNT(*) FROM g_hub_aus WHERE id='m5'").fetchone()[0] == 0, "Gerät: nichts mehr vorgemerkt")
    s, x = req(GER, "/api/sync", {"aenderungen": [{"id": "m5", "art": "mangel", "basis": 0, "felder": {"text": "zurück"}, "wiederherstellen": True}]}, T)
    pruefe(s == 200 and x["fehler"] and x["fehler"][0]["code"] == 403, "Gerät: Techniker darf nicht wiederherstellen (schon am Gerät abgelehnt)", x)

    # ---------------------------------------------------------------- Kennung einer nicht geladenen Anlage, Umfang, Bereinigen
    s, st = req(GER, "/api/geraet/umfang", {"umfang": "zugewiesen"}, T); pruefe(s == 200 and st["umfang"] == "zugewiesen", "Umfang: nur eigene Anlagen", st)
    pruefe(hol(GER, T, "a2").get("fehlt") and hol(GER, T, "a1")["d"]["name"] == "BMZ Halle", "fremde Anlage ist vom Gerät entfernt, eigene bleibt")
    s, x = req(GER, "/api/qr/QRSTUVWXYZ234567", None, T); pruefe(s == 200 and x["anlage"] == "a2" and x.get("nachgeladen"), "Scan einer nicht geladenen Kennung holt die Anlage vom Server", x)
    pruefe(hol(GER, T, "a2")["d"]["name"] == "BMZ Büro", "… ihre Daten liegen danach auf dem Gerät")
    s, x = req(GER, "/api/qr/AAAAAAAAAAAAAAAA", None, T); pruefe(s == 404, "unbekannte Kennung")
    sync(GER, T, {"id": "n3", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vor dem Bereinigen"}})
    s, st = req(GER, "/api/geraet/bereinigen", {"umfang": "nichts"}, T); pruefe(s == 200 and st["datensaetze"] == 0 and st["dateien"] == 0 and st["offen"] == 0, "Bereinigen: lokale Datenbank leer, Änderungen vorher gesendet", st)
    pruefe(hol(HOST, A, "n3")["d"]["text"] == "vor dem Bereinigen", "… die letzte Änderung ist am Server")
    pruefe(req(GER, "/api/ich", None, T)[0] == 200, "Anmeldung und Kopplung bleiben beim Bereinigen")
    s, st = req(GER, "/api/geraet/bereinigen", {"umfang": ""}, T); pruefe(s == 200 and st["datensaetze"] >= 8 and st["umfang"] == "", "danach wieder alles laden", st)
    pruefe(hol(GER, T, "a2")["d"]["name"] == "BMZ Büro" and req(GER, "/api/dateien/" + F1, None, T)[1] == b"%PDF-1.4 Serverdatei", "Daten und Dateien sind neu geladen")
    stopp("host")
    s, x = req(GER, "/api/geraet/bereinigen", {"umfang": ""}, T); pruefe(s == 409 and "Verbindung" in x["fehler"], "Bereinigen ohne Verbindung wird verweigert", x)
    sync(GER, T, {"id": "n4", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "wartet"}})
    s, x = req(GER, "/api/geraet/leeren", {}, T); pruefe(s == 409 and x.get("offen") == 1, "Leeren warnt vor nicht gesendeten Änderungen", x)

    # ---------------------------------------------------------------- Sperrfrist: einstellbar; danach bleiben die Daten verschlüsselt, bis der Server erreichbar ist
    con.execute("UPDATE meta SET v=? WHERE k='hub_kontakt'", (str(time.time() - 15 * 86400),)); con.commit()
    s, x = req(GER, "/api/ich", None, T); pruefe(s == 401 and x.get("frist"), "Sperrfrist abgelaufen: Sitzung endet", x)
    pruefe(con.execute("SELECT COUNT(*) FROM tresor").fetchone()[0] == 0 and not req(GER, "/geraet/status")[1]["offen_daten"], "… der mit dem Passwort eingepackte Schlüssel ist gelöscht")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); pruefe(s == 403 and "Sperrfrist" in x["fehler"] and "verschlüsselt" in x["fehler"], "… und Anmelden geht nur mit Verbindung", x)
    stopp("geraet"); start("geraet")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); pruefe(s == 403, "auch nach einem Neustart: ohne Server keine Daten", x)
    pruefe(all(r[0].startswith("sbw:") for r in con.execute("SELECT d FROM g_daten")), "die Daten liegen weiter verschlüsselt auf dem Gerät")
    start("host")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "falsch"}); pruefe(s == 401, "mit Verbindung, aber falschem Passwort: kein Schlüssel")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x.get("token"); pruefe(s == 200, "mit Verbindung öffnet der Server die Daten wieder", x)
    pruefe(hol(GER, T, "k1")["d"]["nr"] == "1001" and con.execute("SELECT COUNT(*) FROM tresor").fetchone()[0] == 1, "Daten lesbar, Schlüssel wieder mit dem Passwort eingepackt")
    s, x = req(HOST, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); A = x["token"]
    warte(lambda: hol(HOST, A, "n4").get("d", {}).get("text") == "wartet", "wartende Änderung kommt nach")
    sync(HOST, A, {"id": "vorgaben", "art": "einstellung", "basis": hol(HOST, A, "vorgaben").get("v", 0), "felder": {"sperrfristTage": 3}})
    st = jetzt(T); pruefe(st["offline_tage"] == 3, "Sperrfrist am Server eingestellt (Vorgaben): Gerät übernimmt 3 Tage", st["offline_tage"])
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"frist": 30}, A, "PUT"); st = jetzt(T); pruefe(s == 200 and st["offline_tage"] == 30, "eigene Sperrfrist für dieses Gerät: 30 Tage", st["offline_tage"])
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"frist": None}, A, "PUT"); st = jetzt(T); pruefe(st["offline_tage"] == 3, "… und wieder die Vorgabe")

    # ---------------------------------------------------------------- eigenes Gerät sperren (z. B. bei Verlust)
    s, x = req(HOST, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T_HOST = x["token"]
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"benutzer": ADMIN}, T_HOST, "PUT"); pruefe(s == 403, "eigenes Gerät: zuordnen darf nur der Administrator", x)
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"gesperrt": True}, T_HOST, "PUT"); pruefe(s == 200, "Tom sperrt sein eigenes Gerät", x)
    req(GER, "/api/geraet/jetzt", {}, T)
    warte(lambda: not req(GER, "/geraet/status")[1]["offen_daten"] and con.execute("SELECT COUNT(*) FROM tresor").fetchone()[0] == 0, "gesperrtes Gerät verschließt seine Daten beim nächsten Kontakt")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); pruefe(s == 403 and "gesperrt" in x["fehler"], "Anmelden am gesperrten Gerät: abgewiesen", x)
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"gesperrt": False}, T_HOST, "PUT"); pruefe(s == 200, "Tom entsperrt es wieder")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x.get("token"); pruefe(s == 200 and hol(GER, T, "a1")["d"]["name"] == "BMZ Halle", "entsperrt: Anmelden mit Verbindung öffnet die Daten", x)

    # ---------------------------------------------------------------- Administrator: sperren, umbinden, Fernlöschung
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"gesperrt": True}, A, "PUT"); assert s == 200, x
    req(GER, "/api/geraet/jetzt", {}, T)
    warte(lambda: "gesperrt" in req(GER, "/geraet/status")[1]["fehler"] and not req(GER, "/geraet/status")[1]["offen_daten"], "vom Administrator gesperrtes Gerät gleicht nicht mehr ab und verschließt seine Daten")
    req(HOST, "/api/kopplung/geraete/" + G["id"], {"gesperrt": False}, A, "PUT")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x.get("token"); pruefe(s == 200, "entsperrt: Anmelden geht wieder", x)
    st = jetzt(T); pruefe(not st["fehler"], "… und der Abgleich läuft", st)
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"benutzer": ADMIN, "name": "Tablet Admin"}, A, "PUT"); pruefe(s == 200, "Administrator bindet das Gerät an ein anderes Konto")
    req(GER, "/api/geraet/jetzt", {}, T)
    warte(lambda: req(GER, "/geraet/status")[1]["gebunden"] == "Ada Admin", "Gerät übernimmt die neue Bindung")
    pruefe(req(GER, "/api/ich", None, T)[0] == 401, "Sitzung des bisherigen Kontos endet")
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); pruefe(s == 403, "bisheriges Konto kann sich nicht mehr anmelden", x)
    s, x = req(GER, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); TA = x.get("token"); pruefe(s == 200, "neu gebundenes Konto meldet sich an", x)
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], {"loeschen": True}, A, "PUT"); assert s == 200
    req(GER, "/api/geraet/jetzt", {}, TA)
    warte(lambda: not req(GER, "/geraet/status")[1]["gekoppelt"], "Fernlöschung: Gerät ist entkoppelt")
    s, st = req(GER, "/geraet/status"); pruefe(not st["eingerichtet"] and st["datensaetze"] == 0 and st["dateien"] == 0, "… und leer (keine Konten, keine Daten)", st)
    pruefe(not os.listdir(os.path.join(GDATEN, "dateien")), "… auch die Dateien sind entfernt")
    s, x = req(HOST, "/api/kopplung/geraete", None, A); pruefe("Daten gelöscht" in x["liste"][0]["info"], "Server vermerkt die ausgeführte Löschung", x)
    s, x = req(HOST, "/api/kopplung/geraete/" + G["id"], None, A, "DELETE"); pruefe(s == 200 and not req(HOST, "/api/kopplung/geraete", None, A)[1]["liste"], "Kopplung am Server entfernt")

    # ---------------------------------------------------------------- neu koppeln, am Gerät leeren
    s, x = req(HOST, "/api/kopplung", {"benutzer": ADMIN}, A); CODE = x["code"]
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": CODE, "name": "Tablet 7"}); pruefe(s == 200, "erneut koppeln mit neuem Code", x)
    s, x = req(GER, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); TA = x["token"]
    jetzt(TA); pruefe(hol(GER, TA, "p1")["d"]["rev_nr"] == 2, "Daten sind wieder da")
    s, x = req(GER, "/api/geraet/leeren", {}, TA); pruefe(s == 200, "Gerät leeren", x)
    s, st = req(GER, "/geraet/status"); pruefe(not st["gekoppelt"] and not st["eingerichtet"] and st["datensaetze"] == 0, "Gerät wie neu", st)
    pruefe(not req(HOST, "/api/kopplung/geraete", None, A)[1]["liste"], "… und am Server ausgetragen")

    # ---------------------------------------------------------------- Kopplungscode anfordern: Freigabe durch Administrator oder Projektleiter
    req(HOST, "/api/benutzer", {"login": "paula", "name": "Paula Projekt", "rolle": "Projektleiter", "passwort": "start12345"}, A)
    s, x = req(HOST, "/api/anmelden", {"login": "paula", "passwort": "start12345"}); s, x = req(HOST, "/api/passwort", {"alt": "start12345", "neu": "paulageheim1"}, x["token"]); P_ = x["token"]
    s, x = req(HOST, "/api/kopplung/anfragen", {"name": "Handy Tom", "bemerkung": "neues Diensthandy"}, T_HOST); Q1 = x.get("id"); pruefe(s == 200 and Q1, "Tom fordert im Browser einen Kopplungscode an", x)
    s, x = req(HOST, "/api/kopplung/anfragen", {"name": "noch eins"}, T_HOST); pruefe(s == 409, "nur eine offene Anfrage je Konto")
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "abholen"}, T_HOST); pruefe(s == 409, "ohne Freigabe kein Code", x)
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "frei"}, T_HOST); pruefe(s == 403, "sich selbst freigeben geht nicht (Techniker)", x)
    s, x = req(HOST, "/api/kopplung/anfragen", None, P_); pruefe(x["darf"] and [a for a in x["liste"] if a["id"] == Q1 and a["status"] == "offen" and a["benutzer_name"] == "Tom Tech"], "Projektleiterin sieht die offene Anfrage")
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "frei"}, P_); pruefe(s == 200, "Projektleiterin gibt frei", x)
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "abholen"}, P_); pruefe(s == 403, "den Code holt nur das Konto selbst ab", x)
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "abholen"}, T_HOST); CODE = x.get("code"); pruefe(s == 200 and len(CODE or "") == 8, "Tom erhält den Einmal-Code", x)
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q1, {"aktion": "abholen"}, T_HOST); pruefe(s == 409, "… genau einmal", x)

    # ---------------------------------------------------------------- Koppeln und Abgleich über Bluetooth (Funkweg durch SB_BT_TEST ersetzt)
    BT = {"adresse": "AA:BB:CC:DD:EE:FF", "name": "Büro-PC", "kanal": 22}
    s, x = req(GER, "/geraet/koppeln", {"bt": {"adresse": "kaputt"}, "code": CODE}); pruefe(s == 422, "Bluetooth: ungültige Auswahl des PCs", x)
    s, x = req(GER, "/geraet/koppeln", {"bt": BT, "code": CODE, "name": "Handy Tom"}); pruefe(s == 200 and x["weg"] == "bt", "Koppeln über Bluetooth, ohne Netzwerkadresse", x)
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x["token"]; pruefe(s == 200, "Anmelden nach dem Koppeln über Bluetooth", x)
    gross, klein = b"\xff\xd8" + os.urandom(150 * 1024), b"\xff\xd8kleines Bild"
    s, x = req(HOST, "/api/dateien?anlage=a1&name=gross.jpg&kat=Foto", None, A, "POST", roh=gross); FG = x["id"]
    s, x = req(HOST, "/api/dateien?anlage=a1&name=klein.jpg&kat=Foto", None, A, "POST", roh=klein); FK = x["id"]
    st = jetzt(T); pruefe(st["weg"] == "bt" and not st["fehler"] and st["netz"], "Abgleich läuft über Bluetooth", st)
    pruefe(hol(GER, T, "k1")["d"]["nr"] == "1001" and hol(GER, T, "a1")["d"]["name"] == "BMZ Halle", "Bluetooth: Stammdaten (Kunde, Objekt, Anlage) sind da")
    pruefe(hol(GER, T, "n1").get("fehlt") and hol(GER, T, "p1").get("fehlt") and hol(GER, T, "m1").get("fehlt"), "Bluetooth: Notizen, Prüfungen, Mängel kommen nicht von selbst")
    pruefe(not req(GER, "/api/dateien?anlage=a1", None, T)[1]["liste"], "Bluetooth: keine Dateien von selbst")
    sync(GER, T, {"id": "m7", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "über Bluetooth gemeldet", "status": "offen"}})
    warte(lambda: hol(HOST, A, "m7").get("d", {}).get("text") == "über Bluetooth gemeldet", "Bluetooth: eigene Änderungen gehen an den Server")
    s, st = req(GER, "/api/geraet/laden", {"anlage": "a1"}, T); pruefe(s == 200 and "a1" in st["bt_geladen"], "Anlage am Gerät anfordern", st)
    pruefe(hol(GER, T, "n1")["d"]["text"] == "am Gerät geändert" and hol(GER, T, "p1")["d"]["rev_nr"] == 2 and hol(GER, T, "m1")["d"]["text"] == "Melder 3/2 defekt", "Bluetooth: Daten der angeforderten Anlage sind nachgeladen")
    lst = {f["id"]: f for f in req(GER, "/api/dateien?anlage=a1", None, T)[1]["liste"]}
    pruefe(FG in lst and FK in lst, "Bluetooth: Dateiliste der angeforderten Anlage")
    pruefe(req(GER, "/api/dateien/" + FK, None, T)[1] == klein, "Bluetooth: kleine Datei wird übertragen")
    s, x = req(GER, "/api/dateien/" + FG, None, T); pruefe(s == 404, "Bluetooth: großes Bild nicht (nur über das Netzwerk)", s)
    sync(HOST, A, {"id": "n9", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "neu am Server"}}, {"id": "n8", "art": "notiz", "basis": 0, "felder": {"anlage": "a2", "text": "andere Anlage"}})
    jetzt(T); pruefe(hol(GER, T, "n9")["d"]["text"] == "neu am Server" and hol(GER, T, "n8").get("fehlt"), "Bluetooth: angeforderte Anlage bleibt aktuell, andere nicht")
    s, x = req(GER, "/api/dateien?anlage=a1&name=vomgeraet.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8" + os.urandom(200 * 1024)); FGG = x["id"]
    s, x = req(GER, "/api/dateien?anlage=a1&name=mini.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8mini"); FGK = x["id"]
    st = jetzt(T); pruefe(req(HOST, "/api/dateien/" + FGK, None, A)[1] == b"\xff\xd8mini" and req(HOST, "/api/dateien/" + FGG, None, A)[0] == 404 and st["offen"] == 1, "Bluetooth: kleines Foto geht hoch, das große wartet auf das Netzwerk", st["offen"])
    s, st = req(GER, "/api/geraet/server", {"adresse": HOST}, T); pruefe(s == 200 and st["weg"] == "netz" and st["server"] == HOST.replace("http:", "https:"), "Netzwerkadresse nachgetragen: Abgleich wechselt von selbst ins Netzwerk", st)
    warte(lambda: req(GER, "/geraet/status")[1]["offen"] == 0 and req(HOST, "/api/dateien/" + FGG, None, A)[0] == 200, "Netzwerk: das große Foto des Geräts kommt nach")
    jetzt(T); pruefe(hol(GER, T, "n8")["d"]["text"] == "andere Anlage" and req(GER, "/api/dateien/" + FG, None, T)[1] == gross, "Netzwerk: alles Übrige und das große Bild sind da")
    s, st = req(GER, "/api/geraet/weg", {"wahl": "bt"}, T); pruefe(s == 200 and st["weg"] == "bt" and st["wahl"] == "bt", "Weg von Hand auf Bluetooth gestellt", st)
    s, st = req(GER, "/api/geraet/weg", {"wahl": ""}, T); pruefe(st["weg"] == "netz", "… und zurück auf automatisch")
    s, x = req(GER, "/api/geraet/leeren", {}, T); pruefe(s == 200, "Gerät leeren", x)

    # ---------------------------------------------------------------- Code vom Gerät aus anfordern: nach der Freigabe koppelt es sich selbst
    s, x = req(GER, "/geraet/anfragen", {"adresse": HOST, "login": "tom", "passwort": "falsch"}); pruefe(s == 401, "Anfordern nur mit dem eigenen Passwort", x)
    s, x = req(GER, "/geraet/anfragen", {"adresse": HOST, "login": "tom", "passwort": "tomgeheim1", "name": "Tablet 9"}); pruefe(s == 200 and x["status"] == "offen", "Gerät fordert einen Code an", x)
    s, x = req(GER, "/geraet/anfrage"); pruefe(s == 200 and x["status"] == "offen" and not req(GER, "/geraet/status")[1]["gekoppelt"], "wartet auf die Freigabe", x)
    Q2 = [a for a in req(HOST, "/api/kopplung/anfragen", None, A)[1]["liste"] if a["status"] == "offen"][0]
    pruefe(Q2["geraet"] == "Tablet 9" and Q2["benutzer_name"] == "Tom Tech", "Administrator sieht die Anfrage des Geräts", Q2)
    s, x = req(HOST, "/api/kopplung/anfragen/" + Q2["id"], {"aktion": "frei"}, A); pruefe(s == 200, "Administrator gibt frei")
    s, x = req(GER, "/geraet/anfrage"); pruefe(s == 200 and x["status"] == "gekoppelt" and req(GER, "/geraet/status")[1]["gebunden"] == "Tom Tech", "Gerät holt den Code ab und koppelt sich selbst", x)
    s, x = req(GER, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); T = x["token"]; jetzt(T); pruefe(hol(GER, T, "m7")["d"]["text"] == "über Bluetooth gemeldet", "… Daten sind da")
    s, x = req(GER, "/geraet/anfragen", {"adresse": HOST, "login": "tom", "passwort": "tomgeheim1"}); s2, x2 = req(HOST, "/api/kopplung/anfragen", {"name": "x"}, T_HOST)
    q3 = [a for a in req(HOST, "/api/kopplung/anfragen", None, A)[1]["liste"] if a["status"] == "offen"]
    if q3:
        req(HOST, "/api/kopplung/anfragen/" + q3[0]["id"], {"aktion": "ablehnen"}, A)
        pruefe([a for a in req(HOST, "/api/kopplung/anfragen", None, T_HOST)[1]["liste"] if a["id"] == q3[0]["id"]][0]["status"] == "abgelehnt", "Ablehnen: der Anfragende sieht es")
    s, x = req(GER, "/api/geraet/leeren", {}, T); pruefe(s == 200, "Gerät leeren", x)

    # ---------------------------------------------------------------- Bluetooth-Brücke des Servers: reicht eine Verbindung unverändert an den Server weiter
    sys.path.insert(0, os.path.join(BASIS, "lib"))
    import btbruecke, threading
    a_, b_ = socket.socketpair()
    threading.Thread(target=btbruecke._verbindung, args=(b_, HP), daemon=True).start()
    a_.sendall(b"GET /api/status HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"); a_.settimeout(10); antw = b""
    while True:
        teil = a_.recv(65536)
        if not teil:
            break
        antw += teil
    pruefe(antw.startswith(b"HTTP/1.") and b"BMA Servicebuch" in antw and btbruecke.ZUSTAND["verbindungen"] == 1, "Brücke: Anfrage kommt beim Server an, Antwort zurück", antw[:60])
    s, x = req(HOST, "/api/kopplung/bluetooth", None, A); pruefe(s == 200 and "moeglich" in x and not x["an"] and x["kanal"] == 22, "Bluetooth-Abgleich am Server: Status", x)
    s, x = req(HOST, "/api/kopplung/bluetooth", None, T_HOST); pruefe(s == 403, "… schaltet nur der Administrator")

    # ---------------------------------------------------------------- P1.2: Kennzeichen „wiederherstellen“ geht über ein gekoppeltes Gerät an den Server
    s, x = req(HOST, "/api/benutzer", None, A); PAULA = [b for b in x["liste"] if b["login"] == "paula"][0]["id"]
    s, x = req(HOST, "/api/kopplung", {"benutzer": PAULA}, A); CODE = x["code"]
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": CODE, "name": "Tablet Paula"}); pruefe(s == 200, "Gerät an Paula (Projektleiterin) gekoppelt", x)
    s, x = req(GER, "/api/anmelden", {"login": "paula", "passwort": "paulageheim1"}); TP = x["token"]; jetzt(TP)
    s, x = req(GER, "/api/sync", {"aenderungen": [{"id": "m5", "art": "mangel", "basis": 0, "felder": {"text": "wiederhergestellt"}, "wiederherstellen": True}]}, TP)
    pruefe(s == 200 and not x["fehler"], "Paula stellt m5 am Gerät wieder her", x)
    warte(lambda: hol(HOST, A, "m5").get("weg") is False and hol(HOST, A, "m5")["d"]["text"] == "wiederhergestellt", "Server: m5 über das Gerät wiederhergestellt", 60)

    # ---------------------------------------------------------------- P2.2: listenBasis (anlage.steuer je Id) über ein gekoppeltes Gerät
    # Die Oberfläche kennt nur [X]; das Gerät hat inzwischen Z vom Server geholt. Es hängt Y an → am Server X, Y, Z (Z geht nicht verloren,
    # obwohl der Stand des Geräts am Server aktuell ist: das Gerät reicht die bei sich zusammengeführte Liste weiter).
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")); import listen as LI
    SX, SY, SZ = {"id": "sX", "gruppe": "Sirenen"}, {"id": "sY", "gruppe": "Blitz"}, {"id": "sZ", "gruppe": "Lüftung"}
    sids = lambda b, t: sorted(e["id"] for e in hol(b, t, "a2")["d"].get("steuer") or [])
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX]}}); jetzt(TP)
    warte(lambda: sids(GER, TP) == ["sX"], "Gerät kennt a2.steuer = [X]", 60)
    V_ALT = hol(GER, TP, "a2")["v"]
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX, SZ]}}); jetzt(TP)
    warte(lambda: sids(GER, TP) == ["sX", "sZ"], "Gerät kennt Z vom Server", 60)
    s, x = req(GER, "/api/sync", {"aenderungen": [{"id": "a2", "art": "anlage", "basis": V_ALT, "felder": {"steuer": [SX, SY]}, "listenBasis": {"steuer": {"sX": LI.listen_hash(SX)}}}]}, TP)
    pruefe(s == 200 and not x["fehler"] and sorted(e["id"] for e in x["ergebnisse"][0]["d"]["steuer"]) == ["sX", "sY", "sZ"], "Gerät: je Id zusammengeführt", x)
    jetzt(TP)
    warte(lambda: sids(HOST, A) == ["sX", "sY", "sZ"], "Server: X, Y, Z über das Gerät (nichts verloren)", 60)
    # Review P2.2: Gerät ohne Abgleich im Hintergrund (Takt 1 h), damit die Reihenfolge feststeht
    stopp("geraet"); start("geraet", "3600")
    s, x = req(GER, "/api/anmelden", {"login": "paula", "passwort": "paulageheim1"}); TP = x["token"]; jetzt(TP)
    hb = lambda *L: {e["id"]: LI.listen_hash(e) for e in L}
    lb_senden = lambda L, *basis: req(GER, "/api/sync", {"aenderungen": [{"id": "a2", "art": "anlage", "basis": hol(GER, TP, "a2")["v"], "felder": {"steuer": L},
                                                                            "listenBasis": {"steuer": hb(*basis)}}]}, TP)
    SQ = {"id": "sQ", "gruppe": "Wasser"}
    # (a) zwei Änderungen offline am Gerät, am Server inzwischen Z angelegt → Z bleibt
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX]}}); jetzt(TP)
    pruefe(sids(GER, TP) == ["sX"], "Gerät kennt a2.steuer = [X]", sids(GER, TP))
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX, SZ]}})
    s, x = lb_senden([SX, SY], SX); pruefe(s == 200 and not x["fehler"], "Gerät: erste Änderung (Y)", x)
    s, x = lb_senden([SX, SY, SQ], SX, SY); pruefe(s == 200 and not x["fehler"], "Gerät: zweite Änderung (Q)", x)
    jetzt(TP)
    pruefe(sids(HOST, A) == ["sQ", "sX", "sY", "sZ"], "zwei Änderungen offline + Z am Server: Z bleibt", sids(HOST, A))
    jetzt(TP)
    pruefe(sids(GER, TP) == ["sQ", "sX", "sY", "sZ"], "… und kommt aufs Gerät", sids(GER, TP))
    # (b) Änderung zwischen Senden und Holen: Holen bringt Z, während die Änderung noch wartet → Z bleibt
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX]}}); jetzt(TP)
    pruefe(sids(GER, TP) == ["sX"], "Gerät kennt wieder [X]", sids(GER, TP))
    sync(HOST, A, {"id": "a2", "art": "anlage", "basis": hol(HOST, A, "a2")["v"], "felder": {"steuer": [SX, SZ]}})
    s, x = lb_senden([SX, SY], SX); pruefe(s == 200 and not x["fehler"], "Gerät: Änderung (Y) wartet", x)
    s, x = req(GER, "/api/geraet/laden", {"anlage": "a2"}, TP); pruefe(s == 200, "Gerät holt (ohne zu senden) den Stand mit Z", x)
    jetzt(TP)
    pruefe(sids(HOST, A) == ["sX", "sY", "sZ"], "Änderung zwischen Senden und Holen: Z bleibt", sids(HOST, A))
    # ---------------------------------------------------------------- Wiederaufnahme (30.12.2026): ohne Verbindung fortgesetzt, weitergearbeitet und
    # abgeschlossen bzw. erneut abgebrochen, am Server läuft inzwischen etwas anderes: geht als eine Änderung hin, fertige Arbeit wird angenommen
    AB = {"grund": "Melder fehlen", "zeit": "2026-12-05T09:00:00", "von": "Paula"}; WEITER = dict(AB, weiterVon="Paula", weiterZeit="2026-12-06T08:00:00")
    pg_ = lambda rid, f: req(GER, "/api/sync", {"aenderungen": [{"id": rid, "art": "pruefung", "basis": hol(GER, TP, rid)["v"], "felder": f}]}, TP)[1]["fehler"]
    for rid in ("ibF", "ibA"):
        sync(HOST, A, {"id": rid, "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Inbetriebnahme", "status": "abgebrochen", "abgebrochen": AB, "datum": "2026-12-05", "tage": ["2026-12-05"], "techniker": ["Paula"]}})
    jetzt(TP); sync(HOST, A, {"id": "ibX", "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Wartung", "status": "laufend", "datum": "2026-12-06", "techniker": ["Ada Admin"]}})
    for rid, ende in (("ibF", {"status": "abgeschlossen", "abgeschlossen": "2026-12-06T10:00:00", "protokoll": "<p>IBN</p>"}), ("ibA", {"status": "abgebrochen", "abgebrochen": dict(AB, zeit="2026-12-06T10:00:00")})):
        F = [pg_(rid, f) for f in ({"status": "laufend", "abgebrochen": None, "abbrueche": [WEITER]}, {"bem": "nachgeholt"}, ende)]
        pruefe(not any(F), "Gerät: ohne Verbindung fortgesetzt und beendet (%s)" % ende["status"], F)
    jetzt(TP)
    for rid, st in (("ibF", "abgeschlossen"), ("ibA", "abgebrochen")):
        p = hol(HOST, A, rid)["d"]; pruefe(p["status"] == st and p.get("bem") == "nachgeholt" and p.get("abbrueche") == [WEITER], "Server: Wiederaufnahme samt Ende angenommen (%s)" % st, p)
    stopp("geraet"); start("geraet")
    s, x = req(GER, "/api/anmelden", {"login": "paula", "passwort": "paulageheim1"}); TP = x["token"]
    s, x = req(GER, "/api/geraet/leeren", {}, TP); pruefe(s == 200, "Gerät leeren", x)

    # ---------------------------------------------------------------- eigenständig nutzen, später koppeln
    s, x = req(GER, "/api/einrichten", {"login": "lokal", "name": "Lena Lokal", "passwort": "lokal12345"}); TL = x["token"]; pruefe(s == 200, "Gerät ohne Server einrichten")
    sync(GER, TL, {"id": "k9", "art": "kunde", "basis": 0, "felder": {"name": "Kunde vom Gerät", "nr": "9009"}})
    s, x = req(HOST, "/api/kopplung", {"benutzer": ADMIN}, A); CODE = x["code"]
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": CODE}); pruefe(s == 403, "eingerichtetes Gerät koppelt nur, wer angemeldet ist", x)
    s, x = req(GER, "/geraet/koppeln", {"adresse": HOST, "code": CODE}, TL); pruefe(s == 200, "eigenständiges Gerät nachträglich koppeln", x)
    warte(lambda: hol(HOST, A, "k9").get("d", {}).get("name") == "Kunde vom Gerät", "vorhandener Bestand des Geräts geht an den Server")
    s, x = req(GER, "/api/anmelden", {"login": "lokal", "passwort": "lokal12345"}); pruefe(s == 401, "lokales Konto gibt es nach dem Koppeln nicht mehr")
    s, x = req(GER, "/api/anmelden", {"login": "admin", "passwort": "geheim123"}); pruefe(s == 200 and hol(GER, x["token"], "k9")["d"]["nr"] == "9009", "gebundenes Konto öffnet den Bestand (Schlüssel über den Server)", x)
    print("Kopplung: %d Prüfungen bestanden" % ok)
finally:
    for p in procs.values():
        try:
            p.terminate()
        except Exception:
            pass
    shutil.rmtree(tmp, ignore_errors=True)
