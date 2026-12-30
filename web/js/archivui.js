// BMA Servicebuch – Archiv für Gelöschtes (30.12.2026, nur Administrator, nur am Server): Einstellungen › Server & Sicherung › „Archiv“ und „Aufbewahrung“, Hinweis in „Mein Bereich“.
// Ablauf Papierkorb → Archiv → Frist abgelaufen → Bestätigung → endgültig weg. Fristen und Prüfungen macht der Server (lib/archiv.py, lib/archivdienst.py).
import { A, UI, $, esc, de, komma, dialog, frage, toast, mehrzahl, herunterladen, optMarke } from './kern.js';
import { S, speichere, api, abgleich } from './speicher.js';
import * as F from './fach.js';
import { anleitungA } from './wiki.js';
import { suchwort, tippen } from './suche.js';
import { senden, korbFristHtml } from './speicherui.js';

export const darfArchiv = () => F.stufe() >= 3 && !S.geraet;
let ST = null;                                   // Übersicht vom Server
const AL = { suche: '', nur: '', seite: 0 };     // Suche im Archiv
const groesse = b => b >= 1073741824 ? `${komma(b / 1073741824, 1)} GB` : `${komma(Math.max(b ? 0.1 : 0, b / 1048576), 1)} MB`;
const eintraege = n => mehrzahl(n, 'Eintrag', 'Einträge');
const inTagen = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; };
const wartenText = (n, mitTag) => n === 1 ? 'in der nächsten Nacht' : `${mitTag ? `am ${inTagen(n)} (${n} Tage` : `nach ${n} Tagen`}${n === 30 ? mitTag ? ', empfohlen)' : ' (empfohlen)' : mitTag ? ')' : ''}`;
const post = (was, daten = {}) => api('archiv/' + was, { methode: 'POST', daten });

// ---------------------------------------------------------------- Seite „Archiv“
export function archivAnsicht(c) {
  c.innerHTML = `<h2>Archiv</h2><p class="mut">Hier liegt Gelöschtes nach dem Papierkorb. Endgültig gelöscht wird nur, was du bestätigst. <a href="#/einstellungen/server/aufbewahrung">Fristen ändern</a> ${anleitungA('bedienung-archiv')}</p><div id="gz-kopf"><p class="mut">Lade …</p></div><div id="gz-archiv"></div>`;
  archivLaden();
}
async function archivLaden() {
  const k = $('#gz-kopf'), z = $('#gz-archiv');
  try { ST = await api('archiv'); } catch (e) { k.innerHTML = `<p class="hinweis">${esc(e.message)}</p>`; return; }
  if (!k.isConnected) return;
  const n = ST.faellig.reduce((s, g) => s + g.anzahl, 0);
  k.innerHTML = `${n ? `<section class="karte" id="gz-faellig"><div class="titelzeile"><h3>Frist abgelaufen (${n})</h3><div class="knopfreihe"><button type="button" class="b" data-a="arFaelligExport" aria-label="Exportieren: Frist abgelaufen">Exportieren …</button><button type="button" class="b primaer" data-a="arPruefen">Löschung prüfen …</button></div></div>
      <ul class="lo-liste">${ST.faellig.map(g => `<li><span><b>${esc(g.name)}</b><small class="mut">${esc(menge(g))}, ${g.klasse === 'andere' ? 'gelöscht bis' : 'letzter Vorgang'} ${g.klasse === 'andere' ? de(g.letzter) : esc(g.letzter.slice(0, 4))}</small></span><span class="mut">Frist ${esc(klasse(g.klasse).text)}</span></li>`).join('')}</ul></section>` : ''}
    ${ST.laeufe.length ? `<section class="karte" id="gz-geplant"><h3>Endgültige Löschung geplant</h3><ul class="lo-liste">${ST.laeufe.map(l => `<li><span><b>${eintraege(l.anzahl)} am ${de(l.am)}</b><small class="mut">${esc(l.posten.join(', '))}<br>bestätigt von ${esc(l.wer)} am ${de(l.zeit.slice(0, 10))}${l.grund ? `, ${esc(l.grund)}` : ''}</small></span>
      <span class="knopfreihe"><button type="button" class="b" data-a="arZuruecknehmen" data-lauf="${l.id}">Zurücknehmen</button></span></li>`).join('')}</ul></section>` : ''}`;
  z.innerHTML = ST.archiv ? `<section class="karte" id="gz-liste"><div class="titelzeile"><h3>Alle Einträge (${ST.archiv}) <small class="mut">${groesse(ST.bytes)}</small></h3><div class="knopfreihe"><button type="button" class="b" data-a="arExport" aria-label="Exportieren: alle Einträge">Exportieren …</button></div></div>
      <div class="werkzeug"><input type="search" placeholder="Suchen ab 2 Zeichen: Titel, Kunde, Objekt, Art, Person …" value="${esc(AL.suche)}" data-i="arSuche" aria-label="Archiv durchsuchen"><select data-c="arNur" aria-label="Auswahl"><option value="">Alle Einträge</option><option value="faellig"${AL.nur ? ' selected' : ''}>Frist abgelaufen</option></select></div><div id="gz-treffer"><p class="mut">Lade …</p></div></section>` : '<p class="leer">Das Archiv ist leer.</p>';
  if (ST.archiv) trefferLaden();
}
// ---------------------------------------------------------------- Seite „Aufbewahrung“: alle Fristen in der Reihenfolge des Ablaufs
export async function aufbewahrungAnsicht(c) {
  c.innerHTML = `<h2>Aufbewahrung</h2><p class="mut">Wie lange Gelöschtes erhalten bleibt. ${anleitungA('bedienung-archiv')}</p><h3>Papierkorb</h3><div class="gz-fristen">${korbFristHtml()}</div>${darfArchiv() ? '<div id="gz-fristen"><p class="mut">Lade …</p></div>' : ''}`;
  const z = $('#gz-fristen', c); if (!z) return;
  try { ST = await api('archiv'); } catch (e) { z.innerHTML = `<p class="hinweis">${esc(e.message)}</p>`; return; }
  z.innerHTML = `<h3>Archiv</h3><p class="mut klein">Kürzer als vorgeschrieben lässt sich nicht einstellen.</p><div class="gz-fristen">${ST.klassen.map(x => `<label class="feld"><span>${esc(x.name)}</span><select data-c="arFrist" data-feld="${esc(x.feld)}">${x.werte.map(([w, t]) => `<option value="${esc(w)}"${w === x.wert ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><small class="mut">${esc(x.grund)}</small></label>`).join('')}</div>
    <h3>Endgültig löschen</h3><div class="gz-fristen"><label class="feld"><span>Nach der Bestätigung löschen</span><select data-c="arWarten">${ST.werte.map(w => `<option value="${w.tage}"${w.tage === ST.warten ? ' selected' : ''}>${wartenText(w.tage)}</option>`).join('')}</select><small class="mut">So lange lässt sich die Löschung zurücknehmen</small></label></div>`;
}
const klasse = k => ST.klassen.find(x => x.klasse === k);
const menge = g => { const m = g.mails, e = g.anzahl - m; return [e && eintraege(e), m && mehrzahl(m, 'Mailnachweis', 'Mailnachweise'), g.dateien && `davon mit Datei: ${g.dateien}`].filter(Boolean).join(', '); };

let LAUF = 0;
async function trefferLaden() {
  const z = $('#gz-treffer'); if (!z) return;
  const nr = ++LAUF;
  let r; try { r = await api(`archiv/liste?q=${encodeURIComponent(suchwort(AL.suche))}&nur=${AL.nur}&seite=${AL.seite}`); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  if (nr !== LAUF || !z.isConnected) return;       // inzwischen weitergetippt
  const von = r.seite * r.je;
  z.innerHTML = r.liste.length ? `<ul class="lo-liste">${r.liste.map(zeile).join('')}</ul>${r.anzahl > r.je ? `<div class="knopfreihe links gz-seiten"><button type="button" class="b klein" data-a="arSeite" data-s="${r.seite - 1}" ${r.seite ? '' : 'disabled'}>Zurück</button><span class="mut">${von + 1}–${von + r.liste.length} von ${r.anzahl}</span><button type="button" class="b klein" data-a="arSeite" data-s="${r.seite + 1}" ${von + r.je < r.anzahl ? '' : 'disabled'}>Weiter</button></div>` : ''}`
    : `<p class="leer">${AL.suche || AL.nur ? 'Nichts gefunden.' : 'Das Archiv ist leer.'}</p>`;
}
function zeile(e) {
  const ziel = `data-typ="${esc(e.typ)}" data-id="${esc(e.id)}" data-name="${esc(e.titel || e.artname)}"`;
  return `<li data-archiv="${esc(e.id)}"><span><b>${esc(e.titel || e.artname)}</b>${e.sperre ? ' <span class="marke gelb">Löschsperre</span>' : ''}${e.lauf ? ' <span class="marke rot">Löschung geplant</span>' : ''}<small class="mut">${esc([e.titel && e.titel !== e.artname ? e.artname : '', e.kunde, e.objekt !== e.kunde ? e.objekt : ''].filter(Boolean).join(' · '))}<br>gelöscht ${de(e.geloescht.slice(0, 10))}${e.von ? ` von ${esc(e.von)}` : ''}${e.sperre ? `<br>Grund der Sperre: ${esc(e.sperre)}` : ''}</small></span>
    <span class="gz-r"><small class="mut">aufbewahren bis ${de(e.bis)}</small><details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zu ${esc(e.titel || e.artname)}">⋯</summary><div class="mehr-liste"><button type="button" data-a="arZurueck" ${ziel}>Wiederherstellen</button><button type="button" data-a="arEinzelExport" ${ziel}>Exportieren</button>
      ${e.sperre ? `<button type="button" data-a="arEntsperren" ${ziel}>Löschsperre aufheben</button>` : `<button type="button" data-a="arSperren" ${ziel}>Löschsperre setzen …</button>`}${e.klasse === 'andere' && !e.sperre && !e.lauf ? `<button type="button" class="gefahr" data-a="arVorzeitig" ${ziel}>Vorzeitig löschen …</button>` : ''}</div></details></span></li>`;
}
const trefferNeu = () => { AL.seite = 0; trefferLaden(); };
A.arSuche = el => tippen(AL, el.value, trefferNeu);
A.arNur = el => { AL.nur = el.value; trefferNeu(); };
A.arSeite = el => { AL.seite = +el.dataset.s; trefferLaden(); };
const speichern = async (feld, wert) => { speichere('einstellung', 'vorgaben', { [feld]: wert }); await senden(); toast('Gespeichert.'); if ($('#gz-kopf')) archivLaden(); };      // inzwischen ins Archiv gewechselt: mit der neuen Frist zeigen
A.arFrist = el => speichern(el.dataset.feld, el.value);
A.arWarten = el => speichern('archivWarten', +el.value);
/** Aktion am Server, danach alles neu laden */
async function tun(f, text) { try { const r = await f(); if (text) toast(typeof text === 'function' ? text(r) : text); UI.neuZeichnen(); return r; } catch (e) { toast(e.message, 'fehler'); } }
const ziel = el => ({ typ: el.dataset.typ, id: el.dataset.id });
A.arZurueck = el => tun(async () => { const r = await post('zurueck', ziel(el)); await abgleich().catch(() => {}); return r; }, r => r.anzahl > 1 ? `Wiederhergestellt, dazu ${r.anzahl === 2 ? 'ein zugehöriger Eintrag' : `${r.anzahl - 1} zugehörige Einträge`}.` : 'Wiederhergestellt.');
A.arEntsperren = el => tun(() => post('sperre', { ...ziel(el), grund: '' }), 'Löschsperre aufgehoben.');
A.arSperren = async el => {
  const w = await dialog('Löschsperre setzen', `<p>„${esc(el.dataset.name)}“ bleibt im Archiv, bis jemand die Sperre aufhebt.</p><label class="feld breit"><span>Grund</span><input id="ar-grund" maxlength="300" placeholder="z. B. laufender Rechtsstreit"></label>`, { okText: 'Sperre setzen', beiOk: d => { const g = $('#ar-grund', d).value.trim(); if (!g) throw new Error('Bitte einen Grund angeben.'); return { g }; } });
  if (w) tun(() => post('sperre', { ...ziel(el), grund: w.g }), 'Löschsperre gesetzt.');
};
/** auch aus dem Papierkorb (loeschen.js › papierkorbZeile) */
A.arVorzeitig = async el => {
  try { ST ||= await api('archiv'); } catch (e) { toast(e.message, 'fehler'); return; }      // aus dem Papierkorb: Gründe und Dauer der Sicherungen kommen vom Server
  const w = await dialog('Vorzeitig löschen', `<p>„${esc(el.dataset.name)}“ wird in der nächsten Nacht endgültig gelöscht. Bis dahin kannst du es im Archiv zurücknehmen.</p><label class="feld breit"><span>Grund</span><select id="ar-grund">${ST.gruende.map(g => `<option>${esc(g)}</option>`).join('')}</select></label>
    <p class="hinweis">Danach nicht umkehrbar. Ältere Sicherungen enthalten den Eintrag noch bis zu ${ST.sicherung_tage} Tage.</p>`, { okText: 'Endgültig löschen', gefahr: true, beiOk: d => ({ grund: $('#ar-grund', d).value }) });
  if (w) tun(() => post('vorzeitig', { ...ziel(el), ...w }), r => `Wird ${r.am ? `am ${de(r.am)} ` : ''}endgültig gelöscht.`);
};
A.arZuruecknehmen = async el => { if (await frage('Löschung zurücknehmen', [['bleibt', 'Bleibt im Archiv', 'Alles, was dafür vorgemerkt war']], 'Zurücknehmen')) tun(() => post('zuruecknehmen', { lauf: +el.dataset.lauf }), 'Löschung zurückgenommen.'); };

// ---------------------------------------------------------------- Export
const kennwortFeld = '<label class="feld breit"><span>Kennwort für die ZIP-Datei${optMarke()}</span><input id="ar-kennwort" type="password" autocomplete="new-password" maxlength="100"><small class="mut">Mindestens 10 Zeichen. Öffnen mit 7-Zip oder WinRAR</small></label>';
const kennwort = d => { const k = $('#ar-kennwort', d).value; if (k && k.length < 10) throw new Error('Das Kennwort braucht mindestens 10 Zeichen.'); return k; };
async function exportieren(daten, name = '') {
  toast('Export wird erstellt …');
  const b = await api('archiv/export', { methode: 'POST', daten, antwort: 'blob' });
  herunterladen(`Archiv${name ? ' ' + name.replace(/[^\w äöüÄÖÜß.-]+/g, '_').slice(0, 60) : ''} ${new Date().toISOString().slice(0, 10)}.zip`, b, 'application/zip');
}
async function exportDialog(titel, kopf, umfang) {
  await dialog(titel, `${kopf}<p class="mut klein">Die ZIP-Datei enthält eine Übersicht für den Browser, eine Tabelle, alle Angaben und die Dateien im Original.</p>${kennwortFeld}<p class="hinweis">Enthält Kundendaten. Bitte geschützt ablegen.</p>`, { okText: 'Exportieren', beiOk: async d => { const u = umfang(d); await exportieren({ ...u.daten, kennwort: kennwort(d) }, u.name); } });
}
A.arFaelligExport = () => exportDialog('Frist abgelaufen exportieren', `<p>${eintraege(ST.faellig.reduce((s, g) => s + g.anzahl, 0))}</p>`, () => ({ daten: { umfang: 'faellig' }, name: 'Frist abgelaufen' }));
A.arEinzelExport = el => exportDialog('Eintrag exportieren', `<p>„${esc(el.dataset.name)}“</p>`, () => ({ daten: { umfang: 'eintrag', ...ziel(el) }, name: el.dataset.name }));
A.arExport = () => exportDialog('Archiv exportieren', `<label class="feld breit"><span>Umfang</span><select id="ar-umfang"><option value="">Ganzes Archiv (${ST.archiv})</option>${ST.kunden.map(k => `<option value="${esc(k.id)}">${esc(k.name)} (${k.anzahl})</option>`).join('')}</select></label>`,
  d => { const s = $('#ar-umfang', d), k = s.value; return { daten: k ? { umfang: 'kunde', kunde: k } : { umfang: 'alles' }, name: k ? ST.kunden.find(x => x.id === k).name : '' }; });

// ---------------------------------------------------------------- Bestätigen
A.arPruefen = async () => {
  const G = ST.faellig, wahl = d => [...d.querySelectorAll('[name=ar-k]:checked')].map(x => x.value);
  const w = await dialog('Endgültig löschen', `<fieldset class="feld breit gs-gilt gz-wahl"><legend>Was soll weg?</legend>${G.map(g => `<label class="check"><input type="checkbox" name="ar-k" value="${esc(g.klasse)}" checked> <span>${esc(g.name)}<small class="mut">${esc(menge(g))}</small></span></label>`).join('')}</fieldset>
    <label class="feld breit"><span>Löschen</span><select id="ar-tage">${ST.werte.map(x => `<option value="${x.tage}"${x.tage === ST.warten ? ' selected' : ''}>${wartenText(x.tage, true)}</option>`).join('')}</select><small class="mut">Bis dahin kannst du die Löschung zurücknehmen</small></label>
    <label class="check"><input type="checkbox" id="ar-vorher" checked> <span>Vorher als ZIP exportieren</span></label><div id="ar-zip">${kennwortFeld}</div>
    <p class="hinweis">Danach nicht umkehrbar. Ältere Sicherungen enthalten die Einträge noch bis zu ${ST.sicherung_tage} Tage.</p>`, {
    okText: 'Löschung bestätigen', gefahr: true, beiOk: async d => {
      const klassen = wahl(d); if (!klassen.length) throw new Error('Bitte mindestens eine Gruppe wählen.');
      if ($('#ar-vorher', d).checked) await exportieren({ umfang: 'faellig', klassen, kennwort: kennwort(d) }, 'Frist abgelaufen');
      return await post('bestaetigen', { klassen, tage: +$('#ar-tage', d).value, anzahl: G.filter(g => klassen.includes(g.klasse)).reduce((s, g) => s + g.anzahl, 0) });
    } }, d => $('#ar-vorher', d).addEventListener('change', e => { $('#ar-zip', d).hidden = !e.target.checked; }));
  if (!w) return;
  toast(`${eintraege(w.anzahl)}: endgültig gelöscht am ${de(w.am)}.${w.bleiben ? ` ${w.bleiben} bleiben, weil noch etwas dazu aufbewahrt wird.` : ''}`); HIN = null; UI.neuZeichnen();
};

// ---------------------------------------------------------------- Hinweis in „Mein Bereich“
let HIN = null, HIN_ZEIT = 0;
export const archivKarte = () => `<div id="mein-archiv">${karteHtml()}</div>`;
const karteHtml = () => !darfArchiv() || !HIN || !(HIN.faellig || HIN.geplant) ? '' : `<section class="karte mein-teil" data-teil="archiv"><div class="mein-kopf"><h2>Archiv</h2></div>
  <p>${HIN.faellig ? `${eintraege(HIN.faellig)} ${HIN.faellig === 1 ? 'hat' : 'haben'} die Aufbewahrungsfrist hinter sich.` : ''}${HIN.faellig && HIN.geplant ? '<br>' : ''}${HIN.geplant ? `Endgültige Löschung von ${mehrzahl(HIN.geplant.anzahl, 'Eintrag', 'Einträgen')} am ${de(HIN.geplant.am)}.` : ''}</p>
  <div class="knopfreihe links"><a class="b primaer" href="#/einstellungen/server/archiv">Ansehen</a><button type="button" class="b" data-a="arRuhe">Nächsten Monat erinnern</button></div></section>`;
export async function archivHolen() {
  if (!darfArchiv() || (HIN && Date.now() - HIN_ZEIT < 6e5)) return;
  HIN_ZEIT = Date.now();
  try { HIN = await api('archiv/hinweis'); } catch { return; }
  const z = $('#mein-archiv'); if (z) z.innerHTML = karteHtml();
}
A.arRuhe = async () => { try { await post('ruhe'); HIN = { faellig: 0, geplant: null }; const z = $('#mein-archiv'); if (z) z.innerHTML = ''; } catch (e) { toast(e.message, 'fehler'); } };
