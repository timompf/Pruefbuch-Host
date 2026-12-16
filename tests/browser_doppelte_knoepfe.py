"""Browsertest (P1.12): Prüfung `doppelte_knoepfe` aus tests/layout_pruefer.py gegen statische Testseiten.
Aufruf: python tests/mit_server.py tests/browser_doppelte_knoepfe.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from layout_pruefer import doppelte_knoepfe, zustandswechsel

fehler = []


def pruef(bed, text, zeig=None):
    print(("  ok    " if bed else "  FEHLER ") + text + ("" if bed or zeig is None else " → %r" % (zeig,)), flush=True)
    if not bed:
        fehler.append(text)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page()
    pg.set_content('<div id="haupt"><button data-a="x" data-id="1">Speichern</button><button data-a="x" data-id="1">Speichern</button></div>')
    r = doppelte_knoepfe(pg)
    pruef(len(r) == 1 and "Speichern" in r[0] and "zweimal" in r[0], "zwei gleiche Knöpfe (data-a und data-id gleich) → 1 Befund", r)
    pg.set_content('<button data-a="x" data-id="1">Speichern</button><button data-a="x" data-id="2">Speichern</button>')
    pruef(doppelte_knoepfe(pg) == [], "gleicher Text, verschiedene data-id → kein Befund", doppelte_knoepfe(pg))
    pg.set_content('<button data-a="x" data-id="1">Speichern</button><button data-a="x" data-id="1" hidden>Speichern</button><button data-a="x" data-id="1" style="display:none">Speichern</button>')
    pruef(doppelte_knoepfe(pg) == [], "unsichtbare Zwillinge zählen nicht", doppelte_knoepfe(pg))
    pg.set_content('<button data-a="auf" data-id="1">▲</button><button data-a="auf" data-id="1">▲</button><button data-a="ab" data-id="1">▼</button><button data-a="ab" data-id="1">▼</button>')
    pruef(doppelte_knoepfe(pg) == [], "Ausnahmen ▲ ▼ werden nicht gemeldet", doppelte_knoepfe(pg))
    pg.set_content('<button data-a="x" data-id="1">Neu</button><dialog open><button data-a="x" data-id="1">Neu</button></dialog>')
    pruef(doppelte_knoepfe(pg) == [], "Knopf unter einem offenen Dialog zählt nicht mit der Seite dahinter", doppelte_knoepfe(pg))
    # zustandswechsel: Selektor ohne Treffer ist ein Befund, kein stilles Bestehen
    pg.set_content('<div class="zeile"><button data-a="x">A</button></div>')
    r = zustandswechsel(pg, ".gibt-es-nicht", lambda: None, warten=10)
    pruef(len(r) == 1 and "Selektor" in r[0], "zustandswechsel: Selektor ohne Treffer meldet einen Befund", r)
    r = zustandswechsel(pg, ".zeile", lambda: None, warten=10)
    pruef(r == [], "zustandswechsel: unveränderte Zeile ohne Befund", r)
    r = zustandswechsel(pg, ".zeile", lambda: pg.evaluate("document.querySelector('.zeile').style.marginTop = '20px'"), warten=10)
    pruef(len(r) == 1, "zustandswechsel: verschobene Schaltfläche wird gemeldet", r)
    b.close()
print("\n%d Fehler" % len(fehler))
sys.exit(1 if fehler else 0)
