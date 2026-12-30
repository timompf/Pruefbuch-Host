// BMA Servicebuch – Abschluss einer Inbetriebnahme beim Projektleiter anfragen (30.12.2026): Kasten im Bericht, Dialoge, Karten in „Mein Bereich“.
// Regeln: abschlussanfrage.js, am Server abschlussanfrage_regeln.
import { A, UI, esc, escz, de, heute, jetztIso, uid, dialog, toast, optMarke } from './kern.js';
import { S, hol, liste, speichere, istLokal } from './speicher.js';
import * as F from './fach.js';
import * as AF from './abschlussanfrage.js';
import * as PE from './personen.js';
import * as PH from './phasen.js';
import { schrittZeitBeenden, internerAuftragOeffnen } from './vorortui.js';

const ich = () => S.benutzer?.name || '';
const istMein = n => PE.istMein(n, PE.meineNamen(S.benutzer, liste('person'), F.technikerKonten()));
/** „30.12.2026, 15:40 Uhr“ */
const wann = z => { const [t, u] = de(z).split(' '); return t + (u ? `, ${u} Uhr` : ''); };
/** Bei wem steht die Anfrage dieser Inbetriebnahme? */
export function empfaengerVon(p) {
  const au = p.auftrag ? hol(p.auftrag) : null, KO = F.technikerKonten(), PP = liste('person');
  return AF.empfaenger({ projektleiter: [].concat(au?.projektleiter || '')[0], konten: KO, passt: (n, k) => PE.istMein(n, PE.meineNamen(k, PP, KO)) });
}
const link = p => PH.vorgangLink({ id: p.id, auftrag: p.auftrag && hol(p.auftrag) ? p.auftrag : '' }) + '/bericht';
/** Zurückziehen darf, wer angefragt hat oder selbst abschließen darf */
const darfZurueckziehen = p => F.darf(1) && (F.abschlussRecht() === 'selbst' || istMein(p.ab_anfrage.von));
const geaendert = p => p.ab_geaendert ? `<p class="ab-geaendert"><b>Seit der Anfrage geändert:</b> ${wann(p.ab_geaendert.zeit)}${p.ab_geaendert.von ? ' von ' + esc(p.ab_geaendert.von) : ''}</p>` : '';
/** Kasten oben im Bericht: angefragt (für den Projektleiter: wer fragt), zurückgegeben; sonst leer */
export function kasten(p) {
  const q = p.ab_anfrage;
  if (AF.offen(p) && F.darf(2)) return `<div class="hinweis" id="ab-kasten"><b>${esc(q.von || 'Ein Monteur')} fragt den Abschluss an</b><p>${wann(q.zeit)}${q.hinweis ? `: „${escz(q.hinweis)}“` : ''}</p>${geaendert(p)}</div>`;
  if (AF.offen(p)) return `<div class="hinweis" id="ab-kasten"><b>Abschluss angefragt</b><p>bei ${esc(AF.empfaengerText(empfaengerVon(p)))}, ${wann(q.zeit)}</p>${q.hinweis ? `<p class="mut">„${escz(q.hinweis)}“</p>` : ''}${istLokal(p.id) ? '<p class="mut" id="ab-lokal">Wird noch gesendet.</p>' : ''}
    ${darfZurueckziehen(p) ? `<div class="knopfreihe"><button type="button" class="b" data-a="ibZurueckziehen" data-id="${esc(p.id)}">Anfrage zurückziehen</button></div>` : ''}</div>`;
  if (AF.zurueckgegeben(p)) return `<div class="hinweis" id="ab-kasten"><b>Zurückgegeben von ${esc(p.ab_antwort.von || 'Projektleiter')}</b><p>„${escz(p.ab_antwort.hinweis)}“</p><p class="mut">${wann(p.ab_antwort.zeit)}</p></div>`;
  return '';
}
/** Andere Abschnitte: warum die Felder gesperrt sind */
export const sperrzeile = p => F.anfrageGesperrt(p) ? `<p class="hinweis" id="ab-gesperrt">Abschluss angefragt: gesperrt bis zur Entscheidung. <a href="${esc(link(p))}">Zum Bericht</a></p>` : '';
/** Abgeschlossene Inbetriebnahme: wer angefragt, wer abgeschlossen hat */
export const verlaufZeile = p => p.status === 'abgeschlossen' && p.ab_anfrage && p.ab_antwort?.art === 'abgeschlossen' && p.ab_antwort.zu === p.ab_anfrage.id
  ? `<p class="mut" id="ab-verlauf">Abschluss angefragt von ${esc(p.ab_anfrage.von || '–')} (${wann(p.ab_anfrage.zeit)}), abgeschlossen von ${esc(p.ab_antwort.von || '–')} (${wann(p.ab_antwort.zeit)}).</p>` : '';
/** Knöpfe am Ende des Berichts */
export function knoepfe(p) {
  if (F.anfrageGesperrt(p)) return '';
  if (AF.nurAnfrage(p, F.abschlussRecht())) return `<button class="b primaer" data-a="ibAbschliessen">${AF.zurueckgegeben(p) ? 'Erneut anfragen' : 'Abschluss anfragen'}</button>`;
  return `${AF.offen(p) ? `<button type="button" class="b" data-a="ibZurueckgeben" data-id="${esc(p.id)}">Zurückgeben</button>` : ''}<button class="b primaer" data-a="ibAbschliessen">${esc(p.art)} abschließen</button>`;
}
/** Dialog „Abschluss anfragen“; punkte = Texte der offenen Punkte */
export async function anfragen(p, punkte) {
  const e = empfaengerVon(p), wer = e.art === 'person' ? `<b>${esc(e.name)}</b> (Projektleiter) prüft und schließt ab.` : e.art === 'admin' ? 'Ein Administrator prüft und schließt ab.' : 'Ein Projektleiter prüft und schließt ab.';
  const w = await dialog('Abschluss anfragen', `<p id="ab-wer">${wer}</p>${punkte.length ? `<div class="hinweis" id="ab-offen"><b>Noch offen</b><ul>${punkte.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
    <label class="feld breit"><span>Hinweis an den Projektleiter${punkte.length ? ' *' : optMarke()}</span><textarea id="ab-hinweis" rows="4" maxlength="2000"${punkte.length ? ' required' : ''}>${esc(p.abschlussBem || '')}</textarea></label>
    <p class="mut klein">Bis zur Entscheidung ist die Inbetriebnahme gesperrt. Du kannst die Anfrage zurückziehen.</p>`, { okText: 'Anfragen', gefahr: false, start: '#ab-hinweis',
    beiOk: d => { const f = d.querySelector('#ab-hinweis'), h = f.value.trim(); if (punkte.length && !h) { f.focus(); throw new Error('Bitte einen Hinweis eintragen: Es sind noch Punkte offen.'); } return { h }; } });
  if (!w || hol(p.id)?.status !== 'laufend') return;
  speichere('pruefung', p.id, AF.anfrage({ id: uid(), zeit: jetztIso(), von: ich(), hinweis: w.h, offen: punkte }));
  schrittZeitBeenden('pruefung', p.id);      // die laufende Zeit vor Ort endet
  toast(S.online ? 'Abschluss angefragt.' : 'Abschluss angefragt. Die Anfrage wird beim nächsten Abgleich gesendet.'); UI.neuZeichnen();
}
/** Schon beantwortet (anderes Gerät war schneller)? Dann nur neu zeichnen */
const nochOffen = id => { if (AF.offen(hol(id))) return true; toast('Die Anfrage ist schon beantwortet.'); UI.neuZeichnen(); return false; };
function antworten(id, art, hinweis = '') { speichere('pruefung', id, AF.antwort(hol(id), art, { von: ich(), zeit: jetztIso(), hinweis })); internerAuftragOeffnen(id); }
A.ibZurueckziehen = el => {
  const id = el.dataset.id; if (!nochOffen(id) || !darfZurueckziehen(hol(id))) return;
  antworten(id, 'zurueckgezogen'); toast('Anfrage zurückgezogen. Du kannst weiterarbeiten.'); UI.neuZeichnen();
};
A.ibZurueckgeben = async el => {
  const id = el.dataset.id; if (!F.darf(2) || !nochOffen(id)) return;
  const h = await dialog('Inbetriebnahme zurückgeben', `<p>Sie läuft bei ${esc(hol(id).ab_anfrage.von || 'dem Monteur')} weiter. Alle Eingaben bleiben.</p>
    <label class="feld breit"><span>Was ist noch zu tun? *</span><textarea id="ab-bem" rows="4" maxlength="2000" required></textarea></label>`, { okText: 'Zurückgeben', gefahr: false, start: '#ab-bem',
    beiOk: d => { const f = d.querySelector('#ab-bem'), t = f.value.trim(); if (!t) { f.focus(); throw new Error('Bitte eintragen, was noch zu tun ist.'); } return t; } });
  if (!h || !nochOffen(id)) return;
  antworten(id, 'zurueck', h); toast('Inbetriebnahme zurückgegeben.'); UI.neuZeichnen();
};

/** „heute, 15:40 Uhr“ */
const wannKurz = z => String(z || '').slice(0, 10) === heute() ? wann(z).replace(/^[^,]*/, 'heute') : wann(z);
const kurz = (t, n = 160) => t.length > n ? t.slice(0, n).trimEnd() + ' …' : t;
const titel = p => { const au = p.auftrag ? hol(p.auftrag) : null; return au && !au.intern ? [au.nummer, au.titel].filter(Boolean).join(' ') || 'Auftrag' : F.anlageTitel(hol(p.anlage), true); };
const karte = (teil, name, L, zeile) => L.length ? `<section class="karte mein-teil" data-teil="${teil}" id="mein-${teil}"><div class="mein-kopf"><h2>${name} <span class="zaehler">${L.length}</span></h2></div><ul class="mein-liste">${L.map(zeile).join('')}</ul></section>` : '';
const nach = (k, r = 1) => (x, y) => r * String(x[k].zeit || '').localeCompare(String(y[k].zeit || ''));
/** Karten für „Mein Bereich“: „Abschluss angefragt“ (wer entscheidet) und „Zurückgegeben“ (wer angefragt hat) */
export function meinBereichKarten() {
  const P = liste('pruefung', p => !!p.ab_anfrage && !p.weg), rolle = S.benutzer?.rolle;
  const E = F.darf(2) ? P.filter(AF.offen).map(p => ({ p, e: empfaengerVon(p) })).filter(x => AF.fuerMich(x.e, { rolle, istMein })).sort((x, y) => nach('ab_anfrage')(x.p, y.p)) : [];
  const Z = P.filter(p => AF.zurueckgegeben(p) && [p.ab_anfrage.von, ...[].concat(p.techniker || [])].some(istMein)).sort(nach('ab_antwort'));
  const alt = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const SP = liste('pruefung', p => p.status === 'abgeschlossen' && !!p.ab_spaet && String(p.ab_spaet.zeit) >= alt && istMein(p.ab_spaet.von)).sort(nach('ab_spaet', -1));
  const kunde = p => F.kundeVon(hol(p.anlage))?.name || '';
  return karte('anfragen', 'Abschluss angefragt', E, ({ p, e }) => { const q = p.ab_anfrage, O = q.offen || [], h = [O.join(' · '), q.hinweis].filter(Boolean).join(': ');
    return `<li data-anfrage="${esc(p.id)}"><a href="${esc(link(p))}">${esc(titel(p))}</a>${e.art === 'person' ? '' : ' <span class="marke gelb">ohne Projektleiter</span>'}
      <br><small class="mut">${esc(['Inbetriebnahme', kunde(p), q.von, wannKurz(q.zeit)].filter(Boolean).join(' · '))}</small><br><small>${esc(kurz(h || 'Alles erledigt', 220))}</small>${p.ab_geaendert ? '<br><small><b>Seit der Anfrage geändert</b></small>' : ''}</li>`; })
    + karte('zurueckgegeben', 'Zurückgegeben', Z, p => `<li data-zurueck="${esc(p.id)}"><a href="${esc(link(p))}">${esc(titel(p))}</a>
      <br><small class="mut">${esc(['Inbetriebnahme', kunde(p), p.ab_antwort.von, wannKurz(p.ab_antwort.zeit)].filter(Boolean).join(' · '))}</small><br><small>${esc(kurz(p.ab_antwort.hinweis || ''))}</small></li>`)
    + karte('schonzu', 'Schon abgeschlossen', SP, p => `<li><a href="${esc(link(p))}">${esc(titel(p))}</a><br><small class="mut">${esc(['Inbetriebnahme', kunde(p), wannKurz(p.abgeschlossen)].filter(Boolean).join(' · '))}</small>
      <br><small>${esc(p.ab_antwort?.von ? `${p.ab_antwort.von} hat abgeschlossen` : 'Die Inbetriebnahme war schon abgeschlossen')}, bevor deine Änderung ankam.</small></li>`);
}
