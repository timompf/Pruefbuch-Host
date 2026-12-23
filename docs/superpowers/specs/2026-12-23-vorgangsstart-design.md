# Vorgänge starten: Rechte und Schaltflächen an der Anlage

Stand 23.12.2026, mit dem Auftraggeber (Timon) abgestimmt: Startrechte „gefällt mir gut“, Schaltflächen einheitlicher, Menü rechts neben dem Hauptknopf, Monteur darf Wartungen durchführen, alles über die Rechteverwaltung einstellbar.

## Ziel
Alltägliches startet der Techniker selbst, Geplantes nur mit Zuweisung. Die Anlage zeigt höchstens zwei Schaltflächen: was als Nächstes dran ist und „＋ Vorgang“.

## Startrecht je Vorgang
Drei Stände: **selbst**, **nur zugewiesen**, **nein**. Mitgeliefert:

| Vorgang | Monteur | Techniker | Projektleiter |
|---|---|---|---|
| Wartung, Inspektion | selbst | selbst | selbst |
| Meldertausch | nur zugewiesen | selbst | selbst |
| Störungseinsatz | nur zugewiesen | selbst | selbst |
| Anlagenänderung | nein | selbst | selbst |
| Instandsetzung | nur zugewiesen | nur zugewiesen | selbst |
| Inbetriebnahme | nein | nur zugewiesen | selbst |
| Sachverständigenabnahme | nein | nur zugewiesen | selbst |
| Übergabe / Unterweisung | nein | nur zugewiesen | selbst |

Administratoren dürfen alles, Benutzer nichts. Einstellbar je Rolle und je Konto (Benutzer & Rechte › Rechte).

**Zugewiesen** ist, wer im Auftrag als Projektleiter oder Techniker oder in einem Schritt als Techniker eingetragen ist. Ein interner Auftrag zählt nur, wenn dort schon ein anderer Vorgang dieses Technikers liegt (Folgeschritt). Wer Aufträge anlegen darf, weist sich mit dem Auftrag selbst zu. Bei Wartung und Inspektion zählt auch ein offener Termin an der Anlage, in dem der Techniker steht.

## Daten
- `taetig` (Rolle, Konto) sagt wie bisher, was jemand durchführen darf; neu darin `stoerung`, `meldertausch`, `aenderung`. Neue Liste `selbst`: was davon ohne Zuweisung beginnt.
- Bestehende Einstellungen bleiben gültig: Listen ohne `selbst` (Rolle) bzw. mit `taetigV` < 3 (Konto) werden ergänzt – Störung folgt Instandsetzung, Meldertausch folgt Wartung/Inbetriebnahme/Instandsetzung, Anlagenänderung folgt Wartung (so prüfte der Server bisher).
- Regeln doppelt in `web/js/rollenrechte.js` und `server.py`, Gleichstand prüft `tests/rollenrechte_test.mjs`.

## Server
Fehlt die Tätigkeit ganz, lehnt der Server wie bisher ab (403). Fehlt nur die Zuweisung, nimmt er den Vorgang an und setzt `ohne_zuweisung` = { von, zeit }: Offline begonnene Arbeit geht nicht verloren, wenn der Auftrag inzwischen umverteilt wurde. Das Büro sieht das unter Vorgänge › Aufträge und am Auftrag und nimmt es dort zur Kenntnis.

Verworfen: Ablehnen (Arbeit ginge am Gerät verloren) und ein Sperren nur in der Oberfläche ohne Vermerk.

## Oberfläche
- Hauptknopf: laufende Prüfung fortsetzen → zugewiesenen Schritt beginnen bzw. fortsetzen → eigenen offenen Einsatz fortsetzen → „Wartung starten“ → graues Feld „Nichts zugewiesen“. Auswahl in `web/js/startknopf.js` (ohne Imports).
- „＋ Vorgang ▾“ rechts daneben, feste Gruppen und Reihenfolge (Prüfen, Arbeiten, Übergeben, Büro), nur was selbst gestartet werden darf. Läuft eine Prüfung, sind weitere Prüfungen und Anlagenänderungen ausgegraut.
- „＋ Einsatz“ (Vorgänge) und „Meldertausch“ (Prüfungen) an der Anlage entfallen. Alle übrigen Startknöpfe richten sich nach denselben Rechten.
- Anlagenänderung mit neuen oder getauschten Meldern: Hinweis auf Inbetriebnahme bzw. Meldertausch.
