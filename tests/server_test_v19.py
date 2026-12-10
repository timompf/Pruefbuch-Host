"""Servertests Version 1.9.0 (Auftrag mit Phasen, Spec Teil B): Sichtbarkeit der Phasen, Aufgaben, Terminserien, Ebenen, Checklisten,
Umstellung `phasen19`. Aufruf: python tests/server_test_v19.py"""
import os, sys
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
finally:
    U.ende()
print("Server 1.9.0: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
