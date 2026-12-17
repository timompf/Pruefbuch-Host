"""Kleine Hilfen für Browsertests ohne ibn_helfer (Lastenheft 16.12.2026, Schritt 1).
- Anlagentechnik ist ohne Vorgang schreibgeschützt (1.0): frei() gibt sie als Administrator frei („ohne Vorgang ändern“, gilt für den Tab).
- Jeder Vorgang hängt an einem (internen) Auftrag (1.0a) und öffnet als Phase #/auftrag/<au>/phase-<id>/…: vorgang_id(), abschnitt()."""


def frei(pg, aid=None):
    """Anlage aid (sonst die der aktuellen Adresse) ohne Vorgang änderbar machen und die Seite neu zeichnen"""
    pg.wait_for_function("async aid => !!(await import('./js/speicher.js')).hol(aid || location.hash.split('/')[2])", arg=aid)
    pg.evaluate("async aid => { aid = aid || location.hash.split('/')[2]; if (!(await import('./js/anlage.js')).ohneVorgangFreigeben(aid)) throw new Error('Freigabe nur als Administrator'); (await import('./js/kern.js')).UI.neuZeichnen(); }", aid)


def vorgang_id(pg):
    """Kennung des eben gestarteten Vorgangs (wartet, bis er als Phase offen ist)"""
    pg.wait_for_function("() => location.hash.includes('/phase-')")
    return pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")


def abschnitt(pg, name):
    """Abschnitt der offenen Phase öffnen (abschluss, schritte, maengel …)"""
    pg.wait_for_function("() => location.hash.includes('/phase-')")
    pg.evaluate("n => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/' + n); }", name)


def zentrale(pg):
    """Startdialog einer IBN an einer Anlage ohne Zentrale (1.9): Hersteller und Typ wählen (wie ibn_helfer.zentrale_waehlen)"""
    pg.wait_for_selector("dialog[open]")
    if pg.locator("dialog[open] #ib-zentrale").count():
        from ibn_helfer import zentrale_waehlen
        zentrale_waehlen(pg)


def unterschrift_spaeter(pg, warten=4000):
    """Lastenheft 16.12.2026 (2.8): Nach dem Abschluss einer Prüfung fragt das Programm nach der Unterschrift – im Test später nachholen."""
    try:
        pg.wait_for_selector("dialog[open] #sigc", timeout=warten)
        pg.locator("dialog[open] [data-zu]").last.click(); pg.wait_for_selector("dialog[open] #sigc", state="detached")
    except Exception:
        pass
