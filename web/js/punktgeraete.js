// BMA Servicebuch – Prüfpunkte folgen der Geräteliste (Entwurf 29.12.2026, Gerätetabelle): Welche Geräte fehlen an der BMA, welche Prüfpunkte entfallen dadurch, was ergänzt ein neues Gerät. Rein, ohne Oberfläche.
// Vorsicht vor falschem „Nicht vorhanden“: Eine Gruppe zählt erst als erfasst, wenn mindestens ein Gerät von ihr eingetragen ist oder „keine vorhanden“ gewählt wurde (Feld glk_<gruppe>). Bis dahin bleiben ihre Prüfpunkte.
import { istUeGeraet, istZentrale, unterartAusName, sonderTyp } from './geraete.js';

const s = v => String(v ?? '').trim();
const lebt = g => g && typeof g === 'object' && !g.weg && !g.entfernen;
const unter = g => s(g.kat) === 'fwp' ? s(g.unterart) || unterartAusName(`${s(g.bez)} ${s(g.typ)}`) : !s(g.kat) || g.kat === 'sonstige' ? unterartAusName(s(g.bez)) : '';
const signal = g => g.kat === 'signalgeber' || ((!s(g.kat) || g.kat === 'sonstige') && /blitzleuchte|sirene|signalgeber|alarmgeber|hupe/i.test(s(g.bez)));
const AKUSTISCH = /sirene|akust|hupe|sprach|mehrton|starkton|summer|sounder|schall|kombi/i, OPTISCH = /blitz|optisch|leucht|lampe|rundum|anzeige|flash|kombi/i;
/** Signalgeber nach Bezeichnung: { a, o }; ohne Hinweis im Namen gilt beides (kein Raten zulasten der Prüfung) */
export function signalArt(g) { const b = `${s(g.bez)} ${s(g.typ)}`, a = AKUSTISCH.test(b), o = OPTISCH.test(b); return a || o ? { a, o } : { a: true, o: true }; }

export const GRUPPEN = { fwp: 'Feuerwehrperipherie', signalgeber: 'Signalgeber', sonder: 'Sondermelder' };
/** Regeln: Gerät → Prüfpunkte der Wartung (punkte) und der Inbetriebnahme (ibn: Abschnitt/Punkt). da: Gerät vorhanden? art: Vorbelegung der Eingabezeile */
export const REGELN = [
  { id: 'FBF', gruppe: 'fwp', name: 'FBF', lang: 'Feuerwehr-Bedienfeld', art: 'fwp/FBF', da: g => ['FBF', 'FIBS'].includes(unter(g)), punkte: ['p90a347c5'], ibn: ['feuerwehr/f01'] },
  { id: 'FAT', gruppe: 'fwp', name: 'FAT', lang: 'Feuerwehr-Anzeigetableau', art: 'fwp/FAT', da: g => ['FAT', 'FIBS'].includes(unter(g)), punkte: ['p5b5fb1c9'], ibn: ['feuerwehr/f02'] },
  { id: 'FSD', gruppe: 'fwp', name: 'FSD', lang: 'Feuerwehr-Schlüsseldepot', art: 'fwp/FSD', da: g => unter(g) === 'FSD', punkte: ['p9439806a', 'p33423a27'], ibn: ['feuerwehr/f05', 'feuerwehr/f08'] },
  { id: 'SDA', gruppe: 'fwp', name: 'FSD-Adapter', lang: '', art: 'fwp/SDA', da: g => ['SDA', 'FSD'].includes(unter(g)), punkte: [], ibn: ['feuerwehr/f07'] },      // oft nicht einzeln erfasst: ein FSD genügt
  { id: 'FSDH', gruppe: 'fwp', name: 'FSD-Heizung', lang: '', art: 'fwp/FSD-Heizung', da: g => ['FSD-Heizung', 'FSD'].includes(unter(g)), punkte: ['pf1de7dbf'], ibn: [] },
  { id: 'FSE', gruppe: 'fwp', name: 'FSE', lang: 'Freischaltelement', art: 'fwp/FSE', da: g => unter(g) === 'FSE', punkte: ['p9e16f157', 'pb0d6078c'], ibn: ['feuerwehr/f09'] },
  { id: 'AKU', gruppe: 'signalgeber', name: 'Akustische Signalgeber', lang: '', art: 'signalgeber', da: g => signal(g) && signalArt(g).a, punkte: ['pf9208d79'], ibn: ['alarm/a01'] },
  { id: 'OPT', gruppe: 'signalgeber', name: 'Optische Signalgeber', lang: 'Blitzleuchten', art: 'signalgeber', da: g => signal(g) && signalArt(g).o, punkte: ['p4cf4878b', 'p6becc75d'], ibn: ['feuerwehr/f06', 'alarm/a06'] },
  { id: 'SON', gruppe: 'sonder', name: 'Sondermelder', lang: 'Ansaugrauchmelder, linienförmige Melder', art: 'sonder', da: g => g.kat === 'sonder', punkte: ['pfdfcb136'], ibn: [] }];
const inGruppe = (gr, g) => gr === 'signalgeber' ? signal(g) : gr === 'sonder' ? g.kat === 'sonder' : g.kat === 'fwp' || !!unter(g);

/** Gruppe eines Geräts (Feld glk_<gruppe>) oder '' */
export const gruppeVon = g => Object.keys(GRUPPEN).find(gr => inGruppe(gr, g)) || '';

/** Teilnehmer der Ringe: Signalgeber am Ring gelten als vorhanden, ohne Unterscheidung */
const ringSignal = a => [a.teilnehmer, ...Object.entries(a).filter(([k]) => k.startsWith('tn_')).map(([, v]) => v)].some(L => Array.isArray(L) && L.some(t => t?.rolle === 'signalgeber'));
/** Stand je Gruppe und Regel für eine Anlage a (geraeteliste, gruppen, teilnehmer, glk_*):
 *  { gruppen: { fwp: 'erfasst'|'keine'|'offen' }, fehlt: [Regel] }. Nur bei der BMA; sonst null */
export function geraeteStand(a) {
  if (a?.typ !== 'BMA') return null;
  const G = (a.geraeteliste || []).filter(lebt), gruppen = {}, fehlt = [], ring = ringSignal(a), sonder = (a.gruppen || []).some(g => sonderTyp(g?.art) || (g?.melder || []).some?.(m => sonderTyp(m?.art)));
  for (const gr of Object.keys(GRUPPEN)) gruppen[gr] = G.some(g => inGruppe(gr, g)) || (gr === 'signalgeber' && ring) || (gr === 'sonder' && sonder) ? 'erfasst' : a['glk_' + gr] ? 'keine' : 'offen';
  for (const r of REGELN) {
    if (gruppen[r.gruppe] === 'offen' || G.some(r.da) || (r.gruppe === 'signalgeber' && ring) || (r.gruppe === 'sonder' && sonder)) continue;
    fehlt.push(r);
  }
  return { gruppen, fehlt };
}
/** Regel, wegen der ein Prüfpunkt der Wartung (id) bzw. der Inbetriebnahme („abschnitt/punkt“) entfällt, sonst null. st: Ergebnis von geraeteStand */
export const punktOhneGeraet = (st, id) => st?.fehlt.find(r => r.punkte.includes(id)) || null;
export const ibnOhneGeraet = (st, id) => st?.fehlt.find(r => r.ibn.includes(id)) || null;

/** Als „Nicht vorhanden“ gemerkte Prüfpunkte (a.ohne), deren Gerät jetzt eingetragen ist, fallen aus der Merkliste → neue Liste oder null (unverändert) */
export function ohneNachGeraet(ohne, neue) {
  const zu = new Set(REGELN.filter(r => (neue || []).filter(lebt).some(r.da)).flatMap(r => r.punkte)), L = (ohne || []).filter(x => !zu.has(x));
  return L.length === (ohne || []).length ? null : L;
}
/** Internes Netzteil zu einer neuen Zentrale: nur wenn an der Anlage noch kein Netzteil steht, das zu ihr gehören könnte → Eintrag ohne Kennung oder null */
export function netzteilZu(g, netz, name) {
  if (!istZentrale(g) || (netz || []).some(n => lebt(n) && (!s(n.zentrale) || s(n.zentrale) === s(g.id)))) return null;
  return { ort: name || s(g.bez) || s(g.typ) || 'Zentrale', zentrale: s(g.id), auto: true };
}
/** automatisch ergänztes Netzteil ohne eigene Angaben – geht mit seiner Zentrale */
export const netzteilLeer = n => !!n?.auto && !['akku', 'akkutyp', 'ah', 'einbau', 'ul', 'ir', 'ia'].some(k => s(n[k]));
export const ueFehltMeldung = g => istUeGeraet(g) && !(g.meldungen || []).length;
