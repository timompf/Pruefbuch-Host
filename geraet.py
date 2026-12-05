#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Start auf dem Gerät (nur Python-Standardbibliothek)

Startet ein vollständiges Servicebuch auf dem Gerät selbst (in der Android-App oder auf einem Laptop): Oberfläche, Datenbank und Dateien liegen
auf dem Gerät, erreichbar nur über http://127.0.0.1:<Port>. Damit ist das Servicebuch ohne jede Verbindung in vollem Umfang nutzbar – Anmeldung,
Prüfungen, Einsätze, Dokumente, Auswertungen. Mit dem Server wird das Gerät einmal gekoppelt (Einmal-Code des Administrators, Einstellungen ›
Benutzer › „Gerät koppeln“, oder am Gerät angefordert und freigegeben) und gleicht danach selbsttätig ab, sobald der Server erreichbar ist –
über das Netzwerk, in der Android-App auch über Bluetooth (siehe lib/kopplung.py). Die Inhalte der Datenbank und alle Dateien liegen auf dem
Gerät verschlüsselt (lib/tresor.py): AES-256-GCM mit dem Paket „cryptography“ (pip install cryptography), sonst ein Verfahren aus der
Standardbibliothek. Nach Ablauf der Sperrfrist öffnet sie nur eine Anmeldung mit Verbindung zum Server.

Start am Laptop:  python geraet.py            (danach http://127.0.0.1:48715 öffnen)
                  python geraet.py --port 48715 --daten ORDNER
In der Android-App startet es android_main.py.
"""
import os
import sys
import time

VERSION = "1.5.2"
PORT = 48715          # fest: Der Speicher der Oberfläche hängt an Adresse und Port – ein wechselnder Port ergäbe jedes Mal ein leeres Gerät
BASIS = os.path.dirname(os.path.abspath(__file__))


def start(daten=None, web=None, port=None, app=False, takt=10):
    """Startet das Servicebuch des Geräts im Hintergrund und liefert den Port (OSError, wenn der Port belegt ist)."""
    if BASIS not in sys.path:
        sys.path.insert(0, BASIS)
    import server
    daten = daten or os.path.join(BASIS, "geraet-daten")
    web = web or os.path.join(os.path.dirname(os.path.abspath(server.__file__)), "web")
    return server.geraet_start(daten, web, PORT if port is None else port, app=app, takt=takt)[1]


def main():
    a = sys.argv[1:]
    wert = lambda k, std: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else std
    try:
        port = start(daten=wert("--daten", None), port=int(wert("--port", PORT)), takt=float(wert("--takt", 10)))
    except OSError as e:
        print("Der Port ist belegt – läuft das Servicebuch auf diesem Gerät schon? (%s)" % e)
        return 1
    except RuntimeError as e:            # z. B. Paket cryptography fehlt
        print(e)
        return 1
    print("BMA Servicebuch %s – läuft auf diesem Gerät" % VERSION)
    print("  Im Browser öffnen: http://127.0.0.1:%d" % port)
    print("  Erster Start: mit dem Einmal-Code des Administrators koppeln (am Server: Einstellungen › Benutzer › „Gerät koppeln“).")
    print("  Beenden mit Strg+C. Dieses Fenster muss offen bleiben.")
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        print("Beendet.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
