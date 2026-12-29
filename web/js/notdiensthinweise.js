// BMA Servicebuch – Notdienst: Stand der Daten und Hinweise (27.12.2026): Zahl am Menüpunkt, Abschnitt in „Mein Bereich“, Zeile im Monatskalender,
// Erinnerungen der Android-App. Rechenregeln: notdienst.js, Seite und Dialoge: notdienstseite.js.
import { A, UI, esc, heute, pad, mehrzahl } from './kern.js';
import { S, hol, liste, istLokal, NACH_ABGLEICH } from './speicher.js';
import * as F from './fach.js';
import * as N from './notdienst.js';

export const jetzt = () => { const d = new Date(); return `${heute()}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const ich = () => S.benutzer?.id || '';
/** Alles, was Seite und Hinweise brauchen: Einstellung E, Grundplan D, Wechsel T, vereinheitlichte Kennung K, wirksamer Dienst W */
export function stand() {      // offen: noch nicht vom Server bestätigt (ohne Verbindung geändert)
  const E = N.einstellung(hol('notdienst')), K = N.kanon(liste('person'), F.technikerKonten()), D = liste('notdienst'), T = liste('notdiensttausch');
  return { E, K, D, T, W: N.wirksam(D, T, K).map(s => ({ ...s, offen: istLokal(s.dienst) || s.wechsel.some(istLokal) })), name: id => K.namen[K(id)] || T.map(w => w.namen?.[id]).find(Boolean) || D.find(d => d.person === id)?.name || 'unbekannt' };
}
/** Kann dieser Techniker Anfragen beantworten? Dazu braucht er ein Konto ab Monteur.
 *  Kennt dieses Gerät die Kennung gar nicht (Konto noch nicht abgeglichen), bleibt er wählbar und der Server entscheidet. */
export const kannZusagen = id => { const k = F.technikerKonten()?.find(x => x.id === id); return k ? k.rolle !== 'Benutzer' : !F.technikerKonten() || !liste('person').some(p => p.id === id); };
/** Warum er nicht zusagen kann */
export const ohneZusage = id => F.technikerKonten()?.some(x => x.id === id) ? 'nur Leserechte' : 'kein Konto';
/** Offene Anfragen: an mich (noch rechtzeitig) und von mir */
export function anfragen(ST = stand()) {
  const o = ST.T.filter(w => w.stand === 'offen'), z = jetzt();
  return { anMich: o.filter(w => ST.K(w.partner) === ich() && N.ablauf(w) > z), vonMir: o.filter(w => ST.K(w.antrag) === ich() && N.ablauf(w) > `${vorTagen(7)}T00:00`) };
}

// ---------- Gesehen: je Konto auf diesem Gerät
const SCHL = () => 'servicebuch-notdienst-gesehen-' + ich();
const gesehen = () => { try { return JSON.parse(localStorage.getItem(SCHL()) || 'null') || {}; } catch { return {}; } };
const vorTagen = n => N.plusTage(heute(), -n);
/** Was sich seit dem letzten „Gesehen“ geändert hat: eigene Dienste, Antworten auf eigene Anfragen, für Vergabeberechtigte die Wechsel der anderen */
export function neuigkeiten(ST = stand()) {
  const G = gesehen(), z = G.zeit ?? vorTagen(30), L = [], A_ = N.aenderungen(G.eigen, ST.W.filter(s => s.person === ich()), jetzt());
  const nach = (w, k) => (w[k] || '') > z;
  if (A_.neu.length > 2) L.push({ text: `${A_.neu.length} neue Dienste für dich, der erste ${N.spanne(A_.neu[0].von, A_.neu[0].bis, ST.E)}` });
  else for (const s of A_.neu) L.push({ text: `Neu für dich: ${N.spanne(s.von, s.bis, ST.E)}` });
  for (const s of A_.weg) L.push({ text: `Nicht mehr dein Dienst: ${N.spanne(s.von, s.bis, ST.E)}` });
  for (const w of ST.T) {
    const wer = [w.antrag, w.partner].map(ST.K);
    if (wer[0] === ich() && !w.direkt && nach(w, 'entschieden') && ['angenommen', 'abgelehnt'].includes(w.stand)) L.push({ text: `${ST.name(w.partner)} hat deine Anfrage ${w.stand}.` });
    if (wer.includes(ich()) && w.stand === 'aufgehoben' && nach(w, 'aufgehoben')) L.push({ text: `${w.aufgehobenVon} hat den Wechsel zwischen ${ST.name(w.antrag)} und ${ST.name(w.partner)} aufgehoben.` });
    if (F.darfVerw('notdienst') && !wer.includes(ich()) && !w.direkt && w.stand === 'angenommen' && nach(w, 'entschieden')) L.push({ text: `${w.art === 'tausch' ? 'Tausch' : 'Übernahme'} zwischen ${ST.name(w.antrag)} und ${ST.name(w.partner)}: ${w.teile.map(t => N.spanne(t.von, t.bis, ST.E)).join(' und ')}` });
  }
  return L;
}
A.ndGesehen = () => {
  const ST = stand(), zeit = ST.T.flatMap(w => [w.entschieden, w.aufgehoben]).filter(Boolean).sort().at(-1) ?? gesehen().zeit ?? '';      // nur Zeiten des Servers: Die Uhr dieses Geräts kann abweichen
  try { localStorage.setItem(SCHL(), JSON.stringify({ zeit, eigen: ST.W.filter(s => s.person === ich() && s.bis > jetzt()).map(s => ({ von: s.von, bis: s.bis })) })); } catch { /* ohne Speicher: Hinweis kommt wieder */ }
  UI.neuZeichnen();
};
/** Zahl am Menüpunkt: Anfragen an mich, dazu 1 für Neuigkeiten */
export const offeneZahl = () => { if (!S.benutzer) return 0; const ST = stand(); return anfragen(ST).anMich.length + (neuigkeiten(ST).length ? 1 : 0); };
export function menueZahl() {
  const n = offeneZahl();
  document.querySelectorAll('[data-nav="#/notdienst"]').forEach(a => {
    let z = a.querySelector('.nav-zahl');
    if (!n) { z?.remove(); a.removeAttribute('aria-label'); return; }
    if (!z) { z = document.createElement('b'); z.className = 'nav-zahl'; z.setAttribute('aria-hidden', 'true'); a.append(z); }
    if (z.textContent !== String(n)) z.textContent = n; a.setAttribute('aria-label', `Notdienst, ${mehrzahl(n, 'offener Hinweis', 'offene Hinweise')}`);
  });
}

// ---------- Bausteine
export const lokalMarke = id => istLokal(id) ? ' <span class="marke gelb" title="Gilt, sobald der Server die Änderung angenommen hat">noch nicht bestätigt</span>' : '';
const tageBis = d => Math.round((Date.parse(d + 'T00:00Z') - Date.parse(heute() + 'T00:00Z')) / 86400000);
export const offenMarke = s => s?.offen ? ' <span class="marke gelb" title="Gilt, sobald der Server die Änderung angenommen hat">noch nicht bestätigt</span>' : '';
export const inTagen = s => { const n = tageBis(s.von.slice(0, 10)); return s.von <= jetzt() ? 'läuft' : n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`; };
/** Eine Anfrage in Worten aus meiner Sicht */
export function anfrageText(w, ST) {
  const meins = t => ST.K(t.ab) === ich();
  return [...w.teile].sort((a, b) => meins(b) - meins(a)).map(t => `${meins(t) ? 'Du gibst ab' : w.art === 'tausch' ? 'Du bekommst dafür' : 'Du übernimmst'}: ${N.spanne(t.von, t.bis, ST.E)}`);
}
export function anfragenHtml(ST) {
  const { anMich, vonMir } = anfragen(ST); if (!anMich.length && !vonMir.length) return '';
  const zeile = (w, kopf, knoepfe) => `<li class="nd-anfrage" data-anfrage="${esc(w.id)}"><p><b>${esc(kopf)}</b>${lokalMarke(w.id)}</p><ul class="nd-teile">${anfrageText(w, ST).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${w.nachricht ? `<p class="mut">„${esc(w.nachricht)}“</p>` : ''}<div class="knopfreihe links">${knoepfe}</div></li>`;
  return `<ul class="schlicht nd-anfragen">${anMich.map(w => {
    const geht = w.teile.every(t => N.haelt(ST.W, ST.K(t.ab), t.von, t.bis));
    return zeile(w, `${ST.name(w.antrag)} fragt dich: ${w.art === 'tausch' ? 'tauschen?' : ST.K(w.teile[0].an) === ich() ? 'Dienst übernehmen?' : 'Dienst abgeben?'}`, `${geht ? `<button type="button" class="b primaer" data-a="ndZusagen" data-id="${esc(w.id)}">Zusagen</button>` : '<span class="marke grau">nicht mehr möglich, der Plan hat sich geändert</span>'}<button type="button" class="b" data-a="ndAblehnen" data-id="${esc(w.id)}">Ablehnen</button>`);
  }).join('')}${vonMir.map(w => { const alt = N.ablauf(w) <= jetzt();
    return zeile(w, `Deine Anfrage an ${ST.name(w.partner)}`, `<span class="marke ${alt ? 'grau' : 'gelb'}">${alt ? 'abgelaufen, keine Antwort' : 'wartet auf Antwort'}</span><button type="button" class="b" data-a="ndZurueck" data-id="${esc(w.id)}">Zurückziehen</button>`); }).join('')}</ul>`;
}
export function neuigkeitenHtml(ST) {
  const L = neuigkeiten(ST); if (!L.length) return '';
  const max = 5; return `<div class="hinweis nd-neu"><ul>${L.slice(0, max).map(x => `<li>${esc(x.text)}</li>`).join('')}${L.length > max ? `<li>und ${L.length - max} weitere</li>` : ''}</ul><button type="button" class="b klein" data-a="ndGesehen">Gesehen</button></div>`;
}
/** Abschnitt „Notdienst“ in Mein Bereich; leer, solange es keine Dienste gibt */
export function meinNotdienstHtml() {
  const ST = stand(); if (!ST.D.length) return '';
  const s = N.naechster(ST.W, ich(), jetzt()), offen = anfragen(ST).anMich.length, da = ST.W.find(x => x.von <= jetzt() && x.bis > jetzt());
  if (!s && !offen && !anfragen(ST).vonMir.length && !neuigkeiten(ST).length) return '';      // wer keinen Notdienst hat, braucht den Abschnitt nicht
  return `<section class="karte mein-teil" data-teil="notdienst" id="mein-notdienst"><div class="mein-kopf"><h2>Notdienst${offen ? ` <span class="marke rot">${mehrzahl(offen, 'Anfrage', 'Anfragen')}</span>` : ''}</h2><a class="b klein" href="#/notdienst">Kalender</a></div>
    ${anfragenHtml(ST)}${neuigkeitenHtml(ST)}<p>${s ? `<b>${s.von <= jetzt() ? 'Du hast Notdienst' : 'Dein nächster Dienst'}</b> <span class="marke ${N.plusTage(heute(), ST.E.vorlauf) >= s.von.slice(0, 10) ? 'gelb' : 'grau'}">${inTagen(s)}</span>${offenMarke(s)}<br>${esc(N.spanne(s.von, s.bis, ST.E))}` : 'Kein eigener Dienst geplant.'}</p>${s ? meldungenHtml() : ''}
    ${da && da.person !== ich() ? `<p class="mut klein">Zurzeit: ${esc(da.name)}</p>` : ''}</section>`;
}
/** Monatskalender: Funktion Datum → {name, mein, feiertag, wer: [Name …] in der Reihenfolge des Tages, getauscht}; tech = Filter (Name) */
export function kalenderZeilen(tech = '') {
  const ST = stand(), Z = N.dienstzeiten(ST.W, ST.E), klein = s => String(s || '').trim().toLowerCase();
  return d => {
    const i = N.tagInfo(Z, d), t = i.teile.filter(x => !tech || klein(x.name) === klein(tech)), h = t.at(-1);
    return { feiertag: N.feiertag(d, ST.E), name: h?.name || '', mein: h?.person === ich(), getauscht: !!h?.wechsel.length, offen: !!h?.offen, wer: t.map(x => x.name).filter((n, j, L) => n !== L[j - 1]) };
  };
}

/** Knopf in der Android-App, solange Android keine Meldungen zeigt */
export const meldungenHtml = () => window.SBAndroid?.meldungenErlaubt && !window.SBAndroid.meldungenErlaubt() ? '<p><button type="button" class="b klein" data-a="ndMeldungen">Erinnerung am Handy einschalten</button></p>' : '';
A.ndMeldungen = () => { window.meldungenErgebnis = an => { if (an) UI.neuZeichnen(); }; window.SBAndroid.meldungenErlauben(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.querySelector('[data-a="ndMeldungen"]') && !meldungenHtml()) UI.neuZeichnen(); });      // zurück aus den Einstellungen des Handys

// ---------- Erinnerungen der Android-App: sie bekommt die eigenen Dienste als fertige Liste und meldet sie auch bei geschlossener App
let zuletzt = '';
export function erinnerungenPlanen() {
  if (!window.SBAndroid?.notdienstPlanen || !S.benutzer) return;
  const ST = stand(), L = N.erinnerungen(ST.W, ich(), ST.E, jetzt()).slice(0, 60).map(r => ({ zeit: new Date(r.zeit).getTime(), titel: r.titel, text: r.text })), s = JSON.stringify(L);
  if (s !== zuletzt) { zuletzt = s; window.SBAndroid.notdienstPlanen(s); }
}
NACH_ABGLEICH.push(() => { erinnerungenPlanen(); menueZahl(); });
