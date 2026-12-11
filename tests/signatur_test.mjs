// Unterschrift als gebundene Strichdaten (Spec 5, E6). Aufruf: node tests/signatur_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const G = await import(pathToFileURL(BASIS + '/web/js/signatur.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const s = [[[0.1, 0.5], [0.2, 0.4], [0.3, 0.6]], [[0.5, 0.5], [0.7, 0.5]]];
const sig = G.signaturBinden(s, 'abc', '2026-12-08 10:00:00', 'Gerät 1');
t(/^[0-9a-f]{64}$/.test(sig.h) && sig.ts === '2026-12-08 10:00:00' && sig.geraet === 'Gerät 1', 'Bindung mit SHA-256', sig);
t(G.signaturPruefen(sig, 'abc') === true, 'gleiches Dokument → gültig');
t(G.signaturPruefen(sig, 'abd') === false, 'anderes Dokument → ungültig');
const v = JSON.parse(JSON.stringify(sig)); v.striche[0][1][0] = 0.25; t(G.signaturPruefen(v, 'abc') === false, 'veränderter Strichpunkt → ungültig');
const v2 = { ...sig, ts: '2026-12-08 10:00:01' }; t(G.signaturPruefen(v2, 'abc') === false, 'veränderte Zeit → ungültig');
const svg = G.signaturSvg(s, 300, 100);
t(/<path/.test(svg) && !/<image|data:|blob:/.test(svg), 'SVG nur aus Pfaden, kein Bild', svg);
t(G.sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'SHA-256 Prüfwert');
t(G.sigHtml({ striche: s }).includes('<svg') && G.sigHtml({ bild: 'data:image/png;base64,AA' }).includes('<img') && G.sigHtml(null) === '', 'Anzeige: neu als SVG, alte PNG lesbar');
t(G.dokHash({ a: 1, b: [2, 3] }) === G.dokHash({ b: [2, 3], a: 1 }), 'Dokument-Prüfsumme unabhängig von der Feldreihenfolge');
{ const p = { name: 'Max', funktion: 'Haustechnik', telefon: '0511 123', schluessel: true, entscheidung: false, striche: [[[0, 0]]], h: 'x', geraet: 'g', ts: 't', sid: 's' };
  const o = G.ohneUnterschrift(p);
  t(JSON.stringify(o) === JSON.stringify({ name: 'Max', funktion: 'Haustechnik', telefon: '0511 123', schluessel: true, entscheidung: false }), 'Revision: Person behält Telefon und Berechtigungen, nur die Unterschrift entfällt (Nacharbeit 1.9.0)', o); }
{ const o = G.ohneUnterschrift({ name: 'Alt', funktion: 'HT', bild: 'data:image/png;base64,AA', ts: 't', sid: 's' });
  t(JSON.stringify(o) === JSON.stringify({ name: 'Alt', funktion: 'HT' }) && !G.hatSig(o), 'Revision: alte PNG-Unterschrift (bild) entfällt ebenfalls (Review Critical 1)', o); }
console.log(`Signatur: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
