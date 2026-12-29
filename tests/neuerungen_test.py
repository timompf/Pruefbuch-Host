"""„Was ist neu“ (web/neuerungen.json): passt zu AENDERUNGEN.md, ohne Unveröffentlichtes und ohne Technik (tools/neuerungen.py)"""
import json
import os
import sys

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASIS, "tools"))
import neuerungen as N  # noqa: E402

fehler = 0


def t(ok, name, mehr=""):
    global fehler
    print("  ok  " if ok else "FEHLER", name, "" if ok else mehr)
    fehler += not ok


PROBE = """# Änderungen
## Unveröffentlicht
### Geheim (01.01.2030)
- noch nicht da
## Version 2.1.0 – Neues Menü (02.01.2030)

**Zuerst den Server.**
### Menü (01.01.2030)
- **Menü** kürzer (`web/js/app.js`, `web/app.css`).
- Dateien: `web/js/app.js`,
  `web/app.css`
- Hilfe (im Wiki) ergänzt
## Version 2.0.1 (01.01.2030)
- Fehler behoben
"""
v = N.versionen(PROBE)
t([(x["version"], x["datum"], x["titel"]) for x in v] == [("2.1.0", "02.01.2030", "Neues Menü"), ("2.0.1", "01.01.2030", "")], "Version, Datum und Titel, ohne Unveröffentlichtes", v)
t(v[0]["text"] == "**Zuerst den Server.**\n### Menü\n- **Menü** kürzer.\n- Hilfe (im Wiki) ergänzt", "Text ohne Dateiangaben", v[0]["text"])
t(len(N.versionen(PROBE, 1)) == 1, "Anzahl begrenzt")
with open(N.ZIEL, encoding="utf-8") as f:
    da = f.read()
t(da == N.erzeugen(), "web/neuerungen.json passt zu AENDERUNGEN.md", "→ python3 tools/neuerungen.py ausführen")
t(all(x["text"] and x["datum"] for x in json.loads(da)["versionen"]), "jede Version mit Datum und Text")
sys.exit(1 if fehler else 0)
