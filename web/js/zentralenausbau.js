// BMA Servicebuch – Zentralenausbau aus Importen (Import & Zentrale, Entwurf 20.12.2026). Rein, ohne Imports.
// Die Katalogsuche (geraete.js › artikelZuordnen) kommt als Funktion zuordnen(e) → { treffer, grund } herein.

const k = v => String(v ?? '').toLowerCase().replace(/[\s\-_.]+/g, '');
const liste = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');

/** Katalogstatus eines erkannten Teils { marke, typ, artnr } → { status: 'ok'|'unsicher'|'fehlt', typ: Katalogtyp|null }.
 *  Widersprechen sich Art.-Nr. und Typ (z. B. Hekatron-XML: B9-NET-FX4 mit der Art.-Nr. der B8-NET2-FX4), gilt der Typ – Status unsicher. */
export function katalogStatus(e, zuordnen) {
  if (!e || (!e.typ && !e.artnr)) return { status: 'fehlt', typ: null };
  const r = zuordnen(e) || {};
  if (!r.treffer) return { status: 'fehlt', typ: null };
  if (r.grund === 'artnr' && e.typ && k(r.treffer.typ) !== k(e.typ)) {
    const nachTyp = zuordnen({ marke: e.marke, typ: e.typ })?.treffer;
    if (nachTyp && k(nachTyp.typ) !== k(r.treffer.typ)) return { status: 'unsicher', typ: nachTyp };
  }
  return { status: r.treffer.unsicher ? 'unsicher' : 'ok', typ: r.treffer };
}

/** Zentrale aus der Hauptrechner-Baugruppe (Hekatron: Generation B8/B9/B10) → { marke, typ, bez, akku? } | null */
export function zentraleAusBaugruppen(baugruppen, katalog, zuordnen) {
  for (const b of liste(baugruppen)) {
    const t = (b.typ && zuordnen({ marke: b.marke, typ: b.typ })?.treffer) || zuordnen({ marke: b.marke, typ: b.typ, artnr: b.artnr })?.treffer;   // Typ vor Art.-Nr. (wie katalogStatus)
    if (!t || t.rolle !== 'cpu' || !t.gen) continue;
    const z = (katalog?.typen || []).find(x => x.kat === 'zentrale' && x.unterart === 'Zentrale' && x.marke === t.marke && x.gen === t.gen);   // je Generation eine Zentrale (Hekatron seit 20.12.2026)
    if (z) return { marke: z.marke, typ: z.typ, bez: z.bez, ...(z.akku ? { akku: { ...z.akku } } : {}) };
  }
  return null;
}

/** Zentrale des Katalogs zu einer Angabe { marke, typ, artnr } aus Export oder Anlage (Hekatron seit 20.12.2026: Integral MX/CX/BX, Integral EvoxX MX/CX/BX):
 *  Zentrale direkt; Teilzentrale bzw. Baugruppe mit Generation (B8-SCU, B9-X2 …) → Zentrale gleicher Generation; Text wie „Integral EvoxX MF - B8-SCU-C“
 *  über die Bestandteile (Synonym des Namens, sonst Generation aus „B8-“/„B9-“/„B10-“) → Katalogtyp | null */
export function zentraleTyp(e, katalog, zuordnen) {
  if (!e || !String(e.typ || e.artnr || '').trim()) return null;
  const Z = (katalog?.typen || []).filter(x => x.kat === 'zentrale' && x.unterart === 'Zentrale');
  const ausGen = (marke, gen) => gen ? Z.find(x => x.gen === gen && (!marke || x.marke === marke)) || null : null;
  const ein = t => !t ? null : t.kat === 'zentrale' && t.unterart === 'Zentrale' ? t : ausGen(t.marke, t.gen);
  const r = ein(zuordnen(e)?.treffer); if (r) return { ...r };
  for (const teil of String(e.typ || '').split(/\s+[-–]\s+|\s*\/\s*/).map(x => x.trim()).filter(Boolean)) { const t = ein(zuordnen({ marke: e.marke, typ: teil })?.treffer); if (t) return { ...t }; }
  const g = String(e.typ || '').match(/\b(B(?:8|9|10))-/i)?.[1]?.toUpperCase(), t = ausGen(e.marke ? (Z.find(x => k(x.marke) === k(e.marke))?.marke || '') : '', g);
  return t ? { ...t } : null;
}

/** Vorschlag der Hauptzentrale: die Zentrale mit FBF oder ÜE (am Eintrag oder als Gerät mit znr), sonst die kleinste Nummer → nr | null */
export function hauptzentraleVorschlag(zentralen, geraete = []) {
  const Z = liste(zentralen).filter(z => String(z.nr ?? '') !== '');
  if (!Z.length) return null;
  const fw = new Set(liste(geraete).filter(g => /^(FBF|ÜE)$/.test(g.unterart || '') && g.znr != null).map(g => String(g.znr)));
  const mit = Z.find(z => z.fbf || z.ue || fw.has(String(z.nr)));
  if (mit) return String(mit.nr);
  return String([...Z].sort((a, b) => String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }))[0].nr);
}

/** Teilnehmer, die laut Katalog eine Fremdversorgung brauchen → [{ znr, ring, adresse, typ, grund }] */
/** netz: vorhandene Netzteile – eines mit Verweis auf das Modul (modul „tn_<Zentrale>_<Ring>#<Adresse>“) deckt den Bedarf */
const tnFeld = (z, r) => `tn_${String(z).replace(/[^A-Za-z0-9]/g, '')}_${String(r).replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 40);   // = blockschaltbild.js › tnFeld
export function netzteilBedarf(teilnehmer, marke, zuordnen, netz = []) {
  const da = new Set(liste(netz).map(n => String(n.modul || '')).filter(Boolean));
  return liste(teilnehmer).filter(x => x.typ && !da.has(`${tnFeld(x.zentrale ?? '1', x.ring ?? '')}#${x.adresse ?? ''}`) && zuordnen({ marke: x.marke || marke, typ: x.typ })?.treffer?.fremdversorgung)
    .map(x => ({ znr: String(x.zentrale ?? '1'), ring: String(x.ring ?? ''), adresse: String(x.adresse ?? ''), typ: x.typ, grund: 'Fremdversorgung' }));
}

/** Akkugröße der Zentrale aus dem Katalog → { anz, ah } | null */
export function akkuVorbelegung(zentraleTyp, katalog) {
  const z = (katalog?.typen || []).find(x => x.kat === 'zentrale' && k(x.typ) === k(zentraleTyp));
  return z?.akku ? { anz: z.akku.anz, ah: z.akku.ah } : null;
}
