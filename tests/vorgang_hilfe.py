"""Kleine Hilfen für Browsertests ohne ibn_helfer (Lastenheft 16.12.2026, Schritt 1).
- Anlagentechnik ist ohne Vorgang schreibgeschützt (1.0): frei() gibt sie als Administrator frei („ohne Vorgang ändern“, gilt für den Tab).
- Jeder Vorgang hängt an einem (internen) Auftrag (1.0a) und öffnet als Phase #/auftrag/<au>/phase-<id>/…: vorgang_id(), abschnitt()."""


def frei(pg, aid=None):
    """Anlage aid (sonst die der aktuellen Adresse) ohne Vorgang änderbar machen und die Seite neu zeichnen"""
    # kein wait_for_function: das wertet das Promise einer async-Funktion sofort als „wahr“
    pg.evaluate("async aid => { const m = await import('./js/speicher.js'); for (let i = 0; i < 300 && !m.hol(aid || location.hash.split('/')[2]); i++) await new Promise(r => setTimeout(r, 100)); }", aid)
    pg.evaluate("async aid => { aid = aid || location.hash.split('/')[2]; if (!(await import('./js/anlage.js')).ohneVorgangFreigeben(aid)) throw new Error('Freigabe nur als Administrator'); (await import('./js/kern.js')).UI.neuZeichnen(); }", aid)


def vorgang_id(pg):
    """Kennung des eben gestarteten Vorgangs (wartet, bis er als Phase offen ist)"""
    pg.wait_for_function("() => location.hash.includes('/phase-')")
    return pg.evaluate("location.hash.split('phase-')[1].split('/')[0]")


def abschnitt(pg, name):
    """Abschnitt der offenen Phase öffnen (abschluss, schritte, maengel …)"""
    pg.wait_for_function("() => location.hash.includes('/phase-')")
    pg.evaluate("n => { location.hash = location.hash.replace(/(phase-[^/]+).*$/, '$1/' + n); }", name)


def zentrale(pg):
    """Startdialog einer IBN an einer Anlage ohne Zentrale (1.9): Hersteller und Typ wählen (wie ibn_helfer.zentrale_waehlen)"""
    pg.wait_for_selector("dialog[open]")
    if pg.locator("dialog[open] #ib-zentrale").count():
        from ibn_helfer import zentrale_waehlen
        zentrale_waehlen(pg)


def unterschrift_spaeter(pg, warten=4000):
    """Lastenheft 16.12.2026 (2.8): Nach dem Abschluss einer Prüfung fragt das Programm nach der Unterschrift – im Test später nachholen."""
    try:
        pg.wait_for_selector("dialog[open] #sigc", timeout=warten)
        pg.locator("dialog[open] [data-zu]").last.click(); pg.wait_for_selector("dialog[open] #sigc", state="detached")
    except Exception:
        pass


def beispielbestand(pg, pfad):
    """Beispielbestand (Servicebuch-Export, tests/beispieldaten/beispielbestand.json) als angemeldeter Administrator über die Schnittstelle
    einlesen und abgleichen – die Einstellungen haben dafür keinen Knopf mehr (Datenübernahme seit 20.12.2026 entfernt)."""
    import json, os
    with open(pfad, encoding="utf-8") as f:
        x = json.load(f)
    # 02.01.2027: Quartalsstand und Prüfmarken gelten je Jahr. Der Bestand trägt sie für 2026 – im laufenden Jahr ebenso eintragen, sonst fehlen sie ab Neujahr
    import datetime
    jahr = str(datetime.date.today().year)
    for z in x["daten"]:
        for feld in ("stand", "marken"):
            v = (z.get("d") or {}).get(feld)
            if isinstance(v, dict) and "2026" in v:
                v.setdefault(jahr, [str(w).replace("2026", jahr, 1) for w in v["2026"]] if isinstance(v["2026"], list) else v["2026"])
    import base64
    with open(os.path.join(os.path.dirname(pfad), "foto_mangel.png"), "rb") as f:
        foto = base64.b64encode(f.read()).decode()
    # Mangel m1 trägt ein Foto (fabc): Dateien gehören nicht zum Export, deshalb einzeln hochladen
    r = pg.evaluate("""async ([x, foto]) => { const SP = await import('./js/speicher.js'); const r = await SP.api('import/servicebuch', { methode: 'POST', daten: x });
      const bytes = Uint8Array.from(atob(foto), c => c.charCodeAt(0));
      await SP.api('dateien?anlage=a1&name=fabc.png&kat=Foto&id=fabc&bezug=mangel:m1', { methode: 'POST', roh: bytes });
      await SP.abgleich(true); return r.bericht.anzahl; }""", [x, foto])
    assert r.get("anlage") == 2, r
    return r


def waehle(pg, liste, wert=None, *, label=None, index=None):
    """Eintrag einer Liste zum Antippen (wahlliste in kern.js, seit 29.12.2026 statt <select size>) wählen: Wert, Text oder Stelle"""
    L = pg.locator(liste + " label")
    if index is not None: z = L.nth(index)
    elif label is not None: z = L.filter(has_text=label).first
    else: z = pg.locator('%s label:has(input[value="%s"])' % (liste, wert))
    z.click()


def pruefschritt(pg, name):
    """Prüfschritt der offenen Wartung/Inspektion über die Wahl oben öffnen (seit 30.12.2026 statt der Spalte „Schritte“); name = Teil der Beschriftung"""
    pg.wait_for_selector("#pp-abschnitt")
    wert = pg.evaluate("n => [...document.querySelectorAll('#pp-abschnitt option')].find(o => o.textContent.includes(n))?.value", name)
    assert wert, "Prüfschritt fehlt: " + name
    pg.select_option("#pp-abschnitt", wert)
    pg.wait_for_function("w => document.querySelector('#pp-abschnitt')?.value === w && location.hash.endsWith('/' + w)", arg=wert)
