# Abschlussprüfung der Oberfläche – 30.12.2026 (Gesamtprüfung)

**Umfang:** 180 Seiten samt aufgeklappten Abschnitten, Reitern und Fenstern, je bei 390, 820 und 1366 px, hell und dunkel: 865 Ansichten je Farbmodus, erfundene Daten. Gemessen im Browser: Textkontrast (4,5 : 1, große Schrift 3 : 1), Rahmen der Eingabefelder (3 : 1), Tippflächen (24 px mit Abstand, am Handy und mit Touch 44 px), Namen für Vorlesehilfen, Überschrift, Sprache. Dazu 60 Fenster nur mit der Tastatur und 342 Bildschirmfotos zur Sichtprüfung. Maßstab: Design-Kritik, Design-Prüfung, Barrierefreiheit nach WCAG 2.1 AA und `docs/VORGABEN.md`. Reifegrad: Regeln und Farbvariablen im Repository, keine Figma-Bibliothek.

Ergänzt die Prüfungen vom selben Tag in `2026-12-30-schaltflaechen-im-text.md` und `2026-12-30-oberflaeche.md` (dort: PC und Handy; hier zusätzlich Tablet, alle Fenster und das dunkle Design vollständig). Dort schon Behobenes steht hier nicht noch einmal.

## Was gut ist
- **Textkontrast:** in 865 Ansichten je Farbmodus kein Text unter 4,5 : 1.
- **Vorlesehilfen:** kein Bedienelement, kein Eingabefeld und kein Fenster ohne Namen; jede Seite hat eine Hauptüberschrift und einen eigenen Fenstertitel.
- **Tastatur:** 60 von 60 Fenstern öffnen mit Enter, setzen den Fokus hinein, schließen mit Escape und geben den Fokus an die auslösende Schaltfläche zurück.
- **Hell und dunkel gleichwertig:** gleiche Rangfolge, gleiche Zustandsfarben, keine Ansicht nur in einem Modus lesbar.

## Behoben
| Nr. | Einstufung | Ort | Fund | Lösung |
|---|---|---|---|---|
| 1 | P2 | alle Formulare und Werkzeugzeilen | Rahmen der Eingabefelder 1,29 bis 1,57 : 1 (Design „Papier“ hell auf der Seite 2,85 : 1) statt 3 : 1 | eigene Rahmenfarbe `--eingabe`, mindestens 3,2 : 1 in allen Designs, hell und dunkel |
| 2 | P2 | Mehrfachfelder (z. B. Wiki › ＋ Artikel) | Rahmen 1,4 : 1 | dieselbe Rahmenfarbe |
| 3 | P3 | Auftrag › Übersicht am Handy | Auswahl „Status“ 36 px hoch | 44 px |

Unverändert: Felder der Melder-Matrix, Symbole, Abläufe.

## Offen – zur Entscheidung
**Entscheidung des Auftraggebers vom 30.12.2026 zu A und B: nicht ändern.** Die unten gelisteten Tippflächen bleiben, wie sie sind; die Listen dienen nur noch als Nachweis der Messung und werden nicht erneut aufgegriffen. C und D sind weiter offen.

| Nr. | Einstufung | Ort | Fund | Vorschlag | Aufwand |
|---|---|---|---|---|---|
| A | P2 | Handy, viele Listen | Tippflächen unter 44 px (Vorgabe „Tippflächen“), Liste unten | je Gruppe entscheiden: Zeile höher oder unsichtbar größere Tippfläche | M |
| B | P3 | Touch-Tablet und PC mit Touch ab 820 px | Hauptmenü 38 px, Leiste im Auftrag 30 bis 32 px, „OK“ der Prüfpunkte 40 px, Seitenmenü 40 px, Knöpfe im Kopf des Schritts 38 px, „＋“ in Kacheln 32 px | auf 44 px anheben, wenn das Gerät Touch meldet | M |
| C | P3 | PC, 1366 px | Hauptmenü bricht für Administratoren in zwei Zeilen um („Einstellungen“ allein in der zweiten) | Name des Kontos kürzen oder Menüabstände ab 1400 px erst weiten | S |
| D | P3 | Übersicht am Handy | Datum im Wartungsfeld bricht vor dem letzten Punkt um („30.12“ / „.“) | Datum nicht umbrechen (Arbeitselement, daher nicht geändert) | S |

### Liste zu A (390 px, gemessene Höhe)
| Gruppe | Höhe | Wo |
|---|---|---|
| Verweise in Tabellen und Listen (Kunde, Objekt, Anlage, Auftrag, Wiki-Artikel, Telefonnummer) | 16 bis 22 px | Übersicht, Termine, Mein Bereich, Wiki, Auftrag, Vorgänge › Aufträge, Kunde, Anlage |
| Haken und Auswahlpunkte außerhalb von Fenstern | 13 bis 24 px | Auftrag › Bericht und Aufgaben, Wiki, Einstellungen › Server und Rechte, Klärung |
| Bemerkungsfelder der Prüfpunkte und Checklisten | 36 px | Auftrag › Prüfpunkte, Punkte, Schritte; Einstellungen › Checklisten |
| Zeilen zum Aufklappen | 24 bis 34 px | Auftrag, Anlage, Wiki, Dokument, Klärung, Import |
| Kennzahlen im Schritt („1 Aufgabe offen“) | 28 px | Auftrag › Schritt |
| Marken „4 Mängel“, „1 Auftrag“ | 27 px | Übersicht, Kunde, Objekt |
| Kategorien im Wiki | 28 px | Wiki |
| Verweise in den Kacheln der Anlage („Nächster Termin“) | 17 px | Anlage |
| Schriftzug „BMA Servicebuch“ im Kopf | 25 px | überall |

Bemerkungsfelder, Haken der Checklisten und Kennzahlen sind Arbeitselemente und bleiben ohne Freigabe unverändert.

## Barrierefreiheit (WCAG 2.1 AA)
| Kriterium | Prüfung | Ergebnis |
|---|---|---|
| 1.4.3 Textkontrast | Messung aller sichtbaren Texte, 865 Ansichten je Modus | kein Fund |
| 1.4.11 Kontrast von Bedienelementen | Rahmen aller Eingabefelder | nach Korrektur kein Fund |
| 1.1.1 / 4.1.2 / 3.3.2 Namen und Beschriftung | alle Bedienelemente, Bilder, Fenster | kein Fund |
| 2.1.1 / 2.4.3 / 2.4.7 Tastatur | 60 Fenster, Hauptseiten | in Ordnung; Mehrfachfeld und Auswahlkacheln zeigen den Fokus am Rahmen der Gruppe |
| 2.5.8 Zielgröße 24 px | alle Bedienelemente | „Hilfe“ 16 px (behoben in `2026-12-30-schaltflaechen-im-text.md`), einzelne Haken 13 px am Tablet (Liste A) |
| 2.5.5 / Vorgabe 44 px | Handy und Touch | Liste A und B |

**Nicht geprüft:** Vorleseprogramme (NVDA, VoiceOver, TalkBack) und echte Geräte; Vergrößerung auf 200 % und reduzierte Bewegung stehen in `2026-12-30-oberflaeche.md`.
