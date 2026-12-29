// BMA Servicebuch – gemeinsame Bausteine der Seiten Kunde, Objekt und Anlage › Übersicht (Entwurf 2026-12-25-stammseiten-raster-design.md):
// Kacheln im Raster, Adressfelder, „Liste links, Einzelheiten rechts“, Ansprechpartner.
import { A, $, $$, esc, escz } from './kern.js';
import * as F from './fach.js';
import * as ST from './stammseite.js';

const vorlesen = t => `<span class="nur-vorlesen">${t}</span>`;
export const telLink = w => `<a href="tel:${esc(ST.telNr(w))}">${esc(w)}</a>`;
export const mailLink = w => `<a href="mailto:${esc(w)}">${esc(w)}</a>`;
export const datumHtml = d => d.art === 'E-Mail' ? mailLink(d.wert) : /Telefon|Mobil|Fax/.test(d.art) ? telLink(d.wert) : esc(d.wert);
export const stern = c => c.haupt ? `<span aria-hidden="true">★ </span>${vorlesen('Hauptansprechpartner: ')}` : '';
export const marken = (L, art = r => r === 'Objekt' ? 'blau' : r === 'Vertragskunde' ? 'gruen' : 'grau') => L.map(r => `<span class="marke ${art(r)}">${esc(r)}</span>`).join(' ');
/** Menü „⋯“ einer Seite; ohne Einträge entfällt es */
export const punkteMenue = (eintraege, name = 'Weitere Aktionen') => eintraege.filter(Boolean).length ? `<details class="mehr punkte st-mehr"><summary class="b" aria-label="${esc(name)}" title="${esc(name)}">⋯</summary><div class="mehr-liste">${eintraege.filter(Boolean).join('')}</div></details>` : '';

/** Kachel im Kopf. n = Zahl (fehlt sie, steht nur Text), unter = Aufschlüsselung (fertiges HTML), href oder ziel (Abschnitt der Seite), knopf = zusätzliche Schaltfläche */
export function kachel({ id = '', n = null, name, unter = '', href = '', ziel = '', knopf = '', warn = false, breit = false, inhalt = '', titel = '' }) {
  const kl = `sk-k${n === null ? ' wort' : ''}${warn ? ' warn' : ''}${breit ? ' breit' : ''}${knopf ? ' mit' : ''}${inhalt ? ' zf' : ''}`, attr = `${id ? ` id="${id}"` : ''} class="${kl}"${titel ? ` title="${esc(titel)}"` : ''}`;
  const zahl = n === null ? '' : `<b>${esc(n)}</b> `, sm = unter ? ` <small>${unter}</small>` : '';
  if (knopf) return `<div${attr}>${zahl}<a class="sk-l" href="${esc(href)}">${esc(name)}</a>${sm}${knopf}</div>`;
  if (href) return `<a${attr} href="${esc(href)}">${zahl}<span>${esc(name)}</span>${sm}</a>`;
  if (ziel) return `<button type="button"${attr} data-a="stSpringe" data-ziel="${esc(ziel)}">${zahl}<span>${esc(name)}</span>${sm}</button>`;
  return `<div${attr}>${zahl}<span>${esc(name)}</span>${sm}${inhalt}</div>`;
}
A.stSpringe = el => { const z = document.getElementById(el.dataset.ziel); if (!z) return; z.scrollIntoView({ block: 'start' }); const h = $('h2', z) || z; h.tabIndex = -1; h.focus({ preventScroll: true }); };

// ---------- Liste links, Einzelheiten rechts. Knöpfe und Einzelheiten stehen abwechselnd im selben Raster: Am PC liegt der gewählte Teil in der
// rechten Spalte, am Handy und in „Nebeneinander“ direkt unter seinem Eintrag – ohne Neuzeichnen, allein durch web/app.css.
const STAND = new Map();      // je Liste: { wahl, zu: Set der eingeklappten Gruppen, geklappt } – bleibt beim Neuzeichnen erhalten
/** gruppen: [{ titel, leer, eintraege: [{ k, titel, unter, rechts, detail }] }] – titel, unter, rechts, detail sind fertiges HTML */
export function listeDetail(schluessel, name, gruppen, leer = 'Keine Einträge.') {
  const alle = gruppen.flatMap((g, i) => g.eintraege.map(e => ({ ...e, g: i })));
  if (!alle.length) return `<p class="ld-nichts mut">${leer}</p>`;
  if (alle.length === 1) return `<div class="ld eins" data-ld="${esc(schluessel)}"><div class="ld-d wahl" data-k="${esc(alle[0].k)}"><div class="ld-i">${alle[0].detail}</div></div></div>`;
  let s = STAND.get(schluessel);
  if (!s) { const erste = gruppen.findIndex(g => g.eintraege.length); s = { wahl: '', zu: new Set(gruppen.map((g, i) => i).filter(i => i !== erste)), geklappt: false }; STAND.set(schluessel, s); }
  s.wahl = ST.auswahl(alle.map(e => e.k), s.wahl);
  const mitKopf = gruppen.length > 1, lid = k => 'ld-' + (schluessel + '-' + k).replace(/[^\w-]/g, '_');
  let zeilen = 0; const teile = gruppen.map((g, i) => {
    const zu = mitKopf && s.zu.has(i); let h = '';
    if (mitKopf) { zeilen++; h += `<button type="button" class="ld-g" data-a="ldGruppe" data-g="${i}" aria-expanded="${!zu}">${esc(g.titel)} (${g.eintraege.length})</button>`; }
    if (!g.eintraege.length && g.leer) { zeilen++; h += `<p class="ld-leer mut${zu ? ' zu' : ''}" data-g="${i}">${g.leer}</p>`; }
    for (const e of g.eintraege) { zeilen++; const w = e.k === s.wahl;
      h += `<button type="button" class="ld-e${w ? ' wahl' : ''}${zu ? ' zu' : ''}" data-a="ldWahl" data-g="${i}" data-k="${esc(e.k)}" aria-expanded="${w}" aria-controls="${lid(e.k)}"><b>${e.titel}</b>${e.unter ? ` <small>${e.unter}</small>` : ''}${e.rechts ? ` <span class="ld-r">${e.rechts}</span>` : ''}</button>
        <div class="ld-d${w ? ' wahl' : ''}${zu ? ' zu' : ''}" id="${lid(e.k)}" data-g="${i}" data-k="${esc(e.k)}"><div class="ld-i">${e.detail}</div></div>`; }
    return h; }).join('');
  return `<div class="ld${s.geklappt ? ' geklappt' : ''}" data-ld="${esc(schluessel)}" role="group" aria-label="${esc(name)}" style="--n:${zeilen}">${teile}</div>`;
}
const gestapelt = l => getComputedStyle(l).getPropertyValue('--stapel').trim() === '1';
/** Der angetippte Knopf bleibt an seiner Stelle, auch wenn darüber etwas zuklappt (Vorgabe: kein Springen) */
const ruhig = (el, tu) => { const y = el.getBoundingClientRect().top; tu(); const d = el.getBoundingClientRect().top - y; if (d) scrollBy(0, d); };
A.ldWahl = el => {
  const l = el.closest('.ld'), s = STAND.get(l.dataset.ld), k = el.dataset.k; if (!s) return;
  ruhig(el, () => {
    s.geklappt = gestapelt(l) && k === s.wahl && !s.geklappt; s.wahl = k;
    l.classList.toggle('geklappt', s.geklappt);
    for (const x of $$('.ld-e, .ld-d', l)) { const w = x.dataset.k === k; x.classList.toggle('wahl', w); if (x.matches('.ld-e')) x.setAttribute('aria-expanded', String(w && !s.geklappt)); }
  });
};
A.ldGruppe = el => {
  const l = el.closest('.ld'), s = STAND.get(l.dataset.ld), g = +el.dataset.g; if (!s) return;
  ruhig(el, () => { const zu = !s.zu.has(g); s.zu[zu ? 'add' : 'delete'](g); el.setAttribute('aria-expanded', String(!zu)); for (const x of $$(`:is(.ld-e, .ld-d, .ld-leer)[data-g="${g}"]`, l)) x.classList.toggle('zu', zu); });
};
/** Zeilen „Bezeichnung | Angabe“ in den Einzelheiten; leere Angaben entfallen */
export const angaben = L => { const X = L.filter(([, w]) => w); return X.length ? `<dl class="ld-a">${X.map(([t, w]) => `<div><dt>${esc(t)}</dt><dd>${w}</dd></div>`).join('')}</dl>` : ''; };

// ---------- Ansprechpartner
/** Knopf „Bearbeiten“ eines Ansprechpartners; öffnet den Dialog dort, wo er hinterlegt ist */
export const kontaktKnopf = (c, art, kl = 'b klein') => c.i < 0 || !F.stammAenderbar(art) ? '' : `<button type="button" class="${kl}" data-a="${art === 'objekt' ? 'kontaktBearb' : 'kdKontakt'}" data-${art === 'objekt' ? 'o' : 'k'}="${esc(c.bei)}" data-i="${c.i}" aria-label="${esc(c.name)} bearbeiten">Bearbeiten</button>`;
export const kontaktNeuKnopf = (id, art, name = '', kl = 'b klein') => !F.stammAenderbar(art) ? '' : `<button type="button" class="${kl}" data-a="${art === 'objekt' ? 'kontaktNeu' : 'kdKontakt'}" data-${art === 'objekt' ? 'o' : 'k'}="${esc(id)}"${name ? ` aria-label="Ansprechpartner bei ${esc(name)} hinzufügen"` : ''}>＋ Ansprechpartner</button>`;
/** Eintrag für listeDetail; x = Kunde oder Objekt, bei dem der Ansprechpartner hinterlegt ist */
export function kontaktEintrag(c, art, x, mitOrt = false) {
  const adr = art === 'objekt' ? F.anschrift(x) : '';
  return { k: `${art}:${c.bei}:${c.i}`, titel: stern(c) + esc(c.name), unter: esc([c.funktion, mitOrt ? x.name : c.firma].filter(Boolean).join(' · ')),
    detail: `<div class="ld-k"><h3>${stern(c)}${esc(c.name)}</h3>${kontaktKnopf(c, art)}</div>${c.funktion || c.firma ? `<p class="mut">${esc([c.firma, c.funktion].filter(Boolean).join(' · '))}</p>` : ''}
      <div class="ld-2"><div><h4>Kontakt</h4>${angaben(c.daten.map(d => [d.art, datumHtml(d)])) || '<p class="mut">Keine Kontaktdaten hinterlegt.</p>'}</div>
      <div><h4>Zuordnung</h4>${angaben([['Gehört zu', `<span class="marke grau">${art === 'objekt' ? 'Objekt' : 'Kunde'}</span> <a href="#/${art}/${esc(x.id)}">${esc(x.name || '–')}</a>`], ['Vor Ort', esc(adr)], ['Rolle', c.haupt ? 'Hauptansprechpartner' : ''], ['Notiz', escz(c.notiz)]])}</div></div>` };
}
/** Ansprechpartner als Zeilen (Anlage › Übersicht, in den Einzelheiten eines Objekts oder Kunden) */
export const kontaktZeilen = (L, art) => L.length ? `<ul class="st-kontakte">${L.map(c => `<li><b>${stern(c)}${esc(c.name)}</b><span class="mut">${esc([c.funktion, c.firma].filter(Boolean).join(', '))}</span><span class="st-tel">${c.daten.filter(d => d.art !== 'E-Mail').map(datumHtml).join(' ')}</span><span class="st-mail">${c.daten.filter(d => d.art === 'E-Mail').map(datumHtml).join(' ')}</span>${kontaktKnopf(c, art, 'b mini')}</li>`).join('')}</ul>` : '<p class="mut">Noch kein Ansprechpartner hinterlegt.</p>';
