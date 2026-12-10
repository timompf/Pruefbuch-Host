// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3): Reiter Übersicht · Termine · Pläne · je Phase ein Reiter · Gesamt.
// Route #/auftrag/<id>/<reiter>[/<abschnitt>]. Die Phasenreiter binden die bisherigen Vorgangsseiten (Einsatz, IBN, Prüfung) als Abschnitte ein.
import { $, esc, de, heute, komma } from './kern.js';
import { hol, liste } from './speicher.js';
import * as F from './fach.js';
import * as PH from './phasen.js';
import * as KT from './kontakte.js';
import { kontaktFunktion } from './stamm.js';

/** Vorgänge des Auftrags als Phasen (Einsätze und Prüfungen) */
export function phasenVon(auftragId) {
  const V = [...liste('einsatz', e => e.auftrag === auftragId).map(e => ({ ...e, quelle: 'einsatz' })), ...liste('pruefung', p => p.auftrag === auftragId).map(p => ({ ...p, quelle: 'pruefung' }))];
  return PH.phasenDesAuftrags(auftragId, V);
}
const STATUS = s => s === 'abgeschlossen' ? '<span class="marke gruen">abgeschlossen</span>' : s === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : '<span class="marke blau">offen</span>';

let LAUF = 0;   // jüngster Aufbau: ein älterer, noch ladender Aufbau zeichnet nicht mehr (die eingebetteten Seiten suchen ihre Elemente im ganzen Dokument)
const aktuell = n => n === LAUF;
export async function auftragSeite(el, id, reiter, abschnitt) {
  const lauf = ++LAUF, au = hol(id);
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const r = PH.auftragRoute(id, reiter, abschnitt), P = phasenVon(id);
  const ph = r.vorgang ? P.find(x => x.id === r.vorgang) : null;
  if (r.vorgang && !ph) { location.replace(`#/auftrag/${id}`); return; }
  const L = [['uebersicht', 'Übersicht'], ['termine', 'Termine'], ['plaene', 'Pläne'], ...P.map(p => ['phase-' + p.id, PH.reiterName(p)]), ['gesamt', 'Gesamt']];
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag ${esc(au.nummer || '')}</p>
    <div class="titelzeile"><h1>Auftrag ${esc(au.nummer || '')} <small class="mut">${esc(au.titel || '')}</small></h1></div>
    <div class="seitenlayout auftragsseite"><nav class="seitenmenue" id="au-reiter" aria-label="Reiter des Auftrags">${L.map(([k, n]) => `<a href="#/auftrag/${esc(id)}/${k}" data-reiter="${esc(k)}" class="${k === r.reiter ? 'aktiv' : ''}">${esc(n)}</a>`).join('')}</nav>
    <section class="inhalt" id="au-inhalt"></section></div>`;
  const c = $('#au-inhalt');
  if (ph) return phaseZeichnen(c, au, ph, r.abschnitt, lauf);
  if (r.reiter === 'uebersicht') { const m = await import('./auftragsbuch.js'); if (aktuell(lauf)) uebersicht(c, au, P, m); return; }
  if (r.reiter === 'termine') { const m = await import('./termine.js'); if (aktuell(lauf)) m.termineZeichnen(c, au, P); return; }
  if (r.reiter === 'plaene') { const m = await import('./planeditor.js'); if (aktuell(lauf)) planeZeichnen(c, au, m); return; }
  if (r.reiter === 'gesamt') { const m = await import('./auftragsbuch.js'); if (!aktuell(lauf)) return; c.innerHTML = '<h2>Gesamt</h2><p class="mut">Alles über alle Phasen; Buchungen, Lieferscheine und Dokumente lassen sich hier auch ohne Phase erfassen.</p><div id="au-buch"></div>'; m.auftragBuch($('#au-buch'), id); (await import('./phasenteile.js')).aufgabenListe(c, au, null, F.darf(1)); return; }
}

/** Phasenreiter: Phasenkopf (Art, Titel, Datum, Techniker, Status – keine Auftragsdaten), Abschnittsleiste, Abschnitt */
async function phaseZeichnen(c, au, ph, abschnitt, lauf) {
  const z = PH.abschnittZiel(ph.art, abschnitt), basis = `#/auftrag/${au.id}/phase-${ph.id}`, a = hol(ph.anlage);
  c.innerHTML = `<div class="phasenkopf"><h2>${esc(PH.reiterName(ph))} <small class="mut">${esc(ph.titel)}</small></h2>
      <p class="mut">${de(ph.datum)}${ph.techniker ? ' · ' + esc([].concat(ph.techniker).join(', ')) : ''}${a ? ' · ' + esc(F.anlageTitel(a)) : ''} · ${STATUS(ph.status)}</p></div>
    <nav class="unterreiter" id="ph-abschnitte">${PH.ABSCHNITTE[ph.art].map(k => `<a href="${basis}/${k}" data-abschnitt="${k}" class="${k === z.aktiv ? 'aktiv' : ''}">${esc(PH.ABSCHNITT_NAMEN[k])}</a>`).join('')}</nav>
    <div class="phase-inhalt" id="ph-inhalt"></div>`;
  const d = $('#ph-inhalt');
  if (z.ziel === 'vorgang') { await vorgangZeichnen(d, ph, z.schritt, lauf); return ueberschriften(d); }
  const m = await import('./phasenteile.js'); if (!aktuell(lauf)) return;
  if (!await m.zeichnen(d, au, ph, z.abschnitt)) d.innerHTML = `<h3>${esc(PH.ABSCHNITT_NAMEN[z.abschnitt])}</h3><p class="leer">Dieser Abschnitt folgt.</p>`;
}

/** Eingebettete Seite: ihre Seitenüberschrift wird Abschnittsüberschrift (eine h1 je Seite: der Auftrag) */
const ueberschriften = d => d.querySelectorAll('h1').forEach(h => { const n = document.createElement('h3'); n.className = 'vorgangstitel'; n.innerHTML = h.innerHTML; h.replaceWith(n); });
/** Bisherige Vorgangsseite als Abschnitt; deren Schrittlinks (#/ibn/…, #/pruefung/…) leitet app.js in den Phasenreiter um */
async function vorgangZeichnen(d, ph, schritt, lauf) {
  if (ph.quelle === 'einsatz') { const m = await import('./einsatz.js'); if (aktuell(lauf)) m.einsatzAnsicht(d, ph.id); return; }
  const p = hol(ph.id);
  if (F.ibnArt(p.art)) {
    const m = await import('./ibn.js'); if (!aktuell(lauf)) return;
    if (schritt === '__punkte') { const a = hol(p.anlage), L = a ? m.reiter(p, a) : []; schritt = (L.find(x => x[2] === 'Prüfpunkte') || [])[0] || 'kopf'; }
    return m.ibnAnsicht(d, ph.id, schritt);
  }
  const m = await import('./pruefung.js'); if (aktuell(lauf)) m.pruefungAnsicht(d, ph.id, schritt);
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
  const AU = liste('aufgabe', x => x.auftrag === au.id && !x.erledigt);
  const kontakte = (Array.isArray(au.kontakte) ? au.kontakte : []).map(x => `<li>${esc(x.name)}${kontaktFunktion(x) ? ` <small class="mut">(${esc(kontaktFunktion(x))})</small>` : ''}${KT.kontaktDaten(x).map(d => ` · <a href="${/mail/i.test(d.art) ? 'mailto:' : 'tel:'}${esc(String(d.wert).replace(/\s/g, ''))}">${esc(d.wert)}</a>`).join('')}</li>`).join('');
  c.innerHTML = `<div class="titelzeile"><h2>Übersicht</h2>${ed ? `<button class="b" data-a="auftragBearb" data-id="${esc(au.id)}">Bearbeiten</button>` : ''}</div>
    <dl class="daten" id="au-daten"><dt>Kunde</dt><dd>${k ? `<a href="#/kunde/${esc(k.id)}">${esc(k.name)}</a>${k.nr ? ` <small class="mut">Nr. ${esc(k.nr)}</small>` : ''}<br><small>${esc([k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small>` : '–'}</dd>
      <dt>Objekt</dt><dd>${OB.length ? OB.map(o => `<a href="#/objekt/${esc(o.id)}">${esc(o.name)}</a>`).join(', ') : '–'}</dd>
      <dt>Anlagen</dt><dd>${AN.length ? AN.map(a => `<a href="#/anlage/${esc(a.id)}">${esc(F.anlageTitel(a))}</a>`).join('<br>') : '–'}</dd>
      <dt>Ansprechpartner</dt><dd>${kontakte ? `<ul class="schlicht">${kontakte}</ul>` : leer(au.ansprechpartner)}</dd>
      <dt>Nummer</dt><dd>${leer(au.nummer)}</dd><dt>Titel</dt><dd>${leer(au.titel)}</dd><dt>Datum</dt><dd>${au.datum ? de(au.datum) : '–'}</dd>
      <dt>Techniker</dt><dd>${leer(au.techniker)}</dd><dt>Status</dt><dd>${leer(au.status)}</dd><dt>Fahrzone</dt><dd>${leer(au.zone || k?.fz)}</dd></dl>
    <div class="kacheln" id="au-kennzahlen">${[['Stunden', komma(K.stunden, 2)], ['Materialbuchungen', K.positionen], ['Noch nachzuweisen', K.offeneNachweise], ['Aufgaben offen', K.aufgabenOffen], ['davon überfällig', K.aufgabenUeberfaellig], ['Dokumente', K.dokumente], ['Mängel offen', K.maengelOffen]]
      .map(([n, w]) => `<div class="kachel"><b>${esc(w)}</b><span>${esc(n)}</span></div>`).join('')}</div>
    <div class="karte" id="au-phasen"><div class="titelzeile"><h3>Phasen <small class="mut">${P.length}</small></h3>${ed ? '<button class="b primaer klein" data-a="auVorgang">＋ Phase</button>' : ''}</div>
      ${P.length ? `<table class="liste eng"><thead><tr><th>Phase</th><th>Status</th><th>Nächster Termin</th><th>Offene Aufgaben</th></tr></thead><tbody>${P.map(p => { const t = T.find(x => x.vorgang === p.id);
        return `<tr><td><a href="#/auftrag/${esc(au.id)}/phase-${esc(p.id)}">${esc(PH.reiterName(p))}</a>${p.titel ? ` <small class="mut">${esc(p.titel)}</small>` : ''}</td><td>${STATUS(p.status)}</td><td>${t ? de(t.datum) + (t.zeit ? ' ' + esc(t.zeit) : '') : '–'}</td><td>${AU.filter(x => x.vorgang === p.id).length || '–'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="leer">Noch keine Phase.</p>'}</div>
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
