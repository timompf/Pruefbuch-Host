"""Servertests P2.2 (Auftrag 15.12.2026, Festlegung 1): `anlage.steuer` wird je Id zusammengeführt (`listenBasis` neben den Feldern).
Zwei Geräte ändern offline verschiedene Steuergruppen → beide bleiben; dieselbe Gruppe → das spätere Gerät gewinnt, die andere Fassung als
Konflikt je Id; Entferntes bleibt entfernt; alte Geräte ohne `listenBasis` wie bisher (spätere Änderung gewinnt, ganzer Konflikt), ohne Ausnahme.
Aufruf: python tests/server_test_listen.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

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
    # „Verworfenen übernehmen“ setzt das ganze Feld: der Konflikt trägt daher die Liste, in der nur dieser Eintrag die verworfene Fassung hat
    pruefe(k and [e.get("gruppe") for e in k[0]["verworfen"]] == ["Sirenen Halle", "Blitzleuchten", "Lüftung"]
           and [e.get("gruppe") for e in k[0]["behalten"]] == ["Sirenen OG", "Blitzleuchten", "Lüftung"],
           "Konflikt: verworfen = Liste mit dem Eintrag von Gerät A, behalten = Ergebnis", k)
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
    pruefe(s == 200 and ids(U.hol(U.host, U.A, "a1")["d"]["netz"]) == ["nB"], "netz wird (noch) nicht je Id zusammengeführt", U.hol(U.host, U.A, "a1")["d"].get("netz"))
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

    print("listenBasis: %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
finally:
    U.ende()
sys.exit(1 if fehler else 0)
