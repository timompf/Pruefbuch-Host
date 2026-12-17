// BMA Servicebuch – jeder Vorgang hängt an einem Auftrag (Lastenheft 16.12.2026, 1.0a). Oberflächenteil; die reine Logik steht in internauftrag.js.
// Wird ein Vorgang (Wartung, Inspektion, IBN, Anlagenänderung, Einsatz) ohne Auftrag gestartet oder ein alter Vorgang ohne Auftrag fortgesetzt,
// entsteht ein interner Auftrag. Zeiten vor Ort (vo_*), Stunden, Material und Notizen landen dann dort wie bei den Phasen eines Auftrags.
import { heute, jetztIso } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as IA from './internauftrag.js';

/** Tausenderblock dieses Geräts für interne Auftragsnummern (fest je Browser) */
export const geraetNr = () => { let k = ''; try { k = localStorage.getItem('servicebuch-geraet') || ''; if (!k) { k = Math.random().toString(36).slice(2, 10); localStorage.setItem('servicebuch-geraet', k); } } catch (e) { k = 'x'; } let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 9 + 1; };
/** nächste interne Auftragsnummer dieses Geräts */
export const internNummer = (datum = heute(), block = geraetNr()) => IA.internNummer(datum, block, liste('auftrag').map(x => x.nummer || ''));
/** interner Auftrag zum Vorgang: vorhandenen zurückgeben, sonst anlegen und am Vorgang setzen → Kennung des Auftrags (null ohne Vorgang oder ohne Schreibrecht) */
export function vorgangAuftragSichern(art, id) {
  const v = hol(id); if (!v || !['pruefung', 'einsatz'].includes(art)) return null;
  if (v.auftrag) return v.auftrag;
  if (!F.darf(1)) return null;
  const datum = v.datum || heute(), st = F.listen().auftragstatus[0], tech = Array.isArray(v.techniker) ? v.techniker[0] : v.techniker;
  const au = speichere('auftrag', null, { ...IA.internerAuftrag({ anlage: v.anlage, datum, titel: v.titel || v.artName || '', art: v.art }, internNummer(datum), st),
    techniker: tech || S.benutzer?.name || '', positionen: [], verlauf: [{ stand: st, zeit: jetztIso(), von: S.benutzer?.name || '' }] });
  speichere(art, id, { auftrag: au });
  return au;
}
