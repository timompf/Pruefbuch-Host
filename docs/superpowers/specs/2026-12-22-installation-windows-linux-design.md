# Installation für Windows und Linux – Entwurf und Umsetzung (22.12.2026)

Aufträge (Timon, 22.12.2026): „können wir zu der browseroberfläche eine installation erstellen, für linux und windows“ – Umfang: Server und Laptop. Danach: „können wir auf beiden platformen daraus ein Sandbox-Programm machen? Also unter Linus am besten ein flatpack und unter windows ein .msi?“

## Ziel
Eine Datei starten, wenige Fragen, danach steht die Oberfläche bereit – ohne Python-Installation unter Windows, ohne offenes Fenster, so weit wie möglich abgeschottet.

**Nicht-Ziele:** selbsttätige Updates aus dem Netz, macOS, ARM-Rechner, Ersatz für Docker/NAS. ZIP und Docker bleiben.
**Darf nicht passieren:** Update oder Deinstallation löscht Daten; ein zweiter, leerer Server entsteht neben einem vorhandenen.

## Formen
| | Laptop (`geraet.py`, `127.0.0.1:48715`) | Server (`server.py`, 8080 / https 8443) |
|---|---|---|
| Windows | MSI je Benutzer, ohne Administratorrechte | dasselbe MSI für den Rechner, Windows-Dienst mit eigenem Konto `NT SERVICE\BMAServicebuch` |
| Linux | Flatpak, nur Netzwerk und Bluetooth | `.run`, systemd-Dienst mit eigenem Benutzer und Abschottung |

Büro-PCs brauchen nur den Browser.

## Wege
| Weg | Entscheidung |
|---|---|
| Quelltext mit Python-Laufzeit | **gewählt:** gleicher Code wie ZIP und App. Windows: Python aus dem NuGet-Paket der Python Software Foundation. Flatpak: Python der Laufzeitumgebung. Linux-Server: Python des Systems (ab 3.11) |
| PyInstaller | verworfen: Umbau der Pfade, Virenscanner schlagen öfter an |
| Server als Flatpak | geht nicht: Flatpak richtet keinen Systemdienst ein, der ohne Anmeldung startet |
| MSIX statt MSI | verworfen für jetzt: Nur MSIX kann unter Windows abschotten, lässt sich aber nur mit vertrauenswürdigem Zertifikat oder über den Microsoft Store installieren. MSI selbst ist keine Sandbox |
| WiX 6/7 | verworfen: ab Version 6 gilt die „Open Source Maintenance Fee“; WiX 5.0.2 genügt |

## Regeln
- **Daten getrennt vom Programm** (`installation/installiert.py`; `server.py` und `geraet.py` bleiben unverändert):
  Windows-Server `ProgramData\BMA Servicebuch`, Windows-Laptop `%LOCALAPPDATA%\BMA Servicebuch`, Linux-Server `/var/lib/bma-servicebuch`, Flatpak `~/.var/app/io.github.timompf.Servicebuch/data/bma-servicebuch`.
- Der Datenordner des Servers ist nur für Dienst und Administratoren lesbar. In den Einstellungen stehen Programmpfade, die der Dienst ausführt.
- **Update:** neue Datei darüber installieren. Vor dem ersten Start der neuen Version wird die Datenbank nach `vor-update` gesichert (die letzten drei). Antwortet der Server danach nicht, kommt die alte Version samt Datenbank zurück. Ältere über neuere Version wird abgelehnt.
- **Übernahme aus dem ZIP-Ordner:** Datenbank, Dateien, Einstellungen und eigenes Zertifikat werden kopiert; das Original bleibt. Abgelehnt, solange der alte Server läuft oder am Ziel schon Daten liegen. Die frühere geplante Aufgabe entfernt der Benutzer selbst (steht in der Anleitung).
- **Deinstallation** lässt die Daten stehen.
- PDF-Umwandlung und Plan-Verkleinerung nutzen weiter Edge/Chrome/Chromium bzw. Ghostscript des Rechners.
- Mitgelieferte Pakete sind mit Prüfsumme festgeschrieben (`installation/anforderungen.txt`, `bauen.ps1`).

## Prüfung
`tests/installation_test.py` (überall) und auf GitHub (`.github/workflows/installation.yml`): installieren, Update mit Daten, absichtlich kaputtes Update, ältere Version, Deinstallation, Übernahme. Windows-Rechner; Ubuntu, Debian, Fedora, Arch für den Server; Flatpak auf Ubuntu.
Nicht automatisch prüfbar: Bluetooth, Fenster des Windows-Setups, Windows-Warnung „unbekannter Herausgeber“, Neustart.
