// BMA Servicebuch – Kundenliste importieren (Vorschau mit Prüfung je Zeile, Korrigieren, Zusammenführen) und als Excel-Datei ausgeben.
// Zustand, Lesen/Zuordnen und Übernahme; die Darstellung der Importübersicht (Spec 4.8) steht in importansicht.js
import { A, UI, $, esc, dialog, felder, lesen, toast, mehrzahl, heute, jetztIso, herunterladen, uid, klein } from './kern.js';
import { hol, liste, speichere, S, schnappschuss, zuruecksetzen, verwerfeNeu, stapel, beobachte } from './speicher.js';
import * as F from './fach.js';
import { tabelleLesen } from './importe.js';
import { kundenPlanen, NAMEN, FELDER_EDIT, LISTE_KOPF, kundenlisteZeilen } from './kundenplan.js';
import { xlsxErzeugen } from './dateien.js';
import { aenderungenAus } from './importaenderungen.js';
import { offeneKlaerungen } from './klaerungsansicht.js';
import { anwenden } from './importuebernahme.js';
import { anleitungLink } from './wiki.js';
import { fehlendePersonen } from './personen.js';
import { STUFE, KACHELN, JE_SEITE, kachelnHtml, filterVon, sortiert, passtSuche, tabelleHtml, rueckfragenHtml, kuendigungHtml, zahlenHtml, protokollHtml, dzAngleichen } from './importansicht.js';

const KI = { rows: null, blaetter: [], blatt: 0, datei: '', opt: { einheit: 'min', techniker: 'auto', unbekannteTypen: 'eigen', korrekturen: {}, zusammen: [], technikerWahl: {}, vollstaendig: false }, plan: null, fehler: '',
  filter: 'alle', suche: '', seite: 0, aus: new Set(), kuendigen: new Set(), kuendDatei: new Set(), rueckfragen: {}, aenderungAus: new Set(), ergebnis: null };   // kuendDatei: bestätigte Kündigungen laut Datei (Punkt 4)
const MAX_GRUPPEN = 30, MAX_NAMEN = 12;   // Anzeige ähnlicher Schreibweisen gekappt (große Listen); die Gruppen selbst bleiben vollständig

function dbStand() {
  const V = new Map(), v = x => { V.set(x.id, x._v); return x; };   // Versionsstempel zur Zeit der Planung (Spec 4.9: Bestand seit dem Planen unverändert)
  KI.versionen = V;
  const kunden = liste('kunde').map(v).map(k => ({ id: k.id, name: k.name, nr: k.nr, nrs: k.nrs || [], kz: k.kz || '', strasse: k.strasse, plz: k.plz, ort: k.ort, zusammengefuehrt: k.zusammengefuehrt || null, ausgeblendet: k.ausgeblendet || null }));   // zusammengeführte nehmen an der Erkennung nicht teil, ausgeblendete nur als Hinweis auf den behaltenen
  const objekte = liste('objekt').map(v).map(o => ({ id: o.id, kunden: F.kundenVon(o).map(x => x.kunde), kunde: F.kundenVon(o)[0]?.kunde || '', name: o.name, strasse: o.strasse, plz: o.plz, ort: o.ort, zone: o.zone, adresseVomKunden: !!o.adresseVomKunden, aliase: o.aliase || [] }));
  const anlagen = liste('anlage', a => !a.zusammengefuehrt).map(v).map(a => ({ id: a.id, objekt: a.objekt, kunde: a.kunde || '', typ: a.typ, anr: a.anr, bez: a.bez, knr: a.knr, techniker: a.techniker, vertrag: a.vertrag, soll: a.soll, intervall: a.intervall, start: a.start, gekuendigt: a.gekuendigt || null, zeit: a.zeit, hersteller: a.hersteller, modell: a.modell, ehemalig: !!a.ehemalig }));
  // gespeicherte Klärungsfälle (Punkt 1): Ziel einer Entscheidung bleibt Kandidat, Zeilen eines entschiedenen Falls mit gleichem Inhalt gelten als „bereits entschieden“
  const klaerungen = liste('klaerung').map(k => ({ id: k.id, schluessel: k.schluessel, art: k.art, status: k.status, entscheidung: k.entscheidung || null, realisiert: k.realisiert || '', vorschlag: k.vorschlag || '', import: k.import || null }));
  return { kunden, objekte, anlagen, klaerungen, benutzer: F.technikerListe(), vertraege: F.listen().vertrag, hersteller: F.herstellerListe(), typen: F.KAT.typen, vorlagen: hol('importvorlagen') || {} };
}
function planen() {
  KI.fehler = ''; KI.plan = null;
  if (!KI.rows) return;
  KI.planTech = techStand(); KI.veraltet = false;
  // herkunft (Datei, Importdatum): Wiederholung desselben Imports erkennt die aus genau einer Zeile angelegte Anlage (Runde 4, C1)
  try { KI.plan = kundenPlanen(KI.rows, { ...KI.opt, herkunft: { datei: KI.datei, datum: heute() } }, dbStand()); } catch (e) { if (!e.planFehler) console.error(e); KI.fehler = e.message; }
}
const techStand = () => JSON.stringify(F.technikerListe());
// Bestand geändert (Abgleich, andere Ansicht) oder Technikerliste nachgeladen: beim nächsten Zeichnen neu planen (sonst falsche „kein Benutzer“-Warnungen bzw. veraltete Vorschau)
beobachte((ids, quelle) => { if (quelle !== 'status' && KI.rows && ids?.length) KI.veraltet = true; });
/** Auswahl für aenderungenAus (Spec 4.6/4.9): abgewählte Zeilen, Rückfragen, angekreuzte Kündigungen (nur mit „vollständig“), abgewählte Einzeländerungen */
const wahl = P => ({ aus: new Set(P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && KI.aus.has(z.zeile)).map(z => z.zeile)), rueckfragen: { ...KI.rueckfragen }, kuendigen: new Set(kuendigWahl(P)), aenderungAus: new Set(KI.aenderungAus), kuendigungDatei: new Set(KI.kuendDatei) });
const ctxAus = (vorschau = false) => { let n = 0; return { hol, alle: art => liste(art), uid: vorschau ? art => `vorschau-${art}-${++n}` : art => uid(art[0]), datei: KI.datei, datum: heute(), zeit: jetztIso(),   /* Ortszeit wie im Klärungsverlauf (Punkt 9) */ von: S.benutzer?.name || '',
  typen: F.KAT.typen, eigenerTyp: F.eigenerTyp, darfTypen: F.darfVerw('kataloge'), protokoll: !vorschau && F.darfVerw('import'), version: id => KI.versionen?.get(id) }; };
/** Änderungsliste zur aktuellen Auswahl ohne zu schreiben (Zähler der Kacheln und der Zusammenfassung) */
const vorschau = P => aenderungenAus(P, wahl(P), ctxAus(true));
/** für Tests und Fehlersuche: Plan und vorhergesagte Zahlen der aktuellen Auswahl */
export const kiZustand = () => ({ plan: KI.plan, zahlen: KI.plan ? vorschau(KI.plan).zahlen : null });
const nicht = P => ({ fehler: P.summe.fehler, aus: wahl(P).aus.size, klaerung: P.zeilen.filter(z => z.status === 'klaerung').length });
const klaerungLink = () => `<a id="ki-klaerung-link" href="#/vorgaenge/klaerung">Klärungsliste (${offeneKlaerungen()} offen)</a>`;

export function kundenImportAnsicht(el = $('#haupt')) {
  if (!F.darfVerw('kataloge')) KI.opt.unbekannteTypen = 'auslassen';   // Anlagentypen (Einstellungen) schreibt nur, wer Kataloge pflegen darf (21.12.2026)
  if (!F.darfVerw('import')) { el.innerHTML = '<h1>Kundenliste importieren</h1><p class="hinweis">Dafür fehlt dir das Recht „Kundenliste importieren“ (Einstellungen › Benutzer &amp; Techniker › Benutzer &amp; Rechte).</p>'; return; }
  if (!F.volleSicht()) { el.innerHTML = `<h1>Kundenliste importieren</h1><p class="hinweis" id="ki-nur-voll">${F.NUR_VOLLE_SICHT}</p>`; return; }   // Server nimmt Klärungsfälle sonst nicht an
  if (KI.rows && (KI.veraltet || (KI.plan && KI.planTech !== techStand()))) planen();
  const P = KI.plan, o = KI.opt;
  const opt = (k, werte, t) => `<label>${t} <select data-c="kiOpt" data-k="${k}">${werte.map(([v, x]) => `<option value="${v}" ${o[k] === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
  let h = `<p class="pfad"><a href="#/">Übersicht</a> › Kundenliste importieren</p><div class="titelzeile"><h1>Kundenliste importieren</h1><div class="knopfreihe"><button class="b" data-a="kiAusgabe">Kundenliste als Excel-Datei ausgeben</button></div></div>
    <div class="karte" id="ki-kopf">${anleitungLink('bedienung-import-tabellen')}<p>Excel (.xlsx) oder CSV, eine Zeile je Anlage – z. B. die Servex-Kundenliste (Kunde, KdName, Ort/PlZ, Straße, Kunden-Nr., Zone, Wt-Intervall, Typ, AdName, Standort-Str., Standort-Ort, Techniker, Vertrag, Zeit pro Jahr, Zeit pro Wartung, Anlagennummer, Fabrikat, Typ).
    Nichts wird übernommen, bevor du die Zusammenfassung bestätigt hast. Vorhandene Kunden und Anlagen werden erkannt und nur ergänzt bzw. geändert, Anschriften nie überschrieben, Technik, Prüfungen und Mängel bleiben unberührt.</p>
    <p class="ki-datei"><input type="file" id="ki-datei" accept=".xlsx,.csv,.txt" aria-label="Kundenliste wählen"> ${KI.datei ? `<span>Datei: <b>${esc(KI.datei)}</b>${KI.blaetter.length ? ` · Blatt: <b>${esc(KI.blaetter[KI.blatt]?.name || '')}</b>` : ''}</span>` : ''}
    ${KI.blaetter.length > 1 ? `<label>Tabellenblatt <select data-c="kiBlatt">${KI.blaetter.map((b, i) => `<option value="${i}" ${i === KI.blatt ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}</p>
    <div class="werkzeug">${opt('einheit', [['min', 'Minuten'], ['h', 'Stunden']], 'Zeiten in der Liste:')}${opt('techniker', [['auto', 'automatisch erkennen'], ['nachname-vorname', 'NACHNAME VORNAME'], ['vorname-nachname', 'Vorname Nachname']], 'Techniker geschrieben als:')}
    ${F.darfVerw('kataloge') ? opt('unbekannteTypen', [['eigen', 'als eigenen Anlagentyp anlegen'], ['auslassen', 'auslassen']], 'Unbekannte Anlagentypen:') : '<small class="mut">Unbekannte Anlagentypen werden ausgelassen (eigene Typen legt an, wer Kataloge pflegen darf; Zuordnung unter „Korrigieren“).</small>'}
    <label class="check"><input type="checkbox" id="ki-voll" data-c="kiVoll" ${o.vollstaendig ? 'checked' : ''}> Diese Liste ist vollständig (alle Anlagen mit Vertrag)</label></div></div>`;
  if (KI.ergebnis) h += `<div class="karte ok" id="ki-ergebnis"><h2>Übernommen</h2><p>${esc(KI.ergebnis.text)}</p>${zahlenHtml(KI.ergebnis.zahlen)}
    <div class="knopfreihe links">${klaerungLink()}<a class="b primaer" href="#/">Zur Übersicht</a></div></div>`;
  if (KI.fehler) h += `<p class="fehler">${esc(KI.fehler)}</p>`;
  if (P) {
    const L = vorschau(P), n = L.zahlen;
    h += P.glob.map(([s, t]) => `<p class="${s === 'fehler' ? 'fehler' : 'hinweis'}">${STUFE[s]} ${esc(t)}</p>`).join('');
    if (P.neueTypen.length) h += `<p class="hinweis">Neue eigene Anlagentypen: ${P.neueTypen.map(t => `<b>${esc(t.name)}</b>`).join(', ')}. Sie bekommen allgemeine Prüfpunkte, die sich unter Einstellungen › Prüfvorgaben › Anlagentypen anpassen lassen.</p>`;
    if (P.konflikte.length) h += `<div class="karte"><h2>Gleiche Kunden-Nr. bei verschiedenen Namen</h2>${P.konflikte.some(k => k.art === 'nr') ? '<p class="mut">Zusammenführen oder die Nummer über „Korrigieren“ ändern.</p>' : ''}
      <div class="ki-raster" id="ki-konflikte"><span class="ki-kopf">Namen</span><span class="ki-kopf">Zusammenführen zu</span><span class="ki-kopf"></span>${P.konflikte.map((k, i) => `<div class="ki-namen">Kunden-Nr. <b>${esc(k.nr)}</b>: ${k.namen.map(x => `„${esc(x)}“`).join(' und ')}${k.art === 'nr_db' ? ' (im Bestand)' : k.art === 'nr_klaerung' ? ' <span class="mut">(Klärungsfall – die Nr. wird bei der Klärung nicht übernommen)</span>' : ''}</div>
      ${k.art === 'nr' ? `<div class="ki-ziel">„${esc(k.namen[0])}“</div><div class="ki-knopf"><button class="b klein" data-a="kiZusammen" data-i="${i}" data-q="k">Zusammenführen</button></div>` : '<div class="ki-ziel mut">–</div><div class="ki-knopf"></div>'}`).join('')}</div></div>`;
    if (P.aehnlich.length) h += `<div class="karte"><h2>Ähnliche Schreibweisen <span class="mut">(${P.aehnlich.length})</span></h2><p class="mut">Verschiedene Kunden? Dann nichts tun.</p>
      <div class="ki-raster" id="ki-aehnlich"><span class="ki-kopf">Namen</span><span class="ki-kopf">Zusammenführen zu</span><span class="ki-kopf"></span>${P.aehnlich.slice(0, MAX_GRUPPEN).map((a, i) => `<div class="ki-namen">${a.namen.slice(0, MAX_NAMEN).map(x => `„${esc(x.name)}“ <small class="mut">(${esc(x.quelle)}${x.nrs.length ? ', Nr. ' + esc(x.nrs.join('/')) : ''})</small>`).join(', ')}${a.namen.length > MAX_NAMEN ? ` <span class="mut">und ${a.namen.length - MAX_NAMEN} weitere</span>` : ''}</div>
      <div class="ki-ziel"><select id="ki-ziel-${i}" aria-label="Zusammenführen zu">${a.ziele.slice(0, MAX_NAMEN).map(z => `<option>${esc(z)}</option>`).join('')}</select></div><div class="ki-knopf"><button class="b klein" data-a="kiZusammen" data-i="${i}" data-q="a">Zusammenführen</button></div>`).join('')}</div>
      ${P.aehnlich.length > MAX_GRUPPEN ? `<p class="mut">Angezeigt werden ${MAX_GRUPPEN} von ${P.aehnlich.length} Gruppen; die Hinweise stehen auch in den Zeilen (Kachel „Mit Warnung“).</p>` : ''}</div>`;
    if (o.zusammen.length) h += `<p class="mut">Zusammengeführt: ${o.zusammen.map(z => `${z.namen.map(esc).join(' + ')} → <b>${esc(z.ziel)}</b>`).join('; ')} <button class="b mini" data-a="kiZusammenWeg">Aufheben</button></p>`;
    if (P.techniker.length) h += `<div class="karte"><h2>Techniker ohne Benutzer</h2><p class="mut">Ein Benutzer wählen oder den Namen als Text übernehmen (lässt sich später ändern).</p><table class="liste eng"><tbody>${P.techniker.map(t => `<tr><td>${esc(t.text)}</td><td>${mehrzahl(t.zeilen.length, 'Zeile', 'Zeilen')}</td>
      <td><select data-c="kiTech" data-t="${esc(t.text.toLowerCase())}"><option value="">als Text „${esc(t.als)}“</option>${F.technikerListe().map(b => `<option ${o.technikerWahl[t.text.toLowerCase()] === b.name ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
    h += `<details class="karte"><summary>Erkannte Spalten (Kopfzeile ${P.kopfzeile})</summary><table class="liste eng"><tbody>${P.spalten.map(s => `<tr><td>Spalte ${s.spalte}</td><td>${esc(s.text)}</td><td>${esc(s.feld)}</td></tr>`).join('')}</tbody></table></details>`;
    h += `<div class="titelzeile"><h2>Übersicht</h2><p class="mut ki-klaerung">${klaerungLink()}</p></div>${kachelnHtml(P, n, KI.filter)}`;
    h += rueckfragenHtml(P, KI.rueckfragen) + kuendigungHtml(P, KI.kuendigen, o.vollstaendig);
    // Zeilen: Filter (Kachel) und Suche, sortiert nach Handlungsbedarf, 300 je Seite
    const f = filterVon(KI.filter), s = klein(KI.suche).trim();
    const Z = sortiert(P).filter(z => f(z) && passtSuche(z, s)), seiten = Math.max(1, Math.ceil(Z.length / JE_SEITE));
    KI.seite = Math.min(KI.seite, seiten - 1);
    const kt = KACHELN.find(x => x[0] === KI.filter);
    h += `<div class="titelzeile"><h2>Zeilen${KI.filter !== 'alle' ? ` <small class="mut">– ${esc(kt[1])}</small>` : ''}</h2></div>
      <div class="werkzeug"><input type="search" id="ki-suche" placeholder="Suchen: Kunde, Kunden-Nr., Objekt, Anlagennummer, Typ, Techniker …" value="${esc(KI.suche)}" data-i="kiSuche" aria-label="Zeilen suchen"></div>
      ${tabelleHtml(Z.slice(KI.seite * JE_SEITE, (KI.seite + 1) * JE_SEITE), { aus: KI.aus, aenderungAus: KI.aenderungAus, kuendDatei: KI.kuendDatei, rueckfragen: KI.rueckfragen }, P)}
      <div class="werkzeug ki-seiten" id="ki-seiten"><button class="b" data-a="kiSeite" data-s="-1" ${KI.seite ? '' : 'disabled'}>‹ Zurück</button><span>Seite ${KI.seite + 1} von ${seiten} · ${mehrzahl(Z.length, 'Zeile', 'Zeilen')}</span><button class="b" data-a="kiSeite" data-s="1" ${KI.seite < seiten - 1 ? '' : 'disabled'}>Weiter ›</button></div>`;
    const nz = P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && !KI.aus.has(z.zeile)).length, kl = n.klaerungenNeu + n.klaerungenAktualisiert + n.klaerungenWiederOffen;
    h += `<div class="weiterleiste"><button class="b" data-a="kiVerwerfen">Verwerfen</button><button class="b primaer" data-a="kiImport" ${L.ops.length || F.darfVerw('import') ? '' : 'disabled'}>Importieren (${L.ops.length ? '' : 'keine Änderungen – nur Protokolleintrag, '}${mehrzahl(nz, 'Zeile', 'Zeilen')}${n.kuendigungenDatei + n.kuendigungenVorschlag ? `, ${n.kuendigungenDatei + n.kuendigungenVorschlag} gekündigt` : ''}${kl ? `, ${mehrzahl(kl, 'Klärungsfall', 'Klärungsfälle')}` : ''})</button></div>`;
  }
  h += protokollHtml(!P);
  el.innerHTML = h;
  dzAngleichen(el);
}
const zeichnen = () => kundenImportAnsicht($('#haupt'));
const neu = () => { planen(); zeichnen(); };
/** angekreuzte Kündigungen, die im aktuellen Plan noch vorgeschlagen sind (nur mit „vollständig“) */
const kuendigWahl = P => P && KI.opt.vollstaendig ? P.kuendigen.filter(a => KI.kuendigen.has(a.id)).map(a => a.id) : [];
const zuruecksetzenWahl = () => { KI.aus.clear(); KI.kuendigen.clear(); KI.kuendDatei.clear(); KI.aenderungAus.clear(); KI.rueckfragen = {}; KI.filter = 'alle'; KI.suche = ''; KI.seite = 0; KI.opt.vollstaendig = false; KI.opt.korrekturen = {}; KI.opt.zusammen = []; };
document.addEventListener('change', async e => {
  if (e.target.id !== 'ki-datei') return;
  const f = e.target.files[0]; if (!f) return;
  try {
    KI.blaetter = await tabelleLesen(f); KI.datei = f.name; KI.ergebnis = null; zuruecksetzenWahl();
    KI.blatt = KI.blaetter.length < 2 ? 0 : Math.max(0, KI.blaetter.findIndex(b => { try { kundenPlanen(b.rows.slice(0, 31), KI.opt, { typen: F.KAT.typen }); return true; } catch { return false; } }));   // erstes Blatt mit Kopfzeile (gesucht wird in den ersten 30 Zeilen)
    KI.rows = KI.blaetter[KI.blatt]?.rows || null;
  } catch (err) { KI.rows = null; KI.blaetter = []; KI.fehler = err.message; zeichnen(); return; }
  neu();
});
A.kiOpt = el => { KI.opt[el.dataset.k] = el.value; neu(); };
A.kiBlatt = el => { KI.blatt = +el.value; KI.rows = KI.blaetter[KI.blatt].rows; neu(); };
A.kiKachel = el => { if (el.dataset.f === 'kuendigung') { document.getElementById('ki-kuendigen')?.scrollIntoView({ block: 'start' }); return; }   // Vorschläge stehen in der Kündigungsliste, nicht in den Zeilen
  KI.filter = KI.filter === el.dataset.f ? 'alle' : el.dataset.f; KI.seite = 0; zeichnen(); };
A.kiSeite = el => { KI.seite = Math.max(0, KI.seite + +el.dataset.s); zeichnen(); $('#ki-suche')?.scrollIntoView?.({ block: 'start' }); };
A.kiSuche = el => { KI.suche = el.value; clearTimeout(A._ki); A._ki = setTimeout(() => { KI.seite = 0; zeichnen(); const i = $('#ki-suche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); };
A.kiAus = el => { const z = +el.dataset.z; el.value === 'ja' ? KI.aus.delete(z) : KI.aus.add(z); zeichnen(); };
A.kiAend = el => { if (el.dataset.kd) { el.checked ? (KI.kuendDatei.add(el.dataset.k), KI.aenderungAus.delete(el.dataset.k)) : KI.kuendDatei.delete(el.dataset.k); zeichnen(); return; }   // Kündigung laut Datei: ausdrücklich bestätigen
  el.checked ? KI.aenderungAus.delete(el.dataset.k) : KI.aenderungAus.add(el.dataset.k); zeichnen(); };
A.kiRf = el => { KI.rueckfragen[el.dataset.s] = el.value; zeichnen(); };
A.kiVoll = el => { KI.opt.vollstaendig = el.checked; KI.kuendigen.clear(); neu(); };
A.kiKuend = el => { el.checked ? KI.kuendigen.add(el.dataset.id) : KI.kuendigen.delete(el.dataset.id); zeichnen(); };
A.kiKuendAlle = () => { for (const a of KI.plan?.kuendigen || []) KI.kuendigen.add(a.id); zeichnen(); };
A.kiKuendKeine = () => { KI.kuendigen.clear(); zeichnen(); };
A.kiTech = el => { if (el.value) KI.opt.technikerWahl[el.dataset.t] = el.value; else delete KI.opt.technikerWahl[el.dataset.t]; neu(); };
A.kiZusammen = el => {
  const i = +el.dataset.i;
  if (el.dataset.q === 'k') { const k = KI.plan.konflikte[i]; KI.opt.zusammen.push({ namen: k.namen, ziel: k.namen[0] }); }
  else { const a = KI.plan.aehnlich[i]; KI.opt.zusammen.push({ namen: a.namen.map(n => n.name), ziel: $(`#ki-ziel-${i}`).value }); }
  neu();
};
A.kiZusammenWeg = () => { KI.opt.zusammen = []; neu(); };
A.kiVerwerfen = () => { Object.assign(KI, { rows: null, blaetter: [], plan: null, datei: '', fehler: '', ergebnis: null }); zuruecksetzenWahl(); KI.opt.technikerWahl = {}; zeichnen(); };
A.kiKorr = async el => {
  const z = KI.plan.zeilen.find(x => x.zeile === +el.dataset.z);
  const ok = await dialog(`Zeile ${z.zeile} korrigieren`, `<p class="mut">Die Korrektur gilt nur für diesen Import; die Datei bleibt unverändert.</p><div class="raster">${felder(FELDER_EDIT.map(f => [f, NAMEN[f], 'text', { max: 200 }]), z.roh, 'kk-')}</div>`, {
    breit: true, okText: 'Übernehmen', beiOk: d => { const x = lesen(d), k = {}; for (const f of FELDER_EDIT) if ((x[f] || '') !== (z.roh[f] || '')) k[f] = x[f]; if (Object.keys(k).length) KI.opt.korrekturen[z.zeile] = { ...(KI.opt.korrekturen[z.zeile] || {}), ...k }; }
  });
  if (ok) { for (const S_ of [KI.aenderungAus, KI.kuendDatei]) for (const k of [...S_]) if (k.startsWith(z.zeile + '|')) S_.delete(k); neu(); }   // Schlüssel hängen an der Anlagenposition: nach der Korrektur neu wählen
};
/** Importieren: neu planen (Bestand seit der Vorschau geändert?), Zusammenfassung mit genauen Zahlen; erst nach „Importieren“ wird geschrieben (Spec 4.8/4.9) */
A.kiImport = async () => {
  planen(); const P = KI.plan; if (!P) { zeichnen(); return; }
  const L = vorschau(P);
  // Punkt 10: auch ohne Datenänderung ein Import – es wird nur der Eintrag im Importprotokoll („keine Änderungen“) geschrieben
  if (!L.ops.length && !F.darfVerw('import')) { toast('Dieser Import ändert nichts.'); zeichnen(); return; }
  const ok = await dialog('Zusammenfassung vor der Übernahme', `<p>Datei <b>${esc(KI.datei)}</b>${KI.opt.vollstaendig ? ' (vollständige Liste)' : ''}. Es wird erst nach „Importieren“ geschrieben, ganz oder gar nicht.</p>
    ${L.ops.length ? '' : '<p class="hinweis" id="ki-keine-aenderung">Dieser Import ändert keine Daten; es wird nur ein Eintrag im Importprotokoll („keine Änderungen“) geschrieben.</p>'}
    ${zahlenHtml(L.zahlen, nicht(P), 'ki-zusammenfassung')}${P.wiederSichtbar.length ? `<p class="mut">${mehrzahl(P.wiederSichtbar.length, 'Kunde wird', 'Kunden werden')} wieder sichtbar (wieder eine Anlage mit Vertrag).</p>` : ''}`, { okText: 'Importieren' });
  if (!ok) { zeichnen(); return; }   // Abbrechen: nichts geschrieben, Vorschau bleibt
  const zeilen = P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && !KI.aus.has(z.zeile));
  const r = kundenUebernehmen(P, zeilen, kuendigWahl(P), { rueckfragen: KI.rueckfragen, aenderungAus: KI.aenderungAus, kuendigungDatei: KI.kuendDatei });
  if (!r.ok) { toast(r.fehler, 'fehler'); planen(); KI.fehler = r.fehler; zeichnen(); return; }   // nichts übernommen: neu prüfen
  KI.ergebnis = { text: r.text, zahlen: r.zahlen };
  Object.assign(KI, { rows: null, blaetter: [], plan: null, datei: '' }); zuruecksetzenWahl(); KI.opt.technikerWahl = {};
  toast('Kundenliste übernommen.'); zeichnen();
};

/** Speicher für die Übernahme (importuebernahme.js) über speicher.js: Rücksetzen mit Schnappschuss, neue Datensätze spurlos verwerfen */
const SPEICHER = { hol, speichere, alle: art => liste(art), schnappschuss, zuruecksetzen, entferne: verwerfeNeu };
/** Technikernamen „als Text“ (so wie in die Anlage geschrieben): ohne Konto, aktive Person oder Schreibweise gleichen Schlüssels entsteht eine Person (Technikerverwaltung, B3) */
function personenAnlegen(namen) {
  const konten = F.technikerListe().filter(t => t.konto);
  for (const n of fehlendePersonen(namen, liste('person'), konten)) speichere('person', uid('pe'), { name: n, aliase: [], aktiv: true });
}
/** Plan übernehmen – ganz oder gar nicht (Spec 4.9): Änderungsliste (importaenderungen.js) prüfen und schreiben (importuebernahme.js).
 *  zeilen: gewählte Zeilen (neu/geändert); kuendigen: angekreuzte Kennungen aus P.kuendigen (Spec 4.6); rueckfragen: {schluessel: wahl} (Standard aus P);
 *  aenderungAus: abgewählte Einzeländerungen (Kennungen siehe importaenderungen.js). → { ok: true, text, zahlen } | { ok: false, fehler } */
export function kundenUebernehmen(P, zeilen, kuendigen = [], { rueckfragen = {}, aenderungAus = new Set(), kuendigungDatei = new Set() } = {}) {
  const gewaehlt = new Set(zeilen.map(z => z.zeile));
  const w = { aus: new Set(P.zeilen.filter(z => (z.status === 'neu' || z.status === 'geaendert') && !gewaehlt.has(z.zeile)).map(z => z.zeile)), rueckfragen, kuendigen: new Set(kuendigen), aenderungAus, kuendigungDatei: new Set(kuendigungDatei) };
  const L = aenderungenAus(P, w, ctxAus());
  const r = stapel(() => {   // synchron: kein Abgleich dazwischen; gebündelt geschrieben (eine Transaktion, eine Meldung)
    const x = anwenden(L.ops, SPEICHER, { stand: L.stand });
    if (x.ok) personenAnlegen(L.ops.filter(o => o.art === 'anlage' && o.felder).map(o => o.felder.techniker).filter(n => typeof n === 'string'));
    return x;
  });
  if (!r.ok) return r;
  if (L.ops.some(o => o.id === 'katalog')) F.katalogAnwenden();
  UI.neuZeichnen?.();
  const n = r.zahlen;
  if (!Object.values(n).some(Boolean)) return { ok: true, zahlen: n, text: 'Keine Änderungen – der Import ist im Importprotokoll vermerkt.' };
  return { ok: true, zahlen: n, text: [`${mehrzahl(n.kundenNeu, 'neuer Kunde', 'neue Kunden')}`, `${mehrzahl(n.objekteNeu, 'neues Objekt', 'neue Objekte')}`, `${mehrzahl(n.anlagenNeu, 'neue Anlage', 'neue Anlagen')}`,
    n.kundenGeaendert ? `${n.kundenGeaendert}× Kundendaten ergänzt` : '', n.kundenUmbenannt ? `${mehrzahl(n.kundenUmbenannt, 'Kunde', 'Kunden')} umbenannt` : '', n.anlagenGeaendert ? `${mehrzahl(n.anlagenGeaendert, 'Anlage', 'Anlagen')} ergänzt/geändert` : '',
    n.objekteGeaendert ? `${mehrzahl(n.objekteGeaendert, 'Objekt', 'Objekte')} ergänzt/geändert` : '', n.typen ? `${mehrzahl(n.typen, 'eigener Anlagentyp', 'eigene Anlagentypen')} angelegt` : '',
    n.reaktivierungen ? `${mehrzahl(n.reaktivierungen, 'Anlage', 'Anlagen')} wieder unter Vertrag` : '', n.kuendigungenDatei ? `${mehrzahl(n.kuendigungenDatei, 'Anlage', 'Anlagen')} laut Datei gekündigt` : '', n.kuendigungenVorschlag ? `${mehrzahl(n.kuendigungenVorschlag, 'Anlage', 'Anlagen')} gekündigt (fehlte in der vollständigen Liste)` : '',
    n.klaerungenNeu ? `${mehrzahl(n.klaerungenNeu, 'Klärungsfall', 'Klärungsfälle')} angelegt` : '', n.klaerungenAktualisiert ? `${mehrzahl(n.klaerungenAktualisiert, 'Klärungsfall', 'Klärungsfälle')} aktualisiert` : '', n.klaerungenWiederOffen ? `${mehrzahl(n.klaerungenWiederOffen, 'entschiedener Klärungsfall', 'entschiedene Klärungsfälle')} wieder offen` : ''].filter(Boolean).join(', ') + '.' };
}

A.kiAusgabe = async () => {
  const L = kundenlisteZeilen({ ...dbStand(), anlagen: liste('anlage').map(a => ({ ...a })) });
  if (!L.length) { toast('Es gibt noch keine Anlagen.', 'fehler'); return; }
  const blob = await xlsxErzeugen([{ name: 'Kundenliste', rows: [LISTE_KOPF, ...L], zahlSpalten: [6, 13, 14] }]);
  herunterladen(`Kundenliste ${heute()}.xlsx`, blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`${mehrzahl(L.length, 'Anlage', 'Anlagen')} ausgegeben (Format der Servex-Kundenliste: Wt-Intervall in Monaten, Zeiten in Minuten).`);
};
