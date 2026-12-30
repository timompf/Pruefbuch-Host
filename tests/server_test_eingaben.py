"""Servertests: Abgleichsdatei, Bezüge und Feldtypen. Für Dateien aus einer Abgleichsdatei gelten dieselben Regeln wie beim Hochladen;
ein Eintrag hängt nur an Vorgängen und Aufträgen, die der Benutzer sieht; falsch aufgebaute Felder werden abgelehnt, ohne dass der Rest
des Pakets verloren geht. Gerüst wie tests/sicherheit_test.py. Aufruf: python tests/server_test_eingaben.py"""
import os, sys, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def b64(b):
    return base64.b64encode(b).decode()


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "bob"))
    H, A, tom, bob = U.host, U.A, U.tok["tom"], U.tok["bob"]
    s, x = req(H, "/api/benutzer/" + U.id["bob"], {"rechte": {"zugewiesen": True}}, A, methode="PUT")       # bob sieht nur a3
    pruefe(s == 200, "bob sieht nur zugewiesene Anlagen", (s, x))
    U.sync(H, A, {"id": "p1", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "status": "laufend", "techniker": "Ada Admin"}},
           {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "nummer": "A-1", "titel": "Auftrag an a1"}},
           {"id": "au3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a3", "nummer": "A-3", "titel": "Auftrag an a3"}})

    # ---------------- Abgleichsdatei: Dateien wie beim Hochladen
    def datei(**f):
        return dict({"name": "notiz.txt", "kat": "Sonstiges", "inhalt": b64(b"Inhalt")}, **f)
    ab = {"art": "abgleichsdatei", "von": "bob", "aenderungen": [{"id": "nab1", "art": "notiz", "basis": 0, "felder": {"anlage": "a3", "text": "aus der Datei"}}], "dateien": [
        datei(id="fab1", anlage="a3"), datei(id="fab2", anlage="a1"), datei(id="fab3", anlage="vorlagen", bezug="vorlage:logo", name="logo.png"),
        datei(id="fab4", anlage="a3", inhalt="###"), datei(id="fab5", anlage="a3", meta={"titel": "Plan EG", "fremd": {"tief": 1}, "gueltig": False})]}
    s, x = req(H, "/api/abgleichsdatei", ab, bob)
    pruefe(s == 200 and x.get("uebernommen") == 1 and x.get("dateien") == 2, "Abgleichsdatei: Änderung und zwei erlaubte Dateien übernommen", (s, x))
    codes = sorted((f.get("id"), f.get("code")) for f in x.get("fehler") or [])
    pruefe(codes == [("fab2", 403), ("fab3", 403), ("fab4", 422)], "abgelehnte Dateien stehen mit Grund in der Antwort", codes)
    s, x = req(H, "/api/dateien?anlage=a1", None, A)
    pruefe([d["id"] for d in x["liste"]] == [], "keine Datei an einer nicht freigegebenen Anlage", x)
    s, x = req(H, "/api/dateien?bezug=vorlage:logo", None, A)
    pruefe(x["liste"] == [], "Firmenvorlage aus der Abgleichsdatei nur vom Administrator", x)
    s, x = req(H, "/api/dateien?anlage=a3", None, A)
    m5 = next((d["meta"] for d in x["liste"] if d["id"] == "fab5"), None)
    pruefe(m5 == {"titel": "Plan EG", "gueltig": False}, "Angaben zur Datei: nur die bekannten", m5)
    s, x = req(H, "/api/abgleichsdatei", dict(ab, dateien=[datei(id="fab6", anlage="vorlagen", bezug="vorlage:logo", name="logo.png")], aenderungen=[]), A)
    pruefe(s == 200 and x.get("dateien") == 1, "Administrator: Firmenvorlage aus der Abgleichsdatei", (s, x))

    # ---------------- Bezug auf Auftrag oder Vorgang: nur, was der Benutzer sieht
    def senden(tok, rid, art, **felder):
        s, x = req(H, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": 0, "felder": felder}]}, tok)
        return (x.get("fehler") or [{}])[0].get("code") if s == 200 and x.get("fehler") else s
    pruefe(senden(bob, "nb1", "notiz", auftrag="au1", text="an fremdem Auftrag") == 403, "Notiz an einem nicht freigegebenen Auftrag abgelehnt")
    pruefe(senden(bob, "mb1", "mangel", pruefung="p1", text="an fremder Prüfung") == 403, "Mangel an einer nicht freigegebenen Prüfung abgelehnt")
    pruefe(senden(bob, "mb2", "mangel", vorgang="p1", text="an fremdem Vorgang") == 403, "Mangel an einem nicht freigegebenen Vorgang abgelehnt")
    pruefe(senden(bob, "nb2", "notiz", auftrag="au3", text="am eigenen Auftrag") == 200, "Notiz am freigegebenen Auftrag angenommen")
    pruefe(senden(bob, "nb3", "notiz", auftrag="aunochnicht", text="Auftrag folgt im selben Abgleich") == 200, "Bezug auf einen noch nicht gesendeten Auftrag bleibt möglich")
    pruefe(senden(tom, "nt1", "notiz", auftrag="au1", text="volle Sicht") == 200, "volle Sicht: unverändert")

    # ---------------- Feldtypen: klare Ablehnung, der Rest des Pakets bleibt
    for wert in ({"a": 1}, ["a1"], 5, True):
        s, x = req(H, "/api/sync", {"aenderungen": [{"id": "ty1", "art": "notiz", "basis": 0, "felder": {"anlage": wert, "text": "x"}},
                                                    {"id": "ty2", "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "gut"}}]}, tom)
        f = [(e.get("id"), e.get("code")) for e in x.get("fehler", [])] if s == 200 else None
        pruefe(s == 200 and f == [("ty1", 400)], "Feld „anlage“ als %s: abgelehnt, der zweite Eintrag kommt an" % type(wert).__name__, (s, str(x)[:200]))
    pruefe(U.hol(H, A, "ty2").get("d", {}).get("text") == "gut", "zweiter Eintrag gespeichert")
    for feld in ("auftrag", "pruefung", "vorgang", "objekt", "kunde"):
        pruefe(senden(tom, "ty3", "notiz", anlage="a1", text="x", **{feld: {"x": 1}}) == 400, "Feld „%s“ als Objekt abgelehnt" % feld)
    s, x = req(H, "/api/sync", None, tom, roh=('{"aenderungen":' + "[" * 100000 + "]" * 100000 + "}").encode())
    pruefe(s == 400, "tief geschachtelte Daten: 400 statt Serverfehler", (s, x))
    s, x = req(H, "/api/sync?seit=0", None, tom)
    pruefe(s == 200, "Abgleich läuft danach weiter", s)
finally:
    U.ende()
print("Servertests Eingaben: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
