// BMA Servicebuch – Mail-Versand: eigener Ausgangsserver je Benutzer, Dokumente und Protokolle als Anhang
// (Protokolle immer als PDF, umgewandelt am Server), Versandnachweis, Postausgang am Server. Der Versand braucht eine Verbindung zum Server.
import { A, UI, $, $$, esc, de, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, listenAttr, kennzeichnen } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, api } from './speicher.js';
import * as F from './fach.js';
import { PAPIERKORB } from './loeschknopf.js';

/** Einstellungen › Mein Konto › E-Mail */
export async function mailEinstellungen(c) {
  c.innerHTML = '<h2>E-Mail</h2><p class="mut">Lade …</p>';
  let e, p; try { [e, p] = await Promise.all([api('mail/einstellungen'), api('mail/postausgang')]); } catch (err) { c.innerHTML = `<h2>E-Mail</h2><p class="hinweis">${esc(err.message)} – die E-Mail-Einstellungen liegen am Server und brauchen eine Verbindung.</p>`; return; }
  if (!c.isConnected) return;   // inzwischen neu gezeichnet (Hintergrund-Abgleich): diese Fassung verwerfen
  // Allgemeines Postfach (30.12.2026): Der Administrator hat Server, Adresse und Kennwort eingetragen – hier bleiben nur die eigenen Angaben
  const allg = e.allgemein, FELDER = allg ? [['absender', 'Eigene Adresse', 'email', { hilfe: 'Dorthin geht eine Blindkopie jeder Mail, die du versendest. Antworten des Empfängers kommen hier an.' }], ['absender_name', 'Dein Name als Absender', 'text', { max: 100, platz: allg.absender_name || '' }],
    ['antwort_an', 'Antworten an eine andere Adresse', 'email', { optional: true }], ['signatur', 'Signatur', 'textlang', { zeilen: 4, max: 2000 }]] : null;
  c.innerHTML = `<h2>E-Mail</h2>${anleitungLink('bedienung-dokumente')}${allg ? `<p class="mut" id="ml-allgemein">Alle Mails gehen über das allgemeine Postfach <b>${esc(allg.absender)}</b> hinaus, das der Administrator eingestellt hat.${e.server ? ' Dein eigener Ausgangsserver ruht so lange und bleibt gespeichert.' : ''}${S.geraet ? ' Dieses Gerät sendet über den Server; ohne Verbindung dorthin wartet die Mail im Postausgang.' : ''}</p>` : '<p class="mut">Dein Ausgangsserver (SMTP) für Dokumente und Protokolle, gültig auf allen deinen Geräten.</p>'}
    <form id="mlf" class="raster karte" data-sichern="E-Mail">${felder(FELDER || [['absender', 'Absenderadresse', 'email', { pflicht: true }], ['absender_name', 'Absendername', 'text', { max: 100 }], ['server', 'Ausgangsserver (SMTP)', 'text', { pflicht: true, platz: 'z. B. smtp.firma.de' }], ['port', 'Port', 'zahl', { platz: '587', optional: 'leer: üblicher Port' }],
      ['sicherheit', 'Verschlüsselung', 'wahl', { pflicht: true, altleer: true, werte: [['starttls', 'STARTTLS (üblich, Port 587)'], ['ssl', 'SSL/TLS (Port 465)'], ['keine', 'keine (nur im eigenen Netz)']] }], ['benutzer', 'Benutzername', 'text'],
      ['passwort', e.pw_gesetzt ? 'Passwort (gespeichert – leer lassen, um es zu behalten)' : 'Passwort', 'text'], ['antwort_an', 'Antwort an', 'email'],
      ['signatur', 'Signatur', 'textlang', { zeilen: 4, max: 2000 }], ['kopie_an_mich', 'Kopie jeder Mail an mich (Blindkopie an die Absenderadresse)', 'check', { breit: true }]], { ...e, port: e.port || '', passwort: '' }, 'ml-')}
      <p class="fehler breit" aria-live="polite"></p><div class="knopfreihe breit"><button class="b primaer">Speichern</button><button type="button" class="b" data-a="mlTest">Testmail an mich</button></div></form>
    <p class="mut klein">${e.pdf ? 'Protokolle werden am Server in PDF umgewandelt.' : '<b>Hinweis:</b> Am Server ist kein Edge, Chrome oder Chromium gefunden worden. Protokolle lassen sich deshalb nicht als PDF anhängen (Dokumente der Ablage gehen trotzdem). Bitte einen dieser Browser am Server installieren oder den Pfad in einstellungen.json unter „pdf_browser“ eintragen.'}</p>
    <h3>Postausgang (${p.liste.length})</h3>${p.liste.length ? `<p class="mut">Der Server versucht den Versand alle paar Minuten erneut.</p><table class="liste eng" id="mlpost"><thead><tr><th>Zeit</th><th>An</th><th>Betreff</th><th>Anhänge</th><th>Letzter Fehler</th><th></th></tr></thead><tbody>${p.liste.map(m => `<tr><td>${de(m.zeit)}</td><td>${esc((m.an || []).join(', '))}</td><td>${esc(m.betreff || '')}</td><td><small>${esc((m.namen || []).join(', '))}</small></td><td><small class="rot">${esc(m.fehler)}</small> <small class="mut">(${m.versuche}×)</small></td>
      <td><button class="b loesch" data-a="mlPostWeg" data-id="${m.id}" aria-label="Mail löschen" title="Mail löschen">${PAPIERKORB}</button></td></tr>`).join('')}</tbody></table><p><button class="b" data-a="mlPostSenden">Jetzt senden</button></p>` : '<p class="leer">Der Postausgang ist leer.</p>'}`;
  kennzeichnen(c.querySelector('#mlf'));
  const pw = c.querySelector('#ml-passwort'); if (pw) { pw.type = 'password'; pw.autocomplete = 'new-password'; }
  c.querySelector('#mlf').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target.querySelector('.fehler'); f.textContent = '';
    try { pflicht(ev.target); const x = lesen(ev.target); await api('mail/einstellungen', { methode: 'PUT', daten: x }); toast('E-Mail-Einstellungen gespeichert.'); UI.neuZeichnen(); } catch (err) { f.textContent = err.message; }
  });
}
/** Einstellungen › Server & Sicherung › Mail-Postfach (nur Administrator, nur am Server): füllt den Platzhalter c */
export async function mailPostfach(c) {
  let e; try { e = await api('mail/allgemein'); } catch (err) { c.innerHTML = `<h2>Allgemeines Mail-Postfach</h2><p class="hinweis">${esc(err.message)}</p>`; return; }
  if (!c.isConnected) return;
  c.innerHTML = `<h2>Allgemeines Mail-Postfach</h2><p class="mut">${e.aktiv ? `Alle Mails gehen über <b>${esc(e.absender)}</b> hinaus. Eigene Ausgangsserver der Benutzer ruhen.` : 'Ohne Eintrag sendet jeder über seinen eigenen Ausgangsserver (Mein Konto › E-Mail). Mit Eintrag gehen alle Mails über dieses Postfach hinaus.'}
    Jeder Benutzer bekommt eine Blindkopie seiner Mails an die eigene Adresse, die er unter Mein Konto › E-Mail angibt.</p>
    <form id="mpf" class="raster karte" data-sichern="Allgemeines Mail-Postfach">${felder([['absender', 'Adresse des Postfachs', 'email', { pflicht: true, hilfe: 'Von dieser Adresse kommen alle Mails.' }], ['absender_name', 'Absendername', 'text', { max: 100, hilfe: 'Gilt, wenn ein Benutzer keinen eigenen Namen angibt.' }],
      ['server', 'Ausgangsserver (SMTP)', 'text', { pflicht: true, platz: 'z. B. smtp.firma.de' }], ['port', 'Port', 'zahl', { platz: '587' }],
      ['sicherheit', 'Verschlüsselung', 'wahl', { werte: [['starttls', 'STARTTLS (üblich, Port 587)'], ['ssl', 'SSL/TLS (Port 465)'], ['keine', 'keine (nur im eigenen Netz)']] }], ['benutzer', 'Benutzername', 'text'],
      ['passwort', e.pw_gesetzt ? 'Passwort (gespeichert – leer lassen, um es zu behalten)' : 'Passwort', 'text']], { ...e, port: e.port || '', passwort: '' }, 'mp-')}
      <p class="fehler breit" aria-live="polite"></p><div class="knopfreihe breit"><button class="b primaer">Speichern</button>${e.aktiv ? '<button type="button" class="b" data-a="mpTest">Testmail an das Postfach</button><button type="button" class="b gefahr" data-a="mpWeg">Entfernen</button>' : ''}</div></form>`;
  const pw = c.querySelector('#mp-passwort'); pw.type = 'password'; pw.autocomplete = 'new-password';
  c.querySelector('#mpf').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target.querySelector('.fehler'); f.textContent = '';
    try { pflicht(ev.target); await api('mail/allgemein', { methode: 'PUT', daten: lesen(ev.target) }); ev.target._offen = false; toast('Allgemeines Postfach gespeichert. Alle Mails gehen jetzt darüber hinaus.'); mailPostfach(c); } catch (err) { f.textContent = err.message; }
  });
}
A.mpTest = async () => { try { const r = await api('mail/allgemein/test', { methode: 'POST', daten: {} }); toast('Testmail gesendet an ' + r.an + '.'); } catch (e) { toast(e.message, 'fehler'); } };
A.mpWeg = async el => {
  if (!await frage('Allgemeines Postfach entfernen', ['Danach gilt wieder:', ['bleibt', 'Bleibt', 'Eigene Ausgangsserver der Benutzer', 'jeder sendet wieder über seinen eigenen'], ['achtung', 'Kein Versand', 'Benutzer ohne eigenen Ausgangsserver', 'bis sie einen eintragen']], 'Entfernen')) return;
  try { await api('mail/allgemein', { methode: 'DELETE' }); toast('Allgemeines Postfach entfernt.'); const c = el.closest('#sv-postfach'); if (c) mailPostfach(c); } catch (e) { toast(e.message, 'fehler'); }
};
A.mlTest = async () => { try { const r = await api('mail/test', { methode: 'POST', daten: {} }); toast('Testmail gesendet an ' + r.an + '.'); } catch (e) { toast(e.message, 'fehler'); } };
A.mlPostWeg = async el => { if (!await frage('Mail löschen', 'Diese Mail aus dem Postausgang löschen? Sie wird dann nicht mehr gesendet.', 'Löschen')) return; try { await api('mail/postausgang/' + el.dataset.id, { methode: 'DELETE' }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };
A.mlPostSenden = async () => { try { const r = await api('mail/postausgang/senden', { methode: 'POST', daten: {} }); toast(`${r.gesendet} gesendet, ${r.wartet} warten weiter${r.fehler ? ', ' + r.fehler + ' mit Fehler' : ''}.`, r.fehler ? 'fehler' : ''); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); } };

/** Dialog „Per E-Mail senden“: dateien = [{id, name}] aus der Ablage, protokolle = [{name, html, bezug}] */
export async function mailDialog({ anlage, auftrag = '', dateien = [], protokolle = [], betreff = '' }) {
  if (!F.darfTaetig('mail', hol(anlage))) { toast('Der Mail-Versand ist für dich nicht freigegeben.', 'fehler'); return false; }
  let v; try { v = await api('mail/vorschlag?' + new URLSearchParams({ anlage: anlage || '', ...(auftrag ? { auftrag } : {}) })); } catch (e) { toast(S.online ? e.message : 'Der Mail-Versand braucht eine Verbindung zum Server.', 'fehler'); return false; }
  if (!v.bereit) { if (await frage('E-Mail einrichten', 'Für den Versand fehlt noch dein Ausgangsserver. Jetzt eintragen?', 'Zu den Einstellungen')) location.hash = '#/einstellungen/mail'; return false; }
  const kopie = v.allgemein ? (v.eigene ? `Versand über ${v.allgemein}. Du bekommst eine Blindkopie an ${v.eigene}.` : `Versand über ${v.allgemein}. Für eine Blindkopie an dich fehlt deine eigene Adresse (Einstellungen › Mein Konto › E-Mail).`) : '';
  if (protokolle.length && !v.pdf) { toast('Protokolle lassen sich nicht in PDF umwandeln: Am Server fehlt Edge, Chrome oder Chromium.', 'fehler'); return false; }
  const anh = [...dateien.map(f => f.name), ...protokolle.map(p => p.name + '.pdf')], haupt = v.empfaenger.find(e => e.haupt) || v.empfaenger[0];
  const titel = betreff || [anh.length === 1 ? anh[0].replace(/\.[a-z0-9]+$/i, '') : mehrzahl(anh.length, 'Dokument', 'Dokumente'), v.anlage].filter(Boolean).join(' – ');
  const ok = await dialog('Per E-Mail senden', `<div id="maildlg"><div class="raster">
    <label class="feld breit"><span>An *</span><input id="ma-an" ${listenAttr('ma-vor', ';')} value="${esc(haupt?.email || '')}" required placeholder="mehrere Adressen mit ; trennen"><datalist id="ma-vor">${v.empfaenger.map(e => `<option value="${esc(e.email)}">${esc(e.name)}</option>`).join('')}</datalist>
      ${v.empfaenger.length ? `<span class="knopfreihe links"><small class="mut">Vorschläge:</small>${v.empfaenger.map(e => `<button type="button" class="b mini" data-mailan="${esc(e.email)}">${esc(e.name || e.email)}</button>`).join('')}</span>` : '<small class="mut">Kein Ansprechpartner mit E-Mail-Adresse hinterlegt.</small>'}</label>
    <label class="feld breit"><span>Kopie</span><input id="ma-cc"></label>
    <label class="feld breit"><span>Betreff *</span><input id="ma-betreff" maxlength="200" value="${esc(titel)}" required></label>
    <label class="feld breit"><span>Text</span><textarea id="ma-text" rows="7" maxlength="20000">${esc(`Guten Tag,\n\nanbei ${anh.length === 1 ? 'das Dokument' : 'die Dokumente'} zu ${v.anlage || 'Ihrer Anlage'}.\n\n${v.signatur || 'Mit freundlichen Grüßen\n' + S.benutzer.name}`)}</textarea></label></div>
    <p><b>Anhänge:</b> ${anh.map(esc).join(', ') || '<span class="mut">keine</span>'}${protokolle.length ? ' <small class="mut">(Protokolle gehen als PDF)</small>' : ''}</p>${kopie ? `<p class="mut klein" id="ma-postfach">${esc(kopie)}</p>` : ''}</div>`, {
    okText: 'Senden', breit: true, beiOk: async d => {
      pflicht(d);
      const r = await api('mail/senden', { methode: 'POST', daten: { anlage, an: $('#ma-an', d).value, kopie: $('#ma-cc', d).value, betreff: $('#ma-betreff', d).value, text: $('#ma-text', d).value, dateien: dateien.map(f => f.id), protokolle } });
      return r.wartet ? { wartet: r.hinweis } : true;
    }
  });
  if (ok?.wartet) toast(ok.wartet); else if (ok) toast('Mail gesendet.');
  if (ok) UI.neuZeichnen();
  return !!ok;
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-mailan]'); if (!b) return; const i = $('#ma-an'), l = i.value.split(/[;,\s]+/).filter(Boolean); if (!l.includes(b.dataset.mailan)) l.push(b.dataset.mailan); i.value = l.join('; '); });

/** Protokoll einer Prüfung, Inbetriebnahme oder eines Einsatzes versenden (data-art, data-id) */
A.mailProtokoll = async el => {
  const x = hol(el.dataset.id); if (!x) return;
  const P = await import('./protokoll.js'), R = await import('./revision.js'), E = await import('./einsatz.js');
  if (x.status === 'abgeschlossen' && R.protokollGesperrt(x)) return;   // Protokoll wird nach einem zweiten Abschluss neu erstellt (P4.4)
  const html = (x.status === 'abgeschlossen' && x.protokoll) || (el.dataset.art === 'einsatz' ? P.einsatzHtml(x) : F.ibnArt(x.art) ? P.ibnHtml(x) : P.pruefungHtml(x));
  const a = hol(x.anlage), was = el.dataset.art === 'einsatz' ? (E.EARTEN[x.art] || 'Einsatz') : x.art;
  const name = `${was} ${x.quartal ? `Q${x.quartal}-${x.jahr} ` : ''}${de(x.datum || x.tage?.[0] || '')} ${a?.bez || ''}${R.revNr(x) > 1 ? ' ' + R.revName(R.revNr(x)) : ''}`.replace(/\s+/g, ' ').trim();
  mailDialog({ anlage: x.anlage, auftrag: (!['Wartung', 'Inspektion'].includes(x.art) && x.auftrag) || '', protokolle: [{ name, html, bezug: x.id }] });
};
/** Versandnachweis einer Anlage als Tabelle (Dokumentation) */
export async function versandHtml(aid) {
  let r; try { r = await api('mail/versand?anlage=' + encodeURIComponent(aid)); } catch (e) { return ''; }
  if (!r.liste.length) return '';
  return `<h3>Mail-Versand</h3><table class="liste eng" id="mlversand"><thead><tr><th>Gesendet</th><th>Von</th><th>An</th><th>Betreff</th><th>Anhänge</th></tr></thead><tbody>${r.liste.map(m => `<tr><td>${de(m.zeit)}</td><td>${esc(m.wer || '')}</td><td>${esc(m.an)}</td><td>${esc(m.betreff)}</td><td><small>${esc(m.anhaenge.join(', '))}</small></td></tr>`).join('')}</tbody></table>`;
}
export { $$ };
