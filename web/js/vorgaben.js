// BMA Servicebuch – Vorgaben (Service Assistant ab v84) und Importvorlagen (BMA Prüfbuch)
import { A, UI, $, esc, de, toast, frage, dateiWahl, herunterladen } from './kern.js';
import { hol, speichere, api, dateiAblegen } from './speicher.js';
import * as F from './fach.js';
import * as PERG from './pruefergebnis.js';
import { KOPF, NAMEN } from './kundenplan.js';
import { VORLAGEN } from './word.js';

// Form wie im Service Assistant (Administrator › Vorgaben): Felder in Reihen, Lebensdauer der Melder als Zeilen (Typ, Hersteller, Jahre, ✕)
// mit „＋ Zeile“, Checkliste mit „Vorgabe wiederherstellen“, unten „Vorgaben speichern“ mit Rückmeldung daneben.
let VG = null;
addEventListener('hashchange', () => { VG = null; });
const vgZeilen = () => {
  const H = [...new Set([...F.anlagen().map(a => a.hersteller), ...F.herstellerListe()].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  return (VG.ml.length ? VG.ml.map((m, i) => `<div class="vgmat"><select data-c="vgMl" data-i="vgMl" data-n="${i}" data-f="typ" aria-label="Meldertyp">${[...new Set([...F.MELDERTYPEN.map(t => t[0]), m.typ].filter(Boolean))].map(t => `<option ${t === m.typ ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <input data-i="vgMl" data-n="${i}" data-f="her" list="vg-hl" value="${esc(m.her || '')}" placeholder="alle Hersteller" maxlength="40" aria-label="Hersteller">
    <input data-i="vgMl" data-n="${i}" data-f="j" type="number" min="1" max="40" step="1" inputmode="numeric" value="${esc(m.j)}" aria-label="Jahre">
    <button type="button" class="b mini" data-a="vgMlWeg" data-n="${i}" aria-label="Zeile entfernen">✕</button></div>`).join('') : '<p class="mut">Keine Lebensdauer hinterlegt – es gilt nur die Frist der Meldegruppe.</p>')
    + `<datalist id="vg-hl">${H.map(h => `<option value="${esc(h)}">`).join('')}</datalist>`;
};
/** Lastenheft 16.12.2026 (2.2): Vorschlagsliste „Prüfergebnisse“ – Text und Kategorie je Zeile */
const peZeilen = () => VG.pe.map((e, i) => `<div class="vgmat vgpe"><input data-i="vgPe" data-n="${i}" data-f="t" value="${esc(e.t)}" maxlength="80" aria-label="Prüfergebnis ${i + 1}">
  <select data-c="vgPe" data-n="${i}" data-f="k" aria-label="Kategorie ${i + 1}">${[...PERG.KATEGORIEN, 'sonstiges'].map(k => `<option value="${k}" ${k === e.k ? 'selected' : ''}>${esc(PERG.KATEGORIE_NAMEN[k])}</option>`).join('')}</select>
  <button type="button" class="b mini" data-a="vgPeWeg" data-n="${i}" aria-label="Zeile entfernen">✕</button></div>`).join('');
export function vorgabenAnsicht(c) {
  const v = F.vorgaben();
  if (!VG) VG = { ml: v.lebensdauer.map(m => ({ ...m })), pe: F.pruefergebnisse(), m: '' };
  c.innerHTML = `<h2>Vorgaben</h2><p class="mut klein">Firmenname (Anlagenschild), Geräte der Techniker, Lebensdauer für die Austauschplanung und Übergabe-Checkliste. Wird mit den Geräten abgeglichen.</p>
    <div class="karte" id="vgbc"><div class="raster">
      <label class="feld"><span>Firmenname</span><input id="vg-firma" maxlength="60" value="${esc(v.firma)}"><small class="mut">für Anlagenschilder mit QR-Code und den Fuß der Protokolle</small></label>
      <label class="feld"><span>Daten auf den Geräten</span><select id="vg-umfang"><option value="alles" ${v.umfang !== 'zugewiesen' ? 'selected' : ''}>Alle Anlagen</option><option value="zugewiesen" ${v.umfang === 'zugewiesen' ? 'selected' : ''}>Zugewiesene Anlagen und Anlagen mit Termin in der Vorschau</option></select><small class="mut">gilt für Techniker und Benutzer ohne eigene Einstellung unter Benutzer › Rechte</small></label>
      <label class="feld"><span>Termin-Vorschau (Tage)</span><input id="vg-vorschau" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(v.vorschauTage)}"></label>
      <label class="feld"><span>Nachweise üblicherweise</span><select id="vg-nachweis"><option value="programm" ${v.nachweis !== 'papier' ? 'selected' : ''}>im Programm (Unterschrift am Gerät)</option><option value="papier" ${v.nachweis === 'papier' ? 'selected' : ''}>auf Papier</option></select><small class="mut">„auf Papier“ belegt beim Abschließen eines Einsatzes den Haken „auf Papier unterschrieben“ vor</small></label>
      <label class="check breit"><input type="checkbox" id="vg-reg" ${v.registrierung ? 'checked' : ''}> Neue Kolleginnen und Kollegen dürfen sich auf der Anmeldeseite selbst registrieren (ein Administrator gibt den Zugang frei)</label></div>
    <h3>Lebensdauer der Melder</h3><p class="mut klein">Je Meldertyp, auf Wunsch je Hersteller (leer = alle Hersteller). Gilt, wenn bei der Meldegruppe keine Frist eingetragen ist.</p>
    <div id="vg-ml">${vgZeilen()}</div><p><button type="button" class="b mini" data-a="vgMlNeu">＋ Zeile</button></p>
    <div class="raster"><label class="feld"><span>Rauchmelder ohne Verschmutzungskompensation (Jahre)</span><input id="vg-ohne" type="number" min="1" max="40" step="1" inputmode="numeric" value="${esc(v.ohneKomp)}"></label>
      <label class="feld"><span>Akkus ab Einbau (Jahre)</span><input id="vg-akku" type="number" min="1" max="20" step="1" inputmode="numeric" value="${esc(v.akkuJahre)}"></label></div>
    <h3>Prüfergebnisse</h3><p class="mut klein">Vorschläge beim Eingeben eines Ergebnisses (Melder, Steuergruppen, Prüfpunkte). Die Kategorie bestimmt, wie es zählt; freier Text gilt als „sonstiges“ und wird beim Abschluss abgefragt.</p>
    <div id="vg-pe">${peZeilen()}</div><p class="knopfreihe links"><button type="button" class="b mini" data-a="vgPeNeu">＋ Zeile</button><button type="button" class="b mini" data-a="vgPeStd">Vorgabe wiederherstellen</button></p>
    <h3>Übergabe-Checkliste</h3><p class="mut klein">Ein Punkt je Zeile. Gilt für neue Übergaben.</p>
    <textarea id="vg-ueb" rows="8">${esc(v.uebergabe.join('\n'))}</textarea>
    <p class="knopfreihe links"><button class="b primaer" data-a="vgSpeichern">Vorgaben speichern</button><button type="button" class="b" data-a="vgUebStd">Checkliste: Vorgabe wiederherstellen</button> <span id="vg-m" class="mut">${esc(VG.m)}</span></p></div>`;
  VG.m = '';
}
A.vgMl = el => { const m = VG.ml[+el.dataset.n]; if (m) m[el.dataset.f] = el.value; };
A.vgMlNeu = () => { VG.ml.push({ typ: F.MELDERTYPEN[0][0], her: '', j: 8 }); $('#vg-ml').innerHTML = vgZeilen(); };
A.vgMlWeg = el => { VG.ml.splice(+el.dataset.n, 1); $('#vg-ml').innerHTML = vgZeilen(); };
A.vgPe = el => { const e = VG.pe[+el.dataset.n]; if (e) e[el.dataset.f] = el.value; };
A.vgPeNeu = () => { VG.pe.push({ t: '', k: 'mangel' }); $('#vg-pe').innerHTML = peZeilen(); };
A.vgPeWeg = el => { VG.pe.splice(+el.dataset.n, 1); $('#vg-pe').innerHTML = peZeilen(); };
A.vgPeStd = () => { VG.pe = PERG.ERGEBNISSE_VORGABE.map(e => ({ ...e })); $('#vg-pe').innerHTML = peZeilen(); $('#vg-m').textContent = 'Vorgabe eingesetzt – mit „Vorgaben speichern“ übernehmen.'; };
A.vgUebStd = () => { $('#vg-ueb').value = F.UEBERGABE_STD.join('\n'); $('#vg-m').textContent = 'Vorgabe eingesetzt – mit „Vorgaben speichern“ übernehmen.'; };
A.vgSpeichern = () => {
  const zahl = (id, min, max, std) => { const n = parseInt($(id).value, 10); return n >= min && n <= max ? n : std; };
  const leb = [];
  for (const [i, m] of VG.ml.entries()) {
    const n = parseInt(m.j, 10), typ = String(m.typ || '').trim();
    if (!typ || !(n >= 1 && n <= 40)) { toast(`Lebensdauer, Zeile ${i + 1}: bitte Meldertyp und 1 bis 40 Jahre angeben.`, 'fehler'); return; }
    if (leb.some(x => x.typ === typ.toUpperCase() && (x.her || '').toLowerCase() === String(m.her || '').trim().toLowerCase())) { toast(`Lebensdauer, Zeile ${i + 1}: ${typ}${m.her ? ' / ' + m.her : ''} steht doppelt in der Liste.`, 'fehler'); return; }
    leb.push({ typ: typ.toUpperCase(), her: String(m.her || '').trim().slice(0, 40), j: n });
  }
  speichere('einstellung', 'vorgaben', { firma: $('#vg-firma').value.trim().slice(0, 60), akkuJahre: zahl('#vg-akku', 1, 20, 4), ohneKomp: zahl('#vg-ohne', 1, 40, 5), lebensdauer: leb,
    uebergabe: $('#vg-ueb').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean), umfang: $('#vg-umfang').value, vorschauTage: zahl('#vg-vorschau', 1, 60, 14), registrierung: $('#vg-reg').checked, nachweis: $('#vg-nachweis').value === 'papier' ? 'papier' : 'programm', pruefergebnisse: PERG.listeAus(VG.pe) });
  toast('Vorgaben gespeichert.'); VG = null; UI.neuZeichnen(); const z = $('#vg-m'); if (z) z.textContent = 'Gespeichert.';
};

// ---------- Importvorlagen: Begriffe für die Importe und eigene Word-Vorlagen
const ZEILEN = o => Object.entries(o || {}).map(([k, l]) => `${k} = ${(l || []).join(', ')}`).join('\n');
const LESEN = t => { const o = {}; for (const z of String(t).split(/\r?\n/)) { const m = z.match(/^\s*([^=]+?)\s*=\s*(.+)$/); if (m) o[m[1].trim()] = m[2].split(',').map(x => x.trim()).filter(Boolean); } return o; };
export async function importvorlagenAnsicht(c) {
  const v = hol('importvorlagen') || {};
  c.innerHTML = `<div class="titelzeile"><h2>Importvorlagen</h2><button class="b primaer" data-a="ivSpeichern">Speichern</button></div>
    <p class="mut">Woran die Importe Spalten und Begriffe erkennen (wie die Importvorlagen des BMA Prüfbuchs). Je Zeile: <code>Schlüssel = Begriff, Begriff</code>. Die mitgelieferten Begriffe gelten weiter; hier stehen nur Ergänzungen.</p>
    <div class="raster">
      <label class="feld breit"><span>Kundenliste: zusätzliche Spaltenüberschriften (Schlüssel: ${Object.keys(KOPF).map(k => `${k} = ${NAMEN[k]}`).join(', ')})</span><textarea rows="5" id="iv-kopf" placeholder="nr = Debitor-Nr, Kd.-Nr.">${esc(ZEILEN(v.kopf))}</textarea></label>
      <label class="feld"><span>Anlagentypen (Schlüssel: ${Object.keys(F.KAT.typen).join(', ')})</span><textarea rows="5" id="iv-typen" placeholder="BMA = Brandschutzanlage">${esc(ZEILEN(v.typen))}</textarea></label>
      <label class="feld"><span>Verträge (Schlüssel: Wert der Auswahlliste, z. B. Premium)</span><textarea rows="5" id="iv-vertr" placeholder="Premium = PV, Premium-Wartung">${esc(ZEILEN(v.vertraege))}</textarea></label>
      <label class="feld breit"><span>Meldertypen (Schlüssel: ${F.MELDERTYPEN.map(m => m[0]).join(', ')})</span><textarea rows="4" id="iv-melder" placeholder="ORM = IQ8 O, Rauchschalter">${esc(ZEILEN(v.melder))}</textarea></label>
    </div>
    <h3>Word-Vorlagen</h3><p class="mut">Mitgeliefert sind die Servex-Vorlagen aus dem BMA Prüfbuch. Eine eigene Vorlage (.docx) muss dieselben Beschriftungen enthalten (z. B. „Kunde:“, „Anlagennummer:“, Kopfzeile „Gruppen-nummer“ bzw. „Anzahl“, „Grund des Besuches“).</p>
    <table class="liste"><tbody id="iv-wort">${Object.entries(VORLAGEN).map(([k, x]) => `<tr><td><b>${esc(x.name)}</b></td><td id="iv-st-${k}" class="mut">…</td><td class="aktionen"><button class="b mini" data-a="ivStd" data-k="${k}">Mitgelieferte herunterladen</button> <button class="b mini" data-a="ivHoch" data-k="${k}">Eigene Vorlage hochladen</button> <button class="b mini" data-a="ivWeg" data-k="${k}" hidden>Eigene entfernen</button></td></tr>`).join('')}</tbody></table>`;
  for (const k of Object.keys(VORLAGEN)) {
    try { const L = (await api('dateien?bezug=' + encodeURIComponent('vorlage:' + k))).liste || []; const z = $('#iv-st-' + k); if (!z) return; z.textContent = L.length ? `eigene Vorlage „${L.at(-1).name}“ vom ${de(L.at(-1).zeit)}` : 'mitgeliefert'; if (L.length) { const b = $(`[data-a="ivWeg"][data-k="${k}"]`); b.hidden = false; b.dataset.id = L.at(-1).id; } }
    catch (e) { const z = $('#iv-st-' + k); if (z) z.textContent = 'Stand nur mit Verbindung sichtbar'; }
  }
}
A.ivSpeichern = () => { speichere('einstellung', 'importvorlagen', { kopf: LESEN($('#iv-kopf').value), typen: LESEN($('#iv-typen').value), vertraege: LESEN($('#iv-vertr').value), melder: LESEN($('#iv-melder').value) }); toast('Importvorlagen gespeichert.'); };
A.ivStd = async el => { const x = VORLAGEN[el.dataset.k]; const b = await (await fetch(x.datei)).blob(); herunterladen(x.datei.split('/').pop(), b, b.type); };
A.ivHoch = async el => { const f = await dateiWahl('.docx'); if (!f) return; if (!/\.docx$/i.test(f.name)) { toast('Bitte eine Word-Datei (.docx) wählen.', 'fehler'); return; } await dateiAblegen({ anlage: 'vorlagen', name: f.name, kat: 'Sonstiges', bezug: 'vorlage:' + el.dataset.k, blob: f }); toast('Vorlage wird hochgeladen.'); setTimeout(() => UI.neuZeichnen(), 1500); };
A.ivWeg = async el => { if (!await frage('Eigene Vorlage entfernen', 'Danach gilt wieder die mitgelieferte Vorlage.', 'Entfernen')) return; try { await api('dateien/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
