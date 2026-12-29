"""Automatische Updates mit Docker (docker/aktualisieren.py, start.py zurueck) ohne Docker und ohne Netz. Den ganzen Ablauf samt aktualisieren.sh prüft tests/docker_test.sh.
Aufruf: python tests/docker_update_test.py"""
import datetime, hashlib, importlib.util, io, json, os, shutil, sqlite3, sys, tempfile, time, zipfile
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


T = tempfile.mkdtemp(prefix="sb-du-")
P, D = os.path.join(T, "prog"), os.path.join(T, "daten")
os.makedirs(P); os.makedirs(D)
os.environ.update(SB_PROGRAMM=P, SB_ORDNER=D)


def modul(name):
    s = importlib.util.spec_from_file_location("d_" + name, os.path.join(W, "docker", name + ".py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


A = modul("aktualisieren"); U = A.U
K = Ed25519PrivateKey.generate(); U.SCHLUESSEL = [K.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()]
netz = {}
U.oeffnen = lambda url: io.BytesIO(netz[url])


def freigeben(v):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for n, i in (("server.py", 'VERSION = "%s"\n' % v), ("lib/neu.py", v), ("docker/aktualisieren.sh", "neu"), ("docker-compose.yml", "neu"), (".env", "BÖSE"), ("daten/x", "BÖSE")):
            z.writestr("BMA-Servicebuch/" + n, i)
    b = b.getvalue(); f = {"groesse": len(b), "sha256": hashlib.sha256(b).hexdigest()}
    d = json.dumps({"version": v, "datum": "2026-12-29", "neuerungen": [], "dateien": {a: f for a in U.DATEIEN}}).encode()
    netz.update({U.QUELLE: U.packen(d, K.sign(U.ZWECK + d)), U.datei_adresse("zip", v): b})


def wunsch(jetzt, modus="melden"):
    json.dump({"modus": modus, "von": "02:00", "bis": "04:00", "jetzt": jetzt, "version": "9.9.9", "quelle": "https://example.org"}, open(os.path.join(D, "update-wunsch.json"), "w"))


stand = lambda: json.load(open(A.STAND))
lies = lambda n: open(os.path.join(P, n), encoding="utf-8").read()
NACHT = datetime.datetime(2026, 12, 29, 2, 30)
try:
    pruefe(A.summe(os.path.join(W, "docker-compose.yml")) in A.COMPOSE, "die ausgelieferte docker-compose.yml steht in COMPOSE (nach jeder Änderung ergänzen)", A.summe(os.path.join(W, "docker-compose.yml")))
    df = open(os.path.join(W, "Dockerfile"), encoding="utf-8").read(); pruefe("docker/aktualisieren.py" in df and "!docker/aktualisieren.py" in open(os.path.join(W, ".dockerignore")).read(), "das Image enthält aktualisieren.py")
    open(os.path.join(P, "server.py"), "w").write('VERSION = "1.0.0"\n'); shutil.copy(os.path.join(W, "docker-compose.yml"), P)
    os.makedirs(os.path.join(P, "docker")); open(os.path.join(P, "docker", "aktualisieren.sh"), "w").write("alt"); os.makedirs(os.path.join(P, "daten")); open(os.path.join(P, ".env"), "w").write("SB_PORT=1")
    freigeben("1.1.0")
    pruefe(A.suchen(NACHT) == 0 and os.path.exists(os.path.join(A.ABLAGE, "takt")) and not os.path.exists(A.STAND), "ohne Wunsch des Servers: nur ein Lebenszeichen")
    wunsch(""); pruefe(A.suchen(NACHT) == 0 and "1.0.0" in lies("server.py"), "nur melden: nichts")
    os.remove(os.path.join(D, "update-wunsch.json")); os.symlink(os.path.join(T, "x"), os.path.join(D, "update-wunsch.json")); json.dump({"jetzt": "a" * 16}, open(os.path.join(T, "x"), "w"))
    pruefe(A.suchen(NACHT) == 0, "Verweis statt Datei: ignoriert"); os.remove(os.path.join(D, "update-wunsch.json"))
    os.makedirs(os.path.join(P, ".git")); wunsch("1" * 16); pruefe(A.suchen(NACHT) == 0 and "Git" in stand()["text"], "Programmordner aus Git: nicht anfassen", stand()); os.rmdir(os.path.join(P, ".git"))
    open(os.path.join(P, "docker-compose.yml"), "a").write("# eigen\n"); wunsch("2" * 16); pruefe(A.suchen(NACHT) == 0 and ".env" in stand()["text"] and "1.0.0" in lies("server.py"), "eigene docker-compose.yml: nicht überschreiben", stand())
    b = open(os.path.join(W, "docker-compose.yml"), "rb").read(); open(os.path.join(P, "docker-compose.yml"), "wb").write(b.replace(b"\n", b"\r\n"))
    wunsch("3" * 16); r = A.suchen(NACHT)
    pruefe(r == 10 and '"1.1.0"' in lies("server.py") and stand()["ergebnis"] == "laeuft" and lies("docker/aktualisieren.sh") == "neu", "auf Knopfdruck: Programm getauscht (Windows-Zeilenenden stören nicht)", (r, stand()))
    pruefe(lies(".env") == "SB_PORT=1" and os.listdir(os.path.join(P, "daten")) == [] and not os.path.exists(os.path.join(P, ".update-neu")) and not os.path.exists(os.path.join(A.ABLAGE, "laden")), ".env und Daten bleiben, nichts liegt herum")
    pruefe(A.suchen(NACHT) == 11, "unterbrochen: beim nächsten Mal weiter bauen")
    A.gelungen(); pruefe(stand()["ergebnis"] == "ok" and not stand()["gescheitert"] and A.suchen(NACHT) == 0, "gelungen: Ruhe", stand())
    pruefe(os.stat(A.STAND).st_mode & 0o777 == 0o644, "der Server darf den Stand lesen")
    freigeben("1.2.0"); shutil.copy(os.path.join(W, "docker-compose.yml"), P); wunsch("3" * 16, "auto"); r = A.suchen(NACHT); pruefe(r == 10 and '"1.2.0"' in lies("server.py"), "nachts von selbst", (r, stand()))
    A.zurueck(); s = stand(); pruefe('"1.1.0"' in lies("server.py") and lies("lib/neu.py") == "1.1.0" and s["ergebnis"] == "fehler" and s["gescheitert"] == "1.2.0" and "läuft wieder Version 1.1.0" in s["text"], "startet nicht: vorige Dateien zurück", s)
    pruefe(A.suchen(NACHT + datetime.timedelta(days=1)) == 0 and '"1.1.0"' in lies("server.py"), "gescheiterte Version kommt nachts nicht wieder")
    A.merken(dict(stand(), ergebnis="laeuft", version="1.2.0")); pruefe(A.suchen(NACHT) == 0 and stand()["ergebnis"] == "fehler", "vor dem Tausch unterbrochen: vermerkt, nichts geändert", stand())

    # ---- Datenbank zurückholen
    S = modul("start"); v = S.version(); db = os.path.join(D, "servicebuch.db")

    def wert(x=None):
        c = sqlite3.connect(db)
        if x: c.execute("CREATE TABLE IF NOT EXISTS t(a)"); c.execute("DELETE FROM t"); c.execute("INSERT INTO t VALUES(?)", (x,)); c.commit()
        w = c.execute("SELECT a FROM t").fetchone()[0]; c.close(); return w
    wert("vorher"); S.schreiben(os.path.join(D, "installation.json"), {"version": v}); pruefe(S.zurueck() is False, "neue Version nie gestartet: Datenbank bleibt")
    S.update_vorbereiten("99.0.0"); wert("nachher"); pruefe(S.zurueck() and wert() == "vorher" and S.lesen(os.path.join(D, "installation.json")) == {"version": v}, "Datenbank von vor dem Update zurückgeholt")
    pruefe(S.zurueck() is False, "… nur einmal")
    S.schreiben(os.path.join(D, "installation.json"), {"version": "99.0.0", "vorher": "0.1.0", "sicherung": None}); pruefe(S.zurueck() is False, "Datenbank einer anderen Version: nicht anfassen")

    # ---- Anzeige am Server
    sys.path.insert(0, W); import server
    t = os.path.join(T, "takt"); server.UPDATE.update(art="docker", ordner=D, stand=A.STAND, takt=t)
    pruefe(server.update_art() is None, "ohne Zeitplan: nur melden"); open(t, "w").close(); pruefe(server.update_art() == "docker", "mit Zeitplan: automatisch")
    os.utime(t, (time.time() - 4 * 3600,) * 2); pruefe(server.update_art() is None, "Zeitplan steht seit Stunden: nur melden")
finally:
    shutil.rmtree(T, ignore_errors=True)
print("Docker-Updates: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
