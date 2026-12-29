"""Netzteil mit einer Zentrale verknüpfen (Vorgabe Timon 29.12.2026): internes Netzteil ohne Hersteller und Typ, je Zentrale höchstens eins – an der Anlage und im Vorgang."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *  # noqa: F403

GERAETE = [{"id": "z1", "kat": "zentrale", "bez": "BMZ Foyer", "znr": "1", "haupt": True}, {"id": "z2", "kat": "zentrale", "bez": "BMZ Halle", "znr": "2"},
           {"id": "b1", "kat": "zentrale", "unterart": "Baugruppe", "bez": "Ringkarte", "znr": "1"}]
U = aufbauen(anlage={"gruppen": [], "geraeteliste": GERAETE, "netz": [{"id": "n1", "ort": "Altbau", "hersteller": "Muster", "typ": "NT 1", "anz": "2", "ah": "44"}]})
FEHLER = []


def pruefe(b, text):
    print(("ok   " if b else "FEHL ") + text)
    if not b:
        FEHLER.append(text)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1366)
        js = []
        pg.on("pageerror", lambda e: js.append(str(e)))
        offen = lambda: pg.wait_for_selector("dialog[open] #f-zentrale", state="attached")
        zu = lambda: pg.wait_for_selector("dialog[open]", state="detached")
        opt = lambda: pg.eval_on_selector_all('[name="nt-zentrale"]', "L=>L.map(o=>[o.value,o.parentNode.textContent,o.disabled])")
        waehle = lambda k, v: pg.check(f'[name="nt-{k}"][value="{v}"]')
        stand = lambda: (pg.get_attribute("#nt-ueb", "data-art"), pg.inner_text("#nt-ueb"))
        netz = lambda: hol(pg, "a1")["netz"]

        technik_frei(pg, "a1"); pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector(".sl-zeile")
        pg.click('[data-a="netzNeu"]'); offen()
        pruefe(not pg.is_checked("#nt-intern") and not pg.is_visible("#nt-zentrale"), "erst nur das Kästchen „intern“, keine Zentralen")
        pruefe(pg.is_visible("#f-hersteller") and pg.is_visible("#f-typ"), "ohne Kästchen: Hersteller und Typ")
        pruefe(pg.inner_text(".nt-intern").strip() == "Zentralennetzteil", "Kästchen heißt „Zentralennetzteil“")
        pg.check("#nt-intern")
        pruefe(pg.is_visible("#nt-zentrale") and [o[0] for o in opt()] == ["z1", "z2"] and not pg.query_selector('[name="nt-zentrale"]:checked'), "Kästchen gesetzt: Auswahl zeigt jede Zentrale, keine Baugruppen")
        pg.fill("#f-ort", "Test"); pg.click('dialog[open] [value="ok"]')
        pruefe("Zentrale" in pg.inner_text("dialog[open] .fehler") and len(netz()) == 1, "ohne gewählte Zentrale wird nicht gespeichert"); pg.fill("#f-ort", "")
        waehle("zentrale", "z1")
        pruefe(not pg.is_visible("#f-hersteller") and not pg.is_visible("#f-typsuche") and not pg.is_visible("#f-typ"), "Netzteil einer Zentrale: Hersteller und Typ entfallen")
        pruefe(pg.input_value("#f-ort") == "BMZ Foyer (Zentrale 1)", "Standort kommt von der Zentrale")
        pg.uncheck("#nt-intern")
        pruefe(pg.input_value("#f-zentrale") == "" and pg.input_value("#f-ort") == "" and pg.is_visible("#f-typ") and not pg.is_visible("#nt-zentrale"), "Kästchen entfernt: keine Zentrale, Hersteller und Typ wieder da")
        pg.check("#nt-intern"); pruefe(pg.input_value("#f-zentrale") == "z1" and pg.is_checked('[name="nt-zentrale"][value="z1"]'), "wieder gesetzt: die Wahl ist noch da")
        # --- Ergebnis steht fest über den Knöpfen: was fehlt, dann reicht oder zu kurz
        pruefe(stand()[0] == "offen" and "Es fehlen noch: Anzahl Akkus, Kapazität, Ruhestrom und Alarmstrom" in stand()[1], f"Ergebnis nennt, was fehlt {stand()}")
        pruefe(pg.input_value("#f-ub") == "24" and pg.input_value("#f-bf") == "1,25" and pg.is_checked('[name="nt-ub"][value="24"]'), "neu: gerechnet wird sichtbar mit 24 V und Faktor 1,25")
        pg.fill("#f-anz", "2"); pg.select_option("#f-ah", "12"); pg.fill("#f-ir", "400"); pg.select_option("#f-din", "30")
        pruefe("Es fehlt noch: Alarmstrom" in stand()[1] and pg.is_visible("#nt-rwknopf"), "nur der Alarmstrom fehlt: Richtwert angeboten")
        pg.click("#nt-rwknopf"); pruefe(stand()[0] == "kurz" and "23 h" in stand()[1] and "Richtwert" in stand()[1], f"Richtwert, zu kurz {stand()}")
        pg.fill("#f-ir", "200"); pg.fill("#f-ia", "600"); pruefe(stand()[0] == "gut" and "reicht" in stand()[1] and not pg.is_visible("#nt-rwknopf"), f"reicht {stand()}")
        waehle("bf", "1"); pruefe("58,5 h" in stand()[1], f"Bemessungsfaktor rechnet mit {stand()}"); waehle("bf", "1,25")
        pg.click("details.nt-mehr >> nth=0"); pg.fill("#f-temp", "abc"); pg.click("details.nt-mehr[open] summary"); pg.click('dialog[open] [value="ok"]')
        pruefe("Temperatur" in pg.inner_text("dialog[open] .fehler") and pg.is_visible("#f-temp"), "Fehler in einem eingeklappten Feld klappt es auf"); pg.fill("#f-temp", "")
        if os.environ.get("BILD"):
            pg.screenshot(path=os.environ["BILD"] + "-dialog.png")
        pg.click('dialog[open] [value="ok"]'); zu()
        pruefe(netz()[-1]["zentrale"] == "z1" and not netz()[-1].get("typ"), "Verknüpfung gespeichert, ohne Typ")
        pruefe([netz()[-1].get(k) for k in ("ub", "bf", "anz", "ah", "din")] == ["24", "1,25", "2", "12", "30"], "Spannung und Faktor gespeichert")
        pruefe("Netzteil von BMZ Foyer (Zentrale 1)" in pg.inner_text('.sl[data-liste="netz"]'), "Übersicht nennt die Zentrale")
        if os.environ.get("BILD"):
            pg.screenshot(path=os.environ["BILD"] + "-liste.png")
        pg.click(".sl-zeile .sl-kopf"); pg.click('[data-a="netzBearb"][data-i="0"]'); offen()
        pg.check("#nt-intern"); o = opt()
        pruefe(pg.input_value("#f-zentrale") == "z2", "nur eine Zentrale frei: gleich gewählt")
        pruefe(o[0][2] and "hat schon" in o[0][1] and not o[1][2], "belegte Zentrale ist nicht wählbar und nennt ihr Netzteil")
        pg.evaluate("()=>{const r=document.querySelector('[name=\"nt-zentrale\"][value=z1]');r.disabled=false;r.click()}"); pg.click('dialog[open] [value="ok"]'); pg.wait_for_timeout(300)
        pruefe("nur ein Netzteil" in pg.inner_text("dialog[open]") and not netz()[0].get("zentrale"), "zweites Netzteil derselben Zentrale wird abgewiesen")
        waehle("zentrale", "z2"); pg.keyboard.press("Enter"); zu()   # Enter auf einem Knopf der Auswahl speichert (nicht „Löschen“)
        pruefe(len(netz()) == 2, "Enter in der Auswahl löscht nichts")
        pruefe(netz()[0]["zentrale"] == "z2" and netz()[0]["ort"] == "Altbau" and not netz()[0].get("typ"), "nachträglich verknüpfen: Standort bleibt, Typ entfällt")
        pg.goto(U.host + "/#/anlage/a1/technik/geraeteliste"); pg.wait_for_selector('.sl[data-liste="geraeteliste"] .sl-zeile'); pg.click(".sl-kopf >> nth=0")
        pruefe("Netzteil" in pg.inner_text(".sl-mehr") and "BMZ Foyer" in pg.inner_text(".sl-mehr"), "Zentrale zeigt ihr Netzteil")

        # --- im Vorgang: neue Zentrale und Netzteil im Entwurf, Bestand zählt mit
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
        reiter = lambda r: (pg.evaluate("r=>document.querySelector(`#ia-reiter [data-r=\"${r}\"]`).click()", r), pg.wait_for_timeout(250))
        pg.evaluate("async pid => { const S = await import('./js/speicher.js'); S.speichere('pruefung', pid, { el_geraeteliste_z3: { id: 'z3', kat: 'zentrale', bez: 'BMZ Neubau', znr: '3' } }); }", pid)
        reiter("netz"); pg.click('[data-a="iaListeNeu"][data-l="netz"]'); offen()
        pg.check("#nt-intern"); o = opt()
        pruefe([x[0] for x in o] == ["z1", "z2", "z3"] and o[0][2] and o[1][2] and not o[2][2], "Vorgang: auch neue Zentralen, belegte gesperrt")
        waehle("zentrale", "z3"); pg.click('dialog[open] [value="ok"]'); zu()
        e = [v for k, v in hol(pg, pid).items() if k.startswith("el_netz_") and v]
        pruefe(len(e) == 1 and e[0]["zentrale"] == "z3", "Vorgang: Verknüpfung im Entwurf")
        pg.click('[data-a="iaListeNeu"][data-l="netz"]'); offen()
        pruefe(pg.is_disabled("#nt-intern") and "Jede Zentrale hat schon" in pg.inner_text("dialog[open]"), "keine Zentrale frei: Kästchen gesperrt mit Grund"); pg.keyboard.press("Escape"); zu()
        r = pg.evaluate("""async () => { const I = await import('./js/ibnanlage.js'), a = { id: 'x', typ: 'BMA', geraeteliste: [{ id: 'z1', kat: 'zentrale', bez: 'Z' }], netz: [{ id: 'n1', ort: 'A', zentrale: 'z1' }] };
            return I.listenUebernahme({ el_netz_n2: { id: 'n2', ort: 'B', zentrale: 'z1' } }, a).netz.map(n => n.zentrale || ''); }""")
        pruefe(r == ["z1", ""], f"Abschluss: höchstens ein Netzteil je Zentrale {r}")
        pg.click('[data-a="iaMehrere"]'); pg.wait_for_selector("dialog[open] #mz-zeilen")
        pruefe(pg.query_selector('dialog[open] [data-f="zentrale"]') is not None and pg.locator('dialog[open] [data-f="zentrale"] option').count() == 1, "„Mehrere anlegen“ bietet nur freie Zentralen an")
        pg.keyboard.press("Escape"); zu()
        pg.set_viewport_size({"width": 390, "height": 844}); pg.click('[data-a="iaListeNeu"][data-l="netz"]'); offen()
        pruefe(pg.locator(".nt-intern").bounding_box()["height"] >= 44, "Handy: Kästchen mindestens 44 px hoch"); pg.keyboard.press("Escape"); zu()
        pruefe(not js, f"keine Fehler im Browser {js}")
        b.close()
finally:
    U.ende()
print(f"\n{len(FEHLER)} Fehler"); sys.exit(1 if FEHLER else 0)
