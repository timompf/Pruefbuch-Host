// BMA Servicebuch – Ringliste und Blockschaltbild-Editor (seit 1.7.0, Spec 6). Teilnehmer aus dem Melderimport liegen in der IBN je Ring
// im Feld tn_<zentrale>_<ring>; das Blockschaltbild ist ein Dokument (art 'blockschaltbild') mit dem Bild (Knoten/Kanten) und wird als
// Dokument mit Kopf aus drei Kacheln gedruckt. Kabeltyp, Farbe und Beschriftung je Verbindung, Module mit Ein-/Ausgängen, Symbol tauschen.
import { A, UI, $, $$, esc, dialog, frage, felder, lesen, pflicht, toast, jetztIso } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as BS from './blockschaltbild.js';

const feldName = (z, r) => `tn_${String(z).replace(/[^A-Za-z0-9]/g, '')}_${String(r).replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 40);
/** Teilnehmer aus einem Import je Ring in die IBN schreiben */
export function teilnehmerSpeichern(pid, T) {
  const R = BS.ringlisteBilden(T || []), neu = {}, p = hol(pid);
  for (const [k, L] of Object.entries(R)) { const [z, r] = k.split('|'); neu[feldName(z, r)] = L; }
  const vorh = {}; for (const f of Object.keys(neu)) if (Array.isArray(p[f])) vorh[f] = p[f];
  const { schreiben, behalten } = BS.ringeAbgleichen(vorh, neu, new Set(Object.keys(p.tnHand || {}).filter(f => p.tnHand[f])));
  if (Object.keys(schreiben).length) speichere('pruefung', pid, schreiben);
  return behalten;
}
export const teilnehmerVon = p => Object.entries(p || {}).filter(([k, v]) => k.startsWith('tn_') && Array.isArray(v)).sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })).map(([k, v]) => ({ feld: k, liste: v }));

// ---------------------------------------------------------------- Ringliste (im Reiter „Anlage“ der IBN)
const RL = { sub: true };
let PID = '';
export function ringlisteBlock(el, p) {
  PID = p.id; const R = teilnehmerVon(p); if (!R.length) return;
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="ringliste"><div class="titelzeile"><h3>Ringliste <small class="mut">für das Blockschaltbild</small></h3><label class="check"><input type="checkbox" data-c="rlSub" ${RL.sub ? 'checked' : ''}> Sub-Adressen vorschlagen</label></div>
    ${R.map(({ feld, liste: L }) => { const sv = RL.sub ? BS.subAdressVorschlaege(L) : [], sicher = L.every(t => t.topologieSicher);
      return `<details class="block" data-feld="${esc(feld)}"><summary>Zentrale ${esc(L[0]?.zentrale)} · Ring ${esc(L[0]?.ring)} – ${L.length} Teilnehmer${sicher ? '' : ' <span class="marke gelb">Adressreihenfolge gilt als Topologie</span>'}</summary>
      ${sv.length ? `<p class="hinweis">Vorschlag: ${sv.map(x => `${esc(L[x.melder].adresse)} + ${esc(L[x.signalgeber].adresse)} <button class="b mini" data-a="rlStapeln" data-feld="${esc(feld)}" data-a1="${x.melder}" data-b="${x.signalgeber}">stapeln</button>`).join(' · ')}</p>` : ''}
      <div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Pos.</th><th>Adresse</th><th>Rolle</th><th>Typ</th><th>MG/Nr.</th><th></th></tr></thead><tbody>${L.map((t, i) => `<tr><td>${i + 1}</td><td>${esc(t.stapel ? t.stapel.map(s => s.adresse).join(' + ') : t.adresse)}</td><td>${esc(t.stapel ? t.stapel.map(s => s.rolle).join(' + ') : t.rolle)}</td><td>${esc(t.typ || '')}</td><td>${t.mg ? `${t.mg}/${t.nr ?? ''}` : ''}</td>
        <td class="aktionen"><button class="b mini" data-a="rlVerschiebe" data-feld="${esc(feld)}" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>↑</button><button class="b mini" data-a="rlVerschiebe" data-feld="${esc(feld)}" data-i="${i}" data-d="1" ${i < L.length - 1 ? '' : 'disabled'}>↓</button>${t.stapel ? `<button class="b mini" data-a="rlEntstapeln" data-feld="${esc(feld)}" data-i="${i}">trennen</button>` : i < L.length - 1 ? `<button class="b mini" data-a="rlStapeln" data-feld="${esc(feld)}" data-a1="${i}" data-b="${i + 1}" title="mit dem nächsten Teilnehmer an einer Ringposition stapeln">stapeln</button>` : ''}</td></tr>`).join('')}</tbody></table></div></details>`; }).join('')}</div>`);
}
const rlSetzen = (feld, f) => { const p = hol(PID), L = p[feld]; speichere('pruefung', PID, { [feld]: f(L), tnHand: { ...(p.tnHand || {}), [feld]: true } }); UI.neuZeichnen(); };   // von Hand bearbeitet: ein erneuter Import ersetzt den Ring nicht
A.rlSub = el => { RL.sub = el.checked; UI.neuZeichnen(); };
A.rlVerschiebe = el => rlSetzen(el.dataset.feld, L => BS.verschiebe(L, +el.dataset.i, +el.dataset.i + +el.dataset.d));
A.rlStapeln = el => rlSetzen(el.dataset.feld, L => BS.stapeln(L, +el.dataset.a1, +el.dataset.b));
A.rlEntstapeln = el => rlSetzen(el.dataset.feld, L => BS.entstapeln(L, +el.dataset.i));

// ---------------------------------------------------------------- Blockschaltbild als Dokument
export function bsbBloecke(bild) { return [{ art: 'kopfdaten' }, ...BS.bsbSeiten(bild, { zeilen: 6, breite: 8 }).map((svg, i) => ({ art: 'svg', titel: i ? '' : bild.titel, svg }))]; }
export function bsbErzeugen(a, p, kopf, art = 'anlage', o = {}) {
  const T = teilnehmerVon(p).flatMap(x => x.liste);
  const bild = art === 'netzwerk' ? BS.netzwerkBild(o.zentralen || [], o.links || []) : art === 'bedienteile' ? BS.bedienteileBild(o) : BS.bildAusAnlage(a, T, o);
  return speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', art: 'blockschaltbild', titel: bild.titel, kopf, bild, bloecke: bsbBloecke(bild), zeit: jetztIso(), von: S.benutzer.name });
}
let DID = '';
/** Editor über dem Dokument: Klick auf Verbindung oder Gerät, Module/Geräte aufnehmen */
export function bsbEditor(el, d, ed) {
  DID = d.id;
  el.insertAdjacentHTML('afterbegin', `<div class="karte" id="bsb-editor"><div class="titelzeile"><h3>Blockschaltbild bearbeiten</h3>${ed ? '<div class="knopfreihe"><button class="b klein" data-a="bsbModul">＋ Modul</button><button class="b klein" data-a="bsbGeraet">＋ Gerät</button><button class="b klein" data-a="bsbOption" data-o="cat7">Cat. 7 / Netzwerk</button><button class="b klein" data-a="bsbOption" data-o="pa">Potentialausgleich</button></div>' : ''}</div>
    <p class="mut klein">${ed ? 'Verbindung antippen: Kabeltyp, Farbe, Beschriftung. Gerät antippen: Symbol tauschen oder entfernen. Das Layout ist fest.' : 'Das Dokument ist gesperrt.'}</p><div class="bsbflaeche" id="bsb-svg">${BS.bsbSvg(d.bild, { breite: 8 })}</div>
    ${ed ? `<details><summary>Verbindungen als Liste (${d.bild.kanten.length})</summary><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>von</th><th>nach</th><th>Kabel</th><th>Beschriftung</th><th></th></tr></thead><tbody>${d.bild.kanten.filter(k => k.art !== 'ring' || k.rueck || k.von === 'BMZ').map(k => { const n = id => { const x = d.bild.knoten.find(y => y.id === id); return x ? (x.mg ? `${x.mg}/${x.nr ?? ''}` : x.name || x.id) : id; }; return `<tr><td>${esc(n(k.von))}</td><td>${esc(n(k.nach))}</td><td>${esc(k.kabel || '')}${k.farbe === 'rot' ? ' <span class="marke rot">rot</span>' : ''}</td><td>${esc(k.text || '')}</td><td><button class="b mini" data-a="bsbKante" data-id="${esc(k.id)}">Bearbeiten</button></td></tr>`; }).join('')}</tbody></table></div></details>` : ''}</div>`);
  if (!ed) return;
  $('#bsb-svg').addEventListener('click', e => { const k = e.target.closest('.kante'), g = e.target.closest('.geraet'); if (k) kanteDialog(k.dataset.id); else if (g) geraetDialog(g.dataset.id); });
}
A.bsbKante = el => kanteDialog(el.dataset.id);
const bildSetzen = bild => { speichere('dokument', DID, { bild, bloecke: bsbBloecke(bild) }); UI.neuZeichnen(); };
async function kanteDialog(id) {
  const d = hol(DID), k = d.bild.kanten.find(x => x.id === id); if (!k) return;
  const x = await dialog('Verbindung', `<div class="raster">${felder([['kabel', 'Kabeltyp', 'liste', { werte: Object.values(BS.KABEL).concat(['LWL', 'JE-H(St)H 2×2×0,8', 'JE-H(St)H FE180/E30 2×2×0,8']) }], ['farbe', 'Farbe', 'wahl', { werte: [['', 'schwarz'], ['rot', 'rot']] }], ['text', 'Beschriftung', 'text', { max: 60 }]], k, 'bk-')}</div>`, { beiOk: dl => lesen(dl) });
  if (x) bildSetzen(BS.kanteSetzen(d.bild, id, x));
}
async function geraetDialog(id) {
  const d = hol(DID), k = d.bild.knoten.find(x => x.id === id); if (!k) return;
  const r = await dialog(`Gerät ${esc(k.mg ? k.mg + '/' + (k.nr ?? '') : k.name || k.typ || '')}`, `<div class="raster">${felder([['symbol', 'Symbol', 'wahl', { werte: F.MELDERTYPEN.map(([t, n]) => [t, `${t} – ${n}`]) }], ['name', 'Bezeichnung', 'text', { max: 60 }]], { symbol: k.symbol || '', name: k.name }, 'bg-')}</div>`, {
    knoepfe: '<button class="b gefahr" value="weg">Entfernen</button><button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>', beiOk: dl => lesen(dl) });
  if (r === 'weg') { if (await frage('Gerät entfernen', 'Dieses Gerät mit seinen Verbindungen aus dem Bild entfernen?', 'Entfernen')) bildSetzen(BS.knotenWeg(d.bild, id)); return; }
  if (!r) return;
  let bild = BS.symbolTauschen(d.bild, id, r.symbol || ''); bild.knoten.find(x => x.id === id).name = r.name || '';
  if (r.symbol && k.mg && k.nr && d.pruefung && r.symbol !== k.typ && await frage('Meldertyp im Entwurf', `Soll der Meldertyp von MG ${k.mg} / Melder ${k.nr} im Entwurf der Inbetriebnahme auch auf ${r.symbol} geändert werden?`, 'Mitändern', 'Nur das Symbol')) {
    const p = hol(d.pruefung), a = hol(p.anlage), { entwurfMitBestand, holeInUmbau } = await import('./entwurf.js');
    let w = entwurfMitBestand(p, a.gruppen); const m = w.gruppen[String(k.mg)]?.melder[String(k.nr)];
    if (m) { if (m.status === 'bestand') w = holeInUmbau(w, [`${k.mg}/${k.nr}`]); w.gruppen[String(k.mg)].melder[String(k.nr)].art = r.symbol; speichere('pruefung', p.id, { ['eg_' + k.mg]: w.gruppen[String(k.mg)] }); toast(`Meldertyp im Entwurf geändert${m.status === 'bestand' ? ' (Melder in die Inbetriebnahme geholt)' : ''}.`); }
  }
  bildSetzen(bild);
}
A.bsbModul = async () => {
  const x = await dialog('Modul aufnehmen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 40 }], ['typ', 'Typ', 'text', { max: 30 }], ['ein', 'Eingänge (je Zeile einer)', 'textlang', { zeilen: 3 }], ['aus', 'Ausgänge (je Zeile einer)', 'textlang', { zeilen: 3 }]], {}, 'bm-')}</div>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (!x) return; const Z = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  bildSetzen(BS.modulHinzu(hol(DID).bild, { name: x.name, typ: x.typ, eingaenge: Z(x.ein), ausgaenge: Z(x.aus) }));
};
A.bsbGeraet = async () => {
  const x = await dialog('Gerät aufnehmen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 40 }], ['typ', 'Typ', 'text', { max: 30 }], ['kabel', 'Kabeltyp', 'text', { max: 40 }]], {}, 'bz-')}</div>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (x) bildSetzen(BS.geraetHinzu(hol(DID).bild, { ...x, rolle: 'zusatz' }));
};
A.bsbOption = el => {
  const d = hol(DID), id = el.dataset.o === 'cat7' ? 'NETZWERK' : 'PA';
  if (d.bild.knoten.some(k => k.id === id)) { bildSetzen(BS.knotenWeg(d.bild, id)); return; }
  const b = JSON.parse(JSON.stringify(d.bild));
  b.knoten.push({ id, name: id === 'PA' ? 'Potentialausgleich' : 'Netzwerk', rolle: 'versorgung' });
  b.kanten.push({ id: 'k' + id, von: 'BMZ', nach: id, kabel: id === 'PA' ? BS.KABEL.pa : BS.KABEL.cat7, text: id === 'PA' ? 'Potentialausgleich' : 'Netzwerkleitung', art: 'versorgung' });
  bildSetzen(b);
};
