"""Einstellungen nach der Gliederung des Auftraggebers (22.12.2026): Reiter mit Abschnitten, „Abgleich“ (eigenes Gerät) und „Geräte“ (Verwaltung) getrennt seit 30.12.2026, „Über das Programm“ abgesetzt am Ende; am Handy
Zeile „Bereiche ›“ mit Schublade, untere Leiste blättert erst durch die Abschnitte, dann zum nächsten Reiter; Rechte gelten je Abschnitt.
„Benutzer“ zeigt je Person Konto, Technikernamen und Geräte; die Darstellung gilt für das Konto oder nur für das Gerät."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *
from sicherheit_test import req

L = Lauf("browser_einstellungen")
SOLL = [("konto", "Mein Konto", ["Anmeldung", "E-Mail", "Meine Geräte", "Darstellung"]), ("abgleich", "Abgleich", ["Stand", "Daten auf dem Gerät", "Konflikte"]), ("dokumente", "Dokumente", ["Logo", "Vorlagen"]), ("benutzer", "Benutzer & Rechte", ["Benutzer", "Rechte"]),
        ("kataloge", "Kataloge", ["Anlagentypen", "Hersteller & Typen", "Symbole", "Auswahllisten", "Prüfregeln", "Checklisten & TAB", "Arbeitszeit & Notdienst", "Import"]),
        ("geraete", "Geräte", ["Alle Geräte", "Kopplung", "Vorgaben"]), ("server", "Server & Sicherung", ["Zustand", "Sicherung", "Papierkorb", "Archiv", "Aufbewahrung", "Mail-Postfach", "Serverprotokoll"]), ("info", "Über das Programm", [])]
# frühere Adressen (bis 1.24.2) → heutige Stelle
ALT = {"": "konto", "mail": "konto/mail", "geraet": "konto/geraete", "dieses": "konto/darstellung", "darstellung": "konto/darstellung", "abgleich/darstellung": "konto/darstellung", "dieses/abgleich": "abgleich", "dieses/info": "info",
       "firma": "dokumente", "techniker": "benutzer", "benutzer/techniker": "benutzer", "pruefvorgaben": "kataloge", "anlagentypen": "kataloge", "pruefvorgaben/fristen": "kataloge/pruefregeln", "pruefung": "kataloge/pruefregeln",
       "vorgaben": "kataloge/pruefregeln", "pruefvorgaben/checklisten": "kataloge/checklisten", "checklisten": "kataloge/checklisten", "listen": "kataloge/listen", "listen/hersteller": "kataloge/hersteller", "hersteller": "kataloge/hersteller",
       "listen/symbole": "kataloge/symbole", "symbole": "kataloge/symbole", "listen/import": "kataloge/import", "importvorlagen": "kataloge/import", "uebernahme": "kataloge/import",
       "abgleich/geraete": "geraete", "abgleich/kopplung": "geraete/kopplung", "geraete/konflikte": "abgleich/konflikte", "konflikte": "abgleich/konflikte"}


def anmelden(b, U, w, h, touch=True, login="admin", pw=None):
    c = b.new_context(viewport={"width": w, "height": h}, is_mobile=touch, has_touch=touch, service_workers="block")
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    pg.goto(U.host); pg.fill("#f-login", login); pg.fill("#f-passwort", pw or PW[login]); pg.click("#anm button.primaer"); pg.wait_for_selector("#haupt h1")
    return pg


def geh(pg, h):
    pg.goto(pg.url.split("#")[0] + h); pg.wait_for_selector("#einh h2"); pg.wait_for_timeout(300)


def tasten(pg):
    pg.wait_for_timeout(200); return [x.inner_text() for x in pg.query_selector_all("#wechsel button") if x.is_visible()]


def abgeglichen(pg):
    for _ in range(60):
        if pg.evaluate("async () => { const S = await import('/js/speicher.js'); return S.S.offen === 0 && !!S.S.zuletzt; }"):
            return
        time.sleep(0.25)


design = lambda pg: pg.evaluate("[document.documentElement.dataset.modus || '', document.documentElement.dataset.farbe || '']")

U = aufbauen()
try:
    with sync_playwright() as p:
        b = starten(p)
        pg = anmelden(b, U, 390, 844)
        geh(pg, "#/einstellungen/kataloge/symbole")
        t = pg.inner_text("#an-handy"); L.pruefe("Kataloge" in t and "Bereiche" in t and not pg.is_visible(".einstellnav"), "Handy: Zeile nennt den Reiter, Schublade zu", t)
        L.pruefe(tasten(pg) == ["‹ Hersteller & Typen", "Auswahllisten ›"], "untere Leiste blättert die Abschnitte", tasten(pg))
        geh(pg, "#/einstellungen/kataloge/import"); L.pruefe(tasten(pg)[-1] == "Geräte ›", "am letzten Abschnitt geht es zum nächsten Reiter", tasten(pg))
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350)
        n = [x.strip() for x in pg.locator(".einstellnav .ein-name").all_inner_texts()]
        L.pruefe(pg.is_visible(".einstellnav") and n == [s[1] for s in SOLL] and pg.locator(".einstellnav .menuegruppe").count() == 0, "Schublade: 7 Reiter und „Über das Programm“", n)
        L.pruefe("Anmeldung · E-Mail · Meine Geräte · Darstellung" in pg.inner_text(".einstellnav"), "Abschnitte stehen klein unter dem Reiter")
        L.pruefe(pg.evaluate("document.activeElement?.getAttribute('aria-current')") == "page", "Fokus auf dem geöffneten Reiter")
        L.pruefe(min(pg.evaluate("[...document.querySelectorAll('.einstellnav > a')].map(a => a.offsetHeight)")) >= 44, "Einträge mindestens 44 px")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); L.pruefe(not pg.is_visible(".einstellnav"), "Esc schließt die Schublade")
        pg.click("#an-handy .an-auf"); pg.wait_for_timeout(350); pg.click('.einstellnav a:has-text("Mein Konto")'); pg.wait_for_selector("#pwf"); pg.wait_for_timeout(300)
        L.pruefe(not pg.is_visible(".einstellnav") and pg.locator("#ein-abschnitte a.aktiv").first.inner_text() == "Anmeldung", "Antippen öffnet den Reiter und schließt die Schublade")
        # alle Seiten in der vorgegebenen Reihenfolge, Handy ohne Überbreite, Überschrift = Abschnitt
        n = 0
        for k, name, ab in SOLL:
            geh(pg, "#/einstellungen/" + k); ist = [x.strip() for x in pg.locator("#ein-abschnitte a").all_text_contents()]; L.pruefe(ist == ab, "%s: Abschnitte wie vorgegeben" % name, ist)
            for h in pg.evaluate("[...document.querySelectorAll('#ein-abschnitte a')].map(a => a.getAttribute('href'))") or ["#/einstellungen/" + k]:
                geh(pg, h); pg.wait_for_timeout(300); n += 1; u = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                if u > 1 or pg.fehler: L.pruefe(False, "Handy: %s" % h, [u, pg.fehler])
        L.pruefe(n == 30 and not pg.fehler, "alle 30 Seiten am Handy ohne Überbreite und Fehler", [n, pg.fehler])
        geh(pg, "#/einstellungen/konto"); pg.click("#menue-knopf"); pg.click("#mf-abgleich"); pg.wait_for_selector('[data-a="syncJetzt"].primaer'); pg.wait_for_timeout(300)
        L.pruefe(not pg.is_visible("#menue-feld") and pg.evaluate("location.hash") == "#/einstellungen/abgleich", "Handy: ☰ › Abgleich führt direkt zur Seite")
        # reine Funktionen: Rechte je Abschnitt, gekoppeltes Gerät, alte Adressen
        r = pg.evaluate("""async () => { const m = await import('/js/einstellungen.js');
          const n = (f, g) => m.einstellungenReiter(f, g).map(t => t[1]), a = (f, g, k) => m.einstellungenAbschnitte(m.einstellungenReiter(f, g).find(t => t[0] === k), f, g).map(x => x[1]);
          const stufe = (s, R = []) => x => typeof x === 'string' ? R.includes(x) : s >= x, admin = stufe(3, ['kataloge', 'personen', 'geraete', 'sicherung', 'protokoll']);
          return { leser: n(stufe(0), false), kat: n(stufe(1, ['kataloge']), false), pers: a(stufe(2, ['personen']), false, 'benutzer'), tech: a(stufe(1), false, 'abgleich'), pl: a(stufe(2), false, 'abgleich'), geraet: a(admin, true, 'abgleich'), server: a(admin, false, 'server'), sich: a(stufe(2, ['sicherung']), false, 'server'), sgeraet: n(admin, true) }; }""")
        L.pruefe(r["leser"] == ["Mein Konto", "Abgleich", "Über das Programm"], "Benutzer: nur Konto, Abgleich und Über", r)
        L.pruefe(r["kat"] == ["Mein Konto", "Abgleich", "Kataloge", "Über das Programm"], "Recht „Kataloge“ zeigt die Kataloge", r)
        L.pruefe(r["pers"] == ["Benutzer"], "Recht „Technikerliste“ zeigt Benutzer, nicht Rechte", r)
        L.pruefe(r["tech"] == ["Stand", "Daten auf dem Gerät"] and r["pl"] == ["Stand", "Daten auf dem Gerät", "Konflikte"], "Techniker: nur das eigene Gerät, Projektleiter: dazu Konflikte", r)
        L.pruefe(r["geraet"] == ["Stand", "Verbindung", "Daten auf dem Gerät"] and "Geräte" not in r["sgeraet"], "gekoppeltes Gerät: dazu die Verbindung, keine Geräteverwaltung", r)
        ohne = ["Zustand", "Sicherung", "Papierkorb", "Aufbewahrung"]; L.pruefe(len(r["server"]) == 7 and r["sich"] == ohne and "Server & Sicherung" not in r["sgeraet"], "Archiv nur für Administratoren, der ganze Punkt nur am Server", r)
        z = pg.evaluate("async A => { const m = await import('/js/einstellungen.js'); return A.map(x => { const [t, a = ''] = x.split('/'); return m.einstellungenZiel(t, a).filter(Boolean).join('/'); }); }", list(ALT))
        falsch = [(a, i, s) for a, i, s in zip(ALT, z, ALT.values()) if i != s]; L.pruefe(not falsch, "alle %d früheren Adressen führen zur neuen Stelle" % len(ALT), falsch)
        z = pg.evaluate("async A => { const m = await import('/js/einstellungen.js'); return A.filter(x => { const [t, a = ''] = x.split('/'); return m.einstellungenZiel(t, a).filter(Boolean).join('/') !== x; }); }", sorted(set(ALT.values())))
        L.pruefe(not z, "neue Adressen bleiben stehen", z)

        # PC: Benutzer mit Konto, Technikernamen und Geräten
        pg = anmelden(b, U, 1366, 768, touch=False); abgeglichen(pg); geh(pg, "#/einstellungen/kataloge/symbole"); pg.wait_for_timeout(600)
        L.pruefe(pg.locator("#ein-abschnitte > a:visible").count() == 8, "PC: alle 8 Abschnitte der Kataloge sichtbar, nichts hinter „Mehr“", pg.locator("#ein-abschnitte > a:visible").all_inner_texts())
        stil = pg.add_style_tag(content="*{font-family:'DejaVu Sans',Verdana,sans-serif!important}"); pg.set_viewport_size({"width": 1365, "height": 768}); pg.wait_for_timeout(400)
        L.pruefe(pg.locator("#ein-abschnitte > a:visible").count() == 8, "auch mit breiter Schrift (Linux, GitHub)", pg.locator("#ein-abschnitte > a:visible").all_inner_texts()); stil.evaluate("e => e.remove()"); pg.set_viewport_size({"width": 1366, "height": 768}); pg.wait_for_timeout(300)
        L.pruefe(pg.is_visible(".einstellnav") and not pg.is_visible("#an-handy") and not pg.is_visible(".ein-unter") and pg.locator(".einstellnav").bounding_box()["height"] < 768 - 64, "PC: Menü links ganz sichtbar, ohne Rollen")
        tid = req(U.host, "/api/benutzer", {"login": "tina", "name": "Tina Test", "rolle": "Techniker", "passwort": "start12345"}, U.tok["admin"])[1]["id"]
        tk = req(U.host, "/api/anmelden", {"login": "tina", "passwort": "start12345", "geraet": "Firefox"})[1]["token"]; req(U.host, "/api/passwort", {"alt": "start12345", "neu": "tinageheim1"}, tk)
        req(U.host, "/api/benutzer", {"login": "lena", "name": "Lena Leser", "rolle": "Benutzer", "passwort": "start12345"}, U.tok["admin"])
        speichere(pg, "anlage", "a1", {"techniker": "Paul Ohnekonto"})
        geh(pg, "#/einstellungen/benutzer"); pg.wait_for_selector("table.k-benutzer")
        z = pg.locator("table.k-benutzer tr", has_text="Tina Test"); t = z.inner_text()
        L.pruefe(z.count() == 1 and "tina" in t and "Techniker" in t and "im Browser" in t and z.locator('[data-a="bnRechte"]').count() == 1, "Zeile der Person: Konto, Rolle, Geräte, Rechte", t)
        L.pruefe(pg.locator("table.k-benutzer tr", has_text="Lena Leser").count() == 1, "Konto mit der Rolle „Benutzer“ steht mit in der Liste")
        L.pruefe("Mit Konto" in pg.inner_text("#einh") and "Techniker ohne Konto" in pg.inner_text("#einh"), "getrennt nach „Mit Konto“ und „Techniker ohne Konto“")
        z.locator('[data-a="bnZugang"]').click(); pg.wait_for_selector("dialog[open] #kp-b"); L.pruefe(pg.input_value("#kp-b") == tid, "„＋ Gerät“ wählt das Konto der Zeile vor"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.locator("table.k-benutzer tr", has_text="Paul Ohnekonto").locator('[data-a="peKontoNeu"]').click(); pg.wait_for_selector("dialog[open] #f-login")
        L.pruefe(pg.input_value("dialog[open] #f-name") == "Paul Ohnekonto", "„Konto anlegen“ belegt den Namen vor"); pg.fill("dialog[open] #f-login", "paul"); ok(pg)
        warte(pg, "[...document.querySelectorAll('table.k-benutzer tr')].some(r => r.innerText.includes('Paul Ohnekonto') && r.innerText.includes('paul'))", 8000)
        P = [x for x in liste(pg, "person") if x["name"] == "Paul Ohnekonto"]; K = {x["login"]: x["id"] for x in req(U.host, "/api/benutzer", None, U.tok["admin"])[1]["liste"]}
        L.pruefe(len(P) == 1 and P[0].get("konto") == K.get("paul"), "Techniker und neues Konto sind verknüpft", [P, K])
        geh(pg, "#/einstellungen/benutzer/rechte"); pg.wait_for_selector("table.k-rechte")
        L.pruefe(pg.locator("table.k-rechte tr", has_text="Tina Test").locator('[data-a="bnRechte"]').count() == 1 and pg.locator("#rollenvorgaben").count() == 1, "Rechte: je Benutzer und je Rolle")

        # Darstellung: für das Konto (alle Geräte) oder nur dieses Gerät
        geh(pg, "#/einstellungen/konto/darstellung"); L.pruefe(pg.is_checked('#ds-gilt [value="konto"]'), "Darstellung gilt ohne eigene Wahl für das Konto")
        pg.select_option('[data-k="farbe"]', "marine"); abgeglichen(pg)
        p2 = anmelden(b, U, 1200, 800, touch=False); warte(p2, "document.documentElement.dataset.farbe === 'marine'", 8000); L.pruefe(design(p2) == ["", "marine"], "zweites Gerät desselben Kontos übernimmt sie", design(p2))
        geh(p2, "#/einstellungen/konto/darstellung"); p2.check('#ds-gilt [value="geraet"]'); p2.wait_for_timeout(300); p2.select_option('[data-k="farbe"]', "gruen"); abgeglichen(p2); pg.evaluate("async () => (await import('/js/speicher.js')).abgleich()"); pg.wait_for_timeout(800)
        L.pruefe(design(p2) == ["", "gruen"] and design(pg) == ["", "marine"], "„nur dieses Gerät“ ändert die anderen Geräte nicht", [design(p2), design(pg)])
        p2.reload(); p2.wait_for_selector("#haupt h1"); p2.wait_for_timeout(1200); L.pruefe(design(p2) == ["", "gruen"], "… und bleibt nach dem Neuladen", design(p2))
        geh(p2, "#/einstellungen/konto/darstellung"); p2.check('#ds-gilt [value="konto"]'); p2.wait_for_timeout(400); L.pruefe(design(p2) == ["", "marine"], "zurück auf „mein Konto“: Darstellung des Kontos", design(p2))
        p3 = anmelden(b, U, 1200, 800, touch=False, login="tina", pw="tinageheim1"); abgeglichen(p3); p3.wait_for_timeout(500); L.pruefe(design(p3) == ["", ""], "anderes Konto: unverändert Standard", design(p3))
        geh(p3, "#/einstellungen/konto/darstellung"); p3.select_option('[data-k="modus"]', "dunkel"); abgeglichen(p3)
        d = [e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.tok["admin"])[1]["eintraege"] if e["id"] == "darstellung"][0]; L.pruefe(d.get("b_" + tid) == {"modus": "dunkel"}, "Techniker speichert seine eigene Darstellung am Server", d)
        L.pruefe(not (pg.fehler + p2.fehler + p3.fehler), "keine Fehler im Browser (PC)", pg.fehler + p2.fehler + p3.fehler)
        b.close()
finally:
    U.ende() if hasattr(U, "ende") else None
L.ende()
