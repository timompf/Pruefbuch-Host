// Zoom-Baustein (30.12.2026): Stufen und Mausrad – reine Logik
import assert from 'node:assert/strict';
import { naechste, radFaktor } from '../web/js/zoomflaeche.js';
assert.equal(naechste(1, 1, 1, 8), 1.5);
assert.equal(naechste(1.27, 1, 1, 8), 1.5, 'Zwischenwert nach zwei Fingern: nächste Stufe');
assert.equal(naechste(1.27, -1, 1, 8), 1);
assert.equal(naechste(8, 1, 1, 8), 8);
assert.equal(naechste(3, 0, 1, 8), 1);
assert.equal(naechste(1, -1, 0.32, 8), 0.32, 'unter 100 %: ganze Breite');
assert.equal(naechste(0.32, 1, 0.32, 8), 1);
assert.equal(naechste(2, 0, 0.32, 8), 0.32, 'Einpassen zeigt alles');
const rad = (deltaY, o = {}) => radFaktor({ deltaY, deltaMode: 0, ctrlKey: false, ...o });
assert.ok(rad(-100) > 1.1 && rad(-100) < 1.3, 'Raste nach oben: größer');
assert.ok(Math.abs(rad(-100) * rad(100) - 1) < 1e-9, 'hin und zurück gleich');
assert.ok(Math.abs(rad(-3, { deltaMode: 1 }) - rad(-100)) < 0.03, 'Zeilen wie Bildpunkte (Firefox)');
assert.ok(rad(-4, { ctrlKey: true }) > rad(-4), 'Touchpad mit zwei Fingern (Strg, kleine Werte) wirkt spürbar');
assert.ok(rad(-5000) <= 1.5, 'große Sprünge begrenzt');
console.log('zoomflaeche ok');
