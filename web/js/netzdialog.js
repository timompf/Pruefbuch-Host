// BMA Servicebuch – Dialog „Netzteil“ (Vorgabe 29.12.2026): die drei Fragen vor Ort stehen offen da – wohin gehört es, welche Akkus, reicht die Überbrückung? –,
// das Ergebnis steht fest über den Knöpfen, seltene Angaben sind eingeklappt. Gemeinsam für Anlagentechnik (anlage.js › listenDialog) und Vorgang (ibnanlage.js › listeDialog).
import { esc, felder, lesen, komma, zahl } from './kern.js';
import * as F from './fach.js';
import * as AG from './angaben.js';
import * as NZ from './netzzentrale.js';
import { modulAdresse } from './blockschaltbild.js';

const VIELE = 5;   // ab so vielen Zentralen eine Auswahlliste statt Knöpfen
/** Auswahl mit sichtbaren Möglichkeiten; der Wert steht im verborgenen Feld data-k. W: [[Wert, Text, Zusatz, gesperrt]] */
const knoepfe = (k, W, v) => W.map(([w, t, zusatz, aus]) =>
  `<label${aus ? ' class="aus"' : ''}><input type="radio" name="nt-${k}" value="${esc(w)}"${String(w) === String(v) ? ' checked' : ''}${aus ? ' disabled' : ''}><span>${esc(t)}${zusatz ? `<small>${esc(zusatz)}</small>` : ''}</span></label>`).join('');
const knopfwahl = (k, name, W, v) => `<fieldset class="nt-wahl"><legend>${esc(name)}</legend><input type="hidden" id="f-${k}" data-k="${k}" value="${esc(v)}"><div>${knoepfe(k, W, v)}</div></fieldset>`;
/** Erst das Kästchen „intern“, danach die Zentrale (Vorgabe 29.12.2026, abends): die Auswahl erscheint nur bei gesetztem Kästchen und ist dann Pflicht */
function zentraleHtml(w, geraete, netz) {
  const Z = NZ.auswahl(w, geraete, netz), v = String(w.zentrale || '');
  if (!Z.length) return '<input type="hidden" id="f-zentrale" data-k="zentrale" value="">';
  const sperre = x => x.belegt && x.id !== v ? `hat schon „${x.belegt}“` : '', voll = !v && Z.every(sperre), pflicht = v ? ' required' : '';
  const wahl = Z.length < VIELE
    ? `<fieldset class="nt-wahl"><legend>In welcher Zentrale? *</legend><label hidden><span>Zentrale</span><input type="hidden" id="f-zentrale" data-k="zentrale" value="${esc(v)}"${pflicht}></label><div>${knoepfe('zentrale', Z.map(x => [x.id, x.name, sperre(x), !!sperre(x)]), v)}</div></fieldset>`
    : `<label class="feld"><span>Zentrale *</span><select id="f-zentrale" data-k="zentrale"${pflicht}><option value="">– bitte wählen –</option>${Z.map(x => `<option value="${esc(x.id)}"${x.id === v ? ' selected' : ''}${sperre(x) ? ' disabled' : ''}>${esc(x.name)}${sperre(x) ? ` – ${esc(sperre(x))}` : ''}</option>`).join('')}</select></label>`;
  return `<label class="check nt-voll nt-intern"><input type="checkbox" id="nt-intern"${v ? ' checked' : ''}${voll ? ' disabled' : ''}><span>Internes Netzteil einer Zentrale${voll ? '<small>Jede Zentrale hat schon ein Netzteil.</small>' : ''}</span></label><div class="nt-voll" id="nt-zentrale"${v ? '' : ' hidden'}>${wahl}</div>`;
}
/** Neues Netzteil: womit ohne Angabe gerechnet wird, ist gleich sichtbar gewählt (EMA ohne Spannung – dort sind 12 V und 24 V üblich) */
export const netzVorgabe = (w, typ) => ({ ...w, ub: w.ub || (typ === 'EMA' ? '' : '24'), bf: w.bf || komma(F.faktor(w), 2) });
/** Verweis auf eine gelöschte Zentrale gilt als „eigenständig“ */
export const netzWerte = (w, geraete) => w?.zentrale && !NZ.zentraleVon(w, geraete) ? { ...w, zentrale: '' } : w;
/** beim Speichern: höchstens ein Netzteil je Zentrale; ein internes Netzteil trägt keinen Typ (außer einem eingelesenen Netzgerät) */
export function netzZentralePruefen(x, w, geraete, netz) { NZ.pruefen({ ...x, id: w?.id }, geraete, netz); return x.zentrale && !w?.bg ? { ...x, hersteller: '', typ: '' } : x; }

const gefuellt = (w, K) => K.some(k => String(w[k] ?? '').trim());
export function netzHtml(FELDER, w, geraete, netz) {
  const NAME = { ah: 'Kapazität je Akku (Ah)', din: 'Gefordert (h)' }, f = (...K) => felder(K.map(k => FELDER.find(x => x[0] === k)).filter(Boolean).map(([k, n, ...r]) => [k, NAME[k] || n, ...r]), w);
  const g = (k, name) => { const W = FELDER.find(x => x[0] === k)?.[3]?.werte || [], roh = String(w[k] ?? ''), v = W.find(x => roh && zahl(x) === zahl(roh)) || roh; return knopfwahl(k, name, [...W, ...(v && !W.includes(v) ? [v] : [])].map(x => [x, k === 'ub' ? `${x} V` : x]), v); };
  const teil = (titel, inhalt) => `<fieldset class="sd-teil"><legend>${titel}</legend><div class="nt-raster">${inhalt}</div></fieldset>`;
  const klapp = (titel, K) => `<details class="nt-mehr" data-felder="${K.join(' ')}"${gefuellt(w, K) ? ' open' : ''}><summary>${titel}</summary><div class="nt-raster">${f(...K)}</div></details>`;
  return `${w.modul ? `<p class="mut" id="nt-modul">an Modul ${esc(modulAdresse(w.modul))}</p>` : ''}<div class="sd nt">
    ${teil('Netzteil', zentraleHtml(w, geraete, netz) + f('ort', 'hersteller', 'typsuche', 'typ'))}
    ${teil('Akku', f('akku', 'akkutyp', 'einbau', 'anz', 'ah') + g('ub', 'Betriebsspannung'))}
    ${teil('Überbrückung', `${f('ir', 'ia')}<input type="hidden" data-k="richtwert" id="nt-rw" value="${w.richtwert ? 'true' : ''}"><div class="nt-richtwert"><button type="button" class="b schalter" id="nt-rwknopf" aria-checked="false" role="switch">Alarmstrom = 2 × Ruhestrom</button></div>${f('din')}${g('bf', 'Bemessungsfaktor')}`)}
    ${klapp('Gemessene Spannungen und Temperatur', ['ul', 'ua', 'temp', 'ulv'])}${klapp('Sicherung und Bemerkung', ['sich', 'bem'])}</div>`;
}

const und = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} und ${L.at(-1)}` : L[0];
/** Ergebniszeile: { art: 'offen'|'gut'|'kurz'|'ohne', kopf, text, anteil, marke } – anteil/marke in % der Skala (Ist und gefordert) */
export function ergebnis(x) {
  const fehlt = AG.netzFehlt(x), u = F.ueberbrueckung(x), soll = zahl(x.din);
  if (fehlt.length || u.h === null) return { art: 'offen', kopf: 'Überbrückungszeit', text: fehlt.length ? `Es ${fehlt.length > 1 ? 'fehlen' : 'fehlt'} noch: ${und(fehlt)}` : 'nicht berechenbar' };
  const kopf = `Überbrückungszeit ${komma(u.h, 1)} h`, rw = u.richtwert ? ' (Richtwert)' : '';
  if (!(soll > 0)) return { art: 'ohne', kopf, text: `Geforderte Zeit noch nicht gewählt${rw}` };
  const gut = u.h >= soll, skala = Math.max(u.h, soll) * (gut && u.h > 3 * soll ? 3 * soll / u.h : 1);   // weit über der Forderung: Skala endet beim Dreifachen
  return { art: gut ? 'gut' : 'kurz', kopf, text: gut ? `reicht, gefordert ${x.din}\u00a0h${rw}` : `zu kurz, gefordert ${x.din}\u00a0h${rw}`, anteil: Math.min(100, Math.round(u.h / skala * 100)), marke: Math.round(soll / skala * 100) };
}

export function netzBinden(d, geraete) {
  d.classList.add('nt-dlg');
  const q = s => d.querySelector(s), z = q('#f-zentrale'), ort = q('#f-ort'), intern = q('#nt-intern'), rw = q('#nt-rw'), k = q('#nt-rwknopf');
  q('.fehler').insertAdjacentHTML('beforebegin', '<div class="nt-ergebnis" id="nt-ueb"><p role="status"><b></b> <span></span></p><div class="nt-balken" aria-hidden="true"><i></i><u></u></div></div>');
  const box = q('#nt-ueb'), setze = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const rechnen = () => {
    const x = lesen(d), iaDa = x.ia !== '', e = ergebnis({ ...x, richtwert: !!rw.value });
    k.hidden = iaDa; k.setAttribute('aria-checked', rw.value ? 'true' : 'false');
    box.dataset.art = e.art; setze(box.querySelector('b'), e.kopf); setze(box.querySelector('span'), e.text);
    box.querySelector('i').style.width = `${e.anteil || 0}%`; box.querySelector('u').style.left = `${e.marke || 0}%`;
  };
  const typZeigen = () => { for (const f of ['hersteller', 'typsuche', 'typ']) { const l = q(`#f-${f}`)?.closest('label'); if (l) l.hidden = !!intern?.checked; } };
  let auto = '', gemerkt = z.value;
  // Kästchen: Auswahl zeigen; ist nur eine Zentrale frei, ist sie gleich gewählt. Ohne Kästchen gilt keine Zentrale, die Wahl kommt beim erneuten Setzen wieder
  const internSetzen = () => {
    q('#nt-zentrale').hidden = !intern.checked; z.required = intern.checked;
    const frei = z.tagName === 'SELECT' ? [...z.options].filter(o => o.value && !o.disabled) : [...d.querySelectorAll('[name="nt-zentrale"]:enabled')];
    if (!intern.checked) { gemerkt = z.value; z.value = ''; } else z.value = gemerkt || (frei.length === 1 ? frei[0].value : '');
    for (const r of d.querySelectorAll('[name="nt-zentrale"]')) r.checked = r.value === z.value;
  };
  d.addEventListener('change', e => {
    const r = e.target; if (r.type === 'radio' && r.name.startsWith('nt-')) q(`#f-${r.name.slice(3)}`).value = r.value;
    if (r === intern) internSetzen();
    if (r === z || r === intern || r.name === 'nt-zentrale') {
      typZeigen();
      if (!ort.value.trim() || ort.value === auto) { auto = z.value ? NZ.zentraleName(NZ.zentraleVon({ zentrale: z.value }, geraete), geraete) : ''; ort.value = auto; }
    }
    rechnen();
  });
  d.addEventListener('input', rechnen);
  k.addEventListener('click', () => { rw.value = rw.value ? '' : 'true'; rechnen(); });
  // Eine Meldung beim Speichern darf sich nicht auf ein eingeklapptes Feld beziehen
  q('form').addEventListener('submit', () => { const x = lesen(d); for (const t of d.querySelectorAll('details.nt-mehr:not([open])')) if (gefuellt(x, t.dataset.felder.split(' '))) t.open = true; }, true);
  typZeigen(); rechnen();
}
