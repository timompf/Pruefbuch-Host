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
t(art['Blitzleuchte'] && art['Brandschutzklappe'] && art['Sonstiges'], 'Arten', v.map(g => g.art));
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
console.log(`steuergruppen_test: ${ok} Prüfungen bestanden`); if (nok) { console.log(nok + ' FEHLER'); process.exit(1); }
