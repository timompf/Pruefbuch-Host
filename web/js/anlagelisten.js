// BMA Servicebuch – Übersichten und schnelle Erfassung der Anlagenteile (Entwurf 29.12.2026, Anlage schneller anlegen): was je Liste in der Zeile und in den Einzelheiten
// steht, welche Spalten „Mehrere anlegen“ hat und was der nächste Eintrag übernimmt. Gemeinsam für Anlagentechnik (anlage.js) und Vorgang (ibnanlage.js).
import { esc, de, heute, bereiche, komma, zahl, bestaetigen } from './kern.js';
import * as F from './fach.js';
import * as AG from './angaben.js';
import * as BER from './bereiche.js';
import * as SA from './steuerarten.js';
import { steuerFolge, artWahl } from './steuerdialog.js';
import { modulAdresse } from './blockschaltbild.js';
import * as NZ from './netzzentrale.js';
import { eintragsListe, wert, text, OFFEN } from './eintragsliste.js';
import { mehrereDialog } from './mehrere.js';

const einheit = (v, e) => String(v ?? '').trim() ? `${esc(v)} ${e}` : '';
const plus = L => L.filter(Boolean).join(' · ');
/** Knopfzeile über einer Liste: Hauptaktion und „Mehrere anlegen“ */
export const kopfKnoepfe = (haupt, name, mehrere, daneben = '') => `<div class="knopfreihe">${daneben}${mehrere ? `<button class="b" ${mehrere}>Mehrere anlegen</button>` : ''}<button class="b primaer" ${haupt}>＋ ${esc(name)}</button></div>`;
export const SPEICHERN_NEU = '<button class="b" value="weiter">Speichern und neu</button>';

// ---------- Netzteile
/** o: Angaben von eintragsListe (key, bearb, knoepfe, klasse), geraete: Geräteliste (Zentrale des Netzteils) und stand: x → Stand-Marke (Vorgang), zusatz: x → HTML am Namen, fuss: x → HTML in den Einzelheiten */
export const netzListe = (L, o) => eintragsListe(L, { liste: 'netz', erste: 'Standort', titel: ['Akku', 'Überbrückung', o.stand ? 'Stand' : 'Akkutausch'], name: n => n.ort || n.bez, ...o,
  unter: n => plus([zentraleText(n, L, o.geraete), text([n.hersteller, n.typ].filter(Boolean).join(' ')), n.modul ? `an Modul ${esc(modulAdresse(n.modul))}` : '']),
  zellen: n => [akku(n), ueberbrueckung(n), o.stand ? o.stand(n) : tausch(n)],
  daten: n => [['Akku eingebaut', n.einbau ? de(n.einbau) : ''], ['Akkutausch', o.stand && n.einbau ? tausch(n) : ''], ['Betriebsspannung', einheit(n.ub, 'V')], ['Ladespannung', einheit(n.ul, 'V')], ['Akkuspannung', einheit(n.ua, 'V')], ['Ruhestrom', einheit(n.ir, 'mA')], ['Alarmstrom', einheit(n.ia, 'mA')],
    ['Temperatur', einheit(n.temp, '°C')], ['Bemessungsfaktor', text(n.bf)], ['Ladespannung laut Hersteller', einheit(n.ulv, 'V')], ['Sicherung', text(n.sich)], ['Bemerkung', text(n.bem)], ['Hinweise', F.messHinweise(n).map(esc).join('<br>')]] });
/** „Netzteil der Zentrale …“; ein zweites Netzteil derselben Zentrale (zwei Geräte gleichzeitig) wird benannt */
function zentraleText(n, L, geraete) { const g = NZ.zentraleVon(n, geraete); if (!g) return ''; const doppelt = NZ.belegtVon(g.id, L)?.id !== n.id;
  return `Netzteil von ${esc(NZ.zentraleName(g, geraete))}${doppelt ? ' <span class="marke gelb">Zentrale hat schon ein Netzteil</span>' : ''}`; }
const akku = n => { const a = plus([n.ah ? `${n.anz ? `${esc(n.anz)} × ` : ''}${esc(n.ah)} Ah` : '', text(F.akkuName(n))]); return a || OFFEN; };
function tausch(n) { const t = F.tauschAm(n.einbau); return t ? `<span class="${t <= heute() ? 'rot' : ''}">${t <= heute() ? 'fällig seit ' : ''}${de(t)}</span>` : OFFEN; }
function ueberbrueckung(n) {
  const u = F.ueberbrueckung(n), soll = n.din ? ` <small class="mut">gefordert ${esc(n.din)} h</small>` : '';
  return u.h === null ? `<span class="mut">${u.grund && n.ir ? 'Alarmstrom fehlt' : 'noch keine Messwerte'}</span>${soll}` : `<span class="${zahl(n.din) && u.h < zahl(n.din) ? 'rot' : ''}">${komma(u.h, 1)} h</span>${u.richtwert ? ' <span class="marke gelb" title="Alarmstrom = 2 × Ruhestrom">Richtwert</span>' : ''}${soll}`;
}
/** Gliederung des Netzteil-Dialogs: Stammdaten vor Messwerten */
export const NETZTEILE = [['Netzteil', ['zentrale', 'ort', 'hersteller', 'typsuche', 'typ', 'sich']], ['Akku', ['akku', 'akkutyp', 'ah', 'anz', 'einbau']], ['Auslegung', ['ub', 'din', 'bf', 'ulv']], ['Messwerte', ['ul', 'ua', 'ir', 'ia', 'temp']], ['Weitere Angaben', ['bem']]];
/** Formular in Abschnitten; Felder ohne Abschnitt kommen in den letzten */
export function gegliedert(FELDER, teile, w, felder) {
  const da = new Set(teile.flatMap(t => t[1])), rest = FELDER.filter(f => !da.has(f[0]));
  return `<div class="sd">${teile.map(([titel, K], i) => `<fieldset class="sd-teil"><legend>${esc(titel)}</legend><div class="raster">${felder([...K.map(k => FELDER.find(f => f[0] === k)).filter(Boolean), ...(i === teile.length - 1 ? rest : [])], w)}</div></fieldset>`).join('')}</div>`;
}

// ---------- Geräte
/** kat: Name der Kategorie (anlage.js › katName), zusatz: Angaben der Zentrale */
export const geraeteListe = (L, o) => eintragsListe(L, { liste: 'geraeteliste', erste: 'Gerät', titel: ['Hersteller und Typ', 'Anzahl', o.stand ? 'Stand' : 'VdS-Nummer'], name: g => g.bez, ...o,
  unter: g => plus([esc(o.kat(g)), text(g.unterart)]),
  zellen: g => [wert([g.hersteller, g.typ].filter(Boolean).join(' ')), `<span>${esc(g.anz || 1)}</span>`, o.stand ? o.stand(g) : text(g.vds) || '<span class="mut">–</span>'],
  daten: g => [['VdS-Nummer', o.stand ? text(g.vds) : ''], ['Angaben zur Zentrale', text(o.zentrale(g))], ['Netzteil', NZ.zentralen([g]).length ? text(NZ.belegtVon(g.id, o.netz)?.ort) : ''], ['Übertragene Meldungen', text((g.meldungen || []).join(', '))], ['Adresse/SN', text(g.adr)], ['Bemerkung', text(g.bem)]] });

// ---------- Bereiche (Baum)
export function bereichListe(L, wahl, mitMg, o) {
  const orte = b => BER.geraeteNamen(wahl, b.geraete), notiz = b => String(b.notiz ?? b.bem ?? '');
  const kurz = N => N.length > 3 ? `${N.slice(0, 2).map(esc).join(', ')} <small class="mut">und ${N.length - 2} weitere</small>` : N.map(esc).join(', ');
  return eintragsListe(BER.baumListe(L), { liste: 'bereiche', erste: 'Bereich', titel: [mitMg ? 'Meldegruppen' : 'Notizen', 'Geräte', o.stand ? 'Stand' : mitMg ? 'Notizen' : ''], name: b => b.name, tiefe: b => b.tiefe, ...o,
    zellen: b => [mitMg ? text(bereiche(b.mg || [])) || '<span class="mut">–</span>' : `<span class="ber-notiz">${text(notiz(b))}</span>`, kurz(orte(b)) || '<span class="mut">–</span>', o.stand ? o.stand(b) : mitMg ? `<span class="ber-notiz">${text(notiz(b))}</span>` : ''],
    daten: b => [['Geräte', orte(b).length > 3 ? orte(b).map(esc).join('<br>') : ''], ['Notizen', o.stand || !mitMg ? text(notiz(b)) : '']] });
}

// ---------- weitere Listen eines Anlagentyps; fl: Felder [{ id, name, haupt }]
export function seitenListe(L, fl, liste, o) {
  const h = fl.find(f => f.haupt) || fl[0], rest = fl.filter(f => f !== h), zahlSp = o.stand ? 2 : 3, sp = rest.slice(0, zahlSp), titel = [...sp.map(f => f.name), ...Array(zahlSp - sp.length).fill(''), ...(o.stand ? ['Stand'] : [])];
  return eintragsListe(L, { liste, erste: h?.name || 'Eintrag', titel, name: x => x[h?.id] || x.bez || x.name, ...o,
    zellen: x => [...Array.from({ length: zahlSp }, (_, i) => sp[i] ? text(x[sp[i].id]) || '<span class="mut">–</span>' : ''), ...(o.stand ? [o.stand(x)] : [])], daten: x => rest.slice(zahlSp).map(f => [f.name, text(x[f.id])]) });
}

// ---------- was der nächste Eintrag übernimmt („Speichern und neu“)
const nur = (x, K) => Object.fromEntries(K.filter(k => x[k] != null && x[k] !== '').map(k => [k, x[k]]));
export const folge = (liste, x) => liste === 'steuer' ? steuerFolge(x) : liste === 'netz' ? nur(x, ['hersteller', 'typ', 'akku', 'akkutyp', 'ah', 'anz', 'einbau', 'ub', 'bf', 'din', 'ulv']) : liste === 'geraeteliste' ? nur(x, ['kat', 'hersteller']) : liste === 'bereiche' ? nur(x, ['eltern']) : {};
/** Kopie eines Netzteils oder Geräts ohne Kennung, Messwerte und eindeutige Angaben */
export const kopie = (liste, { id, modul, zentrale, bg, znr, ul, ua, ir, ia, temp, sn, adr, marker, haupt, steuerId, alsSteuer, meldungen, abw, bestand, entwurf, geaendert, entfernen, ersetzt, ergaenzt, weg, ...x }) => liste === 'netz' ? { ...x, ort: '' } : { ...x, ...(znr ? { znr } : {}) };
/** Vorbelegung der ersten neuen Steuergruppe: die nächste freie Nummer */
export const steuerErste = L => ({ nr: SA.naechsteNr((L || []).map(SA.nrVon)) });

// ---------- Netzteil einer Zentrale (29.12.2026): Auswahl im Dialog; ist eine Zentrale gewählt, entfallen Hersteller und Typ
const OHNE = '– keine, eigenständiges Netzteil –';
/** Felder des Netzteil-Dialogs mit der Auswahl der Zentrale */
export const netzFelder = (FELDER, geraete) => [['zentrale', 'Gehört zu Zentrale', 'wahl', { werte: () => NZ.zentralen(geraete).map(g => [String(g.id), NZ.zentraleName(g, geraete)]), ...(NZ.zentralen(geraete).length ? {} : { hilfe: 'Zuerst die Zentrale unter „Geräte“ anlegen.' }) }], ...FELDER];
/** Werte für den Dialog: Verweis auf eine gelöschte Zentrale gilt als „keine“ */
export const netzWerte = (w, geraete) => w?.zentrale && !NZ.zentraleVon(w, geraete) ? { ...w, zentrale: '' } : w;
/** beim Speichern: höchstens ein Netzteil je Zentrale; ein internes Netzteil trägt keinen Typ (außer einem eingelesenen Netzgerät) */
export function netzZentralePruefen(x, w, geraete, netz) { NZ.pruefen({ ...x, id: w?.id }, geraete, netz); return x.zentrale && !w?.bg ? { ...x, hersteller: '', typ: '' } : x; }
export function netzZentraleBinden(d, w, geraete, netz) {
  const z = d.querySelector('#f-zentrale'), ort = d.querySelector('#f-ort'); if (!z) return;
  z.options[0].textContent = OHNE; z.disabled = z.options.length < 2;
  for (const x of NZ.auswahl(w, geraete, netz)) { const o = [...z.options].find(y => y.value === x.id); if (o && x.belegt && z.value !== x.id) { o.disabled = true; o.textContent = `${x.name} – hat schon „${x.belegt}“`; } }
  const zeigen = () => { for (const k of ['hersteller', 'typsuche', 'typ']) { const l = d.querySelector(`#f-${k}`)?.closest('label'); if (l) l.hidden = !!z.value; } };
  let auto = '';
  z.addEventListener('change', () => { zeigen(); if (!ort || (ort.value.trim() && ort.value !== auto)) return; auto = z.value ? NZ.zentraleName(NZ.zentraleVon({ zentrale: z.value }, geraete), geraete) : ''; ort.value = auto; });
  zeigen();
}

// ---------- Mehrere anlegen: o = { liste, da: vorhandene Einträge, kategorien: [[k, Name]], hersteller: [Name], speichern: Einträge ohne id → void }
export function mehrereAnlegen({ liste, da, geraete = [], kategorien = [], hersteller = [], speichern }) {
  const jeZeile = fn => (R, d) => speichern(R.map(({ zeile, ...x }) => { try { return fn(Object.fromEntries(Object.entries(x).filter(([, v]) => v !== '')), d); } catch (e) { throw new Error(`Zeile ${zeile}: ${e.message}`); } }));
  const pflicht = (x, k, was) => { if (!x[k]) throw new Error(`Bitte ${was} eintragen.`); };
  const D = {
    steuer: { titel: 'Mehrere Steuergruppen anlegen', einzahl: 'Steuergruppe', mehrzahl: 'Steuergruppen', start: 'gruppe', anfang: steuerErste(da).nr ? '' : 'nr', erste: steuerErste(da), folge: steuerFolge,
      spalten: [['nr', 'Nr.', 'text', { max: 60, schmal: true }], ['gruppe', 'Bezeichnung', 'text', { breit: true, platz: 'leer = Name der Art' }], ['art', 'Steuerungsart', 'wahl', { werte: artWahl() }], ['schalt', 'Ausgang schaltet', 'wahl', { werte: SA.SCHALT }], ['durch', 'Ausgelöst durch', 'text']],
      fertig: (R, d) => { const N = (da || []).map(SA.nrVon).filter(Boolean), doppelt = [...new Set(R.map(x => x.nr).filter((n, i, A) => n && (N.includes(n) || A.indexOf(n) !== i)))];
        bestaetigen(d, doppelt.length ? `Nummer ${doppelt.join(', ')} kommt mehrfach vor.` : ''); return jeZeile(x => { if (!x.nr && !x.gruppe && !x.art) throw new Error('Bitte Nummer, Bezeichnung oder Steuerungsart eintragen.'); return { ...x, gruppe: x.gruppe || SA.nameOhne(x) }; })(R, d); } },
    netz: { titel: 'Mehrere Netzteile anlegen', einzahl: 'Netzteil', mehrzahl: 'Netzteile', start: 'ort', folge: x => folge('netz', x),
      spalten: [['ort', 'Standort', 'text', { breit: true }], ['hersteller', 'Hersteller', 'text', { werte: hersteller }], ['typ', 'Typ', 'text'], ['anz', 'Akkus', 'zahl', { max: 3, schmal: true }], ['ah', 'Ah je Akku', 'zahl', { max: 6, schmal: true }], ['einbau', 'Akku eingebaut', 'datum'], ...(NZ.zentralen(geraete).length ? [['zentrale', 'Gehört zu Zentrale', 'wahl', { werte: NZ.auswahl({}, geraete, da).filter(x => !x.belegt).map(x => [x.id, x.name]) }]] : [])],
      fertig: (R, d) => { const N = []; return jeZeile((x, d) => { if (x.zentrale) { NZ.pruefen(x, geraete, [...(da || []), ...N]); delete x.hersteller; delete x.typ; } N.push(x); pflicht(x, 'ort', 'den Standort'); AG.netzZahlen(x); for (const f of AG.netzFragen(x, heute())) bestaetigen(d, `${x.ort}: ${f}`); return x; })(R, d); } },
    geraeteliste: { titel: 'Mehrere Geräte anlegen', einzahl: 'Gerät', mehrzahl: 'Geräte', start: 'bez', erste: { kat: 'sonstige' }, folge: x => folge('geraeteliste', x),
      spalten: [['anz', 'Anzahl', 'zahl', { max: 4, schmal: true }], ['bez', 'Bezeichnung', 'text', { breit: true }], ['kat', 'Kategorie', 'wahl', { werte: kategorien }], ['hersteller', 'Hersteller', 'text', { werte: hersteller }], ['typ', 'Typ', 'text']],
      fertig: jeZeile(x => { pflicht(x, 'bez', 'die Bezeichnung'); return { ...x, kat: x.kat || 'sonstige' }; }) },
    bereiche: { titel: 'Mehrere Bereiche anlegen', einzahl: 'Bereich', mehrzahl: 'Bereiche', start: 'name', folge: x => folge('bereiche', x),
      spalten: [['name', 'Bezeichnung', 'text', { breit: true, max: 80 }], ['eltern', 'Gehört zu', 'wahl', { werte: BER.baumListe(da || []).map(b => [b.id, '– '.repeat(b.tiefe) + b.name]) }], ['notiz', 'Notizen', 'textlang', { max: 2000 }]],
      fertig: jeZeile(x => { pflicht(x, 'name', 'die Bezeichnung'); return { eltern: '', notiz: '', geraete: [], mg: [], ...x }; }) }
  }[liste];
  return mehrereDialog(D);
}
/** Listen mit „Mehrere anlegen“ */
export const MIT_MEHREREN = ['netz', 'steuer', 'geraeteliste', 'bereiche'];
