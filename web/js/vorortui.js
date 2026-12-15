// BMA Servicebuch – Starten, Pausieren, Fortsetzen der Vorgänge (Spec 2026-12-14, C „Pausieren“).
// Vor-Ort-Einträge stehen je Eintrag in einem Feld vo_<id> am Ziel des Vorgangs (vorort.js: vorgangZiel):
// Prüfung oder Einsatz mit Auftrag → am Auftrag, sonst am Vorgang selbst. `status` bleibt unverändert; pausiert ist ein eigenes Feld.
import { A, UI, esc, de, heute, jetztIso, uid, dialog, felder, lesen, pflicht, komma } from './kern.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as V from './vorort.js';
import * as PE from './personen.js';
import * as BU from './buchung.js';

const gleich = (a, b) => PE.schluessel(a) === PE.schluessel(b);
const jetzt = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${heute()}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const techniker = () => S.benutzer?.name || '';
/** „mein“ = Name gehört zu meinen Namen (Konto, Personen, Aliase; personen.js) */
const istMeinName = () => { const n = PE.meineNamen(S.benutzer, liste('person')); return name => PE.istMein(name, n); };

/** Ziel (Datenart und Kennung) eines Vorgangs; fehlt der Auftrag auf diesem Gerät (beschränkte Sicht), der Vorgang selbst */
export function ziel(quelle, id) {
  const v = hol(id), z = v && V.vorgangZiel({ ...v, quelle, id });
  return z && hol(z.id) ? z : v ? { art: quelle, id } : null;
}
/** Läuft der Vorgang aus Sicht des angemeldeten Technikers? = eigener offener Eintrag von heute.
 *  Das gemeinsame Feld „pausiert“ (für Filter in „Mein Bereich“) entscheidet den Knopf nicht: pausiert A, läuft er für B weiter. */
const laeuft = r => V.laeuftFuer(r, techniker(), heute(), gleich);

/** Schaltfläche im Kopf: „⏸ Pausieren“ bzw. „▶ Fortsetzen“ (noch nie gestartet: „▶ Starten“) */
export function voKnopf(quelle, id) {
  const z = ziel(quelle, id), r = z && hol(z.id);
  if (!r || !F.darf(1)) return '';
  const d = `data-q="${esc(quelle)}" data-id="${esc(id)}"`;
  if (laeuft(r)) return `<button class="b" data-a="voPause" ${d} title="Vor-Ort-Zeit für heute beenden">⏸ Pausieren</button>`;
  return `<button class="b primaer" data-a="voWeiter" ${d} title="Vor-Ort-Zeit ab jetzt erfassen">▶ ${V.eintraege(r).length ? 'Fortsetzen' : 'Starten'}</button>`;
}

/** Starten bzw. Fortsetzen: offener Eintrag des eigenen Technikers für heute am Ziel; bei Prüfungen heute zusätzlich in „tage“ */
export function vorgangStarten(quelle, id) {
  const z = ziel(quelle, id); if (!z) return;
  speichere(z.art, z.id, V.starten(hol(z.id), { jetzt: jetzt(), techniker: techniker(), neueId: uid() }, gleich));
  const v = hol(id);
  if (quelle === 'pruefung' && v && v.status === 'laufend' && !(v.tage || []).includes(heute())) speichere('pruefung', id, { tage: [...(v.tage || []), heute()].sort() });   // wie „＋ Tag“
  // am Auftrag: heute auch in „tage“ meiner übrigen laufenden Prüfungsphasen dieses Auftrags
  if (z.art === 'auftrag') for (const x of V.tageNachtragen(liste('pruefung'), z.id, heute(), istMeinName())) speichere('pruefung', x.id, { tage: x.tage });
}
/** Starten beim Anlegen eines Vorgangs: nur wenn er für heute und für mich angelegt wird (Techniker gehört zu meinen Namen).
 *  Nachträglich erfasste Vorgänge und Vorgänge für andere Techniker (Büro legt an) bekommen keinen Vor-Ort-Eintrag in meinem Namen. */
export function startenBeimAnlegen(quelle, id, datum) { if (id && datum === heute() && V.istMeinVorgang(hol(id), istMeinName())) vorgangStarten(quelle, id); }

/** Beim Abschließen/Abbrechen eines eigenständigen Vorgangs bzw. Fertigstellen eines Auftrags: offenen Eintrag des eigenen Technikers
 *  von heute schließen (wie Pausieren, ohne Stundendialog). Ist das Ziel ein Auftrag, bleibt sein Eintrag beim Ende einer Phase offen. */
export function vorgangBeenden(quelle, id) {
  const z = ziel(quelle, id); if (!z || z.art !== quelle || z.id !== id) return;
  const r = hol(id); if (!r || !laeuft(r)) return;
  speichere(quelle, id, V.pausieren(r, { jetzt: jetzt(), techniker: techniker() }, gleich));
}
/** Pausieren: schließt den offenen Eintrag des eigenen Technikers von heute. Am Auftrag: fehlen für heute Stunden, fragt ein Dialog. */
export async function vorgangPausieren(quelle, id) {
  const z = ziel(quelle, id); if (!z) return;
  const t = techniker(), h = heute();
  speichere(z.art, z.id, V.pausieren(hol(z.id), { jetzt: jetzt(), techniker: t }, gleich));
  if (z.art !== 'auftrag') return;
  const au = hol(z.id), B = liste('buchung', x => x.auftrag === z.id && !x.weg);
  if (!V.fehlenStunden(au, B, t, h, gleich)) return;
  const min = V.zeilen(au, [], h, gleich).filter(e => e.datum === h && gleich(e.techniker, t) && e.dauerMin != null).reduce((s, e) => s + e.dauerMin, 0);
  const vg = quelle !== 'auftrag' ? id : '', an = (vg && hol(vg)?.anlage) || F.auftragAnlagen(au)[0];
  await dialog('Stunden für heute', `<p class="mut">Für heute (${esc(t)}) ist am Auftrag ${esc(au.nummer || '')} noch keine Stundenbuchung erfasst. Vorschlag: die Zeit vor Ort, gerundet auf 0,25 h.</p>
    <div class="raster">${felder([['std', 'Stunden', 'zahl', { pflicht: true, platz: 'z. B. 7,5' }]], { std: komma(V.vorschlagStunden(min), 2) }, 'vs-')}</div>`, {
    okText: 'Speichern', abbrechen: 'Später', beiOk: d => {
      pflicht(d); const z2 = BU.stundenZeile({ datum: h, techniker: t, std: lesen(d).std });
      return speichere('buchung', null, { ...z2, auftrag: z.id, ...(an ? { anlage: an } : {}), ...(vg ? { vorgang: vg } : {}), nachweis: 'offen', von: t, erfasst: jetztIso() });
    }
  });
}
A.voWeiter = el => { vorgangStarten(el.dataset.q, el.dataset.id); UI.neuZeichnen(); };
A.voPause = async el => { await vorgangPausieren(el.dataset.q, el.dataset.id); UI.neuZeichnen(); };

// ---------------------------------------------------------------- Tabelle „Zeiten vor Ort“ (Spec C)
const hm = min => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
/** Tabelle „Zeiten vor Ort“. v = Datensatz mit den Einträgen vo_<id> (Ziel), buchungen = Stundenbuchungen des Auftrags
 *  (null bei eigenständiger Prüfung: „Stunden erfasst“ zeigt dann „–“), art = Datenart von v (für ✎). Leer, wenn es keine Einträge gibt. */
export function zeitenTabelle(v, buchungen, art = 'auftrag', nurLesen = false) {
  const Z = V.zeilen(v, buchungen || [], heute(), gleich);
  if (!Z.length) return '';
  const ed = F.darf(1) && !nurLesen, sm = V.summe(Z), erfasst = Math.round((buchungen || []).filter(b => b && b.typ === 'stunde').reduce((s, b) => s + (+b.std || 0), 0) * 100) / 100;
  const zeile = e => {
    const dauer = e.fehlerhaft ? '<span class="rot">Ende vor Beginn ⚠</span>' : e.endeFehlt ? '<span class="rot">Ende fehlt ⚠</span>' : e.offen ? '<b>läuft</b>' : hm(e.dauerMin ?? 0);
    const std = e.stunden != null ? komma(e.stunden, 2) : buchungen && e.bis && !e.fehlerhaft ? '<span class="rot" title="Für diesen Tag und Techniker ist keine Stundenbuchung erfasst">⚠</span>' : '–';
    return `<tr data-vo="${esc(e.id)}"${e.fehlerhaft || e.endeFehlt ? ' class="warn fehlerhaft"' : ''}><td>${e.datum ? de(e.datum) : '–'}</td><td>${esc(e.von || '–')}</td><td>${e.bis ? esc(e.bis) : e.offen ? '–' : ''}</td><td>${dauer}</td><td>${std}</td><td>${esc(e.techniker || '–')}</td><td>${ed ? `<button class="b mini" data-a="voBearb" data-art="${esc(art)}" data-id="${esc(v.id)}" data-e="${esc(e.id)}" title="Eintrag bearbeiten" aria-label="Eintrag bearbeiten">✎</button>` : ''}</td></tr>`;
  };
  return `<div class="karte" id="vo-zeiten-karte"><h3>Zeiten vor Ort</h3><table class="liste eng vo-zeiten"><thead><tr><th>Datum</th><th>Beginn</th><th>Ende</th><th>Dauer</th><th>Stunden erfasst</th><th>Techniker</th><th></th></tr></thead><tbody>${Z.map(zeile).join('')}</tbody>
    <tfoot><tr><td colspan="7"><b>Summe ${hm(sm.minuten)}</b> · erfasst ${buchungen ? komma(erfasst, 2) + ' h' : '–'}</td></tr></tfoot></table></div>`;
}
/** Tabelle für einen Vorgang oder Auftrag: Einträge und Stundenbuchungen am Ziel (Prüfung im Auftrag → die des Auftrags) */
export function zeitenFuer(quelle, id, nurLesen = false) {
  const z = ziel(quelle, id), r = z && hol(z.id); if (!r) return '';
  return zeitenTabelle(r, z.art === 'auftrag' ? liste('buchung', b => b.auftrag === z.id && b.typ === 'stunde' && !b.weg) : null, z.art, nurLesen);
}
A.voBearb = async el => {
  const { art, id, e } = el.dataset, r = hol(id), E = r && V.eintraege(r).find(x => x.id === e); if (!E) return;
  await dialog('Zeit vor Ort bearbeiten', `<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['von', 'Beginn', 'zeit', { pflicht: true }], ['bis', 'Ende', 'zeit', { hilfe: 'leer = läuft noch' }], ['techniker', 'Techniker', 'text', { pflicht: true }]], E, 'vz-')}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d); return speichere(art, id, { ['vo_' + e]: { datum: x.datum, von: x.von, bis: x.bis, techniker: x.techniker } }); }
  });
  UI.neuZeichnen();
};
