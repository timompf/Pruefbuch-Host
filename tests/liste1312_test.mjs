// Liste vom 13.12.2026 – reine Prüfungen (docs/superpowers/plans/2026-12-13-liste-13-12-plan.md)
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


// A4 – Plausibilitätshinweis: Umgang offen / zulässige Abweichung / Mangel / Bemerkung
const PS = await import('../web/js/plausstand.js');
ok(PS.plausArt({ ok: true, grund: 'x' }) === 'abw' && PS.plausArt({ ok: true, art: 'mangel' }) === 'mangel' && PS.plausArt({ ok: true, art: 'bem' }) === 'bem', 'plausArt: alte Bestätigung gilt als zulässige Abweichung');
ok(PS.plausArt(undefined) === '' && PS.plausArt({}) === '' && PS.plausArt({ art: 'unsinn', ok: true }) === 'abw', 'plausArt: ohne Angabe offen, Unbekanntes wie Abweichung');
const z1 = PS.plausZeile({ id: 'a', text: 'Hinweis', quelle: 'Norm' }, { ok: true, art: 'bem', bem: 'geklärt mit Betreiber' });
ok(z1.art === 'bem' && z1.bem === 'geklärt mit Betreiber' && z1.ok === true && z1.text === 'Hinweis' && z1.quelle === 'Norm', 'plausZeile: Bemerkung mit Text');
ok(PS.plausZeile({ id: 'a', text: 'H', quelle: 'N' }, { ok: true, grund: 'TAB' }).grund === 'TAB' && PS.plausZeile({ id: 'a', text: 'H', quelle: 'N' }, undefined).ok === false, 'plausZeile: Begründung der Abweichung; offen ist nicht bearbeitet');
ok(PS.plausText({ ok: true, art: 'mangel', bem: 'Akku zu klein' }) === 'Als Mangel aufgenommen: Akku zu klein' && PS.plausText({ ok: true, grund: 'TAB' }) === 'Als zulässige Abweichung bestätigt: TAB' && PS.plausText({ ok: true, art: 'bem', bem: 'ok' }) === 'Bemerkung: ok' && PS.plausText({}) === 'Nicht bestätigt.', 'plausText: Zeile für das Protokoll');

// A0 – zusätzliche Markierungen aus dem Service Assistant: Farbstreifen nach Art des Melders
ok(['ORM', 'T', 'O/T', 'DKM', 'RAS', 'FM', 'LWM', 'LRM', 'CO', 'TM', 'FSE', 'SONST'].map(MP.melderKategorie).join(' ') === 'o t m h r f lt lo c x fse y', 'melderKategorie: Kürzel → Art des Streifens');
ok(MP.melderKategorie('') === '' && MP.melderKategorie(undefined) === '' && MP.melderKategorie('orm') === 'o' && MP.melderKategorie('Eigenbau') === 'y', 'melderKategorie: ohne Typ kein Streifen, Unbekanntes „Sonstige“');
ok(MP.KATEGORIEN.length === 14 && MP.KATEGORIEN.every(([k, n]) => k && n), 'KATEGORIEN: Namen für die Legende');

console.log(`liste1312_test: ${n} Prüfungen bestanden`);
