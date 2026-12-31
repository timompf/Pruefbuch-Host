// BMA Servicebuch – Termine (30.12.2026): Anzeige in Listen und im Kalender, Zeit mit Tagesplan und Folgetermine als Baustein des Termin-Fensters
// (terminfenster.js), Speichern mit Folgeterminen. Rechenregeln: terminplan.js, Arbeiten: arbeiten.js.
import { $, $$, esc, de, heute, felder, bestaetigen, mehrzahl, toast, komma, jahrVon } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as N from './notdienst.js';
import * as PE from './personen.js';
import * as TP from './terminplan.js';
import * as ZW from './zuweisung.js';
import * as AR from './arbeiten.js';
import { letzterTag, abwesend, artText, bisFrage } from './terminarten.js';

const VIELE = 10, ZEILEN = 62;
export const arbeitsEinstellung = () => N.einstellung(hol('notdienst'));
/** „08:00–12:00“, ohne Ende „08:00“, sonst '' */
export const zeitBereich = (von, bis) => (von && bis ? `${von}–${bis}` : von || '');
/** Datum und Uhrzeit eines Termins für Listen: „14.01.2027 08:00–12:00“ bzw. „14.01.2027 bis 19.01.2027“ */
export function terminZeit(t) {
  if (!t?.datum) return '';
  return `${de(t.datum)}${letzterTag(t) > t.datum ? ' bis ' + de(t.bisDatum) : ''}${t.zeit ? ' ' + zeitBereich(t.zeit, t.bis) : ''}`;
}
/** wie terminZeit(), als HTML: Die Uhrzeit bricht nicht um */
export const terminZeitHtml = t => !t?.datum ? '<i class="mut">ohne Datum</i>' : `${esc(terminZeit({ ...t, zeit: '' }))}${t.zeit ? ` <span class="tz-uhr">${esc(zeitBereich(t.zeit, t.bis))}</span>` : ''}`;
const laeuftUeber = t => letzterTag(t) > t.datum;
/** Nächster Tag eines offenen Termins ab heute mit seiner Uhrzeit → { ...t, datum, zeit, bis }; eintägige Termine und vergangene unverändert */
export function amNaechstenTag(t, E = arbeitsEinstellung()) {
  if (!laeuftUeber(t)) return t;
  const d = TP.naechsterTag(t, heute(), E), x = d && TP.amTagPlan(t, d, E);
  return x ? { ...t, datum: d, zeit: x.von, bis: x.bis } : t;
}
/** Offene Termine ab heute, der nächste zuerst; mehrtägige stehen an ihrem nächsten Tag. wovon = { anlage | auftrag }: nur die Arbeiten, die das betreffen (30.12.2026) */
export function kommende(wovon = null) {
  const E = arbeitsEinstellung(), s = t => t.datum + (t.zeit || '');
  return (wovon ? F.terminTeile(wovon) : liste('termin')).filter(t => t.datum && !t.erledigt && letzterTag(t) >= heute()).map(t => amNaechstenTag(t, E)).filter(t => t.datum >= heute()).sort((x, y) => s(x).localeCompare(s(y)));
}
/** „heute 08:00–12:00“ für einen Termin aus kommende() */
export const terminKurz = t => `${t.datum === heute() ? 'heute' : de(t.datum)}${t.zeit ? ' ' + zeitBereich(t.zeit, t.bis) : ''}`;
/** Objekt eines Termins; Bestand ohne Objekt: das seiner ersten Anlage */
export const terminObjekt = t => (t?.objekt && hol(t.objekt) ? t.objekt : AR.anlagenVon(t).map(a => hol(a)?.objekt).find(Boolean) || '');
/** „Kunde › Objekt“; eigener Termin: sein Titel */
export function terminOrt(t) {
  const a = hol(AR.anlagenVon(t)[0]), o = hol(terminObjekt(t)), k = a ? F.kundeVon(a) : o && hol(F.kundenVon(o)[0]?.kunde || ''), au = hol(AR.auftraegeVon(t)[0]);
  return [k?.name, o?.name].filter(Boolean).join(' › ') || (a ? F.anlageTitel(a) : '') || t.titel || (au ? [au.nummer, au.titel].filter(Boolean).join(' ') : '') || 'Termin';
}
/** Arbeiten für Listen, gleiche zusammengefasst: [{ art, wo, anlage, auftrag, vorgang, erledigt, fremd }]; wo = Anlage oder „2 Anlagen“ */
export const terminArbeiten = t => AR.gruppen(t).map(g => ({ art: g.fremd ? 'Weitere Arbeit' : g.art || 'Termin', wo: g.fremd ? 'Anlage ohne Freigabe' : g.anlagen.length > 1 ? `${g.anlagen.length} Anlagen` : hol(g.anlagen[0]) ? F.anlageTitel(hol(g.anlagen[0]), true) : '',
  anlage: g.anlagen.length === 1 && hol(g.anlagen[0]) ? g.anlagen[0] : '', namen: g.anlagen.map(a => (hol(a) ? F.anlageTitel(hol(a), true) : '')).filter(Boolean), auftrag: hol(g.auftrag) || null, vorgang: g.vorgang, jahr: g.jahr, quartal: g.quartal, erledigt: g.erledigt, fremd: !!g.fremd }));
/** Arbeiten untereinander: „Instandsetzung Brandmeldeanlage · A-2027-014“. links: Anlage und Auftrag anklickbar; quartal: bei Prüfungen „Q1/2027“ */
export function arbeitenHtml(t, { links = false, quartal = false } = {}) {
  const v = (href, x) => (links ? `<a href="${href}">${esc(x)}</a>` : esc(x));
  return terminArbeiten(t).map(a => { const vg = a.vorgang && hol(a.vorgang) ? `phase-${a.vorgang}` : 'termine', Z = [a.wo ? (a.anlage ? v(`#/anlage/${esc(a.anlage)}`, a.wo) : esc(a.wo)) : '', quartal && a.quartal ? esc(F.terminQuartal({ ...a, datum: t.datum })) : '', a.auftrag ? `${links ? 'Auftrag ' : ''}${v(`#/auftrag/${esc(a.auftrag.id)}/${esc(vg)}`, a.auftrag.nummer || a.auftrag.titel || 'ohne Nummer')}` : ''].filter(Boolean);
    return `<span class="ta${a.erledigt ? ' erledigt' : ''}"${!links && a.namen.length > 1 ? ` title="${esc(a.namen.join(', '))}"` : ''}>${esc(a.art)}${Z.length ? ` <span class="mut">${Z.join(' · ')}</span>` : ''}</span>`; }).join('');
}
/** nächster Termin an einer dieser Anlagen (Kunden- und Objektseite) */
export const naechsterAn = ids => { const M = new Set(ids), t = kommende().find(x => AR.anlagenVon(x).some(a => M.has(a))), a = t && AR.anlagenVon(t).find(x => M.has(x)); return t ? { t, a: hol(a) } : null; };
/** Stand aller Folgetermine; einmal je Ansicht holen */
export const folgen = () => TP.folgeStand(liste('termin', t => t.folge));
export const folgeText = (t, M) => { const x = M.get(t.id); return x ? `Termin ${x.nr} von ${x.von}` : ''; };
export const folgeMarke = (t, M) => { const x = folgeText(t, M); return x ? ` <span class="marke grau">${x}</span>` : ''; };

/** Pflicht („*“) oder „optional“ an einem Feld umschalten */
function pflichtSetzen(el, an) {
  const s = el.closest('label').querySelector('span'), o = s.querySelector('.opt'); el.required = an;
  if (an) { o?.remove(); if (!s.firstChild.data.includes('*')) s.firstChild.data = s.firstChild.data.trim() + ' *'; }
  else { s.firstChild.data = s.firstChild.data.replace(' *', '').trim() + ' '; if (!o) s.firstChild.after(Object.assign(document.createElement('small'), { className: 'opt', textContent: 'leer: nur Quartal' })); }
}
const zeitFelder = k => `<label class="feld"><span>Tag *</span><input type="date" class="${k}-datum" aria-required="true"></label><label class="feld"><span>Letzter Tag <small class="opt">optional</small></span><input type="date" class="${k}-bisdatum"></label>
  <label class="feld"><span>Uhrzeit von <small class="opt">optional</small></span><input type="time" class="${k}-von"></label><label class="feld"><span>Uhrzeit bis <small class="opt">optional</small></span><input type="time" class="${k}-bis"></label>`;

/** pre = Vorsatz der Feldkennungen; w = Werte; t = bestehender Termin oder null; arten(d) → gewählte Arten; datumPflicht(arten) → Datum nötig?;
 *  einzeln(d) → true: nur ein Tag, ohne Folgetermine (Serie). Ändern sich die Arten, sendet das Fenster „tz-neu“ */
export function terminTeil(pre, w, { t = null, arten = () => [], datumPflicht = () => true, einzeln = () => false } = {}) {
  const E = arbeitsEinstellung(), st = { tage: w.tage === 'alle' || (t && letzterTag(t) > t.datum && !t.tage && !abwesend(t.art)) ? 'alle' : 'arbeit', tg: {} }, id = k => '#' + pre + k;
  for (const [k, v] of Object.entries(t || {})) if (/^tg_\d{8}$/.test(k) && v) st.tg[k] = v;
  const gruppe = t?.folge ? liste('termin', x => x.folge === t.folge).sort((a, b) => `${a.datum || '9'}${a.zeit || ''}`.localeCompare(`${b.datum || '9'}${b.zeit || ''}`)) : [];
  const zeitHtml = `${felder([['datum', 'Erster Tag', 'datum', { pflicht: true }], ['bisDatum', 'Letzter Tag', 'datum', { optional: true }], ['zeit', 'Uhrzeit von', 'zeit', { optional: true }], ['bis', 'Uhrzeit bis', 'zeit', { optional: true }]], w, pre)}`, planHtml = '<div class="tz-plan"></div>';
  const folgeHtml = `<div class="tz-folgen"><h3 class="tz-titel">Folgetermine <small class="opt">optional</small></h3>
    ${gruppe.length > 1 ? `<ol class="tz-gruppe">${gruppe.map(x => `<li${x.id === t.id ? ' aria-current="true"' : ''}>${esc(terminZeit(x) || 'ohne Datum')}${x.id === t.id ? ' (dieser Termin)' : x.erledigt ? ' (erledigt)' : ''}</li>`).join('')}</ol>` : ''}
    <ul class="tz-folge"></ul><button type="button" class="b klein tz-folgeplus">＋ Folgetermin</button></div>`;

  const wert = (d, k) => $(id(k), d).value.trim();
  const durchgehend = d => arten(d).some(abwesend);
  /** Stand des Formulars als Termin, ungeprüft */
  const roh = d => ({ ...st.tg, datum: wert(d, 'datum'), bisDatum: einzeln(d) ? '' : wert(d, 'bisDatum'), zeit: wert(d, 'zeit'), bis: wert(d, 'bis'), tage: durchgehend(d) ? '' : st.tage });

  function andere(d, r) {
    const tech = $$('[data-zuwname]', d).map(i => i.value.trim()).filter(Boolean), ende = letzterTag(r); if (!tech.length || !r.datum) return () => '';
    const L = liste('termin', x => x.datum && !x.erledigt && x.id !== t?.id && x.datum <= ende && letzterTag(x) >= r.datum).map(x => ({ ...x, techniker: F.terminTechniker(x) }));
    return x => TP.belegt(L, { techniker: tech, tag: x.tag, von: x.von, bis: x.bis }, E, PE.schluessel)
      .map(b => `<span>⚠ ${tech.length > 1 ? esc(b.wer.join(', ')) + ' auch' : 'Auch'} eingetragen: ${esc([zeitBereich(b.von, b.bis), hol(b.t.anlage) ? `${artText(b.t)}, ${terminOrt(b.t)}` : b.t.titel || artText(b.t)].filter(Boolean).join(' '))}</span>`).join('');
  }
  const inhalt = (x, r, hin) => {
    const n = TP.tagKurz(x.tag), v = TP.vorgabeTag(r, x.tag, E), h = x.an ? hin(x) : '';
    return `<label class="check"><input type="checkbox" class="tz-an" ${x.an ? 'checked' : ''}> ${n}</label>${x.an ? `<input type="time" class="tz-von" value="${esc(x.von)}" aria-label="${n} von"><span aria-hidden="true">–</span><input type="time" class="tz-bis" value="${esc(x.bis)}" aria-label="${n} bis">
      <button type="button" class="b klein tz-zurueck" ${x.eigen && v.an ? '' : 'hidden'} title="Zurück auf ${esc(zeitBereich(v.von, v.bis))}" aria-label="${n} zurück auf ${esc(zeitBereich(v.von, v.bis))}">↺</button>` : `<span class="grund">${esc(x.grund)}</span>`}<div class="tz-hin" role="status">${h}</div>`;
  };
  const klasse = x => (!x.an ? 'frei' : x.eigen ? 'eigen' : '');
  const summeText = plan => { const s = TP.summe(plan); return `${mehrzahl(s.tage, 'Tag', 'Tage')}${s.stunden === null ? '' : `, ${komma(s.stunden)} ${s.stunden === 1 ? 'Stunde' : 'Stunden'}`}`; };
  function zeichnen(d) {
    const r = roh(d), el = $('.tz-plan', d), ein = einzeln(d), hin = andere(d, r), auf = $('details', el)?.open;
    $(id('bisDatum'), d).closest('label').hidden = ein;
    $('.tz-folgen', d).hidden = ein || durchgehend(d);
    pflichtSetzen($(id('datum'), d), datumPflicht(arten(d)));
    if (!r.datum || !(r.bisDatum > r.datum)) {
      const az = r.datum && N.arbeitszeit(r.datum, E), grund = r.datum && !durchgehend(d) ? TP.freiGrund(r.datum, E) : '';
      el.innerHTML = r.datum ? `${grund ? `<p class="tz-hin">${TP.tagKurz(r.datum)} ist arbeitsfrei: ${esc(grund)}</p>` : ''}${az && !r.zeit && !r.bis && !durchgehend(d) ? `<button type="button" class="b klein tz-az">Arbeitszeit ${zeitBereich(az.von, az.bis)} übernehmen</button>` : ''}<div class="tz-hin" role="status">${hin({ tag: r.datum, von: r.zeit, bis: r.bis })}</div>` : '';
      return;
    }
    if (durchgehend(d)) { el.innerHTML = `<p class="mut">Durchgehend, auch an Wochenenden und Feiertagen.</p>`; return; }
    const plan = TP.tagesplan(r, E), L = plan.slice(0, ZEILEN);
    const tabelle = `<ul class="tz-tage">${L.map(x => `<li class="${klasse(x)}" data-tag="${x.tag}">${inhalt(x, r, hin)}</li>`).join('')}</ul>${plan.length > L.length ? '<p class="mut">Die übrigen Tage folgen der Arbeitszeit.</p>' : ''}`;
    el.innerHTML = `${r.zeit ? '' : '<p class="mut">Ohne Uhrzeit gilt die Arbeitszeit aus den Einstellungen.</p>'}<div class="tz-kopf"><b class="tz-summe" role="status">${summeText(plan)}</b>
      <div class="umschalter" role="group" aria-label="Welche Tage"><button type="button" class="b klein${st.tage === 'arbeit' ? ' aktiv' : ''}" data-tz="arbeit" aria-pressed="${st.tage === 'arbeit'}">Arbeitstage</button><button type="button" class="b klein${st.tage === 'alle' ? ' aktiv' : ''}" data-tz="alle" aria-pressed="${st.tage === 'alle'}">Alle Tage</button></div></div>
      ${plan.length > VIELE ? `<details${auf ? ' open' : ''}><summary>Einzelne Tage anpassen</summary>${tabelle}</details>` : tabelle}`;
  }
  /** nur eine Zeile und die Summe: Die übrigen Felder behalten Fokus und Eingabe */
  function zeile(d, li, neu = false) {
    const r = roh(d), plan = TP.tagesplan(r, E), x = plan.find(y => y.tag === li.dataset.tag), hin = andere(d, r);
    li.className = klasse(x);
    if (neu) li.innerHTML = inhalt(x, r, hin); else { $('.tz-zurueck', li).hidden = !(x.eigen && TP.vorgabeTag(r, x.tag, E).an); $('.tz-hin', li).innerHTML = hin(x); }
    $('.tz-summe', d).textContent = summeText(plan);
  }
  const nummern = d => $$('.tz-folge>li', d).forEach((li, i) => { const n = `Folgetermin ${i + 1}`; li.setAttribute('aria-label', n); $('b', li).textContent = n; $('.tz-folgeweg', li).setAttribute('aria-label', n + ' entfernen'); });

  function start(d) {
    const ziel = [id('datum'), id('bisDatum'), id('zeit'), id('bis'), '[data-zuwname]', '[data-zuw]'].join();
    d.addEventListener('change', e => {
      const el = e.target, li = el.closest('.tz-tage>li');
      if (li) {
        const k = TP.tagFeld(li.dataset.tag);
        if (el.matches('.tz-an')) {
          delete st.tg[k]; const v = TP.vorgabeTag(roh(d), li.dataset.tag, E);
          if (el.checked !== v.an) st.tg[k] = el.checked ? (z => ({ von: z.von, bis: z.bis }))(wert(d, 'zeit') ? { von: wert(d, 'zeit'), bis: wert(d, 'bis') } : TP.uebliche(E)) : { frei: true };
          zeile(d, li, true); $('.tz-an', li).focus();
        } else {
          st.tg[k] = { von: $('.tz-von', li).value, bis: $('.tz-bis', li).value };
          const v = TP.vorgabeTag(roh(d), li.dataset.tag, E); if (v.an && v.von === st.tg[k].von && v.bis === st.tg[k].bis) delete st.tg[k];
          zeile(d, li);
        }
      } else if (el.matches(ziel) || el.id === pre + 'wdh') zeichnen(d);
    });
    d.addEventListener('tz-neu', () => zeichnen(d));
    d.addEventListener('click', e => {
      const b = e.target.closest('button'), li = b?.closest('li'); if (!b) return;
      if (b.dataset.tz) { st.tage = b.dataset.tz; zeichnen(d); $(`[data-tz="${st.tage}"]`, d).focus(); }
      else if (b.matches('.tz-zurueck')) { delete st.tg[TP.tagFeld(li.dataset.tag)]; zeile(d, li, true); $('.tz-von', li).focus(); }
      else if (b.matches('.tz-az')) { const z = N.arbeitszeit(wert(d, 'datum'), E); $(id('zeit'), d).value = z.von; $(id('bis'), d).value = z.bis; zeichnen(d); $(id('zeit'), d).focus(); }
      else if (b.matches('.tz-folgeplus')) {
        $('.tz-folge', d).insertAdjacentHTML('beforeend', `<li role="group"><b></b><button type="button" class="b loesch tz-folgeweg" aria-label="Folgetermin entfernen" title="Folgetermin entfernen">×</button><div class="raster tz-zeit">${zeitFelder('tz-f')}</div></li>`);
        const n = $$('.tz-folge>li', d).at(-1); $('.tz-f-von', n).value = wert(d, 'zeit'); $('.tz-f-bis', n).value = wert(d, 'bis'); nummern(d); $('.tz-f-datum', n).focus();
      } else if (b.matches('.tz-folgeweg')) { li.remove(); nummern(d); $('.tz-folgeplus', d).focus(); }
    });
    zeichnen(d);
  }
  /** Rückfrage, bevor Eingetragenes entfällt: Wiederholungen sind eintägig, eine Abwesenheit hat keine Folgetermine */
  function entfaellt(d) {
    const ein = einzeln(d) && !t?.serie; if (!ein && !durchgehend(d)) return '';
    const L = [], bisTag = wert(d, 'bisDatum'), n = $$('.tz-f-datum', d).filter(x => x.value).length;
    if (ein && bisTag > wert(d, 'datum')) L.push(`der letzte Tag (${de(bisTag)})`);
    if (n) L.push(mehrzahl(n, 'Folgetermin', 'Folgetermine'));
    return L.length ? `${ein ? 'Eine Wiederholung gilt nur für einzelne Tage.' : 'Eine Abwesenheit hat keine Folgetermine.'} Es ${L.length > 1 || n > 1 ? 'entfallen' : 'entfällt'}: ${L.join(', ')}.` : '';
  }
  /** geprüft → { felder, folgen }; wirft mit Meldung */
  function werte(d) {
    const r = roh(d), leer = Object.fromEntries(Object.keys(t || {}).filter(k => /^tg_\d{8}$/.test(k)).map(k => [k, null]));
    if (!r.datum && r.bisDatum) { $(id('datum'), d).focus(); throw new Error('Bitte auch den ersten Tag eintragen.'); }
    bestaetigen(d, entfaellt(d));
    const P = TP.planFelder(r, E); for (const k of Object.keys(P)) if (P[k] === null) delete P[k];
    if (P.datum !== (t?.datum || '') || P.bisDatum !== (t?.bisDatum || '')) bestaetigen(d, bisFrage(P.datum, P.bisDatum));
    const f = einzeln(d) || durchgehend(d) ? [] : $$('.tz-folge>li', d).map((li, i) => {
      const x = { datum: $('.tz-f-datum', li).value, bisDatum: $('.tz-f-bisdatum', li).value, zeit: $('.tz-f-von', li).value, bis: $('.tz-f-bis', li).value, tage: 'arbeit' };
      const falsch = m => { $('.tz-f-datum', li).focus(); throw new Error(`Folgetermin ${i + 1}: ${m}`); };
      if (!P.datum) { $(id('datum'), d).focus(); throw new Error('Für Folgetermine bitte zuerst den ersten Tag eintragen.'); }
      if (!x.datum) falsch('Bitte den Tag eintragen.');
      if (x.datum < P.datum) falsch(`Der Tag liegt vor dem Termin am ${de(P.datum)}.`);
      let y; try { y = TP.planFelder(x, E); } catch (e) { falsch(e.message); }
      return y;
    });
    return { felder: { ...leer, ...P }, folgen: f };
  }
  return { zeitHtml, planHtml, folgeHtml, start, werte };
}
const ohneLeer = v => JSON.stringify(v ?? '', (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, y]) => y !== '' && y !== false && y != null).sort(([p], [q]) => (p < q ? -1 : 1)).map(([p, y]) => [p, typeof y === 'number' ? String(y) : y])) : x === false ? '' : x));
/** Nur was sich am Termin ändert: Unverändertes geht nicht mit, sonst überschriebe es die Eingabe eines anderen Geräts */
export const geaendert = (t, f) => Object.fromEntries(Object.entries(f).filter(([k, v]) => ohneLeer(t?.[k]) !== ohneLeer(v)));
/** Termin und seine Folgetermine speichern → Kennung des Termins. Folgetermine übernehmen Objekt, Anlagen und Arbeiten (offen), nicht Zeit und Tagesplan; Prüfungen auch Jahr und Quartal */
export function terminSpeichern(t, felderT, folgeT = []) {
  const f = t ? geaendert(t, felderT) : Object.fromEntries(Object.entries(felderT).filter(([, v]) => v !== null)), id = t && !Object.keys(f).length ? t.id : speichere('termin', t?.id, f);
  if (!folgeT.length) return id;
  if (!t?.folge) speichere('termin', id, { folge: id });
  const kopie = Object.fromEntries(Object.entries(felderT).filter(([k, v]) => v !== null && !k.startsWith('tg_')).map(([k, v]) => [k, k.startsWith('vk_') ? { ...v, erledigt: false } : v])), mitQ = F.terminMitQuartal(felderT.art);
  for (const x of folgeT) speichere('termin', null, { ...kopie, ...(mitQ ? {} : { jahr: jahrVon(x.datum), quartal: '' }), ...x, folge: t?.folge || id, erledigt: false });
  return id;
}
/** Zugewiesene Techniker aller Arbeiten: die der Aufträge, ohne Auftrag der Techniker der Anlage. holA(id) → Auftrag */
export const zugewieseneAller = (arbeiten, holA = hol) => ZW.namen([...ZW.zugewieseneVon(arbeiten.filter(a => a.auftrag), holA), ...arbeiten.filter(a => !a.auftrag).flatMap(a => a.anlagen.map(x => hol(x)?.techniker || ''))]);
/** Zuweisung eines Auftrags geändert: Seine offenen Termine ab heute wechseln mit in die Kalender der neuen Techniker (30.12.2026). Wer wegen einer anderen Arbeit eingetragen ist, bleibt */
export function termineNachziehen(alt, neu) {
  let n = 0, gesperrt = 0;
  for (const t of liste('termin', x => !x.erledigt && (!x.datum || letzterTag(x) >= heute()) && AR.auftraegeVon(x).includes(neu.id))) {
    const L = AR.arbeitenVon(t).filter(a => !a.erledigt && !a.fremd), S_ = L.filter(a => a.auftrag === neu.id), mit = au => ZW.zugewieseneVon(S_, () => au); if (!S_.length) continue;
    const A0 = mit(alt), noch = new Set(zugewieseneAller(L.filter(a => a.auftrag !== neu.id)).map(PE.schluessel));
    const T = ZW.nachZuweisung(t.techniker, A0, ZW.namen([...mit(neu), ...A0.filter(n => noch.has(PE.schluessel(n)))])); if (T === null) continue;
    if (!F.darfTermin(t)) { gesperrt++; continue; }
    speichere('termin', t.id, { techniker: T }); n++;
  }
  if (n) toast(`Techniker auch in ${mehrzahl(n, 'Termin', 'Terminen')} geändert.`);
  if (gesperrt) toast(`${mehrzahl(gesperrt, 'Termin', 'Termine')} des Auftrags bitte vom Projektleiter umplanen lassen.`, 'fehler');
}
