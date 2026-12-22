# Plan: Ansicht „Nebeneinander“ und Darstellung „Wie die App“ (22.12.2026)

Entwurf: `docs/superpowers/specs/2026-12-22-nebeneinander-app-darstellung-design.md`. Aufbauend auf Pull Request 115 (Einstellungen neu gegliedert, Darstellung je Konto oder Gerät).

1. **Regeln** – `web/js/nebeneinander.js`, Test `tests/nebeneinander_test.mjs` (zuerst rot).
2. **Zweiter Bereich** – `rahmen()` in `web/js/app.js` bekommt `<aside id="nb-liste">`; `zeichnen()` entscheidet über `NB.art(...)`, zeichnet die Liste dorthin und die Seite nach `#haupt`; Listen-Aktionen (`ueNeu`, `auNeu` …) zeichnen an den Ort der Liste.
3. **Kompakte Einträge** – Übersicht und Aufträge zeichnen in der Listenspalte eine kompakte Liste (`ul.nb-eintraege`) aus denselben gefilterten Daten; Quartalsfelder über das unveränderte `qFeld`.
4. **Reiterzeile** – nur CSS unter `body.nb-an` für `.seitenmenue` (Anlage) und `.auftragsnav` (Auftrag).
5. **„Seite allein öffnen“** – Knopf in der Pfadzeile, Merker bis zur Rückkehr zur Liste.
6. **Darstellung** – Schlüssel `aufbau` in der Darstellung (`web/js/kern.js`), Feld in `web/js/einstellungen.js`, Symbole im Hauptmenü (`app.js`), Abschnitt `:root[data-aufbau=app]` in `web/app.css`.
7. **Browsertest** `tests/browser_nebeneinander.py`, danach `bash tests/alle.sh --browser`.
8. **Unterlagen** – `docs/VORGABEN.md`, `AENDERUNGEN.md`, `docs/TODO.md`, Hilfe im Wiki.
