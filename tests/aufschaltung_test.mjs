// Vorgang „Aufschaltung“ (29.12.2026): Regeln, Checklisten, Kette, Startrechte. Aufruf: node tests/aufschaltung_test.mjs
import { readFileSync } from 'node:fs';
import * as AS from '../web/js/aufschaltung.js';
import * as CL from '../web/js/checklisten.js';
import * as K from '../web/js/kette.js';
import * as PH from '../web/js/phasen.js';
import * as RR from '../web/js/rollenrechte.js';
let ok = 0, fehl = 0; const t = (b, n, z) => { if (b) { ok++; console.log('  ok  ' + n); } else { fehl++; console.log('  FEHLER ' + n, z === undefined ? '' : JSON.stringify(z)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b), lies = p => JSON.parse(readFileSync(new URL('../web/' + p, import.meta.url)));
// Vorbelegung
const E = [{ art: 'aufschaltung', anlage: 'a', asZiel: 'feuerwehr', asKonz: 'Alt AG', datum: '2025-01-01' }, { art: 'aufschaltung', anlage: 'a', asZiel: 'feuerwehr', asKonz: 'Neu AG', asLeitstelle: 'Musterstadt', datum: '2026-01-01' },
  { art: 'aufschaltung', anlage: 'a', asZiel: 'nsl', asNsl: 'NSL Muster', asNummer: '77', datum: '2024-01-01' }, { art: 'aufschaltung', anlage: 'b', asZiel: 'nsl', asNsl: 'Fremd', datum: '2026-05-01' }];
t(gleich(AS.vorgabe(E, { id: 'a', typ: 'BMA' }), { asZiel: 'feuerwehr', asKonz: 'Neu AG', asLeitstelle: 'Musterstadt', asNsl: 'NSL Muster', asNummer: '77' }), 'Vorbelegung aus der letzten Aufschaltung dieser Anlage, je Ziel', AS.vorgabe(E, { id: 'a', typ: 'BMA' }));
t(gleich(AS.vorgabe([], { id: 'x', typ: 'BMA' }), {}) && AS.vorgabe([], { id: 'x', typ: 'EMA' }).asZiel === 'nsl', 'ohne Vorbild: BMA offen, EMA zur NSL');
// Haken der Inbetriebnahme
t(gleich(AS.hakenAus({ ck_a: { an: true, text: 'fest', kat: 'P' }, ck_b: { an: false, text: 'x' }, ck_w6: { an: true, wert: 'HM 1' }, ck_f1: { an: false, frei: true, text: 'eigen', gruppe: 'G' }, ck_c: null, tab: 'peine', bem: 'n' }),
  { ck_a: { an: true }, ck_w6: { an: true, wert: 'HM 1' }, ck_f1: { an: false, frei: true, text: 'eigen', gruppe: 'G' }, tab: 'peine' }) && gleich(AS.hakenAus(null), {}), 'Haken, Werte, eigene Punkte und TAB übernommen, feste Texte nicht');
// Prüfpunkte der BMA-Inbetriebnahme aus der Checkliste (29.12.2026)
{ const AB = lies('katalog.json').ibn.BMA.abschnitte, kurz = L => L.filter(s => s.checkliste).map(s => s.id + ':' + s.p.map(x => x[0]).join('+')).join(), n = AB.filter(s => !s.checkliste).length;
  const l = AS.ibnAbschnitte({ ckab: true, status: 'laufend' }, AB), z = AS.ibnAbschnitte({ ckab: true, status: 'abgeschlossen' }, AB);
  t([...kurz(l).split(',')].sort().join() === 'uebergabe:g08,unterlagen:u02+u04' && l.length === n + 2, 'laufende BMA-Inbetriebnahme: Unterlagen, Montage und Errichterbescheinigung als Prüfpunkte', kurz(l));
  t(z.length === n && kurz(AS.ibnAbschnitte({ ckab: true, status: 'abgeschlossen', i_unterlagen: { u02: { e: 'OK' } } }, AB)).includes('u02'), 'vorher abgeschlossene bleibt unverändert, beantwortete Punkte stehen im Protokoll');
  t(AS.ibnAbschnitte({ ckab: false }, AB) === AB, 'ältere Inbetriebnahme: alle Abschnitte');
  t(gleich(AS.hakenAus({ i_unterlagen: { u02: { e: 'OK' }, u04: { e: 'Nicht OK' } }, i_uebergabe: { g08: { e: 'OK' } }, ck_g08: { an: true, wert: 'x' } }), { ck_g08: { an: true, wert: 'x' }, ck_u02: { an: true } }), '„OK“ in der Inbetriebnahme hakt den Punkt der Aufschaltung ab'); }
// Frühere Checkliste an Anlagen ohne Aufschaltungspunkte → Prüfpunkte (29.12.2026)
{ const AB = [{ id: 'doku', checkliste: true, p: [['d01', 'Betriebsbuch', 'p'], ['d02', 'Aufkleber', 'p'], ['d03', 'Text', 't']] }, { id: 'zentrale', p: [['z1', 'Z', 'p']] }];
  const f = AS.inPruefpunkte({ bem: 'alt', ck_d01: { an: true }, ck_d02: { an: true }, ck_d03: { an: true, wert: 'W' }, ck_z1: { an: true }, i_doku: { d02: { e: 'Nicht OK' } } }, AB, [{ punkte: [{ id: 'd01', an: true, text: 'Betriebsbuch' }, { id: 'f1', an: true, text: 'Eigener Punkt' }, { id: 'ab_sv', an: false, text: 'offen' }] }]);
  t(gleich(f, { ckab: false, i_doku: { d02: { e: 'Nicht OK' }, d01: { e: 'OK' }, d03: { wert: 'W' } }, bem: 'alt\nAus der bisherigen Checkliste erledigt: Eigener Punkt' }), 'Haken werden Prüfpunkte, vorhandene Ergebnisse bleiben, Übriges in die Bemerkung', f);
  t(gleich(AS.inPruefpunkte({}, AB, []), { ckab: false }), 'ohne Haken nur umgestellt'); }
// Abschluss
t(gleich(AS.fehlt({}, '2026-12-29'), ['Ziel der Aufschaltung: Feuerwehr oder NSL']) && AS.fehlt({ asZiel: 'feuerwehr', asNsl: 'NSL' }, '2026-12-29').join() === 'Konzessionär,Datum der Aufschaltung', 'es fehlen Ziel bzw. Konzessionär und Datum');
t(AS.fehlt({ asZiel: 'nsl', asNsl: 'N', asDatum: '2026-12-29' }, '2026-12-29').length === 0 && AS.fehlt({ asZiel: 'nsl', asNsl: 'N', asDatum: '2026-12-30' }, '2026-12-29').length === 1, 'vollständig; Datum in der Zukunft fehlt');
t(AS.offenText([{ punkte: [{ an: true, kat: 'P' }, { an: false, kat: 'P-TAB' }, { an: false, kat: 'E' }] }]) === 'Checkliste: 2 von 3 Punkten offen, davon 1 Pflicht nach Norm oder TAB. ' && AS.offenText([{ punkte: [{ an: true, kat: 'P' }] }]) === '', 'offene Punkte als Hinweis');
t(AS.letzte([{ art: 'aufschaltung', anlage: 'a', status: 'offen' }], 'a') === null, 'nur abgeschlossene Aufschaltungen zählen als Stand');
// Checklisten
const N = CL.vorgabeFuer('nsl', 'bma'), NE = CL.vorgabeFuer('nsl', 'ema'), ids = L => L.flatMap(g => g.punkte.map(p => p.id));
t(N.length === 5 && N.flatMap(g => g.punkte).every(p => p.kat !== 'P-TAB') && !ids(N).includes('nsl_sabotage') && ids(NE).includes('nsl_sabotage'), 'NSL: eigene kurze Liste ohne TAB, EMA mit Sabotage und Scharfmeldung', ids(N));
t(new Set(ids(NE)).size === ids(NE).length && ids(NE).every(x => /^[A-Za-z0-9_]{1,37}$/.test(x)), 'Kennungen eindeutig und speicherbar');
// Übertragene Meldungen (31.12.2026): je Vorgang selbst festgelegt
{ const O = { offen: true, meldungen: true }, st = v => CL.checklisteStand(v, NE, O), M = v => (st(v).find(g => g.gruppe === CL.MELDUNGEN)?.punkte || []).map(p => p.text + (p.an ? '+' : ''));
  t(M({}).join() === 'Alarm,Störung,Sabotage,Überfall,Scharf/Unscharf' && CL.checklisteStand({}, N, O).find(g => g.gruppe === CL.MELDUNGEN).punkte.length === 2, 'Vorgabe je Anlagenart', M({}));
  const v = { ck_nsl_ueberfall: CL.MELDUNG_WEG, ck_nsl_alarm: { an: true }, ...CL.neueMeldung('  Akkustörung ', 'x1') };
  t(M(v).join() === 'Alarm+,Störung,Sabotage,Scharf/Unscharf,Akkustörung', 'Meldung entfernt und ergänzt; ergänzte ist offen', M(v));
  t(CL.meldungenWahl(st(v)).includes('Überfall') && !CL.meldungenWahl(st(v)).includes('Akkustörung') && !CL.meldungenWahl(st(v)).includes('Alarm'), 'Auswahl nennt nur, was fehlt', CL.meldungenWahl(st(v)));
  const f = CL.festschreiben(v, NE, null, O), D = CL.fuerDokument(CL.checklisteStand(f, [], O));
  t(f.ck_nsl_ueberfall === null && f.ck_nsl_alarm.an && gleich(D, [{ gruppe: 'Übertragene Meldungen (bei der NSL angekommen)', punkte: ['Alarm'] }]), 'Protokoll nennt nur angekommene Meldungen', D);
  const w = CL.meldungenAus(CL.checklisteStand({ ...f, asZiel: 'nsl' }, [], O), NE, () => 'n1');
  t(M(w).join() === 'Alarm,Störung,Sabotage,Scharf/Unscharf,Akkustörung' && !AS.hatHaken(w) && AS.hatHaken({ ...w, ck_nsl_alarm: { an: true } }), 'nächste Aufschaltung: gleiche Meldungen, alle offen, zählen nicht als bearbeitet', w);
  t(gleich(CL.meldungenAus([{ gruppe: 'Test mit der NSL', punkte: [{ id: 'nsl_alarm', text: 'Alarm bei der NSL angekommen' }] }], NE), {}), 'Vorbild ohne eigene Meldungen: Vorgabe gilt');
  t(!CL.checklisteStand(v, CL.vorgabeFuer('uebergabe', 'ema'), { offen: true }).some(g => g.punkte.some(p => p.text === 'Akkustörung')), 'andere Liste (Ziel Feuerwehr): keine Meldungen');
  const eig = CL.checklisteStand(CL.neueMeldung('Wasser', 'x2'), [{ gruppe: 'Test', punkte: [{ id: 'e1', kat: 'E', text: 'Alarm da' }] }], O);
  t(eig.map(g => g.gruppe).join() === CL.MELDUNGEN + ',Test' && eig[0].punkte[0].text === 'Wasser', 'eigene Liste des Administrators ohne diese Gruppe: Meldungen trotzdem festlegbar', eig); }
const KAT = lies('katalog.json'), TAB = lies('tab.json');
t(Object.keys(KAT.ibn).filter(k => AS.mitAufschaltung(KAT.ibn[k])).join() === 'BMA', 'nur die BMA hat Punkte zur Aufschaltung an die Feuerwehr');
for (const p of TAB.profile.filter(p => (p.punkte?.ibn || []).length)) {
  const V = CL.mitTab(CL.vorgabeFuer('ibn', 'bma', {}, KAT.ibn.BMA), 'ibn', p), alle = V.flatMap(g => g.punkte).flatMap(x => [x.id, ...(x.alt || [])]);
  t(p.punkte.ibn.every(x => alle.includes(x[1])) && ids(CL.vorgabeFuer('ibn', 'bma', {}, KAT.ibn.BMA)).every(x => alle.includes(x)), `Feuerwehr: alle Punkte der Liste und der TAB ${p.name}`);
}
// Schritt
t(K.SCHRITTE_NEU.includes('aufschaltung') && K.EINSATZ_SCHRITTE.includes('aufschaltung') && K.SCHRITTNAMEN.aufschaltung === PH.PHASENARTEN.aufschaltung && K.vorschlag('neuanlage').some(s => s.art === 'aufschaltung' && !s.an), 'Schritt anlegbar, bei Neuanlage vorgeschlagen (nicht angehakt)');
const L = K.kette({ phasen: [{ id: '1', art: 'uebergabe', datum: '1' }, { id: '2', art: 'aufschaltung', datum: '2' }, { id: '3', art: 'abnahme', datum: '3' }] }).map(s => s.art);
t(L.indexOf('abnahme') < L.indexOf('aufschaltung') && L.indexOf('aufschaltung') < L.indexOf('uebergabe'), 'Reihenfolge: Abnahme, Aufschaltung, Übergabe', L);
t(PH.phasenArt({ art: 'aufschaltung' }, 'einsatz') === 'aufschaltung' && PH.teilen('aufschaltung').haupt[0] === 'checkliste', 'Checkliste ist der erste Abschnitt');
// Startrechte
const ST = (rolle, E2 = null, rechte = undefined) => RR.startStand({ rolle, ...(rechte ? { rechte } : {}) }, 'aufschaltung', E2);
t(ST('Monteur') === '' && ST('Techniker') === 'zugewiesen' && ST('Projektleiter') === 'selbst' && ST('Administrator') === 'selbst', 'Vorgabe der Rollen');
t(ST('Techniker', { Techniker: { taetig: ['abnahme'], selbst: ['abnahme'] } }) === 'selbst' && ST('Techniker', { Techniker: { taetig: ['abnahme'], selbst: [] } }) === 'zugewiesen' && ST('Techniker', { Techniker: { taetig: ['wartung'], selbst: [] } }) === '', 'ältere Rollenvorgabe: folgt der Sachverständigenabnahme');
t(ST('Techniker', { Techniker: { tv: 4, taetig: ['abnahme'], selbst: ['abnahme'] } }) === '' && ST('Techniker', null, { taetig: ['abnahme'], selbst: ['abnahme'], taetigV: 4 }) === '' && ST('Techniker', null, { taetig: ['abnahme'], selbst: ['abnahme'], taetigV: 3 }) === 'selbst', 'neue Listen gelten genau');
console.log(`\nAufschaltung: ${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
