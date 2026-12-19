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
 *  werte = aktuelle Daten der Anlage { zentrale, gruppen, firmware, tab }; letzte = ibk der letzten Inbetriebnahme.
 *  → { ibk, aus: { id: 'anlage' | 'letzte' }, anzahl } */
export function kopfVorbelegung(kopf, { werte = {}, letzte = null } = {}) {
  const ibk = {}, aus = {}, L = letzte || {}, setze = (id, w, q) => { ibk[id] = w; aus[id] = q; };
  for (const [id, name, art, o = {}] of kopf || []) {
    if (AUFTRAG.test(String(name || ''))) continue;
    let alt = L[id];
    if (art === 'm') alt = (Array.isArray(alt) ? alt : []).filter(w => (o.o || []).includes(w));
    else if (art === 'x') alt = (o.o || []).includes(alt) ? alt : '';
    else alt = typeof alt === 'string' ? alt.trim() : '';
    const neu = o.aus ? werte[o.aus] : /firmware|softwarestand/i.test(name) ? werte.firmware : /^TAB\b/.test(name) ? werte.tab : '';
    if (!leer(neu)) {
      // Zentrale: der frühere Eintrag ist oft vollständiger (Seriennummer) – er gilt, solange er zur Anlage passt
      if (o.aus === 'zentrale' && !leer(alt) && String(alt).toLowerCase().startsWith(String(neu).toLowerCase())) setze(id, alt, 'letzte'); else setze(id, neu, 'anlage');
    } else if (!leer(alt)) setze(id, alt, 'letzte');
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
