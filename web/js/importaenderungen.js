// BMA Servicebuch – Änderungsliste eines Kundenlisten-Imports (Spec 4.9): aus Plan (kundenPlanen) und Entscheidungen entsteht rein und prüfbar
// eine vollständige Liste von Schreibvorgängen. Keine Oberfläche, kein Speicher: gelesen wird nur über ctx.hol/ctx.alle (auch in Node testbar).
// Geschrieben wird mit anwenden() aus importuebernahme.js (ganz oder gar nicht).
//
// op = { op: 'neu'|'aendern', art, id, felder, grund, zaehlt: {Zahl: 1}, protokoll? }   (je Datensatz höchstens eine op; Reihenfolge = Schreibreihenfolge)
// Kennungen der Auswahl wahl.aenderungAus (einzelne Änderung abwählen):
//   Kundenänderung:  `${zeile}|kunde|${k}`  mit k aus z.kdiff (kname, kz, nrs, kadr)
//   Anlagenänderung: `${zeile}|${obIndex}|${k}` mit k aus ob.diff (techniker, vertrag – auch Kündigung laut Datei –, zeit, soll, intervall, hersteller, modell, anr,
//                    knr, ehemalig, reaktivieren, zone, oname, oadr)
// Kündigung laut Datei (Abschluss 1.6.0, Nutzerentscheidung 07.12.): vorgeschlagen, aber nicht angehakt – ausgeführt nur, wenn ihre Kennung `${zeile}|${obIndex}|vertrag`
//   in wahl.kuendigungDatei steht (ausdrücklich bestätigt) und nicht in wahl.aenderungAus
import { OHNE_VERTRAG, mitVertrag, kuendigVermerk as vermerk, kuendigung } from './vertrag.js';
import { anrKern, adresse, adrVergleich } from './abgleich.js';
import * as ST from './stamm.js';

export const WAHL_KUNDE = 'kunde';
export const ZAHLEN = ['kundenNeu', 'kundenGeaendert', 'kundenUmbenannt', 'objekteNeu', 'objekteGeaendert', 'anlagenNeu', 'anlagenGeaendert', 'kuendigungenDatei', 'kuendigungenVorschlag', 'reaktivierungen', 'klaerungenNeu', 'klaerungenAktualisiert', 'klaerungenWiederOffen', 'typen'];
export const leereZahlen = () => Object.fromEntries(ZAHLEN.map(k => [k, 0]));
const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const normO = s => String(s ?? '').toLowerCase().replace(/[^0-9a-zäöüß]/g, '');   // Objektname wie bisher in kundenUebernehmen
const ADR = ['strasse', 'plz', 'ort'];
const klon = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
/** stabile Kennung eines Klärungsfalls aus seinem Schlüssel (FNV-1a, 2 × 32 Bit) */
export function klId(s) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; }
  return 'kl' + a.toString(36) + b.toString(36);
}
/** Inhalt eines Imports ohne Zeilennummern (Reihenfolge der Datei ändert nichts am Fall) */
const ohneZeile = x => Array.isArray(x) ? x.map(ohneZeile) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'zeile' && k !== 'ob').map(([k, v]) => [k, ohneZeile(v)])) : x;
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Vergleichsform eines Imports: ohne Zeilennummern, Zeilen als Menge (umsortierte Datei = gleicher Inhalt); ohne die Anzeigeangaben des Gegenstücks
 *  einer Rückfrage (`rueckfrage`: Kunden-/Objektname aus dem Bestand) – sie ändern sich mit dem Bestand, nicht mit der Datei (Wiederholung ändert nichts) */
export const inhalt = imp => { const x = ohneZeile(imp); if (x && typeof x === 'object') delete x.rueckfrage; if (x && Array.isArray(x.zeilen)) x.zeilen = x.zeilen.map(r => JSON.stringify(r)).sort();
  // Runde 5: die Kundenangaben (Name, Nrn., Kürzel, Anschrift) und die Objektbezeichnung stammen aus der ersten Zeile des Falls – sie folgen der Zeilenfolge und sind in
  // den Zeilen (als Menge verglichen) vollständig enthalten; verglichen wird davon nur der zugeordnete Bestandskunde
  if (x?.kunde && typeof x.kunde === 'object') x.kunde = { dbId: x.kunde.dbId ?? null };
  if (x?.anlage && typeof x.anlage === 'object') delete x.anlage.objekt;
  return JSON.stringify(x); };

/**
 * Änderungsliste aus Plan und Entscheidungen.
 * P: Ergebnis von kundenPlanen. Verarbeitet werden Zeilen mit Status neu/geaendert/vorhanden (vorhanden nur wegen Rückfragen), die nicht in wahl.aus stehen.
 * wahl = { aus: Set<zeile>, rueckfragen: {schluessel: wahl} (Standard: wahl aus P.rueckfragen), kuendigen: Set<id> (angekreuzte Kündigungsvorschläge), aenderungAus: Set<string>,
 *          kuendigungDatei: Set<string> (bestätigte Kündigungen laut Datei) }
 * ctx = { hol(id), alle(art), uid(art), datei, datum (JJJJ-MM-TT), zeit (ISO), von, typen (Katalog), eigenerTyp(name), darfTypen, protokoll (Importprotokoll schreiben),
 *         version?(id) – Versionsstempel zur Zeit der Planung (sonst ctx.hol(id)._v) }
 * Ergebnis: { ops, zahlen (vorhergesagt), klaerungen (geschriebene/aktualisierte Fälle), stand: {id: Version} der berührten und vorausgesetzten Bestandsdatensätze }
 */
export function aenderungenAus(P, wahl = {}, ctx = {}) {
  const aus = wahl.aus || new Set(), abgewaehlt = wahl.aenderungAus || new Set(), kWahl = wahl.kuendigen || new Set(), kDatei = wahl.kuendigungDatei || new Set();
  const rfWahl = Object.fromEntries((P.rueckfragen || []).map(r => [r.schluessel, (wahl.rueckfragen || {})[r.schluessel] || r.wahl]));
  const rfNach = new Map((P.rueckfragen || []).map(r => [r.schluessel, r]));
  const hol = id => ctx.hol ? ctx.hol(id) : null, alle = art => ctx.alle ? ctx.alle(art) : [];
  const uid = ctx.uid || (art => art[0] + Math.random().toString(36).slice(2, 12));
  const datei = ctx.datei || '', datum = ctx.datum || '', zeit = ctx.zeit || datum, von = ctx.von || '';
  const ops = new Map(), stand = {}, klaerungen = [];
  const version = id => { const v = ctx.version ? ctx.version(id) : undefined; return v !== undefined ? v : (hol(id)?._v ?? 0); };
  const braucht = id => { if (id && !(id in stand)) stand[id] = version(id); };   // vorausgesetzter oder berührter Bestandsdatensatz
  const op = (art, id, felder, grund, zaehlt = {}, neu = false) => {
    let o = ops.get(id);
    if (!o) { o = { op: neu ? 'neu' : 'aendern', art, id, felder: {}, grund, zaehlt: {} }; ops.set(id, o); if (!neu) braucht(id); }
    else if (grund && !o.grund.split('; ').includes(grund)) o.grund += '; ' + grund;
    Object.assign(o.felder, felder);
    for (const [k, n] of Object.entries(zaehlt)) o.zaehlt[k] = Math.max(o.zaehlt[k] || 0, n);
    return o;
  };
  const kuendigVermerk = a => vermerk(a, { datum, datei, von });
  const zurueck = o => o.zuordnung?.stufe === 'klaerung';
  const spaeter = o => o.rueckfrage && rfNach.get(o.rueckfrage)?.fall === 'neu' && rfWahl[o.rueckfrage] === 'spaeter';
  const zeilen = (P.zeilen || []).filter(z => ['neu', 'geaendert', 'vorhanden'].includes(z.status) && !aus.has(z.zeile));
  // neuer Kunde nur, wenn mindestens eine seiner Anlagen angelegt wird (nicht alle zurückgestellt: Klärungsfall, Rückfrage „später“, doppelt)
  const legtAn = (z, ob) => !ob.vorhanden && !ob.doppelt && !zurueck(ob) && !spaeter(ob);
  const neuNoetig = new Set(zeilen.filter(z => !z.kundeDb && (z.status === 'neu' || z.status === 'geaendert') && z.ob.some(ob => legtAn(z, ob) || (ob.kundenwechsel && !ob.doppelt))).map(z => z.gk));   // G3: Kundenwechsel braucht den neuen Kunden

  // eigene Anlagentypen zuerst (nur wer Einstellungen schreiben darf)
  const typen = { ...(ctx.typen || {}) };
  const brauch = new Set(zeilen.flatMap(z => z.ob.filter(o => o.neuerTyp && !o.vorhanden && !o.doppelt && !zurueck(o) && !spaeter(o)).map(o => o.typ)));
  if (brauch.size && ctx.darfTypen) {
    const kat = hol('katalog') || {}, kt = { ...(kat.typen || {}) }; let n = 0;
    for (const t of P.neueTypen || []) if (brauch.has(t.key) && !kt[t.key]) { kt[t.key] = ctx.eigenerTyp ? ctx.eigenerTyp(t.name) : { name: t.name, kurz: t.name.slice(0, 12), eigen: true }; typen[t.key] = kt[t.key]; n++; }
    if (n) op('einstellung', 'katalog', { typen: kt, entfernt: kat.entfernt || [] }, `${n} eigene Anlagentypen`, { typen: n }, !hol('katalog'));
  }

  /** Klärungsfall schreiben: vorhandenen (gleicher Schlüssel) aktualisieren statt neu anlegen.
   *  Regel: offen + gleiche Daten (ohne Zeilennummern) → nichts; offen + andere Daten → aktualisiert (Quelle, Grund, Zeilen, Import neu; Kandidaten vereinigt; Verlauf +1);
   *  erledigt + gleicher Inhalt (ohne Zeilennummern) → nichts; erledigt + anderer Inhalt → wieder offen (bisherige Entscheidung im Verlauf). */
  let klIdx = null, objIdx = null;   // einmal gelesen (große Bestände)
  const optionen = { einheit: P.optionen?.einheit || 'min', techniker: P.optionen?.techniker || 'auto', technikerWahl: { ...(P.optionen?.technikerWahl || {}) }, unbekannteTypen: P.optionen?.unbekannteTypen || 'eigen' };   // Leseoptionen des Imports: die Klärungsliste liest die Zeilen später genauso
  const klaerung = k => {
    if (!klIdx) { klIdx = new Map(); for (const x of alle('klaerung')) if (x.schluessel) klIdx.set(x.schluessel, x); }
    const vorh = klIdx.get(k.schluessel);
    const quelle = { datei, datum, zeile: k.zeilen[0] ?? null, von }, kand = [...new Set(k.kandidaten || [])].sort();
    if (!vorh) {
      let id = klId(k.schluessel); const belegt = hol(id); if (belegt && belegt.schluessel !== k.schluessel) id = uid('klaerung');
      const felder = { schluessel: k.schluessel, quelle, art: k.art, grund: k.grund, zeilen: [...k.zeilen], import: klon(k.import), optionen, kandidaten: kand, status: 'offen', entscheidung: null,
        verlauf: [{ datum: zeit, von, was: `angelegt beim Import von „${datei}“` }] };
      op('klaerung', id, felder, `Klärungsfall „${k.grund}“`, { klaerungenNeu: 1 }, true); klaerungen.push({ id, ...felder }); return;
    }
    // Runde 3 (D7): ein Kandidat, der aus derselben Datei angelegt wurde (z. B. bei der ersten Übernahme dieser Liste), ändert einen vorhandenen Fall nicht –
    // beim ersten Import gab es ihn noch nicht; sonst wäre die Wiederholung nie ohne Änderung
    const ausDieserDatei = id => !(vorh.kandidaten || []).includes(id) && hol(id)?.importiert?.datei === datei;
    const kandAlle = [...new Set([...(vorh.kandidaten || []), ...kand.filter(id => !ausDieserDatei(id))])].sort();
    if (vorh.status !== 'erledigt') {
      if (vorh.grund === k.grund && inhalt(vorh.import) === inhalt(k.import) && gleich(vorh.kandidaten || [], kandAlle)) return;   // nur umsortiert: kein Verlaufseintrag
      const felder = { quelle, grund: k.grund, zeilen: [...k.zeilen], import: klon(k.import), optionen, kandidaten: kandAlle, verlauf: [...(vorh.verlauf || []), { datum: zeit, von, was: `erneut importiert aus „${datei}“, Daten aktualisiert` }] };
      op('klaerung', vorh.id, felder, `Klärungsfall „${k.grund}“ aktualisiert`, { klaerungenAktualisiert: 1 }); klaerungen.push({ ...vorh, ...felder }); return;
    }
    if (inhalt(vorh.import) === inhalt(k.import)) return;
    // Abschluss 1.6.0 (Punkt 1a): das Ziel der bisherigen Entscheidung (bzw. der dabei angelegte Kunde) wird Kandidat und in der Fallansicht vorgewählt
    const aktivId = id => { const x = id && hol(id); return x && !x.zusammengefuehrt ? id : ''; }, vz = aktivId(vorh.entscheidung?.ziel) || aktivId(vorh.realisiert);
    const felder = { quelle, grund: k.grund, zeilen: [...k.zeilen], import: klon(k.import), optionen, kandidaten: vz ? [...new Set([...kandAlle, vz])].sort() : kandAlle, ...(vz ? { vorschlag: vz } : {}), status: 'offen', entscheidung: null,
      verlauf: [...(vorh.verlauf || []), { datum: zeit, von, was: `erneut importiert aus „${datei}“ mit abweichenden Daten – wieder offen`, entscheidung: vorh.entscheidung ?? null }] };
    op('klaerung', vorh.id, felder, `Klärungsfall „${k.grund}“ wieder offen`, { klaerungenWiederOffen: 1 }); klaerungen.push({ ...vorh, ...felder });
  };

  const kunden = {}, objekte = {}, neuO = new Set(), neuAnlage = new Map(), neuMitAnr = new Map(), spaeterFaelle = [];
  const anrR = x => String(x ?? '').replace(/\s+/g, '').toLowerCase();
  let anrIdx = null;   // Bestandsanlagen je ANr (einmal gelesen)
  const bestandMitAnr = k => { if (!anrIdx) { anrIdx = new Map(); for (const a of alle('anlage')) { if (a.zusammengefuehrt || !anrKern(a.anr)) continue; const x = anrR(a.anr); if (!anrIdx.has(x)) anrIdx.set(x, []); anrIdx.get(x).push(a.id); } } return k ? anrIdx.get(k) || [] : []; };   // neuAnlage: `${zeile}|${typ}` → Kennung der in diesem Import angelegten Anlage
  const objektVon = (kid, bez) => {   // vorhandenes Objekt des Kunden mit gleichem Namen (wie bisher: ohne Satzzeichen, klein)
    if (!objIdx) { objIdx = new Map(); for (const o of alle('objekt')) for (const v of ST.kundenDesObjekts(o)) { const k = `${v.kunde}|${normO(o.name)}`; if (!objIdx.has(k)) objIdx.set(k, o.id); } }
    return objIdx.get(`${kid}|${normO(bez)}`);
  };
  /** Anschriften des Bestands: nur leere Felder dürfen gefüllt werden (Spec 4.7) – Schutz unabhängig vom Plan. Weicht eine vorhandene Angabe ab,
   *  werden alle drei Anschriftsfelder verworfen (keine Mischanschrift aus Bestand und Datei) */
  /** wie adrSchutz, aber eine als abgeleitet markierte Objektanschrift (adresseVomKunden) darf durch den echten Standort ersetzt werden (Fix-Runde 1) */
  const schutz = (alt, f) => (f.adresseVomKunden === false && alt?.adresseVomKunden) ? f : adrSchutz(alt, f);
  const adrSchutz = (alt, f) => { if (ADR.some(k => k in f && txt(alt?.[k]) && f[k] !== alt[k])) for (const k of ADR) delete f[k]; return f; };

  for (const z of zeilen) {
    const w = z.w, schreibt = z.status === 'neu' || z.status === 'geaendert';
    let kid = z.kundeDb || kunden[z.gk];
    if (!kid && schreibt && neuNoetig.has(z.gk)) {
      kid = uid('kunde'); kunden[z.gk] = kid;
      op('kunde', kid, { name: w.name, nr: w.nr, nrs: (z.nrsNeu || z.nrs).filter(x => x.toLowerCase() !== String(w.nr).toLowerCase()), kz: w.kz || '', strasse: z.adr?.strasse || '', plz: z.adr?.plz || '', ort: z.adr?.ort || '' },
        `neuer Kunde „${w.name}“ (Zeile ${z.zeile})`, { kundenNeu: 1 }, true);
    } else if (!kid && !schreibt) continue;
    else if (z.kundeDb && z.kdiff.length) {
      const f = {}, zl = {}, k = hol(kid) || {};
      for (const d of z.kdiff) {
        if (abgewaehlt.has(`${z.zeile}|${WAHL_KUNDE}|${d.k}`)) continue;
        if (d.k === 'kname') { f.name = d.wert; zl.kundenUmbenannt = 1; }
        if (d.k === 'kz') f.kz = d.wert;
        if (d.k === 'nrs') f.nrs = d.wert;
        if (d.k === 'kadr') Object.assign(f, { strasse: d.wert.strasse, plz: d.wert.plz, ort: d.wert.ort });
      }
      adrSchutz(k, f);
      if (Object.keys(f).length) op('kunde', kid, f, `Kundendaten (Zeile ${z.zeile})`, { kundenGeaendert: 1, ...zl });
    }
    z.ob.forEach((ob, i) => {
      if (ob.doppelt || zurueck(ob)) return;
      const rf = ob.rueckfrage ? rfNach.get(ob.rueckfrage) : null, rw = rf ? rfWahl[rf.schluessel] : '';
      if (ob.vorhanden) {
        const a = hol(ob.dbId); if (!a) { braucht(ob.dbId); return; }   // inzwischen gelöscht: anwenden lehnt über stand ab
        const kuendDatei = ob.diff.find(d => d.k === 'vertrag' && d.kuendigung);
        const fa = {}, fo = {}, zl = {}, aus1 = k => abgewaehlt.has(`${z.zeile}|${i}|${k}`) || (k === 'vertrag' && kuendDatei && !kDatei.has(`${z.zeile}|${i}|vertrag`));   // laut Datei: nur bestätigt
        for (const d of ob.diff) {
          if (aus1(d.k)) continue;
          if ((d.k === 'soll' || d.k === 'intervall' || d.k === 'ehemalig') && kuendDatei && aus1('vertrag')) continue;   // Quartale, Intervall und „nicht mehr ehemalig“ gehören zur Kündigung laut Datei: mit ihr abgewählt (T4)
          if (d.ziel === 'objekt') { if (d.k === 'zone') fo.zone = d.wert; if (d.k === 'oname') fo.name = d.wert; if (d.k === 'oadr') { Object.assign(fo, { strasse: d.wert.strasse, plz: d.wert.plz, ort: d.wert.ort }); if (d.ersetzt) fo.adresseVomKunden = false; } }
          else if (d.k === 'kundenwechsel') { if (kid) { fa.kunde = kid; if (a.objekt) Object.assign(fo, ST.verbindung(kid, { rolle: 'Betreiber', protokolle: true })); zl.kundenwechsel = 1; } }   // G3: Anlage wechselt zum neuen Kunden
          else if (d.k === 'reaktivieren') { Object.assign(fa, { vertrag: d.wert.vertrag, soll: d.wert.soll, intervall: d.wert.intervall ?? null, start: d.wert.start ?? null }); zl.reaktivierungen = 1; }   // Kündigungsvermerk bleibt als Verlauf
          else fa[d.k] = d.wert;
        }
        if (rf && rf.fall === 'ergaenzen' && rw === 'anr_ergaenzen' && ob.anr && !anrKern(a.anr)) fa.anr = ob.anr;   // Rückfrage: ANr trotz anderem Kunden ergänzen
        if (fa.vertrag === OHNE_VERTRAG && a.vertrag !== OHNE_VERTRAG) { fa.gekuendigt = kuendigVermerk(a); fa.soll = [false, false, false, false]; zl.kuendigungenDatei = 1; }   // Kündigung laut Datei: bisherigen Stand merken, Quartale immer aus
        if (Object.keys(fa).length) {
          fa.importiert = { ...(a.importiert && typeof a.importiert === 'object' ? a.importiert : {}), zuletzt: { datei, datum, zeile: z.zeile, ...(z.fp ? { fp: z.fp } : {}) } };
          op('anlage', a.id, fa, `Anlage ${a.bez || a.anr || a.id} (Zeile ${z.zeile})`, { anlagenGeaendert: 1, ...zl });
        }
        if (Object.keys(fo).length && a.objekt) { schutz(hol(a.objekt), fo); if (Object.keys(fo).length) op('objekt', a.objekt, fo, `Objekt (Zeile ${z.zeile})`, { objekteGeaendert: 1 }); }
        return;
      }
      if (!schreibt) return;
      if (rf && rf.fall === 'neu' && rw === 'spaeter') {   // Rückfrage doppelte ANr „später“: Anlage nicht anlegen, Klärungsfall
        if (z.kundeDb) braucht(z.kundeDb);
        // Klärungsfall erst nach allen Zeilen schreiben: Kandidaten sind alle Anlagen mit dieser ANr – im Bestand, der zugeordneten Anlage der oberen Zeile
        // und den in diesem Import neu angelegten (sonst fände erst die Wiederholung sie, und der Fall änderte sich)
        spaeterFaelle.push(() => {
          const ak = anrR(ob.anr), mit = new Set([rf.vorhanden?.id, rf.vorhanden?.dbId, neuAnlage.get(`${rf.vorhanden?.zeile}|${rf.vorhanden?.typ}`)].filter(Boolean));
          for (const id of bestandMitAnr(ak)) mit.add(id);
          for (const id of neuMitAnr.get(ak) || []) mit.add(id);
          klaerung({ schluessel: rf.schluessel, art: 'anlage', grund: 'doppelte Anlagennummer', zeilen: [z.zeile], kandidaten: [...mit],
            import: { kunde: { name: w.name, nr: w.nr || '', nrs: [...z.nrs], kz: w.kz || '', strasse: z.adr?.strasse || '', plz: z.adr?.plz || '', ort: z.adr?.ort || '', dbId: kid || kunden[z.gk] || null },
              zeilen: [{ zeile: z.zeile, ...z.roh }], anlage: { zeile: z.zeile, ob: i, typ: ob.typ, typName: ob.typName, anr: ob.anr, objekt: w.bez },
              rueckfrage: { vorhanden: klon(rf.vorhanden), importiert: klon(rf.importiert), unterschiede: [...(rf.unterschiede || [])] } } });
        });
        return;
      }
      if (z.kundeDb) braucht(z.kundeDb);
      const okey = `${kid}|${normO(w.bez)}`;
      // gleichnamige Objekte dieses Imports: nur eines mit verträglichem Standort wiederverwenden (eigene Anschrift; leer/abgeleitet passt immer)
      const passendO = id => { if (!z.stand) return true; const f = neuO.has(id) ? ops.get(id)?.felder : hol(id); if (!f || f.adresseVomKunden || !ADR.some(k => txt(f[k]))) return true;
        return adrVergleich(adresse(z.stand.strasse, z.stand.plz, z.stand.ort), adresse(f.strasse, f.plz, f.ort)) !== 'widerspruch'; };
      let oid = (objekte[okey] || []).find(passendO);
      if (!oid && z.kundeDb) { oid = ob.objektDb && ST.verbunden(hol(ob.objektDb), kid) ? ob.objektDb : ob.objektNeu ? undefined : objektVon(kid, w.bez); if (oid && oid !== ob.objektDb && !passendO(oid)) oid = undefined; if (oid) braucht(oid); }   // objektDb: Entscheidung der Planung (auch umgezogenes Objekt, Fix-Runde 2)
      if (!kid) return;   // ohne Kunde nie ein Objekt/eine Anlage schreiben (kein objekt { kunde: undefined })
      if (oid && !neuO.has(oid)) {   // vorhandenes Objekt: Zone und leere Anschrift aus der Zeile (Spec 4.7: nur leere Felder, einzeln abwählbar)
        const fo = {};
        if (ob.objektAlias && oid === ob.objektDb) { const o0 = hol(oid), al = o0?.aliase || [], lp = x => normO(x); if (!al.some(x => lp(x) === lp(ob.objektAlias)) && lp(o0?.name) !== lp(ob.objektAlias)) fo.aliase = [...al, ob.objektAlias]; }   // Schreibweise merken (Fix-Runde 1)
        for (const d of ob.diff || []) { if (d.ziel !== 'objekt' || abgewaehlt.has(`${z.zeile}|${i}|${d.k}`)) continue; if (d.k === 'zone') fo.zone = d.wert; if (d.k === 'oadr') { Object.assign(fo, { strasse: d.wert.strasse, plz: d.wert.plz, ort: d.wert.ort }); if (d.ersetzt) fo.adresseVomKunden = false; } }
        if (Object.keys(fo).length) { schutz(hol(oid), fo); if (Object.keys(fo).length) op('objekt', oid, fo, `Objekt (Zeile ${z.zeile})`, { objekteGeaendert: 1 }); }
      } else if (oid) {   // in diesem Import neu angelegtes Objekt: leere Zone und leere Anschrift aus späteren Zeilen desselben Objekts (sonst ergänzt erst die Wiederholung)
        const f = ops.get(oid).felder;
        if (!txt(f.zone) && w.fz) f.zone = w.fz;
        if ((!ADR.some(k => txt(f[k])) || (f.adresseVomKunden && !z.objAdrVomKunde)) && ADR.some(k => txt(z.objAdr?.[k]))) {   // leer oder nur abgeleitet: Anschrift dieser Zeile
          for (const k of ADR) f[k] = z.objAdr?.[k] || '';
          if (z.objAdrVomKunde) f.adresseVomKunden = true; else delete f.adresseVomKunden;
        }
      }
      if (!oid) {
        const ap = w.ap ? [{ name: w.ap, telefon: w.aptel || '', email: w.apmail || '', haupt: true }] : [];
        const notiz = (z.zusatz || []).map(([t, v]) => `${t}: ${v}`).join('\n');
        oid = uid('objekt'); neuO.add(oid);
        op('objekt', oid, { ...ST.verbindung(kid, { rolle: 'Betreiber', protokolle: true }), name: w.bez, strasse: z.objAdr?.strasse || '', plz: z.objAdr?.plz || '', ort: z.objAdr?.ort || '', ...(z.objAdrVomKunde ? { adresseVomKunden: true } : {}), zone: w.fz || '', kontakte: ap,
          ...(w.ap ? { hname: w.ap, htel: w.aptel || '', hmail: w.apmail || '' } : {}), ...(notiz ? { notiz } : {}) }, `neues Objekt „${w.bez}“ (Zeile ${z.zeile})`, { objekteNeu: 1 }, true);
      }
      if (!(objekte[okey] || []).includes(oid)) (objekte[okey] = objekte[okey] || []).push(oid);
      const kurz = typen[ob.typ]?.kurz || ob.typ;
      const aid = uid('anlage'); neuAnlage.set(`${z.zeile}|${ob.typ}`, aid);
      if (anrKern(ob.anr)) { const k = anrR(ob.anr); if (!neuMitAnr.has(k)) neuMitAnr.set(k, []); neuMitAnr.get(k).push(aid); }
      op('anlage', aid, { objekt: oid, kunde: kid, typ: ob.typ, bez: `${kurz}${ob.anr ? ' ' + ob.anr : ''}`, anr: ob.anr, knr: z.knr || '', techniker: z.techniker, vertrag: z.vertrag || '', soll: z.soll || [true, true, true, true],
        ...(z.intervall ? { intervall: z.intervall } : {}), zeit: z.zeit, hersteller: w.her || '', modell: w.typ || '', gruppen: [], netz: [], steuer: [], seiten: {}, importiert: { datei, datum, zeile: z.zeile, ...(z.fp ? { fp: z.fp } : {}) } },
      `neue Anlage ${ob.typName}${ob.anr ? ' ' + ob.anr : ''} (Zeile ${z.zeile})`, { anlagenNeu: 1 }, true);
    });
  }

  for (const f of spaeterFaelle) f();   // Klärungsfälle aus Rückfragen „später“ (nach allen Zeilen, siehe oben)

  // Kündigung je Anlage (Spec 4.6): nur angekreuzte, im Plan vorgeschlagene (also nur mit „vollständig“), noch mit Vertrag geführte Anlagen
  const vorgeschlagen = new Set((P.kuendigen || []).map(a => a.id));
  for (const id of kWahl) {
    if (!vorgeschlagen.has(id) || P.optionen?.vollstaendig !== true) continue;   // nur mit Schalter „Diese Liste ist vollständig“
    const a = hol(id); if (!mitVertrag(a)) continue;
    op('anlage', id, kuendigung(a, { datum, datei, von }), `Anlage ${a.bez || a.anr || id} gekündigt (fehlt in der vollständigen Liste)`, { kuendigungenVorschlag: 1 });
  }
  // Klärungsfälle des Plans: Kunden-Fälle immer, Anlagen-Fälle nur, wenn nicht alle ihre Zeilen abgewählt sind
  for (const k of P.klaerungen || []) { if (k.art === 'anlage' && k.zeilen.every(x => aus.has(x))) continue; klaerung(k); }

  const liste = [...ops.values()];
  const zahlen = leereZahlen(); for (const o of liste) for (const [k, n] of Object.entries(o.zaehlt)) zahlen[k] += n;
  // Importprotokoll (Spec 4.8): letzte 50 Importe; die Zahlen setzt anwenden() aus den tatsächlich geschriebenen Datensätzen. Auch ohne Datenänderung ein Eintrag.
  if (ctx.protokoll) liste.push({ op: hol('importlog') ? 'aendern' : 'neu', art: 'einstellung', id: 'importlog', felder: {}, grund: 'Importprotokoll', zaehlt: {}, protokoll: { datum: zeit, datei, von } });
  return { ops: liste, zahlen, klaerungen, stand };
}
