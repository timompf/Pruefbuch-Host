# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- Plan zum Auftrag vom 15.12.2026 (offene Punkte, Steuergruppen-Abgleich, Import-Hilfe, Revision, Blockschaltbild, Lager): `docs/superpowers/plans/2026-12-15-offene-punkte-lager-plan.md` – **Claude** (`docs/plan-15-12`)

## Geplant
- **Lastenheft vom 16.12.2026** (Schritte 1–5, nach Merge von PR #38): Entwurf `docs/superpowers/specs/2026-12-16-lastenheft-16-12-design.md`, Plan `docs/superpowers/plans/2026-12-16-lastenheft-16-12-plan.md` – **Claude** (`docs/plan-16-12`). Nimmt P2–P5 des Plans vom 15.12. auf; P6 Lager gestrichen. Rechercheauftrag F5/F6: `docs/recherche/2026-12-16-auftrag-vds-schraner.md` – offen
- Browsertests auf GitHub: `browser_ueberlappung` (Auswahl einer Meldegruppe verschiebt „Auswahl aufheben“ um 10 px bei 390 px), `browser_liste1412`/`browser_liste1312` nur dort rot – prüfen
- Gelöschte Datensätze: Jedes Konto mit Schreibrecht kann sie durch eine Änderung wiederherstellen (bestand schon vor 1.14.0) – Server-Regel nötig
- Aus der Liste vom 13.12.2026 offen: Durchsicht aller übrigen Ansichten auf doppelte Schaltflächen; Prüfer „Zustandswechsel“ auf weitere Ansichten ausdehnen; Entf für einzelne Marker im Plan; Marker-Messwerte beim Start einer Inbetriebnahme in die Messliste übernehmen (bei Bedarf)
- Melderprüfung (Auftrag 13.12.2026, `feature/melderpruefung`): Festlegungen 1–8 in `docs/superpowers/plans/2026-12-13-melderpruefung-plan.md` vom Auftraggeber bestätigen lassen – **Timon**
- **Zwei Geräte schließen offline dieselbe Prüfung ab** (Entscheidung B2, vom Auftraggeber am 12.12.2026 bestätigt): Der zweite Abschluss wird automatisch eine Revision mit den Ergebnissen beider Geräte – eigener Auftrag, noch nicht begonnen
- Liste vom 12.12.2026: vom Auftraggeber am 13.12.2026 beantwortet und umgesetzt (Tab durch alle Felder, Planstand mit Revisionsnummer, Rückfrage zum Fertigstellen der Dokumente, Zusammenfassung im Wartungsprotokoll passt, Meldegruppen am Bereich und „In Inbetriebnahme holen“ als Auswahl). Lage „Doppelboden“ = ZB, entfällt (umgesetzt in `feature/melderpruefung`).
- Blockschaltbild: Geräte frei mit der Maus verschieben (bisher nur Reihenfolge ▲/▼); Symbole FSD/FSE/Blitzleuchte gegen DIN 14034-6 prüfen, sobald die Norm vorliegt – **Timon**
- ~~TAB-Zuordnung nach Postleitzahl~~ erledigt (`feature/tab-plz`); offen: Stand der TAB Hameln-Pyrmont/Holzminden (12/2021 oder 2026) klären – **Timon**
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- ~~Lagerverwaltung~~ vorerst gestrichen (16.12.2026)

## Erledigt
- Liste vom 14.12.2026 (Pakete A–E): Korrekturen, Technikerverwaltung, Mein Bereich mit Pausieren und Zeiten vor Ort, Gerätetypen und Geräteverzeichnis, Inspire-Import und Steuergruppen-Vorschlag – Release 1.14.0 (15.12.2026)
- Liste vom 13.12.2026: Melder-Matrix, Anlagentechnik, Planeditor mit Gerätelisten, Ablage und Messtabelle, Teilnehmerliste je Ring, Felder statt Komma-Listen, Bedienhilfen – Release 1.13.0 (13.12.2026)
- Dokumentation an der Anlage ohne Vorgang, Blockschaltbild Ringe aus vorhandenen Daten, Aufklapplisten am Handy – Release 1.12.1 (13.12.2026)
- Melderprüfung (Klickfolge, Menü, Symbole, Filter, Zusammenfassungen), Liste vom 12.12.2026 mit den Antworten vom 13.12., schlankere GitHub-Tests – Release 1.12.0 (13.12.2026)
- Blockschaltbild in Blattform mit Klick-Editor, Plan-Editor (Voreinstellungen, Adresse/SN, Zoom), BHE-Symbole, TAB nach PLZ, Reiterleisten mit „Mehr“, Layout ohne Überlappungen – Release 1.11.0 (12.12.2026)
- TAB-Profile in den Checklisten, Checkliste Abnahme & Aufschaltung, aufgeräumte Aufträge, abhängige Auswahllisten, Quellen nur aus Normen – Release 1.10.0 (11.12.2026)
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- ~~BHE-Symbole~~ erledigt: 55 Symbole nachgezeichnet (`feature/bhe-symbole`)
- ~~Notifier-Teilnehmerdaten~~ erledigt: Inspire-Export (Zip) und NF-Datenbank mit Steuerungen, Signalgebern und Eingängen (`feature/import-steuergruppen`)
- Paket E, bekannte Grenzen: Steuergruppen-Vorschlag nur beim Import in der Inbetriebnahme; zwei Geräte, die offline denselben Vorschlag freigeben, erzeugen doppelte Steuergruppen; Verweis Netzteil → Modul bricht, wenn ein neuer Import Adresse oder Ring des Moduls ändert
- ~~Zwei Geräte schließen offline dieselbe Prüfung ab~~ entschieden am 12.12.2026 (siehe „Geplant“)
