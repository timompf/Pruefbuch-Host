// BMA Servicebuch – Auftragsseite (seit 1.7.0, Spec 1.1/2): mehrere Anlagen, verknüpfte Vorgänge je Anlage, „＋ Vorgang“,
// Stunden, Material, Lieferscheine, Aufmaß und Nachweis-Stand. Die Kopfdaten bearbeitet weiter der Auftragsdialog (anlage.js).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, komma, zahl, mehrzahl } from './kern.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';

let AUID = '';
const VG_NAME = v => v.typ === 'pruefung' ? v.art : ({ instandsetzung: 'Instandsetzung', stoerung: 'Störungseinsatz', errichtung: 'Errichtung / Montage', abnahme: 'Abnahme (Sachverständiger)', uebergabe: 'Übergabe', unterweisung: 'Unterweisung', sv: 'Begleitung SV-Prüfung' }[v.art] || v.art);
const VG_HREF = v => v.typ === 'pruefung' ? `#/${F.ibnArt(v.art) ? 'ibn' : 'pruefung'}/${v.id}` : `#/einsatz/${v.id}`;
const STAND = v => v.status === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : v.status === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke gelb">offen</span>';
/** Abschnitte der Auftragsseite nach den Vorgängen (Stunden, Material …): (el, au) */
export const ABSCHNITTE = [];

export function auftragAnsicht(el, id) {
  const au = hol(id); AUID = id;
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const AN = F.auftragAnlagen(au), ed = F.darf(1), V = F.verknuepft(id);
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag</p>
    <div class="titelzeile"><h1>Auftrag ${esc(au.nummer || '')} <small class="mut">${esc(au.titel || '')}</small></h1><div class="knopfreihe">${ed ? `<button class="b" data-a="auftragBearb" data-id="${id}">Bearbeiten</button>` : ''}${au.intern ? '' : `<button class="b" data-a="laufzettelWord" data-id="${id}">Laufzettel</button>`}</div></div>
    <p class="mut">${de(au.datum)} · ${esc(au.status || '')}${au.techniker ? ' · ' + esc(au.techniker) : ''}${au.zone ? ` · Fahrzone ${esc(au.zone)}` : ''}</p>
    <div class="karte" id="au-anlagen"><div class="titelzeile"><h2>Anlagen <small class="mut">${AN.length}</small></h2>${ed ? '<button class="b klein" data-a="auAnlageNeu">＋ Anlage</button>' : ''}</div>
      <ul class="schlicht">${AN.map((aid, i) => { const a = hol(aid); return `<li data-anlage="${esc(aid)}"><a href="#/anlage/${esc(aid)}">${a ? esc(F.anlageTitel(a)) : 'Anlage nicht verfügbar'}</a>${i === 0 ? ' <small class="mut">(erste Anlage)</small>' : ''}${ed && AN.length > 1 ? ` <button class="b mini" data-a="auAnlageWeg" data-id="${esc(aid)}" title="Anlage aus dem Auftrag entfernen">×</button>` : ''}</li>`; }).join('')}</ul></div>
    <div class="karte" id="au-verknuepft"><div class="titelzeile"><h2>Verknüpft</h2>${ed ? '<button class="b primaer klein" data-a="auVorgang">＋ Vorgang</button>' : ''}</div>
      ${AN.map(aid => { const L = V.filter(v => v.anlage === aid), a = hol(aid); return `<div class="vk-gruppe" data-anlage="${esc(aid)}"><h3>${a ? esc(F.anlageTitel(a)) : esc(aid)}</h3>${L.length ? `<ul class="schlicht">${L.map(v => `<li><a href="${VG_HREF(v)}" data-vg="${esc(v.id)}">${de(v.datum)} · ${esc(VG_NAME(v))}</a> ${STAND(v)}</li>`).join('')}</ul>` : '<p class="mut klein">keine Vorgänge</p>'}</div>`; }).join('')}
      ${(() => { const fremd = V.filter(v => !AN.includes(v.anlage)); return fremd.length ? `<div class="vk-gruppe"><h3>Andere Anlagen</h3><ul class="schlicht">${fremd.map(v => `<li><a href="${VG_HREF(v)}">${de(v.datum)} · ${esc(VG_NAME(v))}</a> ${STAND(v)}</li>`).join('')}</ul></div>` : ''; })()}
      <p class="mut klein">Inbetriebnahme, Unterweisung, Abnahme, Übergabe und Meldertausch entstehen an der Anlage und sind mit dem Auftrag nur verknüpft.</p></div>
    <div id="au-buch"></div>`;
  for (const f of ABSCHNITTE) f($('#au-buch'), au);
}
A.auAnlageNeu = async () => {
  const { waehle } = await import('./suchwahl.js'); const aid = await waehle('anlage', { titel: 'Anlage zum Auftrag hinzufügen' }); if (!aid) return;
  const au = hol(AUID), AN = F.auftragAnlagen(au); if (AN.includes(aid)) { toast('Diese Anlage gehört schon zum Auftrag.'); return; }
  speichere('auftrag', AUID, { anlagen: [...AN, aid], anlage: AN[0] || aid }); UI.neuZeichnen();
};
A.auAnlageWeg = async el => {
  const au = hol(AUID), aid = el.dataset.id;
  if (F.verknuepft(AUID).some(v => v.anlage === aid)) { toast('An dieser Anlage hängen Vorgänge des Auftrags; sie bleibt im Auftrag.', 'fehler'); return; }
  if (!await frage('Anlage entfernen', 'Diese Anlage aus dem Auftrag entfernen?', 'Entfernen')) return;
  const AN = F.auftragAnlagen(au).filter(x => x !== aid); speichere('auftrag', AUID, { anlagen: AN, anlage: AN[0] }); UI.neuZeichnen();
};
/** „＋ Vorgang“: Anlage des Auftrags und Art wählen; der Vorgang entsteht an der Anlage und ist sofort verknüpft */
A.auVorgang = async () => {
  const au = hol(AUID), AN = F.auftragAnlagen(au).filter(hol);
  const ARTEN = [['ibn', 'Inbetriebnahme'], ['meldertausch', 'Meldertausch'], ['errichtung', 'Errichtung / Montage'], ['unterweisung', 'Unterweisung'], ['abnahme', 'Abnahme (Sachverständiger)'], ['uebergabe', 'Übergabe an den Betreiber'], ['instandsetzung', 'Instandsetzung'], ['stoerung', 'Störungseinsatz']];
  const x = await dialog('Vorgang anlegen', `<p class="mut">Der Vorgang entsteht an der gewählten Anlage und ist mit Auftrag ${esc(au.nummer || '')} verknüpft.</p><div class="raster">${felder([['anlage', 'Anlage', 'wahl', { werte: AN.map(a => [a, F.anlageTitel(hol(a))]), pflicht: true, std: AN.length === 1 ? AN[0] : '' }], ['art', 'Art', 'wahl', { werte: ARTEN, pflicht: true }]], {}, 'vg-')}</div>`, { okText: 'Weiter', beiOk: d => { pflicht(d); return lesen(d); } });
  if (!x) return;
  if (x.art === 'ibn') return (await import('./ibn.js')).ibnStarten(x.anlage, { auftrag: AUID });
  if (x.art === 'meldertausch') return (await import('./ibn.js')).meldertauschStarten(x.anlage, { auftrag: AUID });
  return (await import('./einsatz.js')).einsatzNeu(x.anlage, { art: x.art, auftrag: AUID, titel: au.titel || '', techniker: au.techniker });
};
