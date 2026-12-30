# App gleicht im Hintergrund ab

Stand 30.12.2026. Auftrag (Timon): Die App soll auch abgleichen, wenn der Bildschirm gesperrt oder die App nicht direkt geöffnet ist. Entscheidung (Timon): „Bei geschlossener App soll der Abgleich nicht geschehen. Nur wenn die App im Hintergrund läuft oder das Handy gesperrt ist. Achte dabei vor allem auf Sicherheit und Datenschutz.“ Gilt für die Android-App; Browser und Laptop bleiben unverändert.

## Wege
| Weg | Bewertung |
|---|---|
| **Aufgabe von Android (JobScheduler), Schlüssel wie bisher nur im Arbeitsspeicher** (gewählt) | Schutz unverändert, keine neue Abhängigkeit. Der Abgleich endet, sobald die App geschlossen oder von Android beendet wird. |
| Schlüssel zusätzlich im Android Keystore ablegen | Liefe auch nach dem Beenden weiter; vom Auftraggeber abgelehnt. |
| Dauerhafter Vordergrunddienst | Hält die App zuverlässiger am Leben, dafür ständige Meldung und mehr Akku. Möglicher Ausbau. |

## Regeln
| Lage | Abgleich |
|---|---|
| App im Hintergrund oder Bildschirm gesperrt, jemand angemeldet | etwa alle 15 Minuten (kleinster Abstand von Android), nur mit Internetverbindung |
| abgemeldet, auch automatisch | keine Daten; nur Konten und Sperren, damit Gerätesperre und Fernlöschung wirken |
| App geschlossen | nichts; Daten verschlossen, Anmeldungen beendet |
| von Android beendet | nichts; die Aufgabe streicht sich beim nächsten Weckruf selbst, ohne den Dienst zu starten |

- **Nichts gespeichert:** kein Schlüssel, kein Passwort, nur Zeit und Ergebnis des letzten Laufs. Die Aufgabe überdauert keinen Neustart des Handys.
- **Automatisches Abmelden** gilt weiter: Beim Verlassen der App meldet die Oberfläche die restliche Zeit an den Gerätedienst. Ist sie um, meldet der nächste Lauf ab, statt Daten zu holen.
- **Nie zwei Abgleiche zugleich:** derselbe Dienst, dieselbe Sperre wie der gewöhnliche Abgleich. Ist die App zu sehen, tut die Aufgabe nichts.
- **Abbruch verliert nichts:** Vorgemerkte Änderungen verschwinden erst nach der Antwort des Servers. Nach 8 Minuten oder auf Zeichen von Android endet der Lauf vor der nächsten Anfrage.
- **Fotos und Dateien** folgen der Einstellung für mobile Daten. **Bluetooth** nutzt der Hintergrundlauf nicht. **https**, hinterlegtes Zertifikat und Sperrfrist gelten unverändert.
- **Neustart des Dienstes:** Frühere Anmeldungen werden beim Start gelöscht.

## Oberfläche
Einstellungen › Geräte & Abgleich › Abgleich, Abschnitt „Abgleich im Hintergrund“, nur in einer gekoppelten App, die es kann: Schalter (Vorgabe: ein), ein Satz zur Wirkung, „Hilfe“, Zeit des letzten Laufs, Grund eines Fehlversuchs, Ende durch automatisches Abmelden. Hat der Benutzer der App in Android die Arbeit im Hintergrund verboten: Hinweis mit Knopf „Einstellungen des Handys“.

## Schnittstellen
- `POST /api/geraet/hintergrund` {an} → Status; `POST /api/geraet/abmelden_in` {sek}; `/geraet/status` → `hintergrund` {moeglich, an, gut, zeit, grund}.
- `kopplung.hintergrund_lauf()` → "aus" | "aktuell" | "ok" | "netz" | "zu" | "zeit" | "fehler"; `hintergrund_stopp()`, `app_offen()`, `app_zu()`; die App setzt `HINTERGRUND["moeglich"]`.
- App: `Hintergrund.kt`; `window.SBAndroid.hintergrundStand()` → {gesperrt}, `hintergrundEinstellungen()`.
- Reihenfolge egal: Altes Hauptprogramm in neuer App tut nichts; neues Hauptprogramm in alter App zeigt den Abschnitt nicht.

## Grenzen
- Android verschiebt Läufe im Ruhezustand und bei selten benutzten Apps; ein fester Takt ist nicht zusagbar.
- Braucht Android den Speicher, beendet es die App von sich aus. Danach ruht der Abgleich bis zum Öffnen und Anmelden.
- Server nur in einem WLAN ohne Internet: Android startet den Lauf dort nicht.
- Manche Hersteller (z. B. Samsung „Apps im Tiefschlaf“) halten Apps zusätzlich an.
