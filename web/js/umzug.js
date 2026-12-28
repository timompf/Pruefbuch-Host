// BMA Servicebuch – Seite unter der früheren http-Adresse (28.12.2026: https ist Pflicht). Leitet auf dieselbe Adresse mit https um. Der Browser
// führt http und https getrennt: Was hier noch nicht gesendet ist, wird vorher als Abgleichsdatei gespeichert und dort eingelesen.
import { $, esc, mehrzahl, herunterladen } from './kern.js';
import * as SP from './speicher.js';

const ziel = 'https://' + location.host + location.pathname + location.search + location.hash, FERTIG = 'servicebuch-umzug';
const weiter = () => location.replace(ziel);
const zeigen = html => { $('main').innerHTML = `<h1>BMA Servicebuch</h1>${html}`; };

async function los() {
  if (localStorage.getItem(FERTIG)) return weiter();
  const n = await SP.bestandLesen();
  if (!n.aenderungen && !n.dateien) return weiter();
  const was = [n.aenderungen ? mehrzahl(n.aenderungen, 'Änderung', 'Änderungen') : '', n.dateien ? mehrzahl(n.dateien, 'Datei', 'Dateien') : ''].filter(Boolean).join(' und ');
  zeigen(`<p><b>Das Servicebuch läuft jetzt verschlüsselt unter einer neuen Adresse.</b></p><p>In diesem Browser sind noch nicht gesendet: ${esc(was)}. So gehen sie nicht verloren:</p>
    <ol><li>Hier als Datei speichern.</li><li>Zur neuen Adresse wechseln und anmelden.</li><li>Dort unter Einstellungen › Geräte &amp; Abgleich › Abgleich „Abgleichsdatei einlesen“ wählen.</li></ol>
    <div class="knopfreihe"><button type="button" class="b primaer" id="uz-datei">Als Datei speichern</button><button type="button" class="b" id="uz-weiter" disabled>Zur neuen Adresse</button></div>`);
  $('#uz-datei').addEventListener('click', async () => {
    herunterladen(`abgleich-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(await SP.abgleichsdatei()));
    $('#uz-weiter').disabled = false;
  });
  $('#uz-weiter').addEventListener('click', () => { localStorage.setItem(FERTIG, '1'); weiter(); });
}
los().catch(e => {
  zeigen(`<p>Das Servicebuch läuft jetzt verschlüsselt unter einer neuen Adresse.</p><p class="fehler">Der Speicher dieses Browsers ließ sich nicht prüfen: ${esc(e.message)}</p><p><a class="b primaer" href="${esc(ziel)}">Zur neuen Adresse</a></p>`);
});
