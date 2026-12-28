"""Tests der Installation (installation/installiert.py): Daten getrennt vom Programm, Update mit Sicherung, Rückweg, Übernahme aus dem ZIP-Ordner.
Aufruf: python tests/installation_test.py"""
import json, os, shutil, socket, sqlite3, subprocess, sys, tempfile, time
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(W, "installation"))
import installiert as I

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


def db_neu(datei, wert):
    os.makedirs(os.path.dirname(datei), exist_ok=True)
    c = sqlite3.connect(datei); c.execute("CREATE TABLE IF NOT EXISTS t(x)"); c.execute("INSERT INTO t VALUES(?)", (wert,)); c.commit(); c.close()


def db_werte(datei):
    c = sqlite3.connect(datei); r = [x[0] for x in c.execute("SELECT x FROM t")]; c.close(); return r


def meldung(f, *a, **k):
    try:
        f(*a, **k)
    except I.Meldung as e:
        return str(e)
    return ""


def start(*a):
    return subprocess.Popen([sys.executable, os.path.join(W, "installation", "installiert.py"), *a], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)


T = tempfile.mkdtemp(prefix="sb_inst_")
try:
    # Update
    o = os.path.join(T, "update"); db = os.path.join(o, "daten", "servicebuch.db"); db_neu(db, "alt")
    I._schreiben(os.path.join(o, "installation.json"), {"version": "1.9.0"})
    s = I.update_vorbereiten(o, "1.10.0")
    pruefe(s and db_werte(s) == ["alt"], "Update: Datenbank vorher gesichert")
    pruefe(I.update_vorbereiten(o, "1.10.0") is None, "zweiter Start derselben Version sichert nicht erneut")
    pruefe(not I.darf(o, "1.9.9") and I.darf(o, "1.10.0"), "ältere Version über neueren Daten abgelehnt (Zahlenvergleich)")
    pruefe("1.10.0" in meldung(I.update_vorbereiten, o, "1.9.9"), "Meldung nennt die Version der Daten")
    db_neu(db, "neu")
    pruefe(I.zurueck(o, "1.10.0") and db_werte(db) == ["alt"] and I.stand(o)["version"] == "1.9.0", "Rückweg holt Datenbank und Version zurück")
    geheim = os.path.join(T, "geheim.db"); db_neu(geheim, "geheim")
    for boese in (geheim, "../../geheim.db", "..\\..\\geheim.db"):
        I._schreiben(os.path.join(o, "installation.json"), {"version": "1.10.0", "vorher": "1.9.0", "sicherung": boese}); I.zurueck(o, "1.10.0")
        pruefe(db_werte(db) == ["alt"], "Rückweg holt keine fremde Datei: " + os.path.basename(boese))
    if os.name != "nt":
        os.symlink(geheim, os.path.join(o, "vor-update", "l.db")); I._schreiben(os.path.join(o, "installation.json"), {"version": "1.10.0", "vorher": "1.9.0", "sicherung": "l.db"}); I.zurueck(o, "1.10.0")
        pruefe(db_werte(db) == ["alt"], "Rückweg folgt keinem Verweis"); os.remove(os.path.join(o, "vor-update", "l.db"))
    pruefe(not I.zurueck(o, "1.10.0") and db_werte(db) == ["alt"], "Rückweg ohne begonnenes Update ändert nichts")
    for i in range(5):
        with open(os.path.join(o, "vor-update", "2020010%d-000000_1.db" % i), "w"): pass
    I.update_vorbereiten(o, "2.0.0")
    pruefe(len(os.listdir(os.path.join(o, "vor-update"))) == 3, "nur die letzten drei Sicherungen bleiben")

    # Einrichten und Übernahme
    alt = os.path.join(T, "zip"); db_neu(os.path.join(alt, "daten", "servicebuch.db"), "zip")
    os.makedirs(os.path.join(alt, "daten", "dateien")); open(os.path.join(alt, "daten", "dateien", "a.pdf"), "w").close()
    p = freier_port()
    with open(os.path.join(alt, "einstellungen.json"), "w", encoding="utf-8-sig") as f:
        json.dump({"port": p, "daten": "daten", "zertifikat": "x.crt", "schluessel": "x.key", "offline_tage": 7}, f)
    for x in ("x.crt", "x.key"):
        with open(os.path.join(alt, x), "w") as f: f.write(x)
    z = os.path.join(T, "ziel"); I.einrichten(z, von=alt)
    e = I._lesen(os.path.join(z, "einstellungen.json"))
    pruefe(db_werte(os.path.join(z, "daten", "servicebuch.db")) == ["zip"] and os.path.exists(os.path.join(z, "daten", "dateien", "a.pdf")), "Übernahme: Datenbank und Dateien kopiert")
    pruefe(e["offline_tage"] == 7 and e["port"] == p and e["daten"] == os.path.join(z, "daten"), "Übernahme: Einstellungen behalten, Datenordner neu", e)
    pruefe(open(e["zertifikat"]).read() == "x.crt" and e["zertifikat"].startswith(z), "Übernahme: eigenes Zertifikat mitgenommen")
    pruefe(db_werte(os.path.join(alt, "daten", "servicebuch.db")) == ["zip"], "Übernahme: Original unverändert")
    pruefe("schon Daten" in meldung(I.einrichten, z, von=alt), "vorhandene Daten werden nie überschrieben")
    pruefe("keine Daten" in meldung(I.einrichten, os.path.join(T, "z2"), von=T), "falscher Ordner: verständliche Meldung")
    wal = os.path.join(T, "wal"); q = os.path.join(wal, "daten", "servicebuch.db"); db_neu(q, "a")
    c = sqlite3.connect(q); c.execute("PRAGMA journal_mode=WAL"); c.execute("INSERT INTO t VALUES('nur in der WAL')"); c.commit()
    vorher = sorted(os.listdir(os.path.dirname(q))); z3 = os.path.join(T, "zw"); I._schreiben(os.path.join(wal, "einstellungen.json"), {"port": freier_port()})
    I.einrichten(z3, von=wal)
    pruefe(db_werte(os.path.join(z3, "daten", "servicebuch.db")) == ["a", "nur in der WAL"] and sorted(os.listdir(os.path.dirname(q))) == vorher, "Übernahme nimmt Einträge aus der WAL-Datei mit, Quelle unberührt")
    c.close()
    mist = os.path.join(T, "mist"); os.makedirs(os.path.join(mist, "daten")); I._schreiben(os.path.join(mist, "einstellungen.json"), {"port": freier_port()})
    with open(os.path.join(mist, "daten", "servicebuch.db"), "w") as f: f.write("kein sqlite" * 100)
    pruefe("beschädigt" in meldung(I.einrichten, os.path.join(T, "zm"), von=mist) and not os.path.exists(os.path.join(T, "zm", "daten")), "beschädigte Datenbank: Meldung, nichts angelegt")
    I.einrichten(z, port=8099); e = I._lesen(os.path.join(z, "einstellungen.json"))
    pruefe(e["port"] == 8099 and e["offline_tage"] == 7, "erneutes Einrichten ändert nur den Port")

    pruefe("gültiger Port" in meldung(I.port_pruefen, "abc") and "gültiger Port" in meldung(I.port_pruefen, "80"), "ungültiger Port: Meldung")
    with socket.socket() as b:
        b.bind(("0.0.0.0", 0)); b.listen()
        pruefe("belegt" in meldung(I.port_pruefen, b.getsockname()[1]), "belegter Port: Meldung vor dem Start")
    pruefe(meldung(I.port_pruefen, freier_port()) == "", "freier Port angenommen")

    # Server wie installiert
    s1 = os.path.join(T, "server mit leer"); p = freier_port(); I.einrichten(s1, port=p)
    e = I._lesen(os.path.join(s1, "einstellungen.json")); e["https_port"] = 0; I._schreiben(os.path.join(s1, "einstellungen.json"), e)
    pr = start("server", "--ordner", s1)
    pruefe(I.warten(p, 30), "Server antwortet")
    pruefe(os.path.exists(os.path.join(s1, "daten", "servicebuch.db")) and I.stand(s1).get("version") == I.version(), "Daten im eigenen Ordner, Version vermerkt")
    alt2 = os.path.join(T, "laeuft"); db_neu(os.path.join(alt2, "daten", "servicebuch.db"), "x"); I._schreiben(os.path.join(alt2, "einstellungen.json"), {"port": p})
    pruefe("läuft noch" in meldung(I.einrichten, os.path.join(T, "z3"), von=alt2), "Übernahme bei laufendem Server abgelehnt")
    pr.terminate(); pr.wait(20)

    # Laptop wie installiert
    l1 = os.path.join(T, "laptop"); p = str(freier_port())
    pr = start("laptop", "--ordner", l1, "--ohne-fenster", "--port", p)
    pruefe(I.warten(int(p), 30) and (I.antwortet(int(p), "/geraet/status") or {}).get("geraet"), "Laptop antwortet als Gerät")
    zweit = start("laptop", "--ordner", l1, "--ohne-fenster", "--port", p)
    pruefe(zweit.wait(20) == 0 and pr.poll() is None, "zweiter Aufruf startet nichts doppelt")
    pruefe(start("beenden", "--ordner", l1, "--port", p).wait(40) == 0 and pr.wait(20) == 0, "Beenden schließt das laufende Servicebuch")
    with socket.socket() as b:
        b.bind(("127.0.0.1", 0)); b.listen()
        r = start("laptop", "--ordner", l1, "--ohne-fenster", "--port", str(b.getsockname()[1])); aus = r.communicate(timeout=30)[0].decode("utf-8")
        pruefe(r.returncode == 1 and "belegt" in aus and "Traceback" not in aus, "fremdes Programm auf dem Port: verständliche Meldung", aus)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("Installation: %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
