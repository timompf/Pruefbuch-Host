# Plan: Archiv und endgültiges Löschen

**Entwurf:** `docs/superpowers/specs/2026-12-30-archiv-endgueltig-loeschen-design.md`. Umsetzung in einem Zug, testgetrieben.

**Vorgaben:** keine neuen Abhängigkeiten; nur am Server (`cfg["geraet"]` falsch); Schreiben unter `schreib_sperre`; Ausgaben über `esc()`; Tippflächen am Handy 44 px.

- [x] **1 Regeln** – `lib/archiv.py` (rein): `klasse(art, x)`, `vorgang_tag(x, geloescht)`, `frist(klasse, vorgaben, mindest)`, `bis(klasse, vorgang, geloescht, frist)`, `verweise(art, d, anlage)`, `faellige(zeilen, gehalten, heute)`. Test `tests/archiv_test.py`.
- [x] **2 Server** – `lib/archivdienst.py`: Tabellen `archiv`, `loeschlauf`, `endgueltig`; `umziehen()`, `zurueck()`, `bestaetigen()`, `zuruecknehmen()`, `ausfuehren()`, `nachloeschen()`; Schnittstelle `/api/archiv/…` (Administrator). `server.py`: Sperre für leere Kennungen in `zusammenfuehren`, nächtlicher Lauf, Papierkorb für alle Arten. Test `tests/server_test_archiv.py`.
- [x] **3 Export** – `lib/archivexport.py` (Übersicht, CSV, JSON, ZIP), `lib/zipkennwort.py` (AES-256). Test in `tests/archiv_test.py`.
- [x] **4 Oberfläche** – `web/js/archivui.js`, `speicherui.js`, `einstellungen.js`, `meinbereich.js`, `app.css`, `sw.js`, Wiki `bedienung-archiv`. Test `tests/browser_archiv.py`.
- [x] **5 Abschluss** – `AENDERUNGEN.md`, `docs/TODO.md`, `bash tests/alle.sh --browser`, Pull Request.

**Eingaben, die leicht übersehen werden (je ein Test):** Gerät sendet nach dem Archivieren noch eine Änderung oder Löschung; Datei wird mit derselben Kennung erneut hochgeladen; Uhr bzw. Neustart am Tag der Bestätigung; Frist nach der Bestätigung verlängert; Sicherung mit bereits Gelöschtem zurückgespielt.
