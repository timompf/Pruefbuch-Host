// Anlagenerkennung nach Tabelle 4.4 der Spec (rein, ohne Oberfläche, in Node testbar): je Anlage einer Zeile gegen die Anlagen des
// (sicher) erkannten Kunden. Merkmale: Anlagennummer (ANr), Typkennung, Objekt (Bezeichnung + Standort), Bezeichnung.
// Im Zweifel Klärungsfall – eine falsche Zuordnung wiegt schwerer als ein vorübergehendes Doppel.
import { anrVergleich, bezVergleich, bezStrikt, adrVergleich, adresse, typAus } from './abgleich.js';

const alnum = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^0-9a-z]/g, '');
/** Anlagennummer für Gleichheit (wie anrVergleich 'gleich'): ohne Leerzeichen, klein */
export const anrRein = s => String(s ?? '').replace(/\s+/g, '').toLowerCase();
const adrV = (a, b) => adrVergleich(adresse(a?.strasse, a?.plz, a?.ort), adresse(b?.strasse, b?.plz, b?.ort));
const adrKey = a => a ? `${a.strasse}|${a.plz}|${a.ort}` : '';
const typOk = (a, ob) => !a.typ || a.typ === ob.typ;   // Bestandsanlage ohne Typ widerspricht nicht
const zuo = (stufe, kand = [], grund = '', erkanntUeber = '', extra = {}) => ({ stufe, kandidaten: [...new Set(kand.map(a => a.id))].sort(), grund, erkanntUeber, hinweise: [], ...extra });
const mehr = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
/** Datenfelder einer Zeile (Techniker, Vertrag, Intervall, Zeit, Fabrikat, Zentrale); zwei Zeilen widersprechen sich, wenn ein Feld auf beiden Seiten befüllt und verschieden ist
 *  (Runde 3, D3: dann keine „doppelte Zeile“, sondern zwei Anlagen oder unklare Daten → Klärungsfall) */
const DATEN = [z => z.techniker, z => z.vertrag, z => z.intervall, z => z.zeit, z => z.w?.her, z => z.w?.typ];
const dw = v => String(v ?? '').trim().toLowerCase();
/** Runde 5 (C-1): Fingerabdruck des normalisierten Zeileninhalts (alle gelesenen Felder, ohne Zeilennummer) – gespeichert in importiert.fp */
export const zeilenFp = z => { const s = Object.keys(z.roh || {}).sort().map(k => `${k}=${String(z.roh[k] ?? '').replace(/\s+/g, ' ').trim().toLowerCase()}`).join('\u0001'); let a = 0x811c9dc5, b = 0x5bd1e995; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; } return a.toString(36) + b.toString(36); };
export const datenFp = z => DATEN.map(f => dw(f(z))).join('/');
export const datenWiderspruch = (a, b) => DATEN.some(f => { const x = dw(f(a)), y = dw(f(b)); return x && y && x !== y; });

/**
 * Z: Zeilen nach der Kundenerkennung (z.kunde, z.kundeDb, z.gk, z.w.bez, z.stand, z.objAdr, z.ob[{typ, typText, anr}]).
 * dbA: Bestandsanlagen mit `_o` (Objekt) und `_kunde`. typen/extra: Anlagentypen und Importvorlagen (Typ-Aliasse).
 * Setzt je Anlage `ob.zuordnung = { stufe: 'sicher'|'klaerung'|'neu', dbId?, kandidaten, grund, erkanntUeber, hinweise, typBestand?, anrAnderswo? }`,
 * bei „sicher“ `ob.dbId` (und `ob.perAnr` bei Erkennung über die ANr), bei derselben Anlage ein zweites Mal in der Datei `ob.doppelt = <Zeile>`.
 * `anrAnderswo`: die Anlage wird zugeordnet, ihre ANr aus der Datei gehört im Bestand aber einer Anlage eines anderen Kunden → nicht ergänzen (Rückfrage).
 * Zeilen eines Kunden-Klärungsfalls bleiben Teil dieses Falls (stufe 'klaerung', grund 'Kunde in Klärung'), nichts wird zugeordnet.
 * Reihenfolge der Zeilen ändert das Ergebnis nicht: erst alle Treffer über die ANr, dann Objekt + Typ; passt eine Bestandsanlage zu
 * Anlagen aus mehreren Zeilen oder ist sie Kandidat eines offenen Klärungsfalls, wird sie nicht zugeordnet (Klärungsfall).
 * Liefert { benutzt: Map(Anlage-ID → Zeile) }.
 */
export function anlagenErkennen(Z, dbA, { typen = {}, extra = {}, fest = '', herkunft = null } = {}) {   // fest 'neu': Entscheidung der Klärungsliste „als neue Anlage“
  // Runde 4/5 (C1, C-1): Herkunft – eine Anlage, die am selben Tag aus derselben Datei aus einer Zeile mit genau diesem Inhalt (Fingerabdruck importiert.fp bzw.
  // importiert.zuletzt.fp) angelegt bzw. zuletzt geändert wurde, ist bei gleichwertigen Kandidaten diese Zeile (Wiederholung, auch umsortiert, ohne Änderung).
  // Die Zeilennummer entscheidet nur zwischen mehreren Anlagen mit gleichem Fingerabdruck. Keine Datenfelder; sonst (eingefügte/geänderte Zeile) Klärungsfall.
  const herkQ = (x, a) => { if (!herkunft?.datei || !herkunft?.datum || !x.z.fp || a.typ !== x.ob.typ) return []; const i = a.importiert; return i && typeof i === 'object' ? [i, i.zuletzt].filter(q => q && q.datei === herkunft.datei && q.datum === herkunft.datum && q.fp === x.z.fp) : []; };
  const herk = (x, a) => herkQ(x, a).length > 0, herkZeile = (x, a) => herkQ(x, a).some(q => q.zeile === x.z.zeile);
  const nurHerk = (x, L) => { const h = L.filter(a => herk(x, a)); if (h.length === 1) return h[0]; const hz = h.filter(a => herkZeile(x, a)); return hz.length === 1 ? hz[0] : null; };
  // Indexe: Anlagen je Objekt, Objekte je Kunde und Kennbuchstaben/Nummern der Bezeichnung (nur dort kann ein Objekt gleich/ähnlich sein), ANr
  const proObj = new Map(), objIdx = new Map(), anrIdx = new Map();
  for (const a of dbA) {
    if (!proObj.has(a.objekt)) { proObj.set(a.objekt, []); if (!objIdx.has(a._kunde)) objIdx.set(a._kunde, new Map()); for (const k of new Set([a._o.name || '', ...(a._o.aliase || [])].map(bezStrikt))) mehr(objIdx.get(a._kunde), k, a._o); }
    proObj.get(a.objekt).push(a);
    const k = anrRein(a.anr); if (k) mehr(anrIdx, k, a);
  }
  const benutzt = new Map(), offen = [], erst = new Map(), kopien = [];
  // Runde 5: Reihenfolge für die Doppelzeilen-Prüfung nach Inhalt (Fingerabdruck), nicht nach Dateizeile – welche von zwei verträglichen Zeilen derselben Anlage
  // die übernommene ist (und den Klärungsfall trägt), hängt so nicht von der Zeilenfolge der Datei ab (gleiche Datei umsortiert → gleiches Ergebnis)
  const ZS = [...Z].sort((a, b) => (a.fp || '') < (b.fp || '') ? -1 : (a.fp || '') > (b.fp || '') ? 1 : a.zeile - b.zeile);
  for (const z of ZS) z.ob.forEach(ob => {
    if (z.kunde?.stufe === 'klaerung') { ob.zuordnung = zuo('klaerung', [], 'Kunde in Klärung'); return; }
    // dieselbe Anlage (gleicher Kunde, gleiches Objekt, gleicher Typ, gleiche/keine ANr, Standort ohne Widerspruch) ein zweites Mal → einmal
    // Runde 5: gegen alle früheren (nicht doppelten) Zeilen mit gleichem Schlüssel prüfen, nicht nur die erste – sonst hängt „doppelt“ von der Reihenfolge ab
    const id = `${z.gk}|${alnum(z.w.bez)}|${ob.typ}|${anrRein(ob.anr)}`, fs = erst.get(id) || [], f = fs.find(f => adrV(z.objAdr, f.z.objAdr) !== 'widerspruch' && !datenWiderspruch(z, f.z));
    if (f) { ob.doppelt = f.z.zeile; kopien.push([ob, f.ob]); return; }
    if (!erst.has(id)) erst.set(id, fs); fs.push({ z, ob });
    if (!z.kundeDb || fest === 'neu') { ob.zuordnung = zuo('neu'); return; }   // neuer Kunde (bzw. in der Klärungsliste entschieden): alle Anlagen neu
    offen.push({ z, ob, k: z.kundeDb, ak: anrRein(ob.anr) });
  });
  // Objekt: Bezeichnung gleich/ähnlich (Wörterbuch, Ortsabkürzungen); Standort-Widerspruch macht ein ähnliches Objekt verschieden und ein
  // gleichnamiges nur dann, wenn ein anderes Objekt des Kunden mit passender Bezeichnung zum Standort passt (sonst Hinweis „Anschrift bleibt“).
  // Ein Objekt mit widersprechendem Standort, das sonst so zugeordnet würde, ist 'konflikt': nie Zuordnung, aber Rückfall-Kandidat eines Klärungsfalls
  // „Objekt ähnlich“, wenn sonst keine Anlage passt – statt stillschweigend eine zweite Anlage anzulegen (z. B. Objekt einst ohne Standort mit der
  // Kundenanschrift angelegt, oder als Abkürzung „Geb. C“ neben „Gebäude C“).
  // Ergebnis je Kunde, Bezeichnung und Standort einmal: Map(Objekt-ID → 'gleich'|'aehnlich'|'konflikt')
  // Standorte je Kunde und Objektbezeichnung aus allen Zeilen der Datei (Hinweis auf zwei gleichnamige Objekte an verschiedenen Standorten)
  // Runde 3, D4: Zeilen desselben Kunden mit gleicher oder ähnlicher Objektbezeichnung (bezVergleich: „Hs. 4“ ↔ „Haus 4“), mit bzw. ohne Standort
  // Index je Kunde und bezStrikt (notwendige Bedingung für gleich/ähnlich, wie objIdx), getrennt nach Zeilen mit und ohne Standort (Laufzeit)
  const mitStandZ = new Map(), ohneStandZ = new Map(); for (const z of Z) if (z.kundeDb) mehr(z.stand ? mitStandZ : ohneStandZ, `${z.kundeDb}|${bezStrikt(z.w.bez)}`, z);
  const gleichBez = new Map(), zeilenGleicherBez = (idx, tag, k, bez) => { const key = `${tag}|${k}|${bez}`; if (!gleichBez.has(key)) gleichBez.set(key, (idx.get(`${k}|${bezStrikt(bez)}`) || []).filter(z2 => bezVergleich(z2.w.bez, bez).stufe !== 'verschieden')); return gleichBez.get(key); };
  const staende = { get: key => { const i = key.indexOf('|'); return zeilenGleicherBez(mitStandZ, 'm', key.slice(0, i), key.slice(i + 1)); } };
  const ohneStand = { get: key => { const [k, bez, typ] = key.split('\u0001'); return zeilenGleicherBez(ohneStandZ, 'o', k, bez).filter(z2 => z2.ob.some(o => o.typ === typ)); } };
  const oCache = new Map();
  const objekte = x => {
    const key = `${x.k}|${x.z.w.bez}|${adrKey(x.z.stand)}|${x.ob.typ}`; let m = oCache.get(key); if (m) return m;
    // Bezeichnung oder ein gemerkter Alias (objekt.aliase: Schreibweise einer früheren Datei, unter der dort eine neue Anlage angelegt wurde) gleich → gleich
    const stufeVon = o => (o.aliase || []).some(n => bezVergleich(x.z.w.bez, n).stufe === 'gleich') ? 'gleich' : bezVergleich(x.z.w.bez, o.name || '').stufe;
    const L = [...new Set(objIdx.get(x.k)?.get(bezStrikt(x.z.w.bez)) || [])].map(o => [o, stufeVon(o)]).filter(([, s]) => s !== 'verschieden');
    const pass = o => !x.z.stand || o.adresseVomKunden || adrV(x.z.stand, o) !== 'widerspruch';   // abgeleitete Anschrift (Kundenanschrift) belegt keinen Standort
    m = new Map();
    // Ruling A (Fix-Runde 2): mehrere gleichnamige Objekte – nur ein Standort, der genau eines davon zulässt, bestimmt das Objekt; sonst 'mehrdeutig'
    // (Klärungsfall „mehrere mögliche Objekte“, auch bei ANr-Treffer). Abgeleitete Anschrift (Kundenanschrift) lässt jeden Standort zu.
    const Lg = L.filter(([, s]) => s === 'gleich'), sz = Lg.length ? staende.get(`${x.k}|${x.z.w.bez}`) || [] : [];   // nur bei gleichnamigem Objekt nötig (Laufzeit)
    // Standorte der Datei, an denen ein weiteres gleichnamiges Objekt entsteht: Zeile mit ANr ohne Treffer in diesen Objekten, Standort passt zu keinem
    // (alle mit eigener Anschrift); sie zählen wie Objekte mit (sonst wäre eine Zeile ohne Standort jetzt sicher und bei der Wiederholung mehrdeutig)
    const virt = [];
    // (Runde 3: auch eine Zeile mit genauem ANr-Treffer am neuen Standort zählt – nach Ruling 2 ist sie eine Rückfrage, deren Standard ein weiteres Objekt anlegt)
    if (Lg.length && !Lg.some(([o]) => o.adresseVomKunden)) for (const z2 of sz) {
      // (Runde 3, D7: auch Zeilen ohne ANr – deren neue Anlage käme sonst in ein weiteres Objekt; die Zeile selbst zählt nicht, sonst entfiele Spec 4.7 ohne ANr)
      if (z2 === x.z && !z2.ob.some(o => o !== x.ob && anrRein(o.anr))) continue;   // dieselbe Zeile zählt nur, wenn ein anderer Typ darin eine ANr hat (Rückfrage, Runde 3)
      if (Lg.some(([o]) => adrV(z2.stand, o) !== 'widerspruch') || virt.some(v => adrV(v, z2.stand) !== 'widerspruch')) continue;
      virt.push(z2.stand);
    }
    if (Lg.length + virt.length > 1) {
      // abgeleitete Anschrift: nennt eine andere Zeile derselben Datei einen anderen Standort, den kein gleichnamiges Objekt mit eigener Anschrift hat,
      // gehört dieser dem abgeleiteten Objekt – es steht dann nicht am Standort dieser Zeile (sonst entschiede die Wiederholung anders)
      const sonstwo = o => o.adresseVomKunden && sz.some(z2 => z2 !== x.z && adrV(z2.stand, x.z.stand) === 'widerspruch' && !Lg.some(([b]) => !b.adresseVomKunden && adrV(z2.stand, b) === 'gleich'));
      const ok = x.z.stand ? Lg.filter(([o]) => pass(o) && !sonstwo(o)) : [], vOk = x.z.stand ? virt.filter(v => adrV(v, x.z.stand) !== 'widerspruch') : virt;
      for (const [o] of Lg) m.set(o.id, ok.length === 1 && !vOk.length ? (ok[0][0] === o ? 'gleich' : 'gleich-konflikt') : x.z.stand && !ok.length && vOk.length === 1 ? 'gleich-konflikt' : 'mehrdeutig');
    }
    for (const [o, s] of L) {
      if (m.has(o.id)) continue;
      if (pass(o)) m.set(o.id, s);
      // Spec 4.7 (einziges gleichnamiges Objekt, Standort widerspricht: zuordnen, Anschrift bleibt) – nicht, wenn eine andere Zeile derselben Datei das Objekt
      // mit passendem Standort nennt oder (Fix-Runde 2) eine andere Zeile gleichen Typs dafür ohne Standort hat: dann gibt es zwei solche Anlagen
      else if (s === 'gleich' && !L.some(([b]) => b !== o && pass(b)) && !(staende.get(`${x.k}|${x.z.w.bez}`) || []).some(z2 => z2 !== x.z && adrV(z2.stand, o) !== 'widerspruch')
        && !(ohneStand.get(`${x.k}\u0001${x.z.w.bez}\u0001${x.ob.typ}`) || []).some(z2 => z2 !== x.z)) m.set(o.id, s);
      else m.set(o.id, s === 'gleich' ? 'gleich-konflikt' : 'konflikt');   // Standort widerspricht (ähnlich, oder gleich bei passendem anderem Objekt): nie Zuordnung, nur Rückfall-Kandidat eines Klärungsfalls
    }
    oCache.set(key, m); return m;
  };
  const objStufe = (x, a) => objekte(x).get(a.objekt) || 'verschieden', GA = new Set(['gleich', 'aehnlich']);
  const imObjekt = x => [...objekte(x).keys()].flatMap(oid => proObj.get(oid) || []);   // Anlagen in gleichen/ähnlichen Objekten des Kunden
  const mitAnr = x => x.ak ? (anrIdx.get(x.ak) || []).filter(a => a._kunde === x.k) : [];
  const klaerung = (x, grund, kand) => { x.ob.zuordnung = zuo('klaerung', kand, grund); };
  const typWoerter = a => String(a.bez || '').split(/[\s,;/]+/).filter(t => t && !/^\d+$/.test(t) && typAus(t, typen, extra)?.key === a.typ);
  // Vorschläge zuteilen: eine Bestandsanlage nur, wenn genau eine Zeile (Anlage) sie vorschlägt und sie nicht Kandidat eines Klärungsfalls ist
  const zuteilen = (L, perAnr, reserviert = new Set()) => {
    const je = new Map(); for (const x of L) mehr(je, x.vorschlag.a.id, x);
    for (const [aid, xs] of je) {
      // Runde 4/5 (C1, C-1): Datenfelder entscheiden nie zwischen mehreren Zeilen – mehrdeutig bleibt Klärungsfall; nur die Herkunft (Anlage aus genau einer dieser
      // Zeilen – gleicher Inhalt – derselben Datei am selben Tag) bestimmt die Zeile. Die übrigen sind Klärungsfälle (eingefügte/geänderte Zeile): mit ANr „doppelte
      // Anlagennummer“ (Schlüssel wie die Rückfrage „später“ des ersten Imports), ohne ANr „mehrere Zeilen zu einer Anlage“ – nie stilles Doppel
      let hz = xs.length > 1 && !reserviert.has(aid) ? xs.filter(x => herk(x, x.vorschlag.a)) : [];
      if (hz.length > 1) hz = hz.filter(x => herkZeile(x, x.vorschlag.a));
      if (hz.length === 1) { for (const x of xs) if (x !== hz[0]) { if (x.ak) { klaerung(x, 'doppelte Anlagennummer', [x.vorschlag.a]); x.ob.zuordnung.rfSchluessel = true; } else klaerung(x, 'mehrere Zeilen zu einer Anlage', [x.vorschlag.a]); delete x.vorschlag; } xs.splice(0, xs.length, hz[0]); }
      else if (xs.length > 1 || reserviert.has(aid)) { for (const x of xs) klaerung(x, 'mehrere Zeilen zu einer Anlage', [x.vorschlag.a]); continue; }
      const [x] = xs, { a, ueber, grund, anrAnderswo } = x.vorschlag;
      x.ob.zuordnung = zuo('sicher', [a], grund, ueber, { dbId: aid, ...(anrAnderswo ? { anrAnderswo: true } : {}) }); x.ob.dbId = aid; x.ob.perAnr = perAnr; benutzt.set(aid, x.z.zeile);
      if (x.ob.typText && a.typ === x.ob.typ) {   // gleicher Typ, aber anders geschrieben (Synonym/Abkürzung, beide Richtungen): Hinweis
        const tw = typWoerter(a), d = tw.length ? tw : [typen[a.typ]?.name || a.typ];
        if (!d.map(alnum).includes(alnum(x.ob.typText))) { x.ob.zuordnung.hinweise.push('Typbezeichnung anders geschrieben'); x.ob.zuordnung.typBestand = d[0]; }
      }
    }
  };
  const unentschieden = () => offen.filter(x => !x.ob.zuordnung);
  // 1a. ANr gleich, Typ gleich, Objekt gleich/ähnlich → sicher (bei mehreren: gleiches Objekt vor ähnlichem, sonst Klärungsfall)
  const v1 = [];
  const standWid = (x, a) => x.z.stand && !a._o.adresseVomKunden && adrV(x.z.stand, a._o) === 'widerspruch';
  for (const x of offen) {
    const md = mitAnr(x).filter(a => typOk(a, x.ob) && objStufe(x, a) === 'mehrdeutig');   // ANr-Treffer in einem von mehreren gleichnamigen Objekten (Ruling A)
    if (md.length) { klaerung(x, 'mehrere mögliche Objekte', imObjekt(x).filter(a => typOk(a, x.ob) && objStufe(x, a) === 'mehrdeutig')); continue; }
    // Runde-3-Ruling 2: ANr gleich + Objektname gleich + Standort widerspricht (beide befüllt, eigene Objektanschrift) → nie sicher, Rückfrage (umgezogenes und
    // zweites gleichnamiges Objekt sind nicht unterscheidbar; der Benutzer entscheidet)
    const passt = mitAnr(x).filter(a => typOk(a, x.ob) && GA.has(objStufe(x, a)) && !standWid(x, a));   // Objekt mit widersprechendem Standort: „ANr gleich bei anderem Objekt“ → Rückfrage (Spec 4.4)
    if (!passt.length) continue;
    // Abschluss 1.6.0 (I2, Zwillinge): genau ein Treffer im exakt gleichnamigen Objekt genügt nur, wenn kein weiterer Kandidat mit gleicher ANr und gleichem Typ
    // in einem ähnlichen Objekt steht („Haus 6“ ↔ „Hs. 6“) – sonst Klärungsfall „mehrere mögliche Anlagen“ (FP-Vorrang); Wiederholungen entscheidet die Herkunft
    const g = passt.filter(a => objStufe(x, a) === 'gleich'), w = passt.length === 1 ? passt[0] : null;
    // mehrere gleiche Kandidaten (gleiches Objekt, Typ, ANr): Datenfelder entscheiden nie (Runde 4, C1) → Klärungsfall; nur die Herkunft bestimmt (Wiederholung)
    const wh = !w && g.length > 1 ? nurHerk(x, g) : !w && g.length === 1 ? nurHerk(x, passt) : null;
    if (wh) { x.vorschlag = { a: wh, grund: 'Anlagennummer', ueber: 'Anlagennummer, Typ, Objekt und Herkunft (diese Zeile derselben Datei)' }; v1.push(x); continue; }
    if (!w) { klaerung(x, 'mehrere mögliche Anlagen', passt); continue; }
    const ae = objStufe(x, w) === 'aehnlich';
    x.vorschlag = { a: w, grund: 'Anlagennummer', ueber: `Anlagennummer, Typ und Objekt${ae ? ' (Objekt ähnlich geschrieben)' : ''}` }; v1.push(x);
  }
  zuteilen(v1, true);
  // 1b. ANr gleich, Typ verschieden, Objekt gleich/ähnlich → Klärungsfall „gleiche Anlagennummer, anderer Typ“
  for (const x of unentschieden()) {
    if (mitAnr(x).some(a => typOk(a, x.ob) && GA.has(objStufe(x, a)) && standWid(x, a))) continue;   // gleicher Typ nur wegen Standort ausgeschlossen → Rückfrage (Ruling 2), nicht 1b
    const k = mitAnr(x).filter(a => !benutzt.has(a.id) && !typOk(a, x.ob) && GA.has(objStufe(x, a)));
    // gleichtypige Anlage ohne ANr im selben Objekt ist ebenfalls Kandidat (BMA ohne ANr neben EMA mit der ANr; Fix-Runde 2: sonst Kündigungsvorschlag)
    if (k.length) klaerung(x, 'gleiche Anlagennummer, anderer Typ', [...k, ...imObjekt(x).filter(a => !benutzt.has(a.id) && typOk(a, x.ob) && objStufe(x, a) === 'gleich' && !anrRein(a.anr))]);
  }
  // 2. Objekt + Typ (ANr gleich bei anderem Objekt/Kunden ist keine Zuordnung, sondern eine Rückfrage in der Planung)
  const v2 = [];
  for (const x of unentschieden()) {
    const C = imObjekt(x).filter(a => !benutzt.has(a.id) && typOk(a, x.ob)), Kg = C.filter(a => objStufe(x, a) === 'gleich'), Ka = C.filter(a => objStufe(x, a) === 'aehnlich'), Kc = C.filter(a => objStufe(x, a) === 'konflikt' || objStufe(x, a) === 'gleich-konflikt');
    const vor = (a, ueber, anrAnderswo = false) => { x.vorschlag = { a, grund: 'Objekt und Typ', ueber, anrAnderswo }; v2.push(x); };
    const Km = C.filter(a => objStufe(x, a) === 'mehrdeutig');   // Ruling A: gleichnamige Objekte, Standort entscheidet nicht → nie automatisch
    if (Km.length) { klaerung(x, 'mehrere mögliche Objekte', Km); continue; }
    // auch ohne gleichtypige Anlage dort: eine neue Anlage käme sonst automatisch in eines der Objekte (Wiederholung entschiede dann anders)
    const Mo = [...objekte(x)].filter(([, st]) => st === 'mehrdeutig').map(([oid]) => oid);
    if (Mo.length) { klaerung(x, 'mehrere mögliche Objekte', Mo.flatMap(oid => proObj.get(oid) || [])); continue; }
    if (!x.ak) {   // keine ANr: genau eine solche Anlage im gleichen Objekt → sicher; mehrere → Auswahl; nur ähnliches Objekt → Klärungsfall
      if (Kg.length === 1) vor(Kg[0], 'Objekt und Typ');
      else if (Kg.length > 1 && nurHerk(x, Kg)) vor(nurHerk(x, Kg), 'Objekt, Typ und Herkunft (diese Zeile derselben Datei)');   // Runde 4 (C1)
      else if (Kg.length > 1) klaerung(x, 'mehrere mögliche Anlagen', Kg);
      else if (Ka.length) klaerung(x, 'Objekt ähnlich', Ka);
      else if (Kc.length) klaerung(x, 'Objekt ähnlich', Kc);   // Rückfall: Objekt mit anderem Standort
      continue;
    }
    const rel = a => anrVergleich(a.anr, x.ob.anr);
    const aeh = [...Kg, ...Ka].filter(a => rel(a) === 'aehnlich');   // „01001“ ↔ „1001“: nie allein sicher
    if (aeh.length) { klaerung(x, 'Anlagennummer ähnlich', aeh); continue; }
    const Lg = Kg.filter(a => rel(a) === 'leer'), Vg = Kg.filter(a => rel(a) === 'verschieden'), La = Ka.filter(a => rel(a) === 'leer');
    if (Lg.length === 1 && !Vg.length) {   // ANr würde ergänzt: gehört sie im Bestand schon einer anderen Anlage?
      const andere = (anrIdx.get(x.ak) || []).filter(b => b.id !== Lg[0].id), selber = andere.filter(b => b._kunde === x.k);
      if (selber.length) klaerung(x, 'Anlagennummer gehört zu anderer Anlage', [Lg[0], ...selber]);
      else if (andere.length) vor(Lg[0], 'Objekt und Typ (Anlagennummer nicht ergänzt, Rückfrage)', true);
      else vor(Lg[0], 'Objekt und Typ (Anlagennummer ergänzt)');
    }
    else if (Lg.length) klaerung(x, 'mehrere mögliche Anlagen', [...Lg, ...Vg]);
    else if (Vg.length) klaerung(x, 'neue Anlagennummer?', Vg);
    else if (La.length) klaerung(x, 'Objekt ähnlich', La);
    else if (Ka.some(a => rel(a) === 'verschieden')) klaerung(x, 'neue Anlagennummer?', Ka.filter(a => rel(a) === 'verschieden'));   // Objekt ähnlich, Typ gleich, ANr verschieden: nie stillschweigend neu (Fix-Runde 1)
    else {   // Rückfall wie oben; andere ANr nur, wenn kein Objekt zum Standort passt (Objekt umgezogen und ANr gewechselt: im Zweifel Klärung, Fix-Runde 2)
      // (Runde 4: ein Objekt, dessen Anlagen alle heute aus dieser Datei angelegt wurden – Herkunft, z. B. über eine Rückfrage „zusätzliche Anlage“ einer anderen Zeile –,
      // zählt hier nicht als passendes Objekt: im ersten Import gab es es noch nicht; sonst wäre die Wiederholung eine neue Anlage statt des Klärungsfalls)
      const heuteAngelegt = oid => !!herkunft?.datei && !!herkunft?.datum && (proObj.get(oid) || []).length > 0 && proObj.get(oid).every(a => a.importiert && a.importiert.datei === herkunft.datei && a.importiert.datum === herkunft.datum);
      const Lc = Kc.filter(a => ['leer', 'aehnlich'].includes(rel(a))), keinPassendes = ![...objekte(x)].some(([oid, s]) => GA.has(s) && !heuteAngelegt(oid));
      if (Lc.length) klaerung(x, 'Objekt ähnlich', Lc);
      else if (keinPassendes && Kc.some(a => rel(a) === 'verschieden')) klaerung(x, 'Objekt ähnlich', Kc.filter(a => rel(a) === 'verschieden'));
    }
  }
  const reserviert = new Set(offen.flatMap(x => x.ob.zuordnung?.stufe === 'klaerung' ? x.ob.zuordnung.kandidaten : []));
  zuteilen(v2, false, reserviert);
  for (const x of offen) { delete x.vorschlag; if (!x.ob.zuordnung) x.ob.zuordnung = zuo('neu'); }
  for (const [ob, f] of kopien) ob.zuordnung = { ...f.zuordnung, kandidaten: [...f.zuordnung.kandidaten], hinweise: [...f.zuordnung.hinweise] };
  return { benutzt };
}
