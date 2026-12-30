"""Speicher auf dem Gerät (30.12.2026): Regeln (lib/geraetespeicher.py) und Aufräumen an einem gekoppelten Gerät. Alle Daten erfunden.
Aufruf: python tests/geraetespeicher_test.py"""
import os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HIER, os.path.join(os.path.dirname(HIER), "lib")]
import geraetespeicher as GS
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


R = lambda *a: (lambda x: (x["tage"], x["laufend"], x["quelle"]))(GS.regel(*a))
pruefe(R(True) == (30, True, "vorgabe") and R(False) == (0, True, "vorgabe"), "Auslieferung: App 30 Tage, Laptop nie")
V = {"speicherApp": 14, "speicherLaptop": 90, "speicherLaufend": False}
pruefe(R(True, None, None, V) == (14, False, "vorgabe") and R(False, None, None, V) == (90, False, "vorgabe"), "Vorgabe des Administrators, getrennt für App und Laptop")
pruefe(R(True, None, {"tage": 7}, V) == (7, True, "konto") and R(True, {"tage": 0, "laufend": False}, {"tage": 7}, V) == (0, False, "geraet") and R(True, {"tage": 5}, None, None)[0] == 30, "Gerät vor Konto vor Vorgabe, Ungültiges zählt nicht")
z = {"weg": 0, "anlage": "a1", "bezug": "auftrag:x", "sha": "s"}
pruefe(GS.entfernbar(z, {"sha": "s", "weg": 0}, "fp"), "gleiche Datei am Server: entfernbar")
pruefe(not any(GS.entfernbar(z, h, f) for h, f in ((None, "fp"), ({"sha": "s", "weg": 1}, "fp"), ({"sha": "t", "weg": 0}, "fp"), ({"sha": "s"}, None), ({"sha": "s"}, "lokal"), ({"sha": "s"}, "abgelehnt"), ({"sha": "s"}, "partner"))), "fehlt, gelöscht, anders, nicht hochgeladen, abgelehnt, unterwegs: bleibt")
pruefe(not GS.entfernbar(dict(z, bezug="vorlage:logo"), {"sha": "s"}, "fp") and not GS.entfernbar(dict(z, weg=1), {"sha": "s"}, "fp"), "Vorlagen und Logo bleiben")

U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",)); A, H = U.A, U.host
    E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
    U.sync(H, A, E("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="A-1", titel="Halle", status="offen", techniker="Tom Tech"), E("au2", "auftrag", anlage="a3", anlagen=["a3"], nummer="A-2", titel="Lager", status="abgeschlossen"))
    hoch = lambda tok, name, basis=None, **q: req(basis or H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(q, name=name).items()), None, tok, "POST", roh=b"Inhalt " + name.encode() * 50)[1]["id"]
    FL, FA, FZ, FS, LOGO = hoch(A, "laufend.pdf", anlage="a1", kat="Plan", bezug="auftrag:au1"), hoch(A, "plan-der-anlage.pdf", anlage="a1", kat="Plan"), hoch(A, "zu.pdf", anlage="a3", kat="Plan", bezug="auftrag:au2"), hoch(A, "sonst.pdf", anlage="a2", kat="Plan"), \
        hoch(A, "logo.png", anlage="vorlagen", kat="Vorlage", bezug="vorlage:logo")
    U.sync(H, A, E("vorgaben", "einstellung", speicherLaptop=30)); U.start_geraet("g1"); G = U.koppeln("g1", "tom"); g = U.url("g1"); U.jetzt("g1", G)
    from glob import glob
    ordner = os.path.dirname(U.db("g1").execute("PRAGMA database_list").fetchone()[2]) + "/dateien/"
    liegt = lambda f: bool(glob(ordner + "**/" + f + "*", recursive=True))
    sp = lambda was, **x: req(g, "/api/geraet/speicher", dict(x, was=was), G)
    pruefe(all(map(liegt, (FL, FA, FZ, FS, LOGO))), "Gerät hat alle Dateien geladen")

    def alt(tage, *ids):
        import time
        c = U.db("g1"); c.execute("UPDATE lokal_datei SET genutzt=?" + (" WHERE id IN (%s)" % ",".join("?" * len(ids)) if ids else ""), (time.time() - tage * 86400,) + ids); c.commit()
        U.setmeta("g1", "speicher_zuletzt", "0")
    s, x = sp("stand"); pruefe(s == 200 and x["dateien"] == 5 and x["belegt"] > 0 and (x["regel"]["tage"], x["regel"]["quelle"]) == (30, "vorgabe"), "Stand: Platz, Zahl, Regel", x)
    U.jetzt("g1", G); pruefe(liegt(FS), "vor der Frist bleibt alles")
    neu = hoch(G, "eigene.pdf", g, anlage="a2", kat="Plan"); alt(40); U.jetzt("g1", G)
    pruefe(not liegt(FZ) and not liegt(FS) and liegt(FL) and liegt(FA) and liegt(LOGO), "nach der Frist weg; laufender Auftrag, seine Anlage und Logo bleiben")
    pruefe(liegt(neu), "gerade erst hochgeladen: bleibt")
    U.jetzt("g1", G); L = [f["id"] for f in req(g, "/api/dateien?anlage=a2", None, G)[1]["liste"]]
    pruefe(not liegt(FS) and FS in L and req(H, "/api/dateien/" + FS, None, A)[0] == 200, "Abgleich lädt nicht nach, Liste und Server behalten die Datei")
    pruefe(req(g, "/api/dateien/" + FS, None, G)[0] == 200 and liegt(FS), "Öffnen lädt sie wieder"); U.setmeta("g1", "speicher_zuletzt", "0"); U.jetzt("g1", G); pruefe(liegt(FS), "… und die Frist beginnt neu")
    # nicht hochgeladen: nie entfernen, auch nicht von Hand
    U.stopp("host") if "host" in U.procs else None
    offen = hoch(G, "unterwegs.pdf", g, anlage="a2", kat="Plan"); alt(400)
    s, x = sp("aufraeumen", tage=0); pruefe(s == 503 and liegt(offen) and liegt(FS), "ohne Verbindung wird nichts entfernt", (s, x))
    U.start_host(); c = U.db("g1"); c.execute("DELETE FROM hub_datei WHERE id=?", (offen,)); c.commit()
    # Regel am Gerät
    s, x = sp("regel", tage=0, laufend=False); alt(400); U.jetzt("g1", G); U.jetzt("g1", G)
    pruefe(s == 200 and x["regel"] == {"tage": 0, "laufend": False, "quelle": "geraet"} and liegt(FS), "„nie“ am Gerät: nichts verschwindet", x)
    c = U.db("g1"); c.execute("UPDATE hub_datei SET fp='abgelehnt' WHERE id=?", (offen,)); c.commit()
    s, x = sp("vorschau"); st = {y["tage"]: y["n"] for y in x["stufen"]}; pruefe(s == 200 and st[0] >= 3 and st[7] == st[0], "Vorschau der Menge", x)
    s, y = sp("aufraeumen", tage=0); pruefe(s == 200 and y["entfernt_jetzt"] == st[0] and not liegt(FS) and not liegt(FL) and liegt(offen) and liegt(LOGO), "Jetzt aufräumen: alles Sichere geht, Abgelehntes und Logo bleiben", y)
    s, x = sp("regel", zurueck=True); pruefe(x["regel"]["quelle"] == "vorgabe", "Gerät folgt wieder der Vorgabe")
    y = U.sync(g, G, E("geraetespeicher", "einstellung", **{"b_" + U.id["tom"]: {"tage": 7, "laufend": True}})); x = sp("stand")[1]["regel"]; pruefe(x == {"tage": 7, "laufend": True, "quelle": "konto"}, "Wahl für das eigene Konto", (x, y))
    x = U.sync(g, G, E("geraetespeicher", "einstellung", b_anderer={"tage": 7})); pruefe(bool(x.get("fehler")), "… aber nicht für ein anderes")
    req(g, "/api/geraet/jetzt", {"voll": True}, G); pruefe(liegt(FS) and liegt(FL), "Alles neu vom Server laden bringt Entferntes zurück")
finally:
    U.ende()
print("Gerätespeicher: %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
