// Blockschaltbild (Spec 6, F2–F4, G1–G2): Ringliste, Layout mit Seitenumbruch, Zeichnung mit Standardteilen, Netzwerk, Bedienteile.
// Aufruf: node tests/blockschaltbild_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const B = await import(pathToFileURL(BASIS + '/web/js/blockschaltbild.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const wirft = f => { try { f(); return false; } catch (e) { return true; } };
// P1.10 (Liste 15.12.2026, D4): bildAusAnlage fällt ohne o.fwp nicht mehr auf die Vorgabekette zurück. Die Zeichen- und Editortests unten
// brauchen die Kette weiter – sie übergeben sie über bildK als erfasste Geräte (gleiches Ergebnis wie früher ohne o.fwp).
const KETTE = [{ kat: 'fwp', unterart: 'FIBS' }, { kat: 'fwp', unterart: 'ÜE' }, { kat: 'fwp', unterart: 'SDA' }, { kat: 'fwp', unterart: 'FSD' }, { kat: 'fwp', unterart: 'FSD-Heizung' }, { kat: 'fwp', unterart: 'FSE' }, { kat: 'signalgeber', bez: 'Feuerwehr-Blitzleuchte' }];
const bildK = (a, T, o = {}) => B.bildAusAnlage(a, T, { fwp: KETTE, ...o });
const T = (pos, extra = {}) => ({ zentrale: '1', ring: '1', pos, adresse: String(pos), rolle: 'melder', typ: 'ORM', mg: 1, nr: pos, topologieSicher: true, ...extra });
// F2
const R = B.ringlisteBilden([T(2), T(1), { ...T(1), ring: '2' }, T(3, { rolle: 'signalgeber', typ: 'Sirene' })]);
t(Object.keys(R).sort().join() === '1|1,1|2' && R['1|1'].map(x => x.pos).join() === '1,2,3', 'Ringliste je Zentrale/Ring, nach Position', Object.keys(R));
const L = R['1|1'], v = B.verschiebe(L, 0, 2);
t(v.map(x => x.nr).join() === '2,3,1' && L.map(x => x.nr).join() === '1,2,3' && v.length === 3, 'Verschieben ändert nur die Reihenfolge (rein)', v.map(x => x.nr));
t(!L.some(x => x.stapel), 'ohne Aufruf kein Stapel');
const s = B.stapeln(L, 1, 2);
t(s.length === 2 && s[1].stapel && s[1].stapel.length === 2 && s[1].stapel.map(x => x.rolle).join() === 'melder,signalgeber', 'Stapeln nur auf Aufruf: zwei Symbole, eine Ringposition', s);
// Lastenheft 16.12. (1.5, A1): beliebige Teilnehmer stapeln, Stapel an der Position des kleinsten Index
{ const L10 = Array.from({ length: 10 }, (_, i) => ({ ...T(i + 1), adresse: String(i + 1) })), adr = x => (x.stapel || [x]).map(y => y.adresse);
  const s3 = B.stapeln(L10, [1, 6, 8]);
  t(s3.length === 8 && adr(s3[1]).join() === '2,7,9' && s3[2].adresse === '3' && s3.map(x => adr(x)[0]).join() === '1,2,3,4,5,6,8,10' && L10.length === 10 && !L10.some(x => x.stapel), 'A1: Stapel aus 2, 7, 9 an Position 2, übrige Reihenfolge erhalten, Eingabe unverändert', s3.map(adr));
  const s4 = B.stapeln(s3, [1, 4]);
  t(s4.length === 7 && adr(s4[1]).join() === '2,7,9,5' && !s4[1].stapel.some(x => x.stapel), 'A1: Stapel + Teilnehmer → größerer Stapel (flach)', s4.map(adr));
  const s5 = B.stapeln(L10, [6, 1]);
  t(adr(s5[1]).join() === '2,7', 'A1: Reihenfolge im Stapel nach Ringposition, nicht nach Wahl', adr(s5[1]));
  t(B.stapeln(L10, [3]).length === 10 && B.stapeln(L10, []).length === 10 && B.stapeln(L10, [2, 2]).length === 10, 'A1: weniger als zwei verschiedene → nichts');
  t(JSON.stringify(B.stapeln(L10, 2, 3)) === JSON.stringify(B.stapeln(L10, [2, 3])), 'A1: alter Aufruf mit zwei Zahlen wie vorher'); }
const H = [{ ...T(74), adresse: '74', topologieSicher: false }, { ...T(75), adresse: '74.1', rolle: 'signalgeber', nr: undefined, topologieSicher: false }, { ...T(76), adresse: '76', topologieSicher: false }];
const sv = B.subAdressVorschlaege(H);
t(sv.length === 1 && sv[0].melder === 0 && sv[0].signalgeber === 1 && !H.some(x => x.stapel), 'Sub-Adressen: Vorschlag 74 + 74.1, ändert nichts', sv);
const G = Array.from({ length: 250 }, (_, i) => T(i + 1));
// F4
const a = { hersteller: 'Hekatron', modell: 'Integral', geraete: {}, steuer: [{ id: 's1', gruppe: 'FSE', art: 'Sonstiges' }] };
const bild = bildK(a, G.slice(0, 12), {});
const ids = bild.knoten.map(k => k.id);
t(['FIBS', 'FSE', 'FSD', 'UE'].every(x => ids.includes(x)) && bild.kanten.some(k => k.kabel === 'NYM-J 3×1,5' && /230 V/.test(k.text)), 'Standardteile und Zuleitung 230 V immer', ids);
t(!bild.kanten.some(k => /Cat/.test(k.kabel)) && !bild.knoten.some(k => k.id === 'PA'), 'ohne Option weder Cat. 7 noch Potentialausgleich');
const bild2 = bildK(a, G.slice(0, 12), { cat7: true, pa: true });
t(bild2.kanten.some(k => /Cat\. 7/.test(k.kabel)) && bild2.knoten.some(k => k.id === 'PA'), 'mit Option Cat. 7 und Potentialausgleich');
const alle = bb => B.blaetter(bb).map(x => x.svg).join('\n'), anz = (t, re) => (t.match(re) || []).length;
const svg = alle(bild);
t(anz(svg, /class="geraet/g) >= 12 + 4 && /230 V/.test(svg) && !/<script|<image|\son\w+=/.test(svg), 'SVG: je Gerät ein Symbol, Kabelbeschriftung, kein Skript', anz(svg, /class="geraet/g));
const hk = bildK(a, H, {}); t(alle(hk).includes('Adressreihenfolge'), 'unsichere Topologie im Bild gekennzeichnet');
const bk = B.kanteSetzen(bild, bild.kanten[0].id, { kabel: 'JE-H(St)H 2×2×0,8', farbe: 'rot', text: 'Ring 1' });
t(bk.kanten[0].kabel === 'JE-H(St)H 2×2×0,8' && bk.kanten[0].farbe === 'rot' && bild.kanten[0].farbe !== 'rot' && /stroke="#c62828"/.test(alle(bk)) && !/stroke="#c62828"/.test(svg), 'Kabeltyp, Farbe rot, Beschriftung je Verbindung (rein)');
const bm = B.modulHinzu(bild, { name: 'Koppler 1', eingaenge: ['Lüftung Rückmeldung'], ausgaenge: ['Lüftung AUS', 'Klappe ZU'] });
const m = bm.knoten.find(k => k.name === 'Koppler 1'); t(m && m.ports.length === 3 && /Klappe ZU/.test(alle(bm)) && anz(alle(bm), /class="port port-aus/g) === 2 && anz(alle(bm), /class="port port-ein/g) === 1, 'Modul mit Ein-/Ausgängen: je ein Pfeil mit Kommentar', m);
const bs = B.symbolTauschen(bild, bild.knoten.find(k => k.rolle === 'melder').id, 'ORM'); t(bs.knoten.find(k => k.rolle === 'melder').symbol === 'ORM', 'Symbol je Gerät tauschbar');
// Blattform – Zeichnung (Auftrag 11.12.2026)
{ const TT = [...Array.from({ length: 12 }, (_, i) => T(i + 1, { zentrale: '1', ring: '101', ort: i ? 'Lager' : '1.OG Ostflügel Flur' })), ...Array.from({ length: 5 }, (_, i) => T(i + 1, { zentrale: '3', ring: '201', mg: 7 }))];
  const b = bildK({ hersteller: 'Esser', modell: 'Control C' }, TT, {}), kopf = { kunde: 'Muster GmbH', objekt: 'Halle <b>', kundenNr: '4711', auftragsNr: 'AB1' };
  const BL = B.blaetter(b, { kopf, datum: '11.12.2026', name: 'Tom', firma: 'Firma X' });
  t(BL.length === 3 && BL[0].art === 'allgemein' && BL[1].art === 'ring' && BL.every(x => x.svg.startsWith('<svg') && x.svg.includes(`viewBox="0 0 ${B.BLATT.b} ${B.BLATT.h}"`)), 'Blätter: Allgemein, dann je Zentrale die Ringe', BL.map(x => [x.art, x.titel]));
  t(['BMZ 1', 'BMZ 3', '>FIBS<', '>FAT<', '>FBF<', 'Prüfmelder', '230 V', 'Esser Control C'].every(x => BL[0].svg.includes(x)), 'Allgemein: alle Zentralen mit Nummer, FIBS mit FAT/FBF/Prüfmelder, Zuleitung');
  t(BL[1].zentralen.join() === 'BMZ' && BL[1].ringe.join() === '1|101' && BL[1].svg.includes('BMZ 1') && !BL[1].svg.includes('BMZ 3') && BL[1].svg.includes('Ring 101') && !BL[1].svg.includes('Ring 201'), 'Ring 101 nur an Zentrale 1');
  t(BL[2].zentralen.join() === 'BMZ_3' && BL[2].svg.includes('BMZ 3') && !BL[2].svg.includes('BMZ 1') && BL[2].svg.includes('Ring 201') && !BL[2].svg.includes('Ring 101'), 'Ring 201 nur an Zentrale 3 (eigenes Blatt)');
  t(BL.every((x, i) => ['Muster GmbH', 'Halle &lt;b&gt;', 'Blatt-Nr.:', `>${i + 1} / 3<`, '4711', 'AB1', '11.12.2026', 'Tom', 'Firma X'].every(y => x.svg.includes(y)) && !x.svg.includes('<b>')) && BL[0].svg.includes('Blockschaltbild / Allgemein') && BL[1].svg.includes('Blockschaltbild / Ring 101'), 'Schriftfeld je Blatt (Kunde, Objekt, Blatt i / n), Texte maskiert');
  const idsImBlatt = x => [...x.svg.matchAll(/class="geraet rolle-melder" data-id="([^"]+)"/g)].map(y => y[1]);
  t(idsImBlatt(BL[1]).join() === b.ringe[0].teilnehmer.join() && BL[1].svg.includes('Ostflügel Flur') && BL[1].svg.includes('>1/12<'), 'Teilnehmer in Ringreihenfolge, Bezeichnung darüber, MG/Nr. darunter');
  const kRing = b.kanten.find(k => k.ring === '1|101' && !k.rueck), kSvg = (x, id) => (x.match(new RegExp(`<g class="kante" data-id="${id}"[\\s\\S]*?</g>`)) || [''])[0];
  t(/stroke-dasharray/.test(kSvg(BL[1].svg, kRing.id)) && /stroke="#111"/.test(kSvg(BL[1].svg, kRing.id)), 'Ringleitung gestrichelt schwarz');
  const bE = B.kanteSetzen(b, kRing.id, { ...B.E30, text: 'Stich E30' }), sE = kSvg(B.blaetter(bE)[1].svg, kRing.id);
  t(/stroke="#c62828"/.test(sE) && !/stroke-dasharray/.test(sE) && /E30/.test(sE), 'E30: rot, durchgehend, Kabeltyp am Kabel', sE.slice(0, 300));
  const kf = b.kanten.filter(k => k.von === 'BMZ' && k.nach === 'FIBS'), b2 = B.kabelHinzu(b, kf[0].id);
  t(kf.every(k => kSvg(BL[0].svg, k.id)) && anz(B.blaetter(b2)[0].svg, /class="kante"/g) === anz(BL[0].svg, /class="kante"/g) + 1, 'mehrere Kabel zwischen Zentrale und FIBS, jedes einzeln anklickbar');
  const bP = B.portsSetzen(b, b.ringe[0].teilnehmer[2], [{ art: 'ein', text: 'Rückmeldung RWA' }, { art: 'aus', text: 'Klappe ZU' }]), sP = B.blaetter(bP)[1].svg;
  t(anz(sP, /class="port port-ein/g) === 1 && anz(sP, /class="port port-aus/g) === 1 && sP.includes('Rückmeldung RWA'), 'Ein-/Ausgänge am Ringteilnehmer: Pfeil mit Kommentar');
  const H2 = B.bsbSeiten(b, { hoch: true }); t(H2.length === 3 && H2.every(x => x.includes('rotate(90') && x.includes(`viewBox="0 0 ${B.BLATT.h} ${B.BLATT.b}"`)), 'Druck: Blätter um 90° gedreht für A4 hoch');
  // zwei kleine Ringe einer Zentrale teilen sich ein Blatt
  const bZ = bildK(a, [...Array.from({ length: 5 }, (_, i) => T(i + 1, { ring: '101' })), ...Array.from({ length: 5 }, (_, i) => T(i + 1, { ring: '102', mg: 2 }))], {}), BZ = B.blaetter(bZ);
  t(BZ.length === 2 && BZ[1].ringe.length === 2 && BZ[1].svg.includes('Ring 101') && BZ[1].svg.includes('Ring 102') && BZ[1].titel === 'Ring 101, 102', 'kleine Ringe derselben Zentrale auf einem Blatt', BZ.map(x => x.titel));
  // großer Ring über mehrere Blätter
  const t0 = Date.now(), bG = bildK(a, G, {}), BG = B.blaetter(bG), dauer = Date.now() - t0, RG = BG.filter(x => x.art === 'ring');
  t(RG.length === 5 && RG.every(x => idsImBlatt(x).length <= 54) && RG.flatMap(idsImBlatt).join() === bG.ringe[0].teilnehmer.join(), '250 Teilnehmer: fünf Ringblätter, höchstens 54 je Blatt, Reihenfolge bleibt', RG.map(x => idsImBlatt(x).length));
  t(RG[0].svg.includes('Blatt-Nr. 3') && RG[1].svg.includes('Blatt-Nr. 2') && RG[1].svg.includes('Blatt-Nr. 4') && !RG[4].svg.includes('Blatt-Nr. 7') && anz(RG[4].svg, /class="weiter"/g) === 0 && RG.every(x => x.svg.includes('BMZ 1')), 'Übergangsmarken „Blatt-Nr.“ und Zentrale auf jedem Blatt');
  const rk = bG.kanten.find(k => k.rueck); t(kSvg(RG[4].svg, rk.id) && !kSvg(RG[0].svg, rk.id), 'Rückleitung zur Zentrale auf dem letzten Blatt');
  t(dauer < 400, 'Laufzeit für 250 Teilnehmer unter 400 ms', dauer);
  // altes Bild (vor der Blattform gespeichert) und Sonderfälle
  const alt = { titel: 'Blockschaltbild', knoten: [{ id: 'BMZ', name: 'Hekatron Integral', rolle: 'zentrale' }, { id: 'FAT', name: 'Feuerwehr-Anzeigetableau', rolle: 'standard', typ: 'FAT' }, { id: 't1', name: 'Flur', rolle: 'melder', typ: 'ORM', mg: 1, nr: 1, ring: '1|1' }],
    kanten: [{ id: 'k1', von: 'BMZ', nach: 'FAT', kabel: 'x', art: 'standard' }, { id: 'k2', von: 'BMZ', nach: 't1', kabel: 'r', farbe: 'rot', art: 'ring', ring: '1|1' }, { id: 'k3', von: 't1', nach: 'BMZ', farbe: 'rot', art: 'ring', ring: '1|1', rueck: true }], ringe: [{ id: '1|1', name: 'Zentrale 1 · Ring 1', sicher: true, teilnehmer: ['t1'] }] };
  const BA = B.blaetter(alt); t(BA.length === 2 && BA[0].svg.includes('>FAT<') && BA[1].svg.includes('Ring 1') && /stroke="#c62828"/.test(kSvg(BA[1].svg, 'k2')) && !/dasharray/.test(kSvg(BA[1].svg, 'k2')), 'Bild im alten Aufbau wird weiter gezeichnet (rote Ringleitung bleibt)');
  const leer = B.blaetter({ ...alt, knoten: [{ id: 'BMZ', name: '<i>', rolle: 'zentrale', nr: 'A' }], kanten: [], ringe: [{ id: 'A|9', teilnehmer: [] }, { id: 'X|1', teilnehmer: ['gibtsnicht'] }] });
  t(leer.length === 3 && leer[1].svg.includes('BMZ A') && leer[1].svg.includes('Ring 9') && leer[2].svg.includes('BMZ X') && !leer[0].svg.includes('<i>'), 'altes Bild: leerer Ring, Zentralennummer als Text, Ring einer weiteren Zentrale → eigene Zentrale, kein Absturz', leer.map(x => x.titel));
  const leer2 = B.blaetter({ form: 2, titel: 'B', knoten: [{ id: 'BMZ', name: 'Z', rolle: 'zentrale', nr: 'A' }], kanten: [], ringe: [{ id: 'A|9', teilnehmer: [] }, { id: 'X|1', zentrale: 'gibtsnicht', teilnehmer: ['gibtsnicht'] }] });
  t(leer2.length === 2 && leer2[1].titel === 'Ring 9, 1', 'neues Bild: Ring mit unbekannter Zentrale fällt auf die erste zurück, kein Absturz', leer2.map(x => x.titel));
  const lang = B.blaetter(B.knotenSetzen(B.kanteSetzen(b, kRing.id, { text: 'K'.repeat(300), kabel: 'Z'.repeat(300) }), b.ringe[0].teilnehmer[0], { name: 'W'.repeat(300) }))[1].svg;
  t(!/[KZW]{40}/.test(lang.replace(/<title>[\s\S]*?<\/title>/g, '')), 'sehr lange Texte werden in der Zeichnung gekürzt (voll nur im Tooltip)');
  { const bb = bildK(a, [T(1, { rolle: 'signalgeber', ort: 'Gruppe 1/1' }), T(2, { rolle: 'signalgeber', ort: 'Gruppe 1/2 Flur' })], {}), sv = B.blaetter(bb)[1].svg.replace(/<title>[\s\S]*?<\/title>/g, ''); t(!sv.includes('>Gruppe 1/1<') && sv.includes('>1/1<') && sv.includes('Gruppe 1/2 Flur'), 'Bezeichnung, die nur MG/Nr. wiederholt, wird nicht doppelt gezeichnet'); }
  t(JSON.stringify(B.zweiZeilen('1.OG Ostflügel Flur vor Raum 12', 14)) === '["1.OG Ostflügel","Flur vor Raum…"]' && B.zweiZeilen('').length === 0, 'Bezeichnung auf zwei Zeilen', B.zweiZeilen('1.OG Ostflügel Flur vor Raum 12', 14)); }
// Review-Fix 2: wiederholter Import ersetzt die Ringliste nicht; von Hand bearbeitete Ringe bleiben
{ const neu = { tn_1_1: [T(1), T(2)] }, vorh = { tn_1_1: [T(2), T(1)].map((x, i) => ({ ...x, pos: i + 1 })) };
  let r = B.ringeAbgleichen({ tn_1_1: [T(1), T(2)] }, neu, new Set()); t(!Object.keys(r.schreiben).length, 'gleiche Datei → nichts schreiben', r);
  r = B.ringeAbgleichen(vorh, neu, new Set(['tn_1_1'])); t(!Object.keys(r.schreiben).length, 'gleiche Datei nach Umsortieren von Hand → nichts schreiben', r);
  r = B.ringeAbgleichen(vorh, { tn_1_1: [T(1), T(2), T(3)] }, new Set(['tn_1_1'])); t(!Object.keys(r.schreiben).length && r.behalten.includes('tn_1_1'), 'von Hand bearbeiteter Ring bleibt auch bei anderer Datei (Reihenfolge ist Topologie)', r);
  r = B.ringeAbgleichen({}, neu, new Set()); t(r.schreiben.tn_1_1?.length === 2, 'neuer Ring wird geschrieben');
  r = B.ringeAbgleichen({ tn_1_1: [T(1)] }, neu, new Set()); t(r.schreiben.tn_1_1?.length === 2, 'geänderter, nicht bearbeiteter Ring wird ersetzt'); }
// G1
const N = B.netzwerkBild([{ id: 'z1', name: 'BMZ 1' }, { id: 'z2', name: 'BMZ 2' }, { id: 'z3', name: 'BMZ 3' }], [{ von: 'z1', nach: 'z2', kabel: 'LWL' }, { von: 'z2', nach: 'z3', kabel: 'Cat. 7' }]);
t(N.knoten.filter(k => k.rolle === 'zentrale').length === 3 && N.kanten.filter(k => k.art === 'netz').length === 2 && N.kanten.filter(k => /230 V/.test(k.text)).length === 3, 'Netzwerk: 3 Zentralen, 2 Verbindungen, 230 V je Zentrale');
t(B.blaetter(N).length === 1 && ['BMZ 1', 'BMZ 3', 'LWL', 'Cat. 7'].every(x => B.blaetter(N)[0].svg.includes(x)) && anz(B.blaetter(N)[0].svg, /class="zentrale"/g) === 3, 'Netzwerk: ein Blatt mit drei Zentralen und ihren Verbindungen');
// G2
const BD = B.bedienteileBild({ bus: [{ name: 'ABF EG' }, { name: 'ABF 1.OG' }], ring: false });
t(BD.knoten.some(k => k.id === 'FAT') && BD.knoten.some(k => k.id === 'FBF') && BD.kanten.filter(k => k.art === 'bus').length === 4, 'Bedienteile mit FAT und FBF auf einem BUS-Strang', BD.kanten.length);
t(['ABF EG', 'ABF 1.OG', '>FAT<', '>FBF<'].every(x => B.blaetter(BD)[0].svg.includes(x)), 'Bedienteile als Blatt');
const BR = B.bedienteileBild({ bus: [{ name: 'ABF EG' }], ring: true }); t(BR.kanten.filter(k => k.art === 'bus').length === 4 && BR.kanten.some(k => k.rueck), 'mit ring: true als Ringleitung geschlossen');
// ---------------------------------------------------------------- Blattform (Auftrag 11.12.2026) – Modell
{ const TT = [T(1, { zentrale: '1', ring: '101' }), T(2, { zentrale: '1', ring: '101' }), T(3, { zentrale: '1', ring: '101' }), T(1, { zentrale: '3', ring: '201', mg: 7 }), T(2, { zentrale: '3', ring: '201', mg: 7 })];
  const b = bildK(a, TT, {}), Z = b.knoten.filter(k => k.rolle === 'zentrale');
  t(Z.length === 2 && Z[0].id === 'BMZ' && Z[0].nr === '1' && Z[1].id === 'BMZ_3' && Z[1].nr === '3', 'je Zentrale des Imports ein Knoten mit Nummer', Z);
  t(B.zentraleVon(b, '1|101') === 'BMZ' && B.zentraleVon(b, '3|201') === 'BMZ_3' && b.ringe.find(r => r.id === '3|201').name === 'Ring 201', 'Ring kennt seine Zentrale', b.ringe);
  const k201 = b.kanten.filter(k => k.ring === '3|201');
  t(k201[0].von === 'BMZ_3' && k201.at(-1).nach === 'BMZ_3' && k201.at(-1).rueck && !k201.some(k => k.von === 'BMZ' || k.nach === 'BMZ'), 'Ring 201 beginnt und endet an Zentrale 3, nie an Zentrale 1', k201.map(k => [k.von, k.nach]));
  t(k201.every(k => k.linie === 'gestrichelt' && !k.farbe && k.kabel === B.KABEL.ring), 'Ringleitung: schwarz gestrichelt mit Kabeltyp als Vorgabe');
  const fibs = b.knoten.find(k => k.id === 'FIBS');
  t(fibs?.rolle === 'gruppe' && fibs.teile.join() === 'FAT,FBF,Prüfmelder' && b.kanten.some(k => k.von === 'BMZ' && k.nach === 'FIBS') && b.kanten.some(k => k.von === 'BMZ' && k.nach === 'UE') && !b.kanten.some(k => k.von === 'FIBS') && !b.knoten.some(k => k.id === 'FAT'), 'Feuerwehrperipherie: FIBS mit FAT, FBF, Prüfmelder; ÜE direkt an der Zentrale', fibs);
  t(['FSD', 'FSE'].every(x => b.knoten.some(k => k.id === x)), 'FSD und FSE weiter als eigene Geräte');
  const kf = b.kanten.find(k => k.von === 'BMZ' && k.nach === 'FIBS'), b2 = B.kabelHinzu(b, kf.id), paar = bb => bb.kanten.filter(k => k.von === 'BMZ' && k.nach === 'FIBS');
  t(paar(b2).length === paar(b).length + 1 && new Set(b2.kanten.map(k => k.id)).size === b2.kanten.length && paar(b).length === 2, 'weiteres Kabel zwischen zwei Komponenten (eigene Kennung, rein)', paar(b2).map(k => k.id));
  const b3 = B.kanteSetzen(b2, paar(b2).at(-1).id, { ...B.E30, text: 'FAT' });
  t(paar(b3).at(-1).farbe === 'rot' && paar(b3).at(-1).linie === 'durchgehend' && /E30/.test(paar(b3).at(-1).kabel) && paar(b3)[0].farbe !== 'rot', 'jedes Kabel einzeln bearbeitbar (E30-Vorgabe)');
  let b4 = b3; for (const k of paar(b3)) b4 = B.kabelWeg(b4, k.id);
  t(paar(b4).length === 1, 'Kabel entfernen: das letzte Kabel eines Paars bleibt', paar(b4).length);
  const b5 = B.ringKabelSetzen(b, '1|101', { farbe: 'gruen', linie: 'durchgehend', kabel: 'X' });
  t(b5.kanten.filter(k => k.ring === '1|101').every(k => k.farbe === 'gruen' && k.kabel === 'X') && b5.kanten.filter(k => k.ring === '3|201').every(k => !k.farbe), 'Kabel für alle Verbindungen eines Rings');
  const m2 = b.ringe[0].teilnehmer[1], b6 = B.knotenWeg(b, m2), r6 = b6.ringe[0], k6 = b6.kanten.filter(k => k.ring === '1|101');
  t(r6.teilnehmer.length === 2 && !r6.teilnehmer.includes(m2) && k6.length === 3 && k6[1].von === r6.teilnehmer[0] && k6[1].nach === r6.teilnehmer[1], 'Gerät aus dem Ring entfernen: Ring bleibt geschlossen', k6.map(k => [k.von, k.nach]));
  const b7 = B.portsSetzen(b, m2, [{ art: 'ein', text: 'Rückmeldung' }, { art: 'aus', text: 'Klappe ZU' }, { art: 'quatsch', text: '' }]);
  t(b7.knoten.find(k => k.id === m2).ports.length === 2 && !b.knoten.find(k => k.id === m2).ports, 'Ein-/Ausgänge an einem Gerät setzen (nur ein/aus)');
  const b8 = B.knotenSetzen(b, 'BMZ_3', { nr: '4', zusatz: 'im Brandschutzgehäuse', id: 'x' });
  t(b8.knoten.find(k => k.id === 'BMZ_3').nr === '4' && b8.knoten.find(k => k.id === 'BMZ_3').zusatz === 'im Brandschutzgehäuse' && !b8.knoten.some(k => k.id === 'x'), 'Zentrale: Nummer und Zusatz änderbar, Kennung nicht');
  const b0 = bildK(a, [], {}); t(b0.knoten.filter(k => k.rolle === 'zentrale').length === 1 && b0.knoten[0].id === 'BMZ', 'ohne Import eine Zentrale'); }
// Kabelführung frei wählbar (Nachtrag 11.12.2026): von/nach je Kabel, neues Kabel zwischen beliebigen Komponenten
{ const b = bildK(a, [T(1), T(2)], {}), kUE = b.kanten.find(k => k.nach === 'UE'), kFSE = b.kanten.find(k => k.nach === 'FSE'), kFSD = b.kanten.find(k => k.nach === 'FSD');
  const b1 = B.kabelFuehren(b, kUE.id, 'FIBS', 'UE');
  t(b1.kanten.find(k => k.id === kUE.id).von === 'FIBS' && b.kanten.find(k => k.id === kUE.id).von === 'BMZ', 'Kabel umführen: ÜE an die FIBS (rein)');
  const b2 = B.kabelFuehren(b, kFSE.id, 'FIBS', 'FSE'), s2 = B.blaetter(b2)[0].svg;
  t(b2.kanten.find(k => k.id === kFSE.id).von === 'FIBS' && s2.includes(`data-id="${kFSE.id}"`) && s2.includes('data-id="FSE"'), 'FSE an die FIBS geführt: wird dort gezeichnet');
  t(wirft(() => B.kabelFuehren(b, kUE.id, 'BMZ', 'BMZ')) && wirft(() => B.kabelFuehren(b, kUE.id, 'BMZ', 'gibtsnicht')) && wirft(() => B.kabelFuehren(b, kUE.id, 'BMZ', b.ringe[0].teilnehmer[0])) && wirft(() => B.kabelFuehren(b, b.kanten.find(k => k.ring).id, 'BMZ', 'UE')), 'Kabelführung: gleiche Enden, unbekanntes Gerät, Ringteilnehmer und Ringleitung abgelehnt');
  t(wirft(() => B.kabelFuehren(b, kUE.id, 'BMZ', 'FSE')), 'Umführen, das ein Gerät ohne Kabel zurücklässt, wird abgelehnt (ÜE hinge in der Luft)');
  const b3 = B.kabelNeu(b, { von: 'FSE', nach: 'UE', kabel: 'X 1×2', text: 'Quer' }), kn = b3.kanten.at(-1), s3 = B.blaetter(b3)[0].svg;
  t(kn.von === 'FSE' && kn.nach === 'UE' && kn.linie === 'durchgehend' && b3.kanten.length === b.kanten.length + 1 && s3.includes(`data-id="${kn.id}"`) && s3.includes('Quer'), 'neues Kabel zwischen zwei beliebigen Komponenten (Querverbindung wird gezeichnet)', kn);
  t(B.kabelEntfernbar(b3, kn.id) && B.kabelWeg(b3, kn.id).kanten.length === b.kanten.length && !B.kabelEntfernbar(b, kUE.id) && B.kabelWeg(b, kUE.id).kanten.length === b.kanten.length, 'Kabel entfernbar, solange jedes Gerät angeschlossen bleibt');
  const b4 = B.kabelFuehren(B.kabelNeu(b, { von: 'BMZ', nach: 'UE' }), kUE.id, 'FSE', 'UE');
  t(B.blaetter(b4)[0].svg.includes(`data-id="${kUE.id}"`) && kFSD.von === 'SDA', 'Ringschluss in der Peripherie (zwei Wege zum Gerät) wird gezeichnet'); }
// Review 11.12.2026 (Blattform): Befunde 1, 3–6 und kleine Robustheitsfälle
{ const maxY = sv => Math.max(0, ...[...sv.replace(/<g class="schriftfeld">[\s\S]*$/, '').matchAll(/\sy="([\d.]+)"/g)].map(m => +m[1]));
  // 1: viele Geräte auf „Allgemein“ → Folgeblätter statt Überlauf
  let b = bildK(a, [T(1)], {}); for (let i = 0; i < 16; i++) b = i % 2 ? B.modulHinzu(b, { name: 'Modul ' + i, eingaenge: ['E1', 'E2'], ausgaenge: ['A1', 'A2'] }) : B.geraetHinzu(b, { name: 'Gerät ' + i, typ: 'G' + i });
  const BL = B.blaetter(b), AL = BL.filter(x => x.art === 'allgemein'), N = b.knoten.filter(k => !k.ring && k.rolle !== 'zentrale');
  t(AL.length >= 2 && AL.every(x => maxY(x.svg) <= 1012) && N.every(k => AL.filter(x => x.svg.includes(`data-id="${k.id}"`)).length === 1) && AL.every(x => anz(x.svg, /class="zentrale"/g) === 1), '16 Zusatzgeräte: Folgeblatt „Allgemein“, nichts unterhalb des Rahmens, jedes Gerät genau einmal', [AL.length, AL.map(x => maxY(x.svg))]);
  t(BL.find(x => x.art === 'ring').svg.includes(`>${AL.length + 1} / ${BL.length}<`), 'Ringblätter zählen hinter den Blättern „Allgemein“');
  // Kind auf dem Folgeblatt: Kabel mit Verweis auf das Blatt des Elterngeräts
  let c = bildK(a, [T(1)], {}); c = B.geraetHinzu(c, { name: 'Unterzentrale', typ: 'UZ' }); const uz = c.knoten.at(-1).id; for (let i = 0; i < 14; i++) c = B.geraetHinzu(c, { name: 'Tableau ' + i, typ: 'T', an: uz });
  const CL = B.blaetter(c).filter(x => x.art === 'allgemein'), kLetzt = c.kanten.at(-1);
  t(CL.length >= 2 && CL.at(-1).svg.includes(`data-id="${kLetzt.id}"`) && /Blatt-Nr\. 1/.test(CL.at(-1).svg) && CL.every(x => maxY(x.svg) <= 1012), 'Kabel zu einem Gerät auf dem Folgeblatt: gezeichnet mit „Blatt-Nr.“ des Elterngeräts', CL.length);
  // 3: altes Bild mit Ringen zweier Zentralen an einer Zentrale → umgestellt
  const alt = { titel: 'Blockschaltbild', knoten: [{ id: 'BMZ', name: 'Hekatron Integral', rolle: 'zentrale' }, { id: 'FAT', name: 'FAT', rolle: 'standard', typ: 'FAT' }, { id: 't1', rolle: 'melder', typ: 'ORM', mg: 1, nr: 1, ring: '1|101' }, { id: 't2', rolle: 'melder', typ: 'ORM', mg: 2, nr: 1, ring: '3|201' }],
    kanten: [{ id: 'k0', von: 'BMZ', nach: 'FAT', kabel: 'x', art: 'standard' }, { id: 'k1', von: 'BMZ', nach: 't1', farbe: 'rot', art: 'ring', ring: '1|101' }, { id: 'k2', von: 't1', nach: 'BMZ', farbe: 'rot', art: 'ring', ring: '1|101', rueck: true }, { id: 'k3', von: 'BMZ', nach: 't2', farbe: 'rot', art: 'ring', ring: '3|201' }, { id: 'k4', von: 't2', nach: 'BMZ', farbe: 'rot', art: 'ring', ring: '3|201', rueck: true }],
    ringe: [{ id: '1|101', name: 'Zentrale 1 · Ring 101', sicher: true, teilnehmer: ['t1'] }, { id: '3|201', name: 'Zentrale 3 · Ring 201', sicher: true, teilnehmer: ['t2'] }] };
  const u = B.bildUmstellen(alt), UL = B.blaetter(alt), RU = UL.filter(x => x.art === 'ring');
  t(u.form === 2 && u.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id + ':' + k.nr).join() === 'BMZ:1,BMZ_3:3' && u.kanten.find(k => k.id === 'k3').von === 'BMZ_3' && u.kanten.find(k => k.id === 'k4').nach === 'BMZ_3' && u.kanten.find(k => k.id === 'k1').von === 'BMZ' && u.ringe[1].zentrale === 'BMZ_3' && u.ringe[1].nr === '201' && !alt.form && alt.knoten.length === 4, 'altes Bild umstellen: Zentralen aus den Ringkennungen, Ringleitungen umgehängt (rein)', u.knoten.filter(k => k.rolle === 'zentrale'));
  t(RU.length === 2 && RU[0].svg.includes('BMZ 1') && !RU[0].svg.includes('Ring 201') && RU[1].svg.includes('BMZ 3') && !RU[1].svg.includes('BMZ 1') && UL[0].svg.includes('BMZ 3'), 'altes Bild: Ringe zweier Zentralen stehen auf getrennten Blättern an ihrer Zentrale');
  t(JSON.stringify(B.bildUmstellen(u)) === JSON.stringify(u) && JSON.stringify(B.bildUmstellen(bild)) === JSON.stringify(bild), 'Umstellen ist wiederholbar und ändert neue Bilder nicht');
  // 4: Zentralenkennungen eindeutig
  for (const Zn of [['1', '3', 'ä'], ['1', '1.1', '11'], ['1', 'A-1', 'A1']]) { const bz = bildK(a, Zn.map((z, i) => T(1, { zentrale: z, ring: String(101 + i), mg: i + 1 })), {}), ids = bz.knoten.filter(k => k.rolle === 'zentrale').map(k => k.id), RB = B.blaetter(bz).filter(x => x.art === 'ring');
    t(new Set(ids).size === 3 && RB.length === 3 && new Set(bz.ringe.map(r => r.zentrale)).size === 3, `Zentralen ${Zn.join(' / ')}: eindeutige Kennungen, je Zentrale ein Ringblatt`, ids); }
  // 5: Netzwerk mit vier Zentralen – Verbindungen über Blattgrenzen mit Verweis
  const N4 = B.netzwerkBild([1, 2, 3, 4].map(i => ({ id: 'z' + i, name: 'BMZ Haus ' + i })), [{ von: 'z1', nach: 'z2' }, { von: 'z2', nach: 'z3' }, { von: 'z3', nach: 'z4' }, { von: 'z4', nach: 'z1' }]), NL = B.blaetter(N4);
  t(NL.length === 2 && N4.kanten.filter(k => k.art === 'netz').every(k => NL.some(x => x.svg.includes(`data-id="${k.id}"`))) && NL[0].svg.includes('BMZ Haus 4') && /Blatt-Nr\. 2/.test(NL[0].svg) && /Blatt-Nr\. 1/.test(NL[1].svg), 'Netzwerk mit vier Zentralen: jede Verbindung gezeichnet, über Blattgrenzen mit Verweis');
  // 6: Kommentare auf zwei Zeilen statt abgeschnitten
  const br = bildK(a, [T(1), T(2), T(3)], {}), r0 = br.ringe[0], ohneTitel = x => x.replace(/<title>[\s\S]*?<\/title>/g, '');
  const sp = ohneTitel(B.blaetter(B.portsSetzen(br, r0.teilnehmer[1], [{ art: 'aus', text: 'Ansteuerung Aufzug Brandfall' }]))[1].svg);
  t(sp.includes('>Ansteuerung Aufzug<') && sp.includes('>Brandfall<'), 'Portkommentar im Ring auf zwei Zeilen', (sp.match(/class="port[\s\S]{0,400}/) || [''])[0]);
  const sk = ohneTitel(B.blaetter(B.kanteSetzen(br, br.kanten.find(k => k.nach === r0.teilnehmer[1]).id, { text: 'Funktionserhalt bis Treppenhaus 2' }))[1].svg);
  t(sk.includes('>Funktionserhalt bis<') && sk.includes('>Treppenhaus 2<'), 'Kommentar am Ringkabel auf zwei Zeilen');
  const su = ohneTitel(B.blaetter(B.kanteSetzen(br, br.kanten.find(k => k.nach === 'FSD').id, { text: 'Brandalarm und Störung zur Leitstelle' }))[0].svg);
  t(su.includes('Brandalarm und Störung zur') && su.includes('>Leitstelle<') && su.includes('>J-Y(St)Y 4×2×0,8<'), 'Kommentar am Kabel der zweiten Ebene vollständig (unter dem Kabel)');
  t(B.blaetter(B.kanteSetzen(br, br.kanten[0].id, { text: 'voller Kommentar', kabel: 'Kabel X' }))[0].svg.includes('<title>Kabel X · voller Kommentar</title>'), 'Kabel mit Tooltip (Kabeltyp und Kommentar)');
  // kleine Fälle
  const bg = B.geraetHinzu(br, { name: 'Blitzleuchte FSD' }), gid = bg.knoten.at(-1).id; t(!B.blaetter(bg)[0].svg.includes(`>${gid}<`), 'Gerät ohne Typ zeigt nicht die interne Kennung im Kasten');
  const bq = JSON.parse(JSON.stringify(br)); bq.knoten.find(k => k.id === r0.teilnehmer[0]).mg = '1('; bq.knoten.find(k => k.id === r0.teilnehmer[1]).ports = [{ art: '"><img src=x onerror=1>', text: 'x' }];
  t(!wirft(() => B.blaetter(bq)) && !/<img|onerror=1>/.test(B.blaetter(bq)[1].svg), 'beschädigte Daten (MG mit Sonderzeichen, fremde Port-Art): kein Absturz, nichts ungefiltert im SVG'); }
// Abgesetzte Bedienfelder mit dem BHE-Symbol ABF; Symbol aus dem Typ, wenn er ein BHE-Kürzel ist (Wunsch 11.12.2026, 21:30)
{ const PL = await import(pathToFileURL(BASIS + '/web/js/plaene.js').href), bd = B.bedienteileBild({ bus: [{ name: 'ABF EG' }] }), sb = B.blaetter(bd)[0].svg;
  t(B.symbolVon(bd.knoten.find(k => k.rolle === 'bedienteil')) === 'ABF' && sb.includes(PL.BHE_SVG.ABF), 'abgesetztes Bedienteil mit BHE-Symbol ABF');
  const bb = bildK(a, [T(1)], {}), g1 = B.geraetHinzu(bb, { name: 'Bedienfeld Pforte', typ: 'ABF' }), g2 = B.geraetHinzu(bb, { name: 'Tableau', typ: 'AT' }), g3 = B.geraetHinzu(bb, { name: 'RWA', typ: 'RWA' }), g4 = B.geraetHinzu(bb, { name: 'Bedienfeld', symbol: 'ABF' });
  t(B.blaetter(g1)[0].svg.includes(PL.BHE_SVG.ABF) && B.blaetter(g2)[0].svg.includes(PL.BHE_SVG.AT) && B.symbolVon(g3.knoten.at(-1)) === '' && B.blaetter(g3)[0].svg.includes('>RWA<') && g4.knoten.at(-1).symbol === 'ABF' && B.blaetter(g4)[0].svg.includes(PL.BHE_SVG.ABF), 'Gerät mit Typ ABF/AT bekommt das BHE-Symbol; Kasten-Kürzel (RWA) bleiben beschriftete Kästen; Symbol beim Anlegen wählbar');
  t(B.symbolVon({ rolle: 'standard', typ: 'FSD', id: 'FSD' }) === 'FSD' && B.symbolVon({ rolle: 'standard', typ: 'FAT', id: 'FAT' }) === '' && B.symbolVon({ rolle: 'melder', typ: 'L' }) !== 'ABF', 'FSD/FSE mit eigenem Symbol (Rückmeldung 12.12.2026); FAT/FBF bleiben beschriftete Kästen'); }
// Rückmeldung Auftraggeber 11./12.12.2026: Vorgaben der Feuerwehrperipherie, FIBS als Gruppe oder einzeln, Ring ↔ Zentrale von Hand,
// Ein-/Ausgänge an der Zentrale, Eingänge über und Ausgänge unter dem Modul, Melder nur mit MG/Nr., zurückgestellte Punkte
{ const PL = await import(pathToFileURL(BASIS + '/web/js/plaene.js').href), ohneTitel = x => x.replace(/<title>[\s\S]*?<\/title>/g, '');
  const b = bildK(a, [T(1), T(2), T(3, { rolle: 'modul', typ: 'IO', mg: undefined, nr: undefined, ort: 'Koppler RWA' }), T(4), T(5), T(6)], {}), hat = (v, n) => b.kanten.some(k => k.von === v && k.nach === n), kn = id => b.knoten.find(k => k.id === id);
  t(hat('BMZ', 'SDA') && hat('SDA', 'FSD') && hat('FSDH', 'SDA') && hat('BMZ', 'FSE') && hat('BMZ', 'FBL') && hat('BMZ', 'UE') && !b.kanten.some(k => (k.von === 'UE' && k.nach === 'SDA') || (k.von === 'SDA' && k.nach === 'UE')), 'Vorgabe: BMZ–FSD-Adapter–FSD, FSD-Heizung–Adapter, BMZ–FSE, BMZ–Blitzleuchte, BMZ–ÜE; keine Rückmeldung ÜE–Adapter', b.kanten.filter(k => !k.ring).map(k => k.von + '>' + k.nach));
  t(kn('SDA').name === 'FSD-Adapter' && kn('FSDH').typ === 'NG' && /Heizung/.test(kn('FSDH').name) && kn('FBL').name === 'Feuerwehr-Blitzleuchte' && b.kanten.find(k => k.nach === 'FSD').kabel === 'J-Y(St)Y 4×2×0,8', 'Bezeichnungen und Kabel der Vorgabe');
  const s0 = B.blaetter(b)[0].svg;
  t(['SDA', 'FSD', 'FSE', 'FBL', 'NG'].every(k => PL.BHE_SVG[k] && s0.includes(PL.BHE_SVG[k])) && PL.BHE_SVG.BL && PL.BHE_SVG.BL !== PL.BHE_SVG.FBL && PL.BHE_SVG.SO && !PL.BHE_KASTEN.has('FSD') && !PL.BHE_KASTEN.has('FSE'), 'Symbole für FSD (Schlüssel), FSE (Schlüsselloch), FSD-Adapter, Netzteil, Feuerwehr-Blitzleuchte; allgemeine Blitzleuchte zusätzlich wählbar');
  t(/<circle/.test(PL.BHE_SVG.FSD) && />FSD</.test(PL.BHE_SVG.FSD) && />FSE</.test(PL.BHE_SVG.FSE) && />SDA</.test(PL.BHE_SVG.SDA) && PL.BHE.some(x => x[0] === 'BL' && /Blitzleuchte/.test(x[1])) && PL.BHE.some(x => x[0] === 'FBL'), 'Symbolliste: FSD, FSE, SDA, BL, FBL');
  t(B.blaetter(bildK(a, [], {}))[0].svg.includes('BMZ 1'), 'ohne Import heißt die Zentrale BMZ 1');
  // FIBS als Gruppe oder einzeln
  const be = bildK(a, [T(1)], { fibs: 'einzeln' });
  t(!be.knoten.some(k => k.id === 'FIBS') && ['FAT', 'FBF'].every(x => be.knoten.some(k => k.id === x && k.rolle === 'standard') && be.kanten.some(k => k.von === 'BMZ' && k.nach === x)), 'Vorgabe „einzeln“: FAT und FBF als eigene Geräte an der Zentrale');
  const bx = B.gruppeAufloesen(B.kanteSetzen(b, b.kanten.find(k => k.nach === 'FIBS').id, { kabel: 'ROT', farbe: 'rot' }), 'FIBS'), neuK = id => bx.kanten.filter(k => k.nach === id || k.von === id);
  t(!bx.knoten.some(k => k.id === 'FIBS') && ['FAT', 'FBF'].every(x => bx.knoten.some(k => k.id === x)) && bx.knoten.some(k => k.typ === 'Prüfmelder') && neuK('FAT').length === 1 && neuK('FAT')[0].kabel === 'ROT' && neuK('FAT')[0].farbe === 'rot' && neuK('FBF').length === 1 && b.knoten.some(k => k.id === 'FIBS'), 'FIBS auflösen: Bestandteile einzeln, Kabel der Gruppe der Reihe nach übernommen (rein)', bx.knoten.filter(k => !k.ring).map(k => k.id));
  { const G = B.baum(bx).kinder.get('BMZ'), pm = bx.knoten.find(k => k.typ === 'Prüfmelder').id; t(G.indexOf(pm) === G.indexOf('FBF') + 1 && G.indexOf('UE') > G.indexOf(pm), 'FIBS auflösen: Prüfmelder steht direkt unter FAT und FBF (nicht am Ende des Blatts)', G); }
  const bg = B.gruppeBilden(bx), g = bg.knoten.find(k => k.rolle === 'gruppe');
  t(g && g.teile.join() === 'FAT,FBF,Prüfmelder' && !bg.knoten.some(k => k.id === 'FAT') && bg.kanten.filter(k => k.nach === g.id).length === 3 && bg.kanten.find(k => k.nach === g.id).kabel === 'ROT' && B.kannGruppeBilden(bx) && !B.kannGruppeBilden(b), 'einzelne FAT/FBF/Prüfmelder wieder zur Gruppe FIBS zusammenfassen', g);
  // Ring ↔ Zentrale von Hand, Zentralen anlegen und entfernen
  const bz = B.zentraleHinzu(b, { name: 'Unterzentrale Halle', nr: '2' }), z2 = bz.knoten.filter(k => k.rolle === 'zentrale')[1], br2 = B.ringZentraleSetzen(bz, '1|1', z2.id), rk = br2.kanten.filter(k => k.ring === '1|1');
  t(z2.nr === '2' && z2.id !== 'BMZ' && br2.ringe[0].zentrale === z2.id && rk[0].von === z2.id && rk.at(-1).nach === z2.id && !rk.some(k => k.von === 'BMZ' || k.nach === 'BMZ') && bz.ringe[0].zentrale === 'BMZ', 'Ring von Hand einer anderen Zentrale zuordnen (Leitungen folgen)', rk.map(k => [k.von, k.nach]));
  const RS = B.blaetter(br2).filter(x => x.art === 'ring'); t(RS.length === 1 && RS[0].svg.includes('BMZ 2') && !RS[0].svg.includes('BMZ 1') && B.blaetter(br2)[0].svg.includes('Unterzentrale Halle'), 'Ringblatt zeigt die gewählte Zentrale');
  t(B.zentraleEntfernbar(bz, z2.id) && !B.zentraleEntfernbar(br2, z2.id) && !B.zentraleEntfernbar(b, 'BMZ') && B.knotenWeg(bz, z2.id).knoten.filter(k => k.rolle === 'zentrale').length === 1 && B.knotenWeg(br2, z2.id).knoten.some(k => k.id === z2.id), 'Zentrale nur entfernbar, wenn nichts daran hängt und eine andere bleibt');
  t(B.ringSetzen(b, '1|1', { nr: '113' }).ringe[0].nr === '113' && B.blaetter(B.ringSetzen(b, '1|1', { nr: '113' }))[1].svg.includes('Ring 113'), 'Ringnummer von Hand');
  // Ein-/Ausgänge an der Zentrale
  const bp = B.portsSetzen(b, 'BMZ', [{ art: 'ein', text: 'Störung Sprinkler' }, { art: 'aus', text: 'Aufzug Brandfallsteuerung' }]), sp = B.blaetter(bp)[0].svg;
  t(bp.knoten[0].ports.length === 2 && anz(sp, /class="port port-ein/g) === 1 && anz(sp, /class="port port-aus/g) === 1 && sp.includes('Störung Sprinkler') && sp.includes('Aufzug Brandfallsteuerung'), 'Ein-/Ausgänge direkt an der Zentrale');
  // Modul im Ring: Eingänge über, Ausgänge unter dem Symbol; Melder nur mit MG/Nr.
  const mid = b.ringe[0].teilnehmer[2], bm = B.portsSetzen(b, mid, [{ art: 'ein', text: 'Rückmeldung' }, { art: 'aus', text: 'RWA AUF' }]), sm = B.blaetter(bm)[1].svg, gm = (sm.match(new RegExp(`<g class="geraet[^"]*" data-id="${mid}">[\\s\\S]*?</g></g>`)) || [''])[0];
  const yVon = re => +((gm.match(re) || [])[1] || NaN), ySym = yVon(/transform="translate\([\d.]+,([\d.]+)\)/), yEin = yVon(/port-ein"[^>]*><path d="M[\d.]+ ([\d.]+)/), yAus = yVon(/port-aus"[^>]*><path d="M[\d.]+ ([\d.]+)/);
  t(yEin < ySym && yAus > ySym + 36, 'Modul im Ring: Eingänge über dem Symbol, Ausgänge darunter', [yEin, ySym, yAus]);
  const sr = ohneTitel(B.blaetter(b)[1].svg); t(!sr.includes('>Flur<') && sr.includes('>1/1<') && sr.includes('Koppler RWA'), 'Melder nur mit MG/Nr. beschriftet; Module behalten ihre Bezeichnung');
  // Abschnitte (Geschosse) im Ring
  const t5 = b.ringe[0].teilnehmer[4], ba = B.knotenSetzen(b, t5, { abschnitt: '1. Obergeschoss' }), sa = B.blaetter(ba)[1].svg, xy = id => (sa.match(new RegExp(`data-id="${id}"><title>[\\s\\S]*?</title><g transform="translate\\(([\\d.]+),([\\d.]+)\\)`)) || []).slice(1).map(Number);
  t(sa.includes('class="abschnitt"') && sa.includes('>1. Obergeschoss<') && xy(t5)[0] === xy(b.ringe[0].teilnehmer[0])[0] && xy(t5)[1] > xy(b.ringe[0].teilnehmer[3])[1], 'Abschnitt (z. B. Geschoss): beginnt eine neue Reihe mit Überschrift', [xy(t5), xy(b.ringe[0].teilnehmer[3])]);
  // Firmenlogo im Schriftfeld
  const mitLogo = B.logoEinsetzen(s0, 'data:image/png;base64,AAAA');
  t(s0.includes('<!--bsb-logo-->') && /<image [^>]*href="data:image\/png;base64,AAAA"/.test(mitLogo) && !mitLogo.includes('<!--bsb-logo-->') && B.logoEinsetzen(s0, 'javascript:alert(1)') === s0 && B.logoEinsetzen(s0, 'https://x/y.png') === s0 && B.logoEinsetzen(s0, '') === s0, 'Logo im Schriftfeld nur aus Bilddaten (data:image…), sonst Firmenname');
  // Reihenfolge der Peripherie
  const stelle = (bb, id) => B.blaetter(bb)[0].svg.indexOf(`data-id="${id}"`), bs2 = B.knotenSchieben(b, 'FSE', -1);
  t(stelle(b, 'FSE') > stelle(b, 'SDA') && stelle(bs2, 'FSE') < stelle(bs2, 'SDA') && stelle(B.knotenSchieben(bs2, 'FSE', 1), 'FSE') > stelle(bs2, 'SDA') && JSON.stringify(B.knotenSchieben(b, 'FIBS', -1)) === JSON.stringify(b), 'Gerät in der Reihenfolge nach oben/unten schieben', [stelle(b, 'FSE'), stelle(b, 'SDA')]);
  // Entfernen eines Geräts mit Untergeräten: Kabel an das übergeordnete Gerät
  const bw = B.knotenWeg(b, 'SDA');
  t(!bw.knoten.some(k => k.id === 'SDA') && bw.kanten.some(k => k.von === 'BMZ' && k.nach === 'FSD') && bw.kanten.some(k => k.von === 'FSDH' && k.nach === 'BMZ') && !bw.kanten.some(k => k.von === 'SDA' || k.nach === 'SDA'), 'Gerät mit Untergeräten entfernen: deren Kabel gehen an das übergeordnete Gerät', bw.kanten.filter(k => !k.ring).map(k => k.von + '>' + k.nach));
  // tiefe Ketten bleiben im Rahmen; Zuleitung durchgehend; Kommentar nach Blattwechsel
  const tief = B.bedienteileBild({ bus: Array.from({ length: 9 }, (_, i) => ({ name: 'ABF ' + i })) }), st = B.blaetter(tief).map(x => x.svg).join('');
  t(Math.max(...[...st.matchAll(/translate\(([\d.]+),/g)].map(m => +m[1])) <= 1400 && Array.from({ length: 9 }, (_, i) => 'ABF ' + i).every(n => st.includes(n)), 'lange Bedienteil-Kette bleibt im Rahmen', Math.max(...[...st.matchAll(/translate\(([\d.]+),/g)].map(m => +m[1])));
  const kNetz = b.kanten.find(k => k.von === 'NETZ'), kS = (x, id) => (x.match(new RegExp(`<g class="kante" data-id="${id}"[\\s\\S]*?</g>`)) || [''])[0];
  t(!/dasharray/.test(kS(s0, kNetz.id)) && !/dasharray/.test(kS(B.blaetter({ titel: 'B', knoten: [{ id: 'BMZ', rolle: 'zentrale' }, { id: 'NETZ', name: 'UV', rolle: 'versorgung' }], kanten: [{ id: 'kv', von: 'NETZ', nach: 'BMZ', art: 'versorgung' }], ringe: [] })[0].svg, 'kv')), 'Zuleitung durchgehend (neue und alte Bilder gleich)');
  const bG = bildK(a, G, {}), RG0 = B.blaetter(bG).filter(x => x.art === 'ring'), erstes2 = [...RG0[1].svg.matchAll(/class="geraet rolle-melder" data-id="([^"]+)"/g)][0][1];
  t(ohneTitel(B.blaetter(B.kanteSetzen(bG, bG.kanten.find(k => k.nach === erstes2).id, { text: 'Steigschacht 3' })).filter(x => x.art === 'ring')[1].svg).includes('Steigschacht 3'), 'Kommentar am ersten Kabel nach einem Blattwechsel wird gezeichnet'); }
// Liste 13.12.2026 (C3): Teilnehmerliste je Ring – Position ändern ordnet den Ring um, die Leitung folgt
{ const a = { hersteller: 'X', modell: 'Y' }, b0 = bildK(a, [T(1), T(2), T(3)], {}), r0 = b0.ringe[0], [t1, t2, t3] = r0.teilnehmer;
  const L0 = B.ringTeilnehmer(b0, r0.id);
  t(L0.map(x => x.pos).join() === '1,2,3' && L0.map(x => x.id).join() === [t1, t2, t3].join() && L0.every(x => x.kabel === B.KABEL.ring && x.kante) && L0[0].mg === 1 && L0[2].nr === 3, 'ringTeilnehmer: Pos. 1…n, Kabel und Kennung der Verbindung zum Teilnehmer', L0);
  const folge = b => { const r = b.ringe[0], z = B.zentraleVon(b, r.id), K = b.kanten.filter(k => k.ring === r.id), F = []; let vor = z; for (let i = 0; i <= r.teilnehmer.length; i++) { const k = K.find(q => q.von === vor && (i < r.teilnehmer.length ? !q.rueck : q.rueck)); if (!k) return null; F.push(k.nach); vor = k.nach; } return F; };
  const b1 = B.ringPosition(b0, t3, 1);
  t(b1.ringe[0].teilnehmer.join() === [t3, t1, t2].join() && String(folge(b1)) === String([t3, t1, t2, B.zentraleVon(b1, r0.id)]) && b1.kanten.filter(k => k.ring === r0.id).length === 4, 'ringPosition(t3, 1): Reihenfolge t3, t1, t2; Leitung folgt, Ring zur Zentrale geschlossen', [b1.ringe[0].teilnehmer, folge(b1)]);
  t(b0.ringe[0].teilnehmer.join() === [t1, t2, t3].join(), 'ringPosition ändert das übergebene Bild nicht');
  t(B.ringPosition(b0, t1, 99).ringe[0].teilnehmer.join() === [t2, t3, t1].join() && B.ringPosition(b0, t2, 0).ringe[0].teilnehmer.join() === [t2, t1, t3].join() && B.ringPosition(b0, t2, 'x').ringe[0].teilnehmer.join() === [t1, t2, t3].join(), 'ringPosition: Position auf 1…n begrenzt, keine Zahl lässt die Reihenfolge stehen');
  const e = bildK(a, [T(1)], {}); t(B.ringPosition(e, e.ringe[0].teilnehmer[0], 5).ringe[0].teilnehmer.length === 1 && B.ringPosition(e, 'gibtsnicht', 1).knoten.length === e.knoten.length, 'Ring mit einem Teilnehmer und unbekannte Kennung: unverändert');
  const bk = B.kanteSetzen(b0, L0[1].kante, { kabel: B.E30.kabel, farbe: 'rot' }), b2 = B.ringPosition(bk, t2, 3), L2 = B.ringTeilnehmer(b2, r0.id);
  t(L2.find(x => x.id === t2).pos === 3 && L2.find(x => x.id === t2).kabel === B.E30.kabel, 'das Kabel bis zum Teilnehmer wandert beim Umordnen mit', L2.map(x => [x.pos, x.kabel]));
  t(B.ringTeilnehmer(b0, 'kein|ring').length === 0, 'unbekannter Ring: leere Liste'); }
// Liste vom 14.12.2026 (Task D4): nur die erfasste Feuerwehrperipherie (o.fwp) wird gezeichnet; seit P1.10 ohne o.fwp ebenso keine Kette
{ const a = { hersteller: 'Hekatron', modell: 'Integral' }, fw = (unterart, x = {}) => ({ kat: 'fwp', unterart, bez: unterart, typ: '', ...x }), ids = b => b.knoten.filter(k => !k.ring && !['zentrale', 'versorgung'].includes(k.rolle)).map(k => k.id).sort();
  const hat = (b, v, n) => b.kanten.some(k => (k.von === v && k.nach === n) || (k.von === n && k.nach === v));
  const b1 = B.bildAusAnlage(a, [T(1)], { fwp: [fw('FSD'), fw('SDA')] });
  t(ids(b1).join() === 'FSD,SDA' && hat(b1, 'BMZ', 'SDA') && hat(b1, 'SDA', 'FSD') && !(b1.hinweise || []).length, 'nur FSD und SDA erfasst: Knoten FSD und SDA (BMZ–SDA–FSD), keine FAT, FBF oder ÜE, kein Hinweis', ids(b1));
  const b2 = B.bildAusAnlage(a, [T(1)], { fwp: [fw('FAT'), fw('FBF'), fw('ÜE')] });
  t(ids(b2).join() === 'FIBS,UE' && b2.knoten.find(k => k.id === 'FIBS').rolle === 'gruppe' && b2.kanten.filter(k => k.von === 'BMZ' && k.nach === 'FIBS').length === 2 && hat(b2, 'BMZ', 'UE'), 'FAT und FBF erfasst: Gruppe FIBS (zwei Kabel), ÜE an der Zentrale', ids(b2));
  const b2e = B.bildAusAnlage(a, [T(1)], { fwp: [fw('FAT'), fw('FBF')], fibs: 'einzeln' });
  t(ids(b2e).join() === 'FAT,FBF', 'FAT und FBF mit Vorgabe „einzeln“: zwei Geräte', ids(b2e));
  t(ids(B.bildAusAnlage(a, [], { fwp: [fw('FIBS')] })).join() === 'FIBS' && ids(B.bildAusAnlage(a, [], { fwp: [fw('FAT')] })).join() === 'FAT', 'Gerät FIBS → Gruppe; nur FAT → nur FAT');
  const b3 = B.bildAusAnlage(a, [T(1)], { fwp: [] });
  t(ids(b3).join() === '' && JSON.stringify(b3.hinweise) === JSON.stringify(['Keine Feuerwehrperipherie erfasst']) && b3.knoten.some(k => k.id === 'NETZ') && b3.ringe.length === 1, 'leere Feuerwehrperipherie: keine Standardkette, Hinweis am Bild, Zentrale, Versorgung und Ringe bleiben', b3.hinweise);
  const b4 = B.bildAusAnlage(a, [], { fwp: [fw('SDA'), fw('FSD-Heizung'), fw('FSE'), { kat: 'signalgeber', bez: 'Feuerwehr-Blitzleuchte', typ: 'BL 24' }, { kat: 'signalgeber', bez: 'Blitzleuchte Flur', typ: 'BL 24' }, { kat: 'modul', bez: 'Koppler', typ: 'X' }, fw('Laufkartendepot')] });
  t(ids(b4).join() === 'FBL,FSDH,FSE,LKD,SDA' && hat(b4, 'FSDH', 'SDA') && hat(b4, 'BMZ', 'FSE') && hat(b4, 'BMZ', 'FBL') && hat(b4, 'BMZ', 'LKD'), 'FSD-Heizung am Adapter, FSE, Laufkartendepot und Feuerwehr-Blitzleuchte (Signalgeber) an der Zentrale; andere Blitzleuchten und Module nicht', ids(b4));
  t(ids(B.bildAusAnlage(a, [], { fwp: [fw('FSD'), fw('FSD-Heizung')] })).join() === 'FSD,FSDH' && hat(B.bildAusAnlage(a, [], { fwp: [fw('FSD'), fw('FSD-Heizung')] }), 'FSD', 'BMZ'), 'FSD ohne Adapter direkt an der Zentrale');
  { const bf = B.bildAusAnlage(a, [], { fwp: [fw('FGB')] }), k = bf.knoten.find(x => x.id === 'FGB');
    t(ids(bf).join() === 'FGB' && k.rolle === 'standard' && hat(bf, 'BMZ', 'FGB') && !bf.hinweise && B.blaetter(bf)[0].svg.includes('data-id="FGB"'), 'nur ein FGB erfasst: Knoten FGB (standard, an der BMZ, gezeichnet), kein Hinweis', bf.hinweise); }
  t(!B.bildAusAnlage(a, [], { fwp: [{ kat: 'fwp', unterart: '', bez: 'Sonstiges FW-Gerät' }] }).hinweise, 'fwp-Gerät ohne zeichenbare Unterart: kein Hinweis');
  t(JSON.stringify(B.bildAusAnlage(a, [], { fwp: [{ kat: 'modul', bez: 'Koppler' }, { kat: 'signalgeber', bez: 'Blitzleuchte Flur' }] }).hinweise) === '["Keine Feuerwehrperipherie erfasst"]', 'nur Module und Signalgeber ohne Feuerwehr-Blitzleuchte: Hinweis');
  const alt = B.bildAusAnlage(a, [T(1)], { fwp: KETTE }), ohne = B.bildAusAnlage(a, [T(1)], {});
  t(['FIBS', 'UE', 'SDA', 'FSD', 'FSDH', 'FSE', 'FBL'].every(id => alt.knoten.some(k => k.id === id)) && !alt.hinweise, 'Kette als erfasste Geräte: wie die frühere Vorgabekette, kein Hinweis');
  t(ids(ohne).join() === '' && JSON.stringify(ohne.hinweise) === '["Keine Feuerwehrperipherie erfasst"]', 'P1.10: ohne o.fwp kein Rückfall auf die Vorgabekette, Hinweis', ids(ohne));
  // Review Focus 4: ein gespeichertes Bild (Dokument) bleibt, nur Neuerzeugung ist betroffen
  const gespeichert = JSON.stringify(alt), dok = { bild: JSON.parse(gespeichert) };
  t(JSON.stringify(B.bildUmstellen(dok.bild)) === gespeichert && JSON.stringify(B.bildTeil(dok.bild, 'allgemein').knoten) === JSON.stringify(alt.knoten) && JSON.stringify(dok.bild) === gespeichert && !B.bildTeil(dok.bild, 'allgemein').hinweise, 'gespeichertes Bild mit Vorgabekette bleibt beim Anzeigen unverändert, ohne Hinweis');
  t(JSON.stringify(B.bildTeil(b3, 'allgemein').hinweise) === '["Keine Feuerwehrperipherie erfasst"]', 'Hinweis bleibt am Teilbild Zentrale/Peripherie'); }
// Abschluss-Review Paket D (15.12.2026): Altgeräte ohne kat – Kategorie/Unterart über die Typliste bzw. den Namen (geraete.js fwpAbleiten)
{ const GT = await import(pathToFileURL(BASIS + '/web/js/geraete.js').href), K = JSON.parse((await import('fs')).readFileSync(BASIS + '/web/geraetetypen.json', 'utf8'));
  const alt = [{ bez: 'Schlüsseldepot', typ: 'FSD basic PZ' }, { bez: 'Bedienfeld FBF und FAT', typ: '' }, { bez: 'ÜE', typ: '' }];
  const b = B.bildAusAnlage({ hersteller: 'Esser' }, [], { fwp: GT.fwpAbleiten(alt, K) }), ids = b.knoten.filter(k => ['standard', 'gruppe'].includes(k.rolle)).map(k => k.id).sort();
  t(ids.join() === 'FIBS,FSD,UE' && !b.hinweise, 'Altgeräte ohne kat: FSD (Typliste), FIBS und ÜE (Name) werden gezeichnet, kein Hinweis', ids);
  t(!alt[0].kat && !alt[1].unterart, 'Altgeräte bleiben ohne kat'); }
// Liste vom 14.12.2026 (E5): Netzteil an einem Modul – Knoten „versorgung“, Kante nur zum Modul-Teilnehmer
{ const TT = [T(1), T(2, { rolle: 'modul', typ: 'E/A', adresse: '97', mg: undefined, nr: undefined }), T(3), T(4, { rolle: 'modul', typ: 'E/A', adresse: 'D12', ring: '', zentrale: '1', mg: undefined, nr: undefined })];
  const nt = { id: 'n1', ort: 'NT <b>Lager</b>', hersteller: 'Hertek', typ: 'BNW562', modul: `${B.tnFeld('1', '1')}#97` }, nt2 = { id: 'n2', ort: 'NT D12', modul: `${B.tnFeld('1', '')}#D12` }, ntLos = { id: 'n3', ort: 'Zentral-NT' }, ntWeg = { id: 'n4', ort: 'verwaist', modul: 'tn_9_9#1' };
  const b0 = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [] }), b = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [], netz: [nt, nt2, ntLos, ntWeg] });
  const m97 = b.knoten.find(k => k.adresse === '97'), mD = b.knoten.find(k => k.adresse === 'D12'), N = b.knoten.filter(k => k.rolle === 'versorgung' && k.netzAn);
  t(N.length === 2 && N.some(k => k.netzAn === m97.id) && N.some(k => k.netzAn === mD.id), 'Netzteile mit modul werden Knoten „versorgung“ am Modul (Ring auch leer, Adresse auch D12); ohne/unbekanntes Modul keiner', N);
  const nk = N.find(k => k.netzAn === m97.id), kn = b.kanten.filter(k => k.von === nk.id || k.nach === nk.id);
  t(kn.length === 1 && kn[0].von === nk.id && kn[0].nach === m97.id && !kn[0].ring && !b.kanten.some(k => (k.von === nk.id || k.nach === nk.id) && !k.ring && k.nach !== m97.id), 'genau eine Kante Netzteil → Modul 97, keine Kante zum Ring oder zur BMZ', kn);
  t(b0.knoten.length + 2 === b.knoten.length && b0.kanten.length + 2 === b.kanten.length && JSON.stringify(b0.knoten.filter(k => k.rolle !== 'versorgung' || k.id === 'NETZ').map(k => k.id)) === JSON.stringify(b.knoten.filter(k => !k.netzAn).map(k => k.id)), 'übrige Knoten unverändert');
  const bl = B.blaetter(b), sv = bl.map(x => x.svg).join('');
  t(sv.includes('NT &lt;b&gt;Lager') && !sv.includes('<b>') && /class="netzteil/.test(sv), 'Netzteil am Modul im Ringblatt gezeichnet, Text maskiert');
  t(B.blaetter(b0).map(x => x.svg).join('') !== sv && !B.blaetter(b0).map(x => x.svg).join('').includes('netzteil'), 'ohne Netzteil am Modul keine Zeichnung');
  const r = B.ringeNeuEinlesen(b, TT.slice(0, 2)); t(!r.bild.knoten.some(k => k.netzAn === mD.id) && r.bild.knoten.some(k => k.netzAn) && r.bild.kanten.every(k => r.bild.knoten.some(x => x.id === k.von) && r.bild.knoten.some(x => x.id === k.nach)), 'erneutes Einlesen der Ringe: Netzteil eines entfallenen Moduls und seine Kante entfallen', r.bild.kanten.length); }
// E5-Review: Netzteile am Modul beim erneuten Einlesen der Ringe abgleichen
{ const TT = [T(1), T(2, { rolle: 'modul', typ: 'E/A', adresse: '97', mg: undefined, nr: undefined })], nt = { id: 'n1', ort: 'NT Lager', modul: 'tn_1_1#97' };
  const b0 = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [] }), id1 = b0.knoten.find(k => k.rolle === 'melder').id, b0m = B.knotenSetzen(b0, id1, { name: 'von Hand' });
  const r1 = B.ringeNeuEinlesen(b0m, TT, [nt]), N1 = r1.bild.knoten.filter(k => k.netzAn), m = r1.bild.knoten.find(k => k.adresse === '97');
  t(N1.length === 1 && N1[0].netzAn === m.id && r1.bild.kanten.filter(k => k.von === N1[0].id || k.nach === N1[0].id).length === 1 && r1.bild.knoten.find(k => k.id === id1).name === 'von Hand', 'nachträgliches Netzteil erscheint beim Neu-Einlesen, Handänderungen bleiben');
  const r2 = B.ringeNeuEinlesen(r1.bild, TT, [nt]); t(r2.bild.knoten.filter(k => k.netzAn).length === 1 && r2.bild.knoten.find(k => k.netzAn).id === N1[0].id, 'wiederholtes Einlesen: Netzteil nicht doppelt, Id bleibt');
  const r3 = B.ringeNeuEinlesen(r1.bild, TT, [{ ...nt, modul: '' }]); t(!r3.bild.knoten.some(k => k.netzAn) && !r3.bild.kanten.some(k => k.von === N1[0].id || k.nach === N1[0].id), 'Verweis entfallen: Netzteil und Kante entfernt');
  const r4 = B.ringeNeuEinlesen(r1.bild, TT, []); t(!r4.bild.knoten.some(k => k.netzAn), 'Netzteileintrag entfallen: Knoten entfernt'); }
// Abschluss Paket E (E6): Netzteil-Knoten über die Id des Eintrags (netzId) wiedererkennen – Umbenennen von Hand oder des Orts behält Knoten und Änderungen
{ const TT = [T(1), T(2, { rolle: 'modul', typ: 'E/A', adresse: '97', mg: undefined, nr: undefined })], nt = { id: 'n1', ort: 'NT Lager', modul: 'tn_1_1#97' };
  const b = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [], netz: [nt] }), k0 = b.knoten.find(k => k.netzAn);
  t(k0.netzId === 'n1', 'bildAusAnlage merkt die Id des Netzteil-Eintrags (netzId)', k0);
  const bh = B.knotenSetzen(b, k0.id, { name: 'NT von Hand', symbol: 'x' });
  const r1 = B.ringeNeuEinlesen(bh, TT, [nt]), N1 = r1.bild.knoten.filter(k => k.netzAn);
  t(N1.length === 1 && N1[0].id === k0.id && N1[0].name === 'NT von Hand' && N1[0].symbol === 'x', 'Knoten von Hand umbenannt: bleibt mit seinen Änderungen', N1);
  const r2 = B.ringeNeuEinlesen(bh, TT, [{ ...nt, ort: 'NT Lager neu' }]), N2 = r2.bild.knoten.filter(k => k.netzAn);
  t(N2.length === 1 && N2[0].id === k0.id && N2[0].name === 'NT von Hand', 'Ort des Eintrags geändert: Knoten bleibt', N2);
  const alt = { ...b, knoten: b.knoten.map(k => k.netzAn ? (({ netzId, ...x }) => x)(k) : k) };   // Knoten aus E5 ohne netzId
  const r3 = B.ringeNeuEinlesen(alt, TT, [nt]), N3 = r3.bild.knoten.filter(k => k.netzAn);
  t(N3.length === 1 && N3[0].id === k0.id && N3[0].netzId === 'n1', 'Knoten ohne netzId: über Modul und Name erkannt, netzId nachgetragen', N3);
  const r4 = B.ringeNeuEinlesen(B.ringeNeuEinlesen(B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [] }), TT, [nt]).bild, TT, [{ ...nt, ort: 'anders' }]), N4 = r4.bild.knoten.filter(k => k.netzAn);
  t(N4.length === 1 && N4[0].netzId === 'n1', 'beim Neu-Einlesen ergänzter Knoten trägt netzId', N4);
  const r5 = B.ringeNeuEinlesen(bh, TT, [{ ...nt, id: 'n9' }]); t(r5.bild.knoten.filter(k => k.netzAn).length === 1 && r5.bild.knoten.find(k => k.netzAn).netzId === 'n9', 'anderer Eintrag (andere Id): neuer Knoten statt des alten'); }
// P1.10 (Liste 15.12.2026, E5 und D4)
{ const F1 = B.tnFelder([{ zentrale: '1A', ring: '1' }, { zentrale: '1-A', ring: '1' }, { zentrale: '1-A', ring: '1' }, { zentrale: '2', ring: '1' }]);
  t(F1 instanceof Map && F1.get('1-A|1') === 'tn_1A_1' && F1.get('1A|1') === 'tn_1A_1_2' && F1.get('2|1') === 'tn_2_1' && F1.size === 3, 'tnFelder: „1-A“ und „1A“ Ring 1 → tn_1A_1 und tn_1A_1_2', [...F1]);
  const F2 = B.tnFelder([{ zentrale: '1-A', ring: '1' }, { zentrale: '1A', ring: '1' }]);
  t(JSON.stringify([...F2].sort()) === JSON.stringify([...F1].filter(([k]) => k !== '2|1').sort()), 'tnFelder: unabhängig von der Reihenfolge der Teilnehmer', [...F2]);
  const lang = 'Z'.repeat(50), F3 = B.tnFelder([{ zentrale: lang, ring: '1' }, { zentrale: lang + 'x', ring: '1' }, { zentrale: lang + 'y', ring: '1' }]);
  t([...F3.values()].every(f => f.length <= 40 && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(f)) && new Set(F3.values()).size === 3 && [...F3.values()].some(f => f.endsWith('_3')), 'tnFelder: gekürzt auf 40 Zeichen, Zusatz _2/_3 bleibt innerhalb der Grenze', [...F3.values()]);
  t(B.tnFelder([]).size === 0 && B.tnFelder(null).size === 0 && B.tnFelder([null, 5]).size === 0, 'tnFelder: leer ohne Absturz');
  const bk = B.bildAusAnlage({ hersteller: 'X' }, [{ zentrale: '1-A', ring: '1', pos: 1, adresse: '5', rolle: 'modul' }, { zentrale: '1A', ring: '1', pos: 1, adresse: '5', rolle: 'modul' }], { fwp: [], netz: [{ id: 'n1', modul: 'tn_1A_1_2#5' }, { id: 'n2', modul: 'tn_1A_1#5' }] });
  const nk = bk.knoten.filter(k => k.netzAn).map(k => [k.netzId, bk.knoten.find(q => q.id === k.netzAn).ring]);
  t(JSON.stringify(nk.sort()) === JSON.stringify([['n1', '1A|1'], ['n2', '1-A|1']]), 'Netzteile an Modulen gleicher Adresse in kollidierenden Ringen: je richtiger Ring', nk);
  const b0 = B.bildAusAnlage({ hersteller: 'X' }, [], {});
  t(!b0.knoten.some(k => ['FAT', 'FBF', 'UE', 'FIBS'].includes(k.id)) && JSON.stringify(b0.hinweise) === JSON.stringify(['Keine Feuerwehrperipherie erfasst']), 'ohne o.fwp: keine Standardkette, Hinweis „Keine Feuerwehrperipherie erfasst“', b0.hinweise); }
// P1.11 (Spec P1.6.4 und Review P1.10): Ringnamen bleiben für vorhandene Ringe; Verweis Netzteil → Modul nach erneutem Import
{ const tm = (z, r, ad, rolle = 'modul', extra = {}) => ({ zentrale: z, ring: r, pos: 1, adresse: ad, rolle, ...extra });
  // vorhandene Felder behalten ihren Namen (_feld), neue Ringe weichen aus
  const M = B.tnMitFeld([{ feld: 'tn_1A_1', liste: [tm('1-A', '1', '5')] }, { feld: 'tn_1A_1_2', liste: [tm('1A', '1', '6')] }]);
  t(M.length === 2 && M[0]._feld === 'tn_1A_1' && M[1]._feld === 'tn_1A_1_2' && M[0].adresse === '5', 'tnMitFeld: Teilnehmer mit ihrem Feld (_feld)', M);
  const N1 = B.ringeZuFeldern([tm('1A', '1', '7')], [{ feld: 'tn_1A_1', liste: [tm('1-A', '1', '5')] }, { feld: 'tn_1A_1_2', liste: [tm('1A', '1', '6')] }]);
  t(JSON.stringify(Object.keys(N1)) === JSON.stringify(['tn_1A_1_2']) && N1.tn_1A_1_2[0].adresse === '7', 'Teil-Import nur „1A|1“: schreibt in tn_1A_1_2 (gehört 1A), nicht in tn_1A_1 („1-A“)', N1);
  const N2 = B.ringeZuFeldern([tm('1-A', '1', '8')], [{ feld: 'tn_1A_1', liste: [tm('1A', '1', '5')] }]);
  t(JSON.stringify(Object.keys(N2)) === JSON.stringify(['tn_1A_1_2']), 'neuer Ring „1-A“ neben vorhandenem „1A“ in tn_1A_1: vorhandener Name bleibt, neuer bekommt _2', N2);
  const N3 = B.ringeZuFeldern([tm('1-A', '1', '8'), tm('1A', '1', '9')], []);
  t(JSON.stringify(Object.keys(N3).sort()) === JSON.stringify(['tn_1A_1', 'tn_1A_1_2']) && N3.tn_1A_1[0].zentrale === '1-A', 'ohne vorhandene Ringe: wie tnFelder (sortiert)', N3);
  const FX = B.tnFelder([...B.tnMitFeld([{ feld: 'tn_1A_1', liste: [tm('1A', '1', '5')] }]), tm('1-A', '1', '8')]);
  t(FX.get('1A|1') === 'tn_1A_1' && FX.get('1-A|1') === 'tn_1A_1_2', 'tnFelder: _feld vor der Sortierung (Zeichnung und Ringliste nennen den Ring gleich)', [...FX]);
  t(B.tnFelder([{ zentrale: '1', ring: '1', _feld: 'kaputt-' }]).get('1|1') === 'tn_1_1', 'tnFelder: ungültiges _feld wird übergangen');
  const bf = B.bildAusAnlage({ hersteller: 'X' }, B.tnMitFeld([{ feld: 'tn_1A_1', liste: [tm('1A', '1', '5')] }, { feld: 'tn_1A_1_2', liste: [tm('1-A', '1', '5')] }]), { fwp: [], netz: [{ id: 'n1', modul: 'tn_1A_1#5' }] });
  t(bf.knoten.filter(k => k.netzAn).map(k => bf.knoten.find(q => q.id === k.netzAn).ring).join() === '1A|1', 'bildAusAnlage: Netzteil am Ring des gespeicherten Feldes (_feld)', bf.knoten.filter(k => k.netzAn));
  // modulVerweisNeu
  const L1 = [tm('Z1', 'Loop 1', '1', 'melder'), tm('Z1', 'Loop 1', '97'), tm('Z1', 'Loop 1', 'D12', 'steuerung')];
  t(JSON.stringify(B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, L1)) === JSON.stringify({ modul: 'tn_Z1_Loop1#97' }), 'Ring „1“ heißt jetzt „Loop 1“: Verweis tn_Z1_1#97 → tn_Z1_Loop1#97', B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, L1));
  t(B.modulVerweisNeu({ modul: 'tn_Z1_Loop1#97' }, L1) === null && B.modulVerweisNeu({ ort: 'NT' }, L1) === null && B.modulVerweisNeu(null, L1) === null, 'Verweis passt bzw. kein Verweis → null');
  const L2 = [...L1, tm('Z1', 'Loop 2', '97')], h2 = B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, L2);
  t(h2 && h2.hinweis === 'Modul nicht gefunden – bitte neu zuordnen' && !h2.modul && h2.auswahl.includes('tn_Z1_Loop1#97') && h2.auswahl.includes('tn_Z1_Loop2#97') && h2.auswahl.includes('tn_Z1_Loop1#D12') && !h2.auswahl.includes('tn_Z1_Loop1#1'), 'zwei Module 97 in Z1 → Hinweis mit Auswahl der Module (ohne Melder)', h2);
  const h3 = B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, [tm('Z1', 'Loop 1', '98')]);
  t(h3 && h3.hinweis && JSON.stringify(h3.auswahl) === JSON.stringify(['tn_Z1_Loop1#98']), 'Adresse 98 statt 97 → Hinweis (Adresse wird nicht geraten)', h3);
  const h4 = B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, [tm('Z2', '1', '97'), tm('Z1', 'Loop 1', '97', 'melder')]);
  t(h4 && h4.hinweis && !h4.modul, 'Modul 97 nur in anderer Zentrale (und Melder 97 in Z1) → Hinweis', h4);
  t(JSON.stringify(B.modulVerweisNeu({ modul: 'tn_Z1_1#97' }, [{ zentrale: 'Z1', ring: 'L1', pos: 1, adresse: '3', rolle: 'melder', stapel: [{ adresse: '3', rolle: 'melder' }, { adresse: '97', rolle: 'modul' }] }])) === JSON.stringify({ modul: 'tn_Z1_L1#97' }), 'Modul in einer gestapelten Ringposition wird gefunden');
  // verweiseAnpassen: Liste der Netzteile → angepasste Liste (eindeutige Fälle), Anzahl
  const VA = B.verweiseAnpassen([{ id: 'n1', modul: 'tn_Z1_1#97' }, { id: 'n2', modul: 'tn_Z1_1#55' }, { id: 'n3' }], L1);
  t(VA.geaendert === 1 && VA.liste[0].modul === 'tn_Z1_Loop1#97' && VA.liste[1].modul === 'tn_Z1_1#55' && !('modul' in VA.liste[2]) && VA.liste[0].id === 'n1', 'verweiseAnpassen: nur eindeutige Fälle, übrige bleiben stehen', VA); }
// P1.11 Review: Zentrale roh vergleichen; Ringdaten einer Prüfung; stabile Namen an der Anlage
{ const tm = (z, r, ad, rolle = 'modul') => ({ zentrale: z, ring: r, pos: 1, adresse: ad, rolle });
  const h = B.modulVerweisNeu({ modul: 'tn_1A_1#97' }, [tm('1-A', 'Loop 1', '97'), tm('1A', 'Loop 1', '5', 'melder')]);
  t(h && h.hinweis && !h.modul, 'Zentralen „1-A“ und „1A“ (bereinigt gleich): nicht geraten → Hinweis', h);
  t(JSON.stringify(B.modulVerweisNeu({ modul: 'tn_1A_1#97' }, [tm('1-A', 'Loop 1', '97')])) === JSON.stringify({ modul: 'tn_1A_Loop1#97' }), 'nur eine Zentrale mit diesem Namen: Modul gefunden');
  const P = { id: 'p1', tn_2_1: [tm('2', '1', '3')], tn_1_1: [tm('1', '1', '4')], tn_x: null, el_netz_a: {} }, TP = B.tnAusPruefung(P);
  t(TP.length === 2 && TP[0]._feld === 'tn_1_1' && TP[1]._feld === 'tn_2_1' && B.tnAusPruefung(null).length === 0, 'tnAusPruefung: Ringlisten tn_* einer Prüfung mit _feld, sortiert', TP);
  const alt = [tm('1A', '1', '5')], neu = B.teilnehmerMitFeldern([tm('1-A', '1', '8'), tm('1A', '1', '9')], alt);
  t(neu.find(x => x.zentrale === '1A')._feld === 'tn_1A_1' && neu.find(x => x.zentrale === '1-A')._feld === 'tn_1A_1_2', 'Anlage: neuer Import behält den Namen des vorhandenen Rings „1A“, „1-A“ bekommt _2', neu);
  const F2 = B.tnFelder(neu); t(F2.get('1A|1') === 'tn_1A_1' && F2.get('1-A|1') === 'tn_1A_1_2', 'gespeicherte _feld gelten für die Zeichnung', [...F2]);
  const neu2 = B.teilnehmerMitFeldern([tm('1A', '1', '9')], neu);
  t(neu2[0]._feld === 'tn_1A_1', 'erneuter Teil-Import an der Anlage: Name bleibt', neu2);
  const L1 = [tm('Z1', 'Loop 1', '97'), tm('Z1', 'Loop 1', 'D12', 'steuerung')], mo = B.modulOffen({ modul: 'tn_Z1_1#97' }, L1);
  t(mo && mo.hinweis && mo.vorschlag === 'tn_Z1_Loop1#97' && mo.auswahl.length === 2 && B.modulOffen({ modul: 'tn_Z1_Loop1#97' }, L1) === null, 'modulOffen: auch eindeutiger Fall als Hinweis mit Vorschlag (Bestand nicht still ändern)', mo);
  t(!('vorschlag' in B.modulOffen({ modul: 'tn_Z1_1#98' }, L1)), 'modulOffen: ohne passende Adresse kein Vorschlag'); }
// ---- P5.1 (Paket P5): feste Positionen im Layout (knoten.pos = { blatt, x, y } in Blattkoordinaten, Raster 15)
{ const bP = bildK(a, [T(1), T(2)], {}), svg0 = B.blaetter(bP)[0].svg;
  const grp = (sv, id) => (sv.match(new RegExp(`<g class="geraet[^"]*" data-id="${id}">([\\s\\S]*?)</g>`)) || [])[1] || '';
  const ort = (sv, id) => { const g = grp(sv, id), m = g.match(/translate\((-?[\d.]+),(-?[\d.]+)\)/) || g.match(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)"/); return m ? [+m[1], +m[2]] : null; };
  const pfadVon = (sv, kid) => (sv.match(new RegExp(`<g class="kante[^"]*" data-id="${kid}"[\\s\\S]*?<path class="sicht" d="([^"]*)"`)) || [])[1];
  t(B.RASTER === 15, 'RASTER = 15');
  const b1 = B.posSetzen(bP, 'FSD', { blatt: 0, x: 300, y: 450 });
  t(JSON.stringify(b1.knoten.find(k => k.id === 'FSD').pos) === '{"blatt":0,"x":300,"y":450}' && !bP.knoten.find(k => k.id === 'FSD').pos, 'posSetzen: setzt pos, Eingabe bleibt unverändert');
  const sv1 = B.blaetter(b1)[0].svg, o1 = ort(sv1, 'FSD');
  t(o1 && o1[0] === 300 && o1[1] === 450, 'fester Knoten FSD genau an pos (300/450)', [o1, grp(sv1, 'FSD').slice(0, 200)]);
  const pS = (x, y, bl = 0, extra = {}) => B.posSetzen(bP, 'FSD', { blatt: bl, x, y }, extra).knoten.find(k => k.id === 'FSD').pos;
  t(pS(307, 452).x === 300 && pS(307, 452).y === 450 && pS(308, 458).x === 315 && pS(308, 458).y === 465, 'posSetzen rundet auf das Raster', [pS(307, 452), pS(308, 458)]);
  t(pS(-50, 450).x === 60 && pS(-50, -20).y === 60, 'posSetzen: links/oben am Rand des Zeichenrahmens', [pS(-50, -20)]);
  { const q = pS(5000, 5000); t(q.x + 36 <= B.BLATT.b - 28 && q.y + 36 <= 1022 && q.x % 15 === 0 && q.y % 15 === 0, 'posSetzen: rechts/unten im Rahmen', q); }
  { const q = pS(1000, 990); t(q.y + 36 <= 912 && q.y >= 60, 'posSetzen: Lage im Schriftfeld → oberhalb davon', q); }
  t(pS(300, 450, 3) .blatt === 3, 'posSetzen: erstes Setzen übernimmt das Blatt');
  { const b2 = B.posSetzen(b1, 'FSD', { blatt: 2, x: 330, y: 480 }); t(b2.knoten.find(k => k.id === 'FSD').pos.blatt === 0, 'posSetzen: anderes Blatt wird ohne blattWechsel ignoriert');
    const b3 = B.posSetzen(b1, 'FSD', { blatt: 2, x: 330, y: 480 }, { blattWechsel: true }); t(b3.knoten.find(k => k.id === 'FSD').pos.blatt === 2, 'posSetzen: mit blattWechsel wechselt das Blatt'); }
  t(B.posSetzen(bP, 'BMZ', { blatt: 0, x: 300, y: 450 }).knoten.find(k => k.id === 'BMZ').pos === undefined && JSON.stringify(B.posSetzen(bP, 'gibtsnicht', { blatt: 0, x: 1, y: 1 })) === JSON.stringify(bP), 'posSetzen: Zentrale und unbekannte Kennung bleiben unverändert');
  t(!('pos' in B.posWeg(b1, 'FSD').knoten.find(k => k.id === 'FSD')) && b1.knoten.find(k => k.id === 'FSD').pos, 'posWeg entfernt die Position (rein)');
  { const c = B.posSetzen(B.posSetzen(b1, 'FSE', { blatt: 0, x: 600, y: 300 }), 'UE', { blatt: 1, x: 600, y: 300 }), w = B.posAlleWeg(c, 0);
    t(!w.knoten.find(k => k.id === 'FSD').pos && !w.knoten.find(k => k.id === 'FSE').pos && w.knoten.find(k => k.id === 'UE').pos, 'posAlleWeg(bild, blatt) nur für dieses Blatt'); }
  // automatischer Knoten an derselben Stelle rückt weiter
  // „in der Reihe weiter“ heißt: gleiche Spalte (x bleibt), y unter dem festen Gerät (y + Höhe 36 + Abstand 30; ort() liest bei Kästen ohne Symbol +2)
  { const nat = ort(svg0, 'UE'), bU = B.posSetzen(bP, 'FSD', { blatt: 0, x: nat[0], y: nat[1] }), sU = B.blaetter(bU)[0].svg, oU = ort(sU, 'UE'), oF = ort(sU, 'FSD');
    t(JSON.stringify(nat) === '[640,230]' && JSON.stringify(oF) === '[645,225]' && oU[0] === nat[0] && oU[1] === oF[1] + 36 + 30 + 2, 'automatischer Knoten an derselben Stelle rückt in seiner Spalte unter das feste Gerät (x gleich, y = 291; +2 ist der Versatz des Kastens im Symbol)', [nat, oU, oF]); }
  // feste Geräte einer späteren Zentrale und auf einem nicht vorhandenen Blatt gelten für die Ausweichprüfung (geklemmt aufs letzte Blatt)
  { const nat = ort(svg0, 'UE'), bK = B.posSetzen(bP, 'FSD', { blatt: 5, x: nat[0], y: nat[1] }), sK = B.blaetter(bK)[0].svg;
    t(ort(sK, 'FSD')[1] === 225 && ort(sK, 'UE')[1] === 293, 'Ausweichprüfung nutzt das geklemmte Blatt (pos.blatt 5 → letztes Blatt)', [ort(sK, 'FSD'), ort(sK, 'UE')]); }
  { const zz = bildK(a, [T(1), T(1, { zentrale: '3', ring: '201', mg: 7 })], {}), gz = B.geraetHinzu(zz, { name: 'Zusatz', an: 'BMZ_3' }), gid = gz.knoten.at(-1).id, s0 = B.blaetter(gz).find(x => x.zentralen.includes('BMZ_3')), bi0 = B.blaetter(gz).indexOf(s0);
    const nat = ort(B.blaetter(gz)[0].svg, 'UE'), bz = B.posSetzen(gz, gid, { blatt: 0, x: nat[0], y: nat[1] }), s1 = B.blaetter(bz)[0].svg;
    t(nat && ort(s1, gid) && ort(s1, 'UE')[1] > ort(s1, gid)[1] + 30, 'festes Gerät der zweiten Zentrale: Gerät der ersten Zentrale weicht aus', [nat, ort(s1, gid), ort(s1, 'UE'), bi0]); }
  // Kante zum festen Knoten: rechtwinklig, letzter Punkt = Anschlusspunkt (Mitte der Oberkante)
  { const kf = bP.kanten.find(k => k.nach === 'FSD'), d = pfadVon(sv1, kf.id), S = B.pfadStrecken(d), L = S.at(-1);
    t(S.length >= 2 && S.every(q => q[0] === q[2] || q[1] === q[3]) && L[2] === 318 && L[3] === 450, 'Kante zum festen Knoten rechtwinklig, endet am Anschlusspunkt', [d, S]); }
  { const alt = B.blaetter(bP)[0].konflikte, neu = B.blaetter(B.posSetzen(bP, 'FSD', { blatt: 0, x: 1095, y: 300 }))[0].konflikte;   // freie Fläche rechts: nichts gekreuzt oder überdeckt
    t(neu.kreuzungen.length === alt.kreuzungen.length && neu.schriften.length === alt.schriften.length, 'feste Position auf freier Fläche: keine neuen Überdeckungen', [alt, neu]); }
  // mitten im Leitungsbereich darf gekreuzt werden (der Nutzer wählt den Ort), aber blaetter() meldet es in konflikte (Grundlage der Warnung im Editor)
  { const alt = B.blaetter(bP)[0].konflikte, neu = B.blaetter(b1)[0].konflikte;
    t(neu.kreuzungen.length > alt.kreuzungen.length && neu.schriften.length > alt.schriften.length, 'feste Position im Leitungsbereich: neue Kreuzungen und Überdeckungen werden in konflikte gemeldet', [alt, neu]); }
  // Reihenfolge (▲/▼) funktioniert weiter, feste Knoten stören nicht
  { const bs = B.knotenSchieben(b1, 'UE', 1); t(bs.knoten.find(k => k.id === 'FSD').pos.x === 300 && B.blaetter(bs)[0].svg.includes('data-id="UE"'), 'knotenSchieben mit festem Knoten im Bild unverändert nutzbar'); }
  // Ringteilnehmer fest
  { const r0 = B.blaetter(bP), ri = r0.findIndex(x => x.art === 'ring'), tid = bP.ringe[0].teilnehmer[1], bR = B.posSetzen(bP, tid, { blatt: ri, x: 600, y: 600 }), sR = B.blaetter(bR)[ri].svg;
    t(ort(sR, tid)?.[0] === 600 && ort(sR, tid)?.[1] === 600, 'Ringteilnehmer fest an pos', [ort(sR, tid)]);
    { const SR = bR.kanten.filter(k => k.ring && (k.nach === tid || k.von === tid)).map(k => B.pfadStrecken(pfadVon(sR, k.id)));
      t(SR.length >= 2 && SR.every(S => S.length && S.every(q => q[0] === q[2] || q[1] === q[3])), 'Ringkanten zu und von einem festen Teilnehmer: jede Strecke waagerecht oder senkrecht', SR); }
    t(B.blaetter(bR)[ri].konflikte.kreuzungen.length <= r0[ri].konflikte.kreuzungen.length, 'Ringteilnehmer fest: keine neuen Kreuzungen'); }
}
// ---- P5.2 (Paket P5): Positionen bleiben beim Neu-Erzeugen (posUebernehmen, ringeNeuEinlesen)
{ const TT = [T(1), T(2), T(7, { adresse: '7', rolle: 'modul', typ: 'E/A', mg: undefined, nr: undefined })], nt = { id: 'nz1', ort: 'NT Keller', modul: 'tn_1_1#7' };
  const b0 = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [], netz: [nt] }), b1 = B.ringeNeuEinlesen(b0, TT, [nt]).bild;
  const mod = b1.knoten.find(k => k.adresse === '7' && k.ring), nz = b1.knoten.find(k => k.netzId === 'nz1'), mel = b1.knoten.find(k => k.adresse === '1' && k.ring);
  t(!!mod && !!nz && !!mel, 'P5.2 Aufbau: Modul, Netzteil und Melder vorhanden');
  let bp = B.posSetzen(b1, mod.id, { blatt: 1, x: 300, y: 300 }); bp = B.posSetzen(bp, nz.id, { blatt: 1, x: 450, y: 300 }); bp = B.posSetzen(bp, mel.id, { blatt: 1, x: 600, y: 300 });
  const P = (b, f) => JSON.stringify(b.knoten.find(f)?.pos);
  // Ringreihenfolge ändert sich (Position 7 vor 1): Modul behält pos
  const TN = [T(7, { adresse: '7', pos: 1, rolle: 'modul', typ: 'E/A', mg: undefined, nr: undefined }), T(1, { pos: 2 }), T(2, { pos: 3 })];
  const r = B.ringeNeuEinlesen(bp, TN, [nt]).bild;
  t(P(r, k => k.adresse === '7' && k.ring) === '{"blatt":1,"x":300,"y":300}' && P(r, k => k.adresse === '1' && k.ring) === '{"blatt":1,"x":600,"y":300}', 'ringeNeuEinlesen: pos der Teilnehmer bleibt bei neuer Reihenfolge', r.knoten.map(k => k.pos));
  t(P(r, k => k.netzId === 'nz1') === '{"blatt":1,"x":450,"y":300}', 'ringeNeuEinlesen: Netzteil behält pos (netzId)');
  // entfallener Teilnehmer: keine pos im Ergebnis; Eingabe bleibt unverändert
  const r2 = B.ringeNeuEinlesen(bp, [T(1), T(2)], []).bild;
  t(!r2.knoten.some(k => k.adresse === '7') && !r2.knoten.some(k => k.netzId === 'nz1') && P(r2, k => k.adresse === '1' && k.ring) === '{"blatt":1,"x":600,"y":300}', 'ringeNeuEinlesen: entfallene Knoten ohne pos, übrige behalten sie');
  // posUebernehmen mit anderer Knoten-Id: Zuordnung über Modulschlüssel tn_1_1#7 bzw. netzId
  const neuB = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [], netz: [nt] }), nm = neuB.knoten.find(k => k.adresse === '7' && k.ring), nn = neuB.knoten.find(k => k.netzId === 'nz1');
  const alt2 = JSON.parse(JSON.stringify(bp)); for (const k of alt2.knoten) if (k.ring || k.netzAn) k.id = 'X_' + k.id;
  for (const q of alt2.kanten) { q.von = alt2.knoten.some(k => k.id === 'X_' + q.von) ? 'X_' + q.von : q.von; q.nach = alt2.knoten.some(k => k.id === 'X_' + q.nach) ? 'X_' + q.nach : q.nach; }
  alt2.ringe.forEach(rg => { rg.teilnehmer = rg.teilnehmer.map(i => 'X_' + i); });
  const u = B.posUebernehmen(alt2, neuB);
  t(JSON.stringify(u.knoten.find(k => k.id === nm.id).pos) === '{"blatt":1,"x":300,"y":300}', 'posUebernehmen: Ringteilnehmer über Modulschlüssel tn_1_1#7 trotz neuer Id', u.knoten.find(k => k.id === nm.id));
  t(JSON.stringify(u.knoten.find(k => k.id === nn.id).pos) === '{"blatt":1,"x":450,"y":300}', 'posUebernehmen: Netzteil über netzId');
  t(!neuB.knoten.some(k => k.pos) && u !== neuB, 'posUebernehmen ändert die Eingabe nicht');
  t(!B.posUebernehmen(alt2, B.bildAusAnlage({ hersteller: 'Esser' }, [T(1), T(2)], { fwp: [] })).knoten.some(k => k.pos && k.adresse === '7'), 'posUebernehmen: entfallener Knoten ohne pos');
  // Allgemeine Geräte (z. B. FSD) über gleiche Id
  const bA = bildK(a, [T(1)], {}), fsd = bA.knoten.find(k => k.id === 'FSD'), bAp = B.posSetzen(bA, 'FSD', { blatt: 0, x: 300, y: 450 });
  t(!!fsd && JSON.stringify(B.posUebernehmen(bAp, bildK(a, [T(1)], {})).knoten.find(k => k.id === 'FSD').pos) === '{"blatt":0,"x":300,"y":450}', 'posUebernehmen: gleiche Knoten-Id behält pos');
  t(B.posUebernehmen(null, bA) === bA || JSON.stringify(B.posUebernehmen(null, bA)) === JSON.stringify(bA), 'posUebernehmen ohne altes Bild: unverändert'); }
// Minor aus P5.1: feste Ringteilnehmer auf nicht vorhandenem Blatt werden wie im Allgemeinteil aufs letzte Blatt geklemmt
{ const bP = B.bildAusAnlage({ hersteller: 'Esser' }, [T(1), T(2)], { fwp: [] }), bl = B.blaetter(bP), ri = bl.length - 1, tid = bP.ringe[0].teilnehmer[1];
  const ort = (sv, id) => { const g = (sv.match(new RegExp(`<g class="geraet[^"]*" data-id="${id}">([\\s\\S]*?)</g>`)) || [])[1] || '', m = g.match(/translate\((-?[\d.]+),(-?[\d.]+)\)/) || g.match(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)"/); return m ? [+m[1], +m[2]] : null; };
  const k99 = JSON.parse(JSON.stringify(bP)); k99.knoten.find(k => k.id === tid).pos = { blatt: 99, x: 600, y: 600 };
  const kOk = B.posSetzen(bP, tid, { blatt: ri, x: 600, y: 600 });
  t(bl[ri].art === 'ring', 'Klemmung Aufbau: letztes Blatt ist ein Ringblatt', bl.map(x => x.art));
  t(JSON.stringify(ort(B.blaetter(k99)[ri].svg, tid)) === JSON.stringify([600, 600]) && B.blaetter(k99)[ri].svg === B.blaetter(kOk)[ri].svg, 'Ringteilnehmer mit pos auf nicht vorhandenem Blatt: wie auf dem letzten Blatt', ort(B.blaetter(k99)[ri].svg, tid)); }
// I1 aus der Prüfung von P5: feste Ringteilnehmer bleiben fest, wenn sich die Zahl der Allgemein-Blätter davor ändert (pos.blatt wird für Ringe ignoriert)
{ const bP = B.bildAusAnlage({ hersteller: 'Esser' }, [T(1), T(2)], { fwp: [] }), tid = bP.ringe[0].teilnehmer[1], b1 = B.posSetzen(bP, tid, { blatt: 1, x: 600, y: 600 });
  const z = bP.knoten.find(k => k.rolle === 'zentrale'), mehr = (b, n) => { const c = JSON.parse(JSON.stringify(b)); for (let i = 0; i < n; i++) { c.knoten.push({ id: 'X' + i, name: 'Gerät ' + i, rolle: 'geraet', symbol: 'Kasten' }); c.kanten.push({ id: 'KX' + i, von: z.id, nach: 'X' + i, kabel: 'J-Y(St)Y' }); } return c; };
  const ort = (sv, id) => { const g = (sv.match(new RegExp(`<g class="geraet[^"]*" data-id="${id}">([\\s\\S]*?)</g>`)) || [])[1] || '', m = g.match(/translate\((-?[\d.]+),(-?[\d.]+)\)/) || g.match(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)"/); return m ? [+m[1], +m[2]] : null; };
  const b2 = mehr(b1, 20), bl = B.blaetter(b2), ri = bl.findIndex(x => x.art === 'ring');
  t(bl.filter(x => x.art === 'allgemein').length === 2 && ri === 2, 'I1 Aufbau: Allgemein hat zwei Blätter, der Ring steht auf Blatt 3', bl.map(x => x.art));
  t(JSON.stringify(ort(bl[ri].svg, tid)) === '[600,600]' && bl[ri].orte[tid] && bl[ri].orte[tid].x === 600 && bl[ri].orte[tid].y === 600, 'I1: fester Ringteilnehmer bleibt bei 600/600, obwohl pos.blatt (1) nicht mehr sein Blatt ist', [ort(bl[ri].svg, tid), bl[ri].orte[tid]]);
  // Pfeil rechts wie geraetTaste: Ausgang pos, Blatt = gezeichnetes Blatt, Raster, + 1 Rasterfeld, Ablegen mit blattWechsel
  const taste = (b, bi, dx) => { const p = b.knoten.find(x => x.id === tid).pos, q = B.posRaster(b, tid, { blatt: bi, x: p.x, y: p.y }, { blattWechsel: true }); return B.posSetzen(b, tid, { blatt: q.blatt, x: q.x + dx * B.RASTER, y: q.y }, { blattWechsel: true }); };
  const b3 = taste(b2, ri, 1), bl3 = B.blaetter(b3);
  t(b3.knoten.find(k => k.id === tid).pos.x === 615 && b3.knoten.find(k => k.id === tid).pos.y === 600, 'I1: Pfeil rechts → pos.x 615', b3.knoten.find(k => k.id === tid).pos);
  t(JSON.stringify(ort(bl3[ri].svg, tid)) === '[615,600]' && bl3[ri].orte[tid].x === 615, 'I1: nach dem Pfeil steht der Teilnehmer bei 615/600', ort(bl3[ri].svg, tid));
  // posSetzen/posRaster für Ringteilnehmer: abweichendes blatt wird nicht ignoriert, sondern gilt (kein Rückfall auf das alte Blatt)
  t(B.posSetzen(b2, tid, { blatt: ri, x: 300, y: 300 }).knoten.find(k => k.id === tid).pos.blatt === ri && B.posSetzen(b2, tid, { blatt: ri, x: 300, y: 300 }, { blattWechsel: true }).knoten.find(k => k.id === tid).pos.x === 300, 'I1: posSetzen setzt für Ringteilnehmer das übergebene (gezeichnete) Blatt');
  t(B.posRaster(b2, tid, { blatt: ri, x: 300, y: 300 }).blatt === ri, 'I1: posRaster ohne blattWechsel nimmt für Ringteilnehmer das übergebene Blatt');
  // Ringteilnehmer ohne pos bleibt automatisch
  t(!ort(B.blaetter(mehr(bP, 20))[ri].svg, tid) || JSON.stringify(ort(B.blaetter(mehr(bP, 20))[ri].svg, tid)) !== '[600,600]', 'I1: ohne pos bleibt der Teilnehmer automatisch'); }
// ---- P5.3 (Paket P5): Bedienung – Orte der Geräte je Blatt (orte), Rasterpunkt ohne Kopie (posRaster), Ring-Schlüssel wie tnFelder
{ const TT = [T(1), T(2), T(3)], b0 = bildK({ hersteller: 'Esser' }, TT, {}), BL = b0 && B.blaetter(b0), ri = BL.findIndex(x => x.art === 'ring');
  t(BL.every(x => x.orte && typeof x.orte === 'object'), 'blaetter: jedes Blatt nennt die Orte seiner Geräte (orte)', BL.map(x => !!x.orte));
  t(!Object.keys(BL[0].orte).some(id => b0.knoten.find(k => k.id === id)?.rolle === 'zentrale') && Object.keys(BL[0].orte).includes('FSD') && Object.values(BL[0].orte).every(o => [o.x, o.y, o.b, o.h].every(Number.isFinite)), 'orte: Geräte mit x, y, b, h, ohne Zentralen', BL[0].orte);
  const bF = B.posSetzen(b0, 'FSD', { blatt: 0, x: 300, y: 450 }), oF = B.blaetter(bF)[0].orte.FSD;
  t(oF.x === 300 && oF.y === 450, 'orte: festes Gerät steht an seiner pos', oF);
  const tid = b0.ringe[0].teilnehmer[1], bR = B.posSetzen(b0, tid, { blatt: ri, x: 600, y: 600 }), oR = B.blaetter(bR)[ri].orte[tid];
  t(oR && oR.x === 600 && oR.y === 600 && !B.blaetter(bR)[0].orte[tid], 'orte: fester Ringteilnehmer auf seinem Ringblatt an pos', oR);
  const oA = BL[ri].orte[tid], bA = B.posSetzen(b0, tid, { blatt: ri, x: oA.x, y: oA.y });
  t(oA && Math.abs(B.blaetter(bA)[ri].orte[tid].x - oA.x) <= 7.5 && Math.abs(B.blaetter(bA)[ri].orte[tid].y - oA.y) <= 7.5, 'orte: automatisch gesetzter Teilnehmer, fest an seinem Ort, bleibt (bis aufs Raster) stehen', [oA, B.blaetter(bA)[ri].orte[tid]]);
  const q = B.posRaster(b0, 'FSD', { blatt: 0, x: 308, y: 458 });
  t(q && q.blatt === 0 && q.x === 315 && q.y === 465 && q.b >= 36 && q.h > 0 && !b0.knoten.find(k => k.id === 'FSD').pos, 'posRaster: Rasterpunkt mit Maß, ohne das Bild zu ändern', q);
  t(JSON.stringify(B.posSetzen(b0, 'FSD', { blatt: 0, x: 5000, y: 990 }).knoten.find(k => k.id === 'FSD').pos) === JSON.stringify((({ blatt, x, y }) => ({ blatt, x, y }))(B.posRaster(b0, 'FSD', { blatt: 0, x: 5000, y: 990 }))), 'posRaster und posSetzen liefern denselben Punkt (auch geklemmt)');
  t(B.posRaster(b0, 'BMZ', { blatt: 0, x: 1, y: 1 }) === null && B.posRaster(b0, 'gibtsnicht', { blatt: 0, x: 1, y: 1 }) === null, 'posRaster: Zentrale und unbekannte Kennung → null');
}
// Minor aus der Prüfung von P5.2: Ring-Schlüssel in posUebernehmen wie tnFelder (Trennung an der ersten „|“, Zusatz _2 bei gleichem Feldnamen)
{ const mk = (z, r, extra = {}) => ({ zentrale: z, ring: r, pos: 1, adresse: '5', rolle: 'melder', typ: 'ORM', topologieSicher: true, ...extra });
  const pruef = (TT, name) => {
    const b0 = B.bildAusAnlage({ hersteller: 'Esser' }, TT, { fwp: [] }), ids = b0.ringe.map(r => r.teilnehmer[0]);
    let bp = b0; ids.forEach((id, i) => { bp = B.posSetzen(bp, id, { blatt: 1, x: 300 + i * 150, y: 300 }); });
    const alt = JSON.parse(JSON.stringify(bp)); for (const k of alt.knoten) if (k.ring) k.id = 'X_' + k.id;
    const u = B.posUebernehmen(alt, b0), soll = b0.ringe.map((r, i) => [r.id, 300 + i * 150]), ist = b0.ringe.map(r => [r.id, u.knoten.find(k => k.id === r.teilnehmer[0])?.pos?.x]);
    t(b0.ringe.length === 2 && JSON.stringify(ist) === JSON.stringify(soll), name, { soll, ist });
  };
  pruef([mk('1-A', '1'), mk('1A', '1')], 'posUebernehmen: Ringe mit gleichem Feldnamen (Zentrale „1-A“ und „1A“) behalten je ihre Position (_2 wie tnFelder)');
  pruef([mk('1', '2|3'), mk('1', '2')], 'posUebernehmen: Ringname mit „|“ – getrennt wird an der ersten „|“ (wie tnFelder)');
}

// ---------------- K2.2: feste Positionen je Gerät in eigenen Feldern bpos_<id> (Abgleich je Gerät)
{
  const OK = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
  t(B.bposFeld('FSD') === 'bpos_FSD' && OK.test(B.bposFeld('FSD')), 'bposFeld: einfache Id', B.bposFeld('FSD'));
  const lang = 'tn_Z1_Ring_mit_sehr_langem_Namen#127', b2 = 'tn_Z1_Ring_mit_sehr_langem_Namen#128';
  t(OK.test(B.bposFeld(lang)) && OK.test(B.bposFeld('a-b')) && B.bposFeld(lang) !== B.bposFeld(b2) && B.bposFeld('a-b') !== B.bposFeld('a_b'), 'bposFeld: FELD_OK, eindeutig auch bei Kürzung/Ersetzung', [B.bposFeld(lang), B.bposFeld(b2), B.bposFeld('a-b'), B.bposFeld('a_b')]);
  const bild = { knoten: [{ id: 'Z', rolle: 'zentrale' }, { id: 'FSD', pos: { blatt: 0, x: 300, y: 450 } }, { id: 'UE' }, { id: 'FAT' }], kanten: [] };
  const d = { bild, bpos_UE: { blatt: 0, x: 600, y: 150 }, bpos_FSD: null };
  const m = B.posAusFeldern(bild, d), pos = id => m.knoten.find(k => k.id === id).pos;
  t(!pos('FSD') && JSON.stringify(pos('UE')) === JSON.stringify({ blatt: 0, x: 600, y: 150 }) && !pos('FAT'), 'posAusFeldern: Feld gilt vor pos im Bild (null = automatisch), fehlendes Feld lässt das Bild', m.knoten);
  t(bild.knoten[1].pos && !bild.knoten[2].pos, 'posAusFeldern: Eingabe unverändert');
  t(JSON.stringify(B.posAusFeldern(bild, { bild }).knoten) === JSON.stringify(bild.knoten), 'posAusFeldern: altes Dokument ohne bpos_* → Positionen aus dem Bild');
  t(!B.posAusFeldern(bild, { bild, bpos_UE: { blatt: 0, x: 'a', y: 1 } }).knoten.find(k => k.id === 'UE').pos, 'posAusFeldern: ungültiges Feld wird ignoriert');
  const neu = B.posSetzen(B.posWeg(m, 'UE'), 'FAT', { blatt: 0, x: 900, y: 300 });
  t(JSON.stringify(B.posFelder(m, neu)) === JSON.stringify({ bpos_UE: null, bpos_FAT: { blatt: 0, x: 900, y: 300 } }), 'posFelder: nur geänderte Geräte, entfernt → null', B.posFelder(m, neu));
  t(JSON.stringify(B.posFelder(m, m)) === '{}', 'posFelder: nichts geändert → leer');
  // zwei Geräte verschieben verschiedene Geräte: Felder je Gerät – beide Positionen bleiben
  const A = B.posFelder(m, B.posSetzen(m, 'FAT', { blatt: 0, x: 900, y: 300 })), Bf = B.posFelder(m, B.posSetzen(m, 'UE', { blatt: 0, x: 1200, y: 150 }));
  const beide = B.posAusFeldern(bild, { ...d, ...A, ...Bf });
  t(beide.knoten.find(k => k.id === 'FAT').pos?.x === 900 && beide.knoten.find(k => k.id === 'UE').pos?.x === 1200, 'zwei Geräte, verschiedene Geräte verschoben → beide Positionen', beide.knoten);
}

// ---------------- K3.3: Ringnamen kollidierender Zentralen („1-A“/„1A“) in der IBN wie an der Anlage (a.teilnehmer mit _feld)
{
  const T = [{ zentrale: '1A', ring: '1', adresse: 1 }, { zentrale: '1-A', ring: '1', adresse: 1 }];
  const anlage = [{ zentrale: '1A', ring: '1', adresse: 1, _feld: 'tn_1A_1' }, { zentrale: '1-A', ring: '1', adresse: 1, _feld: 'tn_1A_1_2' }];   // an der Anlage umgekehrt benannt als die Sortierung
  const ohne = B.ringeZuFeldern(T, []), mit = B.ringeZuFeldern(T, [], anlage);
  t(mit.tn_1A_1?.[0]?.zentrale === '1A' && mit.tn_1A_1_2?.[0]?.zentrale === '1-A', 'K3.3: ringeZuFeldern übernimmt die Ringnamen der Anlage (a.teilnehmer._feld)', mit);
  t(ohne.tn_1A_1?.[0]?.zentrale === '1-A' || ohne.tn_1A_1?.[0]?.zentrale === '1A', 'K3.3: ohne Angaben der Anlage wie bisher');
  const ibn = [{ feld: 'tn_1A_1', liste: [{ zentrale: '1-A', ring: '1', adresse: 1 }] }], v = B.ringeZuFeldern(T, ibn, anlage);
  t(v.tn_1A_1?.[0]?.zentrale === '1-A', 'K3.3: vorhandene Ringe der IBN gehen vor die der Anlage', v);
}
// Lastenheft 16.12. (1.7, A3): Zusatzinfo je Teilnehmer
{ const i = B.infoZusammen([['Betriebszeit', '1234 h'], ['SW-Stand', ''], ['Überwacht', 'ja'], ['', 'x']]);
  t(i === 'Betriebszeit: 1234 h\nÜberwacht: ja', 'A3: infoZusammen – Zeilen „Bezeichnung: Wert“, leere Werte weg', i);
  t(B.infoZusammen([['Text', 'x'.repeat(600)]]).length === 500 && B.infoZusammen([]) === '' && B.infoZusammen(null) === '', 'A3: auf 500 Zeichen gekürzt, leer → ""');
  t(B.titelText({ mg: 1, nr: 2, typ: 'ORM', info: 'Betriebszeit: 1234 h' }).includes('Betriebszeit: 1234 h'), 'A3: titelText enthält info', B.titelText({ mg: 1, nr: 2, info: 'Betriebszeit: 1234 h' }));
  t(B.ringKnoten({ ort: 'Flur', rolle: 'melder', adresse: '3', info: 'SW-Stand: 2' }, '1|1').info === 'SW-Stand: 2', 'A3: Knoten übernimmt info des Teilnehmers');
  const alt = [{ zentrale: '1', ring: '1', adresse: '3', info: 'von Hand', infoHand: true }, { zentrale: '1', ring: '1', adresse: '4', info: 'alt' }];
  const neu = [{ zentrale: '1', ring: '1', adresse: '3', info: 'Import' }, { zentrale: '1', ring: '1', adresse: '4', info: 'neu' }];
  const m = B.infoBehalten(alt, neu); t(m[0].info === 'von Hand' && m[0].infoHand === true && m[1].info === 'neu', 'A3: erneuter Import ersetzt info nur ohne infoHand', m); }
// K4.3: Strg + Pfeil wählt das nächste Gerät in Pfeilrichtung (Mittelpunkte am Bildschirm)
{ const P = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 100, y: 5 }, { id: 'c', x: 60, y: 80 }, { id: 'd', x: -50, y: 0 }, { id: 'e', x: 0, y: -40 }];
  t(B.naechstesGeraet(P[0], P, [1, 0]) === 'b' && B.naechstesGeraet(P[0], P, [-1, 0]) === 'd' && B.naechstesGeraet(P[0], P, [0, 1]) === 'c' && B.naechstesGeraet(P[0], P, [0, -1]) === 'e', 'K4.3: naechstesGeraet je Richtung');
  t(B.naechstesGeraet(P[1], P, [1, 0]) === null && B.naechstesGeraet(P[0], [P[0]], [1, 0]) === null, 'K4.3: kein Gerät in der Richtung → null'); }
// Lastenheft 16.12.2026 (D5): Ablegen auf der Gerätereihe ändert die Reihenfolge, daneben gilt die feste Position
{ const b = bildK({ hersteller: 'Esser', modell: 'IQ8', gruppen: [] }, []), O = B.blaetter(b)[0].orte;   // Spalte der Geräte an der BMZ: FIBS, UE, SDA, FSE, FBL
  const kinder = bb => B.baum(bb).kinder.get('BMZ').filter(x => x !== 'NETZ');
  const z = B.ablageZiel(b, O, 'FBL', O.SDA.x + 10, O.SDA.y + 40);   // zwischen SDA (Platz 3) und FSE
  t(z.art === 'reihe' && z.index === 3, 'D5: Ablage zwischen Gerät 3 und 4 der Reihe → Reihenfolge, Index 3', z);
  t(B.ablageZiel(b, O, 'FBL', O.SDA.x + 100, O.SDA.y).art === 'frei' && B.ablageZiel(b, O, 'FBL', O.SDA.x, O.FBL.y + 200).art === 'frei', 'D5: 100 Einheiten neben bzw. weit unter der Reihe → frei');
  t(B.ablageZiel(b, O, 'FSD', O.UE.x, O.UE.y).art === 'frei', 'D5: Gerät einer anderen Reihe (anderes übergeordnetes Gerät) → frei');
  const r = B.reiheSetzen(b, 'FBL', 1);
  t(JSON.stringify(kinder(r)) === '["FIBS","FBL","UE","SDA","FSE"]' && JSON.stringify(kinder(B.reiheSetzen(r, 'FBL', 4))) === '["FIBS","UE","SDA","FSE","FBL"]', 'D5: reiheSetzen an Platz 1 und wieder ans Ende', kinder(r));
  t(JSON.stringify(B.reiheSetzen(b, 'FBL', 99).kanten) === JSON.stringify(b.kanten) && JSON.stringify(B.reiheSetzen(b, 'gibtsnicht', 0)) === JSON.stringify(b), 'D5: Platz außerhalb bzw. unbekanntes Gerät: unverändert');
  const fest = B.posSetzen(b, 'FBL', { blatt: 0, x: 300, y: 300 }), rf = B.reiheSetzen(fest, 'FBL', 0);
  t(!rf.knoten.find(k => k.id === 'FBL').pos && kinder(rf)[0] === 'FBL', 'D5: festes Gerät auf die Reihe gelegt → wieder automatisch, an der gewählten Stelle', rf.knoten.find(k => k.id === 'FBL')); }
// D5: mehrere Geräte gleichzeitig – „Anzahl n“ legt n Geräte mit fortlaufendem Namen an
{ const G = B.geraeteMehrfach([{ art: 'FSD', typ: 'FSD', anzahl: 2, name: 'FSD' }, { art: '', typ: 'ABF', anzahl: 1, name: 'Bedienfeld Halle' }, { name: '', anzahl: 3 }, null]);
  t(JSON.stringify(G.map(g => g.name)) === '["FSD 1","FSD 2","Bedienfeld Halle"]' && G[0].symbol === 'FSD' && G[2].typ === 'ABF' && !G[2].symbol, 'D5: geraeteMehrfach – zwei FSD und ein Bedienfeld, leere Zeilen weg', G);
  t(B.geraeteMehrfach([{ name: 'X', anzahl: 500 }]).length === 50, 'D5: höchstens 50 Geräte je Zeile');
  const b = bildK({ hersteller: 'Esser', modell: 'IQ8', gruppen: [] }, []), n = b.knoten.length, b2 = B.geraeteHinzu(b, G, 'SDA');
  t(b2.knoten.length === n + 3 && B.baum(b2).kinder.get('SDA').filter(x => b2.knoten.find(k => k.id === x)?.name.startsWith('FSD ')).length === 2, 'D5: geraeteHinzu hängt alle an das gewählte Gerät'); }
// Sprachalarmanlage (29.12.2026): Lautsprecherlinien aus dem Verzeichnis, offen und ohne angenommenen Kabeltyp
{ const L = await import(pathToFileURL(BASIS + '/web/js/lautsprecher.js').href), Z = [{ id: 'a', 'saa-lnr': '3A', 'saa-lanz': '3', ls: [{ nr: 1, ort: 'Foyer', zu: '3B/1' }, { nr: 2 }, { nr: 4 }] }, { id: 'b', 'saa-lnr': '3B', ls: [{ nr: 1, zu: '3A/1' }] }, { id: 'c', 'saa-lnr': '12', 'saa-lanz': '2' }];
  const b = B.bildTeil(B.bildAusAnlage({ typ: 'SAA', hersteller: 'Muster', modell: 'X' }, L.teilnehmerLs(Z), {}), 'ringe'), bl = alle(b);
  t(b.titel === 'Blockschaltbild Lautsprecherlinien' && b.ringe.map(r => [r.name, r.teilnehmer.length, r.offen].join()).join('|') === 'Linie 3A,3,true|Linie 3B,1,true|Linie 12,2,true', 'SAA: je Linie eine offene Leitung', b.ringe);
  t(!b.kanten.some(k => k.rueck) && b.kanten.filter(k => k.ring).every(k => k.kabel === ''), 'SAA: keine Rückleitung, Kabeltyp bleibt offen');
  t(/Linie 3A/.test(bl) && />3A\/4</.test(bl) && /Foyer/.test(bl) && /SAZ/.test(bl) && !/Ring 3A|Stich/.test(bl), 'SAA: Beschriftung Linie, Lautsprecher und Ort', bl.slice(0, 300));
  const h = B.knotenSetzen(b, b.ringe[0].teilnehmer[0], { name: 'Foyer Nord' }), r = B.ringeNeuEinlesen(h, L.teilnehmerLs([{ ...Z[0], ls: [...Z[0].ls, { nr: 5 }] }, Z[1]]));
  t(r.neu === 1 && r.weg === 2 && r.bild.ringe[0].name === 'Linie 3A' && r.bild.ringe[0].offen && r.bild.knoten.some(k => k.name === 'Foyer Nord') && !r.bild.kanten.some(k => k.rueck), 'SAA: neu einlesen behält Handänderungen', [r.neu, r.weg]); }
console.log(`Blockschaltbild: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
