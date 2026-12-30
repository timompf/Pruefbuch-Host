// BMA Servicebuch – Seite „Mein Bereich“ (#/mein, Spec C, Liste vom 14.12.2026): Startseite des angemeldeten Technikers.
// Abschnitte: Meine nächsten Termine · Dringend · Meine Aufträge (je Auftrag eine Zeile; Suche, Filter Stand und Art) · Meine fälligen Wartungen · Meine Kunden.
// Die Auswahl rechnet meinliste.js (rein); „mein“ = Name gehört zu meinen Namen (Konto, Person, Aliase; personen.js).
import { A, UI, $, esc, de, heute, karteKnopf } from './kern.js';
import * as TZ from './terminzeit.js';
import * as AR from './arbeiten.js';
import { anleitungLink } from './wiki.js';
import { meinNotdienstHtml } from './notdiensthinweise.js';
import { updateKarte, updateHolen } from './updates.js';
import { schutzKarte, schutzHolen } from './anmeldeschutz.js';
import { S, hol, liste, api } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as PE from './personen.js';
import { meineDaten, filtern } from './meinliste.js';
import { standMarke, ketteVon, ablaufstandVon, phasenVon } from './auftrag.js';
import * as HE from './heute.js';
import * as K from './kette.js';
import * as LO from './loeschen.js';
import { archivKarte, archivHolen } from './archivui.js';
import * as AF from './abschlussanfrage.js';
import * as ANF from './abschlussanfrageui.js';
import { suchwort, tippen } from './suche.js';

/** Zustand von Suche und Filtern (bleibt beim Seitenwechsel erhalten, wie UE/TE in app.js) */
const ME = { suche: '', stand: 'alle', art: '', alle: {} };   // alle[teil]: Abschnitt „Dringend“ bzw. „Wartungen“ aufgeklappt
const MAX = 20;   // Dringend, Aufträge und fällige Wartungen: höchstens 20 Einträge, dann „alle anzeigen (N)“

/** Fälligkeit einer Anlage wie in der Übersicht (Filter „Überfällig“/„Fällig in 30 Tagen“): nur Anlagen mit Wartungsvertrag */
function faellig(a) {
  if (!F.mitVertrag(a) || a.zusammengefuehrt) return null;
  const f = F.faelligVon(a, heute());
  if (f.ueber.length) return { datum: f.ueber[0], ueberfaellig: true };
  return f.naechste ? { datum: f.naechste, ueberfaellig: false } : null;
}

function daten() {
  const einsaetze = new Set(liste('einsatz').map(e => e.id));
  const namen = PE.meineNamen(S.benutzer, liste('person'), F.technikerKonten());
  return meineDaten({
    daten: { anlage: liste('anlage', a => !a.zusammengefuehrt), termin: liste('termin'), auftrag: liste('auftrag'), pruefung: liste('pruefung'), einsatz: liste('einsatz'), aufgabe: liste('aufgabe') },
    istMein: n => PE.istMein(n, namen), heute: heute(), faellig, kundeVon: a => F.kundeVon(a),
    kundeName: id => hol(id)?.name || '', anlageTitel: a => F.anlageTitel(a, true),
    suchtextAnlage: a => [F.anlageTitel(a), F.anschrift(F.objektVon(a))].join(' '),   // Suche: Kunde › Objekt › Anlage und Anschrift; Anzeige bleibt kurz
    phaseName: v => PH.PHASENARTEN[PH.phasenArt(v, einsaetze.has(v.id) ? 'einsatz' : 'pruefung')] || '',
    auftragFertig: F.auftragFertig, standVon: au => ablaufstandVon(au),
  });
}

/** Ziel eines Eintrags: der Auftrag selbst; beim internen Auftrag mit einem Vorgang gleich dieser Vorgang; älterer Vorgang ohne Auftrag: Rahmen „Vorgang ohne Auftrag“ */
function auftragZiel(x) {
  if (!x.auftrag || x.intern && x.vorgaenge.length === 1) return PH.vorgangLink({ id: encodeURIComponent(x.vorgaenge[0]), auftrag: x.auftrag && encodeURIComponent(x.auftrag) });
  return `#/auftrag/${encodeURIComponent(x.auftrag)}`;
}
function terminZiel(t) {
  const au = AR.arbeitenVon(t).find(a => !a.erledigt && hol(a.auftrag))?.auftrag; if (au) return `#/auftrag/${encodeURIComponent(au)}`;      // Auftragskette Stufe 1: ein Termin öffnet das Auftragsblatt
  if (t.anlage && hol(t.anlage)) return `#/anlage/${encodeURIComponent(t.anlage)}/termine`;
  return '#/kalender';
}
const dringendZiel = d => `#/${d.art === 'wartung' ? 'anlage' : 'auftrag'}/${encodeURIComponent(d.id)}`;
const aufgabeZiel = (d, g) => `#/auftrag/${encodeURIComponent(d.id)}/${g.phase ? 'phase-' + encodeURIComponent(g.phase) : 'aufgaben'}`;
const prioMarke = p => p === 'Hoch' ? '<span class="marke rot">Priorität Hoch</span>' : p === 'Mittel' ? '<span class="marke gelb">Priorität Mittel</span>' : '';
const fristText = (f, ueber) => f ? `<span class="${ueber ? 'fehler' : 'mut'}">Frist ${esc(de(f))}${ueber ? ' (überfällig)' : ''}</span>` : '';
const abschnitt = (teil, titel, inhalt, extra = '') => `<section class="karte mein-teil" data-teil="${teil}"><div class="mein-kopf"><h2>${titel}</h2>${extra}</div>${inhalt}</section>`;
const gesehen = () => { try { return HE.gesehenLesen(localStorage.getItem(HE.GESEHEN)); } catch { return new Set(); } };
/** Abschnitt „Heute“: Karten der heutigen Termine und der laufenden Aufträge; Knopf „Wartung starten“ */
function heuteHtml(D) {
  const AU = D.auftraege.filter(x => x.auftrag && !x.intern).map(x => hol(x.auftrag)).filter(Boolean), ketten = {}, L = [];
  for (const au of AU) { const P = phasenVon(au.id), a = hol(au.anlage), o = F.objektVon(a); ketten[au.id] = ketteVon(au, P); L.push({ id: au.id, nummer: au.nummer, titel: au.titel, objekt: o?.name || (a ? F.anlageTitel(a, true) : ''), ort: F.anschrift(o), stand: ablaufstandVon(au, P) }); }
  const KA = HE.heuteKarten({ termine: D.termine.flatMap(t => AR.arbeitenVon(t).filter(a => a.auftrag && !a.erledigt).map(a => ({ ...TZ.amNaechstenTag(t), auftrag: a.auftrag }))), auftraege: L, ketten, heute: heute(), gesehen: gesehen() });
  return `<section class="karte mein-teil" data-teil="heute" id="mein-heute"><div class="mein-kopf"><h2>Heute${KA.length ? ` <span class="zaehler">${KA.length}</span>` : ''}</h2>${F.startKnopf('wartung') || F.startKnopf('inspektion') ? '<button type="button" class="b klein" data-a="meWartung" title="Anlage suchen und die Wartung beginnen">Wartung starten</button>' : ''}</div>
    ${KA.length ? KA.map(k => { const href = `#/auftrag/${encodeURIComponent(k.auftrag)}${k.ziel ? '/' + esc(k.ziel) : ''}`;
      return `<article class="heute-karte" data-zeilenklick="heuteAuf" data-auftrag="${esc(k.auftrag)}" data-ziel="${esc(href)}">
        <p class="heute-objekt">${k.zeit ? `<b class="heute-zeit">${esc(k.zeit)}</b> ` : ''}<b>${esc(k.objekt || '–')}</b>${k.neu ? ' <span class="marke blau heute-neu">neu</span>' : ''}</p>
        ${k.ort ? `<p class="heute-ort">${esc(k.ort)} ${karteKnopf(k.ort, 'b klein imtext')}</p>` : ''}
        <p class="heute-auftrag">${esc([k.nummer, k.titel].filter(Boolean).join(' · '))}</p>
        <p class="heute-kette" aria-label="Stand der Schritte">${k.kette.map(s => `<span data-stand="${esc(s.stand)}" title="${esc(s.voll || s.name)} – ${esc(K.STAND_NAMEN[s.stand] || '')}">${esc(K.STAND_ZEICHEN[s.stand] || '○')}</span>`).join('')}${k.schritt ? ` <span class="heute-schritt">${esc(k.schritt)}</span>` : ''}</p>
        <a class="b primaer heute-knopf" href="${href}">${k.knopf}</a></article>`; }).join('') : leer('Heute steht kein Termin an und kein Auftrag läuft.')}</section>`;
}
A.heuteAuf = el => { location.hash = el.dataset.ziel; };      // ganze Karte tippbar (Zeilenklick in app.js: nicht auf eigenen Verweisen und Knöpfen der Karte)
const leer = t => `<p class="leer">${esc(t)}</p>`;
const zeile = (inhalt, attr = '') => `<li ${attr}>${inhalt}</li>`;
/** Höchstens MAX Einträge, außer der Abschnitt ist aufgeklappt → [Einträge, Knopf] */
const begrenzt = (teil, l) => (ME.alle[teil] || l.length <= MAX ? [l, ''] : [l.slice(0, MAX), `<button type="button" class="b klein mein-alle" data-a="meAlle" data-teil="${teil}">alle anzeigen (${l.length})</button>`]);
export const ketteHtml = (KE, s) => `<span class="heute-kette" role="img" aria-label="${esc('Schritte: ' + KE.map(x => `${x.voll || x.name} ${K.STAND_NAMEN[x.stand] || ''}`).join(', '))}">${KE.map(x => `<span data-stand="${esc(x.stand)}" title="${esc(x.voll || x.name)} – ${esc(K.STAND_NAMEN[x.stand] || '')}">${esc(K.STAND_ZEICHEN[x.stand] || '○')}</span>`).join('')}</span>${s ? ` <span class="ma-schritt">${esc(s.voll || s.name)}</span>` : ''}`;

/** „Meine Aufträge“: je Auftrag eine Zeile im festen Raster (Auftrag · Schritte · Stand · Frist); seine Vorgänge stehen als Schritte in der Zeile */
function auftraegeHtml(alle) {
  const l = filtern(alle, { ...ME, suche: suchwort(ME.suche) });
  if (!l.length) return leer(alle.length ? 'Kein Auftrag passt zu Suche und Filter.' : 'Keine offenen Aufträge.');
  const [sicht, knopf] = begrenzt('auftraege', l);
  return `<ul class="mein-liste mein-auftraege">${sicht.map(x => {
    const au = x.auftrag ? hol(x.auftrag) : null, P = au ? phasenVon(au.id) : [], KE = au && !x.intern ? ketteVon(au, P) : [], o = x.anlage ? F.objektVon(hol(x.anlage)) : null, ziel = auftragZiel(x);
    return zeile(`<div class="ma-titel"><a href="${ziel}">${esc([x.nummer && !x.intern ? x.nummer : '', x.titel].filter(Boolean).join(' ') || 'Auftrag')}</a> ${prioMarke(x.prio)}<br><small class="mut">${esc([...new Set([x.kunde, o?.name])].filter(Boolean).join(' · '))}</small></div>
      <div class="ma-schritte">${KE.length ? ketteHtml(KE, HE.aktuellerSchritt(KE)) : `<span class="mut">ohne Auftrag</span>`}</div>
      <div class="ma-stand">${x.vorgaenge.length === 1 && (!au || x.intern) && AF.offen(hol(x.vorgaenge[0])) ? AF.MARKE : au ? standMarke(au, P) : `<span class="marke ${x.stand === 'pausiert' ? 'gelb' : 'blau'}">${esc(K.ABLAUF_NAMEN[x.stand])}</span>`}</div>
      <div class="ma-frist"><small>${fristText(x.frist, x.frist && x.frist < heute())}</small></div>`, `data-mein="${esc(x.id)}" data-zeilenklick="heuteAuf" data-ziel="${esc(ziel)}"`);
  }).join('')}</ul>${knopf}`;
}

// Sicherung am zweiten Ablageort (30.12.2026): Karte nur, wenn der Server eine Warnung meldet – für Konten mit dem Recht „Datensicherung“, am Server
let sicherung = { text: '', geholt: 0 };
const sicherungText = () => sicherung.text ? `<section class="karte mein-teil" data-teil="sicherung"><div class="mein-kopf"><h2>Sicherung prüfen</h2></div><p>${esc(sicherung.text)}</p><p><a class="b" href="#/einstellungen/server/sicherung">Einstellungen</a></p></section>` : '';
const sicherungKarte = () => !S.geraet && F.darfVerw('sicherung') ? `<div id="mein-sicherung">${sicherungText()}</div>` : '';
async function sicherungHolen() {
  if (!$('#mein-sicherung') || Date.now() - sicherung.geholt < 600000) return;
  sicherung.geholt = Date.now();
  try { sicherung.text = (await api('sicherung/hinweis')).warnung || ''; } catch { return; }
  const z = $('#mein-sicherung'); if (z) z.innerHTML = sicherungText();
}
export function meinBereichAnsicht(el) {
  const D = daten();
  const FO = TZ.folgen(), offenT = new Set(D.termineOffen), TE = [...D.termineOffen, ...D.termine];
  const termine = TE.length ? `<ul class="mein-liste">${TE.map(t => { 
    return zeile(`<b>${TZ.terminZeitHtml(t)}</b> <a href="${terminZiel(t)}">${esc(TZ.terminOrt(t))}</a>${TZ.folgeMarke(t, FO)}${offenT.has(t) ? ' <span class="marke gelb">nicht erledigt</span>' : ''}
      <small class="ta-liste">${TZ.arbeitenHtml(t, { links: true })}</small>`, `data-termin="${esc(t.id)}"`); }).join('')}</ul>` : leer('Keine Termine ab heute.');
  const [dl, dk] = begrenzt('dringend', D.dringend), [wl, wk] = begrenzt('wartungen', D.wartungen);
  const dringend = D.dringend.length ? `<ul class="mein-liste">${dl.map(d => { const b = d.bezug || {}, W = d.art === 'wartung';
    return zeile(`<a href="${dringendZiel(d)}">${esc(W ? d.titel : [b.nummer, d.titel].filter(Boolean).join(' '))}</a> ${prioMarke(d.prio)}
      <br><small><span class="mut">${esc([W ? 'Wartung überfällig' : 'Auftrag', b.kunde].filter(Boolean).join(' · '))}</span> ${W ? `<span class="fehler">fällig seit ${esc(de(d.frist))}</span>` : fristText(d.frist, d.ueberfaellig)}</small>
      ${d.aufgaben ? `<ul class="mein-aufgaben">${d.aufgaben.map(g => `<li data-aufgabe="${esc(g.id)}"><small>Aufgabe: <a href="${aufgabeZiel(d, g)}">${esc(g.titel)}</a>${g.phaseName ? ` <span class="mut">${esc(g.phaseName)}</span>` : ''} ${fristText(g.frist, g.ueberfaellig)}</small></li>`).join('')}</ul>` : ''}`, `data-dringend="${esc(d.art + ':' + d.id)}"`); }).join('')}</ul>${dk}` : leer('Nichts Dringendes.');
  const werkzeug = `<div class="werkzeug"><input type="search" id="me-suche" placeholder="Suchen ab 2 Zeichen: Kunde, Objekt, Anlage, Nummer …" value="${esc(ME.suche)}" data-i="meSuche" aria-label="Meine Aufträge durchsuchen">
    <select data-c="meStand" aria-label="Stand">${[['alle', 'Jeder Stand'], ['arbeit', 'Läuft'], ['pausiert', 'Pausiert'], ['geplant', 'Geplant'], ['gemeldet', 'Fertig gemeldet']].map(([v, t]) => `<option value="${v}" ${ME.stand === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <select data-c="meArt" aria-label="Art">${[['', 'Alle Arten'], ['pruefung', 'Mit Prüfung'], ['einsatz', 'Mit Einsatz']].map(([v, t]) => `<option value="${v}" ${ME.art === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const wartungen = D.wartungen.length ? `<ul class="mein-liste">${wl.map(w => zeile(`<a href="#/anlage/${encodeURIComponent(w.id)}">${esc(w.titel)}</a>
      <br><small><span class="mut">${esc(w.kunde)}</span> <span class="${w.ueberfaellig ? 'fehler' : 'mut'}">${w.ueberfaellig ? 'überfällig seit' : 'fällig ab'} ${esc(de(w.datum))}</span></small>`, `data-wartung="${esc(w.id)}"`)).join('')}</ul>${wk}` : leer('Keine Wartung in den nächsten 30 Tagen fällig.');
  const kunden = D.kunden.length ? `<ul class="mein-liste mein-kunden">${D.kunden.map(k => zeile(`<a href="#/kunde/${encodeURIComponent(k.id)}">${esc(k.name || '–')}</a>`)).join('')}</ul>` : leer('Keine Anlagen mit dir als Techniker.');
  // Auftragskette Stufe 1: fertig gemeldete Aufträge – für das Büro (ab Projektleiter), oben
  const gemeldet = F.stufe() >= 2 && (D.gemeldet || []).length ? `<section class="karte mein-teil" data-teil="gemeldet" id="mein-gemeldet"><div class="mein-kopf"><h2>Fertig gemeldet <span class="zaehler">${D.gemeldet.length}</span></h2></div>
    <ul class="mein-liste">${D.gemeldet.map(g => zeile(`<a href="#/auftrag/${encodeURIComponent(g.id)}/schritt-abschluss">${esc([g.nummer, g.titel].filter(Boolean).join(' ') || 'Auftrag')}</a>
      <br><small class="mut">${esc([g.kunde, g.von, g.zeit ? de(g.zeit.slice(0, 10)) : ''].filter(Boolean).join(' · '))}</small>${g.hinweis ? `<br><small>${esc(g.hinweis)}</small>` : ''}`, `data-auftrag="${esc(g.id)}"`)).join('')}</ul></section>` : '';
  const LA = LO.meineAntraege(), la = [...LA.entscheiden, ...LA.eigene];      // Löschanträge (30.12.2026): entscheiden bzw. Ergebnis sehen
  const antraege = la.length ? `<section class="karte mein-teil" data-teil="loeschantraege" id="mein-loeschantraege"><div class="mein-kopf"><h2>Löschanträge${LA.entscheiden.length ? ` <span class="zaehler">${LA.entscheiden.length}</span>` : ''}</h2></div><ul class="lo-liste">${la.map(x => LO.antragZeile(x, true)).join('')}</ul></section>` : '';
  el.innerHTML = `<div class="titelzeile"><h1>Mein Bereich</h1>${anleitungLink('bedienung-mein-bereich')}</div>${updateKarte()}${sicherungKarte()}${schutzKarte()}
    <div class="mein-raster">${heuteHtml(D)}${meinNotdienstHtml()}${gemeldet}${ANF.meinBereichKarten()}${antraege}${archivKarte()}
    ${abschnitt('termine', 'Meine nächsten Termine', termine, '<a class="b klein" href="#/kalender">alle</a>')}
    ${abschnitt('dringend', `Dringend${D.dringend.length ? ` <span class="zaehler">${D.dringend.length}</span>` : ''}`, dringend)}
    ${abschnitt('auftraege', `Meine Aufträge${D.auftraege.length ? ` <span class="zaehler">${D.auftraege.length}</span>` : ''}`, werkzeug + `<div id="me-au">${auftraegeHtml(D.auftraege)}</div>`)}
    ${abschnitt('wartungen', 'Meine fälligen Wartungen', wartungen)}
    ${abschnitt('kunden', 'Meine Kunden', kunden)}</div>`;
  updateHolen(); sicherungHolen(); schutzHolen(); archivHolen();
}

/** Nur die Liste der Aufträge neu zeichnen: das Suchfeld bleibt stehen und behält Fokus und Schreibmarke */
const listeNeu = () => { const z = $('#me-au'); if (z) z.innerHTML = auftraegeHtml(daten().auftraege); };
A.meSuche = el => tippen(ME, el.value, listeNeu);
A.meStand = el => { ME.stand = el.value; listeNeu(); };
A.meArt = el => { ME.art = el.value; listeNeu(); };
A.meAlle = el => { ME.alle[el.dataset.teil] = true; UI.neuZeichnen(); };
