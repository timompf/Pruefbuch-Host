# Notdienstkalender mit Tausch, Übernahme und Import

Stand 27.12.2026. Auftrag: Timon, 27.12.2026. **Freigegeben am 27.12.2026** mit der Entscheidung „Der Kollege genügt“; am selben Tag ergänzt: Arbeitszeiten (in den Einstellungen änderbar) und Feiertagskalender.

## Ziel
Jeder sieht, wer wann Notdienst hat. Berechtigte verteilen die Dienste im Voraus. Techniker regeln Tausch und Übernahme untereinander, auch für einzelne Tage, ohne dass jemand eine Liste neu schreiben und verteilen muss.

**Nicht enthalten:** Einsätze im Notdienst, Zuschläge und Stundenabrechnung, Ferien, mehrere Personen gleichzeitig im Dienst.
**Darf nicht passieren:** Ein Zeitraum hat nach einem Tausch zwei Diensthabende oder keinen, oder ein Dienst wechselt, ohne dass die Betroffenen es erfahren.

## Vorgaben des Auftraggebers
- Notdienste vergibt und plant vor, wer das Recht dazu hat. Sehen dürfen alle alle Notdienste.
- Übliche Dauer: Freitag 14:00 bis Freitag 08:00, einstellbar durch den Vergabeberechtigten.
- Techniker werden über ihren Notdienst mit genug Vorlauf benachrichtigt und sehen ihn vollständig im Kalender.
- Tausch zweier ausgewählter Zeiträume wird beim anderen angefragt. Übernahme ohne Gegenleistung ist möglich. Beides auch für einzelne Tage.
- Arbeitszeiten Montag bis Donnerstag 08:00–17:00, Freitag 08:00–14:00: in dieser Zeit hat niemand Notdienst. An Feiertagen gilt das nicht. Die Arbeitszeiten sind über die Einstellungen änderbar.
- Tausch und Übernahme gelten mit der Zusage des Kollegen.
- Der vorhandene Notdienstkalender (PDF, Jahresübersicht) lässt sich importieren.

## Wege
| | Gewinn | Preis |
|---|---|---|
| **A. Grundplan bleibt, Tausch liegt als eigener Eintrag darüber (vorgeschlagen)** | Ursprünglicher Plan und jeder Wechsel bleiben nachvollziehbar; Rücknahme und neue Fassung des Plans gehen sauber; passt zum Abgleich je Feld | Der wirksame Dienst muss berechnet werden |
| B. Dienst beim Tausch zerteilen und umschreiben | einfachere Anzeige | Verlauf verloren; zwei offline geänderte Teile ergeben Lücken oder Doppel |
| C. Vorhandene Termine benutzen | wenig Neues | Termine gelten je Tag, hängen an Anlage und Auftrag und haben andere Rechte |

## Daten
- `notdienst`: `{von, bis, person, quelle, notiz}`; `von`/`bis` als Ortszeit `JJJJ-MM-TTThh:mm`, `person` = Kennung des Kontos, ohne Konto die des Eintrags in der Technikerliste; `name` als Schnappschuss für später gelöschte Einträge. Grundplan.
- `notdiensttausch`: `{art: tausch|uebernahme, antrag, partner, teile: [{von, bis, ab, an}], stand: offen|angenommen|abgelehnt|zurueckgezogen|aufgehoben, nachricht, zeit}`. Übernahme hat einen Teil, Tausch zwei.
- Einstellung `notdienst`, je Angabe ein Feld: Wochentag und Uhrzeit für Beginn und Ende, Vorlauf der Hinweise in Tagen, Arbeitszeit je Wochentag (`az_1` … `az_7`), Bundesland, eigene Feiertage (`ft_<JJJJMMTT>`).
- **Wirksamer Dienst** = Grundplan, darüber die angenommenen Wechsel in der Reihenfolge ihrer Annahme. Reines Modul `web/js/notdienst.js` ohne Imports, Gegenstück `lib/notdienst.py`, Gleichstand per Test mit gemeinsamen Fällen.
- Beide Arten haben keine Anlage und sind auch für Konten mit eingeschränkter Sicht vollständig sichtbar.

## Arbeitszeiten und Feiertage
- **Dienstzeit** = wirksamer Dienst ohne die Arbeitszeiten. Vorgabe: Mo–Do 08:00–17:00, Fr 08:00–14:00, Sa und So keine; je Wochentag änderbar oder leer.
- **Feiertag:** keine Arbeitszeit, also den ganzen Tag Notdienst. Gesetzliche Feiertage rechnet das Programm für jedes Bundesland (Vorgabe Niedersachsen, wählbar); zusätzliche freie Tage trägt man selbst ein, z. B. regionale Feiertage. Der Kalender nennt den Feiertag.
- **Übergabetag:** Endet der Dienst vor dem üblichen Beginn (Freitag 08:00 bis 14:00) und ist diese Zeit keine Arbeitszeit, etwa an Karfreitag, bleibt der bisherige Diensthabende bis 14:00 zuständig. So entsteht keine Lücke.
- Getauscht wird der Dienst als Zeitraum; die Arbeitszeit darin zählt für beide nicht.

## Rechte
- Neues Verwaltungsrecht `notdienst` „Notdienst vergeben und Dauer einstellen“, je Rolle und Konto. Mitgeliefert: Projektleiter; Administrator immer. Wo die Rechte einer Rolle oder eines Kontos schon angepasst sind, muss es einmal angehakt werden.
- Anfragen stellen und beantworten: jedes Konto ab Monteur, das mit einem Techniker verknüpft ist, nur für den eigenen Dienst bzw. als angefragter Partner.
- Der Server prüft alles; die Oberfläche blendet nur aus.

## Vergeben und vorplanen
- **Einzeln:** Woche antippen, Techniker wählen; Zeiten sind vorbelegt und änderbar.
- **Vorplanen:** Zeitraum und Reihenfolge der Techniker wählen; das Programm füllt die Wochen reihum. Vorschau vor dem Speichern; vorhandene Dienste werden nicht überschrieben.
- Wochen ohne Dienst stehen als „nicht vergeben“ da. Die Stunden zwischen Freitag 08:00 und 14:00 sind keine Lücke (siehe „Übergabetag“).
- Überschneidungen lehnt das Programm ab. Eine neue übliche Dauer gilt für neue Dienste, nicht rückwirkend.

## Tausch und Übernahme
- Start am Dienst: „Tauschen“, „Abgeben“ (eigener Dienst) oder „Übernehmen“ (fremder Dienst).
- Vorbelegt ist der ganze Dienst; „Zeitraum anpassen“ erlaubt einzelne Tage bzw. Beginn und Ende mit Uhrzeit. Übergabe bei Teilstücken standardmäßig um 08:00 (Ende-Uhrzeit der Einstellung).
- Beim Tausch wählt man zusätzlich den Zeitraum des anderen; beide dürfen verschieden lang sein. Die Vorschau zeigt „vorher“ und „nachher“ für beide.
- **Zustimmen muss der Kollege.** Mit seiner Zusage gilt der Wechsel; der Vergabeberechtigte bekommt einen Hinweis und kann ihn aufheben (zuerst den spätesten, wenn mehrere aufeinander aufbauen).
- Der Vergabeberechtigte kann eine Vertretung auch direkt eintragen, z. B. nach einem Anruf oder für Techniker ohne Konto.
- Anfragen lässt sich nur ein Techniker mit Konto; sonst könnte niemand antworten.
- Bei der Zusage prüft der Server, ob beide die Zeiträume noch haben. Sonst wird abgelehnt, mit Begründung. Offene Anfragen enden mit Beginn des Zeitraums; der Antragsteller kann sie vorher zurückziehen.
- Ohne Verbindung wird die Anfrage oder Zusage vorgemerkt und als „noch nicht bestätigt“ gezeigt; verbindlich ist die Antwort des Servers.

## Hinweise an die Techniker
Das Programm hat bisher keine Benachrichtigungen; E-Mails gehen nur über das Postfach des jeweiligen Benutzers.
- **Im Programm:** Bereich „Notdienst“ in „Mein Bereich“ mit nächstem Dienst, offenen Anfragen und Änderungen seit dem letzten Ansehen; Zahl am Menüpunkt.
- **Am Handy:** Die Android-App meldet eigene Dienste 14 Tage und 1 Tag vorher (einstellbar), auch bei geschlossener App und ohne Verbindung. Dafür fragt sie einmal nach der Erlaubnis für Benachrichtigungen. Eigener Pull Request in pruefbuch-android.
- **Grenze:** Eine neue Anfrage erscheint, wenn das Servicebuch das nächste Mal geöffnet ist und abgleicht. Sofortige Meldungen bei geschlossener App bräuchten einen fremden Dienst.

## Oberfläche
- Seite „Notdienst“, erreichbar neben Kalender und Terminliste. Oben: wer jetzt Dienst hat und der eigene nächste Dienst.
- PC: Jahresübersicht mit zwölf Monatsspalten wie in der bisherigen Vorlage. Handy: Liste nach Wochen. Eigene Dienste hervorgehoben, getauschte gekennzeichnet (nicht nur durch Farbe).
- Im vorhandenen Monatskalender zeigt jeder Tag den Diensthabenden als schmale Zeile; der Filter „Techniker“ wirkt mit.
- Drucken der Jahresübersicht. Hilfeseite im Wiki. Übliche Dauer, Arbeitszeiten und Feiertage unter Einstellungen › Kataloge › Arbeitszeit & Notdienst (neuer Abschnitt im vorhandenen Reiter), erreichbar auch von der Seite „Notdienst“.

## Import
- Quelle: die Jahresübersicht als PDF (ein Name am ersten Tag des Dienstes) oder als Excel-Datei mit gleichem Aufbau. Gelesen im Browser, auch ohne Verbindung.
- Ablauf: Datei wählen → Namen den Technikern zuordnen (Vorschläge aus der Technikerliste, sonst neu anlegen) → Vorschau aller Dienste → übernehmen. Feiertagsnamen, Kalenderwochen und Überschriften werden nicht als Techniker gelesen.
- Dauer aus der Einstellung. Der letzte Dienst des Jahres reicht in das nächste.
- Erneuter Import: Gleiches wird übersprungen, Abweichungen stehen zur Auswahl gegenüber; von Hand Geändertes und Getauschtes bleibt ohne Auswahl unberührt.
- Testdaten vollständig erfunden; Vorlage und Namen kommen nicht ins Repository.

## Prüfung
Rechenmodul und Server testgetrieben (Teilstücke, gleichzeitige Zusagen, Rechte, eingeschränkte Sicht, Zeitumstellung, Jahreswechsel), Import mit erfundener PDF und Excel-Datei, Oberfläche mit Playwright am PC und Handy.

## Nachtrag: Tausch geführt, Datum ohne Uhrzeit (27.12.2026, Rückmeldung Timon)

Durchsicht des ersten Dialogs mit `/design-review` (kein Designsystem hinterlegt; geprüft wurden Gestaltung, Bedienung und Barrierefreiheit):

| Nr. | Schwere | Befund | Lösung |
| --- | --- | --- | --- |
| 1 | P1 | Alle Entscheidungen standen gleichzeitig in einem Dialog, ohne Reihenfolge | drei Schritte mit je einer Frage und Schrittleiste |
| 2 | P1 | Dienste der Kollegen nur in einer Auswahlliste, erst nach dem Öffnen sichtbar | Karten mit Name und Zeitraum, Filter nach Kollege, spätere auf Knopfdruck |
| 3 | P1 | Einzelne Tage über zwei Listen mit Übergabezeiten | Tage antippen |
| 4 | P2 | Vorher/Nachher verlangte einen Vergleich von vier Zeiträumen und lag am Handy unter dem Rand | „Du gibst ab“ und „Du bekommst dafür“; der Plan danach nur bei einzelnen Tagen |
| 5 | P2 | Uhrzeiten in jeder Zeile, am Handy umbrochen | nur Wochentag und Datum |
| 6 | P2 | „Anfragen“ sagte nicht, was danach gilt | „Anfrage senden“, dazu ein Satz zur Zusage |

Beibehalten: Ein Dialog für alle vier Fälle, Prüfung am Server, übliche Übergabezeiten in den Daten.
