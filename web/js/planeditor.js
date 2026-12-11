// BMA Servicebuch – Planbibliothek und Plan-Editor (seit 1.7.0, Spec 3). Pläne liegen an der Anlage (Datensatz „plan“ mit Seitenbildern),
// Marker sind eigene Datensätze „marker“ (Ebenen Melder, Messpunkte, Notizen). Gegen Unübersichtlichkeit: Plan abdunkeln, kleine Marker
// (Details beim Antippen), Filter (Meldegruppe, nur ungeprüfte, „Meine Marker aus“). Pläne bleiben in der Wartung nutzbar.
import { A, UI, $, $$, esc, de, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast } from './kern.js';
import { S, hol, liste, speichere, loesche, api, dateiUrl, dateiAblegen, dateienListe } from './speicher.js';
import * as F from './fach.js';
import * as P from './plaene.js';

/** Pläne einer Anlage: an der Anlage und am Objekt der Anlage (1.9.0, Spec B8: ein Gebäudeplan gilt für alle Anlagen des Objekts) */
export const planeVon = aid => { const ob = hol(aid)?.objekt; return liste('plan', p => (p.anlage === aid || (ob && p.objekt === ob)) && !p.kopieVon).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de')); };
/** Pläne eines Auftrags: der Objekte und Anlagen des Auftrags */
export const planeDesAuftrags = au => { const AN = F.auftragAnlagen(au), OB = new Set(AN.map(a => hol(a)?.objekt).filter(Boolean)); return liste('plan', p => !p.kopieVon && (AN.includes(p.anlage) || OB.has(p.objekt))).sort((a, b) => String(a.name).localeCompare(String(b.name), 'de')); };
export const markerVon = planId => liste('marker', m => m.plan === planId);
/** Melder für die Auswahl am Marker: Anlage plus Entwurf einer IBN (geprueft: Set geprüfter Schlüssel) – setzt ibn.js */
let KONTEXT = { melder: aid => F.melderVon(hol(aid)).map(m => ({ key: m.key, art: m.art, ort: m.ort })), geprueft: () => new Set(), pid: '' };
export const kontextSetzen = k => { KONTEXT = { ...KONTEXT, ...k }; };
const ZUSTAND = { r: 0.7, dunkel: 0, ebene: 'melder', setzen: false, mg: '', nurUngeprueft: false, eigeneAus: false, seite: 1, darstellung: 'symbol', aus: new Set(), vorgang: '' };

/** Bibliothek: Liste der Pläne einer Anlage, Hochladen (PDF wird am Server in Seitenbilder gewandelt) */
export function planBibliothek(el, aid, { rueck = '' } = {}) {
  const L = planeVon(aid), ed = F.darf(1);
  el.innerHTML = `<div class="titelzeile"><h2>Pläne <small class="mut">${L.length}</small></h2>${ed ? `<button class="b primaer" data-a="plNeu" data-aid="${esc(aid)}">＋ Plan hochladen</button>` : ''}</div>
    <p class="mut">Pläne als PDF oder Bild. Auf einem Plan liegen Ebenen: Melder, Messpunkte, Notizen. Ein Gebäudeplan kann von mehreren Ebenen und Stellen genutzt werden.</p>
    ${L.length ? `<ul class="planliste">${L.map(p => `<li><a href="#/plan/${p.id}${rueck ? '?zurueck=' + encodeURIComponent(rueck) : ''}" data-plan="${p.id}">${esc(p.name)}</a> <small class="mut">${(p.seiten || []).length} ${(p.seiten || []).length === 1 ? 'Seite' : 'Seiten'} · ${markerVon(p.id).length} Marker</small></li>`).join('')}</ul>` : '<p class="leer">Noch keine Pläne.</p>'}`;
}
A.plNeu = async el => {
  const au = el.dataset.auftrag && hol(el.dataset.auftrag), AN = au ? F.auftragAnlagen(au) : [el.dataset.aid];
  const SW = await import('./suchwahl.js'), ob0 = hol(AN[0])?.objekt || '';
  const ok = await dialog('Plan hochladen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 120, platz: 'z. B. Grundriss EG' }]], {}, 'pl-')}
    <div class="feld breit"><span>Objekt (der Plan gilt für alle Anlagen des Objekts)</span>${SW.wahlFeld('pl-objekt', 'objekt', ob0, { leer: '– nur diese Anlage –' })}</div>
    <label class="feld breit"><span>Datei (PDF oder Bild)</span><input type="file" id="pl-datei" accept=".pdf,image/png,image/jpeg" required></label></div>`, {
    okText: 'Hochladen', beiOk: async d => {
      pflicht(d); const f = $('#pl-datei', d).files[0]; if (!f) throw new Error('Bitte eine Datei wählen.');
      const objekt = $('#pl-objekt', d)?.value || '', aid = AN.find(a => objekt && hol(a)?.objekt === objekt) || AN[0] || el.dataset.aid;   // Ablage und Sichtbarkeit über eine Anlage des Objekts
      const name = lesen(d).name, id = 'pl' + uid(), buf = await f.arrayBuffer();
      let seiten;
      try { seiten = (await api(`plan/seiten?${new URLSearchParams({ anlage: aid, name: f.name, plan: id })}`, { methode: 'POST', roh: buf })).seiten; }
      catch (e) {
        if (/pdf/i.test(f.type || f.name)) throw new Error(e.code ? e.message : 'PDF-Pläne brauchen die Verbindung zum Server (Seiten werden dort in Bilder gewandelt). Ohne Verbindung: Plan als Bild hochladen.');
        seiten = [await dateiAblegen({ anlage: aid, name: f.name, kat: 'Plan', bezug: 'plan:' + id, blob: f })];
      }
      speichere('plan', id, { anlage: aid, ...(objekt ? { objekt } : {}), name, seiten, ebenen: Object.keys(P.EBENEN), von: S.benutzer.name, zeit: jetztIso() });
      return id;
    }
  });
  if (ok) { toast('Plan hochgeladen.'); UI.neuZeichnen(); }
};

/** Plan-Editor: Seite mit SVG-Ebene; o.springeZu = Melderschlüssel (Marker hervorheben) */
export async function planAnsicht(el, planId, o = {}) {
  const p = hol(planId);
  if (!p) { el.innerHTML = '<h1>Plan nicht gefunden</h1>'; return; }
  const a = hol(p.anlage), geprueft = KONTEXT.geprueft(p.anlage), ed = F.darf(1) && !p.gesperrt;
  if (o.vorgang !== undefined) ZUSTAND.vorgang = o.vorgang || '';
  const EB = P.ebenenVon(p, ZUSTAND.vorgang), ebIds = new Set(EB.map(e => e.id)), M = markerVon(planId).filter(m => ebIds.has(m.ebene) || !P.ebenenVon(p).some(e => e.id === m.ebene));
  if (!EB.some(e => e.id === ZUSTAND.ebene)) ZUSTAND.ebene = EB[0]?.id || 'melder';
  const ziel = o.marker ? M.find(m => m.id === o.marker) : o.springeZu ? P.markerFuerMelder(M, o.springeZu) : null;
  if (ziel) ZUSTAND.seite = ziel.seite || 1;
  const n = (p.seiten || []).length; ZUSTAND.seite = Math.min(Math.max(1, ZUSTAND.seite), Math.max(1, n));
  const sicht = P.markerFilter(M.filter(m => (m.seite || 1) === ZUSTAND.seite && P.gezeichnet(m)), { mg: ZUSTAND.mg, nurUngeprueft: ZUSTAND.nurUngeprueft, eigeneAus: ZUSTAND.eigeneAus, aus: ZUSTAND.aus }, geprueft);
  FARBEN = Object.fromEntries(P.ebenenVon(p).map(e => [e.id, e]));
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="${esc(o.zurueck || `#/anlage/${p.anlage}/plaene`)}">${a ? esc(F.anlageTitel(a)) : 'Anlage'}</a> › Plan</p>
    <div class="titelzeile"><h1>${esc(p.name)} ${p.gesperrt ? '<span class="marke grau">Planstand (nicht bearbeitbar)</span>' : ''}</h1><div class="knopfreihe">${n > 1 ? `<button class="b" data-a="plSeite" data-d="-1" ${ZUSTAND.seite <= 1 ? 'disabled' : ''}>‹</button><span>Seite ${ZUSTAND.seite} / ${n}</span><button class="b" data-a="plSeite" data-d="1" ${ZUSTAND.seite >= n ? 'disabled' : ''}>›</button>` : ''}</div></div>
    <div class="werkzeug planwerkzeug">
      <label>Plan abdunkeln <input type="range" id="pl-dunkel" min="0" max="80" value="${ZUSTAND.dunkel}" data-i="plDunkel"></label>
      ${ed ? `<label class="check"><input type="checkbox" id="pl-setzen" data-c="plSetzen" ${ZUSTAND.setzen ? 'checked' : ''}> Marker setzen</label><select id="pl-ebene" data-c="plEbene" title="Ebene neuer Marker">${EB.map(e => `<option value="${esc(e.id)}" ${ZUSTAND.ebene === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>
      <select id="pl-darstellung" data-c="plDarstellung" title="Darstellung neuer Marker">${Object.entries(P.DARSTELLUNG).map(([k, t]) => `<option value="${k}" ${ZUSTAND.darstellung === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
      <label>MG <input id="pl-mg" size="4" inputmode="numeric" value="${esc(ZUSTAND.mg)}" data-c="plMg"></label>
      <label class="check"><input type="checkbox" id="pl-ungeprueft" data-c="plUngeprueft" ${ZUSTAND.nurUngeprueft ? 'checked' : ''}> nur ungeprüfte</label>
      <label class="check"><input type="checkbox" id="pl-eigene" data-c="plEigene" ${ZUSTAND.eigeneAus ? 'checked' : ''}> Meine Marker aus</label></div>
    <div class="werkzeug" id="pl-ebenen"><b>Ebenen${ZUSTAND.vorgang ? ' dieser Phase' : ''}:</b> ${EB.map(e => `<label class="check" title="${esc(P.EBENENARTEN[e.art])}"><input type="checkbox" data-c="plEbeneAn" data-id="${esc(e.id)}" ${ZUSTAND.aus.has(e.id) ? '' : 'checked'}> <span class="farbpunkt" style="background:${esc(e.farbe || '#888')}"></span> ${esc(e.name)}</label>`).join(' ')}
      ${ed ? `<button class="b klein" data-a="plEbeneNeu" data-plan="${esc(planId)}">＋ Ebene</button>` : ''}</div>
    <div class="planflaeche" id="pl-flaeche" data-plan="${esc(planId)}"><img id="pl-bild" alt="Plan" draggable="false" style="opacity:${(100 - ZUSTAND.dunkel) / 100}"><svg id="pl-svg" viewBox="0 0 1000 ${Math.round(1000 * ZUSTAND.r)}">${sicht.map(m => markerSvg(m, m === ziel, geprueft)).join('')}</svg></div>
    <p class="mut klein">${sicht.length} von ${M.length} Markern sichtbar. ${ed ? 'Marker antippen für Details, ziehen zum Verschieben.' : ''}</p>`;
  const sid = (p.seiten || [])[ZUSTAND.seite - 1];
  if (sid) dateiUrl(sid).then(u => { const i = $('#pl-bild'); if (!i) return; i.onload = () => { const r = i.naturalHeight / i.naturalWidth; if (r > 0 && Math.abs(r - ZUSTAND.r) > 0.001) { ZUSTAND.r = r; UI.neuZeichnen(); } }; i.src = u; }).catch(() => { const i = $('#pl-bild'); if (i) i.alt = 'Seite nicht verfügbar (offline)'; });
  if (ziel) setTimeout(() => $(`[data-marker="${ziel.id}"]`)?.scrollIntoView?.({ block: 'center', inline: 'center' }), 50);
  binden(planId, ed);
}
let FARBEN = {};
const bezugText = m => { const r = m.ref && hol(m.ref); return m.art === 'aufgabe' ? r?.titel || 'Aufgabe' : m.art === 'mangel' ? r?.text || 'Mangel' : m.art === 'datei' ? m.notiz || 'Datei' : ''; };
function markerSvg(m, hervor, geprueft) {
  const art = m.art || m.ebene, eb = FARBEN[m.ebene] || {}, fb = esc(eb.farbe || P.FARBE[art] || '#888');
  const x = m.x * 1000, y = m.y * 1000 * ZUSTAND.r, nr = String(m.ref || m.nr || '').split('/').pop(), cls = `marker ebene-${art}${hervor ? ' hervor' : ''}${m.ref && geprueft.has(m.ref) ? ' geprueft' : ''}`;
  const t = `${eb.name || P.EBENENARTEN[art] || ''}${art === 'melder' && m.ref ? ' ' + m.ref : ''}${m.typ ? ' · ' + m.typ : ''}${m.zusatz ? ' · ' + m.zusatz.toUpperCase() : ''}${bezugText(m) ? ' · ' + bezugText(m) : ''}${m.notiz && art !== 'datei' ? ' · ' + m.notiz : ''}`;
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
  return `<g class="${cls}" data-marker="${esc(m.id)}" transform="translate(${x},${y})"><title>${esc(t)}</title>${hervor ? '<circle r="22" class="hervorring"/>' : ''}${g}</g>`;
}
function binden(planId, ed) {
  const svg = $('#pl-svg'); if (!svg) return;
  const pos = e => { const r = svg.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  let zieh = null, bewegt = false;
  svg.addEventListener('pointerdown', e => { const g = e.target.closest('[data-marker]'); if (!g || !ed) return; zieh = g; bewegt = false; svg.setPointerCapture?.(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (!zieh) return; const p = pos(e); bewegt = true; zieh.setAttribute('transform', `translate(${p.x * 1000},${p.y * 1000 * ZUSTAND.r})`); });
  svg.addEventListener('pointerup', e => {
    if (zieh) { const id = zieh.dataset.marker, p = pos(e); const g = zieh; zieh = null; if (bewegt) { const m = hol(id); speichere('marker', id, P.verschieben(m, p.x, p.y)); return; } markerDetails(g.dataset.marker); return; }
    if (e.target.closest('[data-marker]')) { markerDetails(e.target.closest('[data-marker]').dataset.marker); return; }
    if (ed && ZUSTAND.setzen) { const p = pos(e); markerNeu(planId, p.x, p.y); }
  });
}
async function markerNeu(planId, x, y) {
  const p = hol(planId), ML = KONTEXT.melder(p.anlage), ebene = ZUSTAND.ebene, art = P.artVon(p, ebene) || ebene, eb = P.ebenenVon(p).find(e => e.id === ebene) || {};
  const AU = art === 'aufgabe' ? liste('aufgabe', x => !x.weg && !x.erledigt && (x.anlage === p.anlage || (p.objekt && hol(x.anlage)?.objekt === p.objekt)) && (!eb.vorgang || x.vorgang === eb.vorgang)) : [];
  const MA = art === 'mangel' ? liste('mangel', m => (m.anlage === p.anlage || (p.objekt && hol(m.anlage)?.objekt === p.objekt)) && F.istOffen(m)) : [];
  let DT = [];
  if (art === 'datei') { try { DT = ((await dateienListe(p.anlage)).liste || []).filter(f => f.kat !== 'Plan'); } catch (e) { toast('Dateien lassen sich nur mit Verbindung zum Server wählen.', 'fehler'); return; } }
  const F_ = art === 'aufgabe' ? [['ref', 'Aufgabe', 'wahl', { werte: AU.map(x => [x.id, x.titel]), pflicht: true }], ['notiz', 'Notiz', 'text', { max: 200 }]]
    : art === 'mangel' ? [['ref', 'Mangel', 'wahl', { werte: MA.map(m => [m.id, `${F.mangelOrt(m)}: ${m.text}`]), pflicht: true }], ['notiz', 'Notiz', 'text', { max: 200 }]]
    : art === 'datei' ? [['ref', 'Foto / Dokument', 'wahl', { werte: DT.map(f => [f.id, `${f.name} (${f.kat || ''})`]), pflicht: true }]]
    : art === 'frei' ? [['notiz', 'Text', 'text', { pflicht: true, max: 80 }]]
    : art === 'melder' ? [['ref', 'Melder (MG/Nr., leer = frei ohne Melder)', 'liste', { werte: ML.map(m => m.key) }], ['typ', 'Vorgesehener Meldertyp', 'wahl', { werte: F.MELDERTYPEN.map(([k, t]) => [k, `${k} – ${t}`]), pflicht: true }], ['zusatz', 'Zusatz', 'wahl', { werte: P.ZUSATZ.slice(1) }], ['notiz', 'Notiz', 'text', { max: 200 }]]
    : art === 'messpunkt' ? [['nr', 'Messpunkt-Nr.', 'zahl', { pflicht: true, std: ZUSTAND.vorNr || String(Math.max(0, ...markerVon(planId).filter(m => m.ebene === 'messpunkt').map(m => +m.nr || 0)) + 1) }], ['notiz', 'Ort / Notiz', 'text', { max: 200 }]]
    : [['notiz', 'Notiz', 'textlang', { pflicht: true }]];
  const ok = await dialog(`${eb.name || P.EBENENARTEN[art]}: Marker setzen`, `<div class="raster">${felder(F_, {}, 'mk-')}</div>`, {
    beiOk: d => {
      pflicht(d); const v = lesen(d), mel = art === 'melder' && v.ref && ML.find(m => m.key === v.ref.replace(/\s+/g, ''));
      if (art === 'melder' && v.ref && !mel) throw new Error(`Melder ${v.ref} gibt es nicht (Schreibweise MG/Nr., z. B. 3/12).`);
      if (art === 'datei') v.notiz = (DT.find(f => f.id === v.ref) || {}).name || '';
      if (mel && markerVon(planId).some(m => m.ref === mel.key)) throw new Error(`Für Melder ${mel.key} liegt schon ein Marker auf diesem Plan – verschiebe ihn statt einen zweiten zu setzen.`);
      if (art === 'messpunkt' && markerVon(planId).some(m => (m.art || m.ebene) === 'messpunkt' && String(m.nr) === String(v.nr) && (m.pruefung || '') === (ZUSTAND.vorPruefung || ''))) throw new Error(`Messpunkt ${v.nr} liegt schon auf diesem Plan.`);
      const m = P.markerBilden({ plan: planId, anlage: p.anlage, seite: ZUSTAND.seite, x, y, ebene, darstellung: ZUSTAND.darstellung, ...v, ref: art === 'melder' ? mel?.key || '' : v.ref || '', von: S.benutzer.name }, art);
      if (art === 'messpunkt' && ZUSTAND.vorPruefung) m.pruefung = ZUSTAND.vorPruefung;
      const id = speichere('marker', null, m); ZUSTAND.vorNr = ''; return id;
    }
  });
  if (ok) UI.neuZeichnen();
}
async function markerDetails(id) {
  const m = hol(id); if (!m) return; const ed = F.darf(1) && !hol(m.plan)?.gesperrt, art = m.art || m.ebene, offenbar = ['aufgabe', 'mangel', 'datei'].includes(art) && m.ref;
  const ok = await dialog(`${(FARBEN[m.ebene] || {}).name || P.EBENENARTEN[art] || ''}${art === 'melder' && m.ref ? ' ' + m.ref : bezugText(m) ? ': ' + bezugText(m) : ''}`, `<dl class="daten">${m.typ ? `<dt>Meldertyp</dt><dd>${esc(F.melderTypName(m.typ))} (${esc(m.typ)})</dd>` : ''}${m.zusatz ? `<dt>Zusatz</dt><dd>${esc((P.ZUSATZ.find(z => z[0] === m.zusatz) || [0, m.zusatz])[1])}</dd>` : ''}${m.notiz ? `<dt>Notiz</dt><dd>${esc(m.notiz)}</dd>` : ''}<dt>Gesetzt von</dt><dd>${esc(m.von || '')}</dd></dl>
    ${ed ? `<div class="raster">${felder([...(art === 'melder' ? [['darstellung', 'Darstellung', 'wahl', { werte: Object.entries(P.DARSTELLUNG) }]] : []), ...(art === 'melder' ? [['symbol', 'Symbol tauschen', 'wahl', { werte: [...F.MELDERTYPEN.map(([k, t]) => [k, `${k} – ${t}${P.bheKuerzel(k) && P.bheKuerzel(k) !== k ? ` (BHE ${P.bheKuerzel(k)})` : ''}`]), ...P.BHE.filter(([k]) => !F.MELDERTYPEN.some(m => m[0] === k)).map(([k, t, g]) => [k, `${k} – ${t} · ${P.BHE_GRUPPEN[g]}`])] }], ['farbe', 'Farbe (Original)', 'text', { max: 9, platz: '#c62828' }]] : []), ['notiz', 'Notiz', 'text', { max: 200 }]], { darstellung: m.darstellung, symbol: m.symbol || m.typ, farbe: m.farbe, notiz: m.notiz }, 'md-')}</div>` : ''}`, {
    knoepfe: `${offenbar ? '<button class="b" value="oeffnen">Öffnen</button>' : ''}${art === 'messpunkt' && m.pruefung ? '<button class="b" value="liste">Zur Messliste</button>' : ''}${ed ? '<button class="b gefahr" value="weg">Entfernen</button><button type="button" class="b" data-zu>Schließen</button><button class="b primaer" value="ok">Speichern</button>' : '<button class="b primaer" value="zu">Schließen</button>'}`,
    beiOk: d => { const v = lesen(d); speichere('marker', id, { darstellung: v.darstellung || m.darstellung || 'symbol', ...(art === 'melder' ? { symbol: v.symbol || '', farbe: v.farbe || '' } : {}), notiz: v.notiz || '' }); }
  });
  if (ok === 'oeffnen') return bezugOeffnen(m);
  if (ok === 'liste') { (await import('./messungui.js')).zurZeile(m.pruefung, m.nr); return; }
  if (ok === 'weg' && await frage('Marker entfernen', 'Diesen Marker entfernen?', 'Entfernen')) loesche(id);
  if (ok) UI.neuZeichnen();
}
A.plSeite = el => { ZUSTAND.seite += +el.dataset.d; UI.neuZeichnen(); };
A.plDunkel = el => { ZUSTAND.dunkel = +el.value; const i = $('#pl-bild'); if (i) i.style.opacity = (100 - ZUSTAND.dunkel) / 100; };
A.plSetzen = el => { ZUSTAND.setzen = el.checked; };
A.plEbene = el => { ZUSTAND.ebene = el.value; };
A.plEbeneAn = el => { if (el.checked) ZUSTAND.aus.delete(el.dataset.id); else ZUSTAND.aus.add(el.dataset.id); UI.neuZeichnen(); };
/** 1.9.0: Ebene frei anlegen (Name, Farbe, Art, optional Phase) */
A.plEbeneNeu = async el => {
  const p = hol(el.dataset.plan); if (!p) return;
  const au = liste('auftrag', x => F.auftragAnlagen(x).includes(p.anlage) || (p.objekt && F.auftragAnlagen(x).some(a => hol(a)?.objekt === p.objekt)));
  const V = [...liste('einsatz', e => au.some(x => x.id === e.auftrag)), ...liste('pruefung', q => au.some(x => x.id === q.auftrag))];
  const ok = await dialog('Ebene anlegen', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 60 }], ['art', 'Art', 'wahl', { werte: Object.entries(P.EBENENARTEN), pflicht: true }],
    ['farbe', 'Farbe', 'text', { max: 7, platz: '#2e7d32' }], ['vorgang', 'Phase (optional)', 'wahl', { werte: V.map(v => [v.id, `${v.artName || v.art || ''} ${v.titel || ''} ${de(v.datum || '')}`.trim()]) }]], { vorgang: ZUSTAND.vorgang }, 'eb-')}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d), id = 'e' + uid().slice(0, 12); speichere('plan', p.id, P.ebeneBilden(x, id)); ZUSTAND.ebene = Object.keys(P.ebeneBilden(x, id))[0].slice(3); } });
  if (ok) UI.neuZeichnen();
};
async function bezugOeffnen(m) {
  const art = m.art || m.ebene, r = hol(m.ref);
  if (art === 'aufgabe' && r) location.hash = `#/auftrag/${r.auftrag}/${r.vorgang ? 'phase-' + r.vorgang + '/aufgaben' : 'gesamt'}`;
  else if (art === 'mangel' && r) location.hash = `#/anlage/${r.anlage}/maengel`;
  else if (art === 'datei') { try { window.open(await dateiUrl(m.ref), '_blank'); } catch (e) { toast(e.message, 'fehler'); } }
  else toast('Der verknüpfte Eintrag ist nicht verfügbar.', 'fehler');
}
A.plDarstellung = el => { ZUSTAND.darstellung = el.value; };
A.plMg = el => { ZUSTAND.mg = el.value.trim(); UI.neuZeichnen(); };
A.plUngeprueft = el => { ZUSTAND.nurUngeprueft = el.checked; UI.neuZeichnen(); };
A.plEigene = el => { ZUSTAND.eigeneAus = el.checked; UI.neuZeichnen(); };
/** Messpunkt aus der Messliste auf dem Plan setzen: Setzen-Modus mit Ebene „Messpunkte“ und vorgegebener Nummer */
export const messpunktSetzen = ({ nr, pruefung }) => { Object.assign(ZUSTAND, { setzen: true, ebene: 'messpunkt', vorNr: String(nr), vorPruefung: pruefung, seite: 1 }); ZUSTAND.aus.delete('messpunkt'); };
/** Sprung zum Plan für einen Melder: öffnet den Plan mit dem Marker oder meldet „noch nicht auf einem Plan“ */
export function zumPlan(aid, key, zurueck = '') {
  const pl = planeVon(aid).find(p => P.markerFuerMelder(markerVon(p.id), key));
  if (!pl) { toast(`Melder ${key} ist noch nicht auf einem Plan.`); return false; }
  location.hash = `#/plan/${pl.id}?melder=${encodeURIComponent(key)}${zurueck ? '&zurueck=' + encodeURIComponent(zurueck) : ''}`;
  return true;
}
/** Planstand als nicht bearbeitbare Kopie (beim Abschluss der IBN für die Dokumentation) */
export function planstandKopieren(aid, grund) {
  const ids = [];
  for (const p of planeVon(aid)) {
    const eb = Object.fromEntries(Object.entries(p).filter(([k]) => /^eb_/.test(k)));   // 1.9.0: alle Ebenen übernehmen
    const id = speichere('plan', null, { anlage: aid, ...(p.objekt ? { objekt: p.objekt } : {}), name: `${p.name} – Planstand ${de(jetztIso().slice(0, 10))}`, seiten: p.seiten, ebenen: p.ebenen, ...eb, kopieVon: p.id, gesperrt: true, grund, zeit: jetztIso() });
    for (const m of markerVon(p.id)) { const { id: _, ...rest } = m; speichere('marker', null, { ...rest, plan: id }); }
    ids.push(id);
  }
  return ids;
}
