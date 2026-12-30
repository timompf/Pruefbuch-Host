// Auftrag als Kette von Schritten, Stufe 1 (Entwurf 18.12.2026): reine Logik. Aufruf: node tests/kette_test.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const K = await import(pathToFileURL(BASIS + '/web/js/kette.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };
const j = L => L.map(s => s.art + (s.an ? '+' : '-')).join(' '), arten = L => L.map(s => s.art).join(' ');
const P = (id, art, status = 'offen', x = {}) => ({ id, art, status, quelle: id.startsWith('p') ? 'pruefung' : 'einsatz', datum: x.datum || '2026-12-0' + (id.replace(/\D/g, '') || 1), ...x });
const st = p => K.phasenStand(p), stand = (L, art) => L.find(s => s.art === art)?.stand;
// Abschluss angefragt (30.12.2026): eigener Stand, gelb, vor „pausiert“; abgeschlossen und abgebrochen gehen vor
t(st({ status: 'laufend', anfrage: true, pausiert: true }) === 'angefragt' && st({ status: 'abgeschlossen', anfrage: true }) === 'fertig' && K.STAND_FARBE.angefragt === 'gelb', 'Stand „Abschluss angefragt“');
t(K.pruefliste({ kette: [{ art: 'ibn', name: 'Inbetriebnahme', stand: 'angefragt', vorgang: 'p1' }] }).some(x => !x.ok && x.text === 'Inbetriebnahme: Abschluss angefragt'), 'Prüfliste: offene Anfrage ist ein offener Punkt');
// Vorschläge wie im Entwurf, Abschnitt 1
t(j(K.vorschlag('stoerung')) === 'instandsetzung+ stoerung-', 'Störung / Instandsetzung', j(K.vorschlag('stoerung')));
t(j(K.vorschlag('meldertausch')) === 'meldertausch+', 'Meldertausch');
t(j(K.vorschlag('erweiterung')) === 'arbeiten+ ibn+ doku+ abnahme- aufschaltung- uebergabe+ unterweisung-', 'Erweiterung', j(K.vorschlag('erweiterung')));
t(j(K.vorschlag('neuanlage')) === 'arbeiten+ ibn+ doku+ abnahme+ aufschaltung- uebergabe+ unterweisung+', 'Neuanlage');
t(j(K.vorschlag('sonstiges')) === 'arbeiten+' && j(K.vorschlag('gibtsnicht')) === 'arbeiten+', 'Sonstiges und Unbekanntes');
t(Object.keys(K.AUFTRAGSARTEN).join(' ') === 'stoerung meldertausch erweiterung neuanlage sonstiges' && K.SCHRITTNAMEN.arbeiten === 'Arbeiten' && K.SCHRITTNAMEN.doku === 'Dokumentation' && K.SCHRITTNAMEN.ibn === 'Inbetriebnahme', 'Namen');
t(K.STAND_NAMEN.laeuft === 'läuft' && K.STAND_NAMEN.fertig === 'fertig' && K.ABLAUF_NAMEN.arbeit === 'läuft' && K.STAND_ZEICHEN.geplant === '○' && K.STAND_ZEICHEN.revision === '↻' && K.ABLAUF_NAMEN.gemeldet === 'fertig gemeldet', 'Wörter und Zeichen der Stände');
// Kette aus sch_*: Reihenfolge nach pos, „abschluss“ immer zuletzt, gestrichene Schritte fehlen
const au = { art: 'neuanlage', sch_a: { art: 'arbeiten', pos: 1 }, sch_b: { art: 'ibn', pos: 2 }, sch_c: { art: 'doku', pos: 3 }, sch_d: { art: 'abnahme', pos: 4, vorgang: 'e5' }, sch_x: { art: 'unterweisung', pos: 5, weg: true } };
t(arten(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] })) === 'arbeiten ibn doku abnahme abschluss', 'Kette nach pos, ohne gestrichene, mit Abschluss', arten(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] })));
t(K.schritteVon(au).map(s => s.id).join(' ') === 'a b c d' && K.schritteVon({ sch_z: { art: 'ibn', pos: 2 }, sch_y: { art: 'arbeiten', pos: 2 }, sch_q: null, sch_r: 'x', titel: 'T' }).map(s => s.id).join(' ') === 'y z', 'schritteVon: nach pos, bei Gleichstand nach Kennung, kaputte Felder fehlen');
// IBN-Schritt ohne vorgang nimmt die erste freie Prüfung dieser Art
{ const L = K.kette({ auftrag: au, phasen: [P('p1', 'ibn', 'laufend'), P('e5', 'abnahme')] });
  t(L[1].vorgang === 'p1' && L[1].stand === 'laeuft' && L[1].quelle === 'pruefung' && arten(L) === 'arbeiten ibn doku abnahme abschluss', 'geplante IBN verbindet sich mit der gestarteten Prüfung', L[1]);
  t(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] })[1].vorgang === '' && K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] })[1].stand === 'geplant', 'IBN ohne Prüfung bleibt geplant'); }
// Phase, die in keinem Schritt steht, wird fachlich einsortiert (Störung vor IBN, Unterweisung nach Übergabe)
{ const a2 = { art: 'erweiterung', sch_a: { art: 'arbeiten', pos: 1 }, sch_b: { art: 'ibn', pos: 2 }, sch_c: { art: 'uebergabe', pos: 3, vorgang: 'e3' } };
  t(arten(K.kette({ auftrag: a2, phasen: [P('e3', 'uebergabe'), P('e9', 'unterweisung'), P('e1', 'stoerung')] })) === 'arbeiten stoerung ibn uebergabe unterweisung abschluss', 'Einsortieren fremder Phasen', arten(K.kette({ auftrag: a2, phasen: [P('e3', 'uebergabe'), P('e9', 'unterweisung'), P('e1', 'stoerung')] })));
  t(arten(K.kette({ auftrag: a2, phasen: [P('e3', 'uebergabe'), P('p1', 'ibn'), P('p2', 'ibn')] })) === 'arbeiten ibn ibn uebergabe abschluss', 'zweite Inbetriebnahme steht neben der ersten'); }
// Alter Auftrag ohne art/sch_*: arbeiten, Phasen fachlich, abschluss – auch errichtung und wartung
t(arten(K.kette({ auftrag: {}, phasen: [P('e8', 'unterweisung'), P('p1', 'ibn'), P('e1', 'stoerung'), P('e2', 'errichtung'), P('p2', 'wartung')] })) === 'arbeiten stoerung errichtung wartung ibn doku unterweisung abschluss', 'abgeleitete Kette (mit Inbetriebnahme auch die Dokumentation)',
  arten(K.kette({ auftrag: {}, phasen: [P('e8', 'unterweisung'), P('p1', 'ibn'), P('e1', 'stoerung'), P('e2', 'errichtung'), P('p2', 'wartung')] })));
t(arten(K.kette({ auftrag: {}, phasen: [P('e1', 'stoerung')] })) === 'arbeiten stoerung abschluss' && arten(K.kette({ auftrag: {}, phasen: [], dokumente: [{ fertig: false }] })) === 'arbeiten doku abschluss' && arten(K.kette({ auftrag: {} })) === 'arbeiten abschluss', 'abgeleitet: Dokumentation nur mit Inbetriebnahme oder Unterlagen');
t(K.kette({ auftrag: {}, phasen: [P('e1', 'stoerung'), P('e2', 'instandsetzung', 'offen', { datum: '2026-11-01' })] }).map(s => s.vorgang).join(' ') === ' e2 e1 ', 'gleiche Stufe: nach Datum');
{ const L = K.kette({ auftrag: {}, phasen: [P('e1', 'stoerung')] });
  t(L[0].id === 'arbeiten' && L[1].id === 'e1' && L[2].id === 'abschluss' && L[1].name === 'Störungseinsatz' && L[0].name === 'Arbeiten', 'Kennungen und Namen', L); }
// Stände
t(st({ status: 'abgeschlossen' }) === 'fertig' && st({ status: 'laufend' }) === 'laeuft' && st({ status: 'offen', aktiv: true }) === 'laeuft' && st({ status: 'offen' }) === 'geplant' && st({ status: 'laufend', pausiert: true }) === 'pausiert' && st({ status: 'Abgeschlossen', pausiert: true }) === 'fertig', 'Stand der Phasen');
t(st({ status: 'abgebrochen', aktiv: true }) === 'geplant' && st({ status: 'abgebrochen', pausiert: true }) === 'geplant', 'abgebrochen: läuft nicht, auch mit erfasster Zeit (30.12.2026)');
t(K.kette({ auftrag: {}, phasen: [P('e1', 'ibn', 'abgebrochen', { aktiv: true })], fertig: true }).find(s => s.art === 'ibn').stand === 'geplant', 'abgebrochen im abgeschlossenen Auftrag: kein Haken');
t(K.kette({ auftrag: { ...au, sch_d: { art: 'abnahme', pos: 4, vorgang: 'weg1' } }, phasen: [] })[3].stand === 'fehlt', 'Schritt ohne erreichbaren Vorgang');
// Dokumentation: geplant ohne Unterlagen, läuft mit offenen, fertig wenn alle fertig, Revision prüfen nach abgeschlossener Abnahme bis dokuRev neuer ist
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] }), 'doku') === 'geplant', 'Doku geplant');
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')], dokumente: [{ fertig: true }, { fertig: false }] }), 'doku') === 'laeuft', 'Doku läuft');
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')], dokumente: [{ fertig: true }, { fertig: true }] }), 'doku') === 'fertig', 'Doku fertig');
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme', 'abgeschlossen', { ende: '2026-12-10T12:00' })], dokumente: [{ fertig: true }] }), 'doku') === 'revision', 'Doku: Revision prüfen nach der Abnahme');
t(stand(K.kette({ auftrag: { ...au, dokuRev: { zeit: '2026-12-11T08:00', von: 'Ada', wahl: 'bleibt' } }, phasen: [P('e5', 'abnahme', 'abgeschlossen', { ende: '2026-12-10T12:00' })], dokumente: [{ fertig: true }] }), 'doku') === 'fertig', 'Doku: Revision bestätigt');
t(stand(K.kette({ auftrag: { ...au, dokuRev: { zeit: '2026-12-09T08:00', von: 'Ada', wahl: 'bleibt' } }, phasen: [P('e5', 'abnahme', 'abgeschlossen', { ende: '2026-12-10T12:00' })], dokumente: [{ fertig: true }] }), 'doku') === 'revision', 'Doku: ältere Bestätigung zählt nicht');
// Arbeiten: läuft, sobald etwas ohne Phase erfasst ist; abgeschlossen, sobald ein späterer Schritt läuft oder der Auftrag gemeldet ist
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] }), 'arbeiten') === 'geplant', 'Arbeiten geplant');
t(stand(K.kette({ auftrag: { ...au, be_1: { text: 'Kabel gezogen' } }, phasen: [P('e5', 'abnahme')] }), 'arbeiten') === 'laeuft' && stand(K.kette({ auftrag: { ...au, vo_1: { datum: '2026-12-01' } }, phasen: [P('e5', 'abnahme')] }), 'arbeiten') === 'laeuft', 'Arbeiten läuft');
t(stand(K.kette({ auftrag: { ...au, vo_1: {}, pausiert: true }, phasen: [P('e5', 'abnahme')] }), 'arbeiten') === 'pausiert', 'Arbeiten pausiert');
t(stand(K.kette({ auftrag: { ...au, be_1: {} }, phasen: [P('p1', 'ibn', 'laufend'), P('e5', 'abnahme')] }), 'arbeiten') === 'fertig' && stand(K.kette({ auftrag: { ...au, gemeldet: { zeit: '2026-12-18T15:00' } }, phasen: [P('e5', 'abnahme')] }), 'arbeiten') === 'fertig', 'Arbeiten abgeschlossen');
t(stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')], fertig: true }), 'abschluss') === 'fertig' && stand(K.kette({ auftrag: { ...au, gemeldet: { zeit: '2026-12-18T15:00' } }, phasen: [P('e5', 'abnahme')] }), 'abschluss') === 'laeuft' && stand(K.kette({ auftrag: au, phasen: [P('e5', 'abnahme')] }), 'abschluss') === 'geplant', 'Stand des Abschlusses');
// Ablaufstand
t(K.ablaufstand({ auftrag: {}, phasen: [] }) === 'geplant', 'geplant');
t(K.ablaufstand({ auftrag: { vo_1: { datum: '2026-12-18', von: '08:00' } }, phasen: [] }) === 'arbeit', 'in Arbeit durch Starten');
t(K.ablaufstand({ auftrag: {}, phasen: [P('p1', 'ibn', 'laufend')] }) === 'arbeit' && K.ablaufstand({ auftrag: {}, phasen: [P('e1', 'stoerung', 'offen')] }) === 'geplant', 'in Arbeit durch einen laufenden Schritt');
t(K.ablaufstand({ auftrag: { vo_1: {}, pausiert: true }, phasen: [] }) === 'pausiert', 'pausiert');
t(K.ablaufstand({ auftrag: { vo_1: {}, gemeldet: { zeit: '2026-12-18T15:00' } }, phasen: [] }) === 'gemeldet', 'fertig gemeldet');
t(K.ablaufstand({ auftrag: { gemeldet: { zeit: '2026-12-18T15:00' }, zurueck: { zeit: '2026-12-19T08:00' } }, phasen: [] }) === 'arbeit', 'zurückgegeben → wieder in Arbeit');
t(K.ablaufstand({ auftrag: { gemeldet: { zeit: '2026-12-20T15:00' }, zurueck: { zeit: '2026-12-19T08:00' } }, phasen: [] }) === 'gemeldet', 'erneut gemeldet nach der Rückgabe');
t(K.ablaufstand({ auftrag: {}, phasen: [], fertig: true }) === 'abgeschlossen', 'abgeschlossen');
t(K.kette({}).length === 2 && K.ablaufstand({}) === 'geplant' && K.schritteVon(null).length === 0, 'leere Eingaben stürzen nicht ab');
// Schritt mit Anlage (Auftrag über mehrere Anlagen): die geplante Inbetriebnahme an Anlage 2 nimmt nicht die vorhandene Inbetriebnahme der Anlage 1
{ const au = { sch_a: { art: 'ibn', pos: 1, anlage: 'a2' } }, P1 = { id: 'p1', art: 'ibn', anlage: 'a1', status: 'laufend', datum: '2026-12-01' }, P2 = { id: 'p2', art: 'ibn', anlage: 'a2', status: 'laufend', datum: '2026-12-02' };
  const L1 = K.kette({ auftrag: au, phasen: [P1] }), L2 = K.kette({ auftrag: au, phasen: [P1, P2] });
  t(L1.find(x => x.id === 'a').vorgang === '' && L1.find(x => x.id === 'a').stand === 'geplant' && L1.some(x => x.vorgang === 'p1'), 'Schritt mit Anlage bleibt geplant, fremde Phase steht daneben', L1);
  t(L2.find(x => x.id === 'a').vorgang === 'p2' && K.schritteVon(au)[0].anlage === 'a2', 'Schritt mit Anlage nimmt die Prüfung seiner Anlage', L2); }
// Sammlung (Auftragsblatt): Mängel, Notizen und Fotos des ganzen Auftrags, jeder Eintrag mit dem Namen seines Schritts; ohne Phase → „Arbeiten“
{ const KE = [{ id: 'arbeiten', art: 'arbeiten', name: 'Arbeiten', vorgang: '' }, { id: 's1', art: 'instandsetzung', name: 'Instandsetzung', vorgang: 'e1' }, { id: 's2', art: 'ibn', name: 'Inbetriebnahme', vorgang: 'p1' }];
  const X = K.sammlung({ kette: KE, maengel: [{ id: 'm1', text: 'Melder defekt', offen: true, vorgang: 'p1' }, { id: 'm2', text: 'Sockel lose', offen: false, vorgang: 'e1' }],
    notizen: [{ id: 'n1', text: 'Hubsteiger bestellen', art: 'frei', vorgang: 'e1' }, { id: 'n2', text: 'am Auftrag notiert', art: 'frei', vorgang: '' }],
    dateien: [{ id: 'd1', name: 'zentrale.jpg', kat: 'Foto', bezug: 'vorgang:e1' }, { id: 'd2', name: 'mangel.jpg', kat: 'Foto', bezug: 'mangel:m1' }, { id: 'd3', name: 'auftrag.jpg', kat: 'Foto', bezug: 'auftrag:au1' }, { id: 'd4', name: 'ls.pdf', kat: 'Lieferschein', bezug: 'vorgang:e1' }] });
  t(X.maengel.map(m => m.schritt).join() === 'Inbetriebnahme,Instandsetzung' && X.maengel[0].offen === true && X.maengel[0].vorgang === 'p1', 'Sammlung: Mängel mit Schritt', X.maengel);
  t(X.notizen.map(n => n.schritt).join() === 'Instandsetzung,Arbeiten' && X.notizen[1].vorgang === '', 'Sammlung: Notizen, ohne Phase → Arbeiten', X.notizen);
  t(X.fotos.map(f => f.schritt).join() === 'Instandsetzung,Inbetriebnahme,Arbeiten' && X.fotos.length === 3, 'Sammlung: nur Fotos; Foto am Mangel erbt dessen Schritt', X.fotos);
  t(K.sammlung().maengel.length === 0 && K.sammlung({ kette: KE, maengel: [{ id: 'm9', text: 'x', vorgang: 'fremd' }] }).maengel[0].schritt === 'Arbeiten', 'Sammlung: leer und unbekannter Vorgang stürzen nicht ab'); }
// Prüfliste vor „Fertig melden“ / „Abschließen“: offene Schritte (auch „nicht verfügbar“), Aufgaben mit Titel, Tage ohne Stunden, Nachweise, Unterschriften, Revision
{ const KE = [{ id: 'arbeiten', art: 'arbeiten', name: 'Arbeiten', stand: 'laeuft' }, { id: 's1', art: 'instandsetzung', name: 'Instandsetzung', stand: 'fertig', vorgang: 'e1' }, { id: 's2', art: 'abnahme', name: 'Abnahme', stand: 'geplant', vorgang: 'e2' },
    { id: 's3', art: 'uebergabe', name: 'Übergabe', stand: 'fehlt', vorgang: 'x' }, { id: 'doku', art: 'doku', name: 'Dokumentation', stand: 'revision' }, { id: 'abschluss', art: 'abschluss', name: 'Abschluss', stand: 'geplant' }];
  const L = K.pruefliste({ kette: KE, aufgaben: [{ id: 'g1', titel: 'Melder MG 3 tauschen' }], tageOhneStunden: [{ datum: '2026-12-18', techniker: 'Tom Tech' }], offeneNachweise: 2, offeneUnterschriften: [{ name: 'Betreiber (Übergabe)', vorgang: 'e7' }] });
  const off = L.filter(x => !x.ok).map(x => x.text);
  t(!L.some(x => x.text.startsWith('Arbeiten')) && !L.some(x => x.text.startsWith('Abschluss')) && L.find(x => x.text.startsWith('Instandsetzung')).ok, 'Prüfliste: Arbeiten und Abschluss zählen nicht, fertige Schritte sind erledigt', L);
  t(off.includes('Abnahme: geplant') && off.includes('Übergabe: nicht verfügbar') && off.includes('Dokumentation: Revision prüfen'), 'Prüfliste: offene Schritte, nicht verfügbar, Revision', off);
  t(off.includes('Aufgabe offen: Melder MG 3 tauschen') && off.includes('Keine Stunden gebucht für den 18.12.2026 (Tom Tech)') && off.includes('2 Buchungen noch nachzuweisen') && off.includes('Unterschrift offen: Betreiber (Übergabe)'), 'Prüfliste: Aufgaben, Tage ohne Stunden, Nachweise, Unterschriften', off);
  t(L.find(x => x.art === 'aufgabe').ziel === 'aufgaben' && L.find(x => x.art === 'stunden').ziel === 'zeiten' && L.find(x => x.text.startsWith('Abnahme')).ziel === 'phase-e2' && L.find(x => x.art === 'unterschrift').ziel === 'phase-e7', 'Prüfliste: Ziele zum Hinspringen', L.map(x => x.ziel));
  const G = K.pruefliste({ kette: [KE[0], KE[1], { ...KE[4], stand: 'fertig' }, KE[5]] });
  t(G.length >= 5 && G.every(x => x.ok) && ['schritt', 'doku', 'aufgabe', 'stunden', 'nachweis', 'unterschrift'].every(a => G.some(x => x.art === a)), 'alles erledigt → jede Zeile ok, jede Art einmal genannt', G);
  const X = K.pruefliste({ kette: KE, termine: [{ datum: '2027-01-05', art: 'Abnahme' }, { titel: 'Nachschau' }] }).filter(x => x.art === 'termin');
  t(X.map(x => x.text).join('|') === 'Termin offen: 05.01.2027 Abnahme|Termin offen: Nachschau' && X.every(x => !x.ok) && !G.some(x => x.art === 'termin'), 'Prüfliste: offene Termine, ohne Termine keine Zeile', X); }
{ // Gelöschtes Protokoll (30.12.2026) sperrt den Abschluss und steht vorn; offene Löschanträge sperren nicht
  const L = K.pruefliste({ protokolle: [{ id: 'd1', art: 'ibnprotokoll', titel: 'IBN-Protokoll', schritt: 'p1', zeit: '2026-12-30T10:00:00', ziel: 'phase-p1/dokumentation' }], loeschantraege: 2 });
  t(L[0].art === 'protokoll' && L[0].sperrt && !L[0].ok && L[0].gruppe === 'noetig' && L[0].ziel === 'phase-p1/dokumentation' && L[0].zusatz === 'am 30.12.2026 gelöscht, bitte neu erstellen', 'Prüfliste: gelöschtes Protokoll zuerst, mit Sperre', L[0]);
  const x = L.find(y => y.art === 'loeschantrag'); t(x.text === '2 Löschanträge offen' && !x.sperrt && x.ziel === 'anhaenge' && L.filter(y => y.sperrt).length === 1, 'Prüfliste: offene Löschanträge ohne Sperre', x); }
// Teil F (19.12.2026): „Abnahme (Sachverständiger)“ und „Begleitung Sachverständigenprüfung“ sind ein Schritt: „Begleitung Sachverständigenabnahme“
{
  t(K.SCHRITTNAMEN.abnahme === 'Begleitung Sachverständigenabnahme' && K.SCHRITTNAMEN.sv === K.SCHRITTNAMEN.abnahme, 'ein Name für Abnahme und frühere SV-Begleitung', [K.SCHRITTNAMEN.abnahme, K.SCHRITTNAMEN.sv]);
  t(K.SCHRITT_KURZ.abnahme === 'SV-Abnahme' && K.SCHRITT_KURZ.sv === 'SV-Abnahme', 'kurzer Name in der Ablaufleiste');
  t(K.EINSATZ_SCHRITTE.includes('abnahme') && K.EINSATZ_SCHRITTE.includes('sv') && !K.SCHRITTE_NEU.includes('sv') && K.SCHRITTE_NEU.includes('abnahme'), 'neu anlegbar ist nur noch die Sachverständigenabnahme; frühere SV-Schritte bleiben lesbar', K.SCHRITTE_NEU);
  t(K.vorschlag('neuanlage').some(s => s.art === 'abnahme' && s.an) && !Object.keys(K.AUFTRAGSARTEN).some(a => K.vorschlag(a).some(s => s.art === 'sv')), 'Vorschläge der Auftragsarten kennen nur die Sachverständigenabnahme');
  const alt = K.kette({ auftrag: {}, phasen: [{ id: 'e1', quelle: 'einsatz', art: 'sv', status: 'abgeschlossen', datum: '2026-12-01' }] });
  t(alt.some(s => s.art === 'sv' && s.name === 'Begleitung Sachverständigenabnahme' && s.stand === 'fertig'), 'früherer SV-Einsatz erscheint weiter in der Kette – unter dem neuen Namen', alt);
}
// Fehler 21.12.2026: Im abgeschlossenen Auftrag läuft oder pausiert kein Schritt mehr (Meldertausch ohne eigenen Abschluss stand auf „pausiert“)
{ const ph = [P('p1', 'meldertausch', 'laufend', { pausiert: true }), P('e2', 'stoerung', 'offen', { aktiv: true }), P('e3', 'wartung', 'offen')];
  const L = K.kette({ auftrag: { vo_1: {}, pausiert: true }, phasen: ph, fertig: true });
  t(stand(L, 'meldertausch') === 'fertig' && stand(L, 'stoerung') === 'fertig' && !L.some(s => s.stand === 'laeuft' || s.stand === 'pausiert'), 'abgeschlossener Auftrag: begonnene Schritte gelten als abgeschlossen', L.map(s => [s.art, s.stand]));
  t(stand(L, 'wartung') === 'geplant', 'abgeschlossener Auftrag: nie begonnener Schritt bleibt „geplant“', L.map(s => [s.art, s.stand]));
  t(stand(K.kette({ auftrag: {}, phasen: ph }), 'meldertausch') === 'pausiert', 'offener Auftrag: pausierter Schritt bleibt pausiert'); }
// 29.12.2026 (Auftragsdarstellung): „Arbeiten“ ist erst fertig, wenn Aufgaben und Nachweise erledigt sind; eine Farbe je Stand
{
  const L = (o, au = {}) => stand(K.kette({ auftrag: { be_1: {}, ...au }, phasen: [P('p1', 'ibn', 'laufend')], arbeitOffen: o }), 'arbeiten');
  t(L(0) === 'fertig' && L(3) === 'laeuft', 'Arbeiten läuft weiter, solange Aufgaben oder Nachweise offen sind');
  t(L(3, { gemeldet: { zeit: '2026-12-18T15:00' } }) === 'fertig', 'fertig gemeldet: Arbeiten ist fertig');
  t(stand(K.kette({ auftrag: {}, phasen: [], arbeitOffen: 2 }), 'arbeiten') === 'geplant', 'offene Aufgaben allein beginnen die Arbeit nicht');
  t(K.STAND_FARBE.geplant === 'grau' && K.STAND_FARBE.laeuft === 'blau' && K.STAND_FARBE.pausiert === 'gelb' && K.STAND_FARBE.fertig === 'gruen' && !Object.values({ ...K.STAND_FARBE, ...K.ABLAUF_FARBE }).includes('rot'), 'Rot steht nie für einen Stand');
  const PL = K.pruefliste({ kette: K.kette({ auftrag: {}, phasen: [P('p1', 'ibn', 'laufend')] }), aufgaben: [{ id: 'g1', titel: 'Brandschott', frist: '2026-12-01' }], offeneNachweise: 3, nachweise: { stunden: 1, material: 2 }, heute: '2026-12-29' }), O = PL.filter(x => !x.ok);
  t(O.find(x => x.art === 'schritt').titel === 'Inbetriebnahme' && O.find(x => x.art === 'schritt').zusatz === 'läuft' && O.find(x => x.art === 'schritt').gruppe === 'schritte', 'Prüfliste: Schritt mit Titel, Zusatz und Gruppe', O);
  const g = O.find(x => x.art === 'aufgabe'), n = O.find(x => x.art === 'nachweis');
  t(g.titel === 'Brandschott' && g.zusatz === 'überfällig seit 01.12.2026' && g.dringend && g.gruppe === 'arbeit', 'Prüfliste: Aufgabe überfällig', g);
  t(n.knopf === 'Nachweisen' && n.zusatz === '1 × Stunden, 2 × Material', 'Prüfliste: Nachweise aufgeteilt', n);
}
{ const KM = [{ id: 'a', art: 'ibn', name: 'Inbetriebnahme', voll: 'Inbetriebnahme · 4711', stand: 'laeuft', vorgang: 'p1' }, { id: 'b', art: 'ibn', name: 'Inbetriebnahme', voll: 'Inbetriebnahme · 4712', stand: 'fertig', vorgang: 'p2' }];
  t(K.pruefliste({ kette: KM }).filter(x => x.art === 'schritt').map(x => x.text).join('|') === 'Inbetriebnahme · 4711: läuft|Inbetriebnahme · 4712: abgeschlossen', 'mehrere Anlagen: Prüfliste nennt die Anlage');
  t(K.sammlung({ kette: KM, maengel: [{ id: 'm', text: 'x', offen: true, vorgang: 'p2' }] }).maengel[0].schritt === 'Inbetriebnahme · 4712', 'mehrere Anlagen: Sammlung nennt die Anlage', K.sammlung({ kette: KM, maengel: [{ id: 'm', text: 'x', offen: true, vorgang: 'p2' }] }).maengel); }
console.log(`Kette: ${ok} bestanden, ${nok} fehlgeschlagen`); if (nok) process.exit(1);
