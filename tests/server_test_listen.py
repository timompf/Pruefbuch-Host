"""Servertests P2.2 (Auftrag 15.12.2026, Festlegung 1): `anlage.steuer` wird je Id zusammengeführt (`listenBasis` neben den Feldern).
Zwei Geräte ändern offline verschiedene Steuergruppen → beide bleiben; dieselbe Gruppe → das spätere Gerät gewinnt, die andere Fassung als
Konflikt je Id; Entferntes bleibt entfernt; alte Geräte ohne `listenBasis` wie bisher (spätere Änderung gewinnt, ganzer Konflikt), ohne Ausnahme.
Seit dem Review (3-Wege-Abgleich je Id): `listenBasis.steuer` = {Id: Prüfwert des Eintrags im Basis-Stand}; die reine Id-Liste (erste Fassung) gilt weiter.
Aufruf: python tests/server_test_listen.py"""
import json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER); sys.path.insert(0, os.path.join(os.path.dirname(HIER), "lib"))
from sicherheit_test import Umgebung, req
import listen as LI
import kopplung as KO

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


def senden(U, tok, *aend):
    """(HTTP-Status, Antwort) eines Abgleichs mit den Änderungen"""
    return req(U.host, "/api/sync", {"aenderungen": list(aend)}, tok)


def steuer(U, rid="a1"):
    return U.hol(U.host, U.A, rid)["d"].get("steuer")


def ids(L):
    return [e.get("id") for e in L or []]


def konflikte(U, rid):
    c = U.hostdb()
    try:
        return [dict(feld=r[0], verworfen=json.loads(r[1]), behalten=json.loads(r[2]))
                for r in c.execute("SELECT feld, verworfen, behalten FROM konflikte WHERE datensatz=? ORDER BY id", (rid,))]
    finally:
        c.close()


X = {"id": "sX", "gruppe": "Sirenen", "anz": "2"}
Y = {"id": "sY", "gruppe": "Blitzleuchten", "anz": "1"}
Z = {"id": "sZ", "gruppe": "Lüftung", "anz": "1"}

# ---------------- reine Funktionen: Prüfwert wie in speicher.js (gemeinsame Falldatei), Kennzeichen am Gerät nur geprüft ablegen
for f in json.load(open(os.path.join(HIER, "beispieldaten", "listen_hash.json"), encoding="utf-8"))["faelle"]:
    pruefe(LI.listen_hash(f["eintrag"]) == f["hash"], "listen_hash wie in der Falldatei: %s" % f["hash"], LI.listen_hash(f["eintrag"]))
pruefe(LI.basis_aus([X, {"gruppe": "ohne Id"}, Y]) == {"sX": LI.listen_hash(X), "sY": LI.listen_hash(Y)}, "basis_aus: Id → Prüfwert, Einträge ohne Id fehlen")
KO.S = type("S", (), {})()
ex = lambda lb: json.loads(KO.extra_aus({"id": "a1", "art": "anlage", "felder": {}, "listenBasis": lb}) or "{}")
pruefe(ex({"steuer": ["sX"]}) == {"listenBasis": {"steuer": ["sX"]}}, "extra_aus: Id-Liste bleibt", ex({"steuer": ["sX"]}))
pruefe(ex({"steuer": {"sX": "20be1ba5"}}) == {"listenBasis": {"steuer": {"sX": "20be1ba5"}}}, "extra_aus: Prüfwerte bleiben")
pruefe(ex({"steuer": "x", "bereiche": ["g1"], "bla": 1}) == {}, "extra_aus: ungültige bzw. nicht je Id geführte Angaben werden nicht abgelegt", ex({"steuer": "x", "bereiche": ["g1"]}))
pruefe(ex({"steuer": {"sX": 5}, "bereiche": []}) == {}, "extra_aus: Prüfwert keine Zeichenkette → nicht abgelegt")
pruefe(ex({"steuer": ["sX"], "bereiche": ["g1"]}) == {"listenBasis": {"steuer": ["sX"]}}, "extra_aus: nur die gültigen Felder")
pruefe(ex({"geraeteliste": ["g1"]}) == {"listenBasis": {"geraeteliste": ["g1"]}}, "extra_aus: geraeteliste wird je Id geführt (Import & Zentrale 20.12.2026)")
pruefe(ex({"netz": {"n1": "20be1ba5"}}) == {"listenBasis": {"netz": {"n1": "20be1ba5"}}}, "extra_aus: netz wird je Id geführt (K2.1)")
pruefe(json.loads(KO.extra_aus({"id": "m1", "art": "mangel", "felder": {}, "listenBasis": {"steuer": ["sX"]}, "wiederherstellen": True})) == {"wiederherstellen": True},
       "extra_aus: listenBasis nur für die Art anlage")
hb = lambda *L: {e["id"]: LI.listen_hash(e) for e in L}

# ---------------- gekoppeltes Gerät: lokal_setzen hebt den Server-Stand (hub_basis) nicht an, solange eine Änderung mit listenBasis wartet
# (sonst übernähme der Server die wartende Liste später ganz, ein woanders angelegter Eintrag ginge verloren – Review P2.2)
import sqlite3
dbg = sqlite3.connect(":memory:"); dbg.row_factory = sqlite3.Row
dbg.executescript("""CREATE TABLE daten(id TEXT PRIMARY KEY, art TEXT, d TEXT, v INTEGER, fv TEXT, weg INTEGER, anlage TEXT, von TEXT, zeit TEXT);
CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT); INSERT INTO meta VALUES('seq','10');
CREATE TABLE hub_basis(id TEXT PRIMARY KEY, hv INTEGER NOT NULL);
CREATE TABLE hub_aus(n INTEGER PRIMARY KEY, id TEXT NOT NULL, art TEXT NOT NULL, felder TEXT NOT NULL, weg INTEGER NOT NULL DEFAULT 0, extra TEXT);""")
def _seq(d):
    n = int(d.execute("SELECT v FROM meta WHERE k='seq'").fetchone()[0]) + 1
    d.execute("UPDATE meta SET v=? WHERE k='seq'", (str(n),)); return n
KO.S.naechste_seq, KO.S.jetzt, KO.S._json = staticmethod(_seq), staticmethod(lambda: "2026-12-16T10:00:00"), staticmethod(lambda t, std: json.loads(t) if t else std)
dbg.execute("INSERT INTO daten VALUES('a7','anlage',?,5,'{}',0,'a7','x','')", (json.dumps({"name": "N", "steuer": [X, Y]}),))
dbg.execute("INSERT INTO hub_basis VALUES('a7', 3)")
dbg.execute("INSERT INTO hub_aus(id,art,felder,weg,extra) VALUES('a7','anlage',?,0,?)", (json.dumps({"steuer": [X, Y]}), json.dumps({"listenBasis": {"steuer": hb(X)}})))
KO.lokal_setzen(dbg, {"id": "a7", "art": "anlage", "v": 8, "weg": False, "d": {"name": "M", "steuer": [X, Z]}})
pruefe(dbg.execute("SELECT hv FROM hub_basis WHERE id='a7'").fetchone()[0] == 3, "lokal_setzen: hub_basis bleibt, solange eine Änderung mit listenBasis wartet")
dd = json.loads(dbg.execute("SELECT d FROM daten WHERE id='a7'").fetchone()[0])
pruefe(dd["steuer"] == [X, Y] and dd["name"] == "M", "lokal_setzen: wartende Liste bleibt, übrige Felder vom Server", dd)
dbg.execute("DELETE FROM hub_aus")
dbg.execute("INSERT INTO hub_aus(id,art,felder,weg,extra) VALUES('a7','anlage',?,0,NULL)", (json.dumps({"name": "lokal"}),))
KO.lokal_setzen(dbg, {"id": "a7", "art": "anlage", "v": 9, "weg": False, "d": {"name": "M", "steuer": [X, Z]}})
pruefe(dbg.execute("SELECT hv FROM hub_basis WHERE id='a7'").fetchone()[0] == 9, "lokal_setzen: ohne wartende listenBasis wie bisher angehoben")

U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    T, P = U.tok["tom"], U.tok["paula"]

    # ---------------- Ausgang: a1.steuer = [X]; beide Geräte kennen diesen Stand (basis)
    x = U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": U.hol(U.host, U.A, "a1")["v"], "felder": {"steuer": [X]}})
    b0 = x["ergebnisse"][0]["v"]
    # Gerät A (Tom) hängt Y an, Gerät B (Paula) offline mit derselben Basis Z
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b0, "felder": {"steuer": [X, Y]}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät A sendet [X, Y]", x)
    s, x = senden(U, P, {"id": "a1", "art": "anlage", "basis": b0, "felder": {"steuer": [X, Z]}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät B sendet [X, Z] mit derselben Basis", x)
    pruefe(sorted(ids(steuer(U))) == ["sX", "sY", "sZ"], "verschiedene Steuergruppen: beide bleiben erhalten (X, Y, Z)", steuer(U))
    pruefe(x["ergebnisse"][0]["konflikt"] == [] and konflikte(U, "a1") == [], "kein Konflikt, wenn verschiedene Einträge geändert wurden", (x, konflikte(U, "a1")))
    pruefe(sorted(ids(x["ergebnisse"][0]["d"]["steuer"])) == ["sX", "sY", "sZ"], "Antwort an Gerät B enthält die zusammengeführte Liste", x["ergebnisse"][0]["d"])

    # ---------------- Entferntes bleibt entfernt: A entfernt X, B hängt (mit Basis [X]) Y an
    x = U.sync(U.host, U.A, {"id": "a2", "art": "anlage", "basis": U.hol(U.host, U.A, "a2")["v"], "felder": {"steuer": [X]}})
    b1 = x["ergebnisse"][0]["v"]
    s, x = senden(U, U.A, {"id": "a2", "art": "anlage", "basis": b1, "felder": {"steuer": []}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät A entfernt X", x)
    s, x = senden(U, P, {"id": "a2", "art": "anlage", "basis": b1, "felder": {"steuer": [X, Y]}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät B hängt Y an", x)
    # Gerät B kannte X und schickt es unverändert mit, nachdem A entfernt hat: gleiche Id → Eintrag des Geräts gilt (wie im Entwurf festgelegt)
    pruefe(sorted(ids(steuer(U, "a2"))) == ["sX", "sY"], "später ankommendes Gerät mit X: Eintrag des Geräts gilt", steuer(U, "a2"))
    # Fall aus dem Plan: B hängt Y an (kommt zuerst an), A entfernt X (Basis [X]) → [Y]
    x = U.sync(U.host, U.A, {"id": "a3", "art": "anlage", "basis": U.hol(U.host, U.A, "a3")["v"], "felder": {"steuer": [X]}})
    b2 = x["ergebnisse"][0]["v"]
    s, x = senden(U, P, {"id": "a3", "art": "anlage", "basis": b2, "felder": {"steuer": [X, Y]}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät B hängt Y an (a3)", x)
    s, x = senden(U, U.A, {"id": "a3", "art": "anlage", "basis": b2, "felder": {"steuer": []}, "listenBasis": {"steuer": ["sX"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät A entfernt X (a3)", x)
    pruefe(ids(steuer(U, "a3")) == ["sY"], "Ergebnis [Y]: X bleibt entfernt, Y bleibt erhalten", steuer(U, "a3"))
    pruefe(not [k for k in konflikte(U, "a3") if k["feld"] == "steuer"], "Entfernen und Anhängen: kein Konflikt", konflikte(U, "a3"))

    # ---------------- dieselbe Steuergruppe auf zwei Geräten → spätere gewinnt, Konflikt je Id
    x = U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": U.hol(U.host, U.A, "a1")["v"], "felder": {"steuer": [X, Y]}})
    b3 = x["ergebnisse"][0]["v"]
    vor = len(konflikte(U, "a1"))
    XA, XB = dict(X, gruppe="Sirenen Halle"), dict(X, gruppe="Sirenen OG")
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b3, "felder": {"steuer": [XA, Y]}, "listenBasis": {"steuer": ["sX", "sY"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät A benennt X um", x)
    s, x = senden(U, P, {"id": "a1", "art": "anlage", "basis": b3, "felder": {"steuer": [XB, Y, Z]}, "listenBasis": {"steuer": ["sX", "sY"]}})
    pruefe(s == 200 and not x["fehler"], "Gerät B benennt X anders um und hängt Z an", x)
    L = steuer(U)
    pruefe(ids(L) == ["sX", "sY", "sZ"] and L[0]["gruppe"] == "Sirenen OG", "gleiche Id: Eintrag des späteren Geräts gilt", L)
    k = konflikte(U, "a1")[vor:]
    pruefe(len(k) == 1 and k[0]["feld"] == "steuer", "genau ein Konflikt (je Id), kein Konflikt des ganzen Felds zusätzlich", k)
    # K2.1: der Konflikt trägt nur den einen Eintrag (je Id), nicht die ganze Liste; „Verworfenen übernehmen“ setzt nur ihn ein
    pruefe(k and k[0]["verworfen"] == {"je_id": "sX", "aktion": "ersetzen", "eintrag": XA} and k[0]["behalten"] == {"je_id": "sX", "eintrag": XB},
           "Konflikt je Id: verworfen = Eintrag von Gerät A, behalten = Eintrag des Ergebnisses", k)
    pruefe(x["ergebnisse"][0]["konflikt"] == ["steuer"], "Antwort nennt den Konflikt im Feld steuer", x["ergebnisse"][0])
    # gleicher Inhalt bei gleicher Id: kein Konflikt
    b4 = U.hol(U.host, U.A, "a1")["v"]
    vor = len(konflikte(U, "a1"))
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b4, "felder": {"steuer": [XB, Y]}, "listenBasis": {"steuer": ["sX", "sY", "sZ"]}})
    s, x = senden(U, P, {"id": "a1", "art": "anlage", "basis": b4, "felder": {"steuer": [XB, Y, Z, dict(Z, id="sW")]}, "listenBasis": {"steuer": ["sX", "sY", "sZ"]}})
    pruefe(ids(steuer(U)) == ["sX", "sY", "sZ", "sW"] and len(konflikte(U, "a1")) == vor, "gleiche Einträge auf beiden Geräten: kein Konflikt", (steuer(U), konflikte(U, "a1")[vor:]))

    # ---------------- Review Focus 3: altes Gerät ohne listenBasis → wie bisher (spätere gewinnt, ganzer Konflikt), Status 200
    b5 = U.hol(U.host, U.A, "a1")["v"]
    vor = len(konflikte(U, "a1"))
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b5, "felder": {"steuer": [X]}, "listenBasis": {"steuer": ["sX", "sY", "sZ", "sW"]}})
    pruefe(s == 200 and not x["fehler"], "neues Gerät A ändert die Liste", x)
    s, x = senden(U, P, {"id": "a1", "art": "anlage", "basis": b5, "felder": {"steuer": [Y, Z]}})
    pruefe(s == 200 and not x["fehler"], "altes Gerät B ohne listenBasis: Status 200, kein Fehler", (s, x))
    pruefe(ids(steuer(U)) == ["sY", "sZ"], "altes Gerät: spätere Änderung gewinnt (ganze Liste)", steuer(U))
    k = konflikte(U, "a1")[vor:]
    pruefe(len(k) == 1 and ids(k[0]["verworfen"]) == ["sX"] and ids(k[0]["behalten"]) == ["sY", "sZ"], "altes Gerät: ganzer Konflikt wie bisher", k)

    # ---------------- Server unverändert seit basis: Liste des Geräts gilt (auch mit listenBasis), kein Konflikt
    b6 = U.hol(U.host, U.A, "a1")["v"]
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b6, "felder": {"steuer": [Z]}, "listenBasis": {"steuer": ["sY", "sZ"]}})
    pruefe(s == 200 and ids(steuer(U)) == ["sZ"], "ohne Änderung am Server: Liste des Geräts", steuer(U))

    # ---------------- ungültige listenBasis: wie altes Gerät, keine Ausnahme; andere Felder nicht je Id
    b7 = U.hol(U.host, U.A, "a1")["v"]
    U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": b7, "felder": {"steuer": [Z, Y], "netz": [{"id": "nA"}]}})
    for kaputt in ("x", {"steuer": "sZ"}, {"steuer": [1, None]}, {"steuer": [{"id": "sZ"}]}, None, [], {"steuer": ["sZ"] * 3000}):
        s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b7, "felder": {"steuer": [Z]}, "listenBasis": kaputt})
        pruefe(s == 200 and not x["fehler"], "ungültige listenBasis %r: Status 200" % (kaputt if not isinstance(kaputt, dict) or len(str(kaputt)) < 60 else "lang"), (s, x))
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b7, "felder": {"netz": [{"id": "nB"}]}, "listenBasis": {"netz": []}})
    pruefe(s == 200 and ids(U.hol(U.host, U.A, "a1")["d"]["netz"]) == ["nB", "nA"], "netz je Id (K2.1): nA kam nach der Basis am Server dazu → bleibt neben nB", U.hol(U.host, U.A, "a1")["d"].get("netz"))
    # Einträge ohne Id am Server: werden nicht doppelt angehängt (die Liste des Geräts ging von ihnen aus)
    b8 = U.hol(U.host, U.A, "a1")["v"]
    U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": b8, "felder": {"steuer": [Z, {"gruppe": "ohne Id"}]}})
    s, x = senden(U, T, {"id": "a1", "art": "anlage", "basis": b8, "felder": {"steuer": [Z, Y]}, "listenBasis": {"steuer": ["sZ"]}})
    pruefe(s == 200 and ids(steuer(U)) == ["sZ", "sY"], "Server-Einträge ohne Id werden nicht angehängt", steuer(U))

    # ---------------- Abgleichsdatei: listenBasis wirkt auch dort
    b9 = U.hol(U.host, U.A, "a1")["v"]
    U.sync(U.host, U.A, {"id": "a1", "art": "anlage", "basis": b9, "felder": {"steuer": [Z, Y, X]}})
    kennung = req(U.host, "/api/sync?seit=0", None, U.A)[1].get("kennung")
    s, x = req(U.host, "/api/abgleichsdatei", {"app": "BMA Servicebuch", "art": "abgleichsdatei", "kennung": kennung, "von": "Tablet",
                                               "aenderungen": [{"id": "a1", "art": "anlage", "basis": b9, "felder": {"steuer": [Z, dict(Y, id="sV")]}, "listenBasis": {"steuer": ["sZ", "sY"]}}]}, P)
    pruefe(s == 200 and x["uebernommen"] == 1, "Abgleichsdatei mit listenBasis eingelesen", x)
    pruefe(ids(steuer(U)) == ["sZ", "sV", "sX"], "Abgleichsdatei: Y entfernt, V neu, X (inzwischen am Server angelegt) bleibt", steuer(U))

    # ================ 3-Wege-Abgleich je Id (listenBasis mit Prüfwerten)
    nr = [0]

    def fall(start, *sendungen):
        """Neue Anlage mit steuer=start; sendungen = (Token, Liste, Basis-Einträge) in Ankunftsreihenfolge, alle mit derselben Basis.
        → (Ergebnisliste, neue Konflikte, letzte Antwort)"""
        nr[0] += 1; rid = "aw%d" % nr[0]
        b = U.sync(U.host, U.A, {"id": rid, "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ %s" % rid, "steuer": start}})["ergebnisse"][0]["v"]
        x = None
        for tok, L, basis in sendungen:
            s_, x = senden(U, tok, {"id": rid, "art": "anlage", "basis": b, "felder": {"steuer": L}, "listenBasis": {"steuer": hb(*basis)}})
            assert s_ == 200 and not x["fehler"], (s_, x)
        return steuer(U, rid), konflikte(U, rid), x

    XA, XB = dict(X, gruppe="Sirenen Halle"), dict(X, gruppe="Sirenen OG")
    # verschiedene Einträge angelegt: beide bleiben
    L, k, x = fall([X], (T, [X, Y], [X]), (P, [X, Z], [X]))
    pruefe(ids(L) == ["sX", "sZ", "sY"] and not k, "3-Wege: nur am Gerät neu → angelegt; nur am Server, nicht in der Basis → bleibt", (L, k))
    # A entfernt X, B hängt Y an (X unverändert): in beiden Reihenfolgen [Y]
    L, k, x = fall([X], (U.A, [], [X]), (P, [X, Y], [X]))
    pruefe(ids(L) == ["sY"] and not k, "3-Wege: A entfernt X, danach B mit unverändertem X und neuem Y → [Y]", (L, k))
    L, k, x = fall([X], (P, [X, Y], [X]), (U.A, [], [X]))
    pruefe(ids(L) == ["sY"] and not k, "3-Wege: erst B (Y angehängt), dann A entfernt X → [Y]", (L, k))
    # am Gerät unverändert, am Server umbenannt → Fassung des Servers, kein Konflikt
    L, k, x = fall([X], (T, [XA], [X]), (P, [X, Z], [X]))
    pruefe(L == [XA, Z] and not k, "3-Wege: am Gerät unverändert → Fassung des Servers (Umbenennung bleibt), kein Konflikt", (L, k))
    pruefe(x["ergebnisse"][0]["d"]["steuer"] == [XA, Z] and x["ergebnisse"][0]["konflikt"] == [], "… Antwort an das Gerät mit der Fassung des Servers", x["ergebnisse"][0])
    # beide benennen um → Gerät gewinnt, Konflikt je Id mit der Fassung des Servers
    L, k, x = fall([X, Y], (T, [XA, Y], [X, Y]), (P, [XB, Y], [X, Y]))
    pruefe(L == [XB, Y] and len(k) == 1 and k[0]["verworfen"] == {"je_id": "sX", "aktion": "ersetzen", "eintrag": XA} and k[0]["behalten"] == {"je_id": "sX", "eintrag": XB},
           "3-Wege: beide ändern denselben Eintrag → späteres Gerät gewinnt, ein Konflikt je Id (nur dieser Eintrag)", (L, k))
    pruefe(x["ergebnisse"][0]["konflikt"] == ["steuer"], "… Antwort nennt den Konflikt", x["ergebnisse"][0])
    # Gerät ändert, Server hat den Eintrag nicht geändert (nur Y angehängt) → Gerät gewinnt, kein Konflikt
    L, k, x = fall([X], (T, [X, Y], [X]), (P, [XB], [X]))
    pruefe(L == [XB, Y] and not k, "3-Wege: nur das Gerät ändert den Eintrag → Gerät gewinnt ohne Konflikt", (L, k))
    # am Server entfernt, Gerät unverändert → bleibt entfernt; Gerät geändert → bleibt mit Konflikt
    L, k, x = fall([X, Y], (U.A, [Y], [X, Y]), (P, [X, Y, Z], [X, Y]))
    pruefe(ids(L) == ["sY", "sZ"] and not k, "3-Wege: am Server entfernt, am Gerät unverändert → bleibt entfernt", (L, k))
    L, k, x = fall([X, Y], (U.A, [Y], [X, Y]), (P, [XB, Y], [X, Y]))
    pruefe(L == [XB, Y] and len(k) == 1 and k[0]["verworfen"] == {"je_id": "sX", "aktion": "entfernen", "eintrag": None} and k[0]["behalten"] == {"je_id": "sX", "eintrag": XB},
           "3-Wege: am Server entfernt, am Gerät geändert → bleibt, Konflikt (verworfen = Entfernen)", (L, k))
    # am Gerät entfernt, am Server geändert → bleibt entfernt, Konflikt (verworfen = mit der Fassung des Servers)
    L, k, x = fall([X, Y], (T, [XA, Y], [X, Y]), (P, [Y], [X, Y]))
    pruefe(L == [Y] and len(k) == 1 and k[0]["verworfen"] == {"je_id": "sX", "aktion": "anhaengen", "eintrag": XA} and k[0]["behalten"] == {"je_id": "sX", "eintrag": None},
           "3-Wege: am Gerät entfernt, am Server geändert → entfernt, Konflikt (verworfen = Fassung des Servers)", (L, k))
    # am Gerät entfernt, am Server unverändert → entfernt, kein Konflikt
    L, k, x = fall([X, Y], (T, [X, Y, Z], [X, Y]), (P, [Y], [X, Y]))
    pruefe(ids(L) == ["sY", "sZ"] and not k, "3-Wege: am Gerät entfernt, am Server unverändert → entfernt", (L, k))
    # beide legen dieselbe Id unabhängig an (nicht in der Basis): Gerät gewinnt, Konflikt bei Abweichung
    L, k, x = fall([], (T, [XA], []), (P, [XB], []))
    pruefe(L == [XB] and len(k) == 1 and k[0]["verworfen"]["eintrag"] == XA, "3-Wege: dieselbe Id auf beiden Seiten neu → Gerät gewinnt, Konflikt", (L, k))
    # ---------------- K2.1: Netzteile je Id – zwei Geräte ändern verschiedene Netzteile: beides bleibt; dasselbe: ein Konflikt je Id
    NA, NB = {"id": "nA", "ort": "UV 1", "typ": "ESSER 80"}, {"id": "nB", "ort": "UV 2", "typ": "ESSER 80"}
    nr[0] += 1; rid = "an%d" % nr[0]
    b = U.sync(U.host, U.A, {"id": rid, "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ %s" % rid, "netz": [NA, NB]}})["ergebnisse"][0]["v"]
    senden(U, T, {"id": rid, "art": "anlage", "basis": b, "felder": {"netz": [dict(NA, ort="UV 1 neu"), NB]}, "listenBasis": {"netz": hb(NA, NB)}})
    senden(U, P, {"id": rid, "art": "anlage", "basis": b, "felder": {"netz": [NA, dict(NB, typ="ESSER 120")]}, "listenBasis": {"netz": hb(NA, NB)}})
    N = U.hol(U.host, U.A, rid)["d"]["netz"]
    pruefe(N == [dict(NA, ort="UV 1 neu"), dict(NB, typ="ESSER 120")] and not konflikte(U, rid), "Netzteile je Id: verschiedene Netzteile auf zwei Geräten geändert → beides bleibt, kein Konflikt", (N, konflikte(U, rid)))
    b = U.hol(U.host, U.A, rid)["v"]; cur = U.hol(U.host, U.A, rid)["d"]["netz"]
    senden(U, T, {"id": rid, "art": "anlage", "basis": b, "felder": {"netz": [dict(cur[0], typ="X1"), cur[1]]}, "listenBasis": {"netz": hb(*cur)}})
    senden(U, P, {"id": rid, "art": "anlage", "basis": b, "felder": {"netz": [dict(cur[0], typ="X2"), cur[1]]}, "listenBasis": {"netz": hb(*cur)}})
    k = konflikte(U, rid)
    pruefe(len(k) == 1 and k[0]["feld"] == "netz" and k[0]["verworfen"]["je_id"] == "nA" and k[0]["verworfen"]["eintrag"]["typ"] == "X1",
           "Netzteile je Id: dasselbe Netzteil → ein Konflikt mit nur diesem Eintrag", k)
    # ---------------- Import & Zentrale (20.12.2026): Geräteliste je Id – Zentrale und Baugruppe auf zwei Geräten geändert
    GA = {"id": "gA", "kat": "zentrale", "unterart": "Zentrale", "bez": "BMZ", "typ": "B8-SCU-2", "znr": "1", "haupt": True}
    GB = {"id": "gB", "kat": "zentrale", "unterart": "Baugruppe", "bez": "Ringmodul", "typ": "B8-DXI2", "znr": "1", "steckplatz": "3", "sn": "123"}
    nr[0] += 1; rid = "an%d" % nr[0]
    b = U.sync(U.host, U.A, {"id": rid, "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ %s" % rid, "geraeteliste": [GA, GB]}})["ergebnisse"][0]["v"]
    senden(U, T, {"id": rid, "art": "anlage", "basis": b, "felder": {"geraeteliste": [dict(GA, sw="5.2"), GB]}, "listenBasis": {"geraeteliste": hb(GA, GB)}})
    senden(U, P, {"id": rid, "art": "anlage", "basis": b, "felder": {"geraeteliste": [GA, dict(GB, sn="456")]}, "listenBasis": {"geraeteliste": hb(GA, GB)}})
    GL = U.hol(U.host, U.A, rid)["d"]["geraeteliste"]
    pruefe(GL == [dict(GA, sw="5.2"), dict(GB, sn="456")] and not konflikte(U, rid), "Geräteliste je Id: Zentrale und Baugruppe auf zwei Geräten geändert → beides bleibt", (GL, konflikte(U, rid)))
    # Prüfwert keine Zeichenkette → wie altes Gerät, Status 200
    s, x = senden(U, T, {"id": "aw1", "art": "anlage", "basis": 1, "felder": {"steuer": [X]}, "listenBasis": {"steuer": {"sX": 5}}})
    pruefe(s == 200 and not x["fehler"], "ungültige Prüfwerte: Status 200", x)

    print("listenBasis: %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
finally:
    U.ende()
sys.exit(1 if fehler else 0)
