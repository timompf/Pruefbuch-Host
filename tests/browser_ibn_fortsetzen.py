"""Browsertest: Inbetriebnahme unterbrechen, abbrechen und wieder aufnehmen (30.12.2026, Entwurf 2026-12-30-ibn-fortsetzen-design.md).
BILDER=<Ordner> legt Bilder für PC und Handy ab. Aufruf: python tests/browser_ibn_fortsetzen.py"""
from ibn_helfer import *

L = Lauf("Inbetriebnahme fortsetzen")
BILDER = os.environ.get("BILDER")
U = aufbauen({"geraeteliste": [{"id": "z1", "kat": "zentrale", "unterart": "Zentrale", "bez": "BMZ", "hersteller": "Hekatron", "typ": "Integral IP MX", "anz": "1"}]})
HEUTE = time.strftime("%Y-%m-%d")


def bild(pg, name):
    if BILDER:
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def verwerfen(pg):
    pg.wait_for_selector('[data-a="ibVerwerfen"]', state="attached")
    pg.evaluate("() => document.querySelector('[data-a=\"ibVerwerfen\"]').click()"); pg.wait_for_selector("dialog[open] #f-grund")


def zu(pg):
    pg.keyboard.press("Escape"); warte(pg, "!document.querySelector('dialog[open]')")


def starten(pg, fn, aid="a1"):
    pg.evaluate("async ([fn, aid]) => { (await import('./js/ibn.js'))[fn](aid); }", [fn, aid]); pg.wait_for_selector("dialog[open]")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------------- Rückfrage
        pid = ibn_starten(pg); pg.wait_for_selector("#ph-knoepfe"); au = hol(pg, pid)["auftrag"]
        speichere(pg, "pruefung", pid, {"i_dok": {"p1": {"e": "OK"}}, "bem": "Rauchmelder Flur fehlt"})
        menue = pg.evaluate("[...document.querySelectorAll('#ph-knoepfe .mehr-liste > *')].map(x => x.textContent.trim())")
        L.pruefe("Später fortsetzen" in menue and "Inbetriebnahme abbrechen …" in menue, "Menü: beide Wege als eigene Punkte", menue)
        verwerfen(pg)
        K = pg.evaluate("[...document.querySelectorAll('dialog[open] footer button')].map(x => x.textContent.trim())")
        L.pruefe(pg.inner_text("dialog[open] h2") == "Inbetriebnahme abbrechen?" and K == ["Weiter bearbeiten", "Später fortsetzen", "Inbetriebnahme abbrechen"], "Rückfrage: Titel und drei eindeutige Knöpfe", K)
        L.pruefe(pg.evaluate("document.activeElement.textContent.trim()") == "Weiter bearbeiten", "Fokus auf „Weiter bearbeiten“")
        bild(pg, "1-rueckfrage-pc")
        pg.locator("dialog[open] #f-grund").fill("x"); pg.locator("dialog[open] #f-grund").press("Enter"); pg.wait_for_timeout(300)
        L.pruefe(pg.locator("dialog[open]").count() == 1 and hol(pg, pid)["status"] == "laufend", "Enter im Grund bricht nicht ab")
        pg.locator("dialog[open] footer [data-zu]").click(); warte(pg, "!document.querySelector('dialog[open]')")
        L.pruefe(hol(pg, pid)["status"] == "laufend", "„Weiter bearbeiten“ ändert nichts")

        # ---------------- Später fortsetzen
        verwerfen(pg); pg.click('dialog[open] button[value="pause"]')
        pg.wait_for_selector("dialog[open] #vs-std"); pg.locator("dialog[open] footer [data-zu]").click()
        warte(pg, "location.hash === '#/anlage/a1'"); d = hol(pg, pid); a = hol(pg, au)
        offen = [v for k, v in a.items() if k.startswith("vo_") and not v.get("bis")]
        L.pruefe(d["status"] == "laufend" and a.get("pausiert") is True and not offen, "„Später fortsetzen“: bleibt offen, Zeit beendet, zurück zur Anlage", (d["status"], a.get("pausiert"), offen))
        pg.wait_for_selector("#an-haupt"); L.pruefe("Inbetriebnahme fortsetzen" in pg.inner_text("#an-haupt"), "Anlage bietet das Fortsetzen an", pg.inner_text("#an-haupt"))
        pg.click("#an-haupt"); pg.wait_for_selector("#ph-knoepfe")

        # ---------------- Abbrechen und fortsetzen
        verwerfen(pg); pg.fill("dialog[open] #f-grund", "Melder <b>fehlen</b>"); pg.click('dialog[open] button[value="ok"]')
        warte(pg, "location.hash === '#/anlage/a1/pruefungen'"); pg.wait_for_selector("table.k-pruef")
        L.pruefe(hol(pg, pid)["abgebrochen"]["grund"] == "Melder <b>fehlen</b>" and len(hol(pg, au)["verlauf"]) == 2, "abgebrochen mit Grund, interner Auftrag geschlossen", hol(pg, au)["status"])
        zu_status = hol(pg, au)["status"]
        z = pg.locator("table.k-pruef tbody tr").first
        L.pruefe(z.locator("text=Fortsetzen").count() == 1 and z.locator("text=Ansehen").count() == 1, "Anlage › Prüfungen: „Fortsetzen“ neben „Ansehen“", z.inner_text())
        bild(pg, "2-pruefungen-pc")
        z.locator("text=Ansehen").click(); pg.wait_for_selector("#ib-abgebrochen")
        t = pg.inner_text("#ib-abgebrochen")
        L.pruefe("Abgebrochen am %s von Ada Admin" % ".".join(reversed(HEUTE.split("-"))) in t and "Melder <b>fehlen</b>" in t and "Alle Eingaben sind gespeichert" in t, "Karte mit Datum, Name und Grund (ohne HTML)", t)
        L.pruefe(pg.locator("#haupt .b.primaer:visible").count() == 1, "genau eine Hauptaktion", pg.evaluate("[...document.querySelectorAll('#haupt .b.primaer')].map(x => x.textContent)"))
        bild(pg, "3-abgebrochen-pc")
        pg.click("#ib-abgebrochen button"); pg.wait_for_selector("#ph-knoepfe [data-a=ibVorschau]")
        d, a = hol(pg, pid), hol(pg, au)
        L.pruefe(d["status"] == "laufend" and not d.get("abgebrochen") and d["i_dok"]["p1"]["e"] == "OK" and d["bem"] == "Rauchmelder Flur fehlt", "fortgesetzt, alle Eingaben da", d)
        L.pruefe(d["abbrueche"][0]["grund"] == "Melder <b>fehlen</b>" and d["abbrueche"][0]["weiterVon"] == "Ada Admin", "Abbruch und Wiederaufnahme nachvollziehbar", d["abbrueche"])
        L.pruefe(a["status"] != zu_status and HEUTE in d["tage"] and any(not v.get("bis") for k, v in a.items() if k.startswith("vo_")), "interner Auftrag wieder offen, Zeit läuft, Tag steht", (a["status"], d["tage"]))
        ruhig(pg); srv = next(e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.A)[1]["eintraege"] if e["id"] == pid)
        L.pruefe(srv["status"] == "laufend" and len(srv["abbrueche"]) == 1, "steht so am Server", srv.get("status"))

        # ---------------- Rückfrage nur nach einem Abschluss dazwischen
        speichere(pg, "pruefung", pid, {"status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": "2026-01-05 10:00:00", "von": "Ada Admin"}})
        speichere(pg, "pruefung", "pw1", {"anlage": "a1", "art": "Wartung", "quartal": "1", "jahr": 2026, "datum": "2026-01-09", "status": "abgeschlossen", "abgeschlossen": "2026-01-09 12:00:00", "techniker": ["Ada Admin"]})
        pg.goto(U.host + "/#/auftrag/%s/phase-%s" % (au, pid)); pg.wait_for_selector("#ib-abgebrochen")
        pg.click("#ib-abgebrochen button"); pg.wait_for_selector("dialog[open]")
        t = pg.inner_text("dialog[open]"); L.pruefe("Wartung" in t and "09.01.2026" in t, "Rückfrage nennt, was seither abgeschlossen wurde", t)
        bild(pg, "4-rueckfrage-seither-pc"); zu(pg); L.pruefe(hol(pg, pid)["status"] == "abgebrochen", "Escape: bleibt abgebrochen")

        # ---------------- Startdialog
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-haupt"); starten(pg, "ibnStarten")
        t = pg.inner_text("dialog[open]"); L.pruefe("Abgebrochen am 05.01.2026" in t and "Oder neu beginnen" in t and "Neu beginnen" in t and "beantwortet" in t, "Startdialog bietet die abgebrochene an", t)
        L.pruefe(pg.evaluate("document.activeElement.textContent.trim()") == "Fortsetzen", "Fokus auf „Fortsetzen“"); bild(pg, "5-starten-pc")
        pg.click("dialog[open] [data-a=ibFortsetzen]"); warte(pg, "[...document.querySelectorAll('dialog[open]')].at(-1)?.textContent.includes('09.01.2026')")
        ok(pg); pg.wait_for_selector("#ph-knoepfe [data-a=ibVorschau]"); L.pruefe(hol(pg, pid)["status"] == "laufend" and len(hol(pg, pid)["abbrueche"]) == 2, "von dort fortgesetzt")

        # ---------------- gesperrt, wenn an der Anlage etwas läuft
        speichere(pg, "pruefung", "pm1", {"anlage": "a1", "art": "Meldertausch", "datum": "2026-01-02", "tage": ["2026-01-02"], "jahr": 2026, "status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": "2026-01-02 10:00:00", "von": "Ada Admin"}, "techniker": ["Ada Admin"]})
        pg.goto(U.host + "/#/ibn/pm1"); pg.wait_for_selector("#ib-abgebrochen"); k = pg.locator("#ib-abgebrochen button")
        L.pruefe(k.is_disabled() and "läuft gerade: Inbetriebnahme" in pg.inner_text("#ib-abgebrochen") and pid in (pg.get_attribute("#ib-abgebrochen a", "href") or ""), "gesperrt mit Grund und Verweis", pg.inner_text("#ib-abgebrochen"))
        L.pruefe(pg.evaluate("(() => { const k = document.querySelector('#ib-abgebrochen button'); return !!document.getElementById(k.getAttribute('aria-describedby'))?.textContent.includes('läuft'); })()"), "Grund am Knopf für Vorlesehilfen")
        L.pruefe("Meldertausch fortsetzen" == k.inner_text().strip(), "Name nach Art", k.inner_text()); bild(pg, "6-gesperrt-pc")
        jetzt = time.strftime("%Y-%m-%d %H:%M:%S")
        speichere(pg, "pruefung", pid, {"status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": jetzt, "von": "Ada Admin"}})
        pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-haupt"); starten(pg, "meldertauschStarten")
        L.pruefe("Neu beginnen" in pg.inner_text("dialog[open]") and pg.locator("dialog[open] [data-a=ibFortsetzen][data-id=pm1]").count() == 1, "Meldertausch: Startdialog"); zu(pg)

        # ---------------- Anlagenänderung, Wartung
        speichere(pg, "pruefung", "pa1", {"anlage": "a1", "art": "Anlagenänderung", "datum": HEUTE, "tage": [HEUTE], "jahr": 2026, "status": "abgebrochen", "abgebrochen": {"grund": "Netzteil fehlt", "zeit": jetzt, "von": "Ada Admin"}, "techniker": ["Ada Admin"]})
        pg.goto(U.host + "/#/ibn/pa1"); pg.wait_for_selector("#ib-abgebrochen")
        L.pruefe("Anlagenänderung abgeschlossen" not in pg.inner_text("#haupt"), "abgebrochene Anlagenänderung heißt nicht „abgeschlossen“")
        starten(pg, "aenderungStarten"); L.pruefe(pg.locator("dialog[open] [data-a=ibFortsetzen][data-id=pa1]").count() == 1, "Anlagenänderung: Startdialog")
        zu(pg); pg.evaluate("async () => { window.__r = null; (await import('./js/ibn.js')).aenderungStarten('a1').then(x => { window.__r = x; }); }"); pg.wait_for_selector("dialog[open] #ib-weiter"); pg.click("#ib-weiter"); warte(pg, "window.__r")
        L.pruefe(pg.evaluate("window.__r") == "pa1" and hol(pg, "pa1")["status"] == "laufend", "„Fortsetzen“ im Startdialog liefert den Vorgang (Import übernimmt dorthin)", pg.evaluate("window.__r"))
        speichere(pg, "pruefung", "pa1", {"status": "abgebrochen", "abgebrochen": {"grund": "Netzteil fehlt", "zeit": time.strftime("%Y-%m-%d %H:%M:%S"), "von": "Ada Admin"}}); pg.goto(U.host + "/#/ibn/pa1"); pg.wait_for_selector("#ib-abgebrochen"); starten(pg, "aenderungStarten")
        pg.fill("dialog[open] [data-k=titel]", "Neue Änderung"); pg.click('dialog[open] button[value="ok"]'); warte(pg, "location.hash.includes('phase-') || location.hash.startsWith('#/ibn/')"); pg.wait_for_selector("#ph-knoepfe")
        N = [x for x in liste(pg, "pruefung") if x.get("titel") == "Neue Änderung"]; L.pruefe(len(N) == 1 and hol(pg, "pa1")["status"] == "abgebrochen", "„Neu beginnen“ legt neu an, die alte bleibt")
        speichere(pg, "pruefung", N[0]["id"], {"status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": jetzt, "von": "Ada Admin"}})
        speichere(pg, "pruefung", "pw2", {"anlage": "a1", "art": "Wartung", "quartal": "2", "jahr": 2026, "datum": HEUTE, "tage": [HEUTE], "status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": jetzt, "von": "Ada Admin"}, "techniker": ["Ada Admin"]})
        # ---------------- Funde der Oberflächenprüfung (30.12.2026)
        speichere(pg, "auftrag", "auT", {"nummer": "2026-0900", "titel": "Erweiterung", "anlage": "a1", "anlagen": ["a1"], "status": "offen", "datum": "2026-01-02"})
        speichere(pg, "pruefung", "pT", {"anlage": "a1", "art": "Inbetriebnahme", "jahr": 2026, "datum": "2026-01-03", "techniker": ["Ada Admin"], "auftrag": "auT", "status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": "2026-01-04 10:00:00", "von": "Ada Admin"}})
        pg.goto(U.host + "/#/auftrag/auT/phase-pT"); pg.wait_for_selector(".phasenkopf h2")
        L.pruefe(pg.evaluate("(() => { const h = document.querySelector('.phasenkopf h2'); return h.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(h).fontSize); })()"), "PC: „Inbetriebnahme“ im Kopf des Schritts wird nicht umbrochen")
        for x in liste(pg, "auftrag"):
            if x["id"] != "auT": speichere(pg, "auftrag", x["id"], {"status": "abgeschlossen"})
        speichere(pg, "auftrag", "auT", {"techniker": ["Ada Admin"], "sch_s1": {"art": "ibn", "pos": 1, "vorgang": "pT"}}); pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("#an-haupt"); pg.wait_for_timeout(300)
        L.pruefe("Inbetriebnahme fortsetzen" in pg.inner_text("#an-haupt"), "Anlage: Hauptknopf nimmt den abgebrochenen Schritt wieder auf", pg.inner_text("#an-haupt"))
        speichere(pg, "auftrag", "auT", {"sch_s1": {"art": "wartung", "pos": 1, "vorgang": "pT"}}); speichere(pg, "pruefung", "pT", {"art": "Wartung", "quartal": "1"}); pg.wait_for_timeout(400); t = pg.inner_text("#an-haupt")
        L.pruefe("Wartung starten" in t, "Anlage: abgebrochene Wartung ist kein nächster Schritt", t); speichere(pg, "pruefung", "pT", {"art": "Inbetriebnahme"})
        speichere(pg, "pruefung", "pw9", {"anlage": "a1", "art": "Wartung", "quartal": "2", "jahr": 2026, "datum": "2026-05-05", "status": "laufend", "techniker": ["Ada Admin"]})
        speichere(pg, "anlage", "a1", {"bez": ""}); pg.goto(U.host + "/#/anlage/a1/pruefungen"); pg.wait_for_selector("table.k-pruef"); pg.wait_for_timeout(300); t = pg.inner_text(".titelzeile h1").split()
        L.pruefe(len(t) == len(set(t)), "Anlage ohne eigenen Namen: Typ steht nur einmal im Titel", t)
        L.pruefe(pg.locator("table.k-pruef .marke.gelb", has_text="läuft").count() == 0 and pg.locator("table.k-pruef .marke.blau", has_text="läuft").count() > 0, "„läuft“ ist überall blau (Vorgabe 29.12.2026)")
        speichere(pg, "pruefung", "pw9", {"status": "abgebrochen", "abgebrochen": {"grund": "–", "zeit": "2026-05-05 10:00:00", "von": "Ada Admin"}})
        pg.goto(U.host + "/#/pruefung/pw2"); pg.wait_for_timeout(600); L.pruefe(pg.locator("[data-a=ibFortsetzen]").count() == 0, "Wartung: kein Fortsetzen")

        # ---------------- Handy
        h = b.new_context(viewport={"width": 390, "height": 844}, storage_state=pg.context.storage_state(), has_touch=True, is_mobile=True, device_scale_factor=2 if BILDER else 1).new_page()
        h.goto(U.host); h.wait_for_selector("#haupt, #f-login")
        if h.locator("#f-login").count(): h.fill("#f-login", "admin"); h.fill("#f-passwort", PW["admin"]); h.click("#anm button.primaer"); h.wait_for_selector("#haupt")
        ruhig(pg); h.evaluate("async id => { const m = await import('./js/speicher.js'); for (let i = 0; i < 200 && !m.hol(id); i++) await new Promise(r => setTimeout(r, 100)); }", "pa1")
        for ziel, sel, name in (("#/ibn/pa1", "#ib-abgebrochen", "7-abgebrochen-handy"), ("#/anlage/a1/pruefungen", "table.k-pruef", "8-pruefungen-handy")):
            h.goto(U.host + "/" + ziel); h.wait_for_selector(sel); h.wait_for_timeout(400)
            L.pruefe(h.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Handy ohne Überlauf: " + name); bild(h, name)
        h.goto(U.host + "/#/ibn/pa1"); h.wait_for_selector("#ib-abgebrochen button"); L.pruefe(h.evaluate("document.querySelector('#ib-abgebrochen > div').getBoundingClientRect().width > 250"), "Handy: Karte untereinander, Text in voller Breite")
        h.goto(U.host + "/#/ibn/pa1"); h.wait_for_selector("#ib-abgebrochen button"); h.tap("#ib-abgebrochen button"); h.wait_for_selector("[data-a=ibVerwerfen]", state="attached"); verwerfen(h)
        r = h.evaluate("(() => { const f = [...document.querySelectorAll('dialog[open] footer button')].map(x => x.getBoundingClientRect()); return f.every(k => k.height >= 40 && k.left >= 0 && k.right <= innerWidth); })()")
        L.pruefe(r, "Handy: Knöpfe der Rückfrage ganz sichtbar und groß genug"); bild(h, "9-rueckfrage-handy")
        L.pruefe(not pg.fehler, "keine Seitenfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
