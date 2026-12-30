"""Browsertest – Wartungsfelder (30.12.2026): Das Datum im Feld steht in einer Zeile und bleibt im Feld,
in der Übersicht (Tabelle, Karten am Handy, Liste „Nebeneinander“) und auf Kunden- und Objektseite, bei jeder Breite.
Aufruf: python tests/browser_wartungsfeld.py"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Wartungsfelder: Datum in einer Zeile")
J = datetime.date.today().year
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
AN = lambda bez, anr, **x: dict({"objekt": "o1", "kunde": "k1", "typ": "BMA", "bez": bez, "anr": anr, "vertrag": "Wartungsvertrag", "techniker": "Ada Admin",
                                 "intervall": 3, "start": 1, "soll": [True, True, True, True]}, **x)
T = lambda tid, a, q, tag: E(tid, "termin", {"anlage": a, "art": "Wartung", "datum": "%d-%s" % (J, tag), "jahr": J, "quartal": q, "techniker": "Ada Admin"})
U = aufbauen(anlage={"kunde": "k1", "bez": "Brandmeldeanlagenhauptverteilerschrank", "anr": "4711", "vertrag": "Wartungsvertrag", "techniker": "Ada Admin",
                     "intervall": 3, "start": 1, "soll": [True, True, True, True]}, weitere=(
    E("a2", "anlage", AN("BMA Halbjahr", "4712", intervall=6, soll=[True, False, True, False])),
    E("a3", "anlage", AN("BMA Drittel", "4713", intervall=4, start=1, soll=[True, True, True, False])),
    T("tW1", "a1", 1, "03-28"), T("tW2", "a1", 2, "06-30"), T("tW3", "a1", 3, "08-28"), T("tW4", "a1", 4, "12-30"),      # breite Ziffern, vier Felder
    T("tW5", "a2", 1, "03-28"), T("tW6", "a2", 3, "08-30"), T("tW7", "a3", 1, "04-28"), T("tW8", "a3", 2, "08-30"), T("tW9", "a3", 3, "12-30"),
))
# je sichtbarem Feld mit Datum: Zeilen des Textes und Überstand über das Feld
MESSEN = """() => [...document.querySelectorAll('.qfelder .q b')].filter(b => /\\d/.test(b.textContent) && b.getClientRects().length).map(b => {
  const r = document.createRange(); r.selectNodeContents(b); const R = [...r.getClientRects()], q = b.closest('.q').getBoundingClientRect(), t = r.getBoundingClientRect();
  return { text: b.textContent, zeilen: new Set(R.map(x => Math.round(x.top))).size, ueber: Math.round(Math.max(q.left - t.left, t.right - q.right) * 10) / 10, feld: Math.round(q.width * 10) / 10 }; })"""
# Karten der Übersicht: jede Angabe steht in jeder Karte an derselben Stelle, gleich wie viele Wartungsfelder die Anlage hat
STELLE = """() => { const t = document.querySelector('table.ue.karten'); if (!t) return null; const pos = {}, abw = [];
  for (const tr of t.tBodies[0].rows) for (const l of ['Mängel', 'Aufträge', 'wa']) { const c = l === 'wa' ? tr.querySelector('td.qzelle') : tr.querySelector('td[data-l="' + l + '"]');
    if (!c || !c.offsetParent) continue; const p = Math.round(c.offsetLeft) + '/' + Math.round(c.offsetWidth);
    if (l in pos && pos[l] !== p) abw.push(tr.dataset.anlage + ' ' + l + ': ' + p + ' statt ' + pos[l]); else pos[l] = p; }
  return { karten: t.tBodies[0].rows.length, abw }; }"""
BREITEN = (320, 360, 390, 412, 600, 820, 1000, 1100, 1180, 1366, 1920)

def pruefen(pg, wo, mindestens):
    M = pg.evaluate(MESSEN)
    schlecht = [m for m in M if m["zeilen"] != 1 or m["ueber"] > 0]
    L.pruefe(len(M) >= mindestens and not schlecht, "%s: jedes Datum in einer Zeile und im Feld (%d Felder)" % (wo, len(M)), schlecht[:4] or M[:2])

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        for w in BREITEN:
            pg.set_viewport_size({"width": w, "height": 900})
            pg.evaluate("() => localStorage.removeItem('servicebuch-ansicht')")
            pg.goto(U.host + "/#/"); pg.reload(); pg.wait_for_selector("#ue-suche"); warte(pg, "document.querySelectorAll('table.ue .qfelder .q b').length >= 9"); pg.wait_for_timeout(200)
            pruefen(pg, "Übersicht bei %d px" % w, 9)
            S = pg.evaluate(STELLE)
            if S: L.pruefe(S["karten"] >= 3 and not S["abw"], "Karten bei %d px: Wartungsfelder, Mängel und Aufträge in jeder Karte an derselben Stelle" % w, S)
            if w in (390, 1366) and os.environ.get("BILDER"): pg.screenshot(path=os.path.join(os.environ["BILDER"], "ue-%d.png" % w))
            pg.goto(U.host + "/#/objekt/o1"); pg.wait_for_selector(".qfelder .q b"); pg.wait_for_timeout(200)
            pruefen(pg, "Objektseite bei %d px" % w, 9)
            pg.goto(U.host + "/#/kunde/k1"); pg.wait_for_selector("#haupt h1"); pg.wait_for_timeout(300)
            if pg.locator(".qfelder .q b").count(): pruefen(pg, "Kundenseite bei %d px" % w, 9)
            if w >= 1000:      # Liste „Nebeneinander“ gibt es ab 1000 px
                pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche")
                pg.click("#ue-werkzeug .nb-wahl [data-wert=nb]"); pg.wait_for_selector("#nb-liste .nb-eintraege a"); pg.wait_for_timeout(200)
                pruefen(pg, "Liste „Nebeneinander“ bei %d px" % w, 9)
                K = pg.evaluate("() => [...document.querySelectorAll('#nb-liste .qfelder .q small')].filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent)")
                L.pruefe(not K, "Liste „Nebeneinander“ bei %d px: Beschriftung der Felder ungekürzt" % w, K)
                if os.environ.get("BILDER"): pg.locator("#nb-liste").screenshot(path=os.path.join(os.environ["BILDER"], "nb-%d.png" % w))
                pg.click("#nb-liste a[data-nb=a1]"); pg.wait_for_timeout(300)
                pruefen(pg, "Liste „Nebeneinander“ mit geöffneter Anlage bei %d px" % w, 9)
        # breitere Schrift (wie auf anderen Geräten): Felder wachsen mit, nichts bricht um, nichts ragt über den Rand
        for w in (320, 390, 1366):
            pg.set_viewport_size({"width": w, "height": 900}); pg.evaluate("() => localStorage.removeItem('servicebuch-ansicht')")
            pg.goto(U.host + "/#/"); pg.reload(); pg.wait_for_selector("#ue-suche"); warte(pg, "document.querySelectorAll('table.ue .qfelder .q b').length >= 9")
            pg.add_style_tag(content="body *{letter-spacing:.7px!important}"); pg.wait_for_timeout(300)
            pruefen(pg, "breitere Schrift, Übersicht bei %d px" % w, 9)
            S = pg.evaluate(STELLE)
            if S: L.pruefe(S["karten"] >= 3 and not S["abw"], "breitere Schrift, Karten bei %d px: jede Angabe in jeder Karte an derselben Stelle" % w, S)
            L.pruefe(pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "breitere Schrift bei %d px: Seite ragt nicht über den Rand" % w)
            if os.environ.get("BILDER"): pg.screenshot(path=os.path.join(os.environ["BILDER"], "breit-%d.png" % w))
        # gleiche Felder gleich breit, mit und ohne Datum; Beschriftung ungekürzt
        pg.set_viewport_size({"width": 390, "height": 900}); pg.goto(U.host + "/#/"); pg.reload(); pg.wait_for_selector("#ue-suche"); warte(pg, "document.querySelectorAll('table.ue .qfelder .q b').length >= 9")
        pg.evaluate("""async () => { const m = await import('./js/speicher.js'); m.speichere('termin', 'tW1', { erledigt: true }); m.speichere('termin', 'tW3', { erledigt: true }); }"""); pg.wait_for_timeout(300)
        pg.goto(U.host + "/#/termine"); pg.wait_for_timeout(300); pg.goto(U.host + "/#/"); warte(pg, "document.querySelectorAll('table.ue .qfelder .q').length >= 9"); pg.wait_for_timeout(300)
        G = pg.evaluate("""() => ({ b: [...document.querySelectorAll('tr[data-anlage="a1"] .qfelder .q')].map(q => Math.round(q.getBoundingClientRect().width * 10) / 10),
          datum: [...document.querySelectorAll('tr[data-anlage="a1"] .qfelder .q b')].filter(b => /\\d/.test(b.textContent)).length,
          kurz: [...document.querySelectorAll('.qfelder .q small')].filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent) })""")
        L.pruefe(G["datum"] == 2 and len(G["b"]) == 4 and max(G["b"]) - min(G["b"]) <= 1, "vier Felder gleich breit, auch wenn nur zwei ein Datum zeigen", G)
        L.pruefe(not G["kurz"], "Beschriftung der Felder ungekürzt (Jan–Apr, Mai–Aug, Sep–Dez)", G["kurz"])
        L.pruefe(not pg.fehler, "keine Fehler in der Konsole", pg.fehler[:3])
        b.close()
finally:
    U.ende()
sys.exit(L.ende())
