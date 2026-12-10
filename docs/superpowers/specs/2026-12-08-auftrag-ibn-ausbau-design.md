# Ausbau von Aufträgen und Inbetriebnahme – Entwurf

Programm: BMA Servicebuch 1.5.5 (Offline-first, `web/js/*.js`, `server.py`, SQLite-Tabelle `daten`).
Stand: 2026-12-08. Alle Punkte sind mit dem Auftraggeber besprochen, außer den als **ANNAHME** gekennzeichneten.

## 0. Ziel und Reihenfolge

Während der Durchführung eines Auftrags soll man mehr anlegen und notieren können, damit die Erstellung von Anlagen übersichtlicher wird. Die Inbetriebnahme (IBN) wird von einer Prüfliste zu einem Arbeitsplatz („Mappe“).

Umsetzungsreihenfolge (vom Auftraggeber festgelegt): **1** Inbetriebnahme, **5** Aufträge (Stunden, Material, Lieferscheine), **2** Pläne, **3** Messungen, **4** Dokumentation inkl. Blockschaltbild.

## 1. Inbetriebnahme als Arbeitsplatz

### 1.1 Verknüpfung mit dem Auftrag
- IBN, Unterweisung, Abnahme, Übergabe und Meldertausch werden **an der Anlage** angelegt und mit dem Auftrag **nur verknüpft** (Feld `auftrag` am Vorgang).
- Zusätzlich kann man im Auftrag „＋ Vorgang“ wählen: Anlage des Auftrags und Art wählen; der Vorgang entsteht an der Anlage und ist sofort verknüpft.
- Ein Auftrag kann **mehrere Anlagen** umfassen (`auftrag.anlagen`, Liste von Anlagen-IDs). Der Abschnitt „Verknüpft“ im Auftrag gruppiert nach Anlage.
- Die bisherigen Folgeschritte (Unterweisung, Abnahme, Übergabe als Einsatz im selben Auftrag, `FOLGE` in `einsatz.js`) werden nicht mehr automatisch im Auftrag angelegt; vorhandene Daten bleiben gültig.

### 1.2 Aufbau der Inbetriebnahme (Reiter)
Übersicht (Auftrag, Notizen, Aufmaß-Zusammenfassung) · Pläne · Anlage · Prüfung · Schallmessung · Dokumentation · Bericht.

### 1.3 Entwurf (Weg B) mit Bestand
- Alles in der IBN Angelegte (Melder, Meldegruppen, Netzteile, Steuerungen, Feuerwehrperipherie, Alarmierungsbereiche, zusätzliche Komponenten) liegt als **Entwurf in der IBN** und geht erst beim **Abschluss** in die Anlage über. Grund: Geräte einer laufenden IBN zählen noch nicht zur Wartung.
- Der Entwurf **beginnt mit dem Bestand** der Anlage (gesperrt). Bei einer neuen, leeren Anlage ist alles neu.
- Ein Melder wird über **Meldegruppe + Meldernummer** erkannt (fest und eindeutig vergeben).
- Import (Melderlisten): Vorschau mit **Bestand** (gleich, unverändert), **neu**, **entfällt** (im Bestand, nicht im Import). Der Import schreibt in den Entwurf, nie direkt in die Anlage. Wiederholter Import derselben Datei ändert nichts.
- Bestandsmelder lassen sich **in die IBN holen** (einzeln, Gruppe oder Bereich), z. B. bei Umbau oder Versetzen. Sie sind dann im Entwurf bearbeitbar, gehören zum Prüfumfang und tragen den Kommentar „in Umbau“. Bis zum Abschluss zählen sie in der Wartung weiter als Bestand.
- Hereinholen heißt **nicht** erneuert. Ein Tausch wird separat gekennzeichnet (im Auftrag/in der IBN an Meldern, oder als eigener Vorgang **Meldertausch** an der Anlage, verknüpft mit dem Auftrag).

### 1.4 Prüfung und Wartungsanrechnung
- Die Prüfung nutzt die **Melder-Matrix** (`m_<mg>`-Felder wie in der Wartung), nur mit dem Prüfumfang: Status `neu`, `umbau`, `getauscht`. Die Anzahlpunkte je Meldertyp entfallen; die Anzahl geprüfter Melder wird abgeleitet, Anzahl und Typen der in Betrieb genommenen/geänderten Melder werden im Protokoll ausgewiesen.
- Ein **getauschter** Melder gilt als ungeprüft (frühere Prüfungen des Jahres zählen für ihn nicht mehr, `tauschTs`) und beginnt sein Melderalter neu. Die Prüfung in Meldertausch bzw. IBN zählt wie eine Wartungsprüfung des Jahres/Intervalls (`jahresStand`).
- Ein nur **versetzter** Melder behält seinen Prüfstand; beim Abschluss erscheint „Neuprüfung empfohlen“ (kein Zwang).
- Jeder Haken wird mit Reihenfolge und Zeit geloggt (vorhanden: `pos`, `ts`, Prüfsumme in `melderSetzen`). Der Sammelhaken „Gruppe geprüft“ zeigt einen Hinweis (Reihenfolge = Nummernfolge, keine echte Auslösefolge); die Melder der Gruppe werden der Reihe nach erfasst.
- **Kontrollliste** 1-zu-1: abgehakte Reihenfolge gegen den Ereignisspeicher, von Hand oder per Import. Beim Import zählt je Melder nur die **erste Auslösung**.
- Abgleichfälle: gleich · vertauscht (lokal, danach wieder richtig) · verrutscht um n (von Hand angleichen, nur die dadurch entfallenen Melder neu prüfen) · bricht ab (Rest unsicher) · fehlt im Speicher · nur im Speicher. Abweichungen werden markiert und müssen erneut geprüft werden; sie erzeugen **keinen** Mangel. Neuprüfung aller Unsicheren wird empfohlen.

### 1.5 Abschluss
- Abschluss ist auch mit offenen markierten Meldern gültig, **aber nur mit eingetragener Bemerkung**; das Protokoll nennt die offenen Melder.
- Der Entwurf wird in die Anlage übernommen: `neu` → angelegt; `umbau` → Daten ersetzt; `getauscht` → `tauschTs` gesetzt, Melderalter neu. **ANNAHME:** `entfällt` wird beim Abschluss je Melder mit Rückfrage entfernt oder behalten.
- Abbruch einer IBN verwirft den Entwurf; der Bestand bleibt unberührt.

### 1.6 Notizen
Drei Arten in der IBN: **Freitext**, **To-do** (abhaken; offene erscheinen beim Abschluss als Erinnerung), **Fürs Protokoll** (Vermerke, die beim Erstellen des Protokolls in die Bemerkungen übernommen werden).

### 1.7 Katalog
`web/katalog.json` wird für **alle Anlagentypen in einem Zug** bereinigt (noch nicht begonnen; erst nach Freigabe der Streichliste). Entfallen: doppelte Punkte (z. B. „Energieversorgung“ gegenüber „Netzteile und Akkus“), Schallpegelpunkte in „Alarmierung“ (→ Messung), Anzahlpunkte je Meldertyp (→ Melder-Matrix), „Reihenfolge mit Ereignisspeicher“ (→ Abgleich), Dokument-Erstellt-Punkte (→ Dokumentation), „Unterweisung/Abnahme/Sachverständiger durchgeführt“ (→ verknüpfte Vorgänge). Der Katalog trägt den Vermerk „fachlich noch nicht freigegeben“; die Endfassung nimmt der Auftraggeber ab.

## 2. Aufträge (Stunden, Material, Lieferscheine, Aufmaß)

- **Stunden**: eine Zeile je Tag und Techniker: Datum, Stunden, Fahrzone, optional Anlage. Bei Störungseinsätzen optional Fahrzeit und Kilometer; allgemein als Auswahl „Fahrzeit und Kilometer erfassen“ beim Anlegen des Vorgangs, dann in jeder Zeile.
- **Fahrzone** wird je Techniker und Tag abgerechnet. Kette: Kunde (Standard) → Auftrag (für alle Nachweise überschreibbar) → Zeile. Andere Ausnahmen gibt es nicht.
- **Material**: eine Liste von Bewegungen: Lieferung (Datum, Position, Menge, optional Lieferschein, Anlage) und Rücklieferung. Material ohne Auftragsposition erscheint als Zusatzposition („nicht beauftragt“).
- **Lieferschein**: Beleg, der mehrere Lieferungen bündelt, mit optionalem Foto/PDF (Dateiablage). Dient der Übersicht, nicht der Abrechnung.
- **Verbraucht** = geliefert − zurück, oder von Hand überschrieben („gezählt“); beide Fälle kommen vor.
- **Aufmaß** ist eine berechnete Ansicht je Position: beauftragt · geliefert · zurück · verbraucht · geleistet (Stunden). Die Fahrzone zählt als eigene Position (Anzahl = Zeilen Techniker×Tag je Zone).
- **Nachweis-Stand** je Bewegung und Stundenzeile: `offen` / `nachgewiesen`. Der Nachweis wird von Hand oder im Programm (Bericht) geschrieben; im Programm setzt sich der Stand automatisch. Eine Ansicht „noch nachzuweisen“ zeigt offene Zeilen mit Lieferdatum.

## 3. Pläne

- **Planbibliothek an der Anlage**; Pläne kommen als PDF oder Bild (PDF-Seiten werden auf dem Server in Bilder gewandelt). Auf einem Plan liegen **Ebenen**: Melder, Messpunkte, Notizen. Ein Gebäudeplan ist ein Plan, den mehrere Ebenen und Stellen nutzen.
- **Marker sind mit dem Melder verknüpft** (Meldegruppe/Nummer, Adresse automatisch; Zusatz ZD/ZB aus Liste; Notiz) und für Dinge ohne Melder frei. Verschieben ändert den Standort. Bei neuem Marker ist der **vorgesehene Meldertyp** Pflicht; das Symbol ist das DIN/BHE-Symbol des Typs und tauschbar.
- **Darstellung** je Marker: Symbol · Ring mit Nummer · Farbe des Originals (kein Statusfarbcode).
- Gegen Unübersichtlichkeit: Plan abdunkeln (Regler), kleine farbige Marker (Details beim Antippen), Filter (Meldegruppe, Stand, nur ungeprüfte; „Meine Marker aus“), Ring über vorhandenes Symbol setzen.
- **Sprung zum Plan** aus der Melder-Matrix per **Langdruck (App) / Rechtsklick (PC)** mit Menü „Auf Plan zeigen“, „Mangel“, „Notiz“; ein einfacher Klick prüft weiterhin. Fehlt der Marker: „noch nicht auf einem Plan“. Gilt in IBN und Wartung.
- Pläne bleiben in der Wartung nutzbar und bearbeitbar. Beim Abschluss der IBN wird ein Planstand als nicht bearbeitbare Kopie in die Dokumentation gelegt.
- Die Symbolliste (BHE, nicht geschützt) liefert der Auftraggeber später.

## 4. Messungen (Schallpegel, STIPA)

Ein gemeinsamer Baustein; die **Messart** bestimmt Spalten und Regeln. Messpunkte sind eine Ebene auf einem Plan (derselbe Plan oder ein leerer Grundriss), nummeriert; die Liste ist ihre Tabelle (Nr, Ortstext, Etage, …); Klick springt zwischen Zeile und Marker. Liste ist nach Alarmierungsbereichen gruppierbar.
- **Schallpegel**: Ruhepegel (Betriebsschall), Alarmschallpegel, Kennzeichen „Schlafraum“. Bewertung (aus dem Katalog): Alarm ≥ 65 dB(A), Schlafraum ≥ 75 dB(A), mindestens 10 dB(A) über Ruhepegel, unter 120 dB(A). Überschreibbar mit Bemerkung; zu geringer Pegel erzeugt beim Abschluss einen Mangel (wie bisher).
- **STIPA**: Messpunkte frei vergeben; je Punkt STI ≥ 0,45; der Mittelwert über die **gesamte** Messung muss **über 0,5** liegen (genau 0,50 reicht nicht). Gesamtbewertung nur bei beiden Bedingungen bestanden.

## 5. Dokumentation

- Alle Dokumente (auch Prüf- und Schallmessprotokolle) im **Programm** bearbeiten; PDF direkt aus dem Programm. Vorlagen (Word/Excel) werden eingelesen (Text, Tabellen → Blöcke), Dokumente lassen sich auch **von Grund auf neu** aus Blöcken erstellen (Kopfdaten, Tabelle, Textabschnitt, Unterschriftsfeld).
- **Kopfleiste** aus drei umrahmten Kacheln: links Firmenlogo (Admin hinterlegt es in den Einstellungen), Mitte Titel, rechts „Seite n / m“. **Fußleiste** ohne Kacheln: links `JJJJ-MM-TT-OBJEKT-DOKUMENT` (Datum der **Fertigstellung**), rechts Datum des **Ausdrucks** (TT.MM.JJJJ).
- Kopfdaten: Kunde und Objekt je mit Adresse, Kunden- und Auftragsnummer.
- Aus den Daten erzeugt: Meldegruppenverzeichnis (aus Entwurf), Geräteverzeichnis (Melder + zusätzliche Komponenten), Steuermatrix (Steuerungen), Schallmessprotokoll, Inbetriebnahmeprotokoll (abgehakte Punkte, Messwerte, Ergebnisse), Blockschaltbild (Abschnitt 6). Der **Übergabebericht** zeigt Eckdaten auf einen Blick, Unterweisungs-Personen (aus dem verknüpften Vorgang) und Bemerkungen; der Kunde bestätigt: Anlage mit allen Bestandteilen, aufgeschaltet oder nicht, voll funktionsfähig, ohne Restarbeiten.
- **Fertigstellen** setzt das Fertigstellungsdatum, sperrt das Dokument und legt es als PDF in der Dokumentation der Anlage ab (nicht bearbeitbar).
- **Unterschrift**: am Tablet oder auf Papier (Ausdruck ohne Unterschrift). Die Unterschrift wird als **Strichdaten** festgehalten und fest an dieses Dokument gebunden (Prüfsumme, Zeit, Gerät). Es gibt keinen Unterschriftenspeicher, keine Bilddatei und kein `<img>`/`toDataURL` im sichtbaren Browser; nach der Unterschrift ist das Dokument gesperrt. Ein Bildschirmfoto lässt sich nicht verhindern; ein Bild im fertigen PDF lässt sich technisch immer herausholen.
- Digitale Versiegelung des PDFs: **nicht Teil dieses Vorhabens** (merkt der Auftraggeber vor).

## 6. Blockschaltbild

- **Quelle:** Import der Melderdateien. Dort stehen auch Module und Signalgeber mit Ringleitung; bei Esser und Hekatron auch die Topologie. Bei Hertek und Notifier lässt sich die Topologie nicht ermitteln: **die Adressreihenfolge gilt als Topologie** (im Bild gekennzeichnet) und lässt sich in einer **Ringliste** von Hand ändern.
- **Jedes Gerät einzeln.** Große Ringe laufen über mehrere Zeilen/Seiten mit Übergangsmarken. Layout fest, nichts wird von Hand geschoben.
- **Stapeln** von Melder und Signalgeber (zwei Symbole, zwei Adressen, eine Ringposition) ist **Opt-in** und nur über die Ringliste. Hertek-Sub-Adressen (Melder 74, Signalgeber 74.1) werden nur als Vorschlag angeboten, abschaltbar.
- **Standardteile** FAT, FBF, FSE, FSD, ÜE entstehen nach festem Schema aus den vorhandenen Daten. Standard in jedem Bild: Zuleitung 230 V; optional Cat. 7/Netzwerkleitung und Potentialausgleich.
- **Bearbeiten:** Kabeltyp je Verbindung, Farbe (rot), Beschriftung; Module mit beliebig vielen Ein-/Ausgängen im immer gleichen Schema; weitere Module/Geräte aufnehmbar; **Symbol je Gerät tauschbar** (z. B. Multisensor als optisch/thermisch), Rückfrage, ob der Typ im Entwurf mitgeändert wird.
- **Symbole:** durchgehend BHE.
- **Weitere Blockschaltbild-Arten:** Netzwerk aus mehreren Zentralen; abgesetzte Bedienteile (auch zusammen mit FAT/FBF auf einem BUS, ggf. als Ringleitung).

## 7. Nicht-Ziele
Digitale Versiegelung · Abrechnung/Rechnung aus Stunden und Material · Freies Zeichnen von Plänen (CAD) · Änderung der Berechtigungsrollen.

## 8. Annahmen zur Prüfung
1. `entfällt`-Melder werden beim Abschluss mit Rückfrage entfernt oder behalten.
2. Zusatz **ZB** heißt Zwischenboden; im Bestand gibt es `lage` = `zd` (Zwischendecke) und `db` (Doppelboden). Es kommt `zb` hinzu, `db` bleibt.
3. Eine IBN darf für **alle** Anlagentypen den Entwurf nutzen; die Melder-Matrix gilt nur, wo `typInfo(typ).melder` gesetzt ist.
4. Der Meldertausch-Vorgang ist eine Prüfungsart (`art: 'Meldertausch'`) und nutzt dieselbe Mechanik wie die IBN.
5. Der Katalog der Schallgrenzwerte (65/75/10/120) bleibt unverändert.
