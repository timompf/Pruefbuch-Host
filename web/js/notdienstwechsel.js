// BMA Servicebuch – Notdienst wechseln (27.12.2026): Tauschen, Abgeben, Übernehmen und Vertretung als geführter Dialog, eine Frage je Schritt.
// Seite: notdienstseite.js, Rechenregeln: notdienst.js (Tage antippen: tagKlick), Prüfung am Server: notdiensttausch_pruefen.
import { UI, esc, dialog, toast, optMarke } from './kern.js';
import { speichere } from './speicher.js';
import * as F from './fach.js';
import * as N from './notdienst.js';
import { stand, ich, jetzt, kannZusagen, ohneZusage } from './notdiensthinweise.js';

const TITEL = { tausch: 'Notdienst tauschen', abgeben: 'Notdienst abgeben', uebernehmen: 'Notdienst übernehmen', vertretung: 'Vertretung eintragen' };
const ERST = 6;      // so viele Dienste stehen zuerst zur Wahl, der Rest auf Knopfdruck

/** art: tausch | abgeben | uebernehmen | vertretung; s = wirksamer Dienst, von dem aus der Wechsel beginnt */
export async function wechselDialog(art, s) {
  if (!s) return;
  await Promise.race([UI.technikerFrisch?.(0), new Promise(r => setTimeout(r, 1500))]);
  const ST = stand(), m = ich(), z = jetzt(); s = ST.W.find(x => x.von === s.von && x.person === s.person && x.dienst === s.dienst) || s;      // dasselbe Objekt wie in den Listen
  const direkt = art === 'vertretung', kommend = ST.W.filter(x => x.bis > z), recht = F.darfVerw('notdienst');
  const waehlbar = id => recht || kannZusagen(id);      // Wer Notdienste vergibt, trägt den Wechsel für einen Kollegen ohne Konto selbst ein
  const grenzen = x => N.grenzen(x, ST.E).filter(g => direkt || g > z), brauchbar = x => grenzen(x).length > 1, ganz = x => { const G = grenzen(x); return { s: x, von: G[0], bis: G.at(-1), tage: false }; };
  const zeit = (von, bis) => esc(N.spanne(von, bis, ST.E)), vollText = x => { const g = ganz(x); return zeit(g.von, g.bis); };
  if (!brauchbar(s)) { toast('Der Dienst endet vor der nächsten Übergabe und lässt sich nicht mehr wechseln.', 'fehler'); return; }
  const meine = kommend.filter(x => x.person === m && brauchbar(x)), andere = kommend.filter(x => x.person !== m && brauchbar(x));
  if (art === 'tausch' && !meine.length) { toast('Du hast keinen eigenen Dienst zum Tauschen. Du kannst den Dienst übernehmen.', 'fehler'); return; }
  if (art !== 'abgeben' && !direkt && s.person !== m && !waehlbar(s.person)) { toast(`${s.name} kann nicht zusagen (${ohneZusage(s.person)}). Den Wechsel trägt ein, wer Notdienste vergibt.`, 'fehler'); return; }
  const leser = new Set((F.technikerKonten() || []).filter(k => k.rolle === 'Benutzer').map(k => k.id));      // reine Leser übernehmen keine Dienste
  const techniker = F.technikerListe().filter(t => !leser.has(t.konto)).map(t => [t.konto || t.person, t.name]).map(([id, n]) => [ST.K(id), n]).filter(([id], i, L) => id !== (direkt ? s.person : m) && L.findIndex(t => t[0] === id) === i)
    .sort((a, b) => waehlbar(b[0]) - waehlbar(a[0]));

  const eigen = s.person === m, X = { mein: null, dein: null, partner: '', nachricht: '', nur: '', alle: { mein: false, dein: false } };
  if (art === 'uebernehmen' || (art === 'tausch' && !eigen)) { X.dein = ganz(s); X.partner = X.nur = s.person; }      // vom Dienst des Kollegen aus: zuerst nur dessen Dienste zeigen
  else X.mein = ganz(s);
  if (art === 'tausch' && !eigen && meine.length === 1) X.mein = ganz(meine[0]);
  const SCHRITTE = { tausch: [['mein', 'Dein Dienst'], ['dein', 'Dienst des Kollegen'], ['fertig', 'Prüfen']], abgeben: [['mein', 'Dein Dienst'], ['partner', 'Kollege'], ['fertig', 'Prüfen']],
    uebernehmen: [['dein', 'Zeitraum'], ['fertig', 'Prüfen']], vertretung: [['mein', 'Zeitraum'], ['partner', 'Vertretung'], ['fertig', 'Prüfen']] }[art];
  let nr = 0;
  const sofort = () => direkt || (!!X.partner && recht && !kannZusagen(X.partner));      // gilt ohne Zusage
  const ab = direkt ? s.person : m, abName = ST.name(ab), partnerName = () => techniker.find(t => t[0] === X.partner)?.[1] || ST.name(X.partner);
  const teile = () => [X.mein && { von: X.mein.von, bis: X.mein.bis, ab, an: X.partner }, X.dein && { von: X.dein.von, bis: X.dein.bis, ab: X.partner, an: ab }].filter(Boolean);

  // ---------- Bausteine
  const leiste = () => `<ol class="nd-schritte" aria-label="Schritte">${SCHRITTE.map(([, t], i) => `<li class="${i < nr ? 'fertig' : i === nr ? 'aktiv' : ''}"${i === nr ? ' aria-current="step"' : ''}><span class="nr" aria-hidden="true">${i < nr ? '✓' : i + 1}</span> <span>${t}</span></li>`).join('')}</ol>`;
  const frage = (t, zusatz = '') => `<h3 class="nd-frage" tabindex="-1">${t}</h3>${zusatz}`;
  const ohneKonto = id => kannZusagen(id) ? '' : `<br><small class="mut">${ohneZusage(id)}, kann nicht zusagen</small>`;
  const OHNE = '<p class="mut">Kann ein Kollege nicht selbst zusagen, trägt den Wechsel ein, wer Notdienste vergibt.</p>';
  /** Umfang des gewählten Dienstes: ganz oder einzelne Tage zum Antippen */
  const umfang = (k, T) => { const G = grenzen(T.s), D = N.tageVon(G); if (D.length < 2) return '';
    return `<div class="nd-umfang"><div class="nd-ganz" role="group" aria-label="Umfang"><button type="button" class="b" data-w="ganz" data-k="${k}" aria-pressed="${!T.tage}">Ganzer Dienst</button><button type="button" class="b" data-w="tage" data-k="${k}" aria-pressed="${T.tage}">Einzelne Tage</button></div>
      ${T.tage ? `<div class="nd-tage" role="group" aria-label="Tage">${D.map((d, i) => `<button type="button" class="b" data-w="tag" data-k="${k}" data-i="${i}" aria-pressed="${!!T.von && d.bis > T.von && d.von < T.bis}">${esc(d.text)}</button>`).join('')}</div>
        <p class="nd-auswahl" aria-live="polite">${T.von ? `Gewählt: <b>${zeit(T.von, T.bis)}</b><br><small class="mut">Übergabe am ${N.tag(T.bis)}</small>` : 'Tippe die Tage an, um die es geht.'}</p>
        ${T.von ? `<details class="nd-genau" ${T.genau ? 'open' : ''}><summary>Andere Uhrzeit für die Übergabe</summary><div class="raster">${['von', 'bis'].map(e => `<label class="feld"><span>${e}</span><input type="datetime-local" data-w="uhr" data-k="${k}" data-e="${e}" value="${T[e]}" min="${G[0]}" max="${G.at(-1)}"></label>`).join('')}</div></details>` : ''}` : ''}</div>`; };
  const dienste = (k, L) => { const T = X[k], F_ = k === 'dein' && X.nur ? L.filter(x => x.person === X.nur) : L, sicht = X.alle[k] ? F_ : F_.filter((x, i) => i < ERST || x === T?.s);
    return `<ul class="nd-wahl">${sicht.map(x => { const an = T?.s === x, zu = k === 'dein' && !waehlbar(x.person); return `<li class="${an ? 'an' : zu ? 'zu' : ''}"><label><input type="radio" name="nw-${k}" data-w="dienst" data-k="${k}" value="${x.von}" ${an ? 'checked' : ''} ${zu ? 'disabled' : ''}><span>${k === 'dein' || direkt ? `<b>${esc(x.name)}</b><br>` : ''}${vollText(x)}${k === 'dein' ? ohneKonto(x.person) : ''}</span></label>${an ? umfang(k, T) : ''}</li>`; }).join('')}</ul>${k === 'dein' && sicht.some(x => !waehlbar(x.person)) ? OHNE : ''}
      ${sicht.length < F_.length ? `<button type="button" class="b" data-w="alle" data-k="${k}">Spätere zeigen (${F_.length - sicht.length})</button>` : ''}`; };
  const filter = () => { const P = [...new Map(andere.map(x => [x.person, x.name]))]; return P.length < 2 ? '' : `<label class="feld nd-filter"><span>Kollege</span><select data-w="nur"><option value="">Alle Kollegen</option>${P.map(([id, n]) => `<option value="${esc(id)}" ${X.nur === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`; };
  const gibtAb = () => X.mein ? `<p class="nd-bisher">${direkt ? `${esc(abName)} gibt ab` : 'Du gibst ab'}: <b>${zeit(X.mein.von, X.mein.bis)}</b></p>` : '';
  const personen = () => techniker.length ? `<ul class="nd-wahl">${techniker.map(([id, n]) => { const w = N.naechster(ST.W, ST.K(id), z); return `<li class="${X.partner === id ? 'an' : direkt || waehlbar(id) ? '' : 'zu'}"><label><input type="radio" name="nw-partner" data-w="partner" value="${esc(id)}" ${X.partner === id ? 'checked' : ''} ${direkt || waehlbar(id) ? '' : 'disabled'}><span><b>${esc(n)}</b><br><small class="mut">${w ? `eigener Dienst: ${zeit(w.von, w.bis)}` : 'kein eigener Dienst geplant'}</small>${direkt ? '' : ohneKonto(id)}</span></label></li>`; }).join('')}</ul>${direkt || techniker.every(([id]) => waehlbar(id)) ? '' : OHNE}` : '<p class="leer">Es ist kein Kollege angelegt.</p>';
  /** Nur bei einzelnen Tagen: wer danach wann Dienst hat */
  const danach = () => { const T = teile(); if (!T.some((t, i) => { const s_ = [X.mein, X.dein].filter(Boolean)[i].s; return t.von !== s_.von || t.bis !== s_.bis; })) return '';
    const W = N.wirksam(ST.D, [...ST.T, { id: '~neu', stand: 'angenommen', entschieden: '~~', teile: T, namen: { [X.partner]: partnerName() } }], ST.K), ids = new Set([X.mein, X.dein].filter(Boolean).map(t => t.s.dienst));
    return `<h4>So sieht der Plan danach aus</h4><ul class="schlicht nd-danach">${W.filter(x => ids.has(x.dienst) && T.some(t => t.von <= x.bis && t.bis >= x.von)).map(x => `<li><span>${zeit(x.von, x.bis)}</span> <b>${esc(x.person === m ? 'Du' : ST.K(X.partner) === x.person ? partnerName() : x.name)}</b></li>`).join('')}</ul>`; };
  const block = (kopf, T, wer) => `<div class="nd-block"><span class="mut">${kopf}</span><b>${zeit(T.von, T.bis)}</b><span>${wer}</span></div>`;
  const pruefen = () => { const p = esc(partnerName());
    return `${frage('Stimmt alles?')}<div class="nd-pruefen">${X.mein ? block(direkt ? `${esc(abName)} gibt ab` : 'Du gibst ab', X.mein, `an ${p}`) : ''}${X.dein ? block(art === 'tausch' ? 'Du bekommst dafür' : 'Du übernimmst', X.dein, `von ${p}`) : ''}</div>${danach()}
      ${direkt ? '<p class="mut">Die Vertretung gilt sofort.</p>' : sofort() ? `<p class="hinweis">${p} kann nicht zusagen (${ohneZusage(X.partner)}). Du vergibst Notdienste: Mit „Eintragen“ gilt der Wechsel sofort. Sprich ihn vorher ab.</p>` : `<label class="feld breit"><span>Nachricht an ${p}${optMarke()}</span><input id="nw-text" maxlength="300" value="${esc(X.nachricht)}"></label><p class="mut">Der Wechsel gilt, sobald ${p} zusagt. Bis dahin bleibt der Plan, wie er ist.</p>`}`; };
  const inhalt = () => { const k = SCHRITTE[nr][0];
    if (k === 'fertig') return pruefen();
    if (k === 'partner') return frage(direkt ? 'Wer übernimmt?' : 'Wer soll übernehmen?', gibtAb()) + personen();
    if (k === 'dein' && art === 'tausch') return frage('Welchen Dienst bekommst du dafür?', gibtAb()) + (andere.length ? filter() + dienste('dein', andere) : '<p class="leer">Für Kollegen ist noch kein späterer Dienst geplant. Du kannst deinen Dienst abgeben.</p>');
    if (k === 'dein') return frage('Was möchtest du übernehmen?') + dienste('dein', [s]);
    return frage(direkt ? 'Für welche Zeit?' : 'Welchen Dienst gibst du ab?') + dienste('mein', direkt ? [s] : meine); };
  const fehlt = () => { const k = SCHRITTE[nr][0], T = X[k];
    if (k === 'partner') return X.partner ? '' : direkt ? 'Bitte die Vertretung wählen.' : 'Bitte einen Kollegen wählen.';
    if (k === 'fertig') return !direkt && teile().some(t => t.von <= jetzt()) ? 'Der Zeitraum hat schon begonnen. Bitte einen späteren Beginn wählen.' : '';
    if (!T) return 'Bitte einen Dienst wählen.'; if (!T.von) return 'Bitte mindestens einen Tag antippen.';
    return T.von < T.bis && T.von >= T.s.von && T.bis <= T.s.bis ? '' : 'Der Zeitraum liegt nicht im Dienst oder endet vor dem Beginn.'; };

  const ok = await dialog(TITEL[art], '<div id="nw"></div>', {
    knoepfe: '<button type="button" class="b" data-w="zurueck"></button><button class="b primaer" value="ok"></button>', gefahr: false,
    beiOk: d => { const f = fehlt(); if (f) throw new Error(f); if (nr === SCHRITTE.length - 1) return true; nr++; d._zeichne(true); return false; }
  }, d => {
    const nw = d.querySelector('#nw'), rolle = d.querySelector('.dlg-inhalt');
    d._zeichne = (neu, fokus) => { const letzter = nr === SCHRITTE.length - 1, y = rolle.scrollTop;
      nw.innerHTML = leiste() + inhalt(); d.querySelector('.fehler').textContent = '';
      d.querySelector('[data-w="zurueck"]').textContent = nr ? 'Zurück' : 'Abbrechen'; d.querySelector('footer .primaer').textContent = !letzter ? 'Weiter' : sofort() ? 'Eintragen' : 'Anfrage senden';
      if (neu) { rolle.scrollTop = 0; nw.querySelector('.nd-frage').focus({ preventScroll: true }); } else { rolle.scrollTop = y; if (fokus) nw.querySelector(fokus)?.focus({ preventScroll: true }); } };
    d._zeichne(true);
    d.addEventListener('input', e => { if (e.target.id === 'nw-text') X.nachricht = e.target.value.trim(); });
    d.addEventListener('change', e => { const t = e.target, w = t.dataset.w, k = t.dataset.k;
      if (w === 'dienst') { const x = (k === 'dein' ? (art === 'tausch' ? andere : [s]) : direkt ? [s] : meine).find(y => y.von === t.value); X[k] = ganz(x); if (k === 'dein') X.partner = x.person; d._zeichne(false, `[data-w="dienst"][value="${t.value}"]`); }
      else if (w === 'partner') { X.partner = t.value; d._zeichne(false, `[data-w="partner"][value="${CSS.escape(t.value)}"]`); }
      else if (w === 'nur') { X.nur = t.value; if (X.nur && X.dein && X.dein.s.person !== X.nur) { X.dein = null; X.partner = ''; } d._zeichne(false, '[data-w="nur"]'); }
      else if (w === 'uhr' && N.zeitOk(t.value)) { X[k][t.dataset.e] = t.value; X[k].genau = true; d._zeichne(false, `[data-w="uhr"][data-e="${t.dataset.e}"]`); } });
    d.addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (!b) return; const w = b.dataset.w, k = b.dataset.k, T = X[k];
      if (w === 'zurueck') { if (!nr) d._fertig(null); else { nr--; d._zeichne(true); } }
      else if (w === 'alle') { X.alle[k] = true; d._zeichne(false, `[data-w="dienst"]`); }
      else if (w === 'ganz') { X[k] = ganz(T.s); d._zeichne(false, '[data-w="ganz"]'); }
      else if (w === 'tage') { if (!T.tage) X[k] = { ...T, tage: true, von: '', bis: '' }; d._zeichne(false, '[data-w="tage"]'); }
      else if (w === 'tag') { Object.assign(T, N.tagKlick(grenzen(T.s), T.von, T.bis, +b.dataset.i)); d._zeichne(false, `[data-w="tag"][data-i="${b.dataset.i}"]`); } });
  });
  if (!ok) return;
  const gilt = sofort(), namen = { [ab]: abName, [X.partner]: partnerName() };
  speichere('notdiensttausch', null, { art: art === 'tausch' ? 'tausch' : 'uebernahme', antrag: ab, partner: X.partner, teile: teile(), stand: gilt ? 'angenommen' : 'offen', nachricht: gilt ? '' : X.nachricht, namen, ...(gilt ? { direkt: true } : {}) });
  toast(direkt ? 'Vertretung eingetragen.' : gilt ? 'Wechsel eingetragen. Er gilt sofort.' : `Anfrage an ${namen[X.partner]} gestellt. Der Wechsel gilt mit der Zusage.`); UI.neuZeichnen();
}
