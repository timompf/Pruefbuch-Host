"""Servertests Archiv (Entwurf 2026-12-30-archiv-endgueltig-loeschen-design.md): Umzug aus dem Papierkorb, Fristen, Bestätigen, endgültiges Löschen,
Wiederherstellen, Export, zurückgespielte Sicherung, gekoppeltes Gerät. Alle Daten erfunden. Aufruf: python tests/server_test_archiv.py"""
import datetime, io, json, os, shutil, subprocess, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:1500])


U = Umgebung()
JAHR = datetime.date.today().year


def am_server(code):
    """Nächtliche Arbeiten sofort ausführen (eigener Prozess auf derselben Datenbank); heute = Tag für ausfuehren."""
    p = subprocess.run([sys.executable, "-c", "import datetime, server as S; S.cfg.update(S.einstellungen_laden()); AD=S.AD; d=S.db()\n" + code], cwd=U.tmp, capture_output=True, text=True, timeout=120)
    assert p.returncode == 0, p.stderr
    return p.stdout.strip()


def nacht(tage=0):
    return am_server("S.papierkorb_leeren()" if not tage else "print(AD.ausfuehren(d, datetime.date.today()+datetime.timedelta(days=%d)))" % tage)


def sql(*b):
    c = U.hostdb()
    try:
        r = c.execute(*b).fetchall(); c.commit(); return r
    finally:
        c.close()


def alt(rid, tage, vorgang=None):
    """Löschtag in die Vergangenheit legen, für Papierkorb und Archiv."""
    z = (datetime.datetime.now() - datetime.timedelta(days=tage)).isoformat(timespec="seconds")
    sql("UPDATE daten SET zeit=? WHERE id=? AND weg=1 AND d<>'{}'", (z, rid)); sql("UPDATE dateien SET weg_am=? WHERE id=?", (z, rid))
    sql("UPDATE archiv SET geloescht=?, vorgang=COALESCE(?,vorgang) WHERE id=? OR zu=?", (z, vorgang, rid, rid))


try:
    U.start_host(); U.einrichten(("tom", "paula")); A, H = U.A, U.host; T, PA = U.tok["tom"], U.tok["paula"]
    E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
    W = lambda i, a_: {"id": i, "art": a_, "basis": 0, "felder": {}, "weg": True}
    hoch = lambda tok, name, basis=None, **q: req(basis or H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(q, name=name).items()), None, tok, "POST", roh=b"Inhalt " + name.encode())[1]["id"]
    ar = lambda was="", d=None, tok=None, basis=None: req(basis or H, "/api/archiv" + ("/" + was if was else ""), d, tok or A)
    li = lambda q="": {e["id"]: e for e in ar("liste" + q)[1]["liste"]}
    d_ = lambda i, tok=None, basis=None: U.hol(basis or H, tok or A, i)
    fe = lambda x: [(f.get("code"), f.get("fehler")) for f in x.get("fehler") or []]
    da = lambda i: os.path.exists(os.path.join(U.tmp, "daten", "dateien", i[:2], i)) or any(i in n for _, _, N in os.walk(os.path.join(U.tmp, "daten", "dateien")) for n in N)
    korb = lambda tok=None: {e["id"]: e for e in req(H, "/api/papierkorb", None, tok or A)[1]["liste"]}
    U.sync(H, A, E("t1", "termin", anlage="a1", titel="Xylofon-Termin", datum="2026-01-05"), E("t2", "termin", anlage="a1", titel="Zweiter", datum="2026-01-06"), E("au1", "auftrag", anlage="a1", nummer="A-1", titel="Halle", status="offen", projektleiter="Paula Projekt"),
           E("d1", "dokument", anlage="a1", auftrag="au1", art="abnahme", titel="Abnahme Halle", bloecke=[], von="Ada Admin", fertig="2026-12-01"), E("ls1", "lieferschein", anlage="a1", auftrag="au1", nummer="LS-77", datum="2026-11-02"))
    FO, PDF = hoch(A, "foto.jpg", anlage="a1", kat="Foto", bezug="auftrag:au1"), hoch(A, "d1.pdf", anlage="a1", kat="Dokumentation", bezug="dokument:d1")
    # ---- Papierkorb für alle Arten
    U.sync(H, A, W("t1", "termin"), W("t2", "termin"), W("d1", "dokument"), W("ls1", "lieferschein")); req(H, "/api/dateien/" + FO, None, A, "DELETE")
    K = korb(); pruefe(set(K) == {"t1", "t2", "d1", "ls1", FO} and K["t1"]["artname"] == "Termin" and K["t1"]["frei"] and not K["ls1"]["frei"], "Papierkorb zeigt alle Arten", K)
    s, x = req(H, "/api/papierkorb", {"art": "termin", "id": "t2", "was": "zurueck"}, A); pruefe(s == 200 and not d_("t2")["weg"] and d_("t2")["d"]["titel"] == "Zweiter", "Termin aus dem Papierkorb geholt", (s, x))
    pruefe(req(H, "/api/papierkorb", {"art": "termin", "id": "t1", "was": "endgueltig"}, A)[0] == 400, "kein endgültiges Löschen im Papierkorb")
    # ---- Umzug
    nacht(); pruefe(ar()[1]["archiv"] == 0 and d_("t1")["d"], "vor Ablauf der Papierkorbfrist bleibt alles")
    for i in ("t1", "d1", "ls1", FO): alt(i, 40)
    c = json.loads(sql("SELECT d FROM daten WHERE id='d1'")[0][0]); c["geloescht"]["zeit"] = sql("SELECT zeit FROM daten WHERE id='d1'")[0][0]; sql("UPDATE daten SET d=? WHERE id='d1'", (json.dumps(c),))
    U.sync(H, A, E("t1", "termin", titel="spät"))       # abgelehnt, Konflikt aufgehoben
    nacht(); L = li(); st = ar()[1]
    pruefe(set(L) == {"t1", "d1", "ls1", FO} and L["d1"]["dateien"] == 1 and L["d1"]["klasse"] == "protokoll" and L["ls1"]["klasse"] == "beleg" and L[FO]["klasse"] == "andere", "alles im Archiv, PDF beim Dokument", L)
    pruefe(L["ls1"]["bis"] == "%d-12-31" % (JAHR + 8 if L["ls1"]["geloescht"] >= "2026-11-02" and JAHR == 2026 else int(L["ls1"]["bis"][:4])) and L["t1"]["kunde"] == "Testkunde", "aufbewahren bis Jahresende, Kunde genannt", L["ls1"])
    pruefe(d_("t1")["weg"] and d_("t1")["d"] == {} and not korb() and da(FO) and da(PDF), "am Server bleibt nur die leere Kennung, Dateien bleiben liegen", d_("t1"))
    pruefe(st["archiv"] == 4 and st["bytes"] > 0 and st["warten"] == 30 and [k["wert"] for k in st["klassen"]] == ["10j", "8j", "6j", "1j"], "Übersicht", st)
    pruefe([ar(w, d, PA)[0] for w, d in (("", None), ("liste", None), ("hinweis", None), ("export", {"umfang": "alles"}), ("zurueck", {"typ": "satz", "id": "t1"}))] == [403] * 5, "Archiv nur für Administratoren")
    pruefe(not any(r["d"] for r in req(H, "/api/sync?seit=0", None, A)[1].get("datensaetze", []) if r["id"] in ("t1", "d1")) and "Xylofon-Termin" not in json.dumps(req(H, "/api/export", None, A)[1]), "Abgleich und Gesamtexport enthalten den Inhalt nicht")
    # ---- leere Kennung bleibt leer
    x = U.sync(H, A, dict(E("t1", "termin", titel="x"), wiederherstellen=True)); pruefe("Archiv" in str(fe(x)) and d_("t1")["d"] == {}, "Wiederbeleben über den Abgleich abgelehnt", x)
    x = U.sync(H, A, dict(W("t1", "termin"), felder={"titel": "x"})); pruefe(not fe(x) and d_("t1")["d"] == {}, "Löschung mit Feldern füllt die Kennung nicht", x)
    s, x = req(H, "/api/dateien?name=foto.jpg&anlage=a1&id=" + FO, None, A, "POST", roh=b"neu"); pruefe(x.get("schon") and req(H, "/api/dateien/" + FO, None, A)[0] == 404, "Datei mit archivierter Kennung wird nicht neu angelegt", (s, x))
    # ---- Suche, Sperre, Fristen, vorzeitig
    pruefe(set(li("?q=testkunde%20abnahme")) == {"d1"} and set(li("?klasse=beleg")) == {"ls1"}, "Suche und Gruppe")
    pruefe(ar("vorzeitig", {"typ": "satz", "id": "ls1", "grund": "Doppelt vorhanden"})[0] == 409 and ar("vorzeitig", {"typ": "satz", "id": "t1", "grund": "weil"})[0] == 400, "vorzeitig nicht bei gesetzlicher Frist, nur mit Grund aus der Liste")
    s, x = ar("vorzeitig", {"typ": "satz", "id": "t1", "grund": "Doppelt vorhanden"}); pruefe(s == 200 and x["am"] == (datetime.date.today() + datetime.timedelta(days=1)).isoformat() and d_("t1")["d"] == {}, "vorzeitig: nächste Nacht", x)
    pruefe(ar("sperre", {"typ": "satz", "id": "t1", "grund": "Streitfall"})[0] == 200 and nacht(1) == "0" and "t1" in li() and li()["t1"]["sperre"] == "Streitfall" and li()["t1"]["lauf"] is None, "Löschsperre hält auch eine bestätigte Löschung auf")
    ar("sperre", {"typ": "satz", "id": "t1", "grund": ""})
    U.sync(H, A, E("vorgaben", "einstellung", archivBeleg="1j", archivAndere="90t", archivWarten=7)); st = ar()[1]
    pruefe([k["wert"] for k in st["klassen"]] == ["10j", "8j", "6j", "90t"] and st["warten"] == 7, "kürzer als vorgeschrieben wirkt nicht", st["klassen"])
    # ---- Frist abgelaufen, Hinweis, Bestätigen
    alt("t1", 200); alt(FO, 200); alt("ls1", 100, "%d-05-05" % (JAHR - 9)); sql("INSERT INTO mailversand(anlage,zeit,wer,an,betreff,status) VALUES('a1',?,'Tom','kunde@example.org','Bericht','gesendet')", ("%d-03-03T10:00:00" % (JAHR - 7),))
    sql("DELETE FROM meta WHERE k='archiv_hinweis'"); nacht(); s, x = ar("hinweis"); pruefe(x["faellig"] == 4 and x["geplant"] is None, "Vorschlag für „Mein Bereich“", x)
    ar("ruhe", {}); pruefe(ar("hinweis")[1]["faellig"] == 0, "„Später“: Ruhe bis zum nächsten Monat")
    G = {g["klasse"]: g["anzahl"] for g in ar()[1]["faellig"]}; pruefe(G == {"beleg": 1, "auftrag": 1, "andere": 2}, "je Gruppe, Mailnachweise bei Schriftverkehr", G)
    pruefe(ar("bestaetigen", {"klassen": ["beleg", "andere"], "tage": 30, "anzahl": 2})[0] == 409 and ar("bestaetigen", {"klassen": ["beleg"], "tage": 3, "anzahl": 1})[0] == 400, "veraltete Liste und freies Datum abgelehnt")
    s, x = ar("bestaetigen", {"klassen": ["beleg", "andere", "auftrag"], "tage": 30, "anzahl": 4}); LAUF = x["lauf"]; pruefe(s == 200 and x["anzahl"] == 4 and not ar()[1]["faellig"] and ar()[1]["laeufe"][0]["anzahl"] == 4, "bestätigt für in 30 Tagen", x)
    pruefe(nacht(29) == "0" and len(li()) == 4, "vorher geschieht nichts, auch nicht bei einem Neustart")
    ar("zuruecknehmen", {"lauf": LAUF}); pruefe(len(ar()[1]["faellig"]) == 3 and ar("zuruecknehmen", {"lauf": LAUF})[0] == 409, "zurückgenommen")
    ar("bestaetigen", {"klassen": ["beleg", "andere", "auftrag"], "tage": 30, "anzahl": 4})
    # ---- Gerät mit alter Fassung
    U.sync(H, A, E("t9", "termin", anlage="a1", titel="Am Gerät", datum="2026-02-02")); KD = hoch(A, "geraet.pdf", anlage="a1", kat="Plan")
    GT = U.koppeln("g1", "tom"); g = U.url("g1"); U.jetzt("g1", GT); pruefe(d_("t9", GT, g)["d"].get("titel") == "Am Gerät", "Gerät hat den Termin")
    U.stopp("g1"); U.sync(H, A, W("t9", "termin")); req(H, "/api/dateien/" + KD, None, A, "DELETE"); alt("t9", 40); alt(KD, 40); nacht(); U.start_geraet("g1"); GT = U.anmelden("g1", "tom"); U.sync(g, GT, E("t9", "termin", titel="geändert"))
    U.jetzt("g1", GT); U.jetzt("g1", GT); x = d_("t9", GT, g)
    pruefe(x["weg"] and x["d"] == {} and d_("t9")["d"] == {} and req(g, "/api/dateien/" + KD, None, GT)[0] == 404, "Gerät verliert Inhalt und Datei, bringt nichts zurück", x)
    pruefe(ar("", None, GT, g)[0] in (403, 404), "am Gerät gibt es kein Archiv")
    # ---- Frist nach der Bestätigung verlängert, dann endgültig
    am_server("S.sicherung_machen()")
    U.sync(H, A, E("vorgaben", "einstellung", archivBeleg="10j")); n = nacht(31)
    pruefe(n == "3" and set(li()) == {"d1", "ls1", "t9", KD} and not da(FO) and not sql("SELECT 1 FROM mailversand") and not sql("SELECT 1 FROM konflikte WHERE datensatz='t1'"), "endgültig weg samt Datei und Konflikten; verlängerte Frist gilt", (n, list(li())))
    pruefe(li()["ls1"]["lauf"] is None and not ar()[1]["laeufe"], "Zurückgehaltenes ist wieder frei")
    V = [r for r in sql("SELECT wer,aktion,ziel FROM verlauf") if "ösch" in r[1]]; pruefe(any(r[1] == "Endgültig gelöscht" and "Ada Admin" in r[2] for r in V) and not any("Xylofon-Termin" in str(r) or "foto" in str(r[2]) and r[1] != "Datei gelöscht" for r in V), "Nachweis ohne Inhalte", V)
    x = U.sync(H, A, dict(E("t1", "termin", titel="x"), wiederherstellen=True)); pruefe("endgültig" in str(fe(x)) and not sql("SELECT 1 FROM konflikte WHERE datensatz='t1'"), "endgültig Gelöschtes kommt nicht zurück und hinterlässt keinen Konflikt", x)
    s, x = req(H, "/api/dateien?name=foto.jpg&anlage=a1&id=" + FO, None, A, "POST", roh=b"neu"); pruefe(x.get("schon") and not da(FO), "auch die Datei nicht")
    roh = open(os.path.join(U.tmp, "daten", "servicebuch.db"), "rb").read(); pruefe(b"Xylofon-Termin" not in roh, "Inhalt steht nicht mehr in der Datenbankdatei")
    # ---- Wiederherstellen
    s, x = ar("zurueck", {"typ": "satz", "id": "d1"}); pruefe(s == 200 and d_("d1")["d"]["titel"] == "Abnahme Halle" and not d_("d1")["weg"] and [f["id"] for f in req(H, "/api/dateien?bezuege=dokument:d1", None, A)[1]["liste"]] == [PDF], "Dokument samt PDF zurück", x)
    ar("zurueck", {"typ": "datei", "id": KD}); U.jetzt("g1", GT); U.jetzt("g1", GT); pruefe(req(g, "/api/dateien/" + KD, None, GT)[0] == 200, "Datei zurück, auch am Gerät")
    x = U.sync(H, A, E("k5", "kunde", name="Beispiel AG"), E("o5", "objekt", name="Werk", kr_k5={"kunde": "k5", "rolle": "Betreiber"}), E("a5", "anlage", objekt="o5", kunde="k5", bez="BMA 5"), E("n5", "termin", anlage="a5", titel="Einmal", datum="2026-01-05")); assert not fe(x), x
    for i, a_ in (("n5", "termin"), ("a5", "anlage"), ("o5", "objekt"), ("k5", "kunde")): x = U.sync(H, A, W(i, a_)); assert not fe(x), x; alt(i, 400)
    nacht(); G = {g_["klasse"]: g_["anzahl"] for g_ in ar()[1]["faellig"]}; pruefe(G == {"andere": 4}, "Kunde, Objekt, Anlage und Termin zusammen fällig", G)
    ar("sperre", {"typ": "satz", "id": "n5", "grund": "Streitfall"}); pruefe(not ar()[1]["faellig"] and ar("vorzeitig", {"typ": "satz", "id": "k5", "grund": "Doppelt vorhanden"})[0] == 409, "solange der Termin bleibt, bleibt auch der Kunde")
    # ---- Export
    s, b = ar("export", {"umfang": "kunde", "kunde": "k5"}); z = zipfile.ZipFile(io.BytesIO(b)); pruefe(s == 200 and sorted(e["id"] for e in json.loads(z.read("daten.json"))["eintraege"]) == ["a5", "k5", "n5", "o5"], "Export für einen Kunden", (s, [(e["id"], e["kunde"]) for e in json.loads(z.read("daten.json"))["eintraege"]]))
    pruefe(ar("export", {"umfang": "alles", "kennwort": "kurz"})[0] == 400 and ar("export", {"umfang": "alles", "kennwort": "lang genug 1"})[1][:4] == b"PK\x03\x04" and not [f for f in os.listdir(os.path.join(U.tmp, "daten", "sicherung")) if "export" in f], "Kennwort mindestens 10 Zeichen, nichts bleibt am Server liegen")
    s, x = ar("zurueck", {"typ": "satz", "id": "n5"}); pruefe(x["anzahl"] == 4 and d_("k5")["d"]["name"] == "Beispiel AG" and not d_("a5")["weg"], "Termin zurück samt Anlage, Objekt und Kunde", x)
    # ---- zurückgespielte Sicherung
    U.stopp("host"); S = sorted(f for f in os.listdir(os.path.join(U.tmp, "daten", "sicherung")) if f.endswith(".db"))[-1]
    for e in ("-wal", "-shm"):
        if os.path.exists(os.path.join(U.tmp, "daten", "servicebuch.db" + e)): os.remove(os.path.join(U.tmp, "daten", "servicebuch.db" + e))
    shutil.copy(os.path.join(U.tmp, "daten", "sicherung", S), os.path.join(U.tmp, "daten", "servicebuch.db")); pruefe(sql("SELECT 1 FROM archiv WHERE id='t1'"), "Sicherung enthält den Eintrag noch"); U.start_host()
    pruefe(not sql("SELECT 1 FROM archiv WHERE id IN ('t1',?)", (FO,)) and d_("t1")["d"] == {} and not sql("SELECT 1 FROM mailversand") and "ls1" in li(), "nach dem Start sofort erneut gelöscht, der Rest bleibt")
    # ---- erledigte Konflikte
    U.sync(H, A, E("t2", "termin", titel="b")); sql("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES('t2','termin','titel','1','2','x','2020-01-01'),('t2','termin','titel','3','4','x','2020-01-01')")
    k = sql("SELECT MAX(id) FROM konflikte")[0][0]; req(H, "/api/konflikte/%d" % k, {}, A); nacht(); pruefe(sql("SELECT 1 FROM konflikte WHERE id=?", (k,)), "gerade erledigter Konflikt bleibt")
    sql("UPDATE konflikte SET erledigt_am='2020-01-01' WHERE id=?", (k,)); nacht(); pruefe(not sql("SELECT 1 FROM konflikte WHERE id=?", (k,)) and sql("SELECT 1 FROM konflikte WHERE id=?", (k - 1,)), "erledigte nach 90 Tagen weg, offene bleiben")
finally:
    U.ende()
print("Archiv (Server): %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
