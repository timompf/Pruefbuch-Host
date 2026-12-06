// Anlagenerkennung nach Tabelle 4.4 der Spec (rein, ohne Oberfläche, in Node testbar): je Anlage einer Zeile gegen die Anlagen des
// (sicher) erkannten Kunden. Merkmale: Anlagennummer (ANr), Typkennung, Objekt (Bezeichnung + Standort), Bezeichnung.
// Im Zweifel Klärungsfall – eine falsche Zuordnung wiegt schwerer als ein vorübergehendes Doppel.
import { anrVergleich, bezVergleich, adrVergleich, adresse, typAus } from './abgleich.js';

const alnum = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^0-9a-z]/g, '');
/** Anlagennummer für Gleichheit (wie anrVergleich 'gleich'): ohne Leerzeichen, klein */
export const anrRein = s => String(s ?? '').replace(/\s+/g, '').toLowerCase();
const adrV = (a, b) => adrVergleich(adresse(a?.strasse, a?.plz, a?.ort), adresse(b?.strasse, b?.plz, b?.ort));
const typOk = (a, ob) => !a.typ || a.typ === ob.typ;   // Bestandsanlage ohne Typ widerspricht nicht
const zuo = (stufe, kand = [], grund = '', erkanntUeber = '', extra = {}) => ({ stufe, kandidaten: kand.map(a => a.id).sort(), grund, erkanntUeber, hinweise: [], ...extra });

/**
 * Z: Zeilen nach der Kundenerkennung (z.kunde, z.kundeDb, z.gk, z.w.bez, z.stand, z.objAdr, z.ob[{typ, typText, anr}]).
 * dbA: Bestandsanlagen mit `_o` (Objekt) und `_kunde`. typen/extra: Anlagentypen und Importvorlagen (Typ-Aliasse).
 * Setzt je Anlage `ob.zuordnung = { stufe: 'sicher'|'klaerung'|'neu', dbId?, kandidaten, grund, erkanntUeber, hinweise }`, bei „sicher“
 * `ob.dbId` (und `ob.perAnr` bei Erkennung über die ANr), bei derselben Anlage ein zweites Mal in der Datei `ob.doppelt = <Zeile>`.
 * Zeilen eines Kunden-Klärungsfalls bleiben Teil dieses Falls (stufe 'klaerung', grund 'Kunde in Klärung'), nichts wird zugeordnet.
 * Reihenfolge der Zeilen ändert das Ergebnis nicht: erst alle Treffer über die ANr, dann Objekt + Typ; passt eine Bestandsanlage zu
 * Anlagen aus mehreren Zeilen, wird keine zugeordnet (Klärungsfall). Liefert { benutzt: Map(Anlage-ID → Zeile) }.
 */
export function anlagenErkennen(Z, dbA, { typen = {}, extra = {} } = {}) {
  const proK = new Map(); for (const a of dbA) { if (!proK.has(a._kunde)) proK.set(a._kunde, []); proK.get(a._kunde).push(a); }
  const benutzt = new Map(), offen = [], erst = new Map(), kopien = [];
  for (const z of Z) z.ob.forEach(ob => {
    if (z.kunde?.stufe === 'klaerung') { ob.zuordnung = zuo('klaerung', [], 'Kunde in Klärung'); return; }
    // dieselbe Anlage (gleicher Kunde, gleiches Objekt, gleicher Typ, gleiche/keine ANr, Standort ohne Widerspruch) ein zweites Mal → einmal
    const id = `${z.gk}|${alnum(z.w.bez)}|${ob.typ}|${anrRein(ob.anr)}`, f = erst.get(id);
    if (f && adrV(z.objAdr, f.z.objAdr) !== 'widerspruch') { ob.doppelt = f.z.zeile; kopien.push([ob, f.ob]); return; }
    if (!f) erst.set(id, { z, ob });
    if (!z.kundeDb) { ob.zuordnung = zuo('neu'); return; }   // neuer Kunde: alle Anlagen neu
    offen.push({ z, ob, E: proK.get(z.kundeDb) || [] });
  });
  // Objekt: Bezeichnung gleich/ähnlich (Wörterbuch, Ortsabkürzungen); Standort-Widerspruch macht ein ähnliches Objekt verschieden und ein
  // gleichnamiges nur dann, wenn ein anderes Objekt des Kunden mit passender Bezeichnung zum Standort passt (sonst Hinweis „Anschrift bleibt“)
  const oCache = new Map();
  const objStufe = (x, a) => {
    const k = `${x.z.zeile}|${a.objekt}`; if (oCache.has(k)) return oCache.get(k);
    const bv = o => bezVergleich(x.z.w.bez, o.name || '').stufe;
    let s = bv(a._o);
    if (s !== 'verschieden' && x.z.stand && adrV(x.z.stand, a._o) === 'widerspruch')
      s = s === 'aehnlich' || x.E.some(b => b.objekt !== a.objekt && bv(b._o) !== 'verschieden' && adrV(x.z.stand, b._o) !== 'widerspruch') ? 'verschieden' : s;
    oCache.set(k, s); return s;
  };
  const klaerung = (x, grund, kand) => { x.ob.zuordnung = zuo('klaerung', kand, grund); };
  const typWoerter = a => String(a.bez || '').split(/[\s,;/]+/).filter(t => t && !/^\d+$/.test(t) && typAus(t, typen, extra)?.key === a.typ);
  // Vorschläge zuteilen: eine Bestandsanlage nur, wenn genau eine Zeile (Anlage) sie vorschlägt
  const zuteilen = (L, perAnr) => {
    const je = new Map(); for (const x of L) { const k = x.vorschlag.a.id; if (!je.has(k)) je.set(k, []); je.get(k).push(x); }
    for (const [aid, xs] of je) {
      if (xs.length > 1) { for (const x of xs) klaerung(x, 'mehrere Zeilen zu einer Anlage', [x.vorschlag.a]); continue; }
      const [x] = xs, { a, ueber, grund } = x.vorschlag;
      x.ob.zuordnung = zuo('sicher', [a], grund, ueber, { dbId: aid }); x.ob.dbId = aid; x.ob.perAnr = perAnr; benutzt.set(aid, x.z.zeile);
      if (x.ob.typText && a.typ === x.ob.typ) {   // Typ über Synonym/Abkürzung: Hinweis, wenn weder Typname noch Typwort der Bezeichnung
        const tw = typWoerter(a), d = [typen[a.typ]?.name, ...tw].map(alnum).filter(Boolean);
        if (d.length && !d.includes(alnum(x.ob.typText))) { x.ob.zuordnung.hinweise.push('Typbezeichnung anders geschrieben'); x.ob.zuordnung.typBestand = tw[0] || typen[a.typ]?.name || a.typ; }
      }
    }
  };
  const unentschieden = () => offen.filter(x => !x.ob.zuordnung);
  // 1a. ANr gleich, Typ gleich, Objekt gleich/ähnlich → sicher (bei mehreren: gleiches Objekt vor ähnlichem, sonst Klärungsfall)
  const v1 = [];
  for (const x of offen) {
    if (!x.ob.anr) continue;
    const passt = x.E.filter(a => anrVergleich(a.anr, x.ob.anr) === 'gleich' && typOk(a, x.ob) && objStufe(x, a) !== 'verschieden');
    if (!passt.length) continue;
    const g = passt.filter(a => objStufe(x, a) === 'gleich'), w = g.length === 1 ? g[0] : !g.length && passt.length === 1 ? passt[0] : null;
    if (!w) { klaerung(x, 'mehrere mögliche Anlagen', passt); continue; }
    const ae = objStufe(x, w) === 'aehnlich';
    x.vorschlag = { a: w, grund: 'Anlagennummer', ueber: `Anlagennummer, Typ und Objekt${ae ? ' (Objekt ähnlich geschrieben)' : ''}` }; v1.push(x);
  }
  zuteilen(v1, true);
  // 1b. ANr gleich, Typ verschieden, Objekt gleich/ähnlich → Klärungsfall „gleiche Anlagennummer, anderer Typ“
  for (const x of unentschieden()) {
    if (!x.ob.anr) continue;
    const k = x.E.filter(a => !benutzt.has(a.id) && anrVergleich(a.anr, x.ob.anr) === 'gleich' && !typOk(a, x.ob) && objStufe(x, a) !== 'verschieden');
    if (k.length) klaerung(x, 'gleiche Anlagennummer, anderer Typ', k);
  }
  // 2. Objekt + Typ (ANr gleich bei anderem Objekt/Kunden ist keine Zuordnung, sondern eine Rückfrage in der Planung)
  const v2 = [];
  for (const x of unentschieden()) {
    const C = x.E.filter(a => !benutzt.has(a.id) && typOk(a, x.ob)), Kg = C.filter(a => objStufe(x, a) === 'gleich'), Ka = C.filter(a => objStufe(x, a) === 'aehnlich');
    const vor = (a, ueber) => { x.vorschlag = { a, grund: 'Objekt und Typ', ueber }; v2.push(x); };
    if (!x.ob.anr) {   // keine ANr: genau eine solche Anlage im gleichen Objekt → sicher; mehrere → Auswahl; nur ähnliches Objekt → Klärungsfall
      if (Kg.length === 1) vor(Kg[0], 'Objekt und Typ');
      else if (Kg.length > 1) klaerung(x, 'mehrere mögliche Anlagen', Kg);
      else if (Ka.length) klaerung(x, 'Objekt ähnlich', Ka);
      continue;
    }
    const rel = a => anrVergleich(a.anr, x.ob.anr);
    const aeh = [...Kg, ...Ka].filter(a => rel(a) === 'aehnlich');   // „01001“ ↔ „1001“: nie allein sicher
    if (aeh.length) { klaerung(x, 'Anlagennummer ähnlich', aeh); continue; }
    const Lg = Kg.filter(a => rel(a) === 'leer'), Vg = Kg.filter(a => rel(a) === 'verschieden'), La = Ka.filter(a => rel(a) === 'leer');
    if (Lg.length === 1 && !Vg.length) vor(Lg[0], 'Objekt und Typ (Anlagennummer ergänzt)');
    else if (Lg.length) klaerung(x, 'mehrere mögliche Anlagen', [...Lg, ...Vg]);
    else if (Vg.length) klaerung(x, 'neue Anlagennummer?', Vg);
    else if (La.length) klaerung(x, 'Objekt ähnlich', La);
  }
  zuteilen(v2, false);
  for (const x of offen) if (!x.ob.zuordnung) x.ob.zuordnung = zuo('neu');
  for (const [ob, f] of kopien) ob.zuordnung = { ...f.zuordnung, kandidaten: [...f.zuordnung.kandidaten], hinweise: [...f.zuordnung.hinweise] };
  return { benutzt };
}
