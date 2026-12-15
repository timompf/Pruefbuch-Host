// BMA Servicebuch – Gerätetypen (Liste vom 14.12.2026, Paket D): Auswahl aus der Typliste web/geraetetypen.json und den eigenen
// Einträgen (Einstellungen › Auswahllisten › Gerätetypen, Feld listen.geraetetypen). Reines Modul ohne Imports.
// Typ: { kat, unterart, marke, bez, typ, artnr, oem, oemTyp, vds, unsicher } – leere Felder dürfen fehlen.

const k = s => String(s ?? '').trim().toLowerCase();

/** Vertriebsmarke eines Herstellers: „Securiton“ und „Schrack“ ergeben „Hekatron“; bekannte Marken in der Schreibweise der Liste,
 *  unbekannte bleiben, wie sie sind (ohne Leerzeichen am Rand). */
export function markeVon(hersteller, katalog) {
  const h = String(hersteller ?? '').trim(); if (!h) return '';
  for (const [m, aliase] of Object.entries(katalog?.marken || {})) if (k(m) === k(h) || (aliase || []).some(a => k(a) === k(h))) return m;
  for (const m of katalog?.unabhaengig || []) if (k(m) === k(h)) return m;
  return h;
}

const passt = (t, kat, unterart) => (!kat || t.kat === kat) && (!unterart || t.unterart === unterart);

/** Typen zur Auswahl: erst die der Marke, bei Feuerwehrperipherie (fwp) danach die der unabhängigen Hersteller (fremd: true),
 *  zuletzt passende eigene Einträge (eigen: true; ein eigener Typ, der schon eingebaut ist, erscheint nicht doppelt).
 *  Ohne Hersteller: alle Typen der Kategorie. Die eingebaute Liste wird nicht verändert. */
export function typenFuer(katalog, { kat = '', unterart = '', hersteller = '' } = {}, eigene = []) {
  const T = (katalog?.typen || []).filter(t => passt(t, kat, unterart)), U = new Set((katalog?.unabhaengig || []).map(k));
  const m = markeVon(hersteller, katalog), alle = !m;
  const eigenM = t => markeVon(t.marke, katalog);
  const r = alle ? T.map(t => ({ ...t })) : T.filter(t => t.marke === m).map(t => ({ ...t }));
  if (!alle && kat === 'fwp') for (const t of T) if (U.has(k(t.marke)) && t.marke !== m) r.push({ ...t, fremd: true });
  const da = new Set(r.map(t => k(t.marke) + '|' + k(t.typ)));
  for (const e of Array.isArray(eigene) ? eigene : []) {
    if (!e || !e.typ || !passt(e, kat, unterart)) continue;
    const em = eigenM(e), fremd = !alle && em !== m && kat === 'fwp' && U.has(k(em));
    if (!alle && em !== m && !fremd) continue;
    const s = k(em) + '|' + k(e.typ); if (da.has(s)) continue; da.add(s);
    r.push({ ...e, marke: em, eigen: true, ...(fremd ? { fremd: true } : {}) });
  }
  return r;
}

/** Typ über Typbezeichnung oder Artikelnummer suchen (Groß-/Kleinschreibung und Leerzeichen am Rand egal); eingebaute zuerst. */
export function typFinden(katalog, typ, eigene = []) {
  const s = k(typ); if (!s) return null;
  const t = [...(katalog?.typen || []), ...(Array.isArray(eigene) ? eigene : [])].find(x => x && (k(x.typ) === s || (x.artnr && k(x.artnr) === s)));
  return t ? { ...t } : null;
}

// ---------- Geräteverzeichnis (Task D2)
const ROLLEN = { modul: ['Modul', 3], steuerung: ['Steuermodul', 3], eingang: ['Eingangsmodul', 3], signalgeber: ['Signalgeber', 4] };
const KATRANG = { zentrale: 0, fwp: 1, sonder: 2, modul: 3, signalgeber: 4, netzteil: 5 };

/** Geräteverzeichnis als eine Tabelle: [[anz, bez, hersteller, gerätetyp, vds]]. Gleiche Hersteller + Gerätetyp + Bezeichnung werden gezählt.
 *  Melder (ohne entfallene) aus dem Entwurf: Gerätetyp vom Teilnehmer mit gleicher MG/Nr., sonst „<Meldertyp-Name> (Typ unbekannt)“;
 *  Module und Signalgeber aus den Teilnehmern; Geräte mit anz; Netzteile mit typ. VdS-Nr. aus der Typliste, wenn leer.
 *  Reihenfolge: Zentrale, Feuerwehrperipherie, Melder, Module, Signalgeber, Netzteile, Sonstige. melderName: Meldertyp-Schlüssel → Name. */
export function geraeteverzeichnis({ entwurf = null, geraete = [], netz = [], teilnehmer = [], katalog = null, eigene = [], melderName = x => x } = {}) {
  const Z = new Map(), TN = Array.isArray(teilnehmer) ? teilnehmer : [];
  const add = (rang, anz, bez, hersteller, typ, vds) => {
    const f = typFinden(katalog, typ, eigene), h = String(hersteller || '').trim() || (f ? markeVon(f.marke, katalog) : ''), v = String(vds || '').trim() || f?.vds || '';
    const b = String(bez || '').trim(), ty = String(typ || '').trim(), key = [k(h), k(ty), k(b)].join('|');
    const z = Z.get(key); if (z) z.anz += anz; else Z.set(key, { rang, anz, z: [b, h, ty, v] });
  };
  for (const g of geraete || []) {
    if (!g) continue; const f = typFinden(katalog, g.typ, eigene), n = parseInt(g.anz, 10);
    add(KATRANG[f?.kat] ?? 6, n > 0 ? n : 1, g.bez || f?.bez || g.typ || '', g.hersteller, g.typ, g.vds);
  }
  const melder = [];
  for (const g of Object.values(entwurf?.gruppen || {})) for (const m of Object.values(g.melder || {})) if (m && m.status !== 'entfaellt') melder.push({ mg: g.mg, nr: m.nr, art: m.art || g.art });
  const tm = new Map(TN.filter(t => t && t.rolle === 'melder').map(t => [t.mg + '/' + t.nr, t]));
  for (const m of melder) {
    const name = melderName(m.art) || m.art || 'Melder', t = tm.get(m.mg + '/' + m.nr);
    if (t?.typ) add(2, 1, name, '', t.typ, ''); else add(2, 1, name, '', `${name} (Typ unbekannt)`, '');
  }
  for (const t of TN) { const r = t && ROLLEN[t.rolle]; if (r) add(r[1], 1, r[0], '', t.typ || '', ''); }
  for (const n of netz || []) if (n) add(5, 1, 'Netzteil', n.hersteller, n.typ, '');
  return [...Z.values()].map((x, i) => ({ ...x, i })).sort((a, b) => a.rang - b.rang || a.i - b.i).map(x => [String(x.anz), x.z[0], x.z[1], x.z[2], x.z[3]]);
}

/** Geräteaufstellung (nur die Geräteliste der Anlage) als Zeilen für Word: [[Anzahl, Bezeichnung, Hersteller, Typ, VdS-Nummer]].
 *  Gegenstück zu wordLesen (Art „geraete“); das volle Verzeichnis mit Meldern usw. gehört nur in das Dokument „Geräteverzeichnis“. */
export const geraetelisteZeilen = liste => (liste || []).filter(Boolean).map(g => [String(g.anz ?? ''), g.bez || '', g.hersteller || '', g.typ || '', g.vds || '']);

// ---------- Weitergabe (Task D4)
const schl = s => String(s ?? '').trim().toLowerCase();
/** Steuergruppe zu einem Gerät mit Haken „als Steuergruppe anlegen“: { gruppe: Bezeichnung, art: 'Sonstiges', anz? } (anz nur, wenn angegeben);
 *  null ohne Haken, ohne Bezeichnung oder wenn es die Steuergruppe in vorhandene (Bestand und Entwurf) schon gibt – Groß-/Kleinschreibung
 *  und Leerzeichen am Rand egal. Die Kennung vergibt der Aufrufer. */
export function steuerAusGeraet(g, vorhandene = []) {
  const n = String(g?.bez ?? '').trim();
  if (!g || !g.alsSteuer || !n || (vorhandene || []).some(x => x && schl(x.gruppe) === schl(n))) return null;
  const anz = String(g.anz ?? '').trim();
  return { gruppe: n, art: 'Sonstiges', ...(anz ? { anz: g.anz } : {}) };
}
/** Gerät der Feuerwehrperipherie mit Unterart ÜE (setzt bei der BMA a.ue = true) */
export const istUeGeraet = g => !!g && g.kat === 'fwp' && ['ÜE', 'UE'].includes(String(g.unterart ?? '').trim());
