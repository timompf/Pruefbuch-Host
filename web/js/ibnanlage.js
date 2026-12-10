// BMA Servicebuch – Reiter „Anlage“ der Inbetriebnahme (seit 1.7.0, Spec 1.3): Melder, Meldegruppen, Netzteile, Steuerungen, Bereiche,
// Gerätelisten und zusätzliche Komponenten werden als Entwurf in der IBN angelegt und gehen erst beim Abschluss in die Anlage über.
// Der Bestand der Anlage ist gesperrt; Bestandsmelder lassen sich in die IBN holen (Umbau/Versetzen) oder als getauscht kennzeichnen.
// Speicherung fein: je Meldegruppe ein Feld eg_<mg>, je Listeneintrag ein Feld el_<liste>_<id> (zwei Geräte überschreiben sich nicht).
import { A, UI, $, $$, esc, dialog, frage, felder, lesen, pflicht, toast, nummern, bereiche, mehrzahl, jetztIso } from './kern.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as E from './entwurf.js';
import { GFELD, SFELD, NFELD, GLF, feldArt } from './anlage.js';

let PID = '';
const MOD = { m: 'umbau' };
/** Listen, die im Entwurf ergänzt werden können: [Schlüssel, Titel, Felder, Hauptfeld] */
export function entwurfListen(a) {
  const t = F.typInfo(a.typ), L = [];
  if (t.netz) L.push(['netz', 'Netzteile', NFELD(), 'ort']);
  if (t.steuer) L.push(['steuer', 'Steuergruppen', SFELD, 'gruppe']);
  L.push(['bereiche', 'Bereiche', [['name', 'Bezeichnung', 'text', { pflicht: true, max: 80 }], ['bem', 'Bemerkung', 'text']], 'name']);
  for (const s of t.seiten || []) if (s.art === 'liste') { const fl = t.felder.filter(f => f.bereich === s.id); L.push(['s' + s.id, s.titel, fl.map(feldArt), (fl.find(f => f.haupt) || fl[0])?.id]); }
  L.push(['geraeteliste', 'Zusätzliche Komponenten', GLF, 'bez']);
  return L;
}
const bestandVon = (a, liste) => liste.startsWith('s') && liste !== 'steuer' ? ((a.geraete || {})[liste.slice(1)] || []) : (a[liste] || []);
/** Einträge einer Liste: Bestand (gesperrt) plus Entwurfseinträge aus Feldern el_<liste>_<id> */
export function listeEntwurf(p, liste, a = hol(p.anlage)) {
  const pre = `el_${liste}_`, neu = Object.entries(p || {}).filter(([k, v]) => k.startsWith(pre) && v && !v.weg).map(([, v]) => ({ ...v, entwurf: true }));
  return [...bestandVon(a || {}, liste).map(x => ({ ...x, bestand: true })), ...neu];
}
/** Entwurf der Prüfung; noch ohne Felder (z. B. IBN von vor 1.7.0) aus dem Bestand der Anlage */
export function entwurfVon(p, a = hol(p.anlage)) {
  const w = E.entwurfAusPruefung(p), b = E.entwurfAusAnlage(a?.gruppen || []);
  for (const [mg, g] of Object.entries(b.gruppen)) if (!w.gruppen[mg]) w.gruppen[mg] = g;
  return w;
}
const speichereGruppe = (w, mg) => speichere('pruefung', PID, E.gruppenFeld(w, mg));

export function ibnAnlageAnsicht(el, pid) {
  PID = pid; const p = hol(pid), a = hol(p.anlage), t = F.typInfo(a.typ), w = entwurfVon(p, a), M = E.melderDesEntwurfs(w);
  const z = { bestand: 0, neu: 0, umbau: 0, getauscht: 0, entfaellt: 0 }; for (const m of M) z[m.status]++;
  const G = Object.values(w.gruppen).sort((x, y) => x.mg - y.mg);
  el.innerHTML = `<h2>Anlage <small class="mut">Entwurf der Inbetriebnahme</small></h2>
    <p class="mut">Alles, was du hier anlegst, liegt im Entwurf dieser Inbetriebnahme und geht erst beim <b>Abschluss</b> in die Anlage über. Der Bestand ist gesperrt; er zählt bis zum Abschluss weiter in der Wartung.</p>
    ${t.melder ? `<div class="titelzeile"><h3>Meldegruppen und Melder</h3><div class="knopfreihe"><button class="b primaer" data-a="iaGruppeNeu">＋ Neu im Entwurf</button><button class="b" data-a="iaImport">Melder importieren</button><button class="b" data-a="iaHolen">In Inbetriebnahme holen …</button></div></div>
    <div class="kennzahlen" id="ia-zahlen"><span><b>${z.bestand}</b> Bestand</span><span><b>${z.neu}</b> neu</span><span><b>${z.umbau}</b> in Umbau</span><span><b>${z.getauscht}</b> getauscht</span><span class="${z.entfaellt ? 'rot' : ''}"><b>${z.entfaellt}</b> entfällt</span></div>
    <div class="werkzeug"><span>Klick auf einen Melder:</span>${[['umbau', 'in Inbetriebnahme holen'], ['getauscht', 'als getauscht kennzeichnen'], ['bestand', 'zurück in den Bestand']].map(([k, n]) => `<label class="radio"><input type="radio" name="iam" value="${k}" data-c="iaModus" ${MOD.m === k ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <p class="legende"><span class="mz ent-bestand">1</span> Bestand (gesperrt) <span class="mz ent-neu">1</span> neu <span class="mz ent-umbau">1</span> in Umbau <span class="mz ent-getauscht">1</span> getauscht <span class="mz ent-entfaellt">1</span> entfällt</p>
    <div class="melder-matrix" id="ia-matrix">${G.map(g => `<div class="mzeile" data-mg="${g.mg}"><div class="mkopf"><b>MG ${g.mg}</b> ${g.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}<small>${esc(g.text || '')}</small>
      <button class="b mini" data-a="iaGruppeHolen" data-mg="${g.mg}" title="Alle Bestandsmelder dieser Gruppe in die Inbetriebnahme holen">holen</button><button class="b mini" data-a="iaMelderBearb" data-mg="${g.mg}">Melder bearbeiten</button>${g.bestand ? '' : `<button class="b mini gefahr" data-a="iaGruppeWeg" data-mg="${g.mg}">×</button>`}</div>
      <div class="mzellen">${Object.values(g.melder || {}).sort((x, y) => x.nr - y.nr).map(m => `<button class="mz ent-${m.status}" data-a="iaMelder" data-k="${g.mg}/${m.nr}" data-status="${m.status}" title="MG ${g.mg} / Melder ${m.nr} · ${esc(E.STATUS_TEXT[m.status])}${m.art || g.art ? ' · ' + esc(F.melderTypName(m.art || g.art)) : ''}${m.ort ? ' · ' + esc(m.ort) : ''}">${m.nr}</button>`).join('')}</div></div>`).join('')}</div>
    ${G.length ? '' : '<p class="leer">Noch keine Meldegruppen – lege sie im Entwurf an oder importiere die Melderliste der Zentrale.</p>'}` : ''}
    ${entwurfListen(a).map(([k, titel, FL, haupt]) => { const L = listeEntwurf(p, k, a); return `<div class="titelzeile"><h3>${esc(titel)}</h3><button class="b" data-a="iaListeNeu" data-l="${k}">＋ Neu im Entwurf</button></div>
      ${L.length ? `<table class="liste eng" data-liste="${k}"><thead><tr><th>${esc((FL.find(f => f[0] === haupt) || FL[0])[1])}</th><th>Stand</th><th></th></tr></thead><tbody>${L.map(x => `<tr class="${x.bestand ? 'gesperrt' : ''}"><td>${esc(x[haupt] || x.bez || x.name || '–')}</td><td>${x.bestand ? '<span class="marke grau">Bestand</span>' : '<span class="marke gruen">neu</span>'}</td><td>${x.bestand ? '' : `<button class="b mini" data-a="iaListeBearb" data-l="${k}" data-id="${esc(x.id)}">Bearbeiten</button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="leer klein">keine</p>'}`; }).join('')}`;
}
A.iaModus = el => { MOD.m = el.value; };
A.iaMelder = el => {
  const p = hol(PID), w = entwurfVon(p), k = el.dataset.k, st = el.dataset.status, mg = +k.split('/')[0];
  if (st === 'neu') { toast('Neue Melder bearbeitest du über „Melder bearbeiten“.'); return; }
  const n = MOD.m === 'umbau' ? E.holeInUmbau(w, [k]) : MOD.m === 'getauscht' ? E.markiereGetauscht(w, [k], jetztIso()) : E.zurueckInBestand(w, [k]);
  speichereGruppe(n, mg); UI.neuZeichnen();
};
A.iaGruppeHolen = el => { const w = entwurfVon(hol(PID)), mg = +el.dataset.mg, g = w.gruppen[String(mg)]; speichereGruppe(E.holeInUmbau(w, Object.values(g.melder).map(m => `${mg}/${m.nr}`)), mg); UI.neuZeichnen(); };
A.iaHolen = async () => {
  const p = hol(PID), a = hol(p.anlage), B = (a.bereiche || []).filter(b => (b.mg || []).length);
  const ok = await dialog('In Inbetriebnahme holen', `<p class="mut">Bestandsmelder für Umbau oder Versetzen in die Inbetriebnahme holen. Sie werden dann im Entwurf bearbeitbar, gehören zum Prüfumfang und tragen den Vermerk „in Umbau“. „Hereinholen“ heißt nicht erneuert – einen Tausch kennzeichnest du gesondert.</p>
    <div class="raster">${felder([['mg', 'Meldegruppen', 'text', { platz: 'z. B. 1-3, 7' }], ['nr', 'Melder (leer = alle der Gruppen)', 'text', { platz: 'z. B. 1-5' }], ...(B.length ? [['bereich', 'oder Bereich', 'wahl', { werte: B.map(b => [b.id, b.name]) }]] : []), ['art', 'Kennzeichnen als', 'wahl', { werte: [['umbau', 'in Umbau (versetzen, ändern)'], ['getauscht', 'getauscht (neuer Melder an gleicher Stelle)']], std: 'umbau' }]])}</div>`, {
    okText: 'Holen', beiOk: d => {
      const x = lesen(d), w = entwurfVon(p);
      let mgs = nummern(x.mg || '', 9999); const nrs = nummern(x.nr || '', 9999);
      if (x.bereich) mgs = [...new Set([...mgs, ...(B.find(b => b.id === x.bereich)?.mg || [])])];
      if (!mgs.length) throw new Error('Bitte Meldegruppen oder einen Bereich angeben.');
      const keys = []; for (const mg of mgs) for (const m of Object.values(w.gruppen[String(mg)]?.melder || {})) if (!nrs.length || nrs.includes(+m.nr)) keys.push(`${mg}/${m.nr}`);
      if (!keys.length) throw new Error('Keine passenden Melder im Bestand.');
      const n = x.art === 'getauscht' ? E.markiereGetauscht(w, keys, jetztIso()) : E.holeInUmbau(w, keys);
      for (const mg of new Set(keys.map(k => +k.split('/')[0]))) speichereGruppe(n, mg);
      return keys.length;
    }
  });
  if (ok) { toast(`${mehrzahl(ok, 'Melder', 'Melder')} in die Inbetriebnahme geholt.`); UI.neuZeichnen(); }
};
A.iaGruppeNeu = async () => {
  const p = hol(PID), w = entwurfVon(p), G = Object.values(w.gruppen);
  const ok = await dialog('Meldegruppe im Entwurf', `<p class="mut">Neue Meldegruppe anlegen oder einer vorhandenen Gruppe neue Melder hinzufügen (vorhandene Nummern bleiben unverändert).</p><div class="raster">${felder(GFELD().filter(f => ['mg', 'typ', 'art', 'nr', 'text', 'ring'].includes(f[0])), { mg: Math.max(0, ...G.map(g => +g.mg)) + 1, typ: 'auto', art: 'ORM', nr: '1' })}</div>`, {
    beiOk: d => {
      pflicht(d); const x = lesen(d), mg = +x.mg; if (!(mg >= 1 && mg <= 9999)) throw new Error('Die Gruppennummer muss eine Zahl von 1 bis 9999 sein.');
      const nrs = nummern(x.nr, 255); if (!nrs.length) throw new Error('Bitte die Melder-Nummern angeben, z. B. 1-12.');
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
  const M = Object.values(g.melder).sort((x, y) => x.nr - y.nr), LAGE = [['', '–'], ['zd', 'ZD Zwischendecke'], ['zb', 'ZB Zwischenboden'], ['db', 'Doppelboden']];
  const ok = await dialog(`Melder der Meldegruppe ${mg} (Entwurf)`, `<p class="mut">Bestandsmelder sind gesperrt; hole sie für Änderungen zuerst in die Inbetriebnahme.</p><div class="tabelle-rahmen hoch"><table class="liste eng"><thead><tr><th>Nr.</th><th>Stand</th><th>Meldertyp</th><th>Einbauort</th><th>Lage</th><th></th></tr></thead><tbody>
    ${M.map(m => { const ro = m.status === 'bestand' || m.status === 'entfaellt' ? 'disabled' : ''; return `<tr><td>${m.nr}</td><td>${esc(E.STATUS_TEXT[m.status])}</td><td><select data-nr="${m.nr}" data-f="art" ${ro}><option value="">wie Gruppe</option>${F.MELDERTYPEN.map(([t]) => `<option ${m.art === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td><input data-nr="${m.nr}" data-f="ort" value="${esc(m.ort || '')}" maxlength="80" ${ro}></td><td><select data-nr="${m.nr}" data-f="lage" ${ro}>${LAGE.map(([v, t]) => `<option value="${v}" ${(m.lage || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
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
async function listeDialog(liste, id) {
  const p = hol(PID), a = hol(p.anlage), def = entwurfListen(a).find(x => x[0] === liste), feld = `el_${liste}_${id || ''}`;
  const alt = id ? p[feld] || {} : {};
  const ok = await dialog(`${def[1]} – ${id ? 'Eintrag im Entwurf bearbeiten' : 'neu im Entwurf'}`, `<div class="raster">${felder(def[2], alt)}</div>`, {
    knoepfe: `${id ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = lesen(d), nid = id || (liste[0] + Date.now().toString(36)); speichere('pruefung', PID, { [`el_${liste}_${nid}`]: { ...alt, ...x, id: nid } }); }
  });
  if (ok === 'weg') speichere('pruefung', PID, { [feld]: { ...alt, weg: true } });
  if (ok) UI.neuZeichnen();
}
A.iaListeNeu = el => listeDialog(el.dataset.l, '');
A.iaListeBearb = el => listeDialog(el.dataset.l, el.dataset.id);

/** Übernahme der Listeneinträge beim Abschluss: { netz: [...], steuer: [...], bereiche: [...], geraeteliste: [...], geraete: {...} } */
export function listenUebernahme(p, a) {
  const out = {};
  for (const [k] of entwurfListen(a)) {
    const neu = listeEntwurf(p, k, a).filter(x => x.entwurf).map(({ entwurf, ...x }) => x);
    if (!neu.length) continue;
    if (k.startsWith('s') && k !== 'steuer') { out.geraete = out.geraete || { ...(a.geraete || {}) }; const sid = k.slice(1); out.geraete[sid] = [...(out.geraete[sid] || []), ...neu.filter(x => !(out.geraete[sid] || []).some(y => y.id === x.id))]; }
    else out[k] = [...(a[k] || []), ...neu.filter(x => !(a[k] || []).some(y => y.id === x.id))];
  }
  return out;
}
export const entwurfGruppen = (p, a = hol(p.anlage)) => Object.values(entwurfVon(p, a).gruppen).sort((x, y) => x.mg - y.mg).map(g => ({ ...g, melder: Object.values(g.melder || {}).filter(m => m.status !== 'entfaellt').sort((x, y) => x.nr - y.nr) }));
export { bereiche };
