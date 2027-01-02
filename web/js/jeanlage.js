// BMA Servicebuch – Auftrag › Arbeiten › „Je Anlage“ (29.12.2026): Stunden, Material, Aufgaben und Berichte eines Auftrags mit mehreren Anlagen
// je Anlage getrennt ausgewiesen, dazu was für den ganzen Auftrag gebucht ist, und die Summe. Drucken bzw. PDF ganz oder für eine Anlage.
import { A, esc, de, heute, komma, mehrzahl } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as V from './vorort.js';
import * as PH from './phasen.js';
import { technikerZeile, technikerText } from './zuweisungui.js';
import { anleitungLink } from './wiki.js';
import { aufgabeStatus, fristKurz } from './aufgaben.js';
import { zeileHtml, kopfzeileHtml, datenHtml } from './eintragsliste.js';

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
  // Offenes an einer Anlage, die nicht (mehr) im Auftrag steht, bekommt auch ohne Buchung einen Block
  for (const a of new Set([...AG.filter(x => !x.erledigt).map(von), ...M.map(m => m.anlage || '')])) if (a && !L.some(x => x.anlage === a)) { const i = L.findIndex(x => !x.anlage); L.splice(i < 0 ? L.length : i, 0, { anlage: a, ...ZW.zahlen([]) }); }
  if (!L.some(x => !x.anlage)) L.push({ anlage: '', ...ZW.zahlen([]) });
  return L.map(x => ({ ...x, ...mehr(x.anlage) })).filter(x => x.anlage || x.buchungen || x.aufgaben.length || x.berichte.length || x.vorOrt);
}
// ---------- Anzeige (31.12.2026): eine Liste zum Aufklappen statt Tabelle und Karten (Entwurf 2026-12-31-je-anlage-design.md)
const SPALTEN = ['Stunden', 'Material', 'Aufgaben, Mängel', 'Nachweis'], HOECHSTENS = 5;
const wort = (n, e, m) => `<span class="ja-wort">${n === 1 ? e : m} </span>`, leer = '<span class="ja-leer">–</span>';
const aufgabenText = (n, spaet) => { const t = mehrzahl(n, 'Aufgabe', 'Aufgaben'); return !n ? '' : !spaet ? t : spaet === n ? `<span class="fehler">${t} überfällig</span>` : `${t}, <span class="fehler ja-eins">${spaet} überfällig</span>`; };
/** Zellen einer Zeile; x = { stunden, material, aufgabenOffen, ueberfaellig, maengelOffen, offen, buchungen } – null steht als „–“ */
const zellen = x => [x.stunden ? `${komma(x.stunden, 2)} h` : leer, x.material ? `${x.material} ${wort(x.material, 'Material', 'Materialien')}` : leer,
  [x.maengelOffen ? `<span class="fehler">${mehrzahl(x.maengelOffen, 'Mangel', 'Mängel')}</span>` : '', aufgabenText(x.aufgabenOffen, x.ueberfaellig)].filter(Boolean).join(', ') || leer,
  x.offen ? `<span class="ja-offen">${x.offen} ${wort(x.offen, 'Nachweis', 'Nachweise')}offen</span>` : x.buchungen ? `<span class="ja-fertig">${wort(2, '', 'Nachweise')}vollständig</span>` : leer];
const frist = y => y.frist || '9999', offeneAufgaben = x => x.aufgaben.filter(y => !y.erledigt).sort((a, b) => frist(a).localeCompare(frist(b))), spaet = y => aufgabeStatus(y, heute()) === 'ueberfaellig', geliefert = x => x.material.filter(m => m.menge);
const zahlenVon = x => { const A_ = offeneAufgaben(x); return { ...x, material: geliefert(x).length, aufgabenOffen: A_.length, ueberfaellig: A_.filter(spaet).length, maengelOffen: x.maengel.length }; };
/** Zeilen eines Blocks: [Name (HTML), Wert (HTML), Zusatz (HTML)] */
const werte = L => `<ul class="ja-werte">${L.map(([n, w, z]) => `<li><span>${n}${z ? `<small class="mut">${z}</small>` : ''}</span>${w ? `<b>${w}</b>` : ''}</li>`).join('')}</ul>`;
const fahrt = t => [t.fahrzeit ? `${komma(t.fahrzeit, 2)} h` : '', t.km ? `${komma(t.km, 0)} km` : ''].filter(Boolean).join(' · ');
/** Einzelheiten einer Anlage: vier Blöcke, jede Überschrift führt in den Abschnitt, gefiltert auf diese Anlage */
function einzelheiten(au, x, basis) {
  const block = (r, titel, L, ohne) => `<section class="ja-block"><h3><a href="${basis}/${r}/${ZW.FILTER}${esc(x.anlage)}">${titel}<span class="nur-vorlesen">: ${esc(name(x.anlage))}</span></a></h3>${L.length ? werte(L) : `<p class="mut">${ohne}</p>`}</section>`;
  // Überfälliges zuerst: Es darf nicht hinter „… weitere“ verschwinden
  const reihe = L => L.sort((a, b) => (b[3] ? 1 : 0) - (a[3] ? 1 : 0)), O = reihe([...x.maengel.map(m => [`<a href="${basis}/phase-${esc(x.schritte.some(p => p.id === m.vorgang) ? m.vorgang : m.pruefung || m.vorgang)}"><span class="fehler">Mangel:</span> ${esc(m.text || 'ohne Text')}</a>`, '', m.bezug ? esc(F.mangelOrt(m)) : '']), ...offeneAufgaben(x).map(y => [esc(y.titel), '', y.frist ? `<span${spaet(y) ? ' class="fehler"' : ''}>${esc(fristKurz(y.frist, heute()))}</span>` : '', spaet(y)])]);
  const B = x.berichte, zuletzt = B.map(b => b.eintrag.datum || '').sort().pop();
  return `${datenHtml([['Zeit vor Ort', x.vorOrt ? hm(x.vorOrt) : ''], ['Fahrt gesamt', x.je.filter(fahrt).length > 1 ? fahrt(x) : ''], ['Schritte', x.schritte.map(p => `<a href="${basis}/phase-${esc(p.id)}">${esc(PH.reiterName(p))}</a>`).join(', ')]])}
    <div class="ja-bloecke">${block('zeiten', 'Stunden', x.je.map(t => [esc(t.techniker), `${komma(t.std, 2)} h`, t.fahrzeit ? `Fahrzeit ${fahrt(t)}` : fahrt(t)]), 'Keine Stunden')}
      ${block('material', 'Material', geliefert(x).map(m => [esc(posName(au, m)), `${komma(m.menge, 3)} ${esc(einheit(au, m))}`]), 'Kein Material')}
      ${block('aufgaben', 'Aufgaben und Mängel', O.length > HOECHSTENS ? [...O.slice(0, HOECHSTENS), [`<span class="mut">… ${O.length - HOECHSTENS} weitere</span>`]] : O, 'Nichts offen')}
      ${block('bericht', 'Bericht', B.length ? [[mehrzahl(B.length, 'Eintrag', 'Einträge'), '', zuletzt ? `zuletzt ${de(zuletzt)}` : '']] : [], 'Kein Eintrag')}</div>
    <div class="knopfreihe links">${x.anlage && hol(x.anlage) ? `<a class="b" href="#/anlage/${esc(x.anlage)}">Anlage öffnen</a>` : ''}<button type="button" class="b" data-a="jaDruck" data-anlage="${esc(x.anlage)}" data-eine="1">${x.anlage ? 'Nur diese Anlage drucken' : 'Nur diesen Teil drucken'}</button></div>`;
}

const unter = (au, x) => x.anlage ? technikerZeile(ZW.fuerAnlage(au, x.anlage)).replace(/^<br>/, '') + (!x.buchungen && !x.maengel.length && !x.aufgaben.length && !x.berichte.length && !x.vorOrt ? '<span class="ja-wort ja-nichts">nichts gebucht</span>' : '') : 'keiner Anlage zugeordnet';

let AKT = null;      // gezeichnete Aufstellung für „Drucken“
export function jeAnlageZeichnen(c, au, P, berichte) {
  const L = aufstellung(au, P, berichte), Z = L.map(zahlenVon), S = ZW.zahlen(liste('buchung', b => b.auftrag === au.id && !b.weg)), basis = `#/auftrag/${esc(au.id)}`; AKT = { au, L };
  const plus = k => Z.reduce((s, x) => s + x[k], 0), summe = zellen({ ...S, material: 0, aufgabenOffen: plus('aufgabenOffen'), ueberfaellig: plus('ueberfaellig'), maengelOffen: plus('maengelOffen') });
  summe[1] = '<span class="ja-leer"></span>';      // verschiedene Artikel lassen sich nicht zusammenzählen
  c.innerHTML = `<div class="titelzeile"><h2>Je Anlage</h2>${anleitungLink('bedienung-zeiten')}<button type="button" class="b" data-a="jaDruck">Drucken / PDF</button></div>
    <div class="sl ja" id="ja-liste">${kopfzeileHtml('Anlage', SPALTEN)}<ul class="sl-liste">${L.map((x, i) => zeileHtml({ k: `ja|${au.id}|${x.anlage}`, did: `ja-mehr-${i}`, id: x.anlage, attr: `data-anlage="${esc(x.anlage)}"`, titel: esc(name(x.anlage)),
      unter: unter(au, x), zellen: zellen(Z[i]).map((h, j) => [SPALTEN[j], h]), mehr: einzelheiten(au, x, basis) })).join('')}</ul>
      <div class="ja-summe" id="ja-summe"><b class="sl-name">Summe</b>${summe.map((h, j) => `<span class="sl-zelle"><span class="sl-titel">${SPALTEN[j]}<span class="nur-vorlesen">: </span></span><span>${h}</span></span>`).join('')}<span></span></div></div>`;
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
