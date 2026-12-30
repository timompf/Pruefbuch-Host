# Update laden: Plan

> **For agentic workers:** superpowers:executing-plans. Schritte mit `- [ ]`.

**Goal:** Laden von Updates auf Geräten zeigt den Fortschritt, setzt nach Abrissen fort und nennt die wahre Ursache.
**Architecture:** `aktualisierung.laden` bekommt Fortsetzen und Fortschritt als Wahl des Aufrufers; `geraetupdate.Lauf` hält den Fortschritt im Speicher; die Oberfläche zeichnet Popup, Karte und Einstellungen aus einem Zustand.
**Tech Stack:** Python-Standardbibliothek, Vanilla-ES-Module.
**Spec:** `docs/superpowers/specs/2026-12-30-update-laden-design.md`

## Global Constraints
- Ohne neue Abhängigkeiten; Ausgaben über `esc()`; keine neue Dateiart in `DATEIEN`.
- `laden()` ohne `weiter=True` verhält sich wie bisher.

## Review Focus
- GitHub beantwortet Range mit 200: von vorn, nicht anhängen.
- Rest gehört zu einer anderen Version: verwerfen.
- App während des Ladens beendet: kein ewiges „wird geladen“.
- Speicher voll: eigene Meldung, kein „GitHub“.
- zweimal „Laden“ schnell hintereinander: ein Abruf.

### Task 1: Netz (`lib/aktualisierung.py`, `tests/aktualisierung_test.py`)
**Produces:** `Unterbrochen(UpdateFehler)`, `netz_text(e) -> str`, `oeffnen(url, ab=0)`, `laden(info, art, ordner, installiert, weiter=False, melden=None)`, `melden(phase, geladen)`
- [ ] Tests: Ursachen; Fortsetzen nach Abriss mit richtigem `ab`; 200 statt 206; Rest bleibt nur mit `weiter`; volle Platte. Erwartet: rot
- [ ] Umsetzen, erwartet: grün

### Task 2: Ablauf auf dem Gerät (`lib/geraetupdate.py`, `server.py`, `tests/geraetupdate_test.py`)
**Produces:** `Lauf.fortschritt` (`None` oder `{phase, geladen, gesamt}`), Antwort von `/api/geraet/update` mit `laeuft`, `geladen`, `groesse`
- [ ] Tests: Fortschritt während des Ladens; zweiter Aufruf ohne weiteren Abruf; Fortsetzen im nächsten Durchlauf auch bei „nur melden“; „lädt“ nach Neustart; „Laden“ ohne erneuten Abruf der Angaben. Erwartet: rot
- [ ] Umsetzen, erwartet: grün

### Task 3: Oberfläche (`web/js/updates.js`, `web/app.css`, `tests/browser_update.py`)
- [ ] Test: Fortschritt in Popup und Einstellungen, kein Knopf „Laden“ währenddessen, danach „Installieren“; Abriss zeigt „Weiterladen“. Erwartet: rot
- [ ] Umsetzen, erwartet: grün; Bilder für 390 und 1300 px, hell und dunkel ansehen

### Task 4: Anleitung, Änderungen, Prüfung
- [ ] Wiki, AENDERUNGEN.md, TODO.md; `bash tests/alle.sh`; Durchsicht der Oberfläche
