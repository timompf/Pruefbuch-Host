// Generator für die Abschlussprüfung des Kundenlisten-Imports (Spec 1.6.0, Abschnitt 8) – nur erfundene Testdaten.
// Firmennamen aus Bausteinen (Nachnamen, Branchen, Fantasiewörter, Rechtsformen), Anschriften in Niedersachsen (allgemeine Straßennamen,
// erfundene Hausnummern), Objekte, Anlagen (Typen, ANr-Formate). Keine echten Kundendaten; aus Wartungsplan_test.xlsx wird nur das
// 18-spaltige Kopfschema übernommen (KOPF18).
//
// erzeugeGrundbestand(seed, { kunden, anlagenJeKunde, grossKunde }) → Welt (wahre Kunden/Objekte/Anlagen; imBestand = schon im Programm)
// bestandDatensaetze(welt) → Startdatensätze des Speichers [{ id, art, d }] inkl. simulierter Historie (pruefung, mangel)
// erzeugeListen(welt, seed, n = 12) → [{ name, t, vollstaendig, zeilen: [[18 Spalten]], soll: [{ zeile, kundeId, anlageIds, defekt?, abw }], gekuendigt, abweichungen }]
//   zeilen ohne Kopfzeile; soll.zeile = Zeilennummer in der Datei (Kopfzeile = Zeile 1, erste Datenzeile = 2). tabelle(liste) = [KOPF18, ...zeilen].
// erzeugeReihenfolgeListen(welt, seed) → [A, B, C]: drei überlappende Teillisten desselben Zeitpunkts (t = 1) mit allen Abweichungen (Fix-Runde 1)
// Aufruf als Skript: node tests/import_generator.mjs [seed] [--json Datei] → Übersicht (bzw. JSON der Welt und Listen für Task 10)

export const KOPF18 = ['Kunden-Nr.', 'Kunde', 'KdName', 'Ort/PlZ', 'Straße', 'Zone', 'Wt-Intervall', 'Typ', 'AdName', 'Standort-Str.', 'Standort-Ort', 'Techniker', 'Vertrag', 'Zeit pro Jahr', 'Zeit pro Wartung', 'Anlagennummer', 'Fabrikat', 'Typ'];
export const STANDARD_SEED = 1;
export const TYPEN = { BMA: { name: 'Brandmeldeanlage', kurz: 'BMA' }, EMA: { name: 'Einbruchmeldeanlage', kurz: 'EMA' }, RWA: { name: 'RWA-Anlage', kurz: 'RWA' },
  SIBE: { name: 'Sicherheitsbeleuchtung', kurz: 'SIBE' }, SAA: { name: 'Sprachalarmierungsanlage', kurz: 'SAA' }, FSA: { name: 'Feststellanlage', kurz: 'FSA' } };
export const BENUTZER = [{ name: 'Jörg Müller', kuerzel: 'JM' }, { name: 'Anna Fischer', kuerzel: 'AF' }, { name: 'Peter Schulze', kuerzel: 'PS' }, { name: 'Klaus Brandt', kuerzel: 'KB' }, { name: 'Sabine Kröger', kuerzel: 'SK' }];
export const VERTRAEGE = ['Basisvertrag', 'Premiumvertrag', 'Premium Plus', 'Kein Wartungsvertrag'];
export const OHNE = 'Kein Wartungsvertrag';
export const HERSTELLER = ['Nordtec', 'Signalis', 'Brandwacht', 'Lumexa', 'Securon'];
export const SOLL_AUS = { 1: [false, false, false, true], 2: [false, true, false, true], 3: [true, true, true, false], 4: [true, true, true, true] };

// ---------------------------------------------------------------- Zufall (Mulberry32, fester Seed)
export function zufall(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wahl = (r, l) => l[Math.floor(r() * l.length)];
const zahlZw = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const mischen = (r, l) => { const x = [...l]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const UML = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const schl = s => UML(s).replace(/[^a-z0-9]+/g, ' ').trim();

// ---------------------------------------------------------------- Bausteine (erfunden bzw. allgemein)
const NACHNAMEN = ['Müller', 'Schröder', 'Bäcker', 'Krüger', 'Köhler', 'Möller', 'Schäfer', 'Wöhler', 'Brandt', 'Lüdtke', 'Hartmann', 'Engelke', 'Thiele', 'Rohde', 'Heine', 'Lange',
  'Busse', 'Vogt', 'Kuhlmann', 'Ahrens', 'Behrens', 'Dreyer', 'Gerdes', 'Hinrichs', 'Janssen', 'Kruse', 'Lindemann', 'Meinecke', 'Niemeyer', 'Oltmanns', 'Pape', 'Quast', 'Riechers',
  'Stölting', 'Tegtmeyer', 'Uhde', 'Warnecke', 'Ziesenis', 'Bode', 'Fricke', 'Grote', 'Hundertmark', 'Knigge', 'Lühr', 'Mahnke', 'Nolte', 'Ohlendorf', 'Pieper', 'Rasche', 'Sander'];
const VORNAMEN = ['Hans', 'Jürgen', 'Karin', 'Werner', 'Birgit', 'Heiko', 'Ute', 'Frank', 'Silke', 'Dirk', 'Gesa', 'Torben', 'Wiebke', 'Malte', 'Insa'];
const BRANCHEN = ['Elektro', 'Gebäudetechnik', 'Immobilien', 'Hausverwaltung', 'Logistik', 'Metallbau', 'Wohnbau', 'Haustechnik', 'Gebäudeservice', 'Maschinenbau', 'Holzbau',
  'Spedition', 'Pflegedienst', 'Druckerei', 'Lebensmittel', 'Kunststofftechnik', 'Verpackung', 'Autohaus', 'Hotelbetrieb', 'Bauunternehmen', 'Kälte- und Klimatechnik', 'Steuerberatung'];
const FANTASIE = ['Leinetal', 'Deisterblick', 'Heidegrund', 'Weserbogen', 'Harzrand', 'Mittelland', 'Lindenhof', 'Eichenkamp', 'Mühlenbach', 'Sonnenhang', 'Wiesengrund', 'Birkenfeld',
  'Nordlicht', 'Auental', 'Bergkamp', 'Kranichsee', 'Fuchsbau', 'Moorwiese', 'Ostertor', 'Steinkamp'];
const ZUSATZ = ['Service', 'Verwaltung', 'Projekt', 'Betrieb', 'Technik', 'Bau', 'Handel', 'Partner'];
const RECHTSFORMEN = ['GmbH', 'GmbH', 'GmbH', 'GmbH & Co. KG', 'AG', 'KG', 'e.K.', 'OHG', 'UG (haftungsbeschränkt)', 'e.V.', ''];
const STRASSEN = ['Hauptstraße', 'Bahnhofstraße', 'Lindenallee', 'Am Markt', 'Industriestraße', 'Gewerbering', 'Mühlenweg', 'Kirchweg', 'Schulstraße', 'Gartenstraße', 'Feldweg',
  'Im Gewerbegebiet', 'Lange Straße', 'Dorfstraße', 'Ringstraße', 'Am Bahnhof', 'Wiesenweg', 'Eichenweg', 'Birkenallee', 'Hafenstraße', 'Brückenstraße', 'Mittelweg', 'Heideweg', 'Wallstraße'];
const ORTE = [['30159', 'Hannover'], ['30161', 'Hannover'], ['30169', 'Hannover'], ['30173', 'Hannover'], ['30177', 'Hannover'], ['30179', 'Hannover'], ['30974', 'Wennigsen'],
  ['31515', 'Wunstorf'], ['30880', 'Laatzen'], ['30823', 'Garbsen'], ['30851', 'Langenhagen'], ['31134', 'Hildesheim'], ['31137', 'Hildesheim'], ['38100', 'Braunschweig'],
  ['38106', 'Braunschweig'], ['37073', 'Göttingen'], ['37081', 'Göttingen'], ['29221', 'Celle'], ['21335', 'Lüneburg'], ['26121', 'Oldenburg'], ['49074', 'Osnabrück'],
  ['38440', 'Wolfsburg'], ['31224', 'Peine'], ['31785', 'Hameln'], ['31582', 'Nienburg'], ['21680', 'Stade'], ['29525', 'Uelzen'], ['38640', 'Goslar'], ['31832', 'Springe'],
  ['30890', 'Barsinghausen'], ['31157', 'Sarstedt']];
const OBJEKTE = ['Verwaltung', 'Halle 1', 'Halle 2', 'Halle 3', 'Gebäude A', 'Gebäude B', 'Gebäude C', 'Haus 1', 'Haus 2', 'Lager Nord', 'Lager Süd', 'Werk 2', 'Tiefgarage',
  'Wohnanlage Lindenhof', 'Bürogebäude', 'Werkstatt', 'Kantine', 'Schulungszentrum', 'Altbau', 'Neubau West', 'Seniorenwohnen', 'Kita Sonnenschein', 'Ärztehaus', 'Parkhaus'];
const TYP_GEWICHT = [['BMA', 50], ['EMA', 15], ['SIBE', 15], ['RWA', 10], ['SAA', 5], ['FSA', 5]];
const TYP_TEXTE = { BMA: ['Brandmeldeanlage', 'BMA', 'Brandmelderanlage', 'BMA-Anlage'], EMA: ['Einbruchmeldeanlage', 'EMA', 'EMA/ÜMA', 'Überfallmeldeanlage'],
  RWA: ['RWA-Anlage', 'RWA', 'Rauch- und Wärmeabzugsanlage', 'Rauchabzug'], SIBE: ['Sicherheitsbeleuchtung', 'SIBE', 'SiBe', 'Notbeleuchtung'],
  SAA: ['Sprachalarmierungsanlage', 'SAA', 'ELA'], FSA: ['Feststellanlage', 'FSA'] };
const VERTRAG_TEXTE = { Basisvertrag: ['Basisvertrag', 'Basis', 'BASISVERTRAG'], Premiumvertrag: ['Premiumvertrag', 'Premium', 'PREMIUMVERTRAG'], 'Premium Plus': ['Premium Plus', 'PREMIUM PLUS'], '': [''] };
const MODELLE = ['BZ 500', 'NX-8', 'LX 200', 'Zentrale 3000', 'MZ 10', 'SL-4'];
const typWahl = r => { let x = r() * 100; for (const [t, g] of TYP_GEWICHT) { if ((x -= g) < 0) return t; } return 'BMA'; };

// ---------------------------------------------------------------- Grundbestand
/**
 * Welt: { seed, typen, benutzer, vertraege, hersteller, kunden: [{ id, name, nr, nrs, kz, strasse, plz, ort, imBestand, bestandName, bestandOhneAdr, zwilling? }],
 *   objekte: [{ id, kunde, name, strasse, plz, ort, zone, bestandOhneAdr }], anlagen: [{ id, objekt, kunde, typ, anr, knr, techniker, vertrag, intervall, zeitJahr (min),
 *   hersteller, modell, imBestand, bestandOhneAnr, bestandGekuendigt, zusammenMit? }], merkmale: {Zähler der eingebauten Besonderheiten} }
 * Optionen: kunden (Anzahl), anlagenJeKunde (Mittel, ≈), grossKunde (Anzahl Anlagen eines zusätzlichen Kunden, 0 = keiner)
 */
export function erzeugeGrundbestand(seed = STANDARD_SEED, { kunden: nK = 60, anlagenJeKunde = 3, grossKunde = 0 } = {}) {
  const r = zufall(seed * 7919 + 13);
  const M = { zwillinge: 0, fastZwillinge: 0, mehrereNrn: 0, hauptUnter: 0, anrAndererKunde: 0, anrAnderesObjekt: 0, bmaEmaGleicheAnr: 0, zusammenZeile: 0, anrFuehrendeNull: 0,
    ohneAnr: 0, bestandOhneAdrKunde: 0, bestandOhneAdrObjekt: 0, bestandOhneAnr: 0, bestandGekuendigt: 0, bestandAndereSchreibweise: 0, zweiGleicheTypenImObjekt: 0,
    adresszwillingAehnlich: 0, adresszwillingAnders: 0, teilmengenFirma: 0, gleichnamigeObjekteGleicheAnr: 0, beleuchtungPaar: 0, hauptUnterImObjekt: 0 };
  const kunden = [], objekte = [], anlagen = [], namen = new Set(), adressen = new Set(), nrs = new Set(), anrs = new Set();
  const neueAdr = (ort = wahl(r, ORTE)) => { let s; do s = `${wahl(r, STRASSEN)} ${zahlZw(r, 1, 180)}${r() < 0.1 ? wahl(r, ['a', 'b', 'c']) : ''}`; while (adressen.has(s + ort[0])); adressen.add(s + ort[0]); return { strasse: s, plz: ort[0], ort: ort[1] }; };
  const neueNr = () => { let n; do n = String(zahlZw(r, 10000, 99999)); while (nrs.has(n)); nrs.add(n); return n; };
  const nameBauen = () => {
    const rf = wahl(r, RECHTSFORMEN), x = r();
    const kern = x < 0.3 ? `${wahl(r, BRANCHEN)} ${wahl(r, NACHNAMEN)}` : x < 0.55 ? `${wahl(r, NACHNAMEN)} ${wahl(r, BRANCHEN)}` : x < 0.75 ? `${wahl(r, FANTASIE)} ${wahl(r, BRANCHEN)}`
      : x < 0.88 ? `${wahl(r, VORNAMEN)} ${wahl(r, NACHNAMEN)}` : `${wahl(r, FANTASIE)} ${wahl(r, ZUSATZ)}`;
    return rf ? `${kern} ${rf}` : kern;
  };
  const kundeNeu = (name, ort) => {
    const id = 'K' + String(kunden.length + 1).padStart(4, '0'), adr = neueAdr(ort);
    const k = { id, name, nr: neueNr(), nrs: [], kz: r() < 0.3 ? name.toUpperCase().replace(/[^A-ZÄÖÜ0-9]/g, '').slice(0, 10) : '', ...adr, imBestand: r() < 0.8, bestandName: name, bestandOhneAdr: false };
    if (r() < 0.05) { k.nrs.push(neueNr()); M.mehrereNrn++; }
    if (k.imBestand && r() < 0.05) { k.bestandOhneAdr = true; M.bestandOhneAdrKunde++; }
    if (k.imBestand && r() < 0.05) { k.bestandName = r() < 0.5 ? name.toUpperCase() : name.replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae'); if (k.bestandName !== name) M.bestandAndereSchreibweise++; else k.bestandName = name; }
    kunden.push(k); return k;
  };
  for (let i = 0; i < nK; i++) {
    let name; do name = nameBauen(); while (namen.has(schl(name))); namen.add(schl(name));
    const k = kundeNeu(name);
    if (r() < 0.05) { const z = kundeNeu(name); z.zwilling = k.id; k.zwilling = z.id; M.zwillinge++; i++; }   // gleicher Name, andere Firma (anderer Ort, andere Nr.)
    else if (r() < 0.03) {   // fast gleicher Name (ein Buchstabe), andere Firma
      const ersetz = [['Müller', 'Möller'], ['Meinecke', 'Meinicke'], ['Brandt', 'Brand'], ['Lange', 'Lang'], ['Heine', 'Heise'], ['Kruse', 'Krause'], ['Bode', 'Boden'], ['Pape', 'Pabst'], ['Rohde', 'Rode']];
      const e = ersetz.find(([a]) => name.includes(a)), n2 = e ? name.replace(e[0], e[1]) : name.replace(/(\w)(\w)$/u, '$2$1');
      if (n2 !== name && !namen.has(schl(n2))) { namen.add(schl(n2)); const z = kundeNeu(n2); z.fastZwilling = k.id; M.fastZwillinge++; i++; }
    }
  }
  // Fix-Runde 1: weitere FP-relevante Klassen (verschiedene Firmen): gleiche Anschrift mit ähnlichem bzw. anderem Namen, Name als Wort-Teilmenge
  const r2 = zufall(seed * 6151 + 29);
  for (const k of [...kunden]) {
    const ohneRf = k.name.replace(/\s+(GmbH & Co\. KG|GmbH|AG|KG|e\.K\.|OHG|UG \(haftungsbeschränkt\)|e\.V\.)$/, '');
    const x = r2();
    if (x < 0.03) {   // ähnlicher Name, gleiche Anschrift, andere Nr. (z. B. Schwesterfirma im selben Haus)
      const n2 = `${ohneRf} ${wahl(r2, ZUSATZ)} ${wahl(r2, ['GmbH', 'KG', 'GmbH & Co. KG'])}`; if (namen.has(schl(n2))) continue; namen.add(schl(n2));
      const z = kundeNeu(n2); Object.assign(z, { strasse: k.strasse, plz: k.plz, ort: k.ort, adresszwilling: k.id }); M.adresszwillingAehnlich++;
    } else if (x < 0.05) {   // anderer Name, gleiche Anschrift, andere Nr. (Bürogemeinschaft)
      let n2; do n2 = nameBauen(); while (namen.has(schl(n2))); namen.add(schl(n2));
      const z = kundeNeu(n2); Object.assign(z, { strasse: k.strasse, plz: k.plz, ort: k.ort, adresszwilling: k.id }); M.adresszwillingAnders++;
    } else if (x < 0.07 && ohneRf.split(' ').length >= 2) {   // Name = Teilmenge (anderer Ort, andere Nr.)
      const n2 = `${ohneRf} ${wahl(r2, ['Nord', 'Süd', 'Service', 'Technik'])}`; if (namen.has(schl(n2))) continue; namen.add(schl(n2));
      const z = kundeNeu(n2); z.teilmengeVon = k.id; M.teilmengenFirma++;
    }
  }
  const groß = grossKunde > 0 ? kundeNeu('Mittelland Liegenschaften GmbH') : null;
  if (groß) groß.imBestand = true;
  // Objekte und Anlagen
  const anrFormat = () => { const x = r(); return x < 0.6 ? 'zahl' : x < 0.7 ? 'null' : x < 0.85 ? 'praefix' : 'alnum'; };
  const neueAnr = f => { let a; do { const n = zahlZw(r, 1000, 99999); a = f === 'zahl' ? String(n) : f === 'null' ? '0' + zahlZw(r, 100, 9999) : f === 'praefix' ? `BMA-${n}` : `A${n}`; } while (anrs.has(a)); anrs.add(a); return a; };
  const anlageNeu = (o, k, typ, anr, x = {}) => {
    const iv = wahl(r, [12, 12, 12, 6, 6, 3]), proW = wahl(r, [30, 45, 60, 90, 120, 180, 240]);
    const a = { id: 'A' + String(anlagen.length + 1).padStart(5, '0'), objekt: o.id, kunde: k.id, typ, anr, knr: k.nrs.length && r() < 0.5 ? k.nrs[0] : k.nr,
      techniker: wahl(r, BENUTZER).name, vertrag: r() < 0.03 ? '' : wahl(r, ['Basisvertrag', 'Basisvertrag', 'Premiumvertrag', 'Premium Plus']), intervall: iv, zeitJahr: proW * (12 / iv),
      hersteller: wahl(r, HERSTELLER), modell: wahl(r, MODELLE), imBestand: k.imBestand && (k === groß ? r() < 0.9 : r() < 0.92), bestandOhneAnr: false, bestandGekuendigt: false, ...x };
    if (a.imBestand && a.anr && r() < 0.04) { a.bestandOhneAnr = true; M.bestandOhneAnr++; }
    if (a.imBestand && r() < 0.03) { a.bestandGekuendigt = true; M.bestandGekuendigt++; }
    if (anr && anr.startsWith('0')) M.anrFuehrendeNull++;
    if (!anr) M.ohneAnr++;
    anlagen.push(a); return a;
  };
  for (const k of kunden) {
    const viele = k === groß, nO = viele ? Math.ceil(grossKunde / 2.5) : 1 + (r() < Math.min(0.9, (anlagenJeKunde - 1) / 3)) + (r() < 0.15);
    const hu = !viele && r() < 0.04, oNamen = new Set(), f = anrFormat();
    if (hu) M.hauptUnter++;
    for (let j = 0; j < nO; j++) {
      let name;
      if (hu && j < 2) name = j === 0 ? 'Zentrum Hauptanlage' : 'Zentrum Unteranlage';
      else if (viele) name = `${wahl(r, ['Gebäude', 'Haus', 'Halle', 'Block'])} ${j + 1}`;
      else if (nO === 1 && r() < 0.4) name = k.name;
      else { do name = wahl(r, OBJEKTE); while (oNamen.has(name)); }
      if (oNamen.has(name)) name = `${name} ${j + 1}`;
      oNamen.add(name);
      const eigen = r() < 0.5, adr = eigen ? neueAdr(r() < 0.6 ? ORTE.find(o => o[1] === k.ort) : wahl(r, ORTE)) : { strasse: k.strasse, plz: k.plz, ort: k.ort };
      const o = { id: 'O' + String(objekte.length + 1).padStart(5, '0'), kunde: k.id, name, ...adr, zone: r() < 0.9 ? String(zahlZw(r, 1, 12)) : '', bestandOhneAdr: false };
      if (k.imBestand && r() < 0.05) { o.bestandOhneAdr = true; M.bestandOhneAdrObjekt++; }
      objekte.push(o);
      const nA = viele ? (j < grossKunde % nO ? 3 : 2) : Math.max(1, Math.round(anlagenJeKunde / nO + (r() - 0.5) * 1.5));
      const typen = new Set();
      const ersteAnr = [];
      for (let m = 0; m < Math.min(nA, 4); m++) {
        let t, versuch = 0; do t = typWahl(r); while (typen.has(t) && ++versuch < 10);
        if (typen.has(t)) { if (r() < 0.3) M.zweiGleicheTypenImObjekt++; else continue; }
        typen.add(t);
        const a = anlageNeu(o, k, t, r() < 0.85 ? neueAnr(f) : '');
        for (const b of ersteAnr.filter(x => x.typ === t)) for (const x of [a, b]) if (!x.anr) x.anr = neueAnr(f);   // zwei gleiche Typen im Objekt: beide mit ANr
        ersteAnr.push(a);
      }
      // Grenzfall BMA/EMA: gleiche ANr im selben Objekt
      if (!viele && r() < 0.03) { const b = ersteAnr.find(a => a.typ === 'BMA' && a.anr); if (b && !typen.has('EMA')) { typen.add('EMA'); anlageNeu(o, k, 'EMA', b.anr); M.bmaEmaGleicheAnr++; } }
      // mehrere Typen in einer Zeile („BMA, SIBE“): zweite Anlage ohne ANr
      if (!viele && ersteAnr.length >= 2 && r() < 0.06) { const [a1, a2] = ersteAnr; if (a1.typ !== a2.typ && a1.anr && !a2.zusammenMit) { a2.anr = ''; a2.zusammenMit = a1.id; a2.imBestand = a1.imBestand; M.zusammenZeile++; } }
    }
  }
  // Fix-Runde 1: Objekt-/Anlagenklassen innerhalb eines Kunden
  for (const k of kunden) {
    if (k === groß) continue;
    const x = r2(), objNeu = (name, adr) => { const o = { id: 'O' + String(objekte.length + 1).padStart(5, '0'), kunde: k.id, name, ...adr, zone: String(zahlZw(r2, 1, 12)), bestandOhneAdr: false }; objekte.push(o); return o; };
    if (x < 0.03) {   // zwei gleichnamige Objekte an verschiedenen Standorten, je eine BMA mit derselben ANr (verschiedene Anlagen)
      const n = `Haus ${zahlZw(r2, 1, 9)}`; if (objekte.some(o => o.kunde === k.id && o.name === n)) continue;
      const a1 = anlageNeu(objNeu(n, neueAdr(ORTE.find(o => o[1] === k.ort))), k, 'BMA', neueAnr('zahl')), a2 = anlageNeu(objNeu(n, neueAdr()), k, 'BMA', a1.anr);
      a1.gleichnamig = a2.id; a2.gleichnamig = a1.id; M.gleichnamigeObjekteGleicheAnr++;
    } else if (x < 0.05) {   // „Beleuchtung Nord“ ≠ „Sicherheitsbeleuchtung Nord“ (je SIBE ohne ANr)
      const adr = neueAdr(); anlageNeu(objNeu('Beleuchtung Nord', adr), k, 'SIBE', ''); anlageNeu(objNeu('Sicherheitsbeleuchtung Nord', adr), k, 'SIBE', ''); M.beleuchtungPaar++;
    } else if (x < 0.07) {   // Haupt-/Unteranlage als Anlagenbezeichnung in einem Objekt (AdName „Klinikum Hauptanlage“/„… Unteranlage“), beide BMA mit ANr
      const o = objNeu('Klinikum', neueAdr()); anlageNeu(o, k, 'BMA', neueAnr('zahl'), { bezZusatz: 'Hauptanlage' }); anlageNeu(o, k, 'BMA', neueAnr('zahl'), { bezZusatz: 'Unteranlage' }); M.hauptUnterImObjekt++;
    }
  }
  // doppelte Anlagennummern: gleiche ANr bei anderem Kunden bzw. anderem Objekt desselben Kunden
  const mitAnr = anlagen.filter(a => a.anr && !a.zusammenMit && !a.gleichnamig && !anlagen.some(b => b.zusammenMit === a.id));
  for (const a of mitAnr) {
    if (r() < 0.03) { const b = wahl(r, mitAnr); if (b.kunde !== a.kunde && b.typ !== a.typ) { a.anr = b.anr; M.anrAndererKunde++; } }
    else if (r() < 0.02) { const b = mitAnr.find(x => x.kunde === a.kunde && x.objekt !== a.objekt && x.anr !== a.anr); if (b) { a.anr = b.anr; M.anrAnderesObjekt++; } }
  }
  return { seed, typen: TYPEN, benutzer: BENUTZER, vertraege: VERTRAEGE, hersteller: HERSTELLER, kunden, objekte, anlagen, merkmale: M, grossKundeId: groß?.id || null };
}

const sollAus = iv => SOLL_AUS[Math.min(4, Math.max(1, Math.round(12 / iv)))];
/** Startdatensätze des Speichers (Bestand vor dem ersten Import) inkl. simulierter Prüfungen und Mängel je Anlage */
export function bestandDatensaetze(welt) {
  const r = zufall(welt.seed * 104729 + 7), out = [];
  const kIm = new Set(), oIm = new Set();
  for (const a of welt.anlagen) if (a.imBestand) { kIm.add(a.kunde); oIm.add(a.objekt); }
  for (const k of welt.kunden) if (k.imBestand && kIm.has(k.id))
    out.push({ id: k.id, art: 'kunde', d: { name: k.bestandName, nr: k.nr, nrs: [...k.nrs], kz: k.kz, strasse: k.bestandOhneAdr ? '' : k.strasse, plz: k.bestandOhneAdr ? '' : k.plz, ort: k.bestandOhneAdr ? '' : k.ort } });
  for (const o of welt.objekte) if (oIm.has(o.id))
    out.push({ id: o.id, art: 'objekt', d: { kunde: o.kunde, name: o.name, strasse: o.bestandOhneAdr ? '' : o.strasse, plz: o.bestandOhneAdr ? '' : o.plz, ort: o.bestandOhneAdr ? '' : o.ort, zone: o.zone } });
  let np = 0, nm = 0;
  for (const a of welt.anlagen) {
    if (!a.imBestand) continue;
    const anr = a.bestandOhneAnr ? '' : a.anr, soll = sollAus(a.intervall);
    const d = { objekt: a.objekt, typ: a.typ, anr, bez: `${TYPEN[a.typ].kurz}${anr ? ' ' + anr : ''}`, knr: a.knr, techniker: a.techniker, vertrag: a.vertrag, soll, intervall: a.intervall,
      zeit: Math.round(a.zeitJahr / 60 * 100) / 100, hersteller: a.hersteller, modell: a.modell, gruppen: [], netz: [], steuer: [], seiten: {} };
    if (a.bestandGekuendigt) Object.assign(d, { vertrag: OHNE, soll: [false, false, false, false], gekuendigt: { datum: '2025-06-30', datei: 'Altbestand', von: 'Altbestand', vorher: { vertrag: a.vertrag, soll, intervall: a.intervall, start: null } } });
    out.push({ id: a.id, art: 'anlage', d });
    for (let i = 0, n = zahlZw(r, 0, 3); i < n; i++) {
      const pid = 'P' + String(++np).padStart(6, '0');
      out.push({ id: pid, art: 'pruefung', d: { anlage: a.id, objekt: a.objekt, kunde: a.kunde, datum: `202${4 + (i % 2)}-${String(zahlZw(r, 1, 12)).padStart(2, '0')}-15`, art: 'Wartung', ergebnis: r() < 0.8 ? 'ohne Mängel' : 'mit Mängeln' } });
      if (r() < 0.3) out.push({ id: 'M' + String(++nm).padStart(6, '0'), art: 'mangel', d: { anlage: a.id, pruefung: pid, kunde: a.kunde, text: wahl(r, ['Melder verschmutzt', 'Akku schwach', 'Leuchte defekt', 'Tür schließt nicht', 'Beschilderung fehlt']), status: 'offen' } });
    }
  }
  return out;
}

// ---------------------------------------------------------------- Zeitverlauf und Listen
/** Zeitverlauf der Welt für n Listen: je Anlage ab (erste Liste), aktiv[t], Techniker-/Vertragswechsel; je Kunde Umzug und Umbenennung */
function verlauf(welt, seed, n) {
  const r = zufall(seed * 31337 + 1), V = { anlage: new Map(), kunde: new Map(), zaehler: { kuendigungen: 0, wiederauftauchen: 0, umzuege: 0, umbenennungen: 0, technikerwechsel: 0, vertragswechsel: 0, spaeterNeu: 0 } };
  for (const k of welt.kunden) {
    const ab = k.imBestand ? 1 : (r() < 0.6 ? 1 : zahlZw(r, 2, n));
    const e = { ab, umzug: null, umbenennung: null };
    if (k.imBestand && r() < 0.03) { e.umzug = { t: zahlZw(r, 2, n), strasse: `${wahl(r, STRASSEN)} ${zahlZw(r, 181, 240)}` }; V.zaehler.umzuege++; }
    if (r() < 0.03 && /GmbH$/.test(k.name)) { e.umbenennung = { t: zahlZw(r, 2, n), name: k.name.replace(/GmbH$/, 'GmbH & Co. KG') }; V.zaehler.umbenennungen++; }
    V.kunde.set(k.id, e);
    if (ab > 1) V.zaehler.spaeterNeu++;
  }
  for (const a of welt.anlagen) {
    const kv = V.kunde.get(a.kunde);
    const ab = a.imBestand ? 1 : Math.max(kv.ab, r() < 0.7 ? kv.ab : zahlZw(r, kv.ab, n));
    const aktiv = Array(n + 2).fill(true);
    if (a.bestandGekuendigt) { /* im Bestand gekündigt, laut Welt wieder unter Vertrag ab Liste 1 (Reaktivierung) */ }
    let t0 = 0;
    if (r() < 0.07 && n >= 4) { t0 = zahlZw(r, Math.max(2, ab + 1), n - 1); for (let t = t0; t <= n; t++) aktiv[t] = false; V.zaehler.kuendigungen++;
      if (r() < 0.35 && t0 + 2 <= n) { const t1 = zahlZw(r, t0 + 2, n); for (let t = t1; t <= n; t++) aktiv[t] = true; V.zaehler.wiederauftauchen++; } }
    let anrNeu = null;
    if (a.anr && !a.gleichnamig && !a.zusammenMit && r() < 0.02 && n >= 3) { anrNeu = { t: zahlZw(r, 2, n), anr: a.anr + String(zahlZw(r, 1, 9)) }; V.zaehler.anrWechsel = (V.zaehler.anrWechsel || 0) + 1; }
    const tech = [], vertrag = [];
    let tc = a.techniker, vc = a.vertrag;
    for (let t = 1; t <= n; t++) { if (t > 1 && r() < 0.02) { tc = wahl(r, BENUTZER).name; V.zaehler.technikerwechsel++; } if (t > 1 && r() < 0.01 && vc) { vc = wahl(r, ['Basisvertrag', 'Premiumvertrag', 'Premium Plus']); V.zaehler.vertragswechsel++; } tech[t] = tc; vertrag[t] = vc; }
    V.anlage.set(a.id, { ab, aktiv, tech, vertrag, t0, anrNeu });
  }
  V.objekt = new Map();
  for (const o of welt.objekte) if (r() < 0.02 && n >= 3) { V.objekt.set(o.id, { t: zahlZw(r, 2, n), strasse: `${wahl(r, STRASSEN)} ${zahlZw(r, 241, 299)}` }); V.zaehler.objektUmzuege = (V.zaehler.objektUmzuege || 0) + 1; }
  // zusammengefasste Zeilen: zweite Anlage folgt der ersten
  for (const a of welt.anlagen) if (a.zusammenMit) { const v1 = V.anlage.get(a.zusammenMit), v2 = V.anlage.get(a.id); v2.ab = v1.ab; v2.aktiv = [...v1.aktiv]; }
  return V;
}
/** Wahre Werte zum Zeitpunkt t */
export function zustandZu(welt, V, t) {
  const kunde = k => { const e = V.kunde.get(k.id); return { ...k, name: e.umbenennung && t >= e.umbenennung.t ? e.umbenennung.name : k.name, strasse: e.umzug && t >= e.umzug.t ? e.umzug.strasse : k.strasse }; };
  const existiert = a => t >= V.anlage.get(a.id).ab && t >= V.kunde.get(a.kunde).ab;
  const objekt = o => { const u = V.objekt?.get(o.id); return u && t >= u.t ? { ...o, strasse: u.strasse } : o; };
  const anr = a => { const w = V.anlage.get(a.id).anrNeu; return w && t >= w.t ? w.anr : a.anr; };
  return { kunde, objekt, anr, existiert, aktiv: a => existiert(a) && V.anlage.get(a.id).aktiv[t], technik: a => V.anlage.get(a.id).tech[t], vertrag: a => V.anlage.get(a.id).vertrag[t] };
}

// Abweichungen (Schreibweisen usw.): je Kunde und Liste einheitlich bzw. je Zeile
function nameVariante(r, name, festOnly) {
  const opts = [];
  if (/[äöüÄÖÜß]/.test(name)) opts.push(['umlaut', n => n.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')]);
  opts.push(['gross', n => n.toUpperCase()]);
  if (/GmbH/.test(name)) opts.push(['rechtsform', n => n.replace('GmbH', wahl(r, ['Gmbh', 'GMBH', 'G.m.b.H.']))]);
  if (/ & Co\. KG/.test(name)) opts.push(['rechtsform', n => n.replace(' & Co. KG', ' u. Co KG')]);
  if (/ und /.test(name)) opts.push(['und', n => n.replace(' und ', ' & ')]);
  if (!festOnly) {
    const w = name.split(' ');
    if (w.length >= 3 && VORNAMEN.includes(w[0])) opts.push(['reihenfolge', n => { const x = n.split(' '); return `${x[1]}, ${x[0]} ${x.slice(2).join(' ')}`; }]);
    const lang = w.filter(x => x.length >= 8 && !/^(GmbH|haftungsbeschränkt\))/.test(x));
    if (lang.length) opts.push(['tippfehler', n => { const x = wahl(r, lang), i = zahlZw(r, 2, x.length - 3); const y = x.slice(0, i) + x[i + 1] + x[i] + x.slice(i + 2); return n.replace(x, y); }]);
    const kern = name.replace(/\s+(GmbH & Co\. KG|GmbH|AG|KG|e\.K\.|OHG|UG \(haftungsbeschränkt\)|e\.V\.)$/, '').split(' ');
    if (kern.length >= 2 && /^\p{Lu}/u.test(kern[1])) opts.push(['zusammengeschrieben', n => n.replace(`${kern[0]} ${kern[1]}`, kern[0] + kern[1].toLowerCase())]);
    if (kern.length >= 3) opts.push(['wort_fehlt', n => n.replace(` ${kern[kern.length - 1]}`, '')]);
    opts.push(['rechtsform_fehlt', n => n.replace(/\s+(GmbH & Co\. KG|GmbH|AG|KG|e\.K\.|OHG|UG \(haftungsbeschränkt\)|e\.V\.)$/, '')]);
  }
  const [art, f] = wahl(r, opts), v = f(name);
  return v === name ? null : [art, v];
}
const strAbk = (r, s) => { if (/straße\b/i.test(s)) return [s.replace(/straße\b/, wahl(r, ['str.', 'str', 'strasse'])).replace(/Straße\b/, wahl(r, ['Str.', 'Strasse'])), 'strasse_abk']; if (/Straße\b/.test(s)) return [s.replace(/Straße\b/, 'Str.'), 'strasse_abk'];
  const m = s.match(/^(.*\D)(\d+)([a-c])$/); if (m) return [`${m[1]}${m[2]} ${m[3]}`, 'hausnr_leer']; return [s, '']; };
const objAbk = s => { const x = s.replace(/^Gebäude\b/, 'Geb.').replace(/^Haus\b/, 'Hs.').replace(/^Tiefgarage$/, 'TG'); return x !== s ? x : null; };

/**
 * Eine Liste bauen. opt = { name, vollstaendig, kunden: Set (Teilliste) | null, ordnungsfest (nur normalisierungsfeste Abweichungen, keine Defekte),
 *   p: Faktor für Abweichungen (1 = normal) }
 */
function listeBauen(welt, V, t, seed, opt) {
  const r = zufall(seed), Z = zustandZu(welt, V, t), ab = {}, zaehle = a => { ab[a] = (ab[a] || 0) + 1; };
  const fest = !!opt.ordnungsfest, pf = opt.p ?? 1;
  const oIdx = new Map(welt.objekte.map(o => [o.id, o])), kIdx = new Map(welt.kunden.map(k => [k.id, k]));
  const zeilen = [], soll = [], gekuendigt = [];
  const kVar = new Map();   // Kunde → { name, nrLeer }
  const kundeIn = k => !opt.kunden || opt.kunden.has(k.id);
  const anlagenNachKunde = new Map(); for (const a of welt.anlagen) { if (!anlagenNachKunde.has(a.kunde)) anlagenNachKunde.set(a.kunde, []); anlagenNachKunde.get(a.kunde).push(a); }
  for (const k0 of welt.kunden) {
    if (!kundeIn(k0)) continue;
    const L = (anlagenNachKunde.get(k0.id) || []).filter(a => Z.existiert(a));
    if (!L.length) continue;
    const k = Z.kunde(k0);
    if (!kVar.has(k0.id)) {
      let name = k.name, nrLeer = false;
      if (r() < 0.2 * pf) { const v = nameVariante(r, k.name, fest); if (v) { name = v[1]; zaehle('name_' + v[0]); } }
      if (!fest && r() < 0.02 * pf) nrLeer = true;
      kVar.set(k0.id, { name, nrLeer });
    }
    const kv = kVar.get(k0.id);
    for (const a of L) {
      if (a.zusammenMit) continue;   // steht in der Zeile der ersten Anlage
      const zweite = welt.anlagen.find(b => b.zusammenMit === a.id);
      const aktiv = Z.aktiv(a);
      let lautDatei = false;
      if (!aktiv) { gekuendigt.push(a.id); if (zweite && !Z.aktiv(zweite)) gekuendigt.push(zweite.id); if (!fest && r() < 0.2) { lautDatei = true; zaehle('kuendigung_laut_datei'); } else { zaehle('wegfall'); continue; } }
      else if (V.anlage.get(a.id).t0 && t > V.anlage.get(a.id).t0) zaehle('wiederauftauchen');
      const ids = [a.id]; if (zweite && Z.aktiv(zweite) === aktiv) { ids.push(zweite.id); zaehle('mehrere_typen_in_zeile'); }
      const o = Z.objekt(oIdx.get(a.objekt)), abw = [];
      if (V.objekt?.get(o.id) && t >= V.objekt.get(o.id).t) abw.push('objekt_umzug');
      let kStr = k.strasse, kOrt = `${k.plz} ${k.ort}`, sStr = o.strasse, sOrt = `${o.plz} ${o.ort}`;
      if (r() < 0.15 * pf) { const [s, art] = strAbk(r, kStr); if (art) { kStr = s; abw.push(art); } }
      if (r() < 0.1 * pf) { const [s, art] = strAbk(r, sStr); if (art) { sStr = s; abw.push(art + '_standort'); } }
      if (kv.nrLeer) abw.push('kundennr_leer');
      if (!fest && r() < 0.03 * pf) { kStr = ''; kOrt = ''; abw.push('kundenanschrift_leer'); }
      if (!fest && r() < 0.05 * pf) { sStr = ''; sOrt = ''; abw.push('standort_leer'); }
      let oname = o.name; if (r() < 0.12 * pf) { const x = objAbk(oname); if (x) { oname = x; abw.push('objekt_abk'); } }
      if (a.bezZusatz) { oname = `${oname} ${a.bezZusatz}`; abw.push('haupt_unter_bezeichnung'); }
      const typT = ids.map(id => { const b = welt.anlagen.find(x => x.id === id); if (b.typ === 'BMA' && ids.length === 1 && r() < 0.03 * pf) { abw.push('typ_bmz'); return wahl(r, ['BMZ', 'Brandmeldezentrale']); }
        const tt = r() < 0.3 * pf ? wahl(r, TYP_TEXTE[b.typ]) : TYPEN[b.typ].name; if (tt !== TYPEN[b.typ].name) abw.push('typ_synonym'); return tt; }).join(', ');
      let anr = Z.anr(a); if (anr !== a.anr) abw.push('anr_gewechselt');
      if (anr && /^0\d+$/.test(anr) && r() < 0.5) { anr = anr.replace(/^0+/, ''); abw.push('anr_ohne_fuehrende_null'); }
      else if (anr && /^\d+$/.test(anr) && r() < 0.02 * pf) { anr = '0' + anr; abw.push('anr_fuehrende_null'); }
      else if (anr && r() < 0.02 * pf) { anr = ` ${anr} `; abw.push('anr_leerzeichen'); }
      else if (anr && !fest && r() < 0.02 * pf) { anr = ''; abw.push('anr_fehlt'); }
      else if (!anr && r() < 0.3) { anr = wahl(r, ['-', '/', '—']); abw.push('anr_platzhalter'); }
      const iv = a.intervall, proW = a.zeitJahr / (12 / iv);
      const tech = Z.technik(a); let techT = '';
      if (tech && !(r() < 0.03 * pf)) { const [v, ...n] = tech.split(' '); techT = UML(`${n.join(' ')} ${v}`).toUpperCase(); } else abw.push('techniker_leer');
      const vertr = lautDatei ? OHNE : Z.vertrag(a);
      const vertrT = lautDatei ? wahl(r, [OHNE, 'kein Wartungsvertrag', 'Kein Vertrag']) : wahl(r, VERTRAG_TEXTE[vertr] || [vertr]);
      let zone = o.zone; if (zone && r() < 0.05 * pf) { zone = ''; abw.push('zone_leer'); } else if (zone && r() < 0.1) zone = zone.padStart(4, '0');
      const her = r() < 0.1 * pf ? (abw.push('fabrikat_leer'), '') : a.hersteller, mod = r() < 0.1 * pf ? (abw.push('zentrale_leer'), '') : a.modell;
      let knr = kv.nrLeer ? '' : a.knr;
      if (!fest && knr && r() < 0.003 * pf) { const f = wahl(r, welt.kunden); if (f.id !== k0.id && f.nr) { knr = f.nr; abw.push('nr_fremd'); } }   // Kunden-Nr. einer anderen Firma (Tippfehler in der Liste)
      const row = [knr, k.kz || '', kv.name, kOrt, kStr, zone, String(iv), typT, oname, sStr, sOrt, techT, vertrT, String(a.zeitJahr), String(proW), anr, her, mod];
      zeilen.push(row); soll.push({ kundeId: k0.id, anlageIds: ids, abw, ...(lautDatei ? { lautDatei: true } : {}) });
    }
  }
  // Doppelzeilen, defekte Zeilen, Summenzeile, Reihenfolge
  const n0 = zeilen.length;
  for (let i = 0; i < n0; i++) if (r() < 0.01 * pf) { zeilen.push([...zeilen[i]]); soll.push({ ...soll[i], abw: [...soll[i].abw, 'doppelzeile'] }); }
  if (!fest) for (let i = 0; i < zeilen.length; i++) {
    if (r() >= 0.008 * pf || soll[i].defekt) continue;
    const art = wahl(r, ['ohne_name', 'intervall_unplausibel', 'zeit_negativ', 'kundennr_unplausibel', 'kurzzeile']);
    const z = zeilen[i];
    if (art === 'ohne_name') { z[2] = ''; soll[i].abw.push('name_leer'); zaehle('name_leer'); continue; }   // 1.8.0: Lücke, keine defekte Zeile mehr (Ersatzname, Zeile wird übernommen)
    if (art === 'intervall_unplausibel') z[6] = 'xx';
    if (art === 'zeit_negativ') z[13] = '-30';
    if (art === 'kundennr_unplausibel') z[0] = z[0] ? z[0] + '#!' : '#!1';
    if (art === 'kurzzeile') { z.length = 9; soll[i].abw.push('kurzzeile'); continue; }   // ohne Standort, Techniker, Vertrag, ANr …: bleibt eine gültige Zeile
    soll[i].defekt = art; zaehle('defekt_' + art);
  }
  if (!fest && r() < 0.3) { zeilen.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '12345', '', '', '', '']); soll.push({ kundeId: null, anlageIds: [], abw: ['summenzeile'], leer: true }); }
  let ord = zeilen.map((_, i) => i);
  if (opt.sortiert) ord.sort((x, y) => String(zeilen[x][2]).localeCompare(String(zeilen[y][2]), 'de') || x - y);
  else { ord = mischen(r, ord); zaehle('reihenfolge_gemischt'); }
  const Z2 = ord.map(i => zeilen[i]), S2 = ord.map((i, j) => ({ zeile: j + 2, ...soll[i] }));
  for (const s of S2) for (const a of s.abw) zaehle(a);
  return { name: opt.name, t, vollstaendig: !!opt.vollstaendig, zeilen: Z2, soll: S2, gekuendigt: [...new Set(gekuendigt)], abweichungen: ab };
}

/** n aufeinanderfolgende Listen (≥ 10 laut Spec 8): Teillisten bei t = 3, 6, 9, 12 …, sonst vollständig; Liste 1 nach Namen sortiert (wie Servex) */
export function erzeugeListen(welt, seed = welt.seed, n = 12) {
  const V = verlauf(welt, seed, n), r = zufall(seed * 2654435761 % 2147483647 + 3), out = [];
  for (let t = 1; t <= n; t++) {
    const voll = t % 3 !== 0;
    let kunden = null;
    if (!voll) { const q = 0.4 + r() * 0.3; kunden = new Set(welt.kunden.filter(() => r() < q).map(k => k.id)); }
    const L = listeBauen(welt, V, t, seed * 1000 + t, { name: `Liste-${String(t).padStart(2, '0')}-${voll ? 'vollstaendig' : 'teil'}.xlsx`, vollstaendig: voll, kunden, sortiert: t === 1 });
    out.push(L);
  }
  out.verlauf = V.zaehler;
  return out;
}
/** Reihenfolgetest: drei überlappende Teillisten desselben Zeitpunkts (t = 1) mit allen Abweichungen (Tippfehler, leerer Standort, Defekte …) */
export function erzeugeReihenfolgeListen(welt, seed = welt.seed) {
  const V = verlauf(welt, seed, 12), r = zufall(seed * 97 + 5), ids = welt.kunden.map(k => k.id);
  const teil = (a, b) => new Set(ids.filter((_, i) => { const x = (i * 0.618 + r() * 0.01) % 1; return x >= a && x < b; }));
  const T = [[0, 0.6], [0.3, 0.9], [0.5, 1.01]];
  return T.map(([a, b], i) => { const s = teil(a, b); if (i === 2) for (const id of teil(0, 0.1)) s.add(id); return listeBauen(welt, V, 1, seed * 1000 + 900 + i, { name: `Reihenfolge-${'ABC'[i]}.xlsx`, vollstaendig: false, kunden: s }); });
}
export const tabelle = L => [KOPF18, ...L.zeilen];

// ---------------------------------------------------------------- Skript
if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv.slice(2), ji = arg.indexOf('--json'), datei = ji >= 0 ? arg.splice(ji, 2)[1] : '';
  const seed = +(arg[0] || STANDARD_SEED), W = erzeugeGrundbestand(seed), L = erzeugeListen(W, seed);
  console.log(`Seed ${seed}: ${W.kunden.length} Kunden, ${W.objekte.length} Objekte, ${W.anlagen.length} Anlagen; Merkmale ${JSON.stringify(W.merkmale)}`);
  for (const l of L) console.log(`${l.name}: ${l.zeilen.length} Zeilen; ${JSON.stringify(l.abweichungen)}`);
  if (datei) { const fs = await import('node:fs'); fs.writeFileSync(datei, JSON.stringify({ seed, kopf: KOPF18, welt: W, listen: L.map(l => ({ ...l })) }, null, 1)); console.log('geschrieben:', datei); }
}
