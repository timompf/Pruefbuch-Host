"""Tests des Starts im Container (docker/start.py) ohne Docker: Einstellungen, Sicherung vor dem Update, Adresse und Ports von außen, Dateien des Images.
Mit Docker prüft tests/docker_test.sh das fertige Image. Aufruf: python tests/docker_start_test.py"""
import json, os, re, shutil, signal, socket, sqlite3, subprocess, sys, tempfile, time, urllib.request
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


def req(pfad, d=None, token=None, host=None):
    r = urllib.request.Request("http://127.0.0.1:%d%s" % (P1, pfad), json.dumps(d).encode() if d is not None else None, {"Content-Type": "application/json"})
    if token: r.add_header("Authorization", "Bearer " + token)
    if host: r.add_header("Host", host)
    with urllib.request.urlopen(r, timeout=20) as a:
        return json.loads(a.read())


def umgebung(**k):
    return dict({x: y for x, y in os.environ.items() if not x.startswith("SB_")}, SB_ORDNER=o, SB_INNEN=str(P1), SB_INNEN_HTTPS=str(P2),
                PUID=str(os.getuid()), PGID=str(os.getgid()), PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8", **k)


START = [sys.executable, os.path.join(W, "docker", "start.py")]


def lauf(*a, **k):
    return subprocess.run(START + list(a), env=umgebung(**k), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)


def server(**k):
    # Strg+C ausdrücklich einschalten: läuft der Test als Hintergrundauftrag einer Shell, ist es dort abgeschaltet und halt() bliebe ohne Wirkung
    p = subprocess.Popen(START, env=umgebung(**k), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, preexec_fn=lambda: signal.signal(signal.SIGINT, signal.SIG_DFL))
    for _ in range(120):
        if p.poll() is not None or lauf("gesund").returncode == 0: break
        time.sleep(0.25)
    return p


def halt(p):
    p.send_signal(signal.SIGINT)
    return p.communicate(timeout=20)[0].decode("utf-8")


T = tempfile.mkdtemp(prefix="sb_docker_"); o = os.path.join(T, "daten"); os.makedirs(o)
P1, P2 = freier_port(), freier_port()
try:
    # erster Start mit den Daten einer älteren Installation (Datenbank direkt im Volume, noch ohne Vermerk)
    c = sqlite3.connect(os.path.join(o, "servicebuch.db")); c.execute("CREATE TABLE vorher(x)"); c.commit(); c.close()
    pruefe(lauf("gesund").returncode == 1, "gesund meldet einen stehenden Server")
    p = server(SB_ADRESSE="192.168.1.10", SB_PORT="9080", SB_HTTPS_PORT="9443")
    pruefe(p.poll() is None, "Server startet und meldet sich gesund")
    x = req("/api/einrichten", {"name": "Anna Muster", "login": "anna", "passwort": "Laterne-am-Kanal-7"}); tok = x.get("token")
    pruefe(bool(tok), "erster Administrator angelegt", x)
    z = req("/api/zugang", token=tok)
    pruefe(z["ips"] == ["192.168.1.10"] and z["ports"]["http"] == 9080 and z["ports"]["https"] == 9443 and z["https"]["port"] == 9443 and not z["hinweis"],
           "Kopplung nennt Adresse und Ports von außen", z)
    pruefe(z["adressen"] == ["https://192.168.1.10:9080", "https://192.168.1.10:9443"], "Adressen für den QR-Code", z["adressen"])
    aus = halt(p)
    pruefe("Server beendet." in aus, "Strg+C (STOPSIGNAL) beendet geordnet", aus)
    s = os.listdir(os.path.join(o, "vor-update"))
    pruefe(len(s) == 1 and sqlite3.connect(os.path.join(o, "vor-update", s[0])).execute("SELECT name FROM sqlite_master").fetchall() == [("vorher",)],
           "Datenbank vor dem Update gesichert", s)
    e = json.load(open(os.path.join(o, "einstellungen.json"), encoding="utf-8"))
    pruefe(e.get("sicherung_tage") == 14 and not {"port", "daten", "adresse"} & set(e), "einstellungen.json im Volume, ohne wirkungslose Werte", e)
    pruefe(os.path.exists(os.path.join(o, "servicebuch.db")) and os.path.exists(os.path.join(o, "zertifikat", "server.key")), "Daten und Zertifikat liegen im Volume")
    pruefe(os.stat(os.path.join(o, "zertifikat", "server.key")).st_mode & 0o077 == 0, "privater Schlüssel nur für den Besitzer lesbar")

    # Neustart ohne SB_ADRESSE, geänderte Einstellungen gelten
    e["max_upload_mb"] = 77; json.dump(e, open(os.path.join(o, "einstellungen.json"), "w"))
    p = server(SB_ADRESSE="")
    tok = req("/api/anmelden", {"login": "anna", "passwort": "Laterne-am-Kanal-7"})["token"]
    pruefe(req("/api/zugang", token=tok, host="nas.example:8080")["ips"] == ["nas.example"], "ohne SB_ADRESSE: Adresse, über die der Browser kommt")
    z = req("/api/zugang", token=tok, host="localhost:8080")
    pruefe(z["ips"] == [] and "SB_ADRESSE" in z["hinweis"], "über localhost: Hinweis statt Container-Adresse", z)
    aus = halt(p)
    pruefe(len(os.listdir(os.path.join(o, "vor-update"))) == 1, "Neustart derselben Version sichert nicht erneut")
    a = lauf(SB_PORT="achtzig"); pruefe(a.returncode == 1 and b"SB_PORT" in a.stdout, "falscher Port wird benannt", a.stdout)
    a = lauf(SB_ADRESSE="http://x:1"); pruefe(a.returncode == 1 and b"SB_ADRESSE" in a.stdout, "Adresse mit http:// abgelehnt", a.stdout)
    json.dump({"version": "99.0.0"}, open(os.path.join(o, "installation.json"), "w"))
    a = lauf(); pruefe(a.returncode == 1 and b"99.0.0" in a.stdout, "ältere Version startet nicht auf neueren Daten", a.stdout)
    open(os.path.join(o, "einstellungen.json"), "w").write("{kaputt")
    a = lauf(); pruefe(a.returncode == 1 and b"einstellungen.json" in a.stdout and b"Traceback" not in a.stdout, "fehlerhafte Einstellungen verständlich gemeldet", a.stdout)

    # Image: alles, was das Dockerfile kopiert, ist da und nicht durch .dockerignore ausgeschlossen
    d = open(os.path.join(W, "Dockerfile"), encoding="utf-8").read()
    q = [x for z in re.findall(r"^COPY (.+)$", d, re.M) for x in z.split()[:-1]]
    frei = [z[1:] for z in open(os.path.join(W, ".dockerignore"), encoding="utf-8").read().split("\n") if z.startswith("!")]
    pruefe(q and sorted(q) == sorted(frei) and all(os.path.exists(os.path.join(W, x)) for x in q), "Dockerfile und .dockerignore passen zusammen", (q, frei))
finally:
    shutil.rmtree(T, ignore_errors=True)
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
