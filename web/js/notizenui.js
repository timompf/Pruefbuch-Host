// BMA Servicebuch – Notizen und Bemerkungen in jedem Schritt eines Vorgangs (29.12.2026, Entwurf docs/superpowers/specs/2026-12-29-notizen-schritte-design.md).
// „Nur für mich“ = eigene Datensätze (Art eigennotiz), die der Server nur dem eigenen Konto gibt. „Bemerkung“ = Feld no_<id> am Vorgang bzw. Auftrag,
// für alle Kollegen sichtbar; mit dem Haken „ins Protokoll“ steht sie im Protokoll des Schritts.
// Bausteine: knopf() für den Kopf, karte() für Abschnitte, abschlussKarte() vor dem Abschließen. quelle = 'einsatz' | 'pruefung' | 'auftrag'.
import { A, esc, de, jetztIso, uid, frage, dialog, toast } from './kern.js';
import { S, hol, liste, listeVon, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as NO from './notizen.js';

let WAHL = 'eigen';                 // zuletzt gewählte Art im Fenster (bis zum Neuladen)
const ENTWURF = new Map();          // angefangener Text je Vorgang und Karte: bleibt beim Schließen des Fensters und beim Neuzeichnen stehen
const offen = (quelle, v) => !!v && (quelle === 'auftrag' ? !F.auftragFertig(v) : v.status !== 'abgeschlossen' && v.status !== 'abgebrochen');
const darfBem = (quelle, id) => F.darf(1) && offen(quelle, hol(id));
const schritte = id => PH.phasenDesAuftrags(id, [...listeVon('einsatz', 'auftrag', id).map(x => ({ ...x, quelle: 'einsatz' })), ...listeVon('pruefung', 'auftrag', id).map(x => ({ ...x, quelle: 'pruefung' }))]);
/** Notizen „nur für mich“; am Auftrag auch die seiner Schritte und die eines zugeordneten internen Auftrags, je mit Herkunft (wo) */
function eigene(quelle, id) {
  const N = quelle === 'auftrag' ? Object.fromEntries(schritte(id).map(p => [p.id, PH.reiterName(p)])) : {};
  const B = [id, ...Object.keys(N), ...(quelle === 'auftrag' ? liste('auftrag', x => x.zusammengefuehrt === id).map(x => x.id) : [])];
  return NO.eigeneVon(liste('eigennotiz'), S.benutzer?.id, B).map(n => ({ ...n, wo: [N[n.bezug], n.ab].filter(Boolean).join(' · ') }));
}
/** Bemerkungen; am Auftrag auch die seiner Schritte, je mit Herkunft (wo) und Datensatz (q, bezug), an dem sie hängen */
const bemerkungen = (quelle, id) => quelle !== 'auftrag' ? NO.notizenAusPruefung(hol(id)).map(n => ({ ...n, q: quelle, bezug: id }))
  : [{ quelle, id, name: '' }, ...schritte(id).map(p => ({ ...p, name: PH.reiterName(p) }))].flatMap(p => NO.notizenAusPruefung(hol(p.id)).map(n => ({ ...n, q: p.quelle, bezug: p.id, wo: [p.name, n.ab].filter(Boolean).join(' · ') })))
    .sort((a, b) => String(a.ts).localeCompare(String(b.ts)));

const angaben = n => [n.wo ?? n.ab, n.von, de(n.ts), n.bearb ? 'geändert' + (n.bearbVon ? ' von ' + n.bearbVon : '') : ''].filter(Boolean).map(esc).join(' · ');
const kennung = n => `data-n="${esc(n.id)}"${n.q ? ` data-bq="${esc(n.q)}" data-bid="${esc(n.bezug)}"` : ''}`;
const knoepfe = (n, art) => `<div class="knopfreihe"><button type="button" class="b mini" data-a="nzBearb" ${kennung(n)} data-art="${art}">Bearbeiten</button><button type="button" class="b mini" data-a="nzWeg" ${kennung(n)} data-art="${art}">Löschen</button></div>`;
const leer = t => `<p class="mut klein">${t}</p>`;
function eigeneHtml(quelle, id) {
  const L = eigene(quelle, id);
  return L.length ? `<ul class="nz-liste">${L.map(n => `<li data-notiz="${esc(n.id)}"><div><p>${esc(n.text)}</p><small class="mut">${angaben(n)}</small></div>${F.darf(1) ? knoepfe(n, 'eigen') : ''}</li>`).join('')}</ul>` : leer('Noch keine eigenen Notizen.');
}
function bemHtml(quelle, id, nurHaken = false) {
  const L = bemerkungen(quelle, id).filter(n => !nurHaken || n.art !== 'todo');
  return L.length ? `<ul class="nz-liste">${L.map(n => { const ed = darfBem(n.q, n.bezug), prot = NO.hatProtokoll(n.q, hol(n.bezug)); return `<li data-notiz="${esc(n.id)}"><div><p>${esc(n.text)}</p><small class="mut">${angaben(n)}</small>
    ${n.art === 'todo' ? `<label class="check"><input type="checkbox" data-c="nzTodo" ${kennung(n)} ${n.erledigt ? 'checked' : ''} ${ed ? '' : 'disabled'}> To-do erledigt</label>`
      : prot ? `<label class="check"><input type="checkbox" data-c="nzProt" ${kennung(n)} ${n.art === 'protokoll' ? 'checked' : ''} ${ed ? '' : 'disabled'}> ins Protokoll</label>` : ''}</div>${ed && !nurHaken ? knoepfe(n, 'bem') : ''}</li>`; }).join('')}</ul>` : leer('Noch keine Bemerkungen.');
}
function listen({ q, id, zeige }) {
  if (zeige === 'eigen') return eigeneHtml(q, id);
  if (zeige === 'bem') return bemHtml(q, id);
  if (zeige === 'abschluss') return bemHtml(q, id, true);
  return `<h4>Nur für mich <small class="mut">${eigene(q, id).length}</small></h4>${eigeneHtml(q, id)}<h4>Bemerkungen <small class="mut">${bemerkungen(q, id).length}</small></h4>${bemHtml(q, id)}`;
}
const HILFE = {
  eigen: () => 'Siehst nur du, auf allen deinen Geräten. Kommt nie in ein Protokoll.',
  bem: (q, v) => NO.hatProtokoll(q, v) ? 'Sehen alle Kollegen. Ins Protokoll kommt sie nur mit Haken; den kannst du bis zum Abschließen setzen.' : 'Sehen alle Kollegen.',
  todo: () => 'Sehen alle Kollegen. Offene To-dos erscheinen vor dem Abschließen als Erinnerung.',
};
const FERTIG = 'Der Schritt ist fertig: nur noch Notizen für dich.';
const NAMEN = { eigen: 'Nur für mich', bem: 'Bemerkung', todo: 'To-do' };
/** Arten, die man hier eintragen kann (To-do nur an Prüfungen ohne Auftrag – sonst gibt es dafür „Aufgaben“) */
function arten(q, id, zeige) {
  if (!F.darf(1)) return [];
  const b = darfBem(q, id), A_ = [];
  if (zeige !== 'bem') A_.push('eigen');
  if (zeige !== 'eigen' && b) { A_.push('bem'); if (q === 'pruefung' && !hol(id).auftrag) A_.push('todo'); }
  return A_;
}
/** Auf der Seite „Notizen“ des Auftrags: wozu der Eintrag gehört – Auftrag oder einer seiner Schritte */
function zielWahl(q, id, ziel) {
  const P = q === 'auftrag' ? schritte(id) : []; if (!P.length) return '';
  const o = (qu, i, t) => `<option value="${esc(qu + ':' + i)}" ${i === (ziel || id) ? 'selected' : ''}>${esc(t)}</option>`;
  return `<label class="feld-inline nz-ziel">Gehört zu <select data-c="nzZiel">${o('auftrag', id, 'Auftrag')}${P.map(p => o(p.quelle, p.id, PH.reiterName(p))).join('')}</select></label>`;
}
/** Datensatz, an dem ein neuer Eintrag gespeichert wird: die Auswahl „Gehört zu“, sonst der Vorgang der Karte */
const zielVon = o => { const s = o.el.querySelector('.nz-ziel select'); if (!s) return o; const i = s.value.indexOf(':'); return { ...o, q: s.value.slice(0, i), id: s.value.slice(i + 1) }; };
function eingabe(q, id, zeige, ziel = '', mitZiel = false) {
  const L = arten(q, id, zeige); if (!L.length) return '';
  const zq = (ziel && schritte(id).find(p => p.id === ziel)?.quelle) || q, zid = zq === q ? id : ziel, zu = mitZiel && !darfBem(zq, zid);      // vorgewählter Schritt schon fertig: nur noch „Nur für mich“
  const w = L.includes(WAHL) && !(zu && WAHL === 'bem') ? WAHL : L[0];
  return `<div class="nz-neu">${mitZiel ? zielWahl(q, id, ziel) : ''}${L.length > 1 ? `<div class="nz-wahl" role="radiogroup" aria-label="Art des Eintrags">${L.map(k => `<label><input type="radio" name="nz-art" value="${k}" data-c="nzArt" ${k === w ? 'checked' : ''} ${zu && k === 'bem' ? 'disabled' : ''}><span>${NAMEN[k]}</span></label>`).join('')}</div>` : ''}
    <textarea class="nz-text" data-i="nzEntwurf" rows="2" maxlength="${NO.TEXT_MAX}" aria-label="${L.length > 1 ? 'Text' : NAMEN[w] === 'Bemerkung' ? 'Bemerkung' : 'Notiz nur für mich'}" placeholder="Text eingeben …">${esc(ENTWURF.get(id + '|' + zeige) || '')}</textarea>
    <div class="nz-fuss"><small class="mut nz-hilfe">${zu ? FERTIG : HILFE[w](zq, hol(zid))}</small><button type="button" class="b primaer" data-a="nzNeu">Eintragen</button></div></div>`;
}
const huelle = (q, id, zeige, ab, inhalt, klasse = '', eid = '') => `<div class="nz ${klasse}" ${eid ? `id="${eid}"` : ''} data-q="${esc(q)}" data-id="${esc(id)}" data-zeige="${zeige}" data-ab="${esc(ab || '')}">${inhalt}</div>`;

/** Karte für einen Abschnitt; zeige: 'eigen' | 'bem' | 'alle' */
export function karte(q, id, zeige, { eid = '', titel, ab = '', mitZiel = false, ziel = '' } = {}) {
  const zu = zeige !== 'eigen' && !darfBem(q, id) && F.darf(1) ? leer('Abgeschlossen: Bemerkungen lassen sich nicht mehr ändern.') : '';
  return huelle(q, id, zeige, ab, `<h3>${esc(titel || { eigen: 'Notizen nur für mich', bem: 'Bemerkungen', alle: 'Notizen und Bemerkungen' }[zeige])}</h3>${eingabe(q, id, zeige, ziel, mitZiel)}${zu}<div class="nz-listen">${listen({ q, id, zeige })}</div>`, 'karte', eid);
}
/** Vor dem Abschließen: je Bemerkung ein Haken „ins Protokoll“ */
export function abschlussKarte(q, id) {
  if (!NO.hatProtokoll(q, hol(id))) return '';
  return huelle(q, id, 'abschluss', 'Abschluss', `<div class="titelzeile"><h3>Bemerkungen fürs Protokoll</h3>${darfBem(q, id) ? '<button type="button" class="b klein" data-a="nzAuf" data-art="bem">＋ Bemerkung</button>' : ''}</div>
    <p class="mut klein">Nur angehakte Bemerkungen stehen im Protokoll.</p><div class="nz-listen">${listen({ q, id, zeige: 'abschluss' })}</div>`, 'karte', 'nz-abschluss');
}
/** Anzahl der Einträge (Knopf im Kopf, Punkt „Notizen“ in der Leiste) */
export const zahl = (q, id) => eigene(q, id).length + bemerkungen(q, id).length;
const knopfInhalt = n => `Notizen${n ? ` <span class="nz-zahl">${n}</span>` : ''}`;
/** Knopf im Kopf eines Schritts bzw. in der Titelzeile des Auftrags; ab = Name des Abschnitts, in dem man gerade ist */
export function knopf(q, id, ab = '') {
  if (!hol(id)) return '';
  const n = zahl(q, id); if (!n && !F.darf(1)) return '';
  return `<button type="button" class="b nz-knopf" data-a="nzAuf" data-q="${esc(q)}" data-id="${esc(id)}" data-ab="${esc(ab)}" title="Notizen nur für mich und Bemerkungen ${q === 'auftrag' ? 'zum Auftrag' : 'zu diesem Schritt'}">${knopfInhalt(n)}</button>`;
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
const eigenHol = nid => { const n = hol(nid); return n && n.konto === S.benutzer?.id ? n : null; };

A.nzAuf = el => {
  const o = ort(el); if (!hol(o.id)) return;
  if (el.dataset.art) WAHL = el.dataset.art;
  const zu = F.darf(1) && !darfBem(o.q, o.id) ? leer(`${o.q === 'auftrag' ? 'Der Auftrag' : 'Der Schritt'} ist abgeschlossen: Bemerkungen lassen sich nicht mehr ändern, eigene Notizen schon.`) : '';
  dialog(o.q === 'auftrag' ? 'Notizen zum Auftrag' : 'Notizen zum Schritt', huelle(o.q, o.id, 'alle', o.ab, `${eingabe(o.q, o.id, 'alle')}${zu}<div class="nz-listen">${listen({ q: o.q, id: o.id, zeige: 'alle' })}</div>`),
    { knoepfe: '<button type="button" class="b" data-zu>Schließen</button>' });
};
A.nzArt = el => { WAHL = el.value; const o = ort(el), z = zielVon(o); o.el.querySelector('.nz-hilfe').textContent = HILFE[el.value](z.q, hol(z.id)); };
A.nzZiel = el => { const o = ort(el), z = zielVon(o), b = o.el.querySelector('[name="nz-art"][value="bem"]'); if (b) { b.disabled = !darfBem(z.q, z.id); if (b.disabled && b.checked) o.el.querySelector('[name="nz-art"][value="eigen"]').checked = true; }
  o.el.querySelector('.nz-hilfe').textContent = b?.disabled ? FERTIG : HILFE[wahlVon(o)](z.q, hol(z.id)); };
A.nzEntwurf = el => { const o = ort(el), k = o.id + '|' + o.el.dataset.zeige; if (el.value.trim()) ENTWURF.set(k, el.value); else ENTWURF.delete(k); };
A.nzNeu = el => {
  const karte_ = ort(el), o = zielVon(karte_), feld = o.el.querySelector('.nz-text'), text = feld.value.trim(), art = wahlVon(o), v = hol(o.id);
  if (!text) { feld.focus(); return; }
  if (art === 'eigen') speichere('eigennotiz', null, NO.eigenFelder({ konto: S.benutzer.id, bezug: o.id, bezugArt: o.q, anlage: v.anlage, text, ab: o.ab, ts: jetztIso() }));
  else {
    if (!darfBem(o.q, o.id)) { toast('Der Schritt ist inzwischen abgeschlossen.', 'fehler'); return; }
    const f = NO.notizFelder(art === 'todo' ? 'todo' : 'frei', text, jetztIso(), uid()), k = Object.keys(f)[0];
    speichere(o.q, o.id, { [k]: { ...f[k], von: S.benutzer.name, ...(o.ab ? { ab: o.ab } : {}) } });
  }
  feld.value = ''; ENTWURF.delete(karte_.id + '|' + o.el.dataset.zeige); auffrischen(); feld.focus();
};
/** Vorgang, an dem die Bemerkung dieses Knopfs hängt (auf der Seite des Auftrags auch einer seiner Schritte) */
const bezugVon = el => { const o = ort(el); return el.dataset.bid ? { ...o, q: el.dataset.bq, id: el.dataset.bid } : o; };
/** Bemerkung ändern: aend(n) → neuer Eintrag */
function bemSetzen(el, aend) {
  const o = bezugVon(el), k = 'no_' + el.dataset.n, n = hol(o.id)?.[k]; if (!n || !darfBem(o.q, o.id)) return;
  speichere(o.q, o.id, { [k]: aend(n) }); auffrischen();
}
A.nzProt = el => bemSetzen(el, n => NO.mitProtokoll(n, el.checked));
A.nzTodo = el => bemSetzen(el, n => ({ ...n, erledigt: el.checked, erledigtTs: el.checked ? jetztIso() : '' }));
A.nzBearb = async el => {
  const o = bezugVon(el), eigen = el.dataset.art === 'eigen', n = eigen ? eigenHol(el.dataset.n) : hol(o.id)?.['no_' + el.dataset.n]; if (!n) return;
  const text = await dialog(eigen ? 'Notiz bearbeiten' : 'Bemerkung bearbeiten', `<label class="feld breit"><span>Text</span><textarea id="nz-text" rows="5" maxlength="${NO.TEXT_MAX}">${esc(n.text)}</textarea></label>`,
    { beiOk: d => { const t = d.querySelector('#nz-text').value.trim(); if (!t) throw new Error('Bitte einen Text eingeben.'); return t; } });
  if (!text || text === n.text) return;
  if (eigen) { const x = NO.mitText(n, text, jetztIso()); speichere('eigennotiz', n.id, { text: x.text, bearb: x.bearb }); auffrischen(); }
  else bemSetzen(el, x => NO.mitText(x, text, jetztIso(), S.benutzer.name));
};
A.nzWeg = async el => {
  const eigen = el.dataset.art === 'eigen';
  if (!await frage(eigen ? 'Notiz löschen' : 'Bemerkung löschen', eigen ? 'Diese Notiz löschen?' : 'Diese Bemerkung für alle löschen?', 'Löschen')) return;
  if (eigen) { if (eigenHol(el.dataset.n)) loesche(el.dataset.n); auffrischen(); }
  else bemSetzen(el, n => ({ ...n, weg: true }));
};
