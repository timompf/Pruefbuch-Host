// Aufbau „Wie die App“ am Handy (web/js/appleiste.js): was steht oben, was unten?
import * as AP from '../web/js/appleiste.js';
let ok = 0, fehler = 0;
const t = (b, n) => { if (b) ok++; else { fehler++; console.log('FEHLER:', n); } };
const L = x => AP.lage({ aufbau: 'app', handy: true, ...x });
t(L({ seite: '' }).menue && L({ seite: 'vorgaenge' }).menue && L({ seite: 'einstellungen' }).menue, 'Hauptseiten: Menü unten');
t(!L({ seite: 'anlage' }).menue && L({ seite: 'anlage' }).kopf && L({ seite: 'auftrag' }).kopf && L({ seite: 'kunde' }).kopf, 'Anlage, Auftrag, Kunde: Zurück-Pfeil und Name');
t(!L({ seite: '', tastatur: true }).menue && L({ seite: '', tastatur: true }).haupt, 'offene Tastatur: Menü unten weicht, Seite bleibt Hauptseite');
for (const x of [{ aufbau: '' }, { handy: false }]) { const l = L({ seite: '', ...x }), m = L({ seite: 'anlage', ...x }); t(!l.an && !l.menue && !m.kopf, 'Klassisch bzw. über der Handygrenze: nichts'); }
const n = AP.seitenName('<b>x</b>', { titel: 'A "1" <i>', unter: "O'K" });
t(n.includes('data-titel="A &quot;1&quot; &lt;i&gt;"') && n.includes('O&#39;K') && n.includes('><b>x</b></span>'), 'Name der Seite: Werte maskiert, Inhalt unverändert');
const f = AP.fussmenue([['#/mein', 'Mein Bereich', ''], ['#/', 'Übersicht', ''], ['#/wiki', 'Wiki', '']]);
t(f.includes('href="#/mein"') && !f.includes('#/wiki') && f.includes('data-a="menueUmschalten"'), 'unten nur die direkten Ziele und „Mehr“');
// Termine und Kalender teilen sich einen Platz unten: nochmal antippen wechselt die Ansicht
const P = (h, seite) => { const x = AP.fusspunkt(h, seite); return [x.zeigt, x.ziel, x.an].join(); };
t(P('#/termine', '') === '#/termine,#/termine,false' && P('#/termine', 'vorgaenge') === '#/termine,#/termine,false', 'von anderen Seiten führt „Termine“ zur Terminliste');
t(P('#/termine', 'termine') === '#/termine,#/kalender,true', 'in der Terminliste führt nochmal antippen zum Kalender');
t(P('#/termine', 'kalender') === '#/kalender,#/termine,true', 'im Kalender steht unten „Kalender“, nochmal antippen führt zu den Terminen');
t(P('#/', '') === '#/,#/,true' && P('#/mein', 'kalender') === '#/mein,#/mein,false', 'übrige Einträge unverändert');
console.log(`appleiste: ${ok} ok, ${fehler} Fehler`); process.exit(fehler ? 1 : 0);
