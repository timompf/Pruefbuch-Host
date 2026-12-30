// BMA Servicebuch – Navigationsleiste links im Auftrag (Entwurf 2026-12-20-vorgangsnavigation-design.md). Rein, ohne Imports.
// Ersetzt Ablaufleiste, Unterreiter und Abschnittsleiste einer Phase: je Gruppe (Auftrag, Arbeiten, Phase, Schritt) eine Überschrift,
// darunter die Abschnitte; Gruppen lassen sich einklappen. Am Handy dieselbe Leiste als Schublade (Bedienung in ablaufleiste.js).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const STAND_ZEICHEN = { geplant: '○', laeuft: '●', pausiert: '◐', angefragt: '◐', fertig: '✓', revision: '↻', fehlt: '–' };
export const STAND_TEXT = { geplant: 'geplant', laeuft: 'läuft', pausiert: 'pausiert', angefragt: 'Abschluss angefragt', fertig: 'fertig', revision: 'Revision prüfen', fehlt: 'nicht verfügbar' };
/** Adresse eines Eintrags der Kette (Teil hinter #/auftrag/<id>/): Vorgang → Phase; Arbeiten → Bericht; Dokumentation → Dokumente; sonst die Schrittseite */
export const schrittZiel = s => s.stand !== 'fehlt' && s.vorgang ? `phase-${s.vorgang}` : s.art === 'arbeiten' ? 'bericht' : s.art === 'doku' ? 'dokumente' : `schritt-${s.id}`;
/** Kennung des Eintrags (data-reiter) */
export const schrittReiter = s => s.stand !== 'fehlt' && s.vorgang ? `phase-${s.vorgang}` : s.art === 'arbeiten' ? 'arbeiten' : s.art === 'doku' ? 'dokumente' : `schritt-${s.id}`;
const SYMBOL = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M12.5 9h5M12.5 12.5h5M12.5 16h3"/></svg>';
const PFEIL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const ARBEITEN = [['bericht', 'Bericht'], ['zeiten', 'Zeiten'], ['material', 'Material'], ['aufgaben', 'Aufgaben']];

/** Offene Punkte hinter einem Abschnitt: „ · 17 offen“, „ ✓“ (nichts mehr offen) oder nichts (zählt nicht) */
export const standText = o => o === null || o === undefined ? '' : o ? ` · ${o} offen` : ' ✓';

/** Zahlen der Leiste nachführen, ohne sie neu zu zeichnen; nav = #ph-abschnitte, offenVon(abschnitt) → offene Punkte oder null */
export function leisteNachfuehren(nav, offenVon) {
  for (const l of nav?.querySelectorAll('a[data-abschnitt]') || []) {
    const t = standText(offenVon(l.dataset.abschnitt)); let st = l.querySelector('.stand');
    if (!st && t) { st = document.createElement('span'); st.className = 'stand'; l.append(st); }
    if (st && st.textContent !== t) st.textContent = t;
  }
}
/** Abschnitt oben wählen (29./30.12.2026): ‹ Auswahl ›, daneben der Fortschritt – Prüfpunkte der Inbetriebnahme, Prüfschritte der Wartung.
 *  M: [[schlüssel, name, offene Punkte oder null]], ix: gewählt, basis: Adresse davor, stand: { alle, offen }, wort: „beantwortet“/„erledigt“ */
export function abschnittWahl({ M, ix, basis, id, aktion, label, stand, wort }) {
  const fertig = stand.alle - stand.offen, hier = M[ix]?.[2], pfeil = (r, z, t) => { const m = M[ix + r];
    return m ? `<a class="b pp-pfeil" href="${esc(basis)}/${esc(m[0])}" data-richtung="${r}" data-name="${esc(m[1])}" aria-label="${t}: ${esc(m[1])}">${z}</a>` : `<span class="b pp-pfeil" aria-hidden="true" data-leer>${z}</span>`; };
  return `<div class="pp-wahl">${pfeil(-1, '‹', 'Vorheriger Abschnitt')}<select id="pp-abschnitt" data-c="${esc(aktion)}" data-id="${esc(id)}" aria-label="${esc(label)}">${M.map(([k, n, o], i) => `<option value="${esc(k)}" ${i === ix ? 'selected' : ''}>${i + 1}/${M.length} ${esc(n)}${standText(o)}</option>`).join('')}</select>${pfeil(1, '›', 'Nächster Abschnitt')}
    <div class="pp-stand"><span class="pp-hier">${hierText(hier)}</span><span id="pp-text">${fertig} von ${stand.alle} ${esc(wort)}</span><progress max="${stand.alle || 1}" value="${fertig}" aria-labelledby="pp-text"></progress></div></div>`;
}
/** Am Handy schneidet die Auswahl lange Namen ab, zuerst die Zahl am Ende: Sie steht dort zusätzlich darunter */
const hierText = o => o > 0 ? `Hier ${o} offen · ` : '';
/** Mit der Tastatur gewählt: Der Fokus bleibt nach dem Seitenwechsel auf der Auswahl (sonst beginnt er am Inhalt und jeder weitere Schritt braucht den Weg zurück).
 *  Mit Maus oder Finger gewählt nicht: Eine Auswahl im Fokus hält das Nachladen fremder Änderungen und die Tasten „‹ ›“ an */
let perTaste = false;
export const wahlGetroffen = el => { perTaste = el.matches(':focus-visible'); };
export const wahlFokus = el => { if (perTaste) el.querySelector('#pp-abschnitt')?.focus({ preventScroll: true }); perTaste = false; };
/** Auswahl und Fortschritt nachführen, ohne sie neu zu zeichnen; w = .pp-wahl */
export function wahlNachfuehren(w, offenVon, stand, wort) {
  if (!w) return;
  for (const o of w.querySelectorAll('option')) { const t = o.textContent.replace(/( · \d+ offen| ✓)?$/, standText(offenVon(o.value))); if (o.textContent !== t) o.textContent = t; }
  w.querySelector('.pp-hier').textContent = hierText(offenVon(w.querySelector('select').value));
  const n = stand.alle - stand.offen, b = w.querySelector('progress');
  w.querySelector('#pp-text').textContent = `${n} von ${stand.alle} ${wort}`; b.max = stand.alle || 1; b.value = n;
}

/** Gruppen der Leiste.
 *  kette: Einträge der Auftragskette { id, art, name, stand, vorgang }; aktiv: geöffnete Gruppe ('uebersicht', 'arbeiten', 'phase-<id>', 'schritt-<id>', 'dokumente');
 *  abschnitt: geöffneter Abschnitt der Phase; reiter: geöffneter Reiter in Auftrag/Arbeiten; abschnitteVon(vorgangId) → { haupt, mehr }; offenVon(vorgangId, abschnitt) → offene Punkte oder null;
 *  letzterVon(vorgangId, abschnitt) → [schlüssel, name] des letzten Schritts, wenn der Abschnitt selbst mehrere hat: dorthin führt das Blättern rückwärts;
 *  namen: Abschnittsnamen; hatDoku: Kette hat den Schritt „Dokumentation“; einzel: interner Auftrag mit einem Vorgang; mitAnlagen: mehrere Anlagen → Abschnitt „Je Anlage“; notizen: Anzahl am Punkt „Notizen“ (steht beim Auftrag, nicht in den Schritten; Auftraggeber 29.12.2026); anhaenge: Anzahl am Punkt „Anhänge“ (30.12.2026).
 *  anlagen: [{ id, name, kurz, fremd, fehlt }] in der Reihenfolge des Auftrags: Bei mehreren stehen die Schritte je Anlage zusammen (Auftraggeber 30.12.2026), davor und danach, was für den ganzen Auftrag gilt.
 *  → [{ key, name, href, stand, art, zeichen, aktiv, liste, abschnitte: [{ k, name, href, neben, aktiv, attr, offen }] }] */
export function gruppen({ auId = '', kette = [], aktiv = '', abschnitt = '', reiter = '', abschnitteVon = () => null, offenVon = () => null, letzterVon = () => null, namen = {}, hatDoku = false, einzel = false, mitAnlagen = false, notizen = 0, anhaenge = 0, anlagen = [] } = {}) {
  const basis = `#/auftrag/${auId}`, G = [];
  const leiste = (key, name, href, L, attr, extra = {}) => {
    const an = key === aktiv;
    return { key, name, href, stand: '', art: '', zeichen: '', aktiv: an, liste: an && attr === 'reiter' ? 'au-reiter' : '', ...extra,
      abschnitte: L.map(([k, n, neben]) => ({ k, name: n, href: k === 'uebersicht' && !einzel ? basis : `${basis}/${k}`, neben: !!neben, aktiv: an && k === (reiter || L[0][0]), attr, offen: null, zahl: { notizen, anhaenge }[k] || 0 })) };
  };
  const mehrere = !einzel && anlagen.length > 1, jeAnlage = s => !!s.anlage && anlagen.some(a => a.id === s.anlage);
  const auftrag = () => leiste('uebersicht', 'Auftrag', basis, einzel ? [['uebersicht', 'Auftragsdaten'], ['notizen', 'Notizen'], ['anhaenge', 'Anhänge'], ['dokumente', 'Dokumente'], ['termine', 'Termine']]
    : [['uebersicht', 'Übersicht'], ['notizen', 'Notizen'], ['anhaenge', 'Anhänge'], ...(hatDoku ? [] : [['dokumente', 'Dokumente']]), ['plaene', 'Pläne'], ['termine', 'Termine']], 'reiter');
  const arbeiten = s => leiste('arbeiten', s?.name || 'Arbeiten', `${basis}/bericht`, mitAnlagen ? [...ARBEITEN, ['anlagen', 'Je Anlage']] : ARBEITEN, 'reiter', s ? { stand: s.stand, art: s.art, zeichen: STAND_ZEICHEN[s.stand] || '○' } : {});
  const schritt = s => {
    const key = schrittReiter(s), z = { stand: s.stand, art: s.art, zeichen: STAND_ZEICHEN[s.stand] || '○', ...(s.abgebrochen ? { abgebrochen: true } : {}), ...(mehrere && jeAnlage(s) ? { anlage: s.anlage, ort: anlagen.find(a => a.id === s.anlage).name } : {}) };
    if (s.art === 'arbeiten') return arbeiten(s);
    const T = s.stand !== 'fehlt' && s.vorgang ? abschnitteVon(s.vorgang) : null, an = key === aktiv;
    if (!T) return { key, name: s.name, href: `${basis}/${schrittZiel(s)}`, aktiv: an, liste: '', abschnitte: [], ...z };
    const L = [...T.haupt.map(k => [k, false]), ...T.mehr.map(k => [k, true])];
    return { key, name: s.name, href: `${basis}/${key}`, aktiv: an, liste: an ? 'ph-abschnitte' : '', ...z,
      abschnitte: L.map(([k, neben]) => ({ k, name: namen[k] || k, href: `${basis}/${key}/${k}`, neben, aktiv: an && k === (abschnitt || L[0][0]), attr: 'abschnitt', offen: offenVon(s.vorgang, k) ?? null, letzter: letzterVon(s.vorgang, k) })) };
  };
  if (einzel) {
    const ph = kette.find(s => s.vorgang && s.stand !== 'fehlt');
    if (ph) G.push(schritt(ph));
    G.push(auftrag(), arbeiten(kette.find(s => s.art === 'arbeiten')));
    return G;
  }
  G.push(auftrag());
  if (!mehrere) { for (const s of kette) G.push(schritt(s)); return G; }
  const ganz = kette.filter(s => !jeAnlage(s)), ende = s => s.art === 'doku' || s.art === 'abschluss';
  for (const s of [...ganz.filter(s => !ende(s)), ...anlagen.flatMap(a => kette.filter(s => s.anlage === a.id)), ...ganz.filter(ende)]) G.push(schritt(s));
  return G;
}
/** Blöcke der Leiste: [{ anlage | null (ganzer Auftrag), gruppen, fertig, alle }]; jede Anlage hat einen, auch ohne Schritt */
export function bloecke(G, anlagen = []) {
  if (anlagen.length < 2) return [{ anlage: null, gruppen: G, fertig: 0, alle: 0 }];
  const block = (anlage, L) => { const Z = L.filter(g => !g.abgebrochen); return { anlage, gruppen: L, fertig: Z.filter(g => g.stand === 'fertig').length, alle: Z.length }; };      // abgebrochene Schritte zählen nicht
  const ende = G.findIndex(g => g.art === 'doku' || g.art === 'abschluss'), z = ende < 0 ? G.length : ende;
  return [block(null, G.slice(0, z).filter(g => !g.anlage)), ...anlagen.map(a => block(a, G.filter(g => g.anlage === a.id))), block(null, G.slice(z).filter(g => !g.anlage))].filter(b => b.anlage || b.gruppen.length);
}
/** Block einer Anlage aufgeklappt? Gemerktes gewinnt; sonst bis drei Anlagen alle, ab vier nur die mit dem geöffneten oder einem begonnenen Schritt */
export const blockOffen = (b, merk = {}, anzahl = 0) => typeof merk?.['anl-' + b.anlage.id] === 'boolean' ? merk['anl-' + b.anlage.id] : anzahl <= 3 || b.gruppen.some(g => g.aktiv || g.stand === 'laeuft' || g.stand === 'pausiert');
/** Adressen in Blätter-Reihenfolge (Wischen, „‹ ›“): Abschnitte jeder Gruppe, Gruppen ohne Abschnitte als ein Eintrag */
export const reihenfolge = G => G.flatMap(g => g.abschnitte.length ? g.abschnitte.map(a => a.href) : [g.href]);
/** Aufgeklappt? Gemerkter Zustand des Geräts, sonst nur die geöffnete Gruppe */
export const offen = (g, merk = {}) => typeof merk?.[g.key] === 'boolean' ? merk[g.key] : !!g.aktiv;
/** Kopfzeile am Handy: geöffnete Gruppe und Abschnitt */
export function kopf(G) {
  const g = G.find(x => x.aktiv); if (!g) return { gruppe: '', abschnitt: '', zeichen: '', stand: '' };
  return { gruppe: g.name, abschnitt: g.abschnitte.find(a => a.aktiv)?.name || '', zeichen: g.zeichen || '', stand: g.stand || '', ...(g.ort ? { ort: g.ort } : {}) };
}
/** Handy: Zeile „wo bin ich – Abschnitte ›“, öffnet die Navigation (nav = Kennung) als Schublade; auch für die Einstellungen (21.12.2026) */
export const handyZeile = ({ klein = '', zusatz = '', gross = '', zeichen = '', stand = '', wort = 'Abschnitte', nav = 'au-ablauf', umbruch = false }) =>
  `<div class="an-handy" id="an-handy"><button type="button" class="an-auf" data-a="navAuf" aria-controls="${esc(nav)}" aria-expanded="false">`
    + `<span class="an-symbol" aria-hidden="true">${SYMBOL}</span>`
    + `<span class="an-wo${umbruch ? ' umbruch' : ''}"><small${stand ? ` data-stand="${esc(stand)}"` : ''}>${zeichen ? `<span class="al-z" aria-hidden="true">${esc(zeichen)}</span> ` : ''}${esc(klein)}${zusatz ? `<span class="an-auftrag"> · ${esc(zusatz)}</span>` : ''}</small> <b>${esc(gross)}</b></span> `
    + `<span class="an-mehr">${esc(wort)} ${PFEIL}</span></button></div>`
    + `<div class="an-schleier" data-a="navZu" hidden></div>`;
/** HTML der Leiste. merk: gemerkter Klappzustand; neu: „＋ Schritt anlegen“ */
export function html({ gruppen: G = [], merk = {}, neu = false, auId = '', anlagen = [], nummer = '' } = {}) {      // nummer: „Auftrag 2026-0815“, steht am Handy neben dem Namen des Schritts
  const k = kopf(G);
  const gruppe = g => {
    const i = G.indexOf(g);
    const auf = offen(g, merk), mit = g.abschnitte.length > 0, lid = g.liste || `an-ab-${i}`;
    const blatt = !mit && g.aktiv, titel = g.stand ? `${g.name}${g.ort ? `, ${g.ort}` : ''} – ${STAND_TEXT[g.stand] || g.stand}` : g.name;
    const kopfLink = `<a href="${esc(g.href)}" data-reiter="${esc(g.key)}" class="an-name${g.aktiv ? ' aktiv' : ''}"${g.stand ? ` data-stand="${esc(g.stand)}" data-art="${esc(g.art)}"` : ''}${mit ? '' : ' data-lin="1"'}${blatt ? ' aria-current="page"' : ''} title="${esc(titel)}"${g.stand ? ` aria-label="${esc(titel)}"` : ''}>`
      + `${g.zeichen ? `<span class="al-z" aria-hidden="true">${esc(g.zeichen)}</span>` : ''}<span class="al-name">${esc(g.name)}</span></a>`;
    const pf = mit ? `<button type="button" class="an-pf" data-a="navKlappen" data-gruppe="${esc(g.key)}" aria-expanded="${auf}" aria-controls="${esc(lid)}" aria-label="${esc(g.name)} ${auf ? 'einklappen' : 'aufklappen'}">${auf ? '▾' : '▸'}</button>` : '<span class="an-pf leer" aria-hidden="true"></span>';
    let trenner = false;
    const ab = mit ? `<div class="an-abschnitte" id="${esc(lid)}"${auf ? '' : ' hidden'}>${g.abschnitte.map(a => {
      const tr = a.neben && !trenner ? (trenner = true, '<hr class="an-trenner">') : '';
      return `${tr}<a href="${esc(a.href)}" data-${a.attr === 'abschnitt' ? 'abschnitt' : 'reiter'}="${esc(a.k)}" data-lin="1" class="${[a.aktiv ? 'aktiv' : '', a.neben ? 'neben' : ''].filter(Boolean).join(' ')}"${a.aktiv ? ' aria-current="page"' : ''}${a.letzter ? ` data-letzter="${esc(a.letzter[0])}" data-letzter-name="${esc(a.letzter[1])}"` : ''}>${esc(a.name)}${a.zahl ? ` <span class="nz-zahl">${esc(a.zahl)}</span>` : ''}${standText(a.offen) ? `<span class="stand">${esc(standText(a.offen))}</span>` : ''}</a>`;
    }).join('')}</div>` : '';
    return `<div class="an-gruppe${g.aktiv ? ' hier' : ''}" data-gruppe="${esc(g.key)}"><div class="an-kopf">${pf}${kopfLink}</div>${ab}</div>`;
  };
  const anlage = b => {      // Kopf klappt den Block, „＋“ legt an dieser Anlage einen Schritt an
    const a = b.anlage, auf = blockOffen(b, merk, anlagen.length), lid = `an-anl-${esc(a.id)}`, hier = b.gruppen.some(g => g.aktiv);
    return `<div role="group" class="an-anlage${hier ? ' hier' : ''}" data-anlage="${esc(a.id)}" data-kurz="${esc(a.kurz || a.name)}" aria-label="${esc(`Anlage ${a.name}`)}"><div class="an-akopf"><button type="button" class="an-anl" data-a="navAnlage" aria-expanded="${auf}" aria-controls="${lid}" title="${esc(a.name)}"><span class="an-apf" aria-hidden="true">${PFEIL}</span><span class="an-aname">${esc(a.name)}${a.fremd ? '<small>nicht im Auftrag</small>' : ''}${b.alle ? ` <small${b.fertig === b.alle ? ' class="fertig"' : ''}>${b.fertig === b.alle ? '✓ ' : ''}${b.fertig} von ${b.alle} fertig</small>` : ''}</span></button>`
      + `${neu && !a.fremd && !a.fehlt ? `<button type="button" class="an-plus" data-a="auVorgang" data-au="${esc(auId)}" data-anlage="${esc(a.id)}" aria-label="${esc(`Schritt anlegen: ${a.name}`)}" title="Schritt an dieser Anlage anlegen">＋</button>` : ''}</div>`
      + `<div class="an-schritte" id="${lid}"${auf ? '' : ' hidden'}>${b.gruppen.map(gruppe).join('') || '<p class="an-leer">Noch kein Schritt</p>'}</div></div>`;
  };
  const teile = bloecke(G, anlagen).map(b => b.anlage ? anlage(b) : b.gruppen.map(gruppe).join('')).join('');
  // Handy (Rückmeldung 20.12.2026): die ganze Zeile ist der Knopf – Symbol „Seitenleiste“ (kein zweites ☰ neben dem Hauptmenü), wo man ist, Pfeil
  return handyZeile({ klein: k.ort ? [k.abschnitt && k.gruppe, k.ort].filter(Boolean).join(' · ') : k.abschnitt ? k.gruppe : nummer || 'Auftrag', zusatz: k.abschnitt || k.ort ? nummer : '', umbruch: !!k.ort, gross: k.abschnitt || k.gruppe, zeichen: k.zeichen, stand: k.stand })
    + `<nav class="auftragsnav" id="au-ablauf" aria-label="Navigation im Auftrag" data-au="${esc(auId)}">${teile}`
    + `${neu ? `<button type="button" class="an-neu" id="al-neu" data-a="auVorgang" data-au="${esc(auId)}" aria-label="Schritt anlegen" title="Schritt anlegen (Inbetriebnahme, Sachverständigenabnahme, Unterweisung …)">＋ Schritt anlegen</button>` : ''}</nav>`;
}
