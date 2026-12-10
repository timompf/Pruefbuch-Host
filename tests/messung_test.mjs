// Bewertung Schallpegel und STIPA (Spec 4, D1). Aufruf: node tests/messung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const M = await import(pathToFileURL(BASIS + '/web/js/messung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
let r = M.bewerteSchall({ ruhe: 48, alarm: 72 }); t(r.ok && !r.gruende.length, 'Alarm 72, Ruhe 48 → ok', r);
r = M.bewerteSchall({ ruhe: 40, alarm: 70, schlaf: true }); t(!r.ok && r.gruende.some(g => /75 dB\(A\)/.test(g)), 'Schlafraum 70 → unter 75 dB(A)', r);
r = M.bewerteSchall({ ruhe: 58, alarm: 66 }); t(!r.ok && r.gruende.some(g => /10 dB\(A\)/.test(g)), 'Abstand unter 10 dB(A)', r);
r = M.bewerteSchall({ ruhe: 40, alarm: 121 }); t(!r.ok && r.gruende.some(g => /120/.test(g)), 'über 120 dB(A)', r);
r = M.bewerteSchall({ ruhe: 40, alarm: 64 }); t(!r.ok && r.gruende.some(g => /65 dB\(A\)/.test(g)), 'unter 65 dB(A)', r);
r = M.bewerteSchall({ ruhe: 40, alarm: '72,5' }); t(r.ok, 'Komma-Werte');
r = M.bewerteStipa([{ sti: 0.55 }, { sti: 0.50 }]); t(r.ok && Math.abs(r.mittel - 0.525) < 1e-9 && !r.einzelUnter.length, 'STIPA 0,55/0,50 → ok, Mittel 0,525', r);
r = M.bewerteStipa([{ sti: 0.52 }, { sti: 0.48 }]); t(!r.ok && Math.abs(r.mittel - 0.5) < 1e-9, 'STIPA Mittel genau 0,50 ist nicht über 0,5', r);
r = M.bewerteStipa([{ sti: 0.7 }, { sti: 0.44 }, { sti: 0.7 }]); t(!r.ok && JSON.stringify(r.einzelUnter) === '[1]', 'Einzelwert 0,44 → nicht ok, Index genannt', r);
r = M.bewerteStipa([{ sti: '0,6' }]); t(r.ok, 'STIPA mit Komma');
t(!M.bewerteStipa([]).ok, 'leere Messung nicht bestanden');
console.log(`Messung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
