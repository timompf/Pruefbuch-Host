// BMA Servicebuch – geführter Import der Steuerungen (30.12.2026): Zuordnen, Unterschiede, Übernehmen als Dialog mit einer Frage je Schritt.
// Rechenregeln: steuerimport.js. ziel wie in sgkarte.js: { art, id, vorhandene(r), uebernehmen(r, Z, W) }; der offene Vorschlag steht im Feld sgv.
import { $$, esc, dialog, mehrzahl } from './kern.js';
import { hol } from './speicher.js';
import { anleitungA } from './wiki.js';
import { folgenHtml } from './folgen.js';
import * as I from './steuerimport.js';

const SCHRITTE = ['Zuordnen', 'Unterschiede', 'Übernehmen'];
/** Dialog öffnen; true, wenn übernommen wurde */
export async function steuerImportDialog(ziel) {
  const r = hol(ziel.id), v = r?.sgv; if (!v?.gruppen?.length) return false;
  const H = (ziel.vorhandene(r) || []).filter(x => x && x.id != null && String(x.id) !== ''), HN = new Map(H.map(h => [String(h.id), h])), tn = v.tn || [], A1 = I.schritt1(v, H);
  const Z = new Map([...A1.pruefen, ...A1.erkannt, ...A1.neu].map(x => [x.g.id, { vid: x.g.id, wahl: x.wahl, ziel: x.ziel }])), W = {};   // Auswahl je Steuerung der Datei
  let nr = 0;
  const hVon = g => { const z = Z.get(g.id); return z.wahl === 'zu' ? HN.get(z.ziel) : null; };
  const wahlVon = (g, h) => W[g.id]?.ziel === h.id ? W[g.id].wahl : (W[g.id] = { ziel: h.id, wahl: I.vorwahl(h, g, tn) }).wahl;   // andere Zuordnung: Auswahl beginnt neu
  const offene = () => v.gruppen.map(g => [g, hVon(g)]).filter(x => x[1]).map(([g, h]) => ({ g, h, u: I.vergleich(h, g, tn) })).filter(x => x.u.felder.length);
  const wahlen = () => Object.fromEntries(v.gruppen.map(g => [g.id, hVon(g) ? wahlVon(g, hVon(g)) : {}]));

  const leiste = () => `<ol class="nd-schritte" aria-label="Schritte">${SCHRITTE.map((t, i) => `<li class="${i < nr ? 'fertig' : i === nr ? 'aktiv' : ''}"${i === nr ? ' aria-current="step"' : ''}><span class="nr" aria-hidden="true">${i < nr ? '✓' : i + 1}</span> <span>${t}</span></li>`).join('')}</ol>`;
  const frage = t => `<h3 class="nd-frage" tabindex="-1">${t}</h3>`;
  const info = x => [x.art, x.anschluss, Number(x.anz) > 1 ? mehrzahl(Number(x.anz), 'Einheit', 'Einheiten') : ''].filter(Boolean).join(' · ');
  const zeile = x => { const z = Z.get(x.g.id), h = hVon(x.g), d = I.ausDatei(x.g, tn), wert = z.wahl === 'zu' ? `zu:${z.ziel}` : z.wahl, n = z.wahl === 'zu' ? [...Z.values()].filter(y => y.wahl === 'zu' && y.ziel === z.ziel).length : 0, grund = n > 1 ? 'mehrfach zugeordnet' : z.wahl === x.wahl && z.ziel === x.ziel ? x.grund : '';
    return `<li><span class="si-datei"><b>${esc(I.titelDatei(x.g, tn))}</b><small class="mut">${esc(info({ ...d, art: x.g.art }))}</small></span>
      <span class="si-wahl"><select data-si="ziel" data-id="${esc(x.g.id)}" aria-label="${esc(I.titelDatei(x.g, tn))} zuordnen"><option value="neu" ${wert === 'neu' ? 'selected' : ''}>neu anlegen</option>${H.length ? `<optgroup label="gehört zu">${H.map(y => `<option value="zu:${esc(y.id)}" ${wert === `zu:${y.id}` ? 'selected' : ''}>${esc(I.titel(y))}</option>`).join('')}</optgroup>` : ''}<option value="ignorieren" ${wert === 'ignorieren' ? 'selected' : ''}>nicht übernehmen</option></select>
      <small class="mut">${esc([h ? info(h) : '', grund].filter(Boolean).join(' · '))}</small></span></li>`; };
  const abschnitt = (t, f, L) => L.length ? `<h4 class="si-gr">${t} <span class="marke ${f}">${L.length}</span></h4><ul class="si-liste">${L.map(zeile).join('')}</ul>` : '';
  const zuordnen = () => `${frage('Welche Steuerung gehört wozu?')}<p class="mut">Zu jeder Steuerung aus der Datei: Gehört sie zu einer in deiner Anlage oder ist sie neu? ${anleitungA('bedienung-import')}</p>
    ${abschnitt('Bitte prüfen', 'gelb', A1.pruefen)}${abschnitt('Erkannt', 'gruen', A1.erkannt)}${abschnitt('Neu', 'blau', A1.neu)}
    ${A1.nurAnlage.length ? `<h4 class="si-gr">Nur in deiner Anlage <span class="marke grau">${A1.nurAnlage.length}</span></h4><p class="mut">${esc(A1.nurAnlage.map(I.titel).join(', '))}. ${A1.nurAnlage.length > 1 ? 'Diese bleiben, wie sie sind.' : 'Bleibt, wie es ist.'}</p>` : ''}`;
  const wert = t => esc(t).replace(/\n/g, '<br>');
  const feld = (g, w, f) => `<div class="si-feld" role="radiogroup" aria-label="${esc(f.name)}"><b>${esc(f.name)}</b>${[['eigen', f.alt, 'Deine Angabe'], ['datei', f.neu, 'Aus der Datei']].map(([k, t, n]) => `<label class="si-w"><input type="radio" name="si-${esc(g.id)}-${f.feld}" data-si="feld" data-id="${esc(g.id)}" data-f="${f.feld}" value="${k}" aria-label="${n}: ${esc(t)}" ${w[f.feld] === k ? 'checked' : ''}><span>${wert(t)}</span></label>`).join('')}</div>`;
  const unterschiede = () => `${frage('Was soll gelten, wo sich beides unterscheidet?')}<p class="mut">Deine Angaben sind vorgewählt. Leere Felder füllt die Datei.</p>
    <div class="knopfreihe links si-alle"><button type="button" class="b" data-si="alle" data-w="eigen">Überall meine Angaben</button><button type="button" class="b" data-si="alle" data-w="datei">Überall aus der Datei</button></div>
    ${offene().map(({ g, h, u }) => { const w = wahlVon(g, h); return `<section class="si-karte"><div class="si-kopf"><h4>${esc(I.titel(h))}</h4>${u.dazu.length ? `<small class="mut">wird ergänzt: ${esc(u.dazu.map(k => I.FELDER[k]).join(', '))}</small>` : ''}</div>
      <div class="si-spalten mut" aria-hidden="true"><span></span><span>Deine Angabe</span><span>Aus der Datei</span></div>${u.felder.map(f => feld(g, w, f)).join('')}</section>`; }).join('')}`;
  const pruefen = () => `${frage('Stimmt alles?')}${folgenHtml(I.folgen(v, H, [...Z.values()], wahlen()), 'si-folgen')}<p class="mut">${ziel.art === 'pruefung' ? 'Die Anlage ändert sich erst mit dem Abschluss des Vorgangs. ' : ''}Den Stand davor kannst du unter „Import &amp; Zentrale › Bisherige Importe“ zurückholen.</p>`;

  const ok = await dialog('Steuerungen aus der Datei übernehmen', '<div id="si"></div>', {
    breit: true, gefahr: false, knoepfe: '<button type="button" class="b" data-si="zurueck"></button><button class="b primaer" value="ok"></button>',
    beiOk: d => { if (nr === 2) { ziel.uebernehmen(hol(ziel.id), [...Z.values()], wahlen()); return true; } nr += nr === 0 && !offene().length ? 2 : 1; d._zeichne(true); return false; }
  }, d => {
    const si = d.querySelector('#si'), rolle = d.querySelector('.dlg-inhalt');
    d._zeichne = (neu, fokus) => { const y = rolle.scrollTop; si.innerHTML = leiste() + [zuordnen, unterschiede, pruefen][nr]();
      d.querySelector('[data-si="zurueck"]').textContent = nr ? 'Zurück' : 'Abbrechen'; d.querySelector('footer .primaer').textContent = nr === 2 ? 'Übernehmen' : 'Weiter';
      if (neu) { rolle.scrollTop = 0; si.querySelector('.nd-frage').focus({ preventScroll: true }); } else { rolle.scrollTop = y; if (fokus) si.querySelector(fokus)?.focus({ preventScroll: true }); } };
    d._zeichne(true);
    d.addEventListener('change', e => { const t = e.target;
      if (t.dataset.si === 'ziel') { const [wahl, ...x] = t.value.split(':'); Z.set(t.dataset.id, { vid: t.dataset.id, wahl, ...(wahl === 'zu' ? { ziel: x.join(':') } : {}) }); d._zeichne(false, `[data-si="ziel"][data-id="${CSS.escape(t.dataset.id)}"]`); }
      else if (t.dataset.si === 'feld') W[t.dataset.id].wahl[t.dataset.f] = t.value; });
    d.addEventListener('click', e => { const b = e.target.closest('button[data-si]'); if (!b) return;
      if (b.dataset.si === 'zurueck') { if (!nr) return d._fertig(null); nr -= nr === 2 && !offene().length ? 2 : 1; d._zeichne(true); }
      if (b.dataset.si === 'alle') { for (const { g, h, u } of offene()) for (const f of u.felder) wahlVon(g, h)[f.feld] = b.dataset.w; $$('input[data-si="feld"]', si).forEach(i => { i.checked = i.value === b.dataset.w; }); } });
  });
  return !!ok;
}
