"""Servertests – Rechte am Datenordner unter Linux und macOS (30.12.2026):
Datenordner, Datenbank, Sicherungen, Protokoll und die Einstellungsdatei gehören nur dem Konto, unter dem das Programm läuft – bei jeder
Installationsart, auch im entpackten ZIP-Ordner und auf dem Laptop. Bestehende Ordner stellt das Programm beim Start um.
Aufruf: python tests/server_test_dateirechte.py"""
import os, stat, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


if os.name != "posix":
    print("übersprungen: Dateirechte dieser Art gibt es nur unter Linux und macOS"); sys.exit(0)


def offen(ordner):
    """Einträge unter dem Ordner (und er selbst), die Gruppe oder andere lesen, schreiben oder betreten dürfen"""
    aus = []
    for wurzel, dirs, dateien in os.walk(ordner):
        for n in [""] + dirs + dateien:
            p = os.path.join(wurzel, n) if n else wurzel
            if not os.path.islink(p) and os.stat(p).st_mode & 0o077:
                aus.append("%s %o" % (os.path.relpath(p, ordner), stat.S_IMODE(os.stat(p).st_mode)))
    return sorted(set(aus))


def lockern(ordner):
    """wie nach dem Entpacken des ZIP mit der üblichen Voreinstellung: Ordner 755, Dateien 644"""
    for wurzel, dirs, dateien in os.walk(ordner):
        os.chmod(wurzel, 0o755)
        for n in dateien:
            os.chmod(os.path.join(wurzel, n), 0o644)


os.umask(0o022)          # übliche Voreinstellung eines Benutzerkontos; der Server erbt sie beim Start
U = Umgebung()
DATEN, EINST = os.path.join(U.tmp, "daten"), os.path.join(U.tmp, "einstellungen.json")
try:
    print("Neue Installation")
    pruefe(stat.S_IMODE(os.stat(EINST).st_mode) == 0o644, "(Vorbedingung: Einstellungsdatei für alle lesbar angelegt)")
    U.start_host(); U.einrichten()
    s, x = req(U.host, "/api/sicherung", {}, U.A); pruefe(s == 200 and x.get("datei"), "Sicherung erstellen", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", {"absender": "tom@firma.example", "server": "smtp.example.org", "port": 587, "passwort": "Erfunden-1"}, U.tok["tom"], "PUT")
    pruefe(stat.S_IMODE(os.stat(DATEN).st_mode) == 0o700, "Datenordner nur für den Besitzer", oct(os.stat(DATEN).st_mode))
    pruefe(offen(DATEN) == [], "alles darin (Datenbank, Sicherung, Protokoll, Zertifikat) nur für den Besitzer", offen(DATEN)[:8])
    pruefe(len(os.listdir(os.path.join(DATEN, "sicherung"))) == 1 and os.path.exists(os.path.join(DATEN, "server.log")), "(Sicherung und Protokoll sind dabei)")
    pruefe(stat.S_IMODE(os.stat(EINST).st_mode) == 0o600, "Einstellungsdatei nur für den Besitzer", oct(os.stat(EINST).st_mode))
    pruefe(os.stat(os.path.join(U.tmp, "web")).st_mode & 0o055 == 0o055, "Programmdateien bleiben, wie sie waren")

    print("Bestehende Installation")
    U.stopp("host"); lockern(DATEN); os.chmod(EINST, 0o644)
    pruefe(len(offen(DATEN)) > 5, "(Vorbedingung: Ordner 755, Dateien 644)")
    U.start_host()
    pruefe(offen(DATEN) == [] and stat.S_IMODE(os.stat(EINST).st_mode) == 0o600, "nach dem Start wieder nur für den Besitzer", offen(DATEN)[:8])
    s, x = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "tomgeheim1"}); pruefe(s == 200 and x.get("token"), "Anmelden geht wie zuvor", (s, x))
    s, x = req(U.host, "/api/sicherung", {}, U.A); pruefe(s == 200 and offen(DATEN) == [], "eine weitere Sicherung: ebenso", (s, offen(DATEN)[:5]))
    U.stopp("host"); os.chmod(os.path.join(DATEN, "sicherung"), 0o750); U.start_host()
    pruefe(offen(DATEN) == ["sicherung 750"], "ein Unterordner, den der Betreiber später selbst freigibt (z. B. für ein Sicherungskonto), bleibt so", offen(DATEN)[:5])
    os.chmod(os.path.join(DATEN, "sicherung"), 0o700)

    print("Gekoppeltes Gerät (Laptop)")
    U.start_geraet("G1"); U.koppeln("G1", "tom")
    G = U.ger["G1"]["daten"]
    pruefe(offen(G) == [], "Datenordner des Geräts nur für den Besitzer", offen(G)[:8])
finally:
    U.ende()

print("\n%d Prüfungen bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
for f in fehler:
    print("  FEHLER: " + f)
sys.exit(1 if fehler else 0)
