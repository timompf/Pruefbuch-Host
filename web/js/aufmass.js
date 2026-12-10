// BMA Servicebuch – Aufmaß eines Auftrags (seit 1.7.0, Spec 2): berechnete Ansicht je Position. Rein (nutzt nur buchung.js).
// beauftragt · geliefert · zurück · verbraucht (= geliefert − zurück oder „gezählt“) · geleistet (Stunden bei Einheit h);
// Fahrzone als eigene Position (Anzahl = Paare Techniker × Tag je Zone); Material ohne Position als Zusatzposition („nicht beauftragt“).
import { zoneZaehlung } from './buchung.js';
const zahl = v => { if (v === '' || v == null) return 0; const z = +String(v).replace(',', '.'); return isFinite(z) ? z : 0; };
const runde = z => Math.round(z * 1000) / 1000;
export function aufmassZeilen(au, b = [], o = {}) {
  const gez = o.gezaehlt || {}, P = (au?.positionen || []).map((p, i) => p.pid ? p : { ...p, pid: 'p' + i }).filter(p => !p.ep || p.ep_ok);
  const stunden = runde(b.filter(x => x.typ === 'stunde').reduce((s, x) => s + zahl(x.std), 0));
  const zeilen = P.map(p => {
    const L = b.filter(x => x.pid === p.pid), geliefert = runde(L.filter(x => x.typ === 'lieferung').reduce((s, x) => s + zahl(x.menge), 0)), zurueck = runde(L.filter(x => x.typ === 'rueck').reduce((s, x) => s + zahl(x.menge), 0));
    const g = gez[p.pid] != null && gez[p.pid] !== '';
    return { pid: p.pid, text: p.artikel || '', einheit: p.einheit || '', beauftragt: zahl(p.anz), geliefert, zurueck, verbraucht: g ? zahl(gez[p.pid]) : runde(geliefert - zurueck), gezaehlt: g, geleistet: /^h$|^std/i.test(p.einheit || '') ? stunden : 0, zusatz: false };
  });
  const zus = new Map();
  for (const x of b) if ((x.typ === 'lieferung' || x.typ === 'rueck') && !x.pid) {
    const k = String(x.text || '').trim().toLowerCase(); if (!zus.has(k)) zus.set(k, { pid: 'z:' + k, text: String(x.text || '').trim(), einheit: x.einheit || '', beauftragt: 0, geliefert: 0, zurueck: 0, verbraucht: 0, gezaehlt: false, geleistet: 0, zusatz: true });
    const z = zus.get(k); if (x.typ === 'lieferung') z.geliefert = runde(z.geliefert + zahl(x.menge)); else z.zurueck = runde(z.zurueck + zahl(x.menge));
  }
  for (const z of zus.values()) { const g = gez[z.pid]; z.gezaehlt = g != null && g !== ''; z.verbraucht = z.gezaehlt ? zahl(g) : runde(z.geliefert - z.zurueck); zeilen.push(z); }
  for (const [zone, n] of Object.entries(zoneZaehlung(b)).sort()) zeilen.push({ pid: 'zone:' + zone, text: `Anfahrt Zone ${zone}`, einheit: 'Anz.', beauftragt: 0, geliefert: 0, zurueck: 0, verbraucht: n, gezaehlt: false, geleistet: 0, zusatz: false, fahrzone: true });
  return zeilen;
}
