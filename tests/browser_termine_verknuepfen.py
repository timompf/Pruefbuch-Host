"""Browsertest – Termine und Aufträge verknüpfen (30.12.2026): ein Fenster, mehrere Anlagen und Arbeiten, Auftrag zeigt nur Eigenes, verknüpfen, dazu nehmen, lösen, Abschluss je Arbeit.
Aufruf: python tests/browser_termine_verknuepfen.py   (BILD=<Ordner> für Bildschirmfotos)"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Termine und Aufträge verknüpfen"); abschnitt = abschnitt_fuer(L)
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
T0 = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
TAG = T0(7); Q = "%s-%d" % (TAG[:4], (int(TAG[5:7]) + 2) // 3)
AU = lambda nr, titel, an, tech: {"anlage": an[0], "anlagen": an, "nummer": nr, "titel": titel, "datum": T0(0), "status": "Beauftragt", "techniker": tech, "positionen": []}
U = aufbauen(anlage={"bez": "Brandmeldeanlage", "techniker": "Bob Bau"}, weitere=(
    E("a2", "anlage", {"objekt": "o1", "typ": "SAA", "bez": "Sprachalarmanlage", "techniker": "Tom Tech"}), E("a3", "anlage", {"objekt": "o1", "typ": "BMA", "bez": "Anlage Lager"}),
    E("o2", "objekt", {"name": "Musterbau Büro", "kunde": "k1", "ort": "Hannover"}), E("b1", "anlage", {"objekt": "o2", "typ": "BMA", "bez": "Anlage Büro"}),
    E("auV", "auftrag", AU("A-14", "Melder erweitern", ["a1"], "Ada Admin")), E("auW", "auftrag", AU("A-15", "Lautsprecher tauschen", ["a2"], "Eva Elektro")),
))
D = "dialog[open] "; BILD = os.environ.get("BILD")
weg = lambda pg: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(200))
namen = lambda pg: pg.eval_on_selector_all(D + "[data-zuwname]", "e => e.map(x => x.value)")
wert = lambda pg, s: pg.input_value(D + s)
wahl = lambda pg, s, v: (pg.select_option(D + s, v), pg.wait_for_timeout(80))
arbeiten = lambda t: sorted([v for k, v in t.items() if k.startswith("vk_") and v], key=lambda v: v["pos"])
FENSTER = "terminfenster.js:terminDialog"


def seite(pg, h, s):
    pg.goto(U.host + "/#/heute"); pg.goto(U.host + "/#/" + h); pg.wait_for_selector(s); pg.wait_for_timeout(150)


def bild(pg, name):
    if not BILD: return
    pg.locator("dialog[open]").last.screenshot(path=os.path.join(BILD, name + ".png"))


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)

        with abschnitt(pg, "Aus dem Auftrag: vorbelegt und um eine Wartung ergänzt"):
            seite(pg, "auftrag/auV/termine", "[data-a=teNeu]"); pg.click("[data-a=teNeu]"); pg.wait_for_selector(D + "#te-0-art")
            L.pruefe(wert(pg, "#te-objekt") == "o1" and pg.is_checked(D + "#te-an-a1") and not pg.is_checked(D + "#te-an-a2") and wert(pg, "#te-0-auftrag") == "auV" and namen(pg) == ["Ada Admin"], "Objekt, Anlage, Auftrag und Techniker stehen schon da", namen(pg))
            L.pruefe(pg.locator(D + ".tf-karte.allein").count() == 1 and pg.locator(D + "#te-0-fuer").count() == 0 and pg.locator(D + ".tf-weg").count() == 0, "eine Arbeit: ohne Rahmen, ohne „Für“")
            wahl(pg, "#te-0-art", "Instandsetzung"); pg.check(D + "#te-an-a2"); L.pruefe(namen(pg) == ["Ada Admin"], "weitere Anlage: Techniker des Auftrags bleibt", namen(pg))
            pg.click(D + "#te-mehr"); wahl(pg, "#te-1-art", "Wartung"); wahl(pg, "#te-0-fuer", "a1")
            fuell(pg, datum=TAG, zeit="08:00", bis="16:00", notiz="Schlüssel beim Pförtner"); pg.wait_for_timeout(100)
            L.pruefe(wert(pg, "#te-1-quartal") == Q, "Quartal folgt dem Datum", wert(pg, "#te-1-quartal"))
            L.pruefe(namen(pg) == ["Ada Admin", "Bob Bau", "Tom Tech"], "Techniker: die des Auftrags und der gewarteten Anlagen", namen(pg)); bild(pg, "termin-pc")
            if BILD:
                pg.set_viewport_size({"width": 390, "height": 2300}); pg.wait_for_timeout(200); bild(pg, "termin-handy"); pg.set_viewport_size({"width": 1300, "height": 950})
            ok(pg); weg(pg); t = liste(pg, "termin")[0]; A = arbeiten(t)
            L.pruefe([(a["art"], a["anlagen"], a["auftrag"]) for a in A] == [("Instandsetzung", ["a1"], "auV"), ("Wartung", ["a1"], ""), ("Wartung", ["a2"], "")], "gespeichert: Instandsetzung am Auftrag, Wartung je Anlage", A)
            L.pruefe(t["anlagen"] == ["a1", "a2"] and t["objekt"] == "o1" and t["art"] == "Instandsetzung" and t["auftrag"] == "auV", "Abbild für ältere App-Stände", t)

        with abschnitt(pg, "Jede Stelle zeigt, was sie betrifft"):
            seite(pg, "auftrag/auV/termine", "#au-termine table"); x = pg.inner_text("#au-termine")
            L.pruefe("Instandsetzung" in x and "Wartung" not in x and "Sprachalarmanlage" not in x and "Pförtner" not in x, "Auftrag: nur die eigene Arbeit, ohne fremde Anlage und Notiz", x)
            if BILD: pg.screenshot(path=os.path.join(BILD, "auftrag.png"))
            seite(pg, "auftrag/auW/termine", "#au-termine"); L.pruefe("Noch keine Termine" in pg.inner_text("#au-termine"), "anderer Auftrag: nichts")
            seite(pg, "anlage/a2/termine", "table.k-termin"); x = pg.inner_text("table.k-termin"); L.pruefe("Wartung" in x and "Instandsetzung" not in x and "Pförtner" in x, "Anlage: nur ihre Wartung", x)
            pg.goto(U.host + "/#/heute"); pg.goto(U.host + "/#/kalender"); pg.wait_for_selector("table.kalender")
            if TAG[:7] != T0(0)[:7]: pg.click('[data-a=kaMonat][data-s="1"]'); pg.wait_for_timeout(150)
            x = pg.inner_text(".kterm"); L.pruefe("08:00–16:00" in x and "Musterbau Halle" in x and "A-14" in x and "Wartung 2 Anlagen" in x and "Tom Tech" in x, "Kalender: ganzer Termin", x)
            if BILD: pg.screenshot(path=os.path.join(BILD, "kalender.png"))
            seite(pg, "termine", "table.k-termin"); x = pg.inner_text("table.k-termin"); L.pruefe("Instandsetzung" in x and "2 Anlagen" in x and "Auftrag A-14" in x, "Terminliste: ganzer Termin", x)
            if BILD: pg.screenshot(path=os.path.join(BILD, "terminliste.png"))
            seite(pg, "mein", "#haupt h1"); x = pg.inner_text("#haupt"); L.pruefe("Wartung 2 Anlagen" in x and "A-14" in x, "Mein Bereich: ganzer Termin", x[:600])
            if BILD: pg.screenshot(path=os.path.join(BILD, "mein.png"))
            seite(pg, "objekt/o1", "#ob-stand"); L.pruefe("Nächster Termin" in pg.inner_text("#ob-stand") and "keiner geplant" not in pg.inner_text("#ob-stand"), "Objektseite nennt den Termin")

        with abschnitt(pg, "Vorhandenen Termin verknüpfen, dazu nehmen"):
            seite(pg, "auftrag/auW/termine", "[data-a=teVerknuepfen]"); pg.click("[data-a=teVerknuepfen]"); pg.wait_for_selector(D + ".sw-treffer"); bild(pg, "verknuepfen"); pg.click(D + ".sw-treffer"); pg.wait_for_selector(D + "#te-2-art")
            L.pruefe(wert(pg, "#te-2-auftrag") == "auW" and wert(pg, "#te-2-fuer") == "a2" and "Eva Elektro" in namen(pg) and "Ada Admin" in namen(pg), "Termin öffnet sich mit der Arbeit dieses Auftrags, seine Techniker kommen dazu", namen(pg))
            wahl(pg, "#te-2-art", "Montage"); ok(pg); weg(pg); t = hol(pg, t["id"])
            L.pruefe([a["auftrag"] for a in arbeiten(t)] == ["auV", "", "", "auW"], "ein Termin, zwei Aufträge", arbeiten(t))
            L.pruefe("Montage" in pg.inner_text("#au-termine") and "Instandsetzung" not in pg.inner_text("#au-termine") and pg.locator("[data-a=teVerknuepfen]").count() == 0, "steht im Auftrag; nichts mehr zu verknüpfen")
            pg.click("[data-a=teNeu]"); pg.wait_for_selector(D + "#te-0-art"); fuell(pg, datum=TAG); pg.wait_for_timeout(150)
            L.pruefe("Dort steht schon ein Termin" in pg.inner_text(D + "#te-dazu"), "Hinweis auf den Termin am selben Tag"); bild(pg, "dazu"); wahl(pg, "#te-0-art", "Lieferung"); pg.click(D + "[data-dazu]"); pg.wait_for_selector(D + "#te-3-art")
            L.pruefe(wert(pg, "#te-3-art") == "Lieferung" and wert(pg, "#te-3-auftrag") == "auW" and len(liste(pg, "termin")) == 1, "„Dazu nehmen“ ergänzt den vorhandenen Termin"); zu(pg)

        with abschnitt(pg, "Verschieben aus dem Auftrag, doppelte Arbeit"):
            seite(pg, "auftrag/auV/termine", "[data-a=teBearb]"); pg.click("[data-a=teBearb]"); pg.wait_for_selector(D + "#te-0-art"); fuell(pg, zeit="09:00"); f = fehler(pg)
            L.pruefe("Das zieht mit um" in f and "Montage" in f, "Rückfrage nennt, was mitzieht", f); ok(pg); weg(pg); L.pruefe(hol(pg, t["id"])["zeit"] == "09:00", "zweites Speichern gilt")
            auf(pg, ["A.kaTermin", {"id": t["id"]}]); wahl(pg, "#te-2-art", "Instandsetzung"); wahl(pg, "#te-2-fuer", "a1"); wahl(pg, "#te-2-auftrag", "auV"); f = fehler(pg); L.pruefe("steht zweimal" in f, "gleiche Arbeit zweimal: Fehler", f); zu(pg)

        with abschnitt(pg, "Abschluss je Arbeit"):
            pg.evaluate("async ([id]) => { const s = await import('./js/speicher.js'); s.speichere('termin', id, { datum: new Date().toISOString().slice(0, 10) }); (await import('./js/vorortui.js')).termineErledigen('auftrag', 'auV'); }", [t["id"]]); t = hol(pg, t["id"])
            L.pruefe([a["erledigt"] for a in arbeiten(t)] == [True, False, False, False] and not t["erledigt"], "Abschluss des Auftrags erledigt nur seine Arbeit", arbeiten(t))
            seite(pg, "anlage/a2/termine", "[data-a=terminErledigt]"); pg.click("[data-a=terminErledigt]"); pg.wait_for_timeout(200); t = hol(pg, t["id"])
            L.pruefe([a["erledigt"] for a in arbeiten(t)] == [True, False, True, True], "Anlage: nur ihre Arbeiten", arbeiten(t))
            auf(pg, ["A.kaTermin", {"id": t["id"]}]); L.pruefe("1 von 2 Anlagen" in pg.inner_text(D + "#te-was"), "Wartung an einer von zwei Anlagen erledigt", pg.inner_text(D + "#te-was")[-300:]); pg.check(D + "#te-1-erledigt"); ok(pg); weg(pg)
            L.pruefe(hol(pg, t["id"])["erledigt"] is True, "alle Arbeiten erledigt: der Termin ist es auch")

        with abschnitt(pg, "Lösen"):
            speichere(pg, "termin", t["id"], {"datum": TAG, "erledigt": False}); seite(pg, "auftrag/auV/termine", "[data-a=teLoesen]"); pg.click("[data-a=teLoesen]"); pg.wait_for_timeout(300); t = hol(pg, t["id"])
            L.pruefe("auV" not in [a["auftrag"] for a in arbeiten(t)] and t["anlagen"] == ["a1", "a2"] and "Noch keine Termine" in pg.inner_text("#au-termine"), "gelöst: Der Termin bleibt mit den übrigen Arbeiten", t)
            speichere(pg, "termin", "tE", {"anlage": "a1", "auftrag": "auV", "art": "Montage", "datum": TAG, "techniker": "Ada Admin", "erledigt": False}); seite(pg, "auftrag/auV/termine", "[data-a=teLoesen]"); pg.click("[data-a=teLoesen]"); pg.wait_for_selector(D + 'button[value="behalten"]'); bild(pg, "loesen")
            pg.click(D + 'button[value="behalten"]'); weg(pg); L.pruefe(hol(pg, "tE")["auftrag"] == "" and hol(pg, "tE")["anlage"] == "a1", "letzte Arbeit: ohne Auftrag behalten", hol(pg, "tE"))

        with abschnitt(pg, "Eigener Termin, Objekt, Anlage"):
            auf(pg, ["A.kaNeu", {"d": TAG}]); L.pruefe(pg.is_visible(D + "#te-titel") and not pg.is_visible(D + "#te-was") and wert(pg, "#te-datum") == TAG, "Kalender: nur der Tag ist vorbelegt"); bild(pg, "eigen")
            f = fehler(pg); L.pruefe("Titel" in f, "Titel fehlt", f); fuell(pg, titel="Schulung Brandschutz", art="Schulung"); ok(pg); weg(pg); e = [x for x in liste(pg, "termin") if x.get("titel")][0]; L.pruefe(e["art"] == "Schulung" and not arbeiten(e) and not e.get("anlage"), "eigener Termin gespeichert", e)
            auf(pg, [FENSTER, [None, {"objekt": "o2"}]]); L.pruefe(pg.is_checked(D + "#te-an-b1") and wert(pg, "#te-0-art") == "", "Objekt mit einer Anlage: gleich gewählt")
            f = fehler(pg); L.pruefe("Art" in f, "Art fehlt", f); wahl(pg, "#te-0-art", "Begehung"); f = fehler(pg); L.pruefe("Tag" in f, "Tag fehlt", f); zu(pg)
            auf(pg, ["A.terminPlanen", {"id": "a2"}]); L.pruefe(wert(pg, "#te-0-art") == "Wartung" and pg.is_checked(D + "#te-an-a2") and namen(pg) == ["Tom Tech"] and wert(pg, "#te-datum") == "", "Anlage: Wartung mit Quartal, Tag darf fehlen", namen(pg))
            pg.uncheck(D + "#te-an-a2"); f = fehler(pg); L.pruefe("mindestens eine Anlage" in f, "ohne Anlage: Fehler", f); zu(pg)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
