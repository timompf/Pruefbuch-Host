"""Servertests P1.2 (Auftrag 15.12.2026): Gelöschte Datensätze kommen nur durch ausdrückliches Wiederherstellen zurück
(Kennzeichen `wiederherstellen: true`, Löschrecht der Art, Sicht wie bei vorhandenem Datensatz). Ohne Kennzeichen 409, die Felder landen in `konflikte`.
Aufruf: python tests/server_test_wiederherstellen.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


def ergebnis(st, x):
    """(Code, Text) der einzelnen Änderung: Fehler aus der Antwort, sonst HTTP-Status."""
    f = (x or {}).get("fehler") or []
    return (f[0].get("code"), f[0].get("fehler")) if f else (st, "")


def zeile(U, rid):
    c = U.hostdb()
    try:
        r = c.execute("SELECT weg, v, d FROM daten WHERE id=?", (rid,)).fetchone()
        return r
    finally:
        c.close()


def konflikte(U, rid):
    c = U.hostdb()
    try:
        return c.execute("SELECT COUNT(*) FROM konflikte WHERE datensatz=?", (rid,)).fetchone()[0]
    finally:
        c.close()


def senden(U, tok, aend):
    return ergebnis(*req(U.host, "/api/sync", {"aenderungen": [aend]}, tok))


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    T, P = U.tok["tom"], U.tok["paula"]
    # ---------------- Mangel: Admin löscht, Techniker ändert ohne Kennzeichen → 409, Konflikt, bleibt gelöscht
    U.sync(U.host, U.A, {"id": "m1", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "alt"}})
    alt_v = zeile(U, "m1")[1]
    U.sync(U.host, U.A, {"id": "m1", "art": "mangel", "basis": alt_v, "weg": True, "felder": {}})
    pruefe(zeile(U, "m1")[0] == 1, "Mangel gelöscht")
    c, t = senden(U, T, {"id": "m1", "art": "mangel", "basis": alt_v, "felder": {"text": "x"}})
    pruefe(c == 409, "Änderung an gelöschtem Mangel ohne Kennzeichen → 409", (c, t))
    pruefe(t.startswith("Dieser Eintrag wurde inzwischen gelöscht (am ") and "von Ada Admin" in t and "Einstellungen › Konflikte" in t, "Meldung nennt Datum und Name", t)
    k1 = konflikte(U, "m1")
    pruefe(k1 >= 1, "Felder als Konflikt aufgehoben", k1)
    pruefe(zeile(U, "m1")[0] == 1, "Mangel bleibt gelöscht")
    kl = [z for z in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if z["datensatz"] == "m1"]
    pruefe(kl and all(z["weg"] is True for z in kl) and kl[0]["verworfen"] == '"x"', "GET konflikte: Kennzeichen weg für gelöschten Datensatz (Knopf „Eintrag wiederherstellen“)", kl)
    # ---------------- Techniker mit Kennzeichen → 403 (Löschrecht fehlt), Konflikt angelegt
    c, t = senden(U, T, {"id": "m1", "art": "mangel", "basis": alt_v, "felder": {"text": "x"}, "wiederherstellen": True})
    pruefe(c == 403 and t == "Wiederherstellen ist für dich nicht freigegeben.", "Techniker mit Kennzeichen → 403", (c, t))
    pruefe(konflikte(U, "m1") > k1, "auch dabei Konflikt angelegt")
    pruefe(zeile(U, "m1")[0] == 1, "Mangel bleibt gelöscht (Techniker)")
    # ---------------- Projektleiter mit Kennzeichen → wiederhergestellt
    c, t = senden(U, P, {"id": "m1", "art": "mangel", "basis": alt_v, "felder": {"text": "x"}, "wiederherstellen": True})
    pruefe(c == 200, "Projektleiter mit Kennzeichen → 200", (c, t))
    r = zeile(U, "m1")
    pruefe(r[0] == 0 and '"text": "x"' in r[2], "Mangel wieder sichtbar mit Text x", tuple(r))
    # Kennzeichen an einem nicht gelöschten Datensatz schadet nicht
    c, t = senden(U, P, {"id": "m1", "art": "mangel", "basis": r[1], "felder": {"text": "y"}, "wiederherstellen": True})
    pruefe(c == 200 and zeile(U, "m1")[0] == 0, "Kennzeichen an sichtbarem Datensatz: normale Änderung", (c, t))
    # ---------------- eingeschränkte Sicht: gelöschte Prüfung an fremder Anlage, gelöschtes fremdes Objekt → 403
    U.sync(U.host, U.A, {"id": "o9", "art": "objekt", "basis": 0, "felder": {"name": "Fremdobjekt"}},
           {"id": "a9", "art": "anlage", "basis": 0, "felder": {"objekt": "o9", "typ": "bma", "name": "BMZ Fremd"}},
           {"id": "p9", "art": "pruefung", "basis": 0, "felder": {"anlage": "a9", "art": "Wartung", "datum": "2026-12-01"}},
           {"id": "o8", "art": "objekt", "basis": 0, "felder": {"name": "Leeres Fremdobjekt"}})
    U.sync(U.host, U.A, {"id": "p9", "art": "pruefung", "basis": 999999, "weg": True, "felder": {}},
           {"id": "o8", "art": "objekt", "basis": 999999, "weg": True, "felder": {}})
    st, x = req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"anlagen": ["a1"]}}, U.A, "PUT")
    pruefe(st == 200, "Paula auf Anlage a1 beschränkt", (st, x))
    c, t = senden(U, P, {"id": "p9", "art": "pruefung", "basis": 0, "felder": {"bem": "x"}, "wiederherstellen": True})
    pruefe(c == 403 and t == "Diese Anlage ist für dich nicht freigegeben.", "gelöschte Prüfung an fremder Anlage mit Kennzeichen → 403", (c, t))
    pruefe(zeile(U, "p9")[0] == 1, "fremde Prüfung bleibt gelöscht")
    c, t = senden(U, P, {"id": "p9", "art": "pruefung", "basis": 0, "felder": {"bem": "x"}})
    pruefe(c == 403 and zeile(U, "p9")[0] == 1, "gelöschte Prüfung an fremder Anlage ohne Kennzeichen → 403 (Sicht vor Wiederbeleben)", (c, t))
    # K2.3: die abgelehnten Felder gehen nicht verloren – sie stehen als Konflikt für Projektleiter mit Sicht auf die Anlage (nicht für Paula)
    pruefe(konflikte(U, "p9") >= 1, "K2.3: 403 an fremder bzw. nicht mehr sichtbarer Anlage → Felder in den Konflikten aufgehoben", konflikte(U, "p9"))
    kp = [z for z in req(U.host, "/api/konflikte", None, P)[1].get("liste", []) if z["datensatz"] == "p9"]
    pruefe(not kp, "K2.3: … das eingeschränkte Konto sieht diesen Konflikt nicht (kein Leck)", kp)
    c, t = senden(U, P, {"id": "o8", "art": "objekt", "basis": 0, "felder": {"name": "x"}, "wiederherstellen": True})
    pruefe(c == 403 and t == "Dieser Eintrag ist für dich nicht freigegeben." and zeile(U, "o8")[0] == 1, "gelöschtes fremdes Objekt mit Kennzeichen → 403", (c, t))
    # ---------------- laufende Prüfung, vom Techniker verworfen: Wiederherstellen braucht Stufe 2
    U.sync(U.host, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "datum": "2026-12-10", "status": "laufend"}})
    U.sync(U.host, T, {"id": "p1", "art": "pruefung", "basis": 999999, "weg": True, "felder": {}})
    pruefe(zeile(U, "p1")[0] == 1, "Techniker verwirft laufende Prüfung")
    c, t = senden(U, T, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"bem": "weiter"}, "wiederherstellen": True})
    pruefe(c == 403 and t == "Wiederherstellen ist für dich nicht freigegeben." and zeile(U, "p1")[0] == 1, "Techniker stellt verworfene Prüfung nicht wieder her → 403", (c, t))
    c, t = senden(U, P, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"bem": "weiter"}, "wiederherstellen": True})
    pruefe(c == 200 and zeile(U, "p1")[0] == 0, "Projektleiter stellt verworfene Prüfung wieder her", (c, t))
    # ---------------- Review Focus 1: Abgleichsdatei ohne Kennzeichen belebt nicht wieder
    U.sync(U.host, U.A, {"id": "m1", "art": "mangel", "basis": 999999, "weg": True, "felder": {}})
    k2 = konflikte(U, "m1")
    st, x = req(U.host, "/api/abgleichsdatei", {"art": "abgleichsdatei", "von": "Testgerät", "aenderungen": [
        {"id": "m1", "art": "mangel", "basis": 0, "felder": {"text": "aus Datei"}}]}, T)
    pruefe(st == 200 and x.get("uebernommen") == 0 and len(x.get("fehler") or []) == 1, "Abgleichsdatei: Änderung abgelehnt", (st, x))
    pruefe(zeile(U, "m1")[0] == 1, "Abgleichsdatei: Mangel bleibt gelöscht")
    pruefe(konflikte(U, "m1") > k2, "Abgleichsdatei: Konflikt angelegt")
    # ---------------- Nachprüfung: Felder, die der Server selbst ergänzt (Anlage einer Aufgabe aus ihrer Phase), beleben nicht
    U.sync(U.host, U.A, {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a2"], "nummer": "A-1", "titel": "Zwei Anlagen"}},
           {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "errichtung", "datum": "2026-12-01"}},
           {"id": "ag1", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e1", "titel": "Kabel ziehen"}})
    U.sync(U.host, U.A, {"id": "ag1", "art": "aufgabe", "basis": 999999, "weg": True, "felder": {}})
    U.sync(U.host, U.A, {"id": "e1", "art": "einsatz", "basis": 999999, "felder": {"anlage": "a2"}})
    c, t = senden(U, U.A, {"id": "ag1", "art": "aufgabe", "basis": 0, "felder": {}})
    pruefe(zeile(U, "ag1")[0] == 1, "leere Änderung an gelöschter Aufgabe: vom Server ergänzte Anlage belebt nicht", (c, t, tuple(zeile(U, "ag1"))))
    # ---------------- Importe: gelöschte Einträge mit eigener Meldung, nicht als „abgeschlossen“
    U.sync(U.host, U.A, {"id": "m3", "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "text": "importiert"}})
    U.sync(U.host, U.A, {"id": "m3", "art": "mangel", "basis": 999999, "weg": True, "felder": {}})
    st, x = req(U.host, "/api/import/servicebuch", {"app": "BMA Servicebuch", "version": "1.14.0", "daten": [{"id": "m3", "art": "mangel", "d": {"anlage": "a1", "text": "importiert neu"}}]}, U.A)
    h = (x.get("bericht") or {}).get("hinweise") or []
    pruefe(st == 200 and "1 Eintrag ist hier gelöscht und wurde nicht wiederhergestellt." in h and not any("abgeschlossen" in z for z in h), "Import: gelöschter Eintrag mit eigener Meldung", h)
    pruefe(zeile(U, "m3")[0] == 1, "Import: gelöschter Eintrag bleibt gelöscht")
    # Löschen bleibt wie bisher; Listenfelder mit weg (no_<id>) sind keine gelöschten Datensätze
    U.sync(U.host, T, {"id": "a1", "art": "anlage", "basis": 999999, "felder": {"no_x1": {"text": "Notiz", "weg": True}}})
    pruefe(zeile(U, "a1")[0] == 0, "Listeneintrag mit weg ändert den Datensatz nicht")
finally:
    U.ende()

print("\n%d ok, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("  -", f)
sys.exit(1 if fehler else 0)
