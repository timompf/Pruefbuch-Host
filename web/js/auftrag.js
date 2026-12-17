// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3): Reiter Übersicht · Termine · Pläne · je Phase ein Reiter · Gesamt.
// Route #/auftrag/<id>/<reiter>[/<abschnitt>]. Die Phasenreiter binden die bisherigen Vorgangsseiten (Einsatz, IBN, Prüfung) als Abschnitte ein.
import * as ABL from './auftragablage.js';
import { A, $, esc, de, heute, komma } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as BU from './buchung.js';
import * as PH from './phasen.js';
import * as KT from './kontakte.js';
import { kontaktFunktion } from './stamm.js';
// statisch geladen: der Auftrag zeichnet in einem Zug (kein Zwischenstand nach dem Speichern)
import * as AB from './auftragsbuch.js';
import * as TE from './termine.js';
import * as PE from './planeditor.js';
import * as PT from './phasenteile.js';
import * as ES from './einsatz.js';
import * as IB from './ibn.js';
import * as PR from './pruefung.js';
import { voKnopf, zeitenFuer } from './vorortui.js';

/** Vorgänge des Auftrags als Phasen (Einsätze und Prüfungen) */
export function phasenVon(auftragId) {
  const V = [...liste('einsatz', e => e.auftrag === auftragId).map(e => ({ ...e, quelle: 'einsatz' })), ...liste('pruefung', p => p.auftrag === auftragId).map(p => ({ ...p, quelle: 'pruefung' }))];
  return PH.phasenDesAuftrags(auftragId, V);
}
const STATUS = s => s === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : s === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke gelb">offen</span>';   // wie in den Vorgangslisten (gelb = offen)

/** Statuspunkt einer Phase: ● abgeschlossen (grün), ◐ offen (blau), ○ ohne Datum (grau) */
const punkt = p => !p ? '' : p.status === 'abgeschlossen' ? 'phst gruen' : !p.datum || p.status === 'abgebrochen' ? 'phst grau' : 'phst blau';   // Statuspunkt als ::before (kein Text im Link)
let LAUF = 0;   // jüngster Aufbau: ein älterer, noch ladender Aufbau zeichnet nicht mehr (die eingebetteten Seiten suchen ihre Elemente im ganzen Dokument)
const aktuell = n => n === LAUF;
export async function auftragSeite(el, id, reiter, abschnitt, eigen = null) {   // eigen: Plan, Blockschaltbild oder Dokument im Rahmen des Auftrags (Liste 13.12.2026)
  const lauf = ++LAUF, au = hol(id);
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const r = PH.auftragRoute(id, reiter, abschnitt), P = phasenVon(id);
  const ph = r.vorgang ? P.find(x => x.id === r.vorgang) : null;
  if (r.vorgang && !ph) { location.replace(`#/auftrag/${id}`); return; }
  const L = [['uebersicht', 'Übersicht'], ['termine', 'Termine'], ['plaene', 'Pläne'], ...P.map(p => ['phase-' + p.id, PH.reiterName(p)]), ['gesamt', 'Gesamt']];
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag ${esc(au.nummer || '')}</p>
    <div class="titelzeile"><h1>Auftrag ${esc(au.nummer || '')} <small class="mut">${esc(au.titel || '')}</small></h1><div class="knopfreihe">${F.auftragFertig(au) ? '' : ph ? voKnopf(ph.quelle, ph.id) : voKnopf('auftrag', id)}</div></div>
    <div class="seitenlayout auftragsseite"><nav class="seitenmenue" id="au-reiter" aria-label="Reiter des Auftrags">${L.map(([k, n]) => `${k === 'phase-' + (P[0]?.id) ? '<span class="menuegruppe">Phasen</span>' : ''}<a href="#/auftrag/${esc(id)}/${k}" data-reiter="${esc(k)}" class="${k === r.reiter ? 'aktiv' : ''} ${k.startsWith('phase-') ? punkt(P.find(x => 'phase-' + x.id === k)) : ''}">${esc(n)}</a>`).join('')}</nav>
    <section class="inhalt" id="au-inhalt"></section></div>`;
  const c = $('#au-inhalt');
  if (eigen) return eigen(c, au);
  if (ph) return phaseZeichnen(c, au, ph, r.abschnitt, lauf);
  if (r.reiter === 'uebersicht') { uebersicht(c, au, P, AB); return; }
  if (r.reiter === 'termine') { TE.termineZeichnen(c, au, P); return; }
  if (r.reiter === 'plaene') { planeZeichnen(c, au, PE); return; }
  if (r.reiter === 'gesamt') { c.innerHTML = '<h2>Gesamt</h2><p class="mut">Alles über alle Phasen; Buchungen, Lieferscheine und Dokumente lassen sich hier auch ohne Phase erfassen.</p><div id="au-buch"></div>'; AB.auftragBuch($('#au-buch'), id); PT.aufgabenListe(c, au, null, F.darf(1)); return; }
}

/** Phasenreiter (Spec 2026-12-11, B1/B2): kompakter Kopf mit den Knöpfen des Vorgangs, eine Abschnittsleiste mit „Mehr“, Abschnitt */
async function phaseZeichnen(c, au, ph, abschnitt, lauf) {
  const z = PH.abschnittZiel(ph.art, abschnitt), basis = `#/auftrag/${au.id}/phase-${ph.id}`, a = hol(ph.anlage), T = PH.teilen(ph.art);
  if (ph.art === 'ibn' && !hol(ph.id)?.ckab) { T.haupt = T.haupt.filter(x => x !== 'checkliste'); T.mehr = T.mehr.filter(x => x !== 'checkliste'); }   // alte IBN: Punkte stehen in den Prüfpunkten
  const k = F.vertragskundeVon(a) || F.auftragskundeVon(au), ob = a?.objekt ? hol(a.objekt) : null;
  const tab = ['ibn', 'unterweisung', 'uebergabe'].includes(ph.art) ? F.tabVon(hol(ph.id)) : null;
  const link = x => `<a href="${basis}/${x}" data-abschnitt="${x}" class="${x === z.aktiv ? 'aktiv' : ''}">${esc(PH.ABSCHNITT_NAMEN[x])}</a>`;
  c.innerHTML = `<div class="phasenkopf karte"><div class="pk-zeile"><h2>${esc(PH.reiterName(ph))}${ph.titel ? ` <small class="mut">${esc(ph.titel)}</small>` : ''}</h2>${STATUS(ph.status)}
      <span class="mut">${de(ph.datum)}${a ? ' · ' + esc(F.anlageTitel(a, true)) : ''}</span><div class="knopfreihe" id="ph-knoepfe"></div></div>
      <div class="pk-zeile mut klein">${esc([k?.name, ob?.name].filter(Boolean).join(' › '))}${ph.techniker ? ' · ' + esc([].concat(ph.techniker).join(', ')) : ''}
      ${tab ? `<span class="pk-tab">TAB: <a href="${basis}/checkliste">${esc(tab.profil.id === 'keine' ? 'keine gewählt' : tab.profil.name)}</a></span>` : ''}</div></div>
    <nav class="unterreiter" id="ph-abschnitte"><div class="ph-leiste">${T.haupt.map(link).join('')}${T.mehr.includes(z.aktiv) ? link(z.aktiv) : ''}</div>
      ${T.mehr.length ? `<details class="mehr"><summary>Mehr ▾</summary><div class="mehr-liste">${T.mehr.filter(x => x !== z.aktiv).map(link).join('')}</div></details>` : ''}</nav>
    <div class="phase-inhalt" id="ph-inhalt"></div>`;
  const d = $('#ph-inhalt'), v = hol(ph.id), kn = $('#ph-knoepfe');   // Knöpfe des Vorgangs im Kopf, in jedem Abschnitt gleich (B1)
  if (kn && ph.quelle === 'pruefung' && v) kn.innerHTML = F.ibnArt(v.art) ? IB.ibnKnoepfe(v) : v.status === 'laufend' ? PR.pruefungKnoepfe(v, true) : PR.abgeschlossenKnoepfe(v);
  if (z.ziel === 'vorgang') { vorgangZeichnen(d, ph, z.schritt, lauf); return ueberschriften(d); }
  if (!await PT.zeichnen(d, au, ph, z.abschnitt)) d.innerHTML = `<h3>${esc(PH.ABSCHNITT_NAMEN[z.abschnitt])}</h3><p class="leer">Dieser Abschnitt folgt.</p>`;
}
// „Mehr“ schließen: siehe leiste.js

/** Eingebettete Seite: ihre Seitenüberschrift wird Abschnittsüberschrift (eine h1 je Seite: der Auftrag) */
const ueberschriften = d => d.querySelectorAll('h1').forEach(h => { const n = document.createElement('h3'); n.className = 'vorgangstitel'; n.innerHTML = h.innerHTML; h.replaceWith(n); });
/** Bisherige Vorgangsseite als Abschnitt; deren Schrittlinks (#/ibn/…, #/pruefung/…) leitet app.js in den Phasenreiter um */
function vorgangZeichnen(d, ph, schritt, lauf) {
  if (ph.quelle === 'einsatz') { d.classList.add('ph-einsatz'); ES.einsatzAnsicht(d, ph.id); return; }   // ph-einsatz: Titel und Auftragszeile stehen schon im Kopf (app.css)
  const p = hol(ph.id);
  if (F.ibnArt(p.art)) {
    const m = IB;
    if (schritt === '__punkte') { const a = hol(p.anlage), L = a ? m.reiter(p, a) : []; schritt = (L.find(x => x[2] === 'Prüfpunkte') || [])[0] || 'kopf'; }
    return m.ibnAnsicht(d, ph.id, schritt, { eingebettet: true });
  }
  PR.pruefungAnsicht(d, ph.id, schritt, { eingebettet: true });
}

const leer = v => (v === undefined || v === null || String(v).trim() === '') ? '–' : esc(v);
/** Kennzahlen des Auftrags (B1) aus den lokalen Daten */
export function kennzahlenVon(au, P = phasenVon(au.id)) {
  return PH.kennzahlen({ auftragId: au.id, phasenIds: P.map(p => p.id), buchungen: liste('buchung', () => true), aufgaben: liste('aufgabe', () => true),
    dokumente: liste('dokument', () => true), maengel: liste('mangel', () => true), heute: heute(), offen: F.istOffen });
}
/** Reiter Übersicht (nur lesen): Stammdaten des Auftrags, Kennzahlen, Phasen, nächste Termine; Änderungen über „Bearbeiten“ */
function uebersicht(c, au, P, AB) {
  const ed = F.darf(1), k = F.auftragskundeVon(au), AN = F.auftragAnlagen(au).map(hol).filter(Boolean);
  const OB = [...new Set(AN.map(a => a.objekt).filter(Boolean))].map(hol).filter(Boolean), K = kennzahlenVon(au, P), h = heute();
  const T = liste('termin', t => t.auftrag === au.id && !t.erledigt && (t.datum || '') >= h).sort((x, y) => String(x.datum).localeCompare(String(y.datum)));
  const AU = liste('aufgabe', x => x.auftrag === au.id && !x.erledigt), ANI = F.auftragAnlagen(au), mitAnlage = ANI.length > 1 || P.some(p => p.anlage && !ANI.includes(p.anlage));
  const kontakte = (Array.isArray(au.kontakte) ? au.kontakte : []).map(x => `<li>${esc(x.name)}${kontaktFunktion(x) ? ` <small class="mut">(${esc(kontaktFunktion(x))})</small>` : ''}${KT.kontaktDaten(x).map(d => ` · <a href="${/mail/i.test(d.art) ? 'mailto:' : 'tel:'}${esc(String(d.wert).replace(/\s/g, ''))}">${esc(d.wert)}</a>`).join('')}</li>`).join('');
  c.innerHTML = `<div class="titelzeile"><h2>Übersicht</h2>${ed ? `<button class="b" data-a="auftragBearb" data-id="${esc(au.id)}">Bearbeiten</button>` : ''}</div>
    <dl class="daten" id="au-daten"><dt>Kunde</dt><dd>${k ? `<a href="#/kunde/${esc(k.id)}">${esc(k.name)}</a>${k.nr ? ` <small class="mut">Nr. ${esc(k.nr)}</small>` : ''}<br><small>${esc([k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small>` : '–'}</dd>
      <dt>Objekt</dt><dd>${OB.length ? OB.map(o => `<a href="#/objekt/${esc(o.id)}">${esc(o.name)}</a>`).join(', ') : '–'}</dd>
      <dt>Anlagen</dt><dd>${AN.length ? AN.map(a => `<a href="#/anlage/${esc(a.id)}">${esc(F.anlageTitel(a))}</a>`).join('<br>') : '–'}</dd>
      <dt>Ansprechpartner</dt><dd>${kontakte ? `<ul class="schlicht">${kontakte}</ul>` : leer(au.ansprechpartner)}</dd>
      <dt>Datum</dt><dd>${au.datum ? de(au.datum) : '–'}</dd>${(() => { const q = { kunde: F.auftragskundeVon(au), auftrag: au, objekt: F.objektVon(hol(F.auftragAnlagen(au)[0])) }, z = BU.fahrzoneFuer(q), k = BU.fahrzoneQuelle(q); return `<dt>Fahrzone</dt><dd id="au-fahrzone">${z ? `${esc(z)} <small class="mut">(${{ auftrag: 'im Auftrag überschrieben', objekt: 'aus Objekt', kunde: 'aus Kunde' }[k] || ''})</small>` : '–'}</dd>`; })()}<dt>Techniker</dt><dd>${leer(au.techniker)}</dd><dt>Status</dt><dd>${leer(au.status)}</dd>${(au.prioritaet === 'Hoch' || au.prioritaet === 'Mittel') || au.frist ? `<dt>Priorität</dt><dd>${au.prioritaet === 'Hoch' || au.prioritaet === 'Mittel' ? `<span class="marke ${au.prioritaet === 'Hoch' ? 'rot' : 'gelb'}">Priorität ${esc(au.prioritaet)}</span>` : ''}${(au.prioritaet === 'Hoch' || au.prioritaet === 'Mittel') && au.frist ? ' · ' : ''}${au.frist ? `Frist ${de(au.frist)}` : ''}</dd>` : ''}<dt>Fahrzone</dt><dd>${leer(au.zone || k?.fz)}</dd><dt>Dokumentation</dt><dd>${ABL.ablageZeile(au, ed)}</dd></dl>
    ${PT.kennzahlZeile('au-kennzahlen', [['stunden', komma(K.stunden, 2), 'h', 'h', `#/auftrag/${au.id}/gesamt`], ['material', K.positionen, 'Material', 'Material', `#/auftrag/${au.id}/gesamt`], ['nachweis', K.offeneNachweise, 'noch nachzuweisen', 'noch nachzuweisen', `#/auftrag/${au.id}/gesamt`],
      ['aufgaben', K.aufgabenOffen, 'Aufgabe offen', 'Aufgaben offen', `#/auftrag/${au.id}/gesamt`], ...(K.aufgabenUeberfaellig ? [['ueberfaellig', K.aufgabenUeberfaellig, 'überfällig', 'überfällig', `#/auftrag/${au.id}/gesamt`, true]] : []), ['dokumente', K.dokumente, 'Dokument', 'Dokumente', `#/auftrag/${au.id}/gesamt`], ['maengel', K.maengelOffen, 'Mangel offen', 'Mängel offen', `#/auftrag/${au.id}/gesamt`, true]])}
    ${zeitenFuer('auftrag', au.id)}
    <div class="karte" id="au-phasen"><div class="titelzeile"><h3>Phasen <small class="mut">${P.length}</small></h3>${ed ? '<button class="b primaer klein" data-a="auVorgang" title="Vorgang an einer Anlage des Auftrags anlegen (Inbetriebnahme, Montage, Unterweisung …)">＋ Phase</button>' : ''}</div>
      ${P.length ? `<table class="liste eng k-phasen"><thead><tr><th>Phase</th><th>Datum</th>${mitAnlage ? '<th>Anlage</th>' : ''}<th>Status</th><th>Nächster Termin</th><th>Offene Aufgaben</th></tr></thead><tbody>${P.map(p => { const t = T.find(x => x.vorgang === p.id), n = AU.filter(x => x.vorgang === p.id).length, an = hol(p.anlage);
        return `<tr data-anlage="${esc(p.anlage)}"><td><a href="#/auftrag/${esc(au.id)}/phase-${esc(p.id)}" data-vg="${esc(p.id)}">${esc(PH.reiterName(p))}</a>${p.titel ? ` <small class="mut">${esc(p.titel)}</small>` : ''}</td><td>${p.datum ? de(p.datum) : '–'}</td>${mitAnlage ? `<td>${an ? esc(F.anlageTitel(an, true)) : '–'}</td>` : ''}<td>${STATUS(p.status)}</td><td class="${t ? '' : 'leerwert'}">${t ? de(t.datum) + (t.zeit ? ' ' + esc(t.zeit) : '') : '–'}</td><td class="${n ? '' : 'leerwert'}">${n || '–'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="leer">Noch keine Phase. Eine Phase ist ein Vorgang an einer Anlage des Auftrags – z. B. Montage, Inbetriebnahme oder Unterweisung.</p>'}</div>
    <div class="karte" id="au-naechste"><h3>Nächste Termine</h3>${T.length ? `<ul class="schlicht">${T.slice(0, 5).map(t => `<li>${de(t.datum)}${t.zeit ? ' ' + esc(t.zeit) : ''} · ${esc(t.art || '')}</li>`).join('')}</ul>` : '<p class="leer">Keine anstehenden Termine.</p>'}</div>`;
  AB.auftragKarten(c, au.id);
}

/** Reiter Pläne (B8): Pläne der Objekte und Anlagen des Auftrags; Hochladen ordnet dem Objekt zu */
function planeZeichnen(c, au, PE) {
  const L = PE.planeDesAuftrags(au), ed = F.darf(1);
  c.innerHTML = `<div class="titelzeile"><h2>Pläne <small class="mut">${L.length}</small></h2>${ed ? `<button class="b primaer klein" data-a="plNeu" data-auftrag="${esc(au.id)}" data-aid="${esc(F.auftragAnlagen(au)[0] || '')}">＋ Plan hochladen</button>` : ''}</div>
    <p class="mut">Pläne gehören zum Objekt und gelten für alle seine Anlagen. Ebenen lassen sich je Plan frei anlegen; in einer Phase öffnet der Plan mit den Ebenen dieser Phase.</p>
    ${L.length ? `<ul class="planliste" id="au-plaene">${L.map(p => `<li><a href="#/plan/${esc(p.id)}?zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/plaene')}" data-plan="${esc(p.id)}">${esc(p.name)}</a> <small class="mut">${p.objekt && hol(p.objekt) ? esc(hol(p.objekt).name) : esc(hol(p.anlage) ? F.anlageTitel(hol(p.anlage), true) : '')} · ${(p.seiten || []).length} ${(p.seiten || []).length === 1 ? 'Seite' : 'Seiten'} · ${PE.markerVon(p.id).length} Marker</small></li>`).join('')}</ul>` : '<p class="leer">Noch keine Pläne.</p>'}`;
}
