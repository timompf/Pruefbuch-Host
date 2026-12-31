// BMA Servicebuch – Einstellungen zu Papierkorb und Speicher auf den Geräten (30.12.2026).
// „Vom Gerät entfernen“ betrifft nur die Kopie auf App oder Laptop (lib/geraetespeicher.py); Reihenfolge der Regeln: Gerät, Konto, Vorgabe des Administrators.
import { A, UI, $, esc, komma, dialog, toast, mehrzahl } from './kern.js';
import { anleitungA } from './wiki.js';
import { S, hol, speichere, abgleich, api } from './speicher.js';
import * as F from './fach.js';
import { PAPIERKORB_TAGE } from './loeschregeln.js';
import { papierkorbZeile } from './loeschen.js';

export const TAGE = [7, 14, 30, 90, 0];
const STD = { speicherApp: 30, speicherLaptop: 0 };
const mb = n => n >= 1073741824 ? komma(n / 1073741824, 1) + ' GB' : n >= 1048576 ? komma(n / 1048576, n < 10485760 ? 1 : 0) + ' MB' : `${Math.ceil((n || 0) / 1024)} KB`;
const fristText = t => t ? `nach ${t} Tagen` : 'nie';
const optionen = w => TAGE.map(t => `<option value="${t}"${w === t ? ' selected' : ''}>${fristText(t)}</option>`).join('');

// ---------------------------------------------------------------- Vorgabe für alle (Einstellungen › Geräte › Vorgaben)
export const speicherVorgabeHtml = () => { const v = hol('vorgaben') || {}, w = k => TAGE.includes(v[k]) ? v[k] : STD[k];
  return `<h4>Dateien vom Gerät entfernen</h4><p class="mut klein">Fotos, Pläne und Dokumente, die so lange nicht geöffnet wurden. Entfernt wird nur die Kopie auf dem Gerät; beim Öffnen lädt es sie neu. ${anleitungA('bedienung-geraetespeicher')}</p>
    <div class="raster"><label class="feld"><span>App</span><select id="vg-sp-app">${optionen(w('speicherApp'))}</select></label><label class="feld"><span>Laptop mit eigenem Servicebuch</span><select id="vg-sp-laptop">${optionen(w('speicherLaptop'))}</select></label></div>
    <label class="check"><input type="checkbox" id="vg-sp-laufend"${v.speicherLaufend === false ? '' : ' checked'}> Dateien laufender Aufträge und ihrer Anlagen behalten</label>`; };
export const speicherVorgabeLesen = () => $('#vg-sp-app') ? { speicherApp: +$('#vg-sp-app').value, speicherLaptop: +$('#vg-sp-laptop').value, speicherLaufend: $('#vg-sp-laufend').checked } : {};

// ---------------------------------------------------------------- Dieses Gerät (Einstellungen › Abgleich › Daten auf dem Gerät)
let ST = null;
const kontoFeld = () => 'b_' + S.benutzer?.id, kontoRegel = () => (hol('geraetespeicher') || {})[kontoFeld()] || null;
/** Läuft schon ein Abgleich, kehrt abgleich() sofort zurück: erst abwarten, dann die eben gemachte Änderung senden */
export async function senden() { for (let i = 0; i < 50 && S.laeuft; i++) await new Promise(r => setTimeout(r, 100)); await abgleich().catch(() => {}); }
// Nacheinander: Überholte eine Antwort die andere, stünde nach dem Aufräumen wieder der alte Stand da (30.12.2026)
let letzte = Promise.resolve();
const post = daten => { const p = letzte.then(() => api('geraet/speicher', { methode: 'POST', daten })); letzte = p.catch(() => {}); return p; };
export const speicherHtml = gd => gd?.gekoppelt ? `<section id="gs"><h3>Speicher auf diesem Gerät</h3><div id="gs-inhalt"><p class="mut">Lade …</p></div></section>` : '';
export async function speicherZeigen() {
  const z = $('#gs-inhalt'); if (!z) return;
  try { ST = await post({ was: 'stand' }); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  if (z.isConnected) zeichnen(z);
}
function zeichnen(z) {
  const nur = ST.regel.quelle === 'geraet', k = kontoRegel(), eigen = nur || k, r = nur ? ST.regel : k ? { tage: k.tage, laufend: k.laufend !== false } : ST.vorgabe;
  z.innerHTML = `<p><b>${mb(ST.belegt)}</b> in ${mehrzahl(ST.dateien, 'Datei', 'Dateien')}. <span class="mut">Entfernt wird nur die Kopie hier; auf dem Server bleibt alles.</span> ${anleitungA('bedienung-geraetespeicher')}</p>
    <fieldset class="feld breit gs-gilt"><legend>Gilt für</legend><label class="radio"><input type="radio" name="gs-gilt" value="konto" data-c="gsGilt"${nur ? '' : ' checked'}> mein Konto (alle Geräte)</label><label class="radio"><input type="radio" name="gs-gilt" value="geraet" data-c="gsGilt"${nur ? ' checked' : ''}> nur dieses Gerät</label></fieldset>
    <label class="feld gs-frist"><span>Dateien vom Gerät entfernen</span><select id="gs-tage" data-c="gsRegel">${nur ? '' : `<option value=""${eigen ? '' : ' selected'}>Vorgabe (${fristText(ST.vorgabe.tage)})</option>`}${optionen(eigen ? r.tage : null)}</select></label>
    <label class="check"><input type="checkbox" id="gs-laufend" data-c="gsRegel"${r.laufend ? ' checked' : ''}${r.tage ? '' : ' disabled'}> Dateien laufender Aufträge und ihrer Anlagen behalten</label>
    <p class="mut klein">Die Frist zählt ab dem letzten Öffnen. Entfernte Dateien lädt das Gerät beim Öffnen neu, dafür braucht es dann eine Verbindung. Was noch nicht hochgeladen ist, bleibt immer.${ST.entfernt ? ` Zurzeit ${ST.entfernt === 1 ? 'ist 1 Datei' : `sind ${ST.entfernt} Dateien`} nur auf dem Server.` : ''}</p>
    <p><button type="button" class="b" data-a="gsAufraeumen">Jetzt aufräumen …</button></p>`;
}
async function setzen(gilt, tage, laufend, fokus) {
  try {
    if (gilt === 'geraet') ST = await post({ was: 'regel', tage, laufend });
    else {
      speichere('einstellung', 'geraetespeicher', { [kontoFeld()]: tage === null ? null : { tage, laufend } }); await senden();
      ST = await post({ was: 'regel', zurueck: true });
    }
    toast('Gespeichert.');
  } catch (e) { toast(e.message, 'fehler'); }
  const z = $('#gs-inhalt'); if (z) { zeichnen(z); $(fokus, z)?.focus(); }
}
const gilt = () => $('input[name=gs-gilt]:checked').value;
A.gsGilt = el => { const k = kontoRegel(); return el.value === 'geraet' ? setzen('geraet', ST.regel.tage, ST.regel.laufend, '[value=geraet]') : setzen('konto', k ? k.tage : null, k ? k.laufend !== false : true, '[value=konto]'); };
A.gsRegel = el => {
  const v = $('#gs-tage').value, laufend = $('#gs-laufend').checked;
  return setzen(gilt(), v !== '' ? +v : el.id === 'gs-laufend' ? ST.vorgabe.tage : null, laufend, '#' + el.id);      // Haken bei „Vorgabe“: wird zur eigenen Wahl mit derselben Frist
};
A.gsAufraeumen = async el => {
  el.disabled = true; let V; try { V = await post({ was: 'vorschau' }); } catch (e) { toast(e.message, 'fehler'); return; } finally { el.disabled = false; }
  const L = V.stufen.filter(s => s.n).filter((s, i, a) => !a.slice(i + 1).some(y => y.n === s.n)), name = s => s.tage ? `seit ${s.tage} Tagen nicht geöffnet` : 'alle, die am Server liegen';      // gleiche Menge nur einmal, mit der längsten Frist
  if (!L.length) { await dialog('Speicher aufräumen', '<p>Zurzeit lässt sich nichts entfernen. Alles hier gehört zu laufenden Aufträgen oder ist noch nicht hochgeladen.</p>', { okText: 'OK', abbrechen: '' }); return; }
  const w = await dialog('Speicher aufräumen', `<p>Was soll von diesem Gerät weg? Auf dem Server bleibt alles.</p><fieldset class="feld breit gs-gilt"><legend>Dateien</legend>${[...L].reverse().map((s, i) => `<label class="radio"><input type="radio" name="gs-stufe" value="${s.tage}"${i ? '' : ' checked'}> <span>${name(s)}<small class="mut">${mehrzahl(s.n, 'Datei', 'Dateien')}, ${mb(s.bytes)}</small></span></label>`).join('')}</fieldset>${V.regel.laufend ? '<p class="mut klein">Dateien laufender Aufträge bleiben.</p>' : ''}`, {
    okText: 'Vom Gerät entfernen', gefahr: false, beiOk: d => ({ tage: +$('input[name=gs-stufe]:checked', d).value }) });
  if (!w) return;
  try { ST = await post({ was: 'aufraeumen', tage: w.tage }); toast(`${mehrzahl(ST.entfernt_jetzt, 'Datei', 'Dateien')} vom Gerät entfernt, ${mb(ST.bytes)} frei.`); const z = $('#gs-inhalt'); if (z) zeichnen(z); } catch (e) { toast(e.message, 'fehler'); }
};

// ---------------------------------------------------------------- Papierkorb (Server & Sicherung › Papierkorb, die Frist steht unter „Aufbewahrung“)
const korbTage = () => hol('vorgaben')?.papierkorbTage || S.server?.papierkorb_tage || 30;
export const korbFristHtml = () => { const t = korbTage();
  return `<label class="feld"><span>Ins Archiv nach</span><select id="pk-tage" data-c="pkTage">${[...new Set([...PAPIERKORB_TAGE, t])].sort((a, b) => a - b).map(n => `<option value="${n}"${n === t ? ' selected' : ''}>${n} Tagen</option>`).join('')}</select><small class="mut">So lange lässt sich Gelöschtes wiederherstellen</small></label>`; };
export function papierkorbAnsicht(c) {
  c.innerHTML = `<h2>Papierkorb</h2><p class="mut">Gelöschtes lässt sich ${korbTage()} Tage lang wiederherstellen, danach kommt es ins Archiv. <a href="#/einstellungen/server/aufbewahrung">Frist ändern</a> ${anleitungA('bedienung-loeschen')}</p><div id="pk-liste"><p class="mut">Lade …</p></div>`;
  papierkorbLaden();
}
let ALLE = false;
export async function papierkorbLaden() {
  const z = $('#pk-liste'); if (!z) return;
  try {
    const L = (await api('papierkorb')).liste, n = ALLE ? L.length : 20;
    z.innerHTML = L.length ? `<div class="karte"><ul class="lo-liste">${L.slice(0, n).map(e => papierkorbZeile(e, { ort: true, vorzeitig: F.stufe() >= 3 && !S.geraet })).join('')}</ul>${L.length > n ? `<button type="button" class="b klein" data-a="pkAlle">alle anzeigen (${L.length})</button>` : ''}</div>` : '<p class="leer">Der Papierkorb ist leer.</p>';
  } catch (e) { z.innerHTML = `<p class="hinweis">${esc(e.message)}</p>`; }
}
A.pkAlle = () => { ALLE = true; papierkorbLaden(); };
A.pkTage = async el => { speichere('einstellung', 'vorgaben', { papierkorbTage: +el.value }); toast(`Papierkorb: ins Archiv nach ${el.value} Tagen.`); await senden(); };
