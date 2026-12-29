"""Browsertest – Geräte wie im Geräteverzeichnis (Entwurf 29.12.2026, Gerätetabelle): Eingabezeile mit gefilterter Auswahl, Prüfpunkte, Netzteil, Vorgang, Handy.
Aufruf: python tests/browser_geraetetabelle.py [anlage|vorgang|wartung|handy]   (BILDER=<Ordner> legt Bilder ab)"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ibn_starten, expect, ibn_zu, technik_frei, ok, warte

L = Lauf("Gerätetabelle")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
BILDER = os.environ.get("BILDER")
LEER = {"objekt": "o1", "typ": "BMA", "name": "BMZ Neubau", "anr": "4800", "netz": []}
GERAETE = [{"id": "gz", "kat": "zentrale", "unterart": "Zentrale", "hersteller": "Hekatron", "typ": "Integral IP MX", "bez": "Brandmelderzentrale", "anz": "1", "haupt": True},
           {"id": "gf", "kat": "fwp", "unterart": "FSD", "hersteller": "KRUSE", "typ": "FSD 3", "bez": "Feuerwehrschlüsseldepot", "anz": "1"}]
U = aufbauen(weitere=[{"id": "a2", "art": "anlage", "basis": 0, "felder": LEER}, {"id": "a3", "art": "anlage", "basis": 0, "felder": {**LEER, "name": "BMZ Bestand", "anr": "4801", "geraeteliste": GERAETE,
             "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Flur", "ring": "1", "melder": [{"nr": 1}]}]}}])


def bild(pg, name):
    if BILDER:
        pg.wait_for_timeout(150); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def eintraege(pg):
    return [x.strip() for x in pg.locator(".gt-auswahl .gt-eintrag b").all_text_contents()]


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.set_default_timeout(8000); technik_frei(pg, "a1", "a2", "a3")
        feld = lambda sp: pg.locator('.gt-neu [data-gt="%s"]' % sp)
        if teil("anlage"):
            pg.goto(U.host + "/#/anlage/a2/technik"); pg.wait_for_selector(".gt-neu")
            R = pg.locator(".unterreiter a").all_text_contents()
            L.pruefe(R[0].startswith("Geräte") and "aktiv" in pg.locator(".unterreiter a").first.get_attribute("class"), "Geräte sind der erste Reiter und zuerst offen", R)
            feld("art").click(); L.pruefe("Zentrale" in eintraege(pg) and pg.locator(".gt-filter").count() == 0, "leere Zeile: alle Arten zur Auswahl", eintraege(pg)[:6])
            bild(pg, "1-pc-art"); feld("art").fill("fsd"); L.pruefe(eintraege(pg)[0].startswith("FSD"), "Tippen grenzt die Arten ein", eintraege(pg)); feld("art").press("Enter")
            L.pruefe("FSD" in feld("art").input_value(), "Enter übernimmt den ersten Treffer", feld("art").input_value())
            feld("art").press("Tab"); H = eintraege(pg)
            L.pruefe(H and pg.locator(".gt-filter").inner_text().startswith("passend zu"), "Hersteller: gefiltert nach der Art, Auswahl offen", H[:6]); bild(pg, "2-pc-hersteller")
            feld("hersteller").fill("kruse"); feld("hersteller").press("Enter"); feld("hersteller").press("Tab")
            T = eintraege(pg); L.pruefe(T and all(x.startswith("FSD") for x in T[:4]) and pg.locator(".gt-auswahl .gt-neben").first.inner_text() == "KRUSE", "Typ: nur FSD, KRUSE zuerst", T[:6]); bild(pg, "3-pc-typ")
            feld("typ").press("ArrowDown"); feld("typ").press("Enter")
            L.pruefe(feld("typ").input_value() == T[0] and feld("bez").input_value() != "", "Typ gewählt: Bezeichnung füllt sich", [feld("typ").input_value(), feld("bez").input_value()])
            feld("typ").press("Enter"); expect(pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile')).to_have_count(1)
            g = hol(pg, "a2")["geraeteliste"][0]
            L.pruefe(g["kat"] == "fwp" and g["unterart"] == "FSD" and g["hersteller"].upper() == "KRUSE" and g["anz"] == "1", "Enter legt das Gerät an", g)
            L.pruefe(pg.evaluate("document.activeElement.dataset.gt") == "art" and feld("typ").input_value() == "", "danach steht der Fokus wieder auf der Art, die Zeile ist leer")
            pg.click(".gt-neu [data-a=gzLeeren]"); feld("typ").fill("ES Line"); T = eintraege(pg); L.pruefe(len(T) > 0, "Typ zuerst: Treffer über alle Arten", T[:5])
            i = pg.evaluate("[...document.querySelectorAll('.gt-auswahl .gt-eintrag')].findIndex(x => /zentrale/i.test(x.textContent))"); pg.locator(".gt-auswahl .gt-eintrag").nth(max(i, 0)).click()
            L.pruefe(feld("art").input_value() != "" and feld("hersteller").input_value() != "", "Typ zuerst: Art und Hersteller folgen", [feld(x).input_value() for x in ("art", "hersteller", "typ", "bez")])
            feld("art").fill("zentrale"); feld("art").press("Enter"); pg.click(".gt-neu [data-a=gzAnlegen]"); expect(pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile')).to_have_count(2)
            a = hol(pg, "a2"); z = next(x for x in a["geraeteliste"] if x["kat"] == "zentrale")
            L.pruefe(z.get("haupt") and a.get("hersteller") == z["hersteller"], "erste Zentrale wird Hauptzentrale, Hersteller geht an die Anlage", [z, a.get("hersteller")])
            L.pruefe([n for n in a["netz"] if n.get("zentrale") == z["id"]], "internes Netzteil der Zentrale ergänzt", a["netz"])
            bild(pg, "4-pc-tabelle")
            L.pruefe(pg.locator('#gt-folgen [data-a=gzArt]').count() > 2 and pg.locator('#gt-folgen [data-a=gzKeine]').count() >= 1, "Karte „Prüfpunkte“: fehlende Geräte und offene Gruppen", pg.locator("#gt-folgen").inner_text())
            pg.click('#gt-folgen [data-a=gzKeine][data-g=signalgeber]'); expect(pg.locator('#gt-folgen [data-g=signalgeber][data-an="1"]')).to_have_count(1); L.pruefe(hol(pg, "a2").get("glk_signalgeber") is True, "„Keine vorhanden“ gemerkt")
            pg.click('#gt-folgen [data-a=gzArt][data-art="fwp/FBF"]'); L.pruefe("FBF" in feld("art").input_value() and pg.locator(".gt-auswahl").count() == 1, "„＋ FBF“ füllt die Eingabezeile und öffnet die Typen")
            pg.keyboard.press("Escape"); L.pruefe(pg.locator(".gt-auswahl").count() == 0, "Escape schließt die Auswahl")
            feld("typ").fill("Eigenbau 1"); feld("typ").press("Enter"); expect(pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile')).to_have_count(3)
            L.pruefe(any(x["typ"] == "Eigenbau 1" and x["unterart"] == "FBF" for x in hol(pg, "a2")["geraeteliste"]), "freier Typ bleibt erlaubt")
            pg.click(".gt-neu [data-a=gzLeeren]"); pg.click(".gt-neu [data-a=gzAnlegen]"); L.pruefe("rot" in pg.locator(".gt-neu .gt-stand").inner_html(), "leere Zeile: Hinweis statt Eintrag", pg.locator(".gt-neu .gt-stand").inner_text())
            feld("art").fill("ÜE"); feld("art").press("Enter"); pg.click("[data-a=glNeu]"); pg.wait_for_selector("dialog[open] #gd-art")
            L.pruefe(pg.eval_on_selector("dialog[open] #f-kat", "e => e.value") == "fwp" and pg.locator("dialog[open] #ue-meldungen").is_visible(), "„Mit Einzelheiten“ nimmt die Eingabe mit"); bild(pg, "5-pc-dialog")
            pg.click("dialog[open] footer [value=ok]"); pg.wait_for_selector("dialog[open]", state="detached"); L.pruefe(hol(pg, "a2").get("ue") is True, "ÜE in der Liste: Anlage hat eine Übertragungseinrichtung")
            zz = pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile', has_text="Hauptzentrale"); zz.locator("[data-a=glBearb]").click(); pg.click("dialog[open] footer [value=weg]"); pg.click("dialog[open] footer [value=ok]"); pg.wait_for_selector("dialog[open]", state="detached")
            L.pruefe(not [n for n in hol(pg, "a2")["netz"] if n.get("zentrale")], "Zentrale gelöscht: leeres internes Netzteil geht mit", hol(pg, "a2")["netz"])
        if teil("vorgang"):
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1"); pid = ibn_starten(pg); ibn_zu(pg, "anlage"); pg.wait_for_selector(".gt-neu")
            L.pruefe(pg.locator("#ia-reiter a").first.inner_text().startswith("Geräte"), "Vorgang: Geräte zuerst")
            n = pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile').count()
            feld("art").fill("FAT"); feld("art").press("Enter"); feld("art").press("Enter"); expect(pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile')).to_have_count(n + 1)
            E = [v for k, v in hol(pg, pid).items() if k.startswith("el_geraeteliste_")]; L.pruefe(any(x.get("unterart") == "FAT" for x in E) and not any(x.get("unterart") == "FAT" for x in hol(pg, "a1").get("geraeteliste") or []), "Vorgang: Gerät liegt im Entwurf, nicht an der Anlage", E)
            pg.click('#gt-folgen [data-a=gzKeine][data-g=signalgeber]'); expect(pg.locator('#gt-folgen [data-g=signalgeber][data-an="1"]')).to_have_count(1); L.pruefe(hol(pg, pid).get("glk_signalgeber") is True and not hol(pg, "a1").get("glk_signalgeber"), "Vorgang: „Keine vorhanden“ im Entwurf"); bild(pg, "6-pc-vorgang")
        if teil("wartung"):
            pg.goto(U.host + "/#/anlage/a3"); pg.click("#an-haupt"); ok(pg); warte(pg, "location.hash.includes('/phase-')"); pid = pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")
            ibn_zu(pg, "punkte"); pg.wait_for_timeout(500)
            E = pg.locator("[data-a=prEinblenden]"); L.pruefe(E.count() > 0, "Wartung: ausgeblendete Prüfpunkte lassen sich einblenden", E.count())
            if E.count():
                pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); bild(pg, "7-pc-wartung"); n = E.count(); E.first.click(); pg.wait_for_timeout(400); L.pruefe(any(k.startswith("pe_") for k in hol(pg, pid)) and pg.locator("[data-a=prAusblenden]").count() == 1, "Prüfpunkt eingeblendet und wieder ausblendbar", [n, E.count()])
            html = pg.evaluate("""async id => { const P = await import('./js/protokoll.js'), S = await import('./js/speicher.js'); return P.pruefungHtml(S.hol(id)); }""", pid)
            L.pruefe(re.search(r"<td>FBF</td><td[^>]*>Nicht vorhanden</td>", html) is not None, "Protokoll: Prüfpunkt des fehlenden Geräts steht als „Nicht vorhanden“")
        if teil("handy"):
            pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(U.host + "/#/anlage/a3/technik"); pg.reload(); pg.wait_for_selector(".sl.gt")
            L.pruefe(not pg.locator(".gt-neu").is_visible() and pg.locator("[data-a=glNeu]").inner_text().strip().endswith("Gerät"), "Handy: Knopf „＋ Gerät“ statt Eingabezeile"); bild(pg, "8-handy-liste")
            pg.click("[data-a=glNeu]"); pg.wait_for_selector("dialog[open] #gd-art"); bild(pg, "9-handy-dialog")
            pg.click("dialog[open] #gd-art"); pg.wait_for_selector(".gt-dialogwahl"); bild(pg, "10-handy-art"); pg.fill("#gt-suche", "FBF"); pg.locator("#gt-treffer .gt-treffer").first.click(); pg.wait_for_selector(".gt-dialogwahl", state="detached")
            pg.click("dialog[open] #gd-typ"); pg.wait_for_selector(".gt-dialogwahl"); L.pruefe("FBF" in pg.locator(".gt-dialogwahl .gt-filter").inner_text(), "Handy: Typen nach der Art gefiltert"); bild(pg, "11-handy-typ")
            h = pg.eval_on_selector_all("#gt-treffer .gt-treffer", "L => Math.min(...L.map(x => x.getBoundingClientRect().height))"); L.pruefe(h >= 44, "Handy: Treffer mindestens 44 px hoch", h)
            pg.locator("#gt-treffer .gt-treffer").first.click(); pg.wait_for_selector(".gt-dialogwahl", state="detached"); bild(pg, "12-handy-gefuellt")
            L.pruefe(pg.input_value("dialog[open] #f-bez") != "" and pg.input_value("dialog[open] #gd-hersteller") != "", "Handy: Hersteller und Bezeichnung folgen dem Typ")
            pg.click("dialog[open] #gd-typ"); pg.wait_for_selector(".gt-dialogwahl"); pg.fill("#gt-suche", "Eigenbau 7"); pg.click("[value=frei]"); pg.wait_for_selector(".gt-dialogwahl", state="detached"); L.pruefe(pg.input_value("dialog[open] #f-typ") == "Eigenbau 7", "Handy: eigener Typ"); pg.fill("dialog[open] #f-bez", "Tableau Eingang")
            pg.click("dialog[open] footer [value=ok]"); pg.wait_for_selector("dialog[open]", state="detached"); G = hol(pg, "a3")["geraeteliste"]; L.pruefe(G[-1]["unterart"] == "FBF" and G[-1]["bez"] == "Tableau Eingang", "Handy: Gerät gespeichert", G[-1])
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts ragt über den Rand")
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
