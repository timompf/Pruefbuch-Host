// BMA Servicebuch – Steuerungsarten, Ausgang und Erkennung aus Importtexten (Entwurf 29.12.2026). Rein, ohne Imports.
// Was gesteuert wird (Art) und wie der Ausgang schaltet (potentialfrei, 24 V, 12 V …) sind zwei Angaben.
const s = v => (v == null ? '' : String(v)).trim();

export const UE_ALLGEMEIN = 'ÜE-Meldung';   // Altbestand und zusammengeführte Meldungen
/** Gruppen der Auswahl „Steuerungsart“; Reihenfolge = Reihenfolge der Übersicht */
export const GRUPPEN = [
  { name: 'Übertragung und Meldungen', werte: ['Übertragung Brand', 'Übertragung Störung', 'Übertragung Abschaltung', 'Übertragung Sabotage', 'Übertragung Technik', UE_ALLGEMEIN, 'Sammelalarm', 'Sammelstörung', 'Anzeige/Tableau', 'Gebäudeleittechnik (GLT)'] },
  { name: 'Feuerwehr', werte: ['Feuerwehr-Schlüsseldepot', 'Feuerwehr-Blitzleuchte'] },
  { name: 'Alarmierung', werte: ['Sirene/Akustik', 'Blitzleuchte', 'SAA/ELA', 'Personenruf', 'Musikabschaltung'] },
  { name: 'Rauch und Lüftung', werte: ['Brandschutzklappe', 'Entrauchungsklappe', 'Lüftung', 'RWA', 'Rauchschutz-Druckanlage', 'Rauchschürze/Vorhang'] },
  { name: 'Türen und Tore', werte: ['Feststellanlage', 'Fluchttür', 'Türsteuerung', 'Tor/Schranke', 'Zutrittskontrolle'] },
  { name: 'Aufzüge', werte: ['Aufzug', 'Feuerwehraufzug'] },
  { name: 'Löschen', werte: ['Löschanlage', 'Löschwasser/Pumpe'] },
  { name: 'Technik', werte: ['Gaszufuhr', 'Maschinen/Energie', 'Beleuchtung', 'Jalousie/Sonnenschutz', 'Sonstiges', 'Reserve'] }];
/** Auswahl mit eigenen Arten (Einstellungen › Kataloge › Auswahllisten) */
export const artenListe = (eigene = []) => { const da = new Set(GRUPPEN.flatMap(g => g.werte).map(x => x.toLowerCase())), E = (Array.isArray(eigene) ? eigene : []).map(s).filter(x => x && !da.has(x.toLowerCase())); return E.length ? [...GRUPPEN, { name: 'Eigene Arten', werte: E }] : GRUPPEN; };

/** Übertragungsart → übertragene Meldung (Schreibweise der Geräte „Übertragungseinrichtung“) */
export const MELDUNG = { 'Übertragung Brand': 'Brand/Feuer', 'Übertragung Störung': 'Störung', 'Übertragung Abschaltung': 'Abschaltung/Revision', 'Übertragung Sabotage': 'Sabotage', 'Übertragung Technik': 'Technische Meldung' };
/** Übertragungsart zu einem Meldungstext; „ÜE-Meldung“, wenn nichts eindeutig passt */
export function artAusMeldung(text) {
  const t = s(text);
  if (/störung|stoerung|fault/i.test(t)) return 'Übertragung Störung';
  if (/abschalt|revision/i.test(t)) return 'Übertragung Abschaltung';
  if (/sabo|einbruch|überfall/i.test(t)) return 'Übertragung Sabotage';
  if (/techni|(^|\W)TAL(\W|$)/i.test(t)) return 'Übertragung Technik';
  if (/brand(?!fall|schutz)|feuer(?!wehr)|hauptmelder|(^|\W)alarm/i.test(t)) return 'Übertragung Brand';
  return UE_ALLGEMEIN;
}
/** Übertragungsart für mehrere Meldungen: alle gleich → diese, sonst „ÜE-Meldung“ */
export const artAusMeldungen = M => { const A = [...new Set((M || []).map(artAusMeldung))]; return A.length === 1 ? A[0] : UE_ALLGEMEIN; };
export const istUebertragung = x => { const a = s(x && typeof x === 'object' ? x.art : x); return a === UE_ALLGEMEIN || Object.hasOwn(MELDUNG, a); };
/** Anzeige der Art: Altbestand „ÜE-Meldung“ zeigt die Übertragung, die sich aus seiner Meldung ergibt (gespeichert bleibt der Wert) */
export const artVon = x => { const a = s(x?.art); return a === UE_ALLGEMEIN && (x.meldungen || []).length ? artAusMeldungen(x.meldungen) : a; };
/** Altbestand: Steht im Namen nur eine Zahl („101“), ist das die Nummer an der Zentrale (29.12.2026); gespeichert bleibt der Eintrag, wie er ist */
const nurZahl = x => /^\d{1,5}$/.test(s(x?.gruppe));
export const nrVon = x => s(x?.nr) || (nurZahl(x) ? s(x.gruppe) : '');
/** Name in der Übersicht: Bezeichnung, sonst die Art */
export const nameVon = x => (nurZahl(x) && nrVon(x) === s(x.gruppe) ? '' : s(x?.gruppe)) || artVon(x) || 'ohne Bezeichnung';
/** Name einer Steuergruppe ohne Bezeichnung: ihre Art, bei „Sonstiges“ oder ohne Art die Nummer */
export const nameOhne = x => s(x?.art) && x.art !== 'Sonstiges' ? s(x.art) : s(x?.nr) ? `Steuerung ${s(x.nr)}` : 'Steuerung';
/** höchste Nummer + 1; leer, wenn es keine Nummern gibt („101–103“ zählt als 103) */
export const naechsteNr = N => { const Z = N.flatMap(n => (s(n).match(/\d+/g) || []).map(Number)); return Z.length ? String(Math.max(...Z) + 1) : ''; };
/** Überschrift, unter der eine Steuergruppe in der Übersicht steht */
export const gruppeVon = x => { const a = artVon(x); return GRUPPEN.find(g => g.werte.includes(a))?.name || (a ? 'Eigene Arten' : 'Technik'); };

// ---------- Ausgang
export const SCHALT = ['potentialfrei', '24 V schaltend', '12 V schaltend', '230 V schaltend', 'Bus/Schnittstelle'];
export const KONTAKT = ['Öffner', 'Schließer', 'Wechsler'];
export const PRINZIP = [['Arbeitsstrom', 'Arbeitsstrom (zieht bei Auslösung an)'], ['Ruhestrom', 'Ruhestrom (fällt bei Auslösung ab)']];
export const ZIELE = ['Feuerwehr', 'Notruf- und Serviceleitstelle', 'Ständig besetzte Stelle im Haus', 'Betreiber', 'Fachfirma'];
export const mitSpannung = x => /^(12|24|230) V/.test(s(x?.schalt));
/** Kurzfassung des Ausgangs: „24 V schaltend · Schließer · Ruhestrom · überwacht“ */
export const ausgangText = x => [s(x?.schalt), s(x?.kontakt), s(x?.ruhe), x?.ueberw === 'Ja' ? 'überwacht' : x?.ueberw === 'Nein' ? 'nicht überwacht' : ''].filter(Boolean).join(' · ');
/** „Am FBF abschaltbar“ nur bei Brandfallsteuerungen – nicht bei Übertragung, Schlüsseldepot und Feuerwehr-Blitzleuchte */
export const fbfFrage = x => !istUebertragung(x) && !['Feuerwehr-Schlüsseldepot', 'Feuerwehr-Blitzleuchte', 'Sammelalarm', 'Sammelstörung', 'Anzeige/Tableau', 'Gebäudeleittechnik (GLT)', 'Reserve'].includes(s(x?.art));
/** nicht belegter Ausgang */
export const istReserve = x => s(x?.art) === 'Reserve';
/** Welche Angaben fehlen? (ausgeloest: Auslöser aus der Steuermatrix bekannt) → ['Auslöser', 'Ausgang'] */
export const fehlt = (x, ausgeloest) => istReserve(x) ? [] : [!ausgeloest && !s(x?.durch) ? 'Auslöser' : '', !s(x?.schalt) ? 'Ausgang' : ''].filter(Boolean);

// ---------- Erkennung aus Importen
const W = r => new RegExp(`(^|[^\\wÄÖÜäöüß])(?:${r})`, 'i'), WE = r => new RegExp(`(^|[^\\wÄÖÜäöüß])(?:${r})(?=$|[^\\wÄÖÜäöüß])`, 'i');
const REGELN = [
  ['Feuerwehr-Schlüsseldepot', WE('FSD|FSK|SD-?Adapter'), /schlüsseldepot|schluesseldepot|keysafe/i],
  ['Feuerwehr-Blitzleuchte', WE('FBL'), /feuerwehr[-\s]*blitz|rundumkennleuchte/i],
  ['Entrauchungsklappe', WE('EK|ERK'), /entrauchungsklapp|smoke_?(?:extract|exhaust)/i],
  ['Rauchschürze/Vorhang', /rauchschürz|brandschutzvorh|rauchschutzvorh/i],
  ['Rauchschutz-Druckanlage', WE('RDA|RSA'), /druckbelüft|rauchschutz-?druck|überdruckanl/i],
  ['RWA', WE('RWA|NRWG|NRA|MRA'), /rauchabzug|entrauchung/i],
  ['Brandschutzklappe', WE('BSK|BRSK'), /brandschutzklapp|damper/i, W('klappen?')],
  ['Löschanlage', WE('SLA|SPZ|GLA'), /löschanl|gaslösch|löschber|sprinkler|sprühwasser|löschsteuer|extinguish/i],
  ['Löschwasser/Pumpe', /löschwasser|druckerhöh|hydrant/i, W('pumpe')],
  ['Feststellanlage', WE('FSA|BST|RST'), /feststell|türhalt|haftmagnet|brandschutztür|rauchschutztür|door_?hold/i],
  ['Fluchttür', WE('FTS|EVTS'), /fluchttür|fluchtweg|notausgang|türverriegel|türentriegel/i],
  ['Türsteuerung', /türsteuer|türansteuer|türöffner|automatiktür|schiebetür/i, WE('türen?')],
  ['Zutrittskontrolle', WE('ZKA?|ZUKO'), /zutritt|access_?control/i],
  ['Tor/Schranke', WE('tore?|rolltore?|schiebetore?'), /schranke|(?:brand|schutz?|sektional|schnelllauf|garagen)-?tor(?![a-zäöüß]{3})/i],
  ['Feuerwehraufzug', /feuerwehraufz/i],
  ['Aufzug', /aufz(?:ug|üg)/i, /elevator/i, W('lift')],
  ['SAA/ELA', WE('SAA|ELA|ENS'), /sprachalarm|durchsage|voice/i],
  ['Personenruf', WE('DECT|DAKS|pager'), /personenruf|schwesternruf|lichtruf|hausruf/i],
  ['Blitzleuchte', /blitz|beacon|strobe|flash/i],
  ['Sirene/Akustik', /sirene|akusti|sounder|hupe|signalgeber|horn\b/i, W('SIR\\.')],
  ['Lüftung', WE('RLT|KLA'), /lüftung|lueftung|klimaanl|klimager|ventilat|zuluft|abluft/i],
  ['Gaszufuhr', W('gas(?!lösch)')],
  ['Beleuchtung', /beleuchtung|(?:^|\W)licht(?!ruf)/i],
  ['Jalousie/Sonnenschutz', /jalousie|sonnenschutz|raffstore|rollladen|rolladen|markise/i],
  ['Musikabschaltung', /musik|beschallung|tonanlage/i],
  ['Anzeige/Tableau', WE('FAT|LMF'), /tableau|anzeigefeld/i],
  ['Gebäudeleittechnik (GLT)', WE('GLT|GA|ZLT|DDC'), /leittechnik|gebäudeautom/i],
  ['Maschinen/Energie', /maschine|stromabschalt|spannungsfrei|not-?aus|energie/i]];
/** Steuerungsart aus einem Text: das zuerst genannte Stichwort zählt („Lüftung Aufzugsraum“ → Lüftung); '' wenn nichts passt */
export function artAusText(text) {
  const t = s(text); let best = null;
  for (const [art, ...R] of REGELN) for (const r of R) { const m = t.match(r); if (!m) continue; const i = m.index + (m[1] && m[0].startsWith(m[1]) ? m[1].length : 0); if (!best || i < best.i) best = { art, i }; }
  return best?.art || '';
}
/** Übertragung in einem Import: BMZ-Subtyp „Hauptmelder“, Text mit ÜE/TUE/Hauptmelder, „Störung/Abschaltung … zu …“, Leitstelle oder FARE/FRE (INSPIRE) */
export const ueErkennen = x => /^hauptmelder$/i.test(s(x?.subtyp)) || /^(FARE|FRE)$/.test(s(x?.zweck)) || WE('ÜE|TUE|AWUG|AWAG|TNWG|Übert\\.|Hauptmelder').test(s(x?.text)) || /übertragungseinricht|leitstelle/i.test(s(x?.text)) || /^(Störung|Abschaltung)\b.*\bzu\b/i.test(s(x?.text));
/** nicht belegter Ausgang: „Reserve …“, „Frei“, „nicht belegt“ */
export const reserveErkennen = text => { const t = s(text).replace(/^steu\.?\s*\d+\s*/i, ''); return /^reserve(?![a-zäöüß])/i.test(t) || /^(frei|unbenutzt|unbelegt|nicht (belegt|benutzt|verwendet))$/i.test(t); };
/** Art eines Teilnehmers { rolle, ort, typ, subtyp, zweck, konfig, ausl }; '' = nicht erkannt */
export function artAusImport(t) {
  const x = { subtyp: t?.subtyp, zweck: t?.zweck, text: t?.ort };
  if (reserveErkennen(x.text)) return 'Reserve';
  if (ueErkennen(x)) return s(x.zweck) === 'FRE' ? 'Übertragung Störung' : s(x.zweck) === 'FARE' ? 'Übertragung Brand' : artAusMeldung(artAusMeldung(x.text) === UE_ALLGEMEIN ? s(x.subtyp) : x.text);
  if (t?.rolle === 'signalgeber') { const a = artAusText([t.ort, t.typ, t.zweck].map(s).join(' ')), roh = [t.ort, t.typ, t.zweck].map(s).join(' ');
    // Alarmierungskoppler mit einer Ansteuerung im Text („Freigabe FSD“, „Koppler Türen“, „Tableau“) sind keine Sirene
    const ziel = /freigabe|ansteuer|abschalt|steuerung|koppler|tableau/i.test(s(t.ort)) ? artAusText(t.ort) : ''; if (ziel) return ziel;
    return ['Feuerwehr-Blitzleuchte', 'SAA/ELA'].includes(a) ? a : /blitz|beacon|strobe|flash/i.test(roh) && !/sirene|sounder/i.test(roh) ? 'Blitzleuchte' : 'Sirene/Akustik'; }
  const a = artAusText(t?.ort) || artAusText(s(t?.zweck).replace(/_/g, ' ')) || artAusText(s(t?.zweck));
  if (a) return a;
  if (/sammel.{0,3}störung/i.test(s(t?.ort))) return 'Sammelstörung';
  if (/sammel.{0,3}(alarm|feuer|brand)/i.test(s(t?.ort))) return 'Sammelalarm';
  const g = artAusGeraet(t?.typ); if (g) return g;
  return /alarmierung|hauptsirene/i.test(`${s(t?.konfig)} ${s(t?.subtyp)}`) ? 'Sirene/Akustik' : '';
}
/** Signalgeber am Ringbus, die der Hekatron-Export als „Steuerung“ ohne Text führt: BX-SOL und Melder mit Signalgeber (Endung -S) → Sirene, BX-FOL → Blitzleuchte */
const artAusGeraet = typ => { const t = s(typ); return /^(BX-?)?SOL\b/i.test(t) || /^(MTD|CMD)\s?533X?-S(CT)?\b/i.test(t) ? 'Sirene/Akustik' : /^(BX-?)?(FOL|FLES)\b/i.test(t) ? 'Blitzleuchte' : ''; };
/** Ausgang, der sicher aus dem Gerätetyp folgt: Relaismodule schalten potentialfrei. Sonst '' – es wird nicht geraten. */
export const schaltAusTyp = typ => /REL4|relais|FCT\b|\d\s*Rel\b|relay/i.test(s(typ)) ? 'potentialfrei' : '';
