// Tests der Kundenlisten-Planung (Node, ohne Browser): node tests/kundenplan_test.mjs
import { kundenPlanen, plzOrt, typenVon, typZuordnen, technikerFinden, technikerLesbar, vertragZuordnen, nkey, aehnlichJa, aehnlichePaare, kundenlisteZeilen, LISTE_KOPF, intervallVon } from '../web/js/kundenplan.js';

let ok = 0, nok = 0;
const pruefe = (b, t) => { if (b) ok++; else { nok++; console.log('FEHLER:', t); } };
const kl = p => p.klaerungen || [];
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
pruefe(p.nichtInListeAnlagen.length === 1 && p.nichtInListeAnlagen[0].id === 'a9', 'nicht mehr in der Liste: RWA vorgeschlagen');
// 1.8.0 Lücken (Vorgabe Auftraggeber 10.12.2026): Zeile ohne Kunden-Nr. bzw. ohne Kundenname wird nicht zurückgehalten
{ const pl = kundenPlanen([H, z('Ohne Nummer GmbH', '', 'Halle', { kz: 'ONG' }), z('', '7202', 'Werkstatt Süd', { kz: 'KUERZ' }), z('', '7203', 'Lager Nord'), z('', '7204', '  ')], {}, DB());
  const Zl = pl.zeilen, fe = q => q.m.filter(m => m[0] === 'fehler');
  pruefe(Zl[0].status === 'neu' && !fe(Zl[0]).length && Zl[0].m.some(m => m[0] === 'warnung' && /Kunden-Nr\. fehlt/.test(m[1])), '1.8.0: ohne Kunden-Nr. → neuer Kunde ohne Nummer mit Hinweis ' + JSON.stringify(Zl[0].m));
  pruefe(Zl[1].status === 'neu' && Zl[1].w.name === 'KUERZ' && Zl[1].m.some(m => m[0] === 'warnung' && /KdName \(Kundenname\) fehlt/.test(m[1])), '1.8.0: ohne Kundenname → Kürzel als Name ' + JSON.stringify([Zl[1].status, Zl[1].w.name]));
  pruefe(Zl[2].status === 'neu' && Zl[2].w.name === 'Lager Nord', '1.8.0: ohne Kundenname und Kürzel → Objektbezeichnung als Name ' + JSON.stringify([Zl[2].status, Zl[2].w.name]));
  const pd = kundenPlanen([H, z('', '7300', 'Bürogebäude'), z('Moorwiese Handel AG', '7300', 'Lager')], {}, DB());
  pruefe(pd.zeilen[0].w.name === 'Moorwiese Handel AG' && pd.zeilen.every(q => q.status === 'neu') && !pd.zeilen.some(q => q.m.some(m => m[0] === 'fehler')), '1.8.0: ohne Kundenname → Name aus anderer Zeile derselben Kunden-Nr. ' + JSON.stringify(pd.zeilen.map(q => [q.status, q.w.name])));
  const pk = kundenPlanen([H, z('', '100', 'Haus A', { anr: '10357' })], {}, db2);
  pruefe(pk.zeilen[0].w.name === 'Alpha GmbH' && !['fehler', 'klaerung'].includes(pk.zeilen[0].status), '1.8.0: ohne Kundenname, Kunden-Nr. bekannt → Name des vorhandenen Kunden ' + JSON.stringify([pk.zeilen[0].status, pk.zeilen[0].w.name]));
  pruefe(Zl[3].status === 'neu' && /Zeile/.test(Zl[3].w.name) && Zl[3].w.bez === Zl[3].w.name, '1.8.0: ganz ohne Namen → Platzhalter, keine Zeile ignoriert ' + JSON.stringify([Zl[3].status, Zl[3].w.name])); }
// 1.8.0 Stammdaten: Objekt mit mehreren Kunden (kunden[]), Vertragskunde an der Anlage
{ const dbM = DB({ kunden: [{ id: 'kE', name: 'Eigen AG', nr: '900', strasse: 'Ring 1', plz: '30159', ort: 'Hannover' }, { id: 'k1', name: 'Alpha GmbH', nr: '100', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }],
    objekte: [{ id: 'o1', kunden: ['kE', 'k1'], kunde: 'kE', name: 'Haus A', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', zone: '3' }],
    anlagen: [{ id: 'a1', objekt: 'o1', kunde: 'k1', typ: 'BMA', anr: '10357', techniker: 'Jörg Müller', vertrag: 'Premium', zeit: 2, soll: [false, false, false, true], hersteller: 'Esser' }] });
  const pm = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wint: '12', wzj: '120', tech: 'MUELLER JOERG', vertrag: 'Premiumvertrag', anr: '10357', fab: 'Esser' })], {}, dbM);
  pruefe(pm.zeilen[0].status === 'vorhanden' && pm.summe.anlagenVorhanden === 1, '1.8.0: Anlage im Objekt mehrerer Kunden beim Vertragskunden erkannt ' + pm.zeilen[0].status);
  const pn = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { wint: '12', typ: 'Einbruchmeldeanlage', anr: 'E-1' })], {}, dbM);
  pruefe(pn.zeilen[0].ob[0].objektDb === 'o1', '1.8.0: neue Anlage kommt in das verbundene Objekt des Kunden (nicht nur des ersten Kunden) ' + JSON.stringify(pn.zeilen[0].ob[0].objektDb)); }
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
pruefe(p.zeilen[0].status === 'neu' && p.zeilen[0].adr.plz === '30159' && p.glob.some(([, t]) => /Kunden-Nr/.test(t)), 'getrennte PLZ/Ort-Spalten, fehlende Kunden-Nr. (1.8.0: Lücke, Zeile wird angelegt)');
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
// 1.6.0 (Spec 4.3): früher Konflikt „nr_db“ mit Zuordnung zum Bestandskunden; jetzt Klärungsfall, Zeile zurückgestellt
pruefe(kl(p).length === 1 && kl(p)[0]?.grund === 'gleiche Kunden-Nr., anderer Name' && p.zeilen[0].status === 'klaerung' && !p.zeilen[0].kdiff.some(d => d.k === 'kname'), 'ganz anderer Name wird ein Klärungsfall');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '20999' })], {}, dbS());
// 1.6.0 (Spec 4.4 Zeile 5): früher automatisch als geänderte Anlagennummer übernommen; jetzt Klärungsfall „neue Anlagennummer?“, Anlage zurückgestellt
pruefe(p.zeilen[0].status === 'klaerung' && !p.zeilen[0].ob[0].dbId && p.zeilen[0].ob[0].zuordnung?.grund === 'neue Anlagennummer?' && p.zeilen[0].ob[0].zuordnung?.kandidaten.join() === 'a1' && !p.nichtInListeAnlagen.length && p.summe.anlagenNeu === 0, `geänderte Anlagennummer ist ein Klärungsfall (${p.zeilen[0].status}, fehlend ${p.nichtInListeAnlagen.length})`);
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '20999' }), z('Alpha GmbH', '100', 'Haus A', { anr: '21000' })], {}, dbS());
// 1.6.0 (Spec 4.4 Zeile 5): früher zwei neue Anlagen + Vorschlag „nicht in der Liste“; jetzt zwei Klärungsfälle, a1 wird nicht vorgeschlagen
pruefe(p.summe.anlagenNeu === 0 && p.zeilen.every(x => x.ob[0].zuordnung?.grund === 'neue Anlagennummer?') && !p.nichtInListeAnlagen.length, 'nicht eindeutig (zwei neue Nummern): nichts geraten, Klärungsfälle');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' }), z('Alpha GmbH', '100', 'Haus A', { anr: '20999' })], {}, dbS());
pruefe(p.zeilen[0].status === 'vorhanden' && p.zeilen[1].status === 'neu', 'alte Nummer steht noch in der Liste: zweite Anlage ist neu');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', {})], {}, dbS());
pruefe(p.zeilen[0].ob[0].dbId === 'a1' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'anr'), 'Zeile ohne Anlagennummer: Nummer im Bestand bleibt');
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' }), ['', '', '', '', '', '', '', '', '', '', '', '', '', '360', '', '', '', ''], ['Summe', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']], {}, dbS());
pruefe(p.summe.fehler === 0 && p.zeilen.length === 1 && p.summe.ohneDaten === 2 && p.glob.some(([s, t]) => s === 'info' && /Summen- oder Zwischenzeilen/.test(t)), `Summenzeilen werden mit Hinweis übersprungen (${JSON.stringify(p.summe)})`);
p = kundenPlanen([H, ['', '', '', '', '', '', '', 'Brandmeldeanlage', 'Halle', '', '', '', '', '', '', '777', '', '']], {}, dbS());
pruefe(p.summe.fehler === 0 && p.zeilen[0].status === 'neu' && p.zeilen[0].w.name === 'Halle', 'Zeile ohne Kunde, aber mit Anlagendaten: 1.8.0 – Objektbezeichnung als Kundenname, keine Fehlerzeile');
const dbE = dbS(); dbE.anlagen[0].ehemalig = true;
p = kundenPlanen([H, z('Alpha GmbH', '100', 'Haus A', { anr: '10357' })], {}, dbE);
pruefe(p.zeilen[0].status === 'geaendert' && p.summe.reaktivieren === 1, 'zurückkehrende (ehemalige) Anlage wird wieder aktiv');
p = kundenPlanen([H, z('Gamma KG', '300', 'Büro', {})], {}, dbS());
pruefe(p.nichtInListeAnlagen.length === 1 && p.nichtInListeAnlagen[0].id === 'a1' && !p.nichtInListeAnlagen[0].kundeInListe, 'nicht mehr gelistete Anlage wird zum Kennzeichnen vorgeschlagen');

// ---- Version 1.6.0: Kundenerkennung nach Tabelle 4.3 der Spec, Anschriften unveränderlich (nur Testdaten, erfundene Namen/Anschriften)
const KM = { id: 'k1', name: 'Müller GmbH', nr: '700', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
const dbK = (...kunden) => DB({ kunden: kunden.map(k => ({ ...k })) });
const LIN = { str: 'Lindenweg 3', ort: '30161 Hannover' }, AND = { str: 'Am Markt 5', ort: '31134 Hildesheim' };
const kd = (p, i = 0) => p.zeilen[i].kunde || { kandidaten: [] };
const hatM = (p, art, re, i = 0) => p.zeilen[i].m.some(([s, t]) => s === art && re.test(t));
// Zeile 1: Kunden-Nr. gleich + Anschrift gleich + Name nur anders geschrieben → sicher, Umbenennung als (abwählbare) Änderung
p = kundenPlanen([H, z('MÜLLER GMBH', '700', 'Halle', LIN)], {}, dbK(KM));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1' && p.zeilen[0].kundeDb === 'k1' && kd(p).kandidaten.join() === 'k1' && /Kunden-Nr/.test(kd(p).erkanntUeber) && !kl(p).length,
  `T4.3/1 gleiche Nr + Anschrift + MÜLLER GMBH → sicher (${JSON.stringify(kd(p))})`);
pruefe(p.zeilen[0].kdiff.some(d => d.k === 'kname' && d.alt === 'Müller GmbH' && d.neu === 'MÜLLER GMBH' && d.art === 'geaendert') && p.zeilen[0].status === 'neu', 'T4.3/1 Umbenennung ist eine Änderung (kdiff kname)');
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', { str: '', ort: '' })], {}, dbK(KM));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1' && !p.zeilen[0].kdiff.length, 'T4.3/1 Datei ohne Anschrift (ergänzbar) → sicher, keine Änderung');
p = kundenPlanen([H, z('Müller GmbH', '701', 'Halle', LIN)], {}, dbK({ ...KM, nr: '700', nrs: ['701'] }));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1', 'T4.3/1 weitere Kunden-Nr. zählt wie die Haupt-Nr.');
// Zeile 2: Kunden-Nr. gleich, Name gleich/ähnlich, Anschrift Widerspruch → Klärungsfall „Anschrift weicht ab“, keine Anschriftenänderung
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', AND)], {}, dbK(KM));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'Anschrift weicht ab' && kd(p).kandidaten.join() === 'k1' && p.zeilen[0].status === 'klaerung' && !p.zeilen[0].kundeDb,
  `T4.3/2 gleiche Nr + Anschrift-Widerspruch → klaerung (${JSON.stringify(kd(p))} ${p.zeilen[0].status})`);
pruefe(kl(p).length === 1 && kl(p)[0]?.art === 'kunde' && kl(p)[0]?.grund === 'Anschrift weicht ab' && kl(p)[0]?.zeilen.join() === '2' && kl(p)[0]?.kandidaten.join() === 'k1'
  && typeof kl(p)[0]?.schluessel === 'string' && kl(p)[0]?.schluessel && kl(p)[0]?.import?.kunde?.name === 'Müller GmbH', `T4.3/2 Klärungsfall im Plan (${JSON.stringify(kl(p))})`);
pruefe(!p.zeilen[0].kdiff.some(d => d.k === 'kadr') && hatM(p, 'konflikt', /Anschrift/), 'T4.3/2 keine kadr-Änderung bei Widerspruch, nur Meldung konflikt');
pruefe(p.summe.kundenNeu === 0 && p.summe.anlagenNeu === 0, `T4.3/2 zurückgestellte Zeile zählt weder als neuer Kunde noch als neue Anlage (${JSON.stringify(p.summe)})`);
pruefe(!!kl(p)[0]?.schluessel && kundenPlanen([H, z('Müller GmbH', '700', 'Halle', AND)], {}, dbK(KM)).klaerungen?.[0]?.schluessel === kl(p)[0]?.schluessel, 'Klärungsfall-Schlüssel stabil bei wiederholtem Planen');
// Zeile 3: Kunden-Nr. gleich, Name ganz anders → Klärungsfall „gleiche Kunden-Nr., anderer Name“
p = kundenPlanen([H, z('Zebra Bau AG', '700', 'Halle', LIN)], {}, dbK(KM));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'gleiche Kunden-Nr., anderer Name' && p.zeilen[0].status === 'klaerung' && !p.zeilen[0].kdiff.length && kl(p).length === 1, `T4.3/3 gleiche Nr + anderer Name → klaerung (${JSON.stringify(kd(p))})`);
// Zeile 4: keine/neue Kunden-Nr., Name gleich und Anschrift gleich → sicher (ohne Umbenennung)
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', LIN)], {}, dbK(KM));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1' && p.zeilen[0].status === 'neu' && !p.zeilen[0].m.some(([s]) => s === 'fehler'), `T4.3/4 ohne Nr, Name + Anschrift gleich → sicher (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller, GmbH', '999', 'Halle', LIN)], {}, dbK(KM));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'gleicher Name und Anschrift, andere Kunden-Nr.' && !p.zeilen[0].kdiff.some(d => d.k === 'kname'), `T4.3/4 andere Nr. (Runde-3-Ruling 1): Name+Anschrift gleich → Klärungsfall, keine Umbenennung (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '999', 'Halle', LIN)], {}, dbK({ ...KM, nr: '', strasse: '', plz: '', ort: '' }));
pruefe(kd(p).stufe === 'klaerung' && p.zeilen[0].status === 'klaerung', `Name gleich, Anschrift nicht belegt (ergänzbar), Bestand ohne Nr → im Zweifel Klärungsfall (${JSON.stringify(kd(p))})`);
// Zeile 5: Name gleich/ähnlich, Anschrift Widerspruch: verschiedene Kunden-Nrn. → neu + Hinweis; sonst Klärungsfall
p = kundenPlanen([H, z('Müller GmbH', '800', 'Halle', AND)], {}, dbK(KM));
pruefe(kd(p).stufe === 'neu' && !p.zeilen[0].kundeDb && p.zeilen[0].status === 'neu' && !kl(p).length && hatM(p, 'warnung', /ähnlicher Kunde vorhanden/), `T4.3/5 verschiedene Nrn → neu + Hinweis (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '800', 'Halle', AND)], {}, dbK({ ...KM, nr: '' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'Anschrift weicht ab' && kl(p).length === 1, `T4.3/5 Bestand ohne Nr → Klärungsfall (${JSON.stringify(kd(p))})`);
// Runde-3-Ruling 1: Name ähnlich, Anschrift gleich, Nrn. verschieden → neu mit Hinweis
p = kundenPlanen([H, z('Müler Haustechnik GmbH', '800', 'Halle', LIN)], {}, dbK({ ...KM, name: 'Müller Haustechnik GmbH' }));
pruefe(kd(p).stufe === 'neu' && hatM(p, 'warnung', /ähnlicher Kunde vorhanden.*anderer Kunden-Nr/), `R3-1 Name ähnlich + Anschrift gleich + andere Nr. → neu mit Hinweis (${JSON.stringify(kd(p))})`);
// Zeile 6: Name ähnlich (nicht gleich), Anschrift gleich oder ergänzbar → Klärungsfall „ähnlicher Name“
p = kundenPlanen([H, z('Müler Haustechnik GmbH', '', 'Halle', LIN)], {}, dbK({ ...KM, name: 'Müller Haustechnik GmbH' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'ähnlicher Name' && kd(p).kandidaten.join() === 'k1' && p.zeilen[0].status === 'klaerung', `T4.3/6 Name ähnlich + Anschrift gleich → klaerung (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', { str: '', ort: '' })], {}, dbK({ ...KM, name: 'Müller Gebäudetechnik GmbH' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'ähnlicher Name' && p.zeilen[0].status === 'klaerung' && !p.zeilen[0].m.some(([s]) => s === 'fehler'), `T4.3/6 Teilname + Anschrift ergänzbar → klaerung (${JSON.stringify(kd(p))} ${JSON.stringify(p.zeilen[0].m)})`);
// Zeile 7: Name anders, Anschrift gleich, verschiedene Kunden-Nrn. → neu + Hinweis „gleiche Anschrift wie …“
p = kundenPlanen([H, z('Schneider Elektro KG', '900', 'Halle', LIN)], {}, dbK(KM));
pruefe(kd(p).stufe === 'neu' && p.zeilen[0].status === 'neu' && !kl(p).length && p.zeilen[0].m.some(([, t]) => /gleiche Anschrift wie „Müller GmbH“/.test(t)), 'T4.3/7 anderer Name, gleiche Anschrift → neu + Hinweis');
// Zeile 8: mehrere mögliche Bestandskunden → Klärungsfall mit Auswahl
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', LIN)], {}, dbK(KM, { ...KM, id: 'k2', nr: '701' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).kandidaten.slice().sort().join() === 'k1,k2' && kl(p)[0]?.kandidaten.slice().sort().join() === 'k1,k2' && p.zeilen[0].status === 'klaerung', `T4.3/8 zwei mögliche Bestandskunden → klaerung mit 2 Kandidaten (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', LIN), z('Müller GmbH', '702', 'Lager', LIN)], {}, dbK(KM, { ...KM, id: 'k3', nr: '702' }));
// Runde 3 (Konvergenz Seed 7): jede Nr. bestimmt ihren Bestandskunden – zwei Nrn. verschiedener Bestandskunden werden nicht zu einer Gruppe zusammengelegt
pruefe(kd(p, 0).stufe === 'sicher' && kd(p, 0).dbId === 'k1' && kd(p, 1).stufe === 'sicher' && kd(p, 1).dbId === 'k3' && !kl(p).length, `T4.3/8 Kunden-Nrn. zweier Bestandskunden → je sicher zum eigenen Kunden (${JSON.stringify([kd(p, 0), kd(p, 1)])})`);
// Zeile 9: nichts davon → neu
p = kundenPlanen([H, z('Weber Sicherheitstechnik', '910', 'Halle', AND)], {}, dbK(KM));
pruefe(kd(p).stufe === 'neu' && kd(p).kandidaten.length === 0 && p.zeilen[0].status === 'neu' && !kl(p).length, 'T4.3/9 nichts davon → neu');
// Anschriften: Widerspruch bei sicherer Zuordnung (Zusammenführung in der Vorschau) → nur Meldung konflikt; leer → ergänzt
p = kundenPlanen([H, z('Mueller Bau', '', 'Halle', AND)], { zusammen: [{ namen: ['Mueller Bau', 'Müller GmbH'], ziel: 'Müller GmbH' }] }, dbK(KM));
pruefe(kd(p).stufe === 'sicher' && p.zeilen[0].kundeDb === 'k1' && !p.zeilen[0].kdiff.some(d => d.k === 'kadr') && hatM(p, 'konflikt', /Kundenanschrift/), `keine kadr-Änderung bei Widerspruch, nur Meldung konflikt (${JSON.stringify(p.zeilen[0].kdiff)})`);
p = kundenPlanen([H, z('Gamma KG', '300', 'G1'), z('Delta OHG', '300', 'D1')], { zusammen: [{ namen: ['Gamma KG', 'Delta OHG'], ziel: 'Gamma KG' }] }, dbK({ id: 'k5', name: 'Gamma KG', nr: '555', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' }));
pruefe(kd(p).stufe !== 'sicher' && !p.zeilen[0].kundeDb, `Zusammenführung nur von Dateinamen ordnet nicht ohne Prüfung einem gleichnamigen Bestandskunden zu (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', LIN)], {}, dbK({ ...KM, strasse: '', plz: '', ort: '' }));
let dk = p.zeilen[0].kdiff.find(d => d.k === 'kadr');
pruefe(kd(p).stufe === 'sicher' && dk && dk.art === 'ergaenzt' && dk.alt === '' && dk.wert.strasse === 'Lindenweg 3' && dk.wert.plz === '30161', `leere Bestandsanschrift → kadr ergänzt (${JSON.stringify(dk)})`);
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', LIN)], {}, dbK({ ...KM, plz: '' }));
dk = p.zeilen[0].kdiff.find(d => d.k === 'kadr');
pruefe(dk && dk.art === 'ergaenzt' && dk.wert.strasse === 'Lindenweg 3' && dk.wert.plz === '30161' && dk.wert.ort === 'Hannover', `fehlende PLZ wird ergänzt, Rest bleibt (${JSON.stringify(dk)})`);
// Objektanschrift: Widerspruch → Konflikt (keine Änderung), leer → ergänzt
const dbO = (o = {}) => DB({ kunden: [{ ...KM }], objekte: [{ id: 'o1', kunde: 'k1', name: 'Halle', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover', ...o }], anlagen: [{ id: 'a1', objekt: 'o1', typ: 'BMA', anr: 'A1' }] });
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', { ...LIN, anr: 'A1', sstr: 'Industriestr. 4', sort: '30179 Hannover' })], {}, dbO());
pruefe(!p.zeilen[0].ob[0].dbId && !!p.zeilen[0].ob[0].rueckfrage, `Runde-3-Ruling 2: ANr gleich, Objektname gleich, Objektanschrift widerspricht → Rückfrage statt sicher (${JSON.stringify([p.zeilen[0].ob[0].zuordnung, p.zeilen[0].ob[0].rueckfrage])})`);
p = kundenPlanen([H, z('Müller GmbH', '700', 'Halle', { ...LIN, anr: 'A1', sstr: 'Industriestr. 4', sort: '30179 Hannover' })], {}, dbO({ strasse: '', plz: '', ort: '' }));
const od = p.zeilen[0].ob[0].diff.find(d => d.k === 'oadr');
pruefe(od && od.art === 'ergaenzt' && od.wert.strasse === 'Industriestr. 4' && od.ziel === 'objekt', `leere Objektanschrift → oadr ergänzt (${JSON.stringify(od)})`);
// Fix-Runde 1: Klärungsfall-Schlüssel eindeutig im Plan (gleicher Schlüssel → ein Fall), ohne Kandidaten; Hinweise nur bei „neu“
const schl = p => kl(p).map(x => x.schluessel);
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', AND), z('Mueller GmbH', '', 'Lager', AND)], {}, dbK(KM));
pruefe(kl(p).length === 1 && new Set(schl(p)).size === schl(p).length && kl(p)[0]?.zeilen.join() === '2,3' && kl(p)[0]?.import.zeilen.map(x => x.zeile).join() === '2,3' && p.zeilen.every(x => x.status === 'klaerung'),
  `„Müller GmbH“ + „Mueller GmbH“ → ein Klärungsfall mit beiden Zeilen (${JSON.stringify(kl(p).map(x => [x.schluessel, x.zeilen]))})`);
p = kundenPlanen([H, z('Müller, Hans', '', 'Halle', AND), z('Hans Müller', '', 'Lager', AND)], {}, dbK({ ...KM, name: 'Hans Müller' }));
pruefe(kl(p).length === 1 && kl(p)[0]?.zeilen.join() === '2,3', `Wortreihenfolge „Müller, Hans“ / „Hans Müller“ → ein Klärungsfall (${JSON.stringify(kl(p).map(x => [x.schluessel, x.zeilen]))})`);
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', AND), z('Mueller GmbH', '801', 'Lager', AND)], {}, dbK({ ...KM, nr: '' }));
pruefe(new Set(schl(p)).size === schl(p).length, `Schlüssel im Plan eindeutig (${JSON.stringify(schl(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '', 'Halle', AND)], {}, dbK(KM));
const p2 = kundenPlanen([H, z('Müller GmbH', '', 'Halle', AND)], {}, dbK(KM, { id: 'k2', name: 'Müller Bau GmbH', nr: '', strasse: '', plz: '', ort: '' }));
pruefe(kl(p).length === 1 && kl(p2).length === 1 && kl(p2)[0].kandidaten.length === 2 && kl(p)[0].schluessel === kl(p2)[0].schluessel && !/k1/.test(kl(p)[0].schluessel),
  `Schlüssel ohne Kandidaten: weiterer ähnlicher Bestandskunde ändert ihn nicht (${schl(p)} / ${schl(p2)})`);
p = kundenPlanen([H, z('Müller GmbH', '800', 'Halle', LIN)], {}, dbK(KM, { ...KM, id: 'k2', nr: '701', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).kandidaten.join() === 'k1' && !p.zeilen[0].m.some(([, t]) => /ähnlicher Kunde vorhanden/.test(t)), `Hinweis „ähnlicher Kunde vorhanden“ nur bei neuem Kunden (Runde 3: andere Nr. → Klärungsfall) (${JSON.stringify(p.zeilen[0].m)})`);
p = kundenPlanen([H, z('Müller GmbH', '999', 'Halle', LIN)], {}, dbK({ ...KM, nr: '', strasse: '', plz: '', ort: '' }));
pruefe(kd(p).grund === 'gleicher Name, Anschrift nicht belegt' && p.zeilen[0].m.some(([, t]) => /Gleichnamiger Bestandskunde/.test(t) && !/Ähnlicher Bestandskunde/.test(t)), `eigener Text für „gleicher Name, Anschrift nicht belegt“ (${JSON.stringify(p.zeilen[0].m)})`);
// Tabelle 4.3 Zeile 2 wörtlich: Nr gleich + Name ähnlich + Widerspruch; Vorauswahl zusammengeschrieben: „Musterfirma“ = „Muster Firma“
p = kundenPlanen([H, z('Müler Haustechnik GmbH', '700', 'Halle', AND)], {}, dbK({ ...KM, name: 'Müller Haustechnik GmbH' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'Anschrift weicht ab' && p.zeilen[0].status === 'klaerung', `T4.3/2 Nr gleich + Name ähnlich + Widerspruch → Klärung (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Muster Firma GmbH', '', 'Halle', LIN)], {}, dbK({ ...KM, name: 'Musterfirma GmbH' }));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1', `„Muster Firma GmbH“ = „Musterfirma GmbH“ + gleiche Anschrift, ohne Nr → sicher (${JSON.stringify(kd(p))})`);


// ---- Version 1.6.0: Anlagenerkennung nach Tabelle 4.4 der Spec, Rückfragen bei doppelter Anlagennummer (nur Testdaten)
const KS = { id: 'k2', name: 'Schmidt Bau AG', nr: '710', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' };
const OA = { id: 'oA', kunde: 'k1', name: 'Haus A', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, OW = { id: 'oW', kunde: 'k2', name: 'Werk', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' };
const dbAn = (anlagen, objekte = [OA, OW]) => DB({ kunden: [{ ...KM }, { ...KS }], objekte: objekte.map(o => ({ ...o })), anlagen: anlagen.map(a => ({ ...a })) });
const zA = (bez, typ, anr, o = {}) => z('Müller GmbH', '700', bez, { ...LIN, typ, anr, ...o });
const zu = (p, i = 0, j = 0) => p.zeilen[i].ob[j]?.zuordnung || { kandidaten: [] };
const rf = p => p.rueckfragen || [];
const klA = p => kl(p).filter(x => x.art === 'anlage');
const ohneUebernommen = p => !p.zeilen.some(x => x.m.some(([, t]) => /trotzdem übernommen|wird trotzdem/.test(t)));
// Zeile 1: ANr gleich, Typ gleich, Objekt gleich → sicher (gleiche Schreibweise: kein Hinweis)
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1000')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'Brandmeldeanlage 1000' }]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a1' && p.zeilen[0].ob[0].dbId === 'a1' && zu(p).kandidaten.join() === 'a1' && /Anlagennummer/.test(zu(p).erkanntUeber) && !(zu(p).hinweise || []).length && !rf(p).length && !klA(p).length,
  `T4.4/1 ANr + Typ + Objekt gleich → sicher (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'BMA', '1000')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }]));
pruefe(zu(p).stufe === 'sicher' && !(zu(p).hinweise || []).length && !p.zeilen[0].m.some(([, t]) => /Typbezeichnung/.test(t)), 'T4.4/1 Typ „BMA“ wie in der Bezeichnung „BMA 1000“ → kein Hinweis');
// Zeile 2 (Beispiel 1): ANr gleich, Typ über Synonym gleich → sicher + Hinweis „Typbezeichnung anders geschrieben“
const SIBE1 = { id: 'a1', objekt: 'oA', typ: 'SIBE', anr: '1001', bez: 'Sicherheitsbeleuchtung' };
p = kundenPlanen([H, zA('Haus A', 'SIBE', '1001')], {}, dbAn([SIBE1]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a1' && (zu(p).hinweise || []).includes('Typbezeichnung anders geschrieben') && hatM(p, 'info', /Typbezeichnung anders geschrieben/),
  `T4.4/2 Beispiel 1: 1001 Sicherheitsbeleuchtung ↔ 1001 SIBE → sicher + Hinweis (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Notbeleuchtung', '1001')], {}, dbAn([SIBE1]));
pruefe(zu(p).stufe === 'sicher' && (zu(p).hinweise || []).includes('Typbezeichnung anders geschrieben'), 'T4.4/2 „Notbeleuchtung“ → sicher + Hinweis');
// Zeile 3 (Beispiel 2): ANr gleich, Typ verschieden → Klärungsfall „gleiche Anlagennummer, anderer Typ“; nichts zugeordnet, nichts geschrieben
const BMA2 = { id: 'a2', objekt: 'oA', typ: 'BMA', anr: '1002', bez: 'BMA 1002', vertrag: 'Premium' };
p = kundenPlanen([H, zA('Haus A', 'Einbruchmeldeanlage', '1002')], {}, dbAn([BMA2]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'gleiche Anlagennummer, anderer Typ' && zu(p).kandidaten.join() === 'a2' && !p.zeilen[0].ob[0].dbId && !p.zeilen[0].ob[0].diff.length && p.zeilen[0].status === 'klaerung',
  `T4.4/3 Beispiel 2: 1002 BMA ↔ 1002 EMA → Klärungsfall (${JSON.stringify(zu(p))} ${p.zeilen[0].status})`);
pruefe(klA(p).length === 1 && klA(p)[0].grund === 'gleiche Anlagennummer, anderer Typ' && klA(p)[0].kandidaten.join() === 'a2' && klA(p)[0].zeilen.join() === '2' && klA(p)[0].schluessel === 'anlage|700|hausa|1002|EMA'
  && klA(p)[0].import?.anlage?.typ === 'EMA' && klA(p)[0].import?.zeilen?.[0]?.zeile === 2, `T4.4/3 Klärungsfall art „anlage“ im Plan (${JSON.stringify(klA(p))})`);
pruefe(p.summe.anlagenNeu === 0 && p.summe.anlagenKlaerung === 1 && !p.nichtInListeAnlagen.some(a => a.id === 'a2') && hatM(p, 'warnung', /Zurückgestellt.*gleiche Anlagennummer, anderer Typ/) && ohneUebernommen(p),
  `T4.4/3 zurückgestellt: zählt nicht als neu, Kandidat nicht „nicht in der Liste“ (${JSON.stringify(p.summe)} ${JSON.stringify(p.nichtInListeAnlagen)})`);
// Zeile 4: ANr gleich bei anderem Kunden → Rückfrage „anr_doppelt“ (Standard: zusätzliche Anlage), nie zusammengeführt
const W3 = { id: 'b3', objekt: 'oW', typ: 'BMA', anr: '1003', bez: 'BMA 1003' };
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1003')], {}, dbAn([W3]));
let r = rf(p)[0] || {};
pruefe(zu(p).stufe === 'neu' && !p.zeilen[0].ob[0].dbId && p.zeilen[0].status === 'neu' && rf(p).length === 1 && r.art === 'anr_doppelt' && r.wahl === 'zusaetzlich' && r.zeile === 2 && r.ob === 0
  && r.vorhanden?.id === 'b3' && r.vorhanden?.kunde === 'Schmidt Bau AG' && r.vorhanden?.objekt === 'Werk' && r.vorhanden?.anr === '1003' && r.vorhanden?.typ === 'BMA'
  && r.importiert?.kunde === 'Müller GmbH' && r.importiert?.objekt === 'Haus A' && r.importiert?.anr === '1003' && (r.unterschiede || []).some(t => /Kunde/.test(t)) && typeof r.schluessel === 'string' && !/b3/.test(r.schluessel),
  `T4.4/4 ANr gleich bei anderem Kunden → Rückfrage (${JSON.stringify(rf(p))} ${JSON.stringify(zu(p))})`);
pruefe(ohneUebernommen(p) && hatM(p, 'warnung', /Anlagennummer 1003.*Schmidt Bau AG/) && p.summe.rueckfragen === 1, `T4.4/4 Meldung ohne „wird trotzdem übernommen“ (${JSON.stringify(p.zeilen[0].m)})`);
p = kundenPlanen([H, z('Neukunde Elektro KG', '990', 'Halle', { typ: 'Brandmeldeanlage', anr: '1003' })], {}, dbAn([W3]));
pruefe(zu(p).stufe === 'neu' && rf(p).length === 1 && rf(p)[0].vorhanden?.id === 'b3', `T4.4/4 neuer Kunde mit vorhandener ANr → Rückfrage (${JSON.stringify(rf(p))})`);
p = kundenPlanen([H, z('Zebra Bau AG', '700', 'Halle', { ...LIN, typ: 'Brandmeldeanlage', anr: '1003' })], {}, dbAn([W3]));
pruefe(p.zeilen[0].status === 'klaerung' && !rf(p).length && !klA(p).length && ohneUebernommen(p), `Kunde in Klärung: Anlage bleibt Teil des Kundenfalls, keine Rückfrage, kein „wird übernommen“ (${JSON.stringify(p.zeilen[0].m)})`);
// Zeile 4: ANr gleich bei anderem Objekt desselben Kunden → Rückfrage
const BMA4 = { id: 'a4', objekt: 'oA', typ: 'BMA', anr: '1004', bez: 'BMA 1004' };
p = kundenPlanen([H, zA('Lager', 'Brandmeldeanlage', '1004')], {}, dbAn([BMA4]));
r = rf(p)[0] || {};
pruefe(zu(p).stufe === 'neu' && !p.zeilen[0].ob[0].dbId && rf(p).length === 1 && r.vorhanden?.id === 'a4' && r.vorhanden?.objekt === 'Haus A' && (r.unterschiede || []).some(t => /Objekt/.test(t)) && r.wahl === 'zusaetzlich',
  `T4.4/4 ANr gleich, anderes Objekt desselben Kunden → Rückfrage (${JSON.stringify(rf(p))} ${JSON.stringify(zu(p))})`);
// Zeile 5 (Beispiel 3): ANr verschieden, Typ gleich, Objekt gleich, sonst keine passende Anlage → Klärungsfall „neue Anlagennummer?“
p = kundenPlanen([H, zA('Haus A', 'SIBE', '1004')], {}, dbAn([{ id: 'a3', objekt: 'oA', typ: 'SIBE', anr: '1003', bez: 'Sicherheitsbeleuchtung 1003' }]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'neue Anlagennummer?' && zu(p).kandidaten.join() === 'a3' && !p.zeilen[0].ob[0].dbId && klA(p).length === 1 && p.zeilen[0].status === 'klaerung',
  `T4.4/5 Beispiel 3: 1003 Sicherheitsbeleuchtung ↔ 1004 SIBE → Klärungsfall (${JSON.stringify(zu(p))})`);
// Zeile 6: keine ANr, Typ gleich, Objekt gleich → sicher bei genau einer solchen Anlage, sonst Klärungsfall mit Auswahl
const BMA5 = { id: 'a5', objekt: 'oA', typ: 'BMA', anr: '1005', bez: 'BMA 1005' }, BMA6 = { id: 'a6', objekt: 'oA', typ: 'BMA', anr: '1006', bez: 'BMA 1006' };
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '')], {}, dbAn([BMA5]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a5' && /Objekt und Typ/.test(zu(p).erkanntUeber), `T4.4/6 ohne ANr, eine passende Anlage → sicher (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '')], {}, dbAn([BMA5, BMA6]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Anlagen' && zu(p).kandidaten.join() === 'a5,a6' && !p.zeilen[0].ob[0].dbId, `T4.4/6 ohne ANr, zwei passende Anlagen → Klärungsfall mit Auswahl (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1005')], {}, dbAn([{ ...BMA5, anr: '' }]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a5' && p.zeilen[0].ob[0].diff.some(d => d.k === 'anr' && d.art === 'ergaenzt' && d.neu === '1005'), `T4.4/6 ANr nur in der Datei, eine passende Anlage → sicher, ANr ergänzt (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
// Zeile 7 (Beispiel 4): Objekt ähnlich („Brandmeldeanlage Gebäude A“ ↔ „BMA Geb. A“), Typ gleich: gleiche ANr → sicher, sonst Klärungsfall
const OG = { id: 'oG', kunde: 'k1', name: 'Brandmeldeanlage Gebäude A', strasse: '', plz: '', ort: '' };
const G7 = { id: 'a7', objekt: 'oG', typ: 'BMA', anr: '1007', bez: 'BMA 1007' }, G8 = { id: 'a8', objekt: 'oG', typ: 'BMA', anr: '1008', bez: 'BMA 1008' };
p = kundenPlanen([H, zA('BMA Geb. A', 'Brandmeldeanlage', '1007')], {}, dbAn([G7], [OG]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a7', `T4.4/7 Beispiel 4: Objekt ähnlich + gleiche ANr → sicher (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('BMA Geb. A', 'Brandmeldeanlage', '')], {}, dbAn([G7, G8], [OG]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).kandidaten.join() === 'a7,a8' && !p.zeilen[0].ob[0].dbId, `T4.4/7 Beispiel 4: ohne ANr, mehrere BMA im Objekt → Klärungsfall (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('BMA Geb. A', 'Brandmeldeanlage', '')], {}, dbAn([G7], [OG]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'Objekt ähnlich' && zu(p).kandidaten.join() === 'a7', `T4.4/7 Objekt ähnlich, ANr leer, eine Anlage → Klärungsfall (nicht sicher) (${JSON.stringify(zu(p))})`);
// Zeile 8: nichts davon → neu
p = kundenPlanen([H, zA('Halle', 'Brandmeldeanlage', '1009')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }]));
pruefe(zu(p).stufe === 'neu' && !zu(p).kandidaten.length && !rf(p).length && !klA(p).length && p.zeilen[0].status === 'neu', `T4.4/8 nichts davon → neu (${JSON.stringify(zu(p))})`);
// Anlagennummer „01001“ ↔ „1001“: nur ähnlich – nie allein sicher
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '01001')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1001', bez: 'BMA 1001' }]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'Anlagennummer ähnlich' && !p.zeilen[0].ob[0].dbId, `ANr 01001 ↔ 1001 bei gleichem Objekt/Typ → Klärungsfall, nicht sicher (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '01003')], {}, dbAn([W3]));
pruefe(zu(p).stufe === 'neu' && !p.zeilen[0].ob[0].dbId && !rf(p).length, `ANr 01003 ↔ 1003 bei anderem Kunden: keine Zuordnung, keine Rückfrage (${JSON.stringify(zu(p))} ${JSON.stringify(rf(p))})`);
// Doppelte ANr in der Datei: dieselbe Anlage zweimal → einmal; zwei Anlagen (verschiedene Typen) → Rückfrage
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1010'), zA('Haus A', 'Brandmeldeanlage', '1010')], {}, dbAn([]));
pruefe(p.zeilen[1].status === 'doppelt' && p.summe.anlagenNeu === 1 && !rf(p).length && hatM(p, 'warnung', /steht schon in Zeile 2/, 1), `Datei: dieselbe Anlage zweimal → einmal (${p.zeilen[1].status} ${JSON.stringify(rf(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1010'), zA('Haus A', 'Einbruchmeldeanlage', '1010')], {}, dbAn([]));
r = rf(p)[0] || {};
pruefe(p.summe.anlagenNeu === 2 && rf(p).length === 1 && r.zeile === 3 && r.vorhanden?.zeile === 2 && !r.vorhanden?.id && r.vorhanden?.typ === 'BMA' && r.importiert?.typ === 'EMA' && r.wahl === 'zusaetzlich' && (r.unterschiede || []).some(t => /Typ/.test(t)),
  `Datei: gleiche ANr, verschiedene Typen → Rückfrage (${JSON.stringify(rf(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1000'), zA('Haus A', 'Brandmeldeanlage', '1000')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }]));
pruefe(zu(p).dbId === 'a1' && p.zeilen[1].status === 'doppelt' && !rf(p).length, `Datei: vorhandene Anlage zweimal → einmal (${p.zeilen[1].status})`);
// Reihenfolge egal: BMA 1002 und EMA 1002 im selben Objekt, Bestand BMA 1002 → BMA sicher, EMA Rückfrage
for (const reihe of [[zA('Haus A', 'Brandmeldeanlage', '1002'), zA('Haus A', 'Einbruchmeldeanlage', '1002')], [zA('Haus A', 'Einbruchmeldeanlage', '1002'), zA('Haus A', 'Brandmeldeanlage', '1002')]]) {
  p = kundenPlanen([H, ...reihe], {}, dbAn([BMA2]));
  const ib = p.zeilen.findIndex(x => x.ob[0].typ === 'BMA'), ie = 1 - ib;
  pruefe(zu(p, ib).stufe === 'sicher' && zu(p, ib).dbId === 'a2' && zu(p, ie).stufe === 'neu' && rf(p).length === 1 && rf(p)[0].zeile === p.zeilen[ie].zeile && rf(p)[0].vorhanden?.id === 'a2',
    `Reihenfolge egal (BMA in Zeile ${ib + 2}): BMA sicher, EMA mit Rückfrage (${JSON.stringify([zu(p, 0), zu(p, 1), rf(p)])})`);
}
// Zwei verschiedene Zeilen passen zu einer einzigen Anlage → im Zweifel Klärung, keine Reihenfolgeabhängigkeit
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1005'), zA('Haus A', 'Brandmeldeanlage', '')], {}, dbAn([{ ...BMA5, anr: '' }]));
pruefe(zu(p, 0).stufe === 'klaerung' && zu(p, 1).stufe === 'klaerung' && !p.zeilen.some(x => x.ob[0].dbId), `zwei Zeilen, eine passende Anlage → beide Klärungsfall (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
// Eine Zeile mit mehreren Typen: nur die betroffene Anlage wird zurückgestellt
p = kundenPlanen([H, zA('Haus A', 'EMA, RWA', '1002')], {}, dbAn([BMA2]));
pruefe(zu(p, 0, 0).stufe === 'klaerung' && zu(p, 0, 1).stufe === 'neu' && p.zeilen[0].status === 'neu' && p.summe.anlagenNeu === 1 && p.summe.anlagenKlaerung === 1 && klA(p).length === 1,
  `mehrere Typen: nur die Anlage in Klärung wird zurückgestellt (${p.zeilen[0].status} ${JSON.stringify(p.summe)})`);
// Klärungsfall-Schlüssel stabil (ohne Kandidaten): weitere Bestandsanlage ändert ihn nicht
const s1 = klA(kundenPlanen([H, zA('Haus A', 'SIBE', '1004')], {}, dbAn([{ id: 'a3', objekt: 'oA', typ: 'SIBE', anr: '1003' }])))[0]?.schluessel;
const s2 = klA(kundenPlanen([H, zA('Haus A', 'SIBE', '1004')], {}, dbAn([{ id: 'a3', objekt: 'oA', typ: 'SIBE', anr: '1003' }, { id: 'a9', objekt: 'oA', typ: 'SIBE', anr: '1099' }])))[0]?.schluessel;
pruefe(!!s1 && s1 === s2 && !/a3|a9/.test(s1), `Anlagen-Klärungsfall-Schlüssel ohne Kandidaten (${s1} / ${s2})`);

// Fehlerzeile: keine Rückfrage; ANr nur ergänzt, gibt es aber bei anderem Kunden → Warnung (keine Zuordnung zu dessen Anlage)
p = kundenPlanen([H, z('Neukunde Elektro KG', '', 'Halle', { typ: 'Brandmeldeanlage', anr: '1003' })], {}, dbAn([W3]));
pruefe(p.zeilen[0].status !== 'fehler' && rf(p).length === 1 && rf(p)[0].art === 'anr_doppelt', `1.8.0: Zeile ohne Kunden-Nr. wird angelegt, doppelte ANr bei anderem Kunden → Rückfrage (${p.zeilen[0].status} ${JSON.stringify(rf(p))})`);
// Kundenänderung (Anschrift ergänzt) landet bei einer Zeile, die übernommen wird, nicht bei der zurückgestellten
p = kundenPlanen([H, zA('Haus A', 'Einbruchmeldeanlage', '1002'), zA('Lager', 'Brandmeldeanlage', '')], {}, DB({ kunden: [{ ...KM, strasse: '', plz: '', ort: '' }], objekte: [{ ...OA }], anlagen: [{ ...BMA2 }] }));
pruefe(p.zeilen[0].status === 'klaerung' && p.zeilen[1].status === 'neu' && !p.zeilen[0].kdiff.length && p.zeilen[1].kdiff.some(d => d.k === 'kadr'), `Kundenänderung bei der übernommenen Zeile (${JSON.stringify(p.zeilen.map(x => [x.status, x.kdiff.map(d => d.k)]))})`);
// Fix-Runde 1 (Review Task 3)
const OB = { id: 'oB', kunde: 'k1', name: 'Haus B', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
const A9 = { id: 'a9', objekt: 'oB', typ: 'BMA', anr: '', bez: 'BMA' };
// 2. ANr nur in der Datei, gehört im Bestand aber einer anderen Anlage: desselben Kunden → Klärungsfall; anderer Kunde → Zuordnung ohne ANr + Rückfrage
p = kundenPlanen([H, zA('Haus B', 'Brandmeldeanlage', '1000')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }, A9], [OA, OB, OW]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'Anlagennummer gehört zu anderer Anlage' && zu(p).kandidaten.join() === 'a1,a9' && !p.zeilen[0].ob[0].dbId && !p.zeilen[0].ob[0].diff.length
  && !p.nichtInListeAnlagen.some(a => a.id === 'a1' || a.id === 'a9'), `P2: ANr einer anderen Anlage desselben Kunden wird nicht ergänzt → Klärungsfall (${JSON.stringify(zu(p))} ${JSON.stringify(p.nichtInListeAnlagen.map(a => a.id))})`);
p = kundenPlanen([H, zA('Haus B', 'Brandmeldeanlage', '1003')], {}, dbAn([A9, W3], [OA, OB, OW]));
r = rf(p)[0] || {};
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a9' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'anr') && p.zeilen[0].status === 'vorhanden' && rf(p).length === 1 && r.art === 'anr_doppelt' && r.fall === 'ergaenzen'
  && r.dbId === 'a9' && r.vorhanden?.id === 'b3' && r.wahl === 'ohne_anr' && !p.nichtInListeAnlagen.some(a => a.id === 'b3'), `P2b: ANr eines anderen Kunden: Zuordnung bleibt, ANr nicht ergänzt, Rückfrage (${JSON.stringify([zu(p), p.zeilen[0].ob[0].diff, rf(p)])})`);
// 3. Kandidaten offener Klärungsfälle sind reserviert
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '01005'), zA('Haus A', 'Brandmeldeanlage', '')], {}, dbAn([BMA5]));
pruefe(zu(p, 0).stufe === 'klaerung' && zu(p, 1).stufe === 'klaerung' && zu(p, 1).grund === 'mehrere Zeilen zu einer Anlage' && zu(p, 1).kandidaten.join() === 'a5' && !p.nichtInListeAnlagen.some(a => a.id === 'a5'),
  `P1: Kandidat eines Klärungsfalls wird keiner anderen Zeile sicher zugeordnet (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
p = kundenPlanen([H, zA('Haus A', 'BMA, EMA', '1002')], {}, dbAn([{ id: 'e2', objekt: 'oA', typ: 'EMA', anr: '1002', bez: 'EMA 1002' }]));
pruefe(zu(p, 0, 0).grund === 'gleiche Anlagennummer, anderer Typ' && zu(p, 0, 1).stufe === 'klaerung' && zu(p, 0, 1).kandidaten.join() === 'e2' && !p.zeilen[0].ob[1].dbId,
  `P7: „BMA, EMA“ ANr 1002 ↔ EMA 1002: EMA nicht sicher, solange die BMA mit e2 in Klärung ist (${JSON.stringify(p.zeilen[0].ob.map(o => o.zuordnung))})`);
// 4. Hinweis Typbezeichnung in beiden Richtungen, nicht bei gleicher Schreibweise
p = kundenPlanen([H, zA('Haus A', 'Sicherheitsbeleuchtung', '1001')], {}, dbAn([{ ...SIBE1, bez: 'SIBE 1001' }]));
pruefe(zu(p).stufe === 'sicher' && (zu(p).hinweise || []).includes('Typbezeichnung anders geschrieben'), `Beispiel 1 wörtlich: Bestand „SIBE 1001“ ↔ Datei „Sicherheitsbeleuchtung“ → Hinweis (${JSON.stringify(zu(p))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1000')], {}, dbAn([{ id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }]));
pruefe((zu(p).hinweise || []).includes('Typbezeichnung anders geschrieben'), 'Bestand „BMA 1000“ ↔ Datei „Brandmeldeanlage“ → Hinweis');
p = kundenPlanen([H, zA('Haus A', 'sibe', '1001')], {}, dbAn([{ ...SIBE1, bez: 'SIBE 1001' }]));
pruefe(zu(p).stufe === 'sicher' && !(zu(p).hinweise || []).length, 'gleiche Schreibweise (normalisiert) „sibe“ ↔ „SIBE 1001“ → kein Hinweis');
// 5. Gegenstücke von Rückfragen nie „nicht in der Liste“
p = kundenPlanen([H, zA('Lager', 'Brandmeldeanlage', '1004')], {}, dbAn([BMA4]));
pruefe(rf(p).length === 1 && !p.nichtInListeAnlagen.some(a => a.id === 'a4'), `Rückfrage-Gegenstück a4 nicht in fehlend (${JSON.stringify(p.nichtInListeAnlagen.map(a => a.id))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1003')], {}, dbAn([W3]));
pruefe(rf(p).length === 1 && !p.nichtInListeAnlagen.some(a => a.id === 'b3'), `Rückfrage-Gegenstück b3 (anderer Kunde) nicht in fehlend (${JSON.stringify(p.nichtInListeAnlagen.map(a => a.id))})`);
// 6. ähnliche Anlagennummern: Hinweis (Datei untereinander, Bestand bei anderem Kunden)
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1010'), zA('Lager', 'Einbruchmeldeanlage', '01010')], {}, dbAn([]));
pruefe(!rf(p).length && hatM(p, 'info', /01010.*ähnelt.*1010.*Zeile 2/, 1), `Datei: ANr 01010 ähnelt 1010 → Hinweis (${JSON.stringify(p.zeilen[1].m)})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '01003')], {}, dbAn([W3]));
pruefe(zu(p).stufe === 'neu' && !rf(p).length && hatM(p, 'info', /Ähnliche Anlagennummer im Bestand: .*1003.*Schmidt Bau AG/), `Bestand: ANr 1003 bei anderem Kunden ähnelt 01003 → Hinweis (${JSON.stringify(p.zeilen[0].m)})`);
// Fix-Runde 2 (Review Task 3)
// 1. Zeile ohne Kundennamen, deren ANr es schon gibt: kein Absturz des ganzen Plans, nur diese Zeile ist fehlerhaft
let absturz = '';
try { p = kundenPlanen([H, ['', '', '', '', '', '', '', 'Brandmeldeanlage', 'Halle', '', '', '', '', '', '', '1003', '', ''], zA('Haus A', 'Brandmeldeanlage', '1000')], {}, dbAn([W3, { id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }])); } catch (e) { absturz = e.message; }
pruefe(!absturz && p.zeilen[0].status !== 'fehler' && hatM(p, 'warnung', /KdName/) && zu(p, 1).dbId === 'a1', `Zeile ohne Kundennamen mit vorhandener ANr: kein Absturz (${absturz})`);
absturz = '';
try { p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1010'), ['', '', '', '', '', '', '', 'Einbruchmeldeanlage', 'Halle', '', '', '', '', '', '', '1010', '', '']], {}, dbAn([])); } catch (e) { absturz = e.message; }
pruefe(!absturz && p.zeilen[1].status !== 'fehler' && p.zeilen[0].status === 'neu', `Zeile ohne Kundennamen mit ANr einer früheren Zeile: kein Absturz (${absturz})`);
// 2. P3: Anlage, die die ANr einer zurückgestellten Anlage trägt, wird nicht „nicht in der Liste“ vorgeschlagen
p = kundenPlanen([H, zA('Haus B', 'Brandmeldeanlage', '1000')], {}, dbAn([{ id: 'a9', objekt: 'oB', typ: 'BMA', anr: '2000', bez: 'BMA 2000' }, { id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }], [OA, OB, OW]));
pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'neue Anlagennummer?' && !p.nichtInListeAnlagen.some(a => a.id === 'a1' || a.id === 'a9'), `P3: ANr-Träger a1 einer zurückgestellten Anlage nicht in fehlend (${JSON.stringify(zu(p))} ${JSON.stringify(p.nichtInListeAnlagen.map(a => a.id))})`);
p = kundenPlanen([H, zA('Haus B', 'Brandmeldeanlage', '01000'), zA('Haus B', 'Brandmeldeanlage', '')], {}, dbAn([{ id: 'a9', objekt: 'oB', typ: 'BMA', anr: '', bez: 'BMA' }, { id: 'a8', objekt: 'oB', typ: 'BMA', anr: '', bez: 'BMA' }, { id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1000', bez: 'BMA 1000' }], [OA, OB, OW]));
pruefe(zu(p).stufe === 'klaerung' && !p.nichtInListeAnlagen.some(a => a.id === 'a1'), `ANr-Träger mit ähnlicher ANr (Kern gleich) einer zurückgestellten Anlage nicht in fehlend (${JSON.stringify(p.nichtInListeAnlagen.map(a => a.id))})`);
// 3. Platzhalter als ANr („-“, „/“, „—“) = keine ANr: keine Doppel-/Rückfrage-/Ähnlichkeitslogik
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '-'), zA('Lager', 'Einbruchmeldeanlage', '-'), zA('Halle', 'Brandmeldeanlage', '/'), zA('Keller', 'Brandmeldeanlage', '—')], {}, dbAn([{ ...W3, anr: '-' }]));
pruefe(!rf(p).length && !p.zeilen.some(x => x.m.some(([, t]) => /steht schon in Zeile|ähnelt|Ähnliche Anlagennummer|gibt es schon/.test(t))) && p.zeilen.every(x => x.status === 'neu' && x.ob[0].anr === '') && hatM(p, 'info', /Platzhalter/),
  `Platzhalter-ANr wie keine ANr (${JSON.stringify([rf(p), p.zeilen.map(x => [x.status, x.ob[0].anr, x.m.map(m => m[1])])])})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1005')], {}, dbAn([{ ...BMA5, anr: '-' }]));
pruefe(zu(p).stufe === 'sicher' && zu(p).dbId === 'a5', `Bestand mit Platzhalter-ANr gilt als ohne ANr (${JSON.stringify(zu(p))})`);
// ---- Task 4 (1.6.0, Spec 4.6): Kündigung je Anlage nur mit „Liste vollständig“, Reaktivierung, Sichtbarkeit (nur Testdaten)
const KW = 'Kein Wartungsvertrag';
const K1 = { id: 'a1', objekt: 'oA', typ: 'BMA', anr: '1001', bez: 'BMA 1001', vertrag: 'Basis' }, K2 = { id: 'a2', objekt: 'oA', typ: 'EMA', anr: '1002', bez: 'EMA 1002', vertrag: 'Premium' };
const K3 = { id: 'a3', objekt: 'oA', typ: 'RWA', anr: '1003', bez: 'RWA 1003', vertrag: KW, soll: [false, false, false, false], gekuendigt: { datum: '2026-01-10', datei: 'alt.xlsx', von: 'Anna Admin', vorher: { vertrag: 'Premium', soll: [false, true, false, true], intervall: 6, start: 4 } } };
const K4 = { id: 'a4', objekt: 'oA', typ: 'SIBE', anr: '1004', bez: 'SIBE 1004', vertrag: '' }, K5 = { id: 'a5', objekt: 'oA', typ: 'FSA', anr: '1005', bez: 'FSA 1005', vertrag: 'Basis', ehemalig: true };
const KB = { id: 'b1', objekt: 'oW', typ: 'BMA', anr: '2001', bez: 'BMA 2001', vertrag: 'Basis' };
const dbV = (extra = []) => dbAn([K1, K2, K3, K4, K5, KB, ...extra]);
const ids = L => (L || []).map(x => x.id).sort().join();
const R1 = [H, zA('Haus A', 'Brandmeldeanlage', '1001', { vertrag: 'Basisvertrag' })];
p = kundenPlanen(R1, {}, dbV());
pruefe(Array.isArray(p.kuendigen) && !p.kuendigen.length && p.nichtInListe === 3, `ohne „vollständig“: nichts zur Kündigung, nur gezählt (${JSON.stringify([p.kuendigen, p.nichtInListe])})`);
p = kundenPlanen(R1, { vollstaendig: true }, dbV());
pruefe(ids(p.kuendigen) === 'a2,a4,b1' && p.nichtInListe === 3, `mit „vollständig“: nur Anlagen mit Vertrag (leer zählt mit), nicht zugeordnet, nicht gekündigt, nicht ehemalig (${ids(p.kuendigen)})`);
let kE = (p.kuendigen || []).find(x => x.id === 'a2') || {}, kB = (p.kuendigen || []).find(x => x.id === 'b1') || {};
pruefe(kE.kunde === 'Müller GmbH' && kE.kundeInListe === true && kE.objekt === 'Haus A' && kE.anr === '1002' && kE.typ === 'EMA' && kE.vertrag === 'Premium' && kB.kundeInListe === false && kB.kunde === 'Schmidt Bau AG',
  `Kündigungseinträge mit Kunde, Objekt, ANr, Typ, Vertrag und Gruppe „Kunde in der Datei“ (${JSON.stringify([kE, kB])})`);
pruefe(!p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'ehemalig' || d.k === 'reaktivieren'))), 'Kündigung schreibt nie „ehemalig“ in den Plan');
// Kandidat eines Klärungsfalls (Anlage) wird nicht vorgeschlagen
p = kundenPlanen([...R1, zA('Haus A', 'Einbruchmeldeanlage', '1092')], { vollstaendig: true }, dbV());
pruefe(zu(p, 1).stufe === 'klaerung' && zu(p, 1).kandidaten.includes('a2') && !(p.kuendigen || []).some(x => x.id === 'a2') && (p.kuendigen || []).some(x => x.id === 'b1'), `Kandidat a2 eines Anlagen-Klärungsfalls nicht zur Kündigung (${JSON.stringify([zu(p, 1), ids(p.kuendigen)])})`);
// Kandidat eines Kunden-Klärungsfalls: keine seiner Anlagen wird vorgeschlagen
p = kundenPlanen([H, z('Zeppelin Technik KG', '700', 'Haus A', { ...LIN, anr: '1001' })], { vollstaendig: true }, dbV());
pruefe(kd(p).stufe === 'klaerung' && kd(p).kandidaten.includes('k1') && ids(p.kuendigen) === 'b1', `Kunden-Klärungsfall: Anlagen des Kandidaten k1 nicht zur Kündigung (${JSON.stringify([kd(p), ids(p.kuendigen)])})`);
// Zeile mit Fehler, die einer Anlage zugeordnet ist: Anlage steht in der Liste → nicht vorschlagen
p = kundenPlanen([...R1, zA('Haus A', 'Einbruchmeldeanlage', '1002', { wint: '999' })], { vollstaendig: true }, dbV());
pruefe(p.zeilen[1].status === 'fehler' && ids(p.kuendigen) === 'a4,b1' && !p.nichtInListeAnlagen.some(x => x.id === 'a2'), `Fehlerzeile mit zugeordneter Anlage a2: nicht zur Kündigung (${p.zeilen[1].status} ${ids(p.kuendigen)})`);
// Zeile, deren Anlagentyp ausgelassen wird: Anlagen im selben Objekt des Kunden nicht vorschlagen (unsicheres Gegenstück)
p = kundenPlanen([...R1, zA('Haus A', 'Videoüberwachung', '')], { vollstaendig: true, unbekannteTypen: 'auslassen' }, dbV());
pruefe(p.zeilen[1].status === 'entfaellt' && ids(p.kuendigen) === 'b1', `ausgelassener Typ: Anlagen im Objekt „Haus A“ nicht zur Kündigung (${p.zeilen[1].status} ${ids(p.kuendigen)})`);
// Reaktivierung: gekündigte Anlage taucht wieder auf → Vertrag/Intervall aus gekuendigt.vorher, keine Einzeländerungen an Vertrag/Quartalen
const rk = (p, i = 0) => p.zeilen[i].ob[0].diff.find(d => d.k === 'reaktivieren');
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003')], {}, dbV());
let rw = rk(p)?.wert || {};
pruefe(p.zeilen[0].ob[0].dbId === 'a3' && rw.vertrag === 'Premium' && JSON.stringify(rw.soll) === '[false,true,false,true]' && rw.intervall === 6 && rw.start === 4 && p.zeilen[0].status === 'geaendert' && p.summe.reaktivieren === 1
  && !p.zeilen[0].ob[0].diff.some(d => ['vertrag', 'soll', 'intervall'].includes(d.k)), `Reaktivierung aus gekuendigt.vorher (${JSON.stringify([p.zeilen[0].ob[0].diff, p.summe.reaktivieren])})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'Basisvertrag', wint: '12' })], {}, dbV());
rw = rk(p)?.wert || {};
pruefe(rw.vertrag === 'Basis' && JSON.stringify(rw.soll) === '[false,false,false,true]' && rw.intervall === 12 && !rw.start, `Reaktivierung: Vertrag und Intervall aus der Datei (${JSON.stringify(rw)})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'Basisvertrag' })], {}, dbV());
rw = rk(p)?.wert || {};
pruefe(rw.vertrag === 'Basis' && JSON.stringify(rw.soll) === '[false,true,false,true]' && rw.intervall === 6 && rw.start === 4, `Reaktivierung: Vertrag aus der Datei, Intervall aus gekuendigt.vorher (${JSON.stringify(rw)})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'ohne' })], {}, dbV());
pruefe(!rk(p), 'Datei sagt „ohne Vertrag“: keine Reaktivierung');
const K3alt = { ...K3, gekuendigt: undefined };   // „Kein Wartungsvertrag“ ohne Kündigungsvermerk (Bestand vor 1.6.0) = gekündigt
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'Premiumvertrag', wint: '3' })], {}, dbAn([K1, K3alt]));
rw = rk(p)?.wert || {};
pruefe(rw.vertrag === 'Premium' && JSON.stringify(rw.soll) === '[true,true,true,true]' && rw.intervall === 3, `Reaktivierung ohne Vermerk: Werte aus der Datei (${JSON.stringify(rw)})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003')], {}, dbAn([K1, K3alt]));
pruefe(!rk(p) && hatM(p, 'warnung', /ohne Wartungsvertrag.*Vertrag.*unbekannt/), `ohne Vertrag in Datei und Vermerk: keine Reaktivierung, Hinweis (${JSON.stringify(p.zeilen[0].m)})`);
// Hinweis, wenn der Kunde dadurch wieder sichtbar wird (nur, wenn er keine Anlage mit Vertrag mehr hat)
const KBk = { ...KB, vertrag: KW, gekuendigt: { datum: '2026-01-10', datei: 'alt.xlsx', von: 'Anna Admin', vorher: { vertrag: 'Basis', soll: [false, false, false, true], intervall: 12, start: 11 } } };
p = kundenPlanen([H, z('Schmidt Bau AG', '710', 'Werk', { ort: '31134 Hildesheim', str: 'Am Markt 5', anr: '2001' })], {}, dbAn([K1, KBk]));
pruefe(rk(p)?.wert?.vertrag === 'Basis' && hatM(p, 'info', /Schmidt Bau AG.*wieder sichtbar/) && (p.wiederSichtbar || []).join() === 'k2', `Hinweis: Kunde wird wieder sichtbar (${JSON.stringify([p.zeilen[0].m, p.wiederSichtbar])})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003')], {}, dbV());
pruefe(!hatM(p, 'info', /wieder sichtbar/) && !(p.wiederSichtbar || []).length, 'kein Hinweis, wenn der Kunde schon Anlagen mit Vertrag hat');
p = kundenPlanen([H, z('Schmidt Bau AG', '710', 'Lager', { ort: '31134 Hildesheim', str: 'Am Markt 5', anr: '2077', vertrag: 'Basisvertrag' })], {}, dbAn([K1, KBk]));
pruefe(p.zeilen[0].status === 'neu' && (p.wiederSichtbar || []).join() === 'k2', `neue Anlage mit Vertrag macht den Kunden ebenfalls wieder sichtbar (${JSON.stringify(p.wiederSichtbar)})`);
// „Ehemalig“ bleibt unverändert: ehemalige Anlage mit Vertrag → nur die bisherige Änderung „ehemalig: nein“, keine Reaktivierung
p = kundenPlanen([H, zA('Haus A', 'Feststellanlage', '1005')], {}, dbV());
pruefe(p.zeilen[0].ob[0].diff.some(d => d.k === 'ehemalig' && d.wert === false) && !rk(p) && p.summe.reaktivieren === 1, `ehemalig unverändert (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
// Fix-Runde 1 (Review Task 4)
// 1. Datei setzt den Vertrag einer Anlage mit Vertrag auf „Kein Wartungsvertrag“: Änderung als Kündigung gekennzeichnet, Warnung „ausgeblendet“
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1001', { vertrag: 'ohne' })], {}, dbV());
let dv = p.zeilen[0].ob[0].diff.find(d => d.k === 'vertrag'), ds = p.zeilen[0].ob[0].diff.find(d => d.k === 'soll');
pruefe(dv?.wert === KW && dv?.kuendigung === true && JSON.stringify(ds?.wert) === '[false,false,false,false]' && p.zeilen[0].status === 'geaendert' && hatM(p, 'warnung', /wird laut Datei gekündigt \(ausgeblendet\)/),
  `Datei „ohne“ bei Anlage mit Vertrag: Kündigung über die Datei mit Warnung (${JSON.stringify([p.zeilen[0].ob[0].diff, p.zeilen[0].m])})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'Kein Wartungsvertrag' })], {}, dbV());
pruefe(!p.zeilen[0].ob[0].diff.some(d => d.k === 'vertrag' || d.k === 'reaktivieren') && !hatM(p, 'warnung', /laut Datei gekündigt/), 'schon gekündigt + Datei „Kein Wartungsvertrag“: keine Änderung, keine Warnung');
// 3. „kein“-Erkennung einheitlich: Schreibweisen ohne Eintrag in der Auswahlliste → „Kein Wartungsvertrag“
pruefe(['Keine Wartung', 'keine', 'ohne Wartung', 'Kein Wartungsvertrag', 'ohne Vertrag', 'KEIN'].every(x => vertragZuordnen(x, DB().vertraege) === KW) && vertragZuordnen('Keine Wartung', ['Basis']) === KW && vertragZuordnen('Keinerlei Extras', DB().vertraege) === '',
  `„kein“-Schreibweisen → Kein Wartungsvertrag (${['Keine Wartung', 'keine', 'ohne Wartung'].map(x => vertragZuordnen(x, DB().vertraege))})`);
p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1077', { vertrag: 'Keine Wartung' })], {}, dbV());
pruefe(p.zeilen[0].vertrag === KW && JSON.stringify(p.zeilen[0].soll) === '[false,false,false,false]', `„Keine Wartung“ → Vertrag „Kein Wartungsvertrag“, keine Quartale (${p.zeilen[0].vertrag} ${p.zeilen[0].soll})`);
p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'keine' })], {}, dbV());
pruefe(!rk(p), '„keine“ bei gekündigter Anlage: keine Reaktivierung');
// Task 5b: aehnlichePaare liefert genau die Paare des vollständigen Paarvergleichs (aehnlichJa), in Schleifenreihenfolge, ohne Bestand↔Bestand
{
  let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, Zc = 'abcdeklmnorstu0123456789';
  const keys = [];
  for (let i = 0; i < 400; i++) {
    if (keys.length && r() < 0.35) { let k = keys[Math.floor(r() * keys.length)].split(''); const op = r(), p = Math.floor(r() * (k.length + 1)), c = Zc[Math.floor(r() * Zc.length)];
      if (op < 0.33) k.splice(p, 0, c); else if (op < 0.66) k.splice(p, 1); else k[Math.min(p, k.length - 1)] = c; keys.push(k.join('')); }
    else keys.push(Array.from({ length: Math.floor(r() * 26) }, () => Zc[Math.floor(r() * Zc.length)]).join(''));
  }
  keys.push('', '', 'abcd', 'abcd', 'kunde1', 'kunde1');
  const ohne = keys.map(() => r() < 0.3), soll = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (!(ohne[i] && ohne[j]) && aehnlichJa(keys[i], keys[j])) soll.push([i, j]);
  const ist = aehnlichePaare(keys, ohne);
  pruefe(soll.length > 20 && JSON.stringify(ist) === JSON.stringify(soll), `aehnlichePaare = vollständiger Paarvergleich (${ist.length}/${soll.length})`);
}
// Task 7: Ähnlichkeitsmeldung je Zeile gekappt (höchstens 5 Namen + „und n weitere“), Gruppenbildung unverändert
{
  const L = Array.from({ length: 8 }, (_, i) => z(`Mustermann Gebäudetechnik ${i + 1} GmbH`, String(500 + i), 'Haus ' + i, { str: 'Weg ' + (i + 1) }));
  const p7 = kundenPlanen([H, ...L], {}, DB());
  const m7 = p7.zeilen[0].m.find(([, t]) => /ähnlicher Schreibweise/.test(t))?.[1] || '';
  pruefe(p7.aehnlich.length === 1 && p7.aehnlich[0].namen.length === 8, `Gruppe ähnlicher Namen unverändert (8) (${p7.aehnlich.map(a => a.namen.length)})`);
  pruefe((m7.match(/„/g) || []).length === 6 && /und 2 weitere/.test(m7), `Meldung gekappt: 5 Namen + „und 2 weitere“ (${m7})`);
  const p8 = kundenPlanen([H, ...L.slice(0, 3)], {}, DB());
  pruefe(!/weitere/.test(p8.zeilen[0].m.find(([, t]) => /ähnlicher Schreibweise/.test(t))?.[1] || 'x weitere'), 'kleine Gruppe: alle Namen, kein „weitere“');
}
// Task 7: Kündigungsvorschlag eines Bestandskunden, der nur per Hinweis „ähnlicher Kunde“ mit einem neuen Kunden der Datei verbunden ist, wird gekennzeichnet
{
  const db7 = DB({ kunden: [{ id: 'k4', name: 'Dietrich Metallbau GmbH', nr: '7004', strasse: 'Ringstr. 4', plz: '31134', ort: 'Hildesheim' }, { id: 'k7', name: 'Ilsemann Druck GmbH', nr: '7007', strasse: 'Papierweg 1', plz: '30519', ort: 'Hannover' }],
    objekte: [{ id: 'o4', kunde: 'k4', name: 'Halle 1' }, { id: 'o7', kunde: 'k7', name: 'Druckerei' }],
    anlagen: [{ id: 'd2', objekt: 'o4', typ: 'EMA', anr: '7101', vertrag: 'Premium' }, { id: 'g1', objekt: 'o7', typ: 'BMA', anr: '8200', vertrag: 'Basis' }] });
  const p9 = kundenPlanen([H, z('Dietrich Metallbau GmbH & Co. KG', '7020', 'Halle Neu', { ort: '30419 Hannover', str: 'Industrieweg 12', anr: '9200' })], { vollstaendig: true }, db7);
  const d2 = p9.kuendigen.find(a => a.id === 'd2'), g1 = p9.kuendigen.find(a => a.id === 'g1');
  pruefe(d2 && JSON.stringify(d2.aehnlich) === JSON.stringify(['Dietrich Metallbau GmbH & Co. KG']) && g1 && !(g1.aehnlich || []).length, `Kündigungsliste: „ähnlicher Kunde“ gekennzeichnet (${JSON.stringify(p9.kuendigen)})`);
}
// Task 9 (Simulator-Befunde, je Befund ein Einzeltest)
// B1: Kündigung laut Datei mit Wt-Intervall – gekündigte Anlage bekommt keine Wartungsquartale (Wiederholung ändert nichts; Spec 4.6: gekündigt = soll aus)
{
  p = kundenPlanen([H, zA('Haus A', 'RWA', '1003', { vertrag: 'Kein Wartungsvertrag', wint: '12' })], {}, dbV());
  pruefe(!p.zeilen[0].ob[0].diff.some(d => d.k === 'soll'), `B1 schon gekündigt + Datei „Kein Wartungsvertrag“ mit Intervall: keine Quartale (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
  p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1001', { vertrag: 'ohne', wint: '6' })], {}, dbV());
  const ds1 = p.zeilen[0].ob[0].diff.find(d => d.k === 'soll');
  pruefe(p.zeilen[0].ob[0].diff.some(d => d.kuendigung) && (!ds1 || JSON.stringify(ds1.wert) === '[false,false,false,false]'), `B1 Kündigung laut Datei mit Intervall: Quartale aus (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
  p = kundenPlanen([H, z('Neu Kunde GmbH', '990', 'Werk', { vertrag: 'Kein Wartungsvertrag', wint: '12', anr: '9901' })], {}, DB());
  pruefe(JSON.stringify(p.zeilen[0].soll) === '[false,false,false,false]', `B1 neue Anlage ohne Wartungsvertrag mit Intervall: Quartale aus (${JSON.stringify(p.zeilen[0].soll)})`);
}
// B2: Objektbezeichnung wird nicht umbenannt, wenn Zeilen desselben Objekts verschieden schreiben (sonst wechselt sie bei jeder Wiederholung)
{
  const OG = { id: 'oG', kunde: 'k1', name: 'Gebäude A', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  const AG = [{ id: 'g1', objekt: 'oG', typ: 'BMA', anr: '3001' }, { id: 'g2', objekt: 'oG', typ: 'EMA', anr: '3002' }];
  p = kundenPlanen([H, zA('Geb. A', 'Brandmeldeanlage', '3001'), zA('Gebäude A', 'Einbruchmeldeanlage', '3002')], {}, dbAn(AG, [OG]));
  pruefe(p.zeilen[0].ob[0].dbId === 'g1' && p.zeilen[1].ob[0].dbId === 'g2' && !p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname'))), `B2 verschiedene Schreibweisen eines Objekts: keine Umbenennung (${JSON.stringify(p.zeilen.map(x => x.ob[0].diff))})`);
  p = kundenPlanen([H, zA('Gebäude A', 'Einbruchmeldeanlage', '3002'), zA('Geb. A', 'Brandmeldeanlage', '3001')], {}, dbAn(AG, [OG]));
  pruefe(!p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname'))), 'B2 andere Reihenfolge: keine Umbenennung');
  p = kundenPlanen([H, zA('Geb. A', 'Brandmeldeanlage', '3001'), zA('Geb. A', 'Einbruchmeldeanlage', '3002')], {}, dbAn(AG, [OG]));
  pruefe(!p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname'))), `B2 alle Zeilen einig auf Abkürzung „Geb. A“: keine Umbenennung (Fix-Runde 2: Schreibvariante benennt nie um) (${JSON.stringify(p.zeilen.map(x => x.ob[0].diff))})`);
}
// B3: unplausible Kunden-Nr. einer Fehlerzeile wird nicht als weitere Kunden-Nr. übernommen
{
  p = kundenPlanen([H, zA('Haus A', 'Brandmeldeanlage', '1001'), z('Müller GmbH', '700#!', 'Haus A', { ...LIN, typ: 'Einbruchmeldeanlage', anr: '1002' })], {}, dbV());
  pruefe(p.zeilen[1].status === 'fehler' && !p.zeilen[0].kdiff.some(d => d.k === 'nrs') && !(p.zeilen[0].nrs || []).includes('700#!'), `B3 Kunden-Nr. „700#!“ der Fehlerzeile nicht übernommen (${JSON.stringify([p.zeilen[0].kdiff, p.zeilen[0].nrs])})`);
}
// B4: gleicher Name, verschiedene Kunden-Nrn. und widersprüchliche Anschriften in derselben Datei = verschiedene Firmen (Spec 4.3, „zwei Elektro Müller GmbH“)
{
  const HAN = { str: 'Hauptstraße 3', ort: '30159 Hannover' }, GOE = { str: 'Lange Straße 9', ort: '37073 Göttingen' };
  p = kundenPlanen([H, z('Elektro Möller GmbH', '501', 'Werk', { ...HAN, anr: '5101' }), z('Elektro Möller GmbH', '502', 'Halle', { ...GOE, anr: '5201' }), z('Elektro Möller GmbH', '501', 'Lager', { ...HAN, anr: '5102' })], {}, DB());
  pruefe(p.summe.kundenNeu === 2 && p.zeilen[0].gk === p.zeilen[2].gk && p.zeilen[0].gk !== p.zeilen[1].gk && p.zeilen.every(x => x.status === 'neu') && !p.konflikte.length,
    `B4 zwei neue Firmen gleichen Namens getrennt (${JSON.stringify([p.summe.kundenNeu, p.zeilen.map(x => [x.gk, x.status, x.nrs]), p.konflikte])})`);
  const dbT = DB({ kunden: [{ id: 'm1', name: 'Elektro Möller GmbH', nr: '501', strasse: 'Hauptstraße 3', plz: '30159', ort: 'Hannover' }, { id: 'm2', name: 'Elektro Möller GmbH', nr: '502', strasse: 'Lange Straße 9', plz: '37073', ort: 'Göttingen' }] });
  p = kundenPlanen([H, z('Elektro Möller GmbH', '501', 'Werk', { ...HAN, anr: '5101' }), z('Elektro Möller GmbH', '502', 'Halle', { ...GOE, anr: '5201' })], {}, dbT);
  pruefe(kd(p, 0).stufe === 'sicher' && kd(p, 0).dbId === 'm1' && kd(p, 1).stufe === 'sicher' && kd(p, 1).dbId === 'm2' && !p.zeilen.some(x => x.kdiff.some(d => d.k === 'nrs')),
    `B4 zwei Bestandsfirmen gleichen Namens je sicher erkannt, keine fremde Nr. (${JSON.stringify(p.zeilen.map(x => [x.kunde, x.kdiff]))})`);
  p = kundenPlanen([H, z('Elektro Möller GmbH', '501', 'Werk', { ...HAN, anr: '5101' }), z('Elektro Möller GmbH', '503', 'Halle', { ...HAN, anr: '5301' })], {}, DB());
  pruefe(p.summe.kundenNeu === 1 && p.zeilen[0].gk === p.zeilen[1].gk && (p.zeilen[0].nrs || []).length === 2, `B4 gleicher Name, gleiche Anschrift, zwei Nrn.: ein Kunde mit mehreren Nrn. (${JSON.stringify(p.zeilen.map(x => [x.gk, x.nrs]))})`);
}
// B6: Umbenennung eines Bestandskunden (gleiche Kunden-Nr.) im selben Import gilt schon für die Namenssuche anderer Kunden der Datei –
// sonst findet erst die Wiederholung den umbenannten Kunden als möglichen Kandidaten (neuer Klärungsfall bei unveränderter Datei)
{
  const dbU = DB({ kunden: [{ id: 'u1', name: 'Hazrrand Lebensmittel OHG', nr: '32331', strasse: 'Bahnhofstraße 25', plz: '37081', ort: 'Göttingen' }, { id: 'u2', name: 'Hartmann Lebensmittel KG', nr: '10533', strasse: 'Mühlenweg 21', plz: '38106', ort: 'Braunschweig' }] });
  const rU = [H, z('Harzrand Lebensmittel OHG', '32331', 'Lager', { str: 'Bahnhofstraße 25', ort: '37081 Göttingen', anr: '7701' }), z('Hartmann Lebensmittel KG', '', 'Halle', { str: 'Mühlenweg 21', ort: '38106 Braunschweig', anr: '7702' })];
  p = kundenPlanen(rU, {}, dbU);
  const nachher = DB({ kunden: dbU.kunden.map(k => k.id === 'u1' ? { ...k, name: 'Harzrand Lebensmittel OHG' } : k) }), p2 = kundenPlanen(rU, {}, nachher);
  pruefe(kd(p, 0).dbId === 'u1' && p.zeilen[0].umbenannt && JSON.stringify(kd(p, 1)) === JSON.stringify(kd(p2, 1)) && kd(p, 1).stufe === 'sicher' && kd(p, 1).dbId === 'u2',   // Fix-Runde 1: Kandidat mit anderer Anschrift stuft nicht herab
    `B6 Namenssuche mit dem Namen nach der Umbenennung (${JSON.stringify([kd(p, 1), kd(p2, 1)])})`);
}
// B7: keine Umbenennung des Objekts, solange eine Zeile der Datei ein Klärungsfall in diesem Objekt ist oder eine neue Anlage dort anlegt
{
  const O2 = { id: 'o2', kunde: 'k1', name: 'Haus 2', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  const A2 = [{ id: 'h1', objekt: 'o2', typ: 'BMA', anr: '4001' }, { id: 'h2', objekt: 'o2', typ: 'EMA', anr: '' }];
  p = kundenPlanen([H, zA('Hs. 2', 'Brandmeldeanlage', '4001'), zA('Hs. 2', 'Einbruchmeldeanlage', '')], {}, dbAn(A2, [O2]));
  pruefe(zu(p, 1).stufe === 'klaerung' && !p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname'))), `B7 Klärungsfall im Objekt: keine Umbenennung (${JSON.stringify([zu(p, 1), p.zeilen[0].ob[0].diff])})`);
  p = kundenPlanen([H, zA('Hs. 2', 'Brandmeldeanlage', '4001'), zA('Haus 2', 'Sicherheitsbeleuchtung', '')], {}, dbAn(A2, [O2]));
  pruefe(p.zeilen[1].ob[0].imObjekt && !p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname'))), `B7 neue Anlage im Objekt unter bisherigem Namen: keine Umbenennung (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
}
// B8: neue Anlage in einem vorhandenen Objekt: leere Objektanschrift und Zone werden ergänzt (abwählbar), vorhandene Anschrift bleibt
{
  const O3 = { id: 'o3', kunde: 'k1', name: 'Haus 3', strasse: '', plz: '', ort: '', zone: '' };
  p = kundenPlanen([H, zA('Haus 3', 'Einbruchmeldeanlage', '4102', { sstr: 'Weg 9', sort: '30159 Hannover', zone: '4' })], {}, dbAn([{ id: 'i1', objekt: 'o3', typ: 'BMA', anr: '4101' }], [O3]));
  const d8 = p.zeilen[0].ob[0].diff;
  pruefe(p.zeilen[0].ob[0].imObjekt && !p.zeilen[0].ob[0].vorhanden && d8.some(d => d.k === 'oadr' && d.ziel === 'objekt' && d.art === 'ergaenzt' && d.wert.strasse === 'Weg 9') && d8.some(d => d.k === 'zone' && d.wert === '4') && p.summe.anlagenGeaendert === 0 && p.summe.anlagenNeu === 1,
    `B8 Objektangaben bei neuer Anlage im vorhandenen Objekt ergänzt (${JSON.stringify([d8, p.summe.anlagenGeaendert])})`);
  p = kundenPlanen([H, zA('Haus 3', 'Einbruchmeldeanlage', '4102', { sstr: 'Ring 1', sort: '30159 Hannover' })], {}, dbAn([{ id: 'i1', objekt: 'o3', typ: 'BMA', anr: '4101' }], [{ ...O3, strasse: 'Weg 9', plz: '30159', ort: 'Hannover' }]));
  pruefe(!p.zeilen[0].ob[0].diff.some(d => d.k === 'oadr') && p.zeilen[0].ob[0].objektNeu && hatM(p, 'warnung', /weiteres Objekt/), `B8/F3 vorhandene Objektanschrift bleibt; anderer Standort → weiteres Objekt (${JSON.stringify(p.zeilen[0].m)})`);
}
// B7c: keine Umbenennung auf den Namen eines anderen Objekts desselben Kunden (danach wären zwei Objekte gleich benannt; die Wiederholung fände beide)
{
  const O4 = { id: 'o4', kunde: 'k1', name: 'Tiefgarage', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, O5 = { id: 'o5', kunde: 'k1', name: 'TG', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('TG', 'Brandmeldeanlage', '4201')], {}, dbAn([{ id: 't1', objekt: 'o4', typ: 'BMA', anr: '4201' }, { id: 't2', objekt: 'o5', typ: 'RWA', anr: '' }], [O4, O5]));
  pruefe(p.zeilen[0].ob[0].dbId === 't1' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'oname'), `B7c Umbenennung auf vorhandenen Objektnamen unterbleibt (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
}
// B4b: Zeilen ohne Kunden-Nr. mit widersprüchlicher Anschrift gehören nicht zur Firma gleichen Namens mit Nr. (Zwilling ohne Nr. in der Datei)
{
  const HAN = { str: 'Hauptstraße 3', ort: '30159 Hannover' }, GOE = { str: 'Lange Straße 9', ort: '37073 Göttingen' };
  const dbT = DB({ kunden: [{ id: 'm1', name: 'Elektro Möller GmbH', nr: '501', strasse: 'Hauptstraße 3', plz: '30159', ort: 'Hannover' }, { id: 'm2', name: 'Elektro Möller GmbH', nr: '502', strasse: 'Lange Straße 9', plz: '37073', ort: 'Göttingen' }] });
  p = kundenPlanen([H, z('ELEKTRO MÖLLER GMBH', '501', 'Werk', { ...HAN, anr: '5101' }), z('Elektro Möller GmbH', '', 'Halle', { ...GOE, anr: '5201' }), z('Elektro Möller GmbH', '', 'Lager', { str: '', ort: '', anr: '5102' })], { vollstaendig: true }, dbT);
  pruefe(kd(p, 0).stufe === 'sicher' && kd(p, 0).dbId === 'm1' && p.zeilen[0].gk !== p.zeilen[1].gk && kd(p, 1).kandidaten.includes('m2') && kd(p, 1).stufe !== 'neu',
    `B4b Zeile ohne Nr. mit anderer Anschrift: eigene Gruppe (${JSON.stringify(p.zeilen.map(x => [x.gk, x.kunde]))})`);
  // B4c (Simulator-Befund nach B4b, Seed 3): Zeile ohne Nr. und ohne Anschrift ist bei zwei Firmen gleichen Namens nicht zuzuordnen – nie zur Firma mit Nr.
  pruefe(p.zeilen[2].gk !== p.zeilen[0].gk && p.zeilen[2].gk !== p.zeilen[1].gk && kd(p, 2).stufe !== 'sicher' && p.zeilen[2].kundeDb !== 'm1',
    `B4c Zeile ohne Nr. und Anschrift: eigene Gruppe, nicht sicher (${JSON.stringify(p.zeilen[2].kunde)})`);
}
// B11: Fehlerzeile ohne Kundennamen, aber mit Kunden-Nr., Objekt und Typ: die erkennbar zugehörige Anlage wird nicht zur Kündigung vorgeschlagen
{
  p = kundenPlanen([...R1, z('', '700', 'Haus A', { ...LIN, typ: 'Einbruchmeldeanlage', anr: '' })], { vollstaendig: true }, dbV());
  pruefe(p.zeilen[1].status !== 'fehler' && !p.kuendigen.some(x => x.id === 'a2') && p.kuendigen.some(x => x.id === 'b1'), `B11 Zeile ohne Namen mit Kunden-Nr.: Anlage a2 nicht zur Kündigung (${ids(p.kuendigen)})`);
  p = kundenPlanen([...R1, z('', '700', 'Hs. A', { ...LIN, typ: 'Einbruchmeldeanlage', anr: '' })], { vollstaendig: true }, dbV());
  pruefe(p.zeilen[1].status !== 'fehler' && !p.kuendigen.some(x => x.id === 'a2'), `B11 auch bei abgekürzter Objektbezeichnung („Hs. A“) (${ids(p.kuendigen)})`);
}
// B6b: Ergänzung der leeren Anschrift eines Bestandskunden (gleiche Kunden-Nr.) im selben Import gilt schon für die Namenssuche anderer Kunden der Datei
{
  const dbU = DB({ kunden: [{ id: 'u1', name: 'Auental Holzbau GmbH', nr: '100', strasse: '', plz: '', ort: '' }] });
  const rU = [H, z('Auental Holzbau GmbH', '100', 'Werk', { str: 'Hauptstraße 1', ort: '30159 Hannover', anr: '8801' }), z('Auental Holzbau GmbH & Co. KG', '200', 'Halle', { str: 'Lange Straße 9', ort: '37073 Göttingen', anr: '8802' })];
  p = kundenPlanen(rU, {}, dbU);
  const p2 = kundenPlanen(rU, {}, DB({ kunden: [{ id: 'u1', name: 'Auental Holzbau GmbH', nr: '100', strasse: 'Hauptstraße 1', plz: '30159', ort: 'Hannover' }] }));
  pruefe(p.zeilen[0].kdiff.some(d => d.k === 'kadr') && JSON.stringify(kd(p, 1)) === JSON.stringify(kd(p2, 1)) && kd(p, 1).stufe === 'neu', `B6b Namenssuche mit der ergänzten Anschrift (${JSON.stringify([kd(p, 1), kd(p2, 1)])})`);
}
// C2 (Simulator-Befund Seed 102 groß): Objekt nur ähnlich geschrieben („TG“ ↔ „Tiefgarage“) und Standort widerspricht, kein anderes Objekt passt:
// nicht stillschweigend neue Anlage (Doppel), sondern Klärungsfall „Objekt ähnlich“; mit gleicher ANr nie automatisch zugeordnet (Rückfrage wie bisher)
{
  const OT = { id: 'oT', kunde: 'k1', name: 'Tiefgarage', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('TG', 'RWA-Anlage', '', { sstr: 'Gewerbering 40b', sort: '30159 Hannover' })], {}, dbAn([{ id: 'r1', objekt: 'oT', typ: 'RWA', anr: '' }], [OT]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'Objekt ähnlich' && zu(p).kandidaten.join() === 'r1', `C2 ähnliches Objekt mit anderem Standort, ohne ANr → Klärungsfall (${JSON.stringify(zu(p))})`);
  p = kundenPlanen([H, zA('TG', 'RWA-Anlage', '7301', { sstr: 'Gewerbering 40b', sort: '30159 Hannover' })], {}, dbAn([{ id: 'r1', objekt: 'oT', typ: 'RWA', anr: '7301' }], [OT]));
  pruefe(!p.zeilen[0].ob[0].dbId && (zu(p).stufe === 'klaerung' || p.zeilen[0].ob[0].rueckfrage), `C2 mit gleicher ANr: nie automatisch (${JSON.stringify([zu(p), p.zeilen[0].ob[0].rueckfrage])})`);
  p = kundenPlanen([H, zA('TG', 'RWA-Anlage', '', { sstr: 'Gewerbering 40b', sort: '30159 Hannover' })], {}, dbAn([{ id: 'r1', objekt: 'oT', typ: 'RWA', anr: '' }, { id: 'r2', objekt: 'oG', typ: 'RWA', anr: '' }], [OT, { id: 'oG', kunde: 'k1', name: 'TG', strasse: 'Gewerbering 40b', plz: '30159', ort: 'Hannover' }]));
  pruefe(zu(p).stufe === 'sicher' && p.zeilen[0].ob[0].dbId === 'r2', `C2 passendes Objekt vorhanden: dieses (${JSON.stringify(zu(p))})`);
}
// C2b (Simulator-Befund Seed 102 groß, Liste 2): passendes Objekt ohne Anlage dieses Typs, aber ein ähnlich benanntes Objekt mit anderem Standort hat sie
// (ohne ANr) → Klärungsfall statt zweiter Anlage
{
  const OC = { id: 'oC', kunde: 'k1', name: 'Gebäude C', strasse: 'Gartenstraße 17b', plz: '21680', ort: 'Stade' }, OD = { id: 'oD', kunde: 'k1', name: 'Geb. C', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('Gebäude C', 'Sicherheitsbeleuchtung', '49852', { sstr: 'Gartenstraße 17b', sort: '21680 Stade' })], {}, dbAn([{ id: 'c1', objekt: 'oC', typ: 'BMA', anr: '1' }, { id: 's1', objekt: 'oD', typ: 'SIBE', anr: '' }], [OC, OD]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).kandidaten.join() === 's1', `C2b Rückfall auf ähnliches Objekt mit anderem Standort → Klärungsfall (${JSON.stringify(zu(p))})`);
  p = kundenPlanen([H, zA('Gebäude C', 'Sicherheitsbeleuchtung', '49852', { sstr: 'Gartenstraße 17b', sort: '21680 Stade' })], {}, dbAn([{ id: 'c1', objekt: 'oC', typ: 'BMA', anr: '1' }, { id: 's1', objekt: 'oD', typ: 'SIBE', anr: '777' }], [OC, OD]));
  pruefe(zu(p).stufe === 'neu', `C2b andere ANr im Rückfall-Objekt: neue Anlage (${JSON.stringify(zu(p))})`);
}
// Fix-Runde 1 (Review Task 9, Punkt 1): gleiche ANr bei einem Objekt mit anderem Standort ist „ANr gleich bei anderem Objekt“ (Spec 4.4) –
// nie automatisch zugeordnet (Rückfrage oder Klärungsfall), auch wenn das Objekt gleich oder ähnlich heißt und ein anderes Objekt zum Standort passt
{
  const O1 = { id: 'o1', kunde: 'k1', name: 'Haus 1', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, A12 = [{ id: 'a1', objekt: 'o1', typ: 'BMA', anr: '100' }, { id: 'a2', objekt: 'o2', typ: 'EMA', anr: '200' }];
  const rP = zA('Haus 1', 'Brandmeldeanlage', '100', { sstr: 'Am Markt 5', sort: '31134 Hildesheim' });
  for (const [t, o2] of [['P1 zwei Objekte „Haus 1“', { id: 'o2', kunde: 'k1', name: 'Haus 1', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' }], ['P2 „Haus 1“ und „Hs. 1“', { id: 'o2', kunde: 'k1', name: 'Hs. 1', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' }]]) {
    p = kundenPlanen([H, rP], {}, dbAn(A12, [O1, o2]));
    pruefe(!p.zeilen[0].ob[0].dbId && (p.zeilen[0].ob[0].rueckfrage || zu(p).stufe === 'klaerung'), `${t}: gleiche ANr bei Objekt mit anderem Standort nie automatisch (${JSON.stringify([zu(p), p.zeilen[0].ob[0].rueckfrage])})`);
  }
}
// Fix-Runde 1 (Review Task 9, Punkt 2): Name und Anschrift gleich = sicher; ein weiterer Kandidat mit widersprechender Anschrift (anderer Kunde, Tabelle 4.3)
// macht daraus keinen Klärungsfall (sonst kippt die Zuordnung, sobald der Import einen solchen Kunden angelegt hat)
{
  const ku = [{ id: 'u1', name: 'Gebäudetechnik Kuhlmann UG', nr: '20100', strasse: 'Am Markt 5', plz: '38640', ort: 'Goslar' }, { id: 'u2', name: 'Gebäudetechnik Kuhlmann OHG', nr: '41831', strasse: 'Weg 7', plz: '30159', ort: 'Hannover' }];
  p = kundenPlanen([H, z('Gebäudetechnik Kuhlmann UG', '', 'Halle', { str: 'Am Markt 5', ort: '38640 Goslar', anr: '9101' })], {}, DB({ kunden: ku }));
  pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'u1', `Name+Anschrift gleich bleibt sicher trotz Kandidat mit anderer Anschrift (${JSON.stringify(kd(p))})`);
  p = kundenPlanen([H, z('Gebäudetechnik Kuhlmann UG', '', 'Halle', { str: 'Am Markt 5', ort: '38640 Goslar', anr: '9101' })], {}, DB({ kunden: [ku[0], { ...ku[1], strasse: 'Am Markt 5', plz: '38640', ort: 'Goslar' }] }));
  pruefe(kd(p).stufe === 'klaerung', `aber zweiter Kandidat mit gleicher Anschrift: Klärungsfall (${JSON.stringify(kd(p))})`);
}
// Fix-Runde 1 (Punkt 3): abgeleitete Objektanschrift ist kein Standortwiderspruch bei der Anlagenerkennung
{
  const OA = { id: 'oA2', kunde: 'k1', name: 'Tiefgarage', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover', adresseVomKunden: true };
  p = kundenPlanen([H, zA('TG', 'RWA-Anlage', '', { sstr: 'Gewerbering 40b', sort: '30159 Hannover' })], {}, dbAn([{ id: 'r9', objekt: 'oA2', typ: 'RWA', anr: '' }], [OA]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'Objekt ähnlich' && zu(p).kandidaten.join() === 'r9', `abgeleitete Anschrift: Objekt ähnlich, kein Konflikt (${JSON.stringify(zu(p))})`);
  p = kundenPlanen([H, zA('Tiefgarage', 'RWA-Anlage', '', { sstr: 'Gewerbering 40b', sort: '30159 Hannover' })], {}, dbAn([{ id: 'r9', objekt: 'oA2', typ: 'RWA', anr: '' }, { id: 'x9', objekt: 'oX', typ: 'SIBE', anr: '' }], [OA, { id: 'oX', kunde: 'k1', name: 'TG', strasse: 'Gewerbering 40b', plz: '30159', ort: 'Hannover' }]));
  pruefe(p.zeilen[0].ob[0].dbId === 'r9', `abgeleitete Anschrift zählt nicht gegen das gleichnamige Objekt (${JSON.stringify(zu(p))})`);
}
// Fix-Runde 1 (Klasse „Kunden-Nr. einer anderen Firma in einer Zeile“): eine Nr., die in derselben Datei zu einem anderen Kundennamen oder im Bestand zu einem
// anderen Kunden gehört, wird nicht als weitere Kunden-Nr. (bzw. Kunden-Nr. der Anlage) übernommen
{
  const dbF = DB({ kunden: [{ id: 'b1', name: 'Bergkamp Verwaltung OHG', nr: '200', strasse: 'Weg 2', plz: '30159', ort: 'Hannover' }], objekte: [{ id: 'ob', kunde: 'b1', name: 'Werk' }], anlagen: [{ id: 'x1', objekt: 'ob', typ: 'BMA', anr: '2001', knr: '200' }, { id: 'x2', objekt: 'ob', typ: 'EMA', anr: '2002', knr: '200' }] });
  const BW = { str: 'Weg 2', ort: '30159 Hannover' };
  p = kundenPlanen([H, z('Bergkamp Verwaltung OHG', '200', 'Werk', { ...BW, anr: '2001' }), z('Bergkamp Verwaltung OHG', '300', 'Werk', { ...BW, typ: 'Einbruchmeldeanlage', anr: '2002' }), z('Harzrand Technik GmbH', '300', 'Halle', { str: 'Ring 9', ort: '37073 Göttingen', anr: '3001' })], {}, dbF);
  pruefe(kd(p, 0).dbId === 'b1' && !p.zeilen.some(x => x.kdiff.some(d => d.k === 'nrs')) && !p.zeilen[1].ob[0].diff.some(d => d.k === 'knr'), `Nr. 300 gehört in der Datei zu „Harzrand Technik“: nicht bei Bergkamp übernommen (${JSON.stringify(p.zeilen.slice(0, 2).map(x => [x.kunde.stufe, x.kdiff, x.ob[0].diff]))})`);
}
// Fix-Runde 1 (Klasse „gleichnamige Objekte mit gleicher ANr“, Seeds 9/10/18): gleichnamiges Objekt mit widersprechendem Standort wird (Spec 4.7) nur dann
// trotzdem zugeordnet, wenn nicht eine andere Zeile derselben Datei dasselbe Objekt mit passendem Standort nennt – dann sind es zwei Objekte → Rückfrage
{
  const O1 = { id: 'o1', kunde: 'k1', name: 'Haus 4', strasse: 'Birkenallee 27c', plz: '30890', ort: 'Barsinghausen' }, A1 = [{ id: 'a1', objekt: 'o1', typ: 'BMA', anr: '82394' }];
  const rG = zA('Haus 4', 'Brandmeldeanlage', '82394', { sstr: 'Gartenstraße 32', sort: '31515 Wunstorf' }), rB = zA('Haus 4', 'Brandmeldeanlage', '082394', { sstr: 'Birkenallee 27c', sort: '30890 Barsinghausen' });
  p = kundenPlanen([H, rG, rB], {}, dbAn(A1, [O1]));
  pruefe(p.zeilen[0].ob[0].dbId !== 'a1', `andere Zeile nennt das Objekt mit passendem Standort: keine Zuordnung (${JSON.stringify([zu(p, 0), p.zeilen[0].ob[0].rueckfrage])})`);
  p = kundenPlanen([H, rG], {}, dbAn(A1, [O1]));
  pruefe(!p.zeilen[0].ob[0].dbId && !!p.zeilen[0].ob[0].rueckfrage, `einzelne Zeile, ANr gleich, Standort widerspricht: Rückfrage (Runde-3-Ruling 2 statt Spec 4.7) (${JSON.stringify(zu(p))})`);
}
// Fix-Runde 1: (a) keine Umbenennung auf eine gemerkte Schreibweise (Alias) des Objekts; (b) Objekt ähnlich, Typ gleich, ANr verschieden → Klärungsfall „neue Anlagennummer?“
{
  const OA = { id: 'oa', kunde: 'k1', name: 'Gebäude C', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover', aliase: ['Geb. C'] };
  p = kundenPlanen([H, zA('Geb. C', 'Brandmeldeanlage', '5001')], {}, dbAn([{ id: 'g1', objekt: 'oa', typ: 'BMA', anr: '5001' }], [OA]));
  pruefe(p.zeilen[0].ob[0].dbId === 'g1' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'oname'), `(a) Alias: keine Umbenennung (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
  p = kundenPlanen([H, zA('Geb. C', 'Brandmeldeanlage', '50014')], {}, dbAn([{ id: 'g1', objekt: 'oa', typ: 'BMA', anr: '5001' }], [{ ...OA, aliase: [] }]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'neue Anlagennummer?' && zu(p).kandidaten.join() === 'g1', `(b) Objekt ähnlich + andere ANr → Klärungsfall (${JSON.stringify(zu(p))})`);
}
// Fix-Runde 2, Ruling A: mehrere gleichnamige Objekte des Kunden – nur der Standort entscheidet; ohne Standort oder nicht eindeutig → Klärungsfall
// „mehrere mögliche Objekte“ (auch bei ANr-Treffer), nie automatisch (Spec 4.4 „im Zweifel Klärung“)
{
  const H1 = { id: 'h1', kunde: 'k1', name: 'Haus 1', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, H2 = { id: 'h2', kunde: 'k1', name: 'Haus 1', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' };
  const AA = [{ id: 'x1', objekt: 'h1', typ: 'BMA', anr: '100' }, { id: 'x2', objekt: 'h2', typ: 'BMA', anr: '100' }];
  const AU = [{ id: 'x1', objekt: 'h1', typ: 'BMA', anr: '100' }, { id: 'x2', objekt: 'h2', typ: 'BMA', anr: '200' }];
  const AL = [{ id: 'x1', objekt: 'h1', typ: 'BMA', anr: '' }, { id: 'x2', objekt: 'h2', typ: 'BMA', anr: '' }];
  // ohne Standort, gleiche ANr in beiden Objekten
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100')], {}, dbAn(AA, [H1, H2]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Objekte' && zu(p).kandidaten.join() === 'x1,x2', `A ohne Standort, ANr in beiden gleichnamigen Objekten → Klärungsfall (${JSON.stringify(zu(p))})`);
  // ohne Standort, ANr nur in einem der gleichnamigen Objekte: trotzdem nicht sicher (Standort bestimmt das Objekt nicht)
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100')], {}, dbAn(AU, [H1, H2]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Objekte' && !p.zeilen[0].ob[0].dbId, `A ohne Standort, ANr nur in einem gleichnamigen Objekt → Klärungsfall (${JSON.stringify(zu(p))})`);
  // ohne Standort und ohne ANr
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '')], {}, dbAn(AL, [H1, H2]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Objekte' && zu(p).kandidaten.join() === 'x1,x2', `A ohne Standort, ohne ANr → Klärungsfall (${JSON.stringify(zu(p))})`);
  // Standort bestimmt genau eines der Objekte → sicher in diesem
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100', { sstr: 'Am Markt 5', sort: '31134 Hildesheim' })], {}, dbAn(AA, [H1, H2]));
  pruefe(zu(p).stufe === 'sicher' && p.zeilen[0].ob[0].dbId === 'x2', `A Standort bestimmt das Objekt eindeutig → sicher (${JSON.stringify(zu(p))})`);
  // Standort passt zu keinem der gleichnamigen Objekte → nie automatisch
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100', { sstr: 'Gartenstraße 9', sort: '21680 Stade' })], {}, dbAn(AA, [H1, H2]));
  pruefe(!p.zeilen[0].ob[0].dbId && (zu(p).stufe === 'klaerung' || p.zeilen[0].ob[0].rueckfrage), `A Standort passt zu keinem gleichnamigen Objekt → nie automatisch (${JSON.stringify([zu(p), p.zeilen[0].ob[0].rueckfrage])})`);
  // zweites Objekt mit abgeleiteter Anschrift (unbelegt): Standort bestimmt nicht eindeutig → Klärungsfall
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100', { sstr: 'Am Markt 5', sort: '31134 Hildesheim' })], {}, dbAn(AA, [{ ...H1, adresseVomKunden: true }, H2]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Objekte', `A anderes gleichnamiges Objekt mit abgeleiteter Anschrift → Klärungsfall (${JSON.stringify(zu(p))})`);
  // abgeleitete Anschrift, aber eine andere Zeile derselben Datei nennt einen zweiten Standort, den kein Objekt mit eigener Anschrift hat: der gehört dem
  // abgeleiteten Objekt – damit bestimmt der Standort eindeutig (sonst entschiede die Wiederholung anders, Simulator Seed 9 zufällig)
  const HS = { sstr: 'Lindenweg 3', sort: '30161 Hannover' }, AM = { sstr: 'Am Markt 5', sort: '31134 Hildesheim' };
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100', HS), zA('Haus 1', 'Brandmeldeanlage', '100', AM)], {}, dbAn(AA, [H1, { ...H2, strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover', adresseVomKunden: true }]));
  pruefe(p.zeilen[0].ob[0].dbId === 'x1' && p.zeilen[1].ob[0].dbId === 'x2', `A abgeleitetes Objekt, zweiter Standort in der Datei: beide eindeutig (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  // ein gleichnamiges Objekt im Bestand, eine andere Zeile derselben Datei (mit ANr, ohne Treffer dort) nennt einen Standort, zu dem es nicht passt → dort
  // entsteht ein zweites gleichnamiges Objekt: die Zeile ohne Standort ist schon jetzt mehrdeutig (sonst Klärungsfall erst bei der Wiederholung, Simulator Seed 18)
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100'), zA('Haus 1', 'Brandmeldeanlage', '0100', AM)], {}, dbAn([AA[0]], [H1]));
  pruefe(zu(p, 0).stufe === 'klaerung' && zu(p, 0).grund === 'mehrere mögliche Objekte' && !p.zeilen[1].ob[0].dbId, `A zweites gleichnamiges Objekt entsteht in dieser Datei: Zeile ohne Standort mehrdeutig (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  // Gegenprobe (Simulator Seed 5, Liste 8): umgezogenes Objekt – Zeilen mit dem neuen Standort tragen die ANr ohne führende Null bzw. genau: kein zweites Objekt
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '0100', AM), zA('Haus 1', 'Einbruchmeldeanlage', '0100', AM)], {}, dbAn([AA[0], { id: 'x5', objekt: 'h1', typ: 'EMA', anr: '0100' }], [H1]));
  pruefe(!p.zeilen[1].ob[0].dbId && !!p.zeilen[1].ob[0].rueckfrage, `A umgezogenes Objekt, ANr gleich am neuen Standort: Rückfrage (Runde-3-Ruling 2) (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  // neue Anlage (anderer Typ) ohne Standort bei zwei gleichnamigen Objekten: nie automatisch in eines davon (Simulator Seed 2, zufällig: Wiederholung)
  p = kundenPlanen([H, zA('Haus 1', 'RWA-Anlage', '300')], {}, dbAn(AU, [H1, H2]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Objekte' && !p.zeilen[0].ob[0].objektDb, `A neue Anlage, Objekt nicht eindeutig → Klärungsfall (${JSON.stringify([zu(p), p.zeilen[0].ob[0].objektDb])})`);
  // ein Objekt, aber die Datei hat zwei Zeilen dieses Typs dafür: eine ohne Standort, eine mit anderem Standort und der ANr → die zweite ist nicht sicher
  // (zweites gleichnamiges Objekt mit derselben ANr möglich; Simulator Seed 18, Reihenfolgelauf: FP)
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', ''), zA('Haus 1', 'Brandmeldeanlage', '100', AM)], {}, dbAn([AA[0]], [H1]));
  pruefe(!p.zeilen[1].ob[0].dbId, `A zweite Zeile gleichen Typs mit anderem Standort: nicht sicher (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  // nur ein Objekt dieses Namens: unverändert (Spec 4.7: sicher, Anschrift bleibt)
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '100', { sstr: 'Am Markt 5', sort: '31134 Hildesheim' })], {}, dbAn([AA[0]], [H1]));
  pruefe(!p.zeilen[0].ob[0].dbId && !!p.zeilen[0].ob[0].rueckfrage, `A nur ein gleichnamiges Objekt, ANr gleich, Standort widerspricht: Rückfrage (Runde-3-Ruling 2) (${JSON.stringify(zu(p))})`);
  // ohne ANr bleibt Spec 4.7 (Objekt und Typ, Anschrift bleibt)
  p = kundenPlanen([H, zA('Haus 1', 'Brandmeldeanlage', '', { sstr: 'Am Markt 5', sort: '31134 Hildesheim' })], {}, dbAn([AA[0]], [H1]));
  pruefe(p.zeilen[0].ob[0].dbId === 'x1', `ohne ANr: Spec 4.7 unverändert (${JSON.stringify(zu(p))})`);
}
// Fix-Runde 2, Punkt D: Objektumbenennung über die ANr nur bei wirklich anderer Bezeichnung – Schreibvarianten (Abkürzung, Zusatz „Unteranlage“) nie
{
  const OH = { id: 'oh', kunde: 'k1', name: 'Haus 9', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, OK = { id: 'ok', kunde: 'k1', name: 'Klinikum', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  const onm = p => p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'oname')));
  p = kundenPlanen([H, zA('Hs. 9', 'Brandmeldeanlage', '900')], {}, dbAn([{ id: 'h9', objekt: 'oh', typ: 'BMA', anr: '900' }], [OH]));
  pruefe(p.zeilen[0].ob[0].dbId === 'h9' && !onm(p), `D Abkürzung „Hs. 9“: keine Umbenennung von „Haus 9“ (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
  p = kundenPlanen([H, zA('Klinikum Unteranlage', 'Brandmeldeanlage', '901')], {}, dbAn([{ id: 'k9', objekt: 'ok', typ: 'BMA', anr: '901' }], [OK]));
  pruefe(p.zeilen[0].ob[0].dbId === 'k9' && !onm(p), `D Zusatz „Klinikum Unteranlage“: keine Umbenennung von „Klinikum“ (${JSON.stringify([zu(p), p.zeilen[0].ob[0].diff])})`);
  p = kundenPlanen([H, zA('Logistikzentrum', 'Brandmeldeanlage', '902')], {}, dbAn([{ id: 'l9', objekt: 'oh', typ: 'BMA', anr: '902' }], [{ ...OH, name: 'Lager Nord' }]));
  pruefe(!p.zeilen[0].ob[0].dbId || onm(p), `D wirklich andere Bezeichnung: Umbenennung bleibt möglich (${JSON.stringify([zu(p), p.zeilen[0].ob[0].diff])})`);
}
// Fix-Runde 2, Ruling C (Simulator Seed 13, Liste 1): ANr gleich bei Anlage anderen Typs im Objekt, gleichtypige Anlage dort ohne ANr →
// Klärungsfall mit beiden als Kandidaten; die gleichtypige Anlage wird nicht zur Kündigung vorgeschlagen
{
  const OL = { id: 'oL', kunde: 'k1', name: 'Lager Nord', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('Lager Nord', 'Brandmeldeanlage', '04458', { vertrag: 'Basisvertrag' })], { vollstaendig: true }, dbAn([{ id: 'lb', objekt: 'oL', typ: 'BMA', anr: '', vertrag: 'Basis' }, { id: 'le', objekt: 'oL', typ: 'EMA', anr: '04458', vertrag: 'Basis' }], [OL]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).kandidaten.join() === 'le,lb'.split(',').sort().join() && !(p.kuendigen || []).some(a => a.id === 'lb'),
    `C gleiche ANr bei anderem Typ + gleichtypige Anlage ohne ANr: beide Kandidaten, keine Kündigung (${JSON.stringify([zu(p), (p.kuendigen || []).map(a => a.id)])})`);
}
// Fix-Runde 2, Punkt C/D (Simulator Seed 13, Liste 10): einziges ähnliches Objekt mit anderem Standort (umgezogen), gleicher Typ, andere ANr (gewechselt),
// kein passendes Objekt → Klärungsfall statt neuer Anlage und Kündigungsvorschlag; C2b (passendes anderes Objekt vorhanden) bleibt neu
{
  const OH1 = { id: 'oh1', kunde: 'k1', name: 'Haus 1', strasse: 'Ringstraße 88', plz: '21335', ort: 'Lüneburg' };
  p = kundenPlanen([H, zA('Hs. 1', 'Brandmeldeanlage', '833023', { sstr: 'Wiesenweg 271', sort: '21335 Lüneburg', vertrag: 'Basisvertrag' })], { vollstaendig: true }, dbAn([{ id: 'u1', objekt: 'oh1', typ: 'BMA', anr: '83302', vertrag: 'Basis' }], [OH1]));
  pruefe(zu(p).stufe === 'klaerung' && zu(p).kandidaten.join() === 'u1' && !(p.kuendigen || []).some(a => a.id === 'u1'), `C/D Objekt umgezogen + ANr gewechselt: Klärungsfall, keine Kündigung (${JSON.stringify([zu(p), (p.kuendigen || []).map(a => a.id)])})`);
}
// Fix-Runde 2, Punkt D (Simulator Seed 9, FN Liste 5): neue Anlage, deren Typ und ANr im gleichnamigen Objekt schon eine Anlage hat (Entscheidung „neu“,
// Zeile ohne Standort) kommt nicht in dieses Objekt (zwei gleiche Anlagen mit derselben Nummer in einem Objekt), sondern in ein weiteres Objekt
{
  const O9 = { id: 'o9', kunde: 'k1', name: 'Haus 9', strasse: 'Hauptstraße 29a', plz: '31515', ort: 'Wunstorf' };
  p = kundenPlanen([H, zA('Haus 9', 'Brandmeldeanlage', '13619')], { anlageFest: 'neu' }, dbAn([{ id: 'n9', objekt: 'o9', typ: 'BMA', anr: '13619' }], [O9]));
  pruefe(zu(p).stufe === 'neu' && p.zeilen[0].ob[0].objektNeu && p.zeilen[0].ob[0].objektDb !== 'o9', `D neue Anlage mit Typ+ANr wie im gleichnamigen Objekt → weiteres Objekt (${JSON.stringify([zu(p), p.zeilen[0].ob[0].objektDb, p.zeilen[0].ob[0].objektNeu])})`);
  p = kundenPlanen([H, zA('Haus 9', 'Einbruchmeldeanlage', '')], { anlageFest: 'neu' }, dbAn([{ id: 'n9', objekt: 'o9', typ: 'BMA', anr: '13619' }], [O9]));
  pruefe(p.zeilen[0].ob[0].objektDb === 'o9', `D andere Anlage ohne ANr: weiter ins gleichnamige Objekt (${JSON.stringify([p.zeilen[0].ob[0].objektDb])})`);
}
// Fix-Runde 2, Punkt D (Simulator Seed 9, Liste 7, Konvergenz): Objekt umgezogen – vorhandene Anlage bleibt laut Spec 4.7 im Objekt (Anschrift bleibt);
// eine neue Anlage derselben Datei mit demselben Objektnamen und neuen Standort kommt ebenfalls dorthin (sonst zweites Objekt, Wiederholung entscheidet anders)
{
  const O2 = { id: 'o2m', kunde: 'k1', name: 'Haus 2', strasse: 'Mittelweg 13', plz: '31134', ort: 'Hildesheim' }, NEU = { sstr: 'Mittelweg 267', sort: '31134 Hildesheim' };
  p = kundenPlanen([H, zA('Haus 2', 'Einbruchmeldeanlage', 'BMA-74360', NEU), zA('Haus 2', 'Sprachalarmierungsanlage', '', NEU)], {}, dbAn([{ id: 'm2', objekt: 'o2m', typ: 'EMA', anr: 'BMA-74360' }], [O2]));
  pruefe(!p.zeilen[0].ob[0].dbId && !!p.zeilen[0].ob[0].rueckfrage && p.zeilen[1].ob[0].objektNeu, `D/R3-2 Objekt umgezogen: ANr-Zeile Rückfrage, neue Anlage in weiteres Objekt (${JSON.stringify([p.zeilen[0].ob[0].dbId, p.zeilen[1].ob[0].objektDb, p.zeilen[1].ob[0].objektNeu])})`);
}
// Fix-Runde 2, Punkt D (Simulator Seed 20, Liste 3, Konvergenz): Kunden-Nr., die in derselben Datei auch ein anderer Kundenname führt (fremde Nr.),
// zählt bei der Erkennung nicht, wenn die Gruppe eine eigene Nr. hat – sonst „mehrere mögliche Bestandskunden“, sobald die andere Firma angelegt ist
{
  const KV = { id: 'kv', name: 'Karin Vogt KG', nr: '45237', strasse: 'Brückenstraße 177', plz: '31832', ort: 'Springe' }, KO = { id: 'ko', name: 'Bäckerei Ohm GmbH', nr: '73570', strasse: 'Weg 9', plz: '30159', ort: 'Hannover' };
  const SP = { str: 'Brückenstraße 177', ort: '31832 Springe' };
  const rV = [H, z('Karin Vogt KG', '73570', 'Halle', { ...SP, anr: 'V1' }), z('Karin Vogt KG', '45237', 'Halle', { ...SP, anr: 'V2' }), z('Bäckerei Ohm GmbH', '73570', 'Laden', { str: 'Weg 9', ort: '30159 Hannover', anr: 'O1' })];
  p = kundenPlanen(rV, {}, DB({ kunden: [KV] })); const p2 = kundenPlanen(rV, {}, DB({ kunden: [KV, KO] }));
  pruefe(kd(p, 0).stufe === 'sicher' && kd(p, 0).dbId === 'kv' && kd(p2, 0).stufe === 'sicher' && kd(p2, 0).dbId === 'kv', `D fremde Nr. aus der Datei zählt nicht bei der Erkennung (${JSON.stringify([kd(p, 0), kd(p2, 0)])})`);
  // Gegenprobe (Simulator Seeds 6/11/17): neue Firma mit eigener, unbekannter Nr. und der Nr. eines Bestandskunden anderen Namens, die die Datei auch dort führt →
  // keine neue Firma mit fremder Nr. Runde 4 (I2): die Nr. gehört erkennbar der anderen Gruppe („Karin Vogt KG“) und führt nicht zum Bestandskunden →
  // neuer Kunde nur mit der eigenen Nr. 55501 (vorher Klärungsfall „gleiche Kunden-Nr., anderer Name“, der bei unbekanntem Eigentümer nicht entstand)
  const rS = [H, z('Steinkamp Betrieb GmbH', '55501', 'Werk', { str: 'Weg 4', ort: '30159 Hannover', anr: 'S1' }), z('Steinkamp Betrieb GmbH', '45237', 'Werk', { str: 'Weg 4', ort: '30159 Hannover', anr: 'S2' }), z('Karin Vogt KG', '45237', 'Halle', { ...SP, anr: 'V2' })];
  p = kundenPlanen(rS, {}, DB({ kunden: [KV] }));
  pruefe(kd(p, 0).stufe === 'neu' && JSON.stringify(p.zeilen[0].nrsNeu) === '["55501"]' && JSON.stringify(p.zeilen[0].nrs) === '["55501","45237"]' && p.zeilen[0].w.nr === '55501', `D/I2 neue Firma mit fremder Nr. eines Bestandskunden: neu ohne die fremde Nr.; Schlüssel-Nrn. vollständig (${JSON.stringify([kd(p, 0), p.zeilen[0].nrs, p.zeilen[0].nrsNeu])})`);
}
// Fix-Runde 2, Punkt D (Simulator Seed 1, Liste 11, FN): doppelte, gekürzte Zeile ohne ANr (gleicher Kunde, gleiches Objekt, gleicher Typ), deren Anlage
// schon eine andere Zeile der Datei über die ANr hat → „steht schon in Zeile …“ statt neuer Anlage
{
  const O2 = { id: 'oq', kunde: 'k1', name: 'Haus 2', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('Haus 2', 'RWA-Anlage', ''), zA('Haus 2', 'RWA-Anlage', 'BMA-7173')], {}, dbAn([{ id: 'q1', objekt: 'oq', typ: 'RWA', anr: 'BMA-7173' }], [O2]));
  pruefe(p.zeilen[1].ob[0].dbId === 'q1' && p.zeilen[0].ob[0].doppelt === 3 && !p.zeilen[0].ob[0].dbId, `D gekürzte Doppelzeile ohne ANr: steht schon in Zeile 3 (${JSON.stringify([p.zeilen[0].ob[0].doppelt, zu(p, 0), p.zeilen[0].status])})`);
}
// Fix-Runde 2/3, Ruling B und Runde-3-Ruling 1 (Tabelle 4.3 Zeile 5): Kunden-Nrn. auf beiden Seiten befüllt und verschieden → nie sicher;
// Name und Anschrift gleich → Klärungsfall, sonst neu mit Hinweis. Eine im Bestand unbekannte Nr. der Zeile gegenüber einem Kandidaten mit eigener Nr. ist „verschieden“.
{
  const dbZ = DB({ kunden: [{ id: 'z8', name: 'Spedition Ohlendorf e.K.', nr: '21834', strasse: 'Eichenweg 163', plz: '26121', ort: 'Oldenburg' }] });
  const OL = { str: 'Eichenweg 163', ort: '26121 Oldenburg' };
  const hinweis = (p, i = 0) => p.zeilen[i].m.some(([s, t]) => s !== 'info' && /Spedition Ohlendorf/.test(t) && /21834/.test(t));
  // gleichnamiger Zwilling ohne Anschrift mit unbekannter Nr. + Zeile des Bestandskunden: getrennt; Zwilling neu mit Hinweis
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '49798', 'Halle 3', { str: '', ort: '', anr: 'B1' }), z('Spedition Ohlendorf e.K.', '21834', 'Lager', { ...OL, anr: 'B2' })], {}, dbZ);
  pruefe(kd(p, 1).stufe === 'sicher' && kd(p, 1).dbId === 'z8' && kd(p, 0).stufe === 'neu' && hinweis(p, 0) && p.zeilen[0].gk !== p.zeilen[1].gk && !p.zeilen.some(x => (x.kdiff || []).some(d => d.k === 'nrs')),
    `B/R3-1: Zwilling ohne Anschrift mit unbekannter Nr.: neu mit Hinweis (${JSON.stringify(p.zeilen.map(x => [x.gk, x.kunde, x.kdiff]))})`);
  // dieselbe Zeile allein (Name gleich, Anschrift fehlt, Nrn. verschieden): neu mit Hinweis
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '49798', 'Halle 3', { str: '', ort: '', anr: 'B1' })], {}, dbZ);
  pruefe(kd(p).stufe === 'neu' && hinweis(p), `R3-1: Nrn. verschieden, Anschrift fehlt → neu mit Hinweis (${JSON.stringify([kd(p), p.zeilen[0].m])})`);
  // Nrn. verschieden, Name und Anschrift gleich (beidseitig befüllt): Klärungsfall, nicht zusammengelegt mit der Zeile der bekannten Nr.
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '49798', 'Halle 3', { ...OL, anr: 'B1' }), z('Spedition Ohlendorf e.K.', '21834', 'Lager', { ...OL, anr: 'B2' })], {}, dbZ);
  pruefe(kd(p, 0).stufe === 'klaerung' && kd(p, 0).kandidaten.join() === 'z8' && kd(p, 1).stufe === 'sicher' && p.zeilen[0].gk !== p.zeilen[1].gk, `R3-1: Nrn. verschieden, Name+Anschrift gleich → Klärungsfall (${JSON.stringify(p.zeilen.map(x => [x.gk, x.kunde]))})`);
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '49798', 'Halle 3', { ...OL, anr: 'B1' })], {}, dbZ);
  pruefe(kd(p).stufe === 'klaerung', `R3-1: Zeile allein, Nrn. verschieden, Name+Anschrift gleich → Klärungsfall (${JSON.stringify(kd(p))})`);
  // Nrn. verschieden, Anschrift nur ergänzbar: neu mit Hinweis
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '49798', 'Halle 3', { str: '', ort: '26121 Oldenburg', anr: 'B1' }), z('Spedition Ohlendorf e.K.', '21834', 'Lager', { ...OL, anr: 'B2' })], {}, dbZ);
  pruefe(kd(p, 0).stufe === 'neu' && hinweis(p, 0) && p.zeilen[0].gk !== p.zeilen[1].gk, `R3-1: Nrn. verschieden, Anschrift ergänzbar → neu mit Hinweis (${JSON.stringify(p.zeilen.map(x => [x.gk, x.kunde]))})`);
  // Gegenprobe: Zeile ohne Kunden-Nr. → wie bisher über Name und Anschrift sicher
  p = kundenPlanen([H, z('Spedition Ohlendorf e.K.', '', 'Halle 3', { ...OL, anr: 'B1' })], {}, dbZ);
  pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'z8', `R3-1: Zeile ohne Nr., Name+Anschrift gleich → sicher (${JSON.stringify(kd(p))})`);
}
// Runde 3, Punkt 4 (Simulator Seed 8, Liste 12, Konvergenz): ein Bestandskunde, dessen Kunden-Nr. dieselbe Datei bei einem anderen Namen führt, ist der Kunde
// jener Zeilen und kein Namens-Kandidat für andere Gruppen (sonst „mehrere mögliche Bestandskunden“, sobald der Import ihn angelegt hat)
{
  const BA = { str: 'Birkenallee 82', ort: '31134 Hildesheim' };
  const k87 = { id: 'k87', name: 'Immobilien Pieper OHG', nr: '27026', strasse: 'Birkenallee 82', plz: '31134', ort: 'Hildesheim' }, k11 = { id: 'k11', name: 'Immobilien Pieper Betrieb GmbH', nr: '93005', strasse: 'Birkenallee 82', plz: '31134', ort: 'Hildesheim' };
  const rP = [H, z('Immobilien Pieper Betrieb GmbH', '93005', 'Lager', { ...BA, anr: 'P1' }), z('Immobilien Pieper OHG', '', 'Gebäude B', { ...BA, anr: 'P2' })];
  p = kundenPlanen(rP, {}, DB({ kunden: [k87] })); const p2 = kundenPlanen(rP, {}, DB({ kunden: [k87, k11] }));
  // Runde 4, I1 (Ruling): „Nr. steht in der Datei unter anderem Namen“ allein schließt einen Namens-Kandidaten nicht aus (nur widersprechende Anschrift) →
  // bei bekanntem k11 (gleiche Anschrift, ähnlicher Name) Klärungsfall mit beiden
  pruefe(kd(p2, 1).stufe === 'klaerung' && JSON.stringify(kd(p2, 1).kandidaten) === '["k11","k87"]' && kd(p2, 0).dbId === 'k11', `R3-4/I1 Kunde mit Nr. einer anderen Gruppe bleibt Kandidat bei gleicher Anschrift (${JSON.stringify([kd(p, 1), kd(p2, 1), kd(p2, 0)])})`);
}
// Runde 4, I1 (Sonde twinWF des Re-Reviews): Adresszwillinge k1 „Heiko Hartmann Service GmbH“ 700 / k2 „Heiko Hartmann GmbH“ 800; Datei führt Nr 700 bei k1s Namen,
// eine zweite Zeile „Heiko Hartmann GmbH“ ohne Nr (Soll k1, Wort fehlt) → nicht sicher k2, sondern Klärungsfall (k1, k2)
{
  const K1 = { id: 'k1', name: 'Heiko Hartmann Service GmbH', nr: '700', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, K2 = { id: 'k2', name: 'Heiko Hartmann GmbH', nr: '800', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, z('Heiko Hartmann Service GmbH', '700', 'Haus 1', { ...LIN, anr: 'H1' }), z('Heiko Hartmann GmbH', '', 'Haus 2', { ...LIN, anr: 'H2' })], {}, DB({ kunden: [K1, K2] }));
  pruefe(kd(p, 0).dbId === 'k1' && kd(p, 1).stufe === 'klaerung' && JSON.stringify(kd(p, 1).kandidaten) === '["k1","k2"]', `I1 twinWF: Zwilling ohne Nr. → Klärungsfall (${JSON.stringify([kd(p, 0), kd(p, 1)])})`);
  // widerspricht die Anschrift des Kunden mit der vergebenen Nr., scheidet er weiter aus
  const K1b = { ...K1, strasse: 'Bahnhofstraße 9', plz: '30159' };
  p = kundenPlanen([H, z('Heiko Hartmann Service GmbH', '700', 'Haus 1', { str: 'Bahnhofstraße 9', ort: '30159 Hannover', anr: 'H1' }), z('Heiko Hartmann GmbH', '', 'Haus 2', { ...LIN, anr: 'H2' })], {}, DB({ kunden: [K1b, K2] }));
  pruefe(kd(p, 1).stufe === 'sicher' && kd(p, 1).dbId === 'k2', `I1 vergebene Nr. und widersprechende Anschrift: kein Kandidat (${JSON.stringify(kd(p, 1))})`);
}
// Runde 3 (Simulator Seed 9, zufällig, Liste 4: Konvergenz): Objekt umgezogen oder zweites Objekt – die ANr-Zeile am neuen Standort ist eine Rückfrage (Ruling 2),
// deren Standard ein weiteres Objekt anlegt; eine Zeile ohne ANr am selben neuen Standort wird deshalb schon im ersten Import Klärungsfall (nicht Spec 4.7)
{
  const OA = { id: 'oae', kunde: 'k1', name: 'Ärztehaus', strasse: 'Heideweg 92', plz: '38640', ort: 'Goslar' }, BR = { sstr: 'Brückenstraße 268', sort: '38640 Goslar' };
  p = kundenPlanen([H, zA('Ärztehaus', 'Sicherheitsbeleuchtung', '39240', BR), zA('Ärztehaus', 'Brandmeldeanlage', '', BR)], {}, dbAn([{ id: 'ab', objekt: 'oae', typ: 'BMA', anr: '' }, { id: 'as', objekt: 'oae', typ: 'SIBE', anr: '39240' }], [OA]));
  pruefe(!!p.zeilen[0].ob[0].rueckfrage && zu(p, 1).stufe === 'klaerung' && zu(p, 1).kandidaten.join() === 'ab', `R3 Zeile ohne ANr am neuen Standort neben ANr-Rückfrage → Klärungsfall (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
}
// Runde 3 (Simulator Seeds 4/9: falsche Kündigung): zwei gleichnamige Objekte mit derselben ANr, eines umgezogen – die Zeile mit dem neuen Standort ist keine
// „doppelte Zeile“ der anderen (Standorte widersprechen), sondern eine Rückfrage; die Anlage des umgezogenen Objekts wird nicht zur Kündigung vorgeschlagen
{
  const M1 = { id: 'm1o', kunde: 'k1', name: 'Haus 2', strasse: 'Mühlenweg 68', plz: '21680', ort: 'Stade' }, M2 = { id: 'm2o', kunde: 'k1', name: 'Haus 2', strasse: 'Gewerbering 166', plz: '38100', ort: 'Braunschweig' };
  p = kundenPlanen([H, zA('Haus 2', 'Brandmeldeanlage', '62624', { sstr: 'Dorfstraße 286', sort: '21680 Stade', vertrag: 'Basisvertrag' }), zA('Haus 2', 'Brandmeldeanlage', '62624', { sstr: 'Gewerbering 166', sort: '38100 Braunschweig', vertrag: 'Basisvertrag' })], { vollstaendig: true },
    dbAn([{ id: 'w1', objekt: 'm1o', typ: 'BMA', anr: '62624', vertrag: 'Basis' }, { id: 'w2', objekt: 'm2o', typ: 'BMA', anr: '62624', vertrag: 'Basis' }], [M1, M2]));
  pruefe(p.zeilen[1].ob[0].dbId === 'w2' && !p.zeilen[0].ob[0].doppelt && !p.zeilen[0].ob[0].dbId && (!!p.zeilen[0].ob[0].rueckfrage || zu(p, 0).stufe === 'klaerung') && !(p.kuendigen || []).some(a => a.id === 'w1'),
    `R3 umgezogenes gleichnamiges Objekt: Rückfrage statt Doppelzeile, keine Kündigung (${JSON.stringify([p.zeilen[0].ob[0].doppelt, p.zeilen[0].ob[0].rueckfrage, zu(p, 0), (p.kuendigen || []).map(a => a.id)])})`);
}
// Runde 3, D3 (Simulator 104 Liste 1, 101 Liste 2: FP): zwei Zeilen mit gleichem Kunden, Objekt, Typ und ANr, ohne Standort, aber mit verschiedenen Daten
// (Techniker, Intervall …) sind keine doppelte Zeile – beide werden Klärungsfall „mehrere Zeilen zu einer Anlage“ (je eigener Fall), keine sichere Zuordnung.
// Eine wörtlich gleiche (oder nur gekürzte) Zeile bleibt „steht schon in Zeile …“.
{
  const O4 = { id: 'o4', kunde: 'k1', name: 'Haus 4', strasse: 'Mittelweg 93', plz: '21680', ort: 'Stade' };
  const db4 = () => dbAn([{ id: 'v4', objekt: 'o4', typ: 'BMA', anr: '91052' }], [O4]);
  p = kundenPlanen([H, zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: 'BRANDT KLAUS', wint: '12' }), zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: 'MUELLER JOERG', wint: '6' })], {}, db4());
  const kl4 = kl(p).filter(k => k.art === 'anlage');
  pruefe(!p.zeilen.some(x => x.ob[0].dbId) && !p.zeilen.some(x => x.ob[0].doppelt) && zu(p, 0).grund === 'mehrere Zeilen zu einer Anlage' && zu(p, 1).grund === 'mehrere Zeilen zu einer Anlage' && kl4.length === 2 && new Set(kl4.map(k => k.schluessel)).size === 2,
    `D3 gleiche Schlüssel, verschiedene Daten → zwei Klärungsfälle (${JSON.stringify([zu(p, 0), zu(p, 1), kl4.map(k => [k.schluessel, k.zeilen])])})`);
  p = kundenPlanen([H, zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: 'BRANDT KLAUS', wint: '12' }), zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: 'BRANDT KLAUS', wint: '12' })], {}, db4());
  pruefe(p.zeilen[0].ob[0].dbId === 'v4' && p.zeilen[1].ob[0].doppelt === 2, `D3 wörtlich gleiche Zeile: weiter doppelte Zeile (${JSON.stringify([zu(p, 0), p.zeilen[1].ob[0].doppelt])})`);
  p = kundenPlanen([H, zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: 'BRANDT KLAUS', wint: '12' }), zA('Haus 4', 'Brandmeldeanlage', '91052', { tech: '', wint: '12' })], {}, db4());
  pruefe(p.zeilen[0].ob[0].dbId === 'v4' && p.zeilen[1].ob[0].doppelt === 2, `D3 Zeile mit leerem Feld (gekürzt): weiter doppelte Zeile (${JSON.stringify([zu(p, 0), p.zeilen[1].ob[0].doppelt])})`);
}
// Runde 3, D4: „eine andere Zeile nennt das Objekt mit passendem Standort“ vergleicht die Bezeichnung über bezVergleich („Hs. 4“ nennt „Haus 4“)
{
  const O4 = { id: 'o4b', kunde: 'k1', name: 'Haus 4', strasse: 'Mittelweg 93', plz: '21680', ort: 'Stade' };
  p = kundenPlanen([H, zA('Haus 4', 'Brandmeldeanlage', '', { sstr: 'Gewerbering 4', sort: '38640 Goslar' }), zA('Hs. 4', 'Einbruchmeldeanlage', '', { sstr: 'Mittelweg 93', sort: '21680 Stade' })], {}, dbAn([{ id: 'v4b', objekt: 'o4b', typ: 'BMA', anr: '' }], [O4]));
  pruefe(p.zeilen[0].ob[0].dbId !== 'v4b', `D4 „Hs. 4“ mit passendem Standort nennt das Objekt: Zeile mit anderem Standort nicht über Spec 4.7 (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
}
// Runde 3, D6 (Simulator 103 Liste 4 Zeile 761: FN): BMA und EMA mit derselben ANr im umgezogenen Objekt – die Rückfrage der EMA-Zeile zeigt die EMA
{
  const ON = { id: 'onw', kunde: 'k1', name: 'Neubau West', strasse: 'Feldweg 157', plz: '30823', ort: 'Garbsen' };
  p = kundenPlanen([H, zA('Neubau West', 'Einbruchmeldeanlage', 'BMA-11447', { sstr: 'Ringstraße 5', sort: '30823 Garbsen' })], {}, dbAn([{ id: 'nb', objekt: 'onw', typ: 'BMA', anr: 'BMA-11447' }, { id: 'ne', objekt: 'onw', typ: 'EMA', anr: 'BMA-11447' }], [ON]));
  const rf = (p.rueckfragen || [])[0];
  pruefe(rf && rf.vorhanden.id === 'ne', `D6 Rückfrage zeigt die Anlage gleichen Typs (${JSON.stringify(rf?.vorhanden)})`);
}
// Runde 4, C1 (Ruling, ersetzt Runde 3 D7 „Daten bestimmen die Anlage“): zwei Anlagen gleichen Typs mit derselben ANr im selben Objekt – Datenfelder
// (Techniker, Vertrag, Intervall, Zeit, Fabrikat, Zentrale) entscheiden die Mehrdeutigkeit nie; jede Zeile bleibt Klärungsfall „mehrere mögliche Anlagen“
{
  const O3 = { id: 'o3d', kunde: 'k1', name: 'Haus 3', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  const A3 = [{ id: 'd1', objekt: 'o3d', typ: 'BMA', anr: '31420', techniker: 'Jörg Müller', intervall: 12 }, { id: 'd2', objekt: 'o3d', typ: 'BMA', anr: '31420', techniker: 'Anna Fischer', intervall: 6 }];
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: 'MUELLER JOERG', wint: '12' }), zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: 'FISCHER ANNA', wint: '6' })], {}, dbAn(A3, [O3]));
  pruefe([0, 1].every(i => !p.zeilen[i].ob[0].dbId && zu(p, i).stufe === 'klaerung' && zu(p, i).grund === 'mehrere mögliche Anlagen'), `C1 Daten bestimmen die Anlage nicht: beide Zeilen Klärungsfall (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  // Sonde D7a des Re-Reviews: Techniker der Zeile gewechselt, gleicht jetzt dem der Geschwisteranlage → nicht sicher die Geschwisteranlage
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: 'FISCHER ANNA' })], {}, dbAn(A3, [O3]));
  pruefe(!p.zeilen[0].ob[0].dbId && zu(p).stufe === 'klaerung' && zu(p).grund === 'mehrere mögliche Anlagen', `C1 D7a Technikerwechsel entscheidet nicht (${JSON.stringify(zu(p))})`);
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: '', wint: '' })], {}, dbAn(A3, [O3]));
  pruefe(zu(p).stufe === 'klaerung', `D7 ohne unterscheidende Daten: weiter Klärungsfall (${JSON.stringify(zu(p))})`);
}
// Runde 3, D7 (Simulator 101 Liste 4 Zeile 4264: Wiederholung): eine Zeile (auch ohne ANr) mit einem Standort, der dem einzigen gleichnamigen Objekt widerspricht,
// zählt als möglicher zweiter Standort; eine Zeile ohne Standort ist dann schon im ersten Import mehrdeutig
{
  const OH = { id: 'oh1', kunde: 'k1', name: 'Halle 1', strasse: 'Am Bahnhof 159', plz: '30974', ort: 'Wennigsen' };
  p = kundenPlanen([H, zA('Halle 1', 'Brandmeldeanlage', '8334'), zA('Halle 1', 'RWA-Anlage', '', { sstr: 'Ringstraße 9', sort: '30974 Wennigsen' })], {}, dbAn([{ id: 'h8', objekt: 'oh1', typ: 'BMA', anr: '8334' }], [OH]));
  pruefe(zu(p, 0).stufe === 'klaerung' && zu(p, 0).grund === 'mehrere mögliche Objekte', `D7 Zeile ohne ANr mit widersprechendem Standort: Zeile ohne Standort mehrdeutig (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
}
// Runde 3, D8 (Simulator 102 Liste 1, 103 Liste 3: Zone hin und her): verschiedene Zonen für dasselbe Objekt in einer Datei → keine Zonenänderung
{
  const OZ = { id: 'oz', kunde: 'k1', name: 'Haus 3', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover', zone: '2' };
  const AZ = [{ id: 'z1', objekt: 'oz', typ: 'BMA', anr: '1' }, { id: 'z2', objekt: 'oz', typ: 'EMA', anr: '2' }];
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '1', { zone: '2' }), zA('Haus 3', 'Einbruchmeldeanlage', '2', { zone: '4' })], {}, dbAn(AZ, [OZ]));
  pruefe(!p.zeilen.some(x => x.ob.some(o => o.diff.some(d => d.k === 'zone'))), `D8 verschiedene Zonen eines Objekts in der Datei: keine Zonenänderung (${JSON.stringify(p.zeilen.map(x => x.ob[0].diff))})`);
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '1', { zone: '4' }), zA('Haus 3', 'Einbruchmeldeanlage', '2', { zone: '4' })], {}, dbAn(AZ, [OZ]));
  pruefe(p.zeilen.filter(x => x.ob.some(o => o.diff.some(d => d.k === 'zone' && d.wert === '4'))).length >= 1, `D8 alle Zeilen einig: Zonenänderung bleibt (${JSON.stringify(p.zeilen.map(x => x.ob[0].diff))})`);
}
// Runde 4, C1 (Ruling, ersetzt Runde 3 D7 „die in den Daten passende Zeile ist sicher“): zwei Zeilen schlagen dieselbe Anlage vor – Datenfelder entscheiden nicht;
// beide Zeilen Klärungsfall „mehrere Zeilen zu einer Anlage“ (Sonden D7b mit ANr, D7c ohne ANr)
{
  const O3 = { id: 'o3e', kunde: 'k1', name: 'Haus 3', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' };
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: 'MUELLER JOERG', wint: '12' }), zA('Haus 3', 'Brandmeldeanlage', '31420', { tech: 'FISCHER ANNA', wint: '6' })], {},
    dbAn([{ id: 'e1', objekt: 'o3e', typ: 'BMA', anr: '31420', techniker: 'Jörg Müller', intervall: 12 }], [O3]));
  pruefe([0, 1].every(i => !p.zeilen[i].ob[0].dbId && zu(p, i).stufe === 'klaerung' && zu(p, i).grund === 'mehrere Zeilen zu einer Anlage'), `C1 D7b Daten entscheiden nicht zwischen zwei Zeilen (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
  p = kundenPlanen([H, zA('Haus 3', 'Brandmeldeanlage', '', { tech: 'FISCHER ANNA' }), zA('Haus 3', 'Brandmeldeanlage', '', { tech: 'MUELLER JOERG' })], {},
    dbAn([{ id: 'e2', objekt: 'o3e', typ: 'BMA', anr: '', techniker: 'Jörg Müller' }], [O3]));
  pruefe([0, 1].every(i => !p.zeilen[i].ob[0].dbId && zu(p, i).stufe === 'klaerung' && zu(p, i).grund === 'mehrere Zeilen zu einer Anlage'), `C1 D7c ohne ANr: Daten entscheiden nicht (${JSON.stringify([zu(p, 0), zu(p, 1)])})`);
}
// Runde 3, Punkt 6 (Simulator 102 zufällig Liste 2 Zeile 1199): Zeile mit zwei Typen („FSA, Brandmeldeanlage“), FSA mit ANr am widersprechenden Standort (Rückfrage,
// Standard legt ein weiteres Objekt an) – die BMA derselben Zeile ohne ANr ist dann nicht über Spec 4.7 sicher (sonst Wiederholung anders, wenn der Standard gilt)
{
  const OH = { id: 'oh1z', kunde: 'k1', name: 'Halle 1', strasse: 'Bahnhofstraße 34', plz: '30890', ort: 'Barsinghausen' };
  p = kundenPlanen([H, zA('Halle 1', 'Feststellanlage, Brandmeldeanlage', '69326', { sstr: 'Gewerbering 283', sort: '30890 Barsinghausen' })], {}, dbAn([{ id: 'hf', objekt: 'oh1z', typ: 'FSA', anr: '69326' }, { id: 'hb', objekt: 'oh1z', typ: 'BMA', anr: '' }], [OH]));
  pruefe(!!p.zeilen[0].ob[0].rueckfrage && !p.zeilen[0].ob[1].dbId, `R3-6 zweiter Typ derselben Zeile neben ANr-Rückfrage: nicht über Spec 4.7 (${JSON.stringify(p.zeilen[0].ob.map(o => [o.typ, o.zuordnung, o.rueckfrage]))})`);
}
// Runde 3 (Simulator Seed 1, Liste 7): Rückfrage „doppelte ANr“ zeigt als vorhandene Anlage die im gleichnamigen Objekt (nicht die erste nach Kennung)
{
  const OH = { id: 'oh2', kunde: 'k1', name: 'Halle 2', strasse: 'Wiesenweg 146a', plz: '31515', ort: 'Wunstorf' }, OW = { id: 'ow', kunde: 'k1', name: 'Werkstatt', strasse: 'Hauptstraße 144', plz: '31515', ort: 'Wunstorf' };
  p = kundenPlanen([H, zA('Werkstatt', 'Sicherheitsbeleuchtung', 'A43353', { sstr: 'Lange Straße 294', sort: '31515 Wunstorf' })], {}, dbAn([{ id: 'A1', objekt: 'oh2', typ: 'SIBE', anr: 'A43353' }, { id: 'b9', objekt: 'ow', typ: 'SIBE', anr: 'A43353' }], [OH, OW]));
  const rf = (p.rueckfragen || [])[0];
  pruefe(rf && rf.vorhanden.id === 'b9', `R3 Rückfrage zeigt die Anlage im gleichnamigen Objekt (${JSON.stringify(rf?.vorhanden)})`);
}
// Runde 4, I2 (Ruling): Runde-3-Ruling 1 („Nrn. beidseitig belegt und verschieden → nie sicher“) gilt mit allen Nrn. der Zeile – auch einer Nr., die dieselbe Datei
// bei einem anderen Namen führt, gleich ob deren Eigentümer schon im Bestand ist; Import 1 und Import 2 ergeben dasselbe (Simulator 104 Liste 2 Zeile 1082)
{
  const KA = { id: 'k1', name: 'Müller GmbH', nr: '700', ...{ strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' } };
  // Sonde R1gap: „Müller GmbH“ Nr. 999, Nr. 999 führt die Datei auch bei „Schmidt KG“ → nicht sicher k1 (Nr. 700)
  p = kundenPlanen([H, z('Müller GmbH', '999', 'Haus 1', { ...LIN, anr: 'M1' }), z('Schmidt KG', '999', 'Halle', { str: 'Bahnhofstr. 9', ort: '30159 Hannover', anr: 'S1' })], {}, DB({ kunden: [KA] }));
  pruefe(kd(p, 0).stufe === 'klaerung' && kd(p, 0).grund === 'gleicher Name und Anschrift, andere Kunden-Nr.' && JSON.stringify(kd(p, 0).kandidaten) === '["k1"]', `I2 R1gap: fremde Nr. zählt für Ruling 1 (${JSON.stringify(kd(p, 0))})`);
  // 104 L2 Z1082: „Steinkamp Technik KG“ mit der Nr. 33063 von „Bauunternehmen Hartmann GmbH“; Import 1 (Hartmann neu) und Import 2 (Hartmann im Bestand) gleich
  const KS = { id: 'kS', name: 'Steinkamp Technik KG', nr: '81477', strasse: 'Feldweg 25', plz: '31134', ort: 'Hildesheim' }, KH = { id: 'kH', name: 'Bauunternehmen Hartmann GmbH', nr: '33063', strasse: 'Mittelweg 23', plz: '38640', ort: 'Goslar' };
  const rS = [H, z('Steinkamp Technik KG', '33063', 'Halle', { str: 'Feldweg 25', ort: '31134 Hildesheim', anr: 'S1' }), z('Bauunternehmen Hartmann GmbH', '33063', 'Lager', { str: 'Mittelweg 23', ort: '38640 Goslar', anr: 'B1' })];
  const p1 = kundenPlanen(rS, {}, DB({ kunden: [KS] })), p2 = kundenPlanen(rS, {}, DB({ kunden: [KS, KH] }));
  const sig = x => JSON.stringify({ stufe: x.stufe, grund: x.grund, kandidaten: x.kandidaten });
  pruefe(kd(p1, 0).stufe === 'klaerung' && sig(kd(p1, 0)) === sig(kd(p2, 0)) && kd(p2, 1).dbId === 'kH', `I2 Z1082: Import 1 = Import 2 (${sig(kd(p1, 0))} / ${sig(kd(p2, 0))} / ${JSON.stringify(kd(p2, 1))})`);
  // Endlauf 104 Liste 2: die Zeilen von „Bauunternehmen Hartmann GmbH“ (neuer Kunde, eigene Nr. 33063) werden keine Fehlerzeilen, weil die Klärungsgruppe
  // „Steinkamp Technik KG“ dieselbe Nr. führt – eine Gruppe im Klärungsfall legt nichts an und belegt keine Nr.
  pruefe(p1.zeilen[1].status !== 'fehler' && kd(p1, 1).stufe === 'neu' && p1.zeilen[1].w.nr === '33063', `I2 Klärungsgruppe belegt keine Nr. (neuer Eigentümer keine Fehlerzeile) (${JSON.stringify([p1.zeilen[1].status, kd(p1, 1), p1.zeilen[1].m.filter(([t]) => t === 'fehler')])})`);
  // Endlauf 102 Liste 2 Zeile 816: neue Firma, deren einzige Nr. einem Bestandskunden gehört, den eine andere Gruppe der Datei führt – ohne Nr. bliebe nur
  // „Kunden-Nr. fehlt“; stattdessen wie bisher Klärungsfall „gleiche Kunden-Nr., anderer Name“ (gleich in Import 1 und 2, der Eigentümer ist im Bestand)
  const KMB = { id: 'kMB', name: 'Steinkamp Metallbau GmbH', nr: '25526', strasse: 'Ringstraße 180', plz: '30177', ort: 'Hannover' };
  p = kundenPlanen([H, z('Steinkamp Metallbau GmbH', '25526', 'Kita', { str: 'Ringstraße 180', ort: '30177 Hannover', anr: 'M1' }), z('Weserbogen Partner e.K.', '25526', 'Seniorenwohnen', { str: 'Industriestraße 12', ort: '30173 Hannover', anr: 'W1' })], {}, DB({ kunden: [KMB] }));
  pruefe(p.zeilen[1].status !== 'fehler' && kd(p, 1).stufe === 'klaerung' && kd(p, 1).grund === 'gleiche Kunden-Nr., anderer Name' && JSON.stringify(kd(p, 1).kandidaten) === '["kMB"]', `I2 einzige Nr. fremd: Klärungsfall statt „Kunden-Nr. fehlt“ (${JSON.stringify([p.zeilen[1].status, kd(p, 1)])})`);
  // unverändert: dieselbe Firma in zwei Schreibweisen mit derselben Nr. (beide Namen ähnlich zum Bestandskunden) → beide über die Nr. sicher
  p = kundenPlanen([H, z('Müller GmbH', '700', 'Haus 1', { ...LIN, anr: 'M1' }), z('Müler GmbH', '700', 'Haus 2', { ...LIN, anr: 'M2' })], {}, DB({ kunden: [KA] }));
  pruefe(kd(p, 0).dbId === 'k1' && kd(p, 1).dbId === 'k1', `I2 Schreibvariante derselben Firma mit derselben Nr.: beide sicher (${JSON.stringify([kd(p, 0), kd(p, 1)])})`);
}
// Runde 4 (Simulator Seed 10 zufällig Liste 7, nach Punkt 5: Standardantwort = Programmentscheidung): Objekt umgezogen, Rückfrage (Ruling 2) mit Standard
// „zusätzliche Anlage“ hat eine zweite EMA 31787 im neuen „Werk 2“ angelegt; die vollständige Liste ordnet sie zu – die alte Anlage mit derselben ANr, demselben Typ
// beim selben Kunden ist ein mögliches Doppel, kein Wegfall → nicht zur Kündigung vorschlagen
{
  const OA2 = { id: 'ow1', kunde: 'k1', name: 'Werk 2', strasse: 'Ringstraße 92', plz: '21680', ort: 'Stade' }, ON2 = { id: 'ow2', kunde: 'k1', name: 'Werk 2', strasse: 'Lange Straße 289', plz: '21680', ort: 'Stade' };
  p = kundenPlanen([H, zA('Werk 2', 'Einbruchmeldeanlage', '31787', { sstr: 'Lange Straße 289', sort: '21680 Stade', vertrag: 'Premium' })], { vollstaendig: true },
    dbAn([{ id: 'w1', objekt: 'ow1', typ: 'EMA', anr: '31787', vertrag: 'Premium' }, { id: 'w2', objekt: 'ow2', typ: 'EMA', anr: '31787', vertrag: 'Premium' }], [OA2, ON2]));
  pruefe(p.zeilen[0].ob[0].dbId === 'w2' && !(p.kuendigen || []).some(x => x.id === 'w1'), `R4 Zwilling gleicher ANr/Typ einer zugeordneten Anlage nicht zur Kündigung (${JSON.stringify([zu(p), (p.kuendigen || []).map(x => x.id)])})`);
  // Seed 7 zufällig Liste 4: der Zwilling hängt an einem anderen Kunden (neuer Kunde aus einer Zeile mit fremder Kunden-Nr., Rückfrage mit Standard „zusätzliche Anlage“)
  const OS2 = { id: 'os2', kunde: 'k2', name: 'Werk 2', strasse: 'Lange Straße 289', plz: '21680', ort: 'Stade' };
  p = kundenPlanen([H, zA('Werk 2', 'Einbruchmeldeanlage', '31787', { sstr: 'Lange Straße 289', sort: '21680 Stade', vertrag: 'Premium' })], { vollstaendig: true },
    dbAn([{ id: 'w2', objekt: 'ow2', typ: 'EMA', anr: '31787', vertrag: 'Premium' }, { id: 'w3', objekt: 'os2', typ: 'EMA', anr: '31787', vertrag: 'Premium' }], [ON2, OS2]));
  pruefe(p.zeilen[0].ob[0].dbId === 'w2' && !(p.kuendigen || []).some(x => x.id === 'w3'), `R4 Zwilling bei anderem Kunden nicht zur Kündigung (${JSON.stringify([zu(p), (p.kuendigen || []).map(x => x.id)])})`);
}
// Runde 4 (Simulator 104 zufällig Liste 8/10/11): Objekt „Halle 2“ umgezogen; eine Rückfrage (Standard „zusätzliche Anlage“) hat „Halle 2“ am neuen Standort angelegt;
// die BMA mit gewechselter ANr kommt dort als neue Anlage an bzw. ist dort zugeordnet – die alte BMA im gleichnamigen Objekt desselben Kunden ist ein mögliches
// Gegenstück (umgezogen/umnummeriert), kein Wegfall → nicht zur Kündigung vorschlagen
{
  const OA2 = { id: 'oh1', kunde: 'k1', name: 'Halle 2', strasse: 'Am Markt 81', plz: '30823', ort: 'Garbsen' }, ON2 = { id: 'oh2', kunde: 'k1', name: 'Halle 2', strasse: 'Bahnhofstraße 248', plz: '30823', ort: 'Garbsen' };
  const AH = [{ id: 'b1', objekt: 'oh1', typ: 'BMA', anr: '11819', vertrag: 'Basis' }, { id: 's1', objekt: 'oh1', typ: 'SIBE', anr: '42468', vertrag: 'Basis' }, { id: 's2', objekt: 'oh2', typ: 'SIBE', anr: '42468', vertrag: 'Basis' }];
  const rH = [H, zA('Halle 2', 'Brandmeldeanlage', '118198', { sstr: 'Bahnhofstraße 248', sort: '30823 Garbsen', vertrag: 'Basis' }), zA('Halle 2', 'Sicherheitsbeleuchtung', '42468', { sstr: 'Bahnhofstraße 248', sort: '30823 Garbsen', vertrag: 'Basis' })];
  p = kundenPlanen(rH, { vollstaendig: true }, dbAn(AH, [OA2, ON2]));
  pruefe(!(p.kuendigen || []).some(x => x.id === 'b1'), `R4 alte Anlage gleichen Typs im gleichnamigen Objekt (neue Anlage dort) nicht zur Kündigung (${JSON.stringify([zu(p), (p.kuendigen || []).map(x => x.id)])})`);
  p = kundenPlanen(rH, { vollstaendig: true }, dbAn([...AH, { id: 'b2', objekt: 'oh2', typ: 'BMA', anr: '118198', vertrag: 'Basis' }], [OA2, ON2]));
  pruefe(p.zeilen[0].ob[0].dbId === 'b2' && !(p.kuendigen || []).some(x => x.id === 'b1'), `R4 … auch wenn die Zeile dort schon zugeordnet ist (${JSON.stringify([zu(p), (p.kuendigen || []).map(x => x.id)])})`);
  // Gegenprobe: anderer Typ bzw. anders benanntes Objekt → weiter vorgeschlagen
  p = kundenPlanen([H, zA('Werk', 'Brandmeldeanlage', '118198', { sstr: 'Bahnhofstraße 248', sort: '30823 Garbsen', vertrag: 'Basis' })], { vollstaendig: true }, dbAn(AH, [OA2, ON2]));
  pruefe((p.kuendigen || []).some(x => x.id === 'b1'), `R4 Gegenprobe: anders benanntes Objekt → Kündigungsvorschlag bleibt (${JSON.stringify((p.kuendigen || []).map(x => x.id))})`);
}
// Runde 5, I-2 (Sonde c_kuend): die nicht vorgeschlagenen möglichen Doppel bleiben sichtbar – Liste „nicht vorgeschlagen – mögliches Doppel“ mit Grund, gezählt in nichtInListe
{
  const OA2 = { id: 'oA2', kunde: 'k1', name: 'Haus 1', strasse: 'Lindenweg 3', plz: '30161', ort: 'Hannover' }, OB2 = { id: 'oB2', kunde: 'k2', name: 'Halle', strasse: 'Am Markt 5', plz: '31134', ort: 'Hildesheim' };
  p = kundenPlanen([H, z('Schmidt Bau AG', '710', 'Halle', { ...AND, anr: '1', vertrag: 'Basis' })], { vollstaendig: true },
    dbAn([{ id: 'aA', objekt: 'oA2', typ: 'BMA', anr: '1', vertrag: 'Basis' }, { id: 'aB', objekt: 'oB2', typ: 'BMA', anr: '1', vertrag: 'Basis' }], [OA2, OB2]));
  const nv = (p.nichtVorgeschlagen || []).find(x => x.id === 'aA');
  pruefe(!(p.kuendigen || []).some(x => x.id === 'aA') && nv && /mögliches Doppel/.test(nv.grund) && p.nichtInListe === 1, `I-2 Zwilling: nicht vorgeschlagen, aber sichtbar und gezählt (${JSON.stringify([p.kuendigen, p.nichtVorgeschlagen, p.nichtInListe])})`);
  p = kundenPlanen([H, z('Schmidt Bau AG', '710', 'Halle', { ...AND, anr: '1', vertrag: 'Basis' })], {},
    dbAn([{ id: 'aA', objekt: 'oA2', typ: 'BMA', anr: '1', vertrag: 'Basis' }, { id: 'aB', objekt: 'oB2', typ: 'BMA', anr: '1', vertrag: 'Basis' }], [OA2, OB2]));
  pruefe(p.nichtInListe === 1, `I-2 Teilliste: mögliches Doppel in „nicht in dieser Liste“ gezählt (${p.nichtInListe})`);
}
// Runde 5, M-1 (Sonde I2a): Zeile mit einer Nr., die dieselbe Datei bei einem anders benannten Kunden führt, und Bestandskunde ohne Nr. mit gleichem Name und Anschrift →
// nicht sicher, Klärungsfall (Tabelle 4.3 Zeile 3, FP-Vorrang) – gleich, ob der Eigentümer der Nr. schon im Bestand ist (Import 1 = Import 2)
{
  const KMa = { id: 'kM', name: 'Kunststofftechnik Mahnke UG', nr: '22502', strasse: 'Ringstraße 173', plz: '49074', ort: 'Osnabrück' }, KDr = { id: 'kD', name: 'Druckerei Meinecke e.V.', nr: '', strasse: 'Bahnhofstraße 59', plz: '31134', ort: 'Hildesheim' };
  const rM = [H, z('Kunststofftechnik Mahnke UG', '22502', 'Seniorenwohnen', { str: 'Ringstraße 173', ort: '49074 Osnabrück', anr: '31103' }), z('Druckerei Meinecke e.V.', '22502', 'Druckerei', { str: 'Bahnhofstraße 59', ort: '31134 Hildesheim', anr: '77233' })];
  const sig = x => JSON.stringify({ stufe: x.stufe, grund: x.grund, kandidaten: x.kandidaten });
  const p2 = kundenPlanen(rM, {}, DB({ kunden: [KMa, KDr] })), p1 = kundenPlanen(rM, {}, DB({ kunden: [KDr] }));
  pruefe(kd(p2, 1).stufe === 'klaerung' && JSON.stringify(kd(p2, 1).kandidaten) === '["kD"]' && sig(kd(p1, 1)) === sig(kd(p2, 1)), `M-1 fremde Nr. + Bestandskunde ohne Nr.: Klärungsfall, Import 1 = Import 2 (${sig(kd(p1, 1))} / ${sig(kd(p2, 1))})`);
}
// Runde 5 (Endlauf 102 Liste 2, gleiche Datei umsortiert): doppelte Zeile wird gegen alle früheren Zeilen mit gleichem Schlüssel geprüft, nicht nur die erste –
// sonst hängt „doppelte Zeile“ von der Reihenfolge ab (zwei gleichnamige Objekte an verschiedenen Standorten, gleiche ANr)
{
  const zX = zA('Haus 8', 'Brandmeldeanlage', '35648', { sstr: 'Hafenstraße 147', sort: '31515 Wunstorf', tech: 'KROEGER SABINE' }), zY = zA('Haus 8', 'Brandmeldeanlage', '35648', { sstr: 'Ringstraße 2', sort: '31515 Wunstorf', tech: 'FISCHER ANNA' });
  for (const rows of [[zX, zY, zX], [zY, zX, zX]]) {
    p = kundenPlanen([H, ...rows], {}, DB());
    const dz = p.zeilen.filter(x => x.ob[0].doppelt);
    pruefe(dz.length === 1 && dz[0].zeile === 4, `R5 doppelte Zeile unabhängig von der Reihenfolge (${JSON.stringify(p.zeilen.map(x => [x.zeile, x.ob[0].doppelt]))})`);
  }
}
// Runde 5 (Endlauf 101 Liste 4, gleiche Datei umsortiert): zwei verträgliche Zeilen derselben Anlage in verschiedener Schreibweise („SIBE“/„Sicherheitsbeleuchtung“) –
// welche übernommen wird (und einen Klärungsfall trägt), hängt nicht von der Zeilenfolge ab
{
  const zS = zA('Kantine', 'SIBE', '3040'), zL = zA('Kantine', 'Sicherheitsbeleuchtung', '3040');
  const rep = rows => { const p_ = kundenPlanen([H, ...rows], {}, DB()); return p_.zeilen.find(x => !x.ob[0].doppelt).w.aart; };
  pruefe(rep([zS, zL]) === rep([zL, zS]), `R5 übernommene von zwei gleichwertigen Zeilen unabhängig von der Reihenfolge (${rep([zS, zL])} / ${rep([zL, zS])})`);
}
// Fix-Runde 1 (Simulator, große Läufe): Datei über MAX_ZEILEN wird abgeschnitten – die nicht gelesenen Zeilen dürfen keine Kündigung auslösen
{
  const { MAX_ZEILEN } = await import('../web/js/kundenplan.js');
  const fuell = Array.from({ length: MAX_ZEILEN }, (_, i) => z('Füll GmbH ' + i, String(90000 + i), 'Halle', { anr: 'F' + i }));
  p = kundenPlanen([H, ...fuell, zA('Haus A', 'Brandmeldeanlage', '1001', { vertrag: 'Basisvertrag' })], { vollstaendig: true }, dbV());
  pruefe(!(p.kuendigen || []).length && p.glob.some(([s, t]) => s === 'warnung' && /höchstens/.test(t)) && p.glob.some(([s, t]) => /Kündigung/.test(t)),
    `abgeschnittene Datei („vollständig“): keine Kündigungsvorschläge, Hinweis (${(p.kuendigen || []).length} ${JSON.stringify(p.glob.filter(([s]) => s !== 'info'))})`);
}
// T11 Fix-Runde 1 (Simulator Seed 104, zufällig, Liste 10 Z. 3474): Zeile im Kunden-Klärungsfall „mehrere mögliche Bestandskunden“ (Nr. trifft zwei aktive
// Kunden); ein dritter Kunde mit derselben Nr. ist in der Klärungsliste ausgeblendet (zugunsten eines der Kandidaten) und hat wieder eine Anlage mit Vertrag
// im Objekt der Zeile → diese Anlage ist mögliches Gegenstück des zurückgestellten Falls und wird bei „vollständig“ nicht zur Kündigung vorgeschlagen
{
  const K = [{ id: 'kh', name: 'Lindenhof Verwaltung GmbH', nr: '81233', strasse: 'Weg 1', plz: '30159', ort: 'Hannover', ausgeblendet: { datum: '2027-01-07', behalten: 'ka', fall: 'f1' } },
    { id: 'ka', name: 'Lindenhof Verwaltung GmbH', nr: '81233', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' },
    { id: 'kb', name: 'Lindenhof Verwaltung GmbH', nr: '81233', strasse: 'Weg 1', plz: '30159', ort: 'Hannover' }];
  const O = [{ id: 'oh', kunde: 'kh', name: 'Wohnanlage Lindenhof', strasse: '', plz: '', ort: '' }];
  const A = [{ id: 'ah', objekt: 'oh', typ: 'SAA', anr: '', bez: 'SAA', vertrag: 'Basis', soll: [false, true, false, true] }];
  p = kundenPlanen([H, z('Lindenhof Verwaltung GmbH', '81233', 'Wohnanlage Lindenhof', { typ: 'SAA/ELA-Anlage', vertrag: 'Basis' })], { vollstaendig: true }, DB({ kunden: K, objekte: O, anlagen: A }));
  pruefe(p.zeilen[0].kunde.stufe === 'klaerung', `Fix-Runde 1: Zeile im Kunden-Klärungsfall (${JSON.stringify(p.zeilen[0].kunde)})`);
  pruefe(!(p.kuendigen || []).some(k => k.id === 'ah'), `Fix-Runde 1: Anlage des ausgeblendeten Kunden mit gleicher Nr., gleichem Objekt und Typ nicht zur Kündigung vorgeschlagen (${JSON.stringify(p.kuendigen)})`);
}
// Lastenheft 16.12.2026 (G2): nach „Zusammenführen“ verschwindet die Gruppe aus „Ähnliche Schreibweisen“.
// Ursache: Ziel war der Name aus der Datei – der vorhandene Kunde blieb als ähnliches Paar zum Ziel stehen und wurde nicht zugeordnet.
{ const kd = (id, name, nr) => ({ id, name, nr, nrs: [] }), Dm = () => DB({ kunden: [kd('k1', 'Müller GmbH', '499')] }), Rm = [H, z('Mueller GmbH', '500', 'Haus M')];
  let q = kundenPlanen(Rm, {}, Dm()); pruefe(q.aehnlich.length === 1, 'G2: Bestand „Müller GmbH“ + Import „Mueller GmbH“ sind ähnlich');
  q = kundenPlanen(Rm, { zusammen: [{ namen: ['Mueller GmbH', 'Müller GmbH'], ziel: 'Mueller GmbH' }] }, Dm());
  pruefe(q.aehnlich.length === 0 && q.summe.kundenNeu === 0 && q.summe.kundenVorhanden === 1 && q.zeilen[0].kdiff.some(d => d.k === 'kname' && d.alt === 'Müller GmbH' && d.neu === 'Mueller GmbH'), 'G2 (a): Ziel = Importname → Gruppe weg, vorhandener Kunde wird zugeordnet und umbenannt (kein zweiter Kunde)');
  q = kundenPlanen(Rm, { zusammen: [{ namen: ['Mueller GmbH', 'Müller GmbH'], ziel: 'Müller GmbH' }] }, Dm());
  pruefe(q.aehnlich.length === 0 && q.summe.kundenNeu === 0, 'G2 (a): Ziel = Bestandsname → Gruppe weg, vorhandener Kunde');
  const R3n = [H, z('Muster und Partner GmbH', '400', 'Zentrale'), z('Muster u. Partner GmbH', '401', 'Lager'), z('Muster & Partner', '402', 'Büro')];
  q = kundenPlanen(R3n, { zusammen: [{ namen: ['Muster und Partner GmbH', 'Muster u. Partner GmbH', 'Muster & Partner'], ziel: 'Muster u. Partner GmbH' }] }, DB());
  pruefe(q.aehnlich.length === 0 && q.summe.kundenNeu === 1, 'G2 (b): drei Namen in einer Gruppe → Gruppe weg, ein Kunde'); }

console.log(`Kundenlisten-Tests: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
