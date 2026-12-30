"""Browsertest 1.9.0 – Termine im Auftrag (Spec B5): Zweck, Phase, Bemerkung, von–bis, Serientermine (nur dieser / dieser und alle folgenden,
absagen), zentrale Terminübersicht. Aufruf: python tests/browser_termine_serie.py"""
import sys, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, warte, ok

L = Lauf("Termine und Serien 1.9.0")
U = aufbauen(weitere=(
    {"id": "au5", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-55", "titel": "Umbau", "datum": "2026-12-01", "status": "offen"}},
    {"id": "e51", "art": "einsatz", "basis": 0, "felder": {"anlage": "a1", "auftrag": "au5", "art": "errichtung", "titel": "Montage", "datum": "2027-01-04", "status": "offen"}},
))


def termine(pg):
    return [t for t in liste(pg, "termin") if t.get("auftrag") == "au5"]


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        pg.goto(U.host + "/#/auftrag/au5/termine"); pg.wait_for_selector("#au-termine")
        # Einzeltermin mit Zweck, Phase, Bemerkung, von–bis
        pg.click('[data-a="teNeu"]'); pg.wait_for_selector("dialog[open] #te-0-art")
        pg.select_option("dialog[open] #te-0-art", "Besprechung"); pg.fill("dialog[open] #te-datum", "2027-01-05"); pg.fill("dialog[open] #te-zeit", "09:00"); pg.fill("dialog[open] #te-bis", "10:30")
        pg.select_option("dialog[open] #te-0-vorgang", "e51"); pg.fill("dialog[open] #te-notiz", "mit Architekt"); ok(pg)
        warte(pg, "document.querySelector('#au-termine') && document.querySelector('#au-termine').innerText.includes('Besprechung')")
        t = [x for x in termine(pg) if x.get("art") == "Besprechung"]
        L.pruefe(len(t) == 1 and t[0]["vorgang"] == "e51" and t[0]["notiz"] == "mit Architekt" and t[0]["bis"] == "10:30" and t[0]["jahr"] == 2027 and not t[0]["quartal"] and "mit Architekt" not in pg.inner_text("#au-termine"), "Einzeltermin: Zweck, Phase, bis, Jahr; die Notiz steht nicht im Auftrag", t)
        # Serie: wöchentlich Mo + Do, 4 Termine
        pg.click('[data-a="teNeu"]'); pg.wait_for_selector("dialog[open] #te-0-art")
        pg.select_option("dialog[open] #te-0-art", "Montage"); pg.fill("dialog[open] #te-datum", "2027-01-04"); pg.fill("dialog[open] #te-zeit", "07:00")
        pg.select_option("dialog[open] #te-wdh", "woechentlich"); pg.wait_for_selector("dialog[open] #te-serie:not([hidden])")
        pg.check('dialog[open] #te-tage input[value="1"]'); pg.check('dialog[open] #te-tage input[value="4"]'); pg.fill("dialog[open] #te-anzahl", "4"); ok(pg)
        warte(pg, "document.querySelectorAll('#au-termine tr[data-termin]').length >= 5")
        S = sorted([x for x in termine(pg) if x.get("serie")], key=lambda x: x["datum"])
        ts = [x for x in liste(pg, "terminserie") if x.get("auftrag") == "au5"]
        L.pruefe([x["datum"] for x in S] == ["2027-01-04", "2027-01-07", "2027-01-11", "2027-01-14"] and len(ts) == 1 and all(x["serie"] == ts[0]["id"] and x["serieDatum"] == x["datum"] for x in S),
                 "Serie: Regel und je Vorkommen ein Termin", [x["datum"] for x in S])
        L.pruefe(pg.locator("#au-termine .marke", has_text="Serie").count() == 4, "Serien-Zeichen in der Liste")
        # nach Phase
        pg.click('[data-a="teAnsicht"][data-v="phase"]'); warte(pg, "document.querySelector('#au-termine h3') && document.querySelector('#au-termine').innerText.includes('Ohne Schritt')")
        h = pg.locator("#au-termine h3").all_inner_texts()
        L.pruefe(any(x.startswith("Errichtung (alt)") for x in h) and any(x.startswith("Ohne Schritt 4") for x in h), "Ansicht nach Phase", h)
        pg.click('[data-a="teAnsicht"][data-v="datum"]')
        # nur dieser: Uhrzeit des 2. Vorkommens
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % S[1]["id"]); pg.wait_for_selector("dialog[open] #te-zeit")
        pg.fill("dialog[open] #te-zeit", "12:00"); pg.locator("dialog[open]").last.locator('button[value="ok"]').click()
        pg.wait_for_selector('dialog[open] button[value="einzeln"]'); pg.click('dialog[open] button[value="einzeln"]'); warte(pg, "!document.querySelector('dialog[open]')")
        x1 = hol(pg, S[1]["id"])
        L.pruefe(x1["zeit"] == "12:00" and x1.get("ausnahme") is True and hol(pg, S[2]["id"])["zeit"] == "07:00", "nur dieser Termin: Ausnahme, übrige unverändert", x1)
        # absagen: 4. Vorkommen
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % S[3]["id"]); pg.wait_for_selector('dialog[open] button[value="weg"]')
        pg.click('dialog[open] button[value="weg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe(hol(pg, S[3]["id"]) is None and hol(pg, ts[0]["id"]).get("al_20270114") is True, "Absagen: Vorkommen weg, Datum an der Serie vermerkt", hol(pg, ts[0]["id"]))
        # dieser und alle folgenden: Techniker ab dem 1. Vorkommen
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % S[0]["id"]); pg.wait_for_selector("dialog[open] #te-techniker")
        pg.fill("dialog[open] #te-techniker", "Tom Tech"); pg.locator("dialog[open]").last.locator('button[value="ok"]').click()
        pg.wait_for_selector('dialog[open] button[value="folgende"]'); pg.click('dialog[open] button[value="folgende"]'); warte(pg, "!document.querySelector('dialog[open]')")
        pg.wait_for_timeout(400)
        S2 = sorted([x for x in termine(pg) if x.get("serie")], key=lambda x: (x["datum"], x.get("zeit", "")))
        L.pruefe([x["datum"] for x in S2] == ["2027-01-04", "2027-01-07", "2027-01-11"], "keine Doppelten, abgesagter Termin kommt nicht zurück", [(x["datum"], x.get("zeit")) for x in S2])
        L.pruefe(S2[0]["techniker"] == "Tom Tech" and S2[2]["techniker"] == "Tom Tech" and S2[1]["zeit"] == "12:00", "folgende übernehmen den Techniker, die Ausnahme bleibt", [(x["datum"], x.get("techniker"), x.get("zeit")) for x in S2])
        # Abschlussprüfung I1: „dieser und alle folgenden“ mit neuem Datum – Wochentag wandert mit, nichts doppelt, Ausnahme bleibt
        pg.goto(U.host + "/#/auftrag/au5/termine"); pg.wait_for_selector("#au-termine")
        pg.click('[data-a="teNeu"]'); pg.wait_for_selector("dialog[open] #te-0-art")
        pg.select_option("dialog[open] #te-0-art", "Begehung"); pg.fill("dialog[open] #te-datum", "2027-03-01")
        pg.select_option("dialog[open] #te-wdh", "woechentlich"); pg.check('dialog[open] #te-tage input[value="1"]'); pg.fill("dialog[open] #te-anzahl", "4"); ok(pg)
        warte(pg, "document.querySelector('#au-termine').innerText.includes('22.03.2027')")
        B = sorted([x for x in termine(pg) if x.get("art") == "Begehung"], key=lambda x: x["datum"])
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % B[3]["id"]); pg.wait_for_selector("dialog[open] #te-datum")
        pg.fill("dialog[open] #te-datum", "2027-03-23"); pg.locator("dialog[open]").last.locator('button[value="ok"]').click()
        pg.wait_for_selector('dialog[open] button[value="einzeln"]'); pg.click('dialog[open] button[value="einzeln"]'); warte(pg, "!document.querySelector('dialog[open]')")
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % B[1]["id"]); pg.wait_for_selector("dialog[open] #te-datum")
        pg.fill("dialog[open] #te-datum", "2027-03-10"); pg.locator("dialog[open]").last.locator('button[value="ok"]').click()
        pg.wait_for_selector('dialog[open] button[value="folgende"]'); pg.click('dialog[open] button[value="folgende"]'); warte(pg, "!document.querySelector('dialog[open]')")
        pg.wait_for_timeout(400)
        B2 = sorted([x["datum"] for x in termine(pg) if x.get("art") == "Begehung"])
        L.pruefe(B2 == ["2027-03-01", "2027-03-10", "2027-03-17", "2027-03-23"], "folgende mit neuem Datum: Mittwoch-Serie, Ausnahme bleibt, nichts doppelt", B2)
        # I2: Serientermin aus der Anlage öffnet den Termindialog des Auftrags
        pg.goto(U.host + "/#/anlage/a1/termine"); pg.wait_for_timeout(600)
        t0 = [x for x in termine(pg) if x.get("art") == "Begehung"][0]
        pg.evaluate("async id => { const k = await import('./js/kern.js'); const b = document.createElement('button'); b.dataset.id = id; k.A.terminBearbeiten(b); }", t0["id"])
        pg.wait_for_selector("dialog[open] #te-0-art"); L.gut("Serientermin außerhalb des Auftrags: Dialog mit Zweck/Phase/Serie"); pg.keyboard.press("Escape")
        # I3: Abschluss einer Wartung erledigt keine Auftrags- und Serientermine
        n = pg.evaluate("async () => { const s = await import('./js/speicher.js'), F = await import('./js/fach.js'); s.speichere('termin', 'tq1', { anlage: 'a1', jahr: 2027, quartal: 1, datum: '2027-02-01', art: 'Wartung' }); return F.quartalsTermine('a1', 2027, 1).map(t => t.id); }")
        L.pruefe(n == ["tq1"], "Wartungsabschluss betrifft nur Termine ohne Auftrag/Serie", n)
        # zentrale Terminübersicht
        pg.goto(U.host + "/#/termine"); pg.wait_for_selector("table.k-termin")
        z = pg.locator("table.k-termin tr", has_text="Besprechung").inner_text()
        L.pruefe("A-55" in z and "mit Architekt" in z, "Terminübersicht: Auftrag, Bemerkung", z)
        L.pruefe("↻" in pg.locator("table.k-termin tr", has_text="Montage").first.inner_text(), "Terminübersicht: Serien-Zeichen")
        # nur „erledigt“ an einem Serientermin: keine Rückfrage, nur dieser Termin, keine Ausnahme (Nacharbeit 1.9.0)
        S2 = sorted([t for t in liste(pg, "termin") if t.get("auftrag") == "au5" and t.get("serie") and not t.get("erledigt") and not t.get("geloescht") and not t.get("ausnahme")], key=lambda t: t["datum"])
        pg.goto(U.host + "/#/auftrag/au5/termine"); pg.wait_for_selector('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % S2[-1]["id"])
        pg.click('#au-termine tr[data-termin="%s"] [data-a="teBearb"]' % S2[-1]["id"]); pg.wait_for_selector("dialog[open] #te-0-erledigt")
        pg.check("dialog[open] #te-0-erledigt"); pg.click("dialog[open] button.primaer"); pg.wait_for_timeout(500)
        L.pruefe(pg.locator('dialog[open] button[value="einzeln"]').count() == 0, "erledigt: keine Frage nach Serie")
        warte(pg, "!document.querySelector('dialog[open]')")
        x = hol(pg, S2[-1]["id"])
        L.pruefe(x.get("erledigt") is True and not x.get("ausnahme") and not hol(pg, S2[-2]["id"]).get("erledigt"), "nur dieser Termin erledigt, keine Ausnahme", x)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
