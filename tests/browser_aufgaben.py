"""Auftrag › Aufgaben (30.12.2026, Entwurf 2026-12-30-aufgaben-uebersicht-design.md): Gruppen nach Fälligkeit, Zeilen statt Tabelle, Einzelheiten beim Antippen,
Abhaken mit Meldung und Fokus, Fenster „Aufgabe“, Handy ohne Überbreite und mit Tippflächen ab 44 px."""
import os, sys
from datetime import date, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from ibn_helfer import Lauf, aufbauen, browser, hol, ruhe, speichere, warte

L = Lauf("Aufgaben im Auftrag")
satz = lambda i, satzart, **f: {"id": i, "art": satzart, "basis": 0, "felder": f}
tag = lambda n: (date.today() + timedelta(days=n)).isoformat()
aufg = lambda i, **f: satz(i, "aufgabe", **{**dict(auftrag="auG", anlage="a1", vorgang="", text="", benoetigt="", material=[], termin="", erledigt=False), **f})
W = (satz("auG", "auftrag", anlage="a1", anlagen=["a1"], nummer="G-1", titel="Erweiterung", datum=tag(-20), status="In Arbeit", techniker="Ada Admin",
          positionen=[{"pid": "q1", "artikel": "Rauchmelder", "anz": "4", "einheit": "Stk."}]),
     satz("eG1", "einsatz", anlage="a1", auftrag="auG", art="instandsetzung", titel="Melder setzen", datum=tag(1), status="offen", techniker="Ada Admin"),
     satz("eG2", "einsatz", anlage="a1", auftrag="auG", art="unterweisung", titel="", datum=tag(9), status="offen", techniker="Ada Admin"),
     satz("tG1", "termin", anlage="a1", objekt="o1", auftrag="auG", vorgang="eG1", datum=tag(1), zeit="09:00", art="Instandsetzung", techniker="Ada Admin"),
     aufg("g1", titel="Beschriftung drucken", vorgang="eG1", frist=tag(-8), text="Schilder weiß.\nZwei je Melder.", termin="tG1"),
     aufg("g2", titel="Melder bereitlegen", vorgang="eG1", frist=tag(3), material=[{"pos": "q1", "menge": 4}, {"pos": "weg", "menge": 1}]),
     aufg("g3", titel="Laufkarten senden", frist=tag(40)),
     aufg("g4", titel="Schlüssel <b>holen</b> beim Hausmeister im Verwaltungsgebäude, zweites Obergeschoss, Donaudampfschifffahrtsgesellschaftszimmer", benoetigt="Ausweis"),
     aufg("g5", titel="Kabelweg prüfen", vorgang="eG1", erledigt=True, erledigtAm=tag(-5), erledigtVon="Ada Admin"),
     aufg("g6", titel="Anlage reinigen", frist="<i id=fremd>bald</i>", termin="tG2", text="Erste Zeile " + "lang " * 60),
     satz("tG2", "termin", anlage="a1", objekt="o1", auftrag="auG", vorgang="eG2", jahr=2027, quartal=1, art="Wartung", techniker="Ada Admin"),
     satz("a2", "anlage", objekt="o1", typ="BMA", name="BMZ Büro", anr="4712", hersteller="Hekatron", modell="Integral"),
     satz("auM", "auftrag", anlage="a1", anlagen=["a1", "a2"], nummer="G-2", titel="Zwei Anlagen", datum=tag(-2), status="In Arbeit", techniker="Ada Admin"),
     satz("m1", "aufgabe", auftrag="auM", anlage="a2", vorgang="", titel="Akku bestellen", material=[], erledigt=False),
     satz("m2", "aufgabe", auftrag="auM", anlage="a1", ohneAnlage=True, vorgang="", titel="Parkplatz klären", material=[], erledigt=False))
MASSE = """() => { const r = s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => { const b = e.getBoundingClientRect(); return Math.floor(Math.min(b.width, b.height)); });
  return { haken: r('#ag-liste .ag-haken'), kopf: r('#ag-liste .sl-kopf'), hoch: Math.max(...[...document.querySelectorAll('#ag-liste .sl-zeile')].filter(e => e.offsetParent).map(e => e.offsetHeight)), breit: document.documentElement.scrollWidth }; }"""
U = aufbauen(weitere=W)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p); H = U.host + "/#/auftrag/auG/aufgaben"
        gruppen = lambda: pg.locator("#ag-liste .sl-gruppe").evaluate_all("l => l.map(g => g.dataset.gruppe + ':' + [...g.querySelectorAll('.sl-zeile')].map(z => z.dataset.id).join(','))")
        zeile = lambda i: pg.locator('#ag-liste .sl-zeile[data-id="%s"]' % i)
        # ---------------- PC: Gruppen und Zeilen
        pg.goto(H); pg.wait_for_selector("#ag-liste"); ruhe(pg)
        L.pruefe(gruppen() == ["ueberfaellig:g1", "bald:g2", "spaeter:g3", "ohne:g4,g6", "erledigt:g5"], "Gruppen nach Fälligkeit", gruppen())
        L.pruefe(pg.inner_text("#ag-stand").split() == ["5", "offen,", "1", "überfällig"], "Kopf nennt offene und überfällige", pg.inner_text("#ag-stand"))
        t = zeile("g1").locator(".sl-kopf").inner_text(); L.pruefe("seit 8 Tagen überfällig" in t and "Instandsetzung · Melder setzen" in t and "Schilder" not in t, "Zeile: Frist mit Abstand und Schritt, Beschreibung erst in den Einzelheiten", t)
        L.pruefe(zeile("g2").locator(".sl-name small").inner_text().startswith("Instandsetzung · Melder setzen · Rauchmelder: 4"), "zweite Zeile: Schritt, dann Benötigtes", zeile("g2").locator(".sl-name small").inner_text())
        L.pruefe(zeile("g3").locator(".sl-name small").is_hidden(), "ohne Schritt, Benötigtes und Beschreibung: keine zweite Zeile")
        L.pruefe(pg.locator("#ag-liste > .ag-rahmen > section").count() == 4 and pg.locator("#ag-liste .sl-kopfzeile").count() == 0, "ein Rahmen für alle offenen Aufgaben, keine Kopfzeile"); m = pg.evaluate(MASSE); L.pruefe(m["hoch"] <= 80 and zeile("g2").evaluate("e => e.offsetHeight") <= 56, "PC: Aufgabe höchstens 56 px, mit zweizeiligem Titel 80 px", m)
        t = zeile("g2").locator(".sl-kopf").inner_text(); L.pruefe("in 3 Tagen" in t and "Rauchmelder: 4" in t and "weg: 1" in t, "Material in der Zeile, auch ohne Position im Auftrag", t)
        L.pruefe("<b>holen</b>" in zeile("g4").inner_text(), "Titel wird als Text gezeigt")
        L.pruefe(pg.locator("#ag-liste .marke.blau").count() == 0 and zeile("g5").is_hidden(), "keine Marke „offen“, Erledigtes eingeklappt")
        L.pruefe(pg.locator("#au-inhalt :is(h2,h3)").all_inner_texts().count("Aufgaben") == 1, "Überschrift nur einmal")
        L.pruefe(pg.locator("#fremd").count() == 0 and "<i id=fremd>" in zeile("g6").inner_text() and len(zeile("g6").locator(".sl-name small > span").last.text_content()) <= 120, "unlesbare Frist als Text, lange Beschreibung gekürzt", zeile("g6").inner_text())
        # ---------------- Einzelheiten
        t = zeile("g6").locator(".sl-daten").text_content(); L.pruefe("Wartung" in t and "Termin ·" not in t and "Termin · " not in t, "Termin ohne Datum: kein loser Punkt", t)
        L.pruefe(zeile("g1").locator(".sl-mehr").is_hidden(), "Einzelheiten zuerst zu")
        zeile("g1").locator(".sl-kopf").click(); t = zeile("g1").locator(".sl-mehr").inner_text()
        L.pruefe(all(w in t for w in ("Zwei je Melder.", "09:00", "Instandsetzung · Melder setzen", tag(-8)[8:] + "." + tag(-8)[5:7] + "." + tag(-8)[:4])) and pg.locator("dialog[open]").count() == 0, "Klick zeigt alle Angaben vollständig, bearbeitet nicht", t)
        L.pruefe(zeile("g1").locator('.sl-mehr a[href="#/auftrag/auG/phase-eG1"]').count() == 1, "Einzelheiten führen zum Schritt")
        # ---------------- Abhaken
        zeile("g1").locator("input").focus(); pg.keyboard.press("Space"); expect(pg.locator('#ag-liste .sl-gruppe[data-gruppe="erledigt"] .sl-zeile')).to_have_count(2)
        pg.wait_for_timeout(300); d = hol(pg, "g1"); L.pruefe(d["erledigt"] is True and d["erledigtVon"] and d["erledigtAm"], "Abhaken setzt erledigt, von, am", d)
        L.pruefe("Beschriftung drucken" in pg.inner_text("#toasts"), "Meldung nennt die Aufgabe", pg.inner_text("#toasts"))
        L.pruefe(pg.evaluate("document.activeElement.dataset.id") == "g2", "Fokus auf der nächsten Aufgabe", pg.evaluate("document.activeElement.outerHTML"))
        pg.click("#ag-erledigt > summary"); L.pruefe("Ada Admin" in zeile("g5").inner_text(), "Erledigt: wer und wann")
        zeile("g2").locator("input").focus(); pg.keyboard.press("Space"); expect(pg.locator('#ag-liste .sl-gruppe[data-gruppe="erledigt"] .sl-zeile')).to_have_count(3); pg.wait_for_timeout(300)
        L.pruefe(pg.evaluate("document.activeElement.dataset.id") == "g3", "auch bei aufgeklapptem „Erledigt“ weiter mit der nächsten Aufgabe", pg.evaluate("document.activeElement.outerHTML"))
        zeile("g2").locator("input").uncheck(); zeile("g1").locator("input").uncheck(); expect(pg.locator('#ag-liste .sl-gruppe[data-gruppe="ueberfaellig"] .sl-zeile')).to_have_count(1)
        L.pruefe(hol(pg, "g1")["erledigt"] is False and pg.locator("#ag-erledigt").get_attribute("open") is not None, "zurücknehmen; „Erledigt“ bleibt aufgeklappt")
        # ---------------- Filter
        pg.goto(H + "/eG1"); expect(pg.locator("#ag-liste .sl-zeile")).to_have_count(3); L.gut("Filter nach Schritt")
        pg.goto(H + "/eG2"); pg.wait_for_selector("#ph-aufgaben .leer"); L.pruefe("Schritt" in pg.inner_text("#ph-aufgaben .leer"), "Schritt ohne Aufgaben: eigener Text", pg.inner_text("#ph-aufgaben"))
        # ---------------- mehrere Anlagen: ohne Schritt steht die Anlage da
        pg.goto(U.host + "/#/auftrag/auM/aufgaben"); pg.wait_for_selector('#ag-liste [data-id="m1"]')
        L.pruefe("4712" in zeile("m1").inner_text() and "ganzer Auftrag" in zeile("m2").inner_text(), "mehrere Anlagen: Aufgabe nennt Anlage oder „ganzer Auftrag“", pg.inner_text("#ag-liste"))
        pg.goto(H + "/eG2"); pg.wait_for_selector("#ph-aufgaben .leer")
        # ---------------- Fenster
        pg.click('#ph-aufgaben [data-a="agNeu"]'); d = pg.locator("dialog[open]"); d.locator("#ag-titel").wait_for()
        L.pruefe(d.locator("h2").inner_text() == "Neue Aufgabe" and d.locator("#ag-vorgang").input_value() == "eG2", "Fenster „Neue Aufgabe“, Schritt aus dem Filter")
        k = d.locator("[data-k]").evaluate_all("l => l.map(e => e.dataset.k)"); L.pruefe(k == ["titel", "text", "frist", "vorgang", "termin", "benoetigt"], "Reihenfolge der Felder", k)
        y = lambda s: d.locator(s).first.evaluate("e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.left]; }")
        a, c, n, tm = y(".ag-pos"), y(".ag-menge"), y('[data-a="agTerminNeu"]'), y("#ag-termin")
        L.pruefe(abs(a[0] - c[0]) < 3 and c[2] > a[2], "Position und Menge in einer Zeile", [a, c]); L.pruefe(n[0] < tm[1] and n[1] > tm[0], "„＋ Neuer Termin“ steht neben dem Termin", [n, tm])
        d.locator("#ag-titel").fill("Unterlagen drucken"); d.locator("footer .primaer").click(); expect(pg.locator("#ag-liste .sl-zeile")).to_have_count(1); L.gut("angelegt")
        # ---------------- Löschen, Papierkorb
        pg.goto(H); pg.reload(); pg.wait_for_selector("#ag-liste"); ruhe(pg); L.pruefe(pg.locator('#ag-liste [data-a="agWeg"]:visible').count() == 0, "„Löschen“ steht nicht in der Zeile, erst in den Einzelheiten")
        zeile("g3").locator(".sl-kopf").click(); w = zeile("g3").locator('[data-a="agWeg"]'); L.pruefe(w.get_attribute("aria-label") == "Löschen: Laufkarten senden", "Knopf nennt die Aufgabe", w.get_attribute("aria-label"))
        w.click(); t = pg.inner_text("dialog[open]"); L.pruefe("Aufgabe löschen" in t and "Laufkarten senden" in t and "Papierkorb" in t and "30 Tage" in t, "Rückfrage nennt Aufgabe, Papierkorb und Frist", t)
        L.pruefe(pg.evaluate("document.activeElement.textContent") == "Abbrechen", "Fokus auf „Abbrechen“"); pg.keyboard.press("Escape"); L.pruefe(zeile("g3").count() == 1, "abgebrochen: Aufgabe bleibt")
        w.click(); pg.click("dialog[open] footer .primaer"); expect(zeile("g3")).to_have_count(0); expect(pg.locator("#ag-korb summary")).to_contain_text("1")
        L.pruefe(pg.evaluate("document.activeElement.closest('.sl-zeile')?.dataset.id") in ("g4", "g6"), "Fokus auf der nächsten Aufgabe", pg.evaluate("document.activeElement.outerHTML")[:200])
        L.pruefe("Papierkorb" in pg.inner_text("#toasts"), "Meldung", pg.inner_text("#toasts")); pg.click("#ag-korb summary"); t = pg.inner_text("#ag-korb"); L.pruefe("Laufkarten senden" in t and "Aufgabe, gelöscht" in t, "Papierkorb unter der Liste", t)
        pg.click('#ag-korb [data-a="loZurueck"]'); expect(zeile("g3")).to_have_count(1); expect(pg.locator("#lo-papierkorb")).to_have_count(0); L.gut("wiederhergestellt")
        # ---------------- Handy
        for breite in (390, 320):
            pg.set_viewport_size({"width": breite, "height": 844}); pg.goto(H); pg.reload(); pg.wait_for_selector("#ag-liste"); ruhe(pg); m = pg.evaluate(MASSE)
            L.pruefe(m["breit"] <= breite, "%d px: nichts ragt über den Rand" % breite, m); L.pruefe(min(m["haken"] + m["kopf"]) >= 44, "%d px: Tippflächen ab 44 px" % breite, m)
            if breite == 390: 
                L.pruefe(m["hoch"] <= 85, "390 px: keine Aufgabe höher als 85 px (vorher bis 230)", m); t = zeile("g1").locator(".sl-kopf").inner_text()
                L.pruefe("seit 8 Tagen" in t and "Instandsetzung" in t and t.count("seit 8") == 1, "390 px: Frist und Schritt in der zweiten Zeile, Frist nur einmal", t)
                zeile("g4").locator(".sl-kopf").click(); L.pruefe(zeile("g4").locator(".sl-name b").evaluate("e => e.scrollHeight <= e.clientHeight + 1"), "aufgeklappt: langer Titel ganz zu lesen"); zeile("g4").locator(".sl-kopf").click()
        pg.set_viewport_size({"width": 390, "height": 844}); z = zeile("g2"); L.pruefe(z.locator('[data-a="agBearb"]:visible').count() == 0, "Handy: „Bearbeiten“ erst in den Einzelheiten")
        z.locator(".sl-kopf").click(); z.locator('[data-a="agBearb"]:visible').click(); d.locator("#ag-titel").wait_for()
        L.pruefe(d.locator("h2").inner_text() == "Aufgabe bearbeiten" and d.locator("#ag-titel").input_value() == "Melder bereitlegen", "Handy: Bearbeiten öffnet das Fenster")
        L.pruefe(d.evaluate("e => e.scrollWidth <= e.clientWidth"), "Fenster ohne Überbreite"); pg.keyboard.press("Escape")
        L.pruefe(z.locator('[data-a="agWeg"]').evaluate("e => e.offsetHeight") >= 44, "Handy: „Löschen“ ab 44 px hoch")
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
