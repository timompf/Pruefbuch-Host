// BMA Servicebuch – Seite „Statistik“ (29.12.2026): Filter, sortierbare Auswertung, Sprung in die Übersicht mit derselben Auswahl.
// Entwurf: docs/superpowers/specs/2026-12-29-statistik-filter-design.md
import { A, UI, esc, heute, quartalVon, sortDe } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as T from './statistik.js';
import { wahlFeld } from './suchwahl.js';
import { ZEILEN, mehrZeilen, neueZahl } from './suche.js';
import { anleitungLink } from './wiki.js';

const jj = () => new Date().getFullYear();
const SE = { jahr: jj(), q: 0, tech: '', typ: '', kunde: '', nach: 'tech', sort: 'anlagen', ab: true, max: ZEILEN };
const OHNE = { tech: 'ohne Techniker', kunde: 'ohne Kunde', ort: 'ohne Ort', typ: 'ohne Anlagentyp' };
const ortVon = a => String(F.objektVon(a)?.ort || '').trim();
const wertVon = { tech: a => a.techniker || '', kunde: a => F.kundeVon(a)?.id || '', ort: ortVon, typ: a => a.typ || '' };
const nameVon = (nach, wert) => !wert ? OHNE[nach] : nach === 'kunde' ? hol(wert)?.name || '–' : nach === 'typ' ? F.typName(wert) : wert;
const zaehlt = a => !a.ehemalig && !a.zusammengefuehrt;

const personen = p => [...new Set([].concat(p.techniker || p.pruefer || []).filter(Boolean))];
const pruefungIm = (p, j, q) => F.gueltig(p) && +p.jahr === +j && (!q || (+p.quartal || quartalVon(p.datum || p.tage?.[0])) === q);
const anlageDaten = (art, aid, test) => liste(art, x => (!aid || x.anlage === aid) && test(x));
/** Vorgänge eines Zeitraums, die die Statistik zählt; aid leer = alle Anlagen */
const IM = {
  neu: (j, q, aid) => anlageDaten('mangel', aid, m => F.mangelSichtbar(m) && T.imZeitraum(m.datum, j, q)),
  ab: (j, q, aid) => anlageDaten('mangel', aid, m => m.status === 'behoben' && T.imZeitraum(m.behoben?.datum, j, q)),
  einsatz: (j, q, aid) => anlageDaten('einsatz', aid, e => T.imZeitraum(e.datum, j, q)),
  ibn: (j, q, aid) => anlageDaten('pruefung', aid, p => p.art === 'Inbetriebnahme' && pruefungIm(p, j, q)),
  protokoll: (j, q, aid) => anlageDaten('pruefung', aid, p => !F.KEINE_WARTUNG.has(p.art) && pruefungIm(p, j, q)),
  geprueft: (j, q, aid, von) => anlageDaten('pruefung', aid, p => pruefungIm(p, j, q) && (von === '' ? !personen(p).length : personen(p).includes(von)))
};

/** Vorgänge eines Zeitraums zählen auch, wenn die Anlage inzwischen ehemalig ist – dann zeigt die Übersicht sie mit an */
export const mitEhemaligen = w => !!IM[w.was];

/** Prüfung für eine Auswahl w = { kunde, nach, wert, was, q, von } im Jahr j: a => gehört die Anlage dazu?
 *  Techniker, Anlagentyp, Überfällig, offene Mängel und Aufträge sind Filter der Übersicht selbst und stehen nicht in w. */
export function trifft(w, j) {
  const kunde = w.kunde ? new Set(F.anlagenVon(w.kunde).map(a => a.id)) : null;
  const vorgang = IM[w.was] ? new Set(IM[w.was](j, w.q, '', w.von).map(x => x.anlage)) : null;
  return a => {
    if (kunde && !kunde.has(a.id) || w.nach && wertVon[w.nach](a) !== w.wert || vorgang && !vorgang.has(a.id)) return false;
    if (w.was !== 'ok' && w.was !== 'offen') return true;
    const [ist, soll] = T.wartungen([1, 2, 3, 4].map(q => F.quartalStatus(a, j, q)), w.q);
    return w.was === 'ok' ? ist > 0 : soll > ist;
  };
}
/** Auswahl in Worten, für die Zeile über der Übersicht */
export function auswahlText(w, j) {
  const zeit = w.q ? `Q${w.q}/${j}` : String(j);
  const was = { ok: `Wartung ${zeit} durchgeführt`, offen: `Wartung ${zeit} noch offen`, neu: `Mängel festgestellt ${zeit}`, ab: `Mängel abgestellt ${zeit}`, einsatz: `Einsätze ${zeit}`, ibn: `Inbetriebnahmen ${zeit}`,
    protokoll: `Wartungsprotokolle ${zeit}`, geprueft: w.von ? `geprüft von ${w.von} ${zeit}` : `Prüfungen ohne Techniker ${zeit}` }[w.was];
  return [w.kunde ? hol(w.kunde)?.name : '', w.nach && !(w.nach === 'kunde' && w.wert === w.kunde) ? nameVon(w.nach, w.wert) : '', was].filter(Boolean).join(' · ') || 'alle Anlagen, auch ohne Wartungsvertrag';
}

/** Zahl oder Text als Sprung in die Übersicht; ohne Treffer bleibt es Text */
const sprung = (inhalt, n, d = {}, titel = '') => !n ? esc(inhalt) : `<a href="#/" class="se-sprung" data-a="seSprung" title="${esc(titel || 'Diese Anlagen in der Übersicht zeigen')}" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(inhalt)}</a>`;
const auswahl = (werte, wert) => werte.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(wert) ? 'selected' : ''}>${esc(t)}</option>`).join('');

export function statistikAnsicht(el) {
  const j = SE.jahr, q = SE.q, alle = F.anlagen(zaehlt), gefiltert = !!(SE.tech || SE.typ || SE.kunde), h = heute();
  const beimKunden = trifft({ kunde: SE.kunde }, j), AL = alle.filter(a => (!SE.typ || a.typ === SE.typ) && (!SE.tech || a.techniker === SE.tech) && beimKunden(a));
  // Vorgänge und Mängel des Zeitraums: auch von inzwischen ehemaligen Anlagen, sonst änderten sich vergangene Jahre nachträglich
  const ohnePerson = x => { const a = hol(x.anlage); return !(SE.typ || SE.kunde) || !!a && (!SE.typ || a.typ === SE.typ) && beimKunden(a); };
  const unserer = x => ohnePerson(x) && (!SE.tech || hol(x.anlage)?.techniker === SE.tech);
  const Z = AL.map(a => {
    const qs = [1, 2, 3, 4].map(n => F.quartalStatus(a, j, n)), [ist, soll] = T.wartungen(qs, q);
    return { a, qs, ist, soll, melder: F.melderVon(a).length, ueber: F.faelligVon(a, h).ueber.length ? 1 : 0, mg: F.offeneMaengel(a.id).length, auftraege: F.offeneAuftraege(a.id).map(x => x.id),
      schluessel: Object.fromEntries(T.NACH.map(([n]) => { const w = wertVon[n](a); return [n, [w, nameVon(n, w)]]; })) };
  });
  const summe = k => Z.reduce((s, z) => s + z[k], 0), mg = summe('mg'), ueber = summe('ueber'), auftraege = gefiltert ? new Set(Z.flatMap(z => z.auftraege)).size : F.offeneAuftraege().length;
  const im = Object.fromEntries(['neu', 'ab', 'einsatz', 'ibn'].map(k => [k, IM[k](j, q).filter(unserer).length]));
  const G = T.sortiere(T.gruppiere(Z, SE.nach), SE.sort, SE.ab), nachName = T.NACH.find(n => n[0] === SE.nach)[1];
  const typen = T.sortiere(T.gruppiere(Z, 'typ'), 'anlagen', true), maxT = typen[0]?.anlagen || 0;
  const quartale = (q ? [q] : [1, 2, 3, 4]).map(n => { const p = Z.map(z => T.wartungen(z.qs, n)); return { n, ist: p.reduce((s, x) => s + x[0], 0), soll: p.reduce((s, x) => s + x[1], 0), pr: IM.protokoll(j, n).filter(unserer).length }; });
  // Wer geprüft hat – unabhängig davon, wer für die Anlage zuständig ist; der Technikerfilter zeigt die Zeile dieser Person
  const proTech = new Map();
  for (const p of liste('pruefung', p => pruefungIm(p, j, q) && ohnePerson(p))) for (const t of personen(p).length ? personen(p) : ['']) if (!SE.tech || t === SE.tech) proTech.set(t, (proTech.get(t) || 0) + 1);
  const tech = [...new Set([...alle.map(a => a.techniker), ...liste('pruefung', p => F.gueltig(p)).flatMap(personen), SE.tech].filter(Boolean))].sort(sortDe);
  const typWahl = [...new Set([...alle.map(a => a.typ), SE.typ].filter(Boolean))].map(t => [t, F.typName(t)]).sort((x, y) => sortDe(x[1], y[1]));
  const zeit = q ? `Q${q}/${j}` : j;

  const kachel = (zahl, text, d) => d && zahl ? `<a class="kachel" href="#/" data-a="seSprung" title="Diese Anlagen in der Übersicht zeigen" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><b>${zahl}</b><span>${esc(text)}</span></a>` : `<div class="kachel"><b>${zahl}</b><span>${esc(text)}</span></div>`;
  const balken = (wert, max) => `<span class="balken"><i style="width:${max ? Math.round(wert / max * 100) : 0}%"></i></span>`;
  const kopf = T.SPALTEN.map(([k, t]) => `<th${k === 'name' ? '' : ' class="zahl"'}${SE.sort === k ? ` aria-sort="${SE.ab ? 'descending' : 'ascending'}"` : ''}><button type="button" class="sortkopf" data-a="seSpalte" data-s="${k}">${esc(k === 'name' ? nachName : t)}</button></th>`).join('');
  const zeile = g => {
    const d = { nach: SE.nach, wert: g.wert };
    return `<tr><td>${sprung(g.name, 1, d)}</td><td class="zahl">${sprung(g.anlagen, 1, d)}</td><td class="zahl">${g.melder}</td><td class="zahl">${sprung(`${g.ist} / ${g.soll}`, g.ist, { ...d, was: 'ok' }, 'Anlagen mit durchgeführter Wartung zeigen')}</td>
      <td class="zahl">${sprung(g.offen, g.offen, { ...d, was: 'offen' }, 'Anlagen mit noch offener Wartung zeigen')}</td><td class="zahl">${sprung(g.ueber, g.ueber, { ...d, filter: 'ueber' }, 'Überfällige Anlagen zeigen')}</td>
      <td class="zahl">${sprung(g.mg, g.mg, { ...d, filter: 'maengel' }, 'Anlagen mit offenen Mängeln zeigen')}</td><td class="zahl">${sprung(g.au, g.au, { ...d, filter: 'auftraege' }, 'Anlagen mit offenen Aufträgen zeigen')}</td></tr>`;
  };
  el.innerHTML = `<div class="titelzeile"><h1>Statistik</h1>${anleitungLink('bedienung-statistik')}</div>
    <div class="werkzeug" id="se-werkzeug"><select data-c="seJahr" aria-label="Jahr">${[jj() - 3, jj() - 2, jj() - 1, jj()].map(x => `<option ${x === j ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <select data-c="seQuartal" aria-label="Zeitraum">${auswahl([[0, 'Ganzes Jahr'], [1, 'Quartal 1'], [2, 'Quartal 2'], [3, 'Quartal 3'], [4, 'Quartal 4']], q)}</select>
    <select data-c="seTech" aria-label="Techniker">${auswahl([['', 'Alle Techniker'], ...tech.map(t => [t, t])], SE.tech)}</select>
    <select data-c="seTyp" aria-label="Anlagentyp">${auswahl([['', 'Alle Anlagentypen'], ...typWahl], SE.typ)}</select>
    ${wahlFeld('se-kunde', 'kunde', SE.kunde, { leer: 'Alle Kunden', aktion: 'seKunde', knopf: 'Kunde auswählen' })}
    ${gefiltert || q || j !== jj() ? '<button type="button" class="b" data-a="seZurueck">Filter zurücksetzen</button>' : ''}</div>
    <div class="kacheln zahlkacheln">${kachel(gefiltert ? new Set(AL.map(a => F.kundeVon(a)?.id).filter(Boolean)).size : liste('kunde', F.kundeWaehlbar).length, 'Kunden', AL.length ? {} : null)}${kachel(gefiltert ? new Set(AL.map(a => a.objekt).filter(Boolean)).size : liste('objekt').length, 'Objekte', AL.length ? {} : null)}${kachel(AL.length, 'Anlagen', {})}${kachel(summe('melder'), 'Melder')}
    ${kachel(ueber, 'Wartung überfällig', { filter: 'ueber' })}${kachel(mg, 'offene Mängel', { filter: 'maengel' })}${kachel(auftraege, 'offene Aufträge', Z.some(z => z.auftraege.length) ? { filter: 'auftraege' } : null)}</div>
    <div class="karte" id="se-auswertung"><h2>Auswertung ${zeit}</h2><div class="werkzeug"><label>Nach <select data-c="seNach" aria-label="Auswerten nach">${auswahl(T.NACH, SE.nach)}</select></label>
      <label>Sortieren <select data-c="seSort" aria-label="Sortieren">${auswahl(T.SPALTEN.map(([k, t]) => [k, k === 'name' ? nachName : t]), SE.sort)}</select></label><button type="button" class="b" data-a="seRichtung">${SE.ab ? '↓ absteigend' : '↑ aufsteigend'}</button></div>
      ${G.length ? `<div class="tabelle-rahmen"><table class="liste eng"><thead><tr>${kopf}</tr></thead><tbody>${G.slice(0, SE.max).map(zeile).join('')}</tbody></table></div>${mehrZeilen(G.length, SE.max, 'seMehr', 'Einträgen')}` : '<p class="leer">Keine Anlage passt zur Auswahl.</p>'}</div>
    <div class="spalten dicht"><div class="karte"><h2>Anlagen nach Typ</h2><table class="liste eng kompakt">${typen.map(g => `<tr><td>${sprung(g.name, 1, { nach: 'typ', wert: g.wert })}</td><td class="zahl">${g.anlagen}</td><td>${balken(g.anlagen, maxT)}</td></tr>`).join('') || '<tr><td class="leer">Keine Anlagen</td></tr>'}</table></div>
    <div class="karte"><h2>Wartungen ${zeit}</h2><table class="liste eng kompakt se-quartale"><thead><tr><th>Quartal</th><th class="zahl">Erledigt / Soll</th><th></th><th class="zahl">Offen</th><th class="zahl">Protokolle</th></tr></thead>${quartale.map(x => `<tr><td>Q${x.n}</td><td class="zahl">${sprung(`${x.ist} / ${x.soll}`, x.ist, { was: 'ok', q: x.n }, 'Anlagen mit durchgeführter Wartung zeigen')}</td><td>${balken(x.ist, x.soll)}</td><td class="zahl">${sprung(x.soll - x.ist, x.soll - x.ist, { was: 'offen', q: x.n }, 'Anlagen mit noch offener Wartung zeigen')}</td><td class="zahl">${sprung(x.pr, x.pr, { was: 'protokoll', q: x.n })}</td></tr>`).join('')}</table>
    <p class="mut">Inbetriebnahmen: ${sprung(im.ibn, im.ibn, { was: 'ibn' })} · Einsätze: ${sprung(im.einsatz, im.einsatz, { was: 'einsatz' })}</p></div>
    <div class="karte"><h2>Mängel ${zeit}</h2><p>Neu festgestellt: <b>${sprung(im.neu, im.neu, { was: 'neu' })}</b><br>Abgestellt: <b>${sprung(im.ab, im.ab, { was: 'ab' })}</b></p></div>
    <div class="karte" id="se-geprueft"><h2>Durchgeführte Prüfungen je Techniker ${zeit}</h2><table class="liste eng kompakt">${[...proTech].sort((a, b) => b[1] - a[1] || sortDe(a[0], b[0])).map(([t, n]) => `<tr><td>${esc(t || 'ohne Techniker')}</td><td class="zahl">${sprung(n, n, { was: 'geprueft', von: t }, 'Geprüfte Anlagen zeigen')}</td></tr>`).join('') || '<tr><td class="leer">Keine Prüfungen</td></tr>'}</table></div></div>`;
}
const neu = x => { Object.assign(SE, { max: ZEILEN }, x); UI.neuZeichnen(); };      // neuZeichnen hält Rollposition und Fokus
A.seJahr = el => neu({ jahr: +el.value });
A.seQuartal = el => neu({ q: +el.value });
A.seTech = el => neu({ tech: el.value });
A.seTyp = el => neu({ typ: el.value });
A.seKunde = el => neu({ kunde: el.value });
A.seZurueck = () => neu({ jahr: jj(), q: 0, tech: '', typ: '', kunde: '' });
A.seNach = el => neu({ nach: el.value });
A.seSort = el => neu({ sort: el.value, ab: el.value !== 'name' });
A.seRichtung = () => { SE.ab = !SE.ab; UI.neuZeichnen(); };
// Kopf der Spalte: dieselbe Spalte noch einmal dreht die Richtung; Zahlen beginnen mit der größten, Namen mit A
A.seSpalte = el => { const s = el.dataset.s; Object.assign(SE, SE.sort === s ? { ab: !SE.ab } : { sort: s, ab: s !== 'name' }); UI.neuZeichnen(); };
A.seMehr = el => { SE.max = neueZahl(el); UI.neuZeichnen(); };
/** In die Übersicht: Techniker und Anlagentyp stehen dort in ihren Auswahlfeldern, alles andere in der Zeile „Auswahl aus der Statistik“ */
A.seSprung = el => {
  const d = el.dataset, w = { kunde: SE.kunde, was: d.was || '', q: +d.q || SE.q, von: d.von || '' };
  let tech = SE.tech, typ = SE.typ;
  if (w.was === 'geprueft') tech = '';      // wer geprüft hat, muss nicht zuständig sein
  if (d.nach === 'tech' && d.wert) tech = d.wert; else if (d.nach === 'typ' && d.wert) typ = d.wert; else if (d.nach) Object.assign(w, { nach: d.nach, wert: d.wert });
  UI.uebersichtWaehlen({ wahl: w, jahr: SE.jahr, tech, typ, filter: d.filter || '' });
};
