// BMA Servicebuch – Reiter „Anlagendaten erfassen“ der Inbetriebnahme (seit 1.7.0, Spec 1.3): Melder, Meldegruppen, Netzteile, Steuerungen, Bereiche,
// Gerätelisten und Geräte (mit Typ, bis 14.12.2026 „zusätzliche Komponenten“) werden als Entwurf in der IBN angelegt und gehen erst beim Abschluss in die Anlage über.
// Der Bestand der Anlage ist gesperrt; Bestandsmelder lassen sich in die IBN holen (Umbau/Versetzen) oder als getauscht kennzeichnen.
// Speicherung fein: je Meldegruppe ein Feld eg_<mg>, je Listeneintrag ein Feld el_<liste>_<id> (zwei Geräte überschreiben sich nicht).
import * as SMU from './steuermatrixui.js';
import { A, UI, $, $$, esc, escz, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, jetztIso, uid } from './kern.js';
import { anleitungLink } from './wiki.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as E from './entwurf.js';
import * as NZ from './netzzentrale.js';
import * as ND from './netzdialog.js';
import { GKAT, gruppePruefen, gruppeFolgt, netzPruefen, GFELD, NFELD, GLF, glTabelle, ergaenzungen, weitereZentrale, AL_START, gruppenSchnellDialog, geraetSichtbar, geraetLesen, katName, feldArt, bereichGeraete, bereichFormular, bereichLesen, melderWahlHtml, melderWahlLesen, ringeVon, ueBlockHtml, ueLesen, ueZuordnung, ueEntfernenFragen, ueZusammenDialog } from './anlage.js';
import { ringlisteBlock } from './bsbeditor.js';
import { modulRef } from './blockschaltbild.js';
import { steuerAusGeraet, istUeGeraet, hauptzentraleSetzen, zentraleFelder } from './geraete.js';
import { gruppenWahlHtml, gruppenWahlLesen } from './gruppenwahl.js';
import { reihe } from './bereiche.js';
import { zelleInhalt, raster } from './meldermatrix.js';
import * as MP from './melderpruefung.js';
import * as SG from './steuergruppen.js';
import * as SK from './sgkarte.js';
import * as SA from './steuerarten.js';
import * as SD from './steuerdialog.js';
import * as SL from './steuerliste.js';
import * as SMX from './steuermatrix.js';
import * as AL from './anlagelisten.js';
import * as PG from './punktgeraete.js';
import * as GTB from './geraetetabelle.js';
import * as LU from './lautsprecherui.js';
import * as LS from './lautsprecher.js';
import { importZentraleAnsicht } from './importzentrale.js';
import * as SI from './steuerimport.js';
import * as IV from './importverlauf.js';
import * as UF from './ibnumfang.js';

let PID = '';
const MOD = { reiter: '' };
/** Listen, die im Entwurf ergänzt werden können: [Schlüssel, Titel, Felder, Hauptfeld] */
export function entwurfListen(a) {
  const t = F.typInfo(a.typ), L = [];
  if (t.netz) L.push(['netz', 'Netzteile', NFELD(), 'ort']);
  if (t.steuer) L.push(['steuer', 'Steuergruppen', [], 'gruppe']);
  L.push(['bereiche', 'Bereiche', [['name', 'Bezeichnung', 'text', { pflicht: true, max: 80 }], ['notiz', 'Notizen', 'textlang']], 'name']);
  for (const s of t.seiten || []) if (s.art === 'liste') { const fl = t.felder.filter(f => f.bereich === s.id); L.push(['s' + s.id, s.titel, fl.map(feldArt), (fl.find(f => f.haupt) || fl[0])?.id]); }
  L.unshift(['geraeteliste', GTB.reiterTitel(t), GLF, 'bez']);   // Liste vom 14.12.2026: Geräte mit Kategorie und Typ (vorher „Zusätzliche Komponenten“)
  return L;
}
const bestandVon = (a, liste) => liste.startsWith('s') && liste !== 'steuer' ? ((a.geraete || {})[liste.slice(1)] || []) : (a[liste] || []);
/** Einträge einer Liste: Bestand (gesperrt) plus Entwurfseinträge aus Feldern el_<liste>_<id> */
export function listeEntwurf(p, liste, a = hol(p.anlage)) {
  const pre = `el_${liste}_`, roh = Object.entries(p || {}).filter(([k, v]) => k.startsWith(pre) && v && typeof v === 'object').map(([, v]) => v);
  const neu = roh.filter(v => !v.weg && !v.ersetzt).map(v => ({ ...v, entwurf: true }));
  // Lastenheft 16.12.2026 (1.0): Bestandseinträge lassen sich im Vorgang ändern (el_<liste>_<id> mit ersetzt: true) oder zum Entfernen vormerken (weg)
  const ers = new Map(roh.filter(v => v.ersetzt && v.id != null).map(v => [String(v.id), v]));
  // P2.3: Steuergruppe im Bestand, die „Übernehmen“ ergänzt hat (ez_steuer_<id>) – gesperrt, mit Ergänzung angezeigt („Bestand · ergänzt“)
  const ez = x => liste === 'steuer' && x?.id != null ? p?.[`ez_steuer_${x.id}`] : null;
  return [...bestandVon(a || {}, liste).map(x => { const e = x?.id != null && ers.get(String(x.id));
    if (e) return e.weg ? { ...x, bestand: true, entfernen: true } : { ...e, entwurf: true, geaendert: true };
    return ez(x) ? { ...SG.ergaenzungAnwenden(x, ez(x)), bestand: true, ergaenzt: true } : { ...x, bestand: true }; }), ...neu];
}
/** Umfang der Inbetriebnahme einer Liste mit eigenen Prüfpunkten (ibnumfang.js): { drin, draussen, W }; null für Listen ohne Prüfpunkte und andere Vorgänge */
export function umfangVon(p, a, k) {
  const s = p?.art === 'Inbetriebnahme' && a && (F.KAT.ibn[a.typ] || F.KAT.ibn.ALLG).abschnitte.find(x => UF.listeVon(x.liste) === k); if (!s) return null;
  const W = p['i_' + s.id] || {}; return { ...UF.umfang(p, k, listeEntwurf(p, k, a), { W, dazu: UF.dazuVon(p, a, hol(p.auftrag)) }), W };
}
/** Knopf an einem Bestandseintrag: in die Inbetriebnahme holen bzw. zurück (nicht, solange er beantwortete Prüfpunkte hat) */
export function umfangKnopf(p, k, x, U, name) {
  const el = p[`el_${k}_${x.id}`]; if (!U || x.id == null || x.entfernen || UF.voll(p) || (el && !el.ersetzt)) return '';
  const drin = U.drin.some(y => String(y.id) === String(x.id)); if (drin && UF.beantwortet(U.W[x.id])) return '';
  return `<button class="b klein" data-a="iaUmfang" data-l="${esc(k)}" data-id="${esc(x.id)}" data-an="${drin ? '' : 1}" aria-label="${esc(name)}: ${drin ? 'zurück in den Bestand' : 'in die Inbetriebnahme holen'}">${drin ? 'Zurück in den Bestand' : 'In die Inbetriebnahme holen'}</button>`;
}
A.iaUmfang = el => {   // ohne data-id: alle Einträge der Liste, die noch draußen sind
  const pid = el.closest('[data-pid]')?.dataset.pid || PID, p = hol(pid), k = el.dataset.l, U = umfangVon(p, hol(p.anlage), k); if (!U) return;
  const ids = el.dataset.id ? [el.dataset.id] : U.draussen.map(x => x.id); if (!ids.length) return;
  if (!el.dataset.an && UF.beantwortet(U.W[ids[0]])) return toast('Dafür sind schon Prüfpunkte beantwortet, der Eintrag bleibt in der Inbetriebnahme.', 'fehler');
  const block = el.closest('details')?.id, stelle = block ? $$('[data-a="iaUmfang"]', el.closest('details')).indexOf(el) : -1;
  speichere('pruefung', pid, Object.fromEntries(ids.map(id => [UF.feldName(k, id), !!el.dataset.an])));
  toast(el.dataset.an ? `${mehrzahl(ids.length, 'Eintrag', 'Einträge')} in die Inbetriebnahme geholt.` : 'Zurück in den Bestand gesetzt.'); UI.neuZeichnen();
  if (el.dataset.an && block) requestAnimationFrame(() => {   // Tastatur: weiter beim nächsten Eintrag statt am Seitenanfang
    if (document.activeElement && document.activeElement !== document.body) return;
    const b = document.getElementById(block), K = b ? $$('[data-a="iaUmfang"]', b) : [];
    (K[Math.min(stelle, K.length - 1)] || b?.querySelector('summary') || $('#iinhalt summary'))?.focus({ preventScroll: true });
  });
};
/** Entwurf der Prüfung; noch ohne Felder (z. B. IBN von vor 1.7.0) aus dem Bestand der Anlage */
export const entwurfVon = (p, a = hol(p.anlage)) => E.entwurfMitBestand(p, a?.gruppen);
const speichereGruppe = (w, mg, pid = PID) => speichere('pruefung', pid, E.gruppenFeld(w, mg));

/** Anlagenänderung mit neuen, umgebauten oder getauschten Meldern (23.12.2026): sie prüft keine Melder – Hinweis auf den passenden Vorgang */
export function melderHinweis(p, a) {
  if (p.art !== F.AENDERUNG) return '';
  const M = E.melderDesEntwurfs(entwurfVon(p, a)), n = M.filter(m => m.status === 'neu' || m.status === 'umbau').length, t = M.filter(m => m.status === 'getauscht').length;
  return !n && !t ? '' : `<p class="hinweis" id="ia-melderpruefung">Die Anlagenänderung prüft keine Melder: ${[n ? `${mehrzahl(n, 'neuer oder umgebauter Melder', 'neue oder umgebaute Melder')} → Inbetriebnahme` : '', t ? `${mehrzahl(t, 'getauschter Melder', 'getauschte Melder')} → Meldertausch` : ''].filter(Boolean).join(', ')}.</p>`;
}
export function ibnAnlageAnsicht(el, pid) {
  PID = pid; const p = hol(pid), a = hol(p.anlage), t = F.typInfo(a.typ), w = entwurfVon(p, a), M = E.melderDesEntwurfs(w);
  const z = { bestand: 0, neu: 0, umbau: 0, getauscht: 0, entfaellt: 0 }; for (const m of M) z[m.status]++;
  const G = Object.values(w.gruppen).sort((x, y) => x.mg - y.mg);
  const mt = p.art === 'Meldertausch';   // Meldertausch: je Gruppe Schalter „alle“ (getauscht) statt „holen“ (20.12.2026)
  const LI = entwurfListen(a), R = [['geraeteliste', GTB.reiterTitel(t)], ['import', 'Import & Zentrale'], ...(t.melder ? [['mg', 'Meldegruppen und Melder'], ['ringe', 'Ringe']] : []), ...LI.filter(x => x[0] !== 'geraeteliste').map(x => [x[0], x[1]]), ...(t.steuer ? [['steuermatrix', 'Steuermatrix']] : [])];   // Import & Zentrale (20.12.2026) vorn   // 16.12.2026 (3.3): Steuermatrix im Vorgang bearbeiten
  const akt = R.some(x => x[0] === MOD.reiter) ? MOD.reiter : mt && t.melder ? 'mg' : R[0][0];   // Vorgabe Timon 29.12.2026: zuerst die Geräte der Anlage; der Meldertausch beginnt bei den Meldern
  const weiter = R[R.findIndex(x => x[0] === akt) + 1];
  const anzahl = k => k === 'mg' ? G.length : k === 'steuermatrix' ? SMU.zuordnungenVon(a, p).length : LI.some(x => x[0] === k) ? listeEntwurf(p, k, a).filter(x => !x.entfernen).length : 0;   // 29.12.2026: wo ist schon etwas erfasst?
  el.innerHTML = `<h2>Anlage <small class="mut">Entwurf der Inbetriebnahme</small></h2>${anleitungLink('bedienung-inbetriebnahme')}
    <p class="mut">Alles hier liegt im Entwurf und geht erst beim <b>Abschluss</b> in die Anlage.</p>${melderHinweis(p, a)}
    <nav class="unterreiter" id="ia-reiter">${R.map(([k, n]) => `<a href="javascript:void 0" data-a="iaReiter" data-r="${esc(k)}"${anzahl(k) ? ` data-zahl="${anzahl(k)}"` : ''} class="${k === akt ? 'aktiv' : ''}">${esc(n)}</a>`).join('')}</nav><div id="ia-inhalt"></div>${weiter ? `<p class="ia-weiter"><button class="b" data-a="iaReiter" data-r="${esc(weiter[0])}">Weiter: ${esc(weiter[1])} →</button></p>` : ''}`;
  const c = $('#ia-inhalt', el);
  if (akt === 'import') importZentraleAnsicht(c, { art: 'pruefung', id: pid });
  else if (akt === 'mg') { c.innerHTML = `<div class="titelzeile"><h3>Meldegruppen und Melder</h3><div class="knopfreihe"><button class="b primaer" data-a="iaGruppeNeu">＋ Meldegruppe</button><button class="b" data-a="iaGruppenSchnell">Mehrere anlegen</button><button class="b" data-a="iaImport">Melder importieren</button><button class="b" data-a="iaHolen">In Inbetriebnahme holen …</button></div></div>
    <div class="kennzahlen" id="ia-zahlen"><span><b>${z.bestand}</b> Bestand</span><span><b>${z.neu}</b> neu</span><span><b>${z.umbau}</b> in Umbau</span><span><b>${z.getauscht}</b> getauscht</span><span class="${z.entfaellt ? 'rot' : ''}"><b>${z.entfaellt}</b> entfällt</span></div>
    <p class="mut klein" id="ia-hinweis">Klick auf einen Bestandsmelder schaltet weiter: in Umbau → getauscht → Bestand.${M.some(m => m.ersetzt) ? ' Was der Import an bekannter Stelle als neu erkannt hat, setzt ein Klick zurück in den Bestand.' : ''} Alles Weitere per Rechtsklick (am Handy: lange drücken).</p>
    <p class="legende"><span class="mz ent-bestand">1</span> Bestand (gesperrt) <span class="mz ent-neu">1</span> neu <span class="mz ent-umbau">1</span> in Umbau <span class="mz ent-getauscht">1</span> getauscht <span class="mz ent-entfaellt">1</span> entfällt</p>
    <div class="melder-matrix" id="ia-matrix">${G.map(g => `<div class="mzeile" data-mg="${g.mg}"><div class="mkopf"><b>MG ${g.mg}</b> ${g.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}<small>${esc(g.text || '')}</small>
      ${mt ? alleKnopf(w, g.mg) : `<button class="b mini" data-a="iaGruppeHolen" data-mg="${g.mg}" title="Alle Bestandsmelder dieser Gruppe in die Inbetriebnahme holen">holen</button>`}<button class="b mini" data-a="iaMelderBearb" data-mg="${g.mg}" title="Melder bearbeiten" aria-label="Melder der Meldegruppe ${g.mg} bearbeiten">✎</button><button class="b mini" data-gm="${g.mg}" title="Ganze Gruppe: holen, getauscht, zurück in den Bestand" aria-label="Menü der Meldegruppe ${g.mg}">⋯</button>${g.bestand ? '' : `<button class="b loesch" data-a="iaGruppeWeg" data-mg="${g.mg}" aria-label="Meldegruppe ${g.mg} entfernen" title="Meldegruppe ${g.mg} entfernen">×</button>`}</div>
      <div class="mzellen">${Object.values(g.melder || {}).sort((x, y) => x.nr - y.nr).map(m => `<button class="mz ent-${m.status}" data-a="iaMelder" data-k="${g.mg}/${m.nr}" data-status="${m.status}"${m.ersetzt ? ' data-ersetzt="1"' : ''} title="MG ${g.mg} / Melder ${m.nr} · ${esc(E.STATUS_TEXT[m.status])}${m.ersetzt ? ' an bekannter Stelle' : ''}${m.art || g.art ? ' · ' + esc(F.melderTypName(m.art || g.art)) : ''}${m.ort ? ' · ' + esc(m.ort) : ''}">${zelleInhalt(m.art || g.art, m.nr)}</button>`).join('')}</div></div>`).join('')}</div>
    ${G.length ? '' : '<p class="leer">Noch keine Meldegruppen – lege sie im Entwurf an oder importiere die Melderliste der Zentrale.</p>'}`;
    // Raster wie in den übrigen Melder-Matrizen (Liste 13.12.2026); rechts: Zahl der Melder, Primärleitung, Meldertyp
    raster(c, { melder: G.flatMap(g => Object.values(g.melder || {}).map(m => ({ mg: g.mg, nr: m.nr, key: `${g.mg}/${m.nr}`, art: m.art || g.art, ring: m.ring || g.ring, zustand: m.status, lage: m.lage || '' }))), rechts: [], ohneStand: true });
  } else if (akt === 'steuermatrix') SMU.smAnsicht(c, { aid: a.id, pid, ed: F.darf(1) && p.status !== 'abgeschlossen', steuer: listeEntwurf(p, 'steuer', a).filter(x => !x.entfernen) });
  else if (akt === 'ringe') { ringlisteBlock(c, p); if (!c.firstChild) c.innerHTML = '<div class="titelzeile"><h3>Ringe</h3><button class="b" data-a="iaImport">Melder importieren</button></div><p class="leer">Noch keine Ringdaten. Sie kommen mit dem Melderimport der Zentrale.</p>'; if (!LI.some(x => x[0] === 'steuer')) c.insertAdjacentHTML('afterbegin', vorschlagKarte(p, false)); }
  else if (akt === 'bereiche') {
    const L = listeEntwurf(p, 'bereiche', a);
    c.innerHTML = `<div class="titelzeile"><h3>Bereiche</h3>${kopfKnoepfe('bereiche')}</div>
      <p class="mut klein">Bereiche lassen sich verschachteln (Gebäude › Geschoss › Raum).</p>
      ${L.length ? AL.bereichListe(L, geraeteImEntwurf(p, a), t.melder, { key: p.id, stand: standMarke, bearb: x => x.bestand ? '' : standKnopf('bereiche', x), knoepfe: x => `<button class="b klein" data-a="iaListeNeu" data-l="bereiche" data-eltern="${esc(x.id)}" title="Unterbereich von „${esc(x.name)}“ anlegen">＋ Unterbereich</button>` }) : '<p class="leer">Noch keine Bereiche.</p>'}`;
  } else {
    const [k, titel, FL] = LI.find(x => x[0] === akt), L = listeEntwurf(p, k, a), U = umfangVon(p, a, k), o = { key: p.id, stand: standIn(p, k, U), bearb: x => standKnopf(k, x), klasse: x => x.entfernen ? 'sl-weg' : '', knoepfe: x => `${umfangKnopf(p, k, x, U, standName(k, x))}${AL.MIT_MEHREREN.includes(k) && !x.entfernen ? `<button class="b klein" data-a="iaKopie" data-l="${k}" data-id="${esc(x.id)}">Kopieren</button>` : ''}` };
    const ls = LU.istLinien(k), LL = ls ? L.filter(x => !x.entfernen) : []; if (ls) Object.assign(o, LU.optionen());
    c.innerHTML = `${k === 'steuer' ? vorschlagKarte(p, true) : ''}<div class="titelzeile"><h3>${esc(titel)}</h3>${k === 'geraeteliste' ? anleitungLink('bedienung-geraete') : LU.istLinien(k) ? anleitungLink('bedienung-lautsprecherverzeichnis') : ''}${k === 'geraeteliste' ? geraeteKnoepfe : kopfKnoepfe(k, ls ? LU.knoepfe('pruefung:' + p.id, LL, true) : k === 'steuer' && L.filter(x => SA.istUebertragung(x) && !x.entfernen).length > 1 ? '<button class="b" data-a="ueZusammen">Übertragungen zusammenführen</button>' : '')}</div>${ls ? LU.summe(LL) : ''}${U?.draussen.length && !UF.voll(p) ? `<p class="mut klein" id="ia-umfang">Geprüft wird nur Neues. ${mehrzahl(U.draussen.length, 'Eintrag aus dem Bestand bleibt', 'Einträge aus dem Bestand bleiben')} außen vor. Zum Holen die Zeile aufklappen.</p>` : ''}
      ${k === 'geraeteliste' ? glTabelle(L, { ...o, ...geraeteOpt(p, a) }) : !L.length ? '<p class="leer">Noch keine Einträge.</p>' : k === 'steuer' ? steuerUebersicht(p, a, L, U) : k === 'netz' ? AL.netzListe(L, { ...o, geraete: listeEntwurf(p, 'geraeteliste', a) }) : AL.seitenListe(L, F.typInfo(a.typ).felder.filter(f => f.bereich === k.slice(1)), k, o)}`;
  }
}
/** Geräte im Vorgang (Entwurf 29.12.2026, Gerätetabelle): Eingabezeile, Ergänzungen und „keine vorhanden“ liegen im Entwurf */
const geraeteOpt = (p, a) => ({ key: 'p:' + p.id, netz: listeEntwurf(p, 'netz', a), anlage: { ...a, ...Object.fromEntries(Object.entries(p).filter(([k, v]) => (k.startsWith('glk_') && v != null) || (k.startsWith('tn_') && Array.isArray(v)))), geraeteliste: listeEntwurf(p, 'geraeteliste', a) },
  ...(F.darf(1) ? { anlegen: geraetInEntwurf, dialog: vor => listeDialog('geraeteliste', '', null, vor), keine: (g, an) => { speichere('pruefung', PID, { ['glk_' + g]: an }); UI.neuZeichnen(); } } : {}) });
/** Felder des Vorgangs zu einem neuen Gerät: internes Netzteil einer Zentrale; „keine vorhanden“ entfällt */
function ergaenzenEntwurf(p, a, g) { const e = ergaenzungen(a, g, listeEntwurf(p, 'netz', a)), gr = PG.gruppeVon(g); return { felder: { ...(e.netz ? { [`el_netz_${e.netz.id}`]: e.netz } : {}), ...(gr && (p['glk_' + gr] || a['glk_' + gr]) ? { ['glk_' + gr]: false } : {}) }, netz: !!e.netz }; }
function geraetInEntwurf(x) {
  const p = hol(PID), a = hol(p.anlage), g0 = { ...geraetLesen(x), id: uid('g') }, g = { ...g0, ...weitereZentrale(g0, listeEntwurf(p, 'geraeteliste', a)) }, e = ergaenzenEntwurf(p, a, g);
  speichere('pruefung', PID, { [`el_geraeteliste_${g.id}`]: g, ...e.felder }); GTB.melden(g, { netz: e.netz, ue: PG.ueFehltMeldung(g) }); return g.id;
}
const geraeteKnoepfe = '<div class="knopfreihe"><button class="b" data-a="iaMehrere" data-l="geraeteliste">Mehrere anlegen</button><button class="b gt-einzeln" data-a="iaListeNeu" data-l="geraeteliste"><span class="gt-pc">Mit Einzelheiten …</span><span class="gt-handy">＋ Gerät</span></button></div>';
/** Name eines einzelnen Eintrags je Liste (Knöpfe, Dialogtitel) */
const EINZELN = { netz: 'Netzteil', steuer: 'Steuergruppe', bereiche: 'Bereich', geraeteliste: 'Gerät' };
const einzeln = (k, a) => EINZELN[k] || (F.typInfo(a.typ).seiten || []).find(s => 's' + s.id === k)?.eintrag || 'Eintrag';
const kopfKnoepfe = (k, daneben = '') => AL.kopfKnoepfe(`data-a="iaListeNeu" data-l="${k}"`, einzeln(k, hol(hol(PID).anlage)), AL.MIT_MEHREREN.includes(k) ? `data-a="iaMehrere" data-l="${k}"` : '', daneben);
/** 29.12.2026: mehrere Einträge auf einmal in den Entwurf */
A.iaMehrere = async el => { const l = el.dataset.l, p = hol(PID), a = hol(p.anlage);
  const n = await AL.mehrereAnlegen({ liste: l, da: listeEntwurf(p, l, a), geraete: listeEntwurf(p, 'geraeteliste', a), kategorien: GKAT(), hersteller: GTB.geraetHersteller(), speichern: E_ => { const f = {}; for (const x of E_) { const id = uid(l[0]); f[`el_${l}_${id}`] = { ...x, id }; } speichere('pruefung', PID, f); } });
  if (n) { toast(mehrzahl(n, 'Eintrag im Entwurf angelegt', 'Einträge im Entwurf angelegt')); UI.neuZeichnen(); } };
A.iaKopie = el => { const p = hol(PID), x = listeEntwurf(p, el.dataset.l, hol(p.anlage)).find(y => String(y.id) === el.dataset.id); return x && listeDialog(el.dataset.l, '', null, AL.kopie(el.dataset.l, x)); };
A.iaGruppenSchnell = async () => {
  if (await gruppenSchnellDialog(() => Object.values(entwurfVon(hol(PID)).gruppen), neu => { const w = JSON.parse(JSON.stringify(entwurfVon(hol(PID)))), f = {};
    for (const { id, melder, ...g } of neu) { w.gruppen[String(g.mg)] = { ...g, melder: Object.fromEntries(melder.map(m => [String(m.nr), { nr: m.nr, status: 'neu' }])) }; Object.assign(f, E.gruppenFeld(w, g.mg)); }
    speichere('pruefung', PID, f); })) UI.neuZeichnen(); };
/** Stand eines Eintrags im Vorgang und der passende Knopf */
const standMarke = x => x.ergaenzt ? '<span class="marke blau" title="Bestand, durch den Import um Teilnehmer ergänzt – geht beim Abschluss in die Anlage">Bestand · ergänzt</span>' : x.entfernen ? '<span class="marke rot">Bestand · wird entfernt</span>' : x.geaendert ? '<span class="marke gelb">Bestand · geändert</span>' : x.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>';
/** Stand im Vorgang, bei Bestand mit dem Hinweis, dass er mitgeprüft wird */
const standIn = (p, k, U) => { const drin = new Set((UF.voll(p) ? [] : U?.drin || []).map(x => String(x.id))); return x => `${standMarke(x)}${x.id != null && drin.has(String(x.id)) && (x.bestand || x.geaendert) ? ' <span class="marke blau">wird geprüft</span>' : ''}`; };
const standName = (k, x) => k === 'steuer' ? [SA.nrVon(x), SA.nameVon(x)].filter(Boolean).join(' ') : x.ort || x.bez || x.name || 'Eintrag';
const standKnopf = (k, x) => x.ergaenzt ? '' : x.bestand && x.id != null ? `<button class="b mini" data-a="iaListeBearb" data-l="${k}" data-id="${esc(x.id)}" data-bestand="1" aria-label="${x.entfernen ? 'Zurückholen' : 'Ändern'}: ${esc(standName(k, x))}">${x.entfernen ? 'Zurückholen' : 'Ändern'}</button>` : x.bestand ? '' : `<button class="b mini" data-a="iaListeBearb" data-l="${k}" data-id="${esc(x.id)}" aria-label="Bearbeiten: ${esc(standName(k, x))}">Bearbeiten</button>`;
const ueImEntwurf = (p, a) => listeEntwurf(p, 'geraeteliste', a).filter(x => istUeGeraet(x) && !x.entfernen);
/** Steuergruppen im Vorgang: dieselbe Übersicht wie in der Anlagentechnik, statt der letzten Prüfung der Stand (29.12.2026) */
function steuerUebersicht(p, a, L, U = null) {
  const ZM = SMU.zuordnungenVon(a, p), Z = ZM.length ? ZM : SMX.ausAlterMatrix(a.matrix || {}, L);
  return SL.steuerListeHtml(L, { key: p.id, kf: s => SMX.kurzfassung(s.id, Z), marke: standIn(p, 'steuer', U), ue: ueImEntwurf(p, a), mehrere: SD.znrFragen({}, listeEntwurf(p, 'geraeteliste', a), L),
    bearb: s => standKnopf('steuer', s), knoepfe: s => `${umfangKnopf(p, 'steuer', s, U, standName('steuer', s))}${s.entfernen ? '' : `<button class="b klein" data-a="iaSteuerKopie" data-id="${esc(s.id)}">Kopieren</button>`}<button class="b klein" data-a="iaReiter" data-r="steuermatrix">Steuermatrix</button>` });
}
A.iaSteuerKopie = el => { const p = hol(PID), s = listeEntwurf(p, 'steuer', hol(p.anlage)).find(x => String(x.id) === el.dataset.id); return s && listeDialog('steuer', '', null, SD.steuerKopie(s)); };
/** Geräte für die Zuordnung zu Bereichen: Bestand der Anlage plus Einträge im Entwurf */
const geraeteImEntwurf = (p, a) => bereichGeraete(a, Object.fromEntries(entwurfListen(a).filter(x => x[0] !== 'bereiche').map(x => [x[0], listeEntwurf(p, x[0], a).filter(e => e.entwurf)])));
/** Unterreiter von außen wählen (z. B. „Ringliste / Import …“ im Blockschaltbild Ringe) */
export const reiterSetzen = r => { MOD.reiter = r; };
A.iaReiter = el => { MOD.reiter = el.dataset.r; UI.neuZeichnen(); };
/** Unterreiter beim nächsten Öffnen (z. B. „import“ nach „Anlagenänderung starten“ aus dem Import an der Anlage) */
export const iaReiterSetzen = r => { MOD.reiter = r; };
/** Stand im Entwurf setzen: 'umbau' (in Inbetriebnahme holen), 'getauscht', 'bestand' (zurück) – für Melder (keys) einer oder mehrerer Gruppen */
export function entwurfSetzen(pid, keys, st) {
  const w = entwurfVon(hol(pid)), n = st === 'umbau' ? E.holeInUmbau(w, keys) : st === 'getauscht' ? E.markiereGetauscht(w, keys, jetztIso()) : E.zurueckInBestand(w, keys);
  for (const mg of new Set(keys.map(k => +k.split('/')[0]))) speichereGruppe(n, mg, pid);
}
/** Melder einer Gruppe im Entwurf (Schlüssel) */
export const entwurfGruppenMelder = (pid, mg) => Object.values(entwurfVon(hol(pid)).gruppen[String(mg)]?.melder || {}).map(m => `${mg}/${m.nr}`);
A.iaMelder = el => {   // Antwort vom 13.12.2026: Klickfolge statt Vorauswahl – in Umbau → getauscht → zurück in den Bestand
  const k = el.dataset.k, st = el.dataset.status, neu = el.dataset.ersetzt ? 'bestand' : MP.naechsterEntwurf(st);   // vom Import als neu erkannt: ein Klick setzt zurück
  if (!neu) { toast(st === 'neu' ? 'Neue Melder bearbeitest du über „Melder bearbeiten“.' : 'Diesen Melder über das Menü (Rechtsklick) in die Inbetriebnahme holen.'); return; }
  entwurfSetzen(PID, [k], neu); UI.neuZeichnen();
};
/** Schalter „alle“ je Meldegruppe im Meldertausch: alle Melder der Gruppe getauscht bzw. zurück in den Bestand (Timon 20.12.2026) */
const alleKnopf = (w, mg) => { const an = E.gruppeGetauscht(w, mg);
  return `<button class="b mini schalter${an ? ' an' : ''}" data-a="iaGruppeTausch" data-mg="${mg}" aria-pressed="${an}" title="${an ? `Alle Melder der Meldegruppe ${mg} sind getauscht – Klick nimmt den Tausch der Gruppe zurück` : `Alle Melder der Meldegruppe ${mg} als getauscht kennzeichnen`}">alle</button>`; };
A.iaGruppeTausch = el => { const mg = +el.dataset.mg, keys = entwurfGruppenMelder(PID, mg); if (!keys.length) return;
  entwurfSetzen(PID, keys, E.gruppeGetauscht(entwurfVon(hol(PID)), mg) ? 'bestand' : 'getauscht'); UI.neuZeichnen(); };
A.iaGruppeHolen = el => { const w = entwurfVon(hol(PID)), mg = +el.dataset.mg, g = w.gruppen[String(mg)]; speichereGruppe(E.holeInUmbau(w, Object.values(g.melder).map(m => `${mg}/${m.nr}`)), mg); UI.neuZeichnen(); };
A.iaHolen = async () => {   // Rückmeldung 13.12.2026: Gruppen antippen, Melder „alle“ oder „von – bis“ – keine Nummernlisten mehr
  const p = hol(PID), a = hol(p.anlage), w0 = entwurfVon(p), B = (a.bereiche || []).filter(b => (b.mg || []).length);
  const G = Object.values(w0.gruppen).filter(g => g.bestand).map(g => ({ mg: g.mg, text: g.text }));
  if (!G.length) { toast('Die Anlage hat noch keine Meldegruppen im Bestand.'); return; }
  const ok = await dialog('In Inbetriebnahme holen', `<p class="mut">Für Bestandsmelder, die umgebaut oder versetzt werden. Einen Tausch kennzeichnest du gesondert.</p>
    <div class="raster">${B.length ? felder([['bereich', 'Gruppen eines Bereichs wählen', 'wahl', { optional: 'nur Auswahlhilfe', werte: B.map(b => [b.id, b.name]), breit: true }]]) : ''}
    ${gruppenWahlHtml(G, [], { pflicht: true, bereiche: Object.fromEntries(B.map(b => [b.id, b.mg])) })}
    <fieldset class="feld breit ih-melder"><legend>Melder</legend>
      <label class="check"><input type="radio" name="ih-melder" value="alle" checked> alle Melder der gewählten Gruppen</label>
      <div class="ih-nur"><label class="check"><input type="radio" name="ih-melder" value="nur"> nur Melder Nr.</label><span class="gw-vb"><label>von <input id="ih-von" inputmode="numeric" maxlength="3" disabled></label><label>bis <input id="ih-bis" inputmode="numeric" maxlength="3" disabled></label></span></div></fieldset>
    ${felder([['art', 'Kennzeichnen als', 'wahl', { werte: [['umbau', 'in Umbau (versetzen, ändern)'], ['getauscht', 'getauscht (neuer Melder an gleicher Stelle)']], std: 'umbau', breit: true }]])}</div>`, {
    okText: 'Holen', beiOk: d => {
      const x = lesen(d), w = entwurfVon(p), mgs = gruppenWahlLesen(d);
      if (!mgs.length) throw new Error('Bitte mindestens eine Meldegruppe wählen.');
      const nur = $('input[name="ih-melder"]:checked', d)?.value === 'nur', nrs = nur ? reihe($('#ih-von', d).value, $('#ih-bis', d).value, 999) : [];
      if (nur && !nrs.length) throw new Error('Bitte die Melder-Nummer „von“ eintragen („bis“ leer = ein Melder).');
      const keys = []; for (const mg of mgs) for (const m of Object.values(w.gruppen[String(mg)]?.melder || {})) if (!nur || nrs.includes(+m.nr)) keys.push(`${mg}/${m.nr}`);
      if (!keys.length) throw new Error('Keine passenden Melder im Bestand.');
      const n = x.art === 'getauscht' ? E.markiereGetauscht(w, keys, jetztIso()) : E.holeInUmbau(w, keys);
      for (const mg of new Set(keys.map(k => +k.split('/')[0]))) speichereGruppe(n, mg);
      return keys.length;
    }
  }, d => { const um = () => { const nur = $('input[name="ih-melder"]:checked', d)?.value === 'nur'; for (const f of [$('#ih-von', d), $('#ih-bis', d)]) f.disabled = !nur; };
    for (const r of $$('input[name="ih-melder"]', d)) r.addEventListener('change', () => { um(); if (r.value === 'nur' && r.checked) $('#ih-von', d).focus(); }); });
  if (ok) { toast(`${mehrzahl(ok, 'Melder', 'Melder')} in die Inbetriebnahme geholt.`); UI.neuZeichnen(); }
};
A.iaGruppeNeu = async (el, vor = {}) => {
  let zuletzt = {};
  const p = hol(PID), w = entwurfVon(p), G = Object.values(w.gruppen);
  const ok = await dialog('Meldegruppe anlegen', `<p class="mut">Neue Meldegruppe anlegen oder einer vorhandenen Gruppe neue Melder hinzufügen (vorhandene Nummern bleiben unverändert).</p><div class="raster">${felder(GFELD(ringeVon(G)).filter(f => ['mg', 'typ', 'art', 'text', 'ring'].includes(f[0])), { mg: Math.max(0, ...G.map(g => +g.mg)) + 1, typ: 'auto', art: 'ORM', ...vor })}${melderWahlHtml([], { von: 1 })}</div>`, { start: '#f-text', knoepfe: `<button type="button" class="b" data-zu>Abbrechen</button>${AL.SPEICHERN_NEU}<button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d), mg = +x.mg; if (!(mg >= 1 && mg <= 9999)) throw new Error('Die Gruppennummer muss eine Zahl von 1 bis 9999 sein.');
      const nrs = melderWahlLesen(d); if (!nrs.length) throw new Error('Bitte die Melder angeben (Nr. von – bis).');
      const n = JSON.parse(JSON.stringify(w)); let g = n.gruppen[String(mg)];
      const ema = hol(p.anlage)?.typ === 'EMA'; gruppePruefen(d, g ? { typ: g.typ, art: x.art || g.art } : x, new Set([...Object.values(g?.melder || {}).filter(m => m.status !== 'entfaellt').map(m => +m.nr), ...nrs]).size, { ema });
      if (!g) g = n.gruppen[String(mg)] = { mg, art: x.art || '', typ: x.typ || 'auto', text: x.text || '', ring: x.ring || '', melder: {} };
      let neu = 0; for (const nr of nrs) if (!g.melder[String(nr)]) { g.melder[String(nr)] = { nr, status: 'neu', ...(g.bestand && x.art && x.art !== g.art ? { art: x.art } : {}) }; neu++; }
      speichereGruppe(n, mg); zuletzt = { typ: x.typ || 'auto', art: x.art || '', ring: x.ring || '' }; return neu || 'ok';
    }
  }, gruppeFolgt);
  if (ok) UI.neuZeichnen();
  if (ok === 'weiter') return A.iaGruppeNeu(null, zuletzt);
};
A.iaGruppeWeg = async el => {
  const mg = +el.dataset.mg; if (!await frage('Meldegruppe entfernen', `Meldegruppe ${mg} aus dem Entwurf entfernen?`, 'Entfernen')) return;
  speichere('pruefung', PID, { ['eg_' + mg]: null }); UI.neuZeichnen();
};
A.iaMelderBearb = async el => {
  const p = hol(PID), w = entwurfVon(p), mg = +el.dataset.mg, g = w.gruppen[String(mg)];
  const M = Object.values(g.melder).sort((x, y) => x.nr - y.nr), LAGE = MP.LAGE;   // „Doppelboden“ = ZB (Antwort vom 13.12.2026)
  const ok = await dialog(`Melder der Meldegruppe ${mg} (Entwurf)`, `<p class="mut">Bestandsmelder sind gesperrt; hole sie für Änderungen zuerst in die Inbetriebnahme.</p><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Nr.</th><th>Stand</th><th>Meldertyp</th><th>Einbauort</th><th>Lage</th><th></th></tr></thead><tbody>
    ${M.map(m => { const ro = m.status === 'bestand' || m.status === 'entfaellt' ? 'disabled' : ''; return `<tr><td>${m.nr}</td><td>${esc(E.STATUS_TEXT[m.status])}</td><td><select data-nr="${m.nr}" data-f="art" aria-label="Meldertyp Melder ${m.nr}" ${ro}><option value="">wie Gruppe</option>${F.MELDERTYPEN.map(([t]) => `<option ${m.art === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td><input data-nr="${m.nr}" data-f="ort" aria-label="Einbauort Melder ${m.nr}" value="${esc(m.ort || '')}" maxlength="80" ${ro}></td><td><select data-nr="${m.nr}" data-f="lage" aria-label="Lage Melder ${m.nr}" ${ro}>${LAGE.map(([v, t]) => `<option value="${v}" ${MP.lageWert(m.lage) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td>${m.status === 'neu' && !m.ersetzt ? `<label class="check"><input type="checkbox" data-weg="${m.nr}"> entfernen</label>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`, {
    breit: true, beiOk: d => {
      const n = JSON.parse(JSON.stringify(w)), ng = n.gruppen[String(mg)];
      for (const i of $$('[data-nr]', d)) { const m = ng.melder[i.dataset.nr]; if (!m || m.status === 'bestand' || m.status === 'entfaellt') continue; if (i.value.trim()) m[i.dataset.f] = i.value.trim(); else delete m[i.dataset.f]; }
      for (const c of $$('[data-weg]:checked', d)) delete ng.melder[c.dataset.weg];
      speichereGruppe(n, mg);
    }
  });
  if (ok) UI.neuZeichnen();
};
A.iaImport = async () => { const { melderImportDialog } = await import('./importe.js'); melderImportDialog(hol(PID).anlage, PID); };
async function bereichDialog(id, eltern = '') {
  let zuletzt = eltern;
  const p = hol(PID), a = hol(p.anlage), L = listeEntwurf(p, 'bereiche', a), feld = `el_bereiche_${id || ''}`, alt = id ? p[feld] || {} : { eltern };
  const ok = await dialog(id ? 'Bereich bearbeiten' : eltern ? 'Unterbereich anlegen' : 'Bereich anlegen', bereichFormular(L, { ...alt }, geraeteImEntwurf(p, a), F.typInfo(a.typ).melder ? Object.values(entwurfVon(p).gruppen).map(g => ({ mg: g.mg, text: g.text })) : null), { start: id ? '' : AL_START.bereiche,
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button>${id ? '' : AL.SPEICHERN_NEU}<button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const nid = id || ('b' + Date.now().toString(36)); speichere('pruefung', PID, { [`el_bereiche_${nid}`]: { ...alt, ...bereichLesen(d), id: nid } }); zuletzt = hol(PID)[`el_bereiche_${nid}`].eltern || ''; }
  });
  if (ok === 'weg') {   // Unterbereiche im Entwurf rücken eine Ebene auf
    const aend = { [feld]: { ...alt, weg: true } };
    for (const [k, v] of Object.entries(p)) if (k.startsWith('el_bereiche_') && v && !v.weg && v.eltern === id) aend[k] = { ...v, eltern: alt.eltern || '' };
    speichere('pruefung', PID, aend);
  }
  if (ok) UI.neuZeichnen();
  if (ok === 'weiter') return bereichDialog('', zuletzt);
}
export async function listeDialog(liste, id, el = null, vor = {}) {   // vor: Vorbelegung eines neuen Eintrags (z. B. modul beim Netzteil aus der Ringliste)
  let gespeichert = null;
  if (liste === 'bereiche') return bereichDialog(id, el?.dataset?.eltern || '');
  const p = hol(PID), a = hol(p.anlage), def = entwurfListen(a).find(x => x[0] === liste), feld = `el_${liste}_${id || ''}`;
  const bes = id && !p[feld] ? bestandVon(a, liste).find(x => String(x?.id) === String(id)) : null;   // 1.0: Bestandseintrag im Vorgang ändern
  const GR = listeEntwurf(p, 'geraeteliste', a), NL = liste === 'netz' ? listeEntwurf(p, 'netz', a) : [], alt0 = id ? p[feld] || (bes ? { ...bes, ersetzt: true } : {}) : vor, alt = liste === 'netz' ? ND.netzWerte(id ? alt0 : ND.netzVorgabe(alt0, a.typ), GR) : alt0;
  if (id && p[feld]?.ersetzt && p[feld]?.weg) { speichere('pruefung', PID, { [feld]: null }); UI.neuZeichnen(); return; }   // „Zurückholen“: Vormerkung aufheben
  const st0 = liste === 'steuer', ls = LU.istLinien(liste);
  const ok = await dialog(`${einzeln(liste, a)} ${id ? 'bearbeiten' : 'anlegen'}`, `${st0 ? SD.steuerHtml(alt, { ue: ueImEntwurf(p, a), kf: id ? SMX.kurzfassung(id, SMU.zuordnungenVon(a, p)) : '', znr: SD.znrFragen(alt, listeEntwurf(p, 'geraeteliste', a), listeEntwurf(p, 'steuer', a)) }) : liste === 'netz' ? ND.netzHtml(def[2], { ...alt, id }, GR, NL) : `<div class="raster">${felder(def[2], alt)}</div>`}${ls ? LU.dialogHtml(alt) : ''}${liste === 'geraeteliste' && entwurfListen(a).some(l => l[0] === 'steuer') ? ueBlockHtml(alt) : ''}`, { breit: st0 || ls || liste === 'netz', start: id ? '' : liste === 'steuer' && !alt.nr ? '#f-nr' : AL_START[liste],
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button>${!id && AL_START[liste] && !alt.modul ? AL.SPEICHERN_NEU : ''}<button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); let x = st0 ? SD.steuerLesen(d, alt) : liste === 'geraeteliste' ? ueLesen(d, geraetLesen(lesen(d))) : (({ typsuche, ...r }) => r)(lesen(d)); if (ls) x = LU.dialogLesen(d, x, alt); const nid = id || (liste[0] + Date.now().toString(36)); if (liste === 'netz') { netzPruefen(d, x, alt); x = ND.netzZentralePruefen(x, { ...alt, id }, GR, NL); }
      // Liste vom 14.12.2026 (D4): Gerät mit Haken „als Steuergruppe anlegen“ → sofort Steuergruppe im Entwurf, sofern es den Namen nicht schon gibt.
      // Liste vom 15.12.2026 (P1.5, D4): das Gerät merkt die Id (steuerId). Umbenennen ändert die Entwurfsgruppe (Bestand bleibt gesperrt);
      // eine gelöschte (weg) kommt erst bei erneutem Setzen des Hakens wieder.
      const vorh = [...listeEntwurf(p, 'steuer', a), ...Object.entries(p).filter(([k, v]) => k.startsWith('el_steuer_') && v?.weg).map(([, v]) => v)];
      let st = liste === 'geraeteliste' && entwurfListen(a).some(l => l[0] === 'steuer') ? steuerAusGeraet({ ...alt, ...x }, vorh, alt) : null;
      if (st?.id && !p[`el_steuer_${st.id}`]) st = null;   // gemerkte Gruppe aus dem Bestand: im Entwurf nicht umbenennen
      const sid = st?.id || 's' + Date.now().toString(36) + 'g', neu = { ...alt, ...x, id: nid, ...(st ? { steuerId: sid } : {}) };
      if (liste === 'geraeteliste' && !id) GTB.eingabeLeeren('p:' + PID);
      speichere('pruefung', PID, { [`el_${liste}_${nid}`]: neu, ...(neu.ersetzt && umfangVon(p, a, liste) ? { [UF.feldName(liste, nid)]: true } : {}), ...(st ? { [`el_steuer_${sid}`]: { ...st, id: sid } } : {}), ...(liste === 'geraeteliste' && !id ? ergaenzenEntwurf(p, a, neu).felder : {}) }); gespeichert = neu; }
  }, liste === 'geraeteliste' ? geraetSichtbar : st0 ? SD.steuerBinden : liste === 'netz' ? d => ND.netzBinden(d, GR) : ls ? LU.dialogBinden : null);
  if (ok === 'weg') speichere('pruefung', PID, { [feld]: { ...alt, weg: true }, ...(liste === 'geraeteliste' ? Object.fromEntries(listeEntwurf(p, 'netz', a).filter(n => n.entwurf && !n.geaendert && n.zentrale === id && PG.netzteilLeer(n)).map(({ entwurf, ...n }) => [`el_netz_${n.id}`, { ...n, weg: true }])) : {}) });   // von selbst ergänztes, leeres Netzteil geht mit
  if (gespeichert && liste === 'geraeteliste') await ueSteuerungEntwurf(gespeichert, alt);
  if (ok) UI.neuZeichnen();
  if (ok === 'weiter') return listeDialog(liste, '', null, AL.folge(liste, gespeichert));
}
/** 3.4 B4: Meldungen eines ÜE-Geräts im Entwurf → Steuerungen el_steuer_<id> (Brand mit Vorgabe-Zuordnung el_sm_*); entfernte nach Rückfrage löschen bzw. anpassen */
const ohneMarken = ({ bestand, entwurf, geaendert, ergaenzt, entfernen, ...x }) => x;
async function ueSteuerungEntwurf(g, vorher) {
  const p = hol(PID), a = hol(p.anlage); if (!entwurfListen(a).some(l => l[0] === 'steuer') || (!istUeGeraet(g) && !(vorher.meldungen || []).length)) return;
  const S_ = listeEntwurf(p, 'steuer', a).filter(x => !x.entfernen), ab = SG.ueAbgleich(istUeGeraet(g) ? g : { ...g, meldungen: [] }, vorher, S_), f = {};
  for (const n of ab.neu) { f[`el_steuer_${n.id}`] = n; const z = ueZuordnung(n, entwurfGruppen(p, a).map(x => x.mg)); if (z) f['el_sm_' + uid()] = z; }
  if (await ueEntfernenFragen(ab, S_)) {
    for (const id of ab.weg) { const x = S_.find(y => y.id === id); f[`el_steuer_${id}`] = { ...ohneMarken(x), ...(x.bestand ? { ersetzt: true } : {}), weg: true }; }
    for (const y of ab.aendern) { const x = S_.find(z => z.id === y.id); if (x?.bestand) f[UF.feldName('steuer', y.id)] = true; f[`el_steuer_${y.id}`] = { ...ohneMarken(y), ...(x?.bestand ? { ersetzt: true } : {}) }; }
  }
  if (Object.keys(f).length) speichere('pruefung', PID, f);
}
/** 3.4 B4: ÜE-Steuerungen im Entwurf zusammenführen; Zuordnungen der Steuermatrix zeigen danach auf die gemeinsame Gruppe */
A.ueZusammen = async () => {
  const p = hol(PID), a = hol(p.anlage), S_ = listeEntwurf(p, 'steuer', a).filter(x => !x.entfernen), ids = await ueZusammenDialog(S_); if (!ids) return;
  const G = ids.map(id => S_.find(x => x.id === id)), Z = SG.ueZusammenfuehren(G.map(ohneMarken)), f = { [`el_steuer_${Z.id}`]: { ...Z, ...(G[0].bestand ? { ersetzt: true } : {}) }, ...(G[0].bestand ? { [UF.feldName('steuer', Z.id)]: true } : {}) };
  for (const x of G.slice(1)) f[`el_steuer_${x.id}`] = { ...ohneMarken(x), ...(x.bestand ? { ersetzt: true } : {}), weg: true };
  for (const z of SMU.zuordnungenVon(a, p)) if ((z.steuer || []).some(s => ids.slice(1).includes(s))) { const { id, entwurf, ...r } = z; f['el_sm_' + id] = { ...r, steuer: [...new Set(z.steuer.map(s => ids.includes(s) ? Z.id : s))] }; }
  speichere('pruefung', PID, f); UI.neuZeichnen();
};
A.iaListeNeu = el => { const p = hol(PID); return listeDialog(el.dataset.l, '', el, el.dataset.l === 'steuer' ? AL.steuerErste(listeEntwurf(p, 'steuer', hol(p.anlage))) : el.dataset.l === 'geraeteliste' ? GTB.eingabeNehmen('p:' + PID) : {}); };
A.rlNetzteil = el => listeDialog('netz', '', null, { modul: modulRef(el.dataset.feld, el.dataset.adresse) });   // „＋ Netzteil“ an einem Modul der Ringliste (Liste 14.12.2026, E5)
A.iaListeBearb = el => listeDialog(el.dataset.l, el.dataset.id);

// ---------------------------------------------------------------- Vorschlag aus dem Import (Liste 14.12.2026, Task E4; Gegenüberstellung P2.3)
// Feld sgv der Prüfung (importe.js › vorschlagVon): { gruppen, tn, geraete, fmt, zeit, zuordnung, anzOrte } – ein Feld für den ganzen Vorschlag, nur ein Gerät bearbeitet ihn.
// P2.3 (Spec P2): Karte „Steuergruppen: Import und Anlage“ – links die Gruppen aus dem Import, rechts die vorhandenen Steuergruppen; je Gruppe eine Zuordnung
// („neu anlegen“, „zu bestehender Gruppe <X>“, „ignorieren“). Erst „Übernehmen“ setzt alle Zuordnungen um: neu → el_steuer_<steuerId>, zu Entwurfsgruppe → el_steuer_<id>,
// zu Bestandsgruppe → ez_steuer_<id> (nur die Ergänzung), ignorieren → sgi. Ein Import ändert keine vorhandene Steuergruppe.
// „Übernehmen“ an einem Gerät legt ein Gerät (el_geraeteliste_<id>) bzw. Netzteil (el_netz_<id>) an.
// P2.4: Karte und Aktionen gemeinsam mit Anlagentechnik in sgkarte.js; hier das Ziel „Prüfung“ (Bestand gesperrt, Entwurfsfelder) und die Geräte-Vorschläge
export const sgZiel = () => ({ art: 'pruefung', id: PID, vorhandene: p => listeEntwurf(p, 'steuer', hol(p.anlage)), uebernehmen: ibnUebernehmen, ueGeraete: p => ueImEntwurf(p, hol(p.anlage)) });
function vorschlagKarte(p, mitGruppen) {
  const v = p.sgv; if (SK.sgLeer(v)) return '';
  const ger = (v.geraete || []).length ? `<div id="sg-geraete"><div class="titelzeile"><h4>Geräte aus dem Import</h4><button class="b mini" data-a="sgGeraeteWeg" title="alle Geräte-Vorschläge verwerfen">alle verwerfen</button></div><ul class="knopfspalte">${v.geraete.map(g => `<li><span>${esc(g.bez || '–')} <small class="mut">${esc(g.ziel === 'netz' ? 'Netzteile und Akkus' : katName(g) + (g.unterart ? ' · ' + g.unterart : ''))}${g.typ ? ' · ' + esc(g.typ) : ''}${g.akkutyp ? ' · Akku ' + esc(g.akkutyp) : ''}${g.bem ? ' · ' + escz(g.bem) : ''}</small></span>
      <span class="knopfreihe"><button class="b mini" data-a="sgGeraet" data-id="${esc(g.id)}">Übernehmen</button><button class="b loesch" data-a="sgGeraetWeg" data-id="${esc(g.id)}" aria-label="Vorschlag ${esc(g.bez)} verwerfen" title="Vorschlag verwerfen">×</button></span></li>`).join('')}</ul></div>` : '';
  return SK.sgKarte(sgZiel(), p, { arten: SD.artWahl(), mitGruppen, geraeteHtml: ger });
}
const sgSpeichern = SK.sgSpeichern;
function ibnUebernehmen(p, Z, W) {
  const a = hol(p.anlage), v = p.sgv; if (!v?.gruppen?.length) return;
  // P1.11 (Spec P1.6.2): Id neuer Gruppen aus den Mitgliedern (steuerId) – zwei Geräte, die offline denselben Vorschlag übernehmen, schreiben dasselbe Feld el_steuer_sg….
  // belegt: Bestand und alle Entwurfsfelder; die Id einer vorhandenen Steuerung wird nie neu vergeben (30.12.2026), die einer entfernten schon.
  const belegt = new Map([...(a?.steuer || []), ...Object.entries(p).filter(([k, x]) => k.startsWith('el_steuer_') && x).map(([k, x]) => ({ ...x, id: k.slice(10) }))].filter(x => x && x.id != null).map(x => [String(x.id), x]));
  const M = IV.beginne(PID), H = listeEntwurf(p, 'steuer', a).filter(x => x?.id != null), tn = v.tn || [], { neu, geaendert, ignoriert } = SI.umsetzen(v, H, Z, W, belegt);
  const out = {}, matrix = (id, g) => { const m = SG.importZuordnung(id, g, tn); if (m && !p['el_sm_' + m.id]) out['el_sm_' + m.id] = m.z; };   // Auslöser aus der Datei (29.12.2026)
  for (const [e, g] of neu) { out[`el_steuer_${e.id}`] = e; matrix(e.id, g); }
  for (const [id, [h, e, g]] of geaendert) {
    if (!h.durch && !SMU.zuordnungenVon(a, p).some(m => (m.steuer || []).includes(h.id))) matrix(h.id, g);
    const ent = p[`el_steuer_${id}`];
    if (ent && !ent.weg) { const { entwurf, bestand, ergaenzt, geaendert: _, ...x } = e; out[`el_steuer_${id}`] = { ...(ent.ersetzt ? { ersetzt: true } : {}), ...x }; continue; }   // im Entwurf: dasselbe Feld
    // Bestand (gesperrt): nur die Ergänzung ez_steuer_<id> = { tnk, setzen: { feld: [alt, neu] } }, beim Abschluss nach Id in a.steuer (listenUebernahme)
    const basis = (a?.steuer || []).find(x => String(x.id) === id) || {}, ez = SI.ergaenzung(basis, e);
    if (ez) out[`ez_steuer_${id}`] = { ...ez, name: String(basis.gruppe || '') };   // name nur für den Hinweis beim Abschluss, falls die Gruppe inzwischen gelöscht ist
  }
  if (ignoriert.length) out.sgi = [...new Set([...(p.sgi || []).map(String), ...ignoriert])];
  out.sgv = (v.geraete || []).length ? { ...v, gruppen: [], zuordnung: [] } : null;
  speichere('pruefung', PID, out);
  const text = SI.ergebnisText(neu.length, geaendert.size); M.ende({ art: 'pruefung', dateien: v.dateien || [], was: `Steuerungen: ${text}` });
  toast(`Steuerungen im Entwurf: ${text}.`); UI.neuZeichnen();
}
/** Akku-Hersteller und Kapazität zu einem Akkutyp aus der Akkuliste */
export function akkuVon(typ) {
  const t = String(typ || '').trim(); if (!t) return {};
  for (const h of F.akkuListe()) { const x = h.t.find(y => y.t.toLowerCase() === t.toLowerCase()); if (x) return { akku: h.n, akkutyp: x.t, ...(x.kap ? { ah: String(x.kap).replace('.', ',') } : {}) }; }
  return { akkutyp: t };
}
A.sgGeraet = el => {
  const p = hol(PID), a = hol(p.anlage), v = p.sgv, g = (v?.geraete || []).find(x => x.id === el.dataset.id); if (!g) return;
  const her = String(a.hersteller || ''), netz = g.ziel === 'netz', id = uid(netz ? 'n' : 'g');   // Netzteile nur unter „Netzteile und Akkus“ (Paket D)
  const e = netz ? { id, ort: g.bez || 'Netzteil', ...(her ? { hersteller: her } : {}), ...(g.typ ? { typ: g.typ } : {}), ...akkuVon(g.akkutyp), ...(g.akkuanz ? { anz: String(g.akkuanz) } : {}), ...(g.ah ? { ah: String(g.ah).replace('.', ',') } : {}), ...(g.bem ? { bem: g.bem } : {}), ...(g.bg ? { bg: g.bg, znr: g.znr || '1' } : {}) }
    : (() => { const z = g.typ ? F.artikelZuordnen({ marke: her, typ: g.typ }).treffer : null;   // 4.4 F4: Katalog-Treffer setzt Hersteller, Typ und VdS-Nr.; sonst „nicht im Katalog“
      return { ...geraetLesen({ kat: g.kat, unterart: g.unterart, hersteller: z?.marke || her, typ: z?.typ || g.typ, bez: g.bez || 'Gerät', anz: '1', vds: z?.vds || '', bem: [g.bem, g.typ && !z ? 'nicht im Katalog' : ''].filter(Boolean).join(' · ') }), id }; })();
  const rest = { ...v, geraete: v.geraete.filter(x => x !== g) };
  const NL = netz ? listeEntwurf(p, 'netz', a) : [], e2 = netz ? NZ.ausImport([...NL, e], listeEntwurf(p, 'geraeteliste', a)).at(-1) : e;   // Netzgerät gleich mit seiner Zentrale verknüpfen
  speichere('pruefung', PID, { [`el_${netz ? 'netz' : 'geraeteliste'}_${id}`]: e2, sgv: SK.sgLeer(rest) ? null : rest });
  toast(`„${g.bez}“ ${netz ? 'unter Netzteile und Akkus' : 'in die Geräteliste'} übernommen.`); UI.neuZeichnen();
};
A.sgGeraeteWeg = async () => { const v = hol(PID).sgv; if (!v?.geraete?.length || !await frage('Geräte-Vorschläge verwerfen', [['weg', 'Wird verworfen', mehrzahl(v.geraete.length, 'Geräte-Vorschlag', 'Geräte-Vorschläge'), 'es wird kein Gerät angelegt']], 'Verwerfen')) return; sgSpeichern({ ...hol(PID).sgv, geraete: [] }); };
A.sgGeraetWeg = el => { const v = hol(PID).sgv; if (v) sgSpeichern({ ...v, geraete: (v.geraete || []).filter(x => x.id !== el.dataset.id) }); };

/** Review P2.3: Ergänzungen ez_steuer_<id>, deren Steuergruppe es an der Anlage nicht mehr gibt (gelöscht) – sie entfallen beim Abschluss; → Namen (bzw. Kennung) */
export const ergaenzungVerwaist = (p, a) => Object.entries(p || {}).filter(([k, v]) => k.startsWith('ez_steuer_') && v && typeof v === 'object' && !(a?.steuer || []).some(x => String(x?.id) === k.slice(10))).map(([k, v]) => String(v.name || k.slice(10)));
/** Übernahme der Listeneinträge beim Abschluss: { netz: [...], steuer: [...], bereiche: [...], geraeteliste: [...], geraete: {...} } */
export function listenUebernahme(p, a) {
  const out = {};
  // P2.3: Ergänzungen ez_steuer_<id> nach Id in die Steuergruppen der Anlage (nur tnk, mit Häkchen auch Anzahl und Orte); nicht genannte bleiben unverändert
  const EZ = Object.entries(p || {}).filter(([k, v]) => k.startsWith('ez_steuer_') && v && typeof v === 'object').map(([k, v]) => [k.slice(10), v]);
  if (EZ.length && (a.steuer || []).some(x => EZ.some(([id]) => String(x?.id) === id))) out.steuer = (a.steuer || []).map(x => { const e = EZ.find(([id]) => String(x?.id) === id); return e ? SG.ergaenzungAnwenden(x, e[1]) : x; });
  for (const [k] of entwurfListen(a)) {
    const neu = listeEntwurf(p, k, a).filter(x => x.entwurf && !x.geaendert).map(({ entwurf, ...x }) => x);
    // Lastenheft 16.12.2026 (1.0): geänderte bzw. zum Entfernen vorgemerkte Bestandseinträge (gleiche Id) ersetzen bzw. entfernen
    const ers = Object.entries(p || {}).filter(([kk, v]) => kk.startsWith(`el_${k}_`) && v && v.ersetzt && v.id != null).map(([, v]) => v);
    const sid = k.startsWith('s') && k !== 'steuer' ? k.slice(1) : '';   // weitere Listen stehen unter a.geraete (bis 29.12.2026 gingen ihre Änderungen hier verloren)
    if (ers.length) { let B = [...((sid ? a.geraete?.[sid] : out[k] || a[k]) || [])];
      for (const e of ers) { const i = B.findIndex(y => String(y?.id) === String(e.id)); if (i < 0) continue; if (e.weg) B.splice(i, 1); else { const { ersetzt, entwurf, geaendert, weg, ...r } = e; B[i] = r; } }
      if (sid) out.geraete = { ...(out.geraete || a.geraete || {}), [sid]: B }; else out[k] = B; }
    if (!neu.length) continue;
    if (k.startsWith('s') && k !== 'steuer') { out.geraete = out.geraete || { ...(a.geraete || {}) }; out.geraete[sid] = sid === LS.LISTE ? LS.linienDazu(out.geraete[sid], neu) : [...(out.geraete[sid] || []), ...neu.filter(x => !(out.geraete[sid] || []).some(y => y.id === x.id))]; }
    else { const B = out[k] || a[k] || []; out[k] = [...B, ...neu.filter(x => !B.some(y => y.id === x.id))]; }
  }
  // Liste vom 14.12.2026 (D4): ein Gerät Feuerwehrperipherie/ÜE setzt bei der BMA die ÜE (Prüfpunkte erscheinen). Steuergruppen aus Geräten
  // mit Haken entstehen schon beim Speichern im Entwurf (listeDialog) und kommen mit der Liste „steuer“ in die Anlage.
  if (a.typ === 'BMA' && a.ue !== true && listeEntwurf(p, 'geraeteliste', a).some(istUeGeraet)) out.ue = true;
  // Import & Zentrale (20.12.2026): genau eine Hauptzentrale (die bestehende bleibt); sie setzt Hersteller/Modell der Anlage
  if (out.geraeteliste) { out.geraeteliste = hauptzentraleSetzen(out.geraeteliste); Object.assign(out, zentraleFelder(a, out.geraeteliste)); }
  { const G = out.geraeteliste || a.geraeteliste || [], N = out.netz || a.netz || [], B = NZ.bereinigen(N, G); if (B !== N) out.netz = B; }   // 29.12.2026: höchstens ein Netzteil je Zentrale
  for (const g of Object.keys(PG.GRUPPEN)) if (p['glk_' + g] != null && !!p['glk_' + g] !== !!a['glk_' + g]) out['glk_' + g] = p['glk_' + g] ? true : null;   // „keine vorhanden“ aus der Geräteliste
  { const o = PG.ohneNachGeraet(a.ohne, listeEntwurf(p, 'geraeteliste', a).filter(x => x.entwurf && !x.geaendert)); if (o) out.ohne = o; }
  Object.assign(out, SMU.smUebernahme(p));   // 16.12.2026 (3.3): Zuordnungen der Steuermatrix el_sm_<id> → sm_<id>
  return out;
}
export const entwurfGruppen = (p, a = hol(p.anlage)) => Object.values(entwurfVon(p, a).gruppen).sort((x, y) => x.mg - y.mg).map(g => ({ ...g, melder: Object.values(g.melder || {}).filter(m => m.status !== 'entfaellt').sort((x, y) => x.nr - y.nr) }));
