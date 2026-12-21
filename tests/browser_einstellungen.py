"""Einstellungen neu gruppiert (Layout-Prüfung 21.12.2026, Paket C): 4 Gruppen, 8 Reiter; am Handy Zeile „Bereiche ›“ mit Schublade,
untere Leiste blättert erst durch die Abschnitte, dann zum nächsten Reiter; Rechte gelten weiter je Abschnitt."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *

L = Lauf("browser_einstellungen")


def anmelden(b, U, w, h, touch=True):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block")
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", "admin"); pg.fill("#f-passwort", PW["admin"]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    return pg


def geh(pg, h):
    pg.goto(pg.url.split("#")[0] + h); pg.wait_for_selector("#einh h2"); pg.wait_for_timeout(300)


def tasten(pg):
    pg.wait_for_timeout(200); return [x.inner_text() for x in pg.query_selector_all("#wechsel button") if x.is_visible()]


U = aufbauen()
try:
    with sync_playwright() as p:
        b = starten(p)
        pg = anmelden(b, U, 390, 844)
        geh(pg, "#/einstellungen/listen/symbole")
        t = pg.inner_text("#an-handy"); L.pruefe("Vorgaben" in t and "Listen & Import" in t and "Bereiche" in t and not pg.is_visible(".einstellnav"), "Handy: Zeile nennt Gruppe und Reiter, Schublade zu", t)
        L.pruefe(tasten(pg) == ["‹ Hersteller & Typen", "Import-Begriffe ›"], "untere Leiste blättert die Abschnitte", tasten(pg))
        geh(pg, "#/einstellungen/listen/import"); L.pruefe(tasten(pg)[-1] == "Geräte & Abgleich ›", "am letzten Abschnitt geht es zum nächsten Reiter", tasten(pg))
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350)
        L.pruefe(pg.is_visible(".einstellnav") and pg.locator(".einstellnav .menuegruppe").count() == 4 and pg.locator(".einstellnav > a").count() == 8, "Schublade: 4 Gruppen, 8 Reiter")
        L.pruefe("Anmeldung · E-Mail-Versand · Meine Geräte" in pg.inner_text(".einstellnav"), "Abschnitte stehen klein unter dem Reiter")
        L.pruefe(pg.evaluate("document.activeElement?.getAttribute('aria-current')") == "page", "Fokus auf dem geöffneten Reiter")
        L.pruefe(min(pg.evaluate("[...document.querySelectorAll('.einstellnav > a')].map(a => a.offsetHeight)")) >= 44, "Einträge mindestens 44 px")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); L.pruefe(not pg.is_visible(".einstellnav"), "Esc schließt die Schublade")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350); pg.click('.einstellnav a:has-text("Mein Konto")'); pg.wait_for_selector("#pwf"); pg.wait_for_timeout(300)
        L.pruefe(not pg.is_visible(".einstellnav") and pg.locator("#ein-abschnitte a.aktiv").first.inner_text() == "Anmeldung", "Antippen öffnet den Reiter und schließt die Schublade")
        for h in ("", "konto/mail", "konto/geraete", "dieses", "dieses/abgleich", "dieses/info", "firma", "benutzer", "benutzer/techniker", "pruefvorgaben", "pruefvorgaben/fristen", "pruefvorgaben/checklisten",
                  "listen", "listen/hersteller", "listen/symbole", "listen/import", "geraete", "geraete/konflikte", "server"):
            geh(pg, "#/einstellungen/" + h); u = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            if u > 1 or pg.fehler: L.pruefe(False, "Handy: %s" % h, [u, pg.fehler])
        L.pruefe(not pg.fehler, "alle 19 Seiten am Handy ohne Überbreite und Fehler", pg.fehler)
        # Rechte je Abschnitt und gekoppeltes Gerät (reine Funktionen)
        r = pg.evaluate("""async () => { const m = await import('/js/einstellungen.js'); const n = (f, g) => m.einstellungenReiter(f, g).map(t => t[1]);
          const stufe = (s, R = []) => x => typeof x === 'string' ? R.includes(x) : s >= x;
          return [n(stufe(0), false), n(stufe(1, ['kataloge']), false), n(stufe(2, ['geraete']), true), m.einstellungenZiel('geraet'), m.einstellungenZiel('abgleich', 'darstellung'), m.einstellungenZiel('listen', 'symbole')]; }""")
        L.pruefe(r[0] == ["Mein Konto", "Dieses Gerät"], "Benutzer: nur Persönlich", r[0])
        L.pruefe(r[1] == ["Mein Konto", "Dieses Gerät", "Prüfvorgaben", "Listen & Import"], "Recht „Kataloge“ zeigt die Vorgaben", r[1])
        L.pruefe("Geräte & Abgleich" not in r[2], "gekoppeltes Gerät: ohne Geräte & Abgleich", r[2])
        L.pruefe(r[3:] == [["konto", "geraete"], ["dieses", ""], ["listen", "symbole"]], "alte Adressen führen zur neuen Stelle", r[3:])
        # PC
        pg = anmelden(b, U, 1366, 768, touch=False); geh(pg, "#/einstellungen/listen/symbole")
        L.pruefe(pg.is_visible(".einstellnav") and not pg.is_visible("#an-handy") and not pg.is_visible(".ein-unter") and pg.locator(".einstellnav").bounding_box()["height"] < 768 - 64, "PC: Menü links ganz sichtbar, ohne Rollen")
        L.pruefe(not pg.fehler, "keine Fehler im Browser (PC)", pg.fehler)
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
