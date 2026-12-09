# Prüfbericht 1.6.0 – Kundenlisten-Import und Anlagenabgleich, Klärungsliste

Stand 09.12.2026 · Branch `v1.6.0` · Gesamtlauf auf `47a7ed3`, nach den Korrekturen der Prüfrunde wiederholt auf `a7e1b44` (Server, Sicherheit,
Oberfläche) und `49dd064` (Planung, Simulator, Import-Browsertests) – Einzelheiten in A.3 ·
Spec `docs/superpowers/specs/2026-12-06-kundenimport-1.6.0-design.md` (Abschnitt 8).

Grundsätze dieses Berichts:
- **Jede Zahl stammt aus einem Lauf** dieses Gesamtlaufs; Befehl und Ausgabedatei stehen dabei. Die Ausgabedateien liegen unter
  `tests/ergebnisse/gesamtlauf-1.6.0/` (nicht im Git, reproduzierbar). Zahlen früherer Entwicklungsläufe sind ausdrücklich als solche gekennzeichnet.
- **Nur erfundene Testdaten.** Es wurden keine produktiven Kundendaten gelesen oder verwendet (auch nicht `Fachwissen/Wartungsplan_test.xlsx`, nur dessen Spaltenschema aus dem Auftrag).
- **Erfolgreiche, fehlgeschlagene und nicht durchgeführte Tests sind getrennt** (Abschnitt A.3, H, J.4).
- **Keine Zugangsdaten:** Gefundene Zugangsdaten, Kennwörter oder private Schlüssel werden hier nicht offengelegt (Abschnitt I.4).
- Gliederung A–J: Der Wortlaut des ursprünglichen Auftrags (Abschnitte 9.1–9.15, Prüfbericht A–J) war im Entwicklungsverlauf nicht mehr
  abrufbar; die Abschnitte sind nach Spec 8 benannt (Entscheidung S11 in J.1).

---

## A. Zusammenfassung und Bewertung

### In Kürze
Der neue Kundenlisten-Import wurde mit erfundenen Kundenlisten sehr oft automatisch durchgespielt – kleine Listen mit etwa 60 Kunden
(20 verschiedene Testwelten mit je 12 Listen hintereinander) und große Listen mit rund 1 550 Kunden und bis zu 4 700 Zeilen. Dabei hat das
Programm **nie zwei verschiedene Kunden oder Anlagen zusammengeführt**. Auf dem geprüften Endstand hat es auch **nie von sich aus eine Anlage
falsch zur Kündigung vorgeschlagen**; ein solcher Fehler (zwei Vorschläge in einer großen Testreihe) wurde in der Prüfrunde gefunden und behoben.
Falsche Vorschläge gab es sonst nur nach absichtlich falschen Entscheidungen der Zufallsstrategie (E.4). In wenigen
Fällen hat es einen vorhandenen Kunden bzw. eine Anlage nicht wiedererkannt und neu angelegt – immer mit Hinweis, und immer in Lagen, in denen
sich Kunden-Nr. und Anschrift bzw. Anlagennummer und Standort gleichzeitig geändert hatten. Derselbe Import zweimal ändert nichts, ein Fehler
beim Speichern lässt den Bestand unverändert, Anschriften und Prüfhistorie bleiben erhalten. Die Oberfläche wurde in Chrome bei Handy-, Tablet-
und PC-Breite geprüft. **Nicht** geprüft wurde auf einem echten Android-Gerät und mit echten Kundenlisten. Bewertung: **bedingt freigegeben**.

### Begriffe
| Begriff | Bedeutung |
|---|---|
| Seed | Startzahl des Zufallsgenerators. Gleicher Seed = genau dieselbe erfundene Testwelt und dieselben Listen; so ist jeder Lauf wiederholbar. |
| Politik (Entscheidungsstrategie) | Wie der Simulator anstelle des Menschen Klärungsfälle und Rückfragen beantwortet: „richtig“ (wie ein Kenner der wahren Daten), „später“ (alles offen lassen), „zufällig“ (beliebig, auch falsch – prüft, ob Fehlbedienung das Programm aus dem Tritt bringt). |
| FP (falsch positiv) | Falschzusammenführung: Das Programm ordnet eine Zeile einem falschen Kunden bzw. einer falschen Anlage zu. Schwerster Fehler. |
| FN (falsch negativ) | Übersehener Treffer: Ein Kunde bzw. eine Anlage steht schon im Bestand, wird aber als neu angelegt (Doppel). |
| Klärungsfall | Zeile, bei der das Programm unsicher ist; sie wird nicht übernommen, sondern in der Klärungsliste vom Menschen entschieden. |
| Benutzerfolge | Folge einer absichtlich falschen Entscheidung der Politik „zufällig“; wird getrennt gezählt, nicht als Programmfehler (Regeln in J.3). |
| Herkunft / Fingerabdruck | An jeder importierten Anlage merkt sich das Programm Datei, Tag, Zeile und einen Fingerabdruck des Zeileninhalts. Wird dieselbe Datei am selben Tag erneut eingelesen, erkennt es seine eigenen Zeilen daran wieder – nur bei gleichem Inhalt. |
| Commit | Ein gespeicherter Stand des Programmcodes mit Kennung (z. B. `4edfed5`); damit ist genau festgelegt, welcher Code geprüft wurde. |

### A.1 Bewertung: **BEDINGT FREIGEGEBEN**

Begründung:
- Node-, Server-, Sicherheits- und Kopplungstests ohne Fehler; Simulator 23 von 23 Seeds bestanden (Seeds 1–20 und 101–103 mit je drei
  Benutzerpolitiken) und Seed 104 mit 12 großen Listen in allen drei Politiken bestanden; die import-spezifischen Browsertests
  (browser_import 262 ok, browser_kundenimport, browser_layout 249 ok) ohne Fehler (Tabelle A.3).
- **Zwei Browsertests scheiterten im ersten Gesamtlauf** (browser_kopplung, browser_v151). Ursachen gefunden und behoben: ein vorbestehender
  Fehler in Einstellungen › Konto & Geräte bzw. E-Mail (Neuzeichnen während des Ladens) und ein Zeitablauf im Test; danach je 3 × bestanden (H.3).
- **Falschzusammenführungen durch das Programm: 0** in allen Läufen (Kunden und Anlagen, alle Politiken, auch in den Szenarien gleiche Datei,
  Reihenfolge, Wiederholung). **Falsche Kündigungsvorschläge durch das Programm: 0** auf dem Endstand `49dd064` (in Wiederholung 1: 2, behoben). Unter der Zufallspolitik gab es falsche
  Kündigungsvorschläge als Folge absichtlich falscher Entscheidungen (Seeds 1–20: 1 848; 101: 187; 102: 156; 103: 223; 104: 2 042); sie zählen
  nicht als Programmfehler. Diese Ausnahme war in der ersten Fassung des Simulators zu weit gefasst und wurde in der Prüfrunde eingeengt; alle
  Fälle erfüllen auch die engere Regel; dabei wurden in Seed 104 zwei Vorschläge sichtbar, die das Programm selbst verursacht hatte (Anlage eines
  ausgeblendeten Kunden mit der Nr. einer zurückgestellten Zeile) – behoben in `49dd064` (E.4, J.3).
- **Übersehene Treffer (FN):** 14 Zählungen in 72 Politik-Läufen (Kunden 11, Anlagen 3) aus 7 verschiedenen Zeilen, jede einzeln in E.3 mit
  Ursache. Sie entstehen dort, wo die Regeln bewusst „neu + Hinweis“ bzw. eine Rückfrage vorsehen (Kunden-Nr. verschieden und Anschrift
  fehlt/widerspricht; Objekt umgezogen), oder als Folge früherer Zufallsentscheidungen. Keine verliert Daten; es entsteht ein Doppel mit
  Hinweis, das über die Klärungsliste zusammengeführt werden kann.
- Wiederholung derselben Liste: 0 Änderungen in allen 792 Liste-×-Politik-Läufen; Fehlereinspeisung 264/264 und veralteter Stand 24/24 ohne
  Änderung am Bestand; Anschriften und Historie unverändert (Integritätsfehler 0).

Bedingungen (warum nicht „FREIGEGEBEN“):
1. **Nicht auf echter Hardware geprüft** (J.4): Android-App auf einem echten Gerät, Neustart der App während der Übernahme, voller Speicher,
   Windows-Server. Die Übernahme „ganz oder gar nicht“ ist nur im Browser (IndexedDB, Chrome) und im Simulator geprüft.
2. **Handprüfung mit den 12 Testlisten** (Abschnitt D.3) auf der Zielinstallation ist nicht durchgeführt; der automatische Browsertest führt
   denselben Ablauf aus (bestanden), ersetzt aber nicht den Blick des Anwenders.
3. **Abgleich mit dem Server in Paketen** (Abweichung S1): Der Server kann kurzzeitig einen Teil eines Imports halten, bis alle Pakete
   angekommen sind; auf dem Gerät gilt „ganz oder gar nicht“.
4. Die ersten echten Importe sollten in der Vorschau sorgfältig angesehen werden (echte Servex-Listen mit Sonderfällen sind absichtlich nicht geprüft).
5. Die Tests, die nach den Korrekturen der Prüfrunde nicht erneut liefen (kopplung_test, Android-Rauchtest, Browsertests ablauf, neu12, pruefung2,
   v13, v131, v14, v152, weitere, speicher_last), stammen vom Stand `47a7ed3`; die Korrekturen danach betreffen sie nicht unmittelbar, ein erneuter Lauf vor der Auslieferung wird empfohlen.

### A.2 Was wurde geprüft (Kurzfassung)
Planung (Erkennung), Änderungsliste und Übernahme laufen im Simulator mit **demselben Code wie im Browser** (Speicher austauschbar). Der Generator
erzeugt erfundene Welten mit Soll-Identität jeder Zeile; der Simulator importiert Liste für Liste, entscheidet Klärungsfälle nach drei Politiken
(richtig / später / zufällig) und vergleicht nach jedem Schritt Soll und Ist. Dazu Unit-Tests, Server- und Sicherheitstests (neue Art `klaerung`
mit Rechten) und Browsertests der Oberfläche bei 390/820/1440 px.

### A.3 Ergebnisübersicht (09.12.2026)

Drei Durchgänge: der **Gesamtlauf** auf `47a7ed3` (Ausgaben direkt in `tests/ergebnisse/gesamtlauf-1.6.0/`), nach den Korrekturen der
Prüfrunde die **Wiederholung 1** auf `a7e1b44` (`…/fix1/`: Server, Sicherheit, browser_kopplung, browser_v151, browser_layout) und nach der
Korrektur der Planung (`49dd064`) die **Wiederholung 2** (`…/fix2/`: alle Node-Tests, Lasttests, Simulator vollständig, browser_import,
browser_kundenimport). Es gilt jeweils der letzte Durchgang; Zeilen mit „Gesamtlauf“ wurden nach den Korrekturen nicht erneut ausgeführt.

| Bereich | Befehl | Ausgabedatei | Ergebnis |
|---|---|---|---|
| Abgleich (Normalisierung, Wörterbuch) | `node tests/abgleich_test.mjs` | fix2/node-abgleich_test.txt | 92 bestanden, 0 fehlgeschlagen |
| Fachlogik | `node tests/fach_test.mjs` | fix2/node-fach_test.txt | 77 / 0 |
| Kundenplanung | `node tests/kundenplan_test.mjs` | fix2/node-kundenplan_test.txt | 269 / 0 |
| Klärungsliste | `node tests/klaerung_test.mjs` | fix2/node-klaerung_test.txt | 146 / 0 |
| Übernahme | `node tests/import_uebernahme_test.mjs` | fix2/node-import_uebernahme_test.txt | 174 / 0 |
| Leser | `node tests/leser_test.mjs` | fix2/node-leser_test.txt | 20 / 0 |
| Last Planung 5 000 Zeilen | `node tests/import_last.mjs` | fix2/node-import_last.txt | Exit 0: a 1,11 s · b 0,46 s · c 4,11 s · d 7,82 s (Grenze je 10 s); Fingerabdrücke der Pläne in allen drei Durchgängen gleich |
| Last Anlagen (1 Kunde, viele Anlagen) | `node tests/anlagen_last.mjs` | fix2/node-anlagen_last.txt | Exit 0: 4,55 s (Grenze 15 s) |
| Server | `python3 tests/server_test.py` | fix1/py-server_test.txt | 110 Prüfungen bestanden |
| Server 1.4 | `python3 tests/server_test_v14.py` | fix1/py-server_test_v14.txt | 69 Prüfungen bestanden |
| Sicherheit | `python3 tests/sicherheit_test.py` | fix1/py-sicherheit_test.txt | 174 Prüfungen bestanden (44 Fälle; neu: gemischtes Paket) |
| Kopplung | `python3 tests/kopplung_test.py` | py-kopplung_test.txt (Gesamtlauf) | 155 Prüfungen bestanden |
| Rauchtest Android-Start (am PC) | `cd android && PYTHONPATH=..:../lib:app/src/main/python python3 ci/smoke.py` | py-android-smoke.txt (Gesamtlauf) | Exit 0, alle Punkte „ok“ |
| Simulator Seeds 1–20 | `node tests/import_simulation.mjs --seed 1 --laeufe 20` | fix2/sim-seeds-1-20.txt, fix2/sim-json/import-1…20.json | 20/20 bestanden (FP/FN je Seed wie im Gesamtlauf) |
| Simulator groß 101–103 | `node tests/import_simulation.mjs --gross --seed 101` (102, 103) | fix2/sim-gross-101.txt, fix2/sim-gross-102.txt, fix2/sim-gross-103.txt; fix2/sim-json/import-101.json … import-103.json | 3/3 bestanden |
| Simulator groß 104, 12 Listen | `node tests/import_simulation.mjs --gross --seed 104 --listen 12 --politik richtig` (spaeter, zufaellig) | fix2/sim-104-<politik>.txt, fix2/sim-json/v2-sim-104-<politik>.json | 3/3 Politiken bestanden. Wiederholung 1 (auf `a7e1b44`, eingeengte Regel): zufaellig **NICHT BESTANDEN** (2 falsche Kündigungsvorschläge durch das Programm, fix1/sim-104-zufaellig.txt) → behoben in `49dd064` |
| Testlisten erzeugen | `python3 tests/testlisten_erzeugen.py` | testlisten-erzeugen.txt (Gesamtlauf) | Exit 0, 14 Dateien |
| Browser: Import (inkl. Testlisten) | `python3 tests/mit_server.py tests/browser_import.py` | fix2/browser_import.txt | 262 ok, 0 Fehler (Gesamtlauf und Wiederholung 1 ebenso) |
| Browser: Kundenimport | `python3 tests/mit_server.py tests/browser_kundenimport.py` | fix2/browser_kundenimport.txt | „Fehler: keine“ (Gesamtlauf und Wiederholung 1 ebenso) |
| Browser: Layout (Übersicht, Suchfenster, Dialoge, Abstände, 360–1440 px) | `python3 tests/mit_server.py tests/browser_layout.py` | fix1/browser_layout.txt | 249 ok, 0 Fehler (Gesamtlauf ebenso) |
| Browser: Kopplung | `python3 tests/browser_kopplung.py` | fix1/browser_kopplung-1…3.txt | nach der Korrektur 3 × bestanden (je 58 Prüfungen). Gesamtlauf: **fehlgeschlagen** (Seitenfehler, Exit 1), Ursache in H.3 |
| Browser: Ablauf, neu12, Prüfung 2, v13, v131, v14, Weitere | `python3 tests/mit_server.py tests/<name>.py` | browser_<name>.txt (Gesamtlauf) | je „Fehler: keine“ |
| Browser: v151 | `python3 tests/mit_server.py tests/browser_v151.py` | fix1/browser_v151-1…3.txt | nach der Korrektur 3 × bestanden (je 27 Prüfungen, neu: doppeltes Neuzeichnen). Gesamtlauf: **fehlgeschlagen** (Reiterleiste am Handy), Ursache in H.3 |
| Browser: v152 (App-Zugang) | `python3 tests/browser_v152.py` | browser_v152.txt (Gesamtlauf) | 13 Prüfungen, „Fehler: keine“ |
| Gebündeltes Schreiben (IndexedDB) | `python3 tests/mit_server.py tests/speicher_last.py` | speicher_last.txt (Gesamtlauf) | 8 bestanden |

Fehlgeschlagen: im Gesamtlauf **browser_kopplung** und **browser_v151** (Ursachen gefunden und behoben, H.3); in Wiederholung 1 **Simulator Seed 104 zufällig** (Programmfehler beim Kündigungsschutz, behoben, E.4); in Wiederholung 2 **keine**. Nicht durchgeführt: siehe J.4.

---

## B. Umfang, Umgebung, Version, Commit, Datum

| | |
|---|---|
| Programm | BMA Servicebuch 1.6.0 (`server.py`/`geraet.py` VERSION 1.6.0, `web/sw.js` STAND servicebuch-1.6.0) |
| Branch / Commit | `v1.6.0`; Gesamtlauf auf `47a7ed3` (130 Commits seit `main` = 1.5.5 `bf46a32`); Korrekturen der Prüfrunde `8a708e9`, `39b81d1`, `4edfed5`, `a7e1b44`, `49dd064`; Wiederholungen auf `a7e1b44` bzw. `49dd064` (A.3) |
| Datum | 09.12.2026 |
| Umgebung | Linux (Cloud-Arbeitsumgebung), Node v22.23.5, Python 3.13.18, Playwright 1.63.0 mit Google Chrome for Testing 158, openpyxl 3.1.5 |
| Nicht in der Umgebung | Android-Gerät, Windows-Server, iPhone, echte Servex-Kundenlisten |
| Umfang | Spec 1.6.0: Erkennung (4.2–4.4), Klärungsfälle und Klärungsliste (4.5), Kündigung/Reaktivierung (4.6), Anschriften (4.7), Importübersicht (4.8), Übernahme ganz oder gar nicht (4.9), Server-Art `klaerung` mit Rechten |

Vorbedingungen, in diesem Schritt test-first umgesetzt (aus der letzten Prüfrunde):
- `46f469d` – Klärungsfälle schreiben nur Projektleiter/Administratoren mit uneingeschränkter Sicht (403 ohne Inhalt; auch Geräte mit Umfang
  „zugewiesen“); Kundenimport und Klärungsliste nur bei voller Sicht angeboten. Vorher konnte ein eingeschränkter Projektleiter einen
  entschiedenen Fall auf „offen“ zurücksetzen und bekam den Fall in der Antwort zurück (nachgewiesen: v1-sicherheit-RED.txt).
- `5ed4050` – genau ein Treffer im gleichnamigen Objekt neben einer Anlage mit gleicher ANr + Typ in einem ähnlichen Objekt („Haus 6“ ↔
  „Hs. 6“) wird nicht mehr sicher zugeordnet, sondern Klärungsfall „mehrere mögliche Anlagen“ (vorher „sicher“: v2-uebernahme-RED.txt);
  Bewertungsregel des Simulators für Benutzerfolgen eingeengt (J.3).

Korrekturen aus der Prüfrunde nach dem Gesamtlauf (je test-first):
- `8a708e9` – Server: Die Einschränkung „Umfang zugewiesen“ galt nach der ersten abgelehnten Änderung eines Pakets nicht mehr, und bei einem
  gekoppelten Gerät führte ein folgender Klärungsfall zu einem Serverfehler, der das ganze Paket zurückrollte (Variable in der Fehlerbehandlung
  überschrieben). Test `klaerung_gemischtes_paket` (vorher fehlgeschlagen: fix1/sicherheit-RED.txt).
- `39b81d1` – Simulator: Ausnahme für falsche Kündigungsvorschläge als Benutzerfolge eingeengt (E.4).
- `49dd064` – Planung: Eine Zeile im Kunden-Klärungsfall schützt Anlagen gleichen Objekts und Typs **aller** Kunden mit ihrer Kunden-Nr. vor dem
  Kündigungsvorschlag (vorher nur die der Kandidaten; durch die engere Regel in Seed 104 sichtbar geworden). Test kundenplan_test „Fix-Runde 1“
  (vorher 268/1: fix1/kundenplan-RED.txt).
- `4edfed5` – Oberfläche: Einstellungen › Konto & Geräte und E-Mail beim Hintergrund-Neuzeichnen (H.3).
- `a7e1b44` – LIES MICH und „Neu in 1.6.0“ berichtigt.

---

## C. Umgesetzte Änderungen (für den Anwender)

1. **Erkennung beim Import.** Kunden werden über Kunden-Nr. (auch weitere Nummern), Namen und Anschrift erkannt, Anlagen innerhalb des
   erkannten Kunden über Anlagennummer, Anlagentyp und Objekt. Andere Schreibweisen (GROSS, Umlaute, Rechtsform, Wortreihenfolge,
   „Str.“, „Geb. A“, SIBE = Sicherheitsbeleuchtung …) werden erkannt; BMA und EMA, BMA und BMZ, Haupt- und Unteranlage nie gleichgesetzt.
2. **Drei Stufen:** sicher (wird zugeordnet), neu (wird angelegt), Klärungsfall (wird zurückgestellt). Im Zweifel entscheidet der Mensch.
3. **Klärungsliste** (Vorgänge › Klärung): vorhanden und importiert nebeneinander, je Feld wählbar, Aktionen Zusammenführen, Nur vorhanden
   behalten, Nur Import übernehmen, Beide behalten, Später; „Mögliche Doppel suchen“ im Bestand; jede Entscheidung im Verlauf.
4. **Importübersicht:** Kacheln als Filter, „Vorhanden ↔ Importiert“, jede Änderung abwählbar, Zusammenfassung vor und Ergebnis nach dem
   Übernehmen, Importprotokoll.
5. **Ganz oder gar nicht:** Ein Fehler beim Schreiben setzt alles dieses Imports zurück; geänderte Daten seit dem Prüfen → „bitte neu prüfen“.
6. **Anschriften** werden nie überschrieben, leere dürfen ergänzt werden (abwählbar).
7. **Kündigung je Anlage** nur mit „Diese Liste ist vollständig“ und ausdrücklicher Auswahl; „Kein Wartungsvertrag“ in der Datei nur als
   Vorschlag; Kündigungsvermerk mit Vorher-Stand; Reaktivierung beim Wiederauftauchen.
8. **Sichtbarkeit:** Anlagen ohne Wartungsvertrag und Kunden ohne Anlage mit Vertrag nur unter „Ohne Wartungsvertrag“ / „auch ohne Vertrag“.
9. **Rechte:** Import und Klärungsliste nur für Projektleiter/Administratoren mit uneingeschränkter Sicht.

Ausführlich: `LIES MICH.txt` (Abschnitt „Neu in Version 1.6.0“) und Einstellungen › Über.

---

## D. Testlisten und Testdaten

### D.1 Generator
`tests/import_generator.mjs` (Standard-Seed 1). Erfundene Firmen aus Bausteinen (Nachnamen, Branchen, Fantasiewörter, Rechtsformen),
Anschriften in Niedersachsen mit erfundenen Hausnummern, Objekte und Anlagen (BMA/EMA/SIBE/RWA/SAA/FSA, ANr-Formate mit/ohne führende Null,
„BMA-…“, ohne ANr). Zu jeder Zeile wird die **Soll-Identität** (wahre Kunden-/Anlagen-ID) mitgeführt. Normale Welten: ca. 60 Kunden, 12 Listen
(Teillisten bei Liste 3, 6, 9, 12); große Welten (`--gross`): 1 550–1 572 Kunden, rund 5 000 Anlagen, ein Kunde mit 100 Anlagen,
vollständige Listen mit 4 451–4 710 Zeilen (Seed 104).

### D.2 Abweichungsklassen (Summe Seeds 1–20, je 12 Listen; aus `sim-json/import-1…20.json`, Feld `abweichungen`; Auswertung auswertung-simulator.md)

| Klasse | Anzahl | Klasse | Anzahl |
|---|---|---|---|
| Typ als Synonym/Abkürzung | 8 186 | Name in Großbuchstaben | 531 |
| Typ der Zentrale leer | 3 776 | mehrere Typen eines Objekts in Folgezeilen | 526 |
| Fabrikat leer | 3 770 | Tippfehler im Namen (Buchstabendreher) | 477 |
| Straße abgekürzt (Kunde) | 2 515 | Wörter zusammengeschrieben | 459 |
| Standort leer | 1 838 | ANr mit zusätzlicher führender Null | 459 |
| ANr-Platzhalter | 1 716 | „BMZ“ statt Brandmeldeanlage | 446 |
| ANr ohne führende Null (Excel) | 1 714 | Objekt umgezogen | 431 |
| Straße abgekürzt (Standort) | 1 695 | Rechtsform fehlt | 429 |
| Zone leer | 1 660 | Haupt-/Unteranlage in der Bezeichnung | 402 |
| Kundenanschrift leer | 1 164 | Doppelzeile | 381 |
| Wegfall (nicht mehr unter Vertrag) | 1 163 | Hausnummer fehlt (Kunde) | 356 |
| Techniker leer | 1 086 | Anlagennummer gewechselt | 298 |
| Objektname abgekürzt | 997 | Kündigung laut Datei | 271 |
| Kunden-Nr. fehlt | 725 | Hausnummer fehlt (Standort) | 230 |
| ANr fehlt | 650 | Zeilen eines Kunden verstreut (Listen) | 220 |
| Leerzeichen in der ANr | 599 | Wiederauftauchen | 200 |
| andere Rechtsform-Schreibweise | 187 | Umlaute umschrieben | 135 |
| Kunden-Nr. einer anderen Firma | 115 | Summenzeile | 75 |
| Fehlerzeile: Kunden-Nr. unplausibel | 62 | Fehlerzeile: negative Zeit | 60 |
| Wortreihenfolge vertauscht | 58 | Kurzzeile (wenige Spalten) | 57 |
| Fehlerzeile: Intervall unplausibel | 51 | Fehlerzeile: Name fehlt | 47 |
| Wort im Namen fehlt | 28 | „und“ ↔ „&“ | 11 |

Besonderheiten der Welten (Summe Seeds 1–20, Feld `welt.merkmale`): Anlagen ohne ANr 611, ANr mit führender Null 367, Bestand ohne ANr 105,
im Bestand gekündigt (Reaktivierung) 87, Bestand ohne Objektanschrift 86 / ohne Kundenanschrift 48, gleiche ANr bei anderem Kunden 75 /
anderem Objekt 43, Kunden mit mehreren Nrn. 58, mehrere Typen in einer Zeile 57, Zwillingsfirmen (gleicher Name, anderer Ort/Nr.) 47,
Haupt-/Unteranlage 46 (im selben Objekt 24), gleichnamige Objekte mit gleicher ANr 43, BMA+EMA mit gleicher ANr 41, Bestandsname anders
geschrieben 36, Anschriften-Zwillinge ähnlich 30 / anders 22, Beleuchtung ↔ Sicherheitsbeleuchtung 23, Teilmengen-Firmennamen 21, Fast-Zwillinge 18.

### D.3 Die 12 Testlisten zum Nachprüfen
`python3 tests/testlisten_erzeugen.py` (Seed 1; Ausgabe testlisten-erzeugen.txt; Dateien unter `tests/ergebnisse/testlisten/`):
`00 Grundbestand Servicebuch-Export.json` (53 Kunden, 98 Objekte, 154 Anlagen, 220 Prüfungen, 56 Mängel – erfunden), `01 … 12 Wartungsplan Test.xlsx`
(Blatt „Wartungsplan“, 18 Spalten) und `LIES MICH.txt` mit Ablauf, Abweichungen je Liste und erwarteten Zahlen. Nach den Vorbedingungen neu
erzeugt: Die erwarteten Zahlen sind unverändert; geändert hat sich nur der Begriff „Kündigungsvermerk“ im Abschnitt „Begriffe“ (Vergleich mit der Fassung davor).

| Liste | Art | Zeilen | neue Kunden | neue Objekte | neue Anlagen | geänderte Anlagen | Reakt. | neue Klärungsfälle | Rückfragen | Kündigungsvorschläge | Kündigung laut Datei | Fehlerzeilen |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 01 | vollständig | 174 | 7 | 12 | 21 | 17 | 6 | 9 | 2 | 0 | 0 | 1 |
| 02 | vollständig | 174 | 1 | 1 | 1 | 6 | 0 | 12 | 2 | 0 | 0 | 0 |
| 03 | Teilliste | 128 | 0 | 1 | 2 | 2 | 0 | 5 | 1 | 0 | 0 | 0 |
| 04 | vollständig | 179 | 1 | 2 | 2 | 7 | 0 | 9 | 3 | 3 | 0 | 1 |
| 05 | vollständig | 175 | 0 | 0 | 0 | 3 | 0 | 4 | 4 | 5 | 3 | 2 |
| 06 | Teilliste | 86 | 0 | 0 | 2 | 1 | 0 | 2 | 3 | 0 | 0 | 2 |
| 07 | vollständig | 182 | 1 | 3 | 6 | 3 | 0 | 6 | 5 | 5 | 5 | 0 |
| 08 | vollständig | 183 | 0 | 0 | 0 | 7 | 0 | 4 | 4 | 8 | 4 | 2 |
| 09 | Teilliste | 96 | 0 | 0 | 0 | 2 | 0 | 2 | 2 | 0 | 2 | 0 |
| 10 | vollständig | 178 | 1 | 3 | 4 | 4 | 0 | 5 | 6 | 11 | 3 | 2 |
| 11 | vollständig | 185 | 1 | 1 | 6 | 4 | 0 | 9 | 5 | 11 | 2 | 0 |
| 12 | Teilliste | 74 | 0 | 0 | 0 | 1 | 0 | 4 | 2 | 0 | 0 | 1 |

Erwarteter Endbestand (Ablauf laut LIES MICH: Klärungsfälle offen, nichts angekreuzt): 65 aktive Kunden, 121 Objekte, 198 Anlagen,
71 offene Klärungsfälle, 6 Anlagen mit Kündigungsvermerk (alle wieder unter Vertrag). Der Browsertest führt genau diesen Ablauf in der
Oberfläche aus und vergleicht je Liste und den Endbestand mit dem Referenzlauf: **gleich** (browser_import.txt, Abschnitt [testlisten]:
„Endbestand: 65 Kunden, 121 Objekte, 198 Anlagen, 6 Kündigungen, 71 offene Klärungsfälle“).

Alle Daten sind erfunden; es gibt keine Verbindung zu echten Firmen, Personen oder Anschriften.

---

## E. Erkennungsgenauigkeit

Begriffe: **FP** (falsch positiv) = zwei verschiedene Kunden/Anlagen werden durch das Programm zusammengeführt bzw. eine Zeile einer falschen
Anlage zugeordnet. **FN** (falsch negativ) = eine Zeile, deren Kunde/Anlage schon im Bestand steht, wird als „neu“ geplant (ohne Klärungsfall und
ohne Rückfrage zum richtigen Gegenstück). Ein Klärungsfall ist weder FP noch FN; gezählt wird, ob der richtige Kandidat angeboten wurde.

### E.1 Seeds 1–20 (je 12 Listen, ca. 60 Kunden; `node tests/import_simulation.mjs --seed 1 --laeufe 20`, fix2/sim-seeds-1-20.txt, Summen aus fix2/sim-json/import-1…20.json; im Gesamtlauf identisch)

| Politik | Zeilen | Kunden verarb. | sicher | neu | Klärung | **FP K** | **FN K** | Anlagen verarb. | sicher | neu | Klärung | Rückfragen | **FP A** | **FN A** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| richtig | 37 690 | 12 457 | 12 037 | 240 | 180 | 0 | 1 | 37 056 | 33 189 | 1 214 | 2 653 | 334 | 0 | 0 |
| später | 37 690 | 12 469 | 12 026 | 252 | 191 | 0 | 2 | 37 045 | 32 711 | 1 623 | 2 711 | 728 | 0 | 0 |
| zufällig | 37 690 | 12 469 | 12 014 | 237 | 218 | 0 | 2 | 36 941 | 33 931 | 1 038 | 1 972 | 170 | 0 | 1 |

Je Seed (FP K/FP A/FN K/FN A je Politik richtig | später | zufällig): Seeds 1–6, 8–13, 15–20: 0/0/0/0 in allen Politiken;
Seed 7: 0/0/1/0 | 0/0/1/0 | 0/0/1/1; Seed 14: 0/0/0/0 | 0/0/1/0 | 0/0/1/0. Reihenfolge gleich in allen Seeds, Integritätsfehler 0,
Wiederholung Klärungsfall-Änderungen 0 (sim-seeds-1-20.txt, Summenzeilen). Vollständige Tabelle je Seed und Politik: auswertung-simulator.md.

### E.2 Große Läufe

| Seed (Listen) | Politik | Zeilen | K sicher / neu / Klärung | FP K | FN K | A sicher / neu / Klärung / Rückfragen | FP A | FN A | Dauer |
|---|---|---|---|---|---|---|---|---|---|
| 101 (4) | richtig | 16 176 | 4 762 / 320 / 82 | 0 | 0 | 13 483 / 1 423 / 978 / 159 | 0 | 0 | 327 s gesamt (3 Politiken) |
| 101 (4) | später | 16 176 | 4 762 / 320 / 83 | 0 | 0 | 13 346 / 1 531 / 1 006 / 259 | 0 | 0 | |
| 101 (4) | zufällig | 16 176 | 4 764 / 318 / 83 | 0 | 0 | 13 545 / 1 423 / 911 / 161 | 0 | 0 | |
| 102 (4) | richtig | 15 589 | 4 665 / 312 / 78 | 0 | 1 | 12 976 / 1 359 / 905 / 154 | 0 | 0 | 313 s gesamt |
| 102 (4) | später | 15 589 | 4 664 / 313 / 78 | 0 | 1 | 12 887 / 1 439 / 914 / 223 | 0 | 0 | |
| 102 (4) | zufällig | 15 589 | 4 668 / 311 / 76 | 0 | 1 | 13 052 / 1 347 / 847 / 144 | 0 | 0 | |
| 103 (4) | richtig | 16 423 | 4 943 / 320 / 83 | 0 | 0 | 13 712 / 1 453 / 986 / 214 | 0 | 1 | 305 s gesamt |
| 103 (4) | später | 16 423 | 4 939 / 324 / 83 | 0 | 0 | 13 591 / 1 547 / 1 013 / 299 | 0 | 0 | |
| 103 (4) | zufällig | 16 423 | 4 946 / 318 / 82 | 0 | 0 | 13 859 / 1 404 / 885 / 173 | 0 | 0 | |
| 104 (12) | richtig | 46 536 | 14 617 / 285 / 301 | 0 | 1 | 41 267 / 1 476 / 2 922 / 323 | 0 | 0 | 436 s |
| 104 (12) | später | 46 536 | 14 600 / 301 / 323 | 0 | 1 | 40 791 / 1 812 / 3 031 / 641 | 0 | 0 | 48 s |
| 104 (12) | zufällig | 46 536 | 14 634 / 284 / 297 | 0 | 1 | 42 332 / 1 305 / 2 105 / 156 | 0 | 1 | 438 s |

Befehle: `node tests/import_simulation.mjs --gross --seed 101` (102, 103; Ausgaben fix2/sim-gross-101.txt, fix2/sim-gross-102.txt, fix2/sim-gross-103.txt) und
`node tests/import_simulation.mjs --gross --seed 104 --listen 12 --politik <p>` (fix2/sim-104-<p>.txt), Wiederholung 2 auf `49dd064`; Zahlen wie im Gesamtlauf
(Dauer aus Wiederholung 2). Alle bestanden, Integritätsfehler 0.

### E.3 Jeder übersehene Treffer (FN) einzeln

| # | Lauf | Liste, Zeile | Soll | Ergebnis | Ursache |
|---|---|---|---|---|---|
| 1–3 | Seed 7, alle drei Politiken | Liste 02, Z. 171 | Kunde K0030 „Steinkamp Logistik e.V.“ | neuer Kunde + Hinweis „ähnlicher Kunde vorhanden (Kunden-Nr. 47401) mit anderer Kunden-Nr. (Datei: 54500)“ | Zeile mit einer im Bestand unbekannten Kunden-Nr. und **ohne Kundenanschrift**; beide Seiten haben eine Nr., sie sind verschieden → nach Entscheidung J.2 Nr. 56 nie sicher; ohne Anschrift auch kein Klärungsfall (Tabelle 4.3) → neu + Hinweis. Auflösbar über den Hinweis bzw. „Mögliche Doppel suchen“. |
| 4 | Seed 7, zufällig | Liste 11, Z. 50 | Anlage A00004 (BMA, ohne ANr, „Werk 2“) | neue Anlage | Die Zeile wurde einem anderen Kunden-Datensatz zugeordnet als dem, an dem die vorhandene Anlage hängt (Kennzeichen `folge: true` im Simulator – Folge früherer Zufallsentscheidungen); Anlagen werden nur innerhalb des erkannten Kunden gesucht (Spec 4.4). |
| 5–6 | Seed 14, später und zufällig | Liste 09, Z. 25 | Kunde K0044 „Moorwiese Metallbau e.V.“ | neuer Kunde + Hinweis (Bestand Nr. 73601, Datei 93364) | wie 1–3: andere Kunden-Nr., keine Kundenanschrift. |
| 7–9 | Seed 102, alle drei Politiken | Liste 04, Z. 4345 | Kunde K0821 „Karin Mahnke UG (haftungsbeschränkt)“ | neuer Kunde + Hinweis (Bestand Nr. 53452, Datei 63393) | wie 1–3: andere Kunden-Nr., weder Kundenanschrift noch Standort. |
| 10 | Seed 103, richtig | Liste 04, Z. 2974 | Anlage A04904 (BMA 27022, „Haus 4“) | neue Anlage in weiterem Objekt „Haus 4“ + Rückfrage doppelte ANr | Laut Meldungen der Zeile: das vorhandene Objekt „Haus 4“ hat eine andere Anschrift (Feldweg 60, 30179 Hannover) als der Standort der Zeile → weiteres Objekt „Haus 4“ (Umzug und zweites Objekt sind nicht unterscheidbar, Entscheidung J.2 Nr. 57); die ANr 27022 gibt es schon („BMA 27022“ bei „Behrens Bauunternehmen GmbH & Co. KG“) → Rückfrage, nie automatisch zusammengeführt. Das Gegenstück der Rückfrage ist nicht die Soll-Anlage (ar1803), daher als FN gezählt. |
| 11–13 | Seed 104, alle drei Politiken | Liste 11, Z. 2543 | Kunde K1259 „Spedition Lindemann AG“ | neuer Kunde + Hinweis „ähnlicher Kunde vorhanden … mit anderer Anschrift“ | Der früher angelegte Datensatz dieser Firma hat Kunden-Nr. 18926 und Anschrift Dorfstraße 52b; die Zeile hat Nr. 71156 und Anschrift Dorfstraße 67 (nur der Standort ist Dorfstr. 52b). Name gleich, Nr. verschieden, Anschrift Widerspruch → Tabelle 4.3: neu + Hinweis. |
| 14 | Seed 104, zufällig | Liste 07, Z. 573 | Anlage A02866 (BMA 118198, „Halle 2“) | neue Anlage (Kunde sicher erkannt) | Zeile mit Objektumzug **und** gewechselter Anlagennummer (Generator-Klassen `objekt_umzug` + `anr_gewechselt`): kein Merkmal der Anlage stimmt mehr. |

Hinweis zur Zählung: #4 und #14 treten nur unter der Zufallspolitik auf, weil frühere Zufallsentscheidungen den Bestand verändern.
Die Ursachen zu 11–14 wurden mit `SIM_DEBUG=<seed>:<politik>:<liste>:<zeile>` und einer nicht eingecheckten Kopie des Simulators mit
zusätzlicher Ausgabe ermittelt; die Angaben zu 1–10 stammen aus den Feldern `fnDetails` (Meldungen der Zeile) der Ergebnisdateien.
Zusammen: 14 FN-Zählungen (Kunden 11, Anlagen 3) aus 7 verschiedenen Zeilen in 72 Politik-Läufen (Seeds 1–20: 60, Seeds 101–103: 9, Seed 104: 3).

### E.4 Falschzusammenführungen (FP) einzeln
**Keine** – weder Kunden noch Anlagen, in keinem Lauf und keiner Politik (Felder `fpKunden`/`fpAnlagen` aller Listen = 0; ausgewiesene
Benutzerfolgen der Zufallspolitik in allen Durchgängen ebenfalls 0). Ebenso **keine falschen Kündigungsvorschläge** durch das Programm
(`kuendigungFalschSystem` = 0 in allen Läufen).

**Ausgenommene falsche Kündigungsvorschläge (nur Politik „zufällig“).** Ein falscher Vorschlag zählt nicht als Programmfehler, wenn er auf eine
absichtlich falsche Entscheidung zurückgeht. Erste Fassung (Gesamtlauf auf `47a7ed3`): ausgenommen, sobald irgendeine Zuordnung der Soll-Anlage
aus einer Benutzerentscheidung stammte – zu weit. Nach der Prüfrunde (Commit `39b81d1`) nur noch, wenn (a) die vorgeschlagene Anlage selbst ein
vermerktes Doppel aus einer falschen Entscheidung ist (gleiche Soll-Anlage oder Zwilling mit gleichem ANr-Kern und Typ) oder (b) die Zeile der
Soll-Anlage in diesem Import einem solchen aktiven Doppel zugeordnet wurde.

| Lauf (zufällig) | ausgenommen vorher (alte Regel) | nachher: falsche Vorschläge | davon Programmfehler | (a) Anlage selbst Doppel | (b) Zeile beim Doppel | nur über Zwilling |
|---|---|---|---|---|---|---|
| Seeds 1–20 | 1 848 | 1 848 | 0 | 1 231 | 617 | 0 |
| Seed 101 | 187 | 187 | 0 | 124 | 63 | 0 |
| Seed 102 | 156 | 156 | 0 | 113 | 43 | 0 |
| Seed 103 | 223 | 223 | 0 | 140 | 83 | 0 |
| Seed 104 (12 Listen) | 2 044 | 2 042 | 0 | 1 391 | 651 | 0 |

Quellen: vorher sim-json/*.json des Gesamtlaufs (Summen `kuendigungFalschVorgeschlagen` − `kuendigungFalschSystem`), nachher fix2/sim-json/*.json
(Kennzahlen `kuendigungNutzerFolgeSelbst`/`-Zugeordnet`/`-NurZwilling`; Auswertung fix1/kue.js). Unter „richtig“ und „später“ gab es keine
falschen Kündigungsvorschläge.

**Dabei gefundener Programmfehler (behoben):** Mit der engeren Regel blieb in Seed 104 (zufällig) die Anlage A03887 übrig, die in Liste 10 und 11
falsch zur Kündigung vorgeschlagen wurde (Wiederholung 1, fix1/sim-104-zufaellig.txt: NICHT BESTANDEN, 2 Fehler). Ihre Zeile (Liste 10, Z. 3474)
war als Kunden-Klärungsfall „mehrere mögliche Bestandskunden“ zurückgestellt; die Kunden-Nr. der Zeile gehörte auch dem ursprünglichen Kunden,
der nach einer (zufällig falschen) Entscheidung „Nur Import übernehmen“ ausgeblendet und daher kein Kandidat war – seine Anlage stand wieder
unter Vertrag und war nicht geschützt. Seit `49dd064` schützt eine solche Zeile die Anlagen gleichen Objekts und Typs aller Kunden mit ihrer Nr.
(wie schon bei Fehlerzeilen). Danach Seed 104 zufällig bestanden (fix2/sim-104-zufaellig.txt); 2 044 − 2 = 2 042 verbleibende falsche Vorschläge,
alle nach (a) oder (b) als Benutzerfolge nachgewiesen. Alle übrigen Kennzahlen aller Läufe blieben gleich (fix2/auswertung-simulator.md).

### E.5 Klärungsfälle: richtiger Kandidat angeboten?
Je Lauf zählt der Simulator Klärungsfälle mit richtigem Kandidaten („richtig“), ohne vorhandenes Gegenstück („unnötig“: die Zeile wäre neu
gewesen) und mit vorhandenem Gegenstück, das nicht unter den Kandidaten ist („falsch“ – nichts wird zusammengeführt, aber der Nutzer muss den
richtigen Datensatz selbst suchen). Seed 104 (12 Listen), Politik richtig: Kunden 301 Fälle (288 / 1 / 12), Anlagen 2 922 (2 900 / 2 / 20).
Alle Läufe: auswertung-simulator.md, Spalten „Klärung (richtig/unnötig/falsch)“.

Häufigste Gründe (Zeilen mit Klärungsfall je Grund, über alle Listen summiert; ein offener Fall zählt in jeder Liste erneut), Seeds 1–20, Politik
richtig: Anlage „Anlagennummer ähnlich“ 2 048, „neue Anlagennummer?“ 267, „Objekt ähnlich“ 266, „mehrere mögliche Objekte“ 58; Kunde
„Anschrift weicht ab“ 109, „ähnlicher Name“ 32, „gleiche Kunden-Nr., anderer Name“ 25. „Anlagennummer ähnlich“ (führende Nullen, Excel) ist
nach Nutzerentscheidung vom 07.12.2026 gewollt.

### E.6 Schwellenwerte
Name ähnlich ab 0,85, Wortmenge ab 0,75 (Startwerte der Spec, Kalibrierung in der Entwicklung: Buchstabendreher zählt als ein Tippfehler);
Kandidaten-Vorfilter über die ersten Buchstaben (Entscheidung J.2 Nr. 7).

---

## F. Reihenfolge, Wiederholung, gleiche Datei am selben Tag

Quelle: alle Simulator-Ergebnisdateien der Wiederholung 2 (fix2/sim-json/), ausgewertet in fix2/auswertung-simulator.md (792 Liste-×-Politik-Läufe; im Gesamtlauf dieselben Zahlen).

| Prüfung | Ergebnis |
|---|---|
| Wiederholung derselben Liste unmittelbar nach dem Import (gleiche Entscheidungen) | Stammdaten-Änderungen **0**, Klärungsfall-Änderungen **0** in allen 792 Läufen; dritte Planung 0 Änderungen |
| Reihenfolge A-B-C / C-A-B / B-C-A (drei überlappende Teillisten, normale Seeds) | gleicher Endbestand in **40/40** Läufen (Seeds 1–20 × Politik richtig und später) |
| Gleiche Datei am selben Tag, umsortiert | **264/264** ohne Falschzuordnung und ohne Änderung |
| Gleiche Datei am selben Tag mit eingefügter Kopie einer Zeile (anderer Techniker, ganz oben) | **264/264** ohne Falschzuordnung, stille Dubletten **0**; in 4 Läufen (Seed 3 Liste 04, Seed 6 Liste 08, Seed 7 Liste 02, Seed 11 Liste 04, jeweils Politik richtig) **eine** Stammdatenänderung |
| Wiederholung nach den Klärungsentscheidungen (Kennzahl, kein Prüfkriterium) | 377 Änderungen gesamt, davon 370 unter der Zufallspolitik, 7 unter „richtig“ (Seed 17 Liste 02: 1; Seed 101: 3; Seed 103: 2; Seed 104: 1) |

Erläuterungen:
- **Eingefügte Kopie:** Für Seed 3 im Einzelnen nachgesehen: Die eingefügte Kopie (Zeile 2) wurde der vorhandenen Anlage über die
  Anlagennummer sicher zugeordnet und schlägt den Techniker der Kopie vor (`aendern anlage …: techniker`). Wie die Originalzeile weiter
  unten eingeordnet wurde, wurde nicht ausgegeben; nach Spec 4.4 („dieselbe Anlage zweimal in der Datei → einmal“) ist zu erwarten, dass sie als
  Doppelzeile gilt (nicht nachgewiesen). Die Änderung ist eine normale, in der Vorschau sichtbare und abwählbare Änderung. Für die übrigen
  drei Fälle nicht einzeln nachverfolgt.
- **Wiederholung nach Klärungsentscheidungen:** Nach einer Entscheidung wie „Nur vorhanden behalten“ schlägt der nächste Import die
  abweichenden Werte der Datei erneut vor, und neue Fälle entstehen, wenn eine Entscheidung den Bestand ändert (z. B. „Beide behalten“ →
  „mehrere mögliche Objekte“). Das ist gewolltes Verhalten (die Datei ist weiter anders als der Bestand), wird aber offengelegt.
- **Grenzen des Reihenfolgevergleichs** (Entscheidungen J.2 Nr. 58, 62, 70): Unter „später“ zurückgestellte Anlagen, die in einer Reihenfolge
  fehlen, werden nicht verglichen; Feldwerte von Anlagen aus Fehlerzeilen der Klasse „Kunden-Nr. fehlt“ dürfen abweichen; abweichende
  Namensschreibweisen werden ausgewiesen (Seed 1: 18 je Politik), nicht als Fehler gezählt. In-Datei-Rückfragen sind reihenfolgeabhängig.

---

## G. Last, Fehlereinspeisung, Abbruch, veralteter Stand, abgeschnittene Datei

| Prüfung | Befehl / Quelle | Ergebnis |
|---|---|---|
| Planung 5 000 Zeilen (Höchstgrenze), vier Formen | `node tests/import_last.mjs` (node-import_last.txt) | a Wiederholungsimport 1 700 Kunden 1,11 s · b Erstimport 0,46 s · c ein Kunde mit 4 500 Anlagen 4,43 s · d gleichförmige Namen/Nummernkonflikte 7,83 s – Grenze je 10 s, Exit 0 |
| Anlagenabgleich, ein Kunde, viele Anlagen | `node tests/anlagen_last.mjs` (node-anlagen_last.txt) | 4,19 s (Grenze 15 s) |
| Große Welten mit 100 Anlagen an einem Kunden | Simulator `--gross` | bestanden (E.2) |
| Fehlereinspeisung beim Schreiben (Speicher wirft beim k-ten Schreibvorgang) | Simulator, Politik richtig, jede Liste | **264/264** abgelehnt, Bestand tiefengleich (inkl. Versionen) |
| Veralteter Stand (vorausgesetzter Datensatz geändert) | Simulator, Liste 2 | **24/24** „Daten haben sich geändert …“, nichts geschrieben |
| Abgeschnittene Datei (über `MAX_ZEILEN` = 5 000) | Simulator (Feld `abgeschnitten`), kundenplan_test | **26/26**: keine Kündigungsvorschläge, Hinweis „höchstens …“; Unit-Test bestanden |
| Abbruch in der Oberfläche | browser_import [uebernahme] | „Abbrechen“ ändert nichts (bestanden) |
| Gebündeltes Schreiben im Browser | `python3 tests/mit_server.py tests/speicher_last.py` | 8 bestanden; 5 000 Änderungen auf 25 000 Datensätzen: 166 ms synchron, 480 ms bis IndexedDB fertig, 1 Meldung (speicher_last.txt) |
| Defekte Zeilen | Simulator (Fehlerzeilen aller Klassen, D.2) | Fehlerzeilen werden gemeldet und nicht übernommen; „unerwartete“ Fehlerzeilen 0 in allen Läufen |

Hinweis Lasttest: Form d lag in früheren Entwicklungsläufen bei 10,5–12,2 s (Grenze überschritten, maschinen-/lastabhängig, laut Bericht
der Abschlusswelle auch auf dem Stand vor ihr); in diesem Gesamtlauf 7,83 s. Das ist eine Messung, keine Zusicherung für langsamere Geräte.

---

## H. Oberfläche und Layout

### H.1 Bestanden
| Test | Inhalt (Spec 8: Importübersicht, Kündigungsrückfrage, Doppel-ANr.-Rückfrage, Klärungsliste, Layout 390/820/1440) | Ergebnis |
|---|---|---|
| `tests/browser_import.py` (browser_import.txt) | Abschnitte [kacheln] [filter] [spalten] [aenderungen] [rueckfragen] [kuendigung] [layout] [uebernahme] [nurklaerung] [uebersicht] [fix1] [gross] [klaerung] [testlisten]: Kacheln als Filter, feste Spalten, Vorhanden ↔ Importiert, einzeln abwählbare Änderungen, Rückfrage doppelte ANr., Kündigungsliste nur bei vollständiger Liste (Standard nichts angekreuzt), Zusammenfassung vor und Ergebnis nach der Übernahme, Abbrechen ohne Änderung, Importprotokoll (Ortszeit), 3 000 Zeilen, Klärungsliste mit Gegenüberstellung, Feldwahl, allen fünf Aktionen und Bearbeiten, Layout von Importübersicht, Zusammenfassung, Klärungsliste und Fall bei 390/820/1440 px (kein Überlauf, Abstände nach Skala, Karten mit festem Raster am Handy), 12 Testlisten mit Endbestand = Referenzlauf | **262 ok, 0 Fehler** |
| `tests/browser_kundenimport.py` | Servex-Liste .xlsx/CSV, Korrigieren, Zusammenführen, Techniker, Zweitimport, Reaktivierung, Kündigung laut Datei (Standard nicht angehakt), Import ohne Änderung = Protokolleintrag; neu: eingeschränkte Projektleiterin ohne Import/Klärungsliste | „Fehler: keine“ |
| `tests/browser_layout.py` | 23 Abschnitte (u. a. Übersicht mit Filter „Ohne Wartungsvertrag“, Suchfenster mit „auch ohne Vertrag“ und Kennzeichen „ohne Anlage“, Dialoge bei 390/820/1440 px, Überlauf bei 360–1400 px, Abstände) | 249 ok, 0 Fehler |
| übrige Browsertests (ablauf, neu12, pruefung2, v13, v131, v14, v152, weitere) | bestehende Abläufe (Regression) | je „Fehler: keine“ |

### H.2 Bildschirmgrößen
Geprüft in Chrome (Playwright) bei 390 px (Handy), 820 px (Tablet) und 1440 px (PC), im Layouttest zusätzlich 360–1400 px in mehreren Breiten.
Nicht geprüft auf echten Geräten (J.4 N1, N7).

### H.3 Im ersten Gesamtlauf fehlgeschlagen – Ursachen gefunden und behoben
- **browser_kopplung** (Gesamtlauf: browser_kopplung.txt): alle 58 Prüfungen „ok“, aber ein Seitenfehler „Cannot read properties of null
  (reading 'addEventListener')“ → Exit 1. **Ursache (Produktfehler, vorbestehend seit 1.5.5):** Einstellungen › Konto & Geräte (`konto()` in
  `web/js/einstellungen.js`) wartet auf den Gerätestatus und hängt danach Ereignisse an `#pwf`; zeichnet der Hintergrund-Abgleich die Seite in
  dieser Zeit neu, gibt es das Element des ersten Durchgangs nicht mehr. Dasselbe Muster in `web/js/mail.js` (E-Mail-Einstellungen).
  Nachgestellt mit doppeltem Neuzeichnen (Sonde des Reviews und neue Prüfung in browser_v151, vor der Korrektur fehlgeschlagen:
  fix1/browser_v151-RED.txt). **Behoben** in `4edfed5` (verwerfen, wenn der Bereich nicht mehr im Dokument hängt; Elemente im eigenen Bereich
  suchen). Danach browser_kopplung 3 × bestanden (fix1/browser_kopplung-1…3.txt, je 58 Prüfungen).
- **browser_v151** (Gesamtlauf: browser_v151.txt): Prüfung der Reiterleiste der Einstellungen am Handy scheiterte einmal (`scrollLeft > 50`).
  **Ursache (Zeitablauf im Test):** Der Test scrollte, während der Abgleich die Seite noch neu zeichnete. **Behoben** in `4edfed5`: Der Test wartet
  auf das Ende von Abgleich und Neuzeichnen. Danach 3 × bestanden (fix1/browser_v151-1…3.txt, je 27 Prüfungen).

---

## I. Datenschutz, Integrität, Rechte und Sicherheit

### I.1 Anschriften
Der Simulator prüft nach jedem Import und jeder Klärungsentscheidung je Feld, dass vorhandene Kunden- und Objektanschriften unverändert sind
und nur leere ergänzt werden (auch für im Import neu angelegte Datensätze). Ergebnis: **0 Verstöße** (Integritätsfehler 0 in allen Läufen).
Unit-Tests: Anschriftenschutz (bei einem abweichenden Feld werden alle drei verworfen) in import_uebernahme_test (bestanden).

### I.2 Historie und Löschungen
Simulierte Prüfungen und Mängel je Anlage bleiben unverändert und an der richtigen Anlage/am richtigen Kunden; keine verwaisten Verweise
(Objekt→Kunde, Anlage→Objekt, `zusammengefuehrt.in`, Klärungskandidaten, Prüfung/Mangel→Anlage): 0 Verstöße. Der Import löscht nichts;
zusammengeführte Kunden/Anlagen bleiben als „zusammengeführt in …“ erhalten (klaerung_test bestanden). Zwei Anlagen mit eigener Historie
werden nicht zusammengeführt (klaerung_test, browser_import [klaerung]).

### I.3 Rechte
- Server: Art `klaerung` Schreiben/Löschen ab Projektleiter; Lesen und Schreiben nur mit uneingeschränkter Sicht (Techniker,
  eingeschränkte Projektleiter, Geräte mit Umfang „zugewiesen“: keine Fälle beim Abgleich, `/api/daten` „nicht vorhanden“, Schreiben 403
  ohne Inhalt; entschiedener Fall bleibt unverändert). sicherheit_test: `klaerung_rechte`, `klaerung_nur_projektleiter_mit_voller_sicht`,
  `klaerung_schreiben_nur_mit_voller_sicht` bestanden (py-sicherheit_test.txt).
- Oberfläche: eingeschränkte Projektleiterin sieht weder den Knopf „Kundenliste importieren“ noch den Reiter „Klärung“; die Seiten zeigen den
  Hinweis „nur mit uneingeschränkter Sicht“ (browser_kundenimport, bestanden).
- Importprotokoll (`einstellung` `importlog`) schreibt ein Projektleiter, löschen darf er es nicht (sicherheit_test).
- Ein Import-Paket am Server: ungültige Änderung wird einzeln abgelehnt, der Rest übernommen (festgelegtes Verhalten, siehe S1). Seit `8a708e9`
  gilt die Umfangsbeschränkung für das ganze Paket, auch nach einer abgelehnten Änderung; ein gekoppeltes Gerät erhält dabei keinen Serverfehler
  (`klaerung_gemischtes_paket`, fix1/py-sicherheit_test.txt).

### I.4 Zugangsdaten und Schlüssel (Sicherheitshinweis, ohne Inhalte)
- Im Repository sind auf `main` (vorbestehend, nicht durch 1.6.0) die Dateien `android/keystore/servicebuch.jks` und
  `android/keystore/signatur.properties` versioniert. Inhalte werden hier nicht wiedergegeben. Empfehlung: Signaturschlüssel und Kennwörter
  nicht im Repository halten (die GitHub-Ausführung nimmt sie bereits aus den Secrets; `.gitattributes` schließt den Ordner aus der ZIP aus –
  geprüft in sicherheit_test), Schlüssel ggf. erneuern.
- Für diese Prüfung wurden nur Test-Kennwörter erfundener Testkonten in temporären Testinstallationen verwendet.

---

## J. Offene Punkte, Abweichungen, Entscheidungen, Grenzen, nicht durchgeführte Tests

### J.1 Abweichungen von der Spec (bewusst, offengelegt)

| Nr. | Abweichung | Begründung | Kosten, falls falsch |
|---|---|---|---|
| S1 | Server-Abgleich in Paketen (≤ 300 Datensätze je Anfrage, Server ≤ 2 000, je Anfrage eine Transaktion) statt „ein Paket je Import“ (Spec 4.9) | ein großer Import (5 000 Zeilen ≈ 15 000 Datensätze) passt nicht in eine Anfrage; „ganz oder gar nicht“ wird auf dem Gerät garantiert (Schreiben + Rücksetzen vor dem ersten Abgleich), offene Änderungen werden wiederholt | der Server kann kurzzeitig einen Teil eines Imports haben, bis alle Pakete durch sind |
| S2 | Umbenennung eines Kunden **ohne** Kunden-Nr. bei gleichem Namensschlüssel + gleicher Anschrift, Nr. der Datei neu: standardmäßig an (abwählbar, Warnung) – Spec 4.3: „Umbenennung ohne gleiche Kunden-Nr. geschieht nie automatisch“ | nimmt nur die Umbenennung vorweg, die der nächste Import über die nun ergänzte Nr. ohnehin vorschlägt (sonst Wiederholung ≠ 0 Änderungen); Nutzerentscheidung 07.12.2026: bleibt angehakt | Name ändert sich, wenn der Nutzer die angehakte Änderung übersieht |
| S3 | Kunden ganz ohne Anlagen werden ausgeblendet (wie Kunden ohne Anlage mit Vertrag) | Nutzerentscheidung 07.12.2026 (ersetzt Ruling T4 „bleiben sichtbar“); in derselben Sitzung neu angelegte Kunden bleiben sichtbar | ein Kunde ohne Anlage ist nur mit „auch ohne Vertrag“ auffindbar |
| S4 | Kündigung laut Datei („Kein Wartungsvertrag“ in der Zeile) nur vorgeschlagen, Häkchen standardmäßig aus – auch bei vollständiger Liste | Nutzerentscheidung 07.12.2026 (ersetzt Ruling T4 Option a) | eine gewollte Kündigung unterbleibt, wenn das Häkchen nicht gesetzt wird |
| S5 | „Nur Import übernehmen“ blendet bei Kundenfällen den vorhandenen Kunden aus **und kündigt alle seine Anlagen mit Vertrag** (mit Kündigungsvermerk); bei Anlagenfällen wird die vorhandene Anlage gekündigt | Nutzerentscheidung 07.12.2026 („nur einen … zur Liste hinzufügen“); umkehrbar über den Kündigungsvermerk, in „Das passiert“ sichtbar | ungewollte Kündigung/Ausblendung, falls der Nutzer es anders meint |
| S6 | Kündigungsvorschläge für Anlagen, die nur per Hinweis „ähnlicher Kunde“ mit der Zeile verbunden sind, bleiben in der Liste (ohne Haken) | Spec 4.6 schließt nur Gegenstücke zurückgestellter Fälle aus | ein Nutzer könnte eine solche Anlage ankreuzen |
| S7 | Klärung in der Klärungsliste führt eine Kündigung laut Datei nie aus (kein Häkchen dort) | FP-sicher | Kündigung muss beim nächsten Import bestätigt werden |
| S8 | Kundenimport und Klärungsliste nur mit uneingeschränkter Sicht (statt „ab Projektleiter“ allein, Spec 3/4.5) | ein Klärungsfall enthält Import-Zeilen beliebiger Kunden; Entscheidungen wirken auf den ganzen Bestand (Befund der letzten Prüfrunde, Vorbedingung dieses Gesamtlaufs) | eingeschränkte Projektleiter können keine Kundenlisten importieren |
| S9 | Kundenfreigaben (rechte.kunden) werden beim Zusammenführen nicht umgestellt; Hinweis in der Zusammenfassung | Rechte ändert nur der Administrator | Freigabe muss nachgezogen werden |
| S10 | `klaerung` gehört nicht zu den Stammdaten-Arten, die ein gekoppeltes Gerät beim Abgleich über Bluetooth von selbst lädt (`lib/kopplung.py` STAMM_ARTEN); Geräte mit eingeschränktem Umfang erhalten seit 1.6.0 ohnehin keine Klärungsfälle (S8) | Klärung ist Büroarbeit | Klärungsliste auf solchen Geräten nicht verfügbar |
| S11 | Prüfbericht-Gliederung A–J nach Spec 8 benannt | der Wortlaut des Original-Auftrags (Abschnitte 9.1–9.15, A–J) war im Verlauf nicht mehr abrufbar | Gliederung kann vom Original abweichen |

### J.2 Getroffene Entscheidungen (alle Rulings aus dem Entwicklungsprotokoll)

Format: Entscheidung – Begründung – Kosten, falls falsch („keine“ = im Protokoll so angegeben; „–“ = im Protokoll nicht beziffert).

**Vorbereitung**
1. Version 1.6.0 statt 1.5.6, Branch umbenannt – laut Spec – keine.
2. Testlisten (Task 10) werden im Arbeitsordner der Entwicklung erzeugt; die Ablage auf dem PC erfolgt getrennt – keine.

**Erkennung Normalisierung/Abgleich (Task 1)**
3. typAus bei Mehrfachtreffern, typAus null bei fehlendem Schlüssel, adrVergleich „ergänzbar“ ohne gemeinsames Feld als wichtig eingestuft (falsche Typen bzw. scheinbar passende Anschriften) – FP schlimmer als FN – kleiner Mehraufwand.
4. Typwörter einheitlich, bezVergleich kennt Notlicht/ENS – verhindert Widerspruch typAus ↔ bezVergleich – gering.

**Kundenerkennung (Task 2)**
5. Name gleich + Anschrift nur ergänzbar + keine passende Kunden-Nr. → Klärungsfall „gleicher Name, Anschrift nicht belegt“ – Tabelle 4.3 verlangt für „sicher“ ohne Nr. gleiche Anschrift – mehr Klärungsfälle bei Listen ohne Anschrift.
6. Nr. gleich + Name gleich + Anschrift Widerspruch → Klärungsfall „Anschrift weicht ab“ – analog Tabellenzeile 2 – keine.
7. Kandidaten-Vorfilter (Laufzeit 12,5 s → 3,1 s bei 3 000 Zeilen) – Tippfehler in den ersten 3 Buchstaben → falsch negativ (neuer Kunde), auffangbar über „Mögliche Doppel suchen“ – gelegentliche Dubletten.
8. Alte Erwartung „ganz anderer Name bleibt Konflikt“ → „Klärungsfall“ – Tabelle 4.3 Zeile 3 – keine.
9. Fallschlüssel nur aus Kunden-Nr./Name (+ Objekt, ANr, Typ), nicht aus Kandidaten – Spec 4.5, sonst Dubletten bei geändertem Bestand – gering.
10. Irreführende Hinweistexte und Testlücken im selben Durchgang behoben – –.

**Anlagenerkennung (Task 3)**
11. ANr gleich in anderem Objekt desselben Kunden → Rückfrage statt Objekt-Umbenennung – Tabelle 4.4 Zeile 4 – keine.
12. Nur die betroffene Anlage wird zurückgestellt; Zeile „Klärung“ nur, wenn alle Anlagen in Klärung – Anlage ist Einheit – Teil-Übernahme einer Zeile.
13. Alte Erwartungen „geänderte Anlagennummer“/„zwei neue Nummern“ → Klärungsfall „neue Anlagennummer?“ – Tabelle 4.4 Zeile 5 – –.
14. ANr aus anderem Objekt desselben Kunden → Klärung mit Kandidaten; ANr eines anderen Kunden → Zuordnung bleibt, ANr wird nicht standardmäßig geschrieben + Rückfrage – Tabelle 4.4 Zeile 4 – mehr Klärungsfälle.
15. Kandidaten offener Klärungen sind reserviert; Treffer darauf → Klärung „mehrere Zeilen zu einer Anlage“ – FP-Vorrang – –.
16. Hinweis „Typbezeichnung anders geschrieben“ in beiden Richtungen – Spec-Beispiel – Hinweis auch bei Rundreise mit anderer Schreibweise.
17. Gegenstücke von Rückfragen und ANr-Kandidaten nie in der Kündigungsliste – sonst Kündigungsvorschlag für die falsche Anlage – gering.
18. Hinweis ähnliche ANr, Test Teilzeile – Mitläufer – –.
19. Typ-Hinweis bei jedem Import mit abweichender Schreibweise (Stufe Info, keine Warnung) – Spec 4.4 Zeile 2 – Hinweisrauschen.
20. Namenlose Zeile mit vorhandener ANr brach den Plan ab (TypeError) – behoben – keine.
21. Kündigungslücke (ANr-Eigentümer bei Klärung „neue Anlagennummer?“/„mehrere mögliche Anlagen“/„Objekt ähnlich“ in fehlend) geschlossen – Spec 4.5 – –.
22. Platzhalter-ANr („-“, „/“, leer) = keine ANr – –.
23. Bestands-Platzhalter-ANr gilt als leer → Datei-ANr als „ergänzt“ (abwählbar) – Platzhalter trägt keine Information – „-“ wird ersetzt, wenn der Nutzer nicht abwählt.

**Kündigung, Sichtbarkeit (Task 4)**
24. Kunden ganz ohne Anlagen bleiben sichtbar – **durch Nutzerentscheidung 07.12.2026 ersetzt (ausblenden), siehe S3**.
25. Gekündigte Anlage ohne Vertrag in der Datei und ohne gemerkten Vorher-Stand → keine Reaktivierung, Warnung – kein erfundener Vertrag – manuelle Nacharbeit.
26. Berichte/Excel-Ausgabe behalten Anlagen ohne Vertrag – Spec 4.6 nennt nur Übersicht und Suchfenster – keine.
27. Kündigungsvorschläge bei nur per Hinweis verbundenen Kunden bleiben (ohne Haken) – siehe S6.
28. Datei-Vertrag „Kein Wartungsvertrag“ schreibt Kündigungsvermerk (Option a) – **durch Nutzerentscheidung 07.12.2026 geändert: vorschlagen, nicht angehakt (S4)**; der Vermerk mit Vorher-Stand bleibt – gering.
29. Kundenseiten-Hinweis bei nur ehemaligen Anlagen; „Keine Wartung“ u. ä. → „Kein Wartungsvertrag“; Startmonat bei Reaktivierung mit Datei-Intervall zurücksetzen – Mitläufer – –.

**Übernahme (Task 5/5b)**
30. Server-Abgleich in Paketen – siehe S1.
31. Importprotokoll auch für Projektleiter (nur einstellung `importlog`) – Pflicht laut Spec 4.8 – kleine Rechteausnahme.
32. Stand-Prüfung über die Datensatzversion genügt (Neuplanung unmittelbar vor dem Schreiben) – keine.
33. Leistungs-Zwischenschritt (Planung 31 s → Ziel ≤ 5 s bei 5 000 Zeilen) – Spec Lasttest – ein Zusatzdurchgang.
34. Importprotokoll auch bei Import ohne Datenänderung – Spec 4.8 – ein Protokolleintrag je Import (max. 50).
35. Neuer Kunde, dessen Anlagen alle zurückgestellt sind, wird nicht angelegt (der Klärungsfall trägt die Daten) – sonst leere, unsichtbare Kunden – keine.
36. Anschriftenschutz: bei einem abweichenden Feld werden alle drei Felder verworfen; Kündigungsgate nur bei „vollständig“ = true; offene Klärung ohne Zeilennummern vergleichen; gebündeltes Schreiben – –.
37. Testerwartungen „Wiederholung → nur Importprotokoll“ und „Anschrift: alle drei Felder verworfen“ angepasst – gemäß 34/36 – –.
38. persist: Abbruch (onabort) und Teil-Commit bei synchronem Fehler behandelt – „vorhandene Daten nicht beschädigen“ – gering.

**Server, Klärungsliste (Task 6/8)**
39. `klaerung` nicht in den Stammdaten-Arten der Kopplung – siehe S10.
40. Ablehnung bei onerror ohne Fehlerobjekt hochgestuft und behoben – –.
41. „Nur Import übernehmen“ blendet den vorhandenen Kunden aus und kündigt alle seine Anlagen mit Vertrag bzw. kündigt die vorhandene Anlage – siehe S5.
42. Kundenfreigaben beim Zusammenführen nicht umgestellt – siehe S9.
43. Doppelsuche schlägt entschiedene/ausgeblendete Paare nicht erneut vor; Laufzettel findet keinen zusammengeführten Kunden; Techniker/unbekannte Typen in der Klärung erhalten; Server-Verlauf per Eintragsvergleich; Texte escaped; gleicher Name → Grund „gleicher Name …“ – Datenrichtigkeit/Sicherheit – ein Durchgang.

**Importübersicht (Task 7)**
44. Kachel „Zur Kündigung vorgeschlagen“ zählt Kündigungsliste + Kündigungen laut Datei – später durch getrennte Kennzahlen ersetzt (Abschluss Punkt 4) – keine.
45. Zusatzkacheln „Alle Zeilen“, „Mit Warnung“ – –.
46. Zusammenfassung am Handy als Tabelle, Abweichungsspalte, Technikerliste neu planen, Abwahlschlüssel bei Korrektur verwerfen – Layout und sichtbarer Fehlhinweis – ein Durchgang.
47. Objektänderung hängt an der ersten Zeile des Objekts; wird diese Zeile abgewählt, entfällt sie – konsistent, konservativ – Anschrift-Ergänzung ggf. erst beim nächsten Import.

**Abschlussprüfung, Kalibrierung (Task 9)**
48. Prüfbericht-Gliederung nach Spec 8 – siehe S11.
49. Leerer Standort bei neuem Objekt: Kundenanschrift übernehmen, aber als abgeleitet kennzeichnen (`adresseVomKunden`); spätere echte Standortangabe ersetzt sie als „ergänzt“ – behebt Reihenfolgeabhängigkeit, Spec 4.7 gewahrt – neues Feld.
50. Wiederholung: sichere Name+Anschrift-Zuordnung wird nicht durch Kandidaten mit widersprechender Anschrift herabgestuft – Spec 8 „Wiederholung → 0 Änderungen“ – keine.
51. Neue Anlage ohne ANr mit abgekürztem Objektnamen: in das einzige ähnliche Objekt desselben Kunden einordnen, wenn Standort gleich/ergänzbar – reduziert Dubletten – seltene falsche Objektzuordnung (sichtbar im Import).
52. Mindestens ein großer Lauf mit ≥ 10 Listen – Spec 8 – –.
53. Objekterkennung mehrdeutig → Klärungsfall „mehrere mögliche Objekte“, nie automatisch – Spec 4.4 „im Zweifel Klärung“ – mehr Klärungsfälle.
54. Zeile mit im Bestand unbekannter Kunden-Nr., Namens-Kandidat mit eigenen anderen Nrn. → nur bei Name **und** Anschrift gleich sicher; Wort-Teilmengen nie „gleich“ – Tabelle 4.3, FP-Vorrang – mehr Klärungsfälle.
55. Falsche Kündigungsvorschläge zählen wie FP (Simulator Exit 1) – Spec 4.6 – keine.
56. Kunden-Nrn. auf beiden Seiten belegt und verschieden → nie sicher (bei Name + Anschrift gleich Klärungsfall, sonst neu + Hinweis) – Schwesterfirmen – umnummerierte Kunden werden Klärungsfall bzw. neu (siehe FN in Abschnitt E).
57. ANr gleich + Objektname gleich + Standort widerspricht → Rückfrage, nicht sicher – Umzug und zweites Objekt nicht unterscheidbar – Rückfrage bei echtem Umzug.
58. Reihenfolgetest: (a) unter „später“ zurückgestellte, in einer Reihenfolge fehlende Anlage nicht verglichen; (b) Feldwerte von Anlagen aus Fehlerzeilen dürfen abweichen – reihenfolgebedingt – schwächerer Vergleich (in F offengelegt).
59. Datenfeld-Gleichstandsauflösung zurückgenommen; mehrdeutig bleibt Klärung; Wiederholung trotzdem 0 Änderungen – Spec 4.4/8 – Klärungsfälle bleiben stehen.
60. Kandidat nur ausgeschlossen, wenn seine Anschrift widerspricht („Nr. in Datei unter anderem Namen“ allein schließt nicht aus) – –.
61. Alle Nrn. der Zeile zählen für Entscheidung 54, unabhängig davon, ob der Eigentümer der Nr. schon im Bestand ist – gleiches Ergebnis in Import 1 und 2 – –.
62. Reihenfolgetest-Ausnahmen eingeengt (nur unter „später“, mit ausgegebener Anzahl; Kundennamen werden verglichen) – –.
63. Zufalls-Zuordnung zählt nur für ausdrücklich zufällig gewählte Antworten und nur, solange der verursachte Doppel-Datensatz besteht; Standardantworten zählen als Programmentscheidung – –.
64. Fix-Runden 4–5 mit frischem Implementierer (Prozess) – keine.
65. Herkunft (Datei + Tag + Zeile) nur gültig mit gleichem Fingerabdruck der normalisierten Zeile; sonst Klärung; Szenario „gleiche Datei am selben Tag, umsortiert + eingefügte Zeile“ – –.
66. Konflikt/Warnung „Kunden-Nr. gehört schon zu …“ wiederhergestellt; eine mehrfach vergebene Nr. wird nie übernommen – –.
67. Wegen möglicher Doppel ausgeschlossene Anlagen sichtbar gelistet („nicht vorgeschlagen – mögliches Doppel“) und in „nicht in dieser Liste“ gezählt – –.
68. Pfad „erklärt“ Klärung → sicher zurückgenommen (Tabelle 4.3 Zeile 3, FP-Vorrang) – –.
69. Klärungs-Standardfeldwahl übernimmt bei abgeleiteter Objektanschrift die Import-Anschrift – wie Importpfad – –.
70. Reihenfolgetest-Ausnahme (b) nur für die dokumentierte Fehlerklasse „Kunden-Nr. fehlt“ – –.
71. Umbenennung 9741bd0 – siehe S2.

**Abschluss (Final-Review)**
72. Eingeschränkter Projektleiter darf Klärungsfälle nicht schreiben (403 ohne Inhalt), Kundenimport/Klärungsliste nur bei voller Sicht – siehe S8 (umgesetzt in Commit 46f469d).
73. Exakter Objekttreffer neben Kandidaten mit gleicher ANr + Typ in ähnlichem Objekt → Klärung „mehrere mögliche Anlagen“ (Herkunft entscheidet Wiederholungen); Simulator-Benutzerfolge eingeengt – FP-Vorrang – mehr Klärungsfälle (umgesetzt in Commit 5ed4050).
74. Simulator: falscher Kündigungsvorschlag gilt nur als Benutzerfolge, wenn die Anlage selbst ein vermerktes Fehlentscheidungs-Doppel ist oder die
    Zeile ihrer Soll-Anlage in diesem Import einem solchen Doppel zugeordnet wurde (Prüfrunde) – sonst würden Programmfehler verdeckt – Kosten: keine;
    machte einen Programmfehler sichtbar (Nr. 75).
75. Zeile im Kunden-Klärungsfall schützt Anlagen gleichen Objekts und Typs aller Kunden mit ihrer Kunden-Nr. vor dem Kündigungsvorschlag – Spec 4.5
    (Gegenstück eines zurückgestellten Falls), wie bei Fehlerzeilen – Kosten: solche Anlagen erscheinen in diesem Import nicht in der Kündigungsliste.
76. Server: Umfangsbeschränkung gilt für das ganze Sende-Paket (Variable der Fehlerbehandlung umbenannt) – Sicherheit – Kosten: keine.

**Nutzerentscheidungen 07.12.2026**
- Anlagennummern mit/ohne führende Nullen (Excel) bleiben Klärungsfall „Anlagennummer ähnlich“ (keine Änderung). Kosten: viele Klärungsfälle bei Excel-Listen (in diesem Gesamtlauf, Seeds 1–20, Politik richtig: 2 048 Zeilen mit Grund „Anlagennummer ähnlich“, über alle Listen summiert; im Entwicklungsprotokoll zu Task 9: 1 677 Fälle in 240 Listen).
- „Nur Import übernehmen“ blendet den vorhandenen Kunden aus und kündigt alle seine Anlagen mit Vertrag (S5).
- Kündigung laut Datei ohne „vollständig“: vorschlagen, nicht angehakt (S4).
- Umbenennung 9741bd0 angehakt (S2).
- Kunden ganz ohne Anlagen ausblenden (S3).

### J.3 Grenzen des Simulators
- **Bewertung der Zufallspolitik:** Fehlentscheidungen der Politik „zufällig“ sind Benutzerfehler und zählen getrennt. Eine Zuordnung auf
  einen Datensatz, der nur durch eine solche Fehlentscheidung entstanden ist, gilt als Benutzerfolge, wenn (seit `5ed4050`) alle Herkünfte des
  Datensatzes „Benutzer“ sind, er aktiv ist, als Doppel einer falschen Entscheidung vermerkt ist **und** sein Soll mit dem Soll der Zeile in
  Anlagennummer und Typ übereinstimmt (Zwillinge). Standardantworten (z. B. „zusätzliche Anlage“) zählen als Programmentscheidung. In keinem
  Durchgang wurde eine solche Benutzerfolge (Zuordnung) ausgewiesen.
- **Falsche Kündigungsvorschläge** als Folge einer früheren Benutzer-Fehlentscheidung werden nicht als Programmfehler gezählt – seit `39b81d1`
  nur, wenn die Anlage selbst ein vermerktes Fehlentscheidungs-Doppel ist oder die Zeile ihrer Soll-Anlage in diesem Import einem solchen Doppel
  zugeordnet wurde (vorher: jede Zuordnung mit Herkunft „Benutzer“; Zahlen vorher/nachher in E.4).
- **Reihenfolge-Ausnahmen** siehe F.
- **Generator:** Abweichungen sind die eingebauten Klassen (D.2); echte Listen können Sonderfälle enthalten, die der Generator nicht kennt.
- **Speicher:** Der Simulator nutzt einen In-Memory-Speicher mit demselben Übernahme-Code; IndexedDB/Abbruch im Browser prüfen
  speicher_last und browser_import, nicht der Simulator.
- **Zeiten** des Simulators sind Messwerte dieser Umgebung.

### J.4 Nicht durchgeführte Tests (einzeln)
| # | Test | Grund |
|---|---|---|
| N1 | Android-App auf einem echten Gerät (Import, Klärungsliste, Layout, Kamera) | kein Gerät in der Prüfumgebung; nur Rauchtest des App-Starts am PC (py-android-smoke.txt) |
| N2 | Neustart/Absturz der App bzw. des Browsers **während** der Übernahme auf echter Hardware | nicht automatisierbar in dieser Umgebung; Fehler beim Schreiben ist nur per Einspeisung geprüft (G) |
| N3 | Speicherplatz voll (IndexedDB-Kontingent, Gerätespeicher) | nicht nachstellbar |
| N4 | Echte Servex-Kundenlisten bzw. echte Kundendaten | **absichtlich nicht** (Vorgabe: nur Testdaten) |
| N5 | Handprüfung der 12 Testlisten durch den Anwender auf dem PC | Aufgabe des Anwenders; automatisch im Browsertest ausgeführt (bestanden) |
| N6 | Windows-Server, Autostart, https im Firmennetz | keine Windows-Umgebung |
| N7 | iPhone/Safari | nicht verfügbar |
| N8 | Mehrere Geräte importieren gleichzeitig verschiedene Listen gegen denselben Server | kein eigener Test; Abgleich je Feld und Konfliktlogik sind durch server_test/kopplung_test abgedeckt, nicht speziell für Importe |
| N9 | Abgleich eines großen Imports (≈ 15 000 Datensätze) mit dem echten Server in Paketen über ein langsames Netz | kein Netz-/Zeitverhaltenstest; Paketbildung durch sicherheit_test (200 Änderungen je Paket) geprüft |
| N10 | Bluetooth-Abgleich mit Klärungsfällen | `klaerung` geht nicht an eingeschränkte Geräte; Bluetooth-Weg nur mit nachgebildetem Funk (bestehende Tests) |

### J.5 Bekannte Restrisiken
1. **Teilstand am Server** während des paketweisen Abgleichs eines großen Imports (S1).
2. **Übersehene Treffer** bei gleichzeitig geänderter Kunden-Nr. und fehlender/abweichender Anschrift bzw. bei Objektumzug mit neuer
   Anlagennummer (E.3): es entsteht ein Doppel mit Hinweis, das über die Klärungsliste („Mögliche Doppel suchen“) zusammengeführt werden muss.
3. **Klärungsaufwand:** Excel-Listen ohne führende Nullen erzeugen viele Fälle „Anlagennummer ähnlich“ (gewollt, Nutzerentscheidung).
4. **Klärungsfälle ohne richtigen Kandidaten** (E.5): der Nutzer muss den richtigen Datensatz selbst wählen.
5. **Lastgrenze:** Planung von 5 000 Zeilen mit sehr gleichförmigen Namen nahe an 10 s auf schwächerer Hardware möglich (G).
6. **Nach Rollenwechsel** kommen ältere Klärungsfälle erst mit einem vollständigen Neuabgleich (Abgleich arbeitet über den Stand).
7. Eine Kündigung laut Datei wird in der Klärungsliste nie ausgeführt (S7); entschiedene Fälle mit „Beide behalten“ öffnen sich bei
   geändertem Reimport erneut (aus dem Abschluss-Review, offen).
8. Signaturschlüssel im Repository (I.4, vorbestehend).

### J.6 Offene kleinere Punkte aus den Prüfrunden (nicht behoben, ohne Einfluss auf FP/FN)
- Vorschlag einer Klärung wird nach der Entscheidung nicht geleert; Szenario „eingefügte Kopie“ prüft die stille Dublette nur für Zeile 2.
- Hinweistext an der Kundenseite für neu angelegte Kunden ohne Schreibrecht ungenau.
- Größen-/Feldgrenze für `klaerung`/`importlog` fehlt (Härtung); Speicherfehler beim Hintergrundabgleich nur im Fehlerfeld, kein Toast.
- `klaerung.js` mit sehr dichten Einzeilern (Wartbarkeit).
- Simulator: Die Variable `still` im Szenario „eingefügte Kopie“ (`tests/import_simulation.mjs`, Z. 526; im Review „:504“) verdeckt die gleichnamige Option für
  stille Ausgabe (nur Lesbarkeit; die Option wird in diesem Block nicht gelesen).
