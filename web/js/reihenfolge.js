// BMA Servicebuch – Reihenfolge-Abgleich der Melderprüfung gegen den Ereignisspeicher (seit 1.7.0, Spec 1.4). Rein, ohne Imports.
// Die abgehakte Reihenfolge (pos) wird 1-zu-1 mit den ersten Auslösungen je Melder im Ereignisspeicher verglichen.
// Fälle: gleich · vertauscht (lokal, danach wieder richtig) · verrutscht um n · bricht ab (Rest unsicher) · fehlt im Speicher · nur im Speicher.
// Abweichungen erzeugen keinen Mangel; sie werden markiert und müssen erneut geprüft werden.

/** je Melder die früheste Auslösung, nach Zeit sortiert: [{key, ts}] */
export function ersteAusloesungen(ev) {
  const m = new Map();
  for (const e of ev || []) {
    if (!(e?.mg >= 1) || !(e?.nr >= 1) || !e.ts) continue;
    const k = `${+e.mg}/${+e.nr}`, alt = m.get(k);
    if (!alt || String(e.ts) < alt) m.set(k, String(e.ts));
  }
  return [...m].map(([key, ts]) => ({ key, ts })).sort((a, b) => a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0);
}

/** längste gemeinsame Teilfolge → Paare [i, j] */
function lcs(a, b) {
  const n = a.length, m = b.length, w = m + 1, L = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * w + j] = a[i] === b[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
  const P = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { P.push([i, j]); i++; j++; } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) i++; else j++; }
  return P;
}

/** Abgleich: abgehakt und speicher sind Melderschlüssel in Reihenfolge.
 *  → { zeilen: [{pos, abgehakt?, speicher?, s}], muster: 'gleich'|'lokal'|'verschoben'|'bruch', versatz } */
export function reihenfolgeAbgleichen(abgehakt, speicher) {
  const A = [...(abgehakt || [])], S = [...(speicher || [])], inS = new Map(S.map((k, j) => [k, j])), inA = new Set(A);
  const P = lcs(A, S), paar = new Map(P);
  const off = new Map(); for (const [i, j] of P) off.set(j - i, (off.get(j - i) || 0) + 1);
  let versatz = 0, best = -1; for (const [d, z] of off) if (z > best || (z === best && Math.abs(d) < Math.abs(versatz))) { best = z; versatz = d; }
  const zeilen = A.map((k, i) => ({ pos: i + 1, abgehakt: k, speicher: S[i + versatz] }));
  // letzter Melder, der überhaupt im Speicher steht: danach „bricht ab“, wenn mindestens zwei Melder folgen, die nicht ausgelöst wurden
  let letzte = -1; for (let i = A.length - 1; i >= 0; i--) if (inS.has(A[i])) { letzte = i; break; }
  const bruchAb = A.length - 1 - letzte >= 2 && letzte >= 0 ? letzte + 1 : -1;
  for (let i = 0; i < A.length; i++) {
    const z = zeilen[i], k = A[i];
    if (bruchAb >= 0 && i >= bruchAb) { z.s = 'bruch'; continue; }
    if (!inS.has(k)) { z.s = 'fehlt'; continue; }
    if (paar.has(i)) { z.s = paar.get(i) - i === versatz ? (versatz === 0 ? 'gleich' : 'verrutscht') : 'verrutscht'; z.speicher = S[paar.get(i)]; continue; }
    const j = inS.get(k), n = A[i + 1], v = A[i - 1];
    const tausch = (n !== undefined && S[j - 1] === n && inS.get(n) === j - 1) || (v !== undefined && S[j + 1] === v && inS.get(v) === j + 1);
    z.s = tausch ? 'vertauscht' : 'verrutscht'; z.speicher = k;
  }
  // Partner eines Tauschs, die die Teilfolge noch als passend führt, ebenfalls als vertauscht kennzeichnen
  for (let i = 0; i < A.length; i++) if (zeilen[i].s === 'vertauscht') for (const d of [-1, 1]) { const y = zeilen[i + d]; if (y && (y.s === 'gleich' || y.s === 'verrutscht') && inS.get(A[i + d]) === inS.get(A[i]) - d) y.s = 'vertauscht'; }
  for (const k of S) if (!inA.has(k)) zeilen.push({ pos: inS.get(k) + 1, speicher: k, s: 'extra' });
  const hat = s => zeilen.some(z => z.s === s);
  const muster = bruchAb >= 0 ? 'bruch' : versatz !== 0 ? 'verschoben' : hat('vertauscht') ? 'lokal' : 'gleich';
  return { zeilen, muster, versatz };
}

/** Manuelles Angleichen um versatz: die Zuordnung rückt um n Stellen; Melder ohne Gegenstück entfallen und sind neu zu prüfen */
export function verschiebungAnwenden(abgehakt, versatz) {
  const A = [...(abgehakt || [])], v = Math.trunc(+versatz || 0);
  if (!v) return { liste: A, entfallen: [] };
  return v > 0 ? { liste: A.slice(0, Math.max(0, A.length - v)), entfallen: A.slice(Math.max(0, A.length - v)) } : { liste: A.slice(-v), entfallen: A.slice(0, -v) };
}

/** Melder mit Abweichung (alles außer gleich/extra) – werden erneut geprüft */
export const abweichend = r => r.zeilen.filter(z => z.abgehakt && z.s !== 'gleich').map(z => z.abgehakt);
export const S_TEXT = { gleich: 'gleich', vertauscht: 'vertauscht', verrutscht: 'verrutscht', bruch: 'bricht ab (unsicher)', fehlt: 'fehlt im Speicher', extra: 'nur im Speicher' };
export const MUSTER_TEXT = { gleich: 'Reihenfolge stimmt', lokal: 'lokal vertauscht, danach wieder richtig', verschoben: 'verrutscht', bruch: 'bricht ab – Rest unsicher' };

// ---------------------------------------------------------------- Lastenheft 16.12.2026 (2.1, C1): Reihenfolge je Melder, auch ohne Ereignisspeicher
/** klickfolge = [{mg, nr}] in der Reihenfolge der Prüfung; ereignisse = [{mg, nr, ts}] (je Melder zählt die erste Auslösung);
 *  bestaetigt = { 'mg/nr': { ts, von, quelle } } aus den Feldern rb_<mg>_<nr>.
 *  → [{ mg, nr, klick, ereignis|null, stand: 'bestaetigt'|'abweichend'|'offen', quelle: 'hand'|'ereignis'|'' }]. Nie ein Mangel. */
export function reihenfolgeAbgleich(klickfolge, ereignisse, bestaetigt = {}) {
  const rang = new Map(ersteAusloesungen(ereignisse).map((e, i) => [e.key, i + 1]));
  return (klickfolge || []).filter(x => x && x.mg >= 1 && x.nr >= 1).map((x, i) => {
    const key = `${+x.mg}/${+x.nr}`, klick = i + 1, ereignis = rang.get(key) ?? null, hand = bestaetigt?.[key];
    const stand = hand ? 'bestaetigt' : ereignis === null ? 'offen' : ereignis === klick ? 'bestaetigt' : 'abweichend';
    return { mg: +x.mg, nr: +x.nr, klick, ereignis, stand, quelle: hand ? (hand.quelle || 'hand') : stand === 'offen' ? '' : 'ereignis' };
  });
}
/** Zusammenfassung für die Prüfung */
export const reihenfolgeZahlen = Z => (Z || []).reduce((z, x) => (z[x.stand]++, z), { bestaetigt: 0, abweichend: 0, offen: 0 });
/** Klickfolge aus den Melderergebnissen { 'mg/nr': { e, pos, ts } } (nur gesetzte), nach pos und Zeit */
export const klickfolge = E => Object.entries(E || {}).filter(([, e]) => e && e.e).sort(([, a], [, b]) => (+a.pos || 0) - (+b.pos || 0) || String(a.ts || '').localeCompare(String(b.ts || '')))
  .map(([k]) => { const [mg, nr] = k.split('/').map(Number); return { mg, nr }; });
/** Liste „Reihenfolge der Auslösung“ (Teil F, 19.12.2026): je angehaktem Melder eine Zeile, in der Reihenfolge des Anhakens.
 *  R = Ergebnis von reihenfolgeAbgleich, E = Melderergebnisse { 'mg/nr': { e, ts } } ('JJJJ-MM-TT hh:mm:ss')
 *  → [{ nr, mg, melder, key, datum, zeit, e, stand, quelle, ereignis, abgleich }] */
export function reihenfolgeListe(R, E = {}) {
  return (R || []).map(r => {
    const key = `${r.mg}/${r.nr}`, x = (E || {})[key] || {}, ts = String(x.ts || '');
    const abgleich = r.stand === 'abweichend' ? `weicht ab – im Ereignisspeicher an Stelle ${r.ereignis}` : r.stand === 'offen' ? 'noch nicht abgeglichen' : r.quelle === 'ereignis' ? 'stimmt mit dem Ereignisspeicher' : 'von Hand bestätigt';
    return { nr: r.klick, mg: r.mg, melder: r.nr, key, datum: ts.slice(0, 10), zeit: ts.slice(11, 16), e: x.e || '', stand: r.stand, quelle: r.quelle, ereignis: r.ereignis, abgleich };
  });
}
/** Bestätigungen aus den Feldern rb_<mg>_<nr> einer Prüfung → { 'mg/nr': {…} } */
export const bestaetigungen = p => Object.fromEntries(Object.entries(p || {}).filter(([k, v]) => /^rb_\d+_\d+$/.test(k) && v && !v.weg).map(([k, v]) => [k.slice(3).replace('_', '/'), v]));
