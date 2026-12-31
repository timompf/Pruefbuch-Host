// BMA Servicebuch – Kataloge und Dokumente: Prüfregeln (Fristen, Prüfergebnisse), Angaben der Firma; Import-Begriffe und Word-Vorlagen
import { A, UI, $, esc, de, toast, frage, dateiWahl, herunterladen, listenAttr } from './kern.js';
import { hol, speichere, api, dateiAblegen, dateienWacht } from './speicher.js';
import * as F from './fach.js';
import * as PERG from './pruefergebnis.js';
import { KOPF, NAMEN } from './kundenplan.js';
import { VORLAGEN } from './word.js';
import { anleitungLink } from './wiki.js';
import * as IBG from './importbegriffe.js';
import { arbeitskopie, gespeichert } from './ungespeichert.js';
import { PAPIERKORB } from './loeschknopf.js';

// Form: Felder in Reihen, Lebensdauer der Melder als Zeilen (Typ, Hersteller, Jahre, ✕)
// mit „＋ Zeile“, Prüfergebnisse mit „Vorgabe wiederherstellen“, unten „Speichern“ mit Rückmeldung daneben.
let VG = null;
addEventListener('hashchange', () => { VG = null; });
arbeitskopie(() => VG?.neu ? 'Prüfregeln' : '', () => { VG = null; });
const vgZeilen = () => {
  const H = [...new Set([...F.anlagen().map(a => a.hersteller), ...F.herstellerListe()].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  return (VG.ml.length ? VG.ml.map((m, i) => `<div class="vgmat"><select data-c="vgMl" data-i="vgMl" data-n="${i}" data-f="typ" aria-label="Meldertyp">${[...new Set([...F.MELDERTYPEN.map(t => t[0]), m.typ].filter(Boolean))].map(t => `<option ${t === m.typ ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <input data-i="vgMl" data-n="${i}" data-f="her" ${listenAttr('vg-hl')} value="${esc(m.her || '')}" placeholder="alle Hersteller" maxlength="40" aria-label="Hersteller">
    <input data-i="vgMl" data-n="${i}" data-f="j" type="number" min="1" max="40" step="1" inputmode="numeric" value="${esc(m.j)}" aria-label="Jahre">
    <button type="button" class="b loesch" data-a="vgMlWeg" data-n="${i}" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></div>`).join('') : '<p class="mut">Keine Lebensdauer hinterlegt – es gilt nur die Frist der Meldegruppe.</p>')
    + `<datalist id="vg-hl">${H.map(h => `<option value="${esc(h)}">`).join('')}</datalist>`;
};
/** Lastenheft 16.12.2026 (2.2): Vorschlagsliste „Prüfergebnisse“ – Text und Kategorie je Zeile */
const peZeilen = () => VG.pe.map((e, i) => `<div class="vgmat vgpe"><input data-i="vgPe" data-n="${i}" data-f="t" value="${esc(e.t)}" maxlength="80" aria-label="Prüfergebnis ${i + 1}">
  <select data-c="vgPe" data-n="${i}" data-f="k" aria-label="Kategorie ${i + 1}">${[...PERG.KATEGORIEN, 'sonstiges'].map(k => `<option value="${k}" ${k === e.k ? 'selected' : ''}>${esc(PERG.KATEGORIE_NAMEN[k])}</option>`).join('')}</select>
  <button type="button" class="b loesch" data-a="vgPeWeg" data-n="${i}" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></div>`).join('');
/** Einstellungen › Kataloge › Prüfregeln (bis 20.12.2026 „Vorgaben“): Lebensdauer der Melder, Akkus, Prüfergebnisse der Melder */
export function fristenAnsicht(c) {
  const v = F.vorgaben();
  if (!VG) VG = { ml: v.lebensdauer.map(m => ({ ...m })), pe: F.pruefergebnisse(), akku: v.akkuJahre, ohne: v.ohneKomp, m: '' };
  c.innerHTML = `<h2>Prüfregeln</h2><p class="mut">Austauschfristen für die Planung und die Vorschläge beim Prüfen der Melder. Gilt für alle Geräte.</p>
    <div class="karte" id="vgbc">
    <h3>Lebensdauer der Melder</h3><p class="mut klein">Je Meldertyp, auf Wunsch je Hersteller (leer = alle Hersteller). Gilt, wenn bei der Meldegruppe keine Frist eingetragen ist.</p>
    <div id="vg-ml">${vgZeilen()}</div><p><button type="button" class="b mini" data-a="vgMlNeu">＋ Zeile</button></p>
    <div class="raster"><label class="feld"><span>Rauchmelder ohne Verschmutzungskompensation (Jahre)</span><input id="vg-ohne" data-i="vgZahl" data-f="ohne" type="number" min="1" max="40" step="1" inputmode="numeric" value="${esc(VG.ohne)}"></label>
      <label class="feld"><span>Akkus: Austausch nach (Jahre ab Einbau)</span><input id="vg-akku" data-i="vgZahl" data-f="akku" type="number" min="1" max="20" step="1" inputmode="numeric" value="${esc(VG.akku)}"></label></div>
    <h3>Prüfergebnisse der Melder</h3>${anleitungLink('bedienung-pruefvorgaben')}<p class="mut klein">Vorschläge in der Melder-Matrix; die Kategorie bestimmt, wie ein Ergebnis zählt.</p>
    <div id="vg-pe">${peZeilen()}</div><p class="knopfreihe links"><button type="button" class="b mini" data-a="vgPeNeu">＋ Zeile</button><button type="button" class="b mini" data-a="vgPeStd">Vorgabe wiederherstellen</button></p>
    <p class="knopfreihe links"><button class="b primaer" data-a="vgSpeichern">Speichern</button> <span id="vg-m" class="mut">${esc(VG.m)}</span></p></div>`;
  VG.m = '';
}
/** Karte „Firma“ unter Einstellungen › Dokumente › Logo: Firmenname und übliche Form der Nachweise */
export function firmaVorgabenHtml() {
  const v = F.vorgaben();
  return `<div class="karte" id="vg-firma-karte" data-sichern="Firma"><h3>Firma</h3><div class="raster">
      <label class="feld"><span>Firmenname</span><input id="vg-firma" maxlength="60" value="${esc(v.firma)}"><small class="mut">für Anlagenschilder mit QR-Code und den Fuß der Protokolle</small></label>
      <label class="feld"><span>Nachweise üblicherweise</span><select id="vg-nachweis"><option value="programm" ${v.nachweis !== 'papier' ? 'selected' : ''}>im Programm</option><option value="papier" ${v.nachweis === 'papier' ? 'selected' : ''}>auf Papier</option></select><small class="mut">Vorbelegung für Unterschrift, Stunden- und Arbeitsnachweis, je Einsatz änderbar.</small></label></div>
    <p class="knopfreihe links"><button class="b primaer" data-a="vgFirma">Speichern</button></p></div>`;
}
A.vgFirma = () => { speichere('einstellung', 'vorgaben', { firma: $('#vg-firma').value.trim().slice(0, 60), nachweis: $('#vg-nachweis').value === 'papier' ? 'papier' : 'programm' }); gespeichert(); toast('Angaben der Firma gespeichert.'); };
A.vgZahl = el => { VG[el.dataset.f] = el.value; VG.neu = true; };
A.vgMl = el => { const m = VG.ml[+el.dataset.n]; if (m) { m[el.dataset.f] = el.value; VG.neu = true; } };
A.vgMlNeu = () => { VG.ml.push({ typ: F.MELDERTYPEN[0][0], her: '', j: 8 }); VG.neu = true; $('#vg-ml').innerHTML = vgZeilen(); };
A.vgMlWeg = el => { VG.ml.splice(+el.dataset.n, 1); VG.neu = true; $('#vg-ml').innerHTML = vgZeilen(); };
A.vgPe = el => { const e = VG.pe[+el.dataset.n]; if (e) { e[el.dataset.f] = el.value; VG.neu = true; } };
A.vgPeNeu = () => { VG.pe.push({ t: '', k: 'mangel' }); VG.neu = true; $('#vg-pe').innerHTML = peZeilen(); };
A.vgPeWeg = el => { VG.pe.splice(+el.dataset.n, 1); VG.neu = true; $('#vg-pe').innerHTML = peZeilen(); };
A.vgPeStd = () => { VG.pe = PERG.ERGEBNISSE_VORGABE.map(e => ({ ...e })); VG.neu = true; $('#vg-pe').innerHTML = peZeilen(); $('#vg-m').textContent = 'Vorgabe eingesetzt – mit „Speichern“ übernehmen.'; };
A.vgSpeichern = () => {
  const leb = [];
  for (const [i, m] of VG.ml.entries()) {
    const n = parseInt(m.j, 10), typ = String(m.typ || '').trim();
    if (!typ || !(n >= 1 && n <= 40)) { toast(`Lebensdauer, Zeile ${i + 1}: bitte Meldertyp und 1 bis 40 Jahre angeben.`, 'fehler'); return; }
    if (leb.some(x => x.typ === typ.toUpperCase() && (x.her || '').toLowerCase() === String(m.her || '').trim().toLowerCase())) { toast(`Lebensdauer, Zeile ${i + 1}: ${typ}${m.her ? ' / ' + m.her : ''} steht doppelt in der Liste.`, 'fehler'); return; }
    leb.push({ typ: typ.toUpperCase(), her: String(m.her || '').trim().slice(0, 40), j: n });
  }
  const zahl = {};
  for (const [feld, f, max, name] of [['ohneKomp', 'ohne', 40, 'Rauchmelder ohne Verschmutzungskompensation'], ['akkuJahre', 'akku', 20, 'Akkus']]) {   // nicht still durch die Vorgabe ersetzen (29.12.2026)
    const t = String(VG[f]).trim(), n = +t;
    if (!/^\d+$/.test(t) || n < 1 || n > max) { toast(`${name}: bitte 1 bis ${max} Jahre angeben.`, 'fehler'); $('#vg-' + f)?.focus(); return; }
    zahl[feld] = n;
  }
  speichere('einstellung', 'vorgaben', { ...zahl, lebensdauer: leb, pruefergebnisse: PERG.listeAus(VG.pe) });
  toast('Fristen und Prüfergebnisse gespeichert.'); VG = null; UI.neuZeichnen(); const z = $('#vg-m'); if (z) z.textContent = 'Gespeichert.';
};

// ---------- Importvorlagen: Begriffe für die Importe und eigene Word-Vorlagen
/** Einstellungen › Kataloge › Import (bis 20.12.2026 „Importvorlagen“, damals mit den Word-Vorlagen) */
/** Einstellungen › Kataloge › Import (20.12.2026): je Bedeutung eine Zeile – was das Programm schon erkennt und ein eigenes Feld für weitere Begriffe.
 *  Bereiche: Spalten der Kundenliste (in Gruppen), Anlagentypen, Verträge, Meldertypen; Suche über Begriffe und Bedeutungen. */
const IB = { such: '' };
function ibBereiche() {
  const v = hol('importvorlagen') || {}, typen = F.KAT.typen || {};
  const zeile = (k, name, mit) => ({ k, name, mit });
  return [
    { id: 'kopf', titel: 'Spalten der Kundenliste', hinweis: 'Überschriften, an denen der Import der Kundenliste die Spalten erkennt. Groß-/Kleinschreibung, Leerzeichen und Satzzeichen zählen nicht.',
      gruppen: IBG.KOPF_GRUPPEN.map(g => ({ name: g.name, zeilen: g.felder.map(f => zeile(f, NAMEN[f] || f, KOPF[f] || [])) })), eigen: v.kopf || {} },
    { id: 'typen', titel: 'Anlagentypen', hinweis: 'Werte der Spalte „Typ“ in der Kundenliste, die zu einem Anlagentyp gehören. Eigene Anlagentypen werden zusätzlich an Name und Kürzel erkannt.',
      gruppen: [{ zeilen: Object.entries(typen).map(([k, t]) => zeile(k, `${t.name || k} (${k})`, IBG.TYP_MITGELIEFERT[k] || [t.name, t.kurz].filter(Boolean))) }], eigen: v.typen || {} },
    { id: 'vertraege', titel: 'Verträge', hinweis: 'Werte der Spalte „Vertrag“, die zu einem Wert der Auswahlliste „Vertrag“ gehören. Gleich geschriebene Werte erkennt das Programm von selbst.',
      gruppen: [{ zeilen: (F.listen().vertrag || []).map(w => zeile(w, w, [w])) }], eigen: v.vertraege || {} },
    { id: 'melder', titel: 'Meldertypen', hinweis: `Bezeichnungen in Melderlisten, die zu einem Meldertyp gehören. Zeilen mit ${IBG.MELDER_UEBERSPRUNGEN.join(', ')} sind keine Melder und werden übersprungen.`,
      gruppen: F.melderTypGruppen().map(g => ({ name: g.name, zeilen: g.werte.map(([k, t]) => zeile(k, `${t} (${k})`, IBG.MELDER_MITGELIEFERT[k] || [k])) })), eigen: v.melder || {} },
  ];
}
const ibFeld = (id, k, name, w) => `<input data-ib="${esc(id)}" data-k="${esc(k)}" value="${esc(w)}" placeholder="Begriff" aria-label="Eigener Begriff für ${esc(name)}">`;
const ibZeilen = B => B.gruppen.map(g => {
  const z = g.zeilen.map(r => { const eig = B.eigen[r.k] || [];
    return `<tr data-ibz="${esc(B.id)}" data-such="${esc([r.name, ...r.mit, ...eig].join(' ').toLowerCase())}"${IBG.passt(IB.such, r.mit, eig, r.name) ? '' : ' hidden'}><td data-l="Bedeutung"><b>${esc(r.name)}</b></td>
      <td data-l="Erkennt das Programm schon" class="mut klein">${r.mit.length ? r.mit.map(esc).join(' · ') : '–'}</td>
      <td data-l="Eigene Begriffe"><div class="ib-felder">${[...eig, ''].map(w => ibFeld(B.id, r.k, r.name, w)).join('')}<button type="button" class="b mini" data-a="ibNeu" data-ib="${esc(B.id)}" data-k="${esc(r.k)}" data-n="${esc(r.name)}" aria-label="Weiteren Begriff für ${esc(r.name)}">＋</button></div></td></tr>`; }).join('');
  return (g.name ? `<tr class="ib-gruppe"><th colspan="3">${esc(g.name)}</th></tr>` : '') + z;
}).join('');
export function importvorlagenAnsicht(c) {
  c.innerHTML = `<div class="titelzeile"><h2>Import</h2>${anleitungLink('bedienung-importbegriffe')}<button class="b primaer" data-a="ivSpeichern">Speichern</button></div>
    <p class="mut">Woran die Importe Spalten und Werte erkennen. Je Feld ein eigener Begriff; „＋“ gibt ein weiteres Feld.</p>
    <label class="feld" id="ib-suche"><span>Begriff oder Bedeutung suchen</span><input type="search" data-i="ibSuche" value="${esc(IB.such)}" placeholder="z. B. Debitor, Rauchmelder"></label>
    <div data-sichern="Import">${ibBereiche().map(B => `<div class="karte" id="ib-${B.id}"><h3>${esc(B.titel)}</h3><p class="mut klein">${esc(B.hinweis)}</p>
      ${B.gruppen.some(g => g.zeilen.length) ? `<table class="liste ib-tabelle"><thead><tr><th>Bedeutung</th><th>Erkennt das Programm schon</th><th>Eigene Begriffe</th></tr></thead><tbody>${ibZeilen(B)}</tbody></table>` : '<p class="mut">Noch keine Einträge.</p>'}</div>`).join('')}</div>`;
}
A.ibNeu = el => { el.insertAdjacentHTML('beforebegin', ibFeld(el.dataset.ib, el.dataset.k, el.dataset.n, '')); el.previousElementSibling.focus(); };
A.ibSuche = el => {
  IB.such = el.value;
  const s = IB.such.trim().toLowerCase();
  for (const tr of document.querySelectorAll('tr[data-ibz]')) { const eig = [...tr.querySelectorAll('input')].map(e => e.value).join(' ').toLowerCase(); tr.hidden = !!s && !(tr.dataset.such.includes(s) || eig.includes(s)); }
  for (const t of document.querySelectorAll('.ib-tabelle')) for (const g of t.querySelectorAll('tr.ib-gruppe')) {   // Gruppenkopf nur mit sichtbaren Zeilen
    let n = g.nextElementSibling, sicht = false; while (n && !n.classList.contains('ib-gruppe')) { if (!n.hidden) sicht = true; n = n.nextElementSibling; } g.hidden = !sicht; }
};
/** Karte „Word-Vorlagen“ unter Einstellungen › Dokumente › Vorlagen; den Stand je Vorlage lädt wortVorlagenLaden() nach */
export const wortVorlagenHtml = () => `<div class="karte" id="iv-wortkarte"><h3>Word-Vorlagen</h3>${anleitungLink('bedienung-firma')}<p class="mut klein">Vorlagen für Meldegruppenverzeichnis, Geräteaufstellung und Laufzettel.</p>
    <table class="liste"><tbody id="iv-wort">${Object.entries(VORLAGEN).map(([k, x]) => `<tr><td><b>${esc(x.name)}</b></td><td class="mut"><span id="iv-st-${k}">…</span> <button class="b loesch" data-a="ivWeg" data-k="${k}" hidden aria-label="${esc(x.name)}: Eigene Vorlage entfernen" title="${esc(x.name)}: Eigene Vorlage entfernen">${PAPIERKORB}</button></td><td class="aktionen"><button class="b mini" data-a="ivStd" data-k="${k}">Mitgelieferte herunterladen</button> <button class="b mini" data-a="ivHoch" data-k="${k}">Eigene Vorlage hochladen</button></td></tr>`).join('')}</tbody></table></div>`;
export async function wortVorlagenLaden() {
  for (const k of Object.keys(VORLAGEN)) {
    try { const L = (await api('dateien?bezug=' + encodeURIComponent('vorlage:' + k))).liste || []; const z = $('#iv-st-' + k); if (!z) return; z.textContent = L.length ? `eigene Vorlage „${L.at(-1).name}“ vom ${de(L.at(-1).zeit)}` : 'mitgeliefert'; if (L.length) { const b = $(`[data-a="ivWeg"][data-k="${k}"]`); b.hidden = false; } }
    catch (e) { const z = $('#iv-st-' + k); if (z) z.textContent = 'Stand nur mit Verbindung sichtbar'; }
  }
}
A.ivSpeichern = () => {
  const v = hol('importvorlagen') || {}, neu = {};
  for (const id of ['kopf', 'typen', 'vertraege', 'melder']) {
    const F2 = {}; for (const e of document.querySelectorAll(`input[data-ib="${id}"]`)) (F2[e.dataset.k] ||= []).push(e.value);
    neu[id] = IBG.bereichAusFeldern(F2, v[id], Object.keys(F2));
  }
  speichere('einstellung', 'importvorlagen', neu); gespeichert(); toast('Import-Begriffe gespeichert.');
};
A.ivStd = async el => { const x = VORLAGEN[el.dataset.k]; const b = await (await fetch(x.datei)).blob(); herunterladen(x.datei.split('/').pop(), b, b.type); };
A.ivHoch = async el => { const f = await dateiWahl('.docx'); if (!f) return; if (!/\.docx$/i.test(f.name)) { toast('Bitte eine Word-Datei (.docx) wählen.', 'fehler'); return; } const id = await dateiAblegen({ anlage: 'vorlagen', name: f.name, kat: 'Sonstiges', bezug: 'vorlage:' + el.dataset.k, blob: f }); toast('Vorlage wird hochgeladen.'); dateienWacht($('#iv-wort'), [id], () => UI.neuZeichnenBald()); };
A.ivWeg = async el => { if (!await frage('Eigene Vorlage entfernen', 'Danach gilt wieder die mitgelieferte Vorlage.', 'Entfernen')) return; try { await (await import('./loeschen.js')).vorlageLeeren('vorlage:' + el.dataset.k); toast('Es gilt wieder die mitgelieferte Vorlage.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
