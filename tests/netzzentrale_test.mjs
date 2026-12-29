// Netzteil ↔ Zentrale (29.12.2026): höchstens ein Netzteil je Zentrale. Aufruf: node tests/netzzentrale_test.mjs
const N = await import(new URL('../web/js/netzzentrale.js', import.meta.url)), G = await import(new URL('../web/js/geraete.js', import.meta.url));
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const wirft = f => { try { f(); return ''; } catch (e) { return e.message; } };
const Z1 = { id: 'z1', kat: 'zentrale', bez: 'BMZ Foyer', typ: 'Muster 1', znr: '1' }, Z2 = { id: 'z2', kat: 'zentrale', bez: 'BMZ Halle', znr: '2' }, B = { id: 'b1', kat: 'zentrale', unterart: 'Baugruppe', bez: 'Netzgerät', znr: '1', sn: '4711' }, D = { id: 'd1', kat: 'sonstige', bez: 'Drucker' };
const GL = [Z1, B, Z2, D], NL = [{ id: 'n1', ort: 'NT Foyer', zentrale: 'z1' }, { id: 'n2', ort: 'NT Keller' }];
t(N.zentralen(GL).map(g => g.id).join() === 'z1,z2', 'nur Zentralen, keine Baugruppen');
t(N.zentralen([{ ...Z1, entfernen: true }, Z2]).length === 1 && N.zentralen(null).length === 0, 'zum Entfernen vorgemerkt zählt nicht');
t(N.zentraleName(Z1, [Z1]) === 'BMZ Foyer' && N.zentraleName(Z2, GL) === 'BMZ Halle (Zentrale 2)' && N.zentraleName({ typ: 'X' }, []) === 'X', 'Name');
t(JSON.stringify(N.auswahl({ id: 'n2' }, GL, NL)) === JSON.stringify([{ id: 'z1', name: 'BMZ Foyer (Zentrale 1)', belegt: 'NT Foyer' }, { id: 'z2', name: 'BMZ Halle (Zentrale 2)', belegt: '' }]), 'belegte Zentrale ist benannt', N.auswahl({ id: 'n2' }, GL, NL));
t(N.auswahl({ id: 'n1' }, GL, NL)[0].belegt === '', 'eigene Verknüpfung belegt nicht');
t(/BMZ Foyer.*NT Foyer/.test(wirft(() => N.pruefen({ id: 'n2', zentrale: 'z1' }, GL, NL))) && !wirft(() => N.pruefen({ id: 'n1', zentrale: 'z1' }, GL, NL)) && !wirft(() => N.pruefen({ id: 'n2', zentrale: 'z2' }, GL, NL)) && !wirft(() => N.pruefen({ id: 'n2' }, GL, NL)), 'zweites Netzteil wird abgewiesen');
t(!!wirft(() => N.pruefen({ zentrale: 'z1' }, GL, NL)), 'auch ein neues ohne Id');
{ const L = [NL[0], { id: 'n3', zentrale: 'z1' }, { id: 'n4', zentrale: 'weg' }], R = N.bereinigen(L, GL); t(R[0].zentrale === 'z1' && !('zentrale' in R[1]) && !('zentrale' in R[2]) && N.bereinigen(NL, GL) === NL, 'bereinigen', R); }
{ const L = [{ id: 'n5', bg: '4711', znr: '1' }, { id: 'n6', bg: '4712', znr: '1' }, { id: 'n7', bg: '9', znr: '2' }, { id: 'n8' }], R = N.ausImport(L, GL); t(R.map(n => n.zentrale || '').join() === 'z1,,z2,' && N.ausImport(NL, GL) === NL, 'Import: erstes Netzgerät je Zentrale', R); }
t(N.zentraleVon({ zentrale: 'z2' }, GL) === Z2 && N.zentraleVon({ zentrale: 'weg' }, GL) === null, 'gelöschte Zentrale → keine Verknüpfung');
// Geräteverzeichnis: das Netzteil einer Zentrale ist Teil der Zentrale
{ const v = netz => G.geraeteverzeichnis({ geraete: [Z1], netz }).filter(z => z[1] === 'Netzteil'); t(v([{ id: 'n1', ort: 'x', zentrale: 'z1' }]).length === 0 && v([{ id: 'n1', ort: 'x' }]).length === 1 && v([{ id: 'n1', ort: 'x', zentrale: 'weg' }]).length === 1 && v([{ id: 'n1', bg: '1', typ: 'PSU', zentrale: 'z1' }]).length === 1, 'Geräteverzeichnis'); }
console.log(`netzzentrale_test: ${ok} Prüfungen bestanden`); if (nok) { console.log(nok + ' FEHLER'); process.exit(1); }
