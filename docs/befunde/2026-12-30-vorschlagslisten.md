# Prüfung der Oberfläche nach dem Angleichen der Vorschlagslisten (30.12.2026)

Umfang: automatischer Rundgang mit 199 Ansichten am Handy (390 px) und 236 am PC (1366 px), Layoutprüfer und axe (WCAG 2.1 A/AA); dazu Bilder von „Termin“ (hell, dunkel, Handy) und „Mehrere Meldegruppen anlegen“, Bedienung mit Tastatur und Antippen im Browsertest. Nicht geprüft: echtes Android-Gerät, echte Vorlesehilfe.

| Befund | Stand |
|---|---|
| Layout: 0 Fehler in allen Ansichten | in Ordnung |
| Kein Feld mit der Liste des Browsers mehr | behoben |
| axe `autocomplete-valid` (115 Ansichten PC, 120 Handy): `autocomplete="servicebuch"` ist kein Normwert | gewollt: Chrome beachtet `off` nicht. Betroffen sind Daten von Kunden und Anlagen, nicht Angaben zur eigenen Person (WCAG 1.3.5) |
| axe `label-content-name-mismatch`: ein Gerät im Blockschaltbild, der sichtbare Text fehlt im Namen für Vorlesehilfen | offen, Arbeitselement, bestand schon vorher |
| Auswahlfelder in Werkzeugzeilen außerhalb von Fenstern und Formularen behalten die Form des Browsers, weil ihre Breite sonst springt | bewusst so |
| Fenster: Kopf, × und Knöpfe kommen fast überall aus `dialog()` und sind gleich. Eigene Fenster: Tastenhilfe (ohne × im Kopf), Führung, Protokollvorschau | Tastenhilfe könnte angeglichen werden, nicht geändert |
