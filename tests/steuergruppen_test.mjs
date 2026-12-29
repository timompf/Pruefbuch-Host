// Steuergruppen-Vorschlag aus Importen (Task E3, rein). Aufruf: node tests/steuergruppen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const S = await import(pathToFileURL(BASIS + '/web/js/steuergruppen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const sg = (i, ort, extra = {}) => ({ zentrale: 'Z1', ring: '1', pos: i, adresse: String(i), rolle: 'signalgeber', typ: 'Sirene', mg: 100 + i, ort, topologieSicher: true, ...extra });
const gesamt = v => v.reduce((s, g) => s + g.mitglieder.length, 0);

// 12 Signalgeber SIR. OG in MG 101–112 -> eine Gruppe
const zwoelf = Array.from({ length: 12 }, (_, i) => sg(i + 1, `SIR. OG Flur ${i + 1}`));
let v = S.vorschlag(zwoelf);
t(v.length === 1 && v[0].mitglieder.length === 12, '12 Signalgeber eine Gruppe', v);
t(v[0].gruppe === 'SIR. OG' && v[0].art === 'Sirene/Akustik' && v[0].id, 'Gruppentext, Art, Id', v[0]);
t(v[0].mitglieder[0] === 'Z1|1|1' && new Set(v[0].mitglieder).size === 12, 'Schlüssel', v[0].mitglieder);
// OG und EG getrennt
v = S.vorschlag([sg(1, 'SIR. OG Flur 1'), sg(2, 'SIR. EG Halle 2'), sg(3, 'sir. og  Treppe 3')]);
t(v.length === 2 && v.map(g => g.mitglieder.length).sort().join() === '1,2', 'OG und EG getrennt, case-insensitiv', v);
// einzelner Signalgeber, fehlende Felder
v = S.vorschlag([{ zentrale: 'Z1', rolle: 'signalgeber' }]);
t(v.length === 1 && v[0].mitglieder.length === 1 && v[0].art === 'Sirene/Akustik' && typeof v[0].gruppe === 'string' && v[0].gruppe, 'einzelner Signalgeber ohne Felder', v);
// keine Steuerungen / leer / andere Rollen
t(S.vorschlag([]).length === 0 && S.vorschlag(undefined).length === 0, 'leer');
t(S.vorschlag([{ zentrale: 'Z1', rolle: 'melder', adresse: '1', ort: 'x' }, { zentrale: 'Z1', rolle: 'eingang', adresse: '2' }]).length === 0, 'keine Steuerungen -> []');
// Art
v = S.vorschlag([sg(1, 'Blitz OG 1', { typ: 'Blitzleuchte' }), { zentrale: 'Z1', ring: '', adresse: 'D5', rolle: 'steuerung', zweck: 'DAMPER_OUTPUT', ort: 'Klappe 1 KG' }, { zentrale: 'Z1', ring: '', adresse: 'D6', rolle: 'steuerung', ort: 'Aufzug' }]);
const art = Object.fromEntries(v.map(g => [g.art, g]));
t(art['Blitzleuchte'] && art['Brandschutzklappe'] && art['Aufzug'], 'Arten', v.map(g => g.art));
// steu.-Präfix, Ziffernwort, Rolle trennt
v = S.vorschlag([{ zentrale: 'Z', ring: '', adresse: 'D1', rolle: 'steuerung', ort: 'Steu. 101 Klappe 1 Flur' }, { zentrale: 'Z', ring: '', adresse: 'D2', rolle: 'steuerung', ort: 'steu. 102 Klappe 2 Halle' }, { zentrale: 'Z', ring: '', adresse: 'D3', rolle: 'signalgeber', ort: 'Klappe 3' }]);
t(v.length === 2 && v.some(g => g.mitglieder.length === 2 && g.gruppe === 'Klappe'), 'steu.-Präfix gestrichen, Rolle trennt', v);
// MG-Gruppierung ohne Textanfang, Zonen nicht mit MG vermischt
v = S.vorschlag([sg(1, '', { mg: 7 }), sg(2, '', { mg: 7 }), { zentrale: 'Z1', ring: '', adresse: 'S1', rolle: 'signalgeber', zone: 'Alarmzone 7' }]);
t(v.length === 2 && v.some(g => g.mitglieder.length === 2 && g.gruppe === 'MG 7') && v.some(g => g.gruppe === 'Alarmzone 7'), 'mg und zone getrennt', v);
// Schlüssel: ohne Adresse mg:, sonst pos:, Kollision #n
v = S.vorschlag([{ zentrale: 'Z', rolle: 'signalgeber', mg: 5 }, { zentrale: 'Z', rolle: 'signalgeber', pos: 9 }, { zentrale: 'Z', ring: '1', adresse: '3', rolle: 'signalgeber' }, { zentrale: 'Z', ring: '1', adresse: '3', rolle: 'signalgeber' }]);
const ks = v.flatMap(g => g.mitglieder);
t(ks.includes('mg:5') && ks.includes('pos:Z|9') && ks.includes('Z|1|3') && ks.includes('Z|1|3#2') && new Set(ks).size === 4, 'Schlüssel', ks);
// Bearbeiten
v = S.vorschlag(zwoelf.slice(0, 4).map((x, i) => sg(i + 1, `SIR. ${['OG', 'EG', 'KG', 'DG'][i]} x`)));
t(v.length === 4, 'vier Gruppen', v);
const z = S.zusammenlegen(v, [v[0].id, v[1].id]);
t(z.length === 3 && gesamt(z) === 4 && z[0].mitglieder.length === 2, 'zusammenlegen', z);
const a = S.aufteilen(z, z[0].id, [z[0].mitglieder[0]]);
t(a.length === 4 && gesamt(a) === 4 && new Set(a.map(g => g.id)).size === 4, 'aufteilen', a);
const m = S.verschieben(a, a[a.length - 1].mitglieder[0], a[0].id);
t(m.length === 3 && gesamt(m) === 4, 'verschieben, leere Gruppe entfällt', m);
t(gesamt(S.verschieben(a, 'unbekannt', a[0].id)) === 4 && S.aufteilen(a, 'nix', ['x']).length === 4, 'unbekannte Eingaben ändern nichts');
t(JSON.stringify(v) === JSON.stringify(S.vorschlag(zwoelf.slice(0, 4).map((x, i) => sg(i + 1, `SIR. ${['OG', 'EG', 'KG', 'DG'][i]} x`)))), 'Originale unverändert/deterministisch');
// freigeben
const tn = zwoelf.slice(0, 3);
const f = S.freigeben(S.vorschlag(tn), tn);
t(f.length === 1 && f[0].anz === 3 && f[0].orte === 'SIR. OG Flur 1\nSIR. OG Flur 2\nSIR. OG Flur 3' && f[0].art === 'Sirene/Akustik' && f[0].gruppe === 'SIR. OG' && f[0].id, 'freigeben', f);
t(S.freigeben(S.vorschlag(tn), tn, g => 'x_' + g.id)[0].id.startsWith('x_'), 'Id-Erzeuger');
// anz = Zahl der gefundenen Teilnehmer (wie Zeilen in orte); null/Nicht-Objekte werden übergangen
const vt = S.vorschlag(tn); vt[0].mitglieder.push('fehlt|1|99');
const f2 = S.freigeben(vt, tn);
t(f2[0].anz === 3 && f2[0].orte.split('\n').length === 3, 'anz = gefundene Teilnehmer', f2);
let vn; try { vn = S.vorschlag([null, 5, 'x', ...tn, undefined]); } catch (e) { vn = e.message; }
t(Array.isArray(vn) && vn.length === 1 && vn[0].mitglieder.length === 3, 'null/Nicht-Objekte übergangen', vn);
let fn; try { fn = S.freigeben(S.vorschlag(tn), [null, ...tn]); } catch (e) { fn = e.message; }
t(Array.isArray(fn) && fn[0].anz === 3, 'freigeben mit null in Teilnehmern', fn);
// Abschluss Paket E (E6): Schlüssel der Teilnehmer an der freigegebenen Steuergruppe (tnk), wiederholter Import, Anlagen ohne Steuergruppen
t(f[0].tnk === 'Z1|1|1\nZ1|1|2\nZ1|1|3', 'freigeben merkt die Teilnehmer-Schlüssel (tnk)', f[0]);
t(f2[0].tnk.split('\n').length === 3 && !f2[0].tnk.includes('fehlt'), 'tnk nur gefundene Teilnehmer', f2[0]);
{ const P = { fmt: 'Inspire', teilnehmer: [...zwoelf.slice(0, 3), sg(4, 'SIR. EG Halle 4'), sg(5, 'SIR. KG Keller 5'), { zentrale: 'Z1', ring: '1', adresse: '9', rolle: 'melder', ort: 'M' }], geraete: [{ kat: 'fwp', unterart: 'ÜE', bez: 'ÜE' }], akkus: [] };
  const v0 = S.importVorschlag(P, { mitGruppen: true });
  t(v0 && v0.gruppen.length === 3 && v0.tn.length === 5 && v0.geraete.length === 1 && v0.fmt === 'Inspire', 'importVorschlag: Gruppen, Teilnehmer (nur Steuerungen/Signalgeber), Geräte', v0);
  const fr = S.freigeben(v0.gruppen.filter(g => g.gruppe === 'SIR. OG'), v0.tn);
  const v1 = S.importVorschlag(P, { mitGruppen: true, steuer: [{ id: 'sgalt', gruppe: 'Alt', orte: 'sir. kg keller 5' }, ...fr] });
  t(v1.gruppen.length === 1 && v1.gruppen[0].mitglieder.join() === 'Z1|1|4', 'wiederholter Import: freigegebene Teilnehmer (tnk) und Orte älterer Gruppen ohne tnk nicht erneut vorgeschlagen', v1.gruppen);
  t(v1.tn.length === 5, 'Teilnehmerliste bleibt vollständig (Schlüssel passen zur Freigabe)');
  const teil = S.freigeben([{ ...v0.gruppen[0], mitglieder: v0.gruppen[0].mitglieder.slice(0, 1) }], v0.tn);
  const v2 = S.importVorschlag(P, { mitGruppen: true, steuer: teil });
  t(v2.gruppen.length === 3 && v2.gruppen.find(g => g.gruppe === 'SIR. OG').mitglieder.length === 2, 'teilweise freigegebene Gruppe: nur die übrigen Teilnehmer', v2.gruppen);
  t(S.importVorschlag(P, { mitGruppen: true, steuer: S.freigeben(v0.gruppen, v0.tn), geraeteDa: new Set(['geraeteliste|üe']) }) === null, 'alles freigegeben und übernommen → kein Vorschlag');
  const v3 = S.importVorschlag(P, { mitGruppen: false });
  t(v3 && v3.gruppen.length === 0 && v3.tn.length === 0 && v3.geraete.length === 1, 'Anlagentyp ohne Steuergruppen: nur Geräte (gruppen: [])', v3);
  t(S.importVorschlag({ ...P, geraete: [] }, { mitGruppen: false }) === null && S.importVorschlag(null, {}) === null, 'ohne Steuergruppen und ohne Geräte → null');
  // offener, bearbeiteter Vorschlag: fragen; behalten → alte Gruppen, Geräte zusammengeführt
  const alt = { ...v0, gruppen: v0.gruppen.map((g, i) => i ? g : { ...g, gruppe: 'von Hand' }) };
  t(S.ersetzenFragen(alt, v0) && !S.ersetzenFragen(v0, { ...v0, zeit: 'x' }) && !S.ersetzenFragen({ ...v0, gruppen: [] }, v0) && !S.ersetzenFragen(null, v0) && S.ersetzenFragen(alt, null), 'Rückfrage nur bei offenem, abweichendem Gruppen-Vorschlag', [S.ersetzenFragen(alt, v0)]);
  const neuG = S.geraeteVorschlag([{ kat: 'fwp', unterart: 'ÜE', bez: 'ÜE' }, { kat: 'fwp', unterart: 'FSD', bez: 'FSD' }], []);
  const b = S.vorschlagBehalten(alt, { ...v0, gruppen: [], geraete: neuG });
  t(b.gruppen[0].gruppe === 'von Hand' && b.tn === alt.tn && b.geraete.map(g => g.bez).join() === 'ÜE,FSD' && new Set(b.geraete.map(g => g.id)).size === 2, 'Behalten: alte Gruppen, neue Geräte ohne Doppel und mit eigener Id', b);
  t(S.vorschlagBehalten(alt, null).geraete.length === 1, 'Behalten ohne neuen Vorschlag'); }
// Final-Review Paket E: Ringliste nur mit Meldern als Teilnehmer und nur Einträge mit Ring (NF: nichts; Inspire: ohne Kanäle der Zentrale)
{ const M = { zentrale: '1', ring: '1', adresse: '1', rolle: 'melder' }, St = { zentrale: '1', ring: '1', adresse: '5', rolle: 'steuerung' }, Zk = { zentrale: '1', ring: '', adresse: 'Steckplatz 6.1', rolle: 'steuerung' };
  t(JSON.stringify(S.ringTeilnehmer([M, St, Zk, null])) === JSON.stringify([M, St]), 'Inspire: Kanäle der Zentrale (ohne Ring) nicht in die Ringliste', S.ringTeilnehmer([M, St, Zk]));
  t(S.ringTeilnehmer([St, Zk]).length === 0 && S.ringTeilnehmer([{ ...St, ring: '' }]).length === 0, 'NF (keine Melder als Teilnehmer): Ringliste unberührt');
  t(S.ringTeilnehmer(undefined).length === 0 && S.ringTeilnehmer([]).length === 0, 'leer'); }
// Geräte-Vorschläge aus dem Import (E4): Netzteile mit Akkutyp → netz, übrige → Geräteliste
let gv = S.geraeteVorschlag([{ kat: 'netzteil', unterart: '', bez: 'Ladeteil', typ: '' }, { kat: 'fwp', unterart: 'ÜE', bez: 'ÜE <b>', typ: '' }, null, 'x'], [{ typ: 'NP38-12' }]);
t(gv.length === 2 && gv[0].ziel === 'netz' && gv[0].akkutyp === 'NP38-12' && gv[1].ziel === 'geraeteliste' && gv[1].kat === 'fwp' && gv[1].unterart === 'ÜE' && gv[0].id !== gv[1].id, 'Geräte-Vorschlag', gv);
gv = S.geraeteVorschlag([], [{ typ: 'NP12-12' }]);
t(gv.length === 1 && gv[0].ziel === 'netz' && gv[0].akkutyp === 'NP12-12' && gv[0].bez, 'Akkus ohne Ladeteil → ein Netzteil-Vorschlag', gv);
t(S.geraeteVorschlag(undefined, undefined).length === 0, 'Geräte-Vorschlag leer');
gv = S.geraeteVorschlag([{ kat: 'netzteil', bez: 'L' }], [{ typ: 'A' }, { typ: 'B' }]);
t(gv.length === 1 && gv[0].akkutyp === 'A' && /B/.test(gv[0].bem), 'weitere Akkutypen als Bemerkung', gv);
// P1.10 (Liste 15.12.2026, E3): gleichnamige Ersatzgruppen werden durchnummeriert
{ const v2 = S.vorschlag([{ zentrale: 'Z', ring: '1', adresse: '1', rolle: 'steuerung' }, { zentrale: 'Z', ring: '1', adresse: '2', rolle: 'steuerung' }, { zentrale: 'Z', ring: '1', adresse: '3', rolle: 'steuerung', ort: 'Aufzug' }]);
  t(JSON.stringify(v2.map(g => g.gruppe)) === JSON.stringify(['Steuergruppe 1', 'Steuergruppe 2', 'Aufzug']), 'zwei namenlose Einzelsteuerungen: „Steuergruppe 1“, „Steuergruppe 2“', v2.map(g => g.gruppe)); }
// P1.11 (Spec P1.6.2): Id einer freigegebenen Steuergruppe aus den Mitgliedern (gleich auf jedem Gerät)
{ t(S.fnv1a('a') === (0xe40c292c).toString(36) && S.fnv1a('') === (0x811c9dc5).toString(36), 'fnv1a: FNV-1a-32 in Basis 36', [S.fnv1a('a'), S.fnv1a('')]);
  t(S.fnv1a('ä') === S.fnv1a('ä') && S.fnv1a('ä') !== S.fnv1a('a'), 'fnv1a: Umlaute über UTF-8');
  const i1 = S.steuerId(['Z1|1|5', 'Z1|1|3']), i2 = S.steuerId('Z1|1|3\nZ1|1|5');
  t(i1 === i2 && i1.startsWith('sg') && i1.length <= 14 && /^[A-Za-z][A-Za-z0-9_]*$/.test(i1), 'steuerId: unabhängig von Reihenfolge und Form (Liste/Text), sg…, höchstens 14 Zeichen', [i1, i2]);
  t(i1 === 'sg' + S.fnv1a('Z1|1|3\nZ1|1|5'), 'steuerId: sg + fnv1a der sortierten Schlüssel mit Zeilenumbruch', i1);
  t(S.steuerId(['Z1|1|3']) !== i1, 'steuerId: andere Mitglieder → andere Id');
  t(S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, 'Z1|1|5\nZ1|1|3']])) === i1, 'steuerId: gleiche Id mit denselben Mitgliedern in belegt (wiederholte Freigabe) → dieselbe Id');
  const k2 = S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, 'X|9|9']]));
  t(k2 === i1 + '_2' && k2.length <= 14 && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test('el_steuer_' + k2), 'steuerId: Kollision mit anderen Mitgliedern → Zusatz _2 (FELD_OK)', k2);
  t(S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, 'X|9|9'], [i1 + '_2', ['Y|1|1']]])) === i1 + '_3', 'steuerId: _2 auch belegt → _3', S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, 'X|9|9'], [i1 + '_2', ['Y|1|1']]])));
  t(S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, 'X|9|9'], [i1 + '_2', 'Z1|1|5\nZ1|1|3']])) === i1 + '_2', 'steuerId: _2 mit denselben Mitgliedern → _2 (wiederholte Freigabe nach Kollision)');
  t(S.steuerId(['Z1|1|5', 'Z1|1|3'], [{ id: i1, tnk: 'X|9|9' }]) === i1 + '_2' && S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, { tnk: 'X' }]])) === i1 + '_2', 'steuerId: belegt auch als Liste von Einträgen bzw. Map auf Einträge');
  t(S.steuerId(['Z1|1|5', 'Z1|1|3'], new Map([[i1, '']])) === i1 + '_2', 'steuerId: Gruppe ohne tnk mit derselben Id (von Hand) gilt als belegt');
  // freigeben gibt idGen die tnk der Gruppe mit
  const T2 = [sg(1, 'SIR. OG Flur 1'), sg(2, 'SIR. OG Flur 2')], v2 = S.vorschlag(T2), seen = [];
  const F2 = S.freigeben(v2, T2, (g, tnk) => { seen.push(tnk); return S.steuerId(tnk); });
  t(F2[0].id === S.steuerId(['Z1|1|1', 'Z1|1|2']) && JSON.stringify(seen) === JSON.stringify([['Z1|1|1', 'Z1|1|2']]), 'freigeben: idGen(g, tnk) – Id aus den Mitgliedern', [F2[0].id, seen]); }
// P1.11 Review: dieselben Mitglieder, anderer Name → dieselbe Id
{ const T3 = [sg(1, 'SIR. OG Flur 1'), sg(2, 'SIR. OG Flur 2')], v3 = S.vorschlag(T3), idg = (g, tnk) => S.steuerId(tnk);
  const a3 = S.freigeben(v3, T3, idg), b3 = S.freigeben(v3.map(g => ({ ...g, gruppe: 'Ganz anders', art: 'Blitzleuchte' })), T3, idg);
  t(a3[0].id === b3[0].id && a3[0].gruppe !== b3[0].gruppe, 'gleiche Mitglieder, anderer Name/Art → dieselbe steuerId', [a3[0], b3[0]]); }
// P2.1 (Spec P2): Gegenüberstellung von Import-Vorschlag und vorhandenen Steuergruppen
{ t(JSON.stringify(S.textWoerter('SIR. Größe-Süd Ölstraße Äpfel')) === JSON.stringify(['sir', 'groessesued', 'oelstrasse', 'aepfel']), 'textWoerter: klein, Umlaute, ß, Punkte und Bindestriche weg', S.textWoerter('SIR. Größe-Süd Ölstraße Äpfel'));
  t(S.textWoerter(null).length === 0 && S.textWoerter('  ').length === 0, 'textWoerter: leer');
  t(S.SCHWELLE === 0.6, 'SCHWELLE 0.6');
  const sirV = { gruppe: 'SIR. OG', art: 'Sirene/Akustik', orte: ['SIR. OG Flur 1'] }, sirB = { gruppe: 'Sirenen OG', art: 'Sirene/Akustik', orte: 'Flur OG links' };
  t(S.textAehnlich(sirV, sirB) >= S.SCHWELLE && S.textAehnlich(sirV, sirB) === S.textAehnlich(sirB, sirV), 'textAehnlich: „SIR. OG“ ↔ „Sirenen OG“ ähnlich, symmetrisch', S.textAehnlich(sirV, sirB));
  t(S.textAehnlich({ gruppe: 'BL OG', art: 'Blitzleuchte', orte: [] }, sirB) < S.SCHWELLE, 'textAehnlich: Blitzleuchte ↔ Sirene unter der Schwelle');
  t(S.textAehnlich({ gruppe: 'a x', art: 'Sonstiges' }, { gruppe: 'ab y', art: 'Sonstiges' }) < S.textAehnlich({ gruppe: 'ab x', art: 'Sonstiges' }, { gruppe: 'ab y', art: 'Sonstiges' }), 'textAehnlich: Präfix braucht mindestens 2 Zeichen');
  t(S.textAehnlich({ gruppe: '', art: 'x' }, sirB) === 0, 'textAehnlich: leerer Text ohne Treffer');
  const T = [sg(1, 'SIR. OG Flur 1'), sg(2, 'SIR. OG Flur 2'), sg(3, 'SIR. OG Flur 3'), sg(4, 'BL OG Halle 4', { typ: 'Blitzleuchte' })];
  const vs = S.vorschlag(T), sirenOG = vs.find(g => g.gruppe === 'SIR. OG'), blOG = vs.find(g => g.gruppe === 'BL OG Halle 4');
  const vorh = [{ id: 'h1', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 2, orte: 'Flur OG links\nFlur OG rechts' }, { id: 'h2', gruppe: 'Steuerung Zentrale', art: 'Sonstiges', anz: 1, orte: 'Zentrale' }];
  let G = S.gegenueberstellung(vs, vorh, T);
  const zu = id => G.zuordnung.find(z => z.vid === id);
  t(zu(sirenOG.id).wahl === 'zu' && zu(sirenOG.id).ziel === 'h1' && /^ähnlicher Name/.test(zu(sirenOG.id).grund), '„SIR. OG“ ↔ „Sirenen OG“: zu, ähnlicher Name', G);
  t(zu(blOG.id).wahl === 'neu' && zu(blOG.id).ziel === undefined, 'Blitzleuchte „BL OG“ ↔ „Sirenen OG“: neu', zu(blOG.id));
  t(JSON.stringify(G.nurAnlage) === JSON.stringify(['h2']), 'Gruppe „Steuerung Zentrale“ ohne tnk und ohne Treffer: nur an der Anlage', G.nurAnlage);
  // Überschneidung in tnk hat Vorrang vor dem Text
  G = S.gegenueberstellung(vs, [{ id: 'X', gruppe: 'Ganz anders', art: 'Sonstiges', anz: 1, orte: '', tnk: 'Z1|1|2\nZ1|1|99' }, ...vorh], T);
  t(zu(sirenOG.id).ziel === 'X' && zu(sirenOG.id).wahl === 'zu' && zu(sirenOG.id).grund === 'gleiche Teilnehmer', 'Überschneidung in tnk vor Text: ziel X, „gleiche Teilnehmer“', zu(sirenOG.id));
  t(!G.nurAnlage.includes('X') && G.nurAnlage.includes('h2') && G.nurAnlage.includes('h1'), 'nurAnlage: Gruppe mit Überschneidung nicht, ohne Überschneidung und Zuordnung (h1, h2) ja', G.nurAnlage);
  // größte Überschneidung gewinnt (tnk als Liste möglich)
  G = S.gegenueberstellung(vs, [{ id: 'k1', gruppe: 'a', art: 'x', tnk: ['Z1|1|1'] }, { id: 'k2', gruppe: 'b', art: 'x', tnk: 'Z1|1|1\nZ1|1|2' }], T);
  t(zu(sirenOG.id).ziel === 'k2', 'größte Überschneidung gewinnt', zu(sirenOG.id));
  // Gleichstand der Ähnlichkeit: passendere Anzahl
  G = S.gegenueberstellung([sirenOG], [{ id: 'g5', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 9, orte: '' }, { id: 'g3', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 3, orte: '' }], T);
  t(G.zuordnung[0].ziel === 'g3', 'Gleichstand: passendere anz', G);
  t(G.zuordnung[0].vid === sirenOG.id && typeof G.zuordnung[0].wert === 'number', 'Eintrag hat vid und wert');
  // leere Eingaben, Eingabe unverändert
  t(S.gegenueberstellung([], [], []).zuordnung.length === 0 && S.gegenueberstellung(undefined, undefined, undefined).nurAnlage.length === 0, 'leer');
  t(S.gegenueberstellung([sirenOG], [], T).zuordnung[0].wahl === 'neu' && S.gegenueberstellung([sirenOG], [null, 'x'], T).zuordnung[0].wahl === 'neu', 'ohne Vorhandene: neu');
  // zuordnenAnwenden
  const hand = { id: 'h1', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', bem: 'Handanlage', bed: 'MG 1', durch: 'D', anschluss: 'A', kontakt: 'K', anz: 2, orte: 'A\nB' };
  const z0 = S.zuordnenAnwenden(hand, sirenOG, T, { anzOrte: false });
  t(z0.tnk === 'Z1|1|1\nZ1|1|2\nZ1|1|3' && z0.anz === 2 && z0.orte === 'A\nB' && z0.gruppe === hand.gruppe && z0.art === hand.art && z0.bem === 'Handanlage' && z0.bed === 'MG 1' && z0.durch === 'D' && z0.anschluss === 'A' && z0.kontakt === 'K', 'zuordnenAnwenden ohne anzOrte: nur tnk neu', z0);
  const z1 = S.zuordnenAnwenden(hand, sirenOG, T, { anzOrte: true });
  t(z1.anz === 3 && z1.orte.startsWith('A\nB\n') && z1.orte.split('\n').length === 5 && z1.gruppe === hand.gruppe && z1.bem === 'Handanlage', 'zuordnenAnwenden mit anzOrte: anz 3, Orte angehängt', z1);
  t(hand.anz === 2 && hand.tnk === undefined && hand.orte === 'A\nB', 'zuordnenAnwenden ändert das Original nicht');
  const z2 = S.zuordnenAnwenden({ ...hand, anz: 7, tnk: 'Z1|1|1\nQ|9|9', orte: 'SIR. OG Flur 1' }, sirenOG, T, { anzOrte: true });
  t(z2.tnk === 'Z1|1|1\nQ|9|9\nZ1|1|2\nZ1|1|3' && z2.anz === 7 && z2.orte === 'SIR. OG Flur 1\nSIR. OG Flur 2\nSIR. OG Flur 3', 'tnk vereinigt ohne Doppel, anz bleibt bei größerem Wert, vorhandener Ort nicht doppelt', z2);
  const zu0 = S.zuordnenAnwenden(hand, { mitglieder: ['fehlt|1|1'] }, T, { anzOrte: true });
  t(zu0.tnk === undefined && zu0.anz === 2 && zu0.orte === 'A\nB' && JSON.stringify(zu0) === JSON.stringify(hand), 'unbekannte Mitglieder: Gruppe bleibt unverändert (kein tnk: \'\')', zu0);
  // Review: Reihenfolge von vorhandene darf nichts ändern (Gleichstand nach Id)
  const gl = [{ id: 'b', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 3, orte: '' }, { id: 'a', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 3, orte: '' }];
  t(S.gegenueberstellung([sirenOG], gl, T).zuordnung[0].ziel === 'a' && S.gegenueberstellung([sirenOG], [...gl].reverse(), T).zuordnung[0].ziel === 'a', 'Gleichstand Ähnlichkeit/Anzahl: kleinste Id, unabhängig von der Reihenfolge');
  const ul = [{ id: 'b', gruppe: 'x', art: 'x', tnk: 'Z1|1|1' }, { id: 'a', gruppe: 'y', art: 'x', tnk: 'Z1|1|1' }];
  t(S.gegenueberstellung([sirenOG], ul, T).zuordnung[0].ziel === 'a' && S.gegenueberstellung([sirenOG], [...ul].reverse(), T).zuordnung[0].ziel === 'a', 'Gleichstand Überschneidung: kleinste Id, unabhängig von der Reihenfolge');
  // Ortszeilen bleiben im Wortlaut (auch Leerzeichen, Leerzeilen, CRLF); neue Orte werden nur angehängt
  const zo = S.zuordnenAnwenden({ ...hand, orte: ' Flur  OG links \r\n\r\nFlur OG rechts' }, sirenOG, T, { anzOrte: true });
  t(zo.orte.startsWith(' Flur  OG links \r\n\r\nFlur OG rechts\n') && zo.orte.endsWith('SIR. OG Flur 3'), 'vorhandener Ortstext unverändert, neue Orte angehängt', zo.orte);
  t(S.zuordnenAnwenden({ ...hand, orte: '' }, sirenOG, T, { anzOrte: true }).orte === 'SIR. OG Flur 1\nSIR. OG Flur 2\nSIR. OG Flur 3', 'leerer Ortstext: ohne führenden Umbruch');
  // Gruppen ohne Id werden übergangen, Ids einheitlich als Text
  const oi = S.gegenueberstellung([sirenOG], [{ gruppe: 'Sirenen OG', art: 'Sirene/Akustik' }, { id: 7, gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 3 }], T);
  t(oi.zuordnung[0].ziel === '7' && oi.nurAnlage.length === 0, 'Gruppe ohne Id übergangen, Id als Text', oi);
  // doppelte Teilnehmerschlüssel (#2), null in tn, zwei Vorschläge mit demselben Ziel
  const D = [sg(1, 'SIR. OG Flur 1'), null, sg(1, 'SIR. OG Flur 1b', { mg: 55 })], DV = S.vorschlag(D);
  const Dk = DV.flatMap(g => g.mitglieder);
  t(Dk.includes('Z1|1|1') && Dk.includes('Z1|1|1#2'), 'doppelter Schlüssel: #2', Dk);
  const zd = S.zuordnenAnwenden({ id: 'h', gruppe: 'G', art: 'x', anz: 0, orte: '' }, { mitglieder: ['Z1|1|1#2', 'Z1|1|1'] }, D, { anzOrte: true });
  t(zd.tnk === 'Z1|1|1#2\nZ1|1|1' && zd.orte === 'SIR. OG Flur 1b\nSIR. OG Flur 1' && zd.anz === 2, 'zuordnenAnwenden mit #2-Schlüssel und null in tn', zd);
  const gd = S.gegenueberstellung(DV, [{ id: 'h', gruppe: 'SIR. OG', art: 'Sirene/Akustik', anz: 2 }], D);
  t(gd.zuordnung.every(z => z.wahl === 'zu' && z.ziel === 'h') && gd.nurAnlage.length === 0, 'gegenueberstellung mit #2 und null in tn', gd);
  const zwei = [{ id: 'v1', gruppe: 'SIR. OG', art: 'Sirene/Akustik', mitglieder: ['Z1|1|1'] }, { id: 'v2', gruppe: 'SIR. OG', art: 'Sirene/Akustik', mitglieder: ['Z1|1|2'] }];
  const g2 = S.gegenueberstellung(zwei, [{ id: 'h1', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', anz: 2 }], T);
  t(g2.zuordnung.length === 2 && g2.zuordnung.every(z => z.ziel === 'h1') && g2.nurAnlage.length === 0, 'zwei Vorschläge, dasselbe Ziel', g2);
  const v2z = S.zuordnenAnwenden(S.zuordnenAnwenden(hand, zwei[0], T, {}), zwei[1], T, {});
  t(v2z.tnk === 'Z1|1|1\nZ1|1|2', 'zwei Vorschläge in dieselbe Gruppe: Mitglieder vereinigt', v2z); }
// P2.3: Ergänzung einer Bestandsgruppe (ez_steuer_<id>) und wirksame Zuordnung der Karte
{ const T = [sg(1, 'SIR. OG Flur 1'), sg(2, 'SIR. OG Flur 2'), sg(3, 'SIR. OG <b>x</b>'), sg(4, 'BL OG Halle 4', { typ: 'Blitzleuchte' })];
  const vs = S.vorschlag(T), sir = vs.find(g => g.gruppe === 'SIR. OG'), bl = vs.find(g => g.gruppe === 'BL OG Halle 4');
  const hand = { id: 'h1', gruppe: 'Sirenen OG', art: 'Sirene/Akustik', bem: 'Handanlage', anz: 2, orte: 'Flur OG links\nFlur OG rechts' };
  for (const anzOrte of [false, true]) {
    const z = S.zuordnenAnwenden(hand, sir, T, { anzOrte }), ez = S.ergaenzungAus(hand, z);
    t(ez && ez.tnk === 'Z1|1|1\nZ1|1|2\nZ1|1|3' && (anzOrte ? ez.anz === 3 && ez.orte === 'SIR. OG Flur 1\nSIR. OG Flur 2\nSIR. OG <b>x</b>' : !('anz' in ez) && !('orte' in ez)), `ergaenzungAus: nur die Ergänzung (anzOrte ${anzOrte})`, ez);
    t(JSON.stringify(S.ergaenzungAnwenden(hand, ez)) === JSON.stringify(z), `ergaenzungAnwenden(ergaenzungAus) = zuordnenAnwenden (anzOrte ${anzOrte})`, [S.ergaenzungAnwenden(hand, ez), z]);
  }
  t(S.ergaenzungAus(hand, { ...hand }) === null, 'ergaenzungAus: nichts ergänzt → null');
  const ezA = S.ergaenzungAus(hand, S.zuordnenAnwenden(hand, sir, T, { anzOrte: true }));
  // Bestand wurde inzwischen geändert (andere Orte, größere Anzahl): Ergänzung hängt nur an, ändert Name, Art, bem nicht
  const b2 = { ...hand, anz: 9, orte: 'Flur OG links\nSIR. OG Flur 2', tnk: 'Z1|1|2', bem: 'geändert' }, e2 = S.ergaenzungAnwenden(b2, ezA);
  t(e2.anz === 9 && e2.orte === 'Flur OG links\nSIR. OG Flur 2\nSIR. OG Flur 1\nSIR. OG <b>x</b>' && e2.tnk === 'Z1|1|2\nZ1|1|1\nZ1|1|3' && e2.bem === 'geändert' && e2.gruppe === 'Sirenen OG', 'ergaenzungAnwenden auf geänderten Bestand: vereinigt, hängt an', e2);
  t(JSON.stringify(S.ergaenzungAnwenden(hand, null)) === JSON.stringify(hand) && JSON.stringify(S.ergaenzungAnwenden(hand, {})) === JSON.stringify(hand), 'ergaenzungAnwenden ohne Ergänzung: unverändert');
  t(hand.tnk === undefined && hand.anz === 2, 'Original unverändert');
  // wirksame Zuordnung: gespeicherte Wahl gilt, sonst Vorbelegung; nurAnlage folgt der Wahl
  const vorh = [hand, { id: 'h2', gruppe: 'Steuerung Zentrale', art: 'Sonstiges', anz: 1, orte: 'Zentrale' }];
  let W = S.zuordnungWirksam(vs, vorh, T, undefined);
  const zw = id => W.zuordnung.find(z => z.vid === id);
  t(zw(sir.id).wahl === 'zu' && zw(sir.id).ziel === 'h1' && zw(bl.id).wahl === 'neu' && JSON.stringify(W.nurAnlage) === '["h2"]', 'zuordnungWirksam ohne Gespeichertes = Vorbelegung', W);
  W = S.zuordnungWirksam(vs, vorh, T, [{ vid: sir.id, wahl: 'neu' }, { vid: bl.id, wahl: 'zu', ziel: 'h2' }]);
  t(zw(sir.id).wahl === 'neu' && zw(sir.id).ziel === undefined && zw(bl.id).ziel === 'h2' && JSON.stringify(W.nurAnlage) === '["h1"]', 'gespeicherte Wahl gilt, nurAnlage nach der Wahl', W);
  W = S.zuordnungWirksam(vs, vorh, T, [{ vid: sir.id, wahl: 'zu', ziel: 'weg' }, { vid: bl.id, wahl: 'ignorieren' }, { vid: 'altes', wahl: 'neu' }]);
  t(zw(sir.id).ziel === 'h1' && zw(bl.id).wahl === 'ignorieren' && W.zuordnung.length === 2, 'Ziel nicht mehr vorhanden → Vorbelegung; ignorieren bleibt; fremde vid übergangen', W);
  W = S.zuordnungWirksam(vs, [{ ...hand, tnk: 'Z1|1|9' }, { id: 'h3', gruppe: 'x', art: 'y', tnk: 'Z1|1|4' }], T, [{ vid: bl.id, wahl: 'neu' }]);
  t(!W.nurAnlage.includes('h3') && W.nurAnlage.length === 0, 'nurAnlage: Gruppe mit Import-Mitglied (tnk) nie „nur an der Anlage“', W); }
// Review P2.3: allgemeine Wörter und verschiedene Geschosse ergeben keine Vorbelegung „zu“
{ const ST = { art: 'Sonstiges' }, SI = { art: 'Sirene/Akustik' };
  t(S.textAehnlich({ ...ST, gruppe: 'Steuerung Lüftung KG', orte: ['Steuerung Lüftung KG 3'] }, { ...ST, gruppe: 'Steuerung Zentrale', orte: 'Zentrale' }) < S.SCHWELLE, '„Steuerung Lüftung KG 3“ ↔ „Steuerung Zentrale“: nur allgemeines Wort gemeinsam');
  t(S.textAehnlich({ ...ST, gruppe: 'Steuerung Lüftung KG' }, { ...ST, gruppe: 'Steuerung Aufzug' }) < S.SCHWELLE, '„Steuerung Lüftung KG“ ↔ „Steuerung Aufzug“');
  t(S.textAehnlich({ ...ST, gruppe: 'Steuergruppe 1' }, { ...ST, gruppe: 'Steuergruppe 2' }) < S.SCHWELLE, '„Steuergruppe 1“ ↔ „Steuergruppe 2“');
  t(S.textAehnlich({ ...SI, gruppe: 'SIR. EG' }, { ...SI, gruppe: 'Sirenen OG' }) < S.SCHWELLE, '„SIR. EG“ ↔ „Sirenen OG“: verschiedene Geschosse');
  t(S.textAehnlich({ ...SI, gruppe: 'SIR. 1. OG' }, { ...SI, gruppe: 'Sirenen 2.OG' }) < S.SCHWELLE && S.textAehnlich({ ...SI, gruppe: 'SIR. 1. OG' }, { ...SI, gruppe: 'Sirenen 1.OG' }) >= S.SCHWELLE, '„1. OG“ ↔ „2.OG“ verschieden, „1. OG“ ↔ „1.OG“ gleich');
  t(S.textAehnlich({ ...SI, gruppe: 'SIR. 1. OG' }, { ...SI, gruppe: 'Sirenen OG' }) >= S.SCHWELLE, '„OG“ ohne Nummer passt zu „1. OG“');
  t(S.textAehnlich({ ...SI, gruppe: 'Klappe OG' }, { ...SI, gruppe: 'Sirenen OG' }) < S.SCHWELLE, 'nur das Geschoss gemeinsam reicht nicht');
  t(S.textAehnlich({ ...SI, gruppe: 'SIR. OG', orte: ['SIR. OG Flur 1'] }, { ...SI, gruppe: 'Sirenen OG', orte: 'Flur OG links\nFlur OG rechts' }) >= S.SCHWELLE, 'Beispiel der Spec: „SIR. OG …“ ↔ „Sirenen OG“ passt weiter');
  t(S.textAehnlich({ ...ST, gruppe: 'Steuerung Lüftung' }, { ...ST, gruppe: 'Lüftung Steuerung' }) >= S.SCHWELLE, 'gemeinsames Fachwort trotz allgemeinem Wort');
  const T = [sg(1, 'Steuerung Lüftung KG 3', { rolle: 'steuerung', typ: 'Relais' })], V = S.vorschlag(T);
  const G = S.gegenueberstellung(V, [{ id: 'z', gruppe: 'Steuerung Zentrale', art: 'Sonstiges', anz: 1, orte: 'Zentrale' }], T);
  t(G.zuordnung[0].wahl === 'neu' && JSON.stringify(G.nurAnlage) === '["z"]', 'gegenueberstellung: Import-Steuerung wird neu, „Steuerung Zentrale“ nur an der Anlage', G); }
// 4.5 A4: Akku mit Anzahl und Kapazität aus dem Import → Netzteil-Vorschlag
{ const V = S.geraeteVorschlag([], [{ typ: 'Akku M 2 x 44Ah', anz: 2, ah: 44 }]);
  t(V.length === 1 && V[0].ziel === 'netz' && V[0].akkutyp === 'Akku M 2 x 44Ah' && V[0].akkuanz === 2 && V[0].ah === 44, 'Akku 2 × 44 Ah im Netzteil-Vorschlag', V); }
// Lastenheft 16.12.2026 (3.4 B4): ÜE – übertragene Meldungen werden Steuerungen
{ const ue = { id: 'g7', bez: 'TUE Siemens' }, M = S.ueMeldungen(ue, ['Brand/Feuer', 'Störung', 'Abschaltung/Revision']);
  t(M.length === 3 && M.map(g => g.art).join() === 'Übertragung Brand,Übertragung Störung,Übertragung Abschaltung' && M.every(g => g.ue === 'g7' && g.anz === 1 && g.meldungen.length === 1) && M[1].gruppe === 'ÜE TUE Siemens: Störung', 'drei Meldungen → drei Steuerungen', M);
  t(JSON.stringify(S.ueMeldungen(ue, ['Störung'])[0].id) === JSON.stringify(M[1].id) && new Set(M.map(g => g.id)).size === 3, 'Ids stabil und verschieden');
  const Z = S.ueZusammenfuehren([M[1], M[2]]);
  t(Z.id === M[1].id && JSON.stringify(Z.meldungen) === '["Störung","Abschaltung/Revision"]' && Z.gruppe === 'ÜE TUE Siemens: Störung + Abschaltung/Revision' && Z.ue === 'g7', 'zwei zusammenführen → eine Gruppe mit zwei Meldungen', Z);
  t(S.ueErkennen({ subtyp: 'Hauptmelder', text: 'Hauptmelder Feuer zu Siemens' }) && S.ueErkennen({ text: 'Störung zu Siemens' }) && S.ueErkennen({ text: 'TUE Feuer' }) && !S.ueErkennen({ text: 'Blitzleuchte' }) && !S.ueErkennen({ text: 'Störungsleuchte Flur' }), 'ueErkennen');
  const V = S.vorschlag([{ adresse: '1', rolle: 'steuerung', ort: 'Hauptmelder Feuer zu Siemens', subtyp: 'Hauptmelder' }, { adresse: '2', rolle: 'steuerung', ort: 'Lüftung Halle' }]);
  t(V.find(g => g.gruppe.startsWith('Hauptmelder'))?.art === 'Übertragung Brand' && V.find(g => g.gruppe.startsWith('Lüftung'))?.art === 'Lüftung', 'Import-Vorschlag erkennt die Übertragung', V); }
// 3.4 B4: Abgleich der Meldungen eines Geräts mit den Steuergruppen (neue anlegen, entfernte aus der Gruppe bzw. Gruppe löschen)
{ const g = { id: 'g7', bez: 'TUE', meldungen: ['Brand/Feuer', 'Störung'] }, St = [...S.ueMeldungen(g, ['Brand/Feuer']), S.ueZusammenfuehren(S.ueMeldungen(g, ['Störung', 'Sabotage'])), { id: 'x', gruppe: 'Lüftung' }];
  const r = S.ueAbgleich(g, { meldungen: ['Brand/Feuer', 'Störung', 'Sabotage'] }, St);
  t(r.neu.length === 0 && r.weg.length === 0 && r.aendern.length === 1 && JSON.stringify(r.aendern[0].meldungen) === '["Störung"]' && r.aendern[0].gruppe === 'ÜE TUE: Störung', 'Meldung aus einer zusammengeführten Gruppe entfernt', r);
  const r2 = S.ueAbgleich({ ...g, meldungen: ['Störung', 'Sabotage', 'Revision'] }, { meldungen: ['Brand/Feuer', 'Störung', 'Sabotage'] }, St);
  t(r2.neu.length === 1 && r2.neu[0].meldungen[0] === 'Revision' && JSON.stringify(r2.weg) === JSON.stringify([St[0].id]), 'neue Meldung → neue Steuerung, entfernte einzelne → Gruppe weg', r2); }
// 3.4 B4: Vorschlag „ÜE-Meldung“ mit gewählter ÜE → Steuerung mit ue und Meldung
{ const T = [{ adresse: '1', rolle: 'steuerung', ort: 'Hauptmelder Feuer zu Siemens' }], k = S.schluessel(T)[0];
  const [e] = S.freigeben([{ id: 'v', gruppe: 'Hauptmelder Feuer zu Siemens', art: 'ÜE-Meldung', ue: 'g7', mitglieder: [k] }], T);
  const [o] = S.freigeben([{ id: 'w', gruppe: 'Lüftung', art: 'Lüftung', ue: 'g7', mitglieder: [k] }], T);
  t(e.ue === 'g7' && JSON.stringify(e.meldungen) === '["Hauptmelder Feuer zu Siemens"]' && !('ue' in o), 'freigeben: ÜE-Meldung mit Zuordnung zur ÜE', [e, o]); }
// 4.5: Steuerungen aus P.steuerungen ohne Ring (DataCenter) kommen in den Vorschlag, Steuerungen am Ring nur einmal (als Teilnehmer)
{ const P = { teilnehmer: [{ zentrale: '1', ring: '2', pos: 13, adresse: '13', rolle: 'steuerung', ort: 'Ansteuerung RWA Halle', subtyp: 'Brandfallsteuerung', nr: 1101 }],
    steuerungen: [{ nr: '1', text: 'Hauptmelder Feuer zu Leitstelle', subtyp: 'Hauptmelder' }, { nr: '2', text: 'Blitzleuchte Zufahrt', subtyp: 'Hauptsirene' }, { nr: '1101', text: 'Ansteuerung RWA Halle', subtyp: 'Brandfallsteuerung', ring: '2', pos: 13 }] };
  const T = S.steuerungenOhneRing(P);
  t(T.length === 2 && T[0].rolle === 'steuerung' && T[0].subtyp === 'Hauptmelder' && T[0].ort === 'Hauptmelder Feuer zu Leitstelle' && T[1].rolle === 'signalgeber' && T.every(x => x.ring === '' && x.adresse), 'steuerungenOhneRing', T);
  const v = S.importVorschlag(P, { mitGruppen: true });
  t(v.tn.length === 3 && v.gruppen.length === 3 && v.gruppen.filter(g => g.art === 'Übertragung Brand').length === 1, 'Vorschlag: drei Steuerungen, eine Übertragung', v.gruppen);
  const [e] = S.freigeben([v.gruppen.find(g => g.art === 'Übertragung Brand')], v.tn); t(e && /Hauptmelder/.test(e.orte), 'Freigabe der Steuerung ohne Ring', e); }

// ---------- Import & Zentrale (Task 8): Netzgerät der Zentrale als Netzteil, Akkus aus dem Katalog bzw. Import
{ const NG = [{ typ: 'B9-PSU', znr: '2', sn: '4711', steckplatz: '0', hersteller: 'Hekatron' }];
  let g = S.geraeteVorschlag([], [], { netzgeraete: NG, akkuStd: { anz: 2, ah: 18 } });
  t(g.length === 1 && g[0].ziel === 'netz' && g[0].kat === 'netzteil' && g[0].typ === 'B9-PSU' && g[0].znr === '2' && g[0].bg === '4711' && g[0].akkuanz === '2' && g[0].ah === '18' && /Zentrale 2/.test(g[0].bez), 'Netzgerät ohne Import-Akku → Netzteil mit Akkus aus dem Katalog', g);
  g = S.geraeteVorschlag([], [{ typ: '2 x 44Ah', anz: '2', ah: '44' }], { netzgeraete: NG, akkuStd: { anz: 2, ah: 18 } });
  t(g.length === 1 && g[0].akkutyp === '2 x 44Ah' && g[0].ah === '44', 'Akku aus dem Import hat Vorrang', g);
  g = S.geraeteVorschlag([], [], { netzgeraete: [{ typ: 'B8-PSU', znr: '1', steckplatz: '0' }] });
  t(g[0].bg === '1#0' && !('akkuanz' in g[0]), 'ohne Seriennummer: Verweis Zentrale#Steckplatz; ohne Katalogakku keine Akkuangabe', g);
  t(S.geraeteVorschlag([], [{ typ: 'NP12-12' }]).length === 1 && S.geraeteVorschlag([], [{ typ: 'NP12-12' }])[0].bez === 'Akkus der Zentrale', 'ohne Netzgerät wie bisher'); }

// ---------- 29.12.2026: Angaben aus dem Import (Nummer, Zentrale, Ausgang, Anschluss, Auslösung)
{ const st = (nr, ort, x = {}) => ({ zentrale: '1', ring: '2', adresse: String(nr), pos: nr, rolle: 'steuerung', typ: 'BX-REL4', nr, ort, ...x });
  const P = { teilnehmer: [st(101, 'BSK Halle'), st(102, 'BSK Halle'), st(103, 'BSK Halle'), st(200, 'Aufzug Nord', { typ: 'BX-O2I4' })],
    steuerungen: [{ nr: '1', text: 'TUE Störung', subtyp: 'Hauptmelder', ueberw: 'Ja', anschluss: { modul: 'B9-UE', pos: '4', anschluss: '2' } }] };
  const V = S.importVorschlag(P, { mitGruppen: true }), F = S.freigeben(V.gruppen, V.tn), g = n => F.find(x => x.gruppe === n);
  t(F.length === 3, 'drei Gruppen', F);
  t(g('BSK Halle').nr === '101–103' && g('BSK Halle').znr === '1' && g('BSK Halle').schalt === 'potentialfrei' && g('BSK Halle').anschluss === 'Ring 2' && g('BSK Halle').art === 'Brandschutzklappe', 'Nummern zusammengefasst, Relaismodul potentialfrei', g('BSK Halle'));
  t(g('Aufzug Nord').nr === '200' && !('schalt' in g('Aufzug Nord')) && g('Aufzug Nord').anschluss === 'Ring 2 · Adresse 200 · BX-O2I4', 'unbekannter Ausgang bleibt offen', g('Aufzug Nord'));
  t(g('TUE Störung').art === 'Übertragung Störung' && g('TUE Störung').ueberw === 'Ja' && g('TUE Störung').anschluss === 'B9-UE · Position 4 · Anschluss 2', 'Störungsübertragung mit Anschluss', g('TUE Störung'));
  t(JSON.stringify(P.teilnehmer[0]) === JSON.stringify(st(101, 'BSK Halle')), 'Teilnehmer des Imports unverändert');
  // Wiederholter Import: nichts Neues, wenn alles übernommen ist; eine alte Gruppe ohne Angaben erscheint noch einmal als Ergänzung
  t(S.importVorschlag(P, { mitGruppen: true, steuer: F }) === null, 'wiederholter Import: kein Vorschlag', S.importVorschlag(P, { mitGruppen: true, steuer: F })?.gruppen);
  const alt = F.map(({ id, gruppe, art, anz, orte, tnk }) => ({ id: id + 'x', gruppe, art, anz, orte, tnk })), W = S.importVorschlag(P, { mitGruppen: true, steuer: alt });
  t(W.gruppen.length === 3, 'Gruppen ohne Angaben: Ergänzung angeboten', W?.gruppen);
  const G = S.gegenueberstellung(W.gruppen, alt, W.tn), neu = alt.map(a => { const z = G.zuordnung.find(q => q.ziel === a.id); return S.zuordnenAnwenden(a, W.gruppen.find(v => v.id === z.vid), W.tn, { anzOrte: true }); });
  t(G.zuordnung.every(z => z.wahl === 'zu') && neu.find(x => x.gruppe === 'BSK Halle').nr === '101–103' && neu.every((x, i) => x.anz === alt[i].anz), 'Ergänzung füllt leere Felder', neu);
  t(S.importVorschlag(P, { mitGruppen: true, steuer: neu }) === null, 'danach kein weiterer Vorschlag');
  const eine = S.zusammenlegen(V.gruppen, V.gruppen.map(g => g.id)); t(S.importVorschlag(P, { mitGruppen: true, steuer: S.freigeben(eine, V.tn) }) === null, 'von Hand zusammengelegt: der nächste Import schlägt die Teile nicht wieder vor'); }
// Von Hand Eingetragenes bleibt; Platzhalternamen gelten als leer
{ const tn = [{ zentrale: '1', ring: '2', adresse: '5', rolle: 'steuerung', typ: 'BX-REL4', ort: 'BSK Halle', sg: { nr: '7', kontakt: 'Schließer' } }], v = S.vorschlag(tn)[0];
  const h = S.zuordnenAnwenden({ id: 'a', gruppe: 'Klappen', art: 'Lüftung', schalt: '24 V schaltend', kontakt: '' }, v, tn);
  t(h.gruppe === 'Klappen' && h.art === 'Lüftung' && h.schalt === '24 V schaltend' && h.kontakt === 'Schließer' && h.nr === '7', 'Import überschreibt nichts', h);
  const p = S.zuordnenAnwenden({ id: 'b', gruppe: 'Steuerung 7', art: 'Sonstiges' }, v, tn);
  t(p.gruppe === 'BSK Halle' && p.art === 'Brandschutzklappe', 'Platzhaltername und -art werden ersetzt', p);
  const ez = S.ergaenzungAus({ id: 'b', gruppe: 'Steuerung 7', art: 'Sonstiges' }, p); t(JSON.stringify(S.ergaenzungAnwenden({ id: 'b', gruppe: 'Steuerung 7', art: 'Sonstiges' }, ez)) === JSON.stringify(p), 'Ergänzung speichern und anwenden ergibt dasselbe', [ez, p]); }
// Zuordnung über Nummer bzw. Übertragung
{ const tn = [{ zentrale: '1', rolle: 'steuerung', adresse: 'S1', ort: 'Ausgang ÜE Störung', sg: { nr: '1' } }, { zentrale: '1', rolle: 'steuerung', adresse: 'S9', ort: 'Irgendwas', sg: { nr: '9' } }], V = S.vorschlag(tn);
  const G = S.gegenueberstellung(V, [{ id: 'u', gruppe: 'ÜE TUE: Störung', art: 'ÜE-Meldung', meldungen: ['Störung'] }, { id: 'n', gruppe: 'Tor Süd', art: 'Tor/Schranke', nr: '9' }], tn);
  t(G.zuordnung[0].ziel === 'u' && G.zuordnung[0].grund === 'gleiche Übertragung' && G.zuordnung[1].ziel === 'n' && G.zuordnung[1].grund === 'gleiche Nummer: 9', 'Zuordnung über Übertragung und Nummer', G);
  t(S.gegenueberstellung(V, [{ id: 'n', gruppe: 'Tor Süd', art: 'Tor/Schranke', nr: '9', znr: '2' }], tn).zuordnung[1].wahl === 'neu', 'gleiche Nummer an anderer Zentrale: keine Zuordnung'); }
// Steuergruppen auf einem Koppler (Esser): je Steuergruppe ein Vorschlag; eine einzige behält den Schlüssel des Kopplers
{ const k = (pos, x) => ({ zentrale: '1', ring: '1', pos, adresse: String(pos), rolle: 'signalgeber', typ: '4Gr/2Rel', ort: 'Koppler', ...x });
  const P = { teilnehmer: [k(8), k(9)], steuerungen: [{ zentrale: '1', nr: '11', text: 'Tor Nord', ring: '1', pos: 8, fest: true, mg: [3, 4] }, { zentrale: '1', nr: '12', text: 'Tor Nord', ring: '1', pos: 8, fest: true }, { zentrale: '1', nr: '13', text: 'Lüftung aus', ring: '1', pos: 9, fest: true, ruhe: 'Ruhestrom' }] };
  const V = S.importVorschlag(P, { mitGruppen: true }), F = S.freigeben(V.gruppen, V.tn);
  t(F.length === 3 && F.filter(x => x.gruppe === 'Tor Nord').map(x => x.nr).sort().join() === '11,12', 'zwei Steuergruppen an einem Koppler nicht zusammengelegt', F);
  t(F.find(x => x.nr === '13').tnk === '1|1|9' && F.find(x => x.nr === '13').ruhe === 'Ruhestrom', 'einzelne Steuergruppe behält den Schlüssel', F);
  t(JSON.stringify(S.matrixAusImport(V.tn.filter(x => x.sg?.nr === '11')).mg) === '[3,4]' && S.matrixAusImport(V.tn.filter(x => x.sg?.nr === '12')) === null && S.matrixAusImport([{ sg: { ausl: 'stoerung' } }]).art === 'stoerung', 'Auslöser aus dem Import'); }

// 29.12.2026: Fälle, die an echten Exporten auffielen (Werte erfunden)
{ const st = (nr, ort, x = {}) => ({ zentrale: '1', ring: '1', adresse: String(nr), rolle: 'steuerung', ort, sg: { nr: String(nr) }, ...x }), namen = T => S.importVorschlag({ teilnehmer: T }, { mitGruppen: true }).gruppen.map(g => g.gruppe);
  t(namen([st(12, 'Steuerung 12'), st(3, 'Steuerung 3'), st(7, 'Steuerung 7')]).join() === 'Steuerung 3,Steuerung 7,Steuerung 12', 'Ausgänge ohne Text bleiben einzeln, geordnet nach Nummer', namen([st(12, 'Steuerung 12'), st(3, 'Steuerung 3'), st(7, 'Steuerung 7')]));
  t(namen([st(1, 'Aufzug Anbau TH9'), st(2, 'kein Zusatztext')]).join() === 'Aufzug Anbau TH9,Steuerung 2', 'ein Ausgang: Name nicht abgeschnitten; „kein Zusatztext“ ist kein Name');
  t(namen([st(1, 'Reserve REL1'), st(2, 'Reserve REL2')]).join() === 'Reserve', 'Reserven in einer Gruppe');
  t(S.importVorschlag({ teilnehmer: [{ zentrale: '1', adresse: 'D4', rolle: 'signalgeber', mg: 101, nr: 1, ort: 'steu. 101 SIR. OG R1' }] }, { mitGruppen: true }).tn[0].sg?.nr === '101', 'Nummer aus „steu. 101“ auch am Signalgeber'); }
console.log(`steuergruppen_test: ${ok} Prüfungen bestanden`); if (nok) { console.log(nok + ' FEHLER'); process.exit(1); }
