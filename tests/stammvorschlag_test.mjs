// Änderungsvorschläge zu Stammdaten (21.12.2026): web/js/stammvorschlag.js
// Aufruf: node tests/stammvorschlag_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SV = await import(pathToFileURL(BASIS + '/web/js/stammvorschlag.js').href);
let ok = 0, fehl = 0;
const t = (b, n, x) => { if (b) { ok++; console.log('  ok  ' + n); } else { fehl++; console.log('  FEHLER ' + n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const K = { id: 'k1', name: 'Muster GmbH', strasse: 'Weg 1', telefon: '', notiz: null };
const a = SV.aenderungen(K, { name: 'Muster GmbH', strasse: 'Weg 2', telefon: null, notiz: '', email: 'info@muster.example' });
t(gleich(a, { felder: { strasse: 'Weg 2', email: 'info@muster.example' }, alt: { strasse: 'Weg 1', email: null } }), 'aenderungen: nur echte Änderungen, leer = leer', a);
const v = SV.vorschlag('kunde', 'k1', K, { strasse: 'Weg 2' }, { von: 'Mia', datum: '2026-12-21T09:00', titel: 'Muster GmbH', kommentar: 'umgezogen' });
t(v.ziel_art === 'kunde' && v.ziel === 'k1' && v.status === 'offen' && v.von === 'Mia' && gleich(v.felder, { strasse: 'Weg 2' }) && gleich(v.alt, { strasse: 'Weg 1' }), 'vorschlag: Felder, alter Stand, offen', v);
t(SV.vorschlag('kunde', 'k1', K, { name: 'Muster GmbH' }, { von: 'Mia' }) === null, 'vorschlag: ohne Änderung null');
t(gleich(SV.ueberholt(v, K), []), 'ueberholt: Ziel unverändert → nichts');
t(gleich(SV.ueberholt(v, { ...K, strasse: 'Weg 3' }), ['strasse']), 'ueberholt: Feld inzwischen anders geändert');
t(gleich(SV.ueberholt(v, { ...K, strasse: 'Weg 2' }), []), 'ueberholt: schon so geändert → kein Konflikt');
const v2 = { felder: { strasse: 'Weg 2', ort: 'Neustadt' } };
t(gleich(SV.uebernahme(v2, ['ort']), { strasse: 'Weg 2' }) && gleich(SV.uebernahme(v2), v2.felder), 'uebernahme: ausgelassene Felder fehlen');
t(SV.wertText(null) === '–' && SV.wertText(true) === 'ja' && SV.wertText([{ vorname: 'Eva', nachname: 'Ernst' }, { name: 'Pforte' }]) === 'Eva Ernst, Pforte' && SV.wertText('x') === 'x', 'wertText');
t(SV.offen([{ status: 'offen', ziel: 'k1' }, { status: 'abgelehnt', ziel: 'k1' }, { status: 'offen', ziel: 'o1' }], 'k1').length === 1 && SV.offen([{ status: 'offen' }, { status: 'angenommen' }]).length === 1, 'offen: je Ziel und gesamt');
console.log(`\nÄnderungsvorschläge: ${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
