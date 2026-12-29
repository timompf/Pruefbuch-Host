# Schrifterkennung für Pläne trainieren

Nur für die Entwicklung. Das Programm selbst braucht davon nichts, es liest mit `web/js/planlesen.js` und den Gewichten in `web/js/planschrift.js`.

**Trainiert wird nur mit erfundenen Beschriftungen** (`daten.py`), nie mit echten Plänen: Das Repository ist öffentlich.

Voraussetzung: Python mit `numpy`, `Pillow`, `opencv-python-headless`, `torch`; dazu die Schriften Liberation, DejaVu und FreeFont.

```
cd tools/planschrift
python daten.py 2000 1 test.npz                 # Prüfmenge
python daten.py 60000 91000000 lern1.npz        # Lernmengen: Anzahl, Startwert (jede Menge einen anderen), Datei; 6 bis 8 davon
python lernen.py netz.pt 40 0.003               # Datei, Minuten, Lernrate; viertes Argument = vorhandenes Netz weiter trainieren
python ausgeben.py netz.pt ../../web/js/planschrift.js
node ../../tests/planlesen_test.mjs
```

`*.npz` und `*.pt` nicht einchecken. Zeichenvorrat und Eingabegröße (24 × 144) stehen in `daten.py`, `lernen.py` und `web/js/planlesen.js` und müssen übereinstimmen.
