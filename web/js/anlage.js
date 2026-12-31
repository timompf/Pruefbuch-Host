// BMA Servicebuch – Anlage: Übersicht, Anlagentechnik (Meldegruppen, Steuerungen, Netzteile, Gerätelisten), Steuermatrix,
// Prüfungen, Mängel, Termine, Einsätze, Notizen/Aufträge, Dokumente, Ereignisse
import { seitenName } from './appleiste.js';
import * as VB from './vorbelegung.js';
import { folgenHtml } from './folgen.js';
import { A, UI, $, $$, esc, escz, de, heute, jetztIso, uid, dialog, frage, hinweis, felder, lesen, pflicht, toast, klein, sortDe, nummern, bereiche, komma, mehrzahl, zahl, verkleinern, dateiWahl, herunterladen, feldSetzen, karteKnopf, bestaetigen, listenAttr, optMarke } from './kern.js';
import * as ZW from './zuweisung.js';
import { zuweisungHtml, zuweisungLesen } from './zuweisungui.js';
import * as AG from './angaben.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere, loesche, dateiAblegen, dateiBlob, dateienListe, dateienWacht, warteschlange, api } from './speicher.js';
import * as F from './fach.js';
import { menuepunkt, antragMarke, loeschen } from './loeschen.js';
import * as ABS from './abschlussauftrag.js';
import * as VS from './vorschlaege.js';
import { adressText } from './kunde.js';
import * as SS from './stammseite.js';
import { kachel, listeDetail, marken, kontaktZeilen, kontaktNeuKnopf, punkteMenue, telLink, mailLink } from './stammbausteine.js';
import * as PH from './phasen.js';
import * as SST from './schrittstand.js';
import * as START from './startknopf.js';
import * as WA from './wiederaufnahmeui.js';
import * as BER from './bereiche.js';
import * as MP from './melderpruefung.js';
import * as MX from './meldermatrix.js';
import { alterUebersicht } from './melderalter.js';
import { gruppenWahlHtml, gruppenWahlLesen } from './gruppenwahl.js';
import { melderImportDialog, ereignisImportDialog } from './importe.js';
import * as SI from './steuerimport.js';
import * as IV from './importverlauf.js';
import * as SMU from './steuermatrixui.js';
import * as SMX from './steuermatrix.js';
import { plausOffen, plausAnlage, plausNetz, plausHtml } from './plaus.js';
import { revMarke, inRev } from './revision.js';
import { steuerAusGeraet, istUeGeraet, hauptzentraleSetzen, zentraleFelder, istBaugruppe, istZentrale, znrVon } from './geraete.js';
import { modulAdresse, modulOffen, tnAusPruefung, tnFelder, ringeZuFeldern } from './blockschaltbild.js';
import * as RA from './ringabgleich.js';
import { teilnehmerQuelle } from './ringquelle.js';
import { vorgangBeenden, termineErledigen } from './vorortui.js';
import * as TZ from './terminzeit.js';
import { artText } from './terminarten.js';
import * as AR from './arbeiten.js';
import * as SG from './steuergruppen.js';
import * as SK from './sgkarte.js';
import * as SA from './steuerarten.js';
import * as SD from './steuerdialog.js';
import * as SL from './steuerliste.js';
import * as AL from './anlagelisten.js';
import * as AF from './abschlussanfrage.js';
import * as PG from './punktgeraete.js';
import * as GT from './geraetetabelle.js';
import * as NZ from './netzzentrale.js';
import * as LU from './lautsprecherui.js';
import * as ND from './netzdialog.js';
import { PAPIERKORB } from './loeschknopf.js';
const PLAUS_AUF = new Set();
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.plaus) d.open ? PLAUS_AUF.add(d.dataset.plaus) : PLAUS_AUF.delete(d.dataset.plaus); }, true);

const REITER = [['uebersicht', 'Übersicht'], ['technik', 'Anlagentechnik'], ['plaene', 'Pläne'], ['pruefungen', 'Prüfungen'], ['maengel', 'Mängel'], ['termine', 'Termine'],
  ['vorgaenge', 'Vorgänge'], ['dokumente', 'Dokumente'], ['ereignisse', 'Ereignisse']];      // Vorgänge = Notizen, Aufträge, Einsätze (seit 1.5.4 ein Reiter)
let AID = '';

/** Kopf der Anlage (23.12.2026): Hauptknopf „was ist als Nächstes dran“ und rechts daneben „＋ Vorgang“ mit allem, was das Konto selbst beginnen darf (startknopf.js) */
function startknoepfe(a) {
  if (!F.darf(1)) return '</div>';
  const laufend = F.laufende().find(p => p.anlage === a.id) || null, taet = s => s.art === 'ibn' ? 'inbetriebnahme' : F.EINSATZ_TAET[s.art] || s.art;
  const AU = laufend ? [] : liste('auftrag', x => F.auftragHat(x, a.id) && !F.auftragFertig(x) && F.zugewiesen(x)).map(au => ({ id: au.id, nummer: au.nummer, intern: !!au.intern,
    schritte: UI.ketteVon(au).filter(s => { const an = hol(s.vorgang)?.anlage || au['sch_' + s.id]?.anlage; return (!an || an === a.id) && (s.art === 'arbeiten' || !!F.startStand(taet(s), a)) && (hol(s.vorgang)?.status !== 'abgebrochen' || WA.moeglich(hol(s.vorgang))); })
      .map(s => hol(s.vorgang)?.status === 'abgebrochen' ? { ...s, abgebrochen: true } : s) }));
  const wartung = F.darfStarten('wartung', a) || F.darfStarten('inspektion', a), h = START.hauptknopf({ laufend: laufend && AF.offen(laufend) ? { ...laufend, anfrage: true } : laufend, auftraege: AU, wartung });
  const M = START.menue({ selbst: v => F.darfSelbst(v, a), melder: !!F.typInfo(a.typ).melder, auftrag: F.darfTaetig('auftraege', a), laufend });
  return `<div class="knopfreihe an-start"><button type="button" class="b primaer" id="an-haupt" data-a="anHaupt" data-ziel="${h.ziel}" data-id="${esc(h.id)}" data-au="${esc(h.auftrag)}" data-art="${esc(h.schritt)}" data-anlage="${esc(a.id)}"${h.ziel ? '' : ' disabled title="Kein offener Auftrag mit deinem Namen an dieser Anlage"'}>${esc(h.text)}</button>
      ${M.length ? `<details class="mehr" id="an-vorgang"><summary aria-label="Vorgang starten" title="Vorgang starten">＋ <span class="nur-pc">Vorgang</span> ▾</summary><div class="mehr-liste">${M.map(g => `<span class="mehr-gruppe">${esc(g.name)}</span>${g.eintraege.map(e => `<button type="button" data-a="anVorgang" data-start="${e.start}" data-art="${esc(e.art || '')}" data-id="${esc(a.id)}"${e.gesperrt ? ` disabled title="Erst die laufende ${esc(laufend.art)} abschließen"` : ''}>${esc(e.name)}</button>`).join('')}`).join('')}</div></details>` : ''}</div></div>
    ${h.zeile ? `<p class="an-stand mut" id="an-stand">${esc(h.zeile)}</p>` : ''}`;
}
A.anHaupt = el => {
  const { ziel, id, au, art, anlage } = el.dataset;
  if (ziel === 'vorgang') { location.hash = PH.vorgangLink({ id, auftrag: au && hol(au) ? au : '' }); return null; }
  if (ziel === 'schritt') return A.scBeginnen({ dataset: { au, anlage, art } });
  if (ziel === 'auftrag') { location.hash = '#/auftrag/' + encodeURIComponent(au); return null; }
  return ziel === 'wartung' ? A.pruefungNeu({ dataset: { id: anlage, art: 'Wartung' } }) : null;
};
A.anVorgang = async el => {
  const { start, art, id } = el.dataset; el.closest('details')?.removeAttribute('open');
  if (start === 'auftrag') return A.auftragNeu();
  if (start === 'einsatz') return (await import('./einsatz.js')).einsatzNeu(id, { art });
  return art === F.AENDERUNG ? (await import('./ibn.js')).aenderungStarten(id) : A.pruefungNeu({ dataset: { id, art } });
};

/** eigen: (c, a) => … zeichnet statt des Reiters einen eigenen Inhalt in den Rahmen der Anlage (Plan, Blockschaltbild, Dokument – Liste 13.12.2026) */
export function anlageAnsicht(el, id, reiter, unter, eigen = null) {
  const a = hol(id);
  if (!a) { el.innerHTML = '<h1>Anlage nicht gefunden</h1><p><a href="#/">Zur Übersicht</a></p>'; return; }
  AID = id;
  if (reiter === 'einsaetze' || reiter === 'notizen') reiter = 'vorgaenge';      // alte Adressen (bis 1.5.3)
  if (reiter === 'matrix') { reiter = 'technik'; unter = 'steuermatrix'; history.replaceState(null, '', `#/anlage/${id}/technik/steuermatrix`); }      // Steuermatrix ist seit der Liste vom 13.12.2026 ein Reiter der Anlagentechnik
  const t = F.typInfo(a.typ), mg = F.offeneMaengel(id).length;
  const reiterListe = REITER;
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › ${a.kunde && hol(a.kunde) ? `<a href="#/kunde/${a.kunde}">${esc(hol(a.kunde).name)}</a> › ` : ''}${F.objektVon(a)?.name ? `<a href="#/objekt/${esc(F.objektVon(a).id)}">${esc(F.objektVon(a).name)}</a> › ` : ''}${esc(a.bez || F.typName(a.typ))}</p>
    ${a.zusammengefuehrt ? `<p class="hinweis" id="an-zusammengefuehrt">Diese Anlage wurde ${a.zusammengefuehrt.datum ? `am ${esc(de(a.zusammengefuehrt.datum))} ` : ''}in der Klärungsliste in <a href="#/anlage/${esc(a.zusammengefuehrt.in)}">${esc(hol(a.zusammengefuehrt.in) ? F.anlageTitel(hol(a.zusammengefuehrt.in)) : 'eine andere Anlage')}</a> zusammengeführt. Sie ist ausgeblendet und bleibt nur für Verweise erhalten.</p>` : ''}
    <div class="titelzeile"><h1>${seitenName(`${esc(a.bez || F.typName(a.typ))}${a.bez && a.bez !== F.typName(a.typ) ? ` <small class="mut">${esc(F.typName(a.typ))}</small>` : ''}`, { titel: a.bez || F.typName(a.typ), unter: [F.kundeVon(a)?.name, F.objektVon(a)?.name].filter(Boolean).join(' · ') })}</h1>
    ${startknoepfe(a)}
    <div class="seitenlayout oben"><nav class="seitenmenue" aria-label="Bereiche der Anlage">${reiterListe.map(([k, n]) => `<a href="#/anlage/${id}/${k}" class="${k === reiter ? 'aktiv' : ''}">${n}${k === 'maengel' && mg ? ` <span class="marke rot">${mg}</span>` : ''}</a>`).join('')}</nav>
    <section class="inhalt" id="ainhalt"></section></div>`;
  const c = $('#ainhalt');
  if (eigen) return eigen(c, a);
  ({ uebersicht, technik, pruefungen, maengel, termine, vorgaenge, dokumente, ereignisse, plaene: (c2, a2) => import('./planeditor.js').then(m => { m.kontextSetzen({ melder: aid => F.melderVon(hol(aid)).map(x => ({ key: x.key, art: x.art, ort: x.ort })), geprueft: aid => new Set(F.jahresStand(aid, +heute().slice(0, 4)).keys()) }); m.planBibliothek(c2, a2.id, { rueck: `#/anlage/${a2.id}/plaene` }); }) }[reiter] || uebersicht)(c, a, unter);
}

// ---------------------------------------------------------------- Übersicht
/** Kurzfassung des Melderalters (Auftrag 20.12.2026) als Kachel; die ganze Übersicht steht unter der Melder-Matrix (Anlagentechnik › Meldegruppen und Melder) */
function melderalterKachel(a) {
  if (a.typ === 'EMA' || !F.typInfo(a.typ).melder) return '';
  const M = F.melderVon(a); if (!M.length) return '';
  const U = alterUebersicht(M.map(m => ({ mg: m.mg, ...melderJahr(m, a) })), heute());
  const T = U.mitAlter ? [`Ø ${U.schnitt} ${U.schnitt === 1 ? 'Jahr' : 'Jahre'}`, U.faellig ? `${U.faellig} Austausch fällig` : 'kein Austausch fällig', U.bald ? `${U.bald} im nächsten Jahr` : '', `ab ${U.aeltestes}`, U.ohne.n ? `${U.ohne.n} ohne Angabe` : ''].filter(Boolean) : ['nicht eingetragen'];
  return kachel({ id: 'an-melderalter', name: 'Melderalter', unter: U.mitAlter ? `<span class="da">${esc(T[0])} · </span><span class="${U.faellig ? 'rot' : 'da'}">${esc(T[1])}</span>` : esc(T[0]), href: `#/anlage/${a.id}/technik/gruppen`, titel: T.join(' · ') + ' – Übersicht unter der Melder-Matrix' });
}
/** Einzelheiten eines Objekts oder Kunden der Anlage: Anschrift, Hinweis und die Ansprechpartner, die dort hinterlegt sind */
function beteiligterEintrag(b, a) {
  const x = hol(b.id), ist = b.art === 'objekt', K = ist ? SS.objektKontakte(x) : SS.kundeKontakte(x), adr = F.anschrift(x), name = x.name || '–', re = ist ? null : (x.adressen || []).find(d => d.art === 'Rechnungsadresse');
  const zeile = ist ? [a.standort ? `Zentrale: ${a.standort}` : '', x.zone ? `Fahrzone ${x.zone}` : ''].filter(Boolean).join(' · ') : '';
  return { k: `${b.art}:${b.id}`, titel: esc(name), unter: esc(`${b.rollen.join(' · ')} · ${K.length ? mehrzahl(K.length, 'Ansprechpartner', 'Ansprechpartner') : 'kein Ansprechpartner'}`),
    detail: `<div class="ld-k"><h3><a href="#/${b.art}/${esc(b.id)}">${esc(name)}</a>${!ist && x.nr ? ` <small class="mut">${esc(x.nr)}</small>` : ''} ${marken(b.rollen)}</h3><span class="knopfreihe">${ist ? karteKnopf(adr) : ''}${F.stammAenderbar(b.art) ? `<button class="b klein" data-a="${ist ? 'objektBearb' : 'kundeBearb'}" data-id="${esc(b.id)}" aria-label="${esc(name)} bearbeiten">Bearbeiten</button>` : ''}</span></div>
      <p>${esc(adr) || '<span class="mut">Keine Anschrift hinterlegt.</span>'}</p>${zeile ? `<p class="mut">${esc(zeile)}</p>` : ''}
      ${!ist && (x.telefon || x.email) ? `<p class="sk-z links">${x.telefon ? telLink(x.telefon) : ''}${x.email ? mailLink(x.email) : ''}</p>` : ''}${re ? `<p class="mut">Rechnung an: ${esc(adressText(re))}</p>` : ''}${b.protokolle ? '<p class="mut">erhält Protokolle</p>' : ''}${x.notiz ? `<p class="notiz">${esc(x.notiz)}</p>` : ''}
      <div class="ld-k ap"><h4>Ansprechpartner${K.length ? ` (${K.length})` : ''}</h4>${kontaktNeuKnopf(b.id, b.art, name, 'b mini')}</div>${kontaktZeilen(K, b.art)}` };
}
/** Aufbau wie die Kundenseite (Wahl Timon 25.12.2026, Entwurf 2026-12-25-stammseiten-raster-design.md): Kopf im Raster, darunter „Objekt und Kunden“ als Liste mit Einzelheiten */
function uebersicht(c, a) {
  const o = F.objektVon(a), k = F.kundeVon(a), jj = new Date().getFullYear();
  const pr = F.pruefungenVon(a.id).filter(F.gueltig)[0], te = TZ.kommende({ anlage: a.id })[0];
  const ed = F.darf(1), edA = ed && F.darfStamm('anlage'), vkA = F.stammAenderbar('anlage');     // ändern oder Änderung vorschlagen (21.12.2026)
  const offen = F.offeneAuftraege(a.id).length + liste('pruefung', p => p.anlage === a.id && p.status === 'laufend').length;      // Teil E (E16): offene Aufträge und laufende Prüfungen
  const MG = F.offeneMaengel(a.id), nDok = liste('dokument', d => d.anlage === a.id && !d.weg).length, alter = melderalterKachel(a);
  const plus = (akt, name) => ed ? `<button type="button" class="b klein sk-plus" data-a="${akt}" data-id="${a.id}" title="${name}" aria-label="${name}">＋</button>` : '';
  const quartale = (() => { const qs = [1, 2, 3, 4].map(q => F.quartalStatus(a, jj, q)); return F.felderVon(a).map(f => { const q = f.q ? qs[f.q - 1] : qs[Math.ceil((new Date().getMonth() + 1) / 3) - 1]; return `<span class="q ${q.s === '-' ? 'strich' : q.s}" title="${esc(f.t)}">${esc(f.t)}</span>`; }).join(''); })();
  const as = F.aufschaltungStand(a.id);
  const weitere = [...(as ? [['Aufschaltung', as]] : []), ['Übertragungseinrichtung', F.typInfo(a.typ).ue ? (F.ueDa(a) ? 'vorhanden' : 'keine') : ''], ['Notstromversorgung', F.notstromDa(a) ? 'vorhanden' : 'keine'], ['Wartungszeit im Jahr', a.zeit ? komma(a.zeit) + ' h' : ''], ['Firmware', a.firmware],
    ['Bemerkung zur Zentrale', a.zbem], ['Fremdgeräte-Schnittstelle', a.schnittstelle], ['Abgesetzte Bedienfelder', a.bedienfelder], ['Schnittstellenprofil', a.profil]], ohne = weitere.filter(([, w]) => !w).length;
  const B = SS.beteiligte({ objekt: o?.id, vertragskunde: a.kunde && hol(a.kunde) ? a.kunde : '', kunden: F.kundenVon(o).filter(v => hol(v.kunde)) });
  c.innerHTML = `<div class="sk" id="an-kennzahlen"><div class="sk-id"><div class="sk-z"><h2>${esc([a.hersteller, a.modell].filter(Boolean).join(' ') || F.typName(a.typ))}</h2><span class="knopfreihe">${vkA ? '<button class="b klein" data-a="anlageBearb" aria-label="Anlage bearbeiten">Bearbeiten</button>' : ''}${punkteMenue([`<button type="button" data-a="qrSchild" data-id="${a.id}" title="Anlagenkennung als QR-Code">QR-Kennung</button>`, F.darfLoeschen('anlage') && '<button type="button" class="gefahr" data-a="anlageLoeschen">Anlage löschen</button>'], 'Weitere Aktionen zur Anlage')}</span></div>
        <dl class="sk-dl">${[['Standort', a.standort], ['Vertrag', a.vertrag], ['Techniker', a.techniker], ['Nummer', a.anr]].map(([t, w]) => `<div><dt>${t}</dt><dd>${esc(w || '–')}</dd></div>`).join('')}</dl></div>
      ${kachel({ name: `Wartung ${jj}`, unter: esc(F.planText(a) || ''), breit: true, inhalt: `<div class="qreihe">${quartale}</div>` })}
      ${kachel({ n: MG.length, name: MG.length === 1 ? 'Offener Mangel' : 'Offene Mängel', unter: esc(MG[0]?.text || (MG.length ? '' : 'keine')), warn: MG.length > 0, href: `#/anlage/${a.id}/maengel` })}
      ${kachel({ n: offen, name: offen === 1 ? 'Offener Vorgang' : 'Offene Vorgänge', unter: offen ? '' : 'keine', href: `#/anlage/${a.id}/vorgaenge` })}
      ${kachel({ name: 'Nächster Termin', unter: te ? `<span class="da">${esc(TZ.terminKurz(te))} ${esc(artText(te))}</span>` : 'keiner geplant', href: `#/anlage/${a.id}/termine`, knopf: plus('terminPlanen', 'Termin planen') })}
      ${kachel({ name: 'Letzte Prüfung', unter: pr ? `<span class="da">${esc(pr.art)} ${esc(de(pr.datum))}</span>` : 'noch keine', href: pr ? `#/${F.ibnArt(pr.art) ? 'ibn' : 'pruefung'}/${pr.id}` : `#/anlage/${a.id}/pruefungen`, breit: !alter })}
      ${kachel({ n: nDok, name: nDok === 1 ? 'Dokument' : 'Dokumente', unter: nDok ? '' : 'noch keine', href: `#/anlage/${a.id}/dokumente`, knopf: plus('dokErstellen', 'Dokumentation erstellen') })}
      ${alter}</div>
    ${a.notiz ? `<p class="notiz">${esc(a.notiz)}</p>` : ''}
    ${(() => { const an = plausAnlage(a), ne = (a.netz || []).flatMap(n => plausNetz(n, a, null).map(h => ({ ...h, text: `${n.ort}: ${h.text}`, netz: n.id }))); if (!an.length && !ne.length) return '';
      const offen = plausOffen(a).length;
      return `<details class="karte plauskarte" data-plaus="${a.id}" ${offen || PLAUS_AUF.has(a.id) ? 'open' : ''}><summary>⚠ Hinweise der Plausibilitätsprüfung: ${an.length + ne.length}${offen ? `, davon ${offen} nicht bestätigt` : ', alle als zulässige Abweichung bestätigt'}</summary>${plausHtml(an, a.abw, 'a:' + a.id, !ed)}
      ${ne.map(h => plausHtml([h], (a.netz || []).find(n => n.id === h.netz)?.abw, `n:${a.id}:${h.netz}`, !ed)).join('')}</details>`; })()}
    ${VS.hinweisHtml(a.id, o?.id, k?.id)}
    <section class="karte ld-karte" id="an-vorort"><div class="titelzeile"><h2>Objekt und Kunden</h2>${edA ? `<details class="mehr st-zuordnung" id="an-zuordnung"><summary class="b klein">Zuordnung ändern ▾</summary><div class="mehr-liste"><button type="button" data-a="anObjekt">Objekt der Anlage</button><button type="button" data-a="anVertragskunde">Vertragskunde</button></div></details>` : ''}</div>
      ${listeDetail('an-vorort:' + a.id, 'Objekt und Kunden', [{ eintraege: B.map(b => beteiligterEintrag(b, a)) }], 'Dieser Anlage ist noch kein Objekt und kein Vertragskunde zugeordnet.')}</section>
    <details class="karte st-weitere" id="an-weitere"><summary>Weitere Angaben zur Anlage <small>${esc([...weitere.filter(([, w]) => w).slice(0, 3).map(([t, w]) => `${t.replace(/seinrichtung$|versorgung$/, '')} ${w}`), ohne ? `${ohne} ohne Eintrag` : ''].filter(Boolean).join(' · '))}</small></summary>
      <dl class="st-felder">${weitere.map(([t, w]) => `<div><dt>${t}</dt><dd>${escz(w || '–')}</dd></div>`).join('')}</dl></details>`;
}
A.kundeBearb = el => import('./app.js').then(m => m.kundeBearbeiten(el.dataset.id));
A.anlOhneWeg = el => { const a = hol(AID); speichere('anlage', AID, { ohne: (a.ohne || []).filter(x => x !== el.dataset.id) }); UI.neuZeichnen(); };
A.objektBearb = el => import('./app.js').then(m => m.objektBearbeiten(el.dataset.id));
A.kontaktBearb = el => import('./app.js').then(m => m.kontaktDialog(el.dataset.o, +el.dataset.i));
A.kontaktNeu = el => import('./app.js').then(m => m.kontaktDialog(el.dataset.o));
/** Anlage bearbeiten (Dialog); auch aus der Klärungsliste mit fremder Kennung (1.6.0) */
export async function anlageBearbeiten(id = AID) {
  const a = hol(id), app = await import('./app.js');
  const ti = F.typInfo(a.typ);
  // Übertragungseinrichtung: bei der EMA bestimmen die erfassten Übertragungsgeräte; Notstrom: bei BMA/EMA immer vorhanden
  const zus = [['zbem', 'Bemerkung zur Zentrale', 'textlang', { zeilen: 2 }], ...(a.typ === 'EMA' ? [] : [['ue', 'Übertragungseinrichtung vorhanden', 'check']]),
    ...(ti.notstrom === 'immer' ? [] : [['notstrom', 'Notstromversorgung (Akkus) vorhanden', 'check']]), ['schnittstelle', 'Art der Fremdgeräte-Schnittstelle (falls vorhanden)', 'text'],
    ['bedienfelder', 'Standorte abgesetzter Bedienfelder', 'textlang', { zeilen: 2 }], ['profil', 'Schnittstellenprofil (Mitlesen)', 'text', { platz: 'beispiel' }], ['notiz', 'Notiz (nur hier sichtbar)', 'textlang'],
    ['ehemalig', 'Ehemalige Anlage – nicht mehr betreut (verschwindet aus Übersicht und Listen; Protokolle bleiben erhalten)', 'check', { breit: true }]];
  const w = { ...a, ue: F.ueDa(a), notstrom: F.notstromDa(a), zeit: a.zeit ? komma(a.zeit) : '' };
  if (await dialog(VS.vorschlagTitel('anlage', 'Anlage bearbeiten'), `${VS.vorschlagHinweisDialog('anlage')}<div class="raster">${felder(app.AFELD(a.typ), w)}${app.sollFeld(a)}${felder(zus, w)}</div>`, {
    breit: true, beiOk: d => {
      pflicht(d); const x = lesen(d), plan = app.sollLesen(d, a), soll = plan.soll || [true, true, true, true];
      const zeit = app.anlagePruefen(d, x, soll);
      if (x.anr && liste('anlage', y => y.id !== id && !y.zusammengefuehrt && y.anr && klein(y.anr) === klein(x.anr)).length) throw new Error('Diese Anlagennummer gibt es schon.');
      if (ti.notstromFeld && 'notstrom' in x) x.seiten = { ...(a.seiten || {}), [ti.notstromFeld]: x.notstrom ? 'Ja' : 'Nein' };   // eine Angabe, nicht zwei
      if (x.typ !== a.typ && ((a.gruppen || []).length || F.pruefungenVon(id).length) && !d._typ) { d._typ = 1; throw new Error('Der Anlagentyp ändert Prüfpunkte und Seiten; vorhandene Prüfungen behalten ihren Stand. Zum Bestätigen noch einmal klicken.'); }
      if (VS.stammSpeichern('anlage', id, { ...x, intervall: plan.intervall, start: plan.start, zeit, soll },
        { namen: { ...VS.namenAus(app.AFELD(a.typ), zus), intervall: 'Wartungsintervall', start: 'Beginn des Intervalls', soll: 'Wartungsquartale' } }) !== 'gespeichert') return;   // Vorschlag: Kunde bleibt, wie er ist
      const kd = F.kundeVon(hol(id)); if (F.ausblendungAufheben(kd, hol(id))) speichere('kunde', kd.id, { ausgeblendet: null });   // bewusst wieder unter Vertrag: Kunde nicht mehr ausgeblendet
    }
  }, d => app.anlageFolgt(d, 'f-'))) UI.neuZeichnen();
}
A.anlageBearb = el => anlageBearbeiten(el?.dataset?.id || AID);
A.kundeLoeschen = async el => (await import('./objekt.js')).loeschenMitVerweisen('kunde', el.dataset.id);
A.objektLoeschen = async el => (await import('./objekt.js')).loeschenMitVerweisen('objekt', el.dataset.id);
A.anVertragskunde = async () => {
  const a = hol(AID), SW = await import('./suchwahl.js');
  if (await dialog('Vertragskunde', `<div class="feld breit"><span>Kunde mit dem Wartungsvertrag dieser Anlage</span>${SW.wahlFeld('an-vk', 'kunde', a.kunde || '', { leer: '– kein Vertragskunde –' })}</div>`, { beiOk: d => { speichere('anlage', AID, { kunde: $('#an-vk', d).value || '' }); } })) UI.neuZeichnen();
};
A.anObjekt = async () => {
  const a = hol(AID), SW = await import('./suchwahl.js');
  if (await dialog('Objekt der Anlage', `<div class="feld breit"><span>Objekt</span>${SW.wahlFeld('an-ob', 'objekt', a.objekt || '', { leer: '– ohne Objekt –' })}</div>`, { beiOk: d => { speichere('anlage', AID, { objekt: $('#an-ob', d).value || '' }); } })) UI.neuZeichnen();
};
A.anlageLoeschen = async () => {
  const lauf = F.laufende().find(p => p.anlage === AID);      // sonst bliebe die Prüfung ohne Anlage zurück und ließe sich nicht mehr beenden (To-Do 06.12.2026)
  if (lauf) { toast(`Für diese Anlage läuft noch eine Prüfung (${lauf.art}). Bitte sie zuerst abschließen oder abbrechen.`, 'fehler'); return; }
  const a = hol(AID), n = F.pruefungenVon(AID).length, bis = F.aufbewahrtBis(AID);
  if (bis) { await hinweis('Anlage kann nicht gelöscht werden', '<p>Zu dieser Anlage gibt es Protokolle. Sie werden 10 Jahre aufbewahrt.</p>' + folgenHtml([['weg', 'Löschen möglich ab', de(bis)], ['ok', 'Stattdessen', 'Unter „Anlage bearbeiten“ als ehemalig kennzeichnen', 'dann steht sie nicht mehr in der Übersicht']])); return; }
  const offenAu = liste('auftrag', x => !x.intern && F.auftragHat(x, AID) && !F.auftragFertig(x)), offenE = liste('einsatz', e => e.anlage === AID && e.status === 'offen');
  if (offenAu.length || offenE.length) { toast(`An dieser Anlage ist noch offen: ${[...offenAu.map(x => `Auftrag ${x.nummer || x.titel || ''}`), ...offenE.map(e => `Einsatz „${e.titel || e.artName || ''}“`)].join(', ')}. Bitte zuerst abschließen.`, 'fehler'); return; }
  const M = liste('mangel', m => m.anlage === AID && F.istOffen(m)).length, TO = F.terminTeile({ anlage: AID }).filter(t => !t.erledigt).map(t => hol(t.id)), nT = TO.filter(t => !AR.ohneAnlage(t, AID)).length, mit = [M && mehrzahl(M, 'offener Mangel', 'offene Mängel'), nT && mehrzahl(nT, 'offener Termin', 'offene Termine'), TO.length > nT && `die Anlage in ${mehrzahl(TO.length - nT, 'weiteren Termin', 'weiteren Terminen')}`].filter(Boolean);
  if (!await frage('Anlage löschen', [['weg', 'Wird gelöscht', [`Anlage „${F.anlageTitel(a)}“`, ...mit]], n && ['bleibt', 'Bleibt erhalten', mehrzahl(n, 'Prüfung', 'Prüfungen'), 'im Archiv des Servers']], 'Löschen')) return;
  if (F.darfLoeschen('termin')) for (const t of TO) if (F.darfTermin(t)) { const f = AR.ohneAnlage(t, AID); if (f) speichere('termin', t.id, f); else loesche(t.id); }
  loesche(AID); location.hash = '#/';
};

// ---------------------------------------------------------------- Anlagentechnik
/** Lastenheft 16.12.2026 (1.0): Daten der Anlagentechnik sind an der Anlage gesperrt – geändert wird über einen Vorgang (IBN, Anlagenänderung …).
 *  Ausnahme: Administrator mit „ohne Vorgang ändern“ (nach Rückfrage, nur für diese Sitzung und Anlage, mit Vermerk an der Anlage). */
// Freigabe „ohne Vorgang ändern“ gilt für diese Sitzung (Browser-Tab), auch nach Neuladen der Seite
const OHNE_VORGANG = new Set((() => { try { return JSON.parse(sessionStorage.getItem('servicebuch-ohne-vorgang') || '[]'); } catch { return []; } })());
const ohneVorgangMerken = () => { try { sessionStorage.setItem('servicebuch-ohne-vorgang', JSON.stringify([...OHNE_VORGANG])); } catch { /* ohne Speicher nur bis zum Neuladen */ } };
export const anlageNurLesen = (a, ich = S.benutzer) => !(a && ich?.rolle === 'Administrator' && OHNE_VORGANG.has(a.id));
const technikEd = a => F.darf(1) && !anlageNurLesen(a);
A.anlOhneVorgang = async () => {
  const a = hol(AID); if (!a || S.benutzer?.rolle !== 'Administrator') return;
  if (!await frage('Ohne Vorgang ändern', ['Anlagendaten werden normalerweise in einem Vorgang geändert.', ['ok', 'Gedacht für', 'Kleine Korrekturen, z. B. Tippfehler'], ['geht', 'Gilt für', 'Diese Sitzung'], ['plus', 'Wird vermerkt', 'Jede Änderung, an der Anlage']], 'Freigeben')) return;
  ohneVorgangFreigeben(a.id); UI.neuZeichnen();
};
/** Freigabe „ohne Vorgang“ (Administrator) mit Vermerk an der Anlage (Feld ov_<id> = { zeit, von, text }) */
export function ohneVorgangFreigeben(aid) { if (S.benutzer?.rolle !== 'Administrator' || !hol(aid)) return false; OHNE_VORGANG.add(aid); ohneVorgangMerken(); speichere('anlage', aid, { ['ov_' + uid()]: { zeit: jetztIso(), von: S.benutzer.name, text: 'Anlagentechnik ohne Vorgang geändert' } }); return true; }
/** „✎ Ändern“: laufender Vorgang der Anlage (zur Bearbeitung der Anlagendaten) oder neue Anlagenänderung */
A.anlAendern = async () => {
  const a = hol(AID); if (!a) return;
  const L = F.laufende().filter(p => p.anlage === a.id), E = liste('einsatz', e => e.anlage === a.id && e.status !== 'abgeschlossen');
  const neu = F.startAuswahl('aenderung', a).ok;      // Startrecht (23.12.2026)
  const w = await dialog('Anlagendaten ändern', `<p>Anlagendaten ändert man über einen Vorgang. Die Änderungen entstehen dort im Entwurf und gehen beim Abschluss in die Anlage.</p>
    ${L.length ? `<p><b>Laufende Vorgänge:</b></p><ul class="schlicht">${L.map(p => `<li><button type="button" class="b klein" value="p:${esc(p.id)}" data-wahl>${esc(p.art)} vom ${de(p.datum)}</button></li>`).join('')}</ul>` : ''}${neu ? '' : `<p class="hinweis">${esc(F.startText('aenderung', a))}</p>`}`, {
    knoepfe: `<button type="button" class="b" data-zu>Abbrechen</button>${S.benutzer?.rolle === 'Administrator' ? '<button class="b" value="ohne">Ohne Vorgang ändern …</button>' : ''}${neu ? '<button class="b primaer" value="ok">Änderung als Anlagenänderung anlegen</button>' : ''}` },
    d => d.addEventListener('click', e => { const b = e.target.closest('[data-wahl]'); if (b) d._fertig?.(b.value); }));
  if (!w) return;
  if (w === 'ohne') return A.anlOhneVorgang();
  if (String(w).startsWith('p:')) { const p = hol(String(w).slice(2)); location.hash = F.ibnArt(p?.art) ? `#/ibn/${p.id}/anlage` : `#/pruefung/${p.id}`; return; }
  (await import('./ibn.js')).aenderungStarten(a.id);
};
function technik(c, a, unter) {
  const t = F.typInfo(a.typ);
  const teile = [];
  teile.push(['geraeteliste', GT.reiterTitel(t)]);   // Vorgabe Timon 29.12.2026: ganz links – hier wird die Anlage aus ihren Geräten zusammengestellt
  teile.push(['import', 'Import & Zentrale']);   // Import & Zentrale (20.12.2026): Import an der Anlage ohne Vorgang (kleinere Änderungen)
  if (t.melder) teile.push(['gruppen', 'Meldegruppen und Melder']);
  if (t.melder) teile.push(['ringe', 'Ringe']);   // Lastenheft 16.12. (1.7): Ringliste der Anlage, nur Ansicht
  if (t.steuer) teile.push(['steuer', 'Steuergruppen'], ['steuermatrix', 'Steuermatrix']);
  if (unter === 'matrix') unter = 'gruppen';      // bis 1.12.1 eigener Reiter „Melder-Matrix“
  if (a.typ === 'EMA') teile.push(['ue', 'Übertragungsgerät']);
  if (t.netz) teile.push(['netz', 'Netzteile und Akkus']);
  for (const s of t.seiten) teile.push(['s:' + s.id, s.titel]);
  teile.push(['bereiche', 'Bereiche']);
  if (F.fehlendePunkte(a, 'Wartung').length) teile.push(['ohne', 'Nicht vorhandene Prüfpunkte']);
  const akt = teile.find(x => x[0] === unter) ? unter : teile[0][0];
  const nl = anlageNurLesen(a), kopf = F.darf(1) ? `<div class="titelzeile" id="an-technikkopf"><p class="mut">${nl ? 'Nur Ansicht – geändert wird über einen Vorgang.' : '<b>Ohne Vorgang freigegeben</b> (Administrator, nur diese Sitzung).'}</p>${F.startAuswahl('aenderung', a).ok || F.laufende().some(p => p.anlage === a.id) ? '<button class="b" data-a="anlAendern">✎ Ändern</button>' : ''}</div>` : '';
  c.innerHTML = `${kopf}<div class="unterreiter">${teile.map(([k, n]) => `<a href="#/anlage/${a.id}/technik/${encodeURIComponent(k)}" class="${k === akt ? 'aktiv' : ''}">${esc(n)}</a>`).join('')}</div><div id="tinhalt"></div>`;
  const z = $('#tinhalt');
  if (akt === 'ohne') z.innerHTML = `<div class="titelzeile"><h2>Nicht vorhandene Prüfpunkte</h2><a class="b" href="#/anlage/${a.id}/technik/geraeteliste">Zu den Geräten</a></div><p class="mut">In Prüfungen dieser Anlage ausgeblendet, dort einblendbar, im Protokoll „Nicht vorhanden“.</p>
    <ul class="schlicht fehlend">${F.fehlendePunkte(a, 'Wartung').map(x => `<li><span>${esc(x.n)}<small class="mut">${esc(F.fehltText(x))}</small></span>${x.grund === 'ohne' && technikEd(a) ? `<button class="b mini" data-a="anlOhneWeg" data-id="${x.id}">wieder einblenden</button>` : ''}</li>`).join('')}</ul>`;
  else if (akt === 'import') import('./importzentrale.js').then(m => m.importZentraleAnsicht(z, { art: 'anlage', id: a.id }));
  else if (akt === 'ringe') ringeSeite(z, a);
  else if (akt === 'geraeteliste') geraeteliste(z, a);
  else if (akt === 'bereiche') bereicheSeite(z, a, t);
  else if (akt === 'steuermatrix') matrix(z, a);
  else if (akt === 'gruppen') gruppen(z, a); else if (akt === 'steuer') steuer(z, a); else if (akt === 'netz') netz(z, a); else if (akt === 'ue') ueGeraete(z, a, t);
  else if (akt?.startsWith('s:')) seite(z, a, t.seiten.find(s => s.id === akt.slice(2)), t);
}

/** Lastenheft 16.12.2026 (1.7): Ringe der Anlage (je Ring ein Feld tn_<Z>_<R>; ohne sie die flache Liste a.teilnehmer) – nur Ansicht.
 *  Geändert werden sie im Vorgang (IBN, Anlagenänderung); beim Abschluss gehen geänderte Ringe in die Anlage. */
function ringeSeite(z, a) {
  const R = RA.ringeDerAnlage(a, x => ringeZuFeldern(x.teilnehmer || [], [], x.teilnehmer || [])), F_ = Object.keys(R).sort((x, y) => x.localeCompare(y, 'de', { numeric: true }));
  const lauf = F.laufende().find(p => p.anlage === a.id && F.ibnArt(p.art));
  const zeile = (t, i) => { const L = t.stapel || [t]; return `<tr><td>${i + 1}</td><td>${esc(L.map(x => x.adresse).join(' + '))}</td><td>${esc(L.map(x => x.rolle || '').join(' + '))}</td><td>${esc(t.typ || '')}</td><td>${t.mg ? `${t.mg}/${t.nr ?? ''}` : ''}</td><td>${esc(t.ort || '')}</td><td>${t.info ? `<span class="marke grau" title="${esc(t.info)}">ⓘ</span>` : ''}</td></tr>`; };
  z.innerHTML = `<h2>Ringe <small class="mut">${F_.length}</small></h2>
    ${lauf ? `<p class="hinweis" id="ri-lauf">Es läuft ${esc(lauf.art === F.AENDERUNG ? 'eine Anlagenänderung' : lauf.art === 'Inbetriebnahme' ? 'eine Inbetriebnahme' : 'ein Vorgang')} vom ${de(lauf.datum)} – geändert wird dort: <a class="b klein imtext" href="#/ibn/${lauf.id}/anlage">Zum Vorgang</a></p>` : ''}
    ${F_.length ? F_.map(f => { const L = R[f]; return `<details class="block" data-auf="ring-${esc(f)}"><summary>Zentrale ${esc(L[0]?.zentrale ?? '')} · Ring ${esc(L[0]?.ring ?? '')} – ${L.length} Teilnehmer</summary>
      <div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Pos.</th><th>Adresse</th><th>Rolle</th><th>Typ</th><th>MG/Nr.</th><th>Text</th><th></th></tr></thead><tbody>${L.map(zeile).join('')}</tbody></table></div></details>`; }).join('')
      : '<p class="leer">Noch keine Ringe. Sie entstehen über den Import im Vorgang (Inbetriebnahme oder Anlagenänderung).</p>'}`;
}

// --- Meldegruppen und Melder (Liste 13.12.2026): eine Ansicht in der Optik der Melder-Matrix mit allen Funktionen der bisherigen Reiter
// „Meldegruppen und Melder“ (anlegen, importieren, Auswahl und Sammelaktionen, bearbeiten) und „Melder-Matrix“ (Stand des Jahres, Filter, Zusammenfassung)
const MGW = { aid: '', sel: new Set(), letzte: null, shift: false };
if (typeof document !== 'undefined') document.addEventListener('click', e => { if (e.target?.matches?.('input[data-c="mgWahl"]')) MGW.shift = e.shiftKey; }, true);
export const ringeVon = G => [...new Set((G || []).map(g => g.ring).filter(Boolean))].sort((x, y) => String(x).localeCompare(String(y), 'de', { numeric: true }));
/** Herstellungsjahr und Austauschdatum eines Melders (aus F.melderVon) für die Melderalter-Übersicht */
const melderJahr = (m, a) => ({ jahr: F.alterJahr(m.alter), tausch: F.melderTausch(m.alter, F.fristVon(m.g, a, (m.g.melder || []).find(x => x.nr === m.nr) || {})) });
function gruppen(z, a) {
  const G = F.gruppenVon(a), ed = technikEd(a), alle = F.melderVon(a), jahr = +heute().slice(0, 4), js = F.jahresStand(a.id, jahr, '');
  const auto = alle.filter(m => F.istAuto(m.art)).length, ema = a.typ === 'EMA', wahl = ed && !ema && G.length > 0, GM = new Map(G.map(g => [String(g.mg), g]));
  if (MGW.aid !== a.id) { MGW.aid = a.id; MGW.sel = new Set(); MGW.letzte = null; }
  for (const mg of [...MGW.sel]) if (!G.some(g => g.mg === mg)) MGW.sel.delete(mg);
  const n = MGW.sel.size, aus = n ? '' : 'disabled', akt = (w, t, titel) => `<button class="b klein${w === 'weg' ? ' gefahr' : ''}" data-a="mgAktion" data-w="${w}" title="${titel}" ${aus}>${t}</button>`;
  const M = alle.map(m => { const gm = (m.g.melder || []).find(x => x.nr === m.nr) || {}, eig = [gm.ring && gm.ring !== m.g.ring ? `Primärleitung ${gm.ring}` : '', gm.alter && gm.alter !== m.g.alter ? `Melderalter ${gm.alter}` : ''].filter(Boolean).join(', ');
    return { key: m.key, mg: m.mg, nr: m.nr, art: m.art, artName: F.melderTypName(m.art), ort: m.ort, text: m.g.text || '', ring: gm.ring || m.g.ring || '', zustand: MP.zustand(null, js.get(m.key)), bem: '', lage: gm.lage || '', fe: js.get(m.key)?.e || '', eigen: eig, ...melderJahr(m, a) }; });
  const faellig = g => (g.melder || []).some(m => { const t = F.melderTausch(m.alter || g.alter, F.fristVon(g, a, m)); return t && t <= heute(); });
  z.innerHTML = `<div class="titelzeile"><h2>Meldegruppen und Melder <small class="mut">${mehrzahl(G.length, 'Gruppe', 'Gruppen')}, ${mehrzahl(alle.length, 'Melder', 'Melder')}${ema ? '' : ` (${auto} automatisch)`}</small></h2>
    ${ed ? `<div class="knopfreihe"><button class="b primaer" data-a="gruppeNeu">＋ Meldegruppe</button>${ema ? '' : '<button class="b" data-a="gruppenSchnell">Mehrere anlegen</button><button class="b" data-a="melderImport">Melder importieren</button>'}<button class="b" data-a="mgWord" ${G.length ? '' : 'disabled'}>Meldegruppenverzeichnis (Word)</button></div>` : ''}</div>
    ${G.length ? `<div class="kennzahlen"><span><b>${alle.filter(m => js.has(m.key)).length}</b> im Jahr ${jahr} geprüft</span><span><b>${alle.filter(m => !js.has(m.key)).length}</b> noch ungeprüft</span></div>` : ''}
    ${wahl ? `<div class="mgleiste" id="mg-auswahl"><b class="mgl-name">Auswahl</b>
      <div class="mgl-zeile"><label class="check"><input type="checkbox" data-c="mgAlle" aria-label="alle Gruppen wählen" ${n && n === G.length ? 'checked' : ''}> alle</label><label>MG von <input id="mg-von" size="4" inputmode="numeric" aria-label="Meldegruppe von"></label><label>bis <input id="mg-bis" size="4" inputmode="numeric" aria-label="Meldegruppe bis"></label><button class="b klein" data-a="mgBereich">Auswählen</button>
        <span id="mg-anz" class="${n ? '' : 'mut'}">${n} ${n === 1 ? 'Gruppe' : 'Gruppen'} gewählt</span><button class="b klein" data-a="mgKeine" ${aus}>Auswahl aufheben</button></div>
      <b class="mgl-name">Bearbeiten</b>
      <div class="mgl-zeile mgl-bearb">${akt('ring', 'Primärleitung zuweisen', 'Ring/Loop der gewählten Gruppen setzen')}${akt('typ', 'Art / Meldertyp', 'Art der Gruppe und Meldertyp ändern')}${akt('alter', 'Melderalter', 'Melderalter für die gewählten Gruppen oder einzelne Melder eintragen')}${akt('frist', 'Austauschfrist', 'Austausch nach Jahren')}</div>
      <b class="mgl-name weg">Löschen</b>
      <div class="mgl-zeile mgl-weg">${akt('weg', 'Löschen', 'Gewählte Gruppen löschen')}</div></div>` : ''}
    ${G.length ? MX.filterLeiste('a:' + a.id, M, { frueher: true, stand: ['offen', 'frueher'], standTitel: `im Jahr ${jahr} geprüft`, rechts: [], alter: !ema }) : ''}
    ${G.length ? `<p class="legende"><span class="lg"><span class="mz frueher qf2">Q2</span> im Jahr ${jahr} geprüft</span> <span class="lg"><span class="mz">1</span> noch ungeprüft</span>${ed ? ' · Klick öffnet die Melder der Gruppe, Rechtsklick (am Handy: lange drücken) das Menü – auch an der Gruppe („⋯“)' : ''}${wahl ? ' · Gruppen über das Häkchen wählen, mit Umschalt-Klick einen ganzen Bereich' : ''}</p>` : ''}
    <div class="melder-matrix" id="at-matrix">${G.map(g => { const nm = (g.melder || []).length, zu = !ema && nm > F.grenzeMG(g);
      return `<div class="mzeile${MGW.sel.has(g.mg) ? ' gewaehlt' : ''}${zu ? ' warn' : ''}" data-mg="${g.mg}"><div class="mkopf">${wahl ? `<input type="checkbox" data-c="mgWahl" data-mg="${g.mg}" aria-label="Meldegruppe ${g.mg} wählen" ${MGW.sel.has(g.mg) ? 'checked' : ''}>` : ''}<b>MG ${g.mg}</b><small>${esc(g.text || '')}</small>${zu ? `<span class="marke rot" title="Normgrenze: höchstens ${F.grenzeMG(g)} Melder je Gruppe">über ${F.grenzeMG(g)}</span>` : ''}${faellig(g) ? `<span class="marke gelb" title="Austausch nach ${esc(g.frist)} Jahren fällig">Austausch</span>` : ''}${ed ? `<button class="b mini" data-a="gruppeBearb" data-mg="${g.mg}" title="Meldegruppe ${g.mg} bearbeiten" aria-label="Meldegruppe ${g.mg} bearbeiten">✎</button><button class="b mini" data-gm="${g.mg}" title="Gruppe: Bearbeiten, Einzelne Melder, Löschen" aria-label="Menü der Meldegruppe ${g.mg}">⋯</button>` : ''}</div>
      <div class="mzellen">${(g.melder || []).map(m => { const k = `${g.mg}/${m.nr}`, f = js.get(k), art = m.art || g.art;
        return `<button class="mz ${f ? 'frueher' : ''}" ${ed ? `data-a="melderEinzeln" data-mg="${g.mg}"` : ''} data-k="${k}" title="MG ${g.mg} / Melder ${m.nr} · ${esc(F.melderTypName(art))}${m.ort ? ' · ' + esc(m.ort) : ''}${f ? ` · geprüft Q${f.q}` : ''}">${MX.zelleInhalt(art, m.nr, f ? 'Q' + f.q : '')}</button>`; }).join('')}</div></div>`; }).join('')}</div>
    <p class="leer" id="mx-kein" hidden>Kein Melder passt zum Filter.</p>
    ${G.length ? '<div id="mx-auswertung" class="mx-auswertung"></div>' : '<p class="leer">Noch keine Meldegruppen. Lege sie an oder importiere sie aus der Datei der Zentrale (Esser, Hekatron, Hertek, Notifier).</p>'}
    ${ema ? '<p class="mut klein">Je Melder lassen sich Alarmtyp, Meldertyp, Text, Installationsort und Bereich erfassen (Klick auf einen Melder).</p>' : '<p class="mut klein">Normgrenze je Meldegruppe: höchstens 32 automatische bzw. 10 nicht automatische Melder. Austausch: Melderalter plus Frist.</p>'}`;
  MX.anwenden(z);
}
/** eine Meldegruppe löschen (Menü „⋯“ der Gruppe) */
A.gruppeLoeschen = async el => {
  const a = hol(AID), mg = +el.dataset.mg, g = (a.gruppen || []).find(x => x.mg === mg); if (!g) return;
  if (!await frage('Meldegruppe löschen', [['weg', 'Wird gelöscht', `Meldegruppe ${mg}`, (g.melder || []).length && `mit ${mehrzahl(g.melder.length, 'Melder', 'Meldern')}`], ['bleibt', 'Bleibt erhalten', 'Gespeicherte Protokolle']], 'Löschen')) return;
  speichere('anlage', AID, { gruppen: (a.gruppen || []).filter(x => x.mg !== mg) }); MGW.sel.delete(mg); UI.neuZeichnen();
};
A.mgWahl = el => {
  const mg = +el.dataset.mg, G = F.gruppenVon(hol(AID)).map(g => g.mg);
  if (MGW.shift && MGW.letzte != null && G.includes(MGW.letzte)) { const [i, j] = [G.indexOf(MGW.letzte), G.indexOf(mg)].sort((x, y) => x - y); for (const m of G.slice(i, j + 1)) el.checked ? MGW.sel.add(m) : MGW.sel.delete(m); }
  else if (el.checked) MGW.sel.add(mg); else MGW.sel.delete(mg);
  MGW.letzte = mg; MGW.shift = false; UI.neuZeichnen();
};
A.mgAlle = el => { MGW.sel = new Set(el.checked ? F.gruppenVon(hol(AID)).map(g => g.mg) : []); UI.neuZeichnen(); };
A.mgKeine = () => { MGW.sel = new Set(); MGW.letzte = null; UI.neuZeichnen(); };
A.mgBereich = () => {
  const v = +$('#mg-von').value, b = +($('#mg-bis').value || v);
  if (!(v >= 1) || !(b >= v)) { toast('Bitte „MG von“ (und „bis“) als Zahl eintragen.', 'fehler'); return; }
  const T = F.gruppenVon(hol(AID)).map(g => g.mg).filter(m => m >= v && m <= b);
  if (!T.length) { toast(`Zwischen ${v} und ${b} gibt es keine Meldegruppe.`, 'fehler'); return; }
  for (const m of T) MGW.sel.add(m); UI.neuZeichnen();
};
/** Sammelaktionen für die gewählten Meldegruppen */
A.mgAktion = async el => {
  const a = hol(AID), S_ = MGW.sel, w = el.dataset.w, n = S_.size; if (!n) return;
  const setze = f => speichere('anlage', AID, { gruppen: (a.gruppen || []).map(g => S_.has(g.mg) ? f(g) : g) }), wen = `${mehrzahl(n, 'Meldegruppe', 'Meldegruppen')} (${bereiche([...S_])})`;
  let ok = null;
  if (w === 'ring') ok = await dialog('Primärleitung zuweisen', `<p class="mut">${esc(wen)}</p>${felder([['ring', 'Primärleitung (Ring/Loop)', 'auswahl', { werte: ringeVon(a.gruppen), optional: 'leer: Zuordnung entfernen' }]], {}, 'ma-')}`, { okText: 'Zuweisen', beiOk: d => { const r = lesen(d).ring.slice(0, 60); setze(g => ({ ...g, ring: r })); return r || true; } });
  else if (w === 'typ') ok = await dialog('Art der Gruppe und Meldertyp', `<p class="mut">${esc(wen)} · leere Felder bleiben unverändert, die Art folgt dem Meldertyp</p><div class="raster">${felder([['typ', 'Art der Gruppe', 'wahl', { werte: [['auto', 'automatische Melder'], ['hand', 'nicht automatisch / Handfeuermelder'], ['tech', 'technische Melder']], optional: 'leer: unverändert' }], ['art', 'Meldertyp', 'wahl', { optional: 'leer: unverändert', gruppen: F.melderTypGruppen().map(x => ({ ...x, werte: x.werte.map(([k, t]) => [k, `${k} – ${t}`]) })) }]], {}, 'ma-')}</div>`, { okText: 'Ändern', beiOk: d => { const x = lesen(d); if (!x.typ && !x.art) throw new Error('Bitte Art oder Meldertyp wählen.');
      const typVon = g => x.typ || (x.art && AG.gruppenFrage(g.typ, x.art) ? AG.gruppenArt(x.art) : g.typ), W = (a.gruppen || []).filter(g => S_.has(g.mg));      // Art der Gruppe folgt dem Meldertyp
      const falsch = W.filter(g => AG.gruppenFrage(typVon(g), x.art || g.art)), viele = W.filter(g => (g.melder || []).length > normMax(typVon(g)) && typVon(g) !== g.typ);
      bestaetigen(d, falsch.length ? `${falsch.map(g => 'MG ' + g.mg).join(', ')}: ${AG.gruppenFrage(typVon(falsch[0]), x.art || falsch[0].art)}` : '');
      bestaetigen(d, viele.length ? `${viele.map(g => 'MG ' + g.mg).join(', ')}: mehr Melder als die Normgrenze von ${normMax(typVon(viele[0]))} je Gruppe.` : '');
      setze(g => ({ ...g, ...(typVon(g) ? { typ: typVon(g) } : {}), ...(x.art ? { art: x.art } : {}) })); } });
  else if (w === 'frist') ok = await dialog('Austausch nach Jahren', `<p class="mut">${esc(wen)}</p>${felder([['frist', 'Austausch nach Jahren', 'wahl', { werte: F.listen().frist, pflicht: true }]], {}, 'ma-')}`, { okText: 'Ändern', beiOk: d => { pflicht(d); const f = lesen(d).frist; setze(g => ({ ...g, frist: f })); } });
  else if (w === 'alter') ok = await dialog('Melderalter eintragen', `<p class="mut">${esc(wen)}</p><div class="raster">${felder([['monat', 'Monat', 'wahl', { werte: Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')) }], ['jahr', 'Jahr der Herstellung', 'zahl', { pflicht: true, platz: 'z. B. 2021', max: 4 }],
      ['von', 'nur Melder Nr. von', 'zahl', { max: 3, optional: 'leer: ganze Gruppe' }], ['bis', 'bis', 'zahl', { max: 3, optional: 'leer: nur dieser Melder' }]], {}, 'ma-')}</div><p class="mut klein">Ohne Melder-Nummern gilt das Alter für die ganze Gruppe (einzelne Abweichungen entfallen).</p>`, { okText: 'Eintragen', beiOk: d => {
      pflicht(d); const x = lesen(d), j = +x.jahr, von = +x.von || 0, bis = +x.bis || von;
      if (!(j >= 1980 && j <= +heute().slice(0, 4))) throw new Error('Das Jahr muss zwischen 1980 und heute liegen.');
      if (von && bis < von) throw new Error('„bis“ darf nicht kleiner als „von“ sein.');
      const al = x.monat ? `${x.monat}.${String(j).slice(2)}` : String(j); let z = 0;
      const neu = (a.gruppen || []).map(g => { if (!S_.has(g.mg)) return g;
        if (!von) { z += (g.melder || []).length; return { ...g, alter: al, melder: (g.melder || []).map(m => { const c = { ...m }; delete c.alter; return c; }) }; }
        return { ...g, melder: (g.melder || []).map(m => +m.nr >= von && +m.nr <= bis ? (z++, { ...m, alter: al }) : m) }; });
      if (!z) throw new Error('Keine passenden Melder in den gewählten Gruppen.');
      speichere('anlage', AID, { gruppen: neu }); return z; } });
  else if (w === 'weg') { const m = (a.gruppen || []).filter(g => S_.has(g.mg)).reduce((x, g) => x + (g.melder || []).length, 0);
    if (await frage('Meldegruppen löschen', `${wen} mit ${mehrzahl(m, 'Melder', 'Meldern')} löschen? Gespeicherte Protokolle bleiben.`, 'Löschen')) { speichere('anlage', AID, { gruppen: (a.gruppen || []).filter(g => !S_.has(g.mg)) }); MGW.sel = new Set(); ok = true; } }
  if (ok) { if (w !== 'weg') toast(w === 'alter' ? `Melderalter bei ${mehrzahl(ok, 'Melder', 'Meldern')} eingetragen.` : 'Geändert.'); UI.neuZeichnen(); }
};
/** Melder einer Gruppe als Felder statt als Nummernliste: vorhandene Melder als Knöpfe (Antippen markiert zum Entfernen), weitere als „von – bis“ */
const mwChip = (nr, neu = false) => `<button type="button" class="mwchip${neu ? ' neu' : ''}" data-nr="${nr}" title="Melder ${nr}${neu ? ' (neu – antippen entfernt ihn wieder)' : ' – antippen: entfernen / behalten'}">${nr}</button>`;
export function melderWahlHtml(nrs = [], o = {}) {
  const S_ = [...nrs].map(Number).sort((x, y) => x - y);
  return `<fieldset class="feld breit melderwahl" id="mw" data-max="${o.max || 255}"><legend>Melder *${S_.length ? ` <small class="mut">${S_.length} vorhanden</small>` : ''}</legend>
    <div class="mw-chips" id="mw-chips">${S_.map(n => mwChip(n)).join('')}</div>
    <div class="mw-neu"><label>${S_.length ? 'weitere Melder ' : ''}Nr. von <input id="mw-von" inputmode="numeric" size="4" maxlength="3" value="${S_.length ? Math.max(...S_) + 1 : o.von ?? 1}"></label><label>bis <input id="mw-bis" inputmode="numeric" size="4" maxlength="3" value="${o.bis ?? ''}"></label><button type="button" class="b klein" data-mwplus>＋ ${S_.length ? 'Hinzufügen' : 'weitere Reihe'}</button></div>
    <small class="mut">${S_.length ? 'Einen Melder antippen, um ihn zu entfernen (noch einmal antippen: behalten). „Hinzufügen“ fügt die Reihe „von – bis“ an.' : '„bis“ leer = ein einzelner Melder. Für Lücken „＋ weitere Reihe“.'}</small></fieldset>`;
}
const mwReihe = (d, pflichtBis) => { const v = $('#mw-von', d).value.trim(), b = $('#mw-bis', d).value.trim(), max = +$('#mw', d).dataset.max; if (!v || (pflichtBis && !b)) return [];
  const von = +v, bis = b ? +b : von; if (!(von >= 1) || !(bis >= von) || bis > max || !Number.isInteger(von) || !Number.isInteger(bis)) throw new Error(`Melder-Nummern bitte als Zahlen von 1 bis ${max} („von“ nicht größer als „bis“).`);
  return Array.from({ length: bis - von + 1 }, (_, i) => von + i); };
/** gewählte Melder-Nummern: Knöpfe ohne die zum Entfernen markierten, dazu die offene Reihe „von – bis“ (in einer vorhandenen Gruppe nur mit „bis“) */
export function melderWahlLesen(d) {
  const C = $$('#mw-chips .mwchip', d), nrs = new Set(C.filter(c => !c.classList.contains('weg')).map(c => +c.dataset.nr));
  for (const n of mwReihe(d, C.length > 0)) nrs.add(n);
  return [...nrs].sort((x, y) => x - y);
}
if (typeof document !== 'undefined') document.addEventListener('click', e => {
  const c = e.target?.closest?.('.mwchip'), p = e.target?.closest?.('[data-mwplus]');
  if (c) { if (c.classList.contains('neu')) c.remove(); else c.classList.toggle('weg'); return; }
  if (!p) return;
  const d = p.closest('dialog'), f = d.querySelector('.fehler'); f.textContent = '';
  try { const R = mwReihe(d, false), hat = new Set($$('#mw-chips .mwchip', d).map(x => +x.dataset.nr)); if (!R.length) throw new Error('Bitte „von“ eintragen.');
    for (const n of R) if (!hat.has(n)) $('#mw-chips', d).insertAdjacentHTML('beforeend', mwChip(n, true));
    $('#mw-von', d).value = Math.max(...R, ...hat) + 1; $('#mw-bis', d).value = ''; }
  catch (err) { f.textContent = err.message; }
});
const GFELD_EMA = () => [['mg', 'Meldegruppe (Nummer)', 'zahl', { pflicht: true }], ['art', 'Meldertyp (Vorgabe)', 'liste', { werte: F.listen().emaMelder }],
  ['text', 'Text / Bereich', 'text']];
/** Felder einer Meldegruppe; die Melder selbst stehen im Feldblock melderWahlHtml (seit 13.12.2026 keine Nummernliste mehr). ringe = vorhandene Primärleitungen zur Auswahl */
export const GFELD = (ringe = []) => [['mg', 'Meldegruppe (Nummer)', 'zahl', { pflicht: true }], ['typ', 'Art der Gruppe', 'wahl', { werte: [['auto', 'automatische Melder (höchstens 32)'], ['hand', 'nicht automatisch / Handfeuermelder (höchstens 10)'], ['tech', 'technische Melder']], pflicht: true }],
  ['art', 'Meldertyp', 'wahl', { pflicht: true, altleer: true, gruppen: F.melderTypGruppen().map(x => ({ ...x, werte: x.werte.map(([k, n]) => [k, `${k} – ${n}`]) })) }],
  ['text', 'Text / Bereich', 'text'], ['ring', 'Primärleitung (Ring/Loop)', 'auswahl', { werte: ringe }], ['alter', 'Melderalter (MM.JJ, Jahr oder Alter)', 'text'], ['modell', 'Meldermodell', 'text'], ['frist', 'Austausch nach Jahren', 'wahl', { werte: F.listen().frist, optional: 'leer: Lebensdauer aus den Vorgaben' }]];
const normMax = typ => typ === 'hand' ? 10 : 32;
/** Angaben einer Meldegruppe prüfen – an der Anlage und im Entwurf eines Vorgangs. alt = bisherige Gruppe (ein unverändertes Alter wird nicht beanstandet) */
export function gruppePruefen(d, x, anzahl, { ema = false, alt = {} } = {}) {
  if (x.alter && x.alter !== alt.alter) { const f = AG.alterFehler(x.alter, F.datumTeile(x.alter), heute()); if (f) throw new Error(f); }
  if (ema) { bestaetigen(d, anzahl > 255 ? `${anzahl} Melder in einer Gruppe.` : ''); return; }
  bestaetigen(d, AG.gruppenFrage(x.typ, x.art));
  bestaetigen(d, anzahl > normMax(x.typ) ? `${anzahl} Melder überschreiten die Normgrenze von ${normMax(x.typ)} je Gruppe.` : '');
}
/** Die Art der Gruppe folgt dem Meldertyp, solange sie zum vorigen passt */
export function gruppeFolgt(d) {
  let vor = $('#f-art', d)?.value || '';
  d.addEventListener('change', e => { if (e.target.id !== 'f-art') return; const t = $('#f-typ', d); if (t && e.target.value && t.value === AG.gruppenArt(vor)) t.value = AG.gruppenArt(e.target.value); vor = e.target.value; });
}
async function gruppeDialog(mg) {
  const a = hol(AID), G = [...(a.gruppen || [])], i = mg != null ? G.findIndex(g => g.mg === mg) : -1, g = i >= 0 ? G[i] : { typ: 'auto', art: 'ORM', frist: '8' };
  const w = { ...g, mg: g.mg ?? (Math.max(0, ...G.map(x => x.mg)) + 1) };
  const ema = a.typ === 'EMA';
  if (ema && i < 0) { w.art = ''; w.typ = 'auto'; }
  const ok = await dialog(i >= 0 ? `Meldegruppe ${g.mg} bearbeiten` : 'Meldegruppe anlegen', `<div class="raster">${felder(ema ? GFELD_EMA() : GFELD(ringeVon(G)), w)}${melderWahlHtml((g.melder || []).map(m => m.nr))}</div>`, {
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => {
      pflicht(d); const x = lesen(d), n = +x.mg;
      if (!(n >= 1 && n <= 9999)) throw new Error('Die Gruppennummer muss eine Zahl von 1 bis 9999 sein.');
      if (G.some((y, k) => k !== i && y.mg === n)) throw new Error(`Die Meldegruppe ${n} gibt es schon.`);
      const nrs = melderWahlLesen(d); if (!nrs.length) throw new Error('Bitte mindestens einen Melder angeben (Nr. von – bis).');
      if (ema) x.typ = 'auto';
      gruppePruefen(d, x, nrs.length, { ema, alt: g });
      const alt = new Map((g.melder || []).map(m => [m.nr, m]));
      const weg = [...alt.keys()].filter(nr => !nrs.includes(nr));
      if (weg.length && !d._weg) { d._weg = 1; throw new Error(`Melder ${bereiche(weg)} entfallen samt ihren eigenen Angaben. Gespeicherte Protokolle bleiben. Zum Bestätigen noch einmal klicken.`); }
      const neu = { ...g, ...x, id: g.id || 'g' + n, mg: n, melder: nrs.map(nr => alt.get(nr) || { nr }) };
      if (i >= 0) G[i] = neu; else G.push(neu);
      speichere('anlage', AID, { gruppen: G });
    }
  }, ema ? null : gruppeFolgt);
  if (ok === 'weg' && await frage('Meldegruppe löschen', `Meldegruppe ${g.mg} mit ${(g.melder || []).length} Meldern löschen?`, 'Löschen')) { G.splice(i, 1); speichere('anlage', AID, { gruppen: G }); }
  if (ok) UI.neuZeichnen();
}
A.gruppeNeu = () => gruppeDialog(null);
A.gruppeBearb = el => gruppeDialog(+el.dataset.mg);
/** Mehrere Meldegruppen anlegen: Tabelle mit einer Zeile je Gruppe; „Reihe eintragen“ füllt sie für einen Bereich von Gruppen (Rückmeldung 13.12.2026) */
A.gruppenSchnell = async () => { if (await gruppenSchnellDialog(() => hol(AID).gruppen || [], (neu, G) => speichere('anlage', AID, { gruppen: [...G, ...neu] }))) UI.neuZeichnen(); };
/** holG: vorhandene Gruppen, sichern(neue, vorhandene) – gemeinsam mit dem Vorgang (ibnanlage.js, 29.12.2026) */
export async function gruppenSchnellDialog(holG, sichern) {
  const G0 = holG(), ringe = ringeVon(G0), naechste = Math.max(0, ...G0.map(g => g.mg)) + 1;
  const typen = v => F.melderTypGruppen().map(x => `<optgroup label="${esc(x.name)}">${x.werte.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(k)} – ${esc(t)}</option>`).join('')}</optgroup>`).join('');
  const zeile = (x = {}) => `<tr><td><input data-f="mg" inputmode="numeric" size="5" maxlength="4" value="${esc(x.mg ?? '')}" aria-label="Meldegruppe"></td><td><input data-f="anz" inputmode="numeric" size="4" maxlength="3" value="${esc(x.anz ?? '')}" aria-label="Anzahl Melder"></td>
    <td><select data-f="art" aria-label="Meldertyp">${typen(x.art || 'ORM')}</select></td><td><input data-f="text" maxlength="80" value="${esc(x.text ?? '')}" aria-label="Text / Bereich"></td><td><input data-f="ring" maxlength="60" ${listenAttr('gs-ringe')} value="${esc(x.ring ?? '')}" aria-label="Primärleitung"></td>
    <td><button type="button" class="b loesch" data-gsweg aria-label="Zeile entfernen" title="Zeile entfernen">×</button></td></tr>`;
  const ok = await dialog('Mehrere Meldegruppen anlegen', `<datalist id="gs-ringe">${ringe.map(r => `<option value="${esc(r)}">`).join('')}</datalist>
    <fieldset class="feld breit gs-reihe" id="gs-reihe"><legend>Reihe eintragen</legend><label>MG von <input id="gr-von" inputmode="numeric" size="5" maxlength="4"></label><label>bis <input id="gr-bis" inputmode="numeric" size="5" maxlength="4"></label><label>Melder je Gruppe <input id="gr-anz" inputmode="numeric" size="4" maxlength="3"></label>
      <label>Meldertyp <select id="gr-art">${typen('ORM')}</select></label><label>Primärleitung <input id="gr-ring" maxlength="60" ${listenAttr('gs-ringe')} size="10"></label><button type="button" class="b klein" data-gsreihe>Zeilen eintragen</button></fieldset>
    <div class="tabelle-rahmen hoch"><table class="liste eng gs-tabelle"><thead><tr><th>MG</th><th>Melder</th><th>Meldertyp</th><th>Text / Bereich</th><th>Primärleitung</th><th></th></tr></thead><tbody id="gs-zeilen">${zeile({ mg: naechste })}</tbody></table></div>
    <p class="knopfreihe links"><button type="button" class="b klein" data-gsplus>＋ Zeile</button> <small class="mut">Melder werden je Gruppe ab 1 nummeriert. Vorhandene Gruppen bleiben unverändert.</small></p>`, {
    breit: true, okText: 'Anlegen', start: '#gr-von', beiOk: d => {
      const G = [...holG()], neu = [];
      for (const [i, tr] of $$('#gs-zeilen tr', d).entries()) {
        const f = k => $(`[data-f="${k}"]`, tr).value.trim(); if (!f('mg') && !f('anz')) continue;
        const mg = +f('mg'), anz = +f('anz'), art = f('art');
        if (!(mg >= 1 && mg <= 9999 && Number.isInteger(mg))) throw new Error(`Zeile ${i + 1}: Die Gruppennummer muss eine Zahl von 1 bis 9999 sein.`);
        if (!(anz >= 1 && anz <= 255 && Number.isInteger(anz))) throw new Error(`Zeile ${i + 1} (MG ${mg}): Bitte die Zahl der Melder angeben (1 bis 255).`);
        if (G.some(g => g.mg === mg)) throw new Error(`Zeile ${i + 1}: Die Meldegruppe ${mg} gibt es schon.`);
        if (neu.some(g => g.mg === mg)) throw new Error(`Die Meldegruppe ${mg} steht zweimal in der Tabelle.`);
        neu.push({ id: 'g' + mg, mg, typ: AG.gruppenArt(art), art, text: f('text'), ring: f('ring'), melder: Array.from({ length: anz }, (_, k) => ({ nr: k + 1 })) });
      }
      if (!neu.length) throw new Error('Bitte mindestens eine Zeile mit Gruppe und Zahl der Melder ausfüllen.');
      const viel = neu.filter(g => g.melder.length > normMax(g.typ)); bestaetigen(d, viel.length ? `Über der Normgrenze (32 Melder je Gruppe, nicht automatische 10): ${viel.map(g => `MG ${g.mg} mit ${g.melder.length}`).join(', ')}.` : '');
      sichern(neu, G); toast(mehrzahl(neu.length, 'Gruppe angelegt', 'Gruppen angelegt'));
    }
  }, d => d.addEventListener('click', e => {
    const tb = $('#gs-zeilen', d), f = d.querySelector('.fehler');
    if (e.target.closest('[data-gsweg]')) { e.target.closest('tr').remove(); if (!tb.children.length) tb.insertAdjacentHTML('beforeend', zeile()); return; }
    if (e.target.closest('[data-gsplus]')) { const M = $$('[data-f="mg"]', tb).map(i => +i.value || 0), l = tb.lastElementChild; tb.insertAdjacentHTML('beforeend', zeile({ mg: Math.max(0, ...M) ? Math.max(...M) + 1 : '', art: l ? $('[data-f="art"]', l).value : 'ORM', ring: l ? $('[data-f="ring"]', l).value : '' })); $('[data-f="anz"]', tb.lastElementChild).focus(); return; }
    if (!e.target.closest('[data-gsreihe]')) return;
    f.textContent = ''; const v = +$('#gr-von', d).value, b = +($('#gr-bis', d).value || v), anz = +$('#gr-anz', d).value;
    if (!(v >= 1) || !(b >= v) || b - v > 499) { f.textContent = 'Reihe: bitte „MG von“ und „bis“ als Zahlen eintragen (höchstens 500 Gruppen).'; return; }
    if (!(anz >= 1 && anz <= 255)) { f.textContent = 'Reihe: bitte die Zahl der Melder je Gruppe eintragen (1 bis 255).'; return; }
    for (const tr of $$('tr', tb)) if (!$('[data-f="anz"]', tr).value.trim() && !$('[data-f="text"]', tr).value.trim()) tr.remove();   // leere Zeilen weichen der Reihe
    const hat = new Set($$('[data-f="mg"]', tb).map(i => +i.value));
    for (let mg = v; mg <= b; mg++) if (!hat.has(mg)) tb.insertAdjacentHTML('beforeend', zeile({ mg, anz, art: $('#gr-art', d).value, ring: $('#gr-ring', d).value.trim() }));
  }));
  return ok;
}
A.melderEinzeln = async el => {
  const a = hol(AID), G = [...(a.gruppen || [])], g = G.find(x => x.mg === +el.dataset.mg), ema = a.typ === 'EMA', L = F.listen();
  const SP = ema ? [['atyp', 'Alarmtyp', L.emaAlarm], ['mtyp', 'Meldertyp', L.emaMelder], ['text', 'Text'], ['ort', 'Installationsort'], ['bereich', 'Bereich']]
    : [['art', 'Meldertyp', null, true], ['ort', 'Einbauort / Text'], ['lage', 'Lage', null, false, MP.LAGE], ['alter', 'Melderalter'], ['adresse', 'Adresse/SN']];   // Adresse/SN: wird mit den Markern der Pläne verglichen (Liste 13.12.2026)
  const zelle = (m, k, [f, , werte, typSel, opt]) => typSel ? `<select data-m="${k}" data-f="${f}"><option value="">wie Gruppe</option>${F.MELDERTYPEN.map(([t]) => `<option ${m[f] === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`
    : opt ? `<select data-m="${k}" data-f="${f}">${opt.map(([v, t]) => `<option value="${v}" ${(f === 'lage' ? MP.lageWert(m[f]) : m[f] || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`
    : `<input data-m="${k}" data-f="${f}" value="${esc(m[f] || '')}" maxlength="80" ${werte ? listenAttr('dl-' + f) : ''} ${f === 'alter' || f === 'adresse' ? 'size="7"' : ''}>`;
  const ok = await dialog(`Melder der Meldegruppe ${g.mg}`, `<p class="mut">${ema ? 'Angaben je Melder wie in der Melderprüfliste der EMA-Wartungsmappe (Vorschläge, freie Eingabe möglich).' : `Abweichungen je Melder; leer = wie die Gruppe (${esc(g.art || '–')}).`}</p>
    ${SP.filter(x => x[2]).map(([f, , w]) => `<datalist id="dl-${f}">${w.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`).join('')}
    <div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Nr.</th>${SP.map(x => `<th>${x[1]}</th>`).join('')}</tr></thead><tbody>
    ${(g.melder || []).map((m, k) => `<tr><td>${m.nr}</td>${SP.map(x => `<td>${zelle(m, k, x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, {
    breit: true, beiOk: d => {
      const M = g.melder.map(m => ({ ...m }));
      for (const i of $$('[data-m]', d)) { const m = M[+i.dataset.m], w = i.value.trim();
        if (i.dataset.f === 'alter' && w && w !== m.alter) { const f = AG.alterFehler(w, F.datumTeile(w), heute()); if (f) throw new Error(`Melder ${m.nr}: ${f}`); }
        if (i.value.trim()) m[i.dataset.f] = i.value.trim(); else delete m[i.dataset.f]; }
      g.melder = M; speichere('anlage', AID, { gruppen: G });
    }
  });
  if (ok) UI.neuZeichnen();
};
A.melderImport = () => melderImportDialog(AID);

// --- Übertragungsgerät der Einbruchmeldeanlage (Geräte und Wachdienst)
function ueGeraete(z, a, t) {
  const L = a.uegeraete || [], ed = technikEd(a), fl = t.felder.filter(f => f.bereich === 'ue');
  z.innerHTML = `<div class="titelzeile"><h2>Übertragungsgerät</h2>${ed ? '<button class="b primaer" data-a="ueNeu">＋ Übertragungsgerät</button>' : ''}</div>
    <table class="liste"><thead><tr><th>Hersteller</th><th>Typ</th><th>Standort</th><th>Bemerkung</th><th></th></tr></thead><tbody>
    ${L.map((u, i) => `<tr><td>${esc(u.hersteller || '')}</td><td>${esc(u.typ || '')}</td><td>${esc(u.ort || '')}</td><td>${escz(u.bem || '')}</td><td>${ed ? `<button class="b mini" data-a="ueBearb" data-i="${i}">Bearbeiten</button>` : ''}</td></tr>`).join('')}</tbody></table>
    ${L.length ? '' : '<p class="leer">Kein Übertragungsgerät erfasst – dann entfällt die Ab- und Anmeldung in der Wartung.</p>'}
    <h3>Wachdienst</h3><div class="raster karte" id="uewach">${felder(fl.map(f => [f.id, f.name, 'text']), a.seiten || {}, 'uw-')}</div>${ed ? '<button class="b" data-a="ueWachSpeichern">Speichern</button>' : ''}`;
}
const UEFELD = (alt = false) => [['hersteller', 'Hersteller', 'liste', { werte: F.listen().ueHersteller.map(x => x[0]) }], ['typ', 'Typ', 'liste', { pflicht: true, altleer: alt, nach: { feld: 'hersteller', gruppen: F.listen().ueHersteller } }], ['ort', 'Standort', 'text'], ['bem', 'Bemerkung', 'textlang', { zeilen: 2 }]];
A.ueNeu = () => listenDialog('uegeraete', 'Übertragungsgerät', UEFELD(), -1);
A.ueBearb = el => listenDialog('uegeraete', 'Übertragungsgerät', UEFELD(true), +el.dataset.i);
A.ueWachSpeichern = () => { const a = hol(AID); speichere('anlage', AID, { seiten: { ...(a.seiten || {}), ...lesen($('#uewach')) } }); toast('Gespeichert.'); };

// --- Steuergruppen
function steuer(z, a) {
  const L = a.steuer || [], ed = technikEd(a), Z = SMX.zuordnungenAus(a), ZA = Z.length ? Z : SMX.ausAlterMatrix(a.matrix || {}, L);
  // Vorgabe Timon 29.12.2026: Übersicht als Liste, Klick klappt die Einzelheiten auf (steuerliste.js)
  const knoepfe = s => { const i = L.indexOf(s); return `${ed ? `<button class="b klein" data-a="steuerKopie" data-i="${i}">Kopieren</button>` : ''}<a class="b klein" data-a="sgMatrix" href="#/anlage/${esc(a.id)}/technik/steuermatrix">Steuermatrix</a>${ed ? `<button class="b loesch" data-a="steuerWeg" data-i="${i}" aria-label="${esc([SA.nrVon(s), SA.nameVon(s)].filter(Boolean).join(' '))}: Löschen" title="${esc([SA.nrVon(s), SA.nameVon(s)].filter(Boolean).join(' '))}: Löschen">${PAPIERKORB}</button>` : ''}`; };
  z.innerHTML = `${ed ? SK.sgKarte(sgZiel(a), a, { arten: SD.artWahl() }) : (SK.sgLeer(a.sgv) ? '' : `<p class="mut klein" id="sg-nur-lesen">${esc('Offener Steuergruppen-Vorschlag aus dem Import – Übernehmen nur mit Schreibrecht')}</p>`)}<div class="titelzeile"><h2>Steuergruppen</h2>${anleitungLink('bedienung-steuergruppen')}${ed ? `<div class="knopfreihe">${L.filter(SA.istUebertragung).length > 1 ? '<button class="b" data-a="ueZusammenAnlage">Übertragungen zusammenführen</button>' : ''}<button class="b" data-a="anMehrere" data-l="steuer">Mehrere anlegen</button><button class="b primaer" data-a="steuerNeu">＋ Steuergruppe</button></div>` : ''}</div>
    ${L.length ? SL.steuerListeHtml(L, { key: a.id, kf: s => SMX.kurzfassung(s.id, ZA), stand: SL.steuerStand(a.id), knoepfe, bearb: s => bearbKnopf(ed, 'steuerBearb', L.indexOf(s), [SA.nrVon(s), SA.nameVon(s)].filter(Boolean).join(' ')), ue: ueVon(a), mehrere: SD.znrFragen({}, a.geraeteliste, L) }) : '<p class="leer">Keine Steuergruppen.</p>'}`;
}
const ueVon = a => (a.geraeteliste || []).filter(istUeGeraet);
/** Angaben für den Dialog „Steuergruppe“ */
const steuerRahmen = (a, w) => ({ ue: ueVon(a), kf: w.id ? SMX.kurzfassung(w.id, SMX.zuordnungenAus(a)) : '', znr: SD.znrFragen(w, a.geraeteliste, a.steuer) });
A.sgMatrix = el => { location.hash = el.getAttribute('href'); };
A.steuerWeg = async el => { const a = hol(AID), L = [...(a.steuer || [])], s = L[+el.dataset.i]; if (!s || !technikEd(a)) return;
  if (!await frage('Steuergruppe löschen', `„${s.gruppe}“ löschen? Zuordnungen der Steuermatrix verlieren diese Steuerung.`, 'Löschen')) return;
  L.splice(+el.dataset.i, 1); speichere('anlage', AID, { steuer: L }); UI.neuZeichnen(); };
// P2.4 (Spec P2): Steuergruppen-Vorschlag aus dem Melder-Import (a.sgv) – dieselbe Karte wie in der IBN (sgkarte.js). Die Anlage ist hier nicht gesperrt:
// „Übernehmen“ schreibt a.steuer direkt (nur mit Schreibrecht) – zugeordnete Gruppen nach Id (steuerimport.js › umsetzen), neue angehängt, nicht genannte unverändert;
// „ignorieren“ merkt die Teilnehmer in a.sgi. listenBasis (Zusammenführung je Id) setzt speicher.js.
export const sgZiel = a => ({ art: 'anlage', id: a.id || AID, vorhandene: x => x.steuer || [], uebernehmen: sgUebernehmen, ueGeraete: ueVon });
export const steuerFrei = a => technikEd(a);
function sgUebernehmen(a, Z, W) {
  if (!technikEd(a)) { toast(F.darf(1) ? 'Steuergruppen ändert man über einen Vorgang (✎ Ändern).' : 'Keine Berechtigung, Steuergruppen zu ändern.', 'fehler'); return; }
  const v = a.sgv; if (!v?.gruppen?.length) return;
  const M = IV.beginne(a.id), tn = v.tn || [], B = a.steuer || [], { neu, geaendert, ignoriert } = SI.umsetzen(v, B.filter(x => x?.id != null), Z, W, new Map(B.filter(x => x?.id != null).map(x => [String(x.id), x])));
  const out = { sgv: null }, matrix = (id, g) => { const m = SG.importZuordnung(id, g, tn); if (m && !a['sm_' + m.id]) out['sm_' + m.id] = m.z; };   // Auslöser aus der Datei (29.12.2026)
  for (const [e, g] of neu) matrix(e.id, g);
  for (const [id, [h, , g]] of geaendert) if (!h.durch && !SMX.zuordnungenAus(a).some(m => (m.steuer || []).includes(id))) matrix(id, g);
  if (geaendert.size || neu.length) out.steuer = [...B.map(x => geaendert.get(String(x?.id))?.[1] || x), ...neu.map(x => x[0])];
  if (ignoriert.length) out.sgi = [...new Set([...(a.sgi || []).map(String), ...ignoriert])];
  speichere('anlage', a.id, out);
  const text = SI.ergebnisText(neu.length, geaendert.size); M.ende({ art: 'anlage', dateien: v.dateien || [], was: `Steuerungen: ${text}` });
  toast(`Steuerungen: ${text}.`); UI.neuZeichnen();
}
/** Liste vom 14.12.2026 (D4): Gerät der Geräteaufstellung → ÜE der BMA (fwp/ÜE) und Steuergruppe der Anlage (Haken „als Steuergruppe anlegen“, keine Dublette) */
// Liste vom 15.12.2026 (P1.5, D4): das Gerät merkt sich die Id seiner Steuergruppe (g.steuerId); Umbenennen ändert diese Gruppe, eine gelöschte
// kommt erst bei erneutem Setzen des Hakens wieder (vorher: Gerät vor der Änderung). Setzt g.steuerId bei einer neuen Gruppe.
function weitergabe(a, g, vorher = {}) {
  const z = {}, s = F.typInfo(a.typ).steuer && steuerAusGeraet(g, a.steuer || [], vorher);
  if (a.typ === 'BMA' && a.ue !== true && istUeGeraet(g)) z.ue = true;
  if (s?.id) z.steuer = (a.steuer || []).map(x => x.id === s.id ? s : x);
  else if (s) { const id = 's' + Date.now().toString(36); z.steuer = [...(a.steuer || []), { id, ...s }]; g.steuerId = id; }
  return z;
}
/** Was ein neues Gerät an anderer Stelle ergänzt (Entwurf 29.12.2026, Gerätetabelle): internes Netzteil einer Zentrale, wieder gültige Prüfpunkte. netz: Netzteile des Vorgangs */
export function ergaenzungen(a, g, netz = a.netz || []) {
  const n = F.typInfo(a.typ).netz && F.notstromDa(a) ? PG.netzteilZu(g, netz, NZ.zentraleName(g, [g])) : null, gr = PG.gruppeVon(g);
  return { netz: n && { id: uid('n'), ...n }, ohne: PG.ohneNachGeraet(a.ohne, [g]), keine: gr && a['glk_' + gr] ? 'glk_' + gr : '' };
}
const ergaenzen = (a, g) => { const e = ergaenzungen(a, g); return { ...(e.netz ? { netz: [...(a.netz || []), e.netz] } : {}), ...(e.ohne ? { ohne: e.ohne } : {}), ...(e.keine ? { [e.keine]: null } : {}) }; };
/** nächste Zentralennummer für eine weitere Zentrale, sonst nichts */
export const weitereZentrale = (g, L) => { const Z = NZ.zentralen(L); return istZentrale(g) && Z.length && !g.znr ? { znr: String(Math.max(...Z.map(x => +znrVon(x) || 1)) + 1) } : {}; };
/** Gerät aus der Eingabezeile an die Anlage → Kennung */
function geraetAnlegen(x) {
  const a = hol(AID), L = a.geraeteliste || [], g0 = { ...geraetLesen(x), id: uid('g') }, g = { ...g0, ...weitereZentrale(g0, L) }, wg = weitergabe(a, g, {}), e = ergaenzen(a, g), L2 = hauptzentraleSetzen([...L, g]);
  speichere('anlage', AID, { geraeteliste: L2, ...wg, ...e, ...(!a.hersteller && !a.modell ? zentraleFelder(a, L2) : {}) });
  GT.melden(g, { netz: !!e.netz, punkte: !!e.ohne, ue: PG.ueFehltMeldung(g) }); return g.id;
}
/** Netzteil: Zahlenfelder und Zusammenhang der Angaben (auch im Entwurf eines Vorgangs) */
export function netzPruefen(d, x, alt = {}) {   // alt: bisheriger Eintrag – unveränderte ältere Werte sperren das Speichern nicht
  AG.netzZahlen(Object.fromEntries(Object.entries(x).filter(([k, v]) => String(v ?? '') !== String(alt?.[k] ?? ''))));
  const da = AG.netzFragen(alt, heute()); for (const f of AG.netzFragen(x, heute())) if (!da.includes(f)) bestaetigen(d, f);
}
/** erstes Feld beim Neuanlegen (Fokus am PC) – Listen mit „Speichern und neu“ */
export const AL_START = { netz: '#f-ort', steuer: '#f-gruppe', geraeteliste: '#gd-art', bereiche: '#f-name' };
export async function listenDialog(feld, titel, FELDER, i, vor = {}, dazu = {}) {   // vor: Vorbelegung eines neuen Eintrags · dazu: weitere Felder der Anlage, die mit dem Eintrag gespeichert werden
  const a = hol(AID), L = [...(a[feld] || [])], GR = a.geraeteliste || [], w0 = i >= 0 ? L[i] : vor, w = feld === 'netz' ? ND.netzWerte(i >= 0 ? w0 : ND.netzVorgabe(w0, a.typ), GR) : w0;
  const pruef = feld === 'netz' ? (x, d) => netzPruefen(d, x, w) : () => {};
  const gl = feld === 'geraeteliste', st = feld === 'steuer';
  const ok = await dialog(titel, `${st ? SD.steuerHtml(w, steuerRahmen(a, w)) : feld === 'netz' ? ND.netzHtml(FELDER, w, GR, L) : `<div class="raster">${felder(FELDER, w)}</div>`}${gl && F.typInfo(a.typ).steuer ? ueBlockHtml(w) : ''}`, { breit: st || feld === 'netz', start: i >= 0 ? '' : feld === 'steuer' && !w.nr ? '#f-nr' : AL_START[feld],
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button>${i < 0 && AL_START[feld] && !vor.marker ? AL.SPEICHERN_NEU : ''}<button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); let x = st ? SD.steuerLesen(d, w) : gl ? ueLesen(d, geraetLesen(lesen(d))) : (({ typsuche, ...r }) => r)(lesen(d)); pruef(x, d); if (feld === 'netz') x = ND.netzZentralePruefen(x, w, GR, L); x.id = w.id || feld[0] + Date.now().toString(36); const gx = { ...w, ...x }; if (gl && i < 0) { Object.assign(x, weitereZentrale(gx, L)); GT.eingabeLeeren('a:' + AID); } const wg = gl ? { ...weitergabe(a, gx, w), ...(i < 0 ? ergaenzen(a, gx) : {}) } : {}; if (gx.steuerId) x.steuerId = gx.steuerId; const neu = i >= 0 ? { ...w, ...x } : { ...vor, ...x }; if (gl) for (const f of ZF_SCHLUESSEL) if (!(f in x)) delete neu[f];   // geleerte Zusatzfelder (auch „Hauptzentrale“) entfallen
      if (i >= 0) L[i] = neu; else L.push(neu); const L2 = gl ? hauptzentraleSetzen(L, x.haupt ? x.id : null) : L;
      speichere('anlage', AID, { [feld]: L2, ...dazu, ...wg, ...(gl && x.haupt ? zentraleFelder(a, L2) : {}) }); }
  }, gl ? geraetSichtbar : st ? SD.steuerBinden : feld === 'netz' ? d => ND.netzBinden(d, GR) : null);
  if (ok === 'weg' && await frage('Löschen', 'Eintrag wirklich löschen?', 'Löschen')) { const [weg] = L.splice(i, 1), N = a.netz || [], N2 = gl ? N.filter(n => !(n.zentrale && n.zentrale === weg.id && PG.netzteilLeer(n))) : N;   // von selbst ergänztes, leeres Netzteil geht mit
    speichere('anlage', AID, { [feld]: gl ? hauptzentraleSetzen(L) : L, ...(N2.length < N.length ? { netz: N2 } : {}) }); }
  if (ok && ok !== 'weg' && gl && F.typInfo(a.typ).steuer) await ueSteuerungAnlage(w);
  if (ok) UI.neuZeichnen();
  if (ok === 'weiter') return listenDialog(feld, titel, FELDER, -1, AL.folge(feld, L.at(-1)));
}
/** 3.4 B4: nach dem Speichern eines ÜE-Geräts an der Anlage die Steuerungen der Meldungen abgleichen */
async function ueSteuerungAnlage(vorher) {
  const a = hol(AID), g = (a.geraeteliste || []).find(x => x.id === vorher.id) || (a.geraeteliste || []).at(-1); if (!g || (!istUeGeraet(g) && !(vorher.meldungen || []).length)) return;
  const ab = SG.ueAbgleich(istUeGeraet(g) ? g : { ...g, meldungen: [] }, vorher, a.steuer || []), f = {};
  let L = [...(a.steuer || []), ...ab.neu];
  for (const n of ab.neu) { const z = ueZuordnung(n, F.gruppenVon(a).map(x => x.mg)); if (z) f['sm_' + uid()] = z; }
  if (await ueEntfernenFragen(ab, a.steuer || [])) L = L.filter(x => !ab.weg.includes(x.id)).map(x => ab.aendern.find(y => y.id === x.id) || x);
  if (ab.neu.length || L.length !== (a.steuer || []).length || ab.aendern.length) speichere('anlage', AID, { steuer: L, ...f });
}
/** 3.4 B4: mehrere ÜE-Steuerungen zu einer Gruppe zusammenführen (z. B. „Störung + Abschaltung“ auf einem Kontakt) – Auswahl im Dialog */
export async function ueZusammenDialog(gruppen) {
  const G = gruppen.filter(SA.istUebertragung); if (G.length < 2) { toast('Es gibt keine zwei Übertragungen zum Zusammenführen.'); return null; }
  return dialog('Übertragungen zusammenführen', `<p class="mut">Welche Übertragungen liegen auf einem gemeinsamen Kontakt? Die Meldungen bleiben in der Gruppe einzeln aufgeführt.</p>
    ${G.map(x => `<label class="check"><input type="checkbox" data-ue-st="${esc(x.id)}" data-ue="${esc(x.ue || '')}"> ${esc(x.gruppe)}</label>`).join('<br>')}`, {
    okText: 'Zusammenführen', beiOk: d => { const ids = $$('[data-ue-st]:checked', d).map(c => c.dataset.ueSt); if (ids.length < 2) throw new Error('Bitte mindestens zwei Übertragungen wählen.');
      if (new Set($$('[data-ue-st]:checked', d).map(c => c.dataset.ue)).size > 1) throw new Error('Nur Meldungen derselben Übertragungseinrichtung zusammenführen.'); return ids; } });
}
A.ueZusammenAnlage = async () => {
  const a = hol(AID); if (!technikEd(a)) return; const ids = await ueZusammenDialog(a.steuer || []); if (!ids) return;
  const Z = SG.ueZusammenfuehren(ids.map(id => a.steuer.find(x => x.id === id))), f = { steuer: (a.steuer || []).filter(x => !ids.slice(1).includes(x.id)).map(x => x.id === Z.id ? Z : x) };
  for (const z of SMX.zuordnungenAus(a)) if ((z.steuer || []).some(s => ids.slice(1).includes(s))) { const { id, ...r } = z; f['sm_' + id] = { ...r, steuer: [...new Set(z.steuer.map(s => ids.includes(s) ? Z.id : s))] }; }
  speichere('anlage', AID, f); UI.neuZeichnen();
};
A.steuerNeu = () => listenDialog('steuer', 'Steuergruppe anlegen', [], -1, AL.steuerErste(hol(AID).steuer));
A.steuerBearb = el => listenDialog('steuer', 'Steuergruppe bearbeiten', [], +el.dataset.i);
A.steuerKopie = el => { const s = (hol(AID).steuer || [])[+el.dataset.i]; return s && listenDialog('steuer', 'Steuergruppe kopieren', [], -1, SD.steuerKopie(s)); };

// --- Netzteile
export const NFELD = () => [['ort', 'Standort / Bezeichnung', 'text', { pflicht: true }], ['hersteller', 'Hersteller', 'auswahl', { werte: GT.geraetHersteller }],
  ['typsuche', 'Typ suchen', 'text', { optional: 'nur Auswahlhilfe', max: 60, platz: 'Typ, Bezeichnung oder Art.-Nr.' }],   // K3.3: wie im Geräte-Dialog
  ['typ', 'Typ', 'auswahl', { nach: { feld: ['hersteller', 'typsuche'], optionen: ({ hersteller, typsuche }) => typOptionen({ kat: 'netzteil', hersteller, typsuche }) } }], ['einbau', 'Einbaudatum Akku', 'datum'], ['akku', 'Akku-Hersteller', 'auswahl', { werte: F.akkuListe().map(h => h.n) }], ['akkutyp', 'Akkutyp', 'auswahl', { nach: { feld: 'akku', gruppen: F.akkuListe(), form: { name: h => h.n, werte: h => h.t.map(x => x.t) } } }], ['ah', 'Nennkapazität je Akku (Ah)', 'auswahl', { werte: F.akkuKapazitaeten() }],
  ['anz', 'Anzahl Akkus', 'zahl'], ['ub', 'Betriebsspannung (V)', 'wahl', { werte: ['12', '24'] }], ['bf', 'Bemessungsfaktor', 'wahl', { werte: ['1', '1,25'] }],
  ['din', 'Geforderte Überbrückungszeit (h)', 'wahl', { werte: hol(AID)?.typ === 'EMA' ? F.listen().emaDin : F.listen().din }], ['ulv', 'Ladespannung laut Hersteller (V)', 'text', { max: 20, platz: 'z. B. 14,4–14,6', optional: 'leer: 13,4–13,9 V je 12 V', hilfe: 'Nur bei abweichenden Netzteilen.' }], ['ul', 'Ladespannung (V)', 'zahl'], ['ua', 'Akkuspannung (V)', 'zahl'], ['ir', 'Ruhestrom (mA)', 'zahl'], ['ia', 'Alarmstrom (mA)', 'zahl'],
  ['temp', 'Temperatur (°C)', 'zahl'], ['sich', 'Sicherungsbezeichnung', 'text'], ['bem', 'Bemerkung', 'textlang', { zeilen: 2 }]];
/** Ringdaten der Anlage für Verweise Netzteil → Modul (wie das Blockschaltbild ohne IBN: Import an der Anlage, frühere Inbetriebnahme, Meldegruppen) */
function ringeAnlage(a) {
  const frueher = liste('pruefung', x => x.anlage === a.id && F.ibnArt(x.art) && x.status !== 'abgebrochen').sort((x, y) => String(y.datum || '').localeCompare(String(x.datum || ''))).map(tnAusPruefung).find(L => L.length) || [];
  return teilnehmerQuelle({ anlage: a.teilnehmer || [], frueher, gruppen: a.gruppen || [] }).T;
}
/** P1.11: Hinweis an einem Netzteil, dessen Modul es in den Ringdaten nicht (mehr eindeutig) gibt – Auswahl der Module nur mit Schreibrecht */
function netzVerweis(n, T, FELD, ed) {
  const r = n?.modul && n.id && T.length ? modulOffen(n, T) : null; if (!r) return '';   // auch der eindeutige Fall: zuordnen tut der Benutzer
  const was = ref => { const i = ref.indexOf('#'), f = ref.slice(0, i), k = [...FELD].find(([, v]) => v === f)?.[0] || '|', j = k.indexOf('|'); return `Zentrale ${k.slice(0, j)} · Ring ${k.slice(j + 1)} · Adresse ${ref.slice(i + 1)}`; };
  return `<br><span class="hinweis" data-verweis="${esc(n.id)}">⚠ Modul nicht gefunden – bitte neu zuordnen</span>${ed ? ` <select data-c="netzModul" data-id="${esc(n.id)}" aria-label="Modul für Netzteil ${esc(n.ort || '')} wählen"><option value="">Modul wählen …</option>${r.auswahl.map(x => `<option value="${esc(x)}">${esc(was(x))}${x === r.vorschlag ? ' (Vorschlag: gleiche Adresse)' : ''}</option>`).join('')}</select>` : ''}`;
}
A.netzModul = el => {   // nur durch den Benutzer, nur mit Schreibrecht; ändert nur modul am gewählten Eintrag (Liste aus dem aktuellen Stand)
  const a = hol(AID), id = el.dataset.id; if (!el.value || !a || !F.darf(1) || !(a.netz || []).some(n => n && String(n.id) === id)) return;
  speichere('anlage', AID, { netz: a.netz.map(n => n && String(n.id) === id ? { ...n, modul: el.value } : n) }); UI.neuZeichnen();
};
function netz(z, a) {
  const L = a.netz || [], ed = technikEd(a), RT = L.some(n => n?.modul) ? ringeAnlage(a) : [], RF = tnFelder(RT), offen = n => plausNetz(n, a, null), verweis = n => netzVerweis(n, RT, RF, ed);
  z.innerHTML = `<div class="titelzeile"><h2>Netzteile und Akkus</h2>${ed ? AL.kopfKnoepfe('data-a="netzNeu"', 'Netzteil', 'data-a="anMehrere" data-l="netz"') : ''}</div>
    ${!F.notstromDa(a) ? '<p class="hinweis">Laut Anlagendaten keine Notstromversorgung – Akkupunkte entfallen in der Prüfung.</p>' : ''}
    ${L.length ? AL.netzListe(L, { key: a.id, geraete: a.geraeteliste, zusatz: n => { const h = offen(n).length + F.messHinweise(n).length; return `${verweis(n) ? ' <span class="marke gelb">Modul nicht gefunden</span>' : ''}${h ? ` <span class="marke gelb">${mehrzahl(h, 'Hinweis', 'Hinweise')}</span>` : ''}`; },
      fuss: n => { const pl = offen(n), v = verweis(n); return `${v ? `<div class="sl-hinweis">${v.replace(/^<br>/, '')}</div>` : ''}${pl.length ? plausHtml(pl, n.abw, `n:${a.id}:${n.id}`, !ed) : ''}`; },
      bearb: (n, i) => bearbKnopf(ed, 'netzBearb', i, n.ort), knoepfe: (n, i) => ed ? `<button class="b klein" data-a="anKopie" data-l="netz" data-i="${i}">Kopieren</button>` : '' }) : '<p class="leer">Keine Netzteile erfasst.</p>'}<p class="mut klein">Überbrückungszeit = (Kapazität ÷ Bemessungsfaktor − Alarmstrom × 0,5 h) ÷ Ruhestrom. Akkutausch nach ${mehrzahl(+F.vorgaben().akkuJahre || 4, 'Jahr', 'Jahren')}.</p>`;
}
/** Knopf „Bearbeiten“ einer Zeile der Übersichten */
const bearbKnopf = (ed, a, i, name, dazu = '') => ed ? `<button class="b mini" data-a="${a}" data-i="${i}"${dazu} aria-label="Bearbeiten: ${esc(name || 'Eintrag')}">Bearbeiten</button>` : '';
/** 29.12.2026: mehrere Einträge auf einmal anlegen bzw. einen Eintrag kopieren */
A.anMehrere = async el => { const l = el.dataset.l, a = hol(AID);
  const n = await AL.mehrereAnlegen({ liste: l, da: a[l] || [], geraete: a.geraeteliste, kategorien: GKAT(), hersteller: GT.geraetHersteller(), speichern: E => { const L = [...(hol(AID)[l] || []), ...E.map(x => ({ ...x, id: uid(l[0]) }))]; speichere('anlage', AID, { [l]: L }); } });
  if (n) { toast(mehrzahl(n, 'Eintrag angelegt', 'Einträge angelegt')); UI.neuZeichnen(); } };
A.anKopie = el => { const l = el.dataset.l, x = (hol(AID)[l] || [])[+el.dataset.i]; return x && listenDialog(l, l === 'netz' ? 'Netzteil kopieren' : 'Gerät kopieren', l === 'netz' ? NFELD() : GLF, -1, AL.kopie(l, x)); };
A.netzNeu = () => listenDialog('netz', 'Netzteil anlegen', NFELD(), -1);
A.netzBearb = el => listenDialog('netz', 'Netzteil bearbeiten', NFELD(), +el.dataset.i);

// --- Seiten der weiteren Anlagentypen (Angaben und Gerätelisten)
export const feldArt = f => [f.id, f.name, f.art === 'wahl' ? 'wahl' : f.art === 'janein' ? 'janein' : f.art === 'zahl' ? 'zahl' : f.art === 'textlang' ? 'textlang' : f.art === 'datum' ? 'datum' : 'text', { werte: f.werte, pflicht: !!f.haupt }];
function seite(z, a, s, t) {
  const fl = t.felder.filter(f => f.bereich === s.id), ed = technikEd(a);
  if (s.art === 'angaben') {
    const w = a.seiten || {};
    z.innerHTML = `<div class="titelzeile"><h2>${esc(s.titel)}</h2>${ed ? '<button class="b primaer" data-a="seiteSpeichern">Speichern</button>' : ''}</div><div class="raster karte" id="seitef" data-seite="${s.id}">${felder(fl.map(feldArt), w, 'sf-')}</div>`;
    if (!ed) $$('#seitef [data-k]').forEach(i => { i.disabled = true; });
    return;
  }
  const L = (a.geraete || {})[s.id] || [], ls = LU.istLinien(s.id);
  z.innerHTML = `<div class="titelzeile"><h2>${esc(s.titel)}</h2>${ls ? anleitungLink('bedienung-lautsprecherverzeichnis') : ''}<div class="knopfreihe">${ls ? LU.knoepfe('anlage:' + a.id, L, ed) : ''}${ed ? `<button class="b primaer" data-a="geraetNeu" data-s="${s.id}">＋ ${esc(s.eintrag || 'Eintrag')}</button>` : ''}</div></div>${ls ? LU.summe(L) : ''}
    ${L.length ? AL.seitenListe(L, fl, 's' + s.id, { ...(ls ? LU.optionen() : {}), key: a.id, bearb: (r, i) => bearbKnopf(ed, 'geraetBearb', i, r[(fl.find(f => f.haupt) || fl[0])?.id], ` data-s="${esc(s.id)}"`) }) : '<p class="leer">Noch keine Einträge.</p>'}${s.pruefen ? '<p class="mut klein">Diese Liste wird in der Wartung Zeile für Zeile geprüft.</p>' : ''}`;
}
A.seiteSpeichern = () => { const a = hol(AID), x = lesen($('#seitef')); speichere('anlage', AID, { seiten: { ...(a.seiten || {}), ...x } }); toast('Gespeichert.'); UI.neuZeichnen(); };
async function geraetDialog(sid, i) {
  const a = hol(AID), t = F.typInfo(a.typ), s = t.seiten.find(x => x.id === sid), fl = t.felder.filter(f => f.bereich === sid);
  const G = { ...(a.geraete || {}) }, L = [...(G[sid] || [])], w = i >= 0 ? L[i] : {}, ls = LU.istLinien(sid);
  const ok = await dialog(`${s.eintrag || 'Eintrag'} ${i >= 0 ? 'bearbeiten' : 'anlegen'}`, `<div class="raster">${felder(fl.map(feldArt), w)}</div>${ls ? LU.dialogHtml(w) : ''}`, { breit: ls,
    knoepfe: `${i >= 0 ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); let x = { ...w, ...lesen(d), id: w.id || 'r' + Date.now().toString(36) }; if (ls) x = LU.dialogLesen(d, x, w); if (i >= 0) L[i] = x; else L.push(x); G[sid] = L; speichere('anlage', AID, { geraete: G }); }
  }, ls ? LU.dialogBinden : null);
  if (ok === 'weg' && await frage('Löschen', 'Eintrag wirklich löschen?', 'Löschen')) { L.splice(i, 1); G[sid] = L; speichere('anlage', AID, { geraete: G }); }
  if (ok) UI.neuZeichnen();
}
A.geraetNeu = el => geraetDialog(el.dataset.s, -1);
A.geraetBearb = el => geraetDialog(el.dataset.s, +el.dataset.i);


// --- Bereiche (Ortsstruktur): in der Wartung je Bereich „Bauliche Änderungen“
/** Geräte der Anlage, die sich Bereichen zuordnen lassen (zusatz: Einträge aus dem Entwurf einer Inbetriebnahme je Liste) */
export function bereichGeraete(a, zusatz = {}) {
  const t = F.typInfo(a.typ), mit = (k, L) => [...(L || []), ...(zusatz[k] || [])];
  return BER.geraeteWahl({ netz: t.netz ? mit('netz', a.netz) : [], steuer: t.steuer ? mit('steuer', a.steuer) : [], geraeteliste: mit('geraeteliste', a.geraeteliste),
    listen: (t.seiten || []).filter(x => x.art === 'liste').map(x => { const fl = t.felder.filter(f => f.bereich === x.id); return [x.id, x.titel, mit('s' + x.id, (a.geraete || {})[x.id]), (fl.find(f => f.haupt) || fl[0])?.id]; }) });
}
/** Formular eines Bereichs: Bezeichnung, übergeordneter Bereich, Meldegruppen, Notizen, Geräte (Liste 12.12.2026).
    gruppen: vorhandene Meldegruppen [{ mg, text }] zum Antippen (Rückmeldung 13.12.2026: keine Nummernliste mehr); null = Anlage ohne Melder */
export function bereichFormular(L, w, wahl, gruppen) {
  const E = BER.moeglicheEltern(L, w.id || ''), G = [...new Set(wahl.map(x => x[2]))], hat = new Set(w.geraete || []);
  return `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 80 }], ['eltern', 'Übergeordneter Bereich', 'wahl', { werte: E.map(b => [b.id, '– '.repeat(b.tiefe) + b.name]) }],
    ['notiz', 'Notizen', 'textlang', { max: 2000, zeilen: 3 }]], { ...w, notiz: w.notiz ?? w.bem ?? '' })}
    ${gruppen ? gruppenWahlHtml(gruppen, w.mg || [], { frei: true }) : ''}
    ${wahl.length ? `<fieldset class="feld breit ber-geraete" data-bereich="geraete"><legend>Geräte in diesem Bereich</legend>${G.map(g => `<div class="ber-gruppe"><small class="mut">${esc(g)}</small>${wahl.filter(x => x[2] === g).map(([k, n]) => `<label class="check"><input type="checkbox" data-geraet="${esc(k)}" ${hat.has(k) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</div>`).join('')}</fieldset>` : ''}</div>`;
}
export const bereichLesen = d => { const x = lesen(d); return { name: x.name, eltern: x.eltern || '', notiz: x.notiz || '', geraete: $$('[data-geraet]:checked', d).map(c => c.dataset.geraet), ...($('#gw', d) ? { mg: gruppenWahlLesen(d) } : {}) }; };
function bereicheSeite(z, a, t) {
  const L = a.bereiche || [], ed = technikEd(a), wahl = bereichGeraete(a);
  z.innerHTML = `<div class="titelzeile"><h2>Bereiche</h2>${ed ? AL.kopfKnoepfe('data-a="berNeu"', 'Bereich', 'data-a="anMehrere" data-l="bereiche"') : ''}</div>
    <p class="mut">Z. B. Gebäude, Geschosse oder Nutzungseinheiten. Die Wartung fragt je Bereich nach baulichen Änderungen.</p>
    ${L.length ? AL.bereichListe(L, wahl, t.melder, { key: a.id, bearb: b => ed ? `<button class="b mini" data-a="berBearb" data-id="${esc(b.id)}" aria-label="Bearbeiten: ${esc(b.name)}">Bearbeiten</button>` : '',
      knoepfe: b => ed ? `<button class="b klein" data-a="berNeu" data-eltern="${esc(b.id)}" title="Unterbereich von „${esc(b.name)}“ anlegen">＋ Unterbereich</button>` : '' }) : '<p class="leer">Keine Bereiche.</p>'}`;
}
async function berDialog(id, eltern = '') {
  const a = hol(AID), L = [...(a.bereiche || [])], alt = L.find(b => b.id === id), w = alt ? { ...alt } : { eltern };
  const ok = await dialog(alt ? 'Bereich bearbeiten' : eltern ? 'Neuer Unterbereich' : 'Neuer Bereich', bereichFormular(L, w, bereichGeraete(a), F.typInfo(a.typ).melder ? (a.gruppen || []).map(g => ({ mg: g.mg, text: g.text })) : null), { start: alt ? '' : '#f-name',
    knoepfe: `${alt ? '<button class="b gefahr" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button>${alt ? '' : AL.SPEICHERN_NEU}<button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const n = { id: alt?.id || 'b' + Date.now().toString(36), ...bereichLesen(d) }; if (alt) L[L.indexOf(alt)] = n; else L.push(n); speichere('anlage', AID, { bereiche: L }); }
  });
  if (ok === 'weg' && await frage('Bereich löschen', BER.nachfahren(L, id).size ? ['Diesen Bereich löschen?', ['bleibt', 'Bleibt erhalten', 'Unterbereiche', 'rücken eine Ebene auf']] : 'Diesen Bereich löschen?', 'Löschen')) speichere('anlage', AID, { bereiche: BER.ohne(L, id) });
  if (ok) UI.neuZeichnen();
  if (ok === 'weiter') return berDialog('', L.at(-1).eltern || '');
}
A.berNeu = el => berDialog('', el?.dataset?.eltern || '');
A.berBearb = el => berDialog(el.dataset.id);

// --- Geräteaufstellung (wie die Servex-Geräteaufstellung; Word-Ausgabe und -Einlesen)
// Geräte mit Typ (Liste vom 14.12.2026, Paket D): Kategorie (Einträge ohne kat gelten als „sonstige“), Unterart nur bei Feuerwehrperipherie,
// Hersteller → Typ aus der Typliste (web/geraetetypen.json + eigene Gerätetypen), „anderer Wert …“ erlaubt; alsSteuer nur bei Modulen (Steuergruppe, Task D4)
// Abschluss-Review 15.12.2026: Netzteile gehören unter „Netzteile und Akkus“ – für neue Geräte keine Kategorie „Netzteil“ (ein gespeichertes
// Gerät mit kat netzteil behält sie: felder() ergänzt den Wert, geraetSichtbar beschriftet ihn)
export const GKAT = () => [...Object.entries(F.GERAETETYPEN.kategorien || {}).filter(([k]) => k !== 'netzteil'), ['sonstige', 'Sonstige']];
export const NETZ_HINWEIS = 'Netzteile unter ‚Netzteile und Akkus‘ erfassen';
export const FBL = 'Feuerwehr-Blitzleuchte';
const istFbl = b => /feuerwehr[-\s]?blitzleuchte/i.test(String(b ?? ''));
/** Name der Kategorie eines Geräts; ohne kat „Sonstige“ */
export const katName = g => (F.GERAETETYPEN.kategorien || {})[g?.kat || 'sonstige'] || 'Sonstige';
/** Typauswahl als Gruppen: zuerst die Marke, bei Feuerwehrperipherie danach „andere Hersteller“, eigene Typen bei ihrer Marke */
export function typOptionen({ kat = '', unterart = '', hersteller = '', typsuche = '' } = {}) {   // P1.10: Typen erst ab Hersteller oder Suchtext
  const k = kat === 'sonstige' ? '' : kat, G = new Map();
  for (const t of F.typenFuer({ kat: k, unterart: k === 'fwp' || k === 'zentrale' ? unterart : '', hersteller, suche: typsuche })) {   // Zentrale: Zentralen bzw. Baugruppen (20.12.2026)
    const n = t.fremd ? 'andere Hersteller' : t.marke || 'Typen';
    if (!G.has(n)) G.set(n, []);
    G.get(n).push([t.typ, `${t.fremd ? t.marke + ' ' : ''}${t.typ}${t.bez ? ' – ' + t.bez : ''}${t.unsicher ? ' (unsicher)' : ''}`, { marke: t.marke || '' }]);   // unsicher: nicht aus Katalog/Datenblatt belegt
  }
  return [...G].map(([name, werte]) => ({ name, werte }));
}
/** Import & Zentrale (20.12.2026): Zusatzfelder nur bei Kategorie Zentrale (Zentrale bzw. Baugruppe); „Hauptzentrale“ nur bei einer Zentrale */
export const ZFELDER = [['znr', 'Zentrale-Nr.', 'text', { max: 8, platz: '1' }], ['steckplatz', 'Steckplatz', 'text', { max: 40 }], ['artnr', 'Art.-Nr.', 'text', { max: 40 }],
  ['sn', 'Seriennummer', 'text', { max: 40 }], ['prod', 'Produktionsdatum', 'datum'], ['sw', 'SW-Version', 'text', { max: 40 }], ['haupt', 'Hauptzentrale des Objekts', 'check']];
const ZF_SCHLUESSEL = ZFELDER.map(f => f[0]);
export const GLF = [['kat', 'Kategorie', 'wahl', { pflicht: true, altleer: true, werte: GKAT, std: 'sonstige', hilfe: NETZ_HINWEIS }], ['unterart', 'Unterart', 'wahl', { werte: () => [...(F.GERAETETYPEN.unterarten?.fwp || []), ...(F.GERAETETYPEN.unterarten?.zentrale || [])] }],   // Optionen je Kategorie: geraetSichtbar
  ['hersteller', 'Hersteller', 'auswahl', { werte: GT.geraetHersteller }], ['typsuche', 'Typ suchen', 'text', { optional: 'nur Auswahlhilfe', max: 60, platz: 'Typ, Bezeichnung oder Art.-Nr.' }],
  ['typ', 'Typ', 'auswahl', { nach: { feld: ['hersteller', 'kat', 'unterart', 'typsuche'], optionen: typOptionen } }],
  ['bez', 'Bezeichnung', 'text', { pflicht: true }], ['fbl', `${FBL} (Blockschaltbild)`, 'check'], ['anz', 'Anzahl', 'zahl', { optional: 'leer: 1' }], ['vds', 'VdS-Nummer', 'text'],
  ...ZFELDER, ['bem', 'Bemerkung', 'textlang', { zeilen: 2 }], ['alsSteuer', 'als Steuergruppe anlegen', 'check']];
/** Typ des Geräte-Dialogs (Marke aus der gewählten Option, sonst Suche über Typ und Hersteller) */
function dialogTyp(d) {
  const e = d.querySelector('#f-typ'), w = e?.value; if (!w) return null;
  const m = (e.tagName === 'SELECT' ? e.selectedOptions[0]?.dataset.marke : '') || '';
  return (m && F.typenFuer({ hersteller: m }).find(x => x.typ === w)) || F.typFinden(w, d.querySelector('#f-hersteller')?.value || '');
}
/** Hinweis unter der VdS-Nr., solange sie von einem unsicheren Typ stammt */
function vdsHinweis(d) {
  const v = d.querySelector('#f-vds'); if (!v) return;
  let h = d.querySelector('#gl-vds-unsicher');
  if (!h) { v.closest('label')?.insertAdjacentHTML('beforeend', '<small class="klein rot" id="gl-vds-unsicher" hidden>VdS-Nr. unsicher – bitte am Typschild prüfen</small>'); h = d.querySelector('#gl-vds-unsicher'); }
  const t = dialogTyp(d); if (h) h.hidden = !(t?.unsicher && t.vds && v.value.trim() === t.vds);
}
/** Geräte-Dialog nach dem Öffnen bzw. bei Wechsel der Kategorie: Unterart nur bei fwp, Häkchen „als Steuergruppe“ nur bei modul,
 *  Häkchen „Feuerwehr-Blitzleuchte“ nur bei signalgeber (beim Öffnen gesetzt, wenn die Bezeichnung so lautet) */
export function geraetSichtbar(d) {
  const ks = d.querySelector('#f-kat'), kat = ks?.value || 'sonstige', erst = !d.dataset.glAuf;
  if (!d.dataset.glAuf) {
    d.dataset.glAuf = '1';
    const o = ks?.selectedOptions[0]; if (o && o.value === 'netzteil') { o.value = 'netzteil'; o.textContent = (F.GERAETETYPEN.kategorien || {}).netzteil || 'Netzteil'; }
    const fb = d.querySelector('#f-fbl'); if (fb) fb.checked = istFbl(d.querySelector('#f-bez')?.value);
    vdsHinweis(d);
  }
  const ua = d.querySelector('#f-unterart'), UA = F.GERAETETYPEN.unterarten?.[kat] || [];
  if (ua) { for (const o of ua.options) o.hidden = !!o.value && !UA.includes(o.value); if (ua.value && !UA.includes(ua.value)) ua.value = ''; }   // Unterarten der gewählten Kategorie
  const bg = kat === 'zentrale' && ua?.value === 'Baugruppe';
  for (const [sel, an] of [['#f-unterart', UA.length > 0], ['#f-alsSteuer', kat === 'modul'], ['#f-fbl', kat === 'signalgeber'], ...ZFELDER.map(([f]) => [`#f-${f}`, kat === 'zentrale' && !(f === 'haupt' && bg)])]) { const l = d.querySelector(sel)?.closest('label'); if (l) l.hidden = !an; }
  const ue = d.querySelector('#ue-meldungen'); if (ue) ue.hidden = !istUeGeraet({ kat, unterart: d.querySelector('#f-unterart')?.value });   // 3.4 B4
  if (erst) GT.dialogBinden(d, x => { geraetSichtbar(x); vdsHinweis(x); });   // Felder mit gegenseitig gefilterter Auswahl (29.12.2026)
}
// ---------- Lastenheft 16.12.2026 (3.4 B4): Übertragungseinrichtung – „Übertragene Meldungen“, je Meldung ein Feld; jede Meldung wird eine Steuerung
const ueZeile = m => `<span class="ue-zeile"><input class="ue-m" value="${esc(m)}" maxlength="80" aria-label="Meldung"><button type="button" class="b loesch" data-a="ueMeldungWeg" aria-label="Meldung entfernen" title="Meldung entfernen">×</button></span>`;
export const ueBlockHtml = g => `<fieldset class="feld breit" id="ue-meldungen" ${istUeGeraet(g) ? '' : 'hidden'}><legend>Übertragene Meldungen</legend>
  <div class="knopfreihe">${SG.UE_VORSCHLAEGE.map(m => `<button type="button" class="b klein" data-a="ueVorschlag" data-m="${esc(m)}">${esc(m)}</button>`).join('')}<button type="button" class="b klein" data-a="ueMeldungPlus">＋ Meldung</button></div>
  <div id="ue-liste">${(g?.meldungen || []).map(ueZeile).join('')}</div><p class="mut klein">Jede Meldung wird eine Steuergruppe; „Brand“ und „Störung“ bekommen ihren Auslöser in der Steuermatrix.</p></fieldset>`;
A.ueVorschlag = el => { const d = el.closest('dialog'), m = el.dataset.m; if ($$('.ue-m', d).some(i => i.value.trim() === m)) return; $('#ue-liste', d).insertAdjacentHTML('beforeend', ueZeile(m)); };
A.ueMeldungPlus = el => { const d = el.closest('dialog'); $('#ue-liste', d).insertAdjacentHTML('beforeend', ueZeile('')); $$('.ue-m', d).at(-1)?.focus(); };
A.ueMeldungWeg = el => el.closest('.ue-zeile')?.remove();
/** Meldungen aus dem Dialog an den gelesenen Geräte-Eintrag (nur bei einer ÜE) */
export const ueLesen = (d, x) => { const { meldungen, ...r } = x; if (!istUeGeraet(r)) return r; const M = [...new Set($$('.ue-m', d).map(i => i.value.trim()).filter(Boolean))]; return M.length ? { ...r, meldungen: M } : r; };
/** Vorgabe-Zuordnung der Steuermatrix für eine Übertragung: „Brand“ = alle Meldegruppen, jeder Melder; „Störung“ = Störung (29.12.2026) */
export const ueZuordnung = (g, mgListe) => g.art === 'Übertragung Störung' ? { steuer: [g.id], art: 'stoerung', mg: [], bereiche: [], refs: [], frei: [], bedingung: 'jeder' } : (g.meldungen || []).some(m => /brand|feuer/i.test(m)) && mgListe.length ? { steuer: [g.id], art: 'mg', mg: [...mgListe].sort((x, y) => x - y), bereiche: [], bedingung: 'jeder' } : null;
/** Rückfrage vor dem Löschen bzw. Ändern von ÜE-Steuerungen, deren Meldung entfernt wurde → true, wenn gelöscht werden soll */
export async function ueEntfernenFragen(ab, steuer) {
  if (!ab.weg.length && !ab.aendern.length) return false;
  const N = [...ab.weg.map(id => (steuer.find(x => x.id === id) || {}).gruppe), ...ab.aendern.map(x => `${(steuer.find(y => y.id === x.id) || {}).gruppe} → ${x.gruppe}`)].filter(Boolean);
  return frage('Steuerung der Meldung löschen?', ['Zur entfernten Meldung gibt es eine Steuerung. Soll sie mit gelöscht bzw. angepasst werden?', ['weg', N.length === 1 ? 'Steuerung' : 'Steuerungen', N]], 'Löschen');
}
/** Gelesenen Geräte-Eintrag bereinigen: ausgeblendete Felder leer; das Häkchen fbl wird nicht gespeichert; die Bezeichnung
 *  setzt allein der change-Handler beim Anhaken – beim Speichern bleibt bez, wie sie im Feld steht */
export const geraetLesen = ({ fbl, typsuche, ...x }) => {
  const kat = x.kat || 'sonstige', zen = kat === 'zentrale', unterart = kat === 'fwp' || zen ? x.unterart || '' : '';
  const r = { ...x, kat, unterart, alsSteuer: kat === 'modul' && !!x.alsSteuer };
  for (const f of ZF_SCHLUESSEL) if (!zen || (f !== 'haupt' && !String(r[f] ?? '').trim())) delete r[f];   // Zusatzfelder nur bei der Zentrale, leere weglassen
  if (zen) { if (unterart !== 'Baugruppe' && x.haupt) r.haupt = true; else delete r.haupt; }
  return r;
};
// Typwahl im Geräte-Dialog: Bezeichnung und VdS-Nr. vorbelegen, solange leer (bzw. selbst vorbelegt); Typ eines anderen Herstellers setzt dessen Namen
document.addEventListener('change', e => {
  const d = e.target.closest?.('dialog'); if (!d || !d.querySelector('#f-alsSteuer')) return;
  if (e.target.id === 'f-kat' || e.target.id === 'f-unterart') return geraetSichtbar(d);
  if (e.target.id === 'f-fbl') {   // Häkchen „Feuerwehr-Blitzleuchte“: Bezeichnung setzen bzw. wieder leeren
    const b = d.querySelector('#f-bez'); if (!b) return; delete b.dataset.auto;
    if (e.target.checked) b.value = FBL; else if (istFbl(b.value)) b.value = '';
    return;
  }
  if (e.target.id !== 'f-typ') return;
  const o = e.target.tagName === 'SELECT' ? e.target.selectedOptions[0] : null, m = o?.dataset.marke || '';
  const t = e.target.value ? dialogTyp(d) : null;
  if (t) {
    // Typ einer anderen Marke setzt deren Namen – ein von Hand eingetragener Hersteller (Freitext, keine bekannte Marke) bleibt (P1.10, D3)
    const he = d.querySelector('#f-hersteller'), mh = he ? F.markeVon(he.value) : '';
    const bekannt = !mh || Object.keys(F.GERAETETYPEN.marken || {}).includes(mh) || (F.GERAETETYPEN.unabhaengig || []).some(x => x.toLowerCase() === mh.toLowerCase());
    if (he && m && mh !== m && bekannt) feldSetzen(he, m);
    for (const [k, v] of [['bez', t.bez], ['vds', t.vds]]) { const f = d.querySelector('#f-' + k); if (f && v && (!f.value || f.dataset.auto)) { f.value = v; f.dataset.auto = '1'; } }
  }
  vdsHinweis(d);
});
document.addEventListener('input', e => {
  const d = e.target.closest?.('dialog'); if (!d) return;
  if (e.target.id === 'f-typsuche' && d.querySelector('#f-alsSteuer, #f-akku')) { e.target.dispatchEvent(new Event('change', { bubbles: true })); return; }   // Typliste folgt dem Suchtext sofort (Geräte- und Netzteil-Dialog, K3.3)
  if (e.target.id === 'f-bez' || e.target.id === 'f-vds') delete e.target.dataset.auto;
  if (e.target.id === 'f-vds' && d.querySelector('#f-alsSteuer')) vdsHinweis(d);
});
/** Import & Zentrale (20.12.2026): Zusatzangaben einer Zentrale bzw. Baugruppe unter der Bezeichnung */
const zentraleZusatz = g => g?.kat !== 'zentrale' ? '' : [g.znr ? `Zentrale ${g.znr}` : '', g.steckplatz ? `Steckplatz ${g.steckplatz}` : '', g.artnr ? `Art.-Nr. ${g.artnr}` : '', g.sn ? `SN ${g.sn}` : '', g.sw ? `SW ${g.sw}` : ''].filter(Boolean).join(' · ');
/** Tabelle der Geräte (Anlagentechnik und Vorgang) mit Eingabezeile */
export const glTabelle = (L, o) => GT.tabelleHtml(glReihe(L).map(([g]) => g), { zentrale: zentraleZusatz, ...o });
/** Reihenfolge der Geräteaufstellung: bei mehreren Zentralen je Zentrale (Nr.) zuerst die Zentrale, dann ihre Baugruppen; übrige Geräte danach wie erfasst → [[gerät, index]] */
export function glReihe(L) {
  const R = (L || []).map((g, i) => [g, i]), Z = R.filter(([g]) => g?.kat === 'zentrale'), N = [...new Set(Z.map(([g]) => znrVon(g)))];
  if (N.length < 2) return R;
  N.sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
  const rang = ([g, i]) => g?.kat === 'zentrale' ? N.indexOf(znrVon(g)) * 2 + (istBaugruppe(g) ? 1 : 0) : N.length * 2 + i / 1e6;
  return [...R].sort((a, b) => rang(a) - rang(b) || a[1] - b[1]);
}
function geraeteliste(z, a) {
  const L = a.geraeteliste || [], ed = technikEd(a), V = Object.entries(a).filter(([k, v]) => k.startsWith('gv_') && v);
  z.innerHTML = `<div class="titelzeile"><h2>${GT.reiterTitel(F.typInfo(a.typ))}</h2>${anleitungLink('bedienung-geraete')}<div class="knopfreihe">${L.length ? '<button class="b" data-a="glWord">Geräteaufstellung (Word)</button>' : ''}${ed ? '<button class="b" data-a="glEinlesen">Aus Word/Excel einlesen</button><button class="b" data-a="anMehrere" data-l="geraeteliste">Mehrere anlegen</button><button class="b gt-einzeln" data-a="glNeu"><span class="gt-pc">Mit Einzelheiten …</span><span class="gt-handy">＋ Gerät</span></button>' : ''}</div></div>
    ${glTabelle(L, { key: 'a:' + a.id, anlage: a, netz: a.netz, bearb: g => bearbKnopf(ed, 'glBearb', L.indexOf(g), g.bez), knoepfe: g => ed ? `<button class="b klein" data-a="anKopie" data-l="geraeteliste" data-i="${L.indexOf(g)}">Kopieren</button>` : '',
      ...(ed ? { anlegen: geraetAnlegen, dialog: vor => listenDialog('geraeteliste', 'Gerät anlegen', GLF, -1, vor), keine: (g, an) => { speichere('anlage', a.id, { ['glk_' + g]: an ? true : null }); UI.neuZeichnen(); } } : {}) })}
    ${V.length ? `<div class="karte" id="gl-vorgemerkt"><h3>Aus dem Plan vorgemerkt <small class="mut">${V.length}</small></h3><p class="mut klein">Symbole ohne MG/Nr., die im Planeditor „übernommen“ wurden. Sie stehen erst nach „Übernehmen …“ in der Geräteaufstellung.</p>
      <table class="liste eng"><thead><tr><th>Bezeichnung</th><th>Typ</th><th>Adresse/SN</th><th>Plan</th><th></th></tr></thead><tbody>${V.map(([k, v]) => `<tr><td>${esc(v.name || '')}</td><td>${esc(v.typ || '')}</td><td>${esc(v.adr || '')}</td><td>${esc(hol(v.plan)?.name || '')}</td><td class="aktion">${ed ? `<button class="b mini" data-a="glVorUeber" data-k="${esc(k)}">Übernehmen …</button><button class="b mini gefahr" data-a="glVorWeg" data-k="${esc(k)}">Verwerfen</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
A.glVorUeber = el => { const k = el.dataset.k, v = hol(AID)[k]; if (v) listenDialog('geraeteliste', 'Gerät aus dem Plan übernehmen', GLF, -1, { anz: 1, bez: v.name || '', typ: v.typ || '', bem: v.adr ? `Adresse/SN ${v.adr}` : '', marker: k.slice(3), adr: v.adr || '' }, { [k]: null }); };
A.glVorWeg = async el => { if (await frage('Vormerkung verwerfen', 'Diese Vormerkung aus dem Plan verwerfen? Der Marker auf dem Plan bleibt.', 'Verwerfen')) { speichere('anlage', AID, { [el.dataset.k]: null }); UI.neuZeichnen(); } };
A.glNeu = () => listenDialog('geraeteliste', 'Gerät anlegen', GLF, -1, GT.eingabeNehmen('a:' + AID));
A.glBearb = el => listenDialog('geraeteliste', 'Gerät bearbeiten', GLF, +el.dataset.i);
async function wordHerunterladen(art, blob, a) { const { herunterladen } = await import('./kern.js'); herunterladen(`${art} ${(a.anr || a.bez || 'Anlage').replace(/[^\w äöüÄÖÜß.-]+/g, '_')}.docx`, blob, blob.type); }
A.glWord = async () => { const a = hol(AID), o = F.objektVon(a), k = F.kundeVon(a); try { const W = await import('./word.js'); await wordHerunterladen('Geraeteaufstellung', await W.geraeteErzeugen(a, o, k, a.geraeteliste || [], F.typName(a.typ)), a); } catch (e) { toast(e.message, 'fehler'); } };
A.mgWord = async () => { const a = hol(AID), o = F.objektVon(a), k = F.kundeVon(a); try { const W = await import('./word.js'); await wordHerunterladen('Meldegruppenverzeichnis', await W.mgVerzeichnisErzeugen(a, o, k, F.gruppenVon(a), F.typName(a.typ)), a); } catch (e) { toast(e.message, 'fehler'); } };
A.glEinlesen = async () => {
  const f = await dateiWahl('.docx,.xlsx,.csv'); if (!f) return;
  try {
    let liste_ = [];
    if (/\.docx$/i.test(f.name)) { const r = await (await import('./word.js')).wordLesen(await f.arrayBuffer()); if (r.art !== 'geraete') throw new Error('In diesem Word-Dokument wurde keine Geräteaufstellung (Spalten Anzahl, Bezeichnung …) gefunden.'); liste_ = r.liste; }
    else { const B = await (await import('./importe.js')).tabelleLesen(f), rows = B[0].rows, k = rows.findIndex(r => r.some(c => /bezeichnung/i.test(c))); if (k < 0) throw new Error('Keine Spalte „Bezeichnung“ gefunden.');
      const K = rows[k].map(c => String(c).toLowerCase().replace(/[\s.\-]/g, '')), ix = n => K.findIndex(c => n.includes(c));
      liste_ = rows.slice(k + 1).filter(r => r.some(Boolean)).map(r => ({ anz: r[ix(['anzahl', 'anz', 'menge'])] ?? '', bez: r[ix(['bezeichnung'])] ?? '', hersteller: r[ix(['hersteller', 'fabrikat'])] ?? '', typ: r[ix(['typ'])] ?? '', vds: r[ix(['vdsnummer', 'vdsnr', 'vds'])] ?? '', bem: r[ix(['bemerkung'])] ?? '' })); }
    liste_ = liste_.filter(g => String(g.bez).trim());
    if (!liste_.length) throw new Error('Keine Geräte gefunden.');
    const a = hol(AID), alt = a.geraeteliste || [];
    const ok = await dialog('Geräte einlesen', `<p>${mehrzahl(liste_.length, 'Gerät', 'Geräte')} gefunden.</p>${alt.length ? `<label class="check"><input type="checkbox" id="gl-ers"> ${alt.length === 1 ? 'Vorhandenen Eintrag' : `Vorhandene ${alt.length} Einträge`} ersetzen (sonst anhängen)</label>` : ''}
      <table class="liste eng"><tbody>${liste_.slice(0, 50).map(g => `<tr><td>${esc(g.anz)}</td><td>${esc(g.bez)}</td><td>${esc(g.hersteller)}</td><td>${esc(g.typ)}</td><td>${esc(g.vds)}</td></tr>`).join('')}</tbody></table>`, { breit: true, okText: 'Übernehmen', beiOk: d => ({ ers: !!$('#gl-ers', d)?.checked }) });
    if (!ok) return;
    speichere('anlage', AID, { geraeteliste: [...(ok.ers ? [] : alt), ...liste_.map(g => ({ id: 'g' + Math.random().toString(36).slice(2, 9), ...g }))] }); UI.neuZeichnen();
  } catch (e) { toast(e.message, 'fehler'); }
};

// ---------------------------------------------------------------- Steuermatrix (Lastenheft 16.12.2026, 3.3 B3): Zuordnungen sm_* statt der Klick-Matrix
// An der Anlage Ansicht und Simulation; Bearbeiten nur mit „ohne Vorgang ändern“ – sonst im Vorgang (IBN, Anlagenänderung). Alte a.matrix grau mit „übernehmen“.
function matrix(c, a) { SMU.smAnsicht(c, { aid: a.id, pid: null, ed: technikEd(a), steuer: a.steuer || [] }); }

// ---------------------------------------------------------------- Prüfungen
function pruefungen(c, a) {
  const L = F.pruefungenVon(a.id), ed = F.darf(1);
  c.innerHTML = `<div class="titelzeile"><h2>Prüfungen und Protokolle</h2></div>
    <table class="liste k-pruef"><thead><tr><th>Art</th><th>Quartal</th><th>Datum</th><th>Techniker</th><th>Stand</th><th></th></tr></thead><tbody>
    ${L.map(p => `<tr class="${p.storno ? 'storno' : ''}"><td>${esc(p.art)}${p.importiert ? ' <small class="mut">(übernommen)</small>' : ''}</td><td>${p.quartal ? `Q${p.quartal}/${p.jahr}` : ''}</td><td>${de(p.datum || p.tage?.[0])}</td>
      <td>${esc(Array.isArray(p.techniker) ? p.techniker.join(', ') : p.techniker || '')}</td><td>${p.storno ? '<span class="marke grau">storniert</span>' : inRev(p) ? revMarke(p) : SST.standMarke(p) + (p.status === 'abgeschlossen' ? revMarke(p) : '')}</td>
      <td><a class="b mini" href="${esc(PH.vorgangLink({ id: p.id, auftrag: p.auftrag && hol(p.auftrag) ? p.auftrag : '' }))}">${p.status === 'laufend' ? 'Weiter' : 'Ansehen'}</a>${WA.zeilenKnopf(p)}</td></tr>`).join('')}</tbody></table>${L.length ? '' : '<p class="leer">Noch keine Prüfungen.</p>'}`;
}

// ---------------------------------------------------------------- Mängel
function maengel(c, a) {
  const L = liste('mangel', m => m.anlage === a.id).sort((x, y) => (!F.istOffen(x)) - (!F.istOffen(y)) || sortDe(x.datum, y.datum)), ed = F.darf(1);
  c.innerHTML = `<div class="titelzeile"><h2>Mängel</h2>${anleitungLink('bedienung-maengel')}${ed ? '<button class="b primaer" data-a="mangelNeu">＋ Mangel</button>' : ''}</div>
    <p class="mut">Offene Mängel erscheinen in jeder neuen Prüfung, bis sie abgestellt sind.</p>
    <table class="liste k-mangel"><thead><tr><th>Ort</th><th>Mangel</th><th>Art</th><th>Festgestellt</th><th>Fotos</th><th>Status</th><th></th></tr></thead><tbody>
    ${L.map(m => `<tr class="${F.istOffen(m) ? '' : 'erledigt'}"><td>${esc(F.mangelOrt(m))}</td><td>${escz(m.text)}</td><td>${esc(m.art || '')}${m.quelle && m.quelle !== 'Eigene Prüfung' ? `<br><small class="marke blau">${esc(m.quelle)}</small>` : ''}</td><td>${de(m.datum)}<br><small class="mut">${esc(m.von || '')}</small></td>
      <td>${(m.fotos || []).map(f => `<button class="b mini" data-a="fotoZeigen" data-id="${f}">Foto</button>`).join(' ')}</td>
      <td>${F.mangelStatusHtml(m, true)}</td>
      <td class="aktionen">${ed && F.istOffen(m) ? `<button class="b mini" data-a="mangelBearb" data-id="${m.id}">Bearbeiten</button><button class="b mini" data-a="mangelAbstellen" data-id="${m.id}">Abgestellt</button><button class="b loesch" data-a="mangelGeloescht" data-id="${m.id}" aria-label="${esc(m.text)}: Löschen" title="${esc(m.text)}: Löschen">${PAPIERKORB}</button>` : ''}</td></tr>`).join('')}</tbody></table>
    ${L.length ? '' : '<p class="leer">Keine Mängel.</p>'}`;
}
export async function mangelDialog(aid, m = null, vorgabe = {}) {
  const w = m || { datum: heute(), von: S.benutzer.name, art: 'Defekt', ...vorgabe };
  const a = hol(aid), G = F.gruppenVon(a);
  const bez = w.bezug || vorgabe.bezug || {};
  const ok = await dialog(m ? 'Mangel bearbeiten' : 'Mangel aufnehmen', `<div class="raster">
    ${G.length ? `<label class="feld"><span>Meldergruppe</span><select id="m-mg"><option value="">– keine (Anlage allgemein) –</option>${G.map(g => `<option ${bez.mg === g.mg ? 'selected' : ''}>${g.mg}</option>`).join('')}</select></label>
    <label class="feld"><span>Melder-Nummer</span><input id="m-nr" inputmode="numeric" value="${esc(bez.nr ?? '')}"></label>` : ''}
    ${felder([['text', 'Beschreibung des Mangels', 'textlang', { pflicht: true, zeilen: 3 }], ['art', 'Mangelart', 'wahl', { pflicht: true, altleer: true, werte: F.MANGELARTEN }], ['datum', 'Festgestellt am', 'datum', { pflicht: true }], ['von', 'Festgestellt von', 'liste', { pflicht: true, altleer: true, werte: F.techniker }], ['quelle', 'Herkunft', 'wahl', { werte: F.MANGELQUELLEN }]], w)}
    ${m?.fotos?.length ? '<div class="feld breit" id="m-fotos"></div>' : ''}<label class="feld breit"><span>${m?.fotos?.length ? 'Weiteres Foto' : 'Foto'}</span><input type="file" id="m-foto" accept="image/*" capture="environment"></label></div>`, {
    beiOk: async d => {
      pflicht(d); const x = lesen(d);
      const mg = $('#m-mg', d)?.value, nr = $('#m-nr', d)?.value.trim();
      if (AG.inZukunft(x.datum, heute())) throw new Error('„Festgestellt am“ darf nicht in der Zukunft liegen.');
      if (nr && !mg) throw new Error('Zur Melder-Nummer bitte auch die Meldergruppe wählen.');
      if (nr) { AG.zahlAngabe(nr, 'Melder-Nummer', { min: 1, max: 999 }); if (!F.melderVon(a).some(y => y.mg === +mg && y.nr === +nr)) bestaetigen(d, `In Meldergruppe ${mg} gibt es keinen Melder ${+nr}.`); }
      const bezug = mg ? (nr ? { typ: 'melder', mg: +mg, nr: +nr } : { typ: 'gruppe', mg: +mg }) : (bez.typ && bez.typ !== 'melder' && bez.typ !== 'gruppe' ? bez : { typ: 'frei' });
      const fotos = [...((m && hol(m.id) || w).fotos || [])], f = $('#m-foto', d).files[0];      // im Fenster gelöschte Fotos stehen nicht mehr am Mangel
      const id = m?.id || null;
      const mid = speichere('mangel', id, { anlage: aid, ...x, bezug, status: w.status || 'offen', pruefung: w.pruefung || vorgabe.pruefung || null, fotos, ...(w.vorgang || vorgabe.vorgang ? { vorgang: w.vorgang || vorgabe.vorgang } : {}), ...(!m && vorgabe.quelle ? { quelle: vorgabe.quelle } : {}) });   // 1.9.0: Mangel einer Phase
      if (f) { const fid = await dateiAblegen({ anlage: aid, name: 'Mangel-' + heute() + '.jpg', kat: 'Foto', bezug: 'mangel:' + mid, blob: await verkleinern(f) }); speichere('mangel', mid, { fotos: [...fotos, fid] }); }
      return mid;
    }
  }, d => mangelFotos(d, m));
  return ok;
}
/** Fotos im Fenster „Mangel bearbeiten“: ansehen und löschen (31.12.2026) */
async function mangelFotos(d, m) {
  const z = $('#m-fotos', d); if (!z) return;
  const { warteschlange, dateiUrl } = await import('./speicher.js');
  const zeichnen = async () => {
    const ids = hol(m.id)?.fotos || []; let D = [];
    try { D = (await dateienListe(null, 'mangel:' + m.id)).liste || []; } catch { /* ohne Verbindung: ansehen geht, löschen nicht */ }
    D = [...D, ...(await warteschlange()).map(f => ({ ...f, warte: true }))]; if (!z.isConnected) return;
    z.hidden = !ids.length;
    z.innerHTML = `<span>Fotos</span><ul class="m-fotos">${ids.map((id, i) => { const f = D.find(x => x.id === id), n = `Foto ${i + 1}`; return `<li data-foto="${esc(id)}"><button type="button" class="m-bild" data-a="fotoZeigen" data-id="${esc(id)}" aria-label="${n} ansehen"><img alt="" data-bild="${esc(id)}"><span>${n}</span></button>${f ? antragMarke(id) + menuepunkt({ ...f, name: n }, 'datei', 'b loesch', 'mangelFotoWeg') : ''}</li>`; }).join('')}</ul>`;
    for (const b of $$('img[data-bild]', z)) dateiUrl(b.dataset.bild).then(u => { b.src = u; b.parentElement.classList.add('da'); }).catch(() => {});
  };
  A.mangelFotoWeg = async el => {
    const s = el.dataset; if (!await loeschen({ id: s.id, name: s.name, warte: !!s.warte })) return;
    const L = hol(m.id)?.fotos || []; if (L.includes(s.id)) speichere('mangel', m.id, { fotos: L.filter(x => x !== s.id) });
    UI.neuZeichnen(); await zeichnen(); ($('#m-fotos .loesch', d) || $('#m-foto', d))?.focus();
  };
  const neu = () => z.isConnected ? zeichnen() : document.removeEventListener('sb-loeschstand', neu);
  document.addEventListener('sb-loeschstand', neu);
  await zeichnen();
}
const nichtFrei = t => { if (F.darfTaetig(t, hol(AID))) return false; toast(`Die Tätigkeit „${F.TAETIGKEITEN[t]}“ ist für dich nicht freigegeben.`, 'fehler'); return true; };
A.mangelNeu = async () => { if (await mangelDialog(AID)) UI.neuZeichnen(); };
A.mangelBearb = async el => { const m = hol(el.dataset.id); if (await mangelDialog(m.anlage, m)) UI.neuZeichnen(); };
export async function mangelAbstellen(id, pid = null) {
  const m = hol(id);
  const ok = await dialog('Mangel abgestellt', `<p>${esc(F.mangelOrt(m))}: ${escz(m.text)}</p><div class="raster">${felder([['datum', 'Abgestellt am', 'datum', { pflicht: true }], ['von', 'Abgestellt von', 'liste', { pflicht: true, altleer: true, werte: F.techniker }], ['bem', 'Bemerkung', 'textlang', { zeilen: 2 }]], { datum: heute(), von: S.benutzer.name })}</div>`, {
    beiOk: d => {
      pflicht(d); const x = lesen(d);
      if (AG.inZukunft(x.datum, heute())) throw new Error('„Abgestellt am“ darf nicht in der Zukunft liegen.');
      if (m.datum && x.datum < m.datum) throw new Error(`Der Mangel wurde erst am ${de(m.datum)} festgestellt.`);
      speichere('mangel', id, { status: 'behoben', behoben: { ...x, pruefung: pid } }); }
  });
  return ok;
}
A.mangelGeloescht = async el => {
  const m = hol(el.dataset.id);
  const ok = await dialog('Mangel löschen', `<p>${esc(F.mangelOrt(m))}: ${escz(m.text)}</p><p class="mut">Der Mangel bleibt mit Datum, Name und Grund im Verlauf sichtbar, zählt aber nicht mehr als offen.</p>${felder([['grund', 'Grund (z. B. Fehleingabe)', 'text', { pflicht: true }]])}`, {
    okText: 'Als gelöscht vermerken', gefahr: true, beiOk: d => { pflicht(d); speichere('mangel', m.id, { status: 'geloescht', geloescht: { datum: heute(), von: S.benutzer.name, grund: lesen(d).grund } }); }
  });
  if (ok) UI.neuZeichnen();
};
A.mangelAbstellen = async el => { if (nichtFrei('maengel')) return; if (await mangelAbstellen(el.dataset.id)) UI.neuZeichnen(); };
A.fotoZeigen = async el => (await import('./dateifenster.js')).dateiZeigen({ id: el.dataset.id, name: 'Foto.jpg', titel: 'Foto' });

// ---------------------------------------------------------------- Termine
function termine(c, a) {
  const L = F.terminTeile({ anlage: a.id }).sort((x, y) => sortDe(y.datum || y.jahr, x.datum || x.jahr)), ed = F.darf(1), FO = TZ.folgen();
  c.innerHTML = `<div class="titelzeile"><h2>Termine</h2>${ed ? `<button class="b primaer" data-a="terminPlanen" data-id="${a.id}">Termin planen</button>` : ''}</div>
    <table class="liste k-termin"><thead><tr><th>Datum</th><th>Quartal</th><th>Art</th><th>Techniker</th><th>Notiz</th><th></th></tr></thead><tbody>
    ${L.map(t => `<tr class="${t.erledigt ? 'erledigt' : ''}"><td>${TZ.terminZeitHtml(t)}</td><td>${esc(F.terminQuartal(t))}</td><td>${esc(artText(t))}${TZ.folgeMarke(t, FO)}</td><td>${esc(F.terminTechnikerText(t))}</td><td>${escz(t.notiz || '')}</td>
    <td class="aktionen">${ed ? `${F.darfTermin(hol(t.id)) ? `<button class="b mini" data-a="terminBearbeiten" data-id="${t.id}">Bearbeiten</button>` : ''}${t.erledigt ? '' : `<button class="b mini" data-a="terminErledigt" data-id="${t.id}" data-anlage="${a.id}">Erledigt</button>`}` : ''}</td></tr>`).join('')}</tbody></table>${L.length ? '' : '<p class="leer">Keine Termine.</p>'}`;
}
A.terminErledigt = el => { const t = hol(el.dataset.id); if (t) speichere('termin', t.id, AR.erledigen(t, { anlage: el.dataset.anlage })); UI.neuZeichnen(); };      // nur die Arbeiten an dieser Anlage

// ---------------------------------------------------------------- Vorgänge: Notizen, Aufträge, Einsätze in einem Reiter
function vorgaenge(c, a) {
  c.innerHTML = '<div id="vg-notizen"></div><div id="vg-einsaetze"></div>';
  notizen($('#vg-notizen', c), a); einsaetze($('#vg-einsaetze', c), a);
}
// ---------------------------------------------------------------- Einsätze
function einsaetze(c, a) {
  const L = liste('einsatz', e => e.anlage === a.id).sort((x, y) => sortDe(y.datum, x.datum));
  c.innerHTML = `<div class="titelzeile"><h2>Einsätze</h2></div>
    <p class="mut">Instandsetzung, Störungseinsatz, Sachverständigenabnahme, Übergabe und Unterweisung, jeweils mit Unterschrift.</p>
    <table class="liste k-einsatz"><thead><tr><th>Datum</th><th>Art</th><th>Titel</th><th>Auftrag</th><th>Techniker</th><th>Stand</th></tr></thead><tbody>
    ${L.map(e => `<tr><td>${de(e.datum)}</td><td>${esc(PH.PHASENARTEN[PH.phasenArt(e, 'einsatz')] || e.artName || e.art)}</td><td><a href="${esc(PH.vorgangLink({ id: e.id, auftrag: e.auftrag && hol(e.auftrag) ? e.auftrag : '' }))}">${esc(e.titel || '(ohne Titel)')}</a></td><td class="ganz">${esc(hol(e.auftrag)?.nummer || '')}</td><td class="ganz">${esc(e.techniker || '')}</td><td>${inRev(e) ? revMarke(e) : SST.standMarke(e) + (e.status === 'abgeschlossen' ? revMarke(e) : '')}</td></tr>`).join('')}</tbody></table>${L.length ? '' : '<p class="leer">Keine Einsätze.</p>'}`;
}

// ---------------------------------------------------------------- Notizen und Aufträge
function notizen(c, a) {
  const N = liste('notiz', n => n.anlage === a.id).sort((x, y) => sortDe(y.datum, x.datum)), AU = liste('auftrag', x => F.auftragHat(x, a.id)).sort((x, y) => sortDe(y.datum, x.datum)), ed = F.darf(1);
  c.innerHTML = `<div class="titelzeile"><h2>Notizen und Bemerkungen</h2>${ed ? '<button class="b" data-a="notizNeu">＋ Notiz</button>' : ''}</div>
    <ul class="notizen">${N.map(n => `<li><small class="mut">${de(n.datum)} · ${esc(n.von || '')} · ${esc(n.art || 'Notiz')}</small><p>${esc(n.text)}</p>${ed ? `<button class="b loesch" data-a="notizWeg" data-id="${n.id}" aria-label="Notiz löschen" title="Notiz löschen">${PAPIERKORB}</button>` : ''}</li>`).join('') || '<li class="leer">Keine Notizen.</li>'}</ul>
    <div class="titelzeile"><h2>Aufträge</h2>${ed && F.darfTaetig('auftraege', a) ? '<button class="b" data-a="auftragNeu">＋ Auftrag</button>' : ''}</div>
    <table class="liste k-auftrag"><thead><tr><th>Datum</th><th>Nummer</th><th>Titel</th><th>Status</th><th></th></tr></thead><tbody>
    ${AU.map(x => `<tr><td>${de(x.datum)}</td><td><a href="#/auftrag/${x.id}">${esc(x.nummer || 'öffnen')}</a>${x.intern ? ' <span class="marke grau">intern</span>' : ''}</td><td>${esc(x.titel || '')}<br><small class="mut">${esc((x.text || '').slice(0, 140))}</small>${(x.positionen || []).length ? `<br><small>${posText(x)}</small>` : ''}</td><td>${esc(x.status || '')}${x.archiv ? ' <small class="mut">(Archiv)</small>' : ''}</td><td>${ed && (F.darfTaetig('auftraege', a) || x.intern) ? `<button class="b mini" data-a="auftragBearb" data-id="${x.id}">Bearbeiten</button> ` : ''}<button class="b mini" data-a="laufzettelWord" data-id="${x.id}">Laufzettel</button></td></tr>`).join('')}</tbody></table>${AU.length ? '' : '<p class="leer">Keine Aufträge.</p>'}`;
}
A.notizNeu = async () => { if (await dialog('Notiz', felder([['art', 'Art', 'wahl', { pflicht: true, werte: ['Notiz', 'Bemerkung'], std: 'Notiz' }], ['text', 'Text', 'textlang', { pflicht: true, zeilen: 4 }]]), { beiOk: d => { pflicht(d); speichere('notiz', null, { anlage: AID, ...lesen(d), datum: heute(), von: S.benutzer.name }); } })) UI.neuZeichnen(); };
A.notizWeg = async el => { if (await frage('Notiz entfernen', 'Diese Notiz entfernen?', 'Entfernen')) { loesche(el.dataset.id); UI.neuZeichnen(); } };
// Aufträge (Status, Positionen mit Einheit, Stand mit Zeitpunkten, eindeutige Nummer)
const EINHEITEN = ['Stk.', 'm', 'h', 'Psch.', 'Set', 'Pkg.'];
const posZeile = (p = {}, i) => `<tr data-pid="${esc(p.pid || '')}"><td><input data-pos="${i}" data-f="anz" inputmode="decimal" size="6" value="${esc(p.anz ?? '')}" aria-label="Anzahl"></td>
  <td><select data-pos="${i}" data-f="einheit" aria-label="Einheit, Position ${i + 1}">${EINHEITEN.map(e => `<option ${(p.einheit || 'Stk.') === e ? 'selected' : ''}>${e}</option>`).join('')}</select></td>
  <td><input data-pos="${i}" data-f="artikel" value="${esc(p.artikel || '')}" maxlength="150" aria-label="Artikel"></td>
  <td><select data-pos="${i}" data-f="ep" class="pep" aria-label="Art der Position" title="EP = Eventualposition: zählt erst, wenn sie beauftragt ist"><option value="">fest</option><option value="ep" ${p.ep && !p.ep_ok ? 'selected' : ''}>EP</option><option value="ok" ${p.ep && p.ep_ok ? 'selected' : ''}>EP beauftragt</option></select></td>
  <td><button type="button" class="b loesch" data-posweg aria-label="Position entfernen" title="Position entfernen">×</button></td></tr>`;
/** Positionen eines Auftrags als kurze Zeilen: feste und beauftragte, dahinter „+ n EP“ */
export const posText = (x, trenner = ' · ') => { const f = F.posFest(x), e = F.posEp(x); return f.map(p => `${esc(p.anz)} ${esc(p.einheit)} ${esc(p.artikel)}${p.ep ? ' <small class="mut">(EP beauftragt)</small>' : ''}`).join(trenner) + (e.length ? `${f.length ? trenner : ''}<span class="marke grau epmarke" title="${esc(e.map(p => `${p.anz} ${p.einheit} ${p.artikel}`).join(', '))}">+ ${e.length} EP</span>` : ''); };
export async function auftragDialog(id, aid = AID, vorgabe = null) {
  let neuId = null;
  // Vorgabe 19.12.2026 (22:20): neuer Auftrag – der zuständige Techniker der Anlage steht schon da; Titel und Grund des Besuches folgen der Auftragsart (unten)
  const w = id ? hol(id) : { datum: heute(), status: F.listen().auftragstatus[0], positionen: [], techniker: hol(aid)?.techniker || '', nummer: VB.naechsteAuftragsnummer(liste('auftrag')), ...(vorgabe || {}) };      // 20.12.2026: nächste Nummer nach dem letzten Auftrag, änderbar
  const VG = id ? liste('einsatz', e => e.auftrag === id).sort((x, y) => sortDe(x.datum, y.datum)) : [], anlVg = id && hol(w.anlage);
  if (!id && !(w.grund || []).length) w.grund = VB.auftragVorgabe({ art: w.art || 'sonstiges' }).grund;      // 30.12.2026: Grund des Besuches ist Pflicht (Kreuz auf dem Laufzettel) und folgt der Auftragsart
  const grundFehlt = !!id && !(w.grund || []).length;      // älterer Auftrag ohne Grund: bleibt speicherbar
  const E = await import('./einsatz.js');
  const KD = await import('./kunde.js'), KT = await import('./kontakte.js'), SW = await import('./suchwahl.js');
  // Stufe 1 der Auftragskette: Auftragsart und Schritte legt fest, wer Aufträge anlegen darf (das Büro); interne Aufträge haben keine Kette
  const SC = !w.intern && F.darfTaetig('auftraege') ? await import('./schritte.js') : null; let sc = null;
  // Vorgänge im Auftrag: verknüpfte Einsätze öffnen, weitere im selben Auftrag anlegen (Folgeschritte entstehen hier, nicht als neuer Auftrag)
  const vorgaenge = !id ? '' : `<h3>Vorgänge</h3><div id="auvg">${VG.length ? `<ul class="schlicht">${VG.map(e => `<li><a href="#/einsatz/${e.id}" data-zu>${de(e.datum)} · ${esc(E.EARTEN[e.art] || e.art)}: ${esc(e.titel || '')}</a> ${SST.standMarke(e)}</li>`).join('')}</ul>` : '<p class="mut">Noch keine Vorgänge in diesem Auftrag.</p>'}
    ${anlVg && F.darf(1) ? `<div class="knopfreihe">${['unterweisung', 'abnahme', 'aufschaltung', 'uebergabe', 'instandsetzung'].filter(k => F.darfStarten(F.EINSATZ_TAET[k], anlVg, id)).map(k => `<button type="button" class="b klein" data-auvgneu="${k}">＋ ${esc(E.EARTEN[k])}</button>`).join('')}</div>` : ''}</div>`;
  // 20.12.2026 (Timon): Anlegen geführt – Abschnitte in der Reihenfolge, in der die Angaben voneinander abhängen. Zuerst Anlage und Auftragsart
  // (daraus folgen Techniker, Fahrzone, Ansprechpartner, Rechnungsadresse, Titel, Grund des Besuches und Schritte), dann was den Auftrag beschreibt, wer beteiligt ist, die Planung.
  let nr = 0; const stufe = (t, frei) => `<h3 class="au-stufe"><span class="au-nr" aria-hidden="true">${++nr}</span> ${esc(t)}${frei ? optMarke() : ''}</h3>`;
  const zonePlatz = an => { const z = VB.auftragVorgabe({ objekt: F.objektVon(an) }).zone; return z ? `aus Objekt: ${z}` : an ? 'aus Objekt (keine hinterlegt)' : 'aus dem Objekt der Anlage'; };
  const kundeLeer = an => { const k = F.kundeVon(an); return k?.name ? `– Kunde der Anlage: ${k.name} –` : '– Kunde der Anlage (Vertragskunde) –'; };
  const reOptionen = (anId, sel) => `<option value="">– wie Kunde / keine Angabe –</option>${[...new Set([...KD.auftragAuswahl(anId).re, ...(sel ? [sel] : [])])].map(x => `<option value="${esc(x)}" ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('')}`;
  // 30.12.2026 (Timon): mehrere Anlagen schon beim Anlegen und beim Bearbeiten. AL = Anlagen des Auftrags; ohne Vorgabe ist die erste das Pflichtfeld „Anlage“
  const AB = await import('./auftragsbuch.js'), wahl = !aid; let AL = (id ? F.auftragAnlagen(w) : [aid]).filter(Boolean); if (!wahl && !AL.length) AL = [aid];
  const alleAnlagen = d => [...new Set([wahl ? $('#au-anlage', d)?.value : '', ...AL].filter(Boolean))];
  const alListe = () => (wahl ? AL : AL.length ? AL : []).map(x => `<li data-anlage="${esc(x)}"><span>${hol(x) ? esc(F.anlageTitel(hol(x))) : 'Anlage nicht verfügbar'}</span>${wahl || AL.length > 1 ? `<button type="button" class="b loesch" data-alweg="${esc(x)}" aria-label="${esc(hol(x) ? F.anlageTitel(hol(x), true) : 'Anlage')} aus dem Auftrag nehmen" title="Anlage aus dem Auftrag nehmen">×</button>` : ''}</li>`).join('');
  const an0 = hol(aid || w.anlage), anl = w.intern ? '' : `<div class="feld breit" id="au-anlagenwahl"><span>${wahl ? 'Anlage *' : 'Anlagen'}</span>${wahl ? SW.wahlFeld('au-anlage', 'anlage', '') : ''}<ul class="au-weitere" id="au-weitere">${alListe()}</ul><button type="button" class="b klein" id="au-anlageplus">＋ Weitere Anlage</button></div>`;
  const fuehrung = id ? '' : [wahl && 'Zuerst die Anlage wählen: Techniker, Fahrzone, Ansprechpartner und Rechnungsadresse kommen daraus.', SC && 'Die Auftragsart schlägt Titel, Grund des Besuches und Schritte vor.'].filter(Boolean).join(' ');
  const kopf = anl || SC ? `${stufe(anl && SC ? 'Anlage und Auftragsart' : anl ? 'Anlage' : 'Auftragsart')}${fuehrung ? `<p class="mut klein" id="au-fuehrung">${fuehrung} Alles Vorgeschlagene bleibt änderbar.</p>` : ''}<div class="raster">${anl}${SC ? SC.artFeld(w) : ''}</div>` : '';
  const ok = await dialog(id ? (w.intern ? 'Interner Auftrag' : 'Auftrag bearbeiten') : 'Auftrag anlegen', `${anleitungLink('bedienung-auftrag')}${w.intern ? `<div class="hinweis" id="auintern">Interner Auftrag: steht nicht im Reiter „Aufträge“.<div class="knopfreihe links"><button type="button" class="b klein" data-a="auUmwandeln" data-id="${id}">In Auftrag umwandeln</button><button type="button" class="b klein" data-a="auZuordnen" data-id="${id}">Einem Auftrag zuordnen</button></div></div>` : ''}${kopf}
    ${stufe('Auftrag')}<div class="raster">${felder([['nummer', w.intern ? 'Interne Nummer' : 'Auftragsnummer', 'text', { pflicht: true, max: 32, nurLesen: !!w.intern }], ['datum', 'Datum', 'datum', { pflicht: true }], ['titel', 'Titel', 'text', { pflicht: true, max: 150 }], ['status', 'Stand', 'wahl', { pflicht: true, altleer: true, werte: F.listen().auftragstatus }]], w)}
    <fieldset class="feld breit"><legend>Grund des Besuches${w.intern ? '' : grundFehlt ? optMarke('fehlt noch') : ' *'}</legend>${['Inspektion/Wartung', 'Störungsbeseitigung', 'Weitere'].map(g => `<label class="check"><input type="checkbox" data-augrund="${g}" ${(w.grund || []).includes(g) ? 'checked' : ''}> ${g}</label>`).join(' ')}</fieldset>
    ${felder([['massnahme', 'Grund der Maßnahme', 'textlang', { zeilen: 2 }], ['text', 'Beschreibung / Leistung', 'textlang', { zeilen: 3, optional: 'leer: es gilt der Titel' }], ['besonderheiten', 'Besonderheiten', 'text']], w)}</div>
    ${stufe('Kunde und Ansprechpartner')}<div class="raster"><div class="feld breit"><span>Kunde des Auftrags${optMarke('leer: Kunde der Anlage')}</span>${SW.wahlFeld('au-kunde', 'kunde', w.kunde || '', { leer: kundeLeer(an0), aktion: 'auKundeWechsel', knopf: 'Kunde auswählen' })}</div>
      ${KT.kontakteFeld(Array.isArray(w.kontakte) && w.kontakte.length ? w.kontakte : w.ansprechpartner ? [{ name: w.ansprechpartner, funktion: '', daten: [], quelle: '' }] : [], KT.kontaktAuswahl({ kunde: w.kunde || '', anlage: aid || w.anlage }))}
      <label class="feld"><span>Rechnungsadresse${optMarke('leer: wie Kunde')}</span><select id="f-rechnung" data-f="rechnung">${reOptionen(aid || w.anlage, w.rechnung)}</select></label></div>
    ${stufe('Planung')}<div class="raster">${zuweisungHtml({ techniker: w.techniker, haupt: w.hauptzustaendig || '' }, { werte: F.techniker, optional: 'leer: noch nicht eingeteilt' })}${felder([['projektleiter', 'Projektleiter', 'liste', { werte: F.techniker }], ['prioritaet', 'Priorität', 'wahl', { werte: ['Niedrig', 'Mittel', 'Hoch'] }]], { ...w, projektleiter: w.projektleiter ?? (!id && F.stufe() >= 2 ? S.benutzer?.name || '' : '') })}${felder([['frist', 'Frist', 'datum']], w, 'au-')}
    ${felder([['zeit', 'Zeitaufwand', 'text'], ['zone', 'Fahrzone', 'text', { max: 10, platz: zonePlatz(an0), optional: 'leer: aus dem Objekt' }], ['notiz', 'Notiz (nur im Auftrag sichtbar)', 'textlang']], w)}</div>
    ${SC ? `${stufe('Schritte')}${SC.schritteHtml(w, AL)}` : ''}
    ${stufe('Positionen', true)}<table class="liste eng"><thead><tr><th>Anzahl</th><th>Einheit</th><th>Artikel / Leistung</th><th>Art</th><th></th></tr></thead><tbody id="au-pos">${F.positionen(w).map(posZeile).join('')}</tbody></table>
    <button type="button" class="b klein" id="au-posneu">＋ Position</button>${w.material ? `<p class="mut">Material (übernommen): ${esc(w.material)}</p>` : ''}${vorgaenge}
    ${(w.verlauf || []).length ? `<h3>Verlauf</h3><ul class="schlicht">${w.verlauf.slice().reverse().map(v => `<li>${de(v.zeit)} · ${esc(v.stand)} · ${esc(v.von || '')}</li>`).join('')}</ul>` : ''}`, {
    breit: true, beiOk: d => {
      pflicht(d); const x = lesen(d), zuw = zuweisungLesen(d);
      x.techniker = ZW.speicherform(zuw.techniker); if (zuw.haupt || w.hauptzustaendig) x.hauptzustaendig = zuw.haupt;      // mehrere Techniker (29.12.2026)
      if (w.intern) x.nummer = w.nummer;
      if (!w.intern && !grundFehlt && !$('[data-augrund]:checked', d)) { $('[data-augrund]', d).focus(); throw new Error('Bitte „Grund des Besuches“ ankreuzen.'); }
      if (x.frist && x.frist < x.datum) bestaetigen(d, `Die Frist (${de(x.frist)}) liegt vor dem Auftragsdatum (${de(x.datum)}).`);
      if (x.datum > `${+heute().slice(0, 4) + 5}${heute().slice(4)}` || x.datum < '2000-01-01') throw new Error('Das Datum muss zwischen 2000 und fünf Jahren in der Zukunft liegen.');
      if (liste('auftrag', y => y.id !== id && klein(y.nummer) === klein(x.nummer)).length) throw new Error(`Die Auftragsnummer ${x.nummer} gibt es schon.`);
      if (wahl && !hol($('#au-anlage', d).value)) throw new Error('Bitte eine Anlage auswählen.');
      const AN = alleAnlagen(d), ziel = AN[0], entfernt = F.auftragAnlagen(id ? w : null).filter(y => !AN.includes(y));
      const pos = [];
      for (const tr of $$('#au-pos tr', d)) {
        const g = f => tr.querySelector(`[data-f="${f}"]`).value.trim(), anz = g('anz'), art = g('artikel');
        if (!anz && !art) continue;
        const z = zahl(anz); if (!(z > 0 && z <= 1e6) || /\.\d{3}/.test(anz)) throw new Error(`Position „${art || anz}“: Anzahl als Zahl größer 0 (Komma als Dezimalzeichen, ohne Tausenderpunkt).`);
        if (!art) throw new Error('Jede Position braucht eine Artikelbezeichnung.');
        const ep = g('ep'), pid = tr.dataset.pid || 'p' + Date.now().toString(36) + pos.length; pos.push({ pid, anz: String(anz), einheit: g('einheit'), artikel: art, ...(ep ? { ep: true, ep_ok: ep === 'ok' } : {}) });
      }
      sc = SC ? SC.schritteLesen(d, w, AN) : null; if (sc) sc.anlage = ziel;      // zuerst Fehler, dann Rückfragen
      if (!id && F.auftragFertig({ status: x.status })) bestaetigen(d, `Der neue Auftrag wird gleich als „${x.status}“ angelegt und steht damit nicht bei den offenen Aufträgen.`);
      if (id && F.auftragFertig({ status: x.status }) && !F.auftragFertig(w)) { const N = ABS.protokolleFehlen(hol(id)); if (N.length) throw new Error(`Noch nicht abschließbar: ${N.map(y => y.titel).join(', ')} wurde gelöscht und muss neu erstellt werden.`); }
      if (!zuw.techniker.length && !F.auftragFertig({ status: x.status }) && (!id || ZW.namen(w.techniker).length)) bestaetigen(d, 'Kein Techniker eingetragen: Der Auftrag steht bei niemandem im Kalender und in „Mein Bereich“.');
      const verlauf = [...(w.verlauf || [])];
      if (!id || x.status !== w.status) verlauf.push({ stand: x.status, zeit: jetztIso(), von: S.benutzer.name });
      const vorher = id ? { ...hol(id) } : null;
      neuId = speichere('auftrag', id, { ...(sc ? { ...(sc.art || !id ? { art: sc.art } : {}), ...sc.felder } : {}), anlage: ziel, anlagen: AN, ...Object.fromEntries(entfernt.filter(y => w[ZW.feldname(y)]).map(y => [ZW.feldname(y), null])), ...x, kunde: $('#au-kunde', d).value || '', kontakte: KT.kontakteLesen(d), ansprechpartner: null, rechnung: $('#f-rechnung', d).value, positionen: pos, verlauf, grund: $$('[data-augrund]', d).filter(c => c.checked).map(c => c.dataset.augrund) });
      if (vorher) TZ.termineNachziehen(vorher, hol(id));
    }
  }, d => { if (id) d.dataset.auftrag = id; d.dataset.anlage = aid || w.anlage || '';
    const alNeu = () => { $('#au-weitere', d).innerHTML = alListe(); SC?.anlagenSetzen(d, w, alleAnlagen(d)); };
    $('#au-anlageplus', d)?.addEventListener('click', async () => {
      const x = await AB.weitereAnlage(alleAnlagen(d)); if (!x) return;
      if (wahl && !$('#au-anlage', d).value) SW.setze($('#au-anlage', d).closest('.suchwahl'), x); else { AL.push(x); alNeu(); }
    });
    $('#au-weitere', d)?.addEventListener('click', e => {
      const x = e.target.closest('[data-alweg]')?.dataset.alweg; if (!x) return;
      const h = id && AB.anlageHaengt(id, x); if (h) { toast(h, 'fehler'); return; }
      AL = AL.filter(y => y !== x); alNeu(); $('#au-anlageplus', d).focus();
    });
    if (id) return;
    // Vorschläge folgen Auftragsart und Anlage, bis jemand das Feld selbst ändert (VB.folgtArt); Haken bei „Grund des Besuches“ setzt die Auftragsart und nimmt sie beim Wechsel zurück
    let vorschlag = '', tkVor = ZW.namen(w.techniker)[0] || '', grundVor = (vorgabe?.grund || []).length ? [] : [...w.grund];
    const vorbelegen = () => {
      const an = hol(aid || $('#au-anlage', d)?.value), v = VB.auftragVorgabe({ anlage: an, objekt: F.objektVon(an), art: $('#f-auart', d)?.value || '' }), t = $('#f-titel', d), tk = $('#f-techniker', d);
      if (t) { t.value = VB.folgtArt(t.value, vorschlag, v.titel); vorschlag = v.titel; }
      if (tk) { tk.value = VB.folgtArt(tk.value, tkVor, v.techniker); tkVor = v.techniker; }
      return v;
    };
    d.addEventListener('change', e => {
      if (e.target.dataset?.augrund) { const g = e.target.dataset.augrund, wt = $('[data-augrund="Weitere"]', d); if (e.target.checked && g !== 'Weitere' && grundVor.includes('Weitere')) { wt.checked = false; grundVor = []; } grundVor = grundVor.filter(y => y !== g); return; }      // selbst gesetzt: folgt der Auftragsart nicht mehr
      if (e.target.id === 'f-auart') {
        const haken = g => d.querySelector(`[data-augrund="${g}"]`), neu = vorbelegen().grund;
        for (const g of grundVor) if (!neu.includes(g) && haken(g)) haken(g).checked = false;      // Haken der vorigen Auftragsart zurücknehmen
        grundVor = [...grundVor.filter(g => neu.includes(g)), ...neu.filter(g => haken(g) && !haken(g).checked)];
        for (const g of neu) if (haken(g)) haken(g).checked = true;
        return;
      }
      if (e.target.id !== 'au-anlage') return;
      AL = AL.filter(y => y !== e.target.value); alNeu();
      // Anlage gewählt (nur „＋ Auftrag“ im Reiter Aufträge): alles, was an der Anlage hängt, nachziehen
      const an = hol(e.target.value); d.dataset.anlage = an?.id || ''; vorbelegen();
      const z = $('#f-zone', d); if (z) z.placeholder = zonePlatz(an);
      const kf = $('#au-kunde', d)?.closest('.suchwahl'); if (kf) { kf.dataset.leer = kundeLeer(an); if (!$('#au-kunde', d).value) SW.setze(kf, ''); }
      KT.auswahlErneuern(d, KT.kontaktAuswahl({ kunde: $('#au-kunde', d)?.value || '', anlage: an?.id || '' }));
      const re = $('#f-rechnung', d); if (re) re.innerHTML = reOptionen(an?.id, re.value);
    });
  });
  if (ok && id && sc?.loeschen.length) { const SL = await import('./schrittloeschen.js'); for (const x of sc.loeschen) await SL.ausfuehren(id, x.vid, x.sid); }      // abgewählte Schritte samt Vorgang
  if (ok && sc?.neu.length) await SC.einsaetzeAnlegen(neuId || id, sc.anlage, sc.neu);      // Einsätze der neuen Schritte im Stand „geplant“
  if (ok) UI.neuZeichnen();
  // Liste 12.12.2026: Wird der Auftrag abgeschlossen (letzter Status), Dokumente und Pläne an der Anlage ablegen – nach Rückfrage
  if (ok && id && !F.auftragFertig(w) && F.auftragFertig(hol(id))) { vorgangBeenden('auftrag', id); termineErledigen('auftrag', id); await (await import('./auftragablage.js')).auftragAblegen(id); }   // fertig: Vor-Ort-Eintrag von heute schließen
  return ok ? (neuId || id) : null;
}
/** 1.9.0 (B11): „＋ Neuer Auftrag“ neben einer Auftragsauswahl; der aufrufende Dialog behält seine Eingaben, der neue Auftrag ist danach gewählt */
A.auNeuInWahl = async el => {
  const d = el.closest('dialog'), s = d && $('#' + el.dataset.ziel, d); if (!s) return;
  const nid = await auftragDialog(null, d.dataset.anlage || el.dataset.anlage || AID); if (!nid) return;
  const au = hol(nid); s.insertAdjacentHTML('beforeend', `<option value="${esc(nid)}">${esc(au?.nummer || '')} · ${esc(au?.titel || '')}</option>`); s.value = nid;
};
/** internen Auftrag in einen echten umwandeln: bekommt eine echte Auftragsnummer und steht danach bei den Aufträgen */
/** Lastenheft 16.12. (1.0a): internen Auftrag nachträglich einem vorhandenen echten Auftrag derselben Anlage zuordnen. Vorgänge, Buchungen,
 *  Aufgaben, Termine, Lieferscheine und Dokumente hängen danach am echten Auftrag; Zeiten, Notizen und Positionen gehen mit; der interne wird ausgeblendet. */
A.auZuordnen = async el => {
  const au = hol(el.dataset.id); if (!au?.intern || nichtFrei('auftraege')) return;
  const IA = await import('./internauftrag.js'), Z = liste('auftrag', y => !y.intern && !y.zusammengefuehrt && y.id !== au.id && F.auftragAnlagen(y).includes(au.anlage)).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  if (!Z.length) { toast('Für diese Anlage gibt es keinen anderen Auftrag.', 'fehler'); return; }
  const ziel = await dialog('Einem Auftrag zuordnen', `<p>Der interne Auftrag ${esc(au.nummer)} geht in einem vorhandenen Auftrag auf: Vorgänge, Zeiten, Notizen und Positionen hängen danach dort.</p><div class="raster">${felder([['ziel', 'Auftrag', 'wahl', { werte: Z.map(y => [y.id, `${y.nummer || ''} · ${y.titel || ''}`]), pflicht: true }]], {}, 'zu-')}</div>`, { okText: 'Zuordnen', beiOk: d => { pflicht(d); return lesen(d).ziel; } });
  if (!ziel || ziel === true) return;
  const zr = hol(ziel), r = IA.zuordnen(au, zr);
  if (Object.keys(r.ziel).length) speichere('auftrag', ziel, r.ziel);
  for (const art of IA.AN_AUFTRAG) for (const x of art === 'termin' ? liste(art, y => AR.auftraegeVon(y).includes(au.id)) : liste(art, y => y.auftrag === au.id)) speichere(art, x.id, art === 'termin' ? AR.umhaengen(x, au.id, ziel) : { auftrag: ziel });
  speichere('auftrag', au.id, { ...r.intern, verlauf: [...(au.verlauf || []), { stand: `zugeordnet zu ${zr.nummer || ziel}`, zeit: jetztIso(), von: S.benutzer.name }] });
  toast(`Dem Auftrag ${zr.nummer || ''} zugeordnet.`); document.querySelectorAll('dialog[open]').forEach(d => d._fertig?.(null)); UI.neuZeichnen();
};
A.auUmwandeln = async el => {
  const au = hol(el.dataset.id); if (!au?.intern || nichtFrei('auftraege')) return;
  const ok = await dialog('In Auftrag umwandeln', `<p>Der interne Auftrag ${esc(au.nummer)} bekommt eine echte Auftragsnummer. Seine Vorgänge bleiben daran hängen.</p><div class="raster">${felder([['nummer', 'Auftragsnummer', 'text', { pflicht: true, max: 32 }]], {}, 'um-')}</div>`, {
    okText: 'Umwandeln', beiOk: d => { pflicht(d); const n = lesen(d).nummer; if (/^IA\d{8}$/i.test(n)) throw new Error('Bitte eine echte Auftragsnummer eintragen (nicht IA…).'); if (liste('auftrag', y => y.id !== au.id && klein(y.nummer) === klein(n)).length) throw new Error(`Die Auftragsnummer ${n} gibt es schon.`);
      speichere('auftrag', au.id, { nummer: n, intern: false, internAlt: au.nummer, verlauf: [...(au.verlauf || []), { stand: `umgewandelt aus ${au.nummer}`, zeit: jetztIso(), von: S.benutzer.name }] }); }
  });
  if (ok) { toast('In einen Auftrag umgewandelt.'); document.querySelectorAll('dialog[open]').forEach(d => d._fertig?.(null)); UI.neuZeichnen(); }
};
document.addEventListener('click', e => {
  const vg = e.target.closest?.('[data-auvgneu]');
  if (vg) { const d = vg.closest('dialog'), au = hol(d.dataset.auftrag); d._fertig?.(null); import('./einsatz.js').then(m => m.einsatzNeu(au.anlage, { art: vg.dataset.auvgneu, auftrag: au.id, titel: au.titel || '', techniker: ZW.vorschlag(au, au.anlage, S.benutzer?.name) })); return; }
  if (e.target.id === 'au-posneu') { const t = $('#au-pos'); t.insertAdjacentHTML('beforeend', posZeile({}, t.rows.length)); t.rows[t.rows.length - 1].querySelector('input').focus(); }
  if (e.target.matches('[data-posweg]')) e.target.closest('tr').remove();
});
A.auftragNeu = () => { if (!nichtFrei('auftraege')) auftragDialog(null); };
A.auKundeWechsel = async el => { const d = el.closest('dialog'), KT = await import('./kontakte.js'); KT.auswahlErneuern(d, KT.kontaktAuswahl({ kunde: el.value, anlage: $('#au-anlage', d)?.value || d.dataset.anlage || '' })); };
A.laufzettelWord = async el => { const au = hol(el.dataset.id), a = hol(au.anlage), o = F.objektVon(a), k = F.auftragskundeVon(au); try { const W = await import('./word.js'); await wordHerunterladen('Laufzettel ' + (au.nummer || ''), await W.laufzettelErzeugen(au, a, o, k), a || {}); } catch (e) { toast(e.message, 'fehler'); } };
A.auftragBearb = el => (!hol(el.dataset.id)?.intern && nichtFrei('auftraege')) || auftragDialog(el.dataset.id, hol(el.dataset.id)?.anlage || AID);

// ---------------------------------------------------------------- Dokumente
const DOKKAT = ['Plan', 'Blockschaltbild', 'Meldegruppenverzeichnis', 'Lautsprecherverzeichnis', 'Zentralendatei', 'Feuerwehrlaufkarten', 'Steuermatrix', 'Brandschutzkonzept', 'TAB', 'Datenblatt', 'Programmierung', 'Prüfbericht', 'Protokoll', 'Foto', 'Lieferschein', 'Angebot', 'Vertrag', 'Dokumentation', 'Sonstiges'];
const DOK = { alte: false, tab: 'dk' };   // Rückmeldung 13.12.2026: zuerst die Dokumentation (erstellen, auch ohne Vorgang), dann Dateien und Pläne
export const PLANART = ['Plan', 'Feuerwehrlaufkarten'], PLAN_WARN = 5 * 1048576;
const mb = n => komma(n / 1048576, n < 1048576 ? 2 : 1) + ' MB';
const versandInfo = f => f.versand ? `<br><small class="mut versandt" title="Versandnachweis">✉ versendet ${de(f.versand.zeit)} an ${esc(f.versand.an)}</small>` : '';
async function dokumente(c, a) {
  const ed = F.darf(1), plan = DOK.tab === 'pl', erst = DOK.tab === 'dk', reiter = (k, t) => `<button class="${DOK.tab === k ? 'aktiv' : ''}" data-a="dokTab" data-dt="${k}" role="tab">${t}</button>`;
  c.innerHTML = `<div class="titelzeile"><h2>Dokumentation</h2>${ed && !erst ? (plan ? '<button class="b primaer" data-a="plaHoch">＋ Pläne hinzufügen</button>' : '<button class="b primaer" data-a="dokHoch">＋ Dateien hochladen</button>') : ''}</div>
    <div class="reiterleiste" id="doktab" role="tablist">${reiter('dk', 'Dokumentation erstellen')}${reiter('dok', 'Dateien')}${reiter('pl', 'Pläne')}</div><div id="dokl"><p class="mut">Lade …</p></div>`;
  if (erst) {   // Dokumente aus den Daten der Anlage – ohne laufenden Vorgang und im Nachhinein (Rückmeldung 13.12.2026)
    const [DE, IB] = await Promise.all([import('./dokumenteditor.js'), import('./ibn.js')]), z = $('#dokl'); if (!z) return;
    const k = IB.anlageDokKontext(a, DE); DE.dokListe(z, a, { p: null, daten: k.daten, kontext: k.kontext });
    const hilfe = z.querySelector('.anleitung-zeile'); if (hilfe) c.querySelector('.titelzeile>h2').after(hilfe);      // die Überschrift steht schon über den Reitern, „Hilfe“ daneben
    z.querySelector('h2')?.remove(); return;
  }
  // zuerst die Warteschlange, dann die Liste: Was dazwischen fertig wird, steht in der Liste. Alles andere meldet die Wacht (31.12.2026: der zweite Plan fehlte, wenn er länger brauchte)
  const z = $('#dokl'), warten = (await warteschlange()).filter(f => f.anlage === a.id), neu = () => UI.neuZeichnenBald(); let L = [];
  try { L = (await dateienListe(a.id)).liste; } catch (e) { if (!z?.isConnected) return; dateienWacht(z, warten.map(f => f.id), neu); z.innerHTML = `<p class="hinweis">Ohne Verbindung sind die Dokumente nicht abrufbar. Neue Dateien werden später hochgeladen.</p>`; return; }
  if (!z?.isConnected) return;      // inzwischen neu gezeichnet
  const wl = warten.filter(f => !L.some(x => x.id === f.id)); dateienWacht(z, wl.map(f => f.id), neu);
  const gilt = f => f.meta?.gueltig !== false;
  const wartet = wl.length ? `<p class="hinweis">${mehrzahl(wl.length, 'Datei wartet', 'Dateien warten')} auf das Hochladen: ${wl.map(f => esc(f.name)).join(', ')}</p>` : '';
  const mail = f => F.darfTaetig('mail', a) ? ` <button class="b mini mailknopf" data-a="dokMail" data-id="${f.id}" data-name="${esc(f.name)}" title="Per E-Mail senden" aria-label="Per E-Mail senden">✉</button>` : '';
  if (plan) return plaene(a, L.filter(f => PLANART.includes(f.kat)), gilt, wartet, mail);
  const sicht = L.filter(f => DOK.alte || gilt(f)), alt = L.length - L.filter(gilt).length;
  const gruppen = DOKKAT.map(k => [k, sicht.filter(f => f.kat === k)]).filter(([, l]) => l.length);
  $('#dokl').innerHTML = `${wartet}
    ${alt ? `<label class="check"><input type="checkbox" data-c="dokAlte" ${DOK.alte ? 'checked' : ''}> ${mehrzahl(alt, 'ältere Version', 'ältere Versionen')} zeigen</label>` : ''}
    ${L.length && F.darfTaetig('mail', a) ? '<div class="knopfreihe links"><button class="b klein" data-a="dokMailWahl">Ausgewählte per Mail …</button><small class="mut">Dokumente links ankreuzen.</small></div>' : ''}
    ${gruppen.map(([k, l]) => `<h3>${esc(k)}</h3><table class="liste k-dok"><thead><tr><th></th><th>Titel / Datei</th><th>Revision</th><th>Stand</th><th>Größe</th><th>Hochgeladen</th><th></th></tr></thead><tbody>
    ${l.map(f => `<tr class="${gilt(f) ? '' : 'erledigt'}"><td><input type="checkbox" class="dokwahl" data-id="${f.id}" data-name="${esc(f.name)}" aria-label="${esc(f.name)} auswählen"></td><td>${f.meta?.titel ? `<b>${esc(f.meta.titel)}</b><br>` : ''}<a href="#" data-a="dokOeffnen" data-id="${f.id}" data-name="${esc(f.name)}">${esc(f.name)}</a>${gilt(f) ? '' : ` <span class="marke grau">ersetzt</span>`}${f.meta?.notiz ? `<br><small class="mut">${escz(f.meta.notiz)}</small>` : ''}${versandInfo(f)}</td>
      <td>${esc(f.meta?.rev || '')}</td><td>${de(f.meta?.datum || '')}</td><td>${komma(f.groesse / 1048576, 2)} MB</td><td>${de(f.zeit)}<br><small class="mut">${esc(f.von || '')}</small></td>
      <td class="aktionen">${F.darf(1) ? `<button class="b mini" data-a="dokMeta" data-w='${esc(JSON.stringify({ id: f.id, kat: f.kat, ...(f.meta || {}) }))}'>Angaben</button>${gilt(f) ? ` <button class="b mini" data-a="dokVersion" data-id="${f.id}" data-kat="${esc(f.kat)}" data-titel="${esc(f.meta?.titel || f.name)}">Neue Version</button>` : ''}` : ''}${mail(f)}
      ${antragMarke(f.id)}${menuepunkt(f, 'datei', 'b loesch')}${seiteVon(f)}</td></tr>`).join('')}</tbody></table>`).join('')}${L.length ? '' : '<p class="leer">Keine Dokumente.</p>'}<div id="dokversand"></div>`;
  import('./mail.js').then(m => m.versandHtml(a.id)).then(h => { const z = $('#dokversand'); if (z) z.innerHTML = h; });
}
/** Seitenbild eines Plans: geht nur mit dem Plan (31.12.2026) – dorthin führt der Verweis */
const seiteVon = f => { const p = F.planDerSeite(f); return p ? `<a class="klein seite-von" href="#/plan/${esc(p.id)}" title="Diese Seite gehört zum Plan und wird mit ihm gelöscht">Seite von ${esc(p.name)}</a>` : ''; };
/** Reiter „Pläne“: Pläne und Feuerwehrlaufkarten als PDF, je Datei Bezeichnung, Planart, Stand, Datum; neue Version ersetzt die alte */
function plaene(a, L, gilt, wartet, mail) {
  const sicht = L.filter(f => DOK.alte || gilt(f)).sort((x, y) => sortDe(x.kat, y.kat) || sortDe(x.meta?.titel || x.name, y.meta?.titel || y.name)), alt = L.length - L.filter(gilt).length;
  $('#dokl').innerHTML = `${wartet}<p class="mut">Pläne und Feuerwehrlaufkarten als PDF. Eine neue Version ersetzt die bisherige; die alte bleibt erhalten.${S.server?.pdf_klein ? ' Große Dateien lassen sich beim Hochladen am Server verkleinern.' : ''}</p>
    ${alt ? `<label class="check"><input type="checkbox" data-c="dokAlte" ${DOK.alte ? 'checked' : ''}> ${mehrzahl(alt, 'ersetzte Version', 'ersetzte Versionen')} zeigen</label>` : ''}
    <table class="liste k-dok" id="plal"><thead><tr><th>Bezeichnung</th><th>Planart</th><th>Stand</th><th>Datum</th><th>Größe</th><th>Hochgeladen</th><th></th></tr></thead><tbody>
    ${sicht.map(f => `<tr class="${gilt(f) ? '' : 'erledigt'}"><td><a href="#" data-a="dokOeffnen" data-id="${f.id}" data-name="${esc(f.name)}"><b>${esc(f.meta?.titel || f.name)}</b></a>${gilt(f) ? '' : ` <span class="marke grau">ersetzt</span>`}<br><small class="mut">${esc(f.name)}</small>${f.meta?.notiz ? `<br><small class="mut">${escz(f.meta.notiz)}</small>` : ''}${versandInfo(f)}</td>
      <td>${esc(f.meta?.planart || f.kat)}</td><td>${esc(String(f.meta?.rev || ''))}</td><td>${de(f.meta?.datum || '')}</td>
      <td>${mb(f.groesse)}${+f.meta?.vorher > +f.meta?.nachher ? `<br><small class="mut">verkleinert von ${mb(+f.meta.vorher)}</small>` : ''}</td><td>${de(f.zeit)}<br><small class="mut">${esc(f.von || '')}</small></td>
      <td class="aktionen">${F.darf(1) ? `<button class="b mini" data-a="dokMeta" data-plan="1" data-w='${esc(JSON.stringify({ id: f.id, kat: f.kat, ...(f.meta || {}) }))}'>Angaben</button>${gilt(f) ? ` <button class="b mini" data-a="plaVersion" data-id="${f.id}" data-kat="${esc(f.kat)}" data-titel="${esc(f.meta?.titel || f.name)}">Neue Version</button>` : ''}` : ''}${mail(f)}
      ${antragMarke(f.id)}${menuepunkt(f, 'datei', 'b loesch')}${seiteVon(f)}</td></tr>`).join('')}</tbody></table>${sicht.length ? '' : '<p class="leer">Noch keine Pläne.</p>'}`;
}
const istPdf = async f => new TextDecoder('latin1').decode(await f.slice(0, 5).arrayBuffer()) === '%PDF-';
const kleinFeld = fl => `${fl.some(f => f.size >= PLAN_WARN) ? `<p class="hinweis" id="plawarn">${fl.filter(f => f.size >= PLAN_WARN).map(f => `${esc(f.name)} (${mb(f.size)})`).join(', ')}: ab 5 MB dauert das Hochladen und Öffnen unterwegs spürbar länger.${S.server?.pdf_klein ? '' : ' Am Server ist kein Ghostscript eingerichtet – die Datei wird unverändert gespeichert.'}</p>` : ''}
  ${S.server?.pdf_klein ? `<label class="check"><input type="checkbox" id="pla-klein" ${fl.some(f => f.size >= PLAN_WARN) ? 'checked' : ''}> PDF am Server verkleinern (Bilder auf 150 dpi); gespeichert wird die kleinere Fassung</label>` : ''}`;
A.plaHoch = async () => {
  const fl = await dateiWahl('.pdf,application/pdf', true); if (!fl?.length) return;
  for (const f of fl) if (!await istPdf(f)) { toast(`„${f.name}“ ist keine PDF-Datei. Pläne werden nur als PDF angenommen.`, 'fehler'); return; }
  const ok = await dialog('Pläne hinzufügen', `<table class="liste eng" id="plaf"><thead><tr><th>Datei</th><th>Bezeichnung</th><th>Planart</th><th>Stand</th><th>Datum</th></tr></thead><tbody>
    ${fl.map((f, i) => `<tr><td><small>${esc(f.name)}<br>${mb(f.size)}</small></td><td><input data-pf="titel" data-i="${i}" value="${esc(f.name.replace(/\.pdf$/i, ''))}" maxlength="200" aria-label="Bezeichnung"></td>
      <td><select data-pf="planart" data-i="${i}" aria-label="Planart">${PLANART.map(p => `<option ${/laufkart/i.test(f.name) && p !== 'Plan' ? 'selected' : ''}>${p}</option>`).join('')}</select></td>
      <td><input data-pf="rev" data-i="${i}" maxlength="40" size="8" placeholder="z. B. Index C" aria-label="Stand"></td><td><input type="date" data-pf="datum" data-i="${i}" value="${heute()}" aria-label="Datum"></td></tr>`).join('')}</tbody></table>${kleinFeld(fl)}`, {
    breit: true, okText: 'Hochladen', beiOk: d => fl.map((f, i) => { const g = k => d.querySelector(`[data-pf="${k}"][data-i="${i}"]`).value.trim(); if (!g('titel')) throw new Error('Jeder Plan braucht eine Bezeichnung.'); return { titel: g('titel'), planart: g('planart'), rev: g('rev'), datum: g('datum'), nurPdf: true, klein: !!d.querySelector('#pla-klein')?.checked }; })
  });
  if (!ok) return;
  for (let i = 0; i < fl.length; i++) await dateiAblegen({ anlage: AID, name: fl[i].name, kat: ok[i].planart, blob: fl[i], meta: ok[i] });
  toast(`${mehrzahl(fl.length, 'Plan wird', 'Pläne werden')} hochgeladen.`); UI.neuZeichnen();
};
A.plaVersion = async el => {
  const f = await dateiWahl('.pdf,application/pdf'); if (!f) return;
  if (!await istPdf(f)) { toast(`„${f.name}“ ist keine PDF-Datei.`, 'fehler'); return; }
  const ok = await dialog('Neue Version des Plans', `<p>${esc(f.name)} (${mb(f.size)}) ersetzt „${esc(el.dataset.titel)}“. Die bisherige Fassung bleibt erhalten und ist als „ersetzt“ gekennzeichnet.</p><div class="raster">${felder([['titel', 'Bezeichnung', 'text', { max: 200, pflicht: true }], ['rev', 'Stand', 'text', { max: 40, platz: 'z. B. Index D' }], ['datum', 'Datum', 'datum'], ['notiz', 'Was hat sich geändert?', 'textlang', { zeilen: 2, max: 300 }]], { titel: el.dataset.titel, datum: heute() })}</div>${kleinFeld([f])}`, { okText: 'Hochladen', beiOk: d => { pflicht(d); return { ...lesen(d), klein: !!d.querySelector('#pla-klein')?.checked }; } });
  if (!ok) return;
  await dateiAblegen({ anlage: AID, name: f.name, kat: el.dataset.kat, blob: f, meta: { ...ok, planart: el.dataset.kat, nurPdf: true, ersetzt: el.dataset.id } }); toast('Wird hochgeladen.'); UI.neuZeichnen();
};
A.dokTab = el => { DOK.tab = el.dataset.dt; UI.neuZeichnen(); };
A.dokErstellen = () => { DOK.tab = 'dk'; const h = `#/anlage/${AID}/dokumente`; if (location.hash === h) UI.neuZeichnen(); else location.hash = h; };
A.dokMail = el => import('./mail.js').then(m => m.mailDialog({ anlage: AID, dateien: [{ id: el.dataset.id, name: el.dataset.name }] }));
A.dokMailWahl = () => { const w = $$('.dokwahl:checked').map(c => ({ id: c.dataset.id, name: c.dataset.name })); if (!w.length) { toast('Bitte zuerst Dokumente ankreuzen.', 'fehler'); return; } import('./mail.js').then(m => m.mailDialog({ anlage: AID, dateien: w })); };
A.dokAlte = el => { DOK.alte = el.checked; UI.neuZeichnen(); };
A.dokMeta = async el => {
  const w = JSON.parse(el.dataset.w);
  const ok = await dialog('Angaben zum Dokument', `<div class="raster">${felder([['titel', 'Titel', 'text', { max: 200, pflicht: true, altleer: true }], ['kat', 'Art', 'wahl', { werte: DOKKAT, pflicht: true, altleer: true }], ['rev', 'Revisionsstand', 'text', { max: 40, platz: 'z. B. Index C' }], ['datum', 'Stand vom', 'datum'], ['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 300 }], ['gueltig', 'Gültige Fassung', 'check']], { ...w, gueltig: w.gueltig !== false })}</div>`, { beiOk: d => { pflicht(d); return lesen(d); } });
  if (!ok) return;
  try { await api('dateien/' + w.id, { methode: 'PUT', daten: ok }); UI.neuZeichnen(); } catch (e) { toast(e.message, 'fehler'); }
};
A.dokVersion = async el => {
  const f = await dateiWahl(''); if (!f) return;
  const ok = await dialog('Neue Version hochladen', `<p>${esc(f.name)} ersetzt „${esc(el.dataset.titel)}“. Die bisherige Fassung bleibt erhalten und ist als „ersetzt“ gekennzeichnet.</p><div class="raster">${felder([['titel', 'Titel', 'text', { max: 200, pflicht: true, altleer: true }], ['rev', 'Revisionsstand', 'text', { max: 40 }], ['datum', 'Stand vom', 'datum'], ['notiz', 'Was hat sich geändert?', 'textlang', { zeilen: 2, max: 300 }]], { titel: el.dataset.titel, datum: heute() })}</div>`, { okText: 'Hochladen', beiOk: d => { pflicht(d); return lesen(d); } });
  if (!ok) return;
  await dateiAblegen({ anlage: AID, name: f.name, kat: el.dataset.kat, blob: f, meta: { ...ok, ersetzt: el.dataset.id } }); toast('Wird hochgeladen.'); UI.neuZeichnen();
};
A.dokHoch = async () => {
  const fl = await dateiWahl('', true); if (!fl?.length) return;
  const ok = await dialog('Dateien hochladen', `<p>${mehrzahl(fl.length, 'Datei', 'Dateien')}: ${fl.map(f => esc(f.name)).join(', ')}</p><div class="raster">${felder([['kat', 'Art', 'wahl', { werte: DOKKAT, std: 'Sonstiges', pflicht: true }], ['rev', 'Revisionsstand', 'text', { max: 40 }], ['datum', 'Stand vom', 'datum']])}</div>`, { okText: 'Hochladen', beiOk: d => { pflicht(d); return lesen(d); } });
  if (!ok) return;
  for (const f of fl) await dateiAblegen({ anlage: AID, name: f.name, kat: ok.kat, blob: f.type.startsWith('image/') && ok.kat === 'Foto' ? await verkleinern(f, 2400) : f, meta: ok.rev || ok.datum ? { rev: ok.rev, datum: ok.datum } : null });
  toast('Dateien werden hochgeladen.'); UI.neuZeichnen();
};
A.dokOeffnen = async el => (await import('./dateifenster.js')).dateiZeigen({ id: el.dataset.id, name: el.dataset.name });

// ---------------------------------------------------------------- Ereignisse (Mitschnitt der Schnittstelle, importierte Ereignisspeicher)
function ereignisse(c, a, unter) {
  const L = liste('ereignisse', e => e.anlage === a.id).sort((x, y) => sortDe(y.zeit, x.zeit));
  const sel = L.find(e => e.id === unter);
  c.innerHTML = `<div class="titelzeile"><h2>Ereignisse</h2>${F.darf(1) ? '<button class="b primaer" data-a="ereignisImport">Ereignisspeicher importieren</button>' : ''}</div>
    <p class="mut">Importierte Ereignisspeicher und Mitschnitte aus der Melderprüfung.</p>
    <table class="liste"><thead><tr><th>Zeit</th><th>Quelle</th><th>Format / Datei</th><th>Ereignisse</th><th>Prüfung</th><th></th></tr></thead><tbody>
    ${L.map(e => { const p = e.pruefung && hol(e.pruefung); return `<tr class="${e.id === unter ? 'gewaehlt' : ''}"><td>${de(e.zeit)}</td><td>${esc(e.quelle)}</td><td>${esc(e.fmt || '')}<br><small class="mut">${esc(e.datei || '')}</small></td><td>${(e.ev || []).length}</td>
      <td>${p ? `<a href="#/pruefung/${p.id}">${esc(p.art)} ${de(p.datum || p.tage?.[0])}</a>` : ''}</td><td><a class="b mini" href="#/anlage/${a.id}/ereignisse/${e.id}">Anzeigen</a>${F.darfLoeschen('ereignisse') ? ` <button class="b loesch" data-a="ereignisWeg" data-id="${e.id}" aria-label="Ereignisspeicher löschen" title="Ereignisspeicher löschen">${PAPIERKORB}</button>` : ''}</td></tr>`; }).join('')}</tbody></table>
    ${L.length ? '' : '<p class="leer">Noch keine Ereignisse.</p>'}
    ${sel ? `<div class="titelzeile"><h3>${esc(sel.quelle)} – ${esc(sel.fmt || sel.datei || '')}</h3><button class="b klein" data-a="ereignisCsv" data-id="${sel.id}">Als CSV-Datei speichern</button></div><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Zeit</th><th>Ereignis</th><th>MG</th><th>Melder</th><th>Zeile</th></tr></thead><tbody>
      ${(sel.ev || []).map(e => `<tr><td>${esc(e.ts || '')}</td><td>${esc(e.st || e.typ || '')}</td><td>${e.mg ?? ''}</td><td>${e.nr ?? ''}</td><td><small>${esc(e.zeile || e.roh || '')}</small></td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
A.ereignisImport = () => ereignisImportDialog(AID, null);
A.ereignisCsv = el => import('./listen.js').then(m => { const e = hol(el.dataset.id), a = hol(AID); herunterladen(`ereignisse-${(a?.anr || a?.bez || 'anlage').replace(/[^\w.-]+/g, '_')}-${(e.zeit || heute()).slice(0, 10)}.csv`, m.csvText(['Zeit', 'Ereignis', 'MG', 'Melder', 'Zeile'], (e.ev || []).map(x => [x.ts || '', x.st || x.typ || '', x.mg ?? '', x.nr ?? '', x.zeile || x.roh || ''])), 'text/csv;charset=utf-8'); });
A.ereignisWeg = async el => { if (await frage('Ereignisse entfernen', 'Diesen Import bzw. Mitschnitt entfernen?', 'Entfernen')) { loesche(el.dataset.id); UI.neuZeichnen(); } };
// Netzteil-Dialog: Der gewählte Akkutyp setzt Hersteller und Kapazität (Liste unter Einstellungen › Kataloge › Hersteller & Typen › Akkus), solange dort nichts anderes steht
document.addEventListener('change', e => {
  if (e.target.id !== 'f-akkutyp' || !e.target.closest('dialog')) return;
  const d = e.target.closest('dialog'), t = klein(e.target.value);
  for (const h of F.akkuListe()) {
    const x = h.t.find(y => klein(y.t) === t); if (!x) continue;
    const he = d.querySelector('#f-akku'), ah = d.querySelector('#f-ah');
    if (he && !he.value) feldSetzen(he, h.n);
    if (ah && x.kap && (!ah.value || ah.dataset.auto)) { feldSetzen(ah, String(x.kap).replace('.', ',')); ah.dataset.auto = '1'; }
    break;
  }
});
