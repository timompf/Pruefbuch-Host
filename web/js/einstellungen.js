// BMA Servicebuch – Einstellungen: Konto, E-Mail, Benutzer und Rollen, Auswahllisten, Server, Datenübernahme, dieses Gerät
import { A, UI, $, $$, esc, de, dialog, frage, felder, lesen, pflicht, toast, komma, herunterladen, dateiWahl, designAnwenden } from './kern.js';
import * as SP from './speicher.js';
import { S, hol, liste, speichere, api } from './speicher.js';
import * as F from './fach.js';
import { anlagentypenAnsicht } from './katalogeditor.js';
import { vorgabenAnsicht, importvorlagenAnsicht } from './vorgaben.js';
import { mailEinstellungen } from './mail.js';
import { qrSvg } from './qr.js';

const TABS = [['', 'Mein Konto', 0], ['mail', 'E-Mail', 1], ['benutzer', 'Benutzer', 3], ['listen', 'Auswahllisten', 3], ['anlagentypen', 'Anlagentypen', 3], ['vorgaben', 'Vorgaben', 3], ['importvorlagen', 'Importvorlagen', 3], ['server', 'Server und Sicherung', 3], ['uebernahme', 'Datenübernahme', 3], ['geraet', 'Dieses Gerät', 0], ['info', 'Über', 0]];

export function einstellungenAnsicht(el, tab) {
  const T = TABS.filter(t => F.darf(t[2]));
  const akt = T.find(t => t[0] === tab) ? tab : '';
  el.innerHTML = `<h1>Einstellungen</h1><div class="seitenlayout"><nav class="seitenmenue">${T.map(([k, n]) => `<a href="#/einstellungen/${k}" class="${k === akt ? 'aktiv' : ''}">${n}</a>`).join('')}</nav><section class="inhalt" id="einh"></section></div>`;
  ({ '': konto, mail: mailEinstellungen, benutzer, listen, anlagentypen: anlagentypenAnsicht, vorgaben: vorgabenAnsicht, importvorlagen: importvorlagenAnsicht, server, uebernahme, geraet, info }[akt])($('#einh'));
}

function konto(c) {
  c.innerHTML = `<h2>Mein Konto</h2><dl class="daten"><dt>Name</dt><dd>${esc(S.benutzer.name)}</dd><dt>Anmeldename</dt><dd>${esc(S.benutzer.login)}</dd><dt>Rolle</dt><dd>${esc(S.benutzer.rolle)}</dd></dl>
    <h3>Passwort ändern</h3><form id="pwf" class="raster karte">${felder([['alt', 'Bisheriges Passwort', 'text', { pflicht: true }], ['neu', 'Neues Passwort (mindestens 8 Zeichen)', 'text', { pflicht: true }], ['neu2', 'Neues Passwort wiederholen', 'text', { pflicht: true }]])}<p class="fehler"></p><button class="b primaer">Ändern</button></form>
    <p class="mut klein">Rollen: Benutzer (lesen), Techniker (prüfen, Mängel, Einsätze, Anlagen pflegen), Projektleiter (zusätzlich löschen, stornieren, Konflikte), Administrator (Benutzer, Auswahllisten, Sicherung, Datenübernahme).</p>`;
  $$('#pwf input').forEach(i => { i.type = 'password'; });
  $('#pwf').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = $('#pwf .fehler');
    try { pflicht(e.target); if (x.neu !== x.neu2) throw new Error('Die neuen Passwörter stimmen nicht überein.'); const r = await api('passwort', { methode: 'POST', daten: { alt: x.alt, neu: x.neu } }); await SP.sitzungSetzen(r, S.benutzer.login, x.neu); toast('Passwort geändert.'); UI.neuZeichnen(); }
    catch (err) { f.textContent = err.message; }
  });
}

async function benutzer(c) {
  c.innerHTML = '<h2>Benutzer</h2><p class="mut">Lade …</p>';
  let x; try { x = await api('benutzer'); } catch (e) { c.innerHTML = `<h2>Benutzer</h2><p class="hinweis">${esc(e.message)} – die Benutzerverwaltung braucht eine Verbindung zum Server.</p>`; return; }
  c.innerHTML = `<div class="titelzeile"><h2>Benutzer</h2><div class="knopfreihe"><button class="b" data-a="bnZugang">Zugangs-QR für neue Geräte</button><button class="b primaer" data-a="bnNeu">＋ Benutzer</button></div></div>
    <p class="mut">Jede Person bekommt ein Startpasswort und legt beim ersten Anmelden ein eigenes fest. Bitte mindestens zwei Administratoren anlegen.</p>
    ${x.liste.some(b => b.antrag) ? `<div class="karte hinweis"><h3>Offene Registrierungen</h3><table class="liste eng"><tbody>${x.liste.filter(b => b.antrag).map(b => `<tr><td><b>${esc(b.name)}</b> (${esc(b.login)})<br><small class="mut">${de(b.antrag.datum)}${b.antrag.bemerkung ? ' – ' + esc(b.antrag.bemerkung) : ''}</small></td>
      <td><select id="rg-${b.id}" aria-label="Rolle">${F.ROLLEN.map(r => `<option ${r === 'Techniker' ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td><button class="b mini primaer" data-a="rgFrei" data-id="${b.id}">Freigeben</button> <button class="b mini gefahr" data-a="rgAb" data-id="${b.id}">Ablehnen</button></td></tr>`).join('')}</tbody></table></div>` : ''}
    <table class="liste"><thead><tr><th>Name</th><th>Kürzel</th><th>Anmeldename</th><th>Rolle</th><th>Einschränkungen</th><th>Stand</th><th></th></tr></thead><tbody>
    ${x.liste.filter(b => !b.antrag).map(b => `<tr class="${b.aktiv ? '' : 'erledigt'}"><td>${esc(b.name)}</td><td>${esc(b.kuerzel)}</td><td>${esc(b.login)}</td><td>${esc(b.rolle)}</td><td><small>${esc(rechteText(b))}</small></td><td>${b.aktiv ? (b.wechseln ? 'Startpasswort' : 'aktiv') : 'gesperrt'}</td>
    <td><button class="b mini" data-a="bnBearb" data-id="${b.id}" data-w='${esc(JSON.stringify(b))}'>Bearbeiten</button> ${b.rolle !== 'Administrator' ? `<button class="b mini" data-a="bnRechte" data-w='${esc(JSON.stringify(b))}'>Rechte</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
}
const vorschlag = () => { const z = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(12)); return [...r].map(n => z[n % z.length]).join(''); };
async function bnDialog(b) {
  const ok = await dialog(b ? 'Benutzer bearbeiten' : 'Benutzer anlegen', `<div class="raster">${felder([['name', 'Vollständiger Name', 'text', { pflicht: true }], ['kuerzel', 'Kürzel', 'text'], ...(b ? [] : [['login', 'Anmeldename', 'text', { pflicht: true }]]),
    ['rolle', 'Rolle', 'wahl', { werte: F.ROLLEN, pflicht: true }], ...(b ? [['aktiv', 'Aktiv (darf sich anmelden)', 'check']] : []), ['passwort', b ? 'Neues Startpasswort (leer = unverändert)' : 'Startpasswort', 'text', { pflicht: !b, std: b ? '' : vorschlag() }]], b || { rolle: 'Techniker' })}</div>
    <p class="mut klein">Das Startpasswort bitte persönlich weitergeben. Es gilt nur bis zur ersten Anmeldung.</p>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d);
      if (b) return api('benutzer/' + b.id, { methode: 'PUT', daten: x });
      try { await api('benutzer', { methode: 'POST', daten: { ...x, trotzdem: !!d._dp } }); }
      catch (e) { if (e.extra?.doppelt) { d._dp = true; throw new Error('Eine Person mit diesem Namen gibt es schon. Ist es eine andere Person, noch einmal auf „Speichern“ klicken.'); } throw e; }
    }
  });
  if (ok) { toast('Gespeichert.'); UI.neuZeichnen(); }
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
A.bnZugang = async () => {
  let z; try { z = await api('zugang'); } catch (e) { toast(e.message, 'fehler'); return; }
  const adr = [...new Set([location.origin, ...z.adressen])].filter(a => new TextEncoder().encode(a).length <= 62 && !/^https?:\/\/(127\.|localhost)/.test(a));   // der QR-Code fasst 62 Zeichen; die Adresse des Geräte-Dienstes selbst ist für andere Geräte nutzlos
  if (!adr.length) { toast('Für diese Adresse lässt sich kein QR-Code erzeugen (zu lang oder nur auf diesem Gerät gültig). Bitte die Adresse des Servers von Hand weitergeben.', 'fehler'); return; }
  dialog('Zugangs-QR für neue Geräte', `<p>Neue Geräte scannen diesen Code statt die Adresse des Servers zu tippen: mit der Kamera des Handys (öffnet das Servicebuch im Browser) oder in der Android-App unter „Server-QR scannen“.
    Danach meldet sich die Person mit ihrem Konto an${z.registrierung ? ' oder beantragt unter „Registrieren“ einen Zugang, den du hier unter „Offene Registrierungen“ freigibst' : ' (Registrierung neuer Personen: unter Vorgaben einschaltbar)'}. Das Gerät erscheint danach bei dem Konto unter „Angemeldete Geräte“.</p>
    <div class="zugangqr">${adr.map(a => `<figure>${qrSvg(a, '', 46)}<figcaption>${esc(a)}${a === location.origin ? ' <span class="marke blau">diese Adresse</span>' : ''}</figcaption></figure>`).join('')}</div>
    <p class="mut klein">Der Code enthält nur die Adresse des Servers (${esc(z.name)}), keine Zugangsdaten. Bitte auf allen Geräten dieselbe Adresse verwenden.</p>`, { breit: true, knoepfe: '<button class="b primaer" value="ok">Schließen</button>' });
};
A.bnRechte = async el => {
  const b = JSON.parse(el.dataset.w), r = b.rechte || {}, K = liste('kunde').sort((x, y) => x.name.localeCompare(y.name, 'de')), An = F.anlagen(), H = [...new Set(F.anlagen().map(a => a.hersteller).filter(Boolean))].sort();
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
    <datalist id="rc-herl">${[...new Set([...H, ...F.herstellerListe()])].map(h => `<option value="${esc(h)}">`).join('')}</datalist><button type="button" class="b klein" id="rc-herneu">＋ Regel</button></fieldset>`, {
    breit: true, beiOk: async d => {
      const sel = id => [...$('#' + id, d).selectedOptions].map(o => o.value);
      const rechte = { kunden: sel('rc-k'), anlagen: sel('rc-a'), typen: sel('rc-t'), hersteller: sel('rc-h'), zugewiesen: $('#rc-zug', d).checked, ...($('#rc-alle', d).checked ? {} : { taetig: [...d.querySelectorAll('[data-rct]:checked')].map(c => c.dataset.rct), taetigV: 2 }) };
      const her = {};
      for (const tr of d.querySelectorAll('#rc-her tbody tr')) { const h = tr.querySelector('[data-hr="h"]').value.trim(), m = tr.querySelector('[data-hr="m"]').value.trim(); if (!h) continue; her[m ? `${h}|${m}` : h] = [...tr.querySelectorAll('[data-hr="t"]:checked')].map(c => c.value); }
      if (Object.keys(her).length) rechte.taetigHer = her;
      return api('benutzer/' + b.id, { methode: 'PUT', daten: { rechte } });
    }
  });
  if (ok) { toast('Rechte gespeichert. Sie gelten ab dem nächsten Abgleich des Geräts.'); UI.neuZeichnen(); }
};
A.rgFrei = async el => { try { await api('benutzer/' + el.dataset.id, { methode: 'PUT', daten: { aktiv: true, rolle: $('#rg-' + el.dataset.id).value, antrag: null } }); toast('Freigegeben.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.rgAb = async el => { if (!await frage('Registrierung ablehnen', 'Den Antrag löschen?', 'Ablehnen')) return; try { await api('benutzer/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.bnNeu = () => bnDialog(null);
A.bnBearb = el => bnDialog(JSON.parse(el.dataset.w));

function listen(c) {
  const L = F.listen(), NAMEN = { art: 'Wartungsarten', punkt: 'Prüfergebnisse', zustand: 'Anlagenzustände', akku: 'Akkutypen', din: 'Geforderte Überbrückungszeiten BMA (h)', faktor: 'Bemessungsfaktor (Vorbelegung)', emaDin: 'Überbrückungszeiten EMA (h)', frist: 'Austauschfristen Melder (Jahre)', auftragstatus: 'Auftragsstatus', vertrag: 'Vertragsarten', zone: 'Fahrzonen', emaAlarm: 'EMA Alarmtypen', emaMelder: 'EMA Meldertypen' };
  c.innerHTML = `<div class="titelzeile"><h2>Auswahllisten</h2><button class="b primaer" data-a="lsSpeichern">Speichern</button></div><p class="mut">Je Zeile ein Eintrag. Die Ergebnisse „Defekt“, „Eingeschränkt funktionsfähig“ und „Austausch erforderlich“ legen Mängel an und sollten erhalten bleiben.</p>
    <div class="raster">${Object.entries(NAMEN).map(([k, n]) => `<label class="feld"><span>${esc(n)}</span><textarea rows="5" data-liste="${k}">${esc((L[k] || []).join('\n'))}</textarea></label>`).join('')}
    <label class="feld breit"><span>Hersteller und Zentralentypen (je Zeile: Hersteller: Typ, Typ, …)</span><textarea rows="8" data-liste="hersteller">${esc(L.hersteller.map(([h, t]) => `${h}: ${t.join(', ')}`).join('\n'))}</textarea></label></div>`;
}
A.lsSpeichern = () => {
  const o = {};
  for (const t of $$('[data-liste]')) {
    const z = t.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    o[t.dataset.liste] = t.dataset.liste === 'hersteller' ? z.map(s => { const [h, r = ''] = s.split(':'); return [h.trim(), r.split(',').map(x => x.trim()).filter(Boolean)]; }) : z;
  }
  speichere('einstellung', 'listen', o); toast('Auswahllisten gespeichert.');
};

async function server(c) {
  c.innerHTML = '<h2>Server und Sicherung</h2><p class="mut">Lade …</p>';
  let x, k, s, g; try { [x, k, s, g] = await Promise.all([api('serverinfo'), api('konflikte'), api('sicherung'), api('geraete')]); x.geraete = g.liste; } catch (e) { c.innerHTML = `<h2>Server</h2><p class="hinweis">${esc(e.message)}</p>`; return; }
  c.innerHTML = `<h2>Server</h2><dl class="daten"><dt>Version</dt><dd>${esc(x.version)}</dd><dt>Datensätze</dt><dd>${x.datensaetze}</dd><dt>Dateien</dt><dd>${x.dateien[0]} (${komma(x.dateien[1] / 1073741824, 2)} GB)</dd><dt>Freier Platz</dt><dd>${komma(x.frei / 1073741824, 1)} GB</dd><dt>Änderungsstand</dt><dd>${x.seq}</dd></dl>
    <h3>Sicherung</h3><p class="mut">Der Server sichert die Datenbank jede Nacht (Ordner daten/sicherung). Dateien liegen in daten/dateien – bitte den ganzen Ordner „daten“ in die Datensicherung der Firma aufnehmen.</p>
    <p><button class="b" data-a="svSichern">Jetzt sichern</button> <button class="b" data-a="svExport">Alle Daten als JSON exportieren</button></p>
    <table class="liste eng"><tbody>${s.liste.slice(0, 10).map(f => `<tr><td>${esc(f.name)}</td><td>${komma(f.groesse / 1048576, 1)} MB</td></tr>`).join('')}</tbody></table>
    <h3>Gleichzeitige Änderungen (${k.liste.length})</h3><p class="mut">Haben zwei Geräte dasselbe Feld geändert, gilt die spätere Änderung. Der verworfene Wert steht hier und lässt sich übernehmen.</p>
    <table class="liste eng"><thead><tr><th>Zeit</th><th>Datensatz</th><th>Feld</th><th>Verworfen</th><th>Behalten</th><th></th></tr></thead><tbody>
    ${k.liste.map(z => `<tr><td>${de(z.zeit)}</td><td>${esc(z.art)} ${esc(titelVon(z))}</td><td>${esc(z.feld)}</td><td><small>${esc(String(z.verworfen).slice(0, 120))}</small></td><td><small>${esc(String(z.behalten).slice(0, 120))}</small></td>
    <td><button class="b mini" data-a="kfUebernehmen" data-z='${esc(JSON.stringify(z))}'>Verworfenen übernehmen</button> <button class="b mini" data-a="kfErledigt" data-id="${z.id}">Erledigt</button></td></tr>`).join('')}</tbody></table>
    <h3>Angemeldete Geräte</h3><p class="mut">„Abmelden“ beendet die Anmeldung (die Daten bleiben auf dem Gerät, ohne Verbindung ist bis zur Offline-Frist noch eine Anmeldung möglich). „Daten löschen“ leert das Gerät beim nächsten Kontakt mit dem Server – z. B. bei Verlust oder Ausscheiden eines Mitarbeiters. Zusätzlich das Passwort des Benutzers ändern.</p>
    ${geraeteTabelle(x.geraete, true)}
    <h3>Verlauf</h3><table class="liste eng"><tbody>${x.verlauf.map(v => `<tr><td>${de(v.zeit)}</td><td>${esc(v.wer)}</td><td>${esc(v.aktion)}</td><td><small>${esc(v.ziel || '')}</small></td></tr>`).join('')}</tbody></table>`;
}
const geraeteTabelle = (L, admin) => `<table class="liste eng"><thead><tr>${admin ? '<th>Benutzer</th>' : ''}<th>Gerät</th><th>Angemeldet seit</th><th>Zuletzt</th><th></th></tr></thead><tbody>${L.map(g => `<tr><td>${admin ? esc(g.name) + '</td><td>' : ''}${esc(g.geraet || 'Gerät')}${g.dieses ? ' <span class="marke blau">dieses Gerät</span>' : ''}</td><td>${de(g.angelegt)}</td><td>${de(g.zuletzt)}</td>
  <td class="aktionen">${g.loeschen ? '<span class="marke rot">wird gelöscht</span>' : `${g.dieses ? '' : `<button class="b mini" data-a="gtAbmelden" data-k="${esc(g.k)}">Abmelden</button>`}${admin && !g.dieses ? ` <button class="b mini gefahr" data-a="gtFernLoeschen" data-k="${esc(g.k)}">Daten löschen</button>` : ''}`}</td></tr>`).join('')}</tbody></table>`;
A.gtAbmelden = async el => { if (!await frage('Gerät abmelden', 'Die Anmeldung auf diesem Gerät beenden?', 'Abmelden')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'abmelden' } }); toast('Gerät abgemeldet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.gtFernLoeschen = async el => { if (!await frage('Daten auf dem Gerät löschen', 'Das Gerät wird beim nächsten Kontakt mit dem Server abgemeldet und alle Daten darauf werden gelöscht. Noch nicht abgeglichene Änderungen dieses Geräts gehen verloren. Fortfahren?', 'Daten löschen')) return; try { await api('geraete/' + el.dataset.k, { methode: 'POST', daten: { aktion: 'loeschen' } }); toast('Fernlöschung angeordnet.'); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
function titelVon(z) { const r = hol(z.datensatz); if (!r) return ''; if (z.art === 'anlage') return F.anlageTitel(r, true); return r.name || r.titel || r.text?.slice(0, 40) || ''; }
A.svSichern = async () => { try { const r = await api('sicherung', { methode: 'POST' }); toast('Sicherung erstellt: ' + r.datei); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.svExport = async () => { try { const r = await api('export'); herunterladen(`servicebuch-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(r)); } catch (e) { toast(e.message, 'fehler'); } };
A.kfErledigt = async el => { await api('konflikte/' + el.dataset.id, { methode: 'POST' }); UI.neuZeichnen(); };
A.kfUebernehmen = async el => {
  const z = JSON.parse(el.dataset.z), r = hol(z.datensatz);
  if (!r) { toast('Der Datensatz ist nicht mehr vorhanden.', 'fehler'); return; }
  if (!await frage('Wert übernehmen', `Im Feld „${z.feld}“ den verworfenen Wert wiederherstellen?`, 'Übernehmen')) return;
  speichere(z.art, z.datensatz, { [z.feld]: JSON.parse(z.verworfen) }); await api('konflikte/' + z.id, { methode: 'POST' }); toast('Übernommen.'); UI.neuZeichnen();
};

function uebernahme(c) {
  c.innerHTML = `<h2>Datenübernahme aus dem BMA Prüfbuch</h2>
    <p>Im BMA Prüfbuch unter „Datensicherung“ eine Sicherung erzeugen (Datei .json) und hier einlesen. Übernommen werden Kunden, Objekte, Anlagen mit Zentrale, Meldegruppen, Netzteilen und Steuergruppen,
    Mängel mit Fotos, Protokolle (schreibgeschützt), Termine, Aufträge, Bemerkungen, Notizen, Quartalsstände und Auswahllisten. Benutzer müssen neu angelegt werden.</p>
    <p class="mut">Vorhandene Daten bleiben erhalten; gleiche Einträge (gleiche Kennung) werden aktualisiert. Zuerst wird eine Probe angezeigt.</p>
    <p><button class="b primaer" data-a="ubDatei">Sicherung wählen …</button></p><div id="ubinfo"></div>
    <h2>Export eines anderen BMA-Servicebuch-Servers</h2><p>Für einen Umzug oder das Zusammenlegen zweier Server: Auf dem alten Server unter „Server und Sicherung“ den JSON-Export erstellen und hier einlesen. Gleiche Einträge werden feldweise zusammengeführt, abgeschlossene Protokolle bleiben unverändert. Dokumente und Fotos sind nicht Teil des Exports.</p>
    <p><button class="b" data-a="ubServicebuch">Export wählen …</button></p><div id="ubsinfo"></div>
    <h2>Datenbank des Service Assistant</h2><p>Die verschlüsselte Datei <b>bma.enc</b> aus dem Programmordner des Service Assistant wählen und das Datenbank-Passwort eingeben. Übernommen werden Kunden, Objekte/Anlagen mit Meldegruppen, Ansteuerungen, Akkus,
    Steuermatrix, Bereichen und QR-Kennung (alte Anlagenschilder funktionieren weiter), Mängel, Aufträge, Termine, Prüfungen und Vorgänge (als kurze Protokolle) sowie abgelegte Dokumente. Das Entschlüsseln dauert je MB einige Sekunden.</p>
    <div class="raster"><label class="feld"><span>Datei bma.enc</span><input type="file" id="sa-datei" accept=".enc"></label><label class="feld"><span>Datenbank-Passwort</span><input type="password" id="sa-pw" autocomplete="off"></label></div>
    <p><button class="b primaer" data-a="saProbe">Prüfen</button></p><div id="sainfo"></div>`;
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
A.saProbe = async () => {
  const f = $('#sa-datei').files[0], pw = $('#sa-pw').value, info = $('#sainfo');
  if (!f || !pw) { toast('Bitte Datei und Passwort angeben.', 'fehler'); return; }
  info.innerHTML = '<p class="mut">Entschlüssele und prüfe …</p>';
  try {
    const daten = { datei: await b64(f), passwort: pw }, r = await api('import/serviceassistant?probe=1', { methode: 'POST', daten }), b = r.bericht;
    const N = { kunde: 'Kunden', objekt: 'Objekte', anlage: 'Anlagen', mangel: 'Mängel', auftrag: 'Aufträge', termin: 'Termine', pruefung: 'Prüfungen', einsatz: 'Vorgänge', dateien: 'Dokumente' };
    info.innerHTML = `<div class="karte"><h3>Probe: ${esc(f.name)}</h3><ul>${Object.entries(b.anzahl).map(([k, v]) => `<li>${v} ${esc(N[k] || k)}</li>`).join('')}</ul>${b.hinweise.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}<button class="b primaer" id="sajetzt">Jetzt übernehmen</button></div>`;
    $('#sajetzt').onclick = async () => { try { $('#sajetzt').disabled = true; info.insertAdjacentHTML('beforeend', '<p class="mut">Übernehme …</p>'); const x = await api('import/serviceassistant', { methode: 'POST', daten }); info.innerHTML = `<p class="ok">Übernommen: ${Object.entries(x.bericht.anzahl).map(([k, v]) => `${v} ${N[k] || k}`).join(', ')}.</p>`; SP.abgleich(true); } catch (e) { info.insertAdjacentHTML('beforeend', `<p class="fehler">${esc(e.message)}</p>`); } };
  } catch (e) { info.innerHTML = `<p class="fehler">${esc(e.message)}</p>`; }
};
async function geraet(c) {
  const w = await SP.warteschlange(), gd = await SP.geraetStatus();
  c.innerHTML = `<h2>Dieses Gerät</h2><dl class="daten"><dt>Verbindung</dt><dd>${S.online ? 'online' : 'offline'}</dd><dt>Letzter Abgleich</dt><dd>${esc(S.zuletzt || 'noch keiner')}</dd><dt>Ausstehende Änderungen</dt><dd>${S.offen}</dd>
    <dt>Wartende Dateien</dt><dd>${w.length}</dd><dt>Offline-Start</dt><dd>${isSecureContext && 'serviceWorker' in navigator ? 'möglich (https bzw. localhost)' : 'nicht möglich – dafür muss der Server über https erreichbar sein'}</dd></dl>
    <p><button class="b" data-a="syncJetzt">Jetzt abgleichen</button> <button class="b" data-a="gtVoll">Alles neu vom Server laden</button> <button class="b" data-a="gtInstall" ${window._installEvt ? '' : 'hidden'}>Als App installieren</button></p>
    ${gd ? `<h3>${gd.app ? 'Android-App' : 'Geräte-Dienst'}</h3><p id="gt-server">Die Oberfläche läuft auf diesem Gerät (Start ohne Netz möglich) und gleicht mit dem Server <b>${esc(gd.server)}</b> ab${gd.fingerabdruck ? ' (Zertifikat fest hinterlegt)' : ''}. Die Adresse lässt sich nach dem Abmelden auf der Anmeldeseite ändern.</p>` : ''}
    <h3>Datenumfang dieses Geräts</h3><p><label>Auf dieses Gerät laden: <select data-c="gtUmfang" id="gt-umfang" aria-label="Datenumfang"><option value="">alles, was für mich freigegeben ist</option><option value="zugewiesen" ${S.umfang === 'zugewiesen' ? 'selected' : ''}>nur meine Anlagen (zuständiger Techniker, dazu Anlagen mit eigenem Termin in den nächsten Tagen)</option></select></label></p>
    <p class="mut klein">${S.umfang === 'zugewiesen' ? `Zusätzlich nachgeladen: ${S.plus.length} Anlage(n) – z. B. durch den Scan einer Anlagenkennung. ` : ''}Weniger Daten bedeuten schnelleren Abgleich und weniger Kundendaten auf dem Gerät. Eine andere Anlage holt der Scan ihrer Kennung (Übersicht › „QR scannen“) nach, soweit sie für dich freigegeben ist.</p>
    <p><button class="b" data-a="gtBereinigen">Lokale Daten bereinigen …</button></p>
    <p class="mut klein">Alle Daten liegen zusätzlich auf diesem Gerät, damit ohne Verbindung weitergearbeitet werden kann. iPhone: nur die App auf dem Home-Bildschirm behält die Daten dauerhaft.
    Jede Adresse des Servers (Name oder IP-Adresse) hat im Browser einen eigenen Speicher – bitte immer dieselbe Adresse verwenden.</p>
    <h3>Darstellung</h3><div class="raster">${(() => { const d = designAnwenden(); const w = (k, t, L) => `<label class="feld"><span>${t}</span><select data-c="gtDesign" data-k="${k}">${L.map(([v, x]) => `<option value="${v}" ${(d[k] || '') === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
      return w('modus', 'Farbmodus', [['', 'Automatisch (wie das Gerät)'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]) + w('farbe', 'Design', [['', 'Standard (Mattrot)'], ['marine', 'Marine (Mattblau)'], ['gruen', 'Mattgrün'], ['apricot', 'Apricot']]) + w('form', 'Form', [['', 'Wie das Design'], ['rund', 'Rund'], ['eckig', 'Eckig']]); })()}</div><p class="mut klein">Gilt für dieses Gerät.</p>
    <h3>Automatisch abmelden</h3><p><label>Nach <select data-c="gtSperre" aria-label="Automatisch abmelden">${[[0, 'nie'], [5, '5 Minuten'], [15, '15 Minuten'], [30, '30 Minuten'], [60, '1 Stunde'], [240, '4 Stunden']].map(([v, t]) => `<option value="${v}" ${v === sperreMin() ? 'selected' : ''}>${t}</option>`).join('')}</select> ohne Eingabe abmelden</label> <small class="mut">(gilt nur für dieses Gerät, empfohlen für gemeinsam genutzte Tablets)</small></p>
    <h3>Abgleich ohne Netz</h3><p class="mut">Ohne Verbindung zum Server lassen sich die noch nicht abgeglichenen Änderungen (${S.offen}) und wartenden Dateien als Datei speichern und z. B. per USB-Stick, E-Mail oder Bluetooth-Dateiübertragung an ein Gerät mit Verbindung geben. Dort unter „Abgleichsdatei einlesen“ übernehmen. Die Änderungen bleiben hier gespeichert und werden beim nächsten Abgleich ohne Doppelungen gesendet.</p>
    <p><button class="b" data-a="gtDateiAus">Änderungen als Datei speichern</button> <button class="b" data-a="gtDateiEin">Abgleichsdatei einlesen</button></p>
    <h3>Meine angemeldeten Geräte</h3><div id="meinegeraete"><p class="mut">${S.online ? 'Lade …' : 'Nur mit Verbindung zum Server sichtbar.'}</p></div>
    <h3>Gerät weitergeben</h3><p class="mut">Löscht alle Kunden-, Anlagen- und Prüfdaten auf diesem Gerät. Was noch nicht abgeglichen ist, geht dabei verloren.</p>
    <button class="b gefahr" data-a="gtLeeren">Abmelden und Daten auf diesem Gerät löschen</button>`;
  if (S.online && !S.nurLokal) api('geraete').then(r => { const z = $('#meinegeraete'); if (z) z.innerHTML = geraeteTabelle(r.liste, false); }).catch(() => {});
}
A.gtLeeren = async () => {
  if (!await frage('Daten auf diesem Gerät löschen', `${S.offen || S.warte ? `Achtung: ${S.offen + S.warte} Änderungen bzw. Dateien sind noch nicht abgeglichen und gehen verloren. ` : ''}Alle Daten dieses Geräts löschen und abmelden?`, 'Löschen')) return;
  await SP.geraetLeeren(); location.hash = '#/'; location.reload();
};
A.gtVoll = () => SP.abgleich(true).then(() => toast('Neu geladen.'));
A.gtUmfang = async el => { if (!S.online) { toast('Dafür ist eine Verbindung zum Server nötig.', 'fehler'); el.value = S.umfang; return; } await SP.umfangSetzen(el.value); toast(el.value ? 'Es bleiben nur deine Anlagen auf dem Gerät.' : 'Alle freigegebenen Anlagen werden geladen.'); UI.neuZeichnen(); };
/** Lokale Datenbank bereinigen: die Kopie auf dem Gerät verwerfen und danach nur das Gewählte neu laden. Nicht abgeglichene Änderungen bleiben. */
A.gtBereinigen = async () => {
  if (!S.online || S.nurLokal) { toast('Bereinigen geht nur mit Verbindung zum Server – sonst wäre das Gerät danach leer.', 'fehler'); return; }
  const w = await dialog('Lokale Daten bereinigen', `<p>Die Kopie der Daten auf diesem Gerät wird verworfen und neu vom Server geladen. ${S.offen || S.warte ? `<b>${S.offen + S.warte} noch nicht abgeglichene Änderungen bzw. Dateien bleiben erhalten</b> und werden danach gesendet.` : 'Es gibt keine nicht abgeglichenen Änderungen.'}</p>
    <fieldset class="feld"><legend>Danach neu laden</legend><label class="radio"><input type="radio" name="bu" value="" ${S.umfang ? '' : 'checked'}> alles, was für mich freigegeben ist</label><br>
    <label class="radio"><input type="radio" name="bu" value="zugewiesen" ${S.umfang ? 'checked' : ''}> nur meine Anlagen (zuständiger Techniker, Termine der nächsten Tage)</label><br>
    <label class="check"><input type="checkbox" id="bu-plus" ${S.plus.length ? 'checked' : 'disabled'}> dazu die ${S.plus.length} einzeln nachgeladenen Anlagen behalten</label></fieldset>`, { okText: 'Bereinigen', beiOk: d => ({ umfang: d.querySelector('[name=bu]:checked').value, plus: d.querySelector('#bu-plus').checked }) });
  if (!w) return;
  try { const n = await SP.bereinigen(w.umfang, w.plus); toast(`Bereinigt: ${n} Datensätze verworfen, Stand neu vom Server geladen.`); } catch (e) { toast(e.message, 'fehler'); }
  UI.neuZeichnen();
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._installEvt = e; });
A.gtInstall = () => window._installEvt?.prompt();

function info(c) {
  c.innerHTML = `<h2>Über das BMA Servicebuch</h2><p>Version 1.4.0${window.SBAndroid?.version ? ` (Android-App ${esc(window.SBAndroid.version())})` : ''} – Zusammenführung von <b>BMA Prüfbuch</b> (V97) und <b>Service Assistant</b> (v86, ergänzt um v87–v89), neu aufgebaut.</p>
    <ul><li>Aus dem Prüfbuch: Kundenübersicht mit Quartalsfarben, alle Anlagentypen (BMA, EMA, RWA, SAA/ELA, Feststellanlage, Sicherheitsbeleuchtung), Prüfpunktkataloge mit „gilt für Wartung/Inspektion“, Inbetriebnahme, Ab- und Anmeldung der ÜE, Netzteilrechnung, Offline-Betrieb mit Server, Dokumentablage.</li>
    <li>Aus dem Service Assistant: Melder-Matrix, Steuermatrix, Mithören der Schnittstelle, Import von Melderlisten und Ereignisspeichern (Esser, Hekatron, Hertek, Notifier), Ereignisabgleich, Einsätze mit Unterschrift, Montageplanung, Unterweisung, Aufträge mit Positionen und Verlauf, Kalender mit eigenen Terminen, Listen und Auswertungen, Statistik, Steuergruppen mit Einheiten, Geräteverwaltung mit Fernlöschung.</li>
    <li>Neu in 1.4 (aus dem Service Assistant v87–v89): Protokolle nachträglich bearbeiten (Revisionen R01, R02 …), Einsatzart Abnahme, interne Aufträge und Folgeschritte im selben Auftrag, EP-Positionen, Reiter der Auftragsseite, Pläne als PDF,
    Mail-Versand mit Versandnachweis, Codes live scannen, Datenumfang je Gerät, Tätigkeiten je Hersteller und Fabrikat, Android-App und Geräte-Dienst.</li></ul>
    <p class="mut">${esc(F.KAT.stand)}</p>`;
}
