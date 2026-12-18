# Auftrag als Kette von Schritten, Stufe 1 – Entwurf

Auftraggeber: Timon · Auftrag vom 18.12.2026 · Grundlage: `main` = Release 1.16.0 · Befunde: `docs/befunde/2026-12-18-*.md` (Teil A, B, C) · Plan folgt unter `docs/superpowers/plans/2026-12-18-auftrag-als-kette-stufe1-plan.md`

**Stand: vom Auftraggeber am 18.12.2026 freigegeben**, mit den Antworten im Abschnitt „Antworten des Auftraggebers“ am Ende. Plan: `docs/superpowers/plans/2026-12-18-auftrag-als-kette-stufe1-plan.md`.

## Zweck

Ein Techniker soll beim Kunden mit dem Handy bequem sehen, welche Aufträge er hat und was als Nächstes dran ist, den Auftrag bearbeiten, alles dokumentieren und ihn samt Dokumentation abschließen können. Heute sind die Phasen eines Auftrags eine Liste nach Datum; der Arbeitsauftrag selbst steht nicht in der Übersicht, es gibt kein Fertigmelden, und ein Einsatz lässt sich ohne Unterschrift im Programm nicht abschließen (Teil B: B1, B2, B4, B5, B12–B14; Teil C: C1, C2, C4, C15).

Stufe 1 baut das Gerüst: **Kette, Auftragsblatt, Stand, Fertigmelden, Papierweg, Übersicht**. Wie der Techniker innerhalb eines Schritts erfasst (Tagesliste, Leiste „Foto · Mangel · Notiz“, einheitlicher Abschluss, Arbeitsnachweis im Programm) ist Stufe 2; die Soll-Liste der Dokumentation und das Bereinigen der Phasenarten sind Stufe 3. Beide bekommen eigene Entwürfe.

## Entscheidungen des Auftraggebers (18.12.2026)

1. Die Vorschläge aus Teil B und C sind angenommen (Auftrag als Kette von Schritten, drei Stufen).
2. **Auftrag und Phasen legt das Büro an.**
3. **Nachweise** gibt es auf Papier und wahlweise im Programm.
4. **Zur Abnahme ist eine Dokumentation nötig**; sie kann danach noch eine Revision bekommen.
5. **Nicht jeder Schritt braucht Mängel, Notizen oder Fotos.** Aber alle Mängel, Notizen und Fotos gehören zum selben Auftrag und sind dort über alle Schritte hinweg sichtbar.
6. **Wartungen** laufen in der Regel ohne Auftrag nach Vertrag; die Zuordnung zu einem Auftrag bleibt eine Möglichkeit.

## Ziele

- Der Techniker sieht in jedem Auftrag auf einen Blick: was zu tun ist, wo, wen er anspricht, wo der Auftrag steht und was als Nächstes kommt.
- Das Büro legt mit dem Auftrag die Schritte fest; der Techniker arbeitet sie ab und meldet fertig; das Büro schließt ab.
- Der Stand des Auftrags ergibt sich aus der Arbeit, nicht aus einer Liste, die jemand von Hand umstellt.
- Kein Abschluss erzwingt eine Unterschrift am Gerät.

## Nicht Teil von Stufe 1

- Erfassen im Schritt (Tagesliste, Leiste „＋ Foto · ＋ Mangel · ＋ Notiz“, ein Tagesabschluss), Arbeitsnachweis im Programm, ein gemeinsamer Abschluss für alle Phasenarten → Stufe 2.
- Soll-Liste der Unterlagen je Auftragsart, „An das Büro übergeben“ für die Dokumentation, ein Protokoll je Phase, Zusammenlegen von Abnahme und SV-Begleitung, gemeinsame Personenliste, „Instandsetzung aus Mangel“ → Stufe 3.
- Benachrichtigung aufs Handy, Angebot/Rechnung, Lager.
- Teil A, Paket „Wartung am Handy“ (Prüfpunkte mit Knöpfen, Schrittfolge der Wartung) – eigener Entwurf.

## Was nicht passieren darf

- Der Techniker muss für einen kleinen Auftrag mehr tippen als heute.
- Die Vertragswartung bekommt Auftragsschritte aufgedrängt.
- Bestehende Aufträge, Phasen oder abgeschlossene Protokolle ändern sich oder lassen sich nicht mehr öffnen.
- Das Büro verliert seine freie Statusliste (Angebot erstellt, Material vorhanden …).

## Rahmen

- Regeln aus `CLAUDE.md`: Vanilla-ES-Module ohne Build-Schritt, keine neuen Abhängigkeiten, Ausgabe über `esc()`, alles offline erfassbar, Abgleich je Feld (Listen als ein Feld je Eintrag), testgetrieben, Versionsnummer unverändert.
- `docs/VORGABEN.md`: nur noch die Auftragsansicht; jeder Vorgang hängt an einem Auftrag; Reiterleisten mit „Mehr“; feste Raster; kein Springen; ganze Zeile anklickbar; Startseite „Mein Bereich“; Daten an der Anlage nur über einen Vorgang.
- Migration bestehender Daten ist nicht nötig, solange es keine echte Release-Version gibt (Entscheidung 16.12.2026) – Aufträge ohne Auftragsart müssen trotzdem weiter funktionieren.
- `web/js/app.js` und `web/js/anlage.js` sind große, gemeinsam bearbeitete Dateien: Neues in eigene Module, dort nur die Aufrufe.

## Wege, die erwogen wurden

| Weg | Inhalt | Urteil |
|---|---|---|
| **A – Kette mit vorgeschlagenen Schritten** | Büro wählt eine Auftragsart; sie schlägt die Schritte vor, das Büro streicht oder ergänzt. Die Ansicht zeigt die Schritte als Ablaufleiste in fachlicher Reihenfolge. Daten der Phasen bleiben, wie sie sind. | **Gewählt.** Führt den Techniker, ohne kleine Aufträge in ein Schema zu zwingen; passt zu „das Büro legt an“. |
| B – feste Vorlage je Auftragsart | Die Art erzeugt Phasen, Pflichtunterlagen und Prüfliste fest. | Verworfen: braucht gepflegte Vorlagen, Ausnahmen werden umständlich. |
| C – nur Lücken schließen | Auftragstext in die Übersicht, Knopf „Fertig melden“, sonst alles wie heute. | Verworfen als Ziel: Die Phasen blieben eine Liste nach Datum. Ihre Punkte sind in A enthalten. |

## Entwurf

### 1 Auftragsart und Schritte (Büro)

Der Dialog „Auftrag anlegen“ bekommt oben das Feld **Auftragsart**. Sie schlägt die Schritte vor; jeder Vorschlag hat einen Haken und lässt sich abwählen, weitere Schritte lassen sich ergänzen.

| Auftragsart | vorgeschlagene Schritte |
|---|---|
| Störung / Instandsetzung | Einsatz → Abschluss |
| Meldertausch | Meldertausch → Abschluss |
| Erweiterung / Änderung | Arbeiten → Inbetriebnahme → Dokumentation → Übergabe → Abschluss (Abnahme und Unterweisung abgewählt, anhakbar) |
| Neuanlage | Arbeiten → Inbetriebnahme → Dokumentation → Abnahme → Übergabe → Unterweisung → Abschluss |
| Sonstiges | Arbeiten → Abschluss |

- **Arbeiten** ist der Schritt für Montage und alle Arbeiten ohne eigene Phase. Er zeigt die heutigen Abschnitte Bericht, Zeiten, Material, Aufgaben des Auftrags.
- **Dokumentation** steht **vor** der Abnahme. In Stufe 1 zeigt der Schritt die vorhandenen Unterlagen des Auftrags mit ihrem Stand (heutiger Reiter „Dokumente“ des Auftrags) und die Ablage an der Anlage. Ist die Abnahme abgeschlossen, wechselt der Schritt auf „Revision prüfen“ (↻), bis jemand „Revision nötig“ (neuer Stand über die vorhandene Funktion „Neuer Stand“) oder „bleibt wie zur Abnahme“ bestätigt.
- **Abschluss** ist immer der letzte Schritt (Abschnitt 5).
- Aufträge und Schritte anlegen, ändern, streichen, umordnen und abschließen dürfen **Projektleiter und Administrator**. Ein Techniker darf es nur, wenn ihm der Administrator die Tätigkeit „Aufträge anlegen und ändern“ ausdrücklich eingetragen hat – die heutige Regel „nichts eingestellt = alles erlaubt“ (`fach.js`, `darfTaetig`) gilt für diese eine Tätigkeit nicht mehr. Wer es nicht darf, sieht „＋ Auftrag“, „＋ Schritt“ und „Bearbeiten“ nicht.
- Schritte lassen sich auch **nachträglich** anlegen: „＋ Schritt“ am Ende der Ablaufleiste und im Auftragsblatt (für Berechtigte), mit denselben Vorschlägen der Auftragsart.
- Phasen, die ein Einsatz sind (Störung, Instandsetzung, Abnahme, Übergabe, Unterweisung), entstehen beim Anlegen sofort als Vorgang im Stand „geplant“. Inbetriebnahme und Meldertausch stehen als geplanter Schritt in der Kette; der Vorgang entsteht, wenn der Techniker ihn startet (heutiger Startdialog).
- **Ohne Büro bleibt möglich:** Vertragswartung an der Anlage starten (interner Auftrag wie heute) und im Notdienst einen Störungseinsatz oder eine Instandsetzung an der Anlage anlegen (interner Auftrag wie heute). (vom Auftraggeber bestätigt)

### 2 Ablaufleiste

```
Auftrag 2026-0815 · Erweiterung Lagerhalle Nord               [in Arbeit]
Musterbau Halle · Werkweg 5, Hannover
 Auftrag │ ✓ Arbeiten › ● Inbetriebnahme › ○ Doku › ○ Abnahme › ○ Übergabe › ○ Abschluss │ ⋯
```

- Ersetzt die oberste Reiterleiste des Auftrags. Vorn fest „Auftrag“ (das Auftragsblatt), dann die Schritte in der Reihenfolge der Kette, hinten „⋯“ mit Plänen, Terminen und Dateien.
- Zeichen: ○ geplant · ● läuft · ◐ pausiert · ✓ abgeschlossen · ↻ Revision prüfen (nur Dokumentation).
- Passt die Leiste nicht in die Breite, lässt sie sich seitlich wischen; der laufende Schritt steht im Blick. Kein „Mehr ▾“ für Schritte – die Kette bleibt als Ganzes sichtbar. Bewusste Ausnahme von der Vorgabe „was nicht passt, steht unter Mehr“; der Auftraggeber will es so ausprobieren.
- Die untere Leiste „‹ ›“ blättert in dieser Reihenfolge.
- **Interner Auftrag mit einem einzigen Vorgang** (Vertragswartung, Störung im Notdienst): keine Ablaufleiste. Titel der Seite ist der Vorgang mit Objekt („Wartung Q4/2026 · Musterbau Halle“), die Auftragsnummer steht im Auftragsblatt unter „⋯“ (Teil A Nr. 10).
- **Aufträge ohne Auftragsart** (alles Bisherige): Kette = „Arbeiten“, dann die vorhandenen Phasen in fachlicher Reihenfolge (Inbetriebnahme, Meldertausch, Abnahme/SV, Übergabe, Unterweisung; Störung und Instandsetzung nach Datum davor), dann „Abschluss“.
- Jede Phase öffnet in ihrem Hauptabschnitt (Einsatz: Bericht; Unterweisung und Übergabe: Checkliste; Inbetriebnahme, Meldertausch, Wartung: zuletzt geöffneter Abschnitt). Der Reiter „Überblick“ entfällt bei Einsätzen, Wartung und Inspektion; Stand, Termin und Zähler stehen in der Kopfzeile der Phase. **Vorgabe des Auftraggebers (18.12.2026): In Vorgängen und Prüfungen gibt es eine kleine Übersicht über die wichtigen Kundendaten – nicht auf jeder Seite sichtbar, aber leicht erreichbar.** Deshalb hat die Kopfzeile den Knopf „Kunde“; er öffnet die Kundenübersicht mit Kunde, Objekt und Anschrift („Karte“), Ansprechpartnern vor Ort („Anrufen“), Hinweis zum Objekt und Anlage mit Standort der Zentrale – auch in der Wartung ohne Auftrag. Der Verweis auf die Pläne der Phase steht im Abschnitt „Dokumente“. Bei Inbetriebnahme und Meldertausch enthält er die „Angaben zur Anlage“ – er bleibt und heißt „Angaben“ (Festlegung im Plan).

### 3 Auftragsblatt

Die Übersicht des Auftrags wird zum Auftragsblatt – nur lesen, Änderungen über „Bearbeiten“:

```
ZU TUN     2 Melder MG 1/2 und 1/3 tauschen, Funktionsprüfung
GRUND      Kunde meldet zwei verschmutzte Melder im Lager
ACHTUNG    Zugang nur mit Hubsteiger, Schlüssel beim Hausmeister
MATERIAL   2 Stk. Rauchmelder optisch
GEPLANT    3 h · Frist 23.12. · Priorität Hoch
VOR ORT    Herr Krause, Hausmeister · 0511 123456          [Anrufen]
ORT        Musterbau Halle, Werkweg 5, 30159 Hannover      [Karte]
KUNDE      Musterbau GmbH (1001) · Techniker Ada Admin · Fahrzone 2
INTERN     Melder liegen im Lager Fach 12

Mängel 2 · Notizen 3 · Fotos 5 · Aufgaben 1 offen · 17,5 h
```

- Neu angezeigt: Beschreibung/Leistung, Grund der Maßnahme, Besonderheiten, Positionen, Zeitaufwand, Notiz – alles Felder, die es im Auftrag schon gibt.
- „Vor Ort“: Kontakte des Auftrags, sonst die Ansprechpartner vor Ort des Objekts.
- „Karte“ öffnet die Anschrift in der Karten-App des Geräts.
- Fahrzone einmal (Teil A Nr. 28). Die Zeile „Dokumentation … ablegen“ wandert in den Schritt Dokumentation (B13).
- **Sammlung:** „Mängel“, „Notizen“, „Fotos“ öffnen je eine Liste über **alle** Schritte des Auftrags, jede Zeile mit ihrem Schritt und Verweis dorthin. In Stufe 1 nur ansehen; angelegt wird wie heute im Schritt. Welche Schritte Mängel, Notizen oder Fotos anbieten, bleibt in Stufe 1 wie heute; Stufe 2 richtet das je Schrittart ein.

### 4 Stand des Auftrags

Ein neuer, vom Programm gesetzter **Ablaufstand** neben der freien Statusliste:

| Ablaufstand | gesetzt durch |
|---|---|
| geplant | Anlegen |
| in Arbeit | erstes „Starten“ am Auftrag oder an einem Schritt |
| pausiert | „Pausieren“ ohne laufenden anderen Techniker |
| fertig gemeldet | „Fertig melden“ (Techniker) |
| abgeschlossen | „Auftrag abschließen“ (Büro) |

- Überall, wo heute der Status eines Auftrags oder einer Phase als Marke steht (Kopf, Mein Bereich, Listen, Phasentabelle), steht der Ablaufstand bzw. der Stand des Schritts mit denselben Wörtern: geplant · läuft · pausiert · abgeschlossen (Teil A Nr. 11).
- Die freie Statusliste bleibt als Büro-Merkmal „Vorbereitung“ im Auftrag (Angebot erstellt, Material vorhanden …). „Abgeschlossen“ setzt wie bisher ihren letzten Wert, damit Filter und Auswertungen weiter stimmen.
- Auftragsliste: Filter nach Ablaufstand und nach Techniker (B12).

### 5 Fertig melden und abschließen

Schritt „Abschluss“:

```
Abschluss
 ✓ Arbeiten abgeschlossen
 ✓ Inbetriebnahme abgeschlossen
 ! Übergabe noch offen                                   [dorthin]
 ! 1 Aufgabe offen: Feuerwehrlaufkarten übergeben        [dorthin]
 ! Stunden fehlen für 05.12. (Ada Admin)                 [eintragen]
 ✓ Dokumentation: 7 Unterlagen, 5 fertig
 Hinweis ans Büro: [ ………………………………………… ]
                                               [ Fertig melden ]
```

- Die Prüfliste zeigt: offene Schritte, offene Aufgaben, Tage vor Ort ohne Stunden, offene Nachweise, Stand der Dokumentation, „Revision prüfen“ nach der Abnahme. Jede Zeile springt zur Stelle.
- **Fertig melden** geht auch mit offenen Punkten; dann ist der Hinweis ans Büro Pflicht. Danach: Ablaufstand „fertig gemeldet“, offene Zeit vor Ort endet, der Auftrag verschwindet aus „in Arbeit“ des Technikers.
- Das Büro sieht fertig gemeldete Aufträge über den Listenfilter und in „Mein Bereich“ (für Projektleiter: Abschnitt „Fertig gemeldet“). Dort: **Auftrag abschließen** oder **Zurückgeben** mit Hinweis – dann steht der Auftrag beim Techniker wieder in Arbeit, der Hinweis oben im Auftragsblatt.
- Abschließen darf, wer Aufträge anlegen darf. Interne Aufträge schließen sich weiter von selbst.

### 6 Abschluss eines Einsatzes ohne Unterschrift am Gerät

Heute verlangt der Abschluss eines Einsatzes die Unterschrift des Technikers im Programm, Übergabe und Unterweisung zusätzlich die des Betreibers. Neu je Unterschrift drei Wege:

- **am Gerät unterschreiben** (wie heute),
- **auf Papier unterschrieben** – ein Haken; das Protokoll druckt eine leere Unterschriftszeile, ein Foto des unterschriebenen Zettels lässt sich anhängen (Kategorie „Unterschrift“),
- **später** – nur für den Betreiber; der Einsatz schließt ab, im Auftrag bleibt „Unterschrift Betreiber offen“ in der Prüfliste stehen.

Welcher Weg vorbelegt ist, steht unter Einstellungen › Vorgaben („Nachweise üblicherweise: Papier / Programm“). Fehlendes zeigt der Abschluss als Liste am Knopf, nicht nur als kurze Meldung.

### 7 Übersicht für den Techniker

„Mein Bereich“ bekommt oben den Abschnitt **Heute**:

```
HEUTE
 08:00  Musterbau Halle · Werkweg 5, Hannover                 [Karte]
        2026-0815 Erweiterung Lagerhalle Nord
        ✓ ● ○ ○ ○ ○   Inbetriebnahme läuft
        [ Weiterarbeiten ]
 13:00  Kita Sonnenschein · Störung Ring 2 · Priorität Hoch   neu
        [ Öffnen ]
```

- Inhalt: meine Termine von heute und meine laufenden oder pausierten Aufträge. Je Karte: Objekt und Ort, Auftrag, kleine Ablaufleiste, laufender oder nächster Schritt, ein Knopf, der genau dorthin führt.
- „neu“ kennzeichnet Aufträge, die mir zugewiesen wurden und die ich auf diesem Gerät noch nicht geöffnet habe (B5).
- „Meine Aufträge“ zeigt dieselbe Karte ohne Uhrzeit. Verweise aus Terminen führen zum Auftragsblatt (B14).
- Die Auftragskarte unter Vorgänge › Aufträge öffnet beim Tipp auf die Karte; „Bearbeiten · Archivieren · Laufzettel“ stehen unter „⋯“ und nur für das Büro (C15).

## Aufteilung

| Pull Request | Inhalt | Abschnitte |
|---|---|---|
| 1a `feature/auftrag-kette` | Auftragsart, Schritte, Ablaufleiste, Ablaufstand, Listenfilter | 1, 2, 4 |
| 1b `feature/auftrag-blatt-abschluss` | Auftragsblatt mit Sammlung, Fertig melden / abschließen, Papierweg | 3, 5, 6 |
| 1c `feature/mein-heute` | „Heute“, Kennzeichen „neu“, Auftragskarte | 7 |

1a zuerst – 1b und 1c bauen auf Kette und Ablaufstand auf und können danach nebeneinander laufen. Falls „Karte“ und „Anrufen“ in der App nicht von selbst die passende App öffnen, kommt ein kleiner Pull Request in pruefbuch-android dazu.

## Dem Umsetzenden überlassen

- Wie die Kette gespeichert wird (je Schritt ein Feld am Auftrag, damit zwei Geräte gleichzeitig ändern können) und wie ein geplanter Inbetriebnahme-Schritt beim Starten mit seiner Prüfung verbunden wird.
- Namen der Routen und Module; die reine Logik (Kette vorschlagen, fachliche Reihenfolge, Ablaufstand berechnen, Prüfliste) in Module ohne Imports mit eigenen Tests.
- Ob die Sammlung „Fotos“ offline nur die schon geladenen Dateien zeigt (Dateilisten kommen heute vom Server) – dann mit Hinweis.
- Aussehen der Zeichen und der Karte im Rahmen von `web/app.css`.

## Antworten des Auftraggebers (18.12.2026)

1. „Büro“ ist für gewöhnlich der **Projektleiter** → Rechte wie in Abschnitt 1 (Projektleiter und Administrator; Techniker nur mit ausdrücklich eingetragener Tätigkeit – diese Ausnahme ist meine Auslegung von „für gewöhnlich“).
2. Notdienst: Der Techniker darf weiter selbst einen Störungseinsatz oder eine Instandsetzung anlegen (interner Auftrag). **Bestätigt.**
3. Ablaufleiste seitlich wischen statt „Mehr ▾“. **Wird ausprobiert.**
4. Auftragsarten und Ketten wie in der Tabelle. **Bestätigt, mit der Möglichkeit, Schritte nachträglich anzulegen.**
5. Fertig melden auch mit offenen Punkten, dann mit Pflichthinweis. **Bestätigt.**
6. „Später“ nur für die Unterschrift des Betreibers. **Bestätigt.**
7. (Nachtrag zum Plan) „Überblick“ darf bei Einsätzen und Wartungen entfallen, wenn dort eine Übersicht über die Kundendaten bleibt. Eine eigene Kundenzeile in jeder Kopfzeile ist **abgelehnt**; gewünscht ist eine **kleine Übersicht der wichtigen Kundendaten, leicht erreichbar, nicht auf jeder Seite sichtbar** → Knopf „Kunde“ in der Kopfzeile, siehe Abschnitt 2. Welche Angaben „wichtig“ sind, ist mein Vorschlag.

## Ergänzungen aus dem Service Assistant (18.12.2026 angenommen)

Siehe `docs/befunde/2026-12-18-service-assistant-wartung.md`. Für Stufe 1 kommt daraus nur die **Form**: die Prüfliste des Abschlusses (Abschnitt 5) als geführtes Fenster wie die Abschluss-Checkliste des Service Assistant, und in „Heute“ (Abschnitt 7) ein Knopf „Wartung starten“ mit Anlagensuche. Inhalt und Regeln dieses Entwurfs ändern sich dadurch nicht.
