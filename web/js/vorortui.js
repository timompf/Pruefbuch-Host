// BMA Servicebuch – Starten, Pausieren, Fortsetzen der Vorgänge (Spec 2026-12-14, C „Pausieren“).
// Vor-Ort-Einträge stehen je Eintrag in einem Feld vo_<id> am Ziel des Vorgangs (vorort.js: vorgangZiel):
// Prüfung oder Einsatz mit Auftrag → am Auftrag, sonst am Vorgang selbst. `status` bleibt unverändert; pausiert ist ein eigenes Feld.
import { zeilenListe } from './folgen.js';
import { A, UI, esc, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, komma, toast, bestaetigen } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as AF from './abschlussanfrage.js';
import * as V from './vorort.js';
import * as PE from './personen.js';
import * as BU from './buchung.js';
import * as ZW from './zuweisung.js';
import * as AG from './angaben.js';
import { vorgangAuftragSichern } from './vorgangauftrag.js';
import { artText } from './terminarten.js';
import * as AR from './arbeiten.js';
import { TAGE_KURZ, wochentag } from './notdienst.js';
import { zeileHtml, kopfzeileHtml } from './eintragsliste.js';

const gleich = (a, b) => PE.schluessel(a) === PE.schluessel(b);
const jetzt = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${heute()}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const techniker = () => S.benutzer?.name || '';
/** „mein“ = Name gehört zu meinen Namen (Konto, Personen, Aliase; personen.js) */
const istMeinName = () => { const n = PE.meineNamen(S.benutzer, liste('person'), F.technikerKonten()); return name => PE.istMein(name, n); };

/** Ziel (Datenart und Kennung) eines Vorgangs. Gehört der Vorgang zu einem Auftrag, der auf diesem Gerät fehlt (beschränkte Sicht,
 *  noch nicht abgeglichen), gibt es kein Ziel (null): die Zeiten würden sonst auf zwei Datensätze verteilt. Aufrufer: hinweisAuftragFehlt(). */
export function ziel(quelle, id) {
  const v = hol(id), z = v && V.vorgangZiel({ ...v, quelle, id });
  return z && hol(z.id) ? z : null;
}
const FEHLT = 'Auftrag noch nicht geladen – bitte abgleichen';
const auftragFehlt = (quelle, id) => { const v = hol(id); return !!v && !ziel(quelle, id); };
/** Läuft der Vorgang aus Sicht des angemeldeten Technikers? = eigener offener Eintrag von heute.
 *  Das gemeinsame Feld „pausiert“ (für Filter in „Mein Bereich“) entscheidet den Knopf nicht: pausiert A, läuft er für B weiter. */
const laeuft = r => V.laeuftFuer(r, techniker(), heute(), gleich);

/** Schaltfläche im Kopf für die Zeit vor Ort: „⏸ Zeit pausieren“ bzw. „▶ Zeit fortsetzen“ (noch nie gestartet: „▶ Zeit starten“). Sie sagt, was sie tut, und ist
 *  nicht die Hauptaktion der Seite (29.12.2026); am Handy kurz „▶ Zeit“ bzw. „⏸ Zeit“ */
const zeitKnopf = (a, attr, zeichen, tun, titel) => `<button type="button" class="b vo-knopf" data-a="${a}" ${attr} title="${titel}" aria-label="Zeit ${tun}">${zeichen} Zeit<span class="nurpc"> ${tun}</span></button>`;
export function voKnopf(quelle, id) {
  const z = ziel(quelle, id), r = z && hol(z.id);
  if (!F.darf(1) || quelle === 'pruefung' && F.anfrageGesperrt(hol(id))) return '';
  if (r && z.art === 'auftrag' && F.auftragFertig(r)) return '';      // abgeschlossener Auftrag: nichts mehr zu starten oder zu pausieren (Fehler 21.12.2026)
  if (!r) return auftragFehlt(quelle, id) ? zeitKnopf('voWeiter', `data-q="${esc(quelle)}" data-id="${esc(id)}"`, '▶', 'starten', FEHLT) : '';
  const d = `data-q="${esc(quelle)}" data-id="${esc(id)}"`;
  if (laeuft(r)) return zeitKnopf('voPause', d, '⏸', 'pausieren', 'Zeit vor Ort für heute beenden');
  return zeitKnopf('voWeiter', d, '▶', V.eintraege(r).length ? 'fortsetzen' : 'starten', 'Zeit vor Ort ab jetzt erfassen');
}

/** Starten bzw. Fortsetzen: offener Eintrag des eigenen Technikers für heute am Ziel; bei Prüfungen heute zusätzlich in „tage“ */
export function vorgangStarten(quelle, id) {
  if (quelle === 'pruefung' || quelle === 'einsatz') vorgangAuftragSichern(quelle, id);   // Lastenheft 16.12. (1.0a): alter Vorgang ohne Auftrag bekommt beim Fortsetzen einen internen
  const z = ziel(quelle, id); if (!z) { if (auftragFehlt(quelle, id)) toast(FEHLT, 'fehler'); return; }
  speichere(z.art, z.id, V.starten(hol(z.id), { jetzt: jetzt(), techniker: techniker(), neueId: uid(), vorgang: z.art === 'auftrag' && quelle !== 'auftrag' ? id : '' }, gleich));   // 1.0b: Phase am Auftrag
  const v = hol(id);
  if (quelle === 'einsatz' && v?.geplantAm && v.status === 'offen' && !v.rev && !v.rev_nr && !Object.keys(v.unterschriften || {}).length) speichere('einsatz', id, { geplantAm: '', ...(v.datum === v.geplantAm && v.datum < heute() ? { datum: heute() } : {}) });   // geplanter Schritt: Datum = erster Tag vor Ort, außer es wurde selbst gewählt
  if (quelle === 'pruefung' && v && v.status === 'laufend' && !(v.tage || []).includes(heute())) speichere('pruefung', id, { tage: [...(v.tage || []), heute()].sort() });   // wie „＋ Tag“
  // am Auftrag: heute auch in „tage“ meiner übrigen laufenden Prüfungsphasen dieses Auftrags
  if (z.art === 'auftrag') for (const x of V.tageNachtragen(liste('pruefung', p => !AF.offen(p)), z.id, heute(), istMeinName())) speichere('pruefung', x.id, { tage: x.tage });
}
/** Starten beim Anlegen eines Vorgangs: nur wenn er für heute und für mich angelegt wird (Techniker gehört zu meinen Namen).
 *  Nachträglich erfasste Vorgänge und Vorgänge für andere Techniker (Büro legt an) bekommen keinen Vor-Ort-Eintrag in meinem Namen. */
export function startenBeimAnlegen(quelle, id, datum) { if (id && datum === heute() && V.istMeinVorgang(hol(id), istMeinName())) vorgangStarten(quelle, id); }

/** Beim Abschließen/Abbrechen eines eigenständigen Vorgangs bzw. Fertigstellen eines Auftrags: offenen Eintrag des eigenen Technikers
 *  von heute schließen (wie Pausieren, ohne Stundendialog). Ist das Ziel ein Auftrag, bleibt sein Eintrag beim Ende einer Phase offen. */
export function vorgangBeenden(quelle, id) {
  const z = ziel(quelle, id); if (!z || z.art !== quelle || z.id !== id) return;
  const r = hol(id); if (!r || (!laeuft(r) && r.pausiert !== true)) return;
  speichere(quelle, id, V.beenden(r, { jetzt: jetzt(), techniker: techniker() }, gleich));      // beendet ist nicht „pausiert“ (Fehler 21.12.2026)
}
/** Abschluss angefragt (30.12.2026): die eigene laufende Zeit dieses Schritts endet, auch wenn sie am Auftrag steht. Zeiten anderer Schritte laufen weiter. */
export function schrittZeitBeenden(quelle, id) {
  const z = ziel(quelle, id), r = z && hol(z.id); if (!r) return;
  if (z.id === id) return vorgangBeenden(quelle, id);
  if (V.eintraege(r).some(e => !e.bis && e.vorgang === id && e.datum === heute() && gleich(e.techniker, techniker()))) speichere(z.art, z.id, V.beenden(r, { jetzt: jetzt(), techniker: techniker() }, gleich));
}
/** Abschluss einer eigenständigen Prüfung: auch offene Einträge anderer Techniker schließen (mit der Abschlusszeit).
 *  Gehört die Prüfung zu einem Auftrag, bleiben die Einträge des Auftrags offen (andere Phasen laufen weiter). */
export function vorgangAlleBeenden(quelle, id) {
  const z = ziel(quelle, id); if (!z || z.art !== quelle || z.id !== id) return;
  const f = V.offeneSchliessen(hol(id), jetzt().slice(11, 16));
  if (Object.keys(f).length) speichere(quelle, id, f);
}
/** Offene Termine eines Schritts (feld „vorgang“) oder Auftrags (feld „auftrag“) beim Abschluss (27.12.2026): bis heute → erledigt, spätere bleiben offen.
 *  Den Erledigt-Haken setzt jeder, auch ohne Terminrecht (server.py: nur_erledigt). */
export const termineVon = (feld, id) => AG.termineBeimAbschluss(F.terminTeile({ [feld]: id }), heute());
/** erledigt nur die Arbeiten dieses Schritts bzw. Auftrags; andere Arbeiten desselben Termins bleiben offen (30.12.2026) */
export const termineErledigen = (feld, id) => { for (const t of termineVon(feld, id).erledigt) speichere('termin', t.id, AR.erledigen(hol(t.id), { [feld]: id })); };
/** noch offene Termine des Vorgangs als Zeile für die Rückfrage beim Abschließen (folgen.js) */
export const termineZeile = id => { const O = termineVon('vorgang', id).offen; return O.length ? ['vorher', O.length === 1 ? 'Termin noch offen' : 'Termine noch offen', zeilenListe(O.map(t => [t.datum ? de(t.datum) : '', artText(t)].filter(Boolean).join(' '))), O.length === 1 ? 'bleibt auch nach dem Abschließen offen' : 'bleiben auch nach dem Abschließen offen'] : null; };
/** Lastenheft 16.12.2026 (1.0a): Ist der beendete Vorgang (Abschluss, Abbruch) der letzte offene seines internen Auftrags, ist der interne Auftrag
 *  fertig: letzter Status, offene Zeiten vor Ort aller Techniker mit der Abschlusszeit beendet – wie früher bei der eigenständigen Prüfung.
 *  Echte Aufträge bleiben unberührt (andere Phasen laufen weiter, fertig meldet der Auftrag selbst). */
const BEENDET = ['abgeschlossen', 'abgebrochen', 'storniert'];
export function internerAuftragFertig(id) {
  const v = hol(id), au = v?.auftrag ? hol(v.auftrag) : null;
  if (!au?.intern || F.auftragFertig(au) || !F.darf(1)) return false;
  const offen = [...liste('einsatz'), ...liste('pruefung')].filter(x => x.auftrag === au.id && x.id !== id && !BEENDET.includes(x.status));
  if (offen.length) return false;
  const st = F.listen().auftragstatus.at(-1);
  speichere('auftrag', au.id, { ...V.offeneSchliessen(au, jetzt().slice(11, 16)), pausiert: false, status: st, verlauf: [...(au.verlauf || []), { stand: st, zeit: jetztIso(), von: S.benutzer?.name || '' }] });
  return true;
}
/** Gegenstück (30.12.2026): Wird ein abgebrochener Vorgang fortgesetzt, öffnet sich der interne Auftrag wieder, den der Abbruch geschlossen hat */
export function internerAuftragOeffnen(id) {
  const v = hol(id), au = v?.auftrag ? hol(v.auftrag) : null;
  if (!au?.intern || au.archiv || !F.auftragFertig(au) || !F.darf(1)) return false;
  const st = F.listen().auftragstatus[0];
  speichere('auftrag', au.id, { status: st, verlauf: [...(au.verlauf || []), { stand: st, zeit: jetztIso(), von: S.benutzer?.name || '' }] });
  return true;
}
/** Pausieren: schließt den offenen Eintrag des eigenen Technikers von heute. Am Auftrag: fehlen für heute Stunden, fragt ein Dialog. */
/** Stundenzeilen vor dem Speichern: kein Tag in der Zukunft, je Techniker und Tag höchstens 24 h einschließlich Fahrzeit – über alle Aufträge.
 *  Ab 10 h fragt der Dialog d nach, der zweite Klick bestätigt. */
export function tagPruefen(zeilen, d) {
  const B = liste('buchung', b => b.typ === 'stunde' && !b.weg), lang = new Map();
  zeilen.forEach((z, i) => {
    if (AG.inZukunft(z.datum, heute())) throw new Error('Stunden bitte erst buchen, wenn sie geleistet sind: Das Datum liegt in der Zukunft.');
    const da = AG.tagesSumme([...B, ...zeilen.slice(0, i).map(x => ({ ...x, typ: 'stunde' }))], z.datum, z.techniker, gleich), neu = (+z.std || 0) + (+z.fahrzeit || 0);
    if (da + neu > 24) throw new Error(`${z.techniker} hätte am ${de(z.datum)} mehr als 24 h: ${komma(da, 2)} h sind schon gebucht (alle Aufträge, mit Fahrzeit), dazu kämen ${komma(neu, 2)} h.`);
    lang.set(`${z.datum} ${PE.schluessel(z.techniker)}`, AG.langerTag(z.techniker, de(z.datum), Math.round((da + neu) * 100) / 100));
  });
  bestaetigen(d, [...lang.values()].filter(Boolean).join(' '));
}
const GANZ = '-', gewaehlt = x => x === GANZ ? '' : x, anlagenWahl = AN => [[GANZ, 'ganzer Auftrag (keine einzelne Anlage)'], ...AN.map(a => [a, hol(a) ? F.anlageTitel(hol(a), true) : a])];
export async function vorgangPausieren(quelle, id) {
  const z = ziel(quelle, id); if (!z) { if (auftragFehlt(quelle, id)) toast(FEHLT, 'fehler'); return; }
  const t = techniker(), h = heute();
  speichere(z.art, z.id, V.pausieren(hol(z.id), { jetzt: jetzt(), techniker: t }, gleich));
  if (z.art !== 'auftrag') return;
  const au = hol(z.id), B = liste('buchung', x => x.auftrag === z.id && !x.weg);
  if (!V.fehlenStunden(au, B, t, h, gleich)) return;
  const min = V.zeilen(au, [], h, gleich).filter(e => e.datum === h && gleich(e.techniker, t) && e.dauerMin != null).reduce((s, e) => s + e.dauerMin, 0);
  const vg = quelle !== 'auftrag' ? id : '', AN = F.auftragAnlagen(au), va = vg ? hol(vg)?.anlage || '' : '', wahl = AN.length > 1 && !va;      // mehrere Anlagen, kein Schritt: Anlage wählbar (29.12.2026)
  await dialog('Stunden für heute', `<p class="mut">Für heute (${esc(t)}) ist am Auftrag ${esc(au.nummer || '')} noch keine Stundenbuchung erfasst. Vorschlag: die Zeit vor Ort, gerundet auf halbe Stunden.</p>
    <div class="raster">${felder([['std', 'Stunden', 'zahl', { pflicht: true, platz: 'z. B. 7,5' }], ...(wahl ? [['anlage', 'Anlage', 'wahl', { werte: anlagenWahl(AN) }]] : [])], { std: komma(V.vorschlagStunden(min), 2), anlage: F.meineAnlage(au) || GANZ }, 'vs-')}</div>`, {
    okText: 'Speichern', abbrechen: 'Später', beiOk: d => {
      pflicht(d); const z2 = BU.stundenZeile({ datum: h, techniker: t, std: lesen(d).std }); tagPruefen([z2], d);
      return speichere('buchung', null, { ...z2, auftrag: z.id, ...ZW.zielAnlage(wahl ? gewaehlt(lesen(d).anlage) : '', va, AN), ...(vg ? { vorgang: vg } : {}), nachweis: 'offen', von: t, erfasst: jetztIso() });
    }
  });
}
A.voWeiter = el => { vorgangStarten(el.dataset.q, el.dataset.id); UI.neuZeichnen(); };
A.voPause = async el => { await vorgangPausieren(el.dataset.q, el.dataset.id); UI.neuZeichnen(); };

// ---------------------------------------------------------------- Übersicht „Zeiten vor Ort“ (Spec C; seit 30.12.2026 je Tag und Techniker eine Zeile)
const hm = min => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
const tagText = d => d ? `${TAGE_KURZ[wochentag(d)]} ${de(d)}` : '–', spanne = e => e.offen && !e.endeFehlt ? `seit ${esc(e.von || '–')}` : `${esc(e.von || '–')}–${esc(e.bis || '?')}`;
/** Übersicht „Zeiten vor Ort“: je Tag und Techniker eine Zeile; aufgeklappt stehen die einzelnen Einträge mit Schritt und ✎.
 *  v = Datensatz mit den Einträgen vo_<id> (Ziel), buchungen = Stundenbuchungen des Auftrags (null bei eigenständiger Prüfung: keine Spalte „Stunden“),
 *  art = Datenart von v (für ✎), phasen: { id: Name } → Schritt (Lastenheft 16.12., 1.0b). Leer, wenn es keine Einträge gibt. */
export function zeitenUebersicht(v, buchungen, art = 'auftrag', nurLesen = false, phasen = null) {
  const Z = V.zeilen(v, buchungen || [], heute(), gleich);
  if (!Z.length) return '';
  const ed = F.darf(1) && !nurLesen, G = V.tage(Z, gleich), sm = V.summe(Z), gebucht = Math.round((buchungen || []).reduce((s, b) => s + (b?.typ === 'stunde' ? +b.std || 0 : 0), 0) * 100) / 100;
  // Tage ohne Stunden: gezählt am ganzen Auftrag, auch wenn die Übersicht auf einen Schritt gefiltert ist (Teil F, 19.12.2026)
  const fehlen = art === 'auftrag' && buchungen && hol(v.id) ? V.stundenVorschlaege(hol(v.id), liste('buchung', b => b.auftrag === v.id && !b.weg), gleich) : [];
  const knopf = (e, text, titel) => `<button type="button" class="b mini" data-a="voBearb" data-art="${esc(art)}" data-id="${esc(v.id)}" data-e="${esc(e.id)}" title="${titel}" aria-label="${titel}, ${esc(tagText(e.datum))}, ${esc(e.von || '–')}">${text}</button>`;
  const eintrag = e => `<li data-vo="${esc(e.id)}"${e.fehlerhaft || e.endeFehlt ? ' class="fehlerhaft"' : ''}><span>${spanne(e)}</span><span>${e.fehlerhaft ? '<span class="rot">Ende vor Beginn ⚠</span>' : e.endeFehlt ? '<span class="rot">Ende fehlt ⚠</span>' : e.offen ? '<b>läuft</b>' : `${hm(e.dauerMin ?? 0)} h`}</span><span class="mut">${esc(phasen?.[e.vorgang] || '')}</span>${ed ? knopf(e, '✎', 'Eintrag bearbeiten') : ''}</li>`;
  const zeile = (g, i) => {
    const f = g.fehler, dauer = [g.minuten != null ? `${hm(g.minuten)} h` : '', f ? `<span class="rot">${f.endeFehlt ? 'Ende fehlt' : 'Ende vor Beginn'} ⚠</span>` : '', g.offen ? '<b>läuft</b>' : ''].filter(Boolean).join(' · ');
    const std = g.stunden != null ? `${komma(g.stunden, 2)} h<span class="vt-wort"> gebucht</span>` : fehlen.some(x => x.datum === g.datum && gleich(x.techniker, g.techniker)) ? '<span class="rot" title="Für diesen Tag und Techniker sind keine Stunden gebucht"><span class="vt-wort">Stunden </span>fehlen ⚠</span>' : '<span class="vt-leer">–</span>';
    return zeileHtml({ k: `vo|${v.id}|${g.eintraege[0].id}`, did: `vo-tag-${i}`, id: g.eintraege[0].id, klasse: `vo-tag${f ? ' fehlerhaft' : ''}`, titel: tagText(g.datum),
      zellen: [['Techniker', esc(g.techniker || '–')], ['Zeiten', g.eintraege.map(e => `<span class="vt-zeit">${spanne(e)}</span>`).join(', ')], ['vor Ort', dauer], ...(buchungen ? [['Stunden', std]] : []), ...(phasen ? [['Schritt', esc(g.vorgaenge.map(x => phasen[x]).filter(Boolean).join(', '))]] : [])],
      mehr: `<ul class="schlicht vt-eintraege">${g.eintraege.map(eintrag).join('')}</ul>`, bearb: f && ed ? knopf(f, f.endeFehlt ? 'Ende eintragen' : 'Ende ändern', f.endeFehlt ? 'Ende eintragen' : 'Ende ändern') : '' });
  };
  return `<div class="karte" id="vo-zeiten-karte"><div class="titelzeile"><h3>Zeiten vor Ort <small class="mut" id="vo-summe">${hm(sm.minuten)} h${buchungen ? ` · ${komma(gebucht, 2)} h gebucht` : ''}</small></h3>${anleitungLink('bedienung-zeiten')}${ed && fehlen.length ? `<button type="button" class="b klein" data-a="voStundenAus" data-id="${esc(v.id)}" title="Für Tage ohne Stundenbuchung Stunden aus der Zeit vor Ort vorschlagen">Stunden übernehmen (${fehlen.length})</button>` : ''}</div>
    <div class="sl vt${buchungen ? '' : ' vt-ohne-std'}${phasen ? '' : ' vt-ohne-schritt'}${ed && G.some(g => g.fehler) ? ' vt-knopf' : ''}">${kopfzeileHtml('Datum', ['Techniker', 'Zeiten', 'vor Ort', ...(buchungen ? ['Stunden'] : []), ...(phasen ? ['Schritt'] : [])])}<ul class="sl-liste">${G.map(zeile).join('')}</ul></div></div>`;
}
/** Übersicht für einen Vorgang oder Auftrag: Einträge und Stundenbuchungen am Ziel (Prüfung im Auftrag → die des Auftrags) */
export function zeitenFuer(quelle, id, nurLesen = false, { phasen = null, filter = '' } = {}) {
  const z = ziel(quelle, id), r0 = z && hol(z.id); if (!r0) return '';
  // 1.0b: Auftrag › Zeiten gefiltert auf eine Phase ('auftrag' = Einträge ohne Phase)
  const passt = x => ZW.passt(filter, x, vg => hol(vg)?.anlage || '');
  const r = filter ? Object.fromEntries(Object.entries(r0).filter(([k, e]) => !k.startsWith('vo_') || passt(e))) : r0;
  return zeitenUebersicht(r, z.art === 'auftrag' ? liste('buchung', b => b.auftrag === z.id && b.typ === 'stunde' && !b.weg && passt(b)) : null, z.art, nurLesen, phasen);
}
/** Teil F (19.12.2026): „Stunden übernehmen“ – je Tag und Techniker ohne Stundenbuchung eine Zeile; Vorschlag = Zeit vor Ort, auf halbe Stunden gerundet, änderbar */
A.voStundenAus = async el => {
  const id = el.dataset.id, au = hol(id); if (!au) return;
  const VS = V.stundenVorschlaege(au, liste('buchung', b => b.auftrag === id && !b.weg), gleich), AN = F.auftragAnlagen(au);
  const anlageZu = z => (z.vorgang && hol(z.vorgang)?.anlage) || ZW.meineAnlage(au, [PE.schluessel(z.techniker)], PE.schluessel) || GANZ;
  if (!VS.length) { toast('Für alle Tage mit Zeit vor Ort sind schon Stunden erfasst.'); return; }
  const n = await dialog('Stunden aus Zeiten vor Ort', `<p class="mut">Tage mit Zeit vor Ort, aber ohne Stunden. Vorschlag auf halbe Stunden gerundet, je Zeile änderbar.</p>
    <table class="liste eng" id="vs-liste"><thead><tr><th aria-label="übernehmen"></th><th>Datum</th><th>Techniker</th><th>vor Ort</th><th>Stunden</th>${AN.length > 1 ? '<th>Anlage</th>' : ''}</tr></thead><tbody>${VS.map((z, i) => `<tr data-zeile="${i}" data-datum="${esc(z.datum)}">
      <td><input type="checkbox" data-an checked aria-label="${esc(de(z.datum))} übernehmen"></td><td>${de(z.datum)}</td><td>${esc(z.techniker)}</td><td>${hm(z.minuten)} h</td>
      <td><input data-std inputmode="decimal" size="5" maxlength="6" value="${komma(z.std, 2)}" aria-label="Stunden am ${esc(de(z.datum))}"></td>${AN.length > 1 ? `<td><select data-anl aria-label="Anlage am ${esc(de(z.datum))}">${anlagenWahl(AN).map(([a, t]) => `<option value="${esc(a)}" ${a === anlageZu(z) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></td>` : ''}</tr>`).join('')}</tbody></table>`, {
    okText: 'Stunden übernehmen', beiOk: d => {
      const W = [...d.querySelectorAll('#vs-liste tr[data-zeile]')].filter(tr => tr.querySelector('[data-an]').checked).map(tr => ({ z: VS[+tr.dataset.zeile], std: tr.querySelector('[data-std]').value, wahl: tr.querySelector('[data-anl]')?.value || '' }));
      if (!W.length) throw new Error('Bitte mindestens eine Zeile wählen.');
      const Z = W.map(({ z, std, wahl }) => ({ z, wahl, zeile: BU.stundenZeile({ datum: z.datum, techniker: z.techniker, std }) }));      // prüft alle Zeilen, bevor eine gespeichert wird
      tagPruefen(Z.map(x => x.zeile), d);
      for (const { z, zeile, wahl } of Z) {
        speichere('buchung', null, { ...zeile, auftrag: id, ...ZW.zielAnlage(gewaehlt(wahl), wahl === GANZ ? '' : z.vorgang && hol(z.vorgang)?.anlage, AN), ...(z.vorgang ? { vorgang: z.vorgang } : {}), nachweis: 'offen', von: techniker(), erfasst: jetztIso() }); }
      return Z.length;
    }
  });
  if (n) { toast(n === 1 ? 'Stunden für 1 Tag übernommen.' : `Stunden für ${n} Tage übernommen.`); UI.neuZeichnen(); }
};
A.voBearb = async el => {
  const { art, id, e } = el.dataset, r = hol(id), E = r && V.eintraege(r).find(x => x.id === e); if (!E) return;
  const knoepfe = '<button type="button" class="b" data-zu>Abbrechen</button><button class="b" value="loeschen" data-vo-loeschen>Eintrag löschen</button><button class="b primaer" value="ok">Speichern</button>';
  const erg = await dialog('Zeit vor Ort bearbeiten', `<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['von', 'Beginn', 'zeit', { pflicht: true }], ['bis', 'Ende', 'zeit', { optional: 'leer: läuft noch' }], ['techniker', 'Techniker', 'liste', { werte: F.techniker, pflicht: true }]], E, 'vz-')}</div>`, {
    knoepfe, beiOk: d => {
      pflicht(d); const x = lesen(d), f = x.von === E.von && x.bis === (E.bis || '') ? '' : AG.zeitraumFehler(x.von, x.bis); if (f) throw new Error(`${f} Über Mitternacht bitte zwei Einträge.`);
      if (AG.inZukunft(x.datum, heute())) throw new Error('Das Datum darf nicht in der Zukunft liegen.');
      return speichere(art, id, { ['vo_' + e]: { datum: x.datum, von: x.von, bis: x.bis, techniker: x.techniker, ...(E.vorgang ? { vorgang: E.vorgang } : {}) } }); }
  });
  if (erg === 'loeschen') {
    if (!await frage('Eintrag löschen?', [['weg', 'Wird gelöscht', `Zeit vor Ort am ${de(E.datum)}`, `${E.von || '–'} bis ${E.bis || '–'}, ${E.techniker || '–'}`]], 'Löschen')) return;
    speichere(art, id, { ['vo_' + e]: { ...hol(id)['vo_' + e], weg: true } });
  } else if (!erg) return;   // abgebrochen: nichts neu zeichnen
  UI.neuZeichnen();
};
