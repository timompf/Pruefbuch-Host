# Oberfläche der Vorgänge – Entwurf

Programm: BMA Servicebuch 1.7.0 → 1.8.0. Stand: 2026-12-10, Fassung 2. Abgestimmt mit dem Auftraggeber (Fragen und Rückmeldung vom 10.12.2026).
Bezug: Lastenheft `2026-12-08-auftrag-ibn-ausbau-design.md`, Abschnitte 1.1, 1.2, 1.6, 2 und 5.

## 1. Ziel
Nach dem Anlegen eines Vorgangs sieht man zuerst eine **Übersicht aller Daten**, ohne sie zu bearbeiten. In den Vorgängen werden dann **Stunden, Material, Notizen und Dokumente** erfasst. Für Stunden, Material und Termine gibt es zusätzlich je eine **Übersicht**; für Notizen nicht.

## 2. Geltungsbereich: alle Vorgänge
**Auftrag** und alle Verrichtungen: **Wartung, Inspektion, Inbetriebnahme, Meldertausch** (Prüfungen) sowie die **Einsätze** Störungseinsatz, Instandsetzung, Errichtung/Montage, Unterweisung, Übergabe, Abnahme, SV-Begleitung. Jeder Vorgang bekommt **nur die Reiter, die zu ihm passen** (Abschnitt 3).

## 3. Reiter je Vorgang
Seitenmenü links (am Handy oben) wie in der IBN; Route `#/<seite>/<id>/<reiter>`. Bestehende Reiter bzw. Schritte bleiben, die neuen kommen hinzu.

| Vorgang | Reiter |
|---|---|
| **Auftrag** | Übersicht · **Termine** · Stunden · Material · Notizen · Dokumente · Nachweis |
| Störungseinsatz, Instandsetzung, Errichtung/Montage | Übersicht · Bericht · Stunden · Material · Notizen · Dokumente |
| Unterweisung, Übergabe, Abnahme, SV-Begleitung | Übersicht · Bericht · Stunden · Notizen · Dokumente |
| Inbetriebnahme | Übersicht · Pläne · Anlage · Prüfung · Prüfpunkte · Schallmessung · Dokumentation (mit Dokumenten) · Stunden · Material · Bericht |
| Meldertausch | Übersicht · Anlage · Prüfung · Stunden · Material · Dokumente · Bericht |
| Wartung, Inspektion | Übersicht · (bisherige Schritte: Kopfdaten … Geräte) · Stunden · Material · Notizen · Dokumente · Abschluss |

- **Termine nur beim Auftrag.** Vorgänge haben keinen Terminreiter; ein Termin gehört zur Anlage, optional zum Auftrag und dort optional zu einer **Phase** (Abschnitt 7).
- Notizen der IBN bleiben im Reiter Übersicht (wie 1.7.0); die übrigen Vorgänge bekommen einen eigenen Reiter Notizen.
- „Bericht“ beim Einsatz = bisheriges Formular (Arbeiten, Ergebnis, Mängel, Personen, Unterschriften, Abschluss).

## 4. Übersicht (nur lesen)
Alle Daten zum Auftrag bzw. Vorgang: **Kunde** (Name, Nr., Anschrift), **Objekt** (Name, Anschrift), **Anlage(n)**, **Ansprechpartner** (aus dem Auftrag sowie die Ansprechpartner von Kunde und Objekt, Telefon/E-Mail antippbar), **Datum**, Auftragsnummer, Titel, Art, Techniker, Status, Fahrzone. Ändern nur über „Bearbeiten“ (Auftrags- bzw. Vorgangsdialog, Kunde/Objekt), nie in der Übersicht.
Darunter: Kennzahlen (Stunden gesamt, Materialpositionen, offene Nachweise, offene To-dos, Dokumente); beim **Auftrag** zusätzlich die verknüpften Vorgänge (nach Anlage gruppiert, „＋ Vorgang“) und die nächsten Termine; beim **Vorgang** ein Link auf seinen Auftrag und, nur lesend, die Termine, die ihm als Phase zugeordnet sind.

## 5. Erfassen am Vorgang, gesammelt im Auftrag
- **Stunden und Material** werden am Vorgang erfasst (`buchung` mit `vorgang` = Kennung des Einsatzes bzw. der Prüfung, `auftrag` = Auftrag des Vorgangs). Der Auftrag zeigt alle Buchungen seiner Vorgänge zusammen (Spalte „Vorgang“); Aufmaß und Nachweis rechnen über alles. Ein Vorgang ohne Auftrag bucht nur an sich (`auftrag` leer).
- **Fahrzeit und Kilometer** (Lastenheft 2): beim Störungseinsatz standardmäßig an, sonst als Auswahl „Fahrzeit und Kilometer erfassen“ **beim Anlegen des Vorgangs** (Feld `fahrt`), änderbar im Reiter Stunden. Der Auftrag behält seinen Schalter für Buchungen direkt am Auftrag.
- **Fahrzone**: Kunde → Auftrag → Zeile (unverändert); ohne Auftrag Kunde → Zeile.
- **Material** am Vorgang: Lieferung, Rücklieferung und Lieferschein wie im Auftrag; Material ohne Auftragsposition erscheint als Zusatzposition.
- **Nachweis**: Schließt man einen Einsatz bzw. eine Prüfung ab, gelten **dessen** Buchungen als nachgewiesen (statt wie bisher nur nach Tag und Anlage).
- **Notizen**: drei Arten wie in der IBN (Freitext, To-do, fürs Protokoll) an jedem Vorgang und am Auftrag. Offene To-dos erscheinen beim Abschluss als Erinnerung; „fürs Protokoll“ geht in die Bemerkungen des Protokolls. Keine Übersicht.
- Die alten Freitextfelder „Arbeitszeit (h)“ und „Material“ des Einsatzes werden nicht mehr angeboten; vorhandene Werte bleiben im Bericht und im Protokoll sichtbar.
- **Wartung/Inspektion** lässt sich über „＋ Vorgang“ im Auftrag anlegen und ist dann mit ihm verknüpft (Feld `auftrag`); sonst ohne Auftrag.

## 6. Dokumente an Vorgängen
- Reiter **Dokumente** an jedem Vorgang und am Auftrag: Datei hochladen (Foto, PDF, Office), **Kategorie** aus der Dateiablage (z. B. Foto, Lieferschein, Prüfbericht, Protokoll), öffnen, entfernen (wie in der Dateiablage).
- Ablage in der Dateiablage der Anlage des Vorgangs mit Bezug `vorgang:<id>` (Auftrag: `auftrag:<id>` an seiner ersten Anlage). Damit erscheinen sie auch in der Dokumentation der Anlage.
- Der Auftrag zeigt seine eigenen und die Dokumente aller verknüpften Vorgänge (Spalte „Vorgang“).
- Ohne Verbindung: Hochladen geht in die Warteschlange und erscheint als „wird hochgeladen“; die Liste lädt bei Verbindung.
- Bei der IBN liegen die hinterlegten Dokumente im bestehenden Reiter Dokumentation unter den erzeugten Dokumenten.

## 7. Übersichten je Punkt
- **Stunden:** Matrix Techniker × Tag mit Summe je Techniker und gesamt.
- **Material:** je Position beauftragt / geliefert / zurück / verbraucht (Aufmaß aus 1.7.0); am Vorgang nur mit dessen Buchungen.
- **Termine (nur Auftrag):** kommende und vergangene Termine mit diesem Auftrag sowie die offenen, kommenden Termine seiner Anlagen; erledigen per Haken. Gliederung wahlweise nach Datum oder nach Phase.

## 7a. Termine im Auftrag
- Ein Termin im Auftrag hat: **Zweck** (Auswahl), Datum, Uhrzeit von–bis, Techniker, Anlage, **Phase** (optional), **Bemerkung** (mehrzeilig), erledigt.
- **Zweck** aus der neuen Liste „Terminzwecke“ (Einstellungen › Listen, vom Administrator pflegbar). Vorgabe: Wartung, Inspektion, Inbetriebnahme, Instandsetzung, Störungseinsatz, Montage, Lieferung, Baubesprechung, Begehung, Abnahme (Sachverständiger), Unterweisung, Übergabe, Sonstiges. Dieselbe Liste gilt im bisherigen Termindialog der Anlage (bisherige Arten bleiben enthalten, vorhandene Termine gültig).
- **Phase** = ein mit dem Auftrag verknüpfter Vorgang (Einsatz oder Prüfung), Auswahl „Art · Titel · Datum“; „ohne Phase“ erlaubt, Zuordnung jederzeit änderbar (z. B. Termin vor dem Anlegen des Vorgangs planen, später zuordnen). Ein Termin gehört zu höchstens einer Phase.
- Gespeichert wird im Datensatz `termin`: Zweck in `art`, Bemerkung in `notiz` (bisheriges Feld, Beschriftung „Bemerkung“), neu `auftrag`, `vorgang` (Phase), `bis` (Uhrzeit Ende).
- Die zentrale Terminübersicht (`#/termine`) zeigt zusätzlich Auftrag, Phase und Bemerkung (gekürzt).
- Wird eine Phase gelöscht, bleibt der Termin am Auftrag „ohne Phase“.

## 8. Nicht-Ziele
Abrechnung · Notizen-Übersicht · Bearbeiten von Kunde/Objekt in der Übersicht · Terminreiter an einzelnen Vorgängen · Serientermine · Umbau der Prüfschritte der Wartung selbst.
