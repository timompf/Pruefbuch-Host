"""Messung und Prüfung des gebündelten Schreibens (speicher.js stapel, Task 5b): 5000 ops (importuebernahme.anwenden) auf 25 000 Datensätzen,
einzeln (wie bis 1.6.0-Task 5) und mit stapel(); danach Prüfung nach Neuladen: gebündelt Geschriebenes ist in IndexedDB, eine Ausnahme setzt
zurück und schreibt ebenfalls gebündelt (eine Meldung), verworfene neue Datensätze sind auch in IndexedDB weg.
Nur erfundene Testdaten. Aufruf: python3 tests/mit_server.py tests/speicher_last.py"""
import sys, time, json
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8095"
fehler, ok = [], [0]
def pruefe(b, t):
    if b: ok[0] += 1
    else: fehler.append(t); print("FEHLER:", t)

LAUF = """async ({ prefix, n, mitStapel, fehlerAmEnde, aendern }) => {
  const SP = await import('/js/speicher.js'), { anwenden } = await import('/js/importuebernahme.js');
  const ad = { hol: SP.hol, speichere: SP.speichere, alle: a => SP.liste(a), schnappschuss: SP.schnappschuss, zuruecksetzen: SP.zuruecksetzen, entferne: SP.verwerfeNeu };
  const ops = Array.from({ length: n }, (_, i) => ({ op: 'neu', art: 'anlage', id: prefix + i, felder: { bez: 'BMA ' + i, objekt: 'olast', typ: 'BMA' }, zaehlt: { anlagenNeu: 1 } }));
  if (aendern) ops.unshift({ op: 'aendern', art: 'kunde', id: aendern, felder: { name: 'Geändert' }, zaehlt: {} });
  if (fehlerAmEnde) ops.push({ op: 'neu', art: 'anlage', id: prefix + 'x', felder: { kaputt: 10n }, zaehlt: {} });   // BigInt: JSON wirft → Rücksetzen
  let meldungen = 0, ids = 0; const ab = SP.beobachte((l, q) => { if (q === 'lokal') { meldungen++; ids += l.length; } });
  const t0 = performance.now();
  const r = mitStapel ? SP.stapel(() => anwenden(ops, ad)) : anwenden(ops, ad);
  const t1 = performance.now();
  await new Promise(res => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const t = q.result.transaction('daten', 'readonly'); t.objectStore('daten').count(); t.oncomplete = () => { q.result.close(); res(); }; }; });
  const t2 = performance.now(); ab();
  return { ok: r.ok, fehler: r.fehler || '', sync: Math.round(t1 - t0), mitIdb: Math.round(t2 - t0), meldungen, ids, offen: SP.S.offen, anzahl: SP.liste('anlage').length + SP.liste('kunde').length };
}"""
IDB_ZAHL = """() => new Promise(res => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const s = q.result.transaction('daten').objectStore('daten'), r = s.getAllKeys();
  r.onsuccess = () => { q.result.close(); res(r.result); }; }; })"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_context(viewport={"width": 1300, "height": 900}).new_page()
    pg.on("pageerror", lambda e: fehler.append("pageerror: " + str(e)))
    pg.goto(URL)
    pg.fill("#f-name", "Anna Admin"); pg.fill("#f-login", "anna"); pg.fill("#f-passwort", "geheim123"); pg.click("text=Einrichten")
    expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible()
    pg.route("**/api/sync**", lambda r: r.abort())   # kein Abgleich der Testdatensätze mit dem Server
    # 25 000 abgeglichene Datensätze direkt in IndexedDB, dann neu laden (die App liest sie beim Start)
    pg.evaluate("""() => new Promise(res => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const t = q.result.transaction('daten', 'readwrite'), s = t.objectStore('daten');
      for (let i = 0; i < 25000; i++) s.put({ id: 'kl' + i, art: 'kunde', d: { name: 'Kunde ' + i, nr: String(100000 + i) }, v: 1, weg: false, dirty: {}, wegDirty: false });
      t.oncomplete = () => { q.result.close(); res(); }; }; })""")
    pg.reload(); expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible(); time.sleep(1)
    hat_stapel = pg.evaluate("async () => !!(await import('/js/speicher.js')).stapel")
    a = pg.evaluate(LAUF, {"prefix": "la", "n": 5000, "mitStapel": False, "fehlerAmEnde": False, "aendern": None})
    print(f"einzeln:   5000 ops auf 25 000 Datensätzen: {a['sync']} ms synchron, {a['mitIdb']} ms bis IndexedDB fertig, {a['meldungen']} Meldungen ({a})")
    pruefe(a["ok"] and a["anzahl"] == 30000, f"einzeln übernommen ({a})")
    if not hat_stapel:
        print("speicher.js ohne stapel (Stand vor Task 5b): nur Einzelmessung"); b.close()
        print(f"Speicher-Last: {ok[0]} bestanden, {len(fehler)} fehlgeschlagen"); sys.exit(1 if fehler else 0)
    # zurück auf 25 000 (nicht gemessen), dann gebündelt
    pg.evaluate("async () => { const SP = await import('/js/speicher.js'); SP.stapel(() => { for (let i = 0; i < 5000; i++) SP.verwerfeNeu('la' + i); }); }")
    pruefe(pg.evaluate("async () => (await import('/js/speicher.js')).liste('anlage').length") == 0, "zurück auf 25 000")
    c = pg.evaluate(LAUF, {"prefix": "lb", "n": 5000, "mitStapel": True, "fehlerAmEnde": False, "aendern": None})
    print(f"gebündelt: 5000 ops auf 25 000 Datensätzen: {c['sync']} ms synchron, {c['mitIdb']} ms bis IndexedDB fertig, {c['meldungen']} Meldung(en) ({c})")
    pruefe(c["ok"] and c["anzahl"] == 30000 and c["meldungen"] == 1 and c["ids"] == 5000 and c["offen"] == 5000, f"gebündelt: übernommen, eine Meldung mit 5000 Kennungen, zaehlen ({c})")
    # Ausnahme: Rücksetzen (geänderter Kunde, neue Anlagen) – ebenfalls gebündelt
    d = pg.evaluate(LAUF, {"prefix": "lc", "n": 300, "mitStapel": True, "fehlerAmEnde": True, "aendern": "kl7"})
    pruefe(not d["ok"] and "nichts übernommen" in d["fehler"] and d["meldungen"] == 1 and d["anzahl"] == 30000 and d["offen"] == 5000, f"Ausnahme: zurückgesetzt, eine Meldung ({d})")
    keys = set(pg.evaluate(IDB_ZAHL))
    pruefe("lb0" in keys and "lb4999" in keys and not any(k.startswith("la") or k.startswith("lc") for k in keys), "IndexedDB: gebündelt geschrieben, verworfene/zurückgesetzte neue Datensätze weg")
    pg.reload(); expect(pg.locator("h1", has_text="Mein Bereich")).to_be_visible(); time.sleep(1)
    n = pg.evaluate("async () => { const SP = await import('/js/speicher.js'); return [SP.liste('anlage').length, SP.hol('kl7').name, SP.istLokal('kl7'), SP.hol('lb17')?.bez, SP.S.offen]; }")
    pruefe(n == [5000, "Kunde 7", False, "BMA 17", 5000], f"nach Neuladen: Stand wie vor der Ausnahme ({n})")
    # Task 6: Abbruch der Transaktion – ein synchroner Fehler mitten im Schreiben (put wirft beim 16. Datensatz, wie DataCloneError) darf nichts teilweise schreiben
    e = pg.evaluate("""async () => { const SP = await import('/js/speicher.js'); let meld = 0; const aus = [];
      window.__ur = 0; addEventListener('unhandledrejection', () => window.__ur++); const put = IDBObjectStore.prototype.put; let n = 0; IDBObjectStore.prototype.put = function (...a) { if (a[0]?.id?.startsWith('ab') && ++n === 16) throw new DOMException('Test: nicht speicherbar', 'DataCloneError'); return put.apply(this, a); };
      try { SP.stapel(() => { for (let i = 0; i < 20; i++) SP.speichere('anlage', 'ab' + i, { bez: 'Abbruch ' + i, objekt: 'olast', typ: 'BMA' }); }); } catch (x) { aus.push('wurf ' + x.message); }
      await new Promise(r => setTimeout(r, 500)); IDBObjectStore.prototype.put = put;
      const keys = await new Promise(res => { const q = indexedDB.open('bma-servicebuch'); q.onsuccess = () => { const r = q.result.transaction('daten').objectStore('daten').getAllKeys(); r.onsuccess = () => { q.result.close(); res(r.result); }; }; });
      return { inIdb: keys.filter(k => k.startsWith('ab')).length, imSpeicher: SP.liste('anlage').filter(a => a.id.startsWith('ab')).length, toast: document.body.innerText.includes('Speichern auf dem Gerät fehlgeschlagen'), anzToast: (document.body.innerText.match(/Speichern auf dem Gerät fehlgeschlagen/g) || []).length, ur: window.__ur, aus }; }""")
    pruefe(e["inIdb"] == 0 and e["toast"] and e["anzToast"] == 1 and e["ur"] == 0, f"Abbruch: nichts teilweise in IndexedDB, Fehlermeldung sichtbar ({e})")
    # asynchroner Fehler (Request scheitert mit ConstraintError → t.error ist im onerror noch leer): genau eine Meldung, keine unbehandelte Ablehnung
    e2 = pg.evaluate("""async () => { const SP = await import('/js/speicher.js'); window.__ur = 0;
      const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (a[0]?.id === 'as3') { this.add(a[0]); this.add(a[0]); return put.apply(this, a); } return put.apply(this, a); };
      const vor = (document.body.innerText.match(/Speichern auf dem Gerät fehlgeschlagen/g) || []).length;
      SP.speichere('anlage', 'as3', { bez: 'Async', objekt: 'olast', typ: 'BMA' });
      await new Promise(r => setTimeout(r, 600)); IDBObjectStore.prototype.put = put;
      return { neu: (document.body.innerText.match(/Speichern auf dem Gerät fehlgeschlagen/g) || []).length - vor, ur: window.__ur }; }""")
    pruefe(e2["ur"] == 0 and e2["neu"] == 1, f"asynchroner Fehler: genau eine Meldung, keine unbehandelte Ablehnung ({e2})")
    b.close()
print(f"Speicher-Last: {ok[0]} bestanden, {len(fehler)} fehlgeschlagen")
sys.exit(1 if fehler else 0)
