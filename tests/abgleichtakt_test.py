"""Regeln für den Abgleich des Geräts (App, Laptop) mit dem Server: kurzes Sammeln, Fotos und Dateien nur im WLAN (lib/abgleichtakt.py).
Aufruf: python3 tests/abgleichtakt_test.py"""
import os, sys
BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASIS, "lib"))
import abgleichtakt as A

ok = nok = 0
def t(b, n, x=None):
    global ok, nok
    if b: ok += 1
    else:
        nok += 1; print("FEHLER", n, "" if x is None else x)

T = 10.0   # Takt des Geräts (Standard 10 s)
t(A.daten_faellig(100, 0, 0, T), "unbekannte Zeiten (z. B. nach Neustart): sofort")
t(not A.daten_faellig(100, 98, 98, T), "gerade geändert: noch sammeln")
t(A.daten_faellig(105, 98, 99, T), "5 s Ruhe nach der letzten Änderung: senden")
t(not A.daten_faellig(120, 95, 118, T), "Dauertippen, 25 s: noch sammeln")
t(A.daten_faellig(126, 95, 125, T), "Dauertippen, 31 s nach der ersten Änderung: senden")
t(A.daten_faellig(50, 98, 99, T), "Uhr zurückgestellt: senden")
TAG = 86400
t(A.FRIST == TAG, "Frist ein Tag")
t(A.datei_erlaubt("", False, 0) and A.datei_erlaubt("wlan", False, 0), "WLAN: immer")
t(not A.datei_erlaubt("", True, 60), "Standard, mobile Daten: frisches Foto wartet")
t(A.datei_erlaubt("", True, TAG), "Standard, mobile Daten: nach einem Tag trotzdem")
t(not A.datei_erlaubt("wlan", True, 30 * TAG), "nur WLAN: ohne Frist")
t(A.datei_erlaubt("sofort", True, 0), "sofort: auch mobil")
t(A.regel_rein("wlan") == "wlan" and A.regel_rein("sofort") == "sofort" and A.regel_rein("x") == "" and A.regel_rein(None) == "", "Regel prüfen")
t(A.alter_s("2026-12-21T10:00:00", A.zeit_aus("2026-12-21T11:00:00")) == 3600 and A.alter_s("", 1e9) >= A.FRIST and A.alter_s("kaputt", 1e9) >= A.FRIST, "Alter einer Datei (unbekannt: zählt als alt)")
print("Abgleichtakt (Gerät): %d bestanden, %d fehlgeschlagen" % (ok, nok))
sys.exit(1 if nok else 0)
