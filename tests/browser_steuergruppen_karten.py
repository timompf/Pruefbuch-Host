"""Browsertest Lastenheft 16.12.2026 (3.1 B1, 3.2 B2, Task 3.3): Steuergruppen in der Anlagentechnik. Seit 29.12.2026 als Übersicht
nach Art geordnet statt als Karten: je Gruppe eine Zeile mit Nummer, Art, Auslöser (Steuermatrix), Ausgang und letzter Prüfung; ein Klick klappt die Einzelheiten auf und
öffnet keinen Dialog, „Bearbeiten“ ist ein Knopf darin; Dialog mit Arten in Gruppen, Ausgang 24 V/12 V und bedingten Feldern; in der Prüfung je Gruppe eine
Zeile mit Combobox für alle Einheiten, ⌄ klappt die Einheiten auf, „Alle offenen Gruppen i. O.“ oben, funktionale Kette am Listenende.
Aufruf: python tests/browser_steuergruppen_karten.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, ok, technik_frei, vorgang_offen, sync_playwright, ruhe

L = Lauf("Übersicht der Steuergruppen")
ST = [{"id": "s1", "gruppe": "Sirenen OG", "art": "Sirene/Akustik", "anz": 3, "orte": "Flur links\nFlur rechts\nTreppe", "nr": "101", "anschluss": "Ring 1", "kontakt": "Schließer"},
      {"id": "s2", "gruppe": "Blitzleuchte", "art": "Blitzleuchte", "anz": 1, "durch": "alle MG"},
      {"id": "s3", "gruppe": "RWA Halle", "art": "RWA", "anz": 1},
      {"id": "s4", "gruppe": "Lüftung", "art": "Lüftung", "anz": 1}]
U = aufbauen(anlage={"steuer": ST, "sm_z1": {"steuer": ["s1"], "art": "mg", "mg": [1], "bereiche": [{"von": 4, "bis": 9}], "bedingung": "2m"}})
try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1280)
        technik_frei(pg, "a1")
        pg.goto(U.host + "/#/anlage/a1/technik/steuer"); pg.wait_for_selector("#sg-uebersicht .sl-zeile"); Z = lambda i: '#sg-uebersicht .sl-zeile[data-id="%s"]' % i
        L.pruefe(pg.locator("#sg-uebersicht .sl-gruppe h3").all_inner_texts() == ["Alarmierung 2", "Rauch und Lüftung 2"], "nach Art geordnet, mit Anzahl", pg.locator("#sg-uebersicht .sl-gruppe h3").all_inner_texts())
        k1 = pg.inner_text(Z("s1"))
        L.pruefe(all(x in k1 for x in ("101", "Sirenen OG", "Sirene/Akustik", "3×", "MG 1, 4–9 (2M)", "Schließer", "noch keine")) and "Ring 1" not in k1, "Zeile zugeklappt: Nummer, Art, Anzahl, Auslöser aus der Steuermatrix, Ausgang, letzte Prüfung", k1)
        L.pruefe("alle MG" in pg.inner_text(Z("s2")), "ohne Zuordnung: Text „Auslösung durch“")
        pg.click(Z("s1") + " .sl-kopf"); k1 = pg.inner_text(Z("s1"))
        L.pruefe(pg.locator("dialog[open]").count() == 0 and "Ring 1" in k1 and "Flur rechts" in k1 and pg.get_attribute(Z("s1") + " .sl-kopf", "aria-expanded") == "true", "einfacher Klick klappt die Einzelheiten auf, öffnet keinen Dialog", k1)
        L.pruefe(pg.locator(Z("s1") + " .sl-knoepfe [data-a]").evaluate_all("K => K.map(k => k.dataset.a)") == ["steuerKopie", "sgMatrix", "steuerWeg"] and pg.locator(Z("s1") + " .sl-bearb [data-a=steuerBearb]").count() == 1, "„Bearbeiten“ in der Zeile; aufgeklappt Kopieren, Steuermatrix, Löschen")
        pg.click(Z("s1") + " .sl-kopf"); L.pruefe("Ring 1" not in pg.inner_text(Z("s1")), "zweiter Klick klappt zu")
        # Angaben fehlen
        pg.click('[data-a="slFehlt"]'); L.pruefe(pg.locator("#sg-uebersicht .sl-zeile:visible").count() == 4 and pg.get_attribute('[data-a="slFehlt"]', "aria-pressed") == "true", "„Angaben fehlen“ zeigt unvollständige Gruppen (ohne Angabe, was der Ausgang schaltet)"); pg.click('[data-a="slFehlt"]')
        # Bearbeiten: Ausgang 24 V, bedingte Felder
        pg.locator(Z("s3") + " .sl-kopf").focus(); pg.keyboard.press("Enter"); pg.click(Z("s3") + ' [data-a="steuerBearb"]'); pg.wait_for_selector("dialog[open] #f-gruppe")
        L.pruefe(pg.input_value("dialog[open] #f-gruppe") == "RWA Halle" and pg.locator("dialog[open] #f-strom").is_hidden() and pg.locator("dialog[open] #f-ue").is_hidden(), "„Bearbeiten“ öffnet die Gruppe; Strom und Übertragung nur, wo sie passen")
        pg.select_option("dialog[open] #f-schalt", "24 V schaltend"); L.pruefe(pg.locator("dialog[open] #f-strom").is_visible(), "24 V schaltend: Strom je Ausgang")
        pg.fill("dialog[open] #f-strom", "250"); pg.fill("dialog[open] #f-nr", "110"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        s3 = next(s for s in hol(pg, "a1")["steuer"] if s["id"] == "s3"); L.pruefe((s3.get("schalt"), s3.get("strom"), s3.get("nr")) == ("24 V schaltend", "250", "110") and "24 V schaltend" in pg.inner_text(Z("s3")) and pg.locator(Z("s3") + " .sl-mehr").is_visible(), "gespeichert, in der Zeile sichtbar, Zeile bleibt offen", s3)
        # neue Störungsübertragung mit eigener Art
        pg.click('[data-a="steuerNeu"]'); pg.wait_for_selector("dialog[open] #f-gruppe"); arten = pg.locator("dialog[open] #f-art optgroup").evaluate_all("G => G.map(g => g.label)")
        pg.fill("dialog[open] #f-gruppe", "ÜE: Störung"); pg.select_option("dialog[open] #f-art", "Übertragung Störung")
        L.pruefe(len(arten) >= 7 and pg.locator("dialog[open] #f-ziel").is_visible(), "Arten in Gruppen, eigene Art für die Störungsübertragung, „Meldung geht an“", arten)
        pg.select_option("dialog[open] #f-ziel", "Notruf- und Serviceleitstelle"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); ruhe(pg)
        n = next(s for s in hol(pg, "a1")["steuer"] if s["gruppe"] == "ÜE: Störung")
        L.pruefe(n["art"] == "Übertragung Störung" and pg.locator("#sg-uebersicht .sl-gruppe h3").first.inner_text().startswith("Übertragung"), "Störungsübertragung angelegt, unter „Übertragung“", n)
        for i in ("s4", n["id"]):
            pg.click(Z(i) + " .sl-kopf"); pg.click(Z(i) + ' [data-a="steuerWeg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); ruhe(pg)
        L.pruefe([s["id"] for s in hol(pg, "a1")["steuer"]] == ["s1", "s2", "s3"], "Löschen nach Rückfrage", hol(pg, "a1")["steuer"])
        pg.set_viewport_size({"width": 390, "height": 844}); ruhe(pg)
        m = pg.evaluate("() => ({ x: new Set([...document.querySelectorAll('#sg-uebersicht .sl-zeile')].map(k => Math.round(k.getBoundingClientRect().left))).size, breit: document.documentElement.scrollWidth, klein: [...document.querySelectorAll('#sg-uebersicht button, #sg-uebersicht a.b')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).length })")
        L.pruefe(m["x"] == 1 and m["breit"] <= 390 and m["klein"] == 0, "390 px: eine Spalte, nichts läuft über, Tippflächen ≥ 44 px", m)
        pg.set_viewport_size({"width": 1280, "height": 950})
        # Prüfung: je Gruppe eine Zeile
        pg.evaluate("async () => { const m = await import('./js/pruefung.js'); m.pruefungStarten('a1', 'Wartung'); }"); pg.wait_for_selector("dialog[open]"); ok(pg); pid = vorgang_offen(pg); ruhe(pg)
        pg.goto(U.host + "/#/pruefung/%s/steuer" % pid); pg.wait_for_selector("#sg-pruefung .sg-zeile")
        L.pruefe(pg.locator("#sg-pruefung .sg-zeile").count() == 3 and pg.locator("#sg-pruefung .einheiten:visible").count() == 0, "je Gruppe eine Zeile, Einheiten zugeklappt")
        alle = pg.locator('[data-a="prSteuerOk"]').bounding_box(); erste = pg.locator("#sg-pruefung .sg-zeile").first.bounding_box()
        L.pruefe(alle["y"] < erste["y"] and "Alle offenen Gruppen i. O." in pg.inner_text('[data-a="prSteuerOk"]'), "„Alle offenen Gruppen i. O.“ oben")
        f = '#sg-pruefung .sg-zeile[data-id="s1"] input[data-cb]'
        pg.fill(f, "def"); pg.wait_for_selector('#sg-pruefung .sg-zeile[data-id="s1"] .cb-liste li'); pg.keyboard.press("Enter"); ruhe(pg)
        e = hol(pg, pid).get("steuer", {}).get("s1", {})
        L.pruefe(e.get("e") == "Defekt" and e.get("einheiten") == {"1": "Defekt", "2": "Defekt", "3": "Defekt"}, "Combobox setzt das Ergebnis für alle Einheiten", e)
        pg.click('#sg-pruefung .sg-zeile[data-id="s1"] [data-a="prSgAuf"]'); pg.wait_for_selector('#sg-pruefung .einheiten[data-id="s1"]')
        pg.select_option('#sg-pruefung select[data-c="prSteuerE"][data-id="s1"][data-n="2"]', "Geprüft"); ruhe(pg)
        e = hol(pg, pid)["steuer"]["s1"]
        L.pruefe(e["einheiten"]["2"] == "Geprüft" and e["e"] == "Defekt", "⌄: Einheit einzeln, Gesamt = schlechtestes", e)
        pg.click('[data-a="prSteuerOk"]'); ruhe(pg)
        P = hol(pg, pid)["steuer"]
        L.pruefe(P["s2"]["e"] == "Geprüft" and P["s3"]["e"] == "Geprüft" and P["s1"]["e"] == "Defekt", "„Alle offenen Gruppen i. O.“ setzt nur offene", P)
        kette = pg.locator("#sg-kette").bounding_box(); letzte = pg.locator("#sg-pruefung .sg-zeile").last.bounding_box()
        L.pruefe(kette["y"] > letzte["y"] and pg.locator('#sg-kette [data-c="prSteuerKette"]').count() == 3, "funktionale Kette am Listenende, je Gruppe ein Haken")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
