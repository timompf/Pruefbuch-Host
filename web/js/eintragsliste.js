// BMA Servicebuch – gemeinsame Übersicht für Listen der Anlage (Vorgabe Timon 29.12.2026): je Eintrag eine Zeile mit dem Wichtigsten. Ein Klick klappt die
// Einzelheiten auf; „Bearbeiten“ ist ein eigener Knopf in der Zeile. Für Netzteile, Geräte, Bereiche, weitere Listen (eintragsListe) und Steuergruppen (steuerliste.js).
import { A, esc } from './kern.js';

const AUF = new Set();                      // aufgeklappte Zeilen (Kennung der Liste + Eintrag) – bleiben beim Neuzeichnen offen
export const OFFEN = '<span class="sl-offen">nicht angegeben</span>';
/** Text oder „nicht angegeben“ */
export const wert = v => String(v ?? '').trim() ? `<span>${esc(v)}</span>` : OFFEN;

/** Eine Zeile. z = { k (Schlüssel), did (Id der Einzelheiten), id, titel (HTML), name (Text für Vorlesehilfen), unter (HTML), zellen: [[Titel, HTML]], mehr (HTML), bearb (HTML des Knopfs), attr, klasse, tiefe, vor (HTML links vor der Zeile, z. B. ein Haken) } */
export function zeileHtml(z) {
  const auf = AUF.has(z.k);
  return `<li class="sl-zeile${z.klasse ? ' ' + z.klasse : ''}" ${z.attr || ''} data-id="${esc(z.id ?? '')}"${z.tiefe != null ? ` data-tiefe="${z.tiefe}" style="--sl-tiefe:${Math.min(z.tiefe, 6)}"` : ''}>
      <div class="sl-reihe">${z.vor || ''}<button type="button" class="sl-kopf" data-a="slAuf" data-k="${esc(z.k)}" aria-expanded="${auf}" aria-controls="${z.did}">
        <span class="sl-name"><b>${z.titel}</b>${z.unter ? `<small class="mut">${z.unter}</small>` : ''}</span>
        ${z.zellen.map(([t, h]) => `<span class="sl-zelle${t || h ? '' : ' leer'}"><span class="sl-titel">${t ? `${esc(t)}<span class="nur-vorlesen">: </span>` : ''}</span><span>${h}</span></span>`).join('')}
        <span class="sl-pfeil" aria-hidden="true"></span></button><span class="sl-bearb">${z.bearb || ''}</span></div>
      <div class="sl-mehr" id="${z.did}" ${auf ? '' : 'hidden'}>${z.mehr}</div></li>`;
}
export const kopfzeileHtml = (erste, titel) => `<div class="sl-kopfzeile" aria-hidden="true"><span>${esc(erste)}</span>${titel.map(t => `<span>${esc(t)}</span>`).join('')}<span></span></div>`;
/** Angaben als Paare [Name, HTML]; leere entfallen */
export const datenHtml = D => { const L = D.filter(([, h]) => h); return L.length ? `<dl class="sl-daten">${L.map(([k, h]) => `<div><dt>${esc(k)}</dt><dd>${h}</dd></div>`).join('')}</dl>` : ''; };
export const text = v => String(v ?? '').trim() ? esc(v) : '';

/** Übersicht. o = { liste (Name für data-liste), key, erste (Titel der ersten Spalte), titel: [drei Spaltentitel], name: x → Text, zusatz: x → HTML hinter dem Namen, unter: x → HTML, zellen: x → [drei HTML],
 *  daten: x → [[Name, HTML]], fuss: x → HTML, bearb: (x, i) → HTML, knoepfe: (x, i) → HTML, tiefe: x → Zahl, klasse: x → Text } */
export function eintragsListe(L, o) {
  return `<div class="sl" data-liste="${esc(o.liste)}">${kopfzeileHtml(o.erste, o.titel)}<ul class="sl-liste">${L.map((x, i) => { const Z = o.zellen(x, i), kn = o.knoepfe ? o.knoepfe(x, i) : '';
    return zeileHtml({ k: `${o.key}|${o.liste}|${x.id ?? i}`, did: `sl-${o.liste}-${i}`, id: x.id, titel: `${esc(o.name(x) || '–')}${o.zusatz ? o.zusatz(x) : ''}`, unter: o.unter ? o.unter(x) : '', zellen: o.titel.map((t, j) => [t, Z[j]]),
      mehr: `${datenHtml(o.daten(x)) || '<p class="mut">Keine weiteren Angaben.</p>'}${o.fuss ? o.fuss(x, i) : ''}${kn ? `<div class="knopfreihe sl-knoepfe">${kn}</div>` : ''}`,
      bearb: o.bearb ? o.bearb(x, i) : '', tiefe: o.tiefe ? o.tiefe(x) : null, klasse: o.klasse ? o.klasse(x) : '' }); }).join('')}</ul></div>`;
}
A.slAuf = el => { const auf = el.getAttribute('aria-expanded') !== 'true', k = el.dataset.k; auf ? AUF.add(k) : AUF.delete(k); el.setAttribute('aria-expanded', auf); document.getElementById(el.getAttribute('aria-controls')).hidden = !auf; };
