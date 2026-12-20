# Entwurf: Navigationsleiste links im Auftrag (20.12.2026)

Wunsch des Auftraggebers (Timon, 20.12.2026): Da jeder Vorgang mindestens einen (internen) Auftrag hat, wandert die Reiterauswahl
der Auftragsseite von oben nach links in eine Navigationsleiste. Je Phase eine Überschrift, darunter ihre Abschnitte; Überschriften
lassen sich einklappen. Entwurfsbilder: Projektordner „vorgangsnavigation“ (`vorschlag-desktop.png`, `vorschlag-handy.png`).

## Ersetzt
Auf der Auftragsseite (`#/auftrag/…`) die drei waagerechten Leisten: Ablaufleiste (Auftrag · Schritte · Abschluss), Unterreiter
(Übersicht/Pläne/Termine bzw. Bericht/Zeiten/Material/Aufgaben) und die Abschnittsleiste einer Phase mit „Mehr“.
Alle anderen Seiten (Anlage, Einstellungen, Vorgänge-Liste …) behalten ihre Reiter.

## Aufbau
- Gruppen in der Reihenfolge der Kette: **Auftrag** (Übersicht, Dokumente*, Pläne, Termine) · **Arbeiten** (Bericht, Zeiten, Material,
  Aufgaben) · je Phase eine Überschrift mit Standzeichen (○ geplant, ● läuft, ◐ pausiert, ✓ fertig, ↻ Revision, – nicht verfügbar)
  und ihren Abschnitten · Schritte ohne Vorgang (geplante Prüfung, Dokumentation, Abschluss) als einzelne Einträge · „＋ Schritt anlegen“.
  (*Dokumente unter „Auftrag“ nur, wenn es keinen Schritt „Dokumentation“ gibt – wie bisher.)
- Kein „Mehr“: die Abschnitte, die bisher unter „Mehr“ standen, folgen grau unter einem Trennstrich.
- **Interner Auftrag mit einem Vorgang** (Wartung, Störung ohne Auftrag): die Phase zuerst (aufgeklappt), dann „Auftrag“
  (Auftragsdaten, Dokumente, Termine) und „Arbeiten“. Die Zeile „Interner Auftrag … · Auftragsdaten · Zeiten …“ entfällt.
- Überschrift: Pfeil klappt auf/zu (`aria-expanded`), der Name öffnet die Gruppe (erster Abschnitt bzw. bisheriges Ziel).
- Aufgeklappt ist die geöffnete Gruppe; was man selbst auf- oder zuklappt, merkt sich das Gerät je Auftrag (`localStorage`).
- Die Leiste läuft mit (sticky), rollt bei Bedarf selbst; die Rollposition bleibt beim Wechsel innerhalb des Auftrags.

## Handy (bis 820 px Breite) – entschieden 20.12.2026: Schublade
- Über dem Inhalt eine Zeile „☰ Phase › Abschnitt“; ☰ öffnet die Leiste als Schublade von links (dunkler Hintergrund).
- Schließen: Tipp auf einen Eintrag, auf den Hintergrund oder Esc; Fokus zurück auf ☰.
- Blättern wie bisher: Wischen und die Leiste „‹ … / … ›“ unten gehen die Einträge der Reihe nach durch (Abschnitte aller Gruppen,
  auch eingeklappter; einzelne Schritte als ein Eintrag).

## Vorgaben
`docs/VORGABEN.md`: „Reiterleisten mit Mehr“ gilt nicht mehr für die Auftragsseite; neue Vorgabe „Navigationsleiste links im Auftrag“.

## Technik
- Reines Modul `web/js/auftragsnav.js` (ohne Imports): Gruppen, Reihenfolge, HTML. Test `tests/auftragsnav_test.mjs`.
- `web/js/ablaufleiste.js`: Bedienung (Klappen, Schublade, Rollposition). `auftrag.js` baut die Leiste statt der drei Leisten.
- Kennungen bleiben für Tests und Sprünge erhalten: `#au-ablauf` (Leiste) mit `a[data-reiter][data-stand]` je Überschrift,
  `#au-reiter` (Abschnitte der geöffneten Gruppe Auftrag/Arbeiten), `#ph-abschnitte a[data-abschnitt]` (Abschnitte der geöffneten Phase), `#al-neu`.
- `wischen.js`, `tasten.js`: nehmen die Einträge der Leiste in Reihenfolge (`a[data-lin]`).
