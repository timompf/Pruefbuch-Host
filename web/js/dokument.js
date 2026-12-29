// BMA Servicebuch – Dokumentmodell (seit 1.7.0, Spec 5). Rein, importiert nur die reinen Module geraete.js und steuermatrix.js.
import { geraeteverzeichnis } from './geraete.js';
import * as SMX from './steuermatrix.js';
import { artVon, ausgangText } from './steuerarten.js';
import { offeneMelderText } from './kurzhinweis.js';
import { ibnAbschnitte } from './aufschaltung.js';
export const GERAETE_KOPF = ['Anzahl', 'Bezeichnung', 'Hersteller', 'Gerätetyp', 'VdS-Nummer'];
// Ein Dokument besteht aus Blöcken (kopfdaten, tabelle, text, unterschrift, bild). Kopfleiste aus drei umrahmten Kacheln:
// links Firmenlogo, Mitte Titel, rechts „Seite n / m“. Fußleiste ohne Kacheln: links JJJJ-MM-TT-OBJEKT-DOKUMENT (Datum der
// Fertigstellung), rechts Datum des Ausdrucks (TT.MM.JJJJ).
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escz = v => esc(v).replace(/\r?\n/g, '<br>');
const de = s => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${m[3]}.${m[2]}.${m[1]}` : String(s || ''); };
const UML = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
const sauber = t => String(t || '').replace(/[äöüÄÖÜß]/g, c => UML[c]).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const ARTEN = { mgverz: 'Meldegruppenverzeichnis', geraete: 'Geräteverzeichnis', steuermatrix: 'Steuermatrix', ibnprotokoll: 'Inbetriebnahmeprotokoll', schallmessung: 'Schallmessprotokoll', uebergabe: 'Übergabebericht', unterweisung: 'Unterweisungsprotokoll', abnahme: 'Abnahmeprotokoll', maengelbericht: 'Mängelbericht', pruefprotokoll: 'Prüf- und Wartungsprotokoll', blockschaltbild: 'Blockschaltbild', frei: 'Dokument' };
export const dokumentName = (fertig, objekt, titel, rev = 0) => [String(fertig || '').slice(0, 10), sauber(objekt) || 'Objekt', sauber(titel) || 'Dokument', ...(+rev > 0 ? ['R' + String(+rev).padStart(2, '0')] : [])].join('-');   // 1.9.0: weitere Stände mit -R01 …

/** Firmenlogo in das Schriftfeld eines Blockschaltbild-Blatts (Platzhalter aus blockschaltbild.js); nur Bilddaten */
const logoImBlatt = (svg, url) => /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(String(url || '')) ? svg.replace(/<!--bsb-logo-->[\s\S]*?<!--\/bsb-logo-->/g, `<image x="1368" y="915" width="86" height="30" preserveAspectRatio="xMidYMid meet" href="${esc(url)}"/>`) : svg;
function blockHtml(b, d) {
  const k = d.kopf || {};
  if (b.art === 'kopfdaten') return `<div class="dok-tabelle"><table class="kopfdaten"><tr><th>Kunde</th><td>${esc(k.kunde)}<br><small>${esc(k.kundeAdresse)}</small></td><th>Objekt</th><td>${esc(k.objekt)}<br><small>${esc(k.objektAdresse)}</small></td></tr><tr><th>Kunden-Nr.</th><td>${esc(k.kundenNr)}</td><th>Auftrags-Nr.</th><td>${esc(k.auftragsNr)}</td></tr>${(b.zusatz || []).map(([t, v]) => `<tr><th>${esc(t)}</th><td colspan="3">${esc(v)}</td></tr>`).join('')}</table></div>`;
  if (b.art === 'text') return `${b.titel ? `<h2>${esc(b.titel)}</h2>` : ''}<p>${esc(b.text).replace(/\n/g, '<br>')}</p>`;
  if (b.art === 'tabelle') return `${b.titel ? `<h2>${esc(b.titel)}</h2>` : ''}<div class="dok-tabelle"><table class="daten"><thead><tr>${(b.kopf || []).map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${(b.zeilen || []).map(z => `<tr>${z.map(x => `<td>${escz(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (b.art === 'unterschrift') return `<div class="unterschriften">${(b.rollen || ['Errichter', 'Betreiber']).map(r => { const s = (d.unterschriften || {})[r]; return `<div class="ufeld"><div class="ulinie">${s?.svg && !d.ohneUnterschrift ? s.svg : ''}</div><div>${esc(r)}${s?.name ? ': ' + esc(s.name) : ''}${s?.ts && !d.ohneUnterschrift ? ` · ${esc(de(s.ts))}` : ''}</div></div>`; }).join('')}</div>`;
  // Lastenheft 16.12.2026 (2.8): Inhalt eines Prüfprotokolls aus den Prüfdaten (protokoll.js, Daten dort über esc()); zur Sicherheit ohne Skripte, Rahmen und Ereignisse
  if (b.art === 'html') return `<div class="protokollinhalt">${String(b.html || '').replace(/<(script|iframe|object|embed|base|meta|link|style)\b[\s\S]*?(<\/\1>|>)/gi, '').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/(href|src)\s*=\s*(["'])\s*(javascript|file):[^"']*\2/gi, '')}</div>`;
  if (b.art === 'svg') return `${b.titel ? `<h2>${esc(b.titel)}</h2>` : ''}<div class="svgblock${b.blatt ? ' blatt' : ''}">${logoImBlatt(String(b.svg || ''), d && d.logo).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '')}</div>`;
  return '';
}
/** HTML des Dokuments (zum Ansehen, Drucken, als PDF) */
export function dokumentHtml(d, o = {}) {
  const rv = +d.rev > 0 ? 'R' + String(+d.rev).padStart(2, '0') : '';
  const name = d.fertig ? dokumentName(d.fertig, d.kopf?.objekt, d.titel, d.rev) : `${d.titel || ''}${rv ? ' ' + rv : ''} (Entwurf)`;
  // Blockschaltbild (Liste 12.12.2026): nur die Blätter – ohne Kopfleiste, Seitenfuß und Revisionstabelle (das Schriftfeld unten rechts trägt alle Angaben)
  const nurBlaetter = (d.bloecke || []).length > 0 && d.bloecke[0].art === 'svg' && !!d.bloecke[0].blatt;
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(name)}</title><style>
@page{size:A4;margin:14mm 12mm 16mm}body{font:10.5pt/1.35 Arial,Helvetica,sans-serif;color:#000;margin:0;counter-reset:seite}
header.dokkopf{display:grid;grid-template-columns:1fr 2fr 1fr;gap:6px;margin-bottom:10px}.kachel{border:1px solid #000;padding:6px;display:flex;align-items:center;justify-content:center;min-height:42px;text-align:center}
.kachel[data-teil=titel]{font-size:14pt;font-weight:700}.logo{max-height:40px;max-width:100%}footer.dokfuss{display:flex;justify-content:space-between;font-size:8.5pt;margin-top:14px;border-top:1px solid #000;padding-top:3px}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border:1px solid #444;padding:3px 5px;vertical-align:top;text-align:left}th{background:#eee}h2{font-size:12pt;margin:12px 0 4px}
.protokollinhalt table{border-collapse:collapse;width:100%;margin:2px 0 6px}.protokollinhalt th,.protokollinhalt td{border:1px solid #999;padding:2px 5px;text-align:left;vertical-align:top}.protokollinhalt th{background:#eee}.protokollinhalt tr{break-inside:avoid}.protokollinhalt .mut{color:#555}.protokollinhalt .rot{color:#b00020;font-weight:600}.protokollinhalt .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:2px 16px}.protokollinhalt .grid div b{display:inline-block;min-width:38%}.protokollinhalt .storno{border:3px solid #b00020;color:#b00020;padding:6px;font-weight:700;text-align:center;margin:6px 0}.unterschriften{display:flex;gap:24px;margin-top:24px}.ufeld{flex:1}.ulinie{border-bottom:1px solid #000;height:60px}.ulinie svg{height:58px;width:100%}.svgblock svg{max-width:100%;height:auto}.svgblock.blatt{break-inside:avoid;page-break-inside:avoid;text-align:center;margin:0 0 3mm}.svgblock.blatt svg{max-height:238mm;width:auto}
.dok-tabelle{overflow-x:auto;max-width:100%}.dok-tabelle>table{margin:6px 0}
@media (max-width:600px){header.dokkopf{grid-template-columns:1fr}footer.dokfuss{flex-wrap:wrap;gap:2px 12px}.fname{overflow-wrap:anywhere}th,td{overflow-wrap:anywhere}}
@media print{.dok-tabelle{overflow:visible}}
@media print{@page{margin:32mm 12mm 18mm;@top-right{content:"Seite " counter(page) " / " counter(pages);font:10pt Arial;vertical-align:bottom;text-align:center;width:44mm;padding-bottom:11mm;margin-right:0}}header.dokkopf{position:fixed;top:-27mm;left:0;right:0}.kachel .seitenzahl{visibility:hidden}footer.dokfuss{position:fixed;bottom:-12mm;left:0;right:0}}
${nurBlaetter ? '@page{size:A4;margin:8mm}@media print{@page{margin:8mm;@top-right{content:none}}}.svgblock.blatt{margin:0}.svgblock.blatt svg{max-height:279mm}' : ''}
</style></head><body${nurBlaetter ? ' class="nurblaetter"' : ''}>
${nurBlaetter ? '' : `<header class="dokkopf"><div class="kachel">${d.logo ? `<img class="logo" src="${esc(d.logo)}" alt="Logo">` : '&nbsp;'}</div><div class="kachel" data-teil="titel">${esc(d.titel)}${rv ? `<br><small class="rev">${rv}</small>` : ''}</div><div class="kachel"><span class="seitenzahl">Seite <span class="seite"></span> / <span class="seiten"></span></span></div></header>`}
<main>${(d.bloecke || []).map(b => blockHtml(b, d)).join('\n')}${(d.revisionen || []).length && !nurBlaetter ? `<h2>Revisionen</h2><div class="dok-tabelle"><table class="daten revisionen"><thead><tr><th>Revision</th><th>Datum</th><th>Änderung</th><th>von</th></tr></thead><tbody>${d.revisionen.map(r => `<tr><td>R${String(+r.rev).padStart(2, '0')}</td><td>${esc(de(r.datum))}</td><td>${escz(r.notiz || '')}</td><td>${esc(r.von || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}</main>
${nurBlaetter ? '' : `<footer class="dokfuss"><span class="fname">${esc(name)}</span><span class="fdruck">${esc(de(o.druckdatum))}</span></footer>`}</body></html>`;
}

// ---------------------------------------------------------------- Dokumente aus den Daten (E3)
const melderListe = w => { const o = []; for (const g of Object.values(w?.gruppen || {}).sort((a, b) => a.mg - b.mg)) for (const m of Object.values(g.melder || {}).sort((a, b) => a.nr - b.nr)) if (m.status !== 'entfaellt') o.push({ g, m }); return o; };
const pruefOk = (p, mg, nr) => p?.['m_' + mg]?.[nr]?.e === 'ok';
const protokollVermerke = p => Object.entries(p || {}).filter(([k, v]) => k.startsWith('no_') && v && !v.weg && v.art === 'protokoll').map(([, v]) => v).sort((a, b) => String(a.ts).localeCompare(String(b.ts))).map(v => v.text).join('\n');
/** Dokument aus Anlage, Entwurf und Prüfung; ctx = { kopf, unterwiesen, messpunkte, katalog, aufgeschaltet, katalogGeraete, eigeneGeraete, teilnehmer, netz, melderName } */
export function dokumentAusDaten(art, a, entwurf, p, ctx = {}) {
  const titel = ARTEN[art] || 'Dokument', B = [{ art: 'kopfdaten', zusatz: [['Anlage', [a.anr, a.hersteller, a.modell].filter(Boolean).join(' · ')]] }];
  if (art === 'mgverz') {
    const G = Object.values(entwurf?.gruppen || {}).sort((x, y) => x.mg - y.mg).map(g => { const M = Object.values(g.melder || {}).filter(m => m.status !== 'entfaellt'); return [String(g.mg), g.typ === 'hand' ? 'nicht automatisch' : g.typ === 'tech' ? 'technisch' : 'automatisch', g.art || '', String(M.length), g.text || '', g.ring || '']; }).filter(z => z[3] !== '0');
    B.push({ art: 'tabelle', kopf: ['MG', 'Art', 'Meldertyp', 'Anzahl', 'Text / Bereich', 'Primärleitung'], zeilen: G });
  } else if (art === 'geraete') {
    // Liste vom 14.12.2026 (D2): eine Tabelle; Melder nach Gerätetyp zusammengefasst (ohne MG/Nr.)
    B.push({ art: 'tabelle', kopf: GERAETE_KOPF, zeilen: geraeteverzeichnis({ entwurf, geraete: [...(a.geraeteliste || []), ...(ctx.komponenten || [])], netz: ctx.netz ?? a.netz ?? [], teilnehmer: ctx.teilnehmer || [], katalog: ctx.katalogGeraete, eigene: ctx.eigeneGeraete || [], melderName: ctx.melderName, hersteller: a.hersteller || '' }) });
  } else if (art === 'steuermatrix') {
    // Lastenheft 16.12.2026 (3.3): Auslösung aus den Zuordnungen (sm_*, im Vorgang ctx.zuordnungen); ohne Zuordnungen aus der alten Matrix, sonst der Text „durch“
    const ST = [...(a.steuer || []), ...(ctx.steuer || [])], Z0 = ctx.zuordnungen || SMX.zuordnungenAus(a), Z = Z0.length ? Z0 : SMX.ausAlterMatrix(a.matrix || {}, ST);
    const bed = s => [...new Set(Z.filter(z => (z.steuer || []).includes(s.id)).map(z => SMX.BEDINGUNGEN[z.bedingung] + (z.verz ? `, ${z.verz} s` : '')))].join('; ');
    B.push({ art: 'tabelle', kopf: ['Steuergruppe', 'Art', 'Anzahl', 'Auslösung durch', 'Bedingung', 'Anschluss', 'Ausgang', 'Bemerkung'], zeilen: ST.map(s => [[s.nr, s.gruppe].filter(Boolean).join(' '), artVon(s), String(s.anz || '1'), SMX.kurzfassung(s.id, Z) || s.durch || '', bed(s), s.anschluss || '', ausgangText(s), s.bem || '']) });
  } else if (art === 'ibnprotokoll') {
    B[0].zusatz.push(['Datum', de(p.datum)], ['Ergebnis', p.ergebnis || '–']);
    for (const s of ibnAbschnitte(p, ctx.katalog?.abschnitte)) { const W = ctx.fehlend?.['i_' + s.id] || p['i_' + s.id] || {}; const Z = s.liste ? [] : s.p.filter(x => W[x[0]]).map(x => [x[1], W[x[0]].e || W[x[0]].wert || '', W[x[0]].bem || '']); if (Z.length) B.push({ art: 'tabelle', titel: s.t, kopf: ['Prüfpunkt', 'Ergebnis', 'Bemerkung'], zeilen: Z }); }
    // Lastenheft 16.12.2026 (2.7): „Abnahme und Aufschaltung“ steht nicht im Protokoll, sondern als Karte auf der IBN-Übersicht
    const ML = melderListe(entwurf).filter(({ m }) => m.status !== 'bestand'), neuT = {}, gepr = ML.filter(({ g, m }) => pruefOk(p, g.mg, m.nr));
    for (const { g, m } of ML) if (m.status === 'neu') neuT[m.art || g.art || '–'] = (neuT[m.art || g.art || '–'] || 0) + 1;
    const nNeu = ML.filter(({ m }) => m.status === 'neu').length;
    B.push({ art: 'text', titel: 'Melder', text: `Prüfumfang ${ML.length} Melder, geprüft ${gepr.length}. Davon ${nNeu} in Betrieb genommen: ${Object.entries(neuT).map(([t, n]) => `${t} × ${n}`).join(', ') || '–'}` });
    const MP = (ctx.messpunkte || []).filter(m => m.art === 'schall');
    if (MP.length) B.push({ art: 'tabelle', titel: 'Messwerte Schallpegel', kopf: ['Nr.', 'Ort', 'Ruhepegel dB(A)', 'Alarm dB(A)'], zeilen: MP.map(m => [String(m.nr), m.ort || '', String(m.ruhe ?? ''), String(m.alarm ?? '')]) });
    const MS = (ctx.messpunkte || []).filter(m => m.art === 'stipa');   // 16.12.2026 (2.6, E1): wie im bisherigen Abschlussprotokoll
    if (MS.length) B.push({ art: 'tabelle', titel: 'Messwerte STIPA', kopf: ['Nr.', 'Ort', 'Etage', 'Bereich', 'STI'], zeilen: MS.map(m => [String(m.nr), m.ort || '', m.etage || '', m.bereich || '', String(m.sti ?? '')]) });
    // 16.12.2026 (2.6, E1) · Teil F (19.12.2026): pauschaler Hinweis mit Anzahl statt der Aufzählung jedes Melders
    if ((ctx.offeneMelder || []).length) B.push({ art: 'text', titel: 'Noch zu prüfende Melder', text: offeneMelderText(ctx.offeneMelder.length, ctx.melderGesamt || 0) + (p.abschlussBem ? '\nBemerkung: ' + p.abschlussBem : '') });
    const bem = [p.bem, protokollVermerke(p)].filter(Boolean).join('\n'); if (bem) B.push({ art: 'text', titel: 'Bemerkungen', text: bem });
    if ((ctx.ibnMaengel || []).length) B.push(maengelTabelle('Mängel der Inbetriebnahme', ctx.ibnMaengel));   // 1.9.0: Mängel der IBN-Phase
    B.push({ art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] });
  } else if (art === 'schallmessung') {
    const MP = (ctx.messpunkte || []).filter(m => m.art === 'schall'), ST = (ctx.messpunkte || []).filter(m => m.art === 'stipa');
    if ((ctx.schallpunkte || []).length) B.push({ art: 'tabelle', titel: 'Prüfpunkte', kopf: ['Prüfpunkt', 'Ergebnis', 'Bemerkung'], zeilen: ctx.schallpunkte.map(z => z.map(x => String(x ?? ''))) });   // Liste 12.12.2026: nicht nur Messwerte
    B.push({ art: 'tabelle', titel: 'Schallpegel', kopf: ['Nr.', 'Ort', 'Etage', 'Bereich', 'Schlafraum', 'Ruhepegel dB(A)', 'Alarm dB(A)', 'Bemerkung'], zeilen: MP.map(m => [String(m.nr), m.ort || '', m.etage || '', m.bereich || '', m.schlaf ? 'ja' : '', String(m.ruhe ?? ''), String(m.alarm ?? ''), m.bem || '']) });
    if (ST.length) B.push({ art: 'tabelle', titel: 'STIPA', kopf: ['Nr.', 'Ort', 'Etage', 'Bereich', 'STI'], zeilen: ST.map(m => [String(m.nr), m.ort || '', m.etage || '', m.bereich || '', String(m.sti ?? '')]) });
    B.push({ art: 'unterschrift', rollen: ['Messender'] });
  } else if (art === 'abnahme') {   // 1.9.0 (B7): Phase Abnahme/SV-Begleitung
    const x = ctx.abnahme || {};
    B.push(kenndaten(a, entwurf, ctx));
    B.push({ art: 'tabelle', titel: 'Abnahme', kopf: ['Angabe', 'Wert'], zeilen: [['Datum', de(x.datum) || '–'], ['Sachverständiger / Prüforganisation', x.svName || '–'], ['Datum des SV-Berichts', de(x.svDatum) || '–'], ['Ergebnis laut Bericht', x.svErgebnis || '–']] });
    B.push((x.maengel || []).length ? maengelTabelle('Mängel aus der Abnahme', x.maengel) : { art: 'text', titel: 'Mängel aus der Abnahme', text: 'keine' });
    if (x.bemerkungen) B.push({ art: 'text', titel: 'Bemerkungen', text: x.bemerkungen });
    B.push({ art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] });
  } else if (art === 'maengelbericht') {   // 1.9.0 (B7): offene Mängel der Anlage bzw. der Phasen des Auftrags
    B.push(ctx.maengel?.length ? maengelTabelle('Offene Mängel', ctx.maengel, true) : { art: 'text', titel: 'Offene Mängel', text: 'keine' });
    B.push({ art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] });
  } else if (art === 'unterweisung') {   // 1.9.0 (B10): aus der Phase Unterweisung – nur angehakte Punkte
    const u = ctx.unterweisung || {};
    B.push(kenndaten(a, entwurf, ctx));
    B.push({ art: 'tabelle', titel: 'Unterweisung', kopf: ['Angabe', 'Wert'], zeilen: [['Datum', de(u.datum) || '–'], ['Dauer', u.dauer ? u.dauer + ' h' : '–'], ['Unterweisender', u.unterweisender || '–'], ['Qualifikation', u.qualifikation || '–']] });
    for (const gr of u.punkte || []) B.push({ art: 'tabelle', titel: gr.gruppe, kopf: ['Inhalt'], zeilen: gr.punkte.map(t => [t]) });
    B.push({ art: 'tabelle', titel: 'Teilnehmer', kopf: ['Name', 'Funktion', 'Telefon', 'schlüsselberechtigt', 'entscheidungsberechtigt'], zeilen: (u.personen || []).map(x => [x.name || '', x.funktion || '', x.telefon || '', x.schluessel ? 'ja' : '–', x.entscheidung ? 'ja' : '–']) });
    if (u.bemerkungen) B.push({ art: 'text', titel: 'Bemerkungen', text: u.bemerkungen });
    B.push({ art: 'unterschrift', rollen: ['Unterweisender', ...(u.personen || []).map(x => x.name).filter(Boolean).slice(0, 8)] });
  } else if (art === 'uebergabe') {
    const M = melderListe(entwurf);
    B.push({ art: 'tabelle', titel: 'Eckdaten', kopf: ['Angabe', 'Wert'], zeilen: [['Anlage', [a.hersteller, a.modell].filter(Boolean).join(' ') || '–'], ['Anlagennummer', a.anr || '–'], ['Meldegruppen', String(Object.keys(entwurf?.gruppen || {}).length)], ['Melder', String(M.length)], ['Inbetriebnahme', de(p.datum)], ['Ergebnis', p.ergebnis || '–']] });
    B.push({ art: 'tabelle', titel: 'Unterwiesene Personen', kopf: ['Name', 'Funktion'], zeilen: (ctx.unterwiesen || []).map(x => [x.name || '', x.funktion || '']) });
    const ue = ctx.uebergabePhase;   // 1.9.0 (B10): Phase Übergabe – Beteiligte und angehakte Punkte; Verweis auf das Unterweisungsprotokoll
    if (ue) { B.push({ art: 'tabelle', titel: 'Übergabe', kopf: ['Angabe', 'Wert'], zeilen: [['Datum', de(ue.datum) || '–'], ['Übergebender', ue.uebergebender || '–'], ['Übernehmender', ue.uebernehmender || '–']] });
      for (const gr of ue.punkte || []) B.push({ art: 'tabelle', titel: gr.gruppe, kopf: ['Punkt'], zeilen: gr.punkte.map(t => [t]) }); }
    if (ctx.unterweisungDok) B.push({ art: 'text', titel: 'Unterweisung', text: `Siehe Unterweisungsprotokoll vom ${de(ctx.unterweisungDok.datum) || '–'}${ctx.unterweisungDok.rev ? ` (R${String(ctx.unterweisungDok.rev).padStart(2, '0')})` : ''}.` });
    const bem = [p.bem, protokollVermerke(p)].filter(Boolean).join('\n'); if (bem) B.push({ art: 'text', titel: 'Bemerkungen', text: bem });
    B.push({ art: 'text', titel: 'Bestätigung', text: `Der Betreiber bestätigt die Übergabe der Anlage mit allen Bestandteilen. Die Anlage ist ${ctx.aufgeschaltet === false ? 'nicht ' : ''}aufgeschaltet${ctx.aufgeschaltet == null ? ' / nicht aufgeschaltet (Zutreffendes ist vermerkt)' : ''}, voll funktionsfähig und ohne Restarbeiten übergeben.` });
    B.push({ art: 'unterschrift', rollen: ['Errichter', 'Betreiber'] });
  }
  return { art, titel, kopf: ctx.kopf || {}, bloecke: B };
}

const maengelTabelle = (titel, M, voll = false) => voll
  ? { art: 'tabelle', titel, kopf: ['Ort', 'Mangel', 'Art', 'Festgestellt', 'Herkunft'], zeilen: M.map(m => [m.ort || '', m.text || '', m.art || '', de(m.datum) || '', m.quelle || '']) }
  : { art: 'tabelle', titel, kopf: ['Ort', 'Mangel', 'Stand'], zeilen: M.map(m => [m.ort || '', m.text || '', m.status === 'behoben' ? 'behoben' : 'offen']) };
/** Anlagenkenndaten (B10): Typ, Zentrale, Meldergruppen und Melder, Aufschaltung */
function kenndaten(a, entwurf, ctx) {
  const G = Object.values(entwurf?.gruppen || {}), M = melderListe(entwurf).length;
  return { art: 'tabelle', titel: 'Anlage', kopf: ['Angabe', 'Wert'], zeilen: [['Art', ctx.typName || a.typ || '–'], ['Zentrale', [a.hersteller, a.modell].filter(Boolean).join(' ') || '–'], ['Anlagennummer', a.anr || '–'],
    ['Meldergruppen / Melder', G.length ? `${G.length} / ${M}` : '–'], ['Aufschaltung', ctx.aufgeschaltet === true ? 'aufgeschaltet' : ctx.aufgeschaltet === false ? 'nicht aufgeschaltet' : '–']] };
}

// ---------------------------------------------------------------- Vorlagen (E4): eingelesener Text und Tabellen → Blöcke
const KOPFWORTE = /^(kunde|objekt|auftraggeber|auftrag(s-?nr\.?|snummer)?|kunden-?nr\.?|anschrift|adresse|betreiber)\s*:?\s*$/i;
export function vorlageZuBloecken(inhalt) {
  const out = []; let kopf = false;
  const folge = inhalt.folge || [...(inhalt.absaetze || []).map((t, i) => ['a', i]), ...(inhalt.tabellen || []).map((t, i) => ['t', i])];
  for (const [art, i] of folge) {
    if (art === 'a') { const t = String(inhalt.absaetze[i] || '').trim(); if (!t) continue; if (KOPFWORTE.test(t) || /^(kunde|objekt)\s*:/i.test(t)) { if (!kopf) { out.push({ art: 'kopfdaten' }); kopf = true; } continue; } out.push({ art: 'text', text: t }); }
    else { const T = inhalt.tabellen[i] || []; if (!T.length) continue; out.push({ art: 'tabelle', kopf: T[0].map(String), zeilen: T.slice(1).map(z => z.map(String)) }); }
  }
  return out;
}

// ---------------------------------------------------------------- Lastenheft 16.12.2026 (2.5, D3/D4): Zeilen der Verzeichnisse sortieren und verschieben
const leerZeile = z => !(z || []).some(x => String(x ?? '').trim());
const zahlWert = v => { const s = String(v ?? '').trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(s) ? +s : null; };
/** Spaltenbreiten (in %) für den Tabellen-Editor nach dem längsten Inhalt je Spalte (20.12.2026): lange Texte breit, kurze Werte schmal.
 *  Gewicht je Spalte = längster Text (Kopf zählt 4 Zeichen mehr für Sortier-/Entfernen-Knopf), begrenzt auf 8 … 60 Zeichen. */
export function spaltenAnteile(kopf, zeilen) {
  const K = kopf || [], Z = zeilen || [], n = Math.max(1, K.length, ...Z.map(z => z.length));
  const w = Array.from({ length: n }, (_, c) => Math.min(60, Math.max(8, String(K[c] ?? '').length + 4, ...Z.map(z => String(z[c] ?? '').length))));
  const summe = w.reduce((x, y) => x + y, 0);
  return w.map(x => x / summe * 100);
}
/** Sortieren nach Spalte (richtung 1 auf, −1 ab, 0 = original); Leerzeilen trennen Abschnitte und bleiben an ihrer Stelle */
export function zeilenSortieren(zeilen, spalte, richtung, original = zeilen) {
  if (!richtung) return (original || []).map(z => [...z]);
  const vgl = (a, b) => { const x = a[spalte], y = b[spalte], nx = zahlWert(x), ny = zahlWert(y);
    return richtung * (nx !== null && ny !== null ? nx - ny : String(x ?? '').localeCompare(String(y ?? ''), 'de', { numeric: true })); };
  const out = []; let abschnitt = [];
  const raus = () => { out.push(...abschnitt.sort(vgl)); abschnitt = []; };
  for (const z of zeilen || []) { if (leerZeile(z)) { raus(); out.push([...z]); } else abschnitt.push([...z]); }
  raus(); return out;
}
/** Zeile von Index „von“ nach Index „nach“ verschieben */
export function zeileVerschieben(zeilen, von, nach) {
  const L = (zeilen || []).map(z => [...z]); if (von < 0 || von >= L.length || nach < 0 || nach >= L.length) return L;
  const [z] = L.splice(von, 1); L.splice(nach, 0, z); return L;
}
/** „Neu einlesen“ mit Handreihenfolge (2.5 D3/D4): Zeilen der Tabellen (gleicher Index, gleiche Spalten) nach dem Schlüssel der ersten Spalte
 *  in der bisherigen Reihenfolge, Leerzeilen an ihrer Stelle, neue Zeilen am Ende, entfallene fehlen */
export function handfolgeUebernehmen(altBloecke, neuBloecke) {
  return (neuBloecke || []).map((b, i) => {
    const a = (altBloecke || [])[i];
    if (b?.art !== 'tabelle' || a?.art !== 'tabelle' || JSON.stringify(a.kopf || []) !== JSON.stringify(b.kopf || [])) return b;
    const pool = (b.zeilen || []).filter(z => !leerZeile(z)), out = [];
    for (const z of a.zeilen || []) {
      if (leerZeile(z)) { out.push([...z]); continue; }
      const k = pool.findIndex(x => String(x[0] ?? '') === String(z[0] ?? '')); if (k >= 0) out.push(pool.splice(k, 1)[0]);
    }
    return { ...b, zeilen: [...out, ...pool] };
  });
}
