# Rechercheauftrag 18.12.2026: VdS-Nummern der übrigen Hersteller und Kategorie „Melder“ (F5/F6, zweiter Lauf)

Folgeauftrag zu `docs/recherche/2026-12-16-auftrag-vds-schraner.md`. Der erste Lauf hat die Schraner-Peripherie erfasst. Sein Ergebnis (53 Typen sowie Nebenfunde zu Esser, Notifier, Schrack und Kruse) ist mit dem Pull Request „Gerätekatalog: Schraner und Nebenfunde“ in `web/geraetetypen.json` eingepflegt. Dieser Lauf erledigt den Rest. Er kann von einer eigenen Claude-Sitzung oder einer Person unabhängig vom Programm bearbeitet werden. Ergebnis ist **eine Datei**; die Recherche ändert keinen Programmcode.

## Ausgangslage (Stand `main`, 18.12.2026)

- `web/geraetetypen.json`: 533 Typen, davon **102 ohne `vds`** (ohne Schraner). Nach Marke: Hekatron 33, Notifier 23, Esser 20, Hertek 20, SeTec 3, re'graph 2, KRUSE 1. Nach Kategorie: Feuerwehrperipherie 54, Signalgeber 16, Netzteil 10, Modul 10, Sonderbrandmelder 6, Melder 4, Zentrale 2.
- 39 Einträge tragen `unsicher: true` (Wert nur aus einer Recherche oder Herstellerangabe ohne Beleg im VdS-Verzeichnis).
- Kategorie `melder` gibt es bisher nur mit 4 Hekatron-Typen aus den Beispielexporten (`MTD-533X-05`, `MCP-535X`, `ASD-535-1/3`, `ASD-535-2/4`, VdS-Nr. leer).
- **Die Datei `web/geraetetypen.json` liegt im Repository vor.** Bitte zuerst lesen und je Eintrag über `marke` + `typ` abgleichen (`aktion` = `aendern` / `neu` / `unveraendert`).

## Aufgaben

1. **Typen ohne VdS-Nummer** (102, s. o.): VdS-Nummer belegen oder „nicht gefunden“ melden. Für die vier Vertriebsmarken die Kataloge in „Fachwissen“ nutzen: Esser 2023, Hekatron 2024, Hertek 2024, Notifier 2025 (PDF, mit Seitenangabe im `beleg`).
2. **Kategorie `melder`:** automatische Melder, Handfeuermelder und Melder mit Sockelsirene der vier Kataloge, je mit Typ, Bezeichnung, Artikelnummer, VdS-Nummer. Typen aus den Exporten haben Vorrang: Hekatron `MTD-533X-05`, `MCP-535X`, `ASD-535-1/3`, `ASD-535-2/4`, BX-Module; Esser IQ8Quad-Reihe; Notifier/Hertek nach Katalog.
3. **Einträge mit `unsicher: true` erneut prüfen**, vor allem diese offenen Punkte aus dem ersten Lauf:
   - Schraner **FSD-S3-Familie, G 102041**: Zertifikatsseite im VdS-Verzeichnis suchen. Gilt sie für alle sechs Varianten (plus5, DFplus5, SIplus5, SI-MF 2m, FHplus5, FSplus5)?
   - Schraner **SDS-ES3, G 104079**: Ist die Nummer im VdS-Verzeichnis die Säule SDS-ES3?
   - Schraner **FSE-PZ-AP**: Deckt G 103055 die Aufputz-Variante ab?
   - Schraner **FBF 260, G 203012**: Gültig nach DIN 14661:2023-02 oder neu zertifiziert? Welcher Shop-Typ ist es (FBF-S, FBF-D)?
   - Schraner **FSD-AD, G 103057**: Prüfgrundlage VdS 2105:2013-10, noch gültig?
   - Schraner **FAT5, SM3**: Sind das Schraner-Geräte, gibt es eine Anerkennung?
   - **Esser „FAT (DIN 14662)“, G 205076**: Typbezeichnung und Artikelnummer bei Esser. Honeywell nennt nur die Nummer; im Katalog steht G 205076 bei IFAM FAT 3000 und Hertek FAT3000.
   - **KRUSE „Einsatzschlüsseldepot“, G 126007**: Typbezeichnung und Artikelnummer (Quelle bisher nur VdS-Pressemitteilung 19/2026).
4. **Schraner-Shop, nicht eingesehene Kategorien:** Wandkonsolen, „mit Gebäudekommunikation“, Laufkartendepot, Feuerwehrleiter, Bodenheber, Orientierung, Hilfsmittel, RSM, Ersatzteile, Zubehör Seite 2–5. Nur Geräte mit eigener Anerkennung oder Bedeutung für das Blockschaltbild (Heizung, Überwachungsmodul, Laufkartendepot).
5. **Abgekündigte Typen:** Den Vermerk „abgekündigt“ nur setzen, wenn ein Beleg vorliegt (Herstellerseite). Er steht im Katalog bisher in `bez`, z. B. „(abgekündigt laut Honeywell)“; im Ergebnis bitte `abgekuendigt: true` mit `beleg`.

## Quellen und Regeln

Unverändert aus dem ersten Auftrag:
- **Beleg für eine VdS-Nummer** ist das VdS-Verzeichnis oder eine Herstellerunterlage. Shops, Händler, Foren und KI-Zusammenfassungen gelten nur als Suchhinweis.
- **Keine VdS-Nummer erfinden.**
- **Marken:** Hekatron, Securiton und Schrack laufen unter Hekatron (Schrack ggf. als `oem`). Bei OEM-Ware steht `marke` für den Vertrieb, `oem`/`oemTyp` für den Hersteller.

Festlegung des Auftraggebers vom 18.12.2026 für das Einpflegen:
- **Belegt:** VdS-Nummer eintragen.
- **Nur Herstellerangabe:** VdS-Nummer eintragen, zusätzlich `unsicher: true`.
- **Nicht gefunden:** VdS-Nummer bleibt leer.

## Ergebnisformat

Wie im ersten Auftrag: `docs/recherche/2026-12-xx-vds-rest-ergebnis.json`, eine Liste mit Einträgen. Felder je Eintrag:
- `aktion`, `kat`, `unterart` (bei Feuerwehrperipherie), `marke`, `typ`, `bez`, `artnr`, `oem`, `oemTyp`;
- `vds`, `status` (`belegt` / `zu prüfen` / `nicht gefunden`), `beleg`, `hinweis`;
- `abgekuendigt` nur mit Beleg.

Dazu eine kurze Zusammenfassung `…-ergebnis.md` mit Zahlen, Widersprüchen und Quellen. Keine Preise, keine Lieferzeiten. Das Einpflegen macht danach ein eigener Pull Request.
