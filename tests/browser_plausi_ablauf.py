"""Browsertest – Plausibilität der Abläufe (Auftrag vom 27.12.2026, Entwurf 2026-12-27-plausibilitaet-design.md):
Unmögliches wird abgewiesen, Ungewöhnliches nachgefragt, Widersprüche stehen als Hinweis vor dem Abschluss, Zusammengehöriges endet zusammen.
Aufruf: python tests/browser_plausi_ablauf.py"""
import sys, os, re, datetime, contextlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok

L = Lauf("Plausibilität der Abläufe")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
HEUTE = datetime.date.today(); T = lambda n: (HEUTE + datetime.timedelta(days=n)).isoformat()
au = lambda nr, **f: {"anlage": "a1", "anlagen": ["a1"], "nummer": nr, "titel": "Auftrag " + nr, "datum": T(-20), "status": "Beauftragt", "techniker": "Ada Admin", "positionen": [], **f}
SIG = {"name": "Karl Kunde", "striche": [[[1, 1], [50, 50]]], "ts": T(0) + " 10:00", "h": "x", "sid": "s1"}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "vertrag": "Vollwartung"}, weitere=(
    E("a2", "anlage", {"objekt": "o1", "kunde": "k1", "typ": "BMA", "bez": "BMZ Lager", "anr": "4712", "vertrag": "Vollwartung", "gruppen": [], "netz": [{"id": "nx", "ort": "Altlast", "anz": "2", "einbau": "2015-01-01"}]}),
    E("auA", "auftrag", au("P-1")), E("auB", "auftrag", au("P-2", positionen=[{"pid": "p1", "anz": "10", "einheit": "Stk.", "artikel": "Melder"}])), E("auC", "auftrag", au("P-3")),
    E("e1", "einsatz", {"anlage": "a1", "auftrag": "auA", "art": "uebergabe", "titel": "Übergabe", "datum": T(0), "techniker": "Ada Admin", "status": "abgeschlossen", "us_spaeter_kunde": {"zeit": T(0), "von": "Ada Admin"}, "unterschriften": {"kunde": SIG}}),
    E("e2", "einsatz", {"anlage": "a1", "auftrag": "auB", "art": "instandsetzung", "titel": "Instandsetzung", "datum": T(0), "techniker": "Ada Admin", "status": "offen", "arbeiten": "Melder getauscht", "ergebnis": "Nicht funktionsfähig", "us_papier_techniker": {"zeit": T(0), "von": "Ada Admin"}}),
    E("e3", "einsatz", {"anlage": "a1", "auftrag": "auC", "art": "unterweisung", "titel": "Unterweisung", "datum": T(0), "techniker": "Ada Admin", "status": "offen", "personen": [{"name": "Karl Kunde", "striche": SIG["striche"], "h": "x", "ts": SIG["ts"], "sid": "s2"}]}),
    E("t1", "termin", {"anlage": "a1", "auftrag": "auB", "vorgang": "e2", "art": "Instandsetzung", "datum": T(-1), "techniker": "Ada Admin"}),
    E("t2", "termin", {"anlage": "a1", "auftrag": "auB", "vorgang": "e2", "art": "Nachschau", "datum": T(9), "techniker": "Ada Admin"}),
    E("t3", "termin", {"anlage": "a1", "auftrag": "auB", "art": "Besprechung", "datum": T(-2), "techniker": "Ada Admin"}),
    E("mg", "mangel", {"anlage": "a1", "text": "Fehleingabe", "art": "Defekt", "datum": T(-5), "status": "geloescht", "bezug": {"typ": "frei"}}),
    E("mo", "mangel", {"anlage": "a1", "text": "Melder lose", "art": "Defekt", "datum": T(-3), "status": "offen", "bezug": {"typ": "melder", "mg": 1, "nr": 2}}),
    E("pA", "pruefung", {"anlage": "a1", "art": "Wartung", "jahr": HEUTE.year, "quartal": 1, "datum": f"{HEUTE.year}-02-01", "tage": [f"{HEUTE.year}-02-01"], "techniker": ["Ada Admin", "Tom Tech"], "status": "abgeschlossen", "protokoll": "<p>x</p>"}),
    E("pB", "pruefung", {"anlage": "a1", "art": "Wartung", "jahr": HEUTE.year, "quartal": 2, "datum": f"{HEUTE.year}-05-01", "tage": [f"{HEUTE.year}-05-01"], "techniker": ["Tom Tech"], "status": "abgeschlossen", "protokoll": "<p>x</p>"}),
))


def auf(pg, ausdruck, sel="dialog[open]"):
    """Aktion aufrufen, ohne auf den Dialog zu warten, den sie öffnet"""
    pg.evaluate("a => { import('./js/kern.js').then(async K => { const g = { K, A: K.A, S: await import('./js/speicher.js') }; const [f, d] = a; if (f.startsWith('A.')) K.A[f.slice(2)]({ dataset: d, value: d.value }); else { const [m, fn] = f.split(':'); (await import('./js/' + m))[fn](...d); } }); }", ausdruck)
    pg.wait_for_selector(sel)


@contextlib.contextmanager
def abschnitt(pg, name):
    """Ein Absturz in einem Abschnitt zählt als Fehler, die übrigen Abschnitte laufen weiter"""
    print("—", name)
    try:
        yield
    except Exception as e:
        L.pruefe(False, name + ": abgebrochen", str(e).split("\n")[0]); zu(pg)


def fehler(pg):
    ok(pg); pg.wait_for_timeout(120)
    return pg.locator("dialog[open] p.fehler").last.inner_text() if pg.locator("dialog[open]").count() else ""


def zu(pg):
    while pg.locator("dialog[open]").count():
        pg.evaluate("() => [...document.querySelectorAll('dialog[open]')].at(-1)._fertig(null)"); pg.wait_for_timeout(60)


def fuell(pg, **w):
    for k, v in w.items():
        f = pg.locator(f'dialog[open] [data-k="{k}"]').last
        f.select_option(v) if f.evaluate("e => e.tagName") == "SELECT" else f.fill(v)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        gehe = lambda h, s: (zu(pg), pg.goto(U.host + "/#" + h), pg.wait_for_selector(s))

        with abschnitt(pg, "Auftrag: Unterschrift, Kennzahlen"):
            gehe("/auftrag/auA/schritt-abschluss", "#ab-liste")
            L.pruefe("Unterschrift offen:" not in pg.inner_text("#ab-liste"), "nachgeholte Unterschrift des Kunden erledigt den Punkt in der Prüfliste", pg.inner_text("#ab-liste"))
            gehe("/auftrag/auA", "#au-kennzahlen")
            L.pruefe(pg.locator('#au-kennzahlen [data-k="dokumente"]').evaluate("e => (e.closest('a') || e.querySelector('a') || e).getAttribute('href')").endswith("/dokumente"), "Kennzahl „Dokumente“ führt zu den Dokumenten")
            L.pruefe(not pg.locator('#au-kennzahlen [data-k="maengel"]').evaluate("e => (e.closest('a') || e.querySelector('a') || e).getAttribute('href')").endswith("/aufgaben"), "Kennzahl „Mängel offen“ führt nicht zu den Aufgaben")

        with abschnitt(pg, "Auftrag: Prüfliste und Abschluss kennen Termine"):
            gehe("/auftrag/auB/schritt-abschluss", "#ab-liste")
            L.pruefe("Termin offen" in pg.inner_text("#ab-liste") and "Nachschau" in pg.inner_text("#ab-liste") and "Besprechung" not in pg.inner_text("#ab-liste"), "Prüfliste nennt künftige offene Termine, vergangene nicht", pg.inner_text("#ab-liste"))

        with abschnitt(pg, "Einsatz: Ergebnis ohne Mangel, Termine enden mit dem Schritt"):
            gehe("/auftrag/auB/phase-e2/bericht", '[data-a="esAbschluss"]')
            speichere(pg, "mangel", "mo", {"status": "behoben", "behoben": {"datum": T(0)}}); pg.wait_for_timeout(200)
            pg.locator('[data-a="esAbschluss"]').last.click(); pg.wait_for_selector("dialog[open]")
            t = pg.inner_text("dialog[open]")
            L.pruefe("Nicht funktionsfähig" in t and "kein Mangel" in t, "Hinweis: Ergebnis „Nicht funktionsfähig“, aber kein Mangel erfasst", t)
            L.pruefe("Nachschau" in t, "Hinweis: künftiger Termin des Schritts bleibt offen", t)
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); pg.wait_for_timeout(500)
            L.pruefe(hol(pg, "e2")["status"] == "abgeschlossen", "Einsatz trotz Hinweisen abgeschlossen")
            L.pruefe(hol(pg, "t1").get("erledigt") is True and not hol(pg, "t2").get("erledigt") and not hol(pg, "t3").get("erledigt"), "vergangener Termin des Schritts erledigt, künftiger und fremder bleiben", [hol(pg, x).get("erledigt") for x in ("t1", "t2", "t3")])
            speichere(pg, "mangel", "mo", {"status": "offen"})

        with abschnitt(pg, "Auftrag abschließen und archivieren"):
            gehe("/auftrag/auB/schritt-abschluss", '[data-a="abAbschliessen"]')
            auf(pg, ["A.auftragArchiv", {"id": "auB"}])
            L.pruefe("nicht abgeschlossen" in pg.inner_text("dialog[open]") and not hol(pg, "auB").get("archiv"), "offenen Auftrag archivieren fragt nach"); zu(pg)
            pg.click('[data-a="abAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); pg.wait_for_timeout(700); zu(pg)
            L.pruefe(hol(pg, "t3").get("erledigt") is True and not hol(pg, "t2").get("erledigt"), "Auftragsabschluss erledigt vergangene Termine des Auftrags")

        with abschnitt(pg, "Unterschriebene Person, geplanter Einsatz"):
            gehe("/auftrag/auC/phase-e3/bericht", '[data-a="esPersonWeg"]'); pg.locator('[data-a="esPersonWeg"]').click(); pg.wait_for_timeout(200)
            L.pruefe(pg.locator("dialog[open]").count() == 1 and len(hol(pg, "e3")["personen"]) == 1, "unterschriebene Person wird erst nach Rückfrage entfernt"); zu(pg)
            eg = pg.evaluate("async () => (await import('./js/einsatz.js')).einsatzGeplant('a1', 'instandsetzung', 'auC', {})")
            speichere(pg, "einsatz", eg, {"datum": T(-6), "geplantAm": T(-6), "angelegt": T(-6) + "T08:00:00"}); pg.evaluate("async id => (await import('./js/vorortui.js')).vorgangStarten('einsatz', id)", eg)
            L.pruefe(hol(pg, eg)["datum"] == T(0), "geplanter Einsatz trägt nach dem Beginnen das Datum des Tages", hol(pg, eg)["datum"])
            speichere(pg, "einsatz", eg, {"datum": T(-3), "geplantAm": T(-6)}); pg.evaluate("async id => (await import('./js/vorortui.js')).vorgangStarten('einsatz', id)", eg)
            L.pruefe(hol(pg, eg)["datum"] == T(-3), "ein selbst gewähltes Datum bleibt")

        with abschnitt(pg, "Mängel"):
            gehe("/anlage/a1/maengel", '[data-a="mangelNeu"]'); pg.click('[data-a="mangelNeu"]'); pg.wait_for_selector("dialog[open]")
            fuell(pg, text="Test", datum=T(3)); L.pruefe("Zukunft" in fehler(pg), "Mangel: Datum in der Zukunft abgewiesen")
            fuell(pg, datum=T(0)); pg.fill("dialog[open] #m-nr", "9"); L.pruefe("Meldergruppe" in fehler(pg), "Mangel: Melder-Nummer ohne Gruppe abgewiesen")
            pg.select_option("dialog[open] #m-mg", "1"); L.pruefe("Melder 9" in fehler(pg), "Mangel: unbekannter Melder wird nachgefragt")
            L.pruefe(fehler(pg) == "" and any(m["text"] == "Test" and m["bezug"].get("nr") == 9 for m in liste(pg, "mangel")), "zweiter Klick speichert"); zu(pg)
            auf(pg, ["anlage.js:mangelAbstellen", ["mo"]]); fuell(pg, datum=T(-10)); f1 = fehler(pg); fuell(pg, datum=T(2)); f2 = fehler(pg)
            L.pruefe("festgestellt" in f1 and "Zukunft" in f2, "Mangel abstellen: nicht vor dem Feststellen und nicht in der Zukunft", [f1, f2]); zu(pg)
            auf(pg, ["A.mangelGeloescht", {"id": "mo"}]); L.pruefe("Grund" in fehler(pg) and hol(pg, "mo")["status"] == "offen", "Mangel löschen verlangt den Grund"); zu(pg)

        with abschnitt(pg, "Stunden, Zeiten, Material"):
            gehe("/auftrag/auC/zeiten", '[data-a="buStunde"]'); pg.click('[data-a="buStunde"]'); pg.wait_for_selector("dialog[open]")
            fuell(pg, datum=T(1), std="8"); L.pruefe("Zukunft" in fehler(pg), "Stunden in der Zukunft abgewiesen")
            fuell(pg, datum=T(0), std="20"); fehler(pg); zu(pg)
            gehe("/auftrag/auA/zeiten", '[data-a="buStunde"]'); pg.click('[data-a="buStunde"]'); pg.wait_for_selector("dialog[open]")
            fuell(pg, datum=T(0), std="6"); f = fehler(pg); L.pruefe("24" in f and "20" in f, "Tagessumme über alle Aufträge höchstens 24 h", f); zu(pg)
            speichere(pg, "auftrag", "auC", {"vo_x1": {"datum": T(-1), "von": "08:00", "bis": "10:00", "techniker": "Ada Admin"}})
            auf(pg, ["A.voBearb", {"art": "auftrag", "id": "auC", "e": "x1"}]); fuell(pg, bis="07:00"); f = fehler(pg); fuell(pg, bis="10:00", datum=T(1)); f2 = fehler(pg)
            L.pruefe("nach dem Beginn" in f and "Zukunft" in f2, "Zeit vor Ort: Ende nach Beginn, nicht in der Zukunft", [f, f2]); zu(pg)
            gehe("/auftrag/auB/material", "#haupt"); speichere(pg, "auftrag", "auB", {"status": "Beauftragt"}); pg.wait_for_selector('[data-a="buLieferung"]')
            pg.locator('[data-a="buLieferung"]').first.click(); pg.wait_for_selector("dialog[open]"); fuell(pg, pid="p1", text="Kabel", menge="5")
            L.pruefe("Position" in fehler(pg), "Lieferung: Text neben gewählter Position geht nicht still verloren"); fuell(pg, text="", datum=T(2)); L.pruefe("Zukunft" in fehler(pg), "Lieferung in der Zukunft abgewiesen")
            fuell(pg, datum=T(0)); fehler(pg); pg.wait_for_timeout(300); zu(pg)
            pg.locator('[data-a="buLieferung"][data-rueck]').click(); pg.wait_for_selector("dialog[open]"); fuell(pg, pid="p1", menge="8"); f = fehler(pg)
            L.pruefe("5" in f and "geliefert" in f, "Rücklieferung über der gelieferten Menge wird nachgefragt", f); zu(pg)

        with abschnitt(pg, "Termine"):
            auf(pg, ["termine.js:terminDialog", [None, {"auftrag": "auC"}]]); fuell(pg, zeit="09:00", bis="09:00"); f = fehler(pg); fuell(pg, zeit="", bis="10:00"); f2 = fehler(pg)
            L.pruefe("nach dem Beginn" in f and "Beginn" in f2, "Termin: Ende nach Beginn, Ende nicht ohne Beginn", [f, f2]); zu(pg)

        with abschnitt(pg, "Auftragsdialog, Meldertausch, Prüfung"):
            auf(pg, ["anlage.js:auftragDialog", ["auC", "a1"]]); fuell(pg, frist=T(-40)); f = fehler(pg); L.pruefe("Frist" in f, "Frist vor dem Auftragsdatum wird nachgefragt", f); zu(pg)
            speichere(pg, "pruefung", "pA", {}); auf(pg, ["ibn.js:meldertauschStarten", ["a1"]]); fuell(pg, datum=T(5)); f = fehler(pg)
            L.pruefe("Zukunft" in f, "Meldertausch: Datum in der Zukunft wird nachgefragt", f); fuell(pg, datum=T(0)); fehler(pg); pg.wait_for_timeout(500); zu(pg)
            mt = [x for x in liste(pg, "pruefung") if x["art"] == "Meldertausch"][0]
            L.pruefe(bool(mt.get("auftrag")) and hol(pg, mt["auftrag"]).get("intern") is True, "Meldertausch hängt wie jeder Vorgang an einem Auftrag", mt.get("auftrag"))
            gehe("/ibn/%s/abschluss" % mt["id"], '[data-a="ibAbschliessen"]')
            L.pruefe(pg.inner_text('[data-a="ibAbschliessen"]') == "Meldertausch abschließen", "Knopf heißt nach dem Vorgang", pg.inner_text('[data-a="ibAbschliessen"]'))
            auf(pg, ["A.ibVerwerfen", {"id": mt["id"]}]); L.pruefe("Meldertausch abbrechen" in pg.inner_text("dialog[open] h2"), "Abbrechen heißt nach dem Vorgang", pg.inner_text("dialog[open] h2")); ok(pg); pg.wait_for_timeout(400); zu(pg)

            auf(pg, ["pruefung.js:pruefungStarten", ["a1"]]); fuell(pg, datum=T(4)); f = fehler(pg); L.pruefe("Zukunft" in f, "Prüfung: Wartungstag in der Zukunft wird nachgefragt", f); fuell(pg, datum=T(0)); fehler(pg); pg.wait_for_timeout(600); zu(pg)
            pr = [x for x in liste(pg, "pruefung") if x["status"] == "laufend"][0]["id"]
            gehe("/pruefung/%s/kopf" % pr, "#kopff")
            L.pruefe(pg.locator('#kopff [data-k="jahr"]').evaluate("e => e.tagName") == "SELECT", "Vertragsjahr ist eine Auswahl")
            pg.locator('[data-c="prTag"]').first.evaluate("e => { e.value = ''; e.dispatchEvent(new Event('change', { bubbles: true })); }"); pg.wait_for_timeout(300)
            L.pruefe(hol(pg, pr)["tage"] == [T(0)] and hol(pg, pr)["datum"] == T(0), "letzter Wartungstag lässt sich nicht leeren", hol(pg, pr)["tage"])
            HW = "async id => { const S = await import('./js/speicher.js'), P = await import('./js/pruefung.js'), p = S.hol(id); return P.abschlussHinweise(p, S.hol(p.anlage)).join(' | '); }"
            for m in liste(pg, "mangel"):
                if m["status"] == "offen": speichere(pg, "mangel", m["id"], {"status": "behoben", "behoben": {"datum": T(0)}})
            speichere(pg, "pruefung", pr, {"zustand": "Voll funktionsfähig"}); L.pruefe("Mangel" not in pg.evaluate(HW, pr), "ohne Mängel kein Widerspruch", pg.evaluate(HW, pr))
            speichere(pg, "pruefung", pr, {"m_1": {"1": {"e": "mangel", "ts": T(0)}}}); L.pruefe("1 Mangel" in pg.evaluate(HW, pr), "„Voll funktionsfähig“ widerspricht einem Mangel aus der Melder-Matrix", pg.evaluate(HW, pr))
            speichere(pg, "pruefung", pr, {"m_1": None, "texte": {"maengel": "Schild fehlt\nkeine"}}); L.pruefe("1 Mangel" in pg.evaluate(HW, pr), "… und einem Eintrag unter „Neue Mängel“", pg.evaluate(HW, pr))
            speichere(pg, "pruefung", pr, {"texte": {}, "tage": [T(6)], "datum": T(6)}); L.pruefe("Zukunft" in pg.evaluate(HW, pr), "Wartungstag in der Zukunft steht in den Hinweisen", pg.evaluate(HW, pr))

        with abschnitt(pg, "Listen und Statistik"):
            gehe("/statistik", "#haupt h1"); t = pg.inner_text("#haupt")
            L.pruefe(re.search(r"Tom Tech\s+2\b", t) and re.search(r"Ada Admin\s+1\b", t) and "Ada Admin,Tom" not in t, "Prüfungen je Techniker zählen je Person", t[-300:])
            n = len([m for m in liste(pg, "mangel") if m["status"] != "geloescht" and m["datum"].startswith(str(HEUTE.year))])
            L.pruefe(("Neu festgestellt: %d" % n) in t, "gelöschte Mängel zählen nicht als neu festgestellt", t[-300:])
            speichere(pg, "termin", "t9", {"anlage": "a1", "art": "Nachschau", "datum": T(-4), "techniker": "Ada Admin"}); gehe("/mein", "#mein-termine, [data-teil=termine]")
            L.pruefe("nicht erledigt" in pg.inner_text("[data-teil=termine]") and "Nachschau" in pg.inner_text("[data-teil=termine]"), "„Mein Bereich“ zeigt vergangene, nicht erledigte Termine", pg.inner_text("[data-teil=termine]"))
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler[:3])
        b.close()
finally:
    U.ende()
L.ende()
