// BMA Servicebuch – Kontrollliste der Melderprüfung (seit 1.7.0, Spec 1.4): abgehakte Reihenfolge 1-zu-1 gegen den Ereignisspeicher,
// von Hand oder per Import (je Melder zählt die erste Auslösung). Abweichungen werden markiert (Felder u_<mg>) und müssen erneut
// geprüft werden; sie erzeugen keinen Mangel.
import { A, UI, $, esc, toast, mehrzahl, frage } from './kern.js';
import { hol, liste, speichere } from './speicher.js';
import * as R from './reihenfolge.js';

const erg = p => { const o = {}; for (const [k, v] of Object.entries(p)) if (k.startsWith('m_') && v) for (const [nr, e] of Object.entries(v)) o[`${k.slice(2)}/${nr}`] = e; return o; };
/** abgehakte Reihenfolge: Schlüssel nach pos */
export const abgehakt = p => Object.entries(erg(p)).filter(([, e]) => e && (e.e === 'ok' || e.e === 'mangel')).sort((a, b) => (a[1].pos || 0) - (b[1].pos || 0) || String(a[1].ts).localeCompare(String(b[1].ts))).map(([k]) => k);
/** Reihenfolge laut Ereignisspeicher: Import zu dieser Prüfung (erste Auslösung je Melder), sonst von Hand (Feld klHand) */
export function speicherFolge(p) {
  const ev = liste('ereignisse', e => e.pruefung === p.id).flatMap(r => r.ev || []);
  if (ev.length) return { quelle: 'Import', keys: R.ersteAusloesungen(ev).map(x => x.key) };
  const h = String(p.klHand || '').split(/[\s,;]+/).map(s => s.trim()).filter(s => /^\d+\/\d+$/.test(s)).map(s => s.split('/').map(Number).join('/'));
  return { quelle: h.length ? 'von Hand' : '', keys: h };
}
export function kontrollAbgleich(p, nur = null) {
  const set = nur ? new Set(nur) : null, s = speicherFolge(p);
  const keys = set ? s.keys.filter(k => set.has(k)) : s.keys;
  return { ...R.reihenfolgeAbgleichen(abgehakt(p), keys), quelle: s.quelle };
}
let PID = '';
/** Block der Kontrollliste; nur = Melderschlüssel des Prüfumfangs (IBN) oder null */
export function kontrollBlock(el, p, nur = null) {
  PID = p.id;
  const r = kontrollAbgleich(p, nur), z = r.zeilen;
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="kontrollliste"><div class="titelzeile"><h3>Kontrollliste <small class="mut">Abgleich mit dem Ereignisspeicher${r.quelle ? ' · ' + esc(r.quelle) : ''}</small></h3>
    <div class="knopfreihe"><button class="b" data-a="klImport">Ereignisspeicher importieren</button><button class="b" data-a="klHand">Von Hand eintragen</button>${z.length ? `<button class="b" data-a="klMarkieren">Abweichungen markieren</button><button class="b" data-a="klAngleichen">Angleichen …</button>` : ''}</div></div>
    ${r.quelle ? `<p id="kl-muster" class="${r.muster === 'gleich' ? '' : 'rot'}"><b>${esc(R.MUSTER_TEXT[r.muster])}</b>${r.muster === 'verschoben' ? ` um ${r.versatz}` : ''}${r.muster !== 'gleich' ? ' – Abweichungen erzeugen keinen Mangel; markiere sie und prüfe die Melder erneut. Neuprüfung aller unsicheren Melder wird empfohlen.' : ''}</p>
    <div class="tabelle-rahmen"><table class="liste eng" id="kl-tabelle"><thead><tr><th>Reihenfolge</th><th>Melder</th><th>Abgehakt</th><th>Ereignisspeicher</th><th>Abgleich</th></tr></thead><tbody>
    ${z.map(x => `<tr class="${x.s === 'gleich' ? '' : x.s === 'extra' ? 'mut' : 'warn'}" data-s="${x.s}"><td>${x.pos}</td><td>${esc(x.abgehakt || x.speicher || '')}</td><td>${esc(x.abgehakt || '–')}</td><td>${esc(x.speicher || '–')}</td><td>${esc(R.S_TEXT[x.s])}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="mut klein">Noch kein Ereignisspeicher zu dieser Prüfung. Importiere die Datei der Zentrale oder trage die Reihenfolge von Hand ein (z. B. „1/1, 1/2, 2/1“).</p>'}</div>`);
}
function markiere(keys) {
  const je = {}; for (const k of keys) { const [mg, nr] = k.split('/'); (je[mg] = je[mg] || { ...(hol(PID)['u_' + mg] || {}) })[nr] = true; }
  const f = {}; for (const [mg, v] of Object.entries(je)) f['u_' + mg] = v; if (Object.keys(f).length) speichere('pruefung', PID, f);
}
A.klImport = async () => { const { ereignisImportDialog } = await import('./importe.js'); ereignisImportDialog(hol(PID).anlage, PID, { nurSpeichern: true }); };
A.klHand = async () => {
  const { dialog } = await import('./kern.js');
  const ok = await dialog('Reihenfolge laut Ereignisspeicher', `<p class="mut">Melder in der Reihenfolge der ersten Auslösung, getrennt durch Komma oder Zeilenumbruch, z. B. „1/1, 1/2, 2/1“.</p><textarea id="kl-hand" rows="6" class="voll">${esc(hol(PID).klHand || '')}</textarea>`, { beiOk: d => { speichere('pruefung', PID, { klHand: $('#kl-hand', d).value.trim() }); return 'ok'; } });
  if (ok) UI.neuZeichnen();
};
A.klMarkieren = () => {
  const p = hol(PID), a = hol(p.anlage), r = kontrollAbgleich(p, KL_NUR(p, a)), ab = R.abweichend(r);
  markiere(ab); toast(ab.length ? `${mehrzahl(ab.length, 'Melder', 'Melder')} zum erneuten Prüfen markiert (kein Mangel).` : 'Keine Abweichungen.'); UI.neuZeichnen();
};
A.klAngleichen = async () => {
  const { dialog, felder, lesen } = await import('./kern.js');
  const p = hol(PID), a = hol(p.anlage), r = kontrollAbgleich(p, KL_NUR(p, a));
  const v = await dialog('Angleichen', `<p class="mut">Verrutscht die Zuordnung um n Stellen, gleicht dieser Schritt sie an. Nur die dadurch entfallenen Melder musst du neu prüfen.</p>${felder([['n', 'Versatz (Stellen, auch negativ)', 'zahl', { std: String(r.versatz || 1) }]])}`, { okText: 'Angleichen', beiOk: d => +lesen(d).n || 0 });
  if (!v) return;
  const x = R.verschiebungAnwenden(abgehakt(p), v);
  markiere(x.entfallen); toast(`${mehrzahl(x.entfallen.length, 'Melder entfällt', 'Melder entfallen')} – bitte neu prüfen.`); UI.neuZeichnen();
};
/** Prüfumfang für den Abgleich (IBN: nur Prüfumfang) – setzt ibn.js */
export let KL_NUR = () => null;
export const klNurSetzen = f => { KL_NUR = f; };
