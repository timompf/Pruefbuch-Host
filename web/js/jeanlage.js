// BMA Servicebuch – Auftrag › Arbeiten › „Je Anlage“ (29.12.2026): Stunden, Material, Aufgaben und Berichte eines Auftrags mit mehreren Anlagen
// je Anlage getrennt ausgewiesen, dazu was für den ganzen Auftrag gebucht ist, und die Summe. Drucken bzw. PDF ganz oder für eine Anlage.
import { A, esc, de, komma, mehrzahl } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as V from './vorort.js';
import * as PH from './phasen.js';
import { technikerZeile, technikerText } from './zuweisungui.js';
import { anleitungLink } from './wiki.js';

const schrittAnlage = id => hol(id)?.anlage || '';
const name = (a, lang = false) => !a ? 'Ganzer Auftrag' : hol(a) ? F.anlageTitel(hol(a), !lang) : 'Anlage nicht verfügbar';
const hm = min => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;
const posName = (au, m) => m.pid ? F.positionen(au).find(p => p.pid === m.pid)?.artikel || 'Position' : m.text;
const einheit = (au, m) => m.einheit || (m.pid ? F.positionen(au).find(p => p.pid === m.pid)?.einheit || '' : '');

/** Alles eines Auftrags je Anlage → [{ anlage, …Summen (zuweisung.js), schritte, aufgaben, maengel, berichte, vorOrt (Minuten), zeilen }]; der Block „ganzer Auftrag“ nur mit Inhalt */
export function aufstellung(au, P, berichte = []) {
  const B = liste('buchung', b => b.auftrag === au.id && !b.weg), AG = liste('aufgabe', x => x.auftrag === au.id && !x.weg), I = new Set(P.map(p => p.id));
  const M = liste('mangel', m => (I.has(m.vorgang) || I.has(m.pruefung)) && F.istOffen(m)), VO = V.zeilen(au, []).filter(e => e.dauerMin != null), von = x => ZW.anlageVon(x, schrittAnlage);
  const L = ZW.jeAnlage(au, B, schrittAnlage), mehr = a => ({ schritte: P.filter(p => (p.anlage || '') === a), aufgaben: AG.filter(x => von(x) === a), maengel: M.filter(m => (m.anlage || '') === a),
    berichte: berichte.filter(x => von({ ...x.eintrag, vorgang: x.quelle === 'auftrag' ? '' : x.quelle }) === a), vorOrt: VO.filter(e => von(e) === a).reduce((s, e) => s + e.dauerMin, 0), zeilen: B.filter(b => von(b) === a).sort((x, y) => String(x.datum).localeCompare(String(y.datum))) });
  if (!L.some(x => !x.anlage)) L.push({ anlage: '', ...ZW.zahlen([]) });
  return L.map(x => ({ ...x, ...mehr(x.anlage) })).filter(x => x.anlage || x.buchungen || x.aufgaben.length || x.berichte.length || x.vorOrt);
}
const stundenTabelle = x => x.je.length ? `<table class="liste eng ja-stunden"><thead><tr><th>Techniker</th><th>Stunden</th>${x.fahrzeit ? '<th>Fahrzeit</th>' : ''}${x.km ? '<th>km</th>' : ''}</tr></thead><tbody>${x.je.map(t => `<tr><td>${esc(t.techniker)}</td><td>${komma(t.std, 2)} h</td>${x.fahrzeit ? `<td>${komma(t.fahrzeit, 2)} h</td>` : ''}${x.km ? `<td>${komma(t.km, 0)}</td>` : ''}</tr>`).join('')}</tbody></table>` : '<p class="mut klein">Keine Stunden.</p>';
const materialTabelle = (au, x) => x.material.length ? `<table class="liste eng ja-material"><thead><tr><th>Material</th><th>Menge</th></tr></thead><tbody>${x.material.map(m => `<tr><td>${esc(posName(au, m))}</td><td>${komma(m.menge, 3)} ${esc(einheit(au, m))}</td></tr>`).join('')}</tbody></table>` : '<p class="mut klein">Kein Material.</p>';

let AKT = null;      // gezeichnete Aufstellung für „Drucken“
export function jeAnlageZeichnen(c, au, P, berichte) {
  const L = aufstellung(au, P, berichte), B = liste('buchung', b => b.auftrag === au.id && !b.weg), S = ZW.zahlen(B), basis = `#/auftrag/${au.id}`; AKT = { au, L };
  const zu = (r, x, t) => `<a class="b klein" href="${basis}/${r}/${ZW.FILTER}${esc(x.anlage)}">${t}</a>`;
  c.innerHTML = `<div class="titelzeile"><h2>Je Anlage</h2>${anleitungLink('bedienung-zeiten')}<button type="button" class="b" data-a="jaDruck">Drucken / PDF</button></div>
    <div class="karte" id="ja-summe"><h3>Ganzer Auftrag zusammen</h3><p><b>${komma(S.stunden, 2)} h</b> · ${mehrzahl(S.material.length, 'Material', 'Materialien')} · ${S.offen} noch nachzuweisen</p>
      <table class="liste eng" id="ja-uebersicht"><thead><tr><th>Anlage</th><th>Stunden</th><th>Material</th><th>Aufgaben offen</th><th>Nachzuweisen</th></tr></thead><tbody>${L.map(x => `<tr data-anlage="${esc(x.anlage)}"><td>${esc(name(x.anlage))}</td><td>${komma(x.stunden, 2)} h</td><td>${x.material.length}</td><td>${x.aufgaben.filter(y => !y.erledigt).length}</td><td>${x.offen}</td></tr>`).join('')}</tbody></table></div>
    ${L.map(x => { const offen = x.aufgaben.filter(y => !y.erledigt).length;
      return `<section class="karte ja-anlage" data-anlage="${esc(x.anlage)}"><div class="titelzeile"><h3>${x.anlage ? `<a href="#/anlage/${esc(x.anlage)}">${esc(name(x.anlage))}</a>` : 'Ganzer Auftrag, ohne einzelne Anlage'}</h3><button type="button" class="b klein" data-a="jaDruck" data-anlage="${esc(x.anlage)}" data-eine="1" aria-label="${esc(name(x.anlage))} drucken">Drucken</button></div>
      <p class="klein">${x.anlage ? technikerZeile(ZW.fuerAnlage(au, x.anlage)).replace(/^<br>/, '') || '<span class="mut">Techniker: wie im Auftrag</span>' : ''}</p>
      <dl class="daten"><dt>Stunden</dt><dd>${komma(x.stunden, 2)} h${x.fahrzeit ? ` · Fahrzeit ${komma(x.fahrzeit, 2)} h` : ''}${x.km ? ` · ${komma(x.km, 0)} km` : ''}</dd>${x.vorOrt ? `<dt>Zeit vor Ort</dt><dd>${hm(x.vorOrt)}</dd>` : ''}
        ${x.schritte.length ? `<dt>Schritte</dt><dd>${x.schritte.map(p => `<a href="${basis}/phase-${esc(p.id)}">${esc(PH.reiterName(p))}</a>`).join('<br>')}</dd>` : ''}
        <dt>Offen</dt><dd>${[`${x.offen} noch nachzuweisen`, mehrzahl(offen, 'Aufgabe', 'Aufgaben'), ...(x.maengel.length ? [mehrzahl(x.maengel.length, 'Mangel', 'Mängel')] : [])].join(' · ')}</dd></dl>
      <div class="ja-tabellen"><div>${stundenTabelle(x)}</div><div>${materialTabelle(au, x)}</div></div>
      <div class="knopfreihe">${zu('zeiten', x, 'Zeiten')}${zu('material', x, 'Material')}${zu('aufgaben', x, 'Aufgaben')}${zu('bericht', x, 'Bericht')}</div></section>`; }).join('')}`;
}
/** Ausdruck: je Anlage Stunden (je Zeile), Material und Bericht */
export function druckInhalt(au, L) {
  const tab = (kopf, Z) => Z.length ? `<table><thead><tr>${kopf.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${Z.map(z => `<tr>${z.map(y => `<td>${y}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const k = F.auftragskundeVon(au), summe = Math.round(L.reduce((s, x) => s + x.stunden, 0) * 100) / 100;
  return `<div class="kopf"><div><h1>Auftrag ${esc(au.nummer || '')} – Aufstellung je Anlage</h1><small>${esc(au.titel || '')}</small></div><div style="text-align:right"><b>${esc(k?.name || '')}</b><br><small>${esc(k ? F.anschrift(k) : '')}</small></div></div>
    <p>Techniker des Auftrags: ${technikerText(au) || '–'}</p>
    ${L.map(x => { const S = x.zeilen.filter(b => b.typ === 'stunde'), fa = x.fahrzeit || x.km;
      return `<h2>${esc(name(x.anlage, true))}</h2>${x.anlage ? technikerZeile(ZW.fuerAnlage(au, x.anlage)).replace(/^<br>/, '') : ''}
      <h3>Stunden: ${komma(x.stunden, 2)} h</h3>${tab(['Datum', 'Techniker', 'Stunden', ...(fa ? ['Fahrzeit', 'km'] : []), 'Nachweis'], S.map(b => [de(b.datum), esc(b.techniker), komma(b.std, 2), ...(fa ? [b.fahrzeit != null ? komma(b.fahrzeit, 2) : '', b.km ?? ''] : []), b.nachweis === 'nachgewiesen' ? 'nachgewiesen' : 'offen']))}
      ${x.material.length ? `<h3>Material</h3>${tab(['Material', 'Menge'], x.material.map(m => [esc(posName(au, m)), `${komma(m.menge, 3)} ${esc(einheit(au, m))}`]))}` : ''}
      ${x.aufgaben.length ? `<h3>Aufgaben</h3>${tab(['Aufgabe', 'Stand'], x.aufgaben.map(a => [esc(a.titel), a.erledigt ? 'erledigt' : 'offen']))}` : ''}
      ${x.berichte.length ? `<h3>Bericht</h3>${tab(['Datum', 'Techniker', 'Bericht'], x.berichte.map(b => [de(b.eintrag.datum || ''), esc(b.eintrag.techniker || ''), esc(b.eintrag.text).replace(/\n/g, '<br>')]))}` : ''}`; }).join('')}
    ${L.length > 1 ? `<h2>Summe: ${komma(summe, 2)} h</h2>` : ''}`;
}
A.jaDruck = async el => { if (!AKT) return; const L = el.dataset.eine ? AKT.L.filter(x => x.anlage === (el.dataset.anlage || '')) : AKT.L, PR = await import('./protokoll.js');
  PR.vorschau(PR.seite(`Auftrag ${AKT.au.nummer || ''} je Anlage`, druckInhalt(AKT.au, L)), 'Aufstellung je Anlage'); };
