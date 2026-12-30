"""Gerüst der Browsertests browser_plausi_*.py: Dialoge öffnen, ausfüllen, Meldung lesen"""
import contextlib
from ibn_helfer import ok


def auf(pg, ausdruck, sel="dialog[open]"):
    """Aktion aufrufen, ohne auf den Dialog zu warten, den sie öffnet"""
    pg.evaluate("a => { import('./js/kern.js').then(async K => { const g = { K, A: K.A, S: await import('./js/speicher.js') }; const [f, d] = a; if (f.startsWith('A.')) K.A[f.slice(2)]({ dataset: d, value: d.value }); else { const [m, fn] = f.split(':'); (await import('./js/' + m))[fn](...d); } }); }", ausdruck)
    pg.wait_for_selector(sel)


def abschnitt_fuer(L):
    """Ein Absturz in einem Abschnitt zählt als Fehler, die übrigen Abschnitte laufen weiter"""
    @contextlib.contextmanager
    def abschnitt(pg, name):
        print("—", name)
        try:
            yield
        except Exception as e:
            L.pruefe(False, name + ": abgebrochen", str(e).split("\n")[0]); zu(pg)
    return abschnitt


def fehler(pg):
    ok(pg); pg.wait_for_timeout(120)
    return pg.locator("dialog[open] p.fehler").last.inner_text() if pg.locator("dialog[open]").count() else ""


def zu(pg):
    while pg.locator("dialog[open]").count():
        pg.evaluate("() => [...document.querySelectorAll('dialog[open]')].at(-1)._fertig(null)"); pg.wait_for_timeout(60)


def fuell(pg, **w):
    for k, v in w.items():
        s = f'dialog[open] [data-k="{k}"]'; f = pg.locator(s + ":visible"); f = (f if f.count() else pg.locator(s)).last      # ausgeblendete Felder gleichen Namens nicht treffen
        f.select_option(v) if f.evaluate("e => e.tagName") == "SELECT" else f.fill(v)
