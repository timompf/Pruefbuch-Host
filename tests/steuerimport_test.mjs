// Geführter Import der Steuerungen (30.12.2026): zuordnen, Unterschiede, übernehmen – ohne eigene Angaben zu überschreiben. Aufruf: node tests/steuerimport_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url))), lade = f => import(pathToFileURL(BASIS + '/web/js/' + f).href);
const I = await lade('steuerimport.js'), S = await lade('steuergruppen.js'), V = await lade('importstand.js');
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const st = (nr, ort, z = {}) => ({ zentrale: '1', ring: '2', adresse: String(nr), pos: nr, typ: 'BX-REL4', rolle: 'steuerung', ort, sg: { nr: String(nr) }, ...z });
const TN = [st(11, 'Ansteuerung RWA Halle'), st(12, 'Aufzug Nord'), st(13, '')];
const P = { teilnehmer: TN }, v = S.importVorschlag(P, { mitGruppen: true }), G = Object.fromEntries(v.gruppen.map(g => [g.mitglieder[0].split('|')[2], g]));
const HAND = { id: 'h1', nr: '11', gruppe: 'RWA Dach', art: 'RWA', anz: 2, orte: 'Dach Ost\nDach West', schalt: '24 V schaltend', anschluss: 'Klemme X4', bem: 'Notiz', firma: 'Muster' };

// ---- Unterschiede
{ const u = I.vergleich(HAND, G[11], v.tn), F = Object.fromEntries(u.felder.map(x => [x.feld, x]));
  t(F.gruppe?.alt === 'RWA Dach' && F.gruppe.neu === 'Ansteuerung RWA Halle' && F.gruppe.vor === 'eigen' && F.anschluss?.vor === 'eigen', 'abweichende Felder nebeneinander, eigene Angabe vorgewählt', u);
  t(u.dazu.includes('znr') && !F.znr && !F.nr && !u.dazu.includes('nr'), 'leere Felder werden gefüllt, gleiche nicht genannt', u);
  t(!F.orte && !F.anz, 'eine Einheit, deren Ort schon der Name ist: Orte und Anzahl sind kein Unterschied', u.felder.map(x => x.feld)); }
{ const u = I.vergleich({ id: 'x', gruppe: 'Steuerung 12', art: 'Sonstiges', nr: '12', tnk: '1|2|12' }, G[12], v.tn);
  t(u.felder.find(x => x.feld === 'gruppe')?.vor === 'datei', 'Platzhaltername aus einem früheren Import: Datei vorgewählt, aber sichtbar', u);
  t(I.vergleich({ id: 'x', gruppe: '12', art: 'Aufzug', nr: '12' }, G[12], v.tn).felder.find(x => x.feld === 'gruppe')?.vor === 'eigen', 'von Hand angelegt: eigener Name vorgewählt, auch wenn er nur eine Nummer ist'); }
t(!I.vergleich({ id: 'x', nr: '13', gruppe: 'Tor', art: 'Tür' }, G[13], v.tn).felder.length, 'was die Datei nicht nennt, ist kein Unterschied', I.vergleich({ id: 'x', nr: '13', gruppe: 'Tor', art: 'Tür' }, G[13], v.tn));

// ---- Anwenden
{ const vor = JSON.stringify(HAND), e = I.anwenden(HAND, G[11], v.tn, {});
  t(['gruppe', 'art', 'anz', 'orte', 'schalt', 'anschluss', 'bem', 'firma', 'id', 'nr'].every(k => e[k] === HAND[k]) && e.znr === '1' && e.tnk === '1|2|11', 'ohne Auswahl bleibt jede eigene Angabe, leere Felder gefüllt', e);
  t(JSON.stringify(HAND) === vor, 'Original unverändert');
  const d = I.anwenden(HAND, G[11], v.tn, { gruppe: 'datei' }); t(d.gruppe === 'Ansteuerung RWA Halle' && d.anschluss === 'Klemme X4', 'nur das gewählte Feld aus der Datei', d); }
{ const e = I.anwenden({ id: 'x', gruppe: 'Steuerung 12', art: 'Sonstiges', nr: '12', tnk: '1|2|12' }, G[12], v.tn, I.vorwahl({ id: 'x', gruppe: 'Steuerung 12', art: 'Sonstiges', nr: '12', tnk: '1|2|12' }, G[12], v.tn));
  t(e.gruppe === 'Aufzug Nord', 'Vorwahl angewendet', e); }

// ---- Ergänzung für den Vorgang: gilt beim Abschluss nur, solange die Anlage noch den alten Wert hat
{ const neu = I.anwenden(HAND, G[11], v.tn, { gruppe: 'datei' }), ez = I.ergaenzung(HAND, neu);
  t(JSON.stringify(S.ergaenzungAnwenden(HAND, ez)) === JSON.stringify(neu) || Object.keys(neu).every(k => S.ergaenzungAnwenden(HAND, ez)[k] === neu[k]), 'Ergänzung führt zum selben Ergebnis', [ez, S.ergaenzungAnwenden(HAND, ez)]);
  const spaeter = S.ergaenzungAnwenden({ ...HAND, gruppe: 'RWA Dach Süd', znr: '3' }, ez); t(spaeter.gruppe === 'RWA Dach Süd' && spaeter.znr === '3', 'inzwischen geänderte Angabe bleibt', spaeter);
  t(I.ergaenzung(HAND, { ...HAND }) === null, 'nichts geändert: keine Ergänzung'); }

// ---- Zuordnen: Reihenfolge und Abschnitte
{ const H = [HAND, { id: 'h2', gruppe: 'Aufzug', art: 'Aufzug', anz: 1 }, { id: 'h3', nr: '55', gruppe: 'Sirene EG', art: 'Sirene/Akustik' }], z = I.schritt1(v, H);
  t(JSON.stringify(z.erkannt.map(x => x.ziel)) === '["h1"]' && z.pruefen.map(x => x.ziel).join() === 'h2' && z.neu.length === 1 && z.nurAnlage.map(h => h.id).join() === 'h3', 'erkannt, bitte prüfen, neu, nur in der Anlage', z); }
{ const H = [HAND], zw = { tn: v.tn, gruppen: [G[11], { ...G[12] }], zuordnung: [{ vid: G[12].id, wahl: 'zu', ziel: 'h1' }] }; t(I.schritt1(zw, H).pruefen.length === 2, 'zwei Steuerungen der Datei auf dieselbe: bitte prüfen', I.schritt1(zw, H)); }

// ---- „neu anlegen“ überschreibt nie eine vorhandene Steuerung
{ const id = S.steuerId(['1|2|11']), da = new Map([[id, { id, tnk: '1|2|11', gruppe: 'RWA Dach' }]]);
  t(I.freieId(['1|2|11'], da) === id + '_2', 'dieselben Mitglieder schon vorhanden: eigene Id', I.freieId(['1|2|11'], da));
  t(I.freieId(['1|2|11'], new Map()) === id && I.freieId(['1|2|11'], new Map([[id, { id, tnk: '1|2|11', weg: true }]])) === id, 'sonst die gemeinsame Id (zwei Geräte ohne Verbindung), auch nach dem Entfernen'); }

// ---- Zusammenfassung
{ const Z = I.folgen(v, [HAND], [{ vid: G[11].id, wahl: 'zu', ziel: 'h1' }, { vid: G[12].id, wahl: 'neu' }, { vid: G[13].id, wahl: 'ignorieren' }], { [G[11].id]: { gruppe: 'datei' } });
  t(Z.some(z => z[1] === 'Wird neu angelegt' && /Aufzug Nord/.test(z[2])) && Z.some(z => z[1] === 'Wird geändert' && /Bezeichnung/.test(z[2]) && z[3] === 'bisher RWA Dach') && Z.some(z => z[1] === 'Leere Felder gefüllt') && Z.some(z => z[1] === 'Wird nicht übernommen'), 'Zusammenfassung nennt neu, geändert, gefüllt, ausgelassen', Z); }

// ---- Reihenfolge der Datei: „#2“ wechselt den Besitzer, die Nummer entscheidet
{ const T1 = [st(1, 'A', { adresse: '5', sg: { nr: '101' } }), st(2, 'B', { adresse: '5', sg: { nr: '102' } })], vh = [{ id: 'a', nr: '101', gruppe: 'A', tnk: '1|2|5' }, { id: 'b', nr: '102', gruppe: 'B', tnk: '1|2|5#2' }];
  const T2 = [T1[1], T1[0]], z = S.gegenueberstellung(S.vorschlag(T2), vh, T2).zuordnung; t(z[0].ziel === 'b' && z[1].ziel === 'a', 'andere Reihenfolge in der Datei: Nummer zählt', z); }

// ---- offener Vorschlag: von Hand vergebene Namen bleiben beim nächsten Import
{ const alt = { ...v, gruppen: v.gruppen.map(g => g.id === G[13].id ? { ...g, gruppe: 'Tor Süd', hand: true } : g) }, n = I.handUebernehmen(alt, S.importVorschlag(P, { mitGruppen: true }));
  t(n.gruppen.some(g => g.gruppe === 'Tor Süd' && g.hand) && n.gruppen.length === v.gruppen.length, 'eigener Name am Vorschlag bleibt', n.gruppen); }

// ---- Stand davor
{ const a = { steuer: [HAND, { id: 'h9', gruppe: 'X' }], sgv: { a: 1 }, name: 'BMZ', gruppen: [{ mg: 1, ring: '' }] };
  const b = { steuer: [{ ...HAND, gruppe: 'Neu' }, { id: 'h9', gruppe: 'X' }, { id: 'n1', gruppe: 'Dazu' }], sgv: null, name: 'BMZ', gruppen: [{ mg: 1, ring: '3' }], teilnehmer: [{ ring: '1' }], imp_1: {} };
  const s = V.standDavor(a, b); t(!('sgv' in s) && !('name' in s) && !('imp_1' in s) && Object.keys(s.steuer.e).sort().join() === 'h1,n1', 'gemerkt wird nur, was der Import geändert hat', s);
  const r = V.zurueckholen(s, b); t(JSON.stringify(r.felder.steuer) === JSON.stringify(a.steuer) && r.felder.gruppen[0].ring === '' && r.felder.teilnehmer === null && r.behalten === 0, 'zurückgeholt', r);
  const c = { ...b, steuer: [{ ...HAND, gruppe: 'Danach' }, b.steuer[1], b.steuer[2], { id: 'eigen', gruppe: 'E' }] }, r2 = V.zurueckholen(s, c);
  t(r2.felder.steuer.map(x => x.gruppe).join() === 'Danach,X,E' && r2.behalten === 1, 'was danach geändert wurde, bleibt', r2);
  t(V.zurueckholen(JSON.parse(JSON.stringify(s)), { ...b, steuer: b.steuer.map(x => Object.fromEntries(Object.entries(x).reverse())) }).behalten === 0, 'Reihenfolge der Felder zählt nicht');
  const w = V.standDavor({ steuer: [HAND] }, { steuer: [] }); t(V.zurueckholen(w, { steuer: [] }).felder.steuer[0].id === 'h1', 'entfernter Eintrag kommt zurück'); }
console.log(`Steuerimport: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
