# Anhänge im Auftrag – Umsetzungsplan

> **Für ausführende Sitzungen:** Skill `superpowers:executing-plans`, Aufgabe für Aufgabe, Haken setzen.

**Ziel:** Ein Punkt „Anhänge“ im Auftrag nimmt alle Dateien auf; Anlage, Schritt, Art und „Auswerten“ werden gleich beim Hochladen entschieden.

**Aufbau:** Reine Regeln in `web/js/anhaenge.js` (ohne Imports), Seite und Dialog in `web/js/anhaengeui.js`, Auswerten in `web/js/anhangauswertung.js`, das die vorhandenen Vorschauen mit der abgelegten Datei öffnet. Server und Geräteabgleich lernen das Umhängen einer Datei.

**Technik:** Vanilla-ES-Module, `server.py`, SQLite. Keine neuen Abhängigkeiten.

**Entwurf:** `docs/superpowers/specs/2026-12-30-anhaenge-auftrag-design.md` (freigegeben 30.12.2026)

## Für alle Aufgaben
- Deutsch; Ausgaben über `esc()`; kein neues Datenbankschema; Versionsnummer bleibt.
- Datei wird immer zuerst abgelegt, erst danach ausgewertet. Übernommen wird nur in den vorhandenen Vorschauen.
- Bezug `vorgang:<id>`, ohne Schritt `auftrag:<id>`; `anlage` immer gesetzt, bei „ganzer Auftrag“ die erste Anlage und `meta.ganzerAuftrag`.
- Testdaten erfunden oder aus `tests/beispieldaten/`.

## Worauf die Prüfung achtet
1. Datei hängt noch in der Warteschlange und wird schon ausgewertet oder umgeordnet: Angaben dürfen nicht verloren gehen (Aufgabe 2).
2. Dateityp, den der Server ablehnt (z. B. `.heic`, ohne Endung): im Dialog sagen, nicht erst nach dem Hochladen (Aufgaben 1, 3).
3. Umhängen auf eine nicht freigegebene Anlage oder in „allgemein“: 403/400 (Aufgabe 2).
4. Seitenwechsel während des Ladens: Antwort landet nicht im falschen Auftrag (Aufgabe 3).
5. Vorgang schon abgeschlossen: keine Übernahme in dessen Entwurf (Aufgaben 1, 4).

### Aufgabe 1: Regeln (`web/js/anhaenge.js`, `tests/anhaenge_test.mjs`)
**Liefert:** `ARTEN`, `ENDUNGEN`, `endung(name)`, `artVorschlag(name, mime) → kat|''`, `auswertbar(kat, name, {melder, linien, ganzerAuftrag}) → {ja, text, grund}`, `bezugVon(auftrag, schritt)`, `schrittVon(bezug)`, `annehmbar(name)`, `gruppen(L) → [{k, name, L}]`, `stand(f) → 'fertig'|'offen'|''`, `entwurfVorgang(phasen, anlage, schritt) → id`, `ziel(meta.ziel, auftrag) → {hash, reiter, text}|null`, `laufPlan(L)` (Zentralendateien derselben Anlage zusammen).
- [x] Test schreiben (Vorschläge, Gründe, `.heic`, PDF ohne Hinweis = `''`, abgeschlossener Vorgang zählt nicht, Endungen gleich `server.py`), rot sehen
- [x] Umsetzen, grün, Commit

### Aufgabe 2: Server und Abgleich (`server.py`, `lib/kopplung.py`, `lib/partner.py`, `web/js/speicher.js`, `tests/server_test_anhaenge.py`)
**Liefert:** `GET dateien?bezuege=a,b` (eine Abfrage, höchstens 300), neue Kategorien, Endung `json`, `PUT dateien/<id>` mit `anlage`, `bezug`, `ausgewertet`, `ziel`, `ganzerAuftrag`; der Server setzt beim Umhängen `meta.zugeordnet`, damit der vorhandene Fingerabdruck die Änderung sieht. `speicher.js`: `dateienZu(bezuege)`, `dateiAngaben(id, x)` (Warteschlange oder Server), `warteschlangeWeg(id)`.
- [x] Test: Kategorien, Umhängen, 403 fremde Anlage, 403 Vorgang fremder Anlage, 400 bei `plan:`/leerer Anlage, Sicht in `bezuege`, Gerät ↔ Server beide Richtungen; rot sehen
- [x] Umsetzen, grün, `kopplung_test`, `partner_test`, Commit

### Aufgabe 3: Seite und Dialog (`web/js/anhaengeui.js`, `auftrag.js`, `auftragsnav.js`, `phasen.js`, `phasenteile.js`, `anlage.js`, `app.css`, `tests/browser_anhaenge.py`)
**Liefert:** `anhaengeSeite(c, au, P)`, `anhangDialog(au, P, {schritt, anlage, dateien})`, `navZahl(au, P)`.
- [x] `auftragsnav_test`/`phasen_test` um „Anhänge“ nach „Notizen“ ergänzen, rot, umsetzen
- [x] Browsertest: mehrere Dateien mit Art, Anlage, Schritt; Pflicht „Art“; ein Eintrag mit eigener Zuordnung; Liste und Filter; Schritt › Dokumente öffnet denselben Dialog mit Vorbelegung; Ablehnung `.heic`; Umordnen; ohne Verbindung „wartet auf Upload“; Handybreite
- [x] Umsetzen, grün, Commit

### Aufgabe 4: Auswerten (`web/js/anhangauswertung.js`, `planeditor.js`, `lautsprecherui.js`, `importe.js`, `importzentrale.js`, `dokumenteditor.js`)
**Liefert:** `auswerten(au, P, L, {gehe})`; geöffnet nur über: `planAnlegen({anlage, objekt, name, datei})`, `nummernSuchen(id)`, `einlesen(ref, datei)`, `melderImportDialog(aid, pid, null, dateien) → bool`, `dateienEinlesen(art, id, dateien)`, `bsbAusBuildWatch(a, p, au, datei)`.
- [x] Browsertest: Plan-Bild → erscheint unter „Pläne“; Verzeichnis → Vorschau → Entwurf der laufenden Inbetriebnahme; Abbruch = „nicht ausgewertet“, später nachholbar; BuildWatch → Blockschaltbild; rot
- [x] Umsetzen, grün, vorhandene Tests der berührten Module, Commit

### Aufgabe 5: Hilfe, Doku, Prüfung
- [x] Wiki „bedienung-anhaenge“, Überblick, `AENDERUNGEN.md`, `docs/TODO.md`, `docs/VORGABEN.md`
- [x] Oberfläche prüfen (Design-Critique, Design-Review, Accessibility-Review), Funde beheben
- [x] `bash tests/alle.sh --browser`, Pull Request
