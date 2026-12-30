"""Servertests: Zählung der Fehlversuche bei der Anmeldung und Wartezeiten der Verbindungen.
Gerüst wie tests/sicherheit_test.py. Aufruf: python tests/server_test_anmeldung.py"""
import os, sys, socket, statistics, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


U = Umgebung({"wartezeit_kopf": 2})
try:
    U.start_host(); U.einrichten(("tom", "bob", "paula")); H = U.host

    def versuch(login, pw):
        return req(H, "/api/anmelden", {"login": login, "passwort": pw})[0]

    # ---------------- Sperre: fünf Versuche, auch wenn alle gleichzeitig kommen
    erg = []
    T = [threading.Thread(target=lambda i=i: erg.append(versuch("tom", "falsch%d" % i))) for i in range(40)]
    [t.start() for t in T]; [t.join() for t in T]
    pruefe(erg.count(401) <= 5 and erg.count(429) >= 35, "40 gleichzeitige Fehlversuche: höchstens 5 geprüft", (erg.count(401), erg.count(429)))
    pruefe(versuch("tom", PW["tom"]) == 429, "während der Sperre auch mit richtigem Passwort keine Anmeldung")
    # ---------------- ein Konto: Fehlversuche zählen, Erfolg setzt zurück
    for i in range(4):
        versuch("bob", "falsch")
    pruefe(versuch("bob", PW["bob"]) == 200, "nach vier Fehlversuchen meldet das richtige Passwort an")
    pruefe([versuch("bob", "falsch") for i in range(5)] == [401] * 5 and versuch("bob", "falsch") == 429, "danach wieder fünf Versuche bis zur Sperre")
    # ---------------- Antwortzeit verrät nicht, ob es den Anmeldenamen gibt

    def dauer(login):
        t = time.time(); versuch(login, "falsch"); return time.time() - t
    bekannt = statistics.median(dauer("paula") for i in range(3))
    fremd = statistics.median(dauer("niemand%d" % i) for i in range(5))
    pruefe(fremd > bekannt * 0.4, "unbekannter Anmeldename braucht ähnlich lange wie ein bekannter", (round(bekannt, 3), round(fremd, 3)))
    # sehr viele unbekannte Namen von einer Adresse kosten den Server keine Rechenzeit mehr, sperren aber niemanden aus
    t = time.time(); codes = {versuch("masse%d" % i, "x") for i in range(120)}; t = time.time() - t
    pruefe(codes == {401} and t < 120 * bekannt * 0.6, "Masse unbekannter Namen: weiter 401, ohne volle Rechenzeit je Anfrage", (codes, round(t, 2), round(bekannt, 3)))
    pruefe(versuch("paula", PW["paula"]) == 200, "andere Konten melden sich währenddessen an")

    # ---------------- angefangene Anfragen halten keine Verbindung offen
    def offen(s, sek):
        s.settimeout(sek)
        try:
            return s.recv(1) != b""       # b"" = der Server hat geschlossen
        except socket.timeout:
            return True
        except OSError:
            return False
    s1 = socket.create_connection(("127.0.0.1", U.hp)); s1.sendall(b"GET /api/status HTTP/1.1\r\nHost: x\r\n")
    pruefe(not offen(s1, 6), "Anfrage ohne Ende der Kopfzeilen: Verbindung wird nach der Wartezeit geschlossen")
    s1.close()
    # langsamer, aber vollständiger Aufruf: Kopfzeilen sofort, Inhalt nach einer Pause (länger als die Wartezeit für Kopfzeilen)
    inhalt = b'{"login":"paula","passwort":"%s"}' % PW["paula"].encode()
    s2 = socket.create_connection(("127.0.0.1", U.hp))
    s2.sendall(b"POST /api/anmelden HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: %d\r\n\r\n" % len(inhalt) + inhalt[:5])
    time.sleep(3.5); s2.sendall(inhalt[5:]); s2.settimeout(20)
    pruefe(s2.recv(15).startswith(b"HTTP/1.1 200"), "langsames Hochladen (Pause im Inhalt) geht weiter")
    s2.close()
    s, x = req(H, "/api/status")
    pruefe(s == 200, "Server antwortet danach normal", s)
finally:
    U.ende()
print("Servertests Anmeldung: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
