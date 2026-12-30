"""Browsertest – Termine über mehrere Tage (30.12.2026): Arbeitszeit je Tag, Uhrzeit von–bis, Folgetermine, mehrere Arten, freiwillige Felder.
Aufruf: python tests/browser_termine_mehrtaegig.py   (BILD=<Ordner> für Bildschirmfotos)"""
import sys, os, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Termine über mehrere Tage")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
TE = lambda rid, **f: E(rid, "termin", {"anlage": "a1", "art": "Montage", "techniker": "Ada Admin", "jahr": 2027, "quartal": "", "erledigt": False, **f})
HEUTE = datetime.date.today(); T0 = lambda n: (HEUTE + datetime.timedelta(days=n)).isoformat(); tg = lambda n: "tg_" + T0(n).replace("-", "")
U = aufbauen(weitere=(
    E("auM", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "M-1", "titel": "Auftrag", "datum": "2027-01-04", "status": "Beauftragt", "techniker": "Ada Admin", "positionen": []}),
    TE("nord", datum="2027-01-18", zeit="08:00", bis="10:00", art="Begehung"), TE("alt", datum="2027-02-05", bisDatum="2027-02-08", zeit="07:00"),
))
D = "dialog[open] "; abschnitt = abschnitt_fuer(L)
weg = lambda pg: (warte(pg, "!document.querySelector('dialog[open]')"), pg.wait_for_timeout(200))
tag = lambda pg, d: pg.locator(D + '.tz-tage>li[data-tag="%s"]' % d)
neu = lambda pg, art: [x for x in liste(pg, "termin") if x.get("art") == art]
arbeiten = lambda x: [(v["art"], v["quartal"]) for v in sorted((v for k, v in x.items() if k.startswith("vk_") and v), key=lambda v: v["pos"])]
zeiten = lambda pg, d: [tag(pg, d).locator(k).input_value() for k in (".tz-von", ".tz-bis")]
marke = lambda pg, k: pg.locator(D + ('[data-zuwname]' if k == "techniker" else '[data-k="%s"]:visible' % k)).first.evaluate("e => e.closest('label,.feld').querySelector('span').textContent.replace(/\\s+/g, ' ').trim()")


def bild(pg, name):
    if os.environ.get("BILD"): pg.locator("dialog[open]").last.screenshot(path=os.path.join(os.environ["BILD"], name + ".png"))


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        pg.goto(U.host + "/#/kalender"); pg.wait_for_selector("table.kalender")
        planen = lambda: auf(pg, ["terminfenster.js:terminDialog", [None, {"anlage": "a1"}]])

        with abschnitt(pg, "Pflicht und optional"):
            planen()
            L.pruefe([marke(pg, k) for k in ("art", "datum", "bisDatum", "zeit", "bis", "techniker", "notiz")] == ["Art *", "Erster Tag leer: nur Quartal", "Letzter Tag optional", "Uhrzeit von optional", "Uhrzeit bis optional", "Techniker", "Notiz optional, im Auftrag nicht sichtbar"], "Wartung: Pflicht, sollte (Techniker) und optional", [marke(pg, k) for k in ("art", "datum", "bisDatum", "zeit", "bis", "techniker", "notiz")])
            fuell(pg, art="Montage"); L.pruefe(marke(pg, "datum") == "Erster Tag *", "andere Art: erster Tag ist Pflicht", marke(pg, "datum"))
            L.pruefe("Erster Tag" in fehler(pg), "ohne ersten Tag: Meldung"); fuell(pg, art="Wartung"); L.pruefe(marke(pg, "datum") == "Erster Tag leer: nur Quartal", "zurück auf Wartung: kein Pflichtfeld mehr", marke(pg, "datum")); zu(pg)
            for ziel in (["terminfenster.js:terminDialog", [None, {"auftrag": "auM"}]], ["terminfenster.js:terminDialog", []]):
                auf(pg, ziel); ohne = pg.evaluate("[...document.querySelectorAll('dialog[open] label.feld')].filter(l => l.offsetParent && !/\\*|optional|leer:|^(Anlage|Techniker|Auftrag)/.test(l.querySelector('span')?.textContent)).map(l => l.textContent.slice(0, 40))")
                L.pruefe(not ohne, ziel[0] + ": ohne Zusatz nur, was eingetragen werden sollte", ohne); zu(pg)

        with abschnitt(pg, "Arbeitszeit je Tag"):
            planen(); fuell(pg, art="Montage", datum="2027-01-14", bisDatum="2027-01-19")
            L.pruefe(pg.locator(D + ".tz-tage>li").count() == 6 and zeiten(pg, "2027-01-14") == ["08:00", "17:00"] and zeiten(pg, "2027-01-15") == ["08:00", "14:00"], "Arbeitszeit steht an jedem Tag", pg.locator(D + ".tz-plan").inner_text())
            L.pruefe("Wochenende" in tag(pg, "2027-01-16").inner_text() and not tag(pg, "2027-01-16").locator(".tz-an").is_checked(), "Wochenende abgewählt")
            L.pruefe(pg.inner_text(D + ".tz-summe") == "4 Tage, 33 Stunden", "Summe", pg.inner_text(D + ".tz-summe"))
            L.pruefe("08:00–10:00 Begehung" in tag(pg, "2027-01-18").inner_text() and not tag(pg, "2027-01-19").locator(".tz-hin").inner_text(), "Überschneidung: Hinweis am Tag", tag(pg, "2027-01-18").inner_text())
            tag(pg, "2027-01-14").locator(".tz-von").fill("10:00"); tag(pg, "2027-01-18").locator(".tz-von").fill("10:00")
            L.pruefe(pg.inner_text(D + ".tz-summe") == "4 Tage, 29 Stunden" and not tag(pg, "2027-01-18").locator(".tz-hin").inner_text(), "Uhrzeit eines Tages geändert: Summe und Hinweis ziehen mit", pg.inner_text(D + ".tz-summe"))
            tag(pg, "2027-01-18").locator(".tz-zurueck").click(); L.pruefe(zeiten(pg, "2027-01-18") == ["08:00", "17:00"], "zurück auf die Arbeitszeit")
            tag(pg, "2027-01-16").locator(".tz-an").check(); L.pruefe(zeiten(pg, "2027-01-16") == ["08:00", "17:00"], "Samstag dazugewählt", zeiten(pg, "2027-01-16"))
            tag(pg, "2027-01-19").locator(".tz-an").uncheck(); bild(pg, "mehrere-tage")
            tag(pg, "2027-01-15").locator(".tz-bis").fill("07:00"); L.pruefe("Fr 15.01." in fehler(pg), "falsche Uhrzeit: Meldung nennt den Tag", pg.locator(D + ".fehler").inner_text())
            tag(pg, "2027-01-15").locator(".tz-bis").fill("14:00"); ok(pg); weg(pg)
            t = neu(pg, "Montage"); t = [x for x in t if x["id"] != "alt"][0]
            L.pruefe((t["datum"], t["bisDatum"], t["tage"], t["zeit"]) == ("2027-01-14", "2027-01-18", "arbeit", ""), "gespeichert; letzter Tag rückt auf den letzten gewählten", t)
            L.pruefe(t.get("tg_20270114") == {"von": "10:00", "bis": "17:00"} and t.get("tg_20270116") == {"von": "08:00", "bis": "17:00"} and not t.get("tg_20270115"), "nur Abweichungen gespeichert", t)
            auf(pg, ["A.kaTermin", {"id": t["id"]}]); L.pruefe(zeiten(pg, "2027-01-14") == ["10:00", "17:00"] and tag(pg, "2027-01-16").locator(".tz-an").is_checked(), "Bearbeiten zeigt die Abweichungen")
            fuell(pg, bisDatum="2027-01-15"); ok(pg); weg(pg); x = hol(pg, t["id"]); L.pruefe(x["bisDatum"] == "2027-01-15" and not x.get("tg_20270116") and x.get("tg_20270114"), "Zeitraum verkürzt: Abweichungen außerhalb entfernt", x)

        with abschnitt(pg, "Alle Tage, Uhrzeit für alle, viele Tage"):
            planen(); fuell(pg, art="Lieferung", datum="2027-01-14", bisDatum="2027-01-19", zeit="09:00", bis="12:00"); pg.click(D + '[data-tz="alle"]')
            L.pruefe(pg.inner_text(D + ".tz-summe") == "6 Tage, 18 Stunden" and pg.get_attribute(D + '[data-tz="alle"]', "aria-pressed") == "true", "alle Tage mit der Uhrzeit des Termins", pg.inner_text(D + ".tz-summe"))
            fuell(pg, bisDatum="2027-01-31"); L.pruefe(not tag(pg, "2027-01-14").is_visible(), "mehr als 10 Tage: Liste eingeklappt")
            fuell(pg, datum="2027-01-16", bisDatum="2027-01-17"); pg.click(D + '[data-tz="arbeit"]'); L.pruefe("mindestens einen Tag" in fehler(pg), "nur arbeitsfreie Tage: Meldung", pg.locator(D + ".fehler").inner_text()); zu(pg)
            auf(pg, ["A.kaTermin", {"id": "alt"}]); L.pruefe(tag(pg, "2027-02-06").locator(".tz-an").is_checked() and zeiten(pg, "2027-02-06")[0] == "07:00", "früher angelegter Zeitraum: jeder Tag bleibt gewählt"); zu(pg)

        with abschnitt(pg, "Ein Tag"):
            planen(); fuell(pg, art="Montage", datum="2027-01-22"); pg.click(D + ".tz-az"); L.pruefe([pg.input_value(D + k) for k in ("#te-zeit", "#te-bis")] == ["08:00", "14:00"], "Arbeitszeit des Tages übernehmen")
            fuell(pg, datum="2027-01-23"); L.pruefe("arbeitsfrei: Wochenende" in pg.inner_text(D + ".tz-plan"), "arbeitsfreier Tag: Hinweis", pg.inner_text(D + ".tz-plan"))
            fuell(pg, bis="07:00"); L.pruefe("nach dem Beginn" in fehler(pg), "Ende vor Beginn: Meldung"); zu(pg)

        with abschnitt(pg, "Mehrere Arten und Folgetermine"):
            planen(); fuell(pg, art="Inbetriebnahme", datum="2027-02-15", zeit="08:00", bis="12:00"); L.pruefe(not pg.is_visible(D + "#te-0-quartal"), "Inbetriebnahme: ohne Quartal")
            pg.click(D + "#te-mehr"); pg.select_option(D + "#te-1-art", "Wartung"); L.pruefe(pg.input_value(D + "#te-1-quartal") == "2027-1", "Wartung dazu: Quartal aus dem Datum")
            pg.click(D + ".tz-folgeplus"); L.pruefe("Folgetermin 1" in fehler(pg), "Folgetermin ohne Tag: Meldung", pg.locator(D + ".fehler").inner_text())
            pg.fill(D + ".tz-f-datum", "2027-02-01"); L.pruefe("liegt vor dem Termin" in fehler(pg), "Folgetermin vor dem Termin: Meldung"); pg.fill(D + ".tz-f-datum", "2027-03-02")
            pg.click(D + ".tz-folgeplus"); n = pg.locator(D + ".tz-folge>li").nth(1); n.locator(".tz-f-datum").fill("2027-03-11"); n.locator(".tz-f-bisdatum").fill("2027-03-15"); n.locator(".tz-f-von").fill(""); n.locator(".tz-f-bis").fill(""); bild(pg, "folgetermine"); ok(pg); weg(pg)
            T = sorted([x for x in neu(pg, "Inbetriebnahme") if x.get("folge")], key=lambda x: x["datum"])
            L.pruefe([x["datum"] for x in T] == ["2027-02-15", "2027-03-02", "2027-03-11"] and len({x["folge"] for x in T}) == 1, "drei Termine gehören zusammen", T)
            L.pruefe(all(arbeiten(x) == [("Inbetriebnahme", ""), ("Wartung", 1)] and x["anlage"] == "a1" for x in T) and T[1]["bis"] == "12:00" and T[2]["tage"] == "arbeit", "Arbeiten, Quartal und Anlage übernommen", T)
            auf(pg, ["A.kaTermin", {"id": T[1]["id"]}]); L.pruefe(pg.locator(D + ".tz-gruppe li").count() == 3 and "dieser Termin" in pg.locator(D + ".tz-gruppe li").nth(1).inner_text(), "Bearbeiten nennt die übrigen Termine"); zu(pg)

        with abschnitt(pg, "Abwesenheit und Serie"):
            auf(pg, ["terminfenster.js:terminDialog", []]); fuell(pg, titel="Urlaub", art="Urlaub / Abwesenheit", datum="2027-07-05", bisDatum="2027-07-16")
            L.pruefe("Durchgehend" in pg.inner_text(D + ".tz-plan") and not pg.is_visible(D + ".tz-folgen"), "Urlaub: durchgehend, ohne Tagesliste und Folgetermine"); ok(pg); weg(pg); t = neu(pg, "Urlaub / Abwesenheit")[0]; L.pruefe(t["tage"] == "" and t["bisDatum"] == "2027-07-16", "Urlaub gespeichert", t)
            auf(pg, ["terminfenster.js:terminDialog", [None, {"auftrag": "auM"}]]); pg.select_option(D + "#te-wdh", "woechentlich"); L.pruefe(not pg.is_visible(D + "#te-bisDatum") and not pg.is_visible(D + ".tz-folgen"), "Wiederholung: eintägig, ohne Folgetermine"); zu(pg)
            auf(pg, ["terminfenster.js:terminDialog", [None, {"anlage": "a1"}]]); fuell(pg, art="Besprechung", datum="2027-08-02", bisDatum="2027-08-04"); pg.click(D + "#te-mehr"); L.pruefe(pg.is_disabled(D + "#te-wdh") and "nur eine Arbeit" in pg.inner_text(D + "#te-wdh-hin"), "zwei Arbeiten: keine Wiederholung, mit Grund"); pg.locator(D + ".tf-weg").last.click()
            pg.click(D + ".tz-folgeplus"); pg.fill(D + ".tz-f-datum", "2027-08-20"); pg.select_option(D + "#te-wdh", "woechentlich"); pg.fill(D + "#te-anzahl", "2"); m = fehler(pg)
            L.pruefe(all(x in m for x in ("Wiederholung", "letzte Tag (04.08.2027)", "1 Folgetermin")) and not neu(pg, "Besprechung"), "Wiederholung: Rückfrage nennt, was entfällt; noch nichts gespeichert", m)
            if m:
                pg.select_option(D + "#te-wdh", ""); L.pruefe(pg.input_value(D + "#te-bisDatum") == "2027-08-04" and pg.input_value(D + ".tz-f-datum") == "2027-08-20", "Wiederholung zurückgenommen: alles steht noch da")
                pg.select_option(D + "#te-wdh", "woechentlich"); ok(pg); weg(pg); L.pruefe(len(neu(pg, "Besprechung")) == 2, "nach Bestätigung angelegt", neu(pg, "Besprechung"))
            auf(pg, ["terminfenster.js:terminDialog", []]); fuell(pg, titel="Frei", art="Sonstiges", datum="2027-09-01"); pg.click(D + ".tz-folgeplus"); pg.fill(D + ".tz-f-datum", "2027-09-20"); fuell(pg, art="Urlaub / Abwesenheit"); m = fehler(pg)
            L.pruefe("1 Folgetermin" in m, "Abwesenheit: Rückfrage vor dem Verwerfen von Folgeterminen", m); zu(pg)
        with abschnitt(pg, "Kalender und Listen"):
            speichere(pg, "termin", "lauf", {"anlage": "a1", "auftrag": "auM", "art": "Montage", "weitereArten": ["Unterweisung"], "techniker": "Ada Admin", "datum": T0(-2), "bisDatum": T0(4), "tage": "alle", "zeit": "07:00", "bis": "15:00", tg(0): {"von": "09:30", "bis": "11:00"}, tg(1): {"frei": True}, "folge": "lauf", "jahr": HEUTE.year, "quartal": "", "erledigt": False})
            speichere(pg, "termin", "folgt", {"anlage": "a1", "auftrag": "auM", "art": "Montage", "techniker": "Ada Admin", "datum": T0(20), "folge": "lauf", "jahr": HEUTE.year, "quartal": "", "erledigt": False})
            gehe = lambda h, s: (pg.goto(U.host + "/#" + h), pg.wait_for_selector(s), pg.wait_for_timeout(300))
            gehe("/kalender", "table.kalender"); pg.evaluate("async m => { const { A } = await import('./js/kern.js'); A.kaMonat({ dataset: { s: '0' } }); }")
            zelle = lambda n: pg.locator("table.kalender td", has=pg.locator('[data-d="%s"]' % T0(n))).inner_text()
            L.pruefe("09:30–11:00" in zelle(0) and "Montage" in zelle(0) and "Unterweisung" in zelle(0) and "Termin 1 von 2" in zelle(0), "Kalender: Uhrzeit des Tages, alle Arten, Folgemarke", zelle(0))
            if T0(1)[:7] == T0(0)[:7]: L.pruefe("Montage" not in zelle(1), "Kalender: abgewählter Tag bleibt leer", zelle(1))
            gehe("/mein", '[data-termin="lauf"]'); m = pg.inner_text("#haupt")
            L.pruefe("nicht erledigt" not in pg.inner_text('[data-termin="lauf"]') and "09:30" in pg.inner_text('[data-teil="heute"]'), "Mein Bereich: läuft heute mit heutiger Uhrzeit", m)
            gehe("/anlage/a1", "#haupt"); m = pg.inner_text("#haupt"); L.pruefe("heute 09:30–11:00" in m, "Anlage: nächster Termin ist heute", m[:900])
            gehe("/auftrag/auM", "#haupt"); m = pg.inner_text("#haupt"); L.pruefe("Geplant\theute 09:30–11:00" in m.replace("\n", "\t") or ("heute 09:30–11:00" in m and T0(20)[8:] + "." + T0(20)[5:7] not in m), "Auftrag: überall derselbe nächste Termin", m[:900])
            gehe("/auftrag/auM/termine", "#au-termine"); L.pruefe(pg.locator('#te-g0 tr[data-termin]').count() == 2, "Auftrag: laufender Termin zählt als kommend", pg.inner_text("#au-termine"))
            for h in ("/termine", "/anlage/a1/termine"): gehe(h, "table.k-termin"); m = pg.inner_text("table.k-termin"); L.pruefe("Termin 1 von 2" in m and "07:00–15:00" in m and "Montage" in m and "Unterweisung" in m, h + ": von–bis, Arten, Folgemarke", m)
            pg.evaluate("import('./js/speicher.js').then(S => S.loesche('folgt'))"); gehe("/anlage/a1/termine", "table.k-termin"); pg.reload(); pg.wait_for_selector("table.k-termin"); L.pruefe("Termin 1 von" not in pg.inner_text('table.k-termin tr:has-text("Unterweisung")'), "letzter Folgetermin gelöscht: keine Marke", pg.inner_text("table.k-termin"))
        with abschnitt(pg, "Folgetermin einer Wartung, Anforderung im Einsatz"):
            for i, d in (("q1", "2027-03-25"), ("q2", "2027-04-08")): speichere(pg, "termin", i, {"anlage": "a1", "auftrag": "auM", "art": "Wartung", "datum": d, "jahr": 2027, "quartal": 1, "folge": "q1", "techniker": "Ada Admin", "erledigt": False})
            auf(pg, ["A.teBearb", {"id": "q2"}]); fuell(pg, notiz="x"); ok(pg); weg(pg); x = hol(pg, "q2"); L.pruefe(x["quartal"] == 1 and x["notiz"] == "x", "Folgetermin behält das Quartal der Wartung", x)
            speichere(pg, "termin", "tf", {"anlage": "a1", "vorgang": "eA", "art": "Wartung", "weitereArten": ["Montage"], "datum": "2027-01-21", "bisDatum": "2027-01-26", "tage": "arbeit", "zeit": "08:00", "bis": "12:00", "jahr": 2027, "quartal": 1, "techniker": "Ada Admin", "erledigt": False})
            speichere(pg, "einsatz", "eA", {"anlage": "a1", "art": "instandsetzung", "status": "offen", "techniker": "Ada Admin", "datum": "2027-01-10", "anforderungen": [{"t": "Aufzug", "art": "Anforderung", "status": "offen", "termin": "2027-01-14", "zeit": "08:00", "terminId": "tf"}]})
            pg.goto(U.host + "/#/einsatz/eA"); pg.wait_for_timeout(500); auf(pg, ["A.esAfBearb", {"i": "0"}]); L.pruefe(pg.input_value(D + '[data-k="termin"]') == "2027-01-21", "Anforderung zeigt den verlegten Termin"); ok(pg); weg(pg); x = hol(pg, "tf")
            L.pruefe((x["datum"], x["bisDatum"], x["bis"], x["art"], x["weitereArten"]) == ("2027-01-21", "2027-01-26", "12:00", "Wartung", ["Montage"]), "Anforderung speichern lässt Zeitraum und Arten stehen", x)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
