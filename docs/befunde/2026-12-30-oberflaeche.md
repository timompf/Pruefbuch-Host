# Oberflächenprüfung vom 30.12.2026

Grundlage: 39 Ansichten (Navigation, Kunde, Objekt, alle Reiter der Anlage, alle Abschnitte des Auftrags, Vorgänge, Wiki, Einstellungen) mit erfundenen Daten, je am PC (1300 px), am Handy (390 px) und dunkel. Maßstab: Design-Kritik, Design-Prüfung, Barrierefreiheit nach WCAG 2.1 AA. Reifegrad: Regeln stehen in `docs/VORGABEN.md`, Farben und Abstände als Variablen in `web/app.css`; es gibt keine Figma-Bibliothek.

**Ergebnis:** kein Fund, der die Arbeit verhindert. Fünf kleine Funde sind behoben, fünf Vorschläge offen.

## Was gut ist
- **Nächster Schritt sofort sichtbar:** Auftrag und „Mein Bereich“ zeigen eine rote Hauptaktion („Weiterarbeiten“) mit dem Namen des Schritts.
- **Ordnung im Auftrag:** Leiste links mit Zeichen und Farbe je Stand; am Handy dieselbe Gliederung als „Abschnitte“ mit Vor und Zurück unten.
- **Dunkel und hell gleichwertig:** gleiche Rangfolge, Protokolle bleiben weiß wie auf Papier.
- **Leere Listen sagen, was fehlt**, und der Knopf zum Anlegen steht daneben.

## Behoben
| Nr. | Einstufung | Ort | Fund | Lösung |
|---|---|---|---|---|
| 1 | P2 | Kopf eines Schritts, PC | „Inbetriebnahme“ wurde mitten im Wort umbrochen, wenn rechts vier Knöpfe stehen | Titel behält seine Wortbreite, die Nebenangaben kürzen zuerst |
| 2 | P2 | Vorgänge › Inbetriebnahme, Anlage › Prüfungen | „läuft“ war gelb, im Auftrag blau (Vorgabe 29.12.2026: ein Stand, eine Farbe) | überall blau |
| 3 | P3 | Kopf der Anlage | ohne eigenen Namen stand „Brandmeldeanlage Brandmeldeanlage“ | Typ steht nur neben einem eigenen Namen |
| 4 | P3 | Statistik, Sortierköpfe | 18 px hohe Klickfläche | mindestens 24 px |
| 5 | P3 | Wiki-Artikel | „Quellen“ und „Gehört zu“ übersprangen für Vorleseprogramme eine Überschriftenebene | Ebene angepasst, Aussehen gleich |

## Vorschläge, nicht umgesetzt
| Nr. | Einstufung | Ort | Fund | Vorschlag | Aufwand |
|---|---|---|---|---|---|
| A | P2 | Anlage › Pläne, Mängel, Termine, Dokumente, Ereignisse | Zwei rote Knöpfe: Vorgang im Kopf und Aktion des Reiters | Rot nur im Kopf, Aktion des Reiters weiß | S |
| B | P3 | Statistik, Anlage, Termine und weitere Tabellen | Knopfspalte hat keine Überschrift, Vorleseprogramme nennen sie „leer“ | unsichtbare Überschrift „Aktionen“ (rund 50 Stellen, nach dem Zusammenführen der offenen Pull Requests) | M |
| C | P3 | Tabellen am PC | kleine Knöpfe („Weiter“, „Bearbeiten“) sind 20 px hoch | 24 px; Zeilen werden kaum höher | S |
| D | P3 | Auftrag › Übersicht am Handy | „Mängel“, „Notizen“, „Fotos“ sind 36 px hoch | 44 px wie die übrigen Knöpfe | S |
| E | P3 | Auftrag › Notizen | Überschrift springt von Ebene 1 auf 3 | Ebene 2 im Auftrag, Aussehen gleich | S |

## Barrierefreiheit (WCAG 2.1 AA)
| Kriterium | Prüfung | Ergebnis |
|---|---|---|
| 1.4.3 Kontrast | axe-core, alle Ansichten, hell und dunkel | kein Fund |
| 1.3.1 Aufbau | axe-core, Überschriften, Tabellen | nur Hinweise B und E |
| 1.4.10 / 1.4.4 Umbruch, 200 % | acht Hauptansichten bei 640 × 400 px | kein seitliches Scrollen |
| 2.1.1 / 2.4.3 Tastatur, Reihenfolge | acht Hauptansichten, je bis zu 45 Schritte mit Tab | Bedienelemente erreichbar, Reihenfolge wie auf der Seite |
| 2.4.7 Sichtbarer Fokus | dieselben Ansichten | sichtbar; Ausnahme: der Rahmen um das eingebettete Protokoll |
| 4.1.2 / 3.3.2 Name und Beschriftung | axe-core | kein Fund |
| Bewegung | „Bewegung reduzieren“ eingeschaltet | keine Übergänge aktiv |

**Nicht geprüft:** Vorleseprogramme (NVDA, VoiceOver, TalkBack), echte Geräte und die Dialoge aller Seiten einzeln. Die automatische Prüfung findet nur einen Teil der Hürden.

Unverändert nach Vorgabe vom 22.12.2026: Symbole, Meldermatrix und Abläufe.
