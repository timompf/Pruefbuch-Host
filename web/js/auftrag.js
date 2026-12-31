// BMA Servicebuch – Auftrag mit Phasen (1.9.0, Spec B1–B3; Lastenheft 16.12.2026, 1.0b): Reiter Übersicht · Bericht · Zeiten · Material · Aufgaben ·
// je Phase ein Reiter · Dokumente · Pläne · Termine. Bericht, Zeiten, Material und Aufgaben gehören dem Auftrag, mit Spalte und Filter „Phase“.
// Route #/auftrag/<id>/<reiter>[/<abschnitt>]. Die Phasenreiter binden die bisherigen Vorgangsseiten (Einsatz, IBN, Prüfung) als Abschnitte ein.
import { seitenName } from './appleiste.js';
import * as ABL from './auftragablage.js';
import { A, UI, $, esc, de, heute, komma, uid, dialog, felder, lesen, pflicht } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, listeVon, speichere } from './speicher.js';
import * as AS from './auftragsammlung.js';
import * as F from './fach.js';
import * as LO from './loeschen.js';
import * as SL from './schrittloeschen.js';
import * as ZW from './zuweisung.js';
import { technikerText } from './zuweisungui.js';
import { jeAnlageZeichnen } from './jeanlage.js';
import * as BU from './buchung.js';
import * as PH from './phasen.js';
import * as KT from './kontakte.js';
import { istDringend } from './meinliste.js';
import { kontaktFunktion } from './stamm.js';
// statisch geladen: der Auftrag zeichnet in einem Zug (kein Zwischenstand nach dem Speichern)
import * as AB from './auftragsbuch.js';
import * as TE from './termine.js';
import { kommende, terminKurz } from './terminzeit.js';
import { arbeitenVon } from './arbeiten.js';
import * as PE from './planeditor.js';
import * as OZ from './ohnezuweisung.js';
import * as PT from './phasenteile.js';
import * as AU from './anhaengeui.js';
import * as NU from './notizenui.js';
import * as ES from './einsatz.js';
import * as IB from './ibn.js';
import * as K from './kette.js';
import { mitStand, zeitenVorOrt } from './schrittstand.js';
import * as HE from './heute.js';
import * as AL from './ablaufleiste.js';
import * as AN from './auftragsnav.js';
import * as KD from './kunde.js';
import { blattZeichnen } from './auftragsblatt.js';
import * as AA from './abschlussauftrag.js';
import * as PR from './pruefung.js';
import * as AF from './abschlussanfrage.js';
import { HANDY, istHandy } from './breite.js';
import { voKnopf, zeitenFuer } from './vorortui.js';

/** Vorgänge des Auftrags als Phasen (Einsätze und Prüfungen) */
export function phasenVon(auftragId) {
  const V = [...listeVon('einsatz', 'auftrag', auftragId).map(e => ({ ...e, quelle: 'einsatz' })), ...listeVon('pruefung', 'auftrag', auftragId).map(p => ({ ...p, quelle: 'pruefung' }))];
  return PH.phasenDesAuftrags(auftragId, V, F.anlagenKennung(auftragId));
}
/** Phasen mit dem, was die Kette für ihren Stand braucht: aktiv (Zeit vor Ort oder Bericht erfasst), pausiert, ende */
export function phasenMitStand(au, P = phasenVon(au.id)) {
  const VO = zeitenVorOrt(au);
  return P.map(p => mitStand(p, VO));
}
/** Kette des Auftrags aus den lokalen Daten; Einträge mit Vorgang heißen wie ihre Phase („Errichtung (alt) 2“) */
export function ketteVon(au, P = phasenVon(au.id)) {
  const I = new Set(P.map(p => p.id)), D = liste('dokument', d => !d.weg && (d.auftrag === au.id || I.has(d.pruefung) || I.has(d.vorgang)));
  const mehrere = F.mehrereAnlagen(au, P), AK = F.anlagenKennung(au.id);
  return K.kette({ auftrag: au, phasen: phasenMitStand(au, P), dokumente: D, fertig: F.auftragFertig(au), arbeitOffen: listeVon('aufgabe', 'auftrag', au.id, x => !x.erledigt && !x.vorgang).length + listeVon('buchung', 'auftrag', au.id, b => b.nachweis !== 'nachgewiesen').length })
    .map(s => { const p = s.vorgang && s.stand !== 'fehlt' ? P.find(x => x.id === s.vorgang) : null, aid = OHNE.includes(s.art) ? '' : p ? p.anlage || '' : au['sch_' + s.id]?.anlage || au.anlage || F.auftragAnlagen(au)[0] || '',      // anlage: '' = ganzer Auftrag; ort: bei mehreren Anlagen nennt jeder Schritt seine; voll: Name für Listen ohne diese Gliederung
        a = mehrere && aid && hol(aid), nm = p ? PH.reiterName(p) : s.name;
      return { ...s, anlage: aid, name: nm, voll: mehrere && aid ? `${nm} · ${AK.name(aid)}` : nm, ...(p?.status === 'abgebrochen' ? { abgebrochen: true } : {}), ...(a ? { ort: F.anlageTitel(a, true) } : {}) }; });
}
/** Anlagen, nach denen Leiste und Übersicht gliedern: die des Auftrags, dahinter andere, an denen Vorgänge hängen (fremd); leer, wenn es nur eine gibt */
export function anlagenDerKette(au, KE) {
  const AN = F.auftragAnlagen(au), L = [...AN, ...new Set(KE.map(s => s.anlage).filter(x => x && !AN.includes(x)))];
  return L.length < 2 ? [] : L.map(id => ({ id, name: hol(id) ? F.anlageTitel(hol(id), true) : 'Anlage nicht verfügbar', kurz: hol(id)?.anr || '', fremd: !AN.includes(id), fehlt: !hol(id) }));
}
/** Ablaufstand des Auftrags (geplant · arbeit · pausiert · gemeldet · abgeschlossen) – vom Programm berechnet */
export const ablaufstandVon = (au, P = phasenVon(au.id)) => K.ablaufstand({ auftrag: au, phasen: phasenMitStand(au, P), fertig: F.auftragFertig(au) });
let MIT_NEU = false, EINZEL = false;      // zeigt die Ablaufleiste „＋“ (Schritt anlegen)? Dann entfällt der zweite Weg im Schrittkopf und in der Karte „Schritte“
/** Marke mit dem Ablaufstand – überall dieselbe (Kopf des Auftrags, Auftragsliste, Mein Bereich) */
export const standMarke = (au, P, id = '') => { const st = ablaufstandVon(au, P); return `<span class="marke ${K.ABLAUF_FARBE[st]} au-ablaufstand"${id ? ` id="${id}"` : ''} data-stand="${st}">${esc(K.ABLAUF_NAMEN[st])}</span>`; };
/** Marke eines Schritts (29.12.2026): dieselben Wörter und Farben wie in der Leiste links – geplant, läuft, pausiert, fertig */
const schrittMarke = (s, p = null) => p?.status === 'abgebrochen' ? '<span class="marke grau">abgebrochen</span>' : `<span class="marke ${K.STAND_FARBE[s.stand] || 'grau'}" data-stand="${esc(s.stand)}">${esc(K.STAND_NAMEN[s.stand] || s.stand)}</span>`;
/** Neben dem Stand im Titel: „dringend“ (Regel wie in „Mein Bereich“) und die Frist */
export const fristMarken = au => { const zu = F.auftragFertig(au); return `${!zu && istDringend(au, heute()) ? ' <span class="marke rot au-dringend">dringend</span>' : ''}${au.frist ? ` <small class="au-frist ${au.frist < heute() && !zu ? 'fehler' : 'mut'}">Frist ${de(au.frist)}</small>` : ''}`; };

/** Statuspunkt einer Phase: ● abgeschlossen (grün), ◐ offen (blau), ○ ohne Datum (grau) */
const punkt = p => !p ? '' : p.status === 'abgeschlossen' ? 'phst gruen' : !p.datum || p.status === 'abgebrochen' ? 'phst grau' : 'phst blau';   // Statuspunkt als ::before (kein Text im Link)
let LAUF = 0;   // jüngster Aufbau: ein älterer, noch ladender Aufbau zeichnet nicht mehr (die eingebetteten Seiten suchen ihre Elemente im ganzen Dokument)
const aktuell = n => n === LAUF;
export async function auftragSeite(el, id, reiter, abschnitt, eigen = null) {   // eigen: Plan, Blockschaltbild oder Dokument im Rahmen des Auftrags (Liste 13.12.2026)
  if (id === '-') return ohneAuftrag(el, reiter, abschnitt, eigen);   // 1.0b: älterer Vorgang ohne Auftrag
  if (reiter === 'gesamt' && !eigen) { location.replace(`#/auftrag/${id}/zeiten`); return; }   // 1.0b: „Gesamt“ ist in Zeiten, Material, Aufgaben aufgegangen
  const lauf = ++LAUF, au = hol(id);
  if (!au) { el.innerHTML = '<h1>Auftrag nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  const r = PH.auftragRoute(id, reiter, abschnitt), P = phasenVon(id);
  const ph = r.vorgang ? P.find(x => x.id === r.vorgang) : null;
  if (r.vorgang && !ph && !eigen) { location.replace(`#/auftrag/${id}`); return; }
  // Auftragskette Stufe 1: Gruppe = Eintrag der Kette (Auftrag · Schritte · Abschluss); seit 20.12.2026 als Navigationsleiste links
  const KE = ketteVon(au, P), hatDoku = KE.some(s => s.art === 'doku'), ARB = ['bericht', 'zeiten', 'material', 'aufgaben', 'anlagen'];
  const aktiv = ph ? 'phase-' + ph.id : r.schritt ? r.reiter : ARB.includes(r.reiter) ? 'arbeiten' : r.reiter === 'dokumente' && hatDoku ? 'dokumente' : 'uebersicht';
  const einzel = !!au.intern && P.length === 1;      // interner Auftrag mit einem Vorgang (Wartung, Störung ohne Auftrag): der Vorgang ist die Seite
  const aktivG = einzel && aktiv === 'dokumente' ? 'uebersicht' : aktiv;
  const an0 = hol(ph?.anlage || au.anlage), ob0 = an0?.objekt ? hol(an0.objekt) : null;
  const ortTitel = [ob0?.name, an0 ? F.anlageTitel(an0, true) : ''].filter(Boolean).join(' · ');
  const titel = einzel && ph ? `${esc(PH.reiterName(ph))} <small class="mut" title="${esc(ortTitel)}">${esc(ortTitel)}</small>` : `${au.intern ? 'Interner Auftrag' : 'Auftrag'} ${esc(au.nummer || '')} <small class="mut" title="${esc(au.titel || '')}">${esc(au.titel || '')}</small>`;
  // Leiste oben am Handy (Aufbau „Wie die App“): Name des Auftrags, darunter Kunde und Objekt; aus einem Schritt geht es zurück in den Auftrag
  const name = { titel: einzel && ph ? PH.reiterName(ph) : `${au.intern ? 'Interner Auftrag' : 'Auftrag'} ${au.nummer || ''}${au.titel ? ' · ' + au.titel : ''}`,
    unter: [(an0 ? F.vertragskundeVon(an0) : null)?.name || F.auftragskundeVon(au)?.name, ob0?.name].filter(Boolean).join(' · '),
    ...(ph && !einzel ? { zu: `#/auftrag/${id}`, zuText: `Auftrag ${au.nummer || ''}`.trim() } : { zu: '#/vorgaenge', zuText: 'Vorgänge' }) };
  EINZEL = einzel;
  MIT_NEU = !einzel && F.darf(1) && F.darfTaetig('auftraege') && !F.auftragFertig(au);      // Teil F: „＋ Schritt anlegen“ am Ende der Leiste
  // Navigationsleiste links (Entwurf 2026-12-20): Gruppen Auftrag · Arbeiten · Phasen · Schritte, darunter die Abschnitte
  const abschnitteVon = vid => { const p = P.find(x => x.id === vid); if (!p) return null; const T = PH.teilen(p.art);
    return T; };
  const NAL = einzel ? [] : anlagenDerKette(au, KE);
  const NG = AN.gruppen({ auId: id, kette: KE, anlagen: NAL, aktiv: aktivG, abschnitt: ph ? PH.abschnittZiel(ph.art, r.abschnitt).aktiv || '' : '', reiter: r.reiter, abschnitteVon, offenVon, letzterVon, namen: PH.ABSCHNITT_NAMEN, hatDoku, einzel, mitAnlagen: F.auftragAnlagen(au).length > 1, notizen: NU.zahl('auftrag', id), anhaenge: AU.zahl(id) });
  AL.merken(id);
  HE.gesehenMerken(id);      // Kennzeichen „neu“ im Mein Bereich: dieser Auftrag wurde auf diesem Gerät geöffnet (sofort, nicht erst nach einem dynamischen Import)
  el.innerHTML = `<p class="pfad nurpc"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Auftrag ${esc(au.nummer || '')}</p>
    <div class="titelzeile auftragsseite-titel"><h1>${seitenName(titel, name)} ${einzel && ph ? '' : standMarke(au, P, 'au-stand') + fristMarken(au)}</h1><div class="knopfreihe">${ph || r.reiter === 'notizen' ? '' : NU.knopf('auftrag', id, AUFTRAG_ORT[r.reiter] || '')}${F.auftragFertig(au) ? '' : ph ? voKnopf(ph.quelle, ph.id) : voKnopf('auftrag', id)}</div></div>
    <div class="auftragsseite mit-nav">${AN.html({ gruppen: NG, merk: AL.merk(id), neu: MIT_NEU, auId: id, anlagen: NAL, nummer: ph && !einzel ? name.zuText : '' })}
    <div class="au-rechts">${r.reiter === 'schritt-abschluss' ? '' : AA.zurueckZeile(au)}${OZ.hinweis(au.id)}<section class="inhalt" id="au-inhalt"></section></div></div>`;
  AL.inSichtHolen($('#au-ablauf', el), id);
  const NK = AN.kopf(NG); document.title = [...new Set([NK.abschnitt, NK.gruppe === 'Auftrag' ? '' : NK.gruppe, NK.ort, `Auftrag ${au.nummer || au.titel || ''}`.trim()])].filter(Boolean).join(' · ') + ' – BMA Servicebuch';
  const c = $('#au-inhalt'); if (r.reiter !== 'anhaenge') AU.zahlLaden(au, P);
  if (ph) return phaseZeichnen(c, au, ph, r.abschnitt, lauf, KE.find(s => s.vorgang === ph.id), eigen);
  if (eigen) return eigen(c, au);
  if (r.schritt) return schrittZeichnen(c, au, KE.find(x => x.id === r.schritt), P);
  if (r.reiter === 'uebersicht') { uebersicht(c, au, P, AB); return; }
  if (r.reiter === 'notizen') { c.innerHTML = NU.karte('auftrag', id, 'alle', { eid: 'au-notizen', titel: 'Notizen', ebene: 2, mitZiel: true, ziel: r.abschnitt }); return; }
  if (r.reiter === 'anhaenge') return AU.anhaengeSeite(c, au, P);
  if (r.reiter === 'termine') { TE.termineZeichnen(c, au, P); return; }
  if (r.reiter === 'plaene') { planeZeichnen(c, au, PE); return; }
  if (['bericht', 'zeiten', 'material', 'aufgaben'].includes(r.reiter)) return auftragAbschnitt(c, au, P, r.reiter, r.abschnitt);
  if (r.reiter === 'anlagen') return jeAnlageZeichnen(c, au, P, berichteVon(au, P));
  if (r.reiter === 'dokumente') return dokumenteZeichnen(c, au, P);
}

/** Offene Punkte je Abschnitt für die Leiste: laufende Prüfungen, dazu die Checkliste der Aufschaltung. Übergabe und Unterweisung zählen nicht:
 *  Dort sind die Punkte vorangehakt, Abgewähltes ist Absicht. */
const offenVon = (vid, k) => {
  const p = hol(vid), a = p && hol(p.anlage); if (!a || p.status === 'abgeschlossen' || p.status === 'abgebrochen') return null;
  if (p.art === 'aufschaltung') return k === 'checkliste' && F.ckListeVon(p) ? F.ckStand(p).flatMap(g => g.punkte).filter(x => !x.an).length : null;
  return p.status !== 'laufend' ? null : F.ibnArt(p.art) ? IB.offenImAbschnitt(p, a, k) : PR.offenImAbschnitt(p, a, k);
};

/** Letzter Schritt eines Abschnitts mit mehreren Schritten (Prüfschritte der Wartung, Prüfpunkte der Inbetriebnahme): dort beginnt das Blättern rückwärts */
const letzterVon = (vid, k) => {
  const p = hol(vid), a = p && hol(p.anlage); if (!a || p.status !== 'laufend' || k !== 'schritte' && k !== 'pruefpunkte') return null;
  return (k === 'schritte' ? PR.schritte(p, a).filter(s => s[0] !== 'maengel' && s[0] !== 'abschluss') : IB.reiter(p, a).filter(x => x[2] === 'Prüfpunkte')).at(-1)?.slice(0, 2) || null;
};

/** Name der Stelle, an der man gerade ist – steht an einer dort eingetragenen Notiz („Netzteile und Akkus“) */
const AUFTRAG_ORT = { bericht: 'Bericht', zeiten: 'Zeiten', material: 'Material', aufgaben: 'Aufgaben', dokumente: 'Dokumente', termine: 'Termine', plaene: 'Pläne', anhaenge: 'Anhänge', 'schritt-abschluss': 'Abschluss' };
function ortVon(ph, z) {
  const p = hol(ph.id), a = hol(ph.anlage);
  if (p && a && ph.quelle === 'pruefung' && ['schritte', 'pruefpunkte'].includes(z.aktiv)) {      // Schritte der Wartung bzw. Abschnitte der Prüfpunkte
    const L = F.ibnArt(p.art) ? IB.reiter(p, a) : PR.schritte(p, a), s = L.find(x => z.schritt === '__punkte' ? x[2] === 'Prüfpunkte' : x[0] === z.schritt) || (z.aktiv === 'schritte' ? L[0] : null);
    if (s) return s[1];
  }
  return PH.ABSCHNITT_NAMEN[z.aktiv] || '';
}
/** Phase (Spec 2026-12-11, B1/B2): kompakter Kopf mit den Knöpfen des Vorgangs, darunter der Abschnitt; die Abschnitte stehen in der Navigationsleiste links.
 *  eigen: Plan, Blockschaltbild oder Dokument statt des Abschnitts – der Kopf des Schritts bleibt stehen (30.12.2026) */
async function phaseZeichnen(c, au, ph, abschnitt, lauf, s = null, eigen = null) {
  let z0 = PH.abschnittZiel(ph.art, abschnitt); const ohne = au.id === '-';      // ohne: Vorgang ohne Auftrag – keine Wege in einen Auftrag
  if (z0.ebene === 'auftrag' && (eigen || ohne)) z0 = PH.abschnittZiel(ph.art, '');
  if (z0.ebene === 'auftrag') { location.replace(`#/auftrag/${au.id}/${z0.abschnitt}/${ph.id}`); return; }   // 1.0b: Zeiten, Material, Aufgaben am Auftrag
  const z = z0, basis = `#/auftrag/${au.id}/phase-${ph.id}`, a = hol(ph.anlage);
  const k = F.vertragskundeVon(a) || F.auftragskundeVon(au), ob = a?.objekt ? hol(a.objekt) : null;
  const tab = ['ibn', 'unterweisung', 'uebergabe'].includes(ph.art) || (ph.art === 'aufschaltung' && F.ckListeVon(hol(ph.id)) === 'ibn') ? F.tabVon(hol(ph.id)) : null;
  // Kopf (29.12.2026: eine Zeile, damit die Arbeit weiter oben beginnt): Stand, Datum, Anlage, TAB, rechts daneben „Kunde“, „Notizen“, „＋ Schritt“ und die
  // Knöpfe des Vorgangs mit „⋯“ am Ende. Kunde, Objekt und Techniker stehen im Hinweistext und hinter „Kunde“. Im internen Auftrag mit einem Vorgang steht der Name schon im Seitentitel.
  const wer = [[k?.name, ob?.name].filter(Boolean).join(' › '), [].concat(ph.techniker || []).join(', ')].filter(Boolean).join(' · ');
  const info = [de(ph.datum), EINZEL || !a ? '' : esc(F.anlageTitel(a, true))].filter(Boolean).join(' · ');
  c.innerHTML = `<div class="phasenkopf karte${EINZEL ? ' einzel' : ''}"><div class="pk-zeile pk-kopf">${EINZEL ? '' : `<h2 title="${esc([PH.reiterName(ph), ph.titel].filter(Boolean).join(' – '))}">${esc(PH.reiterName(ph)).replace(/\S+ \d+$/, '<span class="pk-nr">$&</span>')}${ph.titel && ph.titel !== PH.reiterName(ph) ? ` <small class="mut">${esc(ph.titel)}</small>` : ''}</h2>`}${schrittMarke(s || { stand: K.phasenStand({ ...ph, anfrage: AF.offen(hol(ph.id)) }) }, ph)}
      <span class="mut pk-info" title="${info}${esc(wer ? ' · ' + wer : '')}">${info}</span>${tab ? `<span class="pk-tab mut klein">TAB: ${ph.art === 'ibn' ? esc(tab.profil.id === 'keine' ? 'keine' : tab.profil.name) : `<a href="${basis}/checkliste">${esc(tab.profil.id === 'keine' ? 'keine gewählt' : tab.profil.name)}</a>`}</span>` : ''}</div>
      <div class="pk-knoepfe"><div class="pk-neben"><button type="button" class="b" id="ph-kunde" data-a="phKunde" data-anlage="${esc(ph.anlage || '')}" data-au="${ohne ? '' : esc(au.id)}" title="Kunde, Objekt und Ansprechpartner vor Ort">Kunde</button>${NU.knopf(ph.quelle, ph.id, ortVon(ph, z))}${MIT_NEU || ohne ? '' : PT.folgeKarte(au, ph)}</div><div class="knopfreihe" id="ph-knoepfe"></div></div>
      ${ohne || (PH.ABSCHNITTE[ph.art] || PH.ABSCHNITTE.errichtung).includes('ueberblick') ? '' : PT.kennzahlenHtml(au, ph)}</div>
    <div class="phase-inhalt" id="ph-inhalt"></div>`;
  const d = $('#ph-inhalt'), v = hol(ph.id), kn = $('#ph-knoepfe');   // Knöpfe des Vorgangs im Kopf, in jedem Abschnitt gleich (B1)
  if (kn && ph.quelle === 'pruefung' && v) kn.innerHTML = F.ibnArt(v.art) ? IB.ibnKnoepfe(v) : v.status === 'laufend' ? PR.pruefungKnoepfe(v) : PR.abgeschlossenKnoepfe(v);
  if (kn && ph.quelle === 'einsatz' && v) kn.innerHTML = ES.einsatzKnoepfe(v);
  const weg = kn && v ? SL.menuepunkt(ohne ? '' : au.id, ph.id) : '';      // „Schritt löschen“ (30.12.2026): letzter Punkt unter „⋯“
  if (weg) { if (!$(':scope > details.mehr.punkte', kn)) kn.insertAdjacentHTML('beforeend', '<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen">⋯</summary><div class="mehr-liste"></div></details>'); $(':scope > details.mehr.punkte .mehr-liste', kn).insertAdjacentHTML('beforeend', weg); }
  if (istHandy()) kopfKompakt($('.phasenkopf', c), v?.status === 'laufend' || v?.status === 'offen' || !v);
  if (eigen) return eigen(d, au);
  if (z.ziel === 'vorgang') { vorgangZeichnen(d, ph, z.schritt); return ueberschriften(d); }
  if (!await PT.zeichnen(d, au, ph, z.abschnitt)) d.innerHTML = `<h3>${esc(PH.ABSCHNITT_NAMEN[z.abschnitt])}</h3><p class="leer">Dieser Abschnitt folgt.</p>`;
}
// „Mehr“ schließen: siehe leiste.js

/** Handy (21.12.2026, Zeit seit 30.12.2026): der Kopf des Schritts ist eine Zeile – Stand links, „Zeit“, „Notizen“ und „⋯“ rechts. Name des Schritts und Nummer des
 *  Auftrags nennt die Leiste „Abschnitte“ darüber; beide Überschriften bleiben zum Vorlesen (im internen Auftrag mit einem Vorgang bleibt der Seitentitel). Darunter liegen „Kunde“, „＋ Schritt“ und bei laufenden
 *  Schritten auch „Protokoll ansehen“; ist der Schritt fertig, bleiben Drucken und E-Mail als Knöpfe stehen. Dieselben Knöpfe wie am PC, nur umgehängt. */
function kopfKompakt(kopf, laeuft) {
  const kn = $('#ph-knoepfe', kopf), folge = $('#ph-folge', kopf); let m = $(':scope > details.mehr.punkte', kn);
  if (!m) { m = document.createElement('details'); m.className = 'mehr punkte'; m.innerHTML = '<summary title="Weitere Aktionen">⋯</summary><div class="mehr-liste"></div>'; }
  $('summary', m).setAttribute('aria-label', 'Weitere Aktionen');
  const F1 = folge ? [...folge.querySelectorAll('.mehr-liste > *')] : []; F1.forEach(x => { x.textContent = '＋ ' + x.textContent; }); folge?.remove();
  $('.mehr-liste', m).prepend($('#ph-kunde', kopf), ...(laeuft ? kn.querySelectorAll(':scope > .b') : []), ...F1);
  kopf.classList.add('kompakt'); 
  const titel = EINZEL ? null : $('.auftragsseite-titel'); titel?.classList.add('nur-vorlesen'); $('h2', kopf)?.classList.add('nur-vorlesen');
  $('.pk-kopf', kopf).append(...[titel && $('.vo-knopf', titel), $('.nz-knopf', kopf), m].filter(Boolean));
  if (!kn.children.length) $('.pk-knoepfe', kopf).remove();
}
if (typeof matchMedia === 'function') matchMedia(HANDY).addEventListener?.('change', () => { if ($('.phasenkopf,#au-stunden,#au-material')) UI.neuZeichnen(); });

/** Kleine Übersicht der wichtigen Kundendaten (Vorgabe 18.12.2026): hinter dem Knopf „Kunde“ im Kopf jedes Schritts, nicht auf jeder Seite ausgeschrieben */
A.phKunde = el => {
  const a = hol(el.dataset.anlage), au = el.dataset.au ? hol(el.dataset.au) : null, o = a?.objekt ? hol(a.objekt) : null, k = (a && F.vertragskundeVon(a)) || (au && F.auftragskundeVon(au)) || (a && F.kundeVon(a)) || null;
  dialog('Kunde und Objekt', `<div class="vorort" id="ph-kundenuebersicht">${KD.kundenteilHtml({ anlage: a, objekt: o, kunde: k })}</div>`, { knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' });
};
/** Seite eines Schritts ohne eigenen Vorgang: Abschluss, geplante Inbetriebnahme/Meldertausch, Schritt mit nicht erreichbarem Vorgang */
function schrittZeichnen(c, au, s, P) {
  if (!s) { location.replace(`#/auftrag/${au.id}`); return; }
  const sch = au['sch_' + s.id] || {}, a = hol(sch.anlage || au.anlage), kann = F.darf(1) && !F.auftragFertig(au);
  if (s.stand === 'fehlt') { c.innerHTML = `<div class="karte" id="au-schritt"><h2>${esc(s.name)}</h2><p class="hinweis">Dieser Vorgang ist hier nicht verfügbar: gelöscht oder Anlage nicht für dich freigegeben.</p><div class="knopfreihe links">${SL.knopf(au, s.id, 'Schritt aus dem Auftrag löschen …', 'b')}</div></div>`; return; }
  if (K.PRUEF_SCHRITTE.includes(s.art)) {
    const v = s.art === 'ibn' ? 'inbetriebnahme' : s.art, darf = kann && a && F.darfStarten(v, a, au.id), weg = SL.knopf(au, s.id);
    c.innerHTML = `<div class="karte" id="au-schritt"><div class="titelzeile"><h2>${esc(s.name)} <span class="marke grau">geplant</span></h2>${weg ? `<div class="knopfreihe"><details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen">⋯</summary><div class="mehr-liste">${weg}</div></details></div>` : ''}</div><p>${a ? esc(F.anlageTitel(a)) : ''}</p>
      <p class="mut">Die Prüfung entsteht, sobald du beginnst. Sie gehört dann zu diesem Auftrag.</p>${kann && a && !darf ? `<p class="hinweis" id="sc-nurzu">${esc(F.startText(v, a))}</p>` : ''}${darf ? `<p><button class="b primaer" data-a="scBeginnen" data-au="${esc(au.id)}" data-anlage="${esc(a.id)}" data-art="${esc(s.art)}">▶ ${esc(s.name)} beginnen</button></p>` : ''}</div>`;
    return;
  }
  if (s.art === 'abschluss') return abschlussZeichnen(c, au, P);
  location.replace(`#/auftrag/${au.id}`);
}
A.scBeginnen = async el => { const m = await import('./ibn.js'); return el.dataset.art === 'meldertausch' ? m.meldertauschStarten(el.dataset.anlage, { auftrag: el.dataset.au }) : m.ibnStarten(el.dataset.anlage, { auftrag: el.dataset.au }); };
/** Schritt „Abschluss“: Prüfliste, Fertig melden, Zurückgeben, Abschließen (abschlussauftrag.js) */
const abschlussZeichnen = (c, au, P) => AA.abschlussZeichnen(c, au, P, ketteVon(au, P), standMarke(au, P));


/** Eingebettete Seite: ihre Seitenüberschrift wird Abschnittsüberschrift (eine h1 je Seite: der Auftrag) */
const ueberschriften = d => d.querySelectorAll('h1').forEach(h => { const n = document.createElement('h3'); n.className = 'vorgangstitel'; n.innerHTML = h.innerHTML; h.replaceWith(n); });
/** Bisherige Vorgangsseite als Abschnitt; deren Schrittlinks (#/ibn/…, #/pruefung/…) leitet app.js in den Phasenreiter um */
function vorgangZeichnen(d, ph, schritt) {
  if (ph.quelle === 'einsatz') { d.classList.add('ph-einsatz'); ES.einsatzAnsicht(d, ph.id, { eingebettet: true }); return; }   // ph-einsatz: Titel und Auftragszeile stehen schon im Kopf (app.css)
  const p = hol(ph.id);
  if (F.ibnArt(p.art)) {
    const m = IB;
    if (schritt === '__punkte') { const a = hol(p.anlage), L = a ? m.reiter(p, a) : []; schritt = (L.find(x => x[2] === 'Prüfpunkte') || [])[0] || 'kopf'; }
    return m.ibnAnsicht(d, ph.id, schritt);
  }
  PR.pruefungAnsicht(d, ph.id, schritt);
}

// ---------------------------------------------------------------- Lastenheft 16.12.2026 (1.0b): Abschnitte des Auftrags
const ABSCHNITT_TITEL = { bericht: 'Bericht', zeiten: 'Zeiten', material: 'Material', aufgaben: 'Aufgaben' };
/** Namen der Phasen { id: Name } */
export const phasenNamen = P => Object.fromEntries(P.map(p => [p.id, PH.listenName(p)]));
/** Filter „Phase“: '' alle, 'auftrag' ohne Phase, sonst die Phase */
const filterWahl = (au, P, reiter, f) => { const AN = F.auftragAnlagen(au), o = (v, t) => `<option value="${esc(v)}" ${f === v ? 'selected' : ''}>${esc(t)}</option>`, schritte = o('auftrag', 'ohne Schritt (Auftrag)') + P.map(p => o(p.id, PH.listenName(p))).join('');
  return `<label class="feld-inline" id="au-phasenfilter">${AN.length > 1 ? 'Anlage / Schritt' : 'Schritt'} <select data-c="auPhasenFilter" data-au="${esc(au.id)}" data-r="${esc(reiter)}" aria-label="nach ${AN.length > 1 ? 'Anlage oder Schritt' : 'Schritt'} filtern">
  <option value="">alle</option>${AN.length > 1 ? `<optgroup label="Anlage">${AN.map(a => o(ZW.FILTER + a, hol(a) ? F.anlageTitel(hol(a), true) : a)).join('')}${o(ZW.FILTER, 'ganzer Auftrag (ohne Anlage)')}</optgroup><optgroup label="Schritt">${schritte}</optgroup>` : schritte}</select></label>`; };
A.auPhasenFilter = el => { location.hash = `#/auftrag/${el.dataset.au}/${el.dataset.r}${el.value ? '/' + el.value : ''}`; };
/** Einsatzberichte der Phasen (Text „Durchgeführte Arbeiten“) als Einträge des Berichts */
const phasenBerichte = P => P.filter(p => p.quelle === 'einsatz').map(p => hol(p.id)).filter(e => e && String(e.arbeiten || '').trim())
  .map(e => ({ vorgang: e.id, datum: e.datum || '', zeit: e.zeit || '', techniker: [].concat(e.techniker || []).join(', '), text: e.arbeiten }));
const berichteVon = (au, P) => { const PN = phasenNamen(P); return AS.sammeln({ auftrag: au, phasen: P.map(p => ({ id: p.id, name: PN[p.id] })), berichte: phasenBerichte(P) }, 'bericht'); };
function auftragAbschnitt(c, au, P, reiter, f) {
  const AN = F.auftragAnlagen(au), fa = ZW.filterAnlage(f);
  if (f && f !== 'auftrag' && !P.some(p => p.id === f) && !(fa !== null && AN.length > 1 && (!fa || AN.includes(fa)))) f = '';
  const PN = phasenNamen(P), ed = F.darf(1) && !F.auftragFertig(au);
  c.innerHTML = `<div class="titelzeile"><h2>${ABSCHNITT_TITEL[reiter]}</h2>${P.length || AN.length > 1 ? filterWahl(au, P, reiter, f) : ''}</div><div id="au-abschnitt"></div>`;
  const d = $('#au-abschnitt', c);
  if (reiter === 'zeiten') { d.innerHTML = zeitenFuer('auftrag', au.id, false, { phasen: PN, filter: f }); AB.auftragAbschnitt(d, au.id, [0, 3], { filter: f, phasen: PN }); }
  else if (reiter === 'material') AB.auftragAbschnitt(d, au.id, [1, 2], { filter: f, phasen: PN });
  else if (reiter === 'aufgaben') PT.aufgabenListe(d, au, null, F.darf(1), f);
  else if (reiter === 'bericht') {
    const L = berichteVon(au, P).filter(x => ZW.passt(f, { ...x.eintrag, vorgang: x.quelle === 'auftrag' ? '' : x.quelle }, vg => hol(vg)?.anlage || ''));
    d.innerHTML = `<div class="karte" id="au-bericht"><div class="titelzeile"><h3>Einträge <small class="mut">${L.length}</small></h3>${ed ? `<button class="b klein" data-a="auBerichtNeu" data-au="${esc(au.id)}" data-phase="${esc(f && f !== 'auftrag' && fa === null ? f : '')}" data-anlage="${esc(fa || '')}">＋ Eintrag</button>` : ''}</div>
      ${L.length ? `<table class="liste eng" id="au-berichtliste"><thead><tr><th>Datum</th><th>Techniker</th><th>Bericht</th><th>Schritt</th></tr></thead><tbody>${L.map(x => `<tr data-quelle="${esc(x.quelle)}"><td>${x.eintrag.datum ? de(x.eintrag.datum) : '–'}${x.eintrag.zeit ? ' ' + esc(x.eintrag.zeit) : ''}</td><td>${esc(x.eintrag.techniker || '')}</td>
        <td class="umbruch">${esc(x.eintrag.text)}${x.art === 'einsatz' ? ' <small class="mut">(Einsatzbericht)</small>' : ''}</td><td>${x.quelle === 'auftrag' ? '<span class="mut">ohne Schritt</span>' : `<a href="#/auftrag/${esc(au.id)}/phase-${esc(x.quelle)}">${esc(x.phaseName || '')}</a>`}</td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine Einträge.</p>'}</div>`;
  }
}
A.auBerichtNeu = async el => {
  const au = hol(el.dataset.au), AN = F.auftragAnlagen(au), PN = phasenNamen(phasenVon(au.id)), jetzt = new Date(), hh = `${String(jetzt.getHours()).padStart(2, '0')}:${String(jetzt.getMinutes()).padStart(2, '0')}`;
  const ok = await dialog('Bericht – Eintrag', `<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['zeit', 'Uhrzeit', 'zeit'], ['techniker', 'Techniker', 'text', { pflicht: true, max: 100 }],
    ...(Object.keys(PN).length ? [['vorgang', 'Schritt', 'wahl', { werte: Object.entries(PN) }]] : []), ...(AN.length > 1 ? [['anlage', 'Anlage (ohne Schritt)', 'wahl', { werte: [['-', 'ganzer Auftrag (keine einzelne Anlage)'], ...AN.map(a => [a, hol(a) ? F.anlageTitel(hol(a), true) : a])] }]] : []), ['text', 'Bericht', 'textlang', { pflicht: true, zeilen: 4 }]],
    { datum: heute(), zeit: hh, techniker: S.benutzer?.name || '', vorgang: el.dataset.phase || '', anlage: el.dataset.anlage || F.meineAnlage(au) || '-' }, 'be-')}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d), t = String(x.text || '').trim().slice(0, 5000); if (!t) throw new Error('Bitte einen Text eingeben.');
      speichere('auftrag', au.id, { ['be_' + uid()]: { datum: x.datum, zeit: x.zeit || '', techniker: x.techniker, text: t, ...(x.vorgang ? { vorgang: x.vorgang } : x.anlage && x.anlage !== '-' ? { anlage: x.anlage } : {}), von: S.benutzer?.name || '' } }); }
  });
  if (ok) UI.neuZeichnen();
};
/** Reiter Dokumente: erzeugte Dokumente des Auftrags und seiner Phasen; Dateien liegen je Phase (Abschnitt „Dokumente“) */
const dokMenue = d => { const m = LO.menuepunkt(d, 'dokument'); return m ? `<div class="knopfreihe"><details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zu ${esc(d.titel || 'Dokument')}">⋯</summary><div class="mehr-liste">${m}</div></details></div>` : ''; };
function dokumenteZeichnen(c, au, P) {
  const I = new Set(P.map(p => p.id)), PN = phasenNamen(P);
  const D = liste('dokument', d => d.auftrag === au.id || I.has(d.pruefung) || I.has(d.vorgang)).sort((x, y) => String(y.zeit || y.datum || '').localeCompare(String(x.zeit || x.datum || '')));
  const ph = d => PN[d.pruefung] || PN[d.vorgang] || '';
  c.innerHTML = `${AA.revisionHinweis(au, ketteVon(au, P))}<h2>Dokumente <small class="mut">${D.length}</small></h2>
    ${D.length ? `<table class="liste eng" id="au-dokumente"><thead><tr><th>Dokument</th><th>Schritt</th><th>Stand</th><th><span class="nur-vorlesen">Aktion</span></th></tr></thead><tbody>${D.map(d => `<tr><td><a href="#/dokument/${esc(d.id)}?zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/dokumente')}">${esc(d.titel || d.art || 'Dokument')}</a></td><td>${esc(ph(d))}</td><td>${d.fertig ? 'fertig ' + de(d.fertig) : 'in Bearbeitung'} ${LO.antragMarke(d.id)}</td><td class="aktionen">${dokMenue(d)}</td></tr>`).join('')}</tbody></table>` : '<p class="leer">Noch keine Dokumente.</p>'}
    <p class="mut klein au-dateien">Fotos und hochgeladene Dateien stehen unter <a class="b imtext" href="#/auftrag/${esc(au.id)}/anhaenge">Anhänge</a>.</p>
    <div id="au-dokantraege">${LO.antraegeHtml(au.id)}</div><div id="au-dokbereich"></div><div id="au-korb"></div>`;
  LO.papierkorbZeigen($('#au-korb', c), au.id);
  dokErstellen($('#au-dokbereich', c), au, P);
}
/** Vorgabe 19.12.2026 (22:23): Dokumente lassen sich auch im Schritt „Dokumentation“ des Auftrags erstellen – mit denselben Knöpfen wie in der
 *  Inbetriebnahme und an der Anlage. Daten: die Inbetriebnahme dieses Auftrags an der Anlage, sonst die Anlage (und ihre letzte Inbetriebnahme).
 *  Bei mehreren Anlagen wählt man zuerst die Anlage. Neue Dokumente gehören zum Auftrag. */
const DOKANLAGE = {};
async function dokErstellen(z, au, P) {
  const AN = F.auftragAnlagen(au).map(hol).filter(Boolean); if (!z || !AN.length || !F.darf(1) || F.auftragFertig(au)) return;
  const a = AN.find(x => x.id === DOKANLAGE[au.id]) || AN[0];
  z.innerHTML = `${AN.length > 1 ? `<label class="feld" id="au-dokwahl"><span>Dokumente erstellen für die Anlage</span><select id="au-dokanlage" data-c="auDokAnlage" data-au="${esc(au.id)}">${AN.map(x => `<option value="${esc(x.id)}" ${x.id === a.id ? 'selected' : ''}>${esc(F.anlageTitel(x, true))}</option>`).join('')}</select></label>` : ''}<div id="au-dokneu"></div>`;
  const [DE, IB] = await Promise.all([import('./dokumenteditor.js'), import('./ibn.js')]), ziel = $('#au-dokneu', z); if (!ziel?.isConnected) return;
  const ibn = P.filter(p => p.art === 'ibn' && p.anlage === a.id && p.status !== 'abgebrochen').map(p => hol(p.id)).filter(Boolean).sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || '')))[0];
  if (ibn) DE.dokListe(ziel, a, { p: ibn, kontext: () => IB.dokKontextVon(ibn.id, DE), auftrag: au.id, ohneListe: true });
  else { const k = IB.anlageDokKontext(a, DE); DE.dokListe(ziel, a, { p: null, daten: k.daten, kontext: k.kontext, auftrag: au.id, ohneListe: true }); }
}
A.auDokAnlage = el => { DOKANLAGE[el.dataset.au] = el.value; UI.neuZeichnen(); };
/** Älterer Vorgang ohne Auftrag (#/auftrag/-/phase-<id>): derselbe Aufbau wie im Auftrag, die Leiste hat nur die Gruppe des Vorgangs (30.12.2026). Öffnen schreibt nichts.
 *  Fortsetzen legt den internen Auftrag an (1.0a) und öffnet den Vorgang dort. */
function ohneAuftrag(el, reiter, abschnitt, eigen = null) {
  const lauf = ++LAUF, vid = String(reiter || '').replace(/^phase-/, ''), e = hol(vid), quelle = e && liste('einsatz', x => x.id === vid).length ? 'einsatz' : 'pruefung';
  if (!e) { el.innerHTML = '<h1>Vorgang nicht gefunden</h1><p><a href="#/vorgaenge">Zu den Vorgängen</a></p>'; return; }
  if (e.auftrag && hol(e.auftrag) && eigen) return auftragSeite(el, e.auftrag, reiter, abschnitt, eigen);
  if (e.auftrag && hol(e.auftrag)) { location.replace(PH.vorgangLink(e) + (abschnitt ? '/' + abschnitt : '')); return; }
  const ph = { id: vid, quelle, art: PH.phasenArt(e, quelle), titel: e.titel || '', datum: e.datum || (e.tage || [])[0] || '', status: e.status || '', techniker: e.techniker || '', anlage: e.anlage || '', nr: 1, anfrage: AF.offen(e) };
  const a = hol(e.anlage), o = a?.objekt ? hol(a.objekt) : null, zu = ['abgeschlossen', 'abgebrochen'].includes(e.status), T = PH.teilen(ph.art), stand = K.phasenStand(ph), name = PH.reiterName(ph);
  const klein_ = [quelle === 'pruefung' && e.quartal ? `Q${e.quartal}/${e.jahr}` : '', quelle === 'einsatz' ? e.titel : '', de(ph.datum)].filter(Boolean).join(' · ');
  const z = PH.abschnittZiel(ph.art, abschnitt), NG = AN.gruppen({ auId: '-', kette: [{ id: vid, art: ph.art, name, stand, vorgang: vid }], aktiv: 'phase-' + vid, abschnitt: z.aktiv || '', abschnitteVon: () => T, offenVon, letzterVon, namen: PH.ABSCHNITT_NAMEN }).filter(g => g.key === 'phase-' + vid);
  EINZEL = true; MIT_NEU = false; AL.merken('-');
  el.innerHTML = `<p class="pfad nurpc"><a href="#/">Übersicht</a> › <a href="#/vorgaenge">Vorgänge</a> › Vorgang ohne Auftrag</p>
    <div class="titelzeile auftragsseite-titel"><h1>${seitenName(`${esc(name)} <small class="mut">${esc(klein_)}</small>`, { titel: name, unter: [F.vertragskundeVon(a)?.name, o?.name].filter(Boolean).join(' · '), zu: '#/vorgaenge', zuText: 'Vorgänge' })}</h1><div class="knopfreihe">${zu ? '' : voKnopf(quelle, vid)}</div></div>
    <div class="auftragsseite mit-nav">${AN.html({ gruppen: NG, merk: AL.merk('-'), auId: '-' })}
    <div class="au-rechts"><p class="hinweis" id="au-ohne">${e.auftrag ? 'Der Auftrag dieses Vorgangs ist auf diesem Gerät nicht geladen.' : 'Dieser ältere Vorgang hängt an keinem Auftrag.'}${!e.auftrag && F.darf(1) && !zu ? ' Beim Fortsetzen entsteht ein interner Auftrag.' : ''}${a ? ` Anlage: <a href="#/anlage/${esc(a.id)}">${esc(F.anlageTitel(a))}</a>` : ''}</p><section class="inhalt" id="au-inhalt"></section></div></div>`;
  AL.inSichtHolen($('#au-ablauf', el), '-');
  document.title = [...new Set([AN.kopf(NG).abschnitt, name])].filter(Boolean).join(' · ') + ' – BMA Servicebuch';
  return phaseZeichnen($('#au-inhalt', el), { id: '-', anlage: e.anlage || '', anlagen: [e.anlage].filter(Boolean) }, ph, abschnitt, lauf, null, eigen);
}

const leer = v => (v === undefined || v === null || String(v).trim() === '') ? '–' : esc(v);
/** Kennzahlen des Auftrags (B1) aus den lokalen Daten */
export function kennzahlenVon(au, P = phasenVon(au.id)) {
  return PH.kennzahlen({ auftragId: au.id, phasenIds: P.map(p => p.id), buchungen: liste('buchung', () => true), aufgaben: liste('aufgabe', () => true),
    dokumente: liste('dokument', () => true), maengel: liste('mangel', () => true), heute: heute(), offen: F.istOffen });
}
/** Kennzahl „Mängel offen“: zum ersten Schritt mit einem offenen Mangel, dort in seinen Abschnitt „Mängel“ */
function maengelZiel(au, P) {
  const p = P.find(x => liste('mangel', m => (m.vorgang === x.id || m.pruefung === x.id) && F.istOffen(m)).length);
  return `#/auftrag/${au.id}${p ? `/phase-${p.id}${(PH.ABSCHNITTE[p.art] || []).includes('maengel') ? '/maengel' : ''}` : ''}`;
}
const MZ = (n, e, m) => `${n} ${n === 1 ? e : m}`;
/** Datum eines Termins in Kurzform: „heute 08:00“, sonst „12.01.2027 10:00“ */
/** Karte „Als Nächstes“ (29.12.2026): der Schritt, an dem der Auftrag steht, mit der einen Hauptaktion der Seite. Ist nichts mehr zu tun, führt sie zum Abschluss */
function weiterKarte(au, P, KE, T) {
  if (F.auftragFertig(au) || au.intern && !P.length) return '';
  const gem = K.istGemeldet(au), s = gem ? null : HE.aktuellerSchritt(KE), basis = `#/auftrag/${esc(au.id)}/`;
  if (!s) {
    if (au.intern) return '';
    const buero = F.darfTaetig('auftraege');
    return `<div class="karte au-weiter" id="au-weiter"><div><small>${gem ? 'Fertig gemeldet' : 'Als Nächstes'}</small><b>${gem ? buero ? 'Prüfen und abschließen' : 'Das Büro schließt den Auftrag ab' : 'Alle Schritte sind fertig'}</b></div>${gem && !buero ? '' : `<a class="b primaer" href="${basis}schritt-abschluss">Zum Abschluss</a>`}</div>`;
  }
  const p = s.vorgang ? P.find(x => x.id === s.vorgang) : null, a = p && hol(p.anlage), t = p ? T.find(x => x.vorgang === p.id) : T.find(x => !x.vorgang), v = p && hol(p.id), pp = v && a && s.art === 'ibn' && v.status === 'laufend' ? IB.punkteStand(v, a) : null;
  const info = [a ? esc(F.anlageTitel(a, true)) : esc(s.ort || ''), pp && pp.offen ? MZ(pp.offen, 'Prüfpunkt offen', 'Prüfpunkte offen') : ''].filter(Boolean).join(' · ');
  return `<div class="karte au-weiter" id="au-weiter"><div><small>Als Nächstes${t ? ' · ' + esc(terminKurz(t)) : ''}</small><b>${esc(s.name)}</b>${info ? `<small>${info}</small>` : ''}</div><a class="b primaer" href="${basis}${esc(AN.schrittZiel(s))}">${['laeuft', 'pausiert'].includes(s.stand) ? 'Weiterarbeiten' : 'Öffnen'}</a></div>`;
}
/** Kachel der Übersicht: Zahl, Bezeichnung, Zusatz (rot, wenn etwas drängt) */
const kachel = (k, zahl, name, zusatz, href, rot) => `<a class="kz${zahl === '0' || zahl === 0 ? ' null' : ''}" data-k="${k}" href="${esc(href)}"><b>${esc(zahl)}</b> <span>${esc(name)}</span>${zusatz ? ` <small class="${rot ? 'fehler' : 'mut'}">${esc(zusatz)}</small>` : ''}</a>`;
/** Reiter Übersicht (29.12.2026 neu geordnet, Entwurf 2026-12-29-auftragsdarstellung-design.md): was als Nächstes zu tun ist, der Einsatz auf einen Blick,
 *  Kacheln, alle Schritte mit Stand und offenen Punkten; die Auftragsdaten für das Büro eingeklappt darunter */
function uebersicht(c, au, P, AB) {
  // Stufe 1 der Auftragskette: Auftrag ändern und Schritte anlegen darf, wer „Aufträge anlegen und ändern“ darf (das Büro); interne Aufträge bleiben für alle bearbeitbar
  const ed = F.darf(1) && (F.darfTaetig('auftraege') || !!au.intern), k = F.auftragskundeVon(au), AL_ = F.auftragAnlagen(au).map(hol).filter(Boolean);
  const OB = [...new Set(AL_.map(a => a.objekt).filter(Boolean))].map(hol).filter(Boolean), KZ = kennzahlenVon(au, P), h = heute(), basis = `#/auftrag/${esc(au.id)}`;
  const T = kommende({ auftrag: au.id });
  const AU = listeVon('aufgabe', 'auftrag', au.id, x => !x.erledigt), KE = ketteVon(au, P), GL = EINZEL ? [] : anlagenDerKette(au, KE);      // GL: Anlagen als obere Ebene, leer bei nur einer
  const OB_ = listeVon('buchung', 'auftrag', au.id, b => b.nachweis !== 'nachgewiesen'), nSt = OB_.filter(b => b.typ === 'stunde').length, nMa = OB_.length - nSt;
  const MO = liste('mangel', m => F.istOffen(m) && F.mangelSichtbar(m)), jetzt = F.auftragFertig(au) || K.istGemeldet(au) ? null : HE.aktuellerSchritt(KE);
  const nPos = F.posFest(au).length, SL = F.listen().auftragstatus, si = SL.indexOf(au.status), weiter = si >= 0 && si < SL.length - 1 ? SL[si + 1] : '', stEd = ed && F.darfTaetig('auftraege') && !au.archiv;
  const kontakte = (Array.isArray(au.kontakte) ? au.kontakte : []).map(x => `<li>${esc(x.name)}${kontaktFunktion(x) ? ` <small class="mut">(${esc(kontaktFunktion(x))})</small>` : ''}${KT.kontaktDaten(x).map(d => ` · <a href="${/mail/i.test(d.art) ? 'mailto:' : 'tel:'}${esc(String(d.wert).replace(/\s/g, ''))}">${esc(d.wert)}</a>`).join('')}</li>`).join('');
  const prio = au.prioritaet === 'Hoch' || au.prioritaet === 'Mittel';
  // Zeile je Schritt der Kette – auch Arbeiten, Dokumentation und Abschluss
  const zeile = s => {
    const p = s.vorgang && s.stand !== 'fehlt' ? P.find(x => x.id === s.vorgang) : null, an = hol(s.anlage);
    const t = p ? T.find(x => arbeitenVon(x).some(y => y.vorgang === p.id)) : s.art === 'arbeiten' ? T.find(x => arbeitenVon(x).some(y => !y.vorgang)) : null, nA = p ? AU.filter(x => x.vorgang === p.id).length : s.art === 'arbeiten' ? AU.filter(x => !x.vorgang).length : 0;
    const nM = p ? MO.filter(m => m.vorgang === p.id || m.pruefung === p.id).length : 0, nN = s.art === 'arbeiten' ? OB_.length : 0, nP = s.art === 'abschluss' && !F.auftragFertig(au) ? AA.prueflisteVon(au, KE, P).filter(x => !x.ok).length : 0;
    const offen = [nA ? MZ(nA, 'Aufgabe', 'Aufgaben') : '', nM ? `<span class="fehler">${MZ(nM, 'Mangel', 'Mängel')}</span>` : '', nN ? MZ(nN, 'Nachweis', 'Nachweise') : '', nP ? MZ(nP, 'Punkt', 'Punkte') : ''].filter(Boolean).join(' · '), datum = t ? esc(terminKurz(t)) : p?.datum ? de(p.datum) : '';
    return `<tr data-schritt="${esc(s.id)}" data-anlage="${esc(an?.id || '')}"${jetzt && s.id === jetzt.id ? ' class="jetzt"' : ''}><td><a href="${basis}/${esc(AN.schrittZiel(s))}"${p ? ` data-vg="${esc(p.id)}"` : ''}>${esc(s.name)}</a>${p?.titel && ![s.name, PH.PHASENARTEN[p.art]].includes(p.titel) ? ` <small class="mut">${esc(p.titel)}</small>` : ''}</td><td>${schrittMarke(s, p)}</td><td class="${datum ? '' : 'leerwert'}">${datum || '–'}</td><td class="${offen ? '' : 'leerwert'}">${offen || '–'}</td></tr>`;
  };
  const neuKnopf = `<button class="b primaer klein" data-a="auVorgang" data-au="${esc(au.id)}" title="Schritt an einer Anlage des Auftrags anlegen (Inbetriebnahme, Sachverständigenabnahme, Unterweisung …)">＋ Schritt</button>`;
  const tabelle = L => `<table class="zeilen k-phasen"><thead><tr><th>Schritt</th><th>Stand</th><th>Datum / Termin</th><th>Offen</th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table>`;
  // Mehrere Anlagen (Auftraggeber 30.12.2026): je Anlage eine Karte mit ihren Schritten, danach was für den ganzen Auftrag gilt – gleiche Gliederung wie die Leiste
  const jeAnlage = () => `<div id="au-phasen" class="au-gliederung"><div id="au-anlagen"><div class="titelzeile"><h3>Anlagen <small class="mut">${ANZ}</small></h3><div class="knopfreihe">${ed && !MIT_NEU ? neuKnopf : ''}${AB.anlageNeuKnopf(au)}</div></div>
      ${GL.map(g => { const L = KE.filter(s => s.anlage === g.id), a = hol(g.id), k = g.fremd ? { techniker: '', knoepfe: '' } : AB.anlageKopf(au, g.id), Z = L.filter(s => !s.abgebrochen), n = Z.filter(s => s.stand === 'fertig').length, ort = OB.length > 1 && a ? F.objektVon(a)?.name : '';
        return `<section class="karte au-anlage" data-karte="${esc(g.id)}" aria-label="${esc(`Anlage ${g.name}`)}"><div class="au-akopf"><div><h4>${a ? `<a href="#/anlage/${esc(g.id)}">${esc(g.name)}</a>` : esc(g.name)}</h4><small class="mut">${esc([ort, g.fremd ? 'nicht im Auftrag' : '', Z.length ? `${n} von ${MZ(Z.length, 'Schritt', 'Schritten')} fertig` : ''].filter(Boolean).join(' · '))}</small>${k.techniker}</div>${k.knoepfe ? `<div class="knopfreihe">${k.knoepfe}</div>` : ''}</div>
        ${L.length ? tabelle(L) : '<p class="leer">Noch kein Schritt an dieser Anlage.</p>'}</section>`; }).join('')}</div>
      <section class="karte au-ganz" data-karte=""><h3>Ganzer Auftrag</h3>${tabelle(KE.filter(s => !s.anlage))}</section></div>`;
  const ANZ = F.auftragAnlagen(au).length, anlagenKarte = GL.length ? '' : AB.anlagenKarte(au.id), mehrere = ANZ > 1;
  c.innerHTML = `<h2 class="nur-vorlesen">Übersicht</h2>${weiterKarte(au, P, KE, T)}
    <div class="ue-kopf"><div id="au-blattplatz"></div><nav class="ue-kacheln" id="au-kennzahlen" aria-label="Offene Punkte und Zahlen des Auftrags">
      ${kachel('aufgaben', KZ.aufgabenOffen, KZ.aufgabenOffen === 1 ? 'Aufgabe offen' : 'Aufgaben offen', KZ.aufgabenUeberfaellig ? `${KZ.aufgabenUeberfaellig} überfällig` : '', `${basis}/aufgaben`, true)}
      ${kachel('maengel', KZ.maengelOffen, KZ.maengelOffen === 1 ? 'Mangel offen' : 'Mängel offen', KZ.maengelOffen ? 'ansehen' : '', maengelZiel(au, P), true)}
      ${kachel('termine', T.length, T.length === 1 ? 'Termin' : 'Termine', T.length ? `nächster ${terminKurz(T[0])}` : '', `${basis}/termine`)}
      ${kachel('stunden', KZ.stunden ? komma(KZ.stunden, 2) : '0', 'Stunden', nSt ? `${nSt} noch nachzuweisen` : '', `${basis}/zeiten`)}
      ${kachel('material', KZ.positionen, 'Material gebucht', nMa ? `${nMa} noch nachzuweisen` : nPos ? MZ(nPos, 'Position beauftragt', 'Positionen beauftragt') : '', `${basis}/material`)}
      ${kachel('dokumente', KZ.dokumente, KZ.dokumente === 1 ? 'Dokument' : 'Dokumente', '', `${basis}/dokumente`)}</nav></div>
    ${GL.length ? jeAnlage() : `<div class="karte" id="au-phasen"><div class="titelzeile"><h3>Schritte <small class="mut">${KE.filter(s => !(EINZEL && s.art === 'abschluss')).length}</small></h3>${ed && !MIT_NEU ? neuKnopf : ''}</div>
      ${tabelle(KE.filter(s => !(EINZEL && s.art === 'abschluss')))}</div>
    ${EINZEL ? '' : anlagenKarte}`}
    <section class="karte" id="au-auftragsdaten"><div class="titelzeile"><h3>Auftragsdaten</h3><div class="knopfreihe">${ed ? `<button class="b" data-a="auftragBearb" data-id="${esc(au.id)}">Bearbeiten</button>` : ''}${ed && !au.intern && F.darfTaetig('auftraege') ? `<details class="mehr punkte"><summary title="Weitere Aktionen" aria-label="Weitere Aktionen zum Auftrag">⋯</summary><div class="mehr-liste"><button type="button" data-a="laufzettelWord" data-id="${esc(au.id)}">Laufzettel</button><button type="button" data-a="auftragArchiv" data-id="${esc(au.id)}">${au.archiv ? 'Zurückholen' : 'Archivieren'}</button></div></details>` : ''}</div></div>
    <details id="au-details"${EINZEL || DATEN_AUF ? ' open' : ''}><summary>${esc([au.status ? `Status im Büro: ${au.status}` : '', [...new Set([...(mehrere ? [MZ(ANZ, 'Anlage', 'Anlagen')] : AL_.map(a => F.anlageTitel(a, true)))])].join(', '), 'Techniker, Fahrzone, Kundendaten'].filter(Boolean).join(' · '))}</summary>${anleitungLink('bedienung-auftrag')}
    <dl class="daten" id="au-daten"><dt>Kunde</dt><dd>${k ? `<a href="#/kunde/${esc(k.id)}">${esc(k.name)}</a>${k.nr ? ` <small class="mut">Nr. ${esc(k.nr)}</small>` : ''}<br><small>${esc([k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small>` : '–'}</dd>
      <dt>Objekt</dt><dd>${OB.length ? OB.map(o => `<a href="#/objekt/${esc(o.id)}">${esc(o.name)}</a>`).join(', ') : '–'}</dd>
      <dt>Anlagen</dt><dd>${AL_.length ? AL_.map(a => `<a href="#/anlage/${esc(a.id)}">${esc(F.anlageTitel(a))}</a>`).join('<br>') : '–'}</dd>
      <dt>Ansprechpartner</dt><dd>${kontakte ? `<ul class="schlicht">${kontakte}</ul>` : leer(au.ansprechpartner)}</dd>
      <dt>Datum</dt><dd>${au.datum ? de(au.datum) : '–'}</dd>${(() => { const q = { kunde: F.auftragskundeVon(au), auftrag: au, objekt: F.objektVon(hol(F.auftragAnlagen(au)[0])) }, z = BU.fahrzoneFuer(q), k = BU.fahrzoneQuelle(q); return `<dt>Fahrzone</dt><dd id="au-fahrzone">${z ? `${esc(z)} <small class="mut">(${{ auftrag: 'im Auftrag überschrieben', objekt: 'aus Objekt', kunde: 'aus Kunde' }[k] || ''})</small>` : '–'}</dd>`; })()}<dt>Techniker</dt><dd id="au-techniker">${technikerText(au) || '–'}</dd>${au.projektleiter ? `<dt>Projektleiter</dt><dd>${esc(au.projektleiter)}</dd>` : ''}<dt>Status im Büro</dt><dd id="au-status">${stEd ? `<select data-c="auStatus" data-id="${esc(au.id)}" aria-label="Status des Auftrags">${[...(SL.includes(au.status) || !au.status ? [] : [au.status]), ...SL].map(x => `<option ${x === au.status ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${weiter ? ` <button type="button" class="b klein" data-a="auStatusWeiter" data-id="${esc(au.id)}" title="Stand weiterschalten">→ ${esc(weiter)}</button>` : ''}` : leer(au.status)}</dd>${prio || au.frist ? `<dt>Priorität</dt><dd>${prio ? `<span class="marke ${au.prioritaet === 'Hoch' ? 'rot' : 'gelb'}">Priorität ${esc(au.prioritaet)}</span>` : ''}${prio && au.frist ? ' · ' : ''}${au.frist ? `Frist ${de(au.frist)}` : ''}</dd>` : ''}<dt>Dokumentation</dt><dd>${ABL.ablageZeile(au, ed)}</dd></dl>${EINZEL ? anlagenKarte : ''}</details></section>`;
  $('#au-details', c).addEventListener('toggle', e => { DATEN_AUF = e.target.open; });
  blattZeichnen($('#au-blattplatz', c), au, KE, k);      // Einsatzdaten und Sammlung (Mängel, Notizen, Fotos)
}
const OHNE = K.OHNE_VORGANG;
let DATEN_AUF = false;      // „Auftragsdaten“ aufgeklappt? Gilt bis zum Neuladen auch für den nächsten Auftrag

/** Reiter Pläne (B8): Pläne der Objekte und Anlagen des Auftrags; Hochladen ordnet dem Objekt zu */
function planeZeichnen(c, au, PE) {
  const L = PE.planeDesAuftrags(au), ed = F.darf(1);
  c.innerHTML = `<div class="titelzeile"><h2>Pläne <small class="mut">${L.length}</small></h2>${ed ? `<button class="b primaer klein" data-a="plNeu" data-auftrag="${esc(au.id)}" data-aid="${esc(F.auftragAnlagen(au)[0] || '')}">＋ Plan hochladen</button>` : ''}</div>
    <p class="mut">Pläne gehören zum Objekt und gelten für alle seine Anlagen.</p>
    ${L.length ? `<ul class="planliste" id="au-plaene">${L.map(p => `<li><a href="#/plan/${esc(p.id)}?zurueck=${encodeURIComponent('#/auftrag/' + au.id + '/plaene')}" data-plan="${esc(p.id)}">${esc(p.name)}</a> <small class="mut">${p.objekt && hol(p.objekt) ? esc(hol(p.objekt).name) : esc(hol(p.anlage) ? F.anlageTitel(hol(p.anlage), true) : '')} · ${(p.seiten || []).length} ${(p.seiten || []).length === 1 ? 'Seite' : 'Seiten'} · ${PE.markerVon(p.id).length} Marker</small></li>`).join('')}</ul>` : '<p class="leer">Noch keine Pläne.</p>'}`;
}
