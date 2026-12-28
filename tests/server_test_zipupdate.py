"""Servertest – Update eines ZIP-Ordners (28.12.2026): Knopf, Probelauf, Tausch, Neustart; kaputte Version ändert nichts; Einstellungen und Rechte.
GitHub ist durch Dateien ersetzt. Aufruf: python tests/server_test_zipupdate.py"""
import hashlib, json, os, shutil, sys, time, zipfile
from server_test_update import K, UPD, Umgebung, netz, pruefe, req, vorbereiten
import server_test_update as S

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def bauen(U, version, kaputt=False):
    """Release-ZIP aus der Programmkopie mit anderer Version; update.json dazu."""
    p = os.path.join(U.tmp, "netz.zip")
    with zipfile.ZipFile(p, "w", zipfile.ZIP_DEFLATED) as z:
        for w, _, fs in ((w, d, f) for t in ("lib", "web") for w, d, f in os.walk(os.path.join(U.tmp, t)) if "__pycache__" not in w):
            for f in fs:
                z.write(os.path.join(w, f), "BMA-Servicebuch/" + os.path.relpath(os.path.join(w, f), U.tmp).replace(os.sep, "/"))
        s = open(os.path.join(U.tmp, "server.py"), encoding="utf-8").read()
        a = s.index('VERSION = "'); s = s[:a] + 'VERSION = "%s"' % version + s[s.index("\n", a):]
        z.writestr("BMA-Servicebuch/server.py", s.replace("\ndef main():", "\ndef main():\n    raise SystemExit('kaputt')", 1) if kaputt else s)
        z.write(os.path.join(BASIS, "einstellungen.json"), "BMA-Servicebuch/einstellungen.json")
        z.writestr("BMA-Servicebuch/LIES MICH.txt", "neu")
    b = open(p, "rb").read(); f = {"groesse": len(b), "sha256": hashlib.sha256(b).hexdigest()}
    d = json.dumps({"version": version, "datum": "2026-12-28", "neuerungen": ["Neu"], "dateien": {a: f for a in UPD.DATEIEN}}).encode()
    open(netz(U), "wb").write(UPD.packen(d, K.sign(UPD.ZWECK + d)))


def warte(f, sekunden=120):
    ende = time.time() + sekunden
    while time.time() < ende:
        try:
            x = f()
            if x:
                return x
        except Exception:
            pass
        time.sleep(0.5)


if __name__ == "__main__":
    U = Umgebung()
    try:
        vorbereiten(U)
        p = os.path.join(U.tmp, "lib", "aktualisierung.py"); s = open(p, encoding="utf-8").read()
        open(p, "w", encoding="utf-8").write(s + "\n_info = oeffnen\n\n\ndef oeffnen(url):\n    return open(%r, 'rb') if url.endswith('.zip') else _info(url)\n" % os.path.join(U.tmp, "netz.zip"))
        p = os.path.join(U.tmp, "server.py"); s = open(p, encoding="utf-8").read()
        assert s.count("        time.sleep(30)\n        try:\n            if time.time() - mail") == 1
        open(p, "w", encoding="utf-8").write(s.replace("        time.sleep(30)\n        try:\n            if time.time() - mail", "        time.sleep(1)\n        try:\n            if time.time() - mail"))
        U.start_host(); U.einrichten(); W = U.host
        auf = lambda d: req(W, "/api/update", d, U.A)
        lage = lambda: req(W, "/api/update", None, U.A)[1]
        pruefe(lage()["einspielen"] is None and auf({"modus": "auto"})[0] == 400, "kein ZIP-Ordner: nur Hinweis")
        open(os.path.join(U.tmp, "LIES MICH.txt"), "w").write("alt")
        x = lage(); pruefe(x["einspielen"] == "zip" and x["wunsch"] == {"modus": "auto", "von": "02:00", "bis": "04:00"} and not x["wartet"], "ZIP-Ordner: Vorgabe automatisch, 02:00–04:00", x)
        pruefe(auf({"modus": "melden"})[1]["wunsch"]["modus"] == "melden", "nur melden (hält auch die Uhr aus dem Test heraus)")
        pruefe(auf({"von": "22:30", "bis": "01:00"})[1]["wunsch"]["von"] == "22:30", "Zeitfenster gespeichert")
        pruefe(auf({"von": "9:00", "bis": "10:00"})[0] == 400 and auf({"von": "03:00", "bis": "03:00"})[0] == 400, "ungültiges Zeitfenster abgelehnt")
        for d in ({"modus": "auto"}, {"aktion": "einspielen"}, {"von": "01:00", "bis": "02:00"}):
            pruefe(req(W, "/api/update", d, U.tok["tom"])[0] == 403, "Techniker darf nicht: %s" % list(d))
        pruefe(auf({"aktion": "einspielen"})[0] == 400, "ohne neue Version kein Einspielen")
        bauen(U, "99.1.0", True); auf({"aktion": "suchen"}); pruefe(auf({"aktion": "einspielen"})[0] == 200, "Knopf angenommen")
        x = warte(lambda: lage() if lage()["ergebnis"]["ergebnis"] == "fehler" else None)
        pruefe(x and x["version"] != "99.1.0" and "Probelauf" in x["ergebnis"]["text"] and open(os.path.join(U.tmp, "LIES MICH.txt")).read() == "alt", "kaputte Version: Server läuft weiter, nichts geändert", x)
        bauen(U, "99.2.0"); auf({"aktion": "suchen"}); auf({"aktion": "einspielen"})
        x = warte(lambda: lage() if lage()["version"] == "99.2.0" else None)
        pruefe(x and x["ergebnis"]["ergebnis"] == "ok" and not x["neu"] and not x["wartet"], "neue Version läuft, Anmeldung und Daten sind noch da", x or lage())
        pruefe(open(os.path.join(U.tmp, "LIES MICH.txt")).read() == "neu" and json.load(open(os.path.join(U.tmp, "einstellungen.json")))["port"] == U.hp, "Programm getauscht, Einstellungen behalten")
        pruefe(os.path.exists(os.path.join(U.tmp, "vorherige-version", "server.py")) and not os.path.exists(os.path.join(U.tmp, ".update-neu")) and not os.path.exists(os.path.join(U.tmp, "daten", "update")), "vorherige Version aufgehoben, Ablage leer")
        pruefe(U.procs["host"].poll() is None, "derselbe Prozess läuft weiter")
    finally:
        U.ende()
    print("Update im ZIP-Ordner: %d bestanden, %d Fehler" % (S.ok, len(S.fehler)))
    sys.exit(1 if S.fehler else 0)
