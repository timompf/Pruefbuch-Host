# Löschen nachrüsten, Lösch-Schaltflächen beruhigen (31.12.2026)

Auftrag vom 31.12.2026: sieben Lücken beim Löschen schließen, danach die Lösch-Schaltflächen im ganzen Programm prüfen: „nicht zu groß und aufdringlich“, „nicht so viel Platz wegnehmen“.

## Teil 1: Was sich löschen lässt
| Nr. | Was | Wer | Was mitgeht, was bleibt |
|---|---|---|---|
| 1 | Plan, in der Liste und im geöffneten Plan | Recht „Dateien löschen“ | Seiten und Marker gehen mit in den Papierkorb und kommen beim Wiederherstellen zurück. Planstände bleiben, samt der Seiten, die sie nutzen. |
| 2 | Lieferschein | wer an dem Auftrag bucht, bis zum Abschluss | Beleg geht mit. Buchungen bleiben. |
| 3 | Foto am Mangel, im Fenster „Mangel bearbeiten“ | wie bei jeder Datei | Der Mangel nennt das Foto nicht mehr. |
| 4 | Firmenlogo | Administrator | Alle früheren Fassungen gehen mit. |
| 5 | Planseite | niemand einzeln | In der Dateiliste steht statt „Löschen“ der Plan, zu dem sie gehört. |
| 6 | Eigene Word-Vorlage | Administrator | Alle eigenen Fassungen gehen mit, die mitgelieferte gilt wieder. |
| 7 | Eigene Dateien außerhalb von Aufträgen | wer sie hochgeladen hat, innerhalb der Frist für eigene Fotos (Vorgabe 24 Stunden) | PDF aus Dokumenten sind ausgenommen, dafür gilt das Recht „Dokumente löschen“. |

**Mitgelöschtes** trägt `geloeschtMit` (Kennung des Plans bzw. Lieferscheins). Es steht nicht eigens im Papierkorb, zieht mit seinem Kopf ins Archiv und kommt mit ihm zurück. Das macht nur der Server; ein gekoppeltes Gerät bekommt es mit dem Abgleich. So bleibt am Gerät nichts verloren, wenn der Server die Löschung ablehnt.

## Teil 2: Lösch-Schaltflächen
Bestand: rund 90 Schaltflächen in sechs Formen (roter Kasten mit Text, roter Kasten mit ×, grauer Kasten mit ×, × ohne Rand, Textknopf „Löschen“, ✕).

Ansätze:
1. **Alles unter „⋯“.** Ruhig, aber zwei Klicks je Zeile; in Eingabetabellen unbrauchbar.
2. **Wischen am Handy.** Unsichtbar, am PC nicht möglich, belegt die Geste des Seitenmenüs.
3. **Ein kleines graues Zeichen je Zeile, Rot erst beim Zeigen.** Ein Klick, gleicher Platz in jeder Zeile. **Gewählt.**

| Wo | Form | Klasse |
|---|---|---|
| Zeile einer Liste: Eintrag wird gelöscht | Papierkorb-Zeichen, grau, ohne Rand, am Zeilenende | `.b.loesch` mit `PAPIERKORB` |
| Zeile einer Eingabe oder Zuordnung: Zeile wird herausgenommen | ×, sonst gleich | `.b.loesch` mit × |
| Fuß eines Fensters | „Löschen“ als roter Text ohne Rand, links, getrennt von „Speichern“ | `footer .b.gefahr` |
| Seite, Menü „⋯“ | roter Text wie bisher | – |
| Rückfrage | unverändert: Name der Aktion auf dem Knopf, Fokus auf „Abbrechen“ | – |

- Name der Aktion für Vorlesehilfen und als Hinweis beim Zeigen (`aria-label`, `title`). Das Zeichen selbst ist `aria-hidden`.
- Handy: Tippfläche 44 × 44 px, ohne Kasten.
- Papierkorb-Zeichen nur für echtes Löschen, × nur für das Herausnehmen. Weitreichendes mit eigenem Namen („Daten löschen“ auf einem fremden Gerät, „Stornieren“) bleibt Text.
- Grau erfüllt 4,5 : 1 auf Fläche und Grund in allen Farben, hell und dunkel.

Nicht Teil des Auftrags: Symbole der Melder-Matrix, „Filter löschen“, „Eingabe leeren“, Schließen-× der Fenster.
