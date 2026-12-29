"""Updates einspielen (28.12.2026): Zeitfenster, Wunsch des Administrators, Aufgabe mit Rechten (installation/einspielen.py), ZIP-Ordner (lib/zipupdate.py).
Ohne Netz. Aufruf: python tests/einspielen_test.py"""
import datetime, io, json, os, stat, sys, tempfile, zipfile
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(W, "lib"), os.path.join(W, "installation")]
import aktualisierung as U
import zipupdate as Z

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def scheitert(f, t):
    try:
        f()
    except U.UpdateFehler as e:
        return pruefe(True, t + " → " + str(e))
    pruefe(False, t)


def um(h, m=0, tag=28):
    return datetime.datetime(2026, 12, tag, h, m)


print("Wunsch und Zeitfenster")
A = dict(U.STANDARD); J = "0123456789abcdef"
pruefe(U.wunsch_pruefen(A) == A, "Vorgabe gültig: automatisch, 02:00–04:00")
for x in (None, [], {}, {"modus": "AUTO"}, {"modus": ["auto"]}, {"modus": 1}):
    pruefe(U.wunsch_pruefen(x)["modus"] == "melden", "unklare Angabe spielt nichts ein: %r" % (x,))
w = U.wunsch_pruefen({"modus": "auto", "von": "25:00", "bis": 4, "jetzt": "../../x", "version": "1.0.0", "url": "http://x"})
pruefe(w == A, "kaputte und fremde Angaben verworfen", w)
for z, soll in ((um(1, 59), None), (um(2), "nacht"), (um(3, 59), "nacht"), (um(4), None)):
    pruefe(U.faellig(A, {}, z) == soll, "%s Uhr: %s" % (z.strftime("%H:%M"), soll))
N = dict(A, von="23:00", bis="01:00")
pruefe([U.faellig(N, {}, um(h)) for h in (22, 23, 0, 1)] == [None, "nacht", "nacht", None], "Zeitfenster über Mitternacht")
pruefe(U.faellig(A, {"gesucht": "2026-12-28"}, um(3)) is None and U.faellig(A, {"gesucht": "2026-12-28"}, um(3, tag=29)) == "nacht", "einmal je Nacht")
M = dict(A, modus="melden")
pruefe(U.faellig(M, {}, um(3)) is None, "nur melden: nachts nichts")
pruefe(U.faellig(dict(M, jetzt=J), {}, um(12)) == "jetzt" and U.faellig(dict(M, jetzt=J), {"wunsch": J}, um(12)) is None, "Knopfdruck gilt sofort und nur einmal")

print("Durchlauf")
angebot, gelaufen = {"v": "2.0.0"}, []


def suchen():
    if isinstance(angebot["v"], Exception):
        raise angebot["v"]
    return {"version": angebot["v"]}


echt, U.suchen = U.suchen, suchen


def lauf(w, st, z, tut=lambda info, beginnt: beginnt(), inst="1.0.0"):
    log = []
    r = U.durchlauf(w, st, z, inst, lambda i, b: (gelaufen.append(i["version"]), tut(i, b)), lambda s: log.append(dict(s)))
    return r, log


def kaputt(i, b):
    b(); raise U.UpdateFehler("startet nicht")


def abbruch(i, b):
    raise U.UpdateFehler("Netz weg")


r, log = lauf(A, {}, um(3)); pruefe(r["ergebnis"] == "ok" and not r["gescheitert"] and log[0]["ergebnis"] == "laeuft" and log[1]["gescheitert"] == "2.0.0", "eingespielt; vorher als offen vermerkt", log)
r, _ = lauf(A, {}, um(3), kaputt); pruefe(r["ergebnis"] == "fehler" and r["text"] == "startet nicht" and r["gescheitert"] == "2.0.0", "Fehler mit Grund vermerkt", r)
gelaufen.clear(); r2, _ = lauf(A, r, um(3, tag=29)); pruefe(not gelaufen and r2["ergebnis"] == "fehler" and r2["zeit"] == r["zeit"], "gescheiterte Version nachts nicht noch einmal", r2)
r3, _ = lauf(dict(A, jetzt=J), r2, um(12, tag=29)); pruefe(gelaufen == ["2.0.0"] and r3["ergebnis"] == "ok", "auf Knopfdruck schon")
angebot["v"] = "2.0.1"; gelaufen.clear(); lauf(A, r2, um(3, tag=30)); pruefe(gelaufen == ["2.0.1"], "die nächste Version kommt wieder von selbst")
r, _ = lauf(A, {}, um(3), abbruch); gelaufen.clear(); lauf(A, r, um(3, tag=29)); pruefe(gelaufen == ["2.0.1"], "abgebrochener Download: nächste Nacht erneut")
r, _ = lauf(A, {}, um(3), lambda i, b: (_ for _ in ()).throw(PermissionError("voll"))); pruefe(r["ergebnis"] == "fehler", "Dateifehler vermerkt statt Absturz", r)
for v in ("1.0.0", "0.9.0"):
    angebot["v"] = v; gelaufen.clear(); r, _ = lauf(dict(A, jetzt=J), {}, um(12)); pruefe(not gelaufen and r["ergebnis"] == "aktuell", "Version %s nicht eingespielt" % v)
angebot["v"] = U.KeineFreigabe("x"); r, _ = lauf(A, {}, um(3)); pruefe(r["ergebnis"] == "aktuell", "nichts freigegeben: kein Fehler")
U.suchen = echt

if os.name != "nt":
    print("Aufgabe mit Rechten (Linux)")
    import einspielen as E
    with tempfile.TemporaryDirectory() as t:
        o, a = os.path.join(t, "daten"), os.path.join(t, "ablage"); os.mkdir(o); os.mkdir(a)
        wunsch, prog = os.path.join(o, "update-wunsch.json"), os.path.join(t, "prog")
        E.version = lambda: "1.0.0"
        spur = os.path.join(t, "spur")
        rueckgabe = {"n": 0}

        def biete(v="2.0.0"):
            inhalt = ("#!/bin/sh\necho \"$1\" > '%s'\nexit %d\n" % (spur, rueckgabe["n"])).encode()
            import hashlib
            U.suchen = lambda: {"version": v, "dateien": {"run": {"groesse": len(inhalt), "sha256": hashlib.sha256(inhalt).hexdigest()}}}
            U.oeffnen = lambda url: io.BytesIO(inhalt)
        st = lambda: json.load(open(os.path.join(a, "stand.json")))     # a: aktuelle Ablage
        biete(); E.main(o, a, um(3)); pruefe(not os.path.exists(spur) and os.listdir(a) == [], "ohne Wunschdatei geschieht nichts")
        json.dump(A, open(wunsch, "w")); E.main(o, a, um(12)); pruefe(not os.path.exists(spur), "außerhalb des Zeitfensters nichts")
        E.main(o, a, um(3)); pruefe(open(spur).read() == "--ja\n" and st()["ergebnis"] == "ok" and os.listdir(a) == ["stand.json"], "eingespielt, Ablage aufgeräumt", os.listdir(a))
        pruefe(stat.S_IMODE(os.stat(os.path.join(a, "stand.json")).st_mode) == 0o644, "Ergebnis für den Dienst lesbar")
        os.remove(spur); rueckgabe["n"] = 1; biete("2.0.1"); E.main(o, a, um(3, tag=29)); pruefe(st()["ergebnis"] == "fehler" and st()["gescheitert"] == "2.0.1", "Fehler der Installation vermerkt", st())
        os.remove(wunsch); geheim = os.path.join(t, "geheim"); json.dump(A, open(geheim, "w")); os.symlink(geheim, wunsch); pruefe(E.lesen(wunsch) == {}, "Verweis wird nicht gelesen")
        os.remove(wunsch); os.mkfifo(wunsch); pruefe(E.lesen(wunsch) == {}, "Pipe hält die Aufgabe nicht auf")
        os.remove(wunsch); open(wunsch, "w").write('{"modus": "auto", "x": "' + "x" * 9000 + '"}'); pruefe(E.lesen(wunsch) == {}, "zu große Datei verworfen")
        for x in ("", "[1]", "[" * 5000, "\xff"):
            open(wunsch, "w", encoding="latin-1").write(x); pruefe(E.lesen(wunsch) == {}, "unlesbar: %r" % x[:5])

        print("Aufgabe mit Rechten (Windows, Setup nachgestellt)")
        a = os.path.join(t, "ablage2"); os.mkdir(a); json.dump(A, open(wunsch, "w")); biete("2.0.0")
        gestartet, laeuft = [], [True]
        E.WINDOWS, E.msi_laeuft = True, lambda pid: laeuft[0] and pid == 77
        E.msi_starten = lambda p, log: gestartet.append(open(p, "rb").read()) or 77
        run = U.suchen()["dateien"]["run"]; U.suchen = lambda: {"version": "2.0.0", "dateien": {"msi": run}}
        E.main(o, a, um(3)); pruefe(len(gestartet) == 1 and st()["ergebnis"] == "laeuft" and st()["pid"] == 77, "Setup gestartet, Ergebnis offen", st())
        E.main(o, a, um(3, 5)); pruefe(len(gestartet) == 1 and st()["ergebnis"] == "laeuft", "solange es läuft, geschieht nichts")
        E.version = lambda: "2.0.0"; E.main(o, a, um(3, 6)); pruefe(st()["ergebnis"] == "laeuft", "neue Dateien allein sind noch kein Erfolg", st()); E.version = lambda: "1.0.0"
        laeuft[0] = False; E.main(o, a, um(3, 10)); pruefe(st()["ergebnis"] == "fehler" and "msi.log" in st()["text"] and os.listdir(a) == ["stand.json"], "alte Version noch da: gescheitert", st())
        E.main(o, a, um(3, tag=29)); pruefe(len(gestartet) == 1, "nächste Nacht nicht erneut")
        json.dump(dict(A, jetzt=J), open(wunsch, "w")); E.main(o, a, um(12, tag=29)); E.version = lambda: "2.0.0"; E.main(o, a, um(12, 5, tag=29))
        pruefe(len(gestartet) == 2 and st()["ergebnis"] == "ok" and not st()["gescheitert"], "auf Knopfdruck erneut, neue Version läuft", st())
        os.symlink(o, os.path.join(t, "um")); pruefe(E.main(os.path.join(t, "um"), a, um(3, tag=30)) == 1, "umgeleiteter Datenordner: abgelehnt")
        E.WINDOWS = False
    U.suchen = echt

print("ZIP")


def archiv(p, eintraege):
    with zipfile.ZipFile(p, "w") as z:
        for n, b, modus in eintraege:
            i = zipfile.ZipInfo(n); i.create_system = 3; i.external_attr = modus << 16; z.writestr(i, b)


GUT = [("BMA-Servicebuch/server.py", 'VERSION = "2.0.0"\n', 0o100644), ("BMA-Servicebuch/start.sh", "x", 0o100755), ("BMA-Servicebuch/lib/", "", 0o40755), ("BMA-Servicebuch/lib/a.py", "a", 0o100644)]
with tempfile.TemporaryDirectory() as t:
    p = os.path.join(t, "a.zip"); n = [0]

    def aus(extra=(), v="2.0.0", basis=GUT):
        n[0] += 1; z = os.path.join(t, "z%d" % n[0]); os.mkdir(z); archiv(p, list(basis) + list(extra)); Z.entpacken(p, z, v); return z
    z = aus(); pruefe(open(os.path.join(z, "lib", "a.py")).read() == "a" and (os.name == "nt" or os.access(os.path.join(z, "start.sh"), os.X_OK)), "entpackt, start.sh bleibt ausführbar")
    for name in ("../x", "BMA-Servicebuch/../../x", "/etc/x", "BMA-Servicebuch//etc/x", "BMA-Servicebuch/a\\..\\x", "BMA-Servicebuch/C:x", "anders/x", "BMA-Servicebuch/./x"):
        scheitert(lambda: aus([(name, "x", 0o100644)]), "Dateiname " + name)
    pruefe(not os.path.exists(os.path.join(t, "x")), "nichts außerhalb des Ordners angelegt")
    scheitert(lambda: aus([("BMA-Servicebuch/l", "/etc/passwd", 0o120777)]), "Verweis im Archiv")
    scheitert(lambda: aus(v="2.0.1"), "andere Version im Archiv")

    def ordner():
        n[0] += 1; b = os.path.join(t, "b%d" % n[0]); os.makedirs(os.path.join(b, "lib")); os.makedirs(os.path.join(b, "web")); os.makedirs(os.path.join(b, "daten"))
        for f, x in (("server.py", "alt"), ("lib/a.py", "alt"), ("lib/weg.py", "alt"), ("LIES MICH.txt", "alt"), ("Server starten.cmd", "alt"), ("einstellungen.json", "meine"), ("daten/x", "daten"), ("eigenes.txt", "eigen")):
            open(os.path.join(b, f), "w").write(x)
        neu = os.path.join(b, Z.NEU); os.makedirs(os.path.join(neu, "lib")); os.makedirs(os.path.join(neu, "web"))
        for f in ("server.py", "lib/a.py", "LIES MICH.txt", "Server starten.cmd", "Neu.cmd", "einstellungen.json", "neu.txt"):
            open(os.path.join(neu, f), "w").write("neu")
        return b, neu
    lies = lambda b, f: open(os.path.join(b, f)).read()
    b, neu = ordner(); Z.tauschen(b, neu)
    pruefe(lies(b, "server.py") == lies(b, "lib/a.py") == lies(b, "neu.txt") == lies(b, "Neu.cmd") == "neu" and not os.path.exists(os.path.join(b, "lib", "weg.py")), "Programm getauscht")
    pruefe((lies(b, "einstellungen.json"), lies(b, "daten/x"), lies(b, "eigenes.txt"), lies(b, "Server starten.cmd")) == ("meine", "daten", "eigen", "alt"), "Einstellungen, Daten und laufende .cmd unberührt")
    pruefe(lies(b, Z.ALT + "/lib/weg.py") == "alt", "vorherige Version liegt daneben")
    b, neu = ordner(); echt_r = os.rename

    def stolpern(x, y):
        if y == os.path.join(b, "server.py") and x.startswith(neu):
            raise PermissionError("gesperrt")
        echt_r(x, y)
    Z.os.rename = stolpern
    scheitert(lambda: Z.tauschen(b, neu), "Tausch bricht ab"); Z.os.rename = echt_r
    pruefe(all(lies(b, f) == "alt" for f in ("server.py", "lib/a.py", "lib/weg.py", "LIES MICH.txt")) and not os.path.exists(os.path.join(b, "neu.txt")), "… alle Dateien wieder an ihrem Platz")
    b, _ = ordner(); alt = os.environ.pop("SB_STARTER", None)
    pruefe(Z.moeglich(b, {}) == (os.name != "nt"), "ZIP-Ordner: möglich (unter Windows nur über „Server starten.cmd“)")
    pruefe(not Z.moeglich(b, {"container": True}) and not Z.moeglich(b, {"geraet": True}), "nicht im Container, nicht am Gerät")
    for f in (".git", "installiert.py"):
        b, _ = ordner(); open(os.path.join(b, f), "w").close(); pruefe(not Z.moeglich(b, {}), "nicht mit " + f)
print("Einspielen: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
