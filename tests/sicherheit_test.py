"""Sicherheits- und Integritätstests ab Version 1.5.2 (aus dem Prüfbericht 1.5.1): Gerätesperre, Kopplung, Geräte-Kennwörter, Umbinden,
abgelehnte Änderungen, Verschlüsselung am Gerät, Sperrfrist, Wiederherstellung, Bluetooth-Brücke, https, lokale Schnittstellen.
Jeder Fall arbeitet in einer eigenen Kopie des Programms mit eigenem Server und eigenen Geräten (geraet.py), nur mit Testdaten.
Aufruf: python tests/sicherheit_test.py [Name eines Falls …]"""
import json, os, re, secrets, shutil, socket, sqlite3, subprocess, sys, tempfile, threading, time, traceback, urllib.request, urllib.error

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
ZEIT = os.path.join(HIER, "zeit_hilfe.py")      # startet geraet.py mit verstellter Uhr (SB_ZEIT_OFFSET Sekunden)
PW = {"admin": "geheim123", "tom": "tomgeheim1", "paula": "paulageheim1", "bob": "bobgeheim1"}
NAMEN = {"tom": ("Tom Tech", "Techniker"), "paula": ("Paula Projekt", "Projektleiter"), "bob": ("Bob Bau", "Techniker")}


def frei():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


def req(basis, pfad, daten=None, token=None, methode=None, roh=None, art="Bearer", kopf=None, timeout=60):
    body = roh if roh is not None else (json.dumps(daten).encode() if daten is not None else None)
    r = urllib.request.Request(basis + pfad, data=body, method=methode or ("POST" if body is not None else "GET"))
    r.add_header("Content-Type", "application/octet-stream" if roh is not None else "application/json")
    for k, v in (kopf or {}).items():
        r.add_header(k, v)
    if token:
        r.add_header("Authorization", art + " " + token)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as x:
            b = x.read(); return x.status, (json.loads(b) if x.headers.get_content_type() == "application/json" else b)
    except urllib.error.HTTPError as e:
        b = e.read()
        try:
            return e.code, json.loads(b)
        except ValueError:
            return e.code, b


class Umgebung:
    """Kopie des Programms in einem Temp-Ordner, ein Server, beliebig viele Geräte."""
    def __init__(self, einstellungen=None):
        self.tmp = tempfile.mkdtemp(prefix="sbsich_")
        for x in ("server.py", "geraet.py", "lib", "web"):
            (shutil.copytree if os.path.isdir(os.path.join(BASIS, x)) else shutil.copy)(os.path.join(BASIS, x), os.path.join(self.tmp, x))
        shutil.copy(ZEIT, os.path.join(self.tmp, "zeit_hilfe.py"))
        shutil.copy(os.path.join(HIER, "app_hilfe.py"), os.path.join(self.tmp, "app_hilfe.py"))
        self.hp = frei(); self.host = "http://127.0.0.1:%d" % self.hp
        cfg = {"adresse": "127.0.0.1", "port": self.hp, "https_port": 0, "passwortregeln": "einfach"}
        cfg.update(einstellungen or {})
        json.dump(cfg, open(os.path.join(self.tmp, "einstellungen.json"), "w"))
        self.procs, self.ger, self.tok, self.id = {}, {}, {}, {}

    # --- Prozesse
    def start_host(self):
        if not hasattr(self, "bp"):
            self.bp = frei()          # Bluetooth-Brücke des Servers, Funkweg durch TCP ersetzt (SB_BT_BRUECKE_TEST)
        self.bruecke = "http://127.0.0.1:%d" % self.bp
        self.procs["host"] = subprocess.Popen([sys.executable, "server.py"], cwd=self.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                              env=dict(os.environ, SB_BT_BRUECKE_TEST=str(self.bp)))
        self._warte(self.host)

    def start_geraet(self, name, offset=0, bt=False, app=False):
        if name not in self.ger:
            self.ger[name] = {"port": frei(), "daten": os.path.join(self.tmp, "g_" + name)}
        g = self.ger[name]
        env = dict(os.environ, SB_ZEIT_OFFSET=str(offset))
        if bt:
            env["SB_BT_TEST"] = self.bruecke if bt == "bruecke" else self.host
        if app:
            env["SB_APP_TEST"] = "1"
        self.procs[name] = subprocess.Popen([sys.executable, "zeit_hilfe.py", "geraet.py", "--port", str(g["port"]), "--daten", g["daten"], "--takt", "0.5"],
                                            cwd=self.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
        self._warte(self.url(name))

    def start_app(self, name):
        """Gerät wie in der Android-App (app=True); liefert den Zugangswert, den die App der Oberfläche mitgibt."""
        self.ger[name] = {"port": frei(), "daten": os.path.join(self.tmp, "g_" + name)}
        wert = os.path.join(self.tmp, "lk_" + name)
        self.procs[name] = subprocess.Popen([sys.executable, "app_hilfe.py", str(self.ger[name]["port"]), self.ger[name]["daten"], wert], cwd=self.tmp,
                                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self._warte(self.url(name))
        for _ in range(50):
            if os.path.exists(wert) and open(wert).read():
                return open(wert).read()
            time.sleep(0.1)
        raise RuntimeError("kein Zugangswert")

    def stopp(self, name, hart=False):
        p = self.procs.get(name)
        if p and p.poll() is None:
            (p.kill if hart else p.terminate)(); p.wait(timeout=15)

    def ende(self):
        for n in list(self.procs):
            self.stopp(n, True)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def _warte(self, basis):
        for _ in range(200):
            try:
                urllib.request.urlopen(basis + "/api/status", timeout=1).read(); return
            except Exception:
                time.sleep(0.1)
        raise RuntimeError("startet nicht: " + basis)

    # --- Zugriff
    def url(self, name):
        return "http://127.0.0.1:%d" % self.ger[name]["port"]

    def db(self, name):
        return sqlite3.connect(os.path.join(self.ger[name]["daten"], "servicebuch.db"), timeout=30)

    def hostdb(self):
        return sqlite3.connect(os.path.join(self.tmp, "daten", "servicebuch.db"), timeout=30)

    def meta(self, name, k):
        c = self.db(name)
        try:
            r = c.execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone(); return r[0] if r else None
        finally:
            c.close()

    def setmeta(self, name, k, v):
        c = self.db(name); c.execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, str(v))); c.commit(); c.close()

    # --- Testdaten
    def einrichten(self, nutzer=("tom", "paula", "bob")):
        """Administrator + Konten mit eigenem Passwort, Kunde/Objekt/Anlagen (a1 Tom, a2 Admin, a3 Bob)."""
        self.tok["admin"] = req(self.host, "/api/einrichten", {"login": "admin", "name": "Ada Admin", "passwort": PW["admin"]})[1]["token"]
        for n in nutzer:
            name, rolle = NAMEN[n]
            req(self.host, "/api/benutzer", {"login": n, "name": name, "rolle": rolle, "passwort": "start12345"}, self.A)
            t = req(self.host, "/api/anmelden", {"login": n, "passwort": "start12345"})[1]["token"]
            self.tok[n] = req(self.host, "/api/passwort", {"alt": "start12345", "neu": PW[n]}, t)[1]["token"]
        self.id = {b["login"]: b["id"] for b in req(self.host, "/api/benutzer", None, self.A)[1]["liste"]}
        self.sync(self.host, self.A, {"id": "k1", "art": "kunde", "basis": 0, "felder": {"name": "Testkunde", "nr": "1001"}},
                  {"id": "o1", "art": "objekt", "basis": 0, "felder": {"name": "Testobjekt", "kunde": "k1"}},
                  {"id": "a1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Halle", "techniker": "Tom Tech", "qr": "ABCDEFGHIJKLMNOP"}},
                  {"id": "a2", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Büro", "techniker": "Ada Admin", "qr": "QRSTUVWXYZ234567"}},
                  {"id": "a3", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Lager", "techniker": "Bob Bau", "qr": "BBBBCCCCDDDDEEEE"}},
                  {"id": "n1", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Notiz a1"}},
                  {"id": "n2", "art": "notiz", "basis": 0, "felder": {"anlage": "a2", "text": "Notiz a2"}})

    @property
    def A(self):
        return self.tok["admin"]

    def sync(self, basis, tok, *aend):
        s, x = req(basis, "/api/sync", {"aenderungen": list(aend)}, tok)
        assert s == 200, (s, x)
        return x

    def hol(self, basis, tok, rid):
        return req(basis, "/api/daten/" + rid, None, tok)[1]

    def code(self, login):
        s, x = req(self.host, "/api/kopplung", {"benutzer": self.id[login]}, self.A); assert s == 200, x
        return x["code"]

    def koppeln(self, name, login, **mehr):
        """Gerät name an Konto login koppeln (Code vom Administrator) und anmelden → Sitzungs-Token am Gerät."""
        if name not in self.procs:
            self.start_geraet(name, **mehr)
        s, x = req(self.url(name), "/geraet/koppeln", {"adresse": self.host, "code": self.code(login), "name": "Gerät " + name}); assert s == 200, x
        return self.anmelden(name, login)

    def anmelden(self, name, login):
        s, x = req(self.url(name), "/api/anmelden", {"login": login, "passwort": PW[login]}); assert s == 200, (s, x)
        return x["token"]

    def jetzt(self, name, tok):
        return req(self.url(name), "/api/geraet/jetzt", {}, tok)[1]

    def admin_neu(self):
        self.tok["admin"] = req(self.host, "/api/anmelden", {"login": "admin", "passwort": PW["admin"]})[1]["token"]


def warte(f, sek=30):
    ende = time.time() + sek
    while time.time() < ende:
        try:
            if f():
                return True
        except Exception:
            pass
        time.sleep(0.2)
    return False


FAELLE, ok = [], 0


def fall(f):
    FAELLE.append(f); return f


def pruefe(bed, text, zeig=None):
    global ok
    if not bed:
        raise AssertionError("%s %s" % (text, "" if zeig is None else repr(zeig)[:400]))
    ok += 1


# ====================================================================== Fälle
@fall
def version_aktuell():
    U = Umgebung()
    try:
        U.start_host()
        s, x = req(U.host, "/api/status")
        v = re.search(r'^VERSION = "([^"]+)"', open(os.path.join(BASIS, "server.py"), encoding="utf-8").read(), re.M).group(1)
        pruefe(s == 200 and x["version"] == v and tuple(int(t) for t in v.split(".")) >= (1, 5, 3), "Server meldet Version " + v, x)
    finally:
        U.ende()


def geraete(U, tok):
    return {g["id"]: g for g in req(U.host, "/api/kopplung/geraete", None, tok)[1]["liste"]}


@fall
def sperre_admin_bleibt_bestehen():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); gid = U.meta("G1", "hub_id")
        s, _ = req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": True}, U.A, "PUT"); pruefe(s == 200, "Administrator sperrt")
        s, x = req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": False}, U.tok["tom"], "PUT")
        pruefe(s == 403, "Benutzer kann die Sperre des Administrators nicht aufheben", (s, x))
        g = geraete(U, U.A)[gid]; pruefe(g["gesperrt"] == 1 and g["gesperrt_selbst"] == 0, "Liste: Sperre durch Administrator", g)
        U.jetzt("G1", T); s, _ = req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})
        pruefe(s >= 400, "gesperrtes Gerät: keine Anmeldung", s)
        s, x = req(U.host, "/api/kopplung/geraete", None, U.tok["tom"]); eig = [g for g in x["liste"] if g["id"] == gid][0]
        pruefe(eig["gesperrt"] == 1, "Benutzer sieht die Sperre des Administrators", eig)
    finally:
        U.ende()


@fall
def sperre_eigene_und_admin_entsperrt_alles():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); gid = U.meta("G1", "hub_id")
        s, _ = req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": True}, U.tok["tom"], "PUT")
        g = geraete(U, U.A)[gid]; pruefe(s == 200 and g["gesperrt_selbst"] == 1 and g["gesperrt"] == 0, "eigene Sperre im eigenen Feld", g)
        U.jetzt("G1", T); pruefe(req(U.url("G1"), "/api/ich", None, T)[0] == 401, "eigene Sperre wirkt am Gerät")
        s, _ = req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": False}, U.tok["tom"], "PUT"); pruefe(s == 200, "eigene Sperre selbst lösen")
        pruefe(U.anmelden("G1", "tom"), "nach dem Lösen wieder nutzbar")
        req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": True}, U.tok["tom"], "PUT")
        req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": True}, U.A, "PUT")
        req(U.host, "/api/kopplung/geraete/" + gid, {"gesperrt": False}, U.A, "PUT")
        g = geraete(U, U.A)[gid]; pruefe(g["gesperrt"] == 0 and g["gesperrt_selbst"] == 0, "Administrator entsperrt beide Sperren", g)
    finally:
        U.ende()


@fall
def admin_koppelt_ohne_freigabe():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("paula",))
        s, x = req(U.host, "/api/kopplung/anfragen", {"name": "Admin-Handy"}, U.A)
        pruefe(s == 200 and x.get("status") == "frei", "Administrator: Anfrage sofort freigegeben", x)
        s, x2 = req(U.host, "/api/kopplung/anfragen", {"name": "noch eins"}, U.A); pruefe(s == 409, "weiter nur eine Anfrage je Konto", x2)
        a = [r for r in req(U.host, "/api/kopplung/anfragen", None, U.A)[1]["liste"] if r["id"] == x["id"]][0]
        pruefe("selbst" in (a["von"] or "") and "Administrator" in a["von"], "Liste: selbst freigegeben (Administrator)", a)
        s, c = req(U.host, "/api/kopplung/anfragen/" + x["id"], {"aktion": "abholen"}, U.A); pruefe(s == 200 and len(c.get("code") or "") == 8, "Code sofort abholbar", c)
        s, y = req(U.host, "/api/kopplung/anfragen", {"name": "Paula-Handy"}, U.tok["paula"]); pruefe(s == 200 and y.get("status") == "offen", "Projektleiterin wartet weiter auf Freigabe", y)
        U.start_geraet("G1")
        s, z = req(U.url("G1"), "/geraet/anfragen", {"adresse": U.host, "login": "admin", "passwort": PW["admin"], "name": "Tablet Ada"})
        pruefe(s == 200 and z.get("status") == "gekoppelt" and req(U.url("G1"), "/geraet/status")[1]["gebunden"] == "Ada Admin", "Gerät mit Admin-Konto koppelt sofort", z)
    finally:
        U.ende()


@fall
def zugang_fuer_alle_konten():
    """Serveradressen zum Koppeln (1.5.5): jedes angemeldete Konto; Ports dabei; ohne Anmeldung nicht."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("paula",))
        s, x = req(U.host, "/api/zugang", None, U.tok["paula"])
        pruefe(s == 200 and x.get("ports", {}).get("http") and isinstance(x.get("ips"), list), "Projektleiterin bekommt Adressen und Ports", x)
        s, x = req(U.host, "/api/zugang")
        pruefe(s == 401, "ohne Anmeldung keine Adressen", x)
    finally:
        U.ende()


@fall
def vier_augen_bei_kopplungsantrag():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("paula",))
        q = req(U.host, "/api/kopplung/anfragen", {"name": "Handy Paula"}, U.tok["paula"])[1]["id"]
        s, x = req(U.host, "/api/kopplung/anfragen/" + q, {"aktion": "frei"}, U.tok["paula"])
        pruefe(s == 403, "eigenen Antrag gibt eine andere Person frei", (s, x))
        s, _ = req(U.host, "/api/kopplung/anfragen/" + q, {"aktion": "frei"}, U.A); pruefe(s == 200, "Administrator gibt frei")
    finally:
        U.ende()


@fall
def bremse_kopplungscode_parallel():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(())
        res = []
        def versuch(i):
            res.append(req(U.host, "/api/hub/koppeln", {"code": "%08d" % i, "geraet": secrets.token_hex(12), "name": "x"})[0])
        th = [threading.Thread(target=versuch, args=(i,)) for i in range(40)]
        [t.start() for t in th]; [t.join() for t in th]
        pruefe(res.count(403) <= 5 and res.count(429) >= 35, "40 parallele Fehlversuche: höchstens 5 bearbeitet", (res.count(403), res.count(429)))
    finally:
        U.ende()


@fall
def protokoll_fehlversuch_und_zurueckziehen():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        req(U.host, "/api/hub/koppeln", {"code": "ZZZZZZZZ", "geraet": secrets.token_hex(12), "name": "x"})
        q = req(U.host, "/api/kopplung/anfragen", {"name": "Tablet"}, U.tok["tom"])[1]["id"]
        req(U.host, "/api/kopplung/anfragen/" + q, {"aktion": "zurueck"}, U.tok["tom"])
        c = U.hostdb(); akt = [r[0] for r in c.execute("SELECT aktion FROM verlauf")]; c.close()
        pruefe("Kopplungscode ungültig" in akt and "Kopplungsanfrage zurückgezogen" in akt, "Fehlversuch und Zurückziehen protokolliert", akt[-6:])
    finally:
        U.ende()


@fall
def neu_koppeln_ohne_anmeldung_nur_mit_leeren():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); alt = U.meta("G1", "hub_id")
        req(U.host, "/api/kopplung/geraete/" + alt, {"gesperrt": True}, U.A, "PUT")
        U.stopp("G1"); U.start_geraet("G1")
        s, x = req(U.url("G1"), "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom")})
        pruefe(s == 403 and x.get("leeren") is True and isinstance(x.get("offen"), int), "eingerichtetes Gerät ohne Anmeldung: nur nach Leeren", (s, x))
        s, x = req(U.url("G1"), "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom"), "leeren": True})
        pruefe(s == 200, "mit Leeren gekoppelt", (s, x))
        neu = U.meta("G1", "hub_id"); G = geraete(U, U.A)
        pruefe(neu != alt and neu in G and G[alt]["gesperrt"] == 1, "neuer Eintrag, die Sperre des alten bleibt", (alt, neu, G.get(alt)))
    finally:
        U.ende()


@fall
def fremde_geraetekennung_bringt_kein_geheimnis():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "bob")); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        c = U.hostdb(); geheim = c.execute("SELECT schluessel FROM hubgeraete WHERE id=?", (gid,)).fetchone()[0]; c.close()
        pruefe(bool(geheim), "Toms Gerät hat sein Geheimnis hinterlegt")
        s, x = req(U.host, "/api/hub/koppeln", {"code": U.code("bob"), "geraet": gid, "name": "fremd"})
        pruefe(s == 200 and x.get("geraet") and x["geraet"] != gid, "Server vergibt eine neue Gerätekennung", x)
        G = geraete(U, U.A); pruefe(G[gid]["benutzer"] == U.id["tom"], "Toms Eintrag bleibt unverändert", G[gid])
        s, y = req(U.host, "/api/hub/schluessel", {"passwort": PW["bob"]}, x["token"], art="Geraet")
        pruefe(not (s == 200 and y.get("r") == geheim), "kein Zugang zu Toms Geheimnis", (s, y))
    finally:
        U.ende()


@fall
def code_eines_anderen_kontos_bleibt_gueltig():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "bob")); T = U.koppeln("G1", "tom"); cb = U.code("bob")
        s, x = req(U.url("G1"), "/geraet/koppeln", {"adresse": U.host, "code": cb}, T)
        pruefe(s == 409, "Code eines anderen Kontos am gebundenen Gerät abgelehnt", (s, x))
        s, x = req(U.host, "/api/hub/koppeln", {"code": cb, "name": "anderes Gerät"})
        pruefe(s == 200, "der Code ist dabei nicht verbraucht", (s, x))
    finally:
        U.ende()


@fall
def gleiches_konto_angemeldet_behaelt_geraet():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        U.stopp("host")
        U.sync(U.url("G1"), T, {"id": "noff", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "offen"}})
        U.start_host(); U.admin_neu()
        s, x = req(U.url("G1"), "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom")}, T)
        pruefe(s == 200 and U.meta("G1", "hub_id") == gid, "angemeldet neu gekoppelt: gleicher Eintrag", (s, x))
        T = U.anmelden("G1", "tom")
        pruefe(warte(lambda: U.hol(U.host, U.A, "noff").get("d", {}).get("text") == "offen"), "offene Änderung bleibt und kommt an")
        pruefe(len([g for g in geraete(U, U.A).values() if g["benutzer"] == U.id["tom"]]) == 1, "kein zusätzlicher Eintrag")
    finally:
        U.ende()


def th(t):
    import hashlib
    return hashlib.sha256(t.encode()).hexdigest()


@fall
def status_kennwort_ohne_datenzugriff():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        st = U.meta("G1", "hub_token"); dt = U.meta("G1", "hub_dtoken") or ""
        s, x = req(U.host, "/api/sync?seit=0", None, st, art="Geraet"); pruefe(s == 403, "Status-Kennwort aus der Datei: kein Abgleich", (s, x))
        s, x = req(U.host, "/api/dateien/x", None, st, art="Geraet"); pruefe(s == 403, "Status-Kennwort: keine Dateien", s)
        s, x = req(U.host, "/api/hub/stamm", None, st, art="Geraet"); pruefe(s == 200 and "kontomail" not in x, "Status-Kennwort: Stammdaten ohne Mail-Einstellungen", s)
        pruefe(dt.startswith(("sbv:", "sbw:")), "Daten-Kennwort liegt verschlüsselt", dt[:6])
        pruefe(req(U.host, "/api/sync?seit=0", None, dt, art="Geraet")[0] == 401, "verschlüsselter Wert taugt nicht als Kennwort")
        pruefe(U.jetzt("G1", T).get("fehler") == "", "Abgleich des Geräts läuft mit dem Daten-Kennwort")
    finally:
        U.ende()


@fall
def kein_pruefwert_am_geraet_anmeldung_offline_online():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        c = U.db("G1"); h = c.execute("SELECT COUNT(*) FROM benutzer WHERE hash IS NOT NULL OR salz IS NOT NULL").fetchone()[0]; c.close()
        pruefe(h == 0, "kein Passwort-Prüfwert auf dem gekoppelten Gerät", h)
        s, x = req(U.host, "/api/hub/stamm", None, U.meta("G1", "hub_token"), art="Geraet")
        pruefe(all("hash" not in b and "salz" not in b for b in x["benutzer"]), "Server gibt keinen Prüfwert heraus")
        U.stopp("host")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": "falsch"})[0] == 401, "offline: falsches Passwort abgelehnt")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] == 200, "offline: Anmeldung mit dem Schlüsselpaket")
        U.stopp("G1"); c = U.db("G1"); c.execute("DELETE FROM tresor"); c.commit(); c.close()
        U.start_host(); U.start_geraet("G1")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": "falsch"})[0] == 401, "online: falsches Passwort abgelehnt")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] == 200, "online: Anmeldung über den Server")
    finally:
        U.ende()


@fall
def passwortwechsel_am_server_loescht_altes_paket():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        req(U.host, "/api/passwort", {"alt": PW["tom"], "neu": "neuesPasswort9"}, U.tok["tom"])
        U.jetzt("G1", T)
        c = U.db("G1"); n = c.execute("SELECT COUNT(*) FROM tresor").fetchone()[0]; c.close()
        pruefe(n == 0, "nach Passwortwechsel am Server: altes Schlüsselpaket gelöscht", n)
        U.stopp("host")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] >= 400, "altes Passwort öffnet das Gerät nicht mehr")
        U.start_host()
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": "neuesPasswort9"})[0] == 200, "neues Passwort mit Server")
        T = req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": "neuesPasswort9"})[1]["token"]
        s, x = req(U.url("G1"), "/api/passwort", {"alt": "neuesPasswort9", "neu": "drittesPasswort9"}, T)
        pruefe(s == 200, "Passwort am Gerät ändern", (s, x))
        U.jetzt("G1", x["token"]); U.stopp("host")
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": "drittesPasswort9"})[0] == 200, "nach Wechsel am Gerät offline anmelden")
    finally:
        U.ende()


@fall
def bestand_151_tauscht_kennwort():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        alt = "alt-" + secrets.token_hex(16)            # Zustand wie nach 1.5.1: ein Kennwort für alles, im Klartext
        c = U.hostdb(); c.execute("UPDATE hubgeraete SET th=?, th2=NULL WHERE id=?", (th(alt), gid)); c.commit(); c.close()
        U.setmeta("G1", "hub_token", alt); c = U.db("G1"); c.execute("DELETE FROM meta WHERE k='hub_dtoken'"); c.commit(); c.close()
        pruefe(req(U.host, "/api/sync?seit=0", None, alt, art="Geraet")[0] == 200, "Bestandskennwort gilt bis zum Tausch")
        s, x = req(U.host, "/api/hub/token_neu", {}, alt, art="Geraet"); pruefe(s == 200 and x.get("token") and x.get("dtoken"), "Tausch angefordert", (s, x))
        pruefe(req(U.host, "/api/sync?seit=0", None, alt, art="Geraet")[0] == 200, "Abbruch vor dem Speichern: altes Kennwort gilt weiter")
        st = U.jetzt("G1", T)
        pruefe(not st.get("fehler") and U.meta("G1", "hub_token") != alt and (U.meta("G1", "hub_dtoken") or "").startswith(("sbv:", "sbw:")), "Gerät hat getauscht", st.get("fehler"))
        pruefe(req(U.host, "/api/sync?seit=0", None, alt, art="Geraet")[0] == 401, "altes Kennwort danach ungültig")
    finally:
        U.ende()


@fall
def pbkdf2_wird_aufgewertet():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        c = U.hostdb(); salz, stand = c.execute("SELECT salz, pw_stand FROM benutzer WHERE login='tom'").fetchone()
        pruefe(salz.startswith("p6$"), "neues Passwort mit 600 000 Runden", salz[:4])
        import hashlib
        s0 = secrets.token_hex(16)
        c.execute("UPDATE benutzer SET salz=?, hash=? WHERE login='tom'", (s0, hashlib.pbkdf2_hmac("sha256", PW["tom"].encode(), bytes.fromhex(s0), 200000).hex())); c.commit()
        pruefe(req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] == 200, "Anmeldung mit altem Prüfwert")
        salz2, stand2 = c.execute("SELECT salz, pw_stand FROM benutzer WHERE login='tom'").fetchone(); c.close()
        pruefe(salz2.startswith("p6$") and stand2 == stand, "Prüfwert aufgewertet, Passwortstand unverändert", (salz2[:4], stand, stand2))
    finally:
        U.ende()


@fall
def umbinden_sendet_offene_aenderungen_als_bisheriges_konto():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "bob")); req(U.host, "/api/benutzer/" + U.id["bob"], {"rechte": {"zugewiesen": True}}, U.A, "PUT")
        T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        U.stopp("host")
        U.sync(U.url("G1"), T, {"id": "ntom", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Tom offline"}})
        U.start_host(); U.admin_neu()
        s, _ = req(U.host, "/api/kopplung/geraete/" + gid, {"benutzer": U.id["bob"]}, U.A, "PUT")
        g = geraete(U, U.A)[gid]; pruefe(s == 200 and g["benutzer"] == U.id["tom"] and g["neu_benutzer"] == U.id["bob"], "Umbinden wartet auf das Gerät", g)
        U.jetzt("G1", T)
        c = U.hostdb(); r = c.execute("SELECT von FROM daten WHERE id='ntom'").fetchone(); c.close()
        pruefe(r and r[0] == "Tom Tech", "offene Änderung unter Toms Namen angekommen", r)
        g = geraete(U, U.A)[gid]; pruefe(g["benutzer"] == U.id["bob"] and not g["neu_benutzer"], "danach an Bob gebunden", g)
        st = req(U.url("G1"), "/geraet/status")[1]; pruefe(st["gebunden"] == "Bob Bau" and st["datensaetze"] == 0, "Gerät geleert und an Bob gebunden", st)
        TB = U.anmelden("G1", "bob"); U.jetzt("G1", TB)
        c = U.db("G1"); ids = {r[0] for r in c.execute("SELECT id FROM g_daten")}; c.close()
        pruefe("a3" in ids and not ({"n1", "n2", "a2", "ntom"} & ids), "Bob sieht nur seine Daten", sorted(ids))
        pruefe(U.jetzt("G1", TB).get("fehler") == "", "Abgleich für Bob ohne Fehler")
    finally:
        U.ende()


@fall
def umbinden_wartet_bis_bisheriges_konto_sendet():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "bob")); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        U.stopp("host")
        U.sync(U.url("G1"), T, {"id": "ntom", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Tom offline"}})
        U.stopp("G1"); U.start_host(); U.admin_neu(); U.start_geraet("G1")
        req(U.host, "/api/kopplung/geraete/" + gid, {"benutzer": U.id["bob"]}, U.A, "PUT")
        pruefe(warte(lambda: "übergeben" in (req(U.url("G1"), "/geraet/status")[1].get("fehler") or ""), 20), "verschlossenes Gerät: Hinweis auf das Umbinden")
        pruefe(geraete(U, U.A)[gid]["benutzer"] == U.id["tom"], "noch an Tom gebunden")
        T = U.anmelden("G1", "tom"); U.jetzt("G1", T)
        pruefe(warte(lambda: geraete(U, U.A)[gid]["benutzer"] == U.id["bob"], 20), "nach Toms Anmeldung umgebunden")
        pruefe(U.hol(U.host, U.A, "ntom").get("d", {}).get("text") == "Tom offline", "Toms Änderung angekommen")
    finally:
        U.ende()


@fall
def umbinden_sofort_wenn_bisheriges_konto_gesperrt():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "bob")); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); gid = U.meta("G1", "hub_id")
        req(U.host, "/api/benutzer/" + U.id["tom"], {"aktiv": False}, U.A, "PUT")
        req(U.host, "/api/kopplung/geraete/" + gid, {"benutzer": U.id["bob"]}, U.A, "PUT")
        g = geraete(U, U.A)[gid]; pruefe(g["benutzer"] == U.id["bob"], "bisheriges Konto gesperrt: sofort umgebunden", g)
        s, _ = req(U.host, "/api/sync?seit=0", None, U.meta("G1", "hub_token"), art="Geraet")
        pruefe(s == 403, "Status-Kennwort bekommt auch nach dem Umbinden keine Daten", s)
        req(U.url("G1"), "/api/geraet/jetzt", {}, T)
        st = req(U.url("G1"), "/geraet/status")[1]; pruefe(st["gebunden"] == "Bob Bau" and st["datensaetze"] == 0, "Gerät geleert, an Bob gebunden", st)
        TB = U.anmelden("G1", "bob"); pruefe(U.jetzt("G1", TB).get("fehler") == "", "Bob arbeitet am Gerät")
    finally:
        U.ende()


@fall
def abgelehnte_offline_aenderung_wird_konflikt():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("bob",)); req(U.host, "/api/benutzer/" + U.id["bob"], {"rechte": {"zugewiesen": True}}, U.A, "PUT")
        T = U.koppeln("G3", "bob"); U.jetzt("G3", T)
        U.stopp("host")
        U.sync(U.url("G3"), T, {"id": "nbob", "art": "notiz", "basis": 0, "felder": {"anlage": "a3", "text": "Bob offline: Melder 2/4 verschmutzt"}})
        U.stopp("G3"); U.start_host(); U.admin_neu()
        U.sync(U.host, U.A, {"id": "a3", "art": "anlage", "basis": U.hol(U.host, U.A, "a3")["v"], "felder": {"techniker": "Tom Tech"}})
        U.start_geraet("G3"); T = U.anmelden("G3", "bob"); U.jetzt("G3", T); U.jetzt("G3", T)
        k = [x for x in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if x["datensatz"] == "nbob"]
        f = {x["feld"]: x for x in k}
        # seit 30.12.2026 eine Zeile „neuer Eintrag“ mit allen Feldern statt je Feld eine; der Grund steht in „behalten“
        n = f.get("_neu") or {}
        pruefe(len(k) == 1 and "verschmutzt" in n.get("verworfen", "") and '"a3"' in n["verworfen"] and "Bob Bau" in n["von"] and "nicht freigegeben" in n["behalten"],
               "abgelehnte Änderung liegt als Konflikt am Server (alle Felder, Verfasser, Grund)", k)
        st = req(U.url("G3"), "/geraet/status")[1]
        pruefe(st.get("abgelehnt", 0) >= 1 and "nicht übernommen" in (st.get("hinweis") or "").lower(), "Gerät meldet die abgelehnte Änderung", (st.get("abgelehnt"), st.get("hinweis")))
        s, _ = req(U.url("G3"), "/api/geraet/hinweis", {}, T); st = req(U.url("G3"), "/geraet/status")[1]
        pruefe(s == 200 and not st.get("abgelehnt") and not st.get("hinweis"), "Hinweis als gelesen markieren", st.get("abgelehnt"))
    finally:
        U.ende()


def lies(U, name, tok, rid):
    s, x = req(U.url(name), "/api/daten/" + rid, None, tok)
    return s, (x.get("d", {}).get("text") if isinstance(x, dict) else None)


@fall
def geheimtexte_an_datensatz_gebunden():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        U.sync(U.host, U.A, {"id": "nm1", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Original eins"}},
               {"id": "nm2", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Original zwei"}})
        T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        c = U.db("G1"); d1, d2 = [c.execute("SELECT d FROM g_daten WHERE id=?", (i,)).fetchone()[0] for i in ("nm1", "nm2")]
        pruefe(d1.startswith("sbw:"), "Inhalte im Format mit Bindung an den Datensatz", d1[:5])
        pruefe(lies(U, "G1", T, "nm1") == (200, "Original eins"), "unveränderter Wert wird gelesen")
        c.execute("UPDATE g_daten SET d=? WHERE id='nm1'", (d2,)); c.execute("UPDATE g_daten SET d=? WHERE id='nm2'", (json.dumps({"anlage": "a1", "text": "EINGESCHLEUST"}),)); c.commit(); c.close()
        s1, t1 = lies(U, "G1", T, "nm1"); s2, t2 = lies(U, "G1", T, "nm2")
        pruefe(t1 != "Original zwei" and s1 >= 400, "vertauschter Geheimtext wird erkannt", (s1, t1))
        pruefe(t2 != "EINGESCHLEUST" and s2 >= 400, "eingeschleuster Klartext wird erkannt", (s2, t2))
    finally:
        U.ende()


@fall
def dateien_an_kennung_gebunden():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        f1 = req(U.host, "/api/dateien?anlage=a1&name=eins.pdf&kat=Plan", None, U.A, "POST", roh=b"%PDF-1.4 eins")[1]["id"]
        f2 = req(U.host, "/api/dateien?anlage=a1&name=zwei.pdf&kat=Plan", None, U.A, "POST", roh=b"%PDF-1.4 zwei")[1]["id"]
        T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        pfad = lambda f: os.path.join(U.ger["G1"]["daten"], "dateien", f[:2], f)
        b1, b2 = open(pfad(f1), "rb").read(), open(pfad(f2), "rb").read()
        pruefe(b1[:4] == b"SBT\x02", "Dateien im Format mit Bindung an die Kennung", b1[:4])
        pruefe(req(U.url("G1"), "/api/dateien/" + f1, None, T)[1] == b"%PDF-1.4 eins", "unveränderte Datei wird ausgeliefert")
        open(pfad(f1), "wb").write(b2)
        s, x = req(U.url("G1"), "/api/dateien/" + f1, None, T)
        pruefe(x != b"%PDF-1.4 zwei", "vertauschte Datei wird nicht ausgeliefert", (s, x[:20] if isinstance(x, bytes) else x))
    finally:
        U.ende()


@fall
def klartext_aus_150_wird_umgeschluesselt():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        U.stopp("G1")
        c = U.db("G1"); c.execute("UPDATE g_daten SET d=? WHERE id='n1'", (json.dumps({"anlage": "a1", "text": "Klartext 1.5.0"}),))
        c.execute("UPDATE meta SET v='' WHERE k='tresor_bestand'"); c.commit(); c.close()
        U.start_geraet("G1"); T = U.anmelden("G1", "tom")
        pruefe(lies(U, "G1", T, "n1")[1] == "Klartext 1.5.0", "Bestand im Klartext wird gelesen")
        c = U.db("G1"); v = c.execute("SELECT d FROM g_daten WHERE id='n1'").fetchone()[0]; pk = json.loads(c.execute("SELECT paket FROM tresor").fetchone()[0]); c.close()
        pruefe(v.startswith("sbw:"), "und beim Anmelden umgeschlüsselt", v[:5])
        pruefe(pk.get("k") == "scrypt16", "Schlüsselpaket mit scrypt N=2^16", pk.get("k"))
    finally:
        U.ende()


@fall
def geraet_braucht_aes():
    U = Umgebung()
    try:
        g = os.path.join(U.tmp, "gx")
        p = subprocess.run([sys.executable, "geraet.py", "--port", str(frei()), "--daten", g], cwd=U.tmp, capture_output=True, text=True, timeout=30,
                           env=dict(os.environ, SB_OHNE_AES="1"))
        pruefe(p.returncode != 0 and "cryptography" in (p.stdout + p.stderr), "ohne cryptography startet geraet.py nicht", (p.returncode, p.stdout[-200:]))
    finally:
        U.ende()


@fall
def keystore_schicht_um_das_passwortpaket():
    import types, importlib
    alt = sys.modules.get("java")
    fehler = {"an": False}

    class Bund:          # nachgebildeter Android Keystore: kehrt den Text um; „verlorener“ Schlüssel wirft
        @staticmethod
        def einpacken(t):
            return t[::-1]

        @staticmethod
        def auspacken(t):
            if fehler["an"]:
                raise RuntimeError("Schlüssel fehlt")
            return t[::-1]
    sys.modules["java"] = types.SimpleNamespace(jclass=lambda n: Bund)
    sys.path.insert(0, os.path.join(BASIS, "lib"))
    try:
        T = importlib.reload(importlib.import_module("tresor"))
        k = os.urandom(32)
        p = T.einpacken("geheim123", k)
        pruefe(p.startswith("ks1:"), "in der App: Paket zusätzlich im Keystore", p[:6])
        pruefe(T.auspacken("geheim123", p) == k and T.auspacken("falsch", p) is None, "Auspacken über den Keystore")
        fehler["an"] = True
        pruefe(T.auspacken("geheim123", p) is None, "Keystore-Schlüssel fehlt: kein Auspacken (Anmeldung dann über den Server)")
        sys.modules.pop("java")
        T = importlib.reload(T)
        pruefe(not T.einpacken("geheim123", k).startswith("ks1:"), "ohne Keystore (Laptop): Paket wie bisher")
    finally:
        sys.modules.pop("java", None)
        if alt is not None:
            sys.modules["java"] = alt
        sys.path.remove(os.path.join(BASIS, "lib"))


# ---------------------------------------------------------------- Entsperren per Fingerabdruck oder Gesicht (25.12.2026)
class AppGeraet:
    """Gekoppeltes Gerät wie in der Android-App (Zugangswert bei jedem Aufruf)."""
    def __init__(self, U, name, login):
        self.U, self.name, self.login = U, name, login
        self.lk = U.start_app(name)
        s, x = self.req("/geraet/koppeln", {"adresse": U.host, "code": U.code(login), "name": "Handy " + name}); assert s == 200, x
        self.tok = self.passwort()[1]["token"]

    def req(self, pfad, daten=None, tok=None):
        return req(self.U.url(self.name), pfad, daten, tok, kopf={"X-SB-Lokal": self.lk})

    def passwort(self, pw=None):
        return self.req("/api/anmelden", {"login": self.login, "passwort": pw or PW[self.login]})

    def einrichten(self):
        s, x = self.req("/api/geraet/bio", {"passwort": PW[self.login]}, self.tok); assert s == 200, x
        self.bio = x
        return x

    def oeffnen(self, **mehr):
        return self.req("/api/anmelden", dict({"bio": self.bio["geheimnis"], "benutzer": self.bio["benutzer"]}, **mehr))

    def abmelden(self):
        self.req("/api/abmelden", {}, self.tok)

    def stand(self):
        return self.req("/geraet/status")[1]


@fall
def biometrie_entsperrt_ohne_server():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); G = AppGeraet(U, "A1", "tom"); G.req("/api/geraet/jetzt", {}, G.tok)
        pruefe(G.stand()["bio"] == "", "anfangs nicht eingerichtet", G.stand())
        s, x = G.req("/api/geraet/bio", {"passwort": "falsch12345"}, G.tok); pruefe(s == 400, "Einrichten nur mit richtigem Passwort", (s, x))
        s, x = G.req("/api/geraet/bio", {"passwort": PW["tom"]}); pruefe(s == 401, "Einrichten nur angemeldet", (s, x))
        G.einrichten(); pruefe(G.stand()["bio"] == U.id["tom"], "Status nennt das Konto", G.stand())
        c = U.db("A1"); p = c.execute("SELECT bio FROM tresor").fetchone()[0]; inhalt = "\n".join(c.iterdump()); c.close()
        pruefe(p and G.bio["geheimnis"] not in inhalt, "Geheimnis steht nicht in der Datenbank")
        U.stopp("host"); G.abmelden()
        pruefe(not G.stand()["offen_daten"], "abgemeldet: Daten verschlossen")
        s, x = G.oeffnen(bio="x" * 43); pruefe(s == 401, "falsches Geheimnis öffnet nicht", (s, x))
        s, x = G.oeffnen(benutzer=U.id["admin"]); pruefe(s == 401, "anderes Konto öffnet nicht", (s, x))
        s, x = G.oeffnen(); pruefe(s == 200 and x["benutzer"]["login"] == "tom", "ohne Server entsperrt", (s, x))
        s, x = G.req("/api/daten/n1", None, x["token"]); pruefe(s == 200 and "Notiz a1" in json.dumps(x), "Daten lesbar", (s, x))
        G.abmelden(); pruefe(G.passwort()[0] == 200, "Passwort geht weiterhin"); pruefe(G.stand()["bio"], "Anmeldung mit Passwort lässt das Entsperren bestehen")
        G.tok = G.oeffnen()[1]["token"]; G.req("/api/geraet/bio_aus", {}, G.tok)
        pruefe(G.stand()["bio"] == "" and G.oeffnen()[0] == 401, "ausgeschaltet: öffnet nicht mehr")
    finally:
        U.ende()


@fall
def biometrie_endet_mit_sperrfrist_uhr_und_neuem_passwort():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); G = AppGeraet(U, "A1", "tom"); G.einrichten()
        k = float(U.meta("A1", "hub_kontakt"))
        # Klartext-Zeitstempel verändert: fällt gegen die verschlüsselte Fassung auf
        U.stopp("host"); G.abmelden(); U.setmeta("A1", "hub_kontakt", k + 5000)
        s, x = G.oeffnen(); pruefe(s == 403 and x.get("frist"), "veränderte Zeitangaben: gesperrt", (s, x))
        pruefe(G.stand()["bio"] == "" and not G.stand()["offen_daten"], "danach ist das Entsperren weg")
        U.start_host(); s, x = G.passwort(); pruefe(s == 200, "mit Server und Passwort wieder offen", (s, x)); G.tok = x["token"]
        # Sperrfrist abgelaufen
        G.einrichten(); U.stopp("host"); G.abmelden(); U.setmeta("A1", "hub_kontakt", time.time() - 15 * 86400)
        s, x = G.oeffnen(); pruefe(s == 403 and x.get("frist"), "Sperrfrist abgelaufen: nur mit Passwort und Server", (s, x))
        U.start_host(); s, x = G.passwort(); pruefe(s == 200, "wieder mit Passwort", (s, x)); G.tok = x["token"]
        # Passwort am Server geändert
        G.einrichten(); G.abmelden()
        t = req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[1]["token"]
        s, x = req(U.host, "/api/passwort", {"alt": PW["tom"], "neu": "tomgeheim2neu"}, t); pruefe(s == 200, "Passwort am Server geändert", x)
        pruefe(warte(lambda: G.stand()["bio"] == ""), "Entsperren verfällt beim nächsten Kontakt")
        pruefe(G.oeffnen()[0] == 401 and G.passwort("tomgeheim2neu")[0] == 200, "nur das neue Passwort öffnet")
    finally:
        U.ende()


@fall
def biometrie_nur_in_der_app_und_nach_geraetesperre_weg():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom")
        s, x = req(U.url("G1"), "/api/geraet/bio", {"passwort": PW["tom"]}, T); pruefe(s == 409, "Laptop (geraet.py): nicht vorgesehen", (s, x))
        s, x = req(U.host, "/api/anmelden", {"bio": "x" * 43, "benutzer": U.id["tom"]}); pruefe(s == 401, "Server nimmt nur das Passwort", (s, x))
        G = AppGeraet(U, "A1", "tom"); G.einrichten(); G.abmelden()
        s, x = req(U.host, "/api/kopplung/geraete/" + U.meta("A1", "hub_id"), {"gesperrt": True}, U.A, "PUT"); pruefe(s == 200, "Gerät gesperrt", x)
        pruefe(warte(lambda: G.stand()["bio"] == "") and G.oeffnen()[0] == 401, "gesperrtes Gerät: kein Entsperren mehr", G.stand())
    finally:
        U.ende()


def offline_anmelden(U, name, login, offset=0):
    U.stopp(name); U.start_geraet(name, offset=offset)
    return req(U.url(name), "/api/anmelden", {"login": login, "passwort": PW[login]})[0]


@fall
def sperrfrist_uhr_zurueck():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); U.stopp("host")
        pruefe(offline_anmelden(U, "G1", "tom", offset=-300) == 200, "Uhr 5 Minuten zurück (Zeitumstellung): keine Sperre")
        U.stopp("G1"); U.setmeta("G1", "hub_kontakt", time.time() - 20 * 86400)
        s = offline_anmelden(U, "G1", "tom", offset=-20 * 86400)
        pruefe(s == 403, "Uhr 20 Tage zurückgestellt, um die Frist zu umgehen: gesperrt", s)
    finally:
        U.ende()


@fall
def sperrfrist_zeitstempel_manipuliert():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); U.stopp("host")
        U.stopp("G1"); U.setmeta("G1", "hub_kontakt", time.time() + 365 * 86400)
        s = offline_anmelden(U, "G1", "tom")
        pruefe(s == 403, "Zeitstempel des letzten Kontakts in die Zukunft gesetzt: erkannt", s)
        c = U.db("G1"); n = c.execute("SELECT COUNT(*) FROM tresor").fetchone()[0]; c.close()
        pruefe(n == 0, "danach öffnet nur noch der Server", n)
        U.start_host()
        pruefe(req(U.url("G1"), "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] == 200, "mit Server wieder nutzbar")
    finally:
        U.ende()


@fall
def sperrfrist_altes_paket_getilgt():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        c = U.db("G1"); paket = json.loads(c.execute("SELECT paket FROM tresor").fetchone()[0].replace("ks1:", "")); c.close()
        U.stopp("host"); U.stopp("G1"); U.setmeta("G1", "hub_kontakt", time.time() - 15 * 86400)
        pruefe(offline_anmelden(U, "G1", "tom") == 403, "Frist abgelaufen")
        U.stopp("G1")
        roh = b"".join(open(os.path.join(U.ger["G1"]["daten"], "servicebuch.db" + e), "rb").read() for e in ("", "-wal") if os.path.exists(os.path.join(U.ger["G1"]["daten"], "servicebuch.db" + e)))
        pruefe(paket["c"].encode() not in roh, "gelöschtes Schlüsselpaket ist nicht mehr in Datenbank oder WAL")
    finally:
        U.ende()


@fall
def wiederherstellung_einer_sicherung_erkannt():
    import glob
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(())
        T = U.koppeln("G1", "admin"); U.jetzt("G1", T)
        kennung = req(U.host, "/api/status")[1]["kennung"]
        datei = req(U.host, "/api/sicherung", {}, U.A)[1]["datei"]
        U.sync(U.host, U.A, {"id": "r1", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "nach der Sicherung"}})
        U.jetzt("G1", T); pruefe(U.hol(U.url("G1"), T, "r1").get("d"), "Gerät hat r1")
        time.sleep(11)                    # der Server merkt sich seinen Stand regelmäßig
        U.stopp("host")
        sd = os.path.join(U.tmp, "daten")
        quelle = [q for q in glob.glob(os.path.join(sd, "sicherung", "*")) if os.path.basename(q) == os.path.basename(datei)][0]
        shutil.copy(quelle, os.path.join(sd, "servicebuch.db"))
        for e in ("-wal", "-shm"):
            if os.path.exists(os.path.join(sd, "servicebuch.db" + e)):
                os.remove(os.path.join(sd, "servicebuch.db" + e))
        U.start_host(); U.admin_neu()
        pruefe(req(U.host, "/api/status")[1]["kennung"] != kennung, "Server erkennt die Wiederherstellung (neue Kennung)")
        U.sync(U.host, U.A, {"id": "r3", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "nach der Wiederherstellung"}})
        U.jetzt("G1", T); U.jetzt("G1", T)
        pruefe(U.hol(U.url("G1"), T, "r3").get("d") and U.hol(U.url("G1"), T, "r1").get("fehlt"), "Gerät folgt dem wiederhergestellten Stand")
    finally:
        U.ende()


@fall
def geraet_mit_stand_ueber_dem_server_laedt_neu():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(())
        T = U.koppeln("G1", "admin"); U.jetzt("G1", T)
        U.setmeta("G1", "hub_seit", 99999)
        U.sync(U.host, U.A, {"id": "r9", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "neu am Server"}})
        U.jetzt("G1", T); U.jetzt("G1", T)
        pruefe(U.hol(U.url("G1"), T, "r9").get("d"), "Stand des Geräts über dem des Servers: Gerät lädt neu")
    finally:
        U.ende()


def roh_anfrage(port, daten, halb=False, timeout=10):
    """HTTP-Anfrage als Bytes an einen Port (Brücke), Antwort als (Status, Kopf, Körper)."""
    with socket.create_connection(("127.0.0.1", port), timeout=timeout) as c:
        c.sendall(daten)
        if halb:
            c.shutdown(socket.SHUT_WR)
        out = b""
        try:
            while True:
                t = c.recv(65536)
                if not t:
                    break
                out += t
        except socket.timeout:
            pass
    kopf, _, koerper = out.partition(b"\r\n\r\n")
    try:
        status = int(kopf.split(b" ")[1])
    except (IndexError, ValueError):
        status = 0
    return status, kopf, koerper


def http(methode, pfad, kopf=None, body=b""):
    z = ["%s %s HTTP/1.1" % (methode, pfad), "Host: x", "Connection: close", "Content-Length: %d" % len(body)] + ["%s: %s" % kv for kv in (kopf or {}).items()]
    return ("\r\n".join(z) + "\r\n\r\n").encode() + body


@fall
def bruecke_nur_geraete_schnittstellen():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        body = json.dumps({"login": "admin", "passwort": PW["admin"]}).encode()
        s, _, x = roh_anfrage(U.bp, http("POST", "/api/anmelden", {"Content-Type": "application/json", "X-SB-Weg": "netz"}, body))
        pruefe(s == 403, "über Bluetooth keine Anmeldung im Browser-Sinn (auch nicht mit gefälschtem Kopf)", (s, x[:120]))
        s, _, x = roh_anfrage(U.bp, http("GET", "/api/benutzer", {"Authorization": "Bearer " + U.A}))
        pruefe(s == 403, "über Bluetooth keine Verwaltung", (s, x[:120]))
        s, _, x = roh_anfrage(U.bp, http("GET", "/api/status")); pruefe(s == 200, "Status über Bluetooth", s)
        s, _, x = roh_anfrage(U.bp, http("POST", "/api/hub/koppeln", {"Content-Type": "application/json"}, json.dumps({"code": "ZZZZZZZZ"}).encode()))
        pruefe(s == 403 and "ungültig" in x.decode("utf-8", "replace"), "Koppeln über Bluetooth erreichbar", (s, x[:120]))
        s, _, x = roh_anfrage(U.bp, http("GET", "/api/status"), halb=True); pruefe(s == 200, "Antwort auch nach halbseitigem Schließen", s)
    finally:
        U.ende()


@fall
def bruecke_dateigrenze_und_stammdaten():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        F = {}
        for k, n in (("genau", 102400), ("drueber", 102401), ("gross", 500000)):
            F[k] = req(U.host, "/api/dateien?anlage=a1&name=%s.pdf&kat=Plan" % k, None, U.A, "POST", roh=b"%PDF" + os.urandom(n - 4))[1]["id"]
        x = req(U.host, "/api/hub/koppeln", {"code": U.code("tom"), "name": "roh"})[1]
        dat, sta = {"Authorization": "Geraet " + x["dtoken"]}, {"Authorization": "Geraet " + x["token"]}
        s, _, b = roh_anfrage(U.bp, http("GET", "/api/dateien/%s?download=1" % F["genau"], dat)); pruefe(s == 200 and len(b) == 102400, "Datei mit genau 100 KB über Bluetooth", (s, len(b)))
        for k in ("drueber", "gross"):
            s, _, b = roh_anfrage(U.bp, http("GET", "/api/dateien/%s?download=1" % F[k], dat))
            pruefe(s == 413 and "Netzwerk" in b.decode("utf-8", "replace"), "Datei über 100 KB nur über das Netzwerk (%s)" % k, (s, len(b)))
        s, _, b = roh_anfrage(U.bp, http("POST", "/api/dateien?anlage=a1&name=x.jpg&kat=Foto", dict(dat, **{"Content-Type": "application/octet-stream"}), os.urandom(200000)))
        pruefe(s == 413, "Hochladen über 100 KB über Bluetooth abgelehnt", s)
        s, _, b = roh_anfrage(U.bp, http("GET", "/api/sync?seit=0", dat)); arten = {e["art"] for e in json.loads(b)["eintraege"]}
        pruefe(s == 200 and arten <= {"kunde", "objekt", "anlage", "einstellung"}, "Abgleich über Bluetooth ohne Angabe: nur Stammdaten", arten)
        s, _, b = roh_anfrage(U.bp, http("GET", "/api/sync?seit=0&nur=keine&voll=a1", dat)); ids = {e["id"] for e in json.loads(b)["eintraege"]}
        pruefe("n1" in ids and "n2" not in ids, "auf Anforderung: Daten der angeforderten Anlage", ids)
        s, _, _ = roh_anfrage(U.bp, http("GET", "/api/sync?seit=0", sta)); pruefe(s == 403, "Status-Kennwort auch über Bluetooth ohne Daten", s)
        s, x = req(U.host, "/api/dateien/%s?download=1" % F["gross"], None, x["dtoken"], art="Geraet"); pruefe(s == 200, "im Netzwerk auch große Dateien", s)
    finally:
        U.ende()


@fall
def geraet_abgleich_ueber_bruecke():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        U.sync(U.host, U.A, {"id": "m1", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "Mangel a1", "status": "offen"}})
        F = {}
        for k, n in (("genau", 102400), ("drueber", 102401)):
            F[k] = req(U.host, "/api/dateien?anlage=a1&name=%s.pdf&kat=Plan" % k, None, U.A, "POST", roh=b"%PDF" + os.urandom(n - 4))[1]["id"]
        U.start_geraet("B1", bt="bruecke")
        s, x = req(U.url("B1"), "/geraet/koppeln", {"bt": {"adresse": "00:11:22:33:44:55", "name": "PC", "kanal": 22}, "code": U.code("tom"), "name": "Handy BT"})
        pruefe(s == 200 and x.get("weg") == "bt", "über die Brücke gekoppelt", (s, x))
        T = U.anmelden("B1", "tom"); st = U.jetzt("B1", T)
        c = U.db("B1"); arten = {r[0] for r in c.execute("SELECT art FROM g_daten")}; c.close()
        pruefe(st.get("weg") == "bt" and not st.get("fehler") and arten <= {"kunde", "objekt", "anlage", "einstellung"}, "über Bluetooth von selbst nur Stammdaten", (st.get("fehler"), arten))
        req(U.url("B1"), "/api/geraet/laden", {"anlage": "a1"}, T)
        c = U.db("B1"); arten = {r[0] for r in c.execute("SELECT art FROM g_daten")}; c.close()
        da = lambda f: os.path.exists(os.path.join(U.ger["B1"]["daten"], "dateien", f[:2], f))
        pruefe("mangel" in arten and da(F["genau"]) and not da(F["drueber"]), "auf Anforderung: Daten der Anlage, Datei bis 100 KB (Variante A)", (arten, da(F["genau"]), da(F["drueber"])))
        s, x = req(U.url("B1"), "/api/dateien?anlage=a1&name=neu.jpg&kat=Foto", None, T, "POST", roh=b"\xff\xd8" + os.urandom(150000)); fg = x.get("id")
        U.jetzt("B1", T)
        pruefe(req(U.host, "/api/dateien/" + fg, None, U.A)[0] == 404, "großes Foto wartet auf das Netzwerk")
    finally:
        U.ende()


def mit_https():
    return Umgebung({"https_port": frei()})


def tls_fp(port):
    import ssl, hashlib
    ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection(("127.0.0.1", port), timeout=5) as s:
        with ctx.wrap_socket(s) as t:
            return hashlib.sha256(t.getpeercert(binary_form=True)).hexdigest()


@fall
def https_listener_mit_fingerabdruck():
    U = mit_https()
    try:
        U.start_host(); U.einrichten(())
        z = req(U.host, "/api/zugang", None, U.A)[1]
        pruefe(z.get("https") and z["https"]["port"] and len(z["https"]["fp"]) == 64, "Server bietet https mit Fingerabdruck an", z.get("https"))
        pruefe(tls_fp(z["https"]["port"]) == z["https"]["fp"], "Fingerabdruck stimmt mit dem Zertifikat überein")
        pruefe(any(a.startswith("https://") for a in z["adressen"]), "Adressen für den Kopplungs-QR mit https")
    finally:
        U.ende()


@fall
def koppeln_ueber_qr_mit_fingerabdruck():
    U = mit_https()
    try:
        U.start_host(); U.einrichten(("tom",))
        z = req(U.host, "/api/zugang", None, U.A)[1]; hp, fp = z["https"]["port"], z["https"]["fp"]
        U.start_geraet("G1")
        s, x = req(U.url("G1"), "/geraet/koppeln", {"qr": "https://127.0.0.1:%d/#k=%s&f=%s" % (hp, U.code("tom"), "0" * 16)})
        pruefe(s >= 400 and not req(U.url("G1"), "/geraet/status")[1]["gekoppelt"], "falscher Fingerabdruck im QR: keine Kopplung", (s, x))
        s, x = req(U.url("G1"), "/geraet/koppeln", {"qr": "https://127.0.0.1:%d/#k=%s&f=%s" % (hp, U.code("tom"), fp[:16])})
        pruefe(s == 200 and U.meta("G1", "hub_adresse") == "https://127.0.0.1:%d" % hp and U.meta("G1", "hub_fp") == fp, "Kopplung über https, Zertifikat fest hinterlegt", (s, x))
        T = U.anmelden("G1", "tom"); pruefe(U.jetzt("G1", T).get("fehler") == "", "Abgleich über https")
    finally:
        U.ende()


@fall
def geraet_wechselt_von_selbst_auf_https():
    U = mit_https()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom")
        z = req(U.host, "/api/zugang", None, U.A)[1]
        U.jetzt("G1", T)
        pruefe(U.meta("G1", "hub_adresse") == U.host.replace("http:", "https:") and U.meta("G1", "hub_fp") == z["https"]["fp"], "beim Abgleich auf https gewechselt", U.meta("G1", "hub_adresse"))
        pruefe(U.jetzt("G1", T).get("fehler") == "", "Abgleich danach über https")
    finally:
        U.ende()


def netz_ip():
    """Adresse dieses Rechners im Netz (nicht 127.0.0.1: dort bleibt http erlaubt, die Daten verlassen den Rechner nicht)."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(("10.255.255.255", 1)); return s.getsockname()[0]


@fall
def eingetippte_adresse_zuerst_https():
    """28.12.2026: Adresse ohne QR-Code eingetippt – erst https, Fingerabdruck bestätigen, dann erst Code bzw. Passwort senden."""
    U = Umgebung({"https_port": frei(), "adresse": "0.0.0.0"})
    try:
        U.start_host(); U.einrichten(("tom",)); ip = netz_ip()
        z = req(U.host, "/api/zugang", None, U.A)[1]["https"]; ziel = "https://%s:%d" % (ip, U.hp)
        pruefe(req(U.host, "/api/status")[1].get("https") == U.hp, "Server nennt im Status den Port, über den gefragt wurde")
        U.start_geraet("G1"); G = U.url("G1")
        for adr in ("%s:%d" % (ip, U.hp), "http://%s:%d" % (ip, U.hp), "%s:%d" % (ip, z["port"])):
            s, x = req(G, "/geraet/anfragen", {"adresse": adr, "login": "tom", "passwort": PW["tom"]})
            pruefe(s == 409 and x.get("zertifikat") and x.get("fingerabdruck") == z["fp"], "%s: Rückfrage mit Fingerabdruck" % adr.replace(ip, "IP"), (s, x))
        pruefe(not req(U.host, "/api/kopplung/anfragen", None, U.A)[1]["liste"], "vor der Bestätigung ging nichts an den Server")
        adr = "%s:%d" % (ip, U.hp)
        s, x = req(G, "/geraet/koppeln", {"adresse": adr, "code": U.code("tom"), "vertrauen": True, "fingerabdruck": "0" * 64})
        pruefe(s == 409 and x.get("zertifikat") and not req(G, "/geraet/status")[1]["gekoppelt"], "anderer Fingerabdruck bestätigt: keine Kopplung", (s, x))
        s, x = req(G, "/geraet/anfragen", {"adresse": adr, "login": "tom", "passwort": PW["tom"], "vertrauen": True, "fingerabdruck": z["fp"]})
        pruefe(s == 200 and x.get("status") == "offen", "nach der Bestätigung: Code über https angefordert", (s, x))
        aid = req(U.host, "/api/kopplung/anfragen", None, U.A)[1]["liste"][0]["id"]
        req(U.host, "/api/kopplung/anfragen/" + aid, {"aktion": "frei"}, U.A)
        s, x = req(G, "/geraet/anfrage")
        pruefe(s == 200 and x.get("status") == "gekoppelt" and U.meta("G1", "hub_adresse") == ziel and U.meta("G1", "hub_fp") == z["fp"], "gekoppelt über https, Zertifikat hinterlegt", (s, x))
        T = U.anmelden("G1", "tom"); st = U.jetzt("G1", T)
        pruefe(st.get("fehler") == "" and st.get("klartext") is False, "Abgleich über https, keine Warnung", st)
        s, x = req(G, "/api/geraet/server", {"adresse": adr}, T)
        pruefe(s == 200 and U.meta("G1", "hub_adresse") == ziel and U.meta("G1", "hub_fp") == z["fp"], "Adresse geändert: bekanntes Zertifikat, weiter https ohne Rückfrage", (s, x))
    finally:
        U.ende()


class NurHttp:
    """Nachgestellter älterer Server ohne https: merkt sich, was ankommt."""
    def __init__(self, kennung="alt"):
        from http.server import BaseHTTPRequestHandler, HTTPServer
        self.pfade = pfade = []

        class H(BaseHTTPRequestHandler):
            def do_GET(self):
                pfade.append(self.path)
                b = json.dumps({"app": "BMA Servicebuch", "kennung": kennung}).encode()
                self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

            def do_POST(self):
                pfade.append(self.path); self.send_error(500)

            def log_message(self, *a):
                pass
        self.srv = HTTPServer(("0.0.0.0", 0), H); self.adresse = "http://%s:%d" % (netz_ip(), self.srv.server_address[1])
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()


@fall
def geraet_sendet_nichts_ueber_http():
    """28.12.2026: Server ohne https (ältere Version) – kein Code, kein Passwort, keine Daten über http."""
    U, alt = Umgebung(), NurHttp()
    try:
        U.start_host(); U.einrichten(("tom",)); U.start_geraet("G1"); G = U.url("G1")
        for pfad, d in (("/geraet/anfragen", {"login": "tom", "passwort": PW["tom"]}), ("/geraet/koppeln", {"code": "ABCD2345"})):
            s, x = req(G, pfad, dict(d, adresse=alt.adresse)); pruefe(s == 409 and "unverschlüsselt" in x["fehler"], pfad + ": abgelehnt", (s, x))
        s, x = req(G, "/geraet/koppeln", {"adresse": "http://%s:1" % netz_ip(), "code": "ABCD2345"}); pruefe(s == 502, "nicht erreichbar bleibt „nicht erreichbar“", (s, x))
        T = U.koppeln("G1", "tom")
        U.setmeta("G1", "hub_adresse", alt.adresse); U.setmeta("G1", "hub_fp", "")      # wie vor dem Update gekoppelt, Server noch alt
        U.jetzt("G1", T)      # der alte Server antwortet ohne Konten: Anmeldung und Schlüssel am Gerät bleiben (29.12.2026, vorher je nach Zeitpunkt des Hintergrundabgleichs abgemeldet)
        c = U.db("G1"); n = [c.execute("SELECT COUNT(*) FROM " + t).fetchone()[0] for t in ("benutzer", "sitzungen", "tresor")]; c.close()
        pruefe(all(n), "unvollständige Stammdaten: Konten, Sitzung und Schlüssel bleiben auf dem Gerät", n)
        U.sync(G, T, {"id": "n9", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "offen"}})
        st = U.jetzt("G1", T)
        pruefe(st.get("klartext") is True and st.get("offen", 0) >= 1, "Status meldet „unverschlüsselt“, Änderungen bleiben auf dem Gerät", st)
        pruefe(set(alt.pfade) <= {"/api/status", "/api/hub/stamm"}, "nur Status und Stammdaten gefragt", alt.pfade)
    finally:
        alt.srv.shutdown(); U.ende()


@fall
def http_aus_dem_netz_abgewiesen():
    """28.12.2026: https ist Pflicht. Der Hauptport nimmt beides an: https von überall, http nur von diesem Rechner selbst."""
    import ssl, http.client
    U = Umgebung({"adresse": "0.0.0.0"})
    try:
        U.start_host(); U.einrichten(("tom",)); netz = "http://%s:%d" % (netz_ip(), U.hp)
        s, x = req(netz, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]}); pruefe(s == 426 and x.get("https") == netz.replace("http:", "https:"), "Anmelden über http abgewiesen", (s, x))
        for pfad in ("/api/sync?seit=0", "/api/zugang", "/api/hub/stamm"):
            s, x = req(netz, pfad, None, U.A); pruefe(s == 426, "%s über http abgewiesen" % pfad, (s, x))
        s, x = req(netz, "/"); pruefe(s == 200 and b"js/umzug.js" in x, "Startseite über http leitet um", s)
        s, x = req(netz, "/api/sync?seit=0", None, U.A, kopf={"X-Forwarded-Proto": "https"}); pruefe(s == 200, "Reverse-Proxy mit https davor", (s, x))
        c = http.client.HTTPSConnection(netz_ip(), U.hp, context=ssl._create_unverified_context(), timeout=20)
        c.request("GET", "/api/sync?seit=0", headers={"Authorization": "Bearer " + U.A}); pruefe(c.getresponse().status == 200, "derselbe Port mit https"); c.close()
        c = http.client.HTTPSConnection(netz_ip(), U.hp, context=ssl._create_unverified_context(), timeout=20)
        c.request("GET", "/servicebuch.crt"); b = c.getresponse().read().decode(); c.close()
        import hashlib
        pruefe(hashlib.sha256(ssl.PEM_cert_to_DER_cert(b)).hexdigest() == tls_fp(U.hp), "Zertifikat herunterladbar, ohne Schlüssel")
        with socket.create_connection((netz_ip(), U.hp)):          # stille Verbindung hält die anderen nicht auf
            pruefe(req(netz, "/api/status", timeout=5)[0] == 200, "Server antwortet neben einer stillen Verbindung")
    finally:
        U.ende()


@fall
def ueber_http_gekoppeltes_geraet_steigt_um():
    """28.12.2026: Vor dem Update über http gekoppelt, Port 8443 gesperrt – das Gerät wechselt auf https am bisherigen Port und verliert nichts."""
    U = Umgebung({"adresse": "0.0.0.0"})
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); netz = "http://%s:%d" % (netz_ip(), U.hp)
        U.stopp("host")
        U.sync(U.url("G1"), T, {"id": "n8", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vor dem Update"}})
        U.setmeta("G1", "hub_adresse", netz); U.setmeta("G1", "hub_fp", "")
        U.start_host(); st = U.jetzt("G1", T)
        pruefe(U.meta("G1", "hub_adresse") == netz.replace("http:", "https:") and st.get("fehler") == "" and st.get("klartext") is False, "von selbst auf https am selben Port", st)
        pruefe(U.hol(U.host, U.A, "n8").get("d", {}).get("text") == "vor dem Update", "offene Änderung ist angekommen", U.hol(U.host, U.A, "n8"))
    finally:
        U.ende()


@fall
def erste_anmeldung_schon_ueber_https():
    """28.12.2026: Auch wenn über http gekoppelt wurde, geht das Passwort der ersten Anmeldung über https."""
    U = mit_https()
    try:
        U.start_host(); U.einrichten(("tom",)); U.start_geraet("G1")
        s, x = req(U.url("G1"), "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom")}); pruefe(s == 200, "gekoppelt", x)
        pruefe(U.meta("G1", "hub_adresse").startswith("https://"), "vor der Anmeldung auf https gewechselt", U.meta("G1", "hub_adresse"))
        U.anmelden("G1", "tom")
    finally:
        U.ende()


@fall
def app_dienst_nur_fuer_die_app():
    U = Umgebung()
    try:
        lk = U.start_app("A1")
        pruefe(req(U.url("A1"), "/")[0] == 200 and req(U.url("A1"), "/api/status")[0] == 200, "Oberfläche und Status ohne Zugangswert")
        pruefe(req(U.url("A1"), "/geraet/status")[0] == 403, "andere Apps: Gerätestatus verweigert")
        pruefe(req(U.url("A1"), "/api/anmelden", {"login": "x", "passwort": "y"})[0] == 403, "andere Apps: Anmeldung verweigert")
        pruefe(req(U.url("A1"), "/geraet/anfrage", methode="DELETE", daten={})[0] == 403, "andere Apps: Antrag nicht löschbar")
        s, x = req(U.url("A1"), "/geraet/status", kopf={"X-SB-Lokal": lk}); pruefe(s == 200 and x["app"], "mit dem Zugangswert der App", s)
        pruefe(req(U.url("A1"), "/geraet/status", kopf={"X-SB-Lokal": "falsch"})[0] == 403, "falscher Zugangswert")
    finally:
        U.ende()


@fall
def restzeit_der_sperrfrist_im_status():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
        st = req(U.url("G1"), "/geraet/status")[1]
        pruefe(isinstance(st.get("frist_rest"), int) and 13 * 86400 < st["frist_rest"] <= 14 * 86400, "Status nennt die Restzeit der Sperrfrist", st.get("frist_rest"))
    finally:
        U.ende()


@fall
def klaerung_rechte():
    """Art „klaerung“ (Import 1.6.0): ab Projektleiter schreib- und löschbar; Importprotokoll (einstellung/importlog) ab Projektleiter;
    ein Paket mit einer ungültigen Änderung: nur diese wird einzeln abgelehnt, der Rest wird übernommen (Verhalten von sync_senden)."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "paula"))
        kf = {"status": "offen", "grund": "Name ähnlich", "art": "kunde", "schluessel": "k|1"}
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": 0, "felder": kf}]}, U.tok["paula"])
        pruefe(s == 200 and not x["fehler"] and U.hol(U.host, U.A, "kl1")["d"].get("grund") == "Name ähnlich", "Projektleiter schreibt Klärungsfall", x)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl2", "art": "klaerung", "basis": 0, "felder": kf}]}, U.tok["tom"])
        pruefe(s == 200 and len(x["fehler"]) == 1 and x["fehler"][0]["code"] == 403, "Techniker: Klärungsfall abgelehnt", x)
        r2 = req(U.host, "/api/daten/kl2", None, U.A); pruefe(r2[0] >= 400 or not (isinstance(r2[1], dict) and r2[1].get("d")), "abgelehnter Klärungsfall nicht angelegt", r2)
        v = U.hol(U.host, U.A, "kl1")["v"]
        # Entscheidung in der Klärungsliste: Verlaufseintrag im Fall → auch im Verlauf des Servers (wer, wann, was); Anlage-Einträge des Imports nicht
        ver = [{"datum": "2026-12-06T10:00:00Z", "von": "Paula Projekt", "was": "angelegt beim Import"}, {"datum": "2026-12-06T11:00:00Z", "von": "Paula Projekt", "was": "Zusammengeführt mit „Test GmbH“", "aktion": "zusammen"}]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": v, "felder": {"status": "erledigt", "verlauf": ver}}]}, U.tok["paula"])
        pruefe(s == 200 and not x["fehler"], "Projektleiter entscheidet Klärungsfall", x)
        s, info = req(U.host, "/api/serverinfo", None, U.A)
        ein = [e for e in info.get("verlauf", []) if e.get("aktion") == "Klärungsfall"]
        pruefe(len(ein) == 1 and "Zusammengeführt mit „Test GmbH“" in ein[0]["ziel"] and "Name ähnlich" in ein[0]["ziel"] and ein[0]["wer"] == "Paula Projekt" and ein[0]["zeit"],
               "Entscheidung im Verlauf des Servers (wer, wann, was), Anlage-Eintrag nicht", info.get("verlauf"))
        v = U.hol(U.host, U.A, "kl1")["v"]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": v, "felder": {"verlauf": ver}}]}, U.tok["paula"])
        s, info = req(U.host, "/api/serverinfo", None, U.A)
        pruefe(len([e for e in info.get("verlauf", []) if e.get("aktion") == "Klärungsfall"]) == 1, "gleicher Verlauf erneut gesendet: kein zweiter Eintrag", info.get("verlauf"))
        # zweites Gerät, offline auf altem Stand: sein Verlauf ist kürzer bzw. anders gemischt – seine neue Entscheidung darf im Server-Verlauf nicht fehlen
        ver2 = [ver[0], {"datum": "2026-12-06T12:00:00Z", "von": "Paula Projekt", "was": "Später entscheiden (Fall bleibt offen)", "aktion": "spaeter"}]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": 1, "felder": {"verlauf": ver2}}]}, U.tok["paula"])
        s, info = req(U.host, "/api/serverinfo", None, U.A)
        kl = [e for e in info.get("verlauf", []) if e.get("aktion") == "Klärungsfall"]
        pruefe(len(kl) == 2 and any("Später entscheiden" in e["ziel"] for e in kl), "Entscheidung eines Geräts mit älterem Stand im Server-Verlauf (Vergleich der Einträge, nicht der Position)", kl)
        v = U.hol(U.host, U.A, "kl1")["v"]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": v, "felder": {}, "weg": True}]}, U.tok["tom"])
        pruefe(len(x["fehler"]) == 1 and x["fehler"][0]["code"] == 403, "Techniker darf Klärungsfall nicht löschen", x)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": v, "felder": {}, "weg": True}]}, U.tok["paula"])
        pruefe(s == 200 and not x["fehler"], "Projektleiter löscht Klärungsfall", x)
        # Importprotokoll
        prot = {"protokoll": [{"datum": "2026-12-06", "datei": "t.csv", "von": "Paula Projekt"}]}
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "importlog", "art": "einstellung", "basis": 0, "felder": prot}]}, U.tok["paula"])
        pruefe(s == 200 and not x["fehler"], "Projektleiter schreibt Importprotokoll", x)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "katalog", "art": "einstellung", "basis": 0, "felder": {"x": 1}}]}, U.tok["paula"])
        pruefe(len(x["fehler"]) == 1 and x["fehler"][0]["code"] == 403, "Projektleiter: andere Einstellung bleibt abgelehnt", x)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "importlog", "art": "einstellung", "basis": 0, "felder": prot}]}, U.tok["tom"])
        pruefe(len(x["fehler"]) == 1 and x["fehler"][0]["code"] == 403, "Techniker: Importprotokoll abgelehnt", x)
        v = U.hol(U.host, U.A, "importlog")["v"]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "importlog", "art": "einstellung", "basis": v, "felder": {}, "weg": True}]}, U.tok["paula"])
        pruefe(len(x["fehler"]) == 1 and x["fehler"][0]["code"] == 403, "Projektleiter darf das Importprotokoll nicht löschen", x)
        # Paket mit 200 Änderungen, eine ungültig: einzeln abgelehnt, Rest übernommen (heutiges Verhalten, kein Alles-oder-nichts am Server)
        paket = [{"id": "pn%d" % i, "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Paket %d" % i}} for i in range(199)]
        paket.insert(77, {"id": "pbad", "art": "gibtesnicht", "basis": 0, "felder": {}})
        s, x = req(U.host, "/api/sync", {"aenderungen": paket}, U.tok["paula"])
        pruefe(s == 200 and len(x["ergebnisse"]) == 199 and len(x["fehler"]) == 1 and x["fehler"][0]["id"] == "pbad" and x["fehler"][0]["code"] == 400,
               "Paket 200 Änderungen: nur die ungültige abgelehnt", (s, len(x.get("ergebnisse", [])), x.get("fehler")))
        pruefe(U.hol(U.host, U.A, "pn0")["d"]["text"] == "Paket 0" and U.hol(U.host, U.A, "pn198")["d"]["text"] == "Paket 198", "Rest des Pakets übernommen (kein Alles-oder-nichts am Server)")
    finally:
        U.ende()



@fall
def klaerung_nur_projektleiter_mit_voller_sicht():
    """Abschluss 1.6.0 (Punkt 3): Klärungsfälle (Import-Zeilen beliebiger Kunden, Entscheidungen über den ganzen Bestand) gehen beim Abgleich und über
    /api/daten nur an Rolle ≥ Projektleiter ohne Einschränkung der Sicht (V is None); Techniker und eingeschränkte Projektleiter erhalten keine."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "paula"))
        kf = {"status": "offen", "grund": "Name ähnlich", "art": "kunde", "schluessel": "k|1", "kandidaten": ["k1"], "import": {"kunde": {"name": "Fremd GmbH"}, "zeilen": [{"zeile": 2, "name": "Fremd GmbH"}]}}
        U.sync(U.host, U.A, {"id": "kl1", "art": "klaerung", "basis": 0, "felder": kf})
        hat = lambda tok: any(e["id"] == "kl1" for e in req(U.host, "/api/sync?seit=0", None, tok)[1]["eintraege"])
        pruefe(hat(U.A) and hat(U.tok["paula"]), "Administrator und Projektleiter ohne Einschränkung erhalten den Klärungsfall")
        pruefe(not hat(U.tok["tom"]), "Techniker erhält keinen Klärungsfall beim Abgleich")
        pruefe(U.hol(U.host, U.tok["tom"], "kl1").get("fehlt") is True, "Techniker: /api/daten/kl1 gilt als nicht vorhanden", U.hol(U.host, U.tok["tom"], "kl1"))
        req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"kunden": ["k1"]}}, U.A, "PUT")
        pruefe(not hat(U.tok["paula"]), "eingeschränkter Projektleiter (Kundenfreigabe) erhält keinen Klärungsfall")
        pruefe(U.hol(U.host, U.tok["paula"], "kl1").get("fehlt") is True, "eingeschränkter Projektleiter: /api/daten/kl1 nicht vorhanden")
        pruefe(any(e["id"] == "k1" for e in req(U.host, "/api/sync?seit=0", None, U.tok["paula"])[1]["eintraege"]), "eingeschränkter Projektleiter sieht seinen freigegebenen Kunden weiter")
    finally:
        U.ende()


@fall
def klaerung_schreiben_nur_mit_voller_sicht():
    """Abschluss 1.6.0 (Vorbedingung T11, I1): Klärungsfälle schreiben nur Rolle ≥ Projektleiter mit uneingeschränkter Sicht – wie das Lesen.
    Ein eingeschränkter Projektleiter (sein Gerät kennt den entschiedenen Fall nicht und legt beim Import denselben Schlüssel neu an) darf den
    entschiedenen Fall nicht zurücksetzen und bekommt keinen Fallinhalt zurück; ebenso Geräte mit Umfang „zugewiesen“ (Abfrage umfang=zugewiesen
    bzw. gekoppeltes Gerät mit diesem Umfang)."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "paula"))
        kf = {"status": "erledigt", "grund": "Name ähnlich", "art": "kunde", "schluessel": "k|1", "kandidaten": ["k1"], "entscheidung": {"aktion": "beide", "ziel": "kn1"},
              "realisiert": "kn1", "verlauf": [{"was": "angelegt"}, {"was": "Beide behalten", "aktion": "beide"}], "import": {"kunde": {"name": "Fremd GmbH"}}}
        U.sync(U.host, U.A, {"id": "kl1", "art": "klaerung", "basis": 0, "felder": kf})
        req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"kunden": ["k1"]}}, U.A, "PUT")
        neu = {"status": "offen", "entscheidung": None, "kandidaten": ["k1"], "verlauf": [{"was": "angelegt beim Import"}], "schluessel": "k|1", "art": "kunde",
               "grund": "Name ähnlich", "import": {"kunde": {"name": "Fremd GmbH"}}}
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": 0, "felder": neu}]}, U.tok["paula"])
        pruefe(s == 200 and not x.get("ergebnisse") and len(x.get("fehler") or []) == 1 and x["fehler"][0]["code"] == 403,
               "eingeschränkter Projektleiter: Schreiben eines Klärungsfalls mit 403 abgelehnt", x)
        roh = json.dumps(x, ensure_ascii=False)
        pruefe(not any(w in roh for w in ("Fremd GmbH", "erledigt", "kn1", "Beide behalten", "Name ähnlich")), "Antwort enthält keinen Fallinhalt", roh[:300])
        d = U.hol(U.host, U.A, "kl1")["d"]
        pruefe(d.get("status") == "erledigt" and d.get("realisiert") == "kn1" and (d.get("entscheidung") or {}).get("aktion") == "beide" and len(d.get("verlauf") or []) == 2,
               "entschiedener Fall am Server unverändert", d)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl9", "art": "klaerung", "basis": 0, "felder": neu}]}, U.tok["paula"])
        pruefe(len(x.get("fehler") or []) == 1 and x["fehler"][0]["code"] == 403, "eingeschränkter Projektleiter: neuer Klärungsfall abgelehnt", x)
        pruefe(U.hol(U.host, U.A, "kl9").get("fehlt") is True, "abgelehnter neuer Fall nicht angelegt", U.hol(U.host, U.A, "kl9"))
        v = U.hol(U.host, U.A, "kl1")["v"]
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl1", "art": "klaerung", "basis": v, "felder": {}, "weg": True}]}, U.tok["paula"])
        pruefe(len(x.get("fehler") or []) == 1 and x["fehler"][0]["code"] == 403 and U.hol(U.host, U.A, "kl1")["weg"] is False, "eingeschränkter Projektleiter: Löschen abgelehnt", x)
        # Projektleiter ohne Einschränkung, aber Gerät mit Umfang „zugewiesen“
        req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {}}, U.A, "PUT")
        s, x = req(U.host, "/api/sync?umfang=zugewiesen", {"aenderungen": [{"id": "kl9", "art": "klaerung", "basis": 0, "felder": neu}]}, U.tok["paula"])
        pruefe(len(x.get("fehler") or []) == 1 and x["fehler"][0]["code"] == 403 and U.hol(U.host, U.A, "kl9").get("fehlt") is True,
               "Umfang „zugewiesen“: Klärungsfall abgelehnt", x)
        s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "kl9", "art": "klaerung", "basis": 0, "felder": neu}]}, U.tok["paula"])
        pruefe(s == 200 and not x["fehler"] and U.hol(U.host, U.A, "kl9")["d"].get("status") == "offen", "Projektleiter mit voller Sicht schreibt den Klärungsfall", x)
        # gekoppeltes Gerät mit Umfang „zugewiesen“: lehnt schon am Gerät ab; mit vollem Umfang kommt der Fall beim Server an
        T = U.koppeln("G1", "paula"); U.jetzt("G1", T)
        s, x = req(U.url("G1"), "/api/geraet/umfang", {"umfang": "zugewiesen"}, T)
        pruefe(s == 200 and U.meta("G1", "hub_umfang") == "zugewiesen", "Gerät auf Umfang „zugewiesen“", (s, x))
        s, x = req(U.url("G1"), "/api/sync", {"aenderungen": [{"id": "klg1", "art": "klaerung", "basis": 0, "felder": dict(neu, schluessel="k|g1")}]}, T)
        pruefe(len(x.get("fehler") or []) == 1 and x["fehler"][0]["code"] == 403 and "Fremd GmbH" not in json.dumps(x, ensure_ascii=False),
               "Gerät mit Umfang „zugewiesen“ lehnt Klärungsfall ab (ohne Inhalt)", x)
        s, x = req(U.url("G1"), "/api/geraet/umfang", {"umfang": ""}, T)
        U.sync(U.url("G1"), T, {"id": "klg2", "art": "klaerung", "basis": 0, "felder": dict(neu, schluessel="k|g2")}); U.jetzt("G1", T)
        pruefe(U.hol(U.host, U.A, "klg2")["d"].get("schluessel") == "k|g2", "Gerät mit vollem Umfang: Klärungsfall beim Server angekommen", U.hol(U.host, U.A, "klg2"))
    finally:
        U.ende()


@fall
def klaerung_gemischtes_paket():
    """Fix-Runde T11 (Review): ein Paket, in dem zuerst eine Änderung abgelehnt wird und danach ein Klärungsfall folgt – die Einschränkung des Umfangs
    gilt für das ganze Paket (nicht nur bis zur ersten Ablehnung), und ein gekoppeltes Gerät bekommt keinen Serverfehler (500), der das ganze Paket
    zurückrollt; die übrigen Änderungen des Pakets werden übernommen."""
    import hashlib, secrets
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom", "paula"))
        neu = {"status": "offen", "entscheidung": None, "kandidaten": ["k1"], "verlauf": [{"was": "angelegt beim Import"}], "schluessel": "k|9", "art": "kunde",
               "grund": "Name ähnlich", "import": {"kunde": {"name": "Testfirma"}}}
        abgelehnt = {"id": "katalog", "art": "einstellung", "basis": 0, "felder": {"x": 1}}          # Projektleiter: 403
        # Browser mit Umfang „zugewiesen“: Klärungsfall nach einer abgelehnten Änderung bleibt abgelehnt
        s, x = req(U.host, "/api/sync?umfang=zugewiesen", {"aenderungen": [abgelehnt, {"id": "kla", "art": "klaerung", "basis": 0, "felder": neu}]}, U.tok["paula"])
        pruefe(s == 200 and sorted((f["id"], f["code"]) for f in x.get("fehler") or []) == [("katalog", 403), ("kla", 403)] and U.hol(U.host, U.A, "kla").get("fehlt") is True,
               "Umfang „zugewiesen“: Klärungsfall auch nach einer abgelehnten Änderung abgelehnt", (s, x))
        # gekoppeltes Gerät (Konto paula, volle Sicht; Gerät mit bekanntem Daten-Kennwort direkt angelegt)
        tok = secrets.token_urlsafe(32)
        c = U.hostdb()
        c.execute("INSERT INTO hubgeraete(id,name,benutzer,th,th2,angelegt) VALUES(?,?,?,?,?,?)", ("gtest", "Testgerät", U.id["paula"], hashlib.sha256(b"status-x").hexdigest(),
                  hashlib.sha256(tok.encode()).hexdigest(), "2026-12-09T10:00:00")); c.commit(); c.close()
        s, x = req(U.host, "/api/sync", {"aenderungen": [abgelehnt, {"id": "klb", "art": "klaerung", "basis": 0, "felder": dict(neu, schluessel="k|b")},
                                                         {"id": "kunde_b", "art": "kunde", "basis": 0, "felder": {"name": "Beifang"}}]}, tok, art="Geraet")
        pruefe(s == 200 and [(f["id"], f["code"]) for f in x.get("fehler") or []] == [("katalog", 403)], "Gerät: nach abgelehnter Änderung kein Serverfehler, nur diese abgelehnt", (s, str(x)[:300]))
        pruefe(U.hol(U.host, U.A, "klb").get("d", {}).get("schluessel") == "k|b" and U.hol(U.host, U.A, "kunde_b").get("d", {}).get("name") == "Beifang",
               "Gerät mit vollem Umfang: Klärungsfall und übrige Änderungen des Pakets übernommen")
        s, x = req(U.host, "/api/sync?umfang=zugewiesen", {"aenderungen": [abgelehnt, {"id": "klc", "art": "klaerung", "basis": 0, "felder": dict(neu, schluessel="k|c")},
                                                                           {"id": "kunde_c", "art": "kunde", "basis": 0, "felder": {"name": "Beifang C"}}]}, tok, art="Geraet")
        pruefe(s == 200 and sorted((f["id"], f["code"]) for f in x.get("fehler") or []) == [("katalog", 403), ("klc", 403)] and U.hol(U.host, U.A, "klc").get("fehlt") is True
               and U.hol(U.host, U.A, "kunde_c").get("d", {}).get("name") == "Beifang C", "Gerät mit Umfang „zugewiesen“: Klärungsfall abgelehnt, übrige Änderung übernommen", (s, str(x)[:300]))
    finally:
        U.ende()

@fall
def geraet_nimmt_nur_die_eigene_oberflaeche():
    """Gerät: /api und /geraet antworten einer Webseite nur, wenn sie die Oberfläche dieses Geräts ist (Origin, Sec-Fetch-Site). Programme ohne diese
    Angaben (Abgleich mit der App, Installation) sind nicht betroffen."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); U.start_geraet("G1"); G = U.url("G1"); eigen = G
        frage = {"adresse": U.host, "code": "ABCDEFGH"}
        for kopf in ({"Origin": "https://fremd.example"}, {"Origin": "null"}, {"Origin": "http://localhost:1"}, {"Sec-Fetch-Site": "cross-site"},
                     {"Sec-Fetch-Site": "same-site"}, {"Origin": eigen, "Sec-Fetch-Site": "cross-site"}):
            s, x = req(G, "/geraet/koppeln", frage, kopf=kopf)
            pruefe(s == 403 and "Oberfläche" in x.get("fehler", ""), "fremde Seite koppelt nicht %r" % kopf, (s, x))
            s, x = req(G, "/api/anmelden", {"login": "tom", "passwort": "x"}, kopf=kopf)
            pruefe(s == 403 and "Oberfläche" in x.get("fehler", ""), "fremde Seite erreicht /api nicht %r" % kopf, (s, x))
        s, x = req(G, "/geraet/status", kopf={"Sec-Fetch-Site": "cross-site"})
        pruefe(s == 403, "fremde Seite liest den Status nicht", (s, x))
        s, x = req(G, "/", kopf={"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate"})
        pruefe(s == 200, "Verweis von einer anderen Seite öffnet die Oberfläche weiter", s)
        for kopf in ({}, {"Origin": eigen}, {"Origin": eigen, "Sec-Fetch-Site": "same-origin"}, {"Sec-Fetch-Site": "none"}):
            s, x = req(G, "/geraet/status", kopf=kopf)
            pruefe(s == 200 and x.get("geraet") is True, "eigene Oberfläche und Programme lesen den Status %r" % kopf, (s, x))
            s, x = req(G, "/geraet/koppeln", frage, kopf=kopf)
            pruefe(s != 403 or "Oberfläche" not in x.get("fehler", ""), "eigene Oberfläche und Programme dürfen koppeln %r" % kopf, (s, x))
        # der Server selbst ist für Browser anderer Rechner da: dort gilt die Regel nicht
        s, x = req(U.host, "/api/status", kopf={"Origin": "https://fremd.example", "Sec-Fetch-Site": "cross-site"})
        pruefe(s == 200, "am Server unverändert", (s, x))
    finally:
        U.ende()


@fall
def leeren_erst_nach_gueltigem_code():
    """„Gerät leeren und neu koppeln“: Geleert wird erst, wenn der Server den Code angenommen hat – ein Tippfehler kostet keine ungesendete Arbeit."""
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",)); T = U.koppeln("G1", "tom"); U.jetzt("G1", T); G = U.url("G1")
        U.sync(G, T, {"id": "nurhier", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "noch nicht gesendet"}})
        k0 = U.meta("G1", "kennung")       # beim Leeren bekommt das Gerät eine neue Kennung
        s, x = req(G, "/geraet/koppeln", {"adresse": U.host, "code": "ABCDEFGH", "leeren": True})
        pruefe(s in (403, 422), "falscher Code wird abgelehnt", (s, x))
        s, x = req(G, "/api/daten/nurhier", None, T)
        pruefe(s == 200 and x.get("d", {}).get("text") == "noch nicht gesendet" and U.meta("G1", "hub_gebunden") and U.meta("G1", "kennung") == k0, "nach abgelehntem Code ist nichts geleert", (s, x))
        s, x = req(G, "/geraet/koppeln", {"adresse": "http://127.0.0.1:1", "code": "ABCDEFGH", "leeren": True})
        pruefe(s == 502 and req(G, "/api/daten/nurhier", None, T)[0] == 200, "Server nicht erreichbar: nichts geleert", (s, x))
        s, x = req(G, "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom"), "leeren": True})
        pruefe(s == 200, "mit gültigem Code gekoppelt", (s, x))
        pruefe(U.meta("G1", "kennung") != k0 and req(G, "/api/daten/nurhier", None, T)[0] == 401, "danach ist das Gerät geleert (neue Kennung, alte Sitzung ungültig)", U.meta("G1", "kennung"))
    finally:
        U.ende()


# ====================================================================== Ablauf
if __name__ == "__main__":
    wahl = set(sys.argv[1:])
    fehler = []
    for f in FAELLE:
        if wahl and f.__name__ not in wahl:
            continue
        t0 = time.time()
        try:
            f()
            print("  ok   %-45s %.1f s" % (f.__name__, time.time() - t0), flush=True)
        except Exception as e:
            fehler.append(f.__name__)
            print("  FEHL %-45s %s" % (f.__name__, e), flush=True)
            traceback.print_exc(limit=3)
    if fehler:
        print("Sicherheitstests: %d Prüfungen bestanden, fehlgeschlagen: %s" % (ok, ", ".join(fehler)))
        sys.exit(1)
    print("Sicherheitstests bestanden: %d Prüfungen" % ok)
