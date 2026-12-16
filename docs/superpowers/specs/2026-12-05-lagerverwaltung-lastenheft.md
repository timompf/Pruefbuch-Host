# Lagerverwaltung – Entwurf (Stand 05.12.2026)

Status: **Entwurf, noch nicht freigegeben. Es wurde nichts am Programm geändert.**
Grundlage: Gespräch vom 05.12.2026 und Recherche-Bericht zur Lagerverwaltung (BMA/EMA).

## 1. Ziel
- Übersicht über den Lagerbestand (Hauptlager und Fahrzeuglager).
- Rechtzeitig nachbestellen: Bedarfsmeldung an den Projektleiter, nach Hersteller sortiert, Dringendes markiert.
- Prognose, wie viel von welchem Material auf Lager sein sollte. Fällige Melder- und Akkutausche fließen nur gewichtet ein (viele Kunden beauftragen spät oder gar nicht).
- Aufträge aus PDF importieren (Material, Mengen, Arbeitsaufwand) und den Bestand dagegen prüfen.

## 2. Nicht-Ziele (vom Nutzer entschieden)
- Keine Preise (weder EK noch VK), kein Bestandswert. Preisfelder beim Import werden ignoriert.
- Keine Seriennummern, Chargen, Herstell- oder Haltbarkeitsdaten im Lager. Nur Mengen.
- Keine Lagerplätze (Regal/Fach).
- Keine Altgeräte-Erfassung, kein I-Melder-Nachweis.
- Keine automatische Bestellung. Der Projektleiter bestellt selbst.
- Ausbuchen ohne Objektbezug (nur Menge, Artikel, Datum, Lager).
- Nicht im ersten Umfang (Empfehlung, noch zu bestätigen): Ersatzteile beim Kunden, Werkzeug/Prüfgeräte, Schlüsselregister.

## 3. Ansatz (meine Wahl, begründet)
**Bestand wird aus Buchungen berechnet, nie als Zahl überschrieben.**
Grund: Handys sind bis zu 14 Tage offline. Buchungen sind additiv und kollidieren beim Abgleich nicht. Korrekturen laufen als Gegenbuchung, nicht als Überschreiben.
Verworfen: ein Bestandsfeld je Artikel (Konflikte bei Offline-Betrieb).

## 4. Entscheidungen des Nutzers
**Lager und Sichtbarkeit**
- Hauptlager: alle dürfen es sehen, Rechte einzeln einschränkbar.
- Fahrzeuglager (je Techniker): sehen nur Besitzer und ein Projektleiter. Ein- und Ausbuchen nur durch den Besitzer.
- Fahrzeuge führen Material für spontane Entstörungen. Dieser Bestand erscheint nicht in der allgemeinen Übersicht.
- Umbuchen zwischen den Lagern ist möglich.
- Grundausstattung je Fahrzeug: vom Benutzer selbst festgelegt oder als persönliche Empfehlung ermittelt.

**Reservieren**
- Benutzer reservieren Material im Hauptlager, wenn sie es bald brauchen. Danach darf es nur nach Anfrage von jemand anderem ausgebucht werden. Projektleiter dürfen übergehen.

**Katalog und Import**
- Artikel kommen über Herstellerlisten, Datanorm (Version 4 und 5) und CSV/Excel mit Spaltenzuordnung.
- Katalog und Lagerartikel getrennt: Importierte Artikel liegen im Katalog. Erst als „Lagerartikel" markiert erscheinen sie in Bestand, Prognose und Fahrzeuglisten.
- Erneuter Import aktualisiert über Hersteller + Hersteller-Artikelnummer, ohne Doppelte, Bestände bleiben.

**Wareneingang, Rückbuchen**
- Wareneingang gegen Bestellung (Teillieferung möglich, Rest bleibt offen). Einbuchen nur durch Projektleiter bzw. mit Recht „Lager verwalten".
- Rückbuchen: jeder Benutzer. Gemeint ist übrig gebliebenes Material eines Auftrags, das mit Auftragsnummer zurück ins Lager gebucht wird.

**Inventur**
- Zählung bei Bedarf: Benutzer zählt sein Fahrzeug, berechtigte das Hauptlager. Differenzen werden angezeigt, der Projektleiter gibt die Korrektur frei. Keine feste Erinnerung.

**Aufträge**
- Auftragspositionen verweisen auf Katalogartikel (Freitext bleibt möglich).
- Der Auftrag zeigt, ob die Menge im Hauptlager frei verfügbar ist. Fehlt etwas, fließt es in die Bedarfsmeldung. Keine automatische Reservierung.
- Aufträge werden aus PDF importiert: einheitlicher Aufbau, echter Text, Artikelnummer steht meistens beim Material, manchmal nicht. Übernommen werden Material, Mengen und Arbeitsaufwand.

**Prognose**
- Eine generelle Durchschnittslieferzeit für alle Hersteller (keine je Hersteller oder Artikel).
- Mindestbestand je Artikel lässt sich von Hand überschreiben.

**Scan**
- Material am Handy per Suche, Favoriten und Barcode-Scan. Unbekannte Codes lernt das Programm beim ersten Scan (Benutzer wählt den Artikel).

**Benachrichtigungen**
- Push aufs Handy, zusätzlich optional per Mail.

**Rechte**
- Bleiben einzeln vergebbar.

## 5. Meine Annahmen (noch nicht bestätigt, bitte prüfen)
- **Ausbuchungsarten:** „Entnahme" (zählt als Verbrauch), „Rückbuchung" (ins Lager, nicht Verbrauch), „defekt/ausgebucht" (z. B. beim Einbau beschädigt, nicht Verbrauch), „Inventurkorrektur" (nicht Verbrauch). -defekt/ausgebucht wird nicht verbraucht aber vermerkt und aus dem Lagerbestand entfern. Möglicherweise vorgemerkt für RMA (bestätigung oder verwerfen vom Projektleiter abwarten)!
- **Umbuchung Hauptlager → Fahrzeug:** zuerst „unterwegs", erst mit Empfangsbestätigung des Besitzers im Fahrzeuglager. (Passt zur Regel, dass nur der Besitzer in sein Fahrzeug bucht.) -Ja!
- **Reservierung:** läuft nach 14 Tagen ab (einstellbar, verlängerbar). Anfrage an den Reservierenden: freigeben oder ablehnen. Reagiert er nicht, sieht der Projektleiter die offene Anfrage. -Projektleiter darf auch vorher umbuchen erzwingen!
- **Reserviertes im Bestand:** zählt im Hauptlager weiter mit, ausgewiesen als „reserviert von …". Frei verfügbar = Bestand minus Reservierungen. -Ja!
- **Auftragsnummer beim Rückbuchen:** Pflicht für Rückgaben aus Aufträgen, eigene Option ohne Nummer für Material, das nur aus dem Auto zurückkommt. (Noch offen.) -Ja!
- **Rechte-Vorlage „Projektleiter":** optionale Abkürzung beim Anlegen eines Benutzers, danach anpassbar. -Zusätzlich Techniker!
- **Mail-Einstellung:** Jeder Benutzer stellt selbst ein, zu welchen Meldungen er Mails bekommt. -Ja, aber ebenfalls verwaltung durch Admin. Z.B. Techniker wird keine Bestellungen auslössen.!
- **Push-Text:** nur neutral („Neue Materialanfrage"), ohne Artikel, Kunden oder Objekte. Details nach Öffnen und Anmeldung. -Ja!
- **Offline:** Negativbestände nach dem Abgleich werden zugelassen und markiert, nicht abgelehnt (der Techniker hatte das Teil physisch). -Negativbestände nicht möglich. Korrektur erfragen, Material war vermutlich vorher schon nicht erfasst, o..ä.!
- **Artikel ohne Nummer im PDF:** Vorschlag per Ähnlichkeit der Bezeichnung, Benutzer bestätigt, Zuordnung wird gemerkt. Nicht zuordenbare Positionen bleiben Freitext ohne Bestandsprüfung. -Ja, neues Material kann dann zur Liste hinzugefügt werden oder bei abweichender erkennung mit bestehenden zusammengeführt werden!
- **Arbeitszeitzeilen im PDF:** werden an der Einheit (Stunden) erkannt und als Arbeitszeit angelegt, nicht als Material. -Ja!

## 6. Datenmodell
Alle Tabellen in den bestehenden Sync (Server auf NAS) und in die Verschlüsselung der Datenbank einbinden.

- **Artikel (Katalog):** id, hersteller, hersteller_artikelnr, bezeichnung, einheit, kategorie (frei wählbar, optional), lagerartikel (ja/nein), mindestbestand_manuell (leer = Vorschlag verwenden), aktiv. Kein Preis, keine Seriennummer.
- **ArtikelCode:** code (EAN), artikel_id, angelernt_von, datum. Mehrere Codes je Artikel möglich.
- **BezeichnungZuordnung:** bezeichnung_aus_pdf, artikel_id, angelernt_von (für den PDF-Import).
- **Lager:** id, typ (haupt / fahrzeug), besitzer (Benutzer, nur bei Fahrzeug).
- **Bewegung (nur anhängen, nie ändern oder löschen):** id (UUID vom Gerät), zeit_gerät, zeit_server, typ, artikel_id, menge (immer positiv), von_lager, nach_lager, benutzer, auftragsnr (optional), status (bei Umbuchung: unterwegs / bestätigt), notiz, storno_von.
  Typen: wareneingang, entnahme, umbuchung, rueckbuchung_auftrag, rueckbuchung_lager, ausschuss, inventurkorrektur.
  **Bestand = Summe der Bewegungen.** Nur der Typ „entnahme" zählt als Verbrauch.
- **Reservierung:** id, artikel_id, menge, benutzer, ablauf, status.
- **Bestellung:** id, artikel_id, menge_bestellt, menge_geliefert, status (offen / teilweise / erledigt), markiert_von, datum.
- **Anfrage:** id, von, art (Materialanfrage / Freigabe einer Reservierung), artikel_id, menge, dringend, status, antwort, datum.
- **Fahrzeug-Sollbestand:** lager_id, artikel_id, soll.
- **Zählung (Inventur):** id, lager_id, zähler, datum, status (offen / freigegeben), Positionen mit artikel_id, soll, ist.
- **Auftrag (erweitern):** Positionen mit artikel_id (optional), freitext, menge. Neues Feld arbeitsstunden. Vorhandene Freitext-Aufträge bleiben gültig, nichts wird migriert oder verändert.
- **Einstellungen:** lieferzeit_tage (global), sicherheitsaufschlag_prozent (Vorschlag: 50), reservierung_tage (Vorschlag: 14), verbrauch_zeitraum_monate, startquote_tausch (Prozent), dringend_schwelle.
- **Benachrichtigung je Benutzer:** push ja/nein, mail ja/nein, welche Meldungen per Mail.

## 7. Rechte (einzeln vergebbar)
| Recht | Erlaubt |
|---|---|
| Lager sehen | Hauptlager und Katalog einsehen |
| Eigenes Fahrzeug buchen | Entnehmen, zurückbuchen, zählen, Anfragen und Reservierungen anlegen |
| Alle Fahrzeuglager einsehen | Lesezugriff auf alle Autos |
| Lager verwalten | Wareneingang, Umbuchen in alle Fahrzeuge, Reservierungen übergehen, Inventurkorrektur freigeben |
| Bestellungen und Bedarfsmeldung | Bedarf sichten, Artikel als bestellt markieren, Mindestbestände und Sollbestände ändern |
| Katalog pflegen | Import (Datanorm, CSV), Artikel als Lagerartikel markieren, angelernte Codes korrigieren |
Das Hauptlager kann je Benutzer eingeschränkt werden („Lager sehen" entziehen).
Fahrzeuglager: Sichtbar für Besitzer und mit „Alle Fahrzeuglager einsehen". Gebucht wird nur vom Besitzer.

## 8. Prognose und Bedarfsmeldung
**Verbrauch:** Durchschnitt pro Tag je Artikel über die letzten N Monate (Einstellung), nur Buchungen vom Typ „entnahme".

**Vorgeschlagener Mindestbestand** je Lagerartikel:
`Verbrauch pro Tag × Lieferzeit (Tage) × (1 + Sicherheitsaufschlag)`
plus ein Anteil aus fälligen Tauschen: Melder und Akkus, deren Austausch in der Austauschplanung in den nächsten Monaten fällig wird, multipliziert mit der **Beauftragungsquote**. Die Quote ist der Anteil der fälligen Tausche, die tatsächlich ausgeführt wurden. Bis genug Daten vorliegen, gilt die einstellbare Startquote. Die Austauschplanung ist nur ein Hinweis, nie strikt.
Gültiger Mindestbestand: der manuelle Wert, sonst der Vorschlag.

**Bedarf:** Ein Artikel kommt in die Bedarfsmeldung, wenn
`frei verfügbar (Hauptlager − reserviert) + offen bestellt < Mindestbestand`,
oder wenn offene Aufträge mehr Material brauchen als frei verfügbar ist, oder wenn Fahrzeuge unter ihrem Sollbestand liegen (Auffüllbedarf).

**Dringend:** wenn der frei verfügbare Bestand 0 ist oder unter der einstellbaren Schwelle liegt, oder wenn ein Techniker die Anfrage als dringend markiert hat.

**Bedarfsmeldung:** Ansicht im Programm, auf Wunsch Mail mit PDF (Mailversand und PDF gibt es seit v87). Nach Hersteller sortiert, Dringendes oben und rot. Artikel, die der Projektleiter als „bestellt" markiert, erscheinen nicht erneut, bis die Menge geliefert wurde oder wieder unterschritten ist.

**Persönliche Empfehlung Grundausstattung:** aus den Entnahmen des Technikers aus seinem Fahrzeug über die letzten Monate. Das Programm schlägt vor, der Techniker übernimmt oder ändert.

## 9. Abläufe
- **Entnahme:** Artikel über Suche, Favoriten (Grundausstattung zuerst) oder Scan wählen, Menge, speichern. Kein Objektbezug.
- **Scan:** Unbekannter Code → „Welcher Artikel ist das?" → Zuordnung nach Bestätigung speichern. Gelingt die Kamera in der App nicht, bleibt die Suche.
- **Anfrage:** Techniker wählt Artikel und Menge, kann „dringend" markieren. Push an Benutzer mit dem Recht „Bestellungen und Bedarfsmeldung" (neutraler Text).
- **Reservierung:** siehe Annahmen. Anfrage an den Reservierenden bei Zugriff durch andere.
- **Wareneingang:** Projektleiter wählt die Bestellung, trägt die gelieferte Menge ein (Teillieferung möglich). Freie Einbuchung ohne Bestellung nur mit Recht „Lager verwalten".
- **Rückbuchen:** aus Auftrag mit Auftragsnummer, oder aus dem Auto ohne Nummer.
- **Inventur:** Zählung starten, Ist-Mengen eintragen, Differenzen anzeigen, Projektleiter gibt frei → Buchung „inventurkorrektur". Freigabe nur online.
- **PDF-Auftragsimport:** PDF hochladen, Positionen auslesen (Menge, Bezeichnung, Artikelnummer, Stunden), **Vorschau zur Kontrolle** mit Korrekturmöglichkeit, danach Auftrag anlegen, Artikel zuordnen (erst über Hersteller-Artikelnummer, sonst Bezeichnung mit Bestätigung), Bestandsprüfung anzeigen.

## 10. Umsetzungsreihenfolge
Neue Funktionen im gemeinsamen Kern, Oberfläche im Stil der jetzigen. Neuer Reiter „Lager". Jede Stufe einzeln lauffähig und getestet.

1. **Kern:** Katalog mit Import (Datanorm, CSV), Lagerartikel-Markierung, Lager, Bewegungsjournal, Entnahme, Rückbuchung, Umbuchung mit Empfangsbestätigung, Bestandsübersicht, Rechte, Synchronisation und Offline-Verhalten.
2. **Bestellwesen:** Bestellmarkierung, Wareneingang gegen Bestellung, Reservierungen, Anfragen mit Dringlichkeit, Fahrzeug-Sollbestand, Inventur.
3. **Scan:** Kamera-Test **früh** als Prüfpunkt. Danach Barcode-Scan mit Anlernen.
4. **Aufträge:** Positionen mit Artikelbezug, Arbeitsstunden, PDF-Import mit Vorschau, Bestandsprüfung.
5. **Prognose und Meldungen:** Vorschläge für Mindestbestand, Bedarfsmeldung (Ansicht, Mail mit PDF), Push-Benachrichtigung, Mail-Einstellungen je Benutzer.

**Frühe Prüfpunkte vor dem Bauen:** Push-Benachrichtigung (Google-Dienst mit neutralem Text oder eigener Dienst auf dem NAS) und Kamerazugriff in der Android-App. Davon hängen Stufe 3 und 5 ab.

## 11. Hinweise zur Umsetzung
- Bestand nie überschreiben, nur Buchungen anhängen. Korrektur per Storno-Gegenbuchung.
- Buchungen bekommen auf dem Gerät eine eigene ID, damit sie beim Abgleich nicht doppelt entstehen.
- Alte Aufträge und Daten bleiben unverändert. Neue Felder sind optional.
- Beim Datanorm-Import Preisfelder verwerfen. Erkennung des Formats am Inhalt, nicht am Dateinamen.
- Neue Funktionen mit Tests wie bisher, neue Wünsche in die README und die To-Do.txt.
- Wie bisher: neue Version als ZIP und APK im Ordner „Claude", alte Versionen nach „Vergangene Versionen".

## 12. Noch offen
- Auftragsnummer beim Rückbuchen: Pflicht für Aufträge, Ausnahme für Rückgabe aus dem Auto? -Ja!
- Ersatzteile beim Kunden und Werkzeug/Prüfgeräte: bestätigt als „nicht im ersten Umfang"? -Soll nicht zur Lagerverwaltung gehören!
- Bestätigung der Annahmen in Abschnitt 5. -Bestätigt!
- Beispiel-PDF eines Auftrags, eine echte Datanorm-Datei und eine Herstellerliste in „zusätzliche Informationen" ablegen. -folgt
- Vorgabewerte: Sicherheitsaufschlag, Reservierungsdauer, Verbrauchszeitraum, Startquote, Dringend-Schwelle. -Ja!
- Technische Prüfpunkte: Push und Kamera. -Ja!
