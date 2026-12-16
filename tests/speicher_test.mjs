// Tests von web/js/speicher.js ohne Browser (P1.2, Auftrag 15.12.2026): gelöschte Datensätze nur ausdrücklich wiederherstellen.
// Aufruf: node tests/speicher_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';

const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let ok = 0, nok = 0;
const pruefe = (b, t, x) => { if (b) ok++; else { nok++; console.log('FEHLER:', t, x === undefined ? '' : JSON.stringify(x)); } };

// speicher.js wie in import_uebernahme_test.mjs laden; nur im Testmodul: Datensatz einsetzen und senden() aufrufen
const src = fs.readFileSync(BASIS + '/web/js/speicher.js', 'utf8').replace(/^import .*$/gm, '');
const toasts = [];
const pre = `let __n = 0; const sha256 = x => x, toast = (t) => globalThis.__toasts.push(t), uid = p => p + 'u' + (++__n);\n`;
const MOD = path.join(BASIS, 'tests', '.speicher_test_mod.mjs');
fs.writeFileSync(MOD, pre + src + '\nexport const __einsetzen = r => einsetzen(r);   // nur im Test\nexport const __senden = () => senden();   // nur im Test\n');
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

// ---------- P2.2: anlage.steuer – Ids des letzten Server-Stands als listenBasis
{
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ergebnisse: [], fehler: [] }) });
  SP.__einsetzen({ id: 'a1', art: 'anlage', d: { name: 'BMZ', steuer: [{ id: 'sX', gruppe: 'Sirenen' }, { id: 'sQ', gruppe: 'Lüftung' }] }, v: 4, weg: false });
  SP.speichere('anlage', 'a1', { steuer: [{ id: 'sX', gruppe: 'Sirenen' }, { id: 'sY', gruppe: 'Blitz' }] });
  SP.speichere('anlage', 'a1', { steuer: [{ id: 'sY', gruppe: 'Blitz' }] });
  let a = SP.ausstehend().find(x => x.id === 'a1');
  pruefe(JSON.stringify(a?.listenBasis) === JSON.stringify({ steuer: ['sX', 'sQ'] }), 'listenBasis: Ids des ersten Stands (vor der ersten Änderung)', a);
  SP.speichere('anlage', 'a1', { name: 'BMZ 2' });
  a = SP.ausstehend().find(x => x.id === 'a1');
  pruefe(Object.keys(a.listenBasis).join() === 'steuer' && a.felder.name === 'BMZ 2', 'listenBasis nur für je Id geführte Felder', a);
  const x = await SP.abgleichsdatei();
  pruefe(JSON.stringify(x.aenderungen.find(y => y.id === 'a1')?.listenBasis) === JSON.stringify({ steuer: ['sX', 'sQ'] }), 'abgleichsdatei: listenBasis im Paket', x.aenderungen);
  // andere Arten/Felder: keine listenBasis
  SP.__einsetzen({ id: 'n7', art: 'notiz', d: { steuer: [{ id: 'q' }] }, v: 1, weg: false });
  SP.speichere('notiz', 'n7', { steuer: [] });
  SP.speichere('anlage', 'a1', { netz: [{ id: 'n1' }] });
  pruefe(!('listenBasis' in SP.ausstehend().find(y => y.id === 'n7')) && !('netz' in SP.ausstehend().find(y => y.id === 'a1').listenBasis), 'keine listenBasis für andere Arten und Felder', SP.ausstehend());
  // neue Anlage ohne Stand: Basis leer
  SP.speichere('anlage', 'a9', { steuer: [{ id: 'sN' }] });
  pruefe(JSON.stringify(SP.ausstehend().find(y => y.id === 'a9')?.listenBasis) === JSON.stringify({ steuer: [] }), 'neue Anlage: listenBasis leer', SP.ausstehend().find(y => y.id === 'a9'));
  // senden: Feld sauber → listenBasis gelöscht; während des Sendens erneut geändert → Basis = Ids des Ergebnisses des Servers
  const gesendet2 = [];
  globalThis.fetch = async (url, o) => {
    const body = JSON.parse(o.body); gesendet2.push(body);
    if (gesendet2.length === 1) SP.speichere('anlage', 'a9', { steuer: [{ id: 'sN' }, { id: 'sM' }] });   // Änderung während des Sendens
    return { ok: true, status: 200, json: async () => ({ fehler: [], ergebnisse: body.aenderungen.map(a => ({ id: a.id, v: 20, weg: false, konflikt: [],
      d: { ...a.felder, ...(a.id === 'a1' ? { steuer: [...a.felder.steuer, { id: 'sZ' }] } : {}) } })) }) };
  };
  await SP.__senden();
  pruefe(gesendet2[0].aenderungen.find(y => y.id === 'a1')?.listenBasis?.steuer?.join() === 'sX,sQ', 'senden: listenBasis im Paket', gesendet2[0]);
  pruefe(!SP.ausstehend().some(y => y.id === 'a1'), 'senden: a1 abgeglichen', SP.ausstehend());
  SP.speichere('anlage', 'a1', { steuer: [] });
  pruefe(SP.ausstehend().find(y => y.id === 'a1')?.listenBasis?.steuer?.join() === 'sY,sZ', 'nach dem Senden: neue Basis = Stand des Servers', SP.ausstehend().find(y => y.id === 'a1'));
  pruefe(gesendet2.length >= 2 && gesendet2[1].aenderungen.find(y => y.id === 'a9')?.listenBasis?.steuer?.join() === 'sN',
    'während des Sendens geändert: Basis = Ids aus dem Ergebnis des Servers', gesendet2.map(g => g.aenderungen));
}

console.log(`Speicher: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
