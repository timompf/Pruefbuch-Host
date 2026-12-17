# Rechercheauftrag 16.12.2026: Hersteller, VdS-Nummern und Schraner-Peripherie

Gesonderter Auftrag zu Paket F5 und F6 des Lastenhefts vom 16.12.2026. Er kann von einer eigenen Claude-Sitzung (oder einer Person) unabhängig vom übrigen Lastenheft erledigt werden. Ergebnis ist **eine Datei**, die danach in `web/geraetetypen.json` eingepflegt wird. Die Recherche ändert selbst keinen Programmcode.

## Ziel

1. **F6:** Für jeden Gerätetyp in `web/geraetetypen.json` stehen Hersteller (`marke`, bei OEM-Ware zusätzlich `oem`/`oemTyp`) und VdS-Anerkennungsnummer (`vds`) – soweit belegbar.
   - Stand 16.12.2026: 491 Typen, davon 115 ohne `vds` (vor allem Feuerwehrperipherie: Schraner 17, Hekatron 15, Notifier 14, Hertek 10, Esser 9).
   - Vorhandene Einträge mit `unsicher: true` erneut prüfen.
2. **F5:** Die Feuerwehrperipherie von **Schraner** vollständig erfassen: Feuerwehr-Schlüsseldepots (FSD), Freischaltelemente (FSE), Feuerwehr-Anzeigetableaus/-Bedienfelder (FAT/FBF, falls im Programm), Blitzleuchten, Zubehör mit eigener Anerkennung (Depotadapter, Objektschlüsseldepots, Heizungen). Ein Katalog liegt **nicht** vor – nur Online-Quellen.

## Erlaubte Quellen (Reihenfolge)

1. **VdS-Verzeichnis anerkannter Produkte** (vds.de, Suche nach Anerkennungsnummer bzw. Hersteller). Beleg für jede VdS-Nummer.
2. **Herstellerunterlagen:** Datenblätter, Leistungserklärungen (DoP, mit EN-54-Teil und Nummer der notifizierten Stelle), Kataloge auf der Herstellerseite. In „Fachwissen“ beim Auftraggeber liegen Kataloge Esser 2023, Hekatron 2024, Hertek 2024, Notifier 2025.
3. **Nicht** als Beleg: Online-Shops, Foren, Händlerlisten, KI-Zusammenfassungen. Sie dürfen nur als Suchhinweis dienen.

Vorgabe des Auftraggebers: **Keine VdS-Nummer erfinden.** Was nicht belegt ist, bleibt leer und wird „zu prüfen“ markiert.

## Regeln für die Zuordnung

- Hekatron, Securiton und Schrack laufen unter **Hekatron** (`marken` in der Datei).
- Bei Netzteilen gilt die **Vertriebsfirma** als Hersteller.
- Feuerwehrperipherie und Sonderbrandmelder werden oft zugekauft und unter Hekatron, Hertek usw. vertrieben: `marke` = Vertrieb, `oem` = tatsächlicher Hersteller, `oemTyp` = dessen Typbezeichnung – nur wenn belegt.
- Eine VdS-Nummer gehört zu einem Typ, nicht zu einer Produktfamilie. Gilt eine Anerkennung für mehrere Varianten, wird das in `beleg` vermerkt.
- Abgekündigte Typen bleiben in der Liste (sie hängen noch in Anlagen), bekommen aber `abgekuendigt: true`, wenn belegt.

## Ergebnisformat

Datei `docs/recherche/2026-12-xx-vds-schraner-ergebnis.json`, eine Liste. Je Eintrag:

```json
{
  "aktion": "aendern | neu | unveraendert",
  "kat": "fwp", "marke": "Schraner", "typ": "…", "bez": "…", "artnr": "…",
  "oem": "", "oemTyp": "",
  "vds": "G 123456",
  "status": "belegt | zu prüfen | nicht gefunden",
  "beleg": "Quelle mit Adresse und Abrufdatum bzw. Katalog mit Seite",
  "hinweis": "frei, z. B. Widerspruch zwischen Datenblatt und VdS-Verzeichnis"
}
```

- `aendern`/`unveraendert` verweisen auf einen vorhandenen Eintrag über `marke` + `typ` (genau wie in `geraetetypen.json`).
- Zusätzlich eine kurze Zusammenfassung `…-ergebnis.md`: Anzahl belegt, zu prüfen, nicht gefunden; Widersprüche; Quellen.

## Abgrenzung

- Keine Preise, keine Lieferzeiten.
- **Automatische Melder** stehen bisher nicht in `geraetetypen.json`. Das gegliederte Geräteverzeichnis (Lastenheft 16.12., Schritt 1) braucht für sie ebenfalls Hersteller, Typ und VdS-Nummer. Deshalb gehören die Melder der vier Herstellerkataloge (automatische Melder, Handfeuermelder, Melder mit Sockelsirene) als neue Kategorie `"kat": "melder"` mit zur Recherche. Typen, die in den Exporten vorkommen (z. B. `MTD-533X-05`, `MCP-535X`, `ASD-535-1/3`), haben Vorrang.
- Einpflegen in `web/geraetetypen.json` macht ein eigener Pull Request nach Durchsicht durch den Auftraggeber.
