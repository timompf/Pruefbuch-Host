# Oberfläche der Vorgänge – Entwurf

Programm: BMA Servicebuch 1.7.0. Stand: 2026-12-10. Abgestimmt mit dem Auftraggeber (Fragen vom 10.12.2026).

## 1. Ziel
Nach dem Anlegen eines Vorgangs sieht man zuerst eine **Übersicht aller Daten**, ohne sie zu bearbeiten. In den Vorgängen werden dann **Stunden, Material, Notizen und Termine** erfasst. Für Stunden, Material und Termine gibt es zusätzlich je eine **Übersicht**; für Notizen nicht.

## 2. Geltungsbereich
**Aufträge**, **Einsätze** (Störung, Instandsetzung, Errichtung, Unterweisung, Abnahme, Übergabe, SV-Begleitung) und **Inbetriebnahme/Meldertausch**. Wartung/Inspektion bleibt, wie sie ist.

## 3. Aufbau: Reiter wie bei der Inbetriebnahme
- Seitenmenü links (am Handy oben), Route `#/<seite>/<id>/<reiter>`.
- **Auftrag:** Übersicht · Termine · Stunden · Material · Notizen · Nachweis.
- **Einsatz:** Übersicht · Bericht (bisheriges Formular: Arbeiten, Ergebnis, Mängel, Personen, Unterschriften, Abschluss) · Termine · Stunden · Material · Notizen.
- **Inbetriebnahme/Meldertausch:** bestehende Reiter; der Reiter Übersicht bekommt die Daten-Übersicht und die Termine, dazu die Reiter Stunden und Material.

## 4. Übersicht (nur lesen)
Alle Daten zum Auftrag: **Kunde** (Name, Nr., Anschrift), **Objekt** (Name, Anschrift), **Anlage(n)**, **Ansprechpartner** (aus dem Auftrag sowie die Ansprechpartner von Kunde und Objekt mit antippbarer Telefonnummer/E-Mail), **Datum**, Auftragsnummer, Titel, Techniker, Status, Fahrzone. Ändern nur über „Bearbeiten“ (Auftragsdialog bzw. Kunde/Objekt), nicht in der Übersicht. Darunter: nächste Termine, Kennzahlen (Stunden gesamt, Materialpositionen, offene Nachweise) und beim Auftrag die verknüpften Vorgänge.

## 5. Erfassen am Vorgang, gesammelt im Auftrag
- Stunden und Material werden **am Vorgang** erfasst (Buchung mit `vorgang` = Kennung des Einsatzes bzw. der Prüfung) und gehören zum **Auftrag** des Vorgangs (`auftrag`). Der Auftrag zeigt alle Buchungen seiner Vorgänge zusammen (Spalte „Vorgang“) – Aufmaß und Nachweis rechnen über alles.
- Eine IBN ohne Auftrag bucht nur am Vorgang (`auftrag` leer).
- Notizen: drei Arten wie in der IBN (frei, To-do, fürs Protokoll), am jeweiligen Datensatz; keine Übersicht.
- Die alten Freitextfelder „Arbeitszeit (h)“ und „Material“ des Einsatzes werden nicht mehr angeboten; vorhandene Werte bleiben im Bericht und im Protokoll sichtbar.

## 6. Übersichten je Punkt
- **Stunden:** Summe je Techniker und Tag (Matrix Techniker × Tag) mit Gesamtsumme je Techniker und insgesamt.
- **Material:** je Position beauftragt / geliefert / zurück / verbraucht (das Aufmaß aus 1.7.0), am Vorgang nur mit dessen Buchungen.
- **Termine:** kommende und vergangene Termine des Vorgangs bzw. Auftrags; dazu kommende Termine seiner Anlagen.

## 7. Termine
Ein Termin (`termin`) bekommt optional `auftrag` und `vorgang`. „＋ Termin“ im Vorgang belegt Anlage, Auftrag und Vorgang vor. Die Terminübersicht zeigt Termine mit diesem Auftrag/Vorgang und die offenen, kommenden Termine der Anlagen des Auftrags; erledigen per Haken.

## 8. Nicht-Ziele
Wartung/Inspektion umbauen · Abrechnung · Notizen-Übersicht · Bearbeiten von Kunde/Objekt in der Übersicht.
