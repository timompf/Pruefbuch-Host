// Arbeiten eines Termins: Verknüpfung mit Aufträgen, mehrere Anlagen, Abbild für ältere Stände. Aufruf: node tests/arbeiten_test.mjs
import * as A from '../web/js/arbeiten.js';
let gut = 0, schlecht = 0;
const t = (ok, name, x) => { if (ok) gut++; else { schlecht++; console.log('FEHLER', name, x === undefined ? '' : JSON.stringify(x)); } };
const gl = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const alt = { id: 't1', anlage: 'a1', art: 'Wartung', auftrag: '', jahr: 2027, quartal: 1, datum: '2027-01-12' };
const T = { id: 't2', anlagen: ['a1', 'a2'], anlage: 'a1', art: 'Instandsetzung', auftrag: 'au1', notiz: 'Schlüssel beim Pförtner', datum: '2027-01-12', techniker: 'Tom Tech', erledigt: false,
  vk_x: { id: 'x', pos: 0, art: 'Instandsetzung', anlagen: ['a1'], auftrag: 'au1', vorgang: 'e1' }, vk_w1: { id: 'w1', pos: 1, art: 'Wartung', anlagen: ['a1'], jahr: 2027, quartal: 1 }, vk_w2: { id: 'w2', pos: 2, art: 'Wartung', anlagen: ['a2'], jahr: 2027, quartal: 1 }, vk_weg: null };

// Bestand
t(gl(A.arbeitenVon(alt).map(a => [a.id, a.art, a.anlagen, a.quartal]), [['a0', 'Wartung', ['a1'], 1]]), 'Bestand: eine Arbeit');
t(gl(A.arbeitenVon({ ...alt, weitereArten: ['Montage'] }).map(a => a.art), ['Wartung', 'Montage']), 'Bestand: je Art eine Arbeit');
t(A.arbeitenVon({ titel: 'Schulung', art: 'Schulung' }).length === 1 && A.arbeitenVon(null).length === 0 && A.arbeitenVon({ titel: 'x' }).length === 0, 'eigener Termin, leer');
t(A.arbeitenVon({ auftrag: 'au1' }).length === 1, 'Bestand ohne Art bleibt am Auftrag');
// Lesen
t(gl(A.arbeitenVon(T).map(a => a.id), ['x', 'w1', 'w2']) && gl(A.auftraegeVon(T), ['au1']) && gl(A.anlagenVon(T), ['a1', 'a2']), 'Reihenfolge, Aufträge, Anlagen');
t(gl(A.arbeitenFuer(T, { anlage: 'a2' }).map(a => a.id), ['w2']) && gl(A.arbeitenFuer(T, { anlage: 'a1', pruefung: true }).map(a => a.id), ['w1']), 'Arbeiten einer Anlage');
t(gl(A.arbeitenVon({ anlagen: ['a1', 'a2'], vk_q: { id: 'q', art: 'Montage', anlagen: [] } })[0].anlagen, ['a1', 'a2']), 'leere Anlagen = alle');
// Teilsicht
const au = A.teil(T, { auftrag: 'au1' }), an = A.teil(T, { anlage: 'a2' });
t(au.art === 'Instandsetzung' && au.notiz === '' && gl(au.anlagen, ['a1']) && !JSON.stringify(au).includes('Wartung') && !JSON.stringify(au).includes('a2') && au.techniker === 'Tom Tech', 'im Auftrag: nur die eigene Arbeit, ohne Notiz', au);
t(an.art === 'Wartung' && an.anlage === 'a2' && an.quartal === 1 && an.auftrag === '' && an.notiz, 'an der Anlage: ihre Arbeiten, mit Notiz', an);
t(A.teil(T, { auftrag: 'au9' }) === null && A.teil(T, { vorgang: 'e1' }).art === 'Instandsetzung', 'fremder Auftrag, Schritt');
t(A.teil({ ...alt, auftrag: 'au1' }, { auftrag: 'au1' }).art === 'Wartung', 'Teilsicht auf Bestand');
// Abschluss je Arbeit
let f = A.erledigen(T, { auftrag: 'au1' });
t(Object.keys(f).join() === 'vk_x' && f.vk_x.erledigt === true, 'Auftrag fertig: nur seine Arbeit, der Termin bleibt offen', f);
const T1 = { ...T, ...f, ...A.erledigen({ ...T, ...f }, { anlage: 'a1', pruefung: true }) };
f = A.erledigen(T1, { anlage: 'a2', pruefung: true });
t(T1.erledigt === false && f.erledigt === true && f.vk_w2.erledigt, 'letzte Arbeit fertig: Termin erledigt', f);
t(gl(A.erledigen(alt), { erledigt: true }) && gl(A.erledigen({ ...alt, erledigt: true }), {}), 'Bestand wird beim Abschluss nicht umgeschrieben');
t(A.erledigen({ ...T1, ...f }, {}, false).erledigt === false, 'wieder offen');
// Lösen
f = A.loesen(T, { auftrag: 'au1' });
t(f.vk_x === null && f.art === 'Wartung' && f.auftrag === '' && gl(f.anlagen, ['a1', 'a2']) && f.vk_w1.pos === 0, 'Auftrag gelöst: Wartung bleibt, Abbild zieht nach', f);
t(A.loesen({ ...alt, auftrag: 'au1' }, { auftrag: 'au1' }) === null, 'letzte Arbeit: nichts übrig');
t(gl(A.loesen(T, { anlage: 'a1' }).anlagen, ['a2']), 'Anlage ohne Arbeit fällt heraus');
// Umhängen
t(A.umhaengen(T, 'au1', 'au2').vk_x.auftrag === 'au2' && A.umhaengen(T, 'au1', 'au2').auftrag === 'au2' && gl(A.umhaengen(T, 'au9'), {}), 'Auftrag zusammengelegt');
t(gl(A.umhaengen({ ...alt, auftrag: 'au1' }, 'au1'), { auftrag: '', vorgang: '' }) && A.umhaengen(T, 'au1').vk_x.vorgang === '', 'Auftrag gelöscht: Arbeit bleibt ohne Auftrag');
// Anlage gelöscht
f = A.ohneAnlage(T, 'a1');
t(gl(f.anlagen, ['a2']) && f.vk_x === null && f.vk_w1 === null && f.anlage === 'a2' && f.art === 'Wartung' && A.ohneAnlage(alt, 'a1') === null, 'Anlage gelöscht', f);
// Zusammenfassen und Aufteilen
let n = 0; const id = () => 'n' + n++;
const G = A.gruppen(T);
t(G.length === 2 && G[1].alle && G[1].teile.length === 2 && !G[0].alle, 'Fenster: gleiche Wartungen zusammen', G);
t(gl(A.aufteilen(G, ['a1', 'a2'], id).map(a => [a.id, a.anlagen]), [['x', ['a1']], ['w1', ['a1']], ['w2', ['a2']]]) && n === 0, 'unverändert gespeichert: gleiche Kennungen');
f = A.aufteilen([{ art: 'Wartung', alle: true, jahr: 2027, quartal: 1 }, { art: 'Montage', alle: true }], ['a1', 'a2'], id);
t(f.length === 3 && gl(f.map(a => a.anlagen.length), [1, 1, 2]) && f[2].alle, 'Wartung je Anlage, Montage einmal', f);
t(A.aufteilen([{ ...G[1], teile: [{ ...G[1].teile[0], erledigt: true }, G[1].teile[1]] }], ['a1', 'a2', 'a3'], id).map(a => a.erledigt).join() === 'true,false,false', 'weitere Anlage: Erledigtes bleibt erledigt');
t(A.aufteilen([{ ...G[1], haken: true }], ['a1', 'a2'], id).every(a => a.erledigt), 'Haken am Fenster gilt für alle');
// Speicherfelder
f = A.felderAus(alt, { anlagen: ['a1', 'a2'], arbeiten: A.aufteilen([{ ...A.gruppen(alt)[0] }], ['a1', 'a2'], id) });
t(f.vk_a0.anlagen[0] === 'a1' && f.art === 'Wartung' && f.anlage === 'a1' && f.quartal === 1 && f.erledigt === false, 'Bestand umgestellt', f);
// fremde Arbeiten
const F = { ...T, anlagen: ['a1'], vk_w2: { id: 'w2', pos: 2, fremd: true } };
t(A.arbeitenVon(F)[2].fremd && A.auftraegeVon(F).length === 1 && A.teil(F, { anlage: 'a1' }).vk_w2 === undefined, 'fremde Arbeit ohne Einzelheiten');
f = A.felderAus(F, { arbeiten: A.arbeitenVon(F).slice(0, 1) });
t(!('vk_w2' in f) && f.vk_w1 === null, 'fremde Arbeit bleibt beim Speichern', f);
t(A.erledigen({ ...F, vk_w1: null }, {}).erledigt === undefined, 'fremde Arbeit offen: Termin bleibt offen');
console.log(`Arbeiten: ${gut} gut, ${schlecht} Fehler`); process.exit(schlecht ? 1 : 0);
