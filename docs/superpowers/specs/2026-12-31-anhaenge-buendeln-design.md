# Alle Unterlagen unter „Anhänge“ – Entwurf (31.12.2026)

Stand: **freigegeben 31.12.2026** (Timon), umgesetzt nach `docs/superpowers/plans/2026-12-31-anhaenge-buendeln-plan.md`. Baut auf `2026-12-30-anhaenge-auftrag-design.md` auf. Bilder liegen beim Auftraggeber (nicht im Repository).

## Wunsch (Timon, 31.12.2026)
- Alles, was im Auftrag hochgeladen wird (Anhänge, Dokumente, Pläne …), steht dort unter „Anhänge“.
- Dasselbe an der Anlage, also ohne Auftrag.
- Dokumente aus einem Auftrag gehen erst zur Anlage über, wenn der Auftrag abgeschlossen ist.
- Gut gegliedert nach Typ, mit Suchfeld im Filter. Weitere sinnvolle Punkte ergänzen.
- Nachtrag 31.12.2026: „Die Dokumente sollen im Auftrag bleiben, bis dieser final beendet und abgeschlossen ist. Vorher braucht sie keiner bei der Anlage sehen. Die zusätzlichen Funktionen sind gut.“
- Nachtrag 31.12.2026: Blockschaltbilder und Übersichtspläne getrennt voneinander.

## Heute
- **Auftrag › Anhänge** zeigt Dateien am Auftrag, an seinen Schritten und Mängeln. Es fehlen: Pläne aus „Pläne“, im Programm erstellte Dokumente, Belege der Lieferscheine. Filter nur nach vier Gruppen, keine Suche.
- **Anlage › Dokumente** hat drei Unterreiter (erstellen, Dateien, Pläne). Dateien aus Aufträgen stehen dort **sofort**, auch Fotos aus laufenden Aufträgen.
- Pläne merken sich nicht, in welchem Auftrag sie hochgeladen wurden.

## Wege
1. **Übergang berechnen (Empfehlung):** Die Datei bleibt, wo sie ist. Die Anlage zeigt sie, sobald der Auftrag abgeschlossen ist. Wird er wieder geöffnet, verschwindet sie dort von selbst wieder. Nichts doppelt, nichts zu übertragen, funktioniert ohne Verbindung.
2. **Beim Abschluss umhängen oder kopieren:** Im Auftrag fehlte danach die Datei, oder sie läge doppelt. Wiederaufnahme und Abschluss ohne Verbindung wären fehleranfällig. Verworfen.
3. **Nur kennzeichnen („aus laufendem Auftrag“):** wenig Aufwand, erfüllt aber den Wunsch nicht. Verworfen.

## Regel für den Übergang
- Herkunft einer Unterlage: `ortVon` aus `loeschregeln.js` / `ort_von` aus `lib/loeschen.py` (bereits auf beiden Seiten gleich). Stand: `stand()` von dort.
  - `laufend` → nur im Auftrag. `zu` → im Auftrag und an der Anlage. Kein Auftrag → an der Anlage.
- Interner Auftrag (z. B. Wartung nach Vertrag): Es zählt der Vorgang, nicht der Auftrag. Das Wartungsprotokoll steht also nach dem Abschluss der Wartung an der Anlage.
- „ganzer Auftrag“ bei mehreren Anlagen: geht zu **jeder** Anlage des Auftrags.
- Abgebrochene Vorgänge ohne Auftrag gelten wie laufende (`stand()`); sie bleiben über den Vorgang erreichbar.
- Ausnahme je Unterlage: Schalter „Bleibt im Auftrag“ (`meta.nurAuftrag` an Dateien, Feld `nurAuftrag` an Plan und Dokument).
  Nie vorbelegt: Ohne Zutun geht nach dem Abschluss alles zur Anlage.
- Neue Fassung einer Unterlage der Anlage im laufenden Auftrag: Die bisherige bleibt an der Anlage gültig, bis der Auftrag abgeschlossen ist.
- Bestand: Was heute aus laufenden Aufträgen an der Anlage steht, steht dort bis zum Abschluss nicht mehr. Damit es niemand vermisst, nennt ein Hinweis den Auftrag mit Anzahl und Knopf „Zum Auftrag“.
- Beim Löschen einer Anlage und bei der Klärung doppelter Anlagen zählen weiterhin **alle** Dateien, auch die aus laufenden Aufträgen.

## Pläne
- Neue Pläne speichern ihren Auftrag (`plan.auftrag`), wenn sie im Auftrag oder in einem seiner Schritte hochgeladen wurden. Vorhandene Pläne ohne diese Angabe bleiben an der Anlage.
- Ein Plan ist **ein** Eintrag, nicht je Seite einer. Wurde er aus einem Anhang ausgewertet, steht nur der Anhang da, mit „Zum Plan“.
- Auftrag › Pläne und die Schritte zeigen die Pläne des Auftrags **und** die der Anlage wie bisher. Anlage › Pläne zeigt Pläne laufender Aufträge erst nach dem Abschluss; der Hinweis steht auch dort.
- Änderungen an einem vorhandenen Plan der Anlage (Marker) wirken wie bisher sofort.

## Oberfläche
**Dieselbe Seite an beiden Stellen** (ein Baustein, `anhaengeui.js`): im Auftrag und als neuer Reiter „Anhänge“ an der Anlage. An der Anlage ersetzt er die Unterreiter „Dateien“ und „Pläne“ unter „Dokumente“; dieser Reiter dient dort nur noch dem Erstellen. Der Reiter „Pläne“ (Plan-Editor) bleibt. Alte Adressen führen weiter zum Ziel.

- **Suchfeld** über Name, Titel, Art, Notiz, Schritt, Anlage, Auftragsnummer und wer hochgeladen hat. Mehrere Wörter grenzen ein, ab 2 Zeichen, Treffer hervorgehoben.
- **Typ als Schalter mit Anzahl:** Alle, Pläne, Übersichtspläne, Blockschaltbilder, Verzeichnisse, Protokolle und Berichte, Unterlagen, Fotos. Es steht nur da, was vorkommt. „Übersichtsplan“ ist dafür eine neue Art, beim Hochladen aus dem Namen vorgeschlagen und auch für Pläne wählbar. Die Zahlen folgen der Suche.
- **„Filter“** öffnet: Schritt (Auftrag) bzw. Herkunft (Anlage: direkt abgelegt, je Auftrag), Anlage (nur bei mehreren), hochgeladen von, Zeitraum, nur nicht Ausgewertetes, ältere Fassungen zeigen. Gesetzte Filter stehen als Text darunter, mit „Zurücksetzen“.
- **Sortieren:** Neueste zuerst, Name, Art. Innerhalb der Gruppen; am Handy im Filterfenster.
- **Zeile:** Dateityp, Name, darunter Art, Schritt bzw. Auftrag, Datum, wer; Stand; eine Schaltfläche; „⋯“. Am Handy öffnet der Name, der Stand steht unter den Angaben, „Auswerten“ und „Zum Plan“ stehen in „⋯“.
- **Fotos** als Kacheln am Ende; beim Ansehen blättern (Pfeile, Pfeiltasten) innerhalb der gefilterten Fotos.
- **Leeres Ergebnis:** „Kein Anhang passt zu …“ mit „Zurücksetzen“.
- Lange Listen: zuerst 100 Einträge (Baustein `suche.js`).

**Ergänzungen (Vorschläge von Claude)**
1. **Unterlagen der Anlage im Auftrag:** eingeklappter Block am Ende, nur zum Nachsehen. Der Techniker findet Laufkarten und Pläne, ohne den Auftrag zu verlassen.
2. **Auswählen:** mehrere Unterlagen zusammen als ZIP herunterladen oder per E-Mail senden (wer senden darf).
3. **Neue Fassung** auch im Auftrag („⋯“ › Neue Fassung), mit Index und Stand wie an der Anlage.
4. **Hinweis auf doppelte Dateien** beim Hochladen (gleicher Name und gleiche Größe): Rückfrage, keine Sperre.
5. **Abschluss des Auftrags** nennt, was zur Anlage übergeht („12 Anhänge gehen zur Anlage, 2 bleiben im Auftrag“) mit Verweis auf die Liste.

An der Anlage bleiben alle bisherigen Möglichkeiten: Angaben, neue Version, ersetzte Fassungen, E-Mail samt Versandnachweis, PDF verkleinern, Löschen und Löschantrag.

## Technik
- `web/js/anhaenge.js` (rein): Gruppen, Suche, Filter, Sortierung, Übergang. Dateien, Pläne und Dokumente werden zu einer gemeinsamen Zeile `{ quelle: 'datei' | 'plan' | 'dokument', … }`.
- `server.py`: `GET dateien?anlage=` liefert je Datei `herkunft` (`auftrag`, `nummer`, `stand`), damit die Anlage auch dann richtig zeigt, wenn der Auftrag auf dem Gerät nicht geladen ist; dazu „ganzer Auftrag“ aller Aufträge dieser Anlage. `nurAuftrag` in `PUT dateien/<id>`, beim Hochladen und in `lib/kopplung.py` (Abgleich der Angaben, `DATEI_META`).
- Der Filter ist **Darstellung, kein Zugriffsschutz:** Wer die Anlage sieht, darf die Datei weiterhin öffnen.
- `bezuege` (Auftrag) um Lieferscheine und PDF fertiger Dokumente ergänzen; die PDF erscheint nicht zusätzlich zum Dokument.

## Nicht enthalten
Suche im Inhalt von Dateien, eigene Ordner, Freigabe für Kunden, Umbau der Editoren für Pläne und Dokumente.

## Prüfung
- `anhaenge_test.mjs`: Gruppen, Suche, Filter, Sortierung, Übergang (laufend, abgeschlossen, wieder geöffnet, intern, mehrere Anlagen, „Bleibt im Auftrag“, neue Fassung).
- `server_test_anhaenge.py`: Herkunft, Sicht, ganzer Auftrag, Kopplung. `browser_anhaenge.py` und ein neuer Test für die Anlage: beide Seiten, Handy, Tastatur, ohne Verbindung.
- Danach Design-Critique, Design-Review, Accessibility-Review: hell und dunkel, PC und Handy hoch und quer, 130 % Schrift, sehr breite Schrift.
