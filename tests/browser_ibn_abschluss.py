"""Browsertest Lastenheft 16.12.2026 (2.6 E1, 2.7): Abschluss der IBN ohne gesondertes Protokoll – Frage „jetzt anfertigen?“ /
„fertigstellen und unterschreiben?“, „Später“ schließt ohne p.protokoll ab; mit fertigem Protokoll keine Frage, die Abschlussseite
verlinkt das Dokument; Karte „Abnahme & Aufschaltung – n von m erledigt“ oben auf der Übersicht; zwei offline angelegte Protokolle → R+1.
Aufruf: python tests/browser_ibn_abschluss.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import warte, Lauf, aufbauen, browser, hol, liste, speichere, ok, ibn_starten, ibn_zu, sync_playwright

L = Lauf("IBN-Abschluss")
U = aufbauen()


def abschliessen_bis_frage(pg):
    ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
    pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]")


try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        # 1) ohne Protokoll: Frage, „Später“ schließt ab
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg)
        # Teil F (19.12.2026, gewollte Änderung): die Checkliste gibt es nur noch im Reiter „Checkliste“; auf „Angaben“ steht eine Zeile mit Verweis, nichts ist vorbelegt
        ibn_zu(pg, "ueberblick"); pg.wait_for_selector("#ib-cklink")
        L.pruefe(pg.locator("#ph-ckkarte").count() == 0 and " von " in pg.inner_text("#ib-cklink"), "Angaben: Zeile „Abnahme & Aufschaltung – n von m erledigt“ statt der Karte", pg.inner_text("#ib-cklink"))
        pg.click("#ib-cklink a"); pg.wait_for_selector("#ph-checkliste #ck-zahl")
        z0 = pg.inner_text("#ck-zahl"); n0 = int(z0.split()[0]); m0 = int(z0.split()[2])
        L.pruefe(n0 == 0 and m0 > 0, "Checkliste beginnt ohne Vorbelegung", z0)
        frei = pg.locator('#ph-checkliste input[data-c="ckAn"]:not(:checked)').first
        pid_punkt = frei.get_attribute("data-id"); frei.click()   # die Karte wird danach neu gezeichnet
        warte(pg, "document.querySelector('#ck-zahl')?.textContent.startsWith('%d von %d')" % (n0 + 1, m0))
        L.pruefe(hol(pg, pid).get("ck_" + pid_punkt, {}).get("an") is True, "Punkt im Reiter „Checkliste“ abgehakt (Daten wie bisher)")
        abschliessen_bis_frage(pg)
        L.pruefe("jetzt anfertigen" in pg.inner_text("dialog[open] #ib-protfrage"), "Abschluss fragt „Inbetriebnahmeprotokoll jetzt anfertigen?“")
        ok(pg)   # „Später – jetzt abschließen“
        warte(pg, "document.querySelector('#ib-protokoll')")
        q = hol(pg, pid)
        L.pruefe(q.get("status") == "abgeschlossen" and not q.get("protokoll"), "„Später“: abgeschlossen, kein p.protokoll", (q.get("status"), bool(q.get("protokoll"))))
        L.pruefe("Noch kein Inbetriebnahmeprotokoll" in pg.inner_text("#ib-protokoll") and pg.locator("iframe.protokoll").count() == 0, "Abschlussseite: Hinweis statt altem Protokoll")
        pg.click('[data-a="ibProtokollNeu"]'); warte(pg, "location.hash.startsWith('#/dokument/')")
        d = [x for x in liste(pg, "dokument") if x.get("pruefung") == pid and x["art"] == "ibnprotokoll"]
        L.pruefe(len(d) == 1 and not "Abnahme und Aufschaltung" in str(d[0].get("bloecke")), "„anfertigen“ legt das Protokoll an, ohne Abschnitt Abnahme und Aufschaltung")
        # 2) mit fertigem Protokoll: keine Frage, Abschlussseite verlinkt das Dokument
        pg.goto(U.host + "/#/anlage/a1"); pid2 = ibn_starten(pg)
        did = pg.evaluate("async pid => (await import('./js/ibn.js')).ibnProtokollAnlegen(pid)", pid2)
        pg.evaluate("async id => (await import('./js/dokumenteditor.js')).dokFertigstellen(id, { ohnePdf: true })", did)
        abschliessen_bis_frage(pg)
        L.pruefe(pg.locator("dialog[open] #ib-protfrage").count() == 0, "mit fertigem Protokoll keine Protokollfrage")
        ok(pg); warte(pg, "document.querySelector('#ib-protokoll a')")
        L.pruefe("fertig" in pg.inner_text("#ib-protokoll"), "Abschlussseite verlinkt das fertige Protokoll", pg.inner_text("#ib-protokoll"))
        pg.click('#ib-protokoll [data-a="ibProtokollAuf"]'); warte(pg, "location.hash.includes(%r)" % did); L.gut("Link öffnet das Dokument")
        # 2b) Lastenheft 16.12.2026 (5.0): nach einem zweiten Abschluss (R02) entsteht ein neuer Stand des Protokolls mit fester Kennung <pid>-r2
        r = pg.evaluate("async pid => { const R = await import('./js/revision.js'), S = await import('./js/speicher.js'); const p = { ...S.hol(pid), rev_nr: 2 }; return [await R.dokumentNachZusammenfuehrung(p), await R.dokumentNachZusammenfuehrung(p)]; }", pid2)
        dn = hol(pg, pid2 + "-r2"); da = hol(pg, did)
        L.pruefe(r == [pid2 + "-r2"] * 2 and dn.get("vorgaenger") == did and dn.get("rev") == (da.get("rev") or 0) + 1 and not dn.get("siegel") and da.get("siegel"),
                 "IBN: neuer Stand <pid>-r2 einmal angelegt, alter Stand bleibt versiegelt", (r, dn.get("rev"), dn.get("vorgaenger")))
        # 3) zwei unabhängig angelegte Fassungen (zwei Geräte offline) → die spätere wird R+1
        pg.goto(U.host + "/#/anlage/a1"); pid3 = ibn_starten(pg)
        e1 = speichere(pg, "dokument", None, {"anlage": "a1", "pruefung": pid3, "art": "ibnprotokoll", "titel": "Inbetriebnahmeprotokoll", "zeit": "2026-12-17T08:00:00Z", "bloecke": []})
        e2 = speichere(pg, "dokument", None, {"anlage": "a1", "pruefung": pid3, "art": "ibnprotokoll", "titel": "Inbetriebnahmeprotokoll", "zeit": "2026-12-17T09:00:00Z", "bloecke": []})
        neu = pg.evaluate("async pid => (await import('./js/ibn.js')).ibnProtokollVon(pid).id", pid3)
        d2 = hol(pg, e2)
        L.pruefe(neu == e2 and d2.get("vorgaenger") == e1 and d2.get("reihe") == e1 and (d2.get("rev") or 0) >= 2, "zweite Fassung wird neuer Stand derselben Reihe", (neu, d2.get("rev"), d2.get("vorgaenger")))
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
