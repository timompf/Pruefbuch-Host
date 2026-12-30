# Mitarbeit am BMA Servicebuch

Zwei Repositorys:
- **Pruefbuch-Host** (dieses): das Hauptprogramm – Server (`server.py`, `lib/`), Oberfläche (`web/`), Geräteprogramm (`geraet.py`), Tests (`tests/`).
- **pruefbuch-android**: die Android-App. Sie baut den Stand von `main` dieses Repositorys ein (Datei `HOST_REF` dort).

## Ablauf für jede Änderung
1. Aufgabe in `docs/TODO.md` (oder als Issue) mit deinem Namen versehen, damit niemand dasselbe baut.
2. Neuen Branch von `main`: `feature/<kurz>` für Neues, `fix/<kurz>` für Fehler, `docs/<kurz>` für Texte und Lastenhefte.
3. Arbeiten, mit Tests (zuerst ein Test, der fehlschlägt, dann der Code). Kleine Commits mit sprechender Nachricht. Was ein Modul in `web/js` mit `export` nach außen gibt, muss im Programm oder in einem Test verwendet werden (`tests/unbenutzt_test.mjs`); sonst entfernen oder das `export` weglassen.
4. Lokal prüfen: `bash tests/alle.sh` (bei Oberflächenänderungen `bash tests/alle.sh --browser`; schneller auf Rechnern mit mindestens zwei Kernen: `PARALLEL=2 bash tests/alle.sh --browser`).
5. Eintrag in `AENDERUNGEN.md` unter **Unveröffentlicht**.
6. Branch pushen, **Pull Request** nach `main` öffnen (Vorlage ausfüllen). GitHub lässt die Tests laufen – nur für Pull Requests (ein Push ohne Pull Request wird nicht getestet; bei Bedarf unter Actions › Tests › „Run workflow“ von Hand starten). Ein Entwurf (Draft) bekommt nur die schnellen Tests, die Browsertests folgen mit „Ready for review“. Ein neuer Push bricht den laufenden, veralteten Testlauf ab.
7. Die andere Person schaut drüber und gibt frei; erst dann zusammenführen („Squash and merge“ oder „Merge“).
8. Geräte erfahren von einer neuen Version erst, wenn der Besitzer sie freigibt (`docs/UPDATE-FREIGABE.md`). Jeder Push auf `main` mit noch nicht freigegebener Versionsnummer erzeugt das Release-ZIP und danach die Installationen (MSI, Flatpak, Linux-Server); die App wird in pruefbuch-android gebaut.
9. Installation ändern: alles unter `installation/`, geprüft auf GitHub (Ablauf „Installation“). Neue Programmdateien außerhalb von `lib/` und `web/` in `installation/paket.py` eintragen. Mitgelieferte Pakete nur mit Prüfsumme (`installation/anforderungen.txt`).

## Feste Regeln
- **Nie direkt auf `main` pushen.** `main` ist geschützt; alles läuft über Pull Requests mit grünen Tests.
- **Versionsnummer** (`VERSION` in `server.py`, `web/sw.js`, Über-Text, `LIES MICH.txt`) ändert nur der **Release-Pull-Request** (macht Timon bzw. wer das Release verantwortet). Feature-Pull-Requests lassen sie unverändert – sonst gibt es bei jedem zweiten Pull Request Konflikte. Neue Funktionen erhöhen die zweite Stelle (1.19.0 → 1.20.0); bei kleineren Änderungen (Korrekturen, Texte, kleine Verbesserungen) genügt die dritte Stelle (1.20.0 → 1.20.1).
- **Nicht gleichzeitig an denselben großen Dateien umbauen** (`server.py`, `web/js/app.js`, `web/js/anlage.js`): vorher absprechen. Neue Funktionen möglichst in eigene Module.
- **Das Repository ist öffentlich** – alles, was eingecheckt wird, kann jeder lesen, auch nach dem Löschen noch im Verlauf, in Pull Requests und in den Release-ZIPs. Siehe „Vertrauliches“ unten.
- Vor dem Weiterarbeiten an einem älteren Branch `main` hereinholen (`git merge main`) und Konflikte selbst lösen.
- Größere Vorhaben zuerst als Entwurf (`docs/superpowers/specs/`) abstimmen, dann Plan, dann Code.
- **Fremde Bausteine der Bauabläufe nur mit Prüfsumme:** GitHub-Aktionen als `uses: besitzer/name@<volle Kennung, 40 Zeichen>  # v1.2.3`, Docker-Grundabbilder als `FROM name:marke@sha256:…`. Die Kennung zu einer Version nennt `git ls-remote https://github.com/besitzer/name refs/tags/v1.2.3` (bei zwei Zeilen gilt die mit `^{}`). Neue Stände schlägt Dependabot vor (`.github/dependabot.yml`); kommt von dort nichts, einmal im Quartal von Hand nachsehen. `tests/lieferkette_test.mjs` prüft das.

## Vertrauliches – strenge Regeln
- **Nie einchecken:** Kennwörter, Tokens, Signaturschlüssel (`*.jks`, `*.p12`), private Schlüssel (`*.pem`, `*.key`), `.env`-Dateien. Geheimnisse gehören in **Settings › Secrets and variables › Actions**.
- **Nie einchecken:** echte Kunden-, Anlagen- oder Personendaten (Namen, Anschriften, Telefon, Mail, Seriennummern, Ereignisspeicher, Fotos von Anlagen) und **keine Datei aus „Fachwissen“** – auch nicht verändert als Testdatei, auch nicht „nur kurz“. Herstellerunterlagen bleiben auf dem eigenen Rechner.
- **Testdaten nur erfunden** (`tests/beispieldaten/`): Firmen wie „Muster GmbH“, Anschriften wie „Musterweg 1“, Mailadressen auf `example.org` oder `*.example`, Seriennummern ausgedacht. Wer einen echten Export als Vorlage braucht, übernimmt nur den Aufbau (Spalten, Format) und erfindet alle Werte.
- `tests/vertraulich_test.py` (Teil von `tests/alle.sh`) prüft alle eingecheckten Dateien auf verbotene Dateiarten, private Schlüssel, Tokens, Kennwörter, Mailadressen außerhalb erfundener Domains und Kopien bekannter „Fachwissen“-Dateien. Schlägt er an: Datei ersetzen – **nicht** den Test abschwächen.
- Vor jedem Commit `git status` lesen und keine Datei aufnehmen, deren Herkunft unklar ist.
- Ist doch etwas Vertrauliches auf GitHub gelandet: sofort dem Repository-Inhaber melden. Ein Kennwort oder Schlüssel gilt dann als verbraucht und wird ersetzt; Löschen allein genügt nicht.

## Mit Claude arbeiten
Claude liest `CLAUDE.md` in diesem Repository und hält sich an dieselben Regeln. Gib Claude die Aufgabe und den Branch-Namen; Claude legt den Branch an, arbeitet testgetrieben, pusht den Branch und öffnet den Pull Request – zusammenführen tut ein Mensch.

## Einmalig einrichten (Repository-Besitzer)
- Settings › Collaborators: zweite Person einladen (beide Repositorys).
- Settings › Branches › Regel für `main`: „Require a pull request before merging“ (1 Freigabe), „Require status checks to pass“ (Prüfungen „Node- und Servertests“ und „Browsertests“), „Do not allow bypassing“.
- pruefbuch-android › Settings › Secrets: `HOST_TOKEN` (Lesezugriff auf Pruefbuch-Host) und die Signatur-Secrets `SB_KEYSTORE_B64`, `SB_KEYSTORE_PW`, `SB_KEY_ALIAS`, `SB_KEY_PW`.
- optional Pruefbuch-Host › Settings › Secrets: `ANDROID_DISPATCH_TOKEN` (startet nach jedem Release den App-Bau).
