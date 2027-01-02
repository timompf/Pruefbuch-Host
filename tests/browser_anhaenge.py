"""Browsertest Anhänge im Auftrag (Entwurf 2026-12-30-anhaenge-auftrag-design.md): hochladen mit Art, Anlage, Schritt und „Auswerten“, Liste und Filter,
aus einem Schritt, auswerten (Plan, Meldegruppen, Lautsprecher, Blockschaltbild, Datei der Zentrale), umordnen, ohne Verbindung, Handy.
Aufruf: python tests/browser_anhaenge.py (BILDER=<Ordner> legt Bildschirmfotos ab)"""
import sys, os, json
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, ok, warte, HIER
from sicherheit_test import req

L = Lauf("Anhänge im Auftrag")
E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
U = aufbauen(weitere=(
    E("a2", "anlage", objekt="o1", typ="SAA", name="Sprachalarm", anr="4712"),
    E("au1", "auftrag", anlage="a1", anlagen=["a1", "a2"], nummer="2026-118", titel="Erweiterung Halle", datum="2026-12-01", status="offen", techniker="Ada Admin"),
    E("p1", "pruefung", anlage="a1", auftrag="au1", art="Inbetriebnahme", jahr=2026, datum="2026-12-20", tage=["2026-12-20"], status="laufend", techniker=["Ada Admin"]),
    E("e2", "einsatz", anlage="a2", auftrag="au1", art="instandsetzung", titel="Lautsprecher setzen", datum="2026-12-21", status="offen", techniker="Ada Admin"),
    E("au2", "auftrag", anlage="a1", anlagen=["a1"], nummer="2026-119", titel="Klein", datum="2026-12-02", status="offen")))
B = os.path.join(HIER, "beispieldaten")
D = "dialog[open] "
dat = lambda n, roh=b"x", m="": {"name": n, "mimeType": m or "application/octet-stream", "buffer": roh}
lies = lambda n: open(os.path.join(B, n), "rb").read()
BILD = lies("foto_mangel.png")
MG = "MG;Melder;Typ;Text\n1;1;ORM;Flur EG\n1;2;ORM;Flur EG\n5;1;DKM;Ausgang Nord\n".encode()
LS = "Linien-nummer;Anzahl;A/B;Typ;Etage;Lautsprecher-Ort;Verstärker\n1;4;A;Decke;EG;Verkauf;V1\n".encode()
auf = lambda pg, a="au1": (pg.goto(U.host + "/#/auftrag/%s/anhaenge" % a), pg.wait_for_selector("#au-anhaenge"))
neu = lambda pg, *fs: (pg.click('[data-a="ahNeu"]'), pg.wait_for_selector(D + "#ah-dateien", state="attached"), pg.set_input_files(D + "#ah-wahl", files=list(fs)))
zeile = lambda pg, n: pg.locator("#ah-liste li", has=pg.locator('[data-name="%s"]' % n))
karte = lambda pg, n: pg.locator(D + ".ah-datei", has=pg.locator(".ah-kopf b", has_text=n))
dateien = lambda: {f["name"]: f for f in req(U.host, "/api/dateien?bezuege=auftrag:au1,vorgang:p1,vorgang:e2,auftrag:au2", None, U.tok["admin"])[1]["liste"]}


def bild(pg, n):
    if os.environ.get("BILDER"):
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(os.environ["BILDER"], n + ".png"))


def ohne_auswerten(pg):
    an = pg.locator(D + '[data-ah=ausw][aria-checked=true]')
    while an.count(): an.first.click()


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        auf(pg); expect(pg.locator("#ah-liste")).to_contain_text("Noch keine Anhänge")
        t = pg.locator("#au-reiter a").all_inner_texts(); L.pruefe(t.index("Anhänge") == t.index("Notizen") + 1, "„Anhänge“ steht in der Leiste unter „Notizen“", t)
        # ---- mehrere Dateien, Arten, Zuordnung
        pg.click('[data-a="ahNeu"]'); pg.wait_for_selector(D + "#ah-dateien", state="attached")
        L.pruefe(pg.locator(D + "button[value=ok]").is_disabled() and not pg.locator(D + "#ah-ziel").is_visible(), "ohne Datei: nichts zuzuordnen, Hochladen gesperrt"); bild(pg, "0-leer-pc")
        pg.set_input_files(D + "#ah-wahl", files=[dat("Meldegruppen Halle.csv", MG), dat("scan0001.pdf", b"%PDF-1.4"), dat("IMG_1.png", BILD, "image/png"), dat("IMG_2.heic", b"x")])
        L.pruefe("IMG_2.heic" in pg.inner_text(D + "#ah-nein") and pg.locator(D + ".ah-datei").count() == 3, "nicht erlaubter Dateityp wird gleich genannt", pg.inner_text(D + "#ah-nein"))
        art = lambda n: karte(pg, n).locator("select[data-ah=art]")
        L.pruefe([art(n).input_value() for n in ("Meldegruppen", "scan0001", "IMG_1")] == ["Meldegruppenverzeichnis", "", "Foto"], "Art vorgeschlagen, Unklares bleibt offen")
        ok(pg); L.pruefe("scan0001.pdf" in pg.inner_text(D + "form > .fehler") and art("scan0001").get_attribute("aria-invalid") == "true", "ohne Art kein Hochladen", pg.inner_text(D + "form > .fehler"))
        art("scan0001").select_option("Plan"); sch = karte(pg, "scan0001").locator("[data-ah=ausw]"); L.pruefe(sch.get_attribute("aria-checked") == "true" and "Pläne" in karte(pg, "scan0001").locator(".ah-folge").inner_text(), "Plan: Auswerten an, Folge steht darunter")
        art("scan0001").select_option("Lieferschein"); L.pruefe(sch.count() == 0 and not pg.inner_text(D + "form > .fehler"), "Lieferschein: nichts auszuwerten")
        pg.select_option(D + "#ah-z-schritt", "e2"); L.pruefe(pg.input_value(D + "#ah-z-anlage") == "a2" and karte(pg, "Meldegruppen").locator("[data-ah=ausw]").is_disabled() and "keine Meldegruppen" in karte(pg, "Meldegruppen").locator(".ah-folge").inner_text(), "Schritt gewählt: Anlage folgt; an der SAA keine Meldegruppen")
        k = karte(pg, "IMG_1"); k.locator("[data-ah=eigen]").click(); k.locator('select[id$="-schritt"]').select_option(""); k.locator('select[id$="-anlage"]').select_option("*")
        pg.select_option(D + "#ah-z-schritt", "p1"); L.pruefe(pg.input_value(D + "#ah-z-anlage") == "a1" and k.locator('select[id$="-anlage"]').input_value() == "*", "eigene Zuordnung einer Datei bleibt")
        bild(pg, "2-hinzufuegen-pc"); ohne_auswerten(pg); L.pruefe("nur abgelegt" in karte(pg, "Meldegruppen").inner_text(), "Auswerten aus: wird nur abgelegt")
        ok(pg); expect(pg.locator("#ah-liste li")).to_have_count(3); expect(pg.locator("#ah-liste")).not_to_contain_text("wartet"); f = dateien()
        L.pruefe((f["Meldegruppen Halle.csv"]["kat"], f["Meldegruppen Halle.csv"]["bezug"], f["Meldegruppen Halle.csv"]["anlage"]) == ("Meldegruppenverzeichnis", "vorgang:p1", "a1"), "Verzeichnis: Art, Schritt, Anlage am Server", f)
        L.pruefe((f["IMG_1.png"]["bezug"], f["IMG_1.png"]["meta"].get("ganzerAuftrag")) == ("auftrag:au1", True) and f["scan0001.pdf"]["kat"] == "Lieferschein", "Foto zum ganzen Auftrag, Lieferschein", f["IMG_1.png"])
        L.pruefe("3" in pg.inner_text('#au-reiter [data-reiter="anhaenge"]') and pg.locator(".ah-foto img").evaluate("async i => { for (let n = 0; n < 50 && !i.naturalWidth; n++) await new Promise(r => setTimeout(r, 100)); return i.naturalWidth > 0; }"), "Anzahl in der Leiste, Foto als Kachel")
        pg.click('.ah-filter [data-k="verzeichnisse"]'); L.pruefe(pg.locator("#ah-liste li").count() == 1 and pg.locator('.ah-filter [data-k="verzeichnisse"]').get_attribute("aria-pressed") == "true", "Filter"); pg.click('.ah-filter [data-k=""]')
        # ---- später auswerten: Abbruch, dann Übernahme in den Entwurf der laufenden Inbetriebnahme
        z = zeile(pg, "Meldegruppen Halle.csv"); expect(z).to_contain_text("nicht ausgewertet"); z.locator('.b[data-a="ahAuswerten"]').click()
        expect(pg.locator(D + ".dlg-lauf")).to_contain_text("Meldegruppen Halle.csv"); pg.wait_for_selector(D + "#mi-vorschau table"); bild(pg, "5-auswerten-pc"); pg.locator(D + "footer [data-zu]").click()
        expect(z).to_contain_text("nicht ausgewertet"); L.gut("Vorschau abgebrochen: bleibt „nicht ausgewertet“")
        z.locator('.b[data-a="ahAuswerten"]').click(); pg.wait_for_selector(D + "#mi-vorschau table"); ok(pg); expect(z.locator(".marke.gruen")).to_have_text("ausgewertet")
        L.pruefe("eg_5" in hol(pg, "p1") and not any(g["mg"] == 5 for g in hol(pg, "a1")["gruppen"]), "Meldegruppen im Entwurf, nicht in der Anlage", [k for k in hol(pg, "p1") if k.startswith("eg_")])
        # ---- eine verspätete ältere Antwort (vor dem Auswerten abgefragt) ersetzt den neueren Stand nicht: der Knopf führt trotzdem zum Ziel
        alt = []
        def spaet(r):
            if alt: return r.continue_()
            x = r.fetch(); d = x.json(); alt.append((r, d)); [f["meta"].pop("ziel", None) for f in d["liste"]]
        NZ = "async () => (await import('/js/kern.js')).UI.neuZeichnen()"
        pg.wait_for_timeout(1500); pg.route("**/api/dateien?bezuege=*", spaet); pg.evaluate(NZ)
        for _ in range(50):
            if alt: break
            pg.wait_for_timeout(100)
        with pg.expect_response("**/api/dateien?bezuege=*"): pg.evaluate(NZ)
        pg.wait_for_timeout(300); alt[0][0].fulfill(json=alt[0][1]); pg.wait_for_timeout(300); pg.unroute("**/api/dateien?bezuege=*")
        z.locator('.b[data-a="ahZiel"]').click(); pg.wait_for_selector('#ia-reiter a.aktiv[data-r="mg"]'); L.gut("„Zur Liste“ öffnet den Entwurf bei den Meldegruppen")
        # ---- beim Hochladen auswerten: zwei Dateien nacheinander
        auf(pg); neu(pg, dat("Grundriss EG.png", lies("plan_bild.png"), "image/png"), dat("Schema.json", lies("buildwatch_blockschaltbild.json")))
        L.pruefe([karte(pg, n).locator("[data-ah=ausw]").get_attribute("aria-checked") for n in ("Grundriss", "Schema")] == ["true", "true"], "Plan und BuildWatch: Auswerten vorgewählt")
        ok(pg); warte(pg, "document.querySelectorAll('#ah-liste .marke.gruen').length === 3 || document.querySelector('dialog[open]')", 90000)
        # Das Fortschrittsfenster schließt sich selbst: in einem Zug suchen und schließen, sonst verschwindet der Knopf vor dem Klick
        while pg.evaluate("(() => { const k = [...document.querySelectorAll('dialog[open] footer [data-zu]')].at(-1); k?.click(); return !!k || !!document.querySelector('dialog[open]'); })()"): pg.wait_for_timeout(300)
        expect(pg.locator("#ah-liste .marke.gruen")).to_have_count(3, timeout=60000)
        PL = liste(pg, "plan"); L.pruefe([(x["name"], x["anlage"], x.get("objekt")) for x in PL] == [("Grundriss EG", "a1", "o1")] and len(PL[0]["seiten"]) == 1, "Plan steht unter „Pläne“", PL)
        DK = [d for d in liste(pg, "dokument") if d["art"] == "blockschaltbild"]; L.pruefe(len(DK) == 1 and DK[0]["auftrag"] == "au1" and DK[0]["bild"]["knoten"], "änderbares Blockschaltbild im Auftrag", len(DK)); bild(pg, "1-anhaenge-pc")
        zeile(pg, "Grundriss EG.png").locator('.b[data-a="ahZiel"]').click(); warte(pg, "location.hash.startsWith('#/plan/')"); L.gut("„Zum Plan“")
        # ---- Umordnen und Angaben
        auf(pg); z = zeile(pg, "scan0001.pdf"); z.locator("summary").click(); z.locator('[data-a="ahAngaben"]').click(); pg.select_option(D + "#ah-a-schritt", "e2"); pg.select_option(D + "#ah-art", "Prüfbericht"); pg.fill(D + '[data-k="notiz"]', "<b>SV</b>"); bild(pg, "6-angaben-pc"); ok(pg)
        expect(z).to_contain_text("Prüfbericht"); expect(z).to_contain_text("<b>SV</b>"); x = dateien()["scan0001.pdf"]; L.pruefe((x["bezug"], x["anlage"], x["kat"]) == ("vorgang:e2", "a2", "Prüfbericht"), "umgeordnet: Schritt, Anlage, Art", x)
        # ---- aus dem Schritt
        pg.goto(U.host + "/#/auftrag/au1/phase-e2/dokumente"); expect(pg.locator("#ph-dokliste")).to_contain_text("scan0001.pdf"); L.pruefe("Meldegruppen" not in pg.inner_text("#ph-dokliste"), "Schritt zeigt nur seine Dateien")
        neu(pg, dat("Lautsprecher Halle.csv", LS)); L.pruefe((pg.input_value(D + "#ah-z-schritt"), pg.input_value(D + "#ah-z-anlage")) == ("e2", "a2") and karte(pg, "Lautsprecher").locator("[data-ah=ausw]").get_attribute("aria-checked") == "true", "aus dem Schritt: Schritt und Anlage vorgewählt")
        ok(pg); pg.wait_for_selector(D + "button[value=ok]:has-text('Anlagenänderung anlegen')"); L.gut("Linien an gesperrter Anlage: nur über eine Anlagenänderung"); pg.locator(D + "footer [data-zu]").click(); expect(pg.locator("#ph-dokliste")).to_contain_text("Lautsprecher Halle.csv")
        auf(pg); z = zeile(pg, "Lautsprecher Halle.csv"); z.locator('.b[data-a="ahAuswerten"]').click(); ok(pg); pg.wait_for_selector(D + '[data-k="datum"]'); pg.fill(D + '[data-k="titel"]', "Lautsprecherlinien"); ok(pg); pg.wait_for_selector(D + "#lv-vorschau table"); ok(pg)
        warte(pg, "!document.querySelector('dialog[open]')"); auf(pg); expect(zeile(pg, "Lautsprecher Halle.csv").locator(".marke.gruen")).to_be_visible()
        AE = [x for x in liste(pg, "pruefung") if x["anlage"] == "a2"]; L.pruefe(len(AE) == 1 and AE[0]["auftrag"] == "au1" and any(k.startswith("el_sssaalinien_") for k in AE[0]) and not (hol(pg, "a2").get("geraete") or {}).get("ssaalinien"), "Linien im Entwurf der neuen Anlagenänderung dieses Auftrags", AE)
        # ---- Datei der Zentrale: öffnet „Import & Zentrale“ im Vorgang
        neu(pg, dat("Export.csv", lies("hekatron_subscriber.csv"))); karte(pg, "Export").locator("select[data-ah=art]").select_option("Zentralendatei"); pg.select_option(D + "#ah-z-schritt", "p1"); ok(pg)
        pg.wait_for_selector("#iz-quelle"); L.pruefe("Export.csv" in pg.inner_text("#iz-quelle") and "phase-p1" in pg.evaluate("location.hash"), "Datei der Zentrale öffnet „Import & Zentrale“ im Vorgang", pg.inner_text("#iz-quelle"))
        # ---- unlesbar: Meldung, bleibt abgelegt
        auf(pg); neu(pg, dat("Schema alt.json", b"{kaputt")); ok(pg); expect(pg.locator(".toast, #toasts").first).to_contain_text("nicht ausgewertet"); expect(zeile(pg, "Schema alt.json")).to_contain_text("nicht ausgewertet"); L.gut("unlesbare Datei: Meldung, bleibt „nicht ausgewertet“")
        # ---- Entfernen
        z = zeile(pg, "Schema alt.json"); z.locator("summary").click(); z.locator('[data-a="loWeg"]').click(); pg.locator(D + "button[value=ok]").click(); expect(z).to_have_count(0); L.gut("entfernt")
        # ---- eine Anlage, kein Schritt: nichts zuzuordnen; ohne Verbindung
        auf(pg, "au2"); pg.context.set_offline(True); neu(pg, dat("Vertrag.pdf", b"%PDF-1.4")); L.pruefe(not pg.locator(D + "#ah-ziel").is_visible(), "eine Anlage, kein Schritt: keine Zuordnung nötig"); ok(pg)
        z = zeile(pg, "Vertrag.pdf"); expect(z).to_contain_text("wartet auf Upload"); z.locator("summary").click(); z.locator('[data-a="ahAngaben"]').click(); pg.select_option(D + "#ah-art", "Angebot"); ok(pg); expect(z).to_contain_text("Angebot"); bild(pg, "7-ohne-verbindung-pc")
        pg.context.set_offline(False); pg.evaluate("import('./js/speicher.js').then(m => m.abgleichen && m.abgleichen())"); auf(pg, "au2")
        for _ in range(60):
            if "Vertrag.pdf" in dateien(): break
            pg.wait_for_timeout(500)
        L.pruefe(dateien().get("Vertrag.pdf", {}).get("kat") == "Angebot", "nach der Verbindung hochgeladen, mit der geänderten Art", list(dateien()))
        # ---- Handy: nichts ragt hinaus, jede von mehreren Dateien lässt sich eigens zuordnen, Menü am unteren Rand klappt nach oben auf
        pg.set_viewport_size({"width": 390, "height": 844}); auf(pg)
        breit = lambda: pg.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open] *')].every(e => e.getBoundingClientRect().right <= innerWidth)")
        neu(pg, dat("Meldegruppen Anbau.csv", MG), dat("Grundriss_EG_Erweiterung_Verwaltungsgebaeude_Nord_Revision_03.pdf", b"%PDF-1.4"))
        L.pruefe(pg.locator(D + "[data-ah=eigen]").count() == 2, "mehrere Dateien: jede einzeln zuzuordnen, auch die erste"); karte(pg, "Grundriss").locator("[data-ah=eigen]").click()
        L.pruefe(breit(), "Handy: Dialog passt in die Breite"); bild(pg, "3-hinzufuegen-handy"); pg.locator(D + "footer [data-zu]").click()
        if pg.locator("dialog[open]").count(): ok(pg)
        pg.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())"); pg.wait_for_timeout(300); s = zeile(pg, "Meldegruppen Halle.csv").locator("summary"); s.evaluate("e => scrollTo(0, scrollY + e.getBoundingClientRect().bottom - innerHeight + 70)"); s.click(); pg.wait_for_timeout(200)
        L.pruefe(pg.evaluate("(() => { const d = document.querySelector('#ah-liste details[open]'), m = d.querySelector('.mehr-liste').getBoundingClientRect(); return m.bottom <= d.getBoundingClientRect().top + 1 && m.top > document.querySelector('header.kopf').getBoundingClientRect().bottom; })()") and breit(), "Handy: Menü am unteren Rand klappt nach oben auf"); bild(pg, "4-liste-handy")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
