// BMA Servicebuch – Smartphone koppeln (seit 1.5.5): Adresse und Port des Servers wählbar, daraus Adresse und QR-Code
// für die App (Adresse + Einmal-Code, bei https der Fingerabdruck des Zertifikats). Verwendet beim eigenen Kopplungscode, im Administrator-Dialog
// „Gerät koppeln“ und als Information unter Einstellungen › Mein Konto › Meine Geräte.
import { $, esc, frage } from './kern.js';
import { api } from './speicher.js';
import { qrSvg } from './qr.js';

/** Anfrage des Geräts mit Adresse des Servers (tun(daten)): Kennt das Gerät das Zertifikat noch nicht, fragt es mit dem Fingerabdruck nach und
 *  wiederholt die Anfrage nach der Zustimmung. → Ergebnis oder null (abgebrochen); andere Fehler gehen weiter. */
export async function mitZertifikat(tun, daten) {
  try { return await tun(daten); }
  catch (e) {
    const fp = e.extra?.zertifikat && !daten.vertrauen && e.extra.fingerabdruck;
    if (!fp) throw e;
    const ja = await frage('Zertifikat des Servers', `${e.message} Fingerabdruck (SHA-256): ${fp.replace(/(..)(?=.)/g, '$1:').toUpperCase()}. Diesem Server dauerhaft vertrauen?`, 'Vertrauen');
    return ja ? tun({ ...daten, vertrauen: true, fingerabdruck: fp }) : null;
  }
}

let ZUGANG = null;
/** Adressen und Ports des Servers (einmal je Seite geladen) */
export async function zugang() { if (!ZUGANG) ZUGANG = await api('zugang'); return ZUGANG; }
const merken = w => { try { localStorage.setItem('sb-koppeln', JSON.stringify(w)); } catch (e) { } };
const gemerkt = () => { try { return JSON.parse(localStorage.getItem('sb-koppeln') || '{}'); } catch (e) { return {}; } };
const bytes = t => new TextEncoder().encode(t).length;

/** Auswahl Adresse/Port, Adresse für die App und (mit code) QR-Code; Schalter tragen data-k und werden über koppelnBinden verdrahtet */
export function koppelnHtml(z, code = '') {
  const lokal = /^(127\.|localhost$|\[?::1)/.test(location.hostname), g = gemerkt();
  const hosts = [...new Set([...(z.ips || []), z.name, lokal ? '' : location.hostname].filter(Boolean))];
  const ports = [...new Set([z.ports?.http, z.ports?.https].filter(Boolean))].map(p => [String(p), `Port ${p}`]).concat([['eigen', 'eigener Port (z. B. Portweiterleitung) …']]);
  const host = hosts.includes(g.adresse) ? g.adresse : hosts[0] || location.hostname, port = ports.some(p => p[0] === g.port) ? g.port : ports[0][0];
  return `<div class="koppelinfo" data-code="${esc(code)}">
    ${z.hinweis ? `<p class="hinweis">${esc(z.hinweis)}</p>` : ''}
    <div class="raster"><label class="feld"><span>Adresse des Servers</span><select data-k="adresse">${hosts.map(h => `<option ${h === host ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select><small class="mut">die Adresse, unter der das Smartphone den Server erreicht (WLAN, VPN)</small></label>
    <label class="feld"><span>Port</span><select data-k="port">${ports.map(([v, t]) => `<option value="${v}" ${v === port ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="feld" ${port === 'eigen' ? '' : 'hidden'}><span>Eigener Port</span><input data-k="eigen" inputmode="numeric" value="${esc(g.eigen || '')}" placeholder="z. B. 9443"></label></div>
    <p>Adresse für die App: <b class="koppel-url"></b> <span class="koppel-fp"></span></p>
    ${code ? '<div class="zugangqr"></div><p class="mut klein koppel-qrhinweis"></p>' : ''}</div>`;
}
/** Adresse und QR-Code nach der Auswahl neu zeichnen */
export function koppelnZeichnen(box) {
  const z = ZUGANG; if (!box || !z) return;
  const k = n => $(`[data-k="${n}"]`, box), port = k('port').value, eigen = port === 'eigen';
  k('eigen').closest('label').hidden = !eigen;
  const nr = parseInt(eigen ? k('eigen').value : port, 10), url = `https://${k('adresse').value}${nr ? ':' + nr : ''}`;
  merken({ adresse: k('adresse').value, port, eigen: k('eigen').value });
  $('.koppel-url', box).textContent = url;
  const fp = z.https?.fp ? '&f=' + z.https.fp.slice(0, 16) : '';
  $('.koppel-fp', box).innerHTML = fp ? `<span class="marke gruen" title="Fingerabdruck ${esc(z.https.fp)}">verschlüsselt, Zertifikat wird fest hinterlegt</span>` : '';
  const code = box.dataset.code, q = $('.zugangqr', box); if (!code || !q) return;
  let t = `${url}/#k=${code}`; if (fp && bytes(t + fp) <= 62) t += fp;
  if (eigen && !(nr >= 1 && nr <= 65535)) { q.innerHTML = ''; $('.koppel-qrhinweis', box).textContent = 'Bitte einen Port von 1 bis 65535 eingeben.'; return; }
  if (bytes(t) > 62) { q.innerHTML = ''; $('.koppel-qrhinweis', box).textContent = 'Die Adresse ist für einen QR-Code zu lang – bitte Adresse und Code in der App eintippen.'; return; }
  q.innerHTML = `<figure>${qrSvg(t, '', 46)}<figcaption>${esc(url)}</figcaption></figure>`;
  $('.koppel-qrhinweis', box).textContent = 'In der App „QR-Code scannen“ wählen – oder Adresse und Code eintippen. Über Bluetooth: in der App den PC wählen und den Code eintippen.';
}
document.addEventListener('change', e => { const b = e.target.closest?.('.koppelinfo'); if (b && e.target.dataset.k) koppelnZeichnen(b); });
document.addEventListener('input', e => { const b = e.target.closest?.('.koppelinfo'); if (b && e.target.dataset.k) koppelnZeichnen(b); });

/** Ausführliche Hinweise (Meine Geräte): Schritte, Verbindungswege, Gültigkeit, Sicherheit */
export function koppelnHinweise(z, bt = null) {
  return `<p>App installieren, hier den Code anfordern (gilt einmal, 15 Minuten), in der App „QR-Code scannen“ – oder Adresse und Port eintippen. <a class="anleitung" href="#/wiki/bedienung-koppeln" data-anleitung="bedienung-koppeln">Hilfe</a></p>
    <h4>Verbindungswege des Servers „${esc(z.name)}“</h4><dl class="daten">
    <dt>Netzwerk</dt><dd>${(z.ips || []).map(esc).join(', ') || '–'} · Port ${[...new Set([z.ports?.http, z.ports?.https].filter(Boolean))].map(esc).join(' oder ')} (https)</dd>
    ${z.https?.fp ? `<dt>Zertifikat (https)</dt><dd><small class="fp">${esc(z.https.fp.match(/.{1,4}/g).join(' '))}</small><br><a href="servicebuch.crt" download>Zertifikat herunterladen</a> <small class="mut">(auf PCs als vertrauenswürdig hinterlegen, dann warnt der Browser nicht mehr)</small></dd>` : ''}
    <dt>Bluetooth</dt><dd>${bt ? (bt.moeglich ? (bt.laeuft ? `bereit, Kanal ${esc(bt.kanal)}, PC „${esc(bt.pc)}“ – vorher im Betriebssystem und in Android koppeln` : 'aus (Einstellungen › Geräte & Abgleich › Kopplung)') : 'auf diesem Rechner nicht möglich') : 'Einstellungen › Geräte & Abgleich › Kopplung'}</dd></dl>
    <p class="mut klein">Von unterwegs: über das VPN der Firma statt einer Portfreigabe ins Internet. Nach dem Koppeln liegt eine verschlüsselte Kopie der Daten auf dem Smartphone; ohne Kontakt zum Server bleibt sie bis zur Sperrfrist nutzbar.</p>`;
}
