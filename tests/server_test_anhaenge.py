"""Servertests Anhänge im Auftrag (Entwurf 2026-12-30-anhaenge-auftrag-design.md): neue Arten, eine Abfrage für alle Dateien eines Auftrags,
Datei umhängen (Anlage, Schritt) mit Sichtprüfung, Abgleich des Umhängens zwischen Gerät und Server in beide Richtungen.
Aufruf: python tests/server_test_anhaenge.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula")); A, H = U.A, U.host
    E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
    U.sync(H, A, E("au1", "auftrag", anlage="a1", anlagen=["a1", "a2"], nummer="A-1", titel="Halle"), E("e1", "einsatz", anlage="a1", auftrag="au1", art="errichtung", datum="2026-12-01"),
           E("e2", "einsatz", anlage="a2", auftrag="au1", art="errichtung", datum="2026-12-02"))
    hoch = lambda tok, name, basis=None, **q: req(basis or H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(q, name=name).items()), None, tok, "POST", roh=b"Inhalt " + name.encode())
    zu = lambda tok, b, basis=None: req(basis or H, "/api/dateien?bezuege=" + b, None, tok)[1].get("liste", [])
    s, x = hoch(A, "bild.json", anlage="a1", kat="Blockschaltbild", bezug="auftrag:au1"); F1 = x.get("id")
    pruefe(s == 200, "BuildWatch-Datei (.json) wird angenommen", (s, x))
    F2 = hoch(A, "mg.csv", anlage="a1", kat="Meldegruppenverzeichnis", bezug="vorgang:e1")[1]["id"]
    F3 = hoch(A, "fremd.csv", anlage="a2", kat="Zentralendatei", bezug="vorgang:e2")[1]["id"]
    FP = hoch(A, "seite.png", anlage="a1", kat="Plan", bezug="plan:p1")[1]["id"]
    L = zu(A, "auftrag:au1,vorgang:e1,vorgang:e2")
    pruefe({f["id"]: f["kat"] for f in L} == {F1: "Blockschaltbild", F2: "Meldegruppenverzeichnis", F3: "Zentralendatei"}, "alle Dateien des Auftrags in einer Abfrage, neue Arten bleiben", L)
    pruefe(zu(A, "") == [] and len(zu(A, "auftrag:au1," + ",".join("vorgang:x%d" % i for i in range(500)))) == 1, "leere und sehr lange Liste")

    pt = lambda tok, fid, d, basis=None: req(basis or H, "/api/dateien/" + fid, d, tok, "PUT")
    pruefe(pt(A, F1, {"ausgewertet": "2026-12-30", "ziel": "dokument:d1", "ganzerAuftrag": True})[0] == 200 and zu(A, "auftrag:au1")[0]["meta"] == {"ausgewertet": "2026-12-30", "ziel": "dokument:d1", "ganzerAuftrag": True}, "Angaben „ausgewertet“, Ziel, ganzer Auftrag", zu(A, "auftrag:au1"))
    s, x = pt(A, F1, {"anlage": "a2", "bezug": "vorgang:e2"}); f = [f for f in zu(A, "vorgang:e2") if f["id"] == F1]
    pruefe(s == 200 and f and f[0]["anlage"] == "a2" and f[0]["meta"]["ausgewertet"] == "2026-12-30", "umgehängt: Anlage und Schritt, übrige Angaben bleiben", (s, x, f))
    pruefe(pt(A, F1, {"anlage": "", "bezug": "auftrag:au1"})[0] == 400 and pt(A, F1, {"bezug": "vorlage:logo"})[0] == 400 and pt(A, F1, {"anlage": "wiki"})[0] == 400, "ohne Anlage, als Vorlage oder ins Wiki: abgelehnt")
    pruefe(pt(A, FP, {"bezug": "auftrag:au1"})[0] == 400 and pt(A, FP, {"notiz": "x"})[0] == 200, "Seite eines Plans bleibt beim Plan")
    # eingeschränkte Sicht: Tom sieht nur a1
    s, x = req(H, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a1"]}}, A, "PUT"); assert s == 200, x
    T = U.tok["tom"]
    pruefe([f["id"] for f in zu(T, "auftrag:au1,vorgang:e1,vorgang:e2")] == [F2], "Abfrage zeigt nur Dateien sichtbarer Anlagen", zu(T, "auftrag:au1,vorgang:e1,vorgang:e2"))
    pruefe(pt(T, F2, {"anlage": "a2"})[0] == 403 and pt(T, F2, {"bezug": "vorgang:e2"})[0] == 403 and pt(T, F3, {"bezug": "vorgang:e1", "anlage": "a1"})[0] == 404, "fremde Anlage, fremder Vorgang, fremde Datei: nein")
    pruefe(pt(T, F2, {"bezug": "auftrag:au1"})[0] == 200 and pt(T, F2, {"bezug": "vorgang:neu9"})[0] == 200, "im eigenen Bereich ja, auch zu einem noch unbekannten Vorgang")
    pt(T, F2, {"bezug": "vorgang:e1"}); req(H, "/api/benutzer/" + U.id["tom"], {"rechte": {}}, A, "PUT")

    # ---- Gerät ↔ Server
    G = U.koppeln("g1", "tom"); g = U.url("g1"); U.jetzt("g1", G)
    pruefe([f["id"] for f in zu(G, "vorgang:e1", g)] == [F2], "Gerät kennt den Anhang")
    pt(A, F2, {"bezug": "auftrag:au1", "ausgewertet": "2026-12-30"}); U.jetzt("g1", G); f = zu(G, "auftrag:au1", g)
    pruefe([(x["id"], x["meta"].get("ausgewertet")) for x in f] == [(F2, "2026-12-30")] and not zu(G, "vorgang:e1", g), "am Server umgehängt → kommt am Gerät an", f)
    s, x = pt(G, F2, {"anlage": "a2", "bezug": "vorgang:e2"}, g); U.jetzt("g1", G); U.jetzt("g1", G); f = [x for x in zu(A, "vorgang:e2") if x["id"] == F2]
    pruefe(s == 200 and f and f[0]["anlage"] == "a2" and f[0]["meta"].get("ausgewertet"), "am Gerät umgehängt → kommt am Server an", (s, x, f))
    pruefe([x["id"] for x in zu(G, "vorgang:e2", g) if x["id"] == F2] == [F2], "… und bleibt am Gerät so")
    F4 = hoch(G, "neu.pdf", g, anlage="a1", kat="Lautsprecherverzeichnis", bezug="auftrag:au1")[1]["id"]; pt(G, F4, {"bezug": "vorgang:e1", "ausgewertet": "2026-12-30"}, g); U.jetzt("g1", G); U.jetzt("g1", G)
    f = [x for x in zu(A, "vorgang:e1") if x["id"] == F4]
    pruefe(f and f[0]["kat"] == "Lautsprecherverzeichnis" and f[0]["meta"].get("ausgewertet") and [x["id"] for x in zu(G, "vorgang:e1", g)] == [F4], "vor dem ersten Abgleich umgehängt: kommt richtig an", f)
finally:
    U.ende()
print("Anhänge (Server): %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
