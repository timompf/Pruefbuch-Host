# Prüfung der Oberfläche: Löschen, Papierkorb, Gerätespeicher (30.12.2026)

Geprüft: 28 Seiten samt Menü, Rückfrage und Papierkorb am PC (1300 px), PC dunkel und Handy (390 px); automatisch gegen WCAG 2.1/2.2 AA (axe-core), dazu Tippflächen, Überstand, Fokus und Durchsicht der Bilder.

## Behoben
| Befund | Stelle | Lösung |
| --- | --- | --- |
| Nach einem Fenster, das aus „⋯“ geöffnet wurde, war der Fokus verloren (Tastatur begann oben) | alle Menüs „⋯“ | Fokus kehrt auf „⋯“ zurück (`web/js/kern.js`) |
| Fehlermeldung im dunklen Modus schlecht lesbar (Kontrast 2,9 : 1) | überall | dunkle Schrift auf hellem Rot (`web/app.css`) |
| „⋯“ in der Dokumentliste ohne Rahmen, am Handy kaum als Knopf erkennbar | Auftrag › Dokumentation | wie bei den Anhängen (`web/js/auftrag.js`) |
| Textfelder im Dokument ohne Namen für Vorlesehilfen | Dokument bearbeiten | benannt (`web/js/dokumenteditor.js`) |
| Fristen in den Vorgaben für Geräte abgeschnitten, Felder über die ganze Breite | Einstellungen | kürzere Texte, begrenzte Breite (`web/js/speicherui.js`) |

## Offen (schon vorher vorhanden, unter 44 px am Handy)
Spaltenköpfe der Statistik, „Kategorien“ im Wiki, „Vorschau“ am Dokument, „Fotos“ in der Übersicht des Auftrags.
