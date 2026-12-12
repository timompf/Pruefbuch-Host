// Liste vom 12.12.2026 – reine Prüfungen (Katalog, Bereiche als Baum, Feldart „auswahl“, Blockschaltbild-Teile, Symbolgruppen)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };
const K = JSON.parse(readFileSync(new URL('../web/katalog.json', import.meta.url)));

// A – Prüfpunkte der Inbetriebnahme BMA
const P = K.ibn.BMA.abschnitte.flatMap(s => s.p.map(x => x[1]));
ok(!P.some(t => /Isolationswiderstand/.test(t)), 'kein Prüfpunkt Isolationswiderstand');
ok(!P.some(t => /Rückmeldungen der angesteuerten Anlagen/.test(t)), 'kein Prüfpunkt „Rückmeldungen der angesteuerten Anlagen an der BMZ“');
ok(K.ibn.BMA.abschnitte.find(s => s.id === 'kabel').p.length === 12 && K.ibn.BMA.abschnitte.find(s => s.id === 'steuerung').p.length === 4, 'übrige Punkte bleiben');

console.log(`liste1212_test: ${n} Prüfungen bestanden`);
