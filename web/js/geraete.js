// BMA Servicebuch – Gerätetypen (Liste vom 14.12.2026, Paket D): Auswahl aus der Typliste web/geraetetypen.json und den eigenen
// Einträgen (Einstellungen › Kataloge › Hersteller & Typen › Gerätetypen, Feld listen.geraetetypen). Reines Modul ohne Imports.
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
 *  Liste vom 15.12.2026 (P1.5, D3): ohne Hersteller und ohne Suchtext keine Typen (vorher alle 491). Mit Suchtext (Teil von Typ, Bezeichnung,
 *  Artikelnummer oder Marke, Groß-/Kleinschreibung egal) nur passende Typen – ohne bekannte Marke aus allen Marken der Kategorie.
 *  Die eingebaute Liste wird nicht verändert. */
export function typenFuer(katalog, { kat = '', unterart = '', hersteller = '', suche = '' } = {}, eigene = []) {
  const q = k(suche), m = markeVon(hersteller, katalog);
  if (!m && !q) return [];
  const trifft = t => !q || [t.typ, t.bez, t.artnr, t.marke].some(x => k(x).includes(q));
  const T = (katalog?.typen || []).filter(t => passt(t, kat, unterart) && trifft(t)), U = new Set((katalog?.unabhaengig || []).map(k));
  const bekannt = !!m && (Object.keys(katalog?.marken || {}).includes(m) || U.has(k(m)));
  const alle = !m || (q && !bekannt);   // Suchtext ohne (bekannte) Marke: alle Marken
  const eigenM = t => markeVon(t.marke, katalog);
  const r = alle ? T.map(t => ({ ...t })) : T.filter(t => t.marke === m).map(t => ({ ...t }));
  if (!alle && kat === 'fwp') for (const t of T) if (U.has(k(t.marke)) && t.marke !== m) r.push({ ...t, fremd: true });
  const da = new Set(r.map(t => k(t.marke) + '|' + k(t.typ)));
  for (const e of Array.isArray(eigene) ? eigene : []) {
    if (!e || !e.typ || !passt(e, kat, unterart) || !trifft({ ...e, marke: eigenM(e) })) continue;
    const em = eigenM(e), fremd = !alle && em !== m && kat === 'fwp' && U.has(k(em));
    if (!alle && em !== m && !fremd) continue;
    const s = k(em) + '|' + k(e.typ); if (da.has(s)) continue; da.add(s);
    r.push({ ...e, marke: em, eigen: true, ...(fremd ? { fremd: true } : {}) });
  }
  return r;
}

/** Typ über Typbezeichnung oder Artikelnummer suchen (Groß-/Kleinschreibung und Leerzeichen am Rand egal); eingebaute zuerst.
 *  Mit marke (Hersteller des Geräts, über markeVon): gibt es den Typ unter mehreren Marken (z. B. „FSE PZ“), gewinnt der Treffer dieser Marke. */
export function typFinden(katalog, typ, eigene = [], marke = '') {
  const s = k(typ); if (!s) return null;
  const T = [...(katalog?.typen || []), ...(Array.isArray(eigene) ? eigene : [])].filter(x => x && (k(x.typ) === s || (x.artnr && k(x.artnr) === s)));
  const m = k(markeVon(marke, katalog)), t = (m && T.find(x => k(markeVon(x.marke, katalog)) === m)) || T[0];
  return t ? { ...t } : null;
}

// ---------- Geräteverzeichnis (Task D2)
/** Lastenheft 16.12.2026 (1.10): Abschnitte des Geräteverzeichnisses in dieser Reihenfolge, getrennt durch je eine leere Zeile (ohne Überschriften) */
export const ABSCHNITTE = ['zentrale', 'fwp', 'netzteil', 'melder', 'sonder', 'modul', 'signalgeber'];
const KATRANG = Object.fromEntries(ABSCHNITTE.map((k, i) => [k, i]));   // sonst (z. B. „sonstige“) am Ende als eigener Abschnitt
const RANG_SONST = ABSCHNITTE.length;
const ROLLEN = { modul: ['Modul', KATRANG.modul], steuerung: ['Steuermodul', KATRANG.modul], eingang: ['Eingangsmodul', KATRANG.modul], signalgeber: ['Signalgeber', KATRANG.signalgeber] };
/** Sondermelder (Linienmelder, Ansaugrauchmelder, Flammenmelder, Lüftungskanal …) nach Kürzel oder Name, wenn kein Katalogeintrag die Kategorie vorgibt */
export const sonderTyp = t => /^(LKM|ASR|ASM|RAS|FLM|FM|LRM|LM|RZ)\b|ansaug|flammen|linear|lüftungskanal|kanalmelder|strahlen/i.test(String(t || '').trim());

/** Import & Zentrale (20.12.2026): Baugruppe der Zentrale (Unterart „Baugruppe“ oder alter Bestandteil) – sonst ist ein Gerät kat zentrale eine Zentrale */
export const istBaugruppe = g => !!g && g.kat === 'zentrale' && (g.unterart === 'Baugruppe' || !!g.bestandteil);
export const istZentrale = g => !!g && g.kat === 'zentrale' && !istBaugruppe(g);
/** Nummer der Zentrale (Bestand ohne Nummer = „1“) */
export const znrVon = g => String(g?.znr ?? '').trim() || '1';
/** Genau eine Hauptzentrale (rein): id einer Zentrale → diese; sonst bleibt die erste bestehende, ohne eine die erste Zentrale. Baugruppen nie. */
export function hauptzentraleSetzen(liste, id) {
  const L = (liste || []).filter(Boolean), Z = L.filter(istZentrale);
  const h = Z.find(g => id != null && String(g.id) === String(id)) || Z.find(g => g.haupt) || Z[0];
  return L.map(g => { if (!istZentrale(g)) { if (!g.haupt) return g; const { haupt, ...r } = g; return r; } return g === h ? { ...g, haupt: true } : (g.haupt ? (({ haupt, ...r }) => r)(g) : g); });
}
/** Hersteller, Modell (und Firmware) der Anlage aus der Hauptzentrale (sonst der ersten Zentrale) → null ohne Zentrale */
export function anlageZentrale(liste) {
  const Z = (liste || []).filter(istZentrale), h = Z.find(g => g.haupt) || Z[0]; if (!h) return null;
  return { hersteller: String(h.hersteller || ''), modell: String(h.typ || ''), ...(h.sw ? { firmware: String(h.sw) } : {}) };
}

/** Felder der Anlage aus der Hauptzentrale: Hersteller/Modell, Firmware nur wenn leer – nur Abweichungen; {} ohne Zentrale */
export function zentraleFelder(a, liste) {
  const z = anlageZentrale(liste); if (!z) return {};
  const o = {}; if (z.hersteller && z.hersteller !== (a?.hersteller || '')) o.hersteller = z.hersteller; if (z.modell && z.modell !== (a?.modell || '')) o.modell = z.modell;
  if (z.firmware && !a?.firmware) o.firmware = z.firmware; return o;
}

/** Geräteverzeichnis als eine Tabelle: [[anz, bez, hersteller, gerätetyp, vds]]. Gleiche Hersteller + Gerätetyp + Bezeichnung werden gezählt.
 *  Melder (ohne entfallene) aus dem Entwurf: Gerätetyp vom Teilnehmer mit gleicher MG/Nr., sonst „<Meldertyp-Name> (Typ unbekannt)“;
 *  Module und Signalgeber aus den Teilnehmern; Geräte mit anz; Netzteile mit typ. VdS-Nr. aus der Typliste, wenn leer.
 *  Reihenfolge: Zentrale, Feuerwehrperipherie, Melder, Module, Signalgeber, Netzteile, Sonstige (Rang aus der Kategorie des Geräts, sonst des Typs).
 *  Abschluss-Review 15.12.2026: Gibt es eine Ringliste, zählen Module nur aus ihr (Geräte der Kategorie modul – auch Altgeräte, deren Typ ein
 *  Modul ist – entfallen dann); Netzteile gehören unter „Netzteile und Akkus“ (netz), vorhandene Geräte kat netzteil zählen weiter.
 *  hersteller: Hersteller der Anlage – für Melder, deren Typ aus dem Import kommt. melderName: Meldertyp-Schlüssel → Name. */
export function geraeteverzeichnis({ entwurf = null, geraete = [], netz = [], teilnehmer = [], katalog = null, eigene = [], melderName = x => x, hersteller = '' } = {}) {
  const Z = new Map(), TN = Array.isArray(teilnehmer) ? teilnehmer : [];
  const add = (rang, anz, bez, hersteller, typ, vds, { sub = 0, zk = '' } = {}) => {
    const f = typFinden(katalog, typ, eigene, hersteller), h = String(hersteller || '').trim() || (f ? markeVon(f.marke, katalog) : ''), v = String(vds || '').trim() || f?.vds || '';
    const b = String(bez || '').trim(), ty = String(typ || '').trim(), key = [zk, k(h), k(ty), k(b)].join('|');
    const z = Z.get(key); if (z) z.anz += anz; else Z.set(key, { rang, sub, anz, z: [b, h, ty, v] });
  };
  // Import & Zentrale (20.12.2026): mehrere Zentralen (znr) → je Zentrale ein Abschnitt, Baugruppen unter ihrer Zentrale
  const ZN = [...new Set((geraete || []).filter(g => g && g.kat === 'zentrale').map(znrVon))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })), mehr = ZN.length > 1;
  for (const g of geraete || []) {
    if (!g) continue; const f = typFinden(katalog, g.typ, eigene, g.hersteller), n = parseInt(g.anz, 10);
    if (TN.length && (g.kat && g.kat !== 'sonstige' ? g.kat : f?.kat) === 'modul') continue;   // Ringliste ist für Module maßgeblich
    const b = g.bez || f?.bez || g.typ || '';
    if (mehr && g.kat === 'zentrale') { const zn = znrVon(g), bg = istBaugruppe(g);
      add(KATRANG.zentrale + (ZN.indexOf(zn) + 1) / 1000, n > 0 ? n : 1, bg ? b : `${b} – Zentrale ${zn}${g.haupt ? ' (Hauptzentrale)' : ''}`, g.hersteller, g.typ, g.vds, { sub: bg ? 1 : 0, zk: zn }); continue; }
    add(KATRANG[g.kat] ?? KATRANG[f?.kat] ?? RANG_SONST, n > 0 ? n : 1, b, g.hersteller, g.typ, g.vds);
  }
  const melder = [];
  for (const g of Object.values(entwurf?.gruppen || {})) for (const m of Object.values(g.melder || {})) if (m && m.status !== 'entfaellt') melder.push({ mg: g.mg, nr: m.nr, art: m.art || g.art });
  const tm = new Map(TN.filter(t => t && t.rolle === 'melder').map(t => [t.mg + '/' + t.nr, t]));
  for (const m of melder) {
    const name = melderName(m.art) || m.art || 'Melder', t = tm.get(m.mg + '/' + m.nr), kk = t?.typ ? typFinden(katalog, t.typ, eigene, hersteller)?.kat : '';
    const rang = kk === 'sonder' || kk === 'melder' ? KATRANG[kk] : sonderTyp(m.art) || sonderTyp(name) ? KATRANG.sonder : KATRANG.melder;
    if (t?.typ) add(rang, 1, name, hersteller, t.typ, ''); else add(rang, 1, name, '', `${name} (Typ unbekannt)`, '');
  }
  const gezaehlt = new Set();   // Final-Review Paket E: Inspire liefert je Kanal eines Moduls einen Teilnehmer – ein Gerät je Zentrale, Ring und Adresse
  for (const t of TN) { const r = t && ROLLEN[t.rolle]; if (!r) continue; const ad = String(t.adresse ?? '').trim(), key = `${t.zentrale ?? ''}|${t.ring ?? ''}|${ad}`; if (ad && gezaehlt.has(key)) continue; if (ad) gezaehlt.add(key); add(r[1], 1, r[0], '', t.typ || '', ''); }
  const BG = new Set((geraete || []).filter(istBaugruppe).flatMap(g => [String(g.sn || '').trim(), `${znrVon(g)}#${String(g.steckplatz ?? '').trim()}`]).filter(x => x && !x.endsWith('#')));
  const ZI = new Set((geraete || []).filter(istZentrale).map(g => String(g.id ?? '')).filter(Boolean)), intern = n => n.zentrale && ZI.has(String(n.zentrale)) && !n.bg;   // 29.12.2026: Netzteil einer Zentrale ist Teil der Zentrale
  for (const n of netz || []) if (n && !(n.bg && BG.has(String(n.bg))) && !intern(n)) add(KATRANG.netzteil, 1, 'Netzteil', n.hersteller, n.typ, '');   // Netzgerät der Zentrale (bg) zählt als Baugruppe
  const S = [...Z.values()].map((x, i) => ({ ...x, i })).sort((a, b) => a.rang - b.rang || a.sub - b.sub || a.i - b.i), out = [];
  S.forEach((x, j) => { if (j && x.rang !== S[j - 1].rang) out.push(['', '', '', '', '']); out.push([String(x.anz), x.z[0], x.z[1], x.z[2], x.z[3]]); });   // eine Leerzeile je Abschnittswechsel
  return out;
}

/** Geräteaufstellung (nur die Geräteliste der Anlage) als Zeilen für Word: [[Anzahl, Bezeichnung, Hersteller, Typ, VdS-Nummer]].
 *  Gegenstück zu wordLesen (Art „geraete“); das volle Verzeichnis mit Meldern usw. gehört nur in das Dokument „Geräteverzeichnis“. */
export const geraetelisteZeilen = liste => (liste || []).filter(Boolean).map(g => [String(g.anz ?? ''), g.bez || '', g.hersteller || '', g.typ || '', g.vds || '']);

// ---------- Weitergabe (Task D4)
const schl = s => String(s ?? '').trim().toLowerCase();
/** Steuergruppe zu einem Gerät mit Haken „als Steuergruppe anlegen“: { gruppe: Bezeichnung, art: 'Sonstiges', anz? } (anz nur, wenn angegeben);
 *  null ohne Haken, ohne Bezeichnung oder wenn es die Steuergruppe in vorhandene (Bestand und Entwurf) schon gibt – Groß-/Kleinschreibung
 *  und Leerzeichen am Rand egal. Die Kennung vergibt der Aufrufer und merkt sie am Gerät (steuerId).
 *  Liste vom 15.12.2026 (P1.5, D4): Hat das Gerät eine steuerId und gibt es den Eintrag (nicht weg), wird er umbenannt
 *  → { ...Eintrag, id, gruppe, anz? } (null, wenn der Name gleich bleibt oder einer anderen Gruppe gehört). Ist er gelöscht (weg oder nicht mehr
 *  in vorhandene), entsteht nur dann eine neue Gruppe, wenn der Haken neu gesetzt wurde (vorher: Gerät vor der Änderung ohne alsSteuer). */
export function steuerAusGeraet(g, vorhandene = [], vorher = null) {
  const n = String(g?.bez ?? '').trim();
  if (!g || !g.alsSteuer || !n) return null;
  const V = (vorhandene || []).filter(Boolean), anz = String(g.anz ?? '').trim(), mitAnz = anz ? { anz: g.anz } : {};
  const sid = String(g.steuerId ?? '').trim(), eig = sid ? V.find(x => String(x.id) === sid) : null, lebt = x => x && !x.weg;
  if (lebt(eig)) {
    if (schl(eig.gruppe) === schl(n) || V.some(x => lebt(x) && x !== eig && schl(x.gruppe) === schl(n))) return null;
    const { weg, entwurf, bestand, anz: _anz, ...rest } = eig;   // P1.11: geleerte Anzahl am Gerät → anz entfällt auch an der Gruppe
    return { ...rest, id: eig.id, gruppe: n, ...mitAnz };
  }
  if (sid && vorher?.alsSteuer) return null;   // gemerkte Gruppe gelöscht: kommt erst bei erneutem Setzen des Hakens wieder
  if (V.some(x => lebt(x) && schl(x.gruppe) === schl(n))) return null;
  return { gruppe: n, art: 'Sonstiges', ...mitAnz };
}
/** Gerät der Feuerwehrperipherie mit Unterart ÜE (setzt bei der BMA a.ue = true) */
export const istUeGeraet = g => !!g && g.kat === 'fwp' && ['ÜE', 'UE'].includes(String(g.unterart ?? '').trim());

// ---------- Blockschaltbild: Altgeräte ohne Kategorie (Abschluss-Review 15.12.2026)
const NAMEN = [['FSD-Heizung', /FSD[-\s]?Heizung/i], ['SDA', /(^|[^\wÄÖÜäöü])SDA($|[^\wÄÖÜäöü])|FSD[-\s]?Adapter|Schlüsseldepot[-\s]?Adapter/i],
  ['FIBS', /(^|[^\wÄÖÜäöü])FIBS($|[^\wÄÖÜäöü])/i], ['FAT', /(^|[^\wÄÖÜäöü])FAT($|[^\wÄÖÜäöü])|Anzeigetableau/i], ['FBF', /(^|[^\wÄÖÜäöü])FBF($|[^\wÄÖÜäöü])|Bedienfeld/i],
  ['FSD', /(^|[^\wÄÖÜäöü])FSD($|[^\wÄÖÜäöü])|Schlüsseldepot/i], ['FSE', /(^|[^\wÄÖÜäöü])FSE($|[^\wÄÖÜäöü])|Freischaltelement/i], ['ÜE', /(^|[^\wÄÖÜäöü])ÜE($|[^\wÄÖÜäöü])|Übertragungseinrichtung/i]];
/** Unterart der Feuerwehrperipherie aus einer Bezeichnung (FAT und FBF zusammen → FIBS); '' wenn nichts passt */
export function unterartAusName(bez) {
  const b = String(bez ?? ''), T = NAMEN.filter(([, r]) => r.test(b)).map(([u]) => u);
  if (T.includes('FAT') && T.includes('FBF')) return 'FIBS';
  return T[0] || '';
}
/** Geräte für das Blockschaltbild: Einträge ohne Kategorie (oder „sonstige“) erhalten kat/unterart aus der Typliste (typFinden), sonst über den
 *  Namen (FAT, FBF, FIBS, FSD, FSE, ÜE …; „Feuerwehr-Blitzleuchte“ → signalgeber). Liefert Kopien – an den Geräten wird nichts gespeichert. */
export function fwpAbleiten(geraete, katalog = null, eigene = []) {
  return (geraete || []).map(g => {
    if (!g || (g.kat && g.kat !== 'sonstige')) return g;
    const f = typFinden(katalog, g.typ, eigene, g.hersteller);
    if (f?.kat) return { ...g, kat: f.kat, unterart: f.kat === 'fwp' ? f.unterart || '' : '' };
    const u = unterartAusName(g.bez);
    if (u) return { ...g, kat: 'fwp', unterart: u };
    if (/feuerwehr[-\s]?blitzleuchte/i.test(String(g.bez ?? ''))) return { ...g, kat: 'signalgeber' };
    return { ...g };
  });
}

// ---------- Lastenheft 16.12.2026 (4.4 F4): Artikel aus Importen dem Katalog zuordnen (alle Hersteller) – kein Raten
/** Schreibweisen eines Typs zum Vergleich: klein, ohne Leerzeichen/Bindestriche; ohne Suffix „-05“; ohne „X“ am Ende */
const kn = v => k(v).replace(/[\s\-_.]+/g, '');
function formen(t) {
  const roh = String(t ?? '').trim(); if (!roh) return [];
  const a = roh.replace(/-\d\d$/, ''), F = [roh, a].map(kn).filter(Boolean);
  return [...new Set([...F, ...F.map(x => x.replace(/x$/, ''))])].filter(x => x.length >= 3);
}
/** { marke?, typ?, artnr? } → { treffer: Typ|null, grund: 'artnr'|'typ'|'synonym'|null }. Reihenfolge: Artikelnummer exakt, Typ normalisiert, Synonyme je Hersteller. */
export function artikelZuordnen(e, katalog, eigene = []) {
  const T = [...(katalog?.typen || []), ...(Array.isArray(eigene) ? eigene : [])].filter(x => x && x.typ), m = k(markeVon(e?.marke || '', katalog));
  const passend = L => (m && L.find(x => k(markeVon(x.marke, katalog)) === m)) || L[0] || null;
  const an = k(e?.artnr); if (an) { const t = passend(T.filter(x => x.artnr && k(x.artnr) === an)); if (t) return { treffer: { ...t }, grund: 'artnr' }; }
  const F = formen(e?.typ); if (!F.length) return { treffer: null, grund: null };
  const t = passend(T.filter(x => formen(x.typ).some(f => F.includes(f)))); if (t) return { treffer: { ...t }, grund: 'typ' };
  const S = katalog?.synonyme || {}, nach = [...(m ? Object.entries(S).filter(([h]) => k(h) === m) : []), ...Object.entries(S).filter(([h]) => h !== '_hinweis' && k(h) !== m)];
  for (const [, tab] of nach) for (const f of F) { const ziel = tab?.[f] || tab?.[f.replace(/x$/, '')]; if (ziel) { const z = passend(T.filter(x => kn(x.typ) === kn(ziel))); if (z) return { treffer: { ...z }, grund: 'synonym' }; } }
  return { treffer: null, grund: null };
}
