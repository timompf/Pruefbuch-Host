# Notizen und Bemerkungen in den Vorgangsschritten – Entwurf (29.12.2026)

## Nachtrag 29.12.2026: „Intern“ statt „nur für mich“
Timon: „statt ‚nur für mich‘ ‚intern‘ daraus machen und für alle Kollegen sichtbar machen, die in den Auftrag schauen“. **Dieser Abschnitt geht den Angaben zu „nur für mich“ weiter unten vor.**
- **Sieht und ändert:** alle Kollegen, die den Auftrag sehen (`sicht()`), auch bei nur einer freigegebenen Anlage des Auftrags. Verfasser und letzte Änderung stehen dabei. **Protokoll:** nie. **Nach dem Abschluss:** weiter änderbar.
- **Daten:** Feld `no_<id>` am Auftrag = `{id, art: 'intern', text, ts, von, schritt?, ab?, bearb?, bearbVon?}`; `schritt` = Vorgang, zu dem sie gehört. Am Auftrag statt am Vorgang, weil abgeschlossene Vorgänge gesperrt sind. Vorgänge ohne Auftrag tragen sie selbst und sind nach dem Abschluss gesperrt.
- **Entfallen:** Datensatzart `eigennotiz` samt Sonderregeln für Abgleich, Konflikte, Import, Kopplung und Kontowechsel. Sie war nie veröffentlicht. In Testständen privat geschriebene Notizen macht der Server niemandem sichtbar (`nicht_ausgeben`).

## Auftrag
Timon, 29.12.2026: In den einzelnen Schritten der Vorgänge Notizen oder Bemerkungen hinzufügen: „die einen sind nur für mich, die anderen sollen später wahlweise für die Protokolle übernommen werden“.

## Ausgangslage
- Notizen (`no_<id>` am Vorgang) gibt es nur in eigenen Abschnitten am Ende der Leiste. Während der Prüfpunkte oder an den Netzteilen erreicht man sie nicht.
- „Notizen“ sieht jeder Kollege. Nur für einen selbst gibt es nichts.
- „Bemerkungen“ gehen immer ins Protokoll, eine Wahl gibt es nicht. Im Wartungs- und Inspektionsprotokoll fehlen sie ganz.

## Ergebnis
| | Notiz „nur für mich“ | Bemerkung |
| --- | --- | --- |
| sieht | nur das eigene Konto, auf allen eigenen Geräten | alle Kollegen mit Zugriff auf den Vorgang |
| Protokoll | nie | nur mit Haken „ins Protokoll“ |
| nach dem Abschluss | weiter bearbeitbar | gesperrt wie der Vorgang |

- **Knopf „Notizen“ im Kopf jedes Schritts**, in jedem Abschnitt, mit der Zahl der Einträge; am Handy neben „⋯“. Er öffnet ein Fenster zum Eintragen und mit beiden Listen. Auf den Seiten des Auftrags (Übersicht, Zeiten …) steht er in der Titelzeile und gilt dem Auftrag.
- Jeder Eintrag merkt sich, wo er entstand (z. B. „Netzteile und Akkus“).
- Abschnitt „Notizen“ = nur für mich, Abschnitt „Bemerkungen“ = gemeinsame Einträge mit Haken.
- **Vor dem Abschließen** (Einsatzbericht, Inbetriebnahme/Meldertausch, Wartung/Inspektion) steht die Karte „Bemerkungen fürs Protokoll“ mit einem Haken je Bemerkung.
- Neue Bemerkungen sind zunächst ohne Haken. Anlagenänderung und Auftrag haben kein Protokoll, dort entfällt der Haken.

## Daten
- **Bemerkung:** unverändert `no_<id>` = `{id, art, text, ts, von, ab?, bearb?, bearbVon?}`; Haken = Art `protokoll`, ohne Haken = `frei`. Bestehende Notizen der Art `frei` bleiben gemeinsam und stehen unter „Bemerkungen“; nichts wird nachträglich privat, kein Protokoll ändert sich.
- **Notiz „nur für mich“:** eigene Datensatzart `eigennotiz` = `{konto, bezug, bezugArt, anlage, text, ab, ts, bearb?}`. Ein eigener Datensatz statt eines Felds, weil der Server Datensätze, nicht Felder, je Konto filtert.

## Server
- Besitzer setzt der Server beim Anlegen; `konto` ist danach fest. Schreiben und Löschen nur durch den Besitzer (403 ohne Inhalt).
- Lesen (`/api/sync`, `/api/daten/<id>`) nur durch den Besitzer, auch gelöschte Einträge, auch nicht für den Administrator.
- Keine Ablage unter „Konflikte“ (die sieht der Projektleiter): bei gleichzeitiger Änderung am zweiten eigenen Gerät gilt die spätere.
- Nicht im JSON-Export, nicht aus einem Export übernehmbar (Kontokennungen gelten nur am eigenen Server), nicht in der Abgleichsdatei.
- **Grenze:** Datenbank und Sicherung enthalten die Notizen; wer Zugriff auf den Server selbst hat, kann sie dort lesen.

## Mehrere Konten in einem Browser
Meldet sich ein anderes Konto an, entfernt `speicher.js` die abgeglichenen Notizen des vorigen und holt einmal alles neu. Noch nicht gesendete Notizen bleiben liegen und gehen erst wieder unter ihrem Konto an den Server. Die Oberfläche zeigt nur Einträge des angemeldeten Kontos.

## Verworfen
- **Feld am Vorgang mit Kennzeichen „privat“:** jedes Gerät bekäme den Text, nur die Oberfläche blendete ihn aus.
- **Nur im Browser speichern:** ginge beim Gerätewechsel verloren.
- **Vorhandene Notizen privat machen:** Kollegen verlören Einträge, die sie heute sehen.
