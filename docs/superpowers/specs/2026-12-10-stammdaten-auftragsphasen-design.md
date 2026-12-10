# Stammdaten und Auftrag mit Phasen – Entwurf

Programm: BMA Servicebuch 1.7.0 → **1.8.0** (Teil A) → **1.9.0** (Teil B). Stand: 2026-12-10.
Abgestimmt mit dem Auftraggeber im Gespräch vom 10.12.2026. Ersetzt `2026-12-10-vorgang-oberflaeche-design.md` (Fassungen 1 und 2).
Mit **[Vorschlag]** markierte Punkte sind Entscheidungen von Claude, die der Auftraggeber prüfen kann; alles andere hat der Auftraggeber festgelegt.

## 0. Ziel und Warum
- Ein Auftrag soll **eine Mappe** sein: Übersicht, Termine und je **Phase** (Montage, Inbetriebnahme, Unterweisung …) ein Reiter, in dem man Aufgaben, Zeiten, Material, Dokumente, Bemerkungen und Mängel erfasst. Jede Verknüpfung springt in den Phasenreiter; die Auftragsdaten stehen nur in der Übersicht.
- Die Stammdaten sollen die Wirklichkeit abbilden: Kunde, Objekt und Anlage sind **eigenständig** und frei einander zuzuordnen (n:m mit Rolle). Beispiel: Kunde A hat für eine Anlage den Wartungsvertrag, Kunde B an derselben Anlage einen Auftrag.
- Maßstab (Funktionslandkarte): Zeitersparnis Techniker vor Komfort vor Zeitersparnis Büro.

## 1. Umsetzung (Weg A, vom Auftraggeber gewählt)
| Version | Inhalt |
|---|---|
| **1.8.0** | Teil A – Stammdaten im **gesamten Programm** |
| **1.9.0** | Teil B – Auftrag mit Phasen, Aufgaben, Terminen inkl. Serien |

Jede Version wird für sich getestet und als ZIP/APK ausgeliefert.

---

# Teil A – Stammdaten (1.8.0)

## A1. Datenmodell
| Verbindung | Regel | Speicherung |
|---|---|---|
| Kunde ↔ Objekt | **n:m**, je Verbindung eine **Rolle** (frei) und der Haken **„erhält Protokolle“** | am Objekt je Kunde ein Feld `kr_<kundeId>` = `{ rolle, protokolle }`; `null` = Verbindung gelöst (Weg a, vom Auftraggeber gewählt) |
| Objekt → Anlage | ein Objekt hat beliebig viele Anlagen; eine Anlage gehört zu höchstens **einem** Objekt | `anlage.objekt` (wie bisher, darf leer sein) |
| Anlage → Vertragskunde | der Kunde, mit dem der **Wartungsvertrag** besteht; frei wählbar, nicht an die Kunden des Objekts gebunden | `anlage.kunde` (bisheriges Feld, Bedeutung jetzt „Vertragskunde“) |
| Auftrag → Kunde | **optional**, frei wählbar, auch ohne jede Verbindung zum Objekt | `auftrag.kunde` (neu) |

- Kunde, Objekt und Anlage werden **getrennt** angelegt und zugeordnet. Eine Anlage darf vorübergehend ohne Objekt, ein Objekt ohne Kunden existieren. **[Vorschlag]**
- **Rollen:** frei vergebbar – Eingabefeld mit Vorschlägen aus der Liste „Kundenrollen“ (Einstellungen › Listen, Administrator; Vorgabe: Eigentümer, Betreiber, Hausverwaltung, Mieter, Sonstiges), **Freitext jederzeit erlaubt**. Jede Verbindung hat **immer** den Haken „erhält Protokolle“, unabhängig von der Rolle; vorbelegt bei Betreiber und Hausverwaltung. **[Vorschlag zur Vorbelegung]**
- **Ansprechpartner** (Kunde, Objekt, Auftrag) haben einheitlich: Name, **Funktion** (Freitext, z. B. „Haustechnik, Schlüssel“), Firma, Telefon/E-Mail (`daten`), Notiz. Das bisherige Feld `position` am Kunden wird beim Lesen als `funktion` übernommen und beim nächsten Speichern umgeschrieben.
- **Auftrag:** der bisherige Freitext `ansprechpartner` wird zur Liste `auftrag.kontakte` = `[{ name, funktion, daten, quelle: 'kunde:<id>'|'objekt:<id>'|'' }]`; Auswahl aus den Ansprechpartnern von Auftragskunde, Vertragskunde und Objekt oder „＋ Neu“. Ein vorhandener Freitext wird als erster Eintrag (ohne Daten) übernommen.

## A2. Umstellung bestehender Daten
- Einmalig auf dem Server beim ersten Start von 1.8.0 (Marker in `einstellung`), danach bei jedem Schreiben alter Geräte:
  - `objekt.kunde` = K → Feld `kr_K = { rolle: 'Betreiber', protokolle: true }`; `objekt.kunde` wird entfernt.
  - `anlage.kunde` leer und Objekt hatte einen Kunden → `anlage.kunde` = dieser Kunde.
  - `auftrag.ansprechpartner` (Text) → `auftrag.kontakte`.
- Ein Gerät mit 1.7.x, das noch `objekt.kunde` schreibt, wird vom Server umgesetzt (Abwärtsverträglichkeit, bis alle Geräte 1.8.0 haben).
- Die App liest bis dahin beides: fehlen `kr_`-Felder, gilt `objekt.kunde`.

## A3. Wer welchen Kunden sieht (Server, Rechte)
- Ein auf Kunden beschränkter Benutzer sieht eine Anlage, wenn einer seiner Kunden **Vertragskunde** ist, **über eine Rolle mit dem Objekt** verbunden ist oder **Kunde eines Auftrags** an dieser Anlage ist (übrige Beschränkungen Anlagen/Typen/Hersteller/zugewiesen unverändert).
- Sichtbare Objekte = Objekte sichtbarer Anlagen und Objekte, die über eine Rolle mit einem seiner Kunden verbunden sind. Sichtbare Kunden = Vertragskunden und Auftragskunden sichtbarer Anlagen/Aufträge sowie alle über Rollen mit sichtbaren Objekten verbundenen Kunden.
- Anlegen: ein beschränkter Benutzer darf eine Verbindung `kr_<k>` nur zu einem für ihn sichtbaren Kunden setzen und eine Anlage nur einem sichtbaren Objekt zuordnen (wie bisher Eltern-Prüfung).
- **Löschen** eines Kunden, Objekts oder einer Anlage: nur, wenn nichts mehr daran hängt; sonst nennt der Dialog die Verbindungen (Objekte, Verträge, Aufträge, Anlagen) und bietet „Verbindungen lösen und löschen“ (Administrator) an. Kein stilles Mitlöschen mehr über die Kette. **[Vorschlag]**

## A4. Was überall umgestellt wird (gesamtes Programm)
Zentrale Hilfsfunktionen in `fach.js` statt direkter Zugriffe auf `o.kunde`:
`kundenDesObjekts(o) -> [{ kunde, rolle }]`, `objekteDesKunden(kid) -> [{ objekt, rolle }]`, `vertragskunde(a)`, `auftragskunde(au)` (= `au.kunde` oder Vertragskunde der ersten Anlage), `kundeFuerDokument(vorgang)`.

| Bereich | Regel |
|---|---|
| Startliste/Übersicht der Anlagen | gruppiert nach **Vertragskunde**; Anlage ohne Vertragskunde unter dem ersten Kunden des Objekts, sonst „ohne Kunde“ |
| Kundenseite | Reiter/Abschnitte: Objekte (mit Rolle), Anlagen mit Vertrag, Aufträge (als Auftragskunde), Ansprechpartner; „Objekt verbinden“ / „＋ Neues Objekt“ |
| Objektseite | Kunden mit Rolle (verbinden, Rolle ändern, lösen, „＋ Neu“), Anlagen (zuordnen, „＋ Neue Anlage“), Ansprechpartner |
| Anlagenseite | Objekt (ändern), Vertragskunde (ändern), Kunden des Objekts mit Rolle (nur lesen, Link) |
| Wartungsvertrag, „ohne Vertrag ausgeblendet“, Kündigung | nur über den **Vertragskunden** (`anlage.kunde`) – Vorgabe „jede Anlage hat ihren eigenen Vertrag“ bleibt |
| Kundenlisten-Import, Klärungsliste, Kundenplan | eine Importzeile setzt Vertragskunde der Anlage und verbindet den Kunden mit dem Objekt in der Rolle „Betreiber“ (fehlt sie in der Liste: erste Rolle), falls noch nicht verbunden; Zusammenführen zweier Kunden schreibt `kr_`-Felder, `anlage.kunde` und `auftrag.kunde` um |
| Auswahl (`suchwahl.js`) | Objekte eines Kunden über `kr_`; Anlagen eines Kunden = Vertrag **oder** Objekt-Rolle |
| Anschrift auf Protokollen/Dokumenten | Wartung/Inspektion: Vertragskunde; Vorgang mit Auftragskunde: Auftragskunde; sonst Vertragskunde; sonst erster Kunde des Objekts |
| Mailversand | vorgeschlagene Empfänger: Ansprechpartner des maßgeblichen Kunden (Zeile darüber) + Kunden des Objekts, deren Verbindung den Haken „erhält Protokolle“ trägt |
| Fahrzone | Kunde (Auftragskunde, sonst Vertragskunde) → Auftrag → Zeile |
| Server: jüngstes Protokoll, Dokument-Kopf, Abgleichsdatei | über Vertragskunde bzw. `kr_` statt `objekt.kunde` |

## A5. „＋ Neu“ überall, wo zugeordnet wird
- In jeder durchsuchbaren Auswahl steht als letzter Treffer **„＋ Neu: ‚<Suchtext>‘ anlegen“** – für: Kunde, Objekt, Anlage, Ansprechpartner, Auftrag, Auftragsposition, Lieferschein, Termin (1.9: Phase, Aufgabe).
- Er öffnet den passenden Anlegen-Dialog **über** dem aktuellen; der Suchtext steht im Namensfeld, sinnvolle Felder sind vorbelegt (neues Objekt aus einem Kunden: Kunde in der Rolle „Betreiber“ verbunden, änderbar; neue Anlage aus einem Objekt: Objekt gesetzt; neuer Ansprechpartner aus dem Auftrag: am Auftragskunden).
- Nach dem Speichern ist der neue Eintrag ausgewählt und man ist zurück im ursprünglichen Dialog; dessen Eingaben bleiben erhalten.
- Ohne Recht zum Anlegen (`SCHREIBEN` der Datenart) fehlt der Eintrag.
- Dafür werden die Dialoge eigenständig aufrufbar: `kundeDialog(vorgabe)`, `objektDialog(vorgabe)`, `anlageDialog(vorgabe)`, `kontaktDialog(vorgabe)` … → Kennung oder `null`. Der bisherige Neuanlage-Assistent (Kunde+Objekt+Anlage in einem) bleibt als schneller Weg erhalten und nutzt sie.

---

# Teil B – Auftrag mit Phasen (1.9.0)

## B1. Aufbau des Auftrags
Reiter (Seitenmenü links, am Handy oben), Route `#/auftrag/<id>/<reiter>[/<abschnitt>]`:

**Übersicht · Termine · <je Phase ein Reiter> · Gesamt**

- **Übersicht (nur lesen):** Kunde (Auftragskunde, Name/Nr./Anschrift), Objekt(e), Anlage(n), Ansprechpartner des Auftrags mit Funktion (Telefon/E-Mail antippbar), Datum, Nummer, Titel, Techniker, Status, Fahrzone; Kennzahlen (Stunden, Materialpositionen, offene Nachweise, offene/überfällige Aufgaben, Dokumente, offene Mängel); Phasenliste (Art, Status, nächster Termin, offene Aufgaben) mit **„＋ Phase“**; nächste Termine. Ändern nur über „Bearbeiten“.
- **Gesamt:** alles über alle Phasen und ohne Phase gesammelt – Stundenübersicht (Techniker × Tag), Aufmaß (beauftragt/geliefert/zurück/verbraucht/geleistet), Nachweis („noch nachzuweisen“), alle Dokumente, alle Aufgaben; hier lassen sich auch Buchungen, Lieferscheine und Dokumente **ohne Phase** erfassen (z. B. Lieferung an die Baustelle). **[Vorschlag]**
- Die Auftragsdaten erscheinen in den Phasenreitern **nicht** (nur Phasenkopf: Art, Titel, Datum, Techniker, Status).

## B2. Phasen
- **Phase = ein Vorgang des Auftrags**: Einsatz (Störung, Instandsetzung, Errichtung/Montage, Unterweisung, Übergabe, Abnahme, SV-Begleitung) oder Prüfung (Inbetriebnahme, Meldertausch, Wartung, Inspektion). Reitername = Art, bei mehreren gleicher Art mit laufender Nummer („Montage 2“). **[Vorschlag; vom Auftraggeber so bestätigt]**
- „＋ Phase“: Art und Anlage wählen (Anlagen des Auftrags, „＋ Neu“), Titel, Datum, Techniker, „Fahrzeit und Kilometer erfassen“ (Störung vorbelegt) → Vorgang entsteht an der Anlage, verknüpft mit dem Auftrag.
- **Jede Verknüpfung** auf einen Vorgang mit Auftrag (Anlage, Kalender, Vorgangsliste, Mängel, alte Links `#/einsatz/<id>`, `#/pruefung/<id>`) führt nach `#/auftrag/<au>/phase-<vid>`.
- Einsätze ohne Auftrag bekommen wie bisher einen internen Auftrag. **Wartung/Inspektion ohne Auftrag** und eine IBN ohne Auftrag bleiben eigene Seiten mit denselben Abschnitten.

## B3. Abschnitte je Phase
Innerhalb des Phasenreiters eine Unterreiterleiste; nur passende Abschnitte:

| Phase | Abschnitte |
|---|---|
| Errichtung/Montage | Bericht · Aufgaben · Zeiten · Material · Dokumente · Notizen · Bemerkungen · Mängel |
| Störung, Instandsetzung | Bericht · Aufgaben · Zeiten · Material · Dokumente · Notizen · Bemerkungen · Mängel |
| Abnahme, SV-Begleitung | Bericht · Aufgaben · Zeiten · Dokumente · Notizen · Bemerkungen · Mängel |
| Übergabe | Bericht · Aufgaben · Zeiten · Dokumente · Notizen · Bemerkungen · Mängel |
| Unterweisung | Bericht · Aufgaben · Zeiten · Dokumente · Notizen · Bemerkungen |
| Inbetriebnahme | Pläne · Anlage · Prüfung · Prüfpunkte · Schallmessung · Dokumentation (mit Dokumenten) · Aufgaben · Zeiten · Material · Notizen · Bemerkungen · Mängel · Bericht |
| Meldertausch | Anlage · Prüfung · Aufgaben · Zeiten · Material · Dokumente · Notizen · Bemerkungen · Mängel · Bericht |
| Wartung, Inspektion | bisherige Schritte (Kopfdaten … Geräte) · Aufgaben · Zeiten · Material · Dokumente · Notizen · Bemerkungen · Mängel (bisheriger Schritt „Offene Mängel“) · Abschluss |

- Erster Abschnitt beim Öffnen: **Überblick** der Phase (Kennzahlen, ihr zugeordnete Termine nur lesend, offene Aufgaben). **[Vorschlag]**
- **Bericht** (Einsatz): bisheriges Formular (Arbeiten, Ergebnis, Personen, Unterschriften, Abschluss) ohne die Felder „Arbeitszeit (h)“, „Material“ und „Neue Mängel (Text)“; gefüllte Altwerte erscheinen als „bisherige Angabe“ in Bericht und Protokoll.
- **Zeiten:** eine Zeile je Tag und Techniker (Datum, Stunden, Fahrzone, optional Fahrzeit/km); darunter Übersicht Techniker × Tag dieser Phase.
- **Material:** Lieferung, Rücklieferung, Lieferschein, verbraucht/gezählt; darunter Aufmaß dieser Phase.
- **Dokumente:** hochladen (Kategorie aus der Dateiablage), öffnen, entfernen; Ablage an der Anlage der Phase mit Bezug `vorgang:<id>`; offline über die Warteschlange.
- **Notizen:** Freitext (keine Übersicht).
- **Bemerkungen:** Einträge **fürs Protokoll**; erscheinen im Protokoll dieser Phase unter „Bemerkungen“ (bisherige Notizart „fürs Protokoll“).
- **Mängel:** Mängel der Anlage anlegen (Mangeldialog mit Foto und Bezug Melder/Gruppe/frei), Feld `vorgang` = Phase (bisheriges Feld `pruefung` an Mängeln gilt weiter als `vorgang`); erscheinen im Protokoll dieser Phase und in der Mängelverfolgung der Anlage. Bei Prüfungen wie bisher zusätzlich die offenen Mängel der Anlage.
- Abgeschlossene Phase: alle Abschnitte nur lesend; Abschluss setzt die Buchungen **dieser** Phase auf „nachgewiesen“ und erinnert an offene Aufgaben.

## B4. Aufgaben
- Neue Datenart `aufgabe`: `{ auftrag, vorgang, anlage, titel, text, frist?, benoetigt?: Text (Material, Werkzeug, Zugang …), material?: [{ pos, menge }] (Positionen des Auftrags), termin?: Termin-Kennung, erledigt, erledigtAm, erledigtVon }`.
- Erscheinen **nur** im Abschnitt Aufgaben ihrer Phase und in „Gesamt“ – nicht im Kalender, nicht in Techniker-Listen.
- Frist optional; überschritten → rot; Übersicht zählt offene und überfällige.
- Termin zuordnen: vorhandenen Termin des Auftrags wählen oder „＋ Neu“ (Phase vorbelegt).
- Die bisherigen **To-do-Notizen** gehen in den Aufgaben auf (Umstellung: offene und erledigte To-dos → `aufgabe`); Notizen behalten „Freitext“ und „fürs Protokoll“ (= Bemerkungen). **[Vorschlag]**

## B5. Termine
- Termine gibt es **nur im Auftrag** (Reiter Termine) und wie bisher an der Anlage/im Kalender. Felder: **Zweck** (Liste „Terminzwecke“, Administrator; Vorgabe: Wartung, Inspektion, Inbetriebnahme, Instandsetzung, Störungseinsatz, Montage, Lieferung, Baubesprechung, Begehung, Abnahme (Sachverständiger), Unterweisung, Übergabe, Sonstiges), Datum, Uhrzeit von–bis, Techniker, Anlage, **Phase** (optional), **Bemerkung**, erledigt. Speicherung im `termin`: Zweck in `art`, Bemerkung in `notiz`, neu `auftrag`, `vorgang`, `bis`, `serie`.
- Reiter Termine: Ansicht nach Datum (kommend/vergangen) oder nach Phase; Termin antippen → bearbeiten (Phase änderbar, auch „ohne Phase“). Wird eine Phase gelöscht, bleiben ihre Termine „ohne Phase“.
- **Serientermine:** Regel täglich · wöchentlich (Wochentage wählbar) · alle n Wochen · monatlich (gleicher Tag; fehlt der Tag im Monat, z. B. 31., entfällt das Vorkommen – bestätigt); Ende nach Anzahl **oder** an einem Datum, **Pflicht**, höchstens 2 Jahre bzw. 366 Termine.
  - Speicherung: Datensatz `terminserie` (Regel, Auftrag, Phase, Zweck, Zeit, Techniker, Bemerkung) und je Vorkommen ein eigener `termin` mit `serie` (Kalender, Abgleich und Offline-Betrieb funktionieren damit ohne Sonderfall). **[Vorschlag]**
  - Ändern: „nur dieser Termin“ (Vorkommen wird Ausnahme) oder „dieser und alle folgenden“ (Serie ab diesem Datum geteilt, folgende Vorkommen neu erzeugt; erledigte und einzeln geänderte bleiben). Einzelne Vorkommen verschieben oder absagen.
- Die zentrale Terminübersicht zeigt zusätzlich Auftrag, Phase, Bemerkung (gekürzt) und ein Serien-Zeichen.

## B7. Anlagendokumentation aus der Inbetriebnahme
Aus dem Abschnitt **Dokumentation** der Inbetriebnahme entsteht die Anlagendokumentation; jedes Dokument entsteht **aus den Angaben in den Vorgängen** des Auftrags bzw. **aus den importierten Dateien**, wird im Dokumenteditor bearbeitet, unterschrieben (Strichdaten) und als PDF in der Dokumentation der Anlage abgelegt (Mechanik 1.7.0).

| Dokument | Quelle | Stand |
|---|---|---|
| Meldegruppenverzeichnis | Entwurf (Bestand + Import der Melderdateien + Hand) | vorhanden (1.7.0) |
| Geräteverzeichnis | Entwurf + zusätzliche Komponenten | vorhanden |
| Steuermatrix | Steuerungen der Anlage/des Entwurfs | vorhanden |
| Inbetriebnahme- und Prüfprotokoll | Prüfpunkte, Melderprüfung (Prüfumfang, geprüft, neu nach Typ), Messwerte, **Bemerkungen und Mängel der IBN-Phase** | vorhanden, wird um Mängel und Bemerkungen der Phase ergänzt |
| Schallmessprotokoll (inkl. STIPA) | Messpunkte | vorhanden |
| Übergabebericht | Eckdaten, unterwiesene Personen und Aufschaltung aus den **Phasen Unterweisung/Übergabe desselben Auftrags**, Bemerkungen | vorhanden, Quelle auf Phasen umgestellt |
| Blockschaltbild (Anlage, Netzwerk, Bedienteile) | Ringliste aus dem Melderimport | vorhanden |
| **Unterweisungsprotokoll** | Phase Unterweisung: Datum, Inhalte, unterwiesene Personen mit Funktion, Unterschriften | **neu** |
| **Abnahmeprotokoll** | Phase Abnahme/SV-Begleitung: Sachverständiger, Ergebnis, Mängel der Phase | **neu** |
| **Mängelbericht** | offene Mängel der Anlage bzw. der Phasen des Auftrags | **neu** |

- Knopf **„Anlagendokumentation erstellen“**: erzeugt alle Dokumente, für die Daten vorliegen, in einem Zug als Entwürfe (vorhandene nicht fertiggestellte werden aktualisiert, fertiggestellte bleiben); fehlende Quellen nennt eine Liste („Unterweisung: noch keine Phase“). **[Vorschlag]**
- Weitere Dokumente (z. B. Feuerwehrlaufkarten) sind vorgesehen, aber nicht Teil von 1.9.0.

## B8. Pläne im Auftrag mit frei angelegten Ebenen
- **Pläne gehören zum Objekt** (`plan.objekt`); ein Gebäudeplan gilt damit für alle Anlagen des Objekts. Vorhandene Pläne an einer Anlage bleiben dort (`plan.anlage`) und erscheinen auch beim Objekt der Anlage. **[Vorschlag]**
- **Reiter „Pläne“ im Auftrag** (nach Termine): Pläne der Objekte und Anlagen des Auftrags; hochladen (PDF/Bild, Seitenwandlung wie 1.7.0) ordnet dem Objekt zu („＋ Neu“ für das Objekt). In jeder Phase lässt sich der Plan mit den Ebenen dieser Phase öffnen.
- **Ebenen frei anlegen**, je Plan beliebig viele: Name (frei), Farbe, **Art**, optional Phase, einzeln ein-/ausblendbar. Arten: Melder, Messpunkte, Notizen (wie bisher) sowie neu **Aufgaben** (Marker ↔ Aufgabe), **Mängel** (Marker ↔ Mangel), **Fotos/Dokumente** (Marker ↔ Datei), **freie Markierung** (Symbol + Text). Die drei bisherigen festen Ebenen werden zu Ebenen dieser Arten; vorhandene Marker behalten ihre Lage.
- Marker sind **Punkte mit Text**. **Linien und Flächen** (z. B. Kabelwege, Brandabschnitte) sind im Datenmodell vorgesehen (`form: 'punkt' | 'linie' | 'flaeche'`, Koordinatenliste), werden aber in 1.9.0 **nicht** gebaut; der Planeditor ignoriert unbekannte Formen ohne Fehler.
- Die Kopie des Planstands bei Abschluss der IBN (1.7.0) übernimmt alle Ebenen.

## B9. Dokumente einzeln erzeugen und weitere Stände mit Revisionsnummer (Ergänzung 10.12.2026)
- Im Abschnitt Dokumentation **ein Knopf je Dokument** (Meldegruppenverzeichnis, Geräteverzeichnis, Steuermatrix, IBN-/Prüfprotokoll, Schallmessprotokoll, Übergabebericht, Unterweisungsprotokoll, Abnahmeprotokoll, Mängelbericht, Blockschaltbild Anlage/Netzwerk/Bedienteile) zusätzlich zu „Anlagendokumentation erstellen“. Knopf ohne Datenquelle: ausgegraut mit Grund („keine Phase Unterweisung“).
- Jede Zeile der Dokumentliste zeigt die **Revision** (R01 …) und den Stand (in Bearbeitung · unterschrieben · fertig am …).
- **„Neuer Stand“** an einem fertiggestellten (oder unterschriebenen) Dokument: legt eine Kopie als Entwurf an, `rev` + 1 (Erstausgabe `rev` 0), `reihe` = Kennung der Erstausgabe, `vorgaenger` = Kennung des alten Stands, Unterschriften leer, Inhalt neu aus den Daten erzeugt (Wahl „aus den Daten neu erzeugen“ / „Inhalt übernehmen“). Der alte Stand bleibt unverändert (PDF an der Anlage); in der Liste erscheint je Reihe nur der neueste Stand, ältere über „frühere Stände (n)“.
- Revisionsnummer wie bei den Protokoll-Revisionen (**vom Auftraggeber bestätigt**): Erstausgabe ohne Nummer, weitere Stände **R01, R02 …** in der Kopfzeile; Dateiname `JJJJ-MM-TT-OBJEKT-DOKUMENT-R01`, Erstausgabe ohne Zusatz.
- Optional je Stand eine **Änderungsnotiz** (Freitext, erscheint als Revisionstabelle am Dokumentende: Revision, Datum, Änderung, von).
- Zwei Geräte legen offline gleichzeitig einen neuen Stand an: beide bleiben erhalten, die Liste zeigt dann zwei Entwürfe derselben Revision mit Hinweis „doppelt – einen löschen“ (Abgleich je Feld, kein Überschreiben).

## B10. Checklisten für Unterweisung und Übergabe (Ergänzung 10.12.2026)
- Phasen **Unterweisung** und **Übergabe** erhalten den Abschnitt **Checkliste** (nach Bericht). Er zeigt die Punkte der Vorgabeliste der Anlagenart, gruppiert; jeder Punkt hat einen **Haken**. **Nur angehakte Punkte** erscheinen im Unterweisungsprotokoll bzw. Übergabebericht.
- **Frei angelegte Punkte** je Phase (Text, Gruppe wählbar oder „Weitere Punkte“), ebenfalls anhakbar, löschbar.
- **Vorgabelisten** (Einstellungen › Checklisten, Administrator): je Liste (`unterweisung`, `uebergabe`) und Anlagenart (BMA, SAA/ELA, EMA, RWA, Sicherheitsbeleuchtung, Feststellanlagen, Sonstige) Gruppen mit Punkten. Jeder Punkt: Text, Kategorie **P** (Norm-Pflicht), **P-TAB** (Pflicht laut örtlicher TAB), **E** (Empfehlung), optional Normbezug (Freitext). Der Auftraggeber liefert seine Punkte nach; bis dahin gilt die Vorgabe aus der Recherche (unten), vom Administrator änderbar.
- **Vorbelegung:** P-Punkte sind angehakt; abwählen nur mit **Begründung** (Pflichtfeld, erscheint nicht im Protokoll, wohl in der Phase). P-TAB und E sind nicht angehakt. **[Vorschlag aus der Recherche]**
- Die Phase speichert je Punkt ein Feld `ck_<punkt>` = `{ an, text?, gruppe?, kat?, grund?, frei? }` (Abgleich je Feld; freie Punkte mit eigener Kennung). Die Vorgabeliste wird beim Anlegen der Phase **nicht kopiert**: geänderte Vorgaben wirken auf offene Phasen, in abgeschlossenen Phasen ist der Text des Punkts beim Abschluss festgeschrieben (`text` gefüllt).
- **Pflichtangaben** der Unterweisung (Bericht/Kopf): Datum, Dauer, Unterweisender mit Qualifikation; Teilnehmer je Zeile Name, Funktion, Telefon, „schlüsselberechtigt“, „entscheidungsberechtigt“, Unterschrift. Übergabe: Übergebender, Übernehmender (Betreiber/Beauftragter), Datum, Unterschriften beider.
- Unterweisungsprotokoll und Übergabebericht: Kopf (Auftragskunde/Betreiber, Objekt, Anlage mit Kenndaten: Typ, Zentrale, Anzahl Meldergruppen/Melder, ÜE/Aufschaltung, Feuerwehrperipherie), angehakte Punkte nach Gruppe, Teilnehmer, Bemerkungen der Phase, Unterschriften. Übergabebericht verweist auf das Unterweisungsprotokoll desselben Auftrags (Datum, Revision).
- Ohne Verbindung voll bedienbar; Vorgabelisten kommen mit den Einstellungen aufs Gerät.

### B10.1 Vorgabe Unterweisung BMA (bis zur Liste des Auftraggebers)
Gruppen (Kategorie je Punkt in der Vorgabedatei `web/js/checklisten.js`; Grundlage DIN 14675-1:2020-01 Abschn. 9.4/9.5/10/11.2, DIN VDE 0833-1/-2, örtliche TAB):
1. Rahmen und Rollen (Betreiber, beauftragte/eingewiesene Personen, Instandhalter, Feuerwehr)
2. Aufbau der Anlage (Zentrale, Bedienfeld, Melderarten, Meldebereiche, Übersichtspläne)
3. Anzeigen und Bedienung der BMZ (Alarm, Störung, Abschaltung, Quittieren, Rückstellen, Akustik ab)
4. Alarmorganisation und Personal-Melde-System (Interventionszeit 30 s / Erkundungszeit 3 min, Ablauf)
5. Feuerwehr-Peripherie (FBF, FAT, Laufkarten, FSD, FSE, Blitzleuchte)
6. Übertragungseinrichtung und Fehlalarme (Aufschaltung, Fehlalarmvermeidung, Kosten)
7. Abschaltungen und Ersatzmaßnahmen (Gründe, Dauer, Meldung, Ersatzmaßnahme bei > 72 h nach TAB)
8. Betriebsbuch (Eintragungen, Aufbewahrung)
9. Betreiberpflichten (Inspektion vierteljährlich, Wartung jährlich, Steuerkette, Melderaustausch nach Herstellerangabe bzw. 5/8 Jahre, Sachverständigenprüfung nach Landesrecht)
10. Kontakte (Errichter, Instandhalter, Feuerwehr, Leitstelle)
11. Abschluss (Fragen geklärt, Unterlagen übergeben, Unterschriften)

### B10.2 Vorgabe Übergabe BMA
1. Konzept und Abweichungen · 2. Inbetriebsetzung und Prüfungen · 3. Abnahme (Sachverständiger, Feuerwehr) · 4. Aufschaltung (ÜE, Probealarm) · 5. FSD und Schlüssel · 6. Dokumentation (Pläne, Verzeichnisse, Protokolle, Betriebsbuch) · 7. Verträge (Instandhaltung, Aufschaltung) · 8. Verantwortungsübergang (Datum, Unterschriften).
Für SAA/ELA, EMA, RWA, Sicherheitsbeleuchtung und Feststellanlagen enthält die Vorgabe je Liste eine Gruppe „Anlagenspezifisch“ mit wenigen Punkten (E); Ausbau mit der Liste des Auftraggebers.
- **Nicht** als Pflicht aufnehmen: „Übergabe spätestens 2 Wochen nach …“ (nicht belegt).

## B11. „＋ Neu“ für Auftrag und Termin
- Auswahlfelder für einen Auftrag (z. B. Phase einem Auftrag zuordnen, Lieferschein, Kalender) und für einen Termin (Aufgabe › Termin) bieten „＋ Neu“ wie in 1.8.0 (`neuAnlegen('auftrag'|'termin', vorbelegung)`); der neue Datensatz übernimmt Kunde/Anlage/Phase aus dem aufrufenden Dialog, der aufrufende Dialog behält seine Eingaben.

## B6. Übernommen aus Fassung 2 (unverändert gültig)
Buchungen mit `vorgang` und `auftrag`, gesammelt im Auftrag ohne Doppelzählung · Fahrzeit/km je Vorgang (`fahrt`, Störung vorbelegt) · Nachweis je Vorgang beim Abschluss · Dateiliste über mehrere Bezüge (Server `bezuege`, gefiltert nach sichtbaren Anlagen) · Daten-Übersicht nur lesen mit „–“ für leere Werte.

---

## 2. Nicht-Ziele
Abrechnung/Rechnung · Linien und Flächen auf Plänen zeichnen (vorgesehen, später) · Aufgaben im Kalender oder in Techniker-Listen · endlose Serientermine · Notizen-Übersicht · Bearbeiten von Stammdaten in der Übersicht · Änderung der Berechtigungsrollen · Kundenportal.

## 3. Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)
- Bestehende Verträge, Kündigungen, Ausblendungen oder Prüfanrechnungen ändern sich durch die Umstellung.
- Ein Techniker sieht nach der Umstellung Anlagen, die er vorher nicht sehen durfte, oder verliert welche, die er sehen durfte.
- Ein Vorgang ist nur noch über Umwege erreichbar, oder Daten erscheinen doppelt (Buchungen, Termine einer Serie).
- „＋ Neu“ verliert die bereits eingegebenen Werte des ursprünglichen Dialogs.

## 4. Randbedingungen
Offline-first (alles ohne Verbindung erfassbar, Abgleich je Feld) · Vanilla-ES-Module, keine Build-Schritte · alle Texte deutsch · HTML nur über `esc()` · bestehende Tests bleiben grün · Android-App über GitHub Actions · Änderungen in „Änderungen ab 1.5.1.md“.

## 5. Ansätze (betrachtet)
| Entscheidung | Gewählt | Verworfen |
|---|---|---|
| Auslieferung | **A: 1.8.0 Stammdaten, 1.9.0 Phasen** – je Version prüf- und lieferbar, Phasen nutzen den Auftragskunden | B: alles in 1.8.0 (sehr groß, ein Fehler in der Umstellung hält alles auf); Phasen zuerst (Übersicht/Fahrzone doppelt gebaut) |
| Objekt↔Kunde | **a: Felder `kr_<kunde>` am Objekt** – feldweiser Abgleich ohne Überschreiben, verschwinden mit dem Objekt, Server liest Sichtbarkeit daraus | b: eigene Datenart „Verbindung“ (neue Rechte, Löschen, Abgleich) |
| Phasenreiter | **Vorgangsseiten im Auftrag als Phasenreiter**, alte Links leiten um | getrennte Seiten mit Sprüngen (widerspricht „alles im Auftrag“) |
| Serientermine | **Regel + einzelne Termine je Vorkommen** | nur Regel, Vorkommen berechnet (Sonderfälle in Kalender, Abgleich, Offline) |

## 6. Dem Umsetzenden überlassen
Markup und Gestaltung der Unterreiterleiste im Rahmen der vorhandenen Klassen · Aufteilung der Module · Reihenfolge der Kennzahlen · Texte der Rückfragen · Grenzwerte der Eingabeprüfung (Längen) im Rahmen der bestehenden.
