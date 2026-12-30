"""Anlage schneller anlegen (Vorgabe Timon 29.12.2026): Übersichten mit den wichtigsten Angaben, Klick klappt nur auf, mehrere Einträge auf einmal,
„Speichern und neu“, Reiter mit Anzahl und „Weiter“ – in der Inbetriebnahme und an der Anlage; Änderungen an Bestandseinträgen weiterer Listen gehen beim Abschluss nicht verloren."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ibn_helfer import *  # noqa: F403
from ibn_helfer import reiter as klick_reiter

U = aufbauen(anlage={"gruppen": [], "steuer": [{"id": "s1", "gruppe": "7", "art": "Aufzug"}], "netz": [{"id": "n1", "ort": "Zentrale", "hersteller": "Muster", "typ": "NT 1", "anz": "2", "ah": "44", "ir": "200", "ia": "900", "din": "30", "einbau": "2020-01-01"}]})
FEHLER = []


def pruefe(b, text):
    print(("ok   " if b else "FEHL ") + text)
    if not b:
        FEHLER.append(text)


def offen(pg):
    pg.wait_for_selector("dialog[open]")


def zu(pg):
    pg.wait_for_selector("dialog[open]", state="detached")


def einfuegen(pg, text):
    pg.evaluate("t=>{const dt=new DataTransfer();dt.setData('text',t);document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}", text)


try:
    with sync_playwright() as p:
        b, pg = browser(U, p, breite=1366)
        js = []
        pg.on("pageerror", lambda e: js.append(str(e)))

        # --- an der Anlage
        technik_frei(pg, "a1")
        pg.goto(U.host + "/#/anlage/a1/technik/netz")
        z = pg.wait_for_selector('.sl[data-liste="netz"] .sl-zeile')
        t = z.inner_text()
        pruefe(all(x in t for x in ("Zentrale", "Muster NT 1", "2 × 44 Ah", "gefordert 30 h", "fällig seit 01.01.2024")), "Netzteil: Akku, Überbrückung und Akkutausch stehen in der Zeile")
        pg.click(".sl-kopf")
        pruefe(not pg.query_selector("dialog[open]") and pg.is_visible(".sl-mehr") and "Ruhestrom" in pg.inner_text(".sl-mehr"), "einfacher Klick klappt nur die Einzelheiten auf")
        pg.click('[data-a="netzBearb"]'); offen(pg)
        pruefe(pg.eval_on_selector_all("dialog[open] .sd-teil>legend", "L=>L.map(x=>x.textContent.replace(' optional',''))") == ["Netzteil", "Akku", "Überbrückung"], "Netzteil-Dialog gegliedert")
        pruefe(not pg.query_selector('dialog[open] [value="weiter"]'), "beim Bearbeiten kein „Speichern und neu“")
        pg.keyboard.press("Escape"); zu(pg)
        pg.click('[data-a="netzNeu"]'); offen(pg)
        pruefe(pg.evaluate("()=>document.activeElement.id") == "f-ort", "beim Anlegen steht der Fokus im ersten Feld")
        pg.keyboard.press("Escape"); zu(pg)
        pg.goto(U.host + "/#/anlage/a1/technik/steuer"); pg.wait_for_selector(".sl-zeile")
        pruefe(pg.inner_text(".sl-name b").split() == ["Nummer", "7", "Aufzug"], "Altbestand: Zahl im Namen gilt als Nummer")
        pg.click('[data-a="steuerNeu"]'); offen(pg)
        pruefe(pg.input_value("#f-nr") == "8", "neue Steuergruppe schlägt die nächste Nummer vor")
        pg.click('dialog[open] [value="ok"]'); pg.wait_for_timeout(200)
        pruefe(pg.query_selector("dialog[open]") is None, "Bezeichnung ist freiwillig")
        neu = [s for s in hol(pg, "a1")["steuer"] if s["id"] != "s1"]
        pruefe([(s["nr"], s["gruppe"]) for s in neu] == [("8", "Steuerung 8")], "ohne Bezeichnung heißt sie nach Art oder Nummer")

        # --- in der Inbetriebnahme
        pg.goto(U.host + "/#/anlage/a1"); pid = ibn_starten(pg); ibn_zu(pg, "anlage"); pg.wait_for_selector("#ia-reiter")
        reiter = lambda r: (pg.evaluate("r=>document.querySelector(`#ia-reiter [data-r=\"${r}\"]`).click()", r), pg.wait_for_timeout(250))
        zahl = lambda r: pg.get_attribute(f'#ia-reiter [data-r="{r}"]', "data-zahl")
        entwurf = lambda l: [v for k, v in hol(pg, pid).items() if k.startswith(f"el_{l}_") and v]
        reiter("steuer")
        pruefe(zahl("steuer") == "2" and zahl("netz") == "1" and zahl("bereiche") is None, "Reiter zeigen, wie viel erfasst ist")
        pg.click('[data-a="iaMehrere"]'); offen(pg)
        for n in ("Sirenen EG", "Sirenen OG"):
            pg.keyboard.type(n); pg.keyboard.press("Enter")
        pg.click('dialog[open] [value="ok"]'); zu(pg)
        pruefe(sorted((x["nr"], x["gruppe"]) for x in entwurf("steuer")) == [("10", "Sirenen OG"), ("9", "Sirenen EG")], "mehrere Steuergruppen: Enter führt weiter, Nummer zählt hoch, leere Zeile zählt nicht")
        pruefe(zahl("steuer") == "4", "Anzahl im Reiter zählt mit")
        pg.click('[data-a="iaListeNeu"][data-l="steuer"]'); offen(pg)
        pg.keyboard.type("Rauchabzug"); pg.click('dialog[open] [value="weiter"]'); pg.wait_for_function("()=>document.querySelector('dialog[open] #f-nr')?.value==='12'")
        pruefe(pg.input_value("#f-gruppe") == "", "„Speichern und neu“ öffnet gleich die nächste")
        pg.keyboard.press("Escape"); zu(pg)
        pruefe(any(x["gruppe"] == "Rauchabzug" and x["nr"] == "11" for x in entwurf("steuer")), "der erste Eintrag ist gespeichert")

        pg.click(".ia-weiter button"); pg.wait_for_selector('#ia-reiter a.aktiv[data-r="bereiche"]')
        pruefe(True, "„Weiter“ führt zum nächsten Reiter")
        reiter("netz"); pg.click('[data-a="iaMehrere"]'); offen(pg)
        einfuegen(pg, "UV EG\tMuster\tNT 2\t2\t17\t01.12.2026\nUV OG\tMuster\tNT 2\t2\t17\t01.12.2026")
        pg.click('dialog[open] [value="ok"]'); zu(pg)
        pruefe(sorted((x["ort"], x["ah"], x["einbau"]) for x in entwurf("netz")) == [("UV EG", "17", "2026-12-01"), ("UV OG", "17", "2026-12-01")], "Zeilen aus Excel einfügen, Datum wird erkannt")
        pg.click('[data-a="iaMehrere"]'); offen(pg)
        pg.click("[data-mzplus]"); pg.click('dialog[open] [value="ok"]'); pg.wait_for_timeout(200)
        pruefe("Zeile 1" in pg.inner_text("dialog[open]") and len(entwurf("netz")) == 2, "fehlende Pflichtangabe nennt die Zeile und speichert nichts")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        if pg.query_selector("dialog[open]"):
            pg.keyboard.press("Escape")
        zu(pg)
        reiter("mg"); pg.click('[data-a="iaGruppenSchnell"]'); offen(pg)
        pg.fill("#gr-von", "1"); pg.fill("#gr-bis", "3"); pg.fill("#gr-anz", "5"); pg.click("[data-gsreihe]"); pg.click('dialog[open] [value="ok"]'); zu(pg)
        pruefe([k for k in sorted(hol(pg, pid)) if k.startswith("eg_")] == ["eg_1", "eg_2", "eg_3"], "mehrere Meldegruppen auch in der Inbetriebnahme")

        # --- Abschluss: geänderte und entfernte Bestandseinträge weiterer Listen (gingen bis 29.12.2026 verloren)
        r = pg.evaluate("""async () => { const F = await import('./js/fach.js'), I = await import('./js/ibnanlage.js');
            const [typ, t] = Object.entries(F.KAT.typen).find(([, t]) => t.seiten?.some(s => s.art === 'liste')), s = t.seiten.find(s => s.art === 'liste').id;
            const a = { id: 'x', typ, geraete: { [s]: [{ id: 'e1', bez: 'alt' }, { id: 'e2', bez: 'weg' }, { id: 'e3', bez: 'bleibt' }] } };
            const p = { [`el_s${s}_e1`]: { id: 'e1', bez: 'neu', ersetzt: true }, [`el_s${s}_e2`]: { id: 'e2', bez: 'weg', ersetzt: true, weg: true }, [`el_s${s}_e4`]: { id: 'e4', bez: 'dazu' } };
            return I.listenUebernahme(p, a).geraete?.[s]?.map(x => x.bez); }""")
        pruefe(r == ["neu", "bleibt", "dazu"], f"Abschluss übernimmt geänderte Einträge weiterer Listen {r}")

        # --- Handy
        pg.set_viewport_size({"width": 390, "height": 844}); reiter("netz")
        klick_reiter(pg, '#ia-reiter [data-r="bereiche"]'); klick_reiter(pg, '#ia-reiter [data-r="netz"]'); pg.wait_for_timeout(300)
        pruefe(pg.query_selector("#ia-reiter details[open]") is None, "Handy: „Mehr“ schließt nach der Auswahl eines Reiters")
        pruefe(pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"), "Handy: kein seitliches Verschieben")
        pruefe(pg.eval_on_selector_all('.sl button', "L=>L.filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=44)"), "Handy: Tippflächen mindestens 44 px")
        pruefe(not js, f"keine Fehler im Browser {js}")
        b.close()
finally:
    U.ende()
print(f"\n{len(FEHLER)} Fehler"); sys.exit(1 if FEHLER else 0)
