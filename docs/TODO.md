# Aufgaben – BMA Servicebuch (Hauptprogramm)

Wer eine Aufgabe übernimmt, schreibt seinen Namen dahinter und legt einen Branch an (siehe `MITARBEIT.md`).
Größere Aufträge haben ein Lastenheft (Entwurf) und einen Plan unter `docs/superpowers/specs/` bzw. `docs/superpowers/plans/`.

## In Arbeit
- 1.8.0 Stammdaten – fertig, Pull Request `feature/1.8.0-stammdaten` wartet auf Freigabe – **Timon + Claude**

## Geplant
- Test `browser_v14` (Planliste `#plal`, Zeile 193) schlägt in der Gesamtsuite gelegentlich fehl (1 statt 2 Zeilen nach 2,5 s), einzeln stabil – auf ein konkretes Element warten statt fester Wartezeit.
- 1.9.0 Auftrag mit Phasen (inkl. „＋ Neu“ Auftrag/Termin, Dokument-Einzelknöpfe und Revisionsstände, Checklisten Unterweisung/Übergabe) – Entwurf Teil B + B9–B11, Plan `docs/superpowers/plans/2026-12-10-auftragsphasen-1.9.0-plan.md`, umgesetzt in Branch `feature/1.9.0-phasen` (PR wartet auf Freigabe) – **Timon + Claude**
- Checklistenpunkte Unterweisung/Übergabe: Liste des Auftraggebers (ersetzt die Vorgabe aus der Recherche)
- Lagerverwaltung (Lastenheft beim Auftraggeber, noch nicht im Repository)

## Offen / wartet auf Entscheidung
- 1.9.0 Nacharbeiten aus der Abschlussprüfung (gering): „Neuer Stand“ nur am neuesten Stand anbieten · „Anlagendokumentation erstellen“ fragt vor dem Überschreiben von Hand geänderter Entwürfe · Revision behält Telefon/Berechtigungen unterwiesener Personen · Haken „erledigt“ an Serienterminen ohne Rückfrage · Server leitet `anlage` einer Aufgabe aus Phase/Auftrag ab · Ebenenfarbe beim Anzeigen prüfen · veraltete Dateiliste einer Phase nicht in andere Phase schreiben · Termin-Anlage aus der Phase vorbelegen · Umstellung phasen19 in abgeschlossenen Protokollen
- BHE-Symbolliste (liefert der Auftraggeber)
- Notifier-Teilnehmerdaten
- Zwei Geräte schließen offline gleichzeitig eine Prüfung an derselben Anlage ab → Konflikt statt Zusammenführung
