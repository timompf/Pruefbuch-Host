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
