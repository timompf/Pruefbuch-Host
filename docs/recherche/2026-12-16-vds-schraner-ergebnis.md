# Ergebnis Rechercheauftrag 16.12.2026: VdS-Nummern und Schraner-Peripherie (Zwischenstand)

Begleitdatei zu `2026-12-16-vds-schraner-ergebnis.json` (53 Einträge, Marke Schraner, `kat: fwp`). Abrufdatum aller Quellen: 16.12.2026.

## Umfang dieses Laufs

Erledigt ist **Paket F5, Teil Schraner** (soweit im Herstellershop erfasst). **Nicht** bearbeitet sind die übrigen 98 Typen ohne `vds` (Hekatron, Notifier, Hertek, Esser u. a.) und die neue Kategorie `melder`. Dafür fehlen `web/geraetetypen.json` und die Herstellerkataloge aus „Fachwissen“, die in dieser Sitzung nicht vorlagen.

## Zahlen

| Status | Anzahl |
|---|---|
| belegt (VdS-Verzeichnis) | 4 |
| zu prüfen (nur Herstellerangabe) | 10 |
| nicht gefunden | 39 |

**Belegt:** FSE-PZ `G 103055`, FSD-AD `G 103057`, SDS-ES2 (Shop-Typ SDS-ES2-FS) `G 102068`, FBF-260 `G 203012`.

## Wichtigste Befunde

1. **G102041 (FSD-S3-Familie) ist nicht belegt.** Schraner nennt die Nummer auf allen FSD-S3-Seiten und in der eigenen Zertifikatsliste (FSD-S3: G102041, SDS-ES2: G102068). Die Zertifikatsseite im VdS-Verzeichnis habe ich nicht gefunden. Händler (Sauter, IGS, NSC, Priosafe) geben nur Schraner-Text weiter und zählen nicht als Beleg. Deshalb steht `vds` bei den sechs FSD-S3-Typen leer, die Nummer steht im `hinweis`. Sobald die Zertifikatsseite gesichtet ist, kann sie eingetragen werden.
2. **G104079** nennt Schraner zusammen mit G102068 für die Hohlsäulen (vermutlich SDS-ES3). Im VdS-Verzeichnis nicht gefunden, nicht eingetragen.
3. **FBF 260 (G 203012):** Das Zertifikat bezieht sich auf DIN 14661:2016-11. Laut VdS 5602 galten Vorversionen von 2016 nur bis 31.01.2024. Gültigkeit bzw. Neuzertifizierung nach DIN 14661:2023-02 prüfen. Eine Zuordnung zu einem Shop-Typ (FBF-S?) ist nicht belegt.
4. **FSD-AD (G 103057)** nennt als Prüfgrundlage VdS 2105:2013-10, das FSE-PZ-Zertifikat dagegen 2023-06. Aktualität der Adapter-Anerkennung prüfen.
5. **Klasse-1-Depots** (FSD-S1 K/PZ/2 PZ, FSD-KL1-Bayern): keine VdS-Nummer in den Produkttexten.
6. **Kombigeräte** (FZS, FEC, FKT, FTB, FGB): keine eigene Anerkennung gefunden. Sie hängt vermutlich von den eingebauten Einzelgeräten ab.
7. **FAT5 und SM3** stehen nur in der Schraner-Leistungserklärung, nicht im Shop. FAT5 ist im Siemens-Dokumentenportal als „VdS Certificate – FAT5“ gelistet. Ob das Schraner-Ware ist, ist nicht belegt (nur Suchhinweis).

## Methodik und Grenzen

- Das VdS-Verzeichnis konnte nur über Websuche und einzelne Zertifikatsseiten abgefragt werden, nicht über die Suchmaske. „Nicht gefunden“ heißt daher: kein Treffer in dieser Recherche, nicht: keine Anerkennung vorhanden.
- `aktion` ist überall vorläufig `neu`, weil der Bestand in `geraetetypen.json` nicht vorlag. Bei vorhandenen Einträgen auf `aendern` bzw. `unveraendert` umstellen. Jeder `hinweis` beginnt deshalb mit „[Bestandsabgleich offen …]“.
- Artikelnummern (`artnr`) sind die Schraner-Shop-Nummern aus den Kategorieseiten. Preise und Lieferzeiten sind bewusst nicht enthalten.
- Nicht erfasst, weil nicht eingesehen: Shop-Kategorien Wandkonsolen, „mit Gebäudekommunikation“, Laufkartendepot, Feuerwehrleiter, Bodenheber, Orientierung, Hilfsmittel, RSM, Ersatzteile, Signalgeber (Fremdmarken wie Sonos/Klaxon gehören nicht zu Schraner) sowie Zubehör Seite 2 bis 5 (80 von 95 Produkten, darunter ggf. Heizungen und Überwachungsmodule).
- Heizungen und Objektschlüsselüberwachung sind bei den FSD-S3-Typen laut Schraner-Produkttext integriert (Flächenheizung 5 W, Überwachung für 2 bis 6 Objektschlüssel). Als eigene Artikel mit eigener Anerkennung habe ich sie in den eingesehenen Kategorien nicht gefunden.
- `abgekuendigt` wurde nirgends gesetzt, da kein Beleg gefunden wurde.

## Nebenfunde für F6 (nicht Schraner, nicht eingepflegt)

Herstellerseiten von Honeywell nennen: Esser FAT nach DIN 14662 `G 205076`; Notifier FAT 4000 redundant `G 213058` (Honeywell führt es als abgekündigt). VdS-Verzeichnis: Schrack Seconet FAT nach DIN 14662:2023-02 `G 211102`. VdS-Pressemitteilung 19/2026: Kruse Einsatzschlüsseldepot mit Einmalcode `G 126007`. Alle vier wurden nur als Hinweis notiert und nicht gegen `geraetetypen.json` geprüft.

## Quellen

- VdS-Verzeichnis: vds.de/en/certificates/certificate/BF94BBA6 (G103055), B903A49F (G103057), 529963A7 (G102068), 9609A49F (G203012), BE4C7C2A (G211102)
- Schraner-Shop und -Seiten: schraner.de/shop/category/… (Schlüsseldepot, Säulen, Freischaltelement, Erstinformation innen/außen, Zubehör), Produktseiten 12056, 10567, 12060, 12127, 10568, 13016, 12952, FTA-BKI-F, Leistungserklärung (schraner.de/documents/content/hHmibhldTBmXBXuo2PR9GAo6c)
- VdS 5602:2023-05 (Änderungen DIN 14661/14662): shop.vds.de/download/vds-5602/…
- Honeywell: buildings.honeywell.com (Fire brigade indication panel / display panel)
