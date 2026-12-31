"""Browsertest: abgelehnte Fotos, Dateien und Änderungen (31.12.2026). Der Techniker verliert die Freigabe, während er ohne Verbindung arbeitet:
Foto und Änderung stehen unter Konflikte, die Projektleiterin sieht das Foto an, übernimmt es und den Wert. Nimmt der Server eine Datei gar nicht an
(Dateityp), bleibt sie im Browser: speichern, erneut senden, entfernen. Aufruf: python tests/browser_abgelehnt_dateien.py   (BILDER=<Ordner>)"""
import base64, os, sys, time
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW
from ibn_helfer import Lauf
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer"))
from browser import starten

L = Lauf("browser_abgelehnt_dateien")
U = Umgebung(); U.start_host(); U.einrichten(nutzer=("tom", "paula"))
BILDER = os.environ.get("BILDER")
SP = "const S = await import('./js/speicher.js');"
PNG = "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC"
fehler = []


def warte(pg, bedingung, sek=15):
    """Bis eine asynchrone Bedingung gilt (wait_for_function wartet auf ein Versprechen nicht, es gilt dort sofort als erfüllt)"""
    ende = time.time() + sek
    while not pg.evaluate(bedingung):
        if time.time() > ende:
            raise AssertionError("Zeit abgelaufen: " + bedingung)
        pg.wait_for_timeout(100)


def anmelden(b, login, **mehr):
    c = b.new_context(**mehr); pg = c.new_page(); pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt")
    pg.evaluate("async () => { %s await S.abgleich(); }" % SP)
    return c, pg


def bild(pg, name):
    if BILDER:
        pg.wait_for_function("() => !document.querySelector('#toasts')?.children.length", timeout=30000)      # Meldungen verdecken sonst die Liste
        os.makedirs(BILDER, exist_ok=True); pg.screenshot(path=os.path.join(BILDER, name + ".png"))


try:
    with sync_playwright() as p:
        b = starten(p)
        U.sync(U.host, U.A, {"id": "m2", "art": "mangel", "basis": 0, "felder": {"anlage": "a2", "text": "Melder verschmutzt", "status": "offen"}})
        ct, t = anmelden(b, "tom", viewport={"width": 1300, "height": 900}, device_scale_factor=2)
        ct.set_offline(True)
        t.evaluate("""async png => { %s const blob = new Blob([Uint8Array.from(atob(png), c => c.charCodeAt(0))], { type: 'image/png' });
          await S.dateiAblegen({ anlage: 'a2', name: 'Melder 7.png', kat: 'Foto', bezug: 'mangel:m2', blob });
          await S.dateiAblegen({ anlage: 'a2', name: 'Programm.exe', kat: 'Sonstiges', blob: new Blob(['erfunden']) });
          await S.dateiAblegen({ anlage: 'a1', name: 'Erlaubt.png', kat: 'Foto', blob });
          S.speichere('mangel', 'm2', { text: 'Melder 7 verschmutzt, getauscht' }); }""" % SP, PNG)
        req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a1"]}}, U.A, "PUT")
        ct.set_offline(False)
        t.evaluate("async () => { %s await S.abgleich(); }" % SP)
        expect(t.locator("body")).to_contain_text("Sie ist nicht verloren"); L.gut("Meldung zum Foto nennt den Ort")
        expect(t.locator("body")).to_contain_text("Sie bleibt auf diesem Gerät"); L.gut("Meldung zur Datei mit falschem Typ")
        warte(t, "async () => { %s return (await S.warteschlange()).length === 0 && S.S.warte === 0; }" % SP)
        warte(t, "async () => { %s return !S.S.laeuft && S.S.offen === 0; }" % SP); L.gut("keine ausstehende Änderung nach der Ablehnung")
        t.reload(); t.wait_for_selector("#haupt"); warte(t, "async () => { %s return !S.S.laeuft && S.S.offen === 0; }" % SP)
        k = [x for x in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if x["datensatz"] == "m2"]
        L.pruefe(len(k) == 1, "nach dem Neuladen nicht noch einmal gesendet", k)
        L.pruefe([f["name"] for f in req(U.host, "/api/dateien?anlage=a1", None, U.A)[1]["liste"]] == ["Erlaubt.png"], "abgelehnte Dateien halten die übrigen nicht auf")

        t.goto(U.host + "/#/einstellungen/abgleich"); z = t.locator("#gt-abgelehnte tbody tr")
        expect(z).to_have_count(1); expect(z).to_contain_text("Programm.exe"); expect(z).to_contain_text("nicht erlaubt"); L.gut("Techniker: Datei mit Grund in der Liste")
        bild(t, "techniker-dateien")
        with t.expect_download() as dl:
            z.locator('[data-a="gtDateiSpeichern"]').click()
        L.pruefe(open(dl.value.path()).read() == "erfunden", "Speichern liefert den Inhalt")
        z.locator('[data-a="gtDateiErneut"]').click(); expect(z).to_have_count(1); L.gut("erneut gesendet, wieder abgelehnt: bleibt in der Liste")
        expect(t.locator("#chip")).to_contain_text("Abgeglichen"); L.gut("Anzeige oben: nichts mehr ausstehend")
        t.wait_for_timeout(500); t.set_viewport_size({"width": 390, "height": 800}); t.wait_for_timeout(500); t.evaluate("() => document.querySelector('#gt-abgelehnte').scrollIntoView({ block: 'center' })"); bild(t, "techniker-dateien-handy")
        L.pruefe(t.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"), "Handy: keine waagerechte Rollleiste")
        z.locator('[data-a="gtDateiWeg"]').click(); t.locator("dialog[open] button", has_text="Entfernen").click()
        expect(z).to_have_count(0); L.gut("entfernt nach Rückfrage")

        cp, q = anmelden(b, "paula", viewport={"width": 1300, "height": 900}, device_scale_factor=2)
        q.goto(U.host + "/#/einstellungen/konflikte")
        f = q.locator("#ab-konflikte tbody tr", has_text="Melder 7.png"); w = q.locator("#ab-konflikte tbody tr", has_text="getauscht")
        for text in ("Neue Datei", "BMZ Büro", "von Tom Tech", "Foto", "Abgelehnt:"):
            expect(f).to_contain_text(text)
        expect(w).to_contain_text("Melder verschmutzt"); expect(w).to_contain_text("von Tom Tech"); expect(w).to_contain_text("Abgelehnt:"); L.gut("Zeilen für Foto und Änderung")
        bild(q, "konflikte-dateien-pc")
        f.locator('[data-a="kfDateiAnsehen"]').click()
        q.wait_for_function("() => document.querySelector('dialog[open] img.foto-gross')?.naturalWidth === 10"); L.gut("Foto ansehen vor dem Übernehmen")
        q.keyboard.press("Escape"); q.wait_for_function("() => !document.querySelector('dialog[open]')")
        f.locator('[data-a="kfNeuUebernehmen"]').click(); expect(f).to_have_count(0)
        F = req(U.host, "/api/dateien?anlage=a2", None, U.A)[1]["liste"]
        L.pruefe([(x["name"], x["von"], x["bezug"]) for x in F] == [("Melder 7.png", "Tom Tech", "mangel:m2")], "Foto übernommen", F)
        w.locator('[data-a="kfUebernehmen"]').click(); q.locator("dialog[open] button.primaer", has_text="Übernehmen").click()
        expect(w).to_have_count(0); q.evaluate("async () => { %s await S.abgleich(); }" % SP)
        L.pruefe(U.hol(U.host, U.A, "m2")["d"]["text"] == "Melder 7 verschmutzt, getauscht", "Änderung übernommen")
        L.pruefe(not fehler, "keine Skriptfehler", fehler)
        b.close()
finally:
    U.ende()
L.ende()
