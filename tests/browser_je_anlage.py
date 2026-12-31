"""Browsertest (31.12.2026): Auftrag › Arbeiten › „Je Anlage“ als Liste zum Aufklappen – Zeilen, Summe, Einzelheiten, Druck, Handy.
Aufruf: python tests/browser_je_anlage.py   (BILDER=<Ordner>: zusätzlich Bilder ablegen)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, speichere, ruhe, sync_playwright, expect

L = Lauf("Je Anlage"); BILDER = os.environ.get("BILDER", "")
satz = lambda i, art_, **f: {"id": i, "art": art_, "basis": 0, "felder": f}
stunde = lambda i, d, t, a, h, **k: satz(i, "buchung", auftrag="au1", typ="stunde", datum=d, techniker=t, anlage=a, std=h, **{"nachweis": "offen", **k})
liefer = lambda i, p, a, m, **k: satz(i, "buchung", auftrag="au1", datum="2026-12-10", pid=p, anlage=a, menge=m, **{"typ": "lieferung", "nachweis": "offen", **k})
U = aufbauen(weitere=(satz("a2", "anlage", objekt="o1", typ="RWA", name="RWA Halle", anr="4712"), satz("a3", "anlage", objekt="o1", typ="SAA", name="Verwaltung", anr="4713"),
    satz("au1", "auftrag", anlage="a1", anlagen=["a1", "a2", "a3"], nummer="A-300", titel="Erweiterung Halle 2", datum="2026-12-08", status="Offen", techniker=["Tom Tech", "Ada Admin"],
         positionen=[{"pid": "p1", "anz": "40", "einheit": "Stk.", "artikel": "Rauchmelder ORM"}, {"pid": "p2", "anz": "250", "einheit": "m", "artikel": "Kabel 2x2x0,8"}],
         sch_s1={"art": "ibn", "pos": 1, "anlage": "a1"}, at_a2={"anlage": "a2", "techniker": ["Ada Admin"], "haupt": "Ada Admin"}),
    stunde("b1", "2026-12-08", "Tom Tech", "a1", 8, fahrzeit=1, km=42), stunde("b2", "2026-12-09", "Ada Admin", "a1", 3.5), stunde("b3", "2026-12-10", "Ada Admin", "a2", 6.5, nachweis="nachgewiesen"),
    stunde("b4", "2026-12-10", "Tom Tech", "", 2, ohneAnlage=True), liefer("m1", "p1", "a1", 28), liefer("m2", "p2", "a1", 180), liefer("m3", "p1", "a2", 5), liefer("m4", "p1", "a2", 5, typ="rueck"),
    stunde("b5", "2026-12-10", "Ada Admin", "a1", 0, fahrzeit=0.5, km=10), satz("e1", "einsatz", auftrag="au1", anlage="a2", art="instandsetzung", datum="2026-12-10", status="offen"),
    satz("x1", "mangel", vorgang="e1", anlage="a2", text="Motor <i>klemmt</i>", bezug={"label": "Halle Nord"}, status="offen", datum="2026-12-10"),
    satz("g1", "aufgabe", auftrag="au1", titel="Sockel <b>tauschen</b>", anlage="a1", erledigt="", frist="2020-01-02"), satz("g2", "aufgabe", auftrag="au1", titel="Laufkarten drucken", anlage="a1", erledigt=True)))
Z = lambda a: '#ja-liste .sl-zeile[data-anlage="%s"]' % a


def bild(pg, name):
    if BILDER:
        os.makedirs(BILDER, exist_ok=True); pg.screenshot(path=os.path.join(BILDER, name + ".png"), full_page=True)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au1/anlagen"); pg.wait_for_selector("#ja-liste"); ruhe(pg); bild(pg, "pc")
        zellen = lambda a: [" ".join(x.split()) for x in pg.locator(Z(a) + " .sl-zelle > span:last-child").all_inner_texts()]
        L.pruefe(pg.locator("#ja-liste .sl-zeile").evaluate_all("L => L.map(x => x.dataset.anlage)") == ["a1", "a2", "a3", ""], "je Anlage eine Zeile, zuletzt „Ganzer Auftrag“")
        L.pruefe(zellen("a1") == ["11,5 h", "2", "1 Aufgabe überfällig", "5 offen"], "Zeile nennt Stunden, Material, Offenes, Nachweis", zellen("a1"))
        L.pruefe(zellen("a2") == ["6,5 h", "–", "1 Mangel", "2 offen"], "vollständig Zurückgeliefertes zählt nicht als Material, Mangel sichtbar", zellen("a2"))
        L.pruefe(zellen("a3") == ["–", "–", "–", "–"], "leere Anlage: nur Striche, keine Nullen", zellen("a3"))
        L.pruefe("Techniker" not in pg.inner_text(Z("a1") + " .sl-name") and "Ada Admin" in pg.inner_text(Z("a2") + " .sl-name"), "Techniker nur, wo sie vom Auftrag abweichen")
        expect(pg.locator(Z("") + " .sl-name")).to_contain_text("keiner Anlage zugeordnet"); expect(pg.locator(Z("a1") + " .sl-kopf .fehler")).to_have_text("1 Aufgabe überfällig"); L.gut("Überfällige Aufgabe rot")
        S = " ".join(pg.inner_text("#ja-summe").split()); L.pruefe(all(x in S for x in ("Summe", "20 h", "1 Mangel", "1 Aufgabe", "8 offen")), "Summe des Auftrags", S)
        L.pruefe(pg.locator("#ja-liste .sl-mehr:visible").count() == 0, "zuerst alles zugeklappt")
        # ---- Einzelheiten
        pg.click(Z("a1") + " .sl-kopf"); m = pg.locator(Z("a1") + " .sl-mehr"); expect(m).to_be_visible(); t = " ".join(m.inner_text().split()); bild(pg, "pc-offen")
        L.pruefe(all(x in t for x in ("Tom Tech", "8 h", "Fahrzeit 1 h · 42 km", "Fahrt gesamt 1,5 h · 52 km", "Rauchmelder ORM", "28 Stk.", "180 m", "Sockel <b>tauschen</b>", "Kein Eintrag")), "Einzelheiten: Techniker, Material, offene Aufgabe, Bericht", t)
        L.pruefe("Laufkarten" not in t and " 0 km" not in t, "Erledigtes und Nullwerte fehlen", t)
        H = m.locator("h3 a").evaluate_all("L => L.map(a => a.getAttribute('href').replace('#/auftrag/au1/', ''))"); L.pruefe(H == ["zeiten/anlage-a1", "material/anlage-a1", "aufgaben/anlage-a1", "bericht/anlage-a1"], "Blöcke führen in den gefilterten Abschnitt", H)
        speichere(pg, "auftrag", "au1", {"titel": "Halle 2"}); ruhe(pg); expect(pg.locator(Z("a1") + " .sl-mehr")).to_be_visible(); L.gut("bleibt beim Neuzeichnen aufgeklappt")
        L.pruefe(pg.get_attribute(Z("a1") + " .sl-kopf", "aria-expanded") == "true" and m.locator('a[href="#/anlage/a1"]').count() == 1, "Vorlesehilfe kennt den Zustand, Anlage lässt sich öffnen")
        m.locator('[data-a="jaDruck"]').click(); fr = pg.frame_locator("dialog[open] iframe.protokoll").locator("body"); expect(fr).to_contain_text("Tom Tech"); expect(fr).not_to_contain_text("4712"); L.gut("Druck einer Anlage"); pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")
        pg.click(Z("") + " .sl-kopf"); L.pruefe(pg.locator(Z("") + ' .sl-mehr a[href^="#/anlage/"]').count() == 0, "„Ganzer Auftrag“ ohne „Anlage öffnen“"); pg.click(Z("") + " .sl-kopf")
        # ---- Mangel: führt in seinen Schritt; alles nachgewiesen
        pg.click(Z("a2") + " .sl-kopf"); m2 = pg.locator(Z("a2") + ' .ja-werte a[href="#/auftrag/au1/phase-e1"]'); expect(m2).to_contain_text("Motor <i>klemmt</i>"); expect(pg.locator(Z("a2") + " .sl-mehr")).to_contain_text("Halle Nord"); L.gut("Mangel mit Ort, führt in seinen Schritt")
        L.pruefe("0 Stk." not in pg.inner_text(Z("a2")), "kein Material mit Menge 0"); pg.click(Z("a2") + " .sl-kopf")
        for i in ("m3", "m4"): speichere(pg, "buchung", i, {"weg": True})
        ruhe(pg); L.pruefe(zellen("a2")[3] == "vollständig", "alles nachgewiesen: „vollständig“", zellen("a2"))
        # ---- viele offene Aufgaben, Anlage nicht auf dem Gerät
        for i in range(7): speichere(pg, "aufgabe", "v%d" % i, {"auftrag": "au1", "titel": "Punkt %d" % i, "anlage": "a3", "erledigt": "", "frist": "2020-01-01" if i == 6 else ""})
        ruhe(pg); pg.click(Z("a3") + " .sl-kopf"); w = pg.locator(Z("a3") + " .ja-werte li"); expect(w).to_have_count(6); expect(w.last).to_have_text("… 2 weitere"); expect(w.first).to_contain_text("Punkt 6"); L.gut("höchstens fünf offene Punkte, Überfälliges zuerst, dann die Zahl der weiteren")
        for i in range(7): speichere(pg, "aufgabe", "v%d" % i, {"weg": True})
        ruhe(pg); pg.click(Z("a3") + " .sl-kopf"); speichere(pg, "auftrag", "au1", {"anlagen": ["a1", "a2", "fehlt"]}); speichere(pg, "aufgabe", "w1", {"auftrag": "au1", "titel": "Rest", "anlage": "a3", "erledigt": ""}); ruhe(pg); pg.click(Z("fehlt") + " .sl-kopf")
        L.pruefe("Anlage nicht verfügbar" in pg.inner_text(Z("fehlt")) and pg.locator(Z("fehlt") + ' a[href^="#/anlage/"]').count() == 0, "fehlende Anlage: Hinweis statt totem Link"); L.pruefe("2 Aufgaben" in pg.inner_text("#ja-summe") and "1 Aufgabe" in pg.inner_text(Z("a3")), "Anlage nicht mehr im Auftrag: Offenes bleibt sichtbar"); speichere(pg, "aufgabe", "w1", {"weg": True}); speichere(pg, "auftrag", "au1", {"anlagen": ["a1", "a2", "a3"]}); ruhe(pg)
        # ---- Handy
        pg.set_viewport_size({"width": 390, "height": 844}); ruhe(pg); bild(pg, "handy-offen")
        klein = pg.evaluate("[...document.querySelectorAll('#ja-liste .sl-kopf, #ja-liste .sl-mehr a, #ja-liste .sl-mehr button')].filter(x => x.checkVisibility() && x.getBoundingClientRect().height < 44).map(x => x.textContent.trim())")
        L.pruefe(not klein, "Handy: Tippflächen mindestens 44 px", klein)
        pg.click(Z("a1") + " .sl-kopf"); ruhe(pg); bild(pg, "handy"); h = pg.locator("#ja-liste").bounding_box()["height"]; L.pruefe(h <= 520, "Handy: drei Anlagen samt Summe auf einen Blick", h)
        L.pruefe("Nachweise offen" in pg.inner_text(Z("a1")) and "nichts gebucht" in pg.inner_text(Z("a3")) and "–" not in pg.inner_text("#ja-liste"), "Handy: Zahlen mit Wort, leere Angaben entfallen", pg.inner_text("#ja-liste"))
        for b_, h_ in ((390, 844), (320, 640), (844, 390)):
            pg.set_viewport_size({"width": b_, "height": h_}); ruhe(pg); L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "%d px breit: nichts läuft über den Rand" % b_)
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
