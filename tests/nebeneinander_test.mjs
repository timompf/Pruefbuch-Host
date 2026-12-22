// Ansicht „Liste | Nebeneinander“ (Entwurf 2026-12-22-nebeneinander-app-darstellung-design.md) – reine Logik
import * as N from '../web/js/nebeneinander.js';
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } };

// Welche Liste gehört neben welche Seite?
t(N.listeZu('', '', '') === 'uebersicht' && N.listeZu('anlage', 'a1', 'technik') === 'uebersicht', 'Übersicht und Anlage: Liste der Anlagen');
t(N.listeZu('vorgaenge', 'auftraege') === 'auftraege' && N.listeZu('auftrag', 'au1', '') === 'auftraege' && N.listeZu('auftrag', 'au1', 'dokumente') === 'auftraege', 'Aufträge und Auftrag: Liste der Aufträge');
t(N.listeZu('vorgaenge', 'instandsetzung') === '' && N.listeZu('vorgaenge', 'klaerung') === '', 'andere Vorgangslisten bleiben wie heute');
t(N.listeZu('auftrag', 'au1', 'phase-p1') === '', 'im Schritt (Prüfpunkte, Melder) keine Liste: die Arbeitsfläche bleibt so breit wie heute');
t(N.listeZu('auftrag', '-', 'phase-p1') === '' && N.listeZu('auftrag', '', '') === '', 'Vorgang ohne Auftrag: keine Liste');
t(['mein', 'kalender', 'termine', 'wiki', 'listen', 'statistik', 'einstellungen', 'kunde', 'objekt', 'plan', 'dokument', 'pruefung', 'ibn'].every(s => N.listeZu(s, 'x', '') === ''), 'alle anderen Seiten: keine Liste');

// Wann ist die Ansicht aktiv?
const A = x => N.art({ an: true, breit: true, allein: false, seite: 'anlage', id: 'a1', unter: '', ...x });
t(A() === 'uebersicht', 'eingeschaltet, breites Fenster, Anlage: nebeneinander');
t(A({ an: false }) === '', 'Voreinstellung „Liste“: alles wie heute');
t(A({ breit: false }) === '', 'schmales Fenster oder Handy: einspaltig wie heute');
t(A({ allein: true }) === '' && A({ allein: true, seite: '', id: '' }) === 'uebersicht', '„Seite allein öffnen“ gilt, bis man zur Liste zurückkehrt');
t(N.nurListe('') && N.nurListe('vorgaenge') && !N.nurListe('anlage') && !N.nurListe('auftrag'), 'Listenadressen: rechts steht der Hinweis, links zu wählen');
t(N.gewaehlt('anlage', 'a1') === 'a1' && N.gewaehlt('auftrag', 'au1') === 'au1' && N.gewaehlt('', '') === '' && N.gewaehlt('vorgaenge', 'auftraege') === '', 'gewählter Eintrag der Liste');

// Schalter: zwei Knöpfe, der aktive gedrückt (Vorgabe: Schalter sehen aus wie Schaltflächen)
const h = N.schalter(true), h0 = N.schalter(false);
t((h.match(/<button/g) || []).length === 2 && /role="group"/.test(h) && /aria-label="Ansicht"/.test(h), 'Schalter: Gruppe „Ansicht“ mit zwei Knöpfen', h);
t(/data-wert="nb"[^>]*aria-pressed="true"/.test(h) && /data-wert=""[^>]*aria-pressed="false"/.test(h), 'Nebeneinander gedrückt', h);
t(/data-wert=""[^>]*aria-pressed="true"/.test(h0) && /data-wert="nb"[^>]*aria-pressed="false"/.test(h0), 'Liste gedrückt', h0);
t(/>\s*Liste</.test(h.replace(/<svg.*?<\/svg>/g, '')) && /Nebeneinander/.test(h), 'Schalter mit Text, nicht nur Symbol');
t(N.leer('uebersicht').includes('Anlage') && N.leer('auftraege').includes('Auftrag') && !/<script/i.test(N.leer('x')), 'Hinweis rechts nennt, was links zu wählen ist');
// Leichte Effekte: nur beim Wechsel, nur in den neuen Ansichten, nie auf Arbeitsflächen
const E = x => N.effekt({ an: true, still: false, alt: ['anlage', 'a1', ''], neu: ['anlage', 'a2', ''], ...x });
t(E() === 'seite' && E({ neu: ['auftrag', 'au1', ''] }) === 'seite', 'andere Anlage oder Seite: ganze Seite blendet ein');
t(E({ neu: ['anlage', 'a1', 'technik'] }) === 'inhalt', 'anderer Bereich derselben Anlage: nur der Inhalt');
t(E({ an: false }) === '' && E({ still: true }) === '' && E({ alt: null }) === '' && E({ neu: ['anlage', 'a1', undefined] }) === '', 'Klassisch, Neuzeichnen, erster Aufruf und gleiche Adresse: kein Effekt');
t(E({ neu: ['auftrag', 'au1', 'phase-p1'] }) === '' && ['plan', 'dokument', 'pruefung', 'ibn', 'einsatz'].every(s => E({ neu: [s, 'x', ''] }) === ''), 'Arbeitsflächen: kein Effekt');
t(typeof N.BREIT === 'string' && /min-width:\s*1180px/.test(N.BREIT), 'Grenze: ab 1180 px Fensterbreite');

console.log(`nebeneinander_test: ${ok} bestanden, ${nok} Fehler`); process.exit(nok ? 1 : 0);
