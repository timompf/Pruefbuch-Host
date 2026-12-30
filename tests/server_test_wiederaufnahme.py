"""Servertests – abgebrochene Inbetriebnahme, Meldertausch und Anlagenänderung wieder aufnehmen (30.12.2026): erlaubt ist nur der Wechsel mit einem
neuen Eintrag in „abbrueche“, mit denselben Sperren wie in web/js/wiederaufnahme.js; sonst bleibt „abgebrochen“ unveränderlich.
Aufruf: python tests/server_test_wiederaufnahme.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


AB = {"grund": "Melder fehlen", "zeit": "2026-12-30T09:40:00", "von": "Tom Tech"}
WEITER = dict(AB, weiterVon="Tom Tech", weiterZeit="2026-12-30T10:00:00")
WIEDER = {"status": "laufend", "abgebrochen": None, "abbrueche": [WEITER]}
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))

    def aend(wer, rid, felder, art="pruefung", basis=999999, weg=False):
        st, x = req(U.host, "/api/sync", {"aenderungen": [dict({"id": rid, "art": art, "basis": basis, "felder": felder}, **({"weg": True} if weg else {}))]}, U.tok[wer])
        f = (x or {}).get("fehler") or []
        return f[0]["code"] if f else st

    def hol(rid):
        return next(e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"] if e["id"] == rid)

    def neu(rid, art="Inbetriebnahme", anlage=None, **mehr):
        """abgebrochener Vorgang an einer eigenen Anlage"""
        an = anlage or "an_" + rid
        if not anlage:
            aend("admin", an, {"objekt": "o1", "typ": "BMA", "name": "Halle " + rid, "anr": rid}, "anlage", 0)
        assert aend("admin", rid, dict({"anlage": an, "art": art, "datum": "2026-12-30", "tage": ["2026-12-30"], "techniker": ["Tom Tech"], "status": "laufend", "i_dok": {"plan": {"e": "OK"}}}, **mehr), basis=0) == 200
        assert aend("admin", rid, {"status": "abgebrochen", "abgebrochen": AB}) == 200
        return an

    for i, art in enumerate(("Inbetriebnahme", "Meldertausch", "Anlagenänderung")):
        rid = "ok%d" % i; neu(rid, art)
        pruefe(aend("tom", rid, WIEDER) == 200 and hol(rid)["status"] == "laufend", art + ": fortsetzen erlaubt", hol(rid).get("status"))
        d = hol(rid)
        pruefe(not d.get("abgebrochen") and d["abbrueche"] == [WEITER] and d["i_dok"] == {"plan": {"e": "OK"}}, art + ": Abbruch steht im Verlauf, Eingaben sind da", d)
        pruefe(aend("tom", rid, {"i_dok": {"plan": {"e": "Nicht OK"}}}) == 200, art + ": danach wieder änderbar")
    pruefe(aend("tom", "ok0", {"status": "abgebrochen", "abgebrochen": dict(AB, zeit="2026-12-30T11:00:00")}) == 200
           and aend("tom", "ok0", {"status": "laufend", "abgebrochen": None, "abbrueche": [WEITER, dict(WEITER, zeit="2026-12-30T11:00:00")]}) == 200, "zweimal abbrechen und fortsetzen")

    # ---- „abgebrochen“ bleibt sonst unveränderlich
    neu("zu")
    for t, f in (("nur Status", {"status": "laufend"}), ("Eingaben eines Geräts, das den Abbruch nicht kennt", {"i_dok": {"plan": {"e": "x"}}}),
                 ("ohne neuen Eintrag", {"status": "laufend", "abgebrochen": None, "abbrueche": []}),
                 ("falscher Grund", dict(WIEDER, abbrueche=[dict(WEITER, grund="anders")])), ("ohne Name", dict(WIEDER, abbrueche=[AB])),
                 ("Abbruch nicht geleert", {"status": "laufend", "abbrueche": [WEITER]}), ("unbekannter Stand", dict(WIEDER, status="offen")),
                 ("kein Eintrag", dict(WIEDER, abbrueche=["x"])), ("keine Liste", dict(WIEDER, abbrueche="x"))):
        c = aend("tom", "zu", f)
        pruefe(c in (400, 409) and hol("zu")["status"] == "abgebrochen" and hol("zu")["abgebrochen"] == AB, t + ": abgelehnt", c)
    neu("wa", "Wartung"); pruefe(aend("tom", "wa", WIEDER) == 409, "Wartung bleibt abgebrochen (409)")

    # ---- Sperren
    an = neu("sp"); aend("admin", "lauf", {"anlage": an, "art": "Wartung", "datum": "2026-12-30", "status": "laufend", "techniker": ["Ada Admin"]}, basis=0)
    pruefe(aend("tom", "sp", WIEDER) == 409, "andere laufende Prüfung an der Anlage: 409")
    K = req(U.host, "/api/konflikte", None, U.A)[1]
    pruefe("sp" in str(K), "die abgelehnte Änderung steht unter Konflikte", K)
    aend("admin", "lauf", {"status": "abgebrochen", "abgebrochen": AB})
    pruefe(aend("tom", "sp", WIEDER) == 200, "danach möglich")
    st = req(U.host, "/api/sync?seit=0", None, U.A)[1]
    for rid, au, code in (("a_offen", {"status": "offen"}, 200), ("a_zu", {"status": "abgeschlossen"}, 409), ("a_intern", {"status": "abgeschlossen", "intern": True}, 200), ("a_archiv", {"status": "offen", "archiv": True}, 409)):
        x = "au_" + rid; aend("admin", x, dict({"nummer": x, "titel": x, "anlage": "a1"}, **au), "auftrag", 0); neu(rid, auftrag=x)
        c = aend("admin", rid, WIEDER); pruefe(c == code, "Auftrag %s: %d" % (au, code), c)
    neu("fertig", auftrag="au_a_zu")
    pruefe(aend("tom", "fertig", dict(WIEDER, status="abgeschlossen", abgeschlossen="2026-12-30T12:00:00", protokoll="<p>x</p>")) == 200 and hol("fertig")["status"] == "abgeschlossen",
           "ohne Verbindung fortgesetzt und abgeschlossen: in einer Änderung angenommen")
    neu("nochmal")
    pruefe(aend("tom", "nochmal", {"abgebrochen": dict(AB, zeit="2026-12-30T12:00:00"), "status": "abgebrochen", "abbrueche": [WEITER], "i_dok": {"plan": {"e": "neu"}}}) == 200
           and hol("nochmal")["i_dok"]["plan"]["e"] == "neu", "ohne Verbindung fortgesetzt und erneut abgebrochen: angenommen")
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"taetig": ["wartung"], "taetigV": 3}}, U.A, "PUT")
    neu("recht"); pruefe(aend("tom", "recht", WIEDER) == 403, "ohne Tätigkeit „Inbetriebnahme“: 403")
    an = neu("weg"); aend("admin", an, {}, "anlage", weg=True)
    pruefe(aend("admin", "weg", WIEDER) == 409, "Anlage gelöscht: 409")
    # ---- abgelehnt: der interne Auftrag, den das Gerät dafür wieder geöffnet hat, schließt sich wieder; mit einem anderen offenen Vorgang bleibt er offen
    for rid, mit in (("i1", False), ("i2", True)):
        au = "au_" + rid; aend("admin", au, {"nummer": au, "titel": au, "anlage": "a1", "intern": True, "status": "abgeschlossen"}, "auftrag", 0); an = neu(rid, auftrag=au)
        aend("admin", "l_" + rid, {"anlage": an, "art": "Wartung", "datum": "2026-12-30", "status": "laufend", "techniker": ["Ada Admin"], **({"auftrag": au} if mit else {})}, basis=0)
        req(U.host, "/api/sync", {"aenderungen": [{"id": au, "art": "auftrag", "basis": 999999, "felder": {"status": "offen", "vo_x1": {"datum": "2026-12-30", "von": "10:00", "techniker": "Ada Admin", "vorgang": rid}}},
                                                  {"id": rid, "art": "pruefung", "basis": 999999, "felder": WIEDER}]}, U.A)
        d = hol(au); zu = d["status"].lower() == "abgeschlossen" and bool(d["vo_x1"].get("bis"))
        pruefe(hol(rid)["status"] == "abgebrochen" and zu != mit and (mit or d["verlauf"][-1]["stand"] == d["status"]), "abgelehnt: interner Auftrag " + ("mit anderem offenen Vorgang bleibt offen" if mit else "ist wieder zu, die Zeit endet"), d)
finally:
    U.ende()
print("Wiederaufnahme: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
