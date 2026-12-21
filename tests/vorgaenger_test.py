"""Vorgabe 20.12.2026: Programm, Oberfläche, Wiki, Kommentare, Tests und ausgelieferte Dateien nennen keine Vorgängerprogramme
(„BMA Prüfbuch“, früherer „Service Assistant“). Erlaubt: der Service Assistant von Hekatron in der Hekatron-Importanleitung und das
Prüf- bzw. Betriebsbuch einer Anlage (Sicherheitsbeleuchtung). Ältere Arbeitsunterlagen unter docs/ sind ausgenommen.
Aufruf: python3 tests/vorgaenger_test.py"""
import json, os, re, sys

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERBOTEN = re.compile(r"(?i)service[ -]?assistant|serviceassist|bma[ -]?prüfbuch|prüfbuch|pruefbuch|bma\.enc|\bdes SA\b")
ERLAUBT = re.compile(r"(?i)pruefbuch-android|pruefbuch-host|Betriebsbuch / Prüfbuch|Prüfbuch angelegt|im Prüfbuch eingetragen|u_sibe_test|ue_sibe_pruefbuch|Prüfbuch (erklärt|übergeben)|vorgaenger_test")
HEKATRON = re.compile(r"(?i)hekatron")
fehler = []

for wurzel, ordner, dateien in os.walk(BASIS):
    rel = os.path.relpath(wurzel, BASIS)
    ordner[:] = [o for o in ordner if o not in (".git", "__pycache__", "node_modules", "ergebnisse") and not (rel == "." and o == "docs")]
    for name in dateien:
        pfad = os.path.join(wurzel, name)
        r = os.path.relpath(pfad, BASIS)
        if r in ("CLAUDE.md", "tests/vorgaenger_test.py") or not name.endswith((".py", ".js", ".mjs", ".css", ".html", ".json", ".md", ".txt", ".cmd", ".sh", ".yml")):
            continue
        try:
            text = open(pfad, encoding="utf-8").read()
        except (UnicodeDecodeError, OSError):
            continue
        if r == os.path.join("web", "wiki.json"):
            w = json.loads(text)
            for a in w.get("artikel", []):
                for feld in ("titel", "inhalt", "schlagworte"):
                    t = json.dumps(a.get(feld, ""), ensure_ascii=False)
                    for m in VERBOTEN.finditer(t):
                        if a["id"] == "bedienung-import-hekatron" and m.group(0).lower() == "service assistant":
                            continue
                        fehler.append("%s: Artikel %s (%s): …%s…" % (r, a["id"], feld, t[max(0, m.start() - 40):m.end() + 20]))
            text = json.dumps({k: v for k, v in w.items() if k != "artikel"}, ensure_ascii=False)
        for nr, zeile in enumerate(text.split("\n"), 1):
            for m in VERBOTEN.finditer(zeile):
                umfeld = zeile[max(0, m.start() - 60):m.end() + 40]
                if ERLAUBT.search(umfeld) or (m.group(0).lower() == "service assistant" and HEKATRON.search(zeile)):
                    continue
                fehler.append("%s:%d: …%s…" % (r, nr, umfeld))

for f in fehler:
    print("FEHLER", f)
print("Verweise auf Vorgängerprogramme: %s" % ("keine" if not fehler else "%d gefunden" % len(fehler)))
sys.exit(1 if fehler else 0)
