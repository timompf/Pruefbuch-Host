"""Automatische Updates auf Laptops (lib/geraetupdate.py, installation/installiert.py) ohne Netz: nie neuer als der Server, nur geprüfte Dateien,
Einspielen erst nach dem Beenden, Rückkehr nach einem Fehlstart. Aufruf: python tests/geraetupdate_test.py"""
import hashlib, io, json, os, shutil, sqlite3, subprocess, sys, tempfile, zipfile
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(W, "lib"), os.path.join(W, "installation")]
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
import aktualisierung as U
import geraetupdate as G
ok, fehler = 0, []
K = Ed25519PrivateKey.generate()
U.SCHLUESSEL = [K.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()]
NETZ, GEHOLT = {}, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


def oeffnen(url):
    GEHOLT.append(url)
    if url not in NETZ:
        raise U.urllib.error.HTTPError(url, 404, "", {}, None)
    return io.BytesIO(NETZ[url])


U.oeffnen = oeffnen


def zipdatei(v, huelle=None, server=""):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        z.writestr("BMA-Servicebuch/server.py", 'VERSION = "%s"\n%s' % (v, server))
        z.writestr("BMA-Servicebuch/lib/geraetupdate.py", "" if huelle is None else "HUELLE_NOETIG = %d\n" % huelle)
    return b.getvalue()


def freigeben(v, inhalt=None, neueste=True, **k):
    b = inhalt or zipdatei(v, **k)
    f = {"groesse": len(b), "sha256": hashlib.sha256(b).hexdigest()}
    d = json.dumps({"version": v, "datum": "2026-12-29", "neuerungen": ["Neu"], "dateien": {a: f for a in U.DATEIEN}}).encode()
    roh = U.packen(d, K.sign(U.ZWECK + d))
    NETZ["%s/releases/download/v%s/update.json" % (U.HOST, v)] = roh
    for a in ("zip", "msi", "apk"):
        NETZ[U.datei_adresse(a, v)] = b
    if neueste:
        NETZ[U.QUELLE] = roh


T = tempfile.mkdtemp(prefix="sb-gu-")
n = 0


def geraet(art="flatpak", server="1.1.0", eigene="1.0.0"):
    """Neues Gerät: eigener Ordner, Stand wie beim Start durch installiert.py."""
    global n
    n += 1
    o = os.path.join(T, "g%d" % n); os.makedirs(os.path.join(o, "daten")); GEHOLT.clear()
    G.EIN.clear(); G.EIN.update(art=art, ordner=o, huelle=1)
    return o, G.Lauf(eigene, lambda: server)


try:
    # ---- welche Version
    freigeben("1.1.0"); freigeben("1.2.0")
    o, L = geraet()
    s = L.durchlauf()
    pruefe(s["lage"] == "bereit" and s["version"] == "1.1.0" and U.QUELLE not in GEHOLT, "gekoppelt: genau die Version des Servers, nicht die neueste", (s, GEHOLT))
    GEHOLT.clear(); L.durchlauf(); pruefe(not GEHOLT, "schon geladen: kein weiterer Abruf")
    o, L = geraet(server="1.0.0"); s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and not GEHOLT, "Server gleich alt: nichts zu tun, kein Abruf bei GitHub", GEHOLT)
    o, L = geraet(server="0.9.0"); s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and not GEHOLT, "Server älter: nichts zu tun")
    o, L = geraet(server=""); s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and not GEHOLT, "gekoppelt, Version des Servers noch unbekannt: abwarten", s)
    o, L = geraet(server="1.1.0/../../x"); s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and not GEHOLT, "unsinnige Version vom Server: kein Abruf", s)
    o, L = geraet(server=None); s = L.durchlauf(); pruefe(s["version"] == "1.2.0" and s["lage"] == "bereit", "nicht gekoppelt: neueste freigegebene Version", s)
    o, L = geraet(server="1.3.0"); s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and "nicht freigegeben" in s["text"], "Server mit nicht freigegebener Version: nichts laden, Grund nennen", s)
    NETZ["%s/releases/download/v1.4.0/update.json" % U.HOST] = NETZ[U.QUELLE]
    o, L = geraet(server="1.4.0"); s = L.durchlauf(); pruefe(s["lage"] == "fehler" and not os.path.exists(os.path.join(o, "update", "neu.zip")), "unterschriebene Angaben einer anderen Version: abgelehnt", s)
    akt = ["1.1.0"]; o, _ = geraet(); L = G.Lauf("1.0.0", lambda: akt[0]); L.durchlauf(); akt[0] = "1.2.0"
    pruefe(L.durchlauf()["version"] == "1.2.0", "Server inzwischen neuer: dessen Version laden")
    akt[0] = "1.0.0"; s = L.durchlauf(); pruefe(s["lage"] == "aktuell" and not os.path.exists(os.path.join(o, "update", "neu.zip")), "Server zurückgesetzt: geladene Version verworfen", s)

    # ---- Dateien
    o, L = geraet(); gut = NETZ[U.datei_adresse("zip", "1.1.0")]; NETZ[U.datei_adresse("zip", "1.1.0")] = gut + b"x"
    s = L.durchlauf(); pruefe(s["lage"] == "fehler" and sorted(os.listdir(os.path.join(o, "update"))) == ["stand.json"], "falsche Datei: nichts bleibt liegen", (s, os.listdir(os.path.join(o, "update"))))
    GEHOLT.clear(); L.durchlauf(); pruefe(not GEHOLT, "nach einem Fehler nicht sofort wieder"); L.durchlauf(knopf=True); pruefe(GEHOLT, "auf Knopfdruck sofort")
    NETZ[U.datei_adresse("zip", "1.1.0")] = gut
    # ---- nur melden, ohne Installation
    o, L = geraet(); L.modus("melden"); s = L.durchlauf()
    pruefe(s["lage"] == "verfuegbar" and not any(u.endswith(".zip") for u in GEHOLT), "nur melden: nichts geladen", s)
    s = L.durchlauf(knopf=True, laden=True); pruefe(s["lage"] == "bereit", "nur melden: auf Knopfdruck geladen", s)
    o, L = geraet(art=None); G.EIN.clear(); s = L.durchlauf(); pruefe(s["lage"] == "verfuegbar", "aus dem ZIP-Ordner gestartet: nur Hinweis", s)
    freigeben("1.5.0", huelle=2, neueste=False)
    o, L = geraet(server="1.5.0"); s = L.durchlauf(); pruefe(s["lage"] == "paket" and not os.path.exists(os.path.join(o, "update", "neu.zip")), "Flatpak: Version braucht ein neues Paket", s)
    GEHOLT.clear(); L.durchlauf(); pruefe(not GEHOLT, "… und lädt sie nicht immer wieder")
    # ---- Flatpak: Start aus der geladenen Version
    o, L = geraet(); L.durchlauf()
    p = G.programm(o, "1.0.0"); pruefe(p and open(os.path.join(p, "server.py")).read().startswith('VERSION = "1.1.0"'), "Flatpak: nächster Start mit der neuen Version", p)
    G.gelungen(o); s = G.stand_lesen(o); pruefe(s["lage"] == "aktuell" and s["ergebnis"] == "ok" and os.path.exists(os.path.join(o, "update", "aktiv.zip")) and not os.path.exists(os.path.join(o, "update", "neu.zip")), "gestartet: gilt ab jetzt", s)
    open(os.path.join(p, "server.py"), "a").write("boese"); p = G.programm(o, "1.0.0")
    pruefe("boese" not in open(os.path.join(p, "server.py")).read(), "veränderte Programmdateien werden bei jedem Start ersetzt")
    pruefe(G.programm(o, "1.1.0") is None and not os.path.exists(os.path.join(o, "update", "aktiv.zip")), "Paket ist gleich neu: das Paket gilt")
    o, L = geraet(); L.durchlauf(); G.programm(o, "1.0.0"); G.gelungen(o); d = os.path.join(o, "update", "aktiv.zip"); b = open(d, "rb").read(); open(d, "wb").write(b[:-1] + bytes([b[-1] ^ 1]))
    pruefe(G.programm(o, "1.0.0") is None, "verändertes Archiv: startet nicht")
    o, L = geraet(); L.durchlauf(); j = os.path.join(o, "update", "neu.json"); x = json.load(open(j)); x["unterschrift"] = U.base64.b64encode(b"\1" * 64).decode(); json.dump(x, open(j, "w"))
    pruefe(G.programm(o, "1.0.0") is None, "falsche Unterschrift: startet nicht")
    # Fehlstart
    L = G.Lauf("1.1.0", lambda: "1.2.0"); o, _ = geraet(); G.Lauf("1.0.0", lambda: "1.1.0").durchlauf(); G.programm(o, "1.0.0"); G.gelungen(o)
    L.durchlauf(); p = G.programm(o, "1.0.0"); pruefe('"1.2.0"' in open(os.path.join(p, "server.py")).read(), "zweites Update")
    p = G.programm(o, "1.0.0"); s = G.stand_lesen(o)      # der erste Start kam nie bei gelungen() an
    pruefe('"1.1.0"' in open(os.path.join(p, "server.py")).read() and s["gescheitert"] == "1.2.0" and s["lage"] == "fehler", "Fehlstart: vorige Version läuft wieder", s)
    GEHOLT.clear(); s = L.durchlauf(); pruefe(s["lage"] != "bereit" and not any(u.endswith(".zip") for u in GEHOLT), "gescheiterte Version kommt nicht von selbst wieder", s)
    pruefe(L.durchlauf(knopf=True, laden=True)["lage"] == "bereit", "… nur auf Knopfdruck")
    # ---- Windows
    gestartet = []; G.msi_starten = lambda *a: gestartet.append(a) or 4711; G.setup_aktiv = lambda: False; lebt = [True]; G.lebt = lambda pid: lebt[0]
    o, L = geraet("msi"); L.durchlauf(); pruefe(G.beim_ende(o, "1.0.0") is False and len(gestartet) == 1 and G.stand_lesen(o)["lage"] == "laeuft", "Windows: Setup startet nach dem Beenden", gestartet)
    pruefe(G.beim_start(o, "1.0.0") is False and os.path.exists(os.path.join(o, "update", "danach")), "Start während des Setups: wartet, öffnet sich danach von selbst")
    lebt[0] = False; pruefe(G.beim_start(o, "1.1.0") and G.stand_lesen(o)["ergebnis"] == "ok" and not os.path.exists(os.path.join(o, "update", "neu.msi")), "neue Version läuft: aufgeräumt", G.stand_lesen(o))
    o, L = geraet("msi"); L.durchlauf(); G.beim_ende(o, "1.0.0"); pruefe(G.beim_start(o, "1.0.0") and G.stand_lesen(o)["gescheitert"] == "1.1.0", "Setup gescheitert: bisherige Version läuft, Grund steht da", G.stand_lesen(o))
    gestartet.clear(); G.beim_ende(o, "1.0.0"); pruefe(not gestartet, "gescheitertes Setup startet nicht noch einmal")
    lebt[0] = True; o, L = geraet("msi"); L.durchlauf(); G.beim_ende(o, "1.0.0"); pruefe(G.beim_start(o, "1.0.0", nach_update=True), "vom Setup neu geöffnet: wartet nicht auf sich selbst")
    gestartet.clear(); o, L = geraet("msi"); L.durchlauf(); open(os.path.join(o, "update", "neu.msi"), "ab").write(b"x"); G.beim_ende(o, "1.0.0"); pruefe(not gestartet, "vor dem Start noch einmal geprüft: veränderte Datei startet nicht")
    G.setup_aktiv = lambda: True; o, L = geraet("msi"); L.durchlauf(); G.beim_ende(o, "1.0.0"); pruefe(not gestartet and G.stand_lesen(o)["lage"] == "bereit", "anderes Setup läuft (z. B. Deinstallation): später")
    # ---- Android
    mobil = [True]; o, _ = geraet("apk"); L = G.Lauf("1.0.0", lambda: "1.1.0", lambda: mobil[0])
    s = L.durchlauf(); pruefe(s["lage"] == "verfuegbar" and "WLAN" in s["text"] and not any(u.endswith(".apk") for u in GEHOLT), "App über mobile Daten: nur melden", s)
    GEHOLT.clear(); L.durchlauf(); pruefe(not GEHOLT, "… ohne immer wieder nachzusehen")
    pruefe(L.durchlauf(knopf=True, laden=True)["lage"] == "bereit" and any(u.startswith(U.APP) and u.endswith("1.1.0.apk") for u in GEHOLT), "App: auf Knopfdruck auch über mobile Daten, aus dem App-Repository", GEHOLT)
    p = G.apk_bereit(o, "1.0.0", True); pruefe(p.endswith("neu.apk") and G.stand_lesen(o)["lage"] == "laeuft", "App: geprüfte APK an Android übergeben")
    G.apk_abgebrochen(o, ""); pruefe(G.stand_lesen(o)["lage"] == "bereit" and os.path.exists(p), "App: abgelehnt, bleibt für später liegen")
    G.apk_bereit(o, "1.0.0", False); pruefe(G.beim_start(o, "1.1.0") and G.stand_lesen(o)["ergebnis"] == "ok" and not os.path.exists(p), "App: neue Version läuft, aufgeräumt", G.stand_lesen(o))
    mobil[0] = False; o, _ = geraet("apk"); s = L.durchlauf(knopf=True); pruefe(s["lage"] == "bereit", "App im WLAN: von selbst geladen", s)
    L.modus("melden"); pruefe(G.apk_bereit(o, "1.0.0", True) == "" and G.stand_lesen(o)["lage"] == "bereit", "App, nur melden: nichts ohne Knopf installieren")
    open(os.path.join(o, "update", "neu.apk"), "ab").write(b"x"); pruefe(G.apk_bereit(o, "1.0.0", False) == "", "App: veränderte APK wird nicht übergeben")
    o, _ = geraet("apk"); L.durchlauf(knopf=True); G.apk_bereit(o, "1.0.0", False); G.apk_abgebrochen(o, "INSTALL_FAILED"); pruefe(G.stand_lesen(o)["gescheitert"] == "1.1.0", "App: Fehler von Android vermerkt", G.stand_lesen(o))
    # ---- Anzeige, Abriss, Fortsetzen (30.12.2026)
    import threading, time, urllib.error
    U.warten = lambda s: None
    mobil[0] = True; o, _ = geraet("apk"); L = G.Lauf("1.0.0", lambda: "1.1.0", lambda: mobil[0]); L.durchlauf(); GEHOLT.clear()
    halt, los, echt_ = threading.Event(), threading.Event(), U.oeffnen
    def langsam(url, ab=0):
        los.set(); halt.wait(10); return echt_(url)
    U.oeffnen = langsam; t = threading.Thread(target=L.durchlauf, args=(True, True)); t.start(); los.wait(10)
    f = L.fortschritt; pruefe(f and f["phase"] == "sucht" or f["phase"] == "laedt" and f["gesamt"] > 0, "beim Laden: Fortschritt sofort da", f)
    vor = len(GEHOLT); L.durchlauf(True, True); pruefe(len(GEHOLT) == vor and L.stand()["lage"] == "laedt", "zweites Tippen: kein weiterer Abruf", (GEHOLT, L.stand()))
    halt.set(); t.join(); U.oeffnen = echt_; pruefe(L.fortschritt is None and L.stand()["lage"] == "bereit", "danach bereit", L.stand())
    pruefe(not any(u.endswith("update.json") for u in GEHOLT), "„Laden“ nach dem Hinweis: Angaben liegen schon vor, kein zweiter Abruf", GEHOLT)
    # Abriss: Rest bleibt, der nächste Durchlauf setzt fort – auch bei „nur melden“ und über mobile Daten, weil der Benutzer es wollte
    o, _ = geraet("apk"); L = G.Lauf("1.0.0", lambda: "1.1.0", lambda: True); L.modus("melden"); L.durchlauf(); ab_ = []; ganz = NETZ[U.datei_adresse("apk", "1.1.0")]
    class Bricht(io.BytesIO):
        def read(self, k=-1):
            if self.tell() >= 100: raise ConnectionResetError(104, "reset")
            return super().read(min(k, 100 - self.tell()))
    netz_da = [False]
    def wackelig(url, ab=0):
        if not url.endswith(".apk"): return echt_(url)
        ab_.append(ab)
        if netz_da[0]:
            x = io.BytesIO(ganz[ab:]); x.status = 206; return x
        if ab: raise urllib.error.URLError(TimeoutError())
        return Bricht(ganz)
    U.oeffnen = wackelig; s = L.durchlauf(True, True); pruefe(s["lage"] == "fehler" and "rechtzeitig" in s["text"] and L.geladen() == 100, "Abriss: Ursache genannt, 100 Bytes behalten", (s, L.geladen()))
    n_ = len(ab_); L.durchlauf(); pruefe(len(ab_) == n_ and 0 < L.naechste - time.time() < 700, "nächster Versuch von selbst nach wenigen Minuten", L.naechste - time.time())
    L.naechste = 0; netz_da[0] = True; s = L.durchlauf(); pruefe(s["lage"] == "bereit" and ab_[-1] == 100, "setzt von selbst fort", (s, ab_)); U.oeffnen = echt_
    # Tippen auf „Laden“, während im Hintergrund gerade gesucht wird: darf nicht verloren gehen
    o, _ = geraet("apk"); L = G.Lauf("1.0.0", lambda: "1.1.0"); L.modus("melden"); los.clear(); halt.clear(); U.oeffnen = langsam
    t = threading.Thread(target=L.durchlauf); t.start(); los.wait(10); t2 = threading.Thread(target=L.durchlauf, args=(True, True)); t2.start(); time.sleep(0.2); halt.set(); t.join(); t2.join(); U.oeffnen = echt_
    pruefe(L.stand()["lage"] == "bereit", "Tippen während der Suche im Hintergrund lädt danach", L.stand())
    # während des Ladens beendet
    o, _ = geraet("apk"); L = G.Lauf("1.0.0", lambda: "1.1.0"); L.merken(lage="laedt", version="1.1.0"); L = G.Lauf("1.0.0", lambda: "1.1.0")
    pruefe(L.stand()["lage"] == "verfuegbar" and "unterbrochen" in L.stand()["text"], "App beim Laden beendet: kein ewiges „wird geladen“", L.stand())
    # Rest einer anderen Version
    os.makedirs(os.path.join(o, "update", "laden")); open(os.path.join(o, "update", "laden", "BMA-Servicebuch-1.0.5.apk.teil"), "wb").write(b"alt"); pruefe(L.geladen() == 0, "Rest einer anderen Version zählt nicht")
    pruefe(L.durchlauf(True, True)["lage"] == "bereit" and not os.path.exists(os.path.join(o, "update", "laden")), "… und wird aufgeräumt", L.stand())
    # ---- jetzt neu starten
    o, L = geraet(); L.durchlauf(); L.neustart(); pruefe(os.path.exists(os.path.join(o, "beenden")) and G.beim_ende(o, "1.0.0") is True, "„Jetzt neu starten“: beenden und wieder öffnen")
    pruefe(G.beim_ende(o, "1.0.0") is False, "… nur einmal")

    # ---- installiert.py im Ganzen: Paket 1.x, geladene Version, die nicht startet → zurück samt Datenbank
    P = os.path.join(T, "paket"); shutil.copytree(os.path.join(W, "lib"), os.path.join(P, "lib")); shutil.copytree(os.path.join(W, "web"), os.path.join(P, "web"))
    for f in ("server.py", "geraet.py", "einstellungen.json"): shutil.copy(os.path.join(W, f), P)
    shutil.copy(os.path.join(W, "installation", "installiert.py"), P)
    a = os.path.join(P, "lib", "aktualisierung.py"); s = open(a, encoding="utf-8").read(); s = U.re.sub(r"SCHLUESSEL = \[[^\]]*\]", "SCHLUESSEL = [%r]" % U.SCHLUESSEL[0], s, count=1); open(a, "w", encoding="utf-8").write(s)
    eigen = U.re.search(r'^VERSION = "([^"]+)"', open(os.path.join(W, "server.py"), encoding="utf-8").read(), U.re.M).group(1)

    def voll(v, kaputt=False):
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
            for t in ("lib", "web"):
                for w, _, fs in os.walk(os.path.join(P, t)):
                    for f in fs:
                        if "__pycache__" not in w: z.write(os.path.join(w, f), "BMA-Servicebuch/" + os.path.relpath(os.path.join(w, f), P))
            z.write(os.path.join(P, "geraet.py"), "BMA-Servicebuch/geraet.py")
            s = open(os.path.join(P, "server.py"), encoding="utf-8").read().replace('VERSION = "%s"' % eigen, 'VERSION = "%s"' % v, 1)
            z.writestr("BMA-Servicebuch/server.py", s.replace("\ndef geraet_start(", "\ndef geraet_start(*a, **k):\n    raise SystemExit('kaputt')\n\n\ndef geraet_start_alt(", 1) if kaputt else s)
        return b.getvalue()

    import socket, time, urllib.request
    with socket.socket() as q: q.bind(("127.0.0.1", 0)); port = q.getsockname()[1]
    o = os.path.join(T, "laptop")
    ruf = [sys.executable, "-I", os.path.join(P, "installiert.py")]; ENV = dict(os.environ, SB_PAKET="flatpak")

    def status():
        try:
            return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open("http://127.0.0.1:%d/geraet/status" % port, timeout=3))
        except (OSError, ValueError):
            return None

    def auf(v):
        p = subprocess.Popen(ruf + ["laptop", "--ordner", o, "--port", str(port), "--ohne-fenster"], env=ENV)
        for _ in range(120):
            x = status()
            if x and (v is None or x["version"] == v): return p, x["version"]
            time.sleep(0.25)
        return p, status()

    def zu(p):
        subprocess.run(ruf + ["beenden", "--ordner", o, "--port", str(port)], env=ENV, timeout=60); p.wait(30)

    def bereitlegen(v, eigene, **k):
        freigeben(v, voll(v, **k)); G.EIN.clear(); G.EIN.update(art="flatpak", ordner=o, huelle=1)
        return G.Lauf(eigene, lambda: v).durchlauf()
    p, v = auf(eigen); pruefe(v == eigen, "Laptop startet mit dem Paket", v); zu(p)
    db = os.path.join(o, "daten", "servicebuch.db"); c = sqlite3.connect(db); c.execute("INSERT OR REPLACE INTO meta VALUES('probe','eins')"); c.commit(); c.close()
    pruefe(bereitlegen("98.0.0", eigen)["lage"] == "bereit", "98.0.0 liegt bereit", G.stand_lesen(o))
    p, v = auf("98.0.0"); pruefe(v == "98.0.0", "nächster Start: neue Version", v)
    x = json.loads(urllib.request.build_opener(urllib.request.ProxyHandler({})).open("http://127.0.0.1:%d/js/kern.js" % port, timeout=5).read(0) or b"1"); zu(p)
    pruefe(G.stand_lesen(o)["ergebnis"] == "ok", "Ergebnis vermerkt", G.stand_lesen(o))
    p, v = auf("98.0.0"); pruefe(v == "98.0.0", "bleibt auch danach", v); zu(p)
    bereitlegen("99.0.0", "98.0.0", kaputt=True); p, v = auf("98.0.0")
    pruefe(v == "98.0.0" and G.stand_lesen(o)["gescheitert"] == "99.0.0", "kaputte Version: im selben Aufruf zurück zur vorigen", (v, G.stand_lesen(o))); zu(p)
    c = sqlite3.connect(db); w = c.execute("SELECT v FROM meta WHERE k='probe'").fetchone(); c.close()
    pruefe(w and w[0] == "eins" and json.load(open(os.path.join(o, "installation.json")))["version"] == "98.0.0", "Daten sind noch da", w)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("Updates auf Laptops: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
