# Befunde vom 19.12.2026 – Teil F: Bedienbarkeit im realen Ablauf (Prüfbuch 1.17.0) und Stichpunkte des Auftraggebers

Auftrag: Bedienfreundlichkeit prüfen – Oberfläche, Design, Bedienbarkeit, Ablauf in einem realen Workflow – und zeigen, wie die Stichpunkte unten eingebaut werden können. **Noch nichts davon ist umgesetzt**; diese Datei ist die Grundlage für die Freigabe.

Geprüft: Programm 1.17.0 lokal gestartet, ein Auftrag „Neuanlage“ von Anfang bis Ende durchgespielt – Auftrag anlegen, Starten, Zeiten, Inbetriebnahme beginnen und alle Abschnitte, Abnahme, Übergabe, Unterweisung, Abschluss, „Fertig melden“, Mein Bereich. Am Handy (390 × 844) und am PC (1366 × 900), mit einer Anlage mit 4 Meldegruppen und 40 Meldern. Gemessen wurden die Höhe der Bedienelemente und der Platz bis zum Inhalt. Dazu eine Recherche zu Außendienst-Apps, DIN 14675 und Anschlussbedingungen der Feuerwehren (Quellen am Ende).

## Stichpunkte des Auftraggebers (19.12.2026, wörtlich)

- Aus Zeiten vor Ort Stunden erstellen
- im Auftrag Phasen/Vorgänge hinzufügen
- Errichtung / Montage kann entfallen
- bei Inbetriebnahme bei einer bestehenden Anlage, diese als Vorauswahl nehmen
- Checkliste für Abnahme Ausschaltung alles als Vorauswahl offen (gemeint: Aufschaltung)
- Reihenfolge der Reiter bei Inbetriebnahme anpassen
- Reihenfolge der Auslösung als Liste schreiben. Ergänzt: Die Reihenfolge, in der die Melder angehakt werden, soll als einfache Liste unter der Melder-Matrix stehen, damit sie dort eingesehen und abgeglichen werden kann – vielleicht auch als Popup.
- Checkliste für Abnahme und Aufschaltung wird nur einmal benötigt
- Hinweise bei „Bericht“ kürzer halten – nicht jeden Melder aufführen. Ergänzt: Auch im Hinweis für den Benutzer muss nicht jeder Melder stehen; eine pauschale Angabe ist sinnvoller und platzsparender.
- Stand von Aufträgen direkt im Auftrag weiter wechseln

## A. Die Stichpunkte: heutiger Stand und Einbau

| Nr. | Stichpunkt | Heute | Einbau | Aufwand |
|---|---|---|---|---|
| F1 | Stunden aus Zeiten vor Ort | Die Karte „Zeiten vor Ort“ zeigt Beginn, Ende, Dauer und die Spalte „Stunden erfasst“. Stunden entstehen nur von Hand über „＋ Stunden“ (`web/js/vorortui.js`, `web/js/auftragsbuch.js`). | Knopf **„Stunden übernehmen“** in der Karte. Ein Blatt zeigt je Tag und Techniker eine Zeile: Zeit vor Ort, vorgeschlagene Stunden (änderbar). „Übernehmen“ legt je Zeile eine Stundenbuchung an. Tage mit Buchung erscheinen nicht noch einmal; die Zeiten vor Ort bleiben unverändert. Dieselbe Frage beim Pausieren am Tagesende und im Fenster „Fertig melden“ am Punkt „Keine Stunden gebucht für …“. Logik als reine Funktion in `web/js/vorort.js`. | mittel |
| F2 | Phasen/Vorgänge im Auftrag hinzufügen | „＋ Schritt“ steht nur in der Karte „Phasen“ der Übersicht – am Handy anderthalb Bildschirme tief. Im Kopf jedes Schritts steht zusätzlich „＋ Phase“. Zwei Namen für dasselbe; beides nur mit dem Recht „Aufträge“. | **„＋“ als letzter Eintrag der Ablaufleiste**, immer sichtbar für Berechtigte, öffnet den vorhandenen Dialog. Überall heißt es „Schritt“. „＋ Phase“ im Schrittkopf wandert ins Menü „⋯“. | klein |
| F3 | Errichtung / Montage entfällt | Noch da: Vorgänge › Reiter „Errichtung / Montage“ mit „＋ Errichtung“ (`web/js/app.js`), Tätigkeit „Errichtung / Montage“ in den Rechten (`web/js/fach.js`), Montageplanung im alten Einsatz (`web/js/einsatz.js`). | Reiter, Anlegen und Tätigkeit entfernen. Alte Errichtungen bleiben lesbar und öffnen im Bericht. Der Checklistenpunkt „Montage vollständig und mängelfrei abgeschlossen“ bleibt – er ist Voraussetzung der Inbetriebsetzung. Terminzweck „Montage“ bleibt, weil ein Termin kein Vorgang ist. | klein |
| F4 | Inbetriebnahme an bestehender Anlage: Anlage als Vorauswahl | Zwei Stellen. (a) Der Startdialog fragt Hersteller und Zentralentyp neu ab („– bitte wählen –“), obwohl beides an der Anlage steht (`web/js/ibn.js`, `zentraleDa`). (b) Der Prüfumfang ist leer („0 im Prüfumfang“), obwohl die Anlage 40 Melder hat. Man muss unter Mehr › Anlage › „In Inbetriebnahme holen …“ Gruppen wählen und „Kennzeichnen als“ setzen. | (a) Hersteller der Anlage vorbelegen, Typ vorschlagen, wenn er eindeutig ist. (b) Im Startdialog ein Feld **„Prüfumfang“**, vorbelegt mit „ganze Anlage (40 Melder)“; im Dialog „holen“ sind alle Gruppen und „alle Melder“ vorgewählt. **Rückfrage 1.** | mittel |
| F5 | Checkliste Abnahme & Aufschaltung: alles offen | Pflichtpunkte (P, P-TAB) sind vorangekreuzt (`web/js/checklisten.js`, `checklisteStand`). Eine frische Inbetriebnahme zeigt „35 von 36 erledigt“. | Kein Punkt ist vorbelegt, Zähler „0 von 36“. Offene Pflichtpunkte stehen beim Abschluss im Protokoll als „offen“; „entfällt“ verlangt eine Begründung. | klein |
| F6 | Checkliste nur einmal | Sie steht in der Inbetriebnahme zweimal: aufgeklappt oben auf „Angaben“ (`web/js/ibn.js`, Karte `ckkarte`) und im Reiter „Checkliste“. Die Seite „Angaben“ ist dadurch am Handy 4 283 px hoch. | Die Karte auf „Angaben“ entfällt. Dort steht nur noch eine Zeile „Abnahme & Aufschaltung: 3 von 36 · öffnen“. | klein |
| F7 | Reihenfolge der Reiter der Inbetriebnahme | Angaben · Prüfung · Prüfpunkte · Schallmessung · Checkliste · Bericht; unter „Mehr“: Pläne · Anlage · Dokumentation · Notizen · Bemerkungen · Mängel (`web/js/phasen.js`). Am Handy sind drei sichtbar. „Anlage“, ohne die die Prüfung leer bleibt, steht unter „Mehr“. | Nach dem Arbeitsablauf: **Angaben · Anlage · Prüfpunkte · Melder · Schallmessung · Mängel · Checkliste · Bericht**; unter „Mehr“: Pläne · Dokumentation · Notizen · Bemerkungen. „Prüfung“ heißt „Melder“ (Verwechslung mit „Prüfpunkte“). Unten auf jeder Seite „Weiter zu: …“. **Rückfrage 2.** | klein |
| F8 | Reihenfolge der Auslösung als Liste | Die Klicknummer steht winzig in der Ecke jeder Melderkachel (`web/js/ibn.js`, `web/js/pruefung.js`). Der Abgleich mit dem Ereignisspeicher erscheint nur als Zahlen im Abschluss. Die Reihenfolge von Hand wird als Kommatext „1/1, 1/2, 2/1“ eingegeben (`web/js/kontrollliste.js`) – das widerspricht der Vorgabe „keine Kommalisten in Eingabefeldern“. | Unter der Melder-Matrix eine Karte **„Reihenfolge der Auslösung (7)“**: nummerierte Liste in der Reihenfolge des Anhakens – Nr. · MG/Melder · Uhrzeit · Ergebnis · Stand gegen den Ereignisspeicher (gleich, abweichend, nicht im Speicher). Zugeklappt zeigt sie die letzten drei; „alle anzeigen“ öffnet sie als Popup, am Handy bildschirmfüllend, zum Abgleich an der Zentrale. Ein Tipp auf eine Zeile springt zum Melder. Gilt in Inbetriebnahme und Wartung. Die Daten gibt es schon (`web/js/reihenfolge.js`). | mittel |
| F9 | Hinweise im Bericht kürzer, nicht jeder Melder | Vier gelbe Kästen untereinander. „Neuprüfung empfohlen“ und „Offene Melder“ nennen jeden Melder einzeln – im Test 33 Nummern. „Unbeantwortete Punkte“ zählt acht Abschnitte auf (`web/js/ibn.js`, `abschluss`). Das Protokoll nennt dieselbe Einzelliste (`web/js/ibn.js`, `web/js/dokument.js`). | Ein Kasten **„Vor dem Abschließen“** mit je einer Zeile und Verweis: „33 von 40 Meldern offen · anzeigen“ (öffnet die Matrix mit Filter „offen“), „77 Prüfpunkte in 8 Abschnitten offen · anzeigen“, „Zentrale: Bestandteile und Akku fehlen · eintragen“. Im Protokoll je Meldegruppe eine Zeile mit Bereichen: „MG 1: 4–6, 8–12 · MG 3: 2–4, 6–16“. **Rückfrage 4.** | klein |
| F10 | Stand direkt im Auftrag wechseln | Der Status aus der Liste „Auftragsstatus“ lässt sich nur im Dialog „Bearbeiten“ ändern. Daneben steht die berechnete Marke (geplant, in Arbeit …) – zwei „Stände“ ohne erkennbaren Unterschied. | In der Übersicht des Auftrags für Berechtigte: **Auswahl „Status“ und Knopf „→ nächster Stand“**. Speichert sofort mit Verlauf; eine Meldung bietet „Rückgängig“. Beim letzten Stand läuft die Abschluss-Rückfrage wie bisher. Die berechnete Marke heißt künftig „Arbeitsstand“. | klein |

## B. Weitere Befunde aus dem Rundgang

Reihenfolge nach Gewicht. P1 stört bei jeder Benutzung, P2 kostet Zeit oder verwirrt.

| Nr. | Gewicht | Befund | Vorschlag |
|---|---|---|---|
| B1 | P1 | **Der Kopf nimmt am Handy 61 % des Bildschirms.** In einem Schritt beginnt der Inhalt bei 514 von 844 px: Pfad, Titel über zwei Zeilen, Starten/Pausieren, Ablaufleiste, Schrittkopf mit fünf Zeilen, Abschnitte. | Schrittkopf einzeilig (Name · Stand · „Kunde“ · „⋯“); „Protokoll ansehen“ und „＋ Schritt“ ins „⋯“; Pfad am Handy ausblenden; Titel einzeilig. Ziel: Inhalt ab etwa 300 px. |
| B2 | P1 | **Bedienelemente sind am Handy zu niedrig.** Schaltflächen 35 px, Reiter 33–36 px, Ablaufleiste 38 px. Im Bericht der Inbetriebnahme liegen 10 von 11 Zielen unter 44 px. | Auf Touch-Geräten Mindesthöhe 44 px für Schaltflächen, Reiter und Auswahlfelder (`web/app.css`). |
| B3 | P1 | **Melder-Matrix am Handy:** Eine Gruppe zeigt sieben Kacheln, der Rest liegt rechts außerhalb. Die erste Kachel kommt erst nach rund 1 000 px (Erklärtext, Filter, Legende). | Kacheln umbrechen, fünf je Zeile wie die Fünferteilung. Erklärtext hinter „?“, Legende einklappbar. |
| B4 | P1 | **„Abschließen“ steht oben vor den Feldern, direkt daneben „Löschen“** (Abnahme, Übergabe, Unterweisung). Man füllt aus und muss zurück nach oben. | „Abschließen“ ans Ende der Seite; „Löschen“ ins „⋯“. |
| B5 | P1 | **Auftragsübersicht doppelt:** „Arbeitsauftrag“ und „Übersicht“ zeigen Kunde, Objekt und Ansprechpartner zweimal. „Fahrzone“ steht in derselben Liste zweimal (`web/js/auftrag.js`). Ansprechpartner „–“, obwohl im Arbeitsauftrag einer steht. | Auftragsdaten einklappbar unter dem Arbeitsauftrag; doppelte Zeile entfernen. |
| B6 | P1 | **Karte „Phasen“:** Zähler „3“ bei vier Zeilen, Reihenfolge rückwärts (Unterweisung zuerst), Namen doppelt („Unterweisung Unterweisung“). Der Zählerfehler stammt aus 1.17.0. | Karte „Schritte“ in der Reihenfolge der Ablaufleiste; Titel nur, wenn er vom Namen abweicht. |
| B7 | P2 | **„Arbeiten ✓“**, sobald die Inbetriebnahme begonnen ist – obwohl die Zeit vor Ort am Auftrag weiterläuft. | „✓“ erst mit „Fertig melden“. |
| B8 | P2 | **Lange Erklärtexte über dem Inhalt** (Inbetriebnahme › Anlage: fünf Zeilen; Melderprüfung: drei; Zeiten: drei) und dort drei Reiterebenen. | Je Stelle eine Zeile, der Rest hinter „?“. |
| B9 | P2 | **Startdialog der Inbetriebnahme** zeigt jedem Techniker: „Die Prüfpunkte stammen aus dem BMA Prüfbuch V95–V97; laut Quelle sind sie fachlich noch nicht freigegeben …“. | Aus dem Dialog nehmen, ins Wiki. |
| B10 | P2 | **Sammlung im Arbeitsauftrag** zeigt bei leerem Auftrag ein einzelnes „Fotos“. | Erst zeigen, wenn es Einträge gibt. |
| B11 | P2 | **Checkliste:** Haken, Marke (P, P-TAB) und Text verrutschen bei mehrzeiligen Punkten. | Festes Raster: Haken · Text · Marke rechts. |
| B12 | P2 | **Namen der Schritte:** „Abnahme (Sachverständiger)“ und „Begleitung Sachverständigenprüfung“ stehen nebeneinander. Nach den Wiedergaben der DIN 14675 ist die Abnahme Sache von Fachfirma und Auftraggeber, die Sachverständigenprüfung ein eigener Termin. | „Abnahme“ und „Sachverständigenprüfung“. **Rückfrage 5.** |

Gut gelöst und so zu lassen: „Heute“ im Mein Bereich mit einer Hauptaktion je Karte; der Arbeitsauftrag mit antippbarer Telefonnummer; „Starten/Pausieren“ über die ganze Breite; der Dialog „Auftrag anlegen“ mit den Schritten.

## C. Vorschlag zur Reihenfolge

1. **Paket 1 – klare Vorgaben, klein:** F5, F6, F9, F3, F10, F2, B5, B6, B9, B10.
2. **Paket 2 – Inbetriebnahme:** F8, F7, F4, B3, B11.
3. **Paket 3 – Handy und Zeiten:** F1, B1, B2, B4, B7, B8.

## D. Rückfragen an den Auftraggeber

1. **F4:** Ist mit „Vorauswahl“ gemeint, dass bei einer bestehenden Anlage (a) Hersteller und Zentrale vorbelegt sind und (b) die ganze Anlage mit allen Meldern gleich im Prüfumfang steht?
2. **F7:** Passt die Reihenfolge Angaben · Anlage · Prüfpunkte · Melder · Schallmessung · Mängel · Checkliste · Bericht?
3. **F1:** Stunden minutengenau übernehmen oder auf Viertelstunden runden?
4. **F9:** Im Protokoll offene Melder je Gruppe mit Bereichen nennen – oder nur die Anzahl?
5. **B12:** Schritte „Abnahme“ und „Sachverständigenprüfung“ so benennen?

### Antworten des Auftraggebers (19.12.2026, 20:29)

1. **F4:** Gemeint sind Gerätedaten und alles, was sich sehr unwahrscheinlich geändert hat. Solche Felder sollen aus den vorliegenden Daten ausgefüllt werden, damit nicht jedes Mal alles neu einzugeben ist. → als Vorgabe für das ganze Programm notiert (`docs/VORGABEN.md`). Der Prüfumfang bleibt, wie er ist.
2. **F7:** Die Reihenfolge passt.
3. **F1:** Auf halbe Stunden runden.
4. **F9:** Nur die Anzahl; ein sehr pauschaler Hinweis („noch zu prüfende Melder vorhanden“) reicht.
5. **B12:** Beides ist dasselbe und wird zusammengelegt zu „Begleitung Sachverständigenabnahme“.

## F. Umsetzung (Branch `feature/bedienbarkeit-teil-f`, 19.12.2026)

| Nr. | Stand | Wo |
|---|---|---|
| F1 | umgesetzt: Knopf „Stunden übernehmen (n)“ in „Zeiten vor Ort“; je Tag und Techniker ohne Stundenbuchung eine Zeile, Vorschlag auf halbe Stunden, änderbar. Der Vorschlag beim Pausieren rundet ebenfalls auf halbe Stunden. | `web/js/vorort.js` (`stundenVorschlaege`, `vorschlagStunden`), `web/js/vorortui.js` |
| F2 | umgesetzt: „＋“ als letzter Eintrag der Ablaufleiste. Der Knopf in der Karte und „＋ Schritt“ im Schrittkopf stehen nur noch dort, wo es keine Ablaufleiste gibt (interner Auftrag mit einem Vorgang) oder das Recht „Aufträge“ fehlt. | `web/js/ablaufleiste.js`, `web/js/auftrag.js`, `web/js/phasenteile.js` |
| F3 | umgesetzt: kein Weg mehr zu Vorgänge › Errichtung; die Tätigkeit „Errichtung / Montage“ entfällt in den Rechten (frühere Errichtungen zählen zur Instandsetzung). Alte Errichtungen bleiben lesbar. | `web/js/app.js`, `web/js/fach.js`, `server.py` |
| F4 | umgesetzt nach Antwort 1: Startdialog mit Hersteller und Zentralentyp aus der Anlage; „Angaben zur Anlage“ aus der Anlage und der letzten abgeschlossenen Inbetriebnahme, gekennzeichnet mit ↺. | `web/js/vorbelegung.js`, `web/js/ibn.js` |
| F5 | umgesetzt: nichts vorbelegt; Abwählen ohne Begründung. Unterweisung und Übergabe bleiben wie bisher (Pflichtpunkte vorangekreuzt) – dazu gab es keinen Auftrag. | `web/js/checklisten.js`, `web/js/fach.js`, `web/js/phasenteile.js` |
| F6 | umgesetzt: auf „Angaben“ steht eine Zeile mit Verweis; „Liste drucken“ steht im Reiter „Checkliste“. | `web/js/ibn.js`, `web/js/phasenteile.js` |
| F7 | umgesetzt; „Prüfung“ heißt „Melder“ (auch im Meldertausch). „Weiter zu: …“ am Seitenende ist offen. | `web/js/phasen.js` |
| F8 | umgesetzt in Wartung, Inbetriebnahme und Meldertausch: Karte unter der Matrix, die letzten drei sichtbar, „Alle anzeigen“ als Fenster, „✔ bis hier“ bestätigt die Reihenfolge, Tippen springt zum Melder. | `web/js/reihenfolge.js` (`reihenfolgeListe`), `web/js/reihenfolgeliste.js` |
| F9 | umgesetzt: ein Kasten „Vor dem Abschließen“; Protokoll und Dokument nennen nur noch die Anzahl. | `web/js/kurzhinweis.js`, `web/js/ibn.js`, `web/js/dokument.js` |
| F10 | umgesetzt: Auswahl „Status“ und „→ nächster Stand“ in der Übersicht; der letzte Stand fragt wie „Auftrag abschließen“. „Rückgängig“ in der Meldung und der Name „Arbeitsstand“ sind offen. | `web/js/auftrag.js`, `web/js/abschlussauftrag.js` |
| B12 | umgesetzt: ein Schritt „Begleitung Sachverständigenabnahme“ (Art `abnahme`); frühere Einsätze der Art `sv` bleiben lesbar und heißen ebenso. | `web/js/kette.js`, `web/js/phasen.js`, `web/js/einsatz.js`, `web/js/app.js` |
| B5 | teilweise: „Fahrzone“ steht nur noch einmal. Einklappen der Auftragsdaten ist offen. | `web/js/auftrag.js` |
| B6 | umgesetzt: Karte „Schritte“ zählt ihre Zeilen, folgt der Ablaufleiste, zeigt den Titel nur, wenn er vom Namen abweicht. | `web/js/auftrag.js` |
| B9 | umgesetzt: der Hinweis steht nicht mehr im Startdialog (die Herkunft der Prüfpunkte steht in `web/katalog.json`). | `web/js/ibn.js` |

**Offen:** B1 (Kopf am Handy), B2 (Höhe der Bedienelemente), B3 (Melder-Matrix am Handy), B4 („Abschließen“ neben „Löschen“), B7 („Arbeiten ✓“), B8 (Erklärtexte, drei Reiterebenen), B10 (einzelnes „Fotos“ in der Sammlung – ob es Fotos gibt, weiß das Programm erst nach dem Laden), B11 (Checkliste: Ausrichtung), Rest von B5, F7 „Weiter zu“, F10 „Rückgängig“. Diese Punkte ändern Aussehen und Bedienung an vielen Stellen und brauchen eine eigene Abstimmung.

## E. Aus der Recherche übernommen

- Außendienst-Apps (ServiceTitan, Jobber, Housecall Pro, simPRO) erzeugen Stunden aus Start und Stopp, lassen den Techniker sie bestätigen und schalten den Status in der Auftragsansicht weiter; Schritte lassen sich im Auftrag über ein Menü ergänzen. Das stützt F1, F2 und F10.
- Checklisten nicht vorbelegen (GOV.UK Design System) – stützt F5.
- Wenige Reiter in einer Reihe, geordnet nach der Benutzung (Nielsen Norman Group) – stützt F7.
- Touch-Ziele: WCAG 2.2 verlangt 24 × 24 px, Apple empfiehlt 44, Material Design 48 – stützt B2.
- DIN 14675: Das Abnahmeprotokoll verlangt Art und Anzahl der Melder, keine Einzelliste; geprüft werden müssen trotzdem alle. **Vorbehalt:** Die Wortlaute stammen aus der Fassung 2012 und aus Anschlussbedingungen von Feuerwehren, nicht aus dem Normtext 2020. Nach der Vorgabe „Quellen nur aus Normen oder offiziellen Dokumenten“ gilt das erst, wenn es am Original im Ordner „Fachwissen“ geprüft ist.

Quellen:
- [ServiceTitan – Arrive prepared at every job](https://help.servicetitan.com/docs/arrive-prepared-at-every-job-1.md)
- [Jobber – Timesheets](https://help.getjobber.com/hc/en-us/articles/115009543028-Timesheets)
- [Housecall Pro – How do I add segments to a job](http://help.housecallpro.com/en/articles/1158813-how-do-i-add-segments-to-a-job)
- [simPRO – Mobile Service Jobs](https://helpguide.simprogroup.com/Content/simPRO-App/simPRO-Mobile-10.0/Mobile-Service-Jobs-10.0.htm)
- [GOV.UK Design System – Radios](https://design-system.service.gov.uk/components/radios/)
- [Nielsen Norman Group – Tabs, Used Right](https://www.nngroup.com/articles/tabs-used-right/)
- [TAB Eningen unter Achalm 06.2016 (gibt DIN 14675 wieder)](https://www.din-14675.de/tab/TAB_Eningen_unter_Achalm_06.2016.pdf)
- [Baunormenlexikon – DIN 14675-1](https://www.baunormenlexikon.de/norm/din-14675-1/de8e09da-2076-4b2f-afbf-c82f96a0f490)
