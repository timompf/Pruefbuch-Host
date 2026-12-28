# Plausibilität der Eingaben und Abläufe – Entwurf

**Auftrag (Timon, 27.12.2026):** „Mache bei allen anderen Funktionen im gesamten Programm plausibilitätsprüfungen … Alles soll danach sinnvoll zusammenhängen und ablaufen.“ Auslöser: Quartal bei Terminen, die keine Prüfung sind (eigener Pull Request).

## Grundregeln
1. **Unmöglich → Fehlermeldung am Dialog.** Beispiel: Mangel abgestellt, bevor er festgestellt wurde.
2. **Ungewöhnlich, aber möglich → Rückfrage.** Der Text nennt den Grund, ein zweiter Klick auf „Speichern“ bestätigt genau diese Angabe.
3. **Abschlüsse sperren nie** wegen Plausibilität. Widersprüche stehen als Hinweis in der Rückfrage (Vorgabe: Abschluss mit offenen Punkten möglich).
4. **Felder erscheinen nur, wo sie Sinn ergeben**, Bekanntes ist vorbelegt und folgt der Auswahl, von der es abhängt.
5. **Was zusammengehört, endet zusammen:** Mit einem Schritt sind auch seine vergangenen Termine erledigt; künftige bleiben offen und werden genannt.
6. Bestehende Daten werden nicht umgeschrieben; Prüfungen greifen beim Speichern.

## Umfang
| Bereich | Änderung |
|---|---|
| Termine | „bis“ nur nach „von“; Erledigt-Knopf und Bearbeiten nur mit Terminrecht; vergangene Termine des Schritts bzw. Auftrags beim Abschluss erledigt; offene künftige in der Prüfliste; nicht erledigte vergangene in „Mein Bereich“ |
| Stammdaten | Vertrag und Wartungsintervall passen zusammen; Zahlen, E-Mail, PLZ geprüft; Herstellerliste folgt dem Anlagentyp; „keine“ legt keinen Ansprechpartner an; Hauptansprechpartner bleibt beim Entfernen nicht stehen; Anlage mit offenen Vorgängen nicht löschbar |
| Anlagentechnik | Gruppenart passt zum Meldertyp (überall gleich); Normgrenze auch bei „Mehrere anlegen“; Melderalter und Einbaudatum nicht in der Zukunft; Netzteilwerte als Zahl, Akkuanzahl zur Spannung; eine Regel für die Betriebsspannung |
| Mängel | Datum nicht in der Zukunft, Abstellen nicht vor Feststellen, Melder gehört zur Gruppe, Grund beim Löschen |
| Wartung, IBN, Meldertausch, Änderung | Datum in der Zukunft nur nach Rückfrage; „mängelfrei“ widerspricht jedem Mangel; Meldertausch hängt an einem Auftrag; Dialoge heißen nach dem Vorgang |
| Einsätze | Ergebnis und Mängel widerspruchsfrei; Entfernen unterschriebener Personen mit Rückfrage; geplanter Einsatz bekommt beim Beginnen das Datum des Tages |
| Aufträge | Unterschrift des Kunden erledigt den Punkt „Unterschrift offen“; Kennzahlen führen zur richtigen Seite; Frist nicht vor Auftragsdatum; offener Auftrag wird nicht ohne Rückfrage archiviert; Laufzettel wählt keine beliebige Anlage |
| Stunden, Material | nichts in der Zukunft; Tagessumme je Techniker höchstens 24 h über alle Aufträge; Ende nach Beginn; Rücklieferung nicht größer als geliefert ohne Rückfrage |
| Listen, Statistik | Prüfungen je Person statt je Personenliste; gelöschte Mängel zählen nicht; Berichte über alle Anlagen eines Auftrags; Akkutausch nur mit Notstrom |

## Nicht enthalten (Vorschläge im Bericht)
Mehrtägige Abwesenheiten, eine gemeinsame einstellbare Terminart-Liste, Warnung bei Tagesarbeitszeit über 10 h, Abgleich der Grenzwerte für die Ladespannung.

## Nachtrag 28.12.2026: angenommene Vorschläge
- **Terminarten:** Einstellung `listen.terminart` löst `terminzweck` ab. Fehlt sie, entsteht sie aus der bisherigen Liste und den Arten eigener Termine; gespeichert gilt genau sie. Vorhandene Termine werden nicht umgeschrieben.
- **Mehrtägig:** `termin.bisDatum` (letzter Tag, leer = eintägig), nur an Terminen ohne Anlage. `termin.bis` bleibt die Uhrzeit.
- **Arbeitszeit:** Rückfrage ab 10 h (`langerTag`), Grenze 24 h bleibt.
- **Zuweisung:** Die Einschränkung auf Wartung und Inspektion gab es schon seit 1.26.0; neu ist die einheitliche Erkennung `wartungstermin` in Oberfläche und Server.
- **Neuer Auftrag:** Rückfrage bei einem Stand, der als fertig gilt (`auftragFertig`).
