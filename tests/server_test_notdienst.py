"""Servertests – Notdienst (27.12.2026): Rechenregeln wie web/js/notdienst.js (gemeinsame Fälle), Vergeben nach Recht, Tausch und Übernahme
mit Zusage des Kollegen, Zurückziehen, Aufheben, Einstellung. Alle Namen erfunden. Aufruf: python tests/server_test_notdienst.py"""
import datetime, json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER); sys.path.insert(0, os.path.join(HIER, "..", "lib"))
import notdienst as ND
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


# ---- Rechenregeln: gleiche Fälle wie tests/notdienst_test.mjs
X = json.load(open(os.path.join(HIER, "beispieldaten", "notdienst_faelle.json"), encoding="utf-8"))
K = ND.kanon(X["personen"])
pruefe(all(K(a) == b for a, b in X["kanon"].items()) and isinstance(K("p5"), str), "kanon")
KZ = ND.kanon(X["zuordnung"]["personen"], X["zuordnung"]["konten"])
pruefe(all(KZ(a) == b for a, b in X["zuordnung"]["kanon"].items()), "Techniker ohne eingetragenes Konto gehört zum gleichnamigen Konto", {a: KZ(a) for a in X["zuordnung"]["kanon"]})
for f in X["faelle"]:
    w = [[s["von"], s["bis"], s["person"]] for s in ND.wirksam(X["dienste"], f["wechsel"], K)]
    pruefe(w == f["erwartet"], f["name"], w)
W = ND.wirksam(X["dienste"], [], K)
pruefe(all(ND.haelt(W, p, v, b) == s for p, v, b, s in X["haelt"]), "haelt")
pruefe(all((ND.ueberschneidet(X["dienste"], v, b, a) or {}).get("id") == s for v, b, a, s in X["ueberschneidet"]), "ueberschneidet")
pruefe(all(ND.zeit_ok(z) == s for z, s in X["zeit"]), "zeit_ok")

ZAEHLER = [0]


def text(U, wer, rid, felder, art, basis=0, weg=False):
    """(Code, Fehlertext, gespeicherter Datensatz)"""
    a = {"id": rid, "art": art, "basis": basis, "felder": felder}
    if weg:
        a["weg"] = True
    st, x = req(U.host, "/api/sync", {"aenderungen": [a]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    if f:
        return f[0]["code"], f[0]["fehler"], None
    e = (x or {}).get("ergebnisse") or [{}]
    return st, "", e[0].get("d")


def code(*a, **k):
    return text(*a, **k)[0]


HEUTE = datetime.date.today()
FR = HEUTE + datetime.timedelta(days=(4 - HEUTE.weekday()) % 7 + 14)      # ein Freitag in zwei bis drei Wochen


def tag(n, uhr="08:00"):
    return (FR + datetime.timedelta(days=n)).isoformat() + "T" + uhr


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    tom, bob, paula = U.id["tom"], U.id["bob"], U.id["paula"]
    neu = lambda wer, rid, n, person, **k: code(U, wer, rid, dict({"von": tag(n, "14:00"), "bis": tag(n + 7), "person": person, "name": "x", "quelle": "hand"}, **k), "notdienst")

    # ---- Vergeben
    pruefe(neu("tom", "nd1", 0, tom) == 403, "Techniker ohne Recht: Notdienst vergeben 403")
    pruefe(neu("paula", "nd1", 0, tom) == 200, "Projektleiter: Notdienst vergeben")
    pruefe(neu("admin", "nd2", 7, bob) == 200, "Administrator: Notdienst vergeben")
    st, tx, _ = text(U, "paula", "nd3", {"von": tag(6), "bis": tag(8), "person": tom}, "notdienst")
    pruefe(st == 409 and "überschneidet" in tx, "Überschneidung 409", tx)
    pruefe(neu("paula", "nd3", 14, tom, von="2027-02-30T14:00") == 400, "ungültige Zeit 400")
    pruefe(code(U, "paula", "nd3", {"von": tag(20), "bis": tag(19), "person": tom}, "notdienst") == 400, "Ende vor Beginn 400")
    pruefe(code(U, "paula", "nd3", {"von": tag(14, "14:00"), "bis": tag(21)}, "notdienst") == 400, "ohne Techniker 400")
    pruefe(code(U, "paula", "nd3", {"von": tag(14, "14:00"), "bis": tag(90), "person": tom}, "notdienst") == 400, "länger als 62 Tage 400")
    pruefe(neu("paula", "nd3", 14, "gibtesnicht") == 400, "unbekannter Techniker 400")
    pruefe(code(U, "admin", "pe1", {"name": "Dora Damm"}, "person") == 200 and neu("paula", "nd3", 14, "pe1") == 200, "Techniker ohne Konto aus der Technikerliste")
    pruefe(code(U, "paula", "nd3", {"notiz": "Vertretung klären"}, "notdienst", 999) == 200, "Notiz ändern: der eigene Eintrag überschneidet sich nicht mit sich selbst")
    pruefe(code(U, "paula", "nd3", {"von": tag(13)}, "notdienst", 999) == 409, "Beginn in den Dienst davor schieben 409")
    pruefe(neu("paula", "nd4", 21, tom) == 200 and neu("paula", "nd5", 28, bob) == 200, "weitere Dienste")
    pruefe(code(U, "tom", "nd4", {}, "notdienst", 999, True) == 403 and code(U, "paula", "nd5", {}, "notdienst", 999, True) == 200, "Löschen nur mit Recht")
    pruefe(neu("paula", "nd6", 28, bob) == 200, "gelöschter Dienst macht den Zeitraum frei")

    # ---- Anfragen
    teil = lambda a, b, ab, an, ua="08:00", ub="08:00": {"von": tag(a, ua), "bis": tag(b, ub), "ab": ab, "an": an}
    anfrage = lambda art, antrag, partner, *t, **k: dict({"art": art, "antrag": antrag, "partner": partner, "teile": list(t), "stand": "offen", "nachricht": "Geht das?"}, **k)
    ND1 = teil(0, 7, tom, bob, "14:00"); ND2 = teil(7, 14, bob, tom, "14:00")
    pruefe(code(U, "tom", "w1", anfrage("tausch", tom, bob, ND1, ND2), "notdiensttausch") == 200, "Tausch zweier Wochen anfragen")
    pruefe(code(U, "tom", "w2", anfrage("tausch", bob, tom, ND1, ND2), "notdiensttausch") == 403, "Anfrage im Namen eines anderen 403")
    pruefe(code(U, "tom", "w2", anfrage("uebernahme", tom, bob, teil(1, 2, bob, tom)), "notdiensttausch") == 409, "fremden Dienst übernehmen, den der andere nicht hat 409")
    pruefe(code(U, "tom", "w2", anfrage("uebernahme", tom, bob, teil(1, 2, tom, paula)), "notdiensttausch") == 400, "Teil mit Unbeteiligtem 400")
    pruefe(code(U, "tom", "w2", anfrage("tausch", tom, bob, ND1), "notdiensttausch") == 400 and code(U, "tom", "w2", anfrage("tausch", tom, bob, ND1, ND1), "notdiensttausch") == 400, "Tausch braucht beide Richtungen 400")
    pruefe(code(U, "tom", "w2", anfrage("uebernahme", tom, "pe1", teil(1, 2, tom, "pe1")), "notdiensttausch") == 409, "Kollege ohne Konto kann nicht antworten 409")
    pruefe(code(U, "tom", "w2", anfrage("uebernahme", tom, bob, teil(1, 2, tom, bob), stand="angenommen"), "notdiensttausch") == 403, "nicht selbst als angenommen anlegen 403")
    pruefe(code(U, "tom", "w2", anfrage("uebernahme", tom, tom, teil(1, 2, tom, tom)), "notdiensttausch") == 400, "mit sich selbst 400")
    pruefe(code(U, "tom", "w1", {"stand": "angenommen"}, "notdiensttausch", 999) == 403, "Antragsteller sagt nicht selbst zu 403")
    pruefe(code(U, "paula", "w1", {"stand": "angenommen"}, "notdiensttausch", 999) == 403, "Dritter sagt nicht zu 403 (auch nicht mit Vergaberecht)")
    pruefe(code(U, "bob", "w1", {"teile": [ND1, teil(8, 9, bob, tom)]}, "notdiensttausch", 999) == 400, "Zeitraum einer Anfrage bleibt fest 400")
    st, _, d = text(U, "bob", "w1", {"stand": "angenommen", "entschieden": "1999-01-01T00:00:00"}, "notdiensttausch", 999)
    pruefe(st == 200 and d["stand"] == "angenommen" and d["entschieden"] > "2020" and d["entschiedenVon"] == "Bob Bau" and d["gestellt"] > "2020", "Kollege sagt zu; Zeit und Name setzt der Server", d)
    pruefe(code(U, "bob", "w1", {"stand": "angenommen"}, "notdiensttausch", 999) == 200, "dieselbe Zusage noch einmal schadet nicht")
    pruefe(code(U, "bob", "w1", {"stand": "abgelehnt"}, "notdiensttausch", 999) == 409, "nach der Zusage nicht mehr ablehnen 409")

    # ---- einzelne Tage, zwei Anfragen zum selben Zeitraum
    pruefe(code(U, "tom", "w3", anfrage("uebernahme", tom, bob, teil(9, 10, tom, bob)), "notdiensttausch") == 200, "nach dem Tausch: einzelnen Tag der neuen Woche abgeben")
    pruefe(code(U, "paula", "w4", anfrage("uebernahme", paula, tom, teil(9, 11, tom, paula)), "notdiensttausch") == 200, "Projektleiter ohne eigenen Dienst bietet Übernahme an")
    pruefe(code(U, "tom", "w4", {"stand": "angenommen"}, "notdiensttausch", 999) == 200, "Tom gibt zwei Tage an Paula")
    st, tx, _ = text(U, "bob", "w3", {"stand": "angenommen"}, "notdiensttausch", 999)
    pruefe(st == 409 and "nicht mehr" in tx, "zweite Zusage zum selben Tag 409 mit Begründung", tx)
    pruefe(code(U, "bob", "w3", {"stand": "abgelehnt"}, "notdiensttausch", 999) == 200, "ablehnen geht")
    pruefe(code(U, "tom", "w5", anfrage("uebernahme", tom, bob, teil(12, 13, tom, bob)), "notdiensttausch") == 200 and code(U, "bob", "w5", {"stand": "zurueckgezogen"}, "notdiensttausch", 999) == 403
           and code(U, "tom", "w5", {"stand": "zurueckgezogen"}, "notdiensttausch", 999) == 200 and code(U, "bob", "w5", {"stand": "angenommen"}, "notdiensttausch", 999) == 409, "zurückziehen; danach keine Zusage")

    # ---- aufheben
    pruefe(code(U, "tom", "w4", {"stand": "aufgehoben"}, "notdiensttausch", 999) == 403, "aufheben ohne Recht 403")
    st, tx, _ = text(U, "paula", "w1", {"stand": "aufgehoben"}, "notdiensttausch", 999)
    pruefe(st == 409 and "zuerst" in tx, "aufheben: späterer Wechsel baut darauf auf 409", tx)
    pruefe(code(U, "paula", "w4", {"stand": "aufgehoben"}, "notdiensttausch", 999) == 200 and code(U, "paula", "w1", {"stand": "aufgehoben"}, "notdiensttausch", 999) == 200, "aufheben in umgekehrter Reihenfolge")
    pruefe(code(U, "tom", "w1", {}, "notdiensttausch", 999, True) == 403, "Wechsel löschen ohne Recht 403")

    # ---- Direkteintrag, vergangene Zeiträume
    pruefe(code(U, "tom", "w6", anfrage("uebernahme", tom, "pe1", teil(1, 2, tom, "pe1"), stand="angenommen", direkt=True), "notdiensttausch") == 403, "Vertretung direkt eintragen ohne Recht 403")
    text(U, "tom", "w6a", anfrage("uebernahme", tom, bob, teil(1, 2, tom, bob), direkt=True), "notdiensttausch"); pruefe("direkt" not in U.hol(U.host, U.A, "w6a")["d"], "„direkt“ an einer Anfrage zählt nicht")
    st, _, d = text(U, "paula", "w6", anfrage("uebernahme", tom, "pe1", teil(1, 2, tom, "pe1"), stand="angenommen", direkt=True), "notdiensttausch")
    pruefe(st == 200 and d["entschiedenVon"] == "Paula Projekt", "Vertretung direkt eintragen mit Recht, auch ohne Konto", d)
    alt = (HEUTE - datetime.timedelta(days=3)).isoformat() + "T14:00"; morgen = (HEUTE + datetime.timedelta(days=1)).isoformat() + "T08:00"; ende = (HEUTE + datetime.timedelta(days=4)).isoformat() + "T08:00"
    pruefe(code(U, "paula", "nd9", {"von": alt, "bis": ende, "person": tom, "name": "Tom"}, "notdienst") == 200, "laufender Dienst")
    st, tx, _ = text(U, "tom", "w7", anfrage("uebernahme", tom, bob, {"von": alt, "bis": ende, "ab": tom, "an": bob}), "notdiensttausch")
    pruefe(st == 409 and "begonnen" in tx, "begonnenen Zeitraum abgeben 409", tx)
    pruefe(code(U, "tom", "w7", anfrage("uebernahme", tom, bob, {"von": morgen, "bis": ende, "ab": tom, "an": bob}), "notdiensttausch") == 200, "Rest des laufenden Diensts abgeben")
    d7 = json.loads(U.hostdb().execute("SELECT d FROM daten WHERE id='w7'").fetchone()[0]); d7["teile"][0]["von"] = alt
    c = U.hostdb(); c.execute("UPDATE daten SET d=? WHERE id='w7'", (json.dumps(d7),)); c.commit(); c.close()
    st, tx, _ = text(U, "bob", "w7", {"stand": "angenommen"}, "notdiensttausch", 999)
    pruefe(st == 409 and "begonnen" in tx, "Zusage nach Beginn 409", tx)

    # ---- zusammengeführt, später mit Konto
    pruefe(code(U, "admin", "pe2", {"name": "B. Bau"}, "person") == 200 and neu("paula", "nd10", 35, "pe2") == 200 and code(U, "admin", "pe2", {"konto": bob}, "person", 999) == 200
           and code(U, "bob", "w8", anfrage("uebernahme", bob, tom, teil(36, 37, bob, tom)), "notdiensttausch") == 200, "Dienst bleibt beim Techniker, wenn er später ein Konto bekommt")

    # ---- alle sehen alles, „Benutzer“ liest nur
    lid = req(U.host, "/api/benutzer", {"login": "lena", "name": "Lena Leser", "rolle": "Benutzer", "passwort": "start12345"}, U.A)[1]["id"]
    tk = req(U.host, "/api/anmelden", {"login": "lena", "passwort": "start12345"})[1]["token"]
    U.tok["lena"] = (req(U.host, "/api/passwort", {"alt": "start12345", "neu": "lenageheim1"}, tk)[1] or {}).get("token") or tk
    req(U.host, "/api/benutzer/" + bob, {"rechte": {"zugewiesen": True}}, U.A, "PUT")
    for wer in ("lena", "bob"):
        arten = [e["art"] for e in req(U.host, "/api/sync?seit=0", None, U.tok[wer])[1]["eintraege"]]
        pruefe(arten.count("notdienst") >= 6 and arten.count("notdiensttausch") >= 6, "%s sieht alle Dienste und Wechsel" % wer, arten)
    pruefe(code(U, "lena", "w9", anfrage("uebernahme", lid, tom, teil(1, 2, tom, lid)), "notdiensttausch") == 403, "Rolle „Benutzer“ fragt nichts an 403")
    pruefe(code(U, "tom", "w9", anfrage("uebernahme", tom, lid, teil(3, 4, tom, lid)), "notdiensttausch") == 409, "Rolle „Benutzer“ kann nicht gefragt werden 409")

    # ---- Einstellung
    E = lambda wer, f: code(U, wer, "notdienst", f, "einstellung", 999)
    pruefe(E("tom", {"startTag": 1}) == 403 and E("paula", {"startTag": 5, "startZeit": "15:00", "az_5": {"von": "07:00", "bis": "13:00"}, "az_6": {"von": "", "bis": ""}, "land": "HB", "vorlauf": 21, "kurz": 0, "ft_20270816": {"datum": "2027-08-16", "name": "Betriebsruhe"}}) == 200, "Einstellung nur mit Recht")
    pruefe(E("paula", {"ft_20270816": None}) == 200, "eigenen Feiertag entfernen")
    for f in ({"startTag": 8}, {"startZeit": "25:00"}, {"az_1": {"von": "17:00", "bis": "08:00"}}, {"az_9": {"von": "08:00", "bis": "17:00"}}, {"land": "XX"}, {"vorlauf": 500}, {"ft_20270816": {"datum": "2027-08-17", "name": "x"}}, {"quatsch": 1}):
        pruefe(E("paula", f) == 400, "ungültige Einstellung 400: %s" % json.dumps(f))
    req(U.host, "/api/benutzer/" + tom, {"rechte": {"verw": ["notdienst"]}}, U.A, "PUT")
    pruefe(neu("tom", "nd11", 42, bob) == 200, "Recht je Konto: Techniker darf vergeben")
finally:
    U.ende()
print("%d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
