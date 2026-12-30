# Anmeldesicherheit und Folgen von Fehlversuchen – Entwurf

Freigegeben von Timon am 30.12.2026 (Folge nach sehr vielen Fehlversuchen: „Unbekannte Browser sperren“). Baut auf dem Serverprotokoll auf.

## Ziel
Wiederholte Fehlversuche führen zu längeren Wartezeiten, viele zu einem Hinweis und zuletzt zur Sperre für unbekannte Browser. Wer am gewohnten Gerät arbeitet, wird durch fremde Fehlversuche nicht ausgesperrt.

## Regeln
| Stufe | Auslöser | Folge |
|---|---|---|
| 1 | 5 Fehlversuche für ein Konto von einer Adresse | 1 Minute warten |
| 2 | je 5 weitere | 5, 15, dann jeweils 60 Minuten |
| 3 | 20 für ein Konto in 24 Stunden | Hinweis an Person und Administratoren |
| 4 | 50 für ein Konto in 24 Stunden | unbekannte Browser gesperrt bis zur Freigabe, längstens 24 Stunden |
| Adresse | 30 über mehrere Konten in 15 Minuten | Adresse wartet 15 Minuten |

- Bekannter Browser: nach richtiger Anmeldung 90 Tage für dieses Konto; eigene Zählung, ausgenommen von Stufe 4 und Adressregel. Endet bei Passwortwechsel und Deaktivierung, nicht beim Abmelden.
- Eine richtige Anmeldung setzt die Wartezeit dieses Browsers zurück. Nach 24 Stunden ohne Fehlversuch beginnt die Zählung von vorn. Alles übersteht einen Neustart.
- Am Server-PC selbst (127.0.0.1, ::1) gelten nur Stufe 1 und 2.
- Dieselben Regeln gelten für die Kopplungsanfrage eines neuen Geräts. Ein gekoppeltes Gerät zählt wie ein bekannter Browser; der Abgleich läuft immer weiter.
- Antworten sind für vorhandene und nicht vorhandene Anmeldenamen gleich. Die Anmeldeseite zählt die Restzeit herunter.

## Hinweise
- Person: nach der Anmeldung einmalig Anzahl, letzte Zeit und Adresse, Knopf „Passwort ändern“.
- Administrator: Zeile in „Mein Bereich“ mit „Freigeben“ (bei Sperre) und „Im Serverprotokoll ansehen“.
- Serverprotokoll, Bereich Anmeldung: Beginn der Wartezeit, Sperre, Freigabe, Anmeldung an einem neuen Browser.

## Passwörter
Neue Passwörter ab 12 Zeichen; häufige und solche mit eigenem Namen oder Anmeldenamen lehnt der Server ab. Keine Zeichenregeln, kein Zwangswechsel, bestehende Passwörter gelten weiter.

## Festlegungen bei der Umsetzung
- Eigene kleine Datenbank `daten/anmeldeschutz.db`: Eine Anmeldung wartet nie auf einen laufenden Import, und die Zählung steht nicht in Sicherungen.
- Der Hinweis an die Person kommt ab 5 fremden Fehlversuchen seit ihrer letzten Anmeldung (Beispiel im Entwurf: 7), Tippfehler am eigenen bekannten Browser zählen dafür nicht.
- Anmeldung am gekoppelten Gerät selbst (dessen eigenes Programm): unverändert 5 Fehlversuche, dann 1 Minute.
- IPv6: gezählt wird das Netz (/64).

## Nicht enthalten
Zweiter Faktor; Löschen von Gerätedaten nach Fehlversuchen.
