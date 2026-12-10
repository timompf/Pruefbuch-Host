// BMA Servicebuch – Dokumentation (seit 1.7.0, Spec 5): Dokumente aus den Daten erzeugen, aus Vorlagen einlesen oder aus Blöcken neu
// erstellen, im Programm bearbeiten, unterschreiben (Strichdaten), fertigstellen (PDF an der Anlage, nicht bearbeitbar).
import { A, UI, $, $$, esc, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, blobB64, dateiWahl } from './kern.js';
import { S, hol, liste, speichere, loesche, api, dateiUrl, dateiAblegen, dateienListe } from './speicher.js';
import * as F from './fach.js';
import * as D from './dokument.js';
import * as G from './signatur.js';

let DID = '';
export const dokumenteVon = (aid, pid = '') => liste('dokument', d => d.anlage === aid && (!pid || d.pruefung === pid)).sort((a, b) => String(b.zeit).localeCompare(String(a.zeit)));
/** Kopfdaten aus Kunde, Objekt, Anlage und Auftrag */
export function kopfVon(a, auftrag = null, art = '') {
  const o = F.objektVon(a), k = F.dokumentKunde({ art, anlage: a, auftrag });
  return { kunde: k?.name || '', kundeAdresse: F.anschrift(k), objekt: o?.name || a?.bez || '', objektAdresse: F.anschrift(o), kundenNr: k?.nr || '', auftragsNr: auftrag?.nummer || '' };
}
/** Inhalt, über den eine Unterschrift gebunden wird (ohne Unterschriften selbst) */
const inhalt = d => ({ id: d.id, titel: d.titel, kopf: d.kopf, bloecke: d.bloecke });
let LOGO = null;
async function logoLaden() {
  if (LOGO !== null) return LOGO;
  try { const L = (await dateienListe(null, 'vorlage:logo')).liste || []; const f = L[L.length - 1]; if (!f) return (LOGO = ''); const b = await api('dateien/' + encodeURIComponent(f.id), { antwort: 'blob' }); LOGO = `data:${f.endung === 'svg' ? 'image/svg+xml' : 'image/png'};base64,${await blobB64(b)}`; }
  catch (e) { LOGO = ''; }
  return LOGO;
}
export const logoVergessen = () => { LOGO = null; };
/** HTML eines Dokuments; o.ohneUnterschrift: Ausdruck ohne Unterschrift */
export async function dokHtml(d, o = {}) {
  const U = {}; for (const [r, s] of Object.entries(d.unterschriften || {})) U[r] = { name: s.name, ts: s.ts, svg: G.signaturSvg(s.striche, 300, 100) };
  return D.dokumentHtml({ titel: d.titel, kopf: d.kopf, bloecke: d.bloecke, fertig: d.fertig, logo: await logoLaden(), unterschriften: U, ohneUnterschrift: !!o.ohneUnterschrift }, { druckdatum: heute() });
}

/** Reiter „Dokumentation“ (IBN) bzw. Dokumente an der Anlage */
export function dokListe(el, a, { p = null, kontext = null } = {}) {
  const L = dokumenteVon(a.id, p?.id || ''), ed = F.darf(1);
  el.innerHTML = `<div class="titelzeile"><h2>Dokumentation</h2><div class="knopfreihe">${ed ? '<button class="b" data-a="dkNeu">＋ Neu aus Blöcken</button><button class="b" data-a="dkVorlage">Vorlage einlesen (Word/Excel)</button>' : ''}</div></div>
    ${ed && kontext ? `<div class="karte"><h3>Aus den Daten erzeugen</h3><div class="knopfreihe" id="dk-erzeugen">${Object.entries(D.ARTEN).filter(([k]) => !['frei', 'blockschaltbild'].includes(k)).map(([k, n]) => `<button class="b klein" data-a="dkErzeugen" data-art="${k}">${esc(n)}</button>`).join('')}</div><div class="knopfreihe" id="dk-bsb"><button class="b klein" data-a="dkBsb" data-art="anlage">Blockschaltbild</button><button class="b klein" data-a="dkBsb" data-art="netzwerk">Blockschaltbild Netzwerk</button><button class="b klein" data-a="dkBsb" data-art="bedienteile">Blockschaltbild Bedienteile</button></div><p class="mut klein">Meldegruppen- und Geräteverzeichnis entstehen aus dem Entwurf (Bestand + neu); das Blockschaltbild aus der Ringliste des Melderimports.</p></div>` : ''}
    ${L.length ? `<table class="liste" id="dk-liste"><thead><tr><th>Dokument</th><th>Stand</th><th></th></tr></thead><tbody>${L.map(d => `<tr><td><a href="#/dokument/${d.id}">${esc(d.titel)}</a></td><td>${d.fertig ? `<span class="marke gruen">fertig ${de(d.fertig)}</span>` : Object.keys(d.unterschriften || {}).length ? '<span class="marke blau">unterschrieben</span>' : '<span class="marke gelb">in Bearbeitung</span>'}</td><td>${d.pdf ? `<button class="b mini" data-a="dkPdfAnsehen" data-id="${esc(d.pdf)}">PDF</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine Dokumente.</p>'}`;
  DOK_KONTEXT = { a, p, kontext };
}
let DOK_KONTEXT = {};
A.dkErzeugen = el => {
  const { a, p, kontext } = DOK_KONTEXT, c = kontext();
  const d = D.dokumentAusDaten(el.dataset.art, a, c.entwurf, p, c);
  const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', ...d, zeit: jetztIso(), von: S.benutzer.name });
  location.hash = `#/dokument/${id}`;
};
A.dkNeu = async () => {
  const { a, p } = DOK_KONTEXT;
  const t = await dialog('Neues Dokument', felder([['titel', 'Titel', 'text', { pflicht: true, max: 120 }]], {}, 'dn-'), { okText: 'Anlegen', beiOk: d => { pflicht(d); return lesen(d).titel; } });
  if (!t) return;
  const au = p?.auftrag && hol(p.auftrag);
  const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', art: 'frei', titel: t, kopf: kopfVon(a, au), bloecke: [{ art: 'kopfdaten' }], zeit: jetztIso(), von: S.benutzer.name });
  location.hash = `#/dokument/${id}`;
};
A.dkVorlage = async () => {
  const { a, p } = DOK_KONTEXT, f = (await dateiWahl('.docx,.xlsx'))[0]; if (!f) return;
  try {
    const buf = await f.arrayBuffer(); let ein;
    if (/\.docx$/i.test(f.name)) ein = await (await import('./word.js')).docxInhalt(buf);
    else { const { xlsxBlaetter } = await import('./importe.js'); const B = await xlsxBlaetter(buf); ein = { absaetze: [], tabellen: B.map(b => (b.rows || []).filter(r => r.some(x => String(x).trim()))).filter(t => t.length) }; }
    const au = p?.auftrag && hol(p.auftrag);
    const id = speichere('dokument', null, { anlage: a.id, pruefung: p?.id || '', art: 'frei', titel: f.name.replace(/\.(docx|xlsx)$/i, ''), kopf: kopfVon(a, au), bloecke: D.vorlageZuBloecken(ein), vorlage: f.name, zeit: jetztIso(), von: S.benutzer.name });
    location.hash = `#/dokument/${id}`;
  } catch (e) { toast('Die Vorlage konnte nicht gelesen werden: ' + e.message, 'fehler'); }
};
A.dkBsb = async el => {
  const { a, p, kontext } = DOK_KONTEXT, c = kontext(), M = await import('./bsbeditor.js'), art = el.dataset.art;
  let o = {};
  if (art === 'anlage') { o = await dialog('Blockschaltbild', felder([['cat7', 'Netzwerkleitung (Cat. 7)', 'check'], ['pa', 'Potentialausgleich', 'check']], {}, 'bo-'), { okText: 'Erzeugen', beiOk: d => lesen(d) }); if (!o) return; }
  if (art === 'netzwerk') { o = await dialog('Netzwerk mehrerer Zentralen', felder([['z', 'Zentralen (je Zeile eine)', 'textlang', { pflicht: true, zeilen: 4 }], ['l', 'Verbindungen (je Zeile „1-2 LWL“)', 'textlang', { zeilen: 4 }]], {}, 'bn-'), { okText: 'Erzeugen', beiOk: d => { pflicht(d); const x = lesen(d), Z = x.z.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map((n, i) => ({ id: 'z' + (i + 1), name: n }));
      const L = String(x.l || '').split(/\r?\n/).map(s => s.trim().match(/^(\d+)\s*[-–]\s*(\d+)\s*(.*)$/)).filter(Boolean).map(m => ({ von: 'z' + m[1], nach: 'z' + m[2], kabel: m[3] || 'LWL' })).filter(l => Z.some(z => z.id === l.von) && Z.some(z => z.id === l.nach)); return { zentralen: Z, links: L }; } }); if (!o) return; }
  if (art === 'bedienteile') { o = await dialog('Abgesetzte Bedienteile', felder([['b', 'Bedienteile am BUS (je Zeile eines)', 'textlang', { pflicht: true, zeilen: 4 }], ['ring', 'als Ringleitung', 'check']], {}, 'bb-'), { okText: 'Erzeugen', beiOk: d => { pflicht(d); const x = lesen(d); return { bus: x.b.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(n => ({ name: n })), ring: x.ring }; } }); if (!o) return; }
  const id = M.bsbErzeugen(a, p, c.kopf, art, o); location.hash = `#/dokument/${id}`;
};
A.dkPdfAnsehen = async el => { const u = await dateiUrl(el.dataset.id); if (u) window.open(u, '_blank'); };

/** Editor: Blöcke bearbeiten, Vorschau, Unterschrift, Fertigstellen */
export async function dokumentAnsicht(el, id) {
  const d = hol(id); DID = id;
  if (!d) { el.innerHTML = '<h1>Dokument nicht gefunden</h1>'; return; }
  const a = hol(d.anlage), gesperrt = !!d.fertig || Object.keys(d.unterschriften || {}).length > 0, ed = F.darf(1) && !gesperrt;
  const zurueck = d.pruefung ? `#/ibn/${d.pruefung}/dokumentation` : `#/anlage/${d.anlage}/dokumente`;
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="${zurueck}">${a ? esc(F.anlageTitel(a)) : 'Anlage'}</a> › Dokument</p>
    <div class="titelzeile"><h1>${esc(d.titel)} ${d.fertig ? `<span class="marke gruen">fertig ${de(d.fertig)}</span>` : gesperrt ? '<span class="marke blau">unterschrieben – gesperrt</span>' : ''}</h1>
    <div class="knopfreihe"><button class="b" data-a="dkDruck">Drucken / PDF</button><button class="b" data-a="dkDruck" data-ohne="1">Ausdruck ohne Unterschrift</button>${F.darf(1) && !d.fertig ? '<button class="b" data-a="dkSign">Unterschreiben …</button><button class="b primaer" data-a="dkFertig">Fertigstellen</button>' : ''}${d.pdf ? `<button class="b" data-a="dkPdfAnsehen" data-id="${esc(d.pdf)}">PDF ansehen</button>` : ''}${ed ? '<button class="b gefahr" data-a="dkWeg">Löschen</button>' : ''}</div></div>
    ${Object.entries(d.unterschriften || {}).map(([r, s]) => `<p class="mut klein dk-sig" data-rolle="${esc(r)}">Unterschrift ${esc(r)}: ${esc(s.name)} · ${esc(de(s.ts))} · Prüfsumme ${G.signaturPruefen(s, G.dokHash(inhalt(d))) ? '<span class="gruen">gültig</span>' : '<span class="rot">passt nicht zum Dokument</span>'}</p>`).join('')}
    <div id="dk-bsb-editor"></div><div class="dokeditor"><div class="dokbloecke" id="dk-bloecke">${(d.bloecke || []).map((b, i) => blockEditor(b, i, ed)).join('')}${ed ? `<div class="knopfreihe">${[['kopfdaten', 'Kopfdaten'], ['text', 'Textabschnitt'], ['tabelle', 'Tabelle'], ['unterschrift', 'Unterschriftsfeld']].map(([k, n]) => `<button class="b klein" data-a="dkBlockNeu" data-art="${k}">＋ ${n}</button>`).join('')}</div>` : ''}</div>
    <iframe class="protokoll dokvorschau" title="Vorschau" sandbox="allow-same-origin" id="dk-vorschau"></iframe></div>`;
  if (d.art === 'blockschaltbild' && d.bild) (await import('./bsbeditor.js')).bsbEditor($('#dk-bsb-editor'), d, ed);
  const f = $('#dk-vorschau'); if (f) f.srcdoc = await dokHtml(d);
}
const BN = { kopfdaten: 'Kopfdaten', text: 'Textabschnitt', tabelle: 'Tabelle', unterschrift: 'Unterschriftsfeld', svg: 'Zeichnung' };
function blockEditor(b, i, ed) {
  const dis = ed ? '' : 'disabled', kn = ed ? `<span class="knopfreihe"><button class="b mini" data-a="dkHoch" data-i="${i}" title="nach oben">↑</button><button class="b mini" data-a="dkRunter" data-i="${i}" title="nach unten">↓</button><button class="b mini" data-a="dkBlockWeg" data-i="${i}" title="Block entfernen">×</button></span>` : '';
  let f = '';
  if (b.art === 'text') f = `<input placeholder="Überschrift (optional)" value="${esc(b.titel || '')}" data-c="dkFeld" data-i="${i}" data-f="titel" ${dis}><textarea rows="4" data-c="dkFeld" data-i="${i}" data-f="text" ${dis}>${esc(b.text || '')}</textarea>`;
  else if (b.art === 'tabelle') f = `<input placeholder="Überschrift (optional)" value="${esc(b.titel || '')}" data-c="dkFeld" data-i="${i}" data-f="titel" ${dis}><textarea rows="${Math.min(14, 2 + (b.zeilen || []).length)}" data-c="dkTabelle" data-i="${i}" ${dis} title="Je Zeile eine Tabellenzeile, Spalten mit Tabulator oder ; getrennt; erste Zeile = Kopf">${esc([(b.kopf || []).join(' ; '), ...(b.zeilen || []).map(z => z.join(' ; '))].join('\n'))}</textarea>`;
  else if (b.art === 'unterschrift') f = `<input value="${esc((b.rollen || ['Errichter', 'Betreiber']).join(', '))}" data-c="dkRollen" data-i="${i}" ${dis} title="Rollen, durch Komma getrennt">`;
  else if (b.art === 'kopfdaten') f = '<small class="mut">Kunde, Objekt (je mit Adresse), Kunden- und Auftragsnummer</small>';
  else if (b.art === 'svg') f = '<small class="mut">Zeichnung (z. B. Blockschaltbild)</small>';
  return `<div class="dokblock" data-i="${i}"><div class="titelzeile"><b>${esc(BN[b.art] || b.art)}</b>${kn}</div>${f}</div>`;
}
const bloeckeSetzen = f => { const d = hol(DID); const B = JSON.parse(JSON.stringify(d.bloecke || [])); f(B); speichere('dokument', DID, { bloecke: B }); UI.neuZeichnen(); };
A.dkFeld = el => bloeckeSetzen(B => { B[+el.dataset.i][el.dataset.f] = el.value; });
A.dkTabelle = el => bloeckeSetzen(B => { const Z = el.value.split(/\r?\n/).filter(z => z.trim()).map(z => z.split(/\t|\s*;\s*/).map(x => x.trim())); B[+el.dataset.i].kopf = Z[0] || []; B[+el.dataset.i].zeilen = Z.slice(1); });
A.dkRollen = el => bloeckeSetzen(B => { B[+el.dataset.i].rollen = el.value.split(',').map(x => x.trim()).filter(Boolean); });
A.dkBlockNeu = el => bloeckeSetzen(B => { B.push(el.dataset.art === 'tabelle' ? { art: 'tabelle', kopf: ['Spalte 1', 'Spalte 2'], zeilen: [['', '']] } : el.dataset.art === 'unterschrift' ? { art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] } : { art: el.dataset.art, text: '' }); });
A.dkBlockWeg = el => bloeckeSetzen(B => { B.splice(+el.dataset.i, 1); });
A.dkHoch = el => bloeckeSetzen(B => { const i = +el.dataset.i; if (i > 0) [B[i - 1], B[i]] = [B[i], B[i - 1]]; });
A.dkRunter = el => bloeckeSetzen(B => { const i = +el.dataset.i; if (i < B.length - 1) [B[i + 1], B[i]] = [B[i], B[i + 1]]; });
A.dkWeg = async () => { const d = hol(DID); if (await frage('Dokument löschen', 'Dieses Dokument löschen?', 'Löschen')) { loesche(DID); location.hash = d.pruefung ? `#/ibn/${d.pruefung}/dokumentation` : `#/anlage/${d.anlage}`; } };
A.dkDruck = async el => {
  const html = await dokHtml(hol(DID), { ohneUnterschrift: !!el.dataset.ohne });
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.sandbox = 'allow-same-origin allow-modals'; f.srcdoc = html; document.body.appendChild(f);
  f.onload = () => { try { f.contentWindow.print(); } catch (e) { toast('Drucken ist hier nicht möglich.', 'fehler'); } setTimeout(() => f.remove(), 60000); };
};
/** Unterschrift am Tablet: nur Strichdaten, gebunden an den Inhalt des Dokuments; danach ist das Dokument gesperrt */
A.dkSign = async () => {
  const d = hol(DID), R = [...new Set((d.bloecke || []).filter(b => b.art === 'unterschrift').flatMap(b => b.rollen || ['Errichter', 'Betreiber']))];
  if (!R.length) { toast('Das Dokument hat kein Unterschriftsfeld. Füge zuerst den Block „Unterschriftsfeld“ hinzu.', 'fehler'); return; }
  const s = await dialog('Unterschreiben', `<div class="raster">${felder([['rolle', 'Rolle', 'wahl', { werte: R, pflicht: true, std: R.find(r => !(d.unterschriften || {})[r]) || R[0] }], ['name', 'Name', 'text', { pflicht: true, std: S.benutzer.name }]], {}, 'ds-')}</div>
    <canvas id="sigc" width="600" height="200" class="sigflaeche" aria-label="Unterschriftsfeld"></canvas><button type="button" class="b klein" id="sigl">Löschen</button><p class="mut klein">Nach der Unterschrift ist das Dokument gesperrt. Gespeichert werden nur die Striche, fest an dieses Dokument gebunden.</p>`, {
    okText: 'Unterschreiben', beiOk: dlg => { pflicht(dlg); if (dlg._sig.leer()) throw new Error('Bitte unterschreiben.'); const x = lesen(dlg); return { rolle: x.rolle, sig: { name: x.name, ...G.sigBinden(dlg._sig.striche(), G.dokHash(inhalt(hol(DID)))) } }; }
  });
  if (!s) return;
  speichere('dokument', DID, { unterschriften: { ...(hol(DID).unterschriften || {}), [s.rolle]: s.sig }, gesperrt: true }); UI.neuZeichnen();
};
new MutationObserver(async () => { const c = document.querySelector('dialog #sigc'); if (c && !c.closest('dialog')._sig) { const { unterschriftFeld } = await import('./kern.js'); if (!c.closest('dialog')._sig) c.closest('dialog')._sig = unterschriftFeld(c); } }).observe(document.documentElement, { childList: true, subtree: true });
/** Fertigstellen: Datum setzen, sperren, PDF an der Anlage ablegen (Dateiname JJJJ-MM-TT-OBJEKT-DOKUMENT) */
A.dkFertig = async () => {
  const d = hol(DID);
  if (!await frage('Dokument fertigstellen', 'Das Dokument wird mit dem heutigen Datum fertiggestellt, gesperrt und als PDF in der Dokumentation der Anlage abgelegt.', 'Fertigstellen')) return;
  const fertig = heute(), name = D.dokumentName(fertig, d.kopf?.objekt, d.titel);
  speichere('dokument', DID, { fertig, gesperrt: true, name });
  try {
    const html = await dokHtml(hol(DID));
    const r = await api(`dokument/pdf?${new URLSearchParams({ anlage: d.anlage, name, bezug: 'dokument:' + DID })}`, { methode: 'POST', roh: html, kopf: { 'Content-Type': 'text/html; charset=utf-8' } });
    speichere('dokument', DID, { pdf: r.id, html });
    toast('Fertiggestellt und als PDF abgelegt.');
  } catch (e) { speichere('dokument', DID, { html: await dokHtml(hol(DID)) }); toast(`Fertiggestellt. ${e.message}`, 'fehler'); }
  UI.neuZeichnen();
};
