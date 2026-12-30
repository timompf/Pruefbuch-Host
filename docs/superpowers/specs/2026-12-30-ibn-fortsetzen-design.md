# Inbetriebnahme unterbrechen, abbrechen und wieder aufnehmen

Stand 30.12.2026, **freigegeben** (Ansatz A: „Auch Abgebrochene fortsetzen“). Mit ● markiert ist, was dieser Entwurf auslegt (umstellbar).

## Vorgabe
- Angebrochene Inbetriebnahmen lassen sich später fortführen.
- In der Rückfrage lässt sich der Abbruch eindeutig auslösen.

## Heute
- Eine offen gelassene Inbetriebnahme lässt sich fortsetzen (Mein Bereich, Hauptknopf der Anlage). Die Rückfrage beim Abbrechen sagt das nicht.
- Eine abgebrochene ist endgültig: nur noch Ansicht, auch der Server lehnt jede Änderung ab.
- Die Rückfrage hat die Knöpfe „Zurück“ und „Abbrechen“. „Abbrechen“ schließt überall sonst im Programm nur das Fenster.

## Ansätze
| Ansatz | Vorteil | Nachteil |
|---|---|---|
| **A: Pause in der Rückfrage, Abgebrochene wieder aufnehmen** (empfohlen) | Kein Stand geht verloren, auch nicht nach einem Fehlgriff | Server muss den Wechsel von „abgebrochen“ zu „laufend“ in engen Grenzen erlauben |
| B: nur Pause in der Rückfrage, Abbruch bleibt endgültig | Kein Eingriff am Server | Abgebrochene Inbetriebnahmen müssen neu erfasst werden |
| C: Abgebrochene als Vorlage in eine neue Inbetriebnahme kopieren | Alter Stand bleibt unverändert | Doppelte Vorgänge, Fotos, Messpunkte und Mängel hängen am alten |

## Rückfrage
- Titel „Inbetriebnahme abbrechen?“, je Knopf eine Zeile mit seiner Folge, dazu „Grund für den Abbruch (freiwillig)“.
- Knöpfe: **Weiter bearbeiten** (schließt nur das Fenster, hat den Fokus) · **Später fortsetzen** · **Inbetriebnahme abbrechen** (rot). Das Wort „Abbrechen“ steht nie allein.
- „Später fortsetzen“ wirkt wie „Zeit pausieren“ (mit der Frage nach den Stunden) und führt zum Auftrag bzw. zur Anlage.
- Im Menü „⋯“ stehen „Später fortsetzen“ und „Inbetriebnahme abbrechen …“ als eigene Punkte.
- In einer Revision bleibt es bei „Bearbeitung verwerfen“.

## Wieder aufnehmen
- **Seite der abgebrochenen Inbetriebnahme:** Karte mit Datum, Name und Grund und der Hauptaktion „Inbetriebnahme fortsetzen“; „Drucken / PDF“ wird dort zur Nebenaktion.
- **Anlage › Prüfungen:** Zeile der abgebrochenen Inbetriebnahme mit „Fortsetzen“ neben „Ansehen“.
- **„Inbetriebnahme starten“:** Gibt es an der Anlage eine abgebrochene, steht sie oben mit „Fortsetzen“; darunter „Neu beginnen“.
- Alle Eingaben, Melder, Messpunkte und Mängel sind wieder da; Stand „läuft“, heutiger Tag kommt dazu, die Zeit vor Ort läuft.
- Der durch den Abbruch geschlossene interne Auftrag öffnet sich wieder.
- Abbruch und Wiederaufnahme bleiben nachvollziehbar (Wer, wann, Grund).

### Nicht möglich, mit Grund am gesperrten Knopf
- An der Anlage läuft schon eine andere Prüfung (mit Verweis dorthin).
- Der Auftrag ist abgeschlossen (ausgenommen der interne, den der Abbruch geschlossen hat).
- Das Konto darf keine Inbetriebnahme durchführen.
- Die abgebrochene Inbetriebnahme ist storniert.

### Rückfrage nur bei Bedarf
- Wurde seit dem Abbruch an derselben Anlage ein anderer Vorgang abgeschlossen, nennt eine Rückfrage ihn: Die Eingaben stammen von vorher, beim Abschluss wird auf den aktuellen Stand der Anlage übernommen (Ablauf wie heute).

## Daten und Server
- `status` geht von `abgebrochen` auf `laufend`, `abgebrochen` wird geleert, der Eintrag wandert in `abbrueche` = [{ grund, zeit, von, weiterVon, weiterZeit }].
- Der Server erlaubt genau diesen Wechsel und prüft dabei dieselben Sperren; sonst bleibt „abgebrochen“ unveränderlich. Ältere Geräte arbeiten weiter wie bisher.
- Ohne Verbindung möglich. Hat inzwischen ein anderes Gerät an der Anlage begonnen, lehnt der Server ab und legt die Änderung wie üblich unter „Konflikte“ ab.

## Umfang
- ● Gilt ebenso für **Meldertausch** und **Anlagenänderung**: gleiche Rückfrage, gleicher Ablauf.
- ● **Wartung und Inspektion** bleiben unverändert (Abbruch endgültig), weil Quartal und Prüfzyklus daran hängen.
- Keine Frist: auch schon früher abgebrochene Inbetriebnahmen lassen sich fortsetzen.
