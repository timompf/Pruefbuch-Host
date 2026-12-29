// Gerätetabelle (Entwurf 29.12.2026): jede Spalte filtert die übrigen – web/js/geraetewahl.js mit der Typliste web/geraetetypen.json. Aufruf: node tests/geraetewahl_test.mjs
import path from 'path'; import { readFileSync } from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const W = await import(pathToFileURL(BASIS + '/web/js/geraetewahl.js').href);
const K = JSON.parse(readFileSync(BASIS + '/web/geraetetypen.json', 'utf8'));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const T = W.alleTypen(K, [{ kat: 'modul', marke: 'Esser', typ: 'EIG-1', bez: 'Eigener Koppler' }]), o = { katalog: K, typen: T, hersteller: ['Bosch', 'Esser', 'Siemens'] };
const leer = { art: '', hersteller: '', typ: '', bez: '', anz: '', vds: '', auto: {} }, vor = (sp, q, z = {}) => W.vorschlaege(sp, q, { ...leer, ...z }, o), nimm = (z, sp, v, e) => W.nehmen({ ...leer, ...z }, sp, v, { ...o, e });

// Arten
t(W.artVon({ kat: 'fwp', unterart: 'FSD' }) === 'fwp/FSD' && W.artVon({ kat: 'zentrale' }) === 'zentrale/Zentrale' && W.artVon({ kat: 'zentrale', unterart: 'Baugruppe' }) === 'zentrale/Baugruppe' && W.artVon({}) === 'sonstige', 'Art aus Kategorie und Unterart');
t(W.artFinden('fsd', K) === 'fwp/FSD' && W.artFinden('schlüsseldepot feuerwehr', K) === 'fwp/FSD' && W.artFinden('sirene', K) === 'signalgeber' && W.artFinden('feuerwehr', K) === '', 'Art eintippen: Kürzel, ausgeschriebener Name, nicht eindeutig');
t(vor('art', '').liste[0].wert === 'zentrale/Zentrale' && !vor('art', '').liste.some(x => /netzteil/i.test(x.wert)), 'Arten beginnen mit der Zentrale, ohne Netzteil');
t(T.some(x => x.eigen && x.typ === 'EIG-1') && !T.some(x => x.kat === 'netzteil'), 'eigene Typen dabei, Netzteile nicht');

// Art und Hersteller filtern die Typen
const fsd = vor('typ', '', { art: 'fwp/FSD', hersteller: 'Hekatron' });
t(fsd.liste.length && fsd.liste.every(x => x.art === 'fwp/FSD') && fsd.liste.findIndex(x => x.fremd) > fsd.liste.findLastIndex(x => !x.fremd), 'FSD bei Hekatron: eigene Marke vorn, unabhängige Hersteller danach', fsd.liste.slice(0, 3));
t(fsd.filter.join() === 'FSD,Hekatron', 'Filter wird benannt', fsd.filter);
t(!fsd.liste.some(x => x.marke === 'Esser'), 'keine fremde Vertriebsmarke');
t(vor('typ', '', { hersteller: 'Securiton', art: 'zentrale/Zentrale' }).liste.every(x => x.marke === 'Hekatron'), 'Securiton gilt als Hekatron');
// Jede andere Reihenfolge geht auch: Typ zuerst, dann Hersteller und Art gefiltert
const h = vor('hersteller', '', { typ: 'FAT' }), a = vor('art', '', { hersteller: 'NSC' });
t(h.liste.length > 1 && h.liste.every(x => x.zahl > 0), 'Typtext filtert die Hersteller, mit Anzahl', h.liste);
t(a.liste.length && a.liste.every(x => x.zahl > 0) && a.liste.length < W.arten(K).length, 'Hersteller filtert die Arten', a.liste);
t(vor('hersteller', 'sie', { art: 'fwp/FSD' }).liste.some(x => x.wert === 'Siemens' && !x.zahl), 'andere bekannte Hersteller beim Tippen');
const b = vor('bez', 'blitz', { art: 'signalgeber', hersteller: 'Hertek' });
t(b.liste.length && b.liste.every(x => /blitz/i.test(x.titel)), 'Bezeichnung: Suche nach Wörtern', b.liste.slice(0, 2));
t(vor('vds', '103133').liste.some(x => x.typ === 'FSD basic PZ'), 'VdS-Nummer findet den Typ');
t(vor('typ', '', { art: 'modul', bez: 'Koppler Lüftung Nord' }).liste.length > 5, 'eigene Bezeichnung, die kein Typ kennt, filtert nicht');
t(vor('typ', 'schlüsseldepot kruse').liste.length > 0, 'im Feld Typ zählt auch die Bezeichnung');

// Typ übernehmen füllt den Rest
const e = fsd.liste.find(x => x.wert === 'FSD basic PZ' && !x.fremd), z = nimm({ art: 'fwp/FSD', hersteller: 'Hekatron' }, 'typ', e.wert, e);
t(z.bez === 'Schlüsseldepot Kruse (Profilzylinder)' && z.vds === 'G 103133' && z.hersteller === 'Hekatron' && z.auto.bez && z.auto.vds, 'Typ füllt Bezeichnung und VdS-Nummer', z);
const nurTyp = vor('typ', '766411').liste[0], z2 = nimm({}, 'typ', nurTyp.wert, nurTyp);
t(z2.art === 'signalgeber' && z2.hersteller === nurTyp.marke && z2.auto.art && z2.auto.hersteller, 'nur Typ gewählt: Art und Hersteller kommen mit', z2);
t(nimm({ bez: 'FSD Haupteingang' }, 'typ', e.wert, e).bez === 'FSD Haupteingang', 'eigene Bezeichnung bleibt');
t(nimm({ hersteller: 'Muster GmbH' }, 'typ', e.wert, e).hersteller === 'Muster GmbH', 'unbekannter eigener Hersteller bleibt');
const f = fsd.liste.find(x => x.fremd); t(nimm({ art: 'fwp/FSD', hersteller: 'Hekatron' }, 'typ', f.wert, f).hersteller === f.marke, 'Typ eines unabhängigen Herstellers setzt dessen Namen', f);
t(nimm({}, 'typ', 'fsd basic pz').typ === 'FSD basic PZ', 'eingetippter Typ wird erkannt'); t(nimm({}, 'typ', 'X 99').typ === 'X 99' && !nimm({}, 'typ', 'X 99').art, 'unbekannter Typ bleibt Text');
// Umentscheiden
t(W.vorschlaege('typ', '', z, o).liste.length === fsd.liste.length, 'Typ ändern: vom Typ gefüllte Spalten schränken nicht ein');
const z3 = W.nehmen(z, 'art', 'fwp/FAT', o); t(!z3.typ && !z3.bez && !z3.vds && z3.hersteller === 'Hekatron' && z3.art === 'fwp/FAT', 'andere Art: Typ mit seinen Angaben geht, Hersteller bleibt', z3);
const z4 = W.nehmen(z, 'hersteller', 'Esser', o); t(!z4.typ && !z4.bez && z4.hersteller === 'Esser' && z4.art === 'fwp/FSD', 'anderer Hersteller: Typ geht', z4);
t(W.nehmen({ ...z, bez: 'Meins', auto: { vds: true } }, 'hersteller', 'Esser', o).bez === 'Meins', 'eigene Bezeichnung bleibt beim Wechsel');
t(W.nehmen({ ...leer, typ: 'X 99', art: 'modul' }, 'hersteller', 'Esser', o).typ === 'X 99', 'eigener Typ bleibt beim Wechsel des Herstellers');
const bz = b.liste.find(x => !x.typ); if (bz) { const zb = nimm({ art: 'signalgeber' }, 'bez', bz.wert, bz); t(!zb.typ && zb.bez === bz.wert && W.vorschlaege('typ', '', zb, o).liste.length === W.passende(T, K, zb, 'typ').typen.length, 'Bezeichnung mehrerer Typen filtert weiter', zb); }

// Anlegen
const g = W.eintrag(z, K); t(g.kat === 'fwp' && g.unterart === 'FSD' && g.anz === '1' && g.typ === 'FSD basic PZ', 'Eintrag', g);
t(W.eintrag({ ...leer, art: 'fwp/FSE' }, K).bez === 'Freischaltelement', 'nur Art: Bezeichnung aus dem Namen');
t(W.fehlt(leer) && !W.fehlt({ ...leer, art: 'modul' }), 'leere Zeile lässt sich nicht anlegen');
t(W.artVon(W.eintrag(W.zeileAus({ kat: 'zentrale', bez: 'BMZ' }), K)) === 'zentrale/Zentrale', 'Gerät → Zeile → Gerät');
t(W.naechste(z, K).hersteller === 'Hekatron' && !W.naechste(z, K).art && !W.naechste({ hersteller: 'KRUSE' }, K).hersteller, 'nächste Zeile behält den Hersteller, nicht aber einen unabhängigen');
console.log(`Gerätewahl: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
