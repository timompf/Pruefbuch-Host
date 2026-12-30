"""Servertests Betrieb (Gesamtprüfung 30.12.2026): voller Speicher, zurückgespielte Sicherung, erneuertes Zertifikat.
  * Voller Speicher: Schreiben scheitert mit klarer Meldung (507) statt „Interner Fehler“; Lesen geht weiter, danach ist alles heil.
  * Sicherung zurückgespielt: Der Server liefert den Stand der Sicherung; ein gekoppeltes Gerät lädt ihn neu, verwirft, was der Server nicht mehr
    kennt, und sendet, was es noch nicht abgeglichen hatte.
  * Fehlt nach dem Zurückspielen der Ordner „zertifikat“, sagt das Gerät, dass sich das Zertifikat geändert hat (nicht nur „nicht erreichbar“).
Aufruf: python tests/server_test_betrieb.py"""
import os, sys, time, shutil, signal, sqlite3, subprocess, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1
        print("  ok   " + t)
    else:
        fehler.append(t)
        print("  FEHLER " + t + ("" if zeig is None else " → " + str(zeig)[:400]))


def notiz(rid, text):
    return {"id": rid, "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": text}}


def ids(basis, tok):
    s, x = req(basis, "/api/sync?seit=0", None, tok)
    return {e["id"] for e in x.get("eintraege", []) if not e.get("geloescht")} if s == 200 else (s, x)


def db_heil(U):
    c = sqlite3.connect(os.path.join(U.tmp, "daten", "servicebuch.db"))
    try:
        return c.execute("PRAGMA integrity_check").fetchone()[0]
    finally:
        c.close()


def test_voller_speicher():
    """Zwei Wege zum vollen Speicher: eine Größengrenze je Datei (überall unter Linux/macOS) und ein wirklich voller, 8 MB kleiner Datenträger
    (braucht Root-Rechte zum Einhängen; sonst übersprungen)."""
    if os.name != "posix":
        print("  (voller Speicher: nur unter Linux/macOS prüfbar)")
        return
    import resource
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(); U.stopp("host")

        def begrenzen():      # keine Datei darf größer werden als 3 MB
            signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
            resource.setrlimit(resource.RLIMIT_FSIZE, (3_000_000, 3_000_000))
        U.procs["host"] = subprocess.Popen([sys.executable, "server.py"], cwd=U.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=begrenzen)
        U._warte(U.host); U.admin_neu()
        s, x = req(U.host, "/api/dateien?anlage=a1&name=voll.pdf&kat=Plan", None, U.A, "POST", roh=b"%PDF-1.4 " + os.urandom(4_000_000), timeout=30)
        pruefe(s == 507 and "Speicher" in str(x.get("fehler")) and "voll" in str(x.get("fehler")), "Datei passt nicht mehr auf den Speicher: 507 mit klarer Meldung", (s, x))
        s, x = req(U.host, "/api/dateien?anlage=a1", None, U.A)
        pruefe(s == 200 and not [f for f in x.get("liste", []) if f.get("name") == "voll.pdf"], "die nicht gespeicherte Datei steht nicht in der Liste", x)
        pruefe(isinstance(ids(U.host, U.A), set), "Lesen geht weiter")
        U.stopp("host", True)
        pruefe(db_heil(U) == "ok", "Datenbank danach heil")
    finally:
        U.ende()
    klein = tempfile.mkdtemp(prefix="sbvoll_")
    if subprocess.run(["mount", "-t", "tmpfs", "-o", "size=8m", "tmpfs", klein], capture_output=True).returncode != 0:
        print("  (wirklich voller Datenträger: braucht Root-Rechte, übersprungen)")
        os.rmdir(klein)
        return
    U = Umgebung({"daten": os.path.join(klein, "daten")})
    try:
        U.start_host(); U.einrichten()
        with open(os.path.join(klein, "fuell"), "wb") as f:      # 5 der 8 MB belegen; den Rest füllt die Datenbank
            f.write(os.urandom(5_000_000))
        s, x = 200, {}
        for i in range(600):
            s, x = req(U.host, "/api/sync", {"aenderungen": [notiz("v%d_%d" % (i, k), "v" * 3000) for k in range(10)]}, U.A, timeout=30)
            if s != 200:
                break
        pruefe(s == 507 and "voll" in str(x.get("fehler")), "Änderung bei vollem Datenträger: 507 mit klarer Meldung", (s, x))
        s, x = req(U.host, "/api/sicherung", {}, U.A)
        pruefe(s == 507, "Sicherung bei vollem Datenträger: 507", (s, x))
        pruefe(isinstance(ids(U.host, U.A), set), "Lesen geht bei vollem Datenträger weiter")
        s, x = req(U.host, "/api/anmelden", {"login": "admin", "passwort": "falsch-falsch"})
        pruefe(s == 401, "Anmeldung antwortet weiter", (s, x))
        U.stopp("host")
        d = os.path.join(klein, "daten")
        c = sqlite3.connect(os.path.join(d, "servicebuch.db"))
        heil = c.execute("PRAGMA integrity_check").fetchone()[0]
        c.close()
        fuell = os.path.join(klein, "fuell")            # Platz schaffen: der Füllstoff des Tests weg
        if os.path.exists(fuell):
            os.remove(fuell)
        U.start_host(); U.admin_neu()
        s, x = req(U.host, "/api/sync", {"aenderungen": [notiz("nachher", "geht wieder")]}, U.A)
        pruefe(heil == "ok" and s == 200 and not x.get("fehler"), "Datenbank heil; mit freiem Platz geht das Schreiben wieder", (heil, s, x))
    finally:
        U.ende()
        subprocess.run(["umount", klein], capture_output=True)
        try:
            os.rmdir(klein)
        except OSError:
            pass


def zurueckspielen(U, name, ohne=()):
    d = os.path.join(U.tmp, "daten")
    for x in ("servicebuch.db", "servicebuch.db-wal", "servicebuch.db-shm"):
        if os.path.exists(os.path.join(d, x)):
            os.remove(os.path.join(d, x))
    shutil.copy(os.path.join(d, "sicherung", name), os.path.join(d, "servicebuch.db"))
    for x in ohne:
        p = os.path.join(d, x)
        shutil.rmtree(p, ignore_errors=True) if os.path.isdir(p) else (os.path.exists(p) and os.remove(p))


def warte(f, sekunden=20):
    for _ in range(int(sekunden * 4)):
        if f():
            return True
        time.sleep(0.25)
    return False


def test_sicherung_zurueck(ohne_stand):
    wie = "ohne stand.json" if ohne_stand else "über den vorhandenen Ordner"
    U = Umgebung()
    try:
        U.start_host(); U.einrichten()
        T = U.koppeln("g1", "tom"); U.jetzt("g1", T)
        pruefe(warte(lambda: "n1" in ids(U.url("g1"), T)), "Ausgangslage: Gerät hat den Bestand")
        vorher = ids(U.host, U.A)
        name = req(U.host, "/api/sicherung", {}, U.A)[1]["datei"]
        U.sync(U.host, U.A, notiz("n20", "am Server nach der Sicherung"))
        U.sync(U.url("g1"), T, notiz("n30", "am Gerät nach der Sicherung, abgeglichen")); U.jetzt("g1", T)
        pruefe(warte(lambda: {"n20", "n30"} <= ids(U.host, U.A) and "n20" in ids(U.url("g1"), T)), "nach der Sicherung: Server und Gerät kennen n20 und n30")
        time.sleep(6 if not ohne_stand else 0)        # der Server merkt seinen Stand alle 5 s neben der Datenbank
        U.stopp("host")
        U.sync(U.url("g1"), T, notiz("n60", "am Gerät erfasst, während der Server aus war"))
        zurueckspielen(U, name, ("stand.json",) if ohne_stand else ())
        U.start_host(); U.admin_neu()
        da = ids(U.host, U.A) - {"n60"}        # n60 liefert das Gerät im eigenen Takt nach, manchmal schon vor dieser Abfrage; das ist richtig und wird unten geprüft
        pruefe(da == vorher, "%s: Server hat genau den Stand der Sicherung" % wie, sorted(da ^ vorher))
        U.sync(U.host, U.A, notiz("n40", "am Server nach dem Zurückspielen"))
        U.jetzt("g1", T)
        pruefe(warte(lambda: (U.jetzt("g1", T) or 1) and "n40" in ids(U.url("g1"), T)), "%s: Gerät bekommt, was am Server danach entsteht" % wie, ids(U.url("g1"), T))
        pruefe(warte(lambda: "n60" in ids(U.host, U.A)), "%s: was das Gerät noch nicht abgeglichen hatte, kommt am Server an" % wie, ids(U.host, U.A))
        g = ids(U.url("g1"), T)
        pruefe("n60" in g and "n20" not in g and "n30" not in g, "%s: Gerät verwirft, was der Server nicht mehr kennt, und behält das Eigene" % wie, sorted(g))
        pruefe(g == ids(U.host, U.A), "%s: Gerät und Server haben danach denselben Bestand" % wie, sorted(g ^ ids(U.host, U.A)))
    finally:
        U.ende()


def test_zertifikat_weg():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten()
        T = U.koppeln("g1", "tom"); U.jetzt("g1", T)
        pruefe(warte(lambda: "n1" in ids(U.url("g1"), T)), "Ausgangslage: Gerät gleicht ab")
        pruefe(str(U.jetzt("g1", T).get("server", "")).startswith("https://"), "Gerät spricht den Server verschlüsselt an", U.jetzt("g1", T).get("server"))
        name = req(U.host, "/api/sicherung", {}, U.A)[1]["datei"]
        U.stopp("host")
        zurueckspielen(U, name, ("zertifikat",))
        U.start_host(); U.admin_neu()
        st = {}

        def gemeldet():
            st.update(U.jetzt("g1", T))
            return "Zertifikat" in str(st.get("fehler"))
        pruefe(warte(gemeldet), "Server mit neuem Zertifikat: das Gerät nennt den Grund", {k: st.get(k) for k in ("fehler", "netz", "hinweis")})
        pruefe("neu koppeln" in str(st.get("fehler")), "… und was zu tun ist", st.get("fehler"))
        pruefe("n1" in ids(U.url("g1"), T), "… die Daten am Gerät bleiben")
    finally:
        U.ende()


def test_kennung_regeln():
    """Die Kennung wechselt nur, wenn ein Gerät mit der Kennung dieses Servers einen Stand nennt, den die Datenbank nie erreicht hat."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten()
        x = req(U.host, "/api/sync?seit=0", None, U.A)[1]
        k, bis = x["kennung"], x["bis"]
        kennung = lambda: req(U.host, "/api/sync?seit=0", None, U.A)[1]["kennung"]
        x = req(U.host, "/api/sync?seit=%d&kennung=%s" % (bis, k), None, U.A)[1]
        pruefe(x["kennung"] == k and not x["eintraege"], "gleicher Stand: nichts Neues, Kennung bleibt", x)
        x = req(U.host, "/api/sync?seit=%d&kennung=fremd" % (bis + 5), None, U.A)[1]
        pruefe(x["kennung"] == k and len(x["eintraege"]) == bis, "fremde Kennung: alles neu, Kennung bleibt", (x["kennung"], len(x["eintraege"])))
        for st in ({"kennung": k, "seit": bis}, {"kennung": k, "seit": "9999"}, {"kennung": k, "seit": True}, {"kennung": "fremd", "seit": bis + 9}, "unsinn", None):
            s, _ = req(U.host, "/api/sync", {"aenderungen": [], "stand": st}, U.A)
            pruefe(s == 200 and kennung() == k, "Senden mit Stand %r: Kennung bleibt" % (st,), s)
        s, _ = req(U.host, "/api/sync", {"aenderungen": [], "stand": {"kennung": k, "seit": bis + 3}}, U.A)
        k2 = kennung()
        pruefe(s == 200 and k2 != k, "Senden mit höherem Stand: neue Kennung", (k, k2))
        x = req(U.host, "/api/sync?seit=%d&kennung=%s" % (bis + 3, k), None, U.A)[1]
        pruefe(x["kennung"] == k2 and len(x["eintraege"]) == bis, "Holen mit der alten Kennung: alles neu", (x["kennung"], len(x["eintraege"])))
        x = req(U.host, "/api/sync?seit=%d&kennung=%s" % (bis + 50, k2), None, U.A)[1]
        pruefe(x["kennung"] == k2, "höchstens ein Wechsel in zehn Minuten", x["kennung"])
        c = U.hostdb()
        try:
            n = c.execute("SELECT COUNT(*) FROM verlauf WHERE aktion='Wiederherstellung erkannt'").fetchone()[0]
        except sqlite3.Error as e:
            n = str(e)
        finally:
            c.close()
        pruefe(n == 1, "im Verlauf des Servers vermerkt", n)
    finally:
        U.ende()


if __name__ == "__main__":
    test_kennung_regeln()
    test_voller_speicher()
    test_sicherung_zurueck(False)
    test_sicherung_zurueck(True)
    test_zertifikat_weg()
    print("Servertests Betrieb: %d bestanden, %d Fehler" % (ok, len(fehler)))
    for f in fehler:
        print("   - " + f)
    sys.exit(1 if fehler else 0)
