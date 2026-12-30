"""Abgleich der Android-App im Hintergrund (30.12.2026): nur solange die App geöffnet und jemand angemeldet ist, ohne gespeicherten Schlüssel.
tests/app_hilfe.py spielt die Aufrufe der App nach. Aufruf: python tests/hintergrund_test.py [Name eines Falls …]"""
import os, subprocess, sys, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import AppGeraet, Umgebung, PW, req, frei

faelle, fehler, n = [], [], 0


def fall(f):
    faelle.append(f); return f


def pruefe(b, t, x=""):
    global n
    n += 1; print(("  ok     " if b else "  FEHLER ") + t + ("" if b else "  → %r" % (x,)))
    if not b: fehler.append(t)


class Handy(AppGeraet):
    def __init__(self, U, name="H1", login="tom"):
        self.U, self.name, self.login, self.o = U, name, login, os.path.join(U.tmp, "hg_" + name)
        os.makedirs(self.o); U.ger[name] = {"port": frei(), "daten": os.path.join(U.tmp, "g_" + name)}
        self.start()
        s, x = self.req("/geraet/koppeln", {"adresse": U.host, "code": U.code(login), "name": "Handy " + name}); assert s == 200, x
        self.anmelden(); self.req("/api/geraet/jetzt", {}, self.tok)
        self.still()

    def start(self, takt="0.5"):
        U, g, wert = self.U, self.U.ger[self.name], os.path.join(self.U.tmp, "lk_" + self.name)
        if os.path.exists(wert): os.remove(wert)
        U.procs[self.name] = subprocess.Popen([sys.executable, "app_hilfe.py", str(g["port"]), g["daten"], wert], cwd=U.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                              env=dict(os.environ, SB_HG_TEST=self.o, SB_HG_TAKT=takt))
        U._warte(U.url(self.name))
        for _ in range(100):
            if os.path.exists(wert) and open(wert).read(): break
            time.sleep(0.1)
        self.lk = open(wert).read()

    def still(self):
        """Neu starten ohne eigenen Takt: Android hält die App an, nur die Hintergrundaufgabe weckt sie"""
        self.U.stopp(self.name, hart=True); self.start("3600"); self.anmelden()

    def anmelden(self, *pw):
        s, x = self.passwort(*pw); assert s == 200, x; self.tok = x["token"]

    def setz(self, *namen):
        for x in ("langsam", "tot", "stopp", "stopp_mitten"):
            p = os.path.join(self.o, x)
            if x in namen: open(p, "w").close()
            elif os.path.exists(p): os.remove(p)

    def tu(self, was, warten=True):
        p = os.path.join(self.o, "ergebnis")
        if os.path.exists(p): os.remove(p)
        open(os.path.join(self.o, was), "w").close()
        for _ in range(600 if warten else 0):
            if os.path.exists(p): return open(p).read()
            time.sleep(0.05)

    def lauf(self):
        return self.tu("lauf")

    def an(self, an=True):
        return self.req("/api/geraet/hintergrund", {"an": an}, self.tok)

    def gilt(self):
        return self.req("/api/daten/n1", None, self.tok)[0] == 200

    def hat(self, rid):
        c = self.U.db(self.name); r = c.execute("SELECT 1 FROM g_daten WHERE id=?", (rid,)).fetchone(); c.close(); return bool(r)


def notiz(U, rid):
    U.sync(U.host, U.A, {"id": rid, "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Notiz " + rid}})


def am_server(U, rid):
    c = U.hostdb(); r = c.execute("SELECT v FROM daten WHERE id=?", (rid,)).fetchone(); c.close(); return r[0] if r else None


def umgebung():
    U = Umgebung(); U.start_host(); U.einrichten(("tom",)); return U


def schreiben(H, rid):
    s, x = H.req("/api/sync", {"aenderungen": [{"id": rid, "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vom Handy"}}]}, H.tok); assert s == 200, x


@fall
def angemeldet_im_hintergrund():
    U = umgebung()
    try:
        H = Handy(U); st = H.stand()["hintergrund"]; pruefe(st["moeglich"] and st["an"], "ohne Einrichtung eingeschaltet", st)
        U.stopp("host"); schreiben(H, "h1"); pruefe(H.lauf() == "netz", "Server nicht erreichbar"); st = H.stand()["hintergrund"]
        pruefe(st["grund"] == "netz" and st["zeit"], "Grund steht im Status", st)
        U.start_host(); notiz(U, "s1")
        pruefe(H.lauf() == "ok" and H.hat("s1"), "Neues vom Server ist auf dem Handy", H.stand()["hintergrund"]); pruefe(am_server(U, "h1"), "Liegengebliebenes ist am Server")
        st = H.stand()["hintergrund"]; pruefe(st["gut"] and not st["grund"], "Zeit des Laufs steht im Status", st); pruefe(H.gilt(), "Anmeldung bleibt bestehen")
        pruefe(H.lauf() == "aktuell", "gerade erst abgeglichen: nicht noch einmal")
        pruefe(H.req("/api/geraet/hintergrund", {"an": False})[0] == 401, "Umschalten nur angemeldet")
        s, x = H.an(False); notiz(U, "s2"); pruefe(s == 200 and not x["hintergrund"]["an"] and H.lauf() == "aus" and not H.hat("s2"), "ausgeschaltet: kein Lauf", x)
        s, x = H.an(); pruefe(s == 200 and x["hintergrund"]["an"], "wieder eingeschaltet", x)
    finally: U.ende()


@fall
def geschlossen_oder_abgemeldet():
    U = umgebung()
    try:
        H = Handy(U); schreiben(H, "h1"); U.stopp("H1", True); H.start("3600"); notiz(U, "s1")
        pruefe(H.lauf() == "zu" and not H.hat("s1") and not am_server(U, "h1"), "von Android beendet: ohne Anmeldung keine Daten")
        c = U.db("H1"); sp = [r[1] for r in c.execute("PRAGMA table_info(tresor)")]; c.close(); pruefe("hg" not in sp, "kein Schlüssel für den Hintergrund abgelegt", sp)
        H.anmelden(); H.req("/api/geraet/jetzt", {}, H.tok); H.abmelden(); notiz(U, "s2"); pruefe(H.lauf() == "zu" and not H.hat("s2"), "abgemeldet: keine Daten")
        # App geschlossen
        U.stopp("H1", True); H.start(); H.anmelden(); H.tu("zu"); v = U.meta("H1", "hub_kontakt")
        pruefe(not H.stand()["offen_daten"] and not H.gilt(), "geschlossen: verschlossen und abgemeldet")
        notiz(U, "s3"); time.sleep(3); pruefe(H.lauf() == "aus" and U.meta("H1", "hub_kontakt") == v and not H.hat("s3"), "geschlossen: kein Abgleich, auch nicht im gewöhnlichen Takt")
        s = H.passwort()[0]; pruefe(s != 200 and not H.stand()["offen_daten"], "Anmeldung, die erst nach dem Schließen fertig wird, öffnet nichts", s)
        H.tu("auf"); H.anmelden(); H.req("/api/geraet/jetzt", {}, H.tok); pruefe(H.hat("s3"), "wieder geöffnet: alles wie gewohnt")
    finally: U.ende()


@fall
def automatisches_abmelden_gilt():
    U = umgebung()
    try:
        H = Handy(U); w = lambda sek: H.req("/api/geraet/abmelden_in", {"sek": sek}, H.tok)[0]
        pruefe(w(60) == 200, "Zeit bis zum Abmelden gemeldet"); notiz(U, "s1"); pruefe(H.lauf() == "ok" and H.gilt(), "vor Ablauf: läuft")
        w(0.5); time.sleep(0.8); w(0); pruefe(H.lauf() in ("ok", "aktuell") and H.gilt(), "wieder in der App: gilt nicht mehr")
        w(0.5); time.sleep(0.8); notiz(U, "s2"); pruefe(H.lauf() == "zu" and not H.hat("s2") and not H.gilt() and not H.stand()["offen_daten"], "Zeit um: abgemeldet, keine Daten")
        H.anmelden(); w(0.5); time.sleep(0.8); H.abmelden(); H.anmelden(); H.lauf(); pruefe(H.gilt(), "neu angemeldet: die alte Zeit gilt nicht mehr")
        w(0.5); time.sleep(0.8); H.an(False); pruefe(H.lauf() == "aus", "ausgeschaltet"); pruefe(not H.stand()["offen_daten"], "Zeit um: auch ausgeschaltet abgemeldet")
        U.stopp("H1", True); H.start(); H.anmelden(); w(0.5); time.sleep(3); pruefe(not H.stand()["offen_daten"] and not H.gilt(), "Zeit um: gilt auch im gewöhnlichen Takt")
    finally: U.ende()


@fall
def abbruch_verliert_nichts():
    U = umgebung()
    try:
        H = Handy(U); U.stopp("host"); schreiben(H, "h1"); schreiben(H, "h2"); U.start_host()
        H.setz("stopp"); pruefe(H.lauf() == "zeit" and H.stand()["offen"] == 2, "Zeichen von Android: Lauf endet, Änderungen bleiben vorgemerkt", H.stand()["offen"])
        H.setz("tot"); H.tu("lauf", False); U.procs["H1"].wait(timeout=30); pruefe(am_server(U, "h1"), "Prozess stirbt, nachdem der Server angenommen hat")
        H.setz(); H.start("3600"); H.anmelden(); pruefe(H.lauf() in ("ok", "aktuell") and H.stand()["offen"] == 0, "nächster Lauf räumt auf")
        c = U.hostdb(); k = c.execute("SELECT COUNT(*) FROM konflikte").fetchone()[0]; d = c.execute("SELECT COUNT(*) FROM daten WHERE id IN ('h1','h2') AND weg=0").fetchone()[0]; c.close()
        pruefe(k == 0 and d == 2, "genau einmal am Server, kein Konflikt", (k, d))
        schreiben(H, "h3"); H.setz("langsam"); H.tu("lauf", False); time.sleep(1); H.setz(); s, x = H.req("/api/geraet/jetzt", {}, H.tok)
        pruefe(s == 200 and not x["fehler"] and am_server(U, "h3"), "App während des Laufs geöffnet: ein Abgleich nach dem anderen", x)
    finally: U.ende()


@fall
def vollabgleich_wird_nachgeholt():
    U = umgebung()
    try:
        H = Handy(U); notiz(U, "s1"); notiz(U, "s2"); H.req("/api/geraet/jetzt", {}, H.tok); assert H.hat("s1")
        c = U.hostdb(); c.execute("DELETE FROM daten WHERE id='s1'"); c.commit(); c.close()      # für dieses Konto nicht mehr freigegeben
        U.setmeta("H1", "hub_sicht", "frueher"); schreiben(H, "h1"); H.setz("stopp_mitten"); e = H.lauf()
        pruefe(e == "zeit" and U.meta("H1", "hub_sicht") != "frueher" and H.hat("s1"), "abgebrochen, bevor aufgeräumt war", (e, U.meta("H1", "hub_sicht")))
        H.setz(); schreiben(H, "h2"); H.lauf(); pruefe(not H.hat("s1") and H.hat("s2"), "nächster Lauf holt alles neu und räumt auf")
    finally: U.ende()


@fall
def sperren_wirken():
    U = umgebung()
    try:
        H = Handy(U); H.abmelden(); req(U.host, "/api/kopplung/geraete/" + U.meta("H1", "hub_id"), {"gesperrt": True}, U.A, "PUT")
        H.lauf(); s = H.passwort()[0]; pruefe(s != 200, "am Server gesperrt: wirkt auch ohne Anmeldung", s)
        L = U.koppeln("G1", "tom"); pruefe(req(U.url("G1"), "/api/geraet/hintergrund", {"an": True}, L)[0] == 409, "Laptop: nicht vorgesehen")
    finally: U.ende()


if __name__ == "__main__":
    for f in faelle:
        if len(sys.argv) > 1 and f.__name__ not in sys.argv[1:]: continue
        print(f.__name__)
        try: f()
        except Exception: traceback.print_exc(); fehler.append(f.__name__)
    print("%d Prüfungen, %d Fehler" % (n, len(fehler))); sys.exit(1 if fehler else 0)
