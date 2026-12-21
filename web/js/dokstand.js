// BMA Servicebuch – Stände und Revisionen der Dokumente (1.9.0, Spec B9). Rein, ohne Imports.
// Erstausgabe ohne Nummer (rev 0), weitere Stände R01, R02 … wie bei den Protokoll-Revisionen. Ein neuer Stand ist ein eigener Datensatz
// (Kopie als Entwurf) mit reihe = Kennung der Erstausgabe und vorgaenger = Kennung des alten Stands; der alte Stand bleibt unverändert.
const pad = n => String(n).padStart(2, '0');
export const revText = rev => (+rev > 0 ? 'R' + pad(+rev) : '');
const UML = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
const sauber = t => String(t || '').replace(/[äöüÄÖÜß]/g, c => UML[c]).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** JJJJ-MM-TT-OBJEKT-DOKUMENT[-R01] */
export const dateiname = (fertig, objekt, titel, rev = 0) => [String(fertig || '').slice(0, 10), sauber(objekt) || 'Objekt', sauber(titel) || 'Dokument', ...(+rev > 0 ? [revText(rev)] : [])].join('-');
/** Felder des neuen Stands; neuErzeugt = { bloecke, kopf } aus den Daten (sonst Inhalt übernehmen) */
export function neuerStand(dok, { neuErzeugt = null, notiz = '', von = '', datum = '' } = {}) {
  const rev = (+dok.rev || 0) + 1;
  return { art: dok.art, titel: dok.titel, anlage: dok.anlage, pruefung: dok.pruefung || '', ...(dok.auftrag ? { auftrag: dok.auftrag } : {}), ...(dok.vorgang ? { vorgang: dok.vorgang } : {}),
    ...(dok.bild ? { bild: JSON.parse(JSON.stringify(dok.bild)) } : {}), /* K2.2: feste Positionen je Gerät */ ...JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(dok).filter(([k]) => k.startsWith('bpos_'))))), kopf: neuErzeugt?.kopf || dok.kopf || {}, bloecke: JSON.parse(JSON.stringify(neuErzeugt?.bloecke || dok.bloecke || [])),
    ...(!neuErzeugt && dok.vonHand ? { vonHand: true } : {}), rev, reihe: dok.reihe || dok.id, vorgaenger: dok.id, unterschriften: {}, fertig: '', gesperrt: false, pdf: '', name: '',
    revisionen: [...(dok.revisionen || []), { rev, datum, notiz: String(notiz || '').trim().slice(0, 500), von }] };
}
/** Ist dok der neueste Stand seiner Reihe? (bei zwei gleich neuen Ständen beide) – nur dort „Neuer Stand“ anbieten */
export const istNeuester = (dok, doks) => !(doks || []).some(x => x.id !== dok.id && (x.reihe || x.id) === (dok.reihe || dok.id) && (+x.rev || 0) > (+dok.rev || 0));
/** Dokumentliste nach Reihen: je Reihe der neueste Stand, frühere Stände, doppelt = zwei Stände mit der höchsten Revision (offline gleichzeitig angelegt) */
export function standListe(doks) {
  const G = new Map();
  for (const d of doks || []) { const k = d.reihe || d.id; if (!G.has(k)) G.set(k, []); G.get(k).push(d); }
  return [...G].map(([reihe, L]) => {
    L.sort((a, b) => (+b.rev || 0) - (+a.rev || 0) || String(b.zeit || '').localeCompare(String(a.zeit || '')));
    const max = +L[0].rev || 0;
    return { reihe, neuester: L[0], frueher: L.slice(1), doppelt: L.filter(d => (+d.rev || 0) === max).length > 1 };
  });
}
const GRUND = {
  mgverz: [i => i.gruppen > 0, 'keine Meldergruppen (Anlage oder Entwurf)'], geraete: [i => i.gruppen > 0, 'keine Meldergruppen (Anlage oder Entwurf)'],
  steuermatrix: [i => i.steuer > 0, 'keine Steuerungen'], ibnprotokoll: [i => !!i.ibn, 'keine Inbetriebnahme'], schallmessung: [i => i.messpunkte > 0, 'keine Messpunkte'],
  uebergabe: [i => !!(i.uebergabe || i.unterweisung), 'kein Schritt Übergabe oder Unterweisung im Auftrag'], unterweisung: [i => !!i.unterweisung, 'kein Schritt Unterweisung im Auftrag'],
  abnahme: [i => !!i.abnahme, 'kein Schritt Sachverständigenabnahme im Auftrag'], maengelbericht: [i => i.maengel > 0, 'keine offenen Mängel'],
};
/** Liegen die Daten für ein Dokument vor? info = { gruppen, steuer, ibn, messpunkte, uebergabe, unterweisung, abnahme, maengel } */
export function quellen(art, info = {}) { const g = GRUND[art]; return !g || g[0](info) ? { ok: true, grund: '' } : { ok: false, grund: g[1] }; }
/** Reihenfolge der Entstehung: zeit (Sekunden), bei gleicher Sekunde angelegt (Millisekunden), zuletzt die Kennung – so entscheidet jedes Gerät gleich
 *  (20.12.2026: zwei Abschlüsse in derselben Sekunde ergaben sonst zufällig R01, Test browser_abschluss wackelte) */
export const nachZeit = (a, b) => String(a.zeit || '').localeCompare(String(b.zeit || '')) || (+a.angelegt || 0) - (+b.angelegt || 0) || String(a.id || '').localeCompare(String(b.id || ''));
/** Lastenheft 16.12.2026 (2.6, 1): Zwei unabhängig angelegte Dokumente gleicher Art zur selben Prüfung (offline auf zwei Geräten) →
 *  das spätere (zeit) wird der nächste Stand in der Reihe des früheren; das frühere bleibt mit seinen Unterschriften als früherer Stand.
 *  → { haupt, frueher, felder } (felder: für das spätere zu speichern) oder null */
export function zweiteFassung(a, b) {
  if (!a || !b || a.id === b.id || a.art !== b.art || !a.pruefung || a.pruefung !== b.pruefung) return null;
  if ((a.reihe || a.id) === (b.reihe || b.id) || a.reihe === b.id || b.reihe === a.id) return null;   // schon eine Reihe
  const [frueher, haupt] = nachZeit(a, b) <= 0 ? [a, b] : [b, a];
  const rev = Math.max(+frueher.rev || 1, +haupt.rev || 1) + 1;
  return { haupt, frueher, felder: { reihe: frueher.reihe || frueher.id, rev, vorgaenger: frueher.id,
    revisionen: [...(frueher.revisionen || []), { rev, datum: String(haupt.zeit || '').slice(0, 10), notiz: 'Zweite Fassung (offline auf einem anderen Gerät angelegt)', von: haupt.von || '' }] } };
}
