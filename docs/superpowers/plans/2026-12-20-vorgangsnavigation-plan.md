# Plan: Navigationsleiste links im Auftrag (Entwurf 2026-12-20-vorgangsnavigation-design.md)

1. `tests/auftragsnav_test.mjs` (rot): Gruppen aus Kette, einzel-Fall, Mehr-Abschnitte als „neben“, Reihenfolge, Klappzustand, Kopfzeile.
2. `web/js/auftragsnav.js` (grün).
3. `auftrag.js`: Leiste links statt Ablaufleiste/Unterreiter/Abschnittsleiste; `ablaufleiste.js`: Klappen, Schublade, Rollposition; CSS.
4. `wischen.js`, `tasten.js`, `leiste.js`: Leiste als Reihenfolge; Sonderfall `ph-abschnitte` in `leiste.js` entfernen.
5. Browsertests anpassen (Ablaufleiste waagerecht → Leiste links) und neuer Test `tests/browser_auftragsnav.py` (PC, Handy-Schublade, Klappen gemerkt).
6. `VORGABEN.md`, `AENDERUNGEN.md`, `docs/TODO.md`; `bash tests/alle.sh --browser`; Pull Request.
