"""Browsertest Kurzanleitungen (20.12.2026): Das Wiki gliedert „Bedienung des Servicebuchs“ in Unterkategorien; der Link „Hilfe“ (früher „? Anleitung“) öffnet
die passende Seite als Fenster über der Arbeit – auf Seiten (Mein Bereich, Wartung, Inbetriebnahme) und über Dialogen (Neue Anlage, Prüfung starten).
Querverweise im Überblick wechseln im Fenster. Am Handy (390 px) passt das Fenster in die Breite.
Aufruf: python3 tests/browser_anleitungen.py   (Server im Temp-Ordner über tests/ibn_helfer.py)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, sync_playwright, ibn_starten, warte

L = Lauf("Kurzanleitungen")
U = aufbauen()


def popup(pg, link, titel, name):
    """Link anklicken → Fenster mit Titel; danach mit Escape schließen. Seite bzw. Dialog darunter bleibt."""
    hash_vor, offen = pg.evaluate("location.hash"), pg.locator("dialog[open]").count()
    a = pg.locator(link).first
    L.pruefe(a.count() == 1 and a.inner_text().strip() == "Hilfe", "%s: Link „Hilfe“ vorhanden" % name)
    a.click(); pg.wait_for_selector("dialog#anleitung-popup[open] article.wikitext")
    t = pg.locator("dialog#anleitung-popup header h2").inner_text()
    L.pruefe(t == titel, "%s: Fenster zeigt „%s“" % (name, titel), t)
    L.pruefe(pg.evaluate("location.hash") == hash_vor and pg.locator("dialog[open]").count() == offen + 1, "%s: keine Navigation, darunter bleibt alles offen" % name)
    pg.keyboard.press("Escape"); pg.wait_for_selector("dialog#anleitung-popup", state="detached")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # Wiki: Unterkategorien unter „Bedienung des Servicebuchs“, Überblick zuerst
        pg.goto(U.host + "/#/wiki"); pg.wait_for_selector(".wikibaum")
        baum = pg.locator(".wikibaum li a").all_inner_texts()
        for k in ["Einstieg & Stammdaten", "Wartung, Inbetriebnahme & Aufträge", "Pläne, Dokumente & Editoren", "Anlagendaten importieren", "Einrichtung & Verwaltung"]:
            L.pruefe(any(x.startswith(k) for x in baum), "Wiki: Unterkategorie „%s“" % k, baum)
        pg.click(".wikibaum a[data-k='bedienung']"); pg.wait_for_selector(".wikiliste")
        erste = pg.locator(".wikiliste li b").first.inner_text()
        L.pruefe(erste == "Anleitungen – Überblick", "Wiki › Bedienung: Überblick steht vorn", erste)
        L.pruefe(pg.locator(".wikiliste li").count() >= 25, "Wiki › Bedienung zeigt auch die Artikel der Unterkategorien", pg.locator(".wikiliste li").count())

        # Mein Bereich (Seite)
        pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-heute")
        popup(pg, "#haupt a.anleitung", "Mein Bereich, Kalender und Termine", "Mein Bereich")

        # Neue Anlage (Dialog)
        pg.goto(U.host + "/#/"); pg.wait_for_selector("#ue-suche")
        pg.click("[data-a='neueAnlage']"); pg.wait_for_selector("dialog[open] #nk-kf")
        popup(pg, "dialog[open] a.anleitung", "Erste Schritte: Kunde, Objekt und Anlage anlegen", "Neue Anlage")
        L.pruefe(pg.locator("dialog[open] #nk-kf").count() == 1, "Neue Anlage: Dialog bleibt nach dem Fenster offen")
        pg.keyboard.press("Escape"); pg.wait_for_selector("dialog[open]", state="detached")

        # Wartung: Startdialog, Kopfdaten, Melderprüfung, Abschluss
        pg.goto(U.host + "/#/anlage/a1"); warte(pg, "!!document.querySelector('[data-a=pruefungNeu]')")
        pg.click("[data-a='pruefungNeu'][data-art='Wartung']"); pg.wait_for_selector("dialog[open] #f-datum")
        popup(pg, "dialog[open] a.anleitung", "Wartung und Inspektion durchführen", "Prüfung starten")
        pg.click("dialog[open] footer button.primaer"); warte(pg, "location.hash.includes('/phase-')")      # Wartung läuft im internen Auftrag
        basis = pg.evaluate("location.hash").rsplit("/", 1)[0]; pid = basis.split("phase-")[1]
        for schritt, titel, wo in [("kopf", "Wartung und Inspektion durchführen", "Kopfdaten"), ("melder", "Melder prüfen mit der Melder-Matrix", "Melderprüfung"),
                                   ("maengel", "Mängel aufnehmen und abstellen", "Mängel"), ("abschluss", "Abschließen, Protokoll und Unterschrift", "Abschluss")]:
            pg.goto(U.host + "/" + basis + "/" + schritt)
            if schritt == "melder":      # Melder-Matrix: Link am Ende des Hinweises, keine eigene Zeile (die Matrix rückt nicht nach unten)
                pg.wait_for_selector("#mx-hinweis a.anleitung"); popup(pg, "#mx-hinweis a.anleitung", titel, "Wartung › " + wo); continue
            pg.wait_for_selector("#haupt h2:has-text('%s') ~ .anleitung-zeile a.anleitung, #haupt .titelzeile:has(h2:has-text('%s')) ~ .anleitung-zeile a.anleitung" % (wo, wo))
            popup(pg, "#haupt .anleitung-zeile a.anleitung", titel, "Wartung › " + wo)
        pg.evaluate("async () => { const m = await import('./js/speicher.js'); m.speichere('pruefung', %r, { status: 'abgebrochen', abgebrochen: { grund: 'Test' } }); }" % pid)

        # Inbetriebnahme: Übersicht und Bericht
        pg.goto(U.host + "/#/anlage/a1"); warte(pg, "!!document.querySelector('[data-a=pruefungNeu]')")
        ib = ibn_starten(pg)
        pg.goto(U.host + "/#/ibn/%s/kopf" % ib); pg.wait_for_selector("#iinhalt h2:has-text('Übersicht') ~ .anleitung-zeile a.anleitung")
        popup(pg, "#iinhalt .anleitung-zeile a.anleitung", "Inbetriebnahme und Anlagenänderung", "IBN › Übersicht")
        pg.goto(U.host + "/#/ibn/%s/abschluss" % ib); pg.wait_for_selector("#iinhalt h2:has-text('Bericht und Abschluss') ~ .anleitung-zeile a.anleitung")
        popup(pg, "#iinhalt .anleitung-zeile a.anleitung", "Abschließen, Protokoll und Unterschrift", "IBN › Bericht")

        # Handy: Überblick im Fenster, Querverweis wechselt im Fenster
        pg.set_viewport_size({"width": 390, "height": 800})
        pg.goto(U.host + "/#/mein"); pg.wait_for_selector("#mein-heute")
        pg.click("#haupt a.anleitung"); pg.wait_for_selector("dialog#anleitung-popup[open] article.wikitext")
        pg.locator("dialog#anleitung-popup article.wikitext a[href='#/wiki/bedienung-wartung']").first.click()
        warte(pg, "document.querySelector('dialog#anleitung-popup header h2')?.textContent === 'Wartung und Inspektion durchführen'")
        L.gut("Handy: Querverweis wechselt im Fenster")
        breit = pg.evaluate("document.querySelector('dialog#anleitung-popup').getBoundingClientRect().width")
        L.pruefe(breit <= 390, "Handy: Fenster passt in die Breite", breit)
        L.pruefe(pg.evaluate("document.documentElement.scrollWidth") <= 390, "Handy: kein waagerechtes Rollen", pg.evaluate("document.documentElement.scrollWidth"))
        pg.keyboard.press("Escape")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
