"""Browsertest – Feinschliff (Layout-Prüfung vom 21.12.2026, Paket D): keine leeren Flächen in Statistik und Anlagenübersicht, Schrift ab 12 px,
Vorgang ohne Auftrag mit einem Pfad und einer Überschrift, geordnete Abstände im Abschluss und bei E-Mail, Einzahl/Mehrzahl, Wiki am Handy.
Aufruf: python tests/browser_feinschliff.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, warte

L = Lauf("Feinschliff (Layout-Prüfung, Paket D)")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "anr": "4711", "vertrag": "Wartungsvertrag", "techniker": "Ada Admin", "intervall": 3, "start": 1, "soll": [True] * 4, "standort": "Pförtnerloge EG"}, weitere=(
    E("a2", "anlage", {"objekt": "o1", "kunde": "k1", "typ": "RWA", "bez": "RWA Treppenhaus", "vertrag": "Wartungsvertrag", "intervall": 12, "start": 1, "soll": [True, False, False, False]}),
    E("e1", "einsatz", {"anlage": "a1", "art": "stoerung", "titel": "Störung ohne Auftrag", "datum": "2026-12-03", "techniker": "Ada Admin", "status": "offen"}),
    E("auF1", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-2026-901", "titel": "Melder tauschen", "datum": "2026-12-01", "status": "offen", "techniker": "Ada Admin",
                          "positionen": [{"text": "Rauchmelder optisch", "menge": 10}, {"text": "Koppler", "menge": 2}]}),
    E("pF1", "pruefung", {"anlage": "a1", "auftrag": "auF1", "art": "Wartung", "status": "laufend", "jahr": 2026, "quartal": 4, "datum": "2026-12-02", "techniker": ["Ada Admin"]}),
))
# leere Fläche unter dem Inhalt der Karten in einer Kartengruppe
LEER = """() => [...document.querySelectorAll('.spalten>.karte')].map(k => { const r = document.createRange(); r.selectNodeContents(k); return Math.round(k.getBoundingClientRect().bottom - Math.max(...[...r.getClientRects()].map(x => x.bottom))); })"""
# kleinste Schrift sichtbarer Texte (ohne Zeichnungen, hoch-/tiefgestellte Zeichen)
KLEIN = """() => { const W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), F = {}; let n;
  while ((n = W.nextNode())) { const e = n.parentElement; if (!n.textContent.trim() || !e.getClientRects().length || e.closest('svg,sub,sup,script,style,option')) continue;
    const g = parseFloat(getComputedStyle(e).fontSize); if (g < 11.95) F[e.tagName + '.' + e.className + '|' + n.textContent.trim().slice(0, 20)] = g; } return F; }"""
SICHTBAR = "s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length"
OBEN = "s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() .top + scrollY : -1; }"

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        geh = lambda h, ms=700: (pg.goto(U.host + "/" + h), pg.wait_for_timeout(ms))
        pg.set_viewport_size({"width": 1366, "height": 900})
        for h, name in (("#/statistik", "Statistik"),):      # Anlage › Übersicht: seit 25.12.2026 ein Raster, geprüft in browser_stammseiten.py
            geh(h); l = pg.evaluate(LEER)
            L.pruefe(len(l) >= 3 and max(l) <= 40, f"{name}: Karten enden mit ihrem Inhalt, keine leeren Flächen", l)
        geh("#/statistik"); L.pruefe(pg.locator("table.liste.karten").count() == 0, "Statistik am PC: Tabellen bleiben Tabellen")

        # Auftragsliste (29.12.2026): eine kompakte Zeile je Auftrag, „⋯“ in Daumengröße
        geh("#/vorgaenge/auftraege")
        d = pg.evaluate("[...document.querySelectorAll('table.k-auftrag>tbody>tr')].map(tr => Math.round(tr.getBoundingClientRect().height))")
        L.pruefe(d and max(d) <= 90 and pg.locator("table.k-auftrag .za-mehr summary").count() == len(d), "Auftragsliste: niedrige Zeilen mit „⋯“", d)

        # Vorgang ohne Auftrag: ein Pfad, eine Überschrift, Knöpfe bleiben
        geh("#/einsatz/e1"); pg.wait_for_selector("#au-ohne")
        T = pg.evaluate("[...document.querySelectorAll('#haupt :is(h1,h2,h3)')].filter(e => e.getClientRects().length && e.textContent.includes('Störung')).length")
        L.pruefe(pg.evaluate(SICHTBAR, "#haupt .pfad") == 1 and T == 1, "Vorgang ohne Auftrag: ein Pfad und eine Überschrift", [pg.evaluate(SICHTBAR, "#haupt .pfad"), T])
        L.pruefe("Störung ohne Auftrag" in pg.inner_text("#haupt h1") and pg.locator('[data-a="esDruck"]').is_visible(), "Titel des Vorgangs steht in der Überschrift, Knöpfe bleiben", pg.inner_text("#haupt h1"))

        # Wartung › Abschluss: Abstände und mittige Beschriftung
        geh("#/auftrag/auF1/phase-pF1/abschluss", 1000)
        A = pg.evaluate("""() => { const r = e => e.getBoundingClientRect(), s = document.querySelector('#haupt .sigs'), n = s.nextElementSibling, k = document.querySelector('[data-a="prAbschliessen"]'), v = k.parentElement.previousElementSibling;
          return { unterSig: r(n).top - r(s).bottom, vorKnopf: r(k).top - r(v).bottom, mitte: getComputedStyle(s.querySelector('.b')).justifyContent, zeile: k.parentElement.className,
                   hinweise: [...document.querySelectorAll('#haupt div.hinweis')].map(h => r(h).top - r(h.previousElementSibling).bottom) }; }""")
        L.pruefe(A["unterSig"] >= 10 and A["vorKnopf"] >= 10 and min(A["hinweise"] or [99]) >= 10, "Abschluss: Hinweise, Unterschriften und Knopf mit Abstand", A)
        L.pruefe(A["mitte"] == "center" and A["zeile"] == "abschlusszeile", "Abschluss: Knöpfe mittig beschriftet, Abschließen in eigener Zeile", A)

        # E-Mail: Haken über die volle Breite, Knöpfe darunter in einer Reihe
        geh("#/einstellungen/konto/mail", 1000)
        M = pg.evaluate("""() => { const r = e => e.getBoundingClientRect(), K = [...document.querySelectorAll('#mlf .knopfreihe .b')].map(r), c = r(document.querySelector('#ml-kopie_an_mich').closest('label'));
          return { reihe: Math.abs(K[0].top - K[1].top), abstand: K[0].top - c.bottom, hoehe: c.height }; }""")
        L.pruefe(M["reihe"] < 2 and M["abstand"] >= 4 and M["hoehe"] < 50, "E-Mail: Haken in einer Zeile, Knöpfe nebeneinander darunter", M)

        # Erklärtexte: höchstens ein Satz, der Rest steht in der Hilfe
        geh("#/kundenimport"); t = pg.inner_text("#ki-kopf p:not(.anleitung-zeile)")
        L.pruefe(len(t) < 140 and pg.locator("#ki-kopf .anleitung-zeile").count() == 1, "Kundenimport: ein Satz und „Hilfe“", t)
        geh("#/einstellungen/konto"); t = pg.inner_text("#haupt dl.daten")
        L.pruefe("Administrator" in t and "Monteur" not in t, "Mein Konto erklärt nur die eigene Rolle", t)
        geh("#/einstellungen/benutzer/techniker", 1000); t = pg.inner_text("#haupt")
        L.pruefe("1 Aufträge" not in t and "1 Prüfungen" not in t and "1 Einsätze" not in t and ("1 Auftrag" in t), "Techniker: Einzahl und Mehrzahl stimmen", t[-600:])

        # Schrift ab 12 px
        for br, ho, n in ((1366, 900, "PC"), (390, 844, "Handy")):
            pg.set_viewport_size({"width": br, "height": ho}); K = {}
            for h in ("#/", "#/anlage/a1", "#/kalender", "#/vorgaenge/auftraege", "#/auftrag/auF1/phase-pF1", "#/auftrag/auF1/phase-pF1/abschluss", "#/statistik", "#/einstellungen/benutzer", "#/wiki", "#/anlage/a1/technik"):
                geh(h, 600); K.update({h + " " + k: v for k, v in pg.evaluate(KLEIN).items()})
            L.pruefe(not K, f"{n}: keine Schrift unter 12 px", dict(list(K.items())[:12]))

        # Wiki am Handy: Artikel zuerst, Kategorien eingeklappt
        geh("#/wiki"); pg.wait_for_selector(".wikiliste")
        L.pruefe(pg.locator(".wikibaum:not([open])").count() == 1 and pg.evaluate(OBEN, ".wikiliste") < 450, "Wiki am Handy: Kategorien eingeklappt, Artikel auf dem ersten Bildschirm", pg.evaluate(OBEN, ".wikiliste"))
        pg.click(".wikibaum>summary"); L.pruefe(pg.locator(".wikibaum a").first.is_visible(), "Kategorien lassen sich aufklappen")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
