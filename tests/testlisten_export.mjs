// Schreibt die 12 Testlisten (Generator, Seed), den Grundbestand und die Erwartungen (Simulator, Politik „spaeter“) als JSON.
// Aufruf: node tests/testlisten_export.mjs <ausgabe.json> [--seed N]     (Standard-Seed: STANDARD_SEED des Generators)
// Die Erwartungen stammen aus einem echten Simulatorlauf (import_simulation.mjs, testlistenLauf); nichts ist von Hand eingetragen.
import fs from 'node:fs';
import * as G from './import_generator.mjs';
import { testlistenLauf } from './import_simulation.mjs';

const arg = process.argv.slice(2), si = arg.indexOf('--seed'), seed = si >= 0 ? +arg.splice(si, 2)[1] : G.STANDARD_SEED, aus = arg[0];
if (!aus) { console.error('Aufruf: node tests/testlisten_export.mjs <ausgabe.json> [--seed N]'); process.exit(2); }
const { welt, listen, lauf } = testlistenLauf(seed);
const ids = Object.fromEntries(['kunde', 'objekt', 'anlage'].map(a => [a, new Map(lauf.roh[a].map(x => [x.id, x]))]));
const frei = x => { const { _v, ...r } = x; return r; };
const out = {
  seed, kopf: G.KOPF18, politik: 'spaeter', befehl: `node tests/testlisten_export.mjs <datei> --seed ${seed}`,
  benutzer: G.BENUTZER, // Auswahlliste „Vertrag“ der Testinstallation = Vertragsnamen des Generators (sonst liest der Import „Basisvertrag“ als Änderung zu „Basis“)
  grundbestand: [...G.bestandDatensaetze(welt), { id: 'listen', art: 'einstellung', d: { vertrag: G.VERTRAEGE } }],
  listen: listen.map((l, i) => {
    const z = lauf.listen[i];
    return { name: l.name, vollstaendig: l.vollstaendig, zeilen: l.zeilen, abweichungen: l.abweichungen,
      erwartet: { zeilen: l.zeilen.length, kundenNeu: z.zahlen.kundenNeu, objekteNeu: z.zahlen.objekteNeu, anlagenNeu: z.zahlen.anlagenNeu, anlagenGeaendert: z.zahlen.anlagenGeaendert, kundenGeaendert: z.zahlen.kundenGeaendert,
        reaktivierungen: z.zahlen.reaktivierungen, klaerungenNeu: z.zahlen.klaerungenNeu, rueckfragen: z.anlagen.rueckfragen, kuendigungVorgeschlagen: z.kuendigung.vorgeschlagen, kuendigungLautDatei: z.kuendigung.lautDatei, fehlerzeilen: z.fehlerzeilen.gesamt } };
  }),
  endbestand: Object.fromEntries(Object.entries(lauf.roh).map(([a, L]) => [a, L.map(frei)])),
  verlauf: listen.verlauf, welt: { kunden: welt.kunden.length, objekte: welt.objekte.length, anlagen: welt.anlagen.length },
};
fs.writeFileSync(aus, JSON.stringify(out));
console.log(`Seed ${seed}: ${listen.length} Listen, ${out.welt.kunden} Kunden im Grundbestand → ${aus}`);
