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

## Automatische Updates

Neue Versionen spielt ein Zeitplan auf dem Docker-Rechner ein, denn ein Container kann sich nicht selbst ersetzen. Einmal einrichten, alle 10 Minuten:

- **Linux:** `crontab -e` (als root oder als Benutzer, der Docker bedienen darf) und diese Zeile, mit dem eigenen Pfad:
  ```
  */10 * * * * sh /pfad/zum/BMA-Servicebuch/docker/aktualisieren.sh >/dev/null 2>&1
  ```
- **Synology:** Systemsteuerung › Aufgabenplaner › Erstellen › Geplante Aufgabe › Benutzerdefiniertes Skript, Benutzer `root`, Wiederholung alle 10 Minuten, Befehl `sh /volume1/…/docker/aktualisieren.sh`. Das Projekt muss denselben Programmordner benutzen.

Alles Weitere steht im Programm unter Einstellungen › Server & Sicherung › Updates: automatisch (Vorgabe, 02:00 bis 04:00 Uhr) oder nur melden, „Jetzt aktualisieren“, letztes Ergebnis. Das erscheint, sobald der Zeitplan einmal gelaufen ist.

- Geladen wird nur eine vom Herausgeber freigegebene, unterschriebene Version. Der Server im Container kann weder Docker noch den Programmordner ändern.
- Startet die neue Version nicht, kommen Programm, Image und Datenbank von vorher zurück. Die vorigen Programmdateien liegen in `vorherige-version`, das vorige Image heißt `bma-servicebuch:vorher`.
- Eigene Änderungen gehören in `.env` oder `docker-compose.override.yml`. Ist `docker-compose.yml` selbst geändert, wird nichts eingespielt.
- Bei einem Programmordner aus Git gibt es kein automatisches Update, dort `git pull` verwenden.

## Update von Hand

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

- **Reverse-Proxy** davor (NAS, nginx, Traefik, Caddy): Alle Besucher haben für das Servicebuch die Adresse des Proxys, Wartezeiten nach Fehlversuchen gelten dann für sie gemeinsam; bekannte Browser zählen für sich. Er muss `X-Forwarded-Proto: https` mitsenden oder den Server selbst über `https://` ansprechen. Unverschlüsselte Anfragen weist der Server ab.
- Den ganzen Ordner `daten` in die Datensicherung aufnehmen.
- Der Datenordner gehört auf eine lokale Platte, nicht auf ein Netzlaufwerk: Die Datenbank (SQLite) kann dort Schaden nehmen.
- Nur im Büronetz oder über VPN freigeben, nicht direkt im Internet.
- Der Abgleich über **Bluetooth** geht im Container nicht. Wer ihn braucht, nimmt die Installation für Windows oder Linux.
- Prüfung des Images: `bash tests/docker_test.sh`.
