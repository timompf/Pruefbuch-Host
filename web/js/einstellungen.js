// BMA Servicebuch – Einstellungen: Persönlich (Konto, Geräte, E-Mail), dieses Gerät (Abgleich, Darstellung), Team, Firma, Prüfung, Listen, Daten und Server
import { A, UI, $, $$, esc, de, dialog, frage, felder, lesen, pflicht, toast, komma, herunterladen, dateiWahl, designAnwenden, btListe, btAuswahl, btGewaehlt, klein, mehrzahl, fristRest } from './kern.js';
import { kabelListe } from './blockschaltbild.js';
import { feldLesbar } from './abschluss.js';
import * as SP from './speicher.js';
import { S, hol, liste, speichere, api } from './speicher.js';
import * as F from './fach.js';
import * as PL from './plaene.js';
import * as TB from './tab.js';
import { anlagentypenAnsicht } from './katalogeditor.js';
import { fristenAnsicht, firmaVorgabenHtml, wortVorlagenHtml, wortVorlagenLaden, importvorlagenAnsicht } from './vorgaben.js';
import { mailEinstellungen } from './mail.js';
import { qrSvg } from './qr.js';
import * as PE from './personen.js';
import { zugang, koppelnHtml, koppelnZeichnen, koppelnHinweise } from './koppeln.js';

// Reiter in Gruppen (Neuordnung 20.12.2026): [Schlüssel (Adresse), Name, Mindestrolle, Gruppe]. Persönliches und dieses Gerät zuerst,
// danach die Verwaltung (Team, Firma, Prüfung, Listen, Daten). Alte Adressen führen über ALT zur neuen Stelle.
const TABS = [
  ['', 'Mein Konto', 0, 'Persönlich'], ['geraet', 'Meine Geräte', 0, 'Persönlich'], ['mail', 'E-Mail-Versand', 1, 'Persönlich'],
  ['abgleich', 'Abgleich', 0, 'Dieses Gerät'], ['darstellung', 'Darstellung', 0, 'Dieses Gerät'],
  ['benutzer', 'Benutzer & Rechte', 3, 'Team'], ['techniker', 'Techniker', 3, 'Team'], ['geraete', 'Geräte & Kopplung', 3, 'Team'],
  ['firma', 'Firma & Dokumente', 3, 'Firma'],
  ['anlagentypen', 'Anlagentypen & Prüfpunkte', 3, 'Prüfung & Wartung'], ['pruefung', 'Fristen & Prüfergebnisse', 3, 'Prüfung & Wartung'], ['checklisten', 'Checklisten & TAB', 3, 'Prüfung & Wartung'],
  ['hersteller', 'Hersteller & Typen', 3, 'Listen & Kataloge'], ['listen', 'Auswahllisten', 3, 'Listen & Kataloge'], ['symbole', 'Plansymbole', 3, 'Listen & Kataloge'],
  ['uebernahme', 'Datenübernahme', 3, 'Daten & Server'], ['importvorlagen', 'Import-Begriffe', 3, 'Daten & Server'], ['konflikte', 'Gleichzeitige Änderungen', 2, 'Daten & Server'], ['server', 'Server & Sicherung', 3, 'Daten & Server'],
  ['info', 'Über das Programm', 0, 'Programm']];
/** frühere Adressen → heutiger Reiter (Lesezeichen, Verweise in älteren Hinweisen) */
const ALT = { vorgaben: 'pruefung', dokumente: 'firma' };
/** Reiter, die auf einem gekoppelten Gerät (App, geraet.py) nichts zu tun haben: sie verwalten den Server */
const NUR_SERVER = ['geraete', 'konflikte'];
/** Sichtbare Reiter für die Rolle des Benutzers (rein, für Tests exportiert) */
export const einstellungenReiter = (darf, aufGeraet) => TABS.filter(t => darf(t[2]) && !(aufGeraet && NUR_SERVER.includes(t[0])));
/** Seitenmenü mit Gruppenüberschriften; leiste.js blendet die Überschriften in der waagerechten Leiste (Handy) aus */
const menueHtml = (T, akt) => T.map(([k, n, , g], i) => `${g !== T[i - 1]?.[3] ? `<span class="menuegruppe">${esc(g)}</span>` : ''}<a href="#/einstellungen/${k}" class="${k === akt ? 'aktiv' : ''}">${esc(n)}</a>`).join('');

export function einstellungenAnsicht(el, tab) {
  const T = einstellungenReiter(F.darf, !!S.geraet);
  tab = ALT[tab] || tab;
  const akt = T.find(t => t[0] === tab) ? tab : '';
  el.innerHTML = `<h1>Einstellungen</h1><div class="seitenlayout"><nav class="seitenmenue" aria-label="Bereiche der Einstellungen">${menueHtml(T, akt)}</nav><section class="inhalt" id="einh"></section></div>`;
  ({ '': konto, geraet, mail: mailEinstellungen, abgleich, darstellung, benutzer, techniker: technikerAnsicht, geraete: geraeteVerwaltung, firma: firmaAnsicht,
    anlagentypen: anlagentypenAnsicht, pruefung: fristenAnsicht, checklisten: checklistenAnsicht, hersteller: c => listen(c, 'hersteller'), listen: c => listen(c, 'listen'), symbole: c => listen(c, 'symbole'),
    uebernahme, importvorlagen: importvorlagenAnsicht, konflikte: konflikteAnsicht, server, info }[akt])($('#einh'));
}

// ---------- Checklisten (1.9.0, Spec B10): Vorgabelisten für Unterweisung und Übergabe je Anlagenart (Administrator)
let CK = { liste: 'unterweisung', art: 'bma' };
const CK_ARTEN = { bma: 'Brandmeldeanlage', saa: 'Sprachalarmierung / ELA', ema: 'Einbruchmeldeanlage', rwa: 'RWA', sibe: 'Sicherheitsbeleuchtung', fsa: 'Feststellanlage', sonst: 'Sonstige' };
async function checklistenAnsicht(c) {
  const CL = await import('./checklisten.js'), eigen = hol('checklisten') || {}, eigene = !!eigen?.[CK.liste]?.[CK.art]?.length;
  c.innerHTML = `<h2>Checklisten &amp; TAB</h2><p class="mut">Die Punkte, die in Unterweisung, Übergabe und bei „Abnahme &amp; Aufschaltung“ der Inbetriebnahme abgehakt werden. Im Dokument erscheinen nur abgehakte Punkte.</p>
    <p class="mut klein"><b>P</b> = Pflicht laut Norm (bei Unterweisung und Übergabe vorangekreuzt, abwählen nur mit Begründung; bei Abnahme &amp; Aufschaltung ist nichts vorbelegt) · <b>P-TAB</b> = Pflicht laut örtlicher TAB · <b>E</b> = Empfehlung</p>
    <div class="karte"><h3>Checkliste bearbeiten</h3><div class="werkzeug"><select data-c="ckListe" id="ck-liste"><option value="unterweisung" ${CK.liste === 'unterweisung' ? 'selected' : ''}>Unterweisung</option><option value="uebergabe" ${CK.liste === 'uebergabe' ? 'selected' : ''}>Übergabe</option><option value="ibn" ${CK.liste === 'ibn' ? 'selected' : ''}>Abnahme & Aufschaltung (IBN)</option></select>
      <select data-c="ckArt" id="ck-art">${Object.entries(CK_ARTEN).map(([k, n]) => `<option value="${k}" ${CK.art === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <span class="marke ${eigene ? 'blau' : 'grau'}">${eigene ? 'eigene Liste' : 'mitgelieferte Vorgabe (Recherche, bis zur eigenen Liste)'}</span></div>
    <textarea id="ck-text" rows="24" class="breit mono" spellcheck="false">${esc(CL.alsText(CL.vorgabeFuer(CK.liste, CK.art, eigen, ckKatalog())))}</textarea>
    <p class="mut klein">„# Gruppe“ beginnt eine Gruppe; darunter je Zeile „P: Text“, „P-TAB: Text“ oder „E: Text“, optional mit Normbezug in eckigen Klammern. Geänderte Punkte wirken auf offene Phasen; abgeschlossene behalten ihren Stand.</p>
    <div class="knopfreihe"><button class="b primaer" data-a="ckSpeichern">Speichern</button>${eigene ? '<button class="b" data-a="ckVorgabe">Mitgelieferte Vorgabe wiederherstellen</button>' : ''}</div>
    <p class="mut klein">Punkte der örtlichen TAB kommen aus der mitgelieferten TAB-Datei (Stand ${esc(F.TAB?.stand || '–')}) und werden in der Checkliste ergänzt; Änderungswünsche dazu an den Entwickler.</p></div>
    ${tabZuordnung()}`;
}
/** Katalog der IBN zur gewählten Anlagenart (für die mitgelieferte Liste „Abnahme & Aufschaltung“) */
const ckKatalog = () => F.KAT?.ibn?.[{ bma: 'BMA', saa: 'SAA', ema: 'EMA', rwa: 'RWA', sibe: 'SIBE', fsa: 'FSA' }[CK.art] || 'ALLG'];
/** Eigene Zuordnung der Orte zur TAB (Spec 2026-12-11, A1): geht der mitgelieferten vor; „Keine TAB“ schaltet einen Vorschlag ab */
function tabZuordnung() {
  const E = Object.entries(hol('tabzuordnung') || {}).filter(([k, v]) => /^[op]_/.test(k) && v && typeof v === 'object').sort((x, y) => String(x[1].plz || x[1].ort).localeCompare(String(y[1].plz || y[1].ort), 'de'));
  const L = TB.profilListe(F.TAB), wahl = (w, attr) => `<select ${attr}>${L.map(x => `<option value="${esc(x.id)}" ${x.id === w ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  return `<div class="karte" id="tab-zuordnung"><h3>TAB der Feuerwehr: Zuordnung der Orte</h3><p class="mut klein">Aus der Postleitzahl des Objekts (sonst aus dem Ort) schlägt das Programm die geltende TAB vor. Eigene Einträge gehen der mitgelieferten Zuordnung vor – z. B. wenn sie nicht passt. Am Objekt und im Vorgang lässt sich die TAB zusätzlich fest wählen.</p>
    ${E.length ? `<table class="liste eng"><thead><tr><th>PLZ / Ort</th><th>TAB</th><th></th></tr></thead><tbody>${E.map(([k, v]) => `<tr data-tz="${esc(k)}"><td>${esc(v.plz || v.ort)}</td><td>${wahl(v.tab, `data-c="tzTab" data-feld="${esc(k)}"`)}</td><td><button class="b mini" data-a="tzWeg" data-feld="${esc(k)}">entfernen</button></td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine eigenen Einträge.</p>'}
    <div class="knopfreihe"><input id="tz-ort" maxlength="80" placeholder="PLZ oder Ort, z. B. 30974">${wahl('', 'id="tz-tab"')}<button class="b" data-a="tzNeu">＋ Zuordnung</button></div>
    <details><summary>Mitgelieferte Zuordnung</summary>${(F.TAB?.profile || []).filter(p => (p.orte || []).length).map(p => `<p class="klein"><b>${esc(p.name)}</b>: ${esc((p.plz || []).join(', '))}${(p.plz || []).length ? '<br>' : ''}${esc(p.orte.join(', '))}</p>`).join('')}</details></div>`;
}
A.tzNeu = () => { const ort = $('#tz-ort')?.value.trim(), tab = $('#tz-tab')?.value; if (!ort || !(TB.ortSchluessel(ort) || /^\d{5}$/.test(ort))) { toast('Bitte eine Postleitzahl (5 Ziffern) oder einen Ortsnamen eingeben.', 'fehler'); return; }
  speichere('einstellung', 'tabzuordnung', { [TB.ortFeld(ort)]: /^\d{5}$/.test(ort) ? { plz: ort, tab } : { ort, tab } }); UI.neuZeichnen(); };
A.tzTab = el => { const alt = (hol('tabzuordnung') || {})[el.dataset.feld]; if (alt) speichere('einstellung', 'tabzuordnung', { [el.dataset.feld]: { ...alt, tab: el.value } }); };
A.tzWeg = async el => { if (await frage('Zuordnung entfernen', 'Diesen eigenen Eintrag entfernen? Danach gilt wieder die mitgelieferte Zuordnung.', 'Entfernen')) { speichere('einstellung', 'tabzuordnung', { [el.dataset.feld]: null }); UI.neuZeichnen(); } };
A.ckListe = el => { CK.liste = el.value; UI.neuZeichnen(); };
A.ckArt = el => { CK.art = el.value; UI.neuZeichnen(); };
A.ckSpeichern = async () => {
  const CL = await import('./checklisten.js'); let G;
  try { G = CL.ausText($('#ck-text').value, CL.vorgabeFuer(CK.liste, CK.art, hol('checklisten') || {}, ckKatalog())); } catch (e) { toast(e.message, 'fehler'); return; }
  if (!G.length) { toast('Die Liste ist leer.', 'fehler'); return; }
  const e = hol('checklisten') || {}; speichere('einstellung', 'checklisten', { [CK.liste]: { ...(e[CK.liste] || {}), [CK.art]: G } }); toast('Checkliste gespeichert.'); UI.neuZeichnen();
};
A.ckVorgabe = async () => { const e = hol('checklisten') || {}, L = { ...(e[CK.liste] || {}) }; delete L[CK.art]; speichere('einstellung', 'checklisten', { [CK.liste]: L }); UI.neuZeichnen(); };

// ---------- Firma & Dokumente: Firmenname und Nachweise (Vorgaben), Firmenlogo (1.7.0, PNG/SVG, höchstens 512 KB), Word-Vorlagen (Administrator)
async function firmaAnsicht(c) {
  c.innerHTML = `<h2>Firma &amp; Dokumente</h2><p class="mut">Was auf Anlagenschildern, Protokollen und Dokumenten der Firma steht.</p>
    ${firmaVorgabenHtml()}
    <div class="karte" id="logo-karte"><h3>Firmenlogo</h3><p class="mut klein">Steht links in der Kopfleiste aller Dokumente (drei Kacheln: Logo · Titel · Seite n / m). PNG oder SVG, höchstens 512 KB.</p>
      <div id="logo-vorschau" class="mut">Lade …</div><p><input type="file" id="logo-datei" accept="image/png,image/svg+xml,.png,.svg"> <button class="b primaer" data-a="logoHoch">Hochladen</button></p></div>
    ${wortVorlagenHtml()}`;
  wortVorlagenLaden();
  try { const L = (await SP.dateienListe(null, 'vorlage:logo')).liste || [], f = L[L.length - 1]; const v = c.querySelector('#logo-vorschau'); if (!v) return; if (f) { v.innerHTML = `<img alt="Firmenlogo" style="max-height:60px" id="logo-bild"> <small>${esc(f.name)}</small>`; c.querySelector('#logo-bild').src = await SP.dateiUrl(f.id); } else v.textContent = 'Noch kein Logo hinterlegt.'; }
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

/** Rollen kurz erklärt (Mein Konto, Benutzer & Rechte) */
const ROLLEN_TEXT = 'Benutzer: lesen · Techniker: prüfen, Mängel, Einsätze, Anlagen pflegen · Projektleiter: zusätzlich löschen, stornieren, gleichzeitige Änderungen klären · Administrator: alles, auch Benutzer, Listen, Sicherung und Datenübernahme.';
async function konto(c) {
  const { T } = await geraetTeile();
  if (!c.isConnected) return;   // inzwischen neu gezeichnet (Hintergrund-Abgleich): diese Fassung verwerfen
  c.innerHTML = `<h2>Mein Konto</h2><dl class="daten"><dt>Name</dt><dd>${esc(S.benutzer.name)}</dd><dt>Anmeldename</dt><dd>${esc(S.benutzer.login)}</dd><dt>Rolle</dt><dd>${esc(S.benutzer.rolle)}</dd></dl>
    <p class="mut klein">${ROLLEN_TEXT}</p>
    <h3>Passwort ändern</h3><form id="pwf" class="raster karte">${felder([['alt', 'Bisheriges Passwort', 'text', { pflicht: true }], ['neu', 'Neues Passwort (mindestens 8 Zeichen)', 'text', { pflicht: true }], ['neu2', 'Neues Passwort wiederholen', 'text', { pflicht: true }]])}<p class="fehler"></p><button class="b primaer">Ändern</button></form>
    ${T.abmelden}`;
  c.querySelectorAll('#pwf input').forEach(i => { i.type = 'password'; });
  c.querySelector('#pwf').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = e.target.querySelector('.fehler');
    try { pflicht(e.target); if (x.neu !== x.neu2) throw new Error('Die neuen Passwörter stimmen nicht überein.'); const r = await api('passwort', { methode: 'POST', daten: { alt: x.alt, neu: x.neu } }); await SP.sitzungSetzen(r, S.benutzer.login, x.neu); toast('Passwort geändert.'); UI.neuZeichnen(); }
    catch (err) { f.textContent = err.message; }
  });
}

async function benutzer(c) {
  c.innerHTML = '<h2>Benutzer &amp; Rechte</h2><p class="mut">Lade …</p>';
  let x; try { x = await api('benutzer'); } catch (e) { c.innerHTML = `<h2>Benutzer &amp; Rechte</h2><p class="hinweis">${esc(e.message)} – die Benutzerverwaltung braucht eine Verbindung zum Server.</p>`; return; }
  const reg = !!F.vorgaben().registrierung;
  c.innerHTML = `<div class="titelzeile"><h2>Benutzer &amp; Rechte</h2><div class="knopfreihe"><button class="b primaer" data-a="bnNeu">＋ Benutzer</button></div></div>
    <p class="mut">Jede Person bekommt ein Startpasswort und legt beim ersten Anmelden ein eigenes fest. Bitte mindestens zwei Administratoren anlegen. „Rechte“ schränkt ein, welche Kunden, Anlagen und Tätigkeiten jemand sieht. Geräte koppeln: <a href="#/einstellungen/geraete">Geräte &amp; Kopplung</a>.</p>
    <p class="mut klein">${ROLLEN_TEXT}</p>
    ${x.liste.some(b => b.antrag) ? `<div class="karte hinweis"><h3>Offene Registrierungen</h3><table class="liste eng"><tbody>${x.liste.filter(b => b.antrag).map(b => `<tr><td><b>${esc(b.name)}</b> (${esc(b.login)})<br><small class="mut">${de(b.antrag.datum)}${b.antrag.bemerkung ? ' – ' + esc(b.antrag.bemerkung) : ''}</small></td>
      <td><select id="rg-${b.id}" aria-label="Rolle">${F.ROLLEN.map(r => `<option ${r === 'Techniker' ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td><button class="b mini primaer" data-a="rgFrei" data-id="${b.id}">Freigeben</button> <button class="b mini gefahr" data-a="rgAb" data-id="${b.id}">Ablehnen</button></td></tr>`).join('')}</tbody></table></div>` : ''}
    <table class="liste k-benutzer"><thead><tr><th>Name</th><th>Kürzel</th><th>Anmeldename</th><th>Rolle</th><th>Einschränkungen</th><th>Stand</th><th></th></tr></thead><tbody>
    ${x.liste.filter(b => !b.antrag).map(b => `<tr class="${b.aktiv ? '' : 'erledigt'}"><td>${esc(b.name)}</td><td>${esc(b.kuerzel)}</td><td>${esc(b.login)}</td><td>${esc(b.rolle)}</td><td><small>${esc(rechteText(b))}</small></td><td>${b.aktiv ? (b.wechseln ? 'Startpasswort' : 'aktiv') : 'gesperrt'}</td>
    <td><button class="b mini" data-a="bnBearb" data-id="${b.id}" data-w='${esc(JSON.stringify(b))}'>Bearbeiten</button> ${b.rolle !== 'Administrator' ? `<button class="b mini" data-a="bnRechte" data-w='${esc(JSON.stringify(b))}'>Rechte</button>` : ''}</td></tr>`).join('')}</tbody></table>
    <h3>Selbst registrieren</h3><p><label class="check"><input type="checkbox" id="vg-reg" data-c="bnRegistrierung" ${reg ? 'checked' : ''}> Neue Kolleginnen und Kollegen dürfen sich auf der Anmeldeseite selbst registrieren</label> <small class="mut">(der Zugang gilt erst nach Freigabe durch einen Administrator)</small></p>`;
}
A.bnRegistrierung = el => { speichere('einstellung', 'vorgaben', { registrierung: el.checked }); toast(el.checked ? 'Selbst registrieren ist erlaubt.' : 'Selbst registrieren ist abgeschaltet.'); };
/** Geräte & Kopplung (Administrator): Einmal-Code, Anfragen, gekoppelte und angemeldete Geräte, Vorgaben für alle Geräte, Bluetooth */
async function geraeteVerwaltung(c) {
  const v = F.vorgaben();
  c.innerHTML = `<div class="titelzeile"><h2>Geräte &amp; Kopplung</h2><div class="knopfreihe"><button class="b primaer" data-a="bnZugang">Gerät koppeln …</button></div></div>
    <p class="mut">Geräte mit der Android-App (oder geraet.py) arbeiten mit einer eigenen, verschlüsselten Kopie der Daten – auch ohne Verbindung. Jedes Gerät ist an ein Konto gebunden: nur dieses Konto kann sich dort anmelden. Im Browser ist kein Koppeln nötig.</p>
    <h3>Kopplungsanfragen</h3><p class="mut klein">Benutzer fordern einen Code unter Einstellungen › Meine Geräte oder direkt in der App an. Nach der Freigabe holen sie ihn dort einmalig ab.</p><div id="hubanfragen" data-nur-freigabe="1"><p class="mut">Lade …</p></div>
    <h3>Gekoppelte Geräte</h3><p class="mut klein">Das Konto lässt sich hier umstellen – das Gerät übernimmt es beim nächsten Abgleich. „Sperren“ verschließt die Daten des Geräts beim nächsten Kontakt, bis es entsperrt ist; „Daten löschen“ leert es (Verlust, Ausscheiden). Die Sperrfrist je Gerät überschreibt die Vorgabe unten.</p><div id="hubgeraete"><p class="mut">Lade …</p></div>
    <h3>Angemeldete Browser und Geräte</h3><p class="mut klein">Laufende Anmeldungen. „Abmelden“ beendet sie; „Daten löschen“ leert das Gerät beim nächsten Kontakt mit dem Server. Bei Verlust zusätzlich das Passwort des Benutzers ändern.</p><div id="bn-geraete"><p class="mut">Lade …</p></div>
    <h3>Vorgaben für alle Geräte</h3><div class="karte"><div class="raster">
      <label class="feld"><span>Daten auf den Geräten</span><select id="vg-umfang"><option value="alles" ${v.umfang !== 'zugewiesen' ? 'selected' : ''}>Alle freigegebenen Anlagen</option><option value="zugewiesen" ${v.umfang === 'zugewiesen' ? 'selected' : ''}>Zugewiesene Anlagen und Anlagen mit Termin in der Vorschau</option></select><small class="mut">gilt für Techniker und Benutzer, die auf ihrem Gerät nichts anderes gewählt haben</small></label>
      <label class="feld"><span>Termin-Vorschau (Tage)</span><input id="vg-vorschau" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(v.vorschauTage)}"><small class="mut">Anlagen mit Termin in diesem Zeitraum kommen zusätzlich auf das Gerät</small></label>
      <label class="feld"><span>Sperrfrist (Tage, 0 = unbegrenzt)</span><input id="ab-frist" type="number" min="0" max="3650" step="1" inputmode="numeric" value="${esc(hol('vorgaben')?.sperrfristTage ?? 14)}"><small class="mut">so lange bleibt ein gekoppeltes Gerät ohne Kontakt zum Server nutzbar – danach bleiben seine Daten verschlüsselt, bis es den Server wieder erreicht</small></label></div>
      <p class="knopfreihe links"><button class="b primaer" data-a="abFrist">Vorgaben speichern</button></p></div>
    <h3>Abgleich über Bluetooth</h3><p class="mut klein">Für Geräte ohne Netzwerk: Die App verbindet sich über Bluetooth mit diesem Rechner (vorher in Windows bzw. Linux und in Android koppeln). Über Bluetooth gehen von selbst nur Stammdaten und die Änderungen des Geräts; weitere Daten lädt das Gerät je Anlage nach, größere Bilder und PDFs kommen über das Netzwerk.</p><div id="hubbt"><p class="mut">Lade …</p></div>`;
  let konten = []; try { konten = (await api('benutzer')).liste.filter(b => b.aktiv && !b.antrag); } catch (e) { /* ohne Verbindung: die Listen melden es selbst */ }
  hubGeraete(konten); hubAnfragen(); hubBt();
  api('geraete').then(g => { const z = $('#bn-geraete'); if (z) z.innerHTML = geraeteTabelle(g.liste, true); }).catch(e => { const z = $('#bn-geraete'); if (z) z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; });
}
// ---------- Techniker (Liste 14.12.2026, Spec B): Namen aus den Daten, Personen und Konten verwalten und zusammenführen (Administrator)
let PE_LISTE = [], PE_KONTEN = [];
const PE_ARTEN = { anlage: 'Anlagen', termin: 'Termine', auftrag: 'Aufträge', pruefung: 'Prüfungen', buchung: 'Buchungen', einsatz: 'Einsätze' };
const peDaten = () => Object.fromEntries(Object.keys(PE.FELDER).map(a => [a, liste(a)]));
const PE_MAX_ALIASE = 50, PE_MAX_NAME = 80;   // wie die Feldprüfung der Person am Server
const peZaehlText = z => Object.entries(PE_ARTEN).filter(([a]) => z[a]).map(([a, n]) => `${z[a]} ${n}`).join(', ') || '–';
async function technikerAnsicht(c) {
  c.innerHTML = '<h2>Techniker</h2><p class="mut">Lade …</p>';
  let off = '';
  try { PE_KONTEN = (await api('benutzer')).liste.filter(b => !b.antrag); /* auch gesperrte Konten: sonst ginge ihre Zuordnung verloren */ } catch (e) { PE_KONTEN = []; off = `<p class="hinweis">${esc(e.message)} – ohne Verbindung zum Server fehlen die Konten in dieser Liste.</p>`; }
  PE_LISTE = PE.personenListe(liste('person'), PE_KONTEN, PE.namenAusDaten(peDaten())).sort((a, b) => (a.vorschlag || PE.schluessel(a.name)).localeCompare(b.vorschlag || PE.schluessel(b.name), 'de') || a.name.localeCompare(b.name, 'de'));
  c.innerHTML = `<div class="titelzeile"><h2>Techniker</h2><div class="knopfreihe"><button class="b" data-a="peZusammen">Ausgewählte zusammenführen …</button><button class="b primaer" data-a="peNeu">＋ Techniker</button></div></div>
    <p class="mut">Hier stehen alle Namen, die als Techniker in Anlagen, Terminen, Aufträgen, Prüfungen, Buchungen und Einsätzen vorkommen, sowie die Konten. Namen, die vermutlich dieselbe Person sind, tragen eine Marke. Zum Zusammenführen die Zeilen ankreuzen und „Ausgewählte zusammenführen“ wählen: Alle alten Schreibweisen werden in den Datensätzen durch den Namen der Zielperson ersetzt und bleiben als Schreibweisen der Person erhalten.</p>${off}
    <table class="liste k-techniker"><thead><tr><th></th><th>Name</th><th>Kürzel</th><th>Konto</th><th>Status</th><th>Vorkommen</th><th></th></tr></thead><tbody>
    ${PE_LISTE.map((e, i) => `<tr data-i="${i}" class="${e.person && e.person.aktiv === false ? 'erledigt' : ''}"><td><input type="checkbox" data-pe="${i}" aria-label="${esc(e.name)} auswählen"></td>
      <td>${esc(e.name)}${e.vorschlag ? ' <span class="marke gelb" title="Gleicher Name in anderer Schreibweise">vermutlich dieselbe Person</span>' : ''}${e.konto && e.konto.aktiv !== false && !e.konto.antrag && PE.namenMehrdeutig(e.konto, liste('person'), PE_KONTEN) ? ' <span class="marke rot pe-mehrdeutig" title="Ein anderes Konto oder eine Person eines anderen Kontos hat denselben Namen – „nur zugewiesene Anlagen“ erkennt dieses Konto erst über eine zugeordnete Person">⚠ Name mehrdeutig – bitte eine Person zuordnen</span>' : ''}${e.person?.aliase?.length ? `<br><small class="mut">auch: ${esc(e.person.aliase.join(', '))}</small>` : ''}</td>
      <td>${esc(e.person?.kuerzel || e.konto?.kuerzel || '')}</td><td>${e.konto ? esc(e.konto.name) + (e.konto.aktiv === false ? ' (gesperrt)' : '') : e.person?.konto ? '<span class="mut">unbekanntes Konto</span>' : ''}</td><td>${e.person ? (e.person.aktiv === false ? 'inaktiv' : 'aktiv') : e.konto ? 'nur Konto' : 'nur Name in Daten'}</td><td><small>${esc(peZaehlText(e.zaehler))}</small></td>
      <td><button class="b mini" data-a="peBearb" data-i="${i}">Bearbeiten</button>${e.konto ? ` <button class="b mini" data-a="peKonto" data-i="${i}">Konto</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">Noch keine Techniker.</td></tr>'}</tbody></table>`;
}
async function peDialog(e) {
  const p = e?.person, werte = { name: p?.name || e?.name || '', kuerzel: p?.kuerzel || e?.konto?.kuerzel || '', konto: p?.konto || e?.konto?.id || '', aktiv: p ? p.aktiv !== false : true, aliase: p?.aliase || [] };
  const ok = await dialog(e ? 'Techniker bearbeiten' : 'Techniker anlegen', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true }], ['kuerzel', 'Kürzel', 'text'],
    ['konto', 'Konto', 'wahl', { werte: [...PE_KONTEN.map(b => [b.id, `${b.name} (${b.login})${b.aktiv === false ? ' (gesperrt)' : ''}`]), ...(werte.konto && !PE_KONTEN.some(b => b.id === werte.konto) ? [[werte.konto, 'unbekanntes Konto']] : [])] }], ['aktiv', 'Aktiv (in Auswahllisten anbieten)', 'check'], ['aliase', 'Weitere Schreibweisen', 'mehrfach', { max: 80, platz: 'z. B. MÜLLER HANS' }]], werte)}</div>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d); if (x.name.length > 80) throw new Error('Der Name ist zu lang (höchstens 80 Zeichen).');
      if (x.kuerzel.length > 20) throw new Error('Das Kürzel ist zu lang (höchstens 20 Zeichen).');
      const alt = werte.name.trim(), aliase = [...new Set([...x.aliase, ...(p && alt && alt !== x.name ? [alt] : [])])].filter(n => n !== x.name);
      if (aliase.length > PE_MAX_ALIASE) throw new Error(`Zu viele Schreibweisen (${aliase.length}, höchstens ${PE_MAX_ALIASE}). Bitte nicht mehr benötigte entfernen.`);
      speichere('person', p?.id, { name: x.name, kuerzel: x.kuerzel, konto: x.konto || null, aktiv: x.aktiv, aliase });
    } });
  if (ok) { toast('Gespeichert.'); UI.neuZeichnen(); }
}
A.peNeu = () => peDialog(null);
A.peBearb = el => peDialog(PE_LISTE[+el.dataset.i]);
A.peKonto = el => { const e = PE_LISTE[+el.dataset.i]; if (e?.konto) bnDialog(e.konto); };
A.peZusammen = async () => {
  const E = $$('[data-pe]:checked').map(c => PE_LISTE[+c.dataset.pe]).filter(Boolean);
  if (E.length < 2) { toast('Bitte mindestens zwei Zeilen ankreuzen.', 'fehler'); return; }
  const kontoVon = e => e.konto?.id || e.person?.konto || null;
  if (new Set(E.map(kontoVon).filter(Boolean)).size > 1) { toast('Zwei Konten sind zwei Personen – erst eines lösen.', 'fehler'); return; }
  const mitKonto = E.findIndex(kontoVon);   // ein Konto unter den Zeilen: seine Zeile ist als Ziel vorgewählt
  let ziel = null;
  const ok = await dialog('Techniker zusammenführen', `<p>Welcher Name bleibt bestehen? Die anderen Schreibweisen werden in allen Datensätzen durch ihn ersetzt.</p><div class="raster">${felder([['ziel', 'Zielperson', 'wahl', { werte: E.map((e, i) => [String(i), e.name]), pflicht: true }]], { ziel: String(Math.max(mitKonto, 0)) })}</div>`, {
    okText: 'Weiter', beiOk: d => { pflicht(d); ziel = E[+lesen(d).ziel]; } });
  if (!ok || !ziel) return;
  if (mitKonto >= 0 && ziel !== E[mitKonto] && !await frage('Anderer Name als das Konto', `„${E[mitKonto].name}“ gehört zu einem Konto. Geräte mit „nur zugewiesene Anlagen“ erkennen das Konto über seinen Namen und die Aliase der ihm zugeordneten Person. Die zusammengeführte Person „${ziel.name}“ wird dem Konto zugeordnet; alle alten Schreibweisen bleiben als Aliase erhalten – die Anlagen bleiben dem Konto also zugeordnet. Trotzdem „${ziel.name}“ als Namen verwenden?`, 'Weiter')) return;
  const namen = e => [e.name, ...(e.person?.aliase || [])].map(n => String(n).trim()).filter(Boolean);
  const alte = [...new Set(E.flatMap(namen))], zielName = ziel.person?.name || ziel.name;
  const aliase = [...new Set([...(ziel.person?.aliase || []), ...alte])].filter(n => n !== zielName);
  if (aliase.length > PE_MAX_ALIASE) { toast(`Zu viele Schreibweisen (${aliase.length}, höchstens ${PE_MAX_ALIASE}) – bitte zuerst nicht mehr benötigte Schreibweisen an den Personen entfernen.`, 'fehler'); return; }
  const lang = aliase.find(n => n.length > PE_MAX_NAME);
  if (lang) { toast(`Die Schreibweise „${lang.slice(0, 40)}…“ ist zu lang (höchstens ${PE_MAX_NAME} Zeichen) – bitte zuerst im Datensatz kürzen.`, 'fehler'); return; }
  const v0 = PE.zusammenfuehrenVorschau(ziel.name, alte, peDaten());
  const zahl = n => n === 1 ? '1 Datensatz wird' : n + ' Datensätze werden';
  const fest = n => n ? ` ${n === 1 ? '1 abgeschlossenes Protokoll bleibt' : n + ' abgeschlossene Protokolle bleiben'} unverändert (die alte Schreibweise bleibt als Alias zugeordnet).` : '';
  if (!await frage('Zusammenführen', `${zahl(v0.plan.length)} geändert: Alle Schreibweisen (${alte.filter(n => n !== ziel.name).join(', ')}) werden zu „${ziel.name}“.${fest(v0.gesperrt)} Fortfahren?`, 'Zusammenführen')) return;
  const kontoId = E.map(kontoVon).find(Boolean) || null;
  // Plan erst jetzt berechnen: während der Rückfragen kann ein Abgleich Datensätze geändert haben (z. B. ein Protokoll abgeschlossen)
  const { plan, gesperrt } = PE.zusammenfuehrenVorschau(ziel.name, alte, peDaten());
  SP.stapel(() => {
    const zid = speichere('person', ziel.person?.id, { name: zielName, aliase, ...(ziel.person ? {} : { aktiv: true }), ...(kontoId ? { konto: kontoId } : {}) });
    for (const q of E) if (q !== ziel && q.person) speichere('person', q.person.id, { zusammengefuehrt: zid });
    for (const pl of plan) speichere(pl.art, pl.id, pl.felder);
  });
  toast(`Zusammengeführt: ${plan.length} Datensätze geändert.${gesperrt ? ` ${gesperrt} abgeschlossene Protokolle unverändert.` : ''}`); UI.neuZeichnen();
};
/** Kopplungsanfragen: eigene Anfrage (anfordern, Code einmal abholen); Administrator und Projektleiter geben frei oder lehnen ab */
async function hubAnfragen() {
  const z = $('#hubanfragen'); if (!z) return;
  let r; try { r = await api('kopplung/anfragen'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  const eigen = r.liste.find(a => a.eigen && ['offen', 'frei'].includes(a.status)), offen = r.darf ? r.liste.filter(a => a.status === 'offen') : [], zuletzt = r.liste.find(a => a.eigen && a.status === 'abgelehnt');
  z.innerHTML = `${r.darf ? (offen.length ? `<table class="liste eng" id="ka-offen"><thead><tr><th>Angefordert</th><th>Konto</th><th>Gerät</th><th>Bemerkung</th><th></th></tr></thead><tbody>${offen.map(a => `<tr><td>${de(a.zeit)}</td><td>${esc(a.benutzer_name || '?')}</td><td>${esc(a.geraet || '')}</td><td><small>${esc(a.bemerkung || '')}</small></td>
    <td class="aktionen"><button class="b mini primaer" data-a="kcTun" data-id="${esc(a.id)}" data-w="frei">Freigeben</button> <button class="b mini" data-a="kcTun" data-id="${esc(a.id)}" data-w="ablehnen">Ablehnen</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut">Keine offenen Anfragen.</p>') : ''}
    ${z.dataset.nurFreigabe ? '' : `<p id="ka-eigen">${eigen ? (eigen.status === 'frei' ? `Deine Anfrage wurde von ${esc(eigen.von || '')} freigegeben. <button class="b primaer" data-a="kcAbholen" data-id="${esc(eigen.id)}">Code anzeigen (einmalig)</button>`
    : `Deine Anfrage vom ${de(eigen.zeit)}${eigen.geraet ? ' für „' + esc(eigen.geraet) + '“' : ''} wartet auf die Freigabe durch Administrator oder Projektleiter. <button class="b mini" data-a="kcTun" data-id="${esc(eigen.id)}" data-w="zurueck">Zurückziehen</button>`)
    : `${zuletzt ? `<span class="mut">Deine letzte Anfrage wurde abgelehnt (${esc(zuletzt.von || '')}). </span>` : ''}<button class="b" data-a="kcNeu">Kopplungscode für die App anfordern …</button>`}</p>`}`;
}
A.kcNeu = async () => {
  const w = await dialog('Kopplungscode anfordern', `<p class="mut">Für die Android-App auf deinem Gerät. Administrator oder Projektleiter geben die Anfrage frei (als Administrator bekommst du den Code sofort); danach holst du hier einmalig den Einmal-Code ab (15 Minuten gültig) und gibst ihn in der App ein.</p>
    <div class="raster">${felder([['name', 'Welches Gerät?', 'text', { platz: 'z. B. Diensthandy' }], ['bemerkung', 'Bemerkung', 'text']])}</div>`, { okText: 'Anfordern', beiOk: d => lesen(d.querySelector('form')) });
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
/** Eigene gekoppelte Geräte (Einstellungen › Meine Geräte): sperren und entsperren darf jedes Konto selbst */
async function meineHub() {
  const z = $('#meinehub'); if (!z) return;
  let r; try { r = await api('kopplung/geraete'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  const L = r.liste.filter(g => g.benutzer === S.benutzer?.id);
  z.innerHTML = L.length ? `<table class="liste eng"><thead><tr><th>Gerät</th><th>Gekoppelt seit</th><th>Letzter Abgleich</th><th>Stand</th><th></th></tr></thead><tbody>${L.map(g => `<tr><td>${esc(g.name || 'Gerät')}</td><td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td>
    <td>${hubStand(g)}</td>
    <td class="aktionen">${g.loeschen ? '' : g.gesperrt ? '<small class="mut">Entsperren nur durch den Administrator</small>' : `<button class="b mini ${g.gesperrt_selbst ? '' : 'gefahr'}" data-a="hubSperren" data-id="${esc(g.id)}" data-an="${g.gesperrt_selbst ? '' : '1'}">${g.gesperrt_selbst ? 'Entsperren' : 'Sperren'}</button>`}</td></tr>`).join('')}</tbody></table>
    <p class="mut klein">Gerät verloren oder verlegt? „Sperren“ verschließt seine Daten beim nächsten Kontakt mit dem Server; ohne Kontakt greift die Sperrfrist (${r.sperrfrist ? r.sperrfrist + ' Tage' : 'nicht begrenzt'}). Bitte zusätzlich das Passwort ändern und den Administrator verständigen.</p>` : '<p class="mut">Mit deinem Konto ist noch kein Gerät gekoppelt.</p>';
}
async function hubGeraete(konten) {
  const z = $('#hubgeraete'); if (!z) return;
  let r; try { r = await api('kopplung/geraete'); } catch (e) { z.innerHTML = `<p class="mut">${esc(e.message)}</p>`; return; }
  if (!r.admin) return;
  hubKonten = konten || hubKonten;
  z.innerHTML = r.liste.length ? `<table class="liste eng"><thead><tr><th>Gerät</th><th>Gebunden an</th><th>Gekoppelt seit</th><th>Letzter Abgleich</th><th>Sperrfrist (Tage)</th><th>Stand</th><th></th></tr></thead><tbody>${r.liste.map(g => `<tr data-hub="${esc(g.id)}"><td>${esc(g.name || 'Gerät')}</td>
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
const hubTun = async (id, daten, methode = 'PUT') => { try { await api('kopplung/geraete/' + encodeURIComponent(id), { methode, daten }); } catch (e) { toast(e.message, 'fehler'); } hubGeraete(); meineHub(); };
A.hubFrist = el => { const n = parseInt(el.value, 10); hubTun(el.dataset.id, { frist: el.value.trim() === '' || !(n >= 0) ? null : n }); };
A.hubBenutzer = async el => { const n = el.selectedOptions[0]?.textContent || ''; if (!await frage('Gerät zuordnen', `Dieses Gerät an das Konto von ${n} binden? Beim nächsten Kontakt gibt das Gerät zuerst die offenen Änderungen des bisherigen Kontos ab (unter dessen Namen), dann wird es umgebunden und geleert. ${n} meldet sich danach mit Verbindung zum Server an; das Gerät lädt die Daten, die für ${n} freigegeben sind.`, 'Zuordnen')) return hubGeraete(); hubTun(el.dataset.id, { benutzer: el.value }); };
A.hubSperren = async el => { await hubTun(el.dataset.id, { gesperrt: !!el.dataset.an }); if (el.dataset.an) toast('Gesperrt. Das Gerät verschließt seine Daten beim nächsten Kontakt mit dem Server – ohne Kontakt spätestens nach Ablauf der Sperrfrist.'); };
A.hubLoeschen = async el => { if (el.dataset.an && !await frage('Daten auf dem Gerät löschen', 'Das Gerät löscht beim nächsten Kontakt mit dem Server alle Daten und Konten und muss danach neu gekoppelt werden. Was dort noch nicht abgeglichen ist, geht verloren. Zusätzlich das Passwort des Kontos ändern.', 'Löschen lassen')) return; hubTun(el.dataset.id, { loeschen: !!el.dataset.an }); };
A.hubWeg = async el => { if (await frage('Kopplung aufheben', 'Das Gerät kann danach nicht mehr abgleichen. Die Daten bleiben bis zum Ablauf der Offline-Frist auf dem Gerät nutzbar – zum Entfernen vorher „Daten löschen“ wählen und den nächsten Kontakt abwarten.', 'Aufheben')) hubTun(el.dataset.id, undefined, 'DELETE'); };
const vorschlag = () => { const z = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(12)); return [...r].map(n => z[n % z.length]).join(''); };
async function bnDialog(b) {
  let gelesen = {};
  const ok = await dialog(b ? 'Benutzer bearbeiten' : 'Benutzer anlegen', `<div class="raster">${felder([['name', 'Vollständiger Name', 'text', { pflicht: true }], ['kuerzel', 'Kürzel', 'text'], ...(b ? [] : [['login', 'Anmeldename', 'text', { pflicht: true }]]),
    ['rolle', 'Rolle', 'wahl', { werte: F.ROLLEN, pflicht: true }], ...(b ? [['aktiv', 'Aktiv (darf sich anmelden)', 'check']] : []), ['passwort', b ? 'Neues Startpasswort (leer = unverändert)' : 'Startpasswort', 'text', { pflicht: !b, std: b ? '' : vorschlag() }]], b || { rolle: 'Techniker' })}</div>
    <p class="mut klein">Das Startpasswort bitte persönlich weitergeben. Es gilt nur bis zur ersten Anmeldung.</p>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d); gelesen = x;
      if (b) return api('benutzer/' + b.id, { methode: 'PUT', daten: x });
      try { await api('benutzer', { methode: 'POST', daten: { ...x, trotzdem: !!d._dp } }); }
      catch (e) { if (e.extra?.doppelt) { d._dp = true; throw new Error('Eine Person mit diesem Namen gibt es schon. Ist es eine andere Person, noch einmal auf „Speichern“ klicken.'); } throw e; }
    }
  });
  if (ok) {
    let gk = 0; if (b && b.aktiv && gelesen.aktiv === false) try { gk = (await api('kopplung/geraete')).liste.filter(g => g.benutzer === b.id).length; } catch (e) { /* nur Hinweis */ }
    toast(gk ? `Gespeichert. ${gk} gekoppelte${gk === 1 ? 's Gerät' : ' Geräte'} dieses Kontos ${gk === 1 ? 'verschließt' : 'verschließen'} die Daten beim nächsten Kontakt mit dem Server – ohne Kontakt spätestens nach Ablauf der Sperrfrist.` : 'Gespeichert.');
    UI.neuZeichnen();
  }
}
function rechteText(b) {
  const r = b.rechte || {}, t = [];
  if (b.rolle === 'Administrator') return 'keine (Administrator)';
  if (r.zugewiesen) t.push('nur zugewiesene Anlagen');
  if (r.kunden?.length) t.push(`${r.kunden.length} Kunde(n)`); if (r.anlagen?.length) t.push(`${r.anlagen.length} Anlage(n)`);
  if (r.typen?.length) t.push('Typen: ' + r.typen.join(', ')); if (r.hersteller?.length) t.push('Hersteller: ' + r.hersteller.join(', '));
  if (Array.isArray(r.taetig)) t.push(`${taetigListe(r).length} von ${Object.keys(F.TAETIGKEITEN).length} Tätigkeiten`);
  if (r.taetigHer && Object.keys(r.taetigHer).length) t.push(`eigene Tätigkeiten für ${Object.keys(r.taetigHer).map(k => k.replace('|', ' ')).join(', ')}`);
  return t.join(' · ') || 'keine';
}
/** Tätigkeiten eines Benutzers als Liste der heutigen Schlüssel (Rechte aus Version 1.3 kannten nur „Einsätze“ gesamt) */
function taetigListe(r) {
  if (!Array.isArray(r.taetig)) return Object.keys(F.TAETIGKEITEN);
  if (r.taetigV) return r.taetig.filter(t => t in F.TAETIGKEITEN);
  const alt = r.taetig, neu = alt.filter(t => t in F.TAETIGKEITEN);
  if (alt.includes('einsaetze')) neu.push('instandsetzung', 'errichtung', 'abnahme', 'uebergabe');
  if (alt.includes('wartung') || alt.includes('einsaetze')) neu.push('revision');
  neu.push('mail'); return [...new Set(neu)];
}
const herZeile = (k, tl, H) => { const [h, m = ''] = String(k).split('|');
  return `<tr class="herregel"><td><input list="rc-herl" data-hr="h" value="${esc(h)}" placeholder="Hersteller" aria-label="Hersteller"></td><td><input data-hr="m" value="${esc(m)}" placeholder="alle Fabrikate" aria-label="Fabrikat (Typ der Zentrale)"></td>
    <td>${Object.entries(F.TAETIGKEITEN).map(([t, n]) => `<label class="check klein"><input type="checkbox" data-hr="t" value="${t}" ${tl.includes(t) ? 'checked' : ''}> ${esc(n)}</label>`).join(' ')}</td><td><button type="button" class="b mini" data-herweg aria-label="Regel entfernen">×</button></td></tr>`; };
document.addEventListener('click', e => {
  if (e.target.id === 'rc-herneu') $('#rc-her tbody').insertAdjacentHTML('beforeend', herZeile('', [], []));
  if (e.target.matches?.('[data-herweg]')) e.target.closest('tr').remove();
});
/** Gerät koppeln: Einmal-Code für ein Konto erzeugen und als QR-Code (Adresse des Servers + Code) anzeigen. Der Code gilt einmal und 15 Minuten. */
A.bnZugang = async () => {
  let z, B; try { z = await zugang(); B = (await api('benutzer')).liste.filter(b => b.aktiv && !b.antrag); } catch (e) { toast(e.message, 'fehler'); return; }
  await dialog('Gerät koppeln', `<p>Für die Android-App (oder geraet.py auf einem Laptop): Das Gerät erhält eine eigene Kopie der Daten und arbeitet damit auch ohne Verbindung. Der Code bindet es an das gewählte Konto –
    nur dieses Konto kann sich dort anmelden. Er gilt <b>einmal</b> und <b>15 Minuten</b>. Im Browser ist kein Koppeln nötig: dort einfach anmelden.</p>
    <div class="raster"><label class="feld"><span>Konto für das Gerät</span><select id="kp-b">${B.map(b => `<option value="${esc(b.id)}">${esc(b.name)} (${esc(b.rolle)})</option>`).join('')}</select></label>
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
A.bnRechte = async el => {
  const b = JSON.parse(el.dataset.w), r = b.rechte || {}, K = liste('kunde', F.kundeAktiv).sort((x, y) => x.name.localeCompare(y.name, 'de')), An = F.anlagen(), H = [...new Set(F.anlagen().map(a => a.hersteller).filter(Boolean))].sort();
  const mehr = (id, werte, gew) => `<select multiple size="6" id="${id}" class="voll">${werte.map(([v, t]) => `<option value="${esc(v)}" ${(gew || []).includes(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const ok = await dialog(`Rechte: ${b.name}`, `<p class="mut">Wie im Service Assistant: Leere Auswahl = keine Einschränkung. Eine Anlage ist sichtbar, wenn ihr Kunde oder sie selbst freigegeben ist (oder beides leer) und Anlagentyp bzw. Hersteller passen.
    Nicht freigegebene Daten kommen gar nicht erst auf das Gerät. Mehrfachauswahl mit Strg bzw. Umschalt.</p>
    <label class="check"><input type="checkbox" id="rc-zug" ${r.zugewiesen ? 'checked' : ''}> Nur Anlagen, bei denen ${esc(b.name)} zuständiger Techniker ist (dazu Anlagen mit eigenem Termin in den nächsten Tagen)</label>
    <div class="raster"><label class="feld"><span>Kunden</span>${mehr('rc-k', K.map(k => [k.id, `${k.name} (${k.nr || ''})`]), r.kunden)}</label><label class="feld"><span>Einzelne Anlagen</span>${mehr('rc-a', An.map(a => [a.id, F.anlageTitel(a)]), r.anlagen)}</label>
    <label class="feld"><span>Anlagentypen</span>${mehr('rc-t', Object.entries(F.KAT.typen).map(([k, t]) => [k, t.name]), r.typen)}</label><label class="feld"><span>Hersteller</span>${mehr('rc-h', H.map(h => [h, h]), r.hersteller)}</label></div>
    <fieldset class="feld breit"><legend>Tätigkeiten</legend><label class="check"><input type="checkbox" id="rc-alle" ${Array.isArray(r.taetig) ? '' : 'checked'}> alle Tätigkeiten der Rolle</label><br>
    ${Object.entries(F.TAETIGKEITEN).map(([k, t]) => `<label class="check"><input type="checkbox" data-rct="${k}" ${taetigListe(r).includes(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}</fieldset>
    <fieldset class="feld breit"><legend>Abweichende Tätigkeiten je Hersteller und Fabrikat</legend><p class="mut klein">Für Anlagen dieses Herstellers (und Fabrikats, wenn angegeben) gilt statt der Liste oben nur, was hier angekreuzt ist. Das genauere Fabrikat geht vor dem Hersteller.</p>
    <table class="liste eng" id="rc-her"><thead><tr><th>Hersteller</th><th>Fabrikat</th><th>Erlaubte Tätigkeiten</th><th></th></tr></thead><tbody>${Object.entries(r.taetigHer || {}).map(([k, tl]) => herZeile(k, tl, H)).join('')}</tbody></table>
    <fieldset class="feld breit" id="rc-dok"><legend>Dokumente</legend><label class="check"><input type="checkbox" id="rc-dokalle" ${Array.isArray(r.dok) ? '' : 'checked'}> Vorgabe der Rolle</label><br>
    ${Object.entries(F.DOK_RECHT_NAMEN).map(([k, t]) => `<label class="check"><input type="checkbox" data-rcd="${k}" ${(Array.isArray(r.dok) ? r.dok.includes(k) : F.ROLLEN.indexOf(b.rolle) >= (F.DOK_RECHTE[k] ?? 3)) ? 'checked' : ''}> ${esc(t)}</label>`).join('<br>')}
    <p class="mut klein">Der Ersteller eines Dokuments darf dessen Siegel immer aufheben; Administratoren dürfen alles.</p></fieldset>
    <datalist id="rc-herl">${[...new Set([...H, ...F.herstellerListe()])].map(h => `<option value="${esc(h)}">`).join('')}</datalist><button type="button" class="b klein" id="rc-herneu">＋ Regel</button></fieldset>`, {
    breit: true, beiOk: async d => {
      const sel = id => [...$('#' + id, d).selectedOptions].map(o => o.value);
      const rechte = { kunden: sel('rc-k'), anlagen: sel('rc-a'), typen: sel('rc-t'), hersteller: sel('rc-h'), zugewiesen: $('#rc-zug', d).checked, ...($('#rc-alle', d).checked ? {} : { taetig: [...d.querySelectorAll('[data-rct]:checked')].map(c => c.dataset.rct), taetigV: 2 }) };
      const her = {};
      for (const tr of d.querySelectorAll('#rc-her tbody tr')) { const h = tr.querySelector('[data-hr="h"]').value.trim(), m = tr.querySelector('[data-hr="m"]').value.trim(); if (!h) continue; her[m ? `${h}|${m}` : h] = [...tr.querySelectorAll('[data-hr="t"]:checked')].map(c => c.value); }
      if (Object.keys(her).length) rechte.taetigHer = her;
      if (!$('#rc-dokalle', d).checked) rechte.dok = [...d.querySelectorAll('[data-rcd]:checked')].map(c => c.dataset.rcd);   // 16.12.2026 (2.6, 7)
      return api('benutzer/' + b.id, { methode: 'PUT', daten: { rechte } });
    }
  });
  if (ok) { toast('Rechte gespeichert. Sie gelten ab dem nächsten Abgleich des Geräts.'); UI.neuZeichnen(); }
};
A.rgFrei = async el => { try { await api('benutzer/' + el.dataset.id, { methode: 'PUT', daten: { aktiv: true, rolle: $('#rg-' + el.dataset.id).value, antrag: null } }); toast('Freigegeben.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.rgAb = async el => { if (!await frage('Registrierung ablehnen', 'Den Antrag löschen?', 'Ablehnen')) return; try { await api('benutzer/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.bnNeu = () => bnDialog(null);
A.bnBearb = el => bnDialog(JSON.parse(el.dataset.w));

// ---------- Auswahllisten in der Form des Service Assistant (Administrator › Anlagen, Akkus): links die Hersteller bzw. Listen, rechts die
// Typen bzw. Einträge, darunter Neu / Umbenennen / Entfernen; geändert wird eine Arbeitskopie, übernommen mit „Liste speichern“.
const LISTEN_NAMEN = { art: 'Wartungsarten', punkt: 'Prüfergebnisse (Prüfpunkte, Steuergruppen, Geräte)', zustand: 'Anlagenzustände', frist: 'Austauschfristen Melder (Jahre)',
  din: 'Überbrückungszeiten BMA (h)', emaDin: 'Überbrückungszeiten EMA (h)', faktor: 'Bemessungsfaktor (erster Eintrag = Vorbelegung)',
  auftragstatus: 'Auftragsstatus (letzter Eintrag = erledigt)', vertrag: 'Vertragsarten', terminzweck: 'Terminzwecke', zone: 'Fahrzonen',
  kundenrolle: 'Kundenrollen (Vorschläge; Rolle ist frei eingebbar)', emaAlarm: 'EMA Alarmtypen', emaMelder: 'EMA Meldertypen', kabel: 'Kabeltypen (Blockschaltbild)' };
/** Themen der Auswahllisten (Seite „Auswahllisten“, Neuordnung 20.12.2026) */
const LISTEN_GRUPPEN = [['Prüfung und Wartung', ['art', 'punkt', 'zustand', 'frist']], ['Energieversorgung', ['din', 'emaDin', 'faktor']], ['Aufträge und Termine', ['auftragstatus', 'vertrag', 'terminzweck', 'zone']],
  ['Kunden', ['kundenrolle']], ['Einbruchmeldeanlagen', ['emaAlarm', 'emaMelder']], ['Blockschaltbild', ['kabel']]];
const HGRUPPEN = { hersteller: 'Brandmeldeanlagen', emaHersteller: 'Einbruchmeldeanlagen', ueHersteller: 'Übertragungseinrichtungen' };
let LE = null;
addEventListener('hashchange', () => { LE = null; });
function leStart() {
  const L = { kabel: kabelListe(), ...F.listen() };   // Kabeltypen: Vorgabe aus dem Blockschaltbild, bis eine eigene Liste gespeichert ist
  LE = { h: Object.fromEntries(Object.keys(HGRUPPEN).map(k => [k, (L[k] || []).map(([n, t]) => ({ n, t: [...(t || [])] }))])), ak: F.akkuListe(), l: Object.fromEntries(Object.keys(LISTEN_NAMEN).map(k => [k, [...(L[k] || [])]])),
    gruppe: 'hersteller', hs: 0, as: 0, ls: 'art', m: {}, sy: PL.symbolOrdnung(F.MELDERTYPEN, hol('listen')?.symbole || null), sg: 0, ss: 0 };
}
const leBenutzt = n => LE.gruppe === 'hersteller' ? F.anlagen(a => klein(a.hersteller) === klein(n) && a.typ !== 'EMA').length : LE.gruppe === 'emaHersteller' ? F.anlagen(a => klein(a.hersteller) === klein(n) && a.typ === 'EMA').length : 0;
function listen(c, teil = LE?.teil || 'listen') {
  if (!LE) leStart();
  LE.teil = teil;
  const H = LE.h[LE.gruppe]; LE.hs = Math.max(0, Math.min(LE.hs, H.length - 1)); const x = H[LE.hs];
  LE.as = Math.max(0, Math.min(LE.as, LE.ak.length - 1)); const y = LE.ak[LE.as], E = LE.l[LE.ls];
  LE.sg = Math.max(0, Math.min(LE.sg, LE.sy.length - 1)); const SG = LE.sy[LE.sg], SW = SG ? SG.werte : []; LE.ss = Math.max(0, Math.min(LE.ss, SW.length - 1)); const sym = SW[LE.ss];
  const knopf = (akt, w, text, an = true) => `<button type="button" class="b mini" data-a="${akt}" data-w="${w}" ${an ? '' : 'disabled'}>${text}</button>`;
  const fuss = k => `<p class="knopfreihe links"><button class="b primaer" data-a="leSpeichern" data-k="${k}">Liste speichern</button> <span class="mut" id="le-m-${k}">${esc(LE.m[k] || '')}</span></p>`;
  const K = {
    h: `<div class="karte" id="le-h"><h3>Anlagen: Hersteller und Typen</h3><p class="mut klein">Auswahl „Hersteller“ und „Typ“ bei den Anlagen. (n) = Anzahl Anlagen. Vorhandene Anlagen bleiben unverändert.
      <select data-c="leGruppe" aria-label="Art der Anlagen">${Object.entries(HGRUPPEN).map(([k, n]) => `<option value="${k}" ${k === LE.gruppe ? 'selected' : ''}>${n}</option>`).join('')}</select></p>
      <div class="hed"><div><label for="le-hh">Hersteller</label><select id="le-hh" size="8" data-c="leWahl" data-w="hs">${H.map((h, i) => `<option value="${i}" ${i === LE.hs ? 'selected' : ''}>${esc(h.n)}${leBenutzt(h.n) ? ` (${leBenutzt(h.n)})` : ''}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leH', 'neu', 'Neu')}${knopf('leH', 'um', 'Umbenennen', !!x)}${knopf('leH', 'weg', 'Entfernen', !!x)}</p></div>
      <div><label for="le-ht">Typen${x ? ' von ' + esc(x.n) : ''}</label><select id="le-ht" size="8">${(x ? x.t : []).map((t, i) => `<option value="${i}">${esc(t)}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leH', 'tneu', 'Neu', !!x)}${knopf('leH', 'tum', 'Umbenennen', !!(x && x.t.length))}${knopf('leH', 'tweg', 'Entfernen', !!(x && x.t.length))}</p></div></div>${fuss('h')}</div>`,
    a: `<div class="karte" id="le-a"><h3>Akkus: Hersteller und Typen</h3><p class="mut klein">Auswahl bei den Akkus eines Netzteils. Kapazität je Akku in Ah – der gewählte Typ trägt sie beim Netzteil ein.</p>
      <div class="hed"><div><label for="le-ah">Hersteller</label><select id="le-ah" size="7" data-c="leWahl" data-w="as">${LE.ak.map((h, i) => `<option value="${i}" ${i === LE.as ? 'selected' : ''}>${esc(h.n)}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leA', 'neu', 'Neu')}${knopf('leA', 'um', 'Umbenennen', !!y)}${knopf('leA', 'weg', 'Entfernen', !!y)}</p></div>
      <div><label for="le-at">Typen${y ? ' von ' + esc(y.n) : ''}</label><select id="le-at" size="7">${(y ? y.t : []).map((t, i) => `<option value="${i}">${esc(t.t)}${t.kap ? ' – ' + esc(String(t.kap).replace('.', ',')) + ' Ah' : ''}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leA', 'tneu', 'Neu', !!y)}${knopf('leA', 'tum', 'Ändern', !!(y && y.t.length))}${knopf('leA', 'tweg', 'Entfernen', !!(y && y.t.length))}</p></div></div>${fuss('a')}</div>`,
    l: `<div class="karte" id="le-l"><h3>Listen nach Thema</h3><p class="mut klein">Links die Liste wählen, rechts ihre Einträge bearbeiten. Die Reihenfolge gilt in den Auswahlfeldern. Die Prüfergebnisse „Defekt“, „Eingeschränkt funktionsfähig“ und „Austausch erforderlich“ legen Mängel an und sollten erhalten bleiben.</p>
      <div class="hed"><div><label for="le-ll">Liste</label><select id="le-ll" size="12" data-c="leWahl" data-w="ls">${LISTEN_GRUPPEN.map(([g, K]) => `<optgroup label="${esc(g)}">${K.map(k => `<option value="${k}" ${k === LE.ls ? 'selected' : ''}>${esc(LISTEN_NAMEN[k])} (${LE.l[k].length})</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div><label for="le-le">Einträge</label><select id="le-le" size="8">${E.map((t, i) => `<option value="${i}">${esc(t)}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leL', 'neu', 'Neu')}${knopf('leL', 'um', 'Umbenennen', !!E.length)}${knopf('leL', 'weg', 'Entfernen', !!E.length)}${knopf('leL', 'auf', '▲', E.length > 1)}${knopf('leL', 'ab', '▼', E.length > 1)}</p></div></div>${fuss('l')}</div>`,
    s: `<div class="karte" id="le-s"><h3>Symbole in Plänen und Blockschaltbild</h3><p class="mut klein">Gruppen und Reihenfolge der Symbole in den Auswahllisten und im Fenster „Symbol wählen“. Ausgeblendete Symbole werden nicht mehr angeboten; wo sie schon verwendet sind, bleiben sie stehen. In der Vorgabe sind BHE-Symbole ausgeblendet, die dasselbe Zeichen wie ein Meldertyp tragen (z. B. RMO = ORM).</p>
      <div class="hed"><div><label for="le-sg">Gruppen</label><select id="le-sg" size="9" data-c="leWahl" data-w="sg">${LE.sy.map((g, i) => `<option value="${i}" ${i === LE.sg ? 'selected' : ''}>${esc(g.name)} (${g.werte.filter(w => !w[2]).length}${g.werte.some(w => w[2]) ? ' + ' + g.werte.filter(w => w[2]).length + ' ausgeblendet' : ''})</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leS', 'gneu', 'Neu')}${knopf('leS', 'gum', 'Umbenennen', !!SG)}${knopf('leS', 'gweg', 'Entfernen', !!SG && !SW.length)}${knopf('leS', 'gauf', '▲', LE.sy.length > 1)}${knopf('leS', 'gab', '▼', LE.sy.length > 1)}</p></div>
      <div><label for="le-ss">Symbole${SG ? ' in „' + esc(SG.name) + '“' : ''}</label><select id="le-ss" size="9" data-c="leWahl" data-w="ss">${SW.map(([k, t, aus], i) => `<option value="${i}" ${i === LE.ss ? 'selected' : ''}>${esc(k)} – ${esc(t)}${aus ? ' (ausgeblendet)' : ''}</option>`).join('')}</select>
        <p class="knopfreihe links">${knopf('leS', 'auf', '▲', SW.length > 1)}${knopf('leS', 'ab', '▼', SW.length > 1)}${knopf('leS', 'nach', 'In andere Gruppe …', !!sym && LE.sy.length > 1)}${knopf('leS', 'aus', sym?.[2] ? 'Einblenden' : 'Ausblenden', !!sym)}</p></div>
      <div class="le-symbild" id="le-symbild">${sym ? `<svg viewBox="0 0 24 24" width="72" height="72" aria-hidden="true">${PL.symbolFuer(sym[0])}</svg><b>${esc(sym[0])}</b><small>${esc(sym[1])}</small>` : ''}</div></div>
      <p class="knopfreihe links"><button class="b primaer" data-a="leSymSpeichern">Symbole speichern</button><button class="b" data-a="leSymVorgabe">Vorgabe wiederherstellen</button> <span class="mut" id="le-m-s">${esc(LE.m.s || '')}</span></p></div>` };
  c.innerHTML = { hersteller: `<h2>Hersteller &amp; Typen</h2><p class="mut">Was in den Feldern „Hersteller“ und „Typ“ zur Auswahl steht – bei Anlagen, Akkus und Geräten.</p>${K.h}${K.a}${leGtKarte()}`,
    listen: `<h2>Auswahllisten</h2><p class="mut">Vorschläge in den Auswahlfeldern des Programms, nach Thema geordnet. Hersteller und Typen stehen unter <a href="#/einstellungen/hersteller">Hersteller &amp; Typen</a>.</p>${K.l}`,
    symbole: `<h2>Plansymbole</h2><p class="mut">Welche Symbole in Plänen und im Blockschaltbild zur Auswahl stehen, in welchen Gruppen und in welcher Reihenfolge.</p>${K.s}` }[LE.teil];
}
/** Eigene Gerätetypen (Liste vom 14.12.2026, Paket D): Ergänzung der eingebauten Typliste web/geraetetypen.json; die eingebaute Liste
 *  bleibt unverändert. Gespeichert in der Einstellung „listen“, Feld geraetetypen; jede Änderung wird sofort gespeichert. */
function leGtKarte() {
  const L = F.eigeneGeraetetypen(), KT = F.GERAETETYPEN.kategorien || {};
  const z = (t, i) => `<tr><td>${esc(KT[t.kat] || t.kat || '')}</td><td>${esc(t.unterart || '')}</td><td>${esc(t.marke || '')}</td><td>${esc(t.bez || '')}</td><td><b>${esc(t.typ)}</b></td><td>${esc(t.artnr || '')}</td><td>${esc(t.vds || '')}</td>
    <td class="knopfreihe"><button type="button" class="b mini" data-a="leGT" data-w="um" data-i="${i}">Ändern</button><button type="button" class="b mini" data-a="leGT" data-w="weg" data-i="${i}">Entfernen</button></td></tr>`;
  return `<div class="karte" id="le-gt"><h3>Gerätetypen: eigene Einträge</h3><p class="mut klein">Die mitgelieferte Typliste (${F.GERAETETYPEN.typen?.length || 0} Typen aus den Herstellerkatalogen) bleibt unverändert. Eigene Typen erscheinen in der Auswahl nach den mitgelieferten Typen desselben Herstellers.</p>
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
      ['unterart', 'Unterart (nur Feuerwehrperipherie)', 'wahl', { werte: GT.unterarten?.fwp || [] }],
      ['marke', 'Hersteller', 'liste', { pflicht: true, werte: marken, max: 60 }],
      ['bez', 'Bezeichnung', 'text', { max: 120 }],
      ['typ', 'Typ', 'text', { pflicht: true, max: 60 }],
      ['artnr', 'Artikelnummer', 'text', { max: 40 }],
      ['vds', 'VdS-Nr.', 'text', { max: 12, platz: 'G 123456' }]], alt, 'gt-')}</div>`, { okText: 'Übernehmen', beiOk: d => {
      pflicht(d); const v = lesen(d), vds = v.vds.replace(/\s+/g, ' ').toUpperCase();
      if (vds && !/^G ?\d{3} ?\d{3}$/.test(vds)) throw new Error('VdS-Nr. bitte im Format „G 123456“ eintragen.');
      if (v.unterart && v.kat !== 'fwp') throw new Error('Eine Unterart gibt es nur bei Feuerwehrperipherie.');
      if (L.some((x, k) => k !== (w === 'um' ? i : -1) && klein(x.typ) === klein(v.typ) && klein(x.marke) === klein(v.marke) && x.kat === v.kat)) throw new Error(`„${v.typ}“ steht für ${v.marke} schon in der Liste.`);
      const t = { kat: v.kat, unterart: v.unterart, marke: v.marke, bez: v.bez, typ: v.typ, artnr: v.artnr, vds };
      for (const k of Object.keys(t)) if (!t[k]) delete t[k];
      return t; } });
    if (!r) return; if (w === 'um') L[i] = r; else L.push(r);
  }
  speichere('einstellung', 'listen', { geraetetypen: L }); toast('Gerätetypen gespeichert.'); leNeu({ gt: 'Gespeichert.' });
};
const leNeu = (m = {}) => { LE.m = m; const c = $('#einh'); if (c) listen(c, LE.teil); };
const leIdx = id => { const s = $('#' + id); return s && s.value !== '' ? +s.value : -1; };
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
  leNeu({ s: 'Noch nicht gespeichert.' });
};
A.leSymSpeichern = () => { speichere('einstellung', 'listen', { symbole: PL.symbolEinstellung(LE.sy) }); toast('Symbole gespeichert.'); leNeu({ s: 'Gespeichert.' }); };
A.leSymVorgabe = async () => { if (!await frage('Vorgabe wiederherstellen', 'Gruppen, Reihenfolge und ausgeblendete Symbole auf die Vorgabe zurücksetzen?', 'Zurücksetzen')) return; speichere('einstellung', 'listen', { symbole: null }); LE.sy = PL.symbolOrdnung(F.MELDERTYPEN, null); LE.sg = 0; LE.ss = 0; toast('Vorgabe wiederhergestellt.'); leNeu({ s: 'Vorgabe wiederhergestellt.' }); };
A.leGruppe = el => { LE.gruppe = el.value; LE.hs = 0; leNeu(); };
A.leWahl = el => { LE[el.dataset.w] = el.dataset.w === 'ls' ? el.value : +el.value; if (el.dataset.w === 'sg') LE.ss = 0; leNeu(['sg', 'ss'].includes(el.dataset.w) ? { s: LE.m.s || '' } : {}); };
A.leH = async el => {
  const H = LE.h[LE.gruppe], x = H[LE.hs], w = el.dataset.w, i = leIdx('le-ht');
  if (w === 'neu') { const n = await leName('Hersteller hinzufügen', '', H.map(h => h.n)); if (!n) return; H.push({ n, t: [] }); LE.hs = H.length - 1; }
  else if (w === 'um') { const u = leBenutzt(x.n), n = await leName('Hersteller umbenennen', x.n, H.map(h => h.n)); if (!n) return; if (u && n !== x.n) toast(`${mehrzahl(u, 'Anlage behält', 'Anlagen behalten')} den bisherigen Eintrag „${x.n}“.`); x.n = n; }
  else if (w === 'weg') { const u = leBenutzt(x.n); if (!await frage('Hersteller entfernen', `„${x.n}“ samt ${x.t.length} Typ(en) aus der Liste entfernen?${u ? ` ${mehrzahl(u, 'Anlage behält', 'Anlagen behalten')} den Eintrag.` : ''}`, 'Entfernen')) return; H.splice(LE.hs, 1); }
  else if (w === 'tneu') { const n = await leName('Typ hinzufügen', '', x.t); if (!n) return; x.t.push(n); }
  else { if (i < 0) { toast('Bitte zuerst einen Typ in der Liste anklicken.', 'fehler'); return; } if (w === 'tum') { const n = await leName('Typ umbenennen', x.t[i], x.t); if (!n) return; x.t[i] = n; } else x.t.splice(i, 1); }
  leNeu();
};
A.leA = async el => {
  const y = LE.ak[LE.as], w = el.dataset.w, i = leIdx('le-at');
  if (w === 'neu') { const n = await leName('Akku-Hersteller hinzufügen', '', LE.ak.map(h => h.n)); if (!n) return; LE.ak.push({ n, t: [] }); LE.as = LE.ak.length - 1; }
  else if (w === 'um') { const n = await leName('Akku-Hersteller umbenennen', y.n, LE.ak.map(h => h.n)); if (!n) return; y.n = n; }
  else if (w === 'weg') { if (!await frage('Entfernen', `„${y.n}“ mit ${y.t.length} Typ(en) aus der Liste entfernen? Vorhandene Akkus bleiben unverändert.`, 'Entfernen')) return; LE.ak.splice(LE.as, 1); }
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
  leNeu();
};
A.leL = async el => {
  const E = LE.l[LE.ls], w = el.dataset.w, i = leIdx('le-le');
  if (w === 'neu') { const n = await leName('Eintrag hinzufügen', '', E, 'Eintrag'); if (!n) return; E.push(n); }
  else {
    if (i < 0) { toast('Bitte zuerst einen Eintrag in der Liste anklicken.', 'fehler'); return; }
    if (w === 'um') { const n = await leName('Eintrag umbenennen', E[i], E, 'Eintrag'); if (!n) return; E[i] = n; }
    else if (w === 'weg') E.splice(i, 1);
    else { const j = i + (w === 'auf' ? -1 : 1); if (j < 0 || j >= E.length) return; [E[i], E[j]] = [E[j], E[i]]; leNeu(); const s = $('#le-le'); if (s) s.value = String(j); return; }
  }
  leNeu();
};
A.leSpeichern = el => {
  if (!LE.h.hersteller.length) { toast('Die Herstellerliste der Brandmeldeanlagen darf nicht leer sein.', 'fehler'); return; }
  for (const [k, n] of Object.entries(LISTEN_NAMEN)) if (!LE.l[k].length && ['art', 'punkt', 'zustand', 'auftragstatus', 'faktor'].includes(k)) { toast(`Die Liste „${n}“ darf nicht leer sein.`, 'fehler'); return; }
  speichere('einstellung', 'listen', { ...LE.l, ...Object.fromEntries(Object.entries(LE.h).map(([k, H]) => [k, H.map(h => [h.n, h.t])])), akkus: LE.ak, akku: LE.ak.map(h => h.n) });
  toast('Auswahllisten gespeichert.'); leNeu({ [el.dataset.k]: 'Gespeichert.' });
};

async function server(c) {
  c.innerHTML = '<h2>Server &amp; Sicherung</h2><p class="mut">Lade …</p>';
  let x, s; try { [x, s] = await Promise.all([api('serverinfo'), api('sicherung')]); } catch (e) { c.innerHTML = `<h2>Server &amp; Sicherung</h2><p class="hinweis">${esc(e.message)}</p>`; return; }
  c.innerHTML = `<h2>Server &amp; Sicherung</h2><h3>Zustand</h3><dl class="daten"><dt>Version</dt><dd>${esc(x.version)}</dd><dt>Datensätze</dt><dd>${x.datensaetze}</dd><dt>Dateien</dt><dd>${x.dateien[0]} (${komma(x.dateien[1] / 1073741824, 2)} GB)</dd><dt>Freier Platz</dt><dd>${komma(x.frei / 1073741824, 1)} GB</dd><dt>Änderungsstand</dt><dd>${x.seq}</dd></dl>
    <h3>Sicherung</h3><p class="mut">Der Server sichert die Datenbank jede Nacht (Ordner daten/sicherung). Dateien liegen in daten/dateien – bitte den ganzen Ordner „daten“ in die Datensicherung der Firma aufnehmen.</p>
    <p><button class="b" data-a="svSichern">Jetzt sichern</button> <button class="b" data-a="svExport">Alle Daten als JSON exportieren</button></p><p class="mut klein">Der JSON-Export dient dem Umzug auf einen anderen Server (dort unter Einstellungen › Datenübernahme einlesen).</p>
    <table class="liste eng"><tbody>${s.liste.slice(0, 10).map(f => `<tr><td>${esc(f.name)}</td><td>${komma(f.groesse / 1048576, 1)} MB</td></tr>`).join('')}</tbody></table>
    <h3>Verlauf</h3><p class="mut klein">Die letzten Verwaltungsschritte am Server (wer, was, wann).</p><table class="liste eng"><tbody>${x.verlauf.map(v => `<tr><td>${de(v.zeit)}</td><td>${esc(v.wer)}</td><td>${esc(v.aktion)}</td><td><small>${esc(v.ziel || '')}</small></td></tr>`).join('')}</tbody></table>`;
}
/** Gleichzeitige Änderungen (seit 1.5.4 unter Abgleich) */
async function konflikte(c) {
  if (!c) return;
  let k; try { k = await api('konflikte'); } catch (e) { c.innerHTML = `<h2>Gleichzeitige Änderungen</h2><p class="hinweis">${esc(e.message)} – die Liste liegt am Server.</p>`; return; }
  // Zu einem inzwischen gelöschten Datensatz (z.weg, P1.2): „Eintrag wiederherstellen“ statt „Verworfenen übernehmen“, nur mit Löschrecht für die Art
  const knopf = z => z.weg ? (F.darfLoeschen(z.art) ? `<button class="b mini" data-a="kfWiederherstellen" data-ds="${esc(z.datensatz)}">Eintrag wiederherstellen</button> ` : '<span class="mut klein">gelöscht</span> ')
    : `<button class="b mini" data-a="kfUebernehmen" data-z='${esc(JSON.stringify(z))}'>Verworfenen übernehmen</button> `;
  c.innerHTML = `<h2>Gleichzeitige Änderungen (${k.liste.length})</h2><p class="mut">Haben zwei Geräte dasselbe Feld geändert, gilt die spätere Änderung. Der verworfene Wert steht hier und lässt sich übernehmen.
    Änderungen an einem inzwischen gelöschten Eintrag stehen ebenfalls hier; wer löschen darf, kann den Eintrag damit wiederherstellen.</p>
    ${k.liste.length ? '' : '<p class="leer">Keine offenen gleichzeitigen Änderungen.</p>'}<table class="liste eng" ${k.liste.length ? '' : 'hidden'}><thead><tr><th>Zeit</th><th>Datensatz</th><th>Feld</th><th>Verworfen</th><th>Behalten</th><th></th></tr></thead><tbody>
    ${k.liste.map(z => `<tr data-kf="${z.id}"><td>${de(z.zeit)}</td><td>${esc(z.art)} ${esc(titelVon(z))}</td><td title="${esc(z.feld)}">${esc(feldLesbar(z.feld))}</td><td><small>${esc(String(z.verworfen).slice(0, 120))}</small></td><td><small>${esc(String(z.behalten).slice(0, 120))}</small></td>
    <td>${knopf(z)}<button class="b mini" data-a="kfErledigt" data-id="${z.id}">Erledigt</button></td></tr>`).join('')}</tbody></table>`;
}
const geraeteTabelle = (L, admin) => `<table class="liste eng"><thead><tr>${admin ? '<th>Benutzer</th>' : ''}<th>Gerät</th><th>Angemeldet seit</th><th>Zuletzt</th><th></th></tr></thead><tbody>${L.map(g => `<tr><td>${admin ? esc(g.name) + '</td><td>' : ''}${esc(g.geraet || 'Gerät')}${g.dieses ? ' <span class="marke blau">dieses Gerät</span>' : ''}</td><td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td>
  <td class="aktionen">${g.loeschen ? '<span class="marke rot">wird gelöscht</span>' : `${g.dieses ? '' : `<button class="b mini" data-a="gtAbmelden" data-k="${esc(g.k)}">Abmelden</button>`}${admin && !g.dieses ? ` <button class="b mini gefahr" data-a="gtFernLoeschen" data-k="${esc(g.k)}">Daten löschen</button>` : ''}`}</td></tr>`).join('')}</tbody></table>`;
A.gtAbmelden = async el => { if (!await frage('Gerät abmelden', 'Die Anmeldung auf diesem Gerät beenden?', 'Abmelden')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'abmelden' } }); toast('Gerät abgemeldet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.gtFernLoeschen = async el => { if (!await frage('Daten auf dem Gerät löschen', 'Das Gerät wird beim nächsten Kontakt mit dem Server abgemeldet und alle Daten darauf werden gelöscht. Noch nicht abgeglichene Änderungen dieses Geräts gehen verloren. Fortfahren?', 'Daten löschen')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'loeschen' } }); toast('Fernlöschung angeordnet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
function titelVon(z) { const r = hol(z.datensatz); if (!r) return ''; if (z.art === 'anlage') return F.anlageTitel(r, true); return r.name || r.titel || r.text?.slice(0, 40) || ''; }
A.svSichern = async () => { try { const r = await api('sicherung', { methode: 'POST' }); toast('Sicherung erstellt: ' + r.datei); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.svExport = async () => { try { const r = await api('export'); herunterladen(`servicebuch-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(r)); } catch (e) { toast(e.message, 'fehler'); } };
A.kfErledigt = async el => { await api('konflikte/' + el.dataset.id, { methode: 'POST' }); UI.neuZeichnen(); };
/** Gelöschten Eintrag mit allen aufgehobenen Feldern seiner offenen Konflikte wiederherstellen (P1.2); der Server verlangt das Löschrecht */
A.kfWiederherstellen = async el => {
  const ds = el.dataset.ds;
  let k; try { k = await api('konflikte'); } catch (e) { toast(e.message, 'fehler'); return; }
  const L = k.liste.filter(z => z.datensatz === ds);
  if (!L.length) { UI.neuZeichnen(); return; }
  const { felder } = F.wiederherstellFelder(L);
  // ohne aufgehobenes Feld (nur der Löschvermerk) gäbe es nichts zu senden: der Eintrag wäre nur hier sichtbar und käme am Server nie zurück
  if (!Object.keys(felder).length) { toast('Zu diesem Eintrag ist kein Feld aufgehoben – er lässt sich hier nicht wiederherstellen.', 'fehler'); return; }
  if (!await frage('Eintrag wiederherstellen', `Den gelöschten Eintrag (${L[0].art}) mit ${mehrzahl(Object.keys(felder).length, 'aufgehobenem Feld', 'aufgehobenen Feldern')} wiederherstellen?`, 'Wiederherstellen')) return;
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

function uebernahme(c) {
  const nKl = liste('klaerung', k => k.status !== 'erledigt').length;   // Klärungsliste des Kundenlisten-Imports (Spec 4.5): auch hier verlinkt
  c.innerHTML = `<h2>Datenübernahme</h2><p class="mut">Bestände aus früheren Programmen oder von einem anderen Server einmalig übernehmen. Vorhandene Daten bleiben erhalten, gleiche Einträge werden aktualisiert. Vor dem Übernehmen zeigt das Programm eine Probe.</p>
    <div class="karte"><h3>Aus dem BMA Prüfbuch</h3>
    <p>Im BMA Prüfbuch unter „Datensicherung“ eine Sicherung erzeugen (Datei .json) und hier einlesen. Übernommen werden Kunden, Objekte, Anlagen mit Zentrale, Meldegruppen, Netzteilen und Steuergruppen,
    Mängel mit Fotos, Protokolle (schreibgeschützt), Termine, Aufträge, Bemerkungen, Notizen, Quartalsstände und Auswahllisten. Benutzer müssen neu angelegt werden.</p>
    <p><button class="b primaer" data-a="ubDatei">Sicherung wählen …</button></p><div id="ubinfo"></div></div>
    <div class="karte"><h3>Aus dem Service Assistant</h3><p>Die verschlüsselte Datei <b>bma.enc</b> aus dem Programmordner des Service Assistant wählen und das Datenbank-Passwort eingeben. Übernommen werden Kunden, Objekte/Anlagen mit Meldegruppen, Ansteuerungen, Akkus,
    Steuermatrix, Bereichen und QR-Kennung (alte Anlagenschilder funktionieren weiter), Mängel, Aufträge, Termine, Prüfungen und Vorgänge (als kurze Protokolle) sowie abgelegte Dokumente. Das Entschlüsseln dauert je MB einige Sekunden.</p>
    <div class="raster"><label class="feld"><span>Datei bma.enc</span><input type="file" id="sa-datei" accept=".enc" data-c="saDatei">${SA.datei ? `<small class="mut" id="sa-gewaehlt">gewählt: ${esc(SA.datei.name)}</small>` : ''}</label><label class="feld"><span>Datenbank-Passwort</span><input type="password" id="sa-pw" autocomplete="off" data-i="saPw" value="${esc(SA.pw)}"></label></div>
    <p><button class="b primaer" data-a="saProbe">Prüfen</button></p><div id="sainfo">${SA.info}</div></div>
    <div class="karte"><h3>Aus einem anderen BMA-Servicebuch-Server</h3><p>Für einen Umzug oder das Zusammenlegen zweier Server: Auf dem alten Server unter Einstellungen › Server &amp; Sicherung den JSON-Export erstellen und hier einlesen. Gleiche Einträge werden feldweise zusammengeführt, abgeschlossene Protokolle bleiben unverändert. Dokumente und Fotos sind nicht Teil des Exports.</p>
    <p><button class="b" data-a="ubServicebuch">Export wählen …</button></p><div id="ubsinfo"></div></div>
    ${F.volleSicht() ? `<p class="hinweis" id="ub-klaerung">Kundenlisten-Import: Unklare Kunden und Anlagen stehen in der <a href="#/vorgaenge/klaerung">Klärungsliste (${nKl} offen)</a>; dort lassen sich auch mögliche Doppel im Bestand suchen.</p>` : `<p class="hinweis" id="ub-klaerung">${F.NUR_VOLLE_SICHT}</p>`}`;
}
A.ubDatei = async () => {
  const f = await dateiWahl('.json,application/json'); if (!f) return;
  const info = $('#ubinfo'); info.innerHTML = '<p class="mut">Lese …</p>';
  try {
    const x = JSON.parse(await f.text());
    const probe = await api('import/pruefbuch?probe=1', { methode: 'POST', daten: x });
    const n = probe.bericht.anzahl, NAMEN = { kunde: 'Kunden', objekt: 'Objekte', anlage: 'Anlagen', mangel: 'Mängel', pruefung: 'Protokolle', termin: 'Termine', auftrag: 'Aufträge', notiz: 'Notizen/Bemerkungen', einstellung: 'Einstellungen', dateien: 'Dateien' };
    info.innerHTML = `<div class="karte"><h3>Probe: ${esc(f.name)}</h3><ul>${Object.entries(n).map(([k, v]) => `<li>${v} ${esc(NAMEN[k] || k)}</li>`).join('')}</ul>${probe.bericht.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}
      <button class="b primaer" id="ubjetzt">Jetzt übernehmen</button></div>`;
    $('#ubjetzt').onclick = async () => {
      try { $('#ubjetzt').disabled = true; const r = await api('import/pruefbuch', { methode: 'POST', daten: x }); toast('Übernommen.'); info.innerHTML = `<p class="ok">Übernommen: ${Object.entries(r.bericht.anzahl).map(([k, v]) => `${v} ${NAMEN[k] || k}`).join(', ')}.</p>${r.bericht.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}`; SP.abgleich(); }
      catch (e) { info.insertAdjacentHTML('beforeend', `<p class="fehler">${esc(e.message)}</p>`); }
    };
  } catch (e) { info.innerHTML = `<p class="fehler">${esc(e instanceof SyntaxError ? 'Die Datei ist keine gültige JSON-Datei (Sicherung des BMA Prüfbuchs erwartet).' : e.message)}</p>`; }
};

A.ubServicebuch = async () => {
  const f = await dateiWahl('.json,application/json'); if (!f) return;
  const info = $('#ubsinfo'); info.innerHTML = '<p class="mut">Lese …</p>';
  try {
    const x = JSON.parse(await f.text()), probe = await api('import/servicebuch?probe=1', { methode: 'POST', daten: x }), b = probe.bericht;
    info.innerHTML = `<div class="karte"><h3>Probe: ${esc(f.name)}</h3><p class="mut">Export vom ${esc(de(b.erstellt))}, Version ${esc(b.version)}</p><ul>${Object.entries(b.anzahl).map(([k, v]) => `<li>${v} × ${esc(k)}</li>`).join('')}</ul>${b.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}<button class="b primaer" id="ubsjetzt">Jetzt übernehmen</button></div>`;
    $('#ubsjetzt').onclick = async () => {
      try { $('#ubsjetzt').disabled = true; const r = await api('import/servicebuch', { methode: 'POST', daten: x }); toast('Übernommen.'); info.innerHTML = `<p class="ok">Übernommen: ${Object.entries(r.bericht.anzahl).map(([k, v]) => `${v} × ${esc(k)}`).join(', ')}.</p>${r.bericht.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}`; SP.abgleich(true); }
      catch (e) { info.insertAdjacentHTML('beforeend', `<p class="fehler">${esc(e.message)}</p>`); }
    };
  } catch (e) { info.innerHTML = `<p class="fehler">${esc(e instanceof SyntaxError ? 'Die Datei ist keine gültige JSON-Datei.' : e.message)}</p>`; }
};

const sperreMin = () => { try { return +localStorage.getItem('servicebuch-sperre') || 0; } catch (e) { return 0; } };
A.gtDesign = el => { let d = {}; try { d = JSON.parse(localStorage.getItem('servicebuch-design') || '{}'); } catch (e) { /* neu */ } d[el.dataset.k] = el.value; try { localStorage.setItem('servicebuch-design', JSON.stringify(d)); } catch (e) { /* ohne Speicher */ } designAnwenden(); };
A.gtDateiAus = async () => { const x = await SP.abgleichsdatei(); if (!x.aenderungen.length && !x.dateien.length) { toast('Es gibt keine offenen Änderungen.'); return; } herunterladen(`abgleich-${(S.benutzer?.login || 'geraet')}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(x)); toast(`${x.aenderungen.length} Änderungen und ${x.dateien.length} Dateien gespeichert.`); };
A.gtDateiEin = async () => { const f = await dateiWahl('.json'); if (!f) return; try { let x; try { x = JSON.parse(await f.text()); } catch { throw new Error('Die Datei ist keine Abgleichsdatei des BMA Servicebuchs.'); } if (!await frage('Abgleichsdatei einlesen', `${x.aenderungen?.length || 0} Änderungen und ${x.dateien?.length || 0} Dateien von ${x.von || '?'} (${de(String(x.erstellt || '').slice(0, 10))}) übernehmen? Es gelten deine Rechte.`, 'Einlesen')) return; const r = await api('abgleichsdatei', { methode: 'POST', daten: x }); toast(`${r.uebernommen} Änderungen und ${r.dateien} Dateien übernommen${r.fehler.length ? `, ${r.fehler.length} abgelehnt (z. B. ${r.fehler[0].fehler})` : ''}.`); SP.abgleich(); } catch (e) { toast(e instanceof SyntaxError ? 'Die Datei ist keine Abgleichsdatei.' : e.message, 'fehler'); } };
A.gtSperre = el => { try { localStorage.setItem('servicebuch-sperre', el.value); toast(+el.value ? 'Automatisches Abmelden eingeschaltet.' : 'Automatisches Abmelden ausgeschaltet.'); } catch (e) { toast('Dieser Browser erlaubt keine Einstellung auf dem Gerät.', 'fehler'); } };
const b64 = async f => { const u = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
/** Übernahme aus dem Service Assistant: Datei, Passwort und Ergebnis stehen hier, nicht nur im Formular – ein Abgleich zeichnet die Seite neu
 *  und leert dabei das Dateifeld (CI 17.12.2026). Nur im Speicher dieser Sitzung. */
const SA = { datei: null, pw: '', info: '', daten: null };
const N_SA = { kunde: 'Kunden', objekt: 'Objekte', anlage: 'Anlagen', mangel: 'Mängel', auftrag: 'Aufträge', termin: 'Termine', pruefung: 'Prüfungen', einsatz: 'Vorgänge', dateien: 'Dokumente' };
const saInfo = (html, anhaengen = false) => { SA.info = anhaengen ? SA.info + html : html; const el = $('#sainfo'); if (el) el.innerHTML = SA.info; };
A.saDatei = el => { SA.datei = el.files[0] || null; SA.info = ''; SA.daten = null; const g = $('#sa-gewaehlt'); if (g) g.remove(); };
A.saPw = el => { SA.pw = el.value; };
A.saProbe = async () => {
  const f = SA.datei || $('#sa-datei')?.files[0], pw = SA.pw || $('#sa-pw')?.value;
  if (!f || !pw) { toast('Bitte Datei und Passwort angeben.', 'fehler'); return; }
  saInfo('<p class="mut">Entschlüssele und prüfe …</p>'); SA.daten = null;
  try {
    const daten = { datei: await b64(f), passwort: pw }, r = await api('import/serviceassistant?probe=1', { methode: 'POST', daten }), b = r.bericht;
    SA.daten = daten;
    saInfo(`<div class="karte"><h3>Probe: ${esc(f.name)}</h3><ul>${Object.entries(b.anzahl).map(([k, v]) => `<li>${v} ${esc(N_SA[k] || k)}</li>`).join('')}</ul>${b.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}<button class="b primaer" id="sajetzt" data-a="saJetzt">Jetzt übernehmen</button></div>`);
  } catch (e) { saInfo(`<p class="fehler">${esc(e.message)}</p>`); }
};
A.saJetzt = async el => {
  if (!SA.daten) return;
  try { el.disabled = true; saInfo('<p class="mut">Übernehme …</p>', true); const x = await api('import/serviceassistant', { methode: 'POST', daten: SA.daten }); const erg = `Übernommen: ${Object.entries(x.bericht.anzahl).map(([k, v]) => `${v} ${N_SA[k] || k}`).join(', ')}.`;
    SA.daten = null; saInfo(`<p class="ok">${esc(erg)}</p>`); toast(erg); SP.abgleich(true); }
  catch (e) { saInfo(`<p class="fehler">${esc(e.message)}</p>`, true); }
};
/** Bausteine der gerätebezogenen Einstellungen; seit 1.5.4 auf die Reiter Mein Konto, Darstellung, Meine Geräte und Abgleich verteilt */
async function geraetTeile() {
  const w = await SP.warteschlange(), gd = await SP.geraetStatus();
  const T = {
    app: `${gd ? '' : `<h3>Smartphone koppeln</h3><div id="sm-koppeln"><p class="mut">Die App arbeitet mit einer eigenen, verschlüsselten Kopie der Daten – auch ohne Verbindung. Zum Koppeln brauchst du einen Einmal-Code.</p><p class="mut">${S.online ? 'Lade Adressen des Servers …' : 'Adressen nur mit Verbindung zum Server sichtbar.'}</p></div>
    <div id="hubanfragen"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div><h3>Meine gekoppelten Geräte</h3><div id="meinehub"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>`}`,
    angemeldet: `<h3>Meine angemeldeten Geräte</h3><div id="meinegeraete"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>`,
    stand: `<h3>Stand auf diesem Gerät</h3><dl class="daten"><dt>Verbindung</dt><dd>${S.online ? 'online' : 'offline'}</dd><dt>Letzter Abgleich</dt><dd>${esc(S.zuletzt || 'noch keiner')}</dd><dt>Ausstehende Änderungen</dt><dd>${S.offen}</dd>
    <dt>Wartende Dateien</dt><dd>${w.length}</dd><dt>Offline-Start</dt><dd>${isSecureContext && 'serviceWorker' in navigator ? 'möglich (https bzw. localhost)' : 'nicht möglich – dafür muss der Server über https erreichbar sein'}</dd></dl>
    <p><button class="b" data-a="syncJetzt">Jetzt abgleichen</button> <button class="b" data-a="gtVoll">Alles neu vom Server laden</button> <button class="b" data-a="gtInstall" ${window._installEvt ? '' : 'hidden'}>Als App installieren</button></p>`,
    hub: `${gd ? `<h3>${gd.app ? 'Android-App' : 'Servicebuch auf diesem Gerät'}</h3><p class="mut">Das Servicebuch läuft vollständig auf diesem Gerät, mit eigener Datenbank – alles geht auch ohne Verbindung. Mit dem Server gleicht es von selbst ab, sobald er erreichbar ist.</p>
    <dl class="daten" id="gt-hub"><dt>Server</dt><dd>${gd.gekoppelt ? esc(gd.server) + (gd.fingerabdruck ? ' (Zertifikat fest hinterlegt)' : '') : '– (ohne Server, eigenständig)'}</dd>${gd.gekoppelt ? `<dt>Gebunden an</dt><dd>${esc(gd.gebunden || '–')}</dd>
    <dt>Letzter Abgleich mit dem Server</dt><dd>${gd.zuletzt ? de(gd.zuletzt) : 'noch keiner'}${gd.netz ? '' : ' · Server zurzeit nicht erreichbar'}${gd.laeuft ? ' · läuft gerade' : ''}</dd><dt>Noch nicht am Server</dt><dd>${gd.offen} Änderungen bzw. Dateien</dd>${gd.abgelehnt ? `<dt>Nicht übernommen</dt><dd class="fehler" id="gt-abgelehnt">${gd.abgelehnt} Änderung${gd.abgelehnt === 1 ? '' : 'en'} hat der Server nicht übernommen. ${esc(gd.hinweis || '')} <button class="b mini" data-a="gtHinweisWeg">Gelesen</button></dd>` : ''}
    <dt>Weg zum Server</dt><dd><select data-c="gtWeg" id="gt-weg" aria-label="Weg zum Server"><option value="">automatisch (Netzwerk, sonst Bluetooth)</option><option value="netz" ${gd.wahl === 'netz' ? 'selected' : ''}>nur Netzwerk</option><option value="bt" ${gd.wahl === 'bt' ? 'selected' : ''}>nur Bluetooth</option></select>${gd.weg ? ` · zuletzt über ${gd.weg === 'bt' ? 'Bluetooth' : 'das Netzwerk'}` : ''}</dd>
    <dt>Bluetooth</dt><dd>${gd.bt?.adresse ? `PC „${esc(gd.bt.name || gd.bt.adresse)}“, Kanal ${gd.bt.kanal || 22}` : 'nicht eingerichtet'}${btListe() ? ' <button class="b mini" data-a="gtBt">PC wählen …</button>' : ' (nur in der Android-App)'}${gd.weg === 'bt' ? ` · ${gd.bt_geladen.length} Anlage(n) vollständig geladen` : ''}</dd>
    <dt>Sperrfrist</dt><dd id="gt-frist">${gd.offline_tage ? `${fristRest(gd.frist_rest)} · ${gd.offline_tage} Tage nach dem letzten Kontakt mit dem Server – danach bleiben die Daten verschlüsselt, bis das Gerät den Server wieder erreicht` : 'keine'}</dd>` : ''}
    <dt>Schutz der Daten</dt><dd>verschlüsselt auf dem Gerät (${esc(gd.verfahren)}); geöffnet nur, solange jemand angemeldet ist</dd><dt>Auf dem Gerät</dt><dd>${gd.datensaetze} Datensätze, ${gd.dateien} Dateien</dd>${gd.fehler ? `<dt>Hinweis</dt><dd class="fehler">${esc(gd.fehler)}</dd>` : ''}</dl>
    <p>${gd.gekoppelt ? '<button class="b" data-a="gtHubJetzt">Jetzt mit dem Server abgleichen</button> <button class="b" data-a="gtHubAdresse">Adresse des Servers ändern</button> ' : ''}<button class="b" data-a="geraetKoppeln">${gd.gekoppelt ? 'Neu koppeln …' : 'Mit Server koppeln …'}</button></p>` : ''}`,
    umfang: `<h3>Datenumfang dieses Geräts</h3><p><label>Auf dieses Gerät laden: <select data-c="gtUmfang" id="gt-umfang" aria-label="Datenumfang"><option value="">alles, was für mich freigegeben ist</option>${gd ? `<option value="nichts" ${gd.umfang === 'nichts' ? 'selected' : ''}>vorerst nichts (nur was ich hier anlege oder per Kennung hole)</option>` : ''}<option value="zugewiesen" ${(gd ? gd.umfang : S.umfang) === 'zugewiesen' ? 'selected' : ''}>nur meine Anlagen (zuständiger Techniker, dazu Anlagen mit eigenem Termin in den nächsten Tagen)</option></select></label></p>
    <p class="mut klein">${(gd ? gd.umfang : S.umfang) === 'zugewiesen' ? `Zusätzlich nachgeladen: ${gd ? gd.plus : S.plus.length} Anlage(n) – z. B. durch den Scan einer Anlagenkennung. ` : ''}Weniger Daten bedeuten schnelleren Abgleich und weniger Kundendaten auf dem Gerät. Eine andere Anlage holt der Scan ihrer Kennung (Übersicht › „QR scannen“) nach, soweit sie für dich freigegeben ist.</p>
    <p><button class="b" data-a="gtBereinigen">Lokale Datenbank bereinigen …</button></p>
    <p class="mut klein">Alle Daten liegen zusätzlich auf diesem Gerät, damit ohne Verbindung weitergearbeitet werden kann. iPhone: nur die App auf dem Home-Bildschirm behält die Daten dauerhaft.
    Jede Adresse des Servers (Name oder IP-Adresse) hat im Browser einen eigenen Speicher – bitte immer dieselbe Adresse verwenden.</p>`,
    darstellung: `<h3>Darstellung</h3><div class="raster">${(() => { const d = designAnwenden(); const w = (k, t, L) => `<label class="feld"><span>${t}</span><select data-c="gtDesign" data-k="${k}">${L.map(([v, x]) => `<option value="${v}" ${(d[k] || '') === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
      return w('modus', 'Farbmodus', [['', 'Automatisch (wie das Gerät)'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]) + w('farbe', 'Design', [['', 'Standard (Mattrot)'], ['marine', 'Marine (Mattblau)'], ['gruen', 'Mattgrün'], ['apricot', 'Apricot'], ['assistant', 'Service Assistant']]) + w('form', 'Form', [['', 'Wie das Design'], ['rund', 'Rund'], ['eckig', 'Eckig']]); })()}</div><p class="mut klein">Gilt für dieses Gerät.</p>`,
    abmelden: `<h3>Automatisch abmelden</h3><p><label>Nach <select data-c="gtSperre" aria-label="Automatisch abmelden">${[[0, 'nie'], [5, '5 Minuten'], [15, '15 Minuten'], [30, '30 Minuten'], [60, '1 Stunde'], [240, '4 Stunden']].map(([v, t]) => `<option value="${v}" ${v === sperreMin() ? 'selected' : ''}>${t}</option>`).join('')}</select> ohne Eingabe abmelden</label> <small class="mut">(gilt nur für dieses Gerät, empfohlen für gemeinsam genutzte Tablets)</small></p>`,
    ohnenetz: `${gd ? '' : `<h3>Abgleich ohne Netz</h3><p class="mut">Ohne Verbindung zum Server lassen sich die noch nicht abgeglichenen Änderungen (${S.offen}) und wartenden Dateien als Datei speichern und z. B. per USB-Stick, E-Mail oder Bluetooth-Dateiübertragung an ein Gerät mit Verbindung geben. Dort unter „Abgleichsdatei einlesen“ übernehmen. Die Änderungen bleiben hier gespeichert und werden beim nächsten Abgleich ohne Doppelungen gesendet.</p>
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
    const bt = F.darf(3) ? await api('kopplung/bluetooth').catch(() => null) : null;
    if (!$('#sm-koppeln')) return;
    sk.innerHTML = koppelnHinweise(z, bt) + `<h4>Adresse und Port für die App</h4>${koppelnHtml(z)}`; koppelnZeichnen($('.koppelinfo', sk));
  }).catch(e => { sk.insertAdjacentHTML('beforeend', `<p class="mut">${esc(e.message)}</p>`); });
}
async function geraet(c) {
  const { T, gd } = await geraetTeile();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Meine Geräte</h2>${gd ? `<p class="mut">Dieses Gerät arbeitet mit eigener Datenbank. Verbindung zum Server, Abgleich und Sperrfrist stehen unter <a href="#/einstellungen/abgleich">Einstellungen › Abgleich</a>.</p><p><button class="b" data-a="geraetKoppeln">${gd.gekoppelt ? 'Neu koppeln …' : 'Mit Server koppeln …'}</button></p>` : ''}${T.app}${T.angemeldet}${T.weitergeben}`;
  geraetNach(gd);
}
async function darstellung(c) {
  const { T } = await geraetTeile();
  c.innerHTML = `<h2>Darstellung</h2><p class="mut">Gilt für dieses Gerät bzw. diesen Browser.</p>${T.darstellung.replace('<h3>Darstellung</h3>', '')}`;
}
/** Abgleich dieses Geräts: Stand, Verbindung zum Server (App), Datenumfang und Bereinigen, Abgleich ohne Netz */
async function abgleich(c) {
  const { T, gd } = await geraetTeile();
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Abgleich</h2><p class="mut">Wie dieses Gerät seine Daten mit dem Server abgleicht und welche Daten es bereithält.${F.darf(3) && !gd ? ' Vorgaben für alle Geräte (Sperrfrist, Bluetooth) stehen unter <a href="#/einstellungen/geraete">Geräte &amp; Kopplung</a>.' : ''}</p>${T.stand}${T.hub}${T.umfang}${T.ohnenetz}`;
  geraetNach(gd);
}
/** Gleichzeitige Änderungen (Projektleiter, seit 1.5.4; bis 20.12.2026 unter „Synchronisierung“) */
function konflikteAnsicht(c) {
  c.innerHTML = '<div id="ab-konflikte"><h2>Gleichzeitige Änderungen</h2><p class="mut">Lade …</p></div>';
  konflikte(c.querySelector('#ab-konflikte'));
}
A.abFrist = async () => {
  const n = Math.round(+$('#ab-frist').value); if (!(n >= 0 && n <= 3650)) return toast('Sperrfrist: 0 bis 3650 Tage.', 'fehler');
  const t = parseInt($('#vg-vorschau')?.value, 10);
  speichere('einstellung', 'vorgaben', { sperrfristTage: n, ...($('#vg-umfang') ? { umfang: $('#vg-umfang').value, vorschauTage: t >= 1 && t <= 60 ? t : 14 } : {}) });
  toast('Vorgaben gespeichert. Gekoppelte Geräte übernehmen sie beim nächsten Abgleich.');
};
/** Auf einem Gerät (App, geraet.py) liegt die Datenbank im Servicebuch des Geräts; die Oberfläche hält davon nur ihre Arbeitskopie. */
const hubFrage = async (pfad, daten, titel) => {      // 409 mit „offen“: nicht gesendete Änderungen – nachfragen, dann verwerfen
  try { return await api(pfad, { methode: 'POST', daten }); }
  catch (e) { if (e.code === 409 && e.extra?.offen && await frage(titel, `${e.message} Trotzdem fortfahren?`, 'Verwerfen und fortfahren')) return api(pfad, { methode: 'POST', daten: { ...daten, verwerfen: true } }); if (e.code === 409 && e.extra?.offen) return null; throw e; }
};
A.gtLeeren = async () => {
  const gd = await SP.geraetStatus();
  if (!await frage('Daten auf diesem Gerät löschen', gd ? 'Alle Daten, Dokumente und Konten auf diesem Gerät löschen und die Kopplung mit dem Server aufheben? Das Gerät steht danach wie neu da und muss neu gekoppelt werden.' : `${S.offen || S.warte ? `Achtung: ${S.offen + S.warte} Änderungen bzw. Dateien sind noch nicht abgeglichen und gehen verloren. ` : ''}Alle Daten dieses Geräts löschen und abmelden?`, 'Löschen')) return;
  if (gd) { try { await SP.abgleich(); if (!await hubFrage('geraet/leeren', {}, 'Gerät leeren')) return; } catch (e) { toast(e.message, 'fehler'); return; } await SP.geraetLeeren(true); }
  else await SP.geraetLeeren();
  location.hash = ''; location.reload();
};
A.gtVoll = async () => { if (await SP.geraetStatus()) { try { await api('geraet/jetzt', { methode: 'POST', daten: { voll: true } }); } catch (e) { toast(e.message, 'fehler'); return; } } await SP.abgleich(true); toast('Neu geladen.'); UI.neuZeichnen(); };
A.gtHubJetzt = async () => { try { await SP.abgleich(); const st = await api('geraet/jetzt', { methode: 'POST', daten: {} }); await SP.abgleich(); toast(st.fehler ? st.fehler : st.abgelehnt ? `Abgeglichen – ${st.abgelehnt} Änderung(en) hat der Server nicht übernommen (siehe unten).` : st.netz ? 'Mit dem Server abgeglichen.' : 'Der Server ist zurzeit nicht erreichbar – die Änderungen bleiben vorgemerkt.', st.fehler || st.abgelehnt ? 'fehler' : undefined); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtHinweisWeg = async () => { try { await api('geraet/hinweis', { methode: 'POST', daten: {} }); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtWeg = async el => { try { const st = await api('geraet/weg', { methode: 'POST', daten: { wahl: el.value } }); toast(st.netz ? `Abgleich läuft über ${st.weg === 'bt' ? 'Bluetooth' : 'das Netzwerk'}.` : 'Der Server ist auf diesem Weg zurzeit nicht erreichbar.'); } catch (e) { toast(e.message, 'fehler'); } UI.neuZeichnen(); };
A.gtBt = async () => {
  const gd = await SP.geraetStatus(); if (!gd) return;
  const w = await dialog('Bluetooth: PC wählen', `<p class="mut">Der PC mit dem Servicebuch muss in den Bluetooth-Einstellungen von Android gekoppelt sein; am Server muss der Bluetooth-Abgleich eingeschaltet sein (Einstellungen › Geräte &amp; Kopplung).</p>
    <label class="feld"><span>PC</span>${btAuswahl('gt-btpc', gd.bt?.adresse)}</label><label class="feld"><span>Kanal (wie am Server, Standard 22)</span><input id="gt-btpc-kanal" inputmode="numeric" value="${gd.bt?.kanal || 22}"></label>`, { okText: 'Übernehmen', beiOk: () => ({ bt: btGewaehlt('gt-btpc') }) });
  if (!w) return;
  try { const st = await api('geraet/weg', { methode: 'POST', daten: { wahl: gd.wahl === 'auto' ? '' : gd.wahl, bt: w.bt || {} } }); toast(w.bt ? (st.netz ? 'Bluetooth eingerichtet.' : 'Gemerkt. Der Server ist zurzeit nicht erreichbar.') : 'Bluetooth entfernt.'); } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
A.gtHubAdresse = async () => {
  const gd = await SP.geraetStatus(); if (!gd) return;
  const senden = async daten => { try { await api('geraet/server', { methode: 'POST', daten }); toast('Adresse des Servers geändert.'); }
    catch (e) { if (e.extra?.zertifikat && e.extra.fingerabdruck && await frage('Zertifikat des Servers', `${e.message} Fingerabdruck (SHA-256): ${e.extra.fingerabdruck.replace(/(..)(?=.)/g, '$1:').toUpperCase()}. Diesem Server dauerhaft vertrauen?`, 'Vertrauen')) return senden({ ...daten, vertrauen: true, fingerabdruck: e.extra.fingerabdruck }); toast(e.message, 'fehler'); } };
  const w = await dialog('Adresse des Servers ändern', `<p class="mut">Für denselben Server unter anderer Adresse (z. B. Name statt IP-Adresse, VPN). Für einen anderen Server das Gerät leeren und neu koppeln.</p>${felder([['adresse', 'Adresse des Servers', 'text', { pflicht: true, std: gd.server }]])}`, { okText: 'Ändern', beiOk: d => lesen(d.querySelector('form')) });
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
  const w = await dialog('Lokale Datenbank bereinigen', `<p>Die Datenbank auf diesem Gerät wird geleert${gd ? ' (Daten und Dokumente; Konto und Kopplung bleiben)' : ''} und danach neu vom Server geladen – das schafft Platz und entfernt Altes. ${offen ? `<b>${offen} noch nicht abgeglichene Änderungen bzw. Dateien werden vorher an den Server gesendet.</b>` : 'Es gibt keine nicht abgeglichenen Änderungen.'}</p>
    <fieldset class="feld"><legend>Was soll danach wieder auf das Gerät?</legend><label class="radio"><input type="radio" name="bu" value="" ${um ? '' : 'checked'}> alles, was für mich freigegeben ist</label><br>
    <label class="radio"><input type="radio" name="bu" value="zugewiesen" ${um === 'zugewiesen' ? 'checked' : ''}> nur meine Anlagen (zuständiger Techniker, Termine der nächsten Tage)</label><br>
    ${gd ? `<label class="radio"><input type="radio" name="bu" value="nichts" ${um === 'nichts' ? 'checked' : ''}> vorerst nichts – später in den Einstellungen wählen oder Anlagen einzeln per Kennung holen</label><br>` : ''}
    <label class="check"><input type="checkbox" id="bu-plus" ${plus ? 'checked' : 'disabled'}> dazu die ${plus} einzeln nachgeladenen Anlagen behalten (nur bei „nur meine Anlagen“)</label></fieldset>`, { okText: 'Bereinigen', beiOk: d => ({ umfang: d.querySelector('[name=bu]:checked').value, plus: d.querySelector('#bu-plus').checked }) });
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

function info(c) {
  c.innerHTML = `<h2>Über das BMA Servicebuch</h2><p>Version 1.19.0${window.SBAndroid?.version ? ` (Android-App ${esc(window.SBAndroid.version())})` : ''} – Zusammenführung von <b>BMA Prüfbuch</b> (V97) und <b>Service Assistant</b> (v86, ergänzt um v87–v89), neu aufgebaut.</p>
    <ul><li>Aus dem Prüfbuch: Kundenübersicht mit Quartalsfarben, alle Anlagentypen (BMA, EMA, RWA, SAA/ELA, Feststellanlage, Sicherheitsbeleuchtung), Prüfpunktkataloge mit „gilt für Wartung/Inspektion“, Inbetriebnahme, Ab- und Anmeldung der ÜE, Netzteilrechnung, Offline-Betrieb mit Server, Dokumentablage.</li>
    <li>Aus dem Service Assistant: Melder-Matrix, Steuermatrix, Mithören der Schnittstelle, Import von Melderlisten und Ereignisspeichern (Esser, Hekatron, Hertek, Notifier), Ereignisabgleich, Einsätze mit Unterschrift, Montageplanung, Unterweisung, Aufträge mit Positionen und Verlauf, Kalender mit eigenen Terminen, Listen und Auswertungen, Statistik, Steuergruppen mit Einheiten, Geräteverwaltung mit Fernlöschung.</li>
    <li>Neu in 1.4 (aus dem Service Assistant v87–v89): Protokolle nachträglich bearbeiten (Revisionen R01, R02 …), Einsatzart Abnahme, interne Aufträge und Folgeschritte im selben Auftrag, EP-Positionen, Reiter der Auftragsseite, Pläne als PDF,
    Mail-Versand mit Versandnachweis, Codes live scannen, Datenumfang je Gerät, Tätigkeiten je Hersteller und Fabrikat, Android-App.</li>
    <li>Neu in 1.5: Geräte koppeln mit Einmal-Code des Administrators (wie im Service Assistant), Bindung des Geräts an ein Konto, die App mit eigener Datenbank – vollständig ohne Verbindung nutzbar, Abgleich von selbst –, lokale Datenbank bereinigen.</li>
    <li>Neu in 1.19.0 (20.12.2026): Reiter „Import &amp; Zentrale“ – Herstellerdateien einmal einlesen, Zentrale mit Baugruppen, Netzteile und Geräte übernehmen, auch an der Anlage ohne Vorgang; Zentralen und Baugruppen in der Geräteliste (mehrere Zentralen, Hauptzentrale); Dokument-Editor untereinander mit Spalten nach Inhalt; QR-Code der Anlage nur mit Kennung; „Karte“ auf Objektseite und Anlagenübersicht; festes Raster für Listen mit Knöpfen; ein abgelehntes Feld verwirft beim Abgleich nicht mehr den ganzen Eintrag.</li>
    <li>Neu in 1.18.0 (20.12.2026): Bedienbarkeit und Vorbelegung – Stunden aus Zeiten vor Ort (halbe Stunden), „＋“ am Ende der Ablaufleiste, Stand direkt im Auftrag weiterschalten, Klick auf einen Auftrag öffnet den Auftrag, ein Schritt „Begleitung Sachverständigenabnahme“, Errichtung / Montage entfällt; Inbetriebnahme mit vorbelegten Angaben, Checkliste „Abnahme &amp; Aufschaltung“ ohne Vorbelegung und nur einmal, neue Reiterfolge, kurze Hinweise im Bericht, Reihenfolge der Auslösung als Liste unter der Melder-Matrix; Dokumente im Schritt „Dokumentation“ erstellen; Auftragsnummer, Techniker, Titel und vieles mehr sind schon ausgefüllt.</li>
    <li>Neu in 1.17.0 (19.12.2026): Auftrag als Kette von Schritten – das Büro legt mit der Auftragsart die Schritte fest, Ablaufleiste mit dem Stand je Schritt, Auftragsblatt mit Arbeitsauftrag und Sammlung, „Fertig melden“ mit Prüfliste, Zurückgeben und Abschließen durch das Büro, Einsatz abschließen mit Nachweis auf Papier, „Heute“ im Mein Bereich; Knopf „Kunde“ in jedem Schritt; Kunden-, Objekt- und Anlagenübersicht übersichtlicher (Suche, kompakte Karten am Handy, „Vor Ort“, Stand am Kunden); Design „Service Assistant“.</li>
    <li>Neu in 1.16.0 (Listen vom 15. und 16.12.2026): Anlagendaten nur noch über einen Vorgang ändern, jeder Vorgang hängt an einem Auftrag, nur noch die Auftragsansicht; Protokolle als Dokumente mit Siegel, zweistufiger Unterschrift und Nachholen; Prüfergebnis als Auswahlliste; Steuergruppen als Karten, neue Steuermatrix mit Simulation, Übertragungseinrichtung mit übertragenen Meldungen; Import Hekatron DataCenter und Integral-Teilnehmerdaten, mehrere Dateien zugleich, Artikel und Akkus aus dem Import; zweiter Abschluss derselben Prüfung wird Revision; Blockschaltbild: Geräte frei verschieben, Reihenfolge per Ziehen, mehrere Geräte anlegen; Gerätekatalog mit Schraner-Peripherie und weiteren VdS-Nummern.</li>
    <li>Neu in 1.14.0: „Mein Bereich“ als Startseite mit eigenen Kunden, fälligen Wartungen, laufenden und pausierten Vorgängen, Terminen und nahen Fristen; Starten, Pausieren und Fortsetzen mit Zeiten vor Ort als Tabelle; Priorität und Frist am Auftrag; Technikerverwaltung mit Personen ohne Konto und Zusammenführen; Gerätetypen nach Hersteller und neues Geräteverzeichnis; Blockschaltbild nur mit erfasster Feuerwehrperipherie; Inspire-Import, Steuergruppen-Vorschlag mit Freigabe und Netzteil am Modul; Sync-Symbol gelb/rot.</li>
    <li>Neu in 1.13.0: Melder-Matrix mit festem Gruppenkopf (MG, Typ, geprüft/von, Ring) in der Optik des Service Assistant, ein Reiter „Meldegruppen und Melder“, Steuermatrix unter Anlagentechnik, Plan als Popup; Planeditor mit Gerätelisten (geplant ↔ Anlage), Ablage unter Dokumente, Messtabelle und einheitlicher Leiste; Teilnehmerliste je Ring im Blockschaltbild; Felder statt Komma-Listen; Tasten („?“ zeigt sie).</li>
    <li>Neu in 1.12.1: Dokumentation an der Anlage auch ohne Vorgang und im Nachhinein (Anlage › Dokumente › Dokumentation erstellen), Blockschaltbild Ringe aus dem Melderimport an der Anlage oder aus den Meldegruppen, Aufklapplisten am Handy ganz im Bild.</li>
    <li>Neu in 1.12.0: Melderprüfung mit Klickfolge (geprüft → Mangel → nicht möglich → offen) und Menü per Rechtsklick (Bemerkung, ganze Gruppen), Symbole der Meldertypen in der Melder-Matrix, Filter und Zusammenfassungen nach Meldertyp und Primärleitung; Inbetriebnahme: Energieversorgung und Netzteile auf einer Seite, Tabulator durch alle Felder, Unterreiter der Anlage, Bereiche als Baum; Meldegruppen und Melder ohne Komma-Listen; Symbole in Gruppen mit eigener Ordnung; Blockschaltbild ohne Kreuzungen und überlappende Schriften, Zentrale/Peripherie und Ringe getrennt; Planstände mit Revisionsnummer; Ablage beim Auftragsabschluss; schlankere GitHub-Tests.</li>
    <li>Neu in 1.11.0: Blockschaltbild in Blattform aus den Anlagendaten mit Klick-Editor (Kabel, Symbole, Ein-/Ausgänge, Feuerwehrperipherie, Ringe je Zentrale, Abschnitte, Firmenlogo), Plan-Editor mit Voreinstellungen, MG/Nr. und Adresse/SN am Marker, Zoom und Ebenen löschen, Symbole nach BHE, TAB nach Postleitzahl, Reiterleisten mit „Mehr“, Layout ohne Überlappungen auf Handy, Tablet und PC.</li>
    <li>Neu in 1.10.0: geltende TAB der Feuerwehr in den Checklisten (am Objekt, aus dem Ort vorgeschlagen, je Vorgang änderbar, eigene Zuordnung der Orte), Checkliste „Abnahme & Aufschaltung“ in der Inbetriebnahme, aufgeräumte Aufträge (kompakter Kopf, eine Reiterleiste mit „Mehr“, Kennzahlenzeile), Typen nach Hersteller, Quellen nur aus Normen.</li>
    <li>Neu in 1.9.0: Auftrag mit Reitern und Phasen (Übersicht, Termine, Pläne, je Phase ein Reiter, Gesamt), Aufgaben mit Frist und Material, Serientermine mit Teilen und Absagen, Pläne beim Objekt mit eigenen Ebenen, Dokumentstände R01, R02 …, Checklisten für Unterweisung und Übergabe; Prüfpunkte der Inbetriebnahme gestrafft – Anzahl je Meldertyp aus der Melder-Matrix („manuell erfassen“), Schallpunkte im Reiter Schallmessung.</li>
    <li>Neu in 1.8.0: Kunde, Objekt und Anlage werden getrennt angelegt und frei zugeordnet – ein Objekt kann mehrere Kunden mit Rolle (frei, mit Haken „erhält Protokolle“) haben, ein Kunde mehrere Objekte; Vertragskunde an der Anlage, optionaler Kunde am Auftrag; neue Objektseite; Ansprechpartner mit Funktion, am Auftrag als Liste; „＋ Neu“ in jeder Auswahl (Kunde, Objekt, Anlage, Ansprechpartner, Auftragsposition, Lieferschein); Löschen nennt bestehende Verbindungen statt mitzulöschen.</li>
    <li>Neu in 1.7.0: Inbetriebnahme als Arbeitsplatz – Reiter Übersicht (mit Notizen: frei, To-do, fürs Protokoll), Pläne, Anlage (Entwurf: Melder, Meldegruppen, Netzteile, Steuerungen, Bereiche, Komponenten werden in der IBN angelegt und erst beim Abschluss übernommen; Bestand gesperrt, Melder in die IBN holen, Tausch kennzeichnen, Import mit Vorschau Bestand/neu/entfällt), Prüfung (Melder-Matrix mit Prüfumfang, Sammelhaken, Kontrollliste gegen den Ereignisspeicher mit erster Auslösung), Prüfpunkte, Schallmessung (Messpunkte, Schallpegel und STIPA, auf dem Plan), Dokumentation (Dokumente aus den Daten, aus Word/Excel-Vorlagen oder aus Blöcken, Kopf mit drei Kacheln, Unterschrift als Strichdaten, Fertigstellen als PDF) und Bericht (Abschluss mit Bemerkung bei offenen Meldern, Rückfrage zu entfallenden Meldern); Meldertausch als eigener Vorgang (getauschte Melder gelten als ungeprüft, Prüfung zählt im Jahr); Aufträge mit mehreren Anlagen, eigener Auftragsseite mit verknüpften Vorgängen, „＋ Vorgang“, Stunden mit Fahrzone, Material mit Rücklieferung, Lieferscheinen, Aufmaß und Nachweis-Stand; Planbibliothek mit Markern (Melder, Messpunkte, Notizen), Sprung aus der Melder-Matrix per Rechtsklick/Langdruck; Blockschaltbild aus der Ringliste des Melderimports (Esser, Hekatron, Hertek), Netzwerk und abgesetzte Bedienteile; Firmenlogo unter Einstellungen › Dokumente.</li>
    <li>Neu in 1.6.0: Kundenliste importieren neu – Kunden und Anlagen werden über Kunden-Nr., Name, Anschrift, Anlagennummer, Typ und Objekt erkannt (Schreibweisen und Abkürzungen eingeschlossen), Übersicht mit Kacheln als Filter und „vorhanden ↔ importiert“ nebeneinander, Zusammenfassung vor dem Übernehmen, Übernahme ganz oder gar nicht, Importprotokoll; unklare Fälle kommen in die Klärungsliste (Vorgänge › Klärung: gegenüberstellen, Felder wählen, zusammenführen, nur einen behalten – der andere Kunde wird ausgeblendet und seine Anlagen gekündigt –, beide behalten, mögliche Doppel im Bestand suchen); Kündigung fehlender Anlagen nur bei „Liste ist vollständig“ und ausdrücklicher Auswahl, „Kein Wartungsvertrag“ in der Datei nur als Vorschlag (Häkchen, Standard aus), Reaktivierung beim Wiederauftauchen; doppelte Anlagennummern mit Rückfrage (zusätzliche Anlage, später, ggf. ohne Anlagennummer zuordnen); vorhandene Anschriften werden nie überschrieben; Anlagen ohne Wartungsvertrag und Kunden ohne Anlage mit Vertrag nur unter „Ohne Wartungsvertrag“ bzw. „auch ohne Vertrag“; Import und Klärungsliste nur für Projektleiter mit uneingeschränkter Sicht.</li>
    <li>Neu in 1.5.5: Felder je Wartungsintervall (monatlich bis 3-jährlich), Filter überfällig und fällig in 30/90 Tagen, Kundenseite mit weiteren Adressen und Ansprechpartnern (im Auftrag auswählbar), ganze Zeile der Übersicht anklickbar, Kopfzeile und Menü am Handy neu, Tasten zum Reiterwechsel unten, Smartphone koppeln mit QR-Code sowie wählbarer Adresse und Port, Einstellungen „Konto & Geräte“ und „Synchronisierung“, Anlagentypen umbenannt.</li>
    <li>Neu in 1.5.4: Wartungsintervall statt Quartalshaken (Übersicht mit Halbjahres- und Jahresfeld), Suchfenster für Kunde, Objekt und Anlage, „wie Kunde“ beim Objekt, Kalender als Startseite, an der Anlage ein Reiter „Vorgänge“, Anlegen in den Unterreitern von Vorgänge, Prüfpunkte nicht vorhandener Geräte werden gemerkt und ausgeblendet, Ansicht springt nicht mehr, Wischen großzügiger, Einstellungen neu geordnet (Darstellung, Abgleich mit Sperrfrist), Formatierung überarbeitet.</li>
    <li>Neu in 1.5.3: Hauptmenü neu geordnet, „Vorgänge“ (Aufträge und Einsätze) mit Unterreitern, Listen am Handy als Karten mit festem Raster, feste Datenblöcke, Kalender und Menü am Handy, Reiterwechsel per Wischen, „Meine Geräte“, Kopplungscode für Administratoren ohne Freigabe.</li>
    <li>Neu in 1.5.2: Korrekturen aus dem Prüfbericht – Gerätesperre in zwei Stufen, Neu koppeln nur angemeldet oder nach dem Leeren, zwei Geräte-Kennwörter, kein Passwort-Prüfwert auf Geräten, Umbinden mit Abgabe offener Änderungen, abgelehnte Änderungen als Konflikt, Verschlüsselung mit Bindung an den Platz, härtere Sperrfrist mit Restzeit, Bluetooth-Grenzen am Server, https für Geräte.</li>
    <li>Neu in 1.5.1: Abgleich über Netzwerk und Bluetooth (Bluetooth: Stammdaten von selbst, Weiteres je Anlage auf Anforderung, große Dateien über das Netzwerk), Daten auf dem Gerät verschlüsselt, einstellbare Sperrfrist, eigenes Gerät sperren, Kopplungscode anfordern mit Freigabe.</li></ul>
    <p class="mut">${esc(F.KAT.stand)}</p>`;
}
