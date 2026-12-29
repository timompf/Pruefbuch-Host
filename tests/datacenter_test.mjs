// Hekatron Integral DataCenter „Daten / BMZ-Elemente“ (Lastenheft 16.12.2026, 4.1). Aufruf: node tests/datacenter_test.mjs
import fs from 'fs'; import zlib from 'zlib'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const BASIS = path.dirname(path.dirname(fileURLToPath(import.meta.url))), BSP = BASIS + '/tests/beispieldaten/';
const D = await import(pathToFileURL(BASIS + '/web/js/datacenter.js').href);
let ok = 0, nok = 0; const t = (b, n, x) => { if (b) ok++; else { nok++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };

// kleine XLSX-Lesehilfe für den Test (der Browser liest XLSX in importe.js): Zip + sharedStrings + erstes Blatt
function xlsxZeilen(datei) {
  const b = fs.readFileSync(datei), F = {};
  let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--;
  let p = b.readUInt32LE(e + 16); const n = b.readUInt16LE(e + 10);
  for (let k = 0; k < n; k++) { const nl = b.readUInt16LE(p + 28), el = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), name = b.subarray(p + 46, p + 46 + nl).toString();
    F[name] = { m: b.readUInt16LE(p + 10), cs: b.readUInt32LE(p + 20), o: b.readUInt32LE(p + 42) }; p += 46 + nl + el + cl; }
  const hol = name => { const f = F[name]; if (!f) return ''; const s = f.o + 30 + b.readUInt16LE(f.o + 26) + b.readUInt16LE(f.o + 28), d = b.subarray(s, s + f.cs); return (f.m ? zlib.inflateRawSync(d) : d).toString(); };
  const ent = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const sst = [...hol('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => ent([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  return [...hol('xl/worksheets/sheet1.xml').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => { const z = [];
    for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { let col = 0; for (const ch of c[1]) col = col * 26 + ch.charCodeAt(0) - 64;
      const v = (c[3] || '').match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? (c[3] || '').match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? '', s = /t="s"/.test(c[2]) ? sst[+v] : ent(v);
      while (z.length < col - 1) z.push(''); z[col - 1] = String(s).trim(); }
    return z; });
}
const csv = D.zeilenAusText(fs.readFileSync(BSP + 'hekatron_datacenter_bmz.csv', 'utf8'));
const txt = D.zeilenAusText(fs.readFileSync(BSP + 'hekatron_datacenter_bmz.txt').toString('utf16le'));
const xls = xlsxZeilen(BSP + 'hekatron_datacenter_bmz.xlsx');
const P = D.datacenterLesen(csv), P2 = D.datacenterLesen(txt), P3 = D.datacenterLesen(xls);
t(P && P.fmt.startsWith('Hekatron Integral – DataCenter'), 'CSV erkannt', P?.fmt);
t(JSON.stringify(P) === JSON.stringify(P2) && JSON.stringify(P) === JSON.stringify(P3), 'CSV, TXT und XLSX liefern dasselbe', [P2?.fmt, P3?.fmt]);

// Melder: 20, mit Top-Adresse, je Ring nach Top sortiert; Gruppen mit Text; Typen
const M = P.teilnehmer.filter(x => x.rolle === 'melder');
t(M.length === 20 && M.every(x => x.topologieSicher && Number.isInteger(x.top) && x.top === x.pos), '20 Melder mit Top-Adresse', M.slice(0, 2));
const r2 = P.teilnehmer.filter(x => x.ring === '2').map(x => x.top);
t(JSON.stringify(r2) === JSON.stringify([...r2].sort((a, b) => a - b)), 'Ring 2 nach Top-Adresse sortiert', r2);
t(P.rows.length === 21 && JSON.stringify(P.rows[0]) === JSON.stringify(['MG', 'Melder-Nr.', 'Meldertyp', 'Text', 'Primärleitung', 'Melderalter']), 'Vorschau: 20 Melderzeilen');
const z11 = P.rows.find(r => r[0] === '1' && r[1] === '1'), z21 = P.rows.find(r => r[0] === '2' && r[1] === '1'), z43 = P.rows.find(r => r[0] === '4' && r[1] === '3'), z51 = P.rows.find(r => r[0] === '5' && r[1] === '1');
t(z11[2] === 'DKM' && z21[2] === 'O/T' && z43[2] === 'TDM' && z51[2] === 'RAS', 'Meldertyp aus Subtyp: DKM, Mehrkriterien → O/T, MaxDif → TDM, RAS', [z11, z21, z43, z51]);
t(z11[3] === 'HFM Treppenhaus Nord 1' && !P.rows.some(r => String(r[3]).startsWith('*')), 'Kundentext ohne führendes „*“', z11);
t(P.mg['4'] === 'Flur OG' && P.mgRinge['4'] === '1,2', 'Gruppen: Text und Ringe („1,2“)', [P.mg, P.mgRinge]);
t(M.find(x => x.mg === 1 && x.nr === 1).typ === 'MCP-535X' && M.find(x => x.mg === 2 && x.nr === 1).artnr === undefined, 'Hardware → Typ am Teilnehmer');

// Steuerungen, Auslöser, Zentrale, Akku, Bestandteile, FWP
t(P.steuerungen.length === 4 && P.steuerungen[0].subtyp === 'Hauptmelder' && P.steuerungen[0].ueberwacht === true && P.steuerungen[0].anschluss.modul === 'B8 BAF' && P.steuerungen[0].anschluss.anschluss === '1', 'Hauptmelder in steuerungen mit Anschluss', P.steuerungen[0]);
t(P.steuerungen[1].subtyp === 'Hauptsirene' && P.steuerungen[3].ring === '2' && P.steuerungen[3].pos === 13, 'Hauptsirene; Steuerung am Ring', P.steuerungen);
t(P.teilnehmer.some(x => x.rolle === 'steuerung' && x.ring === '2' && x.top === 13 && x.ort === 'Ansteuerung RWA Halle'), 'Steuerung am Ring ist Teilnehmer');
t(JSON.stringify(P.ausloeser.map(x => [x.art, x.nr]).sort()) === JSON.stringify([['alarmbereich', '1'], ['eingang', '1'], ['eingang', '501'], ['extern', '1001'], ['extern', '500'], ['verzoegerung', '1']]), 'Auslöser: Eingang, Extern, Alarmierungsbereich, Verzögerungsebene', P.ausloeser);
t(P.ausloeser.find(x => x.nr === '500').text === 'Amok-Taster OG', 'Text des Auslösers');
t(P.teilnehmer.some(x => x.rolle === 'eingang' && x.typ === 'MCP-535X' && x.top === 13 && x.ring === '1'), 'Amok-Taster als Ringteilnehmer');
t(P.teilnehmer.filter(x => x.rolle === 'modul').length === 2 && P.teilnehmer.find(x => x.rolle === 'modul' && x.typ === 'BX-OI3').verknuepft === 'E: 1 | S: 1101', 'Module mit verknüpften Eingängen/Steuerungen', P.teilnehmer.filter(x => x.rolle === 'modul'));
t(P.zentrale.typ === 'Integral EvoxX MF - B8-SCU-C' && P.zentrale.nr === '1', 'Teilzentrale → Zentralentyp', P.zentrale);
t(P.akku.anzahl === 2 && P.akku.ah === 44 && P.akku.text === 'Akku M 2 x 44Ah', 'Akku 2 × 44 Ah', P.akku);
t(P.bestandteile.length === 1 && P.bestandteile[0].typ === 'B8 ABF-MAP intern' && P.bestandteile[0].text === 'Bedienfeld Zentrale KG', 'Bedienfeld; ohne Hardware und Text ignoriert', P.bestandteile);
t(JSON.stringify(P.fwp) === JSON.stringify([{ typ: 'B3 FAT', nr: '101' }]), 'Feuerwehrbedienfeld', P.fwp);
t(/Netzstörung BMZ/.test(P.zentrale.info || ''), 'Netz: Kundentext als Info der Zentrale', P.zentrale);
t(!JSON.stringify(P.teilnehmer).includes('Proj.') && !JSON.stringify(P.teilnehmer).includes('P-Indikator') && P.teilnehmer.find(x => x.rolle === 'eingang' && x.ring === '2')?.info?.includes('Angeschlossen an Modul: BX-OI3'), 'info ohne die ignorierten Spalten');

// 4.4/4.5: Geräte und Akkus für den Vorschlag „Geräte aus dem Import“ (Zentrale, Bedienfeld, Feuerwehrperipherie; Akku mit Anzahl und Kapazität)
t(JSON.stringify(P.geraete.map(g => [g.kat, g.unterart || '', g.typ])) === JSON.stringify([['zentrale', '', 'Integral EvoxX MF - B8-SCU-C'], ['zentrale', '', 'B8 ABF-MAP intern'], ['fwp', 'FAT', 'B3 FAT']]), 'Geräte: Zentrale, Bedienfeld, FAT', P.geraete);
// Import & Zentrale (20.12.2026): Baugruppen aus der Spalte „BMZ Modul“, Zentralen aus Teilzentrale
t(JSON.stringify((P.baugruppen || []).map(b => [b.znr, b.typ, b.steckplatz, b.marke])) === JSON.stringify([['1', 'B8-ABF-MAP intern', '0', 'Hekatron'], ['1', 'B8-MCU32', '1', 'Hekatron'], ['1', 'B8-DXI2', '3', 'Hekatron'], ['1', 'B8-BAF', '9', 'Hekatron'], ['1', 'B8-PSU', '10', 'Hekatron']]), 'Baugruppen je Modul und Position einmal', P.baugruppen);
t(JSON.stringify(P.zentralen) === JSON.stringify([{ nr: '1', marke: 'Hekatron', typ: 'Integral EvoxX MF - B8-SCU-C', bez: '', sn: '' }]), 'Zentrale aus der Teilzentrale', P.zentralen);
t(JSON.stringify(P.akkus) === JSON.stringify([{ typ: 'Akku M 2 x 44Ah', anz: 2, ah: 44 }]), 'Akku für den Netzteil-Vorschlag', P.akkus);
// Review Focus 2: Spalten vertauscht + Zusatzspalte → gleiches Ergebnis; ohne Typ → Fehler
const k = csv.findIndex(r => r[0] === 'Typ'), perm = r => [r[4], ...r.slice(0, 4), ...r.slice(5), ''];   // Zusatzspalte leer (gefüllt ginge sie nach info)
const umgestellt = csv.map((r, i) => i < k ? r : i === k ? perm(r).slice(0, -1).concat('Neue Spalte') : perm(r));
t(JSON.stringify(D.datacenterLesen(umgestellt)) === JSON.stringify(P), 'Spalten vertauscht und Zusatzspalte → gleiches Ergebnis');
const ohneTyp = csv.map((r, i) => i === k ? r.map(c => c === 'Typ' ? 'Art' : c) : r);
t(D.datacenterLesen(ohneTyp)?.fehler?.includes('Typ'), 'ohne Spalte „Typ“ → Fehler', D.datacenterLesen(ohneTyp));
t(D.datacenterLesen([['Nummer', 'Typ', 'TZ/Ring/Pos'], ['Gruppe 1/1', 'X', '1/1/1']]) === null, 'anderes Format → null');

// „Daten / Info / Summe“ → abweisen
const IS = D.zeilenAusText(fs.readFileSync(BSP + 'hekatron_datacenter_info_summe.csv', 'utf8'));
t(D.datacenterInfoSumme(IS) && !D.datacenterInfoSumme(csv), 'Info/Summe erkannt');
t(/nur Mengenübersicht/.test(D.datacenterLesen(IS)?.fehler || ''), 'Info/Summe → Fehler mit Hinweis', D.datacenterLesen(IS));

// 4.5: Steuerungen als Teilnehmer tragen den BMZ-Subtyp (ÜE-Erkennung im Steuergruppen-Vorschlag)
{ const st = P.teilnehmer.find(t => t.rolle === 'steuerung' && /RWA/.test(t.ort)); t(st?.subtyp === 'Brandfallsteuerung' && st.ring === '2', 'Steuerung am Ring als Teilnehmer mit Subtyp', st); }

// 29.12.2026: Angaben der Steuerungen kommen in den Vorschlag
{ const G = await import(pathToFileURL(BASIS + '/web/js/steuergruppen.js').href), V = G.importVorschlag(P, { mitGruppen: true }), F = G.freigeben(V.gruppen, V.tn), h = F.find(g => g.nr === P.steuerungen[0].nr);
  t(h && h.art === 'Übertragung Brand' && h.ueberw === 'Ja' && /^B8 BAF · Position .+ · Anschluss 1$/.test(h.anschluss) && h.znr === '1' && F.length === 4 && F.every(g => g.nr), 'Vorschlag mit Nummer, Zentrale, Anschluss, Überwachung', F); }
console.log(`DataCenter: ${ok} bestanden, ${nok} fehlgeschlagen`);
process.exit(nok ? 1 : 0);
