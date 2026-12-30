# Wartung und übrige Vorgänge angleichen – Plan

> Ausführung: superpowers:executing-plans, je Schritt Test zuerst.

**Ziel:** Jeder Vorgang hat eine Leiste, die Wahl der Abschnitte oben und dieselbe Reihenfolge.
**Entwurf:** `docs/superpowers/specs/2026-12-30-wartung-ansichten-design.md`

- [x] **1. Baustein** `abschnittWahl({ M, ix, basis, id, aktion, label, stand, wort })`, `wahlNachfuehren(w, offenVon, stand, wort)`, `leisteNachfuehren(nav, offenVon)` in `auftragsnav.js`. Test: `auftragsnav_test.mjs`. `ibn.js` stellt darauf um, Ausgabe unverändert.
- [x] **2. Wartung** `pruefung.js`: `zaehlung(p, a, k) → { alle, offen } | null`, `offenImAbschnitt(p, a, k)`, Wahl statt `.seitenmenue`, `setze()` führt die Zahlen nach. Test: `browser_wartung_ansichten.py`.
- [x] **3. Leiste** `auftrag.js`: `offenVon` für Prüfungen und Aufschaltung. Test: ebenda.
- [x] **4. Reihenfolge** `phasen.js`: `HAUPT`. Test: `phasen_test.mjs`.
- [x] **5. Handy** `wischen.js`, `tasten.js`: durch die Wahl blättern. Test: `browser_wartung_ansichten.py`.
- [x] **6. Oberfläche prüfen**, Bericht unter `docs/befunde/`, alle Tests, Durchsicht.

**Durchsicht achtet auf:** Lesezugriff, Anlage ohne Melder/Netzteile (SIBE, EMA), Prüfung ohne letztes Quartal (Melder zählen nicht), alte Adressen, große Melderzahl.
