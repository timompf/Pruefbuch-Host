// BMA Servicebuch – Notizen und Bemerkungen in jedem Schritt eines Vorgangs (29.12.2026, Entwurf docs/superpowers/specs/2026-12-29-notizen-schritte-design.md).
// „Intern“ (29.12.2026, Vorgabe): für alle Kollegen, die den Auftrag sehen, nie im Protokoll. Gespeichert als Feld no_<id> am Auftrag (schritt = Vorgang, zu dem sie
// gehört) – so gilt dieselbe Sicht wie für den Auftrag, und der Eintrag bleibt nach dem Abschluss des Schritts änderbar. Vorgänge ohne Auftrag tragen sie selbst.
// „Bemerkung“ = Feld no_<id> am Vorgang bzw. Auftrag; mit dem Haken „ins Protokoll“ steht sie im Protokoll des Schritts.
// Bausteine: knopf() für den Kopf, karte() für Abschnitte, abschlussKarte() vor dem Abschließen. quelle = 'einsatz' | 'pruefung' | 'auftrag'.
import { A, esc, de, jetztIso, uid, frage, dialog, toast } from './kern.js';
import { S, hol, listeVon, speichere } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as NO from './notizen.js';
import { PAPIERKORB } from './loeschknopf.js';

let WAHL = 'intern';                // zuletzt gewählte Art im Fenster (bis zum Neuladen)
const ENTWURF = new Map();          // angefangener Text je Vorgang und Karte: bleibt beim Schließen des Fensters und beim Neuzeichnen stehen
const offen = (quelle, v) => !!v && (quelle === 'auftrag' ? !F.auftragFertig(v) : v.status !== 'abgeschlossen' && v.status !== 'abgebrochen');
const darfBem = (quelle, id) => F.darf(1) && offen(quelle, hol(id));
const schritte = id => PH.phasenDesAuftrags(id, [...listeVon('einsatz', 'auftrag', id).map(x => ({ ...x, quelle: 'einsatz' })), ...listeVon('pruefung', 'auftrag', id).map(x => ({ ...x, quelle: 'pruefung' }))], F.anlagenKennung(id));
/** Datensatz, an dem interne Notizen zu diesem Vorgang stehen: sein Auftrag, ohne Auftrag der Vorgang selbst → { q, id, schritt } */
const internOrt = (q, id) => { const au = q === 'auftrag' ? null : hol(hol(id)?.auftrag); return au ? { q: 'auftrag', id: au.id, schritt: id } : { q, id, schritt: '' }; };
/** Interne Notizen bleiben am Auftrag immer änderbar; ein Vorgang ohne Auftrag ist nach dem Abschluss gesperrt */
const darfIntern = (q, id) => { const o = internOrt(q, id); return F.darf(1) && (o.q === 'auftrag' ? !!hol(o.id) : offen(o.q, hol(o.id))); };
const nachZeit = L => L.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
/** Notizen „Intern“; am Auftrag auch die seiner Schritte, je mit Herkunft (wo) und Datensatz (q, bezug), an dem sie hängen */
function interne(quelle, id) {
  const an = (q, i, schritt, name) => NO.interneVon(hol(i), schritt).map(n => ({ ...n, q, bezug: i, wo: [name(n), n.ab].filter(Boolean).join(' · ') }));
  if (quelle !== 'auftrag') { const o = internOrt(quelle, id); return nachZeit([...an(quelle, id, null, () => ''), ...(o.q === 'auftrag' ? an('auftrag', o.id, id, () => '') : [])]); }
  const P = schritte(id), N = Object.fromEntries(P.map(p => [p.id, PH.listenName(p)]));
  return nachZeit([...an('auftrag', id, null, n => N[n.schritt]), ...P.flatMap(p => an(p.quelle, p.id, null, () => N[p.id]))]);
}
/** Bemerkungen; am Auftrag auch die seiner Schritte, je mit Herkunft (wo) und Datensatz (q, bezug), an dem sie hängen */
const bemVon = id => NO.notizenAusPruefung(hol(id)).filter(n => n.art !== 'intern');
const bemerkungen = (quelle, id) => quelle !== 'auftrag' ? bemVon(id).map(n => ({ ...n, q: quelle, bezug: id }))
  : nachZeit([{ quelle, id, name: '' }, ...schritte(id).map(p => ({ ...p, name: PH.listenName(p) }))].flatMap(p => bemVon(p.id).map(n => ({ ...n, q: p.quelle, bezug: p.id, wo: [p.name, n.ab].filter(Boolean).join(' · ') }))));

const angaben = n => [n.wo ?? n.ab, n.von, de(n.ts), n.bearb ? 'geändert' + (n.bearbVon ? ' von ' + n.bearbVon : '') : ''].filter(Boolean).map(esc).join(' · ');
const kennung = n => `data-n="${esc(n.id)}"${n.q ? ` data-bq="${esc(n.q)}" data-bid="${esc(n.bezug)}"` : ''}`;
const knoepfe = (n, art) => `<div class="knopfreihe"><button type="button" class="b mini" data-a="nzBearb" ${kennung(n)} data-art="${art}">Bearbeiten</button><button type="button" class="b loesch" data-a="nzWeg" ${kennung(n)} data-art="${art}" aria-label="Notiz löschen" title="Notiz löschen">${PAPIERKORB}</button></div>`;
const leer = t => `<p class="mut klein">${t}</p>`;
function internHtml(quelle, id) {
  const L = interne(quelle, id);
  return L.length ? `<ul class="nz-liste">${L.map(n => `<li data-notiz="${esc(n.id)}"><div><p>${esc(n.text)}</p><small class="mut">${angaben(n)}</small></div>${darfIntern(n.q, n.bezug) ? knoepfe(n, 'intern') : ''}</li>`).join('')}</ul>` : leer('Noch keine internen Notizen.');
}
function bemHtml(quelle, id, nurHaken = false) {
  const L = bemerkungen(quelle, id).filter(n => !nurHaken || n.art !== 'todo');
  return L.length ? `<ul class="nz-liste">${L.map(n => { const ed = darfBem(n.q, n.bezug), prot = NO.hatProtokoll(n.q, hol(n.bezug)); return `<li data-notiz="${esc(n.id)}"><div><p>${esc(n.text)}</p><small class="mut">${angaben(n)}</small>
    ${n.art === 'todo' ? `<label class="check"><input type="checkbox" data-c="nzTodo" ${kennung(n)} ${n.erledigt ? 'checked' : ''} ${ed ? '' : 'disabled'}> To-do erledigt</label>`
      : prot ? `<label class="check"><input type="checkbox" data-c="nzProt" ${kennung(n)} ${n.art === 'protokoll' ? 'checked' : ''} ${ed ? '' : 'disabled'}> ins Protokoll</label>` : ''}</div>${ed && !nurHaken ? knoepfe(n, 'bem') : ''}</li>`; }).join('')}</ul>` : leer('Noch keine Bemerkungen.');
}
function listen({ q, id, zeige }) {
  if (zeige === 'intern') return internHtml(q, id);
  if (zeige === 'bem') return bemHtml(q, id);
  if (zeige === 'abschluss') return bemHtml(q, id, true);
  return `<h4 aria-level="3">Intern <small class="mut">${interne(q, id).length}</small></h4>${internHtml(q, id)}<h4 aria-level="3">Bemerkungen <small class="mut">${bemerkungen(q, id).length}</small></h4>${bemHtml(q, id)}`;
}
const HILFE = {
  intern: () => 'Sehen alle Kollegen im Auftrag. Kommt nie in ein Protokoll.',
  bem: (q, v) => NO.hatProtokoll(q, v) ? 'Sehen alle Kollegen. Ins Protokoll kommt sie nur mit Haken; den kannst du bis zum Abschließen setzen.' : 'Sehen alle Kollegen.',
  todo: () => 'Sehen alle Kollegen. Offene To-dos erscheinen vor dem Abschließen als Erinnerung.',
};
const FERTIG = 'Der Schritt ist fertig: nur noch interne Notizen.';
const NAMEN = { intern: 'Intern', bem: 'Bemerkung', todo: 'To-do' };
/** Arten, die man hier eintragen kann (To-do nur an Prüfungen ohne Auftrag – sonst gibt es dafür „Aufgaben“) */
function arten(q, id, zeige) {
  if (!F.darf(1)) return [];
  const b = darfBem(q, id), A_ = [];
  if (zeige !== 'bem' && darfIntern(q, id)) A_.push('intern');
  if (zeige !== 'intern' && b) { A_.push('bem'); if (q === 'pruefung' && !hol(id).auftrag) A_.push('todo'); }
  return A_;
}
/** Auf der Seite „Notizen“ des Auftrags: wozu der Eintrag gehört – Auftrag oder einer seiner Schritte */
function zielWahl(q, id, ziel) {
  const P = q === 'auftrag' ? schritte(id) : []; if (!P.length) return '';
  const o = (qu, i, t) => `<option value="${esc(qu + ':' + i)}" ${i === (ziel || id) ? 'selected' : ''}>${esc(t)}</option>`;
  return `<label class="feld-inline nz-ziel">Gehört zu <select data-c="nzZiel">${o('auftrag', id, 'Auftrag')}${P.map(p => o(p.quelle, p.id, PH.listenName(p))).join('')}</select></label>`;
}
/** Datensatz, an dem ein neuer Eintrag gespeichert wird: die Auswahl „Gehört zu“, sonst der Vorgang der Karte */
const zielVon = o => { const s = o.el.querySelector('.nz-ziel select'); if (!s) return o; const i = s.value.indexOf(':'); return { ...o, q: s.value.slice(0, i), id: s.value.slice(i + 1) }; };
function eingabe(q, id, zeige, ziel = '', mitZiel = false) {
  const L = arten(q, id, zeige); if (!L.length) return '';
  const zq = (ziel && schritte(id).find(p => p.id === ziel)?.quelle) || q, zid = zq === q ? id : ziel, zu = mitZiel && !darfBem(zq, zid);      // vorgewählter Schritt schon fertig: nur noch „Intern“
  const w = L.includes(WAHL) && !(zu && WAHL === 'bem') ? WAHL : L[0];
  return `<div class="nz-neu">${mitZiel ? zielWahl(q, id, ziel) : ''}${L.length > 1 ? `<div class="nz-wahl" role="radiogroup" aria-label="Art des Eintrags">${L.map(k => `<label><input type="radio" name="nz-art" value="${k}" data-c="nzArt" ${k === w ? 'checked' : ''} ${zu && k === 'bem' ? 'disabled' : ''}><span>${NAMEN[k]}</span></label>`).join('')}</div>` : ''}
    <textarea class="nz-text" data-i="nzEntwurf" rows="2" maxlength="${NO.TEXT_MAX}" aria-label="${L.length > 1 ? 'Text' : NAMEN[w] === 'Bemerkung' ? 'Bemerkung' : 'Interne Notiz'}" placeholder="Text eingeben …">${esc(ENTWURF.get(id + '|' + zeige) || '')}</textarea>
    <div class="nz-fuss"><small class="mut nz-hilfe">${zu ? FERTIG : HILFE[w](zq, hol(zid))}</small><button type="button" class="b primaer" data-a="nzNeu">Eintragen</button></div></div>`;
}
const huelle = (q, id, zeige, ab, inhalt, klasse = '', eid = '') => `<div class="nz ${klasse}" ${eid ? `id="${eid}"` : ''} data-q="${esc(q)}" data-id="${esc(id)}" data-zeige="${zeige}" data-ab="${esc(ab || '')}">${inhalt}</div>`;

/** Karte für einen Abschnitt; zeige: 'intern' | 'bem' | 'alle' */
export function karte(q, id, zeige, { eid = '', titel, ab = '', mitZiel = false, ziel = '', ebene = 3 } = {}) {
  const zu = zeige !== 'intern' && !darfBem(q, id) && F.darf(1) ? leer('Abgeschlossen: Bemerkungen lassen sich nicht mehr ändern.') : '';
  return huelle(q, id, zeige, ab, `<h${ebene}>${esc(titel || { intern: 'Interne Notizen', bem: 'Bemerkungen', alle: 'Notizen und Bemerkungen' }[zeige])}</h${ebene}>${eingabe(q, id, zeige, ziel, mitZiel)}${zu}<div class="nz-listen">${listen({ q, id, zeige })}</div>`, 'karte', eid);
}
/** Vor dem Abschließen: je Bemerkung ein Haken „ins Protokoll“ */
export function abschlussKarte(q, id) {
  if (!NO.hatProtokoll(q, hol(id))) return '';
  return huelle(q, id, 'abschluss', 'Abschluss', `<div class="titelzeile"><h3>Bemerkungen fürs Protokoll</h3>${darfBem(q, id) ? '<button type="button" class="b klein" data-a="nzAuf" data-art="bem">＋ Bemerkung</button>' : ''}</div>
    <p class="mut klein">Nur angehakte Bemerkungen stehen im Protokoll.</p><div class="nz-listen">${listen({ q, id, zeige: 'abschluss' })}</div>`, 'karte', 'nz-abschluss');
}
/** Anzahl der Einträge (Knopf im Kopf, Punkt „Notizen“ in der Leiste) */
export const zahl = (q, id) => interne(q, id).length + bemerkungen(q, id).length;
const knopfInhalt = n => `Notizen${n ? ` <span class="nz-zahl">${n}</span>` : ''}`;
/** Knopf im Kopf eines Schritts bzw. in der Titelzeile des Auftrags; ab = Name des Abschnitts, in dem man gerade ist */
export function knopf(q, id, ab = '') {
  if (!hol(id)) return '';
  const n = zahl(q, id); if (!n && !F.darf(1)) return '';
  return `<button type="button" class="b nz-knopf" data-a="nzAuf" data-q="${esc(q)}" data-id="${esc(id)}" data-ab="${esc(ab)}" title="Interne Notizen und Bemerkungen ${q === 'auftrag' ? 'zum Auftrag' : 'zu diesem Schritt'}">${knopfInhalt(n)}</button>`;
}

/** Listen und Zahlen auf der Seite und im Fenster nachführen, ohne neu zu zeichnen (angefangene Eingaben bleiben) */
function auffrischen() {
  for (const el of document.querySelectorAll('.nz')) { const l = el.querySelector('.nz-listen'); if (l && hol(el.dataset.id)) l.innerHTML = listen({ q: el.dataset.q, id: el.dataset.id, zeige: el.dataset.zeige }); }
  for (const b of document.querySelectorAll('.nz-knopf')) b.innerHTML = knopfInhalt(zahl(b.dataset.q, b.dataset.id));
  const nav = document.querySelector('#au-ablauf [data-reiter="notizen"]'), au = document.querySelector('#au-ablauf')?.dataset.au;
  if (nav && hol(au)) { const n = zahl('auftrag', au); nav.innerHTML = `Notizen${n ? ` <span class="nz-zahl">${n}</span>` : ''}`; }
}
const ort = el => { const n = el.closest('.nz') || el; return { el: n, q: n.dataset.q, id: n.dataset.id, ab: n.dataset.ab || '' }; };
const wahlVon = o => o.el.querySelector('[name="nz-art"]:checked')?.value || arten(o.q, o.id, o.el.dataset.zeige)[0];

A.nzAuf = el => {
  const o = ort(el); if (!hol(o.id)) return;
  if (el.dataset.art) WAHL = el.dataset.art;
  const zu = F.darf(1) && !darfBem(o.q, o.id) ? leer(`${o.q === 'auftrag' ? 'Der Auftrag' : 'Der Schritt'} ist abgeschlossen: Bemerkungen lassen sich nicht mehr ändern${darfIntern(o.q, o.id) ? ', interne Notizen schon' : ''}.`) : '';
  dialog(o.q === 'auftrag' ? 'Notizen zum Auftrag' : 'Notizen zum Schritt', huelle(o.q, o.id, 'alle', o.ab, `${eingabe(o.q, o.id, 'alle')}${zu}<div class="nz-listen">${listen({ q: o.q, id: o.id, zeige: 'alle' })}</div>`),
    { knoepfe: '<button type="button" class="b" data-zu>Schließen</button>' });
};
A.nzArt = el => { WAHL = el.value; const o = ort(el), z = zielVon(o); o.el.querySelector('.nz-hilfe').textContent = HILFE[el.value](z.q, hol(z.id)); };
A.nzZiel = el => { const o = ort(el), z = zielVon(o), b = o.el.querySelector('[name="nz-art"][value="bem"]'); if (b) { b.disabled = !darfBem(z.q, z.id); if (b.disabled && b.checked) o.el.querySelector('[name="nz-art"][value="intern"]').checked = true; }
  o.el.querySelector('.nz-hilfe').textContent = b?.disabled ? FERTIG : HILFE[wahlVon(o)](z.q, hol(z.id)); };
A.nzEntwurf = el => { const o = ort(el), k = o.id + '|' + o.el.dataset.zeige; if (el.value.trim()) ENTWURF.set(k, el.value); else ENTWURF.delete(k); };
const eintragen = (q, id, art, text, mehr) => { const f = NO.notizFelder(art, text, jetztIso(), uid()), k = Object.keys(f)[0]; speichere(q, id, { [k]: { ...f[k], von: S.benutzer.name, ...mehr } }); };
A.nzNeu = el => {
  const karte_ = ort(el), o = zielVon(karte_), feld = o.el.querySelector('.nz-text'), text = feld.value.trim(), art = wahlVon(o);
  if (!text) { feld.focus(); return; }
  if (art === 'intern') {
    if (!darfIntern(o.q, o.id)) { toast('Der Vorgang ist inzwischen abgeschlossen.', 'fehler'); return; }
    const z = internOrt(o.q, o.id); eintragen(z.q, z.id, 'intern', text, { ...(z.schritt ? { schritt: z.schritt } : {}), ...(o.ab ? { ab: o.ab } : {}) });
  } else {
    if (!darfBem(o.q, o.id)) { toast('Der Schritt ist inzwischen abgeschlossen.', 'fehler'); return; }
    eintragen(o.q, o.id, art === 'todo' ? 'todo' : 'frei', text, o.ab ? { ab: o.ab } : {});
  }
  feld.value = ''; ENTWURF.delete(karte_.id + '|' + o.el.dataset.zeige); auffrischen(); feld.focus();
};
/** Datensatz, an dem der Eintrag dieses Knopfs hängt (auf der Seite des Auftrags auch einer seiner Schritte) */
const bezugVon = el => { const o = ort(el); return el.dataset.bid ? { ...o, q: el.dataset.bq, id: el.dataset.bid } : o; };
/** Eintrag ändern: aend(n) → neuer Eintrag */
function eintragSetzen(el, aend) {
  const o = bezugVon(el), k = 'no_' + el.dataset.n, n = hol(o.id)?.[k]; if (!n || !(n.art === 'intern' ? darfIntern : darfBem)(o.q, o.id)) return;
  speichere(o.q, o.id, { [k]: aend(n) }); auffrischen();
}
A.nzProt = el => eintragSetzen(el, n => NO.mitProtokoll(n, el.checked));
A.nzTodo = el => eintragSetzen(el, n => ({ ...n, erledigt: el.checked, erledigtTs: el.checked ? jetztIso() : '' }));
A.nzBearb = async el => {
  const o = bezugVon(el), intern = el.dataset.art === 'intern', n = hol(o.id)?.['no_' + el.dataset.n]; if (!n) return;
  const text = await dialog(intern ? 'Notiz bearbeiten' : 'Bemerkung bearbeiten', `<label class="feld breit"><span>Text</span><textarea id="nz-text" rows="5" maxlength="${NO.TEXT_MAX}">${esc(n.text)}</textarea></label>`,
    { beiOk: d => { const t = d.querySelector('#nz-text').value.trim(); if (!t) throw new Error('Bitte einen Text eingeben.'); return t; } });
  if (!text || text === n.text) return;
  eintragSetzen(el, x => NO.mitText(x, text, jetztIso(), S.benutzer.name));
};
A.nzWeg = async el => {
  const was = el.dataset.art === 'intern' ? 'Notiz' : 'Bemerkung';
  if (!await frage(`${was} löschen`, `Diese ${was} für alle löschen?`, 'Löschen')) return;
  eintragSetzen(el, n => ({ ...n, weg: true }));
};
