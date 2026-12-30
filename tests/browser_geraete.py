"""Browsertest – Geräte mit Typ (Liste vom 14.12.2026, Paket D): in der IBN und in der Anlagentechnik.
Aufruf: python tests/browser_geraete.py [anlegen|weitergabe|technik|review|steuervorschlag|ringliste|modulnetz|typwahl|zentrale]   """
import sys, os, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import steuer_uebernehmen, Lauf, aufbauen, browser, hol, ok, warte, ibn_starten, expect, speichere, PW, ibn_zu, technik_frei
from ibn_helfer import reiter as reiter_klicken   # Reiter auch dann, wenn er in „Mehr ▾“ liegt (schmal, breitere Schrift auf GitHub Actions)

L = Lauf("Geräte")
TEIL = sys.argv[1] if len(sys.argv) > 1 else "alle"
teil = lambda t: TEIL in ("alle", t)
# vorhandener Eintrag aus der Zeit vor Paket D (ohne kat) → gilt als „sonstige“
# Teil weitergabe: eigene Anlage a2 (BMA, ausdrücklich ohne ÜE, eine Steuergruppe „Lüftung“ vorhanden)
A2 = {"objekt": "o1", "typ": "BMA", "name": "BMZ Lager", "anr": "4712", "hersteller": "Hekatron", "modell": "Integral", "ue": False,
      "gruppen": [{"id": "g1", "mg": 1, "typ": "auto", "art": "ORM", "text": "Lager", "ring": "1", "melder": [{"nr": 1}, {"nr": 2}]}],
      "steuer": [{"id": "st1", "gruppe": "Lüftung", "art": "Lüftung"}]}
U = aufbauen(anlage={"geraeteliste": [{"id": "galt", "anz": "1", "bez": "Altgerät <b>fett</b>", "hersteller": "Esser", "typ": "X-1"}]},
             weitere=[{"id": "a2", "art": "anlage", "basis": 0, "felder": A2}, {"id": "a3", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Werkstatt", "anr": "4713"}},
                     {"id": "a4", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Halle", "anr": "4714", "geraeteliste": [
                         {"id": "gnt", "kat": "netzteil", "bez": "NT alt", "hersteller": "Hertek", "typ": "BNW562", "anz": "1"},
                         {"id": "gfbf", "kat": "fwp", "unterart": "FBF", "bez": "Bedienfeld <b>Ost</b>", "hersteller": "Esser", "typ": "FBF 4000", "anz": "1"}]}},
                     # Teil steuervorschlag (Liste 14.12., Task E4): Notifier-Anlage mit einer Steuergruppe im Bestand (Id sg1 – wie die Ids im Vorschlag)
                     {"id": "a5", "art": "anlage", "basis": 0, "felder": {**A2, "name": "BMZ Inspire", "anr": "4715", "hersteller": "Notifier", "modell": "Inspire", "steuer": [{"id": "sg1", "gruppe": "Alt", "art": "Lüftung"}]}}])
sichtbar = lambda pg, sel: pg.evaluate("s => { const e = document.querySelector(s); const l = e && e.closest('label'); return !!e && !!l && !l.hidden && l.offsetParent !== null; }", sel)
optionen = lambda pg, sel: pg.evaluate("s => [...document.querySelectorAll(s + ' option')].map(o => [o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '', o.value, o.textContent])", sel)
# Lastenheft 16.12.2026 (1.9): die Testanlagen haben keine Zentrale – der Start der IBN legt sie im Entwurf an (ibn_helfer.zentrale_waehlen).
# Sie zählt hier nicht mit; geprüft wird sie in browser_bedienung_1612.
eintraege = lambda pg, pid, liste: [v for k, v in hol(pg, pid).items() if k.startswith("el_%s_" % liste) and v and not v.get("weg") and not (liste == "geraeteliste" and v.get("kat") == "zentrale")]


def warte_tn(pg, pid, anzahl):
    """Warten, bis die Prüfung anzahl gefüllte Ringlisten (tn_*) hat. Der Melder-Import schreibt sie erst nach dem Schließen des Dialogs
    (importe.js: import('./bsbeditor.js').then(…) – lokal 20–60 ms nach dem sgv, auf GitHub Actions länger). Kein Fehler bei Zeitablauf: das meldet die Prüfung danach."""
    import time
    from browser import TEST_ZEIT
    ende = time.time() + TEST_ZEIT / 1000
    while time.time() < ende and len([k for k, v in hol(pg, pid).items() if k.startswith("tn_") and v]) < anzahl:
        time.sleep(0.1)
try:
    with sync_playwright() as p:
        b, pg = browser(U, p)
        technik_frei(pg, "a1", "a2", "a3", "a4")   # Lastenheft 16.12.2026 (1.0): Dialoge der Anlagentechnik ohne Vorgang prüfen (Administrator)
        if teil("anlegen"):
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg)
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
            R = pg.locator("#ia-reiter a").all_text_contents()   # auch Reiter, die bei breiterer Schrift in „Mehr“ stehen
            L.pruefe("Geräte" in R and "Zusätzliche Komponenten" not in R, "Unterreiter „Geräte“ statt „Zusätzliche Komponenten“", R)
            reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]'); pg.wait_for_selector('[data-a="iaListeNeu"][data-l="geraeteliste"]')
            # FSD von Hekatron
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(not sichtbar(pg, "dialog[open] #f-unterart") and not sichtbar(pg, "dialog[open] #f-alsSteuer"), "ohne Kategorie fwp/modul: keine Unterart, kein Häkchen „als Steuergruppe“")
            pg.select_option("dialog[open] #f-kat", "fwp")
            L.pruefe(sichtbar(pg, "dialog[open] #f-unterart") and not sichtbar(pg, "dialog[open] #f-alsSteuer"), "Kategorie Feuerwehrperipherie: Unterart erscheint")
            ua = [o[1] for o in optionen(pg, "dialog[open] #f-unterart")]
            L.pruefe(all(x in ua for x in ("FAT", "FBF", "FIBS", "FSD", "SDA", "FSD-Heizung", "FSE", "ÜE", "Laufkartendepot", "FGB")), "Unterarten der Feuerwehrperipherie", ua)
            pg.select_option("dialog[open] #f-unterart", "FSD")
            L.pruefe("Hekatron" in [o[1] for o in optionen(pg, "dialog[open] #f-hersteller")] and "KRUSE" in [o[1] for o in optionen(pg, "dialog[open] #f-hersteller")], "Herstellerliste mit Marken und unabhängigen Herstellern")
            pg.select_option("dialog[open] #f-hersteller", "Hekatron")
            o = optionen(pg, "dialog[open] #f-typ")
            eigen = [x for x in o if x[0] == "Hekatron"]; fremd = [x for x in o if x[0] == "andere Hersteller"]
            L.pruefe(eigen and all("FSD basic" in x[2] for x in eigen), "Typauswahl: FSD-Typen von Hekatron", o)
            L.pruefe(any("KRUSE" in x[2] for x in fremd) and not any("Esser" in x[2] for x in fremd), "unter „andere Hersteller“ KRUSE (nicht Esser)", fremd)
            L.pruefe(any(x[1].startswith("\u0001") for x in o), "„anderer Wert …“ wählbar")
            L.pruefe(o.index(eigen[0]) < o.index(fremd[0]), "Marke vor den anderen Herstellern")
            pg.select_option("dialog[open] #f-typ", "FSD basic PZ")
            L.pruefe(pg.input_value("dialog[open] #f-vds") == "G 103133", "VdS-Nr. aus dem Typ vorbelegt", pg.input_value("dialog[open] #f-vds"))
            L.pruefe(pg.input_value("dialog[open] #f-bez") == "Schlüsseldepot Kruse (Profilzylinder)", "Bezeichnung aus dem Typ vorbelegt", pg.input_value("dialog[open] #f-bez"))
            pg.fill("dialog[open] #f-anz", "1"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            g = eintraege(pg, pid, "geraeteliste")
            L.pruefe(len(g) == 1 and g[0]["kat"] == "fwp" and g[0]["unterart"] == "FSD" and g[0]["hersteller"] == "Hekatron" and g[0]["typ"] == "FSD basic PZ" and g[0]["vds"] == "G 103133" and not g[0].get("alsSteuer"), "FSD im Entwurf gespeichert (el_geraeteliste_<id>)", g)
            # Typ eines anderen Herstellers: dessen Name kommt in das Feld Hersteller (das Gerät stammt von ihm)
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.select_option("dialog[open] #f-kat", "fwp"); pg.select_option("dialog[open] #f-unterart", "FSD"); pg.select_option("dialog[open] #f-hersteller", "Hertek")
            ix = [i for i, x in enumerate(optionen(pg, "dialog[open] #f-typ")) if x[0] == "andere Hersteller" and x[2].startswith("KRUSE FSD basic –")][0]
            pg.select_option("dialog[open] #f-typ", index=ix)
            L.pruefe(pg.input_value("dialog[open] #f-hersteller") == "KRUSE" and pg.input_value("dialog[open] #f-vds") == "G 103133", "Typ unter „andere Hersteller“ gewählt: Hersteller KRUSE, VdS vorbelegt", pg.input_value("dialog[open] #f-hersteller"))
            pg.click("dialog[open] [data-zu]")
            # vorbelegte Bezeichnung wird nicht überschrieben
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.select_option("dialog[open] #f-kat", "modul")
            L.pruefe(sichtbar(pg, "dialog[open] #f-alsSteuer") and not sichtbar(pg, "dialog[open] #f-unterart"), "Kategorie Modul: Häkchen „als Steuergruppe anlegen“, keine Unterart")
            pg.select_option("dialog[open] #f-hersteller", "Esser")
            mo = [x for x in optionen(pg, "dialog[open] #f-typ") if x[1] and not x[1].startswith("\u0001")]
            L.pruefe(mo and not any(x[0] == "andere Hersteller" for x in mo), "Module: nur Typen der Marke (keine anderen Hersteller)", mo[:3])
            pg.fill("dialog[open] #f-bez", "Koppler Lüftung"); pg.select_option("dialog[open] #f-typ", mo[0][1])
            L.pruefe(pg.input_value("dialog[open] #f-bez") == "Koppler Lüftung", "eigene Bezeichnung bleibt bei Typwahl stehen")
            pg.check("dialog[open] #f-alsSteuer"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            m = [x for x in eintraege(pg, pid, "geraeteliste") if x.get("kat") == "modul"]
            L.pruefe(len(m) == 1 and m[0]["alsSteuer"] is True and m[0]["typ"] == mo[0][1] and not m[0].get("unterart"), "Modul mit alsSteuer gespeichert", m)
            # Bearbeiten: Werte und Sichtbarkeit wie gespeichert
            pg.click('.sl[data-liste="geraeteliste"] .sl-zeile:has-text("FSD basic PZ") [data-a="iaListeBearb"]'); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(pg.input_value("dialog[open] #f-kat") == "fwp" and sichtbar(pg, "dialog[open] #f-unterart") and pg.input_value("dialog[open] #f-typ") == "FSD basic PZ", "Bearbeiten: Kategorie, Unterart und Typ vorbelegt")
            pg.click("dialog[open] [data-zu]")
            # Netzteil mit Hersteller Hertek
            reiter_klicken(pg, '#ia-reiter [data-r="netz"]'); pg.click('[data-a="iaListeNeu"][data-l="netz"]'); pg.wait_for_selector("dialog[open] #f-hersteller")
            pg.fill("dialog[open] #f-ort", "UV Keller"); pg.select_option("dialog[open] #f-hersteller", "Hertek")
            nt = [x[1] for x in optionen(pg, "dialog[open] #f-typ")]
            L.pruefe("BNW562" in nt and not any("FSD" in x for x in nt), "Netzteil: Typ BNW562 wählbar (nur Netzteile)", nt)
            pg.select_option("dialog[open] #f-typ", "BNW562"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            n = eintraege(pg, pid, "netz")
            L.pruefe(len(n) == 1 and n[0]["hersteller"] == "Hertek" and n[0]["typ"] == "BNW562", "Netzteil mit Hersteller und Typ im Entwurf", n)
            # Abschluss: Geräte in die Anlage
            ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
            pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)   # 16.12.2026 (2.6): IBN verlinkt das Protokolldokument
            a = hol(pg, "a1")
            L.pruefe(any(x.get("typ") == "FSD basic PZ" and x.get("kat") == "fwp" for x in a.get("geraeteliste", [])), "nach Abschluss: FSD in a.geraeteliste", a.get("geraeteliste"))
            L.pruefe(any(x.get("typ") == "BNW562" and x.get("hersteller") == "Hertek" for x in a.get("netz", [])), "nach Abschluss: Netzteil mit Typ in a.netz", a.get("netz"))
            pg.goto(U.host + "/#/anlage/a1/technik/geraeteliste"); pg.wait_for_selector('[data-a="glNeu"]')
            t = pg.locator('.sl[data-liste="geraeteliste"]').evaluate("e => e.textContent")   # auch die zugeklappten Einzelheiten
            L.pruefe("FSD basic PZ" in t and "Hekatron" in t and "G 103133" in t and "Feuerwehrperipherie" in t and "FSD" in t, "Anlagentechnik › Geräteaufstellung zeigt das FSD mit Kategorie", t)
            L.pruefe("Altgerät <b>fett</b>" in t and "Sonstige" in t, "Eintrag ohne Kategorie erscheint als „Sonstige“, maskiert", t)
            L.pruefe("als Steuergruppe anlegen" not in t, "Häkchen ist keine Spalte der Aufstellung")
            # Bearbeiten in der Anlagentechnik: Altgerät → kat „sonstige“; Hersteller/Typ-Auswahl wie in der IBN
            i = [x["id"] for x in hol(pg, "a1")["geraeteliste"]].index("galt")
            pg.click('[data-a="glBearb"][data-i="%d"]' % i); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(pg.input_value("dialog[open] #f-kat") == "sonstige" and pg.input_value("dialog[open] #f-typ") == "X-1", "Altgerät: Kategorie „Sonstige“, alter Typ bleibt", [pg.input_value("dialog[open] #f-kat"), pg.input_value("dialog[open] #f-typ")])
            pg.select_option("dialog[open] #f-kat", "fwp"); pg.select_option("dialog[open] #f-unterart", "ÜE"); pg.select_option("dialog[open] #f-hersteller", "Hekatron")
            ue = [x for x in optionen(pg, "dialog[open] #f-typ") if x[0] == "Hekatron"]
            L.pruefe(len(ue) == 4 and not any("FSD" in x[2] for x in ue), "Typliste folgt Kategorie und Unterart (vier ÜE von Hekatron)", ue)
            pg.click("dialog[open] [data-zu]")
            # neues Gerät direkt in der Anlagentechnik
            pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.fill("dialog[open] #f-bez", "Brandmelderzentrale"); pg.select_option("dialog[open] #f-hersteller", "Esser"); ok(pg)
            warte(pg, "!document.querySelector('dialog[open]')")
            neu = [x for x in hol(pg, "a1")["geraeteliste"] if x.get("bez") == "Brandmelderzentrale"]
            L.pruefe(len(neu) == 1 and neu[0]["kat"] == "sonstige" and neu[0]["hersteller"] == "Esser" and neu[0]["alsSteuer"] is False, "Anlagentechnik: neues Gerät gespeichert (Kategorie „Sonstige“)", neu)
            pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.wait_for_selector('[data-a="netzNeu"]')
            L.pruefe("BNW562" in pg.inner_text("#haupt"), "Anlagentechnik › Netzteile zeigt den Typ")
            # K3.3: Netzteil-Dialog – Typ suchen wie im Geräte-Dialog (ohne Hersteller), Suchtext wird nicht gespeichert
            pg.click('[data-a="netzNeu"]'); pg.wait_for_selector("dialog[open] #f-typsuche")
            pg.fill("dialog[open] #f-ort", "UV K33"); pg.fill("dialog[open] #f-typsuche", "DCU 24")
            warte(pg, "[...document.querySelectorAll('dialog[open] #f-typ option')].some(o => o.value && o.textContent.includes('DCU'))")
            ops = pg.locator("dialog[open] #f-typ option").evaluate_all("L => L.filter(o => o.value && !o.value.startsWith('\\u0001')).map(o => o.textContent)")
            L.pruefe(ops and all("DCU" in o for o in ops), "K3.3: Netzteil – Typsuche filtert die Typliste ohne Hersteller", ops)
            v = pg.locator("dialog[open] #f-typ option").evaluate_all("L => L.filter(o => o.value).map(o => o.value)")[0]
            pg.select_option("dialog[open] #f-typ", v); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            nt = [x for x in hol(pg, "a1")["netz"] if x.get("ort") == "UV K33"]
            L.pruefe(len(nt) == 1 and nt[0].get("typ") == v and "typsuche" not in nt[0], "K3.3: Netzteil mit gesuchtem Typ gespeichert, Suchtext nicht", nt)
        if teil("weitergabe"):
            knoten = lambda d: sorted(k["id"] for k in d["bild"]["knoten"] if not k.get("ring") and k.get("rolle") not in ("zentrale", "versorgung"))
            pg.goto(U.host + "/#/anlage/a2"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg, "a2")
            # gespeichertes Blockschaltbild von früher (mit Vorgabekette) – bleibt unverändert (Review Focus 4)
            alt_id = pg.evaluate("async pid => { const S = await import('./js/speicher.js'), M = await import('./js/bsbeditor.js'), D = await import('./js/dokumenteditor.js'); const p = S.hol(pid), a = S.hol(p.anlage); return M.bsbErzeugen(a, p, D.kopfVon(a), 'zentrale', { fibs: 'gruppe', fwp: ['FIBS', 'ÜE', 'SDA', 'FSD', 'FSD-Heizung', 'FSE'].map(u => ({ kat: 'fwp', unterart: u })) }); }", pid)   # P1.10: ohne o.fwp gibt es keine Vorgabekette mehr – das frühere Bild entsteht mit der Kette als Geräten
            alt = hol(pg, alt_id); alt_json = (alt["bild"], alt["bloecke"])
            L.pruefe({"FIBS", "UE", "FSD", "SDA"} <= set(knoten(alt)) and not alt["bild"].get("hinweise"), "Ausgangslage: gespeichertes Bild mit Vorgabekette", knoten(alt))
            # ohne erfasste Feuerwehrperipherie: neues Bild ohne Kette, Hinweis im Editor
            pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "dokumentation"); pg.click('#dk-bsb [data-art="zentrale"]'); pg.wait_for_selector("dialog[open] #bo-cat7"); ok(pg)
            warte(pg, "location.hash.startsWith('#/dokument/')"); d1 = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); pg.wait_for_selector("#bsb-editor")
            n1 = hol(pg, d1)
            L.pruefe(knoten(n1) == [] and "hinweise" not in n1["bild"], "ohne Feuerwehrperipherie: keine Standardkette, Hinweis nicht im gespeicherten Bild (P1.10)", [knoten(n1), n1["bild"].get("hinweise")])
            L.pruefe(pg.locator("#bsb-hinweise").count() == 1 and "Keine Feuerwehrperipherie erfasst" in pg.inner_text("#bsb-hinweise"), "Hinweis „Keine Feuerwehrperipherie erfasst“ im Editor")
            pg.goto(U.host + "/#/dokument/" + alt_id); pg.wait_for_selector("#bsb-editor")
            L.pruefe(pg.locator("#bsb-hinweise").count() == 0 and pg.locator('#bsb-svg .geraet[data-id="FSD"]').count() == 1, "gespeichertes Bild: Kette bleibt, kein Hinweis")
            # Geräte im Entwurf: ÜE, FSD, FSD-Adapter, zwei Module „als Steuergruppe“ (eines davon gibt es schon als Steuergruppe)
            G = {"gue": {"kat": "fwp", "unterart": "ÜE", "hersteller": "Hekatron", "typ": "", "bez": "Übertragungseinrichtung", "anz": "1"},
                 "gfsd": {"kat": "fwp", "unterart": "FSD", "hersteller": "KRUSE", "typ": "FSD basic PZ", "bez": "Schlüsseldepot", "anz": "1"},
                 "gsda": {"kat": "fwp", "unterart": "SDA", "hersteller": "KRUSE", "typ": "", "bez": "FSD-Adapter", "anz": "1"},
                 "gm3": {"kat": "modul", "hersteller": "Hekatron", "typ": "", "bez": "Koppler ohne Haken", "anz": "1", "alsSteuer": False}}
            speichere(pg, "pruefung", pid, {"el_geraeteliste_%s" % k: {**v, "id": k} for k, v in G.items()})
            # Module mit Haken „als Steuergruppe anlegen“ über den Dialog: die Steuergruppe steht sofort im Entwurf (Spec D)
            def modul(bez, anz, haken=True):
                pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "anlage"); reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]')
                pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
                pg.select_option("dialog[open] #f-kat", "modul"); pg.fill("dialog[open] #f-bez", bez); pg.fill("dialog[open] #f-anz", anz)
                if haken: pg.check("dialog[open] #f-alsSteuer")
                ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            modul("Steuerung Aufzug <i>", "2"); modul("lüftung ", "1"); modul(" STEUERUNG aufzug <i>", ""); modul("Klappe Nord", "")
            es = eintraege(pg, pid, "steuer")
            L.pruefe(sorted(x["gruppe"] for x in es) == ["Klappe Nord", "Steuerung Aufzug <i>"], "Haken: je Bezeichnung eine Steuergruppe im Entwurf, keine Dublette zu Bestand („Lüftung“) oder Entwurf", es)
            sa = [x for x in es if x["gruppe"] == "Steuerung Aufzug <i>"][0]; kn = [x for x in es if x["gruppe"] == "Klappe Nord"][0]
            L.pruefe(sa["art"] == "Sonstiges" and str(sa.get("anz")) == "2" and "anz" not in kn and sa.get("id"), "Steuergruppe im Entwurf: Art Sonstiges, Anzahl übernommen, ohne Anzahl kein Feld anz", es)
            reiter_klicken(pg, '#ia-reiter [data-r="steuer"]'); pg.wait_for_selector('#sg-uebersicht')
            L.pruefe("Steuerung Aufzug <i>" in pg.inner_text('#sg-uebersicht') and "Klappe Nord" in pg.inner_text('#sg-uebersicht'), "Steuergruppe steht sofort in der Liste Steuergruppen der IBN (maskiert)")
            pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "dokumentation"); pg.click('#dk-bsb [data-art="zentrale"]'); pg.wait_for_selector("dialog[open] #bo-cat7"); ok(pg)
            warte(pg, "location.hash.startsWith('#/dokument/') && !location.hash.includes('%s')" % d1); d2 = pg.evaluate("location.hash.split('/')[2].split('?')[0]"); pg.wait_for_selector("#bsb-editor")
            n2 = hol(pg, d2)
            L.pruefe(knoten(n2) == ["FSD", "SDA", "UE"] and not n2["bild"].get("hinweise") and pg.locator("#bsb-hinweise").count() == 0, "Blockschaltbild mit den erfassten Geräten: FSD, SDA, ÜE (keine FAT, FBF, FIBS), kein Hinweis", knoten(n2))
            L.pruefe(any(k["von"] == "SDA" and k["nach"] == "FSD" for k in n2["bild"]["kanten"]), "Verbindung FSD-Adapter – FSD wie bisher")
            # Abschluss: ÜE → a.ue = true; Module mit Haken → Steuergruppen (nicht doppelt)
            pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "abschluss"); pg.wait_for_selector("#ibab"); pg.select_option("#ia-ergebnis", index=1)
            pg.click('[data-a="ibAbschliessen"]'); pg.wait_for_selector("dialog[open]"); ok(pg)
            warte(pg, "document.querySelector('iframe.protokoll, #ib-protokoll')", 10000)   # 16.12.2026 (2.6): IBN verlinkt das Protokolldokument
            a2 = hol(pg, "a2"); st = a2.get("steuer", [])
            L.pruefe(a2.get("ue") is True, "Abschluss mit ÜE-Gerät: Anlage hat ue = true", a2.get("ue"))
            neu = [x for x in st if x.get("gruppe") == "Steuerung Aufzug <i>"]
            L.pruefe(len(neu) == 1 and neu[0]["art"] == "Sonstiges" and str(neu[0].get("anz")) == "2" and neu[0].get("id"), "Modul mit Haken: Steuergruppe (Bezeichnung, Sonstiges, Anzahl)", st)
            L.pruefe(len([x for x in st if x["gruppe"].strip().lower() == "lüftung"]) == 1 and not any(x["gruppe"] == "Koppler ohne Haken" for x in st) and len(st) == 3, "Abschluss übernimmt die Entwurfs-Steuergruppen: vorhandene nicht doppelt, Modul ohne Haken keine Steuergruppe", st)
            L.pruefe(hol(pg, alt_id)["bild"] == alt_json[0] and hol(pg, alt_id)["bloecke"] == alt_json[1], "gespeichertes Blockschaltbild nach allem unverändert")
            pg.goto(U.host + "/#/anlage/a2/technik/steuer"); pg.wait_for_selector("#sg-uebersicht")   # 29.12.2026: Übersicht statt Karten
            L.pruefe("Steuerung Aufzug <i>" in pg.inner_text("#sg-uebersicht"), "Steuergruppe in der Anlagentechnik, maskiert")
        if teil("technik"):
            # Anlagentechnik › Geräteaufstellung (ohne IBN): ÜE-Gerät setzt ue, Haken legt eine Steuergruppe der Anlage an
            def geraet(kat, bez, unterart="", anz="", haken=False):
                pg.goto(U.host + "/#/anlage/a3/technik/geraeteliste"); pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
                pg.select_option("dialog[open] #f-kat", kat)
                if unterart: pg.select_option("dialog[open] #f-unterart", unterart)
                pg.fill("dialog[open] #f-bez", bez); pg.fill("dialog[open] #f-anz", anz)
                if haken: pg.check("dialog[open] #f-alsSteuer")
                ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.goto(U.host + "/#/anlage/a3"); pg.wait_for_selector("h1")
            geraet("fwp", "Übertragungseinrichtung", "ÜE", "1")
            L.pruefe(hol(pg, "a3").get("ue") is True, "Anlagentechnik: ÜE-Gerät setzt bei der BMA ue = true", hol(pg, "a3").get("ue"))
            geraet("modul", "Koppler RWA", anz="3", haken=True); geraet("modul", "lüftung", haken=True); geraet("modul", "Koppler ohne Haken")
            st = hol(pg, "a3").get("steuer", [])
            L.pruefe(len(st) == 2 and st[1]["gruppe"] == "Koppler RWA" and st[1]["art"] == "Sonstiges" and str(st[1]["anz"]) == "3" and st[1].get("id") and st[1]["id"] != st[0]["id"], "Anlagentechnik: Haken legt eine Steuergruppe an (keine Dublette zu „Lüftung“, ohne Haken keine)", st)
            L.pruefe(len(hol(pg, "a3").get("geraeteliste", [])) == 4, "alle Geräte in der Geräteaufstellung")
        if teil("review"):
            # Abschluss-Review Paket D (15.12.2026): unsichere Typen, keine neuen Netzteile im Geräte-Dialog, Feuerwehr-Blitzleuchte, IBN-Tabelle
            pg.goto(U.host + "/#/anlage/a4/technik/geraeteliste"); pg.wait_for_selector('[data-a="glNeu"]')
            pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
            kv = [o[1] for o in optionen(pg, "dialog[open] #f-kat")]
            L.pruefe("netzteil" not in kv and "fwp" in kv, "neues Gerät: Kategorie „Netzteil“ wird nicht angeboten", kv)
            L.pruefe("Netzteile unter ‚Netzteile und Akkus‘ erfassen" in pg.inner_text("dialog[open]"), "Hinweis: Netzteile unter „Netzteile und Akkus“ erfassen")
            pg.select_option("dialog[open] #f-kat", "fwp"); pg.select_option("dialog[open] #f-unterart", "FBF"); pg.select_option("dialog[open] #f-hersteller", "Esser")
            o = {x[1]: x[2] for x in optionen(pg, "dialog[open] #f-typ") if x[0] == "Esser"}
            L.pruefe("(unsicher)" in o.get("FBF 2001", "") and "(unsicher)" not in o.get("FBF 4000", "x"), "unsicherer Typ in der Auswahl mit „(unsicher)“ gekennzeichnet", [o.get("FBF 2001"), o.get("FBF 4000")])
            hinw = lambda: pg.evaluate("() => { const h = document.querySelector('dialog[open] #gl-vds-unsicher'); return !!h && !h.hidden ? h.textContent : ''; }")
            L.pruefe(hinw() == "", "ohne Typ kein Hinweis zur VdS-Nr.")
            pg.select_option("dialog[open] #f-typ", "FBF 2001")
            L.pruefe(pg.input_value("dialog[open] #f-vds") == "G 299034" and "VdS-Nr. unsicher – bitte am Typschild prüfen" in hinw(), "unsicherer Typ: VdS-Nr. vorbelegt (unverändert), Hinweis unter dem Feld", [pg.input_value("dialog[open] #f-vds"), hinw()])
            pg.select_option("dialog[open] #f-typ", "FBF 4000")
            L.pruefe(pg.input_value("dialog[open] #f-vds") == "G 213057" and hinw() == "", "sicherer Typ: Hinweis verschwindet", hinw())
            # Signalgeber: Häkchen „Feuerwehr-Blitzleuchte“ setzt die Bezeichnung
            L.pruefe(not sichtbar(pg, "dialog[open] #f-fbl"), "Häkchen Feuerwehr-Blitzleuchte nur bei Signalgebern")
            pg.select_option("dialog[open] #f-kat", "signalgeber")
            L.pruefe(sichtbar(pg, "dialog[open] #f-fbl"), "Signalgeber: Häkchen „Feuerwehr-Blitzleuchte“ sichtbar")
            pg.check("dialog[open] #f-fbl")
            L.pruefe(pg.input_value("dialog[open] #f-bez") == "Feuerwehr-Blitzleuchte", "Häkchen setzt die Bezeichnung „Feuerwehr-Blitzleuchte“", pg.input_value("dialog[open] #f-bez"))
            pg.fill("dialog[open] #f-anz", "1"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            fb = [x for x in hol(pg, "a4")["geraeteliste"] if x.get("kat") == "signalgeber"]
            L.pruefe(len(fb) == 1 and fb[0]["bez"] == "Feuerwehr-Blitzleuchte" and "fbl" not in fb[0], "Blitzleuchte gespeichert (ohne Hilfsfeld fbl)", fb)
            i = [x["id"] for x in hol(pg, "a4")["geraeteliste"]].index(fb[0]["id"])
            pg.click('[data-a="glBearb"][data-i="%d"]' % i); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(pg.is_checked("dialog[open] #f-fbl"), "Bearbeiten: Häkchen Feuerwehr-Blitzleuchte gesetzt")
            pg.click("dialog[open] [data-zu]")
            # Re-Review: Speichern ändert eine längere Bezeichnung nicht; nach dem Häkchen getippter Name bleibt
            gl = hol(pg, "a4")["geraeteliste"]; gl[i] = {**gl[i], "bez": "Feuerwehr-Blitzleuchte Eingang Nord"}; speichere(pg, "anlage", "a4", {"geraeteliste": gl})
            pg.click('[data-a="glBearb"][data-i="%d"]' % i); pg.wait_for_selector("dialog[open] #f-kat"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(hol(pg, "a4")["geraeteliste"][i]["bez"] == "Feuerwehr-Blitzleuchte Eingang Nord", "unverändert gespeichert: Bezeichnung bleibt", hol(pg, "a4")["geraeteliste"][i])
            pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat"); pg.select_option("dialog[open] #f-kat", "signalgeber")
            pg.check("dialog[open] #f-fbl"); pg.fill("dialog[open] #f-bez", "Feuerwehr-Blitzleuchte Tor 2"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(any(x.get("bez") == "Feuerwehr-Blitzleuchte Tor 2" for x in hol(pg, "a4")["geraeteliste"]), "Häkchen, dann längerer Name getippt: Name bleibt", [x.get("bez") for x in hol(pg, "a4")["geraeteliste"]])
            # vorhandenes Gerät kat netzteil bleibt bearbeitbar
            pg.click('[data-a="glBearb"][data-i="0"]'); pg.wait_for_selector("dialog[open] #f-kat")
            sel = pg.evaluate("() => { const s = document.querySelector('dialog[open] #f-kat'); return [s.value, s.selectedOptions[0].textContent]; }")
            L.pruefe(sel == ["netzteil", "Netzteil"], "vorhandenes Netzteil-Gerät: Kategorie „Netzteil“ bleibt gewählt", sel)
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(hol(pg, "a4")["geraeteliste"][0]["kat"] == "netzteil", "vorhandenes Netzteil-Gerät bleibt beim Speichern Netzteil")
            # IBN › Geräte: Kategorie und Typ wie in der Anlagentechnik
            pid = ibn_starten(pg, "a4")
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter"); reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]'); pg.wait_for_selector('.sl[data-liste="geraeteliste"]')
            th = pg.locator('.sl[data-liste="geraeteliste"] .sl-kopfzeile span').all_inner_texts(); tx = pg.inner_text('.sl[data-liste="geraeteliste"]')
            L.pruefe(th[:5] == ["Art", "Hersteller", "Typ", "Bezeichnung", "Anzahl"], "IBN › Geräte: Spalten wie im Geräteverzeichnis", th)
            L.pruefe("Feuerwehrperipherie" in tx and "FBF 4000" in tx and "Bedienfeld <b>Ost</b>" in tx and "Netzteil" in tx, "IBN › Geräte: nach Kategorie geordnet, Typ und Bezeichnung je Zeile, maskiert", tx)
        if teil("steuervorschlag"):
            # Liste 14.12.2026 (E4): Inspire-Zip in laufender IBN → Vorschlag Steuergruppen und Geräte aus dem Import, erst „Übernehmen“ (bis P2.3 „Freigeben“) legt Steuergruppen an
            pg.set_viewport_size({"width": 390, "height": 900})
            reiter = lambda r: pg.evaluate("r => document.querySelector('#ia-reiter [data-r=\"' + r + '\"]').click()", r)   # schmal: Unterreiter teils im Überlauf
            pg.goto(U.host + "/#/anlage/a5"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg, "a5")
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter"); reiter("mg")
            pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "inspire_export.zip"))
            pg.wait_for_selector("#mi-ibn"); L.pruefe("Inspire" in pg.inner_text("#mi-vorschau"), "Inspire-Zip über den Server gelesen", pg.inner_text("#mi-vorschau")[:200])
            ok(pg); pg.wait_for_selector("dialog[open]", state="detached")
            pr = hol(pg, pid)
            L.pruefe(pr.get("sgv") and [g["art"] for g in pr["sgv"]["gruppen"]] == ["Sirene/Akustik", "Brandschutzklappe", "Übertragung Brand", "Übertragung Störung", "Feuerwehr-Schlüsseldepot"], "Vorschlag an der Prüfung gemerkt (sgv; seit 29.12.2026 auch die Ausgänge der Übertragungskarte)", pr.get("sgv"))
            L.pruefe(not eintraege(pg, pid, "steuer"), "bis zum „Übernehmen“ keine neue Steuergruppe im Entwurf")
            warte_tn(pg, pid, 2)
            tn = {k: v for k, v in hol(pg, pid).items() if k.startswith("tn_")}
            L.pruefe(len(tn) == 2 and any(t.get("rolle") == "melder" and t.get("typ") == "NFXI-OPT" for v in tn.values() for t in v), "Teilnehmertypen der Melder in den Ringlisten (tn_*)", list(tn))
            reiter("steuer"); pg.wait_for_selector("#sg-vorschlag")
            t = pg.inner_text("#sg-vorschlag")
            L.pruefe("Alarmzone 201" in t and "Klappe Lüftung OG" in t and "Sirene EG" in t, "Karte zeigt Gruppen mit Teilnehmern", t)
            L.pruefe(pg.evaluate("() => document.querySelector('#sg-vorschlag').scrollWidth <= document.documentElement.clientWidth + 1"), "Karte passt auf 390 px")
            gid = lambda: [g["id"] for g in hol(pg, pid)["sgv"]["gruppen"]]
            for i in gid(): pg.check('#sg-vorschlag [data-sgwahl="%s"]' % i)
            pg.click('#sg-vorschlag [data-a="sgZusammen"]'); warte(pg, "document.querySelectorAll('#sg-vorschlag [data-sgwahl]').length === 1")
            v = hol(pg, pid)["sgv"]["gruppen"]
            L.pruefe(len(v) == 1 and len(v[0]["mitglieder"]) == 6, "alle Gruppen zusammengelegt", v)
            # Signalgeber „Sirene OG“ herausnehmen (Aufteilen) → eigene Gruppe
            k_og = pg.evaluate("() => [...document.querySelectorAll('#sg-vorschlag [data-sgm]')].find(c => c.closest('li').textContent.includes('Sirene OG')).dataset.sgm")
            pg.check('#sg-vorschlag [data-sgm="%s"]' % k_og); pg.click('#sg-vorschlag [data-a="sgAufteilen"]')
            warte(pg, "document.querySelectorAll('#sg-vorschlag [data-sgwahl]').length === 2")
            v = hol(pg, pid)["sgv"]["gruppen"]
            L.pruefe(len(v) == 2 and v[1]["mitglieder"] == [k_og], "Signalgeber herausgenommen (Aufteilen)", v)
            # „Sirene EG“ in die Gruppe von „Sirene OG“ verschieben
            xs = pg.evaluate("() => [...document.querySelectorAll('#sg-vorschlag select[data-sgk]')].map(b => Math.round(b.getBoundingClientRect().left))")
            L.pruefe(len(xs) > 1 and len(set(xs)) == 1, "„verschieben nach …“ stehen untereinander", xs)
            k_eg = pg.evaluate("() => [...document.querySelectorAll('#sg-vorschlag [data-sgm]')].find(c => c.closest('li').textContent.includes('Sirene EG')).dataset.sgm")
            pg.select_option('#sg-vorschlag select[data-sgk="%s"]' % k_eg, v[1]["id"])
            warte(pg, "(() => { const t = document.querySelector('#sg-vorschlag'); return t && t.querySelectorAll('[data-sgwahl]').length === 2; })()")
            v = hol(pg, pid)["sgv"]["gruppen"]
            L.pruefe(len(v) == 2 and sorted(len(g["mitglieder"]) for g in v) == [2, 4] and k_eg in v[1]["mitglieder"], "Signalgeber verschoben", v)
            # Gruppe der Klappe umbenennen, Art ändern
            pg.fill('#sg-vorschlag input[data-f="gruppe"][data-id="%s"]' % v[0]["id"], "Klappen <b>OG</b>"); pg.press('#sg-vorschlag input[data-f="gruppe"][data-id="%s"]' % v[0]["id"], "Tab")
            warte(pg, "true"); pg.select_option('#sg-vorschlag select[data-f="art"][data-id="%s"]' % v[0]["id"], "Brandschutzklappe")
            v = hol(pg, pid)["sgv"]["gruppen"]
            L.pruefe(v[0]["gruppe"] == "Klappen <b>OG</b>" and v[0]["art"] == "Brandschutzklappe", "Name und Art einer Gruppe geändert", v[0])
            L.pruefe(pg.locator("#sg-vorschlag b").count() == 0, "Gruppenname maskiert (esc)")
            L.pruefe(not eintraege(pg, pid, "steuer"), "nach dem Bearbeiten weiterhin keine Steuergruppe")
            # Geräte aus dem Import: ÜE übernehmen
            tg = pg.inner_text("#sg-geraete")
            L.pruefe("Ansteuerung ÜE" in tg and "Ladeteil der Zentrale" in tg and "NP38-12" in tg, "Geräte aus dem Import (ÜE, Ladeteil mit Akku)", tg)
            # Vorgabe 20.12.2026: gleiche Knöpfe genau untereinander (nicht hinter Text variabler Länge)
            xs = pg.evaluate("() => [...document.querySelectorAll('#sg-geraete [data-a=\"sgGeraet\"]')].map(b => Math.round(b.getBoundingClientRect().left))")
            L.pruefe(len(xs) > 1 and len(set(xs)) == 1, "„Übernehmen“ der Geräte-Vorschläge stehen untereinander", xs)
            pg.click('#sg-geraete li:has-text("Ansteuerung ÜE") [data-a="sgGeraet"]')
            warte(pg, "!document.querySelector('#sg-geraete') || !document.querySelector('#sg-geraete').textContent.includes('Ansteuerung ÜE')")
            g = eintraege(pg, pid, "geraeteliste")
            L.pruefe(len(g) == 1 and g[0]["kat"] == "fwp" and g[0]["unterart"] == "ÜE" and g[0]["hersteller"] == "Notifier" and g[0]["bez"] == "Ansteuerung ÜE (FARE/FRE)", "ÜE übernommen → Geräteliste (Hersteller der Anlage)", g)
            pg.click('#sg-geraete li:has-text("Ladeteil der Zentrale") [data-a="sgGeraet"]')
            warte(pg, "!document.querySelector('#sg-geraete') || !document.querySelector('#sg-geraete').textContent.includes('Ladeteil')")
            n = eintraege(pg, pid, "netz")
            L.pruefe(len(n) == 1 and n[0]["ort"] == "Ladeteil der Zentrale" and n[0]["akkutyp"] == "NP38-12" and n[0]["akku"] == "Yuasa", "Ladeteil → Netzteile und Akkus (mit Akkutyp), nicht in die Geräteliste", n)
            L.pruefe(len(eintraege(pg, pid, "geraeteliste")) == 1, "Netzteil nicht in der Geräteliste")
            reiter("geraeteliste"); pg.wait_for_selector('.sl[data-liste="geraeteliste"]')
            L.pruefe("Ansteuerung ÜE" in pg.inner_text('.sl[data-liste="geraeteliste"]'), "ÜE steht in der Geräteliste")
            # Übernehmen (P2.3, vorher „Freigeben“) – P1.11: zweite Sitzung übernimmt denselben Vorschlag ohne Verbindung → je Gruppe genau ein Feld el_steuer_sg…
            reiter("steuer"); pg.wait_for_selector("#sg-vorschlag")
            def warte_sp(seite, bedingung):
                """warten, bis bedingung (JavaScript mit S = speicher.js) wahr ist – auch nach await"""
                import time
                from browser import TEST_ZEIT
                ende = time.time() + TEST_ZEIT / 1000
                while time.time() < ende:
                    if seite.evaluate("async () => { const S = await import('./js/speicher.js'); return !!(%s); }" % bedingung):
                        return True
                    time.sleep(0.1)
                raise TimeoutError("Bedingung nicht erfüllt: " + bedingung)
            pg.evaluate("async () => (await import('./js/speicher.js')).abgleich()"); warte_sp(pg, "!S.istLokal('%s')" % pid)
            gruppen_vor = hol(pg, pid)["sgv"]["gruppen"]
            ctx2 = b.new_context(viewport={"width": 1300, "height": 950}); s2 = ctx2.new_page(); s2.fehler = []
            s2.on("pageerror", lambda e: s2.fehler.append("pageerror: %s" % e)); s2.on("dialog", lambda d: d.accept())
            s2.goto(U.host); s2.fill("#f-login", "admin"); s2.fill("#f-passwort", PW["admin"]); s2.click("#anm button.primaer"); s2.wait_for_selector("#haupt")
            warte_sp(s2, "JSON.stringify(S.hol('%s')?.sgv?.gruppen) === JSON.stringify(%s)" % (pid, json.dumps(gruppen_vor)))
            s2.goto(U.host + pg.evaluate("location.hash")); ibn_zu(s2, "anlage"); s2.wait_for_selector("#ia-reiter")
            s2.evaluate("document.querySelector('#ia-reiter [data-r=\"steuer\"]').click()"); s2.wait_for_selector('#sg-vorschlag [data-a="sgUebernehmen"]')
            ctx2.set_offline(True)
            steuer_uebernehmen(pg)
            steuer_uebernehmen(s2)
            pg.evaluate("async () => (await import('./js/speicher.js')).abgleich()"); warte_sp(pg, "!S.istLokal('%s')" % pid)
            ctx2.set_offline(False)
            s2.evaluate("async () => (await import('./js/speicher.js')).abgleich()"); warte_sp(s2, "!S.istLokal('%s')" % pid)
            L.pruefe(not s2.fehler, "zweite Sitzung ohne Fehler", s2.fehler)
            ctx2.close()
            pg.evaluate("async () => (await import('./js/speicher.js')).abgleich()"); warte_sp(pg, "!S.istLokal('%s')" % pid)
            zeile = U.hostdb().execute("SELECT d FROM daten WHERE id=?", (pid,)).fetchone()
            felder_db = sorted(k for k in json.loads(zeile[0]) if k.startswith("el_steuer_")) if zeile and zeile[0].startswith("{") else None
            felder_pg = sorted(k for k, v in hol(pg, pid).items() if k.startswith("el_steuer_") and v and not v.get("weg"))
            L.pruefe(len(felder_pg) == 2 and all(k.startswith("el_steuer_sg") for k in felder_pg), "zweimal „Übernehmen“ auf zwei Sitzungen: genau ein Feld el_steuer_sg… je Gruppe", felder_pg)
            L.pruefe(felder_db == felder_pg, "am Server dieselben zwei Felder", felder_db)
            st = sorted(eintraege(pg, pid, "steuer"), key=lambda x: x["anz"])
            L.pruefe(len(st) == 2 and [x["anz"] for x in st] == [2, 4] and st[1]["orte"].startswith("Klappe Lüftung OG\nÜE: Brand") and st[1]["art"] == "Brandschutzklappe" and st[1]["gruppe"] == "Klappen <b>OG</b>"
                     and st[0]["orte"] == "Sirene OG\nSirene EG" and st[0]["art"] == "Sirene/Akustik", "Übernehmen → Steuergruppen im Entwurf mit Anzahl und Ortstexten", st)
            ids = [x["id"] for x in st]
            L.pruefe(len(set(ids)) == 2 and "sg1" not in ids and all(("el_steuer_" + i) in hol(pg, pid) for i in ids), "neue Ids ohne Kollision mit dem Bestand (sg1)", ids)
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "Vorschlag nach „Übernehmen“ erledigt", sgv)
            t = pg.inner_text('#sg-uebersicht')
            L.pruefe("Alt" in t and "Klappen <b>OG</b>" in t, "Steuergruppen-Liste zeigt Bestand und freigegebene Gruppen", t)
            ZIP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "inspire_export.zip")
            def importieren():
                reiter("mg"); pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", ZIP)
                pg.wait_for_selector("#mi-ibn"); ok(pg); warte(pg, "!document.querySelector('dialog[open] #mi-datei')")
            # Abschluss Paket E (E6): wiederholter Import nach der Freigabe schlägt die freigegebenen Teilnehmer nicht erneut vor
            importieren(); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(sgv and not sgv.get("gruppen"), "wiederholter Import nach der Freigabe: keine Steuergruppen erneut vorgeschlagen (tnk)", sgv and sgv.get("gruppen"))
            L.pruefe(all(x.get("tnk") for x in eintraege(pg, pid, "steuer") if x["id"] in ids), "freigegebene Steuergruppen merken die Teilnehmer (tnk)", eintraege(pg, pid, "steuer"))
            ga = [g["bez"] for g in (sgv or {}).get("geraete", [])]
            L.pruefe("Ansteuerung ÜE (FARE/FRE)" not in ga and "Ladeteil der Zentrale" not in ga and "Feuerwehr-Schlüsseldepot (Keysafe-Anschluss)" in ga, "wiederholter Import schlägt Übernommenes nicht erneut vor", ga)
            # „alle verwerfen“ für die Geräte-Vorschläge
            reiter("steuer"); pg.wait_for_selector('#sg-geraete [data-a="sgGeraeteWeg"]')
            pg.click('#sg-geraete [data-a="sgGeraeteWeg"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('#sg-geraete')")
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(not sgv or not sgv.get("geraete"), "„alle verwerfen“ entfernt alle Geräte-Vorschläge", sgv)
            L.pruefe(len(eintraege(pg, pid, "geraeteliste")) == 1 and len(eintraege(pg, pid, "netz")) == 1, "„alle verwerfen“ legt kein Gerät an")
            # freigegebene Gruppen im Entwurf entfernt → der Import schlägt sie wieder vor; offener, bearbeiteter Vorschlag nur nach Rückfrage ersetzt
            pr = hol(pg, pid); speichere(pg, "pruefung", pid, {"el_steuer_" + i: {**pr["el_steuer_" + i], "weg": True} for i in ids})
            importieren(); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            v = hol(pg, pid)["sgv"]["gruppen"]
            L.pruefe(len(v) == 5, "nach dem Entfernen der Steuergruppen wieder fünf Gruppen vorgeschlagen", v)
            reiter("steuer"); pg.wait_for_selector("#sg-vorschlag")
            pg.fill('#sg-vorschlag input[data-f="gruppe"][data-id="%s"]' % v[0]["id"], "Von Hand"); pg.press('#sg-vorschlag input[data-f="gruppe"][data-id="%s"]' % v[0]["id"], "Tab")
            warte(pg, "true"); L.pruefe(hol(pg, pid)["sgv"]["gruppen"][0]["gruppe"] == "Von Hand", "Vorschlag von Hand bearbeitet")
            # 30.12.2026: eigener Name bleibt beim nächsten Import ohne Rückfrage; gefragt wird nur, wenn sich der Zuschnitt der Gruppen unterscheidet (zusammengelegt)
            importieren(); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            L.pruefe(hol(pg, pid)["sgv"]["gruppen"][0]["gruppe"] == "Von Hand", "wiederholter Import: eigener Name bleibt ohne Rückfrage", hol(pg, pid)["sgv"]["gruppen"])
            sgv = hol(pg, pid)["sgv"]; G = sgv["gruppen"]
            speichere(pg, "pruefung", pid, {"sgv": {**sgv, "gruppen": [{**G[0], "mitglieder": G[0]["mitglieder"] + G[1]["mitglieder"]}] + G[2:]}})
            importieren(); pg.wait_for_selector("dialog[open] h2:has-text('Steuergruppen-Vorschlag')")
            L.pruefe("schon einen offenen Vorschlag für Steuergruppen" in pg.inner_text("dialog[open]"), "wiederholter Import fragt vor dem Ersetzen", pg.inner_text("dialog[open]"))
            pg.click("dialog[open] [data-zu]:has-text('Behalten')"); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            sgv = hol(pg, pid)["sgv"]
            L.pruefe(len(sgv["gruppen"]) == 4 and "Feuerwehr-Schlüsseldepot (Keysafe-Anschluss)" in [g["bez"] for g in sgv["geraete"]], "„Behalten“: bearbeiteter Vorschlag bleibt, Geräte aus dem Import kommen dazu", sgv)
            importieren(); pg.wait_for_selector("dialog[open] h2:has-text('Steuergruppen-Vorschlag')"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            L.pruefe(len(hol(pg, pid)["sgv"]["gruppen"]) == 5, "„Ersetzen“: neuer Vorschlag aus dem Import", hol(pg, pid)["sgv"]["gruppen"])
            # Verwerfen
            reiter("steuer"); pg.wait_for_selector("#sg-vorschlag [data-a=\"sgVerwerfen\"]")
            pg.click('#sg-vorschlag [data-a="sgVerwerfen"]'); pg.wait_for_selector("dialog[open]"); ok(pg); warte(pg, "!document.querySelector('#sg-vorschlag [data-a=\"sgVerwerfen\"]')")
            sgv = hol(pg, pid).get("sgv")
            L.pruefe(not sgv or not sgv.get("gruppen"), "Verwerfen entfernt den Gruppen-Vorschlag", sgv)
            L.pruefe(not eintraege(pg, pid, "steuer"), "Verwerfen legt keine Steuergruppen an", eintraege(pg, pid, "steuer"))
            pg.set_viewport_size({"width": 1300, "height": 950})
        if teil("ringliste"):
            # Final-Review Paket E: NF-Importe (nur Steuerungen/Signalgeber/Eingänge als Teilnehmer) lassen die Ringliste unberührt, der Vorschlag kommt trotzdem;
            # Inspire: Kanäle der Zentrale (Ring leer) nur im Vorschlag, nicht in tn_* (kein „Ring “ ohne Nummer im Blockschaltbild)
            sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer")); import inspire_beispiel as IB
            NF = "\n".join(["Adresse:\tElementtyp:\tOrtsbezeichnung:\tGruppennummer:\tMeldernummer:\tGruppentext:",
                            "Ring 1/ Melder Adr: 1\tMULTI\tFlur\t1\t1\tTesthaus EG", "Ring 1/ Modul Adr.: 5\tSteuer\tKlappe OG\t120\t1\tSteuergruppe",
                            "Ring 2/ Modul Adr.: 7\tAKUSTIK\tsteu. 101 SIR. 1. OG Raum 7\t101\t1\tSirenen", "Ring 2/ Modul Adr.: 8\tAKUSTIK\tsteu. 102 SIR. 1. OG Raum 8\t102\t1\tSirenen"]).encode("utf-8")
            nf_datei = {"name": "nf_export.txt", "mimeType": "text/plain", "buffer": NF}
            TN0 = [{"zentrale": "1", "ring": "1", "pos": 1, "adresse": "1", "rolle": "melder", "typ": "ORM", "mg": 1, "nr": 1, "topologieSicher": True}]
            pg.set_viewport_size({"width": 1300, "height": 950})
            pg.goto(U.host + "/#/anlage/a5"); pg.wait_for_selector("h1")
            speichere(pg, "anlage", "a5", {"teilnehmer": TN0})
            pg.evaluate("async () => { const m = await import('./js/importe.js'); m.melderImportDialog('a5'); }"); pg.wait_for_selector("dialog[open] #mi-datei")
            pg.set_input_files("dialog[open] #mi-datei", nf_datei); warte(pg, "(document.querySelector('#mi-vorschau') || {}).textContent.includes('Notifier')")
            ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            a5 = hol(pg, "a5")
            L.pruefe(a5.get("teilnehmer") == TN0, "Anlagentechnik: NF-Export lässt die Ringliste der Anlage unberührt", a5.get("teilnehmer"))
            L.pruefe(any(g["mg"] == 101 for g in a5.get("gruppen", [])) or any(g["mg"] == 1 for g in a5.get("gruppen", [])), "Anlagentechnik: Melder des NF-Exports übernommen", [g["mg"] for g in a5.get("gruppen", [])])
            pid = ibn_starten(pg, "a5")
            speichere(pg, "pruefung", pid, {"tn_1_1": TN0})
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter"); pg.evaluate("document.querySelector('#ia-reiter [data-r=\"mg\"]').click()")
            pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", nf_datei)
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte(pg, "true")
            pr = hol(pg, pid); tn = {k: v for k, v in pr.items() if k.startswith("tn_")}
            L.pruefe(tn == {"tn_1_1": TN0}, "IBN: NF-Export lässt die Ringlisten (tn_*) unberührt", list(tn))
            L.pruefe(pr.get("sgv") and len(pr["sgv"]["gruppen"]) >= 1 and len(pr["sgv"]["tn"]) == 3, "IBN: Vorschlag aus den NF-Steuerungen trotzdem vorhanden", pr.get("sgv"))
            speichere(pg, "pruefung", pid, {"sgv": None, "tn_1_1": None})
            zipb = IB.erzeuge(mit_io=True)
            pg.click('[data-a="iaImport"]'); pg.set_input_files("dialog[open] #mi-datei", {"name": "inspire.zip", "mimeType": "application/zip", "buffer": zipb})
            pg.wait_for_selector("#mi-ibn"); ok(pg); pg.wait_for_selector("dialog[open]", state="detached"); warte_tn(pg, pid, 2)
            pr = hol(pg, pid); tn = {k: v for k, v in pr.items() if k.startswith("tn_") and v}
            L.pruefe(sorted(tn) == ["tn_1_1", "tn_1_2"] and all(t.get("ring") for v in tn.values() for t in v), "Inspire: nur Ringe mit Nummer in tn_* (keine Kanäle der Zentrale)", {k: len(v) for k, v in tn.items()})
            L.pruefe(any(t.get("adresse") == "Steckplatz 6.1" for t in (pr.get("sgv") or {}).get("tn", [])), "Inspire: Steuerausgang der Zentrale steht im Vorschlag", (pr.get("sgv") or {}).get("tn"))
            ringe = pg.evaluate("""async pid => { const B = await import('./js/blockschaltbild.js'), S = await import('./js/speicher.js'), p = S.hol(pid);
                const T = Object.entries(p).filter(([k, v]) => k.startsWith('tn_') && Array.isArray(v)).flatMap(([, v]) => v);
                return B.bildAusAnlage({ hersteller: 'Notifier' }, T, { fwp: [] }).ringe.map(r => r.name); }""", pid)
            L.pruefe(ringe and all(r.strip() != "Ring" for r in ringe), "Blockschaltbild: kein „Ring “ ohne Nummer", ringe)
        if teil("modulnetz"):
            # Liste vom 14.12.2026 (E5): „＋ Netzteil“ am Modul der Ringliste → Netzteil-Dialog; danach trägt die Ringliste die Marke „Netzteil“
            pg.set_viewport_size({"width": 1300, "height": 950})
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg)
            tn = lambda pos, ad, rolle, typ="": {"zentrale": "1", "ring": "1", "pos": pos, "adresse": ad, "rolle": rolle, "typ": typ, "mg": pos if rolle == "melder" else None, "nr": 1 if rolle == "melder" else None, "topologieSicher": True}
            speichere(pg, "pruefung", pid, {"tn_1_1": [tn(1, "1", "melder", "ORM"), tn(2, "97", "modul", "Eingangsmodul <i>E</i>"), tn(3, "D12", "steuerung", "Steuerung"), tn(4, "4", "signalgeber", "Sirene")]})
            ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
            pg.evaluate("document.querySelector('#ia-reiter [data-r=\"ringe\"]').click()"); pg.wait_for_selector("#ringliste")
            pg.locator('#ringliste details[data-feld="tn_1_1"]').first.evaluate("d => { d.open = true; }")
            L.pruefe(pg.locator('#ringliste [data-a="rlNetzteil"]').count() == 2, "„＋ Netzteil“ nur bei Modul und Steuerung (nicht bei Melder und Signalgeber)", pg.locator('#ringliste [data-a="rlNetzteil"]').count())
            L.pruefe(pg.locator("#ringliste [data-netzteil]").count() == 0, "vorher keine Marke „Netzteil“")
            pg.locator('#ringliste [data-a="rlNetzteil"][data-adresse="97"]').click(); pg.wait_for_selector("dialog[open] #f-ort")
            L.pruefe("an Modul 97" in pg.inner_text("dialog[open] #nt-modul"), "Netzteil-Dialog nennt das Modul", pg.inner_text("dialog[open]")[:120])
            pg.fill("dialog[open] #f-ort", "NT Lager <b>Ost</b>"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            N = eintraege(pg, pid, "netz")
            L.pruefe(len(N) == 1 and N[0]["ort"] == "NT Lager <b>Ost</b>" and N[0]["modul"] == "tn_1_1#97", "Netzteil im Entwurf mit modul = tn_1_1#97", N)
            pg.locator('#ringliste details[data-feld="tn_1_1"]').first.evaluate("d => { d.open = true; }")
            L.pruefe(pg.locator('#ringliste [data-netzteil="97"]').count() == 1 and pg.locator('#ringliste [data-netzteil="D12"]').count() == 0, "Ringliste: Marke „Netzteil“ am Modul 97, nicht an D12")
            # Steuerung D12 (Adresse mit Buchstabe), danach Bearbeiten über die Netzteilliste behält modul
            pg.locator('#ringliste [data-a="rlNetzteil"][data-adresse="D12"]').click(); pg.wait_for_selector("dialog[open] #f-ort")
            pg.fill("dialog[open] #f-ort", "NT Steuerung"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(sorted(x["modul"] for x in eintraege(pg, pid, "netz")) == ["tn_1_1#97", "tn_1_1#D12"], "zweites Netzteil an Adresse D12", eintraege(pg, pid, "netz"))
            pg.evaluate("document.querySelector('#ia-reiter [data-r=\"netz\"]').click()"); pg.wait_for_selector('.sl[data-liste="netz"]')
            t = pg.inner_text('.sl[data-liste="netz"]')
            L.pruefe("an Modul 97" in t and "an Modul D12" in t, "Netzteilliste zeigt „an Modul <Adresse>“", t)
            L.pruefe(pg.locator('.sl[data-liste="netz"] b b').count() == 0 and "&lt;b&gt;" in pg.inner_html('.sl[data-liste="netz"]'), "Netzteilliste maskiert die Bezeichnung (esc)")
            pg.locator('.sl[data-liste="netz"] .sl-zeile:has-text("NT Lager") [data-a="iaListeBearb"]').first.click(); pg.wait_for_selector("dialog[open] #f-ort")
            L.pruefe("an Modul" in pg.inner_text("dialog[open] #nt-modul"), "Bearbeiten: Dialog zeigt das Modul weiter an")
            pg.fill("dialog[open] #f-ort", "NT Lager neu"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            N = {x["ort"]: x for x in eintraege(pg, pid, "netz")}
            L.pruefe(N.get("NT Lager neu", {}).get("modul") == "tn_1_1#97", "Bearbeiten behält das Feld modul", N)
            speichere(pg, "pruefung", pid, {"tn_1_1": hol(pg, pid)["tn_1_1"] + [{**tn(5, "", "modul", "ohne Adresse"), "adresse": None}]})
            pg.evaluate("document.querySelector('#ia-reiter [data-r=\"ringe\"]').click()"); pg.wait_for_selector("#ringliste"); pg.locator('#ringliste details[data-feld="tn_1_1"]').first.evaluate("d => { d.open = true; }")
            L.pruefe(pg.locator('#ringliste [data-a="rlNetzteil"]').count() == 2, "kein „＋ Netzteil“ für ein Modul ohne Adresse", pg.locator('#ringliste [data-a="rlNetzteil"]').count())
            # Bestehendes Netzteil ohne modul bleibt ohne Verweis (Anlage a1 hat n1 „BMZ“)
            L.pruefe("modul" not in {k: v for k, v in hol(pg, "a1")["netz"][0].items() if v}, "Netzteil ohne modul bleibt ohne modul")
            # P1.11 (Spec P1.6.4): erneuter Import benennt den Ring um („1“ → „Loop 1“); Steuerung D12 gibt es danach zweimal in Zentrale 1
            speichere(pg, "pruefung", pid, {"tn_1_1": None})
            netz_a1 = hol(pg, "a1")["netz"]   # Review P1.11: Netzteil im Bestand mit Verweis auf Modul 97 – während der IBN gesperrt
            speichere(pg, "anlage", "a1", {"netz": netz_a1 + [{"id": "nb", "ort": "NT Bestand", "modul": "tn_1_1#97"}]})
            neu = [{**tn(1, "1", "melder", "ORM"), "ring": "Loop 1"}, {**tn(2, "97", "modul", "Eingangsmodul"), "ring": "Loop 1"}, {**tn(3, "D12", "steuerung", "Steuerung"), "ring": "Loop 1"},
                   {**tn(1, "D12", "steuerung", "Steuerung"), "ring": "Loop 2"}]
            pg.evaluate("async T => (await import('./js/bsbeditor.js')).teilnehmerSpeichern('%s', T)" % pid, neu)
            N = {x["ort"]: x for x in eintraege(pg, pid, "netz")}
            L.pruefe(N["NT Lager neu"].get("modul") == "tn_1_Loop1#97", "eindeutiges Modul 97 in Zentrale 1: Verweis still angepasst (tn_1_Loop1#97)", N)
            L.pruefe(N["NT Steuerung"].get("modul") == "tn_1_1#D12", "D12 zweimal: Verweis bleibt stehen", N)
            nb = [n for n in hol(pg, "a1")["netz"] if n.get("id") == "nb"]
            L.pruefe(nb and nb[0].get("modul") == "tn_1_1#97", "Bestand (a.netz) bleibt in der IBN unverändert, auch bei eindeutigem Modul", nb)
            pg.evaluate("document.querySelector('#ia-reiter [data-r=\"ringe\"]').click()"); pg.wait_for_selector("#rl-verweise")
            hv = pg.inner_text("#rl-verweise")
            L.pruefe("⚠ Modul nicht gefunden – bitte neu zuordnen" in hv and "NT Steuerung" in hv and "NT Lager" not in hv, "Ringliste: Hinweis nur am Netzteil mit offenem Verweis", hv)
            L.pruefe("NT Bestand" in hv and "in der Anlagentechnik" in hv and pg.locator('#rl-verweise select').count() == 1, "Bestand: Hinweis ohne Auswahl (in der Anlagentechnik zuordnen)", hv)
            o = [x[1] for x in optionen(pg, '#rl-verweise select[data-c="rlModul"]')]
            L.pruefe(o == ["", "tn_1_Loop1#97", "tn_1_Loop1#D12", "tn_1_Loop2#D12"], "Auswahl: Module und Steuerungen der Zentrale (ohne Melder)", o)
            pg.select_option('#rl-verweise select[data-c="rlModul"]', "tn_1_Loop2#D12")
            warte(pg, "!document.querySelector('#rl-verweise select')")
            N = {x["ort"]: x for x in eintraege(pg, pid, "netz")}
            L.pruefe(N["NT Steuerung"].get("modul") == "tn_1_Loop2#D12", "Auswahl setzt den Verweis im Entwurf", N)
            # Anlagentechnik › Netzteile: Hinweis mit Auswahl, der Benutzer ordnet zu; nur der gewählte Eintrag ändert sich
            pg.goto(U.host + "/#/anlage/a1/technik/netz"); pg.locator('.sl-zeile[data-id="nb"]', has_text="Modul nicht gefunden").locator(".sl-kopf").click(); pg.wait_for_selector('select[data-c="netzModul"]')   # Zeile zeigt die Marke, Auswahl steht in den Einzelheiten
            L.pruefe(pg.locator('[data-verweis]').count() == 1 and "Modul nicht gefunden" in pg.inner_text('[data-verweis="nb"]'), "Anlagentechnik: Hinweis am Netzteil im Bestand")
            o = [x[1] for x in optionen(pg, 'select[data-c="netzModul"]')]
            L.pruefe(o == ["", "tn_1_Loop1#97", "tn_1_Loop1#D12", "tn_1_Loop2#D12"], "Anlagentechnik: Auswahl der Module aus der Ringliste der IBN", o)
            vor = [n for n in hol(pg, "a1")["netz"] if n.get("id") != "nb"]
            pg.select_option('select[data-c="netzModul"]', "tn_1_Loop1#97"); warte(pg, "!document.querySelector('select[data-c=\"netzModul\"]')")
            na = hol(pg, "a1")["netz"]
            L.pruefe([n for n in na if n.get("id") == "nb"][0].get("modul") == "tn_1_Loop1#97" and [n for n in na if n.get("id") != "nb"] == vor, "Auswahl ändert nur modul des gewählten Netzteils", na)
        if teil("typwahl"):
            # P1.10 (Liste 15.12.2026, Kleinigkeiten D3, D4, E5)
            pg.set_viewport_size({"width": 1300, "height": 950})
            pg.goto(U.host + "/#/anlage/a1"); pg.wait_for_selector("h1")
            pid = ibn_starten(pg)
            def geraete_reiter():
                pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
                reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]'); pg.wait_for_selector('[data-a="iaListeNeu"][data-l="geraeteliste"]')
            geraete_reiter()
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            typen = lambda: [x for x in optionen(pg, "dialog[open] #f-typ") if x[1] and not x[1].startswith("\u0001")]
            L.pruefe(typen() == [], "D3: ohne Hersteller und ohne Suchtext keine Typliste", len(typen()))
            pg.fill("dialog[open] #f-typsuche", "FSD basic")
            t1 = typen(); L.pruefe(t1 and all("FSD basic" in x[2] for x in t1), "D3: mit Suchtext ohne Hersteller passende Typen", t1[:3])
            # Freitext-Hersteller bleibt nach der Typwahl
            pg.select_option("dialog[open] #f-kat", "fwp")
            pg.select_option("dialog[open] #f-hersteller", "\u0001frei"); pg.fill("dialog[open] #f-hersteller", "Muster AG"); pg.press("dialog[open] #f-hersteller", "Tab")
            L.pruefe(any(x[1] == "FSD basic PZ" for x in typen()), "Freitext-Hersteller mit Suchtext: Typen aller Marken", typen()[:3])
            pg.select_option("dialog[open] #f-typ", "FSD basic PZ")
            L.pruefe(pg.input_value("dialog[open] #f-hersteller") == "Muster AG", "D3: Freitext-Hersteller „Muster AG“ bleibt nach der Typwahl", pg.input_value("dialog[open] #f-hersteller"))
            pg.select_option("dialog[open] #f-unterart", "FSD")
            L.pruefe(pg.input_value("dialog[open] #f-typ") == "FSD basic PZ", "D3: Typ bleibt beim Wechsel der Unterart, solange er passt", pg.input_value("dialog[open] #f-typ"))
            pg.select_option("dialog[open] #f-unterart", "FAT")
            L.pruefe(pg.input_value("dialog[open] #f-typ") == "", "Typ entfällt, wenn er nicht mehr passt (FAT)", pg.input_value("dialog[open] #f-typ"))
            pg.select_option("dialog[open] #f-unterart", "FSD"); pg.select_option("dialog[open] #f-typ", "FSD basic PZ")
            pg.fill("dialog[open] #f-bez", "Depot Muster"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            g = [x for x in eintraege(pg, pid, "geraeteliste") if x.get("bez") == "Depot Muster"]
            L.pruefe(len(g) == 1 and g[0]["hersteller"] == "Muster AG" and g[0]["typ"] == "FSD basic PZ" and "typsuche" not in g[0], "Gerät mit Freitext-Hersteller gespeichert, Suchtext nicht", g)
            # D4: Gerät merkt sich seine Steuergruppe (steuerId) – Umbenennen ändert sie, eine gelöschte kommt nicht zurück
            pg.click('[data-a="iaListeNeu"][data-l="geraeteliste"]'); pg.wait_for_selector("dialog[open] #f-kat")
            pg.select_option("dialog[open] #f-kat", "modul"); pg.fill("dialog[open] #f-bez", "Lüftung A"); pg.check("dialog[open] #f-alsSteuer")
            ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            m = [x for x in eintraege(pg, pid, "geraeteliste") if x.get("bez") == "Lüftung A"][0]; st = eintraege(pg, pid, "steuer")
            L.pruefe(len(st) == 1 and st[0]["gruppe"] == "Lüftung A" and m.get("steuerId") == st[0]["id"], "Gerät merkt die Id seiner Steuergruppe (steuerId)", [m, st])
            bearb = lambda mid: (pg.click('.sl[data-liste="geraeteliste"] [data-a="iaListeBearb"][data-id="%s"]' % mid), pg.wait_for_selector("dialog[open] #f-kat"))
            bearb(m["id"]); pg.fill("dialog[open] #f-bez", "Lüftung B"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            st = eintraege(pg, pid, "steuer")
            L.pruefe(len(st) == 1 and st[0]["gruppe"] == "Lüftung B" and st[0]["id"] == m["steuerId"], "Umbenennen des Geräts benennt die gemerkte Steuergruppe um (keine neue)", st)
            speichere(pg, "pruefung", pid, {"el_steuer_" + m["steuerId"]: {**st[0], "weg": True}})
            geraete_reiter(); bearb(m["id"]); pg.fill("dialog[open] #f-anz", "2"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            L.pruefe(eintraege(pg, pid, "steuer") == [], "gelöschte Steuergruppe kommt beim erneuten Speichern nicht zurück", eintraege(pg, pid, "steuer"))
            bearb(m["id"]); pg.uncheck("dialog[open] #f-alsSteuer"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            bearb(m["id"]); pg.check("dialog[open] #f-alsSteuer"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            st = eintraege(pg, pid, "steuer"); m2 = [x for x in eintraege(pg, pid, "geraeteliste") if x["id"] == m["id"]][0]
            L.pruefe(len(st) == 1 and st[0]["gruppe"] == "Lüftung B" and m2.get("steuerId") == st[0]["id"] != m["steuerId"], "Haken erneut gesetzt: neue Steuergruppe, Gerät merkt die neue Id", [st, m2.get("steuerId")])
            # E5: Klick auf die Kante Netzteil → Modul öffnet den Kabeldialog
            tn = lambda pos, ad, rolle: {"zentrale": "1", "ring": "1", "pos": pos, "adresse": ad, "rolle": rolle, "typ": "X", "mg": 1 if rolle == "melder" else None, "nr": pos if rolle == "melder" else None, "topologieSicher": True}
            speichere(pg, "pruefung", pid, {"tn_1_1": [tn(1, "1", "melder"), tn(2, "97", "modul"), tn(3, "3", "melder")]})
            did = pg.evaluate("""async pid => { const S = await import('./js/speicher.js'), M = await import('./js/bsbeditor.js'), D = await import('./js/dokumenteditor.js'); const p = S.hol(pid), a = S.hol(p.anlage);
                return M.bsbErzeugen(a, p, D.kopfVon(a), 'ringe', { netz: [{ id: 'nx', ort: 'NT Modul', modul: 'tn_1_1#97' }] }); }""", pid)
            pg.goto(U.host + "/#/dokument/" + did); pg.wait_for_selector("#bsb-editor")
            L.pruefe(pg.locator("#bsb-svg .netzkante").count() == 1, "Kante Netzteil → Modul ist im Ringblatt anklickbar", pg.locator("#bsb-svg .netzkante").count())
            pg.locator("#bsb-svg .netzkante path.treffer").first.dispatch_event("click"); pg.wait_for_selector("dialog[open] #bk-kabel")
            L.pruefe(pg.locator("dialog[open] #bk-von").count() == 0 and pg.locator("dialog[open] #bk-text").count() == 1, "Kabeldialog der Kante Netzteil → Modul (ohne von/nach)")
            pg.fill("dialog[open] #bk-text", "24 V Modul"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            kk = [k for k in hol(pg, did)["bild"]["kanten"] if k.get("art") == "versorgung" and any(n["id"] == k["von"] and n.get("netzAn") for n in hol(pg, did)["bild"]["knoten"])]
            L.pruefe(len(kk) == 1 and kk[0]["text"] == "24 V Modul", "Kommentar an der Kante Netzteil → Modul gespeichert", kk)
            # D4: Hinweis „Keine Feuerwehrperipherie erfasst“ nicht im gespeicherten Bild, der Editor zeigt ihn trotzdem
            d0 = pg.evaluate("""async pid => { const S = await import('./js/speicher.js'), M = await import('./js/bsbeditor.js'), D = await import('./js/dokumenteditor.js'); const p = S.hol(pid), a = S.hol(p.anlage);
                return M.bsbErzeugen(a, p, D.kopfVon(a), 'zentrale', {}); }""", pid)
            pg.goto(U.host + "/#/dokument/" + d0); pg.wait_for_selector("#bsb-editor")
            L.pruefe("hinweise" not in hol(pg, d0)["bild"] and pg.locator("#bsb-hinweise").count() == 1, "Bild ohne hinweise gespeichert, Editor zeigt den Hinweis", hol(pg, d0)["bild"].get("hinweise"))
            # D3: offline zeigt die Geräteliste die Kategorie aus der Typliste im Cache („Feuerwehrperipherie“ statt „Sonstige“)
            warte(pg, "!!navigator.serviceWorker && !!navigator.serviceWorker.controller")
            warte(pg, "caches.keys().then(k => Promise.all(k.map(n => caches.open(n).then(c => c.match('geraetetypen.json', { ignoreSearch: true }))))).then(r => r.some(Boolean))")
            # ohne Antwort des Netzes (auch ohne steuernden Service Worker): Typliste direkt aus dem Cache (frisches Modul, fetch schlägt fehl)
            kats = pg.evaluate("""async () => { const f0 = window.fetch; window.fetch = (u, o) => String(u).includes('geraetetypen') ? Promise.reject(new TypeError('offline')) : f0(u, o);
                try { const F2 = await import('./js/fach.js?p110=' + Date.now()); return Object.keys((await F2.geraetetypenLaden()).kategorien || {}); } finally { window.fetch = f0; } }""")
            L.pruefe("fwp" in kats, "Typliste ohne Netz aus dem Cache des Service Workers", kats)
            pg.context.set_offline(True)
            try:
                pg.reload(); pg.wait_for_selector("#haupt")
                pg.goto(U.host + "/#/ibn/" + pid); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
                reiter_klicken(pg, '#ia-reiter [data-r="geraeteliste"]'); pg.wait_for_selector('.sl[data-liste="geraeteliste"]')
                zeile = pg.inner_text('.sl[data-liste="geraeteliste"]')
                L.pruefe("Feuerwehrperipherie" in zeile and "Depot Muster" in zeile, "offline: Geräteliste zeigt „Feuerwehrperipherie“ statt „Sonstige“", zeile[:300])
            finally:
                pg.context.set_offline(False)
        if teil("zentrale"):   # Import & Zentrale (20.12.2026, Task 7): Zusatzfelder, mehrere Zentralen, Hauptzentrale
            ZF = ("znr", "steckplatz", "artnr", "sn", "prod", "sw", "haupt")
            pg.goto(U.host + "/#/anlage/a3/technik/geraeteliste"); pg.wait_for_selector('[data-a="glNeu"]')
            def zentrale_neu(bez, unterart, znr, haupt=False, steckplatz="", sn=""):
                pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
                pg.select_option("dialog[open] #f-kat", "zentrale"); pg.select_option("dialog[open] #f-unterart", unterart)
                pg.fill("dialog[open] #f-bez", bez); pg.select_option("dialog[open] #f-hersteller", "Hekatron")
                pg.fill("dialog[open] #f-znr", znr); pg.fill("dialog[open] #f-steckplatz", steckplatz); pg.fill("dialog[open] #f-sn", sn)
                if haupt: pg.check("dialog[open] #f-haupt")
                ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            pg.click('[data-a="glNeu"]'); pg.wait_for_selector("dialog[open] #f-kat")
            L.pruefe(not any(sichtbar(pg, "dialog[open] #f-" + f) for f in ZF), "Kategorie Sonstige: keine Zusatzfelder der Zentrale")
            pg.select_option("dialog[open] #f-kat", "zentrale")
            L.pruefe(all(sichtbar(pg, "dialog[open] #f-" + f) for f in ZF), "Kategorie Zentrale: Zentrale-Nr., Steckplatz, Art.-Nr., SN, Produktionsdatum, SW, Hauptzentrale")
            ua = [o[1] for o in optionen(pg, "dialog[open] #f-unterart") if o[1] and pg.evaluate("v => !document.querySelector(`dialog[open] #f-unterart option[value='${v}']`).hidden", o[1])]
            L.pruefe(sorted(ua) == ["Baugruppe", "Zentrale"], "Unterarten der Zentrale: Zentrale, Baugruppe", ua)
            pg.select_option("dialog[open] #f-unterart", "Zentrale"); pg.select_option("dialog[open] #f-hersteller", "Hekatron")
            zt = sorted(x[1] for x in optionen(pg, "dialog[open] #f-typ") if x[1] and not x[1].startswith("\u0001"))
            L.pruefe(zt == ["Integral BX", "Integral CX", "Integral EvoxX BX", "Integral EvoxX CX", "Integral EvoxX MX", "Integral MX"], "Hekatron-Zentralen: Integral MX/CX/BX und EvoxX MX/CX/BX", zt)
            pg.select_option("dialog[open] #f-unterart", "Baugruppe")
            zb = [x[1] for x in optionen(pg, "dialog[open] #f-typ") if x[1] and not x[1].startswith("\u0001")]
            L.pruefe("B9-X2-2" in zb and "B9-PSU" in zb and "Integral EvoxX CX" not in zb, "Hekatron-Baugruppen: Teilzentralen und Karten, keine Zentralen", zb[:8])
            L.pruefe(not sichtbar(pg, "dialog[open] #f-haupt") and sichtbar(pg, "dialog[open] #f-steckplatz"), "Baugruppe: ohne Häkchen „Hauptzentrale“")
            pg.select_option("dialog[open] #f-kat", "fwp")
            L.pruefe(not any(sichtbar(pg, "dialog[open] #f-" + f) for f in ZF), "zurück zu Feuerwehrperipherie: Zusatzfelder verschwinden")
            pg.click("dialog[open] [data-zu]")
            zentrale_neu("BMZ Halle 1", "Zentrale", "1", haupt=True, sn="1001")
            zentrale_neu("BMZ Halle 2", "Zentrale", "2", haupt=True, sn="2002")
            zentrale_neu("Ringmodul", "Baugruppe", "2", steckplatz="3", sn="77")
            GL = [g for g in hol(pg, "a3").get("geraeteliste", []) if g.get("kat") == "zentrale"]
            H = [g["bez"] for g in GL if g.get("haupt")]
            L.pruefe(H == ["BMZ Halle 2"], "nur die zuletzt gewählte Hauptzentrale", GL)
            bg = [g for g in GL if g["bez"] == "Ringmodul"]
            L.pruefe(bg and bg[0].get("unterart") == "Baugruppe" and bg[0].get("znr") == "2" and bg[0].get("steckplatz") == "3" and "haupt" not in bg[0] and "prod" not in bg[0], "Baugruppe mit Zentrale-Nr. und Steckplatz, leere Felder nicht gespeichert", bg)
            t = pg.locator('.sl[data-liste="geraeteliste"]').evaluate("e => e.textContent")   # auch die zugeklappten Einzelheiten
            L.pruefe("Hauptzentrale" in t and "Zentrale 2 · Steckplatz 3" in t, "Aufstellung zeigt Hauptzentrale und Steckplatz", t[:400])
            reihe = [x for x in pg.locator('.sl[data-liste="geraeteliste"] .sl-zeile').all_inner_texts() if "BMZ Halle" in x or "Ringmodul" in x]
            L.pruefe(len(reihe) == 3 and "BMZ Halle 1" in reihe[0] and "BMZ Halle 2" in reihe[1] and "Ringmodul" in reihe[2], "Reihenfolge je Zentrale: Zentrale, dann ihre Baugruppen", reihe)
            a = hol(pg, "a3")
            L.pruefe(a.get("hersteller") == "Hekatron", "Hersteller der Anlage aus der Hauptzentrale", a.get("hersteller"))
            # Häkchen an der Hauptzentrale entfernen → die erste Zentrale wird Hauptzentrale (genau eine)
            i = [g.get("bez") for g in a["geraeteliste"]].index("BMZ Halle 2")
            pg.click('[data-a="glBearb"][data-i="%d"]' % i); pg.wait_for_selector("dialog[open] #f-haupt")
            L.pruefe(pg.is_checked("dialog[open] #f-haupt") and pg.input_value("dialog[open] #f-unterart") == "Zentrale", "Bearbeiten: Hauptzentrale und Unterart vorbelegt")
            pg.uncheck("dialog[open] #f-haupt"); ok(pg); warte(pg, "!document.querySelector('dialog[open]')")
            H = [g["bez"] for g in hol(pg, "a3")["geraeteliste"] if g.get("haupt")]
            L.pruefe(H == ["BMZ Halle 1"], "ohne gewählte Hauptzentrale: erste Zentrale", H)
        L.pruefe(not pg.fehler, "keine Skriptfehler", pg.fehler)
        b.close()
finally:
    U.ende()
L.ende()
