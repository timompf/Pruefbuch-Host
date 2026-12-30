// Hinweis statt kaputtem Bild (30.12.2026): Grund → Text und Wartezeit bis zum nächsten Versuch
import assert from 'node:assert/strict';
import { hinweis, grundAus, wartezeit } from '../web/js/ladehinweis.js';
assert.equal(hinweis('laedt', 'Der Plan').titel, 'Der Plan wird geladen …');
assert.equal(hinweis('offline', 'Der Plan').titel, 'Der Plan ist noch nicht auf diesem Gerät.');
assert.match(hinweis('offline', 'Der Plan').text, /von selbst, sobald der Server erreichbar ist/);
assert.match(hinweis('unterwegs', 'Das Bild').titel, /^Das Bild ist noch nicht angekommen/);
assert.match(hinweis('bluetooth', 'Der Plan').text, /Netzwerk/);
assert.match(hinweis('fehlt', 'Der Plan').titel, /fehlt auf dem Server/);
assert.match(hinweis('kaputt', 'Der Plan').titel, /lässt sich nicht anzeigen/);
assert.equal(hinweis('fehler', 'Der Plan', 'Fehler 500').text, 'Fehler 500');
// Grund aus der Antwort: ohne Code = keine Verbindung; der Server nennt sonst den Grund
assert.equal(grundAus(new Error('Keine Verbindung zum Server.')), 'offline');
assert.equal(grundAus(Object.assign(new Error('x'), { code: 404, extra: { grund: 'unterwegs' } })), 'unterwegs');
assert.equal(grundAus(Object.assign(new Error('x'), { code: 404, extra: { grund: 'constructor' } })), 'fehler');
assert.equal(grundAus(Object.assign(new Error('x'), { code: 500 })), 'fehler');
assert.equal(grundAus(Object.assign(new Error('x'), { code: 404 })), 'fehler');   // älterer Server ohne Grund
// Wartezeit wächst; was von selbst nicht kommen kann, wird nicht dauernd angefragt
assert.deepEqual([0, 1, 2, 9].map(n => wartezeit('offline', n)), [3000, 6000, 12000, 30000]);
assert.equal(wartezeit('fehlt', 0), 0); assert.equal(wartezeit('kaputt', 0), 0);
console.log('ladehinweis ok');
