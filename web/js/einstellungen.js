// BMA Servicebuch – Einstellungen: Mein Konto, Abgleich, Dokumente, Benutzer & Rechte, Kataloge, Geräte, Server & Sicherung
import { folgenHtml } from './folgen.js';
import { A, UI, $, $$, esc, escz, de, dialog, frage, felder, lesen, pflicht, toast, komma, herunterladen, dateiWahl, designAnwenden, designSetzen, designGilt, DESIGN_TEILE, btListe, btAuswahl, btGewaehlt, klein, mehrzahl, fristRest, nurBei, wachsen, wahlliste, wahllisteWerte, wahllisteZeigen, zustandSichern, zustandHerstellen, listenAttr, optMarke } from './kern.js';
import { arbeitskopie, gespeichert } from './ungespeichert.js';
import { artLesbar, wertLesbar } from './konfliktui.js';
import { dateiZeigen } from './dateifenster.js';
import { kabelListe } from './blockschaltbild.js';
import { feldLesbar } from './abschluss.js';
import * as SP from './speicher.js';
import { S, hol, liste, speichere, api } from './speicher.js';
import { updatesHtml, geraetUpdateHtml, geraetUpdateHolen } from './updates.js';
import * as F from './fach.js';
import { loeschKnopf, PAPIERKORB } from './loeschknopf.js';
import * as PL from './plaene.js';
import * as TB from './tab.js';
import { anlagentypenAnsicht } from './katalogeditor.js';
import { checklistenKarte } from './checklisteneditor.js';
import * as SPU from './speicherui.js';
import * as AU from './archivui.js';
import { notdienstEinstellungen } from './notdienstplan.js';
import { serverprotokollAnsicht } from './serverprotokoll.js';
import { fristenAnsicht, firmaVorgabenHtml, wortVorlagenHtml, wortVorlagenLaden, importvorlagenAnsicht } from './vorgaben.js';
import { mailEinstellungen, mailPostfach } from './mail.js';
import { qrSvg } from './qr.js';
import { REGELN as DATEIREGELN } from './abgleichtakt.js';
import { anleitungA, anleitungLink } from './wiki.js';
import * as PE from './personen.js';
import { HANDY as GRENZE } from './breite.js';
import { handyZeile } from './auftragsnav.js';
import './ablaufleiste.js';      // Schublade am Handy (navAuf, navZu)
import { mitZertifikat, zugang, koppelnHtml, koppelnZeichnen, koppelnHinweise } from './koppeln.js';
import { hintergrundHtml } from './hintergrund.js';
import * as BIO from './biometrie.js';      // Entsperren per Fingerabdruck/Gesicht (nur Android-App)

// Reiter (Gliederung vom Auftraggeber vorgegeben, 22.12.2026): [Schlüssel (Adresse), Name, Mindestrolle, Fuß?, Abschnitte?].
// Mindestrolle: Stufe (Zahl) oder Verwaltungsrecht (Text, seit 21.12.2026 je Rolle und Konto einstellbar); ein Reiter erscheint, wenn einer seiner Abschnitte erlaubt ist.
// Abschnitt (Unterreiter): [Schlüssel, Name, Mindestrolle, Ort?]; Ort: 'server' = nur am Server, 'geraet' = nur in App und Laptop mit eigenem Servicebuch. Der erste ist der Standard.
// „Abgleich“ betrifft das eigene Gerät und steht jedem offen, „Geräte“ verwaltet die Geräte aller Konten (30.12.2026).
// Adresse eines Abschnitts: #/einstellungen/<reiter>/<abschnitt>. Alte Adressen führen über ALT zur neuen Stelle.
const TABS = [
  ['konto', 'Mein Konto', 0, false, [['', 'Anmeldung', 0], ['mail', 'E-Mail', 1], ['geraete', 'Meine Geräte', 0], ['darstellung', 'Darstellung', 0]]],
  ['abgleich', 'Abgleich', 0, false, [['', 'Stand', 0], ['verbindung', 'Verbindung', 0, 'geraet'], ['daten', 'Daten auf dem Gerät', 0], ['konflikte', 'Konflikte', 2, 'server']]],
  ['dokumente', 'Dokumente', 3, false, [['', 'Logo', 3], ['vorlagen', 'Vorlagen', 3]]],
  ['benutzer', 'Benutzer & Rechte', 3, false, [['', 'Benutzer', 'personen'], ['rechte', 'Rechte', 3]]],
  ['kataloge', 'Kataloge', 'kataloge', false, [['', 'Anlagentypen', 'kataloge'], ['hersteller', 'Hersteller & Typen', 'kataloge'], ['symbole', 'Symbole', 'kataloge'], ['listen', 'Auswahllisten', 'kataloge'],
    ['pruefregeln', 'Prüfregeln', 'kataloge'], ['checklisten', 'Checklisten & TAB', 'kataloge'], ['notdienst', 'Arbeitszeit & Notdienst', 'notdienst'], ['import', 'Import', 'kataloge']]],
  ['geraete', 'Geräte', 'geraete', false, [['', 'Alle Geräte', 'geraete', 'server'], ['kopplung', 'Kopplung', 'geraete', 'server'], ['vorgaben', 'Vorgaben', 'geraete', 'server']]],
  ['server', 'Server & Sicherung', 'sicherung', false, [['', 'Zustand', 'sicherung', 'server'], ['sicherung', 'Sicherung', 'sicherung', 'server'], ['papierkorb', 'Papierkorb', 'sicherung', 'server'], ['archiv', 'Archiv', 3, 'server'],
    ['aufbewahrung', 'Aufbewahrung', 'sicherung', 'server'], ['postfach', 'Mail-Postfach', 3, 'server'], ['protokoll', 'Serverprotokoll', 'protokoll', 'server']]],
  ['info', 'Über das Programm', 0, true]];
/** frühere Adressen → heutiger Reiter bzw. [Reiter, Abschnitt] (Lesezeichen, Verweise in älteren Hinweisen) */
const ALT = { '': 'konto', mail: ['konto', 'mail'], geraet: ['konto', 'geraete'], dieses: ['konto', 'darstellung'], darstellung: ['konto', 'darstellung'], 'abgleich/darstellung': ['konto', 'darstellung'],
  'dieses/abgleich': 'abgleich', 'dieses/info': 'info', firma: 'dokumente', techniker: 'benutzer', 'benutzer/techniker': 'benutzer',
  anlagentypen: 'kataloge', pruefvorgaben: 'kataloge', 'pruefvorgaben/fristen': ['kataloge', 'pruefregeln'], 'pruefvorgaben/checklisten': ['kataloge', 'checklisten'], pruefung: ['kataloge', 'pruefregeln'], vorgaben: ['kataloge', 'pruefregeln'],
  checklisten: ['kataloge', 'checklisten'], listen: ['kataloge', 'listen'], 'listen/hersteller': ['kataloge', 'hersteller'], 'listen/symbole': ['kataloge', 'symbole'], 'listen/import': ['kataloge', 'import'],
  hersteller: ['kataloge', 'hersteller'], symbole: ['kataloge', 'symbole'], importvorlagen: ['kataloge', 'import'], uebernahme: ['kataloge', 'import'],
  'abgleich/geraete': 'geraete', 'abgleich/kopplung': ['geraete', 'kopplung'], 'geraete/konflikte': ['abgleich', 'konflikte'], konflikte: ['abgleich', 'konflikte'] };
/** Adresse → [Reiter, Abschnitt], alte Adressen übersetzt (rein, für Tests exportiert) */
export const einstellungenZiel = (tab = '', ab = '') => { const z = ALT[`${tab}/${ab}`] ?? ALT[tab]; return z === undefined ? [tab, ab] : Array.isArray(z) ? z : [z, '']; };
/** Erlaubte Abschnitte eines Reiters am jeweiligen Ort: auf einem Gerät (App, geraet.py) ohne die, die den Server verwalten, im Browser ohne die der Geräte (rein, für Tests exportiert) */
export const einstellungenAbschnitte = (t, darf, aufGeraet) => (t[4] || []).filter(x => darf(x[2]) && (!x[3] || x[3] === (aufGeraet ? 'geraet' : 'server')));
/** Sichtbare Reiter für die Rolle des Benutzers (rein, für Tests exportiert) */
export const einstellungenReiter = (darf, aufGeraet) => TABS.filter(t => t[4] ? einstellungenAbschnitte(t, darf, aufGeraet).length : darf(t[2]));
const abschnitteVon = t => einstellungenAbschnitte(t, F.darfReiter, !!S.geraet);
/** Seitenmenü; am Handy als Schublade (Bedienung in ablaufleiste.js), dort stehen die Abschnitte klein unter dem Reiter. „Über das Programm“ steht abgesetzt am Ende. */
const menueHtml = (T, akt) => `<b class="ein-kopf">Einstellungen</b>` + T.map(t => { const [k, n, , fuss] = t, AB = abschnitteVon(t);
  return `<a href="#/einstellungen/${k}" class="${[k === akt && 'aktiv', fuss && 'ein-fuss'].filter(Boolean).join(' ')}"${k === akt ? ' aria-current="page"' : ''}><span class="ein-name">${esc(n)}</span>${AB.length > 1 ? `<small class="ein-unter">${AB.map(x => esc(x[1])).join(' · ')}</small>` : ''}</a>`; }).join('');
const ANSICHT = { konto, 'konto/mail': mailEinstellungen, 'konto/geraete': geraet, 'konto/darstellung': darstellung, dokumente: logoAnsicht, 'dokumente/vorlagen': vorlagenAnsicht, benutzer, 'benutzer/rechte': rechteAnsicht,
  kataloge: anlagentypenAnsicht, 'kataloge/hersteller': c => listen(c, 'hersteller'), 'kataloge/symbole': c => listen(c, 'symbole'), 'kataloge/listen': c => listen(c, 'listen'), 'kataloge/pruefregeln': fristenAnsicht,
  'kataloge/checklisten': checklistenAnsicht, 'kataloge/notdienst': notdienstEinstellungen, 'kataloge/import': c => { importvorlagenAnsicht(c); klaerungHinweis(c); },
  abgleich, 'abgleich/verbindung': verbindungAnsicht, 'abgleich/daten': datenAnsicht, 'abgleich/konflikte': konflikteAnsicht, geraete: geraeteVerwaltung, 'geraete/kopplung': kopplungAnsicht, 'geraete/vorgaben': geraeteVorgaben,
  server, 'server/sicherung': sicherungAnsicht, 'server/papierkorb': SPU.papierkorbAnsicht, 'server/archiv': AU.archivAnsicht, 'server/aufbewahrung': AU.aufbewahrungAnsicht, 'server/postfach': mailPostfachAnsicht, 'server/protokoll': serverprotokollAnsicht, info };

export function einstellungenAnsicht(el, tab, ab = '') {
  const T = einstellungenReiter(F.darfReiter, !!S.geraet);
  [tab, ab] = einstellungenZiel(tab, ab);
  const R = T.find(t => t[0] === tab) || tab === 'geraete' && T.find(t => t[0] === 'abgleich') || T[0], akt = R[0];
  const AB = abschnitteVon(R), abAkt = AB.find(x => x[0] === ab) ? ab : AB[0]?.[0] || '';
  const leiste = AB.length > 1 ? `<nav class="unterreiter" id="ein-abschnitte" aria-label="Abschnitte">${AB.map(([k, n]) => `<a href="#/einstellungen/${akt}${k ? '/' + k : ''}" class="${k === abAkt ? 'aktiv' : ''}"${k === abAkt ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</nav>` : '';
  el.innerHTML = `<h1>Einstellungen</h1><div class="seitenlayout">${handyZeile({ klein: 'Bereich', gross: R[1], wort: 'Bereiche', nav: 'ein-menue' })}<nav class="seitenmenue einstellnav" id="ein-menue" aria-label="Bereiche der Einstellungen">${menueHtml(T, akt)}</nav><section class="inhalt">${leiste}<div id="einh"></div></section></div>`;
  ANSICHT[abAkt ? `${akt}/${abAkt}` : akt]($('#einh'));
}

// ---------- Checklisten (1.9.0, Spec B10): Vorgabelisten für Unterweisung und Übergabe je Anlagenart (Administrator)
function checklistenAnsicht(c) {
  c.innerHTML = `<h2>Checklisten &amp; TAB</h2>${anleitungLink('bedienung-checklisten')}<p class="mut">Punkte zum Abhaken in den Vorgängen. Im Dokument erscheinen nur abgehakte Punkte.</p>
    ${checklistenKarte()}${tabZuordnung()}`;
  wachsen(c);
}
/** Eigene Zuordnung der Orte zur TAB (Spec 2026-12-11, A1): geht der mitgelieferten vor; „Keine TAB“ schaltet einen Vorschlag ab */
function tabZuordnung() {
  const E = Object.entries(hol('tabzuordnung') || {}).filter(([k, v]) => /^[op]_/.test(k) && v && typeof v === 'object').sort((x, y) => String(x[1].plz || x[1].ort).localeCompare(String(y[1].plz || y[1].ort), 'de'));
  const L = TB.profilListe(F.TAB), wahl = (w, attr) => `<select ${attr}>${L.map(x => `<option value="${esc(x.id)}" ${x.id === w ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  return `<div class="karte" id="tab-zuordnung"><h3>TAB der Feuerwehr: Zuordnung der Orte</h3><p class="mut klein">Die TAB wird aus der Postleitzahl des Objekts vorgeschlagen. Eigene Einträge gehen der mitgelieferten Zuordnung vor.</p>
    ${E.length ? `<table class="liste eng"><thead><tr><th>PLZ / Ort</th><th>TAB</th><th></th></tr></thead><tbody>${E.map(([k, v]) => `<tr data-tz="${esc(k)}"><td>${esc(v.plz || v.ort)}</td><td>${wahl(v.tab, `data-c="tzTab" data-feld="${esc(k)}" aria-label="TAB für ${esc(v.plz || v.ort)}"`)}</td><td><button class="b loesch" data-a="tzWeg" data-feld="${esc(k)}" aria-label="${esc(v.plz || v.ort)}: Zuordnung entfernen" title="${esc(v.plz || v.ort)}: Zuordnung entfernen">${PAPIERKORB}</button></td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine eigenen Einträge.</p>'}
    <div class="knopfreihe"><input id="tz-ort" aria-label="PLZ oder Ort" maxlength="80" placeholder="PLZ oder Ort, z. B. 30974">${wahl('', 'id="tz-tab" aria-label="TAB"')}<button class="b" data-a="tzNeu">＋ Zuordnung</button></div>
    <details><summary>Mitgelieferte Zuordnung</summary>${(F.TAB?.profile || []).filter(p => (p.orte || []).length).map(p => `<p class="klein"><b>${esc(p.name)}</b>: ${esc((p.plz || []).join(', '))}${(p.plz || []).length ? '<br>' : ''}${esc(p.orte.join(', '))}</p>`).join('')}</details></div>`;
}
A.tzNeu = () => { const ort = $('#tz-ort')?.value.trim(), tab = $('#tz-tab')?.value; if (!ort || !(TB.ortSchluessel(ort) || /^\d{5}$/.test(ort))) { toast('Bitte eine Postleitzahl (5 Ziffern) oder einen Ortsnamen eingeben.', 'fehler'); return; }
  speichere('einstellung', 'tabzuordnung', { [TB.ortFeld(ort)]: /^\d{5}$/.test(ort) ? { plz: ort, tab } : { ort, tab } }); UI.neuZeichnen(); };
A.tzTab = el => { const alt = (hol('tabzuordnung') || {})[el.dataset.feld]; if (alt) speichere('einstellung', 'tabzuordnung', { [el.dataset.feld]: { ...alt, tab: el.value } }); };
A.tzWeg = async el => { if (await frage('Zuordnung entfernen', 'Diesen eigenen Eintrag entfernen? Danach gilt wieder die mitgelieferte Zuordnung.', 'Entfernen')) { speichere('einstellung', 'tabzuordnung', { [el.dataset.feld]: null }); UI.neuZeichnen(); } };

// ---------- Dokumente: Firmenlogo (1.7.0, PNG/SVG, höchstens 512 KB) mit Firmenname und Nachweisen; Word-Vorlagen (Administrator)
function vorlagenAnsicht(c) {
  c.innerHTML = `<h2>Vorlagen</h2>${wortVorlagenHtml()}`;
  wortVorlagenLaden();
}
async function logoAnsicht(c) {
  c.innerHTML = `<h2>Logo</h2>${anleitungLink('bedienung-firma')}<p class="mut">Womit sich die Firma auf Dokumenten, Protokollen und Anlagenschildern zeigt.</p>
    <div class="karte" id="logo-karte"><h3>Firmenlogo</h3><p class="mut klein">Steht links in der Kopfleiste aller Dokumente (drei Kacheln: Logo · Titel · Seite n / m). PNG oder SVG, höchstens 512 KB.</p>
      <div id="logo-vorschau" class="mut">Lade …</div><p class="knopfreihe links"><input type="file" id="logo-datei" aria-label="Datei mit dem Firmenlogo" accept="image/png,image/svg+xml,.png,.svg"> <button class="b primaer" data-a="logoHoch">Hochladen</button></p></div>
    ${firmaVorgabenHtml()}`;
  try { const L = (await SP.dateienListe(null, 'vorlage:logo')).liste || [], f = L[L.length - 1]; const v = c.querySelector('#logo-vorschau'); if (!v) return; if (f) { v.innerHTML = `<img alt="Firmenlogo" style="max-height:60px" id="logo-bild"> <small>${esc(f.name)}</small>${loeschKnopf('data-a="logoWeg"', 'Firmenlogo entfernen')}`; c.querySelector('#logo-bild').src = await SP.dateiUrl(f.id); } else v.textContent = 'Noch kein Logo hinterlegt.'; }
  catch (e) { const v = c.querySelector('#logo-vorschau'); if (v) v.textContent = 'Logo nicht abrufbar (offline?).'; }
}
A.logoHoch = async () => {
  const f = $('#logo-datei')?.files?.[0]; if (!f) { toast('Bitte eine Datei wählen.', 'fehler'); return; }
  if (f.size > 512 * 1024) { toast('Das Logo ist größer als 512 KB.', 'fehler'); return; }
  const svg = /svg/i.test(f.type) || /\.svg$/i.test(f.name), b = new Uint8Array(await f.arrayBuffer());
  if (!svg && !(b[0] === 0x89 && b[1] === 0x50)) { toast('Bitte eine PNG- oder SVG-Datei wählen.', 'fehler'); return; }
  if (svg && /<script|\son\w+=/i.test(new TextDecoder().decode(b))) { toast('Das SVG enthält Skripte und wird nicht angenommen.', 'fehler'); return; }
  try { await api(`dateien?${new URLSearchParams({ anlage: 'vorlagen', name: svg ? 'firmenlogo.svg' : 'firmenlogo.png', kat: 'Vorlage', bezug: 'vorlage:logo' })}`, { methode: 'POST', roh: b }); (await import('./dokumenteditor.js')).logoVergessen(); toast('Logo gespeichert.'); UI.neuZeichnen(); }
  catch (e) { toast(e.message, 'fehler'); }
};

A.logoWeg = async () => {
  if (!await frage('Firmenlogo entfernen', ['Dokumente, Protokolle und Anlagenschilder erscheinen dann ohne Logo.', ['bleibt', 'Bleibt', 'Abgelegte Protokolle, wie sie sind']], 'Entfernen')) return;
  try { await (await import('./loeschen.js')).vorlageLeeren('vorlage:logo'); (await import('./dokumenteditor.js')).logoVergessen(); toast('Logo entfernt.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); }
};

/** Rollen kurz erklärt (Mein Konto, Benutzer & Rechte) */
const ROLLEN_TEXT = { Benutzer: 'liest mit', Monteur: 'Instandsetzung, Mängel und Anlagentechnik', Techniker: 'Prüfungen, Mängel, Einsätze und Anlagen', Projektleiter: 'wie Techniker, dazu Aufträge, Stornieren und Klären', Administrator: 'alles, auch Benutzer, Listen und Sicherung' };
/** Entsperren per Fingerabdruck oder Gesicht (25.12.2026) – nur in der Android-App */
function bioHtml(gd) {
  if (!gd?.app || !BIO.bioApp()) return '';
  const an = BIO.bioBereit(gd) && gd.bio === S.benutzer.id, m = BIO.bioStand().moeglich;
  return `<div id="bio"><h3>Entsperren per Fingerabdruck oder Gesicht</h3>${anleitungLink('bedienung-entsperren')}
    <p class="mut">${an ? 'Eingerichtet. Das Passwort geht weiterhin.' : m === 'ja' ? 'Öffnet die App ohne Passwort, auch ohne Verbindung.' : m === 'leer' ? 'Am Handy ist noch kein Fingerabdruck oder Gesicht hinterlegt.' : 'Dieses Handy hat keinen Sensor, den Android dafür zulässt.'}</p>
    ${an ? '<button class="b" data-a="bioAus">Ausschalten</button>' : m === 'ja' ? '<button class="b" data-a="bioEin">Einrichten …</button>' : m === 'leer' ? '<button class="b" data-a="bioAndroid">Android-Einstellungen öffnen</button>' : ''}</div>`;
}
A.bioEin = async () => {
  const w = await dialog('Entsperren einrichten', felder([['passwort', 'Dein Passwort', 'text', { pflicht: true }]]), { okText: 'Weiter', beiOk: async d => { pflicht(d.querySelector('form')); return { an: await BIO.bioEinrichten(d.querySelector('#f-passwort').value) }; } },
    d => { const i = d.querySelector('#f-passwort'); i.type = 'password'; i.autocomplete = 'current-password'; });
  if (w?.an) toast('Eingerichtet. Ab jetzt entsperrst du mit Fingerabdruck oder Gesicht.');
  if (w) UI.neuZeichnen();
};
A.bioAus = async () => { try { await BIO.bioAus(); toast('Ausgeschaltet. Es gilt wieder nur das Passwort.'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.bioAndroid = () => BIO.bioEinstellungen();
async function konto(c) {
  const { T, gd } = await geraetTeile();
  if (!c.isConnected) return;   // inzwischen neu gezeichnet (Hintergrund-Abgleich): diese Fassung verwerfen
  c.innerHTML = `<h2>Mein Konto</h2><dl class="daten"><dt>Name</dt><dd>${esc(S.benutzer.name)}</dd><dt>Anmeldename</dt><dd>${esc(S.benutzer.login)}</dd><dt>Rolle</dt><dd>${esc(S.benutzer.rolle)}${ROLLEN_TEXT[S.benutzer.rolle] ? ` <small class="mut">${esc(ROLLEN_TEXT[S.benutzer.rolle])}</small>` : ''}</dd></dl>
    <h3>Passwort ändern</h3>${S.geraet ? '' : anleitungLink('bedienung-anmeldung')}<form id="pwf" class="raster karte">${felder([['alt', 'Bisheriges Passwort', 'text', { pflicht: true }], ['neu', 'Neues Passwort (mindestens 12 Zeichen)', 'text', { pflicht: true }], ['neu2', 'Neues Passwort wiederholen', 'text', { pflicht: true }]])}<p class="fehler breit"></p><p class="knopfreihe links breit"><button class="b primaer">Passwort ändern</button></p></form>
    ${bioHtml(gd)}${T.abmelden}`;
  c.querySelectorAll('#pwf input').forEach(i => { i.type = 'password'; });
  c.querySelector('#pwf').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = e.target.querySelector('.fehler');
    try { pflicht(e.target); if (x.neu !== x.neu2) throw new Error('Die neuen Passwörter stimmen nicht überein.'); const r = await api('passwort', { methode: 'POST', daten: { alt: x.alt, neu: x.neu, browser: SP.browserKennung() } }); await SP.sitzungSetzen(r, S.benutzer.login, x.neu); toast('Passwort geändert.'); UI.neuZeichnen(); }
    catch (err) { f.textContent = err.message; }
  });
}

/** Rechte (Administrator): eigene Rechte einzelner Konten, darunter die Vorgaben der Rollen */
async function rechteAnsicht(c) {
  c.innerHTML = `<h2>Rechte</h2>${anleitungLink('bedienung-benutzer')}<p class="mut">Jedes Konto darf, was seine Rolle vorgibt; abweichende Rechte gelten nur für das einzelne Konto.</p>
    <h3>Rechte je Benutzer</h3><div id="re-konten"><p class="mut">Lade …</p></div>${rollenVorgabenHtml()}`;
  let x; try { x = await api('benutzer'); } catch (e) { const z = $('#re-konten'); if (z) z.innerHTML = `<p class="hinweis">${esc(e.message)} – die Konten brauchen eine Verbindung zum Server.</p>`; return; }
  const z = $('#re-konten'); if (!z) return;
  z.innerHTML = `<table class="liste k-rechte"><thead><tr><th>Name</th><th>Rolle</th><th>Abweichend von der Rolle</th><th></th></tr></thead><tbody>${x.liste.filter(b => !b.antrag && b.aktiv).map(b => `<tr><td>${esc(b.name)}</td><td>${esc(b.rolle)}</td><td><small>${esc(rechteText(b))}</small></td>
    <td><button class="b mini" data-a="bnRechte" data-w='${esc(JSON.stringify(b))}'>Rechte …</button></td></tr>`).join('')}</tbody></table>`;
}
/** Vorgaben der Rollen (20.12.2026): was ein Konto ohne eigene Liste darf – Tätigkeiten und Stammdaten je Rolle, Administrator darf immer alles */
const rvAngepasst = e => !!e && (['taetig', 'selbst', 'stamm', 'dok', 'verw'].some(k => Array.isArray(e[k])) || typeof e.termine === 'string' || typeof e.abschluss === 'string');
/** Zeitwerte einer Rolle (abmelden, sperrfrist, fotofrist) und „Im laufenden Auftrag löschen“ (anhaenge), die beim Zurücksetzen der Haken erhalten bleiben */
const rvZeiten = e => Object.fromEntries(['abmelden', 'sperrfrist', 'fotofrist'].filter(k => Number.isInteger(e?.[k]) && (k !== 'abmelden' || e[k])).map(k => [k, e[k]]).concat(e?.anhaenge ? [['anhaenge', e.anhaenge]] : []));
/** Einen Zeitwert der Rolle setzen (null = keine Vorgabe); angepasste Haken bleiben, sonst nur die Zeitwerte (ein Feld je Rolle) */
function rvZeitSetzen(r, k, wert) {
  const alt = (hol('rollenrechte') || {})[r], z = { ...rvZeiten(alt), [k]: wert };
  if (wert === null || (k === 'abmelden' && !wert)) delete z[k];
  const neu = F.ROLLEN_EINSTELLBAR.includes(r) && rvAngepasst(alt) ? { ...F.rollenVorgabe(r), tv: F.TAETIG_V, abmelden: 0, sperrfrist: null, ...z } : Object.keys(z).length ? z : null;
  speichere('einstellung', 'rollenrechte', { [r]: neu });
}
const HANDY = matchMedia(GRENZE);
HANDY.addEventListener?.('change', () => { if ($('#rollenvorgaben')) UI.neuZeichnen(); });
const AB_WAHL = [['selbst', 'selbst'], ['anfrage', 'auf Anfrage']];
const RV_OFFEN = new Set();      // am Handy aufgeklappte Rollen – bleiben nach dem Setzen eines Hakens (Neuzeichnen) offen
document.addEventListener('toggle', e => { const r = e.target.dataset?.rvRolle; if (r && e.target.isConnected) e.target.open ? RV_OFFEN.add(r) : RV_OFFEN.delete(r); }, true);
const sperrText = t => t === 0 ? 'unbegrenzt' : t === 1 ? '1 Tag' : `${t} Tage`;
const loeschOptionen = w => Object.entries(F.ANHAENGE).map(([k, t]) => `<option value="${k}" ${k === w ? 'selected' : ''}>${esc(t)}</option>`).join('');
function rollenVorgabenHtml() {
  const E = hol('rollenrechte') || {}, R = F.ROLLEN_EINSTELLBAR, V = Object.fromEntries(R.map(r => [r, F.rollenVorgabe(r)]));
  const gruppen = [['taetig', 'Tätigkeiten', NUR_HAKEN], ['stamm', 'Stammdaten', { ...F.STAMM_RECHTE, ...F.STAMM_ZUSATZ }], ['dok', 'Dokumente', F.DOK_RECHT_NAMEN], ['verw', 'Verwaltung', F.VERW_RECHTE]];
  const haken = (r, art, k, t) => `<input type="checkbox" data-c="rvSetzen" data-rolle="${r}" data-art="${art}" data-k="${k}" ${V[r][art].includes(k) ? 'checked' : ''} aria-label="${esc(r)}: ${esc(t)}">`;
  const start = (r, v, t) => startWahl(startStandVon(v, V[r].taetig, V[r].selbst), `data-c="rvStart" data-rolle="${r}" data-v="${v}" aria-label="${esc(r)}: ${esc(t)} starten"`);
  const termine = r => `<select data-c="rvTermine" data-rolle="${r}" aria-label="${esc(r)}: Termine planen">${Object.entries(F.TERMINE).map(([k, t]) => `<option value="${k}" ${V[r].termine === k ? 'selected' : ''}>${esc(t.replace(' Termine planen', '').replace('Termine planen', ''))}</option>`).join('')}</select>`;
  const abschluss = r => F.stufeVon(r) >= 2 ? '<span class="mut">selbst</span>' : `<select data-c="rvAbschluss" data-rolle="${r}" aria-label="${esc(r)}: Inbetriebnahme abschließen">${AB_WAHL.map(([k, t]) => `<option value="${k}" ${V[r].abschluss === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  // Handy: je Rolle eine Karte zum Aufklappen (drei Spalten mit Haken neben langen Texten sind dort nicht lesbar)
  const karten = () => `<div id="rollenvorgaben" class="rv-karten">${R.map(r => `<details class="karte" data-rv-rolle="${r}" ${RV_OFFEN.has(r) ? 'open' : ''}><summary><b>${esc(r)}</b>${rvAngepasst(E[r]) ? ' <small class="mut">(angepasst)</small>' : ''}</summary>
    <h4>Vorgänge starten</h4><div class="rv-start">${Object.entries(F.VORGAENGE).map(([v, t]) => `<label><span>${esc(t)}</span>${start(r, v, t)}</label>`).join('')}</div>
    <h4>Abschließen</h4><label class="feld"><span>Inbetriebnahme abschließen</span>${abschluss(r)}</label>
    ${gruppen.map(([art, n, L]) => `<h4>${n}</h4><ul class="schlicht">${Object.entries(L).map(([k, t]) => `<li><label class="check">${haken(r, art, k, t)} <span>${esc(t)}</span></label></li>`).join('')}</ul>`).join('')}
    <h4>Termine</h4><label class="feld"><span>Termine planen</span>${termine(r)}</label></details>`).join('')}</div>`;
  const zeile = (art, k, t) => `<tr><td>${esc(t)}</td>${R.map(r => `<td class="mitte">${haken(r, art, k, t)}</td>`).join('')}</tr>`;
  return `<h3 id="rv-titel">Vorgaben der Rollen</h3><p class="mut klein">Gilt für alle Konten dieser Rolle, für die unter „Rechte“ nichts Eigenes gewählt ist.</p><p class="mut klein"><b>Vorgänge starten:</b> ${START_HILFE}</p>
    ${HANDY.matches ? karten() : `<div class="tabelle-rahmen"><table class="liste eng breit" id="rollenvorgaben"><thead><tr><th>Recht</th>${R.map(r => `<th class="mitte">${({ Monteur: 'Mon&shy;teur', Techniker: 'Tech&shy;niker', Projektleiter: 'Projekt&shy;leiter' })[r] || esc(r)}${rvAngepasst(E[r]) ? ' <small class="mut">(angepasst)</small>' : ''}</th>`).join('')}</tr></thead><tbody>
    <tr class="gruppe"><th colspan="${R.length + 1}">Vorgänge starten</th></tr>${Object.entries(F.VORGAENGE).map(([v, t]) => `<tr><td>${esc(t)}</td>${R.map(r => `<td class="mitte">${start(r, v, t)}</td>`).join('')}</tr>`).join('')}
    <tr class="gruppe"><th colspan="${R.length + 1}">Abschließen</th></tr><tr><td>Inbetriebnahme abschließen <small class="mut">(auf Anfrage = der Projektleiter schließt ab)</small></td>${R.map(r => `<td class="mitte">${abschluss(r)}</td>`).join('')}</tr>
    ${gruppen.map(([art, n, L]) => `<tr class="gruppe"><th colspan="${R.length + 1}">${n}</th></tr>${Object.entries(L).map(([k, t]) => zeile(art, k, t)).join('')}`).join('')}
    <tr class="gruppe"><th colspan="${R.length + 1}">Termine</th></tr><tr><td>Termine planen <small class="mut">(eigene = als Techniker eingetragen oder zu einem Auftrag, für den man zuständig ist; sehen dürfen alle)</small></td>${R.map(r => `<td class="mitte">${termine(r)}</td>`).join('')}</tr>
    </tbody></table></div>`}${R.some(r => rvAngepasst(E[r])) ? '<p><button class="b klein" data-a="rvAuslieferung">Auslieferungsstand der Vorgaben wiederherstellen</button></p>' : ''}
    <h3 id="ab-titel">Automatisch abmelden</h3><p class="mut klein">Nach dieser Zeit ohne Eingabe wird abgemeldet. Am Gerät lässt sich nur eine kürzere Zeit wählen. Der Server beendet eine Anmeldung im Browser auch selbst, wenn sie so lange keinen Kontakt hatte; gesperrt wird dabei nichts.</p>
    <div class="raster" id="abmeldenvorgaben">${F.ROLLEN.map(r => `<label class="feld"><span>${esc(r)}</span><select data-c="rvAbmelden" data-rolle="${r}" aria-label="Automatisch abmelden: ${esc(r)}">${F.ABMELDEN_MIN.map(m => `<option value="${m}" ${m === F.rollenVorgabe(r).abmelden ? 'selected' : ''}>${m ? 'nach ' + F.abmeldenText(m) : 'keine Vorgabe'}</option>`).join('')}</select></label>`).join('')}</div>
    <h3 id="al-titel">Im laufenden Auftrag löschen</h3><p class="mut klein">Anhänge, Dokumente und Aufgaben eines Auftrags, bis er abgeschlossen ist. Einen Löschantrag bestätigt der Projektleiter des Auftrags oder wer den Eintrag hochgeladen bzw. angelegt hat. ${anleitungA('bedienung-loeschen')}</p>
    <div class="raster" id="anhaengevorgaben">${R.map(r => `<label class="feld"><span>${esc(r)}</span><select data-c="rvAnhaenge" data-rolle="${r}" aria-label="Im laufenden Auftrag löschen: ${esc(r)}">${loeschOptionen(F.anhaengeVorgabe(r))}</select></label>`).join('')}</div>
    <h3 id="ff-titel">Eigene Fotos und Dateien löschen</h3><p class="mut klein">Außerhalb von Aufträgen: So lange nach dem Hochladen darf jeder seine eigenen Fotos und Dateien wieder löschen.</p>
    <div class="raster" id="fotofristvorgaben">${R.map(r => `<label class="feld"><span>${esc(r)}</span><select data-c="rvFotofrist" data-rolle="${r}" aria-label="Eigene Fotos und Dateien löschen: ${esc(r)}">${F.FOTOFRIST_STD.map(h => `<option value="${h}" ${h === V[r].fotofrist ? 'selected' : ''}>${h ? 'bis ' + F.fotofristText(h) + ' danach' : 'nie'}</option>`).join('')}</select></label>`).join('')}</div>
    <h3 id="sf-titel">Sperrfrist</h3><p class="mut klein">Tage ohne Kontakt zum Server, bis das Gerät seine Daten sperrt. „Allgemein“ = Vorgabe unter Geräte › Vorgaben (${sperrText(hol('vorgaben')?.sperrfristTage ?? 14)}).</p>
    <div class="raster" id="sperrfristvorgaben">${F.ROLLEN.map(r => `<label class="feld"><span>${esc(r)}</span><select data-c="rvSperrfrist" data-rolle="${r}" aria-label="Sperrfrist: ${esc(r)}"><option value="">allgemein</option>${F.SPERRFRIST_TAGE.map(t => `<option value="${t}" ${t === F.rollenVorgabe(r).sperrfrist ? 'selected' : ''}>${sperrText(t)}</option>`).join('')}</select></label>`).join('')}</div>`;
}
A.rvSetzen = el => {
  const r = el.dataset.rolle, v = F.rollenVorgabe(r), L = new Set(v[el.dataset.art]);
  el.checked ? L.add(el.dataset.k) : L.delete(el.dataset.k);
  speichere('einstellung', 'rollenrechte', { [r]: { ...v, tv: F.TAETIG_V, [el.dataset.art]: [...L] } }); toast(`Vorgabe für ${r} gespeichert. Sie gilt ab dem nächsten Abgleich der Geräte.`); UI.neuZeichnen();
};
/** Startrecht eines Vorgangs je Rolle (23.12.2026): taetig = darf durchführen, selbst = auch ohne Zuweisung */
A.rvStart = el => {
  const { rolle: r, v } = el.dataset, V = F.rollenVorgabe(r), ohne = L => L.filter(x => x !== v);
  speichere('einstellung', 'rollenrechte', { [r]: { ...V, tv: F.TAETIG_V, taetig: [...ohne(V.taetig), ...(el.value ? [v] : [])], selbst: [...ohne(V.selbst), ...(el.value === 'selbst' ? [v] : [])] } });
  toast(`${r}: ${F.VORGAENGE[v]} – ${START.find(x => x[0] === el.value)[1]}.`); UI.neuZeichnen();
};
/** Inbetriebnahme abschließen je Rolle (30.12.2026) */
A.rvAbschluss = el => {
  const r = el.dataset.rolle; speichere('einstellung', 'rollenrechte', { [r]: { ...F.rollenVorgabe(r), tv: F.TAETIG_V, abschluss: el.value } });
  toast(`${r}: Inbetriebnahme ${AB_WAHL.find(x => x[0] === el.value)[1]} abschließen.`); UI.neuZeichnen();
};
/** Automatisch abmelden je Rolle (21.12.2026): auch für Benutzer und Administrator; bei den übrigen Rollen bleiben die anderen Vorgaben erhalten (ein Feld je Rolle) */
A.rvAbmelden = el => {
  const r = el.dataset.rolle, m = +el.value;
  rvZeitSetzen(r, 'abmelden', m);
  toast(m ? `${r}: abmelden nach ${F.abmeldenText(m)} ohne Eingabe.` : `${r}: keine Vorgabe zum Abmelden.`);
};
A.rvTermine = el => { const r = el.dataset.rolle; speichere('einstellung', 'rollenrechte', { [r]: { ...F.rollenVorgabe(r), tv: F.TAETIG_V, termine: el.value } }); toast(`${r}: ${F.TERMINE[el.value]}.`); UI.neuZeichnen(); };
A.rvFotofrist = el => { const r = el.dataset.rolle, h = +el.value; rvZeitSetzen(r, 'fotofrist', h); toast(h ? `${r}: eigene Dateien bis ${F.fotofristText(h)} nach dem Hochladen löschen.` : `${r}: eigene Dateien nicht selbst löschen.`); };
A.rvAnhaenge = el => { const r = el.dataset.rolle; rvZeitSetzen(r, 'anhaenge', el.value === F.anhaengeVorgabe(r, true) ? null : el.value); toast(`${r}: im laufenden Auftrag löschen – ${F.ANHAENGE[el.value]}.`); };
A.rvSperrfrist = el => { const r = el.dataset.rolle, t = el.value === '' ? null : +el.value; rvZeitSetzen(r, 'sperrfrist', t); toast(t === null ? `${r}: allgemeine Sperrfrist.` : `${r}: Sperrfrist ${sperrText(t)}.`); };
A.rvAuslieferung = async () => {
  if (!await frage('Vorgaben der Rollen', 'Für Monteur, Techniker und Projektleiter wieder die mitgelieferten Vorgaben verwenden?', 'Wiederherstellen')) return;
  const E = hol('rollenrechte') || {};      // Abmelden und Sperrfrist bleiben
  speichere('einstellung', 'rollenrechte', Object.fromEntries(F.ROLLEN_EINSTELLBAR.map(r => [r, Object.keys(rvZeiten(E[r])).length ? rvZeiten(E[r]) : null]))); UI.neuZeichnen();
};
A.bnRegistrierung = el => { speichere('einstellung', 'vorgaben', { registrierung: el.checked }); toast(el.checked ? 'Selbst registrieren ist erlaubt.' : 'Selbst registrieren ist abgeschaltet.'); };
/** Geräte an Administrator-Konten bindet nur ein Administrator (Server: kopplung.ziel_pruefen) */
const kopplungsZiel = b => F.stufe() >= 3 || b.rolle !== 'Administrator';
/** Kopplung (Recht „geraete“): Einmal-Code erzeugen, Anfragen freigeben, Bluetooth-Brücke des Servers */
function kopplungAnsicht(c) {
  c.innerHTML = `<div class="titelzeile"><h2>Kopplung</h2>${anleitungLink('bedienung-koppeln')}<div class="knopfreihe"><button class="b primaer" data-a="bnZugang">Gerät koppeln …</button></div></div>
    <p class="mut">Nur für Geräte mit der App. Im Browser ist kein Koppeln nötig.</p>
    <h3>Kopplungsanfragen</h3><div id="hubanfragen" data-nur-freigabe="1"><p class="mut">Lade …</p></div>
    <h3>Abgleich über Bluetooth</h3><p class="mut klein">Für Geräte ohne Netzwerk; PC vorher im Betriebssystem und in Android koppeln.</p><div id="hubbt"><p class="mut">Lade …</p></div>`;
  hubAnfragen(); hubBt();
}
/** Geräte (Recht „geraete“): gekoppelte und angemeldete Geräte aller Konten */
async function geraeteVerwaltung(c) {
  c.innerHTML = `<h2>Alle Geräte</h2>${anleitungLink('bedienung-koppeln')}<p class="mut">Je Person stehen sie unter <a href="#/einstellungen/benutzer">Benutzer</a>, ein neues Gerät kommt über <a href="#/einstellungen/geraete/kopplung">Kopplung</a> dazu.</p>
    <h3>Gekoppelte Geräte</h3><p class="mut klein">Konto umstellen, sperren, Daten löschen; die Sperrfrist je Gerät geht der <a href="#/einstellungen/geraete/vorgaben">Vorgabe</a> vor.</p><div id="hubgeraete"><p class="mut">Lade …</p></div>
    <h3>Angemeldete Browser und Geräte</h3><div id="bn-geraete"><p class="mut">Lade …</p></div>`;
  let konten = []; try { konten = (await api('benutzer')).liste.filter(b => b.aktiv && !b.antrag && kopplungsZiel(b)); } catch (e) { /* ohne Verbindung: die Listen melden es selbst */ }
  hubGeraete(konten);
  api('geraete').then(g => { const z = $('#bn-geraete'); if (z) z.innerHTML = geraeteTabelle(g.liste, true); }).catch(e => { const z = $('#bn-geraete'); if (z) z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; });
}
/** Vorgaben für die Geräte aller Konten (Recht „geraete“): Umfang, Termin-Vorschau, Sperrfrist, Speicher */
function geraeteVorgaben(c) {
  const v = F.vorgaben();
  c.innerHTML = `<h2>Vorgaben</h2>${anleitungLink('bedienung-koppeln')}<p class="mut">Gelten für die Geräte aller Konten.</p>
    <div class="karte" data-sichern="Vorgaben der Geräte"><div class="raster">
      <label class="feld"><span>Daten auf den Geräten</span><select id="vg-umfang"><option value="alles" ${v.umfang !== 'zugewiesen' ? 'selected' : ''}>Alle freigegebenen Anlagen</option><option value="zugewiesen" ${v.umfang === 'zugewiesen' ? 'selected' : ''}>Zugewiesene Anlagen und Anlagen mit Termin in der Vorschau</option></select><small class="mut">gilt für Techniker und Benutzer, die auf ihrem Gerät nichts anderes gewählt haben</small></label>
      <label class="feld"><span>Termin-Vorschau (Tage)</span><input id="vg-vorschau" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(v.vorschauTage)}"><small class="mut">Anlagen mit Termin in diesem Zeitraum kommen zusätzlich auf das Gerät</small></label>
      <label class="feld"><span>Sperrfrist (Tage, 0 = unbegrenzt)</span><input id="ab-frist" type="number" min="0" max="3650" step="1" inputmode="numeric" value="${esc(hol('vorgaben')?.sperrfristTage ?? 14)}"><small class="mut">Tage ohne Kontakt zum Server, bis die Daten verschlossen bleiben</small></label></div>${SPU.speicherVorgabeHtml()}
      <p class="knopfreihe links"><button class="b primaer" data-a="abFrist">Vorgaben speichern</button></p></div>`;
}
// ---------- Benutzer (22.12.2026): je Person eine Zeile mit Konto, Schreibweisen als Techniker und Geräten. Technikerverwaltung (Liste 14.12.2026, Spec B): Namen aus den Daten, Personen und Konten zusammenführen
let PE_LISTE = [], PE_KONTEN = [];
const PE_ARTEN = { anlage: ['Anlage', 'Anlagen'], termin: ['Termin', 'Termine'], auftrag: ['Auftrag', 'Aufträge'], pruefung: ['Prüfung', 'Prüfungen'], buchung: ['Buchung', 'Buchungen'], einsatz: ['Einsatz', 'Einsätze'] };
const peDaten = () => Object.fromEntries(Object.keys(PE.FELDER).map(a => [a, liste(a)]));
const PE_MAX_ALIASE = 50, PE_MAX_NAME = 80;   // wie die Feldprüfung der Person am Server
const peZaehlText = z => Object.entries(PE_ARTEN).filter(([a]) => z[a]).map(([a, n]) => mehrzahl(z[a], ...n)).join(', ') || '–';
const PE_VS = 'technikerverschieden';   // Einstellung: als „verschiedene Personen“ markierte Namenspaare, ein Feld je Paar (PE.paarFeld → paarSchluessel)
const peVerschieden = () => new Set(Object.entries(hol(PE_VS) || {}).filter(([k, v]) => k.startsWith('ng_') && typeof v === 'string').map(([, v]) => v));
const peVerschiedenMerken = paare => { if (paare.length) speichere('einstellung', PE_VS, Object.fromEntries(paare.map(([a, b]) => [PE.paarFeld(a, b), PE.paarSchluessel(a, b)]))); };
let PE_GRUPPEN = [];
const peGruende = g => g.gruende.map(x => PE.GRUENDE[x]).join(', ');
/** Geräte je Konto: gekoppelte (an das Konto gebunden) und Anmeldungen im Browser; nur mit dem Recht „geraete“ am Server, sonst null */
async function geraeteJeKonto() {
  if (S.geraet || !F.darfVerw('geraete')) return null;
  const [h, g] = await Promise.all(['kopplung/geraete', 'geraete'].map(p => api(p).then(r => r.liste).catch(() => null)));
  if (!h && !g) return null;
  return id => ({ gekoppelt: (h || []).filter(x => x.benutzer === id), angemeldet: (g || []).filter(x => x.benutzer === id && !x.loeschen) });
}
const kontoGeraete = (b, G) => { const { gekoppelt, angemeldet } = G(b.id);
  return `${gekoppelt.length || angemeldet.length ? `<ul class="schlicht bn-geraete">${gekoppelt.map(g => `<li>${esc(g.name || 'Gerät')} ${hubStand(g)}<small class="mut"> zuletzt ${g.zuletzt ? de(g.zuletzt) : 'nie'}</small></li>`).join('')}${angemeldet.length ? `<li>${mehrzahl(angemeldet.length, 'Anmeldung', 'Anmeldungen')} im Browser<small class="mut"> zuletzt ${de(angemeldet[0].zuletzt)}</small></li>` : ''}</ul>` : ''}${b.aktiv !== false && kopplungsZiel(b) ? `<button class="b mini" data-a="bnZugang" data-id="${esc(b.id)}" aria-label="Gerät für ${esc(b.name)} koppeln">＋ Gerät</button>` : ''}`; };
async function benutzer(c) {
  c.innerHTML = '<h2>Benutzer</h2><p class="mut">Lade …</p>';
  const admin = F.stufe() >= 3; let off = '', antraege = [];
  const [K, G] = await Promise.all([api('benutzer').catch(e => { off = `<p class="hinweis">${esc(e.message)} – ohne Verbindung zum Server fehlen die Konten in dieser Liste.</p>`; return { liste: [] }; }), geraeteJeKonto()]);
  if (!c.isConnected) return;
  PE_KONTEN = K.liste.filter(b => !b.antrag);   // auch gesperrte Konten: sonst ginge ihre Zuordnung verloren
  if (admin) antraege = K.liste.filter(b => b.antrag);
  PE_LISTE = PE.personenListe(liste('person'), PE_KONTEN, PE.namenAusDaten(peDaten())).sort((a, b) => (a.vorschlag || PE.schluessel(a.name)).localeCompare(b.vorschlag || PE.schluessel(b.name), 'de') || a.name.localeCompare(b.name, 'de'));
  PE_GRUPPEN = PE.vorschlagGruppen(PE_LISTE, peVerschieden());
  const inGruppe = new Set(PE_GRUPPEN.flatMap(g => g.eintraege)), drin = new Set(PE_LISTE.map(e => e.konto?.id));
  // Konten mit der Rolle „Benutzer“ (lesen nur mit) sind keine Techniker, gehören aber in diese Liste
  PE_LISTE.push(...PE_KONTEN.filter(b => !drin.has(b.id)).map(b => ({ name: b.name, konto: b, zaehler: {}, nurKonto: true })));
  // Vorschläge oben: je vermutlich gleicher Person eine Zeile, Knöpfe untereinander (ul.knopfspalte, VORGABEN 20.12.2026)
  const vorschlaege = PE_GRUPPEN.length ? `<div class="karte pe-vorschlaege"><h3>Vermutlich dieselbe Person (${PE_GRUPPEN.length})</h3>
    <ul class="knopfspalte">${PE_GRUPPEN.map((g, i) => `<li data-g="${i}"><span><b title="Dieser Name bleibt (im Dialog änderbar)">${esc(g.ziel.name)}</b> · ${g.eintraege.slice(1).map(e => esc(e.name)).join(' · ')} <small class="mut">(${esc(peGruende(g))})</small></span>
      <span class="knopfreihe"><button class="b mini primaer" data-a="peVorschlag" data-g="${i}">Zusammenführen …</button><button class="b mini" data-a="peVerschieden" data-g="${i}" title="Nicht mehr vorschlagen">Verschiedene Personen</button></span></li>`).join('')}</ul></div>` : '';
  const offene = antraege.length ? `<div class="karte hinweis"><h3>Offene Registrierungen</h3><table class="liste eng"><tbody>${antraege.map(b => `<tr><td><b>${esc(b.name)}</b> (${esc(b.login)})<br><small class="mut">${de(b.antrag.datum)}${b.antrag.bemerkung ? ' – ' + escz(b.antrag.bemerkung) : ''}</small></td>
      <td><select id="rg-${b.id}" aria-label="Rolle">${F.ROLLEN.map(r => `<option ${r === 'Techniker' ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td class="aktionen"><button class="b mini primaer" data-a="rgFrei" data-id="${b.id}">Freigeben</button> <button class="b mini gefahr" data-a="rgAb" data-id="${b.id}" data-n="${esc(b.name)}">Ablehnen</button></td></tr>`).join('')}</tbody></table></div>` : '';
  const name = (e, i) => `<label class="check"><input type="checkbox" data-pe="${i}" aria-label="${esc(e.name)} auswählen" ${e.nurKonto ? 'hidden' : ''}> <span>${esc(e.name)}${e.person?.kuerzel || e.konto?.kuerzel ? ` <small class="mut">${esc(e.person?.kuerzel || e.konto.kuerzel)}</small>` : ''}</span></label>${e.vorschlag || inGruppe.has(e) ? ' <span class="marke gelb" title="Ähnliche Schreibweise – siehe Vorschläge oben">vermutlich dieselbe Person</span>' : ''}${e.person?.aktiv === false ? ' <span class="marke grau" title="Wird in Auswahllisten nicht mehr angeboten">als Techniker inaktiv</span>' : ''}${e.konto && e.konto.aktiv !== false && PE.namenMehrdeutig(e.konto, liste('person'), PE_KONTEN) ? ' <span class="marke rot pe-mehrdeutig" title="Ein anderes Konto oder eine Person eines anderen Kontos hat denselben Namen – „nur zugewiesene Anlagen“ erkennt dieses Konto erst über eine zugeordnete Person">⚠ Name mehrdeutig – bitte eine Person zuordnen</span>' : ''}${e.person?.aliase?.length ? `<br><small class="mut">auch: ${esc(e.person.aliase.join(', '))}</small>` : ''}`;
  const konto = e => { const b = e.konto, re = admin ? rechteText(b) : 'keine';
    return `<span class="bn-konto">${esc(b.login)}</span>${b.name !== e.name ? ` <small class="mut">(${esc(b.name)})</small>` : ''} · ${esc(b.rolle)}${b.aktiv === false ? ' <span class="marke rot">gesperrt</span>' : b.wechseln ? ' <span class="marke gelb" title="Noch nicht angemeldet: das Startpasswort gilt noch">Startpasswort</span>' : ''}${re.startsWith('keine') && !re.includes('·') ? '' : `<br><small class="mut">${esc(re)}</small>`}`; };
  const bearb = (i, text) => `<button class="b mini" data-a="peBearb" data-i="${i}">${text}</button>`, sperre = '<small class="mut" title="Techniker mit Konto: Name, Schreibweisen und Zusammenführung bestimmen, welche Anlagen das Konto sieht">pflegt der Administrator</small>';
  const zeile = mit => ([e, i]) => `<tr data-i="${i}" class="${e.konto?.aktiv === false || (!e.konto && e.person?.aktiv === false) ? 'erledigt' : ''}"><td>${name(e, i)}</td>${mit ? `<td>${konto(e)}</td>${G ? `<td>${kontoGeraete(e.konto, G)}</td>` : ''}` : ''}<td><small>${esc(peZaehlText(e.zaehler))}</small></td>
    <td>${mit ? (admin ? `<button class="b mini" data-a="bnBearb" data-w='${esc(JSON.stringify(e.konto))}'>Konto</button> <button class="b mini" data-a="bnRechte" data-w='${esc(JSON.stringify(e.konto))}'>Rechte</button>${e.nurKonto ? '' : ' ' + bearb(i, 'Techniker')}` : sperre)
      : e.person?.konto && !admin ? sperre : `${bearb(i, 'Bearbeiten')}${admin ? ` <button class="b mini" data-a="peKontoNeu" data-i="${i}">Konto anlegen</button>` : ''}`}</td></tr>`;
  const alle = PE_LISTE.map((e, i) => [e, i]), mitK = alle.filter(([e]) => e.konto).sort(([a], [b]) => a.name.localeCompare(b.name, 'de')), ohneK = alle.filter(([e]) => !e.konto);
  const tabelle = (L, mit) => `<table class="liste k-benutzer k-techniker"><thead><tr><th>Name</th>${mit ? `<th>Konto</th>${G ? '<th>Geräte</th>' : ''}` : ''}<th>Als Techniker in</th><th></th></tr></thead><tbody>${L.map(zeile(mit)).join('')}</tbody></table>`;
  c.innerHTML = `<div class="titelzeile"><h2>Benutzer</h2>${anleitungLink('bedienung-benutzer')}<div class="knopfreihe"><button class="b" data-a="peZusammen">Ausgewählte zusammenführen …</button><button class="b" data-a="peNeu">＋ Techniker</button>${admin ? '<button class="b primaer" data-a="bnNeu">＋ Benutzer</button>' : ''}</div></div>
    <p class="mut">Je Person eine Zeile: Konto, Geräte und unter welchen Namen sie als Techniker in den Daten steht.</p>${off}${offene}${vorschlaege}
    ${mitK.length ? `<h3>Mit Konto (${mitK.length})</h3>${tabelle(mitK, true)}` : ''}
    ${ohneK.length || off ? `<h3>Techniker ohne Konto (${ohneK.length})</h3>${tabelle(ohneK, false)}` : ''}
    ${admin ? `<h3>Selbst registrieren</h3><p><label class="check"><input type="checkbox" id="vg-reg" data-c="bnRegistrierung" ${F.vorgaben().registrierung ? 'checked' : ''}> Neue Kolleginnen und Kollegen dürfen sich selbst registrieren</label> <small class="mut">(gilt erst nach Freigabe durch einen Administrator)</small></p>` : ''}`;
}
async function peDialog(e) {
  const p = e?.person, werte = { name: p?.name || e?.name || '', kuerzel: p?.kuerzel || e?.konto?.kuerzel || '', konto: p?.konto || e?.konto?.id || '', aktiv: p ? p.aktiv !== false : true, aliase: p?.aliase || [] };
  const ok = await dialog(e ? 'Techniker bearbeiten' : 'Techniker anlegen', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true }], ['kuerzel', 'Kürzel', 'text'],
    ...(F.stufe() >= 3 ? [['konto', 'Konto', 'wahl', { werte: [...PE_KONTEN.map(b => [b.id, `${b.name} (${b.login})${b.aktiv === false ? ' (gesperrt)' : ''}`]), ...(werte.konto && !PE_KONTEN.some(b => b.id === werte.konto) ? [[werte.konto, 'unbekanntes Konto']] : [])], leer: 'kein Konto' }]] : []), ['aktiv', 'Aktiv (in Auswahllisten anbieten)', 'check'], ['aliase', 'Weitere Schreibweisen', 'mehrfach', { max: 80, platz: 'z. B. MÜLLER HANS' }]], werte)}</div>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d); if (x.name.length > 80) throw new Error('Der Name ist zu lang (höchstens 80 Zeichen).');
      if (x.kuerzel.length > 20) throw new Error('Das Kürzel ist zu lang (höchstens 20 Zeichen).');
      const alt = werte.name.trim(), aliase = [...new Set([...x.aliase, ...(p && alt && alt !== x.name ? [alt] : [])])].filter(n => n !== x.name);
      if (aliase.length > PE_MAX_ALIASE) throw new Error(`Zu viele Schreibweisen (${aliase.length}, höchstens ${PE_MAX_ALIASE}). Bitte nicht mehr benötigte entfernen.`);
      speichere('person', p?.id, { name: x.name, kuerzel: x.kuerzel, konto: (F.stufe() >= 3 ? x.konto : werte.konto) || null, aktiv: x.aktiv, aliase });   // Konto ordnet nur der Administrator zu
    } });
  if (ok) { toast('Gespeichert.'); UI.neuZeichnen(); }
}
A.peNeu = () => peDialog(null);
A.peBearb = el => peDialog(PE_LISTE[+el.dataset.i]);
/** Konto für einen Techniker anlegen: Name und Kürzel vorbelegt, danach ist die Person dem Konto zugeordnet */
A.peKontoNeu = el => { const e = PE_LISTE[+el.dataset.i]; if (e && !e.konto) bnDialog(null, e); };
const peKontoVon = e => e.konto?.id || e.person?.konto || null;
A.peZusammen = () => {
  const E = $$('[data-pe]:checked').map(c => PE_LISTE[+c.dataset.pe]).filter(Boolean);
  if (E.length < 2) { toast('Bitte mindestens zwei Zeilen ankreuzen.', 'fehler'); return; }
  if (new Set(E.map(peKontoVon).filter(Boolean)).size > 1) { toast('Zwei Konten sind zwei Personen – erst eines lösen.', 'fehler'); return; }
  const mitKonto = E.findIndex(peKontoVon);   // ein Konto unter den Zeilen: seine Zeile ist als Ziel vorgewählt
  return peZusammenfuehren(E, E[Math.max(mitKonto, 0)], false);
};
A.peVorschlag = el => { const g = PE_GRUPPEN[+el.dataset.g]; if (g) return peZusammenfuehren(g.eintraege, g.ziel, true); };
A.peVerschieden = el => {
  const g = PE_GRUPPEN[+el.dataset.g]; if (!g) return;
  const paare = []; g.eintraege.forEach((a, i) => g.eintraege.slice(i + 1).forEach(b => paare.push([a.name, b.name])));
  peVerschiedenMerken(paare); toast('Wird nicht mehr vorgeschlagen.'); UI.neuZeichnen();
};
/** Zusammenführen in einem Schritt (20.12.2026): ein Dialog mit Zielwahl („bleibt“), Haken je Schreibweise („dabei“) und Vorschau, die sich sofort anpasst.
 *  Aus einem Vorschlag (`vorschlag`): abgewählte Schreibweisen werden als „verschiedene Personen“ gemerkt und nicht wieder vorgeschlagen. */
async function peZusammenfuehren(E, zielVor, vorschlag) {
  const namen = e => [e.name, ...(e.person?.aliase || [])].map(n => String(n).trim()).filter(Boolean);
  const wahl = d => { const z = E[+(d.querySelector('[name="pe-ziel"]:checked')?.value ?? -1)] || null;
    return { ziel: z, dabei: E.filter((e, i) => e === z || d.querySelector(`[data-dabei="${i}"]`)?.checked) }; };
  const rechnen = ({ ziel, dabei }) => {
    if (!ziel || dabei.length < 2) return { fehler: 'Bitte mindestens zwei Schreibweisen auswählen.' };
    const konten = new Set(dabei.map(peKontoVon).filter(Boolean));
    if (konten.size > 1) return { fehler: 'Zwei Konten sind zwei Personen – nur eines davon auswählen.' };
    const alte = [...new Set(dabei.flatMap(namen))], zielName = ziel.person?.name || ziel.name;
    const aliase = [...new Set([...(ziel.person?.aliase || []), ...alte])].filter(n => n !== zielName);
    if (aliase.length > PE_MAX_ALIASE) return { fehler: `Zu viele Schreibweisen (${aliase.length}, höchstens ${PE_MAX_ALIASE}) – bitte zuerst nicht mehr benötigte Schreibweisen an den Personen entfernen.` };
    const lang = aliase.find(n => n.length > PE_MAX_NAME);
    if (lang) return { fehler: `Die Schreibweise „${lang.slice(0, 40)}…“ ist zu lang (höchstens ${PE_MAX_NAME} Zeichen) – bitte zuerst im Datensatz kürzen.` };
    const kontoZeile = dabei.find(peKontoVon);
    return { ziel, dabei, alte, zielName, aliase, kontoId: kontoZeile ? peKontoVon(kontoZeile) : null, kontoAnders: kontoZeile && kontoZeile !== ziel ? kontoZeile : null, ...PE.zusammenfuehrenVorschau(ziel.name, alte, peDaten()) };
  };
    const vorschau = d => {
    const r = rechnen(wahl(d)), z = d.querySelector('#pe-vorschau');
    E.forEach((e, i) => { const h = d.querySelector(`[data-dabei="${i}"]`); if (h) { const istZiel = e === r.ziel || d.querySelector(`[name="pe-ziel"][value="${i}"]`)?.checked; h.disabled = !!istZiel; if (istZiel) h.checked = true; } });
    z.innerHTML = r.fehler ? `<span class="fehler">${esc(r.fehler)}</span>` : folgenHtml([['anders', 'Wird umbenannt', 'in ' + mehrzahl(r.plan.length, 'Datensatz', 'Datensätzen'), `${r.alte.filter(n => n !== r.ziel.name).join(', ')} → „${r.ziel.name}“`],
      r.gesperrt && ['bleibt', 'Bleibt gleich', mehrzahl(r.gesperrt, 'abgeschlossenes Protokoll', 'abgeschlossene Protokolle'), 'mit dem alten Namen, aber weiter richtig zugeordnet'],
      r.kontoAnders && ['geht', 'Wird zugeordnet', `Das Konto von „${r.kontoAnders.name}“ gehört dann zu „${r.ziel.name}“`, 'zugewiesene Anlagen bleiben erhalten']]);
  };
  const zeilen = E.map((e, i) => `<tr><td><label class="radio"><input type="radio" name="pe-ziel" value="${i}" ${e === zielVor ? 'checked' : ''} aria-label="${esc(e.name)} bleibt"></label></td><td><label class="check"><input type="checkbox" data-dabei="${i}" checked aria-label="${esc(e.name)} zusammenführen"></label></td>
    <td>${esc(e.name)}${peKontoVon(e) ? ' <span class="marke blau">Konto</span>' : ''}${e.person ? '' : ' <small class="mut">nur Name</small>'}</td><td><small>${esc(peZaehlText(e.zaehler))}</small></td></tr>`).join('');
  let erg = null;
  const ok = await dialog('Techniker zusammenführen', `<p>Ein Name bleibt, die anderen werden durch ihn ersetzt und als Alias behalten.</p>
    <table class="liste eng pe-wahl"><thead><tr><th>Bleibt</th><th>Dabei</th><th>Schreibweise</th><th>Vorkommen</th></tr></thead><tbody>${zeilen}</tbody></table><div id="pe-vorschau" aria-live="polite"></div>`, {
    okText: 'Zusammenführen', beiOk: d => { const r = rechnen(wahl(d)); if (r.fehler) throw new Error(r.fehler); erg = { ...r, ohne: E.filter(e => !r.dabei.includes(e)) }; } },
    d => { vorschau(d); d.addEventListener('change', () => vorschau(d)); });
  if (!ok || !erg) return;
  const { ziel, dabei, alte, zielName, aliase, kontoId, ohne } = erg;
  // Plan erst jetzt berechnen: während des Dialogs kann ein Abgleich Datensätze geändert haben (z. B. ein Protokoll abgeschlossen)
  const { plan, gesperrt } = PE.zusammenfuehrenVorschau(ziel.name, alte, peDaten());
  SP.stapel(() => {
    const zid = speichere('person', ziel.person?.id, { name: zielName, aliase, ...(ziel.person ? {} : { aktiv: true }), ...(kontoId ? { konto: kontoId } : {}) });
    for (const q of dabei) if (q !== ziel && q.person) speichere('person', q.person.id, { zusammengefuehrt: zid });
    for (const pl of plan) speichere(pl.art, pl.id, pl.felder);
    if (vorschlag) peVerschiedenMerken(ohne.map(o => [o.name, zielName]));
  });
  toast(`Zusammengeführt: ${plan.length} Datensätze geändert.${gesperrt ? ` ${gesperrt} abgeschlossene Protokolle unverändert.` : ''}`); UI.neuZeichnen();
}
/** Kopplungsanfragen: eigene Anfrage (anfordern, Code einmal abholen); Administrator und Projektleiter geben frei oder lehnen ab */
async function hubAnfragen() {
  const z = $('#hubanfragen'); if (!z) return;
  let r; try { r = await api('kopplung/anfragen'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  const eigen = r.liste.find(a => a.eigen && ['offen', 'frei'].includes(a.status)), offen = r.darf ? r.liste.filter(a => a.status === 'offen') : [], zuletzt = r.liste.find(a => a.eigen && a.status === 'abgelehnt');
  z.innerHTML = `${r.darf && (offen.length || z.dataset.nurFreigabe) ? (offen.length ? `${z.dataset.nurFreigabe ? '' : '<h3>Anfragen anderer, die auf dich warten</h3>'}<table class="liste eng" id="ka-offen"><thead><tr><th>Angefordert</th><th>Konto</th><th>Gerät</th><th>Bemerkung</th><th></th></tr></thead><tbody>${offen.map(a => `<tr><td>${de(a.zeit)}</td><td>${esc(a.benutzer_name || '?')}</td><td>${esc(a.geraet || '')}</td><td><small>${escz(a.bemerkung || '')}</small></td>
    <td class="aktionen"><button class="b mini primaer" data-a="kcTun" data-id="${esc(a.id)}" data-w="frei">Freigeben</button> <button class="b mini" data-a="kcTun" data-id="${esc(a.id)}" data-w="ablehnen">Ablehnen</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut">Keine offenen Anfragen.</p>') : ''}
    ${z.dataset.nurFreigabe ? '' : `<div id="ka-eigen">${eigen ? (eigen.status === 'frei' ? `<p>Deine Anfrage wurde von ${esc(eigen.von || '')} freigegeben.</p><button class="b primaer" data-a="kcAbholen" data-id="${esc(eigen.id)}">Code anzeigen (einmalig)</button>`
    : `<p>Deine Anfrage vom ${de(eigen.zeit)}${eigen.geraet ? ' für „' + esc(eigen.geraet) + '“' : ''} wartet auf die Freigabe (Administrator oder wer Kopplungen freigeben darf). <button class="b mini imtext" data-a="kcTun" data-id="${esc(eigen.id)}" data-w="zurueck">Zurückziehen</button></p>`)
    : `${zuletzt ? `<p class="mut">Deine letzte Anfrage wurde abgelehnt (${esc(zuletzt.von || '')}).</p>` : ''}<button class="b" data-a="kcNeu">Kopplungscode für die App anfordern …</button>`}</div>`}`;
}
A.kcNeu = async () => {
  const w = await dialog('Kopplungscode anfordern', `<p class="mut">${F.stufe() >= 3 ? 'Als Administrator bekommst du den Code sofort.' : 'Nach der Freigabe holst du den Code hier ab und gibst ihn in der App ein.'} Er gilt 15 Minuten.</p>${anleitungLink('bedienung-koppeln')}
    <div class="raster">${felder([['name', 'Welches Gerät?', 'text', { pflicht: true, platz: 'z. B. Diensthandy' }], ['bemerkung', 'Bemerkung', 'textlang', { zeilen: 2 }]])}</div>`, { okText: 'Anfordern', beiOk: d => { pflicht(d); return lesen(d.querySelector('form')); } });
  if (!w) return;
  let x; try { x = await api('kopplung/anfragen', { methode: 'POST', daten: w }); } catch (e) { toast(e.message, 'fehler'); return hubAnfragen(); }
  if (x.status === 'frei') return codeAbholen(x.id);      // Administrator: ohne Freigabe (seit 1.5.3)
  toast('Angefordert. Du siehst hier, sobald die Anfrage freigegeben ist.'); hubAnfragen();
};
A.kcTun = async el => { try { await api('kopplung/anfragen/' + encodeURIComponent(el.dataset.id), { methode: 'POST', daten: { aktion: el.dataset.w } }); } catch (e) { toast(e.message, 'fehler'); } hubAnfragen(); };
A.kcAbholen = el => codeAbholen(el.dataset.id);
async function codeAbholen(id) {
  if (!await frage('Code anzeigen', 'Der Einmal-Code wird genau einmal angezeigt und gilt 15 Minuten. Hast du die App zum Koppeln bereit?', 'Anzeigen')) return hubAnfragen();
  let x; try { x = await api('kopplung/anfragen/' + encodeURIComponent(id), { methode: 'POST', daten: { aktion: 'abholen' } }); } catch (e) { toast(e.message, 'fehler'); return hubAnfragen(); }
  const c = x.code.slice(0, 4) + '-' + x.code.slice(4); let z = null; try { z = await zugang(); } catch (e) { }
  await dialog('Dein Kopplungscode', `<p>Code: <b class="kpcode" id="kp-code">${esc(c)}</b> – gültig bis ${new Date(Date.now() + x.gueltig_min * 60000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr, einmal verwendbar.</p>
    ${z ? koppelnHtml(z, x.code) : '<p class="mut">In der App die Adresse des Servers (oder über Bluetooth den PC) und diesen Code eingeben.</p>'}`, { breit: true, knoepfe: '<button class="b primaer" value="ok">Schließen</button>' }, d => koppelnZeichnen($('.koppelinfo', d)));
  hubAnfragen(); hubGeraete(); meineHub();
}
/** Bluetooth-Brücke des Servers ein- und ausschalten (nur Administrator) */
async function hubBt() {
  const z = $('#hubbt'); if (!z) return;
  let b; try { b = await api('kopplung/bluetooth'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  z.innerHTML = b.moeglich ? `<p><label class="check"><input type="checkbox" id="bt-an" ${b.an ? 'checked' : ''} data-c="hubBtSetzen"> Abgleich über Bluetooth annehmen</label> · Kanal <input id="bt-kanal" class="kurz" inputmode="numeric" value="${b.kanal}" data-c="hubBtSetzen" aria-label="RFCOMM-Kanal"> ·
    ${b.laeuft ? `<span class="marke gruen">bereit auf Kanal ${b.kanal}</span>` : b.an ? '<span class="marke rot">läuft nicht</span>' : '<span class="marke">aus</span>'} · dieser Rechner heißt „${esc(b.pc)}“${b.laeuft && b.sicherheit ? ` · ${b.sicherheit === 'gesichert' ? 'nur gekoppelte Geräte, verschlüsselt' : esc(b.sicherheit)}` : ''}${b.verbindungen ? ` · ${b.verbindungen} Verbindungen, zuletzt ${de(b.zuletzt)}` : ''}</p>${b.fehler ? `<p class="fehler">${esc(b.fehler)}</p>` : ''}`
    : `<p class="mut">Auf diesem Rechner nicht möglich: ${esc(b.grund)}</p>`;
}
A.hubBtSetzen = async () => { try { await api('kopplung/bluetooth', { methode: 'POST', daten: { an: $('#bt-an').checked, kanal: parseInt($('#bt-kanal').value, 10) || 22 } }); } catch (e) { toast(e.message, 'fehler'); } hubBt(); };
/** Eigene gekoppelte Geräte (Einstellungen › Mein Konto › Meine Geräte): sperren und entsperren darf jedes Konto selbst */
async function meineHub() {
  const z = $('#meinehub'); if (!z) return;
  let r; try { r = await api('kopplung/geraete'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  const L = r.liste.filter(g => g.benutzer === S.benutzer?.id);
  z.innerHTML = L.length ? `<table class="liste eng"><thead><tr><th>Gerät</th><th>Gekoppelt seit</th><th>Letzter Abgleich</th><th>Stand</th><th></th></tr></thead><tbody>${L.map(g => `<tr><td>${esc(g.name || 'Gerät')}</td><td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td>
    <td>${hubStand(g)}</td>
    <td class="aktionen">${g.loeschen ? '' : g.gesperrt ? '<small class="mut">Entsperren nur durch den Administrator</small>' : `<button class="b mini ${g.gesperrt_selbst ? '' : 'gefahr'}" data-a="hubSperren" data-id="${esc(g.id)}" data-an="${g.gesperrt_selbst ? '' : '1'}">${g.gesperrt_selbst ? 'Entsperren' : 'Sperren'}</button>`}</td></tr>`).join('')}</tbody></table>
    <p class="mut klein">Gerät verloren? „Sperren“ wählen, Passwort ändern und den Administrator verständigen.</p>` : '<p class="mut">Mit deinem Konto ist noch kein Gerät gekoppelt.</p>';
}
async function hubGeraete(konten) {
  const z = $('#hubgeraete'); if (!z) return;
  let r; try { r = await api('kopplung/geraete'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  if (!r.admin) return;
  hubKonten = konten || hubKonten;
  z.innerHTML = r.liste.length ? `<table class="liste eng"><thead><tr><th>Gerät</th><th>Gebunden an</th><th>Gekoppelt seit</th><th>Letzter Abgleich</th><th>Sperrfrist (Tage)</th><th>Stand</th><th></th></tr></thead><tbody>${r.liste.map(g => `<tr data-hub="${esc(g.id)}" data-wer="${esc(werGeraet(g.name, hubKonten.find(b => b.id === g.benutzer)?.name))}"><td>${esc(g.name || 'Gerät')}</td>
    <td><select data-c="hubBenutzer" data-id="${esc(g.id)}" aria-label="Konto dieses Geräts">${g.benutzer && hubKonten.some(b => b.id === g.benutzer) ? '' : '<option value="">– niemand –</option>'}${hubKonten.map(b => `<option value="${esc(b.id)}" ${b.id === g.benutzer ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></td>
    <td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td><td><input class="kurz" inputmode="numeric" data-c="hubFrist" data-id="${esc(g.id)}" value="${g.frist ?? ''}" placeholder="${r.sperrfrist}" aria-label="Sperrfrist dieses Geräts in Tagen (leer = Vorgabe)"></td>
    <td>${hubStand(g)}</td>
    <td class="aktionen"><button class="b mini" data-a="hubSperren" data-id="${esc(g.id)}" data-an="${g.gesperrt || g.gesperrt_selbst ? '' : '1'}">${g.gesperrt || g.gesperrt_selbst ? 'Entsperren' : 'Sperren'}</button> <button class="b mini gefahr" data-a="hubLoeschen" data-id="${esc(g.id)}" data-an="${g.loeschen ? '' : '1'}">${g.loeschen ? 'Löschung zurücknehmen' : 'Daten löschen'}</button>
    <button class="b mini" data-a="hubWeg" data-id="${esc(g.id)}">Kopplung aufheben</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut">Noch kein Gerät gekoppelt. Über „Gerät koppeln …“ erhält ein Konto einen Einmal-Code für die App.</p>';
}
let hubKonten = [];
/** Stand eines gekoppelten Geräts: wer gesperrt hat (Administrator oder das Konto selbst), Löschung, Umbinden */
const hubStand = g => g.loeschen ? `<span class="marke rot">${esc(g.info || 'wird gelöscht')}</span>`
  : (g.gesperrt ? '<span class="marke gelb">gesperrt (Administrator)</span>' : g.gesperrt_selbst ? '<span class="marke gelb">gesperrt (selbst)</span>' : '<span class="marke gruen">aktiv</span>')
    + (g.neu_benutzer ? ` <span class="marke blau" title="Das Gerät gibt zuerst die offenen Änderungen des bisherigen Kontos ab, dann wird es umgebunden und geleert.">→ ${esc(g.neu_name || '?')} (wartet auf das Gerät)</span>` : '');
const hubWer = el => el.closest('tr')?.dataset.wer || 'Das Gerät';
const hubTun = async (id, daten, methode = 'PUT') => { try { await api('kopplung/geraete/' + encodeURIComponent(id), { methode, daten }); } catch (e) { toast(e.message, 'fehler'); } hubGeraete(); meineHub(); };
A.hubFrist = el => { const n = parseInt(el.value, 10); hubTun(el.dataset.id, { frist: el.value.trim() === '' || !(n >= 0) ? null : n }); };
A.hubBenutzer = async el => { const n = el.selectedOptions[0]?.textContent || ''; if (!await frage('Gerät zuordnen', [`${hubWer(el)}: Sobald das Gerät den Server wieder erreicht, wechselt es zum Konto von ${n}:`, ['schritt', 'Änderungen senden', 'Alles, was das bisherige Konto noch nicht gesendet hat'], ['schritt', 'Gerät leeren', 'Alle Daten werden vom Gerät gelöscht'], ['schritt', 'Neu anmelden', `${n} meldet sich an und lädt die eigenen Daten`]], 'Zuordnen')) return hubGeraete(); hubTun(el.dataset.id, { benutzer: el.value }); };
A.hubSperren = async el => { await hubTun(el.dataset.id, { gesperrt: !!el.dataset.an }); if (el.dataset.an) toast('Gesperrt. Das Gerät verschließt seine Daten beim nächsten Kontakt, spätestens nach der Sperrfrist.'); };
A.hubLoeschen = async el => { if (el.dataset.an && !await frage('Daten auf dem Gerät löschen', [`${hubWer(el)}: Das geschieht, sobald das Gerät den Server wieder erreicht:`, ['weg', 'Wird gelöscht', 'Alle Daten und Konten auf dem Gerät', 'danach neu koppeln'], ['achtung', 'Geht verloren', 'Noch nicht übertragene Änderungen'], ['achtung', 'Zusätzlich nötig', 'Passwort des Kontos ändern']], 'Löschen lassen')) return; hubTun(el.dataset.id, { loeschen: !!el.dataset.an }); };
A.hubWeg = async el => { if (await frage('Kopplung aufheben', [`${hubWer(el)}:`, ['vorher', 'Daten sollen weg?', 'Dann zuerst „Daten löschen“ wählen und warten, bis das Gerät den Server erreicht hat'], ['weg', 'Wird getrennt', 'Gerät und Server tauschen keine Daten mehr aus'], ['bleibt', 'Bleibt auf dem Gerät', 'Alle Daten, nutzbar bis zum Ende der Offline-Frist']], 'Aufheben')) hubTun(el.dataset.id, undefined, 'DELETE'); };
const vorschlag = () => { const z = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(12)); return [...r].map(n => z[n % z.length]).join(''); };
async function bnDialog(b, person) {
  let gelesen = {}, neu = null;
  const ok = await dialog(b ? 'Benutzer bearbeiten' : 'Benutzer anlegen', `<div class="raster">${felder([['name', 'Vollständiger Name', 'text', { pflicht: true }], ['kuerzel', 'Kürzel', 'text'], ...(b ? [] : [['login', 'Anmeldename', 'text', { pflicht: true }]]),
    ['rolle', 'Rolle', 'wahl', { werte: F.ROLLEN, pflicht: true }], ...(b ? [['aktiv', 'Aktiv (darf sich anmelden)', 'check']] : []), ['passwort', b ? 'Neues Startpasswort (mindestens 12 Zeichen)' : 'Startpasswort (mindestens 12 Zeichen)', 'text', { pflicht: !b, optional: 'leer: unverändert', std: b ? '' : vorschlag() }]], b || { rolle: 'Techniker', ...(person ? { name: person.name, kuerzel: person.person?.kuerzel || '' } : {}) })}</div>
    <p class="mut klein">Das Startpasswort bitte persönlich weitergeben. Es gilt nur bis zur ersten Anmeldung.</p>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d); gelesen = x;
      if (b) return api('benutzer/' + b.id, { methode: 'PUT', daten: x });
      try { neu = await api('benutzer', { methode: 'POST', daten: { ...x, trotzdem: !!d._dp } }); }
      catch (e) { if (e.extra?.doppelt) { d._dp = true; throw new Error('Eine Person mit diesem Namen gibt es schon. Ist es eine andere Person, noch einmal auf „Speichern“ klicken.'); } throw e; }
    }
  });
  if (ok) {
    if (person && neu?.id) speichere('person', person.person?.id, { konto: neu.id, ...(person.person ? {} : { name: person.name, aliase: [], aktiv: true }) });
    let gk = 0; if (b && b.aktiv && gelesen.aktiv === false) try { gk = (await api('kopplung/geraete')).liste.filter(g => g.benutzer === b.id).length; } catch (e) { /* nur Hinweis */ }
    toast(gk ? `Gespeichert. ${gk} gekoppelte${gk === 1 ? 's Gerät' : ' Geräte'} dieses Kontos ${gk === 1 ? 'verschließt' : 'verschließen'} die Daten beim nächsten Kontakt, spätestens nach der Sperrfrist.` : 'Gespeichert.');
    UI.neuZeichnen();
  }
}
function rechteText(b) {
  const r = b.rechte || {}, t = [];
  const ab = [Number.isInteger(r.abmelden) ? (r.abmelden ? `abmelden nach ${F.abmeldenText(r.abmelden)}` : 'ohne Abmelde-Vorgabe') : '', Number.isInteger(r.sperrfrist) ? `Sperrfrist ${sperrText(r.sperrfrist)}` : ''].filter(Boolean).join(' · ');
  if (b.rolle === 'Administrator') return ab ? 'keine (Administrator) · ' + ab : 'keine (Administrator)';
  if (ab) t.push(ab);
  if (r.zugewiesen) t.push('nur zugewiesene Anlagen');
  if (r.kunden?.length) t.push(`${r.kunden.length} Kunde(n)`); if (r.anlagen?.length) t.push(`${r.anlagen.length} Anlage(n)`);
  if (r.typen?.length) t.push('Typen: ' + r.typen.join(', ')); if (r.hersteller?.length) t.push('Hersteller: ' + r.hersteller.join(', '));
  if (Array.isArray(r.taetig)) t.push(`${taetigListe(r, b.rolle).length} von ${Object.keys(F.TAETIGKEITEN).length} Tätigkeiten`);
  if (Array.isArray(r.verw)) t.push(r.verw.length ? 'Verwaltung: ' + r.verw.map(k => ({ loeschen: 'löschen', import: 'Import', wiki: 'Wiki', kopplung: 'Kopplung', kataloge: 'Kataloge', dateien: 'Dateien', personen: 'Technikerliste', geraete: 'Geräte', sicherung: 'Sicherung', buchen: 'buchen', notdienst: 'Notdienst', protokoll: 'Serverprotokoll' })[k] || k).join(', ') : 'keine Verwaltungsrechte');
  if (Array.isArray(r.stamm)) t.push(r.stamm.length ? 'Stammdaten: ' + r.stamm.map(k => ({ kunde: 'Kunden', objekt: 'Objekte', anlage: 'Anlagen', vorschlag: 'Vorschläge' })[k]).join(', ') : 'keine Stammdaten');
  if (r.termine) t.push(F.TERMINE[r.termine] || r.termine);
  if (r.abschluss && F.stufeVon(b.rolle) < 2) t.push(r.abschluss === 'anfrage' ? 'Inbetriebnahme auf Anfrage abschließen' : 'Inbetriebnahme selbst abschließen');
  if (Number.isInteger(r.fotofrist)) t.push(r.fotofrist ? `eigene Dateien löschen bis ${F.fotofristText(r.fotofrist)}` : 'eigene Dateien nicht löschen');
  if (r.anhaenge) t.push(`im Auftrag löschen: ${F.ANHAENGE[r.anhaenge] || r.anhaenge}`);
  if (r.taetigHer && Object.keys(r.taetigHer).length) t.push(`eigene Tätigkeiten für ${Object.keys(r.taetigHer).map(k => k.replace('|', ' ')).join(', ')}`);
  return t.join(' · ') || 'keine';
}
/** Tätigkeiten eines Benutzers als Liste der heutigen Schlüssel (ältere Rechte ergänzt, rollenrechte.js) */
const taetigListe = (r, rolle) => F.taetigListe({ rolle, rechte: { taetig: r.taetig, taetigV: r.taetigV } }).filter(t => t in F.TAETIGKEITEN);
/** Vorgänge starten (23.12.2026): selbst, nur zugewiesen, nein; Tätigkeiten ohne Startrecht bleiben Haken */
const START = [['selbst', 'selbst'], ['zugewiesen', 'nur zugewiesen'], ['', 'nein']];
const startStandVon = (v, taetig, selbst) => !taetig.includes(v) ? '' : selbst.includes(v) ? 'selbst' : 'zugewiesen';
const startWahl = (akt, attr) => `<select ${attr}>${START.map(([k, t]) => `<option value="${k}" ${k === akt ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const START_HILFE = 'selbst = jederzeit an jeder Anlage; nur zugewiesen = als Projektleiter oder Techniker im Auftrag oder in einem seiner Schritte eingetragen (Wartung und Inspektion auch über einen Termin).';
const NUR_HAKEN = Object.fromEntries(Object.entries(F.TAETIGKEITEN).filter(([k]) => !(k in F.VORGAENGE)));
const herZeile = (k, tl, H) => { const [h, m = ''] = String(k).split('|');
  return `<tr class="herregel"><td><input ${listenAttr('rc-herl')} data-hr="h" value="${esc(h)}" placeholder="Hersteller" aria-label="Hersteller"></td><td><input data-hr="m" value="${esc(m)}" placeholder="alle Fabrikate" aria-label="Fabrikat (Typ der Zentrale)"></td>
    <td>${Object.entries(F.TAETIGKEITEN).map(([t, n]) => `<label class="check klein"><input type="checkbox" data-hr="t" value="${t}" ${tl.includes(t) ? 'checked' : ''}> ${esc(n)}</label>`).join(' ')}</td><td><button type="button" class="b loesch" data-herweg aria-label="Regel entfernen" title="Regel entfernen">×</button></td></tr>`; };
document.addEventListener('click', e => {
  if (e.target.id === 'rc-herneu') $('#rc-her tbody').insertAdjacentHTML('beforeend', herZeile('', [], []));
  if (e.target.matches?.('[data-herweg]')) e.target.closest('tr').remove();
});
/** Gerät koppeln: Einmal-Code für ein Konto erzeugen und als QR-Code (Adresse des Servers + Code) anzeigen. Der Code gilt einmal und 15 Minuten. */
A.bnZugang = async el => {
  let z, B; try { z = await zugang(); B = (await api('benutzer')).liste.filter(b => b.aktiv && !b.antrag && kopplungsZiel(b)); } catch (e) { toast(e.message, 'fehler'); return; }
  await dialog('Gerät koppeln', `<p>Der Code gilt <b>einmal</b> und <b>15 Minuten</b>. Am Gerät kann sich danach nur das gewählte Konto anmelden.</p>${anleitungLink('bedienung-koppeln')}
    <div class="raster"><label class="feld"><span>Konto für das Gerät</span><select id="kp-b">${B.map(b => `<option value="${esc(b.id)}" ${b.id === el?.dataset.id ? 'selected' : ''}>${esc(b.name)} (${esc(b.rolle)})</option>`).join('')}</select></label>
    <div class="feld"><span>&nbsp;</span><button type="button" class="b primaer" id="kp-los">Code erzeugen</button></div></div><div id="kp-aus" aria-live="polite"></div>`,
  { breit: true, knoepfe: '<button class="b" value="ok">Schließen</button>' }, d => {
    d.querySelector('#kp-los').addEventListener('click', async () => {
      const aus = d.querySelector('#kp-aus');
      try {
        const x = await api('kopplung', { methode: 'POST', daten: { benutzer: d.querySelector('#kp-b').value } }), c = x.code.slice(0, 4) + '-' + x.code.slice(4);
        aus.innerHTML = `<p>Code für <b>${esc(x.benutzer.name)}</b>: <b class="kpcode" id="kp-code">${esc(c)}</b> – gültig bis ${new Date(Date.now() + x.gueltig_min * 60000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.</p>${koppelnHtml(z, x.code)}`;
        koppelnZeichnen($('.koppelinfo', aus)); hubGeraete();
      } catch (e) { aus.innerHTML = `<p class="fehler">${esc(e.message)}</p>`; }
    });
  });
  hubGeraete();
};
/** Auswahl „Automatisch abmelden“ im Rechte-Dialog: Vorgabe der Rolle, ohne Vorgabe oder feste Minuten */
const rcAbmelden = (b, r) => { const v = F.rollenVorgabe(b.rolle).abmelden, w = Number.isInteger(r.abmelden) ? String(r.abmelden) : '';
  return `<fieldset class="feld breit" id="rc-ab"><legend>Abmelden und Sperrfrist</legend><label class="feld"><span>Ohne Eingabe abmelden</span><select id="rc-abmelden">
    <option value="" ${w === '' ? 'selected' : ''}>Vorgabe der Rolle (${v ? 'nach ' + F.abmeldenText(v) : 'keine'})</option>${F.ABMELDEN_MIN.map(m => `<option value="${m}" ${w === String(m) ? 'selected' : ''}>${m ? 'nach ' + F.abmeldenText(m) : 'keine Vorgabe (Gerät entscheidet)'}</option>`).join('')}</select></label>
    <p class="mut klein">Obergrenze: am Gerät lässt sich nur eine kürzere Zeit wählen.</p>${rcSperrfrist(b, r)}</fieldset>`; };
const rcAbmeldenLesen = (d, rechte) => { const v = $('#rc-abmelden', d).value; if (v !== '') rechte.abmelden = +v; const s = $('#rc-sperrfrist', d)?.value ?? ''; if (s !== '') rechte.sperrfrist = +s; return rechte; };
/** Auswahl „Sperrfrist“ im Rechte-Dialog (21.12.2026): Vorgabe der Rolle oder feste Tage */
const rcSperrfrist = (b, r) => { const v = F.rollenVorgabe(b.rolle).sperrfrist, w = Number.isInteger(r.sperrfrist) ? String(r.sperrfrist) : '';
  return `<label class="feld"><span>Sperrfrist (Tage ohne Kontakt zum Server)</span><select id="rc-sperrfrist"><option value="" ${w === '' ? 'selected' : ''}>Vorgabe der Rolle (${v === null ? 'allgemein' : sperrText(v)})</option>${F.SPERRFRIST_TAGE.map(t => `<option value="${t}" ${w === String(t) ? 'selected' : ''}>${sperrText(t)}</option>`).join('')}</select></label>`; };
A.bnRechte = async el => {
  const b = JSON.parse(el.dataset.w), r = b.rechte || {};
  if (b.rolle === 'Administrator') {      // Administratoren dürfen alles; einstellbar ist nur das automatische Abmelden (21.12.2026)
    const okA = await dialog(`Rechte: ${b.name}`, `<p class="mut">Administratoren dürfen alles.</p>${rcAbmelden(b, r)}`, {
      beiOk: async d => { const { abmelden, sperrfrist, ...rest } = r; return api('benutzer/' + b.id, { methode: 'PUT', daten: { rechte: rcAbmeldenLesen(d, rest) } }); } });
    if (okA) { toast('Gespeichert. Gilt ab dem nächsten Abgleich des Geräts.'); UI.neuZeichnen(); }
    return;
  }
  const K = liste('kunde', F.kundeAktiv).sort((x, y) => x.name.localeCompare(y.name, 'de')), An = F.anlagen(), H = [...new Set(F.anlagen().map(a => a.hersteller).filter(Boolean))].sort();
  const mehr = (name, id, werte, gew = []) => { const G = new Set(gew); return `<div class="feld"><span>${name}</span>${wahlliste(id, name, [...werte.filter(w => G.has(w[0])), ...werte.filter(w => !G.has(w[0]))], v => G.has(v), { mehrfach: true })}</div>`; };   // Gewählte zuerst
  const ok = await dialog(`Rechte: ${b.name}`, `<p class="mut">Leere Auswahl = keine Einschränkung. Nicht freigegebene Daten kommen nicht auf das Gerät.</p>${anleitungLink('bedienung-benutzer')}
    <label class="check"><input type="checkbox" id="rc-zug" ${r.zugewiesen ? 'checked' : ''}> Nur Anlagen, bei denen ${esc(b.name)} zuständiger Techniker ist (dazu Anlagen mit eigenem Termin in den nächsten Tagen)</label>
    <div class="raster">${mehr('Kunden', 'rc-k', K.map(k => [k.id, `${k.name} (${k.nr || ''})`]), r.kunden)}${mehr('Einzelne Anlagen', 'rc-a', An.map(a => [a.id, F.anlageTitel(a)]), r.anlagen)}
    ${mehr('Anlagentypen', 'rc-t', Object.entries(F.KAT.typen).map(([k, t]) => [k, t.name]), r.typen)}${mehr('Hersteller', 'rc-h', H.map(h => [h, h]), r.hersteller)}</div>
    <fieldset class="feld breit"><legend>Vorgänge starten und Tätigkeiten</legend><label class="check"><input type="checkbox" id="rc-alle" ${Array.isArray(r.taetig) || Array.isArray(r.selbst) ? '' : 'checked'}> Vorgabe der Rolle</label>
    <p class="mut klein">${START_HILFE}</p><div class="rv-start" id="rc-start">${Object.entries(F.VORGAENGE).map(([v, t]) => `<label><span>${esc(t)}</span>${startWahl(startStandVon(v, taetigListe(r, b.rolle), F.selbstListe({ rolle: b.rolle, rechte: r })), `data-rcw="${v}"`)}</label>`).join('')}</div>
    ${Object.entries(NUR_HAKEN).map(([k, t]) => `<label class="check"><input type="checkbox" data-rct="${k}" ${taetigListe(r, b.rolle).includes(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}</fieldset>
    <fieldset class="feld breit" id="rc-stamm"><legend>Stammdaten</legend><label class="check"><input type="checkbox" id="rc-stammalle" ${Array.isArray(r.stamm) ? '' : 'checked'}> Vorgabe der Rolle</label><br>
    ${Object.entries({ ...F.STAMM_RECHTE, ...F.STAMM_ZUSATZ }).map(([k, t]) => `<label class="check"><input type="checkbox" data-rcs="${k}" ${(Array.isArray(r.stamm) ? r.stamm : F.rollenVorgabe(b.rolle).stamm).includes(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}
    <p class="mut klein">Mit „vorschlagen“ wird eine Änderung zum Vorschlag (Vorgänge › Änderungsvorschläge). Technische Daten lassen sich in Vorgängen weiter pflegen.</p></fieldset>
    <fieldset class="feld breit"><legend>Abweichende Tätigkeiten je Hersteller und Fabrikat</legend><p class="mut klein">Hier gilt nur, was angekreuzt ist, statt der Liste oben. Das Fabrikat geht vor dem Hersteller.</p>
    <table class="liste eng" id="rc-her"><thead><tr><th>Hersteller</th><th>Fabrikat</th><th>Erlaubte Tätigkeiten</th><th></th></tr></thead><tbody>${Object.entries(r.taetigHer || {}).map(([k, tl]) => herZeile(k, F.taetigHerListe(tl, r.taetigV), H)).join('')}</tbody></table>
    <datalist id="rc-herl">${[...new Set([...H, ...F.herstellerListe()])].map(h => `<option value="${esc(h)}">`).join('')}</datalist><button type="button" class="b klein" id="rc-herneu">＋ Regel</button></fieldset>
    <fieldset class="feld breit" id="rc-dok"><legend>Dokumente</legend><label class="check"><input type="checkbox" id="rc-dokalle" ${Array.isArray(r.dok) ? '' : 'checked'}> Vorgabe der Rolle</label><br>
    ${Object.entries(F.DOK_RECHT_NAMEN).map(([k, t]) => `<label class="check"><input type="checkbox" data-rcd="${k}" ${(Array.isArray(r.dok) ? r.dok : F.rollenVorgabe(b.rolle).dok).includes(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}
    <p class="mut klein">Der Ersteller eines Dokuments darf dessen Siegel immer aufheben; Administratoren dürfen alles.</p></fieldset>
    <fieldset class="feld breit" id="rc-verw"><legend>Verwaltung</legend><label class="check"><input type="checkbox" id="rc-verwalle" ${Array.isArray(r.verw) ? '' : 'checked'}> Vorgabe der Rolle</label><br>
    ${Object.entries(F.VERW_RECHTE).map(([k, t]) => `<label class="check"><input type="checkbox" data-rcv="${k}" ${(Array.isArray(r.verw) ? r.verw : F.rollenVorgabe(b.rolle).verw).includes(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}</fieldset>
    ${F.stufeVon(b.rolle) === 1 ? `<fieldset class="feld breit" id="rc-ab"><legend>Abschließen</legend><label class="feld"><span>Inbetriebnahme abschließen</span><select id="rc-abschluss"><option value="">Vorgabe der Rolle (${AB_WAHL.find(x => x[0] === F.rollenVorgabe(b.rolle).abschluss)[1]})</option>${AB_WAHL.map(([k, t]) => `<option value="${k}" ${r.abschluss === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></fieldset>` : ''}
    <fieldset class="feld breit" id="rc-tf"><legend>Termine, Anhänge und Fotos</legend><div class="raster">
    <label class="feld"><span>Termine planen</span><select id="rc-termine"><option value="">Vorgabe der Rolle (${esc(F.TERMINE[F.rollenVorgabe(b.rolle).termine])})</option>${Object.entries(F.TERMINE).map(([k, t]) => `<option value="${k}" ${r.termine === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="feld"><span>Im laufenden Auftrag löschen</span><select id="rc-anhaenge"><option value="">Vorgabe der Rolle (${esc(F.ANHAENGE[F.anhaengeVorgabe(b.rolle)])})</option>${loeschOptionen(r.anhaenge)}</select></label>
    <label class="feld"><span>Eigene Fotos und Dateien löschen (außerhalb von Aufträgen)</span><select id="rc-fotofrist"><option value="">Vorgabe der Rolle (${F.rollenVorgabe(b.rolle).fotofrist ? 'bis ' + F.fotofristText(F.rollenVorgabe(b.rolle).fotofrist) : 'nie'})</option>${F.FOTOFRIST_STD.map(h => `<option value="${h}" ${r.fotofrist === h ? 'selected' : ''}>${h ? 'bis ' + F.fotofristText(h) + ' nach dem Hochladen' : 'nie'}</option>`).join('')}</select></label></div>
    <p class="mut klein">Eigene Termine: als Techniker eingetragen oder für den Auftrag zuständig.</p></fieldset>${rcAbmelden(b, r)}`, {
    breit: true, beiOk: async d => {
      const sel = id => wahllisteWerte(id, d);
      const rechte = { kunden: sel('rc-k'), anlagen: sel('rc-a'), typen: sel('rc-t'), hersteller: sel('rc-h'), zugewiesen: $('#rc-zug', d).checked, ...($('#rc-alle', d).checked ? {} : { taetig: [...[...d.querySelectorAll('[data-rcw]')].filter(s => s.value).map(s => s.dataset.rcw), ...[...d.querySelectorAll('[data-rct]:checked')].map(c => c.dataset.rct)],
        selbst: [...d.querySelectorAll('[data-rcw]')].filter(s => s.value === 'selbst').map(s => s.dataset.rcw), taetigV: F.TAETIG_V }) };
      const her = {};
      for (const tr of d.querySelectorAll('#rc-her tbody tr')) { const h = tr.querySelector('[data-hr="h"]').value.trim(), m = tr.querySelector('[data-hr="m"]').value.trim(); if (!h) continue; her[m ? `${h}|${m}` : h] = [...tr.querySelectorAll('[data-hr="t"]:checked')].map(c => c.value); }
      if (Object.keys(her).length) Object.assign(rechte, { taetigHer: her, taetigV: F.TAETIG_V });
      if (!$('#rc-stammalle', d).checked) rechte.stamm = [...d.querySelectorAll('[data-rcs]:checked')].map(c => c.dataset.rcs);   // 20.12.2026
      if (!$('#rc-dokalle', d).checked) rechte.dok = [...d.querySelectorAll('[data-rcd]:checked')].map(c => c.dataset.rcd);   // 16.12.2026 (2.6, 7)
      if (!$('#rc-verwalle', d).checked) rechte.verw = [...d.querySelectorAll('[data-rcv]:checked')].map(c => c.dataset.rcv);   // 21.12.2026
      if ($('#rc-termine', d).value) rechte.termine = $('#rc-termine', d).value;
      if ($('#rc-abschluss', d)?.value) rechte.abschluss = $('#rc-abschluss', d).value;
      if ($('#rc-fotofrist', d).value !== '') rechte.fotofrist = +$('#rc-fotofrist', d).value;
      if ($('#rc-anhaenge', d).value) rechte.anhaenge = $('#rc-anhaenge', d).value;   // 30.12.2026
      rcAbmeldenLesen(d, rechte);   // 21.12.2026
      return api('benutzer/' + b.id, { methode: 'PUT', daten: { rechte } });
    }
  }, d => d.addEventListener('change', e => { if (e.target.matches('[data-rcw],[data-rct]')) $('#rc-alle', d).checked = false; }));      // eigene Auswahl getroffen
  if (ok) { toast('Rechte gespeichert. Sie gelten ab dem nächsten Abgleich des Geräts.'); UI.neuZeichnen(); }
};
A.rgFrei = async el => { try { await api('benutzer/' + el.dataset.id, { methode: 'PUT', daten: { aktiv: true, rolle: $('#rg-' + el.dataset.id).value, antrag: null } }); toast('Freigegeben.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.rgAb = async el => { if (!await frage('Registrierung ablehnen', `Den Antrag von ${el.dataset.n} löschen?`, 'Ablehnen')) return; try { await api('benutzer/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.bnNeu = () => bnDialog(null);
A.bnBearb = el => bnDialog(JSON.parse(el.dataset.w));

// ---------- Auswahllisten (Anlagen, Akkus): links die Hersteller bzw. Listen, rechts die
// Typen bzw. Einträge, darunter Neu / Umbenennen / Entfernen; geändert wird eine Arbeitskopie, übernommen mit „Liste speichern“.
const LISTEN_NAMEN = { art: 'Wartungsarten', punkt: 'Prüfergebnisse (Prüfpunkte, Steuergruppen, Geräte)', zustand: 'Anlagenzustände', frist: 'Austauschfristen Melder (Jahre)',
  din: 'Überbrückungszeiten BMA (h)', emaDin: 'Überbrückungszeiten EMA (h)', faktor: 'Bemessungsfaktor (erster Eintrag = Vorbelegung)',
  auftragstatus: 'Auftragsstatus (letzter Eintrag = erledigt)', vertrag: 'Vertragsarten', terminart: 'Terminarten (Anlage, Auftrag, eigene Termine)', zone: 'Fahrzonen',
  kundenrolle: 'Kundenrollen (Vorschläge; Rolle ist frei eingebbar)', emaAlarm: 'EMA Alarmtypen', emaMelder: 'EMA Meldertypen', kabel: 'Kabeltypen (Blockschaltbild)', steuerart: 'Weitere Steuerungsarten' };
/** Themen der Auswahllisten (Seite „Auswahllisten“, Neuordnung 20.12.2026) */
const LISTEN_GRUPPEN = [['Prüfung und Wartung', ['art', 'punkt', 'zustand', 'frist']], ['Energieversorgung', ['din', 'emaDin', 'faktor']], ['Aufträge und Termine', ['auftragstatus', 'vertrag', 'terminart', 'zone']],
  ['Kunden', ['kundenrolle']], ['Einbruchmeldeanlagen', ['emaAlarm', 'emaMelder']], ['Blockschaltbild', ['kabel']], ['Steuergruppen', ['steuerart']]];
const HGRUPPEN = { hersteller: 'Brandmeldeanlagen', emaHersteller: 'Einbruchmeldeanlagen', ueHersteller: 'Übertragungseinrichtungen' };
let LE = null;
addEventListener('hashchange', () => { LE = null; });
arbeitskopie(() => LE && Object.keys(LE.neu).length ? { hersteller: 'Hersteller & Typen', listen: 'Auswahllisten', symbole: 'Symbole' }[LE.teil] : '', () => { LE = null; });
function leStart() {
  const L = { kabel: kabelListe(), ...F.listen() };   // Kabeltypen: Vorgabe aus dem Blockschaltbild, bis eine eigene Liste gespeichert ist
  LE = { h: Object.fromEntries(Object.keys(HGRUPPEN).map(k => [k, (L[k] || []).map(([n, t]) => ({ n, t: [...(t || [])] }))])), ak: F.akkuListe(), l: Object.fromEntries(Object.keys(LISTEN_NAMEN).map(k => [k, [...(L[k] || [])]])),
    gruppe: 'hersteller', hs: 0, as: 0, ls: 'art', m: {}, neu: {}, sy: PL.symbolOrdnung(F.MELDERTYPEN, hol('listen')?.symbole || null), sg: 0, ss: 0 };
}
const leBenutzt = n => LE.gruppe === 'hersteller' ? F.anlagen(a => klein(a.hersteller) === klein(n) && a.typ !== 'EMA').length : LE.gruppe === 'emaHersteller' ? F.anlagen(a => klein(a.hersteller) === klein(n) && a.typ === 'EMA').length : 0;
function listen(c, teil = LE?.teil || 'listen') {
  if (!LE) leStart();
  LE.teil = teil;
  const H = LE.h[LE.gruppe]; LE.hs = Math.max(0, Math.min(LE.hs, H.length - 1)); const x = H[LE.hs];
  LE.as = Math.max(0, Math.min(LE.as, LE.ak.length - 1)); const y = LE.ak[LE.as], E = LE.l[LE.ls];
  LE.sg = Math.max(0, Math.min(LE.sg, LE.sy.length - 1)); const SG = LE.sy[LE.sg], SW = SG ? SG.werte : []; LE.ss = Math.max(0, Math.min(LE.ss, SW.length - 1)); const sym = SW[LE.ss];
  const knopf = (akt, w, text, an = true) => `<button type="button" class="b mini" data-a="${akt}" data-w="${w}" ${an ? '' : 'disabled'}>${text}</button>`;
  const auf = (akt, a, b, an) => `<span class="knopfpaar"><button type="button" class="b mini" data-a="${akt}" data-w="${a}" ${an ? '' : 'disabled'} aria-label="nach oben">▲</button><button type="button" class="b mini" data-a="${akt}" data-w="${b}" ${an ? '' : 'disabled'} aria-label="nach unten">▼</button></span>`;
  // Liste mit eigener Aktion (w: Feld in LE) oder nur zum Merken (LE.pos), bis ein Knopf darunter gedrückt wird
  const wahl = (id, name, L, jetzt, w) => wahlliste(id, name, L, v => w ? v === jetzt : v === LE.pos?.[id], { attr: w ? `data-c="leWahl" data-w="${w}"` : 'data-c="leMerk"' });
  const fuss = k => `<p class="knopfreihe links"><button class="b primaer" data-a="leSpeichern" data-k="${k}">Liste speichern</button> <span class="mut" id="le-m-${k}">${esc(LE.m[k] || '')}</span></p>`;
  const K = {
    h: `<div class="karte" id="le-h"><h3>Anlagen: Hersteller und Typen</h3><p class="mut klein">Auswahl „Hersteller“ und „Typ“ bei den Anlagen. (n) = Anzahl Anlagen. Vorhandene Anlagen bleiben unverändert.
      <select data-c="leGruppe" aria-label="Art der Anlagen">${Object.entries(HGRUPPEN).map(([k, n]) => `<option value="${k}" ${k === LE.gruppe ? 'selected' : ''}>${n}</option>`).join('')}</select></p>
      <div class="hed"><div><b>Hersteller</b>${wahl('le-hh', 'Hersteller', H.map((h, i) => [i, h.n + (leBenutzt(h.n) ? ` (${leBenutzt(h.n)})` : '')]), LE.hs, 'hs')}
        <p class="knopfreihe links">${knopf('leH', 'neu', 'Neu')}${knopf('leH', 'um', 'Umbenennen', !!x)}${knopf('leH', 'weg', 'Entfernen', !!x)}</p></div>
      <div><b>Typen${x ? ' von ' + esc(x.n) : ''}</b>${wahl('le-ht', 'Typen', (x ? x.t : []).map((t, i) => [i, t]))}
        <p class="knopfreihe links">${knopf('leH', 'tneu', 'Neu', !!x)}${knopf('leH', 'tum', 'Umbenennen', !!(x && x.t.length))}${knopf('leH', 'tweg', 'Entfernen', !!(x && x.t.length))}</p></div></div>${fuss('h')}</div>`,
    a: `<div class="karte" id="le-a"><h3>Akkus: Hersteller und Typen</h3><p class="mut klein">Auswahl bei den Akkus eines Netzteils. Kapazität je Akku in Ah – der gewählte Typ trägt sie beim Netzteil ein.</p>
      <div class="hed"><div><b>Hersteller</b>${wahl('le-ah', 'Akku-Hersteller', LE.ak.map((h, i) => [i, h.n]), LE.as, 'as')}
        <p class="knopfreihe links">${knopf('leA', 'neu', 'Neu')}${knopf('leA', 'um', 'Umbenennen', !!y)}${knopf('leA', 'weg', 'Entfernen', !!y)}</p></div>
      <div><b>Typen${y ? ' von ' + esc(y.n) : ''}</b>${wahl('le-at', 'Akku-Typen', (y ? y.t : []).map((t, i) => [i, t.t + (t.kap ? ` – ${String(t.kap).replace('.', ',')} Ah` : '')]))}
        <p class="knopfreihe links">${knopf('leA', 'tneu', 'Neu', !!y)}${knopf('leA', 'tum', 'Ändern', !!(y && y.t.length))}${knopf('leA', 'tweg', 'Entfernen', !!(y && y.t.length))}</p></div></div>${fuss('a')}</div>`,
    l: `<div class="karte" id="le-l"><h3>Listen nach Thema</h3>${anleitungLink('bedienung-listen')}<p class="mut klein">„Defekt“, „Eingeschränkt funktionsfähig“ und „Austausch erforderlich“ bitte behalten: Sie legen Mängel an.</p>
      <div class="hed"><div><b>Liste</b>${wahl('le-ll', 'Liste', LISTEN_GRUPPEN.flatMap(([g, K]) => [{ gruppe: g }, ...K.map(k => [k, `${LISTEN_NAMEN[k]} (${LE.l[k].length})`])]), LE.ls, 'ls')}</div>
      <div><b>Einträge</b>${wahl('le-le', 'Einträge', E.map((t, i) => [i, t]))}
        <p class="knopfreihe links">${knopf('leL', 'neu', 'Neu')}${knopf('leL', 'um', 'Umbenennen', !!E.length)}${knopf('leL', 'weg', 'Entfernen', !!E.length)}${auf('leL', 'auf', 'ab', E.length > 1)}</p></div></div>${fuss('l')}</div>`,
    s: `<div class="karte" id="le-s"><h3>Symbole in Plänen und Blockschaltbild</h3>${anleitungLink('bedienung-listen')}<p class="mut klein">Gruppen, Reihenfolge und ausgeblendete Symbole in „Symbol wählen“.</p>
      <div class="hed"><div><b>Gruppen</b>${wahl('le-sg', 'Gruppen', LE.sy.map((g, i) => [i, `${g.name} (${g.werte.filter(w => !w[2]).length}${g.werte.some(w => w[2]) ? ' + ' + g.werte.filter(w => w[2]).length + ' ausgeblendet' : ''})`]), LE.sg, 'sg')}
        <p class="knopfreihe links">${knopf('leS', 'gneu', 'Neu')}${knopf('leS', 'gum', 'Umbenennen', !!SG)}${knopf('leS', 'gweg', 'Entfernen', !!SG && !SW.length)}${auf('leS', 'gauf', 'gab', LE.sy.length > 1)}</p></div>
      <div><b>Symbole${SG ? ' in „' + esc(SG.name) + '“' : ''}</b>${wahl('le-ss', 'Symbole', SW.map(([k, t, aus], i) => [i, `${k} – ${t}${aus ? ' (ausgeblendet)' : ''}`]), LE.ss, 'ss')}
        <p class="knopfreihe links">${auf('leS', 'auf', 'ab', SW.length > 1)}${knopf('leS', 'nach', 'In andere Gruppe …', !!sym && LE.sy.length > 1)}${knopf('leS', 'aus', sym?.[2] ? 'Einblenden' : 'Ausblenden', !!sym)}</p></div>
      <div class="le-symbild" id="le-symbild">${sym ? `<svg viewBox="0 0 24 24" width="72" height="72" aria-hidden="true">${PL.symbolFuer(sym[0])}</svg><b>${esc(sym[0])}</b><small>${esc(sym[1])}</small>` : ''}</div></div>
      <p class="knopfreihe links"><button class="b primaer" data-a="leSymSpeichern">Symbole speichern</button><button class="b" data-a="leSymVorgabe">Vorgabe wiederherstellen</button> <span class="mut" id="le-m-s">${esc(LE.m.s || '')}</span></p></div>` };
  c.innerHTML = { hersteller: `<h2>Hersteller &amp; Typen</h2><p class="mut">Was in den Feldern „Hersteller“ und „Typ“ zur Auswahl steht – bei Anlagen, Akkus und Geräten.</p>${K.h}${K.a}${leGtKarte()}`,
    listen: `<h2>Auswahllisten</h2><p class="mut">Vorschläge in den Auswahlfeldern des Programms, nach Thema geordnet.</p>${K.l}`,
    symbole: `<h2>Symbole</h2><p class="mut">Welche Symbole in Plänen und im Blockschaltbild zur Auswahl stehen, in welchen Gruppen und in welcher Reihenfolge.</p>${K.s}` }[LE.teil];
  wahllisteZeigen(c);
}
/** Eigene Gerätetypen (Liste vom 14.12.2026, Paket D): Ergänzung der eingebauten Typliste web/geraetetypen.json; die eingebaute Liste
 *  bleibt unverändert. Gespeichert in der Einstellung „listen“, Feld geraetetypen; jede Änderung wird sofort gespeichert. */
function leGtKarte() {
  const L = F.eigeneGeraetetypen(), KT = F.GERAETETYPEN.kategorien || {};
  const z = (t, i) => `<tr><td>${esc(KT[t.kat] || t.kat || '')}</td><td>${esc(t.unterart || '')}</td><td>${esc(t.marke || '')}</td><td>${esc(t.bez || '')}</td><td><b>${esc(t.typ)}</b></td><td>${esc(t.artnr || '')}</td><td>${esc(t.vds || '')}</td>
    <td class="knopfreihe"><button type="button" class="b mini" data-a="leGT" data-w="um" data-i="${i}">Ändern</button><button type="button" class="b loesch" data-a="leGT" data-w="weg" data-i="${i}" aria-label="${esc(t.typ)}: Entfernen" title="Gerätetyp entfernen">${PAPIERKORB}</button></td></tr>`;
  return `<div class="karte" id="le-gt"><h3>Gerätetypen: eigene Einträge</h3><p class="mut klein">Ergänzen die ${F.GERAETETYPEN.typen?.length || 0} mitgelieferten Typen und stehen in der Auswahl danach.</p>
    ${L.length ? `<div class="tabelle-rahmen"><table class="liste eng" id="le-gt-t"><thead><tr><th>Kategorie</th><th>Unterart</th><th>Hersteller</th><th>Bezeichnung</th><th>Typ</th><th>Art.-Nr.</th><th>VdS-Nr.</th><th></th></tr></thead><tbody>${L.map(z).join('')}</tbody></table></div>` : '<p class="mut">Noch keine eigenen Gerätetypen.</p>'}
    <p class="knopfreihe links"><button type="button" class="b" data-a="leGT" data-w="neu">＋ Gerätetyp</button> <span class="mut" id="le-m-gt">${esc(LE.m.gt || '')}</span></p></div>`;
}
A.leGT = async el => {
  const L = F.eigeneGeraetetypen().map(x => ({ ...x })), w = el.dataset.w, i = +el.dataset.i;
  if (w === 'weg') {
    if (!L[i] || !await frage('Gerätetyp entfernen', `„${L[i].typ}“ aus den eigenen Gerätetypen entfernen? Bereits erfasste Geräte bleiben unverändert.`, 'Entfernen')) return;
    L.splice(i, 1);
  } else {
    const alt = w === 'um' ? L[i] : {}, GT = F.GERAETETYPEN;
    const marken = [...new Set([...Object.keys(GT.marken || {}), ...Object.values(GT.marken || {}).flat(), ...(GT.unabhaengig || []), ...F.herstellerListe()])].sort((a, b) => a.localeCompare(b, 'de'));
    const r = await dialog(w === 'um' ? 'Gerätetyp ändern' : 'Gerätetyp hinzufügen', `<div class="raster">${felder([
      ['kat', 'Kategorie', 'wahl', { pflicht: true, werte: Object.entries(GT.kategorien || {}) }],
      ['unterart', 'Unterart', 'wahl', { werte: GT.unterarten?.fwp || [] }],
      ['marke', 'Hersteller', 'liste', { pflicht: true, werte: marken, max: 60 }],
      ['bez', 'Bezeichnung', 'text', { max: 120 }],
      ['typ', 'Typ', 'text', { pflicht: true, max: 60 }],
      ['artnr', 'Artikelnummer', 'text', { max: 40 }],
      ['vds', 'VdS-Nr.', 'text', { max: 12, platz: 'G 123456' }]], alt, 'gt-')}</div>`, { okText: 'Übernehmen', beiOk: d => {
      pflicht(d); const v = lesen(d), vds = v.vds.replace(/\s+/g, ' ').toUpperCase();
      if (vds && !/^G ?\d{3} ?\d{3}$/.test(vds)) throw new Error('VdS-Nr. bitte im Format „G 123456“ eintragen.');
      if (v.kat !== 'fwp') v.unterart = '';
      if (L.some((x, k) => k !== (w === 'um' ? i : -1) && klein(x.typ) === klein(v.typ) && klein(x.marke) === klein(v.marke) && x.kat === v.kat)) throw new Error(`„${v.typ}“ steht für ${v.marke} schon in der Liste.`);
      const t = { kat: v.kat, unterart: v.unterart, marke: v.marke, bez: v.bez, typ: v.typ, artnr: v.artnr, vds };
      for (const k of Object.keys(t)) if (!t[k]) delete t[k];
      return t; } }, d => nurBei(d, '#gt-unterart', '#gt-kat', 'fwp'));
    if (!r) return; if (w === 'um') L[i] = r; else L.push(r);
  }
  speichere('einstellung', 'listen', { geraetetypen: L }); toast('Gerätetypen gespeichert.'); leNeu({ gt: 'Gespeichert.' });
};
/** neu zeichnen; m: Meldung je Karte, sonst „Noch nicht gespeichert.“ bei geänderten Karten (LE.neu) */
const leNeu = (m = {}) => { LE.m = { ...Object.fromEntries(Object.keys(LE.neu).map(k => [k, 'Noch nicht gespeichert.'])), ...m }; const c = $('#einh'); if (c) { const z = zustandSichern(c); listen(c, LE.teil); zustandHerstellen(c, z); wahllisteZeigen(c); } };
const leAnders = (k, pos = {}) => { LE.neu[k] = true; LE.pos = pos; leNeu(); };
const leIdx = id => +(wahllisteWerte(id)[0] ?? -1);
/** Gewählten Eintrag einer Liste ohne eigene Aktion merken: er bleibt gewählt, wenn die Seite neu gezeichnet wird */
A.leMerk = el => { LE.pos = { ...LE.pos, [el.name]: +el.value }; };
/** Name erfragen: nicht leer, höchstens 60 Zeichen, noch nicht in der Liste */
async function leName(titel, alt, liste, feld = 'Name') {
  return dialog(titel, felder([['n', feld, 'text', { pflicht: true, std: alt || '' }]]), { okText: 'Übernehmen', beiOk: d => {
    const n = lesen(d.querySelector('form')).n.trim(); if (!n) throw new Error('Bitte einen Namen eingeben.');
    if (n.length > 60) throw new Error('Höchstens 60 Zeichen.');
    if (liste.some(y => klein(y) === klein(n) && y !== alt)) throw new Error(`„${n}“ steht schon in der Liste.`);
    return n; } });
}
/** Symbole: Gruppen anlegen, umbenennen, ordnen; Symbole ordnen, in eine andere Gruppe legen, aus- und einblenden (Rückmeldung 13.12.2026) */
A.leS = async el => {
  const G = LE.sy, g = G[LE.sg], w = el.dataset.w, i = LE.ss, tausche = (L, a, b) => { if (b < 0 || b >= L.length) return false; [L[a], L[b]] = [L[b], L[a]]; return true; };
  if (w === 'gneu') { const n = await leName('Gruppe hinzufügen', '', G.map(x => x.name)); if (!n) return; G.push({ name: n, werte: [] }); LE.sg = G.length - 1; LE.ss = 0; }
  else if (w === 'gum') { const n = await leName('Gruppe umbenennen', g.name, G.map(x => x.name)); if (!n) return; g.name = n; }
  else if (w === 'gweg') { if (g.werte.length) return; G.splice(LE.sg, 1); }
  else if (w === 'gauf' || w === 'gab') { const j = LE.sg + (w === 'gauf' ? -1 : 1); if (!tausche(G, LE.sg, j)) return; LE.sg = j; }
  else if (w === 'auf' || w === 'ab') { const j = i + (w === 'auf' ? -1 : 1); if (!tausche(g.werte, i, j)) return; LE.ss = j; }
  else if (w === 'aus') { if (g.werte[i]) g.werte[i][2] = !g.werte[i][2]; }
  else if (w === 'nach') {
    const z = await dialog(`${g.werte[i][0]} in eine andere Gruppe legen`, felder([['g', 'Gruppe', 'wahl', { werte: G.map((x, n) => [String(n), x.name]).filter((x, n) => n !== LE.sg), pflicht: true }]], {}, 'ls-'), { okText: 'Verschieben', beiOk: d => { pflicht(d); return lesen(d).g; } });
    if (z == null || z === false) return; G[+z].werte.push(g.werte.splice(i, 1)[0]);
  }
  leAnders('s');
};
A.leSymSpeichern = () => { speichere('einstellung', 'listen', { symbole: PL.symbolEinstellung(LE.sy) }); delete LE.neu.s; toast('Symbole gespeichert.'); leNeu({ s: 'Gespeichert.' }); };
A.leSymVorgabe = async () => { if (!await frage('Vorgabe wiederherstellen', 'Gruppen, Reihenfolge und ausgeblendete Symbole auf die Vorgabe zurücksetzen?', 'Zurücksetzen')) return; speichere('einstellung', 'listen', { symbole: null }); LE.sy = PL.symbolOrdnung(F.MELDERTYPEN, null); LE.sg = 0; LE.ss = 0; delete LE.neu.s; toast('Vorgabe wiederhergestellt.'); leNeu({ s: 'Vorgabe wiederhergestellt.' }); };
A.leGruppe = el => { LE.gruppe = el.value; LE.hs = 0; LE.pos = {}; leNeu(); };
A.leWahl = el => { LE[el.dataset.w] = el.dataset.w === 'ls' ? el.value : +el.value; if (el.dataset.w === 'sg') LE.ss = 0; LE.pos = {}; leNeu(); };
A.leH = async el => {
  const H = LE.h[LE.gruppe], x = H[LE.hs], w = el.dataset.w, i = leIdx('le-ht');
  if (w === 'neu') { const n = await leName('Hersteller hinzufügen', '', H.map(h => h.n)); if (!n) return; H.push({ n, t: [] }); LE.hs = H.length - 1; }
  else if (w === 'um') { const u = leBenutzt(x.n), n = await leName('Hersteller umbenennen', x.n, H.map(h => h.n)); if (!n) return; if (u && n !== x.n) toast(`${mehrzahl(u, 'Anlage behält', 'Anlagen behalten')} den bisherigen Eintrag „${x.n}“.`); x.n = n; }
  else if (w === 'weg') { const u = leBenutzt(x.n); if (!await frage('Hersteller entfernen', [['weg', 'Wird entfernt', `„${x.n}“`, `mit ${mehrzahl(x.t.length, 'Typ', 'Typen')}`], u && ['bleibt', 'Bleibt gleich', mehrzahl(u, 'Anlage', 'Anlagen'), 'mit diesem Eintrag']], 'Entfernen')) return; H.splice(LE.hs, 1); }
  else if (w === 'tneu') { const n = await leName('Typ hinzufügen', '', x.t); if (!n) return; x.t.push(n); }
  else { if (i < 0) { toast('Bitte zuerst einen Typ in der Liste anklicken.', 'fehler'); return; } if (w === 'tum') { const n = await leName('Typ umbenennen', x.t[i], x.t); if (!n) return; x.t[i] = n; } else x.t.splice(i, 1); }
  leAnders('h');
};
A.leA = async el => {
  const y = LE.ak[LE.as], w = el.dataset.w, i = leIdx('le-at');
  if (w === 'neu') { const n = await leName('Akku-Hersteller hinzufügen', '', LE.ak.map(h => h.n)); if (!n) return; LE.ak.push({ n, t: [] }); LE.as = LE.ak.length - 1; }
  else if (w === 'um') { const n = await leName('Akku-Hersteller umbenennen', y.n, LE.ak.map(h => h.n)); if (!n) return; y.n = n; }
  else if (w === 'weg') { if (!await frage('Entfernen', `„${y.n}“ mit ${mehrzahl(y.t.length, 'Typ', 'Typen')} aus der Liste entfernen? Vorhandene Akkus bleiben unverändert.`, 'Entfernen')) return; LE.ak.splice(LE.as, 1); }
  else if (w === 'tweg') { if (i < 0) { toast('Bitte zuerst einen Typ wählen.', 'fehler'); return; } y.t.splice(i, 1); }
  else {
    if (w === 'tum' && i < 0) { toast('Bitte zuerst einen Typ wählen.', 'fehler'); return; }
    const alt = w === 'tum' ? y.t[i] : { t: '', kap: '' };
    const r = await dialog(w === 'tum' ? 'Typ ändern' : 'Typ hinzufügen', `<div class="raster">${felder([['t', 'Bezeichnung (z. B. WP7.2-12)', 'text', { pflicht: true, std: alt.t }], ['kap', 'Kapazität je Akku (Ah)', 'text', { std: String(alt.kap || '').replace('.', ',') }]])}</div>`, { okText: 'Übernehmen', beiOk: d => {
      const v = lesen(d.querySelector('form')), t = v.t.trim().slice(0, 60), kap = String(v.kap || '').trim().replace(',', '.') || F.akKap(t);
      if (!t) throw new Error('Bitte eine Bezeichnung eingeben.');
      if (y.t.some((z, k) => k !== (w === 'tum' ? i : -1) && klein(z.t) === klein(t))) throw new Error(`„${t}“ steht schon in der Liste.`);
      if (kap && !/^\d{1,4}(\.\d{1,2})?$/.test(kap)) throw new Error('Kapazität bitte als Zahl in Ah eintragen (z. B. 7,2).');
      return { t, kap }; } });
    if (!r) return; if (w === 'tum') y.t[i] = r; else y.t.push(r);
  }
  leAnders('a');
};
A.leL = async el => {
  const E = LE.l[LE.ls], w = el.dataset.w, i = leIdx('le-le');
  if (w === 'neu') { const n = await leName('Eintrag hinzufügen', '', E, 'Eintrag'); if (!n) return; E.push(n); }
  else {
    if (i < 0) { toast('Bitte zuerst einen Eintrag in der Liste anklicken.', 'fehler'); return; }
    if (w === 'um') { const n = await leName('Eintrag umbenennen', E[i], E, 'Eintrag'); if (!n) return; E[i] = n; }
    else if (w === 'weg') E.splice(i, 1);
    else { const j = i + (w === 'auf' ? -1 : 1); if (j < 0 || j >= E.length) return; [E[i], E[j]] = [E[j], E[i]]; leAnders('l', { 'le-le': j }); return; }
  }
  leAnders('l');
};
A.leSpeichern = el => {
  if (!LE.h.hersteller.length) { toast('Die Herstellerliste der Brandmeldeanlagen darf nicht leer sein.', 'fehler'); return; }
  for (const [k, n] of Object.entries(LISTEN_NAMEN)) if (!LE.l[k].length && ['art', 'punkt', 'zustand', 'auftragstatus', 'faktor'].includes(k)) { toast(`Die Liste „${n}“ darf nicht leer sein.`, 'fehler'); return; }
  speichere('einstellung', 'listen', { ...LE.l, ...Object.fromEntries(Object.entries(LE.h).map(([k, H]) => [k, H.map(h => [h.n, h.t])])), akkus: LE.ak, akku: LE.ak.map(h => h.n) });
  for (const k of ['h', 'a', 'l']) delete LE.neu[k];
  toast('Auswahllisten gespeichert.'); leNeu({ [el.dataset.k]: 'Gespeichert.' });
};

// ---------- Server & Sicherung: je Abschnitt ein Thema (30.12.2026); Papierkorb in speicherui.js, Archiv und Aufbewahrung in archivui.js
/** Überschrift sofort, Inhalt nach der Antwort des Servers; ohne Antwort steht der Grund da */
async function vomServer(c, titel, holen, html) {
  c.innerHTML = `<h2>${titel}</h2><div><p class="mut">Lade …</p></div>`; const z = c.lastElementChild;
  let x; try { x = await holen(); } catch (e) { z.innerHTML = `<p class="hinweis">${esc(e.message)}</p>`; return; }
  z.innerHTML = html(x);
}
function server(c) {
  return vomServer(c, 'Zustand', () => Promise.all([api('serverinfo'), api('update')]), ([x, u]) => `<dl class="daten"><dt>Version</dt><dd>${esc(x.version)}</dd><dt>Datensätze</dt><dd>${x.datensaetze}</dd><dt>Dateien</dt><dd>${x.dateien[0]} (${komma(x.dateien[1] / 1073741824, 2)} GB)</dd><dt>Freier Platz</dt><dd>${komma(x.frei / 1073741824, 1)} GB</dd><dt>Änderungsstand</dt><dd>${x.seq}</dd></dl>
    ${updatesHtml(u)}`);
}
/** Zweiter Ablageort der Sicherung (30.12.2026): eine Zeile zum letzten Lauf */
const zielStand = z => !z.ordner ? 'Kein zweiter Ablageort eingetragen: Dateien und Zertifikat liegen nur im Datenordner des Servers.'
  : z.stand?.laeuft ? 'Die Sicherung an den zweiten Ablageort läuft …'
    : !z.stand ? 'Noch keine Sicherung dorthin. Sie folgt heute Nacht oder gleich mit „Jetzt sichern“.'
      : z.stand.ok ? `Zuletzt ${de(z.stand.zeit)}: ${z.stand.text}.` : `Letzter Versuch ${de(z.stand.zeit)} fehlgeschlagen${z.stand.zuletzt_ok ? `, zuletzt gelungen ${de(z.stand.zuletzt_ok)}` : ''}.`;
function sicherungAnsicht(c) {
  return vomServer(c, 'Sicherung', () => api('sicherung'), s => { const z = s.ziel || { ordner: '', stand: null, warnung: '', hinweis: '' }; return `<p class="mut">Der Server sichert die Datenbank jede Nacht in seinen Datenordner. ${z.ordner ? 'Danach legt er Sicherungen, Dateien und Zertifikat am zweiten Ablageort ab.' : 'Mit einem zweiten Ablageort legt er Sicherungen, Dateien und Zertifikat zusätzlich dort ab.'} ${anleitungA('bedienung-wiederherstellen')}</p>
    <p><button class="b primaer" data-a="svSichern">Jetzt sichern</button></p>
    <h3>Zweiter Ablageort</h3>${z.warnung ? `<p class="hinweis" id="sv-ziel-warn">${esc(z.warnung)}</p>` : ''}
    <div class="raster" data-sichern="Sicherung"><label class="feld breit"><span>Zweiter Ablageort (Ordner auf einem anderen Laufwerk des Servers)</span><input id="sv-ziel" value="${esc(z.ordner)}" maxlength="500" autocomplete="off" spellcheck="false" placeholder="z. B. /mnt/sicherung oder E:\\Servicebuch"></label></div>
    <p class="knopfreihe links"><button class="b" data-a="svZiel">Ablageort speichern</button></p>
    <p class="mut klein" id="sv-ziel-stand">${esc(zielStand(z))}${z.hinweis ? ' ' + esc(z.hinweis) : ''}</p>
    <h3>Letzte Sicherungen</h3>${s.liste.length ? `<table class="liste eng"><thead><tr><th>Datei</th><th>Größe</th></tr></thead><tbody>${s.liste.slice(0, 10).map(f => `<tr><td>${esc(f.name)}</td><td>${komma(f.groesse / 1048576, 1)} MB</td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine Sicherung.</p>'}
    <h3>Alle Daten exportieren</h3><p class="mut">Alle Datensätze lesbar als JSON-Datei, ohne Dokumente und Fotos, z. B. zur Ablage oder Auswertung.</p><p><button class="b" data-a="svExport">Als JSON exportieren</button></p>`; });
}
/** Allgemeines Mail-Postfach (nur Administrator, nur am Server): Inhalt in mail.js */
function mailPostfachAnsicht(c) { c.innerHTML = '<div id="sv-postfach"></div>'; mailPostfach(c.firstElementChild); }
/** Konflikte = gleichzeitige Änderungen (seit 1.5.4 unter Abgleich) */
async function konflikte(c) {
  if (!c) return;
  let k; try { k = await api('konflikte'); } catch (e) { c.innerHTML = `<h2>Konflikte</h2><p class="hinweis">${esc(e.message)} – die Liste liegt am Server.</p>`; return; }
  // Zu einem inzwischen gelöschten Datensatz (z.weg, P1.2): „Eintrag wiederherstellen“ statt „Verworfenen übernehmen“, nur mit Löschrecht für die Art
  // Neuer Eintrag, den der Server abgelehnt hat (30.12.2026): als Ganzes übernehmen oder verwerfen
  const neu = z => ganz(z) || z.neu;
  const knopf = z => neu(z) && !z.weg ? `<button class="b mini" data-a="kfNeuUebernehmen" data-id="${z.id}">${z.feld === DATEI_FELD ? 'Datei' : 'Eintrag'} übernehmen</button> ${z.feld === DATEI_FELD ? `<button class="b mini" data-a="kfDateiAnsehen" data-id="${z.id}" data-ds="${esc(z.datensatz)}" data-name="${esc(angaben(z).name || 'Datei')}">Ansehen</button> ` : ''}` : z.archiv ? '<span class="mut klein">im Archiv</span> ' : z.weg ? (F.darfLoeschen(z.art) && !ganz(z) ? `<button class="b mini" data-a="kfWiederherstellen" data-ds="${esc(z.datensatz)}">Eintrag wiederherstellen</button> ` : '<span class="mut klein">gelöscht</span> ')
    : `<button class="b mini" data-a="kfUebernehmen" data-z='${esc(JSON.stringify(z))}'>Verworfenen übernehmen</button> `;
  c.innerHTML = `<h2>Konflikte (${k.liste.length})</h2>${anleitungLink('bedienung-abgleich')}<p class="mut">Haben zwei Geräte dasselbe Feld geändert, gilt die spätere Änderung. Der verworfene Wert lässt sich hier übernehmen. Auch was der Server abgelehnt hat, steht hier: Änderungen, neue Einträge, Fotos und Dateien.</p>
    ${k.liste.length ? '' : '<p class="leer">Keine offenen Konflikte.</p>'}<table class="liste eng" ${k.liste.length ? '' : 'hidden'}><thead><tr><th>Zeit</th><th>Datensatz</th><th>Feld</th><th>Verworfen</th><th>Behalten</th><th></th></tr></thead><tbody>
    ${k.liste.map(z => `<tr data-kf="${z.id}"><td>${de(z.zeit)}</td><td>${esc([artLesbar(z.art), titelVon(z)].filter(Boolean).join(': '))}${z.von ? `<br><small class="mut">von ${esc(z.von.split(' (nicht übernommen: ')[0])}</small>` : ''}</td><td title="${esc(z.feld)}">${z.feld === NEU_FELD ? '<b>Neuer Eintrag</b>' : z.feld === DATEI_FELD ? '<b>Neue Datei</b>' : esc(feldLesbar(z.feld))}</td><td><small>${esc(ganz(z) ? neuInhalt(z) : wertLesbar(z.verworfen, z.feld))}</small></td><td><small>${ganz(z) ? 'Abgelehnt: ' : ''}${esc(wertLesbar(z.behalten, z.feld))}${/ \(nicht übernommen: /.test(z.von || '') ? `<br><span class="mut">Abgelehnt: ${esc(z.von.split(' (nicht übernommen: ')[1].replace(/\)$/, ''))}</span>` : ''}</small></td>
    <td>${knopf(z)}${ganz(z) ? `<button class="b mini" data-a="kfNeuVerwerfen" data-id="${z.id}">Verwerfen</button>` : `<button class="b mini" data-a="kfErledigt" data-id="${z.id}">Erledigt</button>`}</td></tr>`).join('')}</tbody></table>`;
}
/** Gerät und Person für die Rückfragen (data-wer am Knopf) */
const werGeraet = (geraet, person) => `„${geraet || 'Gerät'}“${person ? ` von ${person}` : ''}`;
const geraeteTabelle = (L, admin) => `<table class="liste eng"><thead><tr>${admin ? '<th>Benutzer</th>' : ''}<th>Gerät</th><th>Angemeldet seit</th><th>Zuletzt</th><th></th></tr></thead><tbody>${L.map(g => `<tr><td>${admin ? esc(g.name) + '</td><td>' : ''}${esc(g.geraet || 'Gerät')}${g.dieses ? ' <span class="marke blau">dieses Gerät</span>' : ''}</td><td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td>
  <td class="aktionen">${g.loeschen ? '<span class="marke rot">wird gelöscht</span>' : `${g.dieses ? '' : `<button class="b mini" data-a="gtAbmelden" data-k="${esc(g.k)}" data-wer="${esc(werGeraet(g.geraet, admin && g.name))}">Abmelden</button>`}${admin && !g.dieses ? ` <button class="b mini gefahr" data-a="gtFernLoeschen" data-k="${esc(g.k)}" data-wer="${esc(werGeraet(g.geraet, g.name))}">Daten löschen</button>` : ''}`}</td></tr>`).join('')}</tbody></table>`;
A.gtAbmelden = async el => { if (!await frage('Gerät abmelden', `Die Anmeldung auf ${el.dataset.wer} beenden?`, 'Abmelden')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'abmelden' } }); toast('Gerät abgemeldet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.gtFernLoeschen = async el => { if (!await frage('Daten auf dem Gerät löschen', [`${el.dataset.wer}, beim nächsten Kontakt mit dem Server:`, ['weg', 'Wird gelöscht', 'Alle Daten auf dem Gerät', 'das Gerät wird abgemeldet'], ['achtung', 'Geht verloren', 'Änderungen, die noch nicht abgeglichen sind']], 'Daten löschen')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'loeschen' } }); toast('Fernlöschung angeordnet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
const NEU_FELD = '_neu', DATEI_FELD = '_datei';      // wie server.py: Konflikt „neuer Eintrag“ (verworfen = alle Felder) bzw. „neue Datei“ (Angaben)
const ganz = z => z.feld === NEU_FELD || z.feld === DATEI_FELD;
const angaben = z => { try { return JSON.parse(z.verworfen) || {}; } catch { return {}; } };
const groesseText = n => n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${komma(n / 1048576, 1)} MB`;
/** Inhalt eines neuen Eintrags in Worten; Art und Anlage stehen schon in der Spalte „Datensatz“ */
function neuInhalt(z) {
  const { art, anlage, ...rest } = angaben(z);
  if (z.feld === DATEI_FELD) { const zu = /^(auftrag|vorgang):(.+)$/.exec(rest.bezug || ''), r = zu && hol(zu[2]); return [rest.kat, groesseText(rest.groesse || 0), r && `zu „${r.titel || r.nummer || artLesbar(zu[1])}“`].filter(Boolean).join(' · '); }
  return wertLesbar(JSON.stringify(rest), '', 400);
}
function titelVon(z) { let r = hol(z.datensatz); if (!r && ganz(z)) { r = angaben(z); const a = hol(r.anlage); return [r.name || r.titel || r.text?.slice(0, 40) || r.nummer || '', a && (a.name || F.anlageTitel(a, true))].filter(Boolean).join(' · '); }
  if (!r) return ''; if (z.art === 'anlage') return F.anlageTitel(r, true); return r.name || r.titel || r.text?.slice(0, 40) || ''; }
A.svSichern = async () => { try { const r = await api('sicherung', { methode: 'POST' }); toast('Sicherung erstellt: ' + r.datei + (r.ziel ? '. Die Ablage am zweiten Ort läuft.' : '')); UI.neuZeichnen(); if (r.ziel) setTimeout(svZielNeu, 3000); } catch (e) { toast(e.message, 'fehler'); } };
/** Stand des zweiten Ablageorts nachladen, solange dorthin kopiert wird (ohne die Seite neu zu zeichnen) */
async function svZielNeu() {
  const el = $('#sv-ziel-stand'); if (!el) return;
  try { const z = (await api('sicherung')).ziel; if (z.stand?.laeuft) { el.textContent = zielStand(z); setTimeout(svZielNeu, 3000); } else if (!ungespeichertHier()) UI.neuZeichnen(); } catch { /* nächster Aufruf der Seite zeigt den Stand */ }
}
const ungespeichertHier = () => !!$('[data-sichern]')?._offen;
A.svZiel = async () => {
  const ziel = $('#sv-ziel').value.trim();
  try { await api('sicherung', { methode: 'PUT', daten: { ziel } }); gespeichert(); toast(ziel ? 'Zweiter Ablageort gespeichert. Die erste Sicherung dorthin folgt heute Nacht oder mit „Jetzt sichern“.' : 'Zweiter Ablageort entfernt.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); }
};
A.svExport = async () => { try { const r = await api('export'); herunterladen(`servicebuch-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(r)); } catch (e) { toast(e.message, 'fehler'); } };
A.kfErledigt = async el => { await api('konflikte/' + el.dataset.id, { methode: 'POST' }); UI.neuZeichnen(); };
A.kfDateiAnsehen = el => { SP.aufgehobeneDatei(el.dataset.ds, el.dataset.id); return dateiZeigen({ id: el.dataset.ds, name: el.dataset.name }); };
/** Dateien, die nur noch in diesem Browser liegen, weil der Server sie nicht annimmt (Dateityp, Größe …) */
const abgelehnteHtml = L => L.length ? `<h3>Nicht übernommene Dateien</h3><p class="mut">Der Server nimmt sie nicht an. Sie liegen nur auf diesem Gerät.</p>
  <table class="liste eng" id="gt-abgelehnte"><thead><tr><th>Datei</th><th>Grund</th><th></th></tr></thead><tbody>${L.map(f => `<tr><td>${esc(f.name)}<br><small class="mut">${esc([hol(f.anlage)?.name, groesseText(f.blob?.size || 0)].filter(Boolean).join(' · '))}</small></td><td><small>${esc(f.abgelehnt)}</small></td>
  <td class="aktionen">${[['gtDateiSpeichern', 'Speichern'], ['gtDateiErneut', 'Erneut senden'], ['gtDateiWeg', 'Entfernen']].map(([a, t]) => `<button class="b mini" data-a="${a}" data-id="${esc(f.id)}" data-name="${esc(f.name)}">${t}</button>`).join(' ')}</td></tr>`).join('')}</tbody></table>` : '';
A.gtDateiSpeichern = async el => { const b = await SP.dateiBlob(el.dataset.id); herunterladen(el.dataset.name, b, b.type || 'application/octet-stream'); };
A.gtDateiErneut = async el => { try { await SP.dateiErneutSenden(el.dataset.id); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtDateiWeg = async el => { if (!await frage('Datei entfernen', [['weg', 'Wird gelöscht', el.dataset.name, 'sie liegt nur auf diesem Gerät']], 'Entfernen')) return; await SP.warteschlangeWeg(el.dataset.id); UI.neuZeichnen(); };
/** Abgelehnten neuen Eintrag anlegen (der Server prüft die Rechte des Übernehmenden) bzw. verwerfen */
A.kfNeuUebernehmen = async el => {
  try { await api(`konflikte/${el.dataset.id}/uebernehmen`, { methode: 'POST' }); } catch (e) { toast(e.message, 'fehler'); return; }
  toast('Übernommen.'); await SP.abgleich(); UI.neuZeichnen();
};
A.kfNeuVerwerfen = async el => {
  if (!await frage('Abgelehntes verwerfen', [['weg', 'Wird verworfen', el.closest('tr').cells[1].innerText.replace(/\n/g, ' '), 'wird nicht angelegt']], 'Verwerfen')) return;
  await A.kfErledigt(el);
};
/** Gelöschten Eintrag mit allen aufgehobenen Feldern seiner offenen Konflikte wiederherstellen (P1.2); der Server verlangt das Löschrecht */
A.kfWiederherstellen = async el => {
  const ds = el.dataset.ds;
  let k; try { k = await api('konflikte'); } catch (e) { toast(e.message, 'fehler'); return; }
  const L = k.liste.filter(z => z.datensatz === ds && !ganz(z));
  if (!L.length) { UI.neuZeichnen(); return; }
  const { felder } = F.wiederherstellFelder(L);
  // ohne aufgehobenes Feld (nur der Löschvermerk) gäbe es nichts zu senden: der Eintrag wäre nur hier sichtbar und käme am Server nie zurück
  if (!Object.keys(felder).length) { toast('Zu diesem Eintrag ist kein Feld aufgehoben – er lässt sich hier nicht wiederherstellen.', 'fehler'); return; }
  if (!await frage('Eintrag wiederherstellen', [['plus', 'Kommt zurück', artLesbar(L[0].art), `mit ${mehrzahl(Object.keys(felder).length, 'gespeicherten Feld', 'gespeicherten Feldern')}`]], 'Wiederherstellen')) return;
  SP.wiederherstellen(L[0].art, ds, felder);
  for (const z of L) await api('konflikte/' + z.id, { methode: 'POST' });
  toast('Wiederhergestellt.'); UI.neuZeichnen();
};
/** Verworfenen Wert übernehmen. Konflikte aus einem zweiten Abschluss (von „zweiter Abschluss“) tragen Teilwerte ({nr: …}): sie werden in den
 *  vorhandenen Wert eingemischt. An einer abgeschlossenen Prüfung bzw. einem abgeschlossenen Einsatz beginnt dafür eine normale Revision
 *  („Protokoll bearbeiten“) mit dem Wert vorbelegt (P4.4) – ein abgeschlossenes Protokoll wird nie direkt geändert. */
A.kfUebernehmen = async el => {
  const z = JSON.parse(el.dataset.z); let r = hol(z.datensatz);
  if (!r) { toast('Der Datensatz ist nicht mehr vorhanden.', 'fehler'); return; }
  const R = await import('./revision.js');
  let wert; try { wert = R.verworfenenWert(z, r[z.feld]); } catch (e) { toast('Der verworfene Wert ist nicht lesbar.', 'fehler'); return; }
  if (['pruefung', 'einsatz'].includes(z.art) && r.status === 'abgeschlossen') {
    // Fix P4 (Befund 2a): Unterschriften nicht in eine Revision übernehmen – die alte Unterschrift gälte dort sonst als neu
    const hw = R.uebernahmeHinweis(z, r);
    if (hw) { if (await frage('Wert übernehmen', hw, 'Konflikt erledigen')) { await api('konflikte/' + z.id, { methode: 'POST' }); UI.neuZeichnen(); } return; }
    if (r.protokoll_neu && F.darf(1)) { await R.protokollNeuErzeugen(z.art, r); r = hol(z.datensatz) || r; }   // M2: erst das Protokoll neu erzeugen, dann weiter
    if (r.protokoll_neu) { toast('Das Protokoll wird gerade neu erstellt. Bitte zuerst die Prüfung bzw. den Einsatz öffnen.', 'fehler'); return; }
    if (!R.revErlaubt(r)) { toast('Das Protokoll lässt sich hier nicht bearbeiten (storniert, übernommen oder Tätigkeit „Revision“ nicht freigegeben).', 'fehler'); return; }
    const was = R.feldLesbar(z.feld);
    // der Konflikt bleibt offen und wird erst beim Abschluss der Revision erledigt (revKonfliktErledigen); verwirft der Benutzer sie, ist er noch da
    if (!await R.revBeginnen(z.art, r, { vorbelegt: { [z.feld]: wert }, hinweis: `Übernommen wird der verworfene Wert im Feld „${was}“. Der Konflikt gilt als erledigt, sobald die Revision abgeschlossen ist.`, bem: `Verworfenen Wert übernommen (${was})`, konflikt: { id: z.id, feld: z.feld, wert: z.von === R.ZUSAMMEN_VON ? (typeof z.verworfen === 'string' ? JSON.parse(z.verworfen) : z.verworfen) : wert, teil: z.von === R.ZUSAMMEN_VON } })) return;
    return;
  }
  if (!await frage('Wert übernehmen', `Im Feld „${feldLesbar(z.feld)}“ den verworfenen Wert wiederherstellen?`, 'Übernehmen')) return;
  speichere(z.art, z.datensatz, { [z.feld]: wert }); await api('konflikte/' + z.id, { methode: 'POST' }); toast('Übernommen.'); UI.neuZeichnen();
};

/** Hinweis auf die Klärungsliste des Kundenlisten-Imports (Spec 4.5), unter Import (bis 20.12.2026 unter „Datenübernahme“) */
function klaerungHinweis(c) {
  const nKl = liste('klaerung', k => k.status !== 'erledigt').length;
  c.insertAdjacentHTML('beforeend', `${F.volleSicht() ? `<p class="hinweis" id="ub-klaerung">Kundenlisten-Import: Unklare Kunden und Anlagen stehen in der <a href="#/vorgaenge/klaerung">Klärungsliste (${nKl} offen)</a>.</p>` : `<p class="hinweis" id="ub-klaerung">${F.NUR_VOLLE_SICHT}</p>`}`);
}

const sperreMin = () => F.abmeldenGeraet();
/** Darstellung des Kontos: Einstellung „darstellung“, ein Feld je Konto (b_<Konto>); der Server lässt jedes Konto nur sein eigenes Feld schreiben */
const designFeld = () => 'b_' + S.benutzer.id;
const designMerken = d => { if (designGilt() === 'konto') speichere('einstellung', 'darstellung', { [designFeld()]: Object.fromEntries(DESIGN_TEILE.filter(k => d[k]).map(k => [k, d[k]])) }); };
A.gtDesign = el => { designMerken(designSetzen({ [el.dataset.k]: el.value })); };
/** Umschalten: „Mein Konto“ übernimmt die Darstellung des Kontos (gibt es noch keine, wird die jetzige dazu); „nur dieses Gerät“ behält die jetzige */
A.gtDesignGilt = el => {
  const konto = (hol('darstellung') || {})[designFeld()];
  if (el.value === 'konto') { const d = designSetzen({ gilt: 'konto', ...(konto ? { modus: '', farbe: '', form: '', aufbau: '', ...konto } : {}) }); if (!konto) designMerken(d); }
  else designSetzen({ gilt: 'geraet' });
  toast(el.value === 'konto' ? 'Die Darstellung gilt für dein Konto auf allen Geräten.' : 'Die Darstellung gilt nur für dieses Gerät.'); UI.neuZeichnen();
};
A.gtDateiAus = async () => { const x = await SP.abgleichsdatei(); if (!x.aenderungen.length && !x.dateien.length) { toast('Es gibt keine offenen Änderungen.'); return; } herunterladen(`abgleich-${(S.benutzer?.login || 'geraet')}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(x)); toast(`${x.aenderungen.length} Änderungen und ${x.dateien.length} Dateien gespeichert.`); };
A.gtDateiEin = async () => { const f = await dateiWahl('.json'); if (!f) return; try { let x; try { x = JSON.parse(await f.text()); } catch { throw new Error('Die Datei ist keine Abgleichsdatei des BMA Servicebuchs.'); } if (!await frage('Abgleichsdatei einlesen', [['geht', 'Wird übernommen', [mehrzahl(x.aenderungen?.length || 0, 'Änderung', 'Änderungen'), mehrzahl(x.dateien?.length || 0, 'Datei', 'Dateien')], `von ${x.von || '?'}, ${de(String(x.erstellt || '').slice(0, 10))}`], ['achtung', 'Nur mit Recht', 'Was du selbst nicht ändern darfst, wird abgelehnt']], 'Einlesen')) return; const r = await api('abgleichsdatei', { methode: 'POST', daten: x }); toast(`${r.uebernommen} Änderungen und ${r.dateien} Dateien übernommen${r.fehler.length ? `, ${r.fehler.length} abgelehnt (z. B. ${r.fehler[0].fehler})` : ''}.`); SP.abgleich(); } catch (e) { toast(e instanceof SyntaxError ? 'Die Datei ist keine Abgleichsdatei.' : e.message, 'fehler'); } };
A.gtSperre = el => { try { localStorage.setItem('servicebuch-sperre', el.value); const v = F.abmeldenWirksam().vorgabe; toast(+el.value ? 'Automatisches Abmelden eingeschaltet.' : v ? `Es gilt die Vorgabe: abmelden nach ${F.abmeldenText(v)}.` : 'Automatisches Abmelden ausgeschaltet.'); } catch (e) { toast('Dieser Browser erlaubt keine Einstellung auf dem Gerät.', 'fehler'); } };
/** Bausteine der gerätebezogenen Einstellungen; verteilt auf Mein Konto (Meine Geräte, Darstellung) und Abgleich (Stand, Verbindung, Daten auf dem Gerät) */
async function geraetTeile() {
  const w = await SP.warteschlange(), gd = await SP.geraetStatus();
  const T = {
    app: `${gd ? '' : `<h3>Meine gekoppelten Geräte</h3><div id="meinehub"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>`}`,
    koppeln: `${gd ? '' : `<h3>Smartphone koppeln</h3><div id="sm-koppeln"><p class="mut">Die App arbeitet auch ohne Verbindung. Zum Koppeln brauchst du einen Einmal-Code.</p><p class="mut">${S.online ? 'Lade Adressen des Servers …' : 'Adressen nur mit Verbindung zum Server sichtbar.'}</p></div>
    <div id="hubanfragen"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>`}`,
    angemeldet: `<h3>Meine angemeldeten Geräte</h3><div id="meinegeraete"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>`,
    stand: `<h3>Stand auf diesem Gerät</h3><dl class="daten"><dt>Verbindung</dt><dd>${S.online ? 'online' : 'offline'}</dd><dt>Letzter Abgleich</dt><dd>${esc(S.zuletzt || 'noch keiner')}</dd><dt>Ausstehende Änderungen</dt><dd>${S.offen}</dd>
    <dt>Wartende Dateien</dt><dd>${w.length}</dd><dt>Offline-Start</dt><dd>${isSecureContext && 'serviceWorker' in navigator ? 'möglich (https bzw. localhost)' : 'nicht möglich – dafür muss der Server über https erreichbar sein'}</dd></dl>
    <p><button class="b primaer" data-a="syncJetzt">Jetzt abgleichen</button> <button class="b" data-a="gtInstall" ${window._installEvt ? '' : 'hidden'}>Als App installieren</button></p>`,
    hub: gd ? `<h3>Stand auf diesem Gerät</h3><p class="mut">Alles geht auch ohne Verbindung; mit dem Server gleicht das Gerät von selbst ab.</p>
    <dl class="daten" id="gt-hub">${gd.gekoppelt ? `<dt>Letzter Abgleich mit dem Server</dt><dd>${gd.zuletzt ? de(gd.zuletzt) : 'noch keiner'}${gd.netz ? '' : ' · Server zurzeit nicht erreichbar'}${gd.laeuft ? ' · läuft gerade' : ''}</dd>
    ${gd.klartext ? '<dt>Verbindung</dt><dd class="fehler">unverschlüsselt, es werden keine Daten gesendet. <a href="#/einstellungen/abgleich/verbindung">Verbindung</a></dd>' : ''}<dt>Noch nicht am Server</dt><dd>${mehrzahl(gd.offen + S.offen + w.length, 'Änderung bzw. Datei', 'Änderungen bzw. Dateien')}</dd>${gd.abgelehnt ? `<dt>Nicht übernommen</dt><dd class="fehler" id="gt-abgelehnt">${gd.abgelehnt} Änderung${gd.abgelehnt === 1 ? '' : 'en'} hat der Server nicht übernommen. ${esc(gd.hinweis || '')} <button class="b mini imtext" data-a="gtHinweisWeg">Gelesen</button></dd>` : ''}
    <dt>Sperrfrist</dt><dd id="gt-frist">${gd.offline_tage ? `${fristRest(gd.frist_rest)} · ${mehrzahl(gd.offline_tage, 'Tag', 'Tage')} nach dem letzten Kontakt<br><small class="mut">Danach öffnen sich die Daten erst wieder mit Verbindung zum Server.</small>` : 'keine'}</dd>` : '<dt>Server</dt><dd>– (ohne Server, eigenständig)</dd>'}${gd.fehler ? `<dt>Hinweis</dt><dd class="fehler">${esc(gd.fehler)}</dd>` : ''}</dl>
    <p>${gd.gekoppelt ? '<button class="b primaer" data-a="gtHubJetzt">Jetzt abgleichen</button>' : '<button class="b primaer" data-a="geraetKoppeln">Mit Server koppeln …</button>'} <button class="b" data-a="gtInstall" ${window._installEvt ? '' : 'hidden'}>Als App installieren</button></p>` : '',
    server: gd ? `<h3>Server</h3><dl class="daten" id="gt-server"><dt>Adresse</dt><dd>${gd.gekoppelt ? esc(gd.server) + (gd.klartext ? ` <span class="marke rot" id="gt-klartext">unverschlüsselt</span><br><small>Darüber werden keine Daten gesendet. Sobald das Servicebuch am Server aktualisiert ist, wechselt das Gerät beim nächsten Abgleich von selbst auf https.</small>` : gd.fingerabdruck ? ' <span class="marke gruen">verschlüsselt</span> (Zertifikat fest hinterlegt)' : gd.server.startsWith('https://') ? ' <span class="marke gruen">verschlüsselt</span>' : '') : '– (ohne Server, eigenständig)'}</dd>${gd.gekoppelt ? `<dt>Gebunden an</dt><dd>${esc(gd.gebunden || '–')}</dd>
    <dt>Weg zum Server</dt><dd><select data-c="gtWeg" id="gt-weg" aria-label="Weg zum Server"><option value="">automatisch</option><option value="netz" ${gd.wahl === 'netz' ? 'selected' : ''}>nur Netzwerk</option><option value="bt" ${gd.wahl === 'bt' ? 'selected' : ''}>nur Bluetooth</option></select>${gd.weg ? ` · zuletzt über ${gd.weg === 'bt' ? 'Bluetooth' : 'das Netzwerk'}` : ''}</dd>
    <dt>Bluetooth</dt><dd>${gd.bt?.adresse ? `PC „${esc(gd.bt.name || gd.bt.adresse)}“, Kanal ${gd.bt.kanal || 22}` : 'nicht eingerichtet'}${btListe() ? ' <button class="b mini imtext" data-a="gtBt">PC wählen …</button>' : ' (nur in der Android-App)'}${gd.weg === 'bt' ? ` · ${gd.bt_geladen.length} Anlage(n) vollständig geladen` : ''}</dd>` : ''}</dl>
    <p>${gd.gekoppelt ? '<button class="b" data-a="gtHubAdresse">Adresse des Servers ändern</button> ' : ''}<button class="b" data-a="geraetKoppeln">${gd.gekoppelt ? 'Neu koppeln …' : 'Mit Server koppeln …'}</button></p>` : '',
    bestand: gd ? `<h3>Bestand</h3><dl class="daten" id="gt-bestand"><dt>Auf dem Gerät</dt><dd>${mehrzahl(gd.datensaetze, 'Datensatz', 'Datensätze')}, ${mehrzahl(gd.dateien, 'Datei', 'Dateien')}</dd><dt>Schutz der Daten</dt><dd>verschlüsselt auf dem Gerät (${esc(gd.verfahren)}); geöffnet nur, solange jemand angemeldet ist</dd></dl>` : '',
    partner: partnerHtml(gd),
    umfang: `<h3>Datenumfang dieses Geräts</h3><p><label>Auf dieses Gerät laden: <select data-c="gtUmfang" id="gt-umfang" aria-label="Datenumfang"><option value="">alles, was für mich freigegeben ist</option>${gd ? `<option value="nichts" ${gd.umfang === 'nichts' ? 'selected' : ''}>vorerst nichts (nur was ich hier anlege oder per Kennung hole)</option>` : ''}<option value="zugewiesen" ${(gd ? gd.umfang : S.umfang) === 'zugewiesen' ? 'selected' : ''}>nur meine Anlagen (zuständiger Techniker, dazu Anlagen mit eigenem Termin in den nächsten Tagen)</option></select></label></p>
    <p class="mut klein">${(gd ? gd.umfang : S.umfang) === 'zugewiesen' ? `Zusätzlich nachgeladen: ${gd ? gd.plus : S.plus.length} Anlage(n) – z. B. durch den Scan einer Anlagenkennung. ` : ''}Weniger Daten: schnellerer Abgleich, weniger Kundendaten auf dem Gerät. Andere Anlagen holt der Scan ihrer Kennung nach.</p>
    <p><button class="b" data-a="gtBereinigen">Lokale Datenbank bereinigen …</button>${gd && !gd.gekoppelt ? '' : ' <button class="b" data-a="gtVoll">Alles neu vom Server laden</button>'}</p>`,
    dateien: (gd ? gd.app : 'type' in (navigator.connection || {})) ? (() => { const regel = gd ? gd.dateiregel || '' : SP.dateiregel(), n = gd ? gd.wlan_wartet || 0 : S.wlanWartet || 0;
      return `<h3>Fotos und Dateien über mobile Daten</h3><p><label>Senden: <select data-c="gtDateiregel" id="gt-dateiregel" aria-label="Fotos und Dateien über mobile Daten">${DATEIREGELN.map(([v, t]) => `<option value="${v}" ${regel === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></p>
    <p class="mut klein" id="gt-dateiregel-info">Änderungen an Daten gehen immer gleich an den Server.${n ? ` ${mehrzahl(n, 'Datei wartet', 'Dateien warten')} auf WLAN.` : ''}</p>`; })() : '',
    darstellung: `<div class="raster">${(() => { const d = designAnwenden(); const w = (k, t, L) => `<label class="feld"><span>${t}</span><select data-c="gtDesign" data-k="${k}">${L.map(([v, x]) => `<option value="${v}" ${(d[k] || '') === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
      return w('modus', 'Farbmodus', [['', 'Automatisch (wie das Gerät)'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]) + w('farbe', 'Design', [['', 'Standard (Mattrot)'], ['marine', 'Marine (Mattblau)'], ['gruen', 'Mattgrün'], ['apricot', 'Apricot'], ['papier', 'Papier (eckig)']]) + w('form', 'Form', [['', 'Wie das Design'], ['rund', 'Rund'], ['eckig', 'Eckig']]) + w('aufbau', 'Aufbau', [['', 'Klassisch'], ['app', 'Wie die App']]); })()}</div><p class="mut klein" id="ds-aufbau-hinweis">„Wie die App“: Hauptmenü am PC und Tablet links, am Handy unten.</p>`,
    abmelden: (() => { const ab = F.abmeldenWirksam(), g = sperreMin();   // Vorgabe des Administrators (Konto bzw. Rolle) = Obergrenze (21.12.2026)
      return `<h3>Automatisch abmelden</h3><p><label>Nach <select data-c="gtSperre" aria-label="Automatisch abmelden">${F.ABMELDEN_MIN.filter(m => !ab.vorgabe || m < ab.vorgabe).map(m => `<option value="${m}" ${m === (ab.vorgabe && (!g || g >= ab.vorgabe) ? 0 : g) ? 'selected' : ''}>${m ? F.abmeldenText(m) : ab.vorgabe ? F.abmeldenText(ab.vorgabe) + ' (Vorgabe)' : 'nie'}</option>`).join('')}</select> ohne Eingabe abmelden</label>
        <small class="mut">${ab.vorgabe ? `(Vorgabe des Administrators: spätestens nach ${F.abmeldenText(ab.vorgabe)}; hier geht nur kürzer)` : '(gilt nur für dieses Gerät, empfohlen für gemeinsam genutzte Tablets)'}</small></p>`; })(),
    ohnenetz: `${gd ? '' : `<h3>Abgleich ohne Netz</h3><p class="mut">Ohne Verbindung die ${S.offen} offenen Änderungen als Datei weitergeben (USB-Stick, E-Mail) und auf einem Gerät mit Verbindung einlesen.</p>
    <p><button class="b" data-a="gtDateiAus">Änderungen als Datei speichern</button> <button class="b" data-a="gtDateiEin">Abgleichsdatei einlesen</button></p>`}`,
    weitergeben: `<h3>Dieses Gerät weitergeben</h3><p class="mut">Löscht alle Kunden-, Anlagen- und Prüfdaten auf diesem Gerät. Was noch nicht abgeglichen ist, geht dabei verloren.</p>
    <button class="b gefahr" data-a="gtLeeren">Abmelden und Daten auf diesem Gerät löschen</button>`
  };
  return { T, gd };
}
/** nachgeladene Listen der Bausteine füllen (nur was auf der Seite steht) */
function geraetNach(gd) {
  if (S.online && !S.nurLokal) api('geraete').then(r => { const z = $('#meinegeraete'); if (z) z.innerHTML = geraeteTabelle(r.liste, false); }).catch(() => {});
  if (S.online && !S.nurLokal && !gd) { if ($('#hubanfragen')) hubAnfragen(); if ($('#meinehub')) meineHub(); }
  const sk = $('#sm-koppeln');
  if (sk && S.online && !S.nurLokal && !gd) zugang().then(async z => {
    const bt = F.darfVerw('geraete') ? await api('kopplung/bluetooth').catch(() => null) : null;
    if (!$('#sm-koppeln')) return;
    sk.innerHTML = koppelnHinweise(z, bt) + `<h4>Adresse und Port für die App</h4>${koppelnHtml(z)}`; koppelnZeichnen($('.koppelinfo', sk));
  }).catch(e => { sk.insertAdjacentHTML('beforeend', `<p class="mut">${esc(e.message)}</p>`); });
}
async function geraet(c) {
  const { T, gd } = await geraetTeile();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Meine Geräte</h2>${anleitungLink('bedienung-koppeln')}${gd ? `<p class="mut">Server und Bluetooth: <a href="#/einstellungen/abgleich/verbindung">Abgleich › Verbindung</a>.</p><p><button class="b" data-a="geraetKoppeln">${gd.gekoppelt ? 'Neu koppeln …' : 'Mit Server koppeln …'}</button></p>` : ''}${T.app}${T.angemeldet}${T.koppeln}${T.weitergeben}`;
  geraetNach(gd);
}
async function darstellung(c) {
  const { T } = await geraetTeile(), g = designGilt();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Darstellung</h2>${anleitungLink('bedienung-ansicht')}<fieldset class="feld" id="ds-gilt"><legend>Gilt für</legend><label class="radio"><input type="radio" name="ds-gilt" value="konto" data-c="gtDesignGilt" ${g === 'konto' ? 'checked' : ''}> mein Konto (alle Geräte)</label>
    <label class="radio"><input type="radio" name="ds-gilt" value="geraet" data-c="gtDesignGilt" ${g === 'geraet' ? 'checked' : ''}> nur dieses Gerät</label></fieldset>${T.darstellung}`;
}
/** Abgleich dieses Geräts, eine Seite je Thema (30.12.2026). Stand: letzter Abgleich, offene Änderungen und was die meisten hier einstellen (Hintergrund, mobile Daten) */
async function abgleich(c) {
  const { T, gd } = await geraetTeile(), nicht = await SP.abgelehnteDateien();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Abgleich</h2>${anleitungLink('bedienung-abgleich')}${gd ? T.hub : T.stand}${abgelehnteHtml(nicht)}${hintergrundHtml(gd)}${T.dateien}${T.ohnenetz}`;
}
/** Verbindung (nur App und Laptop): Server, Weg dorthin, Abgleich App ↔ eigener Laptop */
async function verbindungAnsicht(c) {
  const { T } = await geraetTeile();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Verbindung</h2>${anleitungLink('bedienung-koppeln')}${T.server}${T.partner}`;
}
/** Daten auf dem Gerät: Umfang, Bestand, Speicher für Dateien */
async function datenAnsicht(c) {
  const { T, gd } = await geraetTeile();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Daten auf dem Gerät</h2>${anleitungLink('bedienung-abgleich')}${F.darfVerw('geraete') && !gd ? '<p class="mut">Vorgaben für alle Geräte: <a href="#/einstellungen/geraete/vorgaben">Geräte › Vorgaben</a>.</p>' : ''}${T.umfang}${SPU.speicherHtml(gd)}${T.bestand}`;
  SPU.speicherZeigen();
}
/** Abgleich App ↔ eigener Laptop per Bluetooth, ohne Server (21.12.2026). App = Android (Liste der Bluetooth-Geräte vorhanden), sonst Laptop. */
function partnerHtml(gd) {
  if (!gd?.gekoppelt || !gd.partner) return '';
  const p = gd.partner, zl = p.zuletzt ? de(p.zuletzt) : 'noch keiner';
  if (p.rolle === 'app' || btListe() && !(p.rolle === 'laptop' && p.verbunden)) {
    const kopf = `<div id="pt-partner"><h3>Laptop per Bluetooth</h3>${anleitungLink('bedienung-laptop-app')}<p class="mut">Gleicht diese App direkt mit deinem Laptop ab, auch ohne Server.</p>`;
    if (p.verbunden) return `${kopf}<dl class="daten"><dt>Verbunden</dt><dd>Verbunden mit Laptop „${esc(p.name)}“</dd><dt>Letzter Abgleich mit dem Laptop</dt><dd>${zl}</dd>
      <dt>Noch nicht beim Laptop</dt><dd>${p.offen} Änderung${p.offen === 1 ? '' : 'en'}</dd>${p.fehler ? `<dt>Hinweis</dt><dd class="fehler">${esc(p.fehler)}</dd>` : ''}</dl>
      <p><button class="b" data-a="partnerJetzt">Jetzt abgleichen</button> <button class="b" data-a="partnerTrennen">Trennen</button></p></div>`;
    return `${kopf}<p class="mut">Den Laptop zuerst in den Bluetooth-Einstellungen von Android koppeln, dann am Laptop „App verbinden …“ wählen.</p>
      <label class="feld"><span>Laptop</span>${btAuswahl('pt-bt', p.bt?.adresse)}</label><label class="feld"><span>Code vom Laptop</span><input id="pt-code" autocomplete="off" autocapitalize="characters" maxlength="9" placeholder="8 Zeichen"></label>
      <p><button class="b" data-a="partnerKoppeln">Verbinden</button></p></div>`;
  }
  const br = p.bruecke || {};
  return `<div id="pt-partner"><h3>App per Bluetooth</h3>${anleitungLink('bedienung-laptop-app')}<p class="mut">Deine Android-App gleicht direkt mit diesem Laptop ab, auch ohne Server.</p>
    <dl class="daten"><dt>Bluetooth für die App</dt><dd><button class="b mini imtext" data-a="partnerBt" aria-pressed="${p.bt_an ? 'true' : 'false'}">${p.bt_an ? 'ein' : 'aus'}</button>${p.bt_an && br.fehler ? ` <span class="fehler">${esc(br.fehler)}</span>` : ''}${!p.moeglich && !p.bt_an ? ' <span class="mut">(Bluetooth an diesem Laptop nicht verfügbar)</span>' : ''}</dd>
    <dt>Verbunden</dt><dd>${p.verbunden ? `App „${esc(p.name)}“ · zuletzt ${zl}` : 'keine App verbunden'}</dd>${p.verbunden ? `<dt>Noch nicht bei der App</dt><dd>${p.offen} Änderung${p.offen === 1 ? '' : 'en'}</dd>` : ''}</dl>
    <p><button class="b" data-a="partnerCode">${p.verbunden ? 'Andere App verbinden …' : 'App verbinden …'}</button>${p.verbunden ? ' <button class="b" data-a="partnerTrennen">Trennen</button>' : ''}</p></div>`;
}
const partnerPost = (a, daten = {}) => api('geraet/partner/' + a, { methode: 'POST', daten });
A.partnerBt = async el => { try { const st = await partnerPost('bt', { an: el.getAttribute('aria-pressed') !== 'true' }); if (!st.ok) toast(st.text, 'fehler'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.partnerCode = async () => {
  try {
    const gd = await SP.geraetStatus();
    if (!gd?.partner?.bt_an) { const st = await partnerPost('bt', { an: true }); if (!st.ok) toast(st.text, 'fehler'); }
    const x = await partnerPost('code');
    await dialog('App verbinden', `<p>In der App unter Einstellungen › Abgleich › Verbindung › „Laptop per Bluetooth“ diesen Laptop wählen und den Code eingeben:</p>
      <p class="code-gross" id="pt-code-anzeige">${esc(x.code.slice(0, 4))} ${esc(x.code.slice(4))}</p><p class="mut">Gültig ${x.gueltig_min} Minuten, nur einmal. Eine bisher verbundene App wird dabei ersetzt.</p>`, { okText: 'Fertig', abbrechen: '' });
  } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
A.partnerKoppeln = async () => {
  const bt = btGewaehlt('pt-bt'), code = ($('#pt-code')?.value || '').replace(/[\s-]/g, '').toUpperCase();
  if (!bt) return toast('Bitte den Laptop aus der Liste wählen.', 'fehler');
  if (code.length !== 8) return toast('Bitte den 8-stelligen Code vom Laptop eingeben.', 'fehler');
  try { const st = await partnerPost('koppeln', { bt, code }); toast(`Verbunden mit Laptop „${st.name}“.`); } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
A.partnerJetzt = async () => {
  try { await SP.abgleich(); const st = await partnerPost('jetzt'); await SP.abgleich(); const f = st.partner?.fehler; toast(f || 'Mit dem Laptop abgeglichen.', f ? 'fehler' : undefined); }
  catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
A.partnerTrennen = async () => {
  if (!await frage('Trennen', 'Die Verbindung zwischen App und Laptop aufheben? Noch nicht ausgetauschte Änderungen gehen später über den Server.', 'Trennen')) return;
  try { await partnerPost('trennen'); toast('Getrennt.'); } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
/** Konflikte (bis 1.24 „Gleichzeitige Änderungen“, Projektleiter, seit 1.5.4; bis 20.12.2026 unter „Synchronisierung“) */
function konflikteAnsicht(c) {
  c.innerHTML = '<div id="ab-konflikte"><h2>Konflikte</h2><p class="mut">Lade …</p></div>';
  konflikte(c.querySelector('#ab-konflikte'));
}
A.abFrist = async () => {
  const n = Math.round(+$('#ab-frist').value); if (!(n >= 0 && n <= 3650)) return toast('Sperrfrist: 0 bis 3650 Tage.', 'fehler');
  const t = $('#vg-vorschau') ? +$('#vg-vorschau').value : 14; if (!(Number.isInteger(t) && t >= 1 && t <= 60)) return toast('Termin-Vorschau: 1 bis 60 Tage.', 'fehler');
  speichere('einstellung', 'vorgaben', { sperrfristTage: n, ...($('#vg-umfang') ? { umfang: $('#vg-umfang').value, vorschauTage: t } : {}), ...SPU.speicherVorgabeLesen() });
  gespeichert(); toast('Vorgaben gespeichert. Gekoppelte Geräte übernehmen sie beim nächsten Abgleich.');
};
/** Auf einem Gerät (App, geraet.py) liegt die Datenbank im Servicebuch des Geräts; die Oberfläche hält davon nur ihre Arbeitskopie. */
const hubFrage = async (pfad, daten, titel) => {      // 409 mit „offen“: nicht gesendete Änderungen – nachfragen, dann verwerfen
  try { return await api(pfad, { methode: 'POST', daten }); }
  catch (e) { if (e.code === 409 && e.extra?.offen && await frage(titel, `${e.message} Trotzdem fortfahren?`, 'Verwerfen und fortfahren')) return api(pfad, { methode: 'POST', daten: { ...daten, verwerfen: true } }); if (e.code === 409 && e.extra?.offen) return null; throw e; }
};
A.gtLeeren = async () => {
  const gd = await SP.geraetStatus();
  const n = (gd?.offen || 0) + S.offen + S.warte + (await SP.abgelehnteDateien()).length, wieviel = mehrzahl(n, 'Änderung oder Datei', 'Änderungen oder Dateien');
  if (!await frage('Daten auf diesem Gerät löschen', [
    n && gd?.gekoppelt && ['vorher', 'Noch nicht am Server', wieviel, 'vor dem Löschen wird ein Abgleich versucht'],
    ['weg', 'Wird gelöscht', gd ? 'Alle Daten, Dokumente und Konten auf diesem Gerät' : 'Alle Daten auf diesem Gerät', gd ? '' : 'du wirst abgemeldet'],
    gd?.gekoppelt && ['weg', 'Wird aufgehoben', 'Kopplung mit dem Server', 'das Gerät muss danach neu gekoppelt werden'],
    n && !gd?.gekoppelt && ['achtung', 'Geht verloren', wieviel, 'noch nicht abgeglichen']], 'Löschen')) return;
  if (gd) { try { await SP.abgleich(); if (!await hubFrage('geraet/leeren', {}, 'Gerät leeren')) return; } catch (e) { toast(e.message, 'fehler'); return; } await SP.geraetLeeren(true); }
  else await SP.geraetLeeren();
  location.hash = ''; location.reload();
};
A.gtVoll = async () => { if (await SP.geraetStatus()) { try { await api('geraet/jetzt', { methode: 'POST', daten: { voll: true } }); } catch (e) { toast(e.message, 'fehler'); return; } } await SP.abgleich(true); toast('Neu geladen.'); UI.neuZeichnen(); };
A.gtHubJetzt = async () => { try { await SP.abgleich(); const st = await api('geraet/jetzt', { methode: 'POST', daten: {} }); await SP.abgleich(); toast(st.fehler ? st.fehler : st.abgelehnt ? `Abgeglichen – ${st.abgelehnt} Änderung(en) hat der Server nicht übernommen (siehe unten).` : st.netz ? 'Mit dem Server abgeglichen.' : 'Der Server ist zurzeit nicht erreichbar – die Änderungen bleiben vorgemerkt.', st.fehler || st.abgelehnt ? 'fehler' : undefined); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtDateiregel = async el => {
  if (await SP.geraetStatus()) { try { await api('geraet/dateiregel', { methode: 'POST', daten: { regel: el.value } }); } catch (e) { toast(e.message, 'fehler'); } }
  else SP.dateiregelSetzen(el.value);
  toast('Gespeichert.'); UI.neuZeichnen();
};
A.gtHinweisWeg = async () => { try { await api('geraet/hinweis', { methode: 'POST', daten: {} }); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtWeg = async el => { try { const st = await api('geraet/weg', { methode: 'POST', daten: { wahl: el.value } }); toast(st.netz ? `Abgleich läuft über ${st.weg === 'bt' ? 'Bluetooth' : 'das Netzwerk'}.` : 'Der Server ist auf diesem Weg zurzeit nicht erreichbar.'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtBt = async () => {
  const gd = await SP.geraetStatus(); if (!gd) return;
  const w = await dialog('Bluetooth: PC wählen', `<p class="mut">Den PC zuerst in den Bluetooth-Einstellungen von Android koppeln. Am Server muss der Bluetooth-Abgleich eingeschaltet sein.</p>
    <label class="feld"><span>PC${optMarke('leer: Bluetooth entfernen')}</span>${btAuswahl('gt-btpc', gd.bt?.adresse)}</label><label class="feld"><span>Kanal (wie am Server)${optMarke('leer: 22')}</span><input id="gt-btpc-kanal" inputmode="numeric" value="${gd.bt?.kanal || 22}"></label>`, { okText: 'Übernehmen', beiOk: () => ({ bt: btGewaehlt('gt-btpc') }) });
  if (!w) return;
  try { const st = await api('geraet/weg', { methode: 'POST', daten: { wahl: gd.wahl === 'auto' ? '' : gd.wahl, bt: w.bt || {} } }); toast(w.bt ? (st.netz ? 'Bluetooth eingerichtet.' : 'Gemerkt. Der Server ist zurzeit nicht erreichbar.') : 'Bluetooth entfernt.'); } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
A.gtHubAdresse = async () => {
  const gd = await SP.geraetStatus(); if (!gd) return;
  const senden = async daten => { try { if (await mitZertifikat(d => api('geraet/server', { methode: 'POST', daten: d }), daten)) toast('Adresse des Servers geändert.'); } catch (e) { toast(e.message, 'fehler'); } };
  const w = await dialog('Adresse des Servers ändern', `<p class="mut">Nur für denselben Server unter anderer Adresse. Für einen anderen Server das Gerät neu koppeln.</p>${felder([['adresse', 'Adresse des Servers', 'text', { pflicht: true, std: gd.server }]])}`, { okText: 'Ändern', beiOk: d => lesen(d.querySelector('form')) });
  if (w) { await senden({ adresse: w.adresse }); UI.neuZeichnen(); }
};
A.gtUmfang = async el => {
  const gd = await SP.geraetStatus();
  if (gd) { try { el.disabled = true; const st = await api('geraet/umfang', { methode: 'POST', daten: { umfang: el.value } }); if (S.geraet) S.geraet = { ...S.geraet, umfang: el.value }; await SP.abgleich(); toast(st.netz ? 'Umfang geändert – das Gerät hält jetzt ' + st.datensaetze + ' Datensätze.' : 'Umfang gemerkt. Er wirkt, sobald der Server erreichbar ist.'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); return; }
  if (!S.online) { toast('Dafür ist eine Verbindung zum Server nötig.', 'fehler'); el.value = S.umfang; return; } await SP.umfangSetzen(el.value); toast(el.value ? 'Es bleiben nur deine Anlagen auf dem Gerät.' : 'Alle freigegebenen Anlagen werden geladen.'); UI.neuZeichnen(); };
/** Lokale Datenbank bereinigen: die Kopie auf dem Gerät verwerfen und danach nur das Gewählte neu laden – vorher wird gefragt, was. */
A.gtBereinigen = async () => {
  const gd = await SP.geraetStatus(), um = gd ? gd.umfang : S.umfang, plus = gd ? gd.plus : S.plus.length;
  if (!gd && (!S.online || S.nurLokal)) { toast('Bereinigen geht nur mit Verbindung zum Server – sonst wäre das Gerät danach leer.', 'fehler'); return; }
  if (gd && !gd.gekoppelt) { toast('Dieses Gerät arbeitet ohne Server – bereinigen ließe nichts übrig. Zum Löschen aller Daten „Gerät leeren“ verwenden.', 'fehler'); return; }
  const offen = gd ? gd.offen + S.offen + S.warte : S.offen + S.warte;
  const w = await dialog('Lokale Datenbank bereinigen', `<p>Das schafft Platz und entfernt Altes.</p>${folgenHtml([offen && ['schritt', 'Änderungen senden', `${offen} noch nicht abgeglichene Änderungen bzw. Dateien`], ['schritt', 'Datenbank leeren', 'Alle Daten auf diesem Gerät', gd ? 'Konto und Kopplung bleiben' : ''], ['schritt', 'Neu laden', 'Aktueller Stand vom Server']])}
    <fieldset class="feld"><legend>Was soll danach wieder auf das Gerät?</legend><label class="radio"><input type="radio" name="bu" value="" ${um ? '' : 'checked'}> alles, was für mich freigegeben ist</label><br>
    <label class="radio"><input type="radio" name="bu" value="zugewiesen" ${um === 'zugewiesen' ? 'checked' : ''}> nur meine Anlagen (zuständiger Techniker, Termine der nächsten Tage)</label><br>
    ${gd ? `<label class="radio"><input type="radio" name="bu" value="nichts" ${um === 'nichts' ? 'checked' : ''}> vorerst nichts – später in den Einstellungen wählen oder Anlagen einzeln per Kennung holen</label><br>` : ''}
    ${plus ? `<label class="check"><input type="checkbox" id="bu-plus" checked> dazu ${plus === 1 ? 'die einzeln nachgeladene Anlage' : `die ${plus} einzeln nachgeladenen Anlagen`} behalten (nur bei „nur meine Anlagen“)</label>` : ''}</fieldset>`, { okText: 'Bereinigen', beiOk: d => ({ umfang: d.querySelector('[name=bu]:checked').value, plus: !!d.querySelector('#bu-plus')?.checked }) });
  if (!w) return;
  try {
    if (gd) {
      await SP.abgleich(); if (S.offen || S.warte) throw new Error('Die Änderungen der Oberfläche ließen sich nicht speichern – bitte später erneut versuchen.');
      const st = await hubFrage('geraet/bereinigen', w, 'Lokale Datenbank bereinigen'); if (!st) return;
      if (S.geraet) S.geraet = { ...S.geraet, umfang: w.umfang };   // Umfang des Geräts: Kundenimport/Klärungsliste (F.volleSicht)
      await SP.bereinigen('', false);
      toast(`Bereinigt: ${st.entfernt} Datensätze entfernt, ${st.datensaetze} neu geladen.`);
    } else { const n = await SP.bereinigen(w.umfang, w.plus); toast(`Bereinigt: ${n} Datensätze verworfen, Stand neu vom Server geladen.`); }
  } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._installEvt = e; });
A.gtInstall = () => window._installEvt?.prompt();

async function info(c) {
  const gd = await SP.geraetStatus();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Über das BMA Servicebuch</h2><p>Version 1.33.0${window.SBAndroid?.version ? ` (Android-App ${esc(window.SBAndroid.version())})` : ''}</p>
    <p class="mut">${esc(F.KAT.stand)}</p>${gd && (!gd.app || window.SBAndroid?.updateStand) ? geraetUpdateHtml() : ''}`;
  geraetUpdateHolen();
}
