"""Prüft an einem frisch installierten Server: ersten Administrator anlegen, anmelden, Dokument als PDF erzeugen – mit den Rechten des Dienstes.
Aufruf: python tests/installation_pdf.py PORT   (Rückgabe 0 = ok oder kein Browser vorhanden, 1 = Fehler)"""
import json, sys, urllib.error, urllib.request

BASIS = "http://127.0.0.1:%s" % sys.argv[1]


def ruf(pfad, daten=None, token=None):
    k = {"Content-Type": "application/json"}
    if token:
        k["Authorization"] = "Bearer " + token
    r = urllib.request.Request(BASIS + pfad, data=daten, headers=k)
    try:
        with urllib.request.urlopen(r, timeout=120) as a:
            return a.status, json.loads(a.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


s, x = ruf("/api/einrichten", json.dumps({"login": "chefin", "name": "Erika Muster", "passwort": "Probe-am-Kanal-7"}).encode())
if s != 200 or not x.get("token"):
    print("  FEHLER Administrator anlegen", s, x); sys.exit(1)
s, x = ruf("/api/dokument/pdf?anlage=a1&name=Probe", b"<html><body><p>Probe</p></body></html>", x["token"])
if s == 422 and "braucht der Server" in x.get("fehler", ""):
    print("  –   PDF übersprungen: kein Browser auf diesem Rechner"); sys.exit(0)
print("  ok  PDF aus dem Dienst heraus erzeugt" if s == 200 else "  FEHLER PDF %s %s" % (s, x))
sys.exit(0 if s == 200 else 1)
