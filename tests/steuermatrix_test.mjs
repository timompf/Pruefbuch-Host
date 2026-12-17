// Steuermatrix aus Zuordnungen (Lastenheft 16.12.2026, 3.3 B3). Aufruf: node tests/steuermatrix_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = await import(pathToFileURL(BASIS + '/web/js/steuermatrix.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Meldegruppen und Bereiche ausdehnen
t(gleich(M.mgAusdehnen({ mg: [5], bereiche: [{ von: 101, bis: 103 }] }), [5, 101, 102, 103]), 'Bereich 101–103 + MG 5', M.mgAusdehnen({ mg: [5], bereiche: [{ von: 101, bis: 103 }] }));
t(gleich(M.mgAusdehnen({ mg: [7, 3, 3], bereiche: [{ von: 9, bis: 8 }, { von: '', bis: 4 }] }), [3, 4, 7, 8, 9]), 'doppelt, vertauscht und halber Bereich');
t(M.mgAusdehnen({ bereiche: [{ von: 1, bis: 999999 }] }).length <= 2000, 'riesiger Bereich wird begrenzt');

// Spaltentext
t(M.spaltenText([4, 5, 6, 7, 12]) === '4–7, 12', 'spaltenText 4–7, 12', M.spaltenText([4, 5, 6, 7, 12]));
t(M.spaltenText([12, 4, 5]) === '4, 5, 12' && M.spaltenText([]) === '', 'Paar ohne Strich, sortiert, leer');

// Zuordnungen aus den Feldern sm_* – zwei Geräte legen je eines an (Abgleich je Feld)
const a = { steuer: [{ id: 's1', gruppe: 'Sirenen OG' }, { id: 's2', gruppe: 'Blitzleuchte' }, { id: 's3', gruppe: 'RWA' }],
  sm_x: { steuer: ['s1', 's2'], art: 'mg', mg: [5], bereiche: [{ von: 101, bis: 103 }], bedingung: '2m' },
  sm_y: { steuer: ['s3'], art: 'extern', frei: [{ nr: '500', text: 'Amok' }], bedingung: 'jeder' }, sm_z: null };
const Z = M.zuordnungenAus(a);
t(Z.length === 2 && Z.map(z => z.id).sort().join() === 'x,y', 'Zuordnungen aus sm_* (ohne gelöschte), Id aus dem Feldnamen', Z);
t(M.zuordnungenAus({ el_sm_q: { steuer: ['s1'], art: 'mg', mg: [1] } }, 'el_sm_')[0].id === 'q', 'Entwurf el_sm_*');

// Kurzfassung je Steuergruppe
t(M.kurzfassung('s1', Z) === 'MG 5, 101–103 (2M)', 'Kurzfassung mit 2-Melder', M.kurzfassung('s1', Z));
t(M.kurzfassung('s3', Z) === 'Extern 500 Amok', 'Kurzfassung freier Auslöser', M.kurzfassung('s3', Z));
t(M.kurzfassung('s1', [...Z, { id: 'u', steuer: ['s1'], art: 'ue', bedingung: 'jeder' }]) === 'MG 5, 101–103 (2M) · ÜE ausgelöst', 'mehrere Zuordnungen mit ·');

// Matrix
const mx = M.matrix(a.steuer, Z, [1, 2, 5]);
t(gleich(mx.zeilen, ['s1', 's2', 's3']), 'Zeilen: Steuergruppen');
t(gleich(mx.spalten.filter(s => s.art === 'mg').map(s => s.mg), [1, 2, 5, 101, 102, 103]), 'Spalten: Meldegruppen einzeln (auch aus Bereichen)', mx.spalten);
t(mx.spalten.at(-1).key === 'extern:500' && mx.spalten.at(-1).titel === 'Extern 500 Amok', 'andere Auslöser rechts', mx.spalten.at(-1));
t(mx.zellen.s1['mg:5'] === '2M' && mx.zellen.s2['mg:102'] === '2M' && mx.zellen.s3['extern:500'] === '●' && !mx.zellen.s1['mg:1'], 'Zellen ● / 2M');
t(gleich(mx.zellZuordnung.s1['mg:5'], ['x']), 'Zelle kennt ihre Zuordnung (Klick öffnet sie)');
// freier Auslöser und später importierter gleicher Art und Nummer → gleiche Spalte
const mx2 = M.matrix(a.steuer, [...Z, { id: 'w', steuer: ['s2'], art: 'extern', refs: ['aus_extern_500'], bedingung: 'jeder' }], []);
t(mx2.spalten.filter(s => s.key === 'extern:500').length === 1 && mx2.zellen.s2['extern:500'] === '●', 'frei {500} und aus_extern_500 → eine Spalte', mx2.spalten);
// 2G und jeder in derselben Zelle → ● gewinnt
const mx3 = M.matrix(a.steuer, [{ id: 'g', steuer: ['s3'], art: 'mg', mg: [1, 2], bedingung: '2g' }, { id: 'h', steuer: ['s3'], art: 'mg', mg: [2], bedingung: 'jeder' }], [1, 2]);
t(mx3.zellen.s3['mg:1'] === '2G' && mx3.zellen.s3['mg:2'] === '●', '2G, und ● vor 2G in derselben Zelle', mx3.zellen);

// Simulation
t(gleich(M.simulieren(Z, { mg: { 5: 1 } }), []), '2M mit einem Melder → nichts');
t(gleich(M.simulieren(Z, { mg: { 5: 2 } }), ['s1', 's2']), '2M mit zwei Meldern derselben Gruppe → beide', M.simulieren(Z, { mg: { 5: 2 } }));
t(gleich(M.simulieren(Z, { mg: { 5: 1, 101: 1 } }), []), '2M: zwei Melder in verschiedenen Gruppen reichen nicht');
const G2 = [{ id: 'g', steuer: ['s3'], art: 'mg', mg: [1, 2, 3], bedingung: '2g' }];
t(gleich(M.simulieren(G2, { mg: { 1: 5 } }), []) && gleich(M.simulieren(G2, { mg: { 1: 1, 3: 1 } }), ['s3']), '2G erst ab der zweiten Gruppe');
t(gleich(M.simulieren(Z, { refs: ['extern:500'] }), ['s3']), 'anderer Auslöser');

// alte Klick-Matrix: je angekreuzte Zelle eine Zuordnung; ODER 1:1, andere Bedingungen als Bemerkung
const alt = M.ausAlterMatrix({ s1: [1, 2], s2: [3] }, [{ id: 's1', bed: { art: 'oder' } }, { id: 's2', bed: { art: 'und', verz: 30 } }]);
t(alt.length === 3 && alt.every(z => z.art === 'mg' && z.bedingung === 'jeder' && z.mg.length === 1 && z.alt), 'eine Zuordnung je Zelle, Bedingung jeder, als „alt“ markiert', alt);
t(alt.find(z => z.steuer[0] === 's2').bem.includes('UND') && alt.find(z => z.steuer[0] === 's2').verz === 30 && !alt.find(z => z.steuer[0] === 's1').bem, 'UND als Bemerkung, Verzögerung übernommen');

// Prüfung vor dem Speichern
t(M.zuordnungFehler({ steuer: [], art: 'mg', mg: [1] }) && M.zuordnungFehler({ steuer: ['s1'], art: 'mg' }) && !M.zuordnungFehler({ steuer: ['s1'], art: 'mg', bereiche: [{ von: 1, bis: 3 }] }) && !M.zuordnungFehler({ steuer: ['s1'], art: 'ue' }),
  'Fehler: ohne Steuerung, ohne Meldegruppe; ÜE braucht keine Nummer');

// 16.12.2026 (4.5): importierte Auslöser → Felder aus_<art>_<nr> (Anlage) bzw. el_aus_<art>_<nr> (Entwurf)
{ const F = M.ausloeserFelder([{ art: 'extern', nr: '500', text: 'Amok-Taster OG' }, { art: 'eingang', nr: '1', text: 'Störung Lüftung' }, { art: 'alarmbereich', nr: '1', text: 'Akustik' }, { art: 'unsinn', nr: '9' }, { art: 'extern', nr: ' 1/2 ', text: 'x' }, null]);
  t(JSON.stringify(Object.keys(F)) === '["aus_extern_500","aus_eingang_1","aus_alarmbereich_1","aus_extern_1-2"]' && F.aus_extern_500.text === 'Amok-Taster OG' && F['aus_extern_1-2'].nr === '1/2', 'ausloeserFelder: bekannte Arten, sichere Schlüssel', F);
  t(Object.keys(M.ausloeserFelder([{ art: 'extern', nr: '500' }], 'el_aus_'))[0] === 'el_aus_extern_500' && JSON.stringify(M.ausloeserFelder(undefined)) === '{}', 'ausloeserFelder: Präfix für den Entwurf, leer ohne Liste'); }

console.log(`Steuermatrix: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
