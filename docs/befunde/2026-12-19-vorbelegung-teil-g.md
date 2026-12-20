# Befunde Teil G – Vorbelegen statt neu abfragen (19.12.2026)

Auftrag des Auftraggebers (19.12.2026, 22:20): „Bei den Aufträgen soll so viel wie möglich selbst ausgefüllt werden. Zum Beispiel kann bei einer Erweiterung unter Angaben der Anlagentyp, Hersteller und so weiter, falls bereits bekannt, vorausgefüllt werden. Falls sich etwas ändern sollte, kann dies im Nachhinein noch angepasst werden. Prüfe alle weiteren Felder und Umstände im Programm, damit so viel wie möglich logisch im Vorfeld ausgefüllt wird.“

Geprüft wurden alle Eingabefenster des Programms (Aufträge, Schritte, Inbetriebnahme, Einsätze, Prüfungen, Zeiten, Termine, Stammdaten). Grundsatz: Ein Vorschlag steht im Feld, bleibt änderbar und überschreibt nie, was jemand selbst geschrieben hat. Logik: `web/js/vorbelegung.js`, Tests: `tests/vorbelegung_test.mjs`, `tests/browser_teil_f.py`.

## A. Neu vorbelegt (umgesetzt, Branch `feature/bedienbarkeit-teil-f`)

| Wo | Feld | Woher |
|---|---|---|
| Inbetriebnahme › Angaben | Art der Arbeit | Auftragsart: Erweiterung → „Erweiterung“, Neuanlage → „Neuanlage“ |
| Inbetriebnahme › Angaben | Zentrale (Hersteller, Typ, Seriennummer), Firmware, Meldergruppen, TAB | Anlage und Objekt; Seriennummer aus der letzten Inbetriebnahme |
| Inbetriebnahme › Angaben | Signalgeber | Geräteaufstellung der Anlage (Kategorie Signalgeber, gleiche Typen zusammengefasst) |
| Inbetriebnahme › Angaben | errichtet nach, Baugenehmigung, Konzept, Schutzumfang, Fernalarm, Störungsübertragung, Fachfirmen | letzte abgeschlossene Inbetriebnahme derselben Anlage |
| Inbetriebnahme starten | Hersteller, Zentralentyp | Anlage |
| Auftrag anlegen | Techniker | zuständiger Techniker der Anlage |
| Auftrag anlegen | Titel | Auftragsart und Objekt („Erweiterung Musterbau Halle“); folgt der Art, bis der Titel selbst geschrieben wird; bei „Sonstiges“ kein Vorschlag |
| Auftrag anlegen | Grund des Besuches | Auftragsart Störung → „Störungsbeseitigung“ |
| Neuer Einsatz | Titel | Name der Art; folgt der Art |
| Sachverständigenabnahme | Sachverständiger / Prüforganisation | letzte Abnahme an derselben Anlage |
| Termin | Zweck | Schritt, aus dem der Termin angelegt wird |
| Termin | Anlage | die Anlage des Auftrags, wenn er nur eine hat |
| Stunden buchen | Stunden | eigene Zeit vor Ort von heute, auf halbe Stunden gerundet (nur ohne Buchung für heute) |
| Neues Objekt zu einem Kunden | Straße, PLZ, Ort, Fahrzone | Kunde |
| Neue Anlage | Bezeichnung | Name des Anlagentyps; folgt dem Typ |

## B. War schon vorbelegt (unverändert)

- Auftrag: Datum (heute), Stand (erster der Liste), Kunde (Vertragskunde), Fahrzone (Objekt, sonst Kunde), Schritte (Vorschlag je Auftragsart), Auftragsart „Sonstiges“.
- Prüfung starten: Art, Vertragsjahr, Quartal (aus dem geplanten Termin), Wartungstag, Techniker.
- Inbetriebnahme, Meldertausch, Einsatz: Datum (heute), Techniker (angemeldeter Benutzer bzw. Techniker des Auftrags).
- Schritt anlegen: Anlage, wenn der Auftrag nur eine hat.
- Stunden, Lieferschein, Berichtseintrag, Mangel, Aufgabe: Datum, Techniker, Fahrzone, Schritt.
- Termin: Datum, Techniker des Auftrags, Schritt.
- Neue Anlage: Typ BMA, zuständiger Techniker (angemeldeter Benutzer), Vertragskunde und Objekt aus dem Zusammenhang.
- Inbetriebnahme: Ringe, Meldegruppen, Geräte, Netzteile und Steuergruppen der Anlage als Ausgangsstand.

## C. Vorschläge – Entscheidung des Auftraggebers vom 20.12.2026

**Punkt 1 und 2 sind umgesetzt (Version 1.18.0). Die Punkte 3 bis 6 sind nicht gewünscht und werden nicht gebaut.**

1. **Auftragsnummer:** nächste freie Nummer nach dem Muster des letzten Auftrags vorschlagen (z. B. A-2026-700 → A-2026-701). Offen, weil unklar ist, ob die Nummer aus einem anderen System kommt.
2. **Einsatz ohne Auftragswahl:** Gibt es an der Anlage genau einen offenen Auftrag, diesen vorwählen. Offen, weil eine falsche Zuordnung Stunden und Material auf den falschen Auftrag bucht.
3. **Unterweisung – Personen:** Ansprechpartner des Objekts als unterwiesene Personen vorschlagen (auswählen statt tippen).
4. **Auftrag – Ansprechpartner:** den Ansprechpartner des Objekts in den Auftrag übernehmen, wenn es genau einen gibt.
5. **Schallmessung:** Räume und Sollwerte aus der letzten Inbetriebnahme derselben Anlage übernehmen.
6. **Inbetriebnahme – Prüfpunkte:** unveränderte Bereiche der Anlage (z. B. Energieversorgung, Zentralenstandort) bei einer Erweiterung mit den Ergebnissen der letzten Inbetriebnahme vorbelegen. Fachlich heikel: Ein Prüfergebnis ist eine Aussage über heute – deshalb nicht ohne ausdrückliche Entscheidung.
