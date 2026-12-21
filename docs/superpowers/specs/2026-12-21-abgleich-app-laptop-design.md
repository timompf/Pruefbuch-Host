# Entwurf: Abgleich App ↔ eigener Laptop ohne Server (21.12.2026)

Auftraggeber: Timon. Stand: zur Abstimmung. Plan: `docs/superpowers/plans/2026-12-21-abgleich-app-laptop.md`.

## Ziel

Die Android-App und der Laptop **desselben Benutzers** gleichen per Bluetooth direkt miteinander ab, auch wenn keiner von beiden den Server erreicht. Beide übernehmen die Änderungen des anderen selbst (sie stehen danach in der eigenen Datenbank und in der Oberfläche) – in **beide Richtungen**: App → Laptop und Laptop → App. Wer von beiden zuerst den Server erreicht, gibt die offenen Änderungen beider dorthin weiter; keine Änderung kommt doppelt am Server an.

Wortlaut Timon (21.12.2026): „Der Laptop soll die Änderungen selbst auch übernehmen und das Ganze soll genau so auch andersherum funktionieren, also von Laptop zu App.“

## Ist-Stand (1.21.1)

- Sternform: jedes Gerät (App, Laptop mit `geraet.py`) gleicht nur mit dem Server ab (`lib/kopplung.py`: `senden()`, `holen()`, `dateien_abgleichen()`).
- Eigene Änderungen eines Geräts stehen in `hub_aus` (Reihenfolge, Felder, Kennzeichen), der zuletzt gesehene Server-Stand je Datensatz in `hub_basis`.
- Die Bluetooth-Brücke (`lib/btbruecke.py`) läuft nur in `server.py`; `geraet.py` lauscht nur auf 127.0.0.1 und hat keine Schnittstelle für andere Geräte.

## Begriffe

- **Partner**: das jeweils andere Gerät des Paares (App ↔ Laptop). Je Gerät höchstens **ein** Partner; neues Verbinden ersetzt den alten.
- **Partner-Ausgang** (`partner_aus`): Tagebuch der eigenen Änderungen (aus der Oberfläche dieses Geräts), die der Partner noch nicht hat. Gegenstück zu `hub_aus`, aber für den Partner.
- **Weitergabe**: offene Server-Änderungen (`hub_aus`-Einträge) wandern zum Partner, der sie dem Server vorlegt.

## Entscheidungen

1. **Voraussetzung:** Beide Geräte sind mit **demselben Server** gekoppelt (gleiche `hub_kennung`) und an **dasselbe Konto** gebunden (gleiches `hub_gebunden`). Sonst lehnt das Verbinden ab („Laptop und App gehören zu verschiedenen Konten bzw. Servern“).
2. **Weg:** nur Bluetooth. Der Laptop (`geraet.py`, Windows oder Linux) startet eine Bluetooth-Brücke auf RFCOMM-Kanal **23** (Server-Brücke bleibt 22) zu seinem eigenen Port. Die App nutzt dafür den vorhandenen `BtTunnel` (Adresse + Kanal) – **keine Änderung an pruefbuch-android**. Läuft auf demselben PC auch der Server mit Bluetooth, geht Bluetooth nur für eines von beiden (Hinweis in der Hilfe).
3. **Verbinden:** Am Laptop „App verbinden“ → Einmal-Code (8 Zeichen, 15 Minuten, einmal verwendbar, Alphabet wie `kopplung.ALPHABET`). In der App: Laptop aus den gekoppelten Bluetooth-Geräten wählen, Code eingeben. Die App erhält ein Partner-Kennwort (am Laptop nur als Prüfwert gespeichert). Anfragen des Partners tragen `Authorization: Partner <Kennwort>` und werden nur angenommen, wenn sie über die Brücke kamen.
4. **Wer stößt an:** immer die App (Bluetooth-Client). Ein Partnerabgleich läuft im Takt der App und auf „Jetzt abgleichen“, und zwar **nach** dem Server-Versuch der App – egal, ob der Server erreichbar war.
5. **Übernehmen statt Weiterleiten:** Jede Seite schreibt die Änderungen des Partners **je Feld** in die eigene Datenbank (`daten`, `fv` je Feld, `von` = „Partner: <Gerätename>“). Diese Schreibvorgänge erzeugen **keinen** `hub_aus`- und keinen `partner_aus`-Eintrag (kein Echo, keine doppelte Server-Lieferung).
6. **Ablauf einer Sitzung** (App):
   1. Server-Versuch wie bisher (`sync()`); Ergebnis merken: `server_ok`.
   2. **App → Laptop:** `partner_aus` der App senden; der Laptop arbeitet ein und quittiert je Eintrag (`uid`); die App löscht die quittierten.
   3. **Laptop → App:** `partner_aus` des Laptops holen, einarbeiten, quittieren; der Laptop löscht die quittierten.
   4. **Weitergabe:** `server_ok` → offene `hub_aus`-Einträge des Laptops wandern zur App, die sofort `senden()` aufruft. Sonst → offene `hub_aus`-Einträge der App wandern zum Laptop („Der Laptop übernimmt“).
   5. **Dateien** (Abschnitt 9).
7. **Gleichzeitige Änderung desselben Felds** (beide Seiten haben es seit dem letzten Abgleich geändert, Werte verschieden): Es gilt die **spätere Bearbeitung** (Zeitpunkt der Änderung im Tagebuch). Der unterlegene Wert wird auf dem einarbeitenden Gerät unter Einstellungen › Konflikte abgelegt (`von` = „Partner: <Name> (gleichzeitig geändert)“). Gewinnt der Partner, wird das Feld aus dem eigenen `partner_aus` gestrichen, damit der alte Wert nicht zurückläuft.
8. **Löschen:** Löschen gewinnt, außer der Datensatz hat auf dem einarbeitenden Gerät eine noch nicht ausgetauschte Änderung, die später ist – dann bleibt er, der Löschwunsch wird als Konflikt abgelegt. Fehlende Datensätze beim Partner löschen nie etwas (nur das ausdrückliche `weg`).
9. **Dateien:** Neue und geänderte Dateien (Fotos, Dokumente, Pläne) gehen in beide Richtungen, je Datei bis **2 MB** (`PARTNER_DATEI_MAX`); größere warten auf den Server. Die Pflicht, eine Datei auf den Server zu laden, wandert in dieselbe Richtung wie die Weitergabe (6.4); das abgebende Gerät setzt `hub_datei.fp = 'partner'` und löscht solche Dateien nie, weil sie dem Server noch fehlen.
10. **Weitergabe ohne Doppel:** Jeder `hub_aus`-Eintrag bekommt eine `uid` und behält beim Wandern seine Server-`basis`. Der Empfänger merkt sich empfangene `uid`s 30 Tage (`partner_empfangen`) und übernimmt keinen zweimal; der Abgeber löscht erst nach Quittung. Felder eines gewanderten Eintrags, deren Wert nicht mehr dem Stand des Empfängers entspricht, entfallen (der Empfänger hat dort eine neuere Entscheidung, die mit seinen eigenen Einträgen zum Server geht).
11. **Laptop verschlossen** (niemand angemeldet bzw. Sperrfrist): Der Laptop antwortet 423 „Am Laptop ist niemand angemeldet“; die App zeigt das im Status, nichts geht verloren.
12. **Rechte:** Partner-Änderungen stammen vom selben Konto und wurden auf dem Ursprungsgerät schon nach denselben Regeln angenommen; der Empfänger prüft sie nicht erneut. Endgültig entscheidet weiterhin der Server beim Weitergeben.
13. **Was nicht ausgetauscht wird:** Änderungen, die ein Gerät vom Server geholt hat (Kollegen), und alles vor dem Verbinden. Beides kommt über den Server. Nach dem Verbinden empfiehlt die Oberfläche einmal „Jetzt abgleichen“ mit Server.

## Oberfläche

- **Laptop**, Einstellungen › Abgleich & Darstellung, neuer Abschnitt „App per Bluetooth“: Schalter „Bluetooth für die App“ (startet/stoppt die Brücke, zeigt Kanal und Fehler), Knopf „App verbinden …“ (Code groß, Restzeit), verbundene App mit „zuletzt abgeglichen“ und „Trennen“. Ein Satz + „Hilfe“.
- **App**, gleicher Ort, Abschnitt „Laptop per Bluetooth“: Laptop wählen (Liste der gekoppelten Bluetooth-Geräte wie bei der Server-Auswahl), Code eingeben, danach Status (zuletzt, offen, Fehler), „Jetzt abgleichen“, „Trennen“. Ein Satz + „Hilfe“.
- Hilfe-Artikel `bedienung-laptop-app` in „Bedienung des Servicebuchs“ (Unterkategorie Abgleich), verlinkt aus „Anleitungen – Überblick“.

## Konflikt-Hinweis an Feldern (programmweit, Wunsch Timon 21.12.2026)

Wortlaut: „Felder mit Konflikten bekommen einen kleinen Hinweis; beim Drüberfahren mit der Maus steht eine Beschreibung, ein Klick öffnet ein Popup mit dem Konflikt.“ Gilt für **alle** Konflikte (Server, zweiter Abschluss, Partner), nicht nur für den Partnerabgleich, und lässt sich unabhängig davon zuerst umsetzen.

- **Marke:** kleines „⚠“ in Warnfarbe hinter der Feldbeschriftung, sobald für diesen Datensatz und dieses Feld ein offener Konflikt besteht. Zusätzlich am Kopf der Seite eines Datensatzes (Kunde, Objekt, Anlage, Auftrag, Prüfung, Einsatz …) „⚠ n gleichzeitige Änderungen“, weil nicht jedes Feld in einem Formular steht (Matrix, Checkliste).
- **Drüberfahren (Maus):** `title` mit einer Zeile: „Gleichzeitig geändert am <Datum> (<von>): verworfen „<Wert>“ – Klick für Einzelheiten“.
- **Klick bzw. Tippen** (Handy hat kein Drüberfahren): Popup mit Feld, Zeit, Herkunft, verworfenem und behaltenem Wert und den Knöpfen „Verworfenen übernehmen“, „Erledigt“ (dieselben Wege wie unter Einstellungen › Gleichzeitige Änderungen) und „Alle Konflikte“.
- **Wer sieht die Marke:** jeder, der den Datensatz sehen darf (bisher sieht die Liste nur ab Projektleiter). Übernehmen und Erledigen bleiben wie bisher ab Projektleiter; darunter zeigt das Popup nur die Werte.
- **Wo sie herkommt:** im Browser vom Server, auf einem Gerät (App, Laptop) aus dessen eigener Datenbank – also die Konflikte, die dort entstanden sind (Partnerabgleich, Ablehnungen beim Weitergeben).
- **Umsetzung an einer Stelle:** `felder()` in `web/js/kern.js` setzt die Marke selbst, wenn die Werte eine `id` tragen; andere Formulare nutzen dieselbe Hilfe `konfliktMarke(id, feld)`.

## Nicht Teil dieses Entwurfs

- WLAN-Direktverbindung ohne Server, mehr als zwei Geräte, Laptop ↔ Laptop.
- Weiterreichen von Server-Änderungen (Kollegen) über den Partner.
