// BMA Servicebuch – Wartung / Inspektion: Kopfdaten (mit Ab- und Anmeldung der ÜE), offene Mängel, Prüfpunkte, Melderprüfung
// (Melder-Matrix, Mithören der Schnittstelle, Import geprüfter Melder, Ereignisabgleich), Netzteile, Steuergruppen, Geräte, Abschluss
import { folgenHtml, zeilenListe } from './folgen.js';
import { A, UI, nurLesen, $, $$, esc, escz, zeilenFeld, de, heute, jetztIso, uid, dialog, frage, felder, lesen, pflicht, toast, sortDe, quartalVon, mehrzahl, komma, zahl, sha256, bereiche, unterschriftFeld, combobox, bestaetigen } from './kern.js';
import { inZukunft, mangelWiderspruch } from './angaben.js';
import * as PERG from './pruefergebnis.js';
import * as RF from './reihenfolge.js';
import { vorgangAuftragSichern } from './vorgangauftrag.js';
import * as AR from './arbeiten.js';
import { S, hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as NU from './notizenui.js';
import { sigHtml, hatSig, sigBinden } from './signatur.js';
import * as ENT from './entwurf.js';
import { mangelDialog } from './anlage.js';
import { pruefungDrucken, pruefungHtml, pruefungTeile } from './protokoll.js';
import * as DST from './dokstand.js';
import { dokStand } from './signatur.js';
import { mithoerenPanel, mithoerenAktiv } from './mitlesen.js';
import { ereignisImportDialog } from './importe.js';
import { artikelZuPunkt, anleitungLink } from './wiki.js';
import { plausWartung, plausNetz, plausHtml, plausStand, sidVon } from './plaus.js';
import * as MP from './melderpruefung.js';
import { reihenfolgeKarte } from './reihenfolgeliste.js';
import * as MX from './meldermatrix.js';
import * as SA from './steuerarten.js';
import * as SMX from './steuermatrix.js';
import { inRev, revZeile, revKnopf, revFassungen, revSigFehlt, revAbschlussFelder, sigAlt, revName, revNr, protokollNeuHinweis, protokollSperre, protokollGesperrt, protokollNeuErzeugen } from './revision.js';
import { zeitenFuer, startenBeimAnlegen, vorgangBeenden, vorgangAlleBeenden, internerAuftragFertig, termineZeile, termineErledigen } from './vorortui.js';

import { abschnittWahl, wahlGetroffen, wahlFokus, wahlNachfuehren, leisteNachfuehren } from './auftragsnav.js';

let PID = '';
const ART = () => F.listen().art;

/** Ergebnisse der Melder (je Gruppe ein Feld m_<MG>, damit zwei Geräte an verschiedenen Gruppen ohne Konflikt arbeiten) */
export function melderErg(p) { const o = {}; for (const [k, v] of Object.entries(p)) if (k.startsWith('m_') && v) for (const [nr, e] of Object.entries(v)) o[`${k.slice(2)}/${nr}`] = e; return o; }

/** Melder einer Prüfung (seit 1.7.0): bei Inbetriebnahme und Meldertausch nur der Prüfumfang des Entwurfs, sonst alle Melder der Anlage */
export function melderListe(p, a) {
  if (p.art === 'Inbetriebnahme' || p.art === 'Meldertausch') return ENT.melderDesEntwurfs(ENT.entwurfMitBestand(p, a.gruppen)).filter(m => m.status === 'neu' || m.status === 'umbau' || m.status === 'getauscht').map(m => ({ key: m.key, mg: m.mg, nr: m.nr, status: m.status, art: m.art, ort: m.ort }));
  return F.melderVon(a).map(m => ({ key: m.key, mg: m.mg, nr: m.nr, status: 'bestand', art: m.art, ort: m.ort }));
}
export function schritte(p, a) {
  const t = F.typInfo(a.typ), l = [['kopf', 'Kopfdaten'], ['maengel', 'Offene Mängel'], ['punkte', 'Prüfpunkte']];
  if (t.melder) l.push(['melder', 'Melderprüfung']);
  if (t.netz && F.notstromDa(a)) l.push(['netz', 'Netzteile und Akkus']);
  if (t.steuer) l.push(['steuer', 'Steuergruppen']);
  if ((a.bereiche || []).length && p.art !== 'Inbetriebnahme') l.push(['bau', 'Bauliche Änderungen']);
  if (t.seiten.some(s => s.pruefen)) l.push(['geraete', t.geraeteTitel || 'Geräte']);
  l.push(['abschluss', 'Abschluss']);
  return l;
}

// ---------------------------------------------------------------- Start
export async function pruefungStarten(aid, art) {
  const a = hol(aid);
  const laeuft = F.laufende().find(p => p.anlage === aid);
  if (laeuft) { toast('Für diese Anlage läuft schon eine Prüfung – sie wird geöffnet.'); location.hash = `#/${F.ibnArt(laeuft.art) ? 'ibn' : 'pruefung'}/${laeuft.id}`; return; }
  const arten = ART().filter(x => F.startAuswahl(F.PRUEF_TAET[x] || 'wartung', a).ok);      // Startrecht (23.12.2026)
  if (art === 'Inbetriebnahme') return (await import('./ibn.js')).ibnStarten(aid);
  if (art === 'Meldertausch') return (await import('./ibn.js')).meldertauschStarten(aid);
  if (!arten.length) { toast(F.startText('wartung', a), 'fehler'); return; }
  const nurAuftrag = arten.map(x => F.startAuswahl(F.PRUEF_TAET[x] || 'wartung', a)).find(x => x.pflicht);      // nur zugewiesen: die Prüfung gehört in den zugewiesenen Auftrag
  const jj = new Date().getFullYear(), qj = quartalVon(heute());
  const termin = F.terminTeile({ anlage: aid, pruefung: true }).filter(t => !t.erledigt && +t.jahr === jj).sort((x, y) => Math.abs(x.quartal - qj) - Math.abs(y.quartal - qj))[0];
  const w = { art: arten.includes('Wartung') ? 'Wartung' : arten[0], jahr: String(jj), quartal: String(termin?.quartal || qj), datum: heute(), techniker: S.benutzer.name };
  const ok = await dialog('Prüfung starten', `${anleitungLink('bedienung-wartung')}<p class="mut">${esc(F.anlageTitel(a))}</p><div class="raster">${felder([['art', 'Art', 'wahl', { werte: arten, pflicht: true }],
    ['jahr', 'Vertragsjahr', 'wahl', { werte: [jj - 1, jj, jj + 1].map(String), pflicht: true }], ['quartal', 'Quartal dieser Arbeit', 'wahl', { werte: ['1', '2', '3', '4'], pflicht: true }],
    ['datum', 'Wartungstag', 'datum', { pflicht: true }], ['techniker', 'Techniker (Vor- und Nachname)', 'liste', { werte: F.techniker, pflicht: true }],
    ...(nurAuftrag ? [['auftrag', 'Auftrag', 'wahl', { pflicht: true, werte: nurAuftrag.AU.map(x => [x.id, `${x.nummer || ''} · ${x.titel || ''}`]) }]] : [])], { ...w, auftrag: nurAuftrag?.AU.length === 1 ? nurAuftrag.AU[0].id : '' })}</div>
    ${termin ? `<p class="mut">Geplanter Termin: Q${termin.quartal}/${termin.jahr} ${de(termin.datum)}</p>` : ''}`, {
    okText: 'Starten', beiOk: d => {
      pflicht(d); const x = lesen(d);
      if (F.laufende().some(p => p.anlage === aid)) throw new Error('Für diese Anlage läuft schon eine Prüfung.');
      if (!F.darfStarten(F.PRUEF_TAET[x.art] || 'wartung', a, x.auftrag)) throw new Error(F.startText(F.PRUEF_TAET[x.art] || 'wartung', a));
      bestaetigen(d, inZukunft(x.datum, heute()) ? `Der Wartungstag ${de(x.datum)} liegt in der Zukunft.` : '');
      const id = speichere('pruefung', null, { anlage: aid, ...(x.auftrag ? { auftrag: x.auftrag } : {}), art: x.art, jahr: +x.jahr, quartal: +x.quartal, tage: [x.datum], datum: x.datum, techniker: [x.techniker], status: 'laufend', begonnen: jetztIso(), kopf: {}, punkte: {}, netz: {}, steuer: {}, geraete: {}, abgestellt: {}, termin: termin?.id || null });
      vorgangAuftragSichern('pruefung', id);   // Lastenheft 16.12. (1.0a): jeder Vorgang hängt an einem Auftrag
      startenBeimAnlegen('pruefung', id, x.datum); return id;   // Vor-Ort-Eintrag (Spec C)
    }
  });
  if (ok) location.hash = `#/pruefung/${ok}/kopf`;
}

// ---------------------------------------------------------------- Ansicht
/** Prüfung, deren Anlage gelöscht wurde (auf einem anderen Gerät oder vor 1.5.5): erklären und als „abgebrochen“ beenden lassen */
export function verwaist(el, p) {
  el.innerHTML = `<h1>${esc(p.art || 'Prüfung')} ohne Anlage</h1><p class="hinweis">Die Anlage dieser ${p.status === 'laufend' ? 'laufenden ' : ''}Prüfung wurde gelöscht${p.quartal ? ` (Q${p.quartal}/${p.jahr})` : ''}. Die Prüfung lässt sich nicht mehr fortsetzen.</p>
    ${p.status === 'laufend' && F.darf(1) ? '<p><button class="b primaer" data-a="prVerwaistBeenden">Prüfung beenden (als abgebrochen)</button></p><p class="mut klein">Der Stand bleibt als „abgebrochen“ erhalten und zählt nicht als Wartung.</p>' : ''}<p><a href="#/">Zur Übersicht</a></p>`;
  PID = p.id;
}
A.prVerwaistBeenden = async () => {
  if (!await frage('Prüfung beenden', 'Die Prüfung ohne Anlage als „abgebrochen“ beenden?', 'Beenden')) return;
  speichere('pruefung', PID, { status: 'abgebrochen', abgebrochen: { grund: 'Anlage gelöscht', zeit: jetztIso(), von: S.benutzer.name } }); location.hash = '#/';
};
/** Knöpfe der laufenden Prüfung (Kopf des Schritts) */
export function pruefungKnoepfe(p) { PID = p.id; const ab = F.darf(1) && !inRev(p);
  return `<button class="b" data-a="prVorschau">Protokoll ansehen</button>${ab ? '<details class="mehr punkte"><summary title="Weitere Aktionen">⋯</summary><div class="mehr-liste"><a href="#" data-a="prAbbrechen">Prüfung abbrechen</a></div></details>' : ''}`; }
/** Prüfschritte im Schritt des Auftrags (auftrag.js zeichnet Leiste und Kopf; die eigenständige Seite entfiel am 30.12.2026) */
export function pruefungAnsicht(el, id, schritt) {
  const p = hol(id); PID = id;
  if (!p) { el.innerHTML = '<h1>Prüfung nicht gefunden</h1>'; return; }
  const a = hol(p.anlage);
  if (!a) return verwaist(el, p);
  if (p.status !== 'laufend') return abgeschlossenAnsicht(el, p, a);
  const L = schritte(p, a), akt = L.find(s => s[0] === schritt) ? schritt : L[0][0];
  const M = L.filter(s => s[0] !== 'maengel' && s[0] !== 'abschluss'), ix2 = M.findIndex(s => s[0] === akt);   // im Auftrag: Mängel und Abschluss sind Abschnitte der Phase (Spec 2026-12-11, B2)
  el.innerHTML = `${revZeile('pruefung', p)}${ix2 >= 0 ? abschnittWahl({ M: M.map(([k, n]) => [k, n, offenZahl(p, a, k)]), ix: ix2, id, basis: `#/pruefung/${id}`, aktion: 'prSchritt', label: 'Prüfschritt', stand: schritteStand(p, a), wort: 'erledigt' }) : ''}
    <section class="inhalt voll" id="pinhalt"></section>
    <div class="weiterleiste">${ix2 > 0 ? `<a class="b" href="#/pruefung/${id}/${M[ix2 - 1][0]}">← Zurück</a>` : '<span></span>'}${ix2 >= 0 && ix2 < M.length - 1 ? `<a class="b primaer" href="#/pruefung/${id}/${M[ix2 + 1][0]}">Weiter →</a>` : ''}</div>`;
  const c = $('#pinhalt');
  ({ kopf, maengel, punkte, melder, netz, steuer, bau, geraete, abschluss }[akt])(c, p, a);
  wahlFokus(el);
  if (!F.darf(1)) nurLesen(c);
}
A.prSchritt = el => { wahlGetroffen(el); location.hash = `#/pruefung/${el.dataset.id}/${el.value}`; };
/** Punkte eines Prüfschritts: { alle, offen }; null: zählt nicht (Mängel, Abschluss, Melder vor dem letzten Termin des Jahres) */
function zaehlung(p, a, k) {
  const z = (L, fertig) => ({ alle: L.length, offen: L.filter(x => !fertig(x)).length }), da = w => String(w ?? '').trim();
  if (k === 'punkte') return z(F.bloecke(a, p.art, { p }).flatMap(b => b.punkte), x => p.punkte?.[x.id]?.e);
  if (k === 'melder') { if (!pflichtMelder(p)) return null; const E = melderErg(p), js = F.jahresStand(a.id, p.jahr, p.id); return z(F.melderVon(a), m => E[m.key]?.e || js.has(m.key)); }
  if (k === 'netz') return z(a.netz || [], n => ['ul', 'ua', 'ir', 'ia', 'temp'].every(f => da(p.netz?.[n.id]?.[f])));
  if (k === 'bau') return z(a.bereiche || [], b => p.bau?.[b.id]?.e);
  if (k === 'steuer') return z(a.steuer || [], s => F.steuerGesamt(s, p.steuer?.[s.id] || {}));
  if (k === 'geraete') return z(geraeteZeilen(a), r => p.geraete?.[r.key]?.e);
  if (k === 'kopf') return z([...['gruppen', 'zaehler'].map(f => da(p.kopf?.[f])), ...(F.ueDa(a) ? [p.ue?.ohne || ((p.ueab || []).length && p.ue?.ersatz)] : []), ...zusatzFelder(a, 'kopf').map(([k2]) => da(p.zusatz?.[k2]))], x => x);
  return null;
}
const offenZahl = (p, a, k) => zaehlung(p, a, k)?.offen ?? null;
/** Summe über alle Prüfschritte (Fortschritt oben, Zahl in der Auftragsleiste) */
function schritteStand(p, a) {
  const S_ = { alle: 0, offen: 0 };
  for (const [k] of schritte(p, a)) { const z = zaehlung(p, a, k); if (z) { S_.alle += z.alle; S_.offen += z.offen; } }
  return S_;
}
/** fehlende Angaben im Abschluss */
const abschlussOffen = (p, a) => [...(p.zustand ? [] : ['Anlagenzustand']), ...zusatzFelder(a, 'abschluss').filter(([k]) => !String(p.zusatz?.[k] ?? '').trim()).map(x => x[1])];
/** Offene Punkte eines Abschnitts der Auftragsleiste (Schlüssel aus phasen.js); null: zählt nicht */
export const offenImAbschnitt = (p, a, k) => k === 'schritte' ? schritteStand(p, a).offen : k === 'abschluss' ? abschlussOffen(p, a).length : null;
/** Zahlen in Leiste und Auswahl nach einer Eingabe nachführen, ohne die Seite neu zu zeichnen */
function standNachfuehren() {
  const p = hol(PID), a = p && hol(p.anlage); if (!a || p.status !== 'laufend') return;
  leisteNachfuehren($('#ph-abschnitte'), k => offenImAbschnitt(p, a, k));
  wahlNachfuehren($('.pp-wahl'), k => offenZahl(p, a, k), schritteStand(p, a), 'erledigt');
  const Z = $$('#pinhalt [data-block]'); if (Z.length) F.bloecke(a, p.art, { p }).forEach((b, i) => { if (Z[i]) Z[i].textContent = `${b.punkte.filter(x => p.punkte?.[x.id]?.e).length}/${b.punkte.length}`; });
  const o = $('#noch-offen'); if (o) o.outerHTML = nochOffen(luecken(p, a));
}
/** Im 4. Quartal bzw. bei einer Jahreswartung (letzte Soll-Wartung des Jahres) muss jeder Melder einmal im Jahr geprüft sein */
function pflichtMelder(p) { const a = hol(p.anlage), soll = (a.soll || [true, true, true, true]); const letztes = soll.lastIndexOf(true) + 1; return +p.quartal >= (letztes || 4); }
const setze = (felder) => { const r = speichere('pruefung', PID, felder); standNachfuehren(); return r; };
/** Zusatzfelder der Prüfung aus dem Katalog (EMA: Kopf und Abschluss, SAA/SIBE: Messwerte bei den Prüfpunkten) */
export function zusatzFelder(a, bereich) {
  const l = F.typInfo(a.typ).felder.filter(f => f.bereich === bereich).map(f => [f.id, f.name, f.art === 'zahl' ? 'zahl' : f.art === 'textlang' ? 'textlang' : f.art === 'wahl' ? 'wahl' : f.art === 'janein' ? 'janein' : 'text', { werte: f.werte }]);
  if (bereich === 'w3' && a.typ === 'BMA') {           // nur, wenn die zugehörigen Prüfpunkte im Katalog stehen
    const namen = F.typInfo(a.typ).bloecke.flatMap(b => b.punkte.map(x => x.n));
    if (namen.includes('Fremdgeräte-Schnittstelle')) l.push(['schnittstelle', 'Art der Fremdgeräte-Schnittstelle (falls vorhanden)', 'text', {}]);
    if (namen.includes('Abgesetzte Bedienelemente')) l.push(['standorte', 'Standorte der abgesetzten Bedienfelder (je Zeile einer)', 'textlang', { zeilen: 2 }]);
  }
  return l;
}
function zusatzHtml(p, a, bereich) {
  const l = zusatzFelder(a, bereich); if (!l.length) return '';
  const w = { schnittstelle: a.schnittstelle, standorte: a.bedienfelder, ...(p.zusatz || {}) };
  return `<div class="raster karte" data-zusatz="${bereich}">${felder(l, w, 'zu-')}</div>`;
}
function zusatzBinden(c) {
  $$('[data-zusatz] [data-k]', c).forEach(i => i.addEventListener('change', () => {
    const p = hol(PID), z = { ...(p.zusatz || {}), [i.dataset.k]: i.value }; setze({ zusatz: z });
    if (i.dataset.k === 'schnittstelle') speichere('anlage', p.anlage, { schnittstelle: i.value });   // auch in den Anlagendaten aktuell halten
    if (i.dataset.k === 'standorte') speichere('anlage', p.anlage, { bedienfelder: i.value });
  }));
}
/** alle Hinweise der Plausibilitätsprüfung dieser Prüfung (Wartung, ÜE, Netzteile mit Messwerten) */
export function prPlaus(p, a) {
  const l = plausWartung(p, a);
  if (F.notstromDa(a)) for (const n of a.netz || []) l.push(...plausNetz(n, a, p.netz?.[n.id] || {}).filter(h => !n.abw?.[sidVon(h.id)]?.ok).map(h => ({ ...h, text: `${n.ort}: ${h.text}` })));
  return l;
}

// ---------------------------------------------------------------- 1. Kopfdaten
function kopf(c, p, a) {
  const k = p.kopf || {};
  const jj = +heute().slice(0, 4);
  c.innerHTML = `<h2>Kopfdaten</h2>${anleitungLink('bedienung-wartung')}<div class="raster karte" id="kopff">${felder([['art', 'Art', 'wahl', { werte: ART(), pflicht: true }], ['jahr', 'Vertragsjahr', 'wahl', { werte: [...new Set([jj - 1, jj, jj + 1, +p.jahr || jj])].sort().map(String), pflicht: true }], ['quartal', 'Quartal dieser Arbeit', 'wahl', { werte: ['1', '2', '3', '4'] }]], { art: p.art, jahr: String(p.jahr || jj), quartal: String(p.quartal) }, 'pk-')}
    <fieldset class="feld breit"><legend>Wartungstage</legend><div id="tage">${(p.tage || []).map((t, i) => `<span class="tag"><input type="date" value="${t}" data-c="prTag" data-i="${i}" aria-label="Wartungstag ${i + 1}">${i ? `<button class="b loesch" data-a="prTagWeg" data-i="${i}" aria-label="Tag entfernen" title="Tag entfernen">×</button>` : ''}</span>`).join('')}<button class="b mini" data-a="prTagNeu">＋ Tag</button></div></fieldset>
    <div class="feld breit">${zeitenFuer('pruefung', p.id)}</div>
    <label class="feld breit"><span>Techniker (vollständige Namen, je Zeile einer)</span><textarea rows="2" data-c="prTechniker">${esc((p.techniker || []).join('\n'))}</textarea></label>
    ${felder([['gruppen', 'Abgeschaltete Gruppen zu Wartungsbeginn', 'text', { platz: 'keine' }], ['zaehler', 'Alarmzähler', 'text']], k, 'kf-')}</div>
    <p class="mut klein">Bei einer Inspektion werden reine Wartungspunkte ausgeblendet; ohne Notstromversorgung entfallen die Akkupunkte.</p>
    ${zusatzHtml(p, a, 'kopf')}${F.ueDa(a) ? ueBlock(p) : ''}
    <div id="kopfplaus">${plausHtml(plausWartung(p, a), p.abw, 'p:' + p.id, !F.darf(1))}</div>`;
  zusatzBinden(c);
  $$('#kopff [data-k]').forEach(i => i.addEventListener('change', () => {
    const k2 = i.dataset.k;
    if ((k2 === 'jahr' || k2 === 'quartal') && !i.value) return UI.neuZeichnen();   // ohne Vertragsjahr und Quartal lässt sich die Arbeit nicht zuordnen
    if (k2 === 'art' || k2 === 'quartal' || k2 === 'jahr') setze({ [k2]: k2 === 'art' ? i.value : +i.value });
    else setze({ kopf: { ...(hol(PID).kopf || {}), [k2]: i.value } });
    UI.neuZeichnen();
  }));
}
const tageSetzen = L => { const t = [...new Set(L.filter(Boolean))].sort(); setze({ tage: t, datum: t[t.length - 1] }); };
A.prTag = el => { const t = [...hol(PID).tage]; if (!el.value) { toast('Der Wartungstag braucht ein Datum. Einen weiteren Tag entfernst du mit ×.', 'fehler'); UI.neuZeichnen(); return; } t[+el.dataset.i] = el.value; tageSetzen(t); };
A.prTagNeu = () => { tageSetzen([...(hol(PID).tage || []), heute()]); UI.neuZeichnen(); };
A.prTagWeg = el => { const p = hol(PID), t = [...p.tage]; t.splice(+el.dataset.i, 1); setze({ tage: t, datum: t[t.length - 1] }); UI.neuZeichnen(); };
A.prTechniker = el => setze({ techniker: el.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean) });
function ueBlock(p) {
  const L = p.ueab || [], u = p.ue || {};
  return `<h3>Ab- und Anmeldung der Übertragungseinrichtung (ÜE)</h3><p class="mut">Je Abschaltung eine Zeile. Solange die ÜE abgeschaltet ist, muss die Alarmweiterleitung anders sichergestellt sein (DIN 14675-1 Anh. K.1, ZVEI-Hinweise 2.2).</p>
    <label class="check"><input type="checkbox" data-c="prUeOhne" ${u.ohne ? 'checked' : ''}> Die ÜE wurde nicht abgeschaltet</label>
    ${u.ohne ? '' : `<table class="liste eng"><thead><tr><th>Abgemeldet</th><th>Angemeldet</th><th>bei (Leitstelle, Konzessionär, Wachdienst)</th><th>Bemerkung</th><th><span class="nur-vorlesen">Aktionen</span></th></tr></thead><tbody>
    ${L.map((z, i) => `<tr class="${z.ab && z.an && z.an <= z.ab ? 'warn' : ''}"><td><input type="datetime-local" value="${esc(z.ab || '')}" data-c="prUe" data-i="${i}" data-f="ab" aria-label="Abgemeldet"></td><td><input type="datetime-local" value="${esc(z.an || '')}" data-c="prUe" data-i="${i}" data-f="an" aria-label="Angemeldet"></td>
      <td><input value="${esc(z.stelle || '')}" data-c="prUe" data-i="${i}" data-f="stelle" aria-label="Abgemeldet bei"></td><td>${zeilenFeld(`data-c="prUe" data-i="${i}" data-f="bem" aria-label="Bemerkung"`, z.bem)}</td><td><button class="b loesch" data-a="prUeWeg" data-i="${i}" aria-label="Zeile entfernen" title="Zeile entfernen">×</button></td></tr>`).join('')}</tbody></table>
    ${L.some(z => z.ab && z.an && z.an <= z.ab) ? '<p class="fehler">Die Anmeldung muss nach der Abmeldung liegen.</p>' : ''}
    <button class="b klein" data-a="prUeNeu">＋ Ab- und Anmeldung</button>
    <div class="raster"><label class="feld"><span>Ersatzmaßnahme während der Abschaltung</span><select data-c="prUeErsatz"><option value="">– bitte wählen –</option>${F.KAT.ueErsatz.map(e => `<option ${u.ersatz === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" data-c="prUeZust" ${u.zustimmung ? 'checked' : ''}> Der Betreiber hat der Abschaltung zugestimmt</label></div>`}`;
}
A.prUeNeu = () => { const p = hol(PID), d = new Date(), v = `${heute()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, L = p.ueab || []; setze({ ueab: [...L, { ab: L.length ? (L[L.length - 1].an || v) : v, an: '', stelle: L[0]?.stelle || '', bem: '' }] }); UI.neuZeichnen(); };
A.prUe = el => { const p = hol(PID), L = (p.ueab || []).map(x => ({ ...x })); L[+el.dataset.i][el.dataset.f] = el.value; setze({ ueab: L }); if (el.dataset.f === 'ab' || el.dataset.f === 'an') UI.neuZeichnen(); };
A.prUeWeg = el => { const p = hol(PID), L = [...(p.ueab || [])]; L.splice(+el.dataset.i, 1); setze({ ueab: L }); UI.neuZeichnen(); };
A.prUeOhne = el => { setze({ ue: { ...(hol(PID).ue || {}), ohne: el.checked } }); UI.neuZeichnen(); };
A.prUeErsatz = el => { setze({ ue: { ...(hol(PID).ue || {}), ersatz: el.value } }); };
A.prUeZust = el => { setze({ ue: { ...(hol(PID).ue || {}), zustimmung: el.checked } }); UI.neuZeichnen(); };

// ---------------------------------------------------------------- 2. Offene Mängel
function maengel(c, p, a) {
  const L = liste('mangel', m => m.anlage === a.id && (F.istOffen(m) || m.behoben?.pruefung === p.id)).sort((x, y) => sortDe(x.datum, y.datum));
  const ab = p.abgestellt || {};
  c.innerHTML = `<div class="titelzeile"><h2>Offene Mängel</h2>${anleitungLink('bedienung-maengel')}<button class="b" data-a="prMangelNeu">＋ Neuer Mangel</button></div>
    <p class="mut">Was du hier als abgestellt ankreuzt, wird beim Abschließen der Prüfung übernommen.</p>
    <table class="liste k-abstell"><thead><tr><th>Abgestellt</th><th>Ort</th><th>Mangel</th><th>Festgestellt</th><th>Bemerkung zur Abstellung</th></tr></thead><tbody>
    ${L.map(m => `<tr><td><input type="checkbox" data-c="prAbgestellt" data-id="${m.id}" ${ab[m.id] ? 'checked' : ''} aria-label="abgestellt"></td><td>${esc(F.mangelOrt(m))}</td><td>${escz(m.text)}${m.pruefung === p.id ? ' <span class="marke blau">neu</span>' : ''}</td>
    <td>${de(m.datum)}<br><small class="mut">${esc(m.von || '')}</small></td><td>${zeilenFeld(`data-c="prAbBem" data-id="${m.id}" aria-label="Bemerkung zur Abstellung" ${ab[m.id] ? '' : 'disabled'} placeholder="z. B. Melder getauscht"`, ab[m.id]?.bem)}</td></tr>`).join('')}</tbody></table>
    ${L.length ? '' : '<p class="leer">Keine offenen Mängel.</p>'}`;
}
A.prAbgestellt = el => { const ab = { ...(hol(PID).abgestellt || {}) }; if (el.checked) ab[el.dataset.id] = { datum: heute(), von: S.benutzer.name, bem: '' }; else delete ab[el.dataset.id]; setze({ abgestellt: ab }); UI.neuZeichnen(); };
A.prAbBem = el => { const ab = { ...(hol(PID).abgestellt || {}) }; if (ab[el.dataset.id]) ab[el.dataset.id] = { ...ab[el.dataset.id], bem: el.value }; setze({ abgestellt: ab }); };
A.prMangelNeu = async () => { const p = hol(PID); if (await mangelDialog(p.anlage, null, { pruefung: PID })) UI.neuZeichnen(); };

// ---------------------------------------------------------------- 3. Prüfpunkte
function punkte(c, p, a) {
  const B = F.bloecke(a, p.art, { p }), E = p.punkte || {}, W = F.listen().punkt, H = F.KAT.herkunft;
  const ausgeblendet = F.typInfo(a.typ).bloecke.flatMap(b => b.punkte).length - F.bloecke(a, p.art, { alle: true }).flatMap(b => b.punkte).length;   // nicht vorhandene stehen darunter mit Grund
  c.innerHTML = `<h2>Prüfpunkte</h2>
    ${B.map((b, bi) => `<details class="block" open><summary>${esc(b.titel)} <span class="mut" data-block="${bi}">${b.punkte.filter(x => E[x.id]?.e).length}/${b.punkte.length}</span></summary>
      <div class="punkte">${b.punkte.map(x => { const e = E[x.id] || {}, m = F.KAT.mangelstatus.includes(e.e);
        return `<div class="punkt ${m ? 'mangel' : e.e ? 'ok' : ''}"><div class="pname">${esc(x.n)}${x.nur ? ` <span class="marke grau">${esc(F.KAT.nurText[x.nur] || '')}</span>` : ''}${x.h && x.h !== 'T' ? ` <span class="herkunft" title="${esc(H[x.h] || '')}">${esc(x.h)}</span>` : ''}${artikelZuPunkt(x.id).length ? ` <button class="b mini imtext wikiknopf" data-a="wkZeigen" data-p="${x.id}" title="Wissen zu diesem Prüfpunkt im Wiki" aria-label="Wiki">📖</button>` : ''}${x.hin ? `<small class="mut">${esc(x.hin)}</small>` : ''}${p['pe_' + x.id] && !e.e ? `<button class="b mini imtext" data-a="prAusblenden" data-id="${x.id}">doch ausblenden</button>` : ''}</div>
        <select data-c="prPunkt" data-id="${x.id}" aria-label="Ergebnis: ${esc(x.n)}"><option value="">– offen –</option>${W.map(w => `<option ${e.e === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
        ${zeilenFeld(`class="pbem" placeholder="Bemerkung" data-c="prPunktBem" data-id="${x.id}" aria-label="Bemerkung: ${esc(x.n)}"`, e.bem)}</div>`; }).join('')}</div>
      <button class="b klein" data-a="prBlockOk" data-b="${bi}">Alle offenen: Geprüft</button></details>`).join('')}${ausgeblendet ? `<p class="mut klein">${mehrzahl(ausgeblendet, 'Punkt ist', 'Punkte sind')} ausgeblendet (${p.art === 'Inspektion' ? 'nur bei der Wartung fällig' : ''}${p.art === 'Inspektion' && !F.notstromDa(a) ? ' oder ' : ''}${!F.notstromDa(a) ? 'keine Notstromversorgung' : ''}).</p>` : ''}${fehlendHtml(p, a)}${zusatzHtml(p, a, 'w3')}`;
  zusatzBinden(c);
}
/** Punkte nicht vorhandener Geräte (seit 1.5.4): eingeklappt am Ende, mit „wieder einblenden“; sie zählen nicht als offen und stehen im Protokoll als „Nicht vorhanden“ */
function fehlendHtml(p, a) {
  const L = F.fehlendePunkte(a, p.art, p); if (!L.length) return '';
  return `<details class="block" id="pr-fehlend" data-auf="pr-fehlend"><summary>Nicht vorhanden an dieser Anlage <span class="mut">${L.length}</span></summary>
    <p class="mut klein">Im Protokoll stehen diese Prüfpunkte als „Nicht vorhanden“. Eingeblendet lassen sie sich in dieser Prüfung ausfüllen.</p>
    <ul class="schlicht fehlend">${L.map(x => `<li><span>${esc(x.n)}<small class="mut">${esc(F.fehltText(x))}</small></span><button class="b mini" data-a="prEinblenden" data-id="${x.id}" aria-label="${esc(x.n)} einblenden">${x.grund === 'ohne' ? 'wieder einblenden' : 'einblenden'}</button></li>`).join('')}</ul></details>`;
}
/** „Nicht vorhanden“ merkt sich die Anlage; jedes andere Ergebnis hebt das wieder auf */
function ohneMerken(id, fehlt) {
  const a = hol(hol(PID).anlage), o = new Set(a.ohne || []);
  if (fehlt === o.has(id)) return false;
  fehlt ? o.add(id) : o.delete(id); speichere('anlage', a.id, { ohne: [...o] }); return true;
}
/** Einblenden: ein von Hand gemerkter Punkt kommt für die Anlage zurück; fehlt das Gerät in der Geräteliste, gilt es nur für diese Prüfung (Feld pe_<id>, 29.12.2026) */
A.prEinblenden = el => { const id = el.dataset.id, P = { ...(hol(PID).punkte || {}) }; delete P[id]; ohneMerken(id, false);
  setze({ punkte: P, ...(F.fehlendePunkte(hol(hol(PID).anlage), hol(PID).art).some(x => x.id === id) ? { ['pe_' + id]: true } : {}) }); UI.neuZeichnen();
  const s = $(`select[data-c="prPunkt"][data-id="${id}"]`); s?.focus({ preventScroll: true }); s?.closest('.punkt')?.scrollIntoView({ block: 'nearest' }); };
A.prAusblenden = el => { const id = el.dataset.id, P = { ...(hol(PID).punkte || {}) }; delete P[id]; setze({ punkte: P, ['pe_' + id]: null }); UI.neuZeichnen(); };
A.prPunkt = el => { const P = { ...(hol(PID).punkte || {}) }; P[el.dataset.id] = { ...(P[el.dataset.id] || {}), e: el.value }; setze({ punkte: P });
  if (el.value === 'Nicht vorhanden' && hol(PID)['pe_' + el.dataset.id]) return A.prAusblenden(el);   // nur hier eingeblendet: die Geräteliste sagt es schon
  if (ohneMerken(el.dataset.id, el.value === 'Nicht vorhanden') && el.value === 'Nicht vorhanden') { toast('Gemerkt: Dieser Punkt erscheint bei dieser Anlage künftig unter „Nicht vorhanden an dieser Anlage“.'); UI.neuZeichnen(); return; } const r = el.closest('.punkt'); r.className = 'punkt ' + (F.KAT.mangelstatus.includes(el.value) ? 'mangel' : el.value ? 'ok' : ''); };
A.prPunktBem = el => { const P = { ...(hol(PID).punkte || {}) }; P[el.dataset.id] = { ...(P[el.dataset.id] || {}), bem: el.value }; setze({ punkte: P }); };
A.prBlockOk = el => { const p = hol(PID), a = hol(p.anlage), b = F.bloecke(a, p.art, { p })[+el.dataset.b], P = { ...(p.punkte || {}) }; for (const x of b.punkte) if (!P[x.id]?.e) P[x.id] = { ...(P[x.id] || {}), e: 'Geprüft' }; setze({ punkte: P }); UI.neuZeichnen(); };

// ---------------------------------------------------------------- 4. Melderprüfung (Melder-Matrix)
/** Melder einer Prüfung für Filter und Zusammenfassung der Matrix (frueher: Map Schlüssel → { q } der früher im Jahr geprüften) */
export function matrixMelder(p, a, frueher = null) {
  const E = melderErg(p), G = new Map((p.art === 'Inbetriebnahme' || p.art === 'Meldertausch' ? Object.values(ENT.entwurfMitBestand(p, a.gruppen).gruppen || {}) : F.gruppenVon(a)).map(g => [+g.mg, g]));
  return melderListe(p, a).map(m => { const g = G.get(+m.mg) || {}, e = E[m.key]; const gm = (Array.isArray(g.melder) ? g.melder : Object.values(g.melder || {})).find(x => +x.nr === +m.nr) || {}; return { ...m, artName: F.melderTypName(m.art), text: g.text || '', ring: g.ring || '', zustand: MP.zustand(e, frueher?.get(m.key)), bem: e?.bem || '', lage: m.lage || gm.lage || '', fe: frueher?.get(m.key)?.e || '' }; });
}
const MATRIX_HINWEIS = () => `<p class="mut klein" id="mx-hinweis">Klick schaltet weiter: geprüft → Mangel → nicht möglich → offen. Alles Weitere per Rechtsklick (am Handy: lange drücken).</p>`;
function melder(c, p, a) {
  const G = F.gruppenVon(a), E = melderErg(p), js = F.jahresStand(a.id, p.jahr, p.id), alle = F.melderVon(a), M = matrixMelder(p, a, js);
  const RV = reihenfolgeVon(p, a), RFK = new Map(RV.map(r => [`${r.mg}/${r.nr}`, r]));   // 16.12.2026 (2.1): Klicknummer und Reihenfolge je Melder
  const n = { ok: 0, mangel: 0, np: 0, pnm: 0 }; for (const m of alle) if (E[m.key]?.e) n[E[m.key].e]++;
  const nochJahr = alle.filter(m => !E[m.key]?.e && !js.has(m.key)).length;
  c.innerHTML = `<div class="titelzeile"><h2>Melderprüfung</h2>${anleitungLink('bedienung-melderpruefung')}<div class="knopfreihe"><button class="b" data-a="prLogImport">Geprüfte Melder aus Ereignisspeicher</button></div></div>
    <div class="kennzahlen"><span><b>${n.ok}</b> geprüft</span><span><b class="rot">${n.mangel}</b> Mangel</span><span><b>${n.np + n.pnm}</b> nicht prüfbar</span><span><b>${alle.length}</b> Melder</span>
    <span class="${nochJahr && pflichtMelder(p) ? 'rot' : ''}"><b>${nochJahr}</b> im Jahr ${p.jahr} noch ungeprüft${pflichtMelder(p) ? ' (in dieser Prüfung fällig)' : ''}</span></div>
    ${mithoerenPanel(p, a)}
    ${G.length ? MATRIX_HINWEIS() + MX.filterLeiste('p:' + p.id, M, { frueher: true }) : ''}
    <p class="legende"><span class="lg"><span class="mz ok">✓</span> geprüft</span> <span class="lg"><span class="mz mangel">✗</span> Mangel</span> <span class="lg"><span class="mz np">–</span> nicht möglich / nicht prüfpflichtig</span> <span class="lg"><span class="mz frueher">Q2</span> früher im Jahr geprüft</span> <span class="lg"><span class="mz">&nbsp;</span> offen</span> <span class="lg"><span class="mz mit-bem">&nbsp;</span> mit Bemerkung</span></p>
    <div class="melder-matrix" id="pr-matrix">${G.map(g => `<div class="mzeile" data-mg="${g.mg}"><div class="mkopf"><b>MG ${g.mg}</b><small>${esc(g.text || '')}</small><button class="b mini" data-a="prGruppeOk" data-mg="${g.mg}" title="Alle offenen Melder dieser Gruppe als geprüft">alle ✓</button><button class="b mini" data-gm="${g.mg}" title="Ganze Gruppe: Mangel, nicht möglich, zurücksetzen …" aria-label="Menü der Meldegruppe ${g.mg}">⋯</button></div>
      <div class="mzellen">${(g.melder || []).map(m => { const k = `${g.mg}/${m.nr}`, e = E[k], f = js.get(k), art = m.art || g.art, z = MP.zustand(e, f), r = RFK.get(k);
        const cls = z === 'pnm' ? 'np' : z === 'offen' ? '' : z;
        return `<button class="mz ${cls}${e?.bem ? ' mit-bem' : ''}${r ? ' rb-' + r.stand : ''}" data-klick="${r ? r.klick : ''}" data-a="prMelder" data-k="${k}" data-z="${z}" title="MG ${g.mg} / Melder ${m.nr} · ${esc(F.melderTypName(art))}${m.ort ? ' · ' + esc(m.ort) : ''} · ${MP.ZUSTAND_TEXT[z]}${e?.bem ? ' · ' + esc(e.bem) : ''}${e?.ts ? ' · ' + esc(e.ts) : ''}${e?.q ? ' · aus ' + esc(e.q) : ''}${f ? ` · geprüft Q${f.q}` : ''}${r ? ` · Klick ${r.klick}${r.stand === 'abweichend' ? ` · ⚠ Reihenfolge abweichend (Klick ${r.klick} / Ereignis ${r.ereignis})` : r.stand === 'bestaetigt' ? ' · Reihenfolge bestätigt' : ''}` : ''}">${MX.zelleInhalt(art, m.nr, MX.marke(z, f))}</button>`; }).join('')}</div></div>`).join('')}</div>
    <p class="leer" id="mx-kein" hidden>Kein Melder passt zum Filter.</p>
    ${G.length ? reihenfolgeKarte(p, RV, E) + '<div id="mx-auswertung" class="mx-auswertung"></div>' : '<p class="leer">Diese Anlage hat noch keine Meldegruppen. Lege sie unter Anlagentechnik an oder importiere sie.</p>'}`;
  if (Object.keys(E).length) import('./kontrollliste.js').then(m => { if (c.isConnected && !c.querySelector('#kontrollliste')) m.kontrollBlock(c, hol(p.id)); });   // Kontrollliste (seit 1.7.0)
  const U = new Set(Object.entries(p).filter(([k, v]) => k.startsWith('u_') && v).flatMap(([k, v]) => Object.entries(v).filter(([, x]) => x).map(([nr]) => `${k.slice(2)}/${nr}`)));
  for (const b of c.querySelectorAll('.mz[data-k]')) if (U.has(b.dataset.k)) { b.classList.add('unsicher'); b.title += ' · erneut prüfen'; }
  MX.anwenden(c);
}
/** einen Melder setzen; quelle: '' (Klick) | 'Schnittstelle' | 'Ereignisspeicher'; bem: Bemerkung (undefined = die vorhandene bleibt, '' = entfernen) */
export function melderSetzen(pid, key, e, { ts = jetztIso(), quelle = '', bem, erg = '', sonst = false } = {}) {   // erg: Ergebnistext (Combobox), sonst: freier Text, beim Abschluss zu klären
  const p = hol(pid), [mg, nr] = key.split('/'), feld = 'm_' + mg, alt = { ...(p[feld] || {}) };
  if (!e) delete alt[nr];
  else {
    const vor = p.kette || '', h = sha256(vor + '|' + key + '|' + ts + '|' + e);
    const pos = Object.keys(melderErg(p)).length + 1, b = String(bem === undefined ? alt[nr]?.bem || '' : bem).trim();
    alt[nr] = { e, ts, pos, h, ...(quelle && { q: quelle }), ...(b && { bem: b }), ...(erg && { erg: String(erg).slice(0, 80) }), ...(sonst && { sonst: true }) };
    speichere('pruefung', pid, { [feld]: alt, kette: h });
    if (e === 'ok' && !quelle.startsWith('FSE')) { const a = hol(p.anlage), g = F.gruppenVon(a).find(x => String(x.mg) === mg), m = g?.melder?.find(x => String(x.nr) === nr); if ((m?.art || g?.art) === 'FSE') fseKoppeln(pid, false); }
    return;
  }
  speichere('pruefung', pid, { [feld]: alt });
}
/** Mängel dieser Prüfung an einem Melder (nr gesetzt) bzw. an der ganzen Gruppe, noch offen */
const eigeneMaengel = (pid, mg, nr = null) => liste('mangel', x => x.pruefung === pid && F.istOffen(x) && +x.bezug?.mg === +mg && (nr === null ? x.bezug?.typ === 'gruppe' : x.bezug?.typ === 'melder' && +x.bezug.nr === +nr));
const mangelWeg = L => L.forEach(x => speichere('mangel', x.id, { status: 'geloescht', geloescht: { datum: heute(), von: S.benutzer.name, grund: 'In der Prüfung zurückgenommen' } }));
const bemDialog = (titel, bem = '', hinweis = '') => dialog(titel, `${hinweis ? `<p class="mut">${esc(hinweis)}</p>` : ''}<div class="raster">${felder([['bem', hinweis.startsWith('Warum') ? 'Begründung' : 'Bemerkung', 'textlang', { zeilen: 3, max: 500 }]], { bem }, 'mb-')}</div>`, { beiOk: d => ({ bem: (lesen(d).bem || '').trim() }) });
function unsicherWeg(pid, key) { const [mg, nr] = key.split('/'), u = hol(pid)['u_' + mg]; if (u?.[nr]) { const n = { ...u }; delete n[nr]; speichere('pruefung', pid, { ['u_' + mg]: n }); } }
/** Ergebnis eines Melders setzen (Wartung, Inbetriebnahme, Meldertausch) – mit allem, was dazugehört.
    mitDialog (Menü): „Mangel“ öffnet die Mangelaufnahme, „nicht möglich“ fragt nach einer Bemerkung. Ohne (einfacher Klick): kein Fenster;
    der Mangel entsteht dann beim Abschließen aus der Matrix. → false, wenn ein Dialog abgebrochen wurde */
export async function melderErgebnis(pid, key, neu, { mitDialog = false } = {}) {
  const p = hol(pid), [mg, nr] = key.split('/').map(Number), cur = melderErg(p)[key]?.e || ''; let bem;
  if (mitDialog && neu === 'mangel') {
    const da = liste('mangel', x => x.anlage === p.anlage && F.istOffen(x) && x.bezug?.typ === 'melder' && +x.bezug.mg === mg && +x.bezug.nr === nr && !p.abgestellt?.[x.id]);
    if (da.length) { toast(`An MG ${mg} / Melder ${nr} ist schon ein Mangel offen (${da[0].text}); es wird kein zweiter angelegt.`); bem = da[0].pruefung === pid ? da[0].text : undefined; }
    else { const mid = await mangelDialog(p.anlage, null, { pruefung: pid, bezug: { typ: 'melder', mg, nr }, art: 'Defekt' }); if (!mid) return false; bem = hol(mid)?.text || ''; }
  }
  if (mitDialog && neu === 'pnm') { const r = await bemDialog(`MG ${mg} / Melder ${nr}: Prüfen nicht möglich`, melderErg(p)[key]?.bem || '', 'Warum konnte der Melder nicht geprüft werden? (Die Bemerkung steht im Protokoll.)'); if (!r) return false; bem = r.bem; }
  if (cur === 'mangel' && neu !== 'mangel') { const L = eigeneMaengel(pid, mg, nr); if (L.length) { mangelWeg(L); if (bem === undefined) bem = ''; toast(`Mangel an MG ${mg} / Melder ${nr} zurückgenommen.`); } }   // seine Beschreibung geht mit ihm
  unsicherWeg(pid, key);
  melderSetzen(pid, key, neu, { bem });
  return true;
}
/** Lastenheft 16.12.2026 (2.2, C2): Ergebnis als Text mit Vorschlägen. Kategorie ok → geprüft, mangel → Mangelaufnahme, nicht geprüft → „nicht möglich“,
 *  entfällt → „nicht prüfpflichtig“; freier Text (sonstiges) → vorläufig „nicht möglich“ mit Kennzeichen sonst, beim Abschluss zu klären */
export async function melderErgebnisFrei(pid, key) {
  const p = hol(pid), [mg, nr] = key.split('/'), alt = melderErg(p)[key] || {}, L = F.pruefergebnisse();
  const r = await dialog(`MG ${mg} / Melder ${nr}: Ergebnis`, `<div class="raster"><label class="feld breit"><span>Ergebnis</span>${combobox('erg', L.map(x => x.t), alt.erg || '', { id: 'me-erg', platz: 'z. B. Verschmutzt' })}</label>
    ${felder([['bem', 'Bemerkung', 'textlang', { zeilen: 2, max: 500 }]], { bem: alt.bem || '' }, 'me-')}</div><p class="mut klein">Freier Text ist erlaubt; er wird beim Abschluss als Sonderfall abgefragt.</p>`,
    { okText: 'Übernehmen', beiOk: d => { const x = lesen(d); if (!x.erg) throw new Error('Bitte ein Ergebnis eingeben oder wählen.'); return x; } });
  if (!r) return false;
  const k = PERG.kategorie(r.erg, L), e = { ok: 'ok', mangel: 'mangel', 'nicht geprueft': 'pnm', entfaellt: 'np', sonstiges: 'pnm' }[k];
  if (e === 'mangel' && !await melderErgebnis(pid, key, 'mangel', { mitDialog: true })) return false;
  const bem = k === 'mangel' ? undefined : [r.erg !== 'i. O.' && k !== 'ok' ? r.erg : '', r.bem].filter(Boolean).join(' – ');
  if (e !== 'mangel') { unsicherWeg(pid, key); melderSetzen(pid, key, e, { bem, erg: r.erg, sonst: k === 'sonstiges' }); }
  else { const p2 = hol(pid), f = 'm_' + mg, m = { ...(p2[f] || {}) }; if (m[nr]) { m[nr] = { ...m[nr], erg: String(r.erg).slice(0, 80) }; speichere('pruefung', pid, { [f]: m }); } }
  return true;
}
/** Reihenfolge von Hand bestätigen: ein Melder bzw. alle bis zu ihm in der Klickfolge (Feld rb_<mg>_<nr> je Melder) */
export function reihenfolgeBestaetigen(pid, key, bis = false) {
  const p = hol(pid), K = RF.klickfolge(melderErg(p)).map(x => `${x.mg}/${x.nr}`), i = K.indexOf(key); if (i < 0) return false;
  const f = {}, w = { ts: jetztIso(), von: S.benutzer?.name || '', quelle: 'hand' };
  for (const k of bis ? K.slice(0, i + 1) : [key]) if (!p['rb_' + k.replace('/', '_')]) f['rb_' + k.replace('/', '_')] = w;
  if (Object.keys(f).length) speichere('pruefung', pid, f);
  return true;
}
/** Sonderfälle (freier Ergebnistext) vor dem Abschluss klären: Mangel, Bemerkung oder in Ordnung → false bei Abbruch */
export async function sonderfaelleKlaeren(pid) {
  const S_ = Object.entries(melderErg(hol(pid))).filter(([, e]) => e?.sonst); if (!S_.length) return true;
  const r = await dialog('Sonderfälle klären', `<p>Diese Melder haben ein Ergebnis außerhalb der Vorschlagsliste. Bitte je Melder festlegen, wie es zählt:</p>
    <table class="liste eng" id="sf-liste"><tbody>${S_.map(([k, e]) => `<tr><td>MG ${esc(k.replace('/', ' / Melder '))}</td><td>${esc(e.erg || e.bem || '')}</td><td><select data-sf="${esc(k)}" aria-label="Sonderfall MG ${esc(k)}">
      <option value="bem">Bemerkung (nicht geprüft)</option><option value="mangel">Mangel</option><option value="ok">in Ordnung</option></select></td></tr>`).join('')}</tbody></table>`,
    { okText: 'Übernehmen', beiOk: d => Object.fromEntries($$('[data-sf]', d).map(s => [s.dataset.sf, s.value])) });
  if (!r) return false;
  for (const [k, v] of Object.entries(r)) { const e = melderErg(hol(pid))[k] || {}; melderSetzen(pid, k, v === 'mangel' ? 'mangel' : v === 'ok' ? 'ok' : 'pnm', { bem: e.bem || e.erg || '', erg: e.erg || '', ts: e.ts || jetztIso() }); }
  return true;
}
/** Bemerkung zu einem eingetragenen Ergebnis; beim Mangel ist das die Mangelaufnahme (Beschreibung, Art, Foto) */
export async function melderBemerkung(pid, key) {
  const p = hol(pid), [mg, nr] = key.split('/').map(Number), e = melderErg(p)[key];
  if (!e?.e) { toast('Erst ein Ergebnis eintragen – dann lässt sich eine Bemerkung hinzufügen.'); return false; }
  let bem;
  if (e.e === 'mangel') {
    const L = eigeneMaengel(pid, mg, nr), mid = await mangelDialog(p.anlage, L[0] || null, L[0] ? {} : { pruefung: pid, bezug: { typ: 'melder', mg, nr }, art: 'Defekt', text: e.bem || '' }); if (!mid) return false;
    bem = hol(mid)?.text || '';
  } else { const r = await bemDialog(`MG ${mg} / Melder ${nr}: Bemerkung`, e.bem || '', `Ergebnis: ${F.ERGEBNIS_MELDER[e.e] || e.e}`); if (!r) return false; bem = r.bem; }
  const feld = 'm_' + mg, alt = { ...(hol(pid)[feld] || {}) }, x = { ...alt[nr] }; if (bem) x.bem = bem; else delete x.bem;
  alt[nr] = x; speichere('pruefung', pid, { [feld]: alt }); return true;
}
/** Ganze Gruppe: 'mangel' (Mangelaufnahme für die Gruppe), 'pnm' (mit Bemerkung), 'np', '' (zurücksetzen) → false bei Abbruch */
export async function gruppeErgebnis(pid, mg, neu) {
  const p = hol(pid), a = hol(p.anlage), L = melderListe(p, a).filter(m => +m.mg === +mg).sort((x, y) => x.nr - y.nr); if (!L.length) return false;
  let bem;
  if (neu === 'mangel') {
    const da = eigeneMaengel(pid, mg)[0], mid = await mangelDialog(p.anlage, da || null, da ? {} : { pruefung: pid, bezug: { typ: 'gruppe', mg: +mg }, art: 'Defekt' }); if (!mid) return false;
    bem = hol(mid)?.text || '';
    for (const m of L) mangelWeg(eigeneMaengel(pid, mg, m.nr));   // der Mangel der Gruppe ersetzt die einzelnen dieser Prüfung
  } else if (neu === 'pnm') { const r = await bemDialog(`MG ${mg}: Prüfen nicht möglich (${mehrzahl(L.length, 'Melder', 'Melder')})`, '', 'Warum konnte die Gruppe nicht geprüft werden? (Die Bemerkung steht im Protokoll.)'); if (!r) return false; bem = r.bem; }
  else if (!neu && !await frage(`MG ${mg} zurücksetzen`, `Die Ergebnisse aller ${L.length} Melder der Gruppe entfernen (wieder offen)?`, 'Zurücksetzen')) return false;
  if (neu !== 'mangel') { mangelWeg(eigeneMaengel(pid, mg)); for (const m of L) mangelWeg(eigeneMaengel(pid, mg, m.nr)); }
  for (const m of L) { unsicherWeg(pid, m.key); melderSetzen(pid, m.key, neu, { bem: bem ?? '' }); }
  return true;
}
A.prMelder = async el => {
  const p = hol(PID), k = el.dataset.k, [mg, nr] = k.split('/');
  await melderErgebnis(PID, k, MP.naechstes(melderErg(p)[k]?.e || '', !!p['u_' + mg]?.[nr]));
  UI.neuZeichnen();
};
A.prGruppeOk = el => {
  const p = hol(PID), a = hol(p.anlage), g = F.gruppenVon(a).find(x => x.mg === +el.dataset.mg), feld = 'm_' + g.mg, alt = { ...(p[feld] || {}) };
  let pos = Object.keys(melderErg(p)).length, h = p.kette || '';
  for (const m of g.melder || []) if (!alt[m.nr]) { const ts = jetztIso(); h = sha256(h + '|' + g.mg + '/' + m.nr + '|' + ts + '|ok'); alt[m.nr] = { e: 'ok', ts, pos: ++pos, h }; }
  setze({ [feld]: alt, kette: h }); UI.neuZeichnen();
};
A.prLogImport = () => ereignisImportDialog(hol(PID).anlage, PID);

// ---------------------------------------------------------------- 5. Netzteile und Akkus
const MESS = [['ul', 'Ladespannung (V)'], ['ua', 'Akkuspannung (V)'], ['ir', 'Ruhestrom (mA)'], ['ia', 'Alarmstrom (mA)'], ['temp', 'Temperatur (°C)']];
function netz(c, p, a) {
  const L = a.netz || [];
  c.innerHTML = `<h2>Netzteile und Akkus</h2><p class="mut">Die Überbrückungszeit wird berechnet. Reicht sie nicht, entsteht beim Abschließen ein Mangel.</p>
    ${L.map(n => { const w = { einbau: n.einbau, ...(p.netz?.[n.id] || {}) }, nn = { ...n, ...w }, h = F.ueberbrueckung(nn).h, hin = F.messHinweise(nn, false);
      return `<div class="karte netzteil"><h3>${esc(n.ort)} <small class="mut">${esc(F.akkuName(n))} ${n.anz ? esc(n.anz) + ' × ' : ''}${n.ah ? esc(n.ah) + ' Ah' : ''} · ${esc(n.ub || '')} V · gefordert ${esc(n.din || '–')} h</small></h3>
      <div class="raster">${felder([['einbau', 'Einbaudatum Akku', 'datum'], ...MESS.map(([k, t]) => [k, t, 'zahl'])], w, `nt-${n.id}-`)}
      <label class="feld"><span>Überbrückung (h, berechnet)</span><output class="${h !== null && zahl(n.din) && h < zahl(n.din) ? 'rot' : ''}">${h === null ? '–' : komma(h, 1)}</output>${h === null || F.ueberbrueckung(nn).richtwert ? `<small class="mut">${esc(F.ueberbrueckungText(nn).replace(/^[\d,]+ h – /, ''))}</small>` : ''}</label></div>
      ${(() => { const v = F.netzVergleich(a, n, p.id), z = (o, t) => o ? `<span>${t} ${de(o.datum)}: ${['ul', 'ua', 'ir', 'ia'].filter(k => String(o[k] ?? '').trim()).map(k => `${{ ul: 'U<sub>L</sub>', ua: 'U<sub>A</sub>', ir: 'I<sub>R</sub>', ia: 'I<sub>A</sub>' }[k]} ${esc(o[k])} ${k[0] === 'u' ? 'V' : 'mA'}`).join(' · ')}</span>` : ''; const ab = F.netzAbweichung(n, nn);
        return v.ref || v.vor || ab ? `<p class="mut klein vergleich">${[z(v.ref, 'Referenz Inbetriebnahme'), z(v.vor, 'Letzte Wartung')].filter(Boolean).join('<br>')}${ab ? `<br><b class="rot">${esc(ab)}</b>` : ''}</p>` : ''; })()}
      ${hin.length ? `<p class="hinweis">${hin.map(esc).join(' · ')}</p>` : ''}
      ${plausHtml(plausNetz(n, a, p.netz?.[n.id] || {}).filter(h => !n.abw?.[sidVon(h.id)]?.ok).map(h => ({ ...h, text: `${n.ort}: ${h.text}` })), p.abw, 'p:' + p.id, !F.darf(1))}</div>`; }).join('')}
    ${L.length ? '' : '<p class="leer">Keine Netzteile erfasst (Anlagentechnik › Netzteile und Akkus).</p>'}`;
  for (const n of L) $$(`[id^="nt-${n.id}-"]`).forEach(i => i.addEventListener('change', () => {
    const N = { ...(hol(PID).netz || {}) }; N[n.id] = { ...(N[n.id] || {}), [i.dataset.k]: i.value }; setze({ netz: N }); UI.neuZeichnen();
  }));
}

// ---------------------------------------------------------------- 6. Steuergruppen
// Lastenheft 16.12.2026 (3.2 B2): je Gruppe eine Zeile – Name · Anzahl · Ergebnis (Combobox, gilt für alle Einheiten) · ⌄ klappt Einheiten und Bemerkung auf;
// oben „Alle offenen Gruppen i. O.“, die funktionale Kette am Listenende
const SG_AUF = new Set();
function steuer(c, p, a) {
  const ZM = SMX.zuordnungenAus(a), Z = ZM.length ? ZM : SMX.ausAlterMatrix(a.matrix || {}, a.steuer || []);
  const sgInfo = s => { const d = SMX.kurzfassung(s.id, Z) || s.durch; return [d ? `ausgelöst durch ${d}` : '', SA.ausgangText(s), s.anschluss].filter(Boolean).join(' · '); };   // 29.12.2026: was beim Prüfen auslöst und schaltet
  const L = a.steuer || [], W = F.listen().punkt, opt = v => `<option value="">– offen –</option>${W.map(w => `<option ${v === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}`;
  const cb = (s, wert) => combobox('sg_' + s.id, W, wert || '', { id: 'sg-erg-' + s.id, platz: '– offen –' }).replace('<input ', `<input data-c="prSgErg" data-id="${esc(s.id)}" aria-label="Ergebnis ${esc(s.gruppe)}" `);
  c.innerHTML = `<h2>Steuergruppen</h2><p class="mut klein">Bei mehreren Einheiten gilt das schlechteste Ergebnis.</p>
    ${L.length ? '<div class="knopfreihe"><button class="b" data-a="prSteuerOk">Alle offenen Gruppen i. O.</button></div>' : '<p class="leer">Keine Steuergruppen erfasst.</p>'}
    <div class="punkte" id="sg-pruefung">${L.map(s => { const e = p.steuer?.[s.id] || {}, E = F.steuerEinheiten(s), ges = F.steuerGesamt(s, e), auf = SG_AUF.has(s.id);
      return `<div class="punkt sg-zeile ${F.KAT.mangelstatus.includes(ges) ? 'mangel' : ges ? 'ok' : ''}" data-id="${esc(s.id)}"><div class="pname">${esc([s.nr, s.gruppe].filter(Boolean).join(' '))} <small class="mut">${esc([SA.artVon(s), `${E.length || 1}×`].filter(Boolean).join(' · '))}</small>${sgInfo(s) ? `<small class="mut sg-info">${esc(sgInfo(s))}</small>` : ''}</div>
      ${cb(s, ges)}<button type="button" class="b mini ohnerand" data-a="prSgAuf" data-id="${esc(s.id)}" aria-expanded="${auf}" aria-label="Einheiten und Bemerkung ${auf ? 'zuklappen' : 'aufklappen'}">${auf ? '⌃' : '⌄'}</button>
      ${auf ? `<div class="sg-mehr">${E.length > 1 ? `<table class="liste eng einheiten" data-id="${esc(s.id)}"><tbody>${E.map(x => `<tr><td>${x.n}</td><td>${esc(x.ort || '')}</td><td><select data-c="prSteuerE" data-id="${s.id}" data-n="${x.n}" aria-label="Einheit ${x.n}">${opt(e.einheiten?.[x.n])}</select></td></tr>`).join('')}</tbody></table>
        <button class="b mini" data-a="prSteuerEOk" data-id="${s.id}">Offene Einheiten: Geprüft</button>` : ''}
        ${zeilenFeld(`class="pbem" placeholder="Bemerkung" data-c="prSteuerBem" data-id="${s.id}" aria-label="Bemerkung ${esc(s.gruppe)}"`, e.bem)}</div>` : e.bem ? `<small class="mut">${escz(e.bem)}</small>` : ''}</div>`; }).join('')}</div>
    ${L.length ? `<div class="karte" id="sg-kette"><h3>Funktionale Kette</h3><p class="mut klein">Vom Melder bis zur gesteuerten Einrichtung, mindestens alle 3 Jahre je Brandszenario vollständig zu prüfen.</p>
      ${L.map(s => { const e = p.steuer?.[s.id] || {}, kz = F.ketteZuletzt(a.id, s.id, p.id); return `<label class="check"><input type="checkbox" data-c="prSteuerKette" data-id="${s.id}" ${e.kette ? 'checked' : ''}> ${esc(s.gruppe)} vollständig geprüft <small class="${!kz || kz < `${+heute().slice(0, 4) - 3}${heute().slice(4)}` ? 'rot' : 'mut'}">(zuletzt: ${kz ? de(kz) : 'nicht erfasst'})</small></label>`; }).join('<br>')}</div>` : ''}`;
}
A.prSgAuf = el => { const id = el.dataset.id; SG_AUF.has(id) ? SG_AUF.delete(id) : SG_AUF.add(id); UI.neuZeichnen(); };
/** Ergebnis der Gruppe (Combobox): gilt für alle Einheiten; nur Werte der Ergebnisliste (Groß-/Kleinschreibung egal) */
A.prSgErg = el => {
  const W = F.listen().punkt, v = el.value.trim(), w = v ? W.find(x => x.toLowerCase() === v.toLowerCase()) : '';
  if (v && !w) { toast(`„${v}“ ist kein Prüfergebnis. Bitte einen Vorschlag wählen.`, 'fehler'); UI.neuZeichnen(); return; }
  const p = hol(PID), s = (hol(p.anlage).steuer || []).find(x => x.id === el.dataset.id); if (!s) return;
  const E = F.steuerEinheiten(s);
  steuerSetzen(s.id, x => E.length > 1 ? { ...x, einheiten: Object.fromEntries(E.map(u => [u.n, w || ''])) } : { ...x, e: w || '' });
  if (istFse(s) && w === 'Geprüft') fseKoppeln(PID, true);
  UI.neuZeichnen();
};
// Bauliche Änderungen je Bereich: unverändert, angepasst, Mangel, zu prüfen durch den Kunden
export const BAU = { u: 'unverändert', a: 'angepasst (Melder/Planung angepasst)', m: 'Mangel (Überwachung nicht mehr gegeben)', k: 'zu prüfen durch den Kunden' };
function bau(c, p, a) {
  c.innerHTML = `<h2>Bauliche Änderungen je Bereich</h2><p class="mut klein">Neue Nutzung, Wände, Zwischendecken oder Einbauten können die Überwachung beeinträchtigen (DIN 14675-1, DIN VDE 0833-2).</p>
    <div class="punkte">${(a.bereiche || []).map(b => { const e = p.bau?.[b.id] || {};
      return `<div class="punkt ${e.e === 'm' ? 'mangel' : e.e ? 'ok' : ''}"><div class="pname">${esc(b.name)} <small class="mut">${(b.mg || []).length ? 'MG ' + esc(bereiche(b.mg)) : ''}</small></div>
      <select data-c="prBau" data-id="${b.id}" aria-label="Ergebnis ${esc(b.name)}"><option value="">– offen –</option>${Object.entries(BAU).map(([k, t]) => `<option value="${k}" ${e.e === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      ${zeilenFeld(`class="pbem" placeholder="Was wurde festgestellt?" data-c="prBauN" data-id="${b.id}" aria-label="Feststellung ${esc(b.name)}"`, e.n)}</div>`; }).join('')}</div>
    <button class="b klein" data-a="prBauAlle">Alle offenen: unverändert</button>`;
}
const bauSetzen = (id, f) => { const B = { ...(hol(PID).bau || {}) }; B[id] = f({ ...(B[id] || {}) }); setze({ bau: B }); };
A.prBau = el => { bauSetzen(el.dataset.id, x => ({ ...x, e: el.value })); UI.neuZeichnen(); };
A.prBauN = el => bauSetzen(el.dataset.id, x => ({ ...x, n: el.value }));
A.prBauAlle = () => { const p = hol(PID), a = hol(p.anlage); for (const b of a.bereiche || []) if (!p.bau?.[b.id]?.e) bauSetzen(b.id, x => ({ ...x, e: 'u' })); UI.neuZeichnen(); };
/** Freischaltelement: Melder vom Typ FSE und die Feuerwehrperipherie „FSE“ sind dasselbe Gerät */
const istFse = s => /\bfse\b|freischalt/i.test(`${s.gruppe} ${s.art}`);
function fseKoppeln(pid, vonSteuer) {
  const p = hol(pid), a = hol(p.anlage), fse = (a.steuer || []).filter(istFse); if (!fse.length) return;
  const melder = F.melderVon(a).filter(m => (m.art || m.g.art) === 'FSE'); if (!melder.length) return;
  const E = melderErg(p);
  if (vonSteuer) { for (const m of melder) if (!E[m.key]) melderSetzen(pid, m.key, 'ok', { quelle: 'FSE (Feuerwehrperipherie)' }); }
  else if (melder.every(m => E[m.key]?.e === 'ok')) { const P = { ...(p.steuer || {}) }; for (const s of fse) if (!P[s.id]?.e) P[s.id] = { ...(P[s.id] || {}), e: 'Geprüft', bem: (P[s.id]?.bem ? P[s.id].bem + ' ' : '') + '(mit dem Melder geprüft)' }; speichere('pruefung', pid, { steuer: P }); }
}
const steuerSetzen = (id, f) => { const p = hol(PID), a = hol(p.anlage), s = (a.steuer || []).find(x => x.id === id), P = { ...(p.steuer || {}) }; const n = f({ ...(P[id] || {}) }); if (s && F.steuerEinheiten(s).length > 1) n.e = F.steuerGesamt(s, n); P[id] = n; setze({ steuer: P }); };
A.prSteuer = el => { steuerSetzen(el.dataset.id, x => ({ ...x, e: el.value })); const s = (hol(hol(PID).anlage).steuer || []).find(x => x.id === el.dataset.id); if (s && istFse(s) && el.value === 'Geprüft') fseKoppeln(PID, true); UI.neuZeichnen(); };
A.prSteuerE = el => { steuerSetzen(el.dataset.id, x => ({ ...x, einheiten: { ...(x.einheiten || {}), [el.dataset.n]: el.value } })); UI.neuZeichnen(); };
A.prSteuerEOk = el => { const p = hol(PID), s = (hol(p.anlage).steuer || []).find(x => x.id === el.dataset.id); steuerSetzen(el.dataset.id, x => { const E = { ...(x.einheiten || {}) }; for (const u of F.steuerEinheiten(s)) if (!E[u.n]) E[u.n] = 'Geprüft'; return { ...x, einheiten: E }; }); UI.neuZeichnen(); };
A.prSteuerKette = el => steuerSetzen(el.dataset.id, x => ({ ...x, kette: el.checked }));
A.prSteuerBem = el => steuerSetzen(el.dataset.id, x => ({ ...x, bem: el.value }));
A.prSteuerOk = () => { const p = hol(PID), a = hol(p.anlage); for (const s of a.steuer || []) if (!F.steuerGesamt(s, p.steuer?.[s.id] || {})) steuerSetzen(s.id, x => { if (F.steuerEinheiten(s).length > 1) { const E = { ...(x.einheiten || {}) }; for (const u of F.steuerEinheiten(s)) if (!E[u.n]) E[u.n] = 'Geprüft'; return { ...x, einheiten: E }; } return { ...x, e: 'Geprüft' }; }); UI.neuZeichnen(); };

// ---------------------------------------------------------------- 7. Geräte (weitere Anlagentypen)
function geraeteZeilen(a) {
  const t = F.typInfo(a.typ), out = [];
  for (const s of t.seiten.filter(s => s.pruefen)) {
    const haupt = t.felder.find(f => f.bereich === s.id && f.haupt) || t.felder.find(f => f.bereich === s.id);
    for (const r of (a.geraete || {})[s.id] || []) out.push({ key: `${s.id}_${r.id}`, seite: s.titel, name: r[haupt?.id] || '?', r, s });
  }
  return out;
}
function geraete(c, p, a) {
  const L = geraeteZeilen(a), W = F.listen().punkt;
  c.innerHTML = `<h2>${esc(F.typInfo(a.typ).geraeteTitel || 'Geräte')}</h2>
    <div class="punkte">${L.map(r => { const e = p.geraete?.[r.key] || {};
      return `<div class="punkt ${F.KAT.mangelstatus.includes(e.e) ? 'mangel' : e.e ? 'ok' : ''}"><div class="pname">${esc(r.name)} <small class="mut">${esc(r.seite)}</small></div>
      <select data-c="prGeraet" data-id="${r.key}" aria-label="Ergebnis ${esc(r.name)}"><option value="">– offen –</option>${W.map(w => `<option ${e.e === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
      ${zeilenFeld(`class="pbem" placeholder="Bemerkung" data-c="prGeraetBem" data-id="${r.key}" aria-label="Bemerkung ${esc(r.name)}"`, e.bem)}</div>`; }).join('')}</div>
    ${L.length ? '<button class="b klein" data-a="prGeraeteOk">Alle offenen: Geprüft</button>' : '<p class="leer">Keine Einträge in den Gerätelisten (Anlagentechnik).</p>'}`;
}
A.prGeraet = el => { const P = { ...(hol(PID).geraete || {}) }; P[el.dataset.id] = { ...(P[el.dataset.id] || {}), e: el.value }; setze({ geraete: P }); UI.neuZeichnen(); };
A.prGeraetBem = el => { const P = { ...(hol(PID).geraete || {}) }; P[el.dataset.id] = { ...(P[el.dataset.id] || {}), bem: el.value }; setze({ geraete: P }); };
A.prGeraeteOk = () => { const p = hol(PID), a = hol(p.anlage), P = { ...(p.geraete || {}) }; for (const r of geraeteZeilen(a)) if (!P[r.key]?.e) P[r.key] = { ...(P[r.key] || {}), e: 'Geprüft' }; setze({ geraete: P }); UI.neuZeichnen(); };

// ---------------------------------------------------------------- Ereignisabgleich (Reihenfolge der Melderprüfung gegen Ereignisse)
/** Auslösungen aus dem Ereignisspeicher, die zu dieser Prüfung gehören (Import an der Prüfung oder an ihren Tagen) */
export function ereignisseVon(p, a) {
  const ev = [], tage = new Set(p.tage || []);
  for (const r of liste('ereignisse', e => e.anlage === a.id && (e.pruefung === p.id || (e.ev || []).some(x => tage.has(String(x.ts).slice(0, 10)))))) for (const x of r.ev || []) if (x.mg && x.nr && (x.pruef || /feuer|alarm|test|revision/i.test(x.st || x.typ || '')) && (r.pruefung === p.id || tage.has(String(x.ts).slice(0, 10)))) ev.push(x);
  return ev;
}
/** Lastenheft 16.12.2026 (2.1, C1): Reihenfolge je Melder (Klicknummer, erste Auslösung, Bestätigung von Hand) */
export const reihenfolgeVon = (p, a) => RF.reihenfolgeAbgleich(RF.klickfolge(melderErg(p)), ereignisseVon(p, a), RF.bestaetigungen(p));
export function abgleich(p, a, toleranz = 120) {
  const E = melderErg(p), ev = ereignisseVon(p, a);
  if (!ev.length) return null;
  const nachMelder = new Map(); for (const x of ev) { const k = `${x.mg}/${x.nr}`; if (!nachMelder.has(k)) nachMelder.set(k, []); nachMelder.get(k).push(x); }
  const zeilen = [], ts = s => new Date(String(s).replace(' ', 'T')).getTime();
  for (const [k, e] of Object.entries(E)) {
    if (e.e !== 'ok' && e.e !== 'mangel') continue;
    const l = nachMelder.get(k) || [];
    if (e.q) { zeilen.push({ k, s: 'ok', t: 'aus Ereignis übernommen' }); continue; }
    if (!l.length) { zeilen.push({ k, s: 'fehlt', t: 'kein Ereignis zu diesem Melder' }); continue; }
    const d = Math.min(...l.map(x => Math.abs(ts(x.ts) - ts(e.ts)) / 1000));
    zeilen.push(isFinite(d) && d <= toleranz ? { k, s: 'ok', t: `Ereignis ${Math.round(d)} s Abstand` } : { k, s: 'zeit', t: `nächstes Ereignis ${isFinite(d) ? Math.round(d / 60) + ' min' : '?'} entfernt` });
  }
  for (const [k, l] of nachMelder) if (!E[k]?.e) zeilen.push({ k, s: 'extra', t: `Ereignis ${l[0].ts}, in der Prüfung nicht als geprüft gesetzt` });
  const z = { ok: 0, fehlt: 0, zeit: 0, extra: 0 }; for (const x of zeilen) z[x.s]++;
  return { zeilen: zeilen.sort((x, y) => sortDe(x.k, y.k)), zahl: z, ereignisse: ev.length, toleranz };
}

// ---------------------------------------------------------------- 8. Abschluss
function luecken(p, a) {
  const l = [];
  for (const [k, n] of schritte(p, a)) { const z = offenZahl(p, a, k); if (z) l.push(`${n}: ${z} offen`); }
  if (!(p.tage || []).length) l.push('Kopfdaten: Wartungstag');
  l.push(...abschlussOffen(p, a).map(n => 'Abschluss: ' + n));
  return l;
}
/** Lücken für die Rückfrage: „Kopfdaten (3), Prüfpunkte (53)“; Einzelnes (z. B. Anlagenzustand) im Wortlaut */
/** nicht ausgefüllte Angaben, je eine Zeile */
const offenZeilen = l => zeilenListe( l.map(x => x.replace(/^(.*): (\d+) offen$/, '$1\u00a0($2)').replace(/^[^:]+: /, '')), 8);
/** Widersprüche, die vor dem Abschließen genannt werden  */
export function abschlussHinweise(p, a) {
  const h = [], gut = p.zustand === F.KAT.zustandGut;
  const offenPl = prPlaus(p, a).filter(x => !p.abw?.[sidVon(x.id)]?.ok);
  if (offenPl.length) h.push(`${mehrzahl(offenPl.length, 'unbestätigter Hinweis', 'unbestätigte Hinweise')} der Plausibilitätsprüfung ${offenPl.length === 1 ? 'steht' : 'stehen'} so im Protokoll.`);
  if (p.art !== 'Inbetriebnahme' && F.pruefungenVon(a.id).some(x => x.id !== p.id && F.gueltig(x) && x.art !== 'Inbetriebnahme' && +x.jahr === +p.jahr && +x.quartal === +p.quartal))
    h.push(`Für Q${p.quartal}/${p.jahr} gibt es schon ein abgeschlossenes Protokoll. Prüfe Vertragsjahr und Quartal.`);
  const von = new Date(+p.jahr, (p.quartal - 1) * 3 - 3, 1), bis = new Date(+p.jahr, p.quartal * 3 + 3, 0), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const aussen = (p.tage || []).filter(t => t < iso(von) || t > iso(bis));
  if (aussen.length) h.push(`Wartungstag ${aussen.map(de).join(', ')} passt nicht zu Q${p.quartal}/${p.jahr} (zulässig ${de(iso(von))} bis ${de(iso(bis))}).`);
  const ungenau = v => v && v !== 'Geprüft' && v !== 'Nicht vorhanden' && !F.KAT.mangelstatus.includes(v);
  const unv = [...F.bloecke(a, p.art, { p }).flatMap(b => b.punkte).filter(x => ungenau(p.punkte?.[x.id]?.e)).map(x => `${x.n}: ${p.punkte[x.id].e}`),
    ...(a.steuer || []).filter(x => ungenau(p.steuer?.[x.id]?.e)).map(x => `Steuergruppe ${x.gruppe}: ${p.steuer[x.id].e}`)];
  if (unv.length && gut) h.push(`„${F.KAT.zustandGut}“ gewählt, aber ${mehrzahl(unv.length, 'Punkt', 'Punkte')} nicht vollständig geprüft (${unv.slice(0, 3).join('; ')}${unv.length > 3 ? ' …' : ''}).`);
  const zk = (p.tage || []).filter(t => inZukunft(t, heute()));
  if (zk.length) h.push(`Wartungstag ${zk.map(de).join(', ')} liegt in der Zukunft.`);
  const bleiben = liste('mangel', m => m.anlage === a.id && F.istOffen(m) && !p.abgestellt?.[m.id]), w = gut ? mangelWiderspruch(F.KAT.zustandGut, p.zustand, bleiben.length + neueMaengelVon(p, a, bleiben).length) : '';
  if (w) h.push(w);
  if (pflichtMelder(p) && F.typInfo(a.typ).melder) { const E = melderErg(p), js = F.jahresStand(a.id, p.jahr, p.id), n = F.melderVon(a).filter(m => !E[m.key]?.e && !js.has(m.key)).length; if (n) h.push(`${mehrzahl(n, 'Melder ist', 'Melder sind')} noch ungeprüft, obwohl dies der letzte Termin ${p.jahr} ist.`); }
  for (const n of F.notstromDa(a) ? a.netz || [] : []) { const w = { ...n, ...(p.netz?.[n.id] || {}) }; for (const t of [...F.messHinweise(w), F.netzAbweichung(n, w)].filter(Boolean)) h.push(`${n.ort}: ${t}.`); }
  if (F.ueDa(a) && !p.ue?.ohne && (p.ueab || []).some(z => !z.an)) h.push('Die ÜE ist noch nicht wieder angemeldet.');
  return h;
}
const nochOffen = l => l.length ? `<div class="hinweis" id="noch-offen"><b>Noch offen:</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>Der Termin kann trotzdem beendet werden; offene Punkte stehen im Protokoll.</div>` : '<p class="ok" id="noch-offen">Alle Punkte sind ausgefüllt.</p>';
function abschluss(c, p, a) {
  const l = luecken(p, a), ab = abgleich(p, a);
  const w = { umgebung: p.texte?.umgebung, ueberwachung: p.texte?.ueberwachung, nutzung: p.texte?.nutzung, notiz: p.texte?.notiz, maengel: p.texte?.maengel, zustand: p.zustand };
  c.innerHTML = `<h2>Abschluss</h2>${anleitungLink('bedienung-abschluss')}<div class="raster karte" id="absf">${felder([['umgebung', 'Abweichung: veränderte Umgebungsbedingung', 'text', { platz: 'keine' }], ['ueberwachung', 'Abweichung: veränderte Überwachung', 'text', { platz: 'keine' }],
    ['nutzung', 'Abweichung: veränderte Nutzung', 'text', { platz: 'keine' }], ['maengel', 'Neue Mängel zur Anlage (je Zeile einer; „keine“ legt keinen an)', 'textlang', { zeilen: 3 }],
    ['notiz', 'Bemerkungen', 'textlang', { zeilen: 3 }], ['zustand', 'Anlagenzustand', 'wahl', { werte: F.listen().zustand, pflicht: true }]], w, 'ab-')}</div>${zusatzHtml(p, a, 'abschluss')}${NU.abschlussKarte('pruefung', p.id)}
    ${(() => { const pl = prPlaus(p, a); return pl.length ? `<h3>Plausibilitätsprüfung</h3>${plausHtml(pl, p.abw, 'p:' + p.id, !F.darf(1))}` : ''; })()}
    ${(() => { const h = abschlussHinweise(p, a); return h.length ? `<div class="hinweis"><b>Bitte prüfen:</b><ul>${h.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; })()}
    ${(() => { const R = reihenfolgeVon(p, a), z = RF.reihenfolgeZahlen(R); return R.length ? `<p id="rb-zahlen"><b>Reihenfolge der Melderprüfung:</b> ${z.bestaetigt} bestätigt · <span class="${z.abweichend ? 'rot' : ''}">${z.abweichend} abweichend</span> · ${z.offen} unbestätigt</p>` : ''; })()}
    ${ab ? `<h3>Ereignisabgleich <small class="mut">${ab.ereignisse} Ereignisse, Toleranz ${ab.toleranz} s</small></h3><p>${ab.zahl.ok} bestätigt · <span class="${ab.zahl.fehlt ? 'rot' : ''}">${ab.zahl.fehlt} ohne Ereignis</span> · ${ab.zahl.zeit} Zeit weicht ab · ${ab.zahl.extra} nur im Ereignisspeicher</p>
      <details><summary>Einzelheiten</summary><table class="liste eng"><tbody>${ab.zeilen.filter(x => x.s !== 'ok').map(x => `<tr><td>${esc(x.k)}</td><td>${esc(x.t)}</td></tr>`).join('') || '<tr><td>Alle geprüften Melder sind durch Ereignisse bestätigt.</td></tr>'}</tbody></table></details>
      <p class="mut klein">Fehlt zu einem Melder das Ereignis, ist er nicht automatisch falsch geprüft.</p>` : ''}
    <h3>${inRev(p) ? `Unterschriften zur Revision ${revName(revNr(p))} (Techniker ist Pflicht)` : 'Unterschriften (freiwillig)'}</h3><div class="sigs">${['techniker', 'betreiber'].map(r => `<div class="sig">${p.unterschriften?.[r] && !sigAlt(p, p.unterschriften[r]) ? `${sigHtml(p.unterschriften[r])}<small>${esc(p.unterschriften[r].name)} · ${esc(p.unterschriften[r].ts)}</small>` : '<div class="sigleer"></div>'}
      <button class="b klein" data-a="prSign" data-r="${r}">${r === 'techniker' ? 'Techniker' : 'Betreiber'} unterschreibt</button></div>`).join('')}</div>
    ${nochOffen(l)}
    <div class="abschlusszeile"><button class="b primaer" data-a="prAbschliessen">Prüfung abschließen</button></div>`;
  $$('#absf [data-k]').forEach(i => i.addEventListener('change', () => {
    if (i.dataset.k === 'zustand') { setze({ zustand: i.value }); UI.neuZeichnen(); } else setze({ texte: { ...(hol(PID).texte || {}), [i.dataset.k]: i.value } });
  }));
  zusatzBinden(c);
}
A.prSign = async el => {
  const r = el.dataset.r;
  const ok = await dialog(r === 'techniker' ? 'Unterschrift Techniker' : 'Unterschrift Betreiber', `${felder([['name', 'Name', 'text', { pflicht: true, std: r === 'techniker' ? S.benutzer.name : '' }]])}<canvas id="sigc" width="600" height="200" class="sigflaeche" aria-label="Unterschriftsfeld"></canvas><button type="button" class="b klein" id="sigl">Löschen</button>`, {
    beiOk: d => { pflicht(d); if (d._sig.leer()) throw new Error('Bitte unterschreiben.'); return { name: lesen(d).name, ...sigBinden(d._sig.striche(), 'pruefung:' + PID), sid: uid('u') }; }
  });
  if (ok) { setze({ unterschriften: { ...(hol(PID).unterschriften || {}), [r]: ok } }); UI.neuZeichnen(); }
};
document.addEventListener('click', e => { if (e.target.id === 'sigl') e.target.closest('dialog')._sig.loeschen(); });
new MutationObserver(() => { const c = document.querySelector('dialog #sigc'); if (c && !c.closest('dialog')._sig) c.closest('dialog')._sig = unterschriftFeld(c); }).observe(document.documentElement, { childList: true, subtree: true });

A.prVorschau = () => pruefungDrucken(hol(PID), false);
A.prAbbrechen = async () => {
  const p = hol(PID);
  // der Stand bleibt als „abgebrochen“ erhalten, zählt aber nicht (Quartal, Prüfzyklus)
  const g = await dialog('Prüfung abbrechen', `${folgenHtml([['bleibt', 'Bleibt gespeichert', 'Bisherige Eingaben und aufgenommene Mängel'], ['weg', 'Zählt nicht', 'Quartal und Melder gelten nicht als geprüft'], ['achtung', 'Endgültig', 'Diese Prüfung lässt sich später nicht fortsetzen'],
    F.ueDa(hol(p.anlage)) && !p.ue?.ohne && (p.ueab || []).some(z => !z.an) && ['vorher', 'Wieder anmelden', 'Die Übertragungseinrichtung (ÜE) ist noch abgemeldet']])}${felder([['grund', 'Grund', 'text']])}`, { okText: 'Prüfung abbrechen', abbrechen: 'Weiter prüfen', beiOk: d => lesen(d).grund || '–' });
  if (!g) return;
  speichere('pruefung', PID, { status: 'abgebrochen', abgebrochen: { grund: g, zeit: jetztIso(), von: S.benutzer.name } }); vorgangBeenden('pruefung', PID); internerAuftragFertig(PID);
  location.hash = F.echterAuftrag(p) ? `#/auftrag/${p.auftrag}/phase-${p.id}` : `#/anlage/${p.anlage}/pruefungen`;   // im Auftrag bleiben
};
/** Mängel, die beim Abschließen entstehen: [{ text, bezug, art }] aus Prüfpunkten, Matrix, Steuergruppen, Geräten, Bau, Netzteilen, fälligem Tausch und Textfeld.
 *  offene = Mängel, die an der Anlage offen bleiben: kein zweiter Mangel, wenn zum selben Bezug schon einer offen ist */
function neueMaengelVon(p, a, offene) {
  const datum = (p.tage || []).slice(-1)[0] || heute(), neu = [], offen = [...offene];
  const dazu = x => { neu.push(x); offen.push(x); };
  // kein zweiter Mangel, wenn zum selben Bezug schon einer offen ist
  const schonOffen = (bezug, art) => bezug.typ !== 'frei' && offen.some(m => m.bezug?.typ === bezug.typ && m.bezug?.id === bezug.id && (!art || !m.art || m.art === art));
  const mangel = (text, bezug, art = 'Defekt') => { if (!schonOffen(bezug, art)) dazu({ text, bezug, art: art || 'Defekt' }); };
  const B = F.bloecke(a, p.art, { p }).flatMap(b => b.punkte);
  for (const x of B) { const e = p.punkte?.[x.id]; if (e && F.KAT.mangelstatus.includes(e.e)) mangel(`${x.n}: ${e.e}${e.bem ? ' – ' + e.bem : ''}`, { typ: 'punkt', id: x.id, label: 'Prüfpunkt' }, e.e); }
  for (const s of a.steuer || []) { const e = p.steuer?.[s.id]; const ein = e && F.steuerEinheiten(s).filter(u => F.KAT.mangelstatus.includes(e.einheiten?.[u.n])).map(u => `Einheit ${u.n}${u.ort ? ' (' + u.ort + ')' : ''}: ${e.einheiten[u.n]}`); if (e && F.KAT.mangelstatus.includes(F.steuerGesamt(s, e))) mangel(`Steuergruppe ${s.gruppe}${s.art ? ' (' + s.art + ')' : ''}: ${ein?.length ? ein.join('; ') : e.e}${e.bem ? ' – ' + e.bem : ''}`, { typ: 'steuer', id: s.id, label: 'Steuergruppe ' + s.gruppe }, e.e); }
  if (F.typInfo(a.typ).melder) for (const x of MP.melderMaengel(melderListe(p, a), melderErg(p), offen, p.art || 'Wartung')) dazu({ text: x.text, bezug: x.bezug, art: 'Defekt' });   // Auftrag 13.12.2026: Mangel per Klick ohne Fenster
  for (const b of a.bereiche || []) { const e = p.bau?.[b.id]; if (e?.e === 'm') mangel(`Bauliche Änderung im Bereich ${b.name}${e.n ? ': ' + e.n : ''}`, { typ: 'bereich', id: b.id, label: 'Bereich ' + b.name }, 'Sonstiges'); }
  for (const r of geraeteZeilen(a)) { const e = p.geraete?.[r.key]; if (e && F.KAT.mangelstatus.includes(e.e)) mangel(`${r.seite} ${r.name}: ${e.e}${e.bem ? ' – ' + e.bem : ''}`, { typ: 'geraet', id: r.key, label: r.seite + ' ' + r.name }, e.e); }
  const mitNetz = F.notstromDa(a);
  if (mitNetz) for (const n of a.netz || []) {
    const w = p.netz?.[n.id] || {}, nn = { ...n, ...w }, h = F.ueberbrueckung(nn).h;
    if (h !== null && zahl(n.din) && h < zahl(n.din)) mangel(`${n.ort}: Überbrückungszeit nicht ausreichend (${komma(h, 1)} h von ${n.din} h)`, { typ: 'netz', id: n.id, label: 'Netzteil ' + n.ort }, null);
    if (F.akkuFaellig(nn, datum)) mangel(`${n.ort}: Akkutausch überfällig (fällig seit ${de(F.tauschAm(nn.einbau))})`, { typ: 'akku', id: n.id, label: 'Netzteil ' + n.ort }, 'Austausch erforderlich');
  }
  for (const x of F.melderTauschFaellig(a, datum)) mangel(`Meldertausch überfällig: MG ${x.mg}, Melder ${bereiche(x.nr)} (fällig seit ${de(x.seit)})`, { typ: 'tausch', id: 'mg' + x.mg, mg: x.mg, label: `MG ${x.mg}` }, 'Überaltert');
  for (const z of String(p.texte?.maengel || '').split(/\r?\n/)) if (z.trim() && !F.NICHTS.test(z.trim())) mangel(z.trim(), { typ: 'frei' });
  return neu;
}
A.prAbschliessen = async () => {
  if (hol(PID)?.zustand && !await sonderfaelleKlaeren(PID)) return;   // 16.12.2026 (2.2): freie Ergebnistexte zuerst klären (danach den neuen Stand lesen)
  const p = hol(PID), a = hol(p.anlage), l = luecken(p, a);
  if (!p.zustand) { toast('Bitte zuerst den Anlagenzustand wählen.', 'fehler'); return; }
  if (revSigFehlt(p)) { toast('Die Revision braucht eine neue Unterschrift des Technikers (unten bei „Unterschriften“).', 'fehler'); return; }
  if (mithoerenAktiv()) { toast('Bitte zuerst das Mithören der Schnittstelle beenden.', 'fehler'); return; }
  if ((p.ueab || []).some(z => z.ab && z.an && z.an <= z.ab)) { toast('Ab- und Anmeldung der ÜE: Die Anmeldung muss nach der Abmeldung liegen.', 'fehler'); return; }
  const hw = abschlussHinweise(p, a);
  const datum = (p.tage || []).slice(-1)[0] || heute();
  const N = neueMaengelVon(p, a, liste('mangel', m => m.anlage === a.id && F.istOffen(m) && !p.abgestellt?.[m.id]));
  if (!await frage('Prüfung abschließen', [['ok', 'Wird gesperrt', 'Protokoll', 'danach nur noch als neue Fassung (Revision) änderbar'], N.length && ['plus', 'Wird angelegt', [`${mehrzahl(N.length, 'neuer Mangel', 'neue Mängel')}:`, ...zeilenListe(N.map(m => m.text))]],
    l.length && ['vorher', 'Noch nicht ausgefüllt', offenZeilen(l)], ...hw.map(h => ['vorher', 'Bitte prüfen', h]), termineZeile(p.id)], 'Abschließen')) return;
  const neu = N.map(m => speichere('mangel', null, { anlage: a.id, pruefung: p.id, datum, von: (p.techniker || [S.benutzer.name])[0], text: m.text, art: m.art, bezug: m.bezug, status: 'offen', fotos: [] }));
  const fehlend = Object.fromEntries(F.fehlendePunkte(a, p.art, p).map(x => [x.id, { e: 'Nicht vorhanden', auto: true }]));      // im Protokoll nachvollziehbar
  const netzNeu = (a.netz || []).map(n => { const w = p.netz?.[n.id] || {}; return Object.keys(w).length ? { ...n, ...w } : n; });
  for (const [mid, x] of Object.entries(p.abgestellt || {})) if (hol(mid)) speichere('mangel', mid, { status: 'behoben', behoben: { ...x, pruefung: p.id } });
  speichere('anlage', a.id, { netz: netzNeu });              // Messwerte und Einbaudatum in die Netzteildaten übernehmen
  const ab = abgleich(p, a);
  const plausEnde = plausStand(prPlaus(p, a), p.abw);
  // angezeigte Vorbelegungen (Schnittstelle, Bedienfelder aus den Anlagendaten) gehören mit ins Protokoll
  const zusatzEnde = { ...(p.zusatz || {}) };
  for (const [k] of zusatzFelder(a, 'w3')) if (zusatzEnde[k] == null) { const v = k === 'schnittstelle' ? a.schnittstelle : k === 'standorte' ? a.bedienfelder : ''; if (v) zusatzEnde[k] = v; }
  const revF = revAbschlussFelder(p);
  if (inRev(p)) { const U = { ...(p.unterschriften || {}) }; for (const r of Object.keys(U)) if (sigAlt(p, U[r])) delete U[r]; revF.unterschriften = U; }   // Unterschriften der früheren Fassung gelten nicht für die neue
  speichere('pruefung', p.id, { ...revF, punkte: { ...fehlend, ...(p.punkte || {}) }, status: 'abgeschlossen', abgeschlossen: jetztIso(), datum, neueMaengel: [...(inRev(p) ? p.neueMaengel || [] : []), ...neu], plaus: plausEnde, hinweise: hw, zusatz: zusatzEnde, abgleich: ab ? { zahl: ab.zahl, ereignisse: ab.ereignisse } : null, bloeckeListe: F.bloecke(a, p.art, { alle: true }).map(b => ({ titel: b.titel, punkte: b.punkte.map(x => ({ id: x.id, n: x.n })) })) });
  // Lastenheft 16.12.2026 (2.8, 5.0): das Protokoll ist das Dokument „Prüf- und Wartungsprotokoll“ (versiegelt, PDF an der Anlage, Unterschriften nachholbar); p.protokoll gibt es nur bei älteren Prüfungen
  const did = await pruefprotokollAblegen(p.id, { notiz: inRev(p) ? 'Revision der Prüfung' : '' });
  termineErledigen('vorgang', p.id);
  vorgangBeenden('pruefung', p.id); vorgangAlleBeenden('pruefung', p.id); internerAuftragFertig(p.id);   // offenen Vor-Ort-Eintrag von heute schließen (Spec C), bei eigenständiger Prüfung auch fremde offene
  // nur die Wartung bzw. Inspektion dieser Anlage; andere Arbeiten desselben Termins bleiben offen (30.12.2026)
  const abhaken = (t, w) => { const f = AR.erledigen(t, w); if (Object.keys(f).length) speichere('termin', t.id, f); };
  if (p.termin && hol(p.termin)) abhaken(hol(p.termin), { anlage: a.id, pruefung: true });
  for (const t of F.quartalsTermine(a.id, p.jahr, p.quartal)) abhaken(t, { ids: F.quartalsArbeiten(t, a.id, p.jahr, p.quartal).map(x => x.id) });
  toast('Prüfung abgeschlossen.' + (neu.length ? ` ${mehrzahl(neu.length, 'Mangel', 'Mängel')} angelegt.` : ''));
  UI.neuZeichnen();
  if (did) await (await import('./dokumenteditor.js')).unterschreiben(did);   // Unterschriftsfrage; später nachholbar
  UI.neuZeichnen();
};
/** Dokument „Prüf- und Wartungsprotokoll“ einer Prüfung (neuester Stand) */
export function pruefprotokollVon(pid) {
  const alle = () => liste('dokument', d => d.pruefung === pid && d.art === 'pruefprotokoll' && !d.geloescht);
  // 5.0: zwei offline auf verschiedenen Geräten abgeschlossene Prüfungen legen je ein Protokoll an → das spätere wird nächster Stand (wie IBN)
  const W = alle().filter(d => !d.vorgaenger && !d.reihe).sort(DST.nachZeit);
  for (let i = 1; i < W.length; i++) { const z = DST.zweiteFassung(W[i - 1], W[i]); if (z) speichere('dokument', z.haupt.id, z.felder); }
  return alle().sort((x, y) => (+y.rev || 0) - (+x.rev || 0) || DST.nachZeit(y, x))[0] || null;
}
/** Protokoll aus den Prüfdaten als Dokument ablegen und fertigstellen (Siegel, PDF). Gibt es schon eins (Revision, Storno), entsteht ein neuer Stand. → Kennung */
export async function pruefprotokollAblegen(pid, { notiz = '', id: festeId = null } = {}) {
  const p = hol(pid), a = hol(p.anlage), DE = await import('./dokumenteditor.js'), T = pruefungTeile(p), alt = pruefprotokollVon(pid);
  const daten = { art: 'pruefprotokoll', titel: T.titel, kopf: DE.kopfVon(a, p.auftrag ? hol(p.auftrag) : null, p.art),
    bloecke: [{ art: 'kopfdaten', zusatz: T.angaben }, { art: 'html', html: T.inhalt }, { art: 'unterschrift', rollen: ['Prüfer', 'Betreiber'] }] };
  const id = alt ? speichere('dokument', festeId, { ...DST.neuerStand(alt, { neuErzeugt: daten, notiz, von: S.benutzer.name, datum: heute() }), zeit: jetztIso(), von: S.benutzer.name })
    : speichere('dokument', null, { anlage: a.id, pruefung: pid, ...daten, zeit: jetztIso(), angelegt: Date.now(), von: S.benutzer.name });
  const r = await DE.dokFertigstellen(id); if (!r.ok) toast(r.meldung, 'fehler');
  return id;
}
A.prProtokollAuf = async () => { const d = pruefprotokollVon(PID); if (d) location.hash = (await import('./dokumenteditor.js')).dokLink(d.id); };

// ---------------------------------------------------------------- abgeschlossen / storniert
/** Knöpfe einer abgeschlossenen Prüfung (Kopf des Schritts) */
export function abgeschlossenKnoepfe(p) { PID = p.id; return `<button class="b primaer" data-a="prDruck"${protokollSperre(p)}>Drucken / PDF</button><button class="b" data-a="mailProtokoll" data-art="pruefung" data-id="${p.id}"${protokollSperre(p)}>Per E-Mail …</button>${revKnopf('pruefung', p)}${F.darf(2) && !p.storno && !p.importiert && p.status === 'abgeschlossen' ? '<button class="b gefahr" data-a="prStorno">Stornieren</button>' : ''}`; }
function abgeschlossenAnsicht(el, p, a) {
  el.innerHTML = `${revFassungen('pruefung', p)}${protokollNeuHinweis(p)}
    ${p.storno ? `<p class="hinweis">Storniert am ${de(p.storno.datum)} von ${esc(p.storno.von)}: ${esc(p.storno.grund)}</p>` : ''}
    ${p.status === 'abgebrochen' ? `<p class="hinweis">Abgebrochen am ${de(p.abgebrochen?.zeit)} von ${esc(p.abgebrochen?.von || '')}: ${esc(p.abgebrochen?.grund || '')}. Der Stand ist nur zur Ansicht und zählt nicht.</p>` : ''}
    ${hol(p.auftrag || '') ? '' : zeitenFuer('pruefung', p.id, true)}
    <iframe class="protokoll" title="Protokoll" sandbox="allow-same-origin"></iframe>`;
  const d = p.status !== 'abgeschlossen' ? null : pruefprotokollVon(p.id), f = $('iframe.protokoll');
  if (d && f) {   // Lastenheft 16.12.2026 (2.8): Protokoll ist das Dokument
    const st = { entwurf: 'in Bearbeitung', versiegelt: 'fertig, noch ohne Unterschrift', teilweise: 'fertig, Unterschriften teilweise', vollstaendig: 'fertig und unterschrieben', ungueltig: 'Unterschrift ungültig' }[dokStand(d)];
    f.insertAdjacentHTML('beforebegin', `<div class="karte" id="pr-protokoll"><h3>Protokoll</h3><p><a href="#" data-a="prProtokollAuf">${esc(d.titel)}</a>${d.rev ? ` <small class="mut">${esc(DST.revText(d.rev))}</small>` : ''} · <span class="mut">${esc(st || '')}</span></p></div>`);
  }
  if (f?.isConnected) f.srcdoc = p.protokoll || pruefungHtml(p);   // Prüfdaten-Ansicht wie bisher; 5.0: ohne gespeichertes HTML aus den (abgeschlossen unveränderlichen) Prüfdaten
  protokollNeuErzeugen('pruefung', p);    // nach einem zweiten Abschluss (P4.4)
}
A.prDruck = () => { const p = hol(PID); if (!protokollGesperrt(p)) pruefungDrucken(p, true); };
A.prStorno = async () => {
  const g = await dialog('Protokoll stornieren', `<p>Für falsch gespeicherte Protokolle.</p>${folgenHtml([['weg', 'Wird ungültig', 'Protokoll', 'bleibt im Archiv'], ['anders', 'Wird zurückgesetzt', 'Quartal der Anlage', 'die Prüfung gilt wieder als nicht gemacht'], ['achtung', 'Danach prüfen', 'Mängel aus dieser Prüfung', 'sie bleiben bestehen']])}${felder([['grund', 'Begründung', 'textlang', { pflicht: true }]])}`, { okText: 'Stornieren', gefahr: true, beiOk: d => { pflicht(d); return lesen(d).grund; } });
  if (g) { speichere('pruefung', PID, { storno: { grund: g, datum: heute(), von: S.benutzer.name } }); if (pruefprotokollVon(PID)) await pruefprotokollAblegen(PID, { notiz: 'Storno: ' + g }); UI.neuZeichnen(); }   // 16.12.2026 (2.8): neuer Stand mit Storno-Vermerk
};
