# Entwurf: Ansicht „Nebeneinander“ und Darstellung „Wie die App“ (22.12.2026)

Auftrag des Auftraggebers vom 22.12.2026: „dann bau beides ein und achte auf die bisherigen vorgaben zum design“. Vorausgegangen sind Bildreihen (Vorschläge A bis I, danach B und C durch das ganze Programm, zuletzt die Reihe „Vorschlag“ mit Nachbesserung der Navigation). Abgestimmt ist:

## Was bleibt
- **Das heutige Design bleibt unverändert und ist die Voreinstellung.** Wer nichts umstellt, sieht keinen Unterschied.
- **Arbeitselemente sind tabu** (Vorgabe 22.12.2026): Symbole, Melder-Matrix mit Legende, Prüfpunkte, Anlagentechnik, Quartalsmarken und alles, was für den Ablauf der Arbeit wichtig ist, sehen in jeder Darstellung gleich aus. Nur das Drumherum (Rahmen, Menü, Listen, Karten) darf sich ändern.
- Handy und schmale Fenster bleiben einspaltig wie bisher.

## Teil 1: Schalter „Liste | Nebeneinander“
- Ab 1000 px Fensterbreite (seit Teil 4, vorher 1180 px) steht in **Übersicht** und **Vorgänge › Aufträge** ein Schalter „Liste | Nebeneinander“ (zwei Knöpfe, der aktive in der Akzentfarbe). Die Wahl merkt sich das Gerät.
- „Nebeneinander“: links die Liste (Suche, Filter, kompakte Einträge), rechts die gewählte Anlage bzw. der gewählte Auftrag. Adressen bleiben dieselben (`#/anlage/…`, `#/auftrag/…`), Lesezeichen und Zurück-Taste arbeiten wie bisher.
- **Nie drei Spalten** (Rückmeldung 22.12.2026: nicht Liste, dann nochmal Navigation, dann das eigentliche Fenster). Neben der Liste liegt die Navigation der Seite als **Reiterzeile über der Seite**: an der Anlage die neun Bereiche, im Auftrag oben die Schritte mit Standzeichen und „＋ Schritt anlegen“, darunter die Abschnitte des geöffneten Schritts. Nichts wird hinter „Mehr“ versteckt; reicht die Breite nicht, bricht die Zeile um.
- „Seite allein öffnen“ blendet die Liste aus, bis man zur Liste zurückkehrt; dann steht die Navigation wieder links wie heute.
- **Im Schritt eines Auftrags** (Prüfpunkte, Melder-Matrix, Inbetriebnahme) steht keine Liste: die Arbeitsfläche bleibt so breit wie heute.
- Die Liste rechts leer: Hinweis „Wähle links …“.
- Rein: `web/js/nebeneinander.js` (welche Liste zu welcher Seite, wann aktiv, Schalter). Oberfläche: `web/js/app.js` (zweiter Bereich `#nb-liste` neben `#haupt`, Listen zeichnen dorthin), Reiterzeile nur über `web/app.css` aus denselben Einträgen wie die Leiste links (keine zweite Liste von Abschnitten zu pflegen).

## Teil 2: Darstellung „Wie die App“
- Wahl unter **Einstellungen › Mein Konto › Darstellung**, Feld „Aufbau“: „Klassisch“ oder „Wie die App“. Gilt wie Farbmodus, Design und Form für das Konto oder nur für das Gerät.
- Am PC und Tablet: Menü links. Am Handy: siehe Teil 4.
- Aufbau: Leiste oben in der Akzentfarbe, Hauptmenü links mit Symbol und Text (neben der Liste als schmale Symbolschiene), Karten mit runden Ecken ohne Rahmen auf leicht getöntem Grund, Knöpfe mit mindestens 40 px Höhe.
- Arbeitet mit Farbmodus (hell, dunkel), Design (Farben) und dem Schalter „Nebeneinander“ zusammen.
- Umsetzung über `data-aufbau="app"` am Wurzelelement und einen eigenen Abschnitt in `web/app.css`; im Programm entsteht kein zweiter Seitenaufbau.

## Teil 3: Angleichen an das Bild „Nachher“ und leichte Effekte (22.12.2026, abends)
Freigabe des Auftraggebers: „Das nachher kann eingebaut werden. Wo es sinnvoll ist können auch ganz leichte Effekte eingebaut werden.“
- Listenspalte: Schalter in voller Breite (aktiver Knopf hell hinterlegt mit Rand in der Akzentfarbe), Name, Knöpfe, bei Vorgängen die Reiter. Rechts steht ohne Auswahl nur der Hinweis.
- Seite: „Seite allein öffnen“ rechts in der Pfadzeile (`#nb-allein`, eigenes Element neben `#haupt`), Bereiche als unterstrichene Zeile, Schritte als Knöpfe, Kennzahlen drei je Zeile.
- Effekte: `effekt()` entscheidet rein nach alter und neuer Adresse; `einblenden()` ändert nur die Deckkraft (160 ms), nichts verschiebt sich. Ausgenommen: Neuzeichnen, Schritte, Pläne, Dokumente, „Bewegung reduzieren“, „Klassisch“ mit „Liste“.

## Teil 4: Ausbau am Handy und Tablet (22.12.2026, nachts)
Freigabe des Auftraggebers: „A gefällt mir gut“ (alles, erst Handy, dann Tablet). Vorgaben dazu: Schaltflächen weniger rund; die Leiste, über die das Seitenmenü aufklappt, soll bleiben.
- Gilt nur im Aufbau „Wie die App“; „Klassisch“ bleibt am Handy unverändert.
- **Hauptseiten:** Hauptmenü unten (Mein Bereich, Termine, Übersicht, Vorgänge, Mehr), statt der Leiste „weiter / zurück“. „Mehr“ öffnet das gewohnte Menüfeld, ☰ oben bleibt. Bei offener Tastatur weicht das Menü.
- **Anlage, Auftrag, Kunde, Objekt:** Zurück-Pfeil, Name und Kunde/Objekt oben; Überschrift und Pfad der Seite entfallen sichtbar (für Vorlesehilfen bleibt die Überschrift). Unten „weiter / zurück“. Aus einem Schritt führt der Pfeil in den Auftrag.
- **Leiste „Abschnitte ›“** mit Schublade bleibt; die gezeichnete Zeile mit den Schritten ist verworfen.
- **Aufträge** kompakt wie in der Listenspalte; „Laufzettel“ und „Archivieren“ liegen dafür im Auftrag.
- **Tablet quer:** „Nebeneinander“ ab 1000 px, Listenspalte dort 330 px, Wartungsfelder unter dem Namen der Anlage; der Schalter zeigt dort nur Symbole.
- Rein: `web/js/appleiste.js` (`lage`, `seitenName`, `fussmenue`); `tasten.js` passt beide Leisten an. Tests: `tests/appleiste_test.mjs`, `tests/browser_app_handy.py`.

## Bewusst nicht in diesem Schritt
- Aktionen der Seite in der oberen Leiste (in den Bildern „QR scannen“, „＋ Kunde / Anlage“ oben): sie bleiben auf der Seite. Sonst lägen dieselben Knöpfe je Darstellung an anderer Stelle im Programm.
- Zahlenkacheln über der Übersicht und die Symbolleiste in Anlage/Auftrag aus Vorschlag C.
- „Nebeneinander“ für weitere Listen (Kunden, Termine, Instandsetzung …).

## Prüfung
- `tests/nebeneinander_test.mjs` (Regeln), `tests/browser_nebeneinander.py` (Schalter, Liste und Seite, Reiterzeile, keine dritte Spalte, Schritt ohne Liste, Darstellung „Wie die App“ hell und dunkel, Voreinstellung unverändert, keine Überbreite).
- Zugänglichkeit: Tastatur (Reihenfolge Liste, dann Seite), Namen für Vorlesehilfen, Kontrast der neuen Teile mindestens 4,5:1.
