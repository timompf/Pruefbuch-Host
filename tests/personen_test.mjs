// Personen/Techniker (Spec B): Namensschlüssel, Zählung, Vorschläge, Zusammenführen, eigene Namen. Aufruf: node tests/personen_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const P = await import(pathToFileURL(BASIS + '/web/js/personen.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const S = P.schluessel;
t(S('MÜLLER HANS') === S('Hans Müller') && S('Hans Müller') === S('hans müller '), 'Schlüssel gleich für drei Schreibweisen', [S('MÜLLER HANS'), S('Hans Müller'), S('hans müller ')]);
t(S('Hans  Müller') === S('Hans Müller') && S('Hans Mueller') === S('Hans Müller'), 'Schlüssel: Leerzeichen und ue/ü');
t(S('Hans Meier') !== S('Hans Müller') && S('') === '' && S(null) === '', 'Schlüssel: Unterschiede, leer');
t(JSON.stringify(P.FELDER) === JSON.stringify({ anlage: ['techniker'], termin: ['techniker'], auftrag: ['techniker'], pruefung: ['techniker[]'], buchung: ['techniker'], einsatz: ['techniker'] }), 'FELDER');
const daten = {
  anlage: [{ id: 'a1', techniker: 'MÜLLER HANS' }, { id: 'a2', techniker: 'Hans Müller' }, { id: 'a3' }],
  termin: [{ id: 't1', techniker: 'hans müller ' }],
  auftrag: [{ id: 'u1', techniker: 'Eva Alt' }],
  pruefung: [{ id: 'p1', techniker: ['MÜLLER HANS', 'Hans Müller'] }, { id: 'p2', techniker: ['Eva Alt'] }, { id: 'p3', techniker: [] }, { id: 'p4' }],
  buchung: [{ id: 'b1', techniker: 'Eva Alt' }], einsatz: [{ id: 'e1', techniker: 'Hans Müller' }],
};
const m = P.namenAusDaten(daten);
t(m.get('Hans Müller').anlage === 1 && m.get('Hans Müller').pruefung === 1 && m.get('Hans Müller').einsatz === 1 && m.get('Hans Müller').termin === 0, 'namenAusDaten zählt je Art', m.get('Hans Müller'));
t(m.get('MÜLLER HANS').pruefung === 1 && m.get('MÜLLER HANS').anlage === 1 && m.get('hans müller').termin === 1 && m.get('Eva Alt').pruefung === 1 && !m.has(''), 'namenAusDaten: Array, getrimmt, ohne leere', [...m.keys()]);
const l0 = P.personenListe([], [], m), vs = l0.filter(e => e.vorschlag);
t(l0.length === 4 && vs.length === 3 && new Set(vs.map(e => e.vorschlag)).size === 1, 'drei Schreibweisen = ein Vorschlag', l0);
t(l0.find(e => e.name === 'Eva Alt').vorschlag === undefined, 'Einzelner Name ohne Vorschlag');
t(l0.find(e => e.name === 'Hans Müller').zaehler.einsatz === 1, 'Zähler im Eintrag');
// Personen und Konten
const personen = [{ id: 'x1', name: 'Hans Müller', kuerzel: 'HM', konto: 'k1', aliase: [], aktiv: true }, { id: 'x2', name: 'Alt Weg', aliase: [], zusammengefuehrt: 'x1' }];
const konten = [{ id: 'k1', name: 'Hans Müller', rolle: 'Techniker' }, { id: 'k2', name: 'Eva Alt', rolle: 'Administrator' }, { id: 'k3', name: 'Nur Benutzer', rolle: 'Benutzer' }];
const l = P.personenListe(personen, konten, m);
t(!l.some(e => e.name === 'Alt Weg'), 'Zusammengeführte Personen fehlen', l);
t(l.filter(e => e.name === 'Hans Müller').length === 1 && l.find(e => e.name === 'Hans Müller').person.id === 'x1', 'Person verbraucht gleichen Namen', l);
t(l.find(e => e.name === 'Eva Alt').konto.id === 'k2' && !l.find(e => e.name === 'Eva Alt').person && l.find(e => e.name === 'Eva Alt').zaehler.auftrag === 1, 'Konto ohne Person als Eintrag mit Zähler', l);
t(!l.some(e => e.name === 'Nur Benutzer'), 'Rolle Benutzer ohne Eintrag');
t(l.filter(e => e.vorschlag).map(e => e.name).sort().join('|') === 'Hans Müller|MÜLLER HANS|hans müller', 'Varianten bekommen Vorschlag zur Person', l.map(e => [e.name, e.vorschlag]));
// Zusammenführen
const plan = P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS', 'hans müller'], daten);
const byId = Object.fromEntries(plan.map(e => [e.id, e]));
t(plan.length === 3 && ['a1', 't1', 'p1'].every(i => byId[i]) && !byId.a2 && !byId.e1, 'Plan ändert genau die betroffenen Datensätze', plan);
t(byId.a1.art === 'anlage' && byId.a1.felder.techniker === 'Hans Müller' && byId.t1.felder.techniker === 'Hans Müller', 'Plan: Text ersetzt');
t(JSON.stringify(byId.p1.felder.techniker) === '["Hans Müller"]', 'Plan: Array ohne Doppelte', byId.p1);
t(plan.filter(e => e.id === 'p1').length === 1, 'Plan: ein Eintrag je Datensatz');
t(P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS', 'Hans Müller'], { pruefung: [{ id: 'p', techniker: ['MÜLLER HANS', 'Hans Müller'] }] })[0].felder.techniker.join() === 'Hans Müller', 'Plan: [alt, ziel] wird [ziel]');
t(P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS'], { pruefung: [{ id: 'p', techniker: ['Anna', 'MÜLLER HANS'] }] })[0].felder.techniker.join() === 'Anna,Hans Müller', 'Plan: andere Namen bleiben');
t(P.zusammenfuehrenPlan('Hans Müller', [], daten).length === 0, 'Plan ohne alte Namen leer');
// Liste 15.12. (P1.5 B4): nur der ersetzte Name wird entdoppelt, unbeteiligte exakte Dubletten bleiben
const dub = P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS'], { pruefung: [{ id: 'p1', techniker: ['MÜLLER HANS', 'Eva', 'Eva'] }] });
t(JSON.stringify(dub[0]?.felder.techniker) === '["Hans Müller","Eva","Eva"]', 'Plan: unbeteiligte Dublette bleibt', dub);
const dub2 = P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS'], { pruefung: [{ id: 'p1', techniker: ['Eva', 'MÜLLER HANS', 'Eva', 'Hans Müller'] }] });
t(JSON.stringify(dub2[0]?.felder.techniker) === '["Eva","Hans Müller","Eva"]', 'Plan: Zielname einmal an erster Stelle, Dublette Eva bleibt', dub2);
// Nur betroffene Datensätze: unberührte Werte bleiben unverändert (kein Trimmen, keine Normalisierung)
const rein = P.zusammenfuehrenPlan('Hans Müller', ['MÜLLER HANS'], {
  anlage: [{ id: 'n1', techniker: '  Eva Alt  ' }, { id: 'n2', techniker: '   ' }, { id: 'n3', techniker: 'MÜLLER HANS' }],
  pruefung: [{ id: 'n4', techniker: ['Eva Alt ', 'Eva Alt'] }, { id: 'n5', techniker: ['Anna', 'MÜLLER HANS'] }],
});
t(rein.length === 2 && rein.map(e => e.id).join() === 'n3,n5', 'Plan: nur Datensätze mit altem Namen', rein);
// Ende-zu-Ende: drei Schreibweisen, Plan anwenden, Aliase am Ziel
const e2e = { anlage: [{ id: 'a1', techniker: 'MÜLLER HANS' }, { id: 'a2', techniker: 'Hans Müller' }], termin: [{ id: 't1', techniker: 'hans müller ' }], pruefung: [{ id: 'p1', techniker: ['MÜLLER HANS', 'Eva'] }], buchung: [{ id: 'b1', techniker: 'hans müller' }] };
const alte = ['MÜLLER HANS', 'hans müller '], ziel = 'Hans Müller';
const pl = P.zusammenfuehrenPlan(ziel, alte, e2e);
for (const e of pl) Object.assign(e2e[e.art].find(d => d.id === e.id), e.felder);
const alleNamen = Object.values(e2e).flat().flatMap(d => [].concat(d.techniker || []));
t(!alleNamen.includes('MÜLLER HANS') && !alleNamen.includes('hans müller ') && !alleNamen.includes('hans müller'), 'E2E: keine alte Schreibweise mehr', alleNamen);
const set2 = P.meineNamen({ id: 'k1', name: 'Hans Müller' }, [{ id: 'x1', name: ziel, konto: 'k1', aliase: alte }]);
t(Object.values(e2e).flat().filter(d => [].concat(d.techniker || []).some(n => P.istMein(n, set2))).length === 5, 'E2E: istMein trifft weiterhin alle Datensätze');
// Persönlicher Reiter
const set = P.meineNamen({ id: 'k1', name: 'hans mueller' }, [{ id: 'x1', name: 'Hans Müller', konto: 'k1', aliase: ['MÜLLER HANS', 'H. Müller'] }, { id: 'x9', name: 'Anderer', konto: 'k9', aliase: ['Fremd'] }]);
t(set instanceof Set && set.has(S('H. Müller')) && !set.has(S('Fremd')) && !set.has(S('Anderer')), 'meineNamen enthält Aliase, keine fremden', [...set]);
t(['MÜLLER HANS', 'Hans Müller', 'hans müller ', 'H. Müller'].every(n => P.istMein(n, set)), 'istMein findet alle Schreibweisen');
t(!P.istMein('Eva Alt', set) && !P.istMein('', set) && !P.istMein(undefined, set), 'istMein: fremd/leer');
// Datensätze des persönlichen Reiters nach dem Zusammenführen und davor
const mein = daten.pruefung.filter(x => (x.techniker || []).some(n => P.istMein(n, set))).map(x => x.id);
t(mein.join() === 'p1', 'Reiter findet Prüfung mit alten Schreibweisen', mein);
// Übernahme „als Text“ aus dem Kundenlisten-Import (B3)
const kn = [{ id: 'k1', name: 'Hans Müller' }], pe = [{ id: 'x1', name: 'Eva Schmidt', aliase: ['SCHMIDT EVA'] }, { id: 'x2', name: 'Alt Mann', aktiv: false }];
t(P.fehlendePersonen(['Karl Meier'], pe, kn).join() === 'Karl Meier', 'fehlendePersonen: unbekannter Name');
t(P.fehlendePersonen(['MÜLLER HANS', 'SCHMIDT EVA', 'eva schmidt', ''], pe, kn).length === 0, 'fehlendePersonen: Konto, Alias, Person bekannt; leer ignoriert');
t(P.fehlendePersonen(['Karl Meier', 'MEIER KARL', 'Karl Meier'], pe, kn).join() === 'Karl Meier', 'fehlendePersonen: gleiche Schlüssel nur einmal');
t(P.fehlendePersonen(['Alt Mann', 'MANN ALT'], pe, kn).length === 0, 'fehlendePersonen: inaktive Person (ehemaliger Mitarbeiter) gilt als bekannt – keine doppelte aktive Person');
t(P.fehlendePersonen(['Xy'], [{ id: 'z', name: 'Xy', zusammengefuehrt: 'x1' }], []).join() === 'Xy', 'fehlendePersonen: zusammengeführte zählt nicht');
// Abschluss B (Review): Kontoname zählt an der Person mit, auch wenn der Personenname anders lautet
const mk = P.namenAusDaten({ anlage: [{ id: 'q1', techniker: 'Johann Müller' }, { id: 'q2', techniker: 'Hans Müller' }], termin: [{ id: 'q3', techniker: 'HM' }] });
const lk = P.personenListe([{ id: 'y1', name: 'Hans Müller', konto: 'k7', aliase: ['HM'] }], [{ id: 'k7', name: 'Johann Müller', rolle: 'Techniker' }], mk);
const ek = lk.find(e => e.person && e.person.id === 'y1');
t(ek && ek.zaehler.anlage === 2 && ek.zaehler.termin === 1, 'personenListe zählt den Kontonamen an der Person mit', lk);
t(!lk.some(e => e.name === 'Johann Müller' && !e.person), 'Kontoname steht nicht als eigener „Name in Daten“', lk);
const lk2 = P.personenListe([{ id: 'y1', name: 'Hans Müller', konto: 'k7', aliase: ['Hans Müller'] }], [{ id: 'k7', name: 'Hans Müller', rolle: 'Techniker' }], mk);
t(lk2[0].zaehler.anlage === 1, 'personenListe zählt gleiche Namen (Person/Alias/Konto) nur einmal', lk2);
// Abschluss B (Review): abgeschlossene Protokolle sind unveränderlich – beim Zusammenführen überspringen
t(P.beschreibbar('pruefung', { status: 'laufend' }) && P.beschreibbar('pruefung', {}) && !P.beschreibbar('pruefung', { status: 'abgeschlossen' }) && !P.beschreibbar('pruefung', { status: 'abgebrochen' }), 'beschreibbar: Prüfung');
t(!P.beschreibbar('pruefung', { status: 'laufend', storno: { grund: 'x' } }) && !P.beschreibbar('einsatz', { status: 'abgeschlossen', storno: {} }), 'beschreibbar: storniert');
t(P.beschreibbar('einsatz', { status: 'offen' }) && !P.beschreibbar('einsatz', { status: 'abgeschlossen' }) && P.beschreibbar('einsatz', { status: 'abgebrochen' }), 'beschreibbar: Einsatz (wie Server: nur abgeschlossen gesperrt)');
t(P.beschreibbar('anlage', { status: 'abgeschlossen' }) && P.beschreibbar('auftrag', { status: 'abgeschlossen' }) && P.beschreibbar('termin', {}), 'beschreibbar: andere Arten immer');
const vd = { anlage: [{ id: 'v1', techniker: 'MÜLLER HANS' }], pruefung: [{ id: 'v2', status: 'abgeschlossen', techniker: ['MÜLLER HANS'] }, { id: 'v3', status: 'laufend', techniker: ['MÜLLER HANS'] }, { id: 'v4', status: 'abgeschlossen', techniker: ['Eva'] }],
  einsatz: [{ id: 'v5', status: 'abgeschlossen', techniker: 'MÜLLER HANS' }, { id: 'v6', status: 'offen', techniker: 'MÜLLER HANS' }] };
const vv = P.zusammenfuehrenVorschau('Hans Müller', ['MÜLLER HANS'], vd);
t(vv.plan.map(e => e.id).join() === 'v1,v3,v6' && vv.gesperrt === 2, 'zusammenfuehrenVorschau: abgeschlossene Protokolle getrennt gezählt, nicht im Plan', vv);
// P1.7 (Entwurf 15.12.2026, P1.4): gleicher Namensschlüssel zweier Konten – dieselbe Regel wie meine_namen in server.py
{
  const tom = { id: 'tom', name: 'Jan Müller' }, bob = { id: 'bob', name: 'Mueller Jan' }, konten = [tom, bob, { id: 'ada', name: 'Ada Admin' }];
  const k = S('Jan Müller');
  t(!P.meineNamen(tom, [], konten).has(k) && !P.meineNamen(bob, [], konten).has(k), 'P1.7: zwei Konten mit gleichem Schlüssel – Kontoname zählt für keines');
  t(P.meineNamen(tom, [], null).has(k), 'P1.7: ohne Kontenliste (kein Cache) zählt der Kontoname');
  t(P.meineNamen(tom, []).has(k), 'P1.7: Kontenliste weggelassen = null');
  t(P.meineNamen(tom, [], [tom, { id: 'bob', name: 'Mueller Jan', aktiv: false }]).has(k), 'P1.7: gesperrtes zweites Konto zählt nicht');
  t(P.meineNamen(tom, [], [tom]).has(k), 'P1.7: Kontenliste nur mit dem eigenen Konto');
  const pe = [{ id: 'p1', name: 'Jan Müller', konto: 'tom', aliase: [] }];
  t(P.meineNamen(tom, pe, konten).has(k), 'P1.7: Person „Jan Müller“ mit konto=tom → tom erkennt den Namen');
  t(!P.meineNamen(bob, pe, konten).has(k), 'P1.7: … bob nicht');
  t(!P.meineNamen(bob, pe, [bob]).has(k), 'P1.7: Person eines anderen Kontos macht den Namen mehrdeutig, auch ohne zweites aktives Konto');
  t(!P.meineNamen(bob, [{ id: 'p2', name: 'Jemand', konto: 'tom', aliase: ['MÜLLER JAN'] }], [bob]).has(k), 'P1.7: Alias einer Person eines anderen Kontos genauso');
  t(P.meineNamen(bob, [{ id: 'p3', name: 'Jan Müller', konto: 'tom', zusammengefuehrt: 'p1' }], [bob]).has(k), 'P1.7: zusammengeführte Person zählt nicht');
  t(P.meineNamen(bob, [{ id: 'p4', name: 'Jan Müller', konto: null }], [bob]).has(k), 'P1.7: Person ohne Konto zählt nicht');
  t(P.namenMehrdeutig(tom, [], konten) === true && P.namenMehrdeutig(bob, [], konten) === true, 'P1.7: namenMehrdeutig für beide ohne Person');
  t(P.namenMehrdeutig(tom, pe, konten) === false && P.namenMehrdeutig(bob, pe, konten) === true, 'P1.7: namenMehrdeutig – tom hat eine Person, bob nicht');
  t(P.namenMehrdeutig(tom, [], [tom]) === false && P.namenMehrdeutig(tom, [], null) === false, 'P1.7: namenMehrdeutig ohne Konflikt bzw. ohne Kontenliste false');
}
console.log(`Personen: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
