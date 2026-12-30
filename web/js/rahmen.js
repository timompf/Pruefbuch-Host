// BMA Servicebuch – Herkunft einer Editor-Ansicht (Liste 13.12.2026, E1). Rein, ohne Imports.
// Plan, Blockschaltbild und Dokument zeichnen sich im Rahmen der Stelle, von der sie geöffnet wurden: Kopf und Seitenmenü der Anlage bzw. der
// Inbetriebnahme bleiben stehen, „← Zurück“ führt genau dorthin zurück. Den Rahmen selbst zeichnet app.js (rahmenFuer).

/** zurueck: Adresse der Herkunft (aus „?zurueck=“) · satz: { anlage, pruefung?, reiter } des Plans bzw. Dokuments als Ersatz.
 *  → { art: 'anlage' | 'ibn' | 'pruefung' | 'auftrag', id, reiter, abschnitt, zurueck } – nur eigene Adressen (#/…) werden angenommen. */
export function herkunft(zurueck = '', satz = {}) {
  const z = String(zurueck || ''), m = /^#\/(anlage|ibn|pruefung|auftrag)\/([^/?#]+)(?:\/([^/?#]+))?(?:\/([^/?#]+))?/.exec(z);
  if (m) return { art: m[1], id: m[2], reiter: m[3] || '', abschnitt: m[4] || '', zurueck: z };
  if (satz.pruefung) return { art: 'ibn', id: satz.pruefung, reiter: satz.reiter || 'dokumentation', abschnitt: '', zurueck: `#/ibn/${satz.pruefung}/${satz.reiter || 'dokumentation'}` };
  return { art: 'anlage', id: satz.anlage || '', reiter: satz.reiter || 'plaene', abschnitt: '', zurueck: `#/anlage/${satz.anlage || ''}/${satz.reiter || 'plaene'}` };
}

/** Ort im Auftrag, dessen Rahmen stehen bleibt (30.12.2026: jeder Weg in einen Vorgang zeigt denselben Aufbau). vorgang: Datensatz der Herkunft,
 *  geladen: sein Auftrag ist auf diesem Gerät vorhanden. → { auftrag, reiter, abschnitt }, '-' = Rahmen „Vorgang ohne Auftrag“; null: Rahmen der Anlage */
export function vorgangsOrt(h, vorgang = null, geladen = true) {
  if (h.art === 'auftrag') return { auftrag: h.id, reiter: h.reiter, abschnitt: h.abschnitt };
  if (!['ibn', 'pruefung'].includes(h.art) || !vorgang) return null;
  return { auftrag: (geladen && vorgang.auftrag) || '-', reiter: 'phase-' + h.id, abschnitt: h.reiter };
}

/** Herkunft „?zurueck=“ aus einer Adresse (location.hash, noch kodiert) lesen (Liste 15.12.2026, P1.5 A4). Ohne URLSearchParams, denn das macht
 *  aus „+“ ein Leerzeichen; die Angabe wird genau einmal mit decodeURIComponent dekodiert. Fehlerhaftes % (URIError) → ''. */
export function herkunftLesen(hash = '') {
  const h = String(hash || ''), i = h.indexOf('?'); if (i < 0) return '';
  const teil = h.slice(i + 1).split('&').find(x => x.startsWith('zurueck=')); if (!teil) return '';
  try { return decodeURIComponent(teil.slice(8)); } catch (e) { return ''; }
}
/** Adresse eines Dokuments mit Herkunft: von wird mit encodeURIComponent kodiert, &, / und + bleiben so beim Lesen erhalten. */
export const herkunftAnhaengen = (id, von) => `#/dokument/${id}?zurueck=${encodeURIComponent(von)}`;
