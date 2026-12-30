# Allgemeines Mail-Postfach – Entwurf (30.12.2026)

**Auftrag:** Entscheidungen des Auftraggebers vom 30.12.2026 zum Bericht der Gesamtprüfung: „jeder Benutzer seinen eigenen [Ausgangsserver], außer vom admin wird ein allgemeiner eingestellt“ und „Wenn es ein allgemeines Postfach gibt, soll jeder Benutzer, die von ihm versendeten Mails im bcc erhalten. Dazu sollte jeder Benutzer seine mail Adresse angeben können“.

## Verhalten
- **Ohne allgemeines Postfach:** wie bisher. Jeder trägt unter Mein Konto › E-Mail seinen Ausgangsserver ein.
- **Mit allgemeinem Postfach:** Der Administrator trägt unter Einstellungen › Server & Sicherung Adresse, Absendername, Ausgangsserver, Port, Verschlüsselung, Benutzername und Kennwort ein. Alle Mails gehen darüber hinaus. Eigene Ausgangsserver ruhen und bleiben gespeichert.
- **Eigene Angaben des Benutzers** (Mein Konto › E-Mail, bei allgemeinem Postfach nur noch diese): eigene Adresse, Name als Absender, andere Antwortadresse, Signatur.
- **Blindkopie:** Jede Mail geht zusätzlich als Blindkopie an die eigene Adresse des Absenders. Ohne eigene Adresse geht die Mail ohne Blindkopie hinaus; der Sendedialog sagt das.
- **Antwortadresse:** die „andere Antwortadresse“, sonst die eigene Adresse. So landet die Antwort des Kunden beim Absender und nicht im allgemeinen Postfach.
- **Absender in der Mail:** Adresse des Postfachs mit dem Namen des Benutzers, ohne eigenen Namen mit dem Absendernamen des Postfachs.
- **Testmail:** Benutzer an die eigene Adresse; Administrator an die Adresse des Postfachs.
- **Entfernen:** Der Administrator entfernt das Postfach mit Rückfrage. Danach sendet jeder wieder über seinen eigenen Ausgangsserver.

## Gekoppelte Geräte (Handy, Laptop)
- Das Gerät erfährt beim Abgleich nur Adresse und Namen des Postfachs.
- Es sendet über den Server (`POST /api/hub/mail`). Das Kennwort des Postfachs bleibt am Server.
- Erreicht das Gerät den Server nicht, wartet die Mail im Postausgang des Geräts und geht beim nächsten Versuch hinaus.
- Eigene Adresse, Name und Antwortadresse gibt das Gerät mit jeder Mail mit; sie gelten also sofort, nicht erst nach dem Abgleich.
- **Wahl des Auftraggebers vom 30.12.2026:** Das Kennwort liegt „nur am Server“. Verworfen: das Kennwort verschlüsselt auf jedes Gerät zu geben (Versand auch ohne Server).

## Speicherung und Rechte
- Das Postfach liegt als Zeile `@allgemein` in der Tabelle `kontomail`; sein Kennwort ist wie die übrigen Mail-Kennwörter verschlüsselt (`lib/mailgeheim.py`).
- Eintragen, Lesen, Testen und Entfernen: nur Rolle Administrator, nur am Server. Alle anderen erfahren Adresse und Namen.
- Der Mail-Versand selbst bleibt an das Recht „mail“ gebunden, auch für Mails vom Gerät.
- Einträge im Verlauf: Postfach eingestellt, entfernt; „Mail gesendet“ auch für Mails vom Gerät.

## Schnittstelle
- `GET|PUT|DELETE /api/mail/allgemein`, `POST /api/mail/allgemein/test` (Administrator)
- `GET /api/mail/einstellungen` → zusätzlich `allgemein: {absender, absender_name} | null`
- `GET /api/mail/vorschlag` → zusätzlich `allgemein` (Adresse), `eigene`
- `POST /api/hub/mail` (gekoppeltes Gerät): `{an, kopie, betreff, text, anhaenge, eigene, antwort_an, absender_name}`

## Tests
- `tests/server_test_mailpostfach.py`: ohne Postfach wie bisher, Rechte, Versand, Blindkopie, Antwortadresse, Testmail, Postausgang, Gerät (Versand über den Server, Kennwort nicht am Gerät, Server nicht erreichbar), Entfernen.
- `tests/browser_mailpostfach.py`: Abschnitt des Administrators, eigene Angaben, Sendedialog, PC und Handy.

## Nicht geprüft
Echter Mailserver (nur der Test-Mailserver unter `tests/helfer/smtp_test.py`).
