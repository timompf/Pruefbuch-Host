# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- **Liste vom 13.12.2026** (`feature/liste-13-12`): Entwurf freigegeben am 13.12.2026; Tasks 1–7, 9, 10, 14 des Plans `docs/superpowers/plans/2026-12-13-liste-13-12-plan.md` umgesetzt (Melder-Matrix, Anlagentechnik, Plan-Popup, Plausibilität, Prüfpunkte, Blockschaltbild Teil 1, Planeditor-Leiste, Adresszählung, Navigation in den Editoren). **Offen: Tasks 8, 11, 12, 13, 15, 16, 17** (Teilnehmerliste je Ring, Gerätelisten unter dem Plan, Plan unter Dokumente ablegen, Messtabelle unter „Pläne“, Felder statt Komma-Listen, Bedienhilfen, Raster-Prüfer) – Stand und Checkliste im Plan – **Timon** (mit Claude)

## Geplant
- Melderprüfung (Auftrag 13.12.2026, `feature/melderpruefung`): Festlegungen 1–8 in `docs/superpowers/plans/2026-12-13-melderpruefung-plan.md` vom Auftraggeber bestätigen lassen – **Timon**
- **Zwei Geräte schließen offline dieselbe Prüfung ab** (Entscheidung B2, vom Auftraggeber am 12.12.2026 bestätigt): Der zweite Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte – eigener Auftrag, noch nicht begonnen
- Liste vom 12.12.2026: vom Auftraggeber am 13.12.2026 beantwortet und umgesetzt (Tab durch alle Felder, Planstand mit Revisionsnummer, Rückfrage zum Fertigstellen der Dokumente, Zusammenfassung im Wartungsprotokoll passt, Meldegruppen am Bereich und „In Inbetriebnahme holen“ als Auswahl). Lage „Doppelboden“ = ZB, entfällt (umgesetzt in `feature/melderpruefung`).
- Weitere Eingaben als Liste mit Komma (nicht Teil der Rückmeldung, bei Bedarf umstellen): Rollen im Unterschriftenblock eines Dokuments, Schlagworte im Wiki, „Reihenfolge laut Ereignisspeicher“ der Kontrollliste
- Blockschaltbild: Geräte frei mit der Maus verschieben (bisher nur Reihenfolge ▲/▼); Symbole FSD/FSE/Blitzleuchte gegen DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**
- ~~TAB-Zuordnung nach Postleitzahl~~ erledigt (`feature/tab-plz`); offen: Stand der TAB Hameln-Pyrmont/Holzminden (12/2021 oder 2026) klären – **Timon**
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- Lagerverwaltung (Lastenheft beim Auftraggeber, noch nicht im Repository)

## Erledigt
- Dokumentation an der Anlage ohne Vorgang, Blockschaltbild Ringe aus vorhandenen Daten, Aufklapplisten am Handy – Release 1.12.1 (13.12.2026)
- Melderprüfung (Klickfolge, Menü, Symbole, Filter, Zusammenfassungen), Liste vom 12.12.2026 mit den Antworten vom 13.12., schlankere GitHub-Tests – Release 1.12.0 (13.12.2026)
- Blockschaltbild in Blattform mit Klick-Editor, Plan-Editor (Voreinstellungen, Adresse/SN, Zoom), BHE-Symbole, TAB nach PLZ, Reiterleisten mit „Mehr“, Layout ohne Überlappungen – Release 1.11.0 (12.12.2026)
- TAB-Profile in den Checklisten, Checkliste Abnahme & Aufschaltung, aufgeräumte Aufträge, abhängige Auswahllisten, Quellen nur aus Normen – Release 1.10.0 (11.12.2026)
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- ~~BHE-Symbole~~ erledigt: 55 Symbole nachgezeichnet (`feature/bhe-symbole`)
- Notifier-Teilnehmerdaten: keine Beispieldaten vorhanden (Auftraggeber hat keine) – ruht
- ~~Zwei Geräte schließen offline dieselbe Prüfung ab~~ entschieden am 12.12.2026 (siehe „Geplant“)
