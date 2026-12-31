// BMA Servicebuch – Einstellungen › Kataloge › Checklisten & TAB: Punkte als Liste bearbeiten (29.12.2026, vorher ein Textfeld mit Kürzeln).
// Bearbeitet wird eine Arbeitskopie, übernommen mit „Speichern“; Gruppen und Punkte behalten beim Umformulieren und Verschieben ihre Kennung.
import { A, UI, $, esc, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, wachsen } from './kern.js';
import { hol, speichere } from './speicher.js';
import { arbeitskopie, verlassenFragen } from './ungespeichert.js';
import * as CL from './checklisten.js';
import * as F from './fach.js';
import { PAPIERKORB } from './loeschknopf.js';

const CK = { liste: 'unterweisung', art: 'bma', L: null };   // L: Arbeitskopie, solange etwas geändert ist
arbeitskopie(() => CK.L ? 'Checklisten & TAB' : '', () => { CK.L = null; });
const LISTEN = { unterweisung: 'Unterweisung', uebergabe: 'Übergabe', ibn: 'Abnahme & Aufschaltung (Feuerwehr)', nsl: 'Aufschaltung zur NSL' };
const ARTEN = { bma: 'Brandmeldeanlage', saa: 'Sprachalarmierung / ELA', ema: 'Einbruchmeldeanlage', rwa: 'RWA', sibe: 'Sicherheitsbeleuchtung', fsa: 'Feststellanlage', sonst: 'Sonstige' };
/** Katalog der IBN zur gewählten Anlagenart (für die mitgelieferte Liste „Abnahme & Aufschaltung“) */
const katalog = () => F.KAT?.ibn?.[{ bma: 'BMA', saa: 'SAA', ema: 'EMA', rwa: 'RWA', sibe: 'SIBE', fsa: 'FSA' }[CK.art] || 'ALLG'];
const gueltig = () => CL.vorgabeFuer(CK.liste, CK.art, hol('checklisten') || {}, katalog());
const kopie = () => CK.L ??= JSON.parse(JSON.stringify(gueltig()));
const optionen = (W, w) => Object.entries(W).map(([k, n]) => `<option value="${k}" ${k === w ? 'selected' : ''}>${esc(n)}</option>`).join('');

export function checklistenKarte() {
  const L = CK.L || gueltig(), eigene = !!hol('checklisten')?.[CK.liste]?.[CK.art]?.length, letzte = L.length - 1;
  const knopf = (a, g, p, text, name, an = true) => `<button type="button" class="b mini" data-a="${a}" data-g="${g}"${p === null ? '' : ` data-p="${p}"`} ${an ? '' : 'disabled'} aria-label="${name}">${text}</button>`;
  const zeile = (p, gi, pi, n) => { const d = `data-c="cePunkt" data-i="cePunkt" data-g="${gi}" data-p="${pi}"`;
    return `<tr><td><textarea class="wachs" rows="1" maxlength="300" ${d} data-f="text" aria-label="Punkt">${esc(p.text)}</textarea></td>
      <td><select data-c="cePunkt" data-g="${gi}" data-p="${pi}" data-f="kat" aria-label="Kennzeichen">${optionen(CL.KATEGORIEN, p.kat)}</select></td>
      <td><input value="${esc(p.norm || '')}" maxlength="80" ${d} data-f="norm" aria-label="Normbezug"></td>
      <td class="aktionen">${knopf('ceAuf', gi, pi, '↑', 'nach oben', gi > 0 || pi > 0)}${knopf('ceAb', gi, pi, '↓', 'nach unten', gi < letzte || pi < n - 1)}<button type="button" class="b loesch" data-a="ceWeg" data-g="${gi}" data-p="${pi}" aria-label="${esc(p.text || 'Leerer Punkt')}: Punkt entfernen" title="Punkt entfernen">×</button></td></tr>`; };
  return `<div class="karte" id="ck-karte"><h3>Checkliste bearbeiten</h3><div class="werkzeug"><select data-c="ckListe" id="ck-liste" aria-label="Checkliste">${optionen(LISTEN, CK.liste)}</select>
      <select data-c="ckArt" id="ck-art" aria-label="Anlagenart">${optionen(CK.liste === 'ibn' ? { bma: ARTEN.bma } : ARTEN, CK.art)}</select>
      <span class="marke ${eigene ? 'blau' : 'grau'}">${eigene ? 'eigene Liste' : 'mitgelieferte Vorgabe (Recherche, bis zur eigenen Liste)'}</span></div>
    <p class="mut klein">Wirkt auf offene Schritte. Umformulierte Punkte behalten ihre Haken, für andere Inhalte einen neuen Punkt anlegen.</p>
    ${L.map((g, gi) => `<div class="keblock ck-block"><div class="titelzeile"><input class="ketitel" value="${esc(g.gruppe)}" data-c="ceGruppe" data-i="ceGruppe" data-g="${gi}" aria-label="Name der Gruppe" maxlength="120">
      <div class="knopfreihe">${knopf('ceGAuf', gi, null, '↑', 'Gruppe nach oben', gi > 0)}${knopf('ceGAb', gi, null, '↓', 'Gruppe nach unten', gi < letzte)}<button type="button" class="b loesch" data-a="ceGWeg" data-g="${gi}" aria-label="${esc(g.gruppe)}: Gruppe entfernen" title="Gruppe entfernen">${PAPIERKORB}</button></div></div>
      ${g.punkte.length ? `<table class="liste eng"><thead><tr><th>Punkt</th><th>Kennzeichen</th><th>Normbezug</th><th></th></tr></thead><tbody>${g.punkte.map((p, pi) => zeile(p, gi, pi, g.punkte.length)).join('')}</tbody></table>` : '<p class="leer">Noch keine Punkte.</p>'}
      <p class="knopfreihe links"><button type="button" class="b klein" data-a="ceNeu" data-g="${gi}">＋ Punkt</button><button type="button" class="b klein" data-a="ceMehrere" data-g="${gi}">＋ Mehrere …</button></p></div>`).join('')}
    <p><button type="button" class="b" data-a="ceGNeu">＋ Gruppe</button></p>
    <p class="knopfreihe links"><button class="b primaer" data-a="ckSpeichern">Speichern</button>${eigene ? '<button class="b" data-a="ckVorgabe">Mitgelieferte Vorgabe wiederherstellen</button>' : ''} <span class="mut" id="ck-m">${CK.L ? 'Noch nicht gespeichert.' : ''}</span></p>
    <p class="mut klein">TAB-Datei: Stand ${esc(F.TAB?.stand || '–')}.</p></div>`;
}
/** neu zeichnen und den Fokus auf das Element setzen, das zur Änderung gehört (Selektoren in der Karte, der erste bedienbare gilt) */
const neu = (...fokus) => { UI.neuZeichnen(); setTimeout(() => { const e = fokus.map(s => $(`#ck-karte ${s}:not(:disabled)`)).find(Boolean); e?.focus({ preventScroll: true }); e?.scrollIntoView({ block: 'nearest' }); }, 60); };
const offen = () => { const m = $('#ck-m'); if (m) m.textContent = 'Noch nicht gespeichert.'; };
A.cePunkt = el => { const p = kopie()[+el.dataset.g]?.punkte[+el.dataset.p]; if (p) p[el.dataset.f] = el.value; offen(); };
A.ceGruppe = el => { const g = kopie()[+el.dataset.g]; if (g) g.gruppe = el.value; offen(); };
const schieben = (el, r) => { const z = CL.punktSchieben(kopie(), +el.dataset.g, +el.dataset.p, r); if (z) neu(`[data-a="${r < 0 ? 'ceAuf' : 'ceAb'}"][data-g="${z[0]}"][data-p="${z[1]}"]`, `[data-a="${r < 0 ? 'ceAb' : 'ceAuf'}"][data-g="${z[0]}"][data-p="${z[1]}"]`); };
A.ceAuf = el => schieben(el, -1);
A.ceAb = el => schieben(el, 1);
A.ceWeg = el => { const g = +el.dataset.g; kopie()[g].punkte.splice(+el.dataset.p, 1); neu(`[data-a="ceNeu"][data-g="${g}"]`); };
A.ceNeu = el => { const g = +el.dataset.g, P = kopie()[g].punkte; P.push(CL.neuerPunkt('', 'E')); neu(`textarea[data-g="${g}"][data-p="${P.length - 1}"]`); };
A.ceMehrere = async el => {
  const g = +el.dataset.g, r = await dialog('Mehrere Punkte hinzufügen', `<div class="raster">${felder([['zeilen', 'Je Zeile ein Punkt', 'textlang', { zeilen: 8, pflicht: true }], ['kat', 'Kennzeichen', 'wahl', { werte: Object.entries(CL.KATEGORIEN) }]], { kat: 'E' })}</div>`, {
    okText: 'Hinzufügen', beiOk: d => { pflicht(d); const x = lesen(d); return { kat: x.kat, Z: x.zeilen.split(/\r?\n/).map(z => z.trim()).filter(Boolean) }; } });
  if (!r) return;
  kopie()[g].punkte.push(...r.Z.map(z => CL.neuerPunkt(z, r.kat))); toast(`${mehrzahl(r.Z.length, 'Punkt', 'Punkte')} hinzugefügt.`); neu(`[data-a="ceNeu"][data-g="${g}"]`);
};
const gruppeSchieben = (el, r) => { const L = kopie(), i = +el.dataset.g, j = i + r; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; neu(`[data-a="${r < 0 ? 'ceGAuf' : 'ceGAb'}"][data-g="${j}"]`, `[data-a="${r < 0 ? 'ceGAb' : 'ceGAuf'}"][data-g="${j}"]`); };
A.ceGAuf = el => gruppeSchieben(el, -1);
A.ceGAb = el => gruppeSchieben(el, 1);
A.ceGNeu = () => { const L = kopie(); L.push({ gruppe: '', punkte: [CL.neuerPunkt('', 'E')] }); neu(`.ketitel[data-g="${L.length - 1}"]`); };
A.ceGWeg = async el => {
  const i = +el.dataset.g, g = (CK.L || gueltig())[i];
  if (g.punkte.some(p => p.text) && !await frage('Gruppe entfernen', `Gruppe „${g.gruppe}“ mit ${mehrzahl(g.punkte.length, 'Punkt', 'Punkten')} entfernen?`, 'Entfernen')) return;
  kopie().splice(i, 1); neu('[data-a="ceGNeu"]');
};
const wechsel = async (el, k) => { if (await verlassenFragen()) { CK[k] = el.value; if (CK.liste === 'ibn') CK.art = 'bma'; } UI.neuZeichnen(); };
A.ckListe = el => wechsel(el, 'liste');
A.ckArt = el => wechsel(el, 'art');
A.ckSpeichern = () => {
  let L; try { L = CL.listePruefen(CK.L || gueltig()); } catch (e) { toast(e.message, 'fehler'); return; }
  speichere('einstellung', 'checklisten', { [CK.liste]: { ...(hol('checklisten')?.[CK.liste] || {}), [CK.art]: L } }); CK.L = null; toast('Checkliste gespeichert.'); UI.neuZeichnen();
};
A.ckVorgabe = async () => {
  if (!await frage('Vorgabe wiederherstellen', 'Die eigene Liste durch die mitgelieferte Vorgabe ersetzen?', 'Ersetzen')) return;
  CK.L = null; const L = { ...(hol('checklisten')?.[CK.liste] || {}) }; delete L[CK.art]; speichere('einstellung', 'checklisten', { [CK.liste]: L }); UI.neuZeichnen();
};
