// Konflikt-Marke an Feldern (21.12.2026): Gruppierung, Titel, Marke, Kopfmarke. Aufruf: node tests/konfliktmarke_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const K = await import(pathToFileURL(BASIS + '/web/js/konfliktmarke.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x ?? ''); } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const L = [
  { id: 1, datensatz: 'k1', art: 'kunde', feld: 'name', verworfen: '"Alt GmbH"', behalten: '"Neu GmbH"', von: 'Tom Tech', zeit: '2026-12-20 10:00:00' },
  { id: 2, datensatz: 'k1', art: 'kunde', feld: 'name', verworfen: '"Älter GmbH"', behalten: '"Neu GmbH"', von: 'Tom Tech', zeit: '2026-12-21 09:30:00' },
  { id: 3, datensatz: 'k1', art: 'kunde', feld: 'ort', verworfen: '"<script>x</script>"', behalten: '"Bonn"', von: 'Partner: Laptop', zeit: '2026-12-21 09:31:00' },
  { id: 4, datensatz: 'p1', art: 'pruefung', feld: 'ck_3', verworfen: '{"s":"ok"}', behalten: '{"s":"offen"}', von: 'x', zeit: '2026-12-21 09:00:00' },
  { id: 5, datensatz: 'p1', art: 'pruefung', feld: 'steuer', verworfen: '[]', behalten: '[1]', von: 'x', zeit: '2026-12-21 09:00:00' },
];
const M = K.konflikteJeDatensatz(L);
t(M.get('k1').get('name').length === 2 && M.get('k1').get('name')[0].id === 2, 'gleiches Feld gruppiert, neuester zuerst', M.get('k1').get('name'));
t(M.get('k1').size === 2 && !M.has('zz'), 'Felder je Datensatz');
t(K.konflikteJeDatensatz(null).size === 0, 'leere Liste');

t(K.markeHtml('k1', 'plz', [], 'PLZ', esc) === '', 'ohne Konflikt keine Marke');
t(K.markeHtml('k1', 'plz', undefined, 'PLZ', esc) === '', 'ohne Konflikt (undefined) keine Marke');
const m = K.markeHtml('k1', 'name', M.get('k1').get('name'), 'Name', esc);
t(m.includes('data-a="kfMarke"') && m.includes('data-ds="k1"') && m.includes('data-feld="name"') && m.includes('class="kf-marke"'), 'Marke mit Aktion', m);
const tt = K.markeTitel(M.get('k1').get('name'), 'Name');
t(tt.startsWith('Gleichzeitig geändert am 21.12.2026 09:30 (Tom Tech)') && tt.includes('verworfen „Älter GmbH“') && tt.endsWith('Klick für Einzelheiten'), 'Titel', tt);
const mo = K.markeHtml('k1', 'ort', M.get('k1').get('ort'), 'Ort', esc);
t(!mo.includes('<script>') && mo.includes('&lt;script&gt;'), 'Wert maskiert', mo);
const lang = K.markeTitel([{ ...L[0], verworfen: JSON.stringify('x'.repeat(200)) }], 'Name');
t(lang.length < 200 && lang.includes('…'), 'langer Wert gekürzt', lang);
t(K.wertText('{"s":"ok"}') === '{"s":"ok"}' && K.wertText('"a"') === 'a' && K.wertText('null') === '(leer)' && K.wertText('kaputt{') === 'kaputt{', 'wertText');

// kopfmarke_zaehlt_alle_felder: Konflikte auf Feldern ohne Formularfeld (Checkliste, Liste je Id) zählen in der Kopfmarke
const kopf = K.kopfMarkeHtml('p1', M, esc);
t(kopf.includes('2 gleichzeitige Änderungen') && kopf.includes('data-a="kfMarke"') && kopf.includes('data-ds="p1"') && !kopf.includes('data-feld'), 'Kopfmarke zählt alle Felder', kopf);
t(K.kopfMarkeHtml('k1', M, esc).includes('3 gleichzeitige Änderungen'), 'Kopfmarke zählt Konflikte, nicht Felder');
t(K.kopfMarkeHtml('k1', new Map([['k1', new Map([['name', [L[0]]]])]]), esc).includes('1 gleichzeitige Änderung<'), 'Einzahl');
t(K.kopfMarkeHtml('zz', M, esc) === '', 'Kopfmarke leer ohne Konflikte');

console.log(`konfliktmarke: ${ok} ok, ${nok} Fehler`);
if (nok) process.exit(1);
