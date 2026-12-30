// BMA Servicebuch – Arbeiten eines Termins (30.12.2026, Entwurf 2026-12-30-termine-verknuepfen-design.md) – reine Regeln, ohne Imports. Gleichlautend: lib/termine.py.
// Ein Termin hat Anlagen (`anlagen`) und je Arbeit ein Feld vk_<id> = { id, pos, art, anlagen, auftrag, vorgang, jahr, quartal, erledigt }; leere `anlagen` = alle des Termins.
// `anlage, art, auftrag, vorgang, jahr, quartal, erledigt` am Termin sind das Abbild der ersten Arbeit für ältere App-Stände. Gelesen wird nur über diese Funktionen.
const VK = /^vk_[A-Za-z0-9_]{1,36}$/, PRUEFUNG = /^(wartung|inspektion)(?![a-zäöüß])/i;
const texte = L => [...new Set((Array.isArray(L) ? L : [L]).filter(x => typeof x === 'string' && x))];
const eintraege = t => Object.entries(t || {}).filter(([k, v]) => VK.test(k) && v && typeof v === 'object').map(([, v]) => v);
/** Anlagen des Termins, ohne Doppelte */
export const anlagenVon = t => texte(Array.isArray(t?.anlagen) && t.anlagen.length ? t.anlagen : t?.anlage);
/** Alle Arbeiten in ihrer Reihenfolge; `anlagen` aufgelöst, `alle` = gilt für alle Anlagen des Termins, `fremd` = an einer nicht freigegebenen Anlage (ohne Einzelheiten).
 *  Bestand ohne vk_: je Art eine Arbeit */
export function arbeitenVon(t) {
  if (!t) return [];
  const AN = anlagenVon(t), L = eintraege(t);
  if (!L.length) return texte([t.art, ...(Array.isArray(t.weitereArten) ? t.weitereArten : [])]).concat(t.art || !(t.auftrag || t.anlage) ? [] : [''])
    .map((art, i) => ({ id: 'a' + i, pos: i, art, anlagen: AN, alle: true, auftrag: t.auftrag || '', vorgang: t.vorgang || '', jahr: t.jahr || '', quartal: t.quartal || '', erledigt: !!t.erledigt }));
  return L.map(a => (a.fremd ? { id: a.id, pos: a.pos || 0, art: '', anlagen: [], auftrag: '', vorgang: '', jahr: '', quartal: '', erledigt: !!a.erledigt, fremd: true }
    : { id: a.id, pos: a.pos || 0, art: a.art || '', anlagen: a.anlagen?.length ? texte(a.anlagen) : AN, alle: !a.anlagen?.length, auftrag: a.auftrag || '', vorgang: a.vorgang || '', jahr: a.jahr || '', quartal: a.quartal || '', erledigt: !!a.erledigt }))
    .sort((x, y) => x.pos - y.pos || (x.id < y.id ? -1 : 1));
}
export const auftraegeVon = t => texte(arbeitenVon(t).map(a => a.auftrag));
const passt = (a, w) => !a.fremd && (!w.auftrag || a.auftrag === w.auftrag) && (!w.vorgang || a.vorgang === w.vorgang) && (!w.anlage || a.anlagen.includes(w.anlage)) && (!w.pruefung || PRUEFUNG.test(a.art)) && (!w.ids || w.ids.includes(a.id));
/** Arbeiten zu { auftrag, vorgang, anlage }; pruefung: nur Wartung und Inspektion; ids: nur diese Kennungen */
export const arbeitenFuer = (t, w) => arbeitenVon(t).filter(a => passt(a, w));
const feld = a => (a.fremd ? null : { id: a.id, pos: a.pos, art: a.art, anlagen: a.alle ? [] : a.anlagen, auftrag: a.auftrag || '', vorgang: a.vorgang || '', jahr: a.jahr || '', quartal: a.quartal || '', erledigt: !!a.erledigt });
const abbild = (arbeiten, AN) => {
  const L = arbeiten.filter(a => !a.fremd), a = L[0]; if (!a) return {};
  return { anlage: (a.alle ? AN[0] : a.anlagen[0]) || AN[0] || '', art: a.art, auftrag: a.auftrag || '', vorgang: a.vorgang || '', jahr: a.jahr || '', quartal: a.quartal || '', erledigt: arbeiten.every(x => x.erledigt) };
};
/** Speicherfelder für diese Anlagen und Arbeiten: ein Feld je Arbeit, null für entfernte, dazu das Abbild. Fremde Arbeiten bleiben unberührt */
export function felderAus(t, { anlagen = anlagenVon(t), arbeiten }) {
  const L = arbeiten.filter(a => !a.fremd).map((a, i) => ({ ...a, pos: i })), f = {}, fremd = arbeitenVon(t).filter(a => a.fremd);
  for (const [k, v] of Object.entries(t || {})) if (VK.test(k) && v && !v.fremd) f[k] = null;
  for (const a of L) f['vk_' + a.id] = feld(a);
  return { anlagen, ...f, ...(t?.weitereArten ? { weitereArten: null } : {}), ...abbild([...L, ...fremd], anlagen) };
}
/** Der Termin aus Sicht eines Auftrags, Schritts oder einer Anlage: nur diese Arbeiten, das Abbild passend dazu; null = betrifft ihn nicht.
 *  Im Auftrag steht die Notiz des Termins nicht: Sie kann anderes betreffen */
export function teil(t, w) {
  const L = arbeitenFuer(t, w); if (!L.length) return null;
  const x = Object.fromEntries(Object.entries(t).filter(([k]) => !VK.test(k) && k !== 'weitereArten')), AN = texte(L.flatMap(a => a.anlagen));
  const A = w.anlage ? L.map(a => ({ ...a, anlagen: [w.anlage], alle: false })) : L;
  return { ...x, ...Object.fromEntries(A.map(a => ['vk_' + a.id, feld(a)])), anlagen: w.anlage ? [w.anlage] : AN, ...abbild(A, w.anlage ? [w.anlage] : AN), ...(w.auftrag || w.vorgang ? { notiz: '' } : {}) };
}
/** Passende Arbeiten als erledigt (oder wieder offen) kennzeichnen → Speicherfelder, {} = nichts zu tun. Bestand mit einer Arbeit wird dabei nicht umgeschrieben */
export function erledigen(t, w = {}, wert = true) {
  const L = arbeitenVon(t), M = L.filter(a => passt(a, w) && a.erledigt !== wert); if (!M.length) return {};
  if (!eintraege(t).length && M.length === L.length) return { erledigt: wert };
  const f = {}, neu = L.map(a => (M.includes(a) ? { ...a, erledigt: wert } : a));
  for (const a of eintraege(t).length ? neu.filter(a => M.some(m => m.id === a.id)) : neu) f['vk_' + a.id] = feld(a);
  const alle = neu.every(a => a.erledigt); if (alle !== !!t.erledigt) f.erledigt = alle;
  return f;
}
/** Passende Arbeiten herausnehmen → Speicherfelder; null = es bliebe keine Arbeit übrig */
export function loesen(t, w) {
  const L = arbeitenVon(t), R = L.filter(a => !passt(a, w)); if (!R.length) return null;
  const AN = anlagenVon(t), noch = new Set(R.flatMap(a => a.anlagen)), neu = R.some(a => a.fremd) && !noch.size ? AN : AN.filter(x => noch.has(x));
  return felderAus(t, { anlagen: neu, arbeiten: R });
}
/** Arbeiten eines Auftrags an einen anderen hängen; nach = '' löst nur den Auftrag, die Arbeit bleibt im Termin */
export function umhaengen(t, von, nach = '') {
  const L = arbeitenVon(t); if (!L.some(a => a.auftrag === von)) return {};
  if (!eintraege(t).length) return { auftrag: nach, ...(nach ? {} : { vorgang: '' }) };
  return felderAus(t, { arbeiten: L.map(a => (a.auftrag === von ? { ...a, auftrag: nach, vorgang: nach ? a.vorgang : '' } : a)) });
}
/** Felder der passenden Arbeiten ändern, z. B. { vorgang: '' }; Bestand mit einer Arbeit behält seine Form */
export function aendern(t, w, felder) {
  const L = arbeitenVon(t); if (!L.some(a => passt(a, w))) return {};
  if (!eintraege(t).length) return felder;
  return felderAus(t, { arbeiten: L.map(a => (passt(a, w) ? { ...a, ...felder } : a)) });
}
/** Anlage fällt weg → Speicherfelder; null = der Termin hätte keine Anlage mehr */
export function ohneAnlage(t, aid) {
  const AN = anlagenVon(t), R = AN.filter(x => x !== aid), L = arbeitenVon(t).filter(a => a.fremd || a.alle || a.anlagen.some(x => x !== aid)); if (!R.length || !L.length) return null;
  return felderAus(t, { anlagen: R, arbeiten: L.map(a => (a.fremd || a.alle ? { ...a, anlagen: a.fremd ? [] : R } : { ...a, anlagen: a.anlagen.filter(x => x !== aid) })) });
}
const gleich = a => [a.art, a.auftrag, a.vorgang, a.jahr, a.quartal].join('\u0001');
/** Gleiche Arbeiten zusammengefasst (Wartung je Anlage): [{ …, ids, anlagen, alle, erledigt }]; erledigt nur, wenn alle es sind */
export function gruppen(t) {
  const G = [], AN = anlagenVon(t);
  for (const a of arbeitenVon(t)) {
    const g = !a.fremd && G.find(x => !x.fremd && x.schluessel === gleich(a));
    if (!g) G.push({ ...a, schluessel: gleich(a), teile: [a] });
    else { g.teile.push(a); g.anlagen = texte([...g.anlagen, ...a.anlagen]); g.erledigt = g.erledigt && a.erledigt; }
  }
  return G.map(({ schluessel, ...g }) => ({ ...g, alle: g.fremd ? false : AN.every(x => g.anlagen.includes(x)) }));
}
/** Umkehrung zum Speichern: Wartung und Inspektion je Anlage eine Arbeit (jede wird für sich abgeschlossen), alles andere eine Arbeit. Vorhandene Kennungen bleiben */
export function aufteilen(G, AN, neueId) {
  const L = [];
  for (const g of G) {
    if (g.fremd) continue;
    const T = g.teile || [], x = { art: g.art, auftrag: g.auftrag || '', vorgang: g.vorgang || '', jahr: g.jahr || '', quartal: g.quartal || '' }, je = g.alle ? AN : g.anlagen, um = 'haken' in g;
    if (PRUEFUNG.test(g.art) && je.length > 1) {
      const frei = [...T], hat = new Map(); for (const a of je) { const i = frei.findIndex(y => y.anlagen.length === 1 && y.anlagen[0] === a); if (i >= 0) hat.set(a, frei.splice(i, 1)[0]); }
      for (const a of je) { const y = hat.get(a) || frei.shift(); L.push({ ...x, id: y?.id || neueId(), anlagen: [a], alle: false, erledigt: um ? g.haken : !!y?.erledigt }); }
    } else L.push({ ...x, id: T[0]?.id || neueId(), anlagen: g.alle ? AN : je, alle: !!g.alle, erledigt: um ? g.haken : T.length > 0 && T.every(y => y.erledigt) });
  }
  return L;
}
