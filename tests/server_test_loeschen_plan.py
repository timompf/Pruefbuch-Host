"""Servertests Löschen nachrüsten (Entwurf 2026-12-31-loeschen-nachruesten-design.md): Plan mit Seiten und Markern, Lieferschein mit Beleg, Foto am Mangel,
Planseiten, eigene Dateien innerhalb der Frist, Papierkorb und Archiv. Alle Daten erfunden. Aufruf: python tests/server_test_loeschen_plan.py"""
import datetime, json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:900])


U = Umgebung()


def nacht():
    p = subprocess.run([sys.executable, "-c", "import server as S; S.cfg.update(S.einstellungen_laden()); S.papierkorb_leeren()"], cwd=U.tmp, capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr


def sql(*b):
    c = U.hostdb()
    try:
        r = c.execute(*b).fetchall(); c.commit(); return r
    finally:
        c.close()


try:
    U.start_host(); U.einrichten(("tom", "paula", "bob")); A, H = U.A, U.host; T, PA, BO = U.tok["tom"], U.tok["paula"], U.tok["bob"]
    E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
    W = lambda i, a_: {"id": i, "art": a_, "basis": 0, "felder": {}, "weg": True}
    hoch = lambda tok, name, basis=None, **q: req(basis or H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(dict(anlage="a1"), **dict(q, name=name)).items()), None, tok, "POST", roh=b"Inhalt " + name.encode())[1]["id"]
    weg = lambda tok, f, basis=None: req(basis or H, "/api/dateien/" + f, None, tok, "DELETE")
    da = lambda f, tok=None: f in [x["id"] for x in req(H, "/api/dateien?anlage=a1", None, tok or A)[1]["liste"]]
    korb = lambda q="", tok=None: {e["id"]: e for e in req(H, "/api/papierkorb" + q, None, tok or A)[1]["liste"]}
    pk = lambda tok, art, i: req(H, "/api/papierkorb", {"art": art, "id": i, "was": "zurueck"}, tok)
    d_ = lambda i, basis=None, tok=None: U.hol(basis or H, tok or A, i)
    lebt = lambda i: not d_(i)["weg"]
    fe = lambda x: [(f.get("code"), f.get("fehler")) for f in x.get("fehler") or []]
    alt = lambda *ids: [(sql("UPDATE daten SET zeit=? WHERE id=? AND weg=1", (Z, i)), sql("UPDATE dateien SET weg_am=? WHERE id=? AND weg=1", (Z, i))) for i in ids]
    Z = (datetime.datetime.now() - datetime.timedelta(days=40)).isoformat(timespec="seconds")
    U.sync(H, A, E("au1", "auftrag", anlage="a1", nummer="A-1", titel="Halle", status="offen", techniker="Tom Tech"), E("au2", "auftrag", anlage="a1", nummer="A-2", titel="Büro", status="offen", techniker="Tom Tech"))

    # ---- 1. Plan mit Seiten und Markern
    S1, S2, S3 = [hoch(A, "s%d.png" % n, kat="Plan", bezug="plan:pl1") for n in (1, 2, 3)]
    U.sync(H, A, E("pl1", "plan", anlage="a1", name="Erdgeschoss", seiten=[S1, S2], von="Ada Admin"), E("m1", "marker", anlage="a1", plan="pl1", ebene="melder", ref="1/1"), E("m2", "marker", anlage="a1", plan="pl1", ebene="notiz"),
           E("pl2", "plan", anlage="a1", name="Dachgeschoss", seiten=[S3]), E("m9", "marker", anlage="a1", plan="pl2", ebene="melder", ref="2/1"),
           E("ps1", "plan", anlage="a1", name="EG Stand", seiten=[S2], kopieVon="pl1", gesperrt=True, grund="Inbetriebnahme 01.12.2026"))
    s, x = weg(A, S1); pruefe(s == 403 and "Erdgeschoss" in x["fehler"] and da(S1), "Planseite geht nicht einzeln, die Meldung nennt den Plan", (s, x))
    pruefe(fe(U.sync(H, T, W("pl1", "plan"))) and lebt("pl1") and lebt("m1"), "Techniker ohne Recht „Dateien“ löscht keinen Plan")
    x = U.sync(H, PA, W("pl1", "plan"))
    pruefe(not fe(x) and not lebt("pl1") and not lebt("m1") and not lebt("m2") and lebt("m9") and lebt("pl2"), "Plan gelöscht: seine Marker gehen mit, andere bleiben", x)
    pruefe(not da(S1) and da(S2) and da(S3), "Seiten gehen mit; die Seite, die ein Planstand nutzt, bleibt")
    s, x = weg(A, S2); pruefe(s == 403 and "EG Stand" in x["fehler"], "auch die Seite eines Planstands geht nicht einzeln", (s, x))
    pruefe(fe(U.sync(H, A, W("ps1", "plan"))) and lebt("ps1"), "Planstand aus einem Abschluss bleibt")
    K = korb(); pruefe("pl1" in K and not {"m1", "m2", S1} & set(K) and K["pl1"]["von"] == "Paula Projekt", "Papierkorb zeigt den Plan, nicht Seiten und Marker eigens", K)
    s, x = pk(PA, "plan", "pl1"); pruefe(s == 200 and lebt("pl1") and lebt("m1") and lebt("m2") and da(S1) and "geloeschtMit" not in json.dumps(d_("m1")["d"]) and not korb(), "Wiederherstellen bringt Seiten und Marker zurück", (s, x, korb()))
    U.sync(H, A, W("m2", "marker")); U.sync(H, A, W("pl1", "plan")); pk(A, "plan", "pl1")
    pruefe(lebt("m1") and not lebt("m2"), "vorher gelöschter Marker bleibt gelöscht")
    x = U.sync(H, A, W("pl1", "plan"), ); U.sync(H, A, dict(E("pl1", "plan", name="Erdgeschoss"), wiederherstellen=True)); pruefe(lebt("pl1") and lebt("m1") and da(S1), "Wiederherstellen über den Abgleich ebenso")
    # Archiv: zieht zusammen um, kommt zusammen zurück
    U.sync(H, A, W("pl1", "plan")); alt("pl1", "m1", S1); nacht(); L = {e["id"]: e for e in req(H, "/api/archiv/liste", None, A)[1]["liste"]}
    pruefe("pl1" in L and not {"m1", S1} & set(L) and L["pl1"]["dateien"] == 1, "Archiv: ein Eintrag für den ganzen Plan", L)
    s, x = req(H, "/api/archiv/zurueck", {"typ": "satz", "id": "pl1"}, A)
    pruefe(s == 200 and lebt("pl1") and lebt("m1") and d_("m1")["d"].get("ref") == "1/1" and da(S1) and req(H, "/api/dateien/" + S1, None, A)[0] == 200, "aus dem Archiv kommen Seiten und Marker mit zurück", (s, x, d_("m1")))

    # ---- 2. Lieferschein
    B1 = hoch(A, "beleg.pdf", kat="Lieferschein", bezug="lieferschein:ls1")
    U.sync(H, A, E("ls1", "lieferschein", auftrag="au1", anlage="a1", nummer="LS-1", datum="2026-12-01", datei=B1), E("bu1", "buchung", auftrag="au1", anlage="a1", typ="lieferung", text="Kabel", menge=5, lieferschein="ls1", datum="2026-12-01"))
    pruefe(fe(U.sync(H, BO, W("ls1", "lieferschein"))) and lebt("ls1"), "wer am Auftrag nicht bucht, löscht keinen Lieferschein")
    pruefe(not fe(U.sync(H, T, W("ls1", "lieferschein"))) and not lebt("ls1") and not da(B1) and d_("bu1")["d"]["lieferschein"] == "ls1" and lebt("bu1"), "Lieferschein gelöscht: Beleg geht mit, die Buchung bleibt")
    pruefe(set(korb()) & {"ls1", B1} == {"ls1"}, "Papierkorb: nur der Lieferschein", korb())
    pk(A, "lieferschein", "ls1"); pruefe(lebt("ls1") and da(B1), "zurück mit Beleg")
    pruefe(weg(A, B1)[0] == 200 and not d_("ls1")["d"].get("datei"), "Beleg allein gelöscht: der Lieferschein nennt ihn nicht mehr", d_("ls1"))
    pruefe(pk(A, "datei", B1)[0] == 200 and d_("ls1")["d"].get("datei") == B1, "Beleg zurück: der Lieferschein nennt ihn wieder", d_("ls1"))
    U.sync(H, A, E("ls2", "lieferschein", auftrag="au2", anlage="a1", nummer="LS-2", datum="2026-12-01")); U.sync(H, A, E("au2", "auftrag", status="abgeschlossen", archiv="2026-12-30"))
    pruefe(fe(U.sync(H, A, W("ls2", "lieferschein"))) and lebt("ls2"), "nach dem Abschluss bleibt der Lieferschein")

    # ---- 3. Foto am Mangel
    F1, F2 = hoch(A, "f1.jpg", kat="Foto", bezug="mangel:mg1"), hoch(A, "f2.jpg", kat="Foto", bezug="mangel:mg1")
    U.sync(H, A, E("mg1", "mangel", anlage="a1", text="Melder verschmutzt", datum="2026-12-01", status="offen", fotos=[F1, F2]))
    pruefe(weg(A, F1)[0] == 200 and d_("mg1")["d"]["fotos"] == [F2], "Foto gelöscht: der Mangel nennt es nicht mehr", d_("mg1"))
    pruefe(req(H, "/api/dateien/" + F1, {"weg": False}, A, "PUT")[0] == 200 and sorted(d_("mg1")["d"]["fotos"]) == sorted([F1, F2]), "Foto zurück: der Mangel nennt es wieder", d_("mg1"))

    # ---- 7. eigene Dateien außerhalb von Aufträgen
    D1, D2, D3, D4 = hoch(T, "daten.pdf", kat="Datenblatt"), hoch(A, "fremd.pdf", kat="Datenblatt"), hoch(T, "alt.pdf", kat="Datenblatt"), hoch(T, "dok.pdf", kat="Dokumentation", bezug="dokument:dx")
    sql("UPDATE dateien SET zeit=? WHERE id=?", ((datetime.datetime.now() - datetime.timedelta(hours=25)).isoformat(timespec="seconds"), D3))
    pruefe(weg(T, D1)[0] == 200, "Techniker: eigene Datei innerhalb der Frist")
    s, x = weg(T, D2); pruefe(s == 403 and "eigene Dateien" in x["fehler"] and "1 Tag" in x["fehler"], "fremde Datei nicht", (s, x))
    pruefe(weg(T, D3)[0] == 403 and weg(T, D4)[0] == 403, "nach der Frist nicht, PDF eines Dokuments nicht")

    # ---- Gerät: löscht der Plan ohne Verbindung, zieht der Server Seiten und Marker nach; lehnt er ab, ist alles wieder da
    G = U.koppeln("g1", "admin"); g = U.url("g1"); U.jetzt("g1", G)
    x = U.sync(g, G, W("pl2", "plan")); pruefe(not fe(x) and not d_("m9", g, G)["weg"], "am Gerät gelöscht: Marker zieht erst der Server nach", x)
    U.jetzt("g1", G); U.jetzt("g1", G); pruefe(not lebt("pl2") and not lebt("m9") and not da(S3) and d_("m9", g, G)["weg"], "… nach dem Abgleich überall gelöscht")
    U.sync(H, A, E("ls3", "lieferschein", auftrag="au1", anlage="a1", nummer="LS-3", datum="2026-12-01")); B3 = hoch(A, "b3.pdf", kat="Lieferschein", bezug="lieferschein:ls3"); U.jetzt("g1", G)
    sql("UPDATE daten SET d=json_set(d,'$.status','abgeschlossen') WHERE id='au1'")
    U.sync(g, G, W("ls3", "lieferschein")); U.jetzt("g1", G); U.jetzt("g1", G); pruefe(lebt("ls3") and da(B3) and not d_("ls3", g, G)["weg"], "Server lehnt ab: Lieferschein und Beleg sind am Gerät wieder da")
finally:
    U.ende()
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
