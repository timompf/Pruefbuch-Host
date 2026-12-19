# Befunde vom 18.12.2026 – Teil E: Kunden-, Objekt- und Anlagenübersicht (Prüfbuch 1.16.0)

Frage des Auftraggebers: Was lässt sich an der Kunden-, Objekt- und Anlagenübersicht für die Übersichtlichkeit verbessern, und wie?

Geprüft: Programm lokal gestartet mit 6 Kunden, 7 Objekten und 10 Anlagen (langer Kundenname, ein Kunde mit drei Objekten, ein Objekt mit zwei Kunden, eine Anlage ohne Wartungsvertrag, eine ohne Bezeichnung, Ansprechpartner, Notizen, Mängel, Termine). Angesehen am Handy (390 × 844 px) und am PC (1366 × 900 px): „Übersicht“, Kundenseite, Objektseite, Anlage › Übersicht. Abstände im Browser gemessen, Verhalten im Code belegt (`web/js/app.js`, `kunde.js`, `objekt.js`, `anlage.js`).

**Stand 18.12.2026 nach Rückmeldung des Auftraggebers:**
- **Freigegeben** („alles abarbeiten“). **Alle drei Pakete sind umgesetzt** (19.12.2026): Paket 1 im Branch `feature/kunden-objekte-uebersicht`, Pakete 2 und 3 im Branch `feature/anlagen-handy`.
- **Nicht umgesetzt aus E15:** Leere Angaben ausblenden und die Karte „Anlage und Vertrag“ teilen. Die Datenblöcke behalten ihre festen Zeilen mit „–“ – das ist eine frühere Festlegung (festes Raster, gleiche Zeilen bei jeder Anlage, per Test abgesichert). Umgesetzt aus E15: Ansprechpartner und Hinweis stehen nur noch einmal, im Block „Vor Ort“.
- **E8 ohne eigene Mängelliste am Kunden:** Die offenen Mängel stehen als Zahl im Kopf und als Marke an jeder Anlage; eine Mängelliste auf der Kundenseite gibt es weiter nicht (Festlegung aus 1.8.0).
- **E9:** Telefon und E-Mail gibt es im Dialog „Kunde bearbeiten“, noch nicht in den Dialogen „Neuer Kunde“.
- **Frage 1 – Inhalt der kleinen Kundenübersicht: Ja**, wie vorgeschlagen (Kunde mit Nummer, Objekt mit Anschrift, Ansprechpartner vor Ort mit Telefon, Hinweis zum Objekt, Standort der Zentrale).
- **Frage 2 – eigene Listen für Kunden und Objekte: Nein.** Die Anlagenliste mit besserer Suche reicht. Aus E2 bleibt nur: Objektname als Verweis (in Paket 1 erledigt). Der Umschalter „Anlagen · Kunden · Objekte“ entfällt.
- **Aus Paket 1 verschoben:** der Knopf „Karte“ (E10). Die App öffnet heute nur Telefon- und E-Mail-Verweise; für die Karten-App ist eine Änderung in pruefbuch-android nötig. Kommt zusammen mit der Kundenübersicht der Vorgänge (Plan Stufe 1).
- **In Paket 1 anders gelöst als vorgeschlagen (E3):** Anlagen ohne Wartungsvertrag bleiben in der Suche ausgeblendet (Entscheidung vom 07.12.2026); neu ist der Knopf „anzeigen“ im Hinweis – ein Tipp statt Filter suchen.

Schon in Teil A genannt und hier nicht wiederholt: keine Kunden- oder Objektliste (Nr. 7), laufender Vorgang an der Anlage unsichtbar (Nr. 8), Tippziele unter 44 px (Nr. 22), „Bearbeiten“ neben „ändern“ und drei Lösch-Knöpfe in Anlage › Übersicht (Nr. 23), Menüpunkt „Übersicht“ sagt nicht, was dort steht (Nr. 25), Titel „Brandmeldeanlage Brandmeldeanlage“ (Nr. 27).

## Was gut ist

- **Suche, Filter und Sortierung bleiben erhalten**, wenn man aus einer Anlage zurückkommt. Die Suche nimmt mehrere Wörter.
- **Wartungsfelder passen sich dem Intervall an** (Q1–Q4, zwei Halbjahre, „jährlich“) und zeigen den Stand ohne Lesen.
- **Telefon und E-Mail sind überall antippbar** (`tel:`, `mailto:`).
- **Kunden am Objekt mit Rolle** und der Marke „erhält Protokolle“ – auf einen Blick klar, wer was bekommt.
- **Erklärende Hinweise**, warum ein Kunde in der Übersicht fehlt (ohne Anlage, ohne Wartungsvertrag, zusammengeführt).
- **Die ganze Zeile der Übersicht ist tippbar** (öffnet die Anlage).

## Befunde

Wichtigkeit: **P1** behindert die Arbeit spürbar · **P2** kostet Zeit oder verwirrt · **P3** Kleinigkeit. Aufwand: S klein · M mittel · L groß.

### Liste „Übersicht“

| Nr. | Wichtigkeit | Befund | Aufwand | Vorschlag |
|---|---|---|---|---|
| E1 | P1 | **Am Handy ist eine Anlage rund 400 px hoch.** Die Liste beginnt erst bei 447 px (Titel, drei Knöpfe, Suche, vier Auswahlfelder, Legende); auf einen Bildschirm passt **eine** vollständige Anlage. 9 Anlagen ergeben 4 088 px – bei 300 Anlagen wären es rund 120 000 px. Jede Karte hat die Zeilen Kunde, Objekt/Anlage, Wartungsfelder, Intervall/Techniker, Mängel/Aufträge (auch leer als „–“) und einen Knopf „Termin planen“ über die volle Breite. | M | Kompakte Karte mit drei Zeilen (Skizze unten), Ziel: mindestens vier Anlagen je Bildschirm. Leere Angaben weglassen. „Termin planen“ aus der Karte nehmen (steht in der Anlage). Jahr, Techniker, Filter und Sortierung hinter **einem** Knopf „Filter“ mit Anzeige der aktiven Filter; Legende hinter „?“. |
| E2 | P1 | **Die Liste kennt nur Anlagen.** Der Kunde wiederholt sich in jeder Zeile (im Test viermal derselbe dreizeilige Name untereinander). Das Objekt ist kein Verweis; die Objektseite erreicht man nur über die Kundenseite oder einen Textverweis in der Anlage. | M | Umschalter über derselben Suche: **Anlagen · Kunden · Objekte**. „Kunden“: je Kunde eine Zeile mit Ort, Zahl der Objekte und Anlagen, offenen Mängeln. „Objekte“: Anschrift, Kunden, Anlagen. In „Anlagen“ nach Kunde sortiert den Kundennamen nur einmal als Zwischenzeile zeigen. Objektname überall als Verweis. |
| E3 | P1 | **Die Suche findet Wichtiges nicht:** Ansprechpartner („Krause“ → 0 Treffer), Telefonnummer („0511“ → 0), Anschrift des Kunden (nur die des Objekts), weitere Kunden eines Objekts (die Hausverwaltung wird nur dort gefunden, wo sie selbst Vertragskunde ist), Hinweis zum Objekt („Pförtner“ → 0). Ein Kunde ohne Wartungsvertrag („Becker“) bringt 0 Treffer und den Hinweis, den Filter umzustellen. | S | Suche auf Ansprechpartner (Name, Telefon, E-Mail), Kundenanschrift, alle Kunden des Objekts und Notizen erweitern. Treffer ohne Wartungsvertrag direkt mit grauer Marke „ohne Vertrag“ zeigen statt den Filterwechsel zu verlangen. |
| E4 | P2 | **Zurück aus der Anlage springt die Liste an den Anfang** (in drei von vier Versuchen; `app.js:426` setzt bei jedem Seitenwechsel `scrollTo(0, 0)`). Bei einer langen Liste sucht man die Stelle neu. | S | Rollposition je Liste merken und beim Zurückkommen wiederherstellen. |
| E5 | P2 | **Verweise sehen je Seite anders aus:** Kunde in der Übersicht schwarz, fett, unterstrichen; Anlage dort blau; Anlage auf der Kundenseite rot, fett, ohne Unterstrich; Anlage auf der Objektseite blau und fett, der graue Zusatztext mit unterstrichen. | S | Ein Aussehen für Verweise auf Kunde, Objekt und Anlage im ganzen Programm; eine gemeinsame „Anlagenzeile“ (siehe E13). |

### Kundenseite

| Nr. | Wichtigkeit | Befund | Aufwand | Vorschlag |
|---|---|---|---|---|
| E6 | P2 | **Das Gesuchte steht unten.** Reihenfolge: Stammdaten, weitere Adressen, Ansprechpartner – jeweils als eigene Karte, auch wenn leer, die Ansprechpartner mit Erklärtext. Objekte und Anlagen beginnen am Handy bei 864 px (zweiter Bildschirm), am PC bei 480 px. | S | Objekte mit Anlagen direkt unter den Kopf. Stammdaten als kompakte Zeile im Kopf (Nummer, Anschrift). Leere Karten zu einer Zeile mit „＋ Adresse“ und „＋ Ansprechpartner“ zusammenziehen. |
| E7 | P2 | **Anlagen stehen doppelt:** einmal unter „Objekte“, darunter noch einmal unter „Anlagen mit Wartungsvertrag“ (im Test 9 Zeilen für 5 Anlagen, am Handy 485 px zusätzlich). | S | Eine Liste Objekt › Anlagen. Den Vertrag als Marke an der Anlage zeigen („Vertrag“, „Vertrag bei Hausverwaltung …“, „ohne Vertrag“). |
| E8 | P2 | **Kein Stand zum Kunden:** offene Mängel, offene Aufträge, laufende Vorgänge und der nächste Termin fehlen; eine Liste der Aufträge des Kunden gibt es nicht. | M | Kennzahlenzeile im Kopf (Objekte · Anlagen · offene Mängel · offene Aufträge · nächster Termin), jede Zahl als Verweis. Abschnitt „Aufträge“ mit den offenen Aufträgen. |
| E9 | P3 | Der Kunde hat **kein eigenes Telefon und keine E-Mail**, nur Ansprechpartner. „Kunde löschen“ steht oben gleich neben „＋ Objekt / Anlage“. | S | Freiwillige Felder „Telefon (Zentrale)“ und „E-Mail“ am Kunden. Löschen unter „⋯“. |

### Objektseite

| Nr. | Wichtigkeit | Befund | Aufwand | Vorschlag |
|---|---|---|---|---|
| E10 | P1 | **Der Hinweis zum Objekt fehlt auf der Objektseite.** Die Notiz („Schlüssel beim Pförtner, Zugang nur mit Sicherheitsschuhen“) und die Fahrzone werden dort nicht angezeigt, nur in Anlage › Übersicht – im Dialog heißt das Feld „Notiz (nur hier sichtbar)“. Einen Verweis zur Karten-App gibt es im ganzen Programm nicht. | S | Notiz als gelber Hinweis direkt unter der Anschrift, Feld umbenennen in „Hinweis zum Objekt (Zugang, Schlüssel, Ansprechzeiten)“. Fahrzone anzeigen. Knopf „Karte“ an jeder Objektanschrift. |
| E11 | P2 | **Die Reihenfolge folgt der Verwaltung, nicht dem Einsatz.** Ganz oben steht die Auswahl „Geltende TAB“ – eine Einstellung, die man einmal trifft. Die Ansprechpartner vor Ort stehen ganz unten (Handy: 930 px). | S | Reihenfolge: Anschrift mit „Karte“ und Hinweis → Ansprechpartner vor Ort → Anlagen → Kunden → „Geltende TAB“ unten als Einstellung des Objekts. |
| E12 | P2 | **Anlagen ohne Stand:** keine Wartungsfelder, keine Zahl offener Mängel, kein Techniker – die Kundenseite zeigt für dieselben Anlagen die Wartungsfelder. Im Pfad steht nur „Übersicht › Objekt“, ohne Kunde. | S | Dieselbe Anlagenzeile wie auf der Kundenseite (E13). Pfad mit dem Kunden, über den man gekommen ist. |

### Anlage › Übersicht

| Nr. | Wichtigkeit | Befund | Aufwand | Vorschlag |
|---|---|---|---|---|
| E14 | P1 | **Am Handy stehen die Angaben für vor Ort auf dem dritten Bildschirm.** Zuerst kommen fünf Kacheln untereinander (600 px), zwei davon meist ohne Inhalt („Letzte Prüfung: keine“, „Dokumentation: noch keine“). Danach: Anschrift bei 1 434 px, Telefon des Ansprechpartners bei 1 615 px, Hinweis zum Objekt bei 1 882 px, Standort der Zentrale bei 2 272 px (Bildschirm: 844 px). Bei langen Namen beginnt der Inhalt erst bei rund 370 px. | M | Kacheln am Handy als eine Kennzahlenzeile. Direkt darunter die **Kundenübersicht** „Vor Ort“: Objekt mit Anschrift und „Karte“, Ansprechpartner mit „Anrufen“, Hinweis zum Objekt, Standort der Zentrale (Skizze unten). Das ist derselbe Baustein wie die kleine Kundenübersicht in den Vorgängen und Prüfungen (Vorgabe vom 18.12.2026). |
| E15 | P2 | **Drei gleich große Karten mit 22 Angaben, fünf davon „–“.** „Vertragskunde“ und „Objekt“ wiederholen die Stammdaten mit eigenen Knöpfen; am PC ist die Karte „Vertragskunde“ zur Hälfte leer. „Anlage und Vertrag“ mischt Vertrag (Vertragsart, Intervall, Wartungszeit, Techniker) und Technik (Zentrale, Firmware, Schnittstellen). Auf der Seite stehen 17 Knöpfe. | M | Leere Angaben ausblenden („weitere Angaben“ zum Aufklappen). Zwei Karten: „Vertrag und Wartung“ und „Zentrale“. Kunde und Objekt nur kurz mit Verweis auf ihre Seiten; bearbeitet wird dort. |
| E16 | P2 | **Kein Feld für offene Aufträge und laufende Vorgänge** in den Kacheln – die Liste „Übersicht“ hat dafür eine Spalte. | S | Kennzahl „Offene Vorgänge“ mit Verweis; läuft gerade etwas, steht es dort zuerst (löst auch Teil A Nr. 8). |
| E17 | P3 | Im Pfad ist der Kunde ein Verweis, **das Objekt nicht**. | S | Objekt im Pfad verlinken. |

### Über alle drei Seiten

| Nr. | Wichtigkeit | Befund | Aufwand | Vorschlag |
|---|---|---|---|---|
| E13 | P2 | **Dasselbe wird je Seite anders dargestellt:** die Anlage in drei Formen, Ansprechpartner in zwei, Kunden- und Objektdaten als Kopie mit eigenen Knöpfen. | M | Drei gemeinsame Bausteine: **Anlagenzeile** (Name, Typ, Nummer, Wartungsfelder, Marken für Mängel und Vorgänge), **Kundenübersicht** (E14), **Kennzahlenzeile** (E8, E14). Jede Seite setzt sie nur anders zusammen. |

## Skizzen

Anlage in der Liste am Handy – heute rund 400 px, so rund 100 px:

```
Musterbau GmbH · Musterbau Halle        Hannover
BMZ Halle   BMA · 4711      Q1 Q2 Q3 [Q4 05.12.]
Ada Admin                   4 Mängel · 1 Auftrag
```

Anlage › Übersicht am Handy:

```
BMZ Halle · Brandmeldeanlage 4711
[ Wartung starten ]                        [ ⋯ ]
Q1 Q2 Q3 Q4 · 4 Mängel · Termin 22.12.

VOR ORT
Musterbau Halle, Werkweg 5, Hannover     [Karte]
★ Herr Krause, Hausmeister             [Anrufen]
⚠ Schlüssel beim Pförtner, Sicherheitsschuhe
Zentrale: Pförtnerloge EG

Vertrag und Wartung ›   Zentrale ›   Kunde ›
```

## Vorschlag in drei Paketen

| Paket | Inhalt | Aufwand |
|---|---|---|
| **1 – schnell wirksam** | Suche erweitern (E3) · Hinweis zum Objekt, Fahrzone und „Karte“ (E10) · Rollposition merken (E4) · ein Verweisstil (E5) · Kundenseite: Objekte nach oben, Anlagen nur einmal (E6, E7) · Objektseite umordnen (E11) · Objekt im Pfad (E17) | klein, ein Pull Request |
| **2 – Handy** | kompakte Karten und „Filter“-Knopf in der Liste (E1) · Anlage › Übersicht mit Kennzahlenzeile und Kundenübersicht „Vor Ort“ (E14, E15, E16) · gemeinsame Bausteine (E13, E12) | mittel; der Baustein Kundenübersicht entsteht ohnehin für die Vorgänge (Plan Stufe 1, Aufgaben 4 und 5) |
| **3 – Stand am Kunden** | Kennzahlen und Aufträge am Kunden (E8) · Telefon am Kunden (E9). Der Umschalter Anlagen · Kunden · Objekte (E2) ist am 18.12.2026 abgelehnt. | mittel |

Empfehlung: Paket 1 zuerst, weil es ohne Umbau sofort hilft. Paket 2 zusammen mit Stufe 1 der Auftragskette, weil beide denselben Baustein brauchen.

## Fragen an den Auftraggeber

1. Welche Angaben gehören in die **kleine Kundenübersicht**? Vorschlag: Kunde mit Nummer, Objekt mit Anschrift, Ansprechpartner vor Ort mit Telefon, Hinweis zum Objekt, Standort der Zentrale.
2. Soll die Liste **Kunden und Objekte als eigene Ansichten** bekommen (E2), oder reicht die Anlagenliste mit besserer Suche?
3. Was braucht die **kompakte Karte** am Handy unbedingt (E1) – reichen Kunde, Objekt, Ort, Anlage, Wartungsfelder, Techniker, Mängel?
