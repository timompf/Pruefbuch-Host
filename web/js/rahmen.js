// BMA Servicebuch – Herkunft einer Editor-Ansicht (Liste 13.12.2026, E1). Rein, ohne Imports.
// Plan, Blockschaltbild und Dokument zeichnen sich im Rahmen der Stelle, von der sie geöffnet wurden: Kopf und Seitenmenü der Anlage bzw. der
// Inbetriebnahme bleiben stehen, „← Zurück“ führt genau dorthin zurück. Den Rahmen selbst zeichnet app.js (rahmenFuer).

/** zurueck: Adresse der Herkunft (aus „?zurueck=“) · satz: { anlage, pruefung?, reiter } des Plans bzw. Dokuments als Ersatz.
 *  → { art: 'anlage' | 'ibn' | 'pruefung' | 'auftrag', id, reiter, zurueck } – nur eigene Adressen (#/…) werden angenommen. */
export function herkunft(zurueck = '', satz = {}) {
  const z = String(zurueck || ''), m = /^#\/(anlage|ibn|pruefung|auftrag)\/([^/?#]+)(?:\/([^/?#]+))?/.exec(z);
  if (m) return { art: m[1], id: m[2], reiter: m[3] || '', zurueck: z };
  if (satz.pruefung) return { art: 'ibn', id: satz.pruefung, reiter: satz.reiter || 'dokumentation', zurueck: `#/ibn/${satz.pruefung}/${satz.reiter || 'dokumentation'}` };
  return { art: 'anlage', id: satz.anlage || '', reiter: satz.reiter || 'plaene', zurueck: `#/anlage/${satz.anlage || ''}/${satz.reiter || 'plaene'}` };
}
