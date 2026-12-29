"""Notizen und Bemerkungen in den Vorgangsschritten (29.12.2026, Entwurf 2026-12-29-notizen-schritte-design.md): Knopf im Kopf jedes Schritts,
„nur für mich“ bleibt beim eigenen Konto, Bemerkungen nur mit Haken im Protokoll, Karte vor dem Abschließen, zweites Konto im selben Browser."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, ok
from sicherheit_test import req, PW

BILDER = os.environ.get("BILDER", "")
L = Lauf("Notizen in den Schritten")
GEHEIM, FREI, PROT = "Hausmeister erst ab 9 Uhr ansprechen", "Leiter im Keller abgestellt", "Melder 1/2 neu beschriftet"
W = {"anlage": "a1", "art": "Wartung", "status": "laufend", "auftrag": "auW", "quartal": 4, "jahr": 2026, "tage": ["2026-12-29"], "datum": "2026-12-29", "techniker": ["Ada Admin"]}
au = lambda i, nr, **m: {"id": i, "art": "auftrag", "basis": 0, "felder": dict({"nummer": nr, "titel": "Auftrag " + nr, "anlage": "a1", "anlagen": ["a1"], "status": "Beauftragt", "datum": "2026-12-28"}, **m)}
es = lambda i, a, **m: {"id": i, "art": "einsatz", "basis": 0, "felder": dict({"anlage": "a1", "auftrag": a, "art": "instandsetzung", "titel": "Melder setzen", "datum": "2026-12-28", "techniker": "Ada Admin", "status": "offen"}, **m)}


def bild(pg, name):
    if BILDER:
        pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


def eintragen(pg, wahl, text):
    pg.check("dialog[open] [name=nz-art][value=%s]" % wahl); pg.fill("dialog[open] .nz-text", text); pg.click('dialog[open] [data-a="nzNeu"]')
    expect(pg.locator("dialog[open] .nz-listen")).to_contain_text(text)


def protokoll(pg, art, rid):
    return pg.evaluate("async ([f, id]) => { const m = await import('./js/protokoll.js'), s = await import('./js/speicher.js'); return m[f](s.hol(id)); }", [art, rid])


U = aufbauen(weitere=(au("auE", "E-1"), es("e1", "auE"), es("e2", "auE", titel="Früherer Einsatz", no_alt={"id": "alt", "art": "frei", "text": "Notiz von früher", "ts": "2026-12-01 08:00:00", "von": "Tom Tech"}),
                      au("auW", "W-1"), {"id": "w1", "art": "pruefung", "basis": 0, "felder": W}))
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # ---------------- Einsatz: Knopf im Kopf, beide Arten, Haken
        E1 = U.host + "/#/auftrag/auE/phase-e1"
        for ab in ("bericht", "dokumente", "maengel"):
            pg.goto(E1 + "/" + ab); expect(pg.locator(".phasenkopf .nz-knopf")).to_be_visible()
        L.gut("Knopf „Notizen“ im Kopf jedes Abschnitts")
        pg.goto(E1 + "/bericht"); pg.wait_for_selector("#esf"); expect(pg.locator("#nz-abschluss")).to_contain_text("Noch keine Bemerkungen")
        pg.click(".phasenkopf .nz-knopf"); eintragen(pg, "eigen", GEHEIM); eintragen(pg, "bem", FREI); eintragen(pg, "bem", PROT); bild(pg, "pc-fenster")
        pg.fill("dialog[open] .nz-text", "angefangen"); pg.click("dialog[open] footer [data-zu]")
        expect(pg.locator(".phasenkopf .nz-zahl")).to_have_text("3"); L.gut("Zahl am Knopf ohne Neuladen")
        N = liste(pg, "eigennotiz"); e = hol(pg, "e1"); no = {v["text"]: v for k, v in e.items() if k.startswith("no_")}
        L.pruefe(len(N) == 1 and N[0]["text"] == GEHEIM and N[0]["bezug"] == "e1" and N[0]["ab"] == "Bericht" and GEHEIM not in str(e), "„nur für mich“ ist ein eigener Datensatz mit Abschnitt, nicht am Einsatz", N)
        L.pruefe(set(no) == {FREI, PROT} and all(v["art"] == "frei" and v["ab"] == "Bericht" for v in no.values()), "Bemerkungen am Einsatz, zunächst ohne Haken", no)
        pg.check("#nz-abschluss li:has-text('%s') input" % PROT); pg.locator("#nz-abschluss").scroll_into_view_if_needed(); bild(pg, "pc-abschluss")
        h = protokoll(pg, "einsatzHtml", "e1")
        L.pruefe(PROT in h and FREI not in h and GEHEIM not in h, "Protokoll: nur die angehakte Bemerkung")
        pg.uncheck("#nz-abschluss li:has-text('%s') input" % PROT); L.pruefe(PROT not in protokoll(pg, "einsatzHtml", "e1"), "Haken entfernt: nicht mehr im Protokoll"); pg.check("#nz-abschluss li:has-text('%s') input" % PROT)
        pg.click(".phasenkopf .nz-knopf"); L.pruefe(pg.input_value("dialog[open] .nz-text") == "angefangen", "angefangener Text bleibt nach dem Schließen"); pg.fill("dialog[open] .nz-text", ""); pg.click("dialog[open] footer [data-zu]")
        # ---------------- Abschnitte, Bearbeiten, Löschen
        # 29.12.2026 (Vorgabe): Notizen liegen beim Auftrag, nicht in den Schritten; alte Adressen führen dorthin, „Gehört zu“ steht auf dem Schritt
        L.pruefe(not any("Notizen" in x or "Bemerkungen" in x for x in pg.locator("#ph-abschnitte a").all_text_contents()), "kein Abschnitt „Notizen“ im Schritt")
        pg.click('#au-ablauf .an-gruppe[data-gruppe="uebersicht"] a.an-name'); pg.click('#au-reiter a[data-reiter="notizen"]'); pg.wait_for_selector("#au-notizen")
        L.pruefe(pg.evaluate("location.hash") == "#/auftrag/auE/notizen" and pg.input_value("#au-notizen .nz-ziel select") == "auftrag:auE" and "4" in pg.inner_text('#au-reiter a[data-reiter="notizen"]'), "Punkt „Notizen“ beim Auftrag mit Zahl, neue Einträge gelten dem Auftrag", [pg.evaluate("location.hash"), pg.inner_text("#au-reiter")])
        pg.goto(E1 + "/notizen"); pg.wait_for_selector("#au-notizen"); t = pg.inner_text("#au-notizen")
        L.pruefe(all(x in t for x in (GEHEIM, FREI, PROT, "Notiz von früher")) and pg.input_value("#au-notizen .nz-ziel select") == "einsatz:e1", "alle Einträge des Auftrags; alte Adresse wählt den Schritt vor", [t, pg.input_value("#au-notizen .nz-ziel select")]); bild(pg, "pc-notizen")
        pg.click("#au-notizen li:has-text('%s') [data-a=\"nzBearb\"]" % GEHEIM); pg.fill("dialog[open] #nz-text", GEHEIM + "!"); ok(pg); expect(pg.locator("#au-notizen")).to_contain_text(GEHEIM + "!"); L.gut("eigene Notiz bearbeitet")
        pg.goto(E1 + "/bemerkungen"); pg.wait_for_selector("#au-notizen")
        pg.check("#au-notizen [name=nz-art][value=bem]"); pg.fill("#au-notizen .nz-text", "Zum Schritt eingetragen"); pg.click('#au-notizen [data-a="nzNeu"]'); expect(pg.locator("#au-notizen .nz-listen")).to_contain_text("Zum Schritt eingetragen")
        L.pruefe(any(v.get("text") == "Zum Schritt eingetragen" for k, v in hol(pg, "e1").items() if k.startswith("no_")), "„Gehört zu“ speichert am gewählten Schritt")
        pg.select_option("#au-notizen .nz-ziel select", "auftrag:auE"); pg.fill("#au-notizen .nz-text", "Zum Auftrag eingetragen"); pg.click('#au-notizen [data-a="nzNeu"]'); expect(pg.locator("#au-notizen .nz-listen")).to_contain_text("Zum Auftrag eingetragen")
        L.pruefe(any(v.get("text") == "Zum Auftrag eingetragen" for k, v in hol(pg, "auE").items() if k.startswith("no_")), "… oder am Auftrag")
        pg.click("#au-notizen li:has-text('%s') [data-a=\"nzWeg\"]" % FREI); ok(pg); expect(pg.locator("#au-notizen")).not_to_contain_text(FREI); L.gut("Bemerkung gelöscht")
        pg.goto(U.host + "/#/auftrag/auE/phase-e2/bemerkungen"); expect(pg.locator("#au-notizen")).to_contain_text("Notiz von früher"); L.gut("frühere Notiz bleibt gemeinsam sichtbar")
        # ---------------- Wartung: Ort des Eintrags, Haken im Abschluss, Protokoll
        pg.goto(U.host + "/#/auftrag/auW/phase-w1/netz"); pg.wait_for_selector("#pinhalt"); pg.click(".phasenkopf .nz-knopf"); eintragen(pg, "bem", "Akku rechts schwer zugänglich"); pg.click("dialog[open] footer [data-zu]")
        x = [v for k, v in hol(pg, "w1").items() if k.startswith("no_")]; L.pruefe(x and x[0]["ab"] == "Netzteile und Akkus", "Eintrag nennt den Prüfschritt", x)
        L.pruefe("Akku rechts" not in protokoll(pg, "pruefungHtml", "w1"), "Wartungsprotokoll ohne Haken: nicht enthalten")
        pg.goto(U.host + "/#/auftrag/auW/phase-w1/abschluss"); pg.check("#nz-abschluss li input")
        L.pruefe("Akku rechts" in protokoll(pg, "pruefungHtml", "w1"), "Wartungsprotokoll enthält die angehakte Bemerkung")
        # ---------------- Auftrag: eigener Knopf, eigene Notizen aller Schritte
        pg.goto(U.host + "/#/auftrag/auE/zeiten"); pg.click(".auftragsseite-titel .nz-knopf"); eintragen(pg, "bem", "Rechnung gesammelt")
        t = pg.inner_text("dialog[open] .nz-listen"); L.pruefe(GEHEIM in t and "Instandsetzung" in t and pg.locator("dialog[open] li:has-text('Rechnung gesammelt') [data-c=nzProt]").count() == 0 and pg.locator("dialog[open] li:has-text('%s') [data-c=nzProt]" % PROT).count() == 1, "Auftrag: Notizen der Schritte mit Herkunft; Haken nur, wo es ein Protokoll gibt", t); pg.click("dialog[open] footer [data-zu]")
        # ---------------- abgeschlossen: Bemerkungen gesperrt, eigene Notizen offen
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); m.speichere('einsatz', 'e1', { status: 'abgeschlossen' }); await m.abgleich(); (await import('./js/kern.js')).UI.neuZeichnen(); }")
        pg.goto(E1 + "/bemerkungen"); pg.wait_for_selector("#au-notizen"); L.pruefe(pg.locator("#au-notizen [name=nz-art][value=bem]").is_disabled() and pg.locator("#au-notizen li:has-text('%s') :is([data-a=nzBearb], [data-a=nzWeg], input:not([disabled]))" % PROT).count() == 0, "abgeschlossen: Bemerkungen gesperrt")
        pg.goto(E1 + "/notizen"); L.pruefe(pg.locator("#au-notizen .nz-text").count() == 1 and pg.locator("#au-notizen [name=nz-art][value=eigen]").is_enabled(), "abgeschlossen: eigene Notizen weiter möglich")
        # ---------------- Handy
        h = pg
        h.set_viewport_size({"width": 360, "height": 740}); h.goto(U.host + "/#/auftrag/auE/phase-e2/bericht"); h.wait_for_selector(".phasenkopf.kompakt .nz-knopf")
        kn, m = h.locator(".phasenkopf .nz-knopf").bounding_box(), h.locator(".phasenkopf .pk-kopf>details.mehr").bounding_box()
        L.pruefe(kn["height"] >= 44 and kn["x"] + kn["width"] <= m["x"] + 1 and m["x"] + m["width"] <= 360, "Handy: Knopf neben „⋯“, 44 px, keine Überlappung", (kn, m)); bild(h, "handy-kopf")
        h.click(".phasenkopf .nz-knopf"); h.wait_for_selector("dialog[open] .nz-text"); bild(h, "handy-fenster")
        L.pruefe(h.evaluate("(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1; })()"), "Handy: Fenster ohne Querrollen"); h.click("dialog[open] footer [data-zu]"); pg.set_viewport_size({"width": 1300, "height": 950})
        # ---------------- zweites Konto im selben Browser
        req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.A); t0 = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]
        tok = req(U.host, "/api/passwort", {"alt": "start12345", "neu": PW["tom"]}, t0)[1]["token"]
        tid = [x["id"] for x in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if x["login"] == "tom"][0]
        U.sync(U.host, tok, {"id": "enTom", "art": "eigennotiz", "basis": 0, "felder": {"konto": tid, "bezug": "e2", "bezugArt": "einsatz", "anlage": "a1", "text": "Toms Notiz", "ts": "2026-12-20 08:00:00"}})
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); for (let i = 0; i < 100 && (m.S.offen || m.S.laeuft); i++) { await m.abgleich(); await new Promise(r => setTimeout(r, 100)); } m.S.token = ''; m.speichere('eigennotiz', 'enOffen', { konto: m.S.benutzer.id, bezug: 'e2', bezugArt: 'einsatz', text: 'nicht gesendet' }); }")
        wechsel = "async ([l, p]) => { const m = await import('./js/speicher.js'); m.S.token = ''; const x = await m.api('anmelden', { methode: 'POST', daten: { login: l, passwort: p } }); await m.sitzungSetzen(x, l, p); await m.abgleich(); return { alle: m.liste('eigennotiz').map(n => n.id).sort(), offen: m.S.offen, fehler: m.S.fehler }; }"
        r = pg.evaluate(wechsel, ["tom", PW["tom"]])
        L.pruefe(r["alle"] == ["enOffen", "enTom"] and r["offen"] == 0 and not r["fehler"], "zweites Konto: bekommt seine älteren Notizen, fremde abgeglichene sind weg, nicht gesendete warten", r)
        pg.goto(U.host + "/#/auftrag/auE/phase-e2/notizen"); pg.reload(); expect(pg.locator("#au-notizen")).to_contain_text("Toms Notiz"); L.pruefe("nicht gesendet" not in pg.inner_text("#au-notizen"), "zweites Konto sieht die wartende Notiz nicht")
        r = pg.evaluate(wechsel, ["admin", PW["admin"]]); L.pruefe("enOffen" in r["alle"] and "enTom" not in r["alle"] and len(r["alle"]) == 2, "erstes Konto wieder da: alle eigenen Notizen, keine fremde", r)
        L.pruefe(U.hol(U.host, U.A, "enOffen").get("d", {}).get("text") == "nicht gesendet", "wartende Notiz unter ihrem Konto gesendet")
        L.pruefe(not pg.fehler, "keine Fehler auf der Seite", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
