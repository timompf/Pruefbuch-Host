// BMA Servicebuch – Ablage beim Abschluss eines Auftrags (Liste vom 12.12.2026): Die Dokumente des Auftrags werden fertiggestellt und als PDF
// in der Dokumentation der Anlage abgelegt; die Pläne mit eingezeichneten Meldern und Messpunkten als Planstand (gesperrte Kopie) an der Anlage.
// Notizen auf den Plänen nur nach Rückfrage.
import { A, UI, esc, de, jetztIso, dialog, toast, mehrzahl } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';

/** Was zum Auftrag abzulegen ist: noch nicht fertiggestellte Dokumente seiner Prüfungen und die Pläne seiner Anlagen/Objekte */
export function ablageUmfang(au, PE) {
  const P = new Set(liste('pruefung', p => p.auftrag === au.id).map(p => p.id));
  const doks = liste('dokument', d => d.pruefung && P.has(d.pruefung) && !d.fertig && !d.weg).sort((a, b) => String(a.titel).localeCompare(String(b.titel), 'de'));
  return { doks, plaene: PE.planeDesAuftrags(au) };
}
/** Dialog und Ablage → true, wenn abgelegt wurde */
export async function auftragAblegen(auId) {
  const au = hol(auId); if (!au || !F.darf(1)) return false;
  const PE = await import('./planeditor.js'), { doks, plaene } = ablageUmfang(au, PE);
  if (!doks.length && !plaene.length) { toast('Zu diesem Auftrag gibt es keine offenen Dokumente und keine Pläne zum Ablegen.'); return false; }
  const hatNotizen = plaene.some(p => PE.markerVon(p.id).some(m => (m.art || m.ebene) === 'notiz'));
  const r = await dialog('Dokumentation an der Anlage ablegen', `<p>Auftrag <b>${esc(au.nummer || '')}</b> ${esc(au.titel || '')}</p>
    <h3>Dokumente <small class="mut">${doks.length}</small></h3>${doks.length ? `<p class="mut klein">Werden mit dem heutigen Datum fertiggestellt, gesperrt und als PDF in der Dokumentation der Anlage abgelegt.</p><ul class="schlicht" id="ab-doks">${doks.map(d => `<li>${esc(d.titel)}${Object.keys(d.unterschriften || {}).length ? '' : ' <small class="mut">ohne Unterschrift</small>'}</li>`).join('')}</ul>` : '<p class="leer">Keine offenen Dokumente (schon fertiggestellte liegen bereits an der Anlage).</p>'}
    <h3>Pläne <small class="mut">${plaene.length}</small></h3>${plaene.length ? `<p class="mut klein">Je Plan entsteht ein Planstand (nicht bearbeitbare Kopie) mit den eingezeichneten Meldern und Messpunkten samt Messwerten – zu finden unter Anlage › Pläne › Planstände.</p><ul class="schlicht" id="ab-plaene">${plaene.map(p => `<li>${esc(p.name)} <small class="mut">${PE.markerVon(p.id).length} Marker</small></li>`).join('')}</ul>
    <label class="check"><input type="checkbox" id="ab-notizen" data-k="notizen" ${hatNotizen ? '' : 'disabled'}> Notizen auf den Plänen mit ablegen${hatNotizen ? '' : ' <small class="mut">(keine vorhanden)</small>'}</label>` : '<p class="leer">Keine Pläne.</p><input type="checkbox" id="ab-notizen" hidden>'}`,
    { okText: 'Ablegen', abbrechen: 'Nicht ablegen', beiOk: d => ({ notizen: !!d.querySelector('#ab-notizen')?.checked }) });
  if (!r) return false;
  const fehler = [], D = await import('./dokumenteditor.js'), abgelegt = [];
  for (const d of doks) { const x = await D.dokFertigstellen(d.id); abgelegt.push(d.id); if (!x.ok) fehler.push(`${d.titel}: ${x.meldung}`); }
  const staende = plaene.length ? PE.planstandKopieren(au.anlage, `Auftrag ${au.nummer || ''} · abgeschlossen ${de(jetztIso().slice(0, 10))}`.trim(), { plaene, ohneNotizen: !r.notizen, extra: { auftrag: au.id } }) : [];
  const alt = hol(auId).ablage || {};
  speichere('auftrag', auId, { ablage: { zeit: jetztIso(), von: S.benutzer.name, dokumente: [...(alt.dokumente || []), ...abgelegt], planstand: [...(alt.planstand || []), ...staende], notizen: !!r.notizen } });
  toast(`Abgelegt: ${mehrzahl(abgelegt.length, 'Dokument', 'Dokumente')}, ${mehrzahl(staende.length, 'Planstand', 'Planstände')}.${fehler.length ? ' PDF fehlt bei: ' + fehler.join('; ') : ''}`, fehler.length ? 'fehler' : undefined);
  UI.neuZeichnen();
  return true;
}
/** Zeile für die Übersicht des Auftrags */
export function ablageZeile(au, ed) {
  const ab = au.ablage;
  return `<span id="au-ablage">${ab ? `abgelegt am ${de(String(ab.zeit).slice(0, 10))} von ${esc(ab.von || '')}: ${mehrzahl((ab.dokumente || []).length, 'Dokument', 'Dokumente')}, ${mehrzahl((ab.planstand || []).length, 'Planstand', 'Planstände')}${ab.notizen ? ' (mit Notizen)' : ''}` : 'noch nicht an der Anlage abgelegt'}</span>${ed ? ` <button class="b mini" data-a="auAblage" data-id="${esc(au.id)}">${ab ? 'Erneut ablegen …' : 'An der Anlage ablegen …'}</button>` : ''}`;
}
A.auAblage = el => auftragAblegen(el.dataset.id);
