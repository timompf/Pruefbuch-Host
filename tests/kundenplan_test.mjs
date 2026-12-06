// Tests der Kundenlisten-Planung (Node, ohne Browser): node tests/kundenplan_test.mjs
import { kundenPlanen, plzOrt, typenVon, typZuordnen, technikerFinden, technikerLesbar, vertragZuordnen, nkey, aehnlichJa, kundenlisteZeilen, LISTE_KOPF, intervallVon } from '../web/js/kundenplan.js';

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
// 1.6.0 (Spec 4.3): früher Konflikt „nr_db“ mit Zuordnung zum Bestandskunden; jetzt Klärungsfall, Zeile zurückgestellt
pruefe(kl(p).length === 1 && kl(p)[0]?.grund === 'gleiche Kunden-Nr., anderer Name' && p.zeilen[0].status === 'klaerung' && !p.zeilen[0].kdiff.some(d => d.k === 'kname'), 'ganz anderer Name wird ein Klärungsfall');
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
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1' && !p.zeilen[0].kdiff.some(d => d.k === 'kname'), 'T4.3/4 neue Nr: sicher, aber keine Umbenennung ohne gleiche Kunden-Nr.');
p = kundenPlanen([H, z('Müller GmbH', '999', 'Halle', LIN)], {}, dbK({ ...KM, strasse: '', plz: '', ort: '' }));
pruefe(kd(p).stufe === 'klaerung' && p.zeilen[0].status === 'klaerung', `Name gleich, Anschrift nicht belegt (ergänzbar), keine gleiche Nr → im Zweifel Klärungsfall (${JSON.stringify(kd(p))})`);
// Zeile 5: Name gleich/ähnlich, Anschrift Widerspruch: verschiedene Kunden-Nrn. → neu + Hinweis; sonst Klärungsfall
p = kundenPlanen([H, z('Müller GmbH', '800', 'Halle', AND)], {}, dbK(KM));
pruefe(kd(p).stufe === 'neu' && !p.zeilen[0].kundeDb && p.zeilen[0].status === 'neu' && !kl(p).length && hatM(p, 'warnung', /ähnlicher Kunde vorhanden/), `T4.3/5 verschiedene Nrn → neu + Hinweis (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Müller GmbH', '800', 'Halle', AND)], {}, dbK({ ...KM, nr: '' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'Anschrift weicht ab' && kl(p).length === 1, `T4.3/5 Bestand ohne Nr → Klärungsfall (${JSON.stringify(kd(p))})`);
// Zeile 6: Name ähnlich (nicht gleich), Anschrift gleich oder ergänzbar → Klärungsfall „ähnlicher Name“
p = kundenPlanen([H, z('Müler Haustechnik GmbH', '800', 'Halle', LIN)], {}, dbK({ ...KM, name: 'Müller Haustechnik GmbH' }));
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
pruefe(kd(p).stufe === 'klaerung' && kd(p).kandidaten.slice().sort().join() === 'k1,k3' && p.zeilen.every(x => x.status === 'klaerung') && kl(p).length === 1 && kl(p)[0]?.zeilen.join() === '2,3', `T4.3/8 Kunden-Nrn. zweier Bestandskunden → ein Klärungsfall (${JSON.stringify(kl(p))})`);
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
pruefe(p.zeilen[0].ob[0].dbId === 'a1' && !p.zeilen[0].ob[0].diff.some(d => d.k === 'oadr') && hatM(p, 'konflikt', /Objektanschrift/), `Objektanschrift Widerspruch → Konflikt (${JSON.stringify(p.zeilen[0].ob[0].diff)})`);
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
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1' && !p.zeilen[0].m.some(([, t]) => /ähnlicher Kunde vorhanden/.test(t)), `Hinweis „ähnlicher Kunde vorhanden“ nur bei neuem Kunden (${JSON.stringify(p.zeilen[0].m)})`);
p = kundenPlanen([H, z('Müller GmbH', '999', 'Halle', LIN)], {}, dbK({ ...KM, strasse: '', plz: '', ort: '' }));
pruefe(kd(p).grund === 'gleicher Name, Anschrift nicht belegt' && p.zeilen[0].m.some(([, t]) => /Gleichnamiger Bestandskunde/.test(t) && !/Ähnlicher Bestandskunde/.test(t)), `eigener Text für „gleicher Name, Anschrift nicht belegt“ (${JSON.stringify(p.zeilen[0].m)})`);
// Tabelle 4.3 Zeile 2 wörtlich: Nr gleich + Name ähnlich + Widerspruch; Vorauswahl zusammengeschrieben: „Musterfirma“ = „Muster Firma“
p = kundenPlanen([H, z('Müler Haustechnik GmbH', '700', 'Halle', AND)], {}, dbK({ ...KM, name: 'Müller Haustechnik GmbH' }));
pruefe(kd(p).stufe === 'klaerung' && kd(p).grund === 'Anschrift weicht ab' && p.zeilen[0].status === 'klaerung', `T4.3/2 Nr gleich + Name ähnlich + Widerspruch → Klärung (${JSON.stringify(kd(p))})`);
p = kundenPlanen([H, z('Muster Firma GmbH', '', 'Halle', LIN)], {}, dbK({ ...KM, name: 'Musterfirma GmbH' }));
pruefe(kd(p).stufe === 'sicher' && kd(p).dbId === 'k1', `„Muster Firma GmbH“ = „Musterfirma GmbH“ + gleiche Anschrift, ohne Nr → sicher (${JSON.stringify(kd(p))})`);

console.log(`Kundenlisten-Tests: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
