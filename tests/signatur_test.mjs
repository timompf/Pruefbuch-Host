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
// Lastenheft 16.12.2026 (2.6, E): Siegel und zweistufige Unterschrift – jede Unterschrift gilt dem Siegel (Hash des Inhalts)
{ const STR = [[[0, 0], [0.5, 0.5], [1, 0.2]]];
  const d = { id: 'd1', titel: 'Übergabebericht', kopf: { anlage: 'BMZ' }, bloecke: [{ art: 'text', text: 'Alles übergeben' }], rollen: ['errichter', 'betreiber'] };
  t(G.dokStand(d) === 'entwurf', 'ohne Siegel: Entwurf');
  const sg = G.siegeln(G.dokInhalt(d), 'Paula', '2026-12-17 10:00:00');
  t(sg.h === G.dokHash(G.dokInhalt(d)) && sg.von === 'Paula' && sg.ts === '2026-12-17 10:00:00', 'Siegel = Hash des Inhalts, wer, wann', sg);
  d.siegel = sg; t(G.dokStand(d) === 'versiegelt', 'versiegelt, noch ohne Unterschrift');
  d.us_errichter = G.signaturBinden(STR, sg.h, '2026-12-17 10:05:00', 'g1');
  t(G.dokStand(d) === 'teilweise' && G.unterschriftGueltig(d.us_errichter, sg, G.dokInhalt(d)), 'Errichter unterschreibt → teilweise, gültig');
  d.us_betreiber = G.signaturBinden(STR, sg.h, '2026-12-17 11:00:00', 'g2');
  t(G.dokStand(d) === 'vollstaendig', 'Betreiber auf demselben Siegel → vollständig');
  const d2 = { ...d, bloecke: [{ art: 'text', text: 'Alles übergeben, bis auf Schlüssel' }] };
  t(!G.unterschriftGueltig(d2.us_errichter, sg, G.dokInhalt(d2)) && !G.unterschriftGueltig(d2.us_betreiber, sg, G.dokInhalt(d2)) && G.dokStand(d2) === 'ungueltig', 'Inhalt geändert → beide Unterschriften ungültig, Stand ungültig (Review Focus 1)');
  const sg2 = G.siegeln(G.dokInhalt(d2), 'Paula', '2026-12-17 12:00:00');
  t(!G.unterschriftGueltig(d.us_betreiber, sg2, G.dokInhalt(d2)) && G.dokStand({ ...d2, siegel: sg2 }) === 'ungueltig', 'Unterschrift aus einem anderen Siegel → ungültig');
  t(G.dokStand({ ...d2, siegel: sg2, us_errichter: undefined, us_betreiber: undefined }) === 'versiegelt', 'neues Siegel ohne Unterschriften → versiegelt');
  t(G.dokStand({ ...d, rollen: [] }) === 'vollstaendig' || G.dokStand({ ...d, rollen: [] }) === 'teilweise', 'ohne vorgesehene Rollen: nicht entwurf'); }
// Lastenheft 16.12.2026 (2.6, E5): Unterschrift am Handy quer – Fläche um 90° gedreht dargestellt, Striche zurückgerechnet
{ const r = G.drehePunkt([0.2, 0.7], true); t(Math.abs(r[0] - 0.7) < 1e-9 && Math.abs(r[1] - 0.8) < 1e-9, 'drehePunkt([0.2, 0.7], gedreht) → [0.7, 0.8]', r);
  t(JSON.stringify(G.drehePunkt([0.2, 0.7], false)) === '[0.2,0.7]', 'ungedreht unverändert');
}
// Rollen mit Anzeigenamen: Stand über den Feldschlüssel
t(G.rolleSchluessel('Prüfer') === 'us_pruefer' && G.rolleSchluessel('Errichter') === 'us_errichter', 'Feldschlüssel je Rolle');
console.log(`Signatur: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
