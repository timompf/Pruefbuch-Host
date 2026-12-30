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
t(gleich(RR.vorgabe('Monteur', E), { taetig: ['inbetriebnahme', 'meldertausch'], selbst: [], stamm: ['objekt'], dok: ['dok_bearbeiten', 'dok_unterschreiben', 'dok_kunde'], abmelden: 0, verw: [], sperrfrist: null, termine: 'eigene', fotofrist: 24, anhaenge: '', abschluss: 'anfrage' }), 'Einstellung ersetzt die Vorgabe, Unbekanntes fällt weg', RR.vorgabe('Monteur', E));
t(gleich(RR.vorgabe('Techniker', E).stamm, []) && RR.vorgabe('Techniker', E).taetig.includes('wartung'), 'Einstellung nur für Stammdaten: Tätigkeiten bleiben bei der Vorgabe');
t(!RR.darfStamm({ rolle: 'Monteur' }, 'anlage') && RR.darfStamm({ rolle: 'Techniker' }, 'anlage') && RR.darfStamm({ rolle: 'Administrator' }, 'kunde', { Administrator: { stamm: [] } }), 'darfStamm: Monteur nein, Techniker ja, Administrator immer');
t(RR.darfStamm({ rolle: 'Monteur', rechte: { stamm: ['kunde'] } }, 'kunde') && !RR.darfStamm({ rolle: 'Techniker', rechte: { stamm: [] } }, 'kunde'), 'darfStamm: eigene Liste des Kontos geht vor');
t(!RR.darfStamm({ rolle: 'Benutzer', rechte: { stamm: ['kunde'] } }, 'kunde'), 'darfStamm: Benutzer liest nur');

// Dokument-Rechte als Vorgabe der Rolle (21.12.2026)
t(RR.darfDok({ rolle: 'Techniker' }, 'dok_bearbeiten') && !RR.darfDok({ rolle: 'Techniker' }, 'dok_loeschen') && RR.darfDok({ rolle: 'Projektleiter' }, 'dok_loeschen'), 'darfDok: Auslieferung wie bisher nach Stufe');
t(!RR.darfDok({ rolle: 'Benutzer' }, 'dok_bearbeiten') && RR.darfDok({ rolle: 'Administrator' }, 'dok_loeschen', { Administrator: { dok: [] } }), 'darfDok: Benutzer nein, Administrator immer');
const ED = { Techniker: { dok: ['dok_loeschen', 'quatsch'] } };
t(RR.darfDok({ rolle: 'Techniker' }, 'dok_loeschen', ED) && !RR.darfDok({ rolle: 'Techniker' }, 'dok_bearbeiten', ED) && gleich(RR.vorgabe('Techniker', ED).dok, ['dok_loeschen']), 'darfDok: eingestellte Vorgabe der Rolle gilt, Unbekanntes fällt weg');
t(!RR.darfDok({ rolle: 'Techniker', rechte: { dok: [] } }, 'dok_loeschen', ED), 'darfDok: eigene Liste des Kontos geht vor');

// Automatisch abmelden je Rolle und Konto (21.12.2026)
const EA = { Techniker: { abmelden: 15 }, Administrator: { abmelden: 5 }, Monteur: { abmelden: 7 } };
t(RR.abmeldenVorgabe({ rolle: 'Techniker' }) === 0 && RR.abmeldenVorgabe({ rolle: 'Techniker' }, EA) === 15, 'Abmelden: ohne Einstellung keine Vorgabe, sonst die der Rolle');
t(RR.abmeldenVorgabe({ rolle: 'Administrator' }, EA) === 5, 'Abmelden: auch für Administratoren einstellbar');
t(RR.abmeldenVorgabe({ rolle: 'Monteur' }, EA) === 0, 'Abmelden: ungültige Minuten (7) gelten als keine Vorgabe');
t(RR.abmeldenVorgabe({ rolle: 'Techniker', rechte: { abmelden: 60 } }, EA) === 60 && RR.abmeldenVorgabe({ rolle: 'Techniker', rechte: { abmelden: 0 } }, EA) === 0, 'Abmelden: Wert des Kontos geht vor (auch 0 = ohne Vorgabe)');
t(RR.abmeldenVorgabe({ rolle: 'Techniker', rechte: { abmelden: null } }, EA) === 15, 'Abmelden: Konto ohne Wert → Vorgabe der Rolle');
t(gleich(RR.abmeldenWirksam({ rolle: 'Techniker' }, EA, 0), { min: 15, vorgabe: 15, geraet: 0 }), 'Wirksam: Gerät „nie“ → Vorgabe gilt');
t(RR.abmeldenWirksam({ rolle: 'Techniker' }, EA, 5).min === 5 && RR.abmeldenWirksam({ rolle: 'Techniker' }, EA, 60).min === 15, 'Wirksam: Gerät darf früher, nicht später abmelden');
t(RR.abmeldenWirksam({ rolle: 'Projektleiter' }, EA, 30).min === 30 && RR.abmeldenWirksam({ rolle: 'Projektleiter' }, EA, '').min === 0, 'Wirksam: ohne Vorgabe entscheidet das Gerät');
t(RR.abmeldenText(0) === 'nie' && RR.abmeldenText(15) === '15 Minuten' && RR.abmeldenText(60) === '1 Stunde' && RR.abmeldenText(240) === '4 Stunden', 'abmeldenText');

// Änderungen vorschlagen (21.12.2026)
t(RR.nurVorschlag({ rolle: 'Monteur' }, 'kunde') && !RR.nurVorschlag({ rolle: 'Techniker' }, 'kunde') && !RR.nurVorschlag({ rolle: 'Benutzer' }, 'kunde'), 'nurVorschlag: Monteur schlägt vor, Techniker ändert selbst, Benutzer gar nicht');
t(!RR.nurVorschlag({ rolle: 'Monteur', rechte: { stamm: [] } }, 'kunde') && RR.nurVorschlag({ rolle: 'Techniker', rechte: { stamm: ['vorschlag'] } }, 'objekt'), 'nurVorschlag: eigene Liste des Kontos');
t(gleich(RR.vorgabe('Techniker', { Techniker: { stamm: ['vorschlag', 'quatsch'] } }).stamm, ['vorschlag']), 'Vorgabe: „vorschlag“ bleibt in der Stammdaten-Liste erhalten');

// Verwaltungsrechte und Sperrfrist je Rolle und Konto (21.12.2026)
t(Object.keys(RR.VERW_RECHTE).join() === 'loeschen,import,wiki,kopplung,kataloge,dateien,personen,geraete,sicherung,buchen,notdienst,protokoll', 'VERW_RECHTE: löschen, Import, Wiki, Kopplung, Kataloge, Dateien, Technikerliste, Geräte, Sicherung, Buchen, Notdienst, Serverprotokoll');
t(RR.darfVerw({ rolle: 'Projektleiter' }, 'loeschen') && !RR.darfVerw({ rolle: 'Techniker' }, 'loeschen') && !RR.darfVerw({ rolle: 'Monteur' }, 'wiki'), 'darfVerw: Auslieferung wie bisher (ab Projektleiter)');
t(RR.darfVerw({ rolle: 'Administrator' }, 'kopplung', { Administrator: { verw: [] } }) && !RR.darfVerw({ rolle: 'Benutzer', rechte: { verw: ['wiki'] } }, 'wiki'), 'darfVerw: Administrator immer, Benutzer nie');
const EV = { Techniker: { verw: ['wiki', 'quatsch'] }, Projektleiter: { verw: ['import'] } };
t(RR.darfVerw({ rolle: 'Techniker' }, 'wiki', EV) && !RR.darfVerw({ rolle: 'Projektleiter' }, 'loeschen', EV) && gleich(RR.vorgabe('Techniker', EV).verw, ['wiki']), 'darfVerw: eingestellte Vorgabe der Rolle, Unbekanntes fällt weg');
t(RR.darfVerw({ rolle: 'Techniker', rechte: { verw: ['loeschen'] } }, 'loeschen', EV) && !RR.darfVerw({ rolle: 'Techniker', rechte: { verw: [] } }, 'wiki', EV), 'darfVerw: eigene Liste des Kontos geht vor');
t(RR.sperrfrist({ rolle: 'Techniker' }) === null && RR.sperrfrist({ rolle: 'Techniker' }, { Techniker: { sperrfrist: 7 } }) === 7, 'Sperrfrist: ohne Einstellung keine, sonst die der Rolle');
t(RR.sperrfrist({ rolle: 'Techniker', rechte: { sperrfrist: 0 } }, { Techniker: { sperrfrist: 7 } }) === 0 && RR.sperrfrist({ rolle: 'Techniker', rechte: { sperrfrist: 5 } }) === null, 'Sperrfrist: Konto geht vor (0 = unbegrenzt), ungültige Tage zählen nicht');

// Runde 3 (21.12.2026): Termine planen, eigene Fotos, Zuständigkeit für einen Auftrag
const schl = n => String(n || '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ');
t(RR.termineRecht({ rolle: 'Techniker' }) === 'eigene' && RR.termineRecht({ rolle: 'Projektleiter' }) === 'alle' && RR.termineRecht({ rolle: 'Administrator' }) === 'alle' && RR.termineRecht({ rolle: 'Benutzer' }) === 'keine', 'termineRecht: Auslieferung je Rolle');
t(RR.termineRecht({ rolle: 'Techniker' }, { Techniker: { termine: 'keine' } }) === 'keine' && RR.termineRecht({ rolle: 'Techniker', rechte: { termine: 'alle' } }, { Techniker: { termine: 'keine' } }) === 'alle'
  && RR.termineRecht({ rolle: 'Techniker', rechte: { termine: 'quatsch' } }) === 'eigene', 'termineRecht: Rolle eingestellt, Konto geht vor, Unbekanntes zählt nicht');
t(RR.fotofrist({ rolle: 'Techniker' }) === 24 && RR.fotofrist({ rolle: 'Techniker' }, { Techniker: { fotofrist: 0 } }) === 0 && RR.fotofrist({ rolle: 'Techniker', rechte: { fotofrist: 72 } }) === 72 && RR.fotofrist({ rolle: 'Techniker', rechte: { fotofrist: 5 } }) === 24, 'fotofrist: Vorgabe 24 h, Rolle, Konto, ungültige Werte');
t(RR.fotofristText(1) === '1 Stunde' && RR.fotofristText(4) === '4 Stunden' && RR.fotofristText(24) === '1 Tag' && RR.fotofristText(168) === '7 Tage' && RR.fotofristText(0) === 'nie', 'fotofristText');
t(gleich(RR.namenVon('Tom Tech, Bob Bau', schl), ['tech tom', 'bau bob']) && gleich(RR.namenVon(['A B', null], schl), ['a b']), 'namenVon: Text mit Kommas und Listen');
const AU = { id: 'au1', techniker: 'Bob Bau', projektleiter: 'Paula Projekt' };
t(RR.zustaendig(AU, [], ['paula projekt'], schl) && RR.zustaendig(AU, [], ['bau bob'], schl) && !RR.zustaendig(AU, [], ['tech tom'], schl), 'zustaendig: Projektleiter und Techniker des Auftrags');
t(RR.zustaendig(AU, [{ techniker: ['Tom Tech'] }], ['tech tom'], schl) && !RR.zustaendig(null, [], ['tech tom'], schl), 'zustaendig: Techniker einer Phase');
t(RR.terminErlaubt('alle', { techniker: 'X' }, [], schl) && !RR.terminErlaubt('keine', { techniker: 'Tom Tech' }, ['tech tom'], schl), 'terminErlaubt: alle bzw. keine');
t(RR.terminErlaubt('eigene', { techniker: 'Tom Tech' }, ['tech tom'], schl) && !RR.terminErlaubt('eigene', { techniker: 'Bob Bau' }, ['tech tom'], schl)
  && RR.terminErlaubt('eigene', { techniker: 'Bob Bau', auftrag: 'au1' }, ['tech tom'], schl, id => id === 'au1'), 'terminErlaubt: eigene = eingetragen oder zuständig für den Auftrag');

// Vorgänge starten (23.12.2026): selbst, nur zugewiesen, nein
const ST = (rolle, v, E = null, rechte) => RR.startStand({ rolle, rechte }, v, E);
t(['wartung', 'inspektion', 'meldertausch', 'stoerung', 'aenderung'].every(v => ST('Techniker', v) === 'selbst') && ['instandsetzung', 'inbetriebnahme', 'abnahme', 'uebergabe'].every(v => ST('Techniker', v) === 'zugewiesen'), 'Techniker: Alltägliches selbst, Geplantes nur zugewiesen');
t(['wartung', 'inspektion'].every(v => ST('Monteur', v) === 'selbst') && ['meldertausch', 'stoerung', 'instandsetzung'].every(v => ST('Monteur', v) === 'zugewiesen') && ['aenderung', 'inbetriebnahme', 'abnahme', 'uebergabe'].every(v => ST('Monteur', v) === ''), 'Monteur: Wartung selbst, Störung/Instandsetzung/Meldertausch zugewiesen, Rest nein');
t(Object.keys(RR.VORGAENGE).every(v => ST('Projektleiter', v) === 'selbst' && ST('Administrator', v) === 'selbst' && ST('Benutzer', v) === ''), 'Projektleiter und Administrator alles selbst, Benutzer nichts');
t(ST('Techniker', 'inbetriebnahme', { Techniker: { taetig: ['inbetriebnahme'], selbst: ['inbetriebnahme', 'wartung'] } }) === 'selbst' && gleich(RR.vorgabe('Techniker', { Techniker: { taetig: ['inbetriebnahme'], selbst: ['inbetriebnahme', 'wartung'] } }).selbst, ['inbetriebnahme']), 'Rolle einstellbar; selbst nur, was auch durchgeführt werden darf');
t(ST('Techniker', 'stoerung', { Techniker: { taetig: ['instandsetzung'] } }) === 'selbst' && ST('Techniker', 'aenderung', { Techniker: { taetig: ['instandsetzung'] } }) === '' && ST('Techniker', 'stoerung', { Techniker: { taetig: ['instandsetzung'], selbst: [] } }) === '', 'ältere Einstellung der Rolle (ohne „selbst“) wird ergänzt, neue nicht');
t(ST('Monteur', 'inbetriebnahme', null, { taetig: ['inbetriebnahme'], selbst: ['inbetriebnahme'], taetigV: 3 }) === 'selbst' && ST('Monteur', 'inbetriebnahme', null, { taetig: ['inbetriebnahme'], taetigV: 2 }) === 'zugewiesen', 'Konto geht vor der Rolle; altes Konto ohne „selbst“: Vorgabe der Rolle');
t(gleich(RR.taetigErgaenzen(['wartung']), ['wartung', 'meldertausch', 'aenderung']) && gleich(RR.taetigErgaenzen(['instandsetzung']), ['instandsetzung', 'stoerung', 'meldertausch']), 'taetigErgaenzen: Störung, Meldertausch und Anlagenänderung wie bisher');
t(RR.zugewiesen(AU, [], ['bau bob'], schl) && !RR.zugewiesen(AU, [], ['tech tom'], schl), 'zugewiesen: im Auftrag eingetragen');
const IA = { id: 'ia', intern: true, techniker: 'Tom Tech' };
t(!RR.zugewiesen(IA, [{ id: 'p1', techniker: ['Tom Tech'] }], ['tech tom'], schl, 'p1') && RR.zugewiesen(IA, [{ id: 'p1', techniker: ['Tom Tech'] }], ['tech tom'], schl, 'p2'), 'zugewiesen: interner Auftrag nur mit einem anderen eigenen Vorgang (Folgeschritt)');
t(RR.terminZugewiesen([{ techniker: 'Tom Tech', art: 'Wartung' }], ['tech tom'], schl) && !RR.terminZugewiesen([{ techniker: 'Tom Tech', erledigt: true }, { techniker: 'Bob Bau' }, { techniker: 'Tom Tech', art: 'Begehung' }], ['tech tom'], schl), 'terminZugewiesen: offener eigener Wartungstermin');
const tz = art => RR.terminZugewiesen([{ techniker: 'Tom Tech', art }], ['tech tom'], schl);
t(tz('') && tz('Inspektion') && tz('Wartung BMA') && tz('wartung') && !tz('Montage') && !tz('Wartungsvertrag besprechen') && !tz('Urlaub / Abwesenheit'), 'terminZugewiesen: nur Wartungs- und Inspektionstermine, auch mit eigenem Zusatz in der Terminart');

// Gleichstand mit server.py
const py = `import sys, json; sys.path[:0] = [${JSON.stringify(BASIS)}, ${JSON.stringify(BASIS + '/lib')}]; import server as S
print(json.dumps({"rollen": S.ROLLEN, "stufe": S.STUFE, "vorgabe": S.ROLLEN_VORGABE, "stamm": S.STAMM_RECHTE, "anlage": sorted(S.STAMM_ANLAGE), "frei": {k: sorted(v) for k, v in S.STAMM_FREI.items()}, "taetig": list(S.TAETIGKEITEN), "vorgaenge": S.VORGAENGE, "dok": S.DOK_RECHTE, "dokNamen": S.DOK_RECHT_NAMEN, "abmelden": S.ABMELDEN_MIN, "zusatz": S.STAMM_ZUSATZ, "verw": S.VERW_RECHTE, "sperr": S.SPERRFRIST_TAGE, "termine": S.TERMINE, "abschluss": S.ABSCHLUSS, "foto": S.FOTOFRIST_STD, "fotoStd": S.FOTOFRIST_VORGABE, "tz": [S.wartungstermin(a) for a in [None, "", "Wartung", "Inspektion", "Wartung BMA", "wartung", "Montage", "Wartungsvertrag besprechen", "Vorwartung", "Wartungä"]]}))`;
const SRV = JSON.parse(execFileSync('python3', ['-c', py], { encoding: 'utf8' }));
t(gleich(SRV.rollen, RR.ROLLEN) && gleich(SRV.stufe, RR.STUFE), 'ROLLEN und STUFE gleichen server.py', SRV.rollen);
t(gleich(SRV.vorgabe, RR.ROLLEN_VORGABE), 'ROLLEN_VORGABE gleicht server.py', SRV.vorgabe);
t(gleich(SRV.stamm, RR.STAMM_RECHTE) && gleich(SRV.anlage, [...RR.STAMM_ANLAGE].sort()) && gleich(SRV.frei, RR.STAMM_FREI), 'STAMM_RECHTE, STAMM_ANLAGE und STAMM_FREI gleichen server.py');
t(gleich(SRV.dok, RR.DOK_RECHTE) && gleich(SRV.dokNamen, RR.DOK_RECHT_NAMEN) && gleich(SRV.abmelden, RR.ABMELDEN_MIN), 'DOK_RECHTE, DOK_RECHT_NAMEN und ABMELDEN_MIN gleichen server.py');
t(gleich(SRV.zusatz, RR.STAMM_ZUSATZ), 'STAMM_ZUSATZ gleicht server.py');
t(gleich(SRV.verw, RR.VERW_RECHTE) && gleich(SRV.sperr, RR.SPERRFRIST_TAGE), 'VERW_RECHTE und SPERRFRIST_TAGE gleichen server.py');
t(gleich(SRV.termine, RR.TERMINE) && gleich(SRV.foto, RR.FOTOFRIST_STD) && SRV.fotoStd === RR.FOTOFRIST_VORGABE, 'TERMINE und FOTOFRIST gleichen server.py');
t(gleich(SRV.abschluss, RR.ABSCHLUSS), 'ABSCHLUSS gleicht server.py', SRV.abschluss);
const AR = (rolle, E = null, abschluss) => RR.abschlussRecht({ rolle, rechte: abschluss ? { abschluss } : {} }, E);
t(AR('Monteur') === 'anfrage' && AR('Techniker') === 'selbst' && AR('Projektleiter') === 'selbst' && AR('Administrator') === 'selbst', 'abschlussRecht: Vorgaben');
t(AR('Techniker', { Techniker: { abschluss: 'anfrage' } }) === 'anfrage' && AR('Techniker', { Techniker: { abschluss: 'anfrage' } }, 'selbst') === 'selbst' && AR('Monteur', null, 'selbst') === 'selbst' && AR('Monteur', null, 'x') === 'anfrage', 'abschlussRecht: Konto vor Rolle');
t(AR('Projektleiter', { Projektleiter: { abschluss: 'anfrage' } }, 'anfrage') === 'selbst', 'abschlussRecht: Projektleiter immer selbst');
t(SRV.taetig.every(k => RR.vorgabe('Projektleiter').taetig.includes(k)), 'Projektleiter: alle Tätigkeiten von server.py bekannt');
t(gleich(SRV.vorgaenge, RR.VORGAENGE) && gleich(SRV.taetig, RR.ALLE_TAETIG), 'VORGAENGE und TAETIGKEITEN gleichen server.py');
t(gleich(SRV.tz, [null, '', 'Wartung', 'Inspektion', 'Wartung BMA', 'wartung', 'Montage', 'Wartungsvertrag besprechen', 'Vorwartung', 'Wartungä'].map(RR.wartungstermin)), 'wartungstermin gleicht server.py', SRV.tz);
console.log(`\nRollenrechte: ${ok} bestanden, ${fehl} fehlgeschlagen`); process.exit(fehl ? 1 : 0);
