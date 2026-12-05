// BMA Servicebuch – Vorgaben (Service Assistant ab v84) und Importvorlagen (BMA Prüfbuch)
import { A, UI, $, esc, de, toast, frage, dateiWahl, herunterladen } from './kern.js';
import { hol, speichere, api, dateiAblegen } from './speicher.js';
import * as F from './fach.js';
import { KOPF, NAMEN } from './kundenplan.js';
import { VORLAGEN } from './word.js';

export function vorgabenAnsicht(c) {
  const v = F.vorgaben();
  c.innerHTML = `<div class="titelzeile"><h2>Vorgaben</h2><button class="b primaer" data-a="vgSpeichern">Speichern</button></div>
    <div class="raster">
      <label class="feld breit"><span>Firmenname (für Anlagenschilder mit QR-Code und den Fuß der Protokolle)</span><input id="vg-firma" maxlength="60" value="${esc(v.firma)}"></label>
      <label class="feld"><span>Akkutausch nach (Jahren)</span><input id="vg-akku" inputmode="numeric" value="${esc(v.akkuJahre)}"></label>
      <label class="feld"><span>Lebensdauer Melder ohne Verschmutzungskompensation (Jahre)</span><input id="vg-ohne" inputmode="numeric" value="${esc(v.ohneKomp)}"></label>
      <label class="feld breit"><span>Lebensdauer der Melder (je Zeile: Meldertyp; Hersteller (leer = alle); Jahre) – gilt, wenn bei der Meldegruppe keine Frist eingetragen ist</span><textarea id="vg-leb" rows="5">${esc(v.lebensdauer.map(e => [e.typ, e.her, e.j].join('; ')).join('\n'))}</textarea></label>
      <label class="feld breit"><span>Übergabe-Checkliste (je Zeile ein Punkt; gilt für neue Übergaben)</span><textarea id="vg-ueb" rows="8">${esc(v.uebergabe.join('\n'))}</textarea></label>
      <label class="feld"><span>Daten auf den Geräten der Techniker</span><select id="vg-umfang"><option value="alles" ${v.umfang !== 'zugewiesen' ? 'selected' : ''}>alle Anlagen</option><option value="zugewiesen" ${v.umfang === 'zugewiesen' ? 'selected' : ''}>nur zugewiesene Anlagen (und mit eigenem Termin)</option></select><small class="mut">Gilt für Techniker und Benutzer ohne eigene Einstellung unter Benutzer › Rechte.</small></label>
      <label class="feld"><span>Termin-Vorschau für „zugewiesen“ (Tage)</span><input id="vg-vorschau" inputmode="numeric" value="${esc(v.vorschauTage)}"></label>
      <label class="feld"><span>Sperrfrist gekoppelter Geräte (Tage ohne Kontakt zum Server; 0 = unbegrenzt)</span><input id="vg-frist" inputmode="numeric" value="${esc(v.sperrfristTage ?? 14)}"></label>
      <label class="check breit"><input type="checkbox" id="vg-reg" ${v.registrierung ? 'checked' : ''}> Neue Kolleginnen und Kollegen dürfen sich auf der Anmeldeseite selbst registrieren (ein Administrator gibt den Zugang frei)</label>
    </div>`;
}
A.vgSpeichern = () => {
  const zahl = (id, min, max, std) => { const n = parseInt($(id).value, 10); return n >= min && n <= max ? n : std; };
  const leb = [];
  for (const [i, z] of $('#vg-leb').value.split(/\r?\n/).entries()) {
    if (!z.trim()) continue; const [typ, her, j] = z.split(';').map(x => (x || '').trim());
    const n = parseInt(j, 10); if (!typ || !(n >= 1 && n <= 40)) { toast(`Lebensdauer Zeile ${i + 1}: bitte „Meldertyp; Hersteller; Jahre“ (1 bis 40 Jahre).`, 'fehler'); return; }
    leb.push({ typ: typ.toUpperCase(), her, j: n });
  }
  speichere('einstellung', 'vorgaben', { firma: $('#vg-firma').value.trim().slice(0, 60), akkuJahre: zahl('#vg-akku', 1, 20, 4), ohneKomp: zahl('#vg-ohne', 1, 20, 5), lebensdauer: leb,
    uebergabe: $('#vg-ueb').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean), umfang: $('#vg-umfang').value, vorschauTage: zahl('#vg-vorschau', 1, 60, 14), sperrfristTage: zahl('#vg-frist', 0, 3650, 14), registrierung: $('#vg-reg').checked });
  toast('Vorgaben gespeichert.'); UI.neuZeichnen();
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
