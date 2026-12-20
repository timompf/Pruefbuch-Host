// Wiki der Auslieferung (web/wiki.json): gültiges JSON, Pflichtfelder, Querverweise und die Import-Anleitungen (Paket P3.1).
// Aufruf: node tests/wiki_test.mjs
import { readFileSync, readdirSync } from 'fs';
import path from 'path'; import { fileURLToPath } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };

let W = null;
try { W = JSON.parse(readFileSync(path.join(BASIS, 'web/wiki.json'), 'utf8')); } catch (e) { t(false, 'wiki.json ist gültiges JSON', e.message); }
const A = W?.artikel || [], nach = new Map(A.map(a => [a.id, a]));
t(W && /^\d{4}-\d{2}-\d{2}\.\d+$/.test(W.ausgabe) && /^\d{4}-\d{2}-\d{2}$/.test(W.stand), 'ausgabe und stand', W && [W.ausgabe, W.stand]);
t(W && W.ausgabe >= '2026-12-15.1' && W.stand >= '2026-12-15', 'ausgabe und stand hochgezählt', W && [W.ausgabe, W.stand]);
t(new Set(A.map(a => a.id)).size === A.length, 'Ids eindeutig');

// Schema wie bedienung-tasten
const FELDER = ['id', 'titel', 'kategorie', 'schlagworte', 'inhalt', 'quellen', 'status', 'version', 'geaendert', 'autor', 'bezug', 'sort'];
const vorlage = nach.get('bedienung-tasten');
t(vorlage && JSON.stringify(Object.keys(vorlage).sort()) === JSON.stringify([...FELDER].sort()), 'Feldsatz von bedienung-tasten', vorlage && Object.keys(vorlage));

const TITEL = {
  'bedienung-import': 'Anlagendaten importieren – Überblick',
  'bedienung-import-esser': 'Import: Esser (tools 8000)',
  'bedienung-import-hekatron': 'Import: Hekatron (Integral, IAC)',
  'bedienung-import-hertek': 'Import: Hertek (Penta)',
  'bedienung-import-notifier-nf': 'Import: Notifier NF-Zentralen (NF5000-PK)',
  'bedienung-import-inspire': 'Import: Notifier INSPIRE',
  'bedienung-import-tabellen': 'Import: Tabellen und Word-Verzeichnisse'
};
const HERSTELLER = ['bedienung-import-esser', 'bedienung-import-hekatron', 'bedienung-import-hertek', 'bedienung-import-notifier-nf', 'bedienung-import-inspire'];
const UEBERSCHRIFTEN = ['Export aus der Herstellersoftware', 'Was das Servicebuch daraus liest', 'Häufige Fehler'];
const hat = (a, u) => new RegExp(`^#{1,4}\\s+${u}\\s*$`, 'm').test(a.inhalt || '');

for (const [id, titel] of Object.entries(TITEL)) {
  const a = nach.get(id);
  t(!!a, `Artikel ${id} vorhanden`); if (!a) continue;
  t(JSON.stringify(Object.keys(a).sort()) === JSON.stringify([...FELDER].sort()), `${id}: genau die Felder des Schemas`, Object.keys(a));
  t(a.titel === titel, `${id}: Titel`, a.titel);
  t(a.kategorie === 'bedienung-importe' && a.status === 'freigegeben' && a.version >= 1 && a.autor === 'Servicebuch', `${id}: Kategorie, Status, Version, Autor`);
  t(Array.isArray(a.schlagworte) && a.schlagworte.length >= 3 && a.schlagworte.every(s => typeof s === 'string' && s), `${id}: Schlagworte`);
  t(typeof a.inhalt === 'string' && a.inhalt.length > 400, `${id}: Inhalt`);
  t(Array.isArray(a.quellen) && a.quellen.every(q => typeof q.titel === 'string' && q.titel && typeof q.stelle === 'string' && typeof q.pfad === 'string'), `${id}: Quellen {titel, stelle, pfad}`, a.quellen);
  t(Array.isArray(a.bezug) && a.bezug.length === 0, `${id}: bezug leer`);
  t(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(a.geaendert), `${id}: geaendert ISO`, a.geaendert);
  t(Number.isInteger(a.sort), `${id}: sort`);
}
for (const id of HERSTELLER) {
  const a = nach.get(id); if (!a) continue;
  t(a.quellen.length >= 1, `${id}: mindestens eine Quelle`);
  for (const u of UEBERSCHRIFTEN) t(hat(a, u), `${id}: Abschnitt „${u}“`);
}
// Überblick verweist auf alle Herstellerartikel und die Tabellen
const ueb = nach.get('bedienung-import');
for (const id of [...HERSTELLER, 'bedienung-import-tabellen']) t(ueb && ueb.inhalt.includes(`[[${id}]]`), `Überblick verweist auf ${id}`);
// Jeder Querverweis [[id]] in allen Artikeln zeigt auf einen vorhandenen Artikel
const kaputt = A.flatMap(a => [...String(a.inhalt || '').matchAll(/\[\[([a-z0-9\-_]+)(?:\|[^\]]+)?\]\]/gi)].map(m => m[1]).filter(z => !nach.has(z)).map(z => `${a.id} → ${z}`));
t(kaputt.length === 0, 'alle [[id]] zeigen auf vorhandene Artikel', kaputt);

t(nach.get('bedienung-import-hertek')?.inhalt.includes('Alte Excel-Datei (.xls): bitte in Excel als .xlsx speichern'), 'Hertek: Meldung zur alten Excel-Datei');
t(/Securiton/.test(nach.get('bedienung-import-hekatron')?.inhalt) && /Schrack/.test(nach.get('bedienung-import-hekatron')?.inhalt) && /BC216/.test(nach.get('bedienung-import-hekatron')?.inhalt), 'Hekatron: Securiton/Schrack und BC216');
// Hinweis auf das Handbuch des Herstellers; „unverändert hochladen“
for (const id of HERSTELLER) { const a = nach.get(id); if (!a) continue;
  t(/Handbuch/.test(a.inhalt), `${id}: Verweis auf das Handbuch des Herstellers`);
  t(/unverändert hochladen/.test(a.inhalt), `${id}: „unverändert hochladen“`); }
// 20.12.2026 (Timon): keine Quellenangaben von Drittanbietern, sachliche Anrede (kein „du“) in allen Import-Anleitungen
for (const id of Object.keys(TITEL)) { const a = nach.get(id); if (!a) continue;
  t(!/7systems|BMAcloud|Drittanbieter|Microsoft Support/i.test(JSON.stringify(a)), `${id}: keine Quellen von Drittanbietern`, a.quellen);
  t(!/\b(du|dein\w*|dir|dich)\b/.test(a.inhalt), `${id}: ohne „du“`, (a.inhalt.match(/[^\n]*\b(du|dein\w*)\b[^\n]*/) || [])[0]); }
// 20.12.2026 (Timon): Exportwege je Hersteller
const hk = inh => nach.get(inh)?.inhalt || '';
t(/Integral DataCenter[\s\S]{0,120}empfohlen|empfohlen[\s\S]{0,120}Integral DataCenter/i.test(hk('bedienung-import-hekatron')), 'Hekatron: DataCenter empfohlen');
t(/Anlagendaten erfassen/.test(hk('bedienung-import-hekatron')) && /Peripherie Assistant/.test(hk('bedienung-import-hekatron')) && /Service Assistant/.test(hk('bedienung-import-hekatron')) && /200 Einträge/.test(hk('bedienung-import-hekatron')), 'Hekatron: Anlagendaten erfassen, Peripherie Assistant, Service Assistant, kleiner Speicher');
t(/ConfigTool[\s\S]*Teilnehmer Info/.test(hk('bedienung-import-hertek')) && /ServiceTool/.test(hk('bedienung-import-hertek')) && /nur einzeln exportiert|einzeln exportieren/.test(hk('bedienung-import-hertek')), 'Hertek: ConfigTool und ServiceTool');
t(/essernet/.test(hk('bedienung-import-esser')) && /Kundendaten/.test(hk('bedienung-import-esser')) && /Anlagendokumentation/.test(hk('bedienung-import-esser')) && /kopieren/.test(hk('bedienung-import-esser')), 'Esser: Meldegruppen-Tabelle, Kundendaten-PDF, Anlagendokumentation');
t(/Ereignisspeicher[\s\S]{0,300}Verzeichnis/.test(hk('bedienung-import-inspire')) && /angezeigten Verzeichnis/.test(hk('bedienung-import-inspire')), 'Inspire: Zip und Ereignisspeicher aus dem Verzeichnis');

// P3.2: Tabulator-Fassungen, hilfreiche Meldung, Kundenliste auch .txt, .mdb im Ereignisspeicher-Dialog
const inh = id => nach.get(id)?.inhalt || '';
t(/Kundenliste[\s\S]*`\.txt`/.test(inh('bedienung-import').split('## Kundenliste')[1] || ''), 'Überblick › Kundenliste nennt auch .txt');
t(/Tabulator/.test(inh('bedienung-import-hekatron').split('## Was das Servicebuch daraus liest')[1]?.split('**Meldergruppen-Export')[0] || ''), 'Hekatron: Teilnehmerdaten auch mit Tabulator');
t(/Tabulator/.test(inh('bedienung-import-hertek')), 'Hertek: Teilnehmer auch mit Tabulator');
t(inh('bedienung-import-hekatron').includes('„Hekatron-Meldergruppenexport: Spalten bitte prüfen“'), 'Hekatron: Hinweis zum Meldergruppenexport');
for (const [id, wort] of [['bedienung-import-hekatron', 'Die Datei sieht nach Hekatron aus'], ['bedienung-import-hertek', 'Die Datei sieht nach Hertek aus'], ['bedienung-import-esser', 'Die Datei sieht nach Esser aus']])
  t(new RegExp(`\\*\\*Meldung:\\*\\* „${wort}`).test(inh(id)), `${id}: Meldung „${wort} …“ zitiert`);
t(/Anleitung: Wiki › Anlagendaten importieren/.test(inh('bedienung-import')), 'Überblick erklärt den Verweis in der Meldung');
// K3.2: Überblick erklärt das Anleitungsfenster
t(/## Die Anleitung im Import-Dialog/.test(inh('bedienung-import')) && /„Hilfe“/.test(inh('bedienung-import')) && /Escape|Schließen/.test(inh('bedienung-import')), 'K3.2: Überblick erklärt den Link „Hilfe“ (Fenster über dem Dialog, Schließen)');
t(/Hertek[^\n]*Tabulator|Tabulator[^\n]*Hertek/.test(inh('bedienung-import')), 'K3.2: Überblick nennt die Hertek-Liste mit Tabulator');
t(/\.mdb/.test(inh('bedienung-import').split('## Ereignisspeicher')[1]?.split('## Kundenliste')[0] || ''), 'Überblick › Ereignisspeicher: .mdb gehört in den Melder-Import');

// Meldungen des Programms stehen wörtlich im Code (Format im Artikel: **Meldung:** „…“ – **Abhilfe:** …)
const QUELLEN = ['web/js/importe.js', 'web/js/word.js', 'web/js/speicher.js', 'web/js/kundenimport.js', 'lib/importe.py', 'lib/mdb.py', 'server.py'].map(f => readFileSync(path.join(BASIS, f), 'utf8')).join('\n');
const meldungen = A.filter(a => TITEL[a.id]).flatMap(a => [...a.inhalt.matchAll(/\*\*Meldung:\*\* „(.+?)“ – \*\*Abhilfe:\*\*/g)].map(m => [a.id, m[1]]));
t(meldungen.length >= 15, 'genug Meldungen in „Häufige Fehler“', meldungen.length);
const fremd = meldungen.filter(([, m]) => !QUELLEN.includes(m)).map(([id, m]) => `${id}: ${m}`);
t(fremd.length === 0, 'jede zitierte Meldung steht wörtlich im Code', fremd);
for (const id of HERSTELLER) t(meldungen.some(([x]) => x === id), `${id}: mindestens eine Meldung`);

// Verweise im Programm, die die Artikel nennen, gibt es wirklich
t(/data-a="melderImport">Melder importieren/.test(readFileSync(path.join(BASIS, 'web/js/anlage.js'), 'utf8')), 'Schaltfläche „Melder importieren“ in der Anlagentechnik');
t(/Ereignisspeicher importieren/.test(readFileSync(path.join(BASIS, 'web/js/anlage.js'), 'utf8')), 'Schaltfläche „Ereignisspeicher importieren“');
t(/INSPIRE_MAX = 100 \* 1024 \* 1024/.test(QUELLEN) && /100 MB/.test(nach.get('bedienung-import-inspire')?.inhalt || ''), 'Inspire: Grenze 100 MB wie im Code');

// Kurzanleitungen (20.12.2026): je Anleitung eine eigene Seite in einer Unterkategorie von „Bedienung des Servicebuchs“; der Überblick verweist auf alle
const KAT = new Map((W?.kategorien || []).map(k => [k.id, k]));
const unterBedienung = id => { for (let k = KAT.get(id), n = 0; k && n < 5; k = KAT.get(k.eltern), n++) if (k.id === 'bedienung') return true; return false; };
for (const k of ['bedienung-einstieg', 'bedienung-arbeit', 'bedienung-editoren', 'bedienung-importe', 'bedienung-verwaltung']) t(KAT.get(k)?.eltern === 'bedienung', `Unterkategorie ${k}`);
const BED = A.filter(a => unterBedienung(a.kategorie));
t(BED.every(a => a.kategorie !== 'bedienung' || a.id === 'bedienung-anleitungen'), 'Bedienungsartikel stehen in Unterkategorien', BED.filter(a => a.kategorie === 'bedienung').map(a => a.id));
const UEB = nach.get('bedienung-anleitungen');
t(!!UEB && UEB.sort === 1, 'Überblick „Anleitungen“ vorhanden und vorn');
const ANL = ['bedienung-erste-schritte', 'bedienung-mein-bereich', 'bedienung-wartung', 'bedienung-inbetriebnahme', 'bedienung-melderpruefung', 'bedienung-maengel', 'bedienung-abschluss',
  'bedienung-auftrag', 'bedienung-zeiten', 'bedienung-plaene', 'bedienung-dokumente', 'bedienung-blockschaltbild', 'bedienung-steuermatrix'];
for (const id of ANL) { const a = nach.get(id);
  t(!!a && unterBedienung(a.kategorie) && a.status === 'freigegeben' && a.autor === 'Servicebuch', `Anleitung ${id} vorhanden`);
  if (a) { t(JSON.stringify(Object.keys(a).sort()) === JSON.stringify([...FELDER].sort()), `${id}: genau die Felder des Schemas`); t(a.inhalt.length > 600 && a.schlagworte.length >= 4, `${id}: Inhalt und Schlagworte`); } }
const ohneVerweis = BED.filter(a => a.id !== 'bedienung-anleitungen' && !/^bedienung-import-/.test(a.id) && !UEB?.inhalt.includes(`[[${a.id}]]`)).map(a => a.id);
t(ohneVerweis.length === 0, 'Überblick verweist auf jede Anleitung', ohneVerweis);
// Jeder Link „Hilfe“ im Programm zeigt auf einen vorhandenen Artikel, und jede Anleitung ist im Programm verlinkt
const JS = readdirSync(path.join(BASIS, 'web/js')).filter(f => f.endsWith('.js')).map(f => readFileSync(path.join(BASIS, 'web/js', f), 'utf8')).join('\n');
const LINKS = [...JS.matchAll(/anleitung(?:Link|A)\('([a-z0-9-]+)'\)/g)].map(m => m[1]);
t(LINKS.every(id => nach.has(id)), 'anleitungLink(…) zeigt auf vorhandene Artikel', LINKS.filter(id => !nach.has(id)));
const nichtVerlinkt = ANL.filter(id => !LINKS.includes(id));
t(nichtVerlinkt.length === 0, 'jede Anleitung ist im Programm verlinkt', nichtVerlinkt);

// Vorgabe 20.12.2026: große Erklärtexte stehen in der Hilfe, nicht in der Oberfläche (Einstellungen ausgenommen)
const RAUS = ['An der Anlage gehen kleinere Änderungen', 'Erkannt werden am Inhalt: Esser', 'Hekatron EventBuffer und Revisionsliste (CSV/XML)', 'Je Gruppe aus dem Import wählen:', 'Der Bestand bleibt bis zum Abschluss unverändert', 'Über Bluetooth kommen von selbst nur Stammdaten'];
t(RAUS.every(x => !JS.includes(x)), 'Erklärtexte aus der Oberfläche in die Hilfe verschoben', RAUS.filter(x => JS.includes(x)));
t(/zählt weiter in der Wartung/.test(nach.get('bedienung-inbetriebnahme')?.inhalt || ''), 'Hilfe Inbetriebnahme erklärt Bestand und „Ändern“');
t(/„Zusammenlegen“ \(Gruppen anhaken\)/.test(nach.get('bedienung-import')?.inhalt || ''), 'Hilfe Import erklärt Zusammenlegen/Aufteilen');

console.log(`${ok} ok, ${nok} Fehler`);
process.exit(nok ? 1 : 0);
