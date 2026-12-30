"""Servertests – Sitzungen am Server enden nach der Vorgabe „Automatisch abmelden“ auch ohne die Oberfläche (30.12.2026):
Hat eine Sitzung länger als die Vorgabe des Kontos bzw. der Rolle keinen Kontakt zum Server, beendet der Server sie selbst.
Gesperrt wird dabei nichts: Konto und Daten bleiben, neu anmelden genügt; gekoppelte Geräte gleichen weiter ab.
Aufruf: python tests/server_test_sitzung.py"""
import datetime, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW, warte

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


U = Umgebung()
TAGE = 30      # Vorgabe sitzung_tage: der Server setzt den Ablauf einer Sitzung bei jedem gemerkten Kontakt auf „jetzt + 30 Tage“


def ruhen(login, minuten):
    """Sitzungen des Kontos so stellen, als läge ihr letzter Kontakt so viele Minuten zurück."""
    c = U.hostdb()
    for h, ab in c.execute("SELECT h, ablauf FROM sitzungen WHERE benutzer=?", (U.id[login],)).fetchall():
        ab -= minuten * 60
        c.execute("UPDATE sitzungen SET ablauf=?, zuletzt=? WHERE h=?", (ab, datetime.datetime.fromtimestamp(ab - TAGE * 86400).isoformat(timespec="seconds"), h))
    c.commit(); c.close()


def kontakt(login):
    """Sekunden seit dem gemerkten letzten Kontakt der (einzigen) Sitzung des Kontos; None = keine Sitzung"""
    c = U.hostdb(); r = c.execute("SELECT ablauf FROM sitzungen WHERE benutzer=?", (U.id[login],)).fetchall(); c.close()
    return None if not r else time.time() - (max(x[0] for x in r) - TAGE * 86400)


def neu(login):
    """alle Sitzungen des Kontos beenden und frisch anmelden"""
    c = U.hostdb(); c.execute("DELETE FROM sitzungen WHERE benutzer=?", (U.id[login],)); c.commit(); c.close()
    U.tok[login] = req(U.host, "/api/anmelden", {"login": login, "passwort": PW[login]})[1]["token"]


def ich(login):
    return req(U.host, "/api/ich", None, U.tok[login])


def vorgabe_rolle(rolle, minuten):
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "rollenrechte", "art": "einstellung", "basis": 999, "felder": {rolle: {"abmelden": minuten}}}]}, U.A)
    return st == 200 and not (x or {}).get("fehler")


try:
    U.start_host(); U.einrichten(("tom", "paula"))

    # ---- ohne Vorgabe bleibt alles wie bisher
    neu("tom"); ruhen("tom", 3 * 24 * 60)
    pruefe(ich("tom")[0] == 200, "ohne Vorgabe: Sitzung nach 3 Tagen ohne Kontakt gilt weiter")

    # ---- Vorgabe des Kontos
    st, _ = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"abmelden": 15}}, U.A, "PUT")
    pruefe(st == 200, "Vorgabe 15 Minuten beim Konto gespeichert")
    neu("tom"); ruhen("tom", 8)
    pruefe(ich("tom")[0] == 200, "Vorgabe 15 Minuten: nach 8 Minuten ohne Kontakt gilt die Sitzung")
    k = kontakt("tom")
    pruefe(k is not None and k < 20, "der Kontakt wird dabei neu gemerkt (mit Vorgabe nicht erst nach 10 Minuten)", k)
    ruhen("tom", 14)
    pruefe(ich("tom")[0] == 200, "weitere 14 Minuten später: gilt, weil die Zeit seit dem letzten Kontakt zählt")
    ruhen("tom", 16)
    st, x = ich("tom")
    pruefe(st == 401, "nach 16 Minuten ohne Kontakt: Sitzung beendet (401)", (st, x))
    pruefe("15 Minuten" in ((x or {}).get("fehler") or "") and "anmelden" in ((x or {}).get("fehler") or ""), "Meldung nennt die Dauer und bittet um neue Anmeldung", x)
    pruefe(kontakt("tom") is None, "die Sitzung ist am Server entfernt")
    pruefe(ich("tom")[0] == 401, "dasselbe Token gilt auch danach nicht mehr")

    # ---- gesperrt wird nichts
    st, x = req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})
    pruefe(st == 200 and x.get("token"), "neu anmelden geht sofort (Konto nicht gesperrt)", (st, x))
    U.tok["tom"] = x["token"]
    pruefe(U.hol(U.host, U.tok["tom"], "n1")["d"].get("text") == "Notiz a1", "Daten unverändert vorhanden")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    pruefe(b.get("aktiv") in (1, True), "Konto bleibt aktiv", b)
    pruefe(ich("admin")[0] == 200 and ich("paula")[0] == 200, "andere Sitzungen bleiben unberührt")

    # ---- zwei Sitzungen eines Kontos: nur die ruhende endet
    alt = U.tok["tom"]; ruhen("tom", 20)
    U.tok["tom"] = req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[1]["token"]
    pruefe(req(U.host, "/api/ich", None, alt)[0] == 401 and ich("tom")[0] == 200, "von zwei Sitzungen endet nur die ohne Kontakt")

    # ---- ohne Vorgabe merkt der Server den Kontakt wie bisher nur alle 10 Minuten (keine zusätzliche Schreiblast)
    neu("admin"); ruhen("admin", 8); ich("admin")
    k = kontakt("admin")
    pruefe(k is not None and 470 < k < 500, "ohne Vorgabe: Kontakt nach 8 Minuten noch nicht neu gemerkt", k)
    ruhen("admin", 3); ich("admin")
    k = kontakt("admin")
    pruefe(k is not None and k < 20, "ohne Vorgabe: nach über 10 Minuten neu gemerkt", k)

    # ---- Vorgabe der Rolle, eigener Wert des Kontos geht vor
    pruefe(vorgabe_rolle("Projektleiter", 30), "Vorgabe 30 Minuten für die Rolle Projektleiter gespeichert")
    neu("paula"); ruhen("paula", 25)
    pruefe(ich("paula")[0] == 200, "Rolle 30 Minuten: nach 25 Minuten gilt die Sitzung")
    ruhen("paula", 31)
    pruefe(ich("paula")[0] == 401, "Rolle 30 Minuten: nach 31 Minuten beendet")
    req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"abmelden": 0}}, U.A, "PUT")
    neu("paula"); ruhen("paula", 24 * 60)
    pruefe(ich("paula")[0] == 200, "Konto „ohne Vorgabe“ geht der Rolle vor: Sitzung gilt nach einem Tag")
    req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"abmelden": 5}}, U.A, "PUT")
    neu("paula"); ruhen("paula", 6)
    pruefe(ich("paula")[0] == 401, "Konto 5 Minuten geht der Rolle vor: nach 6 Minuten beendet")

    # ---- die übliche Frist von 30 Tagen gilt daneben weiter
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"abmelden": 0}}, U.A, "PUT")
    neu("tom"); ruhen("tom", 31 * 24 * 60)
    pruefe(ich("tom")[0] == 401, "ohne Vorgabe: nach 31 Tagen ohne Kontakt beendet wie bisher")

    # ---- gekoppeltes Gerät: gleicht weiter ab, auch wenn die Vorgabe des Kontos längst überschritten ist
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"abmelden": 5}}, U.A, "PUT")
    tg = U.koppeln("G1", "tom")
    U.sync(U.url("G1"), tg, {"id": "ns1", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vom Gerät, erste"}})
    pruefe(warte(lambda: (U.hol(U.host, U.A, "ns1") or {}).get("d", {}).get("text") == "vom Gerät, erste"), "Gerät gleicht mit dem Server ab")
    ruhen("tom", 60)       # alle Sitzungen des Kontos am Server ruhen seit einer Stunde
    U.sync(U.url("G1"), tg, {"id": "ns2", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "vom Gerät, zweite"}})
    pruefe(warte(lambda: (U.hol(U.host, U.A, "ns2") or {}).get("d", {}).get("text") == "vom Gerät, zweite"), "Gerät gleicht weiter ab, obwohl die Vorgabe überschritten ist")
    pruefe(req(U.url("G1"), "/api/ich", None, tg)[0] == 200, "die Anmeldung am Gerät selbst bleibt bestehen")
finally:
    U.ende()
print("\nSitzungen (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
