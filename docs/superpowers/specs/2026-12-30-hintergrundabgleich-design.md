# App gleicht im Hintergrund ab

Stand 30.12.2026. Auftrag (Timon): „Mach das bitte“ zum Vorschlag „echter Abgleich im Hintergrund, etwa alle 15 Minuten, sobald eine Verbindung besteht“. Gilt für die Android-App; Browser und Laptop bleiben unverändert.

## Ziel
Bei gesperrtem Bildschirm oder geschlossener App holt das Handy Neues vom Server und sendet Liegengebliebenes. Beim Öffnen sind neue Termine und Aufträge meist schon da.

## Ausgangslage
Der Abgleich läuft als Thread im Dienst der App, also nur solange Android den Prozess leben lässt. Der Schlüssel der verschlüsselten Gerätedaten steht nur im Arbeitsspeicher und nur, solange jemand angemeldet ist. Startet Android die App im Hintergrund neu, fehlt er: Es gehen nur Konten und Sperren, keine Datensätze.

## Wege
| Weg | Bewertung |
|---|---|
| **WorkManager, Schlüssel zusätzlich im Android Keystore, je Handy einschaltbar** (Vorschlag, Entscheidung bei Timon) | Läuft auch nach dem Beenden durch Android. Auf eingeschalteten Handys schützt Android den Schlüssel, nicht mehr allein das Passwort. |
| Dasselbe, überall eingeschaltet | Keine Einrichtung, dafür sinkt der Schutz auf allen Handys. |
| WorkManager ohne gespeicherten Schlüssel | Schutz unverändert; der Abgleich endet, sobald Android die App beendet. |
| Dauerhafter Vordergrunddienst | Ständige Meldung in der Statusleiste, mehr Akku; dafür nicht vorgesehen. |

## Regeln
- **Takt:** alle 15 Minuten (kleinster Abstand, den Android zulässt), nur mit Internetverbindung. Android verschiebt Läufe im Ruhezustand und bei selten benutzten Apps; ein fester Takt ist nicht zusagbar.
- **Nie zwei Abgleiche zugleich:** Der Hintergrundlauf nutzt denselben Dienst im selben Prozess und dieselbe Sperre wie der normale Abgleich. Ist die App zu sehen, tut er nichts.
- **Abbruch verliert nichts:** Vorgemerkte Änderungen verschwinden erst nach der Antwort des Servers. Nach 8 Minuten oder auf Zeichen von Android endet der Lauf vor der nächsten Anfrage.
- **Fotos und Dateien** folgen der Einstellung für mobile Daten. **Bluetooth** nutzt der Hintergrundlauf nicht (weder zum Server noch zum Laptop).
- **https** und das hinterlegte Zertifikat gelten unverändert, es ist derselbe Verbindungsweg.

## Schutz
- Spalte `hg` in der Tabelle `tresor`, in der Zeile des Passwortpakets: Geräteschlüssel, eingepackt mit dem nicht exportierbaren Schlüssel des Android Keystore. Ohne Keystore wird nichts gespeichert. Sperrfrist, Gerätesperre, neues Passwort, Umbinden, Leeren und Fernlöschung löschen sie mit der Zeile.
- Vor dem Öffnen gelten Sperrfrist und Uhrprüfung wie bei jeder Anmeldung ohne Server.
- Der Hintergrundlauf meldet niemanden an. Er löscht vor dem Öffnen alte Sitzungen und schließt den Schlüssel danach wieder, außer es hat sich inzwischen jemand angemeldet. Die Oberfläche verlangt weiter Passwort, Fingerabdruck oder Gesicht.
- **Abmelden von Hand** beendet den Abgleich der Daten bis zur nächsten Anmeldung. **Automatisches Abmelden** nicht, sonst liefe er nie.
- Auch ohne Schlüssel fragt der Lauf Konten und Sperren ab. Eine Fernlöschung wirkt damit, ohne dass jemand die App öffnet.
- Kontakt im Hintergrund zählt für die Sperrfrist wie jeder andere Kontakt.

## Oberfläche
Einstellungen › Geräte & Abgleich › Abgleich, Abschnitt „Abgleich im Hintergrund“ unter dem Stand des Geräts, nur in einer App, die es kann:
- Schalter „Eingeschaltet/Ausgeschaltet“, darunter ein Satz zur Wirkung und „Hilfe“.
- Eingeschaltet: „Zuletzt im Hintergrund“ mit Zeit und, falls es nicht ging, dem Grund.
- Hat der Benutzer der App in Android die Arbeit im Hintergrund verboten: Hinweis mit Knopf „Einstellungen des Handys“.

## Schnittstellen
- `POST /api/geraet/hintergrund` {an} → Status; `/geraet/status` → `hintergrund` {moeglich, an, zeit, ok, grund}.
- `kopplung.hintergrund_lauf()` → "aus" | "aktuell" | "ok" | "netz" | "zu" | "zeit" | "fehler"; `kopplung.hintergrund_stopp()`.
- App: `de.servicebuch.Hintergrund.planen(an)` (aus Python), `window.SBAndroid.hintergrundStand()` → {gesperrt}, `hintergrundEinstellungen()`.
- Reihenfolge egal: Altes Hauptprogramm in neuer App plant nichts; neues Hauptprogramm in alter App zeigt den Abschnitt nicht.

## Grenzen
- Server nur in einem WLAN ohne Internet: Android startet den Lauf dort nicht. Beim Öffnen gleicht die App wie bisher ab.
- „Beenden erzwingen“ in Android stoppt alles bis zum nächsten Öffnen.
- Manche Hersteller (z. B. Samsung „Apps im Tiefschlaf“) halten Apps zusätzlich an.

## Nicht enthalten
Meldungen bei neuen Terminen, eigener Takt, Vorgabe des Administrators, Laptop.
