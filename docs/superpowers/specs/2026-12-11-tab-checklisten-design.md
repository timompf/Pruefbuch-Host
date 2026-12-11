# Entwurf: TAB-Profile in den Checklisten, Checkliste „Abnahme & Aufschaltung“, aufgeräumte Aufträge

Stand 11.12.2026 · Auftraggeber: Timon · Grundlage: Recherche „TAB für Brandmeldeanlagen im Großraum Hannover“ (11.12.2026, Quellen in Anhang Q).

## Warum

- Die Checklisten Unterweisung und Übergabe (1.9.0, B10) kennen nur „P-TAB“ als Platzhalter. Die Feuerwehren um Hannover stellen aber unterschiedliche Anforderungen (Fristen, Laufkartenformat, Schlüsselsätze, Einweisung der Feuerwehr). Der Techniker soll die geltende TAB wählen und die Punkte passen sich an.
- Die Inbetriebnahme braucht dieselbe Art Checkliste für alles Organisatorische rund um Abnahme und Aufschaltung.
- Auftrag und Vorgang sind unübersichtlich: Bei der IBN stehen drei Navigationen übereinander (Auftrag-Seitenleiste, Phasenreiter in zwei Zeilen, IBN-Seitenleiste), Pläne/Anlage/Prüfung doppelt, Titel doppelt; der Überblick zeigt fünf große Kacheln, meist mit 0.

## Entscheidungen des Auftraggebers (11.12.2026)

| Frage | Entscheidung |
|---|---|
| Übergabe/Unterweisung in die IBN verschieben? | **Nein, eigene Vorgänge bleiben.** Je Punkt die Zugehörigkeit prüfen (Tabelle Z). |
| TAB-Checkliste der IBN | **Eigene Checkliste „Abnahme & Aufschaltung“.** Die IBN-Katalogabschnitte „Unterlagen vor Beginn“, „Aufschaltung an die Feuerwehr“, „Übergabe und Abnahme“, „Sonstiges / Dokumentation“ wandern in diese Checkliste. |
| Wo wird die TAB gewählt? | **Am Objekt**, Vorschlag aus dem Ort; im Vorgang angezeigt und für diesen Vorgang überschreibbar. |
| Oberfläche | **Kompakter Kopf, eine Navigation** (Skizze in Teil B). |

## Normative Einordnung (Begründung für Tabelle Z)

- DIN 14675-1:2020-01: Phase 8 Inbetriebsetzung = Installation prüfen, parametrieren, messen, Funktionsprüfung, Inbetriebsetzungsprotokoll. Phase 9 Abnahme = Verifizierung, **Übergabe der Anlage**, Inbetriebnahme durch den Betreiber. Eine eigene Phase „Übergabe“ gibt es nicht.
- DIN VDE 0833-1: Betreiber ist eingewiesene Person oder beauftragt eine; Errichter händigt das Betriebsbuch aus; Einweisung nach der Inbetriebnahme, dokumentiert.
- TABs ziehen die Einweisung vor die Aufschaltung (Gifhorn, Peine ausdrücklich; Braunschweig, Hannover, Region über benannte Personen).
- Folge für die Software: Unterweisung und Übergabe bleiben eigene Vorgänge. Die IBN-Checkliste zeigt die Einweisung als **Voraussetzung** (Status aus dem Vorgang Unterweisung des Auftrags, nur Anzeige). Technische Prüfungen gehören in die IBN, nicht in die Übergabe.

## Teil A – TAB-Profile und Checklisten

### A1 Datenmodell

- Neue Datei `web/tab.json` (mitgeliefert, wie `web/katalog.json`): `{ stand, profile: [Profil] }`.
- Profil: `{ id, name, herausgeber, stand, url, geprueft: "2026-12-11", leitstelle, konzessionaer, warnung?, orte: [..], punkte: { ibn: [P], uebergabe: [P], unterweisung: [P] }, ersetzt: { <punktId>: <Text> } }`, P = `[gruppe, id, text]`, Kategorie immer `P-TAB`.
- Profil-IDs: `keine` (nur Grundliste), `hannover-stadt`, `region-hannover`, `schaumburg`, `hameln-pyrmont`, `hameln-stadt`, `peine`, `braunschweig`, `celle`, `gifhorn`, `hildesheim-stadt`, `hildesheim-lk`, `salzgitter`, `wolfsburg`, `nienburg`.
- `warnung` (Text oben in der Checkliste, gelb): Celle (2020), LK Hildesheim (2017), Wolfsburg (2014): „Fassung älter als 3 Jahre – vor Projektbeginn bei der Brandschutzdienststelle prüfen“; Stadt Hildesheim, Hameln-Pyrmont, Stadt Hameln: „Inhalt nur teilweise ausgewertet – TAB prüfen“; Nienburg: „Keine eigene TAB gefunden – beim Landkreis Nienburg anfragen“.
- Objekt: neues Feld `tab` (Profil-ID oder leer). Vorgang (Einsatz Unterweisung/Übergabe, Prüfung IBN): Feld `tab` (überschreibt das Objekt für diesen Vorgang).
- Ermittlung `geltendeTab(vorgang, objekt)`: `vorgang.tab` → `objekt.tab` → Vorschlag aus `objekt.ort` (zuerst eigene Zuordnung, dann mitgelieferte) (bzw. Ort des Vertragskunden, wenn das Objekt keinen Ort hat) → `keine`. Rückgabe `{ profil, quelle: 'vorgang'|'objekt'|'ort'|'keine' }`.
- Ort-Zuordnung (Vergleich ohne Groß/Klein, Umlaute normalisiert, Zusätze wie „OT …“, „/…“ und Klammern entfernt; Präfix „Stadt“ ignoriert):
  - `hannover-stadt`: Hannover
  - `region-hannover`: Barsinghausen, Burgdorf, Burgwedel, Garbsen, Gehrden, Hemmingen, Isernhagen, Laatzen, Langenhagen, Lehrte, Neustadt am Rübenberge (auch „Neustadt a. Rbge.“), Pattensen, Ronnenberg, Seelze, Sehnde, Springe, Uetze, Wedemark, Wennigsen (Deister), Wunstorf
  - `schaumburg`: Bückeburg, Stadthagen, Rinteln, Obernkirchen, Bad Nenndorf, Rodenberg, Auetal, Lindhorst, Niedernwöhren, Nienstädt, Sachsenhagen, Eilsen, Bad Eilsen, Hagenburg, Lauenau, Haste, Hohnhorst, Helpsen, Hespe, Heuerßen, Pollhagen, Wiedensahl, Wölpinghausen, Apelern, Messenkamp, Hülsede, Pohle, Beckedorf, Seggebruch
  - `hameln-pyrmont`: Bad Pyrmont, Aerzen, Bad Münder am Deister, Coppenbrügge, Emmerthal, Hessisch Oldendorf, Salzhemmendorf
  - `hameln-stadt`: Hameln
  - `peine`: Peine, Edemissen, Hohenhameln, Ilsede, Lengede, Vechelde, Wendeburg
  - `braunschweig`: Braunschweig · `salzgitter`: Salzgitter · `wolfsburg`: Wolfsburg
  - `celle`: Celle, Bergen, Eschede, Faßberg, Hambühren, Lachendorf, Südheide, Hermannsburg, Unterlüß, Wathlingen, Wietze, Winsen (Aller), Flotwedel
  - `gifhorn`: Gifhorn, Wittingen, Meinersen, Sassenburg, Isenbüttel, Brome, Hankensbüttel, Wesendorf, Boldecker Land, Papenteich
  - `hildesheim-stadt`: Hildesheim
  - `hildesheim-lk`: Alfeld, Algermissen, Bad Salzdetfurth, Bockenem, Diekholzen, Elze, Freden, Giesen, Gronau, Harsum, Holle, Lamspringe, Nordstemmen, Sarstedt, Schellerten, Söhlde
  - `nienburg`: Nienburg, Hoya, Marklohe, Steimbke, Stolzenau, Uchte, Rehburg-Loccum, Liebenau, Steyerberg
  - Die Ortslisten sind ein Vorschlag (Gemeinde-Ebene, ohne Gewähr für Ortsteile); kein Treffer → `keine` mit Hinweis „TAB nicht erkannt – bitte wählen“.
- **Eigene Zuordnung (Wunsch des Auftraggebers 11.12.2026):** Unter Einstellungen › Checklisten pflegt der Administrator eine Tabelle „TAB-Zuordnung der Orte“ (Ort → Profil). Sie geht der mitgelieferten Liste vor: neue Orte (z. B. Ortsteile, Holzminden) ergänzen, falsche umhängen, mit „Keine TAB“ einen Vorschlag abschalten. Speicherung in der Einstellung `tabzuordnung`, je Ort ein Feld `o_<Ortschlüssel>` = `{ ort, tab }` (Ortschlüssel: nur `a–z0–9_`, max. 38 Zeichen); Entfernen setzt das Feld auf `null`. Die Liste zeigt eigene Einträge und darunter (eingeklappt) die mitgelieferte Zuordnung zum Nachschlagen.

### A2 Checklisten

- Drei Listen je Anlagenart: `ibn` (neu, Titel „Abnahme & Aufschaltung“), `uebergabe`, `unterweisung`.
- Stand einer Checkliste = Grundliste (eigene des Administrators oder mitgeliefert) **+ TAB-Punkte** des geltenden Profils (in ihrer Gruppe; unbekannte Gruppe → neue Gruppe am Ende vor „Weitere Punkte“) **+ Textersetzungen** `ersetzt` für P-TAB-Punkte der Grundliste.
- TAB-Punkte sind `P-TAB`: vorangekreuzt, Abwahl nur mit Begründung (wie `P`). Die Kennzeichnung zeigt den Profilnamen als Hinweis („TAB Region Hannover 01/2025“).
- Profil `keine`: P-TAB-Punkte der Grundliste bleiben allgemein und wie bisher nicht vorangekreuzt; Abwahl ohne Begründung.
- Festschreiben beim Abschluss nimmt TAB-Name und -Stand mit (`cktab = { id, name, stand }` (kein ck_-Feld, sonst zählte es als Punkt)); danach wirkt das Profil nicht mehr.
- Wechsel der TAB im offenen Vorgang: Haken der TAB-Punkte des alten Profils bleiben gespeichert, erscheinen aber nicht mehr; Grundpunkte unverändert. Rückfrage vor dem Wechsel, wenn schon Haken gesetzt sind.
- Dokument (Unterweisungsprotokoll, Übergabebericht, IBN-Protokoll): Zeile „Geltende TAB: <Name>, Stand <Stand>“ und die angehakten Punkte.

### A3 Kopf der Checkliste (Auswahlmenü)

```
Checkliste Abnahme & Aufschaltung   12 angehakt
Geltende TAB: [ Region Hannover (01/2025) ▾ ]  aus dem Objekt · Quelle ↗
⚠ (nur bei Warnung) Fassung älter als 3 Jahre – vor Projektbeginn prüfen
```
- Auswahl listet alle Profile; Vorbelegung = geltende TAB. Kleintext: „aus dem Objekt“ / „aus dem Ort vorgeschlagen“ / „nur für diesen Vorgang“.
- Ändern schreibt `tab` am Vorgang. Knopf „als Standard für das Objekt“ (Recht wie Objekt bearbeiten) schreibt `objekt.tab` und leert `vorgang.tab`.
- Objektseite: Zeile „Geltende TAB“ mit Auswahl (Vorschlag aus dem Ort grau, wenn leer).

### A4 IBN: Checkliste „Abnahme & Aufschaltung“

- Phasenabschnitt `checkliste` für IBN (nicht Meldertausch). Speicherung an der Prüfung (`ck_<id>`), Abschluss der IBN schreibt fest.
- Grundliste BMA (Gruppen und Punkte aus dem Katalog übernommen, IDs bleiben, damit alte Werte sich zuordnen lassen):
  - **Unterlagen vor Beginn**: u01–u05 (P)
  - **Abnahme**: g03, g05, g07, g08 (P); neu: `ab_ibs` „Inbetriebsetzungsprotokoll erstellt (Positivliste aller Prüfungen)“ P, DIN 14675-1, 8.3; `ab_sv` „Prüfbericht eines Prüfsachverständigen liegt vor (mängelfrei)“ P-TAB; `ab_sv_loesch` „SV-Bericht für angeschaltete Löschanlagen/Brandfallsteuerungen“ E
  - **Aufschaltung**: w1–w7 (P bzw. P-TAB wie bisher im Katalog markiert; ohne Markierung P-TAB)
  - **Dokumentation an der Anlage**: d01, d02, d03, d07, d08
  - **Voraussetzungen aus anderen Vorgängen** (nur Anzeige, nicht anhakbar): „Einweisung der Betreiberpersonen“ → Status des Unterweisungs-Vorgangs desselben Auftrags (abgeschlossen ✓ / offen / fehlt – mit Link bzw. „＋ Unterweisung anlegen“).
- Andere Anlagenarten: dieselben vier Gruppen aus deren Katalogabschnitten mit gleichen IDs (sofern vorhanden); fehlt ein Abschnitt, fehlt die Gruppe.
- Der IBN-Katalog behält die vier Abschnitte mit dem Merkmal `"checkliste": true`. `ibn.js` blendet sie aus, wenn die Prüfung das Feld `ckab: true` trägt (neue IBNs bekommen es beim Anlegen). Laufende und abgeschlossene IBNs ohne `ckab` bleiben unverändert (Abschnitte in den Prüfpunkten, Protokoll wie bisher).
- Werte alter Katalogpunkte (`i_<abschnitt>` mit `e: 'OK'`) werden **nicht** übernommen; nur neue IBNs nutzen die Checkliste.

### Tabelle Z – Zugehörigkeit der bestehenden Punkte

| Punkt (bisher) | bisher in | künftig in | Grund |
|---|---|---|---|
| ue_konzept „Konzept liegt vor“ | Übergabe | IBN (u01 deckt es ab → entfällt in Übergabe) | Unterlage vor Inbetriebsetzung |
| ue_abweichung | Übergabe | bleibt, Text „Abweichungen vom Konzept dem Betreiber erläutert“ | Übergabe der Dokumentation |
| ue_ibn, ue_funktion | Übergabe | IBN (ab_ibs) → entfällt in Übergabe | Phase 8 |
| ue_schall | Übergabe | entfällt (IBN-Schallmessung) | Phase 8 |
| ue_abnahme_sv | Übergabe | IBN (ab_sv) → entfällt | Abnahme/Aufschaltung |
| ue_abnahme_maengel | Übergabe | bleibt, Text „Mängelliste mit Fristen und Ersatzmaßnahmen übergeben“ | Übergabe |
| ue_aufschaltung, ue_probealarm | Übergabe | IBN (w7) → entfallen | Aufschaltung |
| ue_fsd | Übergabe | IBN (w3) → entfällt; bleibt ue_schluessel | Aufschaltung |
| ue_doku_*, ue_vertrag_*, ue_uebergang | Übergabe | bleiben | Phase 9 Übergabe |
| ue_unterweisung | Übergabe | bleibt (Verweis auf Unterweisung) | Voraussetzung der Übergabe |
| neu ue_betriebsbuch „Betriebsbuch übergeben, Übergabe und Einweisung eingetragen“ | – | Übergabe, P, DIN VDE 0833-1, 5.4 | |
| neu ue_aushang „Aushang an der BMZ: eingewiesene Personen, Instandhalter, Kurzbedienungsanleitung“ | – | Übergabe, P-TAB | |
| u_ue_aufschaltung „Aufschaltung und Probealarm erläutert“ | Unterweisung | bleibt | Erläuterung, keine Prüfung |
| neu u_fw_rueckstellen „FBF/FAT bedient nur die Feuerwehr; keine Rückstellung vor Eintreffen“ | – | Unterweisung, P-TAB | alle TABs |
| neu u_rolle_drei „Mindestens drei erreichbare eingewiesene Personen benannt“ | – | Unterweisung, E (in Profilen P-TAB per `ersetzt`/Zusatz) | |
| SAA/EMA/RWA/FSA/SIBE ue_*_unterw, ue_*_uebergang | Übergabe | bleiben | |
| SAA ue_saa_pegel „STI gemessen“ | Übergabe | entfällt (IBN-Schallmessung) | Phase 8 |

### A5 TAB-Punkte je Profil (Inhalt von `web/tab.json`)

Texte in eigenen Worten, kurz. Gruppe in Klammern. `I` = Liste ibn, `Ü` = uebergabe, `U` = unterweisung.

**hannover-stadt** – LHH, Fachbereich Feuerwehr, TAB/Merkblatt T-01, Stand 01/2026, Regionsleitstelle Hannover, Konzessionär Siemens (Laatzen)
- I (Aufschaltung): Aufschaltantrag mind. 8 Wochen vor Anschalttermin · Abnahmetermin mit 14 Tagen Vorlauf · Konzept von der Feuerwehr Hannover bestätigt · Antragsteller und Errichter (oder Vertreter) bei der Abnahme anwesend · Prüfmelder an der Erstinformationsstelle bei IP-Übertragung
- I (Feuerwehrperipherie): FSD 3 mit einem überwachten Zylinder; Umstellschloss „Schließung Feuerwehr Hannover“ mit Freigabe bestellt; FSD-Vereinbarung in zwei Ausfertigungen · FBF auf 1,60 m, FAT auf 1,70 m, Profil-Halbzylinder bauseits · mind. 3 Ersatzscheiben und Schilder „Außer Betrieb“ an der BMZ
- I (Dokumentation an der Anlage): Laufkarten A3 farbig nach Gestaltungsrichtlinie AGBF/LFV, vor Installationsbeginn freigegeben · Feuerwehrplan-Entwurf zur Abnahme, Endfassung spätestens 4 Wochen danach
- I (Abnahme): SV-Prüfung auch bei Objekten außerhalb § 30 DVO-NBauO
- Ü (Dokumentation): eingewiesene Personen an der BMZ ausgehängt und über den Konzessionär der Leitstelle gemeldet · FSD-Instandhaltung nur mit Schlüsselträger der Feuerwehr (Termin 14 Tage vorher) erläutert · Fehlalarmkosten nach Gebührensatzung erläutert
- U (Feuerwehr-Peripherie): Betreiber erhält keinen Schlüssel zu FBF/FAT
- ersetzt `u_fw_laufkarten`: „Laufkarten (A3, Gestaltungsrichtlinie AGBF/LFV): Aufbewahrung im Depot und Aktualisierung erklärt“

**region-hannover** – Region Hannover, FB Öffentliche Sicherheit, Team Brandschutz, Stand 01/2025, Regionsleitstelle Hannover, Konzessionär Siemens, Nebenclearingstelle Bosch
- I (Aufschaltung): Teilnehmeranschlussvertrag mit dem Konzessionär vor dem Anschalttermin · Umstellschloss, Halbzylinder und Schlüsselvereinbarung 6 Wochen vor Abnahme bei der Stadt/Gemeinde beantragt · Vertreter der Stadt/Gemeinde bei der Abnahme (FSD, Schließung) · Nachweis der Störweiterleitung an eine ständig besetzte Stelle · SAA: Anschaltprotokoll nach DIN VDE 0833-4
- I (Unterlagen vor Beginn): Vorabzug Feuerwehrplan und Laufkarten 6 Wochen vor Abnahme, Nachweise 14 Tage vorher eingereicht
- I (Feuerwehrperipherie): FSD 3 mit mind. zwei identischen Schlüsselsätzen · Erstinformationsstelle als „FIBS“, Gehäuse RAL 3000, Schild „Feuerwehr-Laufkarten“, Planfach mit CL1-Schloss · mind. 3 Ersatzgläser
- I (Dokumentation an der Anlage): Laufkarten A3 laminiert, zweiseitig, mit Reiter nach Gestaltungsrichtlinie der Region; je Melderart eine Musterkarte freigegeben · Feuerwehrplan vorab freigegeben, A3 laminiert
- I (Abnahme): Prüfbericht des Sachverständigen mängelfrei
- Ü (Dokumentation): eingewiesene Personen über den Konzessionär an die Regionsleitstelle gemeldet · Betreiber hält Laufkarten und Feuerwehrplan aktuell und meldet Änderungen
- U (Feuerwehr-Peripherie): FSD/FSE und Schließung der Gemeinde erklärt
- ersetzt `u_fw_laufkarten`: „Laufkarten (A3 laminiert, Reiter, Gestaltungsrichtlinie Region): Aufbewahrung und Aktualisierung erklärt“

**peine** – LK Peine, Brandschutzdienststelle, AB-BMA 06/2025, IRLS Braunschweig-Peine-Wolfenbüttel
- I (Unterlagen vor Beginn): Planungsgespräch mit der Brandschutzdienststelle · Fachplaner zertifiziert · Laufkartenentwürfe mind. 2 Wochen vor Abnahme
- I (Abnahme): Inbetriebsetzungsprotokoll auf Formular Anhang C, Abnahmeprotokoll Anhang D · Betreiberbestätigung eingewiesenes Personal (Anhang B) · **Einweisungsprotokoll der örtlichen Feuerwehr (Anhang F) spätestens zur Abnahme** · Stadt-/Gemeindebrandmeister informiert · Abnahme-/Aufschaltbescheinigung VdS oder SV für Löschanlagen spätestens zur Aufschaltung
- I (Aufschaltung): Stör- und Sabotagemeldungen nicht auf die Leitstelle
- I (Feuerwehrperipherie): FSD 3, jeder Schlüssel einzeln überwacht; Schlösser mit Freigabe; Schlüsselprotokoll · Handfeuermelder rot nur bei Durchschaltung, Hausalarm blau (RAL 5010)
- I (Dokumentation an der Anlage): Laufkarten A3 laminiert und versteift, Reiter, Blankokarten für unbelegte Gruppen, Sonderkarten „Weg zur BMZ“/„Weg zur SPZ“ · Linienbelegungsverzeichnis und Blockschaltbild
- Ü (Dokumentation): mind. drei eingewiesene Personen, Eintreffen in höchstens 30 Minuten · Kurzbedienungsanleitung an der BMZ · Mängelliste mit Fristen und Ersatzmaßnahmen (Anhang D)
- U (Abschaltungen und Ersatzmaßnahmen): Anlage nach Alarm teilweise/voll betriebsbereit schalten, Melder/Gruppe abschalten und Kompensationsmaßnahmen veranlassen geübt
- U (Feuerwehr-Peripherie): Einweisung der örtlichen Feuerwehr: Begehung, BMA, FSD und Blitzleuchte, Zufahrt, Laufkarten

**braunschweig** – Berufsfeuerwehr Braunschweig, AB-BMA 30.04.2026, IRLS BS/PE/WF, Konzessionäre Bosch und Siemens
- I (Unterlagen vor Beginn): Planungsgespräch · Laufkarten als PDF mind. 2 Monate vor Abnahme · Anmeldung (Anhang A) mind. 4 Wochen vor Abnahme
- I (Abnahme): Sachverständigen-Abnahme vor der Abnahme durch die Brandschutzdienststelle · eingewiesene Personen mit Objektverantwortung bis zur Abnahme hinterlegt
- I (Aufschaltung): Stör- und Sabotagemeldungen nicht auf die Leitstelle
- I (Feuerwehrperipherie): FSD 3, mind. zwei Schlüsselsätze, keine Öffnung im Umkreis von 1 m · FSE VdS, höchstens 1,80 m, Staubschutzblende „F“, keine Vandalismusrosette
- I (Dokumentation an der Anlage): Laufkarten A3 quer, laminiert und versteift; digital optional (mind. 2 Tablets ab 11″ plus Papiersatz); Sonderkarten „Weg zur BMZ“, Sprinkler je Gruppe
- Ü (Dokumentation): drei Ansprechpartner und E-Mail, rund um die Uhr, Eintreffen in höchstens 30 Minuten · Ausfall oder ÜE-Abschaltung über 24 h: Bauaufsicht informieren

**schaumburg** – LK Schaumburg, TAB 03/2024, IRL Schaumburg/Nienburg, Provider Bosch und Siemens
- I (Abnahme): Fachunternehmerbescheinigung eines VdS-zertifizierten Betriebs · Feuerwehr- und Einsatzpläne 3 Werktage vor Abnahme bei der Leitstelle
- I (Feuerwehrperipherie): Erstinformationsstelle als „FIBS“ · Schließung über das Ordnungsamt der Kommune, Halbzylinder der Kommune · FSE vorhanden · Blitzleuchte rot, gelb je Löschanlage · Ersatzscheiben und Schilder
- I (Dokumentation an der Anlage): Laufkarten nach Gestaltungsrichtlinie AGBF/LFV, je Melderart mind. eine Karte freigegeben
- Ü (Dokumentation): Abschaltungen mit der Leitstelle abstimmen und zurückmelden · drei Personen im Feuerwehrplan
- U (Feuerwehr-Peripherie): keine Rückstellung vor Eintreffen der Feuerwehr

**gifhorn** – LK Gifhorn, Brandschutzdienststelle, AB BMA 01.03.2024, Leitstelle LK Gifhorn
- I (Abnahme): **Einweisungsprotokoll der Feuerwehr (A.6) und Personaleinweisung (A.7) vor Vergabe des Aufschalttermins** · SV-Bericht für Löschanlagen
- I (Feuerwehrperipherie): Feuerwehr-Doppelschließung
- I (Dokumentation an der Anlage): Laufkarten A3, je Melderart als PDF freigegeben; eigene Laufkarte für das FSE
- U (Abschluss): Personaleinweisung mit Unterschrift jeder Person und Firmenstempel
- U (Feuerwehr-Peripherie): Einweisung der Feuerwehr inkl. Umgang mit dem Betriebsbuch

**celle** – LK Celle, Aufschaltbedingungen FEL/RLS, 29.01.2020, **Warnung veraltet**
- I (Aufschaltung): Antrag mind. 8 Wochen vor Anschalttermin · Abnahme mit 14 Tagen Vorlauf · FSD-Inbetriebnahme durch die Kommune
- I (Dokumentation an der Anlage): Laufkarten A3 laminiert, **zwei Sätze**, Reiter, freigegeben durch den Brandschutzprüfer

**hameln-stadt** – Feuerwehr Hameln, TAB 06/2026, KRL Weserbergland, **Warnung teilweise ausgewertet**
- I (Aufschaltung): Anzeige mind. 10 Wochen vor Aufschaltung
- I (Abnahme): Fachunternehmerbescheinigung

**hameln-pyrmont** – LK Hameln-Pyrmont, Amt für Feuerwehr, Katastrophenschutz und Rettungsdienst, Juni 2026 (Kreisseite nennt auch September 2026), KRL Weserbergland, **Warnung teilweise ausgewertet** – nur Grundliste plus
- I (Aufschaltung): Gestattungsnehmer für die Übertragung mit dem Landkreis geklärt

**hildesheim-stadt** – Berufsfeuerwehr Hildesheim, TAB 2025, **Warnung teilweise ausgewertet** · I (Aufschaltung): Abnahmetermin mit 14 Tagen Vorlauf

**hildesheim-lk** – LK Hildesheim, 12/2017, **Warnung veraltet** – nur Grundliste

**salzgitter** – Fachdienst Feuerwehr Salzgitter, AB BMA 2022 · U (Feuerwehr-Peripherie): keine Rückstellung vor Eintreffen der Feuerwehr

**wolfsburg** – BF Wolfsburg, Hinweise 07/2014, **Warnung veraltet** · Ü (Verträge): gültiger Wartungsvertrag

**nienburg** – keine TAB gefunden, IRL Schaumburg/Nienburg, **Warnung anfragen** – nur Grundliste

**keine** – „Keine TAB / allgemein“ – nur Grundliste

## Teil B – Aufträge und Vorgänge aufräumen

Skizze (Desktop, IBN):
```
Auftrag A-9 Neubau Halle                                    (Pfad darüber unverändert)
┌ Auftrag ────────┐ ┌───────────────────────────────────────────────────────────┐
│ Übersicht        │ │ Inbetriebnahme [offen] 06.12.2026 · BMA 4711 [Protokoll][⋯]│
│ Termine          │ │ Musterbau GmbH › Musterbau Halle · Anna Admin   TAB Region ▾│
│ Pläne            │ ├───────────────────────────────────────────────────────────┤
│ PHASEN           │ │ Überblick Prüfung Prüfpunkte Schallmessung Checkliste Mehr▾│
│ ● Montage        │ └───────────────────────────────────────────────────────────┘
│ ● Montage 2      │  Prüfpunkte: Abschnittsliste links (nur bei „Prüfpunkte“)
│ ◐ Inbetriebnahme │
│ ○ Unterweisung   │
│ Gesamt           │
└──────────────────┘
```

### B1 Phasenkopf
- Eine Kopfkarte: Zeile 1 Name der Phase, Statusmarke, Datum, Anlage kurz (`F.anlageTitel(a, true)`), rechts die Knöpfe des Vorgangs (IBN: „Protokoll ansehen“; „Abbrechen“ und Seltenes im Menü „⋯“). Zeile 2 (klein, grau): Kunde › Objekt, Techniker; rechts die geltende TAB (nur bei IBN/Unterweisung/Übergabe) als Link zur Checkliste.
- Die eingebettete Vorgangsseite zeigt **keinen** eigenen Titel und keine Knopfleiste mehr, wenn sie im Phasenreiter läuft (Option `eingebettet: true`); Knöpfe wandern in den Phasenkopf.

### B2 Eine Abschnittsleiste
- Eine Zeile ohne Umbruch: Hauptabschnitte je Phasenart sichtbar, der Rest unter „Mehr ▾“ (Ausklappmenü; aktiver Abschnitt aus „Mehr“ steht sichtbar als Ersatz des Knopfs „Mehr“ mit Name).
  - Einsatz: Überblick · Bericht · Aufgaben · Zeiten · Material │ Mehr: Dokumente, Notizen, Bemerkungen, Mängel
  - Unterweisung/Übergabe: Überblick · Checkliste · Bericht · Aufgaben │ Mehr: Zeiten, Dokumente, Notizen, Bemerkungen, Mängel
  - IBN: Überblick · Prüfung · Prüfpunkte · Schallmessung · Checkliste · Bericht │ Mehr: Anlage, Pläne, Dokumentation, Aufgaben, Zeiten, Material, Notizen, Bemerkungen, Mängel
  - Meldertausch: Überblick · Anlage · Prüfung · Bericht │ Mehr: Rest
  - Wartung/Inspektion: Überblick · Prüfschritte · Mängel · Abschluss │ Mehr: Rest
- Leiste scrollt waagerecht, wenn sie trotzdem nicht passt (Handy), „Mehr“ bleibt rechts sichtbar.
- IBN: Die IBN-Seitenleiste erscheint **nur** im Abschnitt „Prüfpunkte“ und enthält nur noch die Katalogabschnitte (ohne Übersicht, Pläne, Anlage, Prüfung, Schallmessung, Dokumentation, Bericht – die haben eigene Abschnitte). Zähler „n offen“ bleiben. „Weiter/Zurück“ blättert innerhalb der Prüfpunkte.
- Der Überblick der IBN (bisher „kopf“ mit Notizen und Angaben zur Anlage) bleibt, aber ohne doppelten Titel.

### B3 Überblick
- Statt Kacheln eine Kennzahlenzeile `#ph-kennzahlen` (Auftrag: `#au-kennzahlen`): „2 h · 0 Material · 0 Aufgaben · 1 Mangel offen“; Wert 0 grau, Werte > 0 normal, „überfällig“ und „Mängel offen“ > 0 rot. Jede Zahl verlinkt den Abschnitt.
- Eine Karte „Als Nächstes“: nächste Termine (max. 3) und offene Aufgaben (max. 5) zusammen; leer → eine Zeile „Nichts geplant“.
- Auftrag-Übersicht: Stammdaten als zweispaltige Kurzliste (Kunde, Objekt, Anlagen, Ansprechpartner, Techniker, Status); Nummer/Titel/Datum stehen schon im Seitentitel und entfallen in der Liste.

### B4 Auftrag-Seitenleiste
- Gruppenüberschrift „Phasen“; vor jeder Phase ein Statuspunkt (● abgeschlossen grün, ◐ laufend/offen blau, ○ ohne Datum grau).
- Handy (< 700 px): Seitenleiste wird ein Auswahlfeld „Reiter: [Inbetriebnahme ▾]“ statt des waagerechten Streifens.

### B5 Nicht-Ziele
- Keine neuen Daten, keine Änderung an Speicherung oder Protokollen; alte Links (`#/ibn/<id>/<schritt>`) funktionieren weiter.
- Kein neues Farbschema.

## Tests (Überblick)
- Teil A: `tab_test.mjs` (Ort-Zuordnung, geltendeTab-Kette, Profil-Datei vollständig/eindeutig), `checklisten_test.mjs` (Zusammenbau Grundliste + TAB + ersetzt, P-TAB vorangekreuzt bei Profil, Festschreiben mit ck_tab, Tabelle Z), `katalog_test.mjs` (vier Abschnitte mit `checkliste: true` je Typ), `browser_tab_checkliste.py` (Auswahl, Objekt-Standard, IBN-Checkliste, Voraussetzung Unterweisung, alte IBN unverändert).
- Teil B: `browser_layout.py`/neu `browser_phasenkopf.py` (eine Abschnittsleiste ohne Umbruch bei 1280 px, „Mehr“, IBN-Seitenleiste nur in Prüfpunkten, keine doppelte Überschrift, Handy-Auswahlfeld, Kennzahlenzeile) und Anpassung der bestehenden Browsertests an neue Selektoren.

## Anhang Q – Quellen (Stand Prüfung 11.12.2026)
- LHH TAB 01/2026: hannover.de, „TAB_2026_Ohne_Anlagen_FINAL.pdf“
- Region Hannover TAB 01/2025: hannover.de, „TAB Region Hannover 2025-01.pdf“
- LK Peine AB-BMA 06/2025: landkreis-peine.de (3583_276_1.PDF)
- Braunschweig AB-BMA 30.04.2026: braunschweig.de
- LK Schaumburg TAB 03/2024: schaumburg.de (3020_3636_1.PDF)
- LK Gifhorn AB BMA 03/2024: landkreis-gifhorn.de
- LK Celle 01/2020: Spiegel din-14675.de
- Stadt Hameln TAB 06/2026: hameln.de · LK Hameln-Pyrmont: hameln-pyrmont.de
- Stadt Hildesheim TAB 2025: feuerwehr.stadt-hildesheim.de · LK Hildesheim 12/2017: Spiegel
- Salzgitter 2022: salzgitter.de · Wolfsburg 07/2014: wolfsburg.de
- Normen: DIN 14675-1:2020-01, DIN VDE 0833-1:2014-10, DIN VDE 0833-2, DIN VDE 0833-4:2024-06 (Zitate aus Sekundärquellen, vor verbindlicher Formulierung im Original abgleichen)
