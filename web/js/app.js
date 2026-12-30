// BMA Servicebuch – Start, Anmeldung, Navigation, Übersicht (Wartungsverzeichnis), Kunden/Objekte/Anlagen, Termine, Vorgänge (Aufträge und Einsätze)
import { hintergrundStarten } from './hintergrund.js';
import { A, UI, $, $$, esc, de, heute, fristRest, dialog, frage, felder, lesen, pflicht, toast, klein, sortDe, jahrVon, quartalVon, mehrzahl, btListe, btAuswahl, btGewaehlt, zustandSichern, zustandHerstellen, eingabenSichern, eingabenHerstellen, designVomKonto, bestaetigen } from './kern.js';
import * as AG from './angaben.js';
import * as SP from './speicher.js';
import { restzeit, fehlversucheZeigen, browserBekannt } from './anmeldeschutz.js';
import { chipZustand, chipEingang } from './chipstand.js';
import { herkunftLesen } from './rahmen.js';
import { wahlFeld, waehle, setze as wahlSetzen } from './suchwahl.js';
import { kundeAnsicht } from './kunde.js';
import { beschriften } from './karten.js';      // Listen am Handy als Karten (seit 1.5.3)
import './wischen.js';     // Reiterwechsel per Wischen (seit 1.5.3)
import './tasten.js';      // Tasten zum Reiterwechsel unten (seit 1.5.5)
import { S, hol, liste, speichere, loesche, api, beobachte } from './speicher.js';
import { suchwort, tippen, ZEILEN, mehrZeilen, neueZahl } from './suche.js';
import { istDringend } from './meinliste.js';
import { letzterTag } from './terminarten.js';
import * as F from './fach.js';
import * as ZW from './zuweisung.js';
import { ungespeichert, verlassenFragen } from './ungespeichert.js';
import * as LE from './leiste.js';
import * as ST from './stamm.js';
import * as VB from './vorbelegung.js';
import { anlageAnsicht } from './anlage.js';
import { pruefungAnsicht, pruefungStarten } from './pruefung.js';
import { ibnAnsicht } from './ibn.js';
import { auftragAnsicht } from './auftragsbuch.js';
import * as PH from './phasen.js';
import { auftragSeite, phasenVon, ketteVon, standMarke, ablaufstandVon, fristMarken } from './auftrag.js';
import { schrittZiel } from './auftragsnav.js';
import { aktuellerSchritt } from './heute.js';
import { planAnsicht } from './planeditor.js';
/** Rahmen der Herkunft (Liste 13.12.2026): zeichnet Kopf und Seitenmenü der Inbetriebnahme bzw. der Anlage und liefert den Bereich für den Inhalt.
 *  h = herkunft(...) aus rahmen.js; reiter = aktiver Reiter der Anlage, wenn die Herkunft kein Reiter der Inbetriebnahme ist. */
function rahmenFuer(el, h, reiter) {
  let c = el; const nimm = x => { c = x; }, v = h.art === 'ibn' ? hol(h.id) : null;
  const w = h.art === 'pruefung' ? hol(h.id) : null, au = h.art === 'auftrag' ? hol(h.id) : null;
  if (v && v.status === 'laufend' && F.ibnArt(v.art) && hol(v.anlage)) ibnAnsicht(el, h.id, h.reiter || reiter, { eigen: nimm });
  else if (w && w.status === 'laufend' && !F.ibnArt(w.art) && hol(w.anlage)) pruefungAnsicht(el, h.id, h.reiter, { eigen: nimm });   // Wartung: ihre Schritte bleiben als Menü
  else if (au) auftragSeite(el, h.id, h.reiter || reiter, undefined, nimm);                                                        // Auftrag: Kopf und Reiter bleiben (zeichnet den Rahmen sofort)
  else { const aid = h.art === 'anlage' ? h.id : hol(h.id)?.anlage || (F.auftragAnlagen && hol(h.id) ? F.auftragAnlagen(hol(h.id))[0] : ''); if (aid && hol(aid)) anlageAnsicht(el, aid, reiter, '', nimm); }
  return c;
}
import './matrixmenue.js';
import './dokzoom.js';
import { zeilenKlickErlaubt, zeilenSeite, rollMerker } from './bedienung.js';
import { dokumentAnsicht } from './dokumenteditor.js';
import * as OZ from './ohnezuweisung.js';
import { einsatzAnsicht, einsaetzeTabelle, einsatzNeu } from './einsatz.js';
import { einstellungenAnsicht } from './einstellungen.js';
import { kundenImportAnsicht } from './kundenimport.js';
import { klaerungAnsicht, offeneKlaerungen } from './klaerungsansicht.js';
import * as VS from './vorschlaege.js';      // Änderungsvorschläge zu Stammdaten (21.12.2026)
import { wikiAnsicht, wikiLaden, anleitungLink } from './wiki.js';
import { qrOeffnen } from './qr.js';
import { mitZertifikat as zertifikatFragen } from './koppeln.js';
import { statistikAnsicht, trifft, mitEhemaligen, auswahlText } from './statistikseite.js';
import { listenAnsicht, kalenderAnsicht, eigenerTermin, berichtWaehlen } from './listen.js';
import { intervallVon } from './kundenplan.js';
import { vorgangBeenden } from './vorortui.js';
import { meinBereichAnsicht, ketteHtml } from './meinbereich.js';
import { notdienstAnsicht } from './notdienstseite.js';
import { menueZahl } from './notdiensthinweise.js';
import { updatePopup } from './updates.js';
import { bioBereit, bioAnmelden, bioAnbieten, bioAbgelehnt, bioEinrichten, bioLaeuft } from './biometrie.js';      // Fingerabdruck/Gesicht in der Android-App (25.12.2026)
import * as NB from './nebeneinander.js';      // Ansicht „Liste | Nebeneinander“ (22.12.2026)
import * as AP from './appleiste.js';      // Aufbau „Wie die App“ am Handy: Hauptmenü unten, Zurück-Pfeil und Name oben (22.12.2026)
import { konflikteLaden, kopfMarkeEinsetzen } from './konfliktui.js';      // Marke „⚠“ an Feldern mit offenem Konflikt (21.12.2026)

const haupt = () => $('#haupt');
// Ansicht „Nebeneinander“ (22.12.2026, web/js/nebeneinander.js): auf breiten Bildschirmen die Liste links in #nb-liste, die gewählte Seite rechts in #haupt.
// NB_ART = Liste, die gerade links steht ('' = keine, alles wie bisher); NB_WAHL = dort markierter Eintrag; NB_ALLEIN = „Seite allein öffnen“ bis zur Rückkehr zur Liste
const nbFeld = () => $('#nb-liste'), NB_MQ = matchMedia(NB.BREIT);
let NB_ART = '', NB_WAHL = '', NB_ALLEIN = false;
const nbAn = () => { try { return localStorage.getItem(NB.MERKER) === 'nb'; } catch (e) { return false; } };
/** Wohin die Liste gezeichnet wird: links in die Spalte oder wie bisher in die Seite */
const listenOrt = () => NB_ART && nbFeld() || haupt();
const nbListeZeichnen = L => { if (NB_ART === 'uebersicht') uebersicht(L); else if (NB_ART === 'auftraege') vorgaengeAnsicht(L, 'auftraege'); };
/** Kopf der Listenspalte: oben der Schalter, darunter Name und Nebenaktion, dann die Knöpfe zum Anlegen. „Seite allein öffnen“ steht über der Seite rechts (#nb-allein) */
const nbKopf = (titel, neben, neu) => `${NB.schalter(true)}<div class="nb-kopf"><h2>${titel}</h2>${neben}</div>${neu ? `<div class="nb-knoepfe">${neu}</div>` : ''}`;
const nbMarkieren = L => { for (const a of L.querySelectorAll('a[data-nb]')) { if (a.dataset.nb === NB_WAHL) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } };
A.nbAnsicht = el => { try { localStorage.setItem(NB.MERKER, el.dataset.wert || ''); } catch (e) { /* ohne Speicher: gilt bis zum Neuladen nicht */ } NB_ALLEIN = false; zeigen(); };
// Leichte Effekte (22.12.2026): weiches Einblenden beim Wechsel – nur in „Nebeneinander“ und „Wie die App“, nie beim Neuzeichnen und nie auf Arbeitsflächen (NB.effekt); nur Deckkraft, damit nichts springt
const RUHIG = matchMedia('(prefers-reduced-motion:reduce)');
function einblenden(el, art) {
  if (!art || RUHIG.matches || !el.animate) return;
  const ziel = art === 'inhalt' ? el.querySelector('#ainhalt, #au-inhalt') || el : el;
  ziel.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  if (NB_ART) for (const a of el.querySelectorAll('.seitenmenue>a.aktiv, .an-gruppe.hier .an-abschnitte>a.aktiv')) a.animate([{ transform: 'scaleX(.35)' }, { transform: 'scaleX(1)' }], { duration: 180, easing: 'ease-out', pseudoElement: '::after' });
}
A.nbAllein = () => { NB_ALLEIN = true; zeigen(); haupt()?.focus({ preventScroll: true }); };
NB_MQ.addEventListener?.('change', () => { if (haupt() && (NB_ART || nbAn())) zeigen(true); });      // nur wenn sich dadurch etwas ändert: mit der Ansicht „Liste“ zeichnet eine andere Fenstergröße nichts neu
let aktuelleAnsicht = null;
let letzterPfad = '', hoeheTimer = 0;

// ---------------------------------------------------------------- Start
async function boot() {
  try { await SP.start(); } catch (e) { document.body.innerHTML = `<p class="fehlerseite">Der Speicher dieses Browsers ist nicht verfügbar (${esc(e.message)}). Bitte einen aktuellen Browser verwenden und das private Fenster verlassen.</p>`; return; }
  await F.katalogLaden(); await Promise.all([F.tabLaden(), F.geraetetypenLaden()]); wikiLaden(); LE.starten(document.body);
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  SP.beiAbmeldung(() => anmeldung('Bitte erneut anmelden.', false, true));
  beobachte((ids, quelle) => {
    if (quelle === 'status') return chip();
    if (ids?.includes?.('katalog')) F.katalogAnwenden();
    if (ids?.includes?.('darstellung') || quelle === 'server') designUebernehmen();
    if (quelle === 'server' || quelle === 'abgleich') neuZeichnenBald();
  });
  addEventListener('hashchange', () => zeigen());      // ohne Ereignis als Argument: Seitenwechsel beginnt oben (bis 1.5.3 blieb die alte Position stehen)
  document.addEventListener('click', klick);
  document.addEventListener('change', e => { const a = e.target.closest('[data-c]'); if (a && A[a.dataset.c]) A[a.dataset.c](a, e); });
  document.addEventListener('input', e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, e); });
  sperreStarten();
  if (!S.token || !S.benutzer) return anmeldung('', false, true);
  if (S.benutzer.wechseln) return passwortPflicht();
  appStarten();
}
/** Doppelklick (30.12.2026): Läuft eine Aktion noch (ihr Fenster lädt oder steht offen), löst der zweite Klick eines Doppelklicks sie nicht erneut aus –
 *  sonst öffnete sich das Fenster zweimal übereinander. Einzelne Klicks, die Tastatur und Aktionen, die sofort fertig sind (Umschalter, Zähler), bleiben unberührt. */
const laufend = new Set();
function klick(e) {
  const a = e.target.closest('[data-a]');
  if (a && A[a.dataset.a]) {
    e.preventDefault();
    const n = a.dataset.a;
    if (e.detail > 1 && laufend.has(n)) return;
    const r = A[n](a, e);
    if (r && typeof r.then === 'function') { laufend.add(n); Promise.resolve(r).finally(() => laufend.delete(n)); }   // finally: ein Fehler der Aktion bleibt gemeldet
    return;
  }
  zeileOeffnen(e);
}
/** Lastenheft 16.12.2026 (1.3, Zeilenklick): Klick in eine Zeile öffnet sie wie ihr Knopf „Bearbeiten“ – außer auf eigenen Bedienelementen der Zeile.
 *  Vorgabe 19.12.2026: Hat der Eintrag eine eigene Seite (Auftrag, Kunde, Objekt, Anlage), öffnet der Klick diese Seite statt des Bearbeiten-Dialogs (bedienung.js: zeilenSeite).
 *  Zeilen: [data-zeilenklick="<aktion>"] (Aktion mit den data-* der Zeile; data-zeile ist in der Importansicht schon die Zeilennummer) oder Tabellenzeilen mit genau einem Bearbeiten-Knopf (data-zeilenziel bzw. data-a „…Bearb“). */
const zeilenZiel = tr => { const k = [...tr.querySelectorAll('button[data-zeilenziel], button[data-a$="Bearb"]')].filter(b => !b.disabled); return k.length === 1 ? k[0] : null; };
function zeileOeffnen(e) {
  const z = e.target.closest?.('[data-zeilenklick], #haupt table.liste > tbody > tr'); if (!z || e.target.closest('dialog') && !z.closest('dialog')) return false;
  const pfad = []; let hatA = false; for (let x = e.target; x && x !== z; x = x.parentElement) { pfad.push(x.tagName); if (x.dataset?.a || x.dataset?.c) hatA = true; }
  if (!zeilenKlickErlaubt(pfad, hatA) || getSelection?.()?.toString()) return false;   // markierter Text: kein Öffnen
  if (z.dataset.zeilenklick && A[z.dataset.zeilenklick]) { A[z.dataset.zeilenklick](z, e); return true; }
  const b = zeilenZiel(z); if (!b) return false;
  const seite = zeilenSeite(b.dataset.a, b.dataset.id); if (seite) location.hash = seite; else b.click();
  return true;
}
/** Zeilen, die sich öffnen lassen, sind per Tab erreichbar (Enter öffnet) und zeigen die Hand */
function zeilenMarkieren(el) { for (const tr of el.querySelectorAll('table.liste > tbody > tr')) if (!tr.hasAttribute('tabindex') && zeilenZiel(tr)) { tr.tabIndex = 0; tr.classList.add('zeilenklick'); } for (const z of el.querySelectorAll('[data-zeilenklick]:not([tabindex])')) z.tabIndex = 0; }
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey) return; const z = e.target; if (z?.matches?.('[data-zeilenklick], tr.zeilenklick') && zeileOeffnen({ target: z, preventDefault() {} })) e.preventDefault(); });
/** Darstellung des angemeldeten Kontos, wenn dieses Gerät keine eigene hat (Einstellungen › Mein Konto › Darstellung) */
const designUebernehmen = () => designVomKonto(hol('darstellung'), S.benutzer?.id);
async function appStarten() {
  designUebernehmen();
  rahmen();
  zeigen();
  SP.abgleich();
  konflikteLaden(true);
  technikerHolen(); browserBekannt();
  updatePopup();
  // Administrator und Projektleiter: auf wartende Kopplungsanfragen hinweisen (Freigabe unter Einstellungen › Mein Konto › Meine Geräte bzw. Geräte & Abgleich › Kopplung)
  if (!S.geraet && F.stufe() >= 2) api('kopplung/anfragen').then(r => { const n = r.liste.filter(a => a.status === 'offen').length; if (n) toast(`${mehrzahl(n, 'Kopplungsanfrage wartet', 'Kopplungsanfragen warten')} auf deine Freigabe (Einstellungen › ${F.darfVerw('geraete') ? 'Geräte & Abgleich › Kopplung' : 'Mein Konto › Meine Geräte'}).`); }).catch(() => {});
}
/** Gerät im Abgleich über Bluetooth: von selbst kommen nur Stammdaten – die übrigen Daten einer Anlage lädt man hier nach. */
async function btHinweis(el, aid) {
  if (!S.geraet) return;
  const st = await SP.geraetStatus(); if (!st || haupt() !== el || !location.hash.startsWith('#/anlage/' + encodeURIComponent(aid))) return;
  $('#bt-hinweis')?.remove();
  if (!st.gekoppelt || st.weg !== 'bt' || st.bt_geladen.includes(aid)) return;
  el.insertAdjacentHTML('afterbegin', `<div class="karte hinweis" id="bt-hinweis"><b>Abgleich über Bluetooth:</b> Von dieser Anlage sind nur die Stammdaten auf dem Gerät. Prüfungen, Mängel, Einsätze und kleine Dokumente (bis ${st.bt_max_kb} KB) werden auf Anforderung geladen; größere Bilder und PDFs kommen erst über das Netzwerk.
    <button class="b" data-a="btLaden" data-id="${esc(aid)}">Daten dieser Anlage laden</button></div>`);
}
A.btLaden = async el => {
  el.disabled = true; el.textContent = 'Lade über Bluetooth …';
  try { await api('geraet/laden', { methode: 'POST', daten: { anlage: el.dataset.id } }); await SP.abgleich(); toast('Daten der Anlage geladen.'); } catch (e) { toast(e.message, 'fehler'); }
  neuZeichnen();
};
/** Konten neu laden (29.12.2026), nach jedem Abgleich und vor einem Notdienst-Wechsel: Bis dahin las die App sie nur beim Start, ein neuer Kollege fehlte bis zum
 *  Neustart in jeder Auswahl. alter = so alt darf der Stand sein (ms). → true, wenn sich etwas geändert hat */
let technikerZeit = 0;
UI.technikerFrisch = async (alter = 20000) => {
  if (Date.now() - technikerZeit < alter) return false;
  technikerZeit = Date.now();
  try { const x = await api('techniker'), vor = JSON.stringify(F.technikerKonten() || []); F.technikerSetzen(x.liste); await SP.metaSetz('techniker', x.liste); return JSON.stringify(x.liste) !== vor; } catch { return false; }      // ohne Verbindung: der letzte Stand gilt
};
SP.NACH_ABGLEICH.push(() => { UI.technikerFrisch().then(neu => { if (neu && (location.hash.startsWith('#/notdienst') || aktuelleAnsicht === 'kundenimport')) neuZeichnenBald(); }); });      // nicht warten: Der Abgleich ist fertig
async function technikerHolen() {
  try { const i = await api('ich'); if (i.benutzer) { S.benutzer = { ...S.benutzer, ...i.benutzer }; await SP.metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung }); } if (i.server) await SP.serverMerken(i.server); } catch (e) { /* offline */ }
  try { const x = await api('techniker'); F.technikerSetzen(x.liste); await SP.metaSetz('techniker', x.liste); if (aktuelleAnsicht === 'kundenimport') neuZeichnenBald(); }   // offene Importvorschau neu planen
  catch (e) { F.technikerSetzen((await SP.metaHol('techniker')) || []); }
}

// Automatisch abmelden nach einer einstellbaren Zeit ohne Eingabe (je Gerät unter Mein Konto; der Administrator gibt je Rolle oder Konto eine Obergrenze vor)
let letzteEingabe = Date.now();
function sperreStarten() {
  hintergrundStarten(() => letzteEingabe);
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { letzteEingabe = Date.now(); }, { passive: true, capture: true });
  const pruefen = async () => {
    const ab = S.benutzer ? F.abmeldenWirksam() : { min: 0 }, min = ab.min;    // Gerät, höchstens so lange wie die Vorgabe des Administrators (Konto bzw. Rolle, 21.12.2026)
    // Offline-Frist: läuft sie während der Sitzung ab, endet die Sitzung; Anmelden geht dann nur mit Verbindung zum Server
    if (S.token && !document.body.classList.contains('anmeldeseite') && !S.laeuft && await SP.fristAbgelaufen()) {
      await SP.abgleich(); if (await SP.fristAbgelaufen()) { await SP.abmelden(); $$('dialog[open]').forEach(d => d.close()); location.hash = ''; anmeldung('Die Sperrfrist ist abgelaufen: Seit dem letzten Kontakt mit dem Server ist zu viel Zeit vergangen. Bitte mit Verbindung zum Server neu anmelden. Nicht abgeglichene Änderungen bleiben auf diesem Gerät gespeichert.'); return; }
    }
    if (!min || !S.token || document.body.classList.contains('anmeldeseite') || Date.now() - letzteEingabe < min * 60000) return;
    if (document.activeElement?.closest?.('dialog[open]') && $('dialog[open] canvas')) return;     // nicht mitten in einer Unterschrift
    await SP.abmelden(); $$('dialog[open]').forEach(d => d.close()); location.hash = '';
    anmeldung(`Nach ${F.abmeldenText(min)} ohne Eingabe automatisch abgemeldet${ab.vorgabe && ab.vorgabe === min ? ' (Vorgabe des Administrators)' : ''}. Nicht abgeglichene Änderungen bleiben auf diesem Gerät gespeichert.`);
  };
  setInterval(pruefen, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefen(); });      // zurück aus dem Hintergrund: gleich, nicht erst nach dem nächsten Tippen
}

// ---------------------------------------------------------------- Anmeldung
/** bioSofort: Abfrage von Fingerabdruck/Gesicht gleich zeigen (Start der App) – nach dem Abmelden erst auf Knopfdruck */
async function anmeldung(meldung = '', ohneServer = false, bioSofort = false) {
  try { const h = sessionStorage.getItem('servicebuch-hinweis'); if (h) { meldung = meldung || h; sessionStorage.removeItem('servicebuch-hinweis'); } } catch (e) { }
  let status = null;
  const g = await SP.geraetStatus();            // Android-App oder geraet.py: das Servicebuch läuft vollständig auf diesem Gerät und ist mit dem Server gekoppelt
  if (g && !g.eingerichtet && (S.kennung || S.token)) await SP.lokalVerwerfen();      // Gerät wurde geleert (auch aus der Ferne): alte Kopie der Oberfläche verwerfen
  if (g && !g.eingerichtet && !ohneServer) return koppelSeite(g, meldung);
  try { const r = await fetch('/api/status', { cache: 'no-store' }); if (r.ok) status = await r.json(); } catch (e) { }
  document.body.className = 'anmeldeseite';
  if (status && !status.eingerichtet) {
    document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1><p>${g ? 'Dieses Gerät ohne Server verwenden: Lege ein Konto für dieses Gerät an. Alle Daten bleiben dann nur hier. Später lässt es sich mit einem Server koppeln – der vorhandene Bestand geht dabei an den Server, die Konten kommen von dort.' : 'Erster Start: Lege den ersten Administrator an. Weitere Personen legt der Administrator danach unter Einstellungen › Benutzer &amp; Rechte › Rechte an.'}</p>
      <form id="einr">${felder([['name', 'Vollständiger Name', 'text', { pflicht: true }], ['login', 'Anmeldename', 'text', { pflicht: true }], ['passwort', `Passwort (mindestens ${g ? 8 : 12} Zeichen)`, 'text', { pflicht: true }], ['geraet', 'Name dieses Geräts', 'text', { std: geraetName() }]])}
      <p class="fehler"></p><div class="knopfreihe">${g ? '<button type="button" class="b" id="einr-zur">Zurück zum Koppeln</button>' : ''}<button class="b primaer">Einrichten</button></div></form></main>`;
    $('#einr-zur')?.addEventListener('click', () => anmeldung());
    $('#f-passwort').type = 'password';
    $('#einr').addEventListener('submit', async e => {
      e.preventDefault(); const x = lesen(e.target), f = $('.fehler');
      try { pflicht(e.target); const r = await api('einrichten', { methode: 'POST', daten: x }); await SP.sitzungSetzen(r, x.login, x.passwort); location.hash = ''; document.body.className = ''; appStarten(); }
      catch (err) { f.textContent = err.message; }
    });
    return;
  }
  const bio = bioBereit(g);
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}
    ${bio ? '<div id="anm-bio"><button type="button" class="b primaer">Mit Fingerabdruck oder Gesicht entsperren</button><p class="mut klein">oder mit Passwort anmelden:</p></div>' : ''}
    <form id="anm">${felder([['login', 'Anmeldename', 'text', { pflicht: true }], ['passwort', 'Passwort', 'text', { pflicht: true }]])}
    <p class="fehler" aria-live="polite"></p><p class="mut klein" id="anm-rest"></p><button class="b${bio ? '' : ' primaer'}">Anmelden</button></form>
    <p class="mut klein">${g ? (g.frist ? 'Die Sperrfrist ist abgelaufen. Bitte einmal mit Verbindung zum Server anmelden (Netzwerk, VPN oder Bluetooth).' : `Anmelden und Arbeiten gehen auch ohne Verbindung zum Server${g.gekoppelt && g.offline_tage ? ` – bis ${mehrzahl(g.offline_tage, 'Tag', 'Tage')} nach dem letzten Kontakt (Sperrfrist, ${fristRest(g.frist_rest)})` : ''}.`) : status ? 'Server erreichbar.' : 'Keine Verbindung zum Server. Anmelden kann sich nur, wer hier schon einmal mit Verbindung angemeldet war.'}</p>
    ${status?.registrierung ? '<p><button type="button" class="b" data-a="registrieren">Noch kein Zugang? Registrieren</button></p>' : ''}
    ${g ? `<p class="mut klein" id="geraetserver">${g.gekoppelt ? `Dieses Gerät ist an das Konto von <b>${esc(g.gebunden || '?')}</b> gebunden und mit ${esc(g.server)} gekoppelt${g.zuletzt ? ` (letzter Abgleich ${esc(de(g.zuletzt))})` : ''}.${g.fehler ? ` <span class="fehler">${esc(g.fehler)}</span>` : ''}` : 'Dieses Gerät arbeitet ohne Server.'} <button type="button" class="b mini imtext" data-a="geraetKoppeln">${g.gekoppelt ? 'Neu koppeln' : 'Mit Server koppeln'}</button></p>` : ''}</main>`;
  if (g?.login && !$('#f-login').value) $('#f-login').value = g.login;
  $('#f-passwort').type = 'password'; $('#f-passwort').autocomplete = 'current-password'; $('#f-login').autocomplete = 'username';
  if (matchMedia('(pointer: fine)').matches) $('#f-login').focus();      // am Handy nicht sofort die Tastatur öffnen
  if (bio) {
    const entsperren = async () => {
      if (bioLaeuft()) return;
      const f = $('#anm .fehler'); f.textContent = '';
      try {
        const r = await bioAnmelden(geraetName()); if (!r) return;
        await SP.sitzungSetzen(r); document.body.className = '';
        if (S.benutzer.wechseln) return passwortPflicht();
        appStarten();
      } catch (err) { const z = $('#anm .fehler') || f; z.textContent = err.message; if (!bioBereit(await SP.geraetStatus())) { $('#anm-bio')?.remove(); $('#anm > .b')?.classList.add('primaer'); } }
    };
    $('#anm-bio button').addEventListener('click', entsperren);
    if (bioSofort && !document.hidden) entsperren();
  }
  $('#anm').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = $('.fehler'); let versuche = null;
    f.textContent = ''; restzeit($('#anm-rest'), 0);
    try {
      pflicht(e.target);
      try {
        const r = await api('anmelden', { methode: 'POST', daten: { ...x, geraet: geraetName(), browser: SP.browserKennung() } }); versuche = r.fehlversuche;
        await SP.sitzungSetzen(r, x.login, x.passwort);
      } catch (err) {
        if (err.code) throw err;                // Server hat geantwortet (z. B. falsches Passwort)
        await SP.offlineAnmelden(x.login, x.passwort);
        toast('Ohne Verbindung angemeldet. Der Abgleich startet, sobald der Server erreichbar ist.');
      }
      document.body.className = '';
      if (S.benutzer.wechseln) return passwortPflicht(versuche);
      appStarten();
      fehlversucheZeigen(versuche);
      if (g && bioAnbieten(await SP.geraetStatus())) bioFragen(x.passwort);
    } catch (err) { f.textContent = err.message; restzeit($('#anm-rest'), err.extra?.warten); }
  });
}
/** Einmal nach der Anmeldung mit Passwort: Entsperren per Fingerabdruck oder Gesicht einrichten? */
async function bioFragen(passwort) {
  const w = await dialog('Schneller entsperren', '<p>Künftig per Fingerabdruck oder Gesicht entsperren statt mit Passwort?</p><p class="mut klein">Später jederzeit unter Einstellungen › Mein Konto › Anmeldung.</p>', { okText: 'Einrichten', abbrechen: 'Nicht jetzt' });
  if (w !== 'ok') return bioAbgelehnt();
  try { if (await bioEinrichten(passwort)) toast('Eingerichtet. Ab jetzt entsperrst du mit Fingerabdruck oder Gesicht.'); }
  catch (e) { toast(e.message, 'fehler'); }
}
/** Gerät (Android-App, geraet.py) mit dem Server koppeln – über das Netzwerk oder über Bluetooth: Kopplungs-QR scannen oder Adresse bzw. PC und
 *  Einmal-Code eintippen. Wer noch keinen Code hat, fordert ihn hier mit seinem Konto an; nach der Freigabe koppelt sich das Gerät selbst. */
async function koppelSeite(g, meldung = '', zurueck = false) {
  document.body.className = 'anmeldeseite';
  if (g.anfrage) return anfrageSeite(g, meldung);
  const bt = btListe();
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}<p><b>Gerät mit dem Server koppeln.</b> Dafür brauchst du einen Einmal-Code für dein Konto:
    Dein Administrator zeigt ihn als QR-Code (Einstellungen › Geräte & Abgleich › Kopplung › „Gerät koppeln …“) – oder du forderst ihn unten selbst an.</p>
    <form id="kop">${bt ? `<fieldset class="feld"><legend>Verbindung zum Server</legend><label class="radio"><input type="radio" name="weg" value="netz" checked> Netzwerk (WLAN, VPN)</label> <label class="radio"><input type="radio" name="weg" value="bt"> Bluetooth (PC in der Nähe, ohne Netzwerk)</label></fieldset>` : ''}
    <div data-weg="netz">${felder([['url', 'Adresse des Servers', 'text', { platz: 'z. B. servicebuch:8080', std: g.server && !g.server.startsWith('Bluetooth') ? g.server : '' }]])}</div>
    ${bt ? `<div data-weg="bt" hidden><label class="feld"><span>PC mit dem Servicebuch (in Android per Bluetooth gekoppelt)</span>${btAuswahl('kop-bt', g.bt?.adresse)}</label></div>` : ''}
    ${felder([['code', 'Kopplungscode (8 Zeichen)', 'text', { platz: 'ABCD-2345' }], ['name', 'Name dieses Geräts', 'text', { std: geraetName() }]])}
    <p class="fehler" aria-live="polite"></p><div class="knopfreihe"><button type="button" class="b" id="kop-qr">QR-Code scannen</button><button class="b primaer">Koppeln</button></div>
    <details id="kop-anf"><summary>Noch keinen Code? Code anfordern</summary><p class="mut">Mit deinem Konto anmelden. Sobald ein Administrator oder Projektleiter die Anfrage freigibt, koppelt sich das Gerät von selbst.</p>
    ${felder([['alogin', 'Anmeldename', 'text'], ['apw', 'Passwort', 'text']])}<button type="button" class="b" id="kop-anfordern">Code anfordern</button></details></form>
    <p class="mut klein">Danach arbeitet das Gerät auch ohne Verbindung und gleicht von selbst ab.</p>
    <p>${zurueck ? '<button type="button" class="b" id="kop-zur">Abbrechen</button> ' : ''}${g.eingerichtet ? '' : '<button type="button" class="b" id="kop-ohne">Ohne Server verwenden</button>'}</p></main>`;
  $('#f-code').autocapitalize = 'characters'; $('#f-code').autocomplete = 'off'; $('#f-apw').type = 'password';
  const weg = () => $('#kop [name=weg]:checked')?.value || 'netz';
  $$('#kop [name=weg]').forEach(r => r.addEventListener('change', () => $$('#kop [data-weg]').forEach(d => { d.hidden = d.dataset.weg !== weg(); })));
  /** Angaben zur Verbindung: Netzwerkadresse und/oder gewählter PC; über welchen Weg jetzt */
  const verbindung = () => {
    const x = { name: $('#f-name').value, weg: weg() === 'bt' ? 'bt' : '' };
    if (weg() === 'bt') { x.bt = btGewaehlt('kop-bt'); if (!x.bt) throw new Error('Bitte den PC wählen. Er muss in den Bluetooth-Einstellungen von Android gekoppelt sein.'); }
    else { x.adresse = $('#f-url').value.trim(); if (!x.adresse) throw new Error('Bitte die Adresse des Servers angeben.'); }
    return x;
  };
  const f = $('#kop > .fehler'), mitZertifikat = (tun, daten) => zertifikatFragen(d => { f.textContent = 'Verbinde …'; return tun(d).finally(() => { f.textContent = ''; }); }, daten);
  const koppeln = async daten => {
    f.textContent = 'Kopple …';
    try {
      let x;
      try { x = await mitZertifikat(SP.geraetKoppeln, daten); }
      catch (e) {      // eingerichtetes Gerät ohne Anmeldung des gebundenen Kontos: nur als neues Gerät nach dem Leeren
        if (!e.extra?.leeren) throw e;
        f.textContent = '';
        if (!await frage('Gerät leeren und neu koppeln', [e.message, ['schritt', 'Gerät leeren', 'Alle Daten und Konten auf diesem Gerät werden gelöscht'], ['schritt', 'Neu koppeln', 'Das Gerät meldet sich als neues Gerät am Server an']], 'Leeren und koppeln')) return;
        f.textContent = 'Kopple …';
        x = await mitZertifikat(SP.geraetKoppeln, { ...daten, leeren: true });
      }
      if (!x) return;
      await SP.lokalVerwerfen();
      anmeldung(`Gekoppelt${x.weg === 'bt' ? ' über Bluetooth' : ''}. Dieses Gerät gehört jetzt zum Konto von ${x.benutzer.name} – bitte mit dessen Passwort anmelden. Die Daten werden im Hintergrund geladen.`);
    } catch (e) { f.textContent = e.message; }
  };
  $('#kop').addEventListener('submit', e => { e.preventDefault(); try { if (!$('#f-code').value.trim()) throw new Error('Bitte den Kopplungscode eingeben.'); koppeln({ ...verbindung(), code: $('#f-code').value }); } catch (err) { f.textContent = err.message; } });
  $('#kop-anfordern').addEventListener('click', async () => {
    try {
      if (!$('#f-alogin').value.trim() || !$('#f-apw').value) throw new Error('Bitte Anmeldename und Passwort angeben.');
      f.textContent = 'Fordere an …';
      const x = await mitZertifikat(SP.geraetAnfragen, { ...verbindung(), login: $('#f-alogin').value.trim(), passwort: $('#f-apw').value }); if (!x) return;
      if (x.status === 'gekoppelt') { await SP.lokalVerwerfen(); return anmeldung(`Gekoppelt (Administrator, ohne Freigabe). Dieses Gerät gehört jetzt zum Konto von ${x.benutzer?.name || ''} – bitte mit dessen Passwort anmelden.`); }
      anfrageSeite(await SP.geraetStatus() || g);
    } catch (err) { f.textContent = err.message; }
  });
  $('#kop-zur')?.addEventListener('click', () => anmeldung());
  $('#kop-ohne')?.addEventListener('click', () => anmeldung('', true));
  $('#kop-qr').addEventListener('click', async () => {
    const { codeScan } = await import('./scan.js');
    const u = await codeScan({ titel: 'Kopplungs-QR scannen', hinweis: 'Den QR-Code in das Bild halten, den der Administrator unter Einstellungen › Geräte & Abgleich › Kopplung › „Gerät koppeln …“ anzeigt.', pruef: t => /^https?:\/\/[^\s#]+#k=[A-Za-z0-9-]{8,9}(&f=[0-9a-fA-F]{16,64})?$/.test(t.trim()) ? t.trim() : null });
    if (u) { $('#f-url').value = u.replace(/\/?#k=.*$/, ''); $('#f-code').value = u.replace(/^.*#k=/, '').replace(/&.*$/, ''); koppeln({ name: $('#f-name').value, qr: u }); }
  });
}
/** Die Anfrage wartet auf die Freigabe: regelmäßig nachfragen; ist sie freigegeben, hat sich das Gerät schon selbst gekoppelt */
let anfrageTakt = null;
async function anfrageSeite(g, meldung = '') {
  clearInterval(anfrageTakt);
  document.body.className = 'anmeldeseite';
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}<p><b>Kopplungscode angefordert.</b> <span id="anf-text">Die Anfrage wartet auf die Freigabe durch Administrator oder Projektleiter.</span></p>
    <p class="mut">Nach der Freigabe koppelt sich dieses Gerät von selbst. Es muss dafür den Server erreichen.</p>
    <p class="fehler" aria-live="polite"></p><div class="knopfreihe"><button type="button" class="b" id="anf-weg">Anfrage zurückziehen</button><button type="button" class="b primaer" id="anf-jetzt">Jetzt prüfen</button></div></main>`;
  const pruefen = async () => {
    if (!$('#anf-jetzt')) return clearInterval(anfrageTakt);
    try {
      const x = await SP.geraetAnfrage(); $('.fehler').textContent = '';
      if (x.status === 'gekoppelt') { clearInterval(anfrageTakt); await SP.lokalVerwerfen(); return anmeldung(`Freigegeben und gekoppelt. Dieses Gerät gehört jetzt zum Konto von ${x.benutzer.name} – bitte mit dessen Passwort anmelden.`); }
      if (x.status === 'offen') { $('#anf-text').textContent = `Die Anfrage${x.benutzer ? ' für ' + x.benutzer : ''} wartet auf die Freigabe durch Administrator oder Projektleiter.`; return; }
      clearInterval(anfrageTakt);
      koppelSeite(await SP.geraetStatus() || { ...g, anfrage: false }, x.status === 'abgelehnt' ? `Die Anfrage wurde abgelehnt${x.von ? ' (' + x.von + ')' : ''}.` : 'Die Anfrage gibt es nicht mehr. Bitte neu anfordern.');
    } catch (e) { $('.fehler').textContent = e.message; }
  };
  $('#anf-jetzt').addEventListener('click', pruefen);
  $('#anf-weg').addEventListener('click', async () => { clearInterval(anfrageTakt); try { await SP.geraetAnfrageWeg(); } catch (e) { /* bleibt am Server bis zur Ablehnung */ } koppelSeite(await SP.geraetStatus() || { ...g, anfrage: false }); });
  anfrageTakt = setInterval(pruefen, 8000); pruefen();
}
A.geraetKoppeln = async () => { const g = await SP.geraetStatus(); if (g) koppelSeite(g, '', true); };
function geraetName() { const u = navigator.userAgent; return (/(iPhone|iPad|Android|Windows|Macintosh|Linux)/.exec(u) || ['Gerät'])[0] + ' · ' + (/(Edg|Chrome|Firefox|Safari)\//.exec(u) || ['Browser', 'Browser'])[1]; }
async function passwortPflicht(versuche = null) {
  document.body.className = 'anmeldeseite';
  document.body.innerHTML = `<main class="anmelden"><h1>Eigenes Passwort festlegen</h1><p>${esc(S.benutzer.name)}, bitte lege jetzt dein persönliches Passwort fest (mindestens 12 Zeichen, gut sind drei oder vier Wörter). Das Startpasswort gilt danach nicht mehr.</p>
    <form id="pw">${felder([['alt', 'Startpasswort', 'text', { pflicht: true }], ['neu', 'Neues Passwort', 'text', { pflicht: true }], ['neu2', 'Neues Passwort wiederholen', 'text', { pflicht: true }]])}<p class="fehler"></p><button class="b primaer">Speichern</button></form></main>`;
  $$('input').forEach(i => { i.type = 'password'; });
  $('#pw').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = $('.fehler');
    try {
      pflicht(e.target); if (x.neu !== x.neu2) throw new Error('Die beiden neuen Passwörter stimmen nicht überein.');
      const r = await api('passwort', { methode: 'POST', daten: { alt: x.alt, neu: x.neu, geraet: geraetName(), browser: SP.browserKennung() } });
      await SP.sitzungSetzen(r, S.benutzer.login, x.neu); document.body.className = ''; appStarten(); fehlversucheZeigen(versuche);
    } catch (err) { f.textContent = err.message; }
  });
}
A.abmelden = async () => { if (!await verlassenFragen()) return; if (S.offen && !await frage('Abmelden', [['achtung', 'Noch nicht abgeglichen', mehrzahl(S.offen, 'Änderung', 'Änderungen'), 'auf diesem Gerät gespeichert, gesendet nach der nächsten Anmeldung']], 'Trotzdem abmelden')) return; await SP.abmelden(); location.hash = ''; anmeldung(); };

// ---------------------------------------------------------------- Rahmen und Navigation
// Symbol je Eintrag: nur im Aufbau „Wie die App“ sichtbar (Menü links), im klassischen Aufbau ausgeblendet
const MENUE = [['#/mein', 'Mein Bereich', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.2-3.4 4.3-5 8-5s6.8 1.6 8 5'], ['#/kalender', 'Kalender', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'], ['#/termine', 'Termine', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'],
  ['#/notdienst', 'Notdienst', 'M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21h4'],
  ['#/', 'Übersicht', 'M4 20V6l6-3v17M10 9h10v11H4M14 13h2M14 16h2M7 9v.01M7 13v.01M7 17v.01'], ['#/vorgaenge', 'Vorgänge', 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12l2 2 4-4M9 17h6'], ['#/wiki', 'Wiki', 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6'],
  ['#/listen', 'Listen', 'M8 6h12M8 12h12M8 18h12M4 6v.01M4 12v.01M4 18v.01'], ['#/statistik', 'Statistik', 'M4 20h16M7 20v-7M12 20V5M17 20v-10'], ['#/einstellungen', 'Einstellungen', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4']];
const menueSymbol = d => `<svg class="mi" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
/** Sprunglink (29.12.2026): der Fokus geht hinter die Navigation, im Auftrag hinter die Leiste links – ohne die Adresse zu ändern */
const inhaltAnfang = () => $('#au-inhalt') || haupt();
const zumInhalt = opt => { const z = inhaltAnfang(); if (!z) return; z.tabIndex = -1; z.focus(opt); };
A.zumInhalt = () => zumInhalt();
function rahmen() {
  document.body.innerHTML = `<a class="sprung" href="#haupt" data-a="zumInhalt">Zum Inhalt</a><header class="kopf"><a class="marke" href="#/mein">BMA Servicebuch</a><a id="kopf-zurueck" href="#/" aria-label="Zurück">‹</a><span id="kopf-titel" aria-hidden="true"><b></b><small></small></span>
    <button type="button" class="b menueknopf" id="menue-knopf" aria-expanded="false" aria-controls="menue-feld" aria-label="Menü" data-a="menueUmschalten">☰<span class="nurpc"> Menü</span></button>
    <nav aria-label="Hauptmenü" id="hauptmenue">${MENUE.map(([h, t, d]) => `<a href="${h}" data-nav="${h}">${menueSymbol(d)}<span>${t}</span></a>`).join('')}</nav>
    <button class="chip" id="chip" data-a="syncJetzt" title="Abgleich mit dem Server"></button>
    <span class="wer">${esc(S.benutzer.name)} <small>${esc(S.benutzer.rolle)}</small></span><button class="b klein abmelden" data-a="abmelden">Abmelden</button></header>
    <div id="menue-feld" class="menuefeld" role="dialog" aria-modal="true" aria-label="Menü" hidden><div class="mf-kopf"><b>${esc(S.benutzer.name)}</b> <small class="mut">${esc(S.benutzer.rolle)}</small></div>
      <nav aria-label="Hauptmenü (Handy)">${MENUE.map(([h, t]) => `<a href="${h}" data-nav="${h}">${t}</a>`).join('')}</nav>
      <div class="mf-fuss"><button type="button" class="b" data-a="abmelden">Abmelden</button><button type="button" class="b primaer" data-a="menueZu">Schließen</button></div></div>
    <aside id="nb-liste" aria-label="Liste" hidden></aside>
    <div id="nb-allein" hidden><button type="button" class="b klein" data-a="nbAllein" title="Liste ausblenden, bis du zur Liste zurückkehrst">${NB.S_ALLEIN} Seite allein öffnen</button></div>
    <main id="haupt" tabindex="-1"></main>${AP.fussmenue(MENUE.map(([h, t, d]) => [h, t, menueSymbol(d)]))}`;
  NB_ART = '';
  // Höhe der Kopfzeile für die fest stehenden Spalten (Listenspalte, Menü links im Aufbau „Wie die App“)
  const k = $('.kopf'), hoehe = () => document.documentElement.style.setProperty('--kopf-h', k.offsetHeight + 'px'); hoehe();
  if (window.ResizeObserver) new ResizeObserver(hoehe).observe(k);
  chip();
}
// Hauptmenü am Handy (seit 1.5.5 als Überlagerung): Knopf „☰“ rechts öffnet ein Feld über dem ganzen Bildschirm, Einträge groß im Daumenbereich;
// schließt bei Auswahl, Escape, „Schließen“ und Zurück-Taste. Die Seite dahinter scrollt nicht.
function menue(auf) {
  const f = $('#menue-feld'), b = $('#menue-knopf'); if (!f || !b) return;
  if (auf === !f.hidden) return;
  f.hidden = !auf; b.setAttribute('aria-expanded', String(auf)); document.body.style.overflow = auf ? 'hidden' : '';
  if (auf) { history.pushState({ menue: 1 }, ''); $('#menue-feld nav a.aktiv, #menue-feld nav a')?.focus({ preventScroll: true }); }
  else { if (history.state?.menue) history.back(); (MENUE_VON?.offsetParent || MENUE_VON?.closest('.fussmenue:not([hidden])') ? MENUE_VON : b).focus({ preventScroll: true }); }
}
let MENUE_VON = null;      // Knopf, der das Menü geöffnet hat (☰ oder „Mehr“ unten): dorthin geht der Fokus zurück
A.menueUmschalten = el => { MENUE_VON = el || null; menue($('#menue-feld')?.hidden ?? false); };
A.menueZu = () => menue(false);
addEventListener('popstate', () => { const f = $('#menue-feld'); if (f && !f.hidden) { f.hidden = true; document.body.style.overflow = ''; $('#menue-knopf')?.setAttribute('aria-expanded', 'false'); } });
addEventListener('hashchange', () => { const f = $('#menue-feld'); if (f && !f.hidden) { f.hidden = true; document.body.style.overflow = ''; $('#menue-knopf')?.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#menue-feld:not([hidden])')) menue(false); });
document.addEventListener('click', e => { if (e.target.id === 'menue-feld') menue(false); });
// Abgleich-Punkt gedrückt halten (oder Rechtsklick): Einstellungen › Geräte & Abgleich › Abgleich zur Fehlerdiagnose (seit 1.5.5)
let chipHalten = 0, chipLang = false;
document.addEventListener('pointerdown', e => { if (!e.target.closest('#chip')) return; chipLang = false; clearTimeout(chipHalten); chipHalten = setTimeout(() => { chipLang = true; location.hash = '#/einstellungen/abgleich'; }, 600); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, e => { if (e.target.closest?.('#chip')) clearTimeout(chipHalten); }));
document.addEventListener('click', e => { if (chipLang && e.target.closest('#chip')) { e.stopImmediatePropagation(); e.preventDefault(); chipLang = false; } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('#chip')) { e.preventDefault(); location.hash = '#/einstellungen/abgleich'; } });
export function chipNeu() { chip(); }
function chip() {
  const c = $('#chip'); if (!c) return;
  // Auf einem Gerät (S.geraet) kommen Kopplung/Netz/offene Daten aus /geraet/status (S.geraetSt); S.nurLokal heißt „Offline-Anmeldung“ und bleibt davon getrennt
  const { k, t, z } = chipZustand(chipEingang(S, S.geraet ? S.geraetSt : null));
  c.innerHTML = `<span class="lang">${esc(t)}</span><span class="kurz" aria-hidden="true">${z}</span>`; c.className = 'chip ' + k; c.setAttribute('aria-label', t + ' – antippen: jetzt abgleichen, gedrückt halten: Einstellungen › Geräte & Abgleich › Abgleich');
  c.title = (S.fehler ? S.fehler + '\n' : '') + (S.zuletzt ? 'Zuletzt abgeglichen: ' + S.zuletzt : 'Noch nicht abgeglichen') + (S.warte ? `\n${S.warte} Datei(en) warten auf das Hochladen` : '');
}
A.syncJetzt = () => SP.abgleich();
A.registrieren = async () => {
  const ok = await dialog('Zugang beantragen', `<p class="mut">Ein Administrator prüft den Antrag und gibt den Zugang frei.</p><div class="raster">${felder([['name', 'Vor- und Nachname', 'text', { pflicht: true, max: 80 }], ['login', 'Anmeldename', 'text', { pflicht: true, max: 40, platz: 'z. B. m.muster' }],
    ['passwort', 'Passwort (mindestens 12 Zeichen)', 'text', { pflicht: true }], ['bemerkung', 'Bemerkung (z. B. Abteilung)', 'textlang', { zeilen: 2, max: 300 }]], {}, 'rg-')}</div>`, {
    okText: 'Beantragen', beiOk: async d => { pflicht(d); const x = lesen(d); await api('registrieren', { methode: 'POST', daten: x }); }
  });
  if (ok) toast('Antrag gesendet. Du kannst dich anmelden, sobald ein Administrator den Zugang freigegeben hat.');
};
document.addEventListener('focusin', e => { if (e.target.id === 'rg-passwort') e.target.type = 'password'; });

let zeichnenTimer = null;
function neuZeichnenBald() { clearTimeout(zeichnenTimer); zeichnenTimer = setTimeout(() => { if (ungespeichert()) { zeichnenTimer = setTimeout(neuZeichnenBald, 3000); return; } const ae = document.activeElement; if (ae && (haupt()?.contains(ae) || nbFeld()?.contains(ae)) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) { ae.addEventListener('blur', () => neuZeichnenBald(), { once: true }); return; } if (!$('dialog[open]')) zeigenMitEingaben(); }, 400); }
/** Neuzeichnen, das der Benutzer nicht mit einem Knopf ausgelöst hat: angefangene Eingaben bleiben stehen */
function zeigenMitEingaben() { const el = haupt(), E = eingabenSichern(el); zeigen(true); eingabenHerstellen(el, E); }
let AUSLOESER = ''; for (const ev of ['click', 'change']) document.addEventListener(ev, () => { AUSLOESER = ev; }, true);      // Knopf (z. B. „Speichern“, „Eintragen“) oder Auswahl bzw. Häkchen
export function neuZeichnen() { if (AUSLOESER === 'change') zeigenMitEingaben(); else zeigen(true); }
UI.neuZeichnen = neuZeichnen; UI.neuZeichnenBald = neuZeichnenBald;
UI.ketteVon = ketteVon;      // Kopf der Anlage (anlage.js): ein direkter Import wäre ein Kreis anlage → auftrag → ibn → anlage

/** Fokus über das Neuzeichnen retten (Knöpfe, Auswahlfelder, Häkchen – Textfelder nicht: am Handy käme die Tastatur wieder hoch) */
const FOKUS_ZIELE = 'a[href],button,select,summary,input[type=checkbox],input[type=radio]';
/** Fokus vor dem Neuzeichnen merken: Kennung bzw. data-Attribute des Elements, sonst (z. B. Kopf eines aufklappbaren Blocks) seine Stelle unter
 *  den fokussierbaren Elementen der Seite. Textfelder nicht – dort würde die Schreibmarke springen. */
function fokusMerken(el) {
  const e = document.activeElement; if (!e || !el.contains(e) || !e.matches(FOKUS_ZIELE)) return null;
  const stelle = { tag: e.tagName, nr: [...el.querySelectorAll(FOKUS_ZIELE)].indexOf(e) };
  if (e.id) return { ...stelle, sel: '#' + CSS.escape(e.id) };
  const D = Object.keys(e.dataset).filter(k => k !== 'lp' && k !== 'testKennung').map(k => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(e.dataset[k])}"]`).join('');
  return { ...stelle, sel: D ? e.tagName.toLowerCase() + D : '' };
}
function fokusSetzen(el, f) {
  const ae = document.activeElement; if (ae && ae !== document.body) return;
  let z = null; try { z = f.sel ? el.querySelector(f.sel) : null; } catch (e) { /* Auswahl passt nicht mehr */ }
  if (!z) { const k = el.querySelectorAll(FOKUS_ZIELE)[f.nr]; if (k?.tagName === f.tag) z = k; }
  z?.focus({ preventScroll: true });
}
/** Seite zeichnen. still = Neuzeichnen an Ort und Stelle: Der Fokus eines Knopfs, Auswahlfelds oder Häkchens steht danach sofort wieder –
 *  im selben Zug, nicht erst über eine Zeitschaltung (in die Lücke fiel sonst der nächste Tabulator und landete im Menü; 13.12.2026).
 *  Die Zeitschaltungen bleiben für Ansichten, die ihren Inhalt erst nachladen. */
function zeigen(still = false) {
  const el = haupt(); if (!el) return;
  const L = nbFeld(), fokus = still ? fokusMerken(el) || (L && fokusMerken(L) && { ...fokusMerken(L), links: 1 }) : null;
  zeichnen(el, still);
  if (fokus?.links) { const setzen = () => fokusSetzen(nbFeld(), fokus); setzen(); setTimeout(setzen, 0); }
  else if (fokus) { const setzen = () => fokusSetzen(el, fokus); setzen(); setTimeout(setzen, 0); setTimeout(setzen, 120); }
}
// Befunde Teil E vom 18.12.2026 (E4): Eine neu geöffnete Seite beginnt oben; „zurück“ und „vor“ landen an der Stelle, an der man sie verlassen hat.
// Die Kennung des Verlaufseintrags steht in history.state.roll (neben vorhandenen Angaben wie „menue“).
const ROLL = rollMerker(); let rollHand = 0;
try { history.scrollRestoration = 'manual'; } catch (e) { /* alter Browser: ohne Wiederherstellen */ }
addEventListener('scroll', () => ROLL.merke(scrollY), { passive: true });
for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => { rollHand++; }, { passive: true, capture: true });
function rollZiel() {
  ROLL.merke(scrollY);      // letzte Stelle der Seite, die gerade verlassen wird
  const st = history.state && typeof history.state === 'object' ? history.state : null, r = ROLL.wechsel(st?.roll || '');
  if (r.neu) { try { history.replaceState({ ...(st || {}), roll: r.kennung }, ''); } catch (e) { /* z. B. Datei-Adresse */ } }
  return r.y;
}
/** Ansichten, die ihren Inhalt nachladen, sind beim ersten Rollen noch zu kurz: kurz nachfassen, solange der Benutzer nicht selbst rollt */
function rollNachfassen(y) {
  const hand = rollHand, da = history.state?.roll;
  for (const ms of [80, 250, 600, 1200]) setTimeout(() => { if (rollHand === hand && history.state?.roll === da && Math.abs(scrollY - y) > 2) scrollTo(0, y); }, ms);
}
function zeichnen(el, still) {
  const teile = (location.hash.replace(/^#\/?/, '') || '').split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });   // fehlerhaftes % bricht die Anzeige nicht ab
  const [seite, id, unter] = teile;
  if (location.hash === '' || location.hash === '#') { location.replace('#/mein'); return; }      // Startseite ist „Mein Bereich“ (Liste 14.12.2026, vorher seit 1.5.4 der Kalender); #/ bleibt die Übersicht
  const weiter = { auftraege: '#/vorgaenge/auftraege', einsaetze: '#/vorgaenge/instandsetzung', maengel: '#/listen' };      // alte Lesezeichen (bis 1.5.2)
  if (weiter[seite]) { if (seite === 'maengel') berichtWaehlen('maengel'); location.replace(weiter[seite]); return; }
  if (['einsatz', 'pruefung', 'ibn'].includes(seite) && id) { const v = hol(id), z = v && hol(v.auftrag) ? PH.zielRoute(v) : v ? `#/auftrag/-/phase-${v.id}` : null;   // Auftrag hier vorhanden (beschränkte Sicht), sonst Rahmen „Vorgang ohne Auftrag“
    if (z) { location.replace(z + '/' + (unter || ({ einsatz: 'bericht', pruefung: 'schritte' })[seite] || '')); return; } }   // 1.9.0/16.12.2026 (1.0b): nur noch die Auftragsansicht
  if (seite === 'vorgaenge' && !VG_ARTEN.hasOwnProperty(id || '')) { location.replace('#/vorgaenge/' + AU.tab); return; }
  const navZiel = '#/' + ({ einsatz: 'vorgaenge', auftrag: 'vorgaenge', kunde: '' }[seite] ?? seite ?? '');
  $$('[data-nav]').forEach(a => a.classList.toggle('aktiv', a.dataset.nav === navZiel)); menueZahl();
  // Wechsel nur des Unterreiters einer Anlage (z. B. Anlagentechnik › Netzteile): Position halten wie beim Neuzeichnen (seit 1.5.4)
  const pfad = [seite, id, unter].join('/');
  if (!still && seite === 'anlage' && pfad === letzterPfad && teile[3] !== undefined) still = true;
  const pfadAlt = letzterPfad; letzterPfad = pfad;
  const fokusInhalt = still && document.activeElement?.id === 'au-inhalt';      // Neuzeichnen nach dem Abgleich: Fokus am Inhalt nicht verlieren
  const pos = still ? scrollY : rollZiel(), zust = still ? zustandSichern(el) : null;   // Lastenheft 16.12. (1.1): Rollpositionen innen und offene Abschnitte halten
  // Höhe festhalten, solange neu gezeichnet wird und Abschnitte nachladen – sonst rutscht die Ansicht an den Seitenanfang (seit 1.5.4)
  clearTimeout(hoeheTimer); if (still) el.style.minHeight = el.offsetHeight + 'px'; else el.style.minHeight = '';
  if (!still) { const ae = document.activeElement; if (ae && /INPUT|TEXTAREA/.test(ae.tagName) && !nbFeld()?.contains(ae)) ae.blur(); }      // beim Wechsel der Seite bzw. des Reiters bleibt kein Textfeld aktiv (keine Tastatur am Handy); die Suche der Listenspalte bleibt
  // Ansicht „Nebeneinander“: Liste links, Seite rechts. Die Liste wird nur gezeichnet, wenn sie neu erscheint oder an Ort und Stelle neu gezeichnet wird – sonst bleiben Suche und Rollposition stehen.
  const L = nbFeld();
  if (L) {
    if (!['anlage', 'auftrag'].includes(seite)) NB_ALLEIN = false;      // „Seite allein öffnen“ gilt, bis man die Anlage bzw. den Auftrag verlässt
    const art = NB.art({ an: nbAn(), breit: NB_MQ.matches, allein: NB_ALLEIN, seite, id, unter }), neu = art !== NB_ART;
    NB_ART = art; NB_WAHL = art ? NB.gewaehlt(seite, id) : ''; document.body.classList.toggle('nb-an', !!art); L.hidden = !art; $('#nb-allein').hidden = !NB_WAHL; document.body.classList.toggle('nb-wahl-da', !!NB_WAHL);
    if (art === 'uebersicht') $$('[data-nav]').forEach(a => a.classList.toggle('aktiv', a.dataset.nav === '#/'));      // die Liste links gehört zur Übersicht: Menüpunkt bleibt markiert, solange eine Anlage offen ist
    if (!art) L.innerHTML = '';
    else { if (neu || still || !L.firstChild) { const y = neu ? 0 : L.scrollTop; nbListeZeichnen(L); L.scrollTop = y; } nbMarkieren(L); if (neu) L.querySelector('a[aria-current]')?.scrollIntoView({ block: 'nearest' }); }
  }
  try {
    if (!seite) uebersicht(el);
    else if (seite === 'anlage') { anlageAnsicht(el, id, unter || 'uebersicht', teile[3]); btHinweis(el, id); }
    else if (seite === 'pruefung') pruefungAnsicht(el, id, unter);
    else if (seite === 'ibn') ibnAnsicht(el, id, unter);
    else if (seite === 'auftrag') auftragSeite(el, id, unter, teile[3]);
    else if (seite === 'dokument') { const [did] = String(id || '').split('?'); dokumentAnsicht(el, did, { zurueck: herkunftLesen(location.hash), rahmen: h => rahmenFuer(el, h, 'dokumente') }); }
    else if (seite === 'plan') { const [pid, qs] = String(id || '').split('?'), q = new URLSearchParams(qs || ''); planAnsicht(el, pid, { springeZu: q.get('melder') || '', marker: q.get('marker') || '', zurueck: herkunftLesen(location.hash), vorgang: q.get('vorgang') || '', rahmen: h => rahmenFuer(el, h, 'plaene') }); }
    else if (seite === 'einsatz') einsatzAnsicht(el, id);
    else if (seite === 'vorgaenge') vorgaengeAnsicht(el, id, unter);
    else if (seite === 'kunde') kundeAnsicht(el, id);
    else if (seite === 'objekt') import('./objekt.js').then(m => { m.objektAnsicht(el, id); kopfMarkeEinsetzen(el, [id]); });
    else if (seite === 'listen') listenAnsicht(el);
    else if (seite === 'kundenimport') kundenImportAnsicht(el);
    else if (seite === 'wiki') wikiAnsicht(el, id);
    else if (seite === 'qr') qrOeffnen(el, id);
    else if (seite === 'mein') meinBereichAnsicht(el);
    else if (seite === 'kalender') kalenderAnsicht(el);
    else if (seite === 'notdienst') notdienstAnsicht(el);
    else if (seite === 'statistik') statistikAnsicht(el);
    else if (seite === 'termine') termineListe(el);
    else if (seite === 'einstellungen') einstellungenAnsicht(el, id || '', unter || '');
    else el.innerHTML = '<h1>Seite nicht gefunden</h1>';
  } catch (e) { console.error(e); el.innerHTML = `<h1>Fehler</h1><p class="fehler">${esc(e.message)}</p>`; }
  // Kopfmarke „⚠ n gleichzeitige Änderungen“ auf Datensatzseiten: zählt auch Felder ohne Formularfeld (Matrix, Checkliste); im Auftrag auch der geöffnete Schritt
  if (['kunde', 'anlage', 'auftrag'].includes(seite) && id) kopfMarkeEinsetzen(el, [id, String(unter || '').startsWith('phase-') ? unter.slice(6) : '']);
  zeilenMarkieren(el);
  beschriften(el);      // Karten sofort einordnen (nicht erst nach dem Zeichnen), damit die Seitenhöhe stimmt
  if (zust) zustandHerstellen(el, zust);
  if (still) { scrollTo(0, pos); hoeheTimer = setTimeout(() => { el.style.minHeight = ''; }, 2500); } else { scrollTo(0, pos); if (pos) rollNachfassen(pos); }
  aktuelleAnsicht = seite;
  // Tastatur und Vorlesen (29.12.2026): Der gewählte Link ist nach dem Wechsel weg – der Fokus beginnt am neuen Inhalt statt oben auf der Seite. Der Fenstertitel nennt die Stelle.
  if ((fokusInhalt || !still && pfadAlt !== null && pfadAlt !== pfad) && (!document.activeElement || document.activeElement === document.body) && !$('dialog[open]')) zumInhalt({ preventScroll: true });
  if (seite !== 'auftrag') { const h = $('h1', el), t = (h?.querySelector('.h1-text') || h)?.textContent.trim().replace(/\s+/g, ' ').slice(0, 80); document.title = t ? `${t} – BMA Servicebuch` : 'BMA Servicebuch'; }
  AP.leisteNeu();
  einblenden(el, NB.effekt({ an: !!NB_ART || document.documentElement.dataset.aufbau === 'app', still, alt: pfadAlt ? pfadAlt.split('/') : null, neu: pfad.split('/') }));
}

// ---------------------------------------------------------------- Übersicht (Wartungsverzeichnis)
const UE = { max: ZEILEN, suche: '', jahr: new Date().getFullYear(), tech: '', typ: '', filter: '', sort: 'kunde', wahl: null };      // wahl = Auswahl aus der Statistik (statistikseite.js: trifft)
/** Feld der Übersicht (seit 1.5.5 je Intervall 1–4 Felder): Zustand des Soll-Quartals; „monatlich“ = laufendes Quartal, in Vorjahren alle vier */
UI.qFeld = (...x) => qFeld(...x);
export function qFeld(f, qs, jahr) {
  let q = qs[f.q - 1];
  if (!f.q) { const jj = new Date().getFullYear(); q = jahr === jj ? qs[quartalVon(heute()) - 1] : jahr < jj ? (qs.every(x => x.s === 'ok' || x.s === '-') ? { s: 'ok' } : { s: 'offen' }) : (qs.find(x => x.s === 'plan') || qs[0]); }
  const s = q.s === '-' ? 'strich' : q.s;
  return `<span class="q ${s}" data-lf="${f.t}" title="${esc(f.t)}${f.q && !/^Q\d$/.test(f.t) ? ' (Q' + f.q + ')' : ''}: ${QTEXT[q.s]}${q.t ? ': ' + de(q.t.datum) : ''}${q.hinweis ? ' – ' + q.hinweis : ''}"><small>${esc(f.t)}</small><b>${q.s === '-' ? '–' : q.t?.datum ? de(q.t.datum).slice(0, 6) : q.s === 'ok' ? '✓' : '&nbsp;'}</b></span>`;
}
// ganze Zeile bzw. Karte der Übersicht öffnet die Anlage; eigene Ziele in der Zeile (Kunde, Marken, Knöpfe, Telefon) haben Vorrang
A.ueZeile = (el, e) => { if (e?.target.closest('a, button, input, select')) { const z = e.target.closest('a[href], button[data-a]'); if (z?.dataset.a && A[z.dataset.a]) A[z.dataset.a](z, e); else if (z?.href) location.href = z.href; return; } location.hash = '#/anlage/' + el.dataset.anlage; };
const QTEXT = { ok: 'Wartung durchgeführt', plan: 'Termin geplant', offen: 'Offen, ohne Termin', '-': 'Nicht erforderlich' };
function uebersicht(el) {
  const jq = quartalVon(heute()), jj = new Date().getFullYear();
  const s = klein(suchwort(UE.suche));
  const zeilen = [];
  // Anlagen ohne Wartungsvertrag (gekündigt, Spec 4.6) nur unter dem Filter „Ohne Wartungsvertrag“; ehemalige wie bisher nur unter „Ehemalige Anlagen“
  const passt = a => a.zusammengefuehrt ? false : UE.filter === 'ehemalig' ? a.ehemalig : UE.filter === 'ohnevertrag' ? !a.ehemalig && a.vertrag === F.OHNE_VERTRAG : UE.wahl ? !a.ehemalig || mitEhemaligen(UE.wahl) : F.mitVertrag(a);   // die Statistik zählt auch Anlagen ohne Vertrag
  const ausWahl = UE.wahl ? trifft(UE.wahl, UE.jahr) : null;
  let ohneV = 0;   // ausgeblendete Anlagen ohne Wartungsvertrag, die zu Suche und Technikerfilter passen (Legende, Leertext)
  const ausgeblendet = a => !a.ehemalig && !a.zusammengefuehrt && a.vertrag === F.OHNE_VERTRAG;
  for (const a of F.anlagen(a => passt(a) || ausgeblendet(a))) {
    const o = F.objektVon(a), k = F.kundeVon(a);
    const text = klein(ST.suchtextAnlage({ anlage: a, objekt: o, kunde: k, kunden: F.kundenVon(o).map(v => hol(v.kunde)).filter(Boolean), typ: F.typName(a.typ) }));   // Teil E (E3): auch Ansprechpartner, Telefon, Kundenanschrift, Hinweise
    if (s && !s.split(/\s+/).every(w => text.includes(w))) continue;
    if (UE.tech && a.techniker !== UE.tech || UE.typ && a.typ !== UE.typ || ausWahl && !ausWahl(a)) continue;
    if (!passt(a)) { ohneV++; continue; }
    const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, UE.jahr, q));
    if (UE.filter === 'offen' && !qs.some(q => q.s === 'offen')) continue;
    if (UE.filter === 'jetzt' && !(UE.jahr === jj && qs[jq - 1].s === 'offen')) continue;
    if (['ueber', 'f30', 'f90'].includes(UE.filter)) { const f = F.faelligVon(a, heute()); if (UE.filter === 'ueber' ? !f.ueber.length : !F.faelligIn(f, heute(), UE.filter === 'f30' ? 30 : 90)) continue; }
    if (UE.filter === 'maengel' && !F.offeneMaengel(a.id).length || UE.filter === 'auftraege' && !F.offeneAuftraege(a.id).length) continue;
    zeilen.push({ a, o, k, qs, mg: F.offeneMaengel(a.id).length, au: F.offeneAuftraege(a.id).length, off: qs.filter(q => q.s === 'offen').length });
  }
  const grund = (x, y) => sortDe(x.k?.name, y.k?.name) || sortDe(x.o?.name, y.o?.name) || sortDe(x.a.bez, y.a.bez);
  const SORT = { kunde: grund, nr: (x, y) => sortDe(x.k?.nr, y.k?.nr), ort: (x, y) => sortDe(x.o?.plz, y.o?.plz) || sortDe(x.o?.ort, y.o?.ort), tech: (x, y) => sortDe(x.a.techniker, y.a.techniker),
    faellig: (x, y) => y.off - x.off, maengel: (x, y) => y.mg - x.mg, auftraege: (x, y) => y.au - x.au, typ: (x, y) => sortDe(x.a.typ, y.a.typ) };
  zeilen.sort((x, y) => (SORT[UE.sort] || grund)(x, y) || grund(x, y));
  const tech = [...new Set(liste('anlage').map(a => a.techniker).filter(Boolean))].sort(sortDe);
  const typen = [...new Set([...liste('anlage').map(a => a.typ), UE.typ].filter(Boolean))].map(t => [t, F.typName(t)]).sort((x, y) => sortDe(x[1], y[1]));
  const nFilter = (UE.jahr !== jj) + !!UE.tech + !!UE.typ + !!UE.filter + (UE.sort !== 'kunde' && !!UE.sort);      // Teil E (E1): am Handy zeigt der Knopf „Filter“, wie viele gesetzt sind
  const links = el.id === 'nb-liste';
  const titel = `<div class="titelzeile ue-titel"><h1>Übersicht</h1><div class="knopfreihe"><button class="b" data-a="qrScannen">QR scannen</button>${F.volleSicht() ? '<button class="b" data-a="kundenImport">Kundenliste importieren</button>' : ''}${F.darf(1) && F.darfStamm('anlage') ? '<button class="b primaer" data-a="neueAnlage"><span class="nur-pc">＋ Neuer Kunde / neue Anlage</span><span class="nur-handy">＋ Neue Anlage</span></button>' : ''}</div></div>`;
  if (NB_ART && !links) { el.innerHTML = '<h1 class="nur-vorlesen">Übersicht</h1>' + NB.leer('uebersicht'); return; }      // „Nebeneinander“: die Liste steht links, hier ist noch nichts gewählt
  const werkzeug = `<div class="werkzeug" id="ue-werkzeug"${UE.auf ? ' data-auf' : ''}><input type="search" id="ue-suche" placeholder="Suchen ab 2 Zeichen: Kunde, Objekt, Ort, Anlage, Techniker …" value="${esc(UE.suche)}" data-i="ueSuche" aria-label="Suchen">
    <button type="button" class="b ue-filterknopf${nFilter ? ' aktiv' : ''}" data-a="ueFilterAuf" aria-expanded="${UE.auf ? 'true' : 'false'}" title="Jahr, Techniker, Filter und Sortierung">Filter${nFilter ? ` · ${nFilter}` : ''}</button><button type="button" class="b ue-legknopf" data-a="ueLegende" aria-expanded="${UE.leg ? 'true' : 'false'}" aria-label="Legende der Wartungsfelder" title="Legende der Wartungsfelder">?</button>
    <select data-c="ueJahr" aria-label="Jahr">${[...new Set([UE.jahr, jj - 2, jj - 1, jj, jj + 1])].sort().map(j => `<option ${j === UE.jahr ? 'selected' : ''}>${j}</option>`).join('')}</select>
    <select data-c="ueTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === UE.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <select data-c="ueTyp" aria-label="Anlagentyp"><option value="">Alle Typen</option>${typen.map(([v, t]) => `<option value="${esc(v)}" ${v === UE.typ ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <select data-c="ueFilter" aria-label="Filter">${[['', 'Alle Anlagen'], ['ueber', 'Überfällig'], ['f30', 'Fällig in 30 Tagen'], ['f90', 'Fällig in 90 Tagen'], ['offen', 'Mit offener Wartung im Jahr'], ['jetzt', `Jetzt fällig (Q${jq})`], ['maengel', 'Mit offenen Mängeln'], ['auftraege', 'Mit offenen Aufträgen'], ['ohnevertrag', 'Ohne Wartungsvertrag'], ['ehemalig', 'Ehemalige Anlagen']].map(([v, t]) => `<option value="${v}" ${UE.filter === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <select data-c="ueSort" aria-label="Sortieren" title="Sortieren">${[['kunde', 'Kunde'], ['nr', 'Kundennummer'], ['ort', 'PLZ/Ort'], ['typ', 'Anlagentyp'], ['tech', 'Techniker'], ['faellig', 'Offene Wartungen'], ['maengel', 'Offene Mängel'], ['auftraege', 'Offene Aufträge']].map(([v, t]) => `<option value="${v}" ${UE.sort === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${links ? '' : NB.schalter(false)}</div>
    ${UE.wahl ? `<div class="hinweis" id="ue-wahl"><span>Auswahl aus der Statistik: <b>${esc(auswahlText(UE.wahl, UE.jahr))}</b></span><span class="knopfreihe"><a class="b klein" href="#/statistik">Zur Statistik</a><button type="button" class="b klein" data-a="ueWahlWeg">Auswahl aufheben</button></span></div>` : ''}
    <p class="legende ue-legende${UE.leg ? ' auf' : ''}"><span class="ue-leg"><span class="q ok">Q</span> durchgeführt <span class="q plan">Q</span> Termin geplant <span class="q offen">Q</span> offen ohne Termin <span class="q strich">–</span> nicht erforderlich · </span>${mehrzahl(zeilen.length, 'Anlage', 'Anlagen')}${ohneV && UE.filter !== 'ehemalig' && UE.filter !== 'ohnevertrag' ? ` <span class="mut">(${ohneV} ohne Wartungsvertrag ausgeblendet – Filter „Ohne Wartungsvertrag“${zeilen.length ? ' <button type="button" class="b mini imtext" data-a="ueOhneVertrag">anzeigen</button>' : ''})</span>` : ''}</p>`;
  const leer = zeilen.length ? '' : `<p class="leer">${liste('anlage').length ? `Keine Anlage passt zur ${UE.wahl || UE.tech || UE.typ || UE.filter ? 'Auswahl' : 'Suche'}.${ohneV && UE.filter !== 'ehemalig' && UE.filter !== 'ohnevertrag' ? ` ${ohneV === 1 ? 'Eine passende Anlage ohne Wartungsvertrag ist' : `${ohneV} passende Anlagen ohne Wartungsvertrag sind`} ausgeblendet – Filter „Ohne Wartungsvertrag“ wählen. <button type="button" class="b klein imtext" data-a="ueOhneVertrag">anzeigen</button>` : ''}` : 'Noch keine Anlagen. Lege mit „Neuer Kunde / neue Anlage“ die erste an oder lies mit „Kundenliste importieren“ eine Kundenliste ein.'}</p>`;
  if (links) {      // Listenspalte: dieselben Einträge kompakt; die Wartungsfelder (qFeld) unverändert
    el.innerHTML = `${nbKopf('Übersicht', '<button class="b" data-a="qrScannen">QR scannen</button>', (F.volleSicht() ? '<button class="b" data-a="kundenImport">Kundenliste importieren</button>' : '') + (F.darf(1) && F.darfStamm('anlage') ? '<button class="b primaer" data-a="neueAnlage">＋ Neue Anlage</button>' : ''))}${werkzeug}
      <ul class="nb-eintraege" aria-label="Anlagen">${zeilen.slice(0, UE.max).map(({ a, o, k, qs, mg, au }) => `<li><a href="#/anlage/${a.id}" data-nb="${a.id}"${a.id === NB_WAHL ? ' aria-current="true"' : ''}>
        <span class="nb-e1"><b>${esc(k?.name || '–')}</b>${mg ? ` <span class="marke rot">${mg} ${mg === 1 ? 'Mangel' : 'Mängel'}</span>` : ''}${au ? ` <span class="marke gelb">${au} ${au === 1 ? 'Auftrag' : 'Aufträge'}</span>` : ''}</span>
        <span class="nb-e2">${esc([o?.name, o?.ort].filter(Boolean).join(' · '))}</span>
        <span class="nb-e3"><span class="mut">${esc(a.bez || F.typName(a.typ))}${a.techniker ? '<br>' + esc(a.techniker) : ''}</span>
        <span class="qfelder" style="--n:${F.felderVon(a).length}">${F.felderVon(a).map(f => qFeld(f, qs, UE.jahr)).join('')}</span></span></a></li>`).join('')}</ul>${mehrZeilen(zeilen.length, UE.max, 'ueMehr', 'Anlagen')}${leer}`;
    return;
  }
  el.innerHTML = `${titel}
    ${werkzeug}
    <div class="tabelle-rahmen"><table class="liste ue k-ue"><thead><tr><th>Kunde</th><th>Objekt</th><th>Anlage</th><th>Wartung ${UE.jahr}</th><th>Intervall</th><th>Techniker</th><th>Mängel</th><th>Aufträge</th><th></th></tr></thead><tbody>
    ${zeilen.slice(0, UE.max).map(({ a, o, k, qs, mg, au }) => `<tr data-anlage="${a.id}" data-a="ueZeile"><td><b>${k ? `<a href="#/kunde/${k.id}" class="kundelink">${esc(k.name || '–')}</a>` : '–'}</b><br><small class="mut">${esc(k?.nr || '')}</small></td><td>${o ? `<a href="#/objekt/${o.id}">${esc(o.name || '–')}</a>` : ''}${o?.ort ? `<span class="nur-karte mut"> · ${esc(o.ort)}</span>` : ''}<br><small class="mut">${esc(F.anschrift(o))}</small>${o?.hname && klein(o.hname) !== 'keine' ? `<br><small>${esc(o.hname)}${o.htel ? ' · <a href="tel:' + esc(o.htel.replace(/[^\d+]/g, '')) + '">' + esc(o.htel) + '</a>' : ''}</small>` : ''}</td>
      <td><a href="#/anlage/${a.id}">${esc(a.bez || F.typName(a.typ))}</a>${a.bez && a.typ ? `<span class="nur-karte mut"> · ${esc(a.typ)}</span>` : ''}<br><small class="mut">${esc(F.typName(a.typ))}${a.vertrag ? ' · ' + esc(a.vertrag) : ''}</small></td>
      <td class="qzelle"><div class="qfelder" style="--n:${F.felderVon(a).length}">${F.felderVon(a).map(f => qFeld(f, qs, UE.jahr)).join('')}</div></td>
      <td><small>${esc(F.planText(a))}${a.zeit ? '<br>' + esc(String(a.zeit).replace('.', ',')) + ' h' : ''}</small></td>
      <td>${esc(a.techniker || '')}</td><td>${mg ? `<a class="marke rot" href="#/anlage/${a.id}/maengel" title="offene Mängel">${mg}<span class="nur-karte"> ${mg === 1 ? 'Mangel' : 'Mängel'}</span></a>` : ''}</td><td>${au ? `<a class="marke gelb" href="#/anlage/${a.id}/vorgaenge" title="offene Aufträge">${au}<span class="nur-karte"> ${au === 1 ? 'Auftrag' : 'Aufträge'}</span></a>` : ''}</td>
      <td class="aktionen">${F.darf(1) ? `<button class="b klein" data-a="terminPlanen" data-id="${a.id}">Termin planen</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>${mehrZeilen(zeilen.length, UE.max, 'ueMehr', 'Anlagen')}${leer}`;
}
/** nach der Suche: das neu gezeichnete Suchfeld bekommt den Fokus zurück */
const insFeld = id => { const i = $(id); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
const ueNeu = () => { UE.max = ZEILEN; uebersicht(listenOrt()); };   // andere Suche, Filter oder Sortierung: wieder von vorn
A.ueSuche = el => tippen(UE, el.value, () => { if (!$('#ue-suche')) return; ueNeu(); insFeld('#ue-suche'); });
A.ueMehr = el => { UE.max = neueZahl(el); neuZeichnen(); };
A.ueJahr = el => { UE.jahr = +el.value; ueNeu(); };
A.ueTech = el => { UE.tech = el.value; ueNeu(); };
A.ueTyp = el => { UE.typ = el.value; ueNeu(); };
/** Sprung aus der Statistik: Filter der Übersicht setzen, Suche leeren, Seite öffnen */
UI.uebersichtWaehlen = x => { Object.assign(UE, { max: ZEILEN, suche: '', sort: 'kunde' }, x); location.hash = '#/'; };
A.ueWahlWeg = () => { Object.assign(UE, { wahl: null, jahr: new Date().getFullYear(), tech: '', typ: '', filter: '' }); ueNeu(); };
A.ueFilter = el => { UE.filter = el.value; ueNeu(); };
A.ueFilterAuf = () => { UE.auf = !UE.auf; uebersicht(listenOrt()); };      // Teil E (E1): Jahr, Techniker, Filter, Sortierung am Handy hinter einem Knopf
A.ueLegende = () => { UE.leg = !UE.leg; uebersicht(listenOrt()); };
A.ueOhneVertrag = () => { UE.filter = 'ohnevertrag'; ueNeu(); };      // Teil E (E3): ausgeblendete Treffer mit einem Tipp zeigen, die Suche bleibt stehen
A.ueSort = el => { UE.sort = el.value; ueNeu(); };

// ---------------------------------------------------------------- Termin planen
/** Felder nach der Art: Wartung/Inspektion mit Jahr und Quartal (Datum freiwillig), alles andere nur mit Datum (Pflicht) */
function terminFelder(d) {
  const art = $('#f-art', d), datum = $('#f-datum', d), stern = datum.closest('label').querySelector('span');
  const stellen = () => {
    const mitQ = F.terminMitQuartal(art.value);
    for (const k of ['jahr', 'quartal']) { const f = $('#f-' + k, d); f.required = mitQ; f.closest('label').hidden = !mitQ; }
    datum.required = !mitQ; stern.firstChild.data = mitQ ? 'Datum' : 'Datum *';
  };
  art.addEventListener('change', stellen); stellen();
}
export async function terminDialog(aid, t = null, datum = '') {
  const a = hol(aid), jj = new Date().getFullYear();
  const w = t || (datum ? { jahr: jahrVon(datum), quartal: quartalVon(datum), datum, art: 'Wartung', techniker: a.techniker || S.benutzer.name } : { jahr: UE.jahr, quartal: quartalVon(heute()), art: 'Wartung', techniker: a.techniker || S.benutzer.name });
  const ok = await dialog(t ? 'Termin bearbeiten' : 'Termin planen', `<p class="mut">${esc(F.anlageTitel(a))}</p><div class="raster">${felder([
    ['art', 'Art', 'wahl', { werte: F.terminArten('anlage'), pflicht: true }],
    ['jahr', 'Jahr', 'wahl', { werte: [jj - 1, jj, jj + 1, jj + 2].map(String), pflicht: true }],
    ['quartal', 'Quartal (manuell wählbar)', 'wahl', { werte: [['1', 'Q1'], ['2', 'Q2'], ['3', 'Q3'], ['4', 'Q4']], pflicht: true }],
    ['datum', 'Datum', 'datum'], ['zeit', 'Uhrzeit', 'zeit'],
    ['techniker', 'Techniker', 'liste', { werte: F.techniker }], ['notiz', 'Notiz', 'textlang', { zeilen: 2 }]], { ...w, jahr: String(w.jahr || jahrVon(w.datum)), quartal: String(w.quartal || quartalVon(w.datum || heute())) })}</div>`,
    {
      knoepfe: `${t ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
      beiOk: d => {
        const x = lesen(d); pflicht(d);
        const mitQ = F.terminMitQuartal(x.art);      // Quartal nur bei Prüfungsterminen, sonst zählt allein das Datum
        if (mitQ && x.datum && (jahrVon(x.datum) !== +x.jahr)) throw new Error('Das Datum liegt nicht im gewählten Jahr.');
        if (!F.darfTermin({ techniker: x.techniker }) || (t && !F.darfTermin(t))) throw new Error('Diesen Termin darfst du nicht planen: nur eigene Termine (als Techniker eingetragen). Einstellungen › Benutzer & Rechte › Rechte.');
        speichere('termin', t?.id, { anlage: aid, jahr: mitQ ? +x.jahr : jahrVon(x.datum), quartal: mitQ ? +x.quartal : '', datum: x.datum, zeit: x.zeit, art: x.art, techniker: x.techniker, notiz: x.notiz, erledigt: t?.erledigt || false });
      }
    }, terminFelder);
  if (ok === 'weg') { if (!await frage('Termin löschen', 'Diesen Termin löschen?', 'Löschen')) return; loesche(t.id); toast('Termin gelöscht.'); }
  else if (ok) toast('Termin gespeichert.');
  if (ok) neuZeichnen();
}
A.terminPlanen = el => terminDialog(el.dataset.id);
A.terminBearbeiten = async el => { const t = hol(el.dataset.id); if (t?.auftrag || t?.serie) { await (await import('./termine.js')).terminDialog(t); UI.neuZeichnen(); return; } return terminDialog(t.anlage, t); };   // 1.9.0: Auftrags- und Serientermine (Ausnahme, Absage) im Termindialog des Auftrags

// ---------------------------------------------------------------- Kunde, Objekt, Anlage anlegen und bearbeiten
const KFELD = [['name', 'Kunde (Name)', 'text', { pflicht: true }], ['nr', 'Kundennummer', 'text', { pflicht: true }], ['strasse', 'Straße und Hausnummer', 'text', { pflicht: true }], ['plz', 'PLZ', 'text', { pflicht: true, max: 10 }], ['ort', 'Ort', 'text', { pflicht: true }]];
const KFELD_MEHR = [['telefon', 'Telefon (Zentrale)', 'text'], ['email', 'E-Mail', 'text']];      // Teil E (E9): freiwillig – in „Kunde bearbeiten“ und seit dem 19.12.2026 auch in den Dialogen „Neuer Kunde“
const OFELD = () => [['name', 'Objekt (Bezeichnung)', 'text', { pflicht: true }], ['strasse', 'Straße und Hausnummer', 'text', { pflicht: true }], ['plz', 'PLZ', 'text', { pflicht: true, max: 10 }], ['ort', 'Ort', 'text', { pflicht: true }], ['zone', 'Fahrzone', 'wahl', { werte: F.listen().zone }]];
const HFELD = [['hname', 'Hauptansprechpartner (Name)', 'text', { pflicht: true, hilfe: 'Gibt es keinen, „keine“ eintragen.' }], ['htel', 'Telefon', 'tel', { hilfe: 'Nötig, wenn ein Ansprechpartner genannt ist.' }], ['hmail', 'E-Mail', 'email']];
export const AFELD = (typ) => [['typ', 'Anlagentyp', 'wahl', { werte: Object.entries(F.KAT.typen).map(([k, v]) => [k, v.name]), pflicht: true }], ['bez', 'Bezeichnung der Anlage', 'text', { pflicht: true, platz: 'z. B. BMA Haupthaus' }],
  ['anr', 'Anlagennummer', 'text'], ['vertrag', 'Vertragsart', 'wahl', { werte: F.listen().vertrag, pflicht: true }], ['zeit', 'Wartungszeit im Jahr (h)', 'zahl'],
  ['techniker', 'Zuständiger Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker }],
  ['hersteller', 'Hersteller der Zentrale', 'liste', { werte: () => (typ === 'EMA' ? F.listen().emaHersteller : F.listen().hersteller).map(x => x[0]) }],
  ['modell', 'Typ der Zentrale', 'liste', { nach: { feld: 'hersteller', gruppen: () => typ === 'EMA' ? F.listen().emaHersteller : F.listen().hersteller } }], ['standort', 'Standort der Zentrale', 'text'], ['firmware', 'Firmware-/Softwarestand', 'text']];
/** Wartungsintervall und Monat der ersten Wartung im Jahr (seit 1.5.4 statt der vier Quartalshaken; daraus werden die Soll-Quartale berechnet) */
export function sollFeld(a = {}) {
  const p = F.planVon(a), alt = !F.planPasst(a), fest = [1, 3, 4, 6, 12, 24, 36], eigen = !!p.iv && !fest.includes(p.iv);
  const wahl = alt ? 'alt' : eigen ? 'x' : String(p.iv);
  const o = (v, t) => `<option value="${v}" ${wahl === String(v) ? 'selected' : ''}>${t}</option>`;
  return `<label class="feld"><span>Wartungsintervall</span><select data-plan="iv" data-c="planWahl">${alt ? o('alt', 'wie bisher: ' + esc(F.planText(a))) : ''}${o(0, 'keine Wartung')}${fest.map(m => o(m, m === 1 ? '1 Monat' : `${m} Monate`)).join('')}${o('x', 'anderes Intervall …')}</select></label>
    <label class="feld" ${eigen ? '' : 'hidden'}><span>Intervall in Monaten</span><input data-plan="eigen" inputmode="numeric" value="${eigen ? p.iv : ''}"></label>
    <label class="feld"><span>Erste Wartung im Jahr</span><select data-plan="start" ${p.iv > 3 && !alt ? '' : 'disabled'}>${F.MONATSNAMEN.map((m, n) => `<option value="${n + 1}" ${p.start === n + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select><small class="mut">Die weiteren Wartungen folgen im gewählten Abstand.</small></label>`;
}
A.planWahl = el => { const d = el.closest('dialog, .raster'), v = el.value, e = $('[data-plan="eigen"]', d);
  e.closest('label').hidden = v !== 'x'; $('[data-plan="start"]', d).disabled = v === 'alt' || (v !== 'x' && +v <= 3); if (v === 'x') e.focus(); };
/** → { soll, intervall, start } aus dem Dialog; „wie bisher“ lässt einen unregelmäßigen Bestand unverändert */
export const sollLesen = (d, a = {}) => {
  const v = $('[data-plan="iv"]', d).value;
  if (v === 'alt') return { soll: a.soll, intervall: a.intervall ?? null, start: a.start ?? null };
  const iv = v === 'x' ? parseInt($('[data-plan="eigen"]', d).value, 10) : +v;
  if (v === 'x' && !(iv >= 1 && iv <= 120)) throw new Error('Wartungsintervall: 1 bis 120 Monate.');
  const start = iv > 3 ? +$('[data-plan="start"]', d).value : 1;
  return { soll: F.sollAus(iv, start), intervall: iv || null, start: iv ? start : null };
};

/** Anlagendialoge (27.12.2026): Hersteller- und Typliste folgen dem Anlagentyp, das Wartungsintervall dem Vertrag („Kein Wartungsvertrag“ → keine Wartung, zurück → voriges) */
export function anlageFolgt(d, praefix) {
  let vorher = '';
  d.addEventListener('change', e => {
    if (e.target.id === praefix + 'typ') for (const k of ['hersteller', 'modell']) {
      const feld = $('#' + praefix + k, d)?.closest('.feld'), w = Object.fromEntries(['hersteller', 'modell'].map(x => [x, $('#' + praefix + x, d)?.value || '']));
      if (feld) feld.outerHTML = felder(AFELD(e.target.value).filter(f => f[0] === k), w, praefix);
    }
    if (e.target.id !== praefix + 'vertrag') return;
    const iv = $('[data-plan="iv"]', d), ohne = e.target.value === F.OHNE_VERTRAG;
    if (ohne === (iv.value === '0')) return;
    if (ohne) { vorher = iv.value; iv.value = '0'; } else if (vorher) iv.value = vorher; else return;
    A.planWahl(iv);
  });
}
/** Vertrag, Intervall und Wartungszeit der Anlagendialoge prüfen → Wartungszeit als Zahl oder null */
export function anlagePruefen(d, x, soll) {
  const zeit = AG.zahlAngabe(x.zeit, 'Wartungszeit im Jahr', { min: 0, max: 2000 });
  if (!soll.some(Boolean) && x.vertrag !== F.OHNE_VERTRAG) throw new Error('Wähle ein Wartungsintervall (ohne Wartungsvertrag: „keine Wartung“ möglich).');
  bestaetigen(d, AG.vertragFrage(x.vertrag, soll, F.OHNE_VERTRAG));
  return zeit || null;
}
/** Anschrift und E-Mail von Kunde und Objekt */
const adressePruefen = (d, x, wer, alt = {}) => {   // alt: bisheriger Datensatz – unveränderte ältere Angaben sperren das Speichern nicht
  if (x.email !== alt.email && !F.NICHTS.test(x.email || '') && !AG.mailOk(x.email)) throw new Error(`${wer}: Die E-Mail-Adresse sieht nicht gültig aus.`);
  bestaetigen(d, x.plz === alt.plz || AG.plzOk(x.plz) ? '' : `${wer}: Die PLZ „${x.plz}“ hat nicht fünf Ziffern.`);
};

// ---------- Eigenständige Anlegen-Dialoge (1.8.0, Spec A5): aus jeder Auswahl „＋ Neu“; Rückgabe: Kennung oder null
/** Neuen Kunden, neues Objekt bzw. neue Anlage anlegen; vorgabe.name = Suchtext, vorgabe.kunde = Kundenfilter der Auswahl */
export async function neuAnlegen(art, vorgabe = {}) {
  if (art === 'kunde') return kundeDialog(vorgabe);
  if (art === 'objekt') return objektDialog(vorgabe);
  if (art === 'termin') return (await import('./termine.js')).terminDialog(null, vorgabe);   // 1.9.0 (B11)
  if (art === 'auftrag') return (await import('./anlage.js')).auftragDialog(null, vorgabe.anlage || '', vorgabe);
  return anlageDialog(vorgabe);
}
export async function kundeDialog({ name = '' } = {}) {
  let id = null;
  await dialog('Neuer Kunde', `<div class="raster">${felder([...KFELD, ...KFELD_MEHR], { name }, 'nd-')}</div>`, {
    beiOk: d => { pflicht(d); const k = lesen(d); adressePruefen(d, k, 'Kunde');
      if (liste('kunde', x => F.kundeAktiv(x) && klein(x.nr) === klein(k.nr)).length && !d._doppelt) { d._doppelt = true; throw new Error(`Die Kundennummer ${k.nr} gibt es schon. Ist das richtig, noch einmal auf „Speichern“ klicken.`); }
      id = speichere('kunde', null, k); F.NEU_IN_SITZUNG.add(id); }
  });
  return id;
}
export async function objektDialog({ name = '', kunde = '' } = {}) {
  let id = null;
  await dialog('Neues Objekt', `<div class="raster">${kunde ? `<p class="feld breit mut">Verbunden mit ${esc(hol(kunde)?.name || 'dem Kunden')} als Betreiber (auf der Objektseite änderbar).</p>` : ''}${felder(OFELD(), { name, ...VB.objektVorgabe(hol(kunde)) }, 'nd-')}</div>`, {      // Vorgabe 19.12.2026 (22:20): Anschrift und Fahrzone des Kunden stehen schon da
    beiOk: d => { pflicht(d); adressePruefen(d, lesen(d), 'Objekt'); id = speichere('objekt', null, { ...lesen(d), ...(kunde ? ST.verbindung(kunde, { rolle: 'Betreiber' }) : {}) }); }
  });
  return id;
}
export async function anlageDialog({ name = '', kunde = '', objekt = '' } = {}) {
  let id = null;
  await dialog('Neue Anlage', `<div class="raster"><div class="feld breit"><span>Objekt</span>${wahlFeld('nd-objekt', 'objekt', objekt, { kunde, pflicht: true })}</div>
    <div class="feld breit"><span>Vertragskunde</span>${wahlFeld('nd-kunde', 'kunde', kunde, { leer: '– kein Vertragskunde –' })}</div>${felder(AFELD('BMA'), { typ: 'BMA', bez: name || F.KAT.typen.BMA?.name || '', techniker: S.benutzer.name }, 'nd-')}${sollFeld({})}</div>`, {
    breit: true, beiOk: d => { pflicht(d); const a = lesen(d), plan = sollLesen(d), oid = $('#nd-objekt', d).value;
      if (!oid) throw new Error('Bitte ein Objekt auswählen (oder mit „＋ Neu“ anlegen).');
      const zeit = anlagePruefen(d, a, plan.soll);
      if (a.anr && liste('anlage', x => !x.zusammengefuehrt && x.anr && klein(x.anr) === klein(a.anr)).length) throw new Error('Diese Anlagennummer gibt es schon.');
      id = speichere('anlage', null, { ...a, zeit, objekt: oid, kunde: $('#nd-kunde', d).value || '', soll: plan.soll, intervall: plan.intervall, start: plan.start, gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: heute() }); }
  }, d => {      // Vorgabe 19.12.2026 (22:20): die Bezeichnung ist mit dem Namen des Anlagentyps vorbelegt und folgt ihm, bis sie jemand selbst schreibt
    let vorschlag = name ? '' : F.KAT.typen.BMA?.name || '';
    anlageFolgt(d, 'nd-');
    d.addEventListener('change', e => { if (e.target.id !== 'nd-typ') return; const b = $('#nd-bez', d), neu = F.KAT.typen[e.target.value]?.name || ''; if (b) { b.value = VB.folgtArt(b.value, vorschlag, neu); vorschlag = neu; } });
  });
  return id;
}

A.neueAnlage = async el => {
  const html = `${anleitungLink('bedienung-erste-schritte')}<div class="schritt"><h3>1. Kunde</h3><div class="feld breit"><span>Kunde</span>${wahlFeld('nk-k', 'kunde', '', { leer: 'Neuer Kunde', aktion: 'nkKunde', knopf: 'Vorhandenen Kunden auswählen' })}</div><div class="raster" id="nk-kf">${felder([...KFELD, ...KFELD_MEHR], {}, 'k-')}</div></div>
    <div class="schritt"><h3>2. Objekt und Ansprechpartner</h3><div class="feld breit" id="nk-ow" hidden><span>Objekt</span>${wahlFeld('nk-o', 'objekt', '', { leer: 'Neues Objekt', aktion: 'nkObjekt', knopf: 'Vorhandenes Objekt auswählen' })}</div><div class="raster" id="nk-of"><div class="feld breit"><button type="button" class="b klein" data-a="wieKunde">wie Kunde</button> <small class="mut">übernimmt Name und Anschrift des Kunden</small></div>${felder(OFELD(), {}, 'o-')}${felder(HFELD, {}, 'o-')}</div></div>
    <div class="schritt"><h3>3. Anlage und Vertrag</h3><div class="raster" id="nk-af">${felder(AFELD('BMA'), { typ: 'BMA', bez: F.KAT.typen.BMA?.name || '', techniker: S.benutzer.name }, 'a-')}${sollFeld({})}</div></div>
    <p class="mut">Bitte alle Pflichtfelder ausfüllen. Wenn es nichts gibt, „keine“ eintragen.</p>`;
  const ok = await dialog('Neuer Kunde / neue Anlage', html, {
    breit: true, beiOk: d => {
      const kid0 = $('#nk-k', d).value, oid0 = $('#nk-o', d).value;
      if (!kid0) pflicht($('#nk-kf', d)); if (!oid0) pflicht($('#nk-of', d)); pflicht($('#nk-af', d));
      const k = lesen($('#nk-kf', d)), o = lesen($('#nk-of', d)), a = lesen($('#nk-af', d)), plan = sollLesen(d), soll = plan.soll;
      if (!kid0 && liste('kunde', x => F.kundeAktiv(x) && klein(x.nr) === klein(k.nr)).length && !d._doppelt) { d._doppelt = true; throw new Error(`Die Kundennummer ${k.nr} gibt es schon. Ist das richtig, noch einmal auf „Speichern“ klicken.`); }
      const partner = !oid0 && !!o.hname && !F.NICHTS.test(o.hname.trim());      // „keine“ ist keine Person
      if (partner && !o.htel) throw new Error('Bitte das Telefon des Ansprechpartners eintragen (oder beim Namen „keine“).');
      if (partner && !AG.mailOk(o.hmail)) throw new Error('Ansprechpartner: Die E-Mail-Adresse sieht nicht gültig aus.');
      if (!kid0) adressePruefen(d, k, 'Kunde'); if (!oid0) adressePruefen(d, o, 'Objekt');
      const zeit = anlagePruefen(d, a, soll);
      if (a.anr && liste('anlage', x => !x.zusammengefuehrt && x.anr && klein(x.anr) === klein(a.anr)).length) throw new Error('Diese Anlagennummer gibt es schon.');
      const kid = kid0 || speichere('kunde', null, k);
      if (!kid0) F.NEU_IN_SITZUNG.add(kid);   // neu angelegter Kunde bleibt in dieser Sitzung erreichbar, auch wenn er (noch) keine Anlage hat
      const oid = oid0 || speichere('objekt', null, { ...ST.verbindung(kid, { rolle: 'Betreiber' }), name: o.name, strasse: o.strasse, plz: o.plz, ort: o.ort, zone: o.zone, ...(partner ? { kontakte: [{ name: o.hname, telefon: o.htel, email: o.hmail, haupt: true }], hname: o.hname, htel: o.htel, hmail: o.hmail } : {}) });
      const aid = speichere('anlage', null, { ...a, zeit, objekt: oid, kunde: kid, soll, intervall: plan.intervall, start: plan.start, gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: heute() });
      if (kid0 && F.ausblendungAufheben(hol(kid0), hol(aid))) speichere('kunde', kid0, { ausgeblendet: null });   // bewusst neue Anlage mit Vertrag: Kunde nicht mehr ausgeblendet
      return aid;
    }
  }, d => {
    anlageFolgt(d, 'a-'); let vorschlag = F.KAT.typen.BMA?.name || '';      // Bezeichnung folgt dem Anlagentyp wie in „Neue Anlage“
    d.addEventListener('change', e => { if (e.target.id !== 'a-typ') return; const b = $('#a-bez', d), neu = F.KAT.typen[e.target.value]?.name || ''; b.value = VB.folgtArt(b.value, vorschlag, neu); vorschlag = neu; });
    if (el?.dataset?.kunde) wahlSetzen($('#nk-k', d).closest('.suchwahl'), el.dataset.kunde); });      // von der Kundenseite: Kunde vorgewählt
  if (ok) { toast('Anlage angelegt.'); location.hash = `#/anlage/${ok}/technik`; }
};
A.nkKunde = el => {
  const d = el.closest('dialog'), kid = el.value, of = $('#nk-o', d).closest('.suchwahl');
  $('#nk-kf', d).hidden = !!kid;
  of.dataset.kunde = kid; $('#nk-ow', d).hidden = !kid || !F.objekteVon(kid).length;
  wahlSetzen(of, '');
};
/** Objekt „wie Kunde“: Name und Anschrift des gewählten bzw. gerade eingegebenen Kunden übernehmen */
A.wieKunde = el => {
  const d = el.closest('dialog'), k = hol($('#nk-k', d)?.value || d.dataset.kunde || '') || Object.fromEntries(['name', 'strasse', 'plz', 'ort'].map(f => [f, $('#k-' + f, d)?.value || '']));
  for (const f of ['name', 'strasse', 'plz', 'ort']) { const i = $('#o-' + f, d) || $('#f-' + f, d); if (i && k[f]) { i.value = k[f]; i.dispatchEvent(new Event('input', { bubbles: true })); } }
};
A.nkObjekt = el => { $('#nk-of', el.closest('dialog')).hidden = !!el.value; };

export async function kundeBearbeiten(kid) {
  const k = hol(kid);
  const FL = [...KFELD, ...KFELD_MEHR, ['notiz', 'Notiz (nur hier sichtbar)', 'textlang']];
  if (await dialog(VS.vorschlagTitel('kunde', 'Kunde bearbeiten'), `${VS.vorschlagHinweisDialog('kunde')}<div class="raster">${felder(FL, k)}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d); adressePruefen(d, x, 'Kunde', hol(kid)); if (liste('kunde', y => y.id !== kid && F.kundeAktiv(y) && klein(y.nr) === klein(x.nr)).length && !d._dp) { d._dp = 1; throw new Error('Diese Kundennummer gibt es schon. Noch einmal speichern, wenn das richtig ist.'); } VS.stammSpeichern('kunde', kid, x, { namen: VS.namenAus(FL) }); }
  })) neuZeichnen();
}
export async function objektBearbeiten(oid) {
  const o = hol(oid);
  const FL = [...OFELD(), ['notiz', 'Hinweis zum Objekt (Zugang, Schlüssel, Ansprechzeiten)', 'textlang']];
  if (await dialog(VS.vorschlagTitel('objekt', 'Objekt bearbeiten'), `${VS.vorschlagHinweisDialog('objekt')}<div class="raster"><div class="feld breit"><button type="button" class="b klein" data-a="wieKunde">wie Kunde</button> <small class="mut">übernimmt Name und Anschrift des Kunden</small></div>${felder(FL, o)}</div>`, { beiOk: d => { pflicht(d); const n = lesen(d); adressePruefen(d, n, 'Objekt', o); VS.stammSpeichern('objekt', oid, o.adresseVomKunden && ['strasse', 'plz', 'ort'].some(k => k in n && String(n[k] ?? '') !== String(o[k] ?? '')) ? { ...n, adresseVomKunden: false } : n, { namen: { ...VS.namenAus(FL), adresseVomKunden: 'Anschrift wie Kunde' } }); } }, d => { d.dataset.kunde = F.kundenVon(o)[0]?.kunde || ''; })) neuZeichnen();
}
const KONTAKT_NAMEN = { kontakte: 'Ansprechpartner', hname: 'Hauptansprechpartner', htel: 'Telefon Hauptansprechpartner', hmail: 'E-Mail Hauptansprechpartner' };
const OHNE_HAUPT = { hname: '', htel: '', hmail: '' };      // sonst stünde die entfernte Person weiter auf Objektseite und Laufzettel
export async function kontaktDialog(oid, i = -1) {
  const o = hol(oid), l = [...(o.kontakte || [])], c0 = i >= 0 ? l[i] : { haupt: !l.length };
  // Vor- und Nachname getrennt; ältere Einträge mit nur „Name“ werden beim Öffnen aufgeteilt
  const c = { ...c0, ...(!c0.vorname && !c0.nachname && c0.name ? (t => ({ vorname: t.slice(0, -1).join(' '), nachname: t.at(-1) }))(String(c0.name).trim().split(/\s+/)) : {}) };
  const ok = await dialog(VS.vorschlagTitel('objekt', i >= 0 ? 'Ansprechpartner bearbeiten' : 'Ansprechpartner hinzufügen'), `${VS.vorschlagHinweisDialog('objekt')}<div class="raster">${felder([['anrede', 'Anrede', 'wahl', { werte: ['', 'Frau', 'Herr', 'Divers'] }], ['titel', 'Titel', 'text', { max: 30, platz: 'z. B. Dr.' }], ['vorname', 'Vorname', 'text'], ['nachname', 'Nachname / Bezeichnung', 'text', { pflicht: true, hilfe: 'Auch eine Stelle wie „Pforte“ oder „Haustechnik“ ist möglich.' }],
    ['funktion', 'Funktion', 'text'], ['telefon', 'Telefon', 'tel'], ['mobil', 'Mobil', 'tel'], ['email', 'E-Mail', 'email'], ['haupt', 'Hauptansprechpartner', 'check']], c)}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d); x.name = [x.titel, x.vorname, x.nachname].filter(Boolean).join(' ');
      if (x.email !== c0.email && !AG.mailOk(x.email)) throw new Error('Die E-Mail-Adresse sieht nicht gültig aus.');
      if (x.haupt) l.forEach(y => { y.haupt = false; }); if (i >= 0) l[i] = x; else l.push(x);
      const h = l.find(y => y.haupt); VS.stammSpeichern('objekt', oid, { kontakte: l, ...(h ? { hname: h.name, htel: h.telefon || h.mobil || '', hmail: h.email || '' } : i >= 0 && c0.haupt ? OHNE_HAUPT : {}) }, { namen: KONTAKT_NAMEN });
    }
  });
  if (ok === 'weg') {
    if (!await frage('Ansprechpartner entfernen', `${c0.name || 'Den Ansprechpartner'} vom Objekt entfernen?`, 'Entfernen')) return;
    l.splice(i, 1); VS.stammSpeichern('objekt', oid, { kontakte: l, ...(c0.haupt ? OHNE_HAUPT : {}) }, { namen: KONTAKT_NAMEN }); }
  if (ok) neuZeichnen();
}

// ---------------------------------------------------------------- Termine (Kalender)
const TE = { ab: heute().slice(0, 8) + '01', tech: '', erledigt: false, max: ZEILEN };      // max: wie Übersicht und Auftragsliste zuerst nur ZEILEN Zeilen (30.12.2026)
function termineListe(el) {
  const l = liste('termin', t => (TE.erledigt || !t.erledigt) && (!TE.tech || t.techniker === TE.tech) && (!t.datum || letzterTag(t) >= TE.ab)).sort((a, b) => sortDe(a.datum || `${a.jahr}-${(a.quartal || 1) * 3 - 2}`, b.datum || `${b.jahr}-${(b.quartal || 1) * 3 - 2}`));
  const tech = [...new Set(liste('termin').map(t => t.techniker).filter(Boolean))].sort(sortDe);
  el.innerHTML = `<div class="titelzeile"><h1>Termine</h1><div class="knopfreihe"><a class="b" href="#/kalender">Kalender</a>${F.darf(1) ? '<button class="b primaer" data-a="kaNeu">＋ Termin</button>' : ''}</div></div><div class="werkzeug"><label>ab <input type="date" value="${TE.ab}" data-c="teAb"></label>
    <select data-c="teTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === TE.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <label class="check"><input type="checkbox" data-c="teErl" ${TE.erledigt ? 'checked' : ''}> erledigte zeigen</label></div>
    <table class="liste k-termin"><thead><tr><th>Datum</th><th>Quartal</th><th>Art</th><th>Anlage</th><th>Techniker</th><th>Notiz</th><th></th></tr></thead><tbody>
    ${l.slice(0, TE.max).map(t => { const a = hol(t.anlage); return `<tr class="${t.erledigt ? 'erledigt' : ''}"><td>${t.datum ? de(t.datum) + (letzterTag(t) > t.datum ? ` bis ${de(t.bisDatum)}` : '') : '<i class="mut">ohne Datum</i>'} ${esc(t.zeit || '')}</td><td>${esc(F.terminQuartal(t))}</td><td>${esc(t.art || t.titel || '')}${t.serie ? ' <span title="Serientermin" class="mut">↻</span>' : ''}</td>
      <td>${a ? `<a href="#/anlage/${a.id}">${esc(F.anlageTitel(a))}</a>` : `<b>${esc(t.titel || '')}</b> <span class="mut">(ohne Anlage)</span>`}${(() => { const au = t.auftrag && hol(t.auftrag), v = t.vorgang && hol(t.vorgang); return au ? '<br><small class="te-auftrag">Auftrag ' + `<a href="#/auftrag/${esc(au.id)}/${v ? 'phase-' + esc(v.id) : 'termine'}">${esc(au.nummer || '')}</a>${v ? ` <small class="mut">${esc(PH.PHASENARTEN[PH.phasenArt(v, liste('einsatz', x => x.id === v.id).length ? 'einsatz' : 'pruefung')] || '')}</small>` : ''}` + '</small>' : ''; })()}</td><td>${esc(t.techniker || '')}</td><td title="${esc(t.notiz || '')}">${esc(String(t.notiz || '').length > 60 ? String(t.notiz).slice(0, 57) + '…' : t.notiz || '')}</td>
      <td class="aktionen">${F.darfTermin(t) ? `<button class="b klein" data-a="${t.auftrag ? 'teBearbZentral' : a ? 'terminBearbeiten' : 'terminEigen'}" data-id="${t.id}">Bearbeiten</button>` : ''}</td></tr>`; }).join('')}</tbody></table>${mehrZeilen(l.length, TE.max, 'teMehr', 'Terminen')}${l.length ? '' : '<p class="leer">Keine Termine.</p>'}`;
}
A.terminEigen = el => eigenerTermin(hol(el.dataset.id));
A.teAb = el => { TE.ab = el.value || '0000'; TE.max = ZEILEN; termineListe(haupt()); };
A.teTech = el => { TE.tech = el.value; TE.max = ZEILEN; termineListe(haupt()); };
A.teErl = el => { TE.erledigt = el.checked; TE.max = ZEILEN; termineListe(haupt()); };
A.teMehr = el => { TE.max = neueZahl(el); neuZeichnen(); };

// ---------------------------------------------------------------- Vorgänge: Aufträge und Einsätze aller Anlagen (seit 1.5.3 ein Reiter)
const AU = { max: ZEILEN, suche: '', filter: 'offen', tab: 'auftraege', stand: '', tech: '' };      // stand = Ablaufstand (Auftragskette Stufe 1), tech = Techniker des Auftrags
const VGTAB = [['auftraege', 'Aufträge'], ['instandsetzung', 'Instandsetzung'], ['ibn', 'Inbetriebnahme'], ['abnahme', 'Sachverständigenabnahme'], ['aufschaltung', 'Aufschaltung'], ['uebergabe', 'Übergabe / Unterweisung'], ['klaerung', 'Klärung'], ['vorschlaege', 'Änderungsvorschläge']];
// Teil F (19.12.2026): kein Reiter „Errichtung“ mehr; frühere SV-Begleitungen stehen bei der Sachverständigenabnahme, neu anlegbar ist nur diese (VG_NEU)
const VG_ARTEN = { auftraege: null, instandsetzung: ['instandsetzung', 'stoerung'], ibn: [], abnahme: ['abnahme', 'sv'], aufschaltung: ['aufschaltung'], uebergabe: ['uebergabe', 'unterweisung'], klaerung: [], vorschlaege: [] };
const VG_KURZ = { instandsetzung: 'Instandsetzung', stoerung: 'Störungseinsatz', abnahme: 'Sachverständigenabnahme', aufschaltung: 'Aufschaltung', uebergabe: 'Übergabe', unterweisung: 'Unterweisung' };
const VG_NEU = k => VG_ARTEN[k].filter(a => a !== 'sv');
const IBN_STAND = p => p.status === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : p.status === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke blau">läuft</span>';
function vorgaengeAnsicht(el, unter, fall = '') {
  if (AU.tab !== unter) { AU.suche = ''; AU.max = ZEILEN; }
  AU.tab = unter;
  const s = klein(suchwort(AU.suche)), ed = F.darf(1);
  const worte = s.split(/\s+/).filter(Boolean), passt = teile => { if (!worte.length) return true; const text = klein(teile().join(' ')); return worte.every(w => text.includes(w)); };
  const nKl = F.volleSicht() ? offeneKlaerungen() : 0;   // Zähler offener Klärungsfälle am Unterreiter (Spec 4.5)
  const nSv = VS.offeneFuerMich();     // offene Änderungsvorschläge, die ich übernehmen darf (21.12.2026)
  const reiter = `<nav class="reiterleiste" id="vgtab" aria-label="Vorgänge">${VGTAB.filter(([k]) => k !== 'klaerung' || F.volleSicht()).map(([k, t]) => `<a href="#/vorgaenge/${k}" data-t="${k}" class="${AU.tab === k ? 'aktiv' : ''}"${AU.tab === k ? ' aria-current="page"' : ''}>${t}${k === 'klaerung' && nKl ? ` <span class="zaehler" id="vg-kl-zaehler" aria-label="${nKl} offen">${nKl}</span>` : ''}${k === 'vorschlaege' && nSv ? ` <span class="zaehler" id="vg-sv-zaehler" aria-label="${nSv} offen">${nSv}</span>` : ''}</a>`).join('')}</nav>`;
  const neu = !ed ? '' : AU.tab === 'auftraege' ? !F.darfTaetig('auftraege') ? '' : '<button class="b primaer" data-a="auftragNeuGlobal">＋ Auftrag</button><button class="b" data-a="laufzettelEinlesen" title="Auftrag aus einem Laufzettel (Word-Datei) anlegen">Laufzettel einlesen</button>'
    : AU.tab === 'ibn' ? (F.startKnopf('inbetriebnahme') ? '<button class="b primaer" data-a="vgIbn">Inbetriebnahme starten</button>' : '')
    : VG_NEU(AU.tab).filter(k => F.startKnopf(F.EINSATZ_TAET[k])).map((k, i) => `<button class="b ${i ? '' : 'primaer'}" data-a="vgNeu" data-art="${k}">＋ ${VG_KURZ[k]}</button>`).join('');
  const kopf = `<div class="titelzeile"><h1>Vorgänge</h1>${neu ? `<div class="knopfreihe">${neu}</div>` : ''}</div>${reiter}`;
  const links = el.id === 'nb-liste';
  if (NB_ART === 'auftraege' && !links && AU.tab === 'auftraege') { el.innerHTML = '<h1 class="nur-vorlesen">Vorgänge</h1>' + NB.leer('auftraege'); return; }      // „Nebeneinander“: die Liste steht links
  if (AU.tab === 'vorschlaege') { VS.ansicht(el, kopf); return; }
  if (AU.tab === 'klaerung') { if (!F.volleSicht()) { el.innerHTML = kopf + `<p class="hinweis" id="kl-nur-voll">${F.NUR_VOLLE_SICHT}</p>`; return; } klaerungAnsicht(el, kopf, fall); return; }
  if (AU.tab === 'ibn') {
    const ibn = liste('pruefung', p => p.art === 'Inbetriebnahme').map(p => ({ p, a: hol(p.anlage) })).filter(({ p, a }) => passt(() => ['Inbetriebnahme', F.anlageTitel(a), (p.techniker || []).join(' ')])).sort((x, y) => sortDe(y.p.datum, x.p.datum));
    el.innerHTML = `${kopf}<div class="werkzeug"><input type="search" id="au-suche" placeholder="Suchen ab 2 Zeichen: Anlage, Techniker …" value="${esc(AU.suche)}" data-i="auSuche" aria-label="Suchen"></div>
      <p class="mut">Beginnen: an der Anlage über „＋ Vorgang“, oben mit Anlagensuche oder im Auftrag, in dem du stehst.</p>
      <h2>Inbetriebnahme-Prüfungen</h2>${ibn.length ? `<table class="liste k-pruef"><thead><tr><th>Anlage</th><th>Datum</th><th>Techniker</th><th>Stand</th></tr></thead><tbody>${ibn.slice(0, AU.max).map(({ p, a }) => `<tr><td><a href="#/ibn/${p.id}">${esc(F.anlageTitel(a))}</a></td><td>${de(p.datum || p.tage?.[0])}</td><td>${esc((p.techniker || []).join(', '))}</td><td>${IBN_STAND(p)}</td></tr>`).join('')}</tbody></table>${mehrZeilen(ibn.length, AU.max, 'auMehr', 'Prüfungen')}` : '<p class="leer">Keine Inbetriebnahme-Prüfungen.</p>'}`;
    return;
  }
  if (AU.tab !== 'auftraege') {      // Einsätze aller Anlagen dieser Art; sie bleiben an der Anlage, hier nur die Liste
    const arten = VG_ARTEN[AU.tab];
    el.innerHTML = `${kopf}<div class="werkzeug"><input type="search" id="au-suche" placeholder="Suchen ab 2 Zeichen: Art, Titel, Anlage, Techniker, Auftrag …" value="${esc(AU.suche)}" data-i="auSuche" aria-label="Suchen"></div>
      ${einsaetzeTabelle(e => arten.includes(e.art), suchwort(AU.suche), { max: AU.max, mehr: 'auMehr' })}<p class="mut klein vg-hinweis">Neue Vorgänge legst du oben, an der Anlage über „＋ Vorgang“ oder in einem Auftrag an.</p>`;
    return;
  }
  const l = liste('auftrag', x => x.zusammengefuehrt ? false : AU.filter === 'intern' ? !!x.intern : !x.intern && (AU.filter === 'alle' || (AU.filter === 'offen' ? !F.auftragFertig(x) : AU.filter === 'archiv' ? !!x.archiv : F.auftragFertig(x) && !x.archiv))).map(x => ({ x, a: hol(x.anlage) }))
    .filter(({ x, a }) => passt(() => [x.nummer, x.titel, x.text, x.status, F.anlageTitel(a), (x.positionen || []).map(p => p.artikel).join(' ')]))
    .filter(({ x }) => (!AU.stand || ablaufstandVon(x) === AU.stand) && (!AU.tech || ZW.alle(x).includes(AU.tech)))
    .sort((p, q) => sortDe(q.x.datum, p.x.datum) || sortDe(p.x.nummer, q.x.nummer));
  const TECH = [...new Set([...F.techniker(), ...liste('auftrag', x => !x.zusammengefuehrt).flatMap(x => ZW.alle(x))].filter(Boolean))].sort(sortDe);
  /** Nächster offener Termin je Auftrag (für alle sichtbaren Zeilen in einem Durchgang) */
  const TERMIN = new Map(); for (const x of liste('termin', x => x.auftrag && !x.erledigt && (x.datum || '') >= heute())) { const m = TERMIN.get(x.auftrag); if (!m || x.datum + (x.zeit || '') < m.datum + (m.zeit || '')) TERMIN.set(x.auftrag, x); }
  const terminText = x => { const m = TERMIN.get(x.id); return m ? `${m.datum === heute() ? 'heute' : de(m.datum)}${m.zeit ? ' ' + esc(m.zeit) : ''}` : ''; };
  const fristText = x => x.frist ? `<span class="${x.frist < heute() && !F.auftragFertig(x) ? 'fehler' : ''}">${de(x.frist)}</span>` : '';
  const kundeOrt = (x, a) => [...new Set([F.auftragskundeVon(x)?.name, F.objektVon(a)?.name])].filter(Boolean).join(' · ') || (a ? F.anlageTitel(a) : '');
  /** „Steht bei“: Punkte aller Schritte und der Schritt, an dem gearbeitet wird; er führt gleich dorthin */
  const stehtBei = x => { const KE = ketteVon(x), s = F.auftragFertig(x) ? null : aktuellerSchritt(KE); return `${ketteHtml(KE)}${s ? ` <a class="ma-schritt" href="#/auftrag/${esc(x.id)}/${esc(schrittZiel(s))}">${esc(s.name)}</a>` : ''}`; };
  /** „⋯“ je Zeile: Bearbeiten, Laufzettel, Archivieren (früher drei Knöpfe je Zeile) */
  const mehrMenue = x => !ed || !(x.intern || F.darfTaetig('auftraege')) ? '' : `<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zu ${esc(x.nummer || x.titel || 'Auftrag')}">⋯</summary><div class="mehr-liste"><button type="button" data-a="auftragBearb" data-id="${esc(x.id)}">${x.intern ? 'Öffnen' : 'Bearbeiten'}</button>${x.intern ? `<button type="button" data-a="auUmwandeln" data-id="${esc(x.id)}">In Auftrag umwandeln</button>` : `<button type="button" data-a="laufzettelWord" data-id="${esc(x.id)}">Laufzettel</button><button type="button" data-a="auftragArchiv" data-id="${esc(x.id)}">${x.archiv ? 'Zurückholen' : 'Archivieren'}</button>`}</div></details>`;
  const nFilter = !!AU.stand + !!AU.tech;
  const werkzeug = `<div class="werkzeug" id="au-werkzeug"${AU.auf ? ' data-auf' : ''}><input type="search" id="au-suche" placeholder="Suchen ab 2 Zeichen: Nummer, Titel, Anlage, Artikel …" value="${esc(AU.suche)}" data-i="auSuche" aria-label="Suchen">
    <select data-c="auFilter" aria-label="Filter">${[['offen', 'Offene'], ['fertig', 'Abgeschlossene'], ['archiv', 'Archiv'], ['alle', 'Alle'], ['intern', 'Interne Aufträge']].map(([v, t]) => `<option value="${v}" ${AU.filter === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <button type="button" class="b ue-filterknopf${nFilter ? ' aktiv' : ''}" data-a="auFilterAuf" aria-expanded="${AU.auf ? 'true' : 'false'}" title="Stand und Techniker">Filter${nFilter ? ` · ${nFilter}` : ''}</button>
    <select id="au-f-stand" data-c="auStand" aria-label="Stand der Arbeit"><option value="">Stand: alle</option>${[['geplant', 'geplant'], ['arbeit', 'läuft'], ['pausiert', 'pausiert'], ['gemeldet', 'fertig gemeldet'], ['abgeschlossen', 'abgeschlossen']].map(([v, t]) => `<option value="${v}" ${AU.stand === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <select id="au-f-tech" data-c="auTech" aria-label="Techniker"><option value="">Techniker: alle</option>${TECH.map(t => `<option ${AU.tech === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${links ? '' : NB.schalter(false)}</div>`;
  const leer = l.length ? '' : `<p class="leer">${AU.filter === 'intern' ? 'Keine internen Aufträge.' : 'Keine Aufträge.'}</p>`;
  if (links || AP.kompakt()) {      // Listenspalte und Handy im Aufbau „Wie die App“: dieselben Aufträge kompakt (Nummer, Stand, Titel, Anlage)
    el.innerHTML = `${links ? nbKopf('Vorgänge', '', neu) + reiter : kopf}${OZ.hinweis()}${werkzeug}
      <ul class="nb-eintraege" aria-label="Aufträge">${l.slice(0, AU.max).map(({ x, a }) => `<li><a href="#/auftrag/${esc(x.id)}" data-nb="${esc(x.id)}"${x.id === NB_WAHL ? ' aria-current="true"' : ''}>
        <span class="nb-e1"><span class="nb-name"><b>${esc(x.nummer || 'ohne Nummer')}</b> ${esc(x.titel || '')}</span>${x.intern ? ' <span class="marke grau">intern</span>' : ' ' + standMarke(x)}</span>
        <span class="nb-e2">${a ? esc(F.anlageTitel(a)) : '–'}</span>
        <span class="nb-e2 mut">${de(x.datum)}${fristMarken(x)}</span></a></li>`).join('')}</ul>${mehrZeilen(l.length, AU.max, 'auMehr', 'Aufträgen')}${leer}`;
    return;
  }
  el.innerHTML = `${kopf}${OZ.hinweis()}
    ${werkzeug}
    <table class="zeilen k-auftrag"><thead><tr><th>Auftrag</th><th>Steht bei</th><th>Nächster Termin</th><th>Frist</th><th>Techniker</th><th>Stand</th><th><span class="nur-vorlesen">Aktionen</span></th></tr></thead><tbody>
    ${l.slice(0, AU.max).map(({ x, a }) => { const tm = terminText(x), fr = fristText(x), te = ZW.alle(x), nA = F.auftragAnlagen(x).length; return `<tr data-auftrag="${esc(x.id)}" data-zeilenklick="auZeile"><td class="za-titel"><a href="#/auftrag/${esc(x.id)}">${x.intern ? '' : `<span class="za-nr">${esc(x.nummer || '')}</span> `}${esc(x.titel || (x.intern ? 'Interner Auftrag' : ''))}</a>${x.intern ? ' <span class="marke grau">intern</span>' : ''}${!F.auftragFertig(x) && istDringend(x, heute()) ? ' <span class="marke rot">dringend</span>' : ''}${nA > 1 ? ` <span class="marke blau" title="Auftrag mit mehreren Anlagen">${nA} Anlagen</span>` : ''}<br><small class="mut">${esc([x.intern ? x.nummer : '', kundeOrt(x, a)].filter(Boolean).join(' · '))}</small></td>
      <td class="za-schritt">${x.intern && !phasenVon(x.id).length ? '' : stehtBei(x)}</td><td class="za-termin${tm ? '' : ' leerwert'}">${tm || '–'}</td><td class="za-frist${fr ? '' : ' leerwert'}">${fr || '–'}</td><td class="za-tech">${te.length ? `${esc(te[0])}${te.length > 1 ? ` <small class="mut" title="${esc(te.slice(1).join(', '))}">+${te.length - 1}</small>` : ''}` : '<span class="mut">–</span>'}</td>
      <td class="za-stand">${standMarke(x)}${x.archiv ? ' <small class="mut">(Archiv)</small>' : ''}</td><td class="za-mehr">${mehrMenue(x)}</td></tr>`; }).join('')}</tbody></table>${mehrZeilen(l.length, AU.max, 'auMehr', 'Aufträgen')}${leer}`;
}
// Anlegen aus dem Unterreiter (seit 1.5.4): erst die Anlage über das Suchfenster, dann der gewohnte Dialog
A.vgNeu = async el => { const aid = await waehle('anlage'); if (aid) einsatzNeu(aid, { art: el.dataset.art }); };
A.meWartung = async () => { const aid = await waehle('anlage'); if (aid) A.pruefungNeu({ dataset: { id: aid, art: 'Wartung' } }); };      // „Heute“: Wartung starten (Anlagensuche, dann der Startdialog)
A.vgIbn = async () => { const aid = await waehle('anlage'); if (aid) A.pruefungNeu({ dataset: { id: aid, art: 'Inbetriebnahme' } }); };
const auNeu = () => { AU.max = ZEILEN; vorgaengeAnsicht(listenOrt(), AU.tab); };
A.auSuche = el => tippen(AU, el.value, () => { if (!$('#au-suche')) return; auNeu(); insFeld('#au-suche'); });
A.auMehr = el => { AU.max = neueZahl(el); neuZeichnen(); };
A.auFilter = el => { AU.filter = el.value; auNeu(); };
A.auFilterAuf = () => { AU.auf = !AU.auf; auNeu(); };
A.auZeile = el => { location.hash = '#/auftrag/' + el.dataset.auftrag; };      // Auftragskarte ohne Bearbeiten-Knopf (Techniker): die ganze Zeile öffnet den Auftrag
A.auStand = el => { AU.stand = el.value; auNeu(); };
A.auTech = el => { AU.tech = el.value; vorgaengeAnsicht(listenOrt(), AU.tab); };
A.auftragNeuGlobal = () => !F.darfTaetig('auftraege') ? toast('Aufträge anlegen ist für dich nicht freigegeben.', 'fehler') : import('./anlage.js').then(m => m.auftragDialog(null, null));
A.laufzettelEinlesen = async () => {
  const { dateiWahl, toast: t } = await import('./kern.js'); const f = await dateiWahl('.docx'); if (!f) return;
  try {
    const r = await (await import('./word.js')).wordLesen(await f.arrayBuffer());
    if (r.art !== 'laufzettel') throw new Error('Das ist kein Laufzettel (erwartet: „Grund des Besuches“, „Was soll ausgeführt werden“).');
    const knr = (r.kopf.knr || '').trim(), kd = F.kundeFinden(knr, r.kunde);   // zusammengeführte Kunden nie (1.6.0)
    const A_ = kd ? F.anlagenVon(kd.id) : [];
    const anl = A_.find(a => r.objekt && (r.objekt.includes(a.anr || '§') || r.objekt.toLowerCase().includes((F.objektVon(a)?.name || '§').toLowerCase()))) || (A_.length === 1 ? A_[0] : null);      // keine Übereinstimmung bei mehreren Anlagen: nicht raten
    const m = await import('./anlage.js');
    await m.auftragDialog(null, anl?.id || null, { datum: r.datum || heute(), techniker: r.techniker, prioritaet: r.prioritaet, massnahme: r.massnahme, text: r.text, zeit: r.zeit, besonderheiten: r.besonderheiten, material: r.material, grund: r.grund, titel: (r.massnahme || r.text || 'Laufzettel').split('\n')[0].slice(0, 120), status: F.listen().auftragstatus[0] });
    if (!kd) t(`Kunde „${r.kunde || knr}“ wurde nicht gefunden; bitte die Anlage im Auftrag wählen.`, 'fehler');
    else if (!anl) t(`Kunde „${kd.name || knr}“ hat mehrere Anlagen, keine passt eindeutig zum Laufzettel; bitte die Anlage im Auftrag prüfen.`, 'fehler');
  } catch (e) { toast(e.message, 'fehler'); }
};
A.auftragArchiv = async el => { const x = hol(el.dataset.id);
  if (!x.archiv && !F.auftragFertig(x) && !await frage('Auftrag archivieren', [['vorher', 'Noch nicht abgeschlossen', `Auftrag ${x.nummer || ''}`.trim(), `Stand „${x.status || '–'}“`], ['weg', 'Verschwindet aus', 'Offene Aufträge', 'er steht danach nur noch im Archiv']], 'Archivieren')) return;
  speichere('auftrag', x.id, { archiv: !x.archiv }); if (!x.archiv) vorgangBeenden('auftrag', x.id); neuZeichnen(); };

A.kundenImport = () => { location.hash = '#/kundenimport'; };
A.pruefungNeu = el => pruefungStarten(el.dataset.id, el.dataset.art);      // Startrecht prüfen die Startdialoge (pruefung.js, ibn.js); eine laufende Prüfung wird geöffnet

boot();

A.teBearbZentral = async el => { const t = hol(el.dataset.id); if (t) { await (await import('./termine.js')).terminDialog(t); UI.neuZeichnen(); } };   // 1.9.0: Termin eines Auftrags mit Zweck, Phase, Serie
