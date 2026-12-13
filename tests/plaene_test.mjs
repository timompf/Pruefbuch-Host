// Marker auf Plänen (Spec 3, C2). Aufruf: node tests/plaene_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const P = await import(pathToFileURL(BASIS + '/web/js/plaene.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const wirft = f => { try { f(); return false; } catch (e) { return true; } };
t(P.ZUSATZ.some(z => z[0] === 'zb') && P.ZUSATZ.some(z => z[0] === 'zd') && !P.ZUSATZ.some(z => z[0] === 'db') && P.zusatzName('db') === 'ZB Zwischenboden', 'ZUSATZ mit zd und zb; db (Doppelboden) seit der Liste vom 12.12.2026 nicht mehr wählbar, aber lesbar');
t(wirft(() => P.markerBilden({ plan: 'p', seite: 1, x: 0.5, y: 0.5, ebene: 'melder' })), 'Melder-Marker ohne Meldertyp wirft');
t(wirft(() => P.markerBilden({ plan: 'p', seite: 1, x: 1.2, y: 0.5, ebene: 'notiz' })), 'x außerhalb 0…1 wirft');
t(wirft(() => P.markerBilden({ plan: 'p', seite: 1, x: 0.2, y: 0.5, ebene: 'quatsch' })), 'unbekannte Ebene wirft');
const m1 = P.markerBilden({ plan: 'p', seite: 1, x: 0.25, y: 0.5, ebene: 'melder', ref: '3/12', typ: 'ORM', zusatz: 'zd', von: 'Tom' });
const m2 = P.markerBilden({ plan: 'p', seite: 1, x: 0.75, y: 0.5, ebene: 'melder', ref: '3/13', typ: 'ORM', von: 'Ada' });
const m3 = P.markerBilden({ plan: 'p', seite: 1, x: 0.5, y: 0.1, ebene: 'notiz', notiz: 'Zugang über Keller', von: 'Tom' });
t(m1.darstellung === 'symbol' && m1.ref === '3/12' && m1.zusatz === 'zd', 'Marker gebildet', m1);
const M = [m1, m2, m3], gepr = new Set(['3/12']);
t(P.markerFilter(M, { nurUngeprueft: true }, gepr).every(m => m.ref !== '3/12'), 'nur ungeprüfte blendet geprüfte aus');
t(P.markerFilter(M, { eigeneAus: true }, gepr).length === 0, '„Meine Marker aus“ liefert []');
t(P.markerFilter(M, { mg: 3 }, gepr).length === 2, 'Filter Meldegruppe');
t(P.markerFuerMelder(M, '3/12') === m1 && !P.markerFuerMelder(M, '9/9'), 'markerFuerMelder');
const v = P.verschieben(m1, 0.3, 0.6); t(v.x === 0.3 && v.y === 0.6 && m1.x === 0.25, 'Verschieben ändert den Standort (rein)');
t(P.symbolFuer('ORM').includes('<') && P.symbolFuer('DKM') !== P.symbolFuer('ORM'), 'Symbole je Meldertyp');
// 1.9.0 (Spec B8): frei angelegte Ebenen je Plan (Feld eb_<id>), Arten, Formen
t(Object.keys(P.EBENENARTEN).join() === 'melder,messpunkt,notiz,aufgabe,mangel,datei,frei', 'Ebenenarten', Object.keys(P.EBENENARTEN));
const alt = { id: 'pl1', ebenen: ['melder', 'messpunkt', 'notiz'] };
t(P.ebenenVon(alt).map(e => `${e.id}:${e.art}`).join() === 'melder:melder,messpunkt:messpunkt,notiz:notiz', 'alter Plan: die drei festen Ebenen als Ebenen ihrer Art', P.ebenenVon(alt));
const f = P.ebeneBilden({ name: '  Kabelwege Montage ', art: 'frei', vorgang: 'e1' }, 'k1');
t(JSON.stringify(Object.keys(f)) === '["eb_k1"]' && f.eb_k1.name === 'Kabelwege Montage' && f.eb_k1.art === 'frei' && f.eb_k1.vorgang === 'e1' && /^#[0-9a-f]{6}$/.test(f.eb_k1.farbe), 'Ebene bilden (Feld je Ebene)', f);
t(wirft(() => P.ebeneBilden({ name: '', art: 'frei' }, 'x')) && wirft(() => P.ebeneBilden({ name: 'x', art: 'quatsch' }, 'x')) && wirft(() => P.ebeneBilden({ name: 'x', art: 'frei', farbe: 'rot' }, 'x')), 'Ebene: Name, Art, Farbe geprüft');
const pl = { id: 'pl2', ...f, ...P.ebeneBilden({ name: 'Mängel', art: 'mangel' }, 'k2'), eb_notiz: { weg: true } };
t(P.ebenenVon(pl).map(e => e.id).join() === 'melder,messpunkt,k1,k2', 'eigene Ebenen nach den festen, gelöschte feste fehlt', P.ebenenVon(pl).map(e => e.id));
t(P.ebenenVon(pl, 'e2').map(e => e.id).join() === 'melder,messpunkt,k2' && P.ebenenVon(pl, 'e1').map(e => e.id).join() === 'melder,messpunkt,k1,k2', 'Ebenen einer Phase: ohne Phase plus diese Phase');
t(P.artVon(pl, 'k2') === 'mangel' && P.artVon(pl, 'melder') === 'melder' && P.artVon(pl, 'xx') === '', 'Art einer Ebene');
const mm = P.markerBilden({ plan: 'pl2', seite: 1, x: 0.4, y: 0.4, ebene: 'k2', ref: 'M1' }, 'mangel');
t(mm.ebene === 'k2' && mm.art === 'mangel' && mm.ref === 'M1' && mm.form === 'punkt', 'Marker einer eigenen Ebene', mm);
t(wirft(() => P.markerBilden({ plan: 'pl2', seite: 1, x: 0.4, y: 0.4, ebene: 'k2' }, 'mangel')) && wirft(() => P.markerBilden({ plan: 'pl2', seite: 1, x: 0.4, y: 0.4, ebene: 'k1' }, 'frei')), 'Mangel-, Aufgaben-, Dateimarker brauchen den Bezug; freie Markierung Text');
const lin = P.markerBilden({ plan: 'pl2', seite: 1, x: 0.1, y: 0.1, ebene: 'k1', notiz: 'Trasse', form: 'linie', pkt: [[0.1, 0.1], [0.5, 0.2]] }, 'frei');
t(lin.form === 'linie' && lin.pkt.length === 2 && wirft(() => P.markerBilden({ plan: 'p', seite: 1, x: 0.1, y: 0.1, ebene: 'k1', notiz: 'x', form: 'linie', pkt: [[2, 0]] }, 'frei')), 'Linien vorgesehen (Koordinatenliste, geprüft)');
t(P.gezeichnet(lin) === false && P.gezeichnet(mm) === true && P.gezeichnet({ form: 'kreis' }) === false, 'nur Punkte werden gezeichnet, unbekannte Formen ohne Fehler übergangen');
t(P.markerFilter([mm, m3], { aus: new Set(['k2']) }).length === 1, 'Ebene ausblenden');
t(P.markerFuerMelder([{ ...m1, ebene: 'eigeneMelder', art: 'melder' }], '3/12'), 'Melder-Marker einer eigenen Melderebene wird gefunden');
{ const E = P.ebenenVon({ eb_x: { name: 'Fremd', art: 'melder', farbe: 'red;background:url(x)' }, eb_y: { name: 'Gut', art: 'melder', farbe: '#AABBCC' } });
  t(E.find(e => e.id === 'x').farbe === P.FARBE.melder && E.find(e => e.id === 'y').farbe === '#AABBCC', 'Ebenenfarbe beim Anzeigen geprüft: nur #rrggbb, sonst Standardfarbe (Nacharbeit 1.9.0)', E.map(e => e.farbe)); }
// Symbolliste nach den Kürzeln der BHE-Zeichensymbole (eigene Darstellung, Wunsch 11.12.2026)
{ const K = P.BHE.map(x => x[0]);
  t(K.length >= 40 && new Set(K).size === K.length, 'BHE-Kürzel eindeutig, mindestens 40', K.length);
  t(['WMM', 'WMD', 'RMO', 'OT', 'ASR', 'NAM', 'BMZ', 'FBF', 'FAT', 'FSD', 'FSE', 'ÜG', 'SA', 'SO', 'ISM', 'RL'].every(k => K.includes(k)), 'BMA-Kürzel vorhanden');
  t(P.BHE.every(x => x[1] && P.BHE_GRUPPEN[x[2]]), 'jedes Symbol mit Bezeichnung und Gruppe');
  t(P.BHE.every(x => P.BHE_SVG[x[0]] && P.symbolFuer(x[0]) === P.BHE_SVG[x[0]]), 'jedes BHE-Kürzel hat ein nachgezeichnetes Symbol (Wunsch 11.12.2026)', P.BHE.filter(x => !P.BHE_SVG[x[0]]).map(x => x[0]));
  t(P.symbolFuer('WMD') !== P.symbolFuer('WMM') && P.symbolFuer('RMO').includes('<path') && !P.symbolFuer('RMO').includes('>RMO<') && P.symbolFuer('BMZ').includes('>BMZ<'), 'Symbole nach BHE statt Kürzel-Grundform; Zentralen als beschrifteter Kasten');
  t(P.symbolFuer('ORM') === P.BHE_SVG.RMO && P.symbolFuer('DKM') === P.BHE_SVG.NAM && P.symbolFuer('TM') === P.SYMBOLE.TM && P.bheKuerzel('TMM') === 'WMM', 'Meldertypen zeigen das BHE-Symbol ihres Kürzels; TM (technischer Melder) bleibt eigen');
  t(Object.values(P.BHE_SVG).every(v => !/<script|on\w+=|href/i.test(v)), 'Symbole ohne Skript oder Verweise');
  t(P.symbolFuer('XYZ') === P.SYMBOLE._ && !P.symbolFuer('<b>').includes('<b>'), 'unbekannt: Fragezeichen, kein HTML aus dem Kürzel'); }
// Plan-Editor: Voreinstellungen, MG/Nr. getrennt, Hochzählen, Beschriftung, Ebenen löschen (Wunsch 11.12.2026)
t(P.meldeRef('3', '12') === '3/12' && P.meldeRef(' 03 ', '7') === '3/7' && P.meldeRef('', '') === '', 'MG und Nr. getrennt → Schlüssel 3/12');
t(wirft(() => P.meldeRef('3', '')) && wirft(() => P.meldeRef('', '5')) && wirft(() => P.meldeRef('x', '1')) && wirft(() => P.meldeRef('0', '1')), 'MG ohne Nr., Nr. ohne MG, Text oder 0 → Fehler');
t(JSON.stringify(P.meldeTeile('3/12')) === '{"mg":"3","nr":"12"}' && JSON.stringify(P.meldeTeile('')) === '{"mg":"","nr":""}', 'Schlüssel → MG und Nr.');
t(JSON.stringify(P.weiterzaehlen({ mg: '3', nr: '12' }, 'nr')) === '{"mg":"3","nr":"13"}' && JSON.stringify(P.weiterzaehlen({ mg: '3', nr: '12' }, 'mg')) === '{"mg":"4","nr":"12"}'
  && JSON.stringify(P.weiterzaehlen({ mg: '3', nr: '12' }, 'aus')) === '{"mg":"3","nr":"12"}' && JSON.stringify(P.weiterzaehlen({ mg: '', nr: '' }, 'nr')) === '{"mg":"","nr":""}', 'Hochzählen: Nr. oder MG, aus, leer bleibt leer');
{ const b = P.beschriftung({ art: 'melder', ref: '3/12', notiz: 'Melder hinter der Lüftungsklappe im Technikraum, Leiter nötig' }, 'alles', 20);
  t(b.zeilen[0] === '3/12' && b.zeilen[1].length <= 20 && b.zeilen[1].endsWith('…') && b.gekuerzt, 'Beschriftung: MG/Nr. und gekürzte Notiz', b);
  const c = P.beschriftung({ art: 'melder', ref: '3/12', notiz: 'kurz' }, 'nr'); t(c.zeilen.length === 1 && c.zeilen[0] === '3/12' && !c.gekuerzt, 'Beschriftung nur MG/Nr.', c);
  t(P.beschriftung({ art: 'melder', ref: '3/12' }, 'aus').zeilen.length === 0 && P.beschriftung({ art: 'notiz', notiz: 'Zugang Keller' }, 'alles').zeilen[0] === 'Zugang Keller', 'Beschriftung aus; Notizmarker zeigt die Notiz'); }
{ const pl = { id: 'p', eb_e1: { name: 'Leitungen', art: 'frei', farbe: '#000000' } };
  t(JSON.stringify(P.ebeneLoeschen(pl, 'e1')) === '{"eb_e1":{"name":"Leitungen","art":"frei","farbe":"#000000","weg":true}}', 'eigene Ebene löschen: Feld mit weg');
  const z = P.ebeneLoeschen(pl, 'notiz'); t(z.eb_notiz?.weg === true && !P.ebenenVon({ ...pl, ...z }).some(e => e.id === 'notiz'), 'feste Ebene (Notizen) löschbar');
  t(wirft(() => P.ebeneLoeschen(pl, 'gibtsnicht')), 'unbekannte Ebene löschen wirft'); }
// Adresse/SN am Marker (Wunsch 11.12.2026): frei, höchstens 6 Zeichen, nicht eindeutig (nur Hinweis)
t(P.adrPruefen(' A12-3 ') === 'A12-3' && P.adrPruefen('') === '' && P.adrPruefen(null) === '', 'Adresse/SN getrimmt, leer erlaubt');
t(wirft(() => P.adrPruefen('1234567')) && wirft(() => P.adrPruefen('<b>')), 'mehr als 6 Zeichen oder Sonderzeichen wie < → Fehler');
t(P.markerBilden({ plan: 'p', seite: 1, x: 0.1, y: 0.1, ebene: 'melder', typ: 'ORM', adr: '17' }).adr === '17' && wirft(() => P.markerBilden({ plan: 'p', seite: 1, x: 0.1, y: 0.1, ebene: 'melder', typ: 'ORM', adr: '1234567' })), 'markerBilden übernimmt und prüft adr');
{ const D = P.doppelteAdr([{ id: 'a', adr: '17' }, { id: 'b', adr: ' 17' }, { id: 'c', adr: 'x1' }, { id: 'd', adr: 'X1' }, { id: 'e', adr: '5' }, { id: 'f' }]);
  t(D.has('17') && D.has('x1') && !D.has('5') && D.size === 2, 'doppelte Adressen/SN erkannt (Groß/Klein egal)', [...D]); }
{ const b = P.beschriftung({ art: 'melder', ref: '3/12', adr: '17' }, 'nr', 24, { adr: true }); t(b.adr === '17' && b.zeilen[0] === '3/12', 'Beschriftung mit Adresse/SN', b);
  t(!P.beschriftung({ art: 'melder', ref: '3/12', adr: '17' }, 'nr', 24, { adr: false }).adr && P.beschriftung({ art: 'melder', adr: '9' }, 'aus', 24, { adr: true }).adr === '9', 'Adresse/SN getrennt schaltbar'); }
// Weitere BHE-Symbole frei wählbar (Wunsch 11.12.2026, 21:30): Abgesetztes Bedienfeld, Anzeigetableau, Zubehör, RWA
{ const K = Object.fromEntries(P.BHE.map(x => [x[0], x]));
  t(K.ABF?.[1] === 'Abgesetztes Bedienfeld' && K.AT?.[1] === 'Anzeigetableau' && ['ÜSE', 'EV', 'NG', 'RE', 'L', 'RWA', 'ET', 'BSK', 'ZKZ', 'ÜMZ', 'WB', 'EX'].every(k => K[k] && P.BHE_SVG[k]) && P.BHE.length >= 73, 'weitere BHE-Symbole (ABF, AT, Zubehör, RWA …) in der Liste', P.BHE.length);
  t((P.BHE_SVG.ABF.match(/<circle/g) || []).length === 2 && (P.BHE_SVG.ABF.match(/<rect[^>]*fill="currentColor"/g) || []).length === 2 && (P.BHE_SVG.AT.match(/<circle/g) || []).length === 2 && !/fill="currentColor"/.test(P.BHE_SVG.AT.replace(/<path[^>]*>/g, '')), 'ABF: zwei Leuchten und zwei Tasten, AT: zwei Leuchten');
  t(P.BHE_KASTEN.has('FAT') && P.BHE_KASTEN.has('RWA') && !P.BHE_KASTEN.has('ABF') && !F_KOLLISION(), 'Kasten-Symbole gekennzeichnet; neue Kürzel kollidieren nicht mit Meldertypen');
  function F_KOLLISION() { return ['ORM', 'O/T', 'T', 'TMM', 'TDM', 'DKM', 'RAS', 'LRM', 'FM', 'TM', 'ION', 'LWM'].some(m => ['ABF', 'AT', 'ÜSE', 'EV', 'NG', 'RE', 'L', 'LK', 'RWA', 'ET', 'LT', 'M=', 'M~', 'BSK', 'ZKZ', 'ÜMZ', 'WB', 'EX'].includes(m)); } }
console.log(`Pläne: ${ok} bestanden, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
