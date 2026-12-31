// BMA Servicebuch – Ringliste und Blockschaltbild-Editor (seit 1.7.0, Spec 6). Teilnehmer aus dem Melderimport liegen in der IBN je Ring
// im Feld tn_<zentrale>_<ring>; das Blockschaltbild ist ein Dokument (art 'blockschaltbild') mit dem Bild (Knoten/Kanten) und wird als
// Dokument gedruckt. Seit 11.12.2026 in Blattform (Zentrale links, Reihen, Schriftfeld): Kabel, Geräte und Zentralen per Klick über ein Menü.
import { A, UI, $, $$, esc, de, dialog, frage, felder, lesen, pflicht, toast, jetztIso, feldSetzen, mehrzahl } from './kern.js';
import { anleitungLink } from './wiki.js';
import { S, hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import * as BS from './blockschaltbild.js';
import * as ZA from './zentralenart.js';
import * as P from './plaene.js';
import { symbolListe } from './symbolwahl.js';
import { zoomFlaeche } from './zoomflaeche.js';
import { ringDaten } from './dokumenteditor.js';
import { entwurfMitBestand, entwurfAusAnlage, holeInUmbau } from './entwurf.js';

/** Teilnehmer aus einem Import je Ring in die IBN schreiben (Feldnamen über BS.tnFelder – bei Kollision mit Zusatz _2, _3; P1.11: vorhandene Ringe
 *  behalten ihr Feld). Danach Verweise Netzteil → Modul anpassen, die sich nicht mehr auflösen (genau ein Modul gleicher Adresse in derselben Zentrale). */
export function teilnehmerSpeichern(pid, T) {
  const p = hol(pid), neu = BS.ringeZuFeldern(T || [], teilnehmerVon(p), hol(p?.anlage)?.teilnehmer || []);   // K3.3: Ringnamen wie an der Anlage
  const vorh = {}; for (const f of Object.keys(neu)) if (Array.isArray(p[f])) { vorh[f] = p[f]; neu[f] = BS.infoBehalten(p[f], neu[f]); }   // A3: von Hand geänderte Zusatzinfo bleibt
  const { schreiben, behalten } = BS.ringeAbgleichen(vorh, neu, new Set(Object.keys(p.tnHand || {}).filter(f => p.tnHand[f])));
  if (Object.keys(schreiben).length) { speichere('pruefung', pid, schreiben); modulVerweiseAnpassen(pid); }
  return behalten;
}
export const teilnehmerVon = p => Object.entries(p || {}).filter(([k, v]) => k.startsWith('tn_') && Array.isArray(v)).sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })).map(([k, v]) => ({ feld: k, liste: v }));
/** P1.11 (Spec P1.6.4): Verweise der Netzteile im Entwurf (el_netz_<id>, je Feld) still anpassen, wenn es genau ein passendes Modul gibt.
 *  Der Bestand (a.netz) bleibt während der IBN gesperrt (Review P1.11): offene Verweise dort zeigt die Ringliste, zugeordnet wird in der Anlagentechnik. */
export function modulVerweiseAnpassen(pid) {
  const p = hol(pid), T = BS.tnMitFeld(teilnehmerVon(p)); if (!p || !T.length) return 0;
  const el = {}; for (const [k, v] of Object.entries(p)) if (k.startsWith('el_netz_') && v && !v.weg) { const r = BS.modulVerweisNeu(v, T); if (r?.modul) el[k] = { ...v, modul: r.modul }; }
  if (Object.keys(el).length) speichere('pruefung', pid, el);
  return Object.keys(el).length;
}

// ---------------------------------------------------------------- Ringliste (im Reiter „Anlagendaten erfassen“ der IBN)
const RL = { sub: true, wahl: {} };   // wahl: je Ringfeld die zum Stapeln gewählten Positionen (A1)
let PID = '';
/** Netzteile (Bestand der Anlage und Entwurf der Inbetriebnahme) mit Verweis auf ein Modul: Menge der Verweise '<Feld>#<Adresse>' */
const modulNetze = p => new Set([...(hol(p.anlage)?.netz || []), ...Object.entries(p || {}).filter(([k, v]) => k.startsWith('el_netz_') && v && !v.weg).map(([, v]) => v)].map(n => n.modul).filter(Boolean));
const MODUL_ROLLEN = BS.MODUL_ROLLEN;
/** Netzteile mit Verweis auf ein Modul, das es in der Ringliste nicht (mehr eindeutig) gibt → [{ quelle: 'el'|'anlage', id, n, auswahl }] (P1.11) */
const offeneVerweise = (p, T) => [...(hol(p.anlage)?.netz || []).map(n => ['anlage', n]), ...Object.entries(p || {}).filter(([k, v]) => k.startsWith('el_netz_') && v && !v.weg).map(([k, v]) => ['el', { ...v, id: v.id || k.slice(8) }])]
  .map(([quelle, n]) => { const r = n?.modul && (quelle === 'anlage' ? BS.modulOffen(n, T) : BS.modulVerweisNeu(n, T)); return r?.hinweis ? { quelle, id: String(n.id || ''), n, auswahl: r.auswahl } : null; }).filter(x => x && x.id);   // Bestand: auch eindeutige Fälle nur als Hinweis
/** Netzteile zum Bild: Bestand der Anlage plus Entwurf der Inbetriebnahme des Dokuments */
const netzVon = d => { const a = hol(d.anlage), p = d.pruefung ? hol(d.pruefung) : null; return [...(a?.netz || []), ...Object.entries(p || {}).filter(([k, v]) => k.startsWith('el_netz_') && v && !v.weg).map(([, v]) => v)]; };
export function ringlisteBlock(el, p) {
  PID = p.id; const R = teilnehmerVon(p); if (!R.length) return;
  const NM = modulNetze(p), T = BS.tnMitFeld(R), FELD = BS.tnFelder(T);
  // P1.11: Netzteile, deren Modul nach einem Import nicht mehr (eindeutig) gefunden wird – Hinweis mit Auswahl der Module
  const was = r => { const i = r.indexOf('#'), f = r.slice(0, i), ad = r.slice(i + 1), k = [...FELD].find(([, v]) => v === f)?.[0] || '|', j = k.indexOf('|'); return `Zentrale ${k.slice(0, j)} · Ring ${k.slice(j + 1)} · Adresse ${ad}`; };
  const OV = offeneVerweise(p, T);
  const ov = OV.length ? `<div id="rl-verweise">${OV.map(x => `<p class="hinweis" data-verweis="${esc(x.id)}">⚠ Modul nicht gefunden – bitte neu zuordnen: Netzteil „${esc(x.n.ort || 'Netzteil')}“ (bisher Modul ${esc(BS.modulAdresse(x.n.modul))})${x.quelle === 'anlage' ? ' <small class="mut">– im Bestand der Anlage: in der Anlagentechnik unter „Netzteile und Akkus“ zuordnen</small>' : F.darf(1) ? ` <select data-c="rlModul" data-quelle="${esc(x.quelle)}" data-id="${esc(x.id)}" aria-label="Modul für Netzteil ${esc(x.n.ort || '')} wählen"><option value="">Modul wählen …</option>${x.auswahl.map(r => `<option value="${esc(r)}">${esc(was(r))}</option>`).join('')}</select>` : ''}</p>`).join('')}</div>` : '';
  el.insertAdjacentHTML('beforeend', `<div class="karte" id="ringliste"><div class="titelzeile"><h3>Ringliste <small class="mut">für das Blockschaltbild</small></h3><label class="check"><input type="checkbox" data-c="rlSub" ${RL.sub ? 'checked' : ''}> Sub-Adressen vorschlagen</label></div>${ov}
    ${R.map(({ feld, liste: L }) => { const sv = RL.sub ? BS.subAdressVorschlaege(L) : [], sicher = L.every(t => t.topologieSicher);
      return `<details class="block" data-feld="${esc(feld)}"><summary>Zentrale ${esc(L[0]?.zentrale)} · Ring ${esc(L[0]?.ring)} – ${L.length} Teilnehmer${sicher ? '' : ' <span class="marke gelb">Adressreihenfolge gilt als Topologie</span>'}</summary>
      ${sv.length ? `<div class="hinweis">Vorschlag zum Stapeln (Sub-Adressen):<ul class="knopfspalte">${sv.map(x => `<li><span>${esc(L[x.melder].adresse)} + ${esc(L[x.signalgeber].adresse)}</span><button class="b mini" data-a="rlStapeln" data-feld="${esc(feld)}" data-a1="${x.melder}" data-b="${x.signalgeber}">stapeln</button></li>`).join('')}</ul></div>` : ''}
      <div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th title="zum Stapeln wählen"></th><th>Pos.</th><th>Adresse</th><th>Rolle</th><th>Typ</th><th>MG/Nr.</th><th></th></tr></thead><tbody>${L.map((t, i) => `<tr><td><input type="checkbox" data-c="rlWahl" data-feld="${esc(feld)}" data-i="${i}" ${RL.wahl[feld]?.has(i) ? 'checked' : ''} aria-label="Position ${i + 1} zum Stapeln wählen"></td><td>${i + 1}</td><td>${esc(t.stapel ? t.stapel.map(s => s.adresse).join(' + ') : t.adresse)}</td><td>${esc(t.stapel ? t.stapel.map(s => s.rolle).join(' + ') : t.rolle)}</td><td>${esc(t.typ || '')}</td><td>${t.mg ? `${t.mg}/${t.nr ?? ''}` : ''}</td>
        <td class="aktionen">${(t.stapel || [t]).map(x => MODUL_ROLLEN.includes(x.rolle) && x.adresse != null && String(x.adresse) !== '' ? (NM.has(BS.modulRef(feld, x.adresse)) ? `<span class="marke gruen" data-netzteil="${esc(x.adresse)}">Netzteil</span>` : '') + (F.darf(1) ? `<button class="b mini" data-a="rlNetzteil" data-feld="${esc(feld)}" data-adresse="${esc(x.adresse)}" title="Netzteil an diesem Modul anlegen">＋ Netzteil</button>` : '') : '').join('')}<button class="b mini${t.info ? ' info-da' : ''}" data-a="rlInfo" data-feld="${esc(feld)}" data-i="${i}" title="${esc(t.info ? 'Zusatzinfo: ' + t.info : 'Zusatzinfo eintragen')}" aria-label="Zusatzinfo">ⓘ</button><button class="b mini" data-a="rlVerschiebe" data-feld="${esc(feld)}" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>↑</button><button class="b mini" data-a="rlVerschiebe" data-feld="${esc(feld)}" data-i="${i}" data-d="1" ${i < L.length - 1 ? '' : 'disabled'}>↓</button>${t.stapel ? `<button class="b mini" data-a="rlEntstapeln" data-feld="${esc(feld)}" data-i="${i}">trennen</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <p class="knopfreihe"><button class="b klein" data-a="rlWahlStapeln" data-feld="${esc(feld)}" ${(RL.wahl[feld]?.size || 0) >= 2 ? '' : 'disabled'} title="Gewählte Teilnehmer an der Position des ersten gewählten stapeln">Ausgewählte stapeln</button></p></details>`; }).join('')}</div>`);
}
const rlSetzen = (feld, f) => { delete RL.wahl[feld]; const p = hol(PID), L = p[feld]; speichere('pruefung', PID, { [feld]: f(L), tnHand: { ...(p.tnHand || {}), [feld]: true } }); UI.neuZeichnen(); };   // von Hand bearbeitet: ein erneuter Import ersetzt den Ring nicht
A.rlSub = el => { RL.sub = el.checked; UI.neuZeichnen(); };
/** Modul für ein Netzteil des Entwurfs (el_netz_<id>) mit nicht mehr auflösbarem Verweis wählen (P1.11); der Bestand bleibt in der IBN gesperrt */
A.rlModul = el => {
  const r = el.value, k = `el_netz_${el.dataset.id}`, p = hol(PID); if (!r || !p?.[k] || el.dataset.quelle !== 'el' || !F.darf(1)) return;
  speichere('pruefung', PID, { [k]: { ...p[k], modul: r } }); UI.neuZeichnen();
};
A.rlVerschiebe = el => rlSetzen(el.dataset.feld, L => BS.verschiebe(L, +el.dataset.i, +el.dataset.i + +el.dataset.d));
/** Lastenheft 16.12. (A3): Zusatzinfo des Teilnehmers bearbeiten; von Hand geändert (infoHand) ersetzt ein erneuter Import sie nicht */
A.rlInfo = async el => {
  const f = el.dataset.feld, i = +el.dataset.i, t = hol(PID)?.[f]?.[i]; if (!t) return;
  const w = await dialog(`Zusatzinfo – Adresse ${t.adresse ?? ''}`, `<label class="feld breit"><span>Zusatzinfo <small class="mut">(Zeilen „Bezeichnung: Wert“, höchstens 500 Zeichen)</small></span><textarea data-k="info" maxlength="500" rows="6">${esc(t.info || '')}</textarea></label>`, { beiOk: d => lesen(d).info });
  if (w === null || w === undefined || w === true) return;
  rlSetzen(f, L => L.map((x, j) => j === i ? { ...x, info: String(w).slice(0, 500), infoHand: true } : x));
};
A.rlStapeln = el => rlSetzen(el.dataset.feld, L => BS.stapeln(L, +el.dataset.a1, +el.dataset.b));
/** Lastenheft 16.12. (A1): Haken je Zeile, „Ausgewählte stapeln“ ab zwei Haken; die Wahl ändert nichts an der Seite außer dem Knopf (kein Neuzeichnen) */
A.rlWahl = el => { const f = el.dataset.feld, W = RL.wahl[f] ||= new Set(); if (el.checked) W.add(+el.dataset.i); else W.delete(+el.dataset.i);
  const k = el.closest('details')?.querySelector('[data-a="rlWahlStapeln"]'); if (k) k.disabled = W.size < 2; };
A.rlWahlStapeln = el => { const f = el.dataset.feld, W = [...(RL.wahl[f] || [])]; if (W.length < 2) return; delete RL.wahl[f]; rlSetzen(f, L => BS.stapeln(L, W)); };
A.rlEntstapeln = el => rlSetzen(el.dataset.feld, L => BS.entstapeln(L, +el.dataset.i));

// ---------------------------------------------------------------- Blockschaltbild als Dokument (Blattform seit 11.12.2026)
/** Angaben für das Schriftfeld der Blätter */
const blattOpt = d => ({ kopf: d.kopf || {}, datum: d.zeit ? de(String(d.zeit).slice(0, 10)) : '', name: d.von || '', firma: F.vorgaben().firma || '' });
/** Dokumentblöcke: je Blatt eine Seite, für A4 hoch um 90° gedreht (das Schriftfeld ersetzt die Kopfdaten-Tabelle) */
export function bsbBloecke(bild, d = {}) { return BS.bsbSeiten(bild, { ...blattOpt(d), hoch: true }).map(svg => ({ art: 'svg', blatt: true, svg })); }
/** Blockschaltbild aus einer Datei von BuildWatch als Dokument anlegen → Kennung */
export function bsbAusDatei(a, p, kopf, x, mehr = {}) {
  const bild = BS.bildAusDatei(x), d = { anlage: a.id, pruefung: p?.id || '', ...mehr, art: 'blockschaltbild', titel: bild.titel, kopf, bild, zeit: jetztIso(), von: S.benutzer.name };
  return speichere('dokument', null, { ...d, bloecke: bsbBloecke(bild, d) });
}
export function bsbErzeugen(a, p, kopf, art = 'anlage', o = {}) {
  const T = o.teilnehmer || BS.tnMitFeld(teilnehmerVon(p));   // _feld: Ringe heißen wie in der Ringliste (P1.11). Rückmeldung 13.12.2026: auch aus dem Import an der Anlage oder aus den Meldegruppen
  // Liste 12.12.2026: 'zentrale' = Zentrale/Peripherie, 'ringe' = Ringe (zwei Dokumente); 'anlage' = beides in einem (bis 1.11.0).
  // Netzwerk und Bedienteile zeigen, was an der Anlage erfasst ist (22.12.2026), und werden im Editor aufgebaut.
  const zart = ZA.zartVonTyp(a?.typ), ZE = o.zentralen || ZA.zentralenErfasst({ ...a, geraete: o.fwp || [] }), W = BS.fwpArten(o.fwp || []);
  const netzZ = () => ZE.map((z, i) => ({ ...z, id: 'z' + (i + 1), zart, nr: ZE.length > 1 ? z.nr : '' }));
  let bild = art === 'netzwerk' ? BS.netzwerkBild(netzZ(), ZE.slice(1).map((z, i) => ({ von: 'z' + (i + 1), nach: 'z' + (i + 2) })), o)
    : art === 'bedienteile' ? BS.bedienteileBild({ zart, name: ZE[0]?.name, teile: W.has('FIBS') ? ['FAT', 'FBF'] : [...W], bus: ZA.bedienfelderErfasst(o.fwp) }) : BS.bildAusAnlage(a, T, o);
  if (art === 'zentrale') bild = BS.bildTeil(bild, 'allgemein'); else if (art === 'ringe') bild = BS.bildTeil(bild, 'ringe');
  if (o.altBild) bild = BS.posUebernehmen(o.altBild, bild);   // P5.2: von Hand gesetzte Positionen bleiben beim Neu-Erzeugen
  delete bild.hinweise;   // Liste vom 15.12.2026 (P1.5, D4): Hinweise nicht im gespeicherten Bild – der Editor bildet sie selbst (hinweiseVon)
  if (['anlage', 'zentrale', 'ringe'].includes(art)) {                                               // Symbol der Melder aus dem Entwurf bzw. den Meldegruppen (Meldertyp statt Herstellertyp)
    const G = (p ? entwurfMitBestand(p, a.gruppen) : o.entwurf || entwurfAusAnlage(a.gruppen || [])).gruppen || {}, unbekannt = P.symbolFuer('?');
    for (const k of bild.knoten) { const g = k.mg != null && k.nr != null && G[String(k.mg)], t = g && (g.melder?.[String(k.nr)]?.art || g.art); if (t && P.symbolFuer(t) !== unbekannt) k.symbol = t; }   // Typ des Melders, sonst der Gruppe
  }
  const d = { anlage: a.id, pruefung: p?.id || '', art: 'blockschaltbild', titel: bild.titel, kopf, bild, zeit: jetztIso(), von: S.benutzer.name };
  return speichere('dokument', null, { ...d, bloecke: bsbBloecke(bild, d) });
}
/** Hinweise am Bild (Liste vom 14.12.2026: „Keine Feuerwehrperipherie erfasst“); entfällt, sobald im Editor ein Gerät neben der Zentrale ergänzt wurde.
 *  Seit P1.10 nicht mehr gespeichert, sondern aus dem Bild bestimmt: Bild der Zentrale/Peripherie (nicht Ringe, Netzwerk, Bedienteile) ohne Gerät neben Zentrale und Versorgung. */
const mitFw = bild => !!ZA.zartVon(bild.knoten.find(k => k.rolle === 'zentrale')).fw;   // Feuerwehrperipherie nur bei Brandmelde- und kombinierten Zentralen
const hinweiseVon = (bild, nurRinge) => nurRinge || !mitFw(bild) || bild.art || bild.teil === 'ringe' || bild.knoten.some(k => !k.ring && !['zentrale', 'versorgung'].includes(k.rolle)) ? [] : [BS.KEINE_FWP];
let DID = '', ROLL = null, ZOOMB = 1, ZF = null, zugAb = () => {};   // ZF: Zoom der gezeichneten Blätter (zoomflaeche.js); zugAb: angefangenes Verschieben verwerfen
const BLATT_MIN = 1040;   // Breite eines Blatts bei 100 % mindestens (Bildpunkte)
// P5.3: Geräte frei verschieben. ED: Editor bearbeitbar; ORTE: je Blatt der Ort der Geräte (BS.blaetter › orte); FOKUS: gewähltes Gerät – es behält
// den Fokus über jedes Neuzeichnen (auch nach einem Abgleich), bis etwas anderes den Fokus bekommt oder daneben geklickt wird – nur im selben Dokument ({ did, id })
let ED = false, ORTE = [], FOKUS = null;
/** Bild des Dokuments; Bilder im alten Aufbau werden beim Anzeigen und vor jeder Änderung umgestellt (je Zentrale ein Knoten) */
const bildVon = d => BS.posAusFeldern(BS.bildUmstellen(d.bild), d);   // K2.2: feste Positionen aus den Feldern bpos_<id> des Dokuments
const nameVon = k => k.rolle === 'zentrale' ? [ZA.zKurz(k), k.name].filter(Boolean).join(' – ') : k.mg ? `${k.mg}/${k.nr ?? ''}` : k.name || k.typ || k.id;
/** Editor über dem Dokument: Blätter wie im Druck (quer); Klick auf Kabel, Gerät oder Zentrale öffnet das Menü */
export function bsbEditor(el, d, ed, logo = '') {
  const teil = bildVon(d).teil || '', nurRinge = teil === 'ringe', RD = ringDatenVon(d), hatRingliste = RD.T.length > 0, saa = istSaa(d);
  const knoepfe = nurRinge ? `<button class="b klein" data-a="bsbRingeNeu" title="Verlauf und Teilnehmer der ${saa ? 'Linien' : 'Ringe'} neu übernehmen – ${esc(RD.T.length ? RD.text : RD.grund)}; von Hand Geändertes bleibt" ${hatRingliste ? '' : 'disabled'}>${saa ? 'Linien neu einlesen' : 'Ringdaten neu einlesen'}</button>${d.pruefung && !saa ? '<button class="b klein" data-a="bsbRingliste" title="Zur Ringliste der Inbetriebnahme: Melder neu importieren, Reihenfolge ändern, Adressen stapeln">Ringliste / Import …</button>' : saa ? '<button class="b klein" data-a="bsbLinien" title="Linien und Lautsprecher im Verzeichnis ändern oder einlesen">Lautsprecherverzeichnis …</button>' : '<button class="b klein" data-a="bsbMeldergruppen" title="Melder importieren oder die Primärleitung der Meldegruppen angeben">Meldegruppen / Import …</button>'}<button class="b klein" data-a="bsbZentrale" title="Weitere Zentrale anlegen; Ringe lassen sich danach zuordnen">＋ Zentrale</button>`
    : '<button class="b klein" data-a="bsbModul">＋ Modul</button><button class="b klein" data-a="bsbGeraet">＋ Gerät</button><button class="b klein" data-a="bsbGeraete" title="mehrere Geräte auf einmal anlegen">＋ Geräte</button><button class="b klein" data-a="bsbKabel" title="Kabel zwischen zwei Komponenten außerhalb der Ringe">＋ Kabel</button><button class="b klein" data-a="bsbZentrale" title="Weitere Zentrale anlegen; Ringe lassen sich danach zuordnen">＋ Zentrale</button>' + (BS.kannGruppeBilden(bildVon(d)) ? '<button class="b klein" data-a="bsbFibs" title="FAT, FBF und Prüfmelder als Gruppe FIBS darstellen">FIBS als Gruppe</button>' : '') + Object.entries(OPTIONEN).map(([k, o]) => { const an = bildVon(d).knoten.some(x => x.id === o.id); return `<button class="b klein schalter${an ? ' an' : ''}" data-a="bsbOption" data-o="${k}" aria-pressed="${an}">${esc(o.knopf)}</button>`; }).join('');
  const fest = bildVon(d).knoten.some(k => k.pos), alleAuto = `<button class="b klein" data-a="bsbAlleAuto" title="Frei verschobene Geräte des aktuellen Blatts wieder automatisch setzen (mit Rückfrage)" ${fest ? '' : 'disabled'}>Alle automatisch</button>`;
  DID = d.id; ED = !!ed; const B = BS.blaetter(bildVon(d), blattOpt(d)).map(b => ({ ...b, svg: BS.logoEinsetzen(b.svg, logo) })), n = id => { const x = bildVon(d).knoten.find(y => y.id === id); return x ? nameVon(x) : id; };
  // Regeln der Zeichnung (Rückmeldung 13.12.2026): Die Zeichnung vermeidet Kreuzungen und überlappende Schrift selbst; was übrig bleibt, wird hier genannt
  const regel = B.map((b, i) => { const k = b.konflikte || {}, n = (k.kreuzungen || []).length, m = (k.schriften || []).length; return n || m ? `Blatt ${i + 1}: ${[n ? `${n} ${n === 1 ? 'Kreuzung' : 'Kreuzungen'}` : '', m ? `${m}-mal überlappende Schrift` : ''].filter(Boolean).join(', ')}` : ''; }).filter(Boolean);
  el.insertAdjacentHTML('afterbegin', `<div class="karte" id="bsb-editor"><div class="titelzeile"><h3>Blockschaltbild${ed ? ' bearbeiten' : ''} <small class="mut">${B.length} ${B.length === 1 ? 'Blatt' : 'Blätter'}</small></h3>${anleitungLink('bedienung-blockschaltbild')}${ed ? `<div class="knopfreihe">${knoepfe}<button class="b klein" data-a="bsbSchrift" title="Felder unten rechts auf den Blättern ändern: Kunde, Objekt, Nummern, Datum, Bezeichnung">Schriftfeld</button>${alleAuto}</div>` : ''}</div>
    <p class="mut klein">${ed ? 'Gerät, Kabel, Zentrale, Ringname oder Schriftfeld (unten rechts) antippen zum Ändern, Geräte ziehen zum Verschieben (am Handy nach langem Druck).' : 'Das Dokument ist gesperrt. Ansehen und zoomen geht weiterhin.'}</p>
    ${hinweiseVon(bildVon(d), nurRinge).length ? `<p class="hinweis" id="bsb-hinweise">${hinweiseVon(bildVon(d), nurRinge).map(esc).join(' · ')}.${ed ? ' Fehlende Geräte in der Geräteliste erfassen und das Bild neu erzeugen oder hier mit „＋ Gerät“ ergänzen.' : ''}</p>` : ''}
    ${B.length ? '' : `<p class="leer">${nurRinge ? 'Noch keine Ringe. Die Ringdaten kommen aus dem Melderimport der Zentrale (Inbetriebnahme › Anlagendaten erfassen › Ringe) – danach „Ringdaten neu einlesen“.' : 'Noch nichts zu zeichnen.'}</p>`}
    <div class="zoomleiste bsbzoom" role="group" aria-label="Zoom"><button class="b klein" data-a="bsbZoom" data-d="-1" title="Verkleinern (−)" aria-label="Verkleinern">−</button><span id="bsb-zoomwert" class="zoomwert">${Math.round(ZOOMB * 100)} %</span><button class="b klein" data-a="bsbZoom" data-d="1" title="Vergrößern (+)" aria-label="Vergrößern">＋</button><button class="b klein" data-a="bsbZoom" data-d="0" title="Ganze Breite zeigen (0)">Einpassen</button>${regel.length ? `<span class="marke gelb" id="bsb-konflikt" title="${esc(regel.join('; '))} – Hinweis unter der Zeichnung">⚠ Überschneidung</span>` : ''}</div>
    <div class="bsbflaeche" id="bsb-svg"${ed ? '' : ' tabindex="0" role="group" aria-label="Zeichnung, mit den Pfeiltasten verschieben"'}>${B.map((b, i) => `<div class="bsbblatt" data-blatt="${i + 1}" style="width:${ZOOMB * 100}%;min-width:${Math.round(BLATT_MIN * ZOOMB)}px" title="Blatt ${i + 1}: ${esc(b.titel)}">${b.svg}</div>`).join('')}</div>
    ${regel.length ? `<p class="hinweis" id="bsb-regel">⚠ Überschneidung in der Zeichnung: ${esc(regel.join('; '))}. Kabel anders führen oder ein Gerät verschieben${fest ? ' (frei verschobene Geräte: Pos1 oder „Automatisch setzen“ im Gerätemenü)' : ''}.</p>` : ''}
    ${teil !== 'allgemein' ? tnListen(bildVon(d), ed) : ''}
    ${ed && !nurRinge ? `<details><summary>Kabel außerhalb der Ringe als Liste (${bildVon(d).kanten.filter(k => !k.ring).length})</summary><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>von</th><th>nach</th><th>Kabel</th><th>Kommentar</th><th></th></tr></thead><tbody>${bildVon(d).kanten.filter(k => !k.ring).map(k => `<tr><td>${esc(n(k.von))}</td><td>${esc(n(k.nach))}</td><td>${esc(k.kabel || '')}${k.farbe ? ` <span class="marke">${esc((BS.FARBEN[k.farbe] || [k.farbe])[0])}</span>` : ''}</td><td>${esc(k.text || '')}</td><td><button class="b mini" data-a="bsbKante" data-id="${esc(k.id)}">Bearbeiten</button></td></tr>`).join('')}</tbody></table></div></details>` : ''}</div>`);
  const fl = $('#bsb-svg'); if (B.length) zoomBinden(fl); if (ROLL && ROLL.did === d.id && fl) { fl.scrollTop = ROLL.top; fl.scrollLeft = ROLL.left; } ROLL = null;
  for (const l of $$('.bsb-tnliste', el)) l.addEventListener('toggle', () => { const war = TN_OFFEN.has(l.dataset.ring); if (l.open) TN_OFFEN.add(l.dataset.ring); else TN_OFFEN.delete(l.dataset.ring); if (l.open && !war) { const f = $('#bsb-svg'); if (f) ROLL = { did: DID, top: f.scrollTop, left: f.scrollLeft }; UI.neuZeichnen(); } });   // die Tabelle entsteht erst beim Aufklappen
  hervorheben();
  ORTE = B.map(b => b.orte || {});
  if (!ed) return;
  const GL = $$('#bsb-svg .geraet', el), wahl = (FOKUS && FOKUS.did === d.id && GL.find(g => g.dataset.id === FOKUS.id)) || GL[0];   // K4.3: roving tabindex – nur das gewählte Gerät liegt in der Tab-Reihenfolge
  for (const g of GL) { g.setAttribute('tabindex', g === wahl ? '0' : '-1'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', `Gerät ${[g.querySelector('title')?.textContent || g.dataset.id, ...[...g.querySelectorAll('text')].map(t => t.textContent)].filter((t, i, L) => t && !L.slice(0, i).some(x => x.includes(t))).join(' ')}: ziehen oder mit den Pfeiltasten verschieben, Strg + Pfeil wählt das nächste Gerät`); }   // P5.3: per Tab wählbar
  if (FOKUS && FOKUS.did === d.id && (!document.activeElement || document.activeElement === document.body)) $(`#bsb-svg .geraet[data-id="${CSS.escape(FOKUS.id)}"]`)?.focus({ preventScroll: true });
  fl.addEventListener('keydown', geraetTaste);
  fl.addEventListener('click', e => { const nk = e.target.closest('.netzkante'); if (nk) return kanteDialog(nk.dataset.kante); const k = e.target.closest('.kante'), g = e.target.closest('.geraet'), z = e.target.closest('.zentrale, .zentrale-ports'), r = e.target.closest('.ringname'), sf = e.target.closest('.schriftfeld'); if (sf) schriftDialog(e.target.closest('[data-feld]')?.dataset.feld); else if (k) kanteDialog(k.dataset.id); else if (g) geraetDialog(g.dataset.id); else if (r) ringDialog(r.dataset.ring); else if (z) zentraleDialog(z.dataset.id); });
}
// ---------- Liste 13.12.2026 (C3): Teilnehmerliste je Ring – jede Zeile lässt sich direkt bearbeiten, Liste und Zeichnung zeigen denselben Stand
const TN_OFFEN = new Set(); let TN_ZEIG = '';
const tnSymbol = t => `<svg class="tn-sym" viewBox="0 0 24 24" aria-hidden="true">${P.symbolFuer(t.symbol || t.typ || '?')}</svg>`;
const tnRef = t => t.mg ? `${t.mg}/${t.nr ?? ''}` : t.adresse !== '' ? `Adr. ${t.adresse}` : '–';
function tnListen(bild, ed) {
  const KW = kabelWerte(), SG = symbolListe(), ro = ed ? '' : ' disabled';
  return (bild.ringe || []).map(r => { const L = BS.ringTeilnehmer(bild, r.id), z = bild.knoten.find(k => k.id === BS.zentraleVon(bild, r.id));
    return `<details class="bsb-tnliste" data-ring="${esc(r.id)}" ${TN_OFFEN.has(r.id) ? 'open' : ''}><summary>Teilnehmer ${esc(r.name || 'Ring ' + (r.nr ?? ''))}${z ? ` <small class="mut">${esc(nameVon(z))}</small>` : ''} (${L.length})</summary>
      ${!TN_OFFEN.has(r.id) ? '' : L.length ? `<div class="tabelle-rahmen hoch"><table class="liste eng tn-tab"><thead><tr><th>Pos.</th><th>Symbol</th><th>MG/Nr.</th><th>Bezeichnung</th><th>Abschnitt beginnt hier</th><th>Kabel bis hierher</th><th>Ein-/Ausgänge</th><th></th></tr></thead><tbody>${L.map(t => `<tr data-tn="${esc(t.id)}" class="${TN_ZEIG === t.id ? 'gewaehlt' : ''}">
        <td data-th="Pos."><input class="tn-pos" type="number" min="1" max="${L.length}" value="${t.pos}" data-c="bsbTnPos" aria-label="Position im Ring"${ro}></td>
        <td data-th="Symbol"><span class="tn-symfeld">${tnSymbol(t)}<select data-c="bsbTnSymbol" aria-label="Symbol"${ro}><option value="">${esc(t.typ || '–')} (aus dem Typ)</option>${SG.map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(([k, n]) => `<option value="${esc(k)}" ${t.symbol === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select></span></td>
        <td data-th="MG/Nr." class="tn-ref" title="Antippen zeigt den Teilnehmer in der Zeichnung">${esc(tnRef(t))}${t.stapel ? ` <span class="marke grau" title="mehrere Adressen an einem Gerät">＋${t.stapel.length}</span>` : ''}</td>
        <td data-th="Bezeichnung"><input value="${esc(t.name)}" maxlength="60" data-c="bsbTnName" aria-label="Bezeichnung"${ro}></td>
        <td data-th="Abschnitt"><input value="${esc(t.abschnitt)}" maxlength="40" data-c="bsbTnAbschnitt" aria-label="Abschnitt beginnt hier" placeholder="–"${ro}></td>
        <td data-th="Kabel"><select data-c="bsbTnKabel" aria-label="Kabel bis hierher"${ro}>${[...new Set([t.kabel, ...KW].filter(Boolean))].map(k => `<option ${k === t.kabel ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></td>
        <td data-th="Ein-/Ausgänge"><span class="tnports">${t.ports.map((p, i) => `<span class="tnport" title="${p.art === 'ein' ? 'Eingang' : 'Ausgang'}">${p.art === 'ein' ? '→' : '←'} ${esc(p.text)}${ed ? `<button class="b loesch" data-a="bsbTnPortWeg" data-i="${i}" aria-label="${p.art === 'ein' ? 'Eingang' : 'Ausgang'} ${esc(p.text)} entfernen" title="${p.art === 'ein' ? 'Eingang' : 'Ausgang'} ${esc(p.text)} entfernen">×</button>` : ''}</span>`).join('')}${ed ? '<button class="b mini" data-a="bsbTnPort" title="Ein- oder Ausgang hinzufügen" aria-label="Ein- oder Ausgang hinzufügen">＋</button>' : ''}</span></td>
        <td class="aktion">${ed ? `<button class="b mini" data-a="bsbTnSchieb" data-d="-1" title="eine Stelle früher" aria-label="eine Stelle früher" ${t.pos === 1 ? 'disabled' : ''}>▲</button><button class="b mini" data-a="bsbTnSchieb" data-d="1" title="eine Stelle später" aria-label="eine Stelle später" ${t.pos === L.length ? 'disabled' : ''}>▼</button><button class="b loesch" data-a="bsbTnWeg" aria-label="Teilnehmer entfernen" title="Teilnehmer entfernen">×</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="leer">Dieser Ring hat keine Teilnehmer.</p>'}</details>`; }).join('');
}
const tnId = el => el.closest('tr[data-tn]')?.dataset.tn || '';
function hervorheben() { for (const g of $$('#bsb-svg .geraet')) g.classList.toggle('hervor', !!TN_ZEIG && g.dataset.id === TN_ZEIG); for (const z of $$('.bsb-tnliste tr[data-tn]')) z.classList.toggle('gewaehlt', !!TN_ZEIG && z.dataset.tn === TN_ZEIG); }
A.bsbTnPos = el => { const id = tnId(el); TN_ZEIG = id; bildSetzen(BS.ringPosition(bildVon(hol(DID)), id, el.value)); };
A.bsbTnSymbol = el => bildSetzen(BS.symbolTauschen(bildVon(hol(DID)), tnId(el), el.value));
A.bsbTnName = el => bildSetzen(BS.knotenSetzen(bildVon(hol(DID)), tnId(el), { name: el.value.trim() }));
A.bsbTnAbschnitt = el => bildSetzen(BS.knotenSetzen(bildVon(hol(DID)), tnId(el), { abschnitt: el.value.trim() }));
A.bsbTnKabel = el => { const b = bildVon(hol(DID)), id = tnId(el), k = b.kanten.find(x => x.ring && x.nach === id && !x.rueck); if (k) bildSetzen(BS.kanteSetzen(b, k.id, { kabel: el.value })); };
A.bsbTnSchieb = el => { const id = tnId(el); TN_ZEIG = id; bildSetzen(BS.ringSchieben(bildVon(hol(DID)), id, +el.dataset.d)); };
A.bsbTnPort = async el => { const id = tnId(el);
  const x = await dialog('Ein- oder Ausgang hinzufügen', `<div class="raster">${felder([['art', 'Art', 'wahl', { werte: [['ein', 'Eingang (Pfeil zum Gerät)'], ['aus', 'Ausgang (Pfeil vom Gerät)']], pflicht: true }], ['text', 'Text am Pfeil', 'text', { max: 60, pflicht: true }]], { art: 'ein' }, 'tp-')}</div>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (!x) return; const b = bildVon(hol(DID)), k = b.knoten.find(q => q.id === id); if (k) bildSetzen(BS.portsSetzen(b, id, [...(k.ports || []), { art: x.art, text: x.text }].slice(0, 12))); };
A.bsbTnPortWeg = el => { const id = tnId(el), b = bildVon(hol(DID)), k = b.knoten.find(q => q.id === id); if (k) bildSetzen(BS.portsSetzen(b, id, (k.ports || []).filter((_, i) => i !== +el.dataset.i))); };
/** Hinweis beim Entfernen eines Teilnehmers: Die Leitung wird wieder verbunden */
const bleibt = id => (bildVon(hol(DID)).ringe || []).find(r => r.teilnehmer.includes(id))?.offen ? 'Die Leitung bleibt verbunden.' : 'Der Ring bleibt geschlossen.';
A.bsbTnWeg = async el => { const id = tnId(el); if (await frage('Teilnehmer entfernen', 'Diesen Teilnehmer aus dem Bild entfernen? ' + bleibt(id), 'Entfernen')) { if (TN_ZEIG === id) TN_ZEIG = ''; bildSetzen(BS.knotenWeg(bildVon(hol(DID)), id)); } };
if (typeof document !== 'undefined') document.addEventListener('click', e => { const z = e.target.closest?.('.bsb-tnliste tr[data-tn]'); if (!z || e.target.closest('input,select,button,a')) return;
  TN_ZEIG = TN_ZEIG === z.dataset.tn ? '' : z.dataset.tn; hervorheben(); if (TN_ZEIG) $(`#bsb-svg .geraet[data-id="${CSS.escape(TN_ZEIG)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
// Liste 13.12.2026: Bild durch Ziehen verschieben (Maus; am Handy rollt der Finger von selbst). Wer zieht, löst danach keinen Klick auf Kabel oder Gerät aus.
// P5.3: Ziehen auf einem Gerät verschiebt das Gerät – mit der Maus sofort, mit dem Finger erst nach langem Druck (400 ms; ein kurzes Wischen rollt
// weiter). Während des Ziehens steht ein Schatten am Rasterpunkt; gespeichert wird beim Loslassen. Weniger als 6 px ist ein Klick (Dialog).
const LANGER_DRUCK = 400, KLICK_PX = 6;
const blattVonEl = el => +(el.closest('.bsbblatt')?.dataset.blatt || 1) - 1;
/** Bildschirmpunkt → Blattkoordinaten des SVG */
const blattPunkt = (sv, x, y) => { const p = sv.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(sv.getScreenCTM().inverse()); };
function schatten(sv, q, o) {
  let r = sv.querySelector('.bsb-schatten'); if (!r) { r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'bsb-schatten'); sv.append(r); }
  for (const [a, v] of [['x', q.x], ['y', q.y], ['width', o.b], ['height', o.h]]) r.setAttribute(a, v);
}
const schattenWeg = () => { for (const r of $$('#bsb-svg .bsb-schatten')) r.remove(); };
/** Ablegen eines gezogenen bzw. mit den Tasten verschobenen Geräts (ziel: { blatt, x, y } in Blattkoordinaten, obere linke Ecke). Heute immer eine
 *  feste Position auf dem Blatt, auf dem das Gerät steht (das Blatt wechselt nur über „Auf Blatt …“). D5: beim Ziehen (nicht mit den Pfeiltasten)
 *  gilt: Ablegen auf der Gerätereihe = Reihenfolge (BS.reiheSetzen), Ablegen auf freier Fläche = feste Position. */
function geraetAblegen(id, ziel, { gezogen = false } = {}) {
  const b = bildVon(hol(DID)), kn = b.knoten.find(k => k.id === id), alt = kn?.pos, di = ORTE.findIndex(o => o && o[id]);
  if (gezogen && !kn?.ring) {   // D5: auf der Gerätereihe abgelegt → Reihenfolge (und wieder automatisch), sonst feste Position
    const r = BS.ablageZiel(b, ORTE[ziel.blatt] || {}, id, ziel.x, ziel.y);
    if (r.art === 'reihe') {
      FOKUS = { did: DID, id }; const nb = BS.reiheSetzen(b, id, r.index);
      if (alt) { const f = BS.posFelder(b, BS.posWeg(b, id)); if (Object.keys(f).length) speichere('dokument', DID, f); }   // feste Position (bpos_<id>) entfällt
      if (JSON.stringify(nb.kanten) !== JSON.stringify(b.kanten) || alt) bildSetzen(nb); else UI.neuZeichnen();
      return;
    }
  }
  if (kn?.ring && di >= 0) ziel = { ...ziel, blatt: di };      // Ringteilnehmer: immer das Blatt, auf dem sie gezeichnet sind (pos.blatt ist für sie nicht maßgeblich)
  const neu = BS.posSetzen(b, id, ziel, { blattWechsel: true }), p = neu.knoten.find(k => k.id === id)?.pos;
  FOKUS = { did: DID, id }; if (p && JSON.stringify(p) !== JSON.stringify(alt)) posSpeichern(neu); else $(`#bsb-svg .geraet[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
/** K4.3: nur g liegt in der Tab-Reihenfolge (tabindex 0), alle anderen Geräte -1 */
function rovingSetzen(g) { for (const x of $$('#bsb-svg .geraet[tabindex]')) x.setAttribute('tabindex', x === g ? '0' : '-1'); }
/** Tastatur am gewählten Gerät: Pfeil ± 1 Rasterfeld, Umschalt + Pfeil ± 5, Strg/Alt + Pfeil = nächstes Gerät, Pos1 = wieder automatisch, Enter/Leertaste = Menü */
function geraetTaste(e) {
  const g0 = e.target.closest?.('.geraet[tabindex]'), RW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (g0 && RW && (e.ctrlKey || e.altKey) && !e.metaKey && !e.shiftKey && !document.querySelector('dialog[open]')) {   // K4.3: Strg/Alt + Pfeil wechselt das Gerät
    e.preventDefault(); e.stopPropagation();
    const mitte = g => { const r = g.getBoundingClientRect(); return { id: g.dataset.id, x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const GL = $$('#bsb-svg .geraet[tabindex]'), id = BS.naechstesGeraet(mitte(g0), GL.map(mitte), RW), z = id && GL.find(g => g.dataset.id === id);
    if (z) { rovingSetzen(z); z.focus(); z.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    return;
  }
  const g = g0; if (!g || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
  const id = g.dataset.id, bi = blattVonEl(g), k = e.key, R = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); geraetDialog(id); return; }
  if (k === 'Home') { e.preventDefault(); e.stopPropagation(); if (bildVon(hol(DID)).knoten.find(x => x.id === id)?.pos) { FOKUS = { did: DID, id }; posSpeichern(BS.posWeg(bildVon(hol(DID)), id)); } return; }
  if (!R) return;
  e.preventDefault(); e.stopPropagation();
  // Ausgang: die gespeicherte pos (bei Tastenwiederholung schon vor dem Neuzeichnen aktuell), sonst der gezeichnete Ort, zuerst auf das Raster gelegt
  const b = bildVon(hol(DID)), p = b.knoten.find(x => x.id === id)?.pos, o = p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : ORTE[bi]?.[id]; if (!o) return;
  const q = BS.posRaster(b, id, { blatt: bi, x: o.x, y: o.y }, { blattWechsel: true }), w = BS.RASTER * (e.shiftKey ? 5 : 1); if (!q) return;
  geraetAblegen(id, { blatt: q.blatt, x: q.x + R[0] * w, y: q.y + R[1] * w });
}
if (typeof document !== 'undefined') {
  let zieh = null, zug = null;
  const halteKlick = () => { const halt = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', halt, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', halt, true), 0); };
  const zugEnde = () => { const z = zug; zug = null; if (!z) return null; clearTimeout(z.uhr); z.g.classList.remove('wird-gezogen'); schattenWeg(); return z; };
  zugAb = zugEnde;
  const allesEnde = () => { zugEnde(); if (zieh) { zieh.fl.classList.remove('zieht'); zieh = null; } };   // Fenster verliert den Fokus: kein pointerup mehr zu erwarten
  if (typeof window !== 'undefined') window.addEventListener('blur', allesEnde);
  document.addEventListener('visibilitychange', () => { if (document.hidden) allesEnde(); });
  document.addEventListener('pointerdown', e => {
    if (e.button) return;
    if (zug) zugEnde();   // ein Zug ohne pointerup (Systemdialog, Alt + Tab) wird verworfen, nie mit dem neuen Druck fortgesetzt
    const g = ED && e.target.closest?.('#bsb-svg .geraet[tabindex]');
    if (g && !zug) {
      const sv = g.ownerSVGElement, bi = blattVonEl(g), id = g.dataset.id, o = ORTE[bi]?.[id];
      if (sv && o) {
        zug = { g, sv, bi, id, o, pid: e.pointerId, x: e.clientX, y: e.clientY, start: blattPunkt(sv, e.clientX, e.clientY), maus: e.pointerType === 'mouse', bereit: e.pointerType === 'mouse', aktiv: false, uhr: 0, ziel: null };
        if (!zug.maus) { const z = zug; z.uhr = setTimeout(() => { if (zug !== z) return; z.bereit = true; z.g.classList.add('wird-gezogen'); navigator.vibrate?.(15); }, LANGER_DRUCK); }   // Finger: erst nach langem Druck
        return;
      }
    }
    if (!g) FOKUS = null;   // daneben geklickt: kein Gerät mehr gewählt
    if (e.pointerType !== 'mouse') return; const fl = e.target.closest?.('#bsb-svg'); if (fl) zieh = { fl, x: e.clientX, y: e.clientY, l: fl.scrollLeft, t: fl.scrollTop, weit: false };
  });
  document.addEventListener('pointermove', e => {
    if (zug) {
      const z = zug; if (e.pointerId !== z.pid) return;
      if (z.maus && e.buttons === 0) { zugEnde(); return; }   // Maustaste außerhalb des Fensters losgelassen
      if (!z.sv.isConnected) {   // ein Abgleich hat die Blätter während des Zugs neu gezeichnet: am neuen Gerät weiterziehen
        const g2 = $(`#bsb-svg .bsbblatt[data-blatt="${z.bi + 1}"] .geraet[data-id="${CSS.escape(z.id)}"]`); if (!g2) { zugEnde(); return; }
        z.g = g2; z.sv = g2.ownerSVGElement; if (z.aktiv || (!z.maus && z.bereit)) g2.classList.add('wird-gezogen');
      }
      const weit = Math.hypot(e.clientX - z.x, e.clientY - z.y) >= KLICK_PX;
      if (!z.aktiv) { if (!weit) return; if (!z.bereit) { zugEnde(); return; } z.aktiv = true; z.g.classList.add('wird-gezogen'); }   // Finger vor 400 ms bewegt: rollen
      e.preventDefault();
      const p = blattPunkt(z.sv, e.clientX, e.clientY), q = BS.posRaster(bildVon(hol(DID)), z.id, { blatt: z.bi, x: z.o.x + p.x - z.start.x, y: z.o.y + p.y - z.start.y }, { blattWechsel: true });
      if (q) { z.ziel = q; schatten(z.sv, q, z.o); }
      return;
    }
    if (!zieh) return; if (e.buttons === 0 && e.pointerType === 'mouse') { zieh.fl.classList.remove('zieht'); zieh = null; return; }   // Maustaste außerhalb des Fensters losgelassen
    const dx = e.clientX - zieh.x, dy = e.clientY - zieh.y; if (!zieh.weit && Math.hypot(dx, dy) < KLICK_PX) return; zieh.weit = true; zieh.fl.classList.add('zieht'); zieh.fl.scrollLeft = zieh.l - dx; zieh.fl.scrollTop = zieh.t - dy; });
  document.addEventListener('pointerup', e => {
    if (zug) { if (e.pointerId !== zug.pid) return; const z = zugEnde(); if (z.aktiv || (!z.maus && z.bereit)) halteKlick(); if (z.aktiv && z.ziel) geraetAblegen(z.id, { blatt: z.ziel.blatt, x: z.ziel.x, y: z.ziel.y }, { gezogen: true }); return; }
    if (!zieh) return; const z = zieh; zieh = null; z.fl.classList.remove('zieht');
    if (z.weit) halteKlick(); });
  document.addEventListener('focusin', e => { const g = e.target.closest?.('#bsb-svg .geraet[tabindex]'); if (g) { FOKUS = { did: DID, id: g.dataset.id }; rovingSetzen(g); } else if (!e.target.closest?.('dialog')) FOKUS = null; });   // im Menü des Geräts bleibt es gewählt
  document.addEventListener('pointercancel', e => { if (zug && e.pointerId === zug.pid) zugEnde(); });   // der Browser rollt (kurzes Wischen)
  // Finger nach langem Druck: die Fläche rollt nicht mit, kein Kontextmenü und kein Markieren (user-select in app.css)
  document.addEventListener('touchmove', e => { if (zug?.bereit) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (ED && e.target.closest?.('#bsb-svg .geraet[tabindex]')) e.preventDefault(); });
}
/** Ausschnitt des Bildes merken bzw. wiederherstellen – für jedes Neuzeichnen der Dokumentansicht, auch im Hintergrund nach einem Abgleich (Liste 13.12.2026) */
export const ausschnitt = () => { const fl = $('#bsb-svg'); return fl ? { did: DID, top: fl.scrollTop, left: fl.scrollLeft } : null; };
export const ausschnittSetzen = m => { const fl = $('#bsb-svg'); if (fl && m && m.did === DID) { fl.scrollTop = m.top; fl.scrollLeft = m.left; } };
A.bsbKante = el => kanteDialog(el.dataset.id);
/** Ringdaten eines Blockschaltbilds: Inbetriebnahme des Dokuments, sonst Import an der Anlage, frühere Inbetriebnahme oder Meldegruppen */
function ringDatenVon(d) { const a = hol(d.anlage), p = d.pruefung ? hol(d.pruefung) : null; return a ? ringDaten(a, p, p ? entwurfMitBestand(p, a.gruppen) : null) : { T: [], text: '', grund: 'Anlage nicht gefunden' }; }
A.bsbLinien = async () => { const d = hol(DID); if (!d.pruefung) { location.hash = `#/anlage/${d.anlage}/technik/s%3Assaalinien`; return; } (await import('./ibnanlage.js')).reiterSetzen('sssaalinien'); location.hash = `#/ibn/${d.pruefung}/anlage`; };
A.bsbMeldergruppen = () => { const d = hol(DID); location.hash = `#/anlage/${d.anlage}/technik/gruppen`; };
/** Sprachalarmanlage: Lautsprecherlinien statt Ringe (Lautsprecherverzeichnis) */
const istSaa = d => hol(d?.anlage)?.typ === 'SAA';
A.bsbRingeNeu = async () => {
  const d = hol(DID), RD = ringDatenVon(d), T = RD.T;
  if (!T.length) { toast(RD.grund || 'Keine Ringdaten vorhanden.', 'fehler'); return; }
  const r = BS.ringeNeuEinlesen(bildVon(d), T, netzVon(d)), n = new Set(T.map(t => `${t.zentrale}|${t.ring}`)).size;
  const [was, ein, mehr, liste_] = istSaa(d) ? ['Linien', 'Linie', 'Linien', 'im Lautsprecherverzeichnis'] : ['Ringdaten', 'Ring', 'Ringen', 'in der Ringliste'];
  if (!await frage(`${was} neu einlesen`, [['geht', 'Wird eingelesen', `${T.length} Teilnehmer in ${n} ${n === 1 ? ein : mehr}, Reihenfolge wie ${liste_}`, was === 'Linien' ? '' : RD.text], r.neu && ['plus', 'Kommt dazu', `${r.neu} Teilnehmer`], r.weg && ['weg', 'Fällt weg', `${r.weg} Teilnehmer`], !r.neu && !r.weg && ['bleibt', 'Bleibt gleich', 'Alle Teilnehmer, keiner neu oder entfallen'], ['bleibt', 'Bleibt gleich', 'Symbole, Bezeichnungen, Abschnitte, Ein- und Ausgänge, Kabelangaben']], 'Übernehmen')) return;
  bildSetzen(r.bild); toast(`${was} übernommen: ${r.neu} neu, ${r.weg} entfallen.`);
};
A.bsbRingliste = async () => { const d = hol(DID); if (!d.pruefung) return; (await import('./ibnanlage.js')).reiterSetzen('ringe'); location.hash = `#/ibn/${d.pruefung}/anlage`; };
/** K2.2: Nur Positionen geändert → nur die Felder bpos_<id> speichern (Abgleich je Gerät); die gezeichneten Blöcke folgen gesammelt 300 ms nach der
 *  letzten Änderung (gehaltene Pfeiltaste: ein Speichern der Blätter statt eines je Druck). Die Anzeige folgt sofort (bildVon liest die Felder). */
let BLOECKE_UHR = null;
const blockeNeu = did => { const d = hol(did); if (d) speichere('dokument', did, { bloecke: [...bsbBloecke(bildVon(d), d), ...eigeneBloecke(d)] }); };
const posSpeichern = neu => {
  const d = hol(DID), f = BS.posFelder(bildVon(d), neu); if (!Object.keys(f).length) return;
  const fl = $('#bsb-svg'); if (fl) ROLL = { did: DID, top: fl.scrollTop, left: fl.scrollLeft };
  speichere('dokument', DID, f); UI.neuZeichnen();
  const did = DID; clearTimeout(BLOECKE_UHR); BLOECKE_UHR = setTimeout(() => blockeNeu(did), 300);
};
const bildSetzen = bild => { const d = hol(DID), fl = $('#bsb-svg'); if (fl) ROLL = { did: DID, top: fl.scrollTop, left: fl.scrollLeft }; speichere('dokument', DID, { bild, bloecke: [...bsbBloecke(bild, d), ...eigeneBloecke(d)] }); UI.neuZeichnen(); };
/** Von Hand ergänzte Blöcke des Dokuments (Text, Tabelle, Unterschrift …) bleiben hinter den Blättern erhalten; die früher erzeugte Kopfdaten-Tabelle am Anfang entfällt */
const eigeneBloecke = d => (d.bloecke || []).filter((b, i) => b && b.art !== 'svg' && !(i === 0 && b.art === 'kopfdaten'));
/** Kleinster Zoom: ganze Breite des Blatts (8 px Rand je Seite), höchstens 100 % */
const zoomMin = fl => fl.clientWidth ? Math.min(1, Math.floor((fl.clientWidth - 16) / BLATT_MIN * 100) / 100) : 1;
/** Zoom ohne Neuzeichnen, auch im gesperrten Dokument: zwei Finger, Strg + Rad, Knöpfe. Das Ziehen mit der Maus steht oben (Geräte lassen sich dort verschieben). */
function zoomBinden(fl) {
  const L = $$('.bsbblatt', fl);
  ZF = zoomFlaeche({ fl, z: ZOOMB, max: 6, maus: () => false, zweiFinger: () => zugAb(), min: () => zoomMin(fl),
    groesse: z => { for (const b of L) { b.style.width = z * 100 + '%'; b.style.minWidth = Math.round(BLATT_MIN * z) + 'px'; } },
    inhalt: () => { const a = L[0].getBoundingClientRect(), b = L.at(-1).getBoundingClientRect(); return { left: a.left, top: a.top, width: a.width, height: b.bottom - a.top }; },
    nach: z => { ZOOMB = z; zoomStand(fl); } });
  zoomStand(fl); let m = zoomMin(fl);
  new ResizeObserver(() => { const n = zoomMin(fl), ganz = Math.abs(ZOOMB - m) < 0.005; if (!fl.clientWidth || n === m) return; m = n; if (ganz) ZF.setze(n); else ZF.neu(); }).observe(fl);   // Handy gedreht: Eingepasstes bleibt eingepasst
}
function zoomStand(fl) {
  const m = zoomMin(fl); $('#bsb-zoomwert').textContent = Math.round(ZOOMB * 100) + ' %';
  for (const [d, aus] of [['-1', ZOOMB <= m + 0.005], ['0', Math.abs(ZOOMB - m) < 0.005], ['1', ZOOMB > 5.99]]) $(`[data-a="bsbZoom"][data-d="${d}"]`).disabled = aus;
}
A.bsbZoom = el => ZF?.stufe(+el.dataset.d);
/** Kabeltypen zur Auswahl (Liste 13.12.2026): die pflegbare Liste aus den Einstellungen, dazu alles, was im Bild schon verwendet ist */
const kabelWerte = () => [...new Set([...(F.listen().kabel || BS.kabelListe()), ...((hol(DID) && bildVon(hol(DID)).kanten) || []).map(k => k.kabel).filter(Boolean)])];
const linieJetzt = BS.linieVon;
/** Menü eines Kabels: Typ, Kommentar, Linie, Farbe; im Ring wahlweise für alle Verbindungen; außerhalb weitere Kabel zwischen denselben Komponenten */
async function kanteDialog(id) {
  const d = hol(DID), k = bildVon(d).kanten.find(x => x.id === id); if (!k) return;
  const ring = k.ring && bildVon(d).ringe.find(r => r.id === k.ring), n = BS.kabelZahl(bildVon(d), id), enden = bildVon(d).knoten.filter(q => !q.ring).map(q => [q.id, nameVon(q)]), kn = i => { const x = bildVon(d).knoten.find(y => y.id === i); return x ? nameVon(x) : i; };
  // Liste vom 15.12.2026 (P1.5, E5): Kante Netzteil → Modul (Ringteilnehmer) – Kabel, Linie, Farbe, Kommentar; Enden stehen fest
  const netzModul = !ring && bildVon(d).knoten.some(q => q.id === k.von && q.netzAn === k.nach), fest = !!ring || netzModul;
  const pruefen = dl => { const v = lesen(dl); if (!fest) { pflicht(dl); if (v.von !== k.von || v.nach !== k.nach) BS.kabelFuehren(bildVon(d), id, v.von, v.nach); } return v; };
  const x = await dialog(ring ? `Ringleitung ${ring.nr != null ? `${BS.ringWort(ring)} ${ring.nr}` : ring.name || ''}` : netzModul ? `Kabel Netzteil ${kn(k.von)} – Modul ${kn(k.nach)}` : `Kabel ${kn(k.von)} – ${kn(k.nach)}${n > 1 ? ` (eines von ${n})` : ''}`, `<div class="raster">${felder([['kabel', 'Kabeltyp', 'auswahl', { werte: kabelWerte() }],
    ['linie', 'Linie', 'wahl', { werte: Object.entries(BS.LINIEN) }], ['farbe', 'Farbe', 'wahl', { werte: Object.entries(BS.FARBEN).map(([f, v]) => [f || 'schwarz', v[0]]) }], ['text', 'Kommentar', 'text', { max: 60 }],
    ...(ring ? [['ring', 'Kabeltyp, Linie und Farbe für alle Verbindungen ' + (ring.offen ? 'dieses Stichs' : 'dieses Rings') + ' übernehmen', 'check', { breit: true }]] : netzModul ? [] : [['von', 'Kabel von', 'wahl', { werte: enden, pflicht: true }], ['nach', 'Kabel nach', 'wahl', { werte: enden, pflicht: true }]])], { von: k.von, nach: k.nach, kabel: k.kabel || '', linie: linieJetzt(k), farbe: k.farbe || 'schwarz', text: k.text || '' }, 'bk-')}</div>
    <p class="knopfreihe"><button type="button" class="b klein" data-bk="e30">E30 (rot, durchgehend)</button><button type="button" class="b klein" data-bk="std">Standard (schwarz, ${ring ? 'gestrichelt' : 'durchgehend'})</button></p>`, {
    knoepfe: `${fest ? '' : `<button type="button" class="b" value="mehr" data-bk="mehr" title="Weiteres Kabel zwischen diesen beiden Komponenten; die Angaben oben werden vorher gespeichert">＋ weiteres Kabel</button>${BS.kabelEntfernbar(bildVon(d), id) ? '<button class="b gefahr" value="weniger">Kabel entfernen</button>' : ''}`}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: dl => pruefen(dl) }, dl => dl.addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (!b) return;
      if (b.dataset.bk === 'mehr') { try { dl._fertig({ ...pruefen(dl), _mehr: true }); } catch (f) { $('.fehler', dl).textContent = f.message || String(f); } return; }
      const v = b.dataset.bk === 'e30' ? { ...BS.E30 } : { kabel: ring ? BS.KABEL.ring : $('#bk-kabel', dl).value, farbe: 'schwarz', linie: ring ? 'gestrichelt' : 'durchgehend' };
      feldSetzen($('#bk-kabel', dl), v.kabel); $('#bk-linie', dl).value = v.linie; $('#bk-farbe', dl).value = v.farbe; }));
  if (x === 'weniger') { bildSetzen(BS.kabelWeg(bildVon(d), id)); return; }
  if (!x) return;
  const p = { kabel: x.kabel || '', linie: BS.LINIEN[x.linie] ? x.linie : linieJetzt(k), farbe: x.farbe === 'schwarz' || !BS.FARBEN[x.farbe] ? '' : x.farbe };
  const basis = x.ring && k.ring ? BS.ringKabelSetzen(bildVon(d), k.ring, p) : !fest && (x.von !== k.von || x.nach !== k.nach) ? BS.kabelFuehren(bildVon(d), id, x.von, x.nach) : bildVon(d);
  const neu = BS.kanteSetzen(basis, id, { ...p, text: x.text || '' });
  if (x._mehr) { bildSetzen(BS.kabelHinzu(neu, id)); toast('Angaben gespeichert, weiteres Kabel hinzugefügt – zum Bearbeiten antippen.'); return; }
  bildSetzen(neu);
}
/** Schriftfeld unten rechts (22.12.2026): alle Felder frei änderbar, gilt für alle Blätter des Dokuments; Kunde, Objekt und Auftrag selbst bleiben unberührt */
async function schriftDialog(feld = '') {
  const d = hol(DID), bild = bildVon(d), o = blattOpt(d), std = BS.schriftStandard(bild, o), w = { ...std, ...(bild.schrift || {}) }, N = Object.fromEntries(BS.SCHRIFTFELDER.map(x => [x[0], x]));
  const teil = (titel, F_) => `<fieldset class="feld breit"><legend>${esc(titel)}</legend><div class="raster">${felder(F_.map(k => [k, N[k][1], 'text', { max: Math.max(N[k][2], String(w[k]).length), breit: N[k][2] > 30 }]), w, 'sf-')}</div></fieldset>`;
  const r = await dialog('Schriftfeld', `${teil('Kunde und Objekt', ['kunde', 'objekt', 'kundenNr', 'auftragsNr'])}${teil('Bezeichnung', ['anlage', 'objektZeile', 'titel'])}${teil('Erstellt und geändert', ['datum', 'name', 'aendDatum', 'aendName', 'firma'])}
    <p class="mut klein">Gilt für alle Blätter dieses Dokuments. Die Daten von Kunde und Objekt ändern sich dadurch nicht.</p>`, { breit: true,
    knoepfe: `<button class="b" value="std" title="Alle Felder wieder aus Kunde, Objekt und Auftrag" ${bild.schrift ? '' : 'disabled'}>Zurücksetzen</button><button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: dl => lesen(dl) }, dl => { const f = feld && $('#sf-' + feld, dl); if (f) setTimeout(() => { f.focus(); f.select(); }, 0); });   // angetipptes Feld gleich markiert
  if (r === 'std') bildSetzen(BS.schriftSetzen(bildVon(hol(DID)), std, o)); else if (r) bildSetzen(BS.schriftSetzen(bildVon(hol(DID)), r, o));
}
A.bsbSchrift = () => schriftDialog();
/** Symbole zur Auswahl: bei Zentralen ohne Feuerwehrperipherie stehen Brandmelder und Feuerwehr am Ende */
const symboleFuer = bild => { const L = symbolListe(); if (mitFw(bild)) return L; const hinten = g => [P.BHE_GRUPPEN.melder, P.BHE_GRUPPEN.fw].includes(g.name); return [...L.filter(g => !hinten(g)), ...L.filter(hinten)]; };
const artWahl = () => Object.entries(ZA.ZARTEN).map(([k, x]) => [k, x.zentrale]);
/** Weitere Zentralen: noch nicht gezeichnete der Anlage und die der übrigen Anlagen am Objekt → [{ id, text, zart, name, nr }] */
export function andereZentralen(a, geraete = a?.geraeteliste || []) {
  if (!a) return [];
  const L = (x, eigen, G) => { const zart = ZA.zartVonTyp(x.typ), E = ZA.zentralenErfasst({ ...x, geraete: F.fwpAbleiten(G) });
    return E.map(z => ({ id: `${x.id}|${z.nr}`, zart, name: z.name, nr: eigen || E.length > 1 ? z.nr : '', eigen, text: `${ZA.zKurz({ zart, nr: eigen || E.length > 1 ? z.nr : '' })} – ${z.name}${eigen ? '' : ` (${x.bez || F.typName(x.typ)})`}` })); };
  return [...L(a, true, geraete).slice(1), ...(a.objekt ? liste('anlage', x => x.objekt === a.objekt && x.id !== a.id && !x.geloescht) : []).flatMap(x => L(x, false, x.geraeteliste || []))];
}
const zeilen = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
/** Menü eines Geräts: Symbol, Bezeichnung, Ein-/Ausgänge (Pfeil mit Kommentar); Gruppe (FIBS): Bestandteile */
async function geraetDialog(id) {
  const d = hol(DID), k = bildVon(d).knoten.find(x => x.id === id); if (!k) return;
  const gruppe = k.rolle === 'gruppe', vers = k.rolle === 'versorgung', P0 = k.ports || [];
  const F_ = gruppe ? [['name', 'Bezeichnung', 'text', { max: 40 }], ['teile', 'Bestandteile (je Zeile einer, z. B. FAT, FBF, Prüfmelder)', 'textlang', { zeilen: 4 }]]
    : vers ? [['name', 'Bezeichnung', 'text', { max: 60 }]]
    : [['symbol', 'Symbol', 'wahl', { gruppen: symboleFuer(bildVon(d)), symbolwahl: true }], ['name', k.rolle === 'melder' && k.ring ? 'Bezeichnung (nur im Tooltip; am Melder steht MG/Nr.)' : 'Bezeichnung', 'text', { max: 60 }],
      ...(k.ring ? [['abschnitt', 'Abschnitt beginnt hier (z. B. „1. Obergeschoss“) – neue Reihe mit Überschrift', 'text', { max: 40 }]] : []),
      ['ein', 'Eingänge – je Zeile ein Pfeil zum Gerät mit Kommentar', 'textlang', { zeilen: 3 }], ['aus', 'Ausgänge – je Zeile ein Pfeil vom Gerät mit Kommentar', 'textlang', { zeilen: 3 }]];
  const r = await dialog(`${gruppe ? 'Gruppe' : vers ? 'Versorgung' : 'Gerät'} ${nameVon(k)}`, `<div class="raster">${felder(F_, { symbol: k.symbol || '', name: k.name, abschnitt: k.abschnitt || '', teile: (k.teile || []).join('\n'), ein: P0.filter(p => p.art === 'ein').map(p => p.text).join('\n'), aus: P0.filter(p => p.art === 'aus').map(p => p.text).join('\n') }, 'bg-')}</div>`, {
    knoepfe: `<button class="b gefahr" value="weg">Entfernen</button>${gruppe ? '<button class="b" value="einzeln" title="FAT, FBF und Prüfmelder als einzelne Geräte darstellen">Einzeln darstellen</button>' : ''}${k.zart && !k.ring ? '<button class="b" value="gross" title="Als große Zentrale links zeichnen">Als große Zentrale</button>' : ''}${k.ring ? '<button class="b" value="frueher" title="Im Ring eine Stelle früher">◀ früher</button><button class="b" value="spaeter" title="Im Ring eine Stelle später">später ▶</button>' : '<button class="b" value="hoch" title="In der Reihenfolge nach oben">▲</button><button class="b" value="runter" title="In der Reihenfolge nach unten">▼</button>'}<button class="b" value="auto" title="Feste Position aufheben – das Gerät wird wieder automatisch gesetzt" ${k.pos ? '' : 'disabled'}>Automatisch setzen</button>${k.ring ? '' : '<button class="b" value="blatt" title="Gerät auf ein anderes Blatt „Allgemein“ legen">Auf Blatt …</button>'}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`, beiOk: dl => lesen(dl) });
  if (r === 'auto') { FOKUS = { did: DID, id }; posSpeichern(BS.posWeg(bildVon(hol(DID)), id)); return; }
  if (r === 'blatt') { aufBlatt(id); return; }
  if (r === 'gross') { FOKUS = null; bildSetzen(BS.blockAlsZentrale(bildVon(hol(DID)), id)); return; }
  if (r === 'einzeln') { bildSetzen(BS.gruppeAufloesen(bildVon(d), id)); return; }
  if (r === 'frueher' || r === 'spaeter') { bildSetzen(BS.ringSchieben(bildVon(d), id, r === 'frueher' ? -1 : 1)); return; }
  if (r === 'hoch' || r === 'runter') { bildSetzen(BS.knotenSchieben(bildVon(d), id, r === 'hoch' ? -1 : 1)); return; }
  if (r === 'weg') { if (await frage('Gerät entfernen', k.ring ? 'Dieses Gerät aus dem Bild entfernen? ' + bleibt(id) : 'Dieses Gerät mit seinen Kabeln aus dem Bild entfernen?', 'Entfernen')) bildSetzen(BS.knotenWeg(bildVon(d), id)); return; }
  if (!r) return;
  if (gruppe) { bildSetzen(BS.knotenSetzen(bildVon(d), id, { name: r.name || '', teile: zeilen(r.teile).slice(0, 8).map(t => t.slice(0, 20)) })); return; }
  if (vers) { bildSetzen(BS.knotenSetzen(bildVon(d), id, { name: r.name || '' })); return; }
  let bild = BS.portsSetzen(BS.knotenSetzen(BS.symbolTauschen(bildVon(d), id, r.symbol || ''), id, { name: r.name || '', ...(k.ring ? { abschnitt: String(r.abschnitt || '').trim() } : {}) }), id, [...zeilen(r.ein).map(text => ({ art: 'ein', text })), ...zeilen(r.aus).map(text => ({ art: 'aus', text }))].slice(0, 12));
  if (r.symbol && F.MELDERTYPEN.some(m => m[0] === r.symbol) && k.mg && k.nr && d.pruefung && r.symbol !== (k.symbol || k.typ) && await frage('Meldertyp im Entwurf', `Soll der Meldertyp von MG ${k.mg} / Melder ${k.nr} im Entwurf der Inbetriebnahme auch auf ${r.symbol} geändert werden?`, 'Mitändern', 'Nur das Symbol')) {
    const p = hol(d.pruefung), a = hol(p.anlage);
    let w = entwurfMitBestand(p, a.gruppen); const m = w.gruppen[String(k.mg)]?.melder[String(k.nr)];
    if (m) { if (m.status === 'bestand') w = holeInUmbau(w, [`${k.mg}/${k.nr}`]); w.gruppen[String(k.mg)].melder[String(k.nr)].art = r.symbol; speichere('pruefung', p.id, { ['eg_' + k.mg]: w.gruppen[String(k.mg)] }); toast(`Meldertyp im Entwurf geändert${m.status === 'bestand' ? ' (Melder in die Inbetriebnahme geholt)' : ''}.`); }
  }
  bildSetzen(bild);
}
/** „Auf Blatt …“ (P5.3): Gerät außerhalb der Ringe auf ein Blatt „Allgemein“ legen – an dieselbe Stelle wie bisher, fest; danach lässt es sich ziehen */
async function aufBlatt(id) {
  const d = hol(DID), b = bildVon(d), k = b.knoten.find(x => x.id === id); if (!k) return;
  const BL = BS.blaetter(b, blattOpt(d)), A = BL.map((x, i) => [i, x]).filter(([, x]) => x.art === 'allgemein'), jetzt = BL.findIndex(x => x.orte?.[id]);
  if (!A.length) return; const o = (jetzt >= 0 && BL[jetzt].orte[id]) || k.pos || { x: 0, y: 0 };
  const x = await dialog(`Auf Blatt … – ${nameVon(k)}`, `<div class="raster">${felder([['blatt', 'Blatt', 'wahl', { werte: A.map(([i, y]) => [String(i), `Blatt ${i + 1}: ${y.titel}`]), pflicht: true }]], { blatt: String(jetzt >= 0 ? jetzt : A[0][0]) }, 'bb-')}</div>
    <p class="mut klein">Das Gerät steht dann fest an dieser Stelle und lässt sich dort ziehen. Zurück mit „Automatisch setzen“.</p>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (x) geraetAblegen(id, { blatt: +x.blatt, x: o.x, y: o.y });
}
/** „Alle automatisch“: feste Positionen des aktuellen Blatts (das am meisten sichtbare) nach Rückfrage aufheben */
const aktuellesBlatt = () => { const fl = $('#bsb-svg'); if (!fl) return 0; const r = fl.getBoundingClientRect(); let best = 0, max = -1;
  for (const b of $$('.bsbblatt', fl)) { const q = b.getBoundingClientRect(), f = Math.max(0, Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top)) * Math.max(0, Math.min(q.right, r.right) - Math.max(q.left, r.left)); if (f > max) { max = f; best = +b.dataset.blatt - 1; } }
  return best; };
A.bsbAlleAuto = async () => {
  const bild = bildVon(hol(DID)), bi = aktuellesBlatt(), da = new Set(Object.keys(ORTE[bi] || {})), fest = bild.knoten.filter(k => k.pos && (k.ring ? da.has(k.id) : k.pos.blatt === bi || da.has(k.id)));
  if (!fest.length) { toast(`Auf Blatt ${bi + 1} ist kein Gerät frei verschoben.`); return; }
  if (!await frage('Alle automatisch', [['anders', 'Wird neu gesetzt', mehrzahl(fest.length, 'frei verschobenes Gerät', 'frei verschobene Geräte'), `auf Blatt ${bi + 1}, wieder automatisch angeordnet`]], 'Automatisch setzen')) return;
  const b = BS.posAlleWeg(bild, -1); for (const k of b.knoten) if (k.pos && (da.has(k.id) || (!k.ring && k.pos.blatt === bi))) delete k.pos;   // auch feste Geräte, deren Blatt es nicht (mehr) gibt und die hier stehen
  posSpeichern(b);
};
/** Menü der Zentrale: Art, Bezeichnung, Nummer („BMZ n“), Zusatz, Ein-/Ausgänge direkt an der Zentrale; entfernen, wenn nichts daran hängt */
async function zentraleDialog(id) {
  const d = hol(DID), k = bildVon(d).knoten.find(x => x.id === id); if (!k) return; const P0 = k.ports || [];
  const r = await dialog(`Zentrale ${nameVon(k)}`, `<div class="raster">${felder([['zart', 'Art der Zentrale', 'wahl', { werte: artWahl(), pflicht: true }], ['name', 'Bezeichnung (Hersteller, Modell)', 'text', { max: 60 }], ['nr', 'Nummer der Zentrale', 'text', { max: 6 }], ['zusatz', 'Zusatz (z. B. im Brandschutzgehäuse)', 'text', { max: 50 }],
    ['ein', 'Eingänge der Zentrale – je Zeile ein Pfeil mit Kommentar', 'textlang', { zeilen: 3 }], ['aus', 'Ausgänge der Zentrale – je Zeile ein Pfeil mit Kommentar', 'textlang', { zeilen: 3 }]],
    { zart: ZA.zartId(k), name: k.name, nr: k.nr ?? '', zusatz: k.zusatz || '', ein: P0.filter(p => p.art === 'ein').map(p => p.text).join('\n'), aus: P0.filter(p => p.art === 'aus').map(p => p.text).join('\n') }, 'bzt-')}</div>`, {
    knoepfe: `${BS.zentraleEntfernbar(bildVon(d), id) ? '<button class="b gefahr" value="weg">Zentrale entfernen</button>' : ''}${BS.zentraleBlockMoeglich(bildVon(d), id) ? '<button class="b" value="klein" title="Als kleiner Block rechts zeichnen">Als kleiner Block</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`, beiOk: dl => { pflicht(dl); return lesen(dl); } }, dl => artFolgt(dl, 'bzt-'));
  if (r === 'weg') { bildSetzen(BS.knotenWeg(bildVon(d), id)); return; }
  if (r === 'klein') { bildSetzen(BS.zentraleAlsBlock(bildVon(hol(DID)), id)); return; }
  if (r) bildSetzen(BS.portsSetzen(BS.knotenSetzen(bildVon(d), id, { zart: r.zart, name: r.name || '', nr: String(r.nr || '').trim(), zusatz: r.zusatz || '' }), id, [...zeilen(r.ein).map(text => ({ art: 'ein', text })), ...zeilen(r.aus).map(text => ({ art: 'aus', text }))].slice(0, 16)));
}
/** Menü eines Rings: Zentrale (aus dem Import vorbelegt, von Hand änderbar) und Nummer */
async function ringDialog(rid) {
  const d = hol(DID), bild = bildVon(d), r = bild.ringe.find(x => x.id === rid); if (!r) return;
  const Z = bild.knoten.filter(k => k.rolle === 'zentrale').map(k => [k.id, nameVon(k)]);
  const x = await dialog(`${BS.ringWort(r)} ${r.nr ?? ''}`, `<div class="raster">${felder([['zentrale', 'liegt an Zentrale', 'wahl', { werte: Z, pflicht: true }], ['nr', r.offen ? 'Nummer des Stichs' : 'Nummer des Rings', 'text', { max: 12, pflicht: true }]], { zentrale: BS.zentraleVon(bild, rid), nr: r.nr ?? String(rid).split('|')[1] ?? '' }, 'br-')}</div>
    <p class="mut klein">Die Zuordnung kommt aus dem Melderimport und lässt sich hier ändern. Fehlt die Zentrale, zuerst „＋ Zentrale“ anlegen.</p>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (x) bildSetzen(BS.ringSetzen(BS.ringZentraleSetzen(bild, rid, x.zentrale), rid, { nr: x.nr }));
}
/** Art gewechselt: Steht im Namen noch der Name einer Art, zieht er mit; Eigenes bleibt */
const artFolgt = (dl, pr, danach = null) => $('#' + pr + 'zart', dl).addEventListener('change', e => { const n = $('#' + pr + 'name', dl), A = ZA.ZARTEN[e.target.value];
  if (A && (!n.value.trim() || Object.values(ZA.ZARTEN).some(x => x.zentrale === n.value.trim()))) n.value = A.zentrale; danach?.(e.target.value); });
/** „＋ Zentrale“ (22.12.2026): Art wählbar, aus dem Objekt übernehmen oder frei; groß links oder als kleiner Block rechts */
A.bsbZentrale = async () => {
  const d = hol(DID), bild = bildVon(d), a = hol(d.anlage), Z = bild.knoten.filter(k => k.rolle === 'zentrale'), nurRinge = bild.teil === 'ringe', zart0 = Z.length ? ZA.zartId(Z[0]) : ZA.zartVonTyp(a?.typ);
  const p = d.pruefung ? hol(d.pruefung) : null, G = p && a ? (await import('./ibnanlage.js')).listeEntwurf(p, 'geraeteliste', a) : a?.geraeteliste || [];
  const da = new Set(bild.knoten.filter(k => k.rolle === 'zentrale' || k.zart).map(k => `${ZA.zartId(k)}|${k.name}|${k.nr ?? ''}`)), Q = andereZentralen(a, G).filter(z => !da.has(`${z.zart}|${z.name}|${z.nr}`));
  const naechste = zart => { const n = Z.filter(k => ZA.zartId(k) === zart).length; return n ? String(n + 1) : ''; };
  const x = await dialog('Zentrale hinzufügen', `<div class="raster">${felder([...(Q.length ? [['quelle', 'Aus dem Objekt übernehmen', 'wahl', { werte: [['neu', 'nein, selbst eingeben'], ...Q.map(z => [z.id, z.text])], pflicht: true, breit: true }]] : []),
    ['zart', 'Art der Zentrale', 'wahl', { werte: artWahl(), pflicht: true }], ...(nurRinge ? [] : [['als', 'Darstellung', 'wahl', { werte: [['gross', 'große Zentrale links'], ['klein', 'kleiner Block rechts']], pflicht: true }]]),
    ['name', 'Bezeichnung (Hersteller, Modell)', 'text', { max: 60 }], ['nr', 'Nummer der Zentrale', 'text', { max: 6 }], ...(nurRinge ? [] : [['an', 'angeschlossen an', 'wahl', { werte: anWahl(d) }], ['kabel', 'Kabeltyp', 'auswahl', { werte: kabelWerte() }]])],
    { quelle: 'neu', zart: zart0, als: 'gross', name: (Z[0] || {}).name || ZA.ZARTEN[zart0].zentrale, nr: naechste(zart0), an: ersteZentrale(d) }, 'bzn-')}</div>`, { okText: 'Hinzufügen', beiOk: dl => { pflicht(dl); return lesen(dl); } }, dl => {
    const zeig = () => { for (const f of ['an', 'kabel']) { const l = $('#bzn-' + f, dl)?.closest('.feld'); if (l) l.hidden = $('#bzn-als', dl).value !== 'klein'; } }; zeig();   // Anschluss nur beim kleinen Block
    $('#bzn-als', dl)?.addEventListener('change', zeig);
    artFolgt(dl, 'bzn-', zart => { const n = $('#bzn-name', dl); if (zart !== zart0 && n.value === (Z[0] || {}).name) n.value = ZA.ZARTEN[zart].zentrale; $('#bzn-nr', dl).value = naechste(zart); });
    $('#bzn-quelle', dl)?.addEventListener('change', e => { const z = Q.find(q => q.id === e.target.value); if (!z) return; $('#bzn-zart', dl).value = z.zart; $('#bzn-name', dl).value = z.name; $('#bzn-nr', dl).value = z.nr; });
  });
  if (!x) return;
  const z = { zart: x.zart, name: x.name, nr: x.nr || null, an: x.an, kabel: x.kabel }, b = bildVon(hol(DID));
  bildSetzen(x.als === 'klein' ? BS.zentraleBlockHinzu(b, z) : BS.zentraleHinzu(b, z)); toast(x.als === 'klein' ? 'Zentrale als kleiner Block hinzugefügt.' : 'Zentrale hinzugefügt – Verbindungen mit „＋ Kabel“, Ringe über den Ringnamen zuordnen.');
};
A.bsbFibs = () => bildSetzen(BS.gruppeBilden(bildVon(hol(DID))));
const anWahl = d => bildVon(d).knoten.filter(k => !k.ring && k.rolle !== 'versorgung').map(k => [k.id, nameVon(k)]);
const ersteZentrale = d => (bildVon(d).knoten.find(k => k.rolle === 'zentrale') || {}).id || 'BMZ';
A.bsbModul = async () => {
  const d = hol(DID);
  const x = await dialog('Modul aufnehmen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 40 }], ['typ', 'Typ', 'text', { max: 30 }], ['an', 'angeschlossen an', 'wahl', { werte: anWahl(d) }], ['ein', 'Eingänge (je Zeile einer)', 'textlang', { zeilen: 3 }], ['aus', 'Ausgänge (je Zeile einer)', 'textlang', { zeilen: 3 }]], { an: ersteZentrale(d) }, 'bm-')}</div>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (x) bildSetzen(BS.modulHinzu(bildVon(hol(DID)), { name: x.name, typ: x.typ, an: x.an, eingaenge: zeilen(x.ein), ausgaenge: zeilen(x.aus) }));
};
A.bsbGeraet = async () => {
  const d = hol(DID);
  const x = await dialog('Gerät aufnehmen', `<div class="raster">${felder([['name', 'Bezeichnung', 'text', { pflicht: true, max: 40 }], ['symbol', 'Symbol (z. B. ABF – Abgesetztes Bedienfeld)', 'wahl', { gruppen: symboleFuer(bildVon(d)), symbolwahl: true }], ['typ', 'Typ (Kürzel im Kasten, wenn kein Symbol gewählt ist)', 'text', { max: 30 }], ['an', 'angeschlossen an', 'wahl', { werte: anWahl(d) }], ['kabel', 'Kabeltyp', 'auswahl', { werte: kabelWerte() }]], { an: ersteZentrale(d) }, 'bz-')}</div>`, { beiOk: dl => { pflicht(dl); return lesen(dl); } });
  if (x) bildSetzen(BS.geraetHinzu(bildVon(hol(DID)), { ...x, rolle: 'standard' }));
};
/** Lastenheft 16.12.2026 (D5): mehrere Geräte auf einmal – je Zeile Art (Symbol), Typ, Anzahl, Name; „Anzahl n“ legt n Geräte mit fortlaufendem Namen an */
const geraeteZeile = (SG = symboleFuer(bildVon(hol(DID)))) => `<tr class="bg-zeile"><td><select class="bg-art" aria-label="Art"><option value="">–</option>${SG.map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></td>
  <td><input class="bg-typ" maxlength="30" aria-label="Typ"></td><td><input class="bg-anz kurz" inputmode="numeric" value="1" aria-label="Anzahl"></td><td><input class="bg-name" maxlength="40" aria-label="Name"></td><td><button type="button" class="b mini" data-a="bsbGeraeteZeile" aria-label="Zeile dazu">＋</button></td></tr>`;
A.bsbGeraeteZeile = el => { el.closest('tbody').insertAdjacentHTML('beforeend', geraeteZeile()); el.closest('tbody').lastElementChild.querySelector('select')?.focus(); };
A.bsbGeraete = async () => {
  const d = hol(DID);
  const x = await dialog('Geräte aufnehmen', `<table class="liste" id="bg-tabelle"><thead><tr><th>Art</th><th>Typ</th><th>Anzahl</th><th>Name</th><th></th></tr></thead><tbody>${geraeteZeile()}</tbody></table>
    <div class="raster">${felder([['an', 'angeschlossen an', 'wahl', { werte: anWahl(d) }]], { an: ersteZentrale(d) }, 'bg-')}</div>`, { breit: true, okText: 'Aufnehmen',
    beiOk: dl => { const G = BS.geraeteMehrfach($$('.bg-zeile', dl).map(z => ({ art: $('.bg-art', z).value, typ: $('.bg-typ', z).value, anzahl: $('.bg-anz', z).value, name: $('.bg-name', z).value })));
      if (!G.length) throw new Error('Bitte mindestens eine Zeile mit Name oder Typ ausfüllen.'); return { G, an: lesen(dl).an }; } });
  if (x) { bildSetzen(BS.geraeteHinzu(bildVon(hol(DID)), x.G, x.an)); toast(`${x.G.length === 1 ? '1 Gerät' : x.G.length + ' Geräte'} aufgenommen.`); }
};
/** Neues Kabel zwischen zwei Komponenten außerhalb der Ringe (z. B. zusätzliches Bedienteil, Querverbindung) */
A.bsbKabel = async () => {
  const d = hol(DID), enden = bildVon(d).knoten.filter(q => !q.ring).map(q => [q.id, nameVon(q)]);
  const x = await dialog('Kabel legen', `<div class="raster">${felder([['von', 'Kabel von', 'wahl', { werte: enden, pflicht: true }], ['nach', 'Kabel nach', 'wahl', { werte: enden, pflicht: true }], ['kabel', 'Kabeltyp', 'auswahl', { werte: kabelWerte() }], ['text', 'Kommentar', 'text', { max: 60 }]], { von: ersteZentrale(d) }, 'bn2-')}</div>`, {
    okText: 'Legen', beiOk: dl => { pflicht(dl); const v = lesen(dl); BS.kabelNeu(bildVon(d), v); return v; } });
  if (x) bildSetzen(BS.kabelNeu(bildVon(hol(DID)), x));
};
/** Schalter für nicht näher bestimmte Anschlüsse der ersten Zentrale: an = gezeichnet */
const OPTIONEN = {
  uv: { id: 'NETZ', knopf: 'Zuleitung 230 V', name: 'Unterverteilung', kabel: BS.KABEL.netz230, text: 'Zuleitung 230 V', her: true },
  cat7: { id: 'NETZWERK', knopf: 'Cat. 7 / Netzwerk', name: 'Netzwerk', kabel: BS.KABEL.cat7, text: 'Netzwerkleitung' },
  pa: { id: 'PA', knopf: 'Potentialausgleich', name: 'Potentialausgleich', kabel: BS.KABEL.pa, text: 'Potentialausgleich' }
};
A.bsbOption = el => {
  const d = hol(DID), o = OPTIONEN[el.dataset.o]; if (!o) return;
  if (bildVon(d).knoten.some(k => k.id === o.id)) { bildSetzen(BS.knotenWeg(bildVon(d), o.id)); return; }
  const b = JSON.parse(JSON.stringify(bildVon(d))), z = ersteZentrale(d);
  b.knoten.push({ id: o.id, name: o.name, rolle: 'versorgung' });
  b.kanten.push({ id: 'k' + o.id, von: o.her ? o.id : z, nach: o.her ? z : o.id, kabel: o.kabel, text: o.text, linie: 'durchgehend', farbe: '', art: 'versorgung' });
  bildSetzen(b);
};
