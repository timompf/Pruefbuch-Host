// BMA Servicebuch – Hekatron Integral Analysis „Teilnehmerdaten“ / „Subscriberdata“ (XML) (Lastenheft 16.12.2026, 4.2 F1). Rein, ohne Imports.
// Je SlaveeepromData (SCU = Zentrale, LoopNumber = Zentrale × 100 + Ring) ein Gerät mit TopAddress, ArticleNumber, SerialNumber, SWRelease;
// darunter die Elemente: Melder/Cmd533Melder (ElementNumber = MG, IndicatorNumber = Melder-Nr.), Ausgang (Steuerung), Eingang/BxEingang.
// Kleiner eigener Tag-Leser (Node kennt keinen DOMParser); 65535 = Element ohne Nummer.

const KOPF_E = ['MG', 'Melder-Nr.', 'Meldertyp', 'Text', 'Primärleitung', 'Melderalter'];
const FREI = 65535;
const attrs = s => { const o = {}; for (const m of String(s || '').matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) o[m[1]] = m[2]; return o; };
const zahl = v => { const n = parseInt(String(v ?? '').trim(), 10); return Number.isFinite(n) ? n : null; };
/** Elemente in Reihenfolge: [{ tag, a, tiefe }] – nur öffnende (und leere) Tags */
function tags(xml) {
  const out = []; let tiefe = 0;
  for (const m of String(xml).matchAll(/<(\/?)([A-Za-z_][\w.:-]*)([^>]*?)(\/?)>/g)) {
    if (m[1]) { tiefe--; continue; }
    out.push({ tag: m[2], a: attrs(m[3]), tiefe }); if (!m[4]) tiefe++;
  }
  return out;
}
const MELDER = /^(Melder|Cmd533Melder)$/, AUSGANG = /^(Ausgang|BxAusgang|BxIomAusgang)$/, EINGANG = /^(Eingang|BxEingang)$/;

const sauber = v => String(v ?? '').replace(/&#x?[0-9a-f]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const snVon = v => { const s = sauber(v); return /^[0?\-]*$/.test(s) ? '' : s; };
/** „21-05-26“ (TT-MM-JJ) → „2026-05-21“, sonst '' */
const datumVon = v => { const m = sauber(v).match(/^(\d\d)-(\d\d)-(\d\d)$/); return m ? `20${m[3]}-${m[2]}-${m[1]}` : ''; };
/** Baugruppe einer Zentrale (LoopNumber 0): Element mit ArticleNumber, Kurzbezeichnung/Produktionsdatum aus dem Parametersatz „Wartung“ */
function baugruppe(P, T, i, scu) {
  const sd = T[i], el = T[i + 1], innen = []; for (let j = i + 1; j < T.length && T[j].tiefe > sd.tiefe; j++) innen.push(T[j]);
  const wert = p => innen.find(x => x.a.Parameter === p && x.a.EEpromValue != null)?.a.EEpromValue;
  const typ = sauber(wert('Kurzbezeichnung')) || sauber(String(el.a.SubModuleName || '').replace(/^\(\d+\)\s*/, '')) || (/^(ExtHardwareElement|SubbasedElement)$/.test(el.tag) ? '' : el.tag);
  const b = { znr: scu, marke: 'Hekatron', typ, artnr: sauber(el.a.ArticleNumber), sn: snVon(el.a.DecodedSerialNumber) || snVon(el.a.SerialNumber),
    steckplatz: sauber(el.a.Slotnumber ?? el.a.RelPos ?? ''), sw: sauber(el.a.SWVersion), prod: datumVon(wert('Produktionsdatum')), bez: '' };
  P.baugruppen.push(b);
  let z = P.zentralen.find(x => x.nr === scu); if (!z) P.zentralen.push(z = { nr: scu, marke: 'Hekatron', typ: '', bez: '', sn: '' });
  if (el.tag === 'MCU' && !z.sn) z.sn = b.sn;
}
/** XML-Text → P | null */
export function integralLesen(xml) {
  const t = String(xml || '');
  if (!/<SlaveeepromData\b/.test(t) || !/TopAddress=/.test(t)) return null;
  const T = tags(t), P = { fmt: 'Hekatron Integral Analysis – Teilnehmerdaten (XML)', rows: [KOPF_E], einz: true, mg: {}, skip: [], hin: [], teilnehmer: [], zentralen: [], baugruppen: [], steuerungen: [] };
  for (let i = 0; i < T.length; i++) {
    if (T[i].tag !== 'SlaveeepromData') continue;
    const sd = T[i], loop = zahl(sd.a.LoopNumber), scu = String(zahl(sd.a.SCU) ?? ''), geraet = T[i + 1];
    if (loop === 0 && geraet && geraet.tiefe === sd.tiefe + 1 && scu) { baugruppe(P, T, i, scu); continue; }   // Import & Zentrale (20.12.2026): Baugruppen der Zentrale
    if (!geraet || geraet.tiefe !== sd.tiefe + 1 || loop === null || loop === 0 || geraet.a.TopAddress == null) continue;   // Loop 0: Baugruppen der Zentrale
    const kinder = []; for (let j = i + 2; j < T.length && T[j].tiefe > geraet.tiefe; j++) kinder.push(T[j]);
    const melder = kinder.filter(k => MELDER.test(k.tag) && zahl(k.a.ElementNumber) !== null && zahl(k.a.ElementNumber) !== FREI);
    const aus = kinder.filter(k => AUSGANG.test(k.tag) && zahl(k.a.ElementNumber) !== FREI), ein = kinder.filter(k => EINGANG.test(k.tag) && zahl(k.a.ElementNumber) !== FREI);
    const top = zahl(geraet.a.TopAddress), ring = String(loop >= 100 ? loop % 100 : loop), typ = geraet.tag;
    const rolle = melder.length || kinder.some(k => k.tag === 'McpMelder') ? 'melder' : aus.length && !ein.length ? 'steuerung' : ein.length ? 'eingang' : 'modul';   // BX-Module ohne genutzte Elemente: modul
    const sn = String(geraet.a.DecodedSerialNumber || geraet.a.SerialNumber || '').trim(), sw = String(geraet.a.SWRelease || '').trim(), art = String(geraet.a.ArticleNumber || '').trim();
    const info = [sn ? `Seriennummer: ${sn}` : '', sw ? `SW: ${sw}` : '', `Loop: ${loop}`].filter(Boolean).join('\n');
    const x = { zentrale: scu, ring, pos: top, top, adresse: String(top), rolle, typ, ort: '', topologieSicher: true, ...(art ? { artnr: art } : {}), ...(sn ? { seriennr: sn } : {}), ...(sw ? { sw } : {}), info };
    if (melder.length) { x.mg = zahl(melder[0].a.ElementNumber); x.nr = zahl(melder[0].a.IndicatorNumber) ?? 1; }
    else if (aus.length) x.nr = zahl(aus[0].a.ElementNumber);
    else if (ein.length) x.nr = zahl(ein[0].a.ElementNumber);
    P.teilnehmer.push(x);
    // 29.12.2026: jeder benutzte Ausgang ist eine Steuerung (BX-REL4 hat vier; Module mit Ein- und Ausgängen)
    aus.forEach(k => { const p = zahl(k.a.relPos); P.steuerungen.push({ zentrale: scu, nr: String(zahl(k.a.ElementNumber) ?? ''), text: '', ring, pos: top, adresse: String(top), typ, rolle: 'steuerung', anschluss: [`Ring ${ring} · Adresse ${top} · ${typ}`, p !== null ? `Ausgang ${p + 1}` : ''].filter(Boolean).join(' · ') }); });
    for (const k of melder) { const mg = zahl(k.a.ElementNumber), nr = zahl(k.a.IndicatorNumber) ?? 1; P.rows.push([String(mg), String(nr), '', '', ring, '']); }
  }
  if (!P.teilnehmer.length) return null;
  P.zentralen.sort((a, b) => a.nr.localeCompare(b.nr, 'de', { numeric: true }));
  P.baugruppen.sort((a, b) => a.znr.localeCompare(b.znr, 'de', { numeric: true }) || a.steckplatz.localeCompare(b.steckplatz, 'de', { numeric: true }));
  P.teilnehmer.sort((a, b) => String(a.zentrale).localeCompare(String(b.zentrale), 'de', { numeric: true }) || String(a.ring).localeCompare(String(b.ring), 'de', { numeric: true }) || a.top - b.top);
  P.rows = [KOPF_E, ...P.rows.slice(1).sort((a, b) => +a[0] - +b[0] || +a[1] - +b[1])];
  return P;
}
