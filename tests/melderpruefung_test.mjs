// Melderprüfung (Auftrag vom 13.12.2026): Klickfolge, Filter der Melder-Matrix, Zusammenfassungen, Mängel aus der Matrix – reine Prüfungen
import assert from 'node:assert/strict';
let n = 0; const ok = (b, t, x) => { assert.ok(b, t + (x !== undefined ? ' → ' + JSON.stringify(x) : '')); n++; };
const MP = await import('../web/js/melderpruefung.js');

// Klickfolge: geprüft → Mangel → nicht möglich → offen
ok(MP.naechstes('') === 'ok' && MP.naechstes('ok') === 'mangel' && MP.naechstes('mangel') === 'pnm' && MP.naechstes('pnm') === '', 'einfacher Klick schaltet geprüft → Mangel → nicht möglich → offen');
ok(MP.naechstes('np') === '', '„nicht prüfpflichtig“ (nur über das Menü) geht mit einem Klick auf offen');
ok(MP.naechstes('ok', true) === 'ok' && MP.naechstes('mangel', true) === 'ok', 'ein als „erneut prüfen“ markierter Melder wird mit dem Klick geprüft');
ok(MP.zustand({ e: 'ok' }, null) === 'ok' && MP.zustand(null, { q: 2 }) === 'frueher' && MP.zustand(undefined, undefined) === 'offen' && MP.zustand({ e: 'pnm' }, { q: 1 }) === 'pnm', 'Zustand: Ergebnis der Prüfung vor „früher im Jahr geprüft“');

// Melder für Filter und Zusammenfassung
const M = [
  { key: '1/1', mg: 1, nr: 1, art: 'ORM', artName: 'Optischer Rauchmelder', ort: 'Flur EG', text: 'Erdgeschoss', ring: '1', zustand: 'ok' },
  { key: '1/2', mg: 1, nr: 2, art: 'ORM', artName: 'Optischer Rauchmelder', ort: 'Lager', text: 'Erdgeschoss', ring: '1', zustand: 'mangel', bem: 'verschmutzt' },
  { key: '2/1', mg: 2, nr: 1, art: 'DKM', artName: 'Handfeuermelder', ort: 'Eingang', text: 'Treppenhaus', ring: '1', zustand: 'offen' },
  { key: '3/1', mg: 3, nr: 1, art: 'WMD', artName: 'Wärmemelder', ort: 'Küche', text: 'Obergeschoss', ring: '2', zustand: 'pnm', bem: 'Raum verschlossen' },
  { key: '3/2', mg: 3, nr: 2, art: 'ORM', artName: 'Optischer Rauchmelder', ort: 'Büro', text: 'Obergeschoss', ring: '2', zustand: 'frueher' },
  { key: '12/1', mg: 12, nr: 1, art: 'ORM', artName: 'Optischer Rauchmelder', ort: '', text: '', ring: '', zustand: 'np' },
];
const tr = f => M.filter(m => MP.passt(m, f)).map(m => m.key).join();
ok(tr({}) === '1/1,1/2,2/1,3/1,3/2,12/1' && tr({ text: '  ' }) === '1/1,1/2,2/1,3/1,3/2,12/1', 'ohne Filter alle Melder');
ok(tr({ text: '1' }) === '1/1,1/2' && tr({ text: '1-3' }) === '1/1,1/2,2/1,3/1,3/2' && tr({ text: '2–3' }) === '2/1,3/1,3/2', 'Zahl = Meldegruppe, „1-3“ = Gruppen 1 bis 3');
ok(tr({ text: '3/2' }) === '3/2' && tr({ text: '1, 12' }) === '1/1,1/2,12/1', 'Melder als „Gruppe/Nummer“; mehrere Gruppen mit Komma');
ok(tr({ text: 'rauch' }) === '1/1,1/2,3/2,12/1' && tr({ text: 'orm' }) === '1/1,1/2,3/2,12/1' && tr({ text: 'KÜCHE' }) === '3/1' && tr({ text: 'obergeschoss' }) === '3/1,3/2', 'freier Text: Typ (Kürzel und Name), Ort, Text der Gruppe – ohne Groß-/Kleinschreibung');
ok(tr({ text: 'rauch lager' }) === '1/2' && tr({ text: 'verschlossen' }) === '3/1' && tr({ text: 'gibtsnicht' }) === '', 'mehrere Wörter müssen alle passen; auch die Bemerkung wird durchsucht');
ok(tr({ status: 'offen' }) === '2/1' && tr({ status: 'ok' }) === '1/1' && tr({ status: 'mangel' }) === '1/2' && tr({ status: 'nicht' }) === '3/1,12/1' && tr({ status: 'frueher' }) === '3/2' && tr({ status: 'bem' }) === '1/2,3/1', 'Filter nach Stand');
ok(tr({ status: 'ungeprueft' }) === '1/2,2/1,3/1,12/1', '„nicht geprüft“ = alles außer geprüft und früher im Jahr geprüft');
ok(tr({ typ: 'ORM' }) === '1/1,1/2,3/2,12/1' && tr({ ring: '2' }) === '3/1,3/2' && tr({ ring: '-' }) === '12/1' && tr({ typ: 'ORM', ring: '1', status: 'ok' }) === '1/1', 'Filter nach Meldertyp und Primärleitung, kombinierbar');
ok(MP.filterAktiv({}) === false && MP.filterAktiv({ text: ' ' }) === false && MP.filterAktiv({ ring: '2' }) === true, 'Filter aktiv?');

// Zusammenfassung
const AW = MP.auswertung(M);
ok(AW.gesamt.n === 6 && AW.gesamt.ok === 1 && AW.gesamt.mangel === 1 && AW.gesamt.nicht === 2 && AW.gesamt.frueher === 1 && AW.gesamt.offen === 1, 'Summe: geprüft, Mangel, nicht prüfbar, früher im Jahr, offen', AW.gesamt);
ok(AW.typen.map(t => t.schluessel).join() === 'ORM,DKM,WMD' && AW.typen[0].n === 4 && AW.typen[0].ok === 1 && AW.typen[0].mangel === 1 && AW.typen[0].frueher === 1 && AW.typen[0].nicht === 1 && AW.typen[0].name === 'Optischer Rauchmelder', 'nach Meldertyp, häufigster zuerst', AW.typen);
ok(AW.ringe.map(r => r.schluessel).join() === '1,2,-' && AW.ringe[0].n === 3 && AW.ringe[0].offen === 1 && AW.ringe[1].nicht === 1 && AW.ringe[2].name === 'ohne Angabe', 'nach Primärleitung, natürlich sortiert, „ohne Angabe“ zuletzt', AW.ringe);
ok(MP.auswertung([]).typen.length === 0 && MP.auswertung([]).gesamt.n === 0, 'leere Matrix');

// Mängel aus der Matrix (beim Abschließen): je Melder einer, ganze Gruppen zusammengefasst, nichts doppelt
const E = { '1/1': { e: 'ok' }, '1/2': { e: 'mangel', bem: 'verschmutzt' }, '3/1': { e: 'mangel', bem: 'Sockel lose' }, '3/2': { e: 'mangel', bem: 'Sockel lose' }, '2/1': { e: 'pnm', bem: 'verschlossen' } };
const MM = MP.melderMaengel(M, E, [], 'Wartung');
ok(MM.length === 2 && MM[0].text === 'MG 1 / Melder 2: verschmutzt' && MM[0].bezug.typ === 'melder' && MM[0].bezug.mg === 1 && MM[0].bezug.nr === 2, 'Mangel am einzelnen Melder mit seiner Bemerkung', MM);
ok(MM[1].text === 'MG 3 (alle 2 Melder): Sockel lose' && MM[1].bezug.typ === 'gruppe' && MM[1].bezug.mg === 3, 'ganze Gruppe mit gleicher Bemerkung: ein Mangel für die Gruppe', MM[1]);
ok(MP.melderMaengel(M, { '2/1': { e: 'mangel' } }, [], 'Wartung')[0].text === 'MG 2 / Melder 1: Mangel bei der Wartung', 'ohne Bemerkung: Standardtext mit der Art der Prüfung');
const E2 = { '3/1': { e: 'mangel', bem: 'A' }, '3/2': { e: 'mangel', bem: 'B' } };
ok(MP.melderMaengel(M, E2, [], 'Wartung').map(x => x.text).join('|') === 'MG 3 / Melder 1: A|MG 3 / Melder 2: B', 'unterschiedliche Bemerkungen in einer Gruppe: je Melder ein Mangel');
ok(MP.melderMaengel(M, E, [{ bezug: { typ: 'melder', mg: 1, nr: 2 } }], 'Wartung').length === 1, 'ist am Melder schon ein Mangel offen, entsteht kein zweiter');
ok(MP.melderMaengel(M, E, [{ bezug: { typ: 'gruppe', mg: 3 } }], 'Wartung').map(x => x.bezug.mg).join() === '1', 'ist an der Gruppe schon ein Mangel offen, entsteht für ihre Melder keiner');
ok(MP.melderMaengel(M, E, [{ bezug: { typ: 'melder', mg: 3, nr: 1 } }], 'Wartung').map(x => x.text).join('|') === 'MG 1 / Melder 2: verschmutzt|MG 3 / Melder 2: Sockel lose', 'Gruppe nur teilweise ohne offenen Mangel: der Rest einzeln');

// Protokoll: Bemerkungen und nicht prüfbare Melder
const BZ = MP.bemerkungsZeilen(M, { '1/1': { e: 'ok' }, '1/2': { e: 'mangel', bem: 'verschmutzt' }, '2/1': { e: 'pnm' }, '3/1': { e: 'pnm', bem: 'Raum verschlossen' }, '3/2': { e: 'pnm', bem: 'Raum verschlossen' }, '12/1': { e: 'ok', bem: 'Sockel getauscht' } });
ok(BZ.length === 4 && BZ[0].wo === 'MG 1 / Melder 2' && BZ[0].ergebnis === 'Mangel' && BZ[0].bem === 'verschmutzt', 'Zeile je Melder mit Bemerkung', BZ);
ok(BZ[1].wo === 'MG 2 / Melder 1' && BZ[1].ergebnis === 'Prüfen nicht möglich' && BZ[1].bem === '', '„Prüfen nicht möglich“ steht auch ohne Bemerkung im Protokoll');
ok(BZ[2].wo === 'MG 3 / Melder 1–2' && BZ[2].bem === 'Raum verschlossen' && BZ[3].wo === 'MG 12 / Melder 1' && BZ[3].ergebnis === 'geprüft', 'gleiches Ergebnis und gleiche Bemerkung in einer Gruppe: eine Zeile', BZ);
ok(MP.bemerkungsZeilen(M, { '1/1': { e: 'ok' } }).length === 0, 'geprüft ohne Bemerkung: keine Zeile');

// Antwort vom 13.12.2026: „Doppelboden und ZB sind dasselbe“ – Lage am Melder nur noch ZD/ZB; alte Angabe „db“ gilt als ZB
const FA = MP;   // reine Teile stehen in melderpruefung.js
ok(FA.LAGE.map(x => x[0]).join() === ',zd,zb' && !FA.LAGE.some(x => /Doppelboden/.test(x[1])), 'Lage am Melder: –, ZD, ZB (kein Doppelboden)', FA.LAGE);
ok(FA.lageWert('db') === 'zb' && FA.lageWert('zd') === 'zd' && FA.lageWert('') === '' && FA.lageWert(undefined) === '', 'alte Lage „Doppelboden“ wird als ZB gelesen');
ok(FA.lageText('db') === 'ZB' && FA.lageText('zb') === 'ZB' && FA.lageText('zd') === 'ZD' && FA.lageText('') === '', 'Lage im Dokument als Kürzel');
// Entwurf der Inbetriebnahme: Klickfolge am Bestandsmelder
ok(MP.naechsterEntwurf('bestand') === 'umbau' && MP.naechsterEntwurf('umbau') === 'getauscht' && MP.naechsterEntwurf('getauscht') === 'bestand', 'Entwurf: Klick schaltet in Umbau → getauscht → zurück in den Bestand');
ok(MP.naechsterEntwurf('neu') === null && MP.naechsterEntwurf('entfaellt') === null, 'neue und entfallende Melder schaltet der Klick nicht');

console.log(`melderpruefung_test: ${n} Prüfungen bestanden`);
