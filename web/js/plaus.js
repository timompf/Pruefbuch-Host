// BMA Servicebuch – Plausibilitätsprüfung (Regeln aus BMA Prüfbuch V97, ergänzt um Regeln des Service Assistant)
// Weicht eine Eintragung von Norm oder Erfahrungswert ab, erscheint ein Hinweis. Mit dem Haken wird eine zulässige Abweichung
// bestätigt (Begründung freiwillig); sie wird gespeichert, im Protokoll vermerkt und erzeugt keinen Mangel.
// Unbestätigte Hinweise werden vor dem Abschließen genannt und erscheinen so im Protokoll.
import { A, UI, esc, de, heute, zahl, komma } from './kern.js';
import { hol, speichere, S } from './speicher.js';
import * as F from './fach.js';

const sid = id => String(id).replace(/[^A-Za-z0-9-]/g, '_');

// ---------- Regeln: Netzteil (Stammdaten; mit Messwerten auch in der Wartung)
export function plausNetz(n, a, mess) {
  const l = [], f = (zahl(n.ub) || 12) / 12, id = n.id || 'neu';
  if (a.typ === 'BMA') {
    const d = zahl(n.din);
    if (String(n.din || '') !== '' && ![4, 30, 72].includes(d)) l.push({ id: `din-${id}`, text: `Geforderte Überbrückungszeit ${n.din} h: Für Brandmeldeanlagen sind 4 h, 30 h oder 72 h vorgesehen.`, quelle: 'DIN VDE 0833-2 6.1.6' });
    if (d === 4) l.push({ id: `din4-${id}`, text: '4 h Überbrückung nur mit Netzersatzanlage (mindestens 30 h), vorhandenen Ersatzteilen, ständig besetzter Stelle und ständig verfügbarem Instandhalter.', quelle: 'DIN VDE 0833-2 6.1.6' });
    if (d === 30 && !F.ueDa(a)) l.push({ id: `din30-${id}`, text: '30 h Überbrückung setzen voraus, dass Störungen jederzeit an einer ständig besetzten Stelle erkannt werden und der Instandhalter binnen 24 h verfügbar ist. Für diese Anlage ist keine Übertragungseinrichtung erfasst.', quelle: 'DIN VDE 0833-2 6.1.6' });
  }
  if (mess) {
    const ul = zahl(mess.ul), t = zahl(mess.temp);
    if (isFinite(ul) && (ul < 13.4 * f || ul > 13.9 * f)) l.push({ id: `ul-${id}`, text: `Ladespannung ${komma(ul)} V liegt außerhalb der Erhaltungsladespannung von etwa ${komma(13.5 * f)} bis ${komma(13.8 * f)} V bei 20 °C.`, quelle: 'Herstellerangaben der Akkus; DIN EN 54-4' });
    if (isFinite(t) && t > 30) l.push({ id: `temp-${id}`, text: `Akkutemperatur ${komma(t)} °C: Über 25 bis 30 °C sinkt die Lebensdauer der Akkus deutlich (Nennwert 20 °C).`, quelle: 'Herstellerangaben; DIN EN 50171' });
  }
  return l;
}

// ---------- Regeln: Anlage (Vertrag und Zahl der Termine)
const SOLL = { BMA: [4, 'Brandmeldeanlagen sind viermal im Jahr in etwa gleichen Abständen zu inspizieren (jährlich nur unter den Bedingungen nach DIN VDE 0833-1 5.3.2.2).', 'DIN VDE 0833-1 5.3.2; DIN 14675-1 11'],
  SAA: [4, 'Sprachalarmanlagen sind an vier möglichst gleichmäßig verteilten Terminen im Jahr zu inspizieren.', 'DIN VDE 0833-4 Anh. F'],
  EMA: [1, 'Einbruchmeldeanlagen sind mindestens einmal jährlich zu inspizieren (Grad 3: zweimal, Grad 4: viermal).', 'DIN VDE 0833-3 Tab. 12'],
  RWA: [1, 'Rauch- und Wärmeabzugsanlagen sind mindestens einmal jährlich zu prüfen.', 'DIN 18232'], FSA: [1, 'Feststellanlagen sind mindestens einmal jährlich zu warten.', 'DIN 14677-1 Tab. 1'],
  SIBE: [1, 'Sicherheitsbeleuchtungen sind mindestens jährlich zu prüfen.', 'DIN VDE V 0108-100-1 6.4.5'] };
export function plausAnlage(a) {
  const l = [];
  if (a.vertrag === 'Kein Wartungsvertrag') {
    l.push(a.typ === 'BMA' ? { id: 'vertrag', text: 'Für Brandmeldeanlagen ist ein Instandhaltungsvertrag mit einer nach DIN 14675 zertifizierten Fachfirma oder eine nachgewiesene Eigenwartung gefordert.', quelle: 'DIN 14675-1 11' }
      : { id: 'vertrag', text: 'Ohne Wartungsvertrag ist der Betreiber selbst für die vorgeschriebene Instandhaltung verantwortlich.', quelle: 'DIN VDE 0833-1 5.3; DIN 14677-1 4.2; DIN VDE V 0108-100-1 6' });
  } else if (a.vertrag !== 'Auftragswartung') {
    const s = SOLL[a.typ], n = (a.soll || []).filter(Boolean).length;
    if (s && n < s[0]) l.push({ id: 'termine', text: `${n} ${n === 1 ? 'Termin' : 'Termine'} im Jahr gewählt. ${s[1]}`, quelle: s[2] });
  }
  if (F.typInfo(a.typ).melder === true) for (const g of F.gruppenVon(a)) {
    const n = (g.melder || []).length, max = F.grenzeMG(g);
    if (n > max) l.push({ id: `mg-${g.mg}`, text: `Meldegruppe ${g.mg} hat ${n} Melder; zulässig sind höchstens ${max} ${g.typ === 'hand' ? 'nicht automatische' : 'automatische'} Melder je Gruppe.`, quelle: 'DIN VDE 0833-2' });
    if (g.typ !== 'hand' && (g.melder || []).some(m => (m.art || g.art) === 'DKM')) l.push({ id: `mgmix-${g.mg}`, text: `Meldegruppe ${g.mg} mischt automatische Melder und Handfeuermelder.`, quelle: 'DIN VDE 0833-2' });
  }
  return l;
}
/** unbestätigte Hinweise zu Anlage und Netzteilen (Übersicht der Anlage) */
export function plausOffen(a) {
  const l = plausAnlage(a).filter(h => !a.abw?.[sid(h.id)]?.ok);
  for (const n of a.netz || []) l.push(...plausNetz(n, a, null).filter(h => !n.abw?.[sid(h.id)]?.ok).map(h => ({ ...h, text: `${n.ort}: ${h.text}`, netz: n.id })));
  return l;
}

// ---------- Regeln: Wartung (Kopfdaten, Ab- und Anmeldung der ÜE)
const plusJahre = (d, j) => `${+d.slice(0, 4) + j}${d.slice(4)}`;
export function plausWartung(p, a) {
  const l = [], tag = (p.tage || []).slice(-1)[0] || heute();
  const alt = F.pruefungenVon(a.id).filter(x => x.id !== p.id && F.gueltig(x) && !F.KEINE_WARTUNG.has(x.art) && (x.datum || '') < tag).sort((x, y) => String(y.datum).localeCompare(String(x.datum)));
  if (p.art === 'Inspektion' && ['BMA', 'EMA', 'SAA'].includes(a.typ) && alt.length) {
    const w = alt.find(x => /Wartung/.test(x.art || '')), grenze = plusJahre(tag, -1), erstes = alt[alt.length - 1].datum || tag;
    if (w ? w.datum < grenze : erstes <= grenze) l.push({ id: 'jahreswartung', text: `Seit ${w ? de(w.datum) : 'Beginn der Aufzeichnung'} keine Wartung. Mindestens einmal im Jahr ist eine Wartung nötig.`, quelle: 'DIN VDE 0833-1 5.3.3; DIN 14675-1 Anh. K.3' });
  }
  if (['BMA', 'SAA'].includes(a.typ) && alt[0] && a.vertrag !== 'Kein Wartungsvertrag' && a.vertrag !== 'Auftragswartung') {
    const tage = (new Date(tag) - new Date(alt[0].datum)) / 864e5;
    if (tage > 135) l.push({ id: 'abstand', text: `Seit dem letzten Protokoll (${de(alt[0].datum)}) sind ${Math.round(tage)} Tage vergangen. Inspektionen sollen in etwa gleichen Abständen viermal im Jahr stattfinden.`, quelle: a.typ === 'SAA' ? 'DIN VDE 0833-4 Anh. F' : 'DIN VDE 0833-1 5.3.2' });
  }
  const u = p.ue || {};
  if (F.ueDa(a) && !u.ohne && (p.ueab || []).length) {
    const min = (p.ueab || []).reduce((s, x) => { const ab = new Date(x.ab), an = new Date(x.an); return x.ab && x.an && an > ab ? s + (an - ab) / 60000 : s; }, 0);
    if (min > 12 * 60) l.push({ id: 'ue-dauer', text: `Die ÜE war insgesamt ${komma(Math.round(min / 6) / 10)} Stunden abgeschaltet. Die Abschaltung ist so kurz wie möglich zu halten.`, quelle: 'ZVEI-Hinweise 2.2; DIN 14675-1 Anh. K.1' });
    if ((p.ueab || []).some(x => x.ab && x.an && x.an.slice(0, 10) > x.ab.slice(0, 10))) l.push({ id: 'ue-nacht', text: 'Die ÜE blieb über Nacht abgeschaltet. Für diese Zeit muss die Alarmweiterleitung anders sichergestellt sein.', quelle: 'Fachbuch Brandmeldeanlagen 9.2; TAB' });
    if (!u.zustimmung) l.push({ id: 'ue-zust', text: 'Die Abschaltung der ÜE bedarf der Zustimmung des Betreibers.', quelle: 'Fachbuch Brandmeldeanlagen 9.2; ZVEI-Hinweise 2.2' });
  }
  return l;
}

// ---------- Anzeige mit Bestätigung
/** ziel: 'p:<pruefung>' | 'a:<anlage>' | 'n:<anlage>:<netzteil>' – wo die Bestätigung gespeichert wird */
export function plausHtml(l, abw = {}, ziel, nurLesen = false) {
  return l.map(h => {
    const i = sid(h.id), b = abw?.[i] || {};
    return `<div class="plaus ${b.ok ? 'plok' : ''}"><p>⚠ ${esc(h.text)} <small class="mut">(${esc(h.quelle)})</small></p>
      <label class="check"><input type="checkbox" data-c="plOk" data-z="${esc(ziel)}" data-id="${i}" data-t="${esc(h.text)}" ${b.ok ? 'checked' : ''} ${nurLesen ? 'disabled' : ''}> Zulässige Abweichung bestätigen (z. B. andere lokale oder baurechtliche Regelung)</label>
      ${b.ok ? `<label class="feld"><span>Begründung (freiwillig)</span><input data-c="plGrund" data-z="${esc(ziel)}" data-id="${i}" maxlength="200" value="${esc(b.grund || '')}" ${nurLesen ? 'disabled' : ''}></label>` : ''}</div>`;
  }).join('');
}
function abwSetzen(ziel, id, aenderung) {
  const [art, x, y] = ziel.split(':');
  if (art === 'p' || art === 'a') {
    const r = hol(x); if (!r) return;
    const abw = { ...(r.abw || {}) }; abw[id] = { ...(abw[id] || {}), ...aenderung, datum: heute(), von: S.benutzer?.name || '' };
    if (abw[id].ok === false) delete abw[id];
    speichere(art === 'p' ? 'pruefung' : 'anlage', x, { abw });
  } else if (art === 'n') {
    const a = hol(x); if (!a) return;
    const netz = (a.netz || []).map(n => { if (n.id !== y) return n; const abw = { ...(n.abw || {}) }; abw[id] = { ...(abw[id] || {}), ...aenderung, datum: heute(), von: S.benutzer?.name || '' }; if (abw[id].ok === false) delete abw[id]; return { ...n, abw }; });
    speichere('anlage', x, { netz });
  }
}
A.plOk = el => { abwSetzen(el.dataset.z, el.dataset.id, { ok: el.checked, text: el.dataset.t }); UI.neuZeichnen(); };
A.plGrund = el => abwSetzen(el.dataset.z, el.dataset.id, { grund: el.value.trim() });

/** für das Protokoll: [{text, ok, grund}] */
export const plausStand = (l, abw = {}) => l.map(h => { const b = abw?.[sid(h.id)] || {}; return { text: h.text, quelle: h.quelle, ok: !!b.ok, grund: b.grund || '' }; });
export const sidVon = sid;
