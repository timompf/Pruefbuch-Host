// Aufmaß (Spec 2, B6): beauftragt · geliefert · zurück · verbraucht · geleistet, Fahrzone, Zusatzpositionen. Aufruf: node tests/aufmass_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = await import(pathToFileURL(BASIS + '/web/js/aufmass.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const au = { positionen: [{ pid: 'p1', anz: '40', einheit: 'Stk.', artikel: 'Rauchmelder' }, { pid: 'p2', anz: '300', einheit: 'm', artikel: 'Kabel' }, { pid: 'p3', anz: '24', einheit: 'h', artikel: 'Montage' }, { pid: 'p4', anz: '2', einheit: 'Stk.', artikel: 'EP', ep: true }] };
const b = [{ typ: 'lieferung', pid: 'p1', menge: 42, datum: 'd1' }, { typ: 'rueck', pid: 'p1', menge: 2, datum: 'd2' }, { typ: 'lieferung', pid: 'p2', menge: 350, datum: 'd1' },
  { typ: 'stunde', std: 8, techniker: 'A', datum: 'd1', zone: '2' }, { typ: 'stunde', std: 9, techniker: 'A', datum: 'd2', zone: '2' }, { typ: 'stunde', std: 9, techniker: 'A', datum: 'd3', zone: '2' },
  { typ: 'lieferung', text: 'Dübel', menge: 100, datum: 'd1' }];
const Z = M.aufmassZeilen(au, b, { gezaehlt: { p2: 305 } });
const z = id => Z.find(x => x.pid === id);
t(z('p1').beauftragt === 40 && z('p1').geliefert === 42 && z('p1').zurueck === 2 && z('p1').verbraucht === 40 && !z('p1').gezaehlt, 'Rauchmelder: verbraucht = geliefert − zurück', z('p1'));
t(z('p2').verbraucht === 305 && z('p2').gezaehlt === true, 'Kabel gezählt überschreibt', z('p2'));
t(z('p3').geleistet === 26, 'Stundenposition: geleistet aus Stundenbuchungen', z('p3'));
t(!z('p4'), 'nicht beauftragte EP fehlt');
const zus = Z.filter(x => x.zusatz); t(zus.length === 1 && zus[0].text === 'Dübel' && zus[0].geliefert === 100, 'Material ohne Position als Zusatzposition', zus);
const fz = Z.find(x => x.text === 'Anfahrt Zone 2'); t(fz && fz.verbraucht === 3 && fz.einheit === 'Anz.', 'Fahrzone Zone 2 an 3 Tagen mit einem Techniker → 3', fz);
console.log(`Aufmaß: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
