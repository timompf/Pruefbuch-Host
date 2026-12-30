// BMA Servicebuch – Klärungsliste (Spec 4.5): Gegenüberstellung vorhanden ↔ importiert (bzw. zwei vorhandene), Feldwahl, die fünf Entscheidungen,
// Zusammenführen von Kunden und Anlagen, „Mögliche Doppel suchen“. Rein: kein DOM, kein speicher.js – gelesen wird über ctx.hol/ctx.alle,
// geschrieben ganz oder gar nicht über anwenden() (importuebernahme.js) mit einem austauschbaren Speicher (im Browser speicher.js, im Test In-Memory).
//
// ctx = { hol(id), alle(art), uid(art), von, datum (JJJJ-MM-TT), zeit (ISO), db: { benutzer, vertraege, hersteller, typen, vorlagen } (wie dbStand für kundenPlanen),
//         dateien?: { Anlagen-ID: Anzahl Dokumente | null (nicht prüfbar) } }
// Aktionen: 'zusammen' (Zusammenführen) · 'links' (Nur vorhanden bzw. nur links behalten) · 'rechts' (Nur Import übernehmen bzw. nur rechts behalten) · 'beide' · 'spaeter'
// Feldwahl: { 'gruppe.feld': 'links' | 'rechts' | 'beide' (nur weitere Kunden-Nrn.) | { eigen: Wert } }
import { kundenPlanen, FELDER_EDIT, KOPF, SOLL_AUS, aehnlichePaare } from './kundenplan.js';
import * as ST from './stamm.js';
import { anlagenVon } from './arbeiten.js';
import { aenderungenAus, klId } from './importaenderungen.js';
import { anwenden } from './importuebernahme.js';
import { folgenText, namen } from './folgen.js';
import { nameVergleich, nameSchluessel, adresse, adrVergleich, anrVergleich, bezVergleich } from './abgleich.js';
import { OHNE_VERTRAG, mitVertrag, kuendigung } from './vertrag.js';

export const AKTIONEN = ['zusammen', 'links', 'rechts', 'beide', 'spaeter'];
/** Beschriftung der Aktionen: Import-Fall bzw. zwei vorhandene */
export const aktionText = (fall, k) => ({ zusammen: 'Zusammenführen', links: fall?.bestand ? 'Nur links behalten' : 'Nur vorhanden behalten', rechts: fall?.bestand ? 'Nur rechts behalten' : 'Nur Import übernehmen', beide: 'Beide behalten', spaeter: 'Später' })[k];
/** Felder der Gegenüberstellung je Datensatz (Spec 4.5); drittes Element 'adr' = Anschrift (Standard immer „vorhanden“ bzw. Zielseite) */
export const FELDER = {
  kunde: [['name', 'Name'], ['nr', 'Kunden-Nr.'], ['nrs', 'Weitere Kunden-Nrn.'], ['kz', 'Kürzel'], ['strasse', 'Straße', 'adr'], ['plz', 'PLZ', 'adr'], ['ort', 'Ort', 'adr']],
  objekt: [['name', 'Bezeichnung'], ['strasse', 'Straße', 'adr'], ['plz', 'PLZ', 'adr'], ['ort', 'Ort', 'adr'], ['zone', 'Zone']],
  anlage: [['anr', 'Anlagennummer'], ['typ', 'Typ'], ['bez', 'Bezeichnung'], ['techniker', 'Techniker'], ['vertrag', 'Vertrag'], ['intervall', 'Intervall (Monate)'], ['zeit', 'Zeit pro Jahr (h)'], ['hersteller', 'Fabrikat'], ['modell', 'Typ der Zentrale']],
};
export const GRUPPE = { kunde: 'Kunde', objekt: 'Objekt', anlage: 'Anlage' };
/** Datensatzarten mit einem Verweis auf eine Anlage, die als Historie zählen (Spec 2, Nicht-Ziele) */
export const HISTORIE = [['pruefung', 'Prüfung', 'Prüfungen'], ['mangel', 'Mangel', 'Mängel'], ['einsatz', 'Einsatz', 'Einsätze'], ['auftrag', 'Auftrag', 'Aufträge'], ['termin', 'Termin', 'Termine'], ['notiz', 'Notiz', 'Notizen'], ['ereignisse', 'Ereignisspeicher', 'Ereignisspeicher']];
/** Datensatzarten, die auf einen Kunden verweisen können (Feld `kunde`); geprüft und beim Zusammenführen umgehängt */
const KUNDE_VERWEISE = ['objekt', 'anlage', 'auftrag', 'termin', 'mangel', 'notiz', 'einsatz'];

const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const klon = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
/** Vergleichs- und Anzeigeform eines Feldwerts (Listen mit Komma) */
export const wertText = v => Array.isArray(v) ? v.map(txt).filter(Boolean).join(', ') : typeof v === 'number' ? String(v).replace('.', ',') : txt(v);
const gleich = (a, b) => wertText(a) === wertText(b);
const zahl = v => { const t = txt(v).replace(',', '.'); if (!t) return null; const x = Number(t); return isFinite(x) ? x : null; };
const nrListe = s => String(s ?? '').split(/[,;]+/).map(txt).filter(Boolean);
const kNrs = k => [k?.nr, ...(k?.nrs || [])].map(txt).filter(Boolean);
const kname = k => k ? `„${k.name || '–'}“${k.nr ? ` (${k.nr})` : ''}` : '–';
const aname = a => a ? `„${a.bez || a.typ || '–'}“${a.anr ? ` (Anl.-Nr. ${a.anr})` : ''}` : '–';
const adrText = x => [x?.strasse, [x?.plz, x?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
const sollVon = iv => { const n = zahl(iv); if (!n || n < 1) return null; return SOLL_AUS[Math.min(4, Math.max(1, Math.round(12 / n)))]; };

// ---------------------------------------------------------------- Werte der Datensätze
const kundeWerte = k => k ? { name: k.name || '', nr: k.nr || '', nrs: [...(k.nrs || [])], kz: k.kz || '', strasse: k.strasse || '', plz: k.plz || '', ort: k.ort || '' } : {};
const objektWerte = o => o ? { name: o.name || '', strasse: o.strasse || '', plz: o.plz || '', ort: o.ort || '', zone: o.zone || '' } : {};
const anlageWerte = a => a ? { anr: a.anr || '', typ: a.typ || '', bez: a.bez || '', techniker: a.techniker || '', vertrag: a.vertrag || '', intervall: a.intervall ?? '', zeit: a.zeit ?? '', hersteller: a.hersteller || '', modell: a.modell || '' } : {};
const importKunde = k => { const nr = txt(k?.nr); return { name: k?.name || '', nr, nrs: (k?.nrs || []).map(txt).filter(x => x && x.toLowerCase() !== nr.toLowerCase()), kz: k?.kz || '', strasse: k?.strasse || '', plz: k?.plz || '', ort: k?.ort || '' }; };
function idsVon(art, id, hol) {
  if (!id) return {};
  if (art === 'kunde') return hol(id) ? { kunde: id } : {};
  const a = hol(id); if (!a) return {};
  const o = a.objekt ? hol(a.objekt) : null;
  return { anlage: id, objekt: o?.id || '', kunde: a.kunde || ST.kundenDesObjekts(o)[0]?.kunde || '' };
}
const werteVon = (ids, hol) => ({ kunde: kundeWerte(ids.kunde && hol(ids.kunde)), objekt: objektWerte(ids.objekt && hol(ids.objekt)), anlage: anlageWerte(ids.anlage && hol(ids.anlage)) });
/** Bestand für kundenPlanen (wie dbStand in kundenimport.js): zusammengeführte Anlagen nehmen nicht an der Erkennung teil */
const dbAus = ctx => ({ kunden: ctx.alle('kunde'), objekte: ctx.alle('objekt').map(o => ({ ...o, kunden: ST.kundenDesObjekts(o).map(v => v.kunde) })), anlagen: ctx.alle('anlage').filter(a => !a.zusammengefuehrt).map(a => ({ ...a, ehemalig: !!a.ehemalig, gekuendigt: a.gekuendigt || null })), ...(ctx.db || {}) });

/** Kunde eines Import-Falls im Bestand: gespeicherte Kennung, sonst eindeutig über die Kunden-Nr., sonst über den gleichen Namensschlüssel (Task 5b: dbId fehlt,
 *  wenn der Kunde erst durch eine andere Zeile angelegt wurde). null = nicht im Bestand */
export function kundeAufloesen(fall, ctx) {
  const ik = fall?.import?.kunde || {}, hol = ctx.hol;
  const aktiv = k => k && !k.zusammengefuehrt && !k.ausgeblendet;   // Abschluss 1.6.0: ausgeblendete Kunden nie (statt ihrer der behaltene)
  const ersatz = k => { let x = k; for (let i = 0; x && (x.ausgeblendet || x.zusammengefuehrt) && i < 10; i++) x = hol(x.zusammengefuehrt?.in || x.ausgeblendet?.behalten || ''); return aktiv(x) ? x.id : null; };
  if (ik.dbId && hol(ik.dbId)) { if (aktiv(hol(ik.dbId))) return ik.dbId; if (hol(ik.dbId).ausgeblendet) return ersatz(hol(ik.dbId)); }
  const K = ctx.alle('kunde').filter(aktiv), nrs = kNrs(ik).map(x => x.toLowerCase());
  const perNr = nrs.length ? K.filter(k => kNrs(k).some(n => nrs.includes(n.toLowerCase()))) : [];
  if (perNr.length === 1) return perNr[0].id;
  if (perNr.length > 1) return null;
  const ns = nameSchluessel(ik.name); if (!ns.schluessel) return null;
  const perName = K.filter(k => { const x = nameSchluessel(k.name); return x.schluessel === ns.schluessel && x.rf === ns.rf; });
  return perName.length === 1 ? perName[0].id : null;
}

// ---------------------------------------------------------------- Import-Zeilen erneut lesen (gleiche Regeln wie der Import, Entscheidung steht fest)
const KOPFZEILE = FELDER_EDIT.map(f => KOPF[f][0]);
/** Zeilen eines Falls als Tabelle (Zeilennummern wie in der Datei) und mit kundenPlanen planen.
 *  kundeFest: Kunden-ID | 'neu'; nurAnlage: nur die Anlage des Falls (Typ und ANr), immer als neue Anlage; name: Kundenname aller Zeilen (eine Gruppe) */
function zeilenPlanen(fall, ctx, { kundeFest, nurAnlage = false, name = '' }) {
  const imp = fall.import || {}, an = imp.anlage || {};
  let Z = (imp.zeilen || []).filter(r => r && typeof r === 'object');
  if (nurAnlage) Z = (Z.filter(r => r.zeile === an.zeile).length ? Z.filter(r => r.zeile === an.zeile) : Z).slice(0, 1).map(r => ({ ...r, aart: an.typName || an.typ || r.aart, anr: an.anr || '' }));
  const rows = [KOPFZEILE];
  Z.forEach((r, i) => { const n = Number.isInteger(r.zeile) && r.zeile > 1 && r.zeile <= 5001 ? r.zeile : i + 2; rows[n - 1] = FELDER_EDIT.map(f => f === 'name' && name ? name : String(r[f] ?? '')); });
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
  const o = fall.optionen || {};   // Leseoptionen des Imports (Einheit, Technikerformat und -zuordnung, unbekannte Typen – eigene Typen nur, wer Einstellungen schreiben darf)
  return kundenPlanen(rows, { einheit: o.einheit || 'min', techniker: o.techniker || 'auto', technikerWahl: o.technikerWahl || {}, unbekannteTypen: o.unbekannteTypen === 'eigen' && ctx.darfTypen ? 'eigen' : 'auslassen',
    kundeFest, ...(nurAnlage ? { anlageFest: 'neu' } : {}) }, dbAus(ctx));
}
/** Normalisierte Werte der Anlage eines Import-Falls (rechte Seite): wie sie der Import schreiben würde */
function importAnlage(fall, ctx) {
  const kid = kundeAufloesen(fall, ctx), an = fall.import?.anlage || {}, r0 = (fall.import?.zeilen || []).find(r => r.zeile === an.zeile) || fall.import?.zeilen?.[0] || {};
  const typen = ctx.db?.typen || {};
  try {
    const P = zeilenPlanen(fall, ctx, { kundeFest: kid || 'neu', nurAnlage: true });
    const z = P.zeilen[0], ob = z?.ob?.[0];
    if (z && ob) return { kid, werte: { objekt: { name: z.w.bez || '', strasse: z.objAdr?.strasse || '', plz: z.objAdr?.plz || '', ort: z.objAdr?.ort || '', zone: z.w.fz || '' },
      anlage: { anr: ob.anr || '', typ: ob.typ || '', bez: `${typen[ob.typ]?.kurz || ob.typ}${ob.anr ? ' ' + ob.anr : ''}`, techniker: z.techniker || '', vertrag: z.vertrag || '', intervall: z.intervall ?? '', zeit: z.zeit ?? '', hersteller: z.w.her || '', modell: z.w.typ || '' } },
      soll: z.soll, meldungen: z.m.filter(([s]) => s === 'fehler').map(([, t]) => t), abgeleitet: !!z.objAdrVomKunde };
  } catch (e) { /* unten: Rohwerte */ }
  return { kid, werte: { objekt: { name: r0.bez || an.objekt || '', strasse: r0.sstr || '', plz: '', ort: r0.sort || '', zone: r0.fz || '' },
    anlage: { anr: an.anr || '', typ: an.typ || '', bez: `${typen[an.typ]?.kurz || an.typ || ''}${an.anr ? ' ' + an.anr : ''}`, techniker: r0.tech || '', vertrag: r0.wtyp || '', intervall: r0.wint || '', zeit: '', hersteller: r0.her || '', modell: r0.typ || '' } }, soll: null, meldungen: [] };
}

// ---------------------------------------------------------------- Gegenüberstellung
/**
 * Seiten eines Falls → { art, bestand, gruppen, links, rechts, ids: {links, rechts}, zeilen: [{key, gruppe, feld, label, adr, links, rechts, diff}], kandidaten, linksId,
 *   varianten (Schreibweisen aus allen Zeilen der Datei), importZeilen, kid (Kunde eines Anlagen-Falls im Bestand) }
 * opt.links: gewählter Kandidat (Import-Fall mit mehreren möglichen Datensätzen)
 */
export function seiten(fall, ctx, { links = '' } = {}) {
  const hol = ctx.hol, art = fall.art === 'anlage' ? 'anlage' : 'kunde', bestand = !!fall.bestand;
  const gruppen = art === 'kunde' ? ['kunde'] : ['kunde', 'objekt', 'anlage'];
  const S = { art, bestand, gruppen, ids: { links: {}, rechts: {} }, links: {}, rechts: {}, kandidaten: [], linksId: '', varianten: [], importZeilen: [], kid: null, soll: null, meldungen: [] };
  if (bestand) {
    const [a, b] = fall.kandidaten || [];
    S.ids.links = idsVon(art, a, hol); S.ids.rechts = idsVon(art, b, hol);
    S.links = werteVon(S.ids.links, hol); S.rechts = werteVon(S.ids.rechts, hol); S.linksId = a || '';
  } else {
    S.kandidaten = (fall.kandidaten || []).filter(id => { const x = hol(id); return x && !x.zusammengefuehrt; }).map(id => ({ id, text: art === 'kunde' ? kname(hol(id)) : `${aname(hol(id))} · ${hol(hol(id).objekt)?.name || ''}` }));
    S.linksId = S.kandidaten.some(k => k.id === links) ? links : S.kandidaten.some(k => k.id === fall.vorschlag) ? fall.vorschlag : S.kandidaten[0]?.id || '';   // vorschlag: Ziel der früheren Entscheidung (Punkt 1a)
    S.ids.links = idsVon(art, S.linksId, hol); S.links = werteVon(S.ids.links, hol);
    S.importZeilen = fall.import?.zeilen || [];
    const seen = new Set();
    for (const r of S.importZeilen) { const k = [r.name, r.nr, r.str, r.ortplz].map(txt).join('|'); if (!seen.has(k)) { seen.add(k); S.varianten.push({ name: txt(r.name), nr: txt(r.nr), anschrift: [txt(r.str), txt(r.ortplz)].filter(Boolean).join(', '), zeile: r.zeile }); } }
    S.rechts.kunde = importKunde(fall.import?.kunde);
    if (art === 'anlage') { const m = importAnlage(fall, ctx); Object.assign(S.rechts, m.werte); S.kid = m.kid; S.soll = m.soll; S.meldungen = m.meldungen; S.ids.rechts.kunde = m.kid || ''; S.objAbgeleitet = { links: !!(S.ids.links.objekt && hol(S.ids.links.objekt)?.adresseVomKunden), rechts: !!m.abgeleitet }; }
  }
  // Anlagen-Fall mit zwei verschiedenen Kunden (z. B. doppelte Anlagennummer bei einer anderen Firma): Kundengruppe nie standardmäßig gemischt
  if (art === 'anlage') S.kundeVerschieden = bestand ? S.ids.links.kunde !== S.ids.rechts.kunde : !S.kid || S.kid !== S.ids.links.kunde;
  S.zeilen = gruppen.flatMap(g => FELDER[g].map(([f, label, adr]) => {
    const l = S.links[g]?.[f], r = S.rechts[g]?.[f];
    return { key: `${g}.${f}`, gruppe: g, feld: f, label, adr: !!adr, links: l ?? '', rechts: r ?? '', diff: !gleich(l, r) };
  }));
  return S;
}
/** Standardwahl: Anschriften immer von der Zielseite („vorhanden“), weitere Kunden-Nrn. vereinigt, sonst Zielseite – ein leeres Feld der Zielseite übernimmt den Wert der anderen.
 *  Gehören die Seiten eines Anlagen-Falls zu verschiedenen Kunden (S.kundeVerschieden), kommt die ganze Kundengruppe von der Zielseite (keine fremde Kunden-Nr., kein fremdes Kürzel). */
/** Lastenheft 16.12.2026 (G4): alle Felder der übergebenen (sichtbaren) Fälle auf „vorhanden“ (links) bzw. „importiert“ (rechts) setzen.
 *  faelle: [{ keys, wahl }] (wahl: Feldschlüssel → 'links'|'rechts'|'beide'|{ eigen }). Felder mit eigenem Wert bleiben → { faelle, eigeneBleiben } */
export function alleSetzen(faelle, wahl) {
  const seite = wahl === 'importiert' ? 'rechts' : 'links'; let eigeneBleiben = 0;
  const out = (faelle || []).map(f => { const w = { ...(f.wahl || {}) }; for (const k of f.keys || []) { if (w[k] && typeof w[k] === 'object') { eigeneBleiben++; continue; } w[k] = seite; } return { ...f, wahl: w }; });
  return { faelle: out, eigeneBleiben };
}
/** Stand für den Kopf „Alle Felder“: 'vorhanden' | 'importiert' | 'gemischt' (eigene Werte zählen nicht mit) */
export function wahlStand(faelle) {
  const S = new Set(); for (const f of faelle || []) for (const k of f.keys || []) { const v = (f.wahl || {})[k]; if (v && typeof v === 'object') continue; S.add(v === 'rechts' ? 'importiert' : v === 'links' ? 'vorhanden' : 'gemischt'); }
  return S.size === 1 ? [...S][0] : 'gemischt';
}
export function standardWahl(S, { ziel = 'links' } = {}) {
  const andere = ziel === 'links' ? 'rechts' : 'links', w = {};
  // Anlagen-Fall: die Kundengruppe ist nicht Gegenstand der Entscheidung – standardmäßig ganz von der Zielseite (Kunden-Nrn. der Importzeile, ggf. die einer
  // anderen Firma aus einer fehlerhaften Zeile, nur durch ausdrückliche Feldwahl; Fix-Runde 1)
  // Runde 5 (M-2): abgeleitete Objektanschrift der Zielseite (Kundenanschrift, objekt.adresseVomKunden) gilt wie leer – die echte Anschrift der anderen Seite ist Standard
  // (wie beim Import: ein echter Standort ersetzt die abgeleitete Anschrift als „ergänzt“); abwählbar
  const objAndere = !!S.objAbgeleitet?.[ziel] && !S.objAbgeleitet?.[andere] && S.zeilen.some(z => z.gruppe === 'objekt' && z.adr && wertText(z[andere]));
  for (const z of S.zeilen) w[z.key] = z.gruppe === 'kunde' && (S.kundeVerschieden || S.art === 'anlage') ? ziel : z.feld === 'nrs' && z.gruppe === 'kunde' ? 'beide' : z.adr ? (z.gruppe === 'objekt' && objAndere ? andere : ziel) : (!wertText(z[ziel]) && wertText(z[andere]) ? andere : ziel);
  return w;
}
/** Ergebnis (Vorschau) zur Feldwahl → { kunde: {…}, objekt: {…}, anlage: {…} } (nur die Gruppen des Falls) */
export function ergebnis(S, wahl = {}, { ziel = 'links' } = {}) {
  const w = { ...standardWahl(S, { ziel }), ...wahl }, E = Object.fromEntries(S.gruppen.map(g => [g, {}]));
  for (const z of S.zeilen) {
    const c = w[z.key];
    let v = c && typeof c === 'object' ? c.eigen : c === 'rechts' ? z.rechts : c === 'links' ? z.links : z[ziel];
    if (z.feld === 'nrs' && c && typeof c === 'object') v = nrListe(c.eigen);
    if (Array.isArray(v)) v = [...v];
    E[z.gruppe][z.feld] = v ?? '';
  }
  if (E.kunde) {   // weitere Kunden-Nrn.: „beide“ = alle Nrn. beider Seiten ohne die gewählte Kunden-Nr.
    const c = w['kunde.nrs'], nr = txt(E.kunde.nr).toLowerCase();
    if (c === 'beide') {
      const alle = [...kNrs(S.links.kunde), ...kNrs(S.rechts.kunde)], out = [];
      for (const x of alle) if (x.toLowerCase() !== nr && !out.some(y => y.toLowerCase() === x.toLowerCase())) out.push(x);
      E.kunde.nrs = out;
    } else E.kunde.nrs = (Array.isArray(E.kunde.nrs) ? E.kunde.nrs : nrListe(E.kunde.nrs)).filter(x => x.toLowerCase() !== nr);
  }
  return E;
}

// ---------------------------------------------------------------- Historie einer Anlage
/** Historie einer Anlage → Liste lesbarer Angaben (leer = keine Historie). dateien: { id: Anzahl | null } (null = ohne Verbindung nicht prüfbar) */
export function historie(aid, alle, dateien, hol) {
  const r = [];
  for (const [art, e, m] of HISTORIE) { const n = alle(art).filter(x => x.anlage === aid || art === 'termin' && anlagenVon(x).includes(aid)).length; if (n) r.push(`${n} ${n === 1 ? e : m}`); }
  const a = hol ? hol(aid) : alle('anlage').find(x => x.id === aid);
  if (a && ['gruppen', 'netz', 'steuer'].some(k => Array.isArray(a[k]) && a[k].length)) r.push('erfasste Anlagentechnik (Meldegruppen, Netzteile oder Steuerungen)');
  if (dateien && aid in dateien) { const n = dateien[aid]; if (n === null || n === undefined) r.push('Dokumente nicht prüfbar (keine Verbindung zum Server)'); else if (n > 0) r.push(`${n} ${n === 1 ? 'Dokument' : 'Dokumente'}`); }
  return r;
}

// ---------------------------------------------------------------- Schreibvorgänge sammeln
function sammler(ctx) {
  const ops = new Map(), stand = {}, zeilen = [];   // zeilen = „Das passiert“ in Kurzform (folgen.js): [art, stichwort, angabe, zusatz]
  const zeile = (...z) => { zeilen.push(z); };
  // erhält-Angaben eines Datensatzes: ergänzt (vorher leer) und geändert getrennt; wem = '' wenn klar ist, um wen es geht
  const angaben = (wem, t) => { for (const art of ['plus', 'anders']) { const L = t.filter(x => x[0] === art).map(x => x[1]); if (L.length) zeile(art, art === 'plus' ? 'Kommt dazu' : 'Wird geändert', wem ? [`${wem}:`, ...L] : L); } };
  const braucht = id => { if (id && !(id in stand)) stand[id] = ctx.hol(id)?._v ?? 0; };
  const op = (art, id, felder, grund = '', neu = false) => {
    let o = ops.get(id);
    if (!o) { o = { op: neu ? 'neu' : 'aendern', art, id, felder: {}, grund, zaehlt: {} }; ops.set(id, o); if (!neu) braucht(id); }
    else if (grund && !o.grund.split('; ').includes(grund)) o.grund = o.grund ? o.grund + '; ' + grund : grund;
    Object.assign(o.felder, klon(felder)); return o;
  };
  return { ops, stand, zeilen, zeile, angaben, get texte() { return folgenText(zeilen); }, op, braucht, liste: () => [...ops.values()] };
}
const LABEL = { techniker: 'Techniker', vertrag: 'Vertrag', zeit: 'Zeit', soll: 'Wartungsquartale', intervall: 'Intervall', hersteller: 'Fabrikat', modell: 'Typ der Zentrale', anr: 'Anlagennummer', knr: 'Kunden-Nr.', ehemalig: 'ehemalig',
  zone: 'Zone', name: 'Name', strasse: 'Straße', plz: 'PLZ', ort: 'Ort', nrs: 'weitere Kunden-Nrn.', kz: 'Kürzel', gekuendigt: 'Kündigungsvermerk', start: 'Startmonat', typ: 'Typ', bez: 'Bezeichnung' };
const feldText = (k, v) => k === 'soll' && Array.isArray(v) ? (v.map((x, i) => x ? 'Q' + (i + 1) : '').filter(Boolean).join(' ') || 'keine') : wertText(v);
/** geänderte Felder (Ergebnis ≠ vorhanden) eines Datensatzes; t = [['plus', 'Feld neu'] | ['anders', 'Feld „alt“ → „neu“']] */
function feldDiff(alt, erg, felder) {
  const f = {}, t = [];
  for (const [k, label] of felder) {
    if (!(k in erg) || gleich(alt[k], erg[k])) continue;
    f[k] = erg[k]; t.push(wertText(alt[k]) ? ['anders', `${label} „${wertText(alt[k])}“ → „${wertText(erg[k]) || '–'}“`] : ['plus', k === 'nrs' ? `weitere Kunden-Nr. ${wertText(erg[k])}` : `${label} ${wertText(erg[k])}`]);
  }
  return { f, t };
}
/** Anschrift-Hinweis: unverändert, obwohl die andere Seite abweicht */
const adrBleibt = (alt, erg, andere) => ['strasse', 'plz', 'ort'].every(k => gleich(alt[k], erg[k])) && ['strasse', 'plz', 'ort'].some(k => !gleich(alt[k], andere?.[k])) && adrText(andere)
  ? `Anschrift ${adrText(alt) || 'leer'}` : '';
const vereinige = (a = [], b = []) => { const out = [...(a || [])], s = new Set(out.map(x => JSON.stringify(x))); for (const x of b || []) if (!s.has(JSON.stringify(x))) { out.push(x); s.add(JSON.stringify(x)); } return out; };
const anlagenVonKunde = (kid, ctx) => ST.anlagenDesKunden(kid, ctx.alle('anlage'), ctx.alle('objekt'));

/** Kündigung einer Anlage (gleiche Regel wie im Import: vertrag.js) */
function kuendigen(B, a, ctx, warum) {
  if (!mitVertrag(a)) { B.zeile('bleibt', 'Bleibt gleich', `Anlage ${aname(a)}`, 'hat schon keinen Wartungsvertrag mehr'); return; }
  B.op('anlage', a.id, kuendigung(a, { datum: ctx.datum, datei: 'Klärungsliste', von: ctx.von }), `Anlage gekündigt (${warum})`);
  B.zeile('weg', 'Wird gekündigt', `Wartungsvertrag der Anlage ${aname(a)}`, `bisher ${a.vertrag ? `„${a.vertrag}“` : 'ohne Angabe'}, Wartungsquartale entfallen`);
}
/** Kunde ausblenden (nur einen von zwei behalten): Anlagen mit Vertrag gekündigt, Vermerk ausgeblendet { datum, von, behalten, fall } – nichts gelöscht */
function ausblenden(B, kid, behalten, ctx, fallId) {
  const k = ctx.hol(kid); if (!k) return;
  for (const a of anlagenVonKunde(kid, ctx)) kuendigen(B, a, ctx, `Kunde ${k.name} ausgeblendet`);
  B.op('kunde', kid, { ausgeblendet: { datum: ctx.datum, von: ctx.von, behalten: behalten || '', fall: fallId || '' } }, 'Kunde ausgeblendet');
  B.zeile('weg', 'Wird ausgeblendet', `Kunde ${kname(k)}`, 'wird nicht gelöscht und behält Objekte, Anlagen und Historie');
}
/** offene Klärungsfälle, die auf `alt` verweisen, auf `neu` umstellen */
function klaerungenUmhaengen(B, alt, neu, ctx, ohne) {
  const out = [];
  for (const k of ctx.alle('klaerung')) {
    if (k.id === ohne || k.status === 'erledigt') continue;
    const kand = k.kandidaten || [], db = k.import?.kunde?.dbId;
    if (!kand.includes(alt) && db !== alt) continue;
    const f = {};
    if (kand.includes(alt)) f.kandidaten = [...new Set(kand.map(x => x === alt ? neu : x))];
    if (db === alt) f.import = { ...k.import, kunde: { ...k.import.kunde, dbId: neu } };
    B.op('klaerung', k.id, f, 'Verweis umgestellt'); out.push(k.id);
  }
  if (out.length) B.zeile('geht', 'Wird übertragen', out.length === 1 ? '1 anderer offener Klärungsfall' : `${out.length} andere offene Klärungsfälle`);
  return out;
}

/** Zwei vorhandene Kunden zusammenführen (Ziel bleibt): Ergebnisfelder ins Ziel, Objekte und anlage.kunde (und jedes andere Feld `kunde`) gehen über,
 *  Ansprechpartner/weitere Adressen/Notiz werden übernommen, die Quelle bleibt mit zusammengefuehrt { in, datum, von } (ausgeblendet, nicht gelöscht) */
function kundenZusammenOps(B, ziel, quelle, ergKunde, ctx, fallId) {
  const kz = ctx.hol(ziel), kq = ctx.hol(quelle);
  const { f, t } = feldDiff(kundeWerte(kz), ergKunde, FELDER.kunde);
  const ko = vereinige(kz.kontakte, kq.kontakte), ad = vereinige(kz.adressen, kq.adressen);
  if ((kq.kontakte || []).length && ko.length !== (kz.kontakte || []).length) { f.kontakte = ko; t.push(['plus', `${ko.length - (kz.kontakte || []).length} Ansprechpartner`]); }
  if ((kq.adressen || []).length && ad.length !== (kz.adressen || []).length) { f.adressen = ad; const n = ad.length - (kz.adressen || []).length; t.push(['plus', n === 1 ? '1 weitere Adresse' : `${n} weitere Adressen`]); }
  if (txt(kq.notiz) && txt(kq.notiz) !== txt(kz.notiz)) { f.notiz = [kz.notiz, `Aus ${kname(kq)}: ${kq.notiz}`].filter(Boolean).join('\n\n'); t.push(['plus', 'Notiz']); }
  const abweichend = [];   // 29.12.2026: Telefon, E-Mail, Fahrzone stehen nicht in der Feldwahl – leere ergänzen, abweichende in die Notiz, nichts still verlieren
  for (const [k, label] of [['telefon', 'Telefon'], ['email', 'E-Mail'], ['fz', 'Fahrzone']]) {
    if (!txt(kq[k]) || txt(kq[k]) === txt(kz[k])) continue;
    if (!txt(kz[k])) { f[k] = kq[k]; t.push(['plus', `${label} ${txt(kq[k])}`]); } else abweichend.push(`${label} ${txt(kq[k])}`);
  }
  // 29.12.2026: Die Feldwahl bestimmt nur, wie der Kunde geführt wird. Was nicht gewählt ist, bleibt beim Ziel aufgeführt: Anschrift als weitere Adresse, Name und Kürzel in der Notiz (Nummern: „Weitere Kunden-Nrn.“)
  const bleibt = [], merken = (woher, L) => { if (L.length) f.notiz = [f.notiz ?? kz.notiz, `${woher}: ${L.join(', ')}`].filter(Boolean).join('\n\n'); };
  const nichtGewaehlt = k => { const L = [];
    for (const [feld, label] of [['name', 'Name'], ['kz', 'Kürzel']]) if (txt(k[feld]) && !gleich(k[feld], ergKunde[feld])) L.push(`${label} „${txt(k[feld])}“`);
    if (['strasse', 'plz', 'ort'].some(x => txt(k[x]) && !gleich(k[x], ergKunde[x]))) { const da = f.adressen ?? kz.adressen ?? [];
      if (!da.some(a => ['strasse', 'plz', 'ort'].every(x => gleich(a[x] || '', k[x] || '')))) f.adressen = [...da, { art: 'Sonstige', name: txt(k.name) || '–', strasse: txt(k.strasse), plz: txt(k.plz), ort: txt(k.ort) }];
      bleibt.push([`Anschrift ${adrText(k)}`, 'als weitere Adresse']); }
    return L; };
  const alt = nichtGewaehlt(kz), neu = [...nichtGewaehlt(kq), ...abweichend];
  merken('Vor dem Zusammenführen', alt); merken(`Aus ${kname(kq)}`, neu);
  for (const x of [...alt, ...neu]) bleibt.push([x, 'in der Notiz']);
  const nrn = (f.nrs || []).filter(x => !kz.nrs?.includes(x)); if (nrn.length) bleibt.push([`Kunden-Nr. ${nrn.join(', ')}`, 'als weitere Nummer']);
  if (Object.keys(f).length) B.op('kunde', ziel, f, 'Kunden zusammengeführt');
  B.angaben('', t.filter(x => x[0] === 'plus' && !x[1].startsWith('weitere Kunden-Nr.')));
  for (const [k, label] of FELDER.kunde) if (k in f && k !== 'nrs' && txt(kz[k])) B.zeile('anders', 'Gilt künftig', `${label} „${wertText(f[k]) || '–'}“`);
  for (const [was, wo] of bleibt) B.zeile('bleibt', 'Bleibt zusätzlich', was, wo);
  B.satz = `Aus zwei Kunden wird einer. Es bleibt ${kname(kz)}.`;
  const verschoben = { objekt: [], anlage: [], andere: [], klaerung: [] };
  for (const o of ctx.alle('objekt')) {   // Verbindungen kr_ (1.8.0): beide verbunden → Ziel behält seine Rolle; nur die Quelle → Rolle geht auf das Ziel über
    const vq = ST.kundenDesObjekts(o).find(v => v.kunde === quelle);
    if (!vq || !Object.keys(o).some(k => k.startsWith('kr_'))) continue;
    B.op('objekt', o.id, { ...ST.loesen(quelle), ...(ST.verbunden(o, ziel) ? {} : ST.verbindung(ziel, { rolle: vq.rolle, protokolle: vq.protokolle })) }, `Verbindung von ${kq.name} übernommen`);
    verschoben.objekt.push(o.id);
  }
  const auftraege = [];
  for (const art of KUNDE_VERWEISE) for (const x of ctx.alle(art)) {
    if (x.kunde !== quelle) continue;
    if (art === 'auftrag') auftraege.push(x.id);
    B.op(art, x.id, { kunde: ziel }, `von ${kq.name} übernommen`);
    (verschoben[art] || verschoben.andere).push(x.id);
  }
  const on = ctx.alle('objekt').filter(o => verschoben.objekt.includes(o.id)).map(o => `„${o.name || '–'}“`);
  const n = (L, ein, mehr) => L.length ? `${L.length} ${L.length === 1 ? ein : mehr}` : '';
  const rest = verschoben.andere.filter(id => !auftraege.includes(id));
  B.zeilen.unshift(['geht', 'Wird übertragen', [on.length && `${n(on, 'Objekt', 'Objekte')}: ${namen(on)}`, n(verschoben.anlage, 'Anlage', 'Anlagen'), n(auftraege, 'Auftrag', 'Aufträge'), n(rest, 'weiterer Eintrag', 'weitere Einträge')].filter(Boolean), on.length ? 'mit allen Prüfungen und Mängeln' : '']);
  B.op('kunde', quelle, { zusammengefuehrt: { in: ziel, datum: ctx.datum, von: ctx.von } }, `zusammengeführt in ${kz.name}`);
  B.zeile('weg', 'Wird ausgeblendet', `Kunde ${kname(kq)}`, 'wird nicht gelöscht');
  verschoben.klaerung = klaerungenUmhaengen(B, quelle, ziel, ctx, fallId);
  const nv = ctx.alle('stammvorschlag').filter(v => v.status === 'offen' && v.ziel === quelle).length;
  if (nv) B.zeile('vorher', 'Vorher entscheiden', `${nv === 1 ? '1 offener Änderungsvorschlag' : `${nv} offene Änderungsvorschläge`} zu ${kname(kq)}`, `${nv === 1 ? 'wird' : 'werden'} sonst nicht übernommen (Vorgänge › Änderungsvorschläge)`);
  B.zeile('achtung', 'Danach prüfen', `Benutzer, die nur ${kname(kq)} sehen dürfen, brauchen eine Freigabe für ${kname(kz)}`, 'Einstellungen › Benutzer & Rechte');
  return verschoben;
}
/** Ergebnis in eine vorhandene Anlage (und ihr Objekt/ihren Kunden) schreiben – nur Felder, die sich ändern */
function anlageZielOps(B, aid, erg, gruppen, ctx, { importiert = null, andere = null } = {}) {
  const a = ctx.hol(aid), o = a.objekt ? ctx.hol(a.objekt) : null, k = ctx.hol(a.kunde || ST.kundenDesObjekts(o)[0]?.kunde || '');
  if (gruppen.includes('anlage') && erg.anlage) {
    const { f, t } = feldDiff(anlageWerte(a), erg.anlage, FELDER.anlage), fa = {};
    for (const [key, v] of Object.entries(f)) {
      if (key === 'intervall') { const iv = zahl(v); fa.intervall = iv; const s = sollVon(iv); if (s) fa.soll = s; fa.start = null; }
      else if (key === 'zeit') fa.zeit = zahl(v);
      else if (key !== 'vertrag') fa[key] = v;
    }
    if ('vertrag' in f) {
      if (f.vertrag === OHNE_VERTRAG && a.vertrag !== OHNE_VERTRAG) Object.assign(fa, kuendigung(a, { datum: ctx.datum, datei: 'Klärungsliste', von: ctx.von }));
      else { fa.vertrag = f.vertrag; if (a.vertrag === OHNE_VERTRAG && !fa.soll) fa.soll = a.gekuendigt?.vorher?.soll || [true, true, true, true]; }
    }
    if (importiert) fa.importiert = { ...(a.importiert && typeof a.importiert === 'object' ? a.importiert : {}), zuletzt: importiert };
    if (Object.keys(fa).length) B.op('anlage', aid, fa, 'Klärung: Anlage zusammengeführt');
    if (t.length) B.angaben(`Anlage ${aname(a)}`, t); else B.zeile('bleibt', 'Bleibt gleich', `Anlage ${aname(a)}`);
    if ('vertrag' in fa && fa.vertrag === OHNE_VERTRAG) B.zeile('weg', 'Wird gekündigt', `Wartungsvertrag der Anlage ${aname(a)}`);
  }
  if (gruppen.includes('objekt') && erg.objekt && o) {
    const { f, t } = feldDiff(objektWerte(o), erg.objekt, FELDER.objekt);
    if (o.adresseVomKunden && ['strasse', 'plz', 'ort'].some(k => k in f)) f.adresseVomKunden = false;   // ausdrücklich gewählte Anschrift ist nicht mehr abgeleitet
    if (Object.keys(f).length) { B.op('objekt', o.id, f, 'Klärung: Objekt'); B.angaben(`Objekt „${o.name || '–'}“`, t); }
    const ab = adrBleibt(objektWerte(o), erg.objekt, andere?.objekt); if (ab) B.zeile('bleibt', 'Bleibt gleich', `Objekt: ${ab}`);
  }
  if (gruppen.includes('kunde') && erg.kunde && k) {
    const { f, t } = feldDiff(kundeWerte(k), erg.kunde, FELDER.kunde);
    if (Object.keys(f).length) { B.op('kunde', k.id, f, 'Klärung: Kunde'); B.angaben(`Kunde ${kname(k)}`, t); }
    const ab = adrBleibt(kundeWerte(k), erg.kunde, andere?.kunde); if (ab) B.zeile('bleibt', 'Bleibt gleich', `Kunde: ${ab}`);
  }
}
/** Runde 5 (I-1): eine Kunden-Nr., die die Datei mehrfach vergibt (import.kunde.nrsMehrfach) oder die im Bestand einem anderen Kunden gehört, übernimmt die
 *  Klärung nie – die Nr. bleibt wie beim Zielkunden (alt); Hinweis in „Das passiert“ */
function nrSchutz(werte, alt, kid, fall, ctx, B) {
  if (!werte) return;
  const mehr = new Set((fall.import?.kunde?.nrsMehrfach || []).map(n => txt(n).toLowerCase())), eigene = new Set(kNrs(alt).map(n => n.toLowerCase()));
  const fremd = n => { const x = txt(n).toLowerCase(); if (!x || eigene.has(x)) return false; return mehr.has(x) || ctx.alle('kunde').some(k => k.id !== kid && !k.zusammengefuehrt && kNrs(k).some(y => y.toLowerCase() === x)); };
  const weg = [];
  if (fremd(werte.nr)) { weg.push(werte.nr); werte.nr = txt(alt?.nr); }
  const nrs = Array.isArray(werte.nrs) ? werte.nrs : nrListe(werte.nrs || ''); werte.nrs = nrs.filter(n => { if (fremd(n)) { weg.push(n); return false; } return true; });
  if (weg.length) B.zeile('achtung', 'Nicht übernommen', `Kunden-Nr. ${[...new Set(weg)].join(', ')}`, 'gehört schon einem anderen Kunden oder steht mehrfach in der Datei');
}
/** Zeilen eines Import-Falls übernehmen (Änderungsliste wie beim Import, Kunde/Anlage fest entschieden) → Schreibvorgänge in B; Kunden- und
 *  Objektanschriften/-namen des Bestands werden dabei nie geändert (nur über die Feldwahl). → { neuKunde, anlagenNeu, fehler } */
function zeilenUebernehmen(B, fall, ctx, opt, neuerKunde = null) {
  let P;
  try { P = zeilenPlanen(fall, ctx, opt); } catch (e) { return { fehler: `Die Zeilen lassen sich nicht lesen: ${e.message}` }; }
  const fehlerZ = P.zeilen.filter(z => z.status === 'fehler');
  if (fehlerZ.length) return { fehler: fehlerZ.map(z => `Zeile ${z.zeile}: ${z.m.filter(([s]) => s === 'fehler').map(([, t]) => t).join(' ')}`).join(' ') };
  const aus = new Set();
  for (const z of P.zeilen) { for (const d of z.kdiff || []) aus.add(`${z.zeile}|kunde|${d.k}`); z.ob.forEach((ob, i) => { for (const d of ob.diff || []) if (d.k === 'oadr' || d.k === 'oname') aus.add(`${z.zeile}|${i}|${d.k}`); }); }
  const L = aenderungenAus(P, { aus: new Set(), rueckfragen: {}, kuendigen: new Set(), aenderungAus: aus },
    { hol: ctx.hol, alle: ctx.alle, uid: ctx.uid, datei: fall.quelle?.datei || 'Klärungsliste', datum: ctx.datum, zeit: ctx.zeit, von: ctx.von, typen: ctx.db?.typen || {}, darfTypen: !!ctx.darfTypen, eigenerTyp: ctx.eigenerTyp, protokoll: false });
  let neuKunde = '', anlagenNeu = 0;
  for (const o of L.ops) {
    let felder = o.felder;
    if (o.art === 'kunde' && o.op === 'neu') { neuKunde = o.id; if (neuerKunde) felder = { ...felder, ...neuerKunde, nrs: (neuerKunde.nrs || []).filter(x => x.toLowerCase() !== txt(neuerKunde.nr).toLowerCase()) }; }
    if (o.art === 'anlage' && o.op === 'neu') anlagenNeu++;
    B.op(o.art, o.id, felder, o.grund, o.op === 'neu');
    if (o.art === 'kunde' && o.op === 'neu' && neuerKunde) continue;   // steht schon als „Neuer Kunde … aus der Datei“ in der Zusammenfassung
    const alt = o.op === 'neu' ? {} : ctx.hol(o.id) || {};
    if (o.art === 'klaerung') { B.zeile('achtung', 'Noch zu klären', o.felder.grund || 'Zeilen dieses Falls', 'kommt als neuer Fall in die Klärungsliste'); continue; }
    if (o.op === 'neu') { B.zeile('plus', 'Wird angelegt', o.grund.replace(/^neue[rs]? /i, '')); continue; }
    B.zeile('anders', 'Wird geändert', [`${o.grund}:`, ...Object.keys(o.felder).filter(k => k !== 'importiert' && k !== 'gekuendigt' && k !== 'start').map(k => `${LABEL[k] || k} „${feldText(k, alt[k]) || '–'}“ → „${feldText(k, o.felder[k]) || '–'}“`)]);
  }
  for (const [id, v] of Object.entries(L.stand)) if (!(id in B.stand)) B.stand[id] = v;
  if (!L.ops.length) B.zeile('bleibt', 'Bleibt gleich', 'Alle Angaben aus der Datei sind schon vorhanden');
  return { neuKunde, anlagenNeu };
}

// ---------------------------------------------------------------- Entscheidung planen und ausführen
/**
 * Entscheidung planen (schreibt nichts) → { ok, ops, stand, zeilen („Das passiert“, folgen.js), texte (dasselbe als Text), ziel } | { ok: false, fehler, gesperrt? }
 * opt = { wahl (Feldwahl), links (gewählter Kandidat), richtung ('links'|'rechts': Zielseite bei zwei vorhandenen) }
 */
export function planen(fall, aktion, { wahl = {}, links = '', richtung = 'links' } = {}, ctx = {}) {
  if (!fall || !fall.id) return { ok: false, fehler: 'Klärungsfall nicht gefunden.' };
  if (!AKTIONEN.includes(aktion)) return { ok: false, fehler: 'Unbekannte Aktion.' };
  if (fall.status === 'erledigt') return { ok: false, fehler: 'Dieser Fall ist bereits entschieden.' };
  const S = seiten(fall, ctx, { links }), B = sammler(ctx), hol = ctx.hol;
  let ziel = '', was = '', fehler = '';
  const L = S.ids.links, R = S.ids.rechts;
  if (aktion === 'spaeter') { was = 'Später entscheiden (Fall bleibt offen)'; B.zeile('bleibt', 'Bleibt offen', 'Der Fall steht weiter in der Klärungsliste', 'an den Daten ändert sich nichts'); }
  else if (S.bestand) {
    const lId = S.art === 'kunde' ? L.kunde : L.anlage, rId = S.art === 'kunde' ? R.kunde : R.anlage;
    if (!lId || !rId) return { ok: false, fehler: 'Einer der beiden Datensätze ist nicht mehr vorhanden.' };
    if (aktion === 'zusammen') {
      let zs = richtung === 'rechts' ? 'rechts' : 'links';
      if (S.art === 'anlage') {
        const hl = historie(lId, ctx.alle, ctx.dateien, hol), hr = historie(rId, ctx.alle, ctx.dateien, hol);
        if (hl.length && hr.length) return { ok: false, gesperrt: true, fehler: `Zusammenführen nicht möglich: Beide Anlagen haben eine eigene Historie (links: ${hl.join(', ')}; rechts: ${hr.join(', ')}). Möglich sind „Beide behalten“ oder eine der beiden kündigen.` };
        if (hl.length) zs = 'links'; else if (hr.length) zs = 'rechts';
      }
      const zielId = zs === 'links' ? lId : rId, quellId = zs === 'links' ? rId : lId, erg = ergebnis(S, wahl, { ziel: zs });
      ziel = zielId;
      if (S.art === 'kunde') { kundenZusammenOps(B, zielId, quellId, erg.kunde, ctx, fall.id); was = `Zusammengeführt: ${kname(hol(quellId))} in ${kname(hol(zielId))}`; }
      else { anlageZielOps(B, zielId, erg, S.gruppen, ctx, { andere: zs === 'links' ? S.rechts : S.links }); quelleAnlage(B, quellId, zielId, ctx, fall.id); was = `Zusammengeführt: Anlage ${aname(hol(quellId))} in ${aname(hol(zielId))}`; }
    } else if (aktion === 'links' || aktion === 'rechts') {
      const behalten = aktion === 'links' ? lId : rId, weg = aktion === 'links' ? rId : lId;
      ziel = behalten;
      if (S.art === 'kunde') { ausblenden(B, weg, behalten, ctx, fall.id); was = `Nur ${aktion} behalten: ${kname(hol(behalten))}; ${kname(hol(weg))} ausgeblendet`; }
      else { kuendigen(B, hol(weg), ctx, 'Klärungsliste: nur die andere behalten'); was = `Nur ${aktion} behalten: Anlage ${aname(hol(behalten))}; ${aname(hol(weg))} gekündigt`; }
    } else { was = 'Beide behalten (verschiedene Datensätze)'; B.zeile('bleibt', 'Bleibt gleich', 'Beide Einträge bestehen weiter', 'werden nicht wieder als Doppel vorgeschlagen'); }
  } else if (S.art === 'kunde') {
    const kid = L.kunde, ik = S.rechts.kunde;
    if (aktion === 'zusammen') {
      if (!kid) return { ok: false, fehler: 'Der vorhandene Kunde ist nicht mehr vorhanden – bitte „Nur Import übernehmen“ oder „Beide behalten“ wählen.' };
      const erg = ergebnis(S, wahl); nrSchutz(erg.kunde, S.links.kunde, kid, fall, ctx, B);
      const { f, t } = feldDiff(S.links.kunde, erg.kunde, FELDER.kunde);
      if (Object.keys(f).length) { B.op('kunde', kid, f, 'Klärung: Kunde zusammengeführt'); B.angaben(`Kunde ${kname(hol(kid))}`, t); }
      else B.zeile('bleibt', 'Bleibt gleich', `Kunde ${kname(hol(kid))}`);
      const ab = adrBleibt(S.links.kunde, erg.kunde, ik); if (ab) B.zeile('bleibt', 'Bleibt gleich', ab);
      const r = zeilenUebernehmen(B, fall, ctx, { kundeFest: kid }); if (r.fehler) fehler = r.fehler;
      ziel = kid; was = `Zusammengeführt mit ${kname(hol(kid))}`;
    } else if (aktion === 'links') { was = 'Nur vorhanden behalten – importierte Daten verworfen'; B.zeile('weg', 'Wird verworfen', 'Angaben aus der Datei', 'die vorhandenen Daten bleiben unverändert'); ziel = kid || ''; }
    else {
      // („Nur Import übernehmen“ ersetzt den vorhandenen Kunden – dessen Nr. darf der neue tragen; „Beide behalten“: nie eine Nr. eines anderen Kunden)
      // Abschluss 1.6.0 (Punkt 1c): bei einer früheren Entscheidung dieses Falls („Beide behalten“/„Nur Import übernehmen“) angelegter Kunde – die Zeilen gehen an ihn, kein weiterer Kunde
      const rz = (x => x && !x.zusammengefuehrt && !x.ausgeblendet ? x.id : '')(fall.realisiert && hol(fall.realisiert));
      if (rz) {
        const r = zeilenUebernehmen(B, fall, ctx, { kundeFest: rz }); if (r.fehler) fehler = r.fehler;
        ziel = rz;
        B.zeilen.unshift(['geht', 'Wird zugeordnet', `Angaben aus der Datei zu Kunde ${kname(hol(rz))}`, 'er wurde bei einer früheren Entscheidung schon angelegt']);
        if (aktion === 'rechts' && kid && kid !== rz && !hol(kid).ausgeblendet && !fehler) ausblenden(B, kid, rz, ctx, fall.id);
        was = aktion === 'rechts' ? `Nur Import übernommen: Kunde ${kname(hol(rz))} (früher angelegt)${kid && kid !== rz ? `; ${kname(hol(kid))} ausgeblendet` : ''}` : `Beide behalten: Kunde ${kname(hol(rz))} (früher angelegt)`;
      } else {
      const ikS = { ...ik, nrs: [...kNrs({ nrs: ik.nrs })] }; nrSchutz(ikS, { nr: '', nrs: [] }, aktion === 'rechts' ? kid : '', fall, ctx, B);
      const r = zeilenUebernehmen(B, fall, ctx, { kundeFest: 'neu', name: ik.name }, ikS);
      if (r.fehler) fehler = r.fehler; else if (!r.neuKunde) fehler = 'Aus den Zeilen entsteht kein neuer Kunde (keine Anlage zum Anlegen).';
      ziel = r.neuKunde || '';
      B.zeilen.unshift(['plus', 'Wird angelegt', `Kunde ${kname(ik)}`, adrText(ik) || 'ohne Anschrift']);
      if (aktion === 'rechts' && kid && !fehler) ausblenden(B, kid, r.neuKunde, ctx, fall.id);
      was = aktion === 'rechts' ? `Nur Import übernommen: neuer Kunde ${kname(ik)}${kid ? `; ${kname(hol(kid))} ausgeblendet` : ''}` : `Beide behalten: neuer Kunde ${kname(ik)}`;
      }
    }
  } else {
    const aid = L.anlage;
    if (aktion === 'zusammen') {
      if (!aid) return { ok: false, fehler: 'Die vorhandene Anlage ist nicht mehr vorhanden – bitte „Nur Import übernehmen“ oder „Beide behalten“ wählen.' };
      const erg = ergebnis(S, wahl), an = fall.import?.anlage || {};
      anlageZielOps(B, aid, erg, S.gruppen, ctx, { importiert: { datei: fall.quelle?.datei || '', datum: ctx.datum, zeile: an.zeile ?? fall.zeilen?.[0] ?? null }, andere: S.rechts });
      ziel = aid; was = `Zusammengeführt mit Anlage ${aname(hol(aid))}`;
    } else if (aktion === 'links') { was = 'Nur vorhanden behalten – importierte Anlage verworfen'; B.zeile('weg', 'Wird verworfen', 'Anlage aus der Datei', 'die vorhandenen Daten bleiben unverändert'); ziel = aid || ''; }
    else {
      const kf = S.kid || 'neu';
      if (!S.kid) B.zeile('plus', 'Wird angelegt', `Kunde ${kname(S.rechts.kunde)}`);
      const r = zeilenUebernehmen(B, fall, ctx, { kundeFest: kf, nurAnlage: true });
      if (r.fehler) fehler = r.fehler; else if (!r.anlagenNeu) fehler = 'Die Anlage aus der Datei lässt sich nicht anlegen (Anlagentyp unbekannt oder ausgelassen).';
      const neu = B.liste().find(o => o.art === 'anlage' && o.op === 'neu');
      ziel = neu?.id || '';
      if (aktion === 'rechts' && aid && !fehler) kuendigen(B, hol(aid), ctx, 'Klärungsliste: nur Import übernommen');
      was = aktion === 'rechts' ? `Nur Import übernommen: neue Anlage${aid ? `; ${aname(hol(aid))} gekündigt` : ''}` : 'Beide behalten: zusätzliche Anlage aus der Datei angelegt';
    }
  }
  if (fehler) return { ok: false, fehler };
  // Fall: Verlauf (wer, wann, was) und Status
  B.braucht(fall.id);
  const eintrag = { datum: ctx.zeit || ctx.datum, von: ctx.von || '', was, aktion };
  B.op('klaerung', fall.id, aktion === 'spaeter' ? { verlauf: [...(fall.verlauf || []), eintrag] }
    : { status: 'erledigt', entscheidung: { aktion, datum: ctx.zeit || ctx.datum, von: ctx.von || '', ziel, text: was }, verlauf: [...(fall.verlauf || []), eintrag],
      ...(!S.bestand && S.art === 'kunde' && (aktion === 'beide' || aktion === 'rechts') && ziel ? { realisiert: ziel } : {}) }, `Klärungsfall: ${was}`);   // Punkt 1c: angelegter Kunde gemerkt
  return { ok: true, ops: B.liste(), stand: B.stand, satz: B.satz || '', zeilen: B.zeilen, texte: B.texte, ziel, was };
}
/** zusammengeführte (historienlose) Anlage bleibt erhalten: ehemalig + zusammengefuehrt { in, datum, von } */
function quelleAnlage(B, quellId, zielId, ctx, fallId) {
  const q = ctx.hol(quellId), z = ctx.hol(zielId);
  B.op('anlage', quellId, { ehemalig: true, zusammengefuehrt: { in: zielId, datum: ctx.datum, von: ctx.von } }, `zusammengeführt in ${z.bez || zielId}`);
  B.zeile('weg', 'Wird ausgeblendet', `Anlage ${aname(q)}`, 'gilt als ehemalig, wird nicht gelöscht');
  return klaerungenUmhaengen(B, quellId, zielId, ctx, fallId);
}
/** Entscheidung ausführen: planen und ganz oder gar nicht schreiben → { ok, texte, zahlen, ziel } | { ok: false, fehler } */
export function entscheiden(fall, aktion, opt, speicher, ctx = {}) {
  const c = { ...ctx, hol: speicher.hol, alle: speicher.alle };
  const P = planen(fall, aktion, opt, c); if (!P.ok) return P;
  const r = anwenden(P.ops, speicher, { stand: P.stand });
  return r.ok ? { ok: true, texte: P.texte, zahlen: r.zahlen, ziel: P.ziel, was: P.was } : r;
}

// ---------------------------------------------------------------- Zusammenführen (einzeln aufrufbar)
/** Zusammenführen zweier vorhandener Kunden planen (schreibt nichts; Vorschau der Kundenseite) → { ok, ops, stand, texte, verschoben } | { ok: false, fehler }.
 *  Feldwahl: 'links' = bleibender Kunde, 'rechts' = der andere. Ein offener Fall zu genau diesem Paar wird mit entschieden. */
export function planenKunden(zielId, quellId, felderWahl, ctx = {}) {
  const kz = ctx.hol(zielId), kq = ctx.hol(quellId);
  if (!kz || !kq || zielId === quellId) return { ok: false, fehler: 'Zwei verschiedene vorhandene Kunden wählen.' };
  if (kz.zusammengefuehrt || kq.zusammengefuehrt) return { ok: false, fehler: `${kname(kz.zusammengefuehrt ? kz : kq)} wurde schon mit einem anderen Kunden zusammengeführt.` };
  if (kz.ausgeblendet) return { ok: false, fehler: `${kname(kz)} ist ausgeblendet und kann nicht der bleibende Kunde sein.` };
  const S = seiten({ art: 'kunde', bestand: true, kandidaten: [zielId, quellId] }, ctx), B = sammler(ctx); B.braucht(zielId); B.braucht(quellId);
  const paar = ctx.alle('klaerung').filter(k => k.bestand && k.art === 'kunde' && k.status !== 'erledigt' && (k.kandidaten || []).length === 2 && k.kandidaten.includes(zielId) && k.kandidaten.includes(quellId))[0];
  const verschoben = kundenZusammenOps(B, zielId, quellId, ergebnis(S, felderWahl || {}).kunde, ctx, paar?.id || null);
  if (paar) {
    const was = `Zusammengeführt: ${kname(kq)} in ${kname(kz)}`, datum = ctx.zeit || ctx.datum, von = ctx.von || '';
    B.op('klaerung', paar.id, { status: 'erledigt', entscheidung: { aktion: 'zusammen', datum, von, ziel: zielId, text: was }, verlauf: [...(paar.verlauf || []), { datum, von, was, aktion: 'zusammen' }] }, `Klärungsfall: ${was}`);
    B.zeile('ok', 'Wird erledigt', 'Klärungsfall zu diesen beiden Kunden');
  }
  return { ok: true, ops: B.liste(), stand: B.stand, satz: B.satz || '', zeilen: B.zeilen, texte: B.texte, verschoben };
}
/** Zwei vorhandene Kunden zusammenführen und schreiben → { ok, verschoben: {objekt, anlage, andere, klaerung}, texte } | { ok: false, fehler } */
export function zusammenfuehrenKunden(zielId, quellId, felderWahl, speicher, ctx = {}) {
  const P = planenKunden(zielId, quellId, felderWahl, { ...ctx, hol: speicher.hol, alle: speicher.alle }); if (!P.ok) return P;
  const r = anwenden(P.ops, speicher, { stand: P.stand });
  return r.ok ? { ok: true, verschoben: P.verschoben, texte: P.texte, zahlen: r.zahlen } : r;
}
/** Anlage zusammenführen: importDaten = { quelle: Anlagen-ID } (zweite vorhandene) oder { kunde, objekt, anlage } (Werte aus einem Import).
 *  Eine vorhandene Anlage mit Historie wird nie in eine andere zusammengeführt; haben beide Historie, wird verweigert. */
export function zusammenfuehrenAnlage(zielId, importDaten, felderWahl, speicher, ctx = {}) {
  const c = { ...ctx, hol: speicher.hol, alle: speicher.alle }, B = sammler(c);
  if (!c.hol(zielId)) return { ok: false, fehler: 'Anlage nicht gefunden.' };
  if (importDaten?.quelle) {
    const q = importDaten.quelle; if (!c.hol(q) || q === zielId) return { ok: false, fehler: 'Zwei verschiedene vorhandene Anlagen wählen.' };
    const hq = historie(q, c.alle, c.dateien, c.hol), hz = historie(zielId, c.alle, c.dateien, c.hol);
    if (hq.length && hz.length) return { ok: false, gesperrt: true, fehler: `Zusammenführen nicht möglich: Beide Anlagen haben eine eigene Historie (${hz.join(', ')} · ${hq.join(', ')}).` };
    if (hq.length) return { ok: false, gesperrt: true, fehler: `Die Anlage mit Historie (${hq.join(', ')}) wird nicht in eine andere zusammengeführt – umgekehrt zusammenführen.` };
    const S = seiten({ art: 'anlage', bestand: true, kandidaten: [zielId, q] }, c);
    anlageZielOps(B, zielId, ergebnis(S, felderWahl || {}), S.gruppen, c, { andere: S.rechts });
    quelleAnlage(B, q, zielId, c, null);
  } else {
    const ids = idsVon('anlage', zielId, c.hol), S = { gruppen: ['kunde', 'objekt', 'anlage'], links: werteVon(ids, c.hol), rechts: { kunde: importDaten?.kunde || {}, objekt: importDaten?.objekt || {}, anlage: importDaten?.anlage || {} } };
    const ik = kNrs(importDaten?.kunde).map(x => x.toLowerCase());   // Importdaten einer anderen Firma (keine gemeinsame Kunden-Nr.): Kundengruppe nur bei ausdrücklicher Wahl
    S.kundeVerschieden = !!importDaten?.kunde && Object.keys(importDaten.kunde).length > 0 && !kNrs(S.links.kunde).some(n => ik.includes(n.toLowerCase()));
    S.zeilen = S.gruppen.flatMap(g => FELDER[g].map(([f, label, adr]) => ({ key: `${g}.${f}`, gruppe: g, feld: f, label, adr: !!adr, links: S.links[g][f] ?? '', rechts: S.rechts[g][f] ?? '' })));
    anlageZielOps(B, zielId, ergebnis(S, felderWahl || {}), S.gruppen, c, { andere: S.rechts, importiert: importDaten?.importiert || null });
  }
  const r = anwenden(B.liste(), speicher, { stand: B.stand });
  return r.ok ? { ok: true, zeilen: B.zeilen, texte: B.texte, zahlen: r.zahlen } : r;
}

// ---------------------------------------------------------------- Mögliche Doppel im Bestand (Spec 4.5): Regeln der Tabellen 4.3/4.4
const adrN = x => adresse(x?.strasse, x?.plz, x?.ort);
const adrLeer = x => !txt(x?.strasse) && !txt(x?.plz) && !txt(x?.ort);
/** Kundenpaar nach Tabelle 4.3 → Grund eines Klärungsfalls oder null (verschiedene Firmen) */
function kundenPaar(a, b) {
  const na = kNrs(a).map(x => x.toLowerCase()), nb = kNrs(b).map(x => x.toLowerCase()), gemeinsam = na.some(x => nb.includes(x));
  const nv = nameVergleich(a.name, b.name), av = adrLeer(a) || adrLeer(b) ? 'ergaenzbar' : adrVergleich(adrN(a), adrN(b));
  if (gemeinsam) return nv.stufe === 'verschieden' ? 'gleiche Kunden-Nr., anderer Name' : av === 'widerspruch' ? 'gleiche Kunden-Nr., Anschrift weicht ab' : 'gleiche Kunden-Nr.';
  if (nv.stufe === 'verschieden') return null;
  if (av === 'widerspruch') return na.length && nb.length ? null : `${nv.stufe === 'gleich' ? 'gleicher' : 'ähnlicher'} Name, Anschrift weicht ab`;
  if (nv.stufe === 'gleich') return av === 'gleich' ? 'gleicher Name und Anschrift' : 'gleicher Name, Anschrift nicht belegt';
  return 'ähnlicher Name';
}
/** Kunden, die vermutlich derselbe sind wie kid (nur Vorschlag für die Auswahl von Hand) → Map(Kennung → Grund) */
export function aehnlicheKunden(kid, kunden) {
  const k = (kunden || []).find(x => x.id === kid), M = new Map(); if (!k) return M;
  for (const x of kunden) { if (x.id === kid || x.zusammengefuehrt || x.ausgeblendet || !txt(x.name)) continue; const g = kundenPaar(k, x); if (g) M.set(x.id, g); }
  return M;
}
/** Anlagenpaar innerhalb eines Kunden nach Tabelle 4.4 → Grund oder null. Zwei verschiedene echte Anlagennummern gelten als verschiedene Anlagen. */
function anlagenPaar(a, b, oa, ob) {
  const av = anrVergleich(a.anr, b.anr), tg = (a.typ || '') === (b.typ || '');
  if (av === 'gleich') return tg ? 'gleiche Anlagennummer' : 'gleiche Anlagennummer, anderer Typ';
  if (av === 'aehnlich') return tg ? 'Anlagennummer ähnlich' : null;
  if (av === 'leer' && tg && (a.objekt === b.objekt || bezVergleich(oa?.name || '', ob?.name || '').stufe !== 'verschieden')) return 'gleicher Typ im selben Objekt, Anlagennummer fehlt';
  return null;
}
/**
 * Mögliche Doppel im Bestand (rein): bestand = { kunden, objekte, anlagen, klaerungen } → [{ schluessel, art, grund, kandidaten: [links, rechts] }].
 * Kunden: Paare über gleiche Kunden-Nr., ähnliche Schreibweise (schnelle Paarsuche aehnlichePaare) und seltene gemeinsame Wörter, entschieden nach Tabelle 4.3;
 * Anlagen: innerhalb eines Kunden nach Tabelle 4.4. Übersprungen: zusammengeführte Kunden/Anlagen, ehemalige Anlagen, Paare mit vorhandenem Fall (auch erledigt).
 */
export function doppelSuchen(bestand) {
  const vorhanden = new Set((bestand.klaerungen || []).map(k => k.schluessel).filter(Boolean)), out = [];
  for (const k of bestand.klaerungen || []) {   // entschiedene Fälle: jedes Paar aus Kandidaten und Ziel gilt als schon geklärt (z. B. „Beide behalten“ beim Import)
    if (k.status !== 'erledigt') continue;
    const ids = [...new Set([...(k.kandidaten || []), k.entscheidung?.ziel].filter(Boolean))].sort();
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) for (const art of ['kunde', 'anlage']) vorhanden.add(`bestand|${art}|${ids[i]}|${ids[j]}`);
  }
  const K = (bestand.kunden || []).filter(k => !k.zusammengefuehrt && !k.ausgeblendet && txt(k.name)), n = K.length, paare = new Set();
  const add = (i, j) => { if (i !== j) paare.add(Math.min(i, j) * n + Math.max(i, j)); };
  const gruppe = (m, key, i) => { if (!key) return; if (!m.has(key)) m.set(key, []); m.get(key).push(i); };
  const nrIdx = new Map(), wIdx = new Map(), NS = K.map(k => nameSchluessel(k.name));
  K.forEach((k, i) => { for (const x of kNrs(k)) gruppe(nrIdx, x.toLowerCase(), i); for (const w of new Set(NS[i].woerter)) if (w.length >= 3) gruppe(wIdx, w, i); });
  const allePaare = (L, max) => { if (L.length > max) return; for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) add(L[x], L[y]); };
  for (const L of nrIdx.values()) allePaare(L, 50);
  for (const L of wIdx.values()) allePaare(L, 25);   // seltene Wörter: Teilmenge/Wortmenge („ABC Gebäudetechnik“ ⊂ „ABC Gebäudetechnik GmbH“)
  for (const [i, j] of aehnlichePaare(NS.map(s => s.woerter.join('')))) add(i, j);
  for (const p of [...paare].sort((x, y) => x - y)) {
    const i = Math.floor(p / n), j = p % n, a = K[i], b = K[j], grund = kundenPaar(a, b);
    if (!grund) continue;
    const schluessel = `bestand|kunde|${[a.id, b.id].sort().join('|')}`;
    if (!vorhanden.has(schluessel)) { vorhanden.add(schluessel); out.push({ schluessel, art: 'kunde', grund, kandidaten: [a.id, b.id] }); }
  }
  const O = new Map((bestand.objekte || []).map(o => [o.id, o])), aktiv = new Set(K.map(k => k.id)), proK = new Map();
  for (const a of bestand.anlagen || []) {
    if (a.ehemalig || a.zusammengefuehrt) continue;
    const kid = a.kunde || ST.kundenDesObjekts(O.get(a.objekt))[0]?.kunde; if (!kid || !aktiv.has(kid)) continue;
    if (!proK.has(kid)) proK.set(kid, []); proK.get(kid).push(a);
  }
  for (const L of proK.values()) for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) {
    const a = L[x], b = L[y], grund = anlagenPaar(a, b, O.get(a.objekt), O.get(b.objekt)); if (!grund) continue;
    const schluessel = `bestand|anlage|${[a.id, b.id].sort().join('|')}`;
    if (!vorhanden.has(schluessel)) { vorhanden.add(schluessel); out.push({ schluessel, art: 'anlage', grund, kandidaten: [a.id, b.id] }); }
  }
  return out;
}
/** Gefundene Doppel als neue Klärungsfälle (Schreibvorgänge für anwenden) */
export function doppelOps(gefunden, ctx) {
  return gefunden.map(d => {
    let id = klId(d.schluessel); const belegt = ctx.hol(id); if (belegt && belegt.schluessel !== d.schluessel) id = ctx.uid('klaerung');
    return { op: 'neu', art: 'klaerung', id, grund: `Klärungsfall „${d.grund}“ (Bestand)`, zaehlt: { klaerungenNeu: 1 },
      felder: { schluessel: d.schluessel, quelle: { art: 'bestand', datei: '', datum: ctx.datum, zeile: null, von: ctx.von }, art: d.art, bestand: true, grund: d.grund, zeilen: [], import: null,
        kandidaten: [...d.kandidaten], status: 'offen', entscheidung: null, verlauf: [{ datum: ctx.zeit || ctx.datum, von: ctx.von, was: 'angelegt über „Mögliche Doppel suchen“' }] } };
  });
}
