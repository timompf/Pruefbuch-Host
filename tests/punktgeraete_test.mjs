// Prüfpunkte folgen der Geräteliste (Entwurf 29.12.2026, Gerätetabelle) – web/js/punktgeraete.js. Aufruf: node tests/punktgeraete_test.mjs
import path from 'path'; import { readFileSync } from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const P = await import(pathToFileURL(BASIS + '/web/js/punktgeraete.js').href);
const KAT = JSON.parse(readFileSync(BASIS + '/web/katalog.json', 'utf8')), TYP = JSON.parse(readFileSync(BASIS + '/web/geraetetypen.json', 'utf8'));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const a = (L, x = {}) => ({ typ: 'BMA', geraeteliste: L, ...x }), f = (L, x) => P.geraeteStand(a(L, x)).fehlt.map(r => r.id).join(), fwp = (u, x = {}) => ({ kat: 'fwp', unterart: u, ...x }), sig = bez => ({ kat: 'signalgeber', bez });

// Alle Prüfpunkte der Regeln gibt es im Katalog
const alle = JSON.stringify(KAT); for (const r of P.REGELN) { for (const id of r.punkte) t(alle.includes(`"${id}"`), `Prüfpunkt ${id} (${r.name}) im Katalog`);
  for (const id of r.ibn) { const [s, p] = id.split('/'); t(KAT.ibn.BMA.abschnitte.find(x => x.id === s)?.p.some(x => x[0] === p), `IBN-Punkt ${id} (${r.name}) im Katalog`); } }

t(P.geraeteStand({ typ: 'EMA' }) === null, 'nur bei der BMA');
t(f([]) === '' && f([{ kat: 'zentrale', bez: 'BMZ' }]) === '', 'nichts bzw. nur die Zentrale erfasst: kein Prüfpunkt entfällt');
t(f([fwp('FAT')]) === 'FBF,FSD,SDA,FSDH,FSE', 'nur FAT erfasst: übrige Feuerwehrperipherie fehlt, Signalgeber bleiben', f([fwp('FAT')]));
t(f([fwp('FIBS'), fwp('FSD'), fwp('FSE')]) === '', 'FIBS zählt als FAT und FBF, FSD deckt Adapter und Heizung');
t(f([fwp('FAT', { weg: true })]) === '' && f([fwp('FAT', { entfernen: true })]) === '', 'entfernte Geräte zählen nicht');
t(f([sig('Blitzleuchte 24 V')]) === 'AKU' && f([sig('Mehrtonsirene')]) === 'OPT' && f([sig('Kombisignalgeber')]) === '' && f([sig('Signalgeber Flur')]) === '', 'Signalgeber akustisch/optisch, unklare gelten als beides');
t(f([], { glk_signalgeber: true }) === 'AKU,OPT' && f([sig('Blitzleuchte')], { glk_signalgeber: true }) === 'AKU', '„keine vorhanden“; ein eingetragenes Gerät geht vor');
t(f([], { glk_sonder: true }) === 'SON' && f([], { glk_sonder: true, gruppen: [{ mg: 1, art: 'ASR' }] }) === '', 'Sondermelder: nur ausdrücklich, Meldegruppen zählen');
t(f([sig('Blitzleuchte')], { tn_1_1: [{ rolle: 'signalgeber' }] }) === '', 'Signalgeber am Ring gelten als vorhanden');
t(f([{ bez: 'FSD Eingang' }]).includes('FAT') && !f([{ bez: 'FSD Eingang' }]).includes('FSD,'), 'Altgerät ohne Kategorie zählt nach dem Namen', f([{ bez: 'FSD Eingang' }]));
const st = P.geraeteStand(a([fwp('FAT')])); t(P.punktOhneGeraet(st, 'p33423a27')?.id === 'FSD' && P.punktOhneGeraet(st, 'p5b5fb1c9') === null && P.ibnOhneGeraet(st, 'feuerwehr/f09')?.id === 'FSE' && P.punktOhneGeraet(null, 'x') === null, 'Punkt → fehlendes Gerät');
t(st.gruppen.fwp === 'erfasst' && st.gruppen.signalgeber === 'offen', 'Stand je Gruppe');
const falsch = TYP.typen.filter(x => x.kat === 'signalgeber').filter(x => { const r = P.signalArt(x), b = x.bez; return (/^Blitzleuchte|Ringbus-Blitz/.test(b) && (r.a || !r.o)) || (/^(Akustischer|Mehrtonsirene|Starktonsirene)/.test(b) && (!r.a || r.o)) || (/Sirene.*Blitz/.test(b) && !(r.a && r.o)); });
t(!falsch.length, 'Signalgeber der Typliste richtig eingeordnet', falsch.slice(0, 4));

// Ergänzen
t(P.ohneNachGeraet(['p9439806a', 'x'], [fwp('FSD')]).join() === 'x' && P.ohneNachGeraet(['x'], [fwp('FSD')]) === null, 'neues FSD hebt den Merker „nicht vorhanden“ auf');
const z = { id: 'g1', kat: 'zentrale', unterart: 'Zentrale', bez: 'BMZ' };
t(P.netzteilZu(z, [], 'BMZ')?.zentrale === 'g1' && P.netzteilZu(z, [{ id: 'n', ort: 'BMZ' }]) === null && P.netzteilZu(z, [{ id: 'n', zentrale: 'g0' }])?.ort === 'BMZ' && P.netzteilZu({ ...z, unterart: 'Baugruppe' }, []) === null, 'internes Netzteil nur ohne freies Netzteil');
t(P.netzteilLeer({ auto: true, ort: 'BMZ' }) && !P.netzteilLeer({ auto: true, ah: '12' }) && !P.netzteilLeer({ ort: 'BMZ' }), 'leeres ergänztes Netzteil');
console.log(`Prüfpunkte aus Geräten: ${ok} ok, ${nok} Fehler`); process.exit(nok ? 1 : 0);
