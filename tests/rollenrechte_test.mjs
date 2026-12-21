// Rollen und Vorgaben je Rolle (20.12.2026): web/js/rollenrechte.js – Regeln und Gleichstand mit server.py.
// Aufruf: node tests/rollenrechte_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import { execFileSync } from 'child_process';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RR = await import(pathToFileURL(BASIS + '/web/js/rollenrechte.js').href);
let ok = 0, fehl = 0;
const t = (b, n, x) => { if (b) { ok++; console.log('  ok  ' + n); } else { fehl++; console.log('  FEHLER ' + n, x === undefined ? '' : JSON.stringify(x)); } };
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

t(RR.stufeVon('Monteur') === 1 && RR.stufeVon('Techniker') === 1 && RR.stufeVon('Administrator') === 3 && RR.stufeVon('Gast') === -1, 'Stufen: Monteur wie Techniker, Unbekanntes -1');
t(!RR.vorgabe('Monteur').taetig.includes('inbetriebnahme') && RR.vorgabe('Techniker').taetig.includes('inbetriebnahme'), 'Vorgabe: Inbetriebnahme nicht für Monteur, aber für Techniker');
t(!RR.vorgabe('Techniker').taetig.includes('auftraege') && RR.vorgabe('Projektleiter').taetig.includes('auftraege'), 'Vorgabe: Aufträge erst ab Projektleiter (wie bisher)');
const E = { Monteur: { taetig: ['inbetriebnahme', 'quatsch'], stamm: ['objekt', 'quatsch'] }, Techniker: { stamm: [] } };
t(gleich(RR.vorgabe('Monteur', E), { taetig: ['inbetriebnahme'], stamm: ['objekt'] }), 'Einstellung ersetzt die Vorgabe, Unbekanntes fällt weg', RR.vorgabe('Monteur', E));
t(gleich(RR.vorgabe('Techniker', E).stamm, []) && RR.vorgabe('Techniker', E).taetig.includes('wartung'), 'Einstellung nur für Stammdaten: Tätigkeiten bleiben bei der Vorgabe');
t(!RR.darfStamm({ rolle: 'Monteur' }, 'anlage') && RR.darfStamm({ rolle: 'Techniker' }, 'anlage') && RR.darfStamm({ rolle: 'Administrator' }, 'kunde', { Administrator: { stamm: [] } }), 'darfStamm: Monteur nein, Techniker ja, Administrator immer');
t(RR.darfStamm({ rolle: 'Monteur', rechte: { stamm: ['kunde'] } }, 'kunde') && !RR.darfStamm({ rolle: 'Techniker', rechte: { stamm: [] } }, 'kunde'), 'darfStamm: eigene Liste des Kontos geht vor');
t(!RR.darfStamm({ rolle: 'Benutzer', rechte: { stamm: ['kunde'] } }, 'kunde'), 'darfStamm: Benutzer liest nur');

// Gleichstand mit server.py
const py = `import sys, json; sys.path[:0] = [${JSON.stringify(BASIS)}, ${JSON.stringify(BASIS + '/lib')}]; import server as S
print(json.dumps({"rollen": S.ROLLEN, "stufe": S.STUFE, "vorgabe": S.ROLLEN_VORGABE, "stamm": S.STAMM_RECHTE, "anlage": sorted(S.STAMM_ANLAGE), "frei": {k: sorted(v) for k, v in S.STAMM_FREI.items()}, "taetig": list(S.TAETIGKEITEN)}))`;
const SRV = JSON.parse(execFileSync('python3', ['-c', py], { encoding: 'utf8' }));
t(gleich(SRV.rollen, RR.ROLLEN) && gleich(SRV.stufe, RR.STUFE), 'ROLLEN und STUFE gleichen server.py', SRV.rollen);
t(gleich(SRV.vorgabe, RR.ROLLEN_VORGABE), 'ROLLEN_VORGABE gleicht server.py', SRV.vorgabe);
t(gleich(SRV.stamm, RR.STAMM_RECHTE) && gleich(SRV.anlage, [...RR.STAMM_ANLAGE].sort()) && gleich(SRV.frei, RR.STAMM_FREI), 'STAMM_RECHTE, STAMM_ANLAGE und STAMM_FREI gleichen server.py');
t(SRV.taetig.every(k => RR.vorgabe('Projektleiter').taetig.includes(k)), 'Projektleiter: alle Tätigkeiten von server.py bekannt');
console.log(`\nRollenrechte: ${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
