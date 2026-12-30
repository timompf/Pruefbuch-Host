// Vorbelegung aus vorliegenden Daten (Vorgabe 19.12.2026, Teil F). Aufruf: node tests/vorbelegung_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const V = await import(pathToFileURL(BASIS + '/web/js/vorbelegung.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const KOPF = [['k01', 'Art der Arbeit', 'x', { o: ['Neuanlage', 'Erweiterung'], pf: 1 }], ['k02', 'Anlage errichtet nach', 'm', { o: ['DIN VDE 0833-2', 'DIN 14675'] }], ['k03', 'Baugenehmigung vom, von', 't', {}],
  ['k05', 'TAB (Feuerwehr, Stand)', 't', {}], ['k06', 'Kategorie Schutzumfang', 'x', { o: ['1 Vollschutz', '2 Teilschutz'] }], ['k07', 'Zentrale: Hersteller, Typ, Seriennummer', 't', { aus: 'zentrale' }],
  ['k08', 'Firmware-/Softwarestand', 't', { pf: 1 }], ['k09', 'Meldergruppen', 't', { aus: 'gruppen' }], ['k11', 'Fernalarm an / über', 't', {}]];
const letzte = { k01: 'Neuanlage', k02: ['DIN 14675', 'gibt es nicht mehr'], k03: '12.03.2024, Bauamt', k05: 'Hannover 2019', k06: '1 Vollschutz', k07: 'Hekatron Integral IP MX, SN 4711', k08: '8.2', k09: '3 automatisch / 1 Handfeuermelder', k11: '  ', k99: 'entfallen' };
const werte = { zentrale: 'Hekatron Integral IP MX', gruppen: '5 automatisch / 2 Handfeuermelder', firmware: '8.4', tab: 'Region Hannover, Stand 01/2025' };
const r = V.kopfVorbelegung(KOPF, { werte, letzte });
t(!('k01' in r.ibk), '„Art der Arbeit“ beschreibt diesen Auftrag und wird nie übernommen', r.ibk);
t(JSON.stringify(r.ibk.k02) === '["DIN 14675"]' && r.ibk.k03 === '12.03.2024, Bauamt' && r.ibk.k06 === '1 Vollschutz', 'Angaben der letzten Inbetriebnahme; Mehrfachwahl nur mit noch gültigen Werten', r.ibk);
t(r.ibk.k07 === 'Hekatron Integral IP MX, SN 4711', 'Zentrale: der vollständigere Eintrag der letzten Inbetriebnahme, wenn er zur Anlage passt', r.ibk.k07);
t(V.kopfVorbelegung(KOPF, { werte: { ...werte, zentrale: 'Esser IQ8' }, letzte }).ibk.k07 === 'Esser IQ8', 'Zentrale geändert: die Anlagendaten gelten');
t(r.ibk.k08 === '8.4' && r.ibk.k09 === '5 automatisch / 2 Handfeuermelder' && r.ibk.k05 === 'Region Hannover, Stand 01/2025', 'Firmware, Meldergruppen und TAB aus den aktuellen Daten', [r.ibk.k08, r.ibk.k09, r.ibk.k05]);
t(!('k11' in r.ibk) && !('k99' in r.ibk), 'leere und nicht mehr vorhandene Felder werden nicht übernommen');
t(r.aus.k03 === 'letzte' && r.aus.k08 === 'anlage' && r.aus.k09 === 'anlage' && r.aus.k07 === 'letzte' && Object.keys(r.aus).sort().join() === Object.keys(r.ibk).sort().join(), 'Herkunft je Feld', r.aus);
const ohne = V.kopfVorbelegung(KOPF, { werte: { zentrale: 'Esser IQ8' } });
t(JSON.stringify(ohne.ibk) === '{"k07":"Esser IQ8"}' && V.kopfVorbelegung(KOPF, {}).anzahl === 0 && ohne.anzahl === 1 && r.anzahl === Object.keys(r.ibk).length, 'ohne frühere Inbetriebnahme: nur die Anlagendaten; Anzahl', ohne);
t(V.kopfVorbelegung(KOPF, { letzte: { k06: 'gibt es nicht' } }).anzahl === 0, 'Auswahlwert, den es nicht mehr gibt, wird nicht übernommen');
// letzte abgeschlossene Inbetriebnahme derselben Anlage
const P = [{ id: 'p1', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgeschlossen', datum: '2024-03-01', ibk: { k03: 'alt' } }, { id: 'p2', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgeschlossen', datum: '2025-06-01', ibk: { k03: 'neu' } },
  { id: 'p3', anlage: 'a1', art: 'Inbetriebnahme', status: 'laufend', datum: '2026-01-01', ibk: { k03: 'läuft' } }, { id: 'p4', anlage: 'a2', art: 'Inbetriebnahme', status: 'abgeschlossen', datum: '2026-02-01', ibk: { k03: 'andere' } },
  { id: 'p5', anlage: 'a1', art: 'Wartung', status: 'abgeschlossen', datum: '2026-03-01' }, { id: 'p6', anlage: 'a1', art: 'Inbetriebnahme', status: 'abgeschlossen', datum: '2026-04-01', storno: true, ibk: { k03: 'storniert' } }];
t(V.letzteInbetriebnahme(P, 'a1')?.id === 'p2' && V.letzteInbetriebnahme(P, 'a3') === null && V.letzteInbetriebnahme([], 'a1') === null, 'letzte abgeschlossene, nicht stornierte Inbetriebnahme der Anlage', V.letzteInbetriebnahme(P, 'a1'));
// Startdialog: Zentralentyp aus der Anlage
t(JSON.stringify(V.zentraleVorwahl({ hersteller: 'Esser', modell: 'IQ8Control M' }, ['IQ8Control C', 'IQ8Control M'])) === '{"zhersteller":"Esser","ztyp":"IQ8Control M"}', 'Zentralentyp aus der Anlage: bekannter Typ wird gewählt');
t(JSON.stringify(V.zentraleVorwahl({ hersteller: 'Esser', modell: 'Sonderbau' }, ['IQ8Control C'])) === '{"zhersteller":"Esser","ztypfrei":"Sonderbau"}' && JSON.stringify(V.zentraleVorwahl({}, [])) === '{"zhersteller":""}', 'unbekannter Typ steht im Freitext; ohne Daten leer');
// ---------- Vorgabe 19.12.2026 (22:20): bei Aufträgen so viel wie möglich selbst ausfüllen – alles bleibt änderbar
// Inbetriebnahme: „Art der Arbeit“ aus der Auftragsart, Signalgeber aus der Geräteaufstellung
{ const e = V.kopfVorbelegung(KOPF, { werte: { ...werte, artDerArbeit: V.artDerArbeit('erweiterung') }, letzte });
  t(e.ibk.k01 === 'Erweiterung' && e.aus.k01 === 'auftrag' && V.artDerArbeit('neuanlage') === 'Neuanlage' && V.artDerArbeit('stoerung') === '' && V.artDerArbeit('') === '', '„Art der Arbeit“ kommt aus der Auftragsart (Erweiterung, Neuanlage), nie aus der letzten Inbetriebnahme', e.ibk.k01);
  t(!('k01' in V.kopfVorbelegung(KOPF, { werte: { artDerArbeit: 'gibt es nicht' } }).ibk), 'unbekannter Wert wird nicht gesetzt');
  const K2 = [...KOPF, ['k10', 'Art und Anzahl der Signalgeber, Anzahl der Alarmierungsbereiche', 't', {}]];
  const sg = V.signalgeberText([{ kat: 'signalgeber', bez: 'Sirene', typ: 'S1', anz: '8' }, { kat: 'signalgeber', bez: 'Sirene', typ: 'S1', anz: '4' }, { kat: 'signalgeber', bez: 'Blitzleuchte', anz: '' }, { kat: 'zentrale', bez: 'BMZ', anz: '1' }, null]);
  t(sg === '12 × Sirene S1, 1 × Blitzleuchte' && V.signalgeberText([]) === '' && V.signalgeberText(null) === '', 'Signalgeber: gleiche Typen zusammengefasst, nur Kategorie Signalgeber', sg);
  const f = V.kopfVorbelegung(K2, { werte: { signalgeber: sg }, letzte: { k10: '10 Sirenen, 2 Bereiche' } });
  t(f.ibk.k10 === '10 Sirenen, 2 Bereiche' && V.kopfVorbelegung(K2, { werte: { signalgeber: sg } }).ibk.k10 === sg, 'Signalgeber: Angabe der letzten Inbetriebnahme (mit Alarmierungsbereichen) geht vor, sonst die Geräteaufstellung', f.ibk.k10); }
// Auftrag anlegen: Techniker der Anlage, Titel und Grund des Besuches aus der Auftragsart
{ const a = V.auftragVorgabe({ anlage: { techniker: ' Tom Tech ' }, objekt: { name: 'Musterbau Halle' }, art: 'erweiterung' });
  t(a.techniker === 'Tom Tech' && a.titel === 'Erweiterung Musterbau Halle' && a.grund.join() === 'Weitere', 'Techniker der Anlage, Titel aus Auftragsart und Objekt, Grund „Weitere“', a);
  const s2 = V.auftragVorgabe({ anlage: {}, objekt: null, art: 'stoerung' });
  t(s2.techniker === '' && s2.titel === 'Störung' && s2.grund.join() === 'Störungsbeseitigung', 'Störung: Grund des Besuches „Störungsbeseitigung“; ohne Objekt nur die Art', s2);
  t(V.auftragVorgabe({ art: 'sonstiges', objekt: { name: 'X' } }).titel === '' && V.auftragVorgabe({}).titel === '' && V.auftragVorgabe({ art: 'neuanlage', objekt: { name: 'Halle 2' } }).titel === 'Neuanlage Halle 2' && V.auftragVorgabe({ art: 'meldertausch' }).titel === 'Meldertausch', 'Sonstiges: kein Titelvorschlag'); }
// Neues Objekt: Anschrift und Fahrzone des Kunden
t(JSON.stringify(V.objektVorgabe({ name: 'Musterbau GmbH', strasse: 'Hauptstr. 1', plz: '30159', ort: 'Hannover', fz: '2' })) === '{"strasse":"Hauptstr. 1","plz":"30159","ort":"Hannover","zone":"2"}' && JSON.stringify(V.objektVorgabe(null)) === '{}' && JSON.stringify(V.objektVorgabe({ ort: 'Peine' })) === '{"ort":"Peine"}', 'neues Objekt: Anschrift und Fahrzone des Kunden, nur was vorhanden ist');
// Termin: Zweck aus der Art des Schritts – nur, wenn die Liste ihn kennt
{ const Z = ['Wartung', 'Inbetriebnahme', 'Instandsetzung', 'Störungseinsatz', 'Sachverständigenabnahme', 'Unterweisung', 'Übergabe', 'Sonstiges'];
  t(V.terminZweck('ibn', Z) === 'Inbetriebnahme' && V.terminZweck('abnahme', Z) === 'Sachverständigenabnahme' && V.terminZweck('sv', Z) === 'Sachverständigenabnahme' && V.terminZweck('stoerung', Z) === 'Störungseinsatz' && V.terminZweck('uebergabe', Z) === 'Übergabe' && V.terminZweck('wartung', Z) === 'Wartung', 'Terminzweck aus dem Schritt');
  t(V.terminZweck('ibn', ['Sonstiges']) === '' && V.terminZweck('aenderung', Z) === '' && V.terminZweck('', Z) === '', 'unbekannter Schritt oder Zweck nicht in der Liste: kein Vorschlag'); }
// Sachverständigenabnahme: Sachverständiger der letzten Abnahme an derselben Anlage
{ const Ei = [{ anlage: 'a1', art: 'abnahme', datum: '2025-03-01', svName: 'TÜV Nord, Müller' }, { anlage: 'a1', art: 'sv', datum: '2026-02-01', svName: 'DEKRA, Schulz' }, { anlage: 'a1', art: 'abnahme', datum: '2026-05-01', svName: ' ' },
    { anlage: 'a2', art: 'abnahme', datum: '2026-06-01', svName: 'andere Anlage' }, { anlage: 'a1', art: 'abnahme', datum: '2026-07-01', svName: 'gelöscht', geloescht: true }, { anlage: 'a1', art: 'unterweisung', datum: '2026-08-01', svName: 'falsche Art' }];
  t(V.letzterSachverstaendiger(Ei, 'a1') === 'DEKRA, Schulz' && V.letzterSachverstaendiger(Ei, 'a3') === '' && V.letzterSachverstaendiger(null, 'a1') === '', 'Sachverständiger der jüngsten Abnahme mit Namen an dieser Anlage', V.letzterSachverstaendiger(Ei, 'a1')); }
// Bezeichnung einer neuen Anlage und Titel eines neuen Einsatzes folgen der gewählten Art, solange sie niemand von Hand geändert hat
t(V.folgtArt('', '', 'Brandmeldeanlage') === 'Brandmeldeanlage' && V.folgtArt('Brandmeldeanlage', 'Brandmeldeanlage', 'Einbruchmeldeanlage') === 'Einbruchmeldeanlage' && V.folgtArt('BMA Haupthaus', 'Brandmeldeanlage', 'Einbruchmeldeanlage') === 'BMA Haupthaus' && V.folgtArt(' ', 'x', 'Unterweisung') === 'Unterweisung', 'Vorschlag folgt der Art, eigener Text bleibt');
// ---------- Entscheidung 20.12.2026: Auftragsnummer vorschlagen; Einsatz mit dem einzigen offenen Auftrag der Anlage vorwählen
{ const AU = [{ nummer: 'A-2026-699', angelegt: '2026-12-01 08:00:00' }, { nummer: 'A-2026-700', angelegt: '2026-12-10 08:00:00' }, { nummer: 'INT-2026-0042', intern: true, angelegt: '2026-12-19 08:00:00' }, { nummer: 'Laufzettel Müller', angelegt: '2026-12-05 08:00:00' }];
  t(V.naechsteAuftragsnummer(AU) === 'A-2026-701', 'nächste Nummer nach dem Muster des zuletzt angelegten Auftrags; interne Aufträge zählen nicht', V.naechsteAuftragsnummer(AU));
  t(V.naechsteAuftragsnummer([...AU, { nummer: 'A-2026-701', angelegt: '2026-11-01 08:00:00' }]) === 'A-2026-702', 'vergebene Nummern werden übersprungen');
  t(V.naechsteAuftragsnummer([{ nummer: '0099', angelegt: 'b' }]) === '0100' && V.naechsteAuftragsnummer([{ nummer: '999', angelegt: 'b' }]) === '1000' && V.naechsteAuftragsnummer([{ nummer: '26/041-B', angelegt: 'b' }]) === '26/042-B', 'führende Nullen bleiben; es zählt die letzte Zifferngruppe');
  t(V.naechsteAuftragsnummer([{ nummer: 'Laufzettel', angelegt: 'z' }, { nummer: 'A-7', angelegt: 'a' }]) === 'A-8', 'trägt der jüngste Auftrag keine Ziffern, gilt der jüngste mit Ziffern');
  t(V.naechsteAuftragsnummer([]) === '' && V.naechsteAuftragsnummer(null) === '' && V.naechsteAuftragsnummer([{ nummer: 'ohne', angelegt: 'a' }]) === '' && V.naechsteAuftragsnummer([{ nummer: 'X-1', intern: true }]) === '', 'ohne Vorbild kein Vorschlag');
  t(V.naechsteAuftragsnummer([{ nummer: 'A-1', datum: '2026-01-01' }, { nummer: 'B-5', datum: '2026-06-01' }]) === 'B-6', 'ohne Anlagezeit entscheidet das Datum');
  t(V.einzigerAuftrag([{ id: 'x' }]) === 'x' && V.einzigerAuftrag([{ id: 'x' }, { id: 'y' }]) === '' && V.einzigerAuftrag([]) === '' && V.einzigerAuftrag(null) === '', 'genau ein offener Auftrag an der Anlage wird vorgewählt, sonst keiner'); }
// 20.12.2026 (geführtes Anlegen): die Fahrzone des Objekts steht als Vorschlag bereit, auch wenn die Anlage erst im Dialog gewählt wird
t(V.auftragVorgabe({ objekt: { name: 'H', zone: ' 2 ' } }).zone === '2' && V.auftragVorgabe({}).zone === '' && V.auftragVorgabe({ objekt: { name: 'H' } }).zone === '', 'Fahrzone aus dem Objekt, sonst leer');
t(V.folgtArt('Tom Tech', 'Tom Tech', 'Eva Elektro') === 'Eva Elektro' && V.folgtArt('Max', 'Tom Tech', 'Eva Elektro') === 'Max', 'Vorschlag (z. B. Techniker) folgt der gewählten Anlage, bis jemand selbst etwas einträgt');
console.log(`Vorbelegung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
