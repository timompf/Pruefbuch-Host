// Checklisten Unterweisung/Übergabe 1.9.0 (Spec B10). Aufruf: node tests/checklisten_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const C = await import(pathToFileURL(BASIS + '/web/js/checklisten.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const wirft = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const U = C.VORGABE.unterweisung.bma, Ue = C.VORGABE.uebergabe.bma;
t(U.length === 11 && Ue.length === 6, 'Vorgabe BMA: 11 Gruppen Unterweisung, 6 Gruppen Übergabe (Tabelle Z)', [U.length, Ue.length]);
const alle = [...Object.values(C.VORGABE.unterweisung), ...Object.values(C.VORGABE.uebergabe)].flat().flatMap(g => g.punkte);
t(alle.every(p => ['P', 'P-TAB', 'E'].includes(p.kat) && p.text && /^[a-z0-9_]{1,30}$/.test(p.id)), 'jeder Punkt mit Kategorie, Text, Kennung');
t(new Set(alle.map(p => p.id)).size === alle.length, 'Kennungen eindeutig');
t(!alle.some(p => /2 Wochen|zwei Wochen/i.test(p.text)), 'keine Pflicht „Übergabe binnen 2 Wochen“');
t(['saa', 'ema', 'rwa', 'sibe', 'fsa', 'sonst'].every(k => C.VORGABE.unterweisung[k]?.length && C.VORGABE.uebergabe[k]?.length), 'Vorgaben für alle Anlagenarten');
t(C.anlagenart({ typ: 'BMA' }) === 'bma' && C.anlagenart({ typ: 'SAA' }) === 'saa' && C.anlagenart({ typ: 'SIBE' }) === 'sibe' && C.anlagenart({ typ: 'FSA' }) === 'fsa' && C.anlagenart({ typ: 'Video' }) === 'sonst', 'Anlagenart aus dem Typ');
// Stand einer Phase: P vorangekreuzt, Felder ck_<id> überschreiben
const pP = U[0].punkte.find(p => p.kat === 'P'), pE = U.flatMap(g => g.punkte).find(p => p.kat === 'E');
let S = C.checklisteStand({}, U);
t(S[0].punkte.find(p => p.id === pP.id).an === true && S.flatMap(g => g.punkte).find(p => p.id === pE.id).an === false, 'Vorbelegung: P an, E aus');
t(wirft(() => C.abwahlPruefen(pP, ''), /Begründung/) && !wirft(() => C.abwahlPruefen(pP, 'nicht vorhanden'), /./) && !wirft(() => C.abwahlPruefen(pE, ''), /./), 'P abwählen nur mit Begründung');
const f1 = C.punktFeld(pP.id, { an: false, grund: 'keine FBF vorhanden' }), f2 = C.punktFeld(pE.id, { an: true });
t(Object.keys(f1)[0] === 'ck_' + pP.id && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(Object.keys(f1)[0]), 'Feld je Punkt', f1);
const fr = C.freierPunkt('Schlüsseltresor zeigen', U[4].gruppe, 'abc123');
t(Object.keys(fr)[0] === 'ck_fabc123' && fr.ck_fabc123.frei && fr.ck_fabc123.an && fr.ck_fabc123.gruppe === U[4].gruppe, 'freier Punkt', fr);
const v = { ...f1, ...f2, ...fr, ...C.freierPunkt('ohne Gruppe', '', 'x2') };
S = C.checklisteStand(v, U);
t(S.flatMap(g => g.punkte).find(p => p.id === pP.id).an === false && S.flatMap(g => g.punkte).find(p => p.id === pP.id).grund === 'keine FBF vorhanden' && S.flatMap(g => g.punkte).find(p => p.id === pE.id).an === true, 'Stand aus den Feldern');
t(S[4].punkte.at(-1).text === 'Schlüsseltresor zeigen' && S.at(-1).gruppe === 'Weitere Punkte' && S.at(-1).punkte[0].text === 'ohne Gruppe', 'freie Punkte in ihrer Gruppe bzw. „Weitere Punkte“');
t(C.checklisteStand({ ...v, ck_fabc123: null }, U)[4].punkte.every(p => p.id !== 'fabc123'), 'gelöschter freier Punkt (null) fehlt');
// Dokument: nur angehakte, nach Gruppe
const D = C.fuerDokument(S);
t(D.every(g => g.punkte.length) && !D.flatMap(g => g.punkte).includes(pP.text) && D.flatMap(g => g.punkte).includes(pE.text) && D.flatMap(g => g.punkte).includes('Schlüsseltresor zeigen'), 'Dokument nur mit angehakten Punkten');
// Festschreiben beim Abschluss: Text bleibt, auch wenn die Vorgabe sich ändert
const fest = C.festschreiben(v, U);
t(fest['ck_' + pE.id].text === pE.text && fest['ck_' + pE.id].an === true && fest['ck_' + pP.id].an === false, 'Abschluss schreibt Text und Haken fest');
const U2 = JSON.parse(JSON.stringify(U)); U2.flatMap(g => g.punkte).find(p => p.id === pE.id).text = 'geänderter Text';
t(C.checklisteStand({ ...v, ...fest }, U2).flatMap(g => g.punkte).find(p => p.id === pE.id).text === pE.text, 'abgeschlossene Phase: festgeschriebener Text gilt');
t(C.checklisteStand(v, U2).flatMap(g => g.punkte).find(p => p.id === pE.id).text === 'geänderter Text', 'offene Phase: geänderte Vorgabe wirkt');
// Vorgabe als Liste bearbeiten (Einstellungen › Checklisten & TAB, 29.12.2026; vorher als Text)
const zur = C.listePruefen([{ gruppe: ' Gruppe A ', punkte: [{ id: 'a1', kat: 'P', text: ' Punkt\n eins ', norm: ' DIN 14675-1 ' }, { id: 'a2', kat: 'E', text: '  ' }, { id: 'a3', kat: 'E', text: 'Punkt zwei', norm: '', eingabe: 't', alt: ['x'] }] }, { gruppe: '', punkte: [] }, { gruppe: 'Gruppe B', punkte: [{ id: 'b1', kat: 'P-TAB', text: 'Punkt drei' }] }]);
t(JSON.stringify(zur) === JSON.stringify([{ gruppe: 'Gruppe A', punkte: [{ id: 'a1', kat: 'P', text: 'Punkt eins', norm: 'DIN 14675-1' }, { id: 'a3', kat: 'E', text: 'Punkt zwei', eingabe: 't', alt: ['x'] }] }, { gruppe: 'Gruppe B', punkte: [{ id: 'b1', kat: 'P-TAB', text: 'Punkt drei' }] }]), 'Speichern: gesäubert, Leeres weg, Kennung, Eingabefeld und frühere Kennungen bleiben', zur);
t(wirft(() => C.listePruefen([{ gruppe: 'A', punkte: [] }]), /leer/) && wirft(() => C.listePruefen([{ gruppe: ' ', punkte: [{ id: 'x', kat: 'E', text: 'y' }] }]), /Namen/) && wirft(() => C.listePruefen([zur[0], zur[0]]), /zweimal/), 'Eingabe geprüft: leer, Gruppe ohne Namen, doppelte Gruppe');
{ const L = [{ gruppe: 'A', punkte: [{ id: '1' }, { id: '2' }] }, { gruppe: 'B', punkte: [{ id: '3' }] }], st = () => L.map(g => g.punkte.map(p => p.id).join('')).join('|');
  t(C.punktSchieben(L, 0, 0, 1).join() === '0,1' && st() === '21|3', 'Punkt in der Gruppe nach unten', st());
  t(C.punktSchieben(L, 0, 1, 1).join() === '1,0' && st() === '2|13', 'am Ende: Anfang der nächsten Gruppe', st());
  t(C.punktSchieben(L, 1, 0, -1).join() === '0,1' && st() === '21|3', 'am Anfang: Ende der vorigen Gruppe', st());
  t(C.punktSchieben(L, 0, 0, -1) === null && C.punktSchieben(L, 1, 0, 1) === null && st() === '21|3', 'ganz am Rand bleibt alles stehen', st()); }
{ const N = Array.from({ length: 50 }, () => C.neuerPunkt('gleicher Text', 'E').id); t(new Set(N).size === 50 && N.every(x => /^e[a-z0-9]{1,36}$/.test(x)), 'neue Punkte: eindeutige, feldtaugliche Kennung', N[0]);
  t(C.checklisteStand({ [`ck_${N[0]}`]: { an: true } }, [{ gruppe: 'A', punkte: [{ id: N[0], kat: 'E', text: 'umformuliert' }] }])[0].punkte[0].an === true, 'umformulierter Punkt behält den Haken'); }
t(C.vorgabeFuer('unterweisung', 'bma', {}) === C.VORGABE.unterweisung.bma && C.vorgabeFuer('unterweisung', 'bma', { unterweisung: { bma: zur } }) === zur, 'eigene Vorgabe ersetzt die mitgelieferte');
// Abschlussprüfung C1: festgeschriebene Phase hängt nicht mehr an der Vorgabe; Speichern der Vorgabe behält die Kennungen
{ const v0 = { ...C.punktFeld(pP.id, { an: false, grund: 'x' }), ...C.punktFeld(pE.id, { an: true }) };
  const fest0 = { ...v0, ...C.festschreiben(v0, U) };
  t(fest0.ckfest === true, 'Festschreiben setzt ckfest');
  const neu = [{ gruppe: 'Ganz andere Gruppe', punkte: [C.neuerPunkt('Neuer Pflichtpunkt', 'P')] }];
  const S2 = C.checklisteStand(fest0, neu), P2 = S2.flatMap(g => g.punkte);
  t(P2.find(p => p.text === pP.text)?.an === false && P2.find(p => p.text === pE.text)?.an === true && !P2.some(p => p.text === 'Neuer Pflichtpunkt'), 'festgeschriebene Phase: Stand nur aus den Feldern, neue Vorgabe wirkt nicht', P2.map(p => [p.text, p.an]));
  t(S2[0].gruppe === U[0].gruppe, 'Gruppen in der festgeschriebenen Reihenfolge', S2.map(g => g.gruppe));
  t(JSON.stringify(C.festschreiben(fest0, neu)) === JSON.stringify(Object.fromEntries(Object.entries(fest0).filter(([k]) => k.startsWith('ck')))), 'erneutes Festschreiben (Revision) ändert nichts');
  const wieder = C.listePruefen(U);
  t(wieder.flatMap(g => g.punkte).map(p => p.id).join() === U.flatMap(g => g.punkte).map(p => p.id).join(), 'Vorgabe unverändert gespeichert: Kennungen bleiben', wieder[0].punkte.map(p => p.id)); }

// TAB-Profile (Spec 2026-12-11, A2) und Zugehörigkeit der Punkte (Tabelle Z)
{ const fs = await import('fs'); const P = JSON.parse(fs.readFileSync(BASIS + '/web/tab.json', 'utf8')); const pr = id => P.profile.find(x => x.id === id);
  const ids = L => L.flatMap(g => g.punkte).map(p => p.id), pt = (L, id) => L.flatMap(g => g.punkte).find(p => p.id === id), grOf = (L, id) => L.find(g => g.punkte.some(p => p.id === id))?.gruppe;
  const R = C.mitTab(Ue, 'uebergabe', pr('hannover-stadt'));
  t(pt(R, 't_hs_13')?.kat === 'P-TAB' && grOf(R, 't_hs_13') === 'Dokumentation' && pt(R, 't_hs_13').tab === 'Stadt Hannover 01/2026', 'TAB-Punkt in seiner Gruppe, P-TAB, mit Profilname', pt(R, 't_hs_13'));
  t(ids(Ue).length + 1 === ids(R).length && ids(Ue).every(i => ids(R).includes(i)), 'Grundliste bleibt vollständig');
  t(pt(C.mitTab(U, 'unterweisung', pr('hannover-stadt')), 'u_fw_laufkarten').text.includes('A3'), 'ersetzt: Text des allgemeinen Punkts angepasst');
  t(pt(U, 'u_fw_laufkarten').text.includes('A3') === false, 'mitTab ändert die Vorgabe selbst nicht');
  const mitFrei = [...Ue, { gruppe: 'Weitere Punkte', punkte: [] }];
  const W = C.mitTab(mitFrei, 'uebergabe', { id: 'x', name: 'X', punkte: { uebergabe: [['Ganz neu', 't_x_01', 'Neuer Punkt']] } });
  t(W.at(-1).gruppe === 'Weitere Punkte' && W.at(-2).gruppe === 'Ganz neu', 'unbekannte Gruppe: neu vor „Weitere Punkte“', W.map(g => g.gruppe));
  t(JSON.stringify(C.mitTab(Ue, 'uebergabe', null)) === JSON.stringify(Ue) && JSON.stringify(C.mitTab(Ue, 'uebergabe', pr('keine'))) === JSON.stringify(Ue), 'ohne Profil bzw. „keine“: Grundliste unverändert');
  const an = (L, o, id) => pt(C.checklisteStand({}, L, o), id).an;
  t(an(R, { tabAktiv: true }, 't_hs_13') === true && an(R, { tabAktiv: true }, 'ue_doku_laufkarten') === true, 'TAB aktiv: P-TAB vorangekreuzt');
  t(an(R, {}, 'ue_doku_laufkarten') === false && an(R, { tabAktiv: false }, 'ue_doku_laufkarten') === false, 'ohne TAB: P-TAB nicht vorangekreuzt (wie bisher)');
  t(pt(C.checklisteStand({}, R, { tabAktiv: true }), 't_hs_13').tab === 'Stadt Hannover 01/2026', 'Stand trägt Profilname und Stand');
  const F1 = C.festschreiben({}, R, pr('hannover-stadt'), { tabAktiv: true });
  t(JSON.stringify(F1.cktab) === JSON.stringify({ id: 'hannover-stadt', name: 'Stadt Hannover', stand: '01/2026' }) && F1.ck_t_hs_13?.an === true, 'Festschreiben: cktab und TAB-Punkt', F1.cktab);
  t(!('cktab' in C.festschreiben({}, Ue, pr('keine'))), 'Profil „keine“: kein cktab');
  const fest = C.checklisteStand({ ...F1 }, []);
  t(!ids(fest).includes('tab') && !ids(fest).includes('ktab') && ids(fest).includes('t_hs_13'), 'festgeschriebener Stand: cktab ist kein Punkt, TAB-Punkt bleibt');
  t(JSON.stringify(C.festschreiben(F1, Ue, pr('peine'))) === JSON.stringify(Object.fromEntries(Object.entries(F1).filter(([k]) => k.startsWith('ck')))), 'festgeschrieben: späterer Profilwechsel ändert nichts');
  t(wirft(() => C.abwahlPruefen({ kat: 'P-TAB' }, '', true), /Begründung/) && !wirft(() => C.abwahlPruefen({ kat: 'P-TAB' }, '', false), /./), 'Abwahl P-TAB: Begründung nur bei geltender TAB');
  // Tabelle Z
  for (const x of ['ue_konzept', 'ue_ibn', 'ue_funktion', 'ue_schall', 'ue_abnahme_sv', 'ue_aufschaltung', 'ue_probealarm', 'ue_fsd']) t(!ids(Ue).includes(x), 'Tabelle Z: nicht mehr in der Übergabe: ' + x);
  t(pt(Ue, 'ue_doku_betriebsbuch')?.kat === 'P' && pt(Ue, 'ue_doku_betriebsbuch').norm === 'DIN VDE 0833-1, 5.4' && /Übergabe und Einweisung eingetragen/.test(pt(Ue, 'ue_doku_betriebsbuch').text), 'Betriebsbuch übergeben (DIN VDE 0833-1, 5.4)', pt(Ue, 'ue_doku_betriebsbuch'));
  t(pt(Ue, 'ue_aushang')?.kat === 'P-TAB', 'Aushang an der BMZ (P-TAB)');
  t(pt(Ue, 'ue_abweichung').text === 'Abweichungen vom Konzept dem Betreiber erläutert' && pt(Ue, 'ue_abnahme_maengel').text === 'Mängelliste mit Fristen und Ersatzmaßnahmen übergeben', 'Tabelle Z: Texte Abweichung und Mängelliste');
  t(pt(U, 'u_fw_rueckstellen')?.kat === 'P-TAB' && pt(U, 'u_rolle_drei')?.kat === 'E', 'Unterweisung: Rückstellen nur Feuerwehr, drei Personen');
  t(!ids(C.VORGABE.uebergabe.saa).includes('ue_saa_pegel'), 'SAA: STI-Messung nicht in der Übergabe');
}
// IBN: Grundliste „Abnahme & Aufschaltung“ aus den Katalogabschnitten (Task 3)
{ const fs = await import('fs'); const K = JSON.parse(fs.readFileSync(BASIS + '/web/katalog.json', 'utf8'));
  const G = C.ibnGrundliste(K.ibn.BMA), ids = G.flatMap(g => g.punkte).map(p => p.id), pt = id => G.flatMap(g => g.punkte).find(p => p.id === id);
  t(G.map(g => g.gruppe).join('|') === C.IBN_BMA_GRUPPEN.join('|') && C.IBN_BMA_GRUPPEN.length === 7 && C.IBN_BMA_GRUPPEN.slice(0, 6).every(x => x.startsWith('Vorbereitung: ')) && C.IBN_BMA_GRUPPEN[6] === 'Am Termin: Abnahme und Aufschaltung', 'IBN-Gruppen BMA: Vorbereitung in Schritten, dann der Termin', G.map(g => g.gruppe));
  t(['u01', 'g07', 'w7', 'd03', 'ab_ibs', 'ab_sv', 'ab_sv_loesch', 'ab_antrag', 'ab_ue_vertrag', 'ab_schliessung', 'ab_lk_freigabe', 'ab_fibs', 'ab_ersatz', 'ab_anwesend'].every(i => ids.includes(i)), 'IBN-Grundliste enthält Katalog- und neue Punkte', ids);
  // Auftrag 20.12.2026: Doppeltes zusammengeführt, Übergabe-Punkte nur noch in der Übergabe
  t(['u03', 'u05', 'd02', 'd08', 'g04', 'g05'].every(i => !ids.includes(i)) && new Set(ids).size === ids.length, 'IBN-Grundliste ohne doppelte bzw. Übergabe-Punkte', ids);
  t(pt('u02').alt.includes('u03') && /Steuermatrix/.test(pt('u02').text) && pt('ab_ibs').alt.includes('u05'), 'zusammengeführte Grundpunkte tragen die alte Kennung', [pt('u02'), pt('ab_ibs')]);
  t(C.checklisteStand({ ck_u03: { an: true } }, G).flatMap(g => g.punkte).find(p => p.id === 'u02').an === true && C.festschreiben({ ck_u03: { an: true } }, G).ck_u02.an === true && C.festschreiben({ ck_u03: { an: true } }, G).ck_u03 === null, 'Haken unter alter Kennung zählt beim zusammengeführten Punkt und wird umgeschrieben');
  t(G.at(-1).punkte.map(p => p.id).join() === 'ab_anwesend,w6,w7,g07', 'Am Termin: Anwesende, ÜE-Nr., Probealarm, Abnahme', G.at(-1).punkte.map(p => p.id));
  t(pt('w1').kat === 'P-TAB' && pt('u01').kat === 'P' && pt('ab_ibs').kat === 'P' && pt('ab_ibs').norm === 'DIN 14675-1, 8.3' && pt('ab_sv').kat === 'P-TAB' && pt('ab_sv_loesch').kat === 'E', 'Kategorien');
  t(pt('w6').eingabe === 't' && !pt('w7').eingabe, 'Eingabepunkte des Katalogs behalten ihr Eingabefeld (Text)', pt('w6'));
  const E = C.ibnGrundliste(K.ibn.EMA);
  t(!E.some(g => g.gruppe === 'Aufschaltung') && !E.some(g => g.gruppe === 'Unterlagen vor Beginn') && E.some(g => g.gruppe === 'Abnahme') && !E.flatMap(g => g.punkte).some(p => p.id === 'ab_sv_loesch'), 'EMA: nur vorhandene Abschnitte, ohne Löschanlagenpunkt');
  t(JSON.stringify(C.vorgabeFuer('ibn', 'bma', {}, K.ibn.BMA)) === JSON.stringify(G), 'vorgabeFuer ibn: mitgelieferte Grundliste');
  t(C.vorgabeFuer('ibn', 'bma', { ibn: { bma: [{ gruppe: 'X', punkte: [{ id: 'x1', kat: 'E', text: 'x' }] }] } }, K.ibn.BMA)[0].gruppe === 'X', 'vorgabeFuer ibn: eigene Liste geht vor');
  const S1 = C.checklisteStand({ ck_w6: { an: true, wert: 'HM 4711' } }, G), F1 = C.festschreiben({ ck_w6: { an: true, wert: 'HM 4711' } }, G);
  t(S1.flatMap(g => g.punkte).find(p => p.id === 'w6').wert === 'HM 4711' && F1.ck_w6.wert === 'HM 4711' && F1.ck_w6.eingabe === 't', 'Eingabewert im Stand und beim Festschreiben');
  const F2 = C.festschreiben({ ck_ue_ibn: { an: true }, ck_t_rh_15: { an: true, grund: '' }, ck_w1: { an: true } }, G);
  t(F2.ck_ue_ibn === null && F2.ck_t_rh_15 === null && F2.ck_w1?.an === true, 'Festschreiben: verwaiste ck_-Felder werden geleert (Review Important 1)', F2);
  const S3 = C.checklisteStand({ ckfest: true, ck_ue_ibn: { an: true }, ck_w1: { an: true, text: 'Termin', gruppe: 'Aufschaltung', kat: 'P-TAB' } }, []);
  t(S3.flatMap(g => g.punkte).map(p => p.id).join() === 'w1', 'festgeschriebener Stand ohne verwaiste Felder ohne Text', S3);
  t(C.listePruefen(G).flatMap(g => g.punkte).find(p => p.id === 'w6')?.eingabe === 't', 'Bearbeiten der Liste behält das Eingabefeld');
  t(C.fuerDokument(S1).find(g => g.gruppe === 'Am Termin: Abnahme und Aufschaltung').punkte.some(x => /HM 4711/.test(x)), 'Dokument zeigt den Eingabewert');
  // TAB-Punkte mit Ziel: im allgemeinen Punkt zusammengeführt (Text der TAB, alte Kennung bleibt lesbar); fehlt das Ziel in der Liste: eigener Punkt
  { const P = JSON.parse(fs.readFileSync(BASIS + '/web/tab.json', 'utf8')), pr = id => P.profile.find(x => x.id === id);
    const H = C.mitTab(G, 'ibn', pr('hannover-stadt')), ph = id => H.flatMap(g => g.punkte).find(p => p.id === id);
    t(!ph('t_hs_02') && /14 Tagen/.test(ph('w1').text) && ph('w1').tab === 'Stadt Hannover 01/2026' && ph('w1').alt.includes('t_hs_02'), 'Hannover: Termin mit 14 Tagen Vorlauf im Punkt w1', ph('w1'));
    t(ph('ab_fibs').kat === 'P-TAB' && /1,60 m/.test(ph('ab_fibs').text), 'Hannover: FBF/FAT-Höhen im Punkt der Feuerwehr-Informationsstelle');
    t(ph('ab_ersatz').kat === 'P-TAB' && pt('ab_ersatz').kat === 'E', 'Empfehlung wird durch die TAB zur Pflicht laut TAB');
    t(ph('t_hs_05') && H.find(g => g.punkte.some(p => p.id === 't_hs_05')).gruppe === 'Vorbereitung: Feuerwehrperipherie', 'eigener TAB-Punkt in seiner Gruppe');
    t(H.flatMap(g => g.punkte).length === ids.length + 1, 'Hannover: nur ein zusätzlicher Punkt, der Rest zusammengeführt', H.flatMap(g => g.punkte).length - ids.length);
    t(C.checklisteStand({ ck_t_hs_02: { an: true } }, H, { offen: true }).flatMap(g => g.punkte).find(p => p.id === 'w1').an === true, 'Haken am früheren TAB-Punkt zählt beim zusammengeführten Punkt');
    const E2 = C.mitTab([{ gruppe: 'Eigene', punkte: [{ id: 'x1', kat: 'E', text: 'x' }] }], 'ibn', pr('hannover-stadt'));
    t(E2.flatMap(g => g.punkte).some(p => p.id === 't_hs_02' && /14 Tagen/.test(p.text)), 'eigene Liste ohne Zielpunkt: TAB-Punkt bleibt als eigener Punkt', E2.map(g => g.gruppe));
    const Pe = C.mitTab(G, 'ibn', pr('peine')), pp = id => Pe.flatMap(g => g.punkte).find(p => p.id === id);
    t(/nicht auf die Leitstelle/.test(pp('w7').text) && /Anhang B/.test(pp('w4').text) && pp('w4').alt.includes('t_pe_05'), 'Peine: Stör-/Sabotagemeldung im Probealarm, Betreiberbestätigung bei den erreichbaren Personen'); } }
// Teil F (19.12.2026): Checkliste „Abnahme & Aufschaltung“ – nichts vorbelegt (offen), Abwahl ohne Begründung; andere Listen wie bisher
{
  const alleP = L => L.flatMap(g => g.punkte);
  const So = C.checklisteStand({}, U, { offen: true, tabAktiv: true });
  t(alleP(So).length === alleP(C.checklisteStand({}, U)).length && alleP(So).every(p => p.an === false), 'offen: kein Punkt vorbelegt – auch Pflichtpunkte nicht', alleP(So).filter(p => p.an).length);
  t(alleP(C.checklisteStand({}, U)).some(p => p.an), 'ohne „offen“ bleiben Pflichtpunkte vorangekreuzt (Unterweisung, Übergabe)');
  const pid = alleP(So)[0].id, mit = C.checklisteStand(C.punktFeld(pid, { an: true }), U, { offen: true });
  t(alleP(mit).filter(p => p.an).map(p => p.id).join() === pid, 'offen: nur der angehakte Punkt zählt');
  const fo = C.festschreiben(C.punktFeld(pid, { an: true }), U, null, { offen: true });
  t(fo.ckfest === true && Object.entries(fo).filter(([k, w]) => k.startsWith('ck_') && w && w.an).length === 1, 'Festschreiben (offen): nur der angehakte Punkt bleibt angehakt');
  t(C.fuerDokument(C.checklisteStand({ ...fo }, [])).flatMap(g => g.punkte).length === 1, 'festgeschrieben: im Dokument steht genau der erledigte Punkt');
  t(C.zaehlung(So).gesamt === alleP(So).length && C.zaehlung(So).erledigt === 0 && C.zaehlung(mit).erledigt === 1 && C.zaehlung(mit).offen === alleP(So).length - 1, 'zaehlung: erledigt, offen, gesamt');
}
console.log(`Checklisten: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
