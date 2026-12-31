// BMA Servicebuch – Inbetriebnahme nach den Katalogen (BMA, EMA, SAA/ELA, RWA, Feststellanlage, Sicherheitsbeleuchtung)
// Jeder Abschnitt ist eine eigene Seite. „Nicht OK“, Messwerte außerhalb der Grenze, zu kurze Überbrückungszeit und zu leise Räume
// werden beim Abschließen als Mangel angelegt. Danach ist das Protokoll unveränderlich (Storno möglich).
import { A, UI, nurLesen, $, $$, esc, escz, zeilenFeld, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, zahl, komma, mehrzahl, bestaetigen } from './kern.js';
import { anleitungLink } from './wiki.js';
import { vorgangAuftragSichern } from './vorgangauftrag.js';
import * as RA from './ringabgleich.js';
import { typOptionen } from './anlage.js';
import { geraetHersteller } from './geraetetabelle.js';
import { ringeZuFeldern } from './blockschaltbild.js';
import { dokHash, dokStand } from './signatur.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as ZA from './zentralenausbau.js';
import { ibnHtml, pruefungDrucken, IBN_ZUSATZ } from './protokoll.js';
import * as ENT from './entwurf.js';
import * as PG from './punktgeraete.js';
import * as MU from './messungui.js';
import * as ME from './messung.js';
import { melderListe, melderSetzen, melderErg, melderErgebnis, matrixMelder, reihenfolgeVon } from './pruefung.js';
import * as MP from './melderpruefung.js';
import * as VB from './vorbelegung.js';
import * as KH from './kurzhinweis.js';
import { reihenfolgeKarte } from './reihenfolgeliste.js';
import * as MX from './meldermatrix.js';
import * as NO from './notizen.js';
import * as NU from './notizenui.js';
import * as CL from './checklisten.js';
import * as AS from './aufschaltung.js';
import * as DST from './dokstand.js';
import { zuordnungenVon } from './steuermatrixui.js';
import * as KA from './katalogauto.js';
import { kontrollBlock, klNurSetzen } from './kontrollliste.js';
import * as UF from './ibnumfang.js';
import { ibnAnlageAnsicht, melderHinweis, listeEntwurf, umfangVon, umfangKnopf, entwurfGruppen, listenUebernahme, ergaenzungVerwaist } from './ibnanlage.js';
import { inRev, revZeile, revKnopf, revFassungen, revSigFehlt, revAbschlussFelder, revSigBlock, sigAlt, protokollNeuHinweis, protokollSperre, protokollGesperrt, protokollNeuErzeugen } from './revision.js';
import * as WA from './wiederaufnahmeui.js';
import * as AF from './abschlussanfrage.js';
import * as ANF from './abschlussanfrageui.js';
import { zeitenFuer, startenBeimAnlegen, vorgangBeenden, vorgangPausieren, internerAuftragFertig, termineZeile, termineErledigen } from './vorortui.js';
import { abschnittWahl, wahlGetroffen, wahlFokus, wahlNachfuehren, leisteNachfuehren } from './auftragsnav.js';
import { inZukunft, mangelWiderspruch } from './angaben.js';
import { folgenHtml, zeilenListe } from './folgen.js';

let PID = '';
/** Liste 12.12.2026: „Netzteile und Akkus“ steht mit auf der Seite „Energieversorgung“ (gespeichert wird getrennt wie bisher).
 *  → der Netzteil-Abschnitt, wenn es beide gibt und s der Abschnitt „energie“ ist; ohne s: ob zusammengelegt wird */
export const netzIn = (K, s = null) => { const e = K.abschnitte.find(x => x.id === 'energie' && !x.liste), n = e && K.abschnitte.find(x => x.liste === 'netzteile'); return !n ? null : s ? (s.id === e.id ? n : null) : n; };
// ohne Notstromversorgung entfällt der Abschnitt „Netzteile und Akkus“ (wie in der Wartung)
export const katalog = (a, p = null) => { const K0 = F.KAT.ibn[a.typ] || F.KAT.ibn.ALLG, K = F.notstromDa(a) ? K0 : { ...K0, abschnitte: K0.abschnitte.filter(s => s.liste !== 'netzteile') }, f = p ? ibnFehlend(p, a) : [];
  if (!f.length) return K; const weg = new Set(f.map(x => x.key)); return { ...K, abschnitte: K.abschnitte.map(s => s.liste ? s : { ...s, p: s.p.filter(x => !weg.has(`${s.id}/${x[0]}`)) }) }; };
/** Anlage mit dem Entwurf des Vorgangs: Geräteliste, Ringe und „keine vorhanden“ (29.12.2026) */
export const anlageMitEntwurf = (p, a) => ({ ...a, ...Object.fromEntries(Object.entries(p).filter(([k, v]) => (k.startsWith('glk_') && v != null) || (k.startsWith('tn_') && Array.isArray(v)))), geraeteliste: listeEntwurf(p, 'geraeteliste', a).filter(x => !x.entfernen) });
/** Prüfpunkte der Inbetriebnahme, deren Gerät nicht in der Geräteliste steht: [{ key: 'abschnitt/punkt', s, x, geraet }]. Eingeblendete (pe_<abschnitt>_<punkt>) und beantwortete zählen nicht dazu */
export function ibnFehlend(p, a) {
  if (p.art !== 'Inbetriebnahme' || p.status === 'abgeschlossen' || a?.typ !== 'BMA') return [];   // abgeschlossen: steht festgeschrieben im Vorgang
  const st = PG.geraeteStand(anlageMitEntwurf(p, a)); if (!st.fehlt.length) return [];
  return (F.KAT.ibn.BMA.abschnitte || []).flatMap(s => s.liste ? [] : s.p.flatMap(x => { const r = PG.ibnOhneGeraet(st, `${s.id}/${x[0]}`), w = r && p[feld(s.id)]?.[x[0]]; return !r || p[`pe_${s.id}_${x[0]}`] || (w?.e && w.e !== 'Nicht vorhanden' && !w.auto) ? [] : [{ key: `${s.id}/${x[0]}`, s: s.id, x, geraet: r.name }]; }));
}
/** Felder i_<abschnitt> mit „Nicht vorhanden“ an den fehlenden Punkten – fürs Protokoll und zum Festschreiben beim Abschluss */
export function nichtVorhandenFelder(p, a) { const o = {}; for (const f of ibnFehlend(p, a)) { const k = feld(f.s); o[k] = { ...(o[k] || p[k] || {}), [f.x[0]]: { e: 'Nicht vorhanden', auto: true } }; } return o; }

/** Lastenheft 16.12.2026 (1.8): Hat die Anlage noch keine Zentrale (neu angelegt), sind beim Start der IBN Hersteller und Zentralentyp Pflicht;
 *  Zentralenbestandteile als eigene Zeilen („＋ Bestandteil“). Daraus entstehen Geräte im Entwurf (el_geraeteliste_*). */
const zentraleDa = a => (a?.geraeteliste || []).some(g => g && g.kat === 'zentrale' && !g.bestandteil);
const bestandteilZeile = (i, w = {}) => `<div class="zb-zeile" data-zb="${i}"><input data-zbf="bez" placeholder="Bestandteil (z. B. Bedienfeld, Ringmodul)" value="${esc(w.bez || '')}" maxlength="80" aria-label="Bestandteil"><input data-zbf="typ" placeholder="Typ" value="${esc(w.typ || '')}" maxlength="60" aria-label="Typ"><input data-zbf="anz" type="number" min="1" max="99" value="${esc(w.anz || '1')}" aria-label="Anzahl"><button type="button" class="b loesch" data-zbweg aria-label="Zeile entfernen" title="Zeile entfernen">×</button></div>`;
function zentraleHtml(a) {
  // Teil F (19.12.2026): Hersteller und Typ stehen aus den Anlagendaten schon da (unbekannter Typ im Freitext) – nur prüfen, nicht neu eingeben
  // 20.12.2026: nur Zentralen (keine Baugruppen); ein älterer Typ der Anlage (z. B. Teilzentrale „B9-X2-2“) wird auf seine Zentrale abgebildet
  const zk = a?.modell ? ZA.zentraleTyp({ marke: a.hersteller, typ: a.modell }, F.GERAETETYPEN, e => F.artikelZuordnen(e)) : null;
  const vor = VB.zentraleVorwahl(zk ? { ...a, modell: zk.typ } : a, typOptionen({ kat: 'zentrale', unterart: 'Zentrale', hersteller: a.hersteller || '' }).flatMap(g => g.werte.map(w => w[0])));
  return `<fieldset class="feld breit" id="ib-zentrale"><legend>Zentrale <small class="mut">${vor.ztyp || vor.ztypfrei ? '(aus der Anlage vorbelegt – bitte prüfen)' : '(Pflicht bei neuer Anlage)'}</small></legend><div class="raster">${felder([
    ['zhersteller', 'Hersteller', 'auswahl', { werte: geraetHersteller, pflicht: true }],
    ['ztyp', 'Zentralentyp', 'auswahl', { optional: 'dieser oder ein anderer Typ nötig', nach: { feld: 'zhersteller', optionen: ({ zhersteller }) => typOptionen({ kat: 'zentrale', unterart: 'Zentrale', hersteller: zhersteller }) } }],
    ['ztypfrei', 'anderer Typ', 'text', { max: 60, optional: 'wenn nicht in der Liste' }]], vor, 'zt-')}</div>
    <p class="feldhinweis" id="zt-hinweis" aria-live="polite"></p><div id="zt-teile"></div><button type="button" class="b klein" id="zt-teilneu">＋ Bestandteil</button></fieldset>`;
}
function zentraleBinden(d) {
  const ok = d.querySelector('footer button[value="ok"]'), h = $('#zt-hinweis', d), T = $('#zt-teile', d);
  const pruefen = () => { const x = lesen($('#ib-zentrale', d)), fehlt = !String(x.zhersteller || '').trim() ? 'Hersteller' : !String(x.ztyp || x.ztypfrei || '').trim() ? 'Zentralentyp' : '';
    if (ok) ok.disabled = !!fehlt; if (h) h.textContent = fehlt ? `Bitte ${fehlt} wählen – ohne Zentrale lässt sich die Inbetriebnahme nicht starten.` : ''; };
  d.addEventListener('input', pruefen); d.addEventListener('change', pruefen);
  d.addEventListener('click', e => { if (e.target.id === 'zt-teilneu') { T.insertAdjacentHTML('beforeend', bestandteilZeile(T.children.length)); T.lastElementChild.querySelector('input').focus(); } else if (e.target.closest('[data-zbweg]')) e.target.closest('.zb-zeile').remove(); });
  pruefen();
}
const zentraleLesen = d => { const x = lesen($('#ib-zentrale', d)); return { hersteller: String(x.zhersteller || '').trim(), typ: String(x.ztyp || x.ztypfrei || '').trim(),
  teile: $$('.zb-zeile', d).map(z => { const g = f => z.querySelector(`[data-zbf="${f}"]`).value.trim(); return { bez: g('bez'), typ: g('typ'), anz: g('anz') || '1' }; }).filter(t => t.bez || t.typ) }; };
/** Startrecht (23.12.2026) für Inbetriebnahme, Meldertausch und Anlagenänderung: null mit Meldung, sonst die Auftragswahl { pflicht, AU } */
function startrecht(v, a, auftrag) {
  if (auftrag ? F.darfStarten(v, a, auftrag) : F.startAuswahl(v, a).ok) return auftrag ? { pflicht: false, AU: [] } : F.startAuswahl(v, a);
  toast(F.startText(v, a), 'fehler'); return null;
}
/** Feld „Auftrag“ der Startdialoge; nur zugewiesen: Pflicht, der einzige ist vorgewählt */
const auftragFeld = R => [['auftrag', 'Auftrag', 'wahl', { werte: R.AU.map(x => [x.id, `${x.nummer || ''} · ${x.titel || ''}`]), pflicht: R.pflicht, optional: 'leer: interner Auftrag', std: R.pflicht && R.AU.length === 1 ? R.AU[0].id : '' }]];
/** Beginn in der Zukunft: möglich, aber meist ein Tippfehler – einmal nachfragen */
const tagFrage = (d, datum) => bestaetigen(d, inZukunft(datum, heute()) ? `Das Datum ${de(datum)} liegt in der Zukunft.` : '');
export async function ibnStarten(aid, vor0 = {}) {
  const a = hol(aid), zNoetig = !zentraleDa(a), R = startrecht('inbetriebnahme', a, vor0.auftrag);
  if (!R) return null;
  const AG = WA.startAngebot(aid, 'Inbetriebnahme', vor0.auftrag, p => punkteStand(p, a));      // abgebrochene fortsetzen statt neu beginnen (30.12.2026)
  const ok = await dialog('Inbetriebnahme starten', `${anleitungLink('bedienung-inbetriebnahme')}<p class="mut">${esc(F.anlageTitel(a))}<br>Katalog: ${esc(katalog(a).form)}</p>${AG.html}${zNoetig ? zentraleHtml(a) : ''}<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['techniker', 'Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker, pflicht: true }],
      ...(vor0.auftrag ? [] : auftragFeld(R))], { datum: heute(), techniker: S.benutzer.name })}${vor0.auftrag || !F.darfTaetig('auftraege', a) ? '' : `<div class="feld breit"><button type="button" class="b klein" data-a="auNeuInWahl" data-ziel="f-auftrag" data-anlage="${esc(aid)}">＋ Neuer Auftrag</button></div>`}</div>${vor0.auftrag && hol(vor0.auftrag) ? `<p>Verknüpft mit Auftrag <b>${esc(hol(vor0.auftrag).nummer || '')}</b></p>` : ''}`, {
    breit: zNoetig, okText: 'Starten', ...AG.opt, beiOk: d => {
      pflicht(d); const zt = zNoetig ? zentraleLesen(d) : null; if (zt && (!zt.hersteller || !zt.typ)) throw new Error('Bitte Hersteller und Zentralentyp wählen.');
      const x = lesen(d), G = F.gruppenVon(a); tagFrage(d, x.datum);
      // Vorbelegung wird gespeichert, damit sie auch im Protokoll steht. Teil F (19.12.2026): Gerätedaten und alles, was sich sehr unwahrscheinlich
      // geändert hat, kommt aus der Anlage und der letzten abgeschlossenen Inbetriebnahme – „Art der Arbeit“ nie (vorbelegung.js)
      const letzte = VB.letzteInbetriebnahme(liste('pruefung', q => q.anlage === aid), aid);
      const vb = VB.kopfVorbelegung(katalog(a).kopf, { letzte: letzte?.ibk, werte: { zentrale: zt ? [zt.hersteller, zt.typ].filter(Boolean).join(' ') : [a.hersteller, a.modell].filter(Boolean).join(' '),
        gruppen: G.length ? `${G.filter(g => g.typ !== 'hand').length} automatisch / ${G.filter(g => g.typ === 'hand').length} Handfeuermelder` : '', firmware: a.firmware || '', tab: F.ckTabText({ anlage: aid, art: 'Inbetriebnahme' }),
        signalgeber: VB.signalgeberText(a.geraeteliste), artDerArbeit: VB.artDerArbeit(hol(x.auftrag || vor0.auftrag)?.art) } });      // Vorgabe 19.12.2026 (22:20): z. B. Erweiterung → „Art der Arbeit“
      const ibk = vb.ibk;
      const id = speichere('pruefung', null, { anlage: aid, art: 'Inbetriebnahme', umfangAb: 1, jahr: +x.datum.slice(0, 4), tage: [x.datum], datum: x.datum, techniker: [x.techniker], status: 'laufend', begonnen: jetztIso(), ibk, ...(vb.anzahl ? { ibkAus: vb.aus, ...(letzte && Object.values(vb.aus).includes('letzte') ? { ibkVon: letzte.datum || '' } : {}) } : {}), ckab: AS.mitAufschaltung(katalog(a)), ...((x.auftrag || vor0.auftrag) ? { auftrag: x.auftrag || vor0.auftrag } : {}) });
      vorgangAuftragSichern('pruefung', id);   // Lastenheft 16.12. (1.0a): jeder Vorgang hängt an einem Auftrag
      ringeInVorgang(id);   // 1.8: Ringe der Anlage als Ausgangsstand
      if (zt) { const f = F.typFinden(zt.typ, zt.hersteller), zid = 'g' + Date.now().toString(36), Z = { [`el_geraeteliste_${zid}`]: { id: zid, kat: 'zentrale', unterart: 'Zentrale', bez: f?.bez || 'Brandmelderzentrale', hersteller: zt.hersteller, typ: zt.typ, vds: f?.vds || '', ...(f?.artnr ? { artnr: f.artnr } : {}), anz: '1' } };
        zt.teile.forEach((t, i) => { const bid = zid + 'b' + i; Z[`el_geraeteliste_${bid}`] = { id: bid, kat: 'zentrale', unterart: 'Baugruppe', bestandteil: true, bez: t.bez || 'Bestandteil', typ: t.typ, hersteller: zt.hersteller, anz: t.anz }; });
        speichere('pruefung', id, Z); }   // 1.8 (Zentrale vollständig): Geräte im Entwurf, beim Abschluss in die Geräteaufstellung
      startenBeimAnlegen('pruefung', id, x.datum); return id;   // Vor-Ort-Eintrag am Auftrag bzw. an der IBN (Spec C)
    }
  }, zNoetig ? zentraleBinden : null);
  if (ok && !ok.weiter) { await markerWerteAnbieten(ok, aid); location.hash = `#/ibn/${ok}/kopf`; }
}
/** Beim Start der Inbetriebnahme: Messwerte, die Messpunkt-Marker der Pläne der Anlage ohne laufende Prüfung am Marker tragen, in die Messliste
 *  übernehmen (Liste 15.12.2026, P1.7). Der Marker bekommt danach die Prüfung; gleiche Art und Nummer werden nicht doppelt angelegt. */
async function markerWerteAnbieten(pid, aid) {
  if (!F.darf(1)) return;
  const kopien = new Set(liste('plan', q => q.kopieVon).map(q => q.id));
  const u = ME.markerUebernahme(liste('marker', m => (m.art || m.ebene) === 'messpunkt' && !m.weg && !kopien.has(m.plan) && (m.anlage || hol(m.plan)?.anlage) === aid), liste('messpunkt', x => x.pruefung === pid), pid);
  if (!u.neu.length || !await frage('Messpunkte übernehmen', `${u.neu.length} Messpunkte mit Werten von den Plänen in die Messliste übernehmen?`, 'Übernehmen', 'Nicht übernehmen')) return;
  for (const n of u.neu) {
    speichere('messpunkt', null, { ...n.werte, ort: n.ort, nr: n.nr, art: n.art, pruefung: pid, anlage: aid, von: S.benutzer.name, zeit: jetztIso() });
    speichere('marker', n.marker, { pruefung: pid, mart: n.art });
  }
  toast(`${u.neu.length} Messpunkte in die Messliste übernommen.`);
}

/** Meldertausch (Spec 1.3/1.4, seit 1.7.0): eigener Vorgang an der Anlage mit derselben Mechanik wie die IBN (Entwurf, Prüfumfang,
 *  Übernahme); die Prüfung zählt wie eine Wartungsprüfung des Jahres für die getauschten Melder. → Kennung der Prüfung */
export async function meldertauschStarten(aid, vor = {}) {
  const a = hol(aid);
  const laeuft = F.laufende().find(p => p.anlage === aid);
  if (laeuft) { toast('Für diese Anlage läuft schon eine Prüfung – sie wird geöffnet.'); location.hash = `#/${F.ibnArt(laeuft.art) ? 'ibn' : 'pruefung'}/${laeuft.id}`; return laeuft.id; }
  const R = startrecht('meldertausch', a, vor.auftrag); if (!R) return null;
  const AG = WA.startAngebot(aid, 'Meldertausch', vor.auftrag);
  const ok = await dialog('Meldertausch starten', `<p class="mut">${esc(F.anlageTitel(a))}</p>${AG.html}<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['techniker', 'Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker, pflicht: true }], ...(R.pflicht ? auftragFeld(R) : [])], { datum: heute(), techniker: S.benutzer.name })}</div>
    <p class="mut klein">Getauschte Melder gelten als ungeprüft, ihr Melderalter beginnt neu. Die Prüfung hier zählt als Prüfung des Jahres.</p>`, {
    okText: 'Starten', ...AG.opt, beiOk: d => { pflicht(d); const x = lesen(d); tagFrage(d, x.datum); const id = speichere('pruefung', null, { anlage: aid, art: 'Meldertausch', jahr: +x.datum.slice(0, 4), tage: [x.datum], datum: x.datum, techniker: [x.techniker], status: 'laufend', begonnen: jetztIso(), ...(vor.auftrag || x.auftrag ? { auftrag: vor.auftrag || x.auftrag } : {}) }); vorgangAuftragSichern('pruefung', id); startenBeimAnlegen('pruefung', id, x.datum); return id; }
  });
  if (ok?.weiter) return ok.weiter;      // stattdessen einen abgebrochenen fortgesetzt
  if (ok) location.hash = `#/ibn/${ok}/anlage`;
  return ok || '';
}

/** Lastenheft 16.12.2026 (1.8): Ringe der Anlage (tn_<Z>_<R>, sonst die flache Liste a.teilnehmer) beim Start in den Vorgang kopieren und je Ring
 *  den Stand merken; beim Abschluss nur geänderte Ringe übernehmen – still nur, wenn die Anlage seit dem Start unverändert ist (ringabgleich.js) */
export const ringHash = L => dokHash(L || []);
export const tnUmwandeln = a => ringeZuFeldern(a?.teilnehmer || [], [], a?.teilnehmer || []);
export function ringeInVorgang(pid) {
  const p = hol(pid), a = hol(p?.anlage); if (!p || !a || Object.keys(p).some(k => k.startsWith('tn_'))) return;
  const r = RA.ringeStart(a, ringHash, tnUmwandeln); if (Object.keys(r.felder).length) speichere('pruefung', pid, { ...r.felder, ...r.start });
}
/** Gegenüberstellung je Ring (Vorgang ↔ Anlage) → { tn_Z_R: Liste } für die Ringe, bei denen der Vorgang gewählt wurde; null = abgebrochen */
async function ringeGegenueber(K) {
  const n = L => (L || []).length, adr = L => (L || []).map(t => t.stapel ? t.stapel.map(x => x.adresse).join('+') : t.adresse).join(', ');
  const w = await dialog('Ringe: Vorgang und Anlage', `<p>Diese Ringe wurden im Vorgang und inzwischen auch an der Anlage geändert. Welcher Stand gilt?</p>
    <div class="tabelle-rahmen"><table class="liste"><thead><tr><th>Ring</th><th>Vorgang</th><th>Anlage</th><th>gilt</th></tr></thead><tbody>${K.map((k, i) => `<tr><td>${esc(k.feld.slice(3).replace('_', ' · Ring '))}</td>
      <td><small>${n(k.vorgang)} Teilnehmer<br>${esc(adr(k.vorgang).slice(0, 160))}</small></td><td><small>${n(k.anlage)} Teilnehmer<br>${esc(adr(k.anlage).slice(0, 160))}</small></td>
      <td><label class="radio"><input type="radio" name="rg-${i}" value="vorgang" data-rg="${i}"> Vorgang</label><label class="radio"><input type="radio" name="rg-${i}" value="anlage" data-rg="${i}" checked> Anlage</label></td></tr>`).join('')}</tbody></table></div>`,
    { okText: 'Weiter', beiOk: d => Object.fromEntries(K.filter((k, i) => d.querySelector(`[data-rg="${i}"]:checked`)?.value === 'vorgang').map(k => [k.feld, k.vorgang])) });
  return w && w !== true ? w : w === true ? {} : null;
}

/** Lastenheft 16.12.2026 (1.0): Anlagendaten ändert man nur über einen Vorgang. Die Anlagenänderung ist ein Vorgang mit der Mechanik der IBN
 *  (Entwurf el_*, Reiter Anlage, Übernahme beim Abschluss) ohne Checklisten, Melderprüfung und Protokoll. Reiter: Angaben · Anlage · Abschluss. → Kennung */
export async function aenderungStarten(aid, vor = {}) {
  const a = hol(aid);
  const laeuft = F.laufende().find(p => p.anlage === aid);
  if (laeuft) { toast('Für diese Anlage läuft schon ein Vorgang – er wird geöffnet.'); location.hash = `#/${F.ibnArt(laeuft.art) ? 'ibn' : 'pruefung'}/${laeuft.id}/${F.ibnArt(laeuft.art) ? 'anlage' : ''}`; return laeuft.id; }
  const R = startrecht('aenderung', a, vor.auftrag); if (!R) return null;
  const AG = WA.startAngebot(aid, F.AENDERUNG, vor.auftrag);
  const ok = await dialog('Anlagenänderung anlegen', `${anleitungLink('bedienung-inbetriebnahme')}<p class="mut">${esc(F.anlageTitel(a))}</p>${AG.html}<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['techniker', 'Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker, pflicht: true }], ['titel', 'Was wird geändert?', 'text', { pflicht: true, max: 120, platz: 'z. B. Netzteil getauscht, Ring erweitert' }], ...(R.pflicht ? auftragFeld(R) : [])], { datum: heute(), techniker: S.benutzer.name, titel: vor.titel || '' })}</div>
    <p class="mut klein">Die Änderungen entstehen im Entwurf des Vorgangs (Reiter „Anlagendaten erfassen“) und gehen beim Abschluss in die Anlage.</p>`, {
    okText: 'Anlegen', ...AG.opt, beiOk: d => { pflicht(d); const x = lesen(d); tagFrage(d, x.datum); const id = speichere('pruefung', null, { anlage: aid, art: F.AENDERUNG, titel: x.titel || '', jahr: +x.datum.slice(0, 4), tage: [x.datum], datum: x.datum, techniker: [x.techniker], status: 'laufend', begonnen: jetztIso(), ...(vor.auftrag || x.auftrag ? { auftrag: vor.auftrag || x.auftrag } : {}) });
      vorgangAuftragSichern('pruefung', id); ringeInVorgang(id); startenBeimAnlegen('pruefung', id, x.datum); return id; }
  });
  if (ok?.weiter) return ok.weiter;      // stattdessen einen abgebrochenen fortgesetzt
  if (ok) location.hash = `#/ibn/${ok}/anlage`;
  return ok || '';
}

/** Einträge einer Anlage für einen Listenabschnitt: [{key, name}] – mit p (seit 1.7.0) einschließlich der Einträge im Entwurf der IBN; seit 30.12.2026 nur, was
 *  zur Inbetriebnahme gehört (ibnumfang.js): Neues und Geholtes. draussen: stattdessen der übrige Bestand */
export function listenEintraege(a, liste_, p = null, draussen = false) {
  const L = (k, bestand) => { const U = p && umfangVon(p, a, k); return U ? draussen ? U.draussen : U.drin : draussen ? [] : p ? listeEntwurf(p, k, a) : bestand; };
  if (liste_ === 'netzteile') return L('netz', a.netz || []).map(n => ({ key: n.id, name: n.ort, n }));
  if (liste_ === 'gruppen') return (p ? entwurfGruppen(p, a) : F.gruppenVon(a)).map(g => ({ key: 'g' + g.mg, name: `MG ${g.mg} ${g.text || ''}`.trim() }));
  if (liste_ === 'steuer') return L('steuer', a.steuer || []).map(s => ({ key: s.id, name: s.gruppe }));
  if (liste_?.startsWith('seite:')) { const sid = liste_.slice(6), t = F.typInfo(a.typ), h = t.felder.find(f => f.bereich === sid && f.haupt) || t.felder.find(f => f.bereich === sid); return L('s' + sid, (a.geraete || {})[sid] || []).map(r => ({ key: r.id, name: r[h?.id] || '?' })); }
  return [];
}
const feld = id => 'i_' + id;

/** Abschnitt der Inbetriebnahme im Schritt des Auftrags (auftrag.js zeichnet Leiste und Kopf; die eigenständige Seite entfiel am 30.12.2026) */
export function ibnAnsicht(el, id, seite) {
  let p = hol(id); PID = id;
  if (!p) { el.innerHTML = '<h1>Inbetriebnahme nicht gefunden</h1>'; return; }
  const a = hol(p.anlage);
  if (!a) return import('./pruefung.js').then(m => m.verwaist(el, p));      // Anlage gelöscht: beenden lassen statt Fehler
  if (p.status !== 'laufend') return abgeschlossen(el, p, a);
  if (!F.anfrageGesperrt(p)) autoAbgleich(p, a); const p0 = p; p = hol(id) || p0;   // Matrix und Messung können sich seit dem letzten Aufbau geändert haben
  const L = reiter(p, a), K = katalogVon(p, a);
  if (netzIn(katalog(a))?.id === seite) seite = 'energie';   // alter Link auf „Netzteile und Akkus“
  const akt = L.find(x => x[0] === seite) ? seite : 'kopf', ids = new Set(K.abschnitte.map(s => s.id)), M = ids.has(akt) ? L.filter(x => ids.has(x[0])) : [], ix = M.findIndex(x => x[0] === akt);
  // Prüfpunkte (29.12.2026): Abschnitt oben wählen statt in einer dritten Spalte – die Punkte bekommen die ganze Breite
  el.innerHTML = `${revZeile('pruefung', p)}${akt === 'abschluss' ? '' : ANF.sperrzeile(p)}${M.length ? punkteWahl(p, a, M, ix, id) : ''}<section class="inhalt voll" id="iinhalt"></section>
    ${M.length ? `<div class="weiterleiste">${ix > 0 ? `<a class="b" href="#/ibn/${id}/${M[ix - 1][0]}">← Zurück</a>` : '<span></span>'}${ix < M.length - 1 ? `<a class="b primaer" href="#/ibn/${id}/${M[ix + 1][0]}">Weiter →</a>` : ''}</div>` : ''}`;
  const c = $('#iinhalt'), r = REITER[akt];
  if (r) r(c, p, a, K); else abschnitt(c, p, a, K.abschnitte.find(s => s.id === akt));
  if (!F.darf(1) || F.anfrageGesperrt(p)) nurLesen(c);
  wahlFokus(el);
  leisteStand(p, a);      // der Abgleich mit Matrix und Messung oben kann Punkte beantwortet haben
}
/** Offene Punkte eines Abschnitts der Auftragsleiste (Schlüssel aus phasen.js); null: zählt nicht */
export function offenImAbschnitt(p, a, k) {
  if (k === 'pruefpunkte') { const S_ = punkteStand(p, a); return S_.alle ? S_.offen : null; }
  if (k === 'pruefung' && !melderListe(p, a).length) return null;      // kein Melder im Prüfumfang: nichts erledigt, nichts offen
  const r = { ueberblick: 'kopf', pruefung: 'pruefung', bericht: 'abschluss' }[k];
  return r && reiter(p, a).some(x => x[0] === r) ? offen(p, a, r) : null;
}
/** Zahlen der Auftragsleiste nachführen, ohne sie neu zu zeichnen */
const leisteStand = (p, a) => leisteNachfuehren($('#ph-abschnitte'), k => offenImAbschnitt(p, a, k));
/** Abschnitt der Prüfpunkte wählen: ‹ Auswahl ›, daneben der Fortschritt über alle Abschnitte */
const punkteWahl = (p, a, M, ix, id) => abschnittWahl({ M: M.map(([k, n]) => [k, n, offen(p, a, k)]), ix, id, basis: `#/ibn/${id}`, aktion: 'ibAbschnitt', label: 'Abschnitt der Prüfpunkte', stand: punkteStand(p, a), wort: 'beantwortet' });
A.ibAbschnitt = el => { wahlGetroffen(el); location.hash = `#/ibn/${el.dataset.id}/${el.value}`; };
/** Prüfpunkte aller Abschnitte, die oben zur Wahl stehen: { alle, offen } */
export function punkteStand(p, a) {
  const K = katalogVon(p, a), S_ = { alle: 0, offen: 0 }, zahlVon = s => s.p.length * (s.liste ? listenEintraege(a, s.liste, p).length : 1);
  for (const [k] of reiter(p, a)) { const s = K.abschnitte.find(x => x.id === k), nz = s && netzIn(K, s), o = s ? offen(p, a, k) : null; if (o === null) continue; S_.alle += zahlVon(s) + (nz ? zahlVon(nz) : 0); S_.offen += o; }
  return S_;
}
/** Katalog einer Inbetriebnahme: ohne die Punkte, die im Vorgang „Aufschaltung“ stehen */
export const katalogVon = (p, a) => { const K = katalog(a, p); return { ...K, abschnitte: AS.ibnAbschnitte(p, K.abschnitte) }; };
/** Reiter der IBN (seit 1.7.0 als Arbeitsplatz): Angaben · Pläne · Anlage · Prüfung · Prüfpunkte des Katalogs · Schallmessung · Dokumentation · Bericht.
 *  Der Meldertausch nutzt Angaben · Anlage · Prüfung · Bericht. [Schlüssel, Name, Gruppenüberschrift?] */
export function reiter(p, a) {
  if (p.art === F.AENDERUNG) return [['kopf', 'Angaben'], ['anlage', 'Anlagendaten erfassen'], ['abschluss', 'Abschluss']];   // Lastenheft 16.12. (1.0)
  const K = katalogVon(p, a), mt = p.art === 'Meldertausch', t = F.typInfo(a.typ), L = [['kopf', 'Angaben']];
  for (const [k, n, nur] of ZUSATZ) if (!nur || nur(p, a)) L.push([k, n]);
  if (!mt) K.abschnitte.forEach((s, i) => { if (!(s.liste === 'schall' && REITER.schallmessung) && !KA.schallAbschnittLeer(s, a.typ) && s !== netzIn(K)) L.push([s.id, s.t, i === 0 ? 'Prüfpunkte' : '']); });  // Schallpunkte stehen im Reiter Schallmessung
  for (const [k, n, nur] of ZUSATZ_HINTEN) if (!nur || nur(p, a)) L.push([k, n, '']);
  L.push(['abschluss', 'Bericht']);
  return L;
}
/** Reiter-Darsteller: Schlüssel → (c, p, a, K) */
export const REITER = { dokumentation: (c, p, a) => import('./dokumenteditor.js').then(m => m.dokListe(c, a, { p, kontext: () => dokKontext(p, m) })), schallmessung: (c, p, a) => { MU.messAnsicht(c, p.id); schallPunkte(c, p, a); }, plaene: (c, p, a) => import('./planeditor.js').then(m => { planKontext(m, p); m.planBibliothek(c, a.id, { rueck: `#/ibn/${p.id}/plaene`, vorgang: p }); }), pruefung: (c, p, a) => melderPruefung(c, p, a), kopf: (c, p, a, K) => kopf(c, p, a, K), abschluss: (c, p, a, K) => abschluss(c, p, a, K), anlage: (c, p) => ibnAnlageAnsicht(c, p.id) };
/** weitere Reiter vor den Prüfpunkten bzw. danach: [Schlüssel, Name, nur(p, a)?] – Module tragen sich hier ein */
export const ZUSATZ = [['plaene', 'Pläne', p => p.art !== 'Meldertausch'], ['anlage', 'Anlagendaten erfassen'], ['pruefung', 'Melder prüfen', (p, a) => !!F.typInfo(a.typ).melder]];
export const ZUSATZ_HINTEN = [['schallmessung', 'Schallmessung', (p, a) => p.art !== 'Meldertausch' && (F.typInfo(a.typ).melder || katalog(a).abschnitte.some(s => s.liste === 'schall' || s.p.some(x => KA.istSchall(a.typ, s.id, x[0]))))], ['dokumentation', 'Dokumentation', p => p.art !== 'Meldertausch']];
/** offene Punkte je Zusatzreiter: Schlüssel → (p, a) => Zahl|null */
export const OFFEN = { pruefung: (p, a) => { const E = melderErg(p); return melderListe(p, a).filter(m => !E[m.key]?.e).length; } };
function beantwortet(x, w) { if (!w) return false; if (x[2] === 'w' || x[2] === 't' || x[2] === 'x') return String(w.wert ?? w.e ?? '').trim() !== ''; return !!String(w.e || '').trim(); }
function offen(p, a, k) {
  const K = katalogVon(p, a);
  if (k === 'kopf') return p.art === 'Meldertausch' || p.art === F.AENDERUNG ? null : K.kopf.filter(x => x[3]?.pf && !String((p.ibk || {})[x[0]] ?? '').trim()).length;
  if (k === 'abschluss') return p.art === F.AENDERUNG ? null : p.ergebnis ? 0 : 1;
  if (OFFEN[k]) return OFFEN[k](p, a);
  const s = K.abschnitte.find(x => x.id === k); if (!s) return null;
  const W = p[feld(k)] || {};
  if (s.liste === 'schall') return null;
  if (s.liste) return listenEintraege(a, s.liste, p).reduce((n, e) => n + s.p.filter(x => !beantwortet(x, W[e.key]?.[x[0]])).length, 0);
  const nz = netzIn(K, s);
  return s.p.filter(x => !beantwortet(x, W[x[0]])).length + (nz ? offen(p, a, nz.id) : 0);
}

function kopf(c, p, a, K) {
  const W = p.ibk || {};
  const vor = { zentrale: [a.hersteller, a.modell].filter(Boolean).join(' '), gruppen: (() => { const G = entwurfGruppen(p, a); return G.length ? `${G.filter(g => g.typ !== 'hand').length} automatisch / ${G.filter(g => g.typ === 'hand').length} Handfeuermelder` : ''; })() };
  if (p.art === 'Meldertausch' || p.art === F.AENDERUNG) { c.innerHTML = `<h2>Angaben</h2><p class="mut">${p.art === F.AENDERUNG ? `Anlagenänderung${p.titel ? ': ' + esc(p.titel) : ''}` : 'Meldertausch'} an ${esc(F.anlageTitel(a))}${p.auftrag && hol(p.auftrag) ? ` · Auftrag <a href="#/auftrag/${p.auftrag}">${esc(hol(p.auftrag).nummer || '')}</a>` : ''}</p><div id="ib-zusatz"></div>`; UEBERSICHT.forEach(f => f($('#ib-zusatz'), p, a)); return; }
  const aus = p.ibkAus || {}, nAus = K.kopf.filter(x => aus[x[0]]).length, ckAlt = p.ckab && !p.ckfest && AS.hatHaken(p) && !F.ckBeiAufschaltung(p);
  c.innerHTML = `<h2>Angaben</h2>${anleitungLink('bedienung-inbetriebnahme')}${ckAlt ? '<p class="mut klein" id="ib-ckalt">Haken der früheren Checkliste „Abnahme &amp; Aufschaltung“ sind gespeichert und erscheinen im Vorgang „Aufschaltung“ zur Feuerwehr.</p>' : ''}${p.auftrag && hol(p.auftrag) ? `<p>Auftrag: <a href="#/auftrag/${p.auftrag}">${esc(hol(p.auftrag).nummer || '')} ${esc(hol(p.auftrag).titel || '')}</a></p>` : ''}<div id="ib-zusatz"></div><h3>Angaben zur Anlage</h3><p class="mut">${esc(K.form)}</p>
    ${nAus ? `<p class="mut klein" id="ib-vorbelegt">${mehrzahl(nAus, 'Angabe ist', 'Angaben sind')} aus ${Object.values(aus).includes('letzte') ? `der Anlage und der letzten Inbetriebnahme${p.ibkVon ? ' vom ' + de(p.ibkVon) : ''}` : 'den vorliegenden Daten'} übernommen (↺) – bitte prüfen, änderbar.</p>` : ''}<div class="karte">${K.kopf.map(x => {
    const [id, t, art, o = {}] = x, v = W[id] ?? (o.aus ? vor[o.aus] || '' : '');
    let f;
    if (art === 'x') f = `<select data-c="ibKopf" data-id="${id}" aria-label="${esc(t)}"><option value="">–</option>${o.o.map(w => `<option ${v === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>`;
    else if (art === 'm') f = o.o.map(w => `<label class="check"><input type="checkbox" data-c="ibKopfM" data-id="${id}" value="${esc(w)}" ${(Array.isArray(v) ? v : []).includes(w) ? 'checked' : ''}> ${esc(w)}</label>`).join(' ');
    else f = `<input value="${esc(v)}" data-c="ibKopf" data-id="${id}" aria-label="${esc(t)}">`;
    return `<div class="ibzeile"><div class="pname">${esc(t)}${o.pf ? ' *' : ''}${aus[id] ? ` <span class="ib-aus mut" title="${aus[id] === 'letzte' ? 'aus der letzten Inbetriebnahme übernommen' : aus[id] === 'auftrag' ? 'aus der Auftragsart übernommen' : 'aus den Anlagendaten übernommen'}" aria-label="übernommen">↺</span>` : ''}${o.h ? `<small class="mut">${esc(o.h)}</small>` : ''}${o.q ? `<small class="quelle">${esc(o.q)}</small>` : ''}</div><div>${f}</div></div>`; }).join('')}</div>`;
  UEBERSICHT.forEach(f => f($('#ib-zusatz'), p, a));
}
/** Blöcke der Übersicht (Notizen, Aufmaß …): (el, p, a) hängen ihren Inhalt an */
export const UEBERSICHT = [notizenBlock];
// ---------------------------------------------------------------- Prüfung über die Melder-Matrix (Spec 1.4): nur der Prüfumfang (neu, in Umbau, getauscht)
function melderPruefung(c, p, a) {
  const M = melderListe(p, a), E = melderErg(p), G = new Map(), U = UNSICHER(p), MM = matrixMelder(p, a), GT = ENT.entwurfMitBestand(p, a.gruppen).gruppen || {};
  for (const m of M) { if (!G.has(m.mg)) G.set(m.mg, []); G.get(m.mg).push(m); }
  const n = { ok: 0, mangel: 0, pnm: 0 }; for (const m of M) if (n[E[m.key]?.e] !== undefined) n[E[m.key].e]++;
  const w = ENT.entwurfMitBestand(p, a.gruppen), zt = ENT.typZaehlung(w, E, M.map(m => m.key));
  const RV = reihenfolgeVon(p, a), RFK = new Map(RV.map(r => [`${r.mg}/${r.nr}`, r]));   // 16.12.2026 (2.1): Klicknummer am Melder
  c.innerHTML = `<div class="titelzeile"><h2>Melder prüfen</h2>${anleitungLink('bedienung-melderpruefung')}${PRUEF_KNOEPFE.map(f => f(p, a)).join('')}</div>
    <p class="mut">Geprüft werden die Melder im Prüfumfang: neu, in Umbau und getauscht. Die Anzahl geprüfter Melder wird daraus abgeleitet.</p>
    <div class="kennzahlen"><span><b>${n.ok}</b> geprüft</span><span><b class="rot">${n.mangel}</b> Mangel</span>${n.pnm ? `<span><b>${n.pnm}</b> nicht möglich</span>` : ''}<span><b>${M.length - n.ok - n.mangel - n.pnm}</b> offen</span><span><b>${M.length}</b> im Prüfumfang</span>${Object.entries(zt.nachTyp).map(([t, z]) => `<span>${esc(t)} × ${z}</span>`).join('')}</div>
    ${M.length ? `<p class="mut klein" id="mx-hinweis">Klick schaltet weiter: geprüft → Mangel → nicht möglich → offen. Alles Weitere per Rechtsklick (am Handy: lange drücken).</p>${MX.filterLeiste('p:' + p.id, MM, { stand: ['offen', 'ungeprueft', 'ok', 'mangel', 'nicht', 'bem'] })}
    <p class="legende"><span class="lg"><span class="mz ok">✓</span> geprüft</span> <span class="lg"><span class="mz mangel">✗</span> Mangel</span> <span class="lg"><span class="mz np">–</span> nicht möglich</span> <span class="lg"><span class="mz">&nbsp;</span> offen</span> <span class="lg"><span class="mz mit-bem">&nbsp;</span> mit Bemerkung</span></p>` : ''}
    <div class="melder-matrix" id="ip-matrix">${[...G].map(([mg, L]) => `<div class="mzeile" data-mg="${mg}"><div class="mkopf"><b>MG ${mg}</b><small>${esc(GT[String(mg)]?.text || '')}</small><button class="b mini" data-a="ibGruppeAlle" data-mg="${mg}" title="Alle offenen Melder dieser Gruppe als geprüft">alle ✓</button><button class="b mini" data-gm="${mg}" title="Ganze Gruppe: Mangel, nicht möglich, zurücksetzen …" aria-label="Menü der Meldegruppe ${mg}">⋯</button></div>
      <div class="mzellen">${L.map(m => { const e = E[m.key], u = U.has(m.key), z = MP.zustand(e, null), r = RFK.get(m.key); return `<button class="mz ${z === 'pnm' ? 'np' : z === 'offen' ? '' : z}${e?.bem ? ' mit-bem' : ''} ${u ? 'unsicher' : ''}${r ? ' rb-' + r.stand : ''}" data-klick="${r ? r.klick : ''}" data-a="ibMelder" data-k="${m.key}" data-z="${z}" title="MG ${m.mg} / Melder ${m.nr} · ${esc(ENT.STATUS_TEXT[m.status])}${m.art ? ' · ' + esc(F.melderTypName(m.art)) : ''} · ${MP.ZUSTAND_TEXT[z]}${e?.bem ? ' · ' + esc(e.bem) : ''}${e?.ts ? ' · ' + esc(e.ts) : ''}${u ? ' · erneut prüfen' : ''}">${MX.zelleInhalt(m.art, m.nr, MX.marke(z))}</button>`; }).join('')}</div></div>`).join('')}</div>
    <p class="leer" id="mx-kein" hidden>Kein Melder passt zum Filter.</p>
    ${M.length ? reihenfolgeKarte(p, RV, E) + '<div id="mx-auswertung" class="mx-auswertung"></div>' : `<p class="leer">Noch kein Melder im Prüfumfang. Lege Melder im Reiter <a href="#/ibn/${p.id}/anlage">Anlagendaten erfassen</a> an, importiere sie oder hole Bestandsmelder in die Inbetriebnahme.</p>`}<div id="ip-zusatz"></div>`;
  PRUEF_ZUSATZ.forEach(f => f($('#ip-zusatz'), p, a));
  MX.anwenden(c);
}
/** Daten für „Aus den Daten erzeugen“: Entwurf, Kopfdaten, unterwiesene Personen (verknüpfter Vorgang), Messpunkte, Katalog */
/** 1.9.0: Datenkontext für „Neuer Stand … aus den Daten neu erzeugen“ (m = { kopfVon }) */
export const dokKontextVon = (pid, m) => dokKontext({ id: pid }, m);
/** Dokumentation an der Anlage (Rückmeldung 13.12.2026: auch ohne laufenden Vorgang und im Nachhinein): Daten der Anlage, ergänzt um die
 *  der letzten (nicht abgebrochenen) Inbetriebnahme, falls es eine gibt. → { daten: Inbetriebnahme oder null, kontext() } */
export function anlageDokKontext(a, m) {
  const daten = liste('pruefung', x => x.anlage === a.id && F.ibnArt(x.art) && x.art !== 'Meldertausch' && x.status !== 'abgebrochen').sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || '')) || (y.status === 'abgeschlossen') - (x.status === 'abgeschlossen'))[0] || null;
  return { daten, kontext: () => {
    const A_ = hol(a.id) || a, basis = dokKontext(daten ? { id: daten.id } : { id: '', anlage: a.id }, m);
    return { ...basis, entwurf: ENT.entwurfAusAnlage(A_.gruppen || []), kopf: m.kopfVon(A_, null), steuer: [], komponenten: [], ...(daten ? {} : { schallpunkte: [], ibnMaengel: [], messpunkte: MU.messpunkte('').filter(x => x.anlage === a.id) }) };
  } };
}
function dokKontext(p0, m) {
  const p = hol(p0.id) || p0, a = hol(p.anlage), au = p.auftrag && hol(p.auftrag);
  const unterw = liste('einsatz', e => e.anlage === a.id && (e.art === 'unterweisung' || e.art === 'uebergabe') && (!F.echterAuftrag(p) || e.auftrag === p.auftrag)).flatMap(e => (e.personen || []).map(x => ({ name: x.name, funktion: x.funktion })));
  // 1.9.0 (B10): Phasen Unterweisung/Übergabe (desselben Auftrags, ohne Auftrag die der Anlage) – jüngste je Art
  const ph = art => liste('einsatz', e => e.anlage === a.id && e.art === art && (!F.echterAuftrag(p) || e.auftrag === p.auftrag)).sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || '')))[0];
  const punkte = e => CL.fuerDokument(F.ckStand(e));
  const eu = ph('unterweisung'), eue = ph('uebergabe'), bem = e => NO.protokollText(NO.notizenAusPruefung(e));
  const ud = eu && liste('dokument', d => d.anlage === a.id && d.art === 'unterweisung' && d.fertig).sort((x, y) => (+y.rev || 0) - (+x.rev || 0))[0];
  return { entwurf: ENT.entwurfMitBestand(p, a.gruppen), kopf: m.kopfVon(a, au), unterwiesen: unterw, messpunkte: MU.messpunkte(p.id), katalog: katalog(a), fehlend: nichtVorhandenFelder(p, a), typName: F.typInfo(a.typ).name, schallpunkte: schallErgebnisse(p, a), offeneMelder: OFFENE_MELDER(p, a), melderGesamt: F.typInfo(a.typ).melder ? melderListe(p, a).length : 0, zuordnungen: zuordnungenVon(a, p),
    ...(eu ? { unterweisung: { datum: eu.datum, dauer: eu.dauer, unterweisender: eu.unterweisender || eu.techniker, qualifikation: eu.qualifikation, personen: eu.personen || [], punkte: punkte(eu), bemerkungen: bem(eu) } } : {}),
    ...(eue ? { uebergabePhase: { datum: eue.datum, uebergebender: eue.uebergebender || eue.techniker, uebernehmender: eue.uebernehmender, punkte: punkte(eue) } } : {}),
    ...(F.aufschaltungStand(a.id) ? { aufgeschaltet: true } : {}),
    ...(ud ? { unterweisungDok: { datum: ud.fertig, rev: ud.rev } } : {}),
    ...(() => { const eab = ph('abnahme') || ph('sv'), mz = m => ({ ort: F.mangelOrt(m), text: m.text, art: m.art, datum: m.datum, quelle: m.quelle || '', status: m.status }), lebend = F.mangelSichtbar;   // P4.4: ohne doppelte Mängel   // 1.9.0 (B7)
      return { ibnMaengel: liste('mangel', m => (m.vorgang === p.id || m.pruefung === p.id) && lebend(m)).map(mz), maengel: liste('mangel', m => m.anlage === a.id && F.istOffen(m)).map(mz),
        ...(eab ? { abnahme: { datum: eab.datum, svName: eab.svName, svDatum: eab.svDatum, svErgebnis: eab.svErgebnis, maengel: liste('mangel', m => m.vorgang === eab.id && lebend(m)).map(mz), bemerkungen: bem(eab) } } : {}) }; })(),
    steuer: listeEntwurf(p, 'steuer', a).filter(x => x.entwurf), komponenten: listeEntwurf(p, 'geraeteliste', a).filter(x => x.entwurf) };
}
/** Plan-Kontext der IBN: Melder aus dem Entwurf, geprüft = Ergebnisse dieser Prüfung */
export function planKontext(m, p) { m.kontextSetzen({ melder: () => { const q = hol(p.id), a = hol(q.anlage); return ENT.melderDesEntwurfs(ENT.entwurfMitBestand(q, a.gruppen)).map(x => ({ key: x.key, art: x.art, ort: x.ort })); }, geprueft: () => new Set(Object.entries(melderErg(hol(p.id))).filter(([, e]) => e?.e === 'ok').map(([k]) => k)) }); }
/** Erweiterungen des Prüfreiters (Kontrollliste A6): Knöpfe und Blöcke */
export const PRUEF_KNOEPFE = [], PRUEF_ZUSATZ = [(el, p, a) => kontrollBlock(el, p, melderListe(p, a).map(m => m.key))];
klNurSetzen((p, a) => p.art === 'Inbetriebnahme' || p.art === 'Meldertausch' ? melderListe(p, a).map(m => m.key) : null);
/** Melder, die nach dem Reihenfolge-Abgleich erneut geprüft werden müssen (Felder u_<mg>) */
export const UNSICHER = p => { const s = new Set(); for (const [k, v] of Object.entries(p || {})) if (k.startsWith('u_') && v) for (const [nr, x] of Object.entries(v)) if (x) s.add(`${k.slice(2)}/${nr}`); return s; };
A.ibMelder = async el => { const p = hol(PID), k = el.dataset.k; await melderErgebnis(PID, k, MP.naechstes(melderErg(p)[k]?.e || '', UNSICHER(p).has(k))); UI.neuZeichnen(); };   // Auftrag 13.12.2026: Klickfolge statt Vorauswahl
function unsicherWeg(k) { const [mg, nr] = k.split('/'), p = hol(PID), u = p['u_' + mg]; if (u?.[nr]) { const n = { ...u }; delete n[nr]; speichere('pruefung', PID, { ['u_' + mg]: n }); } }
A.ibGruppeAlle = async el => {
  const p = hol(PID), a = hol(p.anlage), mg = +el.dataset.mg, E = melderErg(p), L = melderListe(p, a).filter(m => m.mg === mg && !E[m.key]?.e).sort((x, y) => x.nr - y.nr);
  if (!L.length) return;
  if (!await dialog('Gruppe geprüft', `<p>${mehrzahl(L.length, 'Melder', 'Melder')} der Meldegruppe ${mg} werden der Reihe nach als geprüft erfasst.</p><p class="hinweis">Erfasst wird die Nummernfolge, nicht die tatsächliche Auslösefolge. Für den Abgleich mit dem Ereignisspeicher die Melder einzeln prüfen.</p>`, { okText: 'Alle als geprüft' })) return;
  for (const m of L) { melderSetzen(PID, m.key, 'ok'); unsicherWeg(m.key); }
  UI.neuZeichnen();
};
/** Protokoll: Melderprüfung mit Zahl der in Betrieb genommenen bzw. geänderten Melder je Typ */
IBN_ZUSATZ.push(p => MU.messHtml(p));
IBN_ZUSATZ.push((p, a) => {
  if (!F.typInfo(a.typ).melder) return '';
  const M = melderListe(p, a); if (!M.length && !Object.keys(p).some(k => k.startsWith('eg_'))) return '';
  const E = melderErg(p), w = ENT.entwurfMitBestand(p, a.gruppen), zt = ENT.typZaehlung(w, E, M.map(m => m.key)), um = ENT.umfangNachTyp(w);
  const neuT = {}; for (const m of M) if (m.status === 'neu') neuT[m.art || '–'] = (neuT[m.art || '–'] || 0) + 1;
  const txt = o => Object.entries(o).map(([t, z]) => `${esc(F.melderTypName(t))} (${esc(t)}) × ${z}`).join(', ') || '–';
  const st = { neu: 0, umbau: 0, getauscht: 0 }; for (const m of M) st[m.status]++;
  const auf = OFFENE_MELDER(p, a);
  return `<h2>Melderprüfung</h2><p>Prüfumfang: ${M.length} Melder (${st.neu} neu, ${st.umbau} geändert/versetzt, ${st.getauscht} getauscht) · geprüft: ${zt.geprueft}</p>
    <p>davon ${st.neu} in Betrieb genommen: ${txt(neuT)}</p><p>Geänderte und getauschte Melder je Typ: ${txt(Object.fromEntries(Object.entries(um).map(([t, z]) => [t, z - (neuT[t] || 0)]).filter(x => x[1] > 0)))}</p>
    ${auf.length ? `<p class="rot"><b>${esc(KH.offeneMelderText(auf.length, M.length))}</b></p>${p.abschlussBem ? `<p><b>Bemerkung dazu:</b> ${escz(p.abschlussBem)}</p>` : ''}` : ''}`;
});
/** offene Melder beim Abschluss (neu/getauscht ohne „ok“ plus unsichere) */
export const OFFENE_MELDER = (p, a) => F.typInfo(a.typ).melder ? ENT.offeneMelder(ENT.entwurfMitBestand(p, a.gruppen), melderErg(p), ENT.unsichere(p)) : [];

// ---------------------------------------------------------------- Notizen (Spec 1.6): frei, To-do, fürs Protokoll – je Notiz ein Feld no_<id>
/** Nur noch in Vorgängen ohne Auftrag; sonst stehen die Notizen beim Auftrag und hinter dem Knopf „Notizen“ im Kopf (29.12.2026) */
function notizenBlock(el, p) { if (!p.auftrag) el.insertAdjacentHTML('beforeend', NU.karte('pruefung', p.id, 'alle', { eid: 'ib-notizen' })); }
const ohneAus = id => { const A_ = { ...(hol(PID).ibkAus || {}) }; if (!A_[id]) return {}; delete A_[id]; return { ibkAus: A_ }; };      // geänderte Angabe ist nicht mehr „übernommen“
/** Angabe sichern und in der Leiste mitzählen; die Seite bleibt stehen */
const feldSpeichern = d => { speichere('pruefung', PID, d); const p = hol(PID); leisteStand(p, hol(p.anlage)); };
A.ibKopf = el => { const W = { ...(hol(PID).ibk || {}) }; W[el.dataset.id] = el.value; feldSpeichern({ ibk: W, ...ohneAus(el.dataset.id) }); };
A.ibKopfM = el => { const W = { ...(hol(PID).ibk || {}) }, id = el.dataset.id; W[id] = $$(`[data-c="ibKopfM"][data-id="${id}"]:checked`).map(i => i.value); feldSpeichern({ ibk: W, ...ohneAus(id) }); };

function punktHtml(x, w = {}, pfad, zu = null) {
  const [id, t, art, o = {}] = x, d = `data-p="${esc(pfad)}" data-id="${id}"`;
  let f = '';
  // Freigabe 10.12.2026: Wert aus Matrix bzw. Messung; „manuell erfassen“ macht daraus Eingabefelder (ersetzen den automatischen Wert im Protokoll)
  const auto = zu && !w.manuell, haken = zu ? `<label class="check ib-manuell"><input type="checkbox" data-c="ibManuell" ${d} ${w.manuell ? 'checked' : ''}> manuell erfassen</label>` : '';
  if (auto) {
    const quelle = zu.art === 'matrix' ? 'Melder-Matrix' : 'Messung';
    const text = w.auto && (w.anz || w.e || w.wert) ? `${w.anz ? esc(w.anz) + ' × ' : ''}${w.wert ? esc(w.wert) + ' ' + esc(o.e || '') : ''}<span class="${w.e === 'Nicht OK' ? 'rot' : ''}">${esc(w.e || (w.wert ? '' : 'noch offen'))}</span>` : `<span class="mut">${zu.art === 'matrix' ? ((zu.codes || []).length || zu.muster ? 'keine Melder dieses Typs in der Matrix' : 'Meldertyp nicht eindeutig') : (zu.regel ? 'noch keine passende Messung' : 'nicht aus der Messung ableitbar')} – manuell erfassen</span>`;
    return `<div class="ibzeile ib-auto ${w.e === 'Nicht OK' || aussen(x, w.wert) ? 'mangel' : beantwortet(x, w) ? 'ok' : ''}" data-auto="${id}"><div class="pname">${esc(t)}<small class="mut">aus der ${quelle}</small>${o.q ? `<small class="quelle">${esc(o.q)}</small>` : ''}</div>
      <div class="ibfeld"><span class="autowert">${text}</span>${w.auto && w.bem ? ` <small class="mut">${escz(w.bem)}</small>` : ''}${haken}</div></div>`;
  }
  if (art === 'p' || art === 'a') f = `${art === 'a' ? `<input class="anz" aria-label="Anzahl: ${esc(t)}" inputmode="numeric" placeholder="Anzahl" value="${esc(w.anz || '')}" data-c="ibWert" data-f="anz" ${d}>` : ''}
    ${['OK', 'Nicht OK'].map(e => `<button class="b mini ${w.e === e ? (e === 'OK' ? 'gruen' : 'rot') : ''}" data-a="ibOk" data-e="${e}" ${d}${e === 'OK' ? ' title="Leertaste = OK, N = Nicht OK"' : ''}>${e}</button>`).join('')}
    <input class="anders" aria-label="Anderes Ergebnis: ${esc(t)}" placeholder="anderes Ergebnis (z. B. entfällt)" value="${esc(w.e && !['OK', 'Nicht OK'].includes(w.e) ? w.e : '')}" data-c="ibWert" data-f="e" ${d}>`;
  else if (art === 'w') f = `<input class="wert ${aussen(x, w.wert) ? 'rot' : ''}" inputmode="decimal" value="${esc(w.wert || '')}" data-c="ibWert" data-f="wert" aria-label="${esc(t)}" ${d}> ${esc(o.e || '')}${o.min != null || o.max != null ? ` <small class="mut">(${o.min != null ? '≥ ' + o.min : ''}${o.min != null && o.max != null ? ', ' : ''}${o.max != null ? '≤ ' + o.max : ''})</small>` : ''}`;
  else if (art === 'x') f = `<select data-c="ibWert" data-f="wert" aria-label="${esc(t)}" ${d}><option value="">–</option>${o.o.map(v => `<option ${w.wert === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  else f = `<input value="${esc(w.wert || '')}" data-c="ibWert" data-f="wert" aria-label="${esc(t)}" ${d}>`;
  return `<div class="ibzeile ${w.e === 'Nicht OK' || aussen(x, w.wert) ? 'mangel' : beantwortet(x, w) ? 'ok' : ''}"${zu ? ` data-manuell="${id}"` : ''}><div class="pname">${esc(t)}${o.h ? `<small class="mut">${esc(o.h)}</small>` : ''}${o.q ? `<small class="quelle">${esc(o.q)}</small>` : ''}</div>
    <div class="ibfeld">${f}${zeilenFeld(`class="pbem" aria-label="Bemerkung: ${esc(t)}" placeholder="Bemerkung" data-c="ibWert" data-f="bem" ${d}`, w.bem)}${haken}</div></div>`;
}
const aussen = (x, v) => { const o = x[3] || {}, z = zahl(v); return x[2] === 'w' && isFinite(z) && ((o.min != null && z < o.min) || (o.max != null && z > o.max)); };
function abschnitt(c, p, a, s) {
  const nz = netzIn(katalog(a), s);
  c.innerHTML = abschnittHtml(p, a, s) + (nz ? abschnittHtml(p, a, nz, true) : '');
  c.dataset.s = s.id; c.dataset.pid = p.id;
}
/** unter: als Teil einer anderen Seite (Netzteile unter „Energieversorgung“) – Überschrift eine Stufe tiefer */
function abschnittHtml(p, a, s, unter = false) {
  const W = p[feld(s.id)] || {};
  let html = `<h${unter ? 3 : 2}${unter ? ' class="ib-unter"' : ''}>${esc(s.t)}</h${unter ? 3 : 2}>${s.h ? `<p class="mut">${esc(s.h)}</p>` : ''}`;
  if (s.liste === 'schall') {
    const R = W.raeume || [];
    html += `<table class="liste eng"><thead><tr><th>Raum</th><th>Soll dB(A)</th><th>Gemessen dB(A)</th><th>Bemerkung</th><th></th></tr></thead><tbody>${R.map((r, i) => `<tr class="${zahl(r.ist) < zahl(r.soll) ? 'warn' : ''}"><td><input value="${esc(r.raum || '')}" data-c="ibSchall" data-i="${i}" data-f="raum" aria-label="Raum"></td>
      <td><input inputmode="decimal" size="5" value="${esc(r.soll || '65')}" data-c="ibSchall" data-i="${i}" data-f="soll" aria-label="Soll dB(A)"></td><td><input inputmode="decimal" size="5" value="${esc(r.ist || '')}" data-c="ibSchall" data-i="${i}" data-f="ist" aria-label="Gemessen dB(A)"></td>
      <td>${zeilenFeld(`data-c="ibSchall" data-i="${i}" data-f="bem" aria-label="Bemerkung"`, r.bem)}</td><td><button class="b loesch" data-a="ibSchallWeg" data-i="${i}" aria-label="Raum entfernen" title="Raum entfernen">×</button></td></tr>`).join('')}</tbody></table>
      <button class="b klein" data-a="ibSchallNeu" data-s="${s.id}">＋ Raum</button><p class="mut klein">Mindestens 65 dB(A) bzw. 10 dB(A) über dem Umgebungsgeräusch (DIN VDE 0833-2); Schlafräume 75 dB(A) am Kopfende.</p>`;
  } else if (s.liste) {
    const E = listenEintraege(a, s.liste, p), B = listenEintraege(a, s.liste, p, true), k = UF.listeVon(s.liste), U = k && umfangVon(p, a, k), roh = U ? new Map(U.drin.map(x => [x.id, x])) : null;
    html += E.length ? E.map(e => `<details class="block" open><summary>${esc(e.name)}${e.n ? ` <small class="mut">${esc(F.akkuName(e.n))} ${e.n.anz ? e.n.anz + ' × ' : ''}${e.n.ah ? e.n.ah + ' Ah' : ''}</small>` : ''}</summary>${s.p.map(x => punktHtml(x, W[e.key]?.[x[0]], `${s.id}|${e.key}`)).join('')}
      ${s.liste === 'netzteile' ? netzRechnung(e.n, W[e.key]) : ''}${roh?.has(e.key) ? (kn => kn && `<p>${kn}</p>`)(umfangKnopf(p, k, roh.get(e.key), U, e.name)) : ''}</details>`).join('') : `<p class="leer">${B.length ? 'Nichts Neues.' : 'Keine Einträge.'} <a class="b klein imtext" href="#/ibn/${p.id}/anlage">＋ Neu im Entwurf</a></p>`;
    html += bestandHtml(s, k, B, !E.length);
  } else html += (s.p.length ? '' : '<p class="leer">Alle Prüfpunkte dieses Abschnitts sind ausgeblendet.</p>') + s.p.filter(x => !KA.istSchall(a.typ, s.id, x[0])).map(x => punktHtml(x, W[x[0]], s.id, KA.zuordnung(a.typ, s.id, x))).join('') + `<button class="b klein" data-a="ibAlleOk" data-s="${s.id}">Alle offenen Prüfpunkte: OK</button>${fehlendHtml(p, a, s)}`;
  return html;
}
/** Bestand, der nicht zur Inbetriebnahme gehört: unter den Prüfpunkten, einzeln oder ganz zu holen (Vorgabe Timon 30.12.2026) */
const bestandHtml = (s, k, B, auf) => !B.length ? '' : `<details class="block" id="ib-bestand-${s.id}" data-auf="ib-bestand-${s.id}" ${auf ? 'open' : ''}><summary>Bestand, nicht in dieser Inbetriebnahme <span class="mut">${B.length}</span></summary><p class="mut klein">War vor Beginn des Auftrags schon da. Hole, was du mitprüfen willst.</p>
    <ul class="schlicht fehlend">${B.map(e => `<li><span>${esc(e.name || '–')}</span><button class="b klein" data-a="iaUmfang" data-an="1" data-l="${esc(k)}" data-id="${esc(e.key)}" aria-label="${esc(e.name || 'Eintrag')}: in die Inbetriebnahme holen">holen</button></li>`).join('')}</ul>${B.length > 1 ? `<button class="b klein" data-a="iaUmfang" data-an="1" data-l="${esc(k)}">Alle ${B.length} holen</button>` : ''}</details>`;
/** Punkte ohne Gerät in der Geräteliste: eingeklappt am Ende des Abschnitts, einblendbar (29.12.2026) */
function fehlendHtml(p, a, s) {
  const L = ibnFehlend(p, a).filter(f => f.s === s.id), an = s.p.filter(x => p[`pe_${s.id}_${x[0]}`] && !p[feld(s.id)]?.[x[0]]?.e); if (!L.length && !an.length) return '';
  const zeile = (x, t, a_, k) => `<li><span>${esc(x[1])}${t ? `<small class="mut">${esc(t)}</small>` : ''}</span><button class="b mini" data-a="${a_}" data-k="${s.id}_${x[0]}" aria-label="${esc(x[1])}: ${k}">${k}</button></li>`;
  return `<details class="block" id="ib-fehlend" data-auf="ib-fehlend"><summary>Nicht vorhanden an dieser Anlage <span class="mut">${L.length}</span></summary><p class="mut klein">Im Protokoll stehen diese Prüfpunkte als „Nicht vorhanden“. Eingeblendet lassen sie sich ausfüllen.</p>
    <ul class="schlicht fehlend">${L.map(f => zeile(f.x, `${f.geraet}: nicht in der Geräteliste`, 'ibEinblenden', 'einblenden')).join('')}${an.map(x => zeile(x, 'hier eingeblendet', 'ibAusblenden', 'ausblenden')).join('')}</ul></details>`;
}
A.ibEinblenden = el => { speichere('pruefung', PID, { ['pe_' + el.dataset.k]: true }); UI.neuZeichnen(); };
A.ibAusblenden = el => { speichere('pruefung', PID, { ['pe_' + el.dataset.k]: null }); UI.neuZeichnen(); };
/** Nach einer Antwort nur das Geänderte nachziehen (Zeilenfarbe, Knöpfe, Überbrückungszeit, Zähler im Menü): der Fokus bleibt, wo er ist,
 *  und mit Tabulator geht es durch alle Felder der Zeile zur nächsten Antwort (Liste 12.12.2026, Rückmeldung 13.12.). Passt der Aufbau nicht mehr, wird neu gezeichnet. */
function sanft() {
  const c = $('#iinhalt'), p = hol(PID), a = p && hol(p.anlage), K = a && katalogVon(p, a), s = K?.abschnitte.find(x => x.id === c?.dataset.s);
  if (!s || s.liste === 'schall') return UI.neuZeichnen();
  const t = document.createElement('section'); abschnitt(t, p, a, s);
  const Z0 = $$('.ibzeile', c), Z1 = $$('.ibzeile', t), R0 = $$('.netzrechnung', c), R1 = $$('.netzrechnung', t), ae = document.activeElement;
  const U = '[data-a="iaUmfang"]';   // „Zurück in den Bestand“ gibt es nur, solange nichts beantwortet ist
  if (Z0.length !== Z1.length || R0.length !== R1.length || $$(U, c).length !== $$(U, t).length) return UI.neuZeichnen();
  Z0.forEach((z, i) => {
    const n = Z1[i]; if (z.outerHTML === n.outerHTML) return;
    if (!z.contains(ae)) { z.replaceWith(n); return; }
    z.className = n.className;
    $$('button,input,select,textarea', z).forEach((f, j) => { const g = $$('button,input,select,textarea', n)[j]; if (!g || g.tagName !== f.tagName) return; f.className = g.className; if (f !== ae && f.tagName !== 'BUTTON' && f.type !== 'checkbox') f.value = g.value; });
  });
  R0.forEach((r, i) => { if (r.outerHTML !== R1[i].outerHTML) r.replaceWith(R1[i]); });
  leisteStand(p, a);
  wahlNachfuehren($('.pp-wahl'), k => offen(p, a, k), punkteStand(p, a), 'beantwortet');
}
// Tastatur an „OK“: N = Nicht OK, O = OK, Pfeile wechseln zwischen den beiden Knöpfen (Leertaste/Enter drücken den Knopf)
document.addEventListener('keydown', e => {
  const b = e.target?.closest?.('#iinhalt button[data-a="ibOk"]'); if (!b || e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key.toLowerCase(), paar = $$('button[data-a="ibOk"]', b.parentElement), ziel = k === 'n' ? paar.find(x => x.dataset.e === 'Nicht OK') : k === 'o' ? paar.find(x => x.dataset.e === 'OK') : null;
  if (ziel) { e.preventDefault(); if (!ziel.classList.contains('gruen') && !ziel.classList.contains('rot')) A.ibOk(ziel); }
  else if (k === 'arrowright' || k === 'arrowleft') { e.preventDefault(); paar[(paar.indexOf(b) + (k === 'arrowright' ? 1 : paar.length - 1)) % paar.length]?.focus(); }
});
function netzRechnung(n, w = {}) {
  const nn = { ...n, ul: w.ul?.wert || n.ul, ir: w.ir?.wert || n.ir, ia: w.ia?.wert || n.ia }, h = F.ueberbrueckung(nn).h;
  return `<p class="netzrechnung ${h !== null && zahl(n.din) && h < zahl(n.din) ? 'rot' : 'mut'}">Überbrückungszeit: ${esc(F.ueberbrueckungText(nn))} · gefordert ${esc(n.din || '–')} h</p>`;
}
function setzeWert(pfad, id, f, v) {
  const [sid, key] = pfad.split('|'), p = hol(PID), W = JSON.parse(JSON.stringify(p[feld(sid)] || {}));
  const ziel = key ? (W[key] = W[key] || {}) : W;
  ziel[id] = { ...(ziel[id] || {}), [f]: v };
  speichere('pruefung', PID, { [feld(sid)]: W });
}
A.ibManuell = el => { const [sid] = el.dataset.p.split('|'), p = hol(PID), W = { ...(p[feld(sid)] || {}) }, w = { ...(W[el.dataset.id] || {}) };
  if (el.checked) { w.manuell = true; delete w.auto; } else { delete w.manuell; w.auto = true; }   // Häkchen: automatische Werte werden zu Eingabewerten; ohne: wieder aus Matrix/Messung
  W[el.dataset.id] = w; speichere('pruefung', PID, { [feld(sid)]: W }); autoAbgleich(hol(PID), hol(p.anlage)); UI.neuZeichnen(); };
/** Automatische Werte (Matrix, Messung) in die Prüfpunkte schreiben – nur, wo nicht „manuell erfassen“ gesetzt ist; speichert nur Änderungen */
export function autoAbgleich(p, a) {
  if (!p || !a || p.status !== 'laufend' || p.art === 'Meldertausch') return;
  if (p.ckab && !AS.mitAufschaltung(katalog(a))) { speichere('pruefung', p.id, AS.inPruefpunkte(p, katalog(a).abschnitte, F.ckStand(p))); p = hol(p.id); }   // frühere Checkliste ohne Bezug zur Aufschaltung: wieder Prüfpunkte
  const K = katalog(a), M = melderListe(p, a), E = melderErg(p), MS = MU.messpunkte(p.id, 'schall'), MT = MU.messpunkte(p.id, 'stipa'), aend = {};
  for (const s of K.abschnitte) {
    if (s.liste) continue;
    const W = p[feld(s.id)] || {}; let neu = null;
    for (const x of s.p) {
      const zu = KA.zuordnung(a.typ, s.id, x); if (!zu) continue;
      const w = W[x[0]] || {}; if (w.manuell) continue;
      const v = zu.art === 'matrix' ? KA.matrixWert(zu, M, E) : KA.schallWert(zu.regel, MS, MT);
      const soll = v ? { ...(zu.art === 'matrix' ? { anz: v.anz } : {}), ...(v.e !== undefined ? { e: v.e } : {}), ...(v.wert !== undefined ? { wert: v.wert } : {}), ...(v.bem ? { bem: v.bem } : {}), auto: true } : {};
      const alt = Object.fromEntries(Object.entries(w).filter(([k]) => ['anz', 'e', 'wert', 'bem', 'auto'].includes(k)));
      if (JSON.stringify(alt) !== JSON.stringify(soll)) { neu = neu || { ...W }; neu[x[0]] = soll; }
    }
    if (neu) aend[feld(s.id)] = neu;
  }
  if (Object.keys(aend).length) speichere('pruefung', p.id, aend);
}
/** Prüfpunkte der Schallmessung mit Ergebnis für das Schallmessprotokoll: [[Prüfpunkt, Ergebnis, Bemerkung]] */
export function schallErgebnisse(p, a) {
  return katalog(a).abschnitte.flatMap(s => s.liste ? [] : s.p.filter(x => KA.istSchall(a.typ, s.id, x[0])).map(x => { const w = (p[feld(s.id)] || {})[x[0]] || {};
    return [x[1], [w.anz ? w.anz + ' ×' : '', w.wert ? `${w.wert} ${x[3]?.e || ''}`.trim() : '', w.e || ''].filter(Boolean).join(' ') || '–', w.bem || '']; }));
}
/** Reiter Schallmessung: die Schallpunkte des Katalogs, aus den Messpunkten ausgefüllt */
function schallPunkte(c, p, a) {
  const K = katalog(a), Z = K.abschnitte.flatMap(s => s.liste ? [] : s.p.filter(x => KA.istSchall(a.typ, s.id, x[0])).map(x => [s, x]));
  if (!Z.length) return;
  c.insertAdjacentHTML('beforeend', `<div class="karte" id="ib-schallpunkte"><h3>Prüfpunkte der Schallmessung</h3><p class="mut klein">Aus den Messpunkten ausgefüllt, soweit die Messung sie belegt. „manuell erfassen“ ersetzt den Wert im Protokoll.</p>
    ${Z.map(([s, x]) => punktHtml(x, (p[feld(s.id)] || {})[x[0]], s.id, KA.zuordnung(a.typ, s.id, x))).join('')}</div>`);
}
A.ibOk = el => { const p = hol(PID), [sid, key] = el.dataset.p.split('|'), W = p[feld(sid)] || {}, cur = (key ? W[key]?.[el.dataset.id] : W[el.dataset.id])?.e; setzeWert(el.dataset.p, el.dataset.id, 'e', cur === el.dataset.e ? '' : el.dataset.e); sanft(); };
// Erst nach dem Fokuswechsel nachziehen: Beim Verlassen eines Felds mit Tab steht der Fokus während „change“ noch nirgends – die Zeile würde sonst
// ersetzt und das Zielfeld (z. B. die Bemerkung derselben Zeile) verlöre den Fokus (Rückmeldung 13.12.2026: Tab läuft durch alle Felder).
A.ibWert = el => { setzeWert(el.dataset.p, el.dataset.id, el.dataset.f, el.value.trim()); if (el.dataset.f !== 'bem') setTimeout(() => { if ($('#iinhalt')?.dataset.s) sanft(); }, 0); };
A.ibAlleOk = el => { const p = hol(PID), a = hol(p.anlage), s = katalogVon(p, a).abschnitte.find(x => x.id === el.dataset.s), W = { ...(p[feld(s.id)] || {}) }; for (const x of s.p) if ((x[2] === 'p' || x[2] === 'a') && !W[x[0]]?.e && !(KA.zuordnung(a.typ, s.id, x) && !W[x[0]]?.manuell)) W[x[0]] = { ...(W[x[0]] || {}), e: 'OK' }; speichere('pruefung', PID, { [feld(s.id)]: W }); UI.neuZeichnen(); };
const schallFeld = () => { const sid = $('#iinhalt').dataset.s; return [sid, JSON.parse(JSON.stringify(hol(PID)[feld(sid)] || {}))]; };
A.ibSchallNeu = () => { const [sid, W] = schallFeld(); W.raeume = [...(W.raeume || []), { raum: '', soll: '65', ist: '' }]; speichere('pruefung', PID, { [feld(sid)]: W }); UI.neuZeichnen(); };
A.ibSchall = el => { const [sid, W] = schallFeld(); W.raeume[+el.dataset.i][el.dataset.f] = el.value; speichere('pruefung', PID, { [feld(sid)]: W }); };
A.ibSchallWeg = el => { const [sid, W] = schallFeld(); W.raeume.splice(+el.dataset.i, 1); speichere('pruefung', PID, { [feld(sid)]: W }); UI.neuZeichnen(); };

/** Mängel, die beim Abschließen entstehen: [{text, bezug}] */
export function ibnMaengel(p, a) {
  const K = katalog(a, p), out = [...MU.messMaengel(p.id)];
  if (F.typInfo(a.typ).melder) out.push(...MP.melderMaengel(melderListe(p, a), melderErg(p), liste('mangel', m => m.anlage === a.id && F.istOffen(m)), p.art));   // mit Bemerkung; ganze Gruppen zusammengefasst; kein zweiter Mangel, wo schon einer offen ist
  for (const s of K.abschnitte) {
    const W = p[feld(s.id)] || {};
    if (s.liste === 'schall') { for (const r of W.raeume || []) if (zahl(r.ist) < zahl(r.soll)) out.push({ text: `Schallpegel zu gering: ${r.raum || 'Raum'} ${r.ist} dB(A), gefordert ${r.soll} dB(A)`, bezug: { typ: 'frei', label: 'Schallmessung' } }); continue; }
    const pruefe = (w, x, wo) => { if (!w || w.auto) return; if (w.e === 'Nicht OK') out.push({ text: `${x[1]}: Nicht OK${w.bem ? ' – ' + w.bem : ''}`, bezug: { typ: 'frei', label: wo } }); if (aussen(x, w.wert)) out.push({ text: `${x[1]}: Messwert ${w.wert} ${x[3]?.e || ''} außerhalb der Grenze`, bezug: { typ: 'frei', label: wo } }); };
    if (s.liste) for (const e of listenEintraege(a, s.liste, p)) {
      for (const x of s.p) pruefe(W[e.key]?.[x[0]], x, `${s.t} – ${e.name}`);
      if (s.liste === 'netzteile') { const w = W[e.key] || {}, nn = { ...e.n, ul: w.ul?.wert || e.n.ul, ir: w.ir?.wert || e.n.ir, ia: w.ia?.wert || e.n.ia }, h = F.ueberbrueckung(nn).h; if (h !== null && zahl(e.n.din) && h < zahl(e.n.din)) out.push({ text: `Überbrückungszeit ${komma(h, 1)} h unter gefordert ${e.n.din} h`, bezug: { typ: 'netz', id: e.key, label: 'Netzteil ' + e.name } }); }
    }
    else for (const x of s.p) pruefe(W[x[0]], x, s.t);
  }
  return out;
}
/** Offene Punkte vor dem Abschluss: [{ id, text, ziel, zielText }] */
function vorab(p, a, K) {
  const off = p.art === 'Meldertausch' ? [] : AS.ibnAbschnitte(p, K.abschnitte).filter(s => s !== netzIn(K)).map(s => [s.t, offen(p, a, s.id)]).filter(x => x[1]);
  const OM = OFFENE_MELDER(p, a), w = ENT.entwurfMitBestand(p, a.gruppen), NP = F.typInfo(a.typ).melder ? ENT.neupruefungEmpfohlen(w, melderErg(p)) : [];
  // Teil F (19.12.2026): ein Kasten „Vor dem Abschließen“ – je Punkt eine kurze Zeile mit Anzahl und Verweis statt Aufzählungen (kurzhinweis.js)
  const T = [...NO.offeneTodos(NO.notizenAusPruefung(p)), ...liste('aufgabe', x => x.vorgang === p.id && !x.erledigt && !x.weg)];
  const GL = listeEntwurf(p, 'geraeteliste', a), zDa = GL.some(g => g.kat === 'zentrale' && !g.bestandteil), bDa = GL.some(g => g.kat === 'zentrale' && g.bestandteil), akDa = listeEntwurf(p, 'netz', a).length > 0;
  return KH.vorAbschluss({ offeneMelder: OM.length, melderGesamt: OM.length ? melderListe(p, a).length : 0, neupruefung: NP.length, todos: T.length, punkte: off.reduce((n, x) => n + x[1], 0), abschnitte: off.length,
    zentrale: !zDa || (bDa && akDa) ? '' : !bDa && !akDa ? 'Bestandteile und Akku der Zentrale sind nicht eingetragen' : !bDa ? 'Bestandteile der Zentrale sind nicht eingetragen' : 'Netzteil/Akku der Zentrale ist nicht eingetragen' });
}
function abschluss(c, p, a, K) {
  if (p.art === F.AENDERUNG) {   // Lastenheft 16.12. (1.0): kein Ergebnis, kein Protokoll – Bemerkung und Übernahme in die Anlage
    c.innerHTML = `<h2>Abschluss</h2>${anleitungLink('bedienung-inbetriebnahme')}<p class="mut">Beim Abschließen gehen die Änderungen aus dem Reiter „Anlagendaten erfassen“ in die Anlage. Ein Protokoll entsteht nicht.</p>${melderHinweis(p, a)}
      <div class="karte raster" id="ibab">${felder([['bem', 'Bemerkungen', 'textlang']], { bem: p.bem })}</div><div class="knopfreihe"><button class="b primaer" data-a="ibAbschliessen">Anlagenänderung abschließen</button></div>`;
    $$('#ibab [data-k]').forEach(i => i.addEventListener('change', () => feldSpeichern({ [i.dataset.k]: i.value })));
    return;
  }
  const M = ibnMaengel(p, a), OM = OFFENE_MELDER(p, a), VZ = vorab(p, a, K);
  const ziel = z => p.auftrag ? `#/auftrag/${esc(p.auftrag)}/phase-${esc(p.id)}/${z}` : `#/ibn/${esc(p.id)}/${z}`;
  c.innerHTML = `<h2>Bericht und Abschluss</h2>${anleitungLink('bedienung-abschluss')}
    ${ANF.kasten(p)}${VZ.length && !F.anfrageGesperrt(p) ? `<div class="hinweis" id="ib-vorab"><b>Vor dem Abschließen</b><ul>${VZ.map(z => `<li data-h="${z.id}" id="ib-${z.id}">${esc(z.text)} · <a href="${ziel(z.ziel)}">${esc(z.zielText)}</a></li>`).join('')}</ul><small class="mut">${AF.nurAnfrage(p, F.abschlussRecht()) ? 'Du kannst den Abschluss trotzdem anfragen.' : 'Der Abschluss ist trotzdem möglich.'}</small></div>` : ''}
    <div class="karte raster" id="ibab">${felder([['ergebnis', 'Ergebnis', 'wahl', { werte: F.KAT.ibnErgebnis, pflicht: true }], ['bem', 'Bemerkungen', 'textlang'], ...(OM.length ? [['abschlussBem', 'Bemerkung zu den noch zu prüfenden Meldern *', 'textlang']] : [])], { ergebnis: p.ergebnis, bem: p.bem, abschlussBem: p.abschlussBem }, 'ia-')}</div>
    ${M.length > 5 ? `<details id="ib-maengel"><summary><b>${M.length} Mängel werden beim Abschließen angelegt</b></summary><ul>${M.map(m => `<li>${escz(m.text)}</li>`).join('')}</ul></details>` : `<h3>Mängel, die beim Abschließen angelegt werden (${M.length})</h3>${M.length ? `<ul>${M.map(m => `<li>${escz(m.text)}</li>`).join('')}</ul>` : '<p class="mut">keine</p>'}`}
    ${NU.abschlussKarte('pruefung', p.id)}${revSigBlock('pruefung', p)}<div class="knopfreihe">${ANF.knoepfe(p)}</div>`;
  $$('#ibab [data-k]').forEach(i => i.addEventListener('change', () => feldSpeichern({ [i.dataset.k]: i.value })));
}
A.ibVorschau = () => { const q = hol(PID); if (!F.anfrageGesperrt(q)) autoAbgleich(q, hol(q.anlage)); const p = hol(PID); pruefungDrucken({ ...p, ...nichtVorhandenFelder(p, hol(p.anlage)) }, false); };
/** Rückfrage zum Abbruch (30.12.2026): je Knopf eine Zeile mit seiner Folge. „Abbrechen“ steht nie allein – das schließt sonst überall nur das Fenster */
A.ibVerwerfen = async () => {
  const id = PID, art = hol(id).art;
  const g = await dialog(`${art} abbrechen?`, `${folgenHtml([['anders', 'Später fortsetzen', `${art} bleibt offen`, 'steht als „pausiert“ in „Mein Bereich“'], ['weg', `${art} abbrechen`, 'Zählt nicht, die Anlage bleibt unverändert', 'Eingaben bleiben gespeichert und lassen sich wieder aufnehmen']])}${felder([['grund', 'Grund für den Abbruch', 'text', { max: 200, optional: true }]])}`, {
    gefahr: true, beiOk: d => ({ grund: lesen(d).grund || '–' }),
    knoepfe: `<button type="button" class="b" data-zu>Weiter bearbeiten</button><button class="b" value="pause">Später fortsetzen</button><button class="b gefahr" value="ok">${esc(art)} abbrechen</button>` });
  if (!g) return; if (g === 'pause') { await A.ibSpaeter(); return; }
  const p = hol(id);
  speichere('pruefung', id, { ...AF.antwort(p, 'abgebrochen', { von: S.benutzer.name, zeit: jetztIso() }), status: 'abgebrochen', abgebrochen: { grund: g.grund, zeit: jetztIso(), von: S.benutzer.name } }); vorgangBeenden('pruefung', id); internerAuftragFertig(id);
  location.hash = F.echterAuftrag(p) ? `#/auftrag/${p.auftrag}/phase-${id}` : `#/anlage/${p.anlage}/pruefungen`;
};
/** Vorgang offen lassen: Zeit vor Ort endet (mit der Frage nach den Stunden), weiter zum Auftrag bzw. zur Anlage */
A.ibSpaeter = async () => {
  const p = hol(PID); await vorgangPausieren('pruefung', p.id);
  toast(`${p.art} pausiert. Fortsetzen in „Mein Bereich“ oder an der Anlage.`); location.hash = F.echterAuftrag(p) ? `#/auftrag/${p.auftrag}` : `#/anlage/${p.anlage}`;
};
A.ibAbschliessen = async () => {
  if (F.anfrageGesperrt(hol(PID))) return;
  if (!await (await import('./pruefung.js')).sonderfaelleKlaeren(PID)) return;   // 16.12.2026 (2.2): freie Ergebnistexte zuerst klären
  { const q = hol(PID); autoAbgleich(q, hol(q?.anlage)); }   // Werte aus Matrix und Messung auf den letzten Stand
  const p = hol(PID), a = hol(p.anlage);
  const ae = p.art === F.AENDERUNG, nv = nichtVorhandenFelder(p, a);   // vor der Übernahme: danach stünden die Entwurfsgeräte doppelt
  if (!p.ergebnis && !ae) { toast('Bitte zuerst das Ergebnis wählen.', 'fehler'); return; }
  if (revSigFehlt(p)) { toast('Die Revision braucht eine neue Unterschrift des Technikers.', 'fehler'); return; }
  const OM = OFFENE_MELDER(p, a);
  if (OM.length && !String(p.abschlussBem || '').trim()) { toast(`${mehrzahl(OM.length, 'Melder ist', 'Melder sind')} noch zu prüfen. Bitte eine Bemerkung dazu eintragen.`, 'fehler'); return; }
  if (AF.nurAnfrage(p, F.abschlussRecht())) return ANF.anfragen(p, vorab(p, a, katalogVon(p, a)).filter(z => z.id !== 'neupruefung').map(z => z.text.replace(' – Abschluss nur mit Bemerkung', '')));      // Monteur: der Projektleiter schließt ab (30.12.2026)
  const rev = inRev(p), w = ENT.entwurfMitBestand(p, a.gruppen), EF = rev ? [] : ENT.entfallende(w);   // Revision: keine erneute Übernahme in die Anlage
  let entfernen = [];
  if (!rev && !S.online && !await frage('Ohne Verbindung abschließen', ['Dieses Gerät hat gerade keine Verbindung zum Server.', ['geht', 'Wird später gesendet', 'Übernahme in die Anlage', 'beim nächsten Abgleich'], ['achtung', 'Möglicher Konflikt', 'Meldergruppen, wenn ein anderes Gerät inzwischen eine Prüfung an dieser Anlage abschließt', 'Projektleiter lösen ihn unter Einstellungen › Abgleich › Konflikte']], 'Abschließen')) return;
  if (!rev && S.online) { try { const { abgleich } = await import('./speicher.js'); await abgleich(); } catch (e) { /* weiter mit dem lokalen Stand */ } }
  if (EF.length) {
    const r = await dialog('Entfallende Melder', `<p>${mehrzahl(EF.length, 'Melder der Anlage fehlt', 'Melder der Anlage fehlen')} in der importierten Liste.</p>${folgenHtml([['weg', 'Angehakt', 'Wird beim Abschluss aus der Anlage entfernt'], ['bleibt', 'Nicht angehakt', 'Bleibt in der Anlage']])}
      <div class="tabelle-rahmen hoch">${EF.map(k => `<label class="check"><input type="checkbox" data-entf="${esc(k)}"> MG ${esc(k.replace('/', ' / Melder '))} entfernen</label>`).join('<br>')}</div>`, { okText: 'Weiter', beiOk: d => $$('[data-entf]:checked', d).map(x => x.dataset.entf).concat(['_']) });
    if (!r) return; entfernen = r.filter(x => x !== '_');
  }
  let ringe = {};   // 1.8: geänderte Ringe in die Anlage (Konflikte je Ring entscheiden)
  if (!rev && (p.art === 'Inbetriebnahme' || ae)) { const u = RA.ringeUebernehmen(hol(a.id), hol(p.id), ringHash, tnUmwandeln); ringe = u.setzen; if (u.konflikte.length) { const g = await ringeGegenueber(u.konflikte); if (g === null) return; Object.assign(ringe, g); } }
  const offenM = liste('mangel', m => m.anlage === a.id && F.istOffen(m));
  // schon angelegt: in der Revision oder von einem Gerät mit älterer Version, dessen Abschluss der Server zur Anfrage gemacht hat – nicht doppelt anlegen
  const MA = ibnMaengel(p, a), da = MA.map(m => offenM.find(o => o.pruefung === p.id && o.text === m.text)), M = MA.filter((m, i) => !da[i]);
  // Review P2.3: Ergänzung einer inzwischen gelöschten Steuergruppe entfällt – Hinweis statt stillschweigend (frage maskiert den Text)
  const verwaist = rev ? [] : ergaenzungVerwaist(p, hol(a.id)), vw = verwaist.length && ['weg', 'Wird nicht übernommen', [`${verwaist.length === 1 ? 'Ergänzung aus dem Import zur Steuergruppe' : 'Ergänzungen aus dem Import zu den Steuergruppen'}:`, ...verwaist], 'inzwischen an der Anlage gelöscht'];
  // Lastenheft 16.12.2026 (2.6, E1): kein gesondertes Abschlussprotokoll – das Dokument „Inbetriebnahmeprotokoll“ der IBN zählt
  const mitDok = p.art === 'Inbetriebnahme' && !rev, prot = mitDok ? ibnProtokollVon(p.id) : null, ohneProt = mitDok && (!prot || !prot.siegel?.h);
  const bleiben = offenM.filter(m => !M.some(x => x.text === m.text)).length, widerspruch = ae ? '' : mangelWiderspruch(F.KAT.ibnErgebnis[0], p.ergebnis, M.length + bleiben);
  const folgen = [widerspruch && ['vorher', 'Ergebnis prüfen', widerspruch], termineZeile(p.id), ae ? ['geht', 'Wird übernommen', 'Änderungen in die Anlage'] : ['ok', 'Wird gesperrt', 'Prüfdaten', 'danach nur noch stornierbar'],
    M.length && ['plus', 'Wird angelegt', [`${mehrzahl(M.length, 'neuer Mangel', 'neue Mängel')}:`, ...zeilenListe(M.map(m => m.text))]], vw];
  if (!ohneProt) { if (!await frage(`${p.art} abschließen`, folgen, 'Abschließen')) return; }
  else {
    const w_ = await dialog('Inbetriebnahme abschließen', `<p id="ib-protfrage">${prot ? 'Das Inbetriebnahmeprotokoll ist noch nicht fertiggestellt. Jetzt fertigstellen und unterschreiben?' : 'Inbetriebnahmeprotokoll jetzt anfertigen?'}</p>${folgenHtml(folgen)}`, {
      knoepfe: `<button type="button" class="b" data-zu>Abbrechen</button><button class="b" value="protokoll">${prot ? 'Fertigstellen und unterschreiben' : 'Anfertigen'}</button><button class="b primaer" value="ok">Später – jetzt abschließen</button>` });
    if (w_ === 'protokoll') { location.hash = (await import('./dokumenteditor.js')).dokLink(prot ? prot.id : await ibnProtokollAnlegen(p.id)); return; }
    if (w_ !== true && w_ !== 'ok') return;
  }
  const neu = M.map(m => speichere('mangel', null, { anlage: a.id, pruefung: p.id, datum: p.datum, von: (p.techniker || [S.benutzer.name])[0], text: m.text, art: 'Defekt', bezug: m.bezug, status: 'offen', fotos: [] }));
  // Entwurf in die Anlage übernehmen – auf den aktuellen Stand (eine andere IBN kann inzwischen abgeschlossen sein)
  const aj = hol(a.id), neuG = ENT.abschlussUebernahme(p, aj.gruppen || [], w, { ts: jetztIso(), entfernen }), lu = rev ? {} : listenUebernahme(p, aj);
  if (neuG && (JSON.stringify(neuG) !== JSON.stringify(aj.gruppen || []) || Object.keys(lu).length)) speichere('anlage', a.id, { gruppen: neuG, ...lu });
  if (Object.keys(ringe).length) speichere('anlage', a.id, ringe);
  const s = p.art === 'Meldertausch' || ae ? null : katalog(a).abschnitte.find(x => x.liste === 'netzteile');
  if (s) { const W = p[feld(s.id)] || {}; speichere('anlage', a.id, { netz: (hol(a.id).netz || []).map(n => { const w = W[n.id] || {}, z = {}; for (const k of ['ul', 'ir', 'ia']) if (w[k]?.wert) z[k] = w[k].wert; return Object.keys(z).length ? { ...n, ...z, ref: { ...z, datum: p.datum || p.tage?.[0] || heute(), pruefung: p.id } } : n; }) }); }   // Referenzwerte für spätere Wartungen
  if (p.ibk?.k08 && !a.firmware) speichere('anlage', a.id, { firmware: p.ibk.k08 });
  const uf = UF.festhalten(p, Object.fromEntries(['netz', 'steuer', ...(F.typInfo(a.typ).seiten || []).map(x => 's' + x.id)].map(k => [k, umfangVon(p, a, k)?.drin || []])), UF.dazuVon(p, a, hol(p.auftrag)));
  const revF = revAbschlussFelder(p);
  if (inRev(p)) { const U = { ...(p.unterschriften || {}) }; for (const r of Object.keys(U)) if (sigAlt(p, U[r])) delete U[r]; revF.unterschriften = U; }
  if (p.art === 'Inbetriebnahme' && !rev) { const PE = await import('./planeditor.js'); if (PE.planeVon(a.id).length) speichere('pruefung', p.id, { planstand: PE.planstandKopieren(a.id, `Inbetriebnahme ${de(p.datum)}`) }); }   // Planstand als nicht bearbeitbare Kopie für die Dokumentation
  const ck = p.ckab && (p.ckfest || AS.hatHaken(p)) && !F.ckBeiAufschaltung(p) ? (() => { const c = F.ckVon(p); return CL.festschreiben(p, c.vorgabe, c.tabAktiv ? c.tab.profil : null, { offen: c.offen }); })() : {};   // Haken aus der Zeit vor dem Vorgang „Aufschaltung“ (29.12.2026) bleiben als Nachweis im Protokoll
  speichere('pruefung', p.id, { ...AF.antwort(p, 'abgeschlossen', { von: S.benutzer.name, zeit: jetztIso() }), ...revF, ...uf, ...ck, ...(ae ? {} : nv), status: 'abgeschlossen', abgeschlossen: jetztIso(), neueMaengel: [...(inRev(p) ? p.neueMaengel || [] : da.filter(Boolean).map(m => m.id)), ...neu] });
  termineErledigen('vorgang', p.id);
  vorgangBeenden('pruefung', p.id);   // offenen Vor-Ort-Eintrag von heute schließen (Spec C)
  internerAuftragFertig(p.id);
  if (p.art === 'Meldertausch') speichere('pruefung', p.id, { protokoll: ibnHtml(hol(p.id)) });   // Meldertausch: Protokoll wie bisher (keine Dokumentart)
  if (p.auftrag && !rev) { const n = (await import('./auftragsbuch.js')).nachweiseAusBericht(p.auftrag, { anlage: a.id, tage: p.tage || [p.datum], nr: p.id }); if (n) toast(`${mehrzahl(n, 'Buchung', 'Buchungen')} des Auftrags als nachgewiesen gekennzeichnet.`); }
  const NP = ENT.neupruefungEmpfohlen(w, melderErg(p));
  toast(`${p.art} abgeschlossen.${NP.length ? ` Neuprüfung empfohlen: ${NP.slice(0, 6).join(', ')}${NP.length > 6 ? ' …' : ''}` : ''}`); UI.neuZeichnen();
};
function abgeschlossen(el, p, a) {
  el.innerHTML = `${revFassungen('pruefung', p)}${protokollNeuHinweis(p)}${ANF.verlaufZeile(p)}    ${WA.karte(p)}${WA.abbruchVerlauf(p)}${p.storno ? `<p class="hinweis">Storniert am ${de(p.storno.datum)} von ${esc(p.storno.von)}: ${esc(p.storno.grund)}</p>` : ''}${hol(p.auftrag || '') ? '' : zeitenFuer('pruefung', p.id, true)}<iframe class="protokoll" title="Protokoll" sandbox="allow-same-origin"></iframe>`;
  if (p.art === F.AENDERUNG && p.status === 'abgebrochen') { $('iframe.protokoll')?.remove(); return; }
  if (p.art === F.AENDERUNG) { const f = $('iframe.protokoll'); f?.insertAdjacentHTML('beforebegin', `<p class="mut" id="ae-fertig">Anlagenänderung abgeschlossen${p.abgeschlossen ? ' am ' + de(p.abgeschlossen) : ''}. Die Änderungen stehen in der Anlage; ein Protokoll gibt es dafür nicht.</p>`); f?.remove(); return; }
  if (p.protokoll || p.status !== 'abgeschlossen' || p.art !== 'Inbetriebnahme') { const f = $('iframe.protokoll'); if (f) f.srcdoc = p.protokoll || ibnHtml(p); }   // ältere IBN: altes Protokoll schreibgeschützt
  else protokollKarte(p);   // Lastenheft 16.12.2026 (2.6, E1): Protokoll ist das Dokument der IBN
  protokollNeuErzeugen('pruefung', p);    // nach einem zweiten Abschluss (P4.4)
}
/** Dokument „Inbetriebnahmeprotokoll“ einer IBN (neuester Stand). Zwei offline unabhängig angelegte Fassungen werden zu einer Reihe:
 *  die spätere wird R+1, die frühere bleibt mit ihren Unterschriften unter „Frühere Fassungen“ (Lastenheft 16.12.2026, 2.6). */
export function ibnProtokollVon(pid) {
  let L = liste('dokument', d => d.pruefung === pid && d.art === 'ibnprotokoll' && !d.geloescht);
  const W = L.filter(d => !d.vorgaenger && !d.reihe).sort(DST.nachZeit);
  for (let i = 1; i < W.length; i++) { const z = DST.zweiteFassung(W[i - 1], W[i]); if (z) speichere('dokument', z.haupt.id, z.felder); }
  if (W.length > 1) L = liste('dokument', d => d.pruefung === pid && d.art === 'ibnprotokoll' && !d.geloescht);
  return L.sort((x, y) => (+y.rev || 0) - (+x.rev || 0) || DST.nachZeit(y, x))[0] || null;
}
/** neues Inbetriebnahmeprotokoll aus den Daten der IBN anlegen → Kennung */
export async function ibnProtokollAnlegen(pid) {
  const M = await import('./dokumenteditor.js'), p = hol(pid), c = dokKontextVon(pid, { kopfVon: M.kopfVon });
  const d = M.dokAus('ibnprotokoll', hol(p.anlage), c.entwurf, p, c);
  return speichere('dokument', null, { anlage: p.anlage, pruefung: pid, ...d, zeit: jetztIso(), angelegt: Date.now(), von: S.benutzer.name });
}
/** 5.0: nach einem zweiten Abschluss neuer Stand des Inbetriebnahmeprotokolls aus den zusammengeführten Daten (Unterschriften bleiben am alten Stand) → Kennung */
export async function ibnProtokollNeuerStand(pid, { id = null, notiz = '' } = {}) {
  const alt = ibnProtokollVon(pid); if (!alt) return '';
  const M = await import('./dokumenteditor.js'), p = hol(pid), c = dokKontextVon(pid, { kopfVon: M.kopfVon });
  const d = M.dokAus('ibnprotokoll', hol(p.anlage), c.entwurf, p, c);
  return speichere('dokument', id, { ...DST.neuerStand(alt, { neuErzeugt: d, notiz, von: S.benutzer.name, datum: heute() }), zeit: jetztIso(), von: S.benutzer.name });
}
A.ibProtokollNeu = async () => { location.hash = (await import('./dokumenteditor.js')).dokLink(await ibnProtokollAnlegen(PID)); };
A.ibProtokollAuf = async () => { const d = ibnProtokollVon(PID); if (d) location.hash = (await import('./dokumenteditor.js')).dokLink(d.id); };
function protokollKarte(p) {
  const f = $('iframe.protokoll'), d = ibnProtokollVon(p.id); if (!f) return;
  const st = d ? (d.siegel?.h ? { versiegelt: 'fertig, noch ohne Unterschrift', teilweise: 'fertig, Unterschriften teilweise', vollstaendig: 'fertig und unterschrieben', ungueltig: 'Unterschrift ungültig' }[dokStand(d)] || 'fertig' : 'in Bearbeitung') : '';
  f.insertAdjacentHTML('beforebegin', `<div class="karte" id="ib-protokoll"><h3>Inbetriebnahmeprotokoll</h3>${d ? `<p><a href="#" data-a="ibProtokollAuf">${esc(d.titel || 'Inbetriebnahmeprotokoll')}</a>${d.rev ? ` <small class="mut">${esc(DST.revText(d.rev))}</small>` : ''} · <span class="mut">${esc(st)}</span></p>`
    : `<p class="hinweis">Noch kein Inbetriebnahmeprotokoll angefertigt.</p>${F.darf(1) ? '<div class="knopfreihe"><button class="b primaer" data-a="ibProtokollNeu">Inbetriebnahmeprotokoll anfertigen</button></div>' : ''}`}</div>`);
  f.remove();
}
/** Knöpfe einer abgeschlossenen bzw. abgebrochenen IBN (Kopf des Schritts) */
function abgeschlossenKnoepfe(p) { return `<button class="b${p.status === 'abgebrochen' ? '' : ' primaer'}" data-a="ibDruck"${protokollSperre(p)}>Drucken / PDF</button><button class="b" data-a="mailProtokoll" data-art="pruefung" data-id="${p.id}"${protokollSperre(p)}>Per E-Mail …</button>${revKnopf('pruefung', p)}${F.darf(2) && !p.storno && !p.importiert && p.status === 'abgeschlossen' ? '<button class="b gefahr" data-a="ibStorno">Stornieren</button>' : ''}`; }
/** Knöpfe der IBN im Phasenkopf des Auftrags (Spec 2026-12-11, B1) – für jeden Abschnitt gleich */
export function ibnKnoepfe(p) {
  if (!p) return '';
  PID = p.id;   // Aktionen des Kopfs gelten dieser IBN, auch in Abschnitten, die ibnAnsicht nicht zeichnet
  if (p.status !== 'laufend') return abgeschlossenKnoepfe(p);
  return `<button class="b" data-a="ibVorschau" data-id="${esc(p.id)}">Protokoll ansehen</button>${inRev(p) || F.anfrageGesperrt(p) ? '' : `<details class="mehr punkte"><summary title="Weitere Aktionen">⋯</summary><div class="mehr-liste">${AF.offen(p) ? '' : `<a href="#" data-a="ibSpaeter" data-id="${esc(p.id)}">Später fortsetzen</a>`}<a href="#" data-a="ibVerwerfen" data-id="${esc(p.id)}">${esc(p.art)} abbrechen …</a></div></details>`}`;
}
A.ibDruck = () => { const p = hol(PID); if (!protokollGesperrt(p)) pruefungDrucken(p, true); };
A.ibStorno = async () => {
  const g = await dialog(`${hol(PID).art} stornieren`, `<p>Das Protokoll bleibt erhalten, gilt aber nicht mehr. Angelegte Mängel bleiben und sollten geprüft werden.</p>${felder([['grund', 'Begründung', 'textlang', { pflicht: true }]])}`, { okText: 'Stornieren', gefahr: true, beiOk: d => { pflicht(d); return lesen(d).grund; } });
  if (g) { speichere('pruefung', PID, { storno: { grund: g, datum: heute(), von: S.benutzer.name } }); UI.neuZeichnen(); }
};
