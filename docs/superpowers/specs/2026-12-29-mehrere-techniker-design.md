# Mehrere Techniker je Auftrag und Anlage, Hauptzuständiger

Stand 29.12.2026. Auftrag des Auftraggebers vom selben Tag; mit ● markiert ist, was dieser Entwurf auslegt (umstellbar).

## Vorgabe
- Einem Auftrag lassen sich mehrere Techniker zuweisen, bei mehreren Anlagen auch jeder Anlage.
- Alle erfassen im Auftrag ihre Zeit. Zeiten, Material und alles andere lassen sich bei Bedarf je Anlage getrennt anzeigen und ausweisen.
- Gibt es für eine Anlage oder den ganzen Auftrag einen Hauptzuständigen, kennzeichnet nur er Stunden und Material als verbucht. Seine eigenen Stunden notiert jeder.

## Daten
- Auftrag `techniker`: Text bei einem, Liste bei mehreren Namen. Neu `hauptzustaendig` (Name).
- Je Anlage ein eigenes Feld `at_<Anlage>` = { anlage, techniker: […], haupt } – so ändern zwei Geräte verschiedene Anlagen ohne Konflikt. Es zählt nur, solange die Anlage zum Auftrag gehört.
- Buchung und Aufgabe: `ohneAnlage: true` = gilt dem ganzen Auftrag. `anlage` bleibt gesetzt (erste Anlage), weil daran die Sichtbarkeit hängt. Berichtseinträge des Auftrags bekommen optional `anlage`.

## Regeln
- **Zugewiesen** ist, wer am Auftrag, an einer seiner Anlagen, als Hauptzuständiger, als Projektleiter oder in einem Schritt steht. Daraus folgen wie bisher Startrecht, Buchen, „Mein Bereich“ und die Sicht auf alle Anlagen des Auftrags.
- ● **„Verbucht“ ist der vorhandene Haken „Nachweis“** (offen / nachgewiesen), keine zweite Marke daneben.
- Hauptzuständig für eine Buchung ist der Hauptzuständige ihrer Anlage **oder** der des ganzen Auftrags. Buchung ohne Anlage: nur der des Auftrags. Gibt es keinen, gelten die bisherigen Regeln.
- Nur er setzt und entfernt den Haken; eine verbuchte Zeile ändert und löscht auch nur er. Der Bericht einer Inbetriebnahme hakt nur ab, wenn ihn ein Hauptzuständiger abschließt.
- **Überholt (Timon, 31.12.2026): Projektleiter und Administrator verbuchen immer; der Schalter entfällt.** Ursprünglich: Projektleiter und Administrator sind nicht ausgenommen („nur dieser“). Vertretung: im Auftrag den Hauptzuständigen umsetzen. Schalter: `HAUPT_VERTRETUNG` in `web/js/zuweisung.js` und `server.py`.
- Durchgesetzt in der Oberfläche und am Server (abgelehnte Änderung unter Konflikte). Umhängen an einen anderen Auftrag oder Schritt und das Zusammenführen von Technikernamen bleiben möglich.
- Stunden: eine Zeile je Tag und Techniker, bei mehreren Anlagen je Tag, Techniker **und Anlage**.

## Oberfläche
- Auftrag bearbeiten › Planung: je Techniker eine Zeile mit Schalter „Hauptzuständig“ und ×, darunter „＋ Techniker“.
- Auftrag › Übersicht › Anlagen: Techniker je Anlage und Knopf „Techniker“ (ab zwei Anlagen, gleiches Recht wie „Bearbeiten“).
- Bericht, Zeiten, Material, Aufgaben: das Auswahlfeld „Anzeigen“ filtert auch nach Anlage.
- Neuer Abschnitt „Je Anlage“ unter Arbeiten (ab zwei Anlagen): je Anlage Techniker, Schritte, Stunden je Techniker, Fahrzeit und km, Material, Aufgaben, Mängel, offene Nachweise; dazu „Gesamter Auftrag“ und Summe. Drucken bzw. PDF.

## Verworfen
- Eine Liste aller Zuweisungen in einem Feld: zwei Geräte überschrieben sich gegenseitig.
- Eine zweite Marke „verbucht“ neben dem Nachweis: zwei Haken je Zeile mit fast gleicher Bedeutung.
