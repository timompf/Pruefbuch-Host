# Vorschlagslisten angleichen, Popups des Browsers abstellen – Entwurf (30.12.2026)

**Auftrag (Timon, 30.12.2026):** „Suche solche popups im gesamten Programm und gleiche sie an.“ (Foto: Liste unter „Techniker“ in „Termin planen“) und „Kannst du dieses popup verhindern. Es kommt wahrscheinlich vom Browser, hat hier aber nichts zu suchen“ (Foto: „Alle Kundenkarten“ im Suchfeld „Anlage auswählen“).
**Auslegung (Claude):** Gemeint sind die Auswahllisten unter Feldern, nicht die Dialogfenster. Umgesetzt ohne vorherige Freigabe des Entwurfs, weil am Pull Request alles rücknehmbar ist.

## Befund
- Drei Arten von Vorschlagslisten: `<datalist>` des Browsers (alle Felder der Art `liste` in `felder()`, dazu Techniker am Auftrag, Rolle am Objekt, Meldegruppen, Melder, „Mehrere anlegen“, Mailempfänger, zwei Einstellungsseiten), eigene Liste `combobox()` (Prüfergebnis, Dokumentkopf), Auswahl der Gerätetabelle. Breite, Lage, Schrift, Tasten und Auslöser sind verschieden; die Liste des Browsers lässt sich nicht gestalten.
- Chrome ignoriert `autocomplete="off"` für Adressen, E-Mail und Kundenkarten: Der Wert zählt dort wie „nicht angegeben“, danach raten Beschriftung und Platzhalter. Ein **unbekannter** Wert schaltet das Ausfüllen ab (Quelltext: `autocomplete_parsing_util.cc`, „Autofill is effectively disabled“). Nachgestellt in Chrome 159 mit erfundener Kundenkarte und Adresse: `off` zeigt „All your loyalty cards“ bzw. „Manage addresses“, der eigene Wert nichts; `"off servicebuch"` hilft nicht.
- Mit einem eigenen Wert (und schon heute bei Feldern ganz ohne Angabe) merkt sich Chrome Eingaben für seinen Verlauf. Felder mit dem Namen `input-<Zahl>` nimmt es davon aus (`autocomplete_history_manager.cc`), ebenfalls nachgestellt.

## Wege
1. **Eine eigene Liste für alle Textfelder mit Vorschlägen (gewählt).** Gleiches Aussehen und Verhalten überall, freie Eingabe bleibt. Aufwand einmal, neue Felder bekommen sie von selbst.
2. Alles als Auswahlfeld (`select`): einheitlich, aber keine freie Eingabe und keine Suche. Techniker ohne Konto ließen sich nicht mehr eintragen.
3. Immer ein eigenes Suchfenster wie bei Kunde/Anlage: gut bei Hunderten Einträgen, für fünf Techniker ein Schritt zu viel.

## Verhalten
- Die Liste steht genau unter dem Feld, so breit wie das Feld (mindestens 200 px), bei Platzmangel darüber. Sie bleibt im Fenster und über der Bildschirmtastatur.
- Öffnen: Klick, Tippen, ↓ (in Tabellen Alt+↓, weil ↓ dort die Zeile wechselt). Nicht schon beim Durchgehen mit Tab.
- Suche: Teiltreffer ohne Groß-/Kleinschreibung, mehrere Wörter in beliebiger Reihenfolge, Treffer am Wortanfang zuerst; der gefundene Teil ist hervorgehoben.
- Der heutige Wert ist beim Öffnen mit ✓ gekennzeichnet; angezeigt werden dann alle Einträge.
- Enter nimmt den markierten Eintrag. Bleibt genau einer übrig (ab 2 Zeichen, keine reine Zahl), ist er schon markiert. Sonst gilt der getippte Text. Esc schließt nur die Liste.
- Handy: gleiche Liste, Zeilen mindestens 44 px hoch.
- Vorlesehilfen: `combobox`/`listbox`/`option`, markierter Eintrag über `aria-activedescendant`, Anzahl der Vorschläge als Ansage.
- Geschlossene Felder mit Vorschlägen tragen denselben Pfeil. Auswahlfelder (`select`) in Dialogen und Formularen zeigen am PC ihre Liste im gleichen Aussehen, soweit der Browser das kann; am Handy bleibt die Auswahl des Systems.
- Die Auswahl der Gerätetabelle behält ihre Regeln und zweizeiligen Einträge; Aussehen und Lage kommen aus derselben Quelle.

## Felder und Browser
Alle Eingabefelder bekommen beim Einfügen in die Seite von selbst einen eigenen `autocomplete`-Wert und einen neutralen Namen. Ausgenommen: Felder mit ausdrücklicher Angabe (z. B. `username`, `current-password`) und alle Felder in einem Formular mit Kennwort. Andere Browser als Chrome/Edge beachten `off` und behalten es.
