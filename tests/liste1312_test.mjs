// Liste vom 13.12.2026 – reine Prüfungen (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md, im Git-Verlauf)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };
const K = JSON.parse(readFileSync(new URL('../web/katalog.json', import.meta.url)));

// B1 – Abschnitt „Meldergruppen“ entfällt, dafür ein allgemeiner Prüfpunkt unter „Melder und Module“
for (const typ of ['BMA', 'EMA']) {
  const A = K.ibn[typ].abschnitte;
  ok(A.every(a => a.t !== 'Meldergruppen' && a.liste !== 'gruppen'), `${typ}: kein Abschnitt „Meldergruppen“ je Gruppe`);
  const P = A.flatMap(a => a.p.map(x => ({ ab: a.id, id: x[0], name: x[1], art: x[2] }))).filter(x => x.name === 'Anzeige und Texte der Meldegruppen korrekt');
  ok(P.length === 1 && P[0].ab === 'melder' && P[0].art === 'p', `${typ}: Prüfpunkt „Anzeige und Texte der Meldegruppen korrekt“ unter „Melder und Module“`);
  const ids = A.find(a => a.id === 'melder').p.map(x => x[0]);
  ok(new Set(ids).size === ids.length, `${typ}: Kennungen im Abschnitt eindeutig`);
}

// A0 – Melder-Matrix im Raster: Zahl der Spalten = höchste Meldernummer
const MP = await import('../web/js/melderpruefung.js');
ok(MP.rasterSpalten([{ melder: [{ nr: 1 }, { nr: 2 }, { nr: 40 }] }, { melder: [{ nr: 3 }] }]) === 40, 'rasterSpalten: höchste Meldernummer über alle Gruppen');
ok(MP.rasterSpalten([]) === 1 && MP.rasterSpalten([{ melder: [] }, {}]) === 1, 'rasterSpalten: ohne Melder eine Spalte');
ok(MP.rasterSpalten([{ melder: [{ nr: '7' }, { nr: 'A' }, { nr: 2.5 }, { nr: 0 }] }]) === 7, 'rasterSpalten: nur ganze Nummern ab 1 zählen');

// A4 – Plausibilitätshinweis: Umgang offen / zulässige Abweichung / Mangel / Bemerkung
const PS = await import('../web/js/plausstand.js');
ok(PS.plausArt({ ok: true, grund: 'x' }) === 'abw' && PS.plausArt({ ok: true, art: 'mangel' }) === 'mangel' && PS.plausArt({ ok: true, art: 'bem' }) === 'bem', 'plausArt: alte Bestätigung gilt als zulässige Abweichung');
ok(PS.plausArt(undefined) === '' && PS.plausArt({}) === '' && PS.plausArt({ art: 'unsinn', ok: true }) === 'abw', 'plausArt: ohne Angabe offen, Unbekanntes wie Abweichung');
const z1 = PS.plausZeile({ id: 'a', text: 'Hinweis', quelle: 'Norm' }, { ok: true, art: 'bem', bem: 'geklärt mit Betreiber' });
ok(z1.art === 'bem' && z1.bem === 'geklärt mit Betreiber' && z1.ok === true && z1.text === 'Hinweis' && z1.quelle === 'Norm', 'plausZeile: Bemerkung mit Text');
ok(PS.plausZeile({ id: 'a', text: 'H', quelle: 'N' }, { ok: true, grund: 'TAB' }).grund === 'TAB' && PS.plausZeile({ id: 'a', text: 'H', quelle: 'N' }, undefined).ok === false, 'plausZeile: Begründung der Abweichung; offen ist nicht bearbeitet');
ok(PS.plausText({ ok: true, art: 'mangel', bem: 'Akku zu klein' }) === 'Als Mangel aufgenommen: Akku zu klein' && PS.plausText({ ok: true, grund: 'TAB' }) === 'Als zulässige Abweichung bestätigt: TAB' && PS.plausText({ ok: true, art: 'bem', bem: 'ok' }) === 'Bemerkung: ok' && PS.plausText({}) === 'Nicht bestätigt.', 'plausText: Zeile für das Protokoll');


// E1 – Rahmen der Herkunft für Plan, Blockschaltbild und Dokument
const RA = await import('../web/js/rahmen.js');
ok(JSON.stringify(RA.herkunft('#/ibn/p1/plaene', { anlage: 'a1' })) === JSON.stringify({ art: 'ibn', id: 'p1', reiter: 'plaene', abschnitt: '', zurueck: '#/ibn/p1/plaene' }), 'herkunft: aus der Inbetriebnahme');
ok(RA.herkunft('#/anlage/a1/dokumente/doku', {}).art === 'anlage' && RA.herkunft('#/anlage/a1/dokumente/doku', {}).zurueck === '#/anlage/a1/dokumente/doku' && RA.herkunft('#/anlage/a1/dokumente/doku', {}).reiter === 'dokumente', 'herkunft: aus der Anlage, Zurück führt genau dorthin (mit Unterreiter)');
ok(JSON.stringify(RA.herkunft('', { anlage: 'a1', reiter: 'plaene' })) === JSON.stringify({ art: 'anlage', id: 'a1', reiter: 'plaene', abschnitt: '', zurueck: '#/anlage/a1/plaene' }), 'herkunft: ohne Angabe die Anlage des Plans');
ok(RA.herkunft('', { anlage: 'a1', pruefung: 'p1', reiter: 'dokumentation' }).zurueck === '#/ibn/p1/dokumentation' && RA.herkunft(undefined, { anlage: 'a1', reiter: 'dokumente' }).zurueck === '#/anlage/a1/dokumente', 'herkunft: Dokument eines Vorgangs bzw. der Anlage');
ok(RA.herkunft('javascript:alert(1)', { anlage: 'a1', reiter: 'plaene' }).zurueck === '#/anlage/a1/plaene' && RA.herkunft('#/auftrag/au1/plaene', {}).art === 'auftrag', 'herkunft: nur eigene Adressen; Auftrag erkannt');

// E2 – Felder statt Komma-Listen: keine Eingabe der Oberfläche verlangt mehr eine durch Komma oder Semikolon getrennte Liste (Kommentare und „Aus Text einfügen“ zählen nicht)
{ const fs = await import('fs'), V = new URL('../web/js/', import.meta.url).pathname, funde = [];
  for (const f of fs.readdirSync(V).filter(x => x.endsWith('.js'))) fs.readFileSync(V + f, 'utf8').split('\n').forEach((z, i) => { const c = z.replace(/^\s*(\/\/|\/?\*).*$/, '').replace(/\s\/\/ .*$/, '').replace(/\/\*.*?\*\//g, '');
    if (/(mit|durch) Komma|Komma(?: oder [A-Za-zäöü]+)? getrennt|getrennt durch Komma|durch Semikolon|mit Semikolon/i.test(c) && !/Aus Text einfügen|kl-text/.test(c) && !/Neu in \d/.test(c)) funde.push(`${f}:${i + 1}`); });
  ok(funde.length === 0, 'keine Eingabe verlangt eine Trennzeichen-Liste: ' + funde.join(', ')); }

// F1 – Bedienhilfen: Bereich für Umschalt-Klick, Liste der Tasten je Ansicht
{ const BD = await import('../web/js/bedienung.js');
  ok(String(BD.bereichVonBis(['a', 'b', 'c', 'd'], 'c', 'a')) === 'a,b,c' && String(BD.bereichVonBis(['a', 'b', 'c', 'd'], 'b', 'd')) === 'b,c,d', 'bereichVonBis: von … bis in beiden Richtungen, in der Reihenfolge der Liste');
  ok(String(BD.bereichVonBis(['a', 'b'], 'x', 'b')) === 'b' && String(BD.bereichVonBis(['a', 'b'], '', 'a')) === 'a' && BD.bereichVonBis(['a'], 'a', 'z').length === 0, 'bereichVonBis: unbekannter Anfang → nur das Ziel; unbekanntes Ziel → nichts');
  const T0 = BD.tasten({}), TP = BD.tasten({ plan: true }), TM = BD.tasten({ matrix: true });
  { const alle = BD.tasten({ matrix: 1, plan: 1, bsb: 1, liste: 1, tabelle: 1 }), wiki = JSON.parse(readFileSync(new URL('../web/wiki.json', import.meta.url))).artikel.find(a => a.id === 'bedienung-tasten'), lies = readFileSync(new URL('../LIES MICH.txt', import.meta.url), 'utf8');
    ok(wiki && alle.every(t => wiki.inhalt.includes(t.text) && lies.includes(t.text)), 'dieselbe Liste der Tasten steht im Wiki („Bedienung“) und in LIES MICH.txt: ' + alle.filter(t => !wiki?.inhalt.includes(t.text) || !lies.includes(t.text)).map(t => t.taste).join(', ')); }
  ok(T0.some(t => t.taste === '?') && T0.some(t => t.taste === '/') && T0.some(t => /Strg \+ Enter/.test(t.taste)) && !T0.some(t => t.taste === 'M'), 'tasten: allgemeine Tasten immer, „M“ nur im Planeditor');
  { const TB = BD.tasten({ bsb: true });   // P5.3: Geräte im Blockschaltbild mit der Tastatur verschieben
    ok(TB.some(t => t.taste === 'Pfeiltasten' && /Gerät/.test(t.text) && /Rasterfeld/.test(t.text)) && TB.some(t => /Umschalt \+ Pfeiltasten/.test(t.taste) && /fünf/.test(t.text)) && TB.some(t => t.taste === 'Pos1' && /automatisch/.test(t.text)) && !T0.some(t => t.taste === 'Pos1'), 'tasten: Blockschaltbild – Pfeiltasten, Umschalt + Pfeiltasten und Pos1 für das gewählte Gerät'); }
  ok(BD.tasten({ bsb: true }).some(t => t.taste === 'Strg + Pfeiltasten' && /nächsten Gerät/.test(t.text) && /Tab/.test(t.text)) && !BD.tasten({}).some(t => t.taste === 'Strg + Pfeiltasten'), 'K4.3: Strg + Pfeiltasten wechselt im Blockschaltbild das Gerät');
  ok(TP.some(t => t.taste === 'M') && TP.some(t => /＋|\+/.test(t.taste)) && TM.some(t => /Pfeiltasten/.test(t.taste)) && TM.some(t => /Umschalt/.test(t.taste)) && [...T0, ...TP, ...TM].every(t => t.taste && t.text), 'tasten: Planeditor (M, Zoom) und Matrix (Pfeiltasten, Umschalt-Klick) mit Text'); }

console.log(`liste1312_test: ${n} Prüfungen bestanden`);
