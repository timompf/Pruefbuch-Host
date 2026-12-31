"""Browsertest Pläne und Dateien der Anlage bei langsamem Hochladen (31.12.2026): Die Liste wird von selbst vollständig, auch wenn eine Datei länger braucht,
ein Fenster offen ist oder die Verbindung erst später da ist.
Aufruf: python tests/browser_plaene_hochladen.py"""
import sys, os
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, ok

L = Lauf("Pläne hochladen, langsame Verbindung")
U = aufbauen()
PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
pdf = lambda n: {"name": n, "mimeType": "application/pdf", "buffer": PDF}
HALT, GEHALTEN = set(), []


def hochladen(r):
    """Hochladen der Dateien in HALT anhalten, bis der Test sie freigibt"""
    if r.request.method == "POST" and any(n in r.request.url for n in HALT): GEHALTEN.append(r)
    else: r.continue_()


def frei():
    HALT.clear()
    while GEHALTEN: GEHALTEN.pop().continue_()


def waehlen(pg, knopf, *namen):
    with pg.expect_file_chooser() as fc: pg.locator(knopf).first.click()
    fc.value.set_files([pdf(n) for n in namen])


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.route("**/api/dateien?*", hochladen)
        pg.goto(U.host + "/#/anlage/a1/dokumente"); pg.locator('#doktab [data-dt="pl"]').click(); expect(pg.locator("p.leer", has_text="Noch keine Pläne")).to_be_visible()
        Z, W = pg.locator("#plal tbody tr"), pg.locator("#dokl .hinweis")
        # ---- zwei Pläne, der zweite braucht lange
        HALT.add("Obergeschoss"); waehlen(pg, '[data-a="plaHoch"]', "Erdgeschoss.pdf", "Obergeschoss.pdf"); ok(pg)
        expect(Z).to_have_count(1); expect(W).to_contain_text("Obergeschoss.pdf"); L.gut("solange einer wartet, steht er im Hinweis")
        pg.wait_for_timeout(3000); frei()
        expect(Z).to_have_count(2); expect(W).to_have_count(0); L.gut("der zweite Plan erscheint von selbst, der Hinweis ist weg")
        # ---- neue Version, während ein Fenster offen ist
        HALT.add("Index+B"); HALT.add("Index%20B"); waehlen(pg, '#plal [data-a="plaVersion"]', "Erdgeschoss Index B.pdf"); ok(pg); expect(W).to_contain_text("Index B")
        pg.locator('#plal [data-a="dokMeta"]').first.click(); expect(pg.locator("dialog[open]")).to_be_visible(); frei(); pg.wait_for_timeout(1500)
        L.pruefe(pg.locator("dialog[open]").count() == 1, "offenes Fenster bleibt stehen"); pg.locator("dialog[open] footer [data-zu]").first.click()
        expect(pg.locator("#plal")).to_contain_text("Index B"); expect(W).to_have_count(0); expect(Z).to_have_count(2); L.gut("neue Version ersetzt die alte, sobald das Fenster zu ist")
        # ---- Reiter „Dateien“
        pg.locator('#doktab [data-dt="dok"]').click(); HALT.add("Zwei"); waehlen(pg, '[data-a="dokHoch"]', "Eins.pdf", "Zwei.pdf"); ok(pg)
        expect(W).to_contain_text("Zwei.pdf"); pg.wait_for_timeout(2500); frei()
        expect(pg.locator("#dokl")).to_contain_text("Zwei.pdf"); expect(W).to_have_count(0); expect(pg.locator('#dokl .dokwahl[data-name="Zwei.pdf"]')).to_have_count(1); L.gut("Reiter „Dateien“ ebenso")
        # ---- ohne Verbindung abgelegt, Verbindung kommt später
        pg.locator('#doktab [data-dt="pl"]').click(); expect(Z).to_have_count(2); pg.context.set_offline(True); waehlen(pg, '[data-a="plaHoch"]', "Dach.pdf"); ok(pg)
        expect(W).to_contain_text("Ohne Verbindung"); pg.context.set_offline(False); expect(Z).to_have_count(3, timeout=60000); expect(W).to_have_count(0); L.gut("ohne Verbindung abgelegt: erscheint nach dem Hochladen von selbst")
        # ---- eigene Word-Vorlage
        HALT.add("Laufzettel"); pg.goto(U.host + "/#/einstellungen/dokumente/vorlagen"); k = pg.locator('[data-a="ivHoch"]').first; expect(k).to_be_visible()
        with pg.expect_file_chooser() as fc: k.click()
        fc.value.set_files([{"name": "Laufzettel neu.docx", "mimeType": "application/octet-stream", "buffer": b"PK"}]); pg.wait_for_timeout(2500); frei()
        expect(pg.locator("#iv-wort")).to_contain_text("Laufzettel neu.docx"); L.gut("Word-Vorlage: Stand erscheint, sobald sie hochgeladen ist")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
