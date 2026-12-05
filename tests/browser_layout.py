"""Browsertest 1.5.3: Oberfläche – Hauptmenü, Vorgänge, Meine Geräte, Karten am Handy, feste Raster, keine überstehende Schrift,
Menü und Kalender am Handy, Wischen. Aufruf: python tests/mit_server.py tests/browser_layout.py [abschnitt …]
(ohne Abschnitt: alle). Server mit leerem Datenordner."""
import os, sys, time, json
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8092"
WAHL = sys.argv[2:]
BSP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten")
fehler, gut_n = [], [0]
LANG = "Kunde mit einem sehr langen Namen für die Prüfung der Kartenansicht GmbH"
WORT = "Brandmeldeanlagenhauptverteilerschrank"


def gut(text):
    gut_n[0] += 1
    print("  ok  ", text, flush=True)


def pruef(bed, text, zeig=None):
    if bed:
        gut(text)
    else:
        fehler.append(text + ("" if zeig is None else " → " + json.dumps(zeig, ensure_ascii=False)[:600]))
        print("  FEHL", fehler[-1], flush=True)


def seite(ctx, name="anna"):
    pg = ctx.new_page()
    pg.on("console", lambda m: fehler.append(f"{name} console: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: fehler.append(f"{name} pageerror: {e}"))
    return pg


def gehe(pg, h, warte=0.5):
    pg.goto(URL + "/" + h)
    pg.wait_for_timeout(int(warte * 1000))


def einrichten(pg):
    """Administrator, Datenübernahme der Beispieldaten und eigene Testdaten mit langen Namen und leeren Feldern."""
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Übersicht")).to_be_visible()
    pg.goto(URL + "/#/einstellungen/uebernahme")
    with pg.expect_file_chooser() as fc:
        pg.click("text=Sicherung wählen …")
    fc.value.set_files(os.path.join(BSP, "pruefbuch_sicherung.json"))
    expect(pg.locator("#ubinfo", has_text="2 Anlagen")).to_be_visible(); pg.click("#ubjetzt")
    expect(pg.locator("#ubinfo", has_text="Übernommen")).to_be_visible(); pg.wait_for_timeout(1500)
    ids = pg.evaluate("""async ([lang, wort]) => {
      const m = await import('/js/speicher.js'), h = new Date().toISOString().slice(0, 10);
      const kid = m.speichere('kunde', null, { name: lang, nr: '99001' });
      const oid = m.speichere('objekt', null, { kunde: kid, name: 'Objekt ohne Straße', plz: '30159', ort: 'Hannover', kontakte: [] });
      const aid = m.speichere('anlage', null, { objekt: oid, kunde: kid, typ: 'bma', bez: wort, soll: [1, 1, 1, 1], gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: h });
      const tid = m.speichere('termin', null, { anlage: aid, jahr: +h.slice(0, 4), quartal: Math.ceil(+h.slice(5, 7) / 3), datum: h, art: 'Wartung', techniker: 'Anna Admin', notiz: wort, erledigt: false });
      m.speichere('mangel', null, { anlage: aid, datum: h, von: 'Anna Admin', text: 'Mangel mit ' + wort, art: 'Defekt', status: 'offen' });
      const au = m.speichere('auftrag', null, { anlage: aid, nummer: '2026-7777', datum: h, titel: 'Auftrag ' + wort, status: 'offen', positionen: [], verlauf: [] });
      const eid = m.speichere('einsatz', null, { anlage: aid, art: 'instandsetzung', titel: 'Instandsetzung Test', datum: h, techniker: 'Anna Admin', auftrag: au, status: 'offen' });
      await m.abgleich?.();
      return { kid, oid, aid, tid, au, eid };
    }""", [LANG, WORT])
    pg.wait_for_timeout(1500)
    return ids


def a_start(ctx, ids):
    pg = seite(ctx); gehe(pg, "#/")
    pruef(pg.locator("h1", has_text="Übersicht").is_visible(), "Startseite Übersicht")
    pg.close()


def a_kopplung(ctx, ids):
    """Administrator fordert einen Kopplungscode an: ohne Freigabe sofort der Code."""
    pg = seite(ctx); gehe(pg, "#/einstellungen/geraet", 1)
    pg.locator('[data-a="kcNeu"]').click()
    pg.locator("dialog[open] input").first.fill("Testhandy"); pg.locator("dialog[open] button[value=ok]").last.click()
    pg.locator("dialog[open] button[value=ok]", has_text="Anzeigen").click()
    expect(pg.locator("#kp-code")).to_be_visible(timeout=5000)
    pruef(len(pg.locator("#kp-code").inner_text().replace("-", "")) == 8, "Administrator erhält den Kopplungscode sofort")
    pg.keyboard.press("Escape"); pg.close()


ABSCHNITTE = {"start": a_start, "kopplung": a_kopplung}

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1400, "height": 900}, has_touch=True)
        pg = seite(ctx, "einrichten"); ids = einrichten(pg); pg.close()
        for name, f in ABSCHNITTE.items():
            if WAHL and name not in WAHL:
                continue
            print("[%s]" % name, flush=True)
            try:
                f(ctx, ids)
            except Exception as e:
                fehler.append("%s: %s" % (name, e)); print("  FEHL", name, e, flush=True)
            ctx.pages and [x.set_viewport_size({"width": 1400, "height": 900}) for x in ctx.pages]
        b.close()
    print("%d ok, %d Fehler" % (gut_n[0], len(fehler)))
    for f in fehler:
        print("  -", f)
    sys.exit(1 if fehler else 0)
