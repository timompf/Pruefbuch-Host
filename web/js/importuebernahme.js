// BMA Servicebuch – Änderungsliste eines Imports anwenden: ganz oder gar nicht (Spec 4.9). Rein: kein DOM, kein Zugriff auf speicher.js –
// der Speicher wird übergeben (im Browser ein Adapter über speicher.js, im Test und Simulator ein Speicher im Arbeitsspeicher).
//
// speicher = { hol(id) → Datensatz mit _v | null, speichere(art, id, felder), alle(art),
//              schnappschuss(id) → undurchsichtiger Stand (Felder, ausstehende Änderungen, Löschvermerk) | null, wenn es den Datensatz nicht gibt,
//              zuruecksetzen(id, schnappschuss), entferne(id) – einen in diesem Import neu angelegten, nie abgeglichenen Datensatz spurlos entfernen }
// Läuft vollständig synchron: zwischen den Schreibvorgängen gibt es kein await, ein Abgleich (Zeitgeber in speicher.js) kann nicht dazwischen beginnen.
import { leereZahlen } from './importaenderungen.js';

export const FEHLER_STAND = 'Daten haben sich geändert, bitte neu prüfen';
const PROTOKOLL_MAX = 50;

/** ops anwenden. stand: {id: Version} aus aenderungenAus. → { ok: true, zahlen } | { ok: false, fehler } */
export function anwenden(ops, speicher, { stand = {} } = {}) {
  // Prüfung vor dem Schreiben: Bestand seit dem Planen unverändert, vorausgesetzte Datensätze vorhanden, neue noch nicht vorhanden
  for (const [id, v] of Object.entries(stand)) { const x = speicher.hol(id); if (!x || (x._v ?? 0) !== (v ?? 0)) return { ok: false, fehler: FEHLER_STAND }; }
  for (const o of ops) { if (o.protokoll) continue; const x = speicher.hol(o.id); if (o.op === 'neu' ? x : !x) return { ok: false, fehler: FEHLER_STAND }; }
  const schnapp = new Map(), zahlen = leereZahlen();
  try {
    for (const o of ops) {
      if (!schnapp.has(o.id)) schnapp.set(o.id, speicher.schnappschuss(o.id));
      const vorher = JSON.stringify(speicher.hol(o.id));
      let felder = o.felder;
      if (o.protokoll) {   // Importprotokoll: Zahlen aus den bis hierher tatsächlich geschriebenen Datensätzen
        const alt = speicher.hol(o.id)?.liste;
        felder = { liste: [...(Array.isArray(alt) ? alt : []), { ...o.protokoll, zahlen: { ...zahlen } }].slice(-PROTOKOLL_MAX) };
      }
      speicher.speichere(o.art, o.id, felder);
      if (!o.protokoll && JSON.stringify(speicher.hol(o.id)) !== vorher) for (const [k, n] of Object.entries(o.zaehlt || {})) zahlen[k] = (zahlen[k] || 0) + n;
    }
    return { ok: true, zahlen };
  } catch (e) {
    const offen = [];
    for (const [id, s] of [...schnapp].reverse()) {
      try { if (s === null) speicher.entferne(id); else speicher.zuruecksetzen(id, s); } catch (e2) { offen.push(id); }
    }
    return { ok: false, fehler: `Übernahme abgebrochen (${e.message}); es wurde nichts übernommen.` + (offen.length ? ` Nicht zurückgesetzt: ${offen.join(', ')}.` : '') };
  }
}
