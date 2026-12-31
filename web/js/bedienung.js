// BMA Servicebuch – Bedienhilfen (Liste 13.12.2026, F1): überall dieselben Tasten und derselbe Umschalt-Klick.
// Der obere Teil ist reine Logik ohne Imports (tests/liste1312_test.mjs); die Oberfläche hängt sich nur im Browser ein.
// Regel: Tasten wirken nie, solange ein Eingabefeld den Fokus hat (außer Esc und Strg + Enter).

/** Bereich für den Umschalt-Klick: alle Kennungen von „von“ bis „bis“ in der Reihenfolge der Liste; unbekannter Anfang → nur das Ziel */
export function bereichVonBis(ids, von, bis) {
  const j = ids.indexOf(bis); if (j < 0) return [];
  const i = ids.indexOf(von); if (i < 0) return [bis];
  return ids.slice(Math.min(i, j), Math.max(i, j) + 1);
}
/** Tasten der Ansicht. ansicht: { matrix, plan, bsb, liste, tabelle } → [{ taste, text }] */
export function tasten(ansicht = {}) {
  const T = [{ taste: '?', text: 'diese Liste der Tasten zeigen' }, { taste: '/', text: 'in das Such- bzw. Filterfeld der Ansicht springen' },
    { taste: 'Esc', text: 'Menü oder Fenster schließen, Auswahl aufheben' }, { taste: 'Strg + Enter', text: 'Fenster speichern' }, { taste: 'Tab', text: 'von Feld zu Feld' }];
  if (ansicht.matrix) T.push({ taste: 'Pfeiltasten', text: 'in der Melder-Matrix von Melder zu Melder' }, { taste: 'Enter / Leertaste', text: 'wie ein Klick auf den Melder' },
    { taste: 'Umschalt + Klick', text: 'alle Melder vom zuletzt angeklickten bis zu diesem auf dessen Stand (geprüft oder offen)' }, { taste: 'Menütaste / Umschalt + F10', text: 'Menü des Melders oder der Gruppe' });
  if (ansicht.liste) T.push({ taste: 'Umschalt + Klick', text: 'einen Bereich von Häkchen wählen' }, { taste: 'Strg + A', text: 'alle Zeilen der Liste wählen' }, { taste: 'Entf', text: 'die Auswahl entfernen (mit Rückfrage)' });
  if (ansicht.tabelle) T.push({ taste: '↑ / ↓', text: 'in Tabellen mit Eingabefeldern in die Zeile darüber bzw. darunter' });
  if (ansicht.plan) T.push({ taste: '＋ / − / 0', text: 'Plan vergrößern, verkleinern, einpassen' }, { taste: 'Pfeiltasten', text: 'Ausschnitt des Plans verschieben' }, { taste: 'M', text: '„Marker setzen“ ein- oder ausschalten' }, { taste: 'Entf / Rücktaste', text: 'den gewählten bzw. zuletzt angetippten Marker entfernen (mit Rückfrage)' });
  if (ansicht.bsb) T.push({ taste: '＋ / − / 0', text: 'Blockschaltbild vergrößern, verkleinern, einpassen' }, { taste: 'Pfeiltasten', text: 'Ausschnitt des Blockschaltbilds verschieben' },
    { taste: 'Pfeiltasten', text: 'gewähltes Gerät im Blockschaltbild um ein Rasterfeld verschieben' }, { taste: 'Umschalt + Pfeiltasten', text: 'gewähltes Gerät um fünf Rasterfelder verschieben' }, { taste: 'Strg + Pfeiltasten', text: 'zum nächsten Gerät in Pfeilrichtung wechseln (Tab verlässt die Zeichnung)' }, { taste: 'Pos1', text: 'gewähltes Gerät wieder automatisch setzen' });   // P5.3: Gerät gewählt mit Klick oder Tab
  const gesehen = new Set(); return T.filter(t => { const k = t.taste + '|' + t.text; if (gesehen.has(k)) return false; gesehen.add(k); return true; });
}

/** Befunde Teil E vom 18.12.2026 (E4): Rollposition je Verlaufseintrag. Eine neu geöffnete Seite beginnt oben; „zurück“ und „vor“ landen an der
 *  Stelle, an der man die Seite verlassen hat. wechsel(kennung): kennung aus history.state, '' = neuer Eintrag → { kennung, y, neu } */
export function rollMerker() {
  const pos = new Map(); let akt = '', n = 0;
  return { merke(y) { if (akt) pos.set(akt, y); },
    wechsel(kennung = '', jetzt = Date.now()) {
      if (kennung) { akt = String(kennung); return { kennung: akt, y: pos.get(akt) || 0, neu: false }; }
      akt = jetzt.toString(36) + '-' + (++n); return { kennung: akt, y: 0, neu: true };
    } };
}
/** Ruht die Seite? (30.12.2026) Ein Abgleich darf sie nicht unter dem Finger neu zeichnen – das bremst das Wischen und setzt die Seite zurück.
 *  warten(jetzt): ms bis zum Zeichnen, 0 = ruhig. Bewegt gilt sie bis „nachlauf“ ms nach dem Loslassen bzw. der letzten Rollbewegung (Ausrollen).
 *  Verschwindet das berührte Element, meldet der Browser das Loslassen nicht: nach „haenger“ ms ohne Berührungsereignis zählt der Finger nicht mehr.
 *  hand(): Zähler der Eingriffe des Benutzers – hat er sich geändert, gilt eine vorher gemerkte Stelle nicht mehr */
export function ruheMerker(nachlauf = 500, haenger = 15000) {
  let unten = false, beruehrt = -Infinity, letzte = -Infinity, n = 0;
  return { finger(zahl, jetzt) { unten = zahl > 0; beruehrt = letzte = jetzt; if (unten) n++; },
    bewegt(jetzt) { letzte = jetzt; }, eingriff() { n++; }, hand: () => n,
    warten(jetzt) { if (unten && jetzt - beruehrt < haenger) return nachlauf; return Math.max(0, letzte + nachlauf - jetzt); } };
}
/** Lastenheft 16.12.2026 (1.1, kein Springen): Schlüssel, unter dem ein Element vor dem Neuzeichnen gemerkt und danach wiedergefunden wird.
 *  Vorrang: id → data-roll/data-auf → data-a mit sortierten übrigen data-* → Klasse#Index → Text der summary; nichts davon → '' */
export function zustandSchluessel({ id, roll, auf, a, data = {}, klasse, index, summary } = {}) {
  if (id) return 'id:' + id;
  if (roll) return 'roll:' + roll;
  if (auf) return 'auf:' + auf;
  if (a) return ['a:' + a, ...Object.keys(data || {}).filter(k => k !== 'a').sort().map(k => k + '=' + data[k])].join('|');
  if (klasse) return 'k:' + klasse + '#' + (index ?? 0);
  const s = String(summary ?? '').trim(); return s ? 's:' + s : '';
}
/** Lastenheft 16.12.2026 (1.2): Dialog mit Gefahr? Wahr, wenn der OK-Text mit Löschen/Entfernen/Verwerfen/Zurücksetzen/Abbrechen beginnt
 *  oder der OK-Knopf die Klasse „gefahr“ trägt. Dann liegt der Fokus auf „Abbrechen“, Enter löst nichts aus, Strg+Enter bestätigt. */
export function gefahrErkannt(okText, klasse = '') {
  const t = String(okText ?? '').trim().toLowerCase();
  return /^(löschen|entfernen|verwerfen|zurücksetzen|abbrechen)/.test(t) || /(^|\s)gefahr(\s|$)/.test(String(klasse || ''));
}
/** Lastenheft 16.12.2026 (1.3): Klick in eine Zeile mit data-zeile öffnet sie – außer der Pfad vom Ziel bis zur Zeile enthält ein eigenes Bedienelement */
const EIGENE = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY']);
export function zeilenKlickErlaubt(pfadTags, pfadHatDataA) {
  return !pfadHatDataA && !(pfadTags || []).some(x => EIGENE.has(String(x).toUpperCase()));
}
/** Vorgabe 19.12.2026: Ein Klick auf einen Block (Zeile, Karte) öffnet den Eintrag selbst – nicht dessen Bearbeiten-Dialog. Hat der Eintrag eine
 *  eigene Seite, ist das ihre Adresse; sonst '' (dann öffnet der Klick wie bisher den Dialog, z. B. Netzteil oder Ansprechpartner).
 *  aktion = data-a des Bearbeiten-Knopfs der Zeile, id = dessen data-id. „Bearbeiten“ bleibt der Knopf. */
const EIGENE_SEITE = { auftragBearb: 'auftrag', kundeBearb: 'kunde', objektBearb: 'objekt', anlageBearb: 'anlage' };
export function zeilenSeite(aktion = '', id = '') {
  const s = EIGENE_SEITE[aktion];
  return s && id ? `#/${s}/${id}` : '';
}
if (typeof document !== 'undefined') {
  const q = s => document.querySelector(s), qq = (s, w = document) => [...w.querySelectorAll(s)];
  const sichtbar = e => !!e && e.offsetParent !== null && !e.disabled;
  const imFeld = e => !!e?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  const ansicht = () => ({ matrix: !!q('.melder-matrix .mz'), plan: !!q('#pl-flaeche'), bsb: !!q('#bsb-svg'), liste: !!q('#pl-geraete tbody input[type=checkbox], #mg-auswahl'), tabelle: !!q('table.mt-tab, table.dk-tab, table.tn-tab') });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function hilfe() {
    q('#tastenhilfe')?.remove();
    const d = document.createElement('dialog'); d.id = 'tastenhilfe'; d.className = 'tastenhilfe'; d.setAttribute('aria-label', 'Tasten in dieser Ansicht');
    d.innerHTML = `<form method="dialog"><h2>Tasten in dieser Ansicht</h2><table class="liste eng breit"><tbody>${tasten(ansicht()).map(t => `<tr><td><kbd>${esc(t.taste)}</kbd></td><td>${esc(t.text)}</td></tr>`).join('')}</tbody></table><p class="mut klein">Die Tasten wirken nicht, solange ein Eingabefeld den Fokus hat (außer Esc und Strg + Enter).</p><p class="knopfreihe"><button class="b primaer">Schließen</button></p></form>`;
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
  }
  const klick = s => { const b = qq(s).find(sichtbar); if (b) { b.click(); return true; } return false; };
  /** Matrix: Fokus von Melder zu Melder */
  function matrixGehen(z, taste) {
    const zeile = z.closest('.mzeile'), nr = +z.dataset.k.split('/')[1], Z = qq('.mz[data-k]', zeile).filter(sichtbar), i = Z.indexOf(z);
    if (taste === 'ArrowLeft' || taste === 'ArrowRight') { (Z[i + (taste === 'ArrowLeft' ? -1 : 1)] || z).focus(); return; }
    const R = qq(':scope > .mzeile', zeile.parentElement).filter(r => !r.hidden); let j = R.indexOf(zeile) + (taste === 'ArrowUp' ? -1 : 1);
    for (; j >= 0 && j < R.length; j += taste === 'ArrowUp' ? -1 : 1) { const K = qq('.mz[data-k]', R[j]).filter(sichtbar); if (!K.length) continue; (K.find(k => +k.dataset.k.split('/')[1] >= nr) || K.at(-1)).focus(); return; }
  }
  /** Tabellen mit Eingabefeldern: ↑ / ↓ in dieselbe Spalte der Nachbarzeile */
  function tabelleGehen(el, taste) {
    const td = el.closest('td, th'), tr = td?.parentElement, t = el.closest('table.mt-tab, table.dk-tab, table.tn-tab'); if (!t || !tr || el.type === 'number' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return false;
    const R = qq('tr', t), c = [...tr.children].indexOf(td); let j = R.indexOf(tr) + (taste === 'ArrowUp' ? -1 : 1);
    for (; j >= 0 && j < R.length; j += taste === 'ArrowUp' ? -1 : 1) { const f = R[j].children[c]?.querySelector('input:not([type=checkbox]):not(:disabled)'); if (f) { f.focus(); f.select?.(); return true; } }
    return false;
  }
  document.addEventListener('keydown', e => {
    const dlg = q('dialog[open]'), feld = imFeld(e.target), k = e.key;
    if ((e.ctrlKey || e.metaKey) && k === 'Enter' && dlg && dlg.id !== 'tastenhilfe') { const b = qq('button.primaer, button[value="ok"]', dlg).find(sichtbar); if (b) { e.preventDefault(); document.activeElement?.dispatchEvent?.(new Event('change', { bubbles: true })); b.click(); } return; }
    if ((k === 'ArrowUp' || k === 'ArrowDown') && feld && !e.altKey && !e.ctrlKey && tabelleGehen(e.target, k)) { e.preventDefault(); return; }
    if (feld || e.altKey || e.metaKey) return;
    if (dlg) return;                                              // im Fenster gelten nur Esc (vom Browser) und Strg + Enter
    if (q('.kontextmenue')) return;
    const z = e.target.closest?.('.melder-matrix .mz[data-k]');
    if (z && k.startsWith('Arrow') && !e.ctrlKey) { e.preventDefault(); matrixGehen(z, k); return; }
    if (z && (k === 'ContextMenu' || (k === 'F10' && e.shiftKey))) { e.preventDefault(); const r = z.getBoundingClientRect(); z.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.bottom })); return; }
    if (e.ctrlKey && k.toLowerCase() === 'a') { const alle = qq('#pl-geraete [data-c="plGAlleWahl"], #mg-auswahl [data-c="mgAlle"]').find(sichtbar); if (alle) { e.preventDefault(); if (!alle.checked) alle.click(); } return; }
    if (e.ctrlKey) return;
    if (k === '?') { e.preventDefault(); hilfe(); return; }
    if (k === '/') { const f = qq('#mx-text, input[type=search], #mg-von').find(sichtbar); if (f) { e.preventDefault(); f.focus(); f.select?.(); } return; }
    if (k === 'Escape') { if (klick('#pl-geraete [data-a="plGKeine"], #mg-auswahl [data-a="mgKeine"]')) e.preventDefault(); return; }
    if (k === 'Delete') { if (q('#pl-flaeche')) return; if (klick('#pl-geraete [data-a="plGSelWeg"], #mg-auswahl [data-w="weg"]')) e.preventDefault(); return; }
    const plan = q('#pl-flaeche'), bsb = q('#bsb-svg'), fl = plan || bsb;
    if (!fl) return;
    const zoom = plan ? '[data-a="plZoom"]' : '[data-a="bsbZoom"]';
    if (k === '+' || k === '-' || k === '0') { if (klick(`${zoom}[data-d="${k === '+' ? 1 : k === '-' ? -1 : 0}"]`) || k === '0') e.preventDefault(); return; }
    if ((k.startsWith('Arrow') || k === 'Home') && e.target.closest?.('#bsb-svg .geraet[tabindex]')) return;   // P5.3: verschiebt das gewählte Gerät (bsbeditor.js)
    if (k.startsWith('Arrow') && !e.target.closest?.('button, a, summary')) { e.preventDefault(); const s = 80; fl.scrollBy({ left: k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, top: k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0 }); return; }
    if (plan && k.toLowerCase() === 'm') { if (klick('#pl-setzen')) e.preventDefault(); }
  });
  // Umschalt-Klick in den Melder-Matrizen der Prüfung: alle Melder vom zuletzt angeklickten bis zu diesem bekommen dessen Stand (geprüft oder offen)
  let mLetzte = null;
  const pidJetzt = () => { const h = location.hash.replace(/^#\/?/, ''); const ph = /phase-([^/?]+)/.exec(h); return ph ? ph[1] : (h.split('/')[1] || '').split('?')[0]; };
  document.addEventListener('click', async e => {
    const z = e.target.closest?.('#pr-matrix .mz[data-k], #ip-matrix .mz[data-k]'); if (!z) return;
    const mx = z.closest('.melder-matrix'), k = z.dataset.k;
    if (!e.shiftKey || !mLetzte || mLetzte.mx !== mx.id || mLetzte.k === k) { mLetzte = { mx: mx.id, k }; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    const Z = qq('.mz[data-k]', mx).filter(sichtbar), von = Z.find(x => x.dataset.k === mLetzte.k), K = await import('./kern.js');
    if (!von) { mLetzte = { mx: mx.id, k }; return; }
    if (['mangel', 'np', 'pnm'].some(c => von.classList.contains(c))) { K.toast('Umschalt-Klick überträgt nur „geprüft“ oder „offen“. Mangel und „nicht möglich“ stehen im Menü der Gruppe („⋯“).'); return; }
    const stand = von.classList.contains('ok') ? 'ok' : '', P = await import('./pruefung.js'), pid = pidJetzt();
    for (const x of bereichVonBis(Z.map(y => y.dataset.k), mLetzte.k, k)) if (x !== mLetzte.k) await P.melderErgebnis(pid, x, stand);
    mLetzte = { mx: mx.id, k }; K.UI.neuZeichnen();
  }, true);
  // Umschalt-Klick in feststehenden Listen mit Häkchen (Fenster): Bereich vom zuletzt angeklickten bis zu diesem
  let letztes = null;
  document.addEventListener('click', e => {
    const c = e.target.closest?.('[data-bereich] input[type=checkbox]'); if (!c) return;
    const box = c.closest('[data-bereich]'), C = qq('input[type=checkbox]', box).filter(x => x.offsetParent !== null && !x.disabled);
    if (e.shiftKey && letztes && letztes !== c && C.includes(letztes)) for (const x of bereichVonBis(C, letztes, c)) if (x !== c && x.checked !== c.checked) { x.checked = c.checked; x.dispatchEvent(new Event('change', { bubbles: true })); }
    letztes = c;
  });
}
