"""Darstellung der Aufträge (29.12.2026, Entwurf 2026-12-29-auftragsdarstellung-design.md): Übersicht ohne Material in den Auftragsdaten, „Als Nächstes“, Notizen beim Auftrag,
Abschluss in Gruppen, kurze Zeilen am Handy, Fenstertitel, Sprunglink und Fokus nach dem Seitenwechsel."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from ibn_helfer import Lauf, aufbauen, browser, daten_auf, hol, ruhe, warte

L = Lauf("Auftragsdarstellung")
satz = lambda i, satzart, **f: {"id": i, "art": satzart, "basis": 0, "felder": f}
W = (satz("auD", "auftrag", anlage="a1", anlagen=["a1"], nummer="D-1", titel="Erweiterung Halle", datum="2026-12-01", status="In Arbeit", techniker="Ada Admin", prioritaet="Hoch", frist="2027-01-15",
          positionen=[{"pid": "q1", "artikel": "Rauchmelder optisch", "anz": "4", "einheit": "Stk."}, {"pid": "q2", "artikel": "Handmelder", "anz": "2", "einheit": "Stk.", "ep": "ep"}]),
     satz("eD1", "einsatz", anlage="a1", auftrag="auD", art="instandsetzung", titel="Melder setzen", datum="2026-12-20", status="offen", techniker="Ada Admin"),
     satz("eD2", "einsatz", anlage="a1", auftrag="auD", art="unterweisung", titel="Unterweisung", datum="2027-01-10", status="offen", techniker="Ada Admin"),
     satz("bD1", "buchung", auftrag="auD", anlage="a1", typ="stunde", datum="2026-12-20", techniker="Ada Admin", std=3, nachweis="offen", vorgang="eD1", von="Ada Admin"),
     satz("bD2", "buchung", auftrag="auD", anlage="a1", typ="lieferung", datum="2026-12-20", pid="q1", menge=4, nachweis="offen", von="Ada Admin"),
     satz("gD1", "aufgabe", auftrag="auD", anlage="a1", vorgang="eD1", titel="Beschriftung drucken", frist="2026-12-22", material=[], erledigt=False))
U = aufbauen(weitere=W)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p); H = U.host + "/#/auftrag/auD"
        # ---------------- Übersicht
        pg.goto(H); pg.wait_for_selector("#au-weiter"); ruhe(pg)
        t = pg.inner_text("#au-weiter"); L.pruefe("Als Nächstes" in t and pg.locator("#au-weiter .b.primaer").count() == 1, "„Als Nächstes“ mit genau einer Hauptaktion", t)
        L.pruefe("dringend" in pg.inner_text(".auftragsseite-titel") and "Frist 15.01.2027" in pg.inner_text(".auftragsseite-titel"), "Dringend und Frist stehen im Titel", pg.inner_text(".auftragsseite-titel"))
        daten_auf(pg); t = pg.inner_text("#au-auftragsdaten"); dt = pg.locator("#au-daten dt").all_inner_texts()
        L.pruefe("Rauchmelder" not in t and not any("Material" in x or "Position" in x for x in dt), "Material steht nicht in den Auftragsdaten (Vorgabe Timon)", t)
        L.pruefe("noch nachzuweisen" in pg.inner_text('#au-kennzahlen [data-k="material"]'), "Material nur als Kachel", pg.inner_text("#au-kennzahlen"))
        # ---------------- Notizen beim Auftrag
        R = [x.strip() for x in pg.locator('#au-reiter a').all_inner_texts()]
        L.pruefe(len(R) > 1 and R[1].startswith("Notizen"), "Notizen direkt unter „Übersicht“ beim Auftrag", R)
        pg.click('#au-reiter a[data-reiter="notizen"]'); pg.wait_for_selector("#au-notizen")
        L.pruefe(pg.title().startswith("Notizen · Auftrag D-1"), "Fenstertitel nennt Abschnitt und Auftrag", pg.title())
        warte(pg, "document.activeElement && document.activeElement.id === 'au-inhalt'", 4000); L.gut("nach dem Wechsel beginnt der Fokus am neuen Inhalt")
        pg.evaluate("document.querySelector('.sprung').focus()"); h = pg.evaluate("location.hash"); pg.keyboard.press("Enter")
        L.pruefe(pg.evaluate("document.activeElement.id") == "au-inhalt" and pg.evaluate("location.hash") == h, "Sprunglink führt zum Inhalt, Adresse bleibt")
        # ---------------- Material: Eventualposition erkennbar
        pg.goto(H + "/material"); pg.wait_for_selector("#au-ep"); L.pruefe("nicht beauftragt: 2 Stk. Handmelder" in pg.inner_text("#au-ep") and pg.locator("#au-aufmassliste tr[data-pid=q2]").count() == 0, "Eventualposition steht unter dem Aufmaß und zählt nicht mit", pg.inner_text("#au-aufmass"))
        # ---------------- Abschluss: Gruppen, nichts gesperrt
        pg.goto(H + "/schritt-abschluss"); pg.wait_for_selector("#ab-liste")
        g = pg.locator("#ab-liste h3").all_inner_texts(); L.pruefe(g == ["Schritte", "Aufgaben, Nachweise, Termine"], "offene Punkte in zwei Gruppen", g)
        L.pruefe(pg.locator("#ab-aktionen button[disabled]").count() == 0 and pg.locator('#ab-aktionen [data-a="abAbschliessen"]').count() == 1 and pg.locator("#ab-aktionen .primaer").count() == 1, "Abschluss nicht gesperrt, eine Hauptaktion", pg.inner_text("#ab-aktionen"))
        n = pg.locator("#ab-liste a.b").evaluate_all("l => l.map(x => x.getAttribute('aria-label'))"); L.pruefe(all(n) and len(set(n)) == len(n), "jeder Knopf hat einen eigenen Namen zum Vorlesen", n)
        pg.locator("#ab-liste a.b").first.click(); pg.wait_for_selector("#fu-zurueck"); pg.click("#fu-zurueck"); pg.wait_for_selector("#ab-liste"); L.gut("„Öffnen“ und zurück zum Abschluss")
        # ---------------- Handy: Zeilen statt Tabellen, Einzelheiten beim Antippen
        pg.set_viewport_size({"width": 390, "height": 844}); pg.goto(H + "/zeiten"); pg.reload(); pg.wait_for_selector(".bu-zeilen li"); ruhe(pg)
        m = pg.evaluate("() => { const h = document.querySelector('.bu-haken').getBoundingClientRect(), a = document.querySelector('.bu-auf').getBoundingClientRect(); return [h.width, h.height, a.height, document.documentElement.scrollWidth]; }")
        L.pruefe(min(m[:3]) >= 44 and m[3] <= 390, "Tippflächen mindestens 44 px, nichts ragt über den Rand", m)
        pg.click(".bu-auf"); pg.wait_for_selector("dialog[open] dl.daten"); L.pruefe("noch nachzuweisen" in pg.inner_text("dialog[open]"), "Antippen zeigt die Einzelheiten"); pg.click("dialog[open] footer [data-zu]")
        pg.locator(".bu-haken input").first.check(); pg.wait_for_timeout(400); L.pruefe(hol(pg, "bD1")["nachweis"] == "nachgewiesen", "Haken weist nach", hol(pg, "bD1"))
        pg.goto(U.host + "/#/vorgaenge/auftraege"); pg.wait_for_selector("table.k-auftrag tbody tr"); ruhe(pg)
        L.pruefe(pg.evaluate("document.querySelector('table.k-auftrag tbody tr').offsetHeight") < 170 and pg.evaluate("document.documentElement.scrollWidth") <= 390, "Auftragskarten am Handy kompakt")
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
