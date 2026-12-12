# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- keine

## Geplant
- Blockschaltbild: Geräte frei mit der Maus verschieben (bisher nur Reihenfolge ▲/▼); Symbole FSD/FSE/Blitzleuchte gegen DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**
- ~~TAB-Zuordnung nach Postleitzahl~~ erledigt (`feature/tab-plz`); offen: Stand der TAB Hameln-Pyrmont/Holzminden (12/2021 oder 2026) klären – **Timon**
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- Lagerverwaltung (Lastenheft beim Auftraggeber, noch nicht im Repository)

## Erledigt
- Blockschaltbild in Blattform mit Klick-Editor, Plan-Editor (Voreinstellungen, Adresse/SN, Zoom), BHE-Symbole, TAB nach PLZ, Reiterleisten mit „Mehr“, Layout ohne Überlappungen – Release 1.11.0 (12.12.2026)
- TAB-Profile in den Checklisten, Checkliste Abnahme & Aufschaltung, aufgeräumte Aufträge, abhängige Auswahllisten, Quellen nur aus Normen – Release 1.10.0 (11.12.2026)
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- ~~BHE-Symbole~~ erledigt: 55 Symbole nachgezeichnet (`feature/bhe-symbole`)
- Notifier-Teilnehmerdaten: keine Beispieldaten vorhanden (Auftraggeber hat keine) – ruht
- Zwei Geräte schließen offline gleichzeitig eine Prüfung an derselben Anlage ab → Konflikt statt Zusammenführung – **Entscheidung nötig**: abgeschlossene Protokolle sind unveränderlich; Vorschlag: zweiter Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte
