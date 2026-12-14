"""Browsertest – Technikerverwaltung (Liste vom 14.12.2026, Paket B).
Aufruf: python tests/browser_personen.py [personen_import|techniker]"""
import sys, os, re, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok, expect, HIER

L = Lauf("Technikerverwaltung")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
U = aufbauen()


def datei(pg, pfad):
    """CSV in die Kundenlisten-Vorschau laden (wie browser_kundenimport.py: erst Abgleich abwarten, dann Datei wählen)."""
    name = os.path.basename(pfad)
    for _ in range(4):
        warte(pg, "true", 1000)
        pg.wait_for_timeout(500)
        pg.locator("#ki-datei").set_input_files(pfad)
        try:
            expect(pg.locator(".ki-datei span", has_text="Datei: " + name)).to_be_visible(timeout=4000); return
        except Exception:
            pass
    raise AssertionError("Datei %s nicht gewählt" % name)


def importieren(pg, zeilen, name):
    kopf = "Kunde;KdName;Ort/PlZ;Straße;Kunden-Nr.;Typ;AdName;Anlagennummer;Techniker\n"
    pfad = "/tmp/" + name
    open(pfad, "w", encoding="cp1252").write(kopf + "".join(zeilen))
    pg.goto(U.host + "/#/kundenimport"); pg.wait_for_selector("#ki-datei")
    datei(pg, pfad)
    pg.locator('[data-a="kiImport"]').click(); ok(pg)
    warte(pg, "document.querySelector('#ki-ergebnis, .ki-ergebnis') || document.body.innerText.includes('übernommen')", 15000)


def personen(pg):
    return [p for p in liste(pg, "person") if not p.get("zusammengefuehrt")]


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        if teil("personen_import"):
            importieren(pg, ["STADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;Brandmeldeanlage;Verwaltung Ihmeplatz;20001;MEIER KARL\n"], "pers1.csv")
            P = personen(pg)
            L.pruefe([x["name"] for x in P] == ["Karl Meier"], "Import „als Text“ legt genau eine Person „Karl Meier“ an", P)
            an = [a for a in liste(pg, "anlage") if a.get("anr") == "20001"]
            L.pruefe(len(an) == 1 and an[0].get("techniker") == "Karl Meier" and bool(P) and P[0].get("aktiv") is not False and not P[0].get("konto"), "Name wie in der Anlage geschrieben, ohne Konto", (an, P))
            importieren(pg, ["STADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;Brandmeldeanlage;Lager Nord;20002;Karl Meier\n"], "pers2.csv")
            L.pruefe(len(personen(pg)) == 1, "zweiter Import mit „Karl Meier“ legt keine weitere Person an", personen(pg))
            importieren(pg, ["STADTWERKE;Stadtwerke Hannover AG;30169 Hannover;Ihmeplatz 2;10001;Brandmeldeanlage;Lager Süd;20003;ADMIN ADA\n"], "pers3.csv")
            L.pruefe(len(personen(pg)) == 1, "Techniker mit Konto („Ada Admin“) legt keine Person an", personen(pg))
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#haupt")
            pg.evaluate("import('./js/termine.js').then(m => { m.terminDialog(null, {}); })")
            pg.wait_for_selector("dialog[open] #te-techniker-l", state="attached")
            namen = pg.evaluate("[...document.querySelectorAll('#te-techniker-l option')].map(o => o.value)")
            L.pruefe(namen.count("Karl Meier") == 1 and "Ada Admin" in namen, "Termin-Dialog bietet „Karl Meier“ einmal zur Auswahl an", namen)
            F = pg.evaluate("async () => { const F = await import('./js/fach.js'); return F.technikerListe(); }")
            L.pruefe(any(x["name"] == "Karl Meier" and x.get("person") for x in F) and any(x["name"] == "Ada Admin" and x.get("konto") for x in F), "technikerListe: Konten mit konto, Personen mit person", F)
            # gleicher Schlüssel: Person „Ada  Admin“ neben dem Konto erscheint nicht doppelt
            speichere(pg, "person", None, {"name": "ADMIN ADA", "aliase": [], "aktiv": True})
            F = pg.evaluate("async () => (await import('./js/fach.js')).technikerListe().map(x => x.name)")
            L.pruefe(sum(1 for n in F if re.sub(r"\W", "", n.lower()) in ("adaadmin", "adminada")) == 1, "gleicher Schlüssel erscheint einmal (Konto gewinnt)", F)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
