# BMA Servicebuch als Docker-Anwendung

Für NAS (Synology, QNAP …), Linux-Server oder jeden Rechner mit Docker und Compose. Der Server läuft im Container, die Büro-PCs nutzen den Browser, Handys und Laptops koppeln sich.

## Einrichten

1. Programm holen: ZIP der [neuesten Version](https://github.com/timompf/Pruefbuch-Host/releases/latest) entpacken oder `git clone https://github.com/timompf/Pruefbuch-Host.git`.
2. Im Programmordner (dort liegt `docker-compose.yml`) eine Datei `.env` anlegen, mit der Adresse dieses Rechners im Netz:
   ```
   SB_ADRESSE=192.168.1.10
   ```
3. Starten (der erste Bau lädt einige hundert MB und dauert mehrere Minuten):
   ```
   docker compose up -d --build
   ```
4. `https://192.168.1.10:8080` öffnen, die Warnung des Browsers zum eigenen Zertifikat bestätigen und **sofort** den Administrator anlegen.

Synology: Container Manager › Projekt › Erstellen, als Pfad den Programmordner wählen und die vorhandene `docker-compose.yml` verwenden.

## Einstellungen in `.env`

| Name | Vorgabe | Bedeutung |
| --- | --- | --- |
| `SB_ADRESSE` | leer | IP-Adresse oder Name dieses Rechners, ohne `http://` und Port. Steht im QR-Code zum Koppeln. Leer: die Adresse, mit der der Browser den Server geöffnet hat |
| `SB_PORT` | 8080 | Port für Browser und Geräte (https; `http://` leitet um) |
| `SB_HTTPS_PORT` | 8443 | Zusätzlicher Port für Geräte, die mit einer früheren Version gekoppelt wurden (https) |
| `SB_DATEN` | `./daten` | Ordner für alle Daten |
| `PUID`, `PGID` | 1000 | Besitzer der Dateien im Datenordner (Zahlen aus dem Befehl `id`) |
| `TZ` | Europe/Berlin | Zeitzone |

Nach einer Änderung: `docker compose up -d`.

Alles Übrige (Uhrzeit und Anzahl der Sicherungen, `sicherung_passwort`, eigenes Zertifikat …) steht in `daten/einstellungen.json`; danach `docker compose restart`. Pfade darin gelten im Container, z. B. `"zertifikat": "/daten/zertifikat/firma.crt"`.

## Update

Den Datenordner behalten, das Programm ersetzen (`git pull` oder neues ZIP über den Ordner entpacken), dann:

```
docker compose up -d --build
```

Vor dem ersten Start der neuen Version wird die Datenbank nach `daten/vor-update` kopiert (die letzten drei bleiben). Eine ältere Version startet nicht auf neueren Daten.

**Zurück zur vorigen Version:** `docker compose down`, in `daten` die Datei aus `vor-update` als `servicebuch.db` einsetzen, `servicebuch.db-wal`, `servicebuch.db-shm` und `installation.json` löschen, alte Programmversion einspielen, `docker compose up -d --build`. Eingaben seit dem Update gehen dabei verloren.

## Umstieg von ZIP, Windows- oder Linux-Installation

Bisherigen Server beenden. Den Inhalt seines Ordners `daten` in den neuen Datenordner kopieren, sodass `daten/servicebuch.db` vorhanden ist. Dann starten. Benutzer, Dateien, Zertifikat und Kopplungen bleiben; ändert sich die Adresse des Servers, sie in den Geräten anpassen. Eigene Werte aus der alten `einstellungen.json` (z. B. `sicherung_passwort`) in `daten/einstellungen.json` übertragen.

Wer Docker schon mit einer früheren Version benutzt hat, macht einfach das Update; der Datenordner passt.

## Nützliche Befehle

| Zweck | Befehl |
| --- | --- |
| Protokoll ansehen | `docker compose logs -f` |
| Zustand (`healthy`) | `docker compose ps` |
| Administrator-Passwort neu setzen | `docker compose exec bma-servicebuch python docker/start.py admin` |
| Verschlüsselte Sicherung lesbar machen | `docker compose exec bma-servicebuch python docker/start.py entschluesseln /daten/sicherung/DATEI.db.enc` |
| Anhalten | `docker compose down` (die Daten bleiben) |

## Wichtig

- **Reverse-Proxy** davor (NAS, nginx, Traefik, Caddy): Er muss `X-Forwarded-Proto: https` mitsenden oder den Server selbst über `https://` ansprechen. Unverschlüsselte Anfragen weist der Server ab.
- Den ganzen Ordner `daten` in die Datensicherung aufnehmen.
- Der Datenordner gehört auf eine lokale Platte, nicht auf ein Netzlaufwerk: Die Datenbank (SQLite) kann dort Schaden nehmen.
- Nur im Büronetz oder über VPN freigeben, nicht direkt im Internet.
- Der Abgleich über **Bluetooth** geht im Container nicht. Wer ihn braucht, nimmt die Installation für Windows oder Linux.
- Prüfung des Images: `bash tests/docker_test.sh`.
