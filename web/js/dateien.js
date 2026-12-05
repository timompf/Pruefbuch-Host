// BMA Servicebuch – Office-Dateien ohne Zusatzbibliothek: ZIP lesen/schreiben, Excel (.xlsx) erzeugen, Word (.docx) lesen und füllen
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
const enc = new TextEncoder(), dec = new TextDecoder();
async function strom(u8, art, modus) { const s = new Blob([u8]).stream().pipeThrough(new (modus === 'aus' ? CompressionStream : DecompressionStream)(art)); return new Uint8Array(await new Response(s).arrayBuffer()); }

/** ZIP lesen → Map(Name → Uint8Array) */
export async function zipLesen(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Die Datei ist kein gültiges Office-Dokument (ZIP).');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = new Map();
  for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
    const m = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), us = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), o = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (us > 60e6) throw new Error('Ein Teil der Datei ist zu groß.');
    const start = o + 30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true), d = u8.subarray(start, start + cs);
    out.set(name, m === 0 ? d.slice() : await strom(d, 'deflate-raw'));
  }
  return out;
}
/** ZIP schreiben (Deflate, wo der Browser es kann) → Blob */
export async function zipSchreiben(eintraege, typ = 'application/zip') {
  const teile = [], zentral = []; let off = 0;
  const kann = typeof CompressionStream !== 'undefined';
  for (const [name, inhalt] of eintraege) {
    const roh = typeof inhalt === 'string' ? enc.encode(inhalt) : inhalt, nb = enc.encode(name), crc = crc32(roh);
    let daten = roh, m = 0;
    if (kann && roh.length > 256 && !/\.(png|jpe?g|gif|emf|wmf)$/i.test(name)) { const z = await strom(roh, 'deflate-raw', 'aus'); if (z.length < roh.length) { daten = z; m = 8; } }
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, m, true); h.setUint32(14, crc, true); h.setUint32(18, daten.length, true); h.setUint32(22, roh.length, true); h.setUint16(26, nb.length, true);
    teile.push(new Uint8Array(h.buffer), nb, daten);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, m, true); c.setUint32(16, crc, true); c.setUint32(20, daten.length, true); c.setUint32(24, roh.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    zentral.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + daten.length;
  }
  const zl = zentral.reduce((s, x) => s + x.length, 0), ende = new DataView(new ArrayBuffer(22));
  ende.setUint32(0, 0x06054b50, true); ende.setUint16(8, eintraege.length, true); ende.setUint16(10, eintraege.length, true); ende.setUint32(12, zl, true); ende.setUint32(16, off, true);
  return new Blob([...teile, ...zentral, new Uint8Array(ende.buffer)], { type: typ });
}

const x = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const spalte = i => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
/** Excel-Datei erzeugen. blaetter: [{name, rows:[[…]], zahlSpalten:[Index] (Zahlen als Zahl), breiten:[…]}] */
export async function xlsxErzeugen(blaetter) {
  const E = [];
  E.push(['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${blaetter.map((b, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`]);
  E.push(['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
  E.push(['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${blaetter.map((b, i) => `<sheet name="${x(String(b.name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`]);
  E.push(['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${blaetter.map((b, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${blaetter.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
  E.push(['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" quotePrefix="1"/></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
  blaetter.forEach((b, i) => {
    const zs = new Set(b.zahlSpalten || []), breit = (b.rows[0] || []).map((_, c) => Math.min(60, Math.max(8, ...b.rows.slice(0, 200).map(r => String(r[c] ?? '').length + 2))));
    const rows = b.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      if (v === '' || v === null || v === undefined) return '';
      const ref = spalte(ci) + (ri + 1);
      if (ri > 0 && (typeof v === 'number' || (zs.has(ci) && /^-?\d+(\.\d+)?$/.test(String(v))))) return `<c r="${ref}"><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : /^0\d/.test(String(v)) ? ' s="2"' : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    E.push([`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${breit.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${b.rows.length > 1 ? `<autoFilter ref="A1:${spalte(Math.max(0, (b.rows[0] || []).length - 1))}${b.rows.length}"/>` : ''}</worksheet>`]);
  });
  return zipSchreiben(E, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// ---------- Word (.docx): Text und Tabellen lesen, Vorlagen füllen
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const kinder = (el, n) => [...el.childNodes].filter(c => c.localName === n);
const alle = (el, n) => [...el.getElementsByTagNameNS(W, n)];
const absatzText = p => alle(p, 't').map(t => t.textContent).join('');
const zellText = tc => kinder(tc, 'p').map(p => { let s = ''; for (const r of alle(p, 'r')) { for (const c of r.childNodes) { if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += '\t'; else if (c.localName === 'br') s += '\n'; else if (c.localName === 'sym' && /F0FE|F078|2612|2611/i.test(c.getAttributeNS(W, 'char') || '')) s += '☒'; } } return s; }).join('\n').trim();
/** Word-Dokument lesen → {absaetze:[Text], tabellen:[[[Zelltext]]], xml} */
export async function docxLesen(buf) {
  const z = await zipLesen(buf), d = z.get('word/document.xml');
  if (!d) throw new Error('Das ist kein Word-Dokument (.docx).');
  const doc = new DOMParser().parseFromString(dec.decode(d), 'application/xml'), body = alle(doc, 'body')[0];
  const absaetze = alle(body, 'p').map(absatzText).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const tabellen = alle(body, 'tbl').filter(t => !t.parentNode.closest?.('tbl')).map(t => kinder(t, 'tr').map(tr => kinder(tr, 'tc').map(zellText)));
  return { absaetze, tabellen, doc, zip: z };
}
/**
 * Word-Vorlage füllen. werte: {Beschriftung: Text} – der Text kommt in die Zelle rechts neben (bzw. unter) der Zelle mit der Beschriftung
 * oder hinter die Beschriftung im selben Absatz; listen: [{kopf:[Spaltenüberschriften], zeilen:[[…]]}] – Zeilen werden an die Tabelle mit diesen Überschriften angehängt.
 * kreuze: [Text] – Kontrollkästchen vor diesem Text werden angekreuzt.
 */
export async function docxFuellen(buf, { werte = {}, listen = [], kreuze = [] } = {}) {
  const z = await zipLesen(buf), doc = new DOMParser().parseFromString(dec.decode(z.get('word/document.xml')), 'application/xml');
  const norm = s => String(s).toLowerCase().replace(/[\s:*]/g, '');
  const setzeText = (tc, text) => {
    const ps = kinder(tc, 'p'); const p = ps[0] || tc.appendChild(doc.createElementNS(W, 'w:p'));
    for (const q of ps.slice(1)) q.remove();
    const rPr = alle(p, 'rPr')[0]?.cloneNode(true);
    for (const r of kinder(p, 'r')) r.remove();
    String(text ?? '').split('\n').forEach((zeile, i) => { const r = doc.createElementNS(W, 'w:r'); if (rPr) r.appendChild(rPr.cloneNode(true)); if (i) r.appendChild(doc.createElementNS(W, 'w:br')); const t = doc.createElementNS(W, 'w:t'); t.setAttribute('xml:space', 'preserve'); t.textContent = zeile; r.appendChild(t); p.appendChild(r); });
  };
  const gesetzt = new Set();
  for (const [label, wert] of Object.entries(werte)) {
    const nl = norm(label);
    for (const tc of alle(doc, 'tc')) {
      if (norm(zellText(tc)) !== nl) continue;
      const tr = tc.parentNode, zellen = kinder(tr, 'tc'), i = zellen.indexOf(tc);
      let ziel = zellen[i + 1];
      if (!ziel || /:\s*$/.test(zellText(ziel))) { const nr = kinder(tr.parentNode, 'tr')[kinder(tr.parentNode, 'tr').indexOf(tr) + 1]; ziel = nr ? kinder(nr, 'tc')[i] : null; }
      if (ziel) { setzeText(ziel, wert); gesetzt.add(label); break; }
    }
    if (gesetzt.has(label)) continue;
    for (const p of alle(doc, 'p')) {   // Beschriftung im Fließtext: „Kunde: ______“
      const t = absatzText(p); if (!norm(t).startsWith(nl)) continue;
      const r = doc.createElementNS(W, 'w:r'), tt = doc.createElementNS(W, 'w:t'); tt.setAttribute('xml:space', 'preserve'); tt.textContent = ' ' + wert; r.appendChild(tt); p.appendChild(r); gesetzt.add(label); break;
    }
  }
  for (const L of listen) {
    const kopf = L.kopf.map(norm);
    const tab = alle(doc, 'tbl').find(t => kinder(t, 'tr').some(tr => { const c = kinder(tr, 'tc').map(c => norm(zellText(c))); return kopf.filter(k => c.includes(k)).length >= Math.min(2, kopf.length); }));
    if (!tab) continue;
    const trs = kinder(tab, 'tr'), ki = trs.findIndex(tr => { const c = kinder(tr, 'tc').map(c => norm(zellText(c))); return kopf.filter(k => c.includes(k)).length >= Math.min(2, kopf.length); });
    const kz = kinder(trs[ki], 'tc').map(c => norm(zellText(c))), muster = trs[ki + 1] || trs[ki];
    for (const tr of trs.slice(ki + 1)) if (kinder(tr, 'tc').every(c => !zellText(c))) tr.remove();
    for (const zeile of L.zeilen) {
      const neu = muster.cloneNode(true), zellen = kinder(neu, 'tc');
      zellen.forEach(c => setzeText(c, ''));
      L.kopf.forEach((k, j) => { const i = kz.indexOf(norm(k)); if (i >= 0 && zellen[i]) setzeText(zellen[i], zeile[j]); });
      tab.appendChild(neu);
    }
  }
  if (kreuze.length) {   // Kontrollkästchen ☐ → ☒ im Absatz/der Zelle mit dem Text
    for (const p of alle(doc, 'p')) {
      const t = norm(absatzText(p)); if (!kreuze.some(k => t.includes(norm(k)))) continue;
      for (const tt of alle(p, 't')) if (tt.textContent.includes('☐')) { tt.textContent = tt.textContent.replace('☐', '☒'); break; }
      for (const e of [...p.getElementsByTagName('*')].filter(e => e.localName === 'checked')) e.setAttribute('w14:val', '1');
    }
  }
  z.set('word/document.xml', new XMLSerializer().serializeToString(doc));
  return zipSchreiben([...z.entries()], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
