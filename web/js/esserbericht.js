// BMA Servicebuch – Esser „Anlagenreport“ aus tools 8000 (PDF, als Textzeilen) (Import & Zentrale, Entwurf 20.12.2026). Rein, ohne Imports.
// Abschnitte: Netzwerkdaten (Zentralen), Zentralenausbau (Karten, Mikromodule, FBF, ÜE), Analoglinie (Übersicht) (Busteilnehmer je KA),
// Meldergruppen (Gruppentext, Melder), Steuergruppen (Installationsort, Kontaktart). Meldertypen bleiben roh – importe.js ordnet sie zu.

const ABSCHNITTE = ['Zentralenausbau', 'Analoglinie (Übersicht)', 'Meldergruppen', 'Steuergruppen'];
const KOPF_E = ['MG', 'Melder-Nr.', 'Meldertyp', 'Text', 'Primärleitung', 'Melderalter'];
const s = v => String(v ?? '').replace(/_{3,}.*$/, '').trim();
/** Mikromodul-Text → Katalogtyp */
const modulTyp = t => /essernet\s*62/i.test(t) ? 'essernet-Modul 62,5 kBd' : /essernet\s*500/i.test(t) ? 'essernet-Modul 500 kBd' : /esserbus-?PLus/i.test(t) ? 'esserbus-PLus-Modul'
  : /esserbus/i.test(t) ? 'Ringmodul' : /relais/i.test(t) ? '3-Relais-Modul' : /rs232|tty/i.test(t) ? 'RS232/TTY-Modul' : t.replace(/\s*\(.*$/, '').trim();
/** Alarmierungskoppler → signalgeber (wie Melderservice); Koppler, Relais, TAL, FCT → modul; sonst Melder */
const rolleVon = typ => /^alarm|signal|sirene|blitz/i.test(typ) ? 'signalgeber' : /rel|tal|fct|gruppe|koppler|transponder/i.test(typ) ? 'modul' : 'melder';

/** „Ansteuerung durch“ einer Steuergruppe → { durch, mg?, ausl? }: mg nur, wenn jede Zeile „Feuer von Gruppe n“ lautet; ausl „stoerung“ nur bei reinen Störungen (29.12.2026) */
export function ansteuerungLesen(zeilen) {
  const L = (zeilen || []).map(z => s(z).replace(/^-\s*/, '')).filter(Boolean), out = { durch: L.join('; ') }; if (!L.length) return out;
  const G = L.map(z => (z.match(/^Feuer von (?:Melder)?gruppen?\s+([\d\s,–-]+|\d+(?:\s*bis\s*\d+)?)$/i) || [])[1]);
  if (G.every(Boolean)) { const M = new Set(); for (const g of G) for (const x of g.split(',')) { const [a, b] = x.split(/\s*(?:-|–|bis)\s*/).map(Number); if (a > 0) for (let n = a; n <= Math.min(b || a, a + 999); n++) M.add(n); } if (M.size) out.mg = [...M].sort((a, b) => a - b); }
  else if (L.every(z => /^Störung\b/i.test(z))) out.ausl = 'stoerung';
  return out;
}

/** Zeilen (string[]) → P | null */
export function esserBerichtLesen(zeilen) {
  const Z = (Array.isArray(zeilen) ? zeilen : []).map(s);
  if (!Z.includes('Zentralenausbau') || !Z.some(z => /^Busteilnehmer der Analoglinie \d+/.test(z))) return null;
  const P = { fmt: 'Esser – Anlagenreport (PDF, tools 8000)', rows: [KOPF_E], einz: true, mg: {}, skip: [], hin: [], teilnehmer: [], zentralen: [], baugruppen: [], steuerungen: [], geraete: [], akkus: [] };
  const zentrale = nr => { let z = P.zentralen.find(x => x.nr === nr); if (!z) P.zentralen.push(z = { nr, marke: 'Esser', typ: '', bez: '', sn: '' }); return z; };
  const ringZ = new Map();   // Primärleitung → Zentrale
  const gesehen = new Set();
  let teil = '', znr = '1', karte = '', ring = '', gruppe = null, steuer = null, liste = null; const ues = new Map();   // ÜE → Meldergruppen, die sie auslösen
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i]; let m;
    if ((m = z.match(/\bZentrale (\d+);/)) && !/^Zentralennummer/.test(z)) znr = m[1];
    if (/^Übersicht der (Ansteuerungen|Bedingungen|Übertragungseinrichtungen)/.test(z)) { teil = ''; continue; }
    if (/^Seite \d+ von \d+$/.test(z)) {   // Abschnitt aus der Kopfzeile der Seite (Folgeseiten wiederholen die Überschrift nicht)
      const k = Z[i - 1] || '', n = Z[i + 1] || '';
      teil = /^Übersicht der Meldergruppen/.test(k) ? 'Meldergruppen' : /^Übersicht der Steuergruppen/.test(k) ? 'Steuergruppen' : /^Hardwareausbau Zentrale/.test(k) ? 'Zentralenausbau'
        : /^Busteilnehmer der Analoglinie/.test(k) ? 'Analoglinie (Übersicht)' : ABSCHNITTE.includes(n) ? n : '';
      if (ABSCHNITTE.includes(n)) i++;
      continue;
    }
    // Netzwerkdaten: „Zentralennummer 1 ; Bezeichnung“, darunter „Zentralentyp: …“
    if ((m = z.match(/^Zentralennummer (\d+)\s*;\s*(.*)$/))) { const x = zentrale(m[1]); x.bez = x.bez || m[2].trim(); const t = (Z[i + 1] || '').match(/^Zentralentyp:\s*(.+)$/); if (t) x.typ = x.typ || t[1].trim(); continue; }
    if ((m = z.match(/^Zentralennummer (\d+):\s*([^;]+);\s*Bezeichnung:\s*(.*)$/))) { znr = m[1]; const x = zentrale(znr); x.typ = m[2].trim(); x.bez = m[3].trim() || x.bez; teil = 'Zentralenausbau'; karte = ''; continue; }
    if (teil === 'Zentralenausbau') {
      const bg = (typ, steckplatz, bez = '') => P.baugruppen.push({ znr, marke: 'Esser', typ, artnr: '', sn: '', steckplatz, sw: '', prod: '', bez });
      if (/^Basiskarte:?$/.test(z)) { karte = 'Basiskarte'; bg('Basiskarte', karte); continue; }
      if ((m = z.match(/^Peripheriekarte(?: mit Mikromodul)?\s*(\d*)/))) { karte = `Peripheriekarte${m[1] ? ' ' + m[1] : ''}`; bg('Peripheriekarte', karte); continue; }
      if ((m = z.match(/^Mikromodul Erweiterungskarte\s*(\d+)/))) { karte = `Erweiterungskarte ${m[1]}`; continue; }
      if ((m = z.match(/^Mikromodul\s*(\d*):\s*(.+)$/))) {
        if (/unbenutzt/i.test(m[2])) continue;
        const pl = (m[2].match(/Primärleitung (\d+)/) || [])[1]; if (pl) ringZ.set(pl, znr);
        bg(modulTyp(m[2]), m[1] && /^Erweiterungskarte/.test(karte) ? `${karte}/${m[1]}` : karte, m[2].trim()); continue;
      }
      if ((m = z.match(/Paralleltableau\s*([\w-]+)\s*\/\s*FAT/i))) P.geraete.push({ kat: 'fwp', unterart: 'FAT', bez: 'Feuerwehr-Anzeigetableau', typ: `Paralleltableau ${m[1]}`, znr });
      if ((m = z.match(/^Feuerwehrbedienfeld\s*(.*)$/))) { zentrale(znr).fbf = true; P.geraete.push({ kat: 'fwp', unterart: 'FBF', bez: 'Feuerwehr-Bedienfeld', typ: m[1].trim(), znr }); continue; }
      if (/^Übertragungseinrichtung\s*:\s*\d+\s*vorhanden/.test(z)) { zentrale(znr).ue = true; P.geraete.push({ kat: 'fwp', unterart: 'ÜE', bez: 'Übertragungseinrichtung', typ: '', znr }); continue; }
      continue;
    }
    // Analoglinie (Übersicht): „KA n Typ [mit Trenner]“ + „SerienNr.: …; Zuordnung: Gruppe g/Melder m ; Text“
    if ((m = z.match(/^Busteilnehmer der Analoglinie (\d+)/))) { ring = m[1]; continue; }
    if (teil === 'Analoglinie (Übersicht)' && (m = z.match(/^KA (\d+)\s+(.+?)(?:\s+mit Trenner)?$/))) {
      const key = `${ring}|${m[1]}`; if (gesehen.has(key)) continue; gesehen.add(key);
      const d = (Z[i + 1] || '').match(/SerienNr\.:\s*([^;]*);\s*Zuordnung:\s*Gruppe (\d+)\/Melder (\d+)\s*;?\s*(.*)$/), typ = m[2].trim();
      P.teilnehmer.push({ zentrale: ringZ.get(ring) || znr, ring, pos: +m[1], top: +m[1], adresse: m[1], rolle: rolleVon(typ), typ, ort: d ? d[4].trim() : '', topologieSicher: true,
        ...(d && d[1].trim() && !/^[0?-]*$/.test(d[1].trim()) ? { sn: d[1].trim() } : {}), ...(d ? { mg: +d[2], nr: +d[3] } : {}) });
      continue;
    }
    // Meldergruppen: „n; Text Installationsort: esserbus-Modul 133“, darunter „Melder m; Text; Typ mit Trenner SN:…“
    if (teil === 'Meldergruppen') {
      if ((m = z.match(/^(\d+);\s*(.*?)\s+Installationsort:\s*(.*)$/))) { gruppe = { mg: m[1], text: m[2].trim(), ring: (m[3].match(/(\d+)\s*$/) || [])[1] || '' }; P.mg[gruppe.mg] = gruppe.text; continue; }
      if (gruppe && (m = z.match(/^Melder (\d+);\s*[^;]*;\s*(.+?)(?:\s+mit Trenner)?(?:\s+SN:\S*)?$/))) P.rows.push([gruppe.mg, m[1], m[2].trim(), gruppe.text, gruppe.ring, '']);
      if (gruppe && /^Konfiguration:\s*Feuer\b/i.test(z)) for (const u of z.matchAll(/(?:^|[;,]\s*)ÜE (\d+)/g)) { const k = `${znr}|${u[1]}`; if (!ues.has(k)) ues.set(k, new Set()); ues.get(k).add(+gruppe.mg); }
      continue;
    }
    // Steuergruppen: „n; Text“, darunter „Installationsort: …“, „Kontaktart: …“, „Konfiguration: …“
    if (teil === 'Steuergruppen') {
      if ((m = z.match(/^(\d+);\s*(.*)$/))) { steuer = { nr: m[1], text: m[2].trim(), zentrale: znr, ort: '', kontakt: '', konfig: '', fest: true }; liste = null; P.steuerungen.push(steuer); continue; }
      if (!steuer) continue;
      if ((m = z.match(/^Ansteuerung durch:\s*(.*)$/))) { liste = [m[1]]; Object.assign(steuer, ansteuerungLesen(liste)); continue; }
      if (liste && /^-\s/.test(z)) { liste.push(z); delete steuer.mg; delete steuer.ausl; Object.assign(steuer, ansteuerungLesen(liste)); continue; }
      liste = null;
      if ((m = z.match(/^Installationsort:\s*(.*)$/))) {
        steuer.ort = m[1].trim(); const o = steuer.ort.match(/esserbus-Modul (\d+)\s*-\s*\S+\s+(\d+)\/(\d+)/);
        if (o) { steuer.ring = o[1]; const tn = P.teilnehmer.find(x => x.ring === o[1] && x.mg === +o[2] && x.nr === +o[3]); if (tn) { steuer.pos = tn.pos; steuer.typ = tn.typ; } }
        if (!steuer.typ && /relais/i.test(steuer.ort)) steuer.typ = 'Relais';
        steuer.anschluss = steuer.pos ? `Ring ${steuer.ring} · Adresse ${steuer.pos} · ${steuer.typ}` : steuer.ort;
      } else if ((m = z.match(/^Kontaktart:\s*(.*)$/))) steuer.kontakt = m[1].trim();
      else if ((m = z.match(/^Konfiguration:\s*(.*)$/))) { steuer.konfig = m[1].trim(); if (/\binvers\b/i.test(steuer.konfig)) steuer.ruhe = 'Ruhestrom'; }
    }
  }
  if (!P.zentralen.length && !P.teilnehmer.length) return null;
  const n = () => P.zentralen.filter(z => z.typ).length;
  P.hin.push(`Anlagenreport: ${P.zentralen.length} Zentrale(n), ${P.baugruppen.length} Baugruppen, ${P.teilnehmer.length} Busteilnehmer, ${P.steuerungen.length} Steuergruppen.`);
  for (const [k, M] of ues) { const [z, u] = k.split('|'); P.steuerungen.push({ kennung: `UE${u}`, nr: '', text: `ÜE ${u}: Brand`, zentrale: z, zweck: 'FARE', fest: true, mg: [...M].sort((a, b) => a - b) }); }   // 29.12.2026: Brandübertragung mit ihren Gruppen
  if (n() < P.zentralen.length) P.hin.push('Nicht bei jeder Zentrale steht ein Zentralentyp.');
  return P;
}
