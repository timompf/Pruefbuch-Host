# App per Fingerabdruck oder Gesicht entsperren

Stand 25.12.2026. Auftrag (Timon): „nur Fingerabdruck/Gesicht einbauen und auf Passkeys verzichten“. Gilt für die Android-App; Browser und Laptop bleiben beim Passwort.

## Ziel
Wer in der App schon einmal mit Passwort angemeldet war, öffnet sie danach mit Fingerabdruck oder Gesicht – auch ohne Verbindung. Das Passwort bleibt für die erste Anmeldung und immer dann nötig, wenn die Sperre des Geräts es heute verlangt.

## Wege
| Weg | Bewertung |
|---|---|
| **Zweites Schlüsselpaket, dessen Geheimnis nur der Sensor freigibt** (gewählt) | Der Geräteschlüssel bleibt geschützt wie bisher; alle Sperren wirken weiter. |
| Passwort im Keystore ablegen und beim Entsperren einsetzen | Weniger Code, aber das Passwort des Kontos läge auf dem Handy. |
| Biometrie nur als Abfrage vor der Oberfläche | Schützt nichts: Der Schlüssel läge ohne Sensor offen. |

## Schutz
- Das Gerät erzeugt ein Geheimnis (32 Byte Zufall) und packt damit den Geräteschlüssel ein: Spalte `bio` in der Tabelle `tresor`, in der Zeile des Kontos. Das Geheimnis selbst speichert der Dienst nicht.
- Die App verschlüsselt das Geheimnis mit einem Schlüssel des Android Keystore, der nur nach erfolgreicher Prüfung am Sensor arbeitet (`setUserAuthenticationRequired`, `BIOMETRIC_STRONG`, `CryptoObject`). Er verfällt, wenn am Handy ein Fingerabdruck oder Gesicht hinzukommt.
- Weil `bio` in der Zeile des Passwortpakets steht, verschwindet es mit ihm: Sperrfrist abgelaufen, Gerät gesperrt, Passwort am Server geändert, umgebunden, geleert. Danach gilt wieder nur das Passwort. Sperrfrist und Uhr werden beim Entsperren geprüft wie bei der Anmeldung mit Passwort.
- Einrichten verlangt das Passwort. Je Gerät ein Konto.
- **Grenze:** Android gibt Schlüssel nur für Sensoren der Klasse 3 („stark“) frei. Fingerabdruck gehört praktisch immer dazu, die Gesichtserkennung nur bei manchen Geräten. Wo sie nicht reicht, bietet Android nur den Fingerabdruck an.

## Ablauf
- Nach der ersten Anmeldung mit Passwort fragt die App einmal: „Künftig per Fingerabdruck oder Gesicht entsperren?“ – „Einrichten“ oder „Nicht jetzt“ (fragt nicht wieder).
- Anmeldeseite: Knopf „Mit Fingerabdruck oder Gesicht entsperren“ über dem Formular. Beim Start der App erscheint die Abfrage von selbst, nach dem Abmelden (von Hand oder automatisch) erst auf Knopfdruck. Das Passwortfeld bleibt immer da.
- Einstellungen › Mein Konto › Anmeldung: Abschnitt „Entsperren per Fingerabdruck oder Gesicht“ mit Einrichten/Ausschalten.

## Schnittstellen
- `POST /api/geraet/bio` {passwort} → {benutzer, geheimnis}; `POST /api/geraet/bio_aus`; `POST /api/anmelden` {bio, benutzer, geraet}; `/geraet/status` → `bio` = Konto mit eingerichtetem Entsperren. Nur in der App (`cfg.app`).
- App (`window.SBAndroid`): `bioStand()`, `bioEinrichten(benutzer, geheimnis)`, `bioOeffnen()`, `bioAus()`, `bioEinstellungen()`; Ergebnis an `window.bioErgebnis(json)`.

## Nicht enthalten
Passkeys, Entsperren am Laptop oder im Browser, Geräte-PIN als Ersatz, Vorgabe des Administrators (erlauben/verbieten).
