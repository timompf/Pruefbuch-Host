// BMA Servicebuch – „Schritt löschen“ (30.12.2026): unter „⋯“ im Schritt, auf der Seite eines geplanten Schritts und über den Haken in „Auftrag bearbeiten“.
// Regeln in schrittloesen.js (rein). Der Vorgang liegt danach im Papierkorb.
import { A, UI, esc, frage, toast } from './kern.js';
import { S, hol, liste, speichere, loesche, dateienListe, dateiAngaben, warteschlange } from './speicher.js';
import * as F from './fach.js';
import * as AR from './arbeiten.js';
import * as K from './kette.js';
import * as R from './schrittloesen.js';
import { schrittVon } from './loeschregeln.js';
import { schrittZeitBeenden } from './vorortui.js';
import { ketteVon } from './auftrag.js';

const quelleVon = vid => liste('einsatz', e => e.id === vid).length ? 'einsatz' : 'pruefung';
const vorgaenge = auId => [...liste('einsatz', e => e.auftrag === auId), ...liste('pruefung', p => p.auftrag === auId)];
/** Eintrag der Kette zu einem Vorgang – auch eine Inbetriebnahme, die ihren geplanten Schritt nur über die Art gefunden hat */
const schrittZu = (au, vid) => ketteVon(au).find(s => s.vorgang === vid);
/** Vorgang zu einem Schritt ('' = noch keiner oder nicht erreichbar) */
export const vorgangZu = (au, sid) => { const s = ketteVon(au).find(x => x.id === sid); return s && s.stand !== 'fehlt' ? s.vorgang : ''; };
const allein = (au, vid) => !au || !!au.intern && !vorgaenge(au.id).some(v => v.id !== vid);
function rechtFuer(au, vid, sid = '') {
  const v = vid && hol(vid); if (v?.auftrag && !au) return false;      // Auftrag auf diesem Gerät nicht geladen
  const s = sid || (au && vid && schrittZu(au, vid)?.id) || '';
  return R.darf({ stufe: F.stufe(), fertig: !!au && F.auftragFertig(au), intern: !au || !!au.intern, auftraege: F.darfTaetig('auftraege'), quelle: v ? quelleVon(vid) : '', geplant: !!au?.['sch_' + s] }) && !(v && F.anfrageGesperrt(v));
}
/** Sperre, die sich ohne Abfrage der Anhänge zeigt (für Menü und Haken) */
const grenzen = vid => ({ v: hol(vid) || {}, quelle: quelleVon(vid), darfPruefung: F.darfLoeschen('pruefung') });
export const gesperrt = vid => R.sperre(grenzen(vid));
const NAME = au => au && !au.intern ? 'Schritt' : 'Einsatz';
/** Menüpunkt für den Kopf eines Schritts mit Vorgang; '' = nicht erlaubt */
export function menuepunkt(auId, vid) {
  const au = hol(auId) || null;
  return rechtFuer(au, vid) && !gesperrt(vid) ? `<a href="#" data-a="scWeg" data-au="${esc(au?.id || '')}" data-vorgang="${esc(vid)}">${NAME(au)} löschen …</a>` : '';
}
/** Knopf auf der Seite eines Schritts ohne (erreichbaren) Vorgang */
export const knopf = (au, sid, text = 'Schritt löschen …', klasse = '') => rechtFuer(au, '', sid) && au['sch_' + sid] ? `<button type="button"${klasse ? ` class="${klasse}"` : ''} data-a="scWeg" data-au="${esc(au.id)}" data-sid="${esc(sid)}">${text}</button>` : '';

/** Was am Vorgang hängt; Anhänge fragt es beim Server bzw. auf dem Gerät ab */
async function inhalt(au, vid) {
  const hier = x => x.vorgang === vid, T = Object.keys(R.auftragFelder(au, vid)), bezug = 'vorgang:' + vid;
  const W = (await warteschlange()).filter(f => f.bezug === bezug);
  let D; try { D = (await dateienListe(null, bezug)).liste || []; } catch (e) { throw new Error(navigator.onLine === false || !e.code ? 'Ohne Verbindung lässt sich nicht prüfen, ob Anhänge am Schritt hängen. Bitte mit Verbindung löschen.' : e.message); }
  const da = new Set(W.map(f => f.id));
  return { buchungen: liste('buchung', b => hier(b) && !b.weg), aufgaben: liste('aufgabe', x => hier(x) && !x.weg), termine: F.terminTeile({ vorgang: vid }), maengel: liste('mangel', m => (hier(m) || m.pruefung === vid) && F.mangelSichtbar(m)),
    zeiten: T.filter(k => k.startsWith('vo_') && !au[k].weg), berichte: T.filter(k => k.startsWith('be_') && !au[k].weg), notizen: T.filter(k => k.startsWith('no_') && !au[k].weg),
    dateien: [...W, ...D.filter(f => !da.has(f.id))], dokumente: liste('dokument', d => !d.weg && schrittVon(d) === vid) };
}
const sperreMit = (au, vid, I) => R.sperre({ ...grenzen(vid), dokumente: I.dokumente.length, buchungen: I.buchungen.length, dateien: I.dateien.length, allein: allein(au, vid) });
const MZ = (L, e, m) => L.length ? `${L.length} ${L.length === 1 ? e : m}` : '';
function folgen(au, vid, name, I) {
  const mit = allein(au, vid), n = hol('vorgaben')?.papierkorbTage || S.server?.papierkorb_tage || 30;
  return [['weg', 'Wird gelöscht', name, mit && au ? 'samt internem Auftrag, Zeiten und Notizen' : 'mit allem, was darin eingetragen ist'],
    ['anders', 'Papierkorb', `${n} Tage wiederherstellbar`],
    !mit && ['bleibt', 'Bleibt im Auftrag', [MZ(I.buchungen, 'Buchung', 'Buchungen'), MZ(I.zeiten, 'Zeit vor Ort', 'Zeiten vor Ort'), MZ(I.berichte, 'Berichtseintrag', 'Berichtseinträge'), MZ(I.aufgaben, 'Aufgabe', 'Aufgaben'), MZ(I.termine, 'Termin', 'Termine'),
      MZ(I.notizen, 'Notiz', 'Notizen'), MZ(I.dateien, 'Anhang', 'Anhänge')].filter(Boolean)],
    ['bleibt', 'Bleibt an der Anlage', MZ(I.maengel, 'Mangel', 'Mängel')]];
}
/** Meldung im offenen Dialog (unter „Auftrag bearbeiten“ läge ein Hinweis unten hinter dem Fenster), sonst als Hinweis */
const melde = t => { const f = [...document.querySelectorAll('dialog[open] form > .fehler')].pop(); if (f) f.textContent = t; else if (t) toast(t, 'fehler'); };
/** Rückfrage → true; nennt vorher, was sperrt */
export async function fragen(au, vid, sid = '') {
  melde('');
  const s = au && ketteVon(au).find(x => vid ? x.vorgang === vid : x.id === sid), titel = `${NAME(au)} löschen`, v = vid && hol(vid);
  const name = s?.voll || (v ? v.artName || K.SCHRITTNAMEN[v.art] || v.art : 'Schritt');
  if (!v) return frage(titel, [['weg', 'Wird gelöscht', name, 'es ist noch nichts eingetragen']], 'Löschen');
  try {
    const I = await inhalt(au, vid), g = sperreMit(au, vid, I); if (g) { melde(g); return false; }
    return await frage(titel, folgen(au, vid, name, I), 'Löschen');
  } catch (e) { melde(e.message); return false; }
}
/** Löschen ohne Rückfrage: zuerst alles, was bleibt, vom Vorgang lösen, dann den Vorgang und den Schritt → true, wenn es geklappt hat */
export async function ausfuehren(auId, vid, sid = '') {
  const au = hol(auId) || null, v = vid && hol(vid);
  if (!v) { if (au && sid) speichere('auftrag', auId, R.streichen(au, sid)); return true; }
  const quelle = quelleVon(vid), mit = allein(au, vid), s = sid || (au && schrittZu(au, vid)?.id) || '';
  try {
    const I = await inhalt(au, vid), g = sperreMit(au, vid, I); if (g) throw new Error(g);
    if (!mit) for (const f of I.dateien) await dateiAngaben(f.id, { bezug: 'auftrag:' + auId });      // scheitert eine, bleibt der Schritt stehen
    schrittZeitBeenden(quelle, vid);
    const an = !mit && F.auftragAnlagen(au).length > 1 && v.anlage ? { anlage: v.anlage } : null, ort = x => an && !x.anlage && !x.ohneAnlage ? an : {};      // die Anlage kam bisher vom Schritt
    if (!mit && F.darfBuchen(au)) for (const b of I.buchungen) speichere('buchung', b.id, { vorgang: '', ...(b.nachweis === 'nachgewiesen' ? {} : ort(b)) });
    for (const x of I.aufgaben) speichere('aufgabe', x.id, { vorgang: '', ...ort(x) });
    for (const t of I.termine) speichere('termin', t.id, AR.aendern(hol(t.id), { vorgang: vid }, { vorgang: '' }));
    for (const m of I.maengel) speichere('mangel', m.id, { ...(m.vorgang ? { vorgang: '' } : {}), ...(m.pruefung ? { pruefung: '' } : {}) });
    if (mit) { if (au) for (const t of F.terminTeile({ auftrag: auId })) speichere('termin', t.id, AR.umhaengen(hol(t.id), auId)); loesche(vid); if (au) loesche(auId); return true; }
    const f = { ...R.auftragFelder(hol(auId), vid), ...R.streichen(hol(auId), s) }; if (Object.keys(f).length) speichere('auftrag', auId, f);
    loesche(vid); return true;
  } catch (e) { toast(`${NAME(au)} nicht gelöscht. ${e.message}`, 'fehler'); return false; }
}
A.scWeg = async el => {
  const { au: auId = '', vorgang: vid = '', sid = '' } = el.dataset, au = hol(auId) || null, v = vid && hol(vid);
  if (!await fragen(au, vid, sid) || !await ausfuehren(au?.id || '', vid, sid)) return;
  toast(`${NAME(au)} gelöscht.`);
  const ziel = au && hol(au.id) ? `#/auftrag/${au.id}` : `#/anlage/${v.anlage}/vorgaenge`;
  if (location.hash === ziel) UI.neuZeichnen(); else location.hash = ziel;
};
