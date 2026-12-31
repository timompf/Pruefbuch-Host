"""Anhänge gebündelt (31.12.2026): Unterlagen eines Auftrags stehen erst nach seinem Abschluss an der Anlage; Suche, Filter, Pläne und Dokumente in einer Liste,
„Bleibt im Auftrag“, neue Fassung, Auswählen, Fotos blättern, doppelte Datei. Nutzung: python browser_anhaenge_anlage.py (BILDER=<Ordner> legt Bilder ab)"""
import io, zipfile
from ibn_helfer import *

E = lambda i, satz, **f: {"id": i, "art": satz, "basis": 0, "felder": f}
BILD = open(os.path.join(HIER, "..", "web", "symbol-192.png"), "rb").read()
U = aufbauen(weitere=(
    E("au1", "auftrag", anlage="a1", anlagen=["a1"], nummer="2026-118", titel="Erweiterung Halle", datum="2026-12-01", status="offen", techniker="Ada Admin"),
    E("p1", "pruefung", anlage="a1", auftrag="au1", art="Inbetriebnahme", jahr=2026, datum="2026-12-20", tage=["2026-12-20"], status="laufend", techniker=["Ada Admin"]),
    E("e2", "einsatz", anlage="a1", auftrag="au1", art="instandsetzung", titel="Melder setzen", datum="2026-12-21", status="offen", techniker="Ada Admin"),
    E("au3", "auftrag", anlage="a1", anlagen=["a1"], nummer="2025-044", titel="Umbau", datum="2025-03-01", status="abgeschlossen", techniker="Ada Admin"),
    E("d1", "dokument", anlage="a1", auftrag="au1", pruefung="p1", art="blockschaltbild", titel="Blockschaltbild Halle", bloecke=[], kopf={}, fertig="", zeit="2026-12-22 10:00:00", von="Ada Admin"),
    E("d2", "dokument", anlage="a1", art="frei", titel="Einweisung Pförtner", bloecke=[], kopf={}, fertig="", zeit="2025-05-02 10:00:00", von="Ada Admin")))
L = Lauf("Anhänge an der Anlage")
D = "dialog[open] "


def hoch(name, kat, bezug, inhalt=b"%PDF-1.4 x", **meta):
    import urllib.parse as up
    s, r = req(U.host, "/api/dateien?" + up.urlencode({"anlage": "a1", "name": name, "kat": kat, "bezug": bezug, "meta": json.dumps(meta)}), None, U.tok["admin"], roh=inhalt)
    assert s == 200, (s, r); return r.get("id")


def bild(pg, n):
    if os.environ.get("BILDER"):
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"), full_page=True)


zeile = lambda pg, n: pg.locator("#ah-liste li", has=pg.locator(".ah-text > a", has_text=n))
namen = lambda pg: pg.locator("#ah-liste .ah-text > a").all_inner_texts()
an = lambda pg: (pg.goto(U.host + "/#/anlage/a1/anhaenge"), pg.wait_for_selector('#au-anhaenge[data-au="a1"]'))
im = lambda pg: (pg.goto(U.host + "/#/auftrag/au1/anhaenge"), pg.wait_for_selector('#au-anhaenge[data-au="au1"]'))
gr = lambda pg: pg.locator("#ah-liste .ah-gruppe h3").all_inner_texts()
menue = lambda pg, z, a: (z.locator("summary").click(), z.locator('.mehr-liste [data-a="%s"]' % a).click())

try:
    FID = {n: hoch(n, k, b, **m) for n, k, b, m in (
        ("Laufkarten Halle.pdf", "Feuerwehrlaufkarten", "auftrag:au1", {}), ("Übersichtsplan Werk.pdf", "Übersichtsplan", "vorgang:p1", {}), ("Lieferschein 88120.pdf", "Lieferschein", "vorgang:e2", {}),
        ("Grundriss alt.pdf", "Plan", "auftrag:au3", {"rev": "A"}), ("Datenblatt Melder.pdf", "Datenblatt", "", {"titel": "Datenblatt optischer Melder"}))}
    for n in (1, 2, 3): hoch("Foto %d.png" % n, "Foto", "vorgang:e2", BILD)
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---- Auftrag: alles in einer Liste, Übersichtsplan und Blockschaltbild getrennt
        im(pg); expect(pg.locator("#ah-liste .ah-zeile")).to_have_count(4)
        L.pruefe([g.split()[0] for g in gr(pg)] == ["Pläne", "Übersichtspläne", "Blockschaltbilder", "Unterlagen", "Fotos"], "Auftrag: Dateien, Dokument und Fotos nach Typ, Übersichtspläne und Blockschaltbilder getrennt", gr(pg))
        expect(pg.locator('#au-reiter [data-reiter="anhaenge"]')).to_contain_text("7"); L.gut("Anzahl in der Leiste mit Dokumenten"); bild(pg, "1-auftrag-pc")
        # ---- Anlage: nur Direktes und Abgeschlossenes, Hinweis auf den laufenden Auftrag
        an(pg); expect(pg.locator("#ah-liste .ah-zeile")).to_have_count(3); t = pg.inner_text("#ah-laufend")
        L.pruefe("Auftrag 2026-118 läuft noch." in t and "7 Anhänge kommen nach dem Abschluss hierher" in t, "Anlage: Hinweis nennt Auftrag und Anzahl", t)
        L.pruefe(sorted(namen(pg)) == ["Datenblatt optischer Melder", "Einweisung Pförtner", "Grundriss alt.pdf"], "Anlage: nichts aus dem laufenden Auftrag", namen(pg))
        L.pruefe("Auftrag 2025-044" in zeile(pg, "Grundriss alt").inner_text() and "Index A" in zeile(pg, "Grundriss alt").inner_text(), "Herkunft und Index stehen in der Zeile"); bild(pg, "2-anlage-laufend-pc")
        pg.click("#ah-laufend a"); pg.wait_for_url("**/auftrag/au1/anhaenge"); L.gut("„Zum Auftrag“ führt zu den Anhängen des Auftrags")
        # ---- Suche: zwei Wörter, Umlaute, Treffer hervorgehoben, Fokus bleibt; ohne Treffer; Zurücksetzen
        expect(pg.locator("#ah-liste .ah-zeile")).to_have_count(4); pg.click("#ah-suche"); pg.keyboard.type("uebersicht werk", delay=20); expect(pg.locator("#ah-liste li")).to_have_count(1)
        L.pruefe(pg.evaluate("document.activeElement.id") == "ah-suche" and pg.locator("#ah-liste mark").count() >= 2, "Suche: mehrere Wörter, Treffer hervorgehoben, Feld behält den Fokus", pg.inner_text("#ah-liste"))
        L.pruefe("1 von 7 Anhängen" in pg.inner_text("#ah-aktiv"), "Anzahl der Treffer", pg.inner_text("#ah-aktiv")); bild(pg, "3-suche-pc")
        pg.fill("#ah-suche", "gibtsnicht"); expect(pg.locator("#ah-liste")).to_contain_text("Kein Anhang passt zu „gibtsnicht“"); pg.click('[data-a="ahZurueck"]'); expect(pg.locator("#ah-liste .ah-zeile")).to_have_count(4)
        # ---- Filterfenster
        pg.click('[data-a="ahFilterDlg"]'); pg.select_option(D + '[data-ahf="wo"]', "Instandsetzung"); ok(pg); expect(pg.locator("#ah-liste li")).to_have_count(4)
        L.pruefe("Schritt: Instandsetzung" in pg.inner_text("#ah-aktiv") and pg.inner_text("#ah-filterknopf") == "Filter (1)", "Filter nach Schritt steht in Worten da", pg.inner_text("#ah-aktiv")); pg.click('[data-a="ahZurueck"]')
        pg.select_option(".ah-sort select", "name"); expect(pg.locator("#ah-liste .ah-zeile")).to_have_count(4)
        # ---- Fotos blättern
        pg.click(".ah-foto .ah-bild >> nth=0"); f = pg.locator(D + ".foto-folge"); expect(f).to_contain_text("1 von 3"); pg.keyboard.press("ArrowRight"); expect(f).to_contain_text("2 von 3"); pg.keyboard.press("PageDown"); expect(f).to_contain_text("3 von 3")
        L.pruefe(pg.locator(D + '[data-blatt="1"]').is_disabled() and "Foto 3" in pg.inner_text(D + "h2"), "Fotos blättern mit Tasten, Ende gesperrt"); expect(pg.locator(D + ".foto-gross")).to_have_js_property("naturalWidth", 192); bild(pg, "4-foto-pc"); pg.keyboard.press("Escape")
        # ---- Unterlagen der Anlage im Auftrag, neue Fassung im laufenden Auftrag
        pg.click("#ah-unterlagen summary"); u = pg.locator("#ah-uliste li", has_text="Grundriss alt"); expect(u).to_be_visible(); L.pruefe(u.locator('[data-a="ahAngaben"], [data-a="loWeg"]').count() == 0, "Unterlagen der Anlage nur zum Nachsehen"); bild(pg, "5-unterlagen-pc")
        u.locator("summary").click()
        with pg.expect_file_chooser() as fc: u.locator('[data-a="ahFassung"]').click()
        fc.value.set_files({"name": "Grundriss neu.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 neu"}); pg.wait_for_selector(D + '[data-k="rev"]')
        L.pruefe("gilt an der Anlage, bis dieser Auftrag abgeschlossen ist" in pg.inner_text(D), "neue Fassung: Dialog nennt die Folge"); pg.fill(D + '[data-k="rev"]', "B"); ok(pg); expect(zeile(pg, "Grundriss neu.pdf")).to_be_visible(); expect(pg.locator("#ah-liste")).not_to_contain_text("wartet")
        an(pg); expect(zeile(pg, "Grundriss alt.pdf")).to_be_visible(); L.pruefe("ersetzt" not in zeile(pg, "Grundriss alt.pdf").inner_text(), "an der Anlage gilt bis zum Abschluss die bisherige Fassung"); expect(pg.locator("#ah-laufend")).to_contain_text("8 Anhänge")
        # ---- Bleibt im Auftrag: Datei und Dokument
        im(pg); menue(pg, zeile(pg, "Lieferschein 88120"), "ahNurAuftrag"); expect(zeile(pg, "Lieferschein 88120")).to_contain_text("bleibt im Auftrag"); menue(pg, zeile(pg, "Blockschaltbild Halle"), "ahNurAuftrag"); expect(zeile(pg, "Blockschaltbild Halle")).to_contain_text("bleibt im Auftrag"); L.gut("„Bleibt im Auftrag“ für Datei und Dokument")
        # ---- doppelte Datei: Rückfrage, dann abbrechen
        pg.click('[data-a="ahNeu"]'); pg.wait_for_selector(D + "#ah-wahl", state="attached"); pg.set_input_files(D + "#ah-wahl", files=[{"name": "Laufkarten Halle.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 x"}]); ok(pg)
        expect(pg.locator("dialog[open]").last).to_contain_text("Schon vorhanden"); pg.locator("dialog[open]").last.locator("footer [data-zu]").click(); expect(pg.locator(D + ".ah-datei")).to_have_count(1); L.gut("doppelte Datei: Rückfrage, der Dialog bleibt"); pg.locator(D + "footer [data-zu]").click()
        # ---- Auswählen und als ZIP herunterladen
        pg.click('[data-a="ahWahl"]'); L.pruefe(pg.locator('[data-a="ahZip"]').is_disabled() and pg.locator('#ah-liste [data-c="ahHaken"]:disabled').count() == 1, "ohne Auswahl gesperrt; Dokument ohne PDF nicht wählbar")
        pg.click('[data-a="ahAlle"]'); expect(pg.locator("#ah-wahlzahl")).to_have_text("7 ausgewählt"); bild(pg, "6-auswaehlen-pc")
        hk = pg.locator("#ah-liste .ah-zeile", has_text="Laufkarten Halle").locator("input"); pg.click("#ah-liste .ah-name:has-text('Laufkarten Halle')"); L.pruefe(not hk.is_checked() and pg.locator("dialog[open]").count() == 0, "beim Auswählen setzt der Name den Haken, statt zu öffnen"); pg.click("#ah-liste .ah-name:has-text('Laufkarten Halle')"); expect(hk).to_be_checked()
        with pg.expect_download() as dl: pg.click('[data-a="ahZip"]')
        z = zipfile.ZipFile(dl.value.path()); L.pruefe(z.testzip() is None and len(z.namelist()) == 7 and "Übersichtsplan Werk.pdf" in z.namelist() and dl.value.suggested_filename.endswith(".zip"), "ZIP mit allen gewählten Dateien", (dl.value.suggested_filename, z.namelist())); pg.click('[data-a="ahWahl"]')
        # ---- Pläne: im Auftrag hochgeladen, an der Anlage erst danach
        pg.goto(U.host + "/#/auftrag/au1/plaene"); pg.click('[data-a="plNeu"]'); pg.fill(D + '[data-k="name"]', "Lageplan Nord"); pg.select_option(D + '[data-k="planart"]', "Übersichtsplan"); pg.uncheck(D + "#pl-lesen"); pg.set_input_files(D + "#pl-datei", {"name": "l.png", "mimeType": "image/png", "buffer": BILD}); ok(pg)
        warte(pg, "location.hash.startsWith('#/plan/') || !document.querySelector('dialog[open]')"); PL = liste(pg, "plan"); L.pruefe([(x["auftrag"], x["planart"]) for x in PL] == [("au1", "Übersichtsplan")], "Plan merkt sich Auftrag und Art", PL)
        im(pg); z = zeile(pg, "Lageplan Nord"); expect(z).to_contain_text("Übersichtsplan"); L.pruefe(pg.locator("#ah-liste", has_text="l.png").count() == 0, "Plan steht einmal da, nicht je Seite")
        pg.goto(U.host + "/#/anlage/a1/plaene"); expect(pg.locator(".ah-laufend")).to_contain_text("1 Plan kommt nach dem Abschluss hierher"); L.pruefe(pg.locator(".planliste a", has_text="Lageplan Nord").count() == 0, "Anlage › Pläne: Hinweis statt Plan"); bild(pg, "7-anlage-plaene-pc")
        # ---- Abschluss: Rückfrage nennt den Übergang, danach steht alles an der Anlage, außer was im Auftrag bleibt
        pg.goto(U.host + "/#/auftrag/au1/anhaenge"); pg.wait_for_selector("#au-anhaenge")
        pg.evaluate("async () => { const m = await import('/js/kern.js'); window.__f = m.A.abAbschliessen({ dataset: { au: 'au1' } }); }")
        pg.wait_for_selector(D); t = pg.inner_text(D); L.pruefe("7 Anhänge" in t and "2 bleiben im Auftrag" in t, "Abschluss nennt, was zur Anlage geht", t); bild(pg, "8-abschluss-pc"); pg.locator(D + "footer [data-zu]").click()
        r = U.sync(U.host, U.A, {"id": "au1", "art": "auftrag", "basis": 10**9, "felder": {"status": "abgeschlossen"}}); an(pg)
        for _ in range(60):
            if pg.evaluate("async () => (await import('/js/speicher.js')).hol('au1').status") == "abgeschlossen": break
            pg.evaluate("async () => (await import('/js/speicher.js')).abgleich()"); pg.wait_for_timeout(300)
        expect(pg.locator("#ah-laufend li")).to_have_count(0); N = namen(pg)
        L.pruefe(sorted(N) == ["Datenblatt optischer Melder", "Einweisung Pförtner", "Grundriss neu.pdf", "Lageplan Nord", "Laufkarten Halle.pdf", "Übersichtsplan Werk.pdf"] and pg.locator(".ah-foto").count() == 3, "nach dem Abschluss: alles da, Ersetztes und „Bleibt im Auftrag“ nicht", N); bild(pg, "9-anlage-pc")
        pg.click('[data-a="ahFilterDlg"]'); pg.check(D + '[data-ahf="alte"]'); ok(pg); expect(zeile(pg, "Grundriss alt.pdf")).to_contain_text("ersetzt"); pg.click('[data-a="ahZurueck"]'); L.gut("ältere Fassungen über den Filter")
        # ---- an der Anlage hochladen, ohne Auftrag; Angaben; auch ohne Verbindung
        pg.context.set_offline(True); pg.click('[data-a="ahNeu"]'); pg.wait_for_selector(D + "#ah-wahl", state="attached"); pg.set_input_files(D + "#ah-wahl", files=[{"name": "Vertrag Wartung.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 v"}])
        L.pruefe(not pg.locator(D + "#ah-ziel").is_visible(), "Anlage: nichts zuzuordnen"); pg.click(D + ".ah-genau summary"); pg.fill(D + '.ah-genau [data-k="titel"]', "Wartungsvertrag 2027"); ok(pg); expect(zeile(pg, "Wartungsvertrag 2027")).to_contain_text("wartet auf Upload"); pg.context.set_offline(False)
        pg.evaluate("import('/js/speicher.js').then(m => m.abgleich())"); expect(zeile(pg, "Wartungsvertrag 2027")).not_to_contain_text("wartet", timeout=30000); L.gut("an der Anlage ohne Verbindung hochgeladen, danach gesendet")
        menue(pg, zeile(pg, "Wartungsvertrag 2027"), "ahAngaben"); pg.fill(D + '[data-k="notiz"]', "bis 31.12.2029"); ok(pg); expect(zeile(pg, "Wartungsvertrag 2027")).to_contain_text("bis 31.12.2029")
        # ---- wieder geöffnet: verschwindet an der Anlage von selbst
        U.sync(U.host, U.A, {"id": "au1", "art": "auftrag", "basis": 10**9, "felder": {"status": "offen"}}); pg.evaluate("async () => { const m = await import('/js/speicher.js'); for (let i = 0; i < 40 && m.hol('au1').status !== 'offen'; i++) { await m.abgleich(); await new Promise(r => setTimeout(r, 200)); } }"); an(pg)
        expect(pg.locator("#ah-laufend li")).to_have_count(1); expect(zeile(pg, "Laufkarten Halle")).to_have_count(0); expect(zeile(pg, "Grundriss alt.pdf")).to_be_visible(); L.gut("wieder geöffnet: nur noch im Auftrag, die bisherige Fassung gilt wieder")
        # ---- Reiter „Dokumente“ erstellt nur noch; Handy: nichts ragt hinaus, Tippflächen
        pg.goto(U.host + "/#/anlage/a1/dokumente"); expect(pg.locator("#dokl")).to_contain_text("Aus den Daten erzeugen"); L.pruefe(pg.locator("#doktab").count() == 0, "Reiter „Dokumente“: nur erstellen")
        pg.set_viewport_size({"width": 390, "height": 844})
        for hin, n in ((an, "anlage"), (im, "auftrag")):
            hin(pg); expect(pg.locator("#ah-liste .ah-zeile").first).to_be_visible(); pg.wait_for_timeout(300)
            L.pruefe(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy: %s passt in die Breite" % n)
            klein = pg.evaluate("[...document.querySelectorAll('#au-anhaenge :is(button,summary,input,select,a.b)')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height < 43.5).map(e => e.outerHTML.slice(0, 120))"); L.pruefe(not klein, "Handy: Tippflächen 44 px (%s)" % n, klein); bild(pg, "10-%s-handy" % n)
        T = pg.evaluate("() => [...document.querySelectorAll('#ah-liste .ah-zeile')].map(l => { const r = l.getBoundingClientRect(); l.scrollIntoView({ block: 'center' }); const q = l.getBoundingClientRect(), e = document.elementFromPoint(q.left + 20, q.top + q.height / 2); return [Math.round(r.height), !!e?.closest('.ah-text > a')]; })"); L.pruefe(T and all(h >= 44 and a for h, a in T), "Handy: die ganze Zeile öffnet den Anhang", T)
        z = zeile(pg, "Übersichtsplan Werk"); z.locator("summary").click(); L.pruefe(z.locator('.mehr-liste [data-a="ahAuswerten"]').is_visible(), "Handy: „Auswerten“ steht im Menü"); bild(pg, "11-menue-handy")
        # Reiter kam erst an, als die Seite schon verlassen war: nichts anfassen (sonst Skriptfehler, und der offene Auftrag bekäme die Anhänge der Anlage)
        f = pg.evaluate("async () => { const [m, sp] = await Promise.all([import('./js/anhaengeui.js'), import('./js/speicher.js')]), c = document.createElement('section'); try { await m.anlageSeite(c, sp.hol('a1')); } catch (e) { return String(e); } return c.innerHTML.length; }")
        L.pruefe(f == 0, "Seite schon verlassen: der nachgeladene Reiter zeichnet nicht mehr", f)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
