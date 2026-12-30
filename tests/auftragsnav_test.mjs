// Navigationsleiste links im Auftrag (Entwurf 2026-12-20-vorgangsnavigation-design.md) – reine Logik
import * as N from '../web/js/auftragsnav.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const NAMEN = { ueberblick: 'Angaben', anlage: 'Anlage', pruefung: 'Melder', bericht: 'Bericht', plaene: 'Pläne', notizen: 'Notizen', dokumente: 'Dokumente', schritte: 'Prüfschritte', maengel: 'Mängel', abschluss: 'Abschluss' };
const AB = { p1: { haupt: ['ueberblick', 'anlage', 'pruefung', 'bericht'], mehr: ['plaene', 'notizen'] }, e2: { haupt: ['bericht', 'dokumente'], mehr: ['notizen'] } };
const KE = [{ id: 'arbeiten', art: 'arbeiten', name: 'Arbeiten', stand: 'laeuft', vorgang: '' }, { id: 's1', art: 'ibn', name: 'Inbetriebnahme', stand: 'laeuft', vorgang: 'p1' },
  { id: 's2', art: 'abnahme', name: 'Begleitung Sachverständigenabnahme', stand: 'geplant', vorgang: 'e2' }, { id: 's3', art: 'wartung', name: 'Wartung', stand: 'geplant', vorgang: '' },
  { id: 'doku', art: 'doku', name: 'Dokumentation', stand: 'geplant', vorgang: '' }, { id: 'abschluss', art: 'abschluss', name: 'Abschluss', stand: 'geplant', vorgang: '' }];
const G = N.gruppen({ auId: 'a1', kette: KE, aktiv: 'phase-p1', abschnitt: 'pruefung', abschnitteVon: id => AB[id], namen: NAMEN, hatDoku: true });
t(G.map(g => g.key).join() === 'uebersicht,arbeiten,phase-p1,phase-e2,schritt-s3,dokumente,schritt-abschluss', 'Gruppen in der Reihenfolge der Kette, Auftrag zuerst', G.map(g => g.key));
t(G[0].name === 'Auftrag' && G[0].abschnitte.map(a => a.name).join() === 'Übersicht,Notizen,Anhänge,Pläne,Termine', 'Auftrag: Übersicht, Notizen, Anhänge, Pläne, Termine (Dokumente als eigener Schritt)', G[0].abschnitte);
t(G[1].abschnitte.map(a => a.k).join() === 'bericht,zeiten,material,aufgaben' && G[1].href === '#/auftrag/a1/bericht', 'Arbeiten: vier Abschnitte, Name öffnet Bericht', G[1]);
const p = G[2];
t(p.aktiv && p.stand === 'laeuft' && p.zeichen === '●' && p.href === '#/auftrag/a1/phase-p1' && p.liste === 'ph-abschnitte', 'geöffnete Phase: aktiv, Standzeichen, Ziel, Kennung der Abschnittsliste', p);
t(p.abschnitte.map(a => a.k).join() === 'ueberblick,anlage,pruefung,bericht,plaene,notizen' && p.abschnitte.filter(a => a.neben).map(a => a.k).join() === 'plaene,notizen', 'kein „Mehr“: Nebenabschnitte folgen und sind markiert', p.abschnitte);
t(p.abschnitte.find(a => a.aktiv)?.k === 'pruefung' && p.abschnitte[2].href === '#/auftrag/a1/phase-p1/pruefung', 'aktiver Abschnitt und Adresse', p.abschnitte[2]);
t(!G[3].aktiv && G[3].liste === '' && G[3].abschnitte.length === 3 && G[3].zeichen === '○', 'andere Phase: eigene Abschnitte, keine Kennung', G[3]);
t(G[4].abschnitte.length === 0 && G[4].href === '#/auftrag/a1/schritt-s3' && G[5].href === '#/auftrag/a1/dokumente' && G[6].href === '#/auftrag/a1/schritt-abschluss', 'Schritte ohne Vorgang: einzelne Einträge', G.slice(4).map(g => g.href));
t(N.gruppen({ auId: 'a1', kette: KE, aktiv: 'uebersicht', reiter: 'plaene', abschnitteVon: id => AB[id], namen: NAMEN }).find(g => g.key === 'uebersicht').abschnitte.map(a => a.k + (a.aktiv ? '*' : '')).join() === 'uebersicht,notizen,anhaenge,dokumente,plaene*,termine',
  'ohne Schritt „Dokumentation“: Dokumente unter Auftrag; aktiver Reiter markiert');
t(G[0].liste === '' && N.gruppen({ auId: 'a1', kette: KE, aktiv: 'arbeiten', reiter: 'zeiten', abschnitteVon: id => AB[id], namen: NAMEN })[1].liste === 'au-reiter', 'Kennung au-reiter nur an der geöffneten Gruppe Auftrag/Arbeiten');
// Reihenfolge zum Blättern: Abschnitte aller Gruppen, einzelne Schritte als ein Eintrag
const R = N.reihenfolge(G);
t(R[0] === '#/auftrag/a1' && R.includes('#/auftrag/a1/phase-e2/notizen') && R.at(-1) === '#/auftrag/a1/schritt-abschluss' && R.length === 5 + 4 + 6 + 3 + 3, 'Reihenfolge über alle Gruppen', R);
// Klappzustand: geöffnete Gruppe offen, sonst zu; Gemerktes gewinnt
t(N.offen(G[2], {}) && !N.offen(G[3], {}) && N.offen(G[3], { 'phase-e2': true }) && !N.offen(G[2], { 'phase-p1': false }), 'Klappzustand');
t(JSON.stringify(N.kopf(G)) === JSON.stringify({ gruppe: 'Inbetriebnahme', abschnitt: 'Melder', zeichen: '●', stand: 'laeuft' }), 'Kopfzeile am Handy: Gruppe › Abschnitt', N.kopf(G));
// Interner Auftrag mit einem Vorgang: Phase zuerst, dann Auftrag (Auftragsdaten, Notizen, Dokumente, Termine) und Arbeiten; kein Abschluss
const KI = [{ id: 'arbeiten', art: 'arbeiten', name: 'Arbeiten', stand: 'geplant', vorgang: '' }, { id: 'w1', art: 'wartung', name: 'Wartung', stand: 'laeuft', vorgang: 'w1' }, { id: 'abschluss', art: 'abschluss', name: 'Abschluss', stand: 'geplant', vorgang: '' }];
const GI = N.gruppen({ auId: 'i1', kette: KI, aktiv: 'phase-w1', abschnitt: 'schritte', abschnitteVon: () => ({ haupt: ['schritte', 'maengel', 'abschluss'], mehr: [] }), namen: NAMEN, einzel: true });
t(GI.map(g => g.key).join() === 'phase-w1,uebersicht,arbeiten' && GI[1].abschnitte.map(a => a.name).join() === 'Auftragsdaten,Notizen,Anhänge,Dokumente,Termine', 'einzel: Phase, Auftrag, Arbeiten', GI.map(g => [g.key, g.abschnitte.map(a => a.name)]));
// HTML
const H = N.html({ gruppen: G, merk: { 'phase-e2': true }, neu: true, auId: 'a1' });
t(H.includes('id="au-ablauf"') && H.includes('id="ph-abschnitte"') && H.includes('id="al-neu"') && (H.match(/aria-current="page"/g) || []).length === 1, 'HTML: Kennungen, genau ein aktueller Eintrag');
const HN = H.split('id="au-ablauf"')[1];
t((HN.match(/aria-expanded="true"/g) || []).length === 2 && (HN.match(/aria-expanded="false"/g) || []).length === 2, 'HTML: geöffnete und gemerkte Gruppe aufgeklappt, übrige mit Abschnitten zu');
t(!N.html({ gruppen: N.gruppen({ auId: 'x', kette: [{ id: 's', art: 'ibn', name: '<script>', stand: 'geplant', vorgang: 'v' }], abschnitteVon: () => ({ haupt: ['bericht'], mehr: [] }), namen: NAMEN }), auId: 'x' }).includes('<script>'), 'HTML maskiert Namen');
// Knopf am Handy (Rückmeldung 20.12.2026): die ganze Zeile ist ein Knopf, eigenes Symbol statt eines zweiten ☰ neben dem Hauptmenü
const HK = H.split('id="au-ablauf"')[0];
t(/<button[^>]*class="[^"]*an-auf[^"]*"[^>]*>[\s\S]*class="an-wo"[\s\S]*<\/button>/.test(HK) && !HK.includes('☰') && HK.includes('<svg') && /Inbetriebnahme<\/small> <b>Melder<\/b><\/span> <span class="an-mehr">Abschnitte/.test(HK) && HK.includes('data-stand="laeuft"'),
  'Handy: ganze Zeile ist der Knopf, Symbol statt ☰, sprechender Name, Stand für die Farbe', HK);
t(/data-reiter="notizen"[^>]*>Notizen <span class="nz-zahl">3</.test(N.html({ gruppen: N.gruppen({ auId: 'a1', kette: KE, aktiv: 'uebersicht', abschnitteVon: () => null, notizen: 3 }), auId: 'a1' })), 'Zahl am Punkt „Notizen“');
// Offene Punkte je Abschnitt (30.12.2026): „· 17 offen“, erledigt „✓“, sonst nichts
const OFF = { p1: { ueberblick: 0, pruefung: 17 } };
const GO = N.gruppen({ auId: 'a1', kette: KE, aktiv: 'phase-p1', abschnitt: 'pruefung', abschnitteVon: id => AB[id], namen: NAMEN, hatDoku: true, offenVon: (v, k) => OFF[v]?.[k] ?? null });
t(JSON.stringify(GO[2].abschnitte.map(a => a.offen)) === '[0,null,17,null,null,null]' && GO[3].abschnitte.every(a => a.offen === null) && GO[0].abschnitte.every(a => a.offen === null), 'offene Punkte je Abschnitt eines Vorgangs', GO[2].abschnitte);
const HO = N.html({ gruppen: GO, auId: 'a1' });
t(/data-abschnitt="pruefung"[^>]*>Melder<span class="stand"> · 17 offen<\/span><\/a>/.test(HO) && /data-abschnitt="ueberblick"[^>]*>Angaben<span class="stand"> ✓<\/span><\/a>/.test(HO) && /data-abschnitt="anlage"[^>]*>Anlage<\/a>/.test(HO), 'HTML: Zahl, Haken oder nichts', HO.slice(0, 200));
t(N.kopf(GO).abschnitt === 'Melder' && (HO.match(/class="stand"/g) || []).length === 2, 'Kopfzeile am Handy ohne Zahl');
t(N.standText(null) === '' && N.standText(undefined) === '' && N.standText(0) === ' ✓' && N.standText(3) === ' · 3 offen', 'standText');
// Abschnitt oben wählen (30.12.2026): ein Baustein für Prüfpunkte der Inbetriebnahme und Prüfschritte der Wartung
{ const M = [['kopf', 'Kopfdaten', 3], ['punkte', 'Prüfpunkte <1>', 0], ['melder', 'Melder', null]], W = i => N.abschnittWahl({ M, ix: i, basis: '#/pruefung/p1', id: 'p1', aktion: 'prSchritt', label: 'Prüfschritt', stand: { alle: 10, offen: 3 }, wort: 'erledigt' });
  const w = W(1);
  t(/<option value="kopf" >1\/3 Kopfdaten · 3 offen</.test(w) && /<option value="punkte" selected>2\/3 Prüfpunkte &lt;1&gt; ✓</.test(w) && />3\/3 Melder</.test(w), 'Auswahl nummeriert, mit offenen Punkten', w);
  t(/href="#\/pruefung\/p1\/kopf"[^>]*data-richtung="-1"[^>]*data-name="Kopfdaten"/.test(w) && /href="#\/pruefung\/p1\/melder"[^>]*data-richtung="1"/.test(w), 'Pfeile führen zum Nachbarn', w);
  t(!/data-richtung="-1"/.test(W(0)) && !/data-richtung="1"/.test(W(2)), 'an den Enden kein Pfeil');
  t(/7 von 10 erledigt/.test(w) && /max="10" value="7"/.test(w) && /data-c="prSchritt"/.test(w) && /aria-label="Prüfschritt"/.test(w), 'Fortschritt und Beschriftung', w); }
// Mehrere Anlagen (30.12.2026): die Anlage ist die obere Ebene, ihre Schritte stehen darunter
{ const AL = [{ id: 'b', name: 'BMA (4711)' }, { id: 'r', name: 'RWA <4712>' }, { id: 'x', name: 'Alt', fremd: true }, { id: 'l', name: 'Leer' }];
  const KM = [{ id: 'arb', art: 'arbeiten', name: 'Arbeiten', stand: 'laeuft', vorgang: '' }, { id: 's1', art: 'ibn', name: 'Inbetriebnahme', stand: 'fertig', vorgang: 'p1', anlage: 'b' }, { id: 's2', art: 'ibn', name: 'Inbetriebnahme 2', stand: 'laeuft', vorgang: 'e2', anlage: 'r' },
    { id: 'doku', art: 'doku', name: 'Dokumentation', stand: 'geplant', vorgang: '' }, { id: 's3', art: 'uebergabe', name: 'Übergabe', stand: 'geplant', vorgang: '', anlage: 'b' }, { id: 's4', art: 'stoerung', name: 'Störung', stand: 'geplant', vorgang: '', anlage: '' },
    { id: 's5', art: 'wartung', name: 'Wartung', stand: 'geplant', vorgang: '', anlage: 'x' }, { id: 'abschluss', art: 'abschluss', name: 'Abschluss', stand: 'geplant', vorgang: '' }];
  const mach = (o = {}) => N.gruppen({ auId: 'a1', kette: KM, aktiv: 'phase-e2', abschnitt: 'bericht', abschnitteVon: id => AB[id], namen: NAMEN, hatDoku: true, mitAnlagen: true, anlagen: AL, ...o }), M = mach();
  t(M.map(g => g.key).join() === 'uebersicht,arbeiten,schritt-s4,phase-p1,schritt-s3,phase-e2,schritt-s5,dokumente,schritt-abschluss', 'erst der ganze Auftrag, dann je Anlage ihre Schritte, zuletzt Dokumentation und Abschluss', M.map(g => g.key));
  const B = N.bloecke(M, AL);
  t(B.map(b => (b.anlage?.id || '-') + b.gruppen.length).join() === '-3,b2,r1,x1,l0,-2', 'Blöcke in der Reihenfolge der Anlagen, auch ohne Schritt', B.map(b => [b.anlage?.id, b.gruppen.length]));
  t(B[1].fertig === 1 && B[1].alle === 2 && B[2].fertig === 0, 'Zähler fertiger Schritte je Anlage', B[1]);
  { const X = N.bloecke(mach({ kette: KM.map(s => s.id === 's3' ? { ...s, abgebrochen: true } : s) }), AL)[1]; t(X.alle === 1 && X.fertig === 1 && X.gruppen.length === 2, 'abgebrochener Schritt sichtbar, zählt aber nicht', X); }
  t(!N.blockOffen(B[1], {}, 4) && N.blockOffen({ ...B[1], gruppen: [{ stand: 'pausiert' }] }, {}, 4) && N.blockOffen(B[2], {}, 4) && N.blockOffen(B[1], {}, 3) && !N.blockOffen(B[2], { 'anl-r': false }, 4), 'bis drei Anlagen offen, sonst nur die geöffnete; Gemerktes gewinnt');
  t(N.kopf(M).ort === 'RWA <4712>', 'Kopfzeile nennt die Anlage', N.kopf(M));
  const h = N.html({ gruppen: M, anlagen: AL, neu: true, auId: 'a1' }), n = h.split('id="au-ablauf"')[1];
  t((n.match(/class="an-anlage/g) || []).length === 4 && n.includes('RWA &lt;4712&gt;') && !n.includes('RWA <4712>') && h.split('id="au-ablauf"')[0].includes('RWA &lt;4712&gt;'), 'HTML: ein Block je Anlage, Namen maskiert, Handyzeile mit Anlage');
  t((n.match(/data-a="auVorgang"[^>]*data-anlage="/g) || []).length === 3 && !/data-anlage="x"[^>]*data-a="auVorgang"|data-a="auVorgang"[^>]*data-anlage="x"/.test(n), '„＋“ je Anlage, nicht bei fremder', n.match(/data-a="auVorgang"[^>]*>/g));
  t(n.includes('nicht im Auftrag') && n.includes('Noch kein Schritt') && n.includes('1 von 2 fertig'), 'Zusätze: fremd, leer, Zähler zum Vorlesen');
  const E = [AL[0]]; t(!N.html({ gruppen: mach({ anlagen: E }), anlagen: E, auId: 'a1' }).includes('an-anlage') && mach({ anlagen: E }).map(g => g.key).join() === N.gruppen({ auId: 'a1', kette: KM, aktiv: 'phase-e2', abschnitteVon: id => AB[id], namen: NAMEN, hatDoku: true }).map(g => g.key).join(), 'eine Anlage: keine Blöcke, Reihenfolge der Kette');
  t(N.reihenfolge(M).indexOf('#/auftrag/a1/schritt-s3') < N.reihenfolge(M).indexOf('#/auftrag/a1/phase-e2/bericht'), 'Blättern folgt der Leiste'); }
console.log(`auftragsnav: ${ok} ok, ${nok} Fehler`); if (nok) process.exit(1);
