# Zoom-Ansichten – Umsetzungsplan

**Ziel:** Alle Pläne, Dokumente und Fotos lassen sich am PC und in der App gleich zoomen und bewegen.
**Entwurf:** `docs/superpowers/specs/2026-12-30-zoom-ansichten-design.md`
**Rahmen:** Vanilla-ES-Module, keine Abhängigkeiten, Deutsch, Symbole und Matrix unverändert, Tippflächen 44 px, Testdaten erfunden.

## Worauf achten
- Zweiter Finger setzt auf, während der erste schon rollt.
- Neuzeichnen durch Abgleich während gezoomt ist.
- Fenster gedreht oder Größe geändert, während gezoomt ist.
- Datei ist kein Bild, obwohl der Name es sagt; Datei offline nicht da.
- Gesperrtes Dokument; eingeklappte Vorschau (Breite 0 beim Laden).

## Aufgaben
- [x] **1 Baustein** `web/js/zoomflaeche.js`: `naechste(z, r, min, max)`, `radFaktor(e)`, `leiste(kn)`, `zoomFlaeche(o) → { z, setze, stufe, zeige, neu }`. Test `tests/zoomflaeche_test.mjs`.
- [x] **2 Plan-Fenster** `planpopup.js`: Baustein, Einpassen = ganzer Plan, „Zum Melder“, Marker mäßig mitwachsen.
- [x] **3 Plan-Editor** `planeditor.js`: zwei Finger schieben auch.
- [x] **4 Blockschaltbild** `bsbeditor.js`: Baustein statt Neuzeichnen, auch gesperrt.
- [x] **5 Protokolle, Vorschau** `dokzoom.js` (Beobachter in `app.js`).
- [x] **6 Dateien, Fotos** `dateifenster.js`: `dateiZeigen({ id, name })`; `fotoZeigen`, `dokOeffnen`, `phDateiAuf`, `lsDatei`, `dkPdfAnsehen`, Dateimarker.
- [x] **7 Anleitung, Vorgaben, Änderungen**, `sw.js`-Dateiliste.
- [x] Browsertest `tests/browser_zoom.py` (PC mit Maus, Handy mit echten Berührungen).
- [x] **8 Hinweis beim Laden** `ladehinweis.js` (`hinweis`, `grundAus`, `wartezeit`), `bildladen.js` (`bildLaden(o) → beenden`), `grund` in der 404-Antwort. Tests `tests/ladehinweis_test.mjs`, `tests/kopplung_test.py`, `tests/browser_zoom.py`.
- [x] **9 Prüfung der Oberfläche**, Bericht `docs/befunde/2026-12-30-oberflaeche-zoom.md`.
