"""Browsertest Schaltflächen im Text (30.12.2026): Ein Knopf im Satz (`.b.imtext`) macht die Zeile nicht höher, bleibt am Handy gut zu treffen
(44 px Tippfläche) und lesbar. Alle Seiten prüft der Rundgang (tests/browser_ueberlappung.py, Prüfung `zeilen` in layout_pruefer.py); hier der
Baustein selbst und Stellen, die der Rundgang mit seinen Beispieldaten nicht erreicht.
Aufruf: python tests/mit_server.py tests/browser_knopf_im_text.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser_layout as BL
from layout_pruefer import zeilen
from playwright.sync_api import sync_playwright

FEHLER = []


def pruef(bed, text, zeig=None):
    print(("  ok    " if bed else "  FEHLER ") + text + ("" if bed or zeig is None else " → %r" % (zeig,)), flush=True)
    if not bed:
        FEHLER.append(text)


WOERTER = "Der Abgleich läuft im Hintergrund weiter und meldet sich, sobald alle Änderungen am Server angekommen sind. "
PROBE = """w => { const p = kl => `<div style="width:300px"><p class="${kl}" data-ohne>${w}Mehr dazu${w}</p><p class="${kl}" data-mit>${w}<button type="button" class="b klein imtext" data-probe>Mehr dazu</button> ${w}</p></div>`;
  document.querySelector('#haupt').innerHTML = ['', 'mut klein', 'hinweis'].map(p).join(''); }"""
MESSEN = """() => [...document.querySelectorAll('[data-probe]')].map(b => { b.scrollIntoView({ block: 'center' }); const p = b.closest('p'), r = document.createRange(), q = b.getBoundingClientRect(), oben = [];
  for (const t of p.childNodes) if (t.nodeType === 3) { r.selectNodeContents(t); for (const x of r.getClientRects()) if (!oben.some(y => Math.abs(y - x.top) < 3)) oben.push(x.top); }
  oben.sort((a, b) => a - b); const ab = oben.slice(1).map((y, i) => y - oben[i]), trifft = dy => document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2 + dy)?.closest('[data-probe]') === b;
  return { hoch: q.height, zeile: parseFloat(getComputedStyle(p).lineHeight), ungleich: Math.max(...ab) - Math.min(...ab), schrift: parseFloat(getComputedStyle(b).fontSize), tipp: trifft(-20) && trifft(20) }; })"""


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1366, "height": 900}); pg = BL.seite(ctx, "anna"); ids = BL.einrichten(pg)
        for w, name in ((1366, "PC"), (390, "Handy")):
            pg.set_viewport_size({"width": w, "height": 900}); BL.gehe(pg, "#/wiki"); pg.evaluate(PROBE, WOERTER); L = pg.evaluate(MESSEN)
            pruef(len(L) == 3 and all(x["hoch"] <= x["zeile"] for x in L), "%s: Knopf im Satz höchstens so hoch wie die Zeile" % name, L)
            pruef(all(x["ungleich"] < 1 for x in L), "%s: alle Zeilen des Absatzes gleich weit auseinander" % name, L)
            pruef(all(x["schrift"] >= 12 for x in L), "%s: Schrift im Knopf mindestens 12 px" % name, L)
            if w == 390:
                pruef(all(x["tipp"] for x in L), "Handy: Tippfläche reicht 20 px über und unter die Mitte des Knopfs", L)
        # Zustände, die der Rundgang nicht erreicht: Vorlagen mit erfundenen Daten
        pg.evaluate("""async () => { const m = await import('/js/speicher.js'); const S = (a, i, f) => m.speichere(a, i, f), A = m.liste('anlage')[0].id;
          S('auftrag', 'auT', { intern: true, nummer: 'I-7', titel: 'Interner Auftrag', anlage: A, anlagen: [A], datum: '2026-12-01', status: 'offen', positionen: [], verlauf: [] });
          S('auftrag', 'auL', { nummer: '2026-0900', titel: 'Lieferung', anlage: A, anlagen: [A], datum: '2026-12-01', status: 'offen', positionen: [], verlauf: [] });
          S('lieferschein', 'lsT', { auftrag: 'auL', nummer: 'LS-1', datum: '2026-12-02', datei: 'x1' });
          const j = new Date(), q = Math.floor(j.getMonth() / 3) + 1; S('termin', 'tQ', { anlage: A, art: 'Wartung', jahr: j.getFullYear(), quartal: q, datum: '', techniker: 'Anna Admin' });
          S('termin', 'tQ2', { anlage: A, art: 'Inspektion', jahr: j.getFullYear(), quartal: q, datum: '', techniker: 'Anna Admin' }); await m.abgleich?.(); }""")
        for w, name in ((1366, "PC"), (390, "Handy")):
            pg.set_viewport_size({"width": w, "height": 900})
            BL.gehe(pg, "#/kalender"); lage = pg.evaluate("[...document.querySelectorAll('[data-a=kaTermin][data-id^=tQ]')].filter(x => x.closest('li')).map(x => Math.round(x.getBoundingClientRect().left))")
            pruef(len(lage) == 2 and len(set(lage)) == 1, "%s Kalender: „Öffnen“ der Termine ohne Datum untereinander" % name, lage); pruef(not zeilen(pg), "%s Kalender: gleiche Zeilen" % name, zeilen(pg))
            BL.gehe(pg, "#/auftrag/auL/material"); pruef(pg.locator('[data-a="lsDatei"]').count() == 1 and not zeilen(pg), "%s Material: „Beleg ansehen“ im Text" % name, zeilen(pg))
            pg.evaluate("import('/js/kern.js').then(m => m.A.auftragBearb({ dataset: { id: 'auT' } })) && 1"); pg.wait_for_selector("dialog[open] #auintern"); pg.wait_for_timeout(200)
            z = pg.evaluate("(() => { const h = document.querySelector('#auintern'), K = [...h.querySelectorAll('.b')].map(x => x.getBoundingClientRect()), r = document.createRange(); r.selectNodeContents(h.firstChild); return [K.length, Math.min(...K.map(x => x.top)) >= r.getBoundingClientRect().bottom]; })()")
            pruef(z == [2, True] and not zeilen(pg), "%s interner Auftrag: beide Aktionen in eigener Zeile unter dem Hinweis" % name, [z, zeilen(pg)])
            pg.goto("about:blank")
        b.close()
    print("\n%d Fehler" % len(FEHLER)); sys.exit(1 if FEHLER else 0)


if __name__ == "__main__":
    main()
