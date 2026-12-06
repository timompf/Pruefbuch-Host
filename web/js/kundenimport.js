// BMA Servicebuch – Kundenliste importieren (Vorschau mit Prüfung je Zeile, Korrigieren, Zusammenführen) und als Excel-Datei ausgeben
import { A, UI, $, esc, dialog, felder, lesen, toast, mehrzahl, heute, herunterladen } from './kern.js';
import { hol, liste, speichere, S } from './speicher.js';
import * as F from './fach.js';
import { tabelleLesen } from './importe.js';
import { kundenPlanen, NAMEN, FELDER_EDIT, LISTE_KOPF, kundenlisteZeilen, OHNE_VERTRAG } from './kundenplan.js';
import { xlsxErzeugen } from './dateien.js';

const KI = { rows: null, blaetter: [], blatt: 0, datei: '', opt: { einheit: 'min', techniker: 'auto', unbekannteTypen: 'eigen', korrekturen: {}, zusammen: [], technikerWahl: {}, vollstaendig: false }, plan: null, fehler: '', filter: 'alle', aus: new Set(), kuendigen: new Set(), ergebnis: null };
const ST = { neu: ['blau', 'neu'], geaendert: ['gelb', 'wird ergänzt/geändert'], vorhanden: ['grau', 'schon vorhanden'], doppelt: ['grau', 'doppelt'], fehler: ['rot', 'Fehler'], entfaellt: ['grau', 'entfällt'], klaerung: ['gelb', 'Zurückgestellt'] };
const STUFE = { fehler: '⛔', warnung: '⚠️', konflikt: '⚠️', info: 'ℹ️' };

function dbStand() {
  const kunden = liste('kunde').map(k => ({ id: k.id, name: k.name, nr: k.nr, nrs: k.nrs || [], kz: k.kz || '', strasse: k.strasse, plz: k.plz, ort: k.ort }));
  const objekte = liste('objekt').map(o => ({ id: o.id, kunde: o.kunde, name: o.name, strasse: o.strasse, plz: o.plz, ort: o.ort, zone: o.zone }));
  const anlagen = liste('anlage').map(a => ({ id: a.id, objekt: a.objekt, typ: a.typ, anr: a.anr, bez: a.bez, knr: a.knr, techniker: a.techniker, vertrag: a.vertrag, soll: a.soll, intervall: a.intervall, start: a.start, gekuendigt: a.gekuendigt || null, zeit: a.zeit, hersteller: a.hersteller, modell: a.modell, ehemalig: !!a.ehemalig }));
  return { kunden, objekte, anlagen, benutzer: F.technikerListe(), vertraege: F.listen().vertrag, hersteller: F.herstellerListe(), typen: F.KAT.typen, vorlagen: hol('importvorlagen') || {} };
}
function planen() {
  KI.fehler = ''; KI.plan = null;
  if (!KI.rows) return;
  try { KI.plan = kundenPlanen(KI.rows, KI.opt, dbStand()); } catch (e) { if (!e.planFehler) console.error(e); KI.fehler = e.message; }
}
export function kundenImportAnsicht(el) {
  if (!F.darf(3)) KI.opt.unbekannteTypen = 'auslassen';   // Anlagentypen (Einstellungen) schreibt nur der Administrator
  if (!F.darf(2)) { el.innerHTML = '<h1>Kundenliste importieren</h1><p class="hinweis">Dafür ist die Rolle Projektleiter nötig.</p>'; return; }
  const P = KI.plan, o = KI.opt;
  const wahl = (k, werte, t) => `<label>${t} <select data-c="kiOpt" data-k="${k}">${werte.map(([v, x]) => `<option value="${v}" ${o[k] === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  let h = `<p class="pfad"><a href="#/">Übersicht</a> › Kundenliste importieren</p><div class="titelzeile"><h1>Kundenliste importieren</h1><button class="b" data-a="kiAusgabe">Kundenliste als Excel-Datei ausgeben</button></div>
    <div class="karte"><p>Excel (.xlsx) oder CSV, eine Zeile je Anlage – z. B. die Servex-Kundenliste (Kunde, KdName, Ort/PlZ, Straße, Kunden-Nr., Zone, Wt-Intervall, Typ, AdName, Standort-Str., Standort-Ort, Techniker, Vertrag, Zeit pro Jahr, Zeit pro Wartung, Anlagennummer, Fabrikat, Typ).
    Nichts wird übernommen, bevor du die Vorschau geprüft und „Importieren“ geklickt hast. Vorhandene Kunden und Anlagen werden erkannt und nur ergänzt bzw. geändert, Technik, Prüfungen und Mängel bleiben unberührt.</p>
    <p><input type="file" id="ki-datei" accept=".xlsx,.csv,.txt" aria-label="Kundenliste wählen"> ${KI.datei ? `<b>${esc(KI.datei)}</b>` : ''}
    ${KI.blaetter.length > 1 ? `<label>Tabellenblatt <select data-c="kiBlatt">${KI.blaetter.map((b, i) => `<option value="${i}" ${i === KI.blatt ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}</p>
    <div class="werkzeug">${wahl('einheit', [['min', 'Minuten'], ['h', 'Stunden']], 'Zeiten in der Liste:')}${wahl('techniker', [['auto', 'automatisch erkennen'], ['nachname-vorname', 'NACHNAME VORNAME'], ['vorname-nachname', 'Vorname Nachname']], 'Techniker geschrieben als:')}
    ${F.darf(3) ? wahl('unbekannteTypen', [['eigen', 'als eigenen Anlagentyp anlegen'], ['auslassen', 'auslassen']], 'Unbekannte Anlagentypen:') : '<small class="mut">Unbekannte Anlagentypen werden ausgelassen (eigene Typen legt ein Administrator an; Zuordnung unter „Korrigieren“).</small>'}
    <label class="check"><input type="checkbox" id="ki-voll" data-c="kiVoll" ${o.vollstaendig ? 'checked' : ''}> Diese Liste ist vollständig (alle Anlagen mit Vertrag)</label></div></div>`;
  if (KI.ergebnis) h += `<div class="karte ok"><h2>Übernommen</h2><p>${esc(KI.ergebnis)}</p><p><a class="b primaer" href="#/">Zur Übersicht</a></p></div>`;
  if (KI.fehler) h += `<p class="fehler">${esc(KI.fehler)}</p>`;
  if (P) {
    const S = P.summe;
    h += `<details class="karte"><summary>Erkannte Spalten (Kopfzeile ${P.kopfzeile})</summary><table class="liste eng"><tbody>${P.spalten.map(s => `<tr><td>Spalte ${s.spalte}</td><td>${esc(s.text)}</td><td>${esc(s.feld)}</td></tr>`).join('')}</tbody></table></details>
      <div class="kacheln">${[['Zeilen', S.zeilen], ['neue Kunden', S.kundenNeu], ['vorhandene Kunden', S.kundenVorhanden], ['neue Anlagen', S.anlagenNeu], ['geänderte Anlagen', S.anlagenGeaendert], ['unverändert', S.anlagenVorhanden], ['doppelt', S.doppelt], ['Zeilen mit Fehler', S.fehler]]
        .map(([t, n]) => `<div class="kachel"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
      ${P.glob.map(([s, t]) => `<p class="${s === 'fehler' ? 'fehler' : 'hinweis'}">${STUFE[s]} ${esc(t)}</p>`).join('')}`;
    if (P.neueTypen.length) h += `<p class="hinweis">Neue eigene Anlagentypen: ${P.neueTypen.map(t => `<b>${esc(t.name)}</b>`).join(', ')}. Sie bekommen allgemeine Prüfpunkte, die sich unter Einstellungen › Anlagentypen anpassen lassen.</p>`;
    if (P.konflikte.length) h += `<div class="karte"><h2>Gleiche Kunden-Nr. bei verschiedenen Namen</h2>${P.konflikte.map((k, i) => `<p>Kunden-Nr. <b>${esc(k.nr)}</b>: ${k.namen.map(n => `„${esc(n)}“`).join(' und ')}${k.art === 'nr_db' ? ' (im Bestand)' : ''}
      ${k.art === 'nr' ? `<button class="b klein" data-a="kiZusammen" data-i="${i}" data-q="k">Zu „${esc(k.namen[0])}“ zusammenführen</button> <span class="mut">oder die Nummer über „Korrigieren“ ändern</span>` : ''}</p>`).join('')}</div>`;
    if (P.aehnlich.length) h += `<div class="karte"><h2>Ähnliche Schreibweisen</h2>${P.aehnlich.map((a, i) => `<p>${a.namen.map(n => `„${esc(n.name)}“ <small class="mut">(${esc(n.quelle)}${n.nrs.length ? ', Nr. ' + esc(n.nrs.join('/')) : ''})</small>`).join(', ')}<br>
      <label>Zusammenführen zu <select id="ki-ziel-${i}">${a.ziele.map(z => `<option>${esc(z)}</option>`).join('')}</select></label> <button class="b klein" data-a="kiZusammen" data-i="${i}" data-q="a">Zusammenführen</button> <span class="mut">Verschiedene Kunden? Dann nichts tun.</span></p>`).join('')}</div>`;
    if (o.zusammen.length) h += `<p class="mut">Zusammengeführt: ${o.zusammen.map(z => `${z.namen.map(esc).join(' + ')} → <b>${esc(z.ziel)}</b>`).join('; ')} <button class="b mini" data-a="kiZusammenWeg">Aufheben</button></p>`;
    if (P.techniker.length) h += `<div class="karte"><h2>Techniker ohne Benutzer</h2><p class="mut">Ein Benutzer wählen oder den Namen als Text übernehmen (lässt sich später ändern).</p><table class="liste eng"><tbody>${P.techniker.map(t => `<tr><td>${esc(t.text)}</td><td>${mehrzahl(t.zeilen.length, 'Zeile', 'Zeilen')}</td>
      <td><select data-c="kiTech" data-t="${esc(t.text.toLowerCase())}"><option value="">als Text „${esc(t.als)}“</option>${F.technikerListe().map(b => `<option ${o.technikerWahl[t.text.toLowerCase()] === b.name ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
    const Z = P.zeilen.filter(z => KI.filter === 'alle' || (KI.filter === 'meldung' ? z.m.some(([s]) => s !== 'info') : z.status === KI.filter));
    h += `<div class="titelzeile"><h2>Zeilen</h2><select data-c="kiFilter" aria-label="Filter">${[['alle', 'Alle Zeilen'], ['fehler', 'Mit Fehler'], ['meldung', 'Mit Fehler oder Warnung'], ['neu', 'Neu'], ['geaendert', 'Ergänzt/geändert'], ['vorhanden', 'Unverändert'], ['doppelt', 'Doppelt'], ['klaerung', 'Zurückgestellt']].map(([v, t]) => `<option value="${v}" ${KI.filter === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="tabelle-rahmen"><table class="liste kitab breit"><thead><tr><th>Zeile</th><th>Übernehmen</th><th>Kunde</th><th>Objekt</th><th>Anlagen</th><th>Meldungen</th><th></th></tr></thead><tbody>
      ${Z.slice(0, KI.max || 300).map(z => { const [f, t] = ST[z.status]; const kann = z.status === 'neu' || z.status === 'geaendert';
        const diffs = [...z.kdiff.map(d => ({ ...d, wo: 'Kunde' })), ...z.ob.flatMap(ob => ob.diff.map(d => ({ ...d, wo: ob.typName })))];
        const mf = z.m.filter(([s]) => s !== 'info'), mi = z.m.filter(([s]) => s === 'info');
        return `<tr class="${z.status === 'fehler' ? 'warn' : ''}"><td>${z.zeile}<br><span class="marke ${f}">${t}</span></td>
          <td>${kann ? `<input type="checkbox" data-c="kiAus" data-z="${z.zeile}" ${KI.aus.has(z.zeile) ? '' : 'checked'} aria-label="Zeile ${z.zeile} übernehmen">` : ''}</td>
          <td><b>${esc(z.w.name || '–')}</b><br><small class="mut">${esc(z.knr || '')}${z.kundeDb ? ' · vorhanden' : ''}</small></td>
          <td>${esc(z.w.bez || '')}<br><small class="mut">${esc([z.objAdr?.strasse, [z.objAdr?.plz, z.objAdr?.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small></td>
          <td>${z.ob.map(ob => `<span class="marke ${ob.doppelt ? 'grau' : ob.zuordnung?.stufe === 'klaerung' ? 'gelb' : ob.vorhanden ? (ob.diff.length ? 'gelb' : 'grau') : 'blau'}">${esc(ob.typName)}${ob.anr ? ' ' + esc(ob.anr) : ''}${ob.zuordnung?.stufe === 'klaerung' && z.status !== 'klaerung' ? ' (zurückgestellt)' : ''}</span>`).join(' ')}
            ${z.techniker ? `<br><small>${esc(z.techniker)}</small>` : ''}${diffs.length ? `<ul class="schlicht klein">${diffs.map(d => `<li>${esc(d.wo)} · ${esc(d.feld)}: ${d.alt ? `<s>${esc(d.alt)}</s> → ` : ''}<b>${esc(d.neu)}</b></li>`).join('')}</ul>` : ''}</td>
          <td class="meld">${mf.map(([s, x]) => `<div class="${s === 'konflikt' ? 'warnung' : s}">${STUFE[s]} ${esc(x)}</div>`).join('')}${mi.length ? `<details><summary>${mehrzahl(mi.length, 'Hinweis', 'Hinweise')}</summary>${mi.map(([, x]) => `<div class="mut">${esc(x)}</div>`).join('')}</details>` : ''}</td>
          <td><button class="b mini" data-a="kiKorr" data-z="${z.zeile}">Korrigieren</button></td></tr>`; }).join('')}</tbody></table></div>${Z.length > (KI.max || 300) ? `<p class="mut">Angezeigt werden ${KI.max || 300} von ${Z.length} Zeilen (Filter und Übernahme gelten für alle). <button class="b klein" data-a="kiMehr">Weitere 500 anzeigen</button></p>` : ''}`;
    // Kündigung je Anlage (Spec 4.6): nur mit „Diese Liste ist vollständig“; Standard: nichts angekreuzt. Teilimport: nur gezählt
    if (!o.vollstaendig && P.nichtInListe) h += `<p class="hinweis" id="ki-nicht-in-liste">ℹ️ nicht in dieser Liste: ${P.nichtInListe} <small class="mut">(vorhandene Anlagen mit Vertrag; zur Kündigung nur bei vollständiger Liste)</small></p>`;
    if (o.vollstaendig && P.kuendigen.length) {
      const gruppe = (t, L) => L.length ? `<tr><th colspan="6">${t}</th></tr>${L.map(a => `<tr><td><input type="checkbox" data-c="kiKuend" data-id="${esc(a.id)}" ${KI.kuendigen.has(a.id) ? 'checked' : ''} aria-label="${esc(a.kunde)} ${esc(a.anr)} kündigen"></td><td>${esc(a.kunde)}</td><td>${esc(a.objekt)}</td><td>${esc(a.anr || '–')}</td><td>${esc(F.typName(a.typ))}${a.bez ? `<br><small class="mut">${esc(a.bez)}</small>` : ''}</td><td>${esc(a.vertrag || '–')}</td></tr>`).join('')}` : '';
      h += `<div class="karte" id="ki-kuendigen"><h2>Zur Kündigung vorgeschlagen <span class="mut">(${P.kuendigen.length})</span></h2><p>In der neuen Kundenliste fehlen folgende bisherige Anlagen. Sollen sie auf gekündigt (Kein Wartungsvertrag) gesetzt werden?</p>
        <p class="mut">Nur angekreuzte Anlagen werden gekündigt (Vertrag „Kein Wartungsvertrag“, keine Wartungsquartale; der bisherige Vertrag wird gemerkt). Protokolle und Verlauf bleiben erhalten.</p>
        <p><button class="b mini" data-a="kiKuendAlle">alle</button> <button class="b mini" data-a="kiKuendKeine">keine</button></p>
        <div class="tabelle-rahmen"><table class="liste eng"><thead><tr><th></th><th>Kunde</th><th>Objekt</th><th>ANr</th><th>Typ</th><th>Vertrag</th></tr></thead><tbody>
        ${gruppe('Kunden ohne Zeile in der Datei', P.kuendigen.filter(a => !a.kundeInListe))}${gruppe('Kunden in der Datei', P.kuendigen.filter(a => a.kundeInListe))}</tbody></table></div></div>`;
    }
    const nk = kuendigWahl(P).length;
    const n = P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && !KI.aus.has(z.zeile)).length;
    h += `<div class="weiterleiste"><button class="b" data-a="kiVerwerfen">Verwerfen</button><button class="b primaer" data-a="kiImport" ${n || nk ? '' : 'disabled'}>Importieren (${mehrzahl(n, 'Zeile', 'Zeilen')}${nk ? `, ${nk} gekündigt` : ''})</button></div>`;
  }
  el.innerHTML = h;
}
const neu = () => { planen(); kundenImportAnsicht($('#haupt')); };
/** angekreuzte Kündigungen, die im aktuellen Plan noch vorgeschlagen sind (nur mit „vollständig“) */
const kuendigWahl = P => P && KI.opt.vollstaendig ? P.kuendigen.filter(a => KI.kuendigen.has(a.id)).map(a => a.id) : [];
document.addEventListener('change', async e => {
  if (e.target.id !== 'ki-datei') return;
  const f = e.target.files[0]; if (!f) return;
  try {
    KI.blaetter = await tabelleLesen(f); KI.datei = f.name; KI.ergebnis = null; KI.aus.clear(); KI.kuendigen.clear(); KI.opt.vollstaendig = false; KI.opt.korrekturen = {}; KI.opt.zusammen = [];
    KI.blatt = Math.max(0, KI.blaetter.findIndex(b => { try { kundenPlanen(b.rows, KI.opt, { typen: F.KAT.typen }); return true; } catch { return false; } }));
    KI.rows = KI.blaetter[KI.blatt]?.rows || null;
  } catch (err) { KI.rows = null; KI.blaetter = []; KI.fehler = err.message; kundenImportAnsicht($('#haupt')); return; }
  neu();
});
A.kiOpt = el => { KI.opt[el.dataset.k] = el.value; neu(); };
A.kiBlatt = el => { KI.blatt = +el.value; KI.rows = KI.blaetter[KI.blatt].rows; neu(); };
A.kiFilter = el => { KI.filter = el.value; KI.max = 300; kundenImportAnsicht($('#haupt')); };
A.kiMehr = () => { KI.max = (KI.max || 300) + 500; kundenImportAnsicht($('#haupt')); };
A.kiAus = el => { const z = +el.dataset.z; el.checked ? KI.aus.delete(z) : KI.aus.add(z); kundenImportAnsicht($('#haupt')); };
A.kiVoll = el => { KI.opt.vollstaendig = el.checked; KI.kuendigen.clear(); neu(); };
A.kiKuend = el => { el.checked ? KI.kuendigen.add(el.dataset.id) : KI.kuendigen.delete(el.dataset.id); kundenImportAnsicht($('#haupt')); };
A.kiKuendAlle = () => { for (const a of KI.plan?.kuendigen || []) KI.kuendigen.add(a.id); kundenImportAnsicht($('#haupt')); };
A.kiKuendKeine = () => { KI.kuendigen.clear(); kundenImportAnsicht($('#haupt')); };
A.kiTech = el => { if (el.value) KI.opt.technikerWahl[el.dataset.t] = el.value; else delete KI.opt.technikerWahl[el.dataset.t]; neu(); };
A.kiZusammen = el => {
  const i = +el.dataset.i;
  if (el.dataset.q === 'k') { const k = KI.plan.konflikte[i]; KI.opt.zusammen.push({ namen: k.namen, ziel: k.namen[0] }); }
  else { const a = KI.plan.aehnlich[i]; KI.opt.zusammen.push({ namen: a.namen.map(n => n.name), ziel: $(`#ki-ziel-${i}`).value }); }
  neu();
};
A.kiZusammenWeg = () => { KI.opt.zusammen = []; neu(); };
A.kiVerwerfen = () => { Object.assign(KI, { rows: null, blaetter: [], plan: null, datei: '', fehler: '', ergebnis: null }); KI.aus.clear(); KI.kuendigen.clear(); KI.opt.vollstaendig = false; KI.opt.korrekturen = {}; KI.opt.zusammen = []; KI.opt.technikerWahl = {}; kundenImportAnsicht($('#haupt')); };
A.kiKorr = async el => {
  const z = KI.plan.zeilen.find(x => x.zeile === +el.dataset.z);
  const ok = await dialog(`Zeile ${z.zeile} korrigieren`, `<p class="mut">Die Korrektur gilt nur für diesen Import; die Datei bleibt unverändert.</p><div class="raster">${felder(FELDER_EDIT.map(f => [f, NAMEN[f], 'text', { max: 200 }]), z.roh, 'kk-')}</div>`, {
    breit: true, okText: 'Übernehmen', beiOk: d => { const x = lesen(d), k = {}; for (const f of FELDER_EDIT) if ((x[f] || '') !== (z.roh[f] || '')) k[f] = x[f]; if (Object.keys(k).length) KI.opt.korrekturen[z.zeile] = { ...(KI.opt.korrekturen[z.zeile] || {}), ...k }; }
  });
  if (ok) neu();
};
A.kiImport = async () => {
  planen(); const P = KI.plan; if (!P) return;
  const zeilen = P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && !KI.aus.has(z.zeile));
  const fz = P.zeilen.filter(z => z.status === 'fehler').length, kw = kuendigWahl(P);
  if (!await dialog('Kundenliste importieren', `<p>${mehrzahl(zeilen.length, 'Zeile wird', 'Zeilen werden')} übernommen${kw.length ? `, ${mehrzahl(kw.length, 'Anlage wird', 'Anlagen werden')} gekündigt (Kein Wartungsvertrag)` : ''}.${fz ? ` ${mehrzahl(fz, 'Zeile mit Fehler wird', 'Zeilen mit Fehler werden')} nicht übernommen.` : ''}</p>`, { okText: 'Importieren' })) return;
  KI.ergebnis = kundenUebernehmen(P, zeilen, kw);
  Object.assign(KI, { rows: null, blaetter: [], plan: null, datei: '' }); KI.aus.clear(); KI.kuendigen.clear(); KI.opt.vollstaendig = false; KI.opt.korrekturen = {}; KI.opt.zusammen = []; KI.opt.technikerWahl = {};
  toast('Kundenliste übernommen.'); kundenImportAnsicht($('#haupt'));
};

/** Kündigungsvermerk (Spec 4.6): wann, aus welcher Datei, von wem, bisheriger Stand */
const kuendigVermerk = a => ({ datum: heute(), datei: KI.datei, von: S.benutzer?.name || '', vorher: { vertrag: a.vertrag || '', soll: a.soll || [true, true, true, true], intervall: a.intervall ?? null, start: a.start ?? null } });
/** Plan in Datensätze umsetzen; kuendigen: angekreuzte Kennungen aus P.kuendigen (Spec 4.6). Liefert einen Satz für die Anzeige */
export function kundenUebernehmen(P, zeilen, kuendigen = []) {
  const n = { k: 0, kg: 0, ku: 0, o: 0, a: 0, ag: 0, t: 0, g: 0, r: 0 };
  // eigene Anlagentypen zuerst
  const zurueck = o => o.zuordnung?.stufe === 'klaerung';   // Anlage in Klärung (1.6.0, Tabelle 4.4): wird nicht übernommen
  const brauch = new Set(zeilen.flatMap(z => z.ob.filter(o => o.neuerTyp && !o.doppelt && !zurueck(o)).map(o => o.typ)));
  if (brauch.size && F.darf(3)) {
    const kat = hol('katalog') || {}, typen = { ...(kat.typen || {}) };
    for (const t of P.neueTypen) if (brauch.has(t.key) && !typen[t.key]) { typen[t.key] = F.eigenerTyp(t.name); n.t++; }
    speichere('einstellung', 'katalog', { typen, entfernt: kat.entfernt || [] }); F.katalogAnwenden();
  }
  const kunden = {}, objekte = {};
  const norm = s => String(s ?? '').toLowerCase().replace(/[^0-9a-zäöüß]/g, '');
  for (const z of zeilen) {
    const w = z.w;
    let kid = z.kundeDb || kunden[z.gk];
    if (!kid) {
      kid = speichere('kunde', null, { name: w.name, nr: w.nr, nrs: z.nrs.filter(x => x.toLowerCase() !== String(w.nr).toLowerCase()), kz: w.kz || '', strasse: z.adr?.strasse || '', plz: z.adr?.plz || '', ort: z.adr?.ort || '' });
      kunden[z.gk] = kid; n.k++;
    } else if (z.kdiff.length) {
      const f = {};
      for (const d of z.kdiff) { if (d.k === 'kname') { f.name = d.wert; n.ku++; } if (d.k === 'kz') f.kz = d.wert; if (d.k === 'nrs') f.nrs = d.wert; if (d.k === 'kadr') Object.assign(f, { strasse: d.wert.strasse, plz: d.wert.plz, ort: d.wert.ort }); }
      speichere('kunde', kid, f); n.kg++;
    }
    for (const ob of z.ob) {
      if (ob.doppelt || zurueck(ob)) continue;
      if (ob.vorhanden) {
        if (!ob.diff.length) continue;
        const a = hol(ob.dbId), fa = {}, fo = {};
        for (const d of ob.diff) {
          if (d.ziel === 'objekt') { if (d.k === 'zone') fo.zone = d.wert; if (d.k === 'oname') fo.name = d.wert; if (d.k === 'oadr') Object.assign(fo, { strasse: d.wert.strasse, plz: d.wert.plz, ort: d.wert.ort }); }
          else if (d.k === 'reaktivieren') {   // wieder unter Vertrag (Spec 4.6); der Kündigungsvermerk bleibt als Verlauf erhalten
            Object.assign(fa, { vertrag: d.wert.vertrag, soll: d.wert.soll, intervall: d.wert.intervall ?? null, start: d.wert.start ?? null }); n.r++;   // null: planVon rechnet aus soll
          } else fa[d.k] = d.wert;
        }
        if (fa.vertrag === OHNE_VERTRAG && a.vertrag !== OHNE_VERTRAG) { fa.gekuendigt = kuendigVermerk(a); n.g++; }   // Kündigung laut Datei: bisherigen Stand merken
        if (Object.keys(fa).length) speichere('anlage', a.id, fa);
        if (Object.keys(fo).length && a.objekt) speichere('objekt', a.objekt, fo);
        n.ag++; continue;
      }
      const okey = `${kid}|${norm(w.bez)}`;
      let oid = objekte[okey] || liste('objekt', o => o.kunde === kid && norm(o.name) === norm(w.bez))[0]?.id;
      if (!oid) {
        const ap = w.ap ? [{ name: w.ap, telefon: w.aptel || '', email: w.apmail || '', haupt: true }] : [];
        const notiz = (z.zusatz || []).map(([t, v]) => `${t}: ${v}`).join('\n');
        oid = speichere('objekt', null, { kunde: kid, name: w.bez, strasse: z.objAdr?.strasse || '', plz: z.objAdr?.plz || '', ort: z.objAdr?.ort || '', zone: w.fz || '', kontakte: ap,
          ...(w.ap ? { hname: w.ap, htel: w.aptel || '', hmail: w.apmail || '' } : {}), ...(notiz ? { notiz } : {}) });
        n.o++;
      }
      objekte[okey] = oid;
      const kurz = F.KAT.typen[ob.typ]?.kurz || ob.typ;
      speichere('anlage', null, { objekt: oid, typ: ob.typ, bez: `${kurz}${ob.anr ? ' ' + ob.anr : ''}`, anr: ob.anr, knr: z.knr || '', techniker: z.techniker, vertrag: z.vertrag || '', soll: z.soll || [true, true, true, true],
        ...(z.intervall ? { intervall: z.intervall } : {}), zeit: z.zeit, hersteller: w.her || '', modell: w.typ || '', gruppen: [], netz: [], steuer: [], seiten: {}, importiert: { datei: KI.datei, datum: heute(), zeile: z.zeile } });
      n.a++;
    }
  }
  // Kündigung je Anlage (Spec 4.6): nur vorgeschlagene, noch mit Vertrag geführte Anlagen; nie „ehemalig“, nichts gelöscht, bisheriger Stand gemerkt
  const vorgeschlagen = new Set((P.kuendigen || []).map(a => a.id));
  for (const id of kuendigen) {
    const a = hol(id); if (!a || !vorgeschlagen.has(id) || !F.mitVertrag(a)) continue;
    speichere('anlage', id, { vertrag: OHNE_VERTRAG, soll: [false, false, false, false], gekuendigt: kuendigVermerk(a) });
    n.g++;
  }
  UI.neuZeichnen?.();
  return [`${mehrzahl(n.k, 'neuer Kunde', 'neue Kunden')}`, `${mehrzahl(n.o, 'neues Objekt', 'neue Objekte')}`, `${mehrzahl(n.a, 'neue Anlage', 'neue Anlagen')}`,
    n.kg ? `${n.kg}× Kundendaten ergänzt` : '', n.ku ? `${mehrzahl(n.ku, 'Kunde', 'Kunden')} umbenannt` : '', n.ag ? `${mehrzahl(n.ag, 'Anlage', 'Anlagen')} ergänzt/geändert` : '', n.t ? `${mehrzahl(n.t, 'eigener Anlagentyp', 'eigene Anlagentypen')} angelegt` : '', n.r ? `${mehrzahl(n.r, 'Anlage', 'Anlagen')} wieder unter Vertrag` : '', n.g ? `${mehrzahl(n.g, 'Anlage', 'Anlagen')} gekündigt` : ''].filter(Boolean).join(', ') + '.';
}

A.kiAusgabe = async () => {
  const L = kundenlisteZeilen({ ...dbStand(), anlagen: liste('anlage').map(a => ({ ...a })) });
  if (!L.length) { toast('Es gibt noch keine Anlagen.', 'fehler'); return; }
  const blob = await xlsxErzeugen([{ name: 'Kundenliste', rows: [LISTE_KOPF, ...L], zahlSpalten: [6, 13, 14] }]);
  herunterladen(`Kundenliste ${heute()}.xlsx`, blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`${mehrzahl(L.length, 'Anlage', 'Anlagen')} ausgegeben (Format der Servex-Kundenliste: Wt-Intervall in Monaten, Zeiten in Minuten).`);
};
