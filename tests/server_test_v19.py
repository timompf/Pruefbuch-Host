"""Servertests Version 1.9.0 (Auftrag mit Phasen, Spec Teil B): Sichtbarkeit der Phasen, Aufgaben, Terminserien, Ebenen, Checklisten,
Umstellung `phasen19`. Aufruf: python tests/server_test_v19.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def alle(U, tok):
    return {e["id"]: e for e in req(U.host, "/api/sync?seit=0", None, tok)[1].get("eintraege", [])}


def code(st, x):
    """Ergebnis einer einzelnen Änderung: Fehlercode aus der Antwort, sonst HTTP-Status."""
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


def sichtbar(U, tok, art):
    return {i for i, e in alle(U, tok).items() if e["art"] == art and not e.get("weg")}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",))
    # ---------------- Phasen an Anlagen, die ein beschränkter Techniker nicht sieht (Review-Schwerpunkt 4)
    U.sync(U.host, U.A, {"id": "k9", "art": "kunde", "basis": 0, "felder": {"name": "Fremdkunde"}},
           {"id": "o9", "art": "objekt", "basis": 0, "felder": {"name": "Fremdobjekt", "kr_k9": {"kunde": "k9", "rolle": "Betreiber", "protokolle": True}}},
           {"id": "a9", "art": "anlage", "basis": 0, "felder": {"objekt": "o9", "kunde": "k9", "typ": "bma", "name": "BMZ Fremd"}},
           {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a9"], "nummer": "A-1", "titel": "Gemischt"}},
           {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "errichtung", "datum": "2026-12-01"}},
           {"id": "e9", "art": "einsatz", "basis": 0, "felder": {"anlage": "a9", "auftrag": "au1", "art": "errichtung", "datum": "2026-12-02"}})
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"kunden": ["k1"]}}, U.A, "PUT")
    E = sichtbar(U, U.tok["tom"], "einsatz")
    pruefe("e1" in E and "e9" not in E, "beschränkter Techniker: Phase an fremder Anlage fehlt, eigene bleibt", E)
    pruefe("au1" in sichtbar(U, U.tok["tom"], "auftrag"), "Auftrag mit einer sichtbaren Anlage bleibt sichtbar")
    # ---------------- Aufgaben (B4)
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag1", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e1", "anlage": "a1", "titel": "Kabel ziehen", "erledigt": False}}]}, U.A)
    pruefe(code(st, x) == 200 and alle(U, U.A).get("ag1", {}).get("d", {}).get("titel") == "Kabel ziehen", "Aufgabe speichern", (st, x))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag2", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "eFremd", "anlage": "a1", "titel": "x"}}]}, U.A)
    pruefe(code(st, x) == 400, "Aufgabe mit Vorgang, der nicht zum Auftrag gehört → 400", (st, x))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag3", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "anlage": "a9", "titel": "x"}}]}, U.tok["tom"])
    pruefe(code(st, x) == 403, "Aufgabe an fremder Anlage → 403", (st, x))
    pruefe("ag1" in sichtbar(U, U.tok["tom"], "aufgabe"), "Aufgabe an sichtbarer Anlage für den Techniker sichtbar")
    U.sync(U.host, U.A, {"id": "ag4", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "anlage": "a9", "titel": "fremd"}})
    pruefe("ag4" not in sichtbar(U, U.tok["tom"], "aufgabe"), "Aufgabe an fremder Anlage unsichtbar")
    # Anlage einer Aufgabe ohne eigene Anlage aus der Phase ableiten (Nacharbeit 1.9.0): Sichtbarkeit wie die Phase
    U.sync(U.host, U.A, {"id": "ag5", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "titel": "ohne Anlage"}})
    pruefe(alle(U, U.A).get("ag5", {}).get("d", {}).get("anlage") == "a9" and "ag5" not in sichtbar(U, U.tok["tom"], "aufgabe"), "Aufgabe ohne Anlage: Anlage aus der Phase, für fremde Techniker unsichtbar", alle(U, U.A).get("ag5"))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag7", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "titel": "x"}}]}, U.tok["tom"])
    pruefe(code(st, x) == 403, "Aufgabe ohne Anlage an fremder Phase → 403", (st, x))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag8", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "anlage": "a1", "titel": "getarnt"}}]}, U.tok["tom"])
    pruefe(code(st, x) == 403 and "ag8" not in alle(U, U.A), "Aufgabe an fremder Phase mit eigener Anlage abgelehnt (Review Important 5)", (st, x))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag1", "art": "aufgabe", "basis": 999, "felder": {"vorgang": "e9"}}]}, U.tok["tom"])
    pruefe(code(st, x) == 403 and alle(U, U.A).get("ag1", {}).get("d", {}).get("vorgang") == "e1", "Umhängen an fremde Phase abgelehnt", (st, x))
    U.sync(U.host, U.A, {"id": "ag9", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "vorgang": "e9", "anlage": "a1", "titel": "falsche Anlage"}})
    pruefe(alle(U, U.A).get("ag9", {}).get("d", {}).get("anlage") == "a9", "Anlage der Aufgabe folgt immer ihrer Phase", alle(U, U.A).get("ag9"))
    U.sync(U.host, U.A, {"id": "ag6", "art": "aufgabe", "basis": 0, "felder": {"auftrag": "au1", "titel": "ohne Phase"}})
    pruefe(alle(U, U.A).get("ag6", {}).get("d", {}).get("anlage") in ("a1", "a9"), "Aufgabe ohne Phase: Anlage aus dem Auftrag", alle(U, U.A).get("ag6"))
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ag1", "art": "aufgabe", "basis": 999, "weg": True, "felder": {}}]}, U.tok["tom"])
    pruefe(code(st, x) == 403 and "ag1" in sichtbar(U, U.A, "aufgabe"), "Techniker löscht eine fremde Aufgabe nicht selbst (30.12.2026, server_test_loeschen)", (st, x))
    # ---------------- Terminserie (B5)
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "ts1", "art": "terminserie", "basis": 0, "felder": {"auftrag": "au1", "anlage": "a1", "ab": "2027-01-04", "techniker": "Tom Tech", "regel": {"art": "woechentlich", "ende": {"anzahl": 3}}}},
                                                       {"id": "tm1", "art": "termin", "basis": 0, "felder": {"auftrag": "au1", "anlage": "a1", "serie": "ts1", "serieDatum": "2027-01-04", "datum": "2027-01-04", "art": "Montage", "techniker": "Tom Tech"}}]}, U.tok["tom"])   # eigener Termin (Vorgabe Techniker seit 21.12.2026: nur eigene planen)
    pruefe(code(st, x) == 200 and "ts1" in sichtbar(U, U.tok["tom"], "terminserie"), "Techniker legt Terminserie mit Vorkommen an", (st, x))
    U.sync(U.host, U.A, {"id": "ts9", "art": "terminserie", "basis": 0, "felder": {"auftrag": "au1", "anlage": "a9", "ab": "2027-01-04", "regel": {"art": "taeglich", "ende": {"anzahl": 2}}}})
    pruefe("ts9" not in sichtbar(U, U.tok["tom"], "terminserie"), "Terminserie an fremder Anlage unsichtbar")
    # ---------------- Pläne beim Objekt (B8): Sichtbarkeit über die Anlage der Ablage
    U.sync(U.host, U.A, {"id": "pl9", "art": "plan", "basis": 0, "felder": {"anlage": "a9", "objekt": "o9", "name": "Fremdplan", "eb_x1": {"name": "Mängel", "art": "mangel", "farbe": "#ef6c00"}}},
           {"id": "pl1", "art": "plan", "basis": 0, "felder": {"anlage": "a1", "objekt": "o1", "name": "Eigener Plan"}})
    P = sichtbar(U, U.tok["tom"], "plan")
    pruefe("pl1" in P and "pl9" not in P, "Plan eines fremden Objekts bleibt unsichtbar", P)
    # ---------------- Checkliste (B10, Review-Schwerpunkt 1): zwei Geräte offline – je Punkt ein Feld, beide Änderungen bleiben
    U.sync(U.host, U.A, {"id": "eck", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au1", "art": "unterweisung", "datum": "2026-12-03"}})
    b0 = alle(U, U.A)["eck"]["v"]
    U.sync(U.host, U.A, {"id": "eck", "art": "einsatz", "basis": b0, "felder": {"ck_u_fw_fbf": {"an": True}, "ck_fa1": {"an": True, "text": "Punkt Gerät A", "gruppe": "", "frei": True}}})
    U.sync(U.host, U.tok["tom"], {"id": "eck", "art": "einsatz", "basis": b0, "felder": {"ck_u_alarm_pm": {"an": False, "grund": "kein PMS"}, "ck_fb1": {"an": True, "text": "Punkt Gerät B", "gruppe": "", "frei": True}}})
    e = alle(U, U.A)["eck"]["d"]
    pruefe(e.get("ck_u_fw_fbf", {}).get("an") is True and e.get("ck_u_alarm_pm", {}).get("grund") == "kein PMS" and e.get("ck_fa1") and e.get("ck_fb1"), "zwei Geräte: Haken und freie Punkte beider bleiben", e)
    # ---------------- Abschlussprüfung C2: Umzug – Aufgaben stehen im Export vor ihrer Phase und gehen nicht verloren
    EXP = {"app": "BMA Servicebuch", "version": "1.9.0", "daten": [
        {"id": "ag_zz", "art": "aufgabe", "d": {"auftrag": "auU", "vorgang": "eU", "anlage": "a1", "titel": "Umzugsaufgabe"}},
        {"id": "auU", "art": "auftrag", "d": {"anlage": "a1", "anlagen": ["a1"], "nummer": "U-1"}},
        {"id": "eU", "art": "einsatz", "d": {"anlage": "a1", "auftrag": "auU", "art": "errichtung", "datum": "2026-12-01"}}]}
    st, x = req(U.host, "/api/import/servicebuch", EXP, U.A)
    D = alle(U, U.A)
    pruefe(st == 200 and D.get("ag_zz", {}).get("d", {}).get("titel") == "Umzugsaufgabe" and "eU" in D, "Servicebuch-Import übernimmt Aufgaben vor ihrer Phase", (st, x))
finally:
    U.ende()
# ---------------- Umstellung phasen19: To-dos eines Vorgangs mit Auftrag → Aufgaben (einmalig, nur am Server)
U = Umgebung()
try:
    U.start_host(); U.einrichten(())
    U.sync(U.host, U.A, {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2"}},
           {"id": "e5", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "art": "errichtung", "no_n1": {"id": "n1", "art": "todo", "text": "Melder tauschen", "erledigt": False}, "no_n2": {"id": "n2", "art": "frei", "text": "bleibt"}}},
           {"id": "p5", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "status": "laufend", "no_n3": {"id": "n3", "art": "todo", "text": "ohne Auftrag"}}},
           {"id": "e6", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au2", "art": "errichtung", "status": "abgeschlossen", "no_n4": {"id": "n4", "art": "todo", "text": "im Protokoll"}}})
    U.stopp("host")
    c = U.hostdb(); c.execute("DELETE FROM meta WHERE k='phasen19'"); c.commit(); c.close()
    U.start_host()
    D = alle(U, U.A)
    ag = D.get("ag_e5_n1", {})
    pruefe(ag.get("art") == "aufgabe" and ag["d"].get("titel") == "Melder tauschen" and ag["d"].get("vorgang") == "e5" and ag["d"].get("auftrag") == "au2" and ag.get("anlage", ag["d"].get("anlage")) == "a1",
           "Start: To-do eines Vorgangs mit Auftrag → Aufgabe", ag)
    e5 = D["e5"]["d"]
    pruefe(e5.get("no_n1") is None and e5.get("no_n2", {}).get("text") == "bleibt", "Notizfeld des To-dos null, Freitext bleibt", e5)
    pruefe(D["p5"]["d"].get("no_n3", {}).get("text") == "ohne Auftrag" and "ag_p5_n3" not in D, "To-do ohne Auftrag bleibt")
    pruefe(D["e6"]["d"].get("no_n4", {}).get("text") == "im Protokoll" and "ag_e6_n4" in D, "abgeschlossener Vorgang bleibt unverändert, To-do trotzdem als Aufgabe (Nacharbeit 1.9.0)", D["e6"]["d"])
    n = len(D); U.stopp("host"); U.start_host()
    pruefe(len(alle(U, U.A)) == n, "Umstellung läuft nur einmal")
finally:
    U.ende()

print("Server 1.9.0: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
