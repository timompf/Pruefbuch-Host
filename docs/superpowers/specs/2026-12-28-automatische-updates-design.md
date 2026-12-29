# Automatische Updates über GitHub – Entwurf

Stand 28.12.2026, **Weg A freigegeben** (Timon, 28.12.2026: „A. achte dabei besonders auf sicherheit, da das repository öffentlich ist“). Auftrag (Timon): „können wir für alles eine update benachrichtigung und ein automatisches update über das githuhb repository einrichten?“ „Alles“ heißt hier: jede Installationsart von Server und Laptop sowie die Android-App.

## Ziel
Eine freigegebene Version kommt ohne Handarbeit auf alle Geräte. Wo das System das nicht zulässt, meldet das Programm die neue Version und braucht höchstens eine Bestätigung.

**Darf nicht passieren:** Datenverlust; ein Neustart mitten in der Arbeit; eine ungeprüfte oder fremde Version auf den Geräten; eine App, die neuer ist als ihr Server.

**Nicht-Ziele:** Rückkehr zu einer älteren Version per Knopf, Vorabversionen für einzelne Geräte, Verteilung der Pakete über den eigenen Server (jedes Gerät lädt selbst von GitHub).

## Ausgangslage
- Beide Repositorys sind öffentlich: Die Geräte können ohne Anmeldung prüfen und laden.
- Jeder Push auf `main` veröffentlicht heute sofort ein Release. MSI, Flatpak und `.run` folgen rund 20 Minuten später, die APK entsteht getrennt. Dieselbe Version wird dabei gelöscht und neu angelegt.
- Alle Installationsarten sichern vor dem ersten Start einer neuen Version die Datenbank (`vor-update`). MSI-Server und `.run` kehren bei einem Fehlstart selbst zur alten Version zurück.

## Wege zur Freigabe
| Weg | Bewertung |
|---|---|
| **A: Freigabe durch einen Klick, danach automatisch** (Empfehlung) | Das Release entsteht wie bisher. Erst Timons Klick auf GitHub gibt es für die Geräte frei. Zeit zum Prüfen; unvollständige Releases erreichen niemanden. |
| B: Sofort nach jedem Zusammenführen | Kein Klick. Ein Fehler ist in der nächsten Nacht auf allen Geräten; die App kann nicht zurück. |
| C: Nur Benachrichtigung, Update von Hand | Am vorsichtigsten. Jedes Gerät braucht einen Klick, der Auftrag ist nur halb erfüllt. |

## Freigabe und Echtheit (Weg A)
1. `release.yml` baut wie bisher. Existiert die Version schon als freigegebenes Release, bricht der Lauf ab, statt sie zu überschreiben.
2. Der Schritt „Update freigeben“ wartet in der GitHub-Umgebung `freigabe` auf die Bestätigung von timompf.
3. Er prüft, dass ZIP, MSI, Flatpak, `.run` **und** APK mit gleicher Version vorliegen, und hängt `update.json` an das Release: Version, kurze Neuerungen, je Datei Name, Größe und SHA-256.
4. `update.json` ist mit Ed25519 unterschrieben. Der private Schlüssel liegt nur als Secret in der Umgebung `freigabe`, der öffentliche im Programm. Geprüft wird vor jeder Installation. Die Prüfsumme von GitHub allein reicht nicht: Wer ein Release austauschen kann, tauscht auch sie aus.
5. Ohne gültige Unterschrift gibt es weder Hinweis noch Update. Niedrigere Versionen werden abgelehnt.

## Sicherheit bei öffentlichem Repository
Der Quelltext und alle Prüfungen sind bekannt; geschützt ist allein der Schlüssel.

| Angriff | Schutz |
|---|---|
| Pull Request von Fremden will an den Schlüssel | Secret liegt nur in der Umgebung `freigabe`: nur Branch `main`, nur nach Bestätigung durch den Besitzer. Der Schritt nutzt keine fremden Actions und lädt keine Pakete nach |
| Datei am Release wird ausgetauscht | vor der Freigabe: Vergleich mit den Prüfsummen des Baus; danach: Größe und SHA-256 aus den unterschriebenen Angaben |
| Fremde App unter unserem Namen | Freigabe prüft das Zertifikat der APK; der frühere, öffentlich gewordene Schlüssel wird abgelehnt |
| Alte Version mit bekannter Lücke anbieten | gleiche und ältere Versionen werden immer abgelehnt |
| Umleitung auf fremde Server, manipulierte Dateinamen | nur https zu GitHub; Adressen und Namen bildet das Programm selbst |
| Schadtext in den Neuerungen | Länge begrenzt, Ausgabe nur über `esc()` |
| Serverdienst übernommen, will über das Update Administratorrechte | Teil 2: Die Aufgabe mit Rechten lädt und prüft selbst, in einem Ordner, den der Dienst nicht beschreiben kann |
| Schlüssel wird bekannt | Reserveschlüssel, offline aufbewahrt, ist schon in allen Geräten hinterlegt |

**Restrisiken:** Wer das GitHub-Konto des Besitzers übernimmt, kann freigeben (deshalb Zwei-Faktor-Anmeldung). Wer das Netz stört, kann Updates verzögern, aber keine falschen einspielen. Schadcode, der unbemerkt nach `main` gelangt und freigegeben wird, erkennt keine Unterschrift.

## Reihenfolge
Der Server prüft täglich bei GitHub und aktualisiert sich zuerst. Gekoppelte Geräte erfahren beim Abgleich die Version ihres Servers und gehen **höchstens bis zu dieser**. So kommt die App nie vor dem Server an; das ist auch für „https ist Pflicht“ (#136) nötig. Ein nicht gekoppelter Laptop prüft selbst.

## Je Installationsart
| Installation | Update | Beteiligung |
|---|---|---|
| Linux-Server (`.run`) | Eigener systemd-Timer mit root-Rechten lädt, prüft und startet die neue `.run --ja` | keine |
| Windows-Server (MSI) | Geplante Aufgabe im Systemkonto: `msiexec /qn` | keine |
| Windows-Laptop (MSI) | Laden im Hintergrund, Installation beim Schließen des Fensters | keine |
| Linux-Laptop (Flatpak) | *Geändert 29.12.2026, siehe „Teil 3“.* Das unterschriebene ZIP liegt im Datenordner, das Paket startet daraus; wirksam beim nächsten Start | keine |
| Docker | *Geändert 29.12.2026, siehe „Teil 3“.* Der Container kann sich nicht selbst ersetzen: Ein mitgeliefertes Skript lädt das unterschriebene ZIP und baut das Image wie bisher auf dem Rechner | Zeitplan einmal einrichten |
| ZIP | Laden und prüfen, beim Neustart Programmdateien tauschen (alte bleiben als Kopie); Daten und `einstellungen.json` unberührt | keine, sonst Hinweis bei schreibgeschütztem Ordner |
| Android-App | Laden im WLAN, Installation über Android (`PackageInstaller`) | erstes Mal Erlaubnis und Bestätigung; danach ab Android 12 meist ohne, sonst je Update ein Tipp |

Der Serverdienst selbst bekommt keine zusätzlichen Rechte. Er legt nur einen Wunsch („jetzt aktualisieren“) ab; die Aufgabe mit Rechten lädt und prüft selbst und vertraut keiner Datei des Dienstes.

## Oberfläche
- **Server, Administrator:** Hinweis in „Mein Bereich“: „Version 1.31.0 ist verfügbar, wird heute Nacht eingespielt“ mit „Jetzt aktualisieren“ und „Neuerungen“.
- **Einstellungen › Server & Sicherung, Abschnitt „Updates“:** automatisch / nur melden, Zeitfenster (Vorgabe 02:00–04:00), letzte Prüfung, letztes Ergebnis. Kein neuer Reiter.
- **App und Laptop:** Hinweis erst, wenn der Server so weit ist. Nie während eines geöffneten Vorgangs; „Später“ ist immer möglich. Schalter unter „Geräte & Abgleich“.
- **Andere Benutzer im Browser** sehen nichts. Nach dem Update lädt die Seite beim nächsten Wechsel neu, nicht gespeicherte Eingaben bleiben.
- Scheitert ein Update, steht das mit Grund beim Administrator; dieselbe Version wird nicht jede Nacht erneut versucht.
- Ohne Internet passiert nichts, auch keine Fehlermeldung. An GitHub gehen keine Kundendaten und keine Kennung.

## Was nur Timon einrichten kann
- GitHub: Umgebung `freigabe` mit sich als Prüfer, Secret mit dem Schlüssel, Pages einschalten, Paket auf ghcr.io öffentlich stellen. Eine Anleitung liegt der Umsetzung bei.
- Die erste Version mit dieser Funktion auf jedem Gerät noch einmal von Hand installieren.
- **Android-Entwicklerprüfung – betrifft die App auch ohne diesen Auftrag:** Google weitet sie ab Januar 2027 schrittweise auf alle Länder und Installationsquellen aus; ein Datum für Deutschland ist nicht genannt. Danach lassen sich Apps nicht registrierter Entwickler nur noch über einen umständlichen Sonderweg installieren **und aktualisieren**. Zwei Konten: „Limited Distribution“ kostenlos ohne Ausweis (laut Blog bis 50 Geräte, laut älterer FAQ 20) oder „Full Distribution“ (25 $, mit Identitätsprüfung). Quellen: <https://developer.android.com/blog/posts/android-developer-verification-2027>, <https://developer.android.com/developer-verification/guides/faq>.

## Umsetzung in Teilen
1. Freigabe, `update.json`, Prüfung der Unterschrift, Hinweis und Einstellungen am Server
2. Linux-Server, Windows-Server, ZIP
3. Windows-Laptop, Flatpak-Quelle, Docker-Image
4. Android-App (eigener Pull Request in pruefbuch-android)

Teil 1 ist umgesetzt: Freigabe, Prüfung und Hinweis.

Teil 2 ist umgesetzt:
- Der Dienst schreibt `update-wunsch.json` (Modus, Zeitfenster, Zufallswert je Knopfdruck). `einspielen.py` läuft als root alle fünf Minuten, liest nur diese Angaben und schreibt sein Ergebnis nach `/var/lib/bma-servicebuch-update/stand.json`.
- `einrichten.sh` arbeitet im Datenordner als Dienstkonto. Vorher hätte ein übernommener Dienst dort Verweise auslegen können, in die root beim Update schreibt.
- Windows: dieselbe Datei als geplante Aufgabe im Systemkonto; Ablage `C:\Program Files\BMA Servicebuch Update`. Das Setup läuft losgelöst weiter, weil es auch die laufenden Dateien ersetzt; das Ergebnis stellt der nächste Durchlauf fest.
- ZIP: laden, prüfen, entpacken, Probelauf mit Kopie der Datenbank, Tausch, Neustart. Windows nur über `Server starten.cmd`, weil sonst niemand das Programm wieder startet. Hier schützt keine Rechtetrennung: Der Server darf seine eigenen Dateien ändern.
- Ein abgebrochener Download wird in der nächsten Nacht wiederholt, eine gescheiterte Installation nicht.

## Prüfung
Automatisch: Unterschrift falsch, Datei verändert, ältere Version, Abbruch beim Laden, kein Internet, kaputte neue Version (Rückkehr zur alten), Gerät nie neuer als Server. Installationen auf GitHub gegen eine nachgestellte Update-Quelle. Von Hand (Timon): Android-Bestätigung am echten Handy, Flatpak-Nachfrage, NAS.

## Teil 3: Umsetzung und Abweichungen (29.12.2026)
- **Flatpak ohne eigene Quelle auf GitHub Pages.** Eine Flatpak-Quelle bräuchte einen zweiten Schlüssel (GPG), das Einschalten von Pages und könnte ein Gerät an der Version seines Servers vorbei aktualisieren. Stattdessen: ZIP mit derselben Unterschrift wie überall, vor jedem Start neu geprüft und frisch entpackt. Startet eine neue Version nicht, läuft im selben Aufruf wieder die vorige samt Datenbank.
  Grenze: Fensterprogramm und Pakete (`cryptography`) kommen weiter aus dem Flatpak. Braucht eine Version sie neuer, wird `HUELLE_NOETIG` (`lib/geraetupdate.py`) und `HUELLE` (`installation/installiert.py`) erhöht; das Gerät bittet dann um das neue Paket.
- **Docker ohne ghcr.io.** Ein fertiges Image wäre durch unsere Unterschrift nicht gedeckt und müsste erst öffentlich gestellt werden. Stattdessen `docker/aktualisieren.sh` (Zeitplan): prüft und lädt in einem Hilfscontainer, baut, wartet auf „healthy“, sonst kommen Programm, Image und Datenbank von vorher zurück. Eine selbst geänderte `docker-compose.yml` wird nie überschrieben.
- **Windows-Laptop** wie entworfen: Setup je Benutzer nach dem Schließen, „Jetzt neu starten“ öffnet das Servicebuch danach wieder.
- **Laptop aus dem ZIP-Ordner** (`geraet.py`): nur Hinweis.

## Teil 4: Umsetzung (29.12.2026)
Laden, Prüfen und Oberfläche im Hauptprogramm (`lib/geraetupdate.py`, `web/js/updates.js`), Übergabe an Android in `Aktualisierung.kt` (pruefbuch-android #10). Von selbst geladen wird nur im WLAN. Ab Android 12 installiert die App ohne Rückfrage, nachdem sie eine halbe Stunde nicht zu sehen war; Voraussetzung ist die einmalige Erlaubnis „Unbekannte Apps installieren“. Sonst Knopf und Bestätigung von Android.

## Noch zu belegen, vor Teil 3 und 4
- Android: genaue Bedingungen für Updates ohne Tipp; am echten Gerät prüfen.
