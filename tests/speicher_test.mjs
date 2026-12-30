// Tests von web/js/speicher.js ohne Browser (P1.2, Auftrag 15.12.2026): gelöschte Datensätze nur ausdrücklich wiederherstellen.
// Aufruf: node tests/speicher_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';

const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let ok = 0, nok = 0;
const pruefe = (b, t, x) => { if (b) ok++; else { nok++; console.log('FEHLER:', t, x === undefined ? '' : JSON.stringify(x)); } };

// speicher.js wie in import_uebernahme_test.mjs laden; nur im Testmodul: Datensatz einsetzen und senden() aufrufen
const src = fs.readFileSync(BASIS + '/web/js/speicher.js', 'utf8').replace(/^import .*$/gm, '');
const toasts = [];
const pre = `import * as AR from '../web/js/arbeiten.js';\nimport { zusammenText } from '../web/js/abschluss.js';   // reines Modul: echt laden (K1.3)\nlet __n = 0; const sha256 = x => x, toast = (t) => globalThis.__toasts.push(t), uid = p => p + 'u' + (++__n);\n`;
const MOD = path.join(BASIS, 'tests', '.speicher_test_mod.mjs');
fs.writeFileSync(MOD, pre + src + '\nexport const __einsetzen = r => einsetzen(r);   // nur im Test\nexport const __senden = () => senden();   // nur im Test\nexport const __holen = v => holen(v);   // nur im Test\nexport const __idbFake = () => { const q = w => { const r = { result: w }; setTimeout(() => r.onsuccess && r.onsuccess()); return r; }; idb = { transaction: () => ({ objectStore: () => ({ get: () => q(undefined), put: () => q(), delete: () => q(), getAll: () => q([]) }) }) }; };   // nur im Test\n');
globalThis.__toasts = toasts;
if (!globalThis.navigator) globalThis.navigator = { onLine: false };
let SP; try { SP = await import(pathToFileURL(MOD).href + '?' + Date.now()); } finally { fs.unlinkSync(MOD); }
SP.S.geraet = { geraet: true };   // ohne IndexedDB (nur Arbeitsspeicher)

// ---------- speichere belebt einen gelöschten Datensatz nicht
SP.__einsetzen({ id: 'm1', art: 'mangel', d: { anlage: 'a1', text: 'alt' }, v: 5, weg: true });
SP.speichere('mangel', 'm1', { text: 'x' });
pruefe(SP.hol('m1') === null, 'speichere: gelöschter Datensatz bleibt gelöscht', SP.hol('m1'));
let A = SP.ausstehend();
pruefe(A.length === 1 && A[0].id === 'm1' && A[0].felder.text === 'x' && A[0].basis === 5 && !('wiederherstellen' in A[0]) && !('weg' in A[0]), 'ausstehend: Änderung ohne Kennzeichen', A);

// ---------- wiederherstellen: ausdrücklich, mit Kennzeichen
SP.wiederherstellen('mangel', 'm1', { text: 'y' });
pruefe(SP.hol('m1')?.text === 'y', 'wiederherstellen: Datensatz wieder sichtbar mit Text', SP.hol('m1'));
A = SP.ausstehend();
pruefe(A.length === 1 && A[0].wiederherstellen === true && A[0].felder.text === 'y', 'ausstehend: Kennzeichen wiederherstellen', A);
// Felder mit gleichem Wert werden trotzdem gesendet (sonst käme nichts beim Server an)
SP.__einsetzen({ id: 'm2', art: 'mangel', d: { anlage: 'a1', text: 'gleich' }, v: 7, weg: true });
SP.wiederherstellen('mangel', 'm2', { text: 'gleich' });
const m2 = SP.ausstehend().find(x => x.id === 'm2');
pruefe(m2 && m2.wiederherstellen === true && m2.felder.text === 'gleich', 'wiederherstellen: unveränderter Wert wird mitgesendet', m2);
pruefe(SP.ausstehend(1).length === 1, 'ausstehend(max) begrenzt');

// ---------- loesche: weg im Paket
SP.__einsetzen({ id: 'n1', art: 'notiz', d: { text: 'n' }, v: 2, weg: false });
SP.loesche('n1');
const n1 = SP.ausstehend().find(x => x.id === 'n1');
pruefe(n1 && n1.weg === true && !('wiederherstellen' in n1), 'ausstehend: Löschung mit weg', n1);

// ---------- abgleichsdatei nutzt ausstehend (mit Kennzeichen)
{
  const x = await SP.abgleichsdatei().catch(e => ({ fehler: e.message }));
  const am1 = (x.aenderungen || []).find(a => a.id === 'm1');
  pruefe(am1 && am1.wiederherstellen === true, 'abgleichsdatei: Kennzeichen wiederherstellen im Paket', x);
}

// ---------- senden: Paket aus ausstehend, wiederDirty mit dem Ergebnis gelöscht
const gesendet = [];
globalThis.fetch = async (url, o) => {
  if (url.startsWith('/api/daten/')) return { ok: true, status: 200, json: async () => ({ d: { anlage: 'a1', text: 'gleich' }, v: 8, weg: true }) };
  const body = JSON.parse(o.body); gesendet.push(body);
  const ergebnisse = [], fehler = [];
  for (const a of body.aenderungen) {
    if (a.id === 'm2') fehler.push({ id: 'm2', code: 403, fehler: 'Wiederherstellen ist für dich nicht freigegeben.' });
    else ergebnisse.push({ id: a.id, v: 10, d: { ...a.felder }, weg: !!a.weg, konflikt: [] });
  }
  return { ok: true, status: 200, json: async () => ({ ergebnisse, fehler }) };
};
await SP.__senden();
const p = gesendet[0]?.aenderungen || [];
pruefe(p.find(a => a.id === 'm1')?.wiederherstellen === true && !('_snap' in (p[0] || {})), 'senden: Kennzeichen im Paket', p);
pruefe(SP.ausstehend().length === 0, 'senden: nichts mehr ausstehend', SP.ausstehend());
pruefe(SP.hol('m1')?.text === 'y', 'senden: wiederhergestellt bleibt sichtbar');
pruefe(SP.hol('m2') === null && toasts.some(t => t === 'Nicht übernommen: Wiederherstellen ist für dich nicht freigegeben.'), 'senden: Ablehnung → Toast, Stand des Servers (gelöscht)', toasts);
SP.speichere('mangel', 'm1', { text: 'z' });
pruefe(!('wiederherstellen' in SP.ausstehend()[0]), 'wiederDirty nach dem Senden gelöscht', SP.ausstehend());

// ---------- P2.2: anlage.steuer – Basis = {Id: Prüfwert} des letzten Server-Stands (3-Wege-Abgleich je Id, Review)
{
  // Prüfwert wie in lib/listen.py (gemeinsame Falldatei)
  for (const f of JSON.parse(fs.readFileSync(BASIS + '/tests/beispieldaten/listen_hash.json', 'utf8')).faelle)
    pruefe(SP.listenHash(f.eintrag) === f.hash, 'listenHash wie in der Falldatei: ' + f.hash, SP.listenHash(f.eintrag));
  const h = SP.listenHash, kb = L => Object.fromEntries(L.map(e => [e.id, h(e)]));
  const X = { id: 'sX', gruppe: 'Sirenen' }, Q = { id: 'sQ', gruppe: 'Lüftung' }, Y = { id: 'sY', gruppe: 'Blitz' };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ergebnisse: [], fehler: [] }) });
  SP.__einsetzen({ id: 'a1', art: 'anlage', d: { name: 'BMZ', steuer: [X, Q] }, v: 4, weg: false });
  SP.speichere('anlage', 'a1', { steuer: [X, Y] });
  SP.speichere('anlage', 'a1', { steuer: [Y] });
  let a = SP.ausstehend().find(x => x.id === 'a1');
  pruefe(JSON.stringify(a?.listenBasis) === JSON.stringify({ steuer: kb([X, Q]) }), 'listenBasis: Prüfwerte des ersten Stands (vor der ersten Änderung)', a);
  SP.speichere('anlage', 'a1', { name: 'BMZ 2' });
  a = SP.ausstehend().find(x => x.id === 'a1');
  pruefe(Object.keys(a.listenBasis).join() === 'steuer' && a.felder.name === 'BMZ 2', 'listenBasis nur für je Id geführte Felder', a);
  const x = await SP.abgleichsdatei();
  pruefe(JSON.stringify(x.aenderungen.find(y => y.id === 'a1')?.listenBasis) === JSON.stringify({ steuer: kb([X, Q]) }), 'abgleichsdatei: listenBasis im Paket', x.aenderungen);
  // andere Arten/Felder: keine listenBasis
  SP.__einsetzen({ id: 'n7', art: 'notiz', d: { steuer: [{ id: 'q' }] }, v: 1, weg: false });
  SP.speichere('notiz', 'n7', { steuer: [] });
  SP.speichere('anlage', 'a1', { bereiche: [{ id: 'b1' }] });
  pruefe(!('listenBasis' in SP.ausstehend().find(y => y.id === 'n7')) && !('bereiche' in SP.ausstehend().find(y => y.id === 'a1').listenBasis), 'keine listenBasis für andere Arten und Felder', SP.ausstehend());
  SP.speichere('anlage', 'a1', { geraeteliste: [{ id: 'g1' }] });   // Import & Zentrale (20.12.2026): Geräteliste je Id
  pruefe('geraeteliste' in SP.ausstehend().find(y => y.id === 'a1').listenBasis, 'Geräteliste wird je Id geführt', SP.ausstehend());
  // K2.1: Netzteile werden je Id geführt – Basis = Stand vor der ersten Änderung (hier: kein netz)
  SP.speichere('anlage', 'a1', { netz: [{ id: 'n1' }] });
  pruefe(JSON.stringify(SP.ausstehend().find(y => y.id === 'a1').listenBasis?.netz) === JSON.stringify({}), 'K2.1: listenBasis auch für netz', SP.ausstehend().find(y => y.id === 'a1'));
  // neue Anlage ohne Stand: Basis leer
  SP.speichere('anlage', 'a9', { steuer: [{ id: 'sN' }] });
  pruefe(JSON.stringify(SP.ausstehend().find(y => y.id === 'a9')?.listenBasis) === JSON.stringify({ steuer: {} }), 'neue Anlage: listenBasis leer', SP.ausstehend().find(y => y.id === 'a9'));
  // senden: Feld sauber → listenBasis gelöscht; während des Sendens erneut geändert → auf das Ergebnis des Servers umgesetzt
  const gesendet2 = [];
  globalThis.fetch = async (url, o) => {
    const body = JSON.parse(o.body); gesendet2.push(body);
    if (gesendet2.length === 1) SP.speichere('anlage', 'a9', { steuer: [{ id: 'sN' }, { id: 'sM' }] });   // Änderung während des Sendens
    return { ok: true, status: 200, json: async () => ({ fehler: [], ergebnisse: body.aenderungen.map(a => ({ id: a.id, v: 20, weg: false, konflikt: [],
      d: { ...a.felder, ...(a.felder.steuer && gesendet2.length === 1 ? { steuer: [...a.felder.steuer, { id: a.id === 'a1' ? 'sZ' : 'sK' }] } : {}) } })) }) };
  };
  await SP.__senden();
  pruefe(JSON.stringify(gesendet2[0].aenderungen.find(y => y.id === 'a1')?.listenBasis?.steuer) === JSON.stringify(kb([X, Q])), 'senden: listenBasis im Paket', gesendet2[0]);
  pruefe(!SP.ausstehend().some(y => y.id === 'a1'), 'senden: a1 abgeglichen', SP.ausstehend());
  SP.speichere('anlage', 'a1', { steuer: [] });
  pruefe(Object.keys(SP.ausstehend().find(y => y.id === 'a1')?.listenBasis?.steuer || {}).join() === 'sY,sZ', 'nach dem Senden: neue Basis = Stand des Servers', SP.ausstehend().find(y => y.id === 'a1'));
  const a9 = gesendet2[1]?.aenderungen.find(y => y.id === 'a9');
  pruefe(a9 && a9.felder.steuer.map(e => e.id).join() === 'sN,sM,sK' && Object.keys(a9.listenBasis.steuer).join() === 'sN,sK',
    'während des Sendens geändert: lokale Liste auf das Ergebnis umgesetzt (sK bleibt), Basis = Ergebnis des Servers', gesendet2.map(g => g.aenderungen));

  // holen, während steuer geändert ist: lokale Liste auf den neuen Stand des Servers umsetzen (nichts geht verloren, Entferntes bleibt entfernt)
  SP.__idbFake();
  const XA = { id: 'sX', gruppe: 'Sirenen Halle' }, YB = { id: 'sY', gruppe: 'Blitz OG' }, Z = { id: 'sZ', gruppe: 'Rauch' }, L = { id: 'sL', gruppe: 'Lokal' }, W = { id: 'sW', gruppe: 'Weg' };
  SP.__einsetzen({ id: 'a5', art: 'anlage', d: { name: 'BMZ 5', steuer: [X, Y, W] }, v: 3, weg: false });
  SP.speichere('anlage', 'a5', { steuer: [X, YB, W, L] });       // lokal: Y umbenannt, L neu (W unverändert)
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ eintraege: [{ id: 'a5', art: 'anlage', v: 9, weg: false, d: { name: 'BMZ 5', steuer: [XA, Z] } }], bis: 9, mehr: false }) });
  await SP.__holen(false);
  const r5 = SP.hol('a5');
  pruefe(r5.steuer.map(e => e.gruppe).join() === 'Sirenen Halle,Blitz OG,Lokal,Rauch' && r5._v === 9,
    'holen: X in der Fassung des Servers, YB (lokal geändert, am Server entfernt) bleibt, W (am Server entfernt) entfernt, L bleibt, Z dazu', r5);
  const a5 = SP.ausstehend().find(y => y.id === 'a5');
  pruefe(a5 && a5.basis === 9 && JSON.stringify(Object.entries(a5.listenBasis.steuer).sort()) === JSON.stringify(Object.entries({ sX: h(XA), sY: h(Y), sZ: h(Z) }).sort()),
    'holen: neue Basis = Stand des Servers, bei Konflikt (sY) bleibt der alte Prüfwert', a5);
}

// ---------- P4.4: zweiter Abschluss → Toast mit Revision; 409 beim Neu-Erzeugen des Protokolls ohne Meldung
{
  toasts.length = 0;
  SP.__einsetzen({ id: 'pz', art: 'pruefung', d: { anlage: 'a1', status: 'laufend' }, v: 3, weg: false });
  SP.speichere('pruefung', 'pz', { status: 'abgeschlossen' });
  SP.__einsetzen({ id: 'ez', art: 'einsatz', d: { anlage: 'a1', status: 'offen' }, v: 3, weg: false });
  SP.speichere('einsatz', 'ez', { status: 'abgeschlossen' });
  SP.__einsetzen({ id: 'pn', art: 'pruefung', d: { anlage: 'a1', status: 'abgeschlossen', protokoll_neu: true, protokoll: 'alt' }, v: 4, weg: false });
  SP.speichere('pruefung', 'pn', { protokoll: '<p>neu</p>', protokoll_neu: null });
  SP.__einsetzen({ id: 'px', art: 'pruefung', d: { anlage: 'a1', status: 'abgeschlossen' }, v: 4, weg: false });
  SP.speichere('pruefung', 'px', { bem: 'x' });
  globalThis.fetch = async (url, o) => {
    if (url.startsWith('/api/daten/pn')) return { ok: true, status: 200, json: async () => ({ d: { anlage: 'a1', status: 'abgeschlossen', protokoll: '<p>vom anderen</p>' }, v: 9, weg: false }) };
    if (url.startsWith('/api/daten/px')) return { ok: true, status: 200, json: async () => ({ d: { anlage: 'a1', status: 'abgeschlossen' }, v: 9, weg: false }) };
    const body = JSON.parse(o.body), ergebnisse = [], fehler = [];
    for (const a of body.aenderungen) {
      if (a.id === 'pz') ergebnisse.push({ id: 'pz', v: 7, d: { ...a.felder, rev_nr: 2, protokoll_neu: true }, weg: false, konflikt: ['bem'], revision_zusammen: 2 });
      else if (a.id === 'ez') ergebnisse.push({ id: 'ez', v: 8, d: { ...a.felder, rev_nr: 3 }, weg: false, konflikt: [], revision_zusammen: 3 });
      else if (a.id === 'pn' || a.id === 'px') fehler.push({ id: a.id, code: 409, fehler: 'Die Prüfung ist abgeschlossen bzw. abgebrochen und kann nicht mehr geändert werden.' });
      else ergebnisse.push({ id: a.id, v: 10, d: { ...a.felder }, weg: !!a.weg, konflikt: [] });
    }
    return { ok: true, status: 200, json: async () => ({ ergebnisse, fehler }) };
  };
  await SP.__senden();
  pruefe(toasts.includes('Die Prüfung war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R02 zusammengeführt.'), 'senden: revision_zusammen → Toast mit R02', toasts);
  pruefe(toasts.includes('Der Einsatz war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R03 zusammengeführt.'), 'senden: Einsatz → Toast mit R03', toasts);
  pruefe(!toasts.some(t => t.startsWith('Gleichzeitig')), 'senden: beim Zusammenführen kein zweiter Toast „Gleichzeitig …“', toasts);
  pruefe(SP.hol('pn')?.protokoll === '<p>vom anderen</p>' && !SP.ausstehend().some(a => a.id === 'pn'), 'senden: 409 beim Neu-Erzeugen → Stand des Servers', SP.hol('pn'));
  pruefe(toasts.filter(t => t.startsWith('Nicht übernommen')).length === 1, 'senden: 409 beim Neu-Erzeugen ohne Fehlermeldung, andere 409 weiter mit Meldung', toasts);
  pruefe(SP.nurProtokollNeu({ protokoll: 'x', protokoll_neu: null }) && !SP.nurProtokollNeu({ protokoll: 'x', protokoll_neu: null, bem: 1 }) && !SP.nurProtokollNeu({ protokoll: 'x' }) && !SP.nurProtokollNeu(null),
    'nurProtokollNeu: genau {protokoll, protokoll_neu: null}');
  pruefe(SP.nurProtokollNeu({ protokoll_neu: null }) && !SP.nurProtokollNeu({ protokoll_neu: true }), 'nurProtokollNeu: auch nur {protokoll_neu: null} (Protokoll als Dokument, 5.0)');
}

// ---------- listeVon: Datensätze eines Bezugs ohne Durchlauf aller Datensätze (Suche bei großen Kundenlisten, 22.12.2026)
{
  const ids = (art, feld, wert, f) => SP.listeVon(art, feld, wert, f).map(x => x.id).join();
  SP.__einsetzen({ id: 'lv1', art: 'lvtest', d: { anlage: 'x1', auftrag: 'u1' }, v: 1, weg: false });
  SP.__einsetzen({ id: 'lv2', art: 'lvtest', d: { anlage: 'x2' }, v: 1, weg: false });
  SP.__einsetzen({ id: 'lv3', art: 'lvtest', d: { anlage: 'x1', anlagen: ['x1', 'x3'] }, v: 1, weg: false });
  pruefe(ids('lvtest', 'anlage', 'x1') === 'lv1,lv3', 'listeVon: Reihenfolge wie liste()', ids('lvtest', 'anlage', 'x1'));
  pruefe(ids('lvtest', 'anlage', 'x3') === 'lv3', 'listeVon: Auftrag mit mehreren Anlagen');
  pruefe(ids('lvtest', 'auftrag', 'u1') === 'lv1' && ids('lvtest', 'anlage', 'x1', x => !x.auftrag) === 'lv3', 'listeVon: Bezug Auftrag, Filter');
  pruefe(ids('gibtsnicht', 'anlage', 'x1') === '' && ids('lvtest', 'anlage', undefined) === '', 'listeVon: unbekannte Art, leerer Bezug');
  // jede Änderung ist sofort sichtbar
  const neu = SP.speichere('lvtest', 'lv4', { anlage: 'x1' });
  pruefe(ids('lvtest', 'anlage', 'x1') === 'lv1,lv3,lv4', 'listeVon: neu angelegt');
  SP.speichere('lvtest', 'lv1', { anlage: 'x2' });
  pruefe(ids('lvtest', 'anlage', 'x1') === 'lv3,lv4' && ids('lvtest', 'anlage', 'x2') === 'lv1,lv2', 'listeVon: Bezug geändert');
  SP.loesche('lv3'); pruefe(ids('lvtest', 'anlage', 'x1') === 'lv4', 'listeVon: gelöscht');
  SP.wiederherstellen('lvtest', 'lv3', {}); pruefe(ids('lvtest', 'anlage', 'x1') === 'lv3,lv4', 'listeVon: wiederhergestellt');
  SP.verwerfeNeu(neu); pruefe(ids('lvtest', 'anlage', 'x1') === 'lv3', 'listeVon: verworfen');
  const s = SP.schnappschuss('lv2'); SP.speichere('lvtest', 'lv2', { anlage: 'x9' }); ids('lvtest', 'anlage', 'x9'); SP.zuruecksetzen('lv2', s);
  pruefe(ids('lvtest', 'anlage', 'x9') === '' && ids('lvtest', 'anlage', 'x2') === 'lv1,lv2', 'listeVon: zurückgesetzt');
  SP.stapel(() => { SP.speichere('lvtest', 'lv5', { anlage: 'x5' }); pruefe(ids('lvtest', 'anlage', 'x5') === 'lv5', 'listeVon: innerhalb eines Stapels'); });
  const x = SP.listeVon('lvtest', 'anlage', 'x5')[0]; x.anlage = 'kaputt';
  pruefe(SP.hol('lv5').anlage === 'x5' && ids('lvtest', 'anlage', 'x5') === 'lv5', 'listeVon: liefert Kopien');
}

console.log(`Speicher: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
