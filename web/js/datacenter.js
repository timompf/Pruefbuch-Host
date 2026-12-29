// BMA Servicebuch – Hekatron Integral DataCenter „Daten / BMZ-Elemente“ (Lastenheft 16.12.2026, 4.1 F1). Rein, ohne Imports.
// Derselbe Inhalt kommt als CSV (UTF-8 mit BOM, „;“), TXT (UTF-16 LE, Tabulator) oder XLSX – hier immer als Zeilen (string[][]).
// Spalten werden über ihren Namen gefunden, nicht über die Position. Ergebnis im Format der übrigen Leser (importe.js):
// { fmt, rows, einz, mg, skip, hin, teilnehmer } und zusätzlich steuerungen, ausloeser, zentrale, bestandteile, fwp, akku, mgRinge.

const KOPF_E = ['MG', 'Melder-Nr.', 'Meldertyp', 'Text', 'Primärleitung', 'Melderalter'];
const k = v => String(v ?? '').toLowerCase().replace(/[\s.\-_]/g, '');
const s = v => String(v ?? '').trim();
const leer = v => /^[-–?.\s"]*$/.test(s(v));
/** Spalten ohne Bedeutung für das Programm (Prüfstatus des Projektierungswerkzeugs, Betriebsarten) – nicht in info */
const IGNORIERT = ['pindikator', 'alarmzwischenspeicher', 'nacht', 'tag', 'intervention', 'cad', 'pa', 'proj', 'text'];
/** Spalten, die ein eigenes Feld haben (nicht in info) */
const BELEGT = ['typ', 'subtyp', 'bmzsubtyp', 'nr', 'subnr', 'kundentext', 'hardware', 'teilzentrale', 'ring', 'ringposition'];

/** Text einer Datei (CSV „;“ oder Tabulator, Anführungszeichen, BOM) → Zeilen */
export function zeilenAusText(t) {
  t = String(t ?? '').replace(/^\uFEFF/, '');
  const probe = t.split(/\r?\n/).slice(0, 5).join('\n'), d = probe.includes('\t') ? '\t' : ';', rows = [];
  let z = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"' && !f) q = true;
    else if (ch === d) { z.push(f.trim()); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; z.push(f.trim()); f = ''; rows.push(z); z = []; }
    else f += ch;
  }
  if (f || z.length) { z.push(f.trim()); rows.push(z); }
  return rows;
}
const erste = zeilen => (zeilen || []).slice(0, 5).map(r => (r || []).map(s).join(' ').trim()).find(Boolean) || '';
/** „Daten / Info / Summe“ (reine Mengenübersicht) */
export const datacenterInfoSumme = zeilen => /daten\s*\/\s*info\s*\/\s*summe/i.test(erste(zeilen));
const MELDERTYP = { dkm: 'DKM', mehrkriterien: 'O/T', maxdif: 'TDM', ras: 'RAS', optisch: 'ORM', thermisch: 'T', multi: 'O/T' };
const typVon = (sub, bmz) => /freischalt/i.test(bmz) ? 'FSE' : MELDERTYP[k(sub)] || (/handfeuer/i.test(bmz) ? 'DKM' : s(sub));
const zahl = v => { const n = parseInt(s(v), 10); return Number.isFinite(n) ? n : null; };
/** „Akku M 2 x 44Ah“ → { anzahl: 2, ah: 44 } – nur bei eindeutiger Angabe */
export function akkuAus(text) {
  const m = s(text).match(/(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*Ah\b/i);
  if (m) return { anzahl: +m[1], ah: +m[2].replace(',', '.'), text: s(text) };
  const e = s(text).match(/\b(\d+(?:[.,]\d+)?)\s*Ah\b/i);
  return e ? { anzahl: 1, ah: +e[1].replace(',', '.'), text: s(text) } : { text: s(text) };
}

/** Zeilen eines DataCenter-Exports → P | { fehler } | null (anderes Format) */
export function datacenterLesen(zeilen) {
  const Z = (zeilen || []).map(r => (r || []).map(s));
  if (datacenterInfoSumme(Z)) return { fehler: 'Das ist die „Daten / Info / Summe“ – nur Mengenübersicht. Bitte im DataCenter „Daten › BMZ-Elemente“ exportieren.' };
  const titel = /daten\s*\/\s*bmz[-\s]*elemente/i.test(erste(Z));
  const ki = Z.findIndex(r => r.some(c => k(c) === 'kundentext') && r.some(c => k(c) === 'bmzsubtyp' || k(c) === 'ringposition'));
  if (ki < 0) return titel ? { fehler: 'Spalte „Typ“ bzw. „Nr“ fehlt – bitte den Export „Daten › BMZ-Elemente“ unverändert verwenden.' } : null;
  const K = Z[ki].map(k), i = n => K.indexOf(n);
  if (i('typ') < 0 || i('nr') < 0) return { fehler: 'Spalte „Typ“ bzw. „Nr“ fehlt – bitte den Export „Daten › BMZ-Elemente“ unverändert verwenden.' };
  const g = (r, n) => i(n) >= 0 ? s(r[i(n)]) : '';
  const infoVon = r => Z[ki].map((h, j) => [h, r[j]]).filter(([h, v], j) => !IGNORIERT.includes(K[j]) && !BELEGT.includes(K[j]) && !leer(v) && K[j]).map(([h, v]) => `${h}: ${s(v)}`).join('\n').slice(0, 500);
  const P = { fmt: 'Hekatron Integral – DataCenter BMZ-Elemente', rows: [KOPF_E], einz: true, mg: {}, mgRinge: {}, skip: [], hin: [], teilnehmer: [],
    steuerungen: [], ausloeser: [], zentrale: {}, bestandteile: [], fwp: [], akku: null, zentralen: [], baugruppen: [] };
  const skip = (grund, mg = null) => { const x = P.skip.find(y => y.grund === grund); if (x) x.n++; else P.skip.push({ grund, n: 1, mg }); };
  const tn = (r, rolle, extra = {}) => {
    const ring = g(r, 'ring'), pos = zahl(g(r, 'ringposition')); if (!ring || pos === null || ring.includes(',')) return;
    const info = infoVon(r);
    P.teilnehmer.push({ zentrale: g(r, 'teilzentrale') || '1', ring, pos, top: pos, adresse: String(pos), rolle, typ: g(r, 'hardware'), ort: g(r, 'kundentext').replace(/^\*+\s*/, ''), topologieSicher: true, ...extra, ...(info ? { info } : {}) });
  };
  const bg = new Set();   // Import & Zentrale (20.12.2026): Baugruppen aus „BMZ Modul“ / „Modul Position“, je Teilzentrale, Modul und Position einmal
  for (const r of Z.slice(ki + 1)) {
    const typ = g(r, 'typ'); if (!typ || r.every(leer)) continue;
    { const mod = g(r, 'bmzmodul'), pos = g(r, 'modulposition'), zn = g(r, 'teilzentrale') || '1';
      if (mod && !leer(mod) && !bg.has(`${zn}|${mod}|${pos}`)) { bg.add(`${zn}|${mod}|${pos}`); P.baugruppen.push({ znr: zn, marke: 'Hekatron', typ: mod.replace(/^(B\d+)\s+/, '$1-'), artnr: '', sn: '', steckplatz: leer(pos) ? '' : pos, sw: '', prod: '', bez: '' }); } }
    const nr = g(r, 'nr'), text = g(r, 'kundentext').replace(/^\*+\s*/, ''), bmz = g(r, 'bmzsubtyp');
    switch (k(typ)) {
      case 'meldergruppe': {
        const mg = zahl(nr); if (mg === null) { skip('Meldergruppe ohne Nummer'); break; }
        const sn = zahl(g(r, 'subnr'));
        if (sn === null) { P.mg[String(mg)] = text; if (g(r, 'ring')) P.mgRinge[String(mg)] = g(r, 'ring'); break; }
        const mt = typVon(g(r, 'subtyp'), bmz);
        P.rows.push([String(mg), String(sn), mt, text, g(r, 'ring'), '']);
        tn(r, 'melder', { mg, nr: sn });
        break;
      }
      case 'steuerung': {
        const st = { zentrale: g(r, 'teilzentrale') || '1', nr, text, subtyp: bmz, ueberwacht: /^ja$/i.test(g(r, 'überwacht')), anzahl: zahl(g(r, 'anzahl')) || 1 };
        if (g(r, 'bmzmodul')) st.anschluss = { modul: g(r, 'bmzmodul'), pos: g(r, 'modulposition'), anschluss: g(r, 'anschluß') };
        if (g(r, 'ring') && zahl(g(r, 'ringposition')) !== null) { st.ring = g(r, 'ring'); st.pos = zahl(g(r, 'ringposition')); if (g(r, 'hardware')) st.typ = g(r, 'hardware'); }
        P.steuerungen.push(st);
        tn(r, /sirene|blitz|signal/i.test(bmz + ' ' + text) ? 'signalgeber' : 'steuerung', { nr: zahl(nr) ?? nr, ...(bmz ? { subtyp: bmz } : {}) });   // 4.5: Subtyp für die ÜE-Erkennung
        break;
      }
      case 'modul': { const v = text.replace(/^#\s*/, ''); tn(r, 'modul', v ? { verknuepft: v } : {}); break; }
      case 'eingang': P.ausloeser.push({ art: 'eingang', nr, text }); tn(r, 'eingang', { nr: zahl(nr) ?? nr }); break;
      case 'extern': P.ausloeser.push({ art: 'extern', nr, text }); break;
      case 'alarmierungsbereich': P.ausloeser.push({ art: 'alarmbereich', nr, text: text || bmz }); break;
      case 'verzögerungsebene': P.ausloeser.push({ art: 'verzoegerung', nr, text: text || bmz }); break;
      case 'teilzentrale': if (!P.zentrale.typ) P.zentrale = { ...P.zentrale, typ: g(r, 'hardware'), nr }; else P.hin.push(`Weitere Teilzentrale ${nr}: ${g(r, 'hardware')}`);
        if (!P.zentralen.some(x => x.nr === (nr || '1'))) P.zentralen.push({ nr: nr || '1', marke: 'Hekatron', typ: g(r, 'hardware'), bez: '', sn: '' }); break;
      case 'batterie': if (g(r, 'hardware')) P.akku = akkuAus(g(r, 'hardware')); break;
      case 'bedienfeld': if (g(r, 'hardware') || text) P.bestandteile.push({ typ: g(r, 'hardware'), text }); break;
      case 'feuerwehrbedienfeld': if (g(r, 'hardware')) P.fwp.push({ typ: g(r, 'hardware'), nr }); break;
      case 'netz': if (text) P.zentrale.info = [P.zentrale.info, text].filter(Boolean).join('\n'); break;
      case 'ring': case 'stromversorgung': break;
      default: skip(`${typ} (nicht übernommen)`);
    }
  }
  P.baugruppen.sort((a, b) => a.znr.localeCompare(b.znr, 'de', { numeric: true }) || a.steckplatz.localeCompare(b.steckplatz, 'de', { numeric: true }));
  // je Zentrale und Ring nach Top-Adresse (Ring Position)
  P.teilnehmer.sort((a, b) => String(a.zentrale).localeCompare(String(b.zentrale), 'de', { numeric: true }) || String(a.ring).localeCompare(String(b.ring), 'de', { numeric: true }) || a.top - b.top);
  // Vorschlag „Geräte aus dem Import“ (steuergruppen.js › geraeteVorschlag): Zentrale, Bedienfelder, Feuerwehrperipherie; Akku mit Anzahl und Kapazität
  const FWP = [['FAT', /\bFAT\b/i], ['FBF', /\bFBF\b/i], ['FIBS', /FIBS/i], ['FSD', /FSD/i]];
  P.geraete = [...(P.zentrale.typ ? [{ kat: 'zentrale', bez: 'Brandmelderzentrale', typ: P.zentrale.typ }] : []), ...P.bestandteile.map(b => ({ kat: 'zentrale', bez: b.text || 'Bedienfeld', typ: b.typ })),
    ...P.fwp.map(f => { const u = (FWP.find(([, re]) => re.test(f.typ)) || [''])[0]; return { kat: 'fwp', unterart: u, bez: u ? { FAT: 'Feuerwehr-Anzeigetableau', FBF: 'Feuerwehr-Bedienfeld', FIBS: 'Feuerwehr-Informations- und Bediensystem', FSD: 'Feuerwehr-Schlüsseldepot' }[u] : 'Feuerwehrperipherie', typ: f.typ }; })];
  P.akkus = P.akku ? [{ typ: P.akku.text, ...(P.akku.anzahl ? { anz: P.akku.anzahl } : {}), ...(P.akku.ah ? { ah: P.akku.ah } : {}) }] : [];
  if (!P.akku) delete P.akku;
  return P.rows.length > 1 || P.teilnehmer.length ? P : { fehler: 'Im Export stehen keine Melder.' };
}
