"""Browsertest Lastenheft 16.12.2026, Schritt 1: Zeilenklick (1.3), Anlage nur über Vorgang (1.4), interner Auftrag je Vorgang (1.4a),
Teilnehmer frei stapeln (1.5), Ringe an der Anlage (1.7/1.8), Zentrale beim IBN-Start (1.9), Fahrzone aus dem Objekt (1.14a).
Aufruf: python3 tests/browser_bedienung_1612.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, hol, liste, speichere, warte, ruhe, ok, zentrale_waehlen

L = Lauf("Bedienung 16.12.")
T = lambda a, ort="": {"zentrale": "1", "ring": "1", "adresse": str(a), "rolle": "melder", "typ": "ORM", "ort": ort or "Raum %d" % a, "pos": a, "topologieSicher": True}
U = aufbauen({"tn_1_1": [T(i) for i in range(1, 9)]}, weitere=[{"id": "o1", "art": "objekt", "basis": 0, "felder": {"zone": "3"}}])
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        frei = lambda: pg.evaluate("async () => { const m = await import('./js/anlage.js'); const r = m.ohneVorgangFreigeben('a1'); (await import('./js/kern.js')).UI.neuZeichnen(); return r; }")

        # ---------- 1.4 Anlage nur über Vorgang
        pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector("#an-technikkopf"); ruhe(pg)
        L.pruefe(pg.locator("#tinhalt input, #tinhalt select, #tinhalt textarea").count() == 0 and pg.locator('#tinhalt [data-a="netzBearb"], #tinhalt [data-a="netzNeu"]').count() == 0,
                 "1.4: Netzteile an der Anlage ohne Felder und ohne Bearbeiten")
        pg.goto(U.host + "/#/anlage/a1/technik/gruppen"); pg.wait_for_selector("#tinhalt"); ruhe(pg)
        L.pruefe(pg.locator('#tinhalt [data-a="melderImport"], #tinhalt [data-a="gruppeNeu"]').count() == 0, "1.4: kein „Melder importieren“ und kein „＋ Meldegruppe“ an der Anlage")
        pg.click('[data-a="anlAendern"]'); pg.wait_for_selector("dialog[open]")
        L.pruefe(pg.locator("dialog[open] button[value=ok]").inner_text().strip() == "Änderung als Anlagenänderung anlegen", "1.4: „✎ Ändern“ bietet „Änderung als Anlagenänderung anlegen“")
        ok(pg); pg.wait_for_selector("dialog[open] [data-k=titel]"); pg.fill("dialog[open] [data-k=titel]", "Akku getauscht"); ok(pg)
        warte(pg, "location.hash.includes('/anlage') && (location.hash.startsWith('#/ibn/') || location.hash.includes('/phase-'))"); ruhe(pg)
        ae = [x for x in liste(pg, "pruefung") if x.get("art") == "Anlagenänderung"]
        L.pruefe(len(ae) == 1 and ae[0].get("auftrag") and hol(pg, ae[0]["auftrag"]).get("intern"), "1.4/1.4a: Anlagenänderung angelegt, hängt an einem internen Auftrag", ae)
        pid = ae[0]["id"]
        L.pruefe(ae[0].get("tn_1_1") and ae[0].get("tnStart_1_1") and len(ae[0]["tn_1_1"]) == 8, "1.8: Vorgang startet mit den Ringen der Anlage und merkt den Stand", list(ae[0].keys())[:30])
        # Netzteil-Kapazität des Bestands im Vorgang ändern (Lastenheft 16.12.: „Ändern“ am Bestandseintrag)
        pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.wait_for_selector("#ia-reiter")
        pg.click('#ia-reiter [data-r="netz"]'); pg.wait_for_selector('[data-a="iaListeBearb"][data-l="netz"][data-bestand="1"]')
        pg.click('[data-a="iaListeBearb"][data-l="netz"][data-bestand="1"]'); pg.wait_for_selector("dialog[open] [data-k=ah]")
        f = pg.locator("dialog[open] [data-k=ah]")
        if f.evaluate("e => e.tagName") == "SELECT":
            f.evaluate("e => { if (![...e.options].some(o => o.value === '24')) { const o = document.createElement('option'); o.value = o.textContent = '24'; e.append(o); } e.value = '24'; e.dispatchEvent(new Event('change', { bubbles: true })); }")
        else: f.fill("24")
        ok(pg); warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        L.pruefe(pg.locator(".marke", has_text="Bestand · geändert").count() == 1, "1.0: Bestandseintrag im Vorgang als „geändert“ vorgemerkt")
        # Ring 1 im Vorgang umstellen (Position 1 nach unten)
        pg.click('#ia-reiter [data-r="ringe"]'); ruhe(pg)
        if pg.locator('#ringliste details').count():
            for _ in range(5):   # ein Abgleich kann die Liste gerade neu zeichnen – öffnen, bis der Abschnitt offen bleibt
                pg.locator('#ringliste details').first.evaluate("d => { d.open = true; }"); ruhe(pg)
                if pg.locator('#ringliste [data-a="rlVerschiebe"][data-d="1"]').first.is_visible(): break
            pg.locator('#ringliste [data-a="rlVerschiebe"][data-d="1"]').first.click(); ruhe(pg)
        pg.goto(U.host + "/#/ibn/%s/abschluss" % pid); pg.wait_for_selector('[data-a="ibAbschliessen"]')
        L.pruefe("Anlagenänderung abschließen" in pg.inner_text('[data-a="ibAbschliessen"]'), "1.4: Abschluss der Anlagenänderung ohne Ergebnis und Protokoll")
        pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "!document.querySelector('dialog[open]')"); ruhe(pg)
        a1 = hol(pg, "a1")
        L.pruefe(hol(pg, pid).get("status") == "abgeschlossen" and not hol(pg, pid).get("protokoll"), "1.4: Anlagenänderung abgeschlossen, ohne Protokoll", hol(pg, pid).get("status"))
        L.pruefe(any(n.get("ah") == "24" for n in a1.get("netz") or []), "1.4: Anlage zeigt die neue Kapazität", a1.get("netz"))
        L.pruefe([t["adresse"] for t in a1.get("tn_1_1") or []][:2] == ["2", "1"], "1.8: geänderte Reihenfolge steht nach dem Abschluss an der Anlage", [t["adresse"] for t in a1.get("tn_1_1") or []][:4])
        pg.goto(U.host + "/#/anlage/a1/technik/ringe"); pg.wait_for_selector("#tinhalt h2"); ruhe(pg)
        L.pruefe("Ringe" in pg.inner_text("#tinhalt h2") and pg.locator("#tinhalt details").count() == 1 and pg.locator("#tinhalt input, #tinhalt button[data-a]").count() == 0, "1.7: Unterreiter „Ringe“ an der Anlage, nur Ansicht")
        # Administrator: ohne Vorgang ändern
        pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector("#an-technikkopf")
        pg.click('[data-a="anlAendern"]'); pg.wait_for_selector('dialog[open] button[value="ohne"]'); pg.click('dialog[open] button[value="ohne"]')
        pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!!document.querySelector('#tinhalt [data-a=\"netzBearb\"]')"); ruhe(pg)
        L.pruefe(pg.locator('#tinhalt [data-a="netzBearb"]').count() >= 1 and any(k.startswith("ov_") and "ohne Vorgang" in (v or {}).get("text", "") for k, v in hol(pg, "a1").items()), "1.4: Administrator „ohne Vorgang ändern“ → bearbeitbar, Vermerk an der Anlage")

        # ---------- 1.3 Zeilenklick
        # Vorgabe Timon 29.12.2026: ein einfacher Klick klappt nur die Einzelheiten auf, Bearbeiten ist ein eigener Knopf in der Zeile
        pg.locator("#tinhalt .sl-kopf").first.click(); pg.wait_for_selector("#tinhalt .sl-mehr:not([hidden])")
        L.pruefe(pg.locator("dialog[open]").count() == 0, "29.12.: Klick auf die Zeile öffnet kein Bearbeiten"); pg.locator('#tinhalt [data-a="netzBearb"]').first.click(); pg.wait_for_selector("dialog[open] [data-k=ort]")
        L.pruefe(pg.locator("dialog[open] h2").inner_text().startswith("Netzteil"), "1.3: Knopf „Bearbeiten“ öffnet „Netzteil bearbeiten“", pg.locator("dialog[open] h2").inner_text())
        pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        pg.locator('#tinhalt [data-a="netzBearb"]').first.focus(); pg.keyboard.press("Enter"); pg.wait_for_selector("dialog[open] [data-k=ort]")
        L.pruefe(pg.locator("dialog[open]").count() == 1, "1.3: Tab auf „Bearbeiten“ + Enter öffnet"); pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")
        pg.goto(U.host + "/#/einstellungen/techniker"); ruhe(pg)
        if pg.locator("#haupt input[data-pe]").count():
            pg.locator("#haupt input[data-pe]").first.click(); ruhe(pg)
            L.pruefe(pg.locator("dialog[open]").count() == 0, "1.3: Klick auf den Haken einer Technikerzeile öffnet keinen Dialog")

        # ---------- 1.4a Wartung ohne Auftrag
        n_au = len(liste(pg, "auftrag"))
        pg.evaluate("async () => { (await import('./js/pruefung.js')).pruefungStarten('a1', 'Wartung'); }"); pg.wait_for_selector("dialog[open]"); ok(pg)
        warte(pg, "location.hash.includes('/phase-') || location.hash.startsWith('#/pruefung/')"); ruhe(pg)
        w = [x for x in liste(pg, "pruefung") if x.get("art") == "Wartung"]
        au = hol(pg, w[0]["auftrag"]) if w and w[0].get("auftrag") else {}
        L.pruefe(w and au.get("intern") and au.get("nummer", "").startswith("IA") and len(liste(pg, "auftrag")) == n_au + 1, "1.4a: Wartung ohne Auftrag → interner Auftrag IA…", au)
        L.pruefe(any(k.startswith("vo_") for k in au), "1.4a: interner Auftrag hat einen Zeiteintrag (läuft)", list(au.keys()))
        pg.goto(U.host + "/#/vorgaenge/auftraege"); ruhe(pg)
        L.pruefe(au.get("nummer", "x") not in pg.inner_text("#haupt"), "1.4a: interner Auftrag steht nicht im Reiter „Aufträge“")

        # ---------- 1.9 Zentrale beim Start der IBN
        pg.evaluate("async () => { (await import('./js/ibn.js')).ibnStarten('a1'); }"); pg.wait_for_selector("dialog[open]")
        if pg.locator("dialog[open] #ib-zentrale").count():
            # Teil F (19.12.2026, gewollte Änderung): Hersteller und Typ stehen aus der Anlage schon da – „Starten“ ist frei; ohne Zentralentyp bleibt es gesperrt
            L.pruefe(not pg.locator('dialog[open] button[value=ok]').is_disabled() and (pg.input_value('dialog[open] [data-k="ztyp"]') or pg.input_value('dialog[open] [data-k="ztypfrei"]')), "Teil F: Zentrale aus der Anlage vorbelegt, „Starten“ ist frei")
            pg.evaluate("() => { const d = document.querySelector('dialog[open]'); for (const k of ['ztyp', 'ztypfrei']) { const f = d.querySelector(`[data-k=\"${k}\"]`); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); } }")
            L.pruefe(pg.locator('dialog[open] button[value=ok]').is_disabled() and pg.locator("#zt-hinweis").inner_text().strip() != "", "1.9: ohne Zentralentyp ist „Starten“ gesperrt, mit Feldhinweis")
            pg.click("#zt-teilneu"); pg.click("#zt-teilneu")
            L.pruefe(pg.locator("dialog[open] .zb-zeile").count() == 2, "1.9: „＋ Bestandteil“ legt eigene Zeilen an (kein Komma-Feld)")
            pg.locator("dialog[open] .zb-zeile").first.locator('[data-zbf="bez"]').fill("Bedienfeld")
            typ = zentrale_waehlen(pg, "Hekatron")
            opts = pg.evaluate("() => [...document.querySelector('dialog[open] [data-k=\"ztyp\"]').options].map(o => o.closest('optgroup')?.label || '').filter(Boolean)")
            L.pruefe(all("Hekatron" in o or o == "Typen" for o in opts), "1.9: Typliste zeigt nur Zentralen von Hekatron", sorted(set(opts)))
            L.pruefe(not pg.locator('dialog[open] button[value=ok]').is_disabled(), "1.9: mit Hersteller und Typ lässt sich starten")
            ok(pg); warte(pg, "location.hash.includes('/phase-') || location.hash.startsWith('#/ibn/')"); ruhe(pg)
            ib = [x for x in liste(pg, "pruefung") if x.get("art") == "Inbetriebnahme"][0]
            Z = [v for k, v in ib.items() if k.startswith("el_geraeteliste_") and v and v.get("kat") == "zentrale"]
            L.pruefe(any(not z.get("bestandteil") and z.get("typ") == typ and z.get("hersteller") == "Hekatron" for z in Z) and any(z.get("bestandteil") and z.get("bez") == "Bedienfeld" for z in Z), "1.9: Zentrale und Bestandteil im Entwurf der IBN", Z)
            L.pruefe(any(not z.get("bestandteil") and z.get("vds") for z in Z), "1.9: Zentrale mit VdS-Nr. aus dem Katalog", Z)
            # ---------- 1.5 Teilnehmer frei stapeln (Ringliste der IBN)
            pg.goto(U.host + "/#/ibn/%s/anlage" % ib["id"]); pg.wait_for_selector("#ia-reiter"); pg.click('#ia-reiter [data-r="ringe"]'); pg.wait_for_selector("#ringliste details")
            pg.locator("#ringliste details").first.evaluate("d => { d.open = true; }"); ruhe(pg)
            pg.set_viewport_size({"width": 1300, "height": 500}); pg.evaluate("() => scrollTo(0, document.querySelector('#ringliste').getBoundingClientRect().top + scrollY - 40)"); ruhe(pg)
            R0 = hol(pg, ib["id"]).get("tn_1_1") or []; soll = [R0[1]["adresse"], R0[6]["adresse"]] if len(R0) > 6 else []
            pg.locator('#ringliste input[data-c="rlWahl"][data-i="1"]').check(); pg.locator('#ringliste input[data-c="rlWahl"][data-i="6"]').check()
            k = pg.locator('#ringliste [data-a="rlWahlStapeln"]').first
            L.pruefe(not k.is_disabled(), "1.5: „Ausgewählte stapeln“ ab zwei Haken aktiv")
            y0 = pg.evaluate("scrollY"); k.click(); ruhe(pg); y1 = pg.evaluate("scrollY")
            R = hol(pg, ib["id"]).get("tn_1_1") or []
            L.pruefe(len(R) == 7 and [x["adresse"] for x in R[1].get("stapel", [])] == soll, "1.5: Positionen 2 und 7 bilden einen Stapel an Position 2", [x.get("adresse") for x in R])
            L.pruefe(abs(y1 - y0) <= 2, "1.5/1.1: Seite springt beim Stapeln nicht", [y0, y1])
            L.pruefe(" + ".join(soll) in pg.locator("#ringliste tbody tr").nth(1).inner_text(), "1.5: Position 2 zeigt den Stapel", pg.locator("#ringliste tbody tr").nth(1).inner_text())
            pg.set_viewport_size({"width": 1300, "height": 950})
        else:
            L.pruefe(False, "1.9: Dialog zeigt den Zentralen-Block")

        # ---------- 1.14a Fahrzone aus dem Objekt
        aid_au = speichere(pg, "auftrag", None, {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-77", "titel": "Zonen", "datum": "2026-12-16", "status": "offen", "positionen": []})
        pg.goto(U.host + "/#/auftrag/%s/uebersicht" % aid_au); pg.wait_for_selector("#au-fahrzone"); ruhe(pg)
        L.pruefe(pg.inner_text("#au-fahrzone").startswith("3") and "aus Objekt" in pg.inner_text("#au-fahrzone"), "1.14a: Übersicht „Fahrzone 3 (aus Objekt)“", pg.inner_text("#au-fahrzone"))
        speichere(pg, "auftrag", aid_au, {"zone": "4"}); ruhe(pg)
        L.pruefe(pg.inner_text("#au-fahrzone").startswith("4") and "überschrieben" in pg.inner_text("#au-fahrzone"), "1.14a: im Auftrag auf 4 überschrieben", pg.inner_text("#au-fahrzone"))
        speichere(pg, "auftrag", aid_au, {"zone": ""}); ruhe(pg)
        L.pruefe(pg.inner_text("#au-fahrzone").startswith("3"), "1.14a: zurückgesetzt → wieder 3 aus dem Objekt", pg.inner_text("#au-fahrzone"))

        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
