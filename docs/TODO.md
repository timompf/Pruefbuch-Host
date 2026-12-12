# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- Layout ohne Überlappungen (`fix/layout-ueberlappungen`): Layoutprüfung als Browsertest; Rundgang mit drei Breiten bei Bedarf `python tests/mit_server.py tests/layout_rundgang.py` – **Timon**
- Blockschaltbild in Blattform (PR #16 in `main`; Folge-Branch `feature/blockschaltbild-rueckmeldung`): Rückmeldung vom 11./12.12. eingearbeitet (Peripherie, Symbole, FIBS, Ring ↔ Zentrale, Abschnitte, Logo, Zoom). Offen: Freigabe zum Mergen; freies Verschieben der Geräte mit der Maus (bisher nur Reihenfolge ▲/▼); Symbole FSD/FSE/Blitzleuchte gegen DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**

## Geplant
- ~~TAB-Zuordnung nach Postleitzahl~~ erledigt (`feature/tab-plz`); offen: Stand der TAB Hameln-Pyrmont/Holzminden (12/2021 oder 2026) klären – **Timon**
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- Lagerverwaltung (Lastenheft beim Auftraggeber, noch nicht im Repository)

## Erledigt
- TAB-Profile in den Checklisten, Checkliste Abnahme & Aufschaltung, aufgeräumte Aufträge, abhängige Auswahllisten, Quellen nur aus Normen – Release 1.10.0 (11.12.2026)
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- ~~BHE-Symbole~~ erledigt: 55 Symbole nachgezeichnet (`feature/bhe-symbole`)
- Notifier-Teilnehmerdaten: keine Beispieldaten vorhanden (Auftraggeber hat keine) – ruht
- Zwei Geräte schließen offline gleichzeitig eine Prüfung an derselben Anlage ab → Konflikt statt Zusammenführung – **Entscheidung nötig**: abgeschlossene Protokolle sind unveränderlich; Vorschlag: zweiter Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte
