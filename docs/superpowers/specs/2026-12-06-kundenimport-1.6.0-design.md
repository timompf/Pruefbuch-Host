# Version 1.6.0 – Kundenlisten-Import und Anlagenabgleich, Klärungsliste

Stand 06.12.2026 · Quelle: Entwicklungsauftrag „Kundenlisten-Import und Anlagenabgleich“ (Anhang des Nutzers vom 06.12.2026)
und Antworten des Nutzers im Gespräch. Lagerverwaltung verschiebt sich auf 1.7.0.

## 1. Anlass und Ziel
Die Firma pflegt ihre Kundenliste (Servex-Format, eine Zeile je Anlage mit eigenem Vertrag) außerhalb des Programms und liest sie
immer wieder ein. Jeder Import soll erkennen, was vorhanden, neu, geändert, gekündigt oder unklar ist – ohne doppelte Kunden/Anlagen,
ohne stille Anschriftenänderung, ohne falsche Zusammenführung. Unklare Fälle gehen nicht verloren, sondern werden später in einer
Klärungsliste entschieden, wo sich Kunden und Anlagen gegenüberstellen, feldweise zusammenführen und bearbeiten lassen.
Die Abschlussprüfung (Abschnitt 8) ist so wichtig wie die Umsetzung.

## 2. Ziele, Nicht-Ziele, Anti-Ziele
**Ziele**
1. Kunden- und Anlagenerkennung über feste Merkmale, Anschrift, Wortähnlichkeit und Fachwörterbuch mit drei Stufen.
2. Klärungsfälle statt Zweifelszeilen; Klärungsliste mit Gegenüberstellung, Feldwahl, Zusammenführen, „nur einer“, „beide“, Bearbeiten.
3. Kündigung je Anlage (= Vertrag „Kein Wartungsvertrag“), nur bei als vollständig gekennzeichneter Liste und nach Bestätigung;
   Reaktivierung beim Wiederauftauchen.
4. Anschriften werden nie automatisch verändert; Abweichung = Konflikt.
5. Doppelte Anlagennummern zulässig, aber immer mit Rückfrage.
6. Importübersicht neu: einheitliches Raster, Filter nach Handlungsbedarf, vorhanden ↔ importiert nebeneinander, Zusammenfassung vor
   der Übernahme, vollständiger Abbruch möglich.
7. Übernahme ganz oder gar nicht (kein halber Import); nachvollziehbar (Importprotokoll).
8. Umfangreiche, automatisierte Abschlussprüfung mit Prüfbericht (Abschnitt 8/9).

**Nicht-Ziele**
- Andere Importe (Datenübernahme Prüfbuch/Service Assistant, Melderimporte, Laufzettel) – unverändert.
- Zusammenführen zweier vorhandener Anlagen, die **beide** eigene Historie haben (Prüfungen, Mängel, Einsätze, Aufträge, Dokumente,
  Termine, Notizen): wird nicht angeboten (nur „beide behalten“ bzw. eine kündigen). Begründung in 4.5.
- Lagerverwaltung (1.7.0).

**Anti-Ziele (Fehlschlag, auch wenn es technisch läuft)**
- Zwei verschiedene Firmen/Anlagen werden ohne Bestätigung zusammengeführt (schwerer als ein vorübergehendes Doppel).
- Eine vorhandene Anschrift ändert sich ohne ausdrückliche Feldwahl.
- Eine Anlage wird gekündigt, weil sie in einer Teilliste oder in einer zurückgestellten Zeile fehlte.
- Ein Abbruch oder Fehler hinterlässt einen halb übernommenen Import.
- Wiederholter Import derselben Datei ändert etwas.
- Historie (Protokolle, Mängel, Aufträge, Dokumente, Bilder, Termine, Verlauf) geht verloren oder verliert ihre Zuordnung.

## 3. Rahmenbedingungen
- Planung bleibt in `web/js/kundenplan.js` (ohne Oberfläche, in Node testbar); Oberfläche `web/js/kundenimport.js`; neu
  `web/js/klaerung.js` (Klärungsliste) und `web/js/abgleich.js` (Erkennung: Normalisierung, Wörterbuch, Punktwert – rein, in Node testbar).
- Datensätze wie bisher über `speichere()`; Abgleich mit dem Server in Paketen, jedes Paket eine SQLite-Transaktion (`sync_senden`).
- Neue Datensatzart `klaerung` (Server: `SCHREIBEN`/`LOESCHEN` = Projektleiter, wie der Import); Kunde-/Anlagenfelder nur ergänzt.
- Import und Klärungsliste: Rolle Projektleiter (wie heute); eigene Anlagentypen anlegen weiter nur Administrator.
- Version 1.6.0 (versionCode 10600); alle bestehenden Tests grün.

## 4. Entscheidungen
### 4.1 Ansatz (gewählt vom Nutzer: A)
| | Ansatz | Abwägung |
|---|---|---|
| **A** | Regeln + Punktwert in der vorhandenen Planung: feste Merkmale, Anschrift als Unterscheider, Wortähnlichkeit, Fachwörterbuch; drei Stufen | erklärbar, gleiche Ergebnisse, schnell testbar; Wörterbuch zu pflegen |
| B | Erkennung neu auf dem Server | doppelte Logik, kein Import offline |
| C | Fuzzy-Bibliothek / lernendes Verfahren | schwer erklärbar, kennt fachliche Unterschiede (BMA ≠ EMA) nicht |

### 4.2 Normalisierung und Wörterbuch (`abgleich.js`)
- **Namen:** klein, ä→ae…, ß→ss, `&`/`+`/„u.“ → „und“, Bindestriche/Punkte/Kommas → Leerzeichen; Rechtsformen (GmbH, mbH, AG, KG, Co,
  OHG, UG, e.K., e.V., GbR, haftungsbeschränkt …) als eigenes Merkmal, nicht Teil des Namensschlüssels; Wortmenge sortiert
  („Müller, Hans GmbH“ = „Hans Müller GmbH“); zusammengeschriebene Wörter erkannt („Musterfirma“ = „Muster Firma“).
- **Ähnlichkeit Name:** max(Jaccard der Wortmengen, 1 − Editierabstand/Länge des Schlüssels); Teilmenge („ABC Gebäudetechnik“ ⊂ „ABC
  Gebäudetechnik GmbH“, „Beispiel Elektrotechnik“ ⊂ „Beispiel Elektrotechnik GmbH“) zählt als ähnlich, nicht als gleich.
- **Anschrift:** Straße normalisiert (Str./Straße/strasse/str, Hausnummer getrennt, „12 a“ = „12a“), PLZ, Ort; Vergleich ergibt
  `gleich` · `ergaenzbar` (eine Seite leer) · `widerspruch`.
- **Fachwörterbuch** (Datei `web/js/abgleich.js`, Erweiterung über Einstellungen › Importvorlagen wie heute die Typ-Zuordnungen):
  - Anlagenarten (Typkennung): BMA = Brandmeldeanlage = Brandmelder­anlage; EMA = Einbruchmeldeanlage = EMA/ÜMA = Überfallmeldeanlage;
    RWA = Rauch-Wärme-Abzug = Rauch- und Wärmeabzugsanlage = Rauchabzug = NRWG; SAA = Sprachalarmierungsanlage = ELA = elektroakustische
    Anlage; SIBE = SiBe = Sicherheitsbeleuchtung = Notbeleuchtung = Sicherheitsbeleuchtungsanlage; FSA = Feststellanlage = Feststell­
    anlage = FSA; weitere nur vorgemerkt: RLT = raumlufttechnische Anlage, Aufzug = Aufzugsanlage, GLT, Löschanlage.
  - **Nicht gleich** (harte Unterschiede): BMA ≠ EMA; BMA ≠ BMZ (Zentrale ist Teil, nicht Anlage; BMZ im Namen = Hinweis, kein Typ);
    Sicherheitsbeleuchtung ≠ Beleuchtung/Allgemeinbeleuchtung; RWA/Rauchabzug ≠ Lüftung/RLT; Haupt-/Gesamtanlage ≠ Unteranlage/
    Teilanlage/Unterzentrale; verschiedene Typkennungen sind nie „gleich“.
  - Ortsbegriffe in Objekt-/Anlagenbezeichnungen: Geb./Gebäude, Hs./Haus, Bau, Flur/Flurbereich, TG/Tiefgarage, EG/OG/UG/KG,
    Whg./Wohnung, Halle; Typwörter (siehe oben) werden für den Vergleich aus der Bezeichnung entfernt und als Typ gewertet.
- **Anlagennummer:** getrimmt, Leerzeichen entfernt, Groß-/Kleinschreibung egal; führende Nullen und Trennzeichen („1001“, „01001“,
  „1-001“) gelten als **ähnlich**, nicht als gleich (Hinweis, Klärungsfall nur in Verbindung mit anderen Merkmalen).

### 4.3 Kundenerkennung (je Kunde der Datei gegen den Bestand)
| Lage | Ergebnis |
|---|---|
| Kunden-Nr. gleich (Haupt- oder weitere Nr.) **und** Anschrift gleich/ergänzbar **und** Name gleich oder ähnlich | **sicher**: vorhandener Kunde |
| Kunden-Nr. gleich, Name ähnlich, Anschrift **Widerspruch** | **Klärungsfall** „Anschrift weicht ab“ |
| Kunden-Nr. gleich, Name ganz anders | **Klärungsfall** „gleiche Kunden-Nr., anderer Name“ |
| keine/neue Kunden-Nr., Name gleich (Schlüssel) **und** Anschrift gleich | **sicher** |
| Name gleich oder ähnlich, Anschrift Widerspruch | **neu** (verschiedene Firmen, z. B. zwei „Elektro Müller GmbH“) + Hinweis „ähnlicher Kunde vorhanden“; kein Klärungsfall, wenn beide verschiedene Kunden-Nrn. haben, sonst Klärungsfall |
| Name ähnlich (nicht gleich), Anschrift gleich oder ergänzbar | **Klärungsfall** „ähnlicher Name“ (Vorschlag: zusammenführen) |
| Name anders, Anschrift gleich, verschiedene Kunden-Nrn. | **neu** + Hinweis „gleiche Anschrift wie …“ |
| mehrere mögliche Bestandskunden | **Klärungsfall** mit Auswahl |
| nichts davon | **neu** |
- Eine Umbenennung eines sicher erkannten Kunden (Name nur geschrieben anders, z. B. „MÜLLER GMBH“) ist eine **Änderung**, die
  in der Vorschau einzeln abwählbar ist (Standard: an, weil Kunden-Nr. + Anschrift sie belegen). Umbenennung ohne gleiche Kunden-Nr.
  geschieht nie automatisch.
- Gleiche Datei: gleiche Kunden in mehreren Zeilen werden wie heute gebündelt (Schlüssel + Kunden-Nr.).

### 4.4 Anlagenerkennung (je Zeile; erst nach der Kundenerkennung; nur innerhalb des erkannten Kunden)
Merkmale: Anlagennummer (ANr), Typkennung (aus Wörterbuch), Objekt (Bezeichnung normalisiert + Objektanschrift), Bezeichnung.
| Lage | Ergebnis |
|---|---|
| ANr gleich, Typ gleich, Objekt gleich/ähnlich | **sicher** |
| ANr gleich, Typ gleich (über Synonym, z. B. SIBE ↔ Sicherheitsbeleuchtung), Objekt gleich/ähnlich | **sicher**, Hinweis „Typbezeichnung anders geschrieben“ |
| ANr gleich, Typ **verschieden** (BMA ↔ EMA) | **Klärungsfall** „gleiche Anlagennummer, anderer Typ“ (Auswahl: dieselbe Anlage / zusätzliche Anlage / später) |
| ANr gleich bei **anderem Kunden oder anderem Objekt** | Rückfrage in der Vorschau (Doppel-ANr.): zusätzliche Anlage (Standard) / später; nie automatisch zusammengeführt |
| ANr verschieden, Typ gleich, Objekt gleich, sonst keine passende Anlage | **Klärungsfall** „neue Anlagennummer?“ (dieselbe Anlage mit neuer Nr. / zusätzliche Anlage) |
| keine ANr, Typ gleich, Objekt gleich | **sicher**, wenn genau eine solche Anlage; sonst Klärungsfall mit Auswahl |
| Objekt ähnlich (Abkürzung „Geb. A“ ↔ „Gebäude A“), Typ gleich, ANr gleich/leer | **sicher** bei gleicher ANr, sonst Klärungsfall |
| nichts davon | **neu** |
- Mehrere Typen in einer Zeile: wie heute mehrere Anlagen; ANr bei der ersten.
- Doppelte ANr innerhalb der Datei: Hinweis; dieselbe Anlage zweimal → einmal, zwei Anlagen → Rückfrage.

### 4.5 Klärungsfälle und Klärungsliste
- Zeile mit offenem Klärungsfall wird **zurückgestellt**: nicht übernommen, ihre möglichen Gegenstücke im Bestand werden in diesem
  Durchgang **nicht** zur Kündigung vorgeschlagen.
- Beim Übernehmen wird jeder Klärungsfall als Datensatz `klaerung` gespeichert: `{ quelle: {datei, datum, zeile, von}, art: 'kunde'|'anlage',
  grund, import: <normalisierte Zeile mit allen Werten>, kandidaten: [ids], status: 'offen'|'erledigt', entscheidung?, verlauf: [] }`.
  Wiederholter Import derselben Zeile erzeugt keinen zweiten Fall (Schlüssel aus Kunden-Nr./Name + Objekt + ANr + Typ), sondern
  aktualisiert den vorhandenen.
- **Klärungsliste** (Vorgänge › Unterreiter „Klärung“ mit Zähler; zusätzlich Einstellungen › Datenübernahme verlinkt):
  - Liste der offenen Fälle (Filter: Kunden/Anlagen/Grund; Suche).
  - Fallansicht: **links vorhanden, rechts importiert** (bzw. zwei vorhandene), je Feld eine Zeile, Unterschiede markiert; je Feld Auswahl
    ◉ links ◯ rechts ◯ eigener Wert (Eingabe); darunter **Ergebnis** (Vorschau). Felder: Kunde (Name, Kunden-Nr. + weitere, Kürzel,
    Straße, PLZ, Ort), Objekt (Bezeichnung, Anschrift, Zone), Anlage (ANr, Typ, Bezeichnung, Techniker, Vertrag, Intervall, Zeit,
    Fabrikat, Typ der Zentrale). Anschriften stehen standardmäßig auf „vorhanden“.
  - Aktionen: **Zusammenführen** (Ergebnis in den vorhandenen Datensatz) · **Nur vorhanden behalten** (Import verwerfen) ·
    **Nur Import übernehmen** (als neuer Datensatz; bei zwei vorhandenen: anderen kündigen bzw. Kunde ausblenden) · **Beide behalten** ·
    **Später**. Vorher eine Zusammenfassung „Das passiert“.
  - **Vorhandene Doppel im Bestand** (nicht aus einem Import): Knopf „Mögliche Doppel suchen“ erzeugt Fälle Bestand ↔ Bestand nach
    denselben Regeln (Kunden; Anlagen innerhalb eines Kunden).
  - **Zusammenführen zweier vorhandener Kunden:** Objekte (und deren Anlagen) des einen gehen auf den anderen über (`objekt.kunde`,
    `anlage.kunde` falls gesetzt); weitere Kunden-Nrn. werden übernommen; der leere Kunde bleibt als „zusammengeführt in …“ erhalten
    (ausgeblendet, nicht gelöscht), damit Verweise und Verlauf stimmen.
  - **Zusammenführen zweier vorhandener Anlagen** nur, wenn eine Seite keine Historie hat (sonst ausgegraut mit Erklärung).
  - Direkt bearbeiten: Kunde/Objekt/Anlage über die gewohnten Dialoge aus der Fallansicht.
  - Jede Entscheidung: Verlaufseintrag (wer, wann, was) im Fall und im Verlauf des Servers.

### 4.6 Kündigung (je Anlage) und Reaktivierung
- Vor der Übernahme: Schalter **„Diese Liste ist vollständig (alle Anlagen mit Vertrag)“**, Standard aus. Nur dann:
  - Anlagen im Bestand mit Vertrag (≠ „Kein Wartungsvertrag“), die keiner Zeile zugeordnet sind und nicht Gegenstück eines zurückgestellten
    Falls sind, werden aufgelistet: „In der neuen Kundenliste fehlen folgende bisherige Anlagen. Sollen sie auf gekündigt
    (Kein Wartungsvertrag) gesetzt werden?“ – Liste mit Kunde, Objekt, ANr, Typ, Vertrag; Auswahl alle/einzeln; Standard: **keine**
    angekreuzt; Abbruch möglich.
  - Bei Kunden, von denen **keine** Zeile in der Datei steht, und bei Kunden, die in der Datei stehen, getrennt gruppiert.
- Kündigen = `vertrag: 'Kein Wartungsvertrag'`, `soll: [f,f,f,f]`, dazu `gekuendigt: { datum, datei, von, vorher: { vertrag, soll, intervall, start } }`.
- Anlagen ohne Wartungsvertrag: keine Fälligkeit/Terminvorschläge (wie heute über `soll`); in der Übersicht nur unter Filter
  **„Ohne Wartungsvertrag“**; Kunde ohne Anlage mit Vertrag erscheint nicht in Übersicht und Suchfenster (Filter „Ohne Wartungsvertrag“
  bzw. Suchfenster-Schalter „auch ohne Vertrag“ zeigt sie). „Ehemalig“ bleibt unverändert.
- **Reaktivierung:** Zeile passt sicher zu einer gekündigten Anlage → Änderung „wieder unter Vertrag“ mit Vertrag/Intervall aus der
  Datei, sonst aus `gekuendigt.vorher`; einzeln abwählbar; Hinweis, wenn der Kunde dadurch wieder sichtbar wird.
- Teilimport (Schalter aus): fehlende Anlagen werden nur als Info gezählt („nicht in dieser Liste: n“), nichts vorgeschlagen.

### 4.7 Anschriften
- Vorhandene Kunden- und Objektanschriften werden durch den Import **nie** geändert. Abweichung = **Anschriftenkonflikt**:
  bei sonst sicherer Zuordnung Hinweis in der Zeile (Anschrift bleibt), bei unsicherer Zuordnung Klärungsfall (4.3).
- Leere vorhandene Anschrift: Ergänzung aus der Datei als einzeln abwählbare Änderung (Standard: an), gekennzeichnet „ergänzt“.
- Fehlende Anschrift in der Datei: keine Änderung, Info.
- In der Klärungsliste ändert sich eine Anschrift nur durch ausdrückliche Feldwahl.

### 4.8 Importübersicht (neu gestaltet)
- Kopf: Datei, Blatt, Optionen (Einheit, Techniker, unbekannte Typen), Schalter „vollständige Liste“.
- **Kacheln mit Zählern, zugleich Filter:** Neue Kunden · Vorhandene Kunden · Kunden mit Änderungen · Mögliche Kundendoppel (Klärung) ·
  Neue Anlagen · Vorhandene Anlagen · Anlagen mit Änderungen · Mögliche Anlagendoppel (Klärung) · Doppelte Anlagennummern ·
  Anschriftenkonflikte · Reaktivierungen · Fehler · Zur Kündigung vorgeschlagen.
- Tabelle (bzw. Karten am Handy) mit festen Spalten: Status · Kunde · Objekt · ANr · Anlage (Typ, Bezeichnung) · **Vorhanden** ·
  **Importiert** · Abweichung · Vorgeschlagene Aktion (Auswahl je Zeile) · Zuordnung (sicher/möglich/neu, „erkannt über …“).
  Unterschiede farbig nebeneinander. Statusfarben einheitlich (neu blau, vorhanden grau, geändert gelb, Klärung violett, Konflikt rot,
  gekündigt/ohne Vertrag dunkelgrau).
- Seitenweise Anzeige (300 je Seite), Sortierung nach Handlungsbedarf, Suche.
- **Zusammenfassung vor der Übernahme** (Dialog): genaue Zahlen je Aktion; nach der Übernahme Ergebnis mit denselben Zahlen (aus den
  tatsächlich geschriebenen Datensätzen gezählt) und Link zur Klärungsliste. Importprotokoll als Datensatz (`einstellung`
  `importlog:<datum>`; Datei, Zahlen, wer).
- Raster und Abstände nach der Abstandsskala aus 1.5.5; alle Elemente im Layouttest.

### 4.9 Übernahme ganz oder gar nicht
- Aus dem Plan und den Entscheidungen entsteht zuerst eine vollständige **Änderungsliste** (rein, prüfbar). Prüfung vor dem Schreiben
  (alle referenzierten Datensätze vorhanden, Bestand seit dem Planen unverändert – sonst „Daten haben sich geändert, bitte neu prüfen“).
- Schreiben in einem Schritt ohne Unterbrechung; bei einem Fehler werden alle bereits geschriebenen Änderungen dieses Imports auf
  den vorherigen Stand zurückgesetzt (Schnappschuss je Datensatz), und es wird nichts abgeglichen.
- Abgleich mit dem Server: Änderungen eines Imports gehen in einem Paket (eine Transaktion); bei Fehler bleibt alles auf dem Gerät
  ausstehend und wird wiederholt (bestehende Logik).

## 5. Dem Bauenden überlassen
Konkrete Schwellenwerte (Startwerte: Name ähnlich ab 0,85, Wortmenge ab 0,75 – über die Tests zu kalibrieren, im Bericht offenlegen),
Aufbau der Wörterbuch-Datenstruktur, Paging-Details, Farbwerte aus den vorhandenen Variablen, Aufteilung in Funktionen.

## 6. Entscheidungen von Claude (zur Prüfung)
- Version 1.6.0, Lager 1.7.0.
- Klärungsliste als Unterreiter „Klärung“ unter Vorgänge.
- Zwei vorhandene Anlagen mit jeweils eigener Historie werden nicht zusammengeführt.
- Zusammengeführter Kunde bleibt als ausgeblendeter Datensatz „zusammengeführt in …“ erhalten.
- Leere vorhandene Anschrift darf ergänzt werden (abwählbar).
- Gleiche Kunden-Nr. + ähnlicher Name + gleiche Anschrift = automatisch erkannt; Umbenennung abwählbar.
- Kündigungsliste startet ohne Haken.
- Anlagennummern mit führenden Nullen/Trennzeichen nur „ähnlich“.
- „Mit Vertrag“ = Vertrag nicht „Kein Wartungsvertrag“ und nicht ehemalig; leerer Vertrag zählt als „mit Vertrag“. Folge: Kunden, die
  heute nur Anlagen mit „Kein Wartungsvertrag“ haben (z. B. reine Instandsetzungskunden), sind nach dem Update nicht mehr in Übersicht
  und Suchfenster, sondern unter „Ohne Wartungsvertrag“ (Rückfrage an den Nutzer bei der Übergabe).
- Simulator nutzt die Übernahme über einen austauschbaren Speicher (gleicher Code wie im Browser, im Test ein In-Memory-Speicher).

## 7. Datenfelder (neu, nur ergänzt)
- Anlage: `gekuendigt { datum, datei, von, vorher }`, `importiert` (wie heute, je letztem Import ergänzt um `zuletzt`).
- Kunde: `zusammengefuehrt { in, datum, von }`.
- Neue Art `klaerung` (4.5). Importprotokoll in `einstellung`.

## 8. Abschlussprüfung (verbindlich, automatisiert)
- **Generator** `tests/import_generator.mjs` (Node, Zufalls-Seed als Argument, Standard fest dokumentiert): erzeugt eine Grundmenge
  plausibler Kunden (Firmennamen aus Bausteinen, Rechtsformen, Anschriften in Niedersachsen), Objekte und Anlagen (Typen, ANr-Formate)
  und daraus **≥ 10 aufeinanderfolgende Listen** mit den Abweichungen aus Auftrag 9.1–9.8 (Schreibweisen, Abkürzungen, Wegfall,
  Wiederauftauchen, Reihenfolge, Doppelzeilen, ähnliche Firmen, Doppel-ANr., Typ-Synonyme, Grenzfälle BMA/EMA usw.). Zu jeder Zeile
  wird die **Soll-Identität** (wahre Kunden-/Anlagen-ID) mitgeführt.
- **Simulator** `tests/import_simulation.mjs`: wendet Planung + Übernahme (Node-Fassung von `kundenUebernehmen` über einen
  In-Memory-Speicher) Liste für Liste an, mit festgelegten Benutzerentscheidungen (Klärung: richtig / „später“ / zufällig nach Seed),
  vergleicht nach **jedem** Schritt Soll ↔ Ist: Kunden/Anlagen ohne Doppel, keine Falschzusammenführung, Anschriften unverändert,
  Kündigungen nur bei vollständiger Liste und Bestätigung, Historie (simulierte Prüfungen/Mängel) erhalten, keine verwaisten Verweise.
- Kennzahlen je Lauf: verarbeitete Kunden/Anlagen, sicher erkannt, Klärungsfälle (davon richtig vorgeschlagen), **falsch positiv**
  (Zusammenführung verschiedener) und **falsch negativ** (identische nicht erkannt) für Kunden und Anlagen, Zeiten.
- Reihenfolgetests (A-B-C, C-A-B, B-C-A → gleicher Endbestand), Wiederholung derselben Liste (0 Änderungen), Teil- vs. vollständige Liste,
  Abbruch und Fehler beim Schreiben (Fehler injiziert → Bestand unverändert), Last (5 000 Zeilen = Höchstgrenze; 100 Anlagen je Kunde),
  defekte Dateien/Zeilen.
- **Browsertest** `tests/browser_import.py`: Importübersicht (Filter, Kacheln, Nebeneinander, Zusammenfassung, Abbruch), Kündigungsrückfrage,
  Doppel-ANr.-Rückfrage, Klärungsliste (Gegenüberstellung, Feldwahl, alle fünf Aktionen, Bearbeiten), Layoutprüfung bei 390/820/1440 px.
- Server: neue Art `klaerung` mit Rechten (Sicherheitstest); Import-Paket in einer Transaktion.
- **Prüfbericht** `docs/pruefbericht-import-1.6.0.md` mit Abschnitten A–J des Auftrags; Bewertung FREIGEGEBEN / BEDINGT / NICHT;
  keine erfundenen Ergebnisse: jede Zahl stammt aus einem Testlauf (Seed und Befehl angegeben); nicht ausführbare Tests (z. B. Neustart
  der App während der Übernahme auf echter Hardware, Speicherplatz voll) einzeln aufgeführt.
