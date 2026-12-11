# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- keine

## Geplant
- TAB-Profile (Hannover, Region, Schaumburg, Hameln-Pyrmont, Peine, Braunschweig, Celle, Gifhorn, Hildesheim, Salzgitter, Wolfsburg, Nienburg) in den Checklisten, Checkliste „Abnahme & Aufschaltung“ in der IBN – Entwurf `docs/superpowers/specs/2026-12-11-tab-checklisten-design.md`, Plan `docs/superpowers/plans/2026-12-11-tab-checklisten-plan.md` – umgesetzt in Branch `feature/tab-checklisten`, Pull Request wartet auf Freigabe – **Timon + Claude**
- Aufträge und Vorgänge aufräumen (kompakter Phasenkopf, eine Abschnittsleiste) – Plan `docs/superpowers/plans/2026-12-11-auftrag-oberflaeche-plan.md` – umgesetzt in Branch `feature/auftrag-oberflaeche`, Pull Request wartet auf Freigabe – **Timon + Claude**
- Test `browser_v14` (Planliste `#plal`, Zeile 193) schlägt in der Gesamtsuite gelegentlich fehl (1 statt 2 Zeilen nach 2,5 s), einzeln stabil – auf ein konkretes Element warten statt fester Wartezeit.
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- Lagerverwaltung (Lastenheft beim Auftraggeber, noch nicht im Repository)

## Erledigt
- 1.8.0 Stammdaten, 1.9.0 Auftrag mit Phasen, Katalog-Streichliste – Release 1.9.0 (11.12.2026)

## Offen / wartet auf Entscheidung
- 1.9.0 Nacharbeiten aus der Abschlussprüfung (gering): „Neuer Stand“ nur am neuesten Stand anbieten · „Anlagendokumentation erstellen“ fragt vor dem Überschreiben von Hand geänderter Entwürfe · Revision behält Telefon/Berechtigungen unterwiesener Personen · Haken „erledigt“ an Serienterminen ohne Rückfrage · Server leitet `anlage` einer Aufgabe aus Phase/Auftrag ab · Ebenenfarbe beim Anzeigen prüfen · veraltete Dateiliste einer Phase nicht in andere Phase schreiben · Termin-Anlage aus der Phase vorbelegen · Umstellung phasen19 in abgeschlossenen Protokollen
- BHE-Symbolliste (liefert der Auftraggeber)
- Notifier-Teilnehmerdaten
- Zwei Geräte schließen offline gleichzeitig eine Prüfung an derselben Anlage ab → Konflikt statt Zusammenführung
