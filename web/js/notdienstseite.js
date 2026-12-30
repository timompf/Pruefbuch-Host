// BMA Servicebuch – Seite „Notdienst“ (#/notdienst, 27.12.2026): Jahresübersicht (PC zwölf Monatsspalten, Handy Liste nach Wochen), ein Dienst, Antworten auf Anfragen.
// Tausch, Übernahme, Vertretung: notdienstwechsel.js; Vergeben, Vorplanen, Import und Einstellungen: notdienstplan.js; Rechenregeln: notdienst.js; Prüfung am Server: notdiensttausch_pruefen.
import { A, UI, esc, escz, de, heute, dialog, toast, frage, sortDe } from './kern.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as N from './notdienst.js';
import { anleitungLink } from './wiki.js';
import { istHandy } from './breite.js';
import { seite, drucken } from './protokoll.js';
import { stand, ich, jetzt, kannZusagen, ohneZusage, inTagen, anfragenHtml, neuigkeitenHtml, anfrageText, lokalMarke, offenMarke, meldungenHtml } from './notdiensthinweise.js';
import { dienstDialog, ND } from './notdienstplan.js';
import { wechselDialog } from './notdienstwechsel.js';

export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const kurz = (von, bis) => [von, bis].map(z => `${N.TAGE_KURZ[N.wochentag(z.slice(0, 10))]} ${z.slice(8, 10)}.${z.slice(5, 7)}. ${z.slice(11)}`).join(' bis ');
const p2 = n => String(n).padStart(2, '0');
const recht = () => F.darfVerw('notdienst');
/** Kurzer Name für die schmalen Spalten: „B. Birke“; ganz steht er im Dienst und am Mauszeiger */
const kurzName = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 && n.length > 10 && w[0].length > 2 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : n; };
/** Dienst, der am Ende dieses Tages läuft: danach richtet sich der Tag in der Übersicht (Übergabetag = der Neue) */
const amTag = (W, d) => { const m = `${N.plusTage(d, 1)}T00:00`; return W.find(s => s.von < m && s.bis >= m) || null; };
const freieWochen = (ST, jahr) => N.wochen(`${jahr}-01-01`, `${jahr}-12-31`, ST.E).filter(s => s.bis > jetzt() && !N.ueberschneidet(ST.D, s.von, s.bis));

function jahrTabelle(ST, druck = false) {
  const h = heute(), frei = new Set(freieWochen(ST, ND.jahr).map(s => s.von.slice(0, 10))), farbe = new Map();
  let vor = null, f = 0; for (const s of ST.W) { if (vor && vor.person !== s.person) f = 1 - f; farbe.set(s, f); vor = s; }
  let z = '';
  for (let t = 1; t <= 31; t++) {
    z += '<tr>';
    for (let m = 1; m <= 12; m++) {
      const d = `${ND.jahr}-${p2(m)}-${p2(t)}`; if (t > new Date(ND.jahr, m, 0).getDate()) { z += '<td class="leer"></td>'; continue; }
      const s = amTag(ST.W, d), ft = N.feiertag(d, ST.E), wt = N.wochentag(d), zeigt = s && (!ND.tech || s.person === ND.tech), mein = zeigt && s.person === ich();
      const neu = zeigt && (t === 1 || s.von.slice(0, 10) === d), offen = !s && frei.has(d) && !ND.tech;
      const text = neu ? `<button type="button" class="nd-name" title="${esc(`${ft ? ft + ' · ' : ''}${s.name}, ${N.spanne(s.von, s.bis, ST.E)}${s.offen ? ', noch nicht bestätigt' : ''}`)}">${s.offen && !druck ? '<span aria-label="noch nicht bestätigt">?</span> ' : ''}${s.wechsel.length ? '<span aria-label="getauscht">⇄</span> ' : ''}${esc(druck ? s.name : kurzName(s.name))}</button>` : offen ? '<button type="button" class="nd-name nd-frei" title="nicht vergeben" aria-label="offen, nicht vergeben">offen</button>' : '';
      z += `<td class="${[wt > 5 && 'we', ft && 'ft', zeigt && 'nd-d' + farbe.get(s), mein && 'mein', d === h && !druck && 'heute'].filter(Boolean).join(' ')}" data-a="ndTag" data-d="${d}"${ft ? ` title="${esc(ft)}"` : ''}><span class="t">${t}</span><span class="w">${N.TAGE_KURZ[wt]}</span><span class="n">${text}${ft && !text ? `<small>${esc(ft)}</small>` : ''}</span></td>`;
    }
    z += '</tr>';
  }
  return `<table class="nd-jahr"><thead><tr>${MONATE.map(m => `<th scope="col">${m}</th>`).join('')}</tr></thead><tbody>${z}</tbody></table>`;
}
function wochenListe(ST) {
  const a = `${ND.jahr}-01-01`, b = `${ND.jahr}-12-31T99`, z = jetzt();
  let L = [...ST.W.filter(s => s.bis > a && s.von < b && (!ND.tech || s.person === ND.tech)), ...(ND.tech ? [] : freieWochen(ST, ND.jahr).map(s => ({ ...s, frei: true })))].sort((x, y) => (x.von < y.von ? -1 : 1));
  const alt = L.filter(s => s.bis <= z).length; if (!ND.frueher) L = L.filter(s => s.bis > z);
  const ftVon = s => { const o = []; for (let d = s.von.slice(0, 10); `${d}T00:00` < s.bis; d = N.plusTage(d, 1)) { const f = N.feiertag(d, ST.E); if (f) o.push(f); } return o; };
  return `${alt ? `<p><button type="button" class="b klein" data-a="ndFrueher">${ND.frueher ? 'Frühere ausblenden' : `Frühere zeigen (${alt})`}</button></p>` : ''}
    ${L.length ? `<ul class="schlicht nd-liste">${L.map(s => `<li><button type="button" class="nd-woche${s.person === ich() ? ' mein' : ''}" data-a="ndTag" data-d="${s.von.slice(0, 10)}" data-von="${s.von}"><span class="nd-wann">${esc(N.spanne(s.von, s.bis, ST.E))}</span>
      <span class="nd-wer">${s.frei ? '<i class="mut">nicht vergeben</i>' : `<b>${esc(s.name)}</b>`}${s.person === ich() ? ' <span class="marke blau">du</span>' : ''}${s.wechsel?.length ? ' <span class="marke grau">⇄ getauscht</span>' : ''}${offenMarke(s)}${s.von <= z && s.bis > z && !s.frei ? ' <span class="marke gruen">jetzt</span>' : ''}</span>${ftVon(s).length ? `<small class="mut">${esc(ftVon(s).join(', '))}</small>` : ''}</button></li>`).join('')}</ul>` : '<p class="leer">Keine Dienste in diesem Jahr.</p>'}`;
}
function jetztHtml(ST) {
  const z = jetzt(), Z = N.dienstzeiten(ST.W, ST.E), da = Z.find(s => s.von <= z && s.bis > z), dann = Z.find(s => s.von > z), mein = N.naechster(ST.W, ich(), z);
  const tag = s => s.slice(0, 10) === heute() ? 'heute' : N.tag(s), ende = da && (ST.W.find(s => s.dienst === da.dienst && s.person === da.person && s.von <= z && s.bis > z) || da).bis, arbeit = N.arbeitszeit(heute(), ST.E) && dann?.von.slice(0, 10) === heute();
  return `<div class="nd-kopf"><div class="karte"><h2>Jetzt</h2><p>${da ? `<b class="nd-gross">${esc(da.name)}</b>${offenMarke(da)}<br><span class="mut">bis ${tag(ende)}</span>` : `<b class="nd-gross">${arbeit ? 'Kein Notdienst' : 'Niemand eingeteilt'}</b>${dann ? `<br><span class="mut">${arbeit ? 'nach der Arbeitszeit' : `ab ${tag(dann.von)}`}: ${esc(dann.name)}</span>` : ''}`}</p></div>
    ${F.darf(1) ? `<div class="karte" id="nd-mein"><h2>Dein nächster Dienst</h2>${mein ? `<p><b class="nd-gross">${inTagen(mein)}</b>${offenMarke(mein)}<br><span>${esc(N.spanne(mein.von, mein.bis, ST.E))}</span></p><div class="knopfreihe links"><button type="button" class="b" data-a="ndTauschen" data-von="${mein.von}">Tauschen</button><button type="button" class="b" data-a="ndAbgeben" data-von="${mein.von}">Abgeben</button></div>${meldungenHtml()}` : '<p class="mut">Kein eigener Dienst geplant.</p>'}</div>` : ''}</div>`;
}
export function notdienstAnsicht(el) {
  const ST = stand();
  if (!ND.jahr) { const n = ST.W.find(s => s.bis > jetzt()); ND.jahr = +(n && n.von > jetzt() ? n.von : heute()).slice(0, 4); }      // Jahr des laufenden oder nächsten Dienstes
  const tech = [...new Map(ST.W.map(s => [s.person, s.name]))].sort((a, b) => sortDe(a[1], b[1])), anf = anfragenHtml(ST);
  if (ND.tech && !tech.some(t => t[0] === ND.tech)) ND.tech = '';
  const mehr = `<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen">⋯</summary><div class="mehr-liste">${recht() ? '<button type="button" data-a="ndImport">Jahresübersicht importieren</button>' : ''}<button type="button" data-a="ndDrucken">Drucken</button>${recht() ? '<a href="#/einstellungen/kataloge/notdienst">Arbeitszeit und Dauer einstellen</a>' : ''}</div></details>`;
  el.innerHTML = `<div class="titelzeile nd-titel"><h1>Notdienst</h1>${anleitungLink('bedienung-notdienst')}<div class="knopfreihe">${recht() ? '<button type="button" class="b primaer" data-a="ndVorplanen">Vorplanen</button><button type="button" class="b" data-a="ndNeu">＋ Dienst</button>' : ''}${mehr}</div></div>
    ${neuigkeitenHtml(ST)}${jetztHtml(ST)}${anf ? `<div class="karte" id="nd-anfragen"><h2>Offene Anfragen</h2>${anf}</div>` : ''}
    <div class="werkzeug"><button type="button" class="b" data-a="ndJahr" data-s="-1" aria-label="Voriges Jahr">‹</button><b class="monat">${ND.jahr}</b><button type="button" class="b" data-a="ndJahr" data-s="1" aria-label="Nächstes Jahr">›</button>
      <select data-c="ndTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(([id, n]) => `<option value="${esc(id)}" ${id === ND.tech ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    ${ST.D.length ? '' : `<p class="hinweis">Noch keine Notdienste.${recht() ? ' Plane sie vor oder importiere die vorhandene Jahresübersicht unter „⋯“.' : ''}</p>`}
    ${istHandy() ? wochenListe(ST) : `<div class="tabelle-rahmen">${jahrTabelle(ST)}</div>`}`;
}
let breit = null; addEventListener('resize', () => { const h = istHandy(); if (breit !== null && breit !== h && location.hash.startsWith('#/notdienst')) UI.neuZeichnen(); breit = h; });
A.ndJahr = el => { ND.jahr += +el.dataset.s; UI.neuZeichnen(); };
A.ndTech = el => { ND.tech = el.value; UI.neuZeichnen(); };
A.ndFrueher = () => { ND.frueher = !ND.frueher; UI.neuZeichnen(); };
A.ndDrucken = () => {
  const ST = stand();
  drucken(seite(`Notdienst ${ND.jahr}`, `<style>@page{size:A3 landscape;margin:8mm}table.nd-jahr{border-collapse:collapse;width:100%;table-layout:fixed;font-size:8pt}.nd-jahr th,.nd-jahr td{border:.2mm solid #999;padding:.6mm 1mm;height:7mm;text-align:left;vertical-align:middle;overflow:hidden}
    .nd-jahr .t{display:inline-block;width:4.5mm;font-weight:bold}.nd-jahr .w{display:inline-block;width:5mm}.nd-jahr button{all:unset;font-weight:bold}.nd-jahr small{font-size:6.5pt}.nd-jahr .we,.nd-jahr .ft{background:#eee}.nd-jahr .leer{border:0}</style><h1>Notdienst ${ND.jahr}</h1>${jahrTabelle(ST, true).replace(/ data-[ad]="[^"]*"/g, '')}
    <p>Wechsel jeweils am ${N.TAGE[ST.E.startTag]}. ⇄ = getauscht oder übernommen. Feiertage: ${esc(N.LAENDER[ST.E.land])}.</p>`));
};

// ---------- ein Dienst
const vonKennung = (ST, el) => ST.W.find(s => s.von === el.dataset.von && (!el.dataset.p || s.person === el.dataset.p)) || amTag(ST.W, el.dataset.d || (el.dataset.von || '').slice(0, 10));
A.ndTag = async el => {
  const ST = stand(), d = el.dataset.d, s = el.dataset.von ? ST.W.find(x => x.von === el.dataset.von) : amTag(ST.W, d);
  if (!s) { const ft = N.feiertag(d, ST.E); if (recht()) return dienstDialog(null, N.schichtZu(`${d}T23:59`, ST.E), ft ? `${de(d)}: ${ft}` : ''); toast(`${ft ? `${ft}. ` : ''}An diesem Tag ist kein Notdienst vergeben.`); return; }
  const D = hol(s.dienst), mein = s.person === ich(), spaeter = s.bis > jetzt(), Z = N.dienstzeiten(ST.W, ST.E).filter(z => z.dienst === s.dienst && z.person === s.person && z.von < N.plusTage(s.bis.slice(0, 10), 1) && z.bis > s.von);
  const TT = ST.T.filter(w => ['angenommen', 'aufgehoben'].includes(w.stand) && w.teile.some(t => t.von < D.bis && t.bis > D.von)).sort((a, b) => sortDe(a.entschieden, b.entschieden)), k = (a, t, g = '') => `<button type="button" class="b${g}" data-a="${a}" data-von="${s.von}" data-p="${esc(s.person)}" data-id="${esc(s.dienst)}">${t}</button>`;
  const FT = []; for (let x = s.von.slice(0, 10); `${x}T00:00` < s.bis; x = N.plusTage(x, 1)) if (N.feiertag(x, ST.E)) FT.push(`${N.feiertag(x, ST.E)} (${N.TAGE_KURZ[N.wochentag(x)]} ${x.slice(8)}.${x.slice(5, 7)}.)`);
  await dialog(`Notdienst: ${s.name}`, `<dl class="daten"><dt>Zeitraum</dt><dd>${esc(N.spanne(s.von, s.bis, ST.E))}${offenMarke(s)}</dd>${FT.length ? `<dt>Feiertage</dt><dd>${esc(FT.join(', '))}</dd>` : ''}${ST.K(D.person) !== s.person || s.wechsel.length ? `<dt>Ursprünglich</dt><dd>${esc(ST.name(D.person))}, ${esc(N.spanne(D.von, D.bis, ST.E))}</dd>` : ''}${D.notiz ? `<dt>Notiz</dt><dd>${escz(D.notiz)}</dd>` : ''}</dl>
    <details class="nd-genau"><summary>Genaue Dienstzeiten</summary><ul class="schlicht nd-zeiten">${Z.map(z => `<li>${esc(kurz(z.von, z.bis))}</li>`).join('') || '<li>nur Arbeitszeit</li>'}</ul></details>
    ${TT.length ? `<h3>Wechsel</h3><ul class="knopfspalte">${TT.map(w => `<li><span>${w.art === 'tausch' ? 'Tausch' : w.direkt ? 'Vertretung' : 'Übernahme'} zwischen ${esc(ST.name(w.antrag))} und ${esc(ST.name(w.partner))}${w.stand === 'aufgehoben' ? ' <span class="marke grau">aufgehoben</span>' : ''}${lokalMarke(w.id)}<br><small class="mut">${w.teile.map(t => `${esc(ST.name(t.an))}: ${esc(N.spanne(t.von, t.bis, ST.E))}`).join('<br>')}</small></span>${w.stand === 'angenommen' && recht() ? `<button type="button" class="b mini" data-a="ndAufheben" data-id="${esc(w.id)}">Aufheben</button>` : ''}</li>`).join('')}</ul>` : ''}
    <div class="knopfreihe links nd-aktionen">${F.darf(1) && spaeter ? (mein ? k('ndTauschen', 'Tauschen', ' primaer') + k('ndAbgeben', 'Abgeben') : recht() || kannZusagen(s.person) ? k('ndUebernehmen', 'Übernehmen', ' primaer') + (N.naechster(ST.W, ich(), jetzt()) ? k('ndTauschen', 'Tauschen') : '<span class="mut nd-hinweis">Zum Tauschen brauchst du einen eigenen Dienst.</span>') : `<p class="mut">${esc(s.name)} kann nicht zusagen (${ohneZusage(s.person)}). Einen Wechsel trägt ein, wer Notdienste vergibt.</p>`) : ''}${recht() ? k('ndVertretung', 'Vertretung eintragen') + k('ndBearbeiten', 'Bearbeiten') : ''}</div>`,
  { knoepfe: '<button type="button" class="b" data-zu>Schließen</button>' });
};
const zu = el => { el.closest('dialog')?._fertig?.(null); };
A.ndBearbeiten = el => { zu(el); const D = hol(el.dataset.id); if (D) dienstDialog(D); };
A.ndNeu = () => { const ST = stand(), f = freieWochen(ST, ND.jahr).find(s => s.bis > jetzt()); dienstDialog(null, f || N.schichtZu(jetzt(), ST.E)); };
A.ndTauschen = el => { zu(el); wechselDialog('tausch', vonKennung(stand(), el)); };
A.ndAbgeben = el => { zu(el); wechselDialog('abgeben', vonKennung(stand(), el)); };
A.ndUebernehmen = el => { zu(el); wechselDialog('uebernehmen', vonKennung(stand(), el)); };
A.ndVertretung = el => { zu(el); wechselDialog('vertretung', vonKennung(stand(), el)); };

// ---------- Antworten
const antwort = (id, st, text) => { speichere('notdiensttausch', id, { stand: st }); toast(text); UI.neuZeichnen(); };
A.ndZusagen = async el => { const w = hol(el.dataset.id), ST = stand(); if (!w) return;
  if (await dialog('Zusagen', `<ul class="schlicht">${anfrageText(w, ST).map(t => `<li>${esc(t)}</li>`).join('')}</ul><p>Mit deiner Zusage gilt der Wechsel.</p>`, { okText: 'Zusagen' })) antwort(w.id, 'angenommen', 'Zugesagt. Der Wechsel gilt, sobald der Abgleich ihn bestätigt.'); };
A.ndAblehnen = el => antwort(el.dataset.id, 'abgelehnt', 'Abgelehnt. Der Plan bleibt, wie er ist.');
A.ndZurueck = el => antwort(el.dataset.id, 'zurueckgezogen', 'Anfrage zurückgezogen.');
A.ndAufheben = async el => { const id = el.dataset.id; zu(el); if (await frage('Wechsel aufheben', 'Diesen Wechsel aufheben? Danach gilt wieder der Dienst davor; beide Techniker bekommen einen Hinweis.', 'Wechsel aufheben')) antwort(id, 'aufgehoben', 'Wechsel aufgehoben.'); };
