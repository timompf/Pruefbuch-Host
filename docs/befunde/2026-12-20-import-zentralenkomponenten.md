# Befund: Was die Herstellerdateien über Zentrale, Netzteile, Steuerungen und Geräte verraten

Stand 20.12.2026 · Auftrag Timon: „Prüfe je Hersteller, wie aus den importierten Daten zusätzlich zu Meldegruppen und Meldern Steuerungen, Netzteile und Geräte ausgefüllt werden können; gleiche mit Katalogen bzw. Online-Recherche ab. Import in einen neuen allgemeinen Reiter, dort Zentralenkomponenten aus den Katalogen anlegen, anpassen oder neu erstellen.“

Grundlage: Beispieldateien im Ordner „Fachwissen“ (nicht im Repository), Herstellerkataloge Esser 2023, Hekatron 2024, Hertek 2024, Notifier 2025, `web/geraetetypen.json` (533 Typen), Leser in `lib/importe.py`, `web/js/importe.js`, `web/js/datacenter.js`, `web/js/integralxml.js`.

Zeichen: ✅ wird heute schon übernommen · ➕ steht in der Datei, wird heute nicht genutzt · — steht nicht in der Datei

## Überblick

| Hersteller / Datei | Zentrale | Baugruppen der Zentrale | Netzteil / Akkus | Steuerungen | Eingänge | Signalgeber | FWP (FBF, FAT, ÜE …) |
|---|---|---|---|---|---|---|---|
| **Hekatron** DataCenter „BMZ-Elemente“ | ✅ Teilzentrale (Typ) | ➕ Spalte „BMZ Modul“ (z. B. B8 DXI2) | ✅ Akku („2 x 44Ah“), Netzteil nur als „Akkus der Zentrale“ | ✅ mit Modul/Anschluss | ✅ | ✅ | ✅ Bedienfeld, FBF |
| **Hekatron** Teilnehmerdaten / Subscriberdata (XML) | ➕ MCU/BCU je Zentrale (Loop 0) | ➕ Kurzbezeichnung, Artikel-Nr., Steckplatz, Seriennr., SW-Stand (wird heute übersprungen) | ➕ B8-PSU / B9-PSU je Zentrale | ✅ Ausgänge | ✅ | ✅ (SOL, Sockelsirene) | ➕ B8-BAF (ÜE/FBF-Anschluss), MMI-Bedienteile |
| **Hekatron** Subscriberdata (CSV) | ➕ B8-MCU (Zeile ohne Nummer, TZ/Ring 00000) | ➕ B8-DXI2A, B8-CII, B8-BAF, B3-MMI-FAT | ➕ B8-PSU | ✅ (BX-REL4, BX-OI3, BX-IOM, MTD 533X-S) | ✅ | ✅ | ➕ B3-MMI-FAT = FAT |
| **Hekatron** 100 %-Revision (CSV/XML) | — | — | — | nur Liste der geprüften Elemente | | | |
| **Esser** Anlagenreport (PDF, tools 8000) | ➕ Zentralentyp je Zentrale (IQ8Control-M/-C), Netzwerk | ➕ Basiskarte, Peripheriekarte, Mikromodule (esserbus-PLus-Modul je Primärleitung, essernet-Modul) | — (aber Bedarf ableitbar, s. u.) | ➕ alle Steuergruppen mit Installationsort, Kontaktart und Ansteuerung | ➕ Steuereingänge | ➕ Anzahl, Alarmierungskoppler | ➕ FBF (DIN 14661), ÜE 1/2, Paralleltableau/FAT |
| **Esser** Melderservice (CSV) | — | ➕ Koppler-Typen je Primärleitung | ➕ Bedarf: Koppler mit Fremdversorgung | ➕ 4Gr/2Rel, 12 Relais, FCT LP, TAL | ➕ Koppler-Eingänge | ➕ O2T/So, „Alarm.“ | — |
| **Esser** Meldergruppen (CSV) / Melderdaten (PDF) | — | — | — | — | — | — | ➕ ÜE-Zuordnung je Gruppe |
| **Hertek** Teilnehmer (CSV) | — (Knoten = Zentrale-Nr.) | — | — | — | — | ➕ „Signalgeber“ an derselben Adresse = Sockelsirene | — |
| **Notifier NF** Datenbank (.mdb) | ➕ `tblPanelHeader.Signature` „ID2000VM7.11“ | ➕ Anzahl Ringe (`tblLoopSettings`), Repeater/Tableau (`tblRepeaters`) | — | ✅ (Steuer) | ✅ (ÜBW) | ✅ (AKUSTIK) | ➕ Repeater = Bedien-/Anzeigetableau |
| **Notifier Inspire** Export (.zip) | ➕ `panel_type` „compact“ (= E10) | ➕ MAINCPU, 2 × Ringmodul, SERIAL_COMMS, IO | ✅ Ladeteil, ➕ Akku-Grenzwerte (keine Kapazität) | ✅ | ✅ | ✅ | ✅ FARE/FRE, FAT/FBF, Keysafe |

## Je Hersteller

### Hekatron (auch Securiton, Schrack)
- **Teilnehmerdaten-XML ist die beste Quelle.** Unter `LoopNumber="0"` steht je Zentrale (`SCU`) die komplette Bestückung: `Kurzbezeichnung` (z. B. B9-BCU-X2, B9-PSU, B9-NET-FX4, B9-CII, B8-MMI-CIP-DE-2), Artikelnummer, Steckplatz, Seriennummer, Produktionsdatum, SW-Version. Beispiel 1: 5 Teilzentralen, je B9-PSU und B9-NET-FX4. Beispiel 2: 3 Zentralen B5-MCUA mit B8-PSU, B8-NET2-485, B8-DXI2, B8-SXI8, B8-BAF. `integralxml.js` überspringt Loop 0 heute vollständig.
- **Katalogabgleich (Hekatron 2024, Integral EvoxX):** Generation ergibt den Zentralentyp: B8-MCU → EvoxX M (Netzgerät B8-PSU 7,1 A, Akkus 2 × 12 V/45 Ah), B9-BCU-X2 → EvoxX C (B9-PSU 3,9 A, 2 × 12 V/18 Ah), B9-BCU-X1F → EvoxX CA, B10-CPU → EvoxX B (2 × 12 V/7,2 Ah). Baugruppen mit Artikelnummer: B8-DXI2 20-1000012-01-01, B8-SXI8 20-1000010-01-03, B8-BAF 20-1000011-01-04, B8-NET2-485 20-1000033-01-01, B8-NET2-FX4 20-1000030-01-01, B9-NET-FX4 20-1100030-01-01, B8-OM8, B8-IM8, B8-MMI-CIP 20-1220103-01-02 u. a. **Keine davon steht in `geraetetypen.json`** (dort nur 8 Zentralen, 12 Netzteile, 9 Module).
- Ältere Kennungen (B5-MCUA, B6-BCU-X2A, B6-NET2-485, B3-MMI-FAT) sind Integral IP (Vorgänger) – Online-Recherche nötig (Hersteller-Datenblätter), im Katalog 2024 nur teilweise.
- Netzteil der Zentrale = PSU-Baugruppe; Akkugröße aus dem Katalog vorbelegen (EvoxX C: 2 × 18 Ah), DataCenter liefert die tatsächliche Akkuangabe.
- Externe Netzteile (BE-PSE…) erscheinen nur, wenn sie als Ringteilnehmer (Alarmbox Plus BE-PSE0x-IOM, über BX-IOM) projektiert sind – sonst nicht in der Datei.

### Esser (tools 8000)
- **Anlagenreport (PDF) ist die beste Quelle und wird heute gar nicht gelesen.** Enthält: Zentralennummer und -typ (IQ8Control-M, IQ8Control-C), Netzwerk (essernet 62,5 kBd), Zentralenausbau (Basiskarte, Peripheriekarte mit FBF und ÜE, Relais K2–K4 mit Steuergruppe, Mikromodule je Primärleitung mit Teilnehmerzahl), Busteilnehmer je Analoglinie mit KA, Typ, Seriennummer, Gruppe/Melder, alle Steuergruppen mit Installationsort („esserbus-Modul 133 – 4Gr/2Rel 99/3“), Kontaktart und Ansteuerung, Koppler mit Relais K1/K2 → Steuergruppe.
- Katalog Esser 2023: Mikromodule esserbus-PLus 787531, Ringmodul 784842, essernet 62,5 kBd 784841.10, 3-Relais-Modul, RS232/TTY-Modul; Koppler 4Gr/2Rel 808613.10, 12 Relais 808610.10, IQ8FCT LP 808621 (230 V), IQ8TAL 804868, Alarmierungskoppler 808623.
- **Netzteilbedarf ableiten:** Alarmierungskoppler 808623 und 4Gr/2Rel 808613.10 brauchen laut Katalog eine externe Spannungsversorgung, FCT LP 230 V. Findet der Import solche Koppler, schlägt das Programm je Ort ein Netzteil (Esser DCU / HLSPS) zur Auswahl vor bzw. weist auf fehlende Netzteile hin.
- Melderservice-CSV: Typkürzel (4Gr/2Rel, 12 Relais, FCT LP, TAL, Alarm., O2T/So) → Module, Steuerungen, Sockelsignalgeber; Spalte „Ltg.“ = Primärleitung (Ring).

### Hertek
- Teilnehmer-CSV liefert nur Melder und „Signalgeber“ (Typcode 12) an derselben Adresse wie ein Melder → Melder mit Sockelsirene (als Signalgeber-Steuerung übernehmbar). Knoten = Zentrale, Loop = Ring.
- Zentrale, Netzteile, Module: nicht enthalten. Hier bleibt das Anlegen aus dem Katalog (Hertek 2024: 6 Zentralen, 10 Netzteile, 12 Module stehen bereits in `geraetetypen.json`).

### Notifier
- NF-Datenbank: Zentrale aus `Signature` (ID2000, SW 7.11), 4 Ringe, 1 Repeater. ID2000 steht nicht im Katalog 2025 (abgekündigt) → Typ aus Online-Recherche ergänzen (Notifier ID2000, Ringmodule, Netzteil 24 V/4 A laut Datenblatt prüfen).
- Inspire-Export: `panel_type compact` + Steckplätze (MAINCPU, Ringmodule, CHARGER, SERIAL_COMMS, IO, FARE_FRE, FAT_FBF). Katalog 2025: INSPIRE E10 (HOP-131-206, 6 Steckplätze), E15 (HOP-134-412, 12 Steckplätze). FWP und Ladeteil werden schon vorgeschlagen; Zentrale und Ringmodule fehlen. Akkukapazität steht nicht drin (nur Spannungsgrenzen).

## Lücken im Programm
1. `geraetetypen.json` kennt keine **Baugruppen der Zentrale** (CPU, Ring-/Stichleitungsmodul, Netzwerk, Bedienteil, Netzgerät der Zentrale). Neue Unterart oder Kategorie nötig, mit Artikelnummern aus den Katalogen.
2. Leser übergehen die Zentralen-Hardware (Integral-XML Loop 0, Subscriberdata-CSV Zeilen „01/00000“, DataCenter „BMZ Modul“, NF `Signature`, Inspire `panel_type`).
3. Esser-Anlagenreport fehlt als Quelle.
4. Der Import hängt am Reiter „Meldegruppen und Melder“; Geräte und Steuergruppen erscheinen nur als Vorschlagskarte an anderer Stelle.
5. Netzteilbedarf (Koppler mit Fremdversorgung) wird nicht erkannt.
