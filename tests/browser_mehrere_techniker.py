"""Browsertest (29.12.2026): mehrere Techniker je Auftrag und je Anlage, Hauptzuständiger, Buchen und Ausweisen je Anlage.
Aufruf: python tests/browser_mehrere_techniker.py   (BILDER=<Ordner>: zusätzlich Bilder ablegen)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, daten_auf, aufbauen, browser, hol, liste, ok, sync_playwright, expect
from sicherheit_test import PW, req

L = Lauf("Mehrere Techniker"); BILDER = os.environ.get("BILDER", "")
satz = lambda i, art, **f: {"id": i, "art": art, "basis": 0, "felder": f}
U = aufbauen(weitere=(satz("a2", "anlage", objekt="o1", typ="RWA", name="RWA Halle", anr="4712"),
                      satz("au1", "auftrag", anlage="a1", anlagen=["a1", "a2"], nummer="A-300", titel="Zwei Anlagen", datum="2026-12-08", status="Offen", techniker="Ada Admin",
                           positionen=[{"pid": "p1", "anz": "40", "einheit": "Stk.", "artikel": "Rauchmelder"}])))


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def zu(pg):
    pg.wait_for_selector("dialog[open]", state="detached")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        geh = lambda r, w: (pg.goto(U.host + "/#/auftrag/au1" + r), pg.wait_for_selector(w))
        # ---- Auftrag: zweiter Techniker, Hauptzuständiger
        geh("", "#au-auftragsdaten"); daten_auf(pg); pg.click('#au-inhalt [data-a="auftragBearb"]'); pg.wait_for_selector("#f-techniker")
        L.pruefe(pg.input_value("#f-techniker") == "Ada Admin", "vorhandener Techniker steht in der ersten Zeile")
        pg.click("[data-zuwplus]"); pg.locator("[data-zuwname]").nth(1).fill("Tom Tech"); pg.locator("[data-zuwhaupt]").nth(1).click()
        L.pruefe(pg.locator('[data-zuwhaupt][aria-pressed="true"]').count() == 1, "ein Hauptzuständiger")
        pg.locator(".zuw").scroll_into_view_if_needed(); bild(pg, "auftrag-dialog")
        ok(pg); zu(pg); au = hol(pg, "au1")
        L.pruefe(au["techniker"] == ["Ada Admin", "Tom Tech"] and au["hauptzustaendig"] == "Tom Tech", "Techniker und Hauptzuständiger gespeichert", au.get("techniker"))
        expect(pg.locator("#au-techniker")).to_contain_text("Tom Tech (hauptzuständig), Ada Admin"); L.gut("Übersicht nennt beide")
        # ---- je Anlage
        pg.click('#au-anlagen [data-karte="a2"] [data-a="auAnlageTechniker"]'); pg.fill("#at-techniker", "Ada Admin"); pg.click("dialog[open] [data-zuwhaupt]"); ok(pg); zu(pg)
        L.pruefe(hol(pg, "au1").get("at_a2") == {"anlage": "a2", "techniker": ["Ada Admin"], "haupt": "Ada Admin"}, "Techniker der Anlage gespeichert", hol(pg, "au1").get("at_a2"))
        expect(pg.locator('#au-anlagen [data-karte="a2"]')).to_contain_text("hauptzuständig"); pg.locator("#au-anlagen").scroll_into_view_if_needed(); bild(pg, "uebersicht-anlagen")
        # ---- Stunden: Vorbelegung, eine Zeile je Tag, Techniker und Anlage
        geh("/zeiten", "#au-stunden")
        for anl, std in (("a2", "3"), ("a1", "4"), ("-", "1")):
            pg.click('[data-a="buStunde"]')
            if anl == "a2":
                L.pruefe(pg.input_value("#bs-anlage") == "a2", "eigene Anlage vorbelegt")
            pg.select_option("#bs-anlage", anl); pg.fill("#bs-std", std); ok(pg); zu(pg)
        S = [x for x in liste(pg, "buchung")]
        L.pruefe(sorted((x["anlage"], bool(x.get("ohneAnlage")), x["std"]) for x in S) == [("a1", False, 4), ("a1", True, 1), ("a2", False, 3)], "drei Zeilen am selben Tag: zwei Anlagen und ganzer Auftrag", S)
        pg.click('[data-a="buStunde"]'); pg.select_option("#bs-anlage", "a2"); pg.fill("#bs-std", "2"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("an dieser Anlage schon eine Zeile"); L.gut("zweite Zeile an derselben Anlage abgelehnt"); pg.keyboard.press("Escape"); zu(pg)
        # ---- Verbuchen: Ada nur an a2
        z = lambda t: pg.locator("#au-stundenliste tbody tr", has_text=t).locator('[data-c="buNachweis"]')
        L.pruefe(z("ganzer Auftrag").is_disabled() and pg.locator('#au-stundenliste [data-c="buNachweis"]:not([disabled])').count() == 1, "Haken nur an der Anlage frei, für die Ada hauptzuständig ist")
        pg.locator('#au-stundenliste [data-c="buNachweis"]:not([disabled])').check(); pg.wait_for_timeout(400)
        L.pruefe([x["anlage"] for x in liste(pg, "buchung") if x["nachweis"] == "nachgewiesen"] == ["a2"], "Ada verbucht die Stunden an a2")
        expect(pg.locator("#au-haupt")).to_contain_text("Tom Tech (ganzer Auftrag)"); bild(pg, "zeiten")
        # ---- Filter nach Anlage
        pg.select_option("#au-phasenfilter select", "anlage-a2"); expect(pg.locator("#au-stundenliste tbody tr")).to_have_count(1); L.gut("Zeiten nach Anlage gefiltert")
        pg.select_option("#au-phasenfilter select", "anlage-"); expect(pg.locator("#au-stundenliste tbody tr")).to_have_count(1); L.gut("Zeiten des ganzen Auftrags ohne Anlage")
        geh("/material/anlage-a2", "#au-material"); pg.click('[data-a="buLieferung"]:not([data-rueck])')
        L.pruefe(pg.input_value("#bl-anlage") == "a2", "Material: gefilterte Anlage vorbelegt"); pg.select_option("#bl-pid", "p1"); pg.fill("#bl-menge", "12"); ok(pg); zu(pg)
        geh("/aufgaben/anlage-a1", "#ph-aufgaben"); pg.click('[data-a="agNeu"]'); pg.fill("#ag-titel", "Sockel tauschen"); ok(pg); zu(pg)
        g = liste(pg, "aufgabe")[0]; L.pruefe(g["anlage"] == "a1" and not g.get("ohneAnlage"), "Aufgabe an der gefilterten Anlage", g)
        geh("/bericht/anlage-a2", "#au-bericht"); pg.click('[data-a="auBerichtNeu"]'); pg.fill("#be-text", "Motoren geprüft"); ok(pg); zu(pg)
        expect(pg.locator("#au-berichtliste")).to_contain_text("Motoren geprüft"); L.gut("Bericht je Anlage")
        # ---- Je Anlage
        pg.click('.auftragsnav a[data-reiter="anlagen"]'); pg.wait_for_selector("#ja-liste")
        t = pg.locator("#ja-liste .sl-kopf").all_inner_texts()
        L.pruefe(len(t) == 3 and "4 h" in t[0] and "3 h" in t[1] and "1 h" in t[2], "Je Anlage: zwei Anlagen und ganzer Auftrag", t)
        pg.click('#ja-liste [data-anlage="a2"] .sl-kopf'); expect(pg.locator('#ja-liste [data-anlage="a2"] .sl-mehr')).to_contain_text("Rauchmelder"); expect(pg.locator("#ja-summe")).to_contain_text("8 h"); L.gut("Material je Anlage, Summe des Auftrags")
        bild(pg, "je-anlage"); pg.click('.titelzeile > [data-a="jaDruck"]:not([data-eine])'); fr = pg.frame_locator("dialog[open] iframe.protokoll")
        expect(fr.locator("body")).to_contain_text("Motoren geprüft"); expect(fr.locator("body")).to_contain_text("Summe: 8 h"); L.gut("Druckansicht mit Stunden, Material, Bericht"); pg.wait_for_timeout(300); bild(pg, "druck"); pg.keyboard.press("Escape"); zu(pg)
        # ---- Handy
        pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(500); bild(pg, "handy-je-anlage")
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: Seite nicht breiter als der Bildschirm")
        geh("", "#au-auftragsdaten"); daten_auf(pg); pg.locator('#au-inhalt [data-a="auftragBearb"]').first.click(); pg.wait_for_selector("#f-techniker"); pg.locator(".zuw").scroll_into_view_if_needed(); bild(pg, "handy-dialog")
        h = pg.locator(".zuw-zeile button").first.bounding_box()["height"]; L.pruefe(h >= 44, "Handy: Schalter mindestens 44 px hoch", h)
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('.zuw').getBoundingClientRect(); return [...document.querySelectorAll('.zuw-zeile')].every(z => z.getBoundingClientRect().right <= d.right + 1); })()"), "Handy: Technikerzeile passt in den Dialog")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
