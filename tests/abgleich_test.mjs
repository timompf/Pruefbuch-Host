// Abgleich-Grundlagen (Namen, Anschriften, Anlagennummern, Fachwörterbuch). Aufruf: node tests/abgleich_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const A = await import(pathToFileURL(BASIS + '/web/js/abgleich.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x ?? ''); } };

// Namen
const n = (a, b) => A.nameVergleich(a, b).stufe;
for (const [a, b] of [['Müller GmbH', 'MÜLLER GMBH'], ['Elektro Schmidt GmbH', 'Elektro-Schmidt GmbH'], ['Beispiel & Partner GmbH', 'Beispiel und Partner GmbH'],
  ['Hans Müller GmbH', 'Müller, Hans GmbH'], ['Musterfirma GmbH', 'Muster Firma GmbH'], ['Elektro Müller GmbH', 'Elektro Mueller GmbH'], ['Beispiel u. Partner GmbH', 'Beispiel & Partner GmbH']])
  t(n(a, b) === 'gleich' && n(b, a) === 'gleich', `Name gleich: ${a} / ${b}`, A.nameVergleich(a, b));
for (const [a, b] of [['Schmidt Gebäudeservice', 'Schmidt Gebäudeservcie'], ['ABC Gebäudetechnik', 'ABC Gebäudetechnik GmbH'], ['Beispiel Elektrotechnik GmbH', 'Beispiel Elektrotechnik']])
  t(n(a, b) === 'aehnlich' && n(b, a) === 'aehnlich', `Name ähnlich: ${a} / ${b}`, A.nameVergleich(a, b));
t(n('Müller GmbH', 'Meyer GmbH') === 'verschieden', 'Müller/Meyer verschieden', A.nameVergleich('Müller GmbH', 'Meyer GmbH'));
t(n('Elektro Müller GmbH', 'Heizung Becker GmbH') === 'verschieden', 'ganz anders verschieden');
t(n('', 'Müller') === 'verschieden', 'leerer Name verschieden');
const k = A.nameSchluessel('Müller, Hans GmbH');
t(k.rf === 'gmbh' && k.woerter.join(' ') === 'hans mueller' && k.schluessel === 'hans mueller', 'nameSchluessel', k);
t(A.nameSchluessel('Beispiel GmbH & Co. KG').rf === 'gmbh co kg' && A.nameSchluessel('Beispiel GmbH & Co. KG').woerter.join(' ') === 'beispiel', 'GmbH & Co. KG', A.nameSchluessel('Beispiel GmbH & Co. KG'));
t(A.nameSchluessel('Meier e.K.').rf === 'ek' && A.nameSchluessel('Meier e.K.').schluessel === 'meier', 'e.K.');
t(A.nameSchluessel('Test').rf === '', 'ohne Rechtsform');

// Anschrift
const ad = (s1, p1, o1, s2, p2, o2) => A.adrVergleich(A.adresse(s1, p1, o1), A.adresse(s2, p2, o2));
t(ad('Hauptstr. 12a', '30159', 'Hannover', 'Hauptstraße 12 a', '30159', 'Hannover') === 'gleich', 'Hauptstr. 12a = Hauptstraße 12 a');
t(ad('Haupt-Strasse 3', '30159', 'Hannover', 'Hauptstr 3', '30159', 'hannover') === 'gleich', 'strasse = str');
t(ad('Hauptstr. 12', '', '', 'Hauptstr. 12', '30159', 'Hannover') === 'ergaenzbar', 'leere Seite ergänzbar');
t(ad('', '', '', 'Hauptstr. 12', '30159', 'Hannover') === 'ergaenzbar', 'alles leer ergänzbar');
t(ad('Hauptstr. 12', '30159', 'Hannover', 'Hauptstr. 12', '30161', 'Hannover') === 'widerspruch', 'andere PLZ widerspruch');
t(ad('Hauptstr. 12', '30159', 'Hannover', 'Hauptstr. 14', '30159', 'Hannover') === 'widerspruch', 'andere Hausnummer widerspruch');
t(ad('', '', '', '', '', '') === 'gleich', 'beide leer gleich');
const a1 = A.adresse('Hauptstraße 12 a', '3159', 'Hannover');
t(a1.str === 'hauptstr' && a1.nr === '12a' && a1.plz === '03159' && a1.ort === 'hannover', 'adresse zerlegt', a1);

// Anlagennummer
const an = A.anrVergleich;
t(an('1001', '1001') === 'gleich' && an(' 1001 ', '1001') === 'gleich' && an('a-1', 'A-1') === 'gleich', 'ANr gleich');
t(an('01001', '1001') === 'aehnlich' && an('A-1001', 'A1001') === 'aehnlich' && an('1-001', '1001') === 'aehnlich', 'ANr ähnlich');
t(an('1001', '1002') === 'verschieden', 'ANr verschieden');
t(an('', '1001') === 'leer' && an('1001', ' ') === 'leer' && an('', '') === 'leer', 'ANr leer');

// Typen
const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, RWA: { name: 'Rauch- und Wärmeabzugsanlage', kurz: 'RWA' },
  SAA: { name: 'Sprachalarmierungsanlage', kurz: 'SAA' }, FSA: { name: 'Feststellanlage', kurz: 'FSA' }, SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SiBe' } };
const ta = x => A.typAus(x, TYPEN, {});
t(ta('SIBE')?.key === 'SIBE' && ta('Sicherheitsbeleuchtung')?.key === 'SIBE' && ta('Notbeleuchtung')?.key === 'SIBE', 'SIBE-Synonyme');
t(ta('Sicherheitsbeleuchtung').synonym === false && ta('Notbeleuchtung').synonym === true, 'synonym-Flag', [ta('Sicherheitsbeleuchtung'), ta('Notbeleuchtung')]);
t(ta('Brandmeldeanlage')?.key === 'BMA' && ta('BMA')?.key === 'BMA' && ta('Brandmelderanlage')?.key === 'BMA', 'BMA');
t(ta('Einbruchmeldeanlage')?.key === 'EMA' && ta('EMA/ÜMA')?.key === 'EMA' && ta('Überfallmeldeanlage')?.key === 'EMA', 'EMA');
t(ta('Rauch- und Wärmeabzugsanlage')?.key === 'RWA' && ta('Rauchabzug')?.key === 'RWA' && ta('NRWG')?.key === 'RWA', 'RWA');
t(ta('ELA')?.key === 'SAA' && ta('Sprachalarmierungsanlage')?.key === 'SAA' && ta('Feststellanlage')?.key === 'FSA', 'SAA/FSA');
t(ta('BMZ')?.key === 'BMA' && ta('BMZ').synonym === true && ta('BMZ').hinweis, 'BMZ → BMA mit Hinweis', ta('BMZ'));
t(ta('Beleuchtung') === null && ta('Lüftungsanlage') === null && ta('') === null && ta('Fantasie') === null, 'unbekannt → null');
t(A.typAus('Zutritt', { ...TYPEN, ZUT: { name: 'Zutrittskontrolle', kurz: 'ZK' } }, { ZUT: ['Zutritt'] })?.key === 'ZUT', 'extra-Alias');
t(ta('BMA').key !== ta('EMA').key, 'BMA ≠ EMA');
t(A.typAus('SIBE', { BMA: TYPEN.BMA }, {}) === null, 'Typ nicht in typen → null');

// Bezeichnungen
const bz = (a, b) => A.bezVergleich(a, b).stufe;
for (const [a, b] of [['SIBE', 'Sicherheitsbeleuchtung'], ['BMA', 'Brandmeldeanlage'], ['EMA', 'Einbruchmeldeanlage'], ['RWA', 'Rauch- und Wärmeabzugsanlage'], ['RWA', 'Rauchabzug'],
  ['BMZ', 'Brandmeldezentrale'], ['Aufzug', 'Aufzugsanlage'], ['RLT', 'Raumlufttechnische Anlage'], ['Brandmeldeanlage Gebäude A', 'Brandmeldeanlage - Gebäude A']])
  t(bz(a, b) === 'gleich' && bz(b, a) === 'gleich', `Bez gleich: ${a} / ${b}`, A.bezVergleich(a, b));
for (const [a, b] of [['Brandmeldeanlage Gebäude A', 'BMA Geb. A'], ['Sicherheitsbeleuchtung Flur', 'SIBE Flurbereich']])
  t(bz(a, b) !== 'verschieden' && bz(b, a) !== 'verschieden', `Bez ähnlich/gleich: ${a} / ${b}`, A.bezVergleich(a, b));
t(bz('Brandmeldeanlage Gebäude A', 'BMA Geb. A') === 'aehnlich', 'Abkürzung = ähnlich');
for (const [a, b] of [['BMA', 'EMA'], ['Sicherheitsbeleuchtung', 'Beleuchtung'], ['Sicherheitsbeleuchtung', 'Allgemeinbeleuchtung'], ['Rauchabzug', 'Lüftungsanlage'],
  ['Brandmeldezentrale', 'Brandmeldeanlage'], ['Hauptanlage', 'Unteranlage'], ['Gesamtanlage', 'Einzelanlage'], ['Brandmeldeanlage Gebäude A', 'Brandmeldeanlage Gebäude B'],
  ['Brandmeldeanlage Hauptanlage', 'Brandmeldeanlage Unterzentrale'], ['RWA', 'RLT']])
  t(bz(a, b) === 'verschieden' && bz(b, a) === 'verschieden', `Bez verschieden: ${a} / ${b}`, A.bezVergleich(a, b));
t(A.bezVergleich('BMA', 'EMA').grund && typeof A.bezVergleich('BMA', 'BMA').grund === 'string', 'Bez Grund vorhanden');

// Nachbesserung (Review)
t(bz('Brandmeldeanlage Hauptanlage', 'Brandmeldeanlage') === 'aehnlich' && bz('Brandmeldeanlage', 'Brandmeldeanlage Hauptanlage') === 'aehnlich', 'Hauptanlage einseitig höchstens ähnlich', A.bezVergleich('Brandmeldeanlage Hauptanlage', 'Brandmeldeanlage'));
t(bz('Brandmeldeanlage Unterzentrale', 'Brandmeldeanlage') === 'aehnlich' && bz('Brandmeldeanlage', 'Brandmeldeanlage Unterzentrale') === 'aehnlich', 'Unterzentrale einseitig höchstens ähnlich', A.bezVergleich('Brandmeldeanlage Unterzentrale', 'Brandmeldeanlage'));
for (const [a, b] of [['Verwaltungsgebäude Nord', 'Verwaltungsgebäude Süd'], ['Gebäude Ost', 'Gebäude West'], ['Verwaltungsgebäude Alt', 'Verwaltungsgebäude Neu'], ['Verwaltungsgebäude Links', 'Verwaltungsgebäude Rechts']])
  t(bz(a, b) === 'verschieden' && bz(b, a) === 'verschieden', `Bez verschieden (Richtung): ${a} / ${b}`, A.bezVergleich(a, b));
t(bz('Lagerhalle', 'Lagerhale') === 'aehnlich', 'Tippfehler in langem Wort ähnlich', A.bezVergleich('Lagerhalle', 'Lagerhale'));
t(bz('Lagerhalle', 'Lager Halle') === 'aehnlich', 'zusammengeschrieben ähnlich', A.bezVergleich('Lagerhalle', 'Lager Halle'));
t(ta('Brandmeldeanlage und Einbruchmeldeanlage') === null && ta('Brandmelde- und Einbruchmeldeanlage') === null && ta('Brandmeldeanlage und EMA') === null, 'mehrere Typen → null', [ta('Brandmeldeanlage und Einbruchmeldeanlage'), ta('Brandmelde- und Einbruchmeldeanlage')]);
t(ta('Rauch- und Wärmeabzugsanlage')?.key === 'RWA' && ta('EMA/ÜMA')?.key === 'EMA' && ta('Brandmeldeanlage und Brandmeldezentrale')?.key === 'BMA', 'ein Typ mit Trennwörtern bleibt erkannt');
t(A.typAus('Brandmeldeanlage und Einbruchmeldeanlage', { EMA: TYPEN.EMA }, {})?.key === 'EMA', 'nur Typen aus typen zählen', A.typAus('Brandmeldeanlage und Einbruchmeldeanlage', { EMA: TYPEN.EMA }, {}));
t(A.typAus('Brandmeldeanlage', { EMA: TYPEN.EMA }, {}) === null, 'Typ fehlt in typen → null (keine Ausnahme)');
t(ad('Hauptstr. 12', '', '', '', '30159', 'Hannover') === 'widerspruch', 'kein gemeinsames Feld → widerspruch', ad('Hauptstr. 12', '', '', '', '30159', 'Hannover'));
t(ad('', '30159', 'Hannover', 'Hauptstr. 12', '', '') === 'widerspruch', 'kein gemeinsames Feld (umgekehrt)');
t(ad('Hauptstr.', '', '', 'Hauptstr. 12', '', '') === 'ergaenzbar', 'gemeinsames Feld + Ergänzung');
t(bz('Notlicht', 'SIBE') === 'gleich' && ta('Notlicht')?.key === 'SIBE', 'Notlicht: typAus und bezVergleich einig', A.bezVergleich('Notlicht', 'SIBE'));
t(bz('Notbeleuchtung', 'Sicherheitsbeleuchtung') === 'gleich' && bz('Brandmelderanlage', 'BMA') === 'gleich' && bz('Sprachalarmierungsanlage', 'ELA') === 'gleich', 'Bez nutzt Wörterbuch');
t(A.anrVergleich(1001, '1001') === 'gleich' && A.anrVergleich(1001, 1002) === 'verschieden' && A.anrVergleich(null, 5) === 'leer', 'ANr numerisch/null');
t(A.nameVergleich(null, 'X').stufe === 'verschieden' && A.nameVergleich(undefined, undefined).stufe === 'verschieden', 'nameVergleich null sicher');

t(ta('Brandmeldezentrale')?.key === 'BMA' && ta('Brandmeldezentrale').hinweis && ta('BMZ').hinweis && !ta('Brandmeldeanlage').hinweis && !ta('BMA').hinweis, 'hinweis nur bei Zentrale', [ta('Brandmeldezentrale'), ta('Brandmeldeanlage')]);

t(ta('Brandmeldezentrale Brandmeldeanlage')?.key === 'BMA' && !ta('Brandmeldezentrale Brandmeldeanlage').hinweis && ta('Brandmeldezentrale BMA')?.key === 'BMA' && !ta('Brandmeldezentrale BMA').hinweis && !ta('Brandmeldezentrale Gebäude BMA').hinweis, 'Zentrale + Anlagenwort → kein Hinweis', [ta('Brandmeldezentrale Brandmeldeanlage'), ta('Brandmeldezentrale BMA')]);
t(ta('Brandmeldezentrale Gebäude A').hinweis && ta('BMZ Haus 2').hinweis && ta('Brandmelde-Zentrale').hinweis, 'Zentrale mit Zusatz → Hinweis', [ta('Brandmeldezentrale Gebäude A'), ta('Brandmelde-Zentrale')]);

// Wörterbuch
t(A.WOERTERBUCH && typeof A.WOERTERBUCH === 'object' && A.WOERTERBUCH.typen?.BMA && A.WOERTERBUCH.vorgemerkt?.RLT, 'WOERTERBUCH exportiert');

// Task 9 (Simulator-Befund N1): „G.m.b.H.“ ist die Rechtsform GmbH (gleicher Name, nicht nur ähnlich)
t(A.nameVergleich('Bauunternehmen Tegtmeyer G.m.b.H.', 'Bauunternehmen Tegtmeyer GmbH').stufe === 'gleich' && A.nameSchluessel('Alpha G.m.b.H').rf === 'gmbh' && A.nameSchluessel('Beta m.b.H.').rf === 'mbh' && A.nameSchluessel('Gamma e. K.').rf === 'ek', 'N1 G.m.b.H./m.b.H. als Rechtsform', [A.nameVergleich('Bauunternehmen Tegtmeyer G.m.b.H.', 'Bauunternehmen Tegtmeyer GmbH'), A.nameSchluessel('Alpha G.m.b.H')]);
t(A.nameSchluessel('A. B. C. Bau GmbH').schluessel === A.nameSchluessel('ABC Bau GmbH').schluessel && A.nameSchluessel('H. Müller GmbH').woerter.includes('h'), 'N1 Buchstabenkürzel zusammengezogen, einzelne Initiale bleibt', [A.nameSchluessel('A. B. C. Bau GmbH'), A.nameSchluessel('H. Müller GmbH')]);
// Task 9 (Kalibrierung C1): Vertauschung zweier benachbarter Buchstaben zählt als ein Schreibfehler (Damerau), kurze Namen bleiben „ähnlich“
t(['Autohaus Lange|Auothaus Lange', 'Ute Lindemann|Ute Lindemnan', 'Nordlicht Bau|Nordlihct Bau', 'Ute Oltmanns e.K.|Ute Oltamnns e.K.'].every(x => { const [a, b] = x.split('|'); return A.nameVergleich(a, b).stufe === 'aehnlich'; }), 'C1 Buchstabendreher → ähnlich', ['Autohaus Lange|Auothaus Lange', 'Ute Oltmanns e.K.|Ute Oltamnns e.K.'].map(x => A.nameVergleich(...x.split('|'))));
t(A.nameVergleich('Müller GmbH', 'Meyer GmbH').stufe === 'verschieden' && A.nameVergleich('Hartmann Logistik', 'Hartwig Logistik').stufe === 'verschieden' && A.nameVergleich('Lindemann Bau', 'Lindner Bau').stufe === 'verschieden', 'C1 andere Namen bleiben verschieden', [A.nameVergleich('Hartmann Logistik', 'Hartwig Logistik'), A.nameVergleich('Lindemann Bau', 'Lindner Bau')]);
// Fix-Runde 1 (Review Task 9, Punkt 5): „u.“ bleibt „und“ (Spec 4.2), auch zwischen Buchstabenkürzeln
t(A.nameVergleich('H. u. K. Bau GmbH', 'H & K Bau GmbH').stufe === 'gleich' && A.nameVergleich('H. u. K. Bau GmbH', 'H und K Bau GmbH').stufe === 'gleich' && A.nameVergleich('A. u. B. Elektro', 'A & B Elektro').stufe === 'gleich' && A.nameSchluessel('Alpha G.m.b.H.').rf === 'gmbh', 'N1b „u.“ zwischen Kürzeln = und', ['H. u. K. Bau GmbH', 'A. u. B. Elektro'].map(A.nameSchluessel));
// Fix-Runde 2 (Simulator Seed 2, Liste 8): zusammengeschrieben + Tippfehler („Wohnbau Kuhmlann“ ↔ „Wohnbaukuhlmann“) ist ähnlich (Vergleich in Lesereihenfolge)
t(A.nameVergleich('Wohnbau Kuhmlann e.V.', 'Wohnbaukuhlmann e.V.').stufe === 'aehnlich' && A.nameVergleich('Bau Meyer GmbH', 'Meyerbau GmbH').stufe === 'verschieden', 'N2 zusammengeschrieben mit Tippfehler ähnlich', [A.nameVergleich('Wohnbau Kuhmlann e.V.', 'Wohnbaukuhlmann e.V.'), A.nameVergleich('Bau Meyer GmbH', 'Meyerbau GmbH')]);

console.log(`Abgleich: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
