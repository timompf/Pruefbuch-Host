"""Browsertest Lastenheft 16.12.2026, Task 1.2: Enter in Bestätigungsdialogen.
Ohne Gefahr hat „OK“ den Fokus und Enter (auch im Eingabefeld) bestätigt – nie der erste Absende-Knopf (im Netzteil-Dialog ist das „Löschen“).
Mit Gefahr (Löschen, Entfernen, Verwerfen, Abbrechen …) hat „Abbrechen“ den Fokus, Enter löst nichts aus, Strg+Enter bestätigt.
Aufruf: python3 tests/browser_dialog_enter.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, warte, ruhe, ibn_starten

L = Lauf("Dialog Enter")
U = aufbauen()
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        netz = lambda: hol(pg, "a1").get("netz") or []
        # Netzteil-Dialog: Fokus auf „Speichern“, Enter im Feld speichert und schließt
        pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector("#an-technikkopf")
        pg.evaluate("async () => { (await import('./js/anlage.js')).ohneVorgangFreigeben('a1'); (await import('./js/kern.js')).UI.neuZeichnen(); }")   # Anlage seit 16.12. nur über Vorgang – Administrator gibt frei
        pg.wait_for_selector('#tinhalt [data-a="netzBearb"]')
        pg.locator('#tinhalt [data-a="netzBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-ort")
        L.pruefe(pg.evaluate("document.activeElement?.value") == "ok" and pg.evaluate("document.activeElement?.tagName") == "BUTTON", "Netzteil-Dialog: „Speichern“ hat den Fokus", pg.evaluate("document.activeElement?.outerHTML?.slice(0, 80)"))
        pg.locator("dialog[open] #f-ort").fill("BMZ Keller"); pg.locator("dialog[open] #f-ort").press("Enter")
        warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe(netz()[0].get("ort") == "BMZ Keller" and len(netz()) == 1, "Netzteil-Dialog: Enter im Feld speichert (nicht „Löschen“) und schließt", netz())
        # Löschen: Rückfrage mit Fokus auf „Abbrechen“, Enter lässt alles stehen, Strg+Enter löscht
        pg.locator('#tinhalt [data-a="netzBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-ort")
        pg.locator('dialog[open] button[value="weg"]').click(); pg.wait_for_selector("dialog[open][data-gefahr='1']")
        L.pruefe(pg.evaluate("document.activeElement?.hasAttribute('data-zu') && document.activeElement.closest('dialog')?.dataset.gefahr === '1'"), "Löschfrage: „Abbrechen“ hat den Fokus")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
        L.pruefe(len(netz()) == 1, "Löschfrage: Enter löscht nicht", netz())
        if pg.locator("dialog[open][data-gefahr='1']").count() == 0:   # Enter auf „Abbrechen“ schließt die Frage – noch einmal öffnen
            pg.locator('#tinhalt [data-a="netzBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-ort")
            pg.locator('dialog[open] button[value="weg"]').click(); pg.wait_for_selector("dialog[open][data-gefahr='1']")
        pg.keyboard.press("Control+Enter"); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe(len(netz()) == 0, "Löschfrage: Strg+Enter löscht", netz())
        # Review Focus 5: IBN abbrechen, Fokus im Feld „Grund“, Enter → nichts passiert
        pid = ibn_starten(pg)
        pg.goto(U.host + "/#/ibn/%s/kopf" % pid); pg.wait_for_selector('[data-a="ibVerwerfen"]', state="attached")
        pg.evaluate("() => document.querySelector('[data-a=\"ibVerwerfen\"]').click()"); pg.wait_for_selector("dialog[open] #f-grund")
        pg.locator("dialog[open] #f-grund").fill("Test"); pg.locator("dialog[open] #f-grund").press("Enter"); pg.wait_for_timeout(400)
        L.pruefe(pg.locator("dialog[open] #f-grund").count() == 1 and hol(pg, pid).get("status") != "abgebrochen", "IBN abbrechen: Enter im Feld „Grund“ bricht nicht ab, Dialog bleibt offen", hol(pg, pid).get("status"))
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe(hol(pg, pid).get("status") != "abgebrochen", "IBN bleibt nach Escape bestehen")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
