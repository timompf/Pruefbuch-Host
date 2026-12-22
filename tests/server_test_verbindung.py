"""Servertests – offene Verbindung (Befund 22.12.2026): Ein Anfrageinhalt, den eine Schnittstelle nicht liest, darf nicht in die nächste
Anfrage derselben Verbindung rutschen (sonst „{}GET“ → 501, und im Browser fehlt z. B. eine Programmdatei).
Aufruf: python tests/server_test_verbindung.py"""
import http.client, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from urllib.parse import urlparse
from sicherheit_test import Umgebung

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


U = Umgebung()
try:
    U.start_host()
    ziel = urlparse(U.host)

    def folge(m, pfad, inhalt, kopf=None):
        """Anfrage mit Inhalt, danach die Startseite über dieselbe Verbindung: (Status 1, Status 2)."""
        c = http.client.HTTPConnection(ziel.hostname, ziel.port, timeout=10)
        try:
            c.request(m, pfad, inhalt, dict({"Content-Type": "application/json"}, **(kopf or {})))
            r = c.getresponse(); r.read(); eins = r.status
            c.request("GET", "/index.html")      # http.client verbindet neu, wenn der Server das Ende der Verbindung angesagt hat
            r = c.getresponse(); r.read()
            return eins, r.status
        finally:
            c.close()

    for m, pfad, erwartet, was in (("POST", "/api/abmelden", None, "Abmelden"), ("POST", "/api/sync", 401, "Abgleich ohne Anmeldung"),
                                   ("PUT", "/index.html", 405, "nicht erlaubte Methode"), ("GET", "/index.html", 200, "Datei mit Inhalt in der Anfrage")):
        x = folge(m, pfad, b"{}")
        pruefe(x[1] == 200 and erwartet in (None, x[0]), "%s: nächste Anfrage derselben Verbindung geht durch" % was, x)
    x = folge("POST", "/api/sync", b"x" * 200000)
    pruefe(x == (401, 200), "großer ungelesener Inhalt: Antwort kommt an, danach geht es weiter", x)
    x = folge("POST", "/api/anmelden", b'{"login": "x", "passwort": "y"}')
    pruefe(x[1] == 200, "gelesener Inhalt: unverändert", x)
finally:
    U.ende()
print("Offene Verbindung: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
