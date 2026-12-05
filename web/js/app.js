// BMA Servicebuch – Start, Anmeldung, Navigation, Übersicht (Wartungsverzeichnis), Kunden/Objekte/Anlagen, Termine, Mängel
import { A, UI, $, $$, esc, de, heute, fristRest, dialog, frage, felder, lesen, pflicht, toast, klein, sortDe, jahrVon, quartalVon, mehrzahl, btListe, btAuswahl, btGewaehlt } from './kern.js';
import * as SP from './speicher.js';
import { S, hol, liste, speichere, loesche, api, beobachte } from './speicher.js';
import * as F from './fach.js';
import { anlageAnsicht, posText } from './anlage.js';
import { pruefungAnsicht, pruefungStarten } from './pruefung.js';
import { ibnAnsicht } from './ibn.js';
import { einsatzAnsicht, einsaetzeListe, einsaetzeTabelle } from './einsatz.js';
import { einstellungenAnsicht } from './einstellungen.js';
import { kundenImportAnsicht } from './kundenimport.js';
import { wikiAnsicht, wikiLaden } from './wiki.js';
import { qrOeffnen } from './qr.js';
import { listenAnsicht, kalenderAnsicht, statistikAnsicht, eigenerTermin } from './listen.js';
import { intervallVon } from './kundenplan.js';

const haupt = () => $('#haupt');
let aktuelleAnsicht = null;

// ---------------------------------------------------------------- Start
async function boot() {
  try { await SP.start(); } catch (e) { document.body.innerHTML = `<p class="fehlerseite">Der Speicher dieses Browsers ist nicht verfügbar (${esc(e.message)}). Bitte einen aktuellen Browser verwenden und das private Fenster verlassen.</p>`; return; }
  await F.katalogLaden(); wikiLaden();
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  SP.beiAbmeldung(() => anmeldung('Bitte erneut anmelden.'));
  beobachte((ids, quelle) => {
    if (quelle === 'status') return chip();
    if (ids?.includes?.('katalog')) F.katalogAnwenden();
    if (quelle === 'server' || quelle === 'abgleich') neuZeichnenBald();
  });
  addEventListener('hashchange', zeigen);
  document.addEventListener('click', klick);
  document.addEventListener('change', e => { const a = e.target.closest('[data-c]'); if (a && A[a.dataset.c]) A[a.dataset.c](a, e); });
  document.addEventListener('input', e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, e); });
  sperreStarten();
  if (!S.token || !S.benutzer) return anmeldung();
  if (S.benutzer.wechseln) return passwortPflicht();
  appStarten();
}
function klick(e) {
  const a = e.target.closest('[data-a]');
  if (a && A[a.dataset.a]) { e.preventDefault(); A[a.dataset.a](a, e); }
}
async function appStarten() {
  rahmen();
  zeigen();
  SP.abgleich();
  technikerHolen();
  // Administrator und Projektleiter: auf wartende Kopplungsanfragen hinweisen (Freigabe unter Einstellungen › Dieses Gerät bzw. Benutzer)
  if (!S.geraet && F.ROLLEN.indexOf(S.benutzer?.rolle) >= 2) api('kopplung/anfragen').then(r => { const n = r.liste.filter(a => a.status === 'offen').length; if (n) toast(`${mehrzahl(n, 'Kopplungsanfrage wartet', 'Kopplungsanfragen warten')} auf deine Freigabe (Einstellungen › Dieses Gerät).`); }).catch(() => {});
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
async function technikerHolen() {
  try { const i = await api('ich'); if (i.benutzer) { S.benutzer = { ...S.benutzer, ...i.benutzer }; await SP.metaSetz('sitzung', { token: S.token, benutzer: S.benutzer, kennung: S.kennung }); } if (i.server) await SP.serverMerken(i.server); } catch (e) { /* offline */ }
  try { const x = await api('techniker'); F.technikerSetzen(x.liste); await SP.metaSetz('techniker', x.liste); }
  catch (e) { F.technikerSetzen((await SP.metaHol('techniker')) || []); }
}

// Automatisch abmelden nach einer einstellbaren Zeit ohne Eingabe (je Gerät, Einstellungen › Dieses Gerät; wie im Service Assistant)
let letzteEingabe = Date.now();
function sperreStarten() {
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { letzteEingabe = Date.now(); }, { passive: true, capture: true });
  setInterval(async () => {
    let min = 0; try { min = +localStorage.getItem('servicebuch-sperre') || 0; } catch (e) { }
    // Offline-Frist: läuft sie während der Sitzung ab, endet die Sitzung (Service Assistant v87); Anmelden geht dann nur mit Verbindung zum Server
    if (S.token && !document.body.classList.contains('anmeldeseite') && !S.laeuft && await SP.fristAbgelaufen()) {
      await SP.abgleich(); if (await SP.fristAbgelaufen()) { await SP.abmelden(); $$('dialog[open]').forEach(d => d.close()); location.hash = '#/'; anmeldung('Die Sperrfrist ist abgelaufen: Seit dem letzten Kontakt mit dem Server ist zu viel Zeit vergangen. Bitte mit Verbindung zum Server neu anmelden. Nicht abgeglichene Änderungen bleiben auf diesem Gerät gespeichert.'); return; }
    }
    if (!min || !S.token || document.body.classList.contains('anmeldeseite') || Date.now() - letzteEingabe < min * 60000) return;
    if (document.activeElement?.closest?.('dialog[open]') && $('dialog[open] canvas')) return;     // nicht mitten in einer Unterschrift
    await SP.abmelden(); $$('dialog[open]').forEach(d => d.close()); location.hash = '#/';
    anmeldung(`Nach ${min} Minuten ohne Eingabe automatisch abgemeldet. Nicht abgeglichene Änderungen bleiben auf diesem Gerät gespeichert.`);
  }, 30000);
}

// ---------------------------------------------------------------- Anmeldung
async function anmeldung(meldung = '', ohneServer = false) {
  try { const h = sessionStorage.getItem('servicebuch-hinweis'); if (h) { meldung = meldung || h; sessionStorage.removeItem('servicebuch-hinweis'); } } catch (e) { }
  let status = null;
  const g = await SP.geraetStatus();            // Android-App oder geraet.py: das Servicebuch läuft vollständig auf diesem Gerät und ist mit dem Server gekoppelt
  if (g && !g.eingerichtet && (S.kennung || S.token)) await SP.lokalVerwerfen();      // Gerät wurde geleert (auch aus der Ferne): alte Kopie der Oberfläche verwerfen
  if (g && !g.eingerichtet && !ohneServer) return koppelSeite(g, meldung);
  try { const r = await fetch('/api/status', { cache: 'no-store' }); if (r.ok) status = await r.json(); } catch (e) { }
  document.body.className = 'anmeldeseite';
  if (status && !status.eingerichtet) {
    document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1><p>${g ? 'Dieses Gerät ohne Server verwenden: Lege ein Konto für dieses Gerät an. Alle Daten bleiben dann nur hier. Später lässt es sich mit einem Server koppeln – der vorhandene Bestand geht dabei an den Server, die Konten kommen von dort.' : 'Erster Start: Lege den ersten Administrator an. Weitere Personen legt der Administrator danach unter Einstellungen › Benutzer an.'}</p>
      <form id="einr">${felder([['name', 'Vollständiger Name', 'text', { pflicht: true }], ['login', 'Anmeldename', 'text', { pflicht: true }], ['passwort', 'Passwort (mindestens 8 Zeichen)', 'text', { pflicht: true }], ['geraet', 'Name dieses Geräts', 'text', { std: geraetName() }]])}
      <p class="fehler"></p><div class="knopfreihe">${g ? '<button type="button" class="b" id="einr-zur">Zurück zum Koppeln</button>' : ''}<button class="b primaer">Einrichten</button></div></form></main>`;
    $('#einr-zur')?.addEventListener('click', () => anmeldung());
    $('#f-passwort').type = 'password';
    $('#einr').addEventListener('submit', async e => {
      e.preventDefault(); const x = lesen(e.target), f = $('.fehler');
      try { pflicht(e.target); const r = await api('einrichten', { methode: 'POST', daten: x }); await SP.sitzungSetzen(r, x.login, x.passwort); location.hash = '#/'; document.body.className = ''; appStarten(); }
      catch (err) { f.textContent = err.message; }
    });
    return;
  }
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}
    <form id="anm">${felder([['login', 'Anmeldename', 'text', { pflicht: true }], ['passwort', 'Passwort', 'text', { pflicht: true }]])}
    <p class="fehler" aria-live="polite"></p><button class="b primaer">Anmelden</button></form>
    <p class="mut klein">${g ? (g.frist ? 'Die Sperrfrist ist abgelaufen: Die Daten bleiben verschlüsselt, bis du dich mit Verbindung zum Server anmeldest (Netzwerk, VPN oder Bluetooth).' : `Anmelden und Arbeiten gehen auch ohne Verbindung zum Server${g.gekoppelt && g.offline_tage ? ` – bis ${g.offline_tage} Tage nach dem letzten Kontakt (Sperrfrist, ${fristRest(g.frist_rest)})` : ''}. Die Daten liegen verschlüsselt auf dem Gerät.`) : status ? 'Server erreichbar.' : 'Keine Verbindung zum Server – Anmeldung ist nur möglich, wenn sich dieser Benutzer auf diesem Gerät schon einmal mit Verbindung angemeldet hat.'}</p>
    ${status?.registrierung ? '<p><button type="button" class="b" data-a="registrieren">Noch kein Zugang? Registrieren</button></p>' : ''}
    ${g ? `<p class="mut klein" id="geraetserver">${g.gekoppelt ? `Dieses Gerät ist an das Konto von <b>${esc(g.gebunden || '?')}</b> gebunden und mit ${esc(g.server)} gekoppelt${g.zuletzt ? ` (letzter Abgleich ${esc(de(g.zuletzt))})` : ''}.${g.fehler ? ` <span class="fehler">${esc(g.fehler)}</span>` : ''}` : 'Dieses Gerät arbeitet ohne Server.'} <button type="button" class="b mini" data-a="geraetKoppeln">${g.gekoppelt ? 'Neu koppeln' : 'Mit Server koppeln'}</button></p>` : ''}</main>`;
  if (g?.login && !$('#f-login').value) $('#f-login').value = g.login;
  $('#f-passwort').type = 'password'; $('#f-passwort').autocomplete = 'current-password'; $('#f-login').autocomplete = 'username';
  if (matchMedia('(pointer: fine)').matches) $('#f-login').focus();      // am Handy nicht sofort die Tastatur öffnen
  $('#anm').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = $('.fehler');
    try {
      pflicht(e.target);
      try {
        const r = await api('anmelden', { methode: 'POST', daten: { ...x, geraet: geraetName() } });
        await SP.sitzungSetzen(r, x.login, x.passwort);
      } catch (err) {
        if (err.code) throw err;                // Server hat geantwortet (z. B. falsches Passwort)
        await SP.offlineAnmelden(x.login, x.passwort);
        toast('Ohne Verbindung angemeldet. Der Abgleich startet, sobald der Server erreichbar ist.');
      }
      document.body.className = '';
      if (S.benutzer.wechseln) return passwortPflicht();
      appStarten();
    } catch (err) { f.textContent = err.message; }
  });
}
/** Gerät (Android-App, geraet.py) mit dem Server koppeln – über das Netzwerk oder über Bluetooth: Kopplungs-QR scannen oder Adresse bzw. PC und
 *  Einmal-Code eintippen. Wer noch keinen Code hat, fordert ihn hier mit seinem Konto an; nach der Freigabe koppelt sich das Gerät selbst. */
async function koppelSeite(g, meldung = '', zurueck = false) {
  document.body.className = 'anmeldeseite';
  if (g.anfrage) return anfrageSeite(g, meldung);
  const bt = btListe();
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}<p><b>Gerät mit dem Server koppeln.</b> Dafür brauchst du einen Einmal-Code für dein Konto:
    Dein Administrator zeigt ihn als QR-Code (Einstellungen › Benutzer › „Gerät koppeln“) – oder du forderst ihn unten selbst an.</p>
    <form id="kop">${bt ? `<fieldset class="feld"><legend>Verbindung zum Server</legend><label class="radio"><input type="radio" name="weg" value="netz" checked> Netzwerk (WLAN, VPN)</label> <label class="radio"><input type="radio" name="weg" value="bt"> Bluetooth (PC in der Nähe, ohne Netzwerk)</label></fieldset>` : ''}
    <div data-weg="netz">${felder([['url', 'Adresse des Servers', 'text', { platz: 'z. B. http://servicebuch:8080', std: g.server && !g.server.startsWith('Bluetooth') ? g.server : '' }]])}</div>
    ${bt ? `<div data-weg="bt" hidden><label class="feld"><span>PC mit dem Servicebuch (in Android per Bluetooth gekoppelt)</span>${btAuswahl('kop-bt', g.bt?.adresse)}</label></div>` : ''}
    ${felder([['code', 'Kopplungscode (8 Zeichen)', 'text', { platz: 'ABCD-2345' }], ['name', 'Name dieses Geräts', 'text', { std: geraetName() }]])}
    <p class="fehler" aria-live="polite"></p><div class="knopfreihe"><button type="button" class="b" id="kop-qr">Kopplungs-QR scannen</button><button class="b primaer">Koppeln</button></div>
    <details id="kop-anf"><summary>Noch keinen Code? Code anfordern</summary><p class="mut">Mit Anmeldename und Passwort deines Kontos. Administrator oder Projektleiter geben die Anfrage frei – danach erhält dieses Gerät einmalig einen Einmal-Code und koppelt sich damit von selbst.</p>
    ${felder([['alogin', 'Anmeldename', 'text'], ['apw', 'Passwort', 'text']])}<button type="button" class="b" id="kop-anfordern">Code anfordern</button></details></form>
    <p class="mut klein">Nach dem Koppeln liegen Konto, Kundendaten und Dokumente verschlüsselt auf diesem Gerät: Es lässt sich ohne Verbindung in vollem Umfang nutzen und gleicht von selbst ab, sobald der Server erreichbar ist.
    Über Bluetooth kommen von selbst nur Stammdaten; alles Weitere wird je Anlage angefordert, größere Bilder und PDFs kommen über das Netzwerk.</p>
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
  const f = $('#kop > .fehler'), mitZertifikat = async (tun, daten) => {
    try { return await tun(daten); }
    catch (e) {
      if (!(e.extra?.zertifikat && e.extra.fingerabdruck)) throw e;
      const fp = e.extra.fingerabdruck.replace(/(..)(?=.)/g, '$1:').toUpperCase();
      f.textContent = '';
      if (await frage('Zertifikat des Servers', `${e.message} Fingerabdruck (SHA-256): ${fp}. Diesem Server dauerhaft vertrauen?`, 'Vertrauen')) return tun({ ...daten, vertrauen: true, fingerabdruck: e.extra.fingerabdruck });
      return null;
    }
  };
  const koppeln = async daten => {
    f.textContent = 'Kopple …';
    try {
      let x;
      try { x = await mitZertifikat(SP.geraetKoppeln, daten); }
      catch (e) {      // eingerichtetes Gerät ohne Anmeldung des gebundenen Kontos: nur als neues Gerät nach dem Leeren
        if (!e.extra?.leeren) throw e;
        f.textContent = '';
        if (!await frage('Gerät leeren und neu koppeln', `${e.message} Alle Daten und Konten auf diesem Gerät werden gelöscht; danach koppelt es als neues Gerät.`, 'Leeren und koppeln')) return;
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
    const u = await codeScan({ titel: 'Kopplungs-QR scannen', hinweis: 'Den QR-Code in das Bild halten, den der Administrator unter Einstellungen › Benutzer › „Gerät koppeln“ anzeigt.', pruef: t => /^https?:\/\/[^\s#]+#k=[A-Za-z0-9-]{8,9}(&f=[0-9a-fA-F]{16,64})?$/.test(t.trim()) ? t.trim() : null });
    if (u) { $('#f-url').value = u.replace(/\/?#k=.*$/, ''); $('#f-code').value = u.replace(/^.*#k=/, '').replace(/&.*$/, ''); koppeln({ name: $('#f-name').value, qr: u }); }
  });
}
/** Die Anfrage wartet auf die Freigabe: regelmäßig nachfragen; ist sie freigegeben, hat sich das Gerät schon selbst gekoppelt */
let anfrageTakt = null;
async function anfrageSeite(g, meldung = '') {
  clearInterval(anfrageTakt);
  document.body.className = 'anmeldeseite';
  document.body.innerHTML = `<main class="anmelden"><h1>BMA Servicebuch</h1>${meldung ? `<p class="hinweis">${esc(meldung)}</p>` : ''}<p><b>Kopplungscode angefordert.</b> <span id="anf-text">Die Anfrage wartet auf die Freigabe durch Administrator oder Projektleiter.</span></p>
    <p class="mut">Sobald sie freigegeben ist, holt dieses Gerät den Einmal-Code ab und koppelt sich von selbst. Die Seite fragt alle paar Sekunden nach – das Gerät muss den Server dafür erreichen.</p>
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
async function passwortPflicht() {
  document.body.className = 'anmeldeseite';
  document.body.innerHTML = `<main class="anmelden"><h1>Eigenes Passwort festlegen</h1><p>${esc(S.benutzer.name)}, bitte lege jetzt dein persönliches Passwort fest (mindestens 8 Zeichen). Das Startpasswort gilt danach nicht mehr.</p>
    <form id="pw">${felder([['alt', 'Startpasswort', 'text', { pflicht: true }], ['neu', 'Neues Passwort', 'text', { pflicht: true }], ['neu2', 'Neues Passwort wiederholen', 'text', { pflicht: true }]])}<p class="fehler"></p><button class="b primaer">Speichern</button></form></main>`;
  $$('input').forEach(i => { i.type = 'password'; });
  $('#pw').addEventListener('submit', async e => {
    e.preventDefault(); const x = lesen(e.target), f = $('.fehler');
    try {
      pflicht(e.target); if (x.neu !== x.neu2) throw new Error('Die beiden neuen Passwörter stimmen nicht überein.');
      const r = await api('passwort', { methode: 'POST', daten: { alt: x.alt, neu: x.neu, geraet: geraetName() } });
      await SP.sitzungSetzen(r, S.benutzer.login, x.neu); document.body.className = ''; appStarten();
    } catch (err) { f.textContent = err.message; }
  });
}
A.abmelden = async () => { if (S.offen && !await frage('Abmelden', `${mehrzahl(S.offen, 'Änderung ist', 'Änderungen sind')} noch nicht mit dem Server abgeglichen. Sie bleiben auf diesem Gerät gespeichert und werden nach der nächsten Anmeldung gesendet.`, 'Trotzdem abmelden')) return; await SP.abmelden(); location.hash = '#/'; anmeldung(); };

// ---------------------------------------------------------------- Rahmen und Navigation
const MENUE = [['#/', 'Übersicht'], ['#/maengel', 'Mängel'], ['#/kalender', 'Kalender'], ['#/termine', 'Termine'], ['#/einsaetze', 'Einsätze'], ['#/auftraege', 'Aufträge'], ['#/listen', 'Listen'], ['#/statistik', 'Statistik'], ['#/wiki', 'Wiki'], ['#/einstellungen', 'Einstellungen']];
function rahmen() {
  document.body.innerHTML = `<a class="sprung" href="#haupt">Zum Inhalt</a><header class="kopf"><a class="marke" href="#/">BMA Servicebuch</a>
    <nav aria-label="Hauptmenü">${MENUE.map(([h, t]) => `<a href="${h}" data-nav="${h}">${t}</a>`).join('')}</nav>
    <button class="chip" id="chip" data-a="syncJetzt" title="Abgleich mit dem Server"></button>
    <span class="wer">${esc(S.benutzer.name)} <small>${esc(S.benutzer.rolle)}</small></span><button class="b klein" data-a="abmelden">Abmelden</button></header>
    <main id="haupt" tabindex="-1"></main>`;
  chip();
}
function chip() {
  const c = $('#chip'); if (!c) return;
  let t, k;
  if (S.laeuft) { t = 'Abgleich läuft …'; k = 'blau'; }
  else if (!S.online) { t = `Offline${S.offen ? ' · ' + S.offen + ' ausstehend' : ''}`; k = 'grau'; }
  else if (S.fehler) { t = 'Fehler beim Abgleich'; k = 'rot'; }
  else if (S.offen || S.warte) { t = `${S.offen + S.warte} ausstehend`; k = 'gelb'; }
  else { t = 'Abgeglichen'; k = 'gruen'; }
  c.textContent = t; c.className = 'chip ' + k;
  c.title = (S.fehler ? S.fehler + '\n' : '') + (S.zuletzt ? 'Zuletzt abgeglichen: ' + S.zuletzt : 'Noch nicht abgeglichen') + (S.warte ? `\n${S.warte} Datei(en) warten auf das Hochladen` : '');
}
A.syncJetzt = () => SP.abgleich();
A.registrieren = async () => {
  const ok = await dialog('Zugang beantragen', `<p class="mut">Ein Administrator prüft den Antrag und gibt den Zugang frei.</p><div class="raster">${felder([['name', 'Vor- und Nachname', 'text', { pflicht: true, max: 80 }], ['login', 'Anmeldename', 'text', { pflicht: true, max: 40, platz: 'z. B. m.muster' }],
    ['passwort', 'Passwort (mindestens 8 Zeichen)', 'text', { pflicht: true }], ['bemerkung', 'Bemerkung (z. B. Abteilung)', 'text', { max: 300 }]], {}, 'rg-')}</div>`, {
    okText: 'Beantragen', beiOk: async d => { pflicht(d); const x = lesen(d); await api('registrieren', { methode: 'POST', daten: x }); }
  });
  if (ok) toast('Antrag gesendet. Du kannst dich anmelden, sobald ein Administrator den Zugang freigegeben hat.');
};
document.addEventListener('focusin', e => { if (e.target.id === 'rg-passwort') e.target.type = 'password'; });

let zeichnenTimer = null;
function neuZeichnenBald() { clearTimeout(zeichnenTimer); zeichnenTimer = setTimeout(() => { const ae = document.activeElement; if (ae && haupt()?.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) { ae.addEventListener('blur', () => neuZeichnenBald(), { once: true }); return; } if (!$('dialog[open]')) zeigen(true); }, 400); }
export function neuZeichnen() { zeigen(true); }
UI.neuZeichnen = neuZeichnen;

function zeigen(still = false) {
  const el = haupt(); if (!el) return;
  const teile = (location.hash.replace(/^#\/?/, '') || '').split('/').map(decodeURIComponent);
  const [seite, id, unter] = teile;
  $$('[data-nav]').forEach(a => a.classList.toggle('aktiv', a.dataset.nav === '#/' + (seite || '') || (seite === '' && a.dataset.nav === '#/')));
  const pos = still ? scrollY : 0;
  if (!still) { const ae = document.activeElement; if (ae && /INPUT|TEXTAREA/.test(ae.tagName)) ae.blur(); }      // beim Wechsel der Seite bzw. des Reiters bleibt kein Textfeld aktiv (keine Tastatur am Handy)
  try {
    if (!seite) uebersicht(el);
    else if (seite === 'anlage') { anlageAnsicht(el, id, unter || 'uebersicht', teile[3]); btHinweis(el, id); }
    else if (seite === 'pruefung') pruefungAnsicht(el, id, unter);
    else if (seite === 'ibn') ibnAnsicht(el, id, unter);
    else if (seite === 'einsatz') einsatzAnsicht(el, id);
    else if (seite === 'einsaetze') einsaetzeListe(el);
    else if (seite === 'maengel') maengelListe(el);
    else if (seite === 'auftraege') auftraegeListe(el);
    else if (seite === 'listen') listenAnsicht(el);
    else if (seite === 'kundenimport') kundenImportAnsicht(el);
    else if (seite === 'wiki') wikiAnsicht(el, id);
    else if (seite === 'qr') qrOeffnen(el, id);
    else if (seite === 'kalender') kalenderAnsicht(el);
    else if (seite === 'statistik') statistikAnsicht(el);
    else if (seite === 'termine') termineListe(el);
    else if (seite === 'einstellungen') einstellungenAnsicht(el, id || '');
    else el.innerHTML = '<h1>Seite nicht gefunden</h1>';
  } catch (e) { console.error(e); el.innerHTML = `<h1>Fehler</h1><p class="fehler">${esc(e.message)}</p>`; }
  if (still) scrollTo(0, pos); else { scrollTo(0, 0); }
  aktuelleAnsicht = seite;
}

// ---------------------------------------------------------------- Übersicht (Wartungsverzeichnis)
const UE = { suche: '', jahr: new Date().getFullYear(), tech: '', filter: '', sort: 'kunde' };
const QTEXT = { ok: 'Wartung durchgeführt', plan: 'Termin geplant', offen: 'Offen, ohne Termin', '-': 'Nicht erforderlich' };
function uebersicht(el) {
  const jq = quartalVon(heute()), jj = new Date().getFullYear();
  const s = klein(UE.suche);
  const zeilen = [];
  for (const a of F.anlagen(a => UE.filter === 'ehemalig' ? a.ehemalig : !a.ehemalig)) {
    const o = F.objektVon(a), k = o && hol(o.kunde);
    const text = klein([k?.name, k?.nr, o?.name, F.anschrift(o), a.bez, a.anr, a.techniker, F.typName(a.typ), a.hersteller].join(' '));
    if (s && !s.split(/\s+/).every(w => text.includes(w))) continue;
    if (UE.tech && a.techniker !== UE.tech) continue;
    const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, UE.jahr, q));
    if (UE.filter === 'offen' && !qs.some(q => q.s === 'offen')) continue;
    if (UE.filter === 'jetzt' && !(UE.jahr === jj && qs[jq - 1].s === 'offen')) continue;
    zeilen.push({ a, o, k, qs, mg: F.offeneMaengel(a.id).length, au: F.offeneAuftraege(a.id).length, off: qs.filter(q => q.s === 'offen').length });
  }
  const grund = (x, y) => sortDe(x.k?.name, y.k?.name) || sortDe(x.o?.name, y.o?.name) || sortDe(x.a.bez, y.a.bez);
  const SORT = { kunde: grund, nr: (x, y) => sortDe(x.k?.nr, y.k?.nr), ort: (x, y) => sortDe(x.o?.plz, y.o?.plz) || sortDe(x.o?.ort, y.o?.ort), tech: (x, y) => sortDe(x.a.techniker, y.a.techniker),
    faellig: (x, y) => y.off - x.off, maengel: (x, y) => y.mg - x.mg, auftraege: (x, y) => y.au - x.au, typ: (x, y) => sortDe(x.a.typ, y.a.typ) };
  zeilen.sort((x, y) => (SORT[UE.sort] || grund)(x, y) || grund(x, y));
  const tech = [...new Set(F.anlagen().map(a => a.techniker).filter(Boolean))].sort(sortDe);
  const lauf = F.laufende();
  el.innerHTML = `<div class="titelzeile"><h1>Übersicht</h1><div class="knopfreihe"><button class="b" data-a="qrScannen">QR scannen</button>${F.darf(2) ? '<button class="b" data-a="kundenImport">Kundenliste importieren</button>' : ''}${F.darf(1) ? '<button class="b primaer" data-a="neueAnlage">＋ Neuer Kunde / neue Anlage</button>' : ''}</div></div>
    ${lauf.length ? `<div class="karte hinweis"><b>Laufende Prüfungen:</b> ${lauf.map(p => `<a href="#/${p.art === 'Inbetriebnahme' ? 'ibn' : 'pruefung'}/${p.id}">${esc(F.anlageTitel(hol(p.anlage)))} (${esc(p.art)})</a>`).join(' · ')}</div>` : ''}
    <div class="werkzeug"><input type="search" id="ue-suche" placeholder="Suchen: Kunde, Objekt, Ort, Anlage, Techniker …" value="${esc(UE.suche)}" data-i="ueSuche" aria-label="Suchen">
    <select data-c="ueJahr" aria-label="Jahr">${[jj - 2, jj - 1, jj, jj + 1].map(j => `<option ${j === UE.jahr ? 'selected' : ''}>${j}</option>`).join('')}</select>
    <select data-c="ueTech" aria-label="Techniker"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === UE.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <select data-c="ueFilter" aria-label="Filter"><option value="">Alle Anlagen</option><option value="offen" ${UE.filter === 'offen' ? 'selected' : ''}>Mit offenem Quartal</option><option value="jetzt" ${UE.filter === 'jetzt' ? 'selected' : ''}>Jetzt fällig (Q${jq})</option><option value="ehemalig" ${UE.filter === 'ehemalig' ? 'selected' : ''}>Ehemalige Anlagen</option></select>
    <select data-c="ueSort" aria-label="Sortierung">${[['kunde', 'Sortiert nach Kunde'], ['nr', 'nach Kundennummer'], ['ort', 'nach PLZ/Ort'], ['typ', 'nach Anlagentyp'], ['tech', 'nach Techniker'], ['faellig', 'nach offenen Quartalen'], ['maengel', 'nach offenen Mängeln'], ['auftraege', 'nach offenen Aufträgen']].map(([v, t]) => `<option value="${v}" ${UE.sort === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <p class="legende"><span class="q ok">Q</span> durchgeführt <span class="q plan">Q</span> Termin geplant <span class="q offen">Q</span> offen ohne Termin <span class="q strich">–</span> nicht erforderlich · ${mehrzahl(zeilen.length, 'Anlage', 'Anlagen')}</p>
    <div class="tabelle-rahmen"><table class="liste ue"><thead><tr><th>Kunde</th><th>Objekt</th><th>Anlage</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th><th>Intervall</th><th>Techniker</th><th>Mängel</th><th>Aufträge</th><th></th></tr></thead><tbody>
    ${zeilen.map(({ a, o, k, qs, mg, au }) => `<tr><td><b>${esc(k?.name || '–')}</b><br><small class="mut">${esc(k?.nr || '')}</small></td><td>${esc(o?.name || '')}<br><small class="mut">${esc(F.anschrift(o))}</small>${o?.hname && klein(o.hname) !== 'keine' ? `<br><small>${esc(o.hname)}${o.htel ? ' · <a href="tel:' + esc(o.htel.replace(/[^\d+]/g, '')) + '">' + esc(o.htel) + '</a>' : ''}</small>` : ''}</td>
      <td><a href="#/anlage/${a.id}">${esc(a.bez || F.typName(a.typ))}</a><br><small class="mut">${esc(F.typName(a.typ))}${a.vertrag ? ' · ' + esc(a.vertrag) : ''}</small></td>
      ${qs.map((q, i) => `<td class="q ${q.s === '-' ? 'strich' : q.s}" title="${QTEXT[q.s]}${q.t ? ': ' + de(q.t.datum) : ''}${q.hinweis ? ' – ' + q.hinweis : ''}">${q.s === '-' ? '–' : q.t?.datum ? de(q.t.datum).slice(0, 6) : q.s === 'ok' ? '✓' : ''}</td>`).join('')}
      <td><small>${+a.intervall > 12 && intervallVon(a) === +a.intervall ? `alle ${a.intervall} Monate` : `${(a.soll || [1, 1, 1, 1]).filter(Boolean).length}× im Jahr`}${a.zeit ? '<br>' + esc(String(a.zeit).replace('.', ',')) + ' h' : ''}</small></td>
      <td>${esc(a.techniker || '')}</td><td>${mg ? `<a class="marke rot" href="#/anlage/${a.id}/maengel">${mg}</a>` : ''}</td><td>${au ? `<a class="marke gelb" href="#/anlage/${a.id}/notizen" title="offene Aufträge">${au}</a>` : ''}</td>
      <td class="aktionen">${F.darf(1) ? `<button class="b klein" data-a="terminPlanen" data-id="${a.id}">Termin planen</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>${zeilen.length ? '' : `<p class="leer">${F.anlagen().length ? 'Keine Anlage passt zur Suche.' : 'Noch keine Anlagen. Lege mit „Neuer Kunde / neue Anlage“ die erste an oder übernimm unter Einstellungen › Datenübernahme eine Sicherung des BMA Prüfbuchs.'}</p>`}`;
}
A.ueSuche = el => { UE.suche = el.value; clearTimeout(A._t); A._t = setTimeout(() => { uebersicht(haupt()); const i = $('#ue-suche'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); };
A.ueJahr = el => { UE.jahr = +el.value; uebersicht(haupt()); };
A.ueTech = el => { UE.tech = el.value; uebersicht(haupt()); };
A.ueFilter = el => { UE.filter = el.value; uebersicht(haupt()); };
A.ueSort = el => { UE.sort = el.value; uebersicht(haupt()); };

// ---------------------------------------------------------------- Termin planen
export async function terminDialog(aid, t = null) {
  const a = hol(aid), jj = new Date().getFullYear();
  const w = t || { jahr: UE.jahr, quartal: quartalVon(heute()), art: 'Wartung', techniker: a.techniker || S.benutzer.name };
  const ok = await dialog(t ? 'Termin bearbeiten' : 'Termin planen', `<p class="mut">${esc(F.anlageTitel(a))}</p><div class="raster">${felder([
    ['jahr', 'Jahr', 'wahl', { werte: [jj - 1, jj, jj + 1, jj + 2].map(String), pflicht: true }],
    ['quartal', 'Quartal (manuell wählbar)', 'wahl', { werte: [['1', 'Q1'], ['2', 'Q2'], ['3', 'Q3'], ['4', 'Q4']], pflicht: true }],
    ['datum', 'Datum', 'datum'], ['zeit', 'Uhrzeit', 'zeit'],
    ['art', 'Art', 'wahl', { werte: ['Wartung', 'Inspektion', 'Inbetriebnahme', 'Instandsetzung', 'Begehung', 'Sonstiges'] }],
    ['techniker', 'Techniker', 'liste', { werte: F.techniker }], ['notiz', 'Notiz', 'textlang', { zeilen: 2 }]], { ...w, jahr: String(w.jahr), quartal: String(w.quartal) })}</div>`,
    {
      knoepfe: `${t ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
      beiOk: d => {
        const x = lesen(d); pflicht(d);
        if (x.datum && (jahrVon(x.datum) !== +x.jahr)) throw new Error('Das Datum liegt nicht im gewählten Jahr.');
        speichere('termin', t?.id, { anlage: aid, jahr: +x.jahr, quartal: +x.quartal, datum: x.datum, zeit: x.zeit, art: x.art, techniker: x.techniker, notiz: x.notiz, erledigt: t?.erledigt || false });
      }
    });
  if (ok === 'weg') { if (!await frage('Termin löschen', 'Diesen Termin löschen?', 'Löschen')) return; loesche(t.id); toast('Termin gelöscht.'); }
  else if (ok) toast('Termin gespeichert.');
  if (ok) neuZeichnen();
}
A.terminPlanen = el => terminDialog(el.dataset.id);
A.terminBearbeiten = el => terminDialog(hol(el.dataset.id).anlage, hol(el.dataset.id));

// ---------------------------------------------------------------- Kunde, Objekt, Anlage anlegen und bearbeiten
const KFELD = [['name', 'Kunde (Name)', 'text', { pflicht: true }], ['nr', 'Kundennummer', 'text', { pflicht: true }], ['strasse', 'Straße und Hausnummer', 'text', { pflicht: true }], ['plz', 'PLZ', 'text', { pflicht: true, max: 10 }], ['ort', 'Ort', 'text', { pflicht: true }]];
const OFELD = () => [['name', 'Objekt (Bezeichnung)', 'text', { pflicht: true }], ['strasse', 'Straße und Hausnummer', 'text', { pflicht: true }], ['plz', 'PLZ', 'text', { pflicht: true, max: 10 }], ['ort', 'Ort', 'text', { pflicht: true }], ['zone', 'Fahrzone', 'wahl', { werte: F.listen().zone }]];
const HFELD = [['hname', 'Hauptansprechpartner (Name)', 'text', { pflicht: true, hilfe: 'Gibt es keinen, „keine“ eintragen.' }], ['htel', 'Telefon', 'tel', { pflicht: true }], ['hmail', 'E-Mail', 'email']];
export const AFELD = (typ) => [['typ', 'Anlagentyp', 'wahl', { werte: Object.entries(F.KAT.typen).map(([k, v]) => [k, v.name]), pflicht: true }], ['bez', 'Bezeichnung der Anlage', 'text', { pflicht: true, platz: 'z. B. BMA Haupthaus' }],
  ['anr', 'Anlagennummer', 'text'], ['vertrag', 'Vertragsart', 'wahl', { werte: F.listen().vertrag, pflicht: true }], ['zeit', 'Wartungszeit im Jahr (h)', 'zahl'],
  ['techniker', 'Zuständiger Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker }],
  ['hersteller', 'Hersteller der Zentrale', 'liste', { werte: () => (typ === 'EMA' ? F.listen().emaHersteller : F.listen().hersteller).map(x => x[0]) }],
  ['modell', 'Typ der Zentrale', 'liste', { werte: () => (typ === 'EMA' ? F.listen().emaHersteller : F.listen().hersteller).flatMap(x => x[1]) }], ['standort', 'Standort der Zentrale', 'text'], ['firmware', 'Firmware-/Softwarestand', 'text']];
export function sollFeld(soll = [true, true, true, true]) {
  return `<fieldset class="feld breit"><legend>Wartungsquartale (Soll)</legend>${[1, 2, 3, 4].map(q => `<label class="check"><input type="checkbox" data-soll="${q}" ${soll[q - 1] ? 'checked' : ''}> Q${q}</label>`).join(' ')}<small class="mut">Ohne Wartungsvertrag ist keines nötig.</small></fieldset>`;
}
export const sollLesen = d => [1, 2, 3, 4].map(q => $(`[data-soll="${q}"]`, d).checked);

A.neueAnlage = async () => {
  const kunden = liste('kunde').sort((a, b) => sortDe(a.name, b.name));
  const html = `<div class="schritt"><h3>1. Kunde</h3><label class="feld breit"><span>Kunde</span><select id="nk-k" data-c="nkKunde"><option value="">＋ Neuer Kunde</option>${kunden.map(k => `<option value="${k.id}">${esc(k.name)} (${esc(k.nr || '')})</option>`).join('')}</select></label><div class="raster" id="nk-kf">${felder(KFELD, {}, 'k-')}</div></div>
    <div class="schritt"><h3>2. Objekt und Ansprechpartner</h3><label class="feld breit"><span>Objekt</span><select id="nk-o" data-c="nkObjekt"><option value="">＋ Neues Objekt</option></select></label><div class="raster" id="nk-of">${felder(OFELD(), {}, 'o-')}${felder(HFELD, {}, 'o-')}</div></div>
    <div class="schritt"><h3>3. Anlage und Vertrag</h3><div class="raster" id="nk-af">${felder(AFELD('BMA'), { typ: 'BMA', techniker: S.benutzer.name }, 'a-')}${sollFeld()}</div></div>
    <p class="mut">Bitte alle Pflichtfelder ausfüllen. Wenn es nichts gibt, „keine“ eintragen.</p>`;
  const ok = await dialog('Neuer Kunde / neue Anlage', html, {
    breit: true, beiOk: d => {
      const kid0 = $('#nk-k', d).value, oid0 = $('#nk-o', d).value;
      if (!kid0) pflicht($('#nk-kf', d)); if (!oid0) pflicht($('#nk-of', d)); pflicht($('#nk-af', d));
      const k = lesen($('#nk-kf', d)), o = lesen($('#nk-of', d)), a = lesen($('#nk-af', d)), soll = sollLesen(d);
      if (!kid0 && liste('kunde', x => klein(x.nr) === klein(k.nr)).length && !d._doppelt) { d._doppelt = true; throw new Error(`Die Kundennummer ${k.nr} gibt es schon. Ist das richtig, noch einmal auf „Speichern“ klicken.`); }
      if (!soll.some(Boolean) && a.vertrag !== 'Kein Wartungsvertrag') throw new Error('Wähle mindestens ein Wartungsquartal (ohne Wartungsvertrag: keines nötig).');
      if (a.anr && liste('anlage', x => x.anr && klein(x.anr) === klein(a.anr)).length) throw new Error('Diese Anlagennummer gibt es schon.');
      const kid = kid0 || speichere('kunde', null, k);
      const oid = oid0 || speichere('objekt', null, { kunde: kid, name: o.name, strasse: o.strasse, plz: o.plz, ort: o.ort, zone: o.zone, kontakte: [{ name: o.hname, telefon: o.htel, email: o.hmail, haupt: true }] });
      const aid = speichere('anlage', null, { ...a, zeit: a.zeit ? +a.zeit.replace(',', '.') : null, objekt: oid, kunde: kid, soll, gruppen: [], netz: [], steuer: [], seiten: {}, angelegt: heute() });
      return aid;
    }
  });
  if (ok) { toast('Anlage angelegt.'); location.hash = `#/anlage/${ok}/technik`; }
};
A.nkKunde = el => {
  const d = el.closest('dialog'), kid = el.value;
  $('#nk-kf', d).hidden = !!kid;
  const ob = kid ? liste('objekt', o => o.kunde === kid).sort((a, b) => sortDe(a.name, b.name)) : [];
  $('#nk-o', d).innerHTML = '<option value="">＋ Neues Objekt</option>' + ob.map(o => `<option value="${o.id}">${esc(o.name)} – ${esc(F.anschrift(o))}</option>`).join('');
  $('#nk-of', d).hidden = false;
};
A.nkObjekt = el => { $('#nk-of', el.closest('dialog')).hidden = !!el.value; };

export async function kundeBearbeiten(kid) {
  const k = hol(kid);
  if (await dialog('Kunde bearbeiten', `<div class="raster">${felder([...KFELD, ['notiz', 'Notiz (nur hier sichtbar)', 'textlang']], k)}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d); if (liste('kunde', y => y.id !== kid && klein(y.nr) === klein(x.nr)).length && !d._dp) { d._dp = 1; throw new Error('Diese Kundennummer gibt es schon. Noch einmal speichern, wenn das richtig ist.'); } speichere('kunde', kid, x); }
  })) neuZeichnen();
}
export async function objektBearbeiten(oid) {
  const o = hol(oid);
  if (await dialog('Objekt bearbeiten', `<div class="raster">${felder([...OFELD(), ['notiz', 'Notiz (nur hier sichtbar)', 'textlang']], o)}</div>`, { beiOk: d => { pflicht(d); speichere('objekt', oid, lesen(d)); } })) neuZeichnen();
}
export async function kontaktDialog(oid, i = -1) {
  const o = hol(oid), l = [...(o.kontakte || [])], c0 = i >= 0 ? l[i] : { haupt: !l.length };
  // Vor- und Nachname getrennt (wie im Service Assistant); ältere Einträge mit nur „Name“ werden beim Öffnen aufgeteilt
  const c = { ...c0, ...(!c0.vorname && !c0.nachname && c0.name ? (t => ({ vorname: t.slice(0, -1).join(' '), nachname: t.at(-1) }))(String(c0.name).trim().split(/\s+/)) : {}) };
  const ok = await dialog(i >= 0 ? 'Ansprechpartner bearbeiten' : 'Ansprechpartner hinzufügen', `<div class="raster">${felder([['anrede', 'Anrede', 'wahl', { werte: ['', 'Frau', 'Herr', 'Divers'] }], ['titel', 'Titel', 'text', { max: 30, platz: 'z. B. Dr.' }], ['vorname', 'Vorname', 'text'], ['nachname', 'Nachname / Bezeichnung', 'text', { pflicht: true, hilfe: 'Auch eine Stelle wie „Pforte“ oder „Haustechnik“ ist möglich.' }],
    ['funktion', 'Funktion', 'text'], ['telefon', 'Telefon', 'tel'], ['mobil', 'Mobil', 'tel'], ['email', 'E-Mail', 'email'], ['haupt', 'Hauptansprechpartner', 'check']], c)}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d); x.name = [x.titel, x.vorname, x.nachname].filter(Boolean).join(' ');
      if (x.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)) throw new Error('Die E-Mail-Adresse sieht nicht gültig aus.');
      if (x.haupt) l.forEach(y => { y.haupt = false; }); if (i >= 0) l[i] = x; else l.push(x);
      const h = l.find(y => y.haupt); speichere('objekt', oid, { kontakte: l, ...(h ? { hname: h.name, htel: h.telefon || h.mobil || '', hmail: h.email || '' } : {}) });
    }
  });
  if (ok === 'weg') { l.splice(i, 1); speichere('objekt', oid, { kontakte: l }); }
  if (ok) neuZeichnen();
}

// ---------------------------------------------------------------- Termine (Kalender)
const TE = { ab: heute().slice(0, 8) + '01', tech: '', erledigt: false };
function termineListe(el) {
  const l = liste('termin', t => (TE.erledigt || !t.erledigt) && (!TE.tech || t.techniker === TE.tech) && (!t.datum || t.datum >= TE.ab)).sort((a, b) => sortDe(a.datum || `${a.jahr}-${(a.quartal || 1) * 3 - 2}`, b.datum || `${b.jahr}-${(b.quartal || 1) * 3 - 2}`));
  const tech = [...new Set(liste('termin').map(t => t.techniker).filter(Boolean))].sort(sortDe);
  el.innerHTML = `<div class="titelzeile"><h1>Termine</h1><div class="knopfreihe">${F.darf(1) ? '<button class="b" data-a="kaNeu">＋ Eigener Termin</button>' : ''}<a class="b" href="#/kalender">Kalender</a></div></div><div class="werkzeug"><label>ab <input type="date" value="${TE.ab}" data-c="teAb"></label>
    <select data-c="teTech"><option value="">Alle Techniker</option>${tech.map(t => `<option ${t === TE.tech ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <label class="check"><input type="checkbox" data-c="teErl" ${TE.erledigt ? 'checked' : ''}> erledigte zeigen</label></div>
    <table class="liste"><thead><tr><th>Datum</th><th>Quartal</th><th>Art</th><th>Anlage</th><th>Techniker</th><th>Notiz</th><th></th></tr></thead><tbody>
    ${l.map(t => { const a = hol(t.anlage); return `<tr class="${t.erledigt ? 'erledigt' : ''}"><td>${t.datum ? de(t.datum) : '<i class="mut">ohne Datum</i>'} ${esc(t.zeit || '')}</td><td>${t.quartal ? `Q${t.quartal}/${t.jahr}` : ''}</td><td>${esc(t.art || t.titel || '')}</td>
      <td>${a ? `<a href="#/anlage/${a.id}">${esc(F.anlageTitel(a))}</a>` : `<b>${esc(t.titel || '')}</b> <span class="mut">(ohne Anlage)</span>`}</td><td>${esc(t.techniker || '')}</td><td>${esc(t.notiz || '')}</td>
      <td class="aktionen">${F.darf(1) ? `<button class="b klein" data-a="${a ? 'terminBearbeiten' : 'terminEigen'}" data-id="${t.id}">Bearbeiten</button>` : ''}</td></tr>`; }).join('')}</tbody></table>${l.length ? '' : '<p class="leer">Keine Termine.</p>'}`;
}
A.terminEigen = el => eigenerTermin(hol(el.dataset.id));
A.teAb = el => { TE.ab = el.value || '0000'; termineListe(haupt()); };
A.teTech = el => { TE.tech = el.value; termineListe(haupt()); };
A.teErl = el => { TE.erledigt = el.checked; termineListe(haupt()); };

// ---------------------------------------------------------------- Mängel (alle Anlagen)
const MG = { suche: '', status: 'offen' };
function maengelListe(el) {
  const s = klein(MG.suche);
  const l = liste('mangel', m => (MG.status === 'alle' || (MG.status === 'offen' ? F.istOffen(m) : m.status === MG.status))).map(m => ({ m, a: hol(m.anlage) }))
    .filter(({ m, a }) => !s || klein([m.text, F.anlageTitel(a), m.von, F.mangelOrt(m)].join(' ')).includes(s)).sort((x, y) => sortDe(F.anlageTitel(x.a), F.anlageTitel(y.a)) || sortDe(x.m.datum, y.m.datum));
  el.innerHTML = `<div class="titelzeile"><h1>Mängel</h1></div><div class="werkzeug"><input type="search" placeholder="Suchen …" value="${esc(MG.suche)}" data-i="mgSuche" id="mg-suche">
    <select data-c="mgStatus">${[['offen', 'Offene'], ['behoben', 'Abgestellte'], ['geloescht', 'Gelöschte'], ['alle', 'Alle']].map(([v, t]) => `<option value="${v}" ${MG.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <table class="liste"><thead><tr><th>Anlage</th><th>Ort</th><th>Mangel</th><th>Art</th><th>Festgestellt</th><th>Status</th></tr></thead><tbody>
    ${l.map(({ m, a }) => `<tr><td><a href="#/anlage/${m.anlage}/maengel">${esc(F.anlageTitel(a))}</a></td><td>${esc(F.mangelOrt(m))}</td><td>${esc(m.text)}</td><td>${esc(m.art || '')}${m.quelle && m.quelle !== 'Eigene Prüfung' ? `<br><small class="marke blau">${esc(m.quelle)}</small>` : ''}</td><td>${de(m.datum)}<br><small class="mut">${esc(m.von || '')}</small></td>
      <td>${F.mangelStatusHtml(m)}</td></tr>`).join('')}</tbody></table>${l.length ? '' : '<p class="leer">Keine Mängel.</p>'}`;
}
A.mgSuche = el => { MG.suche = el.value; clearTimeout(A._m); A._m = setTimeout(() => { maengelListe(haupt()); const i = $('#mg-suche'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); };
A.mgStatus = el => { MG.status = el.value; maengelListe(haupt()); };

// ---------------------------------------------------------------- Aufträge (alle Anlagen)
const AU = { suche: '', filter: 'offen', tab: 'auftraege' };
const AUTAB = [['auftraege', 'Aufträge'], ['inst', 'Instandsetzungen'], ['ibn', 'Inbetriebnahme · Abnahme · Übergabe']];
function auftraegeListe(el) {
  const s = klein(AU.suche), ed = F.darf(1);
  const reiter = `<div class="reiterleiste" id="autab" role="tablist">${AUTAB.map(([k, t]) => `<button class="${AU.tab === k ? 'aktiv' : ''}" role="tab" aria-selected="${AU.tab === k}" data-a="auTab" data-t="${k}">${t}</button>`).join('')}</div>`;
  const kopf = `<div class="titelzeile"><h1>Aufträge</h1>${ed ? '<div class="knopfreihe"><button class="b" data-a="laufzettelEinlesen">Laufzettel (Word) einlesen</button><button class="b primaer" data-a="auftragNeuGlobal">＋ Auftrag</button></div>' : ''}</div>${reiter}`;
  if (AU.tab !== 'auftraege') {      // Einsätze aller Anlagen; sie bleiben an der Anlage, hier nur die Liste
    const arten = AU.tab === 'inst' ? ['instandsetzung', 'stoerung'] : ['errichtung', 'abnahme', 'sv', 'uebergabe', 'unterweisung'];
    const ibn = AU.tab === 'ibn' ? liste('pruefung', p => p.art === 'Inbetriebnahme').map(p => ({ p, a: hol(p.anlage) })).filter(({ p, a }) => !s || s.split(/\s+/).every(w => klein(['Inbetriebnahme', F.anlageTitel(a), (p.techniker || []).join(' ')].join(' ')).includes(w))).sort((x, y) => sortDe(y.p.datum, x.p.datum)) : [];
    el.innerHTML = `${kopf}<div class="werkzeug"><input type="search" id="au-suche" placeholder="Suchen: Art, Titel, Anlage, Techniker, Auftrag …" value="${esc(AU.suche)}" data-i="auSuche" aria-label="Suchen"></div>
      <p class="mut">Angelegt werden diese Vorgänge an der Anlage (Knopf „Einsatz“ bzw. „Inbetriebnahme“) oder in einem Auftrag unter „Vorgänge“.</p>${einsaetzeTabelle(e => arten.includes(e.art), AU.suche)}
      ${ibn.length ? `<h2>Inbetriebnahme-Prüfungen</h2><table class="liste"><thead><tr><th>Datum</th><th>Anlage</th><th>Techniker</th><th>Stand</th></tr></thead><tbody>${ibn.map(({ p, a }) => `<tr><td>${de(p.datum || p.tage?.[0])}</td><td><a href="#/ibn/${p.id}">${esc(F.anlageTitel(a))}</a></td><td>${esc((p.techniker || []).join(', '))}</td><td>${p.status === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : p.status === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke gelb">läuft</span>'}</td></tr>`).join('')}</tbody></table>` : ''}`;
    return;
  }
  const l = liste('auftrag', x => AU.filter === 'intern' ? !!x.intern : !x.intern && (AU.filter === 'alle' || (AU.filter === 'offen' ? !F.auftragFertig(x) : AU.filter === 'archiv' ? !!x.archiv : F.auftragFertig(x) && !x.archiv))).map(x => ({ x, a: hol(x.anlage) }))
    .filter(({ x, a }) => !s || s.split(/\s+/).every(w => klein([x.nummer, x.titel, x.text, x.status, F.anlageTitel(a), (x.positionen || []).map(p => p.artikel).join(' ')].join(' ')).includes(w)))
    .sort((p, q) => sortDe(q.x.datum, p.x.datum) || sortDe(p.x.nummer, q.x.nummer));
  const vg = x => liste('einsatz', e => e.auftrag === x.id).length;
  el.innerHTML = `${kopf}
    <div class="werkzeug"><input type="search" id="au-suche" placeholder="Suchen: Nummer, Titel, Anlage, Artikel …" value="${esc(AU.suche)}" data-i="auSuche" aria-label="Suchen">
    <select data-c="auFilter" aria-label="Filter">${[['offen', 'Offene'], ['fertig', 'Abgeschlossene'], ['archiv', 'Archiv'], ['alle', 'Alle'], ['intern', 'Interne Aufträge']].map(([v, t]) => `<option value="${v}" ${AU.filter === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <table class="liste"><thead><tr><th>Datum</th><th>Nummer</th><th>Anlage</th><th>Titel</th><th>Positionen</th><th>Vorgänge</th><th>Stand</th><th></th></tr></thead><tbody>
    ${l.map(({ x, a }) => `<tr><td>${de(x.datum)}</td><td>${esc(x.nummer || '')}${x.intern ? ' <span class="marke grau">intern</span>' : ''}</td><td>${a ? `<a href="#/anlage/${a.id}/notizen">${esc(F.anlageTitel(a))}</a>` : '<span class="mut">–</span>'}</td>
      <td>${esc(x.titel || '')}</td><td><small>${posText(x, '<br>')}</small></td><td>${vg(x) || ''}</td>
      <td>${esc(x.status || '')}${x.archiv ? ' <small class="mut">(Archiv)</small>' : ''}${(x.verlauf || []).length ? `<br><small class="mut">seit ${de(x.verlauf.at(-1).zeit.slice(0, 10))}</small>` : ''}</td>
      <td class="aktionen">${ed ? `<button class="b klein" data-a="auftragBearb" data-id="${x.id}">${x.intern ? 'Öffnen' : 'Bearbeiten'}</button> ${x.intern ? `<button class="b klein" data-a="auUmwandeln" data-id="${x.id}">In Auftrag umwandeln</button>` : `<button class="b klein" data-a="auftragArchiv" data-id="${x.id}">${x.archiv ? 'Zurückholen' : 'Archivieren'}</button>`}` : ''} ${x.intern ? '' : `<button class="b klein" data-a="laufzettelWord" data-id="${x.id}">Laufzettel</button>`}</td></tr>`).join('')}</tbody></table>${l.length ? '' : `<p class="leer">${AU.filter === 'intern' ? 'Keine internen Aufträge.' : 'Keine Aufträge.'}</p>`}`;
}
A.auTab = el => { AU.tab = el.dataset.t; AU.suche = ''; auftraegeListe(haupt()); };
A.auSuche = el => { AU.suche = el.value; clearTimeout(A._au); A._au = setTimeout(() => { auftraegeListe(haupt()); const i = $('#au-suche'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); };
A.auFilter = el => { AU.filter = el.value; auftraegeListe(haupt()); };
A.auftragNeuGlobal = () => !F.darfTaetig('auftraege') ? toast('Aufträge anlegen ist für dich nicht freigegeben.', 'fehler') : import('./anlage.js').then(m => m.auftragDialog(null, null));
A.laufzettelEinlesen = async () => {
  const { dateiWahl, toast: t } = await import('./kern.js'); const f = await dateiWahl('.docx'); if (!f) return;
  try {
    const r = await (await import('./word.js')).wordLesen(await f.arrayBuffer());
    if (r.art !== 'laufzettel') throw new Error('Das ist kein Laufzettel (erwartet: „Grund des Besuches“, „Was soll ausgeführt werden“).');
    const knr = (r.kopf.knr || '').trim(), kd = liste('kunde', k => knr && (String(k.nr) === knr || (k.nrs || []).includes(knr)))[0] || liste('kunde', k => r.kunde && k.name.toLowerCase() === r.kunde.toLowerCase())[0];
    const A_ = kd ? F.anlagen(a => F.objektVon(a)?.kunde === kd.id) : [];
    const anl = A_.find(a => r.objekt && (r.objekt.includes(a.anr || '§') || r.objekt.toLowerCase().includes((F.objektVon(a)?.name || '§').toLowerCase()))) || A_[0];
    const m = await import('./anlage.js');
    await m.auftragDialog(null, anl?.id || null, { datum: r.datum || heute(), techniker: r.techniker, prioritaet: r.prioritaet, massnahme: r.massnahme, text: r.text, zeit: r.zeit, besonderheiten: r.besonderheiten, material: r.material, grund: r.grund, titel: (r.massnahme || r.text || 'Laufzettel').split('\n')[0].slice(0, 120), status: F.listen().auftragstatus[0] });
    if (!kd) t(`Kunde „${r.kunde || knr}“ wurde nicht gefunden; bitte die Anlage im Auftrag wählen.`, 'fehler');
  } catch (e) { toast(e.message, 'fehler'); }
};
A.auftragArchiv = el => { const x = hol(el.dataset.id); speichere('auftrag', x.id, { archiv: !x.archiv }); neuZeichnen(); };

A.kundenImport = () => { location.hash = '#/kundenimport'; };
A.pruefungNeu = el => { const t = el.dataset.art === 'Inbetriebnahme' ? ['inbetriebnahme'] : ['wartung', 'inspektion']; if (!t.some(x => F.darfTaetig(x, hol(el.dataset.id)))) { toast(`Die Tätigkeit „${F.TAETIGKEITEN[t[0]]}“ ist für dich nicht freigegeben.`, 'fehler'); return; } pruefungStarten(el.dataset.id, el.dataset.art); };

boot();
