"""Servertests Version 1.8.0 (Stammdaten, Spec Teil A): Umstellung der Bestandsdaten, alte Geräte (objekt.kunde), Sichtbarkeit über
Vertragskunde, Objekt-Rolle und Auftragskunde, Eltern-Prüfung, Löschen mit Verweisen, E-Mail-Vorschläge. Aufruf: python tests/server_test_v18.py"""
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


def sync_roh(U, tok, *aend):
    return req(U.host, "/api/sync", {"aenderungen": list(aend)}, tok)


def daten(U, tok, rid):
    return {e["id"]: e for e in req(U.host, "/api/sync?seit=0", None, tok)[1].get("eintraege", [])}.get(rid, {}).get("d", {})


def sichtbar(U, tok, art="anlage"):
    return {e["id"] for e in req(U.host, "/api/sync?seit=0", None, tok)[1].get("eintraege", []) if e["art"] == art and not e.get("weg")}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "bob"))
    # ---------------- alte Geräte: objekt.kunde wird zur Verbindung
    o1 = daten(U, U.A, "o1")
    pruefe(o1.get("kr_k1", {}).get("kunde") == "k1" and o1["kr_k1"]["rolle"] == "Betreiber" and o1["kr_k1"]["protokolle"] is True and not o1.get("kunde"),
           "objekt.kunde eines alten Geräts wird zu kr_k1 (Betreiber, Protokolle)", o1)
    U.sync(U.host, U.A, {"id": "k2", "art": "kunde", "basis": 0, "felder": {"name": "Zweitkunde"}},
           {"id": "k3", "art": "kunde", "basis": 0, "felder": {"name": "Drittkunde"}},
           {"id": "o1", "art": "objekt", "basis": 99, "felder": {"kunde": "k2"}})
    o1 = daten(U, U.A, "o1")
    pruefe(o1.get("kr_k1", {}).get("kunde") == "k1" and o1.get("kr_k2", {}).get("kunde") == "k2", "zweites altes Schreiben ergänzt, vorhandene Verbindung bleibt", o1)
    U.sync(U.host, U.A, {"id": "o1", "art": "objekt", "basis": 99, "felder": {"kr_k2": None}})
    # ---------------- Umstellung von Bestandsdaten beim Start
    U.sync(U.host, U.A, {"id": "o2", "art": "objekt", "basis": 0, "felder": {"name": "Zweites Objekt"}},
           {"id": "a4", "art": "anlage", "basis": 0, "felder": {"objekt": "o2", "typ": "bma", "name": "BMZ Zwei", "techniker": "Ada Admin"}},
           {"id": "o3", "art": "objekt", "basis": 0, "felder": {"name": "Drittes Objekt"}},
           {"id": "a5", "art": "anlage", "basis": 0, "felder": {"objekt": "o3", "kunde": "k3", "typ": "bma", "name": "BMZ Drei", "techniker": "Ada Admin"}},
           {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "A-1", "titel": "Alt", "ansprechpartner": "Herr Meier"}})
    U.stopp("host")
    c = U.hostdb()
    for rid, d_ in (("o1", {"name": "Testobjekt", "kunde": "k1"}), ("o2", {"name": "Zweites Objekt", "kunde": "k2"})):
        c.execute("UPDATE daten SET d=? WHERE id=?", (json.dumps(d_), rid))
    c.execute("DELETE FROM meta WHERE k='stamm18'"); c.commit(); c.close()
    U.start_host()
    o1, o2, a1, a4, a5, au1 = (daten(U, U.A, x) for x in ("o1", "o2", "a1", "a4", "a5", "au1"))
    pruefe(o1.get("kr_k1", {}).get("kunde") == "k1" and not o1.get("kunde") and o2.get("kr_k2", {}).get("kunde") == "k2", "Start: objekt.kunde → kr_", (o1, o2))
    pruefe(a1.get("kunde") == "k1" and a4.get("kunde") == "k2" and a5.get("kunde") == "k3", "Start: leerer Vertragskunde ← Objektkunde, vorhandener bleibt", (a1, a4, a5))
    pruefe(au1.get("kontakte", [{}])[0].get("name") == "Herr Meier" and not au1.get("ansprechpartner"), "Start: Ansprechpartner-Text → kontakte", au1)
    seq1 = req(U.host, "/api/sync?seit=0", None, U.A)[1]
    U.stopp("host"); U.start_host()
    pruefe(daten(U, U.A, "o1") == o1, "Umstellung läuft nur einmal")
    # ---------------- Sichtbarkeit mit Kundenbeschränkung
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"kunden": ["k1"]}}, U.A, "PUT")
    U.tok["tom"] = req(U.host, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[1]["token"]
    s = sichtbar(U, U.tok["tom"])
    pruefe(s == {"a1", "a2", "a3"}, "Techniker auf k1 beschränkt sieht dieselben Anlagen wie vorher", sorted(s))
    pruefe(sichtbar(U, U.tok["tom"], "kunde") == {"k1"} and sichtbar(U, U.tok["tom"], "objekt") == {"o1"}, "nur eigene Kunden und Objekte",
           (sichtbar(U, U.tok["tom"], "kunde"), sichtbar(U, U.tok["tom"], "objekt")))
    U.sync(U.host, U.A, {"id": "o2", "art": "objekt", "basis": 999, "felder": {"kr_k1": {"kunde": "k1", "rolle": "Hausverwaltung", "protokolle": True}}})
    s = sichtbar(U, U.tok["tom"])
    pruefe("a4" in s and "o2" in sichtbar(U, U.tok["tom"], "objekt") and "k2" in sichtbar(U, U.tok["tom"], "kunde"),
           "Verbindung über Rolle: Anlagen des Objekts und seine Kunden sichtbar", (sorted(s), sichtbar(U, U.tok["tom"], "kunde")))
    pruefe("a5" not in s, "fremde Anlage weiter unsichtbar")
    U.sync(U.host, U.A, {"id": "au5", "art": "auftrag", "basis": 0, "felder": {"anlage": "a5", "anlagen": ["a5"], "kunde": "k1", "nummer": "A-5", "titel": "Auftrag von k1"}})
    pruefe("a5" in sichtbar(U, U.tok["tom"]) and "k3" in sichtbar(U, U.tok["tom"], "kunde"), "Auftragskunde: Anlage des Auftrags sichtbar", sorted(sichtbar(U, U.tok["tom"])))
    # ---------------- Eltern-Prüfung
    U.sync(U.host, U.A, {"id": "k9", "art": "kunde", "basis": 0, "felder": {"name": "Fremd"}},
           {"id": "a6", "art": "anlage", "basis": 0, "felder": {"objekt": "o3", "kunde": "k9", "typ": "bma", "name": "BMZ Fremd", "techniker": "Ada Admin"}})
    s_, x = sync_roh(U, U.tok["tom"], {"id": "o1", "art": "objekt", "basis": 999, "felder": {"kr_k9": {"kunde": "k9", "rolle": "Mieter", "protokolle": False}}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 403, "beschränkter Benutzer verbindet keinen fremden Kunden", x)
    s_, x = sync_roh(U, U.tok["tom"], {"id": "o1", "art": "objekt", "basis": 999, "felder": {"kr_k1": {"kunde": "k1", "rolle": "Eigentümer", "protokolle": False}}})
    pruefe(not x.get("fehler"), "eigene Verbindung änderbar", x)
    # ---------------- Löschen mit Verweisen
    s_, x = sync_roh(U, U.A, {"id": "k2", "art": "kunde", "basis": 999, "weg": True})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 409 and "Objekt" in x["fehler"][0].get("text", x["fehler"][0].get("fehler", "")), "Kunde mit Objekt nicht löschbar (409)", x)
    s_, x = sync_roh(U, U.A, {"id": "o3", "art": "objekt", "basis": 999, "weg": True})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 409, "Objekt mit Anlage nicht löschbar (409)", x)
    U.sync(U.host, U.A, {"id": "k8", "art": "kunde", "basis": 0, "felder": {"name": "Leer"}})
    s_, x = sync_roh(U, U.A, {"id": "k8", "art": "kunde", "basis": 999, "weg": True})
    pruefe(not x.get("fehler"), "Kunde ohne Verweise löschbar", x)
    # ---------------- E-Mail-Vorschläge
    U.sync(U.host, U.A, {"id": "k2", "art": "kunde", "basis": 999, "felder": {"kontakte": [{"name": "Vera Vertrag", "daten": [{"art": "E-Mail", "wert": "vera@example.org"}], "email": "vera@example.org"}]}},
           {"id": "k1", "art": "kunde", "basis": 999, "felder": {"kontakte": [{"name": "Hans Haus", "email": "hans@example.org"}]}},
           {"id": "k3", "art": "kunde", "basis": 999, "felder": {"kontakte": [{"name": "Eva Eigen", "email": "eva@example.org"}]}},
           {"id": "o2", "art": "objekt", "basis": 999, "felder": {"kr_k3": {"kunde": "k3", "rolle": "Eigentümer", "protokolle": False}}})
    s_, x = req(U.host, "/api/mail/vorschlag?anlage=a4", None, U.A)
    em = {e["email"] for e in x.get("empfaenger", [])}
    pruefe("vera@example.org" in em and "hans@example.org" in em and "eva@example.org" not in em, "Vorschlag: Vertragskunde + Kunden mit Protokoll-Haken, ohne Haken nicht", em)
    s_, x = req(U.host, "/api/mail/vorschlag?anlage=a5&auftrag=au5", None, U.A)
    em = {e["email"] for e in x.get("empfaenger", [])}
    pruefe("hans@example.org" in em, "Vorschlag mit Auftrag: Auftragskunde", em)
    # ---------------- Abschlussprüfung: Löschen nach dem Lösen im selben Paket, Typprüfung
    U.sync(U.host, U.A, {"id": "kL", "art": "kunde", "basis": 0, "felder": {"name": "Lösen"}},
           {"id": "oL", "art": "objekt", "basis": 0, "felder": {"name": "Objekt L", "kr_kL": {"kunde": "kL", "rolle": "Mieter", "protokolle": False}}})
    s_, x = sync_roh(U, U.A, {"id": "kL", "art": "kunde", "basis": 999, "weg": True}, {"id": "oL", "art": "objekt", "basis": 999, "felder": {"kr_kL": None}})
    pruefe(not x.get("fehler") and "kL" not in sichtbar(U, U.A, "kunde"), "Verbindung lösen und Kunde löschen im selben Paket (Löschen zuletzt)", x)
    for f, t in (({"kunde": {"x": 1}}, "anlage.kunde als Objekt"), ({"kunde": "k 1/x"}, "anlage.kunde mit ungültiger Kennung")):
        s_, x = sync_roh(U, U.A, {"id": "a1", "art": "anlage", "basis": 999, "felder": f})
        pruefe(x.get("fehler") and x["fehler"][0]["code"] == 400, "abgelehnt: " + t, x)
    s_, x = sync_roh(U, U.A, {"id": "o1", "art": "objekt", "basis": 999, "felder": {"kr_k1": {"kunde": "kAnders", "rolle": "Mieter", "protokolle": False}}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 400, "abgelehnt: kr_-Feld passt nicht zur Kennung im Wert", x)
    s_, x = sync_roh(U, U.A, {"id": "o1", "art": "objekt", "basis": 999, "felder": {"kr_k1": "Betreiber"}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 400, "abgelehnt: kr_-Wert kein Objekt", x)
    s_, x = sync_roh(U, U.A, {"id": "au5", "art": "auftrag", "basis": 999, "felder": {"kunde": ["k1"]}})
    pruefe(x.get("fehler") and x["fehler"][0]["code"] == 400, "abgelehnt: auftrag.kunde als Liste", x)
    pruefe(req(U.host, "/api/sync?seit=0", None, U.tok["tom"])[0] == 200, "Abgleich des beschränkten Benutzers bleibt möglich")
finally:
    U.ende()
print("%d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
for f in fehler:
    print("  - " + f)
sys.exit(1 if fehler else 0)
