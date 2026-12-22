// BMA Servicebuch – geführtes Fenster (Auftragskette Stufe 1; Form einer Abschluss-Checkliste, Befunde Teil D Nr. D1):
// eine Liste von Punkten wird der Reihe nach durchgegangen. Punkte, an denen nichts offen ist, haken sich von selbst ab; das Fenster hält am
// ersten offenen. Unten „Zurück zum Auftrag“, „← Vorheriger Punkt“, „Weiter“. Am Handy bildschirmfüllend. Die Zurück-Taste schließt das Fenster.
import { esc } from './kern.js';

/** punkte = [{ id, name, kurz, halt: () => bool, zeichnen(el), weiter(): string|void, dorthin?: string }], ende = { text, zeichnen(el), fertig(el): string|void }.
 *  → Promise: true (bis zum Ende bestätigt), { dorthin } (Sprung zu einer Stelle), null (geschlossen) */
export function fuehrung({ titel, unter = '', punkte = [], ende }) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.id = 'fuehrung'; d.className = 'fuehrung'; d.setAttribute('aria-label', titel);
    d.innerHTML = `<header><h2>${esc(titel)}</h2>${unter ? `<p class="mut klein">${esc(unter)}</p>` : ''}<div class="fu-balken" role="progressbar" aria-valuemin="0" aria-valuemax="${punkte.length}"><span></span></div></header>
      <ol class="fu-punkte" aria-label="Punkte">${punkte.map((p, i) => `<li class="fu-punkt" data-i="${i}"><span class="fu-z" aria-hidden="true">○</span> ${esc(p.kurz || p.name)}</li>`).join('')}</ol>
      <div id="fu-inhalt" tabindex="-1"></div><p class="fehler" aria-live="polite"></p>
      <footer><button type="button" class="b" data-fu="zu">Zurück zum Auftrag</button><button type="button" class="b" data-fu="vor">← Vorheriger Punkt</button><button type="button" class="b primaer" data-fu="weiter">Weiter</button></footer>`;
    document.body.append(d);
    const inhalt = d.querySelector('#fu-inhalt'), fehler = d.querySelector('.fehler'), besucht = new Set(); let i = 0, zu = false;
    const hält = p => { try { return !!p.halt?.(); } catch { return true; } };
    const vorlauf = () => { while (i < punkte.length && !hält(punkte[i])) i++; };      // Erledigtes hakt sich von selbst ab
    const zeigen = () => {
      fehler.textContent = '';
      d.querySelectorAll('.fu-punkt').forEach((li, k) => { const ok = !hält(punkte[k]), akt = k === i; li.className = `fu-punkt ${ok ? 'ok' : 'offen'}${akt ? ' aktiv' : ''}${besucht.has(k) ? ' besucht' : ''}`; li.querySelector('.fu-z').textContent = ok ? '✓' : akt ? '●' : '○'; if (akt) { li.setAttribute('aria-current', 'step'); li.scrollIntoView({ block: 'nearest', inline: 'center' }); } else li.removeAttribute('aria-current'); });
      const n = Math.min(i, punkte.length); d.querySelector('.fu-balken span').style.width = `${punkte.length ? Math.round(n / punkte.length * 100) : 100}%`; d.querySelector('.fu-balken').setAttribute('aria-valuenow', String(n));
      const w = d.querySelector('[data-fu="weiter"], [data-fu="fertig"]'), amEnde = i >= punkte.length;
      w.dataset.fu = amEnde ? 'fertig' : 'weiter'; w.textContent = amEnde ? ende.text : 'Weiter';
      d.querySelector('[data-fu="vor"]').disabled = ![...besucht].some(k => k < i);
      inhalt.innerHTML = '';
      if (amEnde) ende.zeichnen(inhalt);
      else { const p = punkte[i]; besucht.add(i); inhalt.innerHTML = `<h3>${esc(p.name)}</h3><div class="fu-teil"></div>${p.dorthin ? `<p><button type="button" class="b" data-fu="dorthin" data-ziel="${esc(p.dorthin)}">dorthin</button></p>` : ''}`; p.zeichnen?.(inhalt.querySelector('.fu-teil')); }
    };
    const zurueckTaste = () => schliessen(null, true);
    async function schliessen(wert, ausVerlauf = false) {
      if (zu) return; zu = true;
      removeEventListener('popstate', zurueckTaste);
      d.close(); d.remove();
      if (!ausVerlauf && history.state?.fuehrung) await new Promise(r => { addEventListener('popstate', r, { once: true }); history.back(); });      // Verlaufseintrag des Fensters entfernen
      res(wert);
    }
    d.addEventListener('cancel', e => { e.preventDefault(); schliessen(null); });
    d.addEventListener('click', e => {
      const k = e.target.closest('[data-fu]'); if (!k) return;
      const a = k.dataset.fu;
      if (a === 'zu') return schliessen(null);
      if (a === 'dorthin') return schliessen({ dorthin: k.dataset.ziel });
      if (a === 'vor') { const v = [...besucht].filter(x => x < i).sort((x, y) => y - x)[0]; if (v !== undefined) { i = v; zeigen(); } return; }
      if (a === 'weiter') { const m = punkte[i].weiter?.(); if (typeof m === 'string' && m) { fehler.textContent = m; return; } i++; vorlauf(); zeigen(); inhalt.focus({ preventScroll: true }); return; }
      if (a === 'fertig') { const m = ende.fertig?.(inhalt); if (typeof m === 'string' && m) { fehler.textContent = m; return; } schliessen(true); }
    });
    history.pushState({ ...(history.state || {}), fuehrung: 1 }, '');
    addEventListener('popstate', zurueckTaste);
    d.showModal(); vorlauf(); zeigen();
  });
}
