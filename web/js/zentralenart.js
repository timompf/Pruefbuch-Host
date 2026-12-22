// BMA Servicebuch – Arten von Zentralen und Vorauswahl für das Blockschaltbild (22.12.2026). Reines Modul ohne Imports.
// Vorgabe: Vorausgewählt bzw. gezeichnet wird nur, was an der Anlage erfasst ist; die Art der Zentrale folgt dem Anlagentyp.

/** Art → Kurzzeichen im Bild, Name der Zentrale, Überschrift im Kasten, fw: mit Feuerwehrperipherie, ue: mit Übertragungseinrichtung */
export const ZARTEN = {
  BMA: { kz: 'BMZ', zentrale: 'Brandmelderzentrale', anlage: 'Brandmelderanlage', fw: true, ue: true },
  EMA: { kz: 'EMZ', zentrale: 'Einbruchmelderzentrale', anlage: 'Einbruchmeldeanlage', ue: true },
  KMZ: { kz: 'KMZ', zentrale: 'Kombinierte Melderzentrale', anlage: 'Brand-/Einbruchmeldeanlage', fw: true, ue: true },
  RWA: { kz: 'RWA', zentrale: 'RWA-Zentrale', anlage: 'Rauch- und Wärmeabzug' },
  SAA: { kz: 'SAZ', zentrale: 'Sprachalarmzentrale', anlage: 'Sprachalarmanlage' },
  FSA: { kz: 'FSA', zentrale: 'Zentrale der Feststellanlage', anlage: 'Feststellanlage' },
  SIBE: { kz: 'SiBe', zentrale: 'Zentrale der Sicherheitsbeleuchtung', anlage: 'Sicherheitsbeleuchtung' },
  LOE: { kz: 'EST', zentrale: 'Löschsteuerzentrale', anlage: 'Löschanlage' },
  ZK: { kz: 'ZKZ', zentrale: 'Zutrittskontrollzentrale', anlage: 'Zutrittskontrolle' },
  SONST: { kz: 'Z', zentrale: 'Zentrale', anlage: '' }
};
/** Anlagentyp → Art der Zentrale; ohne Typ BMA (wie überall im Programm), eigene Typen „SONST“ */
export const zartVonTyp = typ => !typ ? 'BMA' : ZARTEN[typ] ? typ : 'SONST';
/** Art eines Knotens im Bild; Bilder vor dem 22.12.2026 haben keine Angabe und zeigen Brandmelderzentralen */
export const zartId = k => ZARTEN[k?.zart] ? k.zart : 'BMA';
export const zartVon = k => ZARTEN[zartId(k)];
/** Kurzzeichen mit Nummer („BMZ 1“, „EMZ“) */
export const zKurz = z => zartVon(z).kz + (z?.nr != null && String(z.nr) !== '' ? ` ${z.nr}` : '');
/** Name nennt die Art schon (dann keine zweite Überschrift im Kasten bzw. im Schriftfeld) */
export function nenntArt(z) {
  const A = zartVon(z), n = String(z?.name || '').toLowerCase(); if (!A.anlage) return true;
  return zartId(z) === 'BMA' ? /^brandmelder/.test(n) : n.startsWith(A.zentrale.toLowerCase()) || n.startsWith(A.anlage.toLowerCase());
}

const istBaugruppe = g => g.unterart === 'Baugruppe' || !!g.bestandteil;
const text = v => String(v ?? '').trim();
/** Erfasste Zentralen der Anlage: [{ nr, name, haupt }], Hauptzentrale zuerst. Ohne erfasste Zentrale eine aus Hersteller/Modell bzw. dem Namen der Art */
export function zentralenErfasst({ typ = '', hersteller = '', modell = '', geraete = [] } = {}) {
  const A = ZARTEN[zartVonTyp(typ)], std = [hersteller, modell].map(text).filter(Boolean).join(' ') || A.zentrale, benutzt = new Set();
  const Z = (geraete || []).filter(g => g && g.kat === 'zentrale' && !istBaugruppe(g)).map(g => {
    let nr = text(g.znr) || '1'; for (let n = 2; benutzt.has(nr); n++) nr = String(n); benutzt.add(nr);
    return { nr, name: [g.hersteller, g.typ].map(text).filter(Boolean).join(' ') || text(g.bez) || std, haupt: !!g.haupt };
  });
  if (!Z.length) return [{ nr: '1', name: std, haupt: true }];
  return Z.sort((a, b) => (b.haupt - a.haupt) || a.nr.localeCompare(b.nr, 'de', { numeric: true }));
}
/** Peripherie zum Ankreuzen: [Kennung wie im Bild, Bezeichnung] */
export const PERIPHERIE = [['UE', 'Übertragungseinrichtung (ÜE)'], ['SDA', 'FSD-Adapter'], ['FSD', 'Feuerwehr-Schlüsseldepot (FSD)'], ['FSDH', 'FSD-Heizung'], ['FSE', 'Freischaltelement (FSE)'], ['FBL', 'Feuerwehr-Blitzleuchte'], ['FGB', 'Feuerwehr-Gebäudefunk (FGB)'], ['LKD', 'Laufkartendepot']];
/** Vorauswahl beim Erzeugen. erfasst: Menge der erfassten Kennungen (blockschaltbild.js › fwpArten), ue: Übertragungseinrichtung an der Anlage angegeben,
 *  netz: Netzteile. → { fibs: 'keine'|'gruppe'|'einzeln'|'FAT'|'FBF', fibsZeigen, teile: [{ id, name, an }], uv } */
export function vorauswahl({ typ = '', erfasst = new Set(), ue = false, netz = [], geraete = [] } = {}) {
  const A = ZARTEN[zartVonTyp(typ)], hat = id => erfasst.has(id) || (id === 'UE' && !!ue), fat = hat('FAT'), fbf = hat('FBF');
  return {
    fibs: hat('FIBS') ? 'gruppe' : fat && fbf ? 'einzeln' : fat ? 'FAT' : fbf ? 'FBF' : 'keine',
    fibsZeigen: !!A.fw || hat('FIBS') || fat || fbf,
    teile: PERIPHERIE.filter(([id]) => A.fw || (id === 'UE' && A.ue) || hat(id)).map(([id, name]) => ({ id, name, an: hat(id) })),
    uv: (netz || []).length > 0 || (geraete || []).some(g => g?.kat === 'netzteil')
  };
}
/** Erfasste abgesetzte Bedienfelder und Anzeigetableaus (ohne FAT und FBF) → [{ name, typ }] je Stück, höchstens 20 */
export function bedienfelderErfasst(geraete) {
  const out = [];
  for (const g of geraete || []) {
    const n = `${g?.bez || ''} ${g?.typ || ''}`; if (!g || g.kat === 'fwp' || !/bedienfeld|bedienteil|anzeigetableau|paralleltableau/i.test(n) || /feuerwehr/i.test(n)) continue;
    const anz = Math.max(1, parseInt(g.anz, 10) || 1), name = text(g.bez) || text(g.typ);
    for (let i = 1; i <= anz && out.length < 20; i++) out.push({ name: anz > 1 ? `${name} ${i}` : name });
  }
  return out;
}
