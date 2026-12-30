// BMA Servicebuch – Termine im Auftrag (1.9.0, Spec B5): Zweck, Bemerkung, Phase, Uhrzeit von–bis, Serientermine.
// Speicherung im `termin`: Zweck in `art`, Bemerkung in `notiz`, dazu `auftrag`, `vorgang`, `bis`, `serie`, `serieDatum`, `ausnahme`.
import * as VB from './vorbelegung.js';
import { A, UI, $, $$, esc, escz, de, heute, quartalVon, jahrVon, dialog, frage, felder, lesen, pflicht, toast } from './kern.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import * as PH from './phasen.js';
import * as SE from './serie.js';
import { terminTeil, terminSpeichern, terminZeitHtml, folgen, folgeMarke } from './terminzeit.js';
import { letzterTag, artText } from './terminarten.js';
import { technikerFeld, technikerLesen, technikerSetzen } from './zuweisungui.js';

let ANSICHT = 'datum';
const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
/** Reiter Termine des Auftrags: nach Datum (kommend/vergangen) oder nach Phase */
export function termineZeichnen(c, au, P) {
  const T = liste('termin', t => t.auftrag === au.id).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || '')) || String(x.zeit || '').localeCompare(String(y.zeit || '')));
  const h = heute(), ed = F.darf(1), FO = folgen(), pn = id => { const p = P.find(x => x.id === id); return p ? PH.reiterName(p) : ''; };
  const zeile = t => `<tr data-termin="${esc(t.id)}" class="${t.erledigt ? 'erledigt' : ''}"><td>${terminZeitHtml(t)}</td><td>${esc(artText(t))}${folgeMarke(t, FO)}${t.serie ? ' <span class="marke grau" title="Serientermin">↻ Serie</span>' : ''}</td>
    <td>${pn(t.vorgang) ? esc(pn(t.vorgang)) : '<span class="mut">ohne Schritt</span>'}</td><td>${esc(F.terminTechnikerText(t))}</td><td>${escz(t.notiz || '')}</td><td>${ed && F.darfTermin(t) ? `<button class="b mini" data-a="teBearb" data-id="${esc(t.id)}">Bearbeiten</button>` : ''}</td></tr>`;
  const tabelle = (L, id) => L.length ? `<table class="liste eng" id="${id}"><thead><tr><th>Datum</th><th>Zweck</th><th>Schritt</th><th>Techniker</th><th>Bemerkung</th><th></th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table>` : '<p class="leer">Keine Termine.</p>';
  const gruppen = ANSICHT === 'phase' ? [...P.map(p => [PH.reiterName(p), T.filter(t => t.vorgang === p.id)]), ['Ohne Schritt', T.filter(t => !t.vorgang || !P.some(p => p.id === t.vorgang))]].filter(([, L]) => L.length)
    : [['Kommend', T.filter(t => letzterTag(t) >= h)], ['Vergangen', T.filter(t => letzterTag(t) < h).reverse()]];
  c.innerHTML = `<div class="titelzeile"><h2>Termine</h2><div class="knopfreihe"><div class="umschalter" role="group"><button class="b klein ${ANSICHT === 'datum' ? 'aktiv' : ''}" aria-pressed="${ANSICHT === 'datum'}" data-a="teAnsicht" data-v="datum">nach Datum</button><button class="b klein ${ANSICHT === 'phase' ? 'aktiv' : ''}" aria-pressed="${ANSICHT === 'phase'}" data-a="teAnsicht" data-v="phase">nach Schritt</button></div>${ed && F.darfTermin() ? `<button class="b primaer klein" data-a="teNeu" data-auftrag="${esc(au.id)}">＋ Termin</button>` : ''}</div></div>
    <div id="au-termine">${gruppen.length ? gruppen.map(([n, L], i) => `<h3>${esc(n)} <small class="mut">${L.length}</small></h3>${tabelle(L, 'te-g' + i)}`).join('') : '<p class="leer">Noch keine Termine.</p>'}</div>`;
}
A.teAnsicht = el => { ANSICHT = el.dataset.v; UI.neuZeichnen(); };

/** Termin anlegen oder bearbeiten (auch aus „＋ Neu“ einer Auswahl); vor = Vorbelegung { auftrag, vorgang, anlage, art, datum }. → Kennung oder null */
export async function terminDialog(t = null, vor = {}) {
  const auId = t?.auftrag || vor.auftrag, au = hol(auId);
  const P = au ? PH.phasenDesAuftrags(au.id, [...liste('einsatz', e => e.auftrag === au.id).map(e => ({ ...e, quelle: 'einsatz' })), ...liste('pruefung', p => p.auftrag === au.id).map(p => ({ ...p, quelle: 'pruefung' }))]) : [];
  const AN = au ? F.auftragAnlagen(au) : (vor.anlage ? [vor.anlage] : []);
  // Vorgabe 19.12.2026 (22:20): Zweck aus dem Schritt, aus dem der Termin angelegt wird; die Anlage, wenn der Auftrag nur eine hat
  const ph0 = vor.vorgang ? P.find(p => p.id === vor.vorgang) : null, zweck = VB.terminZweck(ph0?.art, F.terminArten('anlage'));
  const w = { art: zweck || 'Sonstiges', datum: heute(), techniker: ZW.fuerTermin(au, vor.anlage || hol(vor.vorgang)?.anlage || AN[0] || ''), ...(AN.length ? { anlage: AN[0] } : {}), ...(vor.vorgang && !vor.anlage && hol(vor.vorgang)?.anlage ? { anlage: hol(vor.vorgang).anlage } : {}), ...vor, ...(t || {}), wdh: '' };   // aus einer Phase: deren Anlage
  let id = null;
  const T = terminTeil('te-', w, { t, artTyp: 'liste', einzeln: d => !!t?.serie || !!$('#te-wdh', d)?.value });   // Serientermine: ein Tag, ohne Folgetermine
  const ok = await dialog(t ? 'Termin bearbeiten' : 'Termin', `<div class="raster">${T.artHtml}${technikerFeld(w.techniker, { id: 'te-techniker', werte: F.techniker() })}${felder([
      ['anlage', 'Anlage', 'wahl', { optional: true, werte: AN.map(a => [a, hol(a) ? F.anlageTitel(hol(a), true) : a]) }], ['vorgang', 'Schritt', 'wahl', { optional: true, leer: 'ohne Schritt', werte: P.map(p => [p.id, PH.reiterName(p) + (p.titel ? ' · ' + p.titel : '')]) }],
      ], w, 'te-')}</div>${T.zeitHtml}${T.folgeHtml}
    <div class="raster tz-ende">${felder([['notiz', 'Bemerkung', 'textlang', { zeilen: 2, max: 2000, optional: true }], ...(t ? [['erledigt', 'erledigt', 'check']] : [['wdh', 'Wiederholung', 'wahl', { optional: true, werte: [['', 'keine'], ...Object.entries(SE.REGELN)] }]])], w, 'te-')}
    ${t ? '' : `<div class="feld breit" id="te-serie" hidden><span>Serie</span><div class="knopfreihe" id="te-tage">${WT.map((n, i) => `<label class="check"><input type="checkbox" value="${i + 1}"> ${n}</label>`).join('')}</div>
      <label>alle <input id="te-n" inputmode="numeric" size="3" value="2"> Wochen</label>
      <div class="knopfreihe"><label class="check"><input type="radio" name="te-ende" value="anzahl" checked> Ende nach <input id="te-anzahl" inputmode="numeric" size="4" value="10"> Terminen</label>
      <label class="check"><input type="radio" name="te-ende" value="datum"> Ende am <input type="date" id="te-endedatum"></label></div><small class="mut">Höchstens 2 Jahre bzw. 366 Termine.</small></div>`}</div>`, {
    knoepfe: `${t ? `<button class="b gefahr" value="weg">${t.serie ? 'Absagen' : 'Löschen'}</button>` : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: async d => {
      pflicht(d); const x = { ...lesen(d), techniker: technikerLesen(d) };
      const Z = T.werte(d), z = Z.felder;
      const felderT0 = { auftrag: auId || '', techniker: x.techniker || '' };
      if (!F.darfTermin(felderT0) || (t && !F.darfTermin(t))) throw new Error('Diesen Termin darfst du nicht planen: nur eigene Termine (als Techniker eingetragen oder zu einem Auftrag, für den du zuständig bist). Einstellungen › Benutzer & Rechte › Rechte.');
      const felderT = { auftrag: auId || '', vorgang: x.vorgang || '', anlage: x.anlage || AN[0] || '', ...z, techniker: x.techniker || '', notiz: x.notiz || '', jahr: jahrVon(z.datum), quartal: quartalVon(z.datum),
        ...(t?.folge && t.folge !== t.id && t.quartal && F.terminMitQuartal(z.art) ? { jahr: t.jahr, quartal: t.quartal } : {}) };      // Folgetermin einer Prüfung: gehört weiter zum Quartal des ersten Termins
      if (t) {
        if (!t.serie) { id = terminSpeichern(t, { ...felderT, erledigt: !!x.erledigt }, Z.folgen); return 'ok'; }
        if (Object.entries(felderT).every(([k, v]) => String(t[k] ?? '') === String(v ?? ''))) { speichere('termin', t.id, { erledigt: !!x.erledigt }); id = t.id; return 'ok'; }   // nur „erledigt“ geändert: ohne Rückfrage, nur dieser Termin
        const wahl = await dialog('Serientermin ändern', '<p>Nur diesen Termin ändern oder diesen und alle folgenden der Serie?</p>', { knoepfe: '<button type="button" class="b" data-zu>Abbrechen</button><button class="b" value="einzeln">Nur dieser Termin</button><button class="b primaer" value="folgende">Dieser und alle folgenden</button>' });
        if (!wahl) return false;
        if (wahl === 'einzeln') { speichere('termin', t.id, { ...felderT, erledigt: !!x.erledigt, ausnahme: true }); id = t.id; return 'ok'; }
        id = serieAbHier(t, felderT); return 'ok';
      }
      if (!x.wdh) { id = terminSpeichern(null, { ...felderT, erledigt: false }, Z.folgen); return 'ok'; }
      const regel = regelLesen(d, x.wdh), daten = SE.vorkommen(regel, x.datum);
      const sid = speichere('terminserie', null, { auftrag: auId || '', vorgang: felderT.vorgang, anlage: felderT.anlage, zweck: x.art, zeit: felderT.zeit, bis: felderT.bis, techniker: felderT.techniker, notiz: felderT.notiz, ab: x.datum, regel });
      for (const dt of daten) speichere('termin', null, { ...felderT, datum: dt, jahr: jahrVon(dt), quartal: quartalVon(dt), serie: sid, serieDatum: dt, erledigt: false });
      id = sid; toast(`${daten.length} Termine angelegt.`); return 'ok';
    } }, d => {
    T.start(d); if (t || !au) return;
    let vorschlag = ZW.namenText(w.techniker);      // andere Anlage oder anderer Schritt: der Vorschlag folgt, bis jemand die Techniker selbst ändert
    d.addEventListener('change', e => {
      if (!['te-anlage', 'te-vorgang'].includes(e.target.id)) return;
      queueMicrotask(() => { const neu = ZW.fuerTermin(au, $('#te-anlage', d).value || AN[0] || ''); if (ZW.namenText(technikerLesen(d)) !== vorschlag) return; if (ZW.namenText(neu) !== vorschlag) technikerSetzen(d, neu); vorschlag = ZW.namenText(neu); });
    });
  });
  if (ok === 'weg' && t) {
    if (!await frage(t.serie ? 'Termin absagen' : 'Termin löschen', t.serie ? 'Diesen Termin der Serie absagen? Die übrigen Termine bleiben.' : 'Diesen Termin löschen?', t.serie ? 'Absagen' : 'Löschen')) return null;
    if (t.serie && hol(t.serie)) speichere('terminserie', t.serie, { [SE.auslassFeld(t.serieDatum || t.datum)]: true });
    loesche(t.id); return null;
  }
  return ok ? id : null;
}
function regelLesen(d, art) {
  const tage = $$('#te-tage input:checked', d).map(i => +i.value), endeArt = $('input[name=te-ende]:checked', d)?.value;
  return { art, ...(tage.length ? { tage } : {}), ...(art === 'nwochen' ? { n: +$('#te-n', d).value } : {}), ende: endeArt === 'datum' ? { datum: $('#te-endedatum', d).value } : { anzahl: +$('#te-anzahl', d).value } };
}
/** „Dieser und alle folgenden“: Serie ab dem Datum dieses Vorkommens teilen; die neuen Werte gelten für die folgenden Vorkommen */
function serieAbHier(t, felderT) {
  const s = hol(t.serie); if (!s) { speichere('termin', t.id, { ...felderT, ausnahme: true }); return t.id; }
  const ab = t.serieDatum || t.datum, neuAb = felderT.datum !== t.datum ? felderT.datum : null;
  const r = SE.serieTeilen(s, liste('termin', x => x.serie === s.id), ab, null, SE.ausgelassen(s), { neuAb, ohne: t.id });
  speichere('terminserie', s.id, { regel: r.alteSerie.regel });
  const { vorgang, anlage, zeit, bis, techniker, notiz, auftrag } = felderT;
  const nid = speichere('terminserie', null, { ...r.neueSerie, zweck: felderT.art, vorgang, anlage, zeit, bis, techniker, notiz, auftrag, ...Object.fromEntries(r.auslassen.map(x => [SE.auslassFeld(x), true])) });
  for (const x of r.loeschen) loesche(x);
  for (const u of r.umhaengen) speichere('termin', u.id, { serie: nid, serieDatum: u.serieDatum });   // erledigte und einzeln geänderte bleiben, gehören jetzt zur neuen Serie
  for (const dt of r.anlegen) speichere('termin', null, { ...felderT, datum: dt, jahr: jahrVon(dt), quartal: quartalVon(dt), serie: nid, serieDatum: dt, erledigt: false });
  return nid;
}
A.teNeu = async el => { if (await terminDialog(null, { auftrag: el.dataset.auftrag })) UI.neuZeichnen(); };
A.teBearb = async el => { const t = hol(el.dataset.id); if (t) { await terminDialog(t); UI.neuZeichnen(); } };
document.addEventListener('change', e => { if (e.target?.id === 'te-wdh') { const s = $('#te-serie'); if (s) s.hidden = !e.target.value; const n = $('#te-n')?.closest('label'); if (n) n.hidden = e.target.value !== 'nwochen'; } });
// Phase im Termindialog gewählt: Anlage der Phase übernehmen (Nacharbeit 1.9.0)
document.addEventListener('change', e => { if (e.target?.id !== 'te-vorgang' || !e.target.value) return; const an = hol(e.target.value)?.anlage, s = $('#te-anlage'); if (an && s && [...s.options].some(o => o.value === an)) s.value = an; });
