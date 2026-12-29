// BMA Servicebuch – Word-Dokumente: Meldegruppenverzeichnis, Geräteaufstellung und Laufzettel
// einlesen und aus den Servex-Vorlagen (web/vorlagen bzw. eigene Vorlagen unter Einstellungen › Dokumente › Vorlagen) erzeugen.
import { zipLesen, zipSchreiben } from './dateien.js';
import { api } from './speicher.js';
import { namenText } from './zuweisung.js';
import { geraetelisteZeilen } from './geraete.js';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', W14 = 'http://schemas.microsoft.com/office/word/2010/wordml';
const dec = new TextDecoder();
const kinder = (el, n) => [...el.childNodes].filter(c => c.localName === n);
const alle = (el, n) => [...el.getElementsByTagNameNS(W, n)];
const norm = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[\s:.\-*_]/g, '');
const ttext = el => alle(el, 't').map(t => t.textContent).join('');
const zelleText = tc => kinder(tc, 'p').map(ttext).join('\n').trim();
const zeileText = tr => kinder(tr, 'tc').map(zelleText).join(' ');
export const VORLAGEN = { mgverz: { name: 'Meldegruppenverzeichnis', datei: 'vorlagen/meldegruppenverzeichnis.docx' }, geraete: { name: 'Geräteaufstellung', datei: 'vorlagen/geraeteverzeichnis.docx' }, lsverz: { name: 'Lautsprecherverzeichnis', datei: 'vorlagen/lautsprecherverzeichnis.docx' }, laufzettel: { name: 'Laufzettel', datei: 'vorlagen/laufzettel.docx' } };

async function oeffnen(buf) { const z = await zipLesen(buf), x = z.get('word/document.xml'); if (!x) throw new Error('Das ist kein Word-Dokument (.docx).'); return { z, doc: new DOMParser().parseFromString(dec.decode(x), 'application/xml') }; }
async function speichern(z, doc) { z.set('word/document.xml', new XMLSerializer().serializeToString(doc)); return zipSchreiben([...z.entries()], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); }
/** Vorlage holen: eigene Vorlage vom Server (Einstellungen › Dokumente › Vorlagen), sonst die mitgelieferte */
export async function vorlageLaden(id) {
  try { const L = (await api('dateien?bezug=' + encodeURIComponent('vorlage:' + id))).liste || []; if (L.length) return await (await api('dateien/' + L.at(-1).id, { antwort: 'blob' })).arrayBuffer(); } catch (e) { /* ohne Verbindung: mitgelieferte Vorlage */ }
  const r = await fetch(VORLAGEN[id].datei); if (!r.ok) throw new Error('Die Vorlage fehlt.'); return r.arrayBuffer();
}
function zelleSetzen(doc, tc, text, beschriftungBehalten = false) {
  const ps = kinder(tc, 'p'), p0 = ps[0] || tc.appendChild(doc.createElementNS(W, 'w:p'));
  const rPr = (alle(p0, 'rPr').at(-1) || null)?.cloneNode(true), pPr = kinder(p0, 'pPr')[0]?.cloneNode(true);
  if (!beschriftungBehalten) { for (const q of ps.slice(1)) q.remove(); for (const r of kinder(p0, 'r')) r.remove(); }
  String(text ?? '').split('\n').forEach((zeile, i) => {
    let p = p0;
    if (beschriftungBehalten || i > 0) { p = doc.createElementNS(W, 'w:p'); if (pPr) p.appendChild(pPr.cloneNode(true)); tc.appendChild(p); }
    const r = doc.createElementNS(W, 'w:r'); if (rPr) { const b = rPr.cloneNode(true); for (const x of [...b.childNodes].filter(c => c.localName === 'b' || c.localName === 'bCs')) x.remove(); r.appendChild(b); }
    const t = doc.createElementNS(W, 'w:t'); t.setAttribute('xml:space', 'preserve'); t.textContent = zeile; r.appendChild(t); p.appendChild(r);
  });
}
const zelleMit = (doc, label) => alle(doc, 'tc').find(tc => norm(zelleText(tc)) === norm(label));
function rechtsDaneben(doc, label, text) {
  const tc = zelleMit(doc, label); if (!tc) return false;
  const z = kinder(tc.parentNode, 'tc'), n = z[z.indexOf(tc) + 1]; if (!n) return false; zelleSetzen(doc, n, text); return true;
}
/** Mehrzeiliger Block (z. B. „Kunde:“ mit Anschrift in den Zeilen darunter) */
function block(doc, label, zeilen) {
  const tc = zelleMit(doc, label); if (!tc) return;
  let tr = tc.parentNode; const col = kinder(tr, 'tc').indexOf(tc) + 1;
  for (const z of zeilen) { const c = kinder(tr, 'tc')[col]; if (c) zelleSetzen(doc, c, z); tr = tr.nextElementSibling; if (!tr || tr.localName !== 'tr' || norm(zelleText(kinder(tr, 'tc')[0] || tr)) ) break; }
}
/** Zeilen einer Tabelle ab der Kopfzeile füllen (leere Zeilen der Vorlage, bei Bedarf weitere anhängen) */
function tabelleFuellen(doc, kopfText, zeilen) {
  const tab = alle(doc, 'tbl').find(t => kinder(t, 'tr').some(tr => norm(zeileText(tr)).includes(norm(kopfText)))); if (!tab) return false;
  const trs = kinder(tab, 'tr'); let ki = trs.findIndex(tr => norm(zeileText(tr)).includes(norm(kopfText)));
  while (trs[ki + 1] && kinder(trs[ki + 1], 'tc').some(tc => zelleText(tc)) ) ki++;   // zweizeilige Kopfzeile
  const leer = trs.slice(ki + 1).filter(tr => kinder(tr, 'tc').every(tc => !zelleText(tc)));
  const muster = leer[0] || trs[trs.length - 1];
  zeilen.forEach((z, i) => {
    let tr = leer[i]; if (!tr) { tr = muster.cloneNode(true); for (const tc of kinder(tr, 'tc')) zelleSetzen(doc, tc, ''); tab.appendChild(tr); }
    kinder(tr, 'tc').forEach((tc, j) => { if (z[j] !== undefined && z[j] !== '') zelleSetzen(doc, tc, String(z[j])); });
  });
  return true;
}
function kreuz(doc, text, an = true) {   // Kontrollkästchen (w14:checkbox) vor einem Text
  for (const sdt of alle(doc, 'sdt')) {
    const cb = sdt.getElementsByTagNameNS(W14, 'checkbox')[0]; if (!cb) continue;
    let n = sdt.nextSibling, folge = ''; while (n && folge.length < 40) { folge += n.textContent || ''; if (n.localName === 'sdt') break; n = n.nextSibling; }
    if (!norm(folge).startsWith(norm(text))) continue;
    const ch = cb.getElementsByTagNameNS(W14, 'checked')[0]; if (ch) ch.setAttributeNS(W14, 'w14:val', an ? '1' : '0');
    for (const t of alle(sdt, 't')) t.textContent = t.textContent.replace(/[☐☒]/, an ? '☒' : '☐');
    return true;
  }
  return false;
}
const kreuzGesetzt = (doc, text) => { for (const sdt of alle(doc, 'sdt')) { const cb = sdt.getElementsByTagNameNS(W14, 'checkbox')[0]; if (!cb) continue; let n = sdt.nextSibling, f = ''; while (n && f.length < 40) { f += n.textContent || ''; if (n.localName === 'sdt') break; n = n.nextSibling; } if (norm(f).startsWith(norm(text))) { const ch = cb.getElementsByTagNameNS(W14, 'checked')[0]; return /^(1|true)$/.test(ch?.getAttributeNS(W14, 'val') || ch?.getAttribute('w14:val') || '') || alle(sdt, 't').some(t => t.textContent.includes('☒')); } } return false; };

// ---------- Ausgabe
export async function mgVerzeichnisErzeugen(a, o, k, gruppen, typName) {
  const { z, doc } = await oeffnen(await vorlageLaden('mgverz'));
  kopfBlock(doc, a, o, k, typName);
  const art = g => g.typ === 'hand' ? 'nicht automatisch' : g.typ === 'tech' ? 'technisch' : 'automatisch';
  tabelleFuellen(doc, 'Gruppen-nummer', gruppen.map(g => [g.mg, (g.melder || []).length, art(g), g.art || '', g.etage || '', g.text || '', g.ring || '']));
  return speichern(z, doc);
}
/** Lautsprecherverzeichnis (29.12.2026): zeilen = lautsprecher.js › zeilenLs, erste Zeile ist die Überschrift */
export async function lsVerzeichnisErzeugen(a, o, k, zeilen, typName) {
  const { z, doc } = await oeffnen(await vorlageLaden('lsverz'));
  kopfBlock(doc, a, o, k, typName);
  tabelleFuellen(doc, zeilen[0][0], zeilen.slice(1));
  return speichern(z, doc);
}
export async function geraeteErzeugen(a, o, k, liste_, typName) {
  const { z, doc } = await oeffnen(await vorlageLaden('geraete'));
  kopfBlock(doc, a, o, k, typName);
  tabelleFuellen(doc, 'Anzahl', liste_.map(g => Array.isArray(g) ? g : geraetelisteZeilen([g])[0]));
  return speichern(z, doc);
}
function kopfBlock(doc, a, o, k, typName) {
  block(doc, 'Kunde:', [k?.name || '', k?.strasse || '', [k?.plz, k?.ort].filter(Boolean).join(' ')]);
  block(doc, 'Objekt:', [o?.name || '', o?.strasse || '', [o?.plz, o?.ort].filter(Boolean).join(' ')]);
  rechtsDaneben(doc, 'Kundennummer:', a.knr || k?.nr || ''); rechtsDaneben(doc, 'Auftragsnummer:', a.auftragsnr || '');
  rechtsDaneben(doc, 'Anlagentyp:', typName || ''); rechtsDaneben(doc, 'Anlagennummer:', a.anr || '');
}
export async function laufzettelErzeugen(au, a, o, k) {
  const { z, doc } = await oeffnen(await vorlageLaden('laufzettel'));
  rechtsDaneben(doc, 'Techniker:', namenText(au.techniker)); rechtsDaneben(doc, 'Datum:', (au.datum || '').split('-').reverse().join('.'));
  rechtsDaneben(doc, 'Kunde:', k?.name || ''); rechtsDaneben(doc, 'Kunden-Nr.:', a?.knr || k?.nr || '');
  rechtsDaneben(doc, 'Straße:', o?.strasse || k?.strasse || ''); rechtsDaneben(doc, 'PLZ-Ort:', [o?.plz || k?.plz, o?.ort || k?.ort].filter(Boolean).join(' '));
  rechtsDaneben(doc, 'Zuständig:', o?.hname || ''); rechtsDaneben(doc, 'Telefon:', o?.htel || ''); rechtsDaneben(doc, 'E-Mail:', o?.hmail || '');
  rechtsDaneben(doc, 'Objekt:', [o?.name, a ? (a.bez || '') + (a.anr ? ` (${a.anr})` : '') : ''].filter(Boolean).join(' – '));
  for (const g of au.grund || []) kreuz(doc, g);
  if (au.prioritaet) kreuz(doc, au.prioritaet);
  // „Grund der Maßnahme“: Tabelle nach dem Absatz
  const p = alle(doc, 'p').find(x => norm(ttext(x)).startsWith('grundder')); let n = p?.nextSibling; while (n && n.localName !== 'tbl') n = n.nextSibling;
  if (n && au.massnahme) zelleSetzen(doc, alle(n, 'tc')[0], au.massnahme);
  const pos = (au.positionen || []).map(x => `${x.anz} ${x.einheit} ${x.artikel}`).join('\n');
  for (const [label, text] of [['Leistung:', au.text || au.titel || ''], ['Aufwand:', au.zeit || ''], ['Material:', [au.material, pos].filter(Boolean).join('\n')], ['Besonderheiten:', au.besonderheiten || '']]) {
    const tc = alle(doc, 'tc').find(c => norm(zelleText(c)).startsWith(norm(label))); if (tc && text) zelleSetzen(doc, tc, text, true);
  }
  return speichern(z, doc);
}

// ---------- Einlesen
function tabellen(doc) { return alle(doc, 'tbl').map(t => kinder(t, 'tr').map(tr => kinder(tr, 'tc').map(zelleText))); }
function wertNeben(T, label) { for (const t of T) for (let r = 0; r < t.length; r++) { const i = t[r].findIndex(c => norm(c) === norm(label)); if (i >= 0) return { wert: t[r][i + 1] || '', r, t }; } return null; }
function blockLesen(T, label) { const f = wertNeben(T, label); if (!f) return []; const L = [f.wert]; for (let r = f.r + 1; r < f.t.length && !norm(f.t[r][0]) && L.length < 3; r++) L.push(f.t[r][1] || ''); return L.filter(Boolean); }
/** Inhalt einer Word-Vorlage in Reihenfolge (seit 1.7.0, Dokumente aus Vorlagen): { absaetze, tabellen, folge: [['a'|'t', i]] } */
export async function docxInhalt(buf) {
  const { doc } = await oeffnen(buf), body = alle(doc, 'body')[0] || doc.documentElement, absaetze = [], tabellen_ = [], folge = [];
  for (const n of [...body.childNodes]) {
    if (n.localName === 'p') { const t = ttext(n).trim(); if (t) { folge.push(['a', absaetze.length]); absaetze.push(t); } }
    else if (n.localName === 'tbl') { folge.push(['t', tabellen_.length]); tabellen_.push(kinder(n, 'tr').map(tr => kinder(tr, 'tc').map(zelleText))); }
  }
  return { absaetze, tabellen: tabellen_, folge };
}
/** Word-Dokument erkennen und lesen → {art:'mgverz'|'lsverz'|'geraete'|'laufzettel'|'tabelle', …} */
export async function wordLesen(buf) {
  const { doc } = await oeffnen(buf), T = tabellen(doc), alles = norm(T.flat(2).join(' ') + alle(doc, 'p').map(ttext).join(' '));
  const kopf = { kunde: blockLesen(T, 'Kunde:'), objekt: blockLesen(T, 'Objekt:'), knr: wertNeben(T, 'Kundennummer:')?.wert || wertNeben(T, 'Kunden-Nr.:')?.wert || '', anr: wertNeben(T, 'Anlagennummer:')?.wert || '', auftragsnr: wertNeben(T, 'Auftragsnummer:')?.wert || '', typ: wertNeben(T, 'Anlagentyp:')?.wert || '' };
  if (alles.includes('grunddesbesuches') && alles.includes('wassollausgefuehrtwerden')) {
    const zelle = l => { for (const t of T) for (const r of t) for (const c of r) if (norm(c).startsWith(norm(l))) return c.slice(c.indexOf(':') + 1).trim(); return ''; };
    const p = alle(doc, 'p').find(x => norm(ttext(x)).startsWith('grundder')); let n = p?.nextSibling; while (n && n.localName !== 'tbl') n = n.nextSibling;
    const dat = (wertNeben(T, 'Datum:')?.wert || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
    return { art: 'laufzettel', kopf, techniker: wertNeben(T, 'Techniker:')?.wert || '', datum: dat ? `${dat[3].length === 2 ? '20' + dat[3] : dat[3]}-${dat[2].padStart(2, '0')}-${dat[1].padStart(2, '0')}` : '',
      kunde: wertNeben(T, 'Kunde:')?.wert || '', strasse: wertNeben(T, 'Straße:')?.wert || '', ort: wertNeben(T, 'PLZ-Ort:')?.wert || '', zustaendig: wertNeben(T, 'Zuständig:')?.wert || '', telefon: wertNeben(T, 'Telefon:')?.wert || '', objekt: wertNeben(T, 'Objekt:')?.wert || '',
      grund: ['Inspektion/Wartung', 'Störungsbeseitigung', 'Weitere'].filter(g => kreuzGesetzt(doc, g)), prioritaet: ['Niedrig', 'Mittel', 'Hoch'].find(g => kreuzGesetzt(doc, g)) || '',
      massnahme: n ? zelleText(alle(n, 'tc')[0] || n) : '', text: zelle('Leistung:'), zeit: zelle('Aufwand:'), material: zelle('Material:'), besonderheiten: zelle('Besonderheiten:') };
  }
  for (const [art, re] of [['mgverz', /^gruppen-?nummer$|^mg$|^meldegruppe$/i], ['lsverz', /^(linien|kreis)-?(nummer|nr\.?)$|^linie$|^lautsprecher(kreis|linie)$/i]]) for (const t of T) {   // Meldegruppen- und Lautsprecherverzeichnis: zweizeilige Kopfzeile (Meldebereich: Etage, Melder-Ort, Ring)
    const r = t.findIndex(z => z.some(c => re.test(c.replace(/\s/g, ''))));
    if (r < 0) continue;
    let k = t[r].slice(); let d = r + 1;
    if (t[d] && t[d].some(c => /etage|ort|ring/i.test(c)) && t[d].length > k.length) { k = t[d].map((c, i) => c || t[r][i] || ''); d++; }
    const zeilen = t.slice(d).filter(z => z.some(Boolean));
    return { art, kopf, rows: [k, ...zeilen] };
  }
  for (const t of T) {
    const r = t.findIndex(z => ['anzahl', 'bezeichnung'].every(h => z.some(c => norm(c) === h)));
    if (r < 0) continue;
    const k = t[r].map(norm), ix = n => k.findIndex(c => n.includes(c));
    const liste_ = t.slice(r + 1).filter(z => z.some(Boolean)).map(z => ({ anz: z[ix(['anzahl', 'anz'])] || '', bez: z[ix(['bezeichnung'])] || '', hersteller: z[ix(['hersteller', 'fabrikat'])] || '', typ: z[ix(['typ'])] || '', vds: z[ix(['vdsnummer', 'vdsnr', 'vds'])] || '', bem: z[ix(['bemerkung'])] || '' }));
    return { art: 'geraete', kopf, liste: liste_ };
  }
  const gross = T.sort((x, y) => y.length - x.length)[0];
  return { art: 'tabelle', kopf, rows: gross || [] };
}
