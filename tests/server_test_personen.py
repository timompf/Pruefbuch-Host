"""Servertests Technikerverwaltung (Liste vom 14.12.2026, Task B1): Datenart `person` – Rechte und Sichtbarkeit.
Aufruf: python tests/server_test_personen.py"""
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


def code(st, x):
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


def aend(tok, u, *a):
    return req(u.host, "/api/sync", {"aenderungen": list(a)}, tok)


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    P = {"id": "pe1", "art": "person", "basis": 0, "felder": {"name": "Hans Müller", "aliase": ["MÜLLER HANS"]}}
    st, x = aend(U.tok["tom"], U, P)
    pruefe(code(st, x) == 403, "Techniker darf keine Person schreiben (403)", (st, x))
    st, x = aend(U.tok["paula"], U, P)
    pruefe(code(st, x) == 200, "Projektleiter legt Person an", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pe1", "art": "person", "basis": 999, "weg": True, "felder": {}})
    pruefe(code(st, x) == 403, "Projektleiter darf Person nicht löschen (403)", (st, x))
    st, x = aend(U.A, U, {"id": "pe1", "art": "person", "basis": 999, "weg": True, "felder": {}})
    pruefe(code(st, x) == 200, "Administrator darf Person löschen", (st, x))
    aend(U.A, U, {"id": "pe2", "art": "person", "basis": 0, "felder": {"name": "Eva Schmidt"}})
    # Konto mit umfang=zugewiesen (Gerät): Personen kommen wie Wiki beim Abgleich an
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"zugewiesen": True}}, U.A, "PUT")
    st, x = req(U.host, "/api/sync?seit=0", None, U.tok["tom"])
    ids = {e["id"] for e in x["eintraege"] if not e.get("weg")}
    pruefe("pe2" in ids and "a2" not in ids, "Techniker mit „zugewiesen“ erhält Personen, fremde Anlagen nicht", ids)
    st, x = req(U.host, "/api/sync?seit=0&umfang=zugewiesen", None, U.A)
    pruefe("pe2" in {e["id"] for e in x["eintraege"]}, "Gerät mit umfang=zugewiesen erhält Personen")
finally:
    U.ende()
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
