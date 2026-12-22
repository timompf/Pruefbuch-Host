# Installation für Windows und Linux – Entwurf (22.12.2026)

**Stand: Entwurf, Umfang noch nicht freigegeben** (Rückfrage an den Auftraggeber läuft). Vor der Freigabe wird nichts gebaut.

Auftrag (Timon, 22.12.2026): „können wir zu der browseroberfläche eine installation erstellen, für linux und windows“

## Ziel
Das Servicebuch lässt sich auf einem Rechner ohne Vorkenntnisse installieren: eine Datei starten, wenige Fragen, danach öffnet sich die Oberfläche. Heute: ZIP entpacken, Python (und auf Laptops `cryptography`) selbst installieren, Skript starten, Fenster offen lassen.

**Nicht-Ziele:** selbsttätige Updates aus dem Netz, macOS, ARM-Rechner, Ersatz für Docker/NAS. ZIP und Docker bleiben.
**Darf nicht passieren:** Update oder Deinstallation löscht Daten; ein zweiter, leerer Server entsteht neben einem vorhandenen.

## Umfang (Vorschlag)
| Form | Für | Grundlage | Erreichbar |
|---|---|---|---|
| Server | ein Rechner im Büro | `server.py` | im Firmennetz, Port 8080 / https 8443 |
| Laptop | Techniker, auch offline | `geraet.py`, wird mit dem Server gekoppelt | nur am Gerät, `127.0.0.1:48715` |

Ein Paket je Betriebssystem, die Auswahl steht auf der ersten Seite. Büro-PCs brauchen keine Installation, nur den Browser.

## Wege
| Weg | Vorteil | Nachteil |
|---|---|---|
| **A: Quelltext + mitgeliefertes Python** (Vorschlag) | gleicher Code wie ZIP und App, Fehler nachvollziehbar, kein Umbau | Paket größer als das ZIP |
| B: PyInstaller (eine Programmdatei) | wirkt wie ein gewöhnliches Programm | Pfade müssten umgebaut werden, Virenscanner schlagen öfter an |
| C: Pakete je Verteilung (deb, rpm, Arch) | Updates über die Paketverwaltung | drei Pakete zu pflegen, je Verteilung andere Python-Version |

## Windows
- `BMA-Servicebuch-Setup-<Version>.exe`, gebaut mit Inno Setup, Oberfläche Deutsch. Python aus dem offiziellen NuGet-Paket, dazu `cryptography`.
- **Server:** Setup fordert Administratorrechte an. Programm unter `Program Files`, Daten und Einstellungen unter `ProgramData\BMA Servicebuch`. Geplante Aufgabe beim Hochfahren und Firewall-Regeln wie in „Autostart einrichten.cmd“.
- Der Datenordner ist nur für SYSTEM und Administratoren beschreibbar: In den Einstellungen stehen Programmpfade, die der Server mit hohen Rechten ausführt.
- **Laptop:** ohne Administratorrechte, alles im Benutzerprofil. Eintrag im Startmenü; startet das Programm im Hintergrund, falls es nicht läuft, und öffnet die Oberfläche.
- Ohne Signaturzertifikat warnt Windows („unbekannter Herausgeber“). Die Hilfe beschreibt den Schritt.

## Linux
- `BMA-Servicebuch-<Version>-linux-x86_64.run`, selbstentpackend, für Verteilungen mit systemd (Debian/Ubuntu, Fedora, Arch und Verwandte). Fragen im Terminal, alle Antworten auch als Parameter.
- **Server:** mit `sudo`; Programm `/opt/bma-servicebuch`, Daten `/var/lib/bma-servicebuch`, eigener Benutzer ohne Anmeldung, systemd-Dienst. Firewall: Regeln für `ufw`/`firewalld` nur nach Rückfrage.
- **Laptop:** ohne `sudo`, unter `~/.local/share`, mit Menüeintrag.
- **Risiko Bluetooth:** Viele fertige Python-Pakete für Linux enthalten kein Bluetooth (`AF_BLUETOOTH` fehlt). Der Abgleich App ↔ Laptop braucht es. Der Bau bricht ab, wenn es im mitgelieferten Python fehlt; dann wird Python mit den BlueZ-Kopfdateien selbst gebaut.

## Gemeinsame Regeln
- **Daten getrennt vom Programm.** Dafür bekommt `server.py` den Parameter `--einstellungen PFAD`; ohne ihn bleibt alles wie bisher (ZIP, Docker, App unverändert).
- **Update:** neue Datei darüber installieren. Vorher Programm anhalten und Datenbank sichern; antwortet die neue Version nicht, kommt die alte samt Datenbank zurück. Ältere über neuere Version: abgelehnt.
- **Umstieg vom ZIP:** Setup fragt nach dem bisherigen Ordner, kopiert `daten` und `einstellungen.json` und lässt das Original stehen. Vorher muss der alte Server beendet sein; die alte geplante Aufgabe wird ersetzt.
- **Port belegt:** Meldung vor der Installation. Server: anderer Port wählbar. Laptop: fester Port, weil der Browserspeicher daran hängt.
- **Deinstallation:** Daten bleiben, der Ort wird genannt.
- Lizenztexte der mitgelieferten Bestandteile liegen im Programmordner.
- PDF-Umwandlung und Plan-Verkleinerung nutzen weiter Edge/Chrome/Chromium bzw. Ghostscript, wenn vorhanden; nicht mitgeliefert.

## Bau und Prüfung
- Neuer Ordner `installation/`; Arbeitsablauf auf GitHub baut beide Dateien und hängt sie beim Release neben das ZIP. Versionen und Prüfsummen der Fremdbestandteile sind festgeschrieben.
- Prüfung auf echten Windows- und Linux-Rechnern von GitHub, Linux zusätzlich in Debian, Fedora und Arch: installieren → Oberfläche antwortet → Datensatz anlegen → Update → Datensatz noch da → deinstallieren → Daten noch da. Je Form.
- Nicht automatisch prüfbar: Bluetooth, Windows-Warnung beim Start, Neustart des Rechners. Das prüft der Auftraggeber einmal.
- Hilfe: Wiki-Seite „Installation“ und Abschnitt in `LIES MICH.txt`.

## Offen
- Umfang: beide Formen, nur Server oder nur Laptop.
