// BMA Servicebuch – Reiter „Anlage“ der Inbetriebnahme (seit 1.7.0, Spec 1.3): Melder, Meldegruppen, Netzteile, Steuerungen, Bereiche,
// Gerätelisten und Geräte (mit Typ, bis 14.12.2026 „zusätzliche Komponenten“) werden als Entwurf in der IBN angelegt und gehen erst beim Abschluss in die Anlage über.
// Der Bestand der Anlage ist gesperrt; Bestandsmelder lassen sich in die IBN holen (Umbau/Versetzen) oder als getauscht kennzeichnen.
// Speicherung fein: je Meldegruppe ein Feld eg_<mg>, je Listeneintrag ein Feld el_<liste>_<id> (zwei Geräte überschreiben sich nicht).
import { A, UI, $, $$, esc, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, jetztIso, uid } from './kern.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as E from './entwurf.js';
import { GFELD, SFELD, NFELD, GLF, GLSP, glZelle, geraetSichtbar, geraetLesen, katName, feldArt, bereichGeraete, bereichFormular, bereichLesen, bereichZeilen, melderWahlHtml, melderWahlLesen, ringeVon } from './anlage.js';
import { ringlisteBlock } from './bsbeditor.js';
import { modulRef, modulAdresse } from './blockschaltbild.js';
import { steuerAusGeraet, istUeGeraet } from './geraete.js';
import { gruppenWahlHtml, gruppenWahlLesen } from './gruppenwahl.js';
import { reihe } from './bereiche.js';
import { zelleInhalt, raster } from './meldermatrix.js';
import * as MP from './melderpruefung.js';
import * as SG from './steuergruppen.js';

let PID = '';
const MOD = { reiter: '' };
/** Listen, die im Entwurf ergänzt werden können: [Schlüssel, Titel, Felder, Hauptfeld] */
export function entwurfListen(a) {
  const t = F.typInfo(a.typ), L = [];
  if (t.netz) L.push(['netz', 'Netzteile', NFELD(), 'ort']);
  if (t.steuer) L.push(['steuer', 'Steuergruppen', SFELD, 'gruppe']);
  L.push(['bereiche', 'Bereiche', [['name', 'Bezeichnung', 'text', { pflicht: true, max: 80 }], ['notiz', 'Notizen', 'textlang']], 'name']);
  for (const s of t.seiten || []) if (s.art === 'liste') { const fl = t.felder.filter(f => f.bereich === s.id); L.push(['s' + s.id, s.titel, fl.map(feldArt), (fl.find(f => f.haupt) || fl[0])?.id]); }
  L.push(['geraeteliste', 'Geräte', GLF, 'bez']);   // Liste vom 14.12.2026: Geräte mit Kategorie und Typ (vorher „Zusätzliche Komponenten“)
  return L;
}
const bestandVon = (a, liste) => liste.startsWith('s') && liste !== 'steuer' ? ((a.geraete || {})[liste.slice(1)] || []) : (a[liste] || []);
/** Einträge einer Liste: Bestand (gesperrt) plus Entwurfseinträge aus Feldern el_<liste>_<id> */
export function listeEntwurf(p, liste, a = hol(p.anlage)) {
  const pre = `el_${liste}_`, neu = Object.entries(p || {}).filter(([k, v]) => k.startsWith(pre) && v && !v.weg).map(([, v]) => ({ ...v, entwurf: true }));
  // P2.3: Steuergruppe im Bestand, die „Übernehmen“ ergänzt hat (ez_steuer_<id>) – gesperrt, mit Ergänzung angezeigt („Bestand · ergänzt“)
  const ez = x => liste === 'steuer' && x?.id != null ? p?.[`ez_steuer_${x.id}`] : null;
  return [...bestandVon(a || {}, liste).map(x => ez(x) ? { ...SG.ergaenzungAnwenden(x, ez(x)), bestand: true, ergaenzt: true } : { ...x, bestand: true }), ...neu];
}
/** Entwurf der Prüfung; noch ohne Felder (z. B. IBN von vor 1.7.0) aus dem Bestand der Anlage */
export const entwurfVon = (p, a = hol(p.anlage)) => E.entwurfMitBestand(p, a?.gruppen);
const speichereGruppe = (w, mg, pid = PID) => speichere('pruefung', pid, E.gruppenFeld(w, mg));

export function ibnAnlageAnsicht(el, pid) {
  PID = pid; const p = hol(pid), a = hol(p.anlage), t = F.typInfo(a.typ), w = entwurfVon(p, a), M = E.melderDesEntwurfs(w);
  const z = { bestand: 0, neu: 0, umbau: 0, getauscht: 0, entfaellt: 0 }; for (const m of M) z[m.status]++;
  const G = Object.values(w.gruppen).sort((x, y) => x.mg - y.mg);
  const LI = entwurfListen(a), R = [...(t.melder ? [['mg', 'Meldegruppen und Melder'], ['ringe', 'Ringe']] : []), ...LI.map(x => [x[0], x[1]])];
  const akt = R.some(x => x[0] === MOD.reiter) ? MOD.reiter : R[0][0];
  el.innerHTML = `<h2>Anlage <small class="mut">Entwurf der Inbetriebnahme</small></h2>
    <p class="mut">Alles, was du hier anlegst, liegt im Entwurf dieser Inbetriebnahme und geht erst beim <b>Abschluss</b> in die Anlage über. Der Bestand ist gesperrt; er zählt bis zum Abschluss weiter in der Wartung.</p>
    <nav class="unterreiter" id="ia-reiter">${R.map(([k, n]) => `<a href="javascript:void 0" data-a="iaReiter" data-r="${esc(k)}" class="${k === akt ? 'aktiv' : ''}">${esc(n)}</a>`).join('')}</nav><div id="ia-inhalt"></div>`;
  const c = $('#ia-inhalt', el);
  if (akt === 'mg') { c.innerHTML = `<div class="titelzeile"><h3>Meldegruppen und Melder</h3><div class="knopfreihe"><button class="b primaer" data-a="iaGruppeNeu">＋ Neu im Entwurf</button><button class="b" data-a="iaImport">Melder importieren</button><button class="b" data-a="iaHolen">In Inbetriebnahme holen …</button></div></div>
    <div class="kennzahlen" id="ia-zahlen"><span><b>${z.bestand}</b> Bestand</span><span><b>${z.neu}</b> neu</span><span><b>${z.umbau}</b> in Umbau</span><span><b>${z.getauscht}</b> getauscht</span><span class="${z.entfaellt ? 'rot' : ''}"><b>${z.entfaellt}</b> entfällt</span></div>
    <p class="mut klein" id="ia-hinweis">Klick auf einen Bestandsmelder schaltet weiter: in Inbetriebnahme holen (in Umbau) → getauscht → zurück in den Bestand. Rechtsklick (am Handy: lange drücken) öffnet das Menü – auch an der Gruppe („⋯“).</p>
    <p class="legende"><span class="mz ent-bestand">1</span> Bestand (gesperrt) <span class="mz ent-neu">1</span> neu <span class="mz ent-umbau">1</span> in Umbau <span class="mz ent-getauscht">1</span> getauscht <span class="mz ent-entfaellt">1</span> entfällt</p>
    <div class="melder-matrix" id="ia-matrix">${G.map(g => `<div class="mzeile" data-mg="${g.mg}"><div class="mkopf"><b>MG ${g.mg}</b> ${g.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}<small>${esc(g.text || '')}</small>
      <button class="b mini" data-a="iaGruppeHolen" data-mg="${g.mg}" title="Alle Bestandsmelder dieser Gruppe in die Inbetriebnahme holen">holen</button><button class="b mini" data-a="iaMelderBearb" data-mg="${g.mg}" title="Melder bearbeiten" aria-label="Melder der Meldegruppe ${g.mg} bearbeiten">✎</button><button class="b mini" data-gm="${g.mg}" title="Ganze Gruppe: holen, getauscht, zurück in den Bestand" aria-label="Menü der Meldegruppe ${g.mg}">⋯</button>${g.bestand ? '' : `<button class="b mini gefahr" data-a="iaGruppeWeg" data-mg="${g.mg}">×</button>`}</div>
      <div class="mzellen">${Object.values(g.melder || {}).sort((x, y) => x.nr - y.nr).map(m => `<button class="mz ent-${m.status}" data-a="iaMelder" data-k="${g.mg}/${m.nr}" data-status="${m.status}" title="MG ${g.mg} / Melder ${m.nr} · ${esc(E.STATUS_TEXT[m.status])}${m.art || g.art ? ' · ' + esc(F.melderTypName(m.art || g.art)) : ''}${m.ort ? ' · ' + esc(m.ort) : ''}">${zelleInhalt(m.art || g.art, m.nr)}</button>`).join('')}</div></div>`).join('')}</div>
    ${G.length ? '' : '<p class="leer">Noch keine Meldegruppen – lege sie im Entwurf an oder importiere die Melderliste der Zentrale.</p>'}`;
    // Raster wie in den übrigen Melder-Matrizen (Liste 13.12.2026); rechts: Zahl der Melder, Primärleitung, Meldertyp
    raster(c, { melder: G.flatMap(g => Object.values(g.melder || {}).map(m => ({ mg: g.mg, nr: m.nr, key: `${g.mg}/${m.nr}`, art: m.art || g.art, ring: m.ring || g.ring, zustand: m.status, lage: m.lage || '' }))), rechts: [], ohneStand: true });
  } else if (akt === 'ringe') { ringlisteBlock(c, p); if (!c.firstChild) c.innerHTML = '<div class="titelzeile"><h3>Ringe</h3><button class="b" data-a="iaImport">Melder importieren</button></div><p class="leer">Noch keine Ringdaten. Sie kommen aus dem Melderimport der Zentrale (Ring und Adresse je Teilnehmer) und sind die Grundlage für das „Blockschaltbild Ringe“.</p>'; if (!LI.some(x => x[0] === 'steuer')) c.insertAdjacentHTML('afterbegin', vorschlagKarte(p, false)); }
  else if (akt === 'bereiche') {
    const L = listeEntwurf(p, 'bereiche', a);
    c.innerHTML = `<div class="titelzeile"><h3>Bereiche</h3><button class="b" data-a="iaListeNeu" data-l="bereiche">＋ Neu im Entwurf</button></div>
      <p class="mut klein">Bereiche lassen sich verschachteln (Gebäude › Geschoss › Raum); jedem Bereich kannst du Notizen, Meldegruppen und Geräte zuordnen.</p>
      ${L.length ? `<div class="tabelle-rahmen"><table class="liste eng k-bereiche" data-liste="bereiche"><thead><tr><th>Bereich</th>${t.melder ? '<th>Meldegruppen</th>' : ''}<th>Geräte</th><th>Notizen</th><th>Stand</th><th></th></tr></thead><tbody>${bereichZeilen(L, geraeteImEntwurf(p, a), t.melder, x => `<td>${x.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}</td><td class="aktionen">${x.bestand ? '' : `<button class="b mini" data-a="iaListeBearb" data-l="bereiche" data-id="${esc(x.id)}">Bearbeiten</button>`}<button class="b mini" data-a="iaListeNeu" data-l="bereiche" data-eltern="${esc(x.id)}" title="Unterbereich von „${esc(x.name)}“ anlegen">＋ Unterbereich</button></td>`)}</tbody></table></div>` : '<p class="leer">Noch keine Bereiche.</p>'}`;
  } else {
    const [k, titel, FL, haupt] = LI.find(x => x[0] === akt), L = listeEntwurf(p, k, a);
    c.innerHTML = `${k === 'steuer' ? vorschlagKarte(p, true) : ''}<div class="titelzeile"><h3>${esc(titel)}</h3><button class="b" data-a="iaListeNeu" data-l="${k}">＋ Neu im Entwurf</button></div>
      ${L.length && k === 'geraeteliste' ? `<div class="tabelle-rahmen"><table class="liste eng" data-liste="${k}"><thead><tr>${GLSP.map(f => `<th>${f[1]}</th>`).join('')}<th>Stand</th><th></th></tr></thead><tbody>${L.map(x => `<tr class="${x.bestand ? 'gesperrt' : ''}">${GLSP.map(([f]) => `<td>${glZelle(x, f)}</td>`).join('')}<td>${x.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}</td><td class="aktionen">${x.bestand ? '' : `<button class="b mini" data-a="iaListeBearb" data-l="${k}" data-id="${esc(x.id)}">Bearbeiten</button>`}</td></tr>`).join('')}</tbody></table></div>`   // Geräte: Spalten wie Anlagentechnik › Geräteaufstellung (Kategorie, Typ …)
      : L.length ? `<div class="tabelle-rahmen"><table class="liste eng" data-liste="${k}"><thead><tr><th>${esc((FL.find(f => f[0] === haupt) || FL[0])[1])}</th><th>Stand</th><th></th></tr></thead><tbody>${L.map(x => `<tr class="${x.bestand ? 'gesperrt' : ''}"><td>${esc(x[haupt] || x.bez || x.name || '–')}${x.modul ? ` <small class="mut">an Modul ${esc(modulAdresse(x.modul))}</small>` : ''}</td><td>${x.ergaenzt ? '<span class="marke blau" title="Bestand, durch den Import um Teilnehmer ergänzt – geht beim Abschluss in die Anlage">Bestand · ergänzt</span>' : x.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}</td><td class="aktionen">${x.bestand ? '' : `<button class="b mini" data-a="iaListeBearb" data-l="${k}" data-id="${esc(x.id)}">Bearbeiten</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="leer">Noch keine Einträge.</p>'}`;
  }
}
/** Geräte für die Zuordnung zu Bereichen: Bestand der Anlage plus Einträge im Entwurf */
const geraeteImEntwurf = (p, a) => bereichGeraete(a, Object.fromEntries(entwurfListen(a).filter(x => x[0] !== 'bereiche').map(x => [x[0], listeEntwurf(p, x[0], a).filter(e => e.entwurf)])));
/** Unterreiter von außen wählen (z. B. „Ringliste / Import …“ im Blockschaltbild Ringe) */
export const reiterSetzen = r => { MOD.reiter = r; };
A.iaReiter = el => { MOD.reiter = el.dataset.r; UI.neuZeichnen(); };
/** Stand im Entwurf setzen: 'umbau' (in Inbetriebnahme holen), 'getauscht', 'bestand' (zurück) – für Melder (keys) einer oder mehrerer Gruppen */
export function entwurfSetzen(pid, keys, st) {
  const w = entwurfVon(hol(pid)), n = st === 'umbau' ? E.holeInUmbau(w, keys) : st === 'getauscht' ? E.markiereGetauscht(w, keys, jetztIso()) : E.zurueckInBestand(w, keys);
  for (const mg of new Set(keys.map(k => +k.split('/')[0]))) speichereGruppe(n, mg, pid);
}
/** Melder einer Gruppe im Entwurf (Schlüssel) */
export const entwurfGruppenMelder = (pid, mg) => Object.values(entwurfVon(hol(pid)).gruppen[String(mg)]?.melder || {}).map(m => `${mg}/${m.nr}`);
A.iaMelder = el => {   // Antwort vom 13.12.2026: Klickfolge statt Vorauswahl – in Umbau → getauscht → zurück in den Bestand
  const k = el.dataset.k, st = el.dataset.status, neu = MP.naechsterEntwurf(st);
  if (!neu) { toast(st === 'neu' ? 'Neue Melder bearbeitest du über „Melder bearbeiten“.' : 'Diesen Melder über das Menü (Rechtsklick) in die Inbetriebnahme holen.'); return; }
  entwurfSetzen(PID, [k], neu); UI.neuZeichnen();
};
A.iaGruppeHolen = el => { const w = entwurfVon(hol(PID)), mg = +el.dataset.mg, g = w.gruppen[String(mg)]; speichereGruppe(E.holeInUmbau(w, Object.values(g.melder).map(m => `${mg}/${m.nr}`)), mg); UI.neuZeichnen(); };
A.iaHolen = async () => {   // Rückmeldung 13.12.2026: Gruppen antippen, Melder „alle“ oder „von – bis“ – keine Nummernlisten mehr
  const p = hol(PID), a = hol(p.anlage), w0 = entwurfVon(p), B = (a.bereiche || []).filter(b => (b.mg || []).length);
  const G = Object.values(w0.gruppen).filter(g => g.bestand).map(g => ({ mg: g.mg, text: g.text }));
  if (!G.length) { toast('Die Anlage hat noch keine Meldegruppen im Bestand.'); return; }
  const ok = await dialog('In Inbetriebnahme holen', `<p class="mut">Bestandsmelder für Umbau oder Versetzen in die Inbetriebnahme holen. Sie werden dann im Entwurf bearbeitbar, gehören zum Prüfumfang und tragen den Vermerk „in Umbau“. „Hereinholen“ heißt nicht erneuert – einen Tausch kennzeichnest du gesondert.</p>
    <div class="raster">${B.length ? felder([['bereich', 'Gruppen eines Bereichs wählen', 'wahl', { werte: B.map(b => [b.id, b.name]), breit: true }]]) : ''}
    ${gruppenWahlHtml(G, [], { bereiche: Object.fromEntries(B.map(b => [b.id, b.mg])) })}
    <fieldset class="feld breit ih-melder"><legend>Melder</legend>
      <label class="check"><input type="radio" name="ih-melder" value="alle" checked> alle Melder der gewählten Gruppen</label>
      <div class="ih-nur"><label class="check"><input type="radio" name="ih-melder" value="nur"> nur Melder Nr.</label><span class="gw-vb"><label>von <input id="ih-von" inputmode="numeric" maxlength="3" disabled></label><label>bis <input id="ih-bis" inputmode="numeric" maxlength="3" disabled></label></span></div></fieldset>
    ${felder([['art', 'Kennzeichnen als', 'wahl', { werte: [['umbau', 'in Umbau (versetzen, ändern)'], ['getauscht', 'getauscht (neuer Melder an gleicher Stelle)']], std: 'umbau', breit: true }]])}</div>`, {
    okText: 'Holen', beiOk: d => {
      const x = lesen(d), w = entwurfVon(p), mgs = gruppenWahlLesen(d);
      if (!mgs.length) throw new Error('Bitte mindestens eine Meldegruppe wählen.');
      const nur = $('input[name="ih-melder"]:checked', d)?.value === 'nur', nrs = nur ? reihe($('#ih-von', d).value, $('#ih-bis', d).value, 999) : [];
      if (nur && !nrs.length) throw new Error('Bitte die Melder-Nummer „von“ eintragen („bis“ leer = ein Melder).');
      const keys = []; for (const mg of mgs) for (const m of Object.values(w.gruppen[String(mg)]?.melder || {})) if (!nur || nrs.includes(+m.nr)) keys.push(`${mg}/${m.nr}`);
      if (!keys.length) throw new Error('Keine passenden Melder im Bestand.');
      const n = x.art === 'getauscht' ? E.markiereGetauscht(w, keys, jetztIso()) : E.holeInUmbau(w, keys);
      for (const mg of new Set(keys.map(k => +k.split('/')[0]))) speichereGruppe(n, mg);
      return keys.length;
    }
  }, d => { const um = () => { const nur = $('input[name="ih-melder"]:checked', d)?.value === 'nur'; for (const f of [$('#ih-von', d), $('#ih-bis', d)]) f.disabled = !nur; };
    for (const r of $$('input[name="ih-melder"]', d)) r.addEventListener('change', () => { um(); if (r.value === 'nur' && r.checked) $('#ih-von', d).focus(); }); });
  if (ok) { toast(`${mehrzahl(ok, 'Melder', 'Melder')} in die Inbetriebnahme geholt.`); UI.neuZeichnen(); }
};
A.iaGruppeNeu = async () => {
  const p = hol(PID), w = entwurfVon(p), G = Object.values(w.gruppen);
  const ok = await dialog('Meldegruppe im Entwurf', `<p class="mut">Neue Meldegruppe anlegen oder einer vorhandenen Gruppe neue Melder hinzufügen (vorhandene Nummern bleiben unverändert).</p><div class="raster">${felder(GFELD(ringeVon(G)).filter(f => ['mg', 'typ', 'art', 'text', 'ring'].includes(f[0])), { mg: Math.max(0, ...G.map(g => +g.mg)) + 1, typ: 'auto', art: 'ORM' })}${melderWahlHtml([], { von: 1 })}</div>`, {
    beiOk: d => {
      pflicht(d); const x = lesen(d), mg = +x.mg; if (!(mg >= 1 && mg <= 9999)) throw new Error('Die Gruppennummer muss eine Zahl von 1 bis 9999 sein.');
      const nrs = melderWahlLesen(d); if (!nrs.length) throw new Error('Bitte die Melder angeben (Nr. von – bis).');
      const n = JSON.parse(JSON.stringify(w)); let g = n.gruppen[String(mg)];
      if (!g) g = n.gruppen[String(mg)] = { mg, art: x.art || '', typ: x.typ || 'auto', text: x.text || '', ring: x.ring || '', melder: {} };
      let neu = 0; for (const nr of nrs) if (!g.melder[String(nr)]) { g.melder[String(nr)] = { nr, status: 'neu', ...(g.bestand && x.art && x.art !== g.art ? { art: x.art } : {}) }; neu++; }
      speichereGruppe(n, mg); return neu || 'ok';
    }
  });
  if (ok) UI.neuZeichnen();
};
A.iaGruppeWeg = async el => {
  const mg = +el.dataset.mg; if (!await frage('Meldegruppe entfernen', `Meldegruppe ${mg} aus dem Entwurf entfernen?`, 'Entfernen')) return;
  speichere('pruefung', PID, { ['eg_' + mg]: null }); UI.neuZeichnen();
};
A.iaMelderBearb = async el => {
  const p = hol(PID), w = entwurfVon(p), mg = +el.dataset.mg, g = w.gruppen[String(mg)];
  const M = Object.values(g.melder).sort((x, y) => x.nr - y.nr), LAGE = MP.LAGE;   // „Doppelboden“ = ZB (Antwort vom 13.12.2026)
  const ok = await dialog(`Melder der Meldegruppe ${mg} (Entwurf)`, `<p class="mut">Bestandsmelder sind gesperrt; hole sie für Änderungen zuerst in die Inbetriebnahme.</p><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Nr.</th><th>Stand</th><th>Meldertyp</th><th>Einbauort</th><th>Lage</th><th></th></tr></thead><tbody>
    ${M.map(m => { const ro = m.status === 'bestand' || m.status === 'entfaellt' ? 'disabled' : ''; return `<tr><td>${m.nr}</td><td>${esc(E.STATUS_TEXT[m.status])}</td><td><select data-nr="${m.nr}" data-f="art" ${ro}><option value="">wie Gruppe</option>${F.MELDERTYPEN.map(([t]) => `<option ${m.art === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td><input data-nr="${m.nr}" data-f="ort" value="${esc(m.ort || '')}" maxlength="80" ${ro}></td><td><select data-nr="${m.nr}" data-f="lage" ${ro}>${LAGE.map(([v, t]) => `<option value="${v}" ${MP.lageWert(m.lage) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td>${m.status === 'neu' ? `<label class="check"><input type="checkbox" data-weg="${m.nr}"> entfernen</label>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`, {
    breit: true, beiOk: d => {
      const n = JSON.parse(JSON.stringify(w)), ng = n.gruppen[String(mg)];
      for (const i of $$('[data-nr]', d)) { const m = ng.melder[i.dataset.nr]; if (!m || m.status === 'bestand' || m.status === 'entfaellt') continue; if (i.value.trim()) m[i.dataset.f] = i.value.trim(); else delete m[i.dataset.f]; }
      for (const c of $$('[data-weg]:checked', d)) delete ng.melder[c.dataset.weg];
      speichereGruppe(n, mg);
    }
  });
  if (ok) UI.neuZeichnen();
};
A.iaImport = async () => { const { melderImportDialog } = await import('./importe.js'); melderImportDialog(hol(PID).anlage, PID); };
async function bereichDialog(id, eltern = '') {
  const p = hol(PID), a = hol(p.anlage), L = listeEntwurf(p, 'bereiche', a), feld = `el_bereiche_${id || ''}`, alt = id ? p[feld] || {} : { eltern };
  const ok = await dialog(`Bereich – ${id ? 'im Entwurf bearbeiten' : eltern ? 'neuer Unterbereich im Entwurf' : 'neu im Entwurf'}`, bereichFormular(L, { ...alt }, geraeteImEntwurf(p, a), F.typInfo(a.typ).melder ? Object.values(entwurfVon(p).gruppen).map(g => ({ mg: g.mg, text: g.text })) : null), {
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const nid = id || ('b' + Date.now().toString(36)); speichere('pruefung', PID, { [`el_bereiche_${nid}`]: { ...alt, ...bereichLesen(d), id: nid } }); }
  });
  if (ok === 'weg') {   // Unterbereiche im Entwurf rücken eine Ebene auf
    const aend = { [feld]: { ...alt, weg: true } };
    for (const [k, v] of Object.entries(p)) if (k.startsWith('el_bereiche_') && v && !v.weg && v.eltern === id) aend[k] = { ...v, eltern: alt.eltern || '' };
    speichere('pruefung', PID, aend);
  }
  if (ok) UI.neuZeichnen();
}
async function listeDialog(liste, id, el = null, vor = {}) {   // vor: Vorbelegung eines neuen Eintrags (z. B. modul beim Netzteil aus der Ringliste)
  if (liste === 'bereiche') return bereichDialog(id, el?.dataset?.eltern || '');
  const p = hol(PID), a = hol(p.anlage), def = entwurfListen(a).find(x => x[0] === liste), feld = `el_${liste}_${id || ''}`;
  const alt = id ? p[feld] || {} : vor;
  const ok = await dialog(`${def[1]} – ${id ? 'Eintrag im Entwurf bearbeiten' : 'neu im Entwurf'}`, `${liste === 'netz' && alt.modul ? `<p class="mut" id="nt-modul">an Modul ${esc(modulAdresse(alt.modul))}</p>` : ''}<div class="raster">${felder(def[2], alt)}</div>`, {
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = liste === 'geraeteliste' ? geraetLesen(lesen(d)) : lesen(d), nid = id || (liste[0] + Date.now().toString(36));
      // Liste vom 14.12.2026 (D4): Gerät mit Haken „als Steuergruppe anlegen“ → sofort Steuergruppe im Entwurf, sofern es den Namen nicht schon gibt.
      // Liste vom 15.12.2026 (P1.5, D4): das Gerät merkt die Id (steuerId). Umbenennen ändert die Entwurfsgruppe (Bestand bleibt gesperrt);
      // eine gelöschte (weg) kommt erst bei erneutem Setzen des Hakens wieder.
      const vorh = [...listeEntwurf(p, 'steuer', a), ...Object.entries(p).filter(([k, v]) => k.startsWith('el_steuer_') && v?.weg).map(([, v]) => v)];
      let st = liste === 'geraeteliste' && entwurfListen(a).some(l => l[0] === 'steuer') ? steuerAusGeraet({ ...alt, ...x }, vorh, alt) : null;
      if (st?.id && !p[`el_steuer_${st.id}`]) st = null;   // gemerkte Gruppe aus dem Bestand: im Entwurf nicht umbenennen
      const sid = st?.id || 's' + Date.now().toString(36) + 'g', neu = { ...alt, ...x, id: nid, ...(st ? { steuerId: sid } : {}) };
      speichere('pruefung', PID, { [`el_${liste}_${nid}`]: neu, ...(st ? { [`el_steuer_${sid}`]: { ...st, id: sid } } : {}) }); }
  }, liste === 'geraeteliste' ? geraetSichtbar : null);
  if (ok === 'weg') speichere('pruefung', PID, { [feld]: { ...alt, weg: true } });
  if (ok) UI.neuZeichnen();
}
A.iaListeNeu = el => listeDialog(el.dataset.l, '', el);
A.rlNetzteil = el => listeDialog('netz', '', null, { modul: modulRef(el.dataset.feld, el.dataset.adresse) });   // „＋ Netzteil“ an einem Modul der Ringliste (Liste 14.12.2026, E5)
A.iaListeBearb = el => listeDialog(el.dataset.l, el.dataset.id);

// ---------------------------------------------------------------- Vorschlag aus dem Import (Liste 14.12.2026, Task E4; Gegenüberstellung P2.3)
// Feld sgv der Prüfung (importe.js › vorschlagVon): { gruppen, tn, geraete, fmt, zeit, zuordnung, anzOrte } – ein Feld für den ganzen Vorschlag, nur ein Gerät bearbeitet ihn.
// P2.3 (Spec P2): Karte „Steuergruppen: Import und Anlage“ – links die Gruppen aus dem Import, rechts die vorhandenen Steuergruppen; je Gruppe eine Zuordnung
// („neu anlegen“, „zu bestehender Gruppe <X>“, „ignorieren“). Erst „Übernehmen“ setzt alle Zuordnungen um: neu → el_steuer_<steuerId>, zu Entwurfsgruppe → el_steuer_<id>,
// zu Bestandsgruppe → ez_steuer_<id> (nur die Ergänzung), ignorieren → sgi. Ein Import ändert keine vorhandene Steuergruppe.
// „Übernehmen“ an einem Gerät legt ein Gerät (el_geraeteliste_<id>) bzw. Netzteil (el_netz_<id>) an.
const SGARTEN = SFELD.find(f => f[0] === 'art')[3].werte;
const sgLeer = v => !v || (!(v.gruppen || []).length && !(v.geraete || []).length);
const zeilenVon = o => (Array.isArray(o) ? o : String(o ?? '').split(/\r?\n/)).map(z => String(z ?? '').trim()).filter(Boolean);
/** vorhandene Steuergruppen (Bestand mit Ergänzung und Entwurf) und wirksame Zuordnung des Vorschlags */
function sgAbgleich(p, a = hol(p.anlage)) {
  const v = p.sgv || {}, H = listeEntwurf(p, 'steuer', a).filter(x => x.id != null && String(x.id) !== '');
  return { H, ...SG.zuordnungWirksam(v.gruppen || [], H, v.tn || [], v.zuordnung || []) };
}
const sgListe = L => L.length ? `<ul class="sg-orte">${L.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : '<span class="mut">–</span>';
function vorschlagKarte(p, mitGruppen) {
  const v = p.sgv; if (sgLeer(v) || (!mitGruppen && !(v.geraete || []).length)) return '';
  const tn = v.tn || [], keys = SG.schluessel(tn), nach = new Map(keys.map((k, i) => [k, tn.filter(t => t && typeof t === 'object')[i]])), G = mitGruppen ? v.gruppen || [] : [];
  const AB = G.length ? sgAbgleich(p) : { H: [], zuordnung: [], nurAnlage: [] }, HN = new Map(AB.H.map(h => [String(h.id), h]));
  const tnZeile = (g, k) => { const t = nach.get(k) || {}, info = [t.ring ? `Ring ${t.ring}` : '', t.adresse, t.typ, t.mg != null && t.mg !== '' ? `MG ${t.mg}` : t.zone].filter(Boolean).join(' · ');
    return `<li><label class="check"><input type="checkbox" data-sgm="${esc(k)}"> ${esc(t.ort || t.adresse || k)}</label> <small class="mut">${esc(info)}</small>${G.length > 1 ? ` <select data-c="sgVerschieben" data-sgk="${esc(k)}" aria-label="${esc(t.ort || k)} in eine andere Gruppe verschieben"><option value="">verschieben nach …</option>${G.filter(x => x !== g).map(x => `<option value="${esc(x.id)}">${esc(x.gruppe)}</option>`).join('')}</select>` : ''}</li>`; };
  const hName = h => `${h.gruppe || '–'}${h.bestand ? '' : ' (Entwurf)'}`;
  // Zuordnung je Gruppe mit den Unterschieden nebeneinander (Anzahl und Orte, nur im Import bzw. nur in der Gruppe)
  const zuordnung = g => {
    const z = AB.zuordnung.find(x => x.vid === g.id) || { wahl: 'neu', grund: '' }, wert = z.wahl === 'zu' ? `zu:${z.ziel}` : z.wahl, h = z.wahl === 'zu' ? HN.get(z.ziel) : null;
    const io = g.mitglieder.map(k => { const t = nach.get(k) || {}; return String(t.ort || t.adresse || k).trim(); }).filter(Boolean), ho = h ? zeilenVon(h.orte) : [];
    const klein = L => new Set(L.map(x => x.toLowerCase())), ik = klein(io), hk = klein(ho);
    const vergleich = h ? `<div class="sg-vergleich"><div><strong>Import</strong><span>Anzahl ${g.mitglieder.length}</span><small class="mut">nur im Import</small>${sgListe(io.filter(o => !hk.has(o.toLowerCase())))}</div>
      <div><strong>${esc(h.gruppe || '–')}</strong><span>Anzahl ${esc(h.anz ?? '–')}</span><small class="mut">nur in der Gruppe</small>${sgListe(ho.filter(o => !ik.has(o.toLowerCase())))}</div></div>` : '';
    return `<div class="sg-zuordnung"><select data-c="sgWahl" data-id="${esc(g.id)}" aria-label="Zuordnung der Gruppe ${esc(g.gruppe)}"><option value="neu" ${wert === 'neu' ? 'selected' : ''}>neu anlegen</option>${AB.H.map(x => `<option value="zu:${esc(x.id)}" ${wert === `zu:${x.id}` ? 'selected' : ''}>zu bestehender Gruppe ${esc(hName(x))}</option>`).join('')}<option value="ignorieren" ${wert === 'ignorieren' ? 'selected' : ''}>ignorieren</option></select>
      ${z.grund && z.grund !== 'kein Treffer' ? `<small class="mut">${esc(z.grund)}</small>` : ''}</div>${vergleich}`;
  };
  const vorhanden = AB.H.length ? `<div class="sg-vorhanden"><h4>Vorhandene Steuergruppen</h4><ul class="sg-liste">${AB.H.filter(h => !AB.nurAnlage.includes(String(h.id))).map(h => `<li><strong>${esc(h.gruppe || '–')}</strong> <span class="marke ${h.bestand ? 'grau' : 'gruen'}">${h.ergaenzt ? 'Bestand · ergänzt' : h.bestand ? 'Bestand' : 'Entwurf'}</span><small class="mut">${esc(h.art || '')}${h.anz != null && h.anz !== '' ? ` · Anzahl ${esc(h.anz)}` : ''}</small>${sgListe(zeilenVon(h.orte))}</li>`).join('')}</ul>
      ${AB.nurAnlage.length ? `<div id="sg-nur-anlage"><p class="mut klein">Nicht im Import – bleibt unverändert (z. B. Steuerung direkt an der Zentrale)</p><ul class="sg-liste">${AB.nurAnlage.map(id => HN.get(id)).map(h => `<li><strong>${esc(h.gruppe || '–')}</strong> <small class="mut">${esc(h.art || '')}${h.anz != null && h.anz !== '' ? ` · Anzahl ${esc(h.anz)}` : ''}</small>${sgListe(zeilenVon(h.orte))}</li>`).join('')}</ul></div>` : ''}</div>` : '';
  const gruppen = G.length ? `<div class="sg-abgleich"><div class="sg-import"><h4>Aus dem Import</h4><ul class="sg-liste">${G.map(g => `<li class="sg-gruppe" data-sgg="${esc(g.id)}"><div class="sg-kopf"><input type="checkbox" data-sgwahl="${esc(g.id)}" aria-label="Gruppe ${esc(g.gruppe)} wählen">
      <input data-c="sgGruppe" data-id="${esc(g.id)}" data-f="gruppe" value="${esc(g.gruppe)}" maxlength="80" aria-label="Name der Steuergruppe">
      <select data-c="sgGruppe" data-id="${esc(g.id)}" data-f="art" aria-label="Steuerungsart">${[...new Set([...SGARTEN, g.art].filter(Boolean))].map(a => `<option ${a === g.art ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <span class="marke grau" title="Teilnehmer">${g.mitglieder.length}</span></div>${zuordnung(g)}<ul class="sg-mitglieder">${g.mitglieder.map(k => tnZeile(g, k)).join('')}</ul></li>`).join('')}</ul></div>${vorhanden}</div>
    <label class="check"><input type="checkbox" id="sg-anzorte" data-c="sgAnzOrte" ${v.anzOrte ? 'checked' : ''}> Anzahl und Orte ergänzen (bei „zu bestehender Gruppe“)</label>
    <div class="knopfreihe"><button class="b" data-a="sgZusammen" title="angehakte Gruppen zu einer zusammenlegen">Zusammenlegen</button><button class="b" data-a="sgAufteilen" title="angehakte Teilnehmer einer Gruppe in eine neue Gruppe">Aufteilen</button><button class="b primaer" data-a="sgUebernehmen">Übernehmen</button><button class="b gefahr" data-a="sgVerwerfen">Verwerfen</button></div>` : '';
  const ger = (v.geraete || []).length ? `<div id="sg-geraete"><div class="titelzeile"><h4>Geräte aus dem Import</h4><button class="b mini" data-a="sgGeraeteWeg" title="alle Geräte-Vorschläge verwerfen">alle verwerfen</button></div><ul class="sg-liste">${v.geraete.map(g => `<li><span>${esc(g.bez || '–')}</span> <small class="mut">${esc(g.ziel === 'netz' ? 'Netzteile und Akkus' : katName(g) + (g.unterart ? ' · ' + g.unterart : ''))}${g.typ ? ' · ' + esc(g.typ) : ''}${g.akkutyp ? ' · Akku ' + esc(g.akkutyp) : ''}${g.bem ? ' · ' + esc(g.bem) : ''}</small>
      <span class="sg-knoepfe"><button class="b mini" data-a="sgGeraet" data-id="${esc(g.id)}">Übernehmen</button><button class="b mini" data-a="sgGeraetWeg" data-id="${esc(g.id)}" aria-label="Vorschlag ${esc(g.bez)} verwerfen" title="Vorschlag verwerfen">×</button></span></li>`).join('')}</ul></div>` : '';
  return `<div class="karte" id="sg-vorschlag"><h3>${G.length ? 'Steuergruppen: Import und Anlage' : 'Vorschlag aus dem Import'} <small class="mut">${esc(v.fmt || 'Import')}</small></h3>
    ${G.length ? '<p class="mut klein">Je Gruppe aus dem Import wählen: „neu anlegen“, „zu bestehender Gruppe“ (ergänzt nur die Teilnehmer; Name, Art und Angaben von Hand bleiben, Anzahl und Orte nur mit Häkchen) oder „ignorieren“ (wird beim nächsten Import nicht wieder vorgeschlagen). Erst „Übernehmen“ setzt alle Zuordnungen auf einmal um; vorhandene Gruppen werden nie entfernt. Gruppen zum Zusammenlegen anhaken, Teilnehmer zum Aufteilen anhaken oder einzeln verschieben.</p>' : ''}${gruppen}${ger}</div>`;
}
const sgSpeichern = v => { speichere('pruefung', PID, { sgv: sgLeer(v) ? null : v }); UI.neuZeichnen(); };
const sgGruppen = f => { const v = hol(PID).sgv; if (v) sgSpeichern({ ...v, gruppen: f(v.gruppen || []) }); };
const angehakt = sel => $$(`#sg-vorschlag ${sel}:checked`);
A.sgZusammen = () => { const ids = angehakt('[data-sgwahl]').map(c => c.dataset.sgwahl); if (ids.length < 2) { toast('Bitte mindestens zwei Gruppen anhaken.'); return; } sgGruppen(v => SG.zusammenlegen(v, ids)); };
A.sgAufteilen = () => {
  const C = angehakt('[data-sgm]'), gs = [...new Set(C.map(c => c.closest('[data-sgg]').dataset.sgg))];
  if (gs.length !== 1) { toast(gs.length ? 'Bitte nur Teilnehmer einer Gruppe anhaken.' : 'Bitte die Teilnehmer anhaken, die eine neue Gruppe bilden.'); return; }
  sgGruppen(v => SG.aufteilen(v, gs[0], C.map(c => c.dataset.sgm)));
};
A.sgVerschieben = el => { if (el.value) sgGruppen(v => SG.verschieben(v, el.dataset.sgk, el.value)); };
A.sgGruppe = el => { const w = el.value.trim(); if (el.dataset.f === 'gruppe' && !w) { toast('Die Steuergruppe braucht einen Namen.'); UI.neuZeichnen(); return; } sgGruppen(v => v.map(g => g.id === el.dataset.id ? { ...g, [el.dataset.f]: w } : g)); };
A.sgWahl = el => { const v = hol(PID).sgv; if (!v) return; const [wahl, ...z] = el.value.split(':'), ziel = z.join(':');
  sgSpeichern({ ...v, zuordnung: [...(v.zuordnung || []).filter(x => x.vid !== el.dataset.id), { vid: el.dataset.id, wahl, ...(wahl === 'zu' ? { ziel } : {}) }] }); };
A.sgAnzOrte = el => { const v = hol(PID).sgv; if (v) sgSpeichern({ ...v, anzOrte: !!el.checked }); };
A.sgUebernehmen = () => {
  const p = hol(PID), a = hol(p.anlage), v = p.sgv; if (!v?.gruppen?.length) return;
  const { H, zuordnung } = sgAbgleich(p, a), tn = v.tn || [], opt = { anzOrte: !!v.anzOrte };
  // P1.11 (Spec P1.6.2): Id neuer Gruppen aus den Mitgliedern (steuerId) – zwei Geräte, die offline denselben Vorschlag übernehmen, schreiben dasselbe Feld el_steuer_sg….
  // belegt: Bestand und alle Entwurfsfelder (auch entfernte); bei Kollision mit anderen Mitgliedern _2, _3 (R1). Gruppen von Hand bzw. aus Geräten behalten ihre Id.
  const belegt = new Map([...(a?.steuer || []), ...Object.entries(p).filter(([k, x]) => k.startsWith('el_steuer_') && x).map(([k, x]) => ({ ...x, id: k.slice(10) }))].filter(x => x && x.id != null).map(x => [String(x.id), x]));
  const neueId = (g, tnk) => { const i = SG.steuerId(tnk, belegt); belegt.set(i, { tnk: tnk.join('\n') }); return i; };
  const out = {}, zu = new Map(), ign = new Set((p.sgi || []).map(String)); let nNeu = 0, nZu = 0;
  for (const g of v.gruppen) {
    const z = zuordnung.find(x => x.vid === g.id) || { wahl: 'neu' };
    if (z.wahl === 'ignorieren') { g.mitglieder.forEach(k => ign.add(String(k))); continue; }
    if (z.wahl === 'zu') { const h = H.find(x => String(x.id) === z.ziel); if (h) { zu.set(z.ziel, SG.zuordnenAnwenden(zu.get(z.ziel) || h, g, tn, opt)); nZu++; continue; } }
    const [e] = SG.freigeben([g], tn, neueId).filter(x => x.anz > 0); if (e) { out[`el_steuer_${e.id}`] = e; nNeu++; }
  }
  for (const [id, e] of zu) {
    const ent = p[`el_steuer_${id}`];
    if (ent && !ent.weg) { const { entwurf, bestand, ergaenzt, ...x } = e; out[`el_steuer_${id}`] = x; continue; }   // Gruppe im Entwurf: dasselbe Feld, ergänzt
    // Gruppe im Bestand (gesperrt): nur die Ergänzung ez_steuer_<id> = { tnk, anz?, orte? }, beim Abschluss nach Id in a.steuer (listenUebernahme)
    const b = (a?.steuer || []).find(x => String(x.id) === id), basis = b || {}, ez = SG.ergaenzungAus(basis, e);
    if (ez) out[`ez_steuer_${id}`] = { ...ez, name: String(basis.gruppe || '') };   // name nur für den Hinweis beim Abschluss, falls die Gruppe inzwischen gelöscht ist
  }
  if (ign.size !== (p.sgi || []).length) out.sgi = [...ign];
  out.sgv = (v.geraete || []).length ? { ...v, gruppen: [], zuordnung: [] } : null;
  speichere('pruefung', PID, out);
  toast([nNeu ? `${mehrzahl(nNeu, 'Steuergruppe', 'Steuergruppen')} im Entwurf angelegt` : '', nZu ? `${mehrzahl(nZu, 'Gruppe', 'Gruppen')} einer vorhandenen Steuergruppe zugeordnet` : ''].filter(Boolean).join(' · ') || 'Vorschlag übernommen.'); UI.neuZeichnen();
};
A.sgVerwerfen = async () => { if (!await frage('Vorschlag verwerfen', 'Den Vorschlag der Steuergruppen verwerfen? Es wird keine Steuergruppe angelegt.', 'Verwerfen')) return; const v = hol(PID).sgv; if (v) sgSpeichern({ ...v, gruppen: [] }); };
/** Akku-Hersteller und Kapazität zu einem Akkutyp aus der Akkuliste */
function akkuVon(typ) {
  const t = String(typ || '').trim(); if (!t) return {};
  for (const h of F.akkuListe()) { const x = h.t.find(y => y.t.toLowerCase() === t.toLowerCase()); if (x) return { akku: h.n, akkutyp: x.t, ...(x.kap ? { ah: String(x.kap).replace('.', ',') } : {}) }; }
  return { akkutyp: t };
}
A.sgGeraet = el => {
  const p = hol(PID), a = hol(p.anlage), v = p.sgv, g = (v?.geraete || []).find(x => x.id === el.dataset.id); if (!g) return;
  const her = String(a.hersteller || ''), netz = g.ziel === 'netz', id = uid(netz ? 'n' : 'g');   // Netzteile nur unter „Netzteile und Akkus“ (Paket D)
  const e = netz ? { id, ort: g.bez || 'Netzteil', ...(her ? { hersteller: her } : {}), ...(g.typ ? { typ: g.typ } : {}), ...akkuVon(g.akkutyp), ...(g.bem ? { bem: g.bem } : {}) }
    : { ...geraetLesen({ kat: g.kat, unterart: g.unterart, hersteller: her, typ: g.typ, bez: g.bez || 'Gerät', anz: '1', vds: '', bem: g.bem || '' }), id };
  const rest = { ...v, geraete: v.geraete.filter(x => x !== g) };
  speichere('pruefung', PID, { [`el_${netz ? 'netz' : 'geraeteliste'}_${id}`]: e, sgv: sgLeer(rest) ? null : rest });
  toast(`„${g.bez}“ ${netz ? 'unter Netzteile und Akkus' : 'in die Geräteliste'} übernommen.`); UI.neuZeichnen();
};
A.sgGeraeteWeg = async () => { const v = hol(PID).sgv; if (!v?.geraete?.length || !await frage('Geräte-Vorschläge verwerfen', `Alle ${mehrzahl(v.geraete.length, 'Geräte-Vorschlag', 'Geräte-Vorschläge')} aus dem Import verwerfen? Es wird kein Gerät angelegt.`, 'Verwerfen')) return; sgSpeichern({ ...hol(PID).sgv, geraete: [] }); };
A.sgGeraetWeg = el => { const v = hol(PID).sgv; if (v) sgSpeichern({ ...v, geraete: (v.geraete || []).filter(x => x.id !== el.dataset.id) }); };

/** Review P2.3: Ergänzungen ez_steuer_<id>, deren Steuergruppe es an der Anlage nicht mehr gibt (gelöscht) – sie entfallen beim Abschluss; → Namen (bzw. Kennung) */
export const ergaenzungVerwaist = (p, a) => Object.entries(p || {}).filter(([k, v]) => k.startsWith('ez_steuer_') && v && typeof v === 'object' && !(a?.steuer || []).some(x => String(x?.id) === k.slice(10))).map(([k, v]) => String(v.name || k.slice(10)));
/** Übernahme der Listeneinträge beim Abschluss: { netz: [...], steuer: [...], bereiche: [...], geraeteliste: [...], geraete: {...} } */
export function listenUebernahme(p, a) {
  const out = {};
  // P2.3: Ergänzungen ez_steuer_<id> nach Id in die Steuergruppen der Anlage (nur tnk, mit Häkchen auch Anzahl und Orte); nicht genannte bleiben unverändert
  const EZ = Object.entries(p || {}).filter(([k, v]) => k.startsWith('ez_steuer_') && v && typeof v === 'object').map(([k, v]) => [k.slice(10), v]);
  if (EZ.length && (a.steuer || []).some(x => EZ.some(([id]) => String(x?.id) === id))) out.steuer = (a.steuer || []).map(x => { const e = EZ.find(([id]) => String(x?.id) === id); return e ? SG.ergaenzungAnwenden(x, e[1]) : x; });
  for (const [k] of entwurfListen(a)) {
    const neu = listeEntwurf(p, k, a).filter(x => x.entwurf).map(({ entwurf, ...x }) => x);
    if (!neu.length) continue;
    if (k.startsWith('s') && k !== 'steuer') { out.geraete = out.geraete || { ...(a.geraete || {}) }; const sid = k.slice(1); out.geraete[sid] = [...(out.geraete[sid] || []), ...neu.filter(x => !(out.geraete[sid] || []).some(y => y.id === x.id))]; }
    else { const B = out[k] || a[k] || []; out[k] = [...B, ...neu.filter(x => !B.some(y => y.id === x.id))]; }
  }
  // Liste vom 14.12.2026 (D4): ein Gerät Feuerwehrperipherie/ÜE setzt bei der BMA die ÜE (Prüfpunkte erscheinen). Steuergruppen aus Geräten
  // mit Haken entstehen schon beim Speichern im Entwurf (listeDialog) und kommen mit der Liste „steuer“ in die Anlage.
  if (a.typ === 'BMA' && a.ue !== true && listeEntwurf(p, 'geraeteliste', a).some(istUeGeraet)) out.ue = true;
  return out;
}
export const entwurfGruppen = (p, a = hol(p.anlage)) => Object.values(entwurfVon(p, a).gruppen).sort((x, y) => x.mg - y.mg).map(g => ({ ...g, melder: Object.values(g.melder || {}).filter(m => m.status !== 'entfaellt').sort((x, y) => x.nr - y.nr) }));
