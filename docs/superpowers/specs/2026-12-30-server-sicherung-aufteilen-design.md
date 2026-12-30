# Entwurf: „Server & Sicherung“ in sechs Seiten aufteilen

Auftrag Timon, 30.12.2026: den Punkt nach seinen eigenen Themen weiter aufteilen, damit die einzelnen Seiten nicht überladen sind. Freigegeben am 30.12.2026: „Ein Punkt, sechs Seiten“.

## Ziel
Jede Seite hat ein Thema. Die sechs Punkte der Einstellungen bleiben, wie vom Auftraggeber vorgegeben; „Server & Sicherung“ bekommt Abschnitte wie „Kataloge“.

## Geprüfte Wege
| Weg | Für | Gegen |
| --- | --- | --- |
| **Ein Punkt, sechs Abschnitte (gewählt)** | Gliederung bleibt, Aufbau wie „Kataloge“ | am Handy hintere Abschnitte unter „Mehr“ |
| Eigener Punkt „Gelöschtes“ | Papierkorb und Archiv im Menü sichtbar | siebter Punkt, weicht von der Vorgabe ab |
| Aufklappbare Blöcke auf einer Seite | kein neuer Weg | Seite bleibt lang, nichts direkt verlinkbar |

## Seiten
Adresse `#/einstellungen/server/<abschnitt>`; `#/einstellungen/server` zeigt weiter „Zustand“.

| Abschnitt | Inhalt | Wer |
| --- | --- | --- |
| Zustand | Version, Datensätze, Dateien, freier Platz; Updates | Recht „Datensicherung“ |
| `sicherung` Sicherung | jetzt sichern, letzte Sicherungen, Daten exportieren | Recht „Datensicherung“ |
| `papierkorb` Papierkorb | Liste, Wiederherstellen, vorzeitig löschen | Recht „Datensicherung“ |
| `archiv` Archiv | Frist abgelaufen, geplante Löschungen, Suche, Export | Administrator, nur am Server |
| `aufbewahrung` Aufbewahrung | alle Fristen in der Reihenfolge des Ablaufs: Papierkorb, Archiv, endgültig löschen | Recht „Datensicherung“; Archiv und endgültig löschen nur Administrator am Server |
| `protokoll` Serverprotokoll | Verwaltungsschritte (wer, was, wann) | Recht „Datensicherung“ |

- „Serverprotokoll“ statt „Protokoll“: Protokolle heißen im Programm die Prüfprotokolle. Schlüssel und Name wie in der getrennten Arbeit am Serverprotokoll.
- Der ganze Punkt erscheint nur am Server. Auf einem gekoppelten Gerät zeigte die Seite bisher nur eine Fehlermeldung, weil es dort weder Updates des Servers noch dessen Sicherung gibt.
- Die drei Zahlenkacheln entfallen. Die Anzahl steht an der Liste, zu der sie gehört.
- Papierkorb und Archiv nennen die geltende Frist in einem Satz und führen zu „Aufbewahrung“.
- Der Hinweis in „Mein Bereich“ führt direkt ins Archiv.
- Jede Seite lädt nur, was sie zeigt.

## Nicht Teil davon
Rechte, Fristen, Abläufe und Schnittstellen des Servers bleiben unverändert.
