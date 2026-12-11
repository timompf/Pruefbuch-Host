// Blockschaltbild (Spec 6, F2–F4, G1–G2): Ringliste, Layout mit Seitenumbruch, Zeichnung mit Standardteilen, Netzwerk, Bedienteile.
// Aufruf: node tests/blockschaltbild_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const B = await import(pathToFileURL(BASIS + '/web/js/blockschaltbild.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const T = (pos, extra = {}) => ({ zentrale: '1', ring: '1', pos, adresse: String(pos), rolle: 'melder', typ: 'ORM', mg: 1, nr: pos, topologieSicher: true, ...extra });
// F2
const R = B.ringlisteBilden([T(2), T(1), { ...T(1), ring: '2' }, T(3, { rolle: 'signalgeber', typ: 'Sirene' })]);
t(Object.keys(R).sort().join() === '1|1,1|2' && R['1|1'].map(x => x.pos).join() === '1,2,3', 'Ringliste je Zentrale/Ring, nach Position', Object.keys(R));
const L = R['1|1'], v = B.verschiebe(L, 0, 2);
t(v.map(x => x.nr).join() === '2,3,1' && L.map(x => x.nr).join() === '1,2,3' && v.length === 3, 'Verschieben ändert nur die Reihenfolge (rein)', v.map(x => x.nr));
t(!L.some(x => x.stapel), 'ohne Aufruf kein Stapel');
const s = B.stapeln(L, 1, 2);
t(s.length === 2 && s[1].stapel && s[1].stapel.length === 2 && s[1].stapel.map(x => x.rolle).join() === 'melder,signalgeber', 'Stapeln nur auf Aufruf: zwei Symbole, eine Ringposition', s);
const H = [{ ...T(74), adresse: '74', topologieSicher: false }, { ...T(75), adresse: '74.1', rolle: 'signalgeber', nr: undefined, topologieSicher: false }, { ...T(76), adresse: '76', topologieSicher: false }];
const sv = B.subAdressVorschlaege(H);
t(sv.length === 1 && sv[0].melder === 0 && sv[0].signalgeber === 1 && !H.some(x => x.stapel), 'Sub-Adressen: Vorschlag 74 + 74.1, ändert nichts', sv);
// F3
const G = Array.from({ length: 250 }, (_, i) => T(i + 1));
const t0 = Date.now(), Lay = B.layoutRing(G, { breite: 10, zeilen: 6 }), dauer = Date.now() - t0;
t(Lay.seiten.length === 5 && Lay.seiten.every(sx => sx.zeilen.length <= 6), '250 Teilnehmer → mehrere Seiten, höchstens 6 Zeilen je Seite', Lay.seiten.map(sx => sx.zeilen.length));
t(Lay.seiten.flatMap(sx => sx.zeilen.flat()).map(k => k.t.pos).join() === G.map(x => x.pos).join(), 'Reihenfolge bleibt erhalten');
t(Lay.seiten[0].weiter === 'weiter auf Seite 2' && Lay.seiten[1].von === 61, 'Übergangsmarke: erster Teilnehmer der Folgeseite steht auf der Marke der Vorseite', [Lay.seiten[0].weiter, Lay.seiten[1].von]);
t(dauer < 100, 'Laufzeit für 250 unter 100 ms', dauer);
t(Lay.seiten[0].zeilen[1][0].x === Lay.seiten[0].zeilen[0][9].x, 'Schlangenlinie: Zeile 2 beginnt unter dem Ende von Zeile 1');
// F4
const a = { hersteller: 'Hekatron', modell: 'Integral', geraete: {}, steuer: [{ id: 's1', gruppe: 'FSE', art: 'Sonstiges' }] };
const bild = B.bildAusAnlage(a, G.slice(0, 12), {});
const ids = bild.knoten.map(k => k.id);
t(['FIBS', 'FSE', 'FSD', 'UE'].every(x => ids.includes(x)) && bild.kanten.some(k => k.kabel === 'NYM-J 3×1,5' && /230 V/.test(k.text)), 'Standardteile und Zuleitung 230 V immer', ids);
t(!bild.kanten.some(k => /Cat/.test(k.kabel)) && !bild.knoten.some(k => k.id === 'PA'), 'ohne Option weder Cat. 7 noch Potentialausgleich');
const bild2 = B.bildAusAnlage(a, G.slice(0, 12), { cat7: true, pa: true });
t(bild2.kanten.some(k => /Cat\. 7/.test(k.kabel)) && bild2.knoten.some(k => k.id === 'PA'), 'mit Option Cat. 7 und Potentialausgleich');
const svg = B.bsbSvg(bild);
t((svg.match(/class="geraet/g) || []).length >= 12 + 5 && /230 V/.test(svg) && !/<script|<image/.test(svg), 'SVG: je Gerät ein Symbol, Kantenbeschriftung', (svg.match(/class="geraet/g) || []).length);
const hk = B.bildAusAnlage(a, H, {}); t(B.bsbSvg(hk).includes('Adressreihenfolge'), 'unsichere Topologie im Bild gekennzeichnet');
const bk = B.kanteSetzen(bild, bild.kanten[0].id, { kabel: 'JE-H(St)H 2×2×0,8', farbe: 'rot', text: 'Ring 1' });
t(bk.kanten[0].kabel === 'JE-H(St)H 2×2×0,8' && bk.kanten[0].farbe === 'rot' && bild.kanten[0].farbe !== 'rot' && /stroke="#c62828"/.test(B.bsbSvg(bk)), 'Kabeltyp, Farbe rot, Beschriftung je Verbindung (rein)');
const bm = B.modulHinzu(bild, { name: 'Koppler 1', eingaenge: ['Lüftung Rückmeldung'], ausgaenge: ['Lüftung AUS', 'Klappe ZU'] });
const m = bm.knoten.find(k => k.name === 'Koppler 1'); t(m && m.ports.length === 3 && /Klappe ZU/.test(B.bsbSvg(bm)), 'Modul mit Ein-/Ausgängen im gleichen Schema', m);
const bs = B.symbolTauschen(bild, bild.knoten.find(k => k.rolle === 'melder').id, 'ORM'); t(bs.knoten.find(k => k.rolle === 'melder').symbol === 'ORM', 'Symbol je Gerät tauschbar');
const S6 = B.bsbSeiten(B.bildAusAnlage(a, G, {}), { zeilen: 6, breite: 10 });
t(S6.length === 5 && /weiter auf Seite 2/.test(S6[0]) && /von Seite 1 \(ab Position 61\)/.test(S6[1]) && !/weiter auf/.test(S6[4]), 'Druckseiten mit Übergangsmarken (250 Teilnehmer)', S6.length);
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
t(/BMZ 3/.test(B.bsbSvg(N)), 'Netzwerk als SVG');
// G2
const BD = B.bedienteileBild({ bus: [{ name: 'ABF EG' }, { name: 'ABF 1.OG' }], ring: false });
t(BD.knoten.some(k => k.id === 'FAT') && BD.knoten.some(k => k.id === 'FBF') && BD.kanten.filter(k => k.art === 'bus').length === 4, 'Bedienteile mit FAT und FBF auf einem BUS-Strang', BD.kanten.length);
const BR = B.bedienteileBild({ bus: [{ name: 'ABF EG' }], ring: true }); t(BR.kanten.filter(k => k.art === 'bus').length === 4 && BR.kanten.some(k => k.rueck), 'mit ring: true als Ringleitung geschlossen');
// ---------------------------------------------------------------- Blattform (Auftrag 11.12.2026) – Modell
{ const TT = [T(1, { zentrale: '1', ring: '101' }), T(2, { zentrale: '1', ring: '101' }), T(3, { zentrale: '1', ring: '101' }), T(1, { zentrale: '3', ring: '201', mg: 7 }), T(2, { zentrale: '3', ring: '201', mg: 7 })];
  const b = B.bildAusAnlage(a, TT, {}), Z = b.knoten.filter(k => k.rolle === 'zentrale');
  t(Z.length === 2 && Z[0].id === 'BMZ' && Z[0].nr === '1' && Z[1].id === 'BMZ_3' && Z[1].nr === '3', 'je Zentrale des Imports ein Knoten mit Nummer', Z);
  t(B.zentraleVon(b, '1|101') === 'BMZ' && B.zentraleVon(b, '3|201') === 'BMZ_3' && b.ringe.find(r => r.id === '3|201').name === 'Ring 201', 'Ring kennt seine Zentrale', b.ringe);
  const k201 = b.kanten.filter(k => k.ring === '3|201');
  t(k201[0].von === 'BMZ_3' && k201.at(-1).nach === 'BMZ_3' && k201.at(-1).rueck && !k201.some(k => k.von === 'BMZ' || k.nach === 'BMZ'), 'Ring 201 beginnt und endet an Zentrale 3, nie an Zentrale 1', k201.map(k => [k.von, k.nach]));
  t(k201.every(k => k.linie === 'gestrichelt' && !k.farbe && k.kabel === B.KABEL.ring), 'Ringleitung: schwarz gestrichelt mit Kabeltyp als Vorgabe');
  const fibs = b.knoten.find(k => k.id === 'FIBS');
  t(fibs?.rolle === 'gruppe' && fibs.teile.join() === 'FAT,FBF,Prüfmelder' && b.kanten.some(k => k.von === 'BMZ' && k.nach === 'FIBS') && b.kanten.some(k => k.von === 'FIBS' && k.nach === 'UE') && !b.knoten.some(k => k.id === 'FAT'), 'Feuerwehrperipherie: FIBS mit FAT, FBF, Prüfmelder; ÜG an der FIBS', fibs);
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
  const b0 = B.bildAusAnlage(a, [], {}); t(b0.knoten.filter(k => k.rolle === 'zentrale').length === 1 && b0.knoten[0].id === 'BMZ', 'ohne Import eine Zentrale'); }
console.log(`Blockschaltbild: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
