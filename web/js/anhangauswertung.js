// BMA Servicebuch – Anhänge auswerten (30.12.2026): öffnet für eine abgelegte Datei die vorhandene Vorschau (Plan, Verzeichnisse, Datei der Zentrale)
// bzw. legt das Blockschaltbild aus BuildWatch an. Übernommen wird nur dort und nach den Regeln dieser Importe; danach steht an der Datei „ausgewertet“.
import { UI, frage, toast, mehrzahl, jetztIso } from './kern.js';
import { hol, dateiBlob, dateiAngaben } from './speicher.js';
import * as F from './fach.js';
import * as AH from './anhaenge.js';
import * as LP from './lautsprecherplan.js';

/** Was die Anlage einer Datei zum Auswerten mitbringt (anhaenge.js › auswertbar) */
export const kannAnlage = (aid, ganzerAuftrag = false) => { const a = hol(aid); return { melder: !!F.typInfo(a?.typ)?.melder, linien: !!a && LP.hatLinien(a), ganzerAuftrag }; };
export const standVon = f => AH.stand(f, kannAnlage(f.anlage, !!f.meta?.ganzerAuftrag));

async function dateiVon(f) {
  if (f.datei) return f.datei;
  const b = await dateiBlob(f.id); return new File([b], f.name, { type: b.type });
}
/** Ziel öffnen (Knopf „Zum Plan“ …); der Entwurf eines Vorgangs öffnet gleich den richtigen Reiter */
export async function zumZiel(z) { if (z.reiter) (await import('./ibnanlage.js')).iaReiterSetzen(z.reiter); location.hash = z.hash; }

/** Eine Datei (Dateien der Zentrale: mehrere) auswerten → Ziel für meta.ziel, '' = abgebrochen */
async function eine(au, G) {
  const f = G[0], a = hol(f.anlage); if (!a) throw new Error('Die Anlage dieser Datei ist auf diesem Gerät nicht geladen.');
  const { phasenVon } = await import('./auftrag.js'), pid = !au ? '' : AH.entwurfVorgang(phasenVon(au.id), a.id, AH.schrittVon(f.bezug)), wo = pid ? 'pruefung:' + pid : 'anlage:' + a.id;
  const D = await Promise.all(G.map(dateiVon));
  if (AH.istPlan(f.kat)) {
    const PE = await import('./planeditor.js'), id = await PE.planAnlegen({ anlage: a.id, objekt: a.objekt || '', name: f.name.replace(/\.[^.]+$/, ''), datei: D[0], auftrag: au?.id || '', vorgang: AH.schrittVon(f.bezug), planart: f.kat });
    toast('Der Plan steht unter „Pläne“.'); await PE.nummernSuchen(id); return 'plan:' + id;
  }
  if (f.kat === 'Blockschaltbild') return 'dokument:' + await (await import('./dokumenteditor.js')).bsbAusBuildWatch(a, pid ? hol(pid) : null, au, D[0]);
  if (f.kat === 'Lautsprecherverzeichnis') {
    let ref = wo;
    if (!pid && (await import('./anlage.js')).anlageNurLesen(a)) {      // Anlagendaten ändert man über einen Vorgang
      if (!await frage('Lautsprecherlinien übernehmen', ['Dafür braucht die Anlage eine Anlagenänderung.', ['neu', 'Wird angelegt', au ? 'Anlagenänderung in diesem Auftrag' : 'Anlagenänderung an dieser Anlage'], ['bleibt', 'Bleibt abgelegt', 'Die Datei, auch ohne Auswerten']], 'Anlagenänderung anlegen')) return '';
      const neu = await (await import('./ibn.js')).aenderungStarten(a.id, au ? { auftrag: au.id } : {}); if (!neu) return '';
      ref = 'pruefung:' + neu;
    }
    return await (await import('./lautsprecherui.js')).einlesen(ref, D[0]) ? 'linien:' + ref : '';
  }
  if (f.kat === 'Meldegruppenverzeichnis' && pid) return await (await import('./importe.js')).melderImportDialog(a.id, pid, null, D) ? 'mg:' + wo : '';
  // Datei der Zentrale; Meldegruppen ohne laufenden Vorgang: dort steht, was sich ohne Anlagenänderung übernehmen lässt
  await (await import('./importzentrale.js')).dateienEinlesen(pid ? 'pruefung' : 'anlage', pid || a.id, D);
  return 'import:' + wo;
}

/** Dateien nacheinander auswerten (au = null: an der Anlage, ohne Auftrag). Abbruch einer Vorschau lässt die Datei „nicht ausgewertet“ und geht zur nächsten.
 *  Bei nur einer Datei öffnet sich danach das Ergebnis, wenn dort noch etwas zu tun ist. */
export async function auswerten(au, L) {
  const Z = AH.laufPlan(L); let fertig = 0, z = null;
  for (const [i, G] of Z.entries()) {
    UI.dialogHinweis = `Auswerten${Z.length > 1 ? ` ${i + 1} von ${Z.length}` : ''}: ${G.map(f => f.name).join(', ')}`;
    try {
      const ziel = await eine(au, G);
      if (ziel) { for (const f of G) await dateiAngaben(f.id, { ausgewertet: jetztIso(), ziel }); fertig += G.length; z = AH.ziel(ziel, au?.id || '', G[0].anlage); if (Z.length === 1 && /^(dokument|import):/.test(ziel)) { if (z) await zumZiel(z); return; } }
    } catch (e) { toast(`„${G[0].name}“ wurde nicht ausgewertet: ${e.message || e}`, 'fehler'); }
    finally { UI.dialogHinweis = ''; }
  }
  if (L.length > 1) toast(`${fertig} von ${mehrzahl(L.length, 'Datei', 'Dateien')} ausgewertet.`);
  UI.neuZeichnen();
}
