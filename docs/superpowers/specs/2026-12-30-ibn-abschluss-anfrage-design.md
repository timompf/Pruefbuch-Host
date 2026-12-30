# Entwurf: Abschluss einer Inbetriebnahme anfragen (30.12.2026)

**Vorgabe (Timon, 30.12.2026):** Der Monteur schließt eine Inbetriebnahme als Anfrage an den Projektleiter ab. Entwurf freigegeben am 30.12.2026, Entscheidung: jeder Projektleiter darf vertretungsweise entscheiden.

## Ablauf
1. **Anfragen:** Im Bericht steht „Abschluss anfragen“ (nach einer Rückgabe „Erneut anfragen“). Bei offenen Punkten ist ein Hinweis an den Projektleiter Pflicht.
2. **Warten:** Der Schritt heißt „Abschluss angefragt“ (gelb, ◐), ist unterhalb des Projektleiters gesperrt, die laufende Zeit vor Ort endet. „Anfrage zurückziehen“ macht ihn wieder frei.
3. **Entscheiden:** Karte „Abschluss angefragt“ in „Mein Bereich“; dort und im Bericht: wer, wann, offene Punkte, Hinweis. Knöpfe „Zurückgeben“ und „Inbetriebnahme abschließen“.
4. **Abschließen:** wie bisher; erst jetzt gehen Daten in die Anlage und entstehen Mängel. Es bleibt stehen, wer angefragt und wer abgeschlossen hat.
5. **Zurückgeben:** mit Bemerkung (Pflicht). Der Schritt läuft weiter, der Monteur sieht die Bemerkung in „Mein Bereich“ und oben im Bericht.

## Wer
- Recht **„Inbetriebnahme abschließen“**: `selbst` oder `anfrage`, je Rolle (Monteur: auf Anfrage, Techniker: selbst) und je Konto. Projektleiter und Administrator immer selbst; nur sie entscheiden.
- Projektleiter im Auftrag eingetragen und mit aktivem Konto (Rolle Projektleiter oder Administrator): Anfrage in dessen „Mein Bereich“. Andere Projektleiter entscheiden im Auftrag.
- Sonst: bei allen Projektleitern, die die Anlage sehen, Marke „ohne Projektleiter“. Gibt es kein Projektleiter-Konto: bei den Administratoren.

## Daten (Prüfung, nur Art „Inbetriebnahme“)
| Feld | Inhalt |
|---|---|
| `ab_anfrage` | `{id, zeit, von, hinweis, offen: [Text]}` |
| `ab_antwort` | `{zu: <Anfrage-id>, art: 'zurueck'\|'zurueckgezogen'\|'abgeschlossen'\|'abgebrochen', von, zeit, hinweis}` |
| `ab_geaendert` | `{zeit, von}`, setzt nur der Server: nach der Anfrage kamen noch Ergebnisse |
| `ab_spaet` | `{zeit, von}`, setzt nur der Server: Rücknahme oder Anfrage kam nach dem Abschluss |

Offen = laufend, keine Revision, und `ab_antwort.zu` ist nicht die Kennung der Anfrage (kein Vergleich von Uhrzeiten).

## Ohne Verbindung und ältere Geräte
- Eine Anfrage entsteht auch ohne Verbindung („wird noch gesendet“) und geht mit den Messwerten beim nächsten Abgleich.
- Die erste Antwort gilt, eine zweite entfällt ohne Konflikt.
- Zurückgezogen, aber schon abgeschlossen: Der Abschluss gilt, der Monteur bekommt einen Hinweis.
- Schickt ein Gerät mit älterer Version den Abschluss eines Kontos „auf Anfrage“, macht der Server daraus eine Anfrage. Deshalb zuerst den Server aktualisieren.

## Unverändert
Fertig melden für den Auftrag (eine offene Anfrage steht dort als offener Punkt), Wartung, Inspektion, Störung, Instandsetzung, Meldertausch, Anlagenänderung, Revision, Protokoll und Unterschriften.
