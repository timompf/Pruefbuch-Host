"""Browsertest – Geräte mit Typ (Liste vom 14.12.2026, Paket D): in der IBN und in der Anlagentechnik.
Aufruf: python tests/browser_geraete.py [anlegen]   (Teile weitergabe, steuervorschlag, modulnetz folgen mit D4/E)"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, warte, ibn_starten, expect

L = Lauf("Geräte")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
# vorhandener Eintrag aus der Zeit vor Paket D (ohne kat) → gilt als „sonstige“
U = aufbauen(anlage={"geraeteliste": [{"id": "galt", "anz": "1", "bez": "Altgerät <b>fett</b>", "hersteller": "Esser", "typ": "X-1"}]})
sichtbar = lambda pg, sel: pg.evaluate("s => { const e = document.querySelector(s); const l = e && e.closest('label'); return !!e && !!l && !l.hidden && l.offsetParent !== null; }", sel)
optionen = lambda pg, sel: pg.evaluate("s => [...document.querySelectorAll(s + ' option')].map(o => [o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '', o.value, o.textContent])", sel)
eintraege = lambda pg, pid, liste: [v for k, v in hol(pg, pid).items() if k.startswith("el_%s_" % liste) and v and not v.get("weg")]
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if teil("anlegen"):
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg)
            pg.click('[data-reiter="anlage"]'); pg.wait_for_selector("#ia-reiter")
            R = pg.locator("#ia-reiter a").all_inner_texts()
            L.pruefe("Geräte" in R and "Zusätzliche Komponenten" not in R, "Unterreiter „Geräte“ statt „Zusätzliche Komponenten“", R)
            pg.click('#ia-reiter [data-r="geraeteliste"]'); pg.wait_for_selector('[data-a="iaListeNeu"][data-l="geraeteliste"]')
            # FSD von Hekatron
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(not sichtbar(pg, "dialog[open] #f-unterart") and not sichtbar(pg, "dialog[open] #f-alsSteuer"), "ohne Kategorie fwp/modul: keine Unterart, kein Häkchen „als Steuergruppe“")
            pg.select_option("dialog[open] #f-kat", "fwp")
            L.pruefe(sichtbar(pg, "dialog[open] #f-unterart") and not sichtbar(pg, "dialog[open] #f-alsSteuer"), "Kategorie Feuerwehrperipherie: Unterart erscheint")
            ua = [o[1] for o in optionen(pg, "dialog[open] #f-unterart")]
            L.pruefe(all(x in ua for x in ("FAT", "FBF", "FIBS", "FSD", "SDA", "FSD-Heizung", "FSE", "ÜE", "Laufkartendepot", "FGB")), "Unterarten der Feuerwehrperipherie", ua)
            pg.select_option("dialog[open] #f-unterart", "FSD")
            L.pruefe("Hekatron" in [o[1] for o in optionen(pg, "dialog[open] #f-hersteller")] and "KRUSE" in [o[1] for o in optionen(pg, "dialog[open] #f-hersteller")], "Herstellerliste mit Marken und unabhängigen Herstellern")
            pg.select_option("dialog[open] #f-hersteller", "Hekatron")
            o = optionen(pg, "dialog[open] #f-typ")
            eigen = [x for x in o if x[0] == "Hekatron"]; fremd = [x for x in o if x[0] == "andere Hersteller"]
            L.pruefe(eigen and all("FSD basic" in x[2] for x in eigen), "Typauswahl: FSD-Typen von Hekatron", o)
            L.pruefe(any("KRUSE" in x[2] for x in fremd) and not any("Esser" in x[2] for x in fremd), "unter „andere Hersteller“ KRUSE (nicht Esser)", fremd)
            L.pruefe(any(x[1].startswith("\u0001") for x in o), "„anderer Wert …“ wählbar")
            L.pruefe(o.index(eigen[0]) < o.index(fremd[0]), "Marke vor den anderen Herstellern")
            pg.select_option("dialog[open] #f-typ", "FSD basic PZ")
            L.pruefe(pg.input_value("dialog[open] #f-vds") == "G 103133", "VdS-Nr. aus dem Typ vorbelegt", pg.input_value("dialog[open] #f-vds"))
            L.pruefe(pg.input_value("dialog[open] #f-bez") == "Schlüsseldepot Kruse (Profilzylinder)", "Bezeichnung aus dem Typ vorbelegt", pg.input_value("dialog[open] #f-bez"))
            pg.fill("dialog[open] #f-anz", "1"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            g = eintraege(pg, pid, "geraeteliste")
            L.pruefe(len(g) == 1 and g[0]["kat"] == "fwp" and g[0]["unterart"] == "FSD" and g[0]["hersteller"] == "Hekatron" and g[0]["typ"] == "FSD basic PZ" and g[0]["vds"] == "G 103133" and not g[0].get("alsSteuer"), "FSD im Entwurf gespeichert (el_geraeteliste_<id>)", g)
            # Typ eines anderen Herstellers: dessen Name kommt in das Feld Hersteller (das Gerät stammt von ihm)
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.select_option("dialog[open] #f-kat", "fwp"); pg.select_option("dialog[open] #f-unterart", "FSD"); pg.select_option("dialog[open] #f-hersteller", "Hertek")
            ix = [i for i, x in enumerate(optionen(pg, "dialog[open] #f-typ")) if x[0] == "andere Hersteller" and x[2].startswith("KRUSE FSD basic –")][0]
            pg.select_option("dialog[open] #f-typ", index=ix)
            L.pruefe(pg.input_value("dialog[open] #f-hersteller") == "KRUSE" and pg.input_value("dialog[open] #f-vds") == "G 103133", "Typ unter „andere Hersteller“ gewählt: Hersteller KRUSE, VdS vorbelegt", pg.input_value("dialog[open] #f-hersteller"))
            pg.click("dialog[open] [data-zu]")
            # vorbelegte Bezeichnung wird nicht überschrieben
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.select_option("dialog[open] #f-kat", "modul")
            L.pruefe(sichtbar(pg, "dialog[open] #f-alsSteuer") and not sichtbar(pg, "dialog[open] #f-unterart"), "Kategorie Modul: Häkchen „als Steuergruppe anlegen“, keine Unterart")
            pg.select_option("dialog[open] #f-hersteller", "Esser")
            mo = [x for x in optionen(pg, "dialog[open] #f-typ") if x[1] and not x[1].startswith("\u0001")]
            L.pruefe(mo and not any(x[0] == "andere Hersteller" for x in mo), "Module: nur Typen der Marke (keine anderen Hersteller)", mo[:3])
            pg.fill("dialog[open] #f-bez", "Koppler Lüftung"); pg.select_option("dialog[open] #f-typ", mo[0][1])
            L.pruefe(pg.input_value("dialog[open] #f-bez") == "Koppler Lüftung", "eigene Bezeichnung bleibt bei Typwahl stehen")
            pg.check("dialog[open] #f-alsSteuer"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            m = [x for x in eintraege(pg, pid, "geraeteliste") if x.get("kat") == "modul"]
            L.pruefe(len(m) == 1 and m[0]["alsSteuer"] is True and m[0]["typ"] == mo[0][1] and not m[0].get("unterart"), "Modul mit alsSteuer gespeichert", m)
            # Bearbeiten: Werte und Sichtbarkeit wie gespeichert
            pg.click('table[data-liste="geraeteliste"] [data-a="iaListeBearb"] >> nth=0'); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(pg.input_value("dialog[open] #f-kat") == "fwp" and sichtbar(pg, "dialog[open] #f-unterart") and pg.input_value("dialog[open] #f-typ") == "FSD basic PZ", "Bearbeiten: Kategorie, Unterart und Typ vorbelegt")
            pg.click("dialog[open] [data-zu]")
            # Netzteil mit Hersteller Hertek
            pg.click('#ia-reiter [data-r="netz"]'); pg.click('[data-a="iaListeNeu"][data-l="netz"]'); pg.wait_for_selector("dialog[open] #f-hersteller")
            pg.fill("dialog[open] #f-ort", "UV Keller"); pg.select_option("dialog[open] #f-hersteller", "Hertek")
            nt = [x[1] for x in optionen(pg, "dialog[open] #f-typ")]
            L.pruefe("BNW562" in nt and not any("FSD" in x for x in nt), "Netzteil: Typ BNW562 wählbar (nur Netzteile)", nt)
            pg.select_option("dialog[open] #f-typ", "BNW562"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            n = eintraege(pg, pid, "netz")
            L.pruefe(len(n) == 1 and n[0]["hersteller"] == "Hertek" and n[0]["typ"] == "BNW562", "Netzteil mit Hersteller und Typ im Entwurf", n)
            # Abschluss: Geräte in die Anlage
            pg.click('[data-reiter="abschluss"]'); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
            pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "document.querySelector('iframe.protokoll')", 10000)
            a = hol(pg, "a1")
            L.pruefe(any(x.get("typ") == "FSD basic PZ" and x.get("kat") == "fwp" for x in a.get("geraeteliste", [])), "nach Abschluss: FSD in a.geraeteliste", a.get("geraeteliste"))
            L.pruefe(any(x.get("typ") == "BNW562" and x.get("hersteller") == "Hertek" for x in a.get("netz", [])), "nach Abschluss: Netzteil mit Typ in a.netz", a.get("netz"))
            pg.goto(U.host + "/#/anlage/a1/technik/geraeteliste"); pg.wait_for_selector('[data-a="glNeu"]')
            t = pg.inner_text("#haupt table.liste")
            L.pruefe("FSD basic PZ" in t and "Hekatron" in t and "G 103133" in t and "Feuerwehrperipherie" in t and "FSD" in t, "Anlagentechnik › Geräteaufstellung zeigt das FSD mit Kategorie", t)
            L.pruefe("Altgerät <b>fett</b>" in t and "Sonstige" in t, "Eintrag ohne Kategorie erscheint als „Sonstige“, maskiert", t)
            L.pruefe(pg.locator("#haupt table.liste thead th").all_inner_texts().count("als Steuergruppe anlegen") == 0, "Häkchen ist keine Spalte der Aufstellung")
            # Bearbeiten in der Anlagentechnik: Altgerät → kat „sonstige“; Hersteller/Typ-Auswahl wie in der IBN
            i = [x["id"] for x in hol(pg, "a1")["geraeteliste"]].index("galt")
            pg.click('[data-a="glBearb"][data-i="%d"]' % i); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(pg.input_value("dialog[open] #f-kat") == "sonstige" and pg.input_value("dialog[open] #f-typ") == "X-1", "Altgerät: Kategorie „Sonstige“, alter Typ bleibt", [pg.input_value("dialog[open] #f-kat"), pg.input_value("dialog[open] #f-typ")])
            pg.select_option("dialog[open] #f-kat", "fwp"); pg.select_option("dialog[open] #f-unterart", "ÜE"); pg.select_option("dialog[open] #f-hersteller", "Hekatron")
            ue = [x for x in optionen(pg, "dialog[open] #f-typ") if x[0] == "Hekatron"]
            L.pruefe(len(ue) == 4 and not any("FSD" in x[2] for x in ue), "Typliste folgt Kategorie und Unterart (vier ÜE von Hekatron)", ue)
            pg.click("dialog[open] [data-zu]")
            # neues Gerät direkt in der Anlagentechnik
            pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.fill("dialog[open] #f-bez", "Brandmelderzentrale"); pg.select_option("dialog[open] #f-hersteller", "Esser"); ok(pg)
            warte(pg, "!document.querySelector('dialog[open]')")
            neu = [x for x in hol(pg, "a1")["geraeteliste"] if x.get("bez") == "Brandmelderzentrale"]
            L.pruefe(len(neu) == 1 and neu[0]["kat"] == "sonstige" and neu[0]["hersteller"] == "Esser" and neu[0]["alsSteuer"] is False, "Anlagentechnik: neues Gerät gespeichert (Kategorie „Sonstige“)", neu)
            pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector('[data-a="netzNeu"]')
            L.pruefe("BNW562" in pg.inner_text("#haupt"), "Anlagentechnik › Netzteile zeigt den Typ")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
