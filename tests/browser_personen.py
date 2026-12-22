"""Browsertest – Technikerverwaltung (Liste vom 14.12.2026, Paket B).
Aufruf: python tests/browser_personen.py [personen_import|techniker|vorschlag|mehrdeutig]"""
import sys, os, re, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import req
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
            speichere(pg, "person", "pkk", {"name": "Kurt Kurz", "kuerzel": "KK", "aliase": [], "aktiv": True})
            F = pg.evaluate("async () => (await import('./js/fach.js')).technikerListe()")
            L.pruefe(any(x["name"] == "Kurt Kurz" and x.get("kuerzel") == "KK" for x in F), "technikerListe: Kürzel der Person", F)
        if teil("techniker"):
            speichere(pg, "anlage", "a1", {"techniker": "MÜLLER HANS"})
            speichere(pg, "termin", None, {"anlage": "a1", "techniker": "Hans Müller", "jahr": 2026, "quartal": 4})
            speichere(pg, "termin", "tmh", {"anlage": "a1", "techniker": "MÜLLER HANS", "jahr": 2026, "quartal": 3})
            # abgeschlossenes Protokoll mit alter Schreibweise: bleibt unverändert, kein 409, kein Konflikt (Abschluss B, Review 1)
            speichere(pg, "pruefung", "pz", {"anlage": "a1", "art": "Wartung", "techniker": ["MÜLLER HANS"], "status": "abgeschlossen", "datum": "2026-01-10"})
            for _ in range(60):
                st_pz = req(U.host, "/api/sync?seit=0", None, U.tok["admin"])[1]
                if any(e["id"] == "pz" and (e.get("d") or {}).get("status") == "abgeschlossen" for e in st_pz["eintraege"]):
                    break
                time.sleep(0.25)
            sync_fehler = []
            def mitschreiben(r):
                if "/api/sync" in r.url and r.request.method == "POST":
                    try:
                        sync_fehler.extend((r.json() or {}).get("fehler") or [])
                    except Exception:
                        pass
            pg.on("response", mitschreiben)
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector("table.k-techniker")
            zeilen = lambda: pg.locator("table.k-techniker tbody tr")
            warte(pg, "document.querySelectorAll('table.k-techniker tbody tr .marke').length >= 2", 8000)
            m = pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="MÜLLER HANS auswählen"], [aria-label="Hans Müller auswählen"]')).filter(has_text="vermutlich dieselbe Person")
            L.pruefe(m.count() == 2, "beide Schreibweisen tragen die Marke „vermutlich dieselbe Person“", m.all_inner_texts())
            L.pruefe(zeilen().filter(has_text="Ada Admin").count() == 1, "Konto „Ada Admin“ steht in der Liste")
            # Zusammenführen auf „Hans Müller“
            pg.wait_for_timeout(2000)   # nach dem Import laufen noch Abgleiche, die die Liste neu zeichnen
            pg.reload(); pg.wait_for_selector("table.k-techniker"); pg.wait_for_timeout(1500)
            pg.locator('[data-pe][aria-label="MÜLLER HANS auswählen"]').check()
            pg.locator('[data-pe][aria-label="Hans Müller auswählen"]').check()
            pg.locator('[data-a="peZusammen"]').click(); pg.wait_for_selector('dialog[open] [name="pe-ziel"]')
            pg.locator('dialog[open] [aria-label="Hans Müller bleibt"]').check()
            pg.wait_for_selector("dialog[open]:has-text('Datensätze werden geändert')")
            L.pruefe("2 Datensätze werden geändert" in pg.inner_text("dialog[open]"), "Vorschau nennt genau 2 Datensätze (Anlage a1 und Termin tmh)", pg.inner_text("dialog[open]"))
            L.pruefe("1 abgeschlossenes Protokoll bleibt unverändert (die alte Schreibweise bleibt als Alias zugeordnet)" in pg.inner_text("dialog[open]"), "Vorschau nennt das abgeschlossene Protokoll", pg.inner_text("dialog[open]"))
            ok(pg)
            warte(pg, "[...document.querySelectorAll('table.k-techniker tbody tr')].filter(r => /müller/i.test(r.innerText) && r.querySelector('.marke')).length === 0", 8000)
            L.pruefe(hol(pg, "a1").get("techniker") == "Hans Müller", "Anlage a1 hat jetzt „Hans Müller“", hol(pg, "a1").get("techniker"))
            P = personen(pg)
            hm = [x for x in P if x["name"] == "Hans Müller"]
            L.pruefe(len(hm) == 1 and "MÜLLER HANS" in hm[0].get("aliase", []) and not any(x["name"] == "MÜLLER HANS" for x in P), "Person „Hans Müller“ mit Alias „MÜLLER HANS“", P)
            pg.wait_for_timeout(1500)
            for _ in range(40):
                if pg.evaluate("async () => (await import('./js/speicher.js')).S.offen") == 0:
                    break
                time.sleep(0.25)
            pg.remove_listener("response", mitschreiben)
            L.pruefe(not sync_fehler, "Zusammenführen: Server lehnt nichts ab (kein 409 für das abgeschlossene Protokoll)", sync_fehler)
            kf = req(U.host, "/api/konflikte", None, U.tok["admin"])[1]
            L.pruefe("pz" not in str(kf), "kein Konflikt-Eintrag für das abgeschlossene Protokoll", kf)
            L.pruefe(hol(pg, "pz").get("techniker") == ["MÜLLER HANS"], "abgeschlossene Prüfung behält die alte Schreibweise", hol(pg, "pz"))
            # Konto zuordnen
            zeilen().filter(has_text="Hans Müller").locator('[data-a="peBearb"]').click(); pg.wait_for_selector("dialog[open] #f-konto")
            pg.locator("dialog[open] #f-konto").select_option(label="Ada Admin (admin)"); ok(pg)
            warte(pg, "[...document.querySelectorAll('table.k-techniker tbody tr')].some(r => r.innerText.includes('Hans Müller') && r.innerText.includes('Ada Admin'))", 8000)
            L.pruefe(zeilen().filter(has_text="Hans Müller").locator("td").nth(1).inner_text().startswith("admin (Ada Admin)"), "Spalte Konto zeigt „Ada Admin“")
            # Neuer Techniker
            pg.locator('[data-a="peNeu"]').click(); pg.wait_for_selector("dialog[open] #f-name"); pg.fill("dialog[open] #f-name", "Neu Mann"); ok(pg)
            warte(pg, "[...document.querySelectorAll('table.k-techniker tbody tr')].some(r => r.innerText.includes('Neu Mann'))", 8000)
            L.pruefe(any(x["name"] == "Neu Mann" for x in personen(pg)), "Techniker per ＋ angelegt")
            # gesperrtes Konto: Zuordnung bleibt erhalten, Kürzel ändern lässt konto unverändert
            req(U.host, "/api/benutzer", {"login": "gina", "name": "Gina Gesperrt", "rolle": "Techniker", "passwort": "start12345"}, U.tok["admin"])
            gid = [x["id"] for x in req(U.host, "/api/benutzer", None, U.tok["admin"])[1]["liste"] if x["login"] == "gina"][0]
            req(U.host, "/api/benutzer/" + gid, {"aktiv": False}, U.tok["admin"], "PUT")
            speichere(pg, "person", "pgina", {"name": "Gina Gesperrt", "aliase": [], "aktiv": True, "konto": gid})
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector("table.k-techniker")
            zg = pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="Gina Gesperrt auswählen"]'))
            L.pruefe("gesperrt" in zg.locator("td").nth(1).inner_text(), "gesperrtes Konto steht mit „gesperrt“ in der Konto-Spalte", zg.inner_text())
            zg.locator('[data-a="peBearb"]').click(); pg.wait_for_selector("dialog[open] #f-kuerzel"); pg.fill("dialog[open] #f-kuerzel", "GG"); ok(pg)
            warte(pg, "[...document.querySelectorAll('table.k-techniker tbody tr')].some(r => r.innerText.includes('GG'))", 8000)
            gp = hol(pg, "pgina")
            L.pruefe(gp.get("konto") == gid and gp.get("kuerzel") == "GG", "Bearbeiten mit gesperrtem Konto behält konto", gp)
            # unbekanntes Konto bleibt erhalten
            speichere(pg, "person", "pfremd", {"name": "Fritz Fremd", "aliase": [], "aktiv": True, "konto": "kgibtesnicht"})
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector("table.k-techniker")
            pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="Fritz Fremd auswählen"]')).locator('[data-a="peBearb"]').click()
            pg.wait_for_selector("dialog[open] #f-kuerzel"); pg.fill("dialog[open] #f-kuerzel", "FF"); ok(pg)
            warte(pg, "document.body.innerText.includes('FF')", 8000)
            L.pruefe(hol(pg, "pfremd").get("konto") == "kgibtesnicht", "unbekanntes Konto wird nicht auf null gesetzt", hol(pg, "pfremd"))
            # zwei verschiedene Konten: abgelehnt vor der Zielauswahl
            pg.locator('[data-pe][aria-label="Gina Gesperrt auswählen"]').check(); pg.locator('[data-pe][aria-label="Hans Müller auswählen"]').check()
            pg.locator('[data-a="peZusammen"]').click()
            warte(pg, "document.body.innerText.includes('Zwei Konten sind zwei Personen')", 5000)
            L.pruefe(pg.locator("dialog[open]").count() == 0, "zwei Konten: keine Zielauswahl, Meldung mit Grund")
            # Konto unter den Zeilen: Kontozeile ist als Ziel vorgewählt; anderes Ziel → Rückfrage mit Grund (Abschluss B, Review 2c)
            speichere(pg, "anlage", "a1", {"techniker": "H. Müller"})
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector('[aria-label="H. Müller auswählen"]'); pg.wait_for_timeout(800)
            pg.locator('[data-pe][aria-label="H. Müller auswählen"]').check(); pg.locator('[data-pe][aria-label="Hans Müller auswählen"]').check()
            pg.locator('[data-a="peZusammen"]').click(); pg.wait_for_selector('dialog[open] [name="pe-ziel"]')
            gew = pg.evaluate("document.querySelector('dialog[open] [name=\"pe-ziel\"]:checked').getAttribute('aria-label')")
            L.pruefe(gew == "Hans Müller bleibt", "Ziel mit Konto vorgewählt", gew)
            L.pruefe(pg.locator("dialog[open] .pe-kontohinweis").count() == 0, "Ziel = Konto: kein Hinweis")
            pg.locator('dialog[open] [aria-label="H. Müller bleibt"]').check()
            pg.wait_for_selector("dialog[open]:has-text('erkennen das Konto über seinen Namen')")
            L.pruefe("nur zugewiesene Anlagen" in pg.inner_text("dialog[open]"), "anderes Ziel als das Konto: Rückfrage mit Grund", pg.inner_text("dialog[open]"))
            pg.locator("dialog[open] button[value=abbrechen], dialog[open] button:has-text('Abbrechen')").first.click(); pg.wait_for_timeout(500)
            L.pruefe(hol(pg, "a1").get("techniker") == "H. Müller", "nach Abbrechen bleibt alles unverändert", hol(pg, "a1"))
            # mehr als 50 Schreibweisen: Fehlermeldung statt stillem Abschneiden
            speichere(pg, "person", "pviel", {"name": "Viel Namen", "aliase": ["V%d" % i for i in range(50)], "aktiv": True})
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector('[aria-label="Viel Namen auswählen"]')
            pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="Viel Namen auswählen"]')).locator('[data-a="peBearb"]').click()
            pg.wait_for_selector("dialog[open] #f-name"); pg.fill("dialog[open] #f-name", "Viel Namen Neu"); ok(pg)
            warte(pg, "document.body.innerText.includes('Zu viele Schreibweisen')", 5000)
            L.pruefe("Zu viele Schreibweisen" in pg.inner_text("body"), "mehr als 50 Schreibweisen: Fehlermeldung", pg.inner_text("dialog[open]") if pg.locator("dialog[open]").count() else "")
            L.pruefe(len(hol(pg, "pviel").get("aliase")) == 50 and hol(pg, "pviel").get("name") == "Viel Namen", "Person unverändert (nichts abgeschnitten)", hol(pg, "pviel"))
            if pg.locator("dialog[open]").count():
                pg.keyboard.press("Escape")
            # Techniker ohne Reiter
            t = req(U.host, "/api/benutzer", {"login": "tom", "name": "Tom Tech", "rolle": "Techniker", "passwort": "start12345"}, U.tok["admin"])
            tk = req(U.host, "/api/anmelden", {"login": "tom", "passwort": "start12345"})[1]["token"]
            req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tomgeheim1"}, tk)
            pg2 = b.new_page(viewport={"width": 1300, "height": 900}); pg2.goto(U.host)
            pg2.fill("#f-login", "tom"); pg2.fill("#f-passwort", "tomgeheim1"); pg2.click("#anm button.primaer"); pg2.wait_for_selector("#haupt")
            pg2.goto(U.host + "/#/einstellungen/"); pg2.wait_for_selector(".seitenmenue")
            L.pruefe(pg2.locator('.seitenmenue a[href="#/einstellungen/benutzer"]').count() == 0 and pg2.locator('.seitenmenue a[href="#/einstellungen/abgleich"]').count() == 1, "als Techniker fehlt der Reiter „Benutzer & Rechte“")
            pg2.goto(U.host + "/#/einstellungen/techniker"); pg2.wait_for_selector(".seitenmenue"); pg2.wait_for_timeout(500)
            L.pruefe(pg2.locator("table.k-techniker").count() == 0, "Direktaufruf #/einstellungen/techniker als Techniker zeigt die Verwaltung nicht")
        if teil("vorschlag"):
            # Vorschläge zum Zusammenführen (20.12.2026): ähnliche Schreibweisen oben, Zusammenführen in einem Dialog, „Verschiedene Personen“ merken
            speichere(pg, "anlage", "vs1", {"techniker": "Karla Schulz"})
            speichere(pg, "termin", "vs2", {"anlage": "vs1", "techniker": "SCHULZ K.", "jahr": 2026, "quartal": 2})
            speichere(pg, "termin", "vs3", {"anlage": "vs1", "techniker": "Karla Schluz", "jahr": 2026, "quartal": 3})
            speichere(pg, "termin", "vs4", {"anlage": "vs1", "techniker": "Otto Rot", "jahr": 2026, "quartal": 1})
            speichere(pg, "termin", "vs5", {"anlage": "vs1", "techniker": "O. Rot", "jahr": 2026, "quartal": 4})
            if pg.locator("dialog[open]").count():
                pg.keyboard.press("Escape")
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#haupt")
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector("table.k-techniker"); pg.wait_for_timeout(800)
            vz = lambda t: pg.locator(".pe-vorschlaege li", has_text=t)
            warte(pg, "document.querySelectorAll('.pe-vorschlaege li').length >= 2", 8000)
            L.pruefe(vz("Karla Schulz").count() == 1 and "SCHULZ K." in vz("Karla Schulz").inner_text() and "Karla Schluz" in vz("Karla Schulz").inner_text(), "Vorschlag fasst Karla Schulz, SCHULZ K. und Karla Schluz zusammen", pg.inner_text(".pe-vorschlaege"))
            L.pruefe(vz("Karla Schulz").locator("b").inner_text() == "Karla Schulz", "ausgeschriebener Name ist als Ziel fett", vz("Karla Schulz").inner_html())
            x = [b.bounding_box()["x"] for b in pg.locator('.pe-vorschlaege [data-a="peVorschlag"]').all()]
            L.pruefe(len(x) >= 2 and max(x) - min(x) < 1, "Knöpfe der Vorschläge stehen untereinander", x)
            pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(500); pg.wait_for_selector(".pe-vorschlaege li > span")   # ein Neuzeichnen lädt Konten und Geräte neu
            br = pg.evaluate("document.querySelector('.pe-vorschlaege li > span').getBoundingClientRect().width")
            L.pruefe(br > 250, "Handy: Namen des Vorschlags in voller Breite über den Knöpfen", br)
            pg.set_viewport_size({"width": 1300, "height": 900}); pg.wait_for_timeout(500)
            vz("Karla Schulz").locator('[data-a="peVorschlag"]').click(); pg.wait_for_selector('dialog[open] [name="pe-ziel"]')
            gew = pg.evaluate("document.querySelector('dialog[open] [name=\"pe-ziel\"]:checked').getAttribute('aria-label')")
            L.pruefe(gew == "Karla Schulz bleibt", "Ziel vorgewählt", gew)
            L.pruefe("2 Datensätze werden geändert" in pg.inner_text("dialog[open] #pe-vorschau"), "Vorschau zählt sofort", pg.inner_text("dialog[open] #pe-vorschau"))
            pg.locator('dialog[open] [aria-label="Karla Schluz zusammenführen"]').uncheck()
            warte(pg, "document.querySelector('dialog[open] #pe-vorschau').innerText.includes('1 Datensatz wird')", 3000)
            L.pruefe("1 Datensatz wird geändert" in pg.inner_text("dialog[open] #pe-vorschau"), "Vorschau passt sich beim Abwählen an", pg.inner_text("dialog[open] #pe-vorschau"))
            ok(pg)
            warte(pg, "!document.querySelector('dialog[open]')", 5000)
            L.pruefe(hol(pg, "vs2").get("techniker") == "Karla Schulz" and hol(pg, "vs3").get("techniker") == "Karla Schluz", "nur ausgewählte Schreibweisen ersetzt", [hol(pg, "vs2"), hol(pg, "vs3")])
            ks = [x for x in personen(pg) if x["name"] == "Karla Schulz"]
            L.pruefe(len(ks) == 1 and "SCHULZ K." in ks[0].get("aliase", []), "Person Karla Schulz mit Alias", ks)
            warte(pg, "!document.querySelector('.pe-vorschlaege') || ![...document.querySelectorAll('.pe-vorschlaege li')].some(l => l.innerText.includes('Schluz'))", 8000)
            L.pruefe(vz("Schluz").count() == 0, "abgewählte Schreibweise wird nicht wieder vorgeschlagen")
            vz("Otto Rot").locator('[data-a="peVerschieden"]').click()
            warte(pg, "![...document.querySelectorAll('.pe-vorschlaege li')].some(l => l.innerText.includes('Otto Rot'))", 8000)
            L.pruefe(vz("Otto Rot").count() == 0 and hol(pg, "vs5").get("techniker") == "O. Rot", "„Verschiedene Personen“ blendet den Vorschlag aus und ändert nichts")
            for _ in range(40):
                if pg.evaluate("async () => (await import('./js/speicher.js')).S.offen") == 0:
                    break
                time.sleep(0.25)
            pg.reload(); pg.wait_for_selector("table.k-techniker"); pg.wait_for_timeout(800)
            L.pruefe(vz("Otto Rot").count() == 0, "„Verschiedene Personen“ bleibt nach Neuladen gemerkt", [hol(pg, "technikerverschieden"), pg.inner_text(".pe-vorschlaege") if pg.locator(".pe-vorschlaege").count() else ""])
        if teil("mehrdeutig"):
            # P1.7 (Entwurf 15.12.2026, P1.4): zwei Konten mit gleichem Namensschlüssel tragen die Marke, bis ihnen eine Person zugeordnet ist
            ids = {}
            for login, name in (("jan", "Jan Müller"), ("mue", "Mueller Jan")):
                ids[login] = req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": "Techniker", "passwort": "start12345"}, U.tok["admin"])[1]["id"]
            marke = lambda n: pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="%s auswählen"]' % n)).locator(".pe-mehrdeutig")
            if pg.locator("dialog[open]").count():
                pg.keyboard.press("Escape")
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#haupt")
            pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector('[aria-label="Mueller Jan auswählen"]')
            L.pruefe(marke("Jan Müller").count() == 1 and marke("Mueller Jan").count() == 1, "beide Konten tragen die Marke „Name mehrdeutig“")
            L.pruefe("⚠ Name mehrdeutig – bitte eine Person zuordnen" in " ".join(marke("Jan Müller").all_inner_texts()), "Text der Marke", marke("Jan Müller").all_inner_texts())
            L.pruefe(marke("Ada Admin").count() == 0, "eindeutiges Konto ohne Marke")
            speichere(pg, "person", "pjan", {"name": "Jan Müller", "aliase": [], "aktiv": True, "konto": ids["jan"]})
            pg.goto(U.host + "/#/"); pg.wait_for_selector("#haupt"); pg.goto(U.host + "/#/einstellungen/techniker"); pg.wait_for_selector('[aria-label="Mueller Jan auswählen"]'); pg.wait_for_timeout(500)
            L.pruefe(marke("Mueller Jan").count() == 1, "Konto ohne Person behält die Marke, solange eine Person des anderen Kontos so heißt")
            zeilen = pg.locator("table.k-techniker tbody tr", has=pg.locator('[aria-label="Jan Müller auswählen"]'))
            L.pruefe(zeilen.locator(".pe-mehrdeutig").count() == 0, "Konto mit zugeordneter Person ohne Marke", zeilen.all_inner_texts())
            M = pg.evaluate("async () => { const PE = await import('./js/personen.js'), F = await import('./js/fach.js'); return Array.isArray(F.technikerKonten()) || F.technikerKonten() === null; }")
            L.pruefe(M, "fach.js: technikerKonten() liefert Liste oder null")
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
