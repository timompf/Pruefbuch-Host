// BMA Servicebuch – Planbibliothek und Plan-Editor (seit 1.7.0, Spec 3). Pläne liegen an der Anlage (Datensatz „plan“ mit Seitenbildern),
// Marker sind eigene Datensätze „marker“ (Ebenen Melder, Messpunkte, Notizen). Gegen Unübersichtlichkeit: Plan abdunkeln, kleine Marker
// (Details beim Antippen), Filter (Meldegruppe, nur ungeprüfte, „Meine Marker aus“). Pläne bleiben in der Wartung nutzbar.
import { A, UI, $, $$, esc, escz, de, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, optMarke } from './kern.js';
import { anleitungLink } from './wiki.js';
import { istHandy } from './breite.js';
import { S, hol, liste, speichere, loesche, api, dateiAblegen, dateienListe } from './speicher.js';
import { bildLaden } from './bildladen.js';
import * as F from './fach.js';
import * as P from './plaene.js';
import { geraeteHtml } from './plangeraete.js';
import * as ER from './planerkennungui.js';
import * as LP from './lautsprecherplan.js';
import * as LS from './lautsprecher.js';
import { bildLesen } from './planbild.js';
import { satzLoeschen } from './loeschen.js';
import { loeschKnopf } from './loeschknopf.js';
import { messTabelleHtml } from './messungui.js';
import * as RA from './rahmen.js';
import * as ME from './messung.js';
import { symbolListe } from './symbolwahl.js';

/** Pläne einer Anlage: an der Anlage und am Objekt der Anlage (1.9.0, Spec B8: ein Gebäudeplan gilt für alle Anlagen des Objekts) */
export const planeVon = aid => { const ob = hol(aid)?.objekt; return liste('plan', p => (p.anlage === aid || (ob && p.objekt === ob)) && !p.kopieVon).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de')); };
/** Pläne eines Auftrags: der Objekte und Anlagen des Auftrags, ohne die anderer Aufträge, die noch laufen */
export const planeDesAuftrags = au => { const AN = F.auftragAnlagen(au), OB = new Set(AN.map(a => hol(a)?.objekt).filter(Boolean)); return liste('plan', p => !p.kopieVon && (AN.includes(p.anlage) || OB.has(p.objekt)) && (F.loeschOrt(p).auftrag?.id === au.id || F.beiAnlage(p))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de')); };
export const markerVon = planId => liste('marker', m => m.plan === planId);
/** Melder für die Auswahl am Marker: Anlage plus Entwurf einer IBN (geprueft: Set geprüfter Schlüssel) – setzt ibn.js */
let KONTEXT = { melder: aid => F.melderVon(hol(aid)).map(m => ({ key: m.key, art: m.art, ort: m.ort })), geprueft: () => new Set(), pid: '' };
export const kontextSetzen = k => { KONTEXT = { ...KONTEXT, ...k }; };
export const melderKontext = aid => KONTEXT.melder(aid);
const ZUSTAND = { r: 0.7, dunkel: 0, ebene: 'melder', setzen: false, mg: '', nurUngeprueft: false, eigeneAus: false, seite: 1, darstellung: 'symbol', aus: new Set(), vorgang: '',
  zoom: 1, zeigen: { nr: true, typ: false, notiz: false, adr: true }, mitte: null, adrHinweis: (() => { try { return localStorage.getItem('sb_adrHinweis') !== '0'; } catch (e) { return true; } })(),
  vor: { typ: '', mg: '', nr: '', zaehlen: 'nr', zusatz: '', direkt: true, adrAn: false, adr: '', adrMax: '' },   // Voreinstellungen neuer Melder-Marker (Wunsch 11.12.2026)
  vorM: { art: 'schall', direkt: false } };   // Voreinstellungen neuer Messpunkte (Liste 12.12.2026): Messart; ohne Rückfrage oder Messwerte gleich eintragen
const TYPGRUPPEN = () => F.melderTypGruppen().map(g => ({ ...g, werte: g.werte.map(([k, t]) => [k, `${k} – ${t}`]) }));
const vorMText = () => `${ZUSTAND.vorM.art === 'stipa' ? 'STIPA' : 'Schallpegel'} · ${ZUSTAND.vorM.direkt ? 'ohne Rückfrage' : 'Messwerte eintragen'}`;
/** Inbetriebnahme, in deren Messliste neue Messpunkte gehören: die aus der Messliste gewählte, sonst die laufende der Anlage */
const messPid = aid => (hol(ZUSTAND.vorPruefung)?.anlage === aid && hol(ZUSTAND.vorPruefung).status === 'laufend' ? ZUSTAND.vorPruefung : '') || F.laufende().find(q => q.anlage === aid && q.art === 'Inbetriebnahme')?.id || '';
/** Messpunkt der Messliste zu einem Marker (gleiche Prüfung, Nummer und Messart) */
const messSatz = m => m.pruefung ? liste('messpunkt', x => x.pruefung === m.pruefung && !x.weg && String(x.nr) === String(m.nr) && (!m.mart || x.art === m.mart))[0] || null : null;
const messFelder = (art, vor = {}) => [['ort', 'Ort / Raum', 'text', { max: 120, std: vor.ort }], ...(art === 'stipa' ? [['sti', 'STI-Wert', 'zahl', { platz: 'z. B. 0,52', std: vor.sti }]]
  : [['schlaf', 'Schlafraum', 'check'], ['ruhe', 'Ruhepegel (Betriebsschall) dB(A)', 'zahl', { std: vor.ruhe }], ['alarm', 'Alarmschallpegel dB(A)', 'zahl', { std: vor.alarm }]]), ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200, std: vor.notiz }]];
function messWerte(v, art) {
  const o = { ort: v.ort || '' };
  for (const k of art === 'stipa' ? ['sti'] : ['ruhe', 'alarm']) { const w = String(v[k] ?? '').trim(); if (w && !isFinite(+w.replace(',', '.'))) throw new Error('Messwerte bitte als Zahl (Komma erlaubt).'); o[k] = w; }
  if (art !== 'stipa') o.schlaf = !!v.schlaf;
  return o;
}
const ZOOM = [1, 1.5, 2, 3, 4, 6, 8];
const vorText = () => { const V = ZUSTAND.vor; return [V.typ || 'Typ fragen', V.mg && V.nr ? `${V.mg}/${V.nr}` : 'ohne MG/Nr.', { nr: 'Nr. + 1', mg: 'MG + 1', aus: '' }[V.zaehlen], V.adrAn ? `Adr. ${V.adr || '–'} / ${V.adrMax || '∞'}` : '', V.direkt && V.typ ? 'ohne Rückfrage' : 'mit Rückfrage'].filter(Boolean).join(' · '); };
const zoomGrenze = z => Math.min(8, Math.max(1, Math.round(z * 100) / 100));

const planWegKnopf = p => F.darfPlanWeg(p) ? loeschKnopf(`data-a="plWeg" data-plan="${esc(p.id)}"`, `${p.name}: Löschen`) : '';
/** Plan löschen (31.12.2026): Seiten und Marker gehen mit, Planstände bleiben */
A.plWeg = async el => {
  const p = hol(el.dataset.plan); if (!F.darfPlanWeg(p)) return;
  const n = markerVon(p.id).length, st = liste('plan', x => x.kopieVon === p.id).length, zurueck = el.dataset.danach;
  if (!await satzLoeschen(p.id, p.kopieVon ? 'Planstand' : 'Plan', p.name, [...(n ? [['weg', 'Geht mit', n === 1 ? '1 Marker' : `${n} Marker`]] : []), ...(st ? [['bleibt', 'Bleibt', st === 1 ? '1 Planstand' : `${st} Planstände`]] : [])])) return;
  if (!zurueck) UI.neuZeichnen(); else if (location.hash.startsWith('#/plan/' + p.id)) location.hash = zurueck;      // wer inzwischen weitergeklickt hat, bleibt dort
};
/** Bibliothek: Liste der Pläne einer Anlage, Hochladen (PDF wird am Server in Seitenbilder gewandelt).
 *  vorgang: Pläne in einem Vorgang (neue gehören zu ihm); ohne Vorgang ist es die Seite der Anlage: Pläne laufender Aufträge fehlen dort bis zum Abschluss, hinweis = HTML dazu */
export function planBibliothek(el, aid, { rueck = '', vorgang = null, hinweis = '' } = {}) {
  const da = vorgang ? () => true : F.beiAnlage, L = planeVon(aid).filter(da), ed = F.darf(1), ST = planstaendeVon(aid).filter(da);
  el.innerHTML = `<div class="titelzeile"><h2>Pläne <small class="mut">${L.length}</small></h2>${anleitungLink('bedienung-plaene')}${ed ? `<button class="b primaer" data-a="plNeu" data-aid="${esc(aid)}"${vorgang ? ` data-auftrag="${esc(vorgang.auftrag || '')}" data-vorgang="${esc(vorgang.id)}"` : ''}>＋ Plan hochladen</button>` : ''}</div>
    <p class="mut">Pläne als PDF oder Bild, darauf Melder, Messpunkte und Notizen.</p>${hinweis}
    ${L.length ? `<ul class="planliste">${L.map(p => `<li><a href="#/plan/${p.id}${rueck ? '?zurueck=' + encodeURIComponent(rueck) : ''}" data-plan="${p.id}">${esc(p.name)}</a> <small class="mut">${(p.seiten || []).length} ${(p.seiten || []).length === 1 ? 'Seite' : 'Seiten'} · ${markerVon(p.id).length} Marker</small>${planWegKnopf(p)}</li>`).join('')}</ul>` : '<p class="leer">Noch keine Pläne.</p>'}
    ${ST.length ? `<details id="pl-staende" class="block"><summary>Planstände <small class="mut">${ST.length} · abgelegt bei Abschluss, nicht bearbeitbar</small></summary><ul class="planliste">${ST.map(p => `<li><span class="marke grau planrev" title="Revisionsnummer des Planstands">${P.planstandRevText(P.planstandRevVon(p, ST))}</span> <a href="#/plan/${p.id}${rueck ? '?zurueck=' + encodeURIComponent(rueck) : ''}">${esc(p.name)}</a> <small class="mut">${esc(p.grund || '')} · ${markerVon(p.id).length} Marker</small>${planWegKnopf(p)}</li>`).join('')}</ul></details>` : ''}
    ${messTabelleHtml({ anlage: aid, pruefung: messPid(aid) })}`;
}
/** Plan aus einer Datei (PDF oder Bild) anlegen → Kennung; PDF-Seiten wandelt der Server, ein Bild geht auch ohne Verbindung */
export async function planAnlegen({ anlage, objekt = '', name, datei, auftrag = '', vorgang = '', planart = '' }) {
  const id = 'pl' + uid(), buf = await datei.arrayBuffer(); let seiten, texte = [];
  try { ({ seiten, texte = [] } = await api(`plan/seiten?${new URLSearchParams({ anlage, name: datei.name, plan: id })}`, { methode: 'POST', roh: buf })); }
  catch (e) {
    if (/pdf/i.test(datei.type || datei.name)) throw new Error(e.code ? e.message : 'PDF-Pläne brauchen die Verbindung zum Server (Seiten werden dort in Bilder gewandelt). Ohne Verbindung: Plan als Bild hochladen.');
    seiten = [await dateiAblegen({ anlage, name: datei.name, kat: 'Plan', bezug: 'plan:' + id, blob: datei })];
  }
  speichere('plan', id, { anlage, ...(objekt ? { objekt } : {}), ...(auftrag ? { auftrag } : {}), ...(vorgang ? { vorgang } : {}), ...(planart ? { planart } : {}), name, seiten, ...(texte.some(s => s.t?.length) ? { texte } : {}), ebenen: Object.keys(P.EBENEN), von: S.benutzer.name, zeit: jetztIso() });
  return id;
}
A.plNeu = async el => {
  const au = el.dataset.auftrag && hol(el.dataset.auftrag), vorgang = el.dataset.vorgang || '', AN = au && !vorgang ? F.auftragAnlagen(au) : [el.dataset.aid];
  const SW = await import('./suchwahl.js'), ob0 = hol(AN[0])?.objekt || '';
  let suchen = true;
  const ok = await dialog('Plan hochladen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 120, platz: 'z. B. Grundriss EG' }], ['planart', 'Art', 'wahl', { werte: [['Plan', 'Plan / Grundriss'], ['Übersichtsplan', 'Übersichtsplan']], std: 'Plan', pflicht: true }]], {}, 'pl-')}
    <div class="feld breit"><span>Objekt (der Plan gilt für alle Anlagen des Objekts)${optMarke('leer: nur diese Anlage')}</span>${SW.wahlFeld('pl-objekt', 'objekt', ob0, { leer: '– nur diese Anlage –' })}</div>
    <label class="feld breit"><span>Datei (PDF oder Bild)</span><input type="file" id="pl-datei" accept=".pdf,image/png,image/jpeg" required></label>
    <label class="check breit"><input type="checkbox" id="pl-lesen" checked> Nummern im Plan danach erkennen</label></div>`, {
    okText: 'Hochladen', beiOk: async d => {
      pflicht(d); const f = $('#pl-datei', d).files[0]; if (!f) throw new Error('Bitte eine Datei wählen.');
      const objekt = $('#pl-objekt', d)?.value || '', aid = AN.find(a => objekt && hol(a)?.objekt === objekt) || AN[0] || el.dataset.aid;   // Ablage und Sichtbarkeit über eine Anlage des Objekts
      suchen = $('#pl-lesen', d).checked; const x = lesen(d); return planAnlegen({ anlage: aid, objekt, name: x.name, datei: f, auftrag: au?.id || '', vorgang, planart: x.planart });
    }
  });
  if (!ok) return;
  toast('Plan hochgeladen.'); UI.neuZeichnen();
  if (suchen && await nummernSuchen(ok)) location.hash = `#/plan/${ok}?zurueck=${encodeURIComponent(location.hash)}`;
};
const mitMeldern = p => !!F.typInfo(hol(p?.anlage)?.typ)?.melder;
/** Nach dem Hochladen (29.12.2026): Nummern im Text der PDF, sonst im Bild suchen und den passenden Vorschlag zeigen → true, wenn etwas übernommen wurde */
export async function nummernSuchen(id) {
  const p = hol(id), K = melderKontext(p.anlage), saa = LP.saaVon(id).length > 0, da = () => ({ melder: mitMeldern(p) && ER.erkannt(id), ls: saa ? LP.erkannt(id) : 0 });
  if (!mitMeldern(p) && !saa) return false;
  let e = da(); if (!e.melder && !e.ls) { if (!await bildLesen(id)) return false; e = da(); }
  if (!e.melder && !e.ls) { toast('Im Plan wurden keine Nummern von Meldern oder Lautsprechern erkannt.'); return false; }
  let neu = false;
  if (e.ls) neu = !!await LP.erkennen(id);
  if (e.melder && ER.lohnt(id, K)) neu = await ER.erkennen(id, K) || neu;
  return neu;
}

/** Schaltfläche mit zwei Zuständen (Liste 13.12.2026, statt Checkbox): aus = normale Schaltfläche, an = Akzentfarbe */
const schalter = (id, aktion, an, inhalt, titel = '', extra = '') => `<button type="button" class="b klein schalter${an ? ' an' : ''}" ${id ? `id="${id}"` : ''} role="switch" aria-checked="${an ? 'true' : 'false'}" data-a="${aktion}" ${extra} ${titel ? `title="${esc(titel)}"` : ''}>${inhalt}</button>`;
const schalten = (el, an) => { el.classList.toggle('an', an); el.setAttribute('aria-checked', an ? 'true' : 'false'); return an; };
/** Plan-Editor: Seite mit SVG-Ebene; o.springeZu = Melderschlüssel (Marker hervorheben) */
export async function planAnsicht(el, planId, o = {}) {
  // vor dem Aufbau des Rahmens messen (er leert die Ansicht): Rollstand und Höhe der Planfläche, damit das Neuzeichnen nicht springt (Liste 14.12.2026)
  const vorFl = $('#pl-flaeche'), vorHoehe = vorFl && vorFl.dataset.plan === planId && vorFl.dataset.seite === String(ZUSTAND.seite) ? Math.round(vorFl.getBoundingClientRect().height) : 0, vorY = window.scrollY;
  const p = hol(planId);
  if (!p) { el.innerHTML = '<h1>Plan nicht gefunden</h1>'; return; }
  const H = RA.herkunft(o.zurueck, { anlage: p.anlage, reiter: 'plaene' }), HT = o.rahmen ? 'h2' : 'h1'; if (o.rahmen) el = o.rahmen(H);
  const a = hol(p.anlage), geprueft = KONTEXT.geprueft(p.anlage), ed = F.darf(1) && !p.gesperrt;
  if (o.vorgang !== undefined) ZUSTAND.vorgang = o.vorgang || '';
  const EB = P.ebenenVon(p, ZUSTAND.vorgang), ebIds = new Set(EB.map(e => e.id)), M = markerVon(planId).filter(m => ebIds.has(m.ebene) || !P.ebenenVon(p).some(e => e.id === m.ebene));
  if (!EB.some(e => e.id === ZUSTAND.ebene)) ZUSTAND.ebene = EB[0]?.id || 'melder';
  const ebArt = P.artVon(p, ZUSTAND.ebene) || ZUSTAND.ebene;
  const ziel = o.marker ? M.find(m => m.id === o.marker) : o.springeZu ? P.markerFuerMelder(M, o.springeZu) : HERVOR ? M.find(m => m.id === HERVOR) : null;
  if (ziel) ZUSTAND.seite = ziel.seite || 1;
  const n = (p.seiten || []).length; ZUSTAND.seite = Math.min(Math.max(1, ZUSTAND.seite), Math.max(1, n));
  const MG = P.gruppenAufPlan(M); if (ZUSTAND.mg && !MG.some(g => g.mg === +ZUSTAND.mg)) ZUSTAND.mg = '';
  const sicht = P.markerFilter(M.filter(m => (m.seite || 1) === ZUSTAND.seite && P.gezeichnet(m)), { mg: ZUSTAND.mg, nurUngeprueft: ZUSTAND.nurUngeprueft, eigeneAus: ZUSTAND.eigeneAus, aus: ZUSTAND.aus }, geprueft);
  SICHT = { plan: planId, ids: sicht.map(m => m.id), ebenen: EB.filter(e => !ZUSTAND.aus.has(e.id)).map(e => e.id) };
  FARBEN = Object.fromEntries(P.ebenenVon(p).map(e => [e.id, e]));
  DOPPELT = ZUSTAND.adrHinweis ? P.doppelteAdr(adrGruppe(p.anlage)) : new Set();
  el.innerHTML = `${o.rahmen ? '' : `<p class="pfad"><a href="#/">Übersicht</a> › <a href="${esc(H.zurueck)}">${a ? esc(F.anlageTitel(a)) : 'Anlage'}</a> › Plan</p>`}
    <div class="titelzeile editorkopf"><${HT}><a class="b klein zurueck" href="${esc(H.zurueck)}" data-zurueck title="Zurück (Alt + ←)">← Zurück</a><span>${esc(p.name)} ${p.gesperrt ? '<span class="marke grau">Planstand (nicht bearbeitbar)</span>' : ''}</span></${HT}><div class="knopfreihe">${ed && !p.kopieVon && mitMeldern(p) ? `<button class="b klein" data-a="plErkennen" data-plan="${esc(planId)}" title="Beschriftungen wie 3/12 im Plan lesen, mit den angelegten Meldern verknüpfen und fehlende Melder vorschlagen">Melder erkennen …</button>` : ''}${ed && !p.kopieVon && LP.saaVon(planId).length ? `<button class="b klein" data-a="lpErkennen" data-plan="${esc(planId)}" title="Beschriftungen wie K 3A/2 im Plan lesen und daraus einen Entwurf des Lautsprecherverzeichnisses anlegen">Lautsprecher erkennen …</button>` : ''}${p.kopieVon ? '' : `<button class="b klein" data-a="plAblegen" data-plan="${esc(planId)}" title="Den Plan, wie er gerade zu sehen ist, als PDF unter Anhänge und als Planstand ablegen">Unter Anhänge ablegen …</button>`}${F.darfPlanWeg(p) ? `<button type="button" class="b klein gefahr" data-a="plWeg" data-plan="${esc(planId)}" data-danach="${esc(H.zurueck)}">Löschen</button>` : ''}${n > 1 ? `<button class="b" data-a="plSeite" data-d="-1" ${ZUSTAND.seite <= 1 ? 'disabled' : ''}>‹</button><span>Seite ${ZUSTAND.seite} / ${n}</span><button class="b" data-a="plSeite" data-d="1" ${ZUSTAND.seite >= n ? 'disabled' : ''}>›</button>` : ''}</div></div>
    <div class="planleiste"><b class="pl-gruppe">Ansicht</b><div class="werkzeug planwerkzeug" id="pl-ansicht">
      <label class="pw-feld">Plan abdunkeln <input type="range" id="pl-dunkel" min="0" max="80" value="${ZUSTAND.dunkel}" data-i="plDunkel"></label>
      <span class="zoomwahl pw-feld"><span class="pw-name">Zoom</span><button class="b klein" data-a="plZoom" data-d="-1" title="Verkleinern (−)" ${ZUSTAND.zoom <= 1 ? 'disabled' : ''}>−</button><span id="pl-zoomwert">${Math.round(ZUSTAND.zoom * 100)} %</span><button class="b klein" data-a="plZoom" data-d="1" title="Vergrößern (+)" ${ZUSTAND.zoom >= 8 ? 'disabled' : ''}>＋</button><button class="b klein" data-a="plZoom" data-d="0" title="Ganzen Plan zeigen (0)" ${ZUSTAND.zoom > 1 ? '' : 'disabled'}>Einpassen</button></span></div>
    <b class="pl-gruppe">Anzeigen</b><div class="werkzeug planwerkzeug" id="pl-filter">
      <label class="pw-feld">nur MG <select id="pl-mg" data-c="plMg" title="nur diese Meldegruppe zeigen"><option value="">alle (${MG.reduce((s, g) => s + g.n, 0)})</option>${MG.map(g => `<option value="${g.mg}" ${+ZUSTAND.mg === g.mg ? 'selected' : ''}>MG ${g.mg} (${g.n})</option>`).join('')}</select></label>
      ${schalter('pl-ungeprueft', 'plUngeprueft', ZUSTAND.nurUngeprueft, 'nur ungeprüfte', 'nur Melder zeigen, die noch nicht geprüft sind')}${schalter('pl-eigene', 'plEigene', ZUSTAND.eigeneAus, 'Meine Marker aus', 'alle Marker ausblenden')}</div>
    <b class="pl-gruppe">Beschriftung</b><div class="werkzeug planwerkzeug" id="pl-zeigen">${P.ZEIGEN.map(([k, n]) => schalter('pl-z-' + k, 'plZeigen', ZUSTAND.zeigen[k], esc(n), `${n} an den Markern und in den Listen zeigen`, `data-k="${k}"`)).join('')}
      ${schalter('pl-adrhinweis', 'plAdrHinweis', ZUSTAND.adrHinweis, '⚠ doppelte Adr./SN', 'Hinweis bei doppelter Adresse/SN: doppelte Adressen/SN markieren und beim Speichern melden')}</div>
    <b class="pl-gruppe">Ebenen${ZUSTAND.vorgang ? ' dieses Schritts' : ''}</b><div class="werkzeug" id="pl-ebenen">${EB.map(e => `<span class="ebenenwahl">${schalter('', 'plEbeneAn', !ZUSTAND.aus.has(e.id), `<span class="farbpunkt" style="background:${esc(e.farbe || '#888')}"></span> ${esc(e.name)}`, `${P.EBENENARTEN[e.art]} ein- oder ausblenden`, `data-id="${esc(e.id)}"`)}${ed ? `<button class="b loesch" data-a="plEbeneWeg" data-plan="${esc(planId)}" data-id="${esc(e.id)}" aria-label="Ebene ${esc(e.name)} löschen" title="Ebene „${esc(e.name)}“ löschen">×</button>` : ''}</span>`).join(' ')}
      ${ed ? `<button class="b klein" data-a="plEbeneNeu" data-plan="${esc(planId)}">＋ Ebene</button>` : ''}</div>
    ${ed ? `<b class="pl-gruppe">Setzen</b><div class="werkzeug planwerkzeug" id="pl-vor">${schalter('pl-setzen', 'plSetzen', ZUSTAND.setzen, 'Marker setzen', 'Antippen des Plans setzt einen Marker (M)')}
      <label class="pw-feld">Ebene <select id="pl-ebene" data-c="plEbene" title="Ebene neuer Marker">${EB.map(e => `<option value="${esc(e.id)}" ${ZUSTAND.ebene === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
      <details id="pl-vmelder" class="planvor" ${ebArt === 'melder' ? '' : 'hidden'} ${(ZUSTAND.vorOffen ?? !istHandy()) ? 'open' : ''}><summary>Voreinstellungen Melder <b id="pl-vsum">${esc(vorText())}</b></summary><div class="planvor-felder">
      <div class="pv-zeile"><span class="pv-name">Melder</span><div class="pv-felder"><label class="pw-feld">Meldertyp <select id="pl-vtyp" data-c="plVor" data-k="typ"><option value="">– bei jedem Marker fragen –</option>${F.melderTypGruppen().map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(([k, t]) => `<option value="${esc(k)}" ${ZUSTAND.vor.typ === k ? 'selected' : ''}>${esc(k)} – ${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="pw-feld" title="Wie neue Melder-Marker gezeichnet werden">Darstellung <select id="pl-darstellung" data-c="plDarstellung">${Object.entries(P.DARSTELLUNG).map(([k, t]) => `<option value="${k}" ${ZUSTAND.darstellung === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="pw-feld">Zusatz <select id="pl-vzusatz" data-c="plVor" data-k="zusatz">${P.ZUSATZ.map(([k, t]) => `<option value="${k}" ${ZUSTAND.vor.zusatz === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div></div>
      <div class="pv-zeile"><span class="pv-name">Nummer</span><div class="pv-felder"><label class="pw-feld">MG <input id="pl-vmg" size="3" inputmode="numeric" value="${esc(ZUSTAND.vor.mg)}" data-c="plVor" data-k="mg"></label><label class="pw-feld">Nr. <input id="pl-vnr" size="3" inputmode="numeric" value="${esc(ZUSTAND.vor.nr)}" data-c="plVor" data-k="nr"></label>
        <label class="pw-feld">danach <select id="pl-vzaehlen" data-c="plVor" data-k="zaehlen">${[['nr', 'Nr. + 1'], ['mg', 'MG + 1'], ['aus', 'gleich lassen']].map(([k, t]) => `<option value="${k}" ${ZUSTAND.vor.zaehlen === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div></div>
      <div class="pv-zeile" id="pl-vadresse"><span class="pv-name">Adresse/SN</span><div class="pv-felder"><label class="pw-feld">Nr <input id="pl-vadr" size="5" maxlength="6" inputmode="numeric" value="${esc(ZUSTAND.vor.adr)}" data-c="plVor" data-k="adr" title="Adresse des nächsten Melder-Markers (nur Ziffern)"></label>
        <label class="pw-feld">max. <input id="pl-vadrmax" size="5" maxlength="6" inputmode="numeric" value="${esc(ZUSTAND.vor.adrMax)}" data-c="plVor" data-k="adrMax" title="höchste Adresse (z. B. 127 je Ring); beim Erreichen erscheint ein Hinweis"></label>
        ${schalter('pl-vadran', 'plVorSchalter', ZUSTAND.vor.adrAn, '+1', 'Adresse hochzählen: Jeder neue Melder-Marker bekommt die nächste Adresse; bei der Max.-Adresse erscheint ein Hinweis', 'data-k="adrAn" aria-label="Adresse hochzählen"')}</div></div>
      <div class="pv-zeile"><span class="pv-name">Setzen</span><div class="pv-felder">${schalter('pl-vdirekt', 'plVorSchalter', ZUSTAND.vor.direkt, 'ohne Rückfrage setzen', 'Mit Meldertyp: Antippen setzt den Marker sofort mit diesen Angaben', 'data-k="direkt"')}</div></div></div></details>
      <details id="pl-vmess" class="planvor" ${ebArt === 'messpunkt' ? '' : 'hidden'} ${(ZUSTAND.vorMOffen ?? !istHandy()) ? 'open' : ''}><summary>Voreinstellungen Messpunkte <b id="pl-vmsum">${esc(vorMText())}</b></summary><div class="planvor-felder">
      <div class="pv-zeile"><span class="pv-name">Messung</span><div class="pv-felder"><label class="pw-feld">Messart <select id="pl-vmart" data-c="plVorM" data-k="art">${Object.entries(P.MESSARTEN).map(([k, t]) => `<option value="${k}" ${ZUSTAND.vorM.art === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        ${schalter('pl-vmdirekt', 'plVorMSchalter', ZUSTAND.vorM.direkt, 'ohne Rückfrage setzen', 'Aus: Beim Setzen fragt ein Fenster nach Ort und Messwerten. An: Antippen setzt den Messpunkt sofort mit der nächsten Nummer.', 'data-k="direkt"')}</div></div>
      <small class="mut pw-breit" id="pl-vmhin">${messPid(p.anlage) ? 'Die Messpunkte stehen auch in der Messliste der laufenden Inbetriebnahme (Reiter Schallmessung).' : 'Ohne laufende Inbetriebnahme bleiben die Messwerte am Marker.'}</small></div></details></div>` : ''}</div>
    <div class="planflaeche" id="pl-flaeche" tabindex="0" role="group" aria-label="Plan, mit den Pfeiltasten verschieben" data-plan="${esc(planId)}" data-seite="${ZUSTAND.seite}"${vorHoehe ? ` style="min-height:${vorHoehe}px"` : ''}><div class="planinhalt" id="pl-inhalt" style="width:${ZUSTAND.zoom * 100}%"><img id="pl-bild" alt="Plan" draggable="false" style="opacity:${(100 - ZUSTAND.dunkel) / 100}"><svg id="pl-svg" viewBox="0 0 1000 ${Math.round(1000 * ZUSTAND.r)}">${sicht.map(m => markerSvg(m, m === ziel, geprueft)).join('')}</svg></div></div>
    <p class="mut klein">${sicht.length} von ${M.length} Markern sichtbar. ${ed ? 'Marker antippen für Details, ziehen zum Verschieben.' : ''} Zoomen: ＋/−, zwei Finger oder Strg + Mausrad; verschieben durch Ziehen auf dem Plan.</p>
    ${notizListe(sicht)}${p.kopieVon ? '' : messTabelleHtml({ anlage: p.anlage, pruefung: messPid(p.anlage), plan: planId })}${p.kopieVon ? '' : geraeteHtml(planId, ZUSTAND.zeigen, ed)}`;
  const sid = (p.seiten || [])[ZUSTAND.seite - 1];
  const hoeheFrei = () => { const fl2 = $('#pl-flaeche'); if (fl2) fl2.style.minHeight = ''; };   // gemerkte Höhe nur bis Bild geladen oder gescheitert (Liste 15.12.2026)
  const bild = $('#pl-bild'), bildDa = () => { hoeheFrei(); const r = bild.naturalHeight / bild.naturalWidth; if (r > 0 && Math.abs(r - ZUSTAND.r) > 0.001) { ZUSTAND.r = r; $('#pl-svg')?.setAttribute('viewBox', `0 0 1000 ${Math.round(1000 * r)}`); if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) UI.neuZeichnenBald(); else UI.neuZeichnen(); } };   // Plan kam später: eine angefangene Eingabe darunter bleibt stehen
  const laden = () => { hoeheFrei(); bildLaden({ id: sid, bild, kasten: $('#pl-flaeche'), sperren: [$('.zoomwahl')].filter(Boolean), was: (p.seiten || []).length > 1 ? 'Die Planseite' : 'Der Plan', da: u => { BILDURL.set(sid, u); bildDa(); } }); };
  if (sid && BILDURL.has(sid)) { bild.onload = bildDa; bild.onerror = () => { bild.onerror = null; BILDURL.delete(sid); laden(); }; bild.src = BILDURL.get(sid); }   // schon geladen: sofort, kein Flackern; doch nicht lesbar: Hinweis statt kaputtem Bild
  else if (sid) laden();
  if (vorY && window.scrollY !== vorY) window.scrollTo(0, vorY);
  const fl = $('#pl-flaeche');
  // Zustand sofort beim Antippen merken: das toggle-Ereignis kommt verzögert – wurde dazwischen neu gezeichnet, sprang der Block zurück (Liste 12.12.2026)
  for (const [sel, k] of [['#pl-vmelder', 'vorOffen'], ['#pl-vmess', 'vorMOffen']]) { const dt = $(sel); if (!dt) continue;
    dt.querySelector('summary').addEventListener('click', () => { ZUSTAND[k] = !dt.open; });
    dt.addEventListener('toggle', () => { if (dt.isConnected) ZUSTAND[k] = dt.open; }); }
  if (ziel) setTimeout(() => $(`[data-marker="${ziel.id}"]`)?.scrollIntoView?.({ block: 'center', inline: 'center' }), 50);
  else if (ZUSTAND.mitte && fl) { const { cx, cy } = ZUSTAND.mitte; ZUSTAND.mitte = null; requestAnimationFrame(() => { fl.scrollLeft = cx * fl.scrollWidth - fl.clientWidth / 2; fl.scrollTop = cy * fl.scrollHeight - fl.clientHeight / 2; }); }
  binden(planId, ed);
}
const MIT_NR = ['melder', 'lautsprecher'];
/** Felder und Prüfung der Nummer eines Lautsprechers */
const LS_FELDER = (vor = '') => [['linie', 'Linie', 'text', { max: 8, platz: 'z. B. 3A', pflicht: true, std: vor.split('/')[0] }], ['nr', 'Nummer', 'zahl', { pflicht: true, std: vor.split('/')[1] || '' }]];
const lsRef = v => { const l = LS.lesenLs(`${v.linie}/${v.nr}`, true); if (!l) throw new Error('Bitte Linie (z. B. 3A) und Nummer des Lautsprechers angeben.'); return `${l.kreis}/${l.nr}`; };
let FARBEN = {}, DOPPELT = new Set();
/** Adresse (blob:-URL) je Planseite, damit das Bild beim Neuzeichnen sofort da ist */
const BILDURL = new Map();
/** Marker, unter denen Adresse/SN verglichen werden: alle der Anlage (über alle Pläne) */
const adrGruppe = aid => liste('marker', m => m.anlage === aid && !m.weg);
/** Hinweis nach dem Speichern, wenn die Adresse/SN schon vergeben ist (abschaltbar) */
function adrMelden(id) {
  const m = hol(id), a = String(m?.adr || '').trim().toLowerCase(); if (!a || !ZUSTAND.adrHinweis) return;
  const A = adrGruppe(m.anlage).filter(x => x.id !== id && String(x.adr || '').trim().toLowerCase() === a);
  if (A.length) toast(`Hinweis: Adresse/SN ${m.adr} ist schon vergeben (${A.map(x => x.ref || (FARBEN[x.ebene] || {}).name || 'Marker').join(', ')}).`);
}
const messTitel = m => { const s = messSatz(m) || m, t = P.messText({ ...s, mart: m.mart || s.art }); return `${m.mart ? ' · ' + (m.mart === 'stipa' ? 'STIPA' : 'Schallpegel') : ''}${s.ort ? ' · ' + s.ort : ''}${t ? ' · ' + t : ''}`; };
const bezugText = m => { const r = m.ref && hol(m.ref); return m.art === 'aufgabe' ? r?.titel || 'Aufgabe' : m.art === 'mangel' ? r?.text || 'Mangel' : m.art === 'datei' ? m.notiz || 'Datei' : ''; };
function markerSvg(m, hervor, geprueft) {
  const art = m.art || m.ebene, eb = FARBEN[m.ebene] || {}, fb = esc(eb.farbe || P.FARBE[art] || '#888');
  const x = m.x * 1000, y = m.y * 1000 * ZUSTAND.r, nr = String(m.ref || m.nr || '').split('/').pop(), cls = `marker ebene-${art}${hervor ? ' hervor' : ''}${m.ref && geprueft.has(m.ref) ? ' geprueft' : ''}`;
  const t = `${eb.name || P.EBENENARTEN[art] || ''}${MIT_NR.includes(art) && m.ref ? ' ' + m.ref : ''}${m.typ && art !== 'lautsprecher' ? ' · ' + m.typ : ''}${m.zu ? ' · auch ' + m.zu : ''}${m.zusatz ? ' · ' + P.zusatzName(m.zusatz) : ''}${bezugText(m) ? ' · ' + bezugText(m) : ''}${art === 'messpunkt' ? messTitel(m) : ''}${m.adr && P.hatAdresse(m) ? ' · Adresse/SN ' + m.adr : ''}${m.notiz && art !== 'datei' ? ' · ' + m.notiz : ''}`;
  let g;
  if (art === 'aufgabe') g = `<rect x="-10" y="-10" width="20" height="20" rx="4" fill="${fb}"/><text y="5" text-anchor="middle" font-size="12" fill="#fff">A</text>`;
  else if (art === 'mangel') g = `<path d="M0 -12 L12 10 L-12 10 Z" fill="${fb}"/><text y="7" text-anchor="middle" font-size="12" fill="#fff">!</text>`;
  else if (art === 'datei') g = `<circle r="11" fill="${fb}"/><text y="4" text-anchor="middle" font-size="11" fill="#fff">F</text>`;
  else if (art === 'frei') g = `<circle r="7" fill="${fb}" stroke="#fff" stroke-width="2"/><text x="11" y="4" font-size="13" fill="${fb}" class="freitext">${esc(String(m.notiz || '').slice(0, 40))}</text>`;
  else if (art === 'notiz') g = `<rect x="-9" y="-9" width="18" height="18" rx="3" class="notizmarke"/><text y="5" text-anchor="middle" font-size="12">N</text>`;
  else if (art === 'messpunkt') g = `<circle r="11" class="messmarke"/><text y="4" text-anchor="middle" font-size="11">${esc(m.nr || '')}</text>`;
  else if (m.darstellung === 'ring') g = `<circle r="12" class="ringmarke"/><text y="4" text-anchor="middle" font-size="11">${esc(nr)}</text>`;
  else if (m.darstellung === 'original') g = `<circle r="7" fill="${esc(m.farbe || '#c62828')}" stroke="#fff" stroke-width="2"/>`;
  else g = `<g transform="translate(-12,-12)" class="symbol">${P.symbolFuer(m.symbol || m.typ)}</g>`;
  const B = P.beschriftung(m, ZUSTAND.zeigen, 24), k = Math.round(1000 / Math.sqrt(ZUSTAND.zoom)) / 1000;   // Marker wachsen beim Zoomen nur mäßig mit
  const nz = B.zeilen.length + (B.adr ? 1 : 0), dop = B.adr && DOPPELT.has(B.adr.toLowerCase());
  const lab = B.zeilen.map((z, i) => `<text x="15" y="${i * 13 - (nz - 1) * 6.5 + 4}" class="mlabel${i ? ' mnotiz' : ''}">${esc(z)}</text>`).join('')
    + (B.adr ? `<text x="15" y="${B.zeilen.length * 13 - (nz - 1) * 6.5 + 4}" class="mlabel madr${dop ? ' doppelt' : ''}">${dop ? '⚠ ' : ''}${esc(B.adr)}</text>` : '');
  return `<g class="${cls}" data-marker="${esc(m.id)}" transform="translate(${x},${y}) scale(${k})"><title>${esc(t)}</title>${hervor ? '<circle r="22" class="hervorring"/>' : ''}${g}${lab}</g>`;
}
/** Marker einer Planseite als SVG-Inhalt, nur zur Anzeige (Plan-Popup, Liste 13.12.2026); r = Höhe/Breite des Bildes, hervor = Kennung des hervorgehobenen Markers */
export function markerBild(planId, seite, r, hervor = '') {
  const p = hol(planId), alt = { r: ZUSTAND.r, zoom: ZUSTAND.zoom }, altF = FARBEN, altD = DOPPELT;
  FARBEN = Object.fromEntries(P.ebenenVon(p).map(e => [e.id, e])); DOPPELT = new Set(); ZUSTAND.r = r; ZUSTAND.zoom = 1;
  try { const g = KONTEXT.geprueft(p.anlage); return markerVon(planId).filter(m => (m.seite || 1) === seite && P.gezeichnet(m)).map(m => markerSvg(m, m.id === hervor, g)).join(''); }
  finally { Object.assign(ZUSTAND, alt); FARBEN = altF; DOPPELT = altD; }
}
/** Notizen der sichtbaren Marker in voller Länge unter dem Plan (gekürzte Beschriftungen) */
function notizListe(sicht) {
  if (!ZUSTAND.zeigen.notiz && !ZUSTAND.zeigen.nr) return '';
  const N = sicht.filter(m => String(m.notiz || '').trim() && !['frei', 'datei'].includes(m.art || m.ebene));
  if (!N.length) return '';
  const L = N.map(m => [m, P.beschriftung(m, { nr: true, notiz: true }, 24)]).sort((a, b) => String(a[0].ref || '').localeCompare(String(b[0].ref || ''), 'de', { numeric: true }));
  return `<details class="notizliste" ${L.some(([, b]) => b.gekuerzt) ? 'open' : ''}><summary>Notizen auf dieser Seite (${N.length})</summary><ul>${L.map(([m]) => `<li><a href="javascript:void 0" data-a="plMarkerZeigen" data-id="${esc(m.id)}">${esc(m.ref || (FARBEN[m.ebene] || {}).name || 'Notiz')}</a> ${escz(m.notiz)}</li>`).join('')}</ul></details>`;
}
function binden(planId, ed) {
  const svg = $('#pl-svg'); if (!svg) return;
  const pos = e => { const r = svg.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  let zieh = null, bewegt = false, schieb = null, zwei = null; const fl = $('#pl-flaeche'), inh = $('#pl-inhalt'), Z = new Map();
  const abstand = () => { const [a, b] = [...Z.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const zoomSetzen = (z, mx, my) => {   // z um den Punkt (mx, my) im Fenster der Planfläche; ohne Neuzeichnen (Gesten)
    const r = fl.getBoundingClientRect(), px = (fl.scrollLeft + mx - r.left) / fl.scrollWidth, py = (fl.scrollTop + my - r.top) / fl.scrollHeight;
    inh.style.width = z * 100 + '%'; ZUSTAND.zoom = z; const w = $('#pl-zoomwert'); if (w) w.textContent = Math.round(z * 100) + ' %';
    fl.scrollLeft = px * fl.scrollWidth - (mx - r.left); fl.scrollTop = py * fl.scrollHeight - (my - r.top);
  };
  const neuMitZoom = () => { ZUSTAND.mitte = { cx: (fl.scrollLeft + fl.clientWidth / 2) / fl.scrollWidth, cy: (fl.scrollTop + fl.clientHeight / 2) / fl.scrollHeight }; UI.neuZeichnen(); };
  fl?.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoomSetzen(zoomGrenze(ZUSTAND.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)), e.clientX, e.clientY); clearTimeout(fl._t); fl._t = setTimeout(neuMitZoom, 250); }, { passive: false });
  svg.addEventListener('pointerdown', e => {
    Z.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Z.size === 2) { zieh = null; schieb = null; const [a, b] = [...Z.values()]; zwei = { d: abstand(), z: ZUSTAND.zoom, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }   // zwei Finger: zoomen und schieben
    svg.setPointerCapture?.(e.pointerId);
    const g = e.target.closest('[data-marker]');
    if (g && ed) { zieh = g; bewegt = false; return; }
    schieb = { x: e.clientX, y: e.clientY, sl: fl.scrollLeft, st: fl.scrollTop, bewegt: false };
  });
  svg.addEventListener('pointermove', e => {
    if (Z.has(e.pointerId)) Z.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zwei && Z.size === 2) { const [a, b] = [...Z.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; fl.scrollLeft -= x - zwei.x; fl.scrollTop -= y - zwei.y; zwei.x = x; zwei.y = y; zoomSetzen(zoomGrenze(zwei.z * abstand() / zwei.d), x, y); return; }
    if (zieh) { const p = pos(e); bewegt = true; zieh.setAttribute('transform', `translate(${p.x * 1000},${p.y * 1000 * ZUSTAND.r}) scale(${Math.round(1000 / Math.sqrt(ZUSTAND.zoom)) / 1000})`); return; }
    if (schieb) { const dx = e.clientX - schieb.x, dy = e.clientY - schieb.y; if (!schieb.bewegt && Math.hypot(dx, dy) < 6) return; schieb.bewegt = true; fl.scrollLeft = schieb.sl - dx; fl.scrollTop = schieb.st - dy; }
  });
  const ende = e => { Z.delete(e.pointerId); if (zwei) { if (!Z.size) { zwei = null; neuMitZoom(); } return true; } return false; };
  svg.addEventListener('pointercancel', e => { ende(e); zieh = null; schieb = null; });
  svg.addEventListener('pointerup', e => {
    if (ende(e)) return;
    if (zieh) { const id = zieh.dataset.marker, p = pos(e); const g = zieh; zieh = null; if (bewegt) { const m = hol(id); speichere('marker', id, P.verschieben(m, p.x, p.y)); return; } ZUSTAND.letzter = g.dataset.marker; markerDetails(g.dataset.marker); return; }
    const s0 = schieb; schieb = null; if (s0?.bewegt) return;
    if (e.target.closest('[data-marker]')) { ZUSTAND.letzter = e.target.closest('[data-marker]').dataset.marker; markerDetails(e.target.closest('[data-marker]').dataset.marker); return; }
    if (ed && ZUSTAND.setzen) { const p = pos(e); markerNeu(planId, p.x, p.y); }
  });
}
/** Entf / Rücktaste im Plan-Editor (Liste 15.12.2026): mehrere gewählte Marker → „Auswahl entfernen“, genau ein gewählter oder zuletzt
 *  angetippter Marker → Rückfrage „Marker entfernen?“; nicht in Eingabefeldern und Fenstern, ohne Schreibrecht gibt es die Schaltflächen nicht */
if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
  if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  if (!$('#pl-flaeche') || !$('#pl-geraete [data-a="plGSelWeg"]') || document.querySelector('dialog[open], .kontextmenue') || e.target?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
  const sel = $$('#pl-geraete tbody tr.gewaehlt');
  if (sel.length > 1) { const b = $('#pl-geraete [data-a="plGSelWeg"]'); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  if (sel.length === 1) { const b = sel[0].querySelector('[data-a="plGWeg"]'); if (b) { e.preventDefault(); b.click(); } return; }
  const id = ZUSTAND.letzter, m = id && hol(id); if (!m || m.weg || !$(`#pl-svg [data-marker="${CSS.escape(id)}"]`)) return;
  e.preventDefault();
  frage('Marker entfernen', `Marker ${m.ref || m.nr || m.typ || ''} vom Plan entfernen?`, 'Entfernen').then(ja => { if (ja) { loesche(id); ZUSTAND.letzter = ''; UI.neuZeichnen(); } });
});
async function markerNeu(planId, x, y) {
  const p = hol(planId), ML = KONTEXT.melder(p.anlage), ebene = ZUSTAND.ebene, art = P.artVon(p, ebene) || ebene, eb = P.ebenenVon(p).find(e => e.id === ebene) || {};
  const AU = art === 'aufgabe' ? liste('aufgabe', x => !x.weg && !x.erledigt && (x.anlage === p.anlage || (p.objekt && hol(x.anlage)?.objekt === p.objekt)) && (!eb.vorgang || x.vorgang === eb.vorgang)) : [];
  const MA = art === 'mangel' ? liste('mangel', m => (m.anlage === p.anlage || (p.objekt && hol(m.anlage)?.objekt === p.objekt)) && F.istOffen(m)) : [];
  let DT = [];
  if (art === 'datei') { try { DT = ((await dateienListe(p.anlage)).liste || []).filter(f => f.kat !== 'Plan'); } catch (e) { toast('Dateien lassen sich nur mit Verbindung zum Server wählen.', 'fehler'); return; } }
  const V = ZUSTAND.vor;
  /** Adresse für den nächsten Melder-Marker, wenn gezählt wird ('' = keine: Zählung aus, leer, nicht numerisch oder Max.-Adresse überschritten) */
  const adrVorschlag = () => V.adrAn ? P.adrWeiter({ naechste: V.adr, max: V.adrMax }).adr : '';
  /** Melder-Marker bilden und speichern; der Melder muss noch nicht angelegt sein (Wunsch 11.12.2026). Danach MG oder Nr. weiterzählen. */
  const lautsprecherSetzen = v => {
    const ref = lsRef(v), [kreis, nr] = ref.split('/'); if (markerVon(planId).some(m => m.ref === ref && (m.art || m.ebene) === 'lautsprecher')) throw new Error(`Lautsprecher ${ref} liegt schon auf diesem Plan.`);
    const id = speichere('marker', null, P.markerBilden({ plan: planId, anlage: LP.saaVon(planId)[0]?.id || p.anlage, seite: ZUSTAND.seite, x, y, ebene, ref, typ: 'LSP', notiz: v.notiz, von: S.benutzer.name }, art));
    LP.insVerzeichnis(planId, [{ kreis, nr: +nr }]); ZUSTAND.vorLs = `${kreis}/${+nr + 1}`; return id;
  };
  const melderSetzen = v => {
    const ref = P.meldeRef(v.mg, v.nr), adr = P.adrPruefen(v.adr);
    if (ref && markerVon(planId).some(m => m.ref === ref && (m.art || m.ebene) === 'melder')) throw new Error(`Für Melder ${ref} liegt schon ein Marker auf diesem Plan – verschiebe ihn statt einen zweiten zu setzen.`);
    const m = P.markerBilden({ plan: planId, anlage: p.anlage, seite: ZUSTAND.seite, x, y, ebene, darstellung: ZUSTAND.darstellung, typ: v.typ, zusatz: v.zusatz, notiz: v.notiz, adr, ref, von: S.benutzer.name }, art);
    const id = speichere('marker', null, m); adrMelden(id);
    Object.assign(V, P.weiterzaehlen({ mg: v.mg, nr: v.nr }, V.zaehlen), { typ: v.typ, zusatz: v.zusatz || '' });
    if (V.adrAn) {   // Adressen hochzählen (Liste 13.12.2026): von der vergebenen Adresse aus weiter; bei der Max.-Adresse Hinweis, danach hält die Zählung an
      const z = P.adrWeiter({ naechste: adr || V.adr, max: V.adrMax });
      if (adr && !z.aus) { V.adr = z.naechste; if (z.erreicht) toast(`Max.-Adresse ${V.adrMax} erreicht – weitere Marker bekommen keine Adresse, bis eine neue Startadresse eingetragen ist.`); }
    }
    return id;
  };
  if (art === 'melder' && V.direkt && V.typ) {
    try { melderSetzen({ ...V, notiz: '', adr: adrVorschlag() }); } catch (e) { toast(e.message, 'fehler'); return; }
    UI.neuZeichnen(); return;
  }
  if (art === 'messpunkt') return messpunktNeu(p, planId, x, y, ebene);
  const F_ = art === 'aufgabe' ? [['ref', 'Aufgabe', 'wahl', { werte: AU.map(x => [x.id, x.titel]), pflicht: true }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200 }]]
    : art === 'mangel' ? [['ref', 'Mangel', 'wahl', { werte: MA.map(m => [m.id, `${F.mangelOrt(m)}: ${m.text}`]), pflicht: true }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200 }]]
    : art === 'datei' ? [['ref', 'Foto / Dokument', 'wahl', { werte: DT.map(f => [f.id, `${f.name} (${f.kat || ''})`]), pflicht: true }]]
    : art === 'frei' ? [['notiz', 'Text', 'text', { pflicht: true, max: 80 }]]
    : art === 'melder' ? [['mg', 'Meldegruppe', 'zahl', { std: V.mg, hilfe: 'leer lassen = Marker ohne Melder' }], ['nr', 'Meldernummer', 'zahl', { std: V.nr }], ['typ', 'Vorgesehener Meldertyp', 'wahl', { gruppen: TYPGRUPPEN(), pflicht: true, std: V.typ }], ['zusatz', 'Zusatz', 'wahl', { werte: P.ZUSATZ.slice(1), std: V.zusatz }], ['adr', 'Adresse/SN', 'text', { max: 6, std: adrVorschlag(), hilfe: V.adrAn ? `höchstens 6 Zeichen · gezählt wird bis ${V.adrMax || 'ohne Grenze'}` : 'höchstens 6 Zeichen' }], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200 }]]
    : art === 'lautsprecher' ? [...LS_FELDER(ZUSTAND.vorLs || ''), ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200 }]]
    : [['notiz', 'Notiz', 'textlang', { pflicht: true }]];
  const ok = await dialog(`${eb.name || P.EBENENARTEN[art]}: Marker setzen`, `<div class="raster">${felder(F_, {}, 'mk-')}</div>`, {
    beiOk: d => {
      pflicht(d); const v = lesen(d);
      if (art === 'melder') return melderSetzen(v);
      if (art === 'lautsprecher') return lautsprecherSetzen(v);
      if (art === 'datei') v.notiz = (DT.find(f => f.id === v.ref) || {}).name || '';
      const m = P.markerBilden({ plan: planId, anlage: p.anlage, seite: ZUSTAND.seite, x, y, ebene, darstellung: ZUSTAND.darstellung, ...v, ref: v.ref || '', von: S.benutzer.name }, art);
      return speichere('marker', null, m);
    }
  });
  if (ok) UI.neuZeichnen();
}
/** Messpunkt auf dem Plan setzen (Liste 12.12.2026): mit Messart aus den Voreinstellungen; läuft eine Inbetriebnahme, steht er zugleich in deren Messliste.
 *  „ohne Rückfrage“: nächste freie Nummer, sofort; sonst fragt ein Fenster nach Ort und Messwerten. */
async function messpunktNeu(p, planId, x, y, ebene) {
  const pid = messPid(p.anlage), vorSatz = ZUSTAND.vorNr && pid ? liste('messpunkt', q => q.pruefung === pid && !q.weg && String(q.nr) === ZUSTAND.vorNr && (!ZUSTAND.vorArt || q.art === ZUSTAND.vorArt))[0] : null;
  const mart = vorSatz?.art || ZUSTAND.vorArt || ZUSTAND.vorM.art;
  const belegt = () => [...liste('marker', m => m.anlage === p.anlage && (m.art || m.ebene) === 'messpunkt' && (m.mart || 'schall') === mart && (m.pruefung || '') === pid), ...(pid ? liste('messpunkt', q => q.pruefung === pid && !q.weg && q.art === mart) : [])];
  const setzen = v => {
    const nr = String(v.nr || '').trim(); if (!nr) throw new Error('Bitte die Messpunkt-Nr. angeben.');
    if (markerVon(planId).some(m => (m.art || m.ebene) === 'messpunkt' && String(m.nr) === nr && (m.mart || 'schall') === mart && (m.pruefung || '') === pid)) throw new Error(`Messpunkt ${nr} liegt schon auf diesem Plan.`);
    const w = messWerte(v, mart), m = P.markerBilden({ plan: planId, anlage: p.anlage, seite: ZUSTAND.seite, x, y, ebene, nr, notiz: v.notiz || '', von: S.benutzer.name }, 'messpunkt');
    m.mart = mart; if (pid) m.pruefung = pid;
    const satz = pid ? liste('messpunkt', q => q.pruefung === pid && !q.weg && q.art === mart && String(q.nr) === nr)[0] : null;
    if (pid && !satz) speichere('messpunkt', null, { ...w, nr, art: mart, pruefung: pid, anlage: p.anlage, von: S.benutzer.name, zeit: jetztIso() });
    else if (satz && v.mitWerten) speichere('messpunkt', satz.id, w);
    if (!pid) Object.assign(m, w);   // ohne Inbetriebnahme bleiben die Werte am Marker
    ZUSTAND.vorNr = ''; ZUSTAND.vorArt = '';
    return speichere('marker', null, m);
  };
  const nrVor = ZUSTAND.vorNr || P.messNr(belegt());
  if (ZUSTAND.vorM.direkt || vorSatz) { try { setzen({ nr: nrVor }); } catch (e) { toast(e.message, 'fehler'); return; } UI.neuZeichnen(); return; }
  const ok = await dialog(`${mart === 'stipa' ? 'STIPA-' : 'Schall-'}Messpunkt setzen`, `<div class="raster">${felder([['nr', 'Messpunkt-Nr.', 'zahl', { pflicht: true, std: nrVor }], ...messFelder(mart)], {}, 'mk-')}</div>
    <p class="mut klein">${pid ? 'Der Messpunkt steht auch in der Messliste der Inbetriebnahme.' : 'Es läuft keine Inbetriebnahme – die Werte bleiben am Marker.'} Messwerte lassen sich später nachtragen (Marker antippen).</p>`, { beiOk: d => { pflicht(d); return setzen({ ...lesen(d), mitWerten: true }); } });
  if (ok) UI.neuZeichnen();
}
let HERVOR = '';
/** Marker auf dem Plan hervorheben (aus der Geräteliste unter dem Plan): Seite wechseln, Marker in die Mitte */
export function markerHervor(id) { const m = hol(id); if (!m) return; HERVOR = id; ZUSTAND.seite = m.seite || 1; UI.neuZeichnen(); }
export const markerOeffnen = id => markerDetails(id);
async function markerDetails(id) {
  const m = hol(id); if (!m) return; const ed = F.darf(1) && !hol(m.plan)?.gesperrt, art = m.art || m.ebene, offenbar = ['aufgabe', 'mangel', 'datei'].includes(art) && m.ref;
  const fehlt = art === 'melder' && m.ref && !KONTEXT.melder(m.anlage || hol(m.plan)?.anlage).some(x => x.key === m.ref), T = P.meldeTeile(m.ref);
  const mp = art === 'messpunkt', satz = mp ? messSatz(m) : null, mw = satz || m, mart = m.mart || satz?.art || 'schall';
  const mb = mp && mart !== 'stipa' && String(mw.alarm ?? '') !== '' ? ME.bewerteSchall(mw) : null;
  const ok = await dialog(`${(FARBEN[m.ebene] || {}).name || P.EBENENARTEN[art] || ''}${MIT_NR.includes(art) && m.ref ? ' ' + m.ref : bezugText(m) ? ': ' + bezugText(m) : ''}`, `<dl class="daten">${mp ? `<dt>Messpunkt</dt><dd>Nr. ${esc(m.nr || '')} · ${esc(P.MESSARTEN[mart] || '')}${satz ? ' · in der Messliste der Inbetriebnahme' : ''}</dd>${mb ? `<dt>Bewertung</dt><dd class="${mb.ok ? '' : 'rot'}">${mb.ok ? 'bestanden' : 'nicht bestanden: ' + esc(mb.gruende.join('; '))}</dd>` : ''}` : ''}${m.zu ? `<dt>Zweiter Kreis</dt><dd>${esc(m.zu)}</dd>` : ''}${m.typ && art !== 'lautsprecher' ? `<dt>Meldertyp</dt><dd>${esc(F.melderTypName(m.typ))} (${esc(m.typ)})</dd>` : ''}${m.zusatz ? `<dt>Zusatz</dt><dd>${esc(P.zusatzName(m.zusatz))}</dd>` : ''}${m.adr && !mp ? `<dt>Adresse/SN</dt><dd>${esc(m.adr)}</dd>` : ''}${m.notiz && !mp ? `<dt>Notiz</dt><dd>${escz(m.notiz)}</dd>` : ''}${fehlt ? '<dt>Melder</dt><dd>noch nicht angelegt – der Marker wird verknüpft, sobald es den Melder gibt</dd>' : ''}<dt>Gesetzt von</dt><dd>${esc(m.von || '')}</dd></dl>
    ${ed ? `<div class="raster">${felder([...(art === 'lautsprecher' ? LS_FELDER(m.ref) : []), ...(art === 'melder' ? [['mg', 'Meldegruppe', 'zahl'], ['nr', 'Meldernummer', 'zahl'], ['typ', 'Meldertyp', 'wahl', { gruppen: TYPGRUPPEN() }], ['darstellung', 'Darstellung', 'wahl', { werte: Object.entries(P.DARSTELLUNG) }]] : []), ...(art === 'melder' ? [['symbol', 'Symbol tauschen', 'wahl', { gruppen: symbolListe(), symbolwahl: true }], ['farbe', 'Farbe (Original)', 'text', { max: 9, platz: '#c62828' }]] : []), ...(mp ? messFelder(mart) : [...(!P.hatAdresse(m) ? [] : [['adr', 'Adresse/SN', 'text', { max: 6, hilfe: 'höchstens 6 Zeichen, muss nicht eindeutig sein' }]]), ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 200 }]])], { ...T, adr: m.adr, typ: m.typ, darstellung: m.darstellung, symbol: m.symbol || m.typ, farbe: m.farbe, notiz: m.notiz, ...(mp ? { ort: mw.ort, schlaf: mw.schlaf, ruhe: mw.ruhe, alarm: mw.alarm, sti: mw.sti } : {}) }, 'md-')}</div>` : ''}`, {
    knoepfe: `${offenbar ? '<button class="b" value="oeffnen">Öffnen</button>' : ''}${art === 'messpunkt' && m.pruefung ? '<button class="b" value="liste">Zur Messliste</button>' : ''}${ed ? '<button class="b gefahr" value="weg">Entfernen</button><button type="button" class="b" data-zu>Schließen</button><button class="b primaer" value="ok">Speichern</button>' : '<button class="b primaer" value="zu">Schließen</button>'}`,
    beiOk: d => {
      const v = lesen(d), ref = art === 'melder' ? P.meldeRef(v.mg, v.nr) : art === 'lautsprecher' ? lsRef(v) : null;
      if (ref && ref !== m.ref && markerVon(m.plan).some(x => x.id !== id && x.ref === ref && (x.art || x.ebene) === art)) throw new Error(`Für ${art === 'melder' ? 'Melder' : 'Lautsprecher'} ${ref} liegt schon ein Marker auf diesem Plan.`);
      if (art === 'melder' && v.farbe && !/^#[0-9a-f]{6}$/i.test(v.farbe)) throw new Error('Farbe als #rrggbb angeben.');
      if (mp) {   // Messwerte: in der Messliste der Inbetriebnahme, sonst am Marker
        const w = messWerte(v, mart);
        if (satz) speichere('messpunkt', satz.id, w);
        speichere('marker', id, { notiz: v.notiz || '', mart, ...(satz ? {} : w) }); return;
      }
      const adr = !P.hatAdresse(m) ? m.adr || '' : P.adrPruefen(v.adr);
      speichere('marker', id, { adr, darstellung: v.darstellung || m.darstellung || 'symbol', ...(art === 'melder' ? { ref, typ: v.typ || m.typ, symbol: v.symbol && v.symbol !== v.typ ? v.symbol : '', farbe: v.farbe || '' } : art === 'lautsprecher' ? { ref, ...(ref !== m.ref ? { zu: '' } : {}) } : {}), notiz: v.notiz || '' });
      if (art === 'lautsprecher' && ref !== m.ref) { const [kreis, nr] = ref.split('/'), S = LP.saaVon(m.plan); LP.insVerzeichnis(m.plan, [{ kreis, nr: +nr }], (S.find(a => a.id === m.anlage) || S[0])?.id); }
      if (adr && adr !== m.adr) adrMelden(id);
    }
  });
  if (ok === 'oeffnen') return bezugOeffnen(m);
  if (ok === 'liste') { (await import('./messungui.js')).zurZeile(m.pruefung, m.nr); return; }
  if (ok === 'weg' && await frage('Marker entfernen', 'Diesen Marker entfernen?', 'Entfernen')) loesche(id);
  if (ok) UI.neuZeichnen();
}
A.plSeite = el => { ZUSTAND.seite += +el.dataset.d; UI.neuZeichnen(); };
A.plDunkel = el => { ZUSTAND.dunkel = +el.value; const i = $('#pl-bild'); if (i) i.style.opacity = (100 - ZUSTAND.dunkel) / 100; };
A.plSetzen = el => { ZUSTAND.setzen = schalten(el, !ZUSTAND.setzen); };
A.plEbene = el => { ZUSTAND.ebene = el.value; const p = hol($('#pl-flaeche')?.dataset.plan), art = P.artVon(p, el.value) || el.value, v = $('#pl-vmelder'), w = $('#pl-vmess'); if (v) v.hidden = art !== 'melder'; if (w) w.hidden = art !== 'messpunkt'; };
A.plVorM = el => { ZUSTAND.vorM[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; const t = $('#pl-vmsum'); if (t) t.textContent = vorMText(); };
A.plVorMSchalter = el => { ZUSTAND.vorM[el.dataset.k] = schalten(el, !ZUSTAND.vorM[el.dataset.k]); const t = $('#pl-vmsum'); if (t) t.textContent = vorMText(); };
A.plVorSchalter = el => { ZUSTAND.vor[el.dataset.k] = schalten(el, !ZUSTAND.vor[el.dataset.k]); const t = $('#pl-vsum'); if (t) t.textContent = vorText(); };
A.plZeigen = el => { const k = el.dataset.k; ZUSTAND.zeigen[k] = schalten(el, !ZUSTAND.zeigen[k]); UI.neuZeichnen(); };
A.plEbeneAn = el => { const an = schalten(el, ZUSTAND.aus.has(el.dataset.id)); if (an) ZUSTAND.aus.delete(el.dataset.id); else ZUSTAND.aus.add(el.dataset.id); UI.neuZeichnen(); };
/** 1.9.0: Ebene frei anlegen (Name, Farbe, Art, optional Phase) */
A.plEbeneNeu = async el => {
  const p = hol(el.dataset.plan); if (!p) return;
  const au = liste('auftrag', x => F.auftragAnlagen(x).includes(p.anlage) || (p.objekt && F.auftragAnlagen(x).some(a => hol(a)?.objekt === p.objekt)));
  const V = [...liste('einsatz', e => au.some(x => x.id === e.auftrag)), ...liste('pruefung', q => au.some(x => x.id === q.auftrag))];
  const ok = await dialog('Ebene anlegen', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 60 }], ['art', 'Art', 'wahl', { werte: Object.entries(P.EBENENARTEN), pflicht: true }],
    ['farbe', 'Farbe', 'text', { max: 7, platz: '#2e7d32' }], ['vorgang', 'Schritt', 'wahl', { werte: V.map(v => [v.id, `${v.artName || v.art || ''} ${v.titel || ''} ${de(v.datum || '')}`.trim()]) }]], { vorgang: ZUSTAND.vorgang }, 'eb-')}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d), id = 'e' + uid().slice(0, 12); speichere('plan', p.id, P.ebeneBilden(x, id)); ZUSTAND.ebene = Object.keys(P.ebeneBilden(x, id))[0].slice(3); } });
  if (ok) UI.neuZeichnen();
};
async function bezugOeffnen(m) {
  const art = m.art || m.ebene, r = hol(m.ref);
  if (art === 'aufgabe' && r) location.hash = `#/auftrag/${r.auftrag}/${r.vorgang ? 'phase-' + r.vorgang + '/aufgaben' : 'gesamt'}`;
  else if (art === 'mangel' && r) location.hash = `#/anlage/${r.anlage}/maengel`;
  else if (art === 'datei') await (await import('./dateifenster.js')).dateiZeigen({ id: m.ref, name: m.notiz || undefined });
  else toast('Der verknüpfte Eintrag ist nicht verfügbar.', 'fehler');
}
A.plDarstellung = el => { ZUSTAND.darstellung = el.value; };
A.plVor = el => { const k = el.dataset.k; ZUSTAND.vor[k] = el.type === 'checkbox' ? el.checked : el.value.trim(); const t = $('#pl-vsum'); if (t) t.textContent = vorText(); };
A.plAdrHinweis = el => { ZUSTAND.adrHinweis = schalten(el, !ZUSTAND.adrHinweis); try { localStorage.setItem('sb_adrHinweis', ZUSTAND.adrHinweis ? '1' : '0'); } catch (e) { /* nur Komfort */ } UI.neuZeichnen(); };
A.plZoom = el => {
  const d = +el.dataset.d, z = ZUSTAND.zoom, fl = $('#pl-flaeche');
  ZUSTAND.zoom = d === 0 ? 1 : d > 0 ? (ZOOM.find(x => x > z + 0.01) || 8) : ([...ZOOM].reverse().find(x => x < z - 0.01) || 1);
  if (fl) ZUSTAND.mitte = { cx: (fl.scrollLeft + fl.clientWidth / 2) / fl.scrollWidth, cy: (fl.scrollTop + fl.clientHeight / 2) / fl.scrollHeight };
  UI.neuZeichnen();
};
A.plMarkerZeigen = el => markerDetails(el.dataset.id);
/** Ebene löschen (eigene und feste), mit ihren Markern nach Rückfrage */
A.plEbeneWeg = async el => {
  const p = hol(el.dataset.plan), id = el.dataset.id; if (!p) return;
  const e = P.ebenenVon(p).find(x => x.id === id); if (!e) return;
  const M = markerVon(p.id).filter(m => m.ebene === id);
  if (!await frage(`Ebene „${e.name}“ löschen`, M.length ? `Die Ebene und ihre ${M.length} Marker werden gelöscht.` : 'Die Ebene wird gelöscht.', 'Löschen')) return;
  speichere('plan', p.id, P.ebeneLoeschen(p, id)); for (const m of M) loesche(m.id);
  ZUSTAND.aus.delete(id); if (ZUSTAND.ebene === id) ZUSTAND.ebene = P.ebenenVon(hol(p.id))[0]?.id || '';
  toast(`Ebene „${e.name}“ gelöscht.`); UI.neuZeichnen();
};
A.plMg = el => { ZUSTAND.mg = el.value.trim(); UI.neuZeichnen(); };
A.plUngeprueft = el => { ZUSTAND.nurUngeprueft = schalten(el, !ZUSTAND.nurUngeprueft); UI.neuZeichnen(); };
A.plEigene = el => { ZUSTAND.eigeneAus = schalten(el, !ZUSTAND.eigeneAus); UI.neuZeichnen(); };
/** Messpunkt aus der Messliste auf dem Plan setzen: Setzen-Modus mit Ebene „Messpunkte“ und vorgegebener Nummer */
export const messpunktSetzen = ({ nr, pruefung, art = '' }) => { Object.assign(ZUSTAND, { setzen: true, ebene: 'messpunkt', vorNr: String(nr), vorArt: art, vorPruefung: pruefung, seite: 1 }); ZUSTAND.aus.delete('messpunkt'); };
/** Planstand als nicht bearbeitbare Kopie (beim Abschluss der IBN für die Dokumentation) */
export function planstandKopieren(aid, grund, o = {}) {   // o: { plaene?: Pläne statt aller der Anlage, ohneNotizen?: Ebenen der Art „Notizen“ weglassen, extra?: weitere Felder der Kopie, nurMarker?: Set der Marker, die mitgehen, ebenen?: Kennungen der Ebenen, die mitgehen }
  const ids = [];
  for (const p of o.plaene || planeVon(aid)) {
    const eb = Object.fromEntries(Object.entries(p).filter(([k]) => /^eb_/.test(k) && (!o.ebenen || o.ebenen.includes(k.slice(3)))));   // 1.9.0: alle Ebenen übernehmen
    const rev = P.planstandRev(liste('plan', x => x.kopieVon === p.id), p.id);   // Rückmeldung 13.12.2026: fortlaufende Revisionsnummer je Plan
    const id = speichere('plan', null, { anlage: p.anlage || aid, ...(p.objekt ? { objekt: p.objekt } : {}), name: `${p.name} – Planstand ${P.planstandRevText(rev)} · ${de(jetztIso().slice(0, 10))}`, seiten: p.seiten, ebenen: p.ebenen, ...eb, kopieVon: p.id, gesperrt: true, rev, grund, zeit: jetztIso(), ...(o.extra || {}) });
    for (const m of markerVon(p.id)) {
      const art = P.artVon(p, m.ebene) || m.art || m.ebene; if (o.ohneNotizen && art === 'notiz') continue;
      if (o.nurMarker && !o.nurMarker.has(m.id)) continue;
      const { id: _, ...rest } = m, satz = art === 'messpunkt' ? messSatz(m) : null;   // Messwerte der Messliste am Planstand festhalten
      speichere('marker', null, { ...rest, ...(satz ? { mart: m.mart || satz.art, ort: satz.ort || '', ruhe: satz.ruhe ?? '', alarm: satz.alarm ?? '', sti: satz.sti ?? '', schlaf: !!satz.schlaf, pruefung: '' } : {}), plan: id });
    }
    ids.push(id);
  }
  return ids;
}
// ---------- Liste 13.12.2026 (D7): Plan unter Dokumente ablegen – was gerade zu sehen ist, als PDF (Kategorie „Plan“) und als Planstand
let SICHT = { plan: '', ids: [], ebenen: [] };
const markerStil = () => { const R = []; for (const s of document.styleSheets) { let L = []; try { L = [...s.cssRules]; } catch (e) { continue; } for (const r of L) if (r.selectorText && r.selectorText.includes('.planflaeche .marker')) R.push(r.cssText); } return R.join('\n'); };
/** → { stand, pdf? , bild?, meldung } */
export async function planAblegen(planId) {
  const p = hol(planId), aid = p.anlage || '', img = $('#pl-bild'), svg = $('#pl-svg'); if (!p || !img || !svg || SICHT.plan !== planId) throw new Error('Der Plan ist nicht geöffnet.');
  if (img.closest('.ohnebild')) throw new Error('Der Plan ist noch nicht geladen.');
  const name = `${p.name} - ${de(jetztIso().slice(0, 10))}`, bezug = 'plan:' + planId;   // Bindestrich: der Server lässt in Dateinamen nur Buchstaben, Ziffern, Leerzeichen, Punkt und Bindestrich zu
  const [stand] = planstandKopieren(aid, 'Unter Dokumente abgelegt', { plaene: [p], nurMarker: new Set(SICHT.ids), ebenen: SICHT.ebenen });
  const k = svg.cloneNode(true); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); k.removeAttribute('id'); for (const e of k.querySelectorAll('.hervor')) e.classList.remove('hervor');
  const stil = markerStil(), svgText = new XMLSerializer().serializeToString(k), deck = (100 - ZUSTAND.dunkel) / 100;
  let bild = ''; try { const c = document.createElement('canvas'), f = Math.min(1, 3000 / (img.naturalWidth || 1)); c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); bild = c.toDataURL('image/jpeg', 0.9); } catch (e) { /* ohne Bild bleibt die Zeichnung der Marker */ }
  if (!/^data:image\/jpeg/.test(bild) || bild.length < 200) bild = '';
  const filter = [ZUSTAND.mg ? `nur MG ${ZUSTAND.mg}` : '', ZUSTAND.nurUngeprueft ? 'nur ungeprüfte' : '', (p.seiten || []).length > 1 ? `Seite ${ZUSTAND.seite}` : ''].filter(Boolean).join(' · ');
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(name)}</title><style>@page{size:A4 landscape;margin:10mm}body{margin:0;font:10pt system-ui,sans-serif}h1{font-size:12pt;margin:0 0 3mm}h1 small{font-weight:400;color:#555}.planflaeche{position:relative;width:${Math.min(277, Math.floor(172 / (ZUSTAND.r || 0.75)))}mm;margin:0 auto;break-inside:avoid;page-break-inside:avoid}.planflaeche img{display:block;width:100%;opacity:${deck}}.planflaeche svg{position:absolute;left:0;top:0;width:100%;height:100%}.planflaeche.ohnebild svg{position:static;height:auto}${stil}</style></head><body><h1>${esc(name)}${filter ? ` <small>${esc(filter)}</small>` : ''}</h1><div class="planflaeche${bild ? '' : ' ohnebild'}">${bild ? `<img src="${bild}" alt="">` : ''}${svgText}</div></body></html>`;
  try { const r = await api(`dokument/pdf?${new URLSearchParams({ anlage: aid, name, bezug, kat: 'Plan' })}`, { methode: 'POST', roh: html, kopf: { 'Content-Type': 'text/html; charset=utf-8' } }); return { stand, pdf: r.id, meldung: 'Plan als PDF unter „Anhänge“ und als Planstand abgelegt.' }; }
  catch (e) {   // ohne Verbindung oder ohne PDF-Wandler: ein Bild (PNG) – es wird hochgeladen, sobald der Server erreichbar ist
    const B = img.naturalWidth || 1600, H = Math.round(B * ZUSTAND.r) || img.naturalHeight || 1200, c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, B, H); if (img.naturalWidth) { x.globalAlpha = deck; x.drawImage(img, 0, 0, B, H); x.globalAlpha = 1; }
    k.setAttribute('width', B); k.setAttribute('height', H); k.insertAdjacentHTML('afterbegin', `<style>${esc(stil.replaceAll('.planflaeche ', ''))}</style>`);
    await new Promise(ok => { const i = new Image(); i.onload = () => { x.drawImage(i, 0, 0, B, H); ok(); }; i.onerror = () => ok(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); });
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); const id = await dateiAblegen({ anlage: aid, name: name + '.png', kat: 'Plan', bezug, blob });
    return { stand, bild: id, meldung: `Planstand abgelegt. Statt der PDF liegt ein Bild (PNG) unter „Anhänge“ – ${e.message || 'der Server war nicht erreichbar'}` };
  }
}
A.plAblegen = async el => { const id = el.dataset.plan;
  if (!await frage('Unter Anhänge ablegen', ['Abgelegt wird der Plan genau so, wie du ihn gerade siehst.', ['plus', 'PDF', 'Anhänge', 'Gruppe „Pläne“'], ['plus', 'Planstand', 'Pläne › Planstände', 'mit Revisionsnummer']], 'Ablegen')) return;
  try { const r = await planAblegen(id); toast(r.meldung, r.pdf ? 'ok' : 'warn'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
/** Abgelegte Planstände einer Anlage (gesperrte Kopien), neueste zuerst */
export const planstaendeVon = aid => { const ob = hol(aid)?.objekt; return liste('plan', p => (p.anlage === aid || (ob && p.objekt === ob)) && p.kopieVon).sort(P.planstandFolge); };
