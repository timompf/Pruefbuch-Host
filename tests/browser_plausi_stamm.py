"""Browsertest – Plausibilität der Stammdaten und Anlagentechnik (Auftrag vom 27.12.2026, Entwurf 2026-12-27-plausibilitaet-design.md):
Vertrag und Intervall, Hersteller je Anlagentyp, Ansprechpartner, Anlage löschen, Meldegruppen, Netzteile, Geräte.
Aufruf: python tests/browser_plausi_stamm.py"""
import sys, os, re, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import Lauf, aufbauen, browser, hol, liste, speichere, warte, ok
from plausi_helfer import abschnitt_fuer, auf, fehler, zu, fuell

L = Lauf("Plausibilität der Stammdaten und Technik")
E = lambda rid, art, f: {"id": rid, "art": art, "basis": 0, "felder": f}
HEUTE = datetime.date.today(); T = lambda n: (HEUTE + datetime.timedelta(days=n)).isoformat()
A = lambda **f: {"objekt": "o1", "kunde": "k1", "typ": "BMA", "vertrag": "Premium", "intervall": 3, "start": 1, "soll": [True] * 4, "gruppen": [], "netz": [], "steuer": [], "seiten": {}, **f}
GR = lambda mg, typ, art, n: {"id": "g%d" % mg, "mg": mg, "typ": typ, "art": art, "melder": [{"nr": i + 1} for i in range(n)]}
U = aufbauen(anlage={"kunde": "k1", "bez": "BMZ Halle", "vertrag": "Premium", "intervall": 3, "start": 1, "soll": [True] * 4}, weitere=(
    E("aL", "anlage", A(bez="Zum Löschen", anr="L-1")), E("aM", "anlage", A(bez="Mit Auftrag", anr="L-2")), E("aR", "anlage", A(bez="RWA Halle", anr="R-1", typ="RWA")),
    E("aG", "anlage", A(bez="Gruppen", anr="G-1", gruppen=[GR(1, "auto", "ORM", 3), GR(2, "auto", "ORM", 2)], netz=[{"id": "n1", "ort": "Zentrale", "anz": "2", "ah": "12", "bf": "1,25", "ir": "100", "ia": "200", "ul": "27,3", "ua": "26"}])),
    E("tL", "termin", {"anlage": "aL", "art": "Nachschau", "datum": T(5), "techniker": "Ada Admin"}), E("mL", "mangel", {"anlage": "aL", "text": "lose", "status": "offen", "datum": T(-1), "bezug": {"typ": "frei"}}),
    E("auM", "auftrag", {"anlage": "aM", "anlagen": ["aM"], "nummer": "M-1", "titel": "Umbau", "status": "Beauftragt", "datum": T(-3), "positionen": []}),
    E("oK", "objekt", {"name": "Lager Süd", "strasse": "Weg 1", "plz": "12345", "ort": "Musterstadt", "hname": "Paula Pforte", "htel": "0123", "hmail": "p@example.org", "kontakte": [{"name": "Paula Pforte", "vorname": "Paula", "nachname": "Pforte", "telefon": "0123", "haupt": True}, {"name": "Willi Wart", "vorname": "Willi", "nachname": "Wart"}]}),
))
abschnitt = abschnitt_fuer(L)
OHNE = "Kein Wartungsvertrag"


def anlage(pg, bez):
    return [a for a in liste(pg, "anlage") if a.get("bez") == bez][0]


try:
    with sync_playwright() as p:
        b, pg = browser(U, p); pg.set_default_timeout(8000)
        frei = lambda aid: pg.evaluate("async a => { (await import('./js/anlage.js')).ohneVorgangFreigeben(a); (await import('./js/kern.js')).UI.neuZeichnen(); }", aid)
        plan = lambda: pg.locator('dialog[open] [data-plan="iv"]')
        with abschnitt(pg, "Neue Anlage: Vorbelegung, Vertrag, Hersteller"):
            auf(pg, ["app.js:anlageDialog", [{"kunde": "k1", "objekt": "o1"}]])
            fuell(pg, vertrag=OHNE); L.pruefe(plan().input_value() == "0", "„Kein Wartungsvertrag“ stellt das Intervall auf „keine Wartung“", plan().input_value())
            fuell(pg, vertrag="Premium"); L.pruefe(plan().input_value() == "3", "zurück zum Vertrag: das vorige Intervall steht wieder da", plan().input_value())
            fuell(pg, vertrag=OHNE); plan().select_option("3"); fuell(pg, bez="Ohne Vertrag", zeit="abc"); f = fehler(pg); L.pruefe("Wartungszeit" in f and "Zahl" in f, "Wartungszeit: keine Zahl abgewiesen", f)
            fuell(pg, zeit="2,5"); f = fehler(pg); L.pruefe("Ohne Wartungsvertrag" in f, "Wartungen ohne Vertrag werden nachgefragt", f)
            L.pruefe(fehler(pg) == "" and anlage(pg, "Ohne Vertrag")["zeit"] == 2.5, "zweiter Klick speichert"); zu(pg)
            H = lambda s: pg.evaluate("s => { const i = document.querySelector(`dialog[open] [data-k=hersteller]`); return [...document.getElementById(i.getAttribute('list')).options].map(o => o.value).join('|'); }", s)
            auf(pg, ["app.js:anlageDialog", [{"kunde": "k1", "objekt": "o1"}]]); vor = H(""); fuell(pg, typ="EMA"); pg.wait_for_timeout(150); nach = H(""); L.pruefe(vor != nach and nach, "Herstellerliste folgt dem Anlagentyp", [vor[:60], nach[:60]])
            L.pruefe(pg.input_value('dialog[open] [data-k="bez"]').startswith("Einbruch"), "Bezeichnung folgt weiter dem Typ", pg.input_value('dialog[open] [data-k="bez"]')); zu(pg)
        with abschnitt(pg, "Kunde, Objekt und Anlage in einem Dialog"):
            auf(pg, ["A.neueAnlage", {}])
            L.pruefe(pg.input_value("#a-bez") == "Brandmeldeanlage", "Bezeichnung der Anlage ist vorbelegt", pg.input_value("#a-bez"))
            for k, v in {"k-name": "Neu GmbH", "k-nr": "N-1", "k-strasse": "Weg 2", "k-plz": "1234", "k-ort": "Ort", "k-email": "kaputt", "o-name": "Neubau", "o-strasse": "Weg 2", "o-plz": "12345", "o-ort": "Ort", "o-hname": "Hans Haus", "a-bez": "BMZ Neu"}.items(): pg.fill("#" + k, v)
            pg.select_option("#a-vertrag", "Premium"); pg.locator('#nk-af [data-plan="iv"]').select_option("3")
            f = fehler(pg); L.pruefe("Telefon" in f, "genannter Ansprechpartner braucht ein Telefon", f); pg.fill("#o-hname", "keine")
            f = fehler(pg); L.pruefe("E-Mail" in f, "ungültige E-Mail des Kunden abgewiesen", f); pg.fill("#k-email", "")
            f = fehler(pg); L.pruefe("PLZ" in f and "1234" in f, "ungewöhnliche PLZ wird nachgefragt", f); fehler(pg); pg.wait_for_timeout(300)
            o = [x for x in liste(pg, "objekt") if x["name"] == "Neubau"]; L.pruefe(len(o) == 1 and not o[0].get("kontakte") and not o[0].get("hname"), "„keine“ legt keinen Ansprechpartner namens „keine“ an", o); zu(pg)
        with abschnitt(pg, "Ansprechpartner"):
            auf(pg, ["app.js:kontaktDialog", ["oK", 0]]); pg.click('dialog[open] button[value="weg"]'); pg.wait_for_timeout(250)
            L.pruefe(pg.locator("dialog[open]").count() == 1 and len(hol(pg, "oK")["kontakte"]) == 2, "Entfernen fragt nach"); ok(pg); pg.wait_for_timeout(300); o = hol(pg, "oK")
            L.pruefe(len(o["kontakte"]) == 1 and not o.get("hname") and not o.get("htel") and not o.get("hmail"), "ohne Hauptansprechpartner bleibt kein alter Name auf Laufzettel und Objekt stehen", [o.get("hname"), o.get("htel")]); zu(pg)
        with abschnitt(pg, "Kunde und Objekt bearbeiten"):
            auf(pg, ["app.js:kundeBearbeiten", ["k1"]]); fuell(pg, name="Musterbau GmbH", nr="1", strasse="Weg 1", ort="Ort", plz="12345", email="a@b"); L.pruefe("E-Mail" in fehler(pg), "Kunde: ungültige E-Mail abgewiesen"); fuell(pg, email="a@example.org", plz="99"); L.pruefe("PLZ" in fehler(pg), "Kunde: PLZ nachgefragt"); zu(pg)
        with abschnitt(pg, "Anlage bearbeiten"):
            auf(pg, ["anlage.js:anlageBearbeiten", ["aR"]]); fuell(pg, vertrag=OHNE); L.pruefe(plan().input_value() == "0", "Bearbeiten: Intervall folgt dem Vertrag"); plan().select_option("12"); L.pruefe("Ohne Wartungsvertrag" in fehler(pg), "Bearbeiten: Wartung ohne Vertrag nachgefragt"); zu(pg)
        with abschnitt(pg, "Anlage löschen"):
            for aid in ("aM", "aL"):
                pg.goto(U.host + "/#/anlage/" + aid); pg.wait_for_selector("#an-haupt"); pg.evaluate("() => { document.querySelectorAll('.toast').forEach(t => t.remove()); import('./js/kern.js').then(K => { K.A.anlageLoeschen(); }); }"); pg.wait_for_timeout(400)
                if aid == "aM": L.pruefe(pg.locator("dialog[open]").count() == 0 and "M-1" in pg.inner_text("body"), "Anlage mit offenem Auftrag lässt sich nicht löschen", pg.inner_text("body")[-200:]); zu(pg)
            t = pg.inner_text("dialog[open]"); L.pruefe("1 offener Mangel" in t and "1 offener Termin" in t, "Rückfrage nennt offene Mängel und Termine", t)
            ok(pg); pg.wait_for_timeout(400); L.pruefe(not hol(pg, "aL") and not hol(pg, "tL"), "mit der Anlage verschwinden ihre offenen Termine", hol(pg, "tL"))
        with abschnitt(pg, "Meldegruppen"):
            pg.goto(U.host + "/#/anlage/aG/technik/gruppen"); pg.wait_for_selector("#an-haupt"); frei("aG"); pg.wait_for_selector('[data-a="gruppeNeu"]')
            pg.click('[data-a="gruppeNeu"]'); pg.wait_for_selector("dialog[open]"); fuell(pg, art="DKM"); L.pruefe(pg.input_value('dialog[open] [data-k="typ"]') == "hand", "Art der Gruppe folgt dem Meldertyp"); fuell(pg, typ="auto"); pg.fill("#mw-bis", "3"); L.pruefe("DKM" in fehler(pg), "Meldertyp passt nicht zur Art: nachgefragt")
            fuell(pg, typ="hand", alter="13.2020"); L.pruefe("Melderalter" in fehler(pg), "unlesbares Melderalter abgewiesen"); fuell(pg, alter=str(HEUTE.year + 2)); L.pruefe("Zukunft" in fehler(pg), "Melderalter in der Zukunft abgewiesen"); zu(pg)
            pg.click('[data-a="gruppenSchnell"]'); pg.wait_for_selector("dialog[open]"); z = pg.locator("#gs-zeilen tr").first; z.locator('[data-f="anz"]').fill("40"); f = fehler(pg); L.pruefe("Normgrenze" in f and "32" in f, "Mehrere anlegen: Normgrenze nachgefragt", f)
            z.locator('[data-f="anz"]').fill("4"); z.locator('[data-f="art"]').select_option("FSE"); fehler(pg); pg.wait_for_timeout(300); zu(pg); g = [x for x in hol(pg, "aG")["gruppen"] if x["mg"] == 3]; L.pruefe(g and g[0]["typ"] == "hand", "Mehrere anlegen: FSE ist nicht automatisch", g)
        with abschnitt(pg, "Meldegruppe im Vorgang"):
            pid = pg.evaluate("async h => { const S = await import('./js/speicher.js'); return S.speichere('pruefung', null, { anlage: 'aG', art: 'Anlagenänderung', jahr: +h.slice(0, 4), tage: [h], datum: h, techniker: ['Ada Admin'], status: 'laufend' }); }", T(0))
            pg.goto(U.host + "/#/ibn/%s/anlage" % pid); pg.wait_for_selector("#iinhalt, #haupt h2"); auf(pg, ["A.iaGruppeNeu", {}]); fuell(pg, art="DKM"); fuell(pg, typ="auto"); pg.fill("#mw-bis", "12"); f = fehler(pg); L.pruefe("DKM" in f, "Entwurf: Meldertyp passt nicht zur Art", f); fuell(pg, typ="hand"); f = fehler(pg); L.pruefe("Normgrenze" in f and "10" in f, "Entwurf: Normgrenze", f); zu(pg)
            auf(pg, ["ibnanlage.js:listeDialog", ["netz", None]]); fuell(pg, ort="Nebenraum", ub="24", anz="3"); f = fehler(pg); L.pruefe("3 Akkus" in f, "Entwurf: ungerade Akkuzahl bei 24 V nachgefragt", f); fuell(pg, anz="2", ir="viel"); f = fehler(pg); L.pruefe("Ruhestrom" in f, "Entwurf: Ruhestrom keine Zahl", f); zu(pg)
            speichere(pg, "pruefung", pid, {"status": "abgebrochen"})
        with abschnitt(pg, "Netzteile und Geräte"):
            pg.goto(U.host + "/#/anlage/aG/technik/netz"); pg.wait_for_selector('[data-a="netzNeu"]'); t = pg.inner_text("#haupt")
            L.pruefe("ungewöhnlich" not in t, "24-V-Netzteil ohne eingetragene Betriebsspannung: Messwerte gelten nicht als ungewöhnlich", t[-400:])
            speichere(pg, "vorgaben", "vorgaben", {"akkuJahre": 5}); pg.evaluate("async () => (await import('./js/kern.js')).UI.neuZeichnen()"); L.pruefe("Akkutausch nach 5 Jahren" in pg.inner_text("#haupt"), "Frist des Akkutauschs steht wie eingestellt im Hinweis")
            pg.click('[data-a="netzNeu"]'); pg.wait_for_selector("dialog[open]"); fuell(pg, ort="Neu", einbau=T(20)); L.pruefe("Zukunft" in fehler(pg), "Akku-Einbau in der Zukunft nachgefragt"); zu(pg)
        L.pruefe(not pg.fehler, "keine Fehler im Browser", pg.fehler[:3])
        b.close()
finally:
    U.ende()
L.ende()
