# Vorgaben des Auftraggebers für das ganze Programm

Diese Vorgaben gelten für jede Änderung am BMA Servicebuch (Hauptprogramm und App), egal wer sie umsetzt. Sie stammen vom Auftraggeber (Timon). Neue allgemeine Vorgaben hier ergänzen, mit Datum. Fachliche Einzelentscheidungen stehen in den Entwürfen unter `docs/superpowers/specs/`.

## Betrieb und Daten
- Die App ist vollständig offline nutzbar. Der Abgleich mit dem Server läuft über die Kopplung (Netzwerk, Bluetooth nur für Stammdaten). Die lokale Datenbank lässt sich bereinigen.
- **Abgleich App ↔ Laptop** (21.12.2026): App und Laptop desselben Kontos gleichen per Bluetooth auch ohne Server ab; beide übernehmen die Änderungen des anderen, in beide Richtungen; wer den Server erreicht, gibt weiter (ohne Doppel). Dateien bis 2 MB. Bei gleichzeitiger Änderung gilt die spätere, der verworfene Wert bleibt als Konflikt (⚠).
- Daten liegen nach Möglichkeit verschlüsselt auf dem Server.
- **Kennwörter fremder Dienste nur verschlüsselt** (30.12.2026): Zugangsdaten, die das Programm für andere Dienste aufbewahrt (z. B. das Kennwort des Mail-Kontos), legt der Server verschlüsselt ab; der Schlüssel liegt getrennt von der Datenbank und ihren Sicherungen.
- **Datenordner nur für das eigene Konto** (30.12.2026): Unter Linux und macOS gehören Datenordner, Sicherungen und Einstellungsdatei bei jeder Installationsart nur dem Konto, unter dem das Programm läuft.
- **Grenzen für Importdateien** (30.12.2026): Der Server liest Importdateien nur bis 100 MB, XML höchstens 100 Ebenen tief und mit 2 000 000 Elementen; was darüber liegt, weist er mit klarer Meldung ab.
- **Anlagen bis 16 000 Melder** (30.12.2026): Das Programm soll auch Brandmeldeanlagen mit bis zu 16 000 Meldern tragen. Grenzen, Importe und Listen daran bemessen und mit dieser Größe prüfen.
- **Fremde Bausteine nur mit Prüfsumme** (30.12.2026): GitHub-Aktionen und Docker-Grundabbilder stehen mit ihrer Prüfsumme in den Bauabläufen, nicht nur mit einer Versionsmarke. Neue Stände kommen als Vorschlag und werden von einem Menschen bestätigt.
- **Sicherung auch auf einem zweiten Laufwerk** (30.12.2026): Die nächtliche Sicherung des Servers legt Datenbank, Dateien und Zertifikat zusätzlich an einem zweiten Ablageort ab, sobald einer eingetragen ist. Klappt das nicht, sieht es der Administrator in „Mein Bereich“.
- **Mail-Versand** (30.12.2026): Jeder Benutzer sendet über seinen eigenen Ausgangsserver, außer der Administrator stellt ein allgemeines Postfach ein. Dann gehen alle Mails darüber hinaus, und jeder Benutzer bekommt die von ihm versendeten Mails als Blindkopie an seine eigene Adresse.
- **https ist Pflicht** (28.12.2026): Verbindungen zum Server aus dem Netz (App, Laptop, Browser) laufen nur über https, notfalls mit eigenem Zertifikat. Unverschlüsselt spricht den Server nur der Server-PC selbst an (localhost).
- **Sitzungen enden am Server, gesperrt wird nichts** (30.12.2026): Die Vorgabe „Automatisch abmelden“ (je Rolle oder Konto) setzt auch der Server durch – eine Anmeldung ohne Kontakt endet nach dieser Zeit. Dabei wird nichts gesperrt: Konto und Daten bleiben, neu anmelden genügt, gekoppelte Geräte gleichen weiter ab.
- Kunden, Objekte und Anlagen werden getrennt angelegt und einander zugewiesen. Ein Objekt kann mehrere Anlagen und mehrere Kunden (mit Rollen) haben, ein Kunde mehrere Objekte. Aufträge können einen eigenen Kunden haben.
- Folgeschritte eines Auftrags werden in den bestehenden Auftrag eingebaut, nicht als neuer Auftrag angelegt.
- Wartungen werden für gewöhnlich ohne Auftrag nach Vertrag bearbeitet (im Hintergrund der interne Auftrag). Die Zuordnung einer Wartung zu einem Auftrag bleibt möglich, ist aber die Ausnahme und kein Pflichtschritt beim Start (18.12.2026).
- Nachweise (Unterschrift des Kunden, Stunden- und Arbeitsnachweis) gibt es in beiden Formen: auf Papier und wahlweise im Programm. Kein Abschluss darf die Unterschrift im Programm erzwingen (18.12.2026).
- Aufträge und ihre Phasen legt das Büro an; der Techniker arbeitet sie ab (18.12.2026).
- Mängel, Notizen und Fotos gehören zum Auftrag und sind dort über alle Schritte hinweg sichtbar. Nicht jeder Schritt muss alle drei anbieten (18.12.2026).
- Eine Wartung darf auch mit offenen Prüfpunkten abgeschlossen werden – nach einem Hinweis auf die normativen Prüfpflichten. Das Programm sperrt den Abschluss deshalb nicht (18.12.2026).
- Quellen bei Prüfpunkten nur aus Normen oder offiziellen Dokumenten (DIN, VDE, VdS), nicht aus Webseiten.
- **Austauschfristen der Melder** (30.12.2026): Akkus 4 Jahre ab Einbau; Melder mit optischer Funktion (ORM, O/T) 8 Jahre, ohne Verschmutzungskompensation 5 Jahre; Ansaugrauchmelder nach Herstellerangabe (Auslieferung 8 Jahre). Für linienförmige Rauchmelder (Lichtstrahlmelder) gelten diese Fristen nicht. Protokolle werden 10 Jahre aufbewahrt.
- Hersteller: Hekatron, Securiton und Schrack laufen unter Hekatron. Bei Netzteilen gilt die Vertriebsfirma als Hersteller.
- Importierte Daten überschreiben nichts, was der Benutzer von Hand angelegt hat. Bei Abweichungen zeigt das Programm eine Gegenüberstellung zur Auswahl (15.12.2026, Beispiel Steuergruppen).
- **Import von Steuerungen geführt** (30.12.2026): Vorher angelegte Steuerungen darf ein Import nicht überschreiben. Felder ohne Daten in der Datei bleiben, wie sie sind. Umsetzung für alle Importe: leere Felder füllen, bei Abweichung je Feld wählen, eigene Angabe vorgewählt (`web/js/steuerimport.js`, `web/js/importabgleich.js`).

- **Neues aus dem Import gehört in die Inbetriebnahme, Bestand nicht** (30.12.2026): Was es vor Beginn des Auftrags schon gab, bleibt draußen, außer es wird von Hand ausgewählt. Gilt für Melder, Geräte, Netzteile, Steuerungen und alle übrigen Listen. Neue Melder heißen „neu“, nicht „getauscht“. Umsetzung: `web/js/neuerkennung.js`, `web/js/ibnumfang.js`.
- **Importe gleichen alles ab** (20.12.2026): Bei jedem späteren Import werden alle Bereiche (Melder, Ringe, Steuergruppen, Zentralen, Baugruppen, Geräte, Netzteile, Akkus) mit dem Bestand abgeglichen; nichts wird doppelt angelegt, was schon vorhanden ist.
- **Import an der Anlage ohne Vorgang** (20.12.2026): Ein Import an der Anlage führt nur bei größeren Änderungen zu einer Anlagenänderung; kleinere Ergänzungen gehen direkt (Abgrenzung im Entwurf `docs/superpowers/specs/2026-12-20-import-zentrale-design.md`).
- **Mehrere Zentralen** (20.12.2026): Eine Anlage kann aus mehreren Zentralen bestehen; sie stehen in den Geräten, eine davon ist die Hauptzentrale.
- **Abgleich zeitnah, aber gesammelt** (21.12.2026): Änderungen gehen in App und Laptop (im Browser nur über mobile Daten) kurz gesammelt an den Server (rund 5 s nach der letzten Eingabe, spätestens 30 s), am PC im Browser sofort; nie stunden- oder mengenweise zurückgehalten – sonst gingen bei Verlust des Handys Ergebnisse verloren und Kollegen sähen den Stand zu spät. Fotos und Dateien über mobile Daten standardmäßig nur im WLAN, spätestens nach einem Tag trotzdem (einstellbar je Gerät). Umsetzung: `web/js/abgleichtakt.js`, `lib/abgleichtakt.py`.
- **Rechte je Rolle einstellbar** (20.12.2026): Was eine Rolle darf (z. B. Inbetriebnahme starten, Kunden-, Objekt- und Anlagendaten ändern), ist nicht fest verdrahtet, sondern in der Rechteverwaltung einstellbar – als Vorgabe der Rolle und je Konto abweichend. Rollen: Benutzer, Monteur, Techniker, Projektleiter, Administrator. Seit 21.12.2026 gehört dazu auch das **automatische Abmelden** nach einer Zeit ohne Eingabe (je Rolle und je Konto, Obergrenze für die Wahl am Gerät).
- **Installation** (22.12.2026): Es gibt Installationen für Windows (MSI) und Linux (Flatpak für Laptops), so weit wie möglich abgeschottet. Neue Funktionen kommen ohne zusätzliche Rechte der Sandbox aus: Dateien nur über die Dialoge des Systems, Daten nur im eigenen Datenordner, nie im Programmordner.
- **Eigenes Programmfenster** (25.12.2026): Das installierte Servicebuch am Laptop (MSI, Flatpak) läuft in einem eigenen Fenster, nicht im Browser. Fenster schließen beendet es. Das Flatpak darf dafür an den Bildschirm, sonst an nichts Neues. Der Server bleibt ein Dienst ohne Fenster; Büro-PCs nutzen den Browser. Umsetzung: `installation/fenster.py`.
- **Updates über GitHub, sicher trotz öffentlichem Repository** (28.12.2026): Für jede Installationsart gibt es einen Update-Hinweis und, wo möglich, ein automatisches Update. Geräte nehmen nur Versionen an, die der Auftraggeber auf GitHub freigegeben hat und die gültig unterschrieben sind. Private Schlüssel liegen nie im Repository, in Protokollen oder im Chat.

## Oberfläche
- Beim Wählen eines Reiters springt die Reiterliste nicht an den Anfang. Beim Öffnen eines Reiters oder Popups springt der Cursor nicht sofort ins Textfeld.
- Reiterleisten: was nicht passt, steht im Dropdown „Mehr“ – überall gleich. Ist genug Platz (z. B. im Browser am PC), stehen alle Reiter in der Zeile und nichts wird hinter „Mehr“ versteckt (20.12.2026). Ausnahme seit 20.12.2026: die Auftragsseite hat statt Reiterleiste die Leiste links (siehe unten).
- Listen am Handy als Karten mit festem Raster (Ausnahmen: Kalender, einzelne Tabellen).
- Feste Raster: erscheinen neue Schaltflächen, verschieben sich andere Schaltflächen nicht und rutschen nicht in eine andere Zeile.
- Wiederkehrende Zeilen mit Schaltflächen stehen in einem festen Raster: gleiche Schaltflächen genau untereinander in einer Spalte, nicht hinter Text variabler Länge (20.12.2026, Beispiel Kundenimport „Zusammenführen“; gilt ebenso für Vorschläge nach jedem Import, z. B. „Übernehmen“ im Reiter Steuergruppen). Umsetzung: Liste `ul.knopfspalte` (Text links, Knöpfe rechts) bzw. Raster `.ki-raster`.
- Wo Kunde, Objekt, Anlage oder anderes zugeordnet wird, lässt es sich direkt neu anlegen.
- Auswahllisten sind durchsuchbar und hängen voneinander ab (z. B. Hersteller → passende Typen).
- **Suche in langen Listen** (22.12.2026): Suchfelder über Kunden, Anlagen und Vorgänge suchen ab 2 Zeichen, nicht bei jedem einzelnen Zeichen; die Eingabe darf auch bei großen Kundenlisten nicht stocken. Lange Listen zeigen zuerst 100 Zeilen mit Knopf für weitere (Bausteine in `web/js/suche.js`).
- **Angefangene Eingaben bleiben stehen** (29.12.2026): Wer neben ein Feld tippt, verliert keinen Text; ein Neuzeichnen im Hintergrund stellt ungespeicherte Eingaben wieder her.
- **Zeilenumbrüche** (29.12.2026): Alle Notiz- und Bemerkungsfelder sind mehrzeilig (Enter = Umbruch); Anzeige, Protokoll und Dokument behalten die Umbrüche (`zeilenFeld()`/`textlang` bzw. `escz()`).
- Keine Komma- oder Semikolon-Listen in Eingabefeldern, sondern klar getrennte Felder.
- Schalter sehen aus wie Schaltflächen und sind aktiv in der Akzentfarbe hinterlegt.
- Editoren (Plan, Blockschaltbild, Dokumente) öffnen im Rahmen ihrer Herkunft, mit „← Zurück“ an die Stelle, von der sie geöffnet wurden.
- Dokument-Editor: Bausteine in voller Breite, Vorschau darunter einklappbar; Tabellenspalten nach Inhalt breit, damit Texte lesbar bleiben (20.12.2026).
- Startseite ist „Mein Bereich“ – auch die Android-App beginnt bei jedem Start dort (30.12.2026).
- **Arbeitselemente bleiben in jedem Design gleich** (22.12.2026): Symbole, ihre Anzeige in der Melder-Matrix und alles, was für den Ablauf und die Arbeit mit dem Programm wichtig ist (Prüfpunkte, Anlagentechnik, Wartungsfelder), werden durch ein neues Design, einen anderen Aufbau oder ein Farbdesign nicht verändert. Angepasst werden darf nur das Drumherum (Rahmen, Menü, Listen, Karten).
- **Das bisherige Design bleibt** (22.12.2026): Neue Darstellungen und Ansichten kommen zusätzlich und sind wählbar; die Voreinstellung ist das bisherige Aussehen („Klassisch“, Ansicht „Liste“).
- **Nie drei Spalten** (22.12.2026): Steht links eine Liste und rechts die gewählte Seite, liegt die Navigation dieser Seite als Zeile über der Seite – nicht als weitere Spalte zwischen Liste und Inhalt.
- **Effekte nur ganz leicht und nur wo sinnvoll** (22.12.2026): kurzes Einblenden beim Wechsel, sanfte Reaktion auf die Maus. Nie auf Arbeitselementen, nie beim Neuzeichnen, nichts verschiebt sich; „Bewegung reduzieren“ schaltet sie ab. Umsetzung: `effekt()` in `web/js/nebeneinander.js`, Abschnitt „Leichte Effekte“ in `web/app.css`.
- **Leiste „Abschnitte ›“ und ☰ bleiben am Handy** (22.12.2026): Die Leiste im Auftrag, über die das Seitenmenü aufklappt, bleibt in jedem Aufbau an ihrer Stelle; neue Menüs (Hauptmenü unten) kommen nur dazu. Was in einer kompakten Liste keinen Knopf mehr hat, muss auf der Seite des Eintrags erreichbar sein.
- **Schaltflächen nur leicht abgerundet** (22.12.2026): gleiche Rundung wie im bisherigen Design (7 px), keine Pillenform – auch nicht im Aufbau „Wie die App“. Ganz rund nur, wer unter Darstellung die Form „Rund“ wählt.
- **Schaltflächen im Text** (30.12.2026): Steht eine Schaltfläche in einem Satz, ist sie nie höher als die Textzeile; alle Zeilen bleiben gleich weit auseinander. Baustein `.b.imtext`, höchstens eine je Satz und nur für Nebenaktionen. Die Hauptaktion oder mehrere Aktionen stehen in einer eigenen Zeile unter dem Text (`.knopfreihe.links`), bei Listen rechts in einer Spalte (`ul.knopfspalte`). Am Handy bleibt die Tippfläche 44 px hoch, unsichtbar um die Schaltfläche herum. Prüfung: `zeilen()` in `tests/layout_pruefer.py`.
- **Designs nicht auf Brandmeldeanlagen zuschneiden** (22.12.2026): keine Optik von Zentralen, Tableaus oder Laufkarten; wichtig sind Bedienbarkeit und Zugänglichkeit.
- In Vorgängen und Prüfungen gibt es eine kleine Übersicht über die wichtigen Kundendaten. Sie muss nicht in jedem Reiter und auf jeder Seite zu sehen sein, ist aber leicht erreichbar (18.12.2026).
- Einstellungen und Auswahllisten als Liste links und Bearbeitung rechts (Anlagen: Hersteller und Typen; Akkus; Vorgaben).

### 16.12.2026
- Bestätigungsdialoge: Die Bestätigung hat den Fokus, Enter löst sie aus – nur bei Dialogen, die nichts löschen. Bei Löschen und Verwerfen liegt der Fokus auf „Abbrechen“; Enter löst dort nichts aus, Strg+Enter bestätigt.
- Kein Springen nach Klick, Neuzeichnen oder Auf-/Zuklappen (Rollposition, offene Abschnitte und Fokus bleiben). Seit dem 30.12.2026 auch beim Abgleich: Solange der Benutzer wischt oder die Seite ausrollt, wird nicht neu gezeichnet (`UI.neuZeichnenBald`).
- Zeilen zum Bearbeiten öffnen per Klick auf die ganze Zeile (nicht auf Haken, Knöpfen oder Feldern der Zeile). Seit dem 19.12.2026 gilt das nur für Einträge ohne eigene Seite – siehe unten „Klick auf einen Block“.
- Daten an der Anlage sind gesperrt. Geändert wird nur über einen Vorgang (Inbetriebnahme, Einsatz/Instandsetzung, Auftrag, Wartung, Anlagenänderung). Ansehen geht immer.
- Unterschrift am Handy im Querformat.

### 19.12.2026
- Hinweise kurz halten. Statt jeden Melder einzeln zu nennen, steht eine pauschale Angabe (Anzahl, Gruppen) – im Hinweis für den Benutzer und im Bericht.
- Checkliste „Abnahme & Aufschaltung“: Kein Punkt ist vorbelegt, alle stehen anfangs auf „offen“. Sie steht **nicht in der Inbetriebnahme**, sondern erscheint im Auftrag, sobald eine Aufschaltung zur Feuerwehr als Vorgang angelegt ist (29.12.2026).
- Aufschaltung zur NSL: Welche Meldungen übertragen und geprüft werden, legt der Benutzer je Vorgang selbst fest (31.12.2026).
- Die Reihenfolge, in der Melder angehakt werden, steht als einfache Liste unter der Melder-Matrix (auch als Popup) – zum Einsehen und Abgleichen.
- Errichtung / Montage entfällt als Vorgang.
- Aus Zeiten vor Ort lassen sich Stunden erstellen.
- Der Stand eines Auftrags lässt sich direkt im Auftrag weiterschalten; im Auftrag lassen sich Schritte (Phasen, Vorgänge) hinzufügen.
- **Vorbelegen statt neu abfragen (gilt im ganzen Programm):** Gerätedaten und alles, was sich sehr unwahrscheinlich geändert hat, wird aus den vorliegenden Daten ausgefüllt – man prüft es, statt es jedes Mal neu einzugeben. Beispiel Inbetriebnahme an einer bestehenden Anlage: Hersteller und Zentralentyp im Startdialog, die „Angaben zur Anlage“ aus der Anlage und der letzten Inbetriebnahme. Angaben, die nur den aktuellen Auftrag beschreiben („Art der Arbeit“), werden nie übernommen.
- **Bei Aufträgen so viel wie möglich selbst ausfüllen** (19.12.2026, 22:20): Was bereits bekannt ist, steht schon im Feld – z. B. bei einer Erweiterung die Angaben zur Anlage (Anlagentyp, Hersteller, Zentrale …). Ändert sich etwas, wird es im Nachhinein angepasst. Ein Vorschlag überschreibt nie, was jemand selbst geschrieben hat. Übersicht aller Vorbelegungen und offene Vorschläge: `docs/befunde/2026-12-19-vorbelegung-teil-g.md`.
- **Eingabedialoge in der Reihenfolge der Abhängigkeiten** (20.12.2026, Beispiel „Auftrag anlegen“): Was andere Felder vorbelegt (Anlage, Auftragsart), steht zuerst; danach nummerierte Abschnitte. Wird die Quelle nachträglich gewählt oder geändert, ziehen die abhängigen Felder nach, solange niemand sie selbst geändert hat.
- **Dokumente lassen sich im Auftrag auch im Schritt „Dokumentation“ erstellen** (19.12.2026, 22:23) – mit denselben Möglichkeiten wie in der Inbetriebnahme und an der Anlage; sie gehören dann zum Auftrag.
- Stunden aus Zeiten vor Ort werden auf **halbe Stunden** gerundet vorgeschlagen (änderbar).
- Hinweis auf noch zu prüfende Melder: nur die Anzahl; ein pauschaler Satz reicht („Noch zu prüfende Melder vorhanden“).
- „Abnahme (Sachverständiger)“ und „Begleitung Sachverständigenprüfung“ sind dasselbe und heißen als ein Schritt **„Begleitung Sachverständigenabnahme“**.
- Abschnitte der Inbetriebnahme: Angaben · Anlagendaten erfassen · Prüfpunkte · Melder prüfen · Schallmessung · Mängel · Bericht; danach (grau unter dem Trennstrich der Leiste links) Pläne · Dokumentation · Notizen · Bemerkungen.
- **Klick auf einen Block öffnet den Eintrag selbst** (19.12.2026, 22:08): Wer auf einen Block tippt – eine Zeile oder Karte, z. B. einen Auftrag –, öffnet das, was der Block zeigt, nicht dessen Bearbeiten-Dialog. Bearbeitet wird über den Knopf „Bearbeiten“. Nur Einträge ohne eigene Seite (Netzteil, Ansprechpartner, Mangel …) öffnen beim Klick weiter ihren Dialog. Umsetzung: `web/js/bedienung.js` (`zeilenSeite`), `web/js/app.js` (`zeileOeffnen`).
- Einzelheiten und Einbau: `docs/befunde/2026-12-19-bedienbarkeit-teil-f.md`.
- **Keine großen Lücken durch Tabellen nebeneinander** (20.12.2026): Wo Zusammenfassungen unterschiedlich hoch werden, steht eine grobe, feste Vorschau (Kacheln im festen Raster); die genauen Angaben liegen in einem Popup. Beispiel: Zusammenfassung und Melderalter unter der Melder-Matrix (`web/js/meldermatrix.js`).
- **Listenpunkte deutlich voneinander trennen** (20.12.2026): Jeder Punkt einer Liste ist als eigener Punkt erkennbar – Trennlinie und etwas Abstand zwischen den Punkten; mehrzeiliger Text bleibt neben Kästchen und Marke eingerückt, Zusatzangaben (TAB, Norm, Eingabefeld) stehen sichtbar beim eigenen Punkt. Neue Listen bekommen das gleich mit (`ul.schlicht`, `.ck-punkt` in `web/app.css`).
- **Konflikte am Feld sichtbar** (21.12.2026): Felder mit offenem Konflikt (gleichzeitige Änderung) tragen ein kleines ⚠; Drüberfahren mit der Maus zeigt eine Beschreibung, ein Klick bzw. Tippen ein Popup mit beiden Werten. Die Seite des Eintrags zeigt oben die Anzahl. Neue Formulare über `felder()` bekommen das von selbst, andere nutzen `konfliktMarke(id, feld)` aus `web/js/kern.js`.
- **QR-Codes der Anlagen enthalten nur die Anlagenkennung** (20.12.2026): kein Link, keine Adresse. Das Programm sucht die Anlage intern über die Kennung (Scan im Servicebuch). Ältere Schilder mit Link bleiben lesbar. Umsetzung: `web/js/anlagenkennung.js`.

### Anleitungen (20.12.2026)
- Wo eine Aufgabe Erklärung braucht, steht im Programm nur ein kurzer Hinweis und der Link **„Hilfe“** (`anleitungLink(id)` aus `web/js/wiki.js`, öffnet als Fenster über der Arbeit). Die Anleitung selbst steht im Wiki.
- Im Wiki bekommt jede Anleitung eine **eigene Seite** in einer Unterkategorie von „Bedienung des Servicebuchs“; der Artikel „Anleitungen – Überblick“ (`bedienung-anleitungen`) verweist auf alle. Neue Seiten, Dialoge und Abläufe bekommen ihre Anleitung gleich mit.
- Der Link zur Anleitung heißt überall **„Hilfe“** (20.12.2026, vorher „? Anleitung“). Er steht immer **rechts neben der Überschrift** (in Fenstern neben dem Titel): `anleitungLink(id)` direkt hinter die Überschrift setzen (30.12.2026).
- **Keine großen Textblöcke in der Oberfläche** (20.12.2026): Längere Texte, die nur erklären (wie früher im Reiter „Import & Zentrale“), wandern in die Hilfe (Wiki-Artikel) – im Programm bleibt höchstens ein Satz plus „Hilfe“. Erklärungen, die niemand braucht, entfallen. Gilt programmweit, auch für neue Seiten und Dialoge.

### 20.12.2026
- **Navigationsleiste links im Auftrag:** Alle Vorgänge liegen in einem (internen) Auftrag. Die Reiter der Auftragsseite stehen deshalb links in einer Leiste: je Schritt (Phase) eine Überschrift mit Standzeichen, darunter seine Abschnitte; kein „Mehr“ – Nebenabschnitte stehen grau unter einem Trennstrich. Überschriften lassen sich einklappen; aufgeklappt ist die geöffnete, den Klappzustand merkt sich das Gerät je Auftrag. Am Handy ist die Leiste eine Schublade hinter „☰“, darüber steht „Schritt › Abschnitt“. Beim Öffnen der Schublade ist nur der Überpunkt aufgeklappt, in dem man ist (Schritt und Anlage), alle anderen sind zu (30.12.2026). Umsetzung: `web/js/auftragsnav.js`, `web/js/ablaufleiste.js`; Entwurf `docs/superpowers/specs/2026-12-20-vorgangsnavigation-design.md`.

### 21.12.2026 – Lesbarkeit und Bedienung auf PC und Handy
- **Beide Plattformen gleichwertig:** Alles ist am PC und am Handy gut lesbar und bedienbar – geprüft hoch und quer sowie mit 130 % Schrift; keine Seite läuft über den Rand.
- **Handy quer = Handy:** Querformat nutzt die einspaltige Handydarstellung. Neue Handyregeln in `web/app.css` immer mit `,(max-width:960px) and (max-height:480px)`, in JavaScript `istHandy()`/`istSchmal()` aus `web/js/breite.js`.
- **„Schritt“, nicht „Phase“:** In der Oberfläche heißen die Teile eines Auftrags einheitlich „Schritt“. Interne Kürzel (z. B. `instandsetzung`) stehen nie in der Oberfläche.
- **Tippflächen** auf Handy und Touch-Tablet mindestens 44 px hoch (Ausnahme: Felder der Melder-Matrix und des Plans). Die bei der Abschlussprüfung vom 30.12.2026 gemessenen kleineren Flächen (`docs/befunde/2026-12-30-abschlusspruefung-oberflaeche.md`, Listen A und B) bleiben nach Entscheidung des Auftraggebers unverändert.
- **Abschließen ans Ende, Löschen ins Menü:** Die abschließende Aktion steht hinter dem letzten Eingabeschritt; Löschen und Abbrechen liegen unter „⋯“, nie direkt neben „Abschließen“.
- **Kopf am Handy knapp:** Name, Stand, Hauptaktion; alles Weitere unter „⋯“, damit die Eingabe ohne Rollen beginnt. Am PC bleiben häufige Aktionen sichtbar.
- **Einstellungen: Gliederung vom Auftraggeber vorgegeben** (22.12.2026): *Mein Konto* (Anmeldung · E-Mail · Meine Geräte · Darstellung), *Abgleich* (Stand · Verbindung · Daten auf dem Gerät · Konflikte), *Dokumente* (Logo · Vorlagen), *Benutzer & Rechte* (Benutzer · Rechte), *Kataloge* (Anlagentypen · Hersteller & Typen · Symbole · Auswahllisten · Prüfregeln · Checklisten & TAB · Import), *Geräte* (Alle Geräte · Kopplung · Vorgaben), *Server & Sicherung* (Zustand · Sicherung · Papierkorb · Archiv · Aufbewahrung · Mail-Postfach · Serverprotokoll, seit 30.12.2026: je Seite ein Thema, keine überladenen Seiten); „Über das Programm“ steht abgesetzt am Ende. Neue Einstellungen kommen als Abschnitt in einen vorhandenen Reiter, nicht als neuer Reiter. **Abgleich und Geräte getrennt** (30.12.2026): „Abgleich“ zeigt jedem Benutzer nur sein eigenes Gerät und steht direkt unter „Mein Konto“; die Verwaltung aller Geräte steht unter „Geräte“.
- **Benutzer und Techniker gehören zusammen** (22.12.2026): je Person eine Zeile mit Konto, Verknüpfung als Techniker und Geräten.
- **Darstellung** (Farbmodus, Design, Form) gilt wahlweise für das Konto auf allen Geräten oder nur für dieses Gerät (22.12.2026).
- **Schrift nie unter 12 px** (`.8rem`); ausgenommen Zeichnungen, Pläne und Ausdrucke.
- **Ein Datum bricht nie um** (30.12.2026). Felder mit festem Platz (Wartungsfelder) sind nie schmaler als ihr Inhalt; die Breite folgt dem Inhalt, nicht einer festen Zahl, weil Geräte verschieden breite Schriften haben. Zahlen, die untereinander stehen und gleich viel Platz brauchen sollen, bekommen gleich breite Ziffern (`font-variant-numeric:tabular-nums`).
- **Karten so hoch wie ihr Inhalt:** nebeneinander stehende Datenblöcke in `<div class="spalten dicht">`, keine leeren Flächen.
- Jedes Eingabefeld und jeder Dialog hat einen Namen für Vorlesehilfen (`aria-label`/`aria-labelledby`), wenn keine Beschriftung daneben steht.

### 22.12.2026 – Blockschaltbild
- **Vorausgewählt oder automatisch angelegt wird nur, was an der Anlage erfasst ist** (FIBS, Feuerwehrperipherie, Zentralen, Zuleitung, Bedienteile …). Alles andere wird angeboten, aber nicht vorbelegt.
- **Der Anlagentyp bestimmt die Zentrale:** Brandmelderzentrale nur bei Brandmeldeanlagen, Einbruchmelderzentrale nur bei Einbruchmeldeanlagen usw. Andere Zentralen sind immer möglich, aber freiwillig – als kleiner Block oder als große Zentrale links.
- **Möglichst alles im Editor änderbar**, auch das Schriftfeld (Kundendaten unten rechts). Änderungen dort gelten nur für das Dokument. Umsetzung: `web/js/zentralenart.js`, `web/js/bsbeditor.js`.

### 23.12.2026 – Vorgänge starten
- **Startknöpfe einheitlich:** an der Anlage höchstens zwei Schaltflächen – links die eine Hauptaktion (was als Nächstes dran ist), rechts das Menü „＋ Vorgang“ mit fester Reihenfolge. Keine weiteren Startknöpfe in den Reitern.
- **Alltägliches startet der Techniker selbst, Geplantes nur mit Zuweisung;** Monteure führen Wartungen durch. Alles über die Rechteverwaltung einstellbar, je Rolle und je Konto. Ein neuer Vorgang bekommt dort einen Eintrag (`VORGAENGE` in `web/js/rollenrechte.js` und `server.py`).

### 25.12.2026 – Seiten Kunde, Objekt und Anlage
- **Der obere Teil folgt einem Raster**, damit keine großen Lücken entstehen: ein Block mit den wichtigsten Angaben, daneben kleine Kacheln mit Zahl und Aufschlüsselung der hinterlegten und verknüpften Einträge. Jede Zeile ist gefüllt.
- **Liste links, Einzelheiten rechts:** Bei Ansprechpartnern, Objekten und Beteiligten steht links eine kleine Liste, rechts stehen alle Angaben zum gewählten Eintrag. Am Handy und in „Nebeneinander“ klappen sie unter dem Eintrag auf (nie drei Spalten). Adressen und Ansprechpartner zeigen, wozu sie gehören.
- **Die Übersicht der Anlage ist aufgebaut wie die Kundenseite;** die Bereiche der Anlage stehen am PC als Reiterzeile oben. Umsetzung: `web/js/stammbausteine.js`, Entwurf `docs/superpowers/specs/2026-12-25-stammseiten-raster-design.md`.

### 27.12.2026 – Termine
- **Quartal nur bei Prüfungen:** Jahr und Quartal gibt es nur bei Terminen für Wartung und Inspektion. Alle anderen Termine haben nur ein Datum. Umsetzung: `terminMitQuartal()` in `web/js/fach.js`.

### 27.12.2026 – Plausibilität
- **Felder und Schritte nur dort, wo sie Sinn ergeben;** was voneinander abhängt, folgt der Auswahl (Anlagentyp → Hersteller, Vertrag → Intervall, Meldertyp → Art der Gruppe).
- **Unmöglich → Fehler, ungewöhnlich → Rückfrage:** Ein zweiter Klick auf denselben Knopf bestätigt (`bestaetigen()` in `web/js/kern.js`). Regeln stehen in `web/js/angaben.js`, nicht im Dialog. Unveränderte ältere Werte sperren das Speichern nicht.
- **Abschlüsse sperrt die Plausibilität nie;** Widersprüche stehen als Hinweis in der Rückfrage.
- **Was zusammengehört, endet zusammen:** Mit einem Schritt oder Auftrag sind seine vergangenen Termine erledigt, künftige werden genannt.

### 29.12.2026 – Mehrere Techniker, Hauptzuständiger
- **Aufträge haben mehrere Techniker,** bei mehreren Anlagen auch je Anlage. Namen nie als einzelnen Text lesen, sondern über `web/js/zuweisung.js` (`alle`, `fuerAnlage`).
- **Verbuchen (Nachweis) nur durch den Hauptzuständigen, Projektleiter und Administrator,** sobald es für die Anlage oder den Auftrag einen Hauptzuständigen gibt (Projektleiter und Administrator: Timon 31.12.2026); eigene Stunden notiert jeder. Gilt für Stunden, Material und jede künftige Art von Buchung, in der Oberfläche und am Server.
- **Bei mehreren Anlagen je Anlage ausweisbar:** Was im Auftrag erfasst wird, nennt seine Anlage oder „ganzer Auftrag“.

### 28.12.2026 – Termine und Arbeitszeit
- **Eine Terminart-Liste für alle Termine,** einstellbar; jeder Dialog bietet daraus nur an, was zum Termin passt. Umsetzung: `terminArten()` in `web/js/fach.js`, Regeln in `web/js/terminarten.js`. Keine eigenen Listen in Dialogen.
- **Ein Ereignis = ein Termin,** auch über mehrere Tage (`datum` bis `bisDatum`).
- **Rückfragen:** ab 10 h Arbeitszeit am Tag und beim Anlegen eines schon abgeschlossenen Auftrags.

### 29.12.2026 – Mein Bereich
- **Nur der Auftrag, nicht jeder Vorgang:** „Mein Bereich“ zeigt je Auftrag einen Eintrag; Vorgänge und Aufgaben stehen darin, nicht als eigene Einträge. Umsetzung: `web/js/meinliste.js`.

### 30.12.2026 – Termine und Pflichtfelder
- **Drei Stufen im ganzen Programm** (Timon 30.12.2026): `*` = muss ausgefüllt werden; **ohne Zusatz** = sollte ausgefüllt werden, Speichern geht auch ohne (z. B. Akkudaten, Hersteller, Seriennummer, Techniker); „optional“ = wirklich nebensächlich (z. B. Bemerkung, Kürzel, Foto). Nur das Nebensächliche trägt „optional“, dann an jedem einzelnen Feld. „leer: …“ = leer hat eine Bedeutung, die dort steht (z. B. „leer: Kunde der Anlage“).
- **Jedes neue Feld bewusst einstufen,** im Zweifel „sollte“. Pflicht ist, was der weitere Ablauf braucht (Zuständigkeit, Nachweis, Protokoll, Laufzettel) und was immer einen Wert hat. Bei einer Lücke, die vorkommen darf, aber Folgen hat, fragt das Programm nach (z. B. Auftrag ohne Techniker).
- **Ältere Datensätze ohne eine neue Pflichtangabe bleiben speicherbar,** das Feld zeigt „fehlt noch“.
- Umsetzung: `felder()` mit `pflicht`, `altleer`, `optional: 'leer: …'` (`web/js/kern.js`); Nebensächliches steht nach Beschriftung in `NEBENSACHE` (`web/js/optional.js`) und wird in jedem Fenster von selbst gekennzeichnet, einzelne Felder über `optional: true`. Nie „(optional)“ in die Beschriftung schreiben.
- **Termine über mehrere Tage** folgen den Arbeitszeiten aus den Einstellungen und lassen sich je Tag anpassen. Jeder Termin kann eine Uhrzeit von–bis haben.
- **Folgetermine** beim selben Kunden müssen nicht direkt anschließen. Ein Termin kann mehrere Gründe haben, z. B. Inbetriebnahme und Wartung am selben Tag.
- **Termine aus Aufträgen stehen im Kalender jedes betroffenen Technikers,** auch nach einem Technikerwechsel. Techniker eines Termins nur über `F.terminTechniker()` lesen (Name oder Liste).
- **Termine und Aufträge sind nur verknüpft:** Ein Termin gehört zu einem Objekt, hat eine oder mehrere Anlagen und je Arbeit wahlweise einen Auftrag. Was nicht zum Auftrag gehört, steht nicht im Auftrag.
- **Ein Termin-Fenster an allen Stellen,** je nach Stelle vorausgefüllt (`web/js/terminfenster.js`). Keine eigenen Termin-Fenster in anderen Ansichten.
- Umsetzung: `web/js/arbeiten.js` (Arbeiten eines Termins; nur darüber lesen und ändern, nie `termin.art`/`termin.auftrag` direkt), `F.terminTeile()` (Arbeiten eines Auftrags, Schritts oder einer Anlage), `web/js/terminplan.js` (Tage), `web/js/terminzeit.js` (Zeit, Folgetermine).

### 27.12.2026 – Notdienst
- **Notdienste stehen überall nur mit Wochentag und Datum da** („Fr 15.01. bis Fr 22.01.2027“). Die Uhrzeit entfällt für gewöhnlich; sie steht nur in den Einzelheiten des Dienstes, in den Einstellungen und bei einer Übergabe, die von der üblichen abweicht. Umsetzung: `spanne()` in `web/js/notdienst.js`.
- **Abläufe mit mehreren Entscheidungen führen** (Beispiel Notdienst tauschen): eine Frage je Schritt, Leiste mit den Schritten, bisherige Auswahl sichtbar, am Ende eine Zusammenfassung. Umsetzung: `web/js/notdienstwechsel.js`.
- **Was sich nicht wählen lässt, fehlt nicht einfach** (Folge aus der Meldung vom 29.12.2026): Es steht gesperrt da, mit Grund und Weg.

### 29.12.2026 – Listen und Steuergruppen
- **Ein einfacher Klick zeigt, er bearbeitet nicht:** Ein Klick auf einen Eintrag der Übersicht klappt die Einzelheiten auf; „Bearbeiten“ ist ein eigener Knopf.
- **Das Wichtigste auf den ersten Blick:** Die Zeile zeigt, was man zum Arbeiten braucht (bei Steuergruppen Nummer, Art, Auslöser, Ausgang, letzte Prüfung). Die Einzelheiten wiederholen das nicht.
- **Beides gilt für alle Übersichten** (Netzteile, Geräte, Bereiche, weitere Listen), an der Anlage wie im Vorgang. Umsetzung: `web/js/eintragsliste.js`, `web/js/anlagelisten.js`.
- **Anlegen muss schnell und intuitiv gehen:** Neue Listen bieten „Mehrere anlegen“ (`web/js/mehrere.js`) und „Speichern und neu“; was sich wiederholt, wird übernommen, Nummern zählen hoch.
- **Übertragungen haben eine eigene Art je Meldung** (Brand, Störung, Abschaltung, Sabotage, Technik), nicht die Sammelart „ÜE-Meldung“. Was gesteuert wird (Art) und wie geschaltet wird (Ausgang) sind getrennte Felder. Umsetzung: `web/js/steuerarten.js`, `web/js/steuerliste.js`, `web/js/steuerdialog.js`.
- **Netzteil einer Zentrale:** Es braucht keinen eigenen Typ. Ein Netzteil lässt sich mit einer Zentrale verknüpfen, mit jeder Zentrale einer Anlage höchstens eines. Umsetzung: `web/js/netzzentrale.js`.
- **Zentralennetzteil:** erst das Kästchen „Zentralennetzteil“, danach die Auswahl der Zentrale (29.12.2026, abends).
- **Netzteil-Dialog:** drei Abschnitte (Netzteil, Akku, Überbrückung), seltene Angaben eingeklappt, Ergebnis fest über den Knöpfen. Umsetzung: `web/js/netzdialog.js`.

### 29.12.2026 – Notizen
- **Notizen und Bemerkungen sind in jedem Schritt eines Vorgangs erreichbar.** Notizen „Intern“ sehen alle Kollegen, die den Auftrag sehen, sie kommen nie ins Protokoll; Bemerkungen kommen wahlweise ins Protokoll. Umsetzung: `web/js/notizenui.js`; „Intern“ steht als `no_<id>` (Art `intern`) am Auftrag.

### 29.12.2026 – Darstellung der Aufträge
- **Notizen liegen beim Auftrag,** nicht in einem seiner Schritte: ein Punkt „Notizen“ in der Gruppe „Auftrag“ für alle Einträge. Der Knopf „Notizen“ im Kopf jedes Schritts bleibt.
- **Kein Material in den Kopfdaten der Übersicht;** es steht in der Kachel und im Abschnitt „Material“.
- **Ein Stand, ein Wort, eine Farbe:** geplant (grau), läuft (blau), pausiert (gelb), fertig (grün). Rot nur für Überfälliges, Dringendes und Mängel. Umsetzung: `STAND_NAMEN`, `STAND_FARBE` in `web/js/kette.js`, für einzelne Schritte `standMarke` in `web/js/schrittstand.js`; keine eigenen Listen.
- **Kopf eines Schritts am Handy** (30.12.2026): kein Titel des Auftrags; Nummer und Name des Schritts nennt die Leiste „Abschnitte“, darunter eine Zeile mit Stand, „Zeit“, „Notizen“ und „⋯“.
- **Je Seite eine rote Hauptaktion:** in der Übersicht „Weiterarbeiten“, im Abschluss „Fertig melden“ bzw. „Auftrag abschließen“. Die Zeiterfassung ist eine Nebenaktion.
### 29.12.2026 – Geräte der Anlage
- **Geräte erfassen wie im Geräteverzeichnis:** eine Tabelle, in jede Spalte lässt sich tippen, die anderen Spalten bieten dann nur Passendes an. Am Handy eine Auswahl über die ganze Höhe mit Name, Hersteller und Beschreibung. Umsetzung: `web/js/geraetetabelle.js`, `web/js/geraetewahl.js`.
- **„Geräte“ ist der erste Reiter** der Anlagentechnik und der Anlage im Vorgang: Dort wird die Anlage so zusammengestellt, wie sie vor Ort steht.
- **Prüfpunkte folgen den Geräten:** Was nicht in der Liste steht, ist in der Prüfung ausgeblendet, dort einzeln einblendbar und steht sonst im Protokoll als „Nicht vorhanden“. Umsetzung: `web/js/punktgeraete.js`.
### 29.12.2026 – Pläne und Lautsprecher
- **Pläne kommen gewöhnlich als JPEG oder PDF.** Beides muss gleich gut gehen; Kameraformate sind die Ausnahme.
- **Aus Plänen Gelesenes ist ein Entwurf:** Es wird erst mit „Übernehmen“ gespeichert, bleibt änderbar, und nicht sicher Gelesenes zeigt das Programm mit Bildausschnitt. Umsetzung: `web/js/planbild.js`, `web/js/planlesen.js`.
- **Lautsprecherverzeichnis wie Meldegruppenverzeichnis:** einlesen, ausgeben, daraus ein anpassbares Blockschaltbild. Umsetzung: `web/js/lautsprecher.js`, `web/js/lautsprecherui.js`.

### 29.12.2026 – Folgen und Rückfragen
- **Knapp, aber ohne Vorwissen verständlich:** Was eine Aktion bewirkt, steht als Liste statt in Sätzen. Das Stichwort sagt, was geschieht („Wird übertragen“), die Angabe nennt die Sache. Umsetzung: `web/js/folgen.js`, Rückfragen über `frage()` in `web/js/kern.js`.
- **Übersicht geht vor Fensterhöhe:** Ein Fenster darf etwas höher werden, wenn sich die Punkte dafür schneller überfliegen lassen. Jeder Punkt hat eine eigene Zeile, der Zusatz steht gedämpft darunter.
- **Reihenfolge nach der Zeit:** zuerst, was vorher zu erledigen ist, dann, was geschieht, zuletzt, was danach zu beachten ist.
### 30.12.2026 – Neue Versionen
- **Popup bei jedem Start:** Solange eine neue Version bereitsteht, zeigt das Programm sie bei jedem Start als Popup, zusätzlich zur Karte in „Mein Bereich“. Umsetzung: `updatePopup` in `web/js/updates.js`.
- **Änderungen nicht groß in „Mein Bereich“:** Die Karte bleibt klein, die Liste der Änderungen steht hinter „Was ist neu?“ in einem Popup. Umsetzung: `neuKnopf` und `A.upNeues` in `web/js/updates.js`.

## Abgleich im Hintergrund (30.12.2026)
- **Nur bei geöffneter App:** Die Android-App gleicht im Hintergrund oder bei gesperrtem Handy ab, nie, wenn sie geschlossen ist. „Achte dabei vor allem auf Sicherheit und Datenschutz.“
- **Der Schlüssel der Gerätedaten wird dafür nicht gespeichert** (Entscheidung vom 30.12.2026). Umsetzung: `lib/kopplung.py` (`hintergrund_lauf`), `web/js/hintergrund.js`.

### 30.12.2026 – Pläne und Dokumente ansehen
- **Jede Ansicht eines Plans, Dokuments oder Fotos lässt sich zoomen und bewegen,** in der App und am PC gleich: ein Finger bzw. die Maus bewegt, zwei Finger bzw. (Strg +) Mausrad zoomen, −, Wert, ＋, „Einpassen“ in dieser Reihenfolge. Umsetzung: `web/js/zoomflaeche.js`; Protokolle (`iframe.protokoll`) bekommen es von selbst (`web/js/dokzoom.js`), Dateien öffnen über `dateiZeigen` (`web/js/dateifenster.js`).
- **Nie ein kaputtes Bild:** Ist ein Plan oder Bild noch nicht auf dem Gerät, steht dort ein Hinweis mit dem Grund, bis es geladen ist; danach erscheint es von selbst. Umsetzung: `bildLaden` (`web/js/bildladen.js`), Texte in `web/js/ladehinweis.js`.

### 30.12.2026 – Löschen und Speicher
- **Im laufenden Auftrag lässt sich löschen, nach dem Abschluss nichts mehr.** Was zum Abschluss nötig ist, muss vorher neu erstellt werden. Umsetzung: `web/js/loeschregeln.js`, `lib/loeschen.py`.
- **Fremdes nur auf Antrag:** Es bestätigt der Projektleiter des Auftrags oder wer den Eintrag hochgeladen bzw. angelegt hat. Gilt für Anhänge, Dokumente und Aufgaben.
- **Gelöschtes liegt eine Zeit im Papierkorb,** bevor es ins Archiv kommt. Endgültig gelöscht wird erst nach der gesetzlichen Aufbewahrung und nur, wenn ein Administrator zustimmt; vorher lässt es sich exportieren (30.12.2026).
- **„Löschen“ und „vom Gerät entfernen“ sind zweierlei:** Löschen betrifft alle, Entfernen nur die Kopie auf dem Gerät. Die Wörter nie mischen. Umsetzung: `lib/geraetespeicher.py`, `web/js/speicherui.js`.

### 31.12.2026 – Lösch-Schaltflächen
- **Löschen ist nie groß oder aufdringlich und nimmt wenig Platz weg.** In Zeilen, Listen und Karten steht am Ende ein kleines graues Zeichen ohne Rand; Rot erscheint erst beim Zeigen oder mit der Tastatur. Am Handy ist die Tippfläche 44 px groß, ohne sichtbaren Kasten.
- **Papierkorb = Eintrag löschen, × = Zeile oder Zuordnung herausnehmen.** Jedes Zeichen nennt seine Aktion samt Eintrag (`aria-label`, `title`).
- **Im Fuß eines Fensters** steht „Löschen“ als roter Text links, getrennt von „Speichern“. Nur die Rückfrage selbst hat einen deutlichen Knopf.
- Umsetzung: `loeschKnopf()` und `wegKnopf()` in `web/js/loeschknopf.js`, Klasse `.b.loesch`; `tests/loeschknopf_test.mjs` meldet Abweichungen.

### 30.12.2026 – Unterbrechen und Abbrechen
- **Angebrochene Arbeit lässt sich fortführen:** Eingaben gehen durch Unterbrechen oder Abbrechen nicht verloren.
- **Abbrechen ist eindeutig:** Der Knopf nennt, was er abbricht („Inbetriebnahme abbrechen“); „Abbrechen“ allein schließt nur ein Fenster. Die Rückfrage bietet daneben den Weg ohne Folgen an. Umsetzung: `A.ibVerwerfen` in `web/js/ibn.js`.

### 30.12.2026 – Mehrere Anlagen im Auftrag
- **Die Anlage ist die obere Ebene, ihre Schritte stehen darunter,** in der Leiste und in der Übersicht. Arbeiten, Dokumentation und Abschluss gelten für den ganzen Auftrag und stehen getrennt davon. Listen ohne diese Gliederung nennen die Anlagennummer (`listenName()` in `web/js/phasen.js`). Umsetzung: `bloecke()` in `web/js/auftragsnav.js`.

### 30.12.2026 – Abschluss auf Anfrage
- **Ein Monteur schließt eine Inbetriebnahme als Anfrage an den Projektleiter ab.** Vorgabe je Rolle und Konto („selbst“ / „auf Anfrage“). Die Anfrage steht beim Projektleiter des Auftrags; vertreten darf ihn jeder Projektleiter. Umsetzung: `web/js/abschlussanfrage.js`, `abschlussanfrage_regeln` in `server.py`.

### 30.12.2026 – Ansichten eines Vorgangs
- **Ein Vorgang sieht auf jedem Weg gleich aus:** Leiste und Titel des Auftrags, darunter der Kopf des Schritts, auch über Plan, Blockschaltbild und Dokument und bei Vorgängen ohne Auftrag. Keine eigene Leiste, kein eigener Kopf daneben. Umsetzung: `rahmenFuer()` in `web/js/app.js`, `phaseZeichnen()` in `web/js/auftrag.js`; Test `tests/browser_ibn_ansichten.py`.
- **Die Abschnitte der Prüfpunkte und die Prüfschritte der Wartung** wählt man oben über dem Inhalt, nicht in der Leiste und nicht in einer eigenen Spalte (`abschnittWahl()` in `web/js/auftragsnav.js`). In der Leiste steht die Summe der offenen Punkte.
- **Reihenfolge der Abschnitte bei jeder Vorgangsart:** oben die Arbeit samt Mängeln, Bericht und Abschluss, unter dem Strich nur Pläne und Dokumente (`HAUPT` in `web/js/phasen.js`).

### 31.12.2026 – Anhänge
- **Alles Hochgeladene steht unter „Anhänge“,** im Auftrag und an der Anlage gleich aufgebaut (`web/js/anhangliste.js`). Neue Dateiarten gehören dort in eine Gruppe (`ARTEN` in `web/js/anhaenge.js`), nicht auf eine eigene Seite.
- **Unterlagen eines Auftrags gehen erst zur Anlage über, wenn er endgültig abgeschlossen ist.** „Vorher braucht sie keiner bei der Anlage sehen.“ Gilt auch für Pläne und erstellte Dokumente. Der Übergang wird berechnet (`ortVon` in `web/js/loeschregeln.js`, `ort_von` in `lib/loeschen.py`), nie durch Umhängen der Dateien.
- **Blockschaltbilder und Übersichtspläne sind getrennte Gruppen.**

## Arbeitsweise
- **Keine Verweise auf Vorgängerprogramme** (20.12.2026): Programm, Oberfläche, Wiki, Kommentare, Tests und ausgelieferte Dateien nennen weder das „BMA Prüfbuch“ noch den früheren „Service Assistant“ (Vorgänger dieses Programms). Gemeint ist nicht der Service Assistant von Hekatron (Herstellersoftware) und nicht das Prüf- bzw. Betriebsbuch einer Anlage (z. B. Sicherheitsbeleuchtung). Ältere Arbeitsunterlagen unter `docs/` bleiben als Verlauf.
- Änderungen in Branches mit Pull Request; zusammengeführt wird erst, wenn der Auftraggeber es will.
- Versionsnummer (20.12.2026): bei mehreren oder größeren neuen Funktionen die zweite Stelle erhöhen, bei kleineren Änderungen genügt die dritte Stelle.
- Neue Versionen als ZIP und APK im Ordner „Claude“ auf dem PC des Auftraggebers, ältere nach „Vergangene versionen“.
- Dateien, die der Auftraggeber noch ansehen soll, kommen in den Ordner „Zum Ansehen“. Herstellerunterlagen liegen im Ordner „Fachwissen“ (nicht im Repository).

### 30.12.2026 – Vorschlagslisten und Browser
- **Vorschläge unter Feldern sehen überall gleich aus:** nie die Liste des Browsers (`list=`/`<datalist>` direkt am Feld). Neue Felder nutzen `felder()` (Art `liste`), `listenAttr()` oder `combobox()` aus `web/js/kern.js`. Umsetzung: `web/js/feldliste.js`, `web/js/vorschlagsliste.js`; der Test `vorschlagsliste_test` meldet Verstöße.
- **Der Browser blendet nichts ein:** keine Kundenkarten, Adressen oder früheren Eingaben über den Feldern. Das gilt für neue Felder von selbst (`web/js/ausfuellen.js`); nur Anmeldung und Kennwörter dürfen ausgefüllt werden.
