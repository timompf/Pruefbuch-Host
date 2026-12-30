# Ansichten der Inbetriebnahme angleichen – Plan

> Umsetzung im selben Lauf (superpowers:executing-plans). Entwurf: `docs/superpowers/specs/2026-12-30-ibn-ansichten-angleichen-design.md`.

**Ziel:** Jeder Weg in eine Inbetriebnahme zeigt Auftragsleiste und Kopf des Schritts.
**Technik:** `rahmenFuer()` bildet jede Herkunft auf `auftragSeite()` ab; `phaseZeichnen()` nimmt den Editor als `eigen` auf.

- [ ] **1. Herkunft → Ort** (`web/js/rahmen.js`, `tests/rahmen_test.mjs`): `herkunft()` liefert zusätzlich `abschnitt`. Neu, rein: `vorgangsOrt(h, vorgang, abschnittVon)` → `{ auftrag, reiter: 'phase-<id>', abschnitt }`; `auftrag` ist `-`, wenn der Vorgang keinen (geladenen) Auftrag hat. Test zuerst.
- [ ] **2. Offene Punkte in der Leiste** (`web/js/auftragsnav.js`, `tests/auftragsnav_test.mjs`): `gruppen({ offenVon })` mit `offenVon(vorgangId, abschnitt)` → Zahl oder `null`; `html()` gibt `<span class="stand">` aus. Test zuerst.
- [ ] **3. Rahmen** (`web/js/app.js`, `web/js/auftrag.js`): `rahmenFuer()` über `vorgangsOrt`; `phaseZeichnen(…, eigen)`; `ohneAuftrag()` mit Leiste, Kopf und `eigen`. Browsertest `tests/browser_ibn_ansichten.py` zuerst.
- [ ] **4. Zahlen in Inbetriebnahme und beim Ausfüllen** (`web/js/ibn.js`): `offenImAbschnitt(p, a, abschnitt)`; `sanft()` führt die Leiste nach.
- [ ] **5. Alte Vorgangsseite entfernen** (`web/js/ibn.js`, `web/js/pruefung.js`, `web/app.css`), betroffene Tests anpassen.
- [ ] **6. Prüfung der Oberfläche** (Gestaltung, Bedienung, Barrierefreiheit; PC, Handy, dunkel, 130 % Schrift), Befunde beheben oder in `docs/befunde/` festhalten.
- [ ] **7.** `AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser`; Pull Request.
