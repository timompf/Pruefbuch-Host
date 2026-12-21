// Gerätetypen (Liste vom 14.12.2026, Paket D, Task D1): Typliste web/geraetetypen.json und Auswahl-Logik web/js/geraete.js. Aufruf: node tests/geraete_test.mjs
import path from 'path'; import { readFileSync } from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const G = await import(pathToFileURL(BASIS + '/web/js/geraete.js').href);
const K = JSON.parse(readFileSync(BASIS + '/web/geraetetypen.json', 'utf8'));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

// Aufbau der Typliste
const KATS = ['zentrale', 'netzteil', 'fwp', 'sonder', 'modul', 'signalgeber', 'melder'];
t(KATS.every(k => K.kategorien?.[k]), 'Kategorien zentrale, netzteil, fwp, sonder, modul, signalgeber', K.kategorien);
t(JSON.stringify(K.marken?.Hekatron) === JSON.stringify(['Securiton', 'Schrack']), 'Securiton und Schrack laufen unter Hekatron', K.marken);
t(["IFAM", "KRUSE", "re'graph", 'Schraner', 'NSC', 'SeTec'].every(m => K.unabhaengig?.includes(m)), 'unabhängige Hersteller', K.unabhaengig);
t(['FAT', 'FBF', 'FIBS', 'FSD', 'SDA', 'FSD-Heizung', 'FSE', 'ÜE', 'Laufkartendepot', 'FGB'].every(u => K.unterarten?.fwp?.includes(u)), 'Unterarten der Feuerwehrperipherie', K.unterarten);
t(Array.isArray(K.typen) && K.typen.length > 100, 'Typliste gefüllt', K.typen?.length);
const ohne = K.typen.filter(x => !x.kat || !x.marke || !x.typ);
t(!ohne.length, 'jeder Typ hat kat, marke und typ', ohne.slice(0, 3));
const falscheKat = K.typen.filter(x => !KATS.includes(x.kat));
t(!falscheKat.length, 'nur bekannte Kategorien', falscheKat.slice(0, 3));
const falscheVds = K.typen.filter(x => x.vds && !/^G ?\d{3} ?\d{3}$/.test(x.vds));
t(!falscheVds.length, 'VdS-Nr. leer oder im Format G 123456', falscheVds.slice(0, 3));
const falscheUa = K.typen.filter(x => x.unterart && !(K.unterarten[x.kat] || []).includes(x.unterart));
t(!falscheUa.length, 'Unterart nur aus der Liste der Kategorie', falscheUa.slice(0, 3));
t(!K.typen.some(x => x.marke === 'Securiton' || x.marke === 'Schrack'), 'keine Marke Securiton oder Schrack in typen');
const marken = new Set([...Object.keys(K.marken), ...K.unabhaengig]);
t(K.typen.every(x => marken.has(x.marke)), 'jede Marke ist Vertriebsmarke oder unabhängiger Hersteller', [...new Set(K.typen.map(x => x.marke))].filter(m => !marken.has(m)));
t(['Esser', 'Hekatron', 'Hertek', 'Notifier'].every(m => K.typen.some(x => x.marke === m && x.kat === 'netzteil')), 'Netzteile unter den Vertriebsfirmen');
t(['Esser', 'Hekatron', 'Hertek', 'Notifier'].every(m => K.typen.some(x => x.marke === m && x.kat === 'signalgeber' && /blitz/i.test(x.bez || ''))), 'Blitzleuchten je Vertriebsfirma (Kategorie signalgeber)');
t(!K.typen.some(x => x.kat === 'fwp' && /blitz/i.test(x.unterart || '')), 'keine eigene Unterart Blitzleuchte');
t(K.unabhaengig.every(m => K.typen.some(x => x.marke === m && x.kat === 'fwp')), 'jeder unabhängige Hersteller hat Feuerwehrperipherie');
const doppelt = K.typen.filter((x, i) => K.typen.findIndex(y => y.marke === x.marke && y.typ.toLowerCase() === x.typ.toLowerCase() && y.kat === x.kat) !== i);
t(!doppelt.length, 'keine doppelten Typen je Marke und Kategorie', doppelt.slice(0, 3));

// markeVon
t(G.markeVon('Securiton', K) === 'Hekatron' && G.markeVon('Schrack', K) === 'Hekatron' && G.markeVon('schrack', K) === 'Hekatron', 'markeVon: Securiton und Schrack → Hekatron');
t(G.markeVon('Hertek', K) === 'Hertek' && G.markeVon('esser', K) === 'Esser' && G.markeVon(' kruse ', K) === 'KRUSE', 'markeVon: bekannte Marken in eigener Schreibweise', [G.markeVon('esser', K), G.markeVon(' kruse ', K)]);
t(G.markeVon('Firma X', K) === 'Firma X' && G.markeVon('', K) === '' && G.markeVon(null, K) === '', 'markeVon: unbekannt bleibt, leer bleibt leer');

// typenFuer
const fsd = G.typenFuer(K, { kat: 'fwp', unterart: 'FSD', hersteller: 'Securiton' });
const ersteFremd = fsd.findIndex(x => x.fremd);
t(fsd.length && fsd[0].marke === 'Hekatron' && !fsd[0].fremd, 'FSD bei Securiton: zuerst Hekatron', fsd.slice(0, 2));
t(ersteFremd > 0 && fsd.slice(0, ersteFremd).every(x => x.marke === 'Hekatron') && fsd.slice(ersteFremd).every(x => x.fremd), 'danach nur noch unabhängige Hersteller mit fremd:true', fsd.map(x => x.marke + (x.fremd ? '*' : '')));
t(fsd.some(x => x.marke === 'KRUSE' && x.fremd === true), 'KRUSE erscheint mit fremd:true', fsd.filter(x => x.fremd));
t(fsd.every(x => x.kat === 'fwp' && x.unterart === 'FSD'), 'nur Typen der Unterart FSD', fsd.filter(x => x.unterart !== 'FSD'));
t(!K.typen.some(x => x.fremd), 'eingebaute Liste bleibt unverändert (kein fremd in der Liste)');
const nt = G.typenFuer(K, { kat: 'netzteil', hersteller: 'Hertek' });
t(nt.some(x => x.typ === 'BNW562'), 'Netzteile Hertek enthalten BNW562', nt.map(x => x.typ));
t(nt.every(x => x.marke === 'Hertek' && x.kat === 'netzteil' && !x.fremd), 'Netzteile: nur Hertek, keine fremden', nt.filter(x => x.marke !== 'Hertek'));
t(!G.typenFuer(K, { kat: 'netzteil', hersteller: 'KRUSE' }).length, 'Netzteile: keine unabhängigen Hersteller');
const unbekannt = G.typenFuer(K, { kat: 'fwp', unterart: 'FAT', hersteller: 'Firma X' });
t(unbekannt.length && unbekannt.every(x => x.fremd), 'unbekannter Hersteller: bei fwp nur die unabhängigen', unbekannt.slice(0, 2));
// P1.10 (Liste 15.12.2026, D3): ohne Hersteller und ohne Suchtext keine Typliste (vorher alle 491 Typen)
t(G.typenFuer(K, { kat: 'melder' }).length === 0 && G.typenFuer(K, { kat: 'zentrale' }).length === 0 && G.typenFuer(K, {}).length === 0, 'ohne Hersteller und Suchtext: keine Typen', G.typenFuer(K, { kat: 'zentrale' }).length);
{ const s1 = G.typenFuer(K, { kat: 'sonder', suche: 'titanus' });
  t(s1.length > 0 && s1.every(x => x.kat === 'sonder' && /titanus/i.test(x.typ + ' ' + x.bez)) && new Set(s1.map(x => x.marke)).size > 1, 'mit Suchtext ohne Hersteller: passende Typen aller Marken der Kategorie', s1.map(x => x.marke + ' ' + x.typ));
  t(G.typenFuer(K, { kat: 'melder', suche: 'MTD' }).length >= 1, 'Kategorie „melder“ (seit 16.12.2026, 4.4: Typen aus den Herstellerexporten, bis F5/F6 den Melderkatalog bringen)');
  const s2 = G.typenFuer(K, { kat: 'sonder', hersteller: 'Esser', suche: 'titanus' });
  t(s2.length > 0 && s2.length < s1.length && s2.every(x => x.marke === 'Esser'), 'Hersteller und Suchtext: nur Typen der Marke, die passen', s2.map(x => x.typ));
  t(G.typenFuer(K, { kat: 'netzteil', hersteller: 'Hertek', suche: '  ' }).length === nt.length, 'Suchtext nur aus Leerzeichen zählt nicht');
  t(G.typenFuer(K, { kat: 'sonder', suche: '801522.10' }).some(x => x.typ === 'TITANUS PRO SENS 2 EB'), 'Suche auch über die Artikelnummer');
  t(G.typenFuer(K, { suche: 'zz-9' }, [{ kat: 'netzteil', marke: 'Esser', typ: 'ZZ-9' }]).some(x => x.typ === 'ZZ-9' && x.eigen), 'Suche findet eigene Einträge'); }

// eigene Einträge
const eigene = [{ kat: 'netzteil', marke: 'Hertek', typ: 'XY-1' }, { kat: 'netzteil', marke: 'Esser', typ: 'ZZ-9' }, { kat: 'fwp', unterart: 'FSD', marke: 'Securiton', typ: 'FSD eigen' }];
const nte = G.typenFuer(K, { kat: 'netzteil', hersteller: 'Hertek' }, eigene);
const ix = nte.findIndex(x => x.typ === 'XY-1');
t(ix === nte.length - 1 && ix > 0 && nte.slice(0, ix).every(x => !x.eigen) && nte[ix].eigen === true, 'eigener Eintrag nach den eingebauten Typen, markiert eigen', nte.slice(-2));
t(!nte.some(x => x.typ === 'ZZ-9'), 'eigene Einträge anderer Marken erscheinen nicht');
t(G.typenFuer(K, { kat: 'fwp', unterart: 'FSD', hersteller: 'Hekatron' }, eigene).some(x => x.typ === 'FSD eigen'), 'eigener Eintrag mit Marke Securiton erscheint bei Hekatron');
t(G.typenFuer(K, { kat: 'netzteil', hersteller: 'Hertek' }, [{ kat: 'netzteil', marke: 'Hertek', typ: 'bnw562' }]).filter(x => x.typ.toLowerCase() === 'bnw562').length === 1, 'eigener Eintrag mit gleichem Typ wie ein eingebauter erscheint nicht doppelt');
t(G.typenFuer(K, { kat: 'netzteil', hersteller: 'Hertek' }, null).length === nt.length && G.typenFuer(null, { kat: 'netzteil', hersteller: 'Hertek' }, eigene).length === 1, 'ohne eigene bzw. ohne Katalog kein Absturz');

// typFinden
const f = G.typFinden(K, 'bnw562');
t(f && f.typ === 'BNW562' && f.marke === 'Hertek', 'typFinden: „bnw562“ findet BNW562', f);
const fa = K.typen.find(x => x.artnr && x.artnr !== x.typ);
t(fa && G.typFinden(K, fa.artnr.toUpperCase())?.typ === fa.typ, 'typFinden über die Artikelnummer', fa);
t(G.typFinden(K, ' BNW562 ')?.typ === 'BNW562', 'typFinden ignoriert Leerzeichen am Rand');
t(G.typFinden(K, 'gibt es nicht') === null && G.typFinden(K, '') === null && G.typFinden(null, 'BNW562') === null, 'typFinden: nichts gefunden → null');
t(G.typFinden(K, 'xy-1', eigene)?.typ === 'XY-1', 'typFinden findet eigene Einträge');

// D2: Geräteverzeichnis
const MN = { ORM: 'Optischer Rauchmelder', DKM: 'Druckknopfmelder' };
const ent = { gruppen: { 1: { mg: 1, art: 'ORM', melder: { 1: { nr: 1 }, 2: { nr: 2 }, 3: { nr: 3 }, 4: { nr: 4, status: 'entfaellt' } } }, 2: { mg: 2, art: 'DKM', melder: { 1: { nr: 1 } } } } };
const tn = [1, 2, 3].map(n => ({ rolle: 'melder', mg: 1, nr: n, typ: 'ES Line' })).concat([{ rolle: 'modul', typ: '808623', adresse: '5' }, { rolle: 'signalgeber', typ: 'SG-X', adresse: '6' }]);
const V = G.geraeteverzeichnis({ entwurf: ent, geraete: [{ anz: '1', bez: 'BMZ', hersteller: 'Esser', typ: 'Compact' }], netz: [{ ort: 'UV', typ: 'BNW562' }], teilnehmer: tn, katalog: K, melderName: k => MN[k] || k });
t(V.every(z => z.length === 5), 'D2: jede Zeile hat fünf Spalten', V);
const zm = V.filter(z => z[1] === 'Optischer Rauchmelder');
t(zm.length === 1 && zm[0][0] === '3' && zm[0][3] === 'ES Line', 'D2: drei Melder gleichen Teilnehmertyps → eine Zeile mit Anzahl 3 (entfallene zählen nicht)', zm);
t(V.some(z => z[0] === '1' && z[1] === 'Druckknopfmelder' && z[3] === 'Druckknopfmelder (Typ unbekannt)'), 'D2: Melder ohne Teilnehmer → „<Meldertyp> (Typ unbekannt)“', V);
const nz = V.find(z => z[3] === 'BNW562');
t(nz && nz[4] === 'G 511007' && nz[2] === 'Hertek', 'D2: Netzteil BNW562 erhält Hersteller und VdS aus der Typliste', nz);
t(V.some(z => z[3] === '808623' && z[4] === 'G 210020') && V.some(z => z[3] === 'SG-X'), 'D2: Module und Signalgeber aus den Teilnehmern', V);
t(V[0][1] === 'BMZ', 'D2: Zentrale steht zuerst', V[0]);
t(V.findIndex(z => z[3] === 'BNW562') < V.findIndex(z => z[1] === 'Optischer Rauchmelder') && V.findIndex(z => z[3] === '808623') < V.findIndex(z => z[3] === 'SG-X'), 'D2 (seit 16.12. gegliedert): Netzteile vor Meldern, Module vor Signalgebern', V);
// Lastenheft 16.12. (1.10): Abschnitte Zentrale · FWP · Netzteile · Melder · Sondermelder · Module · Signalgeber, je eine Leerzeile dazwischen
{ const leer = z => z.every(x => x === '');
  t(JSON.stringify(G.ABSCHNITTE) === JSON.stringify(['zentrale', 'fwp', 'netzteil', 'melder', 'sonder', 'modul', 'signalgeber']), 'ABSCHNITTE', G.ABSCHNITTE);
  const mg = { gruppen: { 1: { mg: 1, art: 'ORM', melder: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, { nr: i + 1 }])) }, 2: { mg: 2, art: 'LKM', melder: { 1: { nr: 1 } } } } };
  const Z = G.geraeteverzeichnis({ entwurf: mg, geraete: [{ anz: '1', bez: 'BMZ', hersteller: 'Esser', typ: 'Compact', kat: 'zentrale' }], netz: [{ typ: 'BNW562' }, { typ: 'BNW562' }],
    teilnehmer: [1, 2, 3, 4].map(n => ({ rolle: 'signalgeber', typ: 'SG-X', adresse: String(40 + n) })), katalog: K, melderName: k => ({ ORM: 'Optischer Rauchmelder', LKM: 'Melder für Lüftungskanäle' })[k] || k });
  const L = Z.map((z, i) => leer(z) ? i : -1).filter(i => i >= 0), ab = []; let cur = []; for (const z of Z) { if (leer(z)) { ab.push(cur); cur = []; } else cur.push(z); } ab.push(cur);
  t(ab.length === 5 && ab[0][0][1] === 'BMZ' && ab[1][0][3] === 'BNW562' && ab[1][0][0] === '2' && ab[2][0][1] === 'Optischer Rauchmelder' && ab[2][0][0] === '30' && ab[3][0][1] === 'Melder für Lüftungskanäle' && ab[4][0][3] === 'SG-X' && ab[4][0][0] === '4', '1.10: Reihenfolge Zentrale, Netzteile, Melder, Sondermelder (LKM), Signalgeber', Z);
  t(L.length === 4 && !leer(Z[0]) && !leer(Z[Z.length - 1]) && L.every((i, j) => j === 0 || i > L[j - 1] + 1), '1.10: genau eine Leerzeile zwischen nicht leeren Abschnitten, keine am Anfang oder Ende', L);
  const ohneNetz = G.geraeteverzeichnis({ entwurf: mg, geraete: [{ anz: '1', bez: 'BMZ', typ: 'Compact', kat: 'zentrale' }], melderName: k => k });
  t(ohneNetz.filter(leer).length === 2 && !ohneNetz.some((z, i) => leer(z) && leer(ohneNetz[i + 1] || [1])), '1.10: ohne Netzteile keine doppelte Leerzeile', ohneNetz);
  t(G.sonderTyp('LKM') && G.sonderTyp('ASR') && G.sonderTyp('Flammenmelder') && !G.sonderTyp('ORM') && !G.sonderTyp('DKM'), '1.10: sonderTyp'); }
t(G.geraeteverzeichnis({}).length === 0 && G.geraeteverzeichnis({ entwurf: ent }).length === 2, 'D2: ohne Angaben kein Absturz', G.geraeteverzeichnis({ entwurf: ent }));

// D2 Fix: Word-Hin- und Rückweg der Geräteaufstellung (nur geraeteliste, fünf Spalten) zählt nichts doppelt
const GL = [{ anz: '2', bez: 'Akustischer Signalgeber', hersteller: 'Hekatron', typ: 'SG-X', vds: 'G 111111', bem: 'EG' }, { anz: '1', bez: 'BMZ', hersteller: 'Esser', typ: 'Compact', vds: '' }];
const zl = G.geraetelisteZeilen(GL);
t(zl.length === 2 && zl.every(z => z.length === 5) && zl[0][0] === '2' && zl[0][3] === 'SG-X', 'D2: Geräteaufstellung für Word: nur die Geräteliste in fünf Spalten', zl);
const zurueck = zl.map(z => ({ anz: z[0], bez: z[1], hersteller: z[2], typ: z[3], vds: z[4], bem: '' }));   // wie wordLesen die Zeilen liefert
const V1 = G.geraeteverzeichnis({ geraete: GL, katalog: K }), V2 = G.geraeteverzeichnis({ geraete: zurueck, katalog: K });
t(JSON.stringify(V1) === JSON.stringify(V2) && V2.reduce((s, z) => s + +z[0], 0) === 3, 'D2: Word-Rundweg der Geräteliste: nichts doppelt gezählt', V2);
// KATRANG
const tk = kat => K.typen.find(x => x.kat === kat)?.typ;
const rg = G.geraeteverzeichnis({ geraete: [{ bez: 'Sonst', typ: 'gibtsnicht' }, { bez: 'N', typ: tk('netzteil') }, { bez: 'S', typ: tk('signalgeber') }, { bez: 'Mod', typ: tk('modul') }, { bez: 'So', typ: tk('sonder') }, { bez: 'FBF', typ: tk('fwp') }, { bez: 'Z', typ: tk('zentrale') }], katalog: K });
t(rg.map(z => z[1]).filter(Boolean).join() === 'Z,FBF,N,So,Mod,S,Sonst', 'D2 (seit 16.12. gegliedert): Sortierung Zentrale, FWP, Netzteil, Sonder, Modul, Signalgeber, Sonstige', rg.map(z => z[1]));

// Task D4 (Fix): Steuergruppe aus einem Gerät mit Haken, ÜE aus einem Gerät fwp/ÜE
{ const V = [{ gruppe: 'Lüftung' }, { gruppe: ' Klappe NORD ' }];
  const s1 = G.steuerAusGeraet({ kat: 'modul', bez: ' Steuerung Aufzug ', anz: '2', alsSteuer: true }, V);
  t(s1 && s1.gruppe === 'Steuerung Aufzug' && s1.art === 'Sonstiges' && s1.anz === '2' && !('id' in s1), 'Steuergruppe aus Gerät: Bezeichnung, Sonstiges, Anzahl (ohne id)', s1);
  const s2 = G.steuerAusGeraet({ kat: 'modul', bez: 'Neu', anz: '', alsSteuer: true }, V);
  t(s2 && !('anz' in s2), 'leere Anzahl: Feld anz fehlt', s2);
  t(G.steuerAusGeraet({ bez: 'LÜFTUNG  ', alsSteuer: true }, V) === null && G.steuerAusGeraet({ bez: 'klappe nord', alsSteuer: true }, V) === null, 'Name schon vorhanden (Groß-/Kleinschreibung, Leerzeichen egal): keine Steuergruppe');
  t(G.steuerAusGeraet({ bez: 'X', alsSteuer: false }, V) === null && G.steuerAusGeraet({ bez: '  ', alsSteuer: true }, V) === null && G.steuerAusGeraet(null, V) === null, 'ohne Haken bzw. ohne Bezeichnung: keine Steuergruppe');
  // P1.10 (Liste 15.12.2026, D4): Gerät merkt sich die Id seiner Steuergruppe (steuerId)
  const r1 = G.steuerAusGeraet({ bez: 'Lüftung neu', alsSteuer: true, steuerId: 's1' }, [{ id: 's1', gruppe: 'Lüftung' }]);
  t(r1 && r1.id === 's1' && r1.gruppe === 'Lüftung neu', 'Umbenennen: gemerkte Steuergruppe wird geändert (gleiche Id)', r1);
  const r1a = G.steuerAusGeraet({ bez: 'Lüftung neu', alsSteuer: true, steuerId: 's1', anz: '3' }, [{ id: 's1', gruppe: 'Lüftung', art: 'Lüftung', orte: 'A' }]);
  t(r1a && r1a.art === 'Lüftung' && r1a.orte === 'A' && r1a.anz === '3', 'Umbenennen behält die übrigen Angaben der Gruppe, Anzahl aus dem Gerät', r1a);
  t(G.steuerAusGeraet({ bez: 'lüftung ', alsSteuer: true, steuerId: 's1' }, [{ id: 's1', gruppe: 'Lüftung' }]) === null, 'Name unverändert: nichts zu tun');
  t(G.steuerAusGeraet({ bez: 'Klappe', alsSteuer: true, steuerId: 's1' }, [{ id: 's1', gruppe: 'Lüftung' }, { id: 's2', gruppe: 'Klappe' }]) === null, 'neuer Name gehört schon einer anderen Gruppe: keine Dublette');
  const W = [{ id: 's1', gruppe: 'Lüftung', weg: true }];
  t(G.steuerAusGeraet({ bez: 'Lüftung', alsSteuer: true, steuerId: 's1' }, W, { alsSteuer: true }) === null, 'gelöschte Gruppe (weg) kommt beim erneuten Speichern nicht zurück');
  t(G.steuerAusGeraet({ bez: 'Lüftung', alsSteuer: true, steuerId: 's1' }, [], { alsSteuer: true }) === null, 'entfernte Gruppe (nicht mehr in der Liste) kommt nicht zurück');
  const r2 = G.steuerAusGeraet({ bez: 'Lüftung', alsSteuer: true, steuerId: 's1' }, W, { alsSteuer: false });
  t(r2 && !r2.id && r2.gruppe === 'Lüftung' && r2.art === 'Sonstiges', 'Haken erneut gesetzt: neue Gruppe (Id vergibt der Aufrufer)', r2);
  t(G.steuerAusGeraet({ bez: 'X', alsSteuer: false, steuerId: 's1' }, [{ id: 's1', gruppe: 'Y' }]) === null, 'ohne Haken: gemerkte Gruppe bleibt unverändert');
  // P1.11 (Review P1.10): Umbenennen mit gelöschter Anzahl übernimmt die alte Anzahl nicht
  const r3 = G.steuerAusGeraet({ bez: 'Lüftung neu', alsSteuer: true, steuerId: 's1', anz: '' }, [{ id: 's1', gruppe: 'Lüftung', art: 'Lüftung', anz: '3', orte: 'A' }]);
  t(r3 && r3.gruppe === 'Lüftung neu' && !('anz' in r3) && r3.orte === 'A' && r3.art === 'Lüftung', 'Umbenennen bei geleerter Anzahl: Feld anz entfällt, Übriges bleibt', r3);
  t(G.istUeGeraet({ kat: 'fwp', unterart: 'ÜE' }) && !G.istUeGeraet({ kat: 'fwp', unterart: 'FSD' }) && !G.istUeGeraet({ kat: 'modul', unterart: 'ÜE' }) && !G.istUeGeraet(null), 'ÜE-Gerät erkannt (nur fwp/ÜE)'); }

// Final-Review Paket E: Inspire-Module mit mehreren Kanälen (je Kanal ein Teilnehmer) zählen einmal je Zentrale, Ring und Adresse
{ const kanal = (ka, rolle = 'steuerung') => ({ zentrale: '1', ring: '1', adresse: '7', rolle, typ: 'M710', kanal: ka });
  const V = G.geraeteverzeichnis({ teilnehmer: [kanal(1), kanal(2), kanal(3, 'eingang'), { ...kanal(1), adresse: '8' }, { ...kanal(1), ring: '2' }, { zentrale: '1', ring: '1', rolle: 'steuerung', typ: 'M710' }], katalog: K });
  t(V.reduce((s, z) => s + +z[0], 0) === 4, 'Modul mit drei Kanälen zählt einmal; andere Adresse/Ring bzw. ohne Adresse je einzeln', V); }
// Abschluss-Review Paket D (15.12.2026)
{ // (2) Module: Ringlisten sind maßgeblich – Geräte kat modul zählen nur ohne Ringliste; Netzteile (kat netzteil) zählen weiter
  const mod = { anz: '2', kat: 'modul', bez: 'Koppler', hersteller: 'Esser', typ: '808623' };
  const ohneRing = G.geraeteverzeichnis({ geraete: [mod], katalog: K });
  t(ohneRing.length === 1 && ohneRing[0][0] === '2' && ohneRing[0][3] === '808623', 'R2: ohne Ringliste zählt das Modul aus der Geräteliste', ohneRing);
  const mitRing = G.geraeteverzeichnis({ geraete: [mod], teilnehmer: [{ rolle: 'modul', typ: '808623', adresse: '5' }], katalog: K });
  t(mitRing.reduce((s, z) => s + +z[0], 0) === 1 && mitRing[0][1] === 'Modul', 'R2: mit Ringliste nur die Module der Ringliste (Gerät kat modul nicht doppelt)', mitRing);
  const ohneKatModul = G.geraeteverzeichnis({ geraete: [{ anz: '1', bez: 'Koppler alt', typ: '808623' }], teilnehmer: [{ rolle: 'melder', mg: 1, nr: 1, typ: 'X' }], katalog: K });
  t(!ohneKatModul.some(z => z[1] === 'Koppler alt'), 'R2: Altgerät ohne kat, dessen Typ ein Modul ist, zählt mit Ringliste ebenfalls nicht', ohneKatModul);
  const sonst = G.geraeteverzeichnis({ geraete: [{ anz: '1', kat: 'sonstige', bez: 'Koppler sonstig', typ: '808623' }], teilnehmer: [{ rolle: 'melder', mg: 1, nr: 1, typ: 'X' }], katalog: K });
  t(!sonst.some(z => z[1] === 'Koppler sonstig'), 'R2: Gerät kat „sonstige“ mit Modul-Typ zählt mit Ringliste nicht (wie ohne kat)', sonst);
  const nt = G.geraeteverzeichnis({ geraete: [{ anz: '1', kat: 'netzteil', bez: 'NT alt', typ: 'BNW562' }], teilnehmer: [{ rolle: 'modul', typ: 'M' }], katalog: K });
  t(nt.some(z => z[1] === 'NT alt'), 'R2: vorhandenes Gerät kat netzteil zählt weiter', nt);
  // (3) Sortierung nach der eigenen Kategorie des Geräts zuerst
  const r3 = G.geraeteverzeichnis({ geraete: [{ kat: 'signalgeber', bez: 'Blitz', typ: 'frei' }, { kat: 'zentrale', bez: 'BMZ', typ: 'frei2' }, { kat: 'zentrale', bez: 'BMZ Typliste-fremd', typ: tk('netzteil') }], katalog: K });
  t(r3.map(z => z[1]).filter(Boolean).join() === 'BMZ,BMZ Typliste-fremd,Blitz', 'R3: Rang aus g.kat vor der Kategorie des Typs', r3.map(z => z[1]));
  // (4) typFinden mit Marke
  t(G.typFinden(K, 'FSE PZ')?.marke === 'Esser' && G.typFinden(K, 'FSE PZ', [], 'Securiton')?.marke === 'Hekatron' && G.typFinden(K, 'fbf 4000', [], 'IFAM')?.marke === 'IFAM' && G.typFinden(K, 'SDA 3000', [], 'kruse')?.marke === 'KRUSE', 'R4: typFinden bevorzugt die Marke');
  t(G.typFinden(K, 'FSE PZ', [], 'Firma X')?.marke === 'Esser' && G.typFinden(K, 'BNW562', [], 'Esser')?.marke === 'Hertek', 'R4: ohne Treffer der Marke der erste Treffer');
  const r4 = G.geraeteverzeichnis({ geraete: [{ anz: '1', hersteller: 'Hekatron', typ: 'FSE PZ' }], katalog: K });
  t(r4[0][1] === 'Freischaltelement Profilzylinder' && r4[0][2] === 'Hekatron', 'R4: Geräteverzeichnis nimmt den Typ der Marke des Geräts', r4);
  // (5) Melder: Hersteller der Anlage, wenn der Typ aus dem Import kommt
  const ent5 = { gruppen: { 1: { mg: 1, art: 'ORM', melder: { 1: { nr: 1 }, 2: { nr: 2 } } } } };
  const r5 = G.geraeteverzeichnis({ entwurf: ent5, teilnehmer: [{ rolle: 'melder', mg: 1, nr: 1, typ: 'XY 123' }], katalog: K, hersteller: 'Esser', melderName: x => x });
  t(r5.find(z => z[3] === 'XY 123')?.[2] === 'Esser' && r5.find(z => /Typ unbekannt/.test(z[3]))?.[2] === '', 'R5: Melder mit Importtyp → Hersteller der Anlage; Typ unbekannt → leer', r5);
  const r5b = G.geraeteverzeichnis({ entwurf: ent5, teilnehmer: [{ rolle: 'melder', mg: 1, nr: 1, typ: 'XY 123' }], katalog: K, melderName: x => x });
  t(r5b.find(z => z[3] === 'XY 123')?.[2] === '', 'R5: Hersteller der Anlage unbekannt → leer', r5b);
  // (6) Altgeräte ohne kat: Kategorie/Unterart für das Blockschaltbild ableiten, nicht zurückschreiben
  const alt = [{ bez: 'Schlüsseldepot', typ: 'FSD basic PZ' }, { bez: 'FAT/FBF am Eingang', typ: '' }, { bez: 'ÜE Telekom', typ: 'xy' }, { bez: 'FSD-Heizung', typ: '' },
    { bez: 'Feuerwehr-Blitzleuchte', kat: 'sonstige' }, { bez: 'Sonstwas', typ: '' }, { kat: 'modul', bez: 'FSD-Koppler' }, { kat: 'sonstige', bez: 'Freischaltelement' }];
  const kopie = JSON.stringify(alt), D = G.fwpAbleiten(alt, K, []);
  t(JSON.stringify(alt) === kopie, 'R6: Ableitung schreibt nicht zurück');
  t(D[0].kat === 'fwp' && D[0].unterart === 'FSD', 'R6: Typ aus der Typliste → fwp/FSD', D[0]);
  t(D[1].kat === 'fwp' && D[1].unterart === 'FIBS', 'R6: FAT und FBF in der Bezeichnung → FIBS', D[1]);
  t(D[2].unterart === 'ÜE' && D[3].unterart === 'FSD-Heizung' && D[7].unterart === 'FSE', 'R6: ÜE, FSD-Heizung, FSE über den Namen', [D[2], D[3], D[7]]);
  t(D[4].kat === 'signalgeber' && !D[5].kat && D[6].kat === 'modul' && !D[6].unterart, 'R6: Blitzleuchte → signalgeber; unbekannt bleibt; gesetzte Kategorie bleibt', [D[4], D[5], D[6]]);
}
// Lastenheft 16.12.2026 (4.4 F4): Artikel zuordnen – Artikelnummer, Typ normalisiert, Synonyme; kein Raten
{ const A = (x) => G.artikelZuordnen(x, K);
  t(K.kategorien.melder && K.typen.some(x => x.kat === 'melder' && x.typ === 'MTD 533X'), 'Katalog: Kategorie melder mit Hekatron-Meldern');
  const a = A({ marke: 'Hekatron', typ: 'MTD-533X-05' }), b = A({ marke: 'Hekatron', typ: 'MCP 535X' }), c = A({ typ: 'BX-REL4' });
  t(a.treffer?.typ === 'MTD 533X' && a.grund === 'typ' && b.treffer?.kat === 'melder' && c.treffer?.kat === 'modul', 'MTD-533X-05 → MTD 533X; MCP 535X; BX-REL4', [a, b, c]);
  t(A({ typ: 'ASD-535-1/3' }).treffer?.typ === 'ASD 535-1', 'ASD-535-1/3 → ASD 535-1 (Synonym)', A({ typ: 'ASD-535-1/3' }));
  t(A({ artnr: '809041.01' }).grund === 'artnr' && A({ artnr: '809041.01' }).treffer.typ === 'ES Line', 'Artikelnummer exakt');
  t(A({ typ: 'Gibtsnicht 99' }).treffer === null && A({ typ: '' }).treffer === null, 'unbekannter Typ → null');
  t(A({ marke: 'Hekatron', typ: 'MTD-533X-05' }).treffer.vds === '' && A({ marke: 'Hekatron', typ: 'MTD-533X-05' }).treffer.unsicher === true, 'neue Melder ohne VdS-Nr., „zu prüfen“'); }
// Recherche F5/F6 vom 16.12.2026 (Schraner) und Nebenfunde, eingepflegt 18.12.2026
{ const f = (marke, typ) => K.typen.filter(x => x.marke === marke && x.typ === typ);
  const S = K.typen.filter(x => x.marke === 'Schraner'), doppelt = K.typen.map(x => `${x.kat}|${x.marke}|${x.typ}`).filter((k, i, a) => a.indexOf(k) !== i);
  t(S.length >= 53 && !doppelt.length, 'Schraner: alle 53 Typen der Recherche, kein Typ doppelt', { n: S.length, doppelt });
  t(K.typen.filter(x => x.kat === 'fwp').every(x => K.unterarten.fwp.includes(x.unterart)), 'jede Feuerwehrperipherie hat eine bekannte Unterart', K.typen.filter(x => x.kat === 'fwp' && !K.unterarten.fwp.includes(x.unterart)).map(x => x.typ));
  t(f('Schraner', 'FSE-PZ')[0]?.vds === 'G 103055' && !f('Schraner', 'FSE-PZ')[0]?.unsicher && f('Schraner', 'FSD-AD')[0]?.vds === 'G 103057' && f('Schraner', 'FSD-AD')[0]?.unterart === 'SDA'
    && f('Schraner', 'SDS-ES2-FS')[0]?.vds === 'G 102068' && f('Schraner', 'FBF-260')[0]?.vds === 'G 203012', 'belegt: FSE-PZ, FSD-AD, SDS-ES2-FS, FBF-260 ohne „unsicher“');
  t(['FSD-S3-plus5', 'FSD-S3-DFplus5', 'FSD-S3-SIplus5', 'FSD-S3-SI-MF 2m', 'FSD-S3-FHplus5', 'FSD-S3-FSplus5'].every(x => f('Schraner', x)[0]?.vds === 'G 102041' && f('Schraner', x)[0].unsicher === true)
    && ['SDS-ES3-FH', 'SDS-ES3-FS'].every(x => f('Schraner', x)[0]?.vds === 'G 104079' && f('Schraner', x)[0].unsicher) && f('Schraner', 'FSE-PZ-AP')[0]?.vds === 'G 103055' && f('Schraner', 'FSE-PZ-AP')[0].unsicher, 'Herstellerangaben: eingetragen mit „unsicher“');
  t(!f('Schraner', 'FSE-A')[0]?.vds && !f('Schraner', 'FAT-S')[0]?.vds && f('Schraner', 'FPG-SL')[0]?.kat === 'signalgeber' && f('Schraner', 'FKT-D-90')[0]?.unterart === 'FIBS', 'ohne Beleg und ohne Herstellerangabe: keine VdS-Nr.; Signalleuchte als Signalgeber');
  t(f('Hekatron', 'B5-EPI-FAT')[0]?.vds === 'G 211102' && f('Hekatron', 'B5-EPI-FAT')[0]?.oem === 'Schrack' && f('KRUSE', 'Einsatzschlüsseldepot')[0]?.vds === 'G 126007' && f('Esser', 'FAT (DIN 14662)')[0]?.vds === 'G 205076' && f('Esser', 'FAT (DIN 14662)')[0].unsicher
    && /abgekündigt/.test(f('Notifier', 'FAT 4000 INSPIRE')[0]?.bez), 'Nebenfunde: Schrack als Hersteller des B5-EPI-FAT, Kruse-Depot, Esser-FAT, Notifier FAT 4000 abgekündigt'); }

// ---------- Import & Zentrale (Plan 20.12.2026, Task 1): Baugruppen der Zentrale
{ const B = (m, typ) => K.typen.find(x => x.kat === 'zentrale' && x.unterart === 'Baugruppe' && x.marke === m && x.typ === typ);
  t(K.unterarten?.zentrale?.includes('Zentrale') && K.unterarten.zentrale.includes('Baugruppe'), 'Unterarten der Zentrale', K.unterarten?.zentrale);
  const AN = [['Hekatron', 'B8-DXI2', '20-1000012-01-01'], ['Hekatron', 'B8-SXI8', '20-1000010-01-03'], ['Hekatron', 'B8-BAF', '20-1000011-01-04'], ['Hekatron', 'B8-NET2-485', '20-1000033-01-01'],
    ['Hekatron', 'B8-NET2-FX4', '20-1000030-01-01'], ['Hekatron', 'B9-NET-FX4', '20-1100030-01-01'], ['Hekatron', 'B9-DXI2', '20-1100010-01-01'], ['Hekatron', 'B8-MMI-CIP', '20-1220103-01-02'],
    ['Esser', 'esserbus-PLus-Modul', '787531'], ['Esser', 'Ringmodul', '784842'], ['Esser', 'essernet-Modul 62,5 kBd', '784841.10']];
  for (const [m, typ, an] of AN) t(B(m, typ)?.artnr === an, `Baugruppe ${m} ${typ} mit Art.-Nr. ${an}`, B(m, typ));
  t(['B8-PSU', 'B9-PSU'].every(x => B('Hekatron', x)?.rolle === 'netzgeraet'), 'Netzgeräte der Zentrale');
  t(['B8-MCU', 'B9-BCU-X2', 'B9-BCU-X1F', 'B10-CPU-X1'].every(x => B('Hekatron', x)?.rolle === 'cpu'), 'Hauptrechner der Zentrale');
  t(B('Hekatron', 'B8-MCU')?.gen === 'B8' && B('Hekatron', 'B9-BCU-X2')?.gen === 'B9' && B('Hekatron', 'B10-CPU-X1')?.gen === 'B10', 'Generation an der CPU');
  const Z = typ => K.typen.find(x => x.kat === 'zentrale' && x.typ === typ);
  // Timon 20.12.2026 (abends): Hekatron-Zentralen sind nur Integral MX/CX/BX und Integral EvoxX MX/CX/BX; die bisherigen Typen (Teilzentralen) sind Baugruppen
  const HZ = K.typen.filter(x => x.kat === 'zentrale' && x.unterart === 'Zentrale' && x.marke === 'Hekatron').map(x => x.typ).sort();
  t(JSON.stringify(HZ) === JSON.stringify(['Integral BX', 'Integral CX', 'Integral EvoxX BX', 'Integral EvoxX CX', 'Integral EvoxX MX', 'Integral MX']), 'Hekatron: genau sechs Zentralen', HZ);
  t(['B8-SCU-2', 'B8-SCU-C-2', 'B8-SCU-CP-2', 'B9-X2-2', 'B9-X2-C-2', 'B9-X2-CP-2', 'B9-X1F-C-2 DE01', 'B10-X1-C-2 DE01'].every(x => Z(x)?.unterart === 'Baugruppe' && Z(x)?.rolle === 'teilzentrale'), 'bisherige Typen sind Baugruppen (Teilzentrale)');
  t(Z('Integral EvoxX MX')?.gen === 'B8' && Z('Integral EvoxX MX')?.akku?.ah === 45 && Z('Integral EvoxX CX')?.gen === 'B9' && Z('Integral EvoxX CX')?.akku?.ah === 18 && Z('Integral EvoxX BX')?.gen === 'B10' && Z('Integral EvoxX BX')?.akku?.ah === 7.2, 'EvoxX MX/CX/BX: Generation und Akkus');
  t(G.typenFuer(K, { kat: 'zentrale', unterart: 'Zentrale', hersteller: 'Hekatron' }).length === 6, 'Auswahl „Zentralentyp“: sechs Hekatron-Zentralen');
  t(Z('B8-SCU-2')?.gen === 'B8' && Z('B8-SCU-2')?.akku?.anz === 2 && Z('B8-SCU-2')?.akku?.ah === 45, 'EvoxX M: Generation B8, Akkus 2 × 45 Ah', Z('B8-SCU-2'));
  t(Z('B9-X2-2')?.gen === 'B9' && Z('B9-X2-2')?.akku?.ah === 18 && Z('B9-X1F-C-2 DE01')?.akku?.ah === 18 && Z('B10-X1-C-2 DE01')?.akku?.ah === 7.2, 'EvoxX C/CA/B: Akkugröße');
  t(K.typen.filter(x => x.kat === 'zentrale' && !x.unterart).length === 0, 'jede Zentrale hat eine Unterart');
  t(['808623', '808613.10', '808621'].every(an => K.typen.find(x => x.artnr === an)?.fremdversorgung === true), 'Koppler mit Fremdversorgung markiert');
  t(G.artikelZuordnen({ marke: 'Hekatron', typ: 'B9-PSU' }, K).treffer?.rolle === 'netzgeraet', 'Zuordnung B9-PSU');
  t(G.artikelZuordnen({ marke: 'Esser', typ: '4Gr/2Rel' }, K).treffer?.artnr === '808613.10', 'Synonym Esser 4Gr/2Rel');
  t(G.artikelZuordnen({ marke: 'Esser', typ: 'Alarm.' }, K).treffer?.artnr === '808623' && G.artikelZuordnen({ marke: 'Esser', typ: 'FCT LP' }, K).treffer?.artnr === '808621', 'Synonyme Esser Alarm./FCT LP'); }

// ---------- Import & Zentrale (Task 7): Hauptzentrale, mehrere Zentralen im Geräteverzeichnis
{ const ZA = { id: 'gA', kat: 'zentrale', unterart: 'Zentrale', bez: 'BMZ', hersteller: 'Hekatron', typ: 'B8-SCU-2', znr: '1', haupt: true, sw: '5.2' },
    ZB = { id: 'gB', kat: 'zentrale', unterart: 'Zentrale', bez: 'BMZ', hersteller: 'Hekatron', typ: 'B9-X2-2', znr: '2' },
    BG = { id: 'gC', kat: 'zentrale', unterart: 'Baugruppe', bez: 'Ringmodul', hersteller: 'Hekatron', typ: 'B8-DXI2', znr: '2', steckplatz: '3' },
    ALT = { id: 'gD', kat: 'zentrale', bestandteil: true, bez: 'Bestandteil', typ: 'X', znr: '1' };
  const L = G.hauptzentraleSetzen([ZA, ZB, BG, ALT], 'gB');
  t(L.filter(g => g.haupt).map(g => g.id).join() === 'gB', 'Hauptzentrale umgesetzt: nur B', L);
  t(G.hauptzentraleSetzen([ZA, ZB], 'gC').filter(g => g.haupt).map(g => g.id).join() === 'gA', 'Baugruppe kann nicht Hauptzentrale sein → bleibt A');
  t(G.hauptzentraleSetzen([{ ...ZA, haupt: false }, ZB]).filter(g => g.haupt).map(g => g.id).join() === 'gA', 'ohne Auswahl und ohne Hauptzentrale → erste Zentrale');
  t(G.hauptzentraleSetzen([ZA, { ...ZB, haupt: true }]).filter(g => g.haupt).map(g => g.id).join() === 'gA', 'zwei Hauptzentralen ohne Auswahl → die erste bleibt');
  t(G.hauptzentraleSetzen([BG]).every(g => !g.haupt) && G.hauptzentraleSetzen([]).length === 0, 'ohne Zentrale keine Hauptzentrale');
  t(G.hauptzentraleSetzen([ZA, ZB], 'gB')[0] !== ZA && ZA.haupt === true, 'rein: Eingabe unverändert');
  const az = G.anlageZentrale(L);
  t(az?.hersteller === 'Hekatron' && az.modell === 'B9-X2-2', 'Anlage: Hersteller/Modell aus der Hauptzentrale', az);
  t(G.anlageZentrale([ZA]).firmware === '5.2' && G.anlageZentrale([BG]) === null && G.anlageZentrale([]) === null, 'Firmware aus der Hauptzentrale; ohne Zentrale null');
  t(G.istBaugruppe(BG) && G.istBaugruppe(ALT) && !G.istBaugruppe(ZA) && !G.istBaugruppe({ kat: 'modul' }), 'Baugruppe erkannt (unterart oder bestandteil)');
  const zf = G.zentraleFelder({ hersteller: 'Esser', modell: 'IQ8', firmware: '1.0' }, L);
  t(zf.hersteller === 'Hekatron' && zf.modell === 'B9-X2-2' && !('firmware' in zf), 'Abschluss: Hersteller/Modell aus der Hauptzentrale, Firmware nur wenn leer', zf);
  t(Object.keys(G.zentraleFelder({ hersteller: 'Hekatron', modell: 'B8-SCU-2' }, [ZA])).join() === 'firmware' && Object.keys(G.zentraleFelder({}, [BG])).length === 0, 'nur Abweichungen; ohne Zentrale nichts');
  const UE = G.hauptzentraleSetzen([ZA, { ...ZB, haupt: true }]);   // Bestand A ist Hauptzentrale, Entwurf bringt B mit Haken ohne Auswahl
  t(UE.filter(g => g.haupt).length === 1 && UE[0].haupt, 'Übernahme: bestehende Hauptzentrale bleibt die einzige');
  const V = G.geraeteverzeichnis({ geraete: [BG, ZA, ZB, { ...BG, id: 'gE', znr: '1' }], katalog: K });
  const bez = V.map(z => z[1]);
  t(bez.indexOf('BMZ – Zentrale 1 (Hauptzentrale)') === 0 && bez.indexOf('BMZ – Zentrale 2') > 0, 'zwei Zentralen: eigene Abschnitte, Hauptzentrale benannt', V);
  const i1 = bez.indexOf('BMZ – Zentrale 1 (Hauptzentrale)'), i2 = bez.indexOf('BMZ – Zentrale 2');
  t(bez[i1 + 1] === 'Ringmodul' && V[i1 + 2][1] === '' && bez[i2 + 1] === 'Ringmodul', 'Baugruppen unter ihrer Zentrale, Leerzeile zwischen den Zentralen', V);
  const PSU = { id: 'gP', kat: 'zentrale', unterart: 'Baugruppe', bez: 'Netzgerät', hersteller: 'Hekatron', typ: 'B9-PSU', znr: '1', sn: '4711' };
  const VN = G.geraeteverzeichnis({ geraete: [ZA, PSU], netz: [{ ort: 'Netzgerät Zentrale 1', typ: 'B9-PSU', bg: '4711' }, { ort: 'UV', typ: 'BNW562' }], katalog: K });
  t(VN.filter(z => z[3] === 'B9-PSU').length === 1 && VN.some(z => z[3] === 'BNW562'), 'Netzgerät der Zentrale nur einmal gezählt (Baugruppe, nicht nochmals als Netzteil)', VN);
  const V1 = G.geraeteverzeichnis({ geraete: [ZA, { ...BG, znr: '' }], katalog: K });
  t(V1[0][1] === 'BMZ' && V1.length === 2, 'eine Zentrale: ohne Zusatz und ohne Leerzeile', V1); }
console.log(`geraete: ${ok} ok, ${nok} Fehler`);
if (nok) process.exit(1);
