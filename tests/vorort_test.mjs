// Vor-Ort-Zeiten (Spec C): starten, pausieren, Zeilen, Summe, Stundenvorschlag. Aufruf: node tests/vorort_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const V = await import(pathToFileURL(BASIS + '/web/js/vorort.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const mit = (v, f) => ({ ...v, ...f });
// starten und pausieren an einem Tag: 07:30 bis 15:45 = 495 min
let v = { id: 'a1' };
const f1 = V.starten(v, { jetzt: '2026-12-14T07:30', techniker: 'Hans Müller', neueId: 'n1' });
t(JSON.stringify(f1) === JSON.stringify({ vo_n1: { datum: '2026-12-14', von: '07:30', bis: '', techniker: 'Hans Müller' }, pausiert: false }), 'starten legt offenen Eintrag an', f1);
v = mit(v, f1);
const f2 = V.pausieren(v, { jetzt: '2026-12-14T15:45', techniker: 'Hans Müller' });
t(f2.vo_n1?.bis === '15:45' && f2.vo_n1.von === '07:30' && f2.pausiert === true, 'pausieren schließt den Eintrag', f2);
v = mit(v, f2);
const z = V.zeilen(v, [], '2026-12-14');
t(z.length === 1 && z[0].dauerMin === 495 && z[0].offen === false && z[0].endeFehlt === false && z[0].stunden === null && z[0].id === 'n1', 'Zeile: Dauer 495 min', z);
t(V.summe(z).minuten === 495 && V.summe(z).stunden === 8.25, 'Summe 495 min = 8,25 h', V.summe(z));
// Teil F (19.12.2026): Vorschlag auf halbe Stunden gerundet, mindestens 0,5 (Antwort des Auftraggebers: „auf halbe Stunden runden“)
t(V.vorschlagStunden(495) === 8.5 && V.vorschlagStunden(1) === 0.5 && V.vorschlagStunden(0) === 0.5 && V.vorschlagStunden(40) === 0.5 && V.vorschlagStunden(50) === 1 && V.vorschlagStunden(60) === 1 && V.vorschlagStunden(74) === 1 && V.vorschlagStunden(75) === 1.5 && V.vorschlagStunden(450) === 7.5, 'vorschlagStunden: halbe Stunden', [V.vorschlagStunden(495), V.vorschlagStunden(1), V.vorschlagStunden(74), V.vorschlagStunden(75)]);
// Doppeltes Starten am selben Tag: kein zweiter Eintrag
let w = mit({ id: 'a2' }, V.starten({}, { jetzt: '2026-12-14T08:00', techniker: 'Eva Alt', neueId: 'e1' }));
const d = V.starten(w, { jetzt: '2026-12-14T09:00', techniker: 'Eva Alt', neueId: 'e2' });
t(JSON.stringify(d) === '{"pausiert":false}', 'doppeltes Starten legt nichts an', d);
t(V.eintraege(mit(w, d)).length === 1, 'weiterhin ein Eintrag');
// Review Focus 1: zwei Techniker am selben Auftrag
let x = { id: 'a3' };
x = mit(x, V.starten(x, { jetzt: '2026-12-14T07:00', techniker: 'A Eins', neueId: 'ea' }));
x = mit(x, V.starten(x, { jetzt: '2026-12-14T07:10', techniker: 'B Zwei', neueId: 'eb' }));
t(V.eintraege(x).length === 2, 'beide Techniker haben einen Eintrag', x);
const pa = V.pausieren(x, { jetzt: '2026-12-14T12:00', techniker: 'A Eins' });
t(pa.vo_ea?.bis === '12:00' && !('vo_eb' in pa), 'Pausieren von A lässt B offen', pa);
// Abgleich beider Geräte (je Feld): B pausiert auf seinem Gerät später, nach dem Abgleich stehen beide Einträge
const pb = V.pausieren(x, { jetzt: '2026-12-14T16:00', techniker: 'B Zwei' });
const abgeglichen = { ...x, ...pa, ...pb };
const za = V.zeilen(abgeglichen, [], '2026-12-14');
t(za.length === 2 && za.every(e => !e.offen) && za.find(e => e.techniker === 'A Eins').dauerMin === 300 && za.find(e => e.techniker === 'B Zwei').dauerMin === 530, 'nach Abgleich beide Einträge geschlossen', za);
t(V.summe(za).minuten === 830, 'Summe beider Techniker', V.summe(za));
// Namen getrimmt vergleichen
const pt = V.pausieren(x, { jetzt: '2026-12-14T12:00', techniker: ' A Eins ' });
t(pt.vo_ea?.bis === '12:00', 'Techniker getrimmt verglichen', pt);
// Review Focus 2: gestern nicht pausiert
let g = { id: 'a4' };
g = mit(g, V.starten(g, { jetzt: '2026-12-13T07:30', techniker: 'Hans Müller', neueId: 'alt' }));
const gz = V.zeilen(g, [], '2026-12-14');
t(gz[0].offen === true && gz[0].endeFehlt === true && gz[0].dauerMin === null, 'offener Eintrag vom Vortag: Ende fehlt', gz);
t(V.summe(gz).minuten === 0, 'Eintrag mit fehlendem Ende zählt nicht in die Summe', V.summe(gz));
const pg = V.pausieren(g, { jetzt: '2026-12-14T08:00', techniker: 'Hans Müller' });
t(JSON.stringify(pg) === '{"pausiert":true}', 'Pausieren heute schließt den Eintrag von gestern nicht', pg);
const sg = V.starten(g, { jetzt: '2026-12-14T08:00', techniker: 'Hans Müller', neueId: 'neu' });
t(sg.vo_neu?.datum === '2026-12-14' && sg.vo_neu.bis === '' && sg.pausiert === false && !('vo_alt' in sg), 'Fortsetzen legt neuen Eintrag für heute an', sg);
const g2 = mit(g, sg), gz2 = V.zeilen(g2, [], '2026-12-14');
t(gz2.length === 2 && gz2[0].id === 'alt' && gz2[0].endeFehlt && gz2[1].offen && !gz2[1].endeFehlt, 'alter bleibt „Ende fehlt“, neuer offen', gz2);
// Heute offen: offen, aber nicht endeFehlt, zählt nicht
const h = V.zeilen(w, [], '2026-12-14');
t(h[0].offen && !h[0].endeFehlt && h[0].dauerMin === null && V.summe(h).minuten === 0, 'heute offen', h);
// Stunden aus Buchungen (Datum + Techniker)
const bu = [{ typ: 'stunde', datum: '2026-12-14', techniker: 'Hans Müller ', std: 8 }, { typ: 'stunde', datum: '2026-12-14', techniker: 'Hans Müller', std: 0.5 }, { typ: 'stunde', datum: '2026-12-14', techniker: 'Eva Alt', std: 3 }, { typ: 'lieferung', datum: '2026-12-14', menge: 1 }, { typ: 'stunde', datum: '2026-12-13', techniker: 'Hans Müller', std: 2 }];
const sz = V.zeilen(mit(mit({ id: 'a5' }, f1), f2), bu, '2026-12-14');
t(sz[0].stunden === 8.5, 'stunden = Summe gleicher Tag und Techniker', sz);
// fehlenStunden
const fv = mit(mit({ id: 'a5' }, f1), f2);
t(V.fehlenStunden(fv, [], 'Hans Müller', '2026-12-14') === true, 'fehlenStunden: Zeit ohne Buchung');
t(V.fehlenStunden(fv, bu, 'Hans Müller', '2026-12-14') === false, 'fehlenStunden: Buchung vorhanden');
t(V.fehlenStunden(fv, [], 'Eva Alt', '2026-12-14') === false && V.fehlenStunden(fv, [], 'Hans Müller', '2026-12-13') === false, 'fehlenStunden: keine Zeit, kein Hinweis');
t(V.fehlenStunden(g, [], 'Hans Müller', '2026-12-13') === false, 'fehlenStunden: offener Eintrag ohne Ende zählt nicht');
// Sortierung, Fremdfelder, leere Vorgänge
const s = { vo_1: { datum: '2026-12-14', von: '13:00', bis: '14:00', techniker: 'A' }, vo_2: { datum: '2026-12-13', von: '15:00', bis: '16:00', techniker: 'A' }, vo_3: { datum: '2026-12-14', von: '08:00', bis: '09:00', techniker: 'A' }, name: 'x' };
t(V.eintraege(s).map(e => e.id).join() === '2,3,1', 'sortiert nach Datum und Von', V.eintraege(s));
t(V.eintraege(null).length === 0 && V.eintraege({}).length === 0 && V.summe([]).minuten === 0, 'leer');
// Schreibweisen (Paket B): gleich() über einen Schlüssel
const key = n => String(n || '').toLowerCase().trim().split(/\s+/).sort().join(' ');
const gl = (a, b) => key(a) === key(b);
let m = mit({ id: 'a6' }, V.starten({}, { jetzt: '2026-12-14T07:00', techniker: 'MÜLLER HANS', neueId: 'm1' }));
t(V.pausieren(m, { jetzt: '2026-12-14T10:00', techniker: 'Hans Müller' }).vo_m1 === undefined, 'ohne gleich: andere Schreibweise findet nichts');
const pm = V.pausieren(m, { jetzt: '2026-12-14T10:00', techniker: 'Hans Müller' }, gl);
t(pm.vo_m1?.bis === '10:00' && pm.vo_m1.techniker === 'MÜLLER HANS', 'pausieren mit gleich schließt den Eintrag', pm);
t(JSON.stringify(V.starten(m, { jetzt: '2026-12-14T11:00', techniker: 'Hans Müller', neueId: 'm2' }, gl)) === '{"pausiert":false}', 'starten mit gleich legt keinen zweiten an');
m = mit(m, pm);
const bm = [{ typ: 'stunde', datum: '2026-12-14', techniker: 'Hans Müller', std: 3 }];
t(V.zeilen(m, bm, '2026-12-14', gl)[0].stunden === 3 && V.zeilen(m, bm, '2026-12-14')[0].stunden === null, 'zeilen ordnet Buchung per gleich zu');
t(V.fehlenStunden(m, bm, 'Hans Müller', '2026-12-14', gl) === false && V.fehlenStunden(m, [], 'Hans Müller', '2026-12-14', gl) === true, 'fehlenStunden mit gleich');
// Ende vor Beginn
const fe = { vo_f: { datum: '2026-12-14', von: '15:00', bis: '14:00', techniker: 'A' }, vo_g: { datum: '2026-12-14', von: '08:00', bis: '09:00', techniker: 'A' } };
const fz = V.zeilen(fe, [], '2026-12-14');
t(fz.find(e => e.id === 'f').fehlerhaft === true && fz.find(e => e.id === 'f').dauerMin === null && fz.find(e => e.id === 'g').fehlerhaft === false && V.summe(fz).minuten === 60, 'Ende vor Beginn: fehlerhaft, nicht in Summe', fz);
// Ziel des Vorgangs (Task C2): Prüfung/Einsatz mit Auftrag → der Auftrag, sonst der Vorgang selbst
const zs = x => JSON.stringify(V.vorgangZiel(x));
t(zs({ quelle: 'pruefung', id: 'p1', auftrag: 'au1' }) === '{"art":"auftrag","id":"au1"}', 'Prüfung mit Auftrag → Auftrag', V.vorgangZiel({ quelle: 'pruefung', id: 'p1', auftrag: 'au1' }));
t(zs({ quelle: 'einsatz', id: 'e1', auftrag: 'au2' }) === '{"art":"auftrag","id":"au2"}', 'Einsatz mit Auftrag → Auftrag');
t(zs({ quelle: 'pruefung', id: 'p2', art: 'Wartung' }) === '{"art":"pruefung","id":"p2"}', 'eigenständige Prüfung → sie selbst');
t(zs({ quelle: 'einsatz', id: 'e2', auftrag: '' }) === '{"art":"einsatz","id":"e2"}', 'Einsatz ohne Auftrag → er selbst');
t(zs({ quelle: 'auftrag', id: 'au3' }) === '{"art":"auftrag","id":"au3"}', 'Auftrag → er selbst');
t(V.vorgangZiel(null) === null && V.vorgangZiel({ id: 'x' }) === null, 'ohne Quelle oder Vorgang: null');
// Fix-Runde 1: läuft der Vorgang für diesen Techniker? (eigener offener Eintrag von heute)
let lf = { id: 'l1' };
lf = mit(lf, V.starten(lf, { jetzt: '2026-12-14T07:00', techniker: 'A Eins', neueId: 'la' }));
lf = mit(lf, V.starten(lf, { jetzt: '2026-12-14T07:05', techniker: 'B Zwei', neueId: 'lb' }));
t(V.laeuftFuer(lf, 'A Eins', '2026-12-14') && V.laeuftFuer(lf, 'B Zwei', '2026-12-14'), 'beide laufen');
lf = mit(lf, V.pausieren(lf, { jetzt: '2026-12-14T12:00', techniker: 'A Eins' }));
t(lf.pausiert === true && !V.laeuftFuer(lf, 'A Eins', '2026-12-14') && V.laeuftFuer(lf, 'B Zwei', '2026-12-14'), 'A pausiert: B läuft weiter (trotz pausiert:true)', lf);
t(!V.laeuftFuer(lf, 'B Zwei', '2026-12-15'), 'offener Eintrag vom Vortag läuft nicht');
t(V.laeuftFuer(lf, 'zwei b', '2026-12-14', gl) && !V.laeuftFuer(lf, 'zwei b', '2026-12-14'), 'laeuftFuer mit gleich');
t(!V.laeuftFuer(null, 'A', '2026-12-14') && !V.laeuftFuer({}, 'A', '2026-12-14'), 'laeuftFuer leer');
// Abschluss-Review C: Starten beim Anlegen nur für eigene Vorgänge; Starten am Auftrag trägt heute in meine laufenden Prüfungsphasen ein
const ich = n => ['hans müller', 'h. müller'].includes(String(n || '').trim().toLowerCase());
t(V.istMeinVorgang({ techniker: 'Hans Müller' }, ich) && V.istMeinVorgang({ techniker: ['Eva Alt', 'h. Müller'] }, ich), 'istMeinVorgang: Name bzw. ein Name der Liste');
t(!V.istMeinVorgang({ techniker: 'Eva Alt' }, ich) && !V.istMeinVorgang({ techniker: ['Eva Alt'] }, ich) && !V.istMeinVorgang({}, ich) && !V.istMeinVorgang(null, ich) && !V.istMeinVorgang({ techniker: '' }, ich), 'istMeinVorgang: fremd, leer');
const PR = [
  { id: 'p1', auftrag: 'au', status: 'laufend', techniker: ['Hans Müller'], tage: ['2026-12-10'] },
  { id: 'p2', auftrag: 'au', status: 'laufend', techniker: ['Eva Alt'], tage: [] },
  { id: 'p3', auftrag: 'au', status: 'abgeschlossen', techniker: ['Hans Müller'], tage: ['2026-12-01'] },
  { id: 'p4', auftrag: 'anderer', status: 'laufend', techniker: ['Hans Müller'], tage: [] },
  { id: 'p5', auftrag: 'au', status: 'laufend', techniker: ['h. müller'], tage: ['2026-12-14'] },
  { id: 'p6', auftrag: 'au', status: 'laufend', techniker: ['Hans Müller'], tage: ['2026-12-20', '2026-12-01'] },
];
const TN = V.tageNachtragen(PR, 'au', '2026-12-14', ich);
t(JSON.stringify(TN) === JSON.stringify([{ id: 'p1', tage: ['2026-12-10', '2026-12-14'] }, { id: 'p6', tage: ['2026-12-01', '2026-12-14', '2026-12-20'] }]), 'tageNachtragen: nur meine laufenden Phasen des Auftrags, ohne doppelte, sortiert', TN);
t(V.tageNachtragen(null, 'au', '2026-12-14', ich).length === 0 && V.tageNachtragen(PR, '', '2026-12-14', ich).length === 0, 'tageNachtragen: leer');
// P1.9: Stunden je Tag und Techniker einmal; offene Einträge schließen; gelöschte Einträge (weg) überspringen
{
  const vv = { id: 'au', vo_a1: { datum: '2026-12-15', von: '08:00', bis: '10:00', techniker: 'Anna' }, vo_a2: { datum: '2026-12-15', von: '11:00', bis: '12:00', techniker: 'Anna' }, vo_b1: { datum: '2026-12-15', von: '08:00', bis: '09:00', techniker: 'Bert' } };
  const bu = [{ typ: 'stunde', datum: '2026-12-15', techniker: 'Anna', std: 4 }];
  const zz = V.zeilen(vv, bu, '2026-12-15');
  const za = zz.filter(e => e.techniker === 'Anna');
  t(za[0].stunden === 4 && za[1].stunden === null && za[1].stundenSiehe === true, 'Stunden je Tag und Techniker nur in der ersten Zeile', za);
  t(zz.find(e => e.id === 'b1').stunden === null && !zz.find(e => e.id === 'b1').stundenSiehe, 'anderer Techniker: keine Stunden, kein Verweis');
  t(V.summe(zz).stunden === 4 && V.zeilen(vv, bu, '2026-12-15').reduce((s, e) => s + (e.stunden || 0), 0) === 4, 'Summe der Stunden zählt 4 h einmal');
  const of = { id: 'o', vo_x: { datum: '2026-12-15', von: '08:00', bis: '', techniker: 'Anna' }, vo_y: { datum: '2026-12-15', von: '09:00', bis: '', techniker: 'Bert' }, vo_z: { datum: '2026-12-15', von: '07:00', bis: '07:30', techniker: 'Anna' } };
  const sf = V.offeneSchliessen(of, '16:30');
  t(JSON.stringify(Object.keys(sf).sort()) === '["vo_x","vo_y"]' && sf.vo_x.bis === '16:30' && sf.vo_x.von === '08:00' && sf.vo_y.bis === '16:30' && sf.vo_y.techniker === 'Bert', 'offeneSchliessen: zwei Techniker, geschlossene bleiben', sf);
  t(Object.keys(V.offeneSchliessen({ id: 'k' }, '16:30')).length === 0, 'offeneSchliessen ohne offene Einträge: leer');
  const wg = { id: 'w', vo_a: { datum: '2026-12-15', von: '08:00', bis: '09:00', techniker: 'Anna' }, vo_b: { datum: '2026-12-15', von: '10:00', bis: '', techniker: 'Anna', weg: true } };
  t(V.eintraege(wg).length === 1 && V.eintraege(wg)[0].id === 'a', 'weg: Eintrag fehlt in eintraege', V.eintraege(wg));
  t(Object.keys(V.offeneSchliessen(wg, '16:00')).length === 0 && V.laeuftFuer(wg, 'Anna', '2026-12-15') === false, 'weg: nicht offen, läuft nicht');
}
// Lastenheft 16.12.2026 (1.0b): Zeiten vor Ort tragen am Auftrag die Phase, in der gestartet wurde; Pausieren und Schließen behalten sie
{ const f = V.starten({}, { jetzt: '2026-12-16T08:00', techniker: 'Ada', neueId: 'z1', vorgang: 'p1' });
  t(f.vo_z1.vorgang === 'p1', 'Starten in einer Phase: Eintrag mit Phase', f);
  const w = { ...f }, g = V.pausieren(w, { jetzt: '2026-12-16T09:30', techniker: 'Ada' });
  t(g.vo_z1.vorgang === 'p1' && g.vo_z1.bis === '09:30', 'Pausieren behält die Phase', g);
  t(V.offeneSchliessen(w, '17:00').vo_z1.vorgang === 'p1' && V.eintraege(w)[0].vorgang === 'p1', 'Schließen und Liste behalten die Phase');
  const o = V.starten({}, { jetzt: '2026-12-16T08:00', techniker: 'Ada', neueId: 'z2' });
  t(!('vorgang' in o.vo_z2) && !('vorgang' in V.pausieren(o, { jetzt: '2026-12-16T09:00', techniker: 'Ada' }).vo_z2), 'ohne Phase: kein Feld vorgang', o); }
// Teil F (19.12.2026): aus Zeiten vor Ort Stunden erstellen – je Tag und Techniker eine Zeile, nur wo noch keine Stundenbuchung steht
{
  const au = { vo_a: { datum: '2026-12-14', von: '08:00', bis: '12:10', techniker: 'Ada', vorgang: 'p1' }, vo_b: { datum: '2026-12-14', von: '13:00', bis: '16:05', techniker: 'Ada', vorgang: 'e2' },
    vo_c: { datum: '2026-12-14', von: '08:00', bis: '10:00', techniker: 'Bob' }, vo_d: { datum: '2026-12-15', von: '07:30', bis: '15:00', techniker: 'Ada', vorgang: 'p1' },
    vo_e: { datum: '2026-12-16', von: '08:00', bis: '', techniker: 'Ada' }, vo_f: { datum: '2026-12-13', von: '10:00', bis: '09:00', techniker: 'Ada' }, vo_g: { datum: '2026-12-12', von: '08:00', bis: '09:00', techniker: 'Ada', weg: true } };
  const B = [{ typ: 'stunde', datum: '2026-12-15', techniker: 'Ada', std: 7.5 }, { typ: 'material', datum: '2026-12-14', techniker: 'Ada' }];
  const L = V.stundenVorschlaege(au, B);
  t(L.length === 2 && L[0].datum === '2026-12-14' && L[0].techniker === 'Ada' && L[0].minuten === 435 && L[0].std === 7.5 && L[1].techniker === 'Bob' && L[1].minuten === 120 && L[1].std === 2, 'je Tag und Techniker eine Zeile, auf halbe Stunden gerundet', L);
  t(L[0].vorgang === 'p1' && L[1].vorgang === '', 'Phase mit der meisten Zeit des Tages; ohne Phase leer', L.map(x => x.vorgang));
  t(!L.some(x => x.datum === '2026-12-15'), 'Tag mit Stundenbuchung fehlt');
  t(!L.some(x => x.datum === '2026-12-16' || x.datum === '2026-12-13' || x.datum === '2026-12-12'), 'laufende, fehlerhafte und gelöschte Einträge zählen nicht');
  t(V.stundenVorschlaege(au, B, (a, b) => String(a).toLowerCase()[0] === String(b).toLowerCase()[0]).length === 2 && V.stundenVorschlaege({}, []).length === 0 && V.stundenVorschlaege(null, null).length === 0, 'eigener Namensvergleich; leere Eingaben');
}
// Fehler 21.12.2026: Beenden (Abschluss, Abbruch, Auftrag fertig) schließt den eigenen Eintrag wie Pausieren, setzt aber „pausiert“ zurück
{ const v = { vo_a: { datum: '2026-12-14', von: '08:00', bis: '', techniker: 'Hans Müller' }, pausiert: false };
  const b = V.beenden(v, { jetzt: '2026-12-14T11:30', techniker: 'Hans Müller' });
  t(b.vo_a?.bis === '11:30' && b.pausiert === false, 'beenden schließt den Eintrag, nicht pausiert', b);
  t(JSON.stringify(V.beenden({ pausiert: true }, { jetzt: '2026-12-14T11:30', techniker: 'Hans Müller' })) === '{"pausiert":false}', 'beenden ohne offenen Eintrag: nur pausiert zurücksetzen'); }
{ // Vorgabe 30.12.2026: Zeiten vor Ort je Tag und Techniker zusammengefasst
  const q = { vo_1: { datum: '2026-12-14', von: '07:30', bis: '12:00', techniker: 'Tom', vorgang: 'p1' }, vo_2: { datum: '2026-12-14', von: '07:45', bis: '12:00', techniker: 'Bert', vorgang: 'p1' },
    vo_3: { datum: '2026-12-14', von: '12:30', bis: '16:10', techniker: ' Tom', vorgang: 'p2' }, vo_4: { datum: '2026-12-15', von: '08:00', bis: '', techniker: 'Bert' }, vo_5: { datum: '2026-12-16', von: '08:00', bis: '', techniker: 'Tom' }, vo_6: { datum: '2026-12-16', von: '07:00', bis: '06:00', techniker: 'Tom' } };
  const G = V.tage(V.zeilen(q, [{ typ: 'stunde', datum: '2026-12-14', techniker: 'Tom', std: 8 }], '2026-12-16'));
  t(G.length === 4 && G.map(g => g.datum.slice(8) + g.techniker).join() === '14Tom,14Bert,15Bert,16Tom', 'tage: eine Zeile je Tag und Techniker, nach der Zeit', G);
  t(G[0].eintraege.map(e => e.id).join() === '1,3' && G[0].minuten === 490 && G[0].stunden === 8 && G[0].vorgaenge.join() === 'p1,p2', 'tage: Zeiten summiert, Buchung einmal, Schritte ohne Dopplung', G[0]);
  t(G[1].stunden === null && G[1].fehler === null && !G[1].offen, 'tage: ohne Buchung null');
  t(G[2].fehler?.id === '4' && !G[2].offen && G[2].minuten === null, 'tage: vergessenes Ende ist der Fehler des Tages, keine Dauer', G[2]);
  t(G[3].offen && G[3].fehler?.id === '6' && G[3].minuten === null, 'tage: laufender und fehlerhafter Eintrag am selben Tag', G[3]);
}
console.log(`vorort_test: ${ok} bestanden, ${nok} Fehler`); process.exit(nok ? 1 : 0);
