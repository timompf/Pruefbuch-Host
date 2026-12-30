// BMA Servicebuch – Termine im Auftrag (1.9.0, Spec B5; seit 30.12.2026 Verknüpfungen): Die Liste zeigt nur die Arbeiten dieses Auftrags (arbeiten.js › teil).
// Fenster, Verknüpfen und Lösen: terminfenster.js.
import { A, UI, esc, heute } from './kern.js';
import { hol } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import { terminZeitHtml, terminArbeiten, folgen, folgeMarke } from './terminzeit.js';
import { letzterTag } from './terminarten.js';
import { terminDialog, terminVerknuepfen, terminLoesen, verknuepfbar } from './terminfenster.js';

let ANSICHT = 'datum';
/** Reiter Termine des Auftrags: nach Datum (kommend/vergangen) oder nach Schritt */
export function termineZeichnen(c, au, P) {
  const T = F.terminTeile({ auftrag: au.id }).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')) || String(x.zeit || '').localeCompare(String(y.zeit || '')));
  const h = heute(), ed = F.darf(1), FO = folgen(), pn = id => { const p = P.find(x => x.id === id); return p ? PH.listenName(p) : ''; };
  const zeile = t => { const L = terminArbeiten(t), je = f => L.map(a => `<div>${f(a)}</div>`).join(''), darf = ed && F.darfTermin(hol(t.id));
    return `<tr data-termin="${esc(t.id)}" class="${t.erledigt ? 'erledigt' : ''}"><td>${terminZeitHtml(t)}${folgeMarke(t, FO)}${t.serie ? ' <span class="marke grau" title="Serientermin">↻ Serie</span>' : ''}</td>
    <td>${je(a => esc(a.art) + (pn(a.vorgang) && pn(a.vorgang) !== a.art ? ` <small class="mut">${esc(pn(a.vorgang))}</small>` : ''))}</td><td>${je(a => a.namen.map(esc).join(', ') || '<span class="mut">–</span>')}</td><td>${esc(F.terminTechnikerText(t))}</td>
    <td class="aktionen">${darf ? `<button class="b mini" data-a="teBearb" data-id="${esc(t.id)}" data-auftrag="${esc(au.id)}">Bearbeiten</button> <button class="b mini" data-a="teLoesen" data-id="${esc(t.id)}" data-auftrag="${esc(au.id)}" title="Der Termin bleibt im Kalender">Lösen</button>` : ''}</td></tr>`; };
  const tabelle = (L, id) => L.length ? `<table class="liste eng" id="${id}"><thead><tr><th>Datum</th><th>Arbeit</th><th>Anlage</th><th>Techniker</th><th><span class="nur-vorlesen">Aktionen</span></th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table>` : '<p class="leer">Keine Termine.</p>';
  const inSchritt = p => F.terminTeile({ auftrag: au.id, vorgang: p.id }), ohne = T.filter(t => terminArbeiten(t).some(a => !a.vorgang || !P.some(p => p.id === a.vorgang)));
  const gruppen = ANSICHT === 'phase' ? [...P.map(p => [PH.listenName(p), inSchritt(p)]), ['Ohne Schritt', ohne]].filter(([, L]) => L.length)
    : [['Kommend', T.filter(t => letzterTag(t) >= h || !t.datum)], ['Vergangen', T.filter(t => t.datum && letzterTag(t) < h).reverse()]];
  const an = v => `class="b klein ${ANSICHT === v ? 'aktiv' : ''}" aria-pressed="${ANSICHT === v}" data-a="teAnsicht" data-v="${v}"`;
  c.innerHTML = `<div class="titelzeile"><h2>Termine</h2><div class="knopfreihe"><div class="umschalter" role="group" aria-label="Termine ordnen"><button ${an('datum')}>nach Datum</button><button ${an('phase')}>nach Schritt</button></div>${ed && F.darfTermin()
    ? `${verknuepfbar(au).length ? `<button class="b klein" data-a="teVerknuepfen" data-auftrag="${esc(au.id)}">Termin verknüpfen</button>` : ''}<button class="b primaer klein" data-a="teNeu" data-auftrag="${esc(au.id)}">＋ Termin</button>` : ''}</div></div>
    <div id="au-termine">${T.length ? gruppen.map(([n, L], i) => `<h3>${esc(n)} <small class="mut">${L.length}</small></h3>${tabelle(L, 'te-g' + i)}`).join('') : '<p class="leer">Noch keine Termine.</p>'}</div>`;
}
A.teAnsicht = el => { ANSICHT = el.dataset.v; UI.neuZeichnen(); };
A.teNeu = async el => { if (await terminDialog(null, { auftrag: el.dataset.auftrag, aus: el.dataset.auftrag })) UI.neuZeichnen(); };
A.teBearb = async el => { const t = hol(el.dataset.id); if (t) { await terminDialog(t, { aus: el.dataset.auftrag || '' }); UI.neuZeichnen(); } };
A.teVerknuepfen = async el => { const au = hol(el.dataset.auftrag); if (au && await terminVerknuepfen(au)) UI.neuZeichnen(); };
A.teLoesen = async el => { const t = hol(el.dataset.id); if (t && await terminLoesen(t, el.dataset.auftrag)) UI.neuZeichnen(); };
