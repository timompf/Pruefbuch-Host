// Umfang der Inbetriebnahme bei Netzteilen, Steuergruppen und weiteren Listen (30.12.2026). Aufruf: node tests/ibnumfang_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url))), U = await import(pathToFileURL(BASIS + '/web/js/ibnumfang.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const ids = L => L.map(x => x.id).join(','), p = (o = {}) => ({ art: 'Inbetriebnahme', status: 'laufend', ...o });
t(['netzteile', 'steuer', 'seite:srwageraete', 'schall', undefined].map(U.listeVon).join('|') === 'netz|steuer|ssrwageraete||', 'listeVon');
const L = [{ id: 'n1', bestand: true }, { id: 'n2', bestand: true }, { id: 'n3', entwurf: true }, { id: 'n4', entwurf: true, geaendert: true }], neu = { el_netz_n3: { id: 'n3' }, el_netz_n4: { id: 'n4', ersetzt: true } };
let r = U.umfang(p(neu), 'netz', L);
t(ids(r.drin) === 'n3' && ids(r.draussen) === 'n1,n2,n4', 'nur Neues; vom Import ergänzter Bestand bleibt draußen', r);
r = U.umfang(p({ ...neu, ih_netz_n1: true, ih_netz_n3: false }), 'netz', L); t(ids(r.drin) === 'n1' && ids(r.draussen) === 'n2,n3,n4', 'von Hand geholt und zurückgesetzt', r);
r = U.umfang(p(neu), 'netz', L, { W: { n2: { ul: { wert: '27,3' } }, n1: { ul: { wert: '' } } } }); t(ids(r.drin) === 'n2,n3', 'beantwortete Punkte bleiben immer', r);
r = U.umfang(p({ ih_netz_n2: false }), 'netz', L, { W: { n2: { ul: { wert: '27,3' } } }, dazu: { netz: new Set(['n1']) } }); t(ids(r.drin) === 'n1,n2', 'nach Auftragsbeginn importiert', r);
t(ids(U.umfang(p(), 'netz', [{ id: 'n1', entfernen: true }]).draussen) === '' && !U.umfang(p({ ih_netz_n1: true }), 'netz', [{ id: 'n1', entfernen: true }]).drin.length, 'wird entfernt: nichts zu prüfen');
t(U.umfang(p({ status: 'abgeschlossen' }), 'netz', L).drin.length === 4 && U.umfang(p({ rev: { nr: 2 } }), 'netz', L).drin.length === 4, 'früher abgeschlossene: voller Umfang, auch in Revision');
t(ids(U.umfang(p({ status: 'abgeschlossen', umfang: 1, ...neu }), 'netz', [{ id: 'n1' }, { id: 'n3' }, { id: 'n3', entwurf: true }]).drin) === 'n3', 'nach dem Abschluss: Neues einmal');
const f = U.festhalten(p({ ih_netz_n2: false }), { netz: L }, { netz: new Set(['n1', 'n2']) }); t(JSON.stringify(f) === '{"umfang":1,"ih_netz_n1":true}', 'festhalten', f);
t(JSON.stringify(U.festhalten(p({ rev: { nr: 2 } }), {}, {})) === '{}', 'Revision alter Inbetriebnahmen bleibt ohne Kennzeichen');
console.log(`ibnumfang: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
