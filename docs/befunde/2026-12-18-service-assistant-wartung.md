# Befunde vom 18.12.2026 – Teil D: Wartung im Service Assistant – was sich für das Prüfbuch übernehmen lässt

Frage des Auftraggebers: Wie wird die Wartung im Service Assistant begonnen und beendet, und was davon könnte das Prüfbuch übernehmen – ohne dem Vorhaben „Auftrag als Kette von Schritten“ im Weg zu stehen, nur als Ergänzung?

Geprüft: Service Assistant v89 (Repository `service-assisstant`, Stand 05.12.2026) lokal gestartet, eine Anlage mit Meldern, Ansteuerungen und Akku angelegt, eine „Wartung und Inspektion“ gestartet, pausiert und über die Abschluss-Checkliste beendet – am PC (1366 px) und in Handybreite (390 px). Dazu die Abschnitte der Anleitung (`README.md`) zu Startfenster und Abschluss-Checkliste.

**Stand 18.12.2026 nach Rückmeldung des Auftraggebers:**
- **Übernehmen:** D1 (Abschluss-Checkliste als Form), D2 (geführtes Startfenster – „gefällt mir sehr gut“), D4 (ÜE-Abfrage).
- **Nicht übernehmen:** D5 (Ergebnis-Knöpfe ✓ · ✗ · – · NP). Die Prüfpunkte der Wartung behalten ihre Auswahlliste; damit entfällt auch der gleichlautende Vorschlag in Teil A Nr. 3.
- **Rückfrage offen:** D3 (Prüfungsleiste als Kopfzeile) – war nicht verständlich beschrieben, siehe Erklärung unten.
- **Entschieden:** Eine Wartung darf auch mit offenen Punkten abgeschlossen werden – nach einem Hinweis auf die normativen Prüfpflichten. Siehe „Abschluss mit offenen Punkten“ unten.
- **Noch nicht einzeln besprochen:** D6–D9; D8 und D9 sind klein und im Plan für Stufe 1 enthalten (Aufgaben 6 und 8), D6 und D7 gehören in den Entwurf für Stufe 2.
- **Neuer Wunsch:** Die Bearbeitung von Vorgängen darf etwas geführter werden – ohne zu übertreiben und ohne alles streng vorzugeben. Siehe „Leichte Führung“ unten.

## Wie die Wartung im Service Assistant läuft

**Beginn**
1. „Prüfung starten“ steht immer oben in der Kopfzeile. Ein Fenster mit Suche (Kunde, Anlage, Hersteller, Typ, Nummer, Objekt) wählt die Anlage; die gerade geöffnete ist vorausgewählt.
2. Danach das **geführte Startfenster** mit Punkten: Angaben (Prüfer, Durchgeführt, Quartal, Grundlage) → Quartal → Wartungsintervall → Übertragungseinrichtung → Prüfung starten.
   - Prüfer und Grundlage sind aus der letzten Prüfung der Anlage vorbelegt.
   - Punkte ohne Entscheidung hakt das Fenster selbst ab („kein Quartal“, „passt“, „keine ÜE“). Im Test ging es nach den Angaben direkt zum letzten Punkt.
   - Angehalten wird nur bei Abweichung: Quartal passt nicht zur Folge; Anlage hat eine ÜE (abgemeldet ja/nein mit Bemerkung).
   - Der letzte Punkt zeigt eine Zusammenfassung und den Satz „Die Zeit läuft ab ‚Prüfung starten‘“. Erst dieser Knopf legt die Prüfung an.

**Während der Prüfung**
- Eine **Prüfungsleiste** unter der Kopfzeile: „Prüfung läuft · Gesamtzeit 0 h 0 min · gespeichert 21:11“ mit Pausieren, Allgemeine Prüfung, Beenden, Abbrechen. Am Handy eine Zeile: „● läuft · 0:00 h [⏸] [Beenden] [⋯]“; der Inhalt beginnt direkt darunter (bei etwa 110 px, im Prüfbuch bei etwa 550 px – Teil A Nr. 1).
- **Eine** Navigation für alle Abschnitte der Prüfung (Übersicht, Allgemeine Prüfung, Akkus, Melder, Ansteuerungen, Mängel, Notizen, Ereignisse, Zusammenfassung).
- Allgemeine Prüfung: je Punkt Knöpfe **✓ · ✗ · – · NP**, dazu „Alle offenen: ✓ In Ordnung“ und „Alle offenen: ⊘ Prüfen nicht möglich“.
- Pausieren wirkt sofort; die Leiste zeigt „pausiert“ und „Fortsetzen“.

**Ende**
1. „Beenden“ öffnet **ein** Fenster, die **Abschluss-Checkliste** (im Test 14 Punkte): Angaben, Quartal, Allgemeine Prüfung, Akkus, Primärleitungen, Prüfzyklus, Inspektionsumfang, Veraltete Melder, Melder kurz vor Ablauf, Mängelkontrolle, Festgestellte Mängel, Notizen zur Anlage, Übertragungseinrichtung, Prüfung beenden.
2. Punkte ohne Entscheidung werden von selbst abgehakt (mit Kurztext wie „keine“, „keine Notizen“); kommende Punkte mit offenen Fragen sind gelb „zu prüfen“; oben ein Fortschrittsbalken. Am Handy füllt das Fenster den Bildschirm, die Punkte stehen als wischbare Leiste oben.
3. Entscheidungen fallen **im Fenster**: Akku „nicht gemessen / entfällt“, „Trotzdem weiter“ bei ungeprüften Primärleitungen, veraltete Melder als Mangel oder Bemerkung, Notizen „lassen / zu Bemerkung / als Mangel“, ÜE wieder angemeldet ja/nein.
4. „→ Akkus“, „Zu den Meldern“ schließen das Fenster und springen an die Stelle; eine Leiste „← Zurück zu …“ führt zurück.
5. Strenge: Die allgemeinen Prüfpunkte brauchen alle ein Ergebnis (notfalls „Prüfen nicht möglich“ mit einem Tipp), jeder Akku eine Angabe. Erst dann geht es weiter.
6. Letzter Punkt: Zusammenfassung (Anlage, Prüfer, Art, Grundlage, Gesamtzeit, Ergebnisse; Lücken rot) und „Prüfung beenden“ – danach archiviert.
7. Danach die **Zusammenfassung** als Seite: Kacheln (Mängel, Bemerkungen, Melder geprüft, Ansteuerungen geprüft, Allgemeine Prüfung, Gesamtzeit), Protokolle – das Gesamtprüfprotokoll ist bereits „abgelegt, Version 1“ –, darunter „Unterschrift: Prüfer [Unterschreiben] · Betreiber [Unterschreiben]“ und „Protokoll bearbeiten“.

## Zum Vergleich: Prüfbuch 1.16.0

- Start: Dialog mit fünf Pflichtfeldern, danach Schritt 1 „Kopfdaten“ mit denselben Feldern (Teil A Nr. 9).
- Während: drei Reiterleisten, großer Pausieren-Knopf, Phasenkarte (A1); Prüfpunkte als Auswahlliste mit neun Werten (A3).
- Ende: Reiter „Abschluss“ (am Handy in „Mehr ▾“), Liste „Noch offen“ als Text, eine Rückfrage, dann der Unterschriftsdialog (A2, A14, A15). Die Prüfung lässt sich mit beliebig vielen offenen Punkten abschließen.
- ÜE: Tabelle „Ab- und Anmeldung“ in den Kopfdaten; keine Rückfrage beim Pausieren oder Abschließen, ob die ÜE wieder angemeldet ist (`pruefung.js:584` prüft nur die Reihenfolge der Zeiten).

## Was sich übernehmen lässt

Alles unten **ergänzt** die Kette – es füllt Stellen, die der Vorschlag aus Teil C offen lässt („ein Abschluss für alle Schritte“, Kopfzeile des Schritts, Start eines Schritts).

| # | Aus dem Service Assistant | Im Prüfbuch wird daraus | passt zu | Stufe |
|---|---|---|---|---|
| D1 | **Abschluss-Checkliste** als ein geführtes Fenster: Punkte, selbst abhaken, nur anhalten wo etwas zu entscheiden ist, Sprung mit Rückkehr, Zusammenfassung, dann beenden | **Die Form für „ein Abschluss für alle Schritte“** (Teil C, Vorschlag 3). Punkte je Schrittart; für die Wartung die Punkte des Service Assistant, neu dazu „Stunden“ und „Nachweis“ (am Gerät · auf Papier · später). Derselbe Rahmen zeigt die Prüfliste beim „Fertig melden“ des Auftrags. | C3, A2, A12, A14, B2 | Rahmen in 1b, Schritte in 2 |
| D2 | **Geführtes Startfenster** mit Vorbelegung aus der letzten Prüfung und Zusammenfassung | Ersetzt den Startdialog **und** die doppelten Kopfdaten. Vorbelegt aus Vertrag, Termin und letzter Wartung – im Normalfall ein Tipp auf „Starten“. Derselbe Rahmen startet andere Schritte (Inbetriebnahme: Zentrale wählen). | A9 | 2 / Paket Wartung |
| D3 | **Prüfungsleiste** „● läuft · 0:42 h [⏸] [Beenden] [⋯]“ und „gespeichert 21:11“ | **Die Kopfzeile des Schritts** aus Teil C: eine Zeile statt Pausieren-Knopf plus Phasenkarte. „gespeichert …“ zeigt, dass nichts verloren geht. | C2, A1 | 2 |
| D4 | **ÜE-Abfrage** bei Start, Pause und Ende (abgemeldet / wieder angemeldet, mit Bemerkung) | Punkt in Start-, Pausen- und Abschlussfenster jedes Schritts an einer Anlage mit ÜE. Schützt davor, mit abgemeldeter ÜE wegzufahren. Die Tabelle in den Kopfdaten füllt sich daraus. | Fehlervermeidung | 2 |
| D5 | **Ergebnis-Knöpfe** ✓ · ✗ · – · NP und „Alle offenen: …“ | Schnellwahl an den Prüfpunkten der Wartung; die übrigen Werte des Prüfbuchs hinter „…“. | A3 | Paket Wartung |
| D6 | **Zusammenfassung nach dem Ende**: Kacheln, Protokoll schon abgelegt, Unterschrift danach als eigene Knöpfe | Seite nach dem Abschluss eines Schritts. Unterschrift nach dem Abschließen und freiwillig – deckt sich mit dem Papierweg. | A15, C4 | 2 |
| D7 | **Notizen beim Beenden**: je Notiz „lassen · zu Bemerkung · als Mangel“ | Punkt im Abschlussfenster. Passt zur Vorgabe, dass Notizen und Mängel zum Auftrag gehören. | A13 | 2 |
| D8 | **„Prüfung starten“ immer erreichbar**, mit Anlagensuche | Knopf „Wartung starten“ in „Heute“ (Mein Bereich) mit derselben Suche. | A5 | 1c |
| D9 | **„← Zurück zu …“** nach einem Sprung aus der Checkliste | Rücksprung aus jeder Stelle, die das Abschlussfenster geöffnet hat (gleiche Regel wie bei den Editoren). | A14 | mit D1 |

### D3 erklärt: eine Zeile statt Knopf und Karte

Heute stehen am Handy über jeder laufenden Wartung ein breiter Knopf und eine Karte:

```
[            ⏸ Pausieren            ]
┌ Wartung  offen ─────────────────────┐
│ 18.12.2026 · Brandmeldeanlage (4711)│
│ [ Protokoll ansehen ]  [⋯]          │
│ [＋ Phase]                           │
│ Musterbau GmbH › Musterbau Halle · … │
└─────────────────────────────────────┘
```

Der Service Assistant zeigt dasselbe in einer Zeile:

```
● Wartung läuft · 0:42 h        [⏸] [Beenden] [⋯]
```

Vorschlag: Diese eine Zeile steht im Prüfbuch oben in jedem Schritt (Wartung, Inbetriebnahme, Einsatz). „Protokoll ansehen“ und alles Seltene liegen unter „⋯“, der Name des Objekts steht schon im Seitentitel. Das spart am Handy etwa ein Viertel des Bildschirms, bevor der Inhalt beginnt.

### Leichte Führung durch einen Vorgang (Wunsch vom 18.12.2026, für den Entwurf Stufe 2)

Führen heißt vorschlagen, nicht sperren:

- **Reihenfolge wird vorgeschlagen:** Die Abschnitte eines Schritts stehen in Arbeitsreihenfolge und sind nummeriert. „Weiter →“ führt zum nächsten Abschnitt, in dem noch etwas offen ist. Jeder Abschnitt bleibt jederzeit direkt erreichbar.
- **„Als Nächstes“** in der Kopfzeile: ein Satz wie „Als Nächstes: Melderprüfung, 3 offen“ – zum Antippen.
- **Fortschritt statt Pflicht:** Je Abschnitt ein Haken oder die Zahl der offenen Punkte. Nichts ist gesperrt, weil etwas davor fehlt.
- **Hinweis statt Sackgasse:** Fehlt eine Voraussetzung („Noch kein Melder im Prüfumfang“), steht dort der Verweis zur passenden Stelle.
- **Geführt mit festen Punkten sind nur Anfang und Ende:** das Startfenster (D2) und der Abschluss (D1) – wie im Service Assistant.

## Was nicht übernommen werden sollte

- **Eigene Prüfungsseite mit Seitenleiste** außerhalb des Auftrags – im Prüfbuch gibt es nur noch die Auftragsansicht; bei der Vertragswartung läuft der interne Auftrag im Hintergrund.
- **Prüfer als Freitext** und **Grundlage zum Ankreuzen** – das Prüfbuch kennt Techniker als Konten und den Vertrag aus der Anlage; „Wartung nach Auftrag“ ergibt sich aus der (seltenen) Zuordnung zu einem Auftrag.
- **Abbrechen als gleichrangiger Knopf** in der Leiste – gehört unter „⋯“.

## Abschluss mit offenen Punkten (entschieden am 18.12.2026)

**Frage war: Wie streng soll der Abschluss einer Wartung sein?** Im Service Assistant braucht jeder allgemeine Prüfpunkt ein Ergebnis und jeder Akku eine Angabe, bevor es weitergeht (mit „Alle offenen: Prüfen nicht möglich“ in einem Tipp). Im Prüfbuch kann man heute mit 53 offenen Punkten abschließen; sie stehen dann als offen im Protokoll. Mein Vorschlag war: die Regel des Service Assistant übernehmen – jede Lücke wird bewusst beantwortet, das Protokoll hat keine stillen Leerstellen.

**Antwort des Auftraggebers:** Eine Wartung mit offenen Punkten darf nach einem Hinweis auf die normativen Prüfpflichten auch geschlossen werden. Die strenge Regel des Service Assistant wird also **nicht** übernommen.

Umsetzung (Paket „Wartung am Handy“ bzw. Stufe 2, zusammen mit dem geführten Abschluss D1):

- Heute steht im Reiter „Abschluss“ „Noch offen: …“ und in der Rückfrage eine Aufzählung; ein Hinweis auf die Prüfpflichten fehlt (`pruefung.js:551`, `prAbschliessen`).
- Neu: Sind Punkte offen, zeigt der Abschluss vor dem Abschließen einen eigenen Hinweis mit der Zahl der offenen Punkte je Abschnitt und zwei Knöpfen: „Zu den offenen Punkten“ und „Trotzdem abschließen“. Ohne offene Punkte erscheint er nicht.
- Vorschlag für den Wortlaut (Normangabe und Text bestätigt der Auftraggeber – Quellen nur aus Normen, siehe `docs/VORGABEN.md`): „7 Prüfpunkte sind noch offen. Die Prüfpflichten nach DIN 14675 und DIN VDE 0833-1 bleiben bestehen: Offene Punkte gelten als nicht geprüft und sind nachzuholen. Im Protokoll stehen sie als offen.“
- Mein Vorschlag dazu: Das Protokoll hält fest, dass mit offenen Punkten abgeschlossen wurde, wer den Hinweis bestätigt hat und wann.
- Meine Auslegung: Die Inspektion nutzt denselben Abschluss und bekommt denselben Hinweis.
