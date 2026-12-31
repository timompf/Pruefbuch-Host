# Löschen nachrüsten – Plan (31.12.2026)

Entwurf: `docs/superpowers/specs/2026-12-31-loeschen-nachruesten-design.md`. Je Aufgabe: Test zuerst (rot), dann umsetzen (grün), dann festhalten.

- [ ] **1. Server** (`server.py`, `lib/archivdienst.py`; `tests/server_test_loeschen_plan.py`): `mitgehen(d, art, x, wer)`, `mitkommen(d, art, rid)`, `plan_der_seite(d, fid)`, `verweis_nachfuehren(d, r, weg)`; `foto_frei` → `datei_frei`; Sperre nach dem Abschluss auch für Lieferscheine; Archiv nimmt Mitgelöschtes mit.
- [ ] **2. Regeln der Oberfläche** (`web/js/fach.js`): `planDerSeite(f)`, `dateiFrei(f)`; gleiche Antworten wie der Server.
- [ ] **3. Oberfläche** (`planeditor.js`, `anlage.js`, `auftragsbuch.js`, `einstellungen.js`, `vorgaben.js`; `tests/browser_loeschen_plan.py`).
- [ ] **4. Lösch-Schaltflächen** (`web/js/loeschknopf.js`, `web/app.css`, alle Fundstellen; `tests/loeschknopf_test.mjs` prüft jede Schaltfläche im Programm).
- [ ] **5. Prüfung der Oberfläche** (Design-Critique, Design-Review, Accessibility-Review), Befunde beheben.
- [ ] **6. Unterlagen** (`AENDERUNGEN.md`, `docs/VORGABEN.md`, `docs/TODO.md`, Hilfe im Wiki), alle Tests, Pull Request.

Besonders prüfen: Seiten, die ein Planstand nutzt; Plan auf einem Gerät ohne Verbindung gelöscht; Wiederherstellen aus Papierkorb und Archiv; Foto, das unter Dokumentation statt am Mangel gelöscht wird; zwei eigene Vorlagen übereinander.
