// Tests der Kundenlisten-Planung (Node, ohne Browser): node tests/kundenplan_test.mjs
import { kundenPlanen, plzOrt, typenVon, typZuordnen, technikerFinden, technikerLesbar, vertragZuordnen, nkey, aehnlichJa, kundenlisteZeilen, LISTE_KOPF, intervallVon } from '../web/js/kundenplan.js';

let ok = 0, nok = 0;
const pruefe = (b, t) => { if (b) ok++; else { nok++; console.log('FEHLER:', t); } };
const H = ['Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Kunden-Nr.', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
const z = (name, nr, bez, o = {}) => [o.kz || '', name, o.ort ?? '30159 Hannover', o.str ?? 'Weg 1', nr, o.zone || '', o.wint ?? '', o.typ ?? 'Brandmeldeanlage', bez, o.sstr || '', o.sort || '', o.tech || '', o.vertrag || '', o.wzj ?? '', o.wz ?? '', o.anr || '', o.fab || '', o.ztyp || ''];
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' }, SAA: { name: 'SAA/ELA-Anlage', kurz: 'SAA' }, FSA: { name: 'Feststellanlage', kurz: 'FSA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SIBE' } };
const DB = (x = {}) => ({ kunden: [], objekte: [], anlagen: [], benutzer: [{ name: 'Jörg Müller', kuerzel: 'JM' }, { name: 'Anna Fischer', kuerzel: 'AF' }], vertraege: ['Basis', 'Premium', 'Premium Plus', 'Instandhaltung', 'Auftragswartung', 'Basis + Begehung', 'Premium + Begehung', 'Kein Wartungsvertrag'], hersteller: ['Esser', 'Hekatron'], typen: TYPEN, ...x });

// Hilfen
pruefe(plzOrt('30159 Hannover').join('|') === '30159|Hannover|', 'PLZ Ort');
pruefe(plzOrt('D-30159 Hannover')[2] === 'korr' && plzOrt('Hannover 30159')[0] === '30159', 'PLZ-Varianten');
pruefe(plzOrt('1067 Dresden').join('|') === '01067|Dresden|vier', 'vierstellige PLZ aus Excel');
pruefe(typenVon('BMA, EMA').length === 2 && typenVon('BMA/EMA').length === 2 && typenVon('RWA-Anlage').length === 1 && typenVon('Rauch- und Wärmeabzug').length === 1, 'Typen teilen');
pruefe(typZuordnen('RWA-Anlage', TYPEN).key === 'RWA' && typZuordnen('Einbruchmeldeanlage', TYPEN).key === 'EMA' && typZuordnen('ELA', TYPEN).key === 'SAA' && typZuordnen('Notbeleuchtung', TYPEN).key === 'SIBE', 'Typen erkennen');
// Namen seit 1.5.5: Rauch-Wärme-Abzug, Sprachalarmierungsanlage, Kürzel SiBe – alte Bezeichnungen in Importen passen weiter
const TYPEN2 = { ...TYPEN, RWA: { name: 'Rauch-Wärme-Abzug', kurz: 'RWA' }, SAA: { name: 'Sprachalarmierungsanlage', kurz: 'SAA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SiBe' } };
pruefe(typZuordnen('RWA-Anlage', TYPEN2).key === 'RWA' && typZuordnen('Rauch-Wärme-Abzug', TYPEN2).key === 'RWA' && typZuordnen('SAA/ELA-Anlage', TYPEN2).key === 'SAA' && typZuordnen('Sprachalarmierungsanlage', TYPEN2).key === 'SAA' && typZuordnen('SiBe', TYPEN2).key === 'SIBE' && typZuordnen('SIBE', TYPEN2).key === 'SIBE', 'neue Typnamen und alte Bezeichnungen werden zugeordnet');
pruefe(typZuordnen('Videoüberwachung', TYPEN).neu && typZuordnen('Sicherheitstechnik', TYPEN).vag, 'unbekannte/unkonkrete Typen');
const B = DB().benutzer;
pruefe(technikerFinden('MUELLER JOERG', B)?.name === 'Jörg Müller' && technikerFinden('Müller', B)?.name === 'Jörg Müller' && technikerFinden('AF', B)?.name === 'Anna Fischer' && !technikerFinden('Max Unbekannt', B), 'Techniker finden');
pruefe(technikerLesbar('SCHULZE PETER', 'auto') === 'Peter Schulze' && technikerLesbar('Peter Schulze', 'auto') === 'Peter Schulze', 'Techniker lesbar');
pruefe(vertragZuordnen('Premiumvertrag', DB().vertraege) === 'Premium' && vertragZuordnen('Basisvertrag mit Begehung', DB().vertraege) === 'Basis + Begehung' && vertragZuordnen('Premium Plus', DB().vertraege) === 'Premium Plus' && vertragZuordnen('ohne', DB().vertraege) === 'Kein Wartungsvertrag', 'Verträge');
pruefe(nkey('Muster u. Partner GmbH') === nkey('Muster & Partner') && aehnlichJa(nkey('Alpha G.m.b.H.'), nkey('Alpha GmbH')), 'ähnliche Namen');

// S1 Servex-Liste: Intervall Monate, Minuten, Techniker NACHNAME VORNAME, zweite Spalte Typ, mehrere Typen
let p = kundenPlanen([H,
  z('Alpha GmbH', '100', 'Haus A', { kz: 'ALPHA', wint: '12', wzj: '120,00', wz: '120,00', tech: 'MUELLER JOERG', vertrag: 'Premiumvertrag', anr: '10357', fab: 'Esser', ztyp: 'IQ8Control M', zone: '0003' }),
  z('Alpha GmbH', '100', 'Lager', { wint: '3', wzj: '240', wz: '60', typ: 'BMA, EMA', anr: 'A-2' }),
  z('Beta AG', '200', 'Werk', { wint: '6', wz: '90', tech: 'SCHULZE PETER', typ: 'Videoüberwachung', ort: '1067 Dresden' })], { einheit: 'min' }, DB());
let Z = p.zeilen;
pruefe(Z[0].status === 'neu' && Z[0].soll.join() === 'false,false,false,true' && Z[0].zeit === 2, `Intervall 12 Monate = jährlich, 120 min = 2 h (${Z[0].soll} ${Z[0].zeit})`);
pruefe(Z[0].techniker === 'Jörg Müller' && Z[0].vertrag === 'Premium' && Z[0].w.fz === '3' && Z[0].w.typ === 'IQ8Control M', 'Techniker, Vertrag, Zone, Typ der Zentrale');
pruefe(Z[1].soll.every(Boolean) && Z[1].zeit === 4 && Z[1].ob.length === 2 && Z[1].ob[0].anr === 'A-2' && Z[1].ob[1].anr === '', 'Intervall 3 = vierteljährlich, zwei Anlagen');
pruefe(Z[2].zeit === 3 && Z[2].soll.join() === 'false,true,false,true' && Z[2].techniker === 'Peter Schulze' && Z[2].techUnbekannt && Z[2].adr.plz === '01067', `Zeit aus Zeit pro Wartung × 2 (${Z[2].zeit}), Techniker als Text, PLZ`);
pruefe(Z[2].ob[0].neuerTyp && p.neueTypen.length === 1 && p.neueTypen[0].key.startsWith('X'), 'eigener Anlagentyp vorgeschlagen');
pruefe(p.summe.kundenNeu === 2 && p.summe.anlagenNeu === 4 && p.summe.fehler === 0, `Summen ${JSON.stringify(p.summe)}`);
pruefe(kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wzj: '2' })], { einheit: 'h' }, DB()).zeilen[0].zeit === 2, 'Einheit Stunden');
pruefe(kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wzj: '2' })], { einheit: 'min' }, DB()).zeilen[0].m.some(([s, t]) => s === 'warnung' && /Stunden gemeint/.test(t)), 'Hinweis: Minuten sehr kurz');

// S2 Bestand: vorhandene Anlage über Anlagennummer, Änderungen erkannt, leere Zellen überschreiben nichts
const db2 = DB({ kunden: [{ id: 'k1', name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }], objekte: [{ id: 'o1', kunde: 'k1', name: 'Haus A', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', zone: '3' }],
  anlagen: [{ id: 'a1', objekt: 'o1', typ: 'BMA', anr: '10357', techniker: 'Jörg Müller', vertrag: 'Premium', zeit: 2, soll: [false, false, false, true], hersteller: 'Esser' }, { id: 'a9', objekt: 'o1', typ: 'RWA', anr: '', bez: 'RWA' }] });
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wint: '12', wzj: '120', tech: 'MUELLER JOERG', vertrag: 'Premiumvertrag', anr: '10357', fab: 'Esser' })], {}, db2);
pruefe(p.zeilen[0].status === 'vorhanden' && p.summe.anlagenVorhanden === 1, 'identischer Zweitimport: nichts geändert');
pruefe(p.fehlend.length === 1 && p.fehlend[0].id === 'a9', 'nicht mehr in der Liste: RWA vorgeschlagen');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wint: '6', wzj: '180', tech: 'Anna Fischer', anr: '10357', fab: 'Hekatron' })], {}, db2);
const f = p.zeilen[0].ob[0].diff.map(d => d.k);
pruefe(p.zeilen[0].status === 'geaendert' && ['techniker', 'zeit', 'soll', 'hersteller'].every(k => f.includes(k)) && !f.includes('vertrag'), `Änderungen erkannt, leerer Vertrag ändert nichts (${f})`);
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '' })], {}, db2);
pruefe(p.zeilen[0].ob[0].dbId === 'a1', 'ohne Anlagennummer über Objekt und Typ erkannt');

// S3 gleiche Kunden-Nr. bei zwei Namen → Fehler, Korrektur und Zusammenführen lösen es
const R3 = [H, z('Gamma KG', '300', 'G1'), z('Delta OHG', '300', 'D1')];
p = kundenPlanen(R3, {}, DB());
pruefe(p.summe.fehler === 1 && p.konflikte.some(k => k.art === 'nr' && k.nr === '300'), 'Konflikt Kunden-Nr.');
pruefe(kundenPlanen(R3, { korrekturen: { 3: { nr: '301' } } }, DB()).summe.fehler === 0, 'Korrektur der Nummer');
p = kundenPlanen(R3, { zusammen: [{ namen: ['Gamma KG', 'Delta OHG'], ziel: 'Gamma KG' }] }, DB());
pruefe(p.summe.fehler === 0 && p.summe.kundenNeu === 1 && p.summe.anlagenNeu === 2, 'Zusammenführen');

// S4 ähnliche Schreibweisen, mehrere Nummern
p = kundenPlanen([H, z('Muster und Partner GmbH', '400', 'Zentrale'), z('Muster u. Partner GmbH', '401', 'Lager'), z('Muster & Partner', '402', 'Büro')], {}, DB());
pruefe(p.aehnlich.length === 1 && p.aehnlich[0].namen.length === 3, 'Cluster ähnlicher Namen');
p = kundenPlanen([H, z('Muster und Partner GmbH', '400', 'Zentrale'), z('Muster u. Partner GmbH', '401', 'Lager'), z('Muster & Partner', '402', 'Büro')], { zusammen: [{ namen: ['Muster und Partner GmbH', 'Muster u. Partner GmbH', 'Muster & Partner'], ziel: 'Muster und Partner GmbH' }] }, DB());
pruefe(p.summe.kundenNeu === 1 && p.zeilen.map(x => x.knr).join() === '400,401,402' && p.zeilen[0].nrs.length === 3, 'zusammengeführt mit Nummern je Anlage');

// S5 Doppelte Zeile, fehlende Spalte, Straße + Ort in einer Zelle, ohne Kunden-Nr.
p = kundenPlanen([H, z('Omega', '500', 'X'), z('Omega', '500', 'X')], {}, DB());
pruefe(p.zeilen[1].status === 'doppelt' && p.summe.anlagenNeu === 1, 'doppelte Zeile');
p = kundenPlanen([H, z('Omega', '500', 'X', { str: 'Hauptstr. 5, 30159 Hannover', ort: '' })], {}, DB());
pruefe(p.zeilen[0].adr.strasse === 'Hauptstr. 5' && p.zeilen[0].adr.plz === '30159', 'Anschrift aus einer Zelle getrennt');
p = kundenPlanen([['KdName', 'Straße', 'PLZ', 'Ort', 'AdName', 'Typ'], ['Kappa', 'Weg 2', '30159', 'Hannover', 'Halle', 'RWA']], {}, DB());
pruefe(p.zeilen[0].status === 'fehler' && p.zeilen[0].adr.plz === '30159' && p.glob.some(([, t]) => /Kunden-Nr/.test(t)), 'getrennte PLZ/Ort-Spalten, fehlende Kunden-Nr.');
let fehlerText = ''; try { kundenPlanen([['a', 'b'], ['1', '2']], {}, DB()); } catch (e) { fehlerText = e.message; }
pruefe(/Kopfzeile/.test(fehlerText), 'ohne Kopfzeile: verständliche Meldung');

// Ausgabe der Kundenliste (Rundreise)
const L = kundenlisteZeilen({ ...db2, typen: TYPEN });
pruefe(L.length === 2 && L[0][LISTE_KOPF.indexOf('Wt-Intervall')] === 12 && L[0][13] === 120 && L[0][11] === 'MUELLER JOERG' && L[0][12] === 'Premiumvertrag' && L[0][5] === '0003', `Ausgabe im Servex-Format ${JSON.stringify(L[0])}`);
p = kundenPlanen([LISTE_KOPF, ...L.map(r => r.map(String))], {}, db2);
pruefe(p.zeilen[0].status === 'vorhanden', `Rundreise ohne Änderungen (${p.zeilen[0].status} ${JSON.stringify(p.zeilen[0].ob[0]?.diff)})`);

// Intervall seltener als jährlich bzw. monatlich: wird gemerkt und wieder ausgegeben
p = kundenPlanen([H, z('Zeta', '600', 'Lager', { wint: '24' }), z('Eta', '601', 'Büro', { wint: '1' })], {}, DB());
pruefe(p.zeilen[0].intervall === 24 && p.zeilen[0].soll.join() === 'false,false,false,true' && p.zeilen[1].intervall === 1 && p.zeilen[1].soll.every(Boolean), 'Intervall 24 und 1 Monat gemerkt');
const db3 = DB({ kunden: [{ id: 'k6', name: 'Zeta', nr: '600', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }], objekte: [{ id: 'o6', kunde: 'k6', name: 'Lager', strasse: '', plz: '', ort: '' }],
  anlagen: [{ id: 'a6', objekt: 'o6', typ: 'BMA', soll: [false, false, false, true], intervall: 24 }] });
const L3 = kundenlisteZeilen({ ...db3, typen: TYPEN });
pruefe(L3[0][LISTE_KOPF.indexOf('Wt-Intervall')] === 24, 'Ausgabe mit 24 Monaten');
pruefe(intervallVon({ soll: [true, true, true, true], intervall: 24 }) === 3, 'veraltetes Intervall (Quartale geändert) wird nicht ausgegeben');
p = kundenPlanen([LISTE_KOPF, ...L3.map(r => r.map(String))], {}, db3);
pruefe(p.zeilen[0].status === 'vorhanden', `Rundreise mit 24 Monaten ohne Änderung (${JSON.stringify(p.zeilen[0].ob[0]?.diff)})`);
p = kundenPlanen([LISTE_KOPF, ...L3.map(r => r.map((c, i) => i === LISTE_KOPF.indexOf('Wt-Intervall') ? '36' : String(c)))], {}, db3);
pruefe(p.zeilen[0].ob[0].diff.some(d => d.k === 'intervall' && d.wert === 36), 'geändertes Intervall wird erkannt');

// ---- Version 1.4 (Service Assistant v89): Listen in mehreren Ständen – geänderter Kundenname, geänderte Anlagennummer, Summenzeilen, Rückkehr
const dbS = () => DB({ kunden: [{ id: 'k1', name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }], objekte: [{ id: 'o1', kunde: 'k1', name: 'Haus A', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }],
  anlagen: [{ id: 'a1', objekt: 'o1', typ: 'BMA', bez: 'BMA 10357', anr: '10357', soll: [true, true, true, true] }] });
p = kundenPlanen([H, z('Alpha GmbH & Co. KG', '100', 'Haus A', { anr: '10357' })], {}, dbS());
pruefe(p.zeilen[0].status === 'geaendert' && p.zeilen[0].kdiff.some(d => d.k === 'kname' && d.alt === 'Alpha GmbH' && d.neu === 'Alpha GmbH & Co. KG') && !p.konflikte.length && !p.aehnlich.length && p.summe.kundenUmbenannt === 1, `geänderter Kundenname bei gleicher Kunden-Nr. ist eine Änderung, kein Konflikt (${p.zeilen[0].status} ${JSON.stringify(p.konflikte)} ${p.aehnlich.length})`);
p = kundenPlanen([H, z('Alpha GmbH & Co. KG', '100', 'Haus A', { anr: '10357' }), z('Alpha GmbH & Co. KG', '100', 'Haus B', { anr: '555' })], {}, dbS());
pruefe(p.zeilen.filter(x => x.kdiff.some(d => d.k === 'kname')).length === 1, 'Umbenennung nur einmal je Kunde');
p = kundenPlanen([H, z('Zebra Bau AG', '100', 'Haus A', { anr: '10357' })], {}, dbS());
pruefe(p.konflikte.length === 1 && p.konflikte[0].art === 'nr_db' && !p.zeilen[0].kdiff.some(d => d.k === 'kname'), 'ganz anderer Name bleibt ein Konflikt');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '20999' })], {}, dbS());
pruefe(p.zeilen[0].status === 'geaendert' && p.zeilen[0].ob[0].dbId === 'a1' && p.zeilen[0].ob[0].diff.some(d => d.k === 'anr' && d.alt === '10357' && d.neu === '20999') && !p.fehlend.length && p.summe.anlagenNeu === 0, `geänderte Anlagennummer ist eine Änderung (${p.zeilen[0].status}, fehlend ${p.fehlend.length})`);
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '20999' }), z('Alpha GmbH', '100', 'Haus A', { anr: '21000' })], {}, dbS());
pruefe(p.summe.anlagenNeu === 2 && p.fehlend.length === 1, 'nicht eindeutig (zwei neue Nummern): nichts geraten');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' }), z('Alpha GmbH', '100', 'Haus A', { anr: '20999' })], {}, dbS());
pruefe(p.zeilen[0].status === 'vorhanden' && p.zeilen[1].status === 'neu', 'alte Nummer steht noch in der Liste: zweite Anlage ist neu');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', {})], {}, dbS());
pruefe(p.zeilen[0].ob[0].dbId === 'a1' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'anr'), 'Zeile ohne Anlagennummer: Nummer im Bestand bleibt');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' }), ['', '', '', '', '', '', '', '', '', '', '', '', '', '360', '', '', '', ''], ['Summe', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']], {}, dbS());
pruefe(p.summe.fehler === 0 && p.zeilen.length === 1 && p.summe.ohneDaten === 2 && p.glob.some(([s, t]) => s === 'info' && /Summen- oder Zwischenzeilen/.test(t)), `Summenzeilen werden mit Hinweis übersprungen (${JSON.stringify(p.summe)})`);
p = kundenPlanen([H, ['', '', '', '', '', '', '', 'Brandmeldeanlage', 'Halle', '', '', '', '', '', '', '777', '', '']], {}, dbS());
pruefe(p.summe.fehler === 1 && p.zeilen[0].status === 'fehler', 'Zeile ohne Kunde, aber mit Anlagendaten bleibt eine Fehlerzeile');
const dbE = dbS(); dbE.anlagen[0].ehemalig = true;
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' })], {}, dbE);
pruefe(p.zeilen[0].status === 'geaendert' && p.summe.reaktivieren === 1, 'zurückkehrende (ehemalige) Anlage wird wieder aktiv');
p = kundenPlanen([H, z('Gamma KG', '300', 'Büro', {})], {}, dbS());
pruefe(p.fehlend.length === 1 && p.fehlend[0].id === 'a1' && !p.fehlend[0].kundeInListe, 'nicht mehr gelistete Anlage wird zum Kennzeichnen vorgeschlagen');

console.log(`Kundenlisten-Tests: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
