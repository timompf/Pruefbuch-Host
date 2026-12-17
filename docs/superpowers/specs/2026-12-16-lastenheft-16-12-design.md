# Lastenheft vom 16.12.2026 – Entwurf

Grundlage: „Aufgabe BMA-Servicebuch (Version 1.16.0)“ des Auftraggebers (Ordner Lastenhefte) mit den Antworten vom 16.12.2026 (zwei Gesprächsrunden). Stand des Codes: `main` 1.14.0, offen PR #38 (`fix/offene-punkte-15-12`, Paket P1 aus `2026-12-15-offene-punkte-lager-design.md`).

Kennzeichnung: **[Auftraggeber]** = so vorgegeben oder bestätigt, **[Claude]** = eigene Festlegung, vom Auftraggeber korrigierbar.

## Zweck

Das Programm soll Errichtung, Inbetriebnahme und Wartung schneller und sauberer dokumentieren. Dieser Auftrag schließt Lücken an fünf Stellen:
- Bedienung: Seiten springen, Bestätigungen per Enter, ganze Zeilen anklickbar.
- Anlagendaten: Ringe auch außerhalb der Inbetriebnahme, frei wählbares Stapeln, vollständige Zentrale.
- Dokumente: Stammdaten im Dokument korrigieren, zweistufige Unterschrift mit Siegel, kein überflüssiges Abschlussprotokoll.
- Steuerungen: Steuermatrix als schneller Ablauf statt Ankreuz-Raster, Meldungen der ÜE als Steuerungen.
- Importe: Hekatron-DataCenter „BMZ-Elemente“ und Integral-Teilnehmerdaten vollständig, Topologie und Artikel bei allen Herstellern.

## Verhältnis zu laufenden Arbeiten

| Lastenheft | Bereits in laufenden Schritten | Hier noch zu tun |
|---|---|---|
| Kein Springen | P1.7 (Prüfer „Zustandswechsel“, Rundgang) – Testwerkzeug | Ursachen zentral beheben (Schritt 1) |
| A2 Netzteil → Modul | P1.6 Verweis nach erneutem Import | Überbrückungszeit, Richtwert |
| A4 Typauswahl | P1.5 D3 (Typen erst nach Hersteller) | Akkus aus Import vorbelegen (Schritt 4) |
| B4/F2 Steuerungen aus Import | **P2** Gegenüberstellung, Vorschlag auch in Anlagentechnik, feste Ids (P1.6) | ÜE-Meldungen, Steuermatrix (Schritt 3) |
| F Import-Anleitungen | **P3** Wiki-Artikel | Abschnitt DataCenter BMZ-Elemente (Schritt 4) |
| E Revision | P4 (zweiter Abschluss wird Revision) | Siegel/zweistufige Unterschrift (Schritt 2) |
| D5 Blockschaltbild | **P5** freies Verschieben, ▲/▼ bleibt | Reihenfolge per Ziehen, mehrere Geräte anlegen (Schritt 5) |
| P6 Lager | – | **gestrichen** [Auftraggeber] |
| To-Do.txt (offene Punkte) | gelten als erledigt [Auftraggeber] | – |

P2–P5 bleiben wie im Entwurf vom 15.12. festgelegt und werden in die Schritte unten eingeordnet.

## Schritte und Reihenfolge

| Schritt | Branch | Inhalt | baut auf |
|---|---|---|---|
| 0 | `fix/offene-punkte-15-12` | PR #38 zusammenführen (Auftraggeber) | – |
| 1 | `fix/bedienung-16-12` | Globale Regeln, Anlage nur über Vorgang (1.0), jeder Vorgang mit (internem) Auftrag (1.0a), A1–A3, G1–G4, Ringe in der Anlage, Zentrale bei IBN, Geräteverzeichnis gegliedert, Fahrzone aus dem Objekt (1.14) | 0 |
| 1b | `feature/auftrag-einheitlich` | Nur noch Auftragsansicht, Phasen als Abschnitte, Bericht/Zeiten/Material/Aufgaben am Auftrag, Errichtung entfällt (1.0b) | 1 |
| 2 | `feature/dokumente-unterschrift` (+ PR in `pruefbuch-android` für das Querformat) | C1, C2, D1–D4, E inkl. Wartungsprotokoll als Dokument und Unterschrift im Querformat, Checkliste in der IBN | 1 |
| 3 | `feature/steuergruppen-abgleich` (P2), danach `feature/steuermatrix` | P2, B1–B4 | 1 |
| 4 | `feature/import-datacenter` + `docs/wiki-import` (P3) | F1–F4, A4, P3 | 3 (Steuerungen landen in der Gegenüberstellung) |
| 5 | `feature/abschluss-revision` (P4), `feature/blockschaltbild-frei` (P5 + D5) | P4, P5, D5 | 2 (Revision), 1 |
| parallel | eigener Auftrag | F5/F6 nach `docs/recherche/2026-12-16-auftrag-vds-schraner.md` | – |

Schritte 2 und 3 berühren verschiedene Dateien und können nach Schritt 1 gleichzeitig laufen. Ausnahme: das Prüfergebnis-Feld (C2) wird in Schritt 3 im kompakten Steuergruppen-Abschnitt (B2) verwendet. Wer zuerst fertig ist, liefert die Combobox in `kern.js`.

### Erwogene Wege

- **A: ein großer Branch für alles.** Kurzer Weg, aber ein PR mit über 100 geänderten Dateien ist nicht prüfbar, und ein roter Test hält alles auf.
- **B: je Paket A–G ein Branch.** Die Pakete greifen über Kreuz in dieselben Dateien (z. B. A1, B, F in `bsbeditor.js`/`steuergruppen.js`), das gibt Konflikte.
- **C (gewählt): fünf Schritte nach Dateien und Abhängigkeiten**, laufende Pakete P2–P5 eingegliedert. Jeder Schritt ist für sich lieferbar. [Auftraggeber, 16.12.]

## Ziele, Nicht-Ziele, Anti-Ziele

**Ziele**
- Die Seite bleibt bei jeder Aktion stehen (Rollposition, aufgeklappte Listen, Fokus).
- Die Daten einer Anlage sind nach Import und Inbetriebnahme vollständig für das Geräteverzeichnis (Zentrale, Bestandteile, Peripherie, Melder, Module, Signalgeber).
- Ein Protokoll lässt sich unterschreiben, nachträglich gegenzeichnen und ist danach gegen stille Änderung gesichert.
- Eine Steuermatrix entsteht in wenigen Klicks.

**Nicht-Ziele**
- Lagerverwaltung (P6).
- Migration bestehender Daten: Es gibt noch keine echte Release-Version [Auftraggeber]. Alte Felder werden gelesen, wo es nichts kostet, aber nicht umgeschrieben.
- Auslösekriterien aus Herstellerexporten. Die Tabelle `ActivationCriterionTable` ist im DataCenter-Export leer, also wird die Steuermatrix von Hand gepflegt.
- Eintragen der recherchierten VdS-Nummern (eigener PR nach F5/F6).

**Anti-Ziele (wäre trotz Funktion ein Fehlschlag)**
- Ein Import überschreibt von Hand Angelegtes (Vorgabe 15.12.2026).
- Enter löst eine Löschung aus.
- Eine Unterschrift bleibt nach einer Änderung des Dokuments sichtbar gültig.
- Freitext beim Prüfergebnis macht die Auswertung (Mängel, Zusammenfassung) unbrauchbar.
- Eine VdS-Nummer wird ohne Beleg eingetragen.

## Rahmenbedingungen (alle Schritte)

- Regeln aus `CLAUDE.md`, `MITARBEIT.md` und den Vorgaben (`docs/VORGABEN.md` nach Merge von PR #38; Projekt-Vorgaben `claude/vorgaben.md`).
- **Neue projektweite Vorgaben vom 16.12.2026** (in `docs/VORGABEN.md` ergänzen, Schritt 1):
  1. Bestätigungsdialoge: Die Bestätigung hat den Fokus, Enter löst sie aus. Das gilt **nur bei Dialogen, die nichts löschen**. Bei Löschen und Verwerfen liegt der Fokus auf „Abbrechen“.
  2. Kein Springen nach Klick, Neuzeichnen oder Auf-/Zuklappen.
  3. Zeilen zum Bearbeiten öffnen per Klick auf die ganze Zeile.
  4. **Daten an der Anlage sind gesperrt.** Geändert wird nur über einen Vorgang (Inbetriebnahme, Einsatz/Instandsetzung, Auftrag, Wartung). Ansehen geht immer. [Auftraggeber, 16.12.; Umsetzung in 1.0]
- Vanilla-ES-Module, keine neuen Abhängigkeiten. Daten in HTML über `esc()`. Listen, die zwei Geräte ändern könnten, mit einem Feld je Eintrag.
- **Android-App:** `web/` und `lib/` werden eingebaut. Alles Ziehen (D4, D5, Stapeln) muss mit dem Finger gehen: langer Druck 400 ms wie in P5. Die Combobox muss mit der Bildschirmtastatur funktionieren.
- **Testdaten:** Die Herstellerdateien enthalten echte Objektnamen und Kundentexte. Für Tests werden erfundene Dateien mit gleichem Aufbau unter `tests/beispieldaten/` angelegt: `hekatron_datacenter_bmz.csv`, `.txt` (UTF-16, Tab), `.xlsx` und `hekatron_teilnehmerdaten.xml`.
- Eine Versionsnummer wird nur bei „Release …“ geändert.

---

## Schritt 1 – Bedienung und Korrekturen (`fix/bedienung-16-12`)

### 1.0 Anlagendaten nur über einen Vorgang ändern

**Ausgangslage:** Anlage › Anlagentechnik ist heute direkt bearbeitbar: Meldegruppen, Netzteile, Geräte, Steuergruppen, Import „Melder importieren“ ohne Prüfung. In der IBN ist der Bestand gesperrt, Änderungen laufen als Entwurf (`el_*`) und gehen beim Abschluss über `listenUebernahme` in die Anlage.

**Festlegung [Auftraggeber: „an der Anlage sollten alle Daten immer erstmal gesperrt sein, da es für Änderungen immer einen Vorgang braucht“; Auslegung Claude, bitte bestätigen]:**
- Anlagentechnik (alle Unterreiter einschließlich Ringe und Steuermatrix) zeigt die Daten **schreibgeschützt**: Text statt Feldern, keine Lösch- oder Import-Schaltflächen.
- Oben rechts steht „✎ Ändern“. Es fragt:
  - **laufender Vorgang an dieser Anlage** (Auswahl, wenn es einen gibt) → Sprung in dessen Bearbeitung der Anlagendaten (bei der IBN: Reiter Anlage);
  - **„Änderung als Einsatz anlegen“** → legt einen Einsatz der Art „Anlagenänderung“ an (Einsatzart neu in der Auswahlliste). Der Einsatz bekommt die Bearbeitung der Anlagendaten wie die IBN (Entwurf `el_*`, Übernahme beim Abschluss).
- Ausnahmen, die ohne Vorgang an der Anlage bleiben:
  - Notizen;
  - Pläne;
  - Dokumente (D2 „nur hier“ und „merken“);
  - Termine;
  - Vertragsdaten und Stammdaten (Kunde/Objekt). Diese sind keine Anlagentechnik.
- Rolle Administrator: zusätzlich „ohne Vorgang ändern“ mit Rückfrage und Vermerk im Verlauf, für Korrekturen von Tippfehlern. [Claude]
- Damit wird der Import in Anlagentechnik (`melderImportDialog` ohne `pid`) zu einem Import im Vorgang. P2 („Vorschlag auch in Anlagentechnik“) läuft dann ebenfalls im Vorgang.
- Bestehende Einsätze, die heute schon Anlagendaten ändern (`einsatz.js`), werden auf denselben Entwurfsweg umgestellt, soweit sie es nicht schon tun.

**Tests:** Browser: Anlagentechnik ohne Vorgang zeigt keine Eingabefelder; „✎ Ändern“ → Einsatz „Anlagenänderung“ → Netzteil ändern → Abschluss → Anlage geändert. Server: keine Änderung, nur Anzeige (Sperre in der Oberfläche) [Claude: eine Server-Sperre würde Abgleich und Importe alter Geräte brechen; kann später folgen].

### 1.0a Jeder Vorgang hängt an einem Auftrag (interner Auftrag)

**Ausgangslage:** Ein Einsatz ohne Auftrag legt heute einen internen Auftrag an (`einsatz.js` Z. 3, 30, 54–55: Nummer „IA“ + Jahr + KW + laufende Nummer je Gerät, `intern: true`, nicht im Reiter „Aufträge“, in einen echten Auftrag umwandelbar `anlage.js` Z. 833 ff.). Wartung, Inspektion, Inbetriebnahme und Anlagenänderung (1.0) tun das nicht.

**Festlegung [Auftraggeber, 16.12.]:**
- **Jeder Vorgang, der gestartet wird, hängt an einem Auftrag.** Das gilt für Wartung, Inspektion, IBN, Anlagenänderung, Einsatz und alle Phasen-Vorgänge. Wird er nicht aus einem vorhandenen Auftrag heraus gestartet, entsteht beim Start ein **interner Auftrag**. Es wird dieselbe Funktion wie beim Einsatz verwendet (`internNummer`), in ein gemeinsames Modul verschoben.
- Im internen Auftrag werden **mindestens im Hintergrund** erfasst:
  - Zeiten vor Ort (`vo_<id>`, wie heute am Auftrag);
  - Stunden;
  - Material;
  - Notizen;
  - Dokumente des Vorgangs.

  Der Vorgang schreibt dorthin wie heute die Phasen in den Auftrag (Vorgabe Dez. 2026: „Stunden, Material, Notizen werden am Vorgang erfasst und im Auftrag gesammelt“).
- Am Vorgang steht der Auftrag in der Übersicht. Ein interner Auftrag ist mit „intern“ markiert und nicht im Reiter „Aufträge“. „In Auftrag umwandeln“ bleibt.
- Wählt man beim Start einen vorhandenen Auftrag, entsteht **kein** interner. Wird ein Vorgang nachträglich einem echten Auftrag zugeordnet, gehen Zeiten, Material und Notizen dorthin über, und der leere interne Auftrag wird ausgeblendet (`zusammengefuehrt: <id>`). [Claude]
- Ein Vorgang, der offline auf zwei Geräten gestartet wird, erzeugt zwei interne Aufträge mit verschiedenen Nummern. Das ist zulässig, denn die Nummern sind je Gerät eindeutig.
- **Keine Migration** bestehender Prüfungen ohne Auftrag. Sie bekommen einen internen Auftrag erst, wenn sie fortgesetzt werden. [Claude]

**Tests:**
- Node: `internNummer` im neuen Modul (Format `IA` + JJ + KW + nnnn, Block je Gerät).
- Browser:
  - Wartung ohne Auftrag starten → interner Auftrag mit Zeiteintrag „läuft“;
  - Material im Vorgang erfassen → erscheint im internen Auftrag;
  - IBN aus einem echten Auftrag starten → kein interner Auftrag.

### 1.0b Nur noch die Auftragsansicht – Phasen als Abschnitte (eigener Schritt 1b, `feature/auftrag-einheitlich`)

**Ausgangslage:**
- Seit 1.9.0 hat der Auftrag Phasenreiter (`auftrag.js`, Route `#/auftrag/<id>/phase-<pid>[/<abschnitt>]`). Jede Phase hat eigene Abschnitte (`phasen.js` › `ABSCHNITTE`). Bei Errichtung, Störung, Instandsetzung, Abnahme und SV sind das vor allem Bericht, Aufgaben, Zeiten, Material, Dokumente, Notizen, Bemerkungen und Mängel.
- Einsatz, IBN und Prüfung haben daneben eigene Seiten (`#/einsatz/…`, `#/ibn/…`, `#/pruefung/…`). `app.js` leitet nur Schrittlinks in den Phasenreiter um.
- Eine Gesamtsicht gibt es als `#/auftrag/<id>/gesamt` (Kennzahlen Stunden, Material, Aufgaben).

**Festlegung [Auftraggeber, 16.12.]:**
1. **Alles hängt am Auftrag.** Was aus einem Vorgang heraus zusätzlich angelegt wird (Unterweisung, Übergabe, Abnahme, SV-Begleitung, Meldertausch, Instandsetzung …), wird eine **Phase desselben Auftrags**, auch beim internen Auftrag (1.0a). Es entsteht kein eigener Auftrag.
2. **Bericht, Zeiten, Material und Aufgaben gehören dem Auftrag.**
   - Sie werden in den Phasen nicht mehr als eigene Abschnitte geführt, sondern als Abschnitte des **Auftrags** neben „Übersicht“. Dort sind sie die Gesamtübersicht des ganzen Vorgangs.
   - Jeder Eintrag trägt optional die Phase, zu der er gehört: Auswahl beim Erfassen, Vorgabe ist die geöffnete Phase. Die Liste lässt sich nach Phase filtern und zeigt sie als Spalte.
   - Erfasst man in einer Phase etwas (Stunden beim Pausieren, Material bei der Prüfung), landet es dort mit dieser Phase.
   - **Speicherung [Claude]:** Die Einträge bleiben am Vorgang, ein Feld je Eintrag wie heute; neue Einträge ohne Phase liegen am Auftrag (`be_<id>`, `ze_<id>`, `ma_<id>`, `af_<id>`). Der Auftrag sammelt sie für die Anzeige. So gibt es keine Migration und keine Konflikte offline.
   - **Bericht [Claude]:** Einträge mit Datum, Techniker, Text und optionaler Phase, chronologisch. Die bisherigen Berichtstexte der Phasen erscheinen dort als Einträge der Phase.
3. **Die Phase „Errichtung / Montage“ entfällt.** Ihr Inhalt besteht genau aus den Abschnitten, die jetzt am Auftrag stehen.
   - Sie lässt sich nicht mehr anlegen (Auswahllisten, `PHASENARTEN`, `EINSATZ_TAET`).
   - Vorhandene Errichtungsphasen bleiben lesbar. Ihre Einträge erscheinen in den Abschnitten des Auftrags mit der Phase „Errichtung (alt)“.
   - Die Tätigkeit „Errichtung / Montage“ in den Rechten bleibt für Aufträge mit Montage. [Claude]
4. **Phasen behalten nur ihre fachlichen Abschnitte:**
   - IBN: Pläne, Anlage, Prüfung, Prüfpunkte, Schallmessung, Checkliste, Dokumentation, Notizen, Bemerkungen, Mängel, Abschluss;
   - Wartung/Inspektion: Schritte, Notizen, Bemerkungen, Mängel, Abschluss;
   - Unterweisung/Übergabe: Checkliste, Dokumente, Notizen;
   - Störung/Instandsetzung/Abnahme/SV/Anlagenänderung: Überblick, Dokumente, Notizen, Bemerkungen, Mängel (Anlagenänderung zusätzlich Anlage).

   „Bericht“ bei Phasen mit Unterschrift (Abnahme, Übergabe) bleibt dort, wo er Teil des Protokolls ist. Der Builder prüft das je Art an `dokument.js` und nennt es im PR. [Claude]
5. **Nur noch die Auftragsansicht.**
   - Jeder Link auf einen Vorgang führt nach `#/auftrag/<auftrag>/phase-<vorgang>`: Mein Bereich, Kalender, Termine, Anlage › Vorgänge/Prüfungen, Suche, Mängel, Dokumente, Benachrichtigungen, Abschluss-Checklisten, Zurück-Links der Editoren.
   - Die alten Adressen `#/einsatz/<id>`, `#/ibn/<id>`, `#/pruefung/<id>` leiten dorthin um (`location.replace`). Eigenständige Vorgangsseiten gibt es nicht mehr.
   - Der Reiter „Vorgänge“ im Hauptmenü listet Aufträge (auch interne, Filter „intern“), keine einzelnen Phasen mehr. Innerhalb eines Auftrags sind die Phasen als Zeilen aufklappbar. [Claude]
   - **Ältere Vorgänge ohne Auftrag** werden im selben Rahmen als „Vorgang ohne Auftrag“ gezeigt. Ein interner Auftrag wird erst angelegt, wenn der Vorgang fortgesetzt oder geändert wird (1.0a); bloßes Öffnen schreibt nichts. [Claude]
6. **Reiterleiste des Auftrags** (Vorgabe „Mehr“): Übersicht · Bericht · Zeiten · Material · Aufgaben · <Phasen in Reihenfolge> · Dokumente · Pläne. Was nicht passt, steht unter „Mehr“.

**Tests:**
- Node: `phasen.js`: `ABSCHNITTE` ohne bericht/zeiten/material/aufgaben (Ausnahmen laut Punkt 4); `PHASENARTEN` ohne `errichtung` für neue Phasen; Sammeln der Einträge aus Phasen und Auftrag mit Phasenfilter.
- Browser:
  - `#/ibn/<id>` → landet in `#/auftrag/<au>/phase-<id>`;
  - in der IBN pausieren → Stunden im Auftrag › Zeiten mit Phase „Inbetriebnahme“;
  - aus der IBN „Unterweisung anlegen“ → neue Phase im selben Auftrag;
  - Mein Bereich und Kalender verlinken in die Auftragsansicht;
  - alter Vorgang ohne Auftrag öffnen → keine Schreiboperation.

### 1.1 Kein Springen (global)

**Ausgangslage:** Viele Ansichten zeichnen nach einer Aktion ihren Container neu (`c.innerHTML = …`). Dabei gehen Rollposition, `<details open>` und Fokus verloren. Für einige Stellen gibt es schon Einzellösungen, z. B. Planeditor A1 (14.12.) und „Neuzeichnen im Hintergrund“ in `feature/melderpruefung`.

**Festlegung [Claude]:**
- Neue Hilfe `neuZeichnen(container, html)` in `kern.js`. Sie sichert vor dem Ersetzen:
  - die Rollposition des Fensters und aller rollbaren Nachfahren (Schlüssel: `id`, `data-roll` oder Pfad aus Klasse und Index);
  - den Zustand aller `<details>` (Schlüssel: `id`, `data-auf` oder Text der `summary`);
  - das fokussierte Element (`id` oder `data-a` + `data-*`) samt Cursorposition.

  Nach dem Ersetzen stellt sie alles im selben Animationsschritt wieder her.
- Alle Ansichten, die nach einer Aktion neu zeichnen, nutzen `neuZeichnen`. Die Fundstellen ermittelt ein Durchgang über `innerHTML =` in `web/js/*.js`. Ausgenommen ist der erste Aufbau einer Seite beim Wechsel der Adresse.
- Bei Wechsel von Reiter oder Seite bleibt das Verhalten wie heute (Vorgabe: Reiterliste springt nicht, Cursor springt nicht ins Feld).
- Stapeln (A1) und Ringlisten verwenden dieselbe Hilfe.

**Tests:** Node-Test der reinen Schlüsselbildung (`tests/neuzeichnen_test.mjs`). Browser: `layout_rundgang.py` › `zustaende` um Ringliste, Steuergruppen, Klärungsliste und Dokumenteditor erweitern (Rollposition vorher = nachher ± 2 px, offene `details` bleiben offen).

### 1.2 Enter in Bestätigungen (global)

**Ausgangslage:** `kern.js` › `dialog(titel, inhalt, { okText, knoepfe, … })`.

**Festlegung:**
- Neue Option `gefahr: true`. Ohne Angabe gilt sie automatisch, wenn `okText` mit „Löschen“, „Entfernen“, „Verwerfen“, „Zurücksetzen“ oder „Abbrechen (Vorgang)“ beginnt oder der OK-Knopf die Klasse `gefahr` trägt. [Claude]
- Ohne Gefahr: Fokus auf OK, Enter löst OK aus, auch wenn der Fokus in einem einzeiligen Eingabefeld des Dialogs steht. In `textarea` erzeugt Enter weiter einen Zeilenumbruch.
- Mit Gefahr: Fokus auf „Abbrechen“. Enter löst nichts aus, Strg+Enter löst die Löschung aus.
- **Ausnahme zur Vorgabe „Cursor nicht sofort ins Textfeld“:** Der Fokus liegt auf der Schaltfläche, nicht im Feld. Damit ist die Vorgabe erfüllt.
- Der Durchgang über alle Aufrufe von `dialog(` und `confirm(` setzt `gefahr` dort, wo die automatische Erkennung nicht greift, und ersetzt verbliebene `confirm(`.

**Tests:** `tests/browser_dialog_enter.py`: Ein Speichern-Dialog schließt mit Enter, ein Löschdialog schließt mit Enter nicht, mit Strg+Enter schon.

### 1.3 Zeilenklick (global)

**Festlegung:**
- Zeilen mit `data-zeile="<aktion>"` (+ `data-*`) lösen bei Klick die Aktion aus, wenn das Ziel nicht in `button, a, input, select, textarea, label, summary, [data-a]` liegt.
- Die Zeile bekommt `tabindex="0"`, Enter öffnet sie. Der Zeiger zeigt die Hand.
- Zentral in `app.js` (Ereignis-Delegation wie `data-a`).
- Anwenden in: Einstellungen › Techniker, Benutzer, Auswahllisten; Anlage › Netzteile, Geräte, Akkus, Steuergruppen, Feuerwehrperipherie; Ringliste; Aufträge, Vorgänge, Kunden- und Objektlisten, wo es heute ✎ gibt.
- ✎ bleibt sichtbar. Am Handy sind die Karten schon heute anklickbar.

**Tests:** Browser: Klick auf die Zelle öffnet den Dialog, Klick auf eine Checkbox der Zeile öffnet ihn nicht.

### 1.4 A1 – Teilnehmer frei stapeln

**Ausgangslage:** `bsbeditor.js` Zeilen 39–47: „stapeln“ nur mit dem nächsten Teilnehmer (`BS.stapeln(L, i, i+1)`), Vorschlag Melder + Signalgeber.

**Festlegung [Auftraggeber]:**
- Teilnehmer lassen sich mit beliebigen anderen Teilnehmern desselben Rings stapeln, auch wenn sie nicht nebeneinanderliegen.
- Bedienung:
  - je Zeile ein Haken (Spalte links);
  - Schaltfläche „Ausgewählte stapeln“ (aktiv ab zwei Haken);
  - der Stapel liegt an der Position des **ersten gewählten** Teilnehmers in Ringreihenfolge, die übrigen rücken auf. [Claude]
- „Alle auswählen“ entfällt [Auftraggeber].
- Ein vorhandener Stapel kann um weitere gewählte Teilnehmer ergänzt werden: Stapel und Teilnehmer wählen, dann „Ausgewählte stapeln“.
- „trennen“ bleibt. Der Vorschlag Melder + Signalgeber bleibt.
- `BS.stapeln(L, [i, j, …])` nimmt eine Liste von Indizes. Der alte Aufruf mit zwei Indizes bleibt gültig.
- Die Seite springt dabei nicht (1.1).

**Tests:** `tests/blockschaltbild_test.mjs`: Stapel aus Position 2, 7, 9 → eine Position 2, Reihenfolge der übrigen erhalten. Stapel + Teilnehmer → größerer Stapel. Browser: zwei Haken, stapeln, Rollposition gleich.

### 1.5 A2 – Netzteil: Überbrückungszeit und Richtwert

**Ausgangslage:** `anlage.js` Zeilen 403–419 (`NFELD`, `netzBearb` → `listenDialog`), Berechnung in `fach.js` (`stunden(n)`, Zeile 279). Im Service Assistant galt: Fehlt der Alarmstrom, wird der doppelte Ruhestrom angesetzt.

**Festlegung:**
- Im Dialog „Netzteil bearbeiten“ steht unter den Messwerten live die **Überbrückungszeit**, sobald Kapazität und Ruhestrom vorliegen. Formel wie im Hinweis in Zeile 416.
- Neuer Schalter (Aussehen einer Schaltfläche) „Alarmstrom fehlt: 2 × Ruhestrom ansetzen“. Er erscheint nur, wenn kein Alarmstrom eingetragen ist, ist gespeichert als `richtwert: true` und standardmäßig aus [Auftraggeber: „auf Wunsch“].
- Bei aktivem Richtwert steht an jeder Anzeige der Zeit „Richtwert (Alarmstrom = 2 × Ruhestrom)“: Dialog, Netzteilliste, Prüfung, Protokolle, Plausibilitätshinweis.
- Ist der Schalter aus und fehlt der Alarmstrom, steht dort „nicht berechenbar – Alarmstrom fehlt“.
- Gleiches Verhalten in der IBN (`ibnanlage.js`, `el_netz_*`).

**Tests:** `tests/fach_test.mjs` (bzw. vorhandener Test von `stunden`): mit Alarmstrom; ohne Alarmstrom und ohne Richtwert → `null`; mit Richtwert → Wert, Kennzeichen `richtwert`.

### 1.6 A3 – Zusatzinfo je Teilnehmer

**Ausgangslage:** Importe legen Teilnehmer mit `ort`, `typ`, `adresse` usw. an. Das Blockschaltbild zeigt beim Hovern `titelText(k)` (`blockschaltbild.js` Zeilen 464, 576).

**Festlegung:**
- Teilnehmer bekommen das Feld `info` (Freitext, bis 500 Zeichen).
- Jeder Import schreibt alle Angaben dorthin, die er liest, aber keinem anderen Feld zuordnet. Beispiele:
  - Hekatron-Subscriber: Betriebszeit, SW-Stand;
  - DataCenter: „Überwacht“, Verzögerungsebene, BMZ-Modul/Position/Anschluss;
  - Esser: Prüfdatum, Seriennummer, wenn kein eigenes Feld.

  Format: Zeilen „Bezeichnung: Wert“.
- Ein erneuter Import überschreibt `info` nur, solange es nicht von Hand geändert wurde (Kennzeichen `infoHand: true`), wie bei den übrigen Handänderungen.
- Bearbeiten: Feld „Zusatzinfo“ im Dialog des Teilnehmers (Ringliste der IBN und der Anlage, Blockschaltbild-Editor).
- Anzeige: im Hover-Text des Blockschaltbilds (`titelText`) und als ⓘ in der Ringliste.

**Tests:** Import-Tests je Format prüfen `info`; erneuter Import nach Handänderung lässt `info` stehen.

### 1.7 Reiter „Ringe“ in der Anlagenübersicht

**Ausgangslage:** Die IBN hat den Unterreiter „Ringe“ (`ibnanlage.js` Zeile 45/61, `ringlisteBlock`). Anlage › Anlagentechnik hat ihn nicht (`anlage.js` `REITER`, Unterreiter der Technik).

**Ausgangslage im Datenmodell (Builder-Check):**
- In der IBN liegen Ringlisten als Felder `tn_<Zentrale>_<Ring>` an der Prüfung (`bsbeditor.js` Z. 23, `blockschaltbild.js` Z. 72).
- An der Anlage gibt es nur die flache Liste `a.teilnehmer` in einem Feld (`importe.js` Z. 457).
- Kein Code überträgt `tn_*` beim Abschluss in die Anlage, und eine neue IBN liest die Ringe der Anlage nicht ein.

**Festlegung [Auftraggeber]:**
- Anlagentechnik bekommt den Unterreiter **„Ringe“** nach „Meldegruppen und Melder“. Inhalt wie in der IBN (Ringliste je Zentrale/Ring, Reihenfolge, Stapel, Zusatzinfo, Netzteil am Modul), an der Anlage aber **schreibgeschützt** (1.0). Geändert wird im Vorgang.
- **Datenmodell:** Die Anlage bekommt dieselben Felder je Ring `tn_<Zentrale>_<Ring>` (ein Feld je Ring, gleiches Format wie in der IBN). `a.teilnehmer` wird weiter gelesen, wenn es keine `tn_*` gibt; eine Migration gibt es nicht. [Claude]
- **Start eines Vorgangs** (IBN, Einsatz „Anlagenänderung“): Die Ringe der Anlage werden als Ausgangsstand in den Vorgang kopiert. Gemerkt wird je Ring der Stand beim Start (`tnStart_<Z>_<R>` = Hash).
- **Abschluss:** Je Ring, der im Vorgang geändert wurde:
  - ist der Ring an der Anlage seit dem Start unverändert (Hash gleich), wird er ersetzt;
  - wurde er dort inzwischen geändert (zweiter Vorgang abgeschlossen), zeigt der Abschluss eine **Gegenüberstellung je Ring** (Vorgang ↔ Anlage, Auswahl je Ring).

  Nicht geänderte Ringe bleiben unberührt.
- Gemeinsame Logik: `ringlisteBlock(c, quelle)` mit `quelle = { art: 'anlage'|'pruefung'|'einsatz', id, nurLesen }`.

**Tests:**
- Node: Übernahme je Ring (unverändert → ersetzen; parallel geändert → Konfliktliste).
- Browser: Anlage zeigt Ringe ohne Bearbeiten; IBN startet mit den Ringen der Anlage; nach Abschluss stehen die Änderungen an der Anlage.

### 1.8 Zentrale vollständig beim Anlegen über die Inbetriebnahme

**Ausgangslage:** Beim Start einer IBN mit neuer Anlage (`ibn.js` Zeilen 37/128) wird die Zentrale nur als Text aus `a.hersteller` + `a.modell` gezeigt.

**Festlegung:**
- Legt die IBN eine Anlage neu an, sind **Hersteller** und **Zentralentyp** (Auswahl aus `geraetetypen.json`, `kat: 'zentrale'`, abhängig vom Hersteller, mit „anderer Typ“ als Freitext) Pflicht [Auftraggeber]. Daraus entsteht das Gerät „Zentrale“ in `geraeteliste` mit VdS-Nummer aus dem Katalog.
- **Zentralenbestandteile** werden im selben Dialog als eigene Zeilen angelegt (Schaltfläche „＋ Bestandteil“, kein Komma-Feld): Bedienfelder, Ringmodule/Erweiterungen, Drucker, Netzteil/Akku der Zentrale. Bei Vorgaben aus einem Import (Schritt 4) sind sie vorbelegt.
- Pflicht beim Anlegen sind nur Hersteller und Typ. Bestandteile und Akku der Zentrale stehen als Punkt in der Abschluss-Checkliste der IBN. Der Abschluss ist ohne sie möglich, aber mit Hinweis wie andere offene Punkte. [Claude – beim Anlegen sind die Bestandteile oft noch unbekannt; „Pflicht schon beim Anlegen“ wäre über den Schalter änderbar.]

**Tests:** Browser: IBN mit neuer Anlage ohne Typ → Speichern gesperrt, mit Feldhinweis. Mit Typ → Gerät Zentrale mit VdS-Nr. im Geräteverzeichnis.

### 1.9 Geräteverzeichnis gegliedert

**Ausgangslage:** `geraete.js` › `geraeteverzeichnis({ … })` fasst gleiche Typen zusammen. Kopf `GERAETE_KOPF` = Anzahl, Bezeichnung, Hersteller, Gerätetyp, VdS-Nummer.

**Festlegung [Auftraggeber]:** Abschnitte in dieser Reihenfolge, getrennt durch je eine **leere Zeile**, ohne eigene Überschriftszeilen:
1. Zentrale + Zentralenbestandteile
2. Feuerwehrperipherie
3. Netzteile
4. Melder (automatische Melder und Handfeuermelder aus den Meldegruppen)
5. Sondermelder (Katalog `sonder`, Meldertypen wie LKM, Ansaugrauchmelder, Flammenmelder)
6. Module
7. Signalgeber

Weitere Festlegungen:
- Leere Abschnitte entfallen samt Leerzeile.
- Innerhalb eines Abschnitts gilt die bisherige Sortierung.
- Zuordnung über `kat` des Katalogs. Melder ohne Katalogeintrag gehen nach Meldertyp in 4 bzw. 5 [Claude]. Die Melder bekommen mit F5/F6 eine Katalog-Kategorie `melder`.
- Die Leerzeile ist eine Tabellenzeile mit leeren Zellen. So bleibt sie in HTML, PDF und Word-Export erhalten und lässt sich in D4 verschieben.

**Tests:** `tests/geraete_test.mjs`: Reihenfolge der Abschnitte, Leerzeilen nur zwischen vorhandenen Abschnitten.

### 1.10 G1 – Korrekturliste beim Anlagenimport im Raster

**Festlegung:** Die Liste der Korrekturen und Abweichungen beim Anlagenimport (`importansicht.js`/`importaenderungen.js`) steht in einem festen Spaltenraster: Zeile · Feld · Bisher · Import · Wahl · Aktion, gleiche Spaltenbreiten in allen Blöcken. Am Handy ist es eine Karte mit festem Raster. Neue Schaltflächen verschieben nichts (Vorgabe „Feste Raster“).

**Tests:** `layout_pruefer` auf der Importansicht (keine Überlappung, Spalten bündig).

### 1.11 G2 – Kunde bleibt nach „Zusammenführen“ im Block „Ähnliche Schreibweisen“

**Ausgangslage:** `kundenimport.js` Zeilen 74–75 und 128–133: „Zusammenführen“ legt `{ namen, ziel }` in `KI.opt.zusammen` ab und plant neu. `aehnlichePaare` in `kundenplan.js` bildet die Gruppen aus allen Namen von Import **und Bestand**.

**Vermutung [Claude, nicht belegt]:**
- Die Gruppe bleibt, wenn ein Name aus dem **Bestand** stammt. Das Zusammenführen benennt nur Importzeilen um, der vorhandene Kunde bleibt als ähnliches Paar zum Ziel stehen.
- Oder die Gruppe hat mehr als zwei Namen, und ein Paar bleibt übrig.

**Festlegung:**
- Fehlersuche nach `superpowers:systematic-debugging` mit den „Testlisten Import 1.6.0“ des Auftraggebers als Vorlage. Daraus entsteht eine erfundene Liste, die den Fehler zeigt.
- Erwartetes Verhalten nach „Zusammenführen“:
  - Alle Namen der Gruppe gelten als dasselbe Ziel. Die Gruppe verschwindet aus dem Block.
  - Ist ein Name ein vorhandener Kunde, wird dieser beim Import mit dem Ziel zusammengeführt (`klaerung.js` › `zusammenfuehrenKunden`) oder, wenn er selbst das Ziel ist, als Ziel genommen.
  - Paare, die schon zusammengeführt sind, werden in `aehnlichePaare` übersprungen.

**Tests:** Node-Test mit den Fällen „Bestandskunde + Importname“ und „drei Namen“. Nach dem Zusammenführen ist `plan.aehnlich` leer.

### 1.12 G3 – Neuer Kunde am bekannten Objekt (Kundenwechsel)

**Ausgangslage:** Erkennt der Kundenlisten-Import eine Anlage mit neuer Kundenanschrift, kündigt er sie und legt eine neue an.

**Festlegung [Auftraggeber]:**
- Gleiche **Objektanschrift** + gleicher **Anlagentyp** (+ gleiche Anlagennummer, falls vorhanden), aber ein anderer Kunde: Das ist ein **Kundenwechsel am Objekt**.
- Die Anlage bleibt mit Historie, Prüfungen und Mängeln erhalten. Am Objekt wird der neue Kunde verknüpft (Rolle wie beim bisherigen Vertragskunden), der Vertrag/die Anlage wechselt zum neuen Kunden.
- Der bisherige Kunde bleibt mit dem Objekt verbunden, aber ohne Vertrag. Er wird wie üblich unsichtbar, wenn er keine Anlage mit Vertrag mehr hat (Vorgabe Kundenliste Dez. 2026).
- Ist der Fall nicht eindeutig (mehrere Anlagen gleichen Typs am Objekt, Anlagennummer abweichend), entsteht ein Klärungsfall „Kundenwechsel am Objekt?“. Auswahl: „Kunde wechselt (Anlage bleibt)“ · „neue Anlage“ · „später“.

**Tests:** Node (`tests/kundenplan_test.mjs` bzw. Klärungstest): Liste 2 mit anderem Kunden an gleicher Objektanschrift → keine Kündigung, keine neue Anlage, `anlage.kunde` = neuer Kunde.

### 1.13 G4 – Klärungsfälle gesammelt auf „vorhanden“ oder „importiert“

**Ausgangslage:** Je Feld wählt man „vorhanden / importiert / eigener Wert“ (`klaerungsansicht.js`).

**Festlegung:**
- Über der Liste der Klärungsfälle steht die Auswahl „Alle Felder: [vorhanden] [importiert]“ als zwei Schaltflächen (Schalter-Optik), keine Checkbox [Claude: zwei Zustände plus „gemischt“ lassen sich mit einer Checkbox nicht zeigen].
- Die Auswahl setzt alle Felder aller sichtbaren Fälle (Filter beachten). Felder mit **eigenem Wert** bleiben unverändert. Ein Hinweis nennt deren Anzahl.
- Danach zeigt der Kopf „gemischt“, sobald ein Feld einzeln geändert wird.

**Tests:** Browser: drei Fälle, einer mit eigenem Wert → „importiert“ → zwei umgestellt, eigener Wert bleibt.

### 1.14 Fahrzone des Auftrags aus dem Objekt

**Ausgangslage:**
- `buchung.js` › `fahrzoneFuer` sucht in der Reihenfolge Zeile → Auftrag (`au.zone`) → **Kunde** (`kunde.fz`). Die Fahrzone des Objekts (`objekt.zone`, `anlage.js` Z. 66, `app.js` Z. 499/580) wird nie verwendet.
- Geändert wird die Zone nur in der Stundenkarte („Fahrzone für alle Nachweise“, `auftragsbuch.js` Z. 82). Sie steht nicht im Auftragsdialog und nicht in der Übersicht.

**Festlegung [Auftraggeber, 16.12.]:**
- Die Fahrzone des Auftrags kommt aus dem **Objekt**. Reihenfolge: Zeile → Auftrag (von Hand überschrieben) → Objekt der (ersten) Anlage des Auftrags → Kunde (Rückfall, wie bisher).
- Hat ein Auftrag Anlagen in Objekten mit verschiedenen Zonen, gilt die Zone des Objekts der ersten Anlage. Die Übersicht zeigt dann den Hinweis „Objekte mit verschiedenen Fahrzonen: …“. Eine Stundenzeile mit Anlage nimmt die Zone des Objekts dieser Anlage. [Claude]
- **Überschreiben:** Feld „Fahrzone“ im Auftragsdialog und in der Übersicht des Auftrags (auch beim internen Auftrag):
  - vorbelegt als Platzhalter mit der Zone aus dem Objekt („aus Objekt: 3“);
  - ein eingetragener Wert überschreibt;
  - „↺ aus Objekt“ setzt zurück (Feld leer).

  Das Feld in der Stundenkarte bleibt und zeigt dasselbe.
- Gespeichert wird nur der überschriebene Wert (`au.zone`), damit eine spätere Änderung am Objekt wirkt, solange nicht überschrieben ist.

**Tests:**
- Node (`tests/buchung_test.mjs`):
  - ohne `au.zone` → Zone des Objekts;
  - mit `au.zone` → diese;
  - ohne Objektzone → Kundenzone;
  - Stundenzeile mit Anlage in anderem Objekt → dessen Zone.
- Browser: Auftrag zu einem Objekt mit Zone 3 → Übersicht „Fahrzone 3 (aus Objekt)“ → auf 4 überschreiben → Stundenbuchung vorbelegt mit 4 → „↺ aus Objekt“ → wieder 3.

---

## Schritt 2 – Prüfungen und Dokumente (`feature/dokumente-unterschrift`)

### 2.1 C1 – Melderprüfung: Reihenfolge ohne Ereignisspeicher

**Ausgangslage:** Die Melderprüfung arbeitet mit Klickfolge (seit 1.12.0). Den Abgleich gegen Ereignisse macht `pruefung.js` ab Zeile 422.

**Festlegung [Auftraggeber]:**
- Die Nummer in der Klickfolge steht **immer** am Melder (Matrix und Liste), auch ohne Import.
- Je Melder gibt es eine Schaltfläche „✔ Reihenfolge bestätigt“ (in der Matrix im Menü des Melders, in der Liste als eigene Spalte), dazu „Alle bis hier bestätigen“ ab dem gewählten Melder.
- Gespeichert wird je Melder `rb_<mg>_<nr>: { ts, von }` (ein Feld je Eintrag).
- Der Ereignisspeicher-Import bleibt die automatische Zuordnung:
  - je Melder zählt nur die **erste** Auslösung;
  - stimmt sie mit der Klickfolge überein, gilt der Melder als bestätigt (Quelle „Ereignisspeicher“);
  - weicht sie ab, wird der Melder mit „⚠ Reihenfolge abweichend (Klick 14 / Ereignis 12)“ markiert, **nicht** als Mangel.
- Die Zusammenfassung der Prüfung nennt bestätigt, abweichend und unbestätigt.

**Tests:** Node-Test der Zuordnung (erste Auslösung, Abweichung). Browser: bestätigen ohne Import.

### 2.2 C2 – Prüfergebnis als Combobox

**Festlegung [Auftraggeber]:**
- Neue Hilfe `combobox(name, werte, wert, { kategorien })` in `kern.js`. Ein Eingabefeld zeigt beim Antippen bzw. ab dem ersten Buchstaben die passenden Vorschläge (Teiltreffer, ohne Groß-/Kleinschreibung). Pfeiltasten und Enter wählen. Freier Text wird übernommen. Kein `<datalist>`, weil es am Handy uneinheitlich aussieht. [Claude]
- **Vorschlagsliste** in Einstellungen › Vorgaben „Prüfergebnisse“, bearbeitbar, mit Kategorie je Eintrag:

  | Ergebnis | Kategorie |
  |---|---|
  | i. O. | ok |
  | n. i. O. | mangel |
  | Defekt | mangel |
  | Verschmutzt | mangel |
  | Nicht zugänglich | nicht geprüft |
  | Prüfen nicht möglich | nicht geprüft |
  | Ausgetauscht | ok |
  | Nicht vorhanden | entfällt |

  [Claude: Vorbelegung, vom Auftraggeber in den Einstellungen änderbar]
- **Freier Text** bekommt die Kategorie „sonstiges“. Er zählt in der Zusammenfassung als eigener Posten „Sonderfälle“, der beim Abschluss wie eine Auffälligkeit abgefragt wird (Mangel / Bemerkung / in Ordnung). So bleibt die Auswertung sauber [Claude, vgl. Anti-Ziel].
- Die **Bemerkung** bleibt als eigenes Feld [Auftraggeber].
- Einsatzorte: Ergebnis-Menü der Melder, Ergebnis je Einheit der Steuergruppen, Prüfpunkte mit Ergebnisspalte (Schallmessung, Checklisten). Die Prüfpunkte mit ✔/✘-Schaltflächen (i. O./n. i. O.) behalten diese Schaltflächen. Die Combobox kommt dort über „⋯ anderes Ergebnis“ dazu. [Claude: die großen Schaltflächen sind ausdrücklich gewünscht (To-Do)]

**Tests:** `tests/combobox_test.mjs` (Filterlogik, rein). Browser: Vorschlag wählen, Freitext → Kategorie „sonstiges“ → Abfrage beim Abschluss.

### 2.3 D1 – Kopf der Dokument-Editoren

**Festlegung [Auftraggeber, Skizze bestätigt; Ergebnis wird angesehen]:**
```
← Zurück | <Titel> · R01 · [Entwurf | fertig | 🔒 versiegelt] | ✎ Stammdaten  👁 Vorschau  ✔ Fertigstellen  ⋯
Unterschriften: Errichter ✔ 16.12.  ·  Betreiber ○ ausstehend [nachholen]
```
- Eine Zeile mit festem Raster. Ab 390 px brechen die Aktionen in eine zweite Zeile um, ohne sich gegeneinander zu verschieben.
- `⋯` enthält: Neuer Stand, Als Word/PDF, Löschen (Gefahr).
- Die Unterschriftenzeile gibt es nur bei Protokollen (siehe 2.6).
- Gilt für alle Editoren: Dokumente (`dokumenteditor.js` Zeile 161), Blockschaltbild (`bsbeditor.js`), Plan (`planeditor.js`). Beim Plan entfallen Unterschriften und Fertigstellen.

### 2.4 D2 – Stammdaten im Dokument ändern

**Ausgangslage:** Jedes Dokument hat `kopf` als Momentaufnahme (`kopfVon(a, auftrag, art)`). Das Blockschaltbild nutzt den Kopf im Schriftfeld.

**Festlegung [Auftraggeber]:**
- „✎ Stammdaten“ öffnet ein Popup **nur mit den Feldern, die im Dokument vorkommen** (Kunde/Betreiber, Objekt und Anschrift, Anlage/Anlagennummer, Errichter, Ansprechpartner, Datum …). Je Feld:
  ```
  Feld            Im Dokument          Stammdaten          Übernehmen
  Betreiber       Stadt Musterhausen   Gemeinde Musterh.   (●) nur hier ( ) in Anlage/IBN
  ```
- „nur hier“ ändert `d.kopf`. „in Anlage/IBN“ schreibt zusätzlich in den Stammdatensatz, mit Rückfrage, wenn der Wert dort inzwischen anders ist:
  - Kunde und Objekt direkt (Stammdaten sind von 1.0 ausgenommen);
  - Anlagendaten nur in den Entwurf des Vorgangs, aus dem das Dokument stammt (IBN, Einsatz). Ohne Vorgang ist die Spalte für Anlagenfelder gesperrt, mit Hinweis „Änderung an der Anlage nur über einen Vorgang“.
- Haken „abweichende Werte an der Anlage als Auswahl merken“ (Vorgabe an).
  - Gemerkte Werte stehen als `kv_<id>` an der Anlage: `{ feld, wert, ts, von }`, ein Feld je Eintrag.
  - Im Popup lassen sie sich je Feld wieder auswählen. Beim Erzeugen eines neuen Dokuments werden sie **nicht** automatisch eingesetzt [Claude].
- Funktioniert auch ohne IBN, direkt an der Anlage [Auftraggeber].
- Änderung an einem unterschriebenen Dokument → 2.6 (Revision oder Unterschriften verwerfen).

**Tests:** Browser: Popup zeigt nur Felder des Dokuments. „nur hier“ ändert die Anlage nicht. „in Anlage“ ändert sie. Gemerkter Wert ist beim nächsten Öffnen wählbar.

### 2.5 D3/D4 – Verzeichnisse: alles sichtbar, Zeilen verschieben und sortieren

**Festlegung:**
- **Aufbau [Auftraggeber]:** Meldegruppen- und Geräteverzeichnis haben oben den Bereich **„Angaben“**, unten die **Protokollansicht**.
  - Im Bereich „Angaben“ steht jede Zeile als bearbeitbare Zeile in einem festen Raster, mit Hinzufügen, Löschen, Ziehgriff ⠿, ▲/▼ und Sortieren nach Spalte (Kopf anklicken; einmal auf-, zweimal absteigend, dreimal Originalreihenfolge).
  - Die Protokollansicht nutzt die volle Breite. Die Spalten bekommen feste Anteile und brechen den Text um, statt zu rollen. Nur am Handy rollt die Tabelle in ihrem Rahmen (wie A6 vom 14.12.).
- **D4:** Verschieben und Sortieren gilt für alle Tabellenblöcke der Dokumente, nicht nur für Verzeichnisse. Leerzeilen (1.9) lassen sich mitverschieben. Ziehen am Handy: langer Druck 400 ms.
- Die Reihenfolge wird im Dokument gespeichert (`bloecke[].zeilen`). „Aus Anlage neu einlesen“ fragt, ob die Handreihenfolge erhalten bleiben soll.

**Tests:** Browser: Zeile ziehen, Reihenfolge in Vorschau und PDF gleich. Sortieren nach MG. Bei 1280 px keine waagerechte Rollleiste im Meldegruppenverzeichnis mit 8 Spalten.

### 2.6 E – Abschluss, Unterschrift, Siegel, Rechte

**Ausgangslage:**
- `signatur.js` speichert seit 1.7.0 Striche (kein Bild, kein `toDataURL`), Hash über Striche, Dokument-Prüfsumme (`dokHash`), Zeit und Gerät.
- Beim Abschluss einer IBN schreibt `ibn.js` Zeile 422 `protokoll: ibnHtml(p)` (altes HTML aus `protokoll.js`, ohne Unterschrift) und zeigt es in einem `iframe` (Zeile 431).
- Unabhängig davon gibt es das unterschreibbare Dokument `ibnprotokoll` (`dokument.js`).

**Festlegungen:**
1. **Kein gesondertes Abschlussprotokoll [Auftraggeber]:**
   - Beim Abschluss einer IBN entfällt das Erzeugen von `ibnHtml`.
   - Gibt es zur IBN ein Dokument `ibnprotokoll` (`pruefung = p.id`), wird es verwendet. Ist es nicht fertig, fragt der Abschluss „Inbetriebnahmeprotokoll fertigstellen und unterschreiben?“.
   - Gibt es keins, fragt der Abschluss „Inbetriebnahmeprotokoll jetzt anfertigen?“ → [Anfertigen] öffnet den Editor mit Unterschrift im Rahmen der IBN · [Später] (Abschluss ohne Protokoll; Hinweis in der Abschluss-Checkliste).
   - Ist eins vorhanden, kann zusätzlich „Neues anfertigen“ gewählt werden (dann neuer Stand R+1).
   - Ältere IBN mit `p.protokoll` zeigen es weiter schreibgeschützt an.
   - **Zwei Geräte offline [Claude, Builder-Check]:** Haben zwei Geräte offline je ein `ibnprotokoll` zur selben IBN angefertigt, wird das zweite beim Abgleich zu **R02** desselben Dokuments; R01 bleibt unter „Frühere Fassungen“. Jede Fassung behält ihre eigenen, zu ihrem Siegel passenden Unterschriften. P4 (Revision der Prüfdaten) bleibt davon getrennt.
   - Betroffene Stellen: `ibn.js` (Abschluss, Zeilen 381, 422, 431, 440), `protokoll.js` › `ibnHtml` (bleibt nur für alte Daten), `dokstand.js`.
2. **Unterschrift beim Fertigstellen:**
   - Fertigstellen eines **Protokolls** fragt nach der Unterschrift. Protokolle sind: Inbetriebnahme-, Schallmess-, Übergabe-, Unterweisungs-, Abnahmeprotokoll, Mängelbericht und freie Dokumente mit Unterschriftsblock.
   - **Nicht** bei Meldegruppen- und Geräteverzeichnis, Steuermatrix, Blockschaltbild, Plan [Auftraggeber].
   - Abschluss der Inbetriebnahme fragt ebenfalls (über 1.).
   - **Wartung und Inspektion [Auftraggeber]:** Das Prüfprotokoll wird beim Abschluss ebenfalls als **Dokument** abgelegt (neue Dokumentart `pruefprotokoll`, erzeugt aus den Daten von `pruefungHtml`) und bekommt Siegel, zweistufige Unterschrift, Nachholen und PDF wie alle Protokolle. Heute steht es nur als HTML in `p.protokoll` an der Prüfung (`pruefung.js` Z. 553, 573); die Unterschriften liegen in `p.unterschriften`.
     - Neue Abschlüsse schreiben das Dokument. `p.protokoll` alter Prüfungen bleibt lesbar.
     - Storno und Revision einer Prüfung (`storno_pruefen`, `revision_regeln`) erzeugen einen neuen Stand des Dokuments (R+1), statt `p.protokoll` zu ersetzen.
     - P4 (zweiter Abschluss) erzeugt dann ebenfalls einen neuen Stand. Die Regel „kein `protokoll` an abgeschlossenen Prüfungen außer mit `protokoll_neu`“ aus P4 wird auf das Dokument übertragen. Das ist im Plan von Schritt 5 abzustimmen.
3. **Zweistufig [Auftraggeber]:**
   - Fertigstellen **versiegelt** das Dokument: `siegel = { h: dokHash(inhalt), ts, von }`.
   - Danach kann jede vorgesehene Rolle (Errichter, Betreiber/Kunde …) einzeln unterschreiben, auch später und auf einem anderen Gerät („nachholen“), solange `dokHash(inhalt) === siegel.h`.
   - **PDF [Auftraggeber]:** Fertigstellen legt das PDF wie heute an der Anlage ab (`dokumenteditor.js` Z. 224–236). Nach **jeder** nachgeholten Unterschrift wird es neu erzeugt und **ersetzt** das vorige; der Verlauf nennt, wer wann unterschrieben hat. Das automatische Fertigstellen beim Auftragsabschluss versiegelt ohne Unterschrift, die Unterschriften werden nachgeholt.
   - Jede Unterschrift wird an `siegel.h` gebunden (`signaturBinden`).
   - Unterschriften liegen je Rolle in einem eigenen Feld `us_<rolle>`, damit zwei Geräte offline verschiedene Rollen unterschreiben können.
4. **Änderung nach Unterschrift [Auftraggeber]:** Will jemand ein versiegeltes Dokument ändern (Inhalt, Stammdaten-Popup, Tabelle), fragt ein Dialog (Gefahr-Dialog, Fokus auf Abbrechen):
   - **„Revision anlegen“**: Das Dokument wird R+1 als Entwurf. Die bisherige Fassung bleibt mit ihren Unterschriften unter „Frühere Fassungen“ (vorhandene Mechanik `revisionen`/`neuerStand`).
   - **„Ändern, Unterschriften werden ungültig“**: Siegel und Unterschriften werden entfernt, im Verlauf vermerkt.
   - **Abbrechen.**

   Unterschriften, deren Hash nicht mehr passt (z. B. durch Abgleich), erscheinen als „ungültig – Dokument geändert“, rot, nie als gültig.
5. **Unterschriftenfeld in der App [Auftraggeber, 16.12.]:**
   - Beim Einholen einer Unterschrift auf dem Handy (Android-App, auch Browser am Handy) erscheint das Feld **im Querformat** und füllt den **größten Teil des Bildschirms** (mindestens 90 % Breite, die verfügbare Höhe abzüglich Name, Rolle und Schaltflächen „Löschen“, „Übernehmen“).
   - Umsetzung:
     - Vollbild-Ansicht für die Unterschrift (`requestFullscreen`) mit `screen.orientation.lock('landscape')`. Danach wird die Ausrichtung wieder freigegeben.
     - Wo das Sperren nicht geht (manche WebViews), wird das Feld um 90° gedreht dargestellt; die Striche werden in Feldkoordinaten zurückgerechnet. Dazu kommt der Hinweis „Handy quer halten“.
     - In der Android-App (`pruefbuch-android`) kann ein kleiner Zusatz nötig sein, damit die Activity die Ausrichtung freigibt (`requestedOrientation`/Bridge). Dafür gibt es einen eigenen PR im App-Repository, der hier genannt wird.
   - Die Striche bleiben relativ (0…1, `signatur.js`), damit Hoch- und Querformat dasselbe Ergebnis liefern.
   - Test: Browser mit Handy-Viewport 390 × 844 → Unterschriftsdialog belegt mindestens 90 % der Breite der gedrehten Fläche; Striche relativ korrekt.
6. **Schutz der Unterschrift:**
   - Die Anzeige bleibt ein Inline-SVG-Pfad, nicht auswählbar (`user-select: none`, `pointer-events: none`, kein Kontextmenü „Bild speichern“).
   - Im PDF wird sie in die Seite gezeichnet, nicht als eigenes Bildobjekt angehängt.
   - Ein Bildschirmfoto lässt sich technisch nicht verhindern. Den Schutz liefert die Bindung an den Inhalt (Hash).
7. **Rechte [Auftraggeber: Ansehen darf jeder]:** Neuer Abschnitt „Dokumente“ in der Rechteverwaltung (Einstellungen › Benutzer, Rollen und Einzelrechte wie `taetig`):

   | Recht | Vorgabe |
   |---|---|
   | ansehen | alle |
   | bearbeiten/erstellen | Techniker, Projektleiter, Admin |
   | unterschreiben (Errichter) | Techniker, Projektleiter, Admin |
   | Kunde unterschreiben lassen | Techniker, Projektleiter, Admin (am eigenen Gerät) |
   | Siegel aufheben/Revision | Projektleiter, Admin, Ersteller des Dokuments |
   | löschen | Projektleiter, Admin |

   Der Server prüft „Siegel aufheben“ und „löschen“ in `zusammenfuehren` (Datenart `dokument`). Er lehnt Änderungen an versiegelten Inhalten ohne Recht mit 403 ab. Neue Unterschriften `us_<rolle>` nimmt er nur an, wenn ihr Hash zum Siegel passt.

**Tests:**
- Node: `tests/signatur_test.mjs` (Siegel, Nachholen, Ungültig nach Änderung).
- Server: `tests/server_test_dokumente.py` (versiegelt ändern ohne Recht → 403; zwei Geräte unterschreiben offline verschiedene Rollen → beide gültig; Unterschrift mit falschem Hash → abgelehnt).
- Browser: IBN abschließen mit/ohne vorhandenes Protokoll; Änderung nach Unterschrift → Revision.

### 2.7 Checkliste „Abnahme & Aufschaltung“

**Festlegung [Auftraggeber]:**
- Der Abschnitt entfällt im Inbetriebnahmeprotokoll (`dokument.js` Zeile 66).
- In der IBN steht er als eigene Karte **oben** auf der Übersicht, „Abnahme & Aufschaltung – n von m erledigt“. Die Punkte sind direkt abhakbar (Daten wie bisher) und bilden eine Übersicht für Techniker und Kunde.
- Druck/PDF ist nur auf Wunsch über die Karte möglich („Liste drucken“), nicht Teil eines Protokolls.

---

## Schritt 3 – Steuergruppen und Steuermatrix

Erst **P2** (`feature/steuergruppen-abgleich`) nach dem Entwurf vom 15.12. (unverändert), dann `feature/steuermatrix`.

### 3.1 B1 – Steuergruppen in Anlagentechnik als Karten

- Je Steuergruppe eine Karte im festen Raster:
  - Kopf: Name · Art · Anzahl;
  - Zeile „ausgelöst durch“: Kurzfassung aus der Steuermatrix, z. B. „MG 4–9, 12 (2-Melder) · ÜE“;
  - Anschluss/Kontakt;
  - Orte eingeklappt.
- Klick auf die Karte bearbeitet (1.3). Am Desktop zwei bis drei Spalten, am Handy eine.
- Aktionen am Kartenfuß: Bearbeiten, Steuermatrix, Löschen (Gefahr).

### 3.2 B2 – Steuergruppen in der Prüfung kürzer

- Je Gruppe eine Zeile: Name · Anzahl · Ergebnis-Combobox (2.2) für alle Einheiten zusammen · ⌄.
- Erst ⌄ klappt die Einheiten einzeln auf (Ergebnis je Einheit wie bisher, Gesamt = schlechtestes, `fach.js` Zeile 472).
- Oben „Alle offenen Gruppen i. O.“ (ohne Gefahr, Enter erlaubt).
- Die funktionale Kette bleibt am Listenende.

### 3.3 B3 – Steuermatrix

**Ablauf [Auftraggeber, Skizze bestätigt, mit Bereichsfeldern]:**
```
[Steuermatrix]  ＋ Zuordnung      Ansicht: Liste | Matrix
① Steuerungen wählen   ☑ Sirenen OG  ☑ Blitzleuchte  ☐ RWA …   (Suche, Filter Art)
② Auslöser             Art: [Meldegruppe ▾]
                       Meldegruppen: [4] [5] [12]  ＋ Meldegruppe
                       Bereiche:     [101] bis [115]   ＋ Bereich
                       Bedingung: (●) jeder Melder  ( ) 2-Melder-Abhängigkeit  ( ) 2-Gruppen-Abhängigkeit
③ [Übernehmen]
```
- **Auslöserarten:**
  - Meldegruppe (einzeln und Bereiche);
  - Bereich/Teilbereich der Anlage (aus `bereiche.js`, auch Unterbereiche);
  - Alarmierungsbereich;
  - Eingang;
  - Extern;
  - Störung (allgemein, Netz/Akku);
  - ÜE ausgelöst;
  - Bedienfeld/Taste;
  - Tag/Nacht;
  - Verzögerungsebene.

  Mehrere Auslöser für dieselben Steuerungen = mehrere Zuordnungen (ODER).
- **Herkunft der Auslöser [Claude, Builder-Check]:**
  - Meldegruppen und Bereiche gibt es schon.
  - Für Eingang, Extern, Alarmierungsbereich, Verzögerungsebene und Bedienfeld/Taste gibt es heute keine Datensätze. Bis ein Import sie liefert (Schritt 4), trägt man sie in der Zuordnung als **Nummer + Text** ein (`frei: [{ nr, text }]`, je Eintrag ein Feld per „＋“).
  - Nach einem Import stehen sie als Auswahlliste `aus_<art>_<nr>` an der Anlage (ein Feld je Auslöser) zur Verfügung. Frei eingetragene Auslöser mit gleicher Art und Nummer werden dann automatisch als dieselben erkannt.
  - Gilt für alle Hersteller.
- **Meldegruppenbereiche [Auftraggeber]:** Die Schaltfläche „＋ Bereich“ fügt je Bereich ein Paar Felder „von“/„bis“ hinzu, „＋ Meldegruppe“ ein Einzelfeld. Keine Komma-Listen. Unbekannte Gruppen werden am Feld markiert, aber gespeichert.
- **Speicherung:** je Zuordnung ein Feld `sm_<id>` an der Anlage bzw. als `el_sm_<id>` im IBN-Entwurf. Inhalt: `{ steuer: [steuerIds], art, mg: [n], bereiche: [{ von, bis }], refs: [ids], bedingung, bem }`.
  - Steuerungen werden über die Ids aus P2 (`steuerId`) referenziert.
  - Die IBN übernimmt `el_sm_*` beim Abschluss wie andere Listen.
- **Ansichten:**
  - **Liste:** je Steuergruppe „ausgelöst durch …“, Zuordnungen bearbeiten/löschen.
  - **Matrix [Auftraggeber]:** eine **neue** Matrix ersetzt die heutige Klick-Matrix (`anlage.js` Z. 608–660, `a.matrix`, Bedingungen `s.bed`).
    - Optisch ähnlich der alten Steuermatrix und der Melder-Matrix: festes Raster, Kopf fixiert, waagerecht rollbar mit Laufleiste, Trennlinien in 5er-Schritten.
    - Zeilen: Steuergruppen. Spalten: Auslöser, Meldegruppen einzeln wie bisher; andere Auslöser als eigene Spalten am rechten Rand.
    - Zellen: „●“, „2M“, „2G“.
    - Klick auf eine Zelle öffnet die Zuordnung (kein Umschalten per Klick).
  - **„Auslösung simulieren“ [Auftraggeber]** bleibt erhalten und arbeitet auf den neuen Zuordnungen: Meldegruppen/Melder bzw. andere Auslöser anklicken → die Steuergruppen, die auslösen würden, werden hervorgehoben; bei 2M/2G erst ab dem zweiten Melder bzw. der zweiten Gruppe.
  - **Alte Daten:** `a.matrix` und `s.bed` werden nicht mehr bearbeitet. Gibt es an einer Anlage noch keine `sm_*`, aber `a.matrix`, zeigt die Matrix diese Zuordnungen grau als „aus alter Matrix“ an. Ein Klick „übernehmen“ legt daraus `sm_*` an (Bedingung jeder Melder, ODER-Bedingungen 1:1, andere Bedingungen als Bemerkung). Keine automatische Migration. [Claude]
  - **Bedingungen:** jeder Melder · 2-Melder · 2-Gruppen; dazu optional „Verzögerung (s)“ je Zuordnung (aus der alten Matrix bekannt, in der Praxis üblich). UND und „k aus n“ der alten Matrix entfallen. [Claude – auf Wunsch nachrüstbar]
- **Zwei Orte [Auftraggeber]:** Reiter „Steuermatrix“ in Anlagentechnik (Ansicht und Simulation an der Anlage; Bearbeiten im Vorgang nach 1.0, in der IBN und im Einsatz „Anlagenänderung“ derselbe Reiter mit Bearbeiten) und Dokumentart „Steuermatrix“ (Dokumentation).
  - Das Dokument übernimmt beim Erzeugen den aktuellen Stand als Tabelle: Steuergruppe, Art, Anzahl, Auslösung durch, Bedingung, Anschluss, Kontakt, Bemerkung.
  - „Neu einlesen“ aktualisiert ihn.
  - Kein Unterschriftsblock.
- **Altfeld `durch`** an der Steuergruppe (Freitext) wird weiter angezeigt, wenn keine Zuordnung existiert. Keine Migration.
- Die Gegenüberstellung aus P2 legt **keine** Zuordnungen an (Exporte enthalten keine Kriterien).

**Tests:**
- Node `tests/steuermatrix_test.mjs`:
  - Bereiche ausdehnen;
  - Matrix-Spalten zusammenfassen („4,5,6,7“ → „4–7“);
  - Kurzfassung je Gruppe;
  - Abgleich zweier Geräte (je Feld `sm_`).
- Browser: Zuordnung anlegen mit zwei Steuerungen, einem Bereich, 2-Melder → Matrix zeigt „2M“ in beiden Zeilen; Dokument Steuermatrix enthält beide.

### 3.4 B4 – Übertragungseinrichtung: übertragene Meldungen

**Festlegung:**
- Beim Anlegen/Bearbeiten einer ÜE (Feuerwehrperipherie „Übertragungseinrichtung“) gibt es den Block „Übertragene Meldungen“.
  - Vorschläge als Schaltflächen: Brand/Feuer · Störung · Abschaltung/Revision · Sabotage.
  - „＋ Meldung“ für eigene Texte.
  - Je Meldung ein eigenes Feld.
- **Jede Meldung wird eine Steuerung** (Steuergruppe, Art „ÜE-Meldung“, Verweis `ue: <Geräte-Id>`, Name „ÜE <Name>: <Meldung>“). Wird eine Meldung entfernt, fragt das Programm, ob die Steuerung gelöscht werden soll (Gefahr).
- **Zusammenführen:** Mehrere ÜE-Steuerungen lassen sich wählen und zu einer Steuergruppe zusammenführen, z. B. „Störung + Abschaltung“ auf einem Kontakt. Die Meldungen bleiben in der Gruppe einzeln aufgeführt.
- **Import:** Steuerungen mit BMZ-Subtyp „Hauptmelder“ oder einem Text, der eine ÜE erkennen lässt („ÜE“, „TUE“, „Hauptmelder“, „… zu <Leitstelle/Firma>“ bei Störung/Abschaltung), werden in der P2-Gegenüberstellung als „ÜE-Meldung“ vorgeschlagen. Zuordnung zur ÜE per Auswahl. Nichts wird automatisch angelegt (Vorgabe 15.12.).
- Die Steuermatrix kennt die Auslöserart „ÜE ausgelöst“, und die ÜE-Meldung „Brand“ bekommt beim Anlegen die Vorgabe-Zuordnung „alle Meldegruppen, jeder Melder“ (änderbar). [Claude]

**Tests:** Node: ÜE mit drei Meldungen → drei Steuerungen; zwei zusammenführen → eine Gruppe mit zwei Meldungen. Import-Vorschlag erkennt „Hauptmelder Feuer zu …“.

---

## Schritt 4 – Importe (`feature/import-datacenter`, P3 `docs/wiki-import`)

### 4.1 F1 – Hekatron Integral DataCenter „Daten / BMZ-Elemente“

**Formate [Auftraggeber: beides möglich]:** derselbe Inhalt als
- CSV (UTF-8 mit BOM, `;`, CRLF),
- TXT (UTF-16 LE, Tabulator),
- XLSX (ein Blatt).

Erkennung am Inhalt: erste Zeile „Daten / BMZ-Elemente“, Kopfzeile beginnt mit `Typ;Subtyp;BMZ Sub-Typ;Überwacht;Nr;SubNr;Kundentext`. Die Spalten werden über ihren Namen gefunden, nicht über die Position. Die reine Übersicht „Daten / Info / Summe“ wird mit dem Hinweis „nur Mengenübersicht – bitte ‚Daten › BMZ-Elemente‘ exportieren“ abgewiesen.

**Verwendete Spalten (Beispiel vom 16.12.2026, 426 Zeilen):**

| Typ (Spalte „Typ“) | Ergebnis im Programm | Spalten |
|---|---|---|
| Meldergruppe ohne SubNr | Meldegruppe | Nr = MG, Kundentext = Text, BMZ Sub-Typ (Handfeuermelder/automatischer Melder) = Art, Ring (auch „1,4“ = mehrere Ringe) |
| Meldergruppe mit SubNr | Melder + Ringteilnehmer | MG/SubNr, Subtyp → Meldertyp (DKM → Handmelder, Mehrkriterien → Multi), Hardware → Artikel/Typ, Ring, **Ring Position = Top-Adresse (Topologie sicher)**, Kundentext ohne führendes „*“ |
| Steuerung | Steuerung → P2-Vorschlag | Nr, Kundentext, BMZ Sub-Typ (Hauptmelder → ÜE-Vorschlag, Hauptsirene → Signalgeber-Gruppe), Überwacht, BMZ Modul + Modul Position + Anschluß (Anschluss an der Zentrale) bzw. Ring + Ring Position (am Ring), Anzahl |
| Modul | Ringteilnehmer Rolle Modul | Hardware (BX-IOM, BX-REL4, BX-OI3, BX-AIM), Ring, Ring Position; Kundentext „# E: 1101 \| S: 1100“ → verknüpfte Eingänge/Steuerungen |
| Eingang | Eingang (am Modul oder als Ringteilnehmer, z. B. Amok-Taster MCP-535X) | Nr, Kundentext, Hardware, Ring/Ring Position, Angeschlossen an Modul, Modul-Anschluß |
| Extern | Auslöser „Extern“ für die Steuermatrix | Nr, Kundentext |
| Alarmierungsbereich, Verzögerungsebene | Auslöser für die Steuermatrix | Nr, BMZ Sub-Typ |
| Teilzentrale | **Zentralentyp**-Vorschlag (1.8) | Hardware („Integral EvoxX MF - B8-SCU-C“), Nr |
| Bedienfeld | Zentralenbestandteil | Hardware, Kundentext (Ort) |
| Feuerwehrbedienfeld | Feuerwehrperipherie (FAT/FBF) | Hardware („B3 FAT“, „Ifam FBF 2001/2003“) |
| Batterie | **Akku der Zentrale** (A4) | Hardware „Akku M 2 x 44Ah“ → Anzahl 2, Kapazität 44 Ah |
| Ring | Ring je Zentrale | Nr, BMZ Modul/Anschluß |
| Netz, Stromversorgung | Info der Zentrale (Kundentext der Netzstörung) | – |

**Bewusst ignoriert:** P-Indikator, Alarmzwischenspeicher, Nacht, Tag, Intervention, CAD, PA, Proj., Text (Prüfstatus des Projektierungswerkzeugs), Teilzentrale bei nur einer Zentrale. Was nicht zugeordnet wird, landet in `info` (1.6).

**Unklar (beim Testen beobachten):**
- **Sockel-Sirene:** im Beispiel leer. Ist sie gesetzt, entsteht ein Stapel Melder + Signalgeber. Format vermutet „Ja“/Typ.
- **Ring Position bei Gruppenzeilen** mit mehreren Ringen: nur informativ, maßgeblich sind die Melderzeilen.
- **„Anschluß“ bei Meldergruppen** ist der DXI-Anschluss, nicht der Ring. Er wird nicht verwendet.
- **Bedienfelder 60101–60103 ohne Hardware:** vermutlich interne Anzeigen der MCU. Sie werden ignoriert, wenn weder Hardware noch Kundentext vorhanden ist.

### 4.2 F1 – Integral-Teilnehmerdaten (XML aus „Integral Analysis“)

- Dateien „Teilnehmerdaten.xml“ / „Subscriberdata.xml“: Elemente `Melder`, `Ausgang`, `Eingang`, `BxEingang`, `BXHardwareElement`, `MCPX`, `McpMelder`, `Cmd533Melder` … mit `SCU`, `LoopNumber`, `TopAddress`, `ElementNumber`, `ArticleNumber`, `SerialNumber`/`DecodedSerialNumber`, `SWRelease`.
- Ergebnis: Ringteilnehmer mit Top-Adresse, Artikel und Seriennummer. Die Rolle ergibt sich aus dem Elementnamen.
- Erkennung am Wurzelelement bzw. an `SlaveeepromData` + `TopAddress`.
- **Zusammenführen mehrerer Dateien [Claude]:** Der Import nimmt mehrere Dateien in einem Schritt an. DataCenter (Gruppen, Steuerungen, Texte) und Teilnehmerdaten (Seriennummer, SW-Stand) werden über (Zentrale, Ring, Top-Adresse/Ring Position) zusammengeführt, sonst über MG/Nr. Widersprüche (verschiedene MG an gleicher Position) werden angezeigt, nicht geraten.

### 4.3 F2 – Steuerungen beim Import vorab anlegen

Läuft über die P2-Gegenüberstellung (Vorschlag in IBN und Anlagentechnik). Neu sind die Quellen DataCenter (Steuerung, Extern, Eingang, Alarmierungsbereich) und die ÜE-Erkennung (3.4). Angelegt wird erst mit „Übernehmen“.

### 4.4 F3 – Topologie bei allen Herstellern

| Hersteller | Topologie | Quelle |
|---|---|---|
| Hekatron | Top-Adresse (`TopAddress`, „Ring Position“, Subscriber-CSV `Z/R/Pos`) | sicher |
| Esser | Kurzadresse/KA (Melderservice „KA“) | sicher |
| Hertek, Notifier | Reihenfolge der Adressen | `topologieSicher: false`, Hinweis wie heute |

Festlegung: Alle Parser setzen `top` bzw. `kurz` am Teilnehmer, wo vorhanden. `ringquelle.js` sortiert schon nach Top → Kurz → Adresse (Rangfolge bleibt). Ein Test je Format prüft die Reihenfolge.

### 4.5 F4 – Artikel zuordnen (alle Hersteller)

- Neue reine Funktion `artikelZuordnen(eintrag, katalog)` in `geraete.js`. Sie vergleicht in dieser Reihenfolge:
  1. Artikelnummer exakt;
  2. Typbezeichnung normalisiert (Groß/klein, Leer- und Bindestriche, Suffixe wie „-05“, „X“);
  3. bekannte Synonyme je Hersteller (Tabelle im Katalog `synonyme`).
- Treffer setzen Hersteller, Typ, Kategorie und VdS-Nr. Kein Treffer: Typ bleibt als Freitext, Kennzeichen „nicht im Katalog“. Kein Raten.
- Gilt für Teilnehmer, Geräte, Netzteile, Akkus, Zentrale und Feuerwehrperipherie aus allen Importen (Esser, Hekatron, Hertek, Notifier).
- Die Melder brauchen dafür die Katalog-Kategorie `melder` (aus F5/F6). Bis dahin trägt Schritt 4 die Typen aus den Beispielexporten (`MTD-533X-05`, `MCP-535X`, `ASD-535-1/3`, `ASD-535-2/4`, BX-Module) mit Herstellerangabe und `vds` leer/„zu prüfen“ ein.

### 4.6 A4 – Akkus beim Import

Batterie/Akku-Angaben aus Importen („Akku M 2 x 44Ah“, Notifier/Esser sinngemäß) belegen Hersteller, Typ, Anzahl und Kapazität des Akkus an der Zentrale bzw. dem Netzteil vor. Die Kapazität aus dem Text wird nur übernommen, wenn sie eindeutig ist („2 x 44Ah“ → 2 × 44 Ah). Ein vorhandener, von Hand eingetragener Akku wird nicht überschrieben.

### 4.7 P3 – Wiki

P3 wie festgelegt, ergänzt um den Abschnitt **„Hekatron Integral: DataCenter › Daten › BMZ-Elemente exportieren“** (CSV, TXT oder XLSX; nicht „Info / Summe“) und um Teilnehmerdaten aus Integral Analysis. Menüpfade nur belegt aus `docs/recherche/2026-12-15-export-herstellersoftware.md` bzw. vom Auftraggeber bestätigt.

**Tests Schritt 4:**
- Node:
  - `tests/importe_datacenter_test.mjs` mit drei erfundenen Dateien gleichen Inhalts → gleiches Ergebnis;
  - Erkennung „Info / Summe“ → Fehlermeldung;
  - Top-Adressen, Steuerungen, Zentrale, Akku;
  - `artikelZuordnen`.
- Server, falls XLSX/XML serverseitig gelesen wird: `tests/importe_integral_test.py`.
- Browser: Import in Anlagentechnik → Gegenüberstellung zeigt Steuerungen und ÜE-Vorschlag.

---

## Schritt 5 – Revision und Blockschaltbild

- **P4** und **P5** wie im Entwurf vom 15.12. festgelegt.
- **D5 zusätzlich zu P5** (`feature/blockschaltbild-frei`):
  - **Reihenfolge per Drag & Drop** im Blatt „Zentrale/Peripherie“: Ein Gerät auf einen anderen Platz der Reihe ziehen ändert die Reihenfolge (`knotenSchieben`). Das freie Ablegen (P5, `pos`) bleibt davon getrennt: Ablegen auf der Reihe = Reihenfolge, Ablegen auf freier Fläche = feste Position. [Claude]
  - Am Handy langer Druck 400 ms.
  - ▲/▼ bleiben.
  - **Mehrere Geräte gleichzeitig anlegen:** Dialog „＋ Geräte“ mit Zeilen (Art, Typ, Anzahl, Name), je Zeile „＋“. „Anzahl n“ legt n Geräte mit fortlaufendem Namen an.

---

## Was dem Builder überlassen bleibt

- Genaue Namen neuer Hilfsfunktionen und Dateien, soweit nicht oben festgelegt.
- Die Liste der Ansichten für 1.1/1.3. Sie ergibt sich aus dem Durchgang über den Code und wird im PR aufgelistet.
- Gestaltung der Karten (B1) und der Combobox innerhalb der bestehenden `app.css`-Sprache.
- Ob DataCenter-XLSX und Integral-XML im Browser (wie die übrigen Parser in `importe.js`) oder am Server (`lib/importe.py`) gelesen werden. Vorgabe: dort, wo es ohne neue Abhängigkeit geht. XLSX liest das Programm heute schon im Browser.

## Offene Punkte beim Auftraggeber

- Ergebnis D1 (Kopf der Editoren) ansehen [Auftraggeber].
- **1.0 bestätigen:** Auslegung „gesperrt, Ändern über laufenden Vorgang oder neuen Einsatz ‚Anlagenänderung‘; Notizen, Pläne, Dokumente, Termine, Vertrags- und Stammdaten ausgenommen; Admin darf mit Vermerk ohne Vorgang korrigieren“.
- F5/F6: Ergebnis der Recherche sichten, danach Einpflegen.
- G2: Wenn der Fehler mit den Testlisten nicht auftritt, braucht es die Liste, bei der er auftrat.

## Abschluss je Schritt

- `AENDERUNGEN.md` (Unveröffentlicht) und `docs/TODO.md` pflegen.
- PR mit Vorlage. `bash tests/alle.sh --browser` grün.
- Testcheckliste für den Auftraggeber im PR.
- Erledigte Punkte im Lastenheft-Text unter `Lastenhefte/` am PC markieren (✔ mit Datum, Teil-Erledigtes mit Vermerk).
