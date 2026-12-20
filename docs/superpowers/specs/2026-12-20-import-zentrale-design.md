# Entwurf: Reiter „Import & Zentrale“ – Herstellerdaten zentral übernehmen, Zentralenkomponenten aus dem Katalog

Stand 20.12.2026 · Auftraggeber: Timon · Branch `claude/project-thread-m84ytr` · Befund: `docs/befunde/2026-12-20-import-zentralenkomponenten.md`

## Absicht
Heute hängt der Import am Reiter „Meldegruppen und Melder“. Steuergruppen und Geräte kommen nur als Vorschlagskarte an anderer Stelle, die Zentrale und ihre Baugruppen fehlen ganz. Ziel: **ein** Ort im Vorgang, an dem man die Dateien der Zentrale hineingibt, sieht, was daraus erkannt wurde (Melder, Ringe, Steuerungen, Eingänge, Netzteile, Zentrale mit Baugruppen, Feuerwehrperipherie), es mit dem Katalog abgleicht und fehlende Zentralenkomponenten aus dem Katalog ergänzt, anpasst oder neu anlegt. Weniger Abtippen, vollständigere Anlagen, Grundlage für Blockschaltbild und Geräteverzeichnis.

## Ziele
- Neuer Unterreiter **„Import & Zentrale“** im Reiter „Anlage“ von Inbetriebnahme und Anlagenänderung (erster Unterreiter).
- Mehrere Dateien in einem Durchgang (z. B. Esser Anlagenreport + Melderservice); Ergebnisse werden zusammengeführt.
- Ergebnis als **Bereichskarten** mit je eigenem „Übernehmen“: Meldegruppen/Melder · Ringe · Steuergruppen (bestehende Vorschlagskarte) · Zentrale & Baugruppen · Netzteile & Akkus · Geräte/FWP.
- Jede erkannte Komponente mit Katalogstatus: ✓ eindeutig (Artikel-Nr. oder Typ), ? unsicher (nur ähnlicher Name), ✎ nicht im Katalog.
- „＋ aus Katalog“ (Hersteller → Kategorie → Typ, durchsuchbar), „Anpassen“, „Neu“ (Typ ohne Katalog); nicht vorhandene Typen lassen sich als eigener Typ speichern (wer Einstellungen schreiben darf).
- Leser erweitern (je Hersteller, siehe Befund):
  - Hekatron Teilnehmerdaten/Subscriberdata-XML: Loop 0 (Baugruppen je Zentrale mit Kurzbezeichnung, Art.-Nr., Steckplatz, Seriennr., Produktionsdatum, SW-Version); Zentralentyp aus der Generation (B8-MCU → EvoxX M, B9-BCU-X2 → EvoxX C, B9-BCU-X1F → EvoxX CA, B10-CPU → EvoxX B; B5-/B6- → Integral IP).
  - Hekatron Subscriberdata-CSV: Zeilen „01/00000/…“ als Baugruppen.
  - Hekatron DataCenter: Spalte „BMZ Modul“ als Baugruppe (je Modul einmal).
  - **Esser Anlagenreport (PDF) neu:** Zentralen (Nr., Typ, Bezeichnung), Zentralenausbau (Basiskarte, Peripheriekarte, Mikromodule je Primärleitung, essernet), FBF, ÜE, Relais K2–K4, Busteilnehmer je Analoglinie (KA, Typ, Seriennr., Gruppe/Melder, Text), Steuergruppen (Nr., Text, Installationsort, Kontaktart).
  - Esser Melderservice: Koppler-Typen (4Gr/2Rel, 12 Relais, FCT LP, TAL, Alarm., O2T/So) als Module/Steuerungen/Signalgeber.
  - Notifier NF-Datenbank: Zentrale aus `Signature`, Ringanzahl, Repeater als Tableau. Inspire: Zentralentyp aus `panel_type` und Steckplätzen, Ringmodule.
  - Hertek: „Signalgeber“ an derselben Adresse wie ein Melder = Sockelsirene (Signalgeber-Teilnehmer).
- **Netzteilbedarf:** Koppler, die laut Katalog Fremdversorgung brauchen (Esser 808623, 808613.10; Hekatron BX-…-IOM-Alarmboxen erkennbar), erzeugen den Hinweis „Netzteil fehlt“ mit „＋ Netzteil aus Katalog“.
- **Akkus vorbelegen:** Akkugröße aus dem Katalogeintrag der Zentrale (z. B. EvoxX C 2 × 12 V/18 Ah), wenn der Import keine liefert; DataCenter-Angabe hat Vorrang.
- Katalog `web/geraetetypen.json`: Baugruppen der Zentrale ergänzen (Hekatron Steckplatztabellen, Esser Mikromodule/Karten, Notifier Inspire-Module, ID2000) mit Artikel-Nr.; Quelle je Eintrag; Werte nur aus Katalog/Herstellerdatenblatt, sonst `unsicher: true`.

## Nicht-Ziele
- *Eigene Festlegung (Claude):* Kein Import direkt in die Anlage (Daten an der Anlage bleiben gesperrt; Vorgabe 16.12.2026). An der Anlage zeigt „Anlagentechnik“ nur an; „Import“ dort startet eine Anlagenänderung.
- Keine Änderung der Ereignisspeicher-Importe.
- Kein automatisches Blockschaltbild aus Steckplätzen in diesem Paket (Vorschlag für später).
- Tauschfristen für Baugruppen nur als gespeicherte Daten (Seriennr., Produktionsdatum), noch keine Fristenlogik.

## Anti-Ziele
- Import überschreibt nie, was von Hand angelegt wurde – Abweichungen als Gegenüberstellung (Vorgabe 15.12.2026).
- Keine Komma-Listen in Feldern; Raster der Karten springt nicht, wenn Knöpfe erscheinen.
- Kein Zwang: jede Karte einzeln übernehm- oder verwerfbar; Rest bleibt als offener Vorschlag erhalten.

## Entscheidungen des Auftraggebers
- **Baugruppen der Zentrale stehen in der Geräteliste** (Entscheidung 20.12.2026), nicht in einem eigenen Reiter. Dafür bekommt die Geräteliste die optionalen Felder **Zentrale-Nr.**, **Steckplatz**, **Seriennummer**, **Produktionsdatum**, **SW-Version**, **Art.-Nr.**; Kategorie `zentrale` mit Unterart `Baugruppe` (CPU, Ring-/Stichleitung, Netzwerk, Bedienteil, Steuerbaugruppe, Netzgerät der Zentrale).
- *Eigene Festlegung (Claude), bitte prüfen:* Das Netzgerät der Zentrale steht als Baugruppe in der Geräteliste **und** als Netzteil unter „Netzteile und Akkus“ (dort mit Akkus; Netzteilrechnung braucht es dort). Verknüpft über die Seriennummer bzw. Id, damit es nicht doppelt gezählt wird.

## Ansätze (betrachtet)
| Ansatz | Vorteil | Nachteil |
|---|---|---|
| **A – Unterreiter „Import & Zentrale“ mit Bereichskarten (gewählt)** | Ergebnis bleibt sichtbar, je Bereich prüf- und übernehmbar; nutzt vorhandene Vorschlagskarte, Gegenüberstellung, Typauswahl | Größter Umbau der Oberfläche |
| B – Import-Assistent als Popup in Schritten | Schneller gebaut | Ergebnis verschwindet nach dem Schließen; Zentralenkomponenten später nicht am selben Ort |
| C – Nur Leser erweitern, Import bleibt bei Meldegruppen | Minimal | Erfüllt den Wunsch nach einem allgemeinen Reiter nicht |

## Oberfläche (Skizze)
```
Anlage › [Import & Zentrale] Meldegruppen und Melder · Ringe · Netzteile · Steuergruppen · Geräte · …
┌ Dateien ─────────────────────────────────────────────────────────┐
│ [Dateien wählen] Anlagenreport.pdf ✓  Melderservice.csv ✓  [? Anleitung] │
└──────────────────────────────────────────────────────────────────┘
┌ Meldegruppen/Melder ┐ ┌ Ringe ┐ ┌ Steuergruppen ┐   (Karten im festen Raster,
│ 51 neu · 2 entfällt │ │ 6     │ │ 14 Vorschlag  │    Handy: untereinander)
│ [Ansehen][Übernehmen]│ │ …     │ │ …             │
┌ Zentrale & Baugruppen ────────────────────────────────────────────┐
│ Zentrale 1 · IQ8Control-M ✓                    [Anpassen]          │
│  Steckpl. │ Baugruppe              │ Art.-Nr.   │ Katalog │        │
│  Basis    │ essernet-Modul 62,5 kBd│ 784841.10  │ ✓       │ [✎]    │
│  EK2/1    │ esserbus-PLus-Modul    │ 787531     │ ✓       │ [✎]    │
│  [＋ aus Katalog] [＋ Neu]                    [Alle übernehmen]  │
┌ Netzteile & Akkus ───────────────────────────────────────────────┐
│ ⚠ 3 Koppler brauchen Fremdversorgung – kein Netzteil erkannt [＋ Netzteil aus Katalog] │
```
Knöpfe stehen in fester Position je Karte; „Übernehmen“ wird nach der Übernahme zu „✓ übernommen“ (kein Verschieben).

## Datenhaltung
- Ergebnis des Imports als offener Vorschlag am Vorgang: Feld `iv` (Importvorschlag) der Prüfung, je Bereich ein Feld (`iv_mg`, `iv_ringe`, `iv_geraete`, `iv_netz` …), damit zwei Geräte nicht gegenseitig überschreiben (Abgleich je Feld). Bestehendes `sgv` bleibt für Steuergruppen.
- Übernommene Einträge gehen wie bisher in `el_geraeteliste_<id>`, `el_netz_<id>`, `eg_<mg>` usw. und beim Abschluss in die Anlage.
- Dateien selbst werden nicht gespeichert (wie heute).

## Dem Umsetzer überlassen
- Name und Aufteilung der neuen reinen Module (z. B. `web/js/zentrale.js` für Katalogzuordnung, `web/js/esserbericht.js` für den Anlagenreport).
- Genaue Regeln „? unsicher“ (Ähnlichkeit) – solange eindeutige Treffer nur über Art.-Nr. oder exakten Typ entstehen.
- Reihenfolge der Leser-Erweiterungen.

## Tests
- Reine Module mit `tests/<modul>_test.mjs`; erfundene Beispieldateien unter `tests/beispieldaten/` (Aufbau wie die echten Dateien, keine Kundendaten).
- Browsertest für den neuen Unterreiter (Datei → Karten → Übernehmen → Entwurf), Handy-Raster.
