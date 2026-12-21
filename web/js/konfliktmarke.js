// BMA Servicebuch – Marke „⚠“ an Feldern mit offenem Konflikt (gleichzeitige Änderung, 21.12.2026). Rein, ohne Imports.
// Konflikt = Zeile aus /api/konflikte: { id, datensatz, art, feld, verworfen (JSON-Text), behalten (JSON-Text), von, zeit }.

/** Liste → Map(Datensatz → Map(Feld → Konflikte, neueste zuerst)) */
export function konflikteJeDatensatz(liste) {
  const m = new Map();
  for (const z of [...(liste || [])].sort((a, b) => String(b.zeit || '').localeCompare(String(a.zeit || '')) || (b.id || 0) - (a.id || 0))) {
    if (!z || !z.datensatz) continue;
    if (!m.has(z.datensatz)) m.set(z.datensatz, new Map());
    const f = m.get(z.datensatz);
    if (!f.has(z.feld)) f.set(z.feld, []);
    f.get(z.feld).push(z);
  }
  return m;
}

/** Wert eines Konflikts (JSON-Text) lesbar; Zeichenketten ohne Anführungszeichen */
export function wertText(j) {
  let v;
  try { v = JSON.parse(j); } catch (e) { return String(j ?? ''); }
  if (v === null || v === undefined || v === '') return '(leer)';
  return typeof v === 'string' ? v : JSON.stringify(v);
}

const kurz = (s, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const datum = s => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d))?/); return m ? `${m[3]}.${m[2]}.${m[1]}${m[4] ? ' ' + m[4] : ''}` : ''; };

/** Text beim Drüberfahren: der neueste Konflikt des Felds */
export function markeTitel(k, feldName) {
  const z = k[0];
  const mehr = k.length > 1 ? ` (insgesamt ${k.length})` : '';
  return `Gleichzeitig geändert am ${datum(z.zeit)} (${z.von || '?'}): ${feldName ? feldName + ' – ' : ''}verworfen „${kurz(wertText(z.verworfen))}“${mehr} – Klick für Einzelheiten`;
}

/** Marke hinter einer Feldbeschriftung; '' ohne Konflikt */
export function markeHtml(id, feld, k, feldName, esc) {
  if (!k || !k.length) return '';
  const t = markeTitel(k, feldName);
  return `<button type="button" class="kf-marke" data-a="kfMarke" data-ds="${esc(id)}" data-feld="${esc(feld)}" title="${esc(t)}" aria-label="${esc('Gleichzeitige Änderung: ' + t)}">⚠</button>`;
}

/** Kopfmarke einer Datensatzseite: zählt alle offenen Konflikte des Datensatzes (auch Felder ohne Formularfeld) */
export function kopfMarkeHtml(id, map, esc) {
  const f = map && map.get(id);
  if (!f || !f.size) return '';
  let n = 0;
  for (const k of f.values()) n += k.length;
  const t = `${n} gleichzeitige Änderung${n === 1 ? '' : 'en'}`;
  return `<button type="button" class="kf-marke kf-kopf" data-a="kfMarke" data-ds="${esc(id)}" title="${esc(t + ' – Klick für Einzelheiten')}">⚠ ${t}</button>`;
}
