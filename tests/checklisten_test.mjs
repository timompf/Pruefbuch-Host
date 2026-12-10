// Checklisten Unterweisung/Übergabe 1.9.0 (Spec B10). Aufruf: node tests/checklisten_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const C = await import(pathToFileURL(BASIS + '/web/js/checklisten.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const wirft = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const U = C.VORGABE.unterweisung.bma, Ue = C.VORGABE.uebergabe.bma;
t(U.length === 11 && Ue.length === 8, 'Vorgabe BMA: 11 Gruppen Unterweisung, 8 Gruppen Übergabe', [U.length, Ue.length]);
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
// Vorgabe als Text bearbeiten (Einstellungen › Checklisten)
const txt = C.alsText(U.slice(0, 2));
t(txt.startsWith('# ' + U[0].gruppe) && txt.includes(pP.kat + ': ' + pP.text), 'Vorgabe als Text', txt.slice(0, 120));
const zur = C.ausText('# Gruppe A\nP: Punkt eins [DIN 14675-1]\nE: Punkt zwei\n\n# Gruppe B\nP-TAB: Punkt drei');
t(zur.length === 2 && zur[0].punkte[0].kat === 'P' && zur[0].punkte[0].norm === 'DIN 14675-1' && zur[0].punkte[0].text === 'Punkt eins' && zur[1].punkte[0].kat === 'P-TAB' && zur[0].punkte[0].id !== zur[0].punkte[1].id, 'Text → Vorgabe', zur);
t(C.ausText('# A\nP: x')[0].punkte[0].id === C.ausText('# A\nP: x\nE: y')[0].punkte[0].id, 'Kennung bleibt bei unverändertem Punkt');
t(wirft(() => C.ausText('P: ohne Gruppe'), /Gruppe/) && wirft(() => C.ausText('# A\nX: falsch'), /Kategorie/), 'Eingabe geprüft');
t(C.vorgabeFuer('unterweisung', 'bma', {}) === C.VORGABE.unterweisung.bma && C.vorgabeFuer('unterweisung', 'bma', { unterweisung: { bma: zur } }) === zur, 'eigene Vorgabe ersetzt die mitgelieferte');
// Abschlussprüfung C1: festgeschriebene Phase hängt nicht mehr an der Vorgabe; Speichern der Vorgabe behält die Kennungen
{ const v0 = { ...C.punktFeld(pP.id, { an: false, grund: 'x' }), ...C.punktFeld(pE.id, { an: true }) };
  const fest0 = { ...v0, ...C.festschreiben(v0, U) };
  t(fest0.ckfest === true, 'Festschreiben setzt ckfest');
  const neu = C.ausText('# Ganz andere Gruppe\nP: Neuer Pflichtpunkt');
  const S2 = C.checklisteStand(fest0, neu), P2 = S2.flatMap(g => g.punkte);
  t(P2.find(p => p.text === pP.text)?.an === false && P2.find(p => p.text === pE.text)?.an === true && !P2.some(p => p.text === 'Neuer Pflichtpunkt'), 'festgeschriebene Phase: Stand nur aus den Feldern, neue Vorgabe wirkt nicht', P2.map(p => [p.text, p.an]));
  t(S2[0].gruppe === U[0].gruppe, 'Gruppen in der festgeschriebenen Reihenfolge', S2.map(g => g.gruppe));
  t(JSON.stringify(C.festschreiben(fest0, neu)) === JSON.stringify(Object.fromEntries(Object.entries(fest0).filter(([k]) => k.startsWith('ck')))), 'erneutes Festschreiben (Revision) ändert nichts');
  const wieder = C.ausText(C.alsText(U), U);
  t(wieder.flatMap(g => g.punkte).map(p => p.id).join() === U.flatMap(g => g.punkte).map(p => p.id).join(), 'Vorgabe unverändert gespeichert: Kennungen bleiben', wieder[0].punkte.map(p => p.id)); }
console.log(`Checklisten: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
