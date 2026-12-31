"""Browsertest (30.12.2026): falsch angelegte Schritte im Auftrag löschen – geplant, mit Inhalt, Prüfung, gesperrt, im Dialog „Bearbeiten“, Rechte, Handy.
Aufruf: python tests/browser_schritt_loeschen.py   (BILDER=<Ordner>: zusätzlich Bilder ablegen)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, ok, sync_playwright, expect
from sicherheit_test import PW, req
from browser import starten

L = Lauf("Schritt löschen"); BILDER = os.environ.get("BILDER", "")
satz = lambda i, typ_, **f: {"id": i, "art": typ_, "basis": 0, "felder": f}
einsatz = lambda i, art, **f: satz(i, "einsatz", **dict(dict(anlage="a1", auftrag="au1", art=art, titel=art.capitalize(), datum="2026-12-29", status="offen", techniker="Tom Tech"), **f))
zeit = {"datum": "2026-12-29", "von": "08:00", "bis": "10:00", "techniker": "Tom Tech"}
U = aufbauen(weitere=(
    satz("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="A-1", titel="Umbau", datum="2026-12-08", status="Offen", art="sonstiges", techniker="Tom Tech",
         sch_s0={"art": "arbeiten", "pos": 1}, sch_s1={"art": "instandsetzung", "pos": 2, "vorgang": "e1"}, sch_s2={"art": "ibn", "pos": 3}, sch_s3={"art": "unterweisung", "pos": 4, "vorgang": "e3"},
         sch_s4={"art": "uebergabe", "pos": 5, "vorgang": "e4"}, sch_s5={"art": "abnahme", "pos": 6, "vorgang": "gibtsnicht"}, sch_s6={"art": "stoerung", "pos": 7, "vorgang": "e6"}, sch_s7={"art": "meldertausch", "pos": 8},
         vo_z1=dict(zeit, vorgang="e1"), no_n1={"id": "n1", "art": "intern", "text": "Schlüssel beim Pförtner", "ts": "2026-12-29 09:00:00", "schritt": "e1"}),
    einsatz("e1", "instandsetzung", arbeiten="Melder getauscht"), einsatz("e3", "unterweisung"), einsatz("e4", "uebergabe", status="abgeschlossen", protokoll="<p>x</p>"), einsatz("e6", "stoerung"),
    einsatz("e7", "instandsetzung", titel="Vom Techniker"), satz("p2", "pruefung", anlage="a1", auftrag="au1", art="Inbetriebnahme", datum="2026-12-29", status="laufend"),
    satz("b1", "buchung", auftrag="au1", vorgang="e1", anlage="a1", typ="stunde", datum="2026-12-29", techniker="Tom Tech", std=2, nachweis="offen"),
    satz("g1", "aufgabe", auftrag="au1", vorgang="e1", anlage="a1", titel="Rest prüfen", erledigt=False),
    satz("t1", "termin", anlage="a1", auftrag="au1", vorgang="e1", art="Instandsetzung", datum="2027-01-12", techniker="Tom Tech"),
    satz("m1", "mangel", anlage="a1", vorgang="e1", text="Sockel lose", status="offen", datum="2026-12-29"),
    satz("d1", "dokument", anlage="a1", auftrag="au1", vorgang="e6", pruefung="", art="abnahme", titel="Bericht", bloecke=[], von="Ada Admin"),
    satz("ai", "auftrag", anlage="a1", nummer="IA-1", intern=True, titel="Störung", datum="2026-12-29", status="Offen", techniker="Tom Tech"), einsatz("e8", "stoerung", auftrag="ai")))
req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A)
_t = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW["tom"]}, _t)


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def zu(pg):
    pg.wait_for_selector("dialog[open]", state="detached"); pg.wait_for_timeout(300)


def auf(pg, weg, sel=".phasenkopf"):
    pg.goto(U.host + "/#/" + weg); pg.wait_for_selector(sel); pg.wait_for_timeout(300)


def menue(pg):
    pg.locator(".phasenkopf details.mehr.punkte:has([data-a=scWeg]) > summary").click(); pg.click(".phasenkopf [data-a=scWeg]")


server = lambda i: U.hol(U.host, U.A, i)
kette = lambda pg: [x.strip() for x in pg.locator("#au-phasen tbody td:first-child a").all_inner_texts()]
abgleich = lambda pg: pg.evaluate("async () => (await import('./js/speicher.js')).abgleich()")

try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.evaluate("""async () => { const m = await import('./js/speicher.js'); await m.dateiAblegen({ anlage: 'a1', name: 'typenschild.txt', kat: 'Sonstiges', bezug: 'vorgang:e1', blob: new Blob(['x'], { type: 'text/plain' }) }); }""")
        # ---- Schritt mit Inhalt: Rückfrage nennt, was bleibt; Abbrechen ändert nichts
        auf(pg, "auftrag/au1/phase-e1/bericht"); L.pruefe(not pg.is_visible("[data-a=scWeg]"), "„Schritt löschen“ liegt unter „⋯“"); menue(pg)
        d = pg.get_by_role("dialog", name="Schritt löschen"); expect(d).to_be_visible(); t = d.inner_text(); bild(pg, "1-rueckfrage-pc")
        L.pruefe(all(x in t for x in ("Instandsetzung", "Papierkorb", "1 Buchung", "1 Zeit vor Ort", "1 Aufgabe", "1 Termin", "1 Notiz", "1 Anhang", "1 Mangel")), "Rückfrage nennt, was gelöscht wird und was bleibt", t)
        d.get_by_role("button", name="Abbrechen").click(); zu(pg); L.pruefe(hol(pg, "e1") is not None, "Abbrechen: nichts gelöscht")
        menue(pg); d.get_by_role("button", name="Löschen", exact=True).click(); zu(pg); pg.wait_for_selector("#au-phasen")
        L.pruefe(pg.evaluate("location.hash") == "#/auftrag/au1", "danach zurück in der Übersicht des Auftrags", pg.evaluate("location.hash"))
        abgleich(pg); pg.wait_for_timeout(500); au = server("au1")["d"]
        L.pruefe(server("e1")["weg"] and au["sch_s1"].get("weg") is True, "Vorgang und Schritt am Server gelöscht", au["sch_s1"])
        L.pruefe(au["vo_z1"] == zeit and "schritt" not in au["no_n1"] and au["no_n1"]["text"] == "Schlüssel beim Pförtner", "Zeit und interne Notiz bleiben am Auftrag", (au["vo_z1"], au["no_n1"]))
        L.pruefe(all(not server(i)["weg"] and not server(i)["d"].get("vorgang") and server(i)["d"].get("auftrag") == "au1" for i in ("b1", "g1", "t1")), "Buchung, Aufgabe, Termin bleiben am Auftrag", [server(i) for i in ("b1", "g1", "t1")])
        L.pruefe(not server("m1")["weg"] and server("m1")["d"]["status"] == "offen" and not server("m1")["d"].get("vorgang"), "Mangel bleibt offen an der Anlage")
        D = req(U.host, "/api/dateien?bezug=auftrag:au1", None, U.A)[1]["liste"]; L.pruefe([x["name"] for x in D] == ["typenschild.txt"], "Anhang hängt jetzt am Auftrag", D)
        # ---- laufende Inbetriebnahme: Prüfung und ihr Schritt gehen gemeinsam
        auf(pg, "auftrag/au1/phase-p2"); menue(pg); d = pg.get_by_role("dialog", name="Schritt löschen"); expect(d).to_contain_text("Inbetriebnahme"); ok(pg); zu(pg)
        L.pruefe("Inbetriebnahme" not in kette(pg) and hol(pg, "au1")["sch_s2"].get("weg") is True, "laufende Inbetriebnahme samt Schritt gelöscht", kette(pg))
        # ---- geplanter Schritt ohne Vorgang
        auf(pg, "auftrag/au1/schritt-s7", "#au-schritt"); pg.click("#au-schritt details.mehr > summary"); bild(pg, "2-geplant-pc"); pg.click("#au-schritt [data-a=scWeg]"); pg.wait_for_selector("dialog[open]")
        L.pruefe("Papierkorb" not in pg.inner_text("dialog[open]"), "geplant, ohne Vorgang: kein Papierkorb in der Rückfrage"); ok(pg); zu(pg); L.pruefe("Meldertausch" not in kette(pg), "geplanter Schritt gelöscht", kette(pg))
        # ---- Schritt, dessen Vorgang schon fehlt
        auf(pg, "auftrag/au1/schritt-s5", "#au-schritt"); pg.click("#au-schritt [data-a=scWeg]"); pg.wait_for_selector("dialog[open]"); ok(pg); zu(pg); L.pruefe(hol(pg, "au1")["sch_s5"].get("weg") is True, "Schritt ohne erreichbaren Vorgang entfernt")
        # ---- gesperrt: abgeschlossen, Dokumente
        auf(pg, "auftrag/au1/phase-e4"); L.pruefe(pg.locator(".phasenkopf [data-a=scWeg]").count() == 0, "abgeschlossener Schritt: nicht löschbar")
        auf(pg, "auftrag/au1/phase-e6"); menue(pg); pg.wait_for_timeout(600); L.pruefe(pg.locator("dialog[open]").count() == 0 and "Dokument" in pg.inner_text("body") and hol(pg, "e6") is not None, "Dokument im Schritt: Meldung statt Rückfrage")
        # ---- Auftrag bearbeiten: Haken weg löscht den Schritt wirklich
        auf(pg, "auftrag/au1", '[data-a="auftragBearb"]'); pg.locator('[data-a="auftragBearb"]').first.click(); z = lambda a: pg.locator('dialog[open] #sc-liste .sc-zeile[data-art="%s"] [data-schritt]' % a); z("unterweisung").wait_for()
        L.pruefe(z("uebergabe").is_disabled(), "Bearbeiten: abgeschlossener Schritt lässt sich nicht abhaken")
        z("stoerung").click(); expect(z("stoerung")).to_be_checked(); expect(pg.locator("dialog[open] form > .fehler")).to_contain_text("Dokument"); L.gut("Bearbeiten: Schritt mit Dokument bleibt angehakt, der Grund steht im Fenster"); bild(pg, "3-gesperrt-pc")
        z("unterweisung").click(); d = pg.get_by_role("dialog", name="Schritt löschen"); d.get_by_role("button", name="Löschen", exact=True).click(); expect(z("unterweisung")).not_to_be_checked(); L.pruefe(hol(pg, "e3") is not None, "Bearbeiten: gelöscht wird erst beim Speichern"); bild(pg, "4-bearbeiten-pc"); pg.locator("dialog[open] button[value=ok]").last.click(); zu(pg); pg.wait_for_timeout(500)
        L.pruefe("Unterweisung" not in kette(pg) and hol(pg, "au1")["sch_s3"].get("weg") is True, "Bearbeiten: Schritt taucht nach dem Speichern nicht wieder auf", kette(pg)); bild(pg, "5-uebersicht-pc")
        abgleich(pg); pg.wait_for_timeout(300); L.pruefe(server("e3")["weg"], "…und sein Vorgang liegt im Papierkorb")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        # ---- Techniker: nicht die Schritte des Büros, aber den selbst angelegten Einsatz; Handy
        pt = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True).new_page(); F = []; pt.on("pageerror", lambda e: F.append(str(e)))
        pt.goto(U.host); pt.fill("#f-login", "tom"); pt.fill("#f-passwort", PW["tom"]); pt.click("#anm button.primaer"); pt.wait_for_selector("#haupt"); pt.wait_for_timeout(1500)
        auf(pt, "auftrag/au1/phase-e6"); L.pruefe(pt.locator("[data-a=scWeg]").count() == 0, "Techniker: Schritt des Büros nicht löschbar")
        auf(pt, "auftrag/au1/phase-e7"); menue(pt); d = pt.get_by_role("dialog", name="Schritt löschen"); expect(d).to_be_visible(); bild(pt, "6-rueckfrage-handy")
        L.pruefe(pt.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: nichts läuft über den Rand"); ok(pt); zu(pt)
        auf(pt, "auftrag/ai/phase-e8"); menue(pt); expect(pt.get_by_role("dialog", name="Einsatz löschen")).to_be_visible(); ok(pt); zu(pt); abgleich(pt); pt.wait_for_timeout(500)
        L.pruefe(server("e7")["weg"] and server("e8")["weg"] and server("ai")["weg"], "Techniker: eigener Einsatz gelöscht, leerer interner Auftrag geht mit"); L.pruefe(not F, "keine Skriptfehler (Handy)", F)
        b.close()
finally:
    U.ende()
L.ende()
