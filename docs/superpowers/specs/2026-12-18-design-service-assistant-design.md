# Design „Service Assistant“ als Darstellungsoption – Entwurf (kurz)

Auftraggeber: Timon · Auftrag vom 18.12.2026 · Grundlage: `main` = Release 1.16.0

**Stand: zur Freigabe. Die Vorschau entstand mit einer nur lokal eingesetzten Stilvorlage; im Repository ist nichts geändert.**

## Zweck

Das Prüfbuch soll sich wahlweise so ansehen lassen wie der Service Assistant. Gemeint ist die **Optik** (Farben, Formen, Knöpfe), nicht der Aufbau der Seiten.

## Was es schon gibt

Einstellungen › Darstellung (je Gerät, `kern.js` `designAnwenden`, `web/app.css` ab Zeile 195): Farbmodus (automatisch/hell/dunkel), Design (Standard Mattrot, Marine, Mattgrün, Apricot), Form (wie das Design/rund/eckig). Die Designs ändern bisher nur die Akzentfarbe.

## Entwurf

Ein fünfter Eintrag unter **Design: „Service Assistant“**. Er setzt:

| Merkmal | Standard heute | „Service Assistant“ (Werte aus dessen Stilvorlage) |
|---|---|---|
| Hintergrund / Flächen | Hellgrau `#f6f6f4` / Weiß | warmes Papier `#f3f1ee` / `#fdfcfa` |
| Text / Nebentext / Linien | `#1c1b1a` / `#62605c` / `#dcdad5` | `#272b31` / `#666c74` / `#dbd6cf` |
| Hauptknopf | Akzentfarbe (Rot), weiße Schrift | **dunkel** `#272b31`, helle Schrift |
| Nebenknopf | weiße Fläche, graue Linie | durchsichtig, Linie `#8b9098` |
| Akzent | Rot `#b3261e` als Fläche | gedecktes Rot `#a5524b` nur als Linie und Marke |
| Ecken, Schatten | 8 px, leichter Schatten | **eckig**, kein Schatten |
| Kopfzeile | graue Linie, aktiver Reiter rot hinterlegt | rote Linie unter der Kopfzeile, aktiver Reiter unterstrichen |
| Seitenmenü | aktiver Eintrag rot hinterlegt | aktiver Eintrag mit rotem Balken links |
| Eingabefelder | weiß | Papierton mit dunklerer Linie |
| Dunkel | eigene dunkle Palette | dunkle Palette des Service Assistant (`#1a1c1f`, `#222529`, `#e4e2de`, Akzent `#dc9d96`) |

- Wirkt mit jedem Farbmodus. „Form: wie das Design“ heißt hier eckig; eine ausdrücklich gewählte Form (rund) hat Vorrang.
- Gilt wie die anderen Designs je Gerät; Standard bleibt Mattrot.
- Zustandsfarben (grün, gelb, rot der Marken und Quartalsfelder) bleiben, damit „offen“, „geplant“, „Mangel“ in jedem Design gleich aussehen.

## Nicht enthalten

- Aufbau des Service Assistant (Seitenleiste als Hauptnavigation, Prüfungsleiste) – das regeln die Entwürfe zur Kette und Teil D.
- Der Name in der Kopfzeile bleibt.

## Wege

| Weg | Urteil |
|---|---|
| **Neues Design in der vorhandenen Auswahl** (Farb- und Formwerte als Block in `app.css`, ein Eintrag in der Liste) | **Gewählt**: nutzt, was da ist; kein neuer Schalter. |
| Eigener Schalter „Optik: Prüfbuch / Service Assistant“ neben Design und Form | Verworfen: zwei Schalter, die sich überschneiden. |
| Service-Assistant-Optik als neuer Standard | Verworfen: gewünscht ist eine zusätzliche Option. |

## Umsetzung (klein, ein Pull Request `feature/design-service-assistant`)

- `web/app.css`: Block `:root[data-farbe=assistant]` (hell, dunkel automatisch, dunkel fest) mit den Werten oben.
- `web/js/einstellungen.js`: Eintrag „Service Assistant“ in der Auswahl „Design“.
- Test zuerst: Browsertest wählt das Design und prüft Hintergrund, Farbe des Hauptknopfs und Eckenradius in hell und dunkel; Layoutprüfung (`tests/layout_rundgang.py --schnell`) läuft mit dem Design ohne neue Befunde.
- Kontrast: Text auf Fläche, Knopfschrift auf dunklem Knopf und Akzentlinie mindestens 4,5 : 1 (im Test gemessen).
