// Dokumentmodell (Spec 5, E1/E3/E4): Kopf mit drei Kacheln, Fuß, Dokumentname, Dokumente aus den Daten, Vorlagen. Aufruf: node tests/dokument_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const D = await import(pathToFileURL(BASIS + '/web/js/dokument.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
// E1
t(D.dokumentName('2026-12-08', 'Musterbau', 'Meldegruppenverzeichnis') === '2026-12-08-Musterbau-Meldegruppenverzeichnis', 'dokumentName');
t(D.dokumentName('2026-12-08', 'Müller & Söhne / Halle 2', 'Übergabebericht') === '2026-12-08-Mueller-Soehne-Halle-2-Uebergabebericht', 'dokumentName bereinigt Umlaute und Zeichen', D.dokumentName('2026-12-08', 'Müller & Söhne / Halle 2', 'Übergabebericht'));
const kopf = { kunde: 'Musterbau GmbH', kundeAdresse: 'Hauptstr. 1, 30159 Hannover', objekt: 'Musterbau', objektAdresse: 'Werkweg 5', kundenNr: '1001', auftragsNr: 'A-100' };
const h = D.dokumentHtml({ titel: 'Meldegruppenverzeichnis', kopf, bloecke: [{ art: 'kopfdaten' }, { art: 'text', titel: 'Hinweis', text: 'Zeile 1\nZeile 2' }, { art: 'tabelle', kopf: ['MG', 'Text'], zeilen: [['1', 'Flur']] }, { art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] }], fertig: '2026-12-08' }, { druckdatum: '2026-12-10' });
t((h.match(/class="kachel"/g) || []).length === 3, 'genau drei Kacheln im Kopf', (h.match(/class="kachel"/g) || []).length);
const fuss = h.slice(h.indexOf('<footer'), h.indexOf('</footer>'));
t(/2026-12-08-Musterbau-Meldegruppenverzeichnis/.test(fuss) && /10\.12\.2026/.test(fuss) && !/kachel/.test(fuss), 'Fuß links Name, rechts Druckdatum, keine Kachel', fuss);
t(/Seite <span class="seite"><\/span> \/ <span class="seiten"><\/span>/.test(h), 'Seitenzahl-Platzhalter im Kopf');
t(/Musterbau GmbH/.test(h) && /Werkweg 5/.test(h) && /A-100/.test(h) && /1001/.test(h), 'Kopfdaten Kunde, Objekt, Kunden- und Auftragsnummer');
t(/<table/.test(h) && /Flur/.test(h) && /Zeile 1<br>Zeile 2/.test(h), 'Tabellen- und Textblock');
t(D.dokumentHtml({ titel: 'X', kopf, bloecke: [], logo: 'data:image/png;base64,AAA' }, { druckdatum: '2026-12-10' }).includes('<img class="logo"'), 'Logo eingebettet');
const h2 = D.dokumentHtml({ titel: '<script>', kopf: { ...kopf, kunde: '<b>x</b>' }, bloecke: [{ art: 'text', text: '<img src=x>' }] }, { druckdatum: '2026-12-10' });
t(!/<script>|<b>x<\/b>|<img src=x>/.test(h2), 'Inhalte werden maskiert');
// E3
const a = { id: 'a1', anr: '4711', hersteller: 'Hekatron', steuer: [{ id: 's1', gruppe: 'Lüftung EG', art: 'Lüftung', anz: '2', durch: 'MG 1-3' }], geraeteliste: [{ bez: 'BMZ', hersteller: 'Hekatron', typ: 'Integral', anz: '1' }] };
const entwurf = { gruppen: { 1: { mg: 1, art: 'ORM', text: 'Flur EG', bestand: true, melder: { 1: { nr: 1, status: 'bestand' }, 2: { nr: 2, status: 'bestand' } } }, 2: { mg: 2, art: 'DKM', typ: 'hand', text: 'Ausgänge', melder: { 1: { nr: 1, status: 'neu', ort: 'Ausgang Nord' }, 2: { nr: 2, status: 'entfaellt' } } } } };
const p = { id: 'p1', art: 'Inbetriebnahme', datum: '2026-12-08', ergebnis: 'Anlage betriebsbereit', i_zentrale: { z01: { e: 'OK' } }, m_2: { 1: { e: 'ok' } }, no_x: { id: 'x', art: 'protokoll', text: 'Melder 3/4 neu beschriftet', ts: '1' } };
const ctx = { kopf, unterwiesen: [{ name: 'Herr Meier', funktion: 'Hausmeister' }], messpunkte: [{ art: 'schall', nr: '1', ort: 'Flur', ruhe: 48, alarm: 72 }], katalog: { abschnitte: [{ id: 'zentrale', t: 'Zentrale', p: [['z01', 'BMZ verdrahtet', 'p']] }] } };
const mg = D.dokumentAusDaten('mgverz', a, entwurf, p, ctx);
const mgt = mg.bloecke.find(b => b.art === 'tabelle');
t(mgt && mgt.zeilen.length === 2 && mgt.zeilen[0][0] === '1' && mgt.zeilen[0].includes('2') && mgt.zeilen[1].includes('1'), 'Meldegruppenverzeichnis: je Gruppe eine Zeile mit Anzahl (ohne entfallene)', mgt);
const ge = D.dokumentAusDaten('geraete', a, entwurf, p, { ...ctx, melderName: k => ({ ORM: 'Optischer Rauchmelder', DKM: 'Druckknopfmelder' })[k] || k }), get = ge.bloecke.filter(b => b.art === 'tabelle');
t(get.length === 1 && JSON.stringify(get[0].kopf) === JSON.stringify(['Anzahl', 'Bezeichnung', 'Hersteller', 'Gerätetyp', 'VdS-Nummer']), 'Geräteverzeichnis: genau eine Tabelle mit fünf Spalten (ohne MG)', get);
t(get[0].zeilen.some(z => z.includes('BMZ')) && get[0].zeilen.some(z => z[0] === '1' && z[1] === 'Druckknopfmelder' && z[3] === 'Druckknopfmelder (Typ unbekannt)') && !get[0].zeilen.some(z => z.includes('Ausgang Nord')), 'Geräteverzeichnis: Geräte und Melder zusammengefasst', get);
{ // Abschluss-Review Paket D: Melder mit Typ aus dem Import erhalten den Hersteller der Anlage (a.hersteller)
  const z = D.dokumentAusDaten('geraete', a, entwurf, p, { ...ctx, teilnehmer: [{ rolle: 'melder', mg: 2, nr: 1, typ: 'DM-X 9' }], melderName: k => k }).bloecke.find(b => b.art === 'tabelle').zeilen;
  t(z.some(r => r[3] === 'DM-X 9' && r[2] === 'Hekatron'), 'Geräteverzeichnis: Melder mit Importtyp → Hersteller der Anlage', z); }
const sm = D.dokumentAusDaten('steuermatrix', a, entwurf, p, ctx).bloecke.find(b => b.art === 'tabelle');
t(sm && sm.zeilen.length === 1 && sm.zeilen[0].includes('Lüftung EG'), 'Steuermatrix: je Steuerung eine Zeile', sm);
const ip = D.dokumentAusDaten('ibnprotokoll', a, entwurf, p, ctx), ipt = JSON.stringify(ip);
t(/BMZ verdrahtet/.test(ipt) && /OK/.test(ipt) && /Flur/.test(ipt) && /DKM/.test(ipt) && /Melder 3\/4 neu beschriftet/.test(ipt) && /1 in Betrieb genommen/.test(ipt), 'IBN-Protokoll: Punkte, Messwerte, in Betrieb genommene Melder je Typ, Bemerkungen', ipt.slice(0, 600));
const ue = JSON.stringify(D.dokumentAusDaten('uebergabe', a, entwurf, p, ctx));
t(/Herr Meier/.test(ue) && /voll funktionsfähig/.test(ue) && /aufgeschaltet/.test(ue) && /Restarbeiten/.test(ue), 'Übergabebericht: Eckdaten, Personen, Bestätigung', ue.slice(0, 400));
const sc = JSON.stringify(D.dokumentAusDaten('schallmessung', a, entwurf, p, ctx)); t(/Flur/.test(sc) && /72/.test(sc), 'Schallmessprotokoll');
// E4
const bl = D.vorlageZuBloecken({ absaetze: ['Kunde:', 'Objekt:', 'Bitte beachten Sie die Hinweise.'], tabellen: [[['MG', 'Text'], ['1', 'Flur']]] });
t(bl[0].art === 'kopfdaten' && bl.some(b => b.art === 'tabelle' && b.kopf[0] === 'MG') && bl.some(b => b.art === 'text' && /Hinweise/.test(b.text)), 'Vorlage → kopfdaten, tabelle, text', bl);
t(bl.findIndex(b => b.art === 'text') > 0, 'Reihenfolge der Vorlage');
// 1.9.0 (B10): Unterweisungsprotokoll nur mit angehakten Punkten, Teilnehmer mit Funktion/Telefon/Berechtigungen; Übergabebericht mit Verweis
{ const an = { typ: 'BMA', anr: 'A-1', hersteller: 'Esser', modell: 'IQ8' }, ew = { gruppen: { 1: { mg: 1, melder: { 1: { nr: 1 }, 2: { nr: 2 } } } } };
  const u = D.dokumentAusDaten('unterweisung', an, ew, null, { unterweisung: { datum: '2026-12-10', dauer: '2', unterweisender: 'Anna', qualifikation: 'Fachkraft', personen: [{ name: 'Herr Meier', funktion: 'Haustechnik', telefon: '0511 1', schluessel: true }], punkte: [{ gruppe: 'Anzeigen', punkte: ['Anzeigen erklärt'] }] }, typName: 'Brandmeldeanlage' });
  const txt = JSON.stringify(u.bloecke);
  t(u.titel === 'Unterweisungsprotokoll' && txt.includes('Anzeigen erklärt') && txt.includes('Herr Meier') && txt.includes('0511 1') && txt.includes('Fachkraft') && txt.includes('1 / 2') && u.bloecke.some(b => b.art === 'unterschrift' && b.rollen.includes('Herr Meier')), 'Unterweisungsprotokoll aus der Phase', u.bloecke);
  const ue = D.dokumentAusDaten('uebergabe', an, ew, { bem: '' }, { uebergabePhase: { datum: '2026-12-11', uebergebender: 'Anna', uebernehmender: 'Herr Meier', punkte: [{ gruppe: 'Dokumentation', punkte: ['Pläne übergeben'] }] }, unterweisungDok: { datum: '2026-12-10', rev: 1 } });
  const t2 = JSON.stringify(ue.bloecke);
  t(t2.includes('Pläne übergeben') && t2.includes('Herr Meier') && t2.includes('Unterweisungsprotokoll vom 10.12.2026 (R01)'), 'Übergabebericht mit Punkten und Verweis', ue.bloecke); }
// 1.9.0 (B7): Abnahmeprotokoll, Mängelbericht, IBN-Protokoll mit Mängeln der Phase
{ const an = { typ: 'BMA', anr: 'A-1' };
  const ab = D.dokumentAusDaten('abnahme', an, {}, null, { abnahme: { datum: '2026-12-12', svName: 'Dipl.-Ing. Muster', svDatum: '2026-12-12', svErgebnis: 'geringfügige Mängel', maengel: [{ ort: 'MG 2', text: 'Laufkarte veraltet', status: 'offen' }] } });
  const j1 = JSON.stringify(ab.bloecke);
  t(ab.titel === 'Abnahmeprotokoll' && j1.includes('Dipl.-Ing. Muster') && j1.includes('geringfügige Mängel') && j1.includes('Laufkarte veraltet'), 'Abnahmeprotokoll', ab.bloecke);
  const mb = D.dokumentAusDaten('maengelbericht', an, {}, null, { maengel: [{ ort: 'Anlage', text: 'Akku schwach', art: 'Defekt', datum: '2026-11-01', quelle: 'Wartung' }] });
  t(mb.titel === 'Mängelbericht' && JSON.stringify(mb.bloecke).includes('Akku schwach') && JSON.stringify(mb.bloecke).includes('01.11.2026'), 'Mängelbericht', mb.bloecke);
  const ib = D.dokumentAusDaten('ibnprotokoll', an, {}, { datum: '2026-12-01', ergebnis: 'ok' }, { ibnMaengel: [{ ort: 'MG 1', text: 'Melder fehlt', status: 'offen' }] });
  t(JSON.stringify(ib.bloecke).includes('Mängel der Inbetriebnahme') && JSON.stringify(ib.bloecke).includes('Melder fehlt'), 'IBN-Protokoll mit Mängeln der Phase', ib.bloecke); }
// IBN mit Checkliste „Abnahme & Aufschaltung“ (Review TAB-Checklisten, Important 4)
{ const an = { typ: 'BMA', bez: 'BMZ' }, K = { abschnitte: [{ id: 'aufschaltung', t: 'Aufschaltung an die Feuerwehr', checkliste: true, p: [['w6', 'ÜE-Nr.', 't']] }, { id: 'zentrale', t: 'Zentrale', p: [['z1', 'BMZ verdrahtet', 'p']] }] };
  const p = { datum: '2026-12-11', ergebnis: 'ok', ckab: true, i_zentrale: { z1: { e: 'OK' } }, i_aufschaltung: { w6: { wert: 'alt' } } };
  const ib = D.dokumentAusDaten('ibnprotokoll', an, {}, p, { katalog: K, checkliste: { tab: 'Region Hannover, Stand 01/2025', gruppen: [{ gruppe: 'Aufschaltung', punkte: ['Hauptmelder-Nr. / ÜE-Nr.: HM 4711'] }] } }), j = JSON.stringify(ib.bloecke);
  // Lastenheft 16.12.2026 (2.7): Der Abschnitt „Abnahme und Aufschaltung“ entfällt im Protokoll (Karte auf der IBN-Übersicht)
  t(!j.includes('Abnahme und Aufschaltung') && !j.includes('HM 4711') && !j.includes('Aufschaltung an die Feuerwehr') && j.includes('BMZ verdrahtet'), 'IBN-Dokument ohne Checkliste und ohne Checklisten-Abschnitte', ib.bloecke); }
// Blockschaltbild-Blatt: Firmenlogo im Schriftfeld statt des Firmennamens (Rückmeldung 12.12.2026); nur Bilddaten
{ const svg = '<svg class="blatt"><g class="schriftfeld"><!--bsb-logo--><text>Errichter GmbH</text><!--/bsb-logo--></g></svg>', logo = 'data:image/png;base64,iVBORw0KGgo=';
  const mit = D.dokumentHtml({ titel: 'B', kopf: {}, bloecke: [{ art: 'svg', blatt: true, svg }], logo }), ohne = D.dokumentHtml({ titel: 'B', kopf: {}, bloecke: [{ art: 'svg', blatt: true, svg }] });
  const boese = D.dokumentHtml({ titel: 'B', kopf: {}, bloecke: [{ art: 'svg', blatt: true, svg }], logo: 'javascript:alert(1)' });
  const feld = h => (h.match(/<g class="schriftfeld">[\s\S]*?<\/g>/) || [''])[0];
  t(feld(mit).includes('<image') && feld(mit).includes(logo) && !feld(mit).includes('Errichter GmbH'), 'Blatt: Logo ersetzt den Firmennamen im Schriftfeld', feld(mit));
  t(feld(ohne).includes('Errichter GmbH') && !feld(ohne).includes('<image'), 'Blatt ohne Logo: Firmenname bleibt');
  t(feld(boese).includes('Errichter GmbH') && !feld(boese).includes('<image'), 'Blatt: nur Bilddaten als Logo (keine anderen Adressen)'); }
// Lastenheft 16.12.2026 (2.5, D3/D4): Zeilen sortieren und verschieben (Leerzeilen trennen Abschnitte und bleiben stehen)
{ const Z = [['10', 'Halle'], ['9', 'Büro'], ['2', 'Flur'], ['', ''], ['30', 'Lager'], ['4', 'Keller']];
  const s1 = D.zeilenSortieren(Z, 0, 1);
  t(s1.map(z => z[0]).join() === '2,9,10,,4,30', 'Zahlen numerisch („10“ nach „9“), je Abschnitt, Leerzeile bleibt', s1);
  t(D.zeilenSortieren(Z, 0, -1).map(z => z[0]).join() === '10,9,2,,30,4', 'absteigend');
  t(D.zeilenSortieren(Z, 1, 1).map(z => z[1]).join() === 'Büro,Flur,Halle,,Keller,Lager', 'Text mit deutscher Sortierung');
  t(D.zeilenSortieren(s1, 0, 0, Z) === Z || JSON.stringify(D.zeilenSortieren(s1, 0, 0, Z)) === JSON.stringify(Z), 'Richtung 0: ursprüngliche Reihenfolge');
  t(Z[0][0] === '10', 'Eingabe bleibt unverändert');
  t(D.zeileVerschieben(Z, 2, 0).map(z => z[0]).join() === '2,10,9,,30,4' && D.zeileVerschieben(Z, 0, 2).map(z => z[0]).join() === '9,2,10,,30,4', 'Zeile verschieben (3 → 1 und zurück)');
  t(D.zeileVerschieben(Z, 9, 0) === Z || D.zeileVerschieben(Z, 9, 0).length === 6, 'ungültig: unverändert'); }
// Lastenheft 16.12.2026 (2.8): Prüfprotokoll als Dokument – Block „html“ (Inhalt aus den Prüfdaten), ohne Skripte und Ereignis-Attribute
{ const h = D.dokumentHtml({ titel: 'Wartungsprotokoll', kopf: {}, bloecke: [{ art: 'html', html: '<h2>Prüfpunkte</h2><table><tr><td class="rot" onclick="x()">Nicht OK</td></tr></table><script>alert(1)</script><iframe src="file:///etc"></iframe>' }] });
  t(h.includes('class="protokollinhalt"') && h.includes('<h2>Prüfpunkte</h2>') && h.includes('Nicht OK') && !/<script|onclick|<iframe/i.test(h.split('protokollinhalt')[1] || ''), 'Block html: Inhalt im Rahmen, ohne Skript/Ereignis/iframe', h.slice(-400));
  t(D.ARTEN.pruefprotokoll === 'Prüf- und Wartungsprotokoll', 'Dokumentart pruefprotokoll'); }
// Lastenheft 16.12.2026 (2.6, E1): das Dokument ersetzt das Abschlussprotokoll – offene Melder und Bemerkung dazu stehen darin
// Teil F (19.12.2026): pauschaler Hinweis statt Aufzählung – das Dokument nennt keine einzelnen Melder mehr
{ const ib = D.dokumentAusDaten('ibnprotokoll', { typ: 'BMA', bez: 'BMZ' }, {}, { datum: '2026-12-17', ergebnis: 'ok', abschlussBem: 'Hubsteiger fehlte' }, { offeneMelder: ['1/3', '2/1'], melderGesamt: 40 }), j = JSON.stringify(ib.bloecke);
  t(j.includes('Noch zu prüfende Melder vorhanden: 2 von 40.') && !j.includes('1/3') && j.includes('Hubsteiger fehlte'), 'IBN-Dokument: pauschaler Hinweis auf noch zu prüfende Melder mit Bemerkung, ohne Aufzählung', ib.bloecke);
  const ohne = JSON.stringify(D.dokumentAusDaten('ibnprotokoll', { typ: 'BMA', bez: 'BMZ' }, {}, { datum: '2026-12-17', ergebnis: 'ok' }, { offeneMelder: ['1/3'] }).bloecke);
  t(ohne.includes('Noch zu prüfende Melder vorhanden: 1.') && !D.dokumentAusDaten('ibnprotokoll', { typ: 'BMA', bez: 'BMZ' }, {}, { datum: '2026-12-17', ergebnis: 'ok' }, {}).bloecke.some(b => /Noch zu prüfende/.test(b.titel || '')), 'ohne Gesamtzahl nur die Anzahl; nichts offen: kein Block', ohne); }
// 16.12.2026 (2.6, E1): wie das bisherige Abschlussprotokoll auch die STIPA-Messwerte
{ const ib = D.dokumentAusDaten('ibnprotokoll', { typ: 'BMA', bez: 'BMZ' }, {}, { datum: '2026-12-17', ergebnis: 'ok' }, { messpunkte: [{ art: 'stipa', nr: 1, ort: 'Halle', sti: 0.62 }] }), j = JSON.stringify(ib.bloecke);
  t(j.includes('Messwerte STIPA') && j.includes('0.62'), 'IBN-Dokument mit STIPA-Messwerten', ib.bloecke); }
// 2.5 D3/D4: „neu einlesen“ mit Handreihenfolge – Zeilen nach dem Schlüssel (erste Spalte) wie bisher, Leerzeilen bleiben, Neue ans Ende, Entfallene fehlen
{ const alt = [{ art: 'kopfdaten' }, { art: 'tabelle', kopf: ['MG', 'Text'], zeilen: [['3', 'a'], ['', ''], ['1', 'b'], ['7', 'weg']] }];
  const neu = [{ art: 'kopfdaten' }, { art: 'tabelle', kopf: ['MG', 'Text'], zeilen: [['1', 'B'], ['2', 'neu'], ['3', 'A']] }];
  const r = D.handfolgeUebernehmen(alt, neu);
  t(JSON.stringify(r[1].zeilen) === JSON.stringify([['3', 'A'], ['', ''], ['1', 'B'], ['2', 'neu']]), 'Handreihenfolge beim Neueinlesen', r[1].zeilen); }
// 20.12.2026: Spaltenbreiten im Editor nach Inhalt (Prüfpunkt breit, Ergebnis schmal; Foto „Anordnung Dokument-Editor“)
{ const A = D.spaltenAnteile(['Prüfpunkt', 'Ergebnis', 'Bemerkung'], [['Zentrale in eigenem, trockenem Raum, frei zugänglich', 'OK', ''], ['BMZ-Standort ausgeschildert', 'OK', '']]);
  t(A.length === 3 && Math.abs(A.reduce((x, y) => x + y, 0) - 100) < 0.01, 'Anteile summieren sich auf 100', A);
  t(A[0] > 55 && A[1] < 20 && A[2] < 20, 'lange Spalte breit, kurze schmal', A);
  const B = D.spaltenAnteile(['A', 'B'], [['x'.repeat(500), '']]);
  t(B[1] >= 10, 'Mindestbreite auch neben sehr langem Text', B);
  const C = D.spaltenAnteile([], [['1', '2', '3']]);
  t(C.length === 3 && C.every(x => Math.abs(x - 100 / 3) < 0.01), 'ohne Kopf: Spaltenzahl aus den Zeilen, gleich breit', C);
  t(JSON.stringify(D.spaltenAnteile([], [])) === '[100]', 'leere Tabelle: eine Spalte'); }
console.log(`Dokument: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
