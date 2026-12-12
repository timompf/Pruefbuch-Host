# Blockschaltbild in Blattform mit grafischem Editor – Entwurf

Auftrag Timon, 11.12.2026. Vorlage: „Blockschaltbild Beispiel.pdf“ (Ordner Fachwissen, nicht im Repository; 12 Blätter A4 quer).

## Ziel
Das Blockschaltbild entsteht wie bisher aus den importierten Teilnehmern (Ringliste, `tn_<zentrale>_<ring>`), sieht aber aus wie die
Vorlage, und Kabel, Geräte und Module lassen sich per Klick über ein Menü anpassen.

## Anforderungen (Auftraggeber)
1. **Blattform wie die Vorlage:** Zeichenrahmen (Spalten A–I, Zeilen 1–6), Zentrale immer links, Geräte in Reihen rechts davon, Schriftfeld unten rechts.
2. **Zentrale mit Nummer:** Jede Zentrale ist mit ihrer Nummer beschriftet („BMZ 1“). Ein Ring erscheint nur an der Zentrale, an der er laut Import liegt.
   Ringe verschiedener Zentralen stehen nie an derselben Zentrale: eigene Blätter je Zentrale.
3. **Kabel per Klick:** Kabeltyp, Kommentar, gestrichelt/durchgehend, Farbe (z. B. rot für E30).
4. **Geräte per Klick:** Symbol tauschen (Meldertypen und BHE-Symbole). Bei Modulen zusätzlich Ein-/Ausgänge: je ein einfacher Pfeil zum bzw. aus dem
   Modul, daneben ein Kommentar.
5. **Feuerwehrperipherie** wie auf Blatt 1 der Vorlage (FIBS mit FAT, FBF, Prüfmelder; ÜG): Anzahl der Kabel zwischen zwei Komponenten änderbar,
   jedes Kabel einzeln bearbeitbar.

6. **Kabelführung (Nachtrag 11.12.2026, 20:53):** Bei Geräten außerhalb der Ringe (Feuerwehrperipherie, zusätzliche Bedienteile) legt der Benutzer je Kabel
   fest, von wo nach wo es geführt wird; neue Kabel zwischen beliebigen Komponenten. Kein Gerät darf dabei sein letztes Kabel zur Zentrale verlieren.

## Nicht-Ziele
- Kein freies Verschieben von Geräten (Layout bleibt fest; Reihenfolge über die Ringliste).
- Keine Geschoss-Abschnitte („1. Obergeschoss“) – der Import liefert kein Geschoss.
- ~~Kein eigenes Firmenlogo im Schriftfeld~~ – seit dem Nachtrag vom 12.12.2026 wird das Logo aus den Einstellungen eingesetzt (siehe unten).

## Anti-Ziele
- Ein Ring darf nicht an einer falschen Zentrale hängen.
- Vorhandene Blockschaltbild-Dokumente (Bild im alten Aufbau) dürfen nicht unlesbar werden.

## Ansätze
- **A – Blätter aus dem vorhandenen Bild (Knoten/Kanten) neu zeichnen (gewählt):** Das Datenmodell bleibt, kommt mit wenigen Feldern aus
  (`nr`/`zusatz` an der Zentrale, `linie` an der Kante, Gruppe `teile`), alte Dokumente werden weiter gezeichnet. Editor und Druck nutzen dieselben Blätter.
- B – Freier Zeichen-Editor (Geräte verschiebbar): viel Aufwand, Bilder aus dem Import wären nach dem ersten Verschieben nicht mehr neu erzeugbar.
- C – Fertige Blätter als Bilddatei erzeugen: nicht bearbeitbar.

## Aufbau
- **Blatt** 1485 × 1050 Einheiten (A4 quer, 0,2 mm). Rahmen mit Feldeinteilung, Schriftfeld (Erstellt: Datum/Name, Bezeichnung: Anlage, Objekt,
  „Blockschaltbild / Allgemein“ bzw. „/ Ring 113“, Kunde, Objekt, Blatt-Nr. i / n, Blattzahl, Kd-Nr., Auftrag).
- **Blatt „Allgemein“:** Zentralen untereinander links (höchstens 3 je Blatt), rechts die Peripherie der jeweiligen Zentrale: FIBS (Gruppe mit FAT, FBF,
  Prüfmelder), ÜG an der FIBS, FSD, FSE, Versorgung (230 V, optional Netzwerk, Potentialausgleich), Module und Zusatzgeräte. Zwischen zwei Komponenten
  beliebig viele parallele Kabel, jedes mit eigener Beschriftung.
- **Ringblätter:** links die Zentrale des Rings („BMZ n“, darunter die Ringe des Blatts), rechts die Teilnehmer in Schlangenlinie, 9 je Reihe. Über dem
  Symbol die Bezeichnung (zwei Zeilen), darunter MG/Nr. bzw. Adresse. Kabel zwischen den Teilnehmern; Kabeltyp am Reihenanfang und wo er wechselt.
  Mehrere kleine Ringe derselben Zentrale teilen sich ein Blatt; große Ringe laufen über mehrere Blätter mit Marken „Blatt-Nr. n“. Rückleitung zur Zentrale.
- **Kabel:** `kabel`, `text` (Kommentar), `linie` (`gestrichelt`/`durchgehend`), `farbe` (schwarz, rot, grün, blau, orange). Vorgabe Ring: schwarz
  gestrichelt, Kabeltyp der Ringleitung; E30 setzt der Benutzer (Schnellwahl „E30“: rot, durchgehend, E30-Kabel). Im Ring wahlweise für alle Verbindungen.
- **Ein-/Ausgänge:** `ports` am Gerät (`art` ein/aus, `text`); Pfeil zum Gerät (Eingang) bzw. vom Gerät weg (Ausgang) mit Kommentar daneben.
- **Druck:** je Blatt ein Block, im Dokument (A4 hoch) um 90° gedreht wie die Vorlage; der Kopfdaten-Block entfällt (Schriftfeld).

## Entscheidungen des Bearbeiters
- Schlangenlinie statt Rückführung unter jeder Reihe (wie auf den meisten Blättern der Vorlage) – kürzere Leitungen.
- Standardfarbe der Ringleitung schwarz gestrichelt (bisher rot); E30 nur, wo der Benutzer es setzt – das Bild soll nichts behaupten, was nicht geprüft ist.
- Erste Zentrale behält die Kennung `BMZ` (Verträglichkeit), weitere heißen `BMZ_<nr>`.

## Nachtrag 12.12.2026 – Rückmeldung des Auftraggebers
- **Ring ↔ Zentrale:** „Ring 101 an Zentrale 1“ war ein Beispiel. Die Zuordnung kommt aus dem Import und ist von Hand änderbar (`ringZentraleSetzen`, `ringSetzen`,
  `zentraleHinzu`, `zentraleEntfernbar`); Ringe verschiedener Zentralen bleiben auf getrennten Blättern.
- **Feuerwehrperipherie (Vorgabe):** BMZ – FSD-Adapter – FSD; FSD-Heizung (Netzteil) – FSD-Adapter; BMZ – FSE; BMZ – Feuerwehr-Blitzleuchte; BMZ – ÜE.
  Die Rückmeldeleitung ÜE – Adapter entfällt auf Wunsch. Alle Kabel bleiben über „von/nach“ umführbar.
- **Symbole:** FSD, FSE, Blitzleuchte (allgemein `BL` und Feuerwehr `FBL`), FSD-Adapter `SDA`; FSD-Heizung = Netzgerät `NG`. Eigene Zeichnungen
  (Normbild nicht nachprüfbar bzw. kein Normzeichen vorhanden). Die Feuerwehr-Blitzleuchte ist nicht die einzige wählbare Blitzleuchte.
- **FIBS:** als Gruppe oder als einzelne Geräte (Wahl beim Erzeugen, später umschaltbar); beim Zusammenfassen geht kein Kabel verloren.
- **Ein-/Ausgänge:** auch direkt an der Zentrale (Blatt „Allgemein“); im Ring Eingänge über, Ausgänge unter dem Symbol.
- **Beschriftung:** Melder nur MG/Nr.; andere Ringteilnehmer behalten die Bezeichnung über dem Symbol.
- **Zurückgestellte Punkte, jetzt umgesetzt:** Abschnitte (`abschnitt` am Ringteilnehmer → neue Reihe, Trennlinie, Überschrift), Firmenlogo im Schriftfeld
  (Platzhalter `<!--bsb-logo-->`, `logoEinsetzen` zur Anzeige/zum Druck; nur `data:image/…;base64`), Reihenfolge der Peripherie (`knotenSchieben`),
  Zoom im Editor, Zuleitung durchgehend, lange Ketten im Rahmen, Kommentar nach Blattwechsel, Eingaben bei „＋ weiteres Kabel“ behalten,
  von Hand ergänzte Dokumentblöcke behalten.
- **Weiter nicht enthalten:** freies Verschieben der Geräte (Ansatz B oben) – nur Reihenfolge.
