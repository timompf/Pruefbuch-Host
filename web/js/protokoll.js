// BMA Servicebuch – Protokolle zum Drucken bzw. Speichern als PDF (Wartung/Inspektion, Inbetriebnahme, Einsatz, Steuermatrix)
// Die Fassung beim Abschließen wird im Datensatz gespeichert und danach unverändert angezeigt.
import * as ZF from './zusammenfassung.js';
import * as MP from './melderpruefung.js';
import { esc, escz, de, komma, zahl, bereiche } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as ST from './stamm.js';
import { sigHtml, hatSig } from './signatur.js';
import { notizenAusPruefung, protokollText } from './notizen.js';
import { revText } from './revision.js';
import { ketteText } from './abschluss.js';
import { plausText } from './plausstand.js';
import * as CL from './checklisten.js';
import { artVon } from './steuerarten.js';
import * as AS from './aufschaltung.js';

const CSS = `@page{size:A4;margin:14mm 12mm 16mm}body{font:10pt/1.35 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#111;margin:0;padding:12px}
h1{font-size:15pt;margin:0 0 2px}h2{font-size:11.5pt;margin:14px 0 4px;border-bottom:1.5px solid #333;padding-bottom:2px;break-after:avoid}h3{font-size:10.5pt;margin:8px 0 3px}
table{border-collapse:collapse;width:100%;margin:2px 0 6px}th,td{border:1px solid #999;padding:2px 5px;text-align:left;vertical-align:top}th{background:#eee;font-weight:600}tr{break-inside:avoid}
.kopf{display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:6px}.kopf small{color:#444}.mut{color:#555}.rot{color:#b00020;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:2px 16px}.grid div b{display:inline-block;min-width:38%}.sigs{display:flex;gap:24px;margin-top:18px;break-inside:avoid}.sigs div{flex:1}
.sigs img{height:55px;display:block}.linie{border-top:1px solid #111;padding-top:2px;font-size:9pt;margin-top:2px}.leer{height:55px}.fuss{margin-top:16px;font-size:8pt;color:#666;border-top:1px solid #ccc;padding-top:3px}
.storno{border:3px solid #b00020;color:#b00020;padding:6px;font-weight:700;text-align:center;margin:6px 0}`;
export const seite = (titel, inhalt) => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(titel)}</title><style>${CSS}</style></head><body>${inhalt}<p class="fuss">${esc(F.vorgaben().firma ? F.vorgaben().firma + ' · ' : '')}Erstellt mit BMA Servicebuch · ${esc(new Date().toLocaleString('de-DE'))}</p></body></html>`;

/** Druckt HTML über ein verstecktes Fenster (kein Popup-Blocker) */
export function drucken(html) {
  // Android-App: Die WebView kennt window.print() nicht – die App öffnet den Druckdialog von Android (Drucker oder „Als PDF speichern“)
  if (window.SBAndroid?.drucken) { window.SBAndroid.drucken(html, (html.match(/<title>([^<]*)<\/title>/) || [0, 'Protokoll'])[1]); return; }
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(f);
  f.srcdoc = html;
  f.onload = () => { setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 150); };
}
export function pruefungDrucken(p, direkt) {
  const html = (p.status === 'abgeschlossen' && p.protokoll) || (F.ibnArt(p.art) ? ibnHtml(p) : pruefungHtml(p));
  if (direkt) return drucken(html);
  vorschau(html);
}
/** Protokoll in einem Fenster zeigen (mit Drucken) */
export function vorschau(html, titel = 'Protokoll (Vorschau)') {
  const w = document.createElement('dialog'); w.className = 'dlg breit vorschau'; w.setAttribute('aria-label', titel);
  w.innerHTML = `<form method="dialog"><header><h2>${esc(titel)}</h2><button class="x" aria-label="Schließen">×</button></header><iframe class="protokoll" sandbox="allow-same-origin allow-modals" title="Protokoll"></iframe><footer><button class="b" value="zu">Schließen</button><button type="button" class="b primaer" id="vdruck">Drucken / PDF</button></footer></form>`;
  document.body.append(w); w.querySelector('iframe').srcdoc = html; w.showModal();
  w.querySelector('#vdruck').onclick = () => drucken(html);
  w.addEventListener('close', () => w.remove());
}

function kopfBlock(titel, a, p, extra = []) {
  const o = F.objektVon(a), k = F.dokumentKunde({ art: p?.art, anlage: a, auftrag: p?.auftrag ? hol(p.auftrag) : null });
  return `<div class="kopf"><div><h1>${esc(titel)}</h1><small>${esc(F.typName(a?.typ))}</small></div><div style="text-align:right"><b>${esc(k?.name || '')}</b><br><small>${esc(F.anschrift(k))}</small></div></div>
    ${p?.storno ? `<div class="storno">STORNIERT am ${de(p.storno.datum)} von ${esc(p.storno.von)}: ${esc(p.storno.grund)}</div>` : ''}
    <div class="grid">${[['Objekt', o?.name], ['Anschrift', F.anschrift(o)], ['Anlage', a?.bez], ['Anlagennummer', a?.anr], ['Zentrale', [a?.hersteller, a?.modell].filter(Boolean).join(' ')], ['Standort', a?.standort], ['Vertragsart', a?.vertrag], ...extra, ['Revision', p ? revText(p) : '']]
      .filter(x => x[1]).map(([t, v]) => `<div><b>${esc(t)}:</b> ${esc(v)}</div>`).join('')}</div>`;
}
/** papier = { rolle: Text } – Nachweis auf Papier: leere Zeile mit Vermerk (Vorgabe 18.12.2026) */
const sigs = (U = {}, rollen, papier = {}) => `<div class="sigs">${rollen.map(([r, t]) => `<div>${U[r] ? `${sigHtml(U[r])}` : '<div class="leer"></div>'}<div class="linie">${esc(t)}${U[r] ? ': ' + esc(U[r].name) + ' · ' + esc(U[r].ts) : papier[r] ? ` – ${esc(papier[r])}` : ''}</div></div>`).join('')}</div>`;

// ---------------------------------------------------------------- Wartung / Inspektion
export function pruefungHtml(p) { const a = hol(p.anlage) || {}; return p.importiert ? altHtml(p, a) : pruefungTeile(p).html; }
export const pruefungTitel = p => ({ Inspektion: 'Inspektionsprotokoll', Wartung: 'Wartungsprotokoll', 'Inspektion/Wartung': 'Inspektions- und Wartungsprotokoll' }[p.art] || p.art);
/** Lastenheft 16.12.2026 (2.8): Teile des Prüfprotokolls für das Dokument „Prüf- und Wartungsprotokoll“ –
 *  { titel, angaben: [[Name, Wert]] (Kopf), inhalt (HTML ohne Kopf und Unterschriften), html (ganze Seite wie bisher) } */
export function pruefungTeile(p) {
  const a = hol(p.anlage) || {};
  const titel = pruefungTitel(p);
  const tech = (p.techniker || []).join(', ');
  const angaben = [['Quartal / Jahr', p.quartal ? `Q${p.quartal} / ${p.jahr}` : ''], ['Wartungstag(e)', (p.tage || []).map(de).join(', ')], ['Techniker', tech], ['Stand', p.status === 'abgeschlossen' ? 'abgeschlossen ' + de(p.abgeschlossen) : 'Entwurf (nicht abgeschlossen)']];
  const kopfH = kopfBlock(titel, a, p, angaben);
  let h = p.storno ? `<div class="storno">STORNIERT am ${de(p.storno.datum)} von ${esc(p.storno.von)}: ${esc(p.storno.grund)}</div>` : '';
  const k = p.kopf || {};
  if (k.gruppen || k.zaehler) h += `<h2>Kopfdaten</h2><div class="grid"><div><b>Abgeschaltete Gruppen zu Beginn:</b> ${esc(k.gruppen || '–')}</div><div><b>Alarmzähler:</b> ${esc(k.zaehler || '–')}</div></div>`;
  const zu = p.zusatz || {}, zf = n => (F.typInfo(a.typ).felder.find(f => f.id === n) || {}).name || n;
  const zeigeZusatz = bereich => { const l = Object.entries(zu).filter(([k, v]) => String(v).trim() && (bereich === 'w3' ? ['schnittstelle', 'standorte'].includes(k) || (F.typInfo(a.typ).felder.find(f => f.id === k) || {}).bereich === 'w3' : (F.typInfo(a.typ).felder.find(f => f.id === k) || {}).bereich === bereich));
    return l.length ? `<div class="grid">${l.map(([k, v]) => `<div><b>${esc({ schnittstelle: 'Fremdgeräte-Schnittstelle', standorte: 'Abgesetzte Bedienfelder' }[k] || zf(k))}:</b> ${esc(v)}</div>`).join('')}</div>` : ''; };
  h += zeigeZusatz('kopf');
  const ue = p.ue || {};
  if (ue.ohne) h += '<h2>Ab- und Anmeldung der Übertragungseinrichtung</h2><p>Die ÜE wurde nicht abgeschaltet.</p>';
  else if ((p.ueab || []).length) h += `<h2>Ab- und Anmeldung der Übertragungseinrichtung</h2><table><tr><th>Abgemeldet</th><th>Angemeldet</th><th>bei</th><th>Bemerkung</th></tr>${p.ueab.map(z => `<tr><td>${de(z.ab?.replace('T', ' '))}</td><td>${de(z.an?.replace('T', ' ')) || '<span class="rot">nicht angemeldet</span>'}</td><td>${esc(z.stelle || '–')}</td><td>${escz(z.bem || z.ersatz || '')}</td></tr>`).join('')}</table>
    <p>Ersatzmaßnahme: ${esc(ue.ersatz || '–')} · Zustimmung des Betreibers: ${ue.zustimmung ? 'ja' : 'nein'}</p>`;
  const B = p.bloeckeListe || (p.punkteListe ? null : F.bloecke(a, p.art, { alle: true }));      // mit den Punkten nicht vorhandener Geräte (stehen als „Nicht vorhanden“ im Protokoll)
  h += '<h2>Prüfpunkte</h2>';
  const zeile = (x) => { const e = p.punkte?.[x.id]?.e ? p.punkte[x.id] : F.punktFehlt(a, x) ? { e: 'Nicht vorhanden' } : p.punkte?.[x.id] || {}; return `<tr><td>${esc(x.n)}</td><td class="${F.KAT.mangelstatus.includes(e.e) ? 'rot' : ''}">${esc(e.e || 'nicht beantwortet')}</td><td>${escz(e.bem || '')}</td></tr>`; };
  if (B) h += B.map(b => `<h3>${esc(b.titel)}</h3><table><tr><th style="width:55%">Prüfpunkt</th><th style="width:18%">Ergebnis</th><th>Bemerkung</th></tr>${b.punkte.map(zeile).join('')}</table>`).join('');
  else h += `<table><tr><th style="width:55%">Prüfpunkt</th><th style="width:18%">Ergebnis</th><th>Bemerkung</th></tr>${p.punkteListe.map(zeile).join('')}</table>`;
  h += zeigeZusatz('w3');
  if (F.typInfo(a.typ).melder) {
    const E = {}; for (const [kk, v] of Object.entries(p)) if (kk.startsWith('m_') && v) for (const [nr, e] of Object.entries(v)) E[`${kk.slice(2)}/${nr}`] = e;
    const alle = F.melderVon(a), z = { ok: 0, mangel: 0, np: 0, pnm: 0 }; for (const m of alle) if (E[m.key]?.e) z[E[m.key].e]++;
    const js = F.jahresStand(a.id, p.jahr, p.id), offen = alle.filter(m => !E[m.key]?.e && !js.has(m.key));
    // Liste 12.12.2026: vollständig und mängelfrei geprüfte Meldegruppen stehen in einer Zeile; einzeln nur teilweise geprüfte Gruppen und Gruppen mit Mangel
    const vollOk = F.gruppenVon(a).filter(g => (g.melder || []).length && (g.melder || []).every(m => E[`${g.mg}/${m.nr}`]?.e === 'ok')).map(g => g.mg), vollSet = new Set(vollOk);
    const proGruppe = F.gruppenVon(a).filter(g => !vollSet.has(g.mg)).map(g => { const l = (g.melder || []).filter(m => E[`${g.mg}/${m.nr}`]?.e === 'ok').map(m => m.nr), mg = (g.melder || []).filter(m => E[`${g.mg}/${m.nr}`]?.e === 'mangel').map(m => m.nr); return l.length || mg.length ? `<tr><td>MG ${g.mg}</td><td>${esc(g.text || '')}</td><td>${bereiche(l)}</td><td class="rot">${bereiche(mg)}</td></tr>` : ''; }).join('');
    const quelle = Object.values(E).filter(e => e.q).length;
    h += `<h2>Melderprüfung</h2><p>${z.ok} geprüft · ${z.mangel} mit Mangel · ${z.np} nicht prüfpflichtig · ${z.pnm} Prüfen nicht möglich · ${alle.length} Melder gesamt${quelle ? ` · davon ${quelle} aus Schnittstelle/Ereignisspeicher übernommen` : ''}</p>
      ${vollOk.length ? `<p class="mg-voll">Alle Melder geprüft, ohne Mangel: Meldegruppen ${esc(ZF.bereichText(vollOk))} (${vollOk.length} ${vollOk.length === 1 ? 'Gruppe' : 'Gruppen'}).</p>` : ''}
      ${proGruppe ? `<table><tr><th>Gruppe</th><th>Text</th><th>Geprüfte Melder</th><th>Mangel</th></tr>${proGruppe}</table>` : ''}
      ${melderBemerkungen(alle, E)}
      <p>${offen.length ? `Im Jahr ${p.jahr} noch nicht geprüft: ${esc(Object.entries(offen.reduce((o, m) => { (o[m.mg] = o[m.mg] || []).push(m.nr); return o; }, {})).map(([mg, l]) => `MG ${mg}: ${bereiche(l)}`).join('; '))}` : `Alle Melder sind im Jahr ${p.jahr} geprüft.`}</p>
      ${p.abgleich ? `<p class="mut">Ereignisabgleich: ${p.abgleich.zahl.ok} bestätigt, ${p.abgleich.zahl.fehlt} ohne Ereignis, ${p.abgleich.zahl.zeit} mit abweichender Zeit, ${p.abgleich.zahl.extra} nur im Ereignisspeicher (${p.abgleich.ereignisse} Ereignisse).</p>` : ''}
      ${ketteText(p) ? `<p class="mut" id="pr-kette">${esc(ketteText(p))}</p>` : ''}`;
  }
  if ((a.netz || []).length && F.notstromDa(a)) h += `<h2>Netzteile und Akkus</h2><table><tr><th>Standort</th><th>Akku</th><th>Einbau</th><th>U<sub>L</sub> V</th><th>U<sub>A</sub> V</th><th>I<sub>R</sub> mA</th><th>I<sub>A</sub> mA</th><th>Temp. °C</th><th>Überbrückung</th></tr>${(a.netz || []).map(n => { const w = { ...n, ...(p.netz?.[n.id] || {}) }, ub = F.ueberbrueckung(w), st = ub.h;
    return `<tr><td>${esc(n.ort)}</td><td>${esc(F.akkuName(n))} ${n.anz ? esc(n.anz) + '×' : ''}${esc(n.ah || '')} Ah</td><td>${de(w.einbau)}</td>${['ul', 'ua', 'ir', 'ia', 'temp'].map(f => `<td>${esc(p.netz?.[n.id]?.[f] ?? '–')}</td>`).join('')}<td class="${st !== null && zahl(n.din) && st < zahl(n.din) ? 'rot' : ''}">${st === null ? esc(F.ueberbrueckungText(w)) : komma(st, 1) + ' h' + (ub.richtwert ? ' (Richtwert: I<sub>A</sub> = 2 × I<sub>R</sub>)' : '')} (Soll ${esc(n.din || '–')} h)</td></tr>`; }).join('')}</table>`;
  if ((a.bereiche || []).length && p.bau) h += `<h2>Bauliche Änderungen je Bereich</h2><table><tr><th>Bereich</th><th>Ergebnis</th><th>Bemerkung</th></tr>${a.bereiche.map(b => { const e = p.bau[b.id] || {}; return `<tr><td>${esc(b.name)}</td><td class="${e.e === 'm' ? 'rot' : ''}">${esc({ u: 'unverändert', a: 'angepasst', m: 'Mangel', k: 'zu prüfen durch den Kunden' }[e.e] || 'nicht beantwortet')}</td><td>${esc(e.n || '')}</td></tr>`; }).join('')}</table>`;
  if ((a.steuer || []).length && F.typInfo(a.typ).steuer) h += `<h2>Steuergruppen</h2><table><tr><th>Steuergruppe</th><th>Art</th><th>Ergebnis</th><th>Bemerkung</th></tr>${a.steuer.map(s => { const e = p.steuer?.[s.id] || {}; return `<tr><td>${esc([s.nr, s.gruppe].filter(Boolean).join(' '))}</td><td>${esc(artVon(s))}</td><td class="${F.KAT.mangelstatus.includes(e.e) ? 'rot' : ''}">${esc(F.steuerGesamt(s, e) || 'nicht beantwortet')}${F.steuerEinheiten(s).length > 1 ? `<br><small>${F.steuerEinheiten(s).map(u => `${u.n}${u.ort ? ' ' + esc(u.ort) : ''}: ${esc(e.einheiten?.[u.n] || '–')}`).join('; ')}</small>` : ''}</td><td>${esc(e.bem || '')}${e.kette ? `${e.bem ? '<br>' : ''}<small>Funktionale Kette vollständig geprüft</small>` : ''}</td></tr>`; }).join('')}</table>`;
  const t = F.typInfo(a.typ);
  for (const s of t.seiten.filter(s => s.pruefen)) {
    const rows = (a.geraete || {})[s.id] || []; if (!rows.length) continue;
    const hf = t.felder.find(f => f.bereich === s.id && f.haupt) || t.felder.find(f => f.bereich === s.id);
    h += `<h2>${esc(s.titel)}</h2><table><tr><th>${esc(hf?.name || 'Eintrag')}</th><th>Ergebnis</th><th>Bemerkung</th></tr>${rows.map(r => { const e = p.geraete?.[`${s.id}_${r.id}`] || {}; return `<tr><td>${esc(r[hf?.id] || '')}</td><td class="${F.KAT.mangelstatus.includes(e.e) ? 'rot' : ''}">${esc(F.steuerGesamt(s, e) || 'nicht beantwortet')}${F.steuerEinheiten(s).length > 1 ? `<br><small>${F.steuerEinheiten(s).map(u => `${u.n}${u.ort ? ' ' + esc(u.ort) : ''}: ${esc(e.einheiten?.[u.n] || '–')}`).join('; ')}</small>` : ''}</td><td>${escz(e.bem || '')}${e.kette ? `${e.bem ? '<br>' : ''}<small>Funktionale Kette vollständig geprüft</small>` : ''}</td></tr>`; }).join('')}</table>`;
  }
  const offeneM = liste('mangel', m => m.anlage === a.id && F.istOffen(m)), abgestellt = Object.keys(p.abgestellt || {}).map(hol).filter(Boolean);
  h += `<h2>Mängel</h2>${offeneM.length ? `<table><tr><th>Ort</th><th>Mangel</th><th>Festgestellt</th></tr>${offeneM.map(m => `<tr><td>${esc(F.mangelOrt(m))}</td><td>${escz(m.text)}${m.pruefung === p.id ? ' <b>(neu)</b>' : ''}</td><td>${de(m.datum)} ${esc(m.von || '')}</td></tr>`).join('')}</table>` : '<p>Keine offenen Mängel.</p>'}
    ${abgestellt.length ? `<h3>In dieser Prüfung abgestellt</h3><table>${abgestellt.map(m => `<tr><td>${esc(F.mangelOrt(m))}</td><td>${escz(m.text)}</td><td>${escz(p.abgestellt[m.id]?.bem || '')}</td></tr>`).join('')}</table>` : ''}`;
  const tx = p.texte || {};
  const pl = p.plaus || [];
  if (pl.length) h += `<h2>Hinweise der Plausibilitätsprüfung</h2>${pl.map(x => `<p class="${x.ok ? '' : 'rot'}">${esc(x.text)} <span class="mut">(${esc(x.quelle || '')})</span><br><span class="mut">${escz(x.ok ? plausText(x) : 'Nicht als zulässige Abweichung bestätigt.')}</span></p>`).join('')}`;
  const bemerk = [tx.notiz, protokollText(notizenAusPruefung(p))].filter(x => String(x || '').trim()).join('\n');   // 29.12.2026: angehakte Bemerkungen auch bei Wartung und Inspektion
  h += `<h2>Abschluss</h2><div class="grid"><div><b>Veränderte Umgebung:</b> ${esc(tx.umgebung || '–')}</div><div><b>Veränderte Überwachung:</b> ${esc(tx.ueberwachung || '–')}</div><div><b>Veränderte Nutzung:</b> ${esc(tx.nutzung || '–')}</div><div><b>Anlagenzustand:</b> <span class="${p.zustand && p.zustand !== F.KAT.zustandGut ? 'rot' : ''}">${esc(p.zustand || '–')}</span></div></div>${bemerk ? `<p><b>Bemerkungen:</b> ${esc(bemerk).replace(/\n/g, '<br>')}</p>` : ''}${zeigeZusatz('abschluss')}`;
  const inhalt = h, html = seite(`${titel} ${a.bez || ''} ${de(p.datum)}`, kopfH + h.replace(/^<div class="storno">[\s\S]*?<\/div>/, '') + sigs(p.unterschriften, [['techniker', 'Techniker'], ['betreiber', 'Betreiber']]));
  return { titel, angaben: angaben.filter(x => x[1]), inhalt, html };
}
function altHtml(p, a) {
  const x = p.alt || {}, tx = x.texte || {}, k = x.kopf || {};
  let h = kopfBlock(`${p.art} (übernommen)`, a, p, [['Quartal / Jahr', p.quartal ? `Q${p.quartal} / ${p.jahr}` : ''], ['Wartungstag(e)', (p.tage || []).map(de).join(', ') || de(p.datum)], ['Techniker', p.techniker]]);
  const NAMEN = { gruppen: 'Abgeschaltete Gruppen zu Wartungsbeginn', zaehler: 'Alarmzähler', umgebung: 'Veränderte Umgebung', ueberwachung: 'Veränderte Überwachung', nutzung: 'Veränderte Nutzung', notiz: 'Bemerkungen', maengel: 'Neue Mängel', schnittstelle: 'Fremdgeräte-Schnittstelle', standorte: 'Abgesetzte Bedienfelder' };
  const kv = Object.entries({ ...tx, ...(x.zusatz || {}) }).filter(([, v]) => typeof v === 'string' && v.trim());
  if (kv.length) h += `<h2>Angaben</h2><table>${kv.map(([kk, v]) => `<tr><th style="width:35%">${esc(NAMEN[kk] || kk)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
  if (x.ueab?.ohne) h += '<p><b>Übertragungseinrichtung:</b> nicht abgeschaltet.</p>';
  else if (x.ueab?.liste?.length) h += `<h2>Ab- und Anmeldung der Übertragungseinrichtung</h2><table><tr><th>Abgemeldet</th><th>Angemeldet</th><th>bei</th><th>Bemerkung</th></tr>${x.ueab.liste.map(z => `<tr><td>${de(z.abd)} ${esc(z.abz || '')}</td><td>${de(z.and)} ${esc(z.anz || '')}</td><td>${esc(z.stelle || '–')}</td><td>${escz(z.bem || '')}</td></tr>`).join('')}</table><p>Ersatzmaßnahme: ${esc(x.ueab.ersatz || '–')} · Zustimmung des Betreibers: ${x.ueab.zustimmung ? 'ja' : 'nein'}</p>`;
  if (Array.isArray(x.pliste) && Array.isArray(x.punkte)) h += `<h2>Prüfpunkte</h2><table><tr><th style="width:60%">Prüfpunkt</th><th>Ergebnis</th></tr>${x.pliste.map((pp, i) => `<tr><td>${esc(pp.name || pp.n || pp.id)}</td><td>${esc(x.punkte[i] ?? '')}</td></tr>`).join('')}</table>`;
  if (Array.isArray(x.melder) && x.melder.length) h += `<h2>Bemerkungen an Meldern</h2><ul>${x.melder.map(m => `<li>${esc(m)}</li>`).join('')}</ul>`;
  if (Array.isArray(x.maengel) && x.maengel.length) h += `<h2>Mängel</h2><ul>${x.maengel.map(m => `<li>${esc(typeof m === 'string' ? m : m.text || JSON.stringify(m))}</li>`).join('')}</ul>`;
  if (Array.isArray(x.plaus) && x.plaus.length) h += `<h2>Hinweise der Plausibilitätsprüfung</h2>${x.plaus.map(q => `<p>${esc(q.text)}<br><span class="mut">${esc(plausText(q))}</span></p>`).join('')}`;
  if (x.zustand) h += `<h2>Abschluss</h2><p><b>Anlagenzustand:</b> ${esc(x.zustand)}</p>`;
  h += '<p class="mut">Übernommenes Protokoll. Alle Originalangaben sind im Datensatz unter „alt“ gespeichert.</p>';
  return seite(`${p.art} ${de(p.datum)}`, h);
}
// ---------------------------------------------------------------- Inbetriebnahme
/** Abschnitte, die Module dem IBN-Protokoll vor dem Ergebnis hinzufügen: (p, a) => HTML */
export const IBN_ZUSATZ = [];
/** Auftrag 13.12.2026: Bemerkungen zu Meldern und alle „Prüfen nicht möglich“ / „nicht prüfpflichtig“ als Tabelle */
function melderBemerkungen(M, E) {
  const Z = MP.bemerkungsZeilen(M, E);
  return Z.length ? `<table class="melder-bem"><tr><th style="width:28%">Melder</th><th style="width:24%">Ergebnis</th><th>Bemerkung</th></tr>${Z.map(z => `<tr><td>${esc(z.wo)}</td><td class="${z.e === 'mangel' ? 'rot' : ''}">${esc(z.ergebnis)}</td><td>${escz(z.bem)}</td></tr>`).join('')}</table>` : '';
}
export function ibnHtml(p) {
  const a = hol(p.anlage) || {}, K0 = F.KAT.ibn[a.typ] || F.KAT.ibn.ALLG, K = a.typ && !F.notstromDa(a) ? { ...K0, abschnitte: K0.abschnitte.filter(s => s.liste !== 'netzteile') } : K0;
  if (p.importiert) return altHtml(p, a);
  const mt = p.art === 'Meldertausch';
  let h = kopfBlock(mt ? 'Protokoll Meldertausch' : 'Prüfprotokoll Inbetriebsetzung', a, p, [['Datum', (p.tage || []).map(de).join(', ')], ['Techniker', (p.techniker || []).join(', ')], ...(mt ? [] : [['Katalog', K.form]])]);
  const W = p.ibk || {};
  if (!mt) h += `<h2>Angaben zur Anlage</h2><table>${K.kopf.map(x => `<tr><th style="width:45%">${esc(x[1])}</th><td>${esc(Array.isArray(W[x[0]]) ? W[x[0]].join(', ') : W[x[0]] || '')}</td></tr>`).join('')}</table>`;
  const wert = (x, w = {}) => x[2] === 'p' || x[2] === 'a' ? `${w.anz ? esc(w.anz) + ' × ' : ''}<span class="${w.e === 'Nicht OK' ? 'rot' : ''}">${esc(w.e || '–')}</span>` : `${esc(w.wert || '–')} ${esc(x[3]?.e || '')}`;
  const tab = (P, W2) => `<table><tr><th style="width:50%">Prüfpunkt</th><th style="width:16%">Ergebnis</th><th>Bemerkung</th></tr>${P.map(x => `<tr><td>${esc(x[1])}</td><td>${wert(x, W2?.[x[0]])}</td><td>${esc(W2?.[x[0]]?.bem || '')}</td></tr>`).join('')}</table>`;
  for (const s of mt ? [] : AS.ibnAbschnitte(p, K.abschnitte)) {      // Abschnitte der Checkliste „Abnahme & Aufschaltung“ stehen im Vorgang „Aufschaltung“
    const S2 = p['i_' + s.id] || {};
    if (s.liste === 'schall' && !(S2.raeume || []).length) continue;      // seit 1.7.0 im Reiter „Schallmessung“ (eigener Abschnitt)
    if (!(s.liste === 'netzteile' && K.abschnitte.some(x => x.id === 'energie' && !x.liste))) h += `<h2>${esc(s.t)}</h2>`;   // Netzteile stehen im Abschnitt „Energieversorgung“ (Liste 12.12.2026)
    if (s.liste === 'schall') h += (S2.raeume || []).length ? `<table><tr><th>Raum</th><th>Soll dB(A)</th><th>Gemessen dB(A)</th><th>Bemerkung</th></tr>${S2.raeume.map(r => `<tr><td>${esc(r.raum)}</td><td>${esc(r.soll)}</td><td class="${zahl(r.ist) < zahl(r.soll) ? 'rot' : ''}">${esc(r.ist)}</td><td>${escz(r.bem || '')}</td></tr>`).join('')}</table>` : '<p class="mut">keine Messungen</p>';
    else if (s.liste) {
      const E = s.liste === 'netzteile' ? (a.netz || []).map(n => ({ key: n.id, name: n.ort })) : s.liste === 'gruppen' ? F.gruppenVon(a).map(g => ({ key: 'g' + g.mg, name: `MG ${g.mg} ${g.text || ''}` })) : s.liste === 'steuer' ? (a.steuer || []).map(x => ({ key: x.id, name: x.gruppe })) : (((a.geraete || {})[s.liste.slice(6)]) || []).map(r => ({ key: r.id, name: Object.values(r).find(v => typeof v === 'string' && v && v !== r.id) || '?' }));
      if (s.liste === 'gruppen' && E.length) {   // Liste 12.12.2026: Meldegruppen mit gleichem Ergebnis in einer Tabelle; einzeln nur mit Abweichung oder Bemerkung
        const sig = w => s.p.map(x => { const v = w?.[x[0]] || {}; return [v.anz || '', v.e || '', v.wert || ''].join('~'); }).join('|');
        const Z = ZF.gleicheZusammen(F.gruppenVon(a).map(g => { const w = S2['g' + g.mg]; return { key: 'g' + g.mg, nr: g.mg, sig: sig(w), einzeln: s.p.some(x => w?.[x[0]]?.bem || w?.[x[0]]?.e === 'Nicht OK'), name: `MG ${g.mg} ${g.text || ''}`.trim() }; }));
        h += Z.map(z => `<h3>${z.einzeln || z.nummern.length === 1 ? esc(z.erster.name) : `Meldegruppen ${esc(ZF.bereichText(z.nummern))} <small>(${z.nummern.length} Gruppen)</small>`}</h3>${tab(s.p, S2[z.keys[0]])}`).join('');
      } else
      h += E.length ? E.map(e => `<h3>${esc(e.name)}</h3>${tab(s.p, S2[e.key])}`).join('') : '<p class="mut">keine Einträge</p>';
    } else h += tab(s.p, S2);
  }
  const asV = mt ? null : F.ckBeiAufschaltung(p);
  if (asV) h += `<h2>Abnahme und Aufschaltung</h2><p>Siehe Aufschaltungsprotokoll${asV.status === 'abgeschlossen' ? ' vom ' + de(asV.asDatum || asV.datum) : ' (Vorgang „Aufschaltung“ im selben Auftrag)'}.</p>`;
  else if (p.ckab && !mt && (p.ckfest || AS.hatHaken(p))) { const D = CL.fuerDokument(F.ckStand(p)), tt = F.ckTabText(p);
    if (D.length || tt) h += `<h2>Abnahme und Aufschaltung</h2>${tt ? `<p><b>Geltende TAB:</b> ${esc(tt)}</p>` : ''}${D.map(g => `<h3>${esc(g.gruppe)}</h3><ul>${g.punkte.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}`; }
  const M = (p.neueMaengel || []).map(hol).filter(Boolean).filter(F.mangelSichtbar);   // M4: doppelte Mängel nicht zweimal
  const vermerke = protokollText(notizenAusPruefung(p)), bemerk = [p.bem, vermerke].filter(x => String(x || '').trim()).join('\n');
  h += IBN_ZUSATZ.map(f => f(p, a)).join('');
  if (F.typInfo(a.typ || '')?.melder) { const E = {}; for (const [kk, v] of Object.entries(p)) if (kk.startsWith('m_') && v) for (const [nr, e] of Object.entries(v)) E[`${kk.slice(2)}/${nr}`] = e;
    const t = melderBemerkungen(Object.keys(E).map(k => ({ key: k, mg: +k.split('/')[0], nr: +k.split('/')[1] })).sort((x, y) => x.mg - y.mg || x.nr - y.nr), E); if (t) h += `<h2>Prüfung der Melder – Bemerkungen</h2>${t}`; }
  h += `<h2>Ergebnis</h2><p><b>${esc(p.ergebnis || '–')}</b></p>${bemerk ? `<h3>Bemerkungen</h3><p>${esc(bemerk).replace(/\n/g, '<br>')}</p>` : ''}${M.length ? `<h3>Angelegte Mängel</h3><ul>${M.map(m => `<li>${escz(m.text)}</li>`).join('')}</ul>` : ''}`;
  h += sigs(p.unterschriften || {}, [['techniker', 'Errichter / Techniker'], ['betreiber', 'Betreiber']]);
  return seite(`${mt ? 'Meldertausch' : 'Inbetriebnahme'} ${a.bez || ''} ${de(p.datum)}`, h);
}

// ---------------------------------------------------------------- Einsatz
export function einsatzHtml(e) {
  const a = hol(e.anlage) || {};
  const AR = { instandsetzung: 'Instandsetzungsprotokoll', stoerung: 'Störungseinsatz', errichtung: 'Errichtung / Montage', abnahme: 'Abnahmeprotokoll', aufschaltung: 'Aufschaltungsprotokoll', uebergabe: 'Übergabeprotokoll', unterweisung: 'Unterweisungsprotokoll', sv: 'Abnahmeprotokoll' };
  const au = e.auftrag && hol(e.auftrag);
  let h = kopfBlock(AR[e.art] || 'Einsatz', a, e, [['Auftrag', au ? au.nummer : ''], ['Ansprechpartner', ST.auftragKontakteText(au)], ['Rechnungsadresse', au?.rechnung || ''], ['Datum', de(e.datum)], ['Techniker', e.techniker], ['Titel', e.titel], ['Arbeitszeit (bisherige Angabe)', e.zeit ? e.zeit + ' h' : '']]);
  if (e.art === 'sv' || e.art === 'abnahme') h += `<h2>Sachverständigenabnahme</h2><div class="grid">${[['Sachverständiger', e.svName], ['Datum des Berichts', de(e.svDatum)], ['Ergebnis laut Bericht', e.svErgebnis]].filter(x => x[1]).map(([t, v]) => `<div><b>${t}:</b> ${esc(v)}</div>`).join('')}</div>`;
  if (e.art === 'aufschaltung') h += `<h2>${esc(AS.name(e))}</h2><div class="grid">${[['Aufschaltung zu', AS.ZIELE[e.asZiel]], ...[...(AS.FELDER[e.asZiel] || []), ...AS.FELDER_TERMIN].map(([k, t]) => [t, k === 'asDatum' ? de(e[k]) : e[k]])].filter(x => x[1]).map(([t, v]) => `<div><b>${esc(t)}:</b> ${esc(v)}</div>`).join('')}</div>`;
  for (const [k, t] of [['grund', 'Auftrag / Grund'], ['arbeiten', 'Durchgeführte Arbeiten'], ['material', 'Material (bisherige Angabe)'], ['ergebnis', 'Ergebnis'], ['thema', 'Inhalte der Unterweisung']]) if (e[k]) h += `<h2>${t}</h2><p>${esc(e[k]).replace(/\n/g, '<br>')}</p>`;
  if ((e.anforderungen || []).length) h += `<h2>Montage: Anforderungen und Zeitplan</h2><table><tr><th>Anforderung</th><th>Art</th><th>Termin</th><th>Beteiligte</th><th>Status</th></tr>${e.anforderungen.map(x => `<tr><td>${esc(x.t)}</td><td>${esc(x.art)}</td><td>${de(x.termin)} ${esc(x.zeit || '')}</td><td>${esc(x.beteiligte || '')}</td><td>${esc(x.status)}</td></tr>`).join('')}</table>`;
  const altCk = (e.checks || []).some(Boolean) && !Object.keys(e).some(k => k.startsWith('ck_'));
  if (e.art === 'uebergabe' && altCk) { const U = e.checkliste || ['Unterweisung des Betreibers durchgeführt', 'Betriebs- und Bedienungsanleitung übergeben', 'Betriebsbuch angelegt und übergeben', 'Zugangsmittel (Schlüssel, Passwörter) übergeben', 'Revisionsunterlagen / Dokumentation übergeben', 'Feuerwehrlaufkarten übergeben', 'Instandhaltungsvertrag angeboten']; h += `<h2>Übergabe</h2><table>${U.map((t, i) => `<tr><td>${(e.checks || [])[i] ? '☒' : '☐'}</td><td>${esc(t)}</td></tr>`).join('')}</table>`; }
  if (e.art === 'unterweisung' || e.art === 'uebergabe') {   // 1.9.0 (B10): Angaben und nur die angehakten Punkte der Checkliste
    const A_ = e.art === 'unterweisung' ? [['Dauer', e.dauer ? e.dauer + ' h' : ''], ['Unterweisender', e.unterweisender || e.techniker], ['Qualifikation', e.qualifikation]] : [['Übergebender', e.uebergebender || e.techniker], ['Übernehmender', e.uebernehmender]];
    if (A_.some(x => x[1])) h += `<div class="grid">${A_.filter(x => x[1]).map(([t, v]) => `<div><b>${t}:</b> ${esc(v)}</div>`).join('')}</div>`;
    if (!altCk) { const D = CL.fuerDokument(F.ckStand(e)), tt = F.ckTabText(e);
      if (tt) h += `<p><b>Geltende TAB:</b> ${esc(tt)}</p>`;
      if (D.length) h += `<h2>${e.art === 'unterweisung' ? 'Inhalte der Unterweisung' : 'Punkte der Übergabe'}</h2>${D.map(g => `<h3>${esc(g.gruppe)}</h3><ul>${g.punkte.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}`; }
  }
  if (e.art === 'aufschaltung' && e.asZiel in AS.ZIELE) { const D = CL.fuerDokument(F.ckStand(e)), tt = F.ckTabText(e);
    if (tt) h += `<p><b>Geltende TAB:</b> ${esc(tt)}</p>`;
    if (D.length) h += `<h2>Erledigte Punkte der Checkliste</h2>${D.map(g => `<h3>${esc(g.gruppe)}</h3><ul>${g.punkte.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}`; }
  const beh = (e.behoben || []).map(hol).filter(Boolean);
  if (beh.length) h += `<h2>Behobene Mängel</h2><ul>${beh.map(m => `<li>${esc(F.mangelOrt(m))}: ${escz(m.text)}</li>`).join('')}</ul>`;
  if (e.neueMaengel?.trim()) h += `<h2>${e.art === 'sv' || e.art === 'abnahme' ? 'Mängel aus dem SV-Bericht' : 'Neue Mängel'} (bisherige Angabe)</h2><p>${esc(e.neueMaengel).replace(/\n/g, '<br>')}</p>`;
  const pm = liste('mangel', m => m.vorgang === e.id && F.mangelSichtbar(m) && !(e.neueMaengelIds || []).includes(m.id));   // 1.9.0: Mängel der Phase
  if (pm.length) h += `<h2>${e.art === 'sv' || e.art === 'abnahme' ? 'Mängel aus dem SV-Bericht' : 'Mängel'}</h2><ul>${pm.map(m => `<li>${esc(F.mangelOrt(m))}: ${escz(m.text)}</li>`).join('')}</ul>`;
  const bem = protokollText(notizenAusPruefung(e));   // 1.9.0: Bemerkungen der Phase
  if (bem) h += `<h2>Bemerkungen</h2><p>${esc(bem).replace(/\n/g, '<br>')}</p>`;
  if ((e.personen || []).length) h += `<h2>${e.art === 'unterweisung' ? 'Teilnehmer' : 'Unterwiesene Personen'}</h2>${e.personen.some(p => p.telefon || p.schluessel || p.entscheidung) ? `<table><tr><th>Name</th><th>Funktion</th><th>Telefon</th><th>schlüsselberechtigt</th><th>entscheidungsberechtigt</th></tr>${e.personen.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.funktion || '')}</td><td>${esc(p.telefon || '')}</td><td>${p.schluessel ? 'ja' : '–'}</td><td>${p.entscheidung ? 'ja' : '–'}</td></tr>`).join('')}</table>` : ''}<div class="sigs" style="flex-wrap:wrap">${e.personen.map(p => `<div style="min-width:30%">${hatSig(p) ? `${sigHtml(p)}` : '<div class="leer"></div>'}<div class="linie">${esc(p.name)}${p.funktion ? ', ' + esc(p.funktion) : ''}</div></div>`).join('')}</div>`;
  h += sigs(e.unterschriften, [['techniker', e.art === 'unterweisung' ? 'Unterweisender' : 'Techniker'], ['kunde', 'Betreiber / Kunde']],
    { ...(e.us_papier_techniker ? { techniker: 'Unterschrift auf Papier' } : {}), ...(e.us_papier_kunde ? { kunde: 'Unterschrift auf Papier' } : e.us_spaeter_kunde ? { kunde: 'Unterschrift folgt' } : {}) });
  return seite(`${AR[e.art] || 'Einsatz'} ${de(e.datum)}`, h);
}

// ---------------------------------------------------------------- Steuermatrix
export function matrixDrucken(a) {
  const G = F.gruppenVon(a), S = a.steuer || [], M = a.matrix || {};
  const h = kopfBlock('Steuermatrix', a, null) + `<table style="font-size:8.5pt"><tr><th>MG</th><th>Text</th>${S.map(s => `<th style="writing-mode:vertical-rl;transform:rotate(180deg);height:120px">${esc(s.gruppe)}</th>`).join('')}</tr>
    ${G.map(g => `<tr><td>${g.mg}</td><td>${esc(g.text || '')}</td>${S.map(s => `<td style="text-align:center">${(M[s.id] || []).includes(g.mg) ? '●' : ''}</td>`).join('')}</tr>`).join('')}</table>`
    + (S.some(s => s.bed && (s.bed.art !== 'oder' || s.bed.verz || s.bed.text)) ? `<h2>Auslösebedingungen</h2><ul>${S.filter(s => s.bed && (s.bed.art !== 'oder' || s.bed.verz || s.bed.text)).map(s => `<li><b>${esc(s.gruppe)}:</b> ${esc({ oder: 'ODER', und: 'UND (alle zugeordneten Meldegruppen)', kausn: `${s.bed.k} aus n Meldegruppen`, zwei: 'Zweimelderabhängigkeit' }[s.bed.art] || '')}${s.bed.verz ? `, Verzögerung ${s.bed.verz} s` : ''}${s.bed.text ? ' – ' + esc(s.bed.text) : ''}</li>`).join('')}</ul><p>Alle übrigen Steuerungen: ODER (eine zugeordnete Meldegruppe löst aus).</p>` : '');
  drucken(seite('Steuermatrix ' + (a.bez || ''), h));
}
