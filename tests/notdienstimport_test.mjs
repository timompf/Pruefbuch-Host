// Import der Jahresübersicht „Notdienst“ (PDF und Excel), erfundene Vorlage aus tests/beispieldaten/notdienst_erzeugen.py. Aufruf: node tests/notdienstimport_test.mjs
import { readFileSync } from 'node:fs';
import { pdfTexte } from '../web/js/pdfposition.js';
import * as I from '../web/js/notdienstimport.js';
import * as N from '../web/js/notdienst.js';
let ok = 0, fehl = 0;
const t = (b, name, z) => { if (b) ok++; else { fehl++; console.log('FEHLER', name, z === undefined ? '' : JSON.stringify(z).slice(0, 600)); } };
const datei = n => new Uint8Array(readFileSync(new URL('./beispieldaten/' + n, import.meta.url)));
const fehlerVon = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
const NAMEN = ['Amsel A.', 'Sommer', 'Moser', 'Doris D.', 'Erle-Eich', 'Finkenried F.'];

const T = await pdfTexte(datei('notdienst_jahr.pdf'));
t(T.some(x => /NOTDIENST-Kalender 2027/.test(x.text)) && T.some(x => x.text === 'Januar') && T.some(x => /März/.test(x.text)), 'PDF: Texte mit Umlauten', T.slice(0, 5));
const jan = T.find(x => x.text === 'Januar'), dez = T.find(x => x.text === 'Dezember');
t(jan.x < dez.x && Math.abs(jan.y - dez.y) < 1, 'PDF: Lage der Texte');

const P = I.ausTexten(T);
t(P.jahr === 2027 && P.eintraege.length === 53, '53 Dienste 2027', [P.jahr, P.eintraege.length]);
t(P.eintraege.every(e => N.wochentag(e.datum) === 5) && P.eintraege[0].datum === '2027-01-01' && P.eintraege.at(-1).datum === '2027-12-31', 'alle am Freitag, nach Datum', P.eintraege.slice(0, 3));
t([...new Set(P.eintraege.map(e => e.name))].sort().join('|') === [...NAMEN].sort().join('|'), 'Namen ohne Feiertage, Kalenderwochen und Umbruch', [...new Set(P.eintraege.map(e => e.name))]);
t(P.eintraege.find(e => e.datum === '2027-03-26').name === 'Amsel A.' || NAMEN.includes(P.eintraege.find(e => e.datum === '2027-03-26').name), 'Karfreitag: nur der Name');
t(P.warnungen.length === 0, 'keine Warnungen', P.warnungen);

// Zellen von Hand (Aufbau wie ausTexten/ausZeilen sie liefern)
const z = (monat, tag, text) => ({ monat, tag, text });
const A = I.auswerten(2027, [z(1, 1, 'Neujahr Amsel A.'), z(1, 6, 'Heilige 3 Könige'), z(1, 8, 'Buche'), z(1, 15, 'Celle'), z(1, 20, 'Buche'), z(1, 27, 'Betriebsversammlung'), z(5, 17, 'Pfingst- montag'), z(5, 27, 'Fron- leichnam'), z(12, 31, 'Silvester Doris')]);
t(A.eintraege.map(e => e.name).join() === 'Amsel A.,Buche,Celle,Doris', 'Feiertagsnamen abgetrennt', A.eintraege);
t(A.warnungen.some(w => /20\.01\.2027/.test(w) && /Buche/.test(w)) && A.warnungen.some(w => /Betriebsversammlung/.test(w)) && A.warnungen.length === 2, 'Namen und Texte an anderen Tagen werden gemeldet, nicht verschluckt', A.warnungen);
t(!!(await fehlerVon(() => I.auswerten(2027, [z(1, 6, 'Heilige Drei Könige')]))), 'nur Feiertage: Fehler');

// Excel
const zeilen = JSON.parse(readFileSync(new URL('./beispieldaten/notdienst_jahr_zeilen.json', import.meta.url)));
const X = I.ausZeilen(zeilen);
t(X.jahr === 2027 && JSON.stringify(X.eintraege) === JSON.stringify(P.eintraege), 'Excel: gleiche Dienste wie PDF', X.eintraege.slice(0, 3));
t(/Monat/.test(await fehlerVon(() => I.ausZeilen([['Kunde', 'Ort'], ['x', 'y']]))), 'Excel ohne Monatsspalten: verständlicher Fehler');

// falsche Dateien
t(/kein PDF|keine PDF/i.test(await fehlerVon(() => pdfTexte(new TextEncoder().encode('hallo')))), 'kein PDF');
t(/Monat/.test(await fehlerVon(async () => I.ausTexten(await pdfTexte(datei('plan_2seiten.pdf'))))), 'anderes PDF: verständlicher Fehler', await fehlerVon(async () => I.ausTexten(await pdfTexte(datei('plan_2seiten.pdf')))));
t(/Text/.test(await fehlerVon(() => I.ausTexten([]))), 'PDF ohne Text (Scan): verständlicher Fehler');
t(typeof await fehlerVon(() => pdfTexte(datei('notdienst_jahr.pdf').subarray(0, 9000))) === 'string', 'abgeschnittene Datei hängt nicht');

// Zeilenumbruch mit Initiale, verschlüsselt
t(/geschützt|verschlüsselt/.test(await fehlerVon(() => pdfTexte(new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<</Type /Catalog>>\nendobj\ntrailer\n<</Root 1 0 R /Encrypt 9 0 R>>\n')))), 'verschlüsseltes PDF');

// Vergleich mit dem Bestand
const E = N.einstellung(null), k = x => x, zu = { 'Amsel A.': 'k1', Buche: 'k2', Celle: '' };
const L = [{ datum: '2027-01-01', name: 'Amsel A.' }, { datum: '2027-01-08', name: 'Buche' }, { datum: '2027-01-15', name: 'Amsel A.' }, { datum: '2027-01-22', name: 'Celle' }, { datum: '2027-01-29', name: 'Buche' }];
const D = [{ id: 'a', von: '2027-01-01T14:00', bis: '2027-01-08T08:00', person: 'k1' }, { id: 'b', von: '2027-01-08T14:00', bis: '2027-01-15T08:00', person: 'k1' }, { id: 'c', von: '2027-01-15T14:00', bis: '2027-01-18T08:00', person: 'k1' }];
const W = [{ id: 'w', stand: 'angenommen', entschieden: '1', teile: [{ von: '2027-01-08T14:00', bis: '2027-01-15T08:00', ab: 'k1', an: 'k3' }] }];
const V = I.vergleich(L, zu, D, W, E, k);
t(V.map(v => v.stand).join() === 'gleich,anders,anders,ohne,neu', 'neu, gleich, abweichend, ohne Zuordnung', V.map(v => v.stand));
t(V[4].von === '2027-01-29T14:00' && V[4].bis === '2027-02-05T08:00' && V[4].person === 'k2', 'übliche Dauer', V[4]);
t(V[1].vorhanden.map(d => d.id).join() === 'b' && V[1].getauscht === true && V[2].getauscht === false, 'Abweichung nennt den vorhandenen Dienst und ob er getauscht ist', V[1]);
t(I.vergleich([{ datum: '2027-01-02', name: 'Buche' }], zu, [], [], E, k)[0].von === '2027-01-02T14:00', 'Beginn = Tag in der Vorlage');
// Übernehmen: keine Woche geht verloren, auch wenn ein vorhandener Dienst zwei Wochen der Vorlage berührt (Durchsicht 27.12.2026)
{ const alt = [{ id: 'lang', von: '2027-01-01T14:00', bis: '2027-01-15T08:00', person: 'k3', name: 'Celle' }], zwei = [{ datum: '2027-01-01', name: 'Amsel' }, { datum: '2027-01-08', name: 'Buche' }], beide = { Amsel: 'k1', Buche: 'k2' };
  const U = I.uebernahme(I.vergleich(zwei, beide, alt, [], E, k), true);
  t(U.weg.join() === 'lang' && U.neu.map(n => [n.von.slice(5, 10), n.person].join()).join(' ') === '01-01,k1 01-08,k2', 'zweiwöchiger Dienst wird durch beide Wochen ersetzt', U);
  const H = I.uebernahme(I.vergleich(zwei, { Amsel: 'k1' }, alt, [], E, k), true);
  t(H.weg.join() === 'lang' && H.neu.some(n => n.person === 'k3' && n.von === '2027-01-08T08:00' && n.bis === '2027-01-15T08:00'), 'nicht ersetzter Rest bleibt beim bisherigen Techniker', H);
  t(I.uebernahme(I.vergleich(zwei, beide, alt, [], E, k), false).neu.length === 0, 'ohne Häkchen bleibt alles, wie es ist'); }
{ const A2 = I.auswerten(2027, [[1, 1, 'Amsel'], [1, 8, 'Nikolaus'], [1, 15, 'Buche']].map(([monat, tag, text]) => ({ monat, tag, text })));
  t(A2.warnungen.some(w => /08\.01\.2027/.test(w)), 'Text am üblichen Wochentag ohne erkannten Namen wird gemeldet', A2.warnungen); }
console.log(`${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
