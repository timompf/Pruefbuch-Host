// Blockschaltbild – Regeln der Zeichnung (Rückmeldung 13.12.2026): Leitungen kreuzen sich nicht, Schriften überlappen nicht (weder einander noch
// eine Leitung); ein zusätzliches Kabel zu einem nicht näher bestimmten Anschluss (Unterverteilung, Netzwerk, Potentialausgleich) wird am Gerät
// mit Pfeil und Kommentar abgekürzt. Aufruf: node tests/bsb_regeln_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const B = await import(pathToFileURL(BASIS + '/web/js/blockschaltbild.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const T = (pos, x = {}) => ({ zentrale: '1', ring: '1', pos, adresse: String(pos), rolle: 'melder', typ: 'ORM', mg: 1, nr: pos, topologieSicher: true, ...x });
const A = { hersteller: 'Hekatron', modell: 'Integral' };
// P1.10 (Liste 15.12.2026, D4): ohne o.fwp keine Vorgabekette mehr – diese Zeichentests übergeben sie als erfasste Geräte (wie früher ohne o.fwp)
const KETTE = [{ kat: 'fwp', unterart: 'FIBS' }, { kat: 'fwp', unterart: 'ÜE' }, { kat: 'fwp', unterart: 'SDA' }, { kat: 'fwp', unterart: 'FSD' }, { kat: 'fwp', unterart: 'FSD-Heizung' }, { kat: 'fwp', unterart: 'FSE' }, { kat: 'signalgeber', bez: 'Feuerwehr-Blitzleuchte' }];
const bildK = (a, T, o = {}) => B.bildAusAnlage(a, T, { fwp: KETTE, ...o });
const allg = b => B.blaetter(b).filter(x => x.art === 'allgemein');
const sauber = (b, name) => { const BL = allg(b), K = BL.flatMap((x, i) => [...x.konflikte.kreuzungen.map(k => [`Blatt ${i + 1}`, 'Kreuzung', k]), ...x.konflikte.schriften.map(k => [`Blatt ${i + 1}`, 'Schrift', k])]); t(K.length === 0, `${name}: keine Kreuzung, keine überlappende Schrift`, K.slice(0, 4)); return BL; };
const kante = (b, von, nach) => b.kanten.filter(k => !k.ring && ((k.von === von && k.nach === nach) || (k.von === nach && k.nach === von)));

// Prüfer selbst: erkennt eine Kreuzung und überlappende Schrift
{
  const k = (id, d, text = '') => `<g class="kante" data-id="${id}"><path class="treffer" d="${d}"/><path class="sicht" d="${d}"/>${text}</g>`;
  const x = B.blattKonflikte(k('a', 'M100 100H300') + k('b', 'M200 50V150') + k('c', 'M100 300H300', '<text x="110" y="296" font-size="8">Kabel eins</text><text x="120" y="298" font-size="8">Kabel zwei</text>') + k('d', 'M400 50V150', '<text x="380" y="103" font-size="8">quer durch</text>'));
  t(x.kreuzungen.length === 1 && x.kreuzungen[0].join() === 'a,b', 'Prüfer: Kreuzung zweier Leitungen erkannt', x.kreuzungen);
  t(x.schriften.some(s => s[0] === 'Kabel eins' && s[1] === 'Kabel zwei') && x.schriften.some(s => s[0] === 'quer durch' && s[1] === 'Leitung d'), 'Prüfer: Schrift auf Schrift und Leitung durch Schrift erkannt', x.schriften);
  const y = B.blattKonflikte(k('a', 'M100 100V200H300') + k('b', 'M100 100V260H300') + k('c', 'M264 80H640', '<text x="276" y="76.5" font-size="8">J-Y(St)Y 2×2×0,8</text>'));
  t(y.kreuzungen.length === 0 && y.schriften.length === 0, 'Prüfer: gemeinsamer Strang und Beschriftung über der eigenen Leitung sind in Ordnung', y);
}
// Vorgabe und Optionen
sauber(bildK(A, [T(1), T(2)], {}), 'Vorgabe (FIBS als Gruppe)');
sauber(bildK(A, [T(1), T(2)], { fibs: 'einzeln', cat7: true, pa: true }), 'FIBS einzeln, Netzwerk, Potentialausgleich');
// Liste vom 14.12.2026 (D4): nur erfasste Feuerwehrperipherie, auch ohne Adapter bzw. ganz ohne Peripherie sauber gezeichnet
{ const fw = u => ({ kat: 'fwp', unterart: u, bez: u });
  sauber(B.bildAusAnlage(A, [T(1), T(2)], { fwp: [fw('FSD'), fw('SDA')] }), 'nur FSD und Adapter');
  sauber(B.bildAusAnlage(A, [T(1), T(2)], { fwp: [fw('FSD'), fw('FSD-Heizung'), fw('ÜE')], cat7: true }), 'FSD mit Heizung ohne Adapter, ÜE, Netzwerk');
  sauber(B.bildAusAnlage(A, [T(1), T(2)], { fwp: ['FAT', 'FBF', 'ÜE', 'SDA', 'FSD', 'FSD-Heizung', 'FSE', 'FGB', 'Laufkartendepot'].map(fw), pa: true }), 'alle Unterarten mit FGB und Laufkartendepot');
  const L0 = sauber(B.bildAusAnlage(A, [T(1), T(2)], { fwp: [], pa: true }), 'ohne Feuerwehrperipherie'); t(L0.length === 1 && L0[0].svg.includes('BMZ 1'), 'ohne Feuerwehrperipherie: Blatt Allgemein mit Zentrale'); }
// Foto „Blockschaltbild – Leitungen“: zweites Kabel von der Unterverteilung zur FSD-Heizung
{
  const b = B.kabelNeu(bildK(A, [T(1)], {}), { von: 'NETZ', nach: 'FSDH', kabel: 'NYM-J 3×1,5', text: '' }), BL = sauber(b, 'zweites Kabel Unterverteilung → FSD-Heizung'), k = kante(b, 'NETZ', 'FSDH')[0];
  const g = BL[0].svg.match(new RegExp(`<g class="kante stich" data-id="${k.id}"[\\s\\S]*?</g>`));
  t(!!g && g[0].includes('NYM-J 3×1,5') && g[0].includes('Unterverteilung') && (g[0].match(/ d="M[^"]+"/g) || []).every(d => !/V/.test(d)), 'Abkürzung an der FSD-Heizung: kurzer Pfeil mit Kabel und „Unterverteilung“ statt einer geführten Leitung', g && g[0].slice(0, 300));
  t(BL[0].svg.split(`data-id="${k.id}"`).length === 2, 'die Abkürzung steht nur am Gerät (die Unterverteilung ist nicht näher bestimmt)');
  const c = B.kabelNeu(B.kabelNeu(bildK(A, [T(1)], { cat7: true, pa: true }), { von: 'FSDH', nach: 'PA', kabel: 'NYM-J 1×6' }), { von: 'NETZWERK', nach: 'UE', kabel: 'Cat. 7' });
  const CL = sauber(c, 'Potentialausgleich und Netzwerk an weiteren Geräten');
  t(CL[0].svg.includes('Potentialausgleich') && (CL[0].svg.match(/class="kante stich"/g) || []).length === 2, 'auch Potentialausgleich und Netzwerk werden am Gerät abgekürzt', (CL[0].svg.match(/class="kante stich"/g) || []).length);
}
// Zwei Zentralen, zwei Verbindungen (Foto: Beschriftungen lagen übereinander)
{
  let b = bildK(A, [T(1), T(1, { zentrale: '2', ring: '1', mg: 2 })], { cat7: true });
  const Z = b.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id);
  b = B.kabelNeu(B.kabelNeu(b, { von: Z[0], nach: Z[1], kabel: 'J-Y(St)Y 4×2×0,8' }), { von: Z[0], nach: Z[1], kabel: 'JE-H(St)H 2×2×0,8 E30' });
  b.kanten.at(-1).farbe = 'rot';
  const BL = sauber(b, 'zwei Zentralen mit zwei Verbindungen');
  t(BL.every(x => x.svg.includes('J-Y(St)Y 4×2×0,8')) || BL.some(x => x.svg.includes('JE-H(St)H 2×2×0,8 E30')), 'beide Verbindungen sind beschriftet');
}
// Zentralen auf verschiedenen Blättern: Verweise stehen in eigenen Zeilen, nicht auf den Leitungen der Geräte (Foto 2)
{
  let b = bildK(A, [T(1), T(1, { zentrale: '2', ring: '1', mg: 2 })], { cat7: true, pa: true });
  for (let i = 0; i < 16; i++) b = B.geraetHinzu(b, { name: 'Zusatz ' + (i + 1), typ: 'Z' + i });
  const Z = b.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id);
  b = B.kabelNeu(B.kabelNeu(b, { von: Z[0], nach: Z[1], kabel: 'J-Y(St)Y 4×2×0,8' }), { von: Z[0], nach: Z[1], kabel: 'JE-H(St)H 2×2×0,8 E30' });
  const BL = sauber(b, 'Zentralen auf verschiedenen Blättern');
  t(BL.length >= 2 && BL[0].svg.includes('Blatt-Nr.'), 'Verweis auf das andere Blatt vorhanden');
}
// mehrere Kabel zu einem eingerückten Gerät, Geschwister darunter
{
  let b = bildK(A, [T(1)], {}); const k = kante(b, 'SDA', 'FSD')[0];
  b = B.kabelHinzu(B.kabelHinzu(b, k.id), k.id); b = B.kanteSetzen(b, kante(b, 'SDA', 'FSD')[1].id, { text: 'Sabotage' }); b = B.kanteSetzen(b, kante(b, 'FSDH', 'SDA')[0].id, { text: 'Heizung, eigene Sicherung' });
  sauber(b, 'drei Kabel SDA → FSD, Kommentare');
}
// Querverbindungen zwischen eingezeichneten Geräten: geführt, wenn nichts gekreuzt wird – sonst an beiden Geräten abgekürzt
{
  const b0 = bildK(A, [T(1)], { fibs: 'einzeln' });
  const nah = B.kabelNeu(b0, { von: 'FSE', nach: 'FBL', kabel: 'J-Y(St)Y 2×2×0,8', text: 'Abhängigkeit' }), NL = sauber(nah, 'Querverbindung benachbarter Geräte'), kn = kante(nah, 'FSE', 'FBL')[0];
  t(new RegExp(`<g class="kante" data-id="${kn.id}"`).test(NL[0].svg) && /V/.test(NL[0].svg.match(new RegExp(`data-id="${kn.id}"[\\s\\S]*?class="sicht" d="([^"]+)"`))[1]), 'benachbarte Geräte: Leitung wird geführt');
  const fern = B.kabelNeu(b0, { von: 'FAT', nach: 'FBL', kabel: 'J-Y(St)Y 2×2×0,8' }), FL = sauber(fern, 'Querverbindung über andere Geräte hinweg'), kf = kante(fern, 'FAT', 'FBL')[0];
  t((FL[0].svg.match(new RegExp(`<g class="kante stich" data-id="${kf.id}"`, 'g')) || []).length === 2 && FL[0].svg.includes('Feuerwehr-Anzeigetableau') , 'über andere Geräte hinweg: an beiden Geräten Pfeil mit dem Namen des anderen', (FL[0].svg.match(/class="kante stich"/g) || []).length);
  sauber(B.kabelNeu(b0, { von: 'FSD', nach: 'BMZ', kabel: 'J-Y(St)Y 2×2×0,8', text: 'direkt' }), 'zusätzliches Kabel Gerät → Zentrale');
  sauber(B.kabelNeu(B.kabelNeu(B.kabelNeu(b0, { von: 'NETZ', nach: 'FSDH', kabel: 'NYM-J 3×1,5' }), { von: 'FSE', nach: 'FBL', kabel: 'J-Y(St)Y' }), { von: 'UE', nach: 'FSD', kabel: 'J-Y(St)Y' }), 'mehrere zusätzliche Kabel zugleich');
}
// Module mit Ein-/Ausgängen und Abkürzung am selben Gerät
{
  let b = B.modulHinzu(bildK(A, [T(1)], {}), { name: 'Koppler Lüftung', eingaenge: ['Störung'], ausgaenge: ['Lüftung AUS', 'Klappe ZU'] });
  const m = b.knoten.find(k => k.name === 'Koppler Lüftung');
  sauber(B.kabelNeu(b, { von: 'NETZ', nach: m.id, kabel: 'NYM-J 3×1,5' }), 'Modul mit Ein-/Ausgängen und abgekürztem Kabel');
}
// Ringblätter: Regel gilt auch dort
{
  const TN = []; for (let i = 1; i <= 40; i++) TN.push(T(i, { nr: ((i - 1) % 20) + 1, mg: 1 + Math.floor((i - 1) / 20) }));
  const BL = B.blaetter(bildK(A, TN, {})).filter(x => x.art === 'ring'), K = BL.flatMap(x => [...x.konflikte.kreuzungen, ...x.konflikte.schriften]);
  t(K.length === 0, 'Ringblatt mit 40 Teilnehmern: keine Kreuzung, keine überlappende Schrift', K.slice(0, 4));
}
// Liste 13.12.2026 (C5) – Kabelbeschriftung am Ring nur am Anfang eines Abschnitts mit gleichem Kabel, auch über einen Umbruch der Reihe hinweg
{
  const b = bildK(A, Array.from({ length: 30 }, (_, i) => T(i + 1)), {}), rid = b.ringe[0].id, TN = b.ringe[0].teilnehmer;
  const E = b.kanten.filter(k => k.ring === rid), zu = id => E.find(k => k.nach === id && !k.rueck);
  const Z = B.kabelZeigen(b, rid);
  t(Z.size === 1 && Z.has(zu(TN[0]).id), 'gleicher Kabeltyp im ganzen Ring: Beschriftung nur an der ersten Verbindung', [...Z]);
  const tok = s => String(s).split(' ')[0].replace(/[()]/g, '\\$&'), zahl = (s, k) => (s.match(new RegExp('<text[^>]*>' + tok(k), 'g')) || []).length;
  const ringSvg = bb => B.blaetter(bb).filter(x => x.art === 'ring').map(x => x.svg).join('');
  t(zahl(ringSvg(b), B.KABEL.ring) === 1, 'gezeichnet: der Kabeltyp steht einmal, obwohl der Ring in mehrere Reihen umbricht', zahl(ringSvg(b), B.KABEL.ring));
  const b2 = B.kanteSetzen(b, zu(TN[19]).id, { kabel: 'JE-H(St)H 2×2×0,8 E30' }), Z2 = B.kabelZeigen(b2, rid);
  t(Z2.size === 3 && Z2.has(zu(TN[0]).id) && Z2.has(zu(TN[19]).id) && Z2.has(zu(TN[20]).id), 'Wechsel des Kabels: Beschriftung an der Stelle des Wechsels und beim Zurückwechseln', [...Z2]);
  t(zahl(ringSvg(b2), B.KABEL.ring) === 2 && zahl(ringSvg(b2), 'JE-H(St)H') === 1, 'gezeichnet: zweimal das Ringkabel, einmal das andere', [zahl(ringSvg(b2), B.KABEL.ring), zahl(ringSvg(b2), 'JE-H(St)H')]);
  t(B.kabelZeigen(b, 'gibtsnicht').size === 0 && B.kabelZeigen({ knoten: [], kanten: [], ringe: [{ id: 'r', teilnehmer: [] }] }, 'r').size === 0, 'unbekannter oder leerer Ring: nichts zu beschriften');
}

console.log(`Blockschaltbild-Regeln: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
