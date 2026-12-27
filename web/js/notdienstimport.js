// BMA Servicebuch – Import einer Jahresübersicht „Notdienst“ (27.12.2026): zwölf Monatsspalten mit Tag, Wochentag und Text; der Name steht am ersten Tag des Dienstes.
// Quelle: Texte eines PDF mit Lage (pdfposition.js) oder Zeilen eines Excel-Blatts. Rein, nur die Rechenregeln aus notdienst.js. Test: tests/notdienstimport_test.mjs
import { wochentag, schicht, plusTage, wirksam, zeitOk } from './notdienst.js';

const MON = [/^jan(uar|\.)?$/i, /^feb(ruar|\.)?$/i, /^m(ä|ae)rz$|^mrz\.?$/i, /^apr(il|\.)?$/i, /^mai$/i, /^jun(i|\.)?$/i, /^jul(i|\.)?$/i, /^aug(ust|\.)?$/i, /^sep(t|tember)?\.?$/i, /^okt(ober|\.)?$/i, /^nov(ember|\.)?$/i, /^dez(ember|\.)?$/i];
const monatVon = t => MON.findIndex(r => r.test(String(t).trim().replace(/\s*(20)?\d\d$/, ''))) + 1;
const TAG = '(mo|di|mi|do|fr|sa|so)(?:ntag|enstag|ttwoch|nnerstag|eitag|mstag|nnabend)?\\.?';      // nur ganze Wochentage: „Moser“ oder „Sommer“ sind Namen
const NUR_TAG = new RegExp(`^${TAG}$`, 'i'), ZAHL_TAG = new RegExp(`^(\\d{1,2})\\.?\\s*${TAG}$`, 'i'), KURZ = { mo: 1, di: 2, mi: 3, do: 4, fr: 5, sa: 6, so: 7 };
/** Feiertage und besondere Tage in üblichen Schreibweisen: sie stehen in derselben Zelle wie der Name und werden abgetrennt */
const FEIER = new RegExp('(?:^|\\s)(?:' + ['neujahr(?:stag)?', '(?:heilige?|hl\\.?)\\s*(?:drei|3)\\s*k(?:ö|oe)nige?', '(?:internat(?:ionaler|\\.)?\\s*|welt)?frauentag', 'rosenmontag', 'faschings?\\S*', 'aschermittwoch', 'valentinstag', 'gr(?:ü|ue)ndonnerstag', 'karfreitag', 'karsamstag',
  'oster(?:sonntag|montag|n)', 'tag\\s+der\\s+arbeit', 'maifeiertag', '(?:christi|chr\\.?)\\s*himmelfahrt', '(?:christi\\s*)?himmelfahrt', 'vatertag', 'muttertag', 'pfingst(?:sonntag|montag|en)', 'fronleichnam', 'mari(?:ä|ae|a)\\s*himmelfahrt', 'weltkindertag',
  'tag\\s+der\\s+(?:deutschen|dt\\.?|dtsch\\.?)\\s*einheit', 'reformationstag', 'allerheiligen', 'allerseelen', 'halloween', '(?:buß|buss)-?\\s*(?:und|u\\.|&)\\s*bettag', 'volkstrauertag', 'totensonntag', '[1-4]\\.\\s*advent', 'nikolaus', 'heilig(?:er)?\\s*abend',
  '(?:[12]\\.|erster|zweiter)\\s*(?:weihnachts(?:feier)?tag|weihn\\.?(?:-?tag)?)', 'weihnachten', 's(?:i|y)lvester', '(?:beginn|ende|anfang)\\s*(?:der\\s*)?(?:sommer|winter)zeit', '(?:sommer|winter)zeit'].join('|') + ')(?=$|[\\s,;/|–-])', 'gi');
const sauber = t => { let a = ` ${String(t || '').replace(/\s+/g, ' ').replace(/([a-zäöüß])- (?=[a-zäöüß])/g, '$1')} `, b;      // Trennung am Zeilenende: „Pfingst- montag“
  do { b = a; a = a.replace(FEIER, ' '); } while (a !== b); return a.replace(/^[\s,;/|–-]+|[\s,;/|–-]+$/g, '').replace(/\s+/g, ' '); };
const p2 = n => String(n).padStart(2, '0'), deD = d => `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const tageIm = (j, m) => new Date(Date.UTC(j, m, 0)).getUTCDate();
const KEINE = 'Keine Jahresübersicht erkannt: Es fehlen die zwölf Spalten mit den Monatsnamen. Erwartet werden je Monat Tag, Wochentag und der Name am ersten Tag des Notdienstes.';

/** Zellen {monat, tag, text} → {jahr, eintraege: [{datum, name}], warnungen}. Dienste stehen an dem Wochentag, an dem die meisten Namen stehen; anderes wird gemeldet. */
export function auswerten(jahr, zellen) {
  const L = [], je = {}, leer = [];
  for (const z of zellen) {
    if (!(z.tag >= 1 && z.tag <= tageIm(jahr, z.monat))) continue;
    const name = sauber(z.text), datum = `${jahr}-${p2(z.monat)}-${p2(z.tag)}`; if (!/[a-zäöüß]/i.test(name)) { if (/[a-zäöüß]/i.test(z.text)) leer.push({ datum, text: String(z.text).trim() }); continue; }
    L.push({ datum, name }); const w = wochentag(datum); je[w] = (je[w] || 0) + 1;
  }
  if (!L.length) throw new Error('In der Übersicht stehen keine Namen. Erwartet wird der Name am ersten Tag des Notdienstes.');
  const tag = +Object.entries(je).sort((a, b) => b[1] - a[1])[0][0];
  L.sort((a, b) => (a.datum < b.datum ? -1 : 1));
  return { jahr, eintraege: L.filter(e => wochentag(e.datum) === tag), warnungen: [...L.filter(e => wochentag(e.datum) !== tag).map(e => `${deD(e.datum)}: „${e.name}“ steht nicht am üblichen Wochentag und wird nicht übernommen.`),
    ...leer.filter(e => wochentag(e.datum) === tag).map(e => `${deD(e.datum)}: „${e.text}“ gilt als Feiertag, ein Name fehlt. Den Dienst bitte von Hand vergeben.`)] };
}
/** Jahr aus Überschriften; mehrere Kandidaten entscheidet der Wochentag der gelesenen Tage */
function jahrWaehlen(texte, tage) {
  const K = [...new Set(texte.flatMap(t => String(t).match(/(?<!\d)20\d\d(?!\d)/g) || []).map(Number))], passt = j => tage.filter(t => t.wt && t.tag <= tageIm(j, t.monat) && wochentag(`${j}-${p2(t.monat)}-${p2(t.tag)}`) === t.wt).length;
  const mit = tage.some(t => t.wt), alle = K.length ? K : mit ? Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 2 + i) : [];
  const best = alle.map(j => [j, passt(j)]).sort((a, b) => b[1] - a[1])[0];
  if (!best || (mit && best[1] < tage.filter(t => t.wt).length * 0.9)) throw new Error('Das Jahr der Übersicht ist nicht erkennbar: Jahreszahl und Wochentage passen nicht zusammen.');
  return best[0];
}

/** Jahresübersicht aus den Texten eines PDF */
export function ausTexten(T) {
  if (!T.length) throw new Error('Das PDF enthält keinen lesbaren Text (z. B. ein Scan). Bitte die Excel-Datei oder ein aus Excel gespeichertes PDF nehmen.');
  const zellen = [], tage = []; let gefunden = false;
  for (const s of [...new Set(T.map(t => t.seite))]) {
    const S = T.filter(t => t.seite === s), monate = S.map(t => ({ ...t, m: monatVon(t.text) })).filter(t => t.m);
    const zeile = monate.map(a => monate.filter(b => Math.abs(b.y - a.y) < 3)).sort((a, b) => b.length - a.length)[0];
    if (!zeile || new Set(zeile.map(t => t.m)).size < 3) continue;
    const kopf = [...new Map(zeile.sort((a, b) => b.x - a.x).map(t => [t.m, t])).values()].sort((a, b) => a.x - b.x), unten = S.filter(t => t.y > kopf[0].y + 2);
    // Tage: Zahl und Wochentag nebeneinander, je nach Programm ein Stück oder zwei
    const TG = [], benutzt = new Set();
    for (const t of unten) {
      let m = ZAHL_TAG.exec(t.text); if (m) { TG.push({ x: t.x, x2: t.x2 ?? t.x + 20, y: t.y, tag: +m[1], wt: KURZ[m[2].toLowerCase()] }); benutzt.add(t); continue; }
      m = NUR_TAG.exec(t.text); if (!m) continue;
      const z = unten.filter(u => /^\d{1,2}\.?$/.test(u.text) && u.x < t.x && t.x - u.x < 40 && Math.abs(u.y - t.y) < 3).sort((a, b) => b.x - a.x)[0];
      if (z) { TG.push({ x: z.x, x2: t.x2 ?? t.x + 12, y: t.y, tag: parseInt(z.text, 10), wt: KURZ[m[1].toLowerCase()] }); benutzt.add(z).add(t); }
    }
    // Spalten: Tage nach ihrer Lage bündeln, in der Reihenfolge der Überschriften
    const sp = []; for (const t of [...TG].sort((a, b) => a.x - b.x)) { const l = sp.at(-1); if (l && t.x - l.x0 < 22) l.T.push(t); else sp.push({ x0: t.x, T: [t] }); }
    const SP = sp.filter(x => x.T.length >= 20); if (SP.length !== kopf.length) continue;
    gefunden = true;
    SP.forEach((c, i) => {
      const rechts = SP[i + 1]?.x0 ?? Infinity, R = c.T.sort((a, b) => a.y - b.y), hoehe = (R.at(-1).y - R[0].y) / Math.max(1, R.length - 1), breit = Math.max(...R.map(t => t.x2)) - 4;
      const je = new Map(R.map(t => [t, []]));
      for (const t of unten) if (t.x >= Math.min(breit, c.x0 + 60) && t.x < rechts - 1 && !benutzt.has(t) && !/^\d{1,2}$/.test(t.text)) { const r = R.reduce((a, b) => (Math.abs(b.y - t.y) < Math.abs(a.y - t.y) ? b : a)); if (Math.abs(r.y - t.y) < hoehe * 0.75) je.get(r).push(t); }
      for (const [r, l] of je) { tage.push({ monat: kopf[i].m, tag: r.tag, wt: r.wt }); if (l.length) zellen.push({ monat: kopf[i].m, tag: r.tag, text: l.sort((a, b) => (Math.abs(a.y - b.y) < 2 ? a.x - b.x : a.y - b.y)).map(t => t.text).join(' ') }); }
    });
  }
  if (!gefunden) throw new Error(KEINE);
  return auswerten(jahrWaehlen(T.map(t => t.text), tage), zellen);
}

/** Jahresübersicht aus den Zeilen eines Excel-Blatts (Texte; Datumswerte als Excel-Tageszahl) */
export function ausZeilen(Z) {
  const k = Z.findIndex(r => new Set((r || []).map(monatVon).filter(Boolean)).size >= 3); if (k < 0) throw new Error(KEINE);
  const kopf = Z[k].map((t, c) => ({ c, m: monatVon(t) })).filter(x => x.m), zellen = [], tage = [], jahre = [];
  for (const r of Z.slice(k + 1)) kopf.forEach((h, i) => {
    const L = (r || []).slice(h.c, kopf[i + 1]?.c ?? h.c + 8).map(x => String(x ?? '').trim()), z = L.findIndex(x => /^\d{1,2}\.?$/.test(x) || /^[34]\d{4}$/.test(x) || ZAHL_TAG.test(x)); if (z < 0) return;
    let tag = parseInt(L[z], 10), wt = null;
    if (tag > 31) { const d = plusTage('1899-12-30', tag); if (+d.slice(5, 7) !== h.m) return; jahre.push(d.slice(0, 4)); tag = +d.slice(8); }
    const rest = L.slice(z + 1).filter((x, i) => { const m = !i && NUR_TAG.exec(x); if (m) wt = KURZ[m[1].toLowerCase()]; return x && !m && !/^[\d.,]+$/.test(x); });
    const m = ZAHL_TAG.exec(L[z]); if (m) wt = KURZ[m[2].toLowerCase()];
    tage.push({ monat: h.m, tag, wt }); if (rest.length) zellen.push({ monat: h.m, tag, text: rest.join(' ') });
  });
  if (!tage.length) throw new Error(KEINE);
  return auswerten(jahrWaehlen(jahre.length ? jahre : Z.slice(0, k + 1).flat(), tage), zellen);
}

/** Gelesene Dienste gegen den Bestand: zuordnung = {Name in der Vorlage: Kennung des Technikers}. stand: neu | gleich | anders (vorhanden: berührte Dienste, getauscht) | ohne (Name nicht zugeordnet) */
export function vergleich(eintraege, zuordnung, dienste, wechsel, E, K = x => x) {
  const W = wirksam(dienste, wechsel, K), D = (dienste || []).filter(d => zeitOk(d.von) && zeitOk(d.bis));
  return eintraege.map(e => {
    const s = schicht(e.datum, E), person = zuordnung[e.name] || '', vorhanden = D.filter(d => d.von < s.bis && d.bis > s.von), v = { ...e, ...s, person, vorhanden };
    if (!person) return { ...v, stand: 'ohne' };
    if (!vorhanden.length) return { ...v, stand: 'neu' };
    if (vorhanden.length === 1 && vorhanden[0].von === s.von && vorhanden[0].bis === s.bis && K(vorhanden[0].person) === K(person)) return { ...v, stand: 'gleich' };
    return { ...v, stand: 'anders', getauscht: W.some(w => w.wechsel.length && vorhanden.some(d => d.id === w.dienst)) };
  });
}
/** Was die Übernahme ändert → {weg: [Kennungen], neu: [Dienste ohne Kennung], anzahl}. Abweichende Dienste nur mit `ersetzen` und nie, wenn sie getauscht sind.
 *  Ein ersetzter Dienst wird gelöscht; was von ihm außerhalb der übernommenen Wochen liegt (ab einem Tag), bleibt als eigener Dienst beim bisherigen Techniker. */
export function uebernahme(V, ersetzen) {
  const rein = V.filter(x => x.stand === 'neu' || (ersetzen && x.stand === 'anders' && !x.getauscht)), alt = new Map(), neu = rein.map(x => ({ von: x.von, bis: x.bis, person: x.person, vorlage: x.name }));
  for (const x of rein) for (const d of x.vorhanden) alt.set(d.id, d);
  const lang = (a, b) => Date.parse(b + 'Z') - Date.parse(a + 'Z') >= 86400000;
  for (const d of alt.values()) {
    let z = d.von;
    for (const x of rein.filter(x => x.von < d.bis && x.bis > d.von).sort((a, b) => (a.von < b.von ? -1 : 1))) { if (z < x.von && lang(z, x.von)) neu.push({ von: z, bis: x.von, person: d.person, name: d.name, notiz: d.notiz || '', quelle: d.quelle }); if (x.bis > z) z = x.bis; }
    if (z < d.bis && lang(z, d.bis)) neu.push({ von: z, bis: d.bis, person: d.person, name: d.name, notiz: d.notiz || '', quelle: d.quelle });
  }
  return { weg: [...alt.keys()], neu, anzahl: rein.length };
}
