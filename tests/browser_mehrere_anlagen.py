"""Browsertest (30.12.2026): mehrere Anlagen je Auftrag – beim Anlegen, beim Bearbeiten und in der Übersicht, Schritte je Anlage, Rechte, Handy.
Aufruf: python tests/browser_mehrere_anlagen.py   (BILDER=<Ordner>: zusätzlich Bilder ablegen)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, sync_playwright, expect
from sicherheit_test import PW, req
from browser import starten

L = Lauf("Mehrere Anlagen"); BILDER = os.environ.get("BILDER", "")
satz = lambda i, typ_, **f: {"id": i, "art": typ_, "basis": 0, "felder": f}
U = aufbauen(weitere=(satz("a2", "anlage", objekt="o1", typ="RWA", name="RWA Halle", anr="4712"),
                      satz("k2", "kunde", name="Beispiel AG", nr="1002"), satz("o2", "objekt", name="Lager", kunde="k2"), satz("a3", "anlage", objekt="o2", typ="BMA", name="Lager", anr="5000"),
                      satz("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="A-1", titel="Eine Anlage", datum="2026-12-08", status="Offen", art="sonstiges", techniker="Tom Tech",
                           sch_s1={"art": "ibn", "pos": 1})))
req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
_t = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW["tom"]}, _t)


def bild(pg, name, sel=None):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True)
        if sel: pg.locator(sel).first.scroll_into_view_if_needed()
        pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def zu(pg):
    pg.wait_for_selector("dialog[open]", state="detached")


def nimm(pg, aid):
    """Eintrag im Suchfenster wählen und warten, bis es zu ist"""
    pg.locator('dialog[open] .sw-treffer[value="%s"]' % aid).click(); pg.wait_for_selector("#sw-treffer", state="detached")


schritte = lambda au: sorted((v["pos"], v["art"], v.get("anlage", ""), bool(v.get("vorgang"))) for k, v in au.items() if k.startswith("sch_") and not v.get("weg"))

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---- Anlegen: zwei Anlagen, Schritte je Anlage
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.click('[data-a="auftragNeuGlobal"]'); pg.wait_for_selector("#au-anlageplus")
        pg.click('#au-anlagenwahl [data-a="swWahl"]'); nimm(pg, "a1"); pg.select_option("#f-auart", "erweiterung")
        L.pruefe(pg.locator("[data-scanlage]").count() == 0, "eine Anlage: keine Haken je Anlage")
        pg.click("#au-anlageplus"); pg.wait_for_selector(".sw-treffer")
        T = pg.locator(".sw-treffer").all_inner_texts()
        L.pruefe("gleiches Objekt" in T[0] and "4712" in T[0] and not any("4711" in t for t in T), "Suchfenster: gleiches Objekt oben, gewählte Anlage fehlt", T)
        nimm(pg, "a2"); expect(pg.locator("#au-weitere li")).to_have_count(1); bild(pg, "anlegen-anlagen", "#au-anlagenwahl")
        z = lambda art: pg.locator('#sc-liste .sc-zeile[data-art="%s"]' % art)
        L.pruefe(z("ibn").locator("[data-scanlage]:checked").count() == 2 and z("arbeiten").locator("[data-scanlage]").count() == 0, "Haken je Anlage nur bei Schritten an einer Anlage")
        z("uebergabe").locator('[data-scanlage][value="a2"]').uncheck(); bild(pg, "anlegen-schritte", "#au-schritte")
        z("ibn").locator('[data-scanlage]').nth(0).uncheck(); z("ibn").locator('[data-scanlage]').nth(1).uncheck(); pg.fill("#f-titel", "Zwei Anlagen"); ok(pg)
        expect(pg.locator("dialog[open]")).to_contain_text("mindestens eine Anlage"); L.gut("Schritt ohne Anlage abgelehnt")
        z("ibn").locator('[data-scanlage]').nth(0).check(); z("ibn").locator('[data-scanlage]').nth(1).check(); ok(pg); pg.wait_for_timeout(300); ok(pg); zu(pg)      # zweiter Klick: Rückfrage „Kein Techniker eingetragen“
        neu = pg.evaluate("async () => { const m = await import('./js/speicher.js'); return m.liste('auftrag', a => a.titel === 'Zwei Anlagen')[0].id; }"); au = hol(pg, neu)
        L.pruefe(au["anlagen"] == ["a1", "a2"] and au["anlage"] == "a1", "beide Anlagen gespeichert", au["anlagen"])
        S = [x[1:] for x in schritte(au)]
        L.pruefe(S == [("arbeiten", "", False), ("ibn", "a1", False), ("ibn", "a2", False), ("doku", "", False), ("uebergabe", "a1", True)], "Schritte je Anlage angelegt", S)
        pg.goto(U.host + "/#/auftrag/" + neu); pg.wait_for_selector("#au-phasen")
        A2 = '#au-ablauf .an-anlage[data-anlage="a2"]'; namen = lambda sel: [x.strip() for x in pg.locator(sel).all_text_contents()]
        n = pg.evaluate("[...document.querySelectorAll('#au-ablauf > *')].map(x => x.dataset.anlage || x.dataset.gruppe?.replace(/schritt-(?!abschluss).*/, 'schritt') || x.id)")
        L.pruefe(n == ["uebersicht", "arbeiten", "a1", "a2", "dokumente", "schritt-abschluss", "al-neu"], "Leiste: Anlagen als obere Ebene zwischen Arbeiten und Dokumentation", n); bild(pg, "uebersicht")
        L.pruefe(namen('#au-ablauf .an-anlage[data-anlage="a1"] .al-name') == ["Inbetriebnahme", "Übergabe an den Betreiber"] and namen(A2 + " .al-name") == ["Inbetriebnahme"] and "0 von 2" in pg.inner_text('#au-ablauf .an-anlage[data-anlage="a1"] .an-anl'), "Schritte stehen unter ihrer Anlage, mit Zähler")
        K = lambda k: namen('#au-phasen [data-karte="%s"] tbody a' % k)
        L.pruefe(K("a1") == ["Inbetriebnahme", "Übergabe an den Betreiber"] and K("a2") == ["Inbetriebnahme"] and K("") == ["Arbeiten", "Dokumentation", "Abschluss"] and pg.locator("#au-phasen th", has_text="Anlage").count() == 0, "Übersicht: je Anlage eine Karte, ganzer Auftrag getrennt", (K("a1"), K("a2"), K("")))
        pg.click(A2 + " .an-plus"); L.pruefe(pg.input_value("#vg-anlage") == "a2", "„＋“ in der Leiste belegt die Anlage vor"); pg.keyboard.press("Escape"); zu(pg)
        pg.click(A2 + " .an-anl"); L.pruefe(not pg.locator(A2 + " .al-name").is_visible() and pg.get_attribute(A2 + " .an-anl", "aria-expanded") == "false", "Anlage lässt sich einklappen")
        pg.reload(); pg.wait_for_selector("#au-phasen"); L.pruefe(not pg.locator(A2 + " .al-name").is_visible(), "Klappzustand bleibt gemerkt")
        pg.click('#au-phasen [data-karte="a2"] tbody a'); expect(pg.locator(A2 + ' [aria-current="page"]')).to_be_visible(); L.gut("Schritt aus der Übersicht geöffnet: seine Anlage klappt auf"); bild(pg, "schritt")
        L.pruefe("4712" in pg.title(), "Seitentitel nennt die Anlage", pg.title())
        # ---- vorhandener Auftrag mit einer Anlage: Knopf ohne Aufklappen sichtbar
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-phasen")
        L.pruefe(pg.locator('[data-a="auAnlageNeu"]').is_visible() and not pg.evaluate("document.querySelector('#au-details').open"), "„＋ Anlage“ ohne Aufklappen sichtbar"); bild(pg, "uebersicht-eine")
        pg.click('[data-a="auAnlageNeu"]'); nimm(pg, "a2"); expect(pg.locator("#au-anlagen [data-karte]")).to_have_count(2); au = hol(pg, "au1")
        L.pruefe(au["anlagen"] == ["a1", "a2"] and au["sch_s1"].get("anlage") == "a1", "geplanter Schritt bleibt bei der ersten Anlage", au["sch_s1"])
        pg.click('#au-anlagen [data-karte="a2"] [data-a="auVorgang"]'); L.pruefe(pg.input_value("#vg-anlage") == "a2", "„＋ Schritt“ je Anlage belegt die Anlage vor")
        pg.select_option("#vg-art", "ibn"); ok(pg); zu(pg); L.pruefe([x[1:3] for x in schritte(hol(pg, "au1"))] == [("ibn", "a1"), ("ibn", "a2")], "je Anlage eine Inbetriebnahme")
        # ---- Bearbeiten: dritte Anlage mit Schritt, zweite entfernen (geplanter Schritt entfällt)
        pg.click('#au-inhalt [data-a="auftragBearb"]'); pg.click("#au-anlageplus"); nimm(pg, "a3"); pg.click('[data-alweg="a2"]'); expect(pg.locator("#au-weitere li")).to_have_count(2)
        pg.click(".sc-weitere > summary"); w = pg.locator('#sc-weitere .sc-zeile[data-art="ibn"]'); w.locator("[data-schritt]").check()
        L.pruefe(w.locator("[data-scanlage]").count() == 1, "Ergänzen nur für die Anlage ohne diesen Schritt"); ok(pg); zu(pg); au = hol(pg, "au1")
        L.pruefe(au["anlagen"] == ["a1", "a3"] and [x[1:3] for x in schritte(au)] == [("ibn", "a1"), ("ibn", "a3")], "Bearbeiten: Anlagen und Schritte stimmen", (au["anlagen"], schritte(au)))
        # ---- Anlage mit Vorgang bleibt
        pg.goto(U.host + "/#/auftrag/" + neu); pg.click('#au-anlagen [data-karte="a1"] [data-a="auAnlageWeg"]'); pg.wait_for_timeout(300); L.pruefe(hol(pg, neu)["anlagen"] == ["a1", "a2"], "Anlage mit Vorgang lässt sich nicht entfernen")
        pg.click('#au-anlagen [data-karte="a2"] [data-a="auAnlageWeg"]'); expect(pg.locator("dialog[open]")).to_contain_text("1 geplanter Schritt entfällt"); pg.locator("dialog[open] .b.gefahr, dialog[open] .b.primaer").last.click(); zu(pg)
        L.pruefe(hol(pg, neu)["anlagen"] == ["a1"] and not any(x[2] == "a2" for x in schritte(hol(pg, neu))), "Entfernen nimmt den geplanten Schritt mit")
        # ---- Handy
        pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-phasen"); bild(pg, "handy-uebersicht", "#au-anlagen")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(300); bild(pg, "handy-leiste")
        L.pruefe(pg.evaluate("[...document.querySelectorAll('#au-ablauf .an-anl, #au-ablauf .an-plus')].every(b => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().width >= 44)"), "Handy: Kopf und „＋“ jeder Anlage in Daumengröße")
        AO = "() => [...document.querySelectorAll('#au-ablauf .an-anlage')].filter(b => b.querySelector('.an-schritte').checkVisibility()).map(b => b.dataset.anlage)"
        L.pruefe(pg.evaluate(AO) == [], "Handy: auf der Übersicht sind alle Anlagen in der Leiste zu", pg.evaluate(AO))
        pg.click('#au-ablauf .an-anlage[data-anlage="a3"] .an-anl'); L.pruefe(pg.evaluate(AO) == ["a3"], "Handy: Anlage lässt sich von Hand aufklappen", pg.evaluate(AO))
        pg.keyboard.press("Escape"); pg.click('#au-phasen [data-karte="a1"] tbody a'); expect(pg.locator("#an-handy small")).to_contain_text("4711"); expect(pg.locator("#wechsel .wz-vor")).to_contain_text("5000: "); L.gut("Handy: Zeile oben nennt die Anlage, „weiter“ die nächste"); bild(pg, "handy-schritt")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(300); L.pruefe(pg.evaluate(AO) == ["a1"], "Handy: im Schritt ist nur seine Anlage offen", pg.evaluate(AO)); bild(pg, "handy-leiste-schritt"); pg.keyboard.press("Escape")
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-phasen")
        breit = "document.documentElement.scrollWidth <= innerWidth"; L.pruefe(pg.evaluate(breit) and pg.locator('[data-a="auAnlageNeu"]').is_visible(), "Handy: Knopf sichtbar, nichts ragt hinaus")
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.click('[data-a="auftragNeuGlobal"]'); pg.click("#au-anlageplus"); nimm(pg, "a1"); pg.click("#au-anlageplus"); nimm(pg, "a2"); pg.select_option("#f-auart", "neuanlage")
        L.pruefe(pg.input_value("#au-anlage") == "a1" and pg.locator("#au-weitere li").count() == 1, "erste Wahl über „Weitere Anlage“ füllt das Pflichtfeld"); bild(pg, "handy-anlegen", "#au-anlagenwahl"); bild(pg, "handy-schritte", "#au-schritte")
        L.pruefe(pg.evaluate("[...document.querySelectorAll('#sc-liste .sc-zeile')].every(z => z.querySelector('.sc-knoepfe').getBoundingClientRect().top < z.querySelector('.check').getBoundingClientRect().bottom)"), "Handy: Pfeile stehen neben dem Namen des Schritts")
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); return [...d.querySelectorAll('#au-anlagenwahl *, #au-schritte *')].every(x => x.getBoundingClientRect().right <= d.getBoundingClientRect().right + 1); })()"), "Handy: Dialog läuft nicht über")
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); await m.abgleich(); }")      # Gesammeltes senden, bevor der Browser schließt
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler); b.close()
        # ---- Techniker ohne „Aufträge anlegen und ändern“: der Server lehnt ab, deshalb kein Knopf
        b = starten(p); pg = b.new_page(viewport={"width": 1300, "height": 950})
        pg.goto(U.host); pg.fill("#f-login", "tom"); pg.fill("#f-passwort", PW["tom"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
        pg.goto(U.host + "/#/auftrag/au1"); pg.wait_for_selector("#au-anlagen [data-karte]", timeout=20000)
        L.pruefe(pg.locator('[data-a="auAnlageNeu"], [data-a="auAnlageWeg"]').count() == 0, "Techniker ohne Recht sieht die Anlagen, aber keine Knöpfe"); b.close()
finally:
    U.ende()
L.ende()
