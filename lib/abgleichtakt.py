"""Regeln für den Abgleich des Geräts (App, Laptop) mit dem Server – reines Modul ohne Abhängigkeiten (Test: tests/abgleichtakt_test.py;
Gegenstück in der Oberfläche: web/js/abgleichtakt.js).
1. Kurzes Sammeln: vorgemerkte Änderungen gehen eine halbe Taktlänge (Standard 5 s) nach der letzten Änderung gemeinsam an den Server,
   spätestens drei Takte (30 s) nach der ersten noch nicht gesendeten.
2. Fotos und Dateien über eine gemessene Verbindung (mobile Daten): Standard „nur im WLAN, spätestens nach einem Tag“, wahlweise „wlan“
   (ohne Frist) oder „sofort“. Datensätze gehen immer sofort; über Bluetooth gilt die Verbindung als nicht gemessen."""
import datetime

FRIST = 86400          # Sekunden: so lange wartet ein Foto über mobile Daten höchstens auf WLAN (Standardregel)
REGELN = ("", "wlan", "sofort")


def daten_faellig(jetzt, erste, letzte, takt):
    """erste/letzte = Zeitpunkt der ersten noch nicht gesendeten bzw. der letzten Änderung (0 = unbekannt, z. B. nach einem Neustart)."""
    if not erste or not letzte or jetzt < letzte:
        return True
    return jetzt - letzte >= 0.5 * takt or jetzt - erste >= 3 * takt


def datei_erlaubt(regel, gemessen, alter):
    """Darf eine Datei jetzt hoch- bzw. heruntergeladen werden? alter in Sekunden."""
    return not gemessen or regel == "sofort" or (regel != "wlan" and alter >= FRIST)


def regel_rein(r):
    return r if r in REGELN else ""


def zeit_aus(iso):
    """ISO-Zeit (Ortszeit, wie server.jetzt()) → Sekunden seit 1970; None, wenn unlesbar."""
    try:
        return datetime.datetime.fromisoformat(str(iso)).timestamp()
    except (TypeError, ValueError):
        return None


def alter_s(iso, jetzt):
    """Alter in Sekunden; unbekannte Zeit zählt als alt (lieber senden als ewig warten)."""
    z = zeit_aus(iso) if iso else None
    return FRIST if z is None else max(0.0, jetzt - z)
