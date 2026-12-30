"""Browsertest mit frischem Server starten: Repo in ein Temp-Verzeichnis kopieren (ohne .git und daten), leerer Datenordner,
freier Port, https aus. Aufruf: python tests/mit_server.py tests/browser_layout.py [weitere Argumente]
Der Test bekommt die Adresse des Servers als erstes Argument; der Exit-Code des Tests wird durchgereicht."""
import os, sys, json, shutil, socket, subprocess, tempfile, time, urllib.request

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def frei():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    test = os.path.abspath(sys.argv[1])
    tmp = tempfile.mkdtemp(prefix="sb-test-")
    ziel = os.path.join(tmp, "sb")
    shutil.copytree(BASIS, ziel, ignore=shutil.ignore_patterns(".git", "daten", ".superpowers", "__pycache__", "*.pyc"))
    port = frei()
    with open(os.path.join(ziel, "einstellungen.json"), "w", encoding="utf-8") as f:
        json.dump({"port": port, "https_port": 0, "daten": "daten", "passwortregeln": "einfach"}, f)
    log = open(os.path.join(tmp, "server.log"), "w")
    srv = subprocess.Popen([sys.executable, "server.py"], cwd=ziel, stdout=log, stderr=subprocess.STDOUT)
    url = "http://localhost:%d" % port
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(url + "/api/status", timeout=1).read(); break
            except Exception:
                if srv.poll() is not None:
                    raise SystemExit("Server beendet sich sofort – siehe " + log.name)
                time.sleep(0.1)
        r = subprocess.run([sys.executable, test, url] + sys.argv[2:])
        return r.returncode
    finally:
        srv.terminate()
        try:
            srv.wait(5)
        except Exception:
            srv.kill()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
