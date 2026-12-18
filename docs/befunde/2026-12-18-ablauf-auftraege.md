# Befunde vom 18.12.2026 – Teil B: Ablauf der Aufträge (Prüfbuch 1.16.0)

Frage des Auftraggebers: Wie sinnvoll sind die Abläufe bei den Vorgängen, gemessen daran, wie Aufträge im Handwerk üblicherweise laufen – von der Erstellung über die Übergabe an den Techniker und (besonders wichtig) die Bearbeitung durch den Techniker bis zu Dokumentation und Abschluss?

Geprüft wie Teil A (`2026-12-18-bedienbarkeit.md`): Programm lokal gestartet, am Handy (390 px) als Techniker einen einfachen Auftrag („Melder Lager tauschen“) und einen großen Auftrag mit elf Phasen durchgegangen; jeder Befund am Bildschirm gesehen oder im Code belegt.

**Stand: Vorschlag, noch nicht entschieden.** Umgesetzt wird erst nach Entwurf unter `docs/superpowers/specs/`. Die Phasen im Einzelnen stehen in Teil C (`2026-12-18-phasen.md`).

## Vorgabe (18.12.2026)

Wartungen werden für gewöhnlich **ohne Auftrag nach Vertrag** bearbeitet. Die Zuordnung zu einem Auftrag bleibt als Möglichkeit, ist aber die Ausnahme. Teil B betrifft deshalb echte Aufträge (Störung, Instandsetzung, Meldertausch, Erweiterung, Neuanlage), nicht die Vertragswartung.

## Üblicher Ablauf im Handwerk

| Schritt | Wer | Was dabei entsteht |
|---|---|---|
| 1 Auftrag anlegen | Büro / Projektleiter | Kunde, Ort, Auftragstext, Positionen, Ansprechpartner |
| 2 Einplanen und zuweisen | Büro / Projektleiter | Termin, Techniker, Material liegt bereit |
| 3 Übergabe | – | Techniker hat alles am Gerät: was, wo, wer, womit, worauf achten |
| 4 Bearbeitung vor Ort | Techniker | Zeiten, Material, Fotos, Bericht, Mängel, Zusatzarbeiten |
| 5 Arbeitsnachweis | Techniker + Kunde | Kunde unterschreibt Arbeiten, Stunden und Material am Gerät |
| 6 Fertigmeldung | Techniker | Büro sieht ohne Nachfrage: erledigt oder Folgetermin nötig |
| 7 Nachbereitung | Büro | Dokumentation fertigstellen, Unterlagen an Kunden, Daten zur Abrechnung |
| 8 Abschluss | Büro | Auftrag geschlossen und abgelegt |

Die mobilen Lösungen der Branche bauen genau auf Schritt 4–6: Auftragsdaten am Gerät einsehen, Material und Stunden vor Ort erfassen, Fotos zum Auftrag, digitale Kundenunterschrift auf dem Arbeitsnachweis, Rückmeldung ans Büro; ihr erklärter Nutzen ist, dass die Nachbereitung im Büro und die Rückfragen entfallen.

Quellen (Stand 18.12.2026):
- STREIT Software, „Wie mobile Auftragsabwicklung Abläufe optimiert“ und „Mobile Auftragsabwicklung“ – https://www.streit-software.de/wissen/wie-mobile-auftragsabwicklung-ablaeufe-optimiert
- Dr. Web, „Field Service Management Software Vergleich 2026“ – https://www.drweb.de/field-service-management-software-vergleich/
- industrial-production.de, „Instandhaltung und Wartung“ (Störungsmeldung → Serviceauftrag → Rückmeldung mit Servicebericht) – https://www.industrial-production.de/instandhaltung/instandhaltung--zentrale-wissenplattform-von-mobile-x.htm

## Was das Programm schon gut abbildet

- **Starten / Pausieren** je Auftrag schreibt die Tage vor Ort mit und schlägt Stunden vor (Schritt 4).
- **Aufgaben** mit Frist, benötigtem Material und Termin; **Aufmaß** stellt beauftragt, geliefert und verbraucht gegenüber (Schritt 7).
- **Phasen** mit eigener Checkliste je TAB für Unterweisung, Übergabe, Abnahme; Inbetriebnahme mit Protokoll und Dokumenterzeugung.
- **Ablage an der Anlage** mit Planstand und Revisionsnummer (Schritt 7/8).
- **Interne Aufträge** entstehen und schließen von selbst – für die Vertragswartung passt das.

## Befunde

P1 = wesentlich, P2 = Reibung, P3 = Kleinigkeit · Aufwand S/M/L

| # | Schritt | Befund | Schwere | Aufw. |
|---|---|---|---|---|
| B1 | 3 Übergabe | **Die Auftragsübersicht zeigt den Arbeitsauftrag nicht.** Grund der Maßnahme, Beschreibung/Leistung, Zeitaufwand, Besonderheiten, Notiz und die Positionen fehlen (`auftrag.js` Funktion `uebersicht`; die Felder stehen nur im Dialog `anlage.js:895`). Der Ansprechpartner vor Ort des Objekts erscheint nicht, nur Kontakte des Auftrags. Der Techniker muss „Bearbeiten“ öffnen oder den Word-Laufzettel lesen. | P1 | S |
| B2 | 6/8 Abschluss | **Es gibt kein Fertigmelden und keinen Abschluss mit Prüfung.** Der Stand wird von Hand im Bearbeiten-Dialog umgestellt, „Archivieren“ steht in der Liste (`app.js:731`). Niemand prüft, ob Phasen, Aufgaben, Stunden, Unterschrift oder Dokumentation offen sind. | P1 | M |
| B3 | 5 Arbeitsnachweis | **Kein Arbeitsnachweis für den Auftrag als Ganzes.** Die Kundenunterschrift gibt es nur in Phasen (Einsatzbericht, Prüfprotokoll). Ein Auftrag ohne Phase hat nur Berichtseinträge (Datum, Uhrzeit, Techniker, Text) – ohne Unterschrift, Fotos, Mängel. Stunden und Material werden „von Hand“ als nachgewiesen abgehakt (`auftragsbuch.js:81`). | P1 | L |
| B4 | 4 Bearbeitung | **Der Stand folgt der Arbeit nicht.** „Starten“ lässt „Beauftragt“ stehen (getestet). Die Statusliste ist Bürosicht (Laufzettel erstellt … Dokumentation, Abgeschlossen); nur der erste und letzte Wert haben eine Funktion (`fach.js:513`). | P2 | S |
| B5 | 2/3 Zuweisung | **Zuweisung ohne Signal.** Kein „neu für dich“, keine Benachrichtigung. Der Auftrag hat ein Feld „Techniker“ (einer); weitere Techniker hängen nur über Termine oder Phasen daran. | P2 | M |
| B6 | 4 Bearbeitung | **Zwei Berichtsorte.** Auftrag › Bericht (Einträge) und Phase › Bericht (Einsatzbericht mit Ergebnis und Unterschrift). Für einen kleinen Auftrag muss der Techniker wissen, dass erst eine Phase „Instandsetzung“ Protokoll und Unterschrift bringt. | P2 | M |
| B7 | 4 Bearbeitung | **Material in Lagersprache**: „＋ Lieferung“, „＋ Rücklieferung“, „Lieferschein“, „gezählt“. Vor Ort denkt der Techniker „verbraucht“. | P2 | S |
| B8 | 4 Bearbeitung | **Tagesende in mehreren Schritten.** „Pausieren“ fragt nur die Stunden; Bericht, Material und Fotos liegen in eigenen Reitern. | P2 | M |
| B9 | 4 Bearbeitung | **Fotos**: Aufnahme mit der Kamera nur am Mangel (`anlage.js:805`); sonst Datei-Upload unter „Dokumente“ der Phase. Kein Foto am Berichtseintrag. | P2 | M |
| B10 | 1 Erstellung | **Aus einem Mangel entsteht kein Auftrag.** Am Mangel gibt es nur „Abgestellt“, „Bearbeiten“, „Löschen“ (`anlage.js:794`). Der übliche Weg Wartung → Mangel → Instandsetzung hat keinen Knopf. | P2 | S |
| B11 | 3 Übergabe | **Doppelte Übergabe**: Auftrag im Programm und Laufzettel als Word-Datei (`anlage.js:966`); der erste Stand heißt „Laufzettel erstellt“. | P2 | S |
| B12 | 2/7 Büro | **Auftragsliste** filtert nur Offene / Abgeschlossene / Archiv / Alle / Interne – nicht nach Stand, Techniker oder „fertig gemeldet“. | P3 | S |
| B13 | 7 Dokumentation | „Dokumentation: noch nicht an der Anlage abgelegt“ steht an jedem Auftrag, auch wenn nichts abzulegen ist. | P3 | S |
| B14 | 3 Übergabe | Ein Termin in „Mein Bereich“ führt in den Reiter „Termine“ des Auftrags, nicht zur Übersicht (`meinbereich.js`, `terminZiel`). | P3 | S |

Aus Teil A gehören dazu: Nr. 1 (drei Reiterleisten), Nr. 5 (Mein Bereich ohne Handlungen), Nr. 11 (Statuswörter), Nr. 12 (Stunden beim Abschließen), Nr. 16 (Einsatz: „Abschließen“ oben), Nr. 21 (Auftrag anlegen).

## Vorschlag

### Drei Wege

**Weg A – Auftrag als Arbeitsmappe mit festem Ablauf (empfohlen).** Die Daten bleiben, wie sie sind. Die Auftragsansicht bekommt für den Techniker drei feste Teile in Arbeitsreihenfolge: **Auftrag** (was, wo, wer, womit) → **Arbeit** (Tagesliste: Bericht, Zeit, Material, Fotos, Mängel; Phasen als Abschnitte darin) → **Abschluss** (Prüfliste, Arbeitsnachweis mit Kundenunterschrift, „Fertig melden“). Der Stand setzt sich aus der Arbeit selbst. Passt zur Vorgabe „nur noch die Auftragsansicht, Bericht/Zeiten/Material am Auftrag“.

**Weg B – Auftragsart erzeugt den Ablauf.** Beim Anlegen wird eine Art gewählt (Störung, Meldertausch, Erweiterung, Neuanlage); daraus entstehen Phasen, Pflichtdokumente und Prüfliste aus einer Vorlage. Führt am stärksten, braucht aber gepflegte Vorlagen und zwingt kleine Aufträge in Phasen – gegen die Entscheidung vom 16.12., Bericht/Zeiten/Material am Auftrag zu sammeln.

**Weg C – nur Lücken schließen.** Auftragstext in die Übersicht, Knopf „Fertig melden“, Stand automatisch. Schnell, lässt aber zwei Berichtsorte und den fehlenden Arbeitsnachweis bestehen.

Empfehlung: **Weg A in zwei Stufen**; Stufe 1 ist Weg C.

### So sähe Weg A für den Techniker aus (Handy)

```
Auftrag 2026-0900 · Melder Lager tauschen            [beauftragt]
Musterbau Halle · Werkweg 5, Hannover     [Karte] [Anrufen: Hr. Krause]
──────────────────────────────────────────────────────────────
ZU TUN   2 Melder MG 1/2 und 1/3 tauschen, Funktionsprüfung
ACHTUNG  Zugang nur mit Hubsteiger, Schlüssel beim Hausmeister
MATERIAL 2 Stk. Rauchmelder optisch (Lager Fach 12)
ZEIT     geplant 3 h · Frist 23.12.
──────────────────────────────────────────────────────────────
[ ▶ Starten ]
```

Nach „Starten“ dieselbe Seite mit Tagesliste und einer Leiste unten:

```
Heute, 18.12.   läuft seit 08:10
 08:40  Foto  Melder 1/2 alt
 09:15  Material  2 × Rauchmelder optisch
 09:50  Bericht  Melder getauscht, Auslösung geprüft
[＋ Bericht] [＋ Material] [＋ Foto] [＋ Mangel]      [Pause] [Fertig]
```

„Pause“ und „Fertig“ öffnen **einen** Tagesabschluss: Stunden (Vorschlag aus der Zeit vor Ort), Kurzbericht, verbrauchtes Material prüfen. „Fertig“ zeigt zusätzlich die Prüfliste (offene Aufgaben, Phasen, Mängel), den **Arbeitsnachweis** (Arbeiten, Stunden, Material) zur Kundenunterschrift im Querformat und meldet den Auftrag ans Büro.

### Stand des Auftrags (statt freier Liste)

`geplant` → `in Arbeit` (erstes Starten) → `unterbrochen` (Pause mit Grund: Material fehlt, Folgetermin, Kunde) → `fertig gemeldet` (Techniker) → `Dokumentation` (Büro, nur wenn Dokumente offen sind) → `abgeschlossen` (Büro). Die heutige Liste (Angebot erstellt, Material vorhanden …) bleibt als zusätzliches Büro-Merkmal „Vorbereitung“ vor `geplant`.

### Stufen

| Stufe | Inhalt | Befunde |
|---|---|---|
| 1 Übergabe und Abschluss | Auftragstext, Besonderheiten, Positionen, Ansprechpartner vor Ort, Karte/Anruf in die Übersicht · Stand automatisch · „Fertig melden“ mit Prüfliste · Listenfilter nach Stand und Techniker · „neu für dich“ in Mein Bereich | B1, B2, B4, B5, B12, B13, B14 |
| 2 Arbeit des Technikers | Tagesliste mit „＋ Bericht / Material / Foto / Mangel“ · ein Tagesabschluss · „Material verbraucht“ statt Lieferung · Arbeitsnachweis mit Kundenunterschrift · Einsatzbericht und Auftragsbericht zusammengeführt | B3, B6, B7, B8, B9 + Teil A Nr. 1, 12, 16 |
| 3 Davor und danach | „Instandsetzung aus Mangel“ · Laufzettel aus dem Auftrag erzeugt statt eigener Stand · Dokumentationsstand je Auftrag (welche Unterlagen fehlen) | B10, B11 |

### Offene Fragen an den Auftraggeber

1. ~~Arbeitsnachweis am Gerät oder auf Papier?~~ **Entschieden 18.12.2026: beides.** Nachweise gibt es in Papierform und wahlweise im Programm (siehe Teil C, Vorschlag 3).
2. Wer darf einen Auftrag **abschließen** – nur Projektleiter/Büro, oder bei kleinen Aufträgen auch der Techniker?
3. Soll die Zuweisung eine **Benachrichtigung** aufs Handy auslösen (wie für das Lager vorgesehen), oder reicht „neu für dich“ in Mein Bereich?
