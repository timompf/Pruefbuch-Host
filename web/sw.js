// BMA Servicebuch – Service Worker: Oberfläche ohne Verbindung starten (nur bei https bzw. localhost aktiv)
const STAND = 'servicebuch-1.8.0';
const DATEIEN = ['./', 'index.html', 'app.css', 'katalog.json', 'wiki.json', 'manifest.webmanifest', 'symbol.png', 'symbol-192.png', 'symbol-512.png', 'profile/beispiel.json', 'zxing/zx.js', 'zxing/zxing_reader.wasm',
  'js/abgleich.js', 'js/anlage.js', 'js/anlagenabgleich.js', 'js/app.js', 'js/aufmass.js', 'js/auftragsbuch.js', 'js/blockschaltbild.js', 'js/bsbeditor.js', 'js/buchung.js', 'js/dateien.js', 'js/dokument.js', 'js/dokumenteditor.js', 'js/einsatz.js', 'js/einstellungen.js', 'js/entwurf.js', 'js/fach.js', 'js/ibn.js', 'js/ibnanlage.js', 'js/importaenderungen.js', 'js/importansicht.js', 'js/importe.js', 'js/importuebernahme.js', 'js/karten.js', 'js/katalogeditor.js', 'js/kern.js', 'js/klaerung.js', 'js/klaerungsansicht.js', 'js/kontrollliste.js', 'js/koppeln.js', 'js/kunde.js', 'js/kundenimport.js', 'js/kundenplan.js', 'js/listen.js', 'js/lokal.js', 'js/mail.js', 'js/matrixmenue.js', 'js/messung.js', 'js/messungui.js', 'js/mitlesen.js', 'js/notizen.js', 'js/objekt.js', 'js/plaene.js', 'js/planeditor.js', 'js/plaus.js', 'js/protokoll.js', 'js/pruefung.js', 'js/qr.js', 'js/reihenfolge.js', 'js/revision.js', 'js/scan.js', 'js/signatur.js', 'js/kontakte.js', 'js/speicher.js', 'js/stamm.js', 'js/phasen.js', 'js/auftrag.js', 'js/phasenteile.js', 'js/aufgaben.js', 'js/suchwahl.js', 'js/tasten.js', 'js/vertrag.js', 'js/vorgaben.js', 'js/wiki.js', 'js/wischen.js', 'js/word.js',
  'wiki/g-akku.png', 'wiki/g-aufbau.png', 'wiki/g-brandfallsteuerung.png', 'wiki/g-erdschluss.png', 'wiki/g-funktionserhalt.png', 'wiki/g-fw-zugang.png', 'wiki/g-grenzwert.png', 'wiki/g-jahresplan.png', 'wiki/g-laufkarte.png', 'wiki/g-melderabstand.png', 'wiki/g-ringbus.png', 'wiki/g-stoerungssuche.png', 'wiki/g-treppenraum.png', 'wiki/g-ueberbrueckung.png', 'wiki/g-uebertragung.png', 'wiki/g-vernetzung.png', 'wiki/g-verzoegerung.png', 'wiki/g-waermepolster.png',
  'vorlagen/geraeteverzeichnis.docx', 'vorlagen/kundenliste.xlsx', 'vorlagen/laufzettel.docx', 'vorlagen/meldegruppenverzeichnis.docx'];
self.addEventListener('install', e => { e.waitUntil(caches.open(STAND).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== STAND).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // Netz zuerst (immer der neueste Stand), ohne Verbindung aus dem Zwischenspeicher
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(STAND).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
