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
console.log(`Vorbelegung: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
