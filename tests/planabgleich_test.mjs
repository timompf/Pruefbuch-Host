// Gerätelisten unter dem Plan (Liste 13.12.2026, D6): Zuordnung Marker ↔ Melder der Anlage, Übernahme in die Anlage. Aufruf: node tests/planabgleich_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PA = await import(pathToFileURL(BASIS + '/web/js/planabgleich.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const M = (id, x = {}) => ({ id, ref: '', adr: '', typ: '', notiz: '', seite: 1, ...x }), ME = (key, x = {}) => ({ key, art: 'ORM', adresse: '', ort: '', ...x });
{ const Z = PA.abgleich([M('m1', { ref: '1/2', typ: 'ORM' })], [ME('1/1'), ME('1/2')], []);
  t(Z.length === 2 && Z[0].stand === 'passt' && Z[0].marker.id === 'm1' && Z[0].geraet.key === '1/2' && Z[0].ueber === 'ref' && Z[1].stand === 'anlage' && Z[1].geraet.key === '1/1' && !Z[1].marker, 'Zuordnung über MG/Nr.; Melder ohne Marker: „nur in der Anlage“', Z); }
{ const Z = PA.abgleich([M('m1', { adr: 'a17 ' })], [ME('2/1', { adresse: 'A17' })], []);
  t(Z.length === 1 && Z[0].stand === 'passt' && Z[0].ueber === 'adr', 'ohne MG/Nr. über Adresse/SN (Groß/Klein und Leerzeichen egal)', Z); }
{ const Z = PA.abgleich([M('m1', { adr: '17' }), M('m2', { adr: '17' })], [ME('2/1', { adresse: '17' })], []);
  t(Z.filter(z => z.stand === 'passt').length === 1 && Z.find(z => z.stand === 'passt').marker.id === 'm1' && Z.find(z => z.stand === 'plan').marker.id === 'm2', 'doppelte Adresse: nur der erste Marker wird zugeordnet', Z); }
{ const Z = PA.abgleich([M('m1', { ref: '1/1', typ: 'T', adr: '5' })], [ME('1/1', { art: 'ORM', adresse: '6' })], []);
  t(Z[0].stand === 'abweichend' && Z[0].unterschiede.join() === 'Meldertyp,Adresse/SN', 'Typ und Adresse verschieden: „weicht ab“ mit benannten Unterschieden', Z);
  t(PA.abgleich([M('m1', { ref: '1/1', typ: '' })], [ME('1/1')], [])[0].stand === 'passt', 'Marker ohne Meldertyp (nur Nummer): kein Unterschied'); }
{ const Z = PA.abgleich([M('m1', { ref: '9/9' }), M('m2')], [], []);
  t(Z.length === 2 && Z.every(z => z.stand === 'plan' && !z.geraet), 'Marker ohne Treffer: „nur im Plan“', Z); }
{ const Z = PA.abgleich([M('m3', { ref: '10/1' }), M('m0'), M('m2', { ref: '2/1' })], [ME('2/1'), ME('10/1'), ME('1/1')], []);
  t(Z.map(z => z.stand + ':' + (z.marker?.id || z.geraet.key)).join() === 'passt:m2,passt:m3,plan:m0,anlage:1/1', 'Reihenfolge: zugeordnete nach MG/Nr. (Zahlen), dann nur Plan, dann nur Anlage', Z.map(z => z.stand)); }
{ const Z = PA.abgleich([M('m1', { typ: 'SIR' })], [], [{ id: 'g1', name: 'Sirene Flur', typ: 'SIR', adr: '', marker: 'm1' }, { id: 'gv_m9', name: 'Lampe', typ: 'BL', adr: '', vorgemerkt: true, marker: 'm9' }]);
  t(Z.length === 1 && Z[0].stand === 'passt' && Z[0].geraet.id === 'g1' && Z[0].ueber === 'marker', 'Gerät ohne MG/Nr.: über seine Verknüpfung zum Marker zugeordnet; Geräte anderer Pläne erscheinen nicht', Z); }
{ const Z = PA.abgleich([M('m1', { ref: '1/1' })], [ME('1/1'), ME('5/1')], [], { andere: new Set(['5/1']) });
  t(Z.length === 1, 'Melder mit Marker auf einem anderen Plan gilt nicht als fehlend („alle Pläne der Anlage“)', Z); }
// Übernahme in die Anlage
{ const G = [{ id: 'g1', mg: 1, typ: 'auto', art: 'ORM', melder: [{ nr: 1 }] }];
  const u = PA.uebernahme(M('m1', { ref: '7/3', typ: 'DKM', adr: '44' }), G);
  const g7 = u.gruppen.find(g => g.mg === 7);
  t(u.neu === true && g7 && g7.typ === 'hand' && g7.art === 'DKM' && g7.melder.length === 1 && g7.melder[0].nr === 3 && g7.melder[0].adresse === '44' && G.length === 1 && u.gruppen.map(g => g.mg).join() === '1,7' && g7.id && g7.id !== 'g1', 'MG/Nr. ohne Gruppe: Gruppe 7 mit Melder 3 angelegt, Art aus dem Meldertyp, Adresse übernommen; Eingabe unverändert', u);
  const u2 = PA.uebernahme(M('m2', { ref: '1/4', typ: 'T', adr: '9' }), G), m4 = u2.gruppen[0].melder.find(m => m.nr === 4);
  t(u2.neu === true && u2.gruppen[0].melder.map(m => m.nr).join() === '1,4' && m4.art === 'T' && m4.adresse === '9', 'vorhandene Gruppe: Melder ergänzt, abweichender Typ am Melder', u2);
  const u3 = PA.uebernahme(M('m3', { ref: '1/1', typ: 'ORM' }), G);
  t(u3.neu === false && u3.gruppen[0].melder.length === 1, 'vorhandener Melder: nichts doppelt', u3);
  const u4 = PA.uebernahme(M('m4', { typ: 'SIR', adr: '3', notiz: 'Flur' }), G);
  t(u4.vormerkung && u4.vormerkung.marker === 'm4' && u4.vormerkung.typ === 'SIR' && u4.vormerkung.adr === '3' && u4.vormerkung.name === 'Flur' && !u4.gruppen, 'ohne MG/Nr.: Vormerkung für die Geräteaufstellung', u4);
  t(PA.uebernahme(M('m5', { ref: '0/1' }), G).vormerkung && PA.uebernahme(M('m6', { ref: 'x' }), G).vormerkung, 'ungültige MG/Nr. wird wie „ohne“ behandelt'); }
// Gleichstand
{ t(JSON.stringify(PA.planZuAnlage(M('m1', { typ: 'T', adr: '5' }), { nr: 1, art: 'ORM', ort: 'Flur' }, 'ORM')) === JSON.stringify({ nr: 1, art: 'T', ort: 'Flur', adresse: '5' }), 'Plan → Anlage: Meldertyp und Adresse/SN in den Melder');
  t(JSON.stringify(PA.planZuAnlage(M('m1', { typ: 'ORM', adr: '' }), { nr: 1, art: 'T', adresse: '7' }, 'ORM')) === JSON.stringify({ nr: 1 }), 'Plan → Anlage: Typ wie die Gruppe und leere Adresse stehen nicht am Melder');
  t(JSON.stringify(PA.anlageZuPlan({ art: 'T', adresse: '8' })) === JSON.stringify({ typ: 'T', adr: '8' }), 'Anlage → Plan: Meldertyp und Adresse/SN in den Marker'); }
console.log(`Planabgleich: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
