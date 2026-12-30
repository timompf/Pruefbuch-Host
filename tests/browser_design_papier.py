"""Browsertest Design „Papier“ (Entwurf vom 18.12.2026, im Git-Verlauf):
Einstellungen › Darstellung bietet das Design an; es setzt Papierfarben, dunkle Hauptknöpfe, eckige Formen ohne Schatten und die rote Linie
unter der Kopfzeile – hell und dunkel. Zustandsfarben bleiben, eine ausdrücklich gewählte Form hat Vorrang, die anderen Designs ändern sich nicht.
Aufruf: python3 tests/browser_design_papier.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright
from layout_pruefer import messen, befunde

L = Lauf("Design Papier")
U = aufbauen()


def var(pg, name):
    return pg.evaluate("n => getComputedStyle(document.documentElement).getPropertyValue(n).trim().toLowerCase()", name)


def stil(pg, sel, prop):
    return pg.evaluate("([s, p]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[p] : 'fehlt: ' + s; }", [sel, prop])


def rgb(t):
    """'rgb(39, 43, 49)' oder '#272b31' → (r, g, b)"""
    t = t.strip()
    if t.startswith("#"):
        h = t[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(int(x) for x in re.findall(r"\d+", t)[:3])


def kontrast(a, b):
    def hell(c):
        l = [(v / 255) / 12.92 if v / 255 <= 0.03928 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in c]
        return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
    x, y = sorted((hell(rgb(a)), hell(rgb(b))), reverse=True)
    return (x + 0.05) / (y + 0.05)


def wahl(pg, k, wert):
    """Auswahl in Einstellungen › Darstellung setzen (k: modus | farbe | form); fehlt der Wert, bleibt die Auswahl stehen → False"""
    pg.goto(U.host + "/#/einstellungen/darstellung"); pg.wait_for_selector('select[data-c="gtDesign"][data-k="%s"]' % k)
    s = 'select[data-c="gtDesign"][data-k="%s"]' % k
    if wert not in pg.eval_on_selector(s, "e => [...e.options].map(o => o.value)"):
        return False
    pg.select_option(s, wert); pg.wait_for_timeout(250)
    return True


def seite(pg, h, warte_auf="#haupt h1"):
    pg.goto(U.host + "/" + h); pg.wait_for_selector(warte_auf); pg.wait_for_timeout(400)


SEITEN = ["#/mein", "#/", "#/anlage/a1", "#/einstellungen/darstellung"]


def layout(pg):
    n = 0
    for h in SEITEN:
        seite(pg, h); n += befunde(messen(pg))
    return n


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1300)
        # Vergleichswert der Layoutprüfung im Standarddesign (Handy und PC)
        vorher = {}
        for w in (390, 1300):
            pg.set_viewport_size({"width": w, "height": 900}); vorher[w] = layout(pg)
        pg.set_viewport_size({"width": 1300, "height": 900})

        # --- Auswahl
        pg.goto(U.host + "/#/einstellungen/darstellung"); pg.wait_for_selector('select[data-c="gtDesign"][data-k="farbe"]')
        texte = pg.eval_on_selector('select[data-c="gtDesign"][data-k="farbe"]', "e => [...e.options].map(o => o.value + '=' + o.textContent)")
        L.pruefe("papier=Papier (eckig)" in texte, "Auswahl „Design“ bietet „Papier (eckig)“ an", texte)
        L.pruefe(texte[0].startswith("=Standard"), "Standard bleibt der erste Eintrag (Mattrot)", texte[0])
        L.pruefe(wahl(pg, "farbe", "papier"), "„Papier“ lässt sich wählen")
        L.pruefe(pg.evaluate("document.documentElement.dataset.farbe") == "papier", "Design ist am Dokument gesetzt (data-farbe=papier)", pg.evaluate("document.documentElement.dataset.farbe"))
        pg.reload(); pg.wait_for_selector("#haupt")
        L.pruefe(pg.evaluate("document.documentElement.dataset.farbe") == "papier", "Design bleibt nach dem Neuladen (dieses Gerät)")

        # --- hell: Papierfarben, dunkler Hauptknopf, eckig, kein Schatten, rote Linie
        pg.emulate_media(color_scheme="light")
        seite(pg, "#/anlage/a1", '#haupt .b.primaer')
        for name, soll in (("--grund", "#f3f1ee"), ("--flaeche", "#fdfcfa"), ("--text", "#272b31"), ("--mut", "#666c74"), ("--linie", "#dbd6cf"), ("--akzent", "#a5524b")):
            L.pruefe(var(pg, name) == soll, "hell: %s = %s" % (name, soll), var(pg, name))
        L.pruefe(rgb(stil(pg, "#haupt .b.primaer", "backgroundColor")) == (39, 43, 49), "hell: Hauptknopf dunkel (#272b31)", stil(pg, "#haupt .b.primaer", "backgroundColor"))
        L.pruefe(rgb(stil(pg, "#haupt .b.primaer", "color")) == (253, 252, 250), "hell: Hauptknopf mit heller Schrift (#fdfcfa)", stil(pg, "#haupt .b.primaer", "color"))
        L.pruefe(stil(pg, "#haupt .b.primaer", "borderTopLeftRadius") == "0px", "hell: Hauptknopf eckig", stil(pg, "#haupt .b.primaer", "borderTopLeftRadius"))
        neben = "#haupt .titelzeile .b:not(.primaer)"
        L.pruefe(stil(pg, neben, "backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent"), "hell: Nebenknopf durchsichtig", stil(pg, neben, "backgroundColor"))
        L.pruefe(rgb(stil(pg, neben, "borderTopColor")) == (130, 135, 143), "hell: Nebenknopf mit Linie #82878f", stil(pg, neben, "borderTopColor"))
        L.pruefe(stil(pg, "#haupt .karte", "boxShadow") == "none" and stil(pg, "#haupt .karte", "borderTopLeftRadius") == "0px", "hell: Karten eckig und ohne Schatten", [stil(pg, "#haupt .karte", "boxShadow"), stil(pg, "#haupt .karte", "borderTopLeftRadius")])
        L.pruefe(stil(pg, ".kopf", "borderBottomWidth") == "2px" and rgb(stil(pg, ".kopf", "borderBottomColor")) == (165, 82, 75), "hell: rote Linie (2 px, #a5524b) unter der Kopfzeile", [stil(pg, ".kopf", "borderBottomWidth"), stil(pg, ".kopf", "borderBottomColor")])
        balken = pg.evaluate("getComputedStyle(document.querySelector('.seitenmenue a.aktiv'), '::after').backgroundColor")
        L.pruefe(rgb(balken) == (165, 82, 75) and rgb(stil(pg, ".seitenmenue a.aktiv", "color")) == (39, 43, 49) and stil(pg, ".seitenmenue a.aktiv", "boxShadow") == "none", "hell: aktiver Bereich der Anlage mit Balken (unten, Reiterzeile seit 25.12.2026) statt roter Schrift", [balken, stil(pg, ".seitenmenue a.aktiv", "color")])
        # Knopfvarianten behalten ihre Bedeutung (Vorgabe: aktive Schalter sind in der Akzentfarbe hinterlegt)
        pg.evaluate("""() => { const d = document.createElement('div'); d.id = 't-varianten';
          d.innerHTML = '<button class="b schalter" id="t-an" role="switch" aria-checked="true">an</button><button class="b schalter" id="t-aus" role="switch" aria-checked="false">aus</button>'
            + '<button class="b gruen" id="t-gruen">ok</button><button class="b rot" id="t-rot">nein</button><button class="b mini ohnerand" id="t-ohne">×</button><button class="b gefahr" id="t-gefahr">Löschen</button>';
          // Rund 1,4 s nach dem Laden zeichnet der Abgleich die Seite neu: die Probeknöpfe dann gleich wieder einsetzen (30.12.2026)
          const h = document.querySelector('#haupt'); h.append(d); window.tWache = new MutationObserver(() => { if (!d.isConnected) h.append(d); }); window.tWache.observe(h, { childList: true }); }""")
        L.pruefe(rgb(stil(pg, "#t-an", "backgroundColor")) == (165, 82, 75) and rgb(stil(pg, "#t-an", "color")) == (255, 255, 255), "hell: aktiver Schalter in der Akzentfarbe hinterlegt", [stil(pg, "#t-an", "backgroundColor"), stil(pg, "#t-an", "color")])
        L.pruefe(stil(pg, "#t-aus", "backgroundColor") in ("rgba(0, 0, 0, 0)", "transparent"), "hell: Schalter aus wie ein Nebenknopf", stil(pg, "#t-aus", "backgroundColor"))
        L.pruefe(rgb(stil(pg, "#t-gruen", "backgroundColor")) == rgb(var(pg, "--gruen-h")) and rgb(stil(pg, "#t-rot", "backgroundColor")) == rgb(var(pg, "--rot-h")), "hell: grüne und rote Knöpfe behalten ihre Zustandsfarbe", [stil(pg, "#t-gruen", "backgroundColor"), stil(pg, "#t-rot", "backgroundColor")])
        L.pruefe(stil(pg, "#t-ohne", "borderTopWidth") == "0px", "hell: Knopf ohne Rand bleibt ohne Rand", stil(pg, "#t-ohne", "borderTopWidth"))
        L.pruefe(rgb(stil(pg, "#t-gefahr", "color")) == rgb(var(pg, "--rot")), "hell: Löschen-Knopf bleibt rot beschriftet", stil(pg, "#t-gefahr", "color"))
        pg.evaluate("() => { window.tWache.disconnect(); document.querySelector('#t-varianten').remove(); }")
        seite(pg, "#/einstellungen/darstellung", 'select[data-c="gtDesign"]')
        L.pruefe(rgb(stil(pg, 'select[data-c="gtDesign"]', "backgroundColor")) == (243, 241, 238), "hell: Eingabefelder im Papierton", stil(pg, 'select[data-c="gtDesign"]', "backgroundColor"))
        # Zustandsfarben wie im Standard
        for name, soll in (("--gruen", "#1e7a3c"), ("--gelb", "#8a6400"), ("--rot", "#b3261e")):
            L.pruefe(var(pg, name) == soll, "hell: Zustandsfarbe %s bleibt %s" % (name, soll), var(pg, name))
        for a, bb, t in ((var(pg, "--text"), var(pg, "--flaeche"), "Text auf Fläche"), ("#fdfcfa", "#272b31", "Schrift auf Hauptknopf"), (var(pg, "--akzent"), var(pg, "--flaeche"), "Akzent auf Fläche"), (var(pg, "--mut"), var(pg, "--grund"), "Nebentext auf Hintergrund")):
            L.pruefe(kontrast(a, bb) >= 4.5, "hell: Kontrast %s mindestens 4,5 : 1" % t, round(kontrast(a, bb), 2))

        # --- dunkel fest und dunkel automatisch
        for art in ("fest", "automatisch"):
            if art == "fest":
                wahl(pg, "modus", "dunkel")
            else:
                wahl(pg, "modus", ""); pg.emulate_media(color_scheme="dark")
            seite(pg, "#/anlage/a1", '#haupt .b.primaer')
            for name, soll in (("--grund", "#1a1c1f"), ("--flaeche", "#222529"), ("--text", "#e4e2de"), ("--mut", "#a3a8b0"), ("--linie", "#363a40"), ("--akzent", "#dc9d96")):
                L.pruefe(var(pg, name) == soll, "dunkel (%s): %s = %s" % (art, name, soll), var(pg, name))
            L.pruefe(rgb(stil(pg, "#haupt .b.primaer", "backgroundColor")) == (228, 226, 222) and rgb(stil(pg, "#haupt .b.primaer", "color")) == (34, 37, 41), "dunkel (%s): Hauptknopf hell mit dunkler Schrift" % art, [stil(pg, "#haupt .b.primaer", "backgroundColor"), stil(pg, "#haupt .b.primaer", "color")])
            L.pruefe(var(pg, "--gruen") == "#6cc68a", "dunkel (%s): Zustandsfarbe Grün wie im Standard dunkel" % art, var(pg, "--gruen"))
            for a, bb, t in ((var(pg, "--text"), var(pg, "--flaeche"), "Text auf Fläche"), ("#222529", "#e4e2de", "Schrift auf Hauptknopf"), (var(pg, "--akzent"), var(pg, "--flaeche"), "Akzent auf Fläche")):
                L.pruefe(kontrast(a, bb) >= 4.5, "dunkel (%s): Kontrast %s mindestens 4,5 : 1" % (art, t), round(kontrast(a, bb), 2))
        pg.emulate_media(color_scheme="light"); wahl(pg, "modus", "")

        # --- ausdrücklich gewählte Form hat Vorrang
        wahl(pg, "form", "rund"); seite(pg, "#/anlage/a1", '#haupt .b.primaer')
        L.pruefe(stil(pg, "#haupt .b.primaer", "borderTopLeftRadius") != "0px", "Form „Rund“ hat Vorrang vor dem eckigen Design", stil(pg, "#haupt .b.primaer", "borderTopLeftRadius"))
        wahl(pg, "form", ""); seite(pg, "#/anlage/a1", '#haupt .b.primaer')
        L.pruefe(stil(pg, "#haupt .b.primaer", "borderTopLeftRadius") == "0px", "Form „Wie das Design“ heißt hier eckig", stil(pg, "#haupt .b.primaer", "borderTopLeftRadius"))

        # --- Layout mit dem Design nicht schlechter als im Standard
        for w in (390, 1300):
            pg.set_viewport_size({"width": w, "height": 900}); n = layout(pg)
            L.pruefe(n <= vorher[w], "Layoutprüfung bei %d px mit dem Design ohne neue Befunde" % w, {"standard": vorher[w], "design": n})
        pg.set_viewport_size({"width": 1300, "height": 900})

        # --- die anderen Designs bleiben, wie sie sind
        wahl(pg, "farbe", "marine")
        L.pruefe(var(pg, "--grund") == "#f6f6f4" and var(pg, "--akzent") == "#1d4f91", "Design „Marine“ unverändert", [var(pg, "--grund"), var(pg, "--akzent")])
        wahl(pg, "farbe", ""); seite(pg, "#/anlage/a1", '#haupt .b.primaer')
        L.pruefe(var(pg, "--grund") == "#f6f6f4" and rgb(stil(pg, "#haupt .b.primaer", "backgroundColor")) == (179, 38, 30), "Standarddesign unverändert (Mattrot)", [var(pg, "--grund"), stil(pg, "#haupt .b.primaer", "backgroundColor")])
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
