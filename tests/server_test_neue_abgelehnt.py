"""Neuer Eintrag, den der Server als Ganzes ablehnt (30.12.2026): Er steht vollständig unter Konflikte; ab Projektleiter lässt er sich übernehmen oder
verwerfen. Gilt für Browser, gekoppeltes Gerät und Abgleichsdatei. Nur erfundene Testdaten. Aufruf: python tests/server_test_neue_abgelehnt.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, warte

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:500])


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    A, T, P = U.A, U.tok["tom"], U.tok["paula"]

    def liste(tok=A, ds=None):
        L = req(U.host, "/api/konflikte", None, tok)[1]["liste"]
        return [z for z in L if ds is None or z["datensatz"] == ds]

    def rechte(login, r):
        s, x = req(U.host, "/api/benutzer/" + U.id[login], {"rechte": r}, A, "PUT"); assert s == 200, x

    def neu(tok, rid, art, felder, **mehr):
        return U.sync(U.host, tok, dict({"id": rid, "art": art, "basis": 0, "felder": felder}, **mehr))

    # ---- Browser: Tätigkeit fehlt (403)
    rechte("tom", {"taetig": ["wartung"]})
    viele = {"m_%d" % i: {"1": {"e": "ok"}} for i in range(260)}
    x = neu(T, "e1", "einsatz", dict(viele, anlage="a1", art="stoerung", titel="Störung Halle", bericht="Leitung geprüft", techniker="Tom Tech"))
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 403 and x["fehler"][0].get("aufgehoben") is True, "abgelehnt, mit Kennzeichen „aufgehoben“", x["fehler"])
    L = liste(ds="e1")
    pruefe(len(L) == 1 and L[0]["feld"] == "_neu" and L[0]["neu"] is True and L[0]["art"] == "einsatz" and L[0]["von"] == "Tom Tech", "eine Zeile „neuer Eintrag“", [dict(z, verworfen="") for z in L])
    f = json.loads(L[0]["verworfen"]) if L else {}
    pruefe(f.get("bericht") == "Leitung geprüft" and len(f) == 265, "alle Felder aufgehoben, auch über 200", len(f))
    pruefe(L and "nicht freigegeben" in json.loads(L[0]["behalten"]), "Grund steht dabei", L and L[0]["behalten"])
    x = neu(T, "e1", "einsatz", {"bericht": "Leitung erneuert"})
    L = liste(ds="e1"); f = json.loads(L[0]["verworfen"])
    pruefe(len(L) == 1 and f["bericht"] == "Leitung erneuert" and f["titel"] == "Störung Halle", "erneut gesendet: dieselbe Zeile ergänzt", len(L))
    pruefe(not [z for z in req(U.host, "/api/konflikte?marken=1", None, T)[1]["liste"] if z["datensatz"] == "e1"], "keine Marke an Feldern")
    s, _ = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, T)
    pruefe(s == 403 and U.hol(U.host, A, "e1").get("fehlt"), "Techniker darf nicht übernehmen", s)
    s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, P)
    r = U.hol(U.host, A, "e1")
    pruefe(s == 200 and r.get("d", {}).get("bericht") == "Leitung erneuert" and r["d"]["techniker"] == "Tom Tech" and "m_259" in r["d"], "Projektleiterin übernimmt: Eintrag ist am Server", (s, x))
    pruefe(not liste(ds="e1"), "Konflikt erledigt")
    s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, P)
    pruefe(s == 409, "zweites Übernehmen: schon erledigt", (s, x))

    # ---- 400: Aufgabe ohne Auftrag; Verwerfen
    x = neu(T, "au1", "aufgabe", {"titel": "Sockel tauschen", "anlage": "a1"})
    L = liste(ds="au1")
    pruefe(x["fehler"][0]["code"] == 400 and len(L) == 1, "Aufgabe ohne Auftrag aufgehoben", x["fehler"])
    s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, P)
    pruefe(s == 400 and "Auftrag" in x["fehler"] and len(liste(ds="au1")) == 1, "Übernehmen nicht möglich: Grund genannt, bleibt in der Liste", (s, x))
    s, _ = req(U.host, "/api/konflikte/%d" % L[0]["id"], None, P, "POST")
    pruefe(s == 200 and not liste(ds="au1") and U.hol(U.host, A, "au1").get("fehlt"), "verworfen: nichts angelegt")

    # ---- Reihenfolge: erst der Auftrag, dann was daran hängt
    x = neu(T, "auf9", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-9", "titel": "Neuer Auftrag", "status": "Beauftragt"})
    x = neu(T, "e9", "einsatz", {"anlage": "a1", "art": "stoerung", "auftrag": "auf9", "titel": "Teil 1"})
    s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % liste(ds="e9")[0]["id"], {}, P)
    pruefe(s == 409 and "Auftrag" in x["fehler"], "zuerst den Auftrag übernehmen", (s, x))
    s1, x1 = req(U.host, "/api/konflikte/%d/uebernehmen" % liste(ds="auf9")[0]["id"], {}, P)
    s2, x2 = req(U.host, "/api/konflikte/%d/uebernehmen" % liste(ds="e9")[0]["id"], {}, P)
    pruefe((s1, s2) == (200, 200), "Auftrag, dann Einsatz übernommen", (x1, x2))

    # ---- Eintrag kam inzwischen doch an: nur fehlende Felder ergänzen
    neu(T, "e2", "einsatz", {"anlage": "a1", "art": "stoerung", "titel": "alt", "bericht": "vom Techniker"})
    neu(A, "e2", "einsatz", {"anlage": "a1", "art": "stoerung", "titel": "neu"})
    L = liste(ds="e2")
    pruefe(len(L) == 1 and L[0]["neu"] is False, "Zeile bleibt offen, Eintrag vorhanden", L)
    s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, P)
    d = U.hol(U.host, A, "e2")["d"]
    pruefe(s == 200 and d["titel"] == "neu" and d["bericht"] == "vom Techniker", "vorhandene Werte bleiben, fehlende kommen dazu", d)

    # ---- Sicht: Projektleiterin mit eingeschränkter Sicht
    rechte("bob", {"taetig": ["wartung"]})
    neu(U.tok["bob"], "e3", "einsatz", {"anlage": "a3", "art": "stoerung", "titel": "Lager"})
    neu(T, "e4", "einsatz", {"anlage": "a1", "art": "stoerung", "titel": "Halle"})
    i3 = liste(ds="e3")[0]["id"]
    rechte("paula", {"anlagen": ["a1"]})
    pruefe(not liste(P, "e3") and len(liste(P, "e4")) == 1, "eingeschränkte Sicht: nur eigene Anlagen", liste(P))
    for weg in ("/uebernehmen", ""):
        s, x = req(U.host, "/api/konflikte/%d%s" % (i3, weg), {}, P)
        pruefe(s in (403, 404) and len(liste(ds="e3")) == 1, "fremder Eintrag: weder übernehmen noch verwerfen", (weg, s, x))
    rechte("paula", {})

    # ---- nichts aufheben: neu und gleich gelöscht, Löschantrag, unbekannte Art
    vor = len(liste())
    neu(T, "x1", "einsatz", {"anlage": "a1", "art": "stoerung"}, weg=True)
    neu(T, "x2", "gibtsnicht", {"titel": "x"})
    neu(T, "x3", "loeschantrag", {"grund": "x"})
    pruefe(len(liste()) == vor, "gelöschte, unbekannte und Löschanträge werden nicht aufgehoben", liste()[:3])

    # ---- Abgleichsdatei
    s, x = req(U.host, "/api/abgleichsdatei", {"art": "abgleichsdatei", "von": "Bob Bau", "aenderungen": [{"id": "d1", "art": "aufgabe", "basis": 0, "felder": {"titel": "aus Datei", "anlage": "a1"}}]}, A)
    pruefe(s == 200 and len(liste(ds="d1")) == 1, "Abgleichsdatei: aufgehoben", (s, x))

    # ---- gekoppeltes Gerät: am Gerät schon abgelehnt → der Server hebt auf, nach dem Übernehmen kommt der Eintrag auf das Gerät
    G = U.koppeln("laptop", "tom"); g = U.url("laptop"); U.jetzt("laptop", G)
    x = U.sync(g, G, {"id": "g1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "art": "stoerung", "titel": "vom Laptop"}})
    pruefe(x["fehler"] and x["fehler"][0].get("aufgehoben") is True, "Gerät lehnt ab, hebt auf", x)
    U.jetzt("laptop", G); warte(lambda: liste(ds="g1"), 20)
    L = liste(ds="g1")
    pruefe(len(L) == 1 and L[0]["feld"] == "_neu" and "Tom Tech" in L[0]["von"], "Gerät: Eintrag liegt am Server unter Konflikte", L)
    if L:
        s, x = req(U.host, "/api/konflikte/%d/uebernehmen" % L[0]["id"], {}, P)
        U.jetzt("laptop", G)
        pruefe(s == 200 and warte(lambda: (U.hol(g, G, "g1").get("d") or {}).get("titel") == "vom Laptop", 20), "nach dem Übernehmen auf dem Gerät", (s, x))
finally:
    U.ende()
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
