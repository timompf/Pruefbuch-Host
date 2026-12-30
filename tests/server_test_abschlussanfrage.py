"""Servertests – Abschluss einer Inbetriebnahme beim Projektleiter anfragen (30.12.2026, Entwurf 2026-12-30-ibn-abschluss-anfrage-design.md).
Aufruf: python tests/server_test_abschlussanfrage.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


Z = "2026-12-30 15:40:00"
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    for login, name, rolle in (("mia", "Mia Montage", "Monteur"), ("max", "Max Mustermonteur", "Monteur"), ("pl", "Petra Leitung", "Projektleiter")):
        st, x = req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": rolle, "passwort": "start12345"}, U.A)
        assert st == 200, (st, x)
        t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]
        req(U.host, "/api/passwort", {"alt": "start12345", "neu": login + "geheim12"}, t)
        U.tok[login] = req(U.host, "/api/anmelden", {"login": login, "passwort": login + "geheim12"})[1]["token"]; U.id[login] = x.get("id")

    def aend(wer, rid, felder, art="pruefung", basis=999999):
        st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": basis, "felder": felder}]}, U.tok[wer])
        f = (x or {}).get("fehler") or []
        return f[0]["code"] if f else st

    def hol(rid):
        return next(e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"] if e["id"] == rid)

    def konflikte(rid):
        return [k for k in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if k["datensatz"] == rid]

    def neu(rid, art="Inbetriebnahme", **mehr):
        aend("admin", "an_" + rid, {"objekt": "o1", "typ": "BMA", "name": "Halle " + rid, "anr": rid}, "anlage", 0)
        assert aend("admin", rid, dict({"anlage": "an_" + rid, "art": art, "datum": "2026-12-30", "tage": ["2026-12-30"], "techniker": ["Mia Montage"], "status": "laufend"}, **mehr), basis=0) == 200

    def frage(i="q1", von="Mia Montage", **m):
        return {"ab_anfrage": dict({"id": i, "zeit": Z, "von": von, "hinweis": "Lüftung fehlt", "offen": ["4 Prüfpunkte"]}, **m)}

    def antwort(art, zu="q1", hinweis="", von="x"):
        return {"ab_antwort": {"zu": zu, "art": art, "von": von, "zeit": Z, "hinweis": hinweis}}

    def ist_offen(d):
        return d["status"] == "laufend" and bool(d.get("ab_anfrage")) and (d.get("ab_antwort") or {}).get("zu") != d["ab_anfrage"]["id"]

    # ---- anfragen, zurückgeben, erneut anfragen, abschließen
    neu("a")
    pruefe(aend("mia", "a", dict(frage(von="Wer anders"), ergebnis="ok")) == 200 and ist_offen(hol("a")), "Monteur fragt an", hol("a"))
    pruefe(hol("a")["ab_anfrage"]["von"] == "Mia Montage" and not hol("a").get("ab_geaendert"), "der Name kommt vom Konto", hol("a"))
    pruefe(aend("mia", "a", antwort("zurueck", hinweis="x")) == 403 and aend("tom", "a", antwort("zurueck", hinweis="x")) == 403 and ist_offen(hol("a")), "Monteur und Techniker geben nichts zurück")
    pruefe(aend("pl", "a", antwort("zurueck")) == 400, "Zurückgeben ohne Bemerkung: 400")
    pruefe(aend("pl", "a", antwort("zurueck", hinweis="Melder 7/2")) == 200 and hol("a")["ab_antwort"]["von"] == "Petra Leitung" and not ist_offen(hol("a")), "Projektleiter gibt zurück", hol("a"))
    pruefe(aend("mia", "a", antwort("zurueckgezogen")) == 200 and hol("a")["ab_antwort"]["art"] == "zurueck" and not konflikte("a"), "die erste Antwort gilt, ohne Konflikt", hol("a")["ab_antwort"])
    pruefe(aend("mia", "a", frage("q2")) == 200 and ist_offen(hol("a")), "erneut angefragt")
    pruefe(aend("pl", "a", {"status": "abgeschlossen", "abgeschlossen": Z}) == 200, "Projektleiter schließt ab")
    d = hol("a"); pruefe(d["status"] == "abgeschlossen" and d["ab_antwort"]["art"] == "abgeschlossen" and d["ab_antwort"]["zu"] == "q2" and d["ab_antwort"]["von"] == "Petra Leitung" and d["ab_anfrage"]["von"] == "Mia Montage", "es bleibt stehen, wer angefragt und wer abgeschlossen hat", d)
    # ---- Rücknahme kommt zu spät
    pruefe(aend("mia", "a", antwort("zurueckgezogen", "q2")) == 200 and hol("a")["status"] == "abgeschlossen" and hol("a")["ab_antwort"]["art"] == "abgeschlossen", "Rücknahme nach dem Abschluss: der Abschluss gilt")
    pruefe((hol("a").get("ab_spaet") or {}).get("von") == "Mia Montage" and not konflikte("a"), "Hinweis für den Monteur, kein Konflikt", hol("a").get("ab_spaet"))
    pruefe(aend("max", "a", frage("q9")) == 200 and hol("a")["ab_anfrage"]["id"] == "q2" and hol("a")["ab_spaet"]["von"] == "Max Mustermonteur", "Anfrage nach dem Abschluss: ebenso")

    # ---- zurückziehen
    neu("z"); aend("mia", "z", frage())
    pruefe(aend("max", "z", antwort("zurueckgezogen")) == 403 and ist_offen(hol("z")), "ein anderer Monteur zieht nicht zurück")
    pruefe(aend("mia", "z", antwort("zurueckgezogen")) == 200 and not ist_offen(hol("z")), "Monteur zieht zurück")
    aend("mia", "z", frage("q2")); pruefe(aend("tom", "z", antwort("zurueckgezogen", "q2")) == 200 and not ist_offen(hol("z")), "wer selbst abschließen darf, zieht zurück")
    aend("mia", "z", frage("q3")); pruefe(aend("pl", "z", antwort("zurueck", "q1", "alt")) == 200 and ist_offen(hol("z")), "Antwort auf eine frühere Anfrage zählt nicht")

    # ---- Ergebnisse nach der Anfrage
    neu("g"); aend("mia", "g", dict(frage(), i_a={"p": {"e": "OK"}}))
    pruefe(aend("max", "g", {"i_a": {"p": {"e": "OK"}, "q": {"e": "OK"}}}) == 200 and hol("g")["ab_geaendert"]["von"] == "Max Mustermonteur" and "q" in hol("g")["i_a"], "Ergebnisse eines zweiten Geräts bleiben, mit Vermerk", hol("g"))
    pruefe(aend("max", "g", {"ab_geaendert": None, "ab_spaet": {"von": "x"}}) == 200 and hol("g").get("ab_geaendert") and not hol("g").get("ab_spaet"), "den Vermerk setzt nur der Server")
    aend("mia", "g", antwort("zurueckgezogen")); aend("mia", "g", frage("q2")); pruefe(not hol("g").get("ab_geaendert") and ist_offen(hol("g")), "neue Anfrage: Vermerk weg", hol("g"))
    aend("pl", "g", {"bem": "ergänzt"}); pruefe(not hol("g").get("ab_geaendert"), "Änderungen des Projektleiters zählen nicht")

    # ---- ältere Geräteversion: aus dem Abschluss wird eine Anfrage
    neu("v"); AB = {"status": "abgeschlossen", "abgeschlossen": Z, "neueMaengel": ["m1"], "planstand": {"x": 1}, "ergebnis": "gut"}
    pruefe(aend("mia", "v", AB) == 200, "Abschluss eines Kontos „auf Anfrage“ wird angenommen"); d = hol("v")
    pruefe(ist_offen(d) and d["ergebnis"] == "gut" and not d.get("abgeschlossen") and not d.get("neueMaengel") and not d.get("planstand") and d["ab_anfrage"]["von"] == "Mia Montage", "und wird zur Anfrage", d)
    i = d["ab_anfrage"]["id"]; aend("mia", "v", AB); pruefe(hol("v")["ab_anfrage"]["id"] == i, "zweimal gesendet: dieselbe Anfrage")
    aend("admin", "an_n", {"objekt": "o1", "typ": "BMA", "name": "N", "anr": "N"}, "anlage", 0)
    req(U.host, "/api/benutzer/" + U.id["mia"], {"rechte": {"taetig": ["inbetriebnahme"], "taetigV": 4}}, U.A, "PUT")
    pruefe(aend("mia", "n", dict(AB, anlage="an_n", art="Inbetriebnahme", datum="2026-12-30"), basis=0) == 200 and ist_offen(hol("n")), "ohne Verbindung begonnen und abgeschlossen: ebenso", hol("n"))
    neu("ab"); aend("admin", "ab", {"status": "abgebrochen", "abgebrochen": {"grund": "g", "zeit": Z, "von": "Ada Admin"}})
    W = {"abgebrochen": None, "abbrueche": [{"grund": "g", "zeit": Z, "von": "Ada Admin", "weiterVon": "Mia Montage", "weiterZeit": Z}]}
    pruefe(aend("mia", "ab", dict(AB, **W)) == 200 and ist_offen(hol("ab")), "ohne Verbindung fortgesetzt und abgeschlossen: ebenso", hol("ab"))
    for rid, art in (("mt", "Meldertausch"), ("wa", "Wartung")):
        neu(rid, art); pruefe(aend("mia", rid, {"status": "abgeschlossen", "abgeschlossen": Z}) == 200 and hol(rid)["status"] == "abgeschlossen", art + ": der Monteur schließt selbst ab")
    neu("ti"); pruefe(aend("tom", "ti", AB) == 200 and hol("ti")["status"] == "abgeschlossen", "Techniker schließt selbst ab")

    # ---- Recht je Rolle und Konto
    aend("admin", "rollenrechte", {"Techniker": {"abschluss": "anfrage"}}, "einstellung", 0)
    neu("r1"); aend("tom", "r1", AB); pruefe(ist_offen(hol("r1")), "Rolle Techniker auf „Anfrage“ gestellt")
    req(U.host, "/api/benutzer/" + U.id["mia"], {"rechte": {"abschluss": "selbst"}}, U.A, "PUT")
    neu("r2"); aend("mia", "r2", AB); pruefe(hol("r2")["status"] == "abgeschlossen", "Konto auf „selbst“ gestellt")
    req(U.host, "/api/benutzer/" + U.id["mia"], {"rechte": {}}, U.A, "PUT")

    # ---- Abbruch beantwortet die Anfrage; nach dem Fortsetzen ist sie nicht wieder offen
    neu("x"); aend("mia", "x", frage()); aend("pl", "x", {"status": "abgebrochen", "abgebrochen": {"grund": "g", "zeit": Z, "von": "Petra Leitung"}})
    pruefe(hol("x")["ab_antwort"]["art"] == "abgebrochen", "abgebrochen: die Anfrage entfällt")
    aend("tom", "x", dict(W, status="laufend", abbrueche=[dict(W["abbrueche"][0], von="Petra Leitung")])); pruefe(hol("x")["status"] == "laufend" and not ist_offen(hol("x")), "fortgesetzt: keine alte Anfrage", hol("x"))

    # ---- Ungültiges
    neu("u")
    for t, f in (("kein Objekt", {"ab_anfrage": "x"}), ("ohne Kennung", {"ab_anfrage": {"zeit": Z}}), ("zu langer Hinweis", frage(hinweis="x" * 2001)), ("offen ist Text", frage(offen="x")), ("unbekannte Antwort", {"ab_antwort": {"zu": "q1", "art": "ja"}})):
        c = aend("mia", "u", f); pruefe(c == 400, t + ": 400", c)
    neu("um", "Meldertausch"); aend("mia", "um", frage()); pruefe(not hol("um").get("ab_anfrage"), "andere Arten kennen keine Anfrage")
finally:
    U.ende()
print("%d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
