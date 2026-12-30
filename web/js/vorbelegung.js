// BMA Servicebuch – Vorbelegung aus vorliegenden Daten (Vorgabe 19.12.2026, Teil F): Gerätedaten und alles, was sich sehr unwahrscheinlich
// geändert hat, wird nicht neu abgefragt, sondern aus der Anlage und der letzten Inbetriebnahme ausgefüllt. Rein, ohne Imports.
const leer = w => Array.isArray(w) ? !w.length : !String(w ?? '').trim();
const AUFTRAG = /^Art der (Arbeit|Prüfung)$/;      // beschreibt diesen Auftrag – nie übernehmen
/** Letzte abgeschlossene, nicht stornierte Inbetriebnahme einer Anlage (oder null) */
export function letzteInbetriebnahme(pruefungen, anlageId) {
  return (pruefungen || []).filter(p => p && p.anlage === anlageId && p.art === 'Inbetriebnahme' && p.status === 'abgeschlossen' && !p.storno && !p.geloescht)
    .sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')) || String(b.id).localeCompare(String(a.id)))[0] || null;
}
/** Kopffelder („Angaben zur Anlage“) einer neuen Inbetriebnahme. kopf = Katalogfelder [[id, name, art, opt]];
 *  werte = aktuelle Daten { zentrale, gruppen, firmware, tab, signalgeber, artDerArbeit }; letzte = ibk der letzten Inbetriebnahme.
 *  → { ibk, aus: { id: 'anlage' | 'letzte' | 'auftrag' }, anzahl } */
export function kopfVorbelegung(kopf, { werte = {}, letzte = null } = {}) {
  const ibk = {}, aus = {}, L = letzte || {}, setze = (id, w, q) => { ibk[id] = w; aus[id] = q; };
  for (const [id, name, art, o = {}] of kopf || []) {
    if (AUFTRAG.test(String(name || ''))) { if (werte.artDerArbeit && (o.o || []).includes(werte.artDerArbeit)) setze(id, werte.artDerArbeit, 'auftrag'); continue; }      // aus der Auftragsart, nie aus der letzten Inbetriebnahme
    let alt = L[id];
    if (art === 'm') alt = (Array.isArray(alt) ? alt : []).filter(w => (o.o || []).includes(w));
    else if (art === 'x') alt = (o.o || []).includes(alt) ? alt : '';
    else alt = typeof alt === 'string' ? alt.trim() : '';
    const neu = o.aus ? werte[o.aus] : /firmware|softwarestand/i.test(name) ? werte.firmware : /^TAB\b/.test(name) ? werte.tab : '';
    if (!leer(neu)) {
      // Zentrale: der frühere Eintrag ist oft vollständiger (Seriennummer) – er gilt, solange er zur Anlage passt
      if (o.aus === 'zentrale' && !leer(alt) && String(alt).toLowerCase().startsWith(String(neu).toLowerCase())) setze(id, alt, 'letzte'); else setze(id, neu, 'anlage');
    } else if (!leer(alt)) setze(id, alt, 'letzte');
    else if (/Signalgeber/i.test(name) && !leer(werte.signalgeber)) setze(id, werte.signalgeber, 'anlage');      // die frühere Angabe (mit Alarmierungsbereichen) geht vor
  }
  return { ibk, aus, anzahl: Object.keys(ibk).length };
}
/** Startdialog der Inbetriebnahme: Hersteller und Zentralentyp aus der Anlage; typen = wählbare Typen des Herstellers.
 *  Ein unbekannter Typ steht im Freitextfeld. → Werte für die Felder zhersteller, ztyp, ztypfrei */
export function zentraleVorwahl(anlage, typen = []) {
  const h = String(anlage?.hersteller || '').trim(), m = String(anlage?.modell || '').trim(), w = { zhersteller: h };
  if (m) { if ((typen || []).includes(m)) w.ztyp = m; else w.ztypfrei = m; }
  return w;
}

// ---------- Vorgabe 19.12.2026 (22:20): bei Aufträgen so viel wie möglich selbst ausfüllen – alles bleibt änderbar
/** „Art der Arbeit“ einer Inbetriebnahme aus der Auftragsart ('' = keine Aussage) */
export const artDerArbeit = auftragsart => ({ neuanlage: 'Neuanlage', erweiterung: 'Erweiterung' })[auftragsart] || '';
/** Signalgeber aus der Geräteaufstellung: „12 × Sirene S1, 1 × Blitzleuchte“ – gleiche Bezeichnung und gleicher Typ zusammengefasst */
export function signalgeberText(geraete) {
  const Z = new Map();
  for (const g of geraete || []) { if (!g || g.kat !== 'signalgeber') continue; const n = [g.bez, g.typ].map(x => String(x || '').trim()).filter(Boolean).join(' ') || 'Signalgeber'; Z.set(n, (Z.get(n) || 0) + (parseInt(g.anz, 10) > 0 ? parseInt(g.anz, 10) : 1)); }
  return [...Z].map(([n, z]) => `${z} × ${n}`).join(', ');
}
const ART_TITEL = { stoerung: 'Störung', meldertausch: 'Meldertausch', erweiterung: 'Erweiterung', neuanlage: 'Neuanlage' };
/** Neuer Auftrag: Techniker der Anlage, Titelvorschlag aus Auftragsart und Objekt, Grund des Besuches aus der Auftragsart, Fahrzone des Objekts → { techniker, titel, grund, zone } */
export function auftragVorgabe({ anlage = null, objekt = null, art = '' } = {}) {
  const t = ART_TITEL[art] || '';
  return { techniker: String(anlage?.techniker || '').trim(), titel: t ? [t, String(objekt?.name || '').trim()].filter(Boolean).join(' ') : '', grund: art === 'stoerung' ? ['Störungsbeseitigung'] : art ? ['Weitere'] : [], zone: String(objekt?.zone ?? '').trim() };
}
/** Neues Objekt zu einem Kunden: Anschrift und Fahrzone des Kunden (nur, was vorhanden ist) */
export function objektVorgabe(kunde) {
  const o = {}; for (const [ziel, quelle] of [['strasse', 'strasse'], ['plz', 'plz'], ['ort', 'ort'], ['zone', 'fz']]) { const w = String(kunde?.[quelle] ?? '').trim(); if (w) o[ziel] = w; }
  return o;
}
const ZWECK = { ibn: 'Inbetriebnahme', instandsetzung: 'Instandsetzung', stoerung: 'Störungseinsatz', abnahme: 'Sachverständigenabnahme', sv: 'Sachverständigenabnahme', unterweisung: 'Unterweisung', uebergabe: 'Übergabe', aufschaltung: 'Aufschaltung', wartung: 'Wartung', inspektion: 'Inspektion' };
/** Zweck eines Termins aus der Art des Schritts – nur, wenn die (einstellbare) Liste der Zwecke ihn kennt */
export const terminZweck = (schrittArt, zwecke) => (zwecke || []).includes(ZWECK[schrittArt]) ? ZWECK[schrittArt] : '';
/** Sachverständiger der jüngsten Sachverständigenabnahme an dieser Anlage ('' = keiner bekannt) */
export function letzterSachverstaendiger(einsaetze, anlageId) {
  return (einsaetze || []).filter(e => e && e.anlage === anlageId && (e.art === 'abnahme' || e.art === 'sv') && !e.geloescht && String(e.svName || '').trim())
    .sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || '')))[0]?.svName.trim() || '';
}
/** Ein Vorschlag folgt der gewählten Art, solange das Feld leer ist oder noch den vorigen Vorschlag trägt; eigener Text bleibt */
export const folgtArt = (wert, alterVorschlag, neuerVorschlag) => (!String(wert || '').trim() || wert === alterVorschlag ? neuerVorschlag : wert);

// ---------- Entscheidung des Auftraggebers vom 20.12.2026 (Befunde Teil G, C1 und C2)
/** Auftragsnummer vorschlagen: die Nummer des zuletzt angelegten echten Auftrags, letzte Zifferngruppe um eins erhöht (führende Nullen bleiben),
 *  vergebene Nummern übersprungen. Interne Aufträge und Nummern ohne Ziffern sind kein Vorbild. '' = kein Vorschlag */
export function naechsteAuftragsnummer(auftraege) {
  const alle = (auftraege || []).filter(Boolean), L = alle.filter(a => !a.intern && !a.geloescht && /\d/.test(String(a.nummer || '')));
  if (!L.length) return '';
  const zeit = a => String(a.angelegt || a.datum || '');
  L.sort((x, y) => zeit(y).localeCompare(zeit(x)) || String(y.nummer).localeCompare(String(x.nummer), 'de', { numeric: true }));
  const vergeben = new Set(alle.map(a => String(a.nummer || '')));
  let n = String(L[0].nummer);
  for (let i = 0; i < 1000; i++) {
    n = n.replace(/(\d+)(?!.*\d)/, z => String(BigInt(z) + 1n).padStart(z.length, '0'));
    if (!vergeben.has(n)) return n;
  }
  return '';
}
/** Neuer Einsatz: hat die Anlage genau einen offenen Auftrag, ist er vorgewählt (offene = offene, nicht interne Aufträge der Anlage) */
export const einzigerAuftrag = offene => ((offene || []).length === 1 ? offene[0].id : '');
