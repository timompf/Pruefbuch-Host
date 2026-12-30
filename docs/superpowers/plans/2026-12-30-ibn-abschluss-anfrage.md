# Plan: Abschluss einer Inbetriebnahme anfragen

Entwurf: `docs/superpowers/specs/2026-12-30-ibn-abschluss-anfrage-design.md`. Baut auf #166 und #170 auf. Jeder Schritt: erst Test, dann Code.

- [ ] **Recht** `abschluss` in `web/js/rollenrechte.js` (`ABSCHLUSS`, `abschlussRecht`) und `server.py` (`ABSCHLUSS`, `abschluss_recht`), Konto vor Rolle – `tests/rollenrechte_test.mjs`
- [ ] **Regeln** `web/js/abschlussanfrage.js` (rein: `offen`, `zurueckgegeben`, `empfaenger`, `fuerMich`, `anfrage`, `antwort`) – `tests/abschlussanfrage_test.mjs`
- [ ] **Server** `abschlussanfrage_regeln()` vor den Revisionsregeln in `zusammenfuehren()` – `tests/server_test_abschlussanfrage.py`
- [ ] **Stand** „Abschluss angefragt“ in `kette.js`, `auftragsnav.js`, `auftrag.js`, `startknopf.js` – `tests/kette_test.mjs`
- [ ] **Oberfläche** `web/js/abschlussanfrageui.js`, Bericht und Abschluss in `ibn.js`, Karten in `meinbereich.js`, Recht in `einstellungen.js`
- [ ] **Browsertest** `tests/browser_abschlussanfrage.py` (PC und Handy), Hilfe in `web/wiki.json`, `AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`
