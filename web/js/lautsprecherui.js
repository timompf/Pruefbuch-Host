// BMA Servicebuch – Lautsprecherverzeichnis der Sprachalarmanlage (29.12.2026): die Liste „Lautsprecherlinien“ mit den einzelnen Lautsprechern je Linie,
// einlesen (Word, Excel, CSV, eingefügte Zellen), als Word ausgeben, Blockschaltbild. Dieselben Bausteine für die Anlage und für den Entwurf eines Vorgangs. Rechnen: lautsprecher.js.
import { A, UI, $, $$, esc, dialog, toast, mehrzahl, uid, herunterladen, optMarke } from './kern.js';
import { anleitungLink } from './wiki.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as L from './lautsprecher.js';
import { eingabeHtml, eingabeBinden, eingabeLesen } from './mehrere.js';

const zahl = n => `${n} Lautsprecher`, kreis = l => L.kreisAus(l['saa-lnr']) || '–';
export const istLinien = liste => liste === L.LISTE || liste === 's' + L.LISTE;

/** Woher die Linien kommen: die Anlage („anlage:<id>“) oder der Entwurf eines Vorgangs („pruefung:<id>“) */
async function quelle(ref) {
  const [art, id] = ref.split(':'), p = art === 'pruefung' ? hol(id) : null, a = hol(p ? p.anlage : id);
  if (!p) return { a, p, linien: (a.geraete || {})[L.LISTE] || [], schreiben: N => speichere('anlage', a.id, { geraete: { ...(hol(a.id).geraete || {}), [L.LISTE]: N } }) };
  const alt = (await import('./ibnanlage.js')).listeEntwurf(p, 's' + L.LISTE, a).filter(x => !x.entfernen);
  return { a, p, linien: alt, schreiben: N => speichere('pruefung', p.id, L.entwurfsFelder(alt, N)) };
}
/** Knöpfe über der Liste */
export const knoepfe = (ref, linien, ed) => `${ed ? `<button class="b" data-a="lvEinlesen" data-q="${esc(ref)}">Verzeichnis einlesen</button>` : ''}${linien.length ? `<button class="b" data-a="lvWord" data-q="${esc(ref)}">Als Word</button>${F.darf(1) ? `<button class="b" data-a="lvBild" data-q="${esc(ref)}">Blockschaltbild</button>` : ''}` : ''}`;
export const summe = linien => linien.length ? `<p class="mut" id="lv-summe">${mehrzahl(linien.length, 'Linie', 'Linien')} · ${zahl(L.geraeteZahl(linien))} ${anleitungLink('bedienung-lautsprecherverzeichnis')}</p>` : `<p class="mut">Linien anlegen, ein Verzeichnis einlesen oder die Nummern im Plan erkennen lassen (Reiter „Pläne“). ${anleitungLink('bedienung-lautsprecherverzeichnis')}</p>`;
/** Zusätze für die Übersicht (eintragsliste.js): zweiter Kreis in der Zeile, einzelne Lautsprecher beim Aufklappen */
export const optionen = () => ({
  unter: l => { const g = L.gegenKreise(l); return g.length ? `auch auf ${esc(g.join(', '))}` : ''; },
  fuss: l => !(l.ls || []).length ? '' : `<div class="tabelle-rahmen klein"><table class="liste eng lv-tabelle"><caption class="nur-vorlesen">Lautsprecher der Linie ${esc(kreis(l))}</caption><thead><tr><th>Nummer</th><th>Ort</th><th>Etage</th><th>Typ</th><th>Auch auf</th></tr></thead><tbody>${l.ls.map(x => `<tr><td>${esc(kreis(l))}/${esc(x.nr)}</td><td>${esc(x.ort || '')}</td><td>${esc(x.etage || '')}</td><td>${esc(x.typ || '')}</td><td>${esc(x.zu || '')}</td></tr>`).join('')}</tbody></table></div>`
});

// ---------- Dialog einer Linie: Tabelle der einzelnen Lautsprecher unter den Feldern
const SPALTEN = [['nr', 'Nr.', 'zahl', { max: 3, schmal: true }], ['ort', 'Ort', 'text', { max: 80, breit: true }], ['etage', 'Etage', 'text', { max: 40 }], ['typ', 'Typ', 'wahl', { werte: L.TYPEN }], ['zu', 'Auch auf', 'text', { max: 12, platz: '3B/1' }]];
export const dialogHtml = l => `<h3 id="lv-einzeln">Einzelne Lautsprecher</h3>${eingabeHtml(SPALTEN, l.ls || [], { nr: Math.max(0, ...(l.ls || []).map(x => +x.nr)) + 1, etage: (l.ls || []).at(-1)?.etage || l['saa-letage'] || '' })}`;
export const dialogBinden = d => eingabeBinden(d, { spalten: SPALTEN, start: 'ort', einzahl: 'Lautsprecher', mehrzahl: 'Lautsprecher', folge: x => ({ nr: +x.nr ? +x.nr + 1 : '', etage: x.etage, typ: x.typ }) });
/** Eingaben des Dialogs in den Eintrag übernehmen; wirft bei doppelten oder unzulässigen Nummern */
export function dialogLesen(d, x, alt) {
  const n = { ...x, ls: L.lsPruefen(eingabeLesen(d), kreis(x)) }; if (!n.ls.length) delete n.ls;
  n['saa-lanz'] = L.anzahlNach(alt, n); return n;
}

// ---------- Einlesen
/** Datei oder eingefügte Zellen → { L, einzeln, uebersprungen }; wirft, wenn nichts passt */
async function lesen(datei, text) {
  const I = await import('./importe.js'); let rows;
  if (datei && /\.docx$/i.test(datei.name)) { const r = await (await import('./word.js')).wordLesen(await datei.arrayBuffer()); rows = r.rows; if (r.art === 'mgverz') throw new Error('Das ist ein Meldegruppenverzeichnis. Es gehört zur Brandmeldeanlage.'); }
  else for (const b of await I.tabelleLesen(datei || new File([text], 'Zellen.csv'))) { rows = b.rows; if (L.tabelleLs(rows)) break; }
  const T = L.tabelleLs(rows); if (!T) throw new Error('Keine Lautsprecherlinien gefunden. Nötig ist eine Spalte „Linie“ oder „Liniennummer“ mit Nummern wie 3A.');
  return T;
}
const vorschauHtml = (T, linien) => {
  const u = L.uebernehmenLs(linien, T.L, () => 'neu'), da = new Set(linien.map(kreis)), G = new Map();
  for (const e of T.L) { const g = G.get(e.kreis) || { n: 0, ort: '' }; g.n += e.nr ? 1 : e.anz || 0; g.ort = g.ort || e.bereich || e.ort || ''; G.set(e.kreis, g); }
  return `<p id="lv-ergebnis" role="status"><b>${mehrzahl(G.size, 'Linie', 'Linien')}</b> gelesen: ${u.linienNeu} neu, ${u.linienErgaenzt} ergänzt, ${G.size - u.linienNeu - u.linienErgaenzt} unverändert.${T.uebersprungen ? ` ${mehrzahl(T.uebersprungen, 'Zeile', 'Zeilen')} ohne Liniennummer übersprungen.` : ''}</p>
    <div class="tabelle-rahmen klein"><table class="liste eng"><thead><tr><th>Linie</th><th>Lautsprecher</th><th>Ort</th><th>Stand</th></tr></thead><tbody>${[...G].map(([k, g]) => `<tr><td>${esc(k)}</td><td>${g.n || ''}</td><td>${esc(g.ort)}</td><td>${da.has(k) ? '<span class="marke grau">vorhanden</span>' : '<span class="marke gruen">neu</span>'}</td></tr>`).join('')}</tbody></table></div>`;
};
A.lvEinlesen = el => einlesen(el.dataset.q);
/** Vorschau und Übernahme; datei: schon gewählt (Anhang im Auftrag) → true, wenn übernommen */
export async function einlesen(ref, datei = null) {
  const Q = await quelle(ref); let T = null;
  const ok = await dialog('Lautsprecherverzeichnis einlesen', `<p class="mut">Vorhandenes bleibt, nur leere Angaben werden ergänzt.${Q.p ? ' Alles geht in den Entwurf dieses Vorgangs.' : ''} ${anleitungLink('bedienung-lautsprecherverzeichnis')}</p>
    ${datei ? '' : `<label class="feld breit"><span>Datei (Word, Excel oder CSV)${optMarke('eine der beiden Angaben nötig')}</span><input type="file" id="lv-datei" accept=".docx,.xlsx,.csv,.txt"></label>
    <label class="feld breit"><span>oder Zellen aus Excel einfügen${optMarke('eine der beiden Angaben nötig')}</span><textarea id="lv-text" rows="3" placeholder="Linie, Anzahl, A/B, Typ, Etage, Ort, Verstärker"></textarea></label>`}<div id="lv-vorschau"></div>`, {
    breit: true, okText: 'Übernehmen', beiOk: async () => {
      if (!T) throw new Error(datei ? 'In dieser Datei gibt es nichts zu übernehmen.' : 'Bitte zuerst eine Datei wählen oder Zellen einfügen.');
      const N = await quelle(ref), u = L.uebernehmenLs(N.linien, T.L, () => 'r' + uid()); if (u.neu || u.ergaenzt || u.linienNeu || u.linienErgaenzt) N.schreiben(u.linien); return u;   // neu holen: der Abgleich kann inzwischen etwas gebracht haben
    }
  }, d => {
    const zeigen = async (datei, text) => { const z = $('#lv-vorschau', d); T = null; z.innerHTML = '';
      try { if (datei || text.trim()) { T = await lesen(datei, text); z.innerHTML = vorschauHtml(T, Q.linien); } } catch (e) { z.innerHTML = `<p class="fehler" role="alert">${esc(e.message)}</p>`; } };
    if (datei) return zeigen(datei, '');
    $('#lv-datei', d).addEventListener('change', e => zeigen(e.target.files[0], ''));
    $('#lv-text', d).addEventListener('input', e => { $('#lv-datei', d).value = ''; zeigen(null, e.target.value); });
  });
  if (!ok) return false;
  toast(ok.linienNeu || ok.linienErgaenzt ? `${mehrzahl(ok.linienNeu, 'Linie', 'Linien')} neu, ${ok.linienErgaenzt} ergänzt.` : 'Das Verzeichnis war schon vollständig.'); UI.neuZeichnen(); return true;
}

// ---------- Ausgabe
A.lvWord = async el => {
  const Q = await quelle(el.dataset.q), mitLs = Q.linien.some(l => (l.ls || []).length);
  const wahl = !mitLs ? 'linie' : await dialog('Lautsprecherverzeichnis als Word', `<fieldset class="feld"><legend>Eine Zeile je</legend><label class="check"><input type="radio" name="lv-z" value="linie" checked> Linie</label><label class="check"><input type="radio" name="lv-z" value="einzeln"> Lautsprecher</label></fieldset>`, { okText: 'Herunterladen', beiOk: d => $$('[name="lv-z"]', d).find(x => x.checked).value });
  if (!wahl) return;
  try {
    const W = await import('./word.js'), a = Q.a, blob = await W.lsVerzeichnisErzeugen(a, F.objektVon(a), F.kundeVon(a), L.zeilenLs(Q.linien, wahl === 'einzeln'), F.typName(a.typ));
    herunterladen(`Lautsprecherverzeichnis ${(a.anr || a.bez || 'Anlage').replace(/[^\w äöüÄÖÜß.-]+/g, '_')}.docx`, blob, blob.type);
  } catch (e) { toast(e.message, 'fehler'); }
};
/** Blockschaltbild der Linien: ein begonnenes öffnen, sonst aus dem Verzeichnis erzeugen; angepasst wird es im Editor */
A.lvBild = async el => {
  const Q = await quelle(el.dataset.q), D = await import('./dokumenteditor.js'), da = D.dokumenteVon(Q.a.id, Q.p?.id || '').find(x => x.art === 'blockschaltbild' && x.bild?.teil === 'ringe' && !x.fertig && !Object.keys(x.unterschriften || {}).length);
  if (da) { location.hash = D.dokLink(da.id); return; }
  const rd = D.ringDaten(Q.a, Q.p); if (!rd.T.length) { toast(rd.grund, 'fehler'); return; }
  const M = await import('./bsbeditor.js'); location.hash = D.dokLink(M.bsbErzeugen(Q.a, Q.p, D.kopfVon(Q.a, Q.p ? F.echterAuftrag(Q.p) : null), 'ringe', { teilnehmer: rd.T }));
};
