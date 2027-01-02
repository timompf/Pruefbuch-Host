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


def waehlen(pg, *namen):
    """„＋ Anhang“ mit Plänen, ohne Auswerten"""
    pg.click('[data-a="ahNeu"]'); pg.wait_for_selector("dialog[open] #ah-wahl", state="attached"); pg.set_input_files("dialog[open] #ah-wahl", [pdf(n) for n in namen])
    for s in pg.locator('dialog[open] [data-ah="art"]').all(): s.select_option("Plan")
    for s in pg.locator('dialog[open] [data-ah="ausw"][aria-checked="true"]').all()[::-1]: s.click()
    ok(pg)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.route("**/api/dateien?*", hochladen)
        # 31.12.2026 (gewollte Änderung): eine Liste unter „Anhänge“; was noch wartet, steht mit Marke in der Liste statt in einem Hinweis darüber
        pg.goto(U.host + "/#/anlage/a1/anhaenge"); expect(pg.locator("p.leer", has_text="Noch keine Anhänge")).to_be_visible()
        Z, W = pg.locator("#ah-liste .ah-zeile"), pg.locator("#ah-liste .ah-zeile", has_text="wartet auf Upload")
        # ---- zwei Pläne, der zweite braucht lange
        HALT.add("Obergeschoss"); waehlen(pg, "Erdgeschoss.pdf", "Obergeschoss.pdf")
        expect(W).to_have_count(1); expect(W).to_contain_text("Obergeschoss.pdf"); expect(Z).to_have_count(2); L.gut("solange einer wartet, ist er gekennzeichnet")
        pg.wait_for_timeout(3000); frei()
        expect(W).to_have_count(0); expect(Z).to_have_count(2); L.gut("der zweite Plan verliert die Marke von selbst")
        # ---- neue Fassung, während ein Fenster offen ist
        E = pg.locator("#ah-liste .ah-zeile", has_text="Erdgeschoss.pdf"); HALT.add("Index+B"); HALT.add("Index%20B"); E.locator("summary").click()
        with pg.expect_file_chooser() as fc: E.locator('[data-a="ahFassung"]').click()
        fc.value.set_files([pdf("Erdgeschoss Index B.pdf")]); pg.wait_for_selector("dialog[open]"); ok(pg); expect(W).to_contain_text("Index B")
        O = pg.locator("#ah-liste .ah-zeile", has_text="Obergeschoss.pdf"); O.locator("summary").click(); O.locator('[data-a="ahAngaben"]').click(); expect(pg.locator("dialog[open]")).to_be_visible(); frei(); pg.wait_for_timeout(1500)
        L.pruefe(pg.locator("dialog[open]").count() == 1, "offenes Fenster bleibt stehen"); pg.locator("dialog[open] footer [data-zu]").first.click()
        expect(W).to_have_count(0); expect(pg.locator("#ah-liste")).to_contain_text("Index B"); expect(Z).to_have_count(2); L.gut("neue Fassung ersetzt die alte, sobald das Fenster zu ist")
        # ---- ohne Verbindung abgelegt, Verbindung kommt später
        pg.context.set_offline(True); waehlen(pg, "Dach.pdf")
        expect(W).to_contain_text("Dach.pdf"); pg.context.set_offline(False); expect(W).to_have_count(0, timeout=60000); expect(Z).to_have_count(3); L.gut("ohne Verbindung abgelegt: nach dem Hochladen ohne Marke")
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
