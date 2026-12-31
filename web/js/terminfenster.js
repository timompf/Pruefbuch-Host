// BMA Servicebuch – Das eine Termin-Fenster (30.12.2026, Entwurf 2026-12-30-termine-verknuepfen-design.md): für Auftrag, Schritt, Anlage, Objekt, Kalender und Terminliste,
// je nach Stelle vorausgefüllt. Ein Termin hat ein Objekt, Anlagen und Arbeiten (arbeiten.js); jede Arbeit kann mit einem Auftrag verknüpft sein. Ohne Objekt ist es ein eigener Termin.
import * as VB from './vorbelegung.js';
import { $, $$, esc, heute, quartalVon, jahrVon, dialog, frage, felder, lesen, pflicht, toast, uid, bestaetigen, optMarke } from './kern.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as PH from './phasen.js';
import * as SE from './serie.js';
import * as AR from './arbeiten.js';
import * as TZ from './terminzeit.js';
import { amTag, artText } from './terminarten.js';
import { technikerFeld, technikerLesen, technikerSetzen } from './zuweisungui.js';
import { wahlFeld } from './suchwahl.js';
import { anleitungA } from './wiki.js';

const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const KEIN_RECHT = 'Diesen Termin darfst du nicht planen: nur eigene Termine (als Techniker eingetragen oder zu einem Auftrag, für den du zuständig bist). Einstellungen › Benutzer & Rechte › Rechte.';
const anlagenAm = o => (o ? liste('anlage', a => a.objekt === o && !a.zusammengefuehrt).map(a => a.id) : []);
const name = a => (hol(a) ? F.anlageTitel(hol(a), true) : 'Anlage ohne Freigabe');
const auftragText = id => { const au = hol(id); return au ? [au.nummer, au.titel].filter(Boolean).join(' · ') || 'Auftrag ohne Nummer' : 'Auftrag ohne Freigabe'; };
const schritte = auId => (auId ? PH.phasenDesAuftrags(auId, [...liste('einsatz', e => e.auftrag === auId).map(e => ({ ...e, quelle: 'einsatz' })), ...liste('pruefung', p => p.auftrag === auId).map(p => ({ ...p, quelle: 'pruefung' }))], F.anlagenKennung(auId)) : []);
const quartalZu = d => (d ? `${jahrVon(d)}-${quartalVon(d)}` : '');
/** eine Karte des Fensters: fuer = null (alle gewählten Anlagen) oder Liste, q = „2027-1“ */
const karte = (o = {}) => ({ art: '', fuer: null, auftrag: '', vorgang: '', q: '', qHand: false, erledigt: false, war: false, teile: [], ...o });

/** Vorbelegung eines neuen Termins → { objekt, anlagen, karten, datum } */
function vorbelegt(vor) {
  const au = hol(vor.auftrag), schritt = vor.vorgang && hol(vor.vorgang), aid = vor.anlage || schritt?.anlage || '', AU = au ? F.auftragAnlagen(au) : [];
  const objekt = vor.objekt || hol(aid || AU[0])?.objekt || '', da = anlagenAm(objekt), datum = vor.datum ?? (vor.anlage && !vor.auftrag || vor.objekt ? '' : heute());
  const anlagen = vor.anlagen || (aid ? [aid] : AU.length ? AU.filter(a => (hol(a)?.objekt || '') === objekt) : da.length === 1 ? da : []);
  const ph = vor.vorgang && schritte(vor.auftrag).find(p => p.id === vor.vorgang);
  const art = vor.art ?? (vor.auftrag ? VB.terminZweck(ph?.art, F.terminArten('anlage')) || 'Sonstiges' : vor.anlage ? 'Wartung' : vor.objekt ? '' : 'Sonstiges');
  return { objekt, anlagen, datum, karten: [karte({ art, auftrag: vor.auftrag || '', vorgang: vor.vorgang || '', q: quartalZu(datum) || `${vor.jahr || jahrVon(heute())}-${quartalVon(heute())}` })] };
}
/** Weitere Arbeiten in einen vorhandenen Termin: Steht dieselbe Art an diesen Anlagen schon ohne Auftrag darin, bekommt sie den Auftrag */
function dazuNehmen(st, dazu) {
  const alt = st.anlagen; st.anlagen = [...new Set([...alt, ...dazu.flatMap(x => x.anlagen || [])])];
  if (st.anlagen.length > alt.length) for (const k of st.karten) if (!k.fuer && !k.fremd) k.fuer = [...alt];      // „alle“ meinte die bisherigen Anlagen
  for (const x of dazu) {
    const g = x.auftrag && st.karten.find(k => !k.fremd && !k.auftrag && !k.erledigt && k.art === x.art && (k.fuer || alt).every(a => (x.anlagen || []).includes(a)));
    if (g) { g.auftrag = x.auftrag; g.vorgang = x.vorgang || ''; } else st.karten.push(karte({ ...x, fuer: st.anlagen.length > 1 && x.anlagen?.length < st.anlagen.length ? [...x.anlagen] : null }));
  }
}

/** Termin anlegen oder bearbeiten → Kennung oder null.
 *  vor = Vorbelegung { auftrag, vorgang, anlage, objekt, art, datum, jahr }; dazu = weitere Arbeiten [{ art, anlagen, auftrag, vorgang }];
 *  aus = Auftrag, aus dem heraus geplant wird (Rückfrage, wenn andere Arbeiten mitziehen) */
export async function terminDialog(t = null, vor = {}) {
  const st = t ? { objekt: TZ.terminObjekt(t), anlagen: AR.anlagenVon(t), karten: AR.gruppen(t).map(g => karte({ ...g, fuer: g.alle ? null : g.anlagen, q: g.quartal ? `${g.jahr}-${g.quartal}` : quartalZu(t.datum), qHand: !!g.quartal && `${g.jahr}-${g.quartal}` !== quartalZu(t.datum), war: g.erledigt })) } : vorbelegt(vor);
  if (vor.dazu) dazuNehmen(st, vor.dazu.map(x => ({ q: quartalZu(t?.datum), ...x })));
  const mitArbeit = () => !!st.objekt || st.anlagen.length > 0 || st.karten.some(k => k.auftrag || k.fremd), eigen0 = !mitArbeit(), arten = () => (mitArbeit() ? st.karten.map(k => k.art) : [$('#te-art')?.value || '']).filter(Boolean);
  const eigene = () => st.karten.filter(k => !k.fremd), anlagenDer = k => (k.fuer || st.anlagen), alsArbeit = k => ({ ...k, anlagen: anlagenDer(k) });
  const vorschlagen = () => { const L = mitArbeit() ? TZ.zugewieseneAller(eigene().map(alsArbeit)) : []; return L.length || (mitArbeit() && eigene().some(k => k.auftrag)) ? L : [S.benutzer.name]; };
  const w = { datum: st.datum, titel: vor.titel || '', ...(t || {}), art: t?.art || st.karten[0]?.art || 'Sonstiges', wdh: '', techniker: t ? (vor.dazu ? ZW.namen([...F.terminTechniker(t), ...TZ.zugewieseneAller(vor.dazu.filter(x => x.auftrag).map(x => ({ anlagen: [], ...x })))]) : t.techniker) : vor.techniker || vorschlagen() };
  const einzeln = d => !!t?.serie || !!$('#te-wdh', d)?.value;
  const T = TZ.terminTeil('te-', w, { t, arten, einzeln, datumPflicht: L => !L.some(F.terminMitQuartal) || !mitArbeit() });      // Serientermine: ein Tag, ohne Folgetermine

  // ---------- Wo und Was: aus dem Stand st gezeichnet
  const jj = jahrVon(heute()), QUARTALE = [jj - 1, jj, jj + 1, jj + 2].flatMap(j => [1, 2, 3, 4].map(q => [`${j}-${q}`, `${q}. Quartal ${j}`]));
  const auftraege = k => [...new Set([k.auftrag, vor.auftrag, ...anlagenDer(k).flatMap(a => F.offeneAuftraege(a).map(x => x.id))].filter(Boolean))];
  function karteHtml(k, i, viele) {
    if (k.fremd) return `<div class="tf-karte tf-fremd"><p>Weitere Arbeit <span class="mut">(Anlage ohne Freigabe)</span></p></div>`;
    const AU = auftraege(k), P = schritte(k.auftrag), pre = `te-${i}-`, teilweise = k.fuer && k.fuer.length > 1, ges = k.teile.length, fertig = k.teile.filter(x => x.erledigt).length;
    const f = felder([['art', 'Art', 'wahl', { pflicht: true, werte: F.terminArten('anlage') }],
      ...(st.anlagen.length > 1 ? [['fuer', 'Für', 'wahl', { leer: 'alle gewählten Anlagen', werte: [...(teilweise ? [['teil', k.fuer.map(name).join(', ')]] : []), ...st.anlagen.map(a => [a, name(a)])] }]] : []),
      ...(AU.length ? [['auftrag', 'Auftrag', 'wahl', { optional: true, leer: 'ohne Auftrag', werte: AU.map(a => [a, auftragText(a)]) }]] : []),
      ...(P.length ? [['vorgang', 'Schritt', 'wahl', { optional: true, leer: 'ohne Schritt', werte: P.map(p => [p.id, PH.listenName(p) + (p.titel ? ' · ' + p.titel : '')]) }]] : []),
      ...(F.terminMitQuartal(k.art) && k.art ? [['quartal', 'Quartal', 'wahl', { pflicht: true, werte: QUARTALE.some(([x]) => x === k.q) || !k.q ? QUARTALE : [[k.q, `${k.q.slice(5)}. Quartal ${k.q.slice(0, 4)}`], ...QUARTALE] }]] : []),
    ], { art: k.art, fuer: teilweise ? 'teil' : k.fuer?.[0] || '', auftrag: k.auftrag, vorgang: k.vorgang, quartal: k.q }, pre);
    const haken = t ? `<label class="check tf-erledigt"><input type="checkbox" id="${pre}erledigt" ${k.erledigt ? 'checked' : ''}> erledigt${!k.erledigt && fertig ? ` <small class="mut">(${fertig} von ${ges} Anlagen sind es)</small>` : ''}</label>` : '';
    return `<div class="tf-karte${viele ? '' : ' allein'}" role="group" aria-label="${esc(k.art || `Arbeit ${i + 1}`)}" data-i="${i}">${viele ? `<div class="tf-kopf"><b>${esc(k.art || `Arbeit ${i + 1}`)}</b><button type="button" class="b loesch tf-weg" aria-label="${esc(k.art || `Arbeit ${i + 1}`)} entfernen" title="Entfernen">×</button></div>` : ''}<div class="raster">${f}</div>${haken}</div>`;
  }
  function zeichnen(d) {
    const fokus = document.activeElement?.id, da = [...new Set([...anlagenAm(st.objekt), ...st.anlagen])], an = mitArbeit(), wdh = !!$('#te-wdh', d)?.value;
    const wo = $('#te-anlagen', d), was = $('#te-was', d);
    wo.innerHTML = an && da.length ? `<fieldset class="feld tf-anlagen"><legend>Anlagen *</legend>${da.map(a => `<label class="check"><input type="checkbox" id="te-an-${esc(a)}" value="${esc(a)}" ${st.anlagen.includes(a) ? 'checked' : ''}> ${esc(name(a))}</label>`).join('')}</fieldset>`
      : st.objekt ? '<p class="mut">An diesem Objekt ist noch keine Anlage angelegt.</p>' : '';
    $('#te-eigen', d).hidden = an; for (const k of ['titel', 'art']) $('#te-' + k, d).required = !an;
    was.hidden = !an;
    if (an) was.innerHTML = `<h3>Was wird gemacht?</h3><div class="tf-karten">${st.karten.map((k, i) => karteHtml(k, i, st.karten.length > 1)).join('')}</div>${t?.serie ? '' : `<button type="button" class="b klein" id="te-mehr" ${wdh ? 'disabled' : ''}>＋ Weitere Arbeit</button>${wdh ? ' <small class="mut">Eine Wiederholung hat nur eine Arbeit.</small>' : ''}`}`;
    const s = $('#te-wdh', d); if (s) { s.disabled = an && st.karten.length > 1; $('#te-wdh-hin', d).hidden = !s.disabled; }
    hinweisDazu(d);
    if (fokus && !d.contains(document.activeElement)) document.getElementById(fokus)?.focus();
    d.dispatchEvent(new Event('tz-neu'));
  }
  /** neuer Termin: Steht an dem Tag beim selben Objekt schon einer? */
  function hinweisDazu(d) {
    const box = $('#te-dazu', d), tag = $('#te-datum', d).value; if (t || !box) return;
    const L = st.objekt && tag ? liste('termin', x => amTag(x, tag) && !x.erledigt && TZ.terminObjekt(x) === st.objekt && F.darfTermin(x)) : [];
    const html = L.slice(0, 3).map(x => `<div class="tf-dazu"><span>Dort steht schon ein Termin: <b>${esc(TZ.terminZeit(x))} ${esc(artText(x))}</b>${F.terminTechniker(x).length ? ` <span class="mut">${esc(F.terminTechnikerText(x))}</span>` : ''}</span><button type="button" class="b klein" data-dazu="${esc(x.id)}">Dazu nehmen</button></div>`).join('');
    if (box.dataset.stand !== html) { box.dataset.stand = html; box.innerHTML = html; }
  }
  let vorschlag = ZW.namenText(w.techniker);      // folgt Anlagen und Aufträgen, bis jemand die Techniker selbst ändert
  const nachziehen = d => { if (t) return; const neu = vorschlagen(); if (ZW.namenText(technikerLesen(d)) !== vorschlag) return; if (ZW.namenText(neu) !== vorschlag) technikerSetzen(d, neu); vorschlag = ZW.namenText(neu); };
  const passend = () => { for (const k of st.karten) if (k.fuer) { k.fuer = k.fuer.filter(a => st.anlagen.includes(a)); if (!k.fuer.length || k.fuer.length === st.anlagen.length) k.fuer = null; } };
  const nurAuftrag = k => { const M = F.auftragAnlagen(hol(k.auftrag)), L = anlagenDer(k).filter(a => M.includes(a)); if (L.length && L.length < anlagenDer(k).length) k.fuer = L; };      // die Arbeit gilt nur für Anlagen des Auftrags
  function geaendert(d, el) {
    const k = st.karten[el.closest('.tf-karte')?.dataset.i], feld = el.id.replace(/^te-\d+-/, '');
    if (el.id === 'te-objekt') {
      if (st.objekt === el.value) return;
      const war = mitArbeit(); st.objekt = el.value; const da = anlagenAm(st.objekt); st.anlagen = da.length === 1 ? da : [];
      if (!war) st.karten = [karte({ q: quartalZu($('#te-datum', d).value) || quartalZu(heute()) })];
      for (const x of eigene()) { x.fuer = null; if (!st.objekt || !F.auftragAnlagen(hol(x.auftrag)).some(a => da.includes(a))) { x.auftrag = ''; x.vorgang = ''; } }
    } else if (el.closest('.tf-anlagen')) { st.anlagen = $$('.tf-anlagen input:checked', d).map(x => x.value); passend(); }
    else if (k) {
      if (feld === 'art') k.art = el.value;
      else if (feld === 'fuer') { if (el.value !== 'teil') k.fuer = el.value ? [el.value] : null; }
      else if (feld === 'auftrag') { k.auftrag = el.value; k.vorgang = ''; if (k.auftrag) nurAuftrag(k); }
      else if (feld === 'vorgang') { k.vorgang = el.value; const a = hol(el.value)?.anlage; if (a) { if (!st.anlagen.includes(a)) dazuAnlage(a); k.fuer = st.anlagen.length > 1 ? [a] : null; } }
      else if (feld === 'quartal') { k.q = el.value; k.qHand = true; return; }
      else if (feld === 'erledigt') { k.erledigt = el.checked; return; }
      else return;
    } else if (el.id === 'te-datum') { const q = quartalZu(el.value); if (q) for (const x of eigene()) if (!x.qHand) x.q = q; }
    else if (el.id !== 'te-wdh') { if (el.id === 'te-art') d.dispatchEvent(new Event('tz-neu')); return; }
    zeichnen(d); nachziehen(d);
  }
  const dazuAnlage = a => { const alt = st.anlagen; st.anlagen = [...alt, a]; for (const x of eigene()) if (!x.fuer) x.fuer = alt.length ? [...alt] : null; };

  // ---------- Prüfen und Speicherfelder bilden
  function arbeitsfelder(d, z) {
    if (!mitArbeit()) return { objekt: '', titel: $('#te-titel', d).value.trim(), anlagen: [], anlage: '', art: $('#te-art', d).value, auftrag: '', vorgang: '', jahr: jahrVon(z.datum), quartal: '',
      ...(t ? Object.fromEntries(Object.keys(t).filter(k => k.startsWith('vk_') || k === 'weitereArten').map(k => [k, null])) : {}) };
    if (!st.anlagen.length && $('.tf-anlagen', d)) { $('.tf-anlagen input', d).focus(); throw new Error('Bitte mindestens eine Anlage wählen.'); }
    const gesehen = new Set();
    for (const [i, k] of st.karten.entries()) {
      if (k.fremd) continue; const mitQ = F.terminMitQuartal(k.art), alt = k.teile[0], falsch = m => { $(`#te-${i}-art`, d).focus(); throw new Error(m); };
      const s = [k.art, k.auftrag, k.vorgang, mitQ ? k.q : ''].join('|'); for (const a of anlagenDer(k).length ? anlagenDer(k) : ['']) { if (gesehen.has(s + a)) falsch(`„${k.art}“ steht zweimal mit denselben Angaben im Termin.`); gesehen.add(s + a); }
      if (mitQ && z.datum && jahrVon(z.datum) !== +k.q.slice(0, 4) && !(alt && `${alt.jahr}-${alt.quartal}` === k.q && t.datum === z.datum)) { $(`#te-${i}-quartal`, d).focus(); throw new Error('Das Datum liegt nicht im gewählten Jahr.'); }
      const au = k.auftrag && k.auftrag !== alt?.auftrag && hol(k.auftrag), M = au ? F.auftragAnlagen(au) : [], ohne = M.length ? anlagenDer(k).filter(a => !M.includes(a)) : [];
      if (ohne.length) bestaetigen(d, `${ohne.map(name).join(', ')} ${ohne.length > 1 ? 'gehören' : 'gehört'} nicht zum Auftrag ${au.nummer || ''}.`);
    }
    const G = st.karten.map(k => { const mitQ = !k.fremd && F.terminMitQuartal(k.art); return { fremd: k.fremd, art: k.art, auftrag: k.auftrag, vorgang: k.vorgang, jahr: mitQ ? +k.q.slice(0, 4) : '', quartal: mitQ ? +k.q.slice(5) : '', alle: !k.fuer, anlagen: anlagenDer(k), teile: k.teile, ...(k.erledigt !== k.war ? { haken: k.erledigt } : {}) }; });
    const f = AR.felderAus(t || {}, { anlagen: st.anlagen, arbeiten: AR.aufteilen(G, st.anlagen, () => uid()) });
    return { objekt: st.objekt, ...(t?.titel ? { titel: '' } : {}), ...f, jahr: f.jahr || (z.datum ? jahrVon(z.datum) : '') };
  }
  /** Aus dem Auftrag heraus verschoben: Was sonst noch am Termin hängt, zieht mit um */
  function mitUmziehen(z) {
    if (!t || !vor.aus || ['datum', 'bisDatum', 'zeit', 'bis'].every(k => (t[k] || '') === (z[k] || ''))) return '';
    const L = st.karten.filter(k => k.auftrag !== vor.aus); return L.length ? `Am selben Termin hängt noch: ${L.map(k => (k.fremd ? 'eine Arbeit an einer Anlage ohne Freigabe' : [k.art, anlagenDer(k).map(name).join(', ')].filter(Boolean).join(' '))).join('; ')}. Das zieht mit um.` : '';
  }

  let id = null, weiter = '';
  const wdhTeil = t ? '' : `<div class="raster">${felder([['wdh', 'Wiederholung', 'wahl', { optional: true, leer: 'keine', werte: Object.entries(SE.REGELN) }]], w, 'te-')}</div><small class="mut" id="te-wdh-hin" hidden>Eine Wiederholung hat nur eine Arbeit.</small>
    <div class="feld breit" id="te-serie" hidden><span>Serie</span><div class="knopfreihe" id="te-tage">${WT.map((n, i) => `<label class="check"><input type="checkbox" value="${i + 1}"> ${n}</label>`).join('')}</div>
      <label>alle <input id="te-n" inputmode="numeric" size="3" value="2"> Wochen</label>
      <div class="knopfreihe"><label class="check"><input type="radio" name="te-ende" value="anzahl" checked> Ende nach <input id="te-anzahl" inputmode="numeric" size="4" value="10"> Terminen</label>
      <label class="check"><input type="radio" name="te-ende" value="datum"> Ende am <input type="date" id="te-endedatum"></label></div><small class="mut">Höchstens 2 Jahre bzw. 366 Termine.</small></div>`;
  const ok = await dialog(t ? 'Termin bearbeiten' : 'Termin', `<div class="tf">
    <section><div class="tz-kopf"><h3>Wo</h3>${anleitungA('bedienung-termine')}</div><div class="feld breit"><span>Objekt${optMarke('leer: eigener Termin ohne Kunde')}</span>${wahlFeld('te-objekt', 'objekt', st.objekt, { leer: eigen0 ? 'eigener Termin' : 'ohne Objekt' })}</div><div id="te-anlagen"></div></section>
    <section id="te-was"></section>
    <section id="te-eigen"><div class="raster">${felder([['titel', 'Titel', 'text', { stern: true, max: 120 }], ['art', 'Art', 'wahl', { stern: true, werte: F.terminArten('eigen') }]], w, 'te-')}</div></section>
    <section><h3>Wer und wann</h3><div class="raster tz-zeit">${technikerFeld(w.techniker, { id: 'te-techniker', werte: F.techniker(), pflicht: !F.darfTermin({ techniker: '', auftrag: vor.auftrag || t?.auftrag || '' }) })}${T.zeitHtml}</div>${T.planHtml}<div id="te-dazu" role="status"></div>${T.folgeHtml}${wdhTeil}</section>
    <div class="raster tz-ende">${felder([['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 2000, optional: 'optional, im Auftrag nicht sichtbar' }]], w, 'te-')}</div></div>`, {
    knoepfe: `${t ? `<button class="b gefahr" value="weg">${t.serie ? 'Absagen' : 'Löschen'}</button>` : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: async d => {
      pflicht(d); const x = lesen(d), Z = T.werte(d), z = Z.felder;
      const felderT = { ...arbeitsfelder(d, z), ...z, techniker: technikerLesen(d) || '', notiz: x.notiz || '' };
      if (!F.darfTermin(felderT) || (t && !F.darfTermin(t))) throw new Error(KEIN_RECHT);
      bestaetigen(d, mitUmziehen(z));
      if (t) {
        const f = TZ.geaendert(t, felderT);
        if (!t.serie) { id = TZ.terminSpeichern(t, felderT, Z.folgen); return 'ok'; }
        const ohneHaken = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'erledigt').map(([k, v]) => [k, k.startsWith('vk_') && v ? { ...v, erledigt: false } : v])), basis = { ...ohneHaken(t), ...ohneHaken(AR.arbeitenVon(t).length && t.anlage ? AR.felderAus(t, { arbeiten: AR.arbeitenVon(t) }) : {}) }; basis.jahr ||= jahrVon(t.datum);
        if (!Object.keys(TZ.geaendert(basis, ohneHaken(felderT))).length) { if (Object.keys(f).length) speichere('termin', t.id, f); id = t.id; return 'ok'; }   // nur „erledigt“ geändert: ohne Rückfrage, nur dieser Termin
        const wahl = await dialog('Serientermin ändern', '<p>Nur diesen Termin ändern oder diesen und alle folgenden der Serie?</p>', { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button><button class="b" value="einzeln">Nur dieser Termin</button><button class="b primaer" value="folgende">Dieser und alle folgenden</button>' });
        if (!wahl) return false;
        if (wahl === 'einzeln') { speichere('termin', t.id, { ...f, ausnahme: true }); id = t.id; return 'ok'; }
        id = serieAbHier(t, ohneNull(felderT)); return 'ok';
      }
      if (!x.wdh) { id = TZ.terminSpeichern(null, { ...felderT, erledigt: false }, Z.folgen); return 'ok'; }
      const neu = ohneNull(felderT), regel = regelLesen(d, x.wdh), daten = SE.vorkommen(regel, neu.datum), sid = speichere('terminserie', null, { ...serienKopf(neu), ab: neu.datum, regel });
      for (const dt of daten) speichere('termin', null, { ...amDatum(neu, dt), serie: sid, serieDatum: dt, erledigt: false });
      id = sid; toast(`${daten.length} Termine angelegt.`); return 'ok';
    } }, d => {
    d.addEventListener('change', e => geaendert(d, e.target));
    d.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'te-mehr') { st.karten.push(karte({ q: quartalZu($('#te-datum', d).value) || quartalZu(heute()) })); zeichnen(d); $(`#te-${st.karten.length - 1}-art`, d).focus(); nachziehen(d); }
      else if (b.matches('.tf-weg')) { st.karten.splice(+b.closest('.tf-karte').dataset.i, 1); zeichnen(d); nachziehen(d); $('#te-mehr', d)?.focus(); }
      else if (b.dataset.dazu) { weiter = b.dataset.dazu; d._fertig('dazu'); }
    });
    T.start(d); zeichnen(d);
    $('#te-wdh', d)?.addEventListener('change', e => { $('#te-serie', d).hidden = !e.target.value; $('#te-n', d).closest('label').hidden = e.target.value !== 'nwochen'; });
  });
  if (ok === 'dazu') return terminDialog(hol(weiter), { aus: vor.aus || vor.auftrag, dazu: eigene().filter(k => k.art).map(k => ({ art: k.art, anlagen: anlagenDer(k), auftrag: k.auftrag, vorgang: k.vorgang, q: k.q })) });
  if (ok === 'weg' && t) { await loeschen(t); return null; }
  if (ok && id && !t?.serie && !hol(id)?.regel) toast('Termin gespeichert.');
  return ok ? id : null;
}
/** Löschen bzw. absagen; hängt eine Arbeit an einer nicht freigegebenen Anlage daran, gehen nur die eigenen heraus */
async function loeschen(t) {
  const L = AR.arbeitenVon(t), fremd = L.some(a => a.fremd), G = AR.gruppen(t).filter(g => !g.fremd);
  if (fremd) {
    if (await frage('Arbeiten entfernen', 'Am Termin hängt eine Arbeit an einer Anlage, die dir nicht freigegeben ist. Entfernt werden nur die übrigen Arbeiten, der Termin bleibt.', 'Entfernen')) speichere('termin', t.id, AR.loesen(t, { ids: L.filter(a => !a.fremd).map(a => a.id) }));
    return;
  }
  const alles = G.length > 1 ? ` Damit entfallen: ${G.map(g => g.art).join(', ')}.` : '';
  if (!await frage(t.serie ? 'Termin absagen' : 'Termin löschen', t.serie ? 'Diesen Termin der Serie absagen? Die übrigen Termine bleiben.' : `Diesen Termin löschen?${alles}`, t.serie ? 'Absagen' : 'Löschen')) return;
  if (t.serie && hol(t.serie)) speichere('terminserie', t.serie, { [SE.auslassFeld(t.serieDatum || t.datum)]: true });
  loesche(t.id); toast(t.serie ? 'Termin abgesagt.' : 'Termin gelöscht.');
}
const ohneNull = f => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null));
/** Vorkommen einer Serie: Quartal einer Prüfung nach seinem Datum */
function amDatum(f, dt) {
  const mit = x => (F.terminMitQuartal(x.art) ? { ...x, jahr: jahrVon(dt), quartal: quartalVon(dt) } : x);
  return { ...mit(f), jahr: jahrVon(dt), ...Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('vk_')).map(([k, v]) => [k, { ...mit(v), erledigt: false }])), datum: dt };
}
const serienKopf = f => ({ objekt: f.objekt || '', auftrag: f.auftrag || '', vorgang: f.vorgang || '', anlage: f.anlage || '', zweck: f.art, zeit: f.zeit || '', bis: f.bis || '', techniker: f.techniker, notiz: f.notiz });
function regelLesen(d, art) {
  const tage = $$('#te-tage input:checked', d).map(i => +i.value), endeArt = $('input[name=te-ende]:checked', d)?.value;
  return { art, ...(tage.length ? { tage } : {}), ...(art === 'nwochen' ? { n: +$('#te-n', d).value } : {}), ende: endeArt === 'datum' ? { datum: $('#te-endedatum', d).value } : { anzahl: +$('#te-anzahl', d).value } };
}
/** „Dieser und alle folgenden“: Serie ab dem Datum dieses Vorkommens teilen; die neuen Werte gelten für die folgenden Vorkommen */
function serieAbHier(t, f) {
  const s = hol(t.serie); if (!s) { speichere('termin', t.id, { ...f, ausnahme: true }); return t.id; }
  const ab = t.serieDatum || t.datum, neuAb = f.datum !== t.datum ? f.datum : null;
  const r = SE.serieTeilen(s, liste('termin', x => x.serie === s.id), ab, null, SE.ausgelassen(s), { neuAb, ohne: t.id });
  speichere('terminserie', s.id, { regel: r.alteSerie.regel });
  const nid = speichere('terminserie', null, { ...r.neueSerie, ...serienKopf(f), ...Object.fromEntries(r.auslassen.map(x => [SE.auslassFeld(x), true])) });
  for (const x of r.loeschen) loesche(x);
  for (const u of r.umhaengen) speichere('termin', u.id, { serie: nid, serieDatum: u.serieDatum });   // erledigte und einzeln geänderte bleiben, gehören jetzt zur neuen Serie
  for (const dt of r.anlegen) speichere('termin', null, { ...amDatum(f, dt), serie: nid, serieDatum: dt, erledigt: false });
  return nid;
}

/** Vorhandenen Termin mit einem Auftrag verknüpfen: offene Termine beim selben Objekt, in denen er noch nicht steht → Kennung oder null */
export function verknuepfbar(au) {
  const O = new Set(F.auftragAnlagen(au).map(a => hol(a)?.objekt).filter(Boolean));
  return liste('termin', t => !t.erledigt && !t.serie && O.has(TZ.terminObjekt(t)) && !AR.auftraegeVon(t).includes(au.id) && F.darfTermin(t) && (!t.datum || amTag(t, heute()) || t.datum > heute())).sort((x, y) => String(x.datum || '9').localeCompare(String(y.datum || '9')));
}
export async function terminVerknuepfen(au) {
  const L = verknuepfbar(au);
  const r = await dialog('Termin verknüpfen', L.length ? `<p class="mut">Offene Termine beim selben Objekt</p><div class="sw-liste">${L.map(t => `<button class="sw-treffer" value="${esc(t.id)}"><b>${esc(TZ.terminZeit(t) || 'ohne Datum')}</b><small>${esc([artText(t), AR.anlagenVon(t).map(name).join(', '), F.terminTechnikerText(t)].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>`
    : '<p class="leer">Beim Objekt dieses Auftrags steht kein weiterer offener Termin.</p>', { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button>' }, d => d.classList.add('sw-dialog'));
  const t = r && hol(r); if (!t) return null;
  const o = TZ.terminObjekt(t), art = VB.terminZweck(schritte(au.id)[0]?.art, F.terminArten('anlage')) || AR.arbeitenVon(t).find(a => !a.auftrag && !a.erledigt && !F.terminMitQuartal(a.art))?.art || 'Sonstiges';
  return terminDialog(t, { aus: au.id, dazu: [{ art, auftrag: au.id, anlagen: F.auftragAnlagen(au).filter(a => hol(a)?.objekt === o) }] });
}
/** Verknüpfung mit dem Auftrag lösen: Der Termin bleibt mit seinen übrigen Arbeiten; war es die letzte, entscheidet der Mensch → true, wenn geändert */
export async function terminLoesen(t, auId) {
  const f = AR.loesen(t, { auftrag: auId });
  if (f) { speichere('termin', t.id, f); toast('Verknüpfung gelöst. Der Termin bleibt im Kalender.'); return true; }
  const r = await dialog('Verknüpfung lösen', `<p>Am Termin ${esc(TZ.terminZeit(t) || 'ohne Datum')} hängt sonst nichts.</p>`, { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button><button class="b gefahr" value="weg">Termin löschen</button><button class="b primaer" value="behalten">Ohne Auftrag behalten</button>' });
  if (r === 'behalten') { speichere('termin', t.id, AR.umhaengen(t, auId)); toast('Der Termin bleibt ohne Auftrag im Kalender.'); return true; }
  if (r === 'weg') { if (t.serie && hol(t.serie)) speichere('terminserie', t.serie, { [SE.auslassFeld(t.serieDatum || t.datum)]: true }); loesche(t.id); toast('Termin gelöscht.'); return true; }
  return false;
}
