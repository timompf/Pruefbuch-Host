// BMA Servicebuch – Klärungsliste (Spec 4.5): Liste der Fälle (Vorgänge › Klärung) und Fallansicht #/vorgaenge/klaerung/<id>.
// Darstellung und Bedienung; die Regeln (Gegenüberstellung, Feldwahl, Entscheidungen, Doppelsuche) stehen rein in klaerung.js.
import { A, UI, $, $$, esc, de, dialog, toast, klein, sortDe, heute, uid, jetztIso, mehrzahl } from './kern.js';
import { hol, liste, speichere, S, schnappschuss, zuruecksetzen, verwerfeNeu, stapel, dateienListe, warteschlange } from './speicher.js';
import { suchwort, tippen } from './suche.js';
import * as F from './fach.js';
import * as KL from './klaerung.js';
import { anwenden } from './importuebernahme.js';
import './kundezusammen.js';   // Aktion „Kunden zusammenführen …“

const Z = { suche: '', art: '', grund: '', status: 'offen', fall: {}, dok: {}, meldung: '', eigeneBleiben: 0 };   // fall: Kennung → { wahl, links, richtung }
/** Speicher für anwenden() über speicher.js (wie beim Import): Rücksetzen mit Schnappschuss, neue Datensätze spurlos verwerfen */
export const SPEICHER = { hol, speichere, alle: art => liste(art), schnappschuss, zuruecksetzen, entferne: verwerfeNeu };
export const ctx = (extra = {}) => ({ hol, alle: art => liste(art), uid: art => uid(art[0]), von: S.benutzer?.name || '', datum: heute(), zeit: jetztIso(),   // Ortszeit für den Verlauf
  db: { benutzer: F.technikerListe(), vertraege: F.listen().vertrag, hersteller: F.herstellerListe(), typen: F.KAT.typen, vorlagen: hol('importvorlagen') || {} }, darfTypen: F.darfVerw('kataloge'), eigenerTyp: F.eigenerTyp, ...extra });
export const offeneKlaerungen = () => liste('klaerung', k => k.status !== 'erledigt').length;
const zustand = fid => (Z.fall[fid] = Z.fall[fid] || { wahl: {}, links: '', richtung: 'links' });
const typName = k => F.KAT?.typen?.[k]?.name || k || '';
const kText = k => k ? `${k.name || '–'}${k.nr ? ` (${k.nr})` : ''}` : '–';
const aText = a => a ? `${a.bez || typName(a.typ)}${a.anr && !String(a.bez || '').includes(a.anr) ? ` · ${a.anr}` : ''}` : '–';
const wert = (feld, v) => feld === 'typ' ? typName(v) : KL.wertText(v);

// ---------------------------------------------------------------- Liste
function seitenText(f) {   // [vorhanden, importiert/zweiter] je Fall für die Liste
  const art = f.art === 'anlage' ? 'anlage' : 'kunde';
  const best = id => { const x = hol(id); if (!x) return '<span class="mut">nicht mehr vorhanden</span>';
    if (art === 'kunde') return `${esc(kText(x))}${F.anschrift(x) ? `<br><small class="mut">${esc(F.anschrift(x))}</small>` : ''}`;
    const o = hol(x.objekt), k = F.kundeVon(x); return `${esc(aText(x))} <small class="mut">${esc(typName(x.typ))}</small><br><small class="mut">${esc([k?.name, o?.name].filter(Boolean).join(' › '))}</small>`; };
  if (f.bestand) return [best(f.kandidaten?.[0]), best(f.kandidaten?.[1])];
  const vorh = (f.kandidaten || []).filter(id => hol(id)), ik = f.import?.kunde || {}, an = f.import?.anlage;
  const links = vorh.length ? best(vorh[0]) + (vorh.length > 1 ? ` <small class="mut">+ ${vorh.length - 1} weitere</small>` : '') : '<span class="mut">–</span>';
  const rechts = art === 'kunde' ? `${esc(kText(ik))}${F.anschrift(ik) ? `<br><small class="mut">${esc(F.anschrift(ik))}</small>` : ''}`
    : `${esc(an?.typName || typName(an?.typ))}${an?.anr ? ' · ' + esc(an.anr) : ''}<br><small class="mut">${esc([ik.name, an?.objekt].filter(Boolean).join(' › '))}</small>`;
  return [links, rechts];
}
const quelleText = f => f.bestand ? `Bestand (Doppelsuche)<br><small class="mut">${esc(de(f.quelle?.datum || ''))}</small>`
  : `${esc(f.quelle?.datei || '')}<br><small class="mut">${esc(de(f.quelle?.datum || ''))}${(f.zeilen || []).length ? ` · Zeile ${esc(f.zeilen.join(', '))}` : ''}</small>`;
const statusMarke = f => f.status === 'erledigt' ? '<span class="marke grau">entschieden</span>' : '<span class="marke lila">offen</span>';
function listeHtml() {
  const alle = liste('klaerung'), n = alle.filter(k => k.status !== 'erledigt').length, s = klein(suchwort(Z.suche));
  const gruende = [...new Set(alle.flatMap(k => String(k.grund || '').split(' / ')).filter(Boolean))].sort(sortDe);
  const such = f => klein([f.grund, f.quelle?.datei, f.import?.kunde?.name, f.import?.kunde?.nr, ...(f.import?.kunde?.nrs || []), f.import?.anlage?.anr, f.import?.anlage?.objekt,
    ...(f.kandidaten || []).map(id => { const x = hol(id); return x ? [x.name, x.nr, x.bez, x.anr, hol(x.objekt)?.name].join(' ') : ''; })].join(' '));
  const L = alle.filter(f => (Z.status === 'alle' || (Z.status === 'erledigt' ? f.status === 'erledigt' : f.status !== 'erledigt')) && (!Z.art || f.art === Z.art)
    && (!Z.grund || String(f.grund || '').split(' / ').includes(Z.grund)) && (!s || s.split(/\s+/).every(w => such(f).includes(w))))
    .sort((x, y) => (x.status === 'erledigt') - (y.status === 'erledigt') || sortDe(y.quelle?.datum || '', x.quelle?.datum || '') || sortDe(x.grund, y.grund));
  const opt = (v, t, w) => `<option value="${esc(v)}" ${w === v ? 'selected' : ''}>${esc(t)}</option>`;
  // Lastenheft 16.12.2026 (G4): alle Felder der sichtbaren offenen Fälle gesammelt auf „vorhanden“ oder „importiert“ (eigene Werte bleiben)
  const offenL = L.filter(f => f.status !== 'erledigt'), stand = offenL.length && offenL.length <= 200 ? KL.wahlStand(wahlenVon(offenL)) : '';   // Stand nur bei überschaubarer Liste berechnen (Laufzeit)
  const alleK = offenL.length ? `<div class="schalterreihe" id="kl-alle" role="group" aria-label="Alle Felder der angezeigten Fälle"><span class="pw-name">Alle Felder:</span>${[['vorhanden', 'vorhanden'], ['importiert', 'importiert']].map(([w, t]) => `<button type="button" class="b schalter" data-a="klAlle" data-w="${w}" aria-checked="${stand === w}">${t}</button>`).join('')}<small class="mut" id="kl-alle-stand">${stand === 'gemischt' ? 'gemischt' : ''}${Z.eigeneBleiben ? ` · ${mehrzahl(Z.eigeneBleiben, 'Feld mit eigenem Wert bleibt', 'Felder mit eigenem Wert bleiben')}` : ''}</small></div>` : '';
  return `<div class="titelzeile"><h2>Klärungsliste <small class="mut">(<span id="kl-offen">${n}</span> offen)</small></h2><div class="knopfreihe"><button class="b" data-a="kundeZusammen">Kunden zusammenführen …</button><button class="b" data-a="klDoppel">Mögliche Doppel suchen</button></div></div>
    <p class="mut kl-erklaerung">Unklare Kunden und Anlagen aus dem Kundenlisten-Import und mögliche Doppel im Bestand. Je Fall: vorhanden und importiert nebeneinander, Feldwahl, dann entscheiden – Zusammenführen, nur einen behalten, beide behalten oder später.</p>
    ${Z.meldung ? `<p class="hinweis" id="kl-meldung">${esc(Z.meldung)}</p>` : ''}
    <div class="werkzeug"><input type="search" id="kl-suche" placeholder="Suchen ab 2 Zeichen: Kunde, Kunden-Nr., Objekt, Anlagennummer, Datei …" value="${esc(Z.suche)}" data-i="klSuche" aria-label="Klärungsfälle suchen">
      <select data-c="klArt" aria-label="Art">${opt('', 'Kunden und Anlagen', Z.art)}${opt('kunde', 'Kunden', Z.art)}${opt('anlage', 'Anlagen', Z.art)}</select>
      <select data-c="klGrund" aria-label="Grund">${opt('', 'Alle Gründe', Z.grund)}${gruende.map(g => opt(g, g, Z.grund)).join('')}</select>
      <select data-c="klStatus" aria-label="Status">${opt('offen', 'Offene', Z.status)}${opt('erledigt', 'Entschiedene', Z.status)}${opt('alle', 'Alle', Z.status)}</select></div>
    ${alleK}
    ${L.length ? `<div class="tabelle-rahmen"><table class="liste k-klaer"><thead><tr><th>Status</th><th>Art</th><th>Grund</th><th>Vorhanden</th><th>Importiert / zweiter Datensatz</th><th>Quelle</th><th></th></tr></thead><tbody>
      ${L.map(f => { const [l, r] = seitenText(f); return `<tr data-fall="${esc(f.id)}"><td>${statusMarke(f)}</td><td>${f.art === 'anlage' ? 'Anlage' : 'Kunde'}${f.bestand ? ' <small class="mut">(Bestand)</small>' : ''}</td>
        <td>${esc(f.grund || '')}</td><td>${l}</td><td>${r}</td><td>${quelleText(f)}</td><td class="aktion"><a class="b klein" href="#/vorgaenge/klaerung/${encodeURIComponent(f.id)}">Öffnen</a></td></tr>`; }).join('')}</tbody></table></div>`
      : `<p class="leer">${alle.length ? 'Kein Fall passt zu Filter und Suche.' : 'Keine Klärungsfälle.'}</p>`}`;
}

/** Feldschlüssel und aktuelle Wahl je Fall (wie in der Fallansicht: Vorgabe + eigene Wahl) für „Alle Felder“ (G4) */
function wahlenVon(faelle) {
  const c = ctx();
  return faelle.map(f => { try { const st = zustand(f.id), S = KL.seiten(f, c, { links: st.links }); return { id: f.id, keys: S.zeilen.map(z => z.key), wahl: { ...KL.standardWahl(S, { ziel: st.richtung === 'rechts' ? 'rechts' : 'links' }), ...st.wahl } }; }
    catch (e) { return { id: f.id, keys: [], wahl: {} }; } });   // Fall mit fehlenden Datensätzen: nichts zu setzen
}
A.klAlle = el => {
  const alle = liste('klaerung'), sichtbar = new Set($$('#haupt tr[data-fall]').map(tr => tr.dataset.fall)), F_ = alle.filter(f => sichtbar.has(f.id) && f.status !== 'erledigt');
  const r = KL.alleSetzen(wahlenVon(F_), el.dataset.w);
  for (const f of r.faelle) zustand(f.id).wahl = f.wahl;
  Z.eigeneBleiben = r.eigeneBleiben; UI.neuZeichnen();
};
// ---------------------------------------------------------------- Fallansicht
/** Dokumente (Server) und wartende Dateien je Anlage für die Historienprüfung zweier vorhandener Anlagen; null = nicht prüfbar */
function dokumente(fid, ids) {
  const c = Z.dok[fid]; if (c) return c.fertig ? c.n : undefined;
  Z.dok[fid] = { fertig: false };
  Promise.all(ids.map(async id => { try { const r = await dateienListe(id), w = (await warteschlange()).filter(x => x.anlage === id).length; return [id, (r?.liste || []).length + w]; } catch (e) { return [id, null]; } }))
    .then(l => { Z.dok[fid] = { fertig: true, n: Object.fromEntries(l) }; if (location.hash.includes(encodeURIComponent(fid)) || location.hash.includes(fid)) UI.neuZeichnen(); });
  return undefined;
}
function fallHtml(f) {
  const st = zustand(f.id), c = ctx(), S = KL.seiten(f, c, { links: st.links }), bestand = S.bestand, offen = f.status !== 'erledigt';
  let gesperrt = '', zielSeite = st.richtung === 'rechts' ? 'rechts' : 'links', dokOffen = false;
  if (bestand && S.art === 'anlage' && S.ids.links.anlage && S.ids.rechts.anlage) {
    const dok = dokumente(f.id, [S.ids.links.anlage, S.ids.rechts.anlage]); dokOffen = dok === undefined;
    const hl = KL.historie(S.ids.links.anlage, c.alle, dok, hol), hr = KL.historie(S.ids.rechts.anlage, c.alle, dok, hol);
    if (hl.length && hr.length) gesperrt = `Zusammenführen ist nicht möglich: Beide Anlagen haben eine eigene Historie (links: ${hl.join(', ')}; rechts: ${hr.join(', ')}). Möglich sind „Beide behalten“ oder eine der beiden kündigen („Nur links/rechts behalten“).`;
    else if (hl.length) { zielSeite = 'links'; st.zielFest = `Ziel ist die linke Anlage, weil nur sie Historie hat (${hl.join(', ')}).`; }
    else if (hr.length) { zielSeite = 'rechts'; st.zielFest = `Ziel ist die rechte Anlage, weil nur sie Historie hat (${hr.join(', ')}).`; }
    else st.zielFest = '';
    if (dokOffen && !gesperrt) gesperrt = 'Die Dokumente beider Anlagen werden noch geprüft …';
  } else st.zielFest = '';
  const wahl = { ...KL.standardWahl(S, { ziel: zielSeite }), ...st.wahl }, E = KL.ergebnis(S, wahl, { ziel: zielSeite });
  const kopfL = bestand ? 'Links (vorhanden)' : 'Vorhanden', kopfR = bestand ? 'Rechts (vorhanden)' : 'Importiert';
  const tL = bestand ? 'links' : 'vorhanden', tR = bestand ? 'rechts' : 'importiert';
  const bearb = (g, seite) => { const id = S.ids[seite]?.[g], gleich = S.ids.links?.[g] === S.ids.rechts?.[g]; if (seite === 'rechts' && gleich) return '';
    return id && (bestand || seite === 'links') && offen && F.darf(1) ? `<button class="b mini" data-a="klBearb" data-art="${g}" data-id="${esc(id)}" data-seite="${seite}">${KL.GRUPPE[g]} ${bestand && !gleich ? (seite === 'links' ? 'links ' : 'rechts ') : ''}bearbeiten</button>` : ''; };
  const zelle = (z, seite) => { const v = wert(z.feld, z[seite]); return v ? (z.diff ? `<mark class="ki-diff klaerung">${esc(v)}</mark>` : esc(v)) : '<span class="mut">–</span>'; };
  const radio = (z, v, t) => `<label class="radio"><input type="radio" name="kw-${esc(z.key)}" value="${v}" data-c="klWahl" data-k="${esc(z.key)}" ${wahl[z.key] === v ? 'checked' : ''} ${offen ? '' : 'disabled'}> ${t}</label>`;
  const eigen = z => { const w = wahl[z.key], ist = w && typeof w === 'object'; return `<label class="radio"><input type="radio" name="kw-${esc(z.key)}" value="eigen" data-c="klWahl" data-k="${esc(z.key)}" ${ist ? 'checked' : ''} ${offen ? '' : 'disabled'}> eigener Wert</label>
    <input type="text" class="kl-eigen" data-i="klEigen" data-k="${esc(z.key)}" value="${esc(ist ? (Array.isArray(w.eigen) ? w.eigen.join(', ') : w.eigen) : '')}" aria-label="${esc(z.label)}: eigener Wert" maxlength="200" ${offen ? '' : 'disabled'} ${ist ? '' : 'hidden'}>`; };
  const zeilen = S.gruppen.map(g => `<tr class="kl-gruppe"><td colspan="4"><b>${KL.GRUPPE[g]}</b>${(bearb(g, 'links') + bearb(g, 'rechts')) ? `<span class="kl-bearb">${bearb(g, 'links')}${bearb(g, 'rechts')}</span>` : ''}</td></tr>`
    + S.zeilen.filter(z => z.gruppe === g).map(z => `<tr data-k="${esc(z.key)}" class="${z.diff ? 'diff' : ''}"><td class="kl-feldname">${esc(z.label)}${z.adr ? ' <small class="mut">(Anschrift)</small>' : ''}</td>
      <td class="kl-l">${zelle(z, 'links')}</td><td class="kl-r">${zelle(z, 'rechts')}</td>
      <td class="kl-wahl"><div class="kl-wahl-in">${radio(z, 'links', tL)}${radio(z, 'rechts', tR)}${z.feld === 'nrs' ? radio(z, 'beide', 'beide') : ''}${eigen(z)}</div></td></tr>`).join('')).join('');
  const ziel = zielSeite === 'links' ? S.links : S.rechts;
  const ergebnis = S.gruppen.map(g => `<div class="kl-erg-gruppe"><h4>${KL.GRUPPE[g]}</h4><dl class="daten">${KL.FELDER[g].map(([k, label]) => {
    const v = wert(k, E[g][k]), anders = KL.wertText(E[g][k]) !== KL.wertText(ziel[g]?.[k]);
    return `<dt>${esc(label)}</dt><dd data-k="${g}.${k}">${v ? (anders ? `<mark class="ki-diff">${esc(v)}</mark>` : esc(v)) : '<span class="mut">–</span>'}</dd>`; }).join('')}</dl></div>`).join('');
  const knoepfe = offen ? KL.AKTIONEN.map(k => `<button class="b ${k === 'zusammen' ? 'primaer' : ''}" data-a="klAktion" data-k="${k}" ${k === 'zusammen' && gesperrt ? 'disabled aria-describedby="kl-sperre"' : ''}>${KL.aktionText(f, k)}</button>`).join('') : '';
  const varianten = !bestand && S.varianten.length ? `<details class="karte" id="kl-varianten" ${S.varianten.length > 1 ? 'open' : ''}><summary>Schreibweisen in der Datei (${S.varianten.length})</summary>
    <ul class="schlicht">${S.varianten.map(v => `<li>${esc(v.name || '–')}${v.nr ? ` · Kunden-Nr. ${esc(v.nr)}` : ''}${v.anschrift ? ` · ${esc(v.anschrift)}` : ''} <small class="mut">(Zeile ${esc(v.zeile)})</small></li>`).join('')}</ul></details>` : '';
  const izeilen = !bestand && S.art === 'kunde' && S.importZeilen.length ? `<div class="karte" id="kl-zeilen"><h3>Zeilen aus der Datei</h3><p class="mut klein">Beim Zusammenführen kommen diese Anlagen zum vorhandenen Kunden (erkannt nach denselben Regeln wie beim Import), bei „Nur Import übernehmen“ und „Beide behalten“ zum neuen Kunden.</p>
    <div class="tabelle-rahmen"><table class="liste k-klzeilen"><thead><tr><th>Zeile</th><th>Objekt</th><th>Typ</th><th>Anlagennummer</th><th>Techniker</th><th>Vertrag</th></tr></thead><tbody>
    ${S.importZeilen.map(r => `<tr><td>${esc(r.zeile)}</td><td>${esc(r.bez || '')}${r.sstr || r.sort ? `<br><small class="mut">${esc([r.sstr, r.sort].filter(Boolean).join(', '))}</small>` : ''}</td><td>${esc(r.aart || '')}</td><td>${esc(r.anr || '')}</td><td>${esc(r.tech || '')}</td><td>${esc(r.wtyp || '')}</td></tr>`).join('')}</tbody></table></div></div>` : '';
  const bestandInfo = bestand && S.art === 'kunde' ? `<div class="spalten kl-objekte">${['links', 'rechts'].map(s => { const kid = S.ids[s].kunde, ob = F.objekteVon(kid).map(x => x.objekt);
    return `<div class="karte"><h3>Objekte ${s === 'links' ? 'links' : 'rechts'} <span class="mut">(${ob.length})</span></h3><ul class="schlicht">${ob.map(o => `<li>${esc(o.name || '–')} <small class="mut">${liste('anlage', a => a.objekt === o.id).length} Anlage(n)</small></li>`).join('') || '<li class="mut">keine</li>'}</ul></div>`; }).join('')}</div>` : '';
  const kand = !bestand && S.kandidaten.length > 1 && offen ? `<label class="feld kl-kandidat"><span>Vorhandener ${S.art === 'kunde' ? 'Kunde' : 'Datensatz'} (${S.kandidaten.length} möglich)</span><select data-c="klKand">${S.kandidaten.map(k => `<option value="${esc(k.id)}" ${k.id === S.linksId ? 'selected' : ''}>${esc(k.text)}</option>`).join('')}</select></label>` : '';
  const richtung = bestand && offen ? `<fieldset class="feld kl-richtung"><legend>Zusammenführen in</legend>${['links', 'rechts'].map(s => `<label class="radio"><input type="radio" name="kl-richtung" value="${s}" data-c="klRichtung" ${zielSeite === s ? 'checked' : ''} ${st.zielFest ? 'disabled' : ''}> ${s === 'links' ? 'den linken Datensatz' : 'den rechten Datensatz'}</label>`).join('')}
    ${st.zielFest ? `<small class="mut" id="kl-zielfest">${esc(st.zielFest)}</small>` : '<small class="mut">Der andere bleibt als „zusammengeführt“ erhalten (ausgeblendet, nicht gelöscht).</small>'}</fieldset>` : '';
  const q = f.quelle || {};
  return `<p class="pfad"><a href="#/vorgaenge/klaerung">Klärungsliste</a> › Fall</p>
    <div class="titelzeile"><h2 id="kl-titel">${f.art === 'anlage' ? 'Anlage' : 'Kunde'}: ${esc(f.grund || 'Klärungsfall')}</h2>${statusMarke(f)}</div>
    <div class="karte kl-kopf"><dl class="daten"><dt>Herkunft</dt><dd>${bestand ? 'Mögliches Doppel im Bestand (Doppelsuche)' : `Import „${esc(q.datei || '')}“${(f.zeilen || []).length ? `, Zeile ${esc(f.zeilen.join(', '))}` : ''}`}</dd>
      <dt>Angelegt</dt><dd>${esc(de(q.datum || ''))}${q.von ? ` von ${esc(q.von)}` : ''}</dd>${S.meldungen.length ? `<dt>Hinweis</dt><dd class="rot">${esc(S.meldungen.join(' '))}</dd>` : ''}</dl>
      ${kand || richtung ? `<div class="raster kl-optionen">${kand}${richtung}</div>` : ''}
      ${!bestand && !S.linksId ? '<p class="hinweis">Kein vorhandener Datensatz mehr – möglich sind „Nur Import übernehmen“, „Beide behalten“ oder „Später“.</p>' : ''}</div>
    <div class="tabelle-rahmen"><table class="liste kl-feld" id="kl-felder"><thead><tr><th>Feld</th><th>${kopfL}</th><th>${kopfR}</th><th>Übernehmen</th></tr></thead><tbody>${zeilen}</tbody></table></div>
    <div class="karte" id="kl-ergebnis"><h3>Ergebnis beim Zusammenführen <small class="mut">(Vorschau${bestand ? `, Ziel: ${zielSeite === 'links' ? 'linker' : 'rechter'} Datensatz` : ''})</small></h3><div class="kl-erg">${ergebnis}</div>
      <p class="mut klein">Markiert: Werte, die sich am ${bestand ? 'Ziel' : 'vorhandenen Datensatz'} ändern. Anschriften ändern sich nur durch ausdrückliche Wahl.</p></div>
    ${bestandInfo}${varianten}${izeilen}
    ${offen ? `<div class="karte kl-aktionen" id="kl-aktionen"><h3>Entscheiden</h3><div class="knopfreihe">${knoepfe}</div>
      ${gesperrt ? `<p class="hinweis" id="kl-sperre">${esc(gesperrt)}</p>` : ''}<p class="mut klein">Vor dem Schreiben zeigt eine Zusammenfassung „Das passiert“ alle Änderungen. Geschrieben wird ganz oder gar nicht.</p></div>`
      : `<div class="karte ok" id="kl-entschieden"><h3>Entschieden</h3><p>${esc(f.entscheidung?.text || '')}</p><p class="mut">${esc(de(f.entscheidung?.datum || ''))}${f.entscheidung?.von ? ` · ${esc(f.entscheidung.von)}` : ''}</p></div>`}
    <div class="karte" id="kl-verlauf"><h3>Verlauf</h3><ul class="schlicht kl-verlauf">${[...(f.verlauf || [])].reverse().map(v => `<li><small class="mut">${esc(de(v.datum || ''))}${v.von ? ' · ' + esc(v.von) : ''}</small><br>${esc(v.was || '')}</li>`).join('') || '<li class="mut">–</li>'}</ul></div>
    <p class="weiterleiste"><a class="b" href="#/vorgaenge/klaerung">‹ Zur Klärungsliste</a>${naechster(f.id)}</p>`;
}
const naechster = fid => { const n = liste('klaerung', k => k.status !== 'erledigt' && k.id !== fid).sort((x, y) => sortDe(y.quelle?.datum || '', x.quelle?.datum || ''))[0]; return n ? `<a class="b" id="kl-naechster" href="#/vorgaenge/klaerung/${encodeURIComponent(n.id)}">Nächster offener Fall ›</a>` : ''; };

/** Unterreiter „Klärung“: Liste oder Fallansicht (kopf: Überschrift und Reiter der Vorgänge) */
export function klaerungAnsicht(el, kopf, fid = '') {
  if (!F.darfVerw('import')) { el.innerHTML = kopf + '<p class="hinweis">Für die Klärungsliste fehlt dir das Recht „Kundenliste importieren“.</p>'; return; }
  if (!fid) { el.innerHTML = kopf + listeHtml(); return; }
  const f = hol(fid);
  el.innerHTML = kopf + (f ? fallHtml(f) : '<p class="hinweis">Dieser Klärungsfall ist nicht (mehr) vorhanden.</p><p><a class="b" href="#/vorgaenge/klaerung">Zur Klärungsliste</a></p>');
}
/** Fallansicht #/vorgaenge/klaerung/<id> neu zeichnen (z. B. nach dem Bearbeiten eines Datensatzes) */
export function klaerungFall(id) { location.hash = '#/vorgaenge/klaerung/' + encodeURIComponent(id); UI.neuZeichnen(); }

const fallId = () => decodeURIComponent((location.hash.match(/^#\/vorgaenge\/klaerung\/([^/]+)/) || [])[1] || '');
const still = () => UI.neuZeichnen();
A.klSuche = el => tippen(Z, el.value, () => { if (!$('#kl-suche')) return; still(); const i = $('#kl-suche'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
A.klArt = el => { Z.art = el.value; still(); };
A.klGrund = el => { Z.grund = el.value; still(); };
A.klStatus = el => { Z.status = el.value; still(); };
A.klKand = el => { const st = zustand(fallId()); st.links = el.value; st.wahl = {}; still(); };
A.klRichtung = el => { const st = zustand(fallId()); st.richtung = el.value; st.wahl = {}; still(); };
A.klWahl = el => {
  const st = zustand(fallId()), k = el.dataset.k;
  if (el.value === 'eigen') { const t = el.closest('tr')?.querySelector('.kl-eigen'); st.wahl[k] = { eigen: t?.value ?? '' }; still(); el.closest('#haupt')?.querySelector(`.kl-eigen[data-k="${CSS.escape(k)}"]`)?.focus(); return; }
  st.wahl[k] = el.value; still();
};
A.klEigen = el => {   // Tippen wählt „eigener Wert“; nur die Vorschau wird neu gezeichnet (Fokus bleibt im Feld)
  const st = zustand(fallId()), k = el.dataset.k; st.wahl[k] = { eigen: el.value };
  const r = el.closest('tr')?.querySelector('input[type=radio][value="eigen"]'); if (r) r.checked = true;
  clearTimeout(A._kle); A._kle = setTimeout(() => { const f = hol(fallId()); if (!f) return; const tmp = document.createElement('div'); tmp.innerHTML = fallHtml(f); const neu = tmp.querySelector('#kl-ergebnis'), alt = $('#kl-ergebnis'); if (neu && alt) alt.replaceWith(neu); }, 150);
};
A.klBearb = el => {
  const id = el.dataset.id, art = el.dataset.art;
  if (art === 'anlage') import('./anlage.js').then(m => m.anlageBearbeiten(id));
  else import('./app.js').then(m => art === 'kunde' ? m.kundeBearbeiten(id) : m.objektBearbeiten(id));
};
A.klAktion = async el => {
  const fid = fallId(), f = hol(fid), k = el.dataset.k; if (!f) return;
  if (k === 'zusammen' && f.bestand && f.art === 'anlage' && !Z.dok[fid]?.fertig) { toast('Die Dokumente der Anlagen werden noch geprüft – bitte einen Moment warten.', 'fehler'); return; }
  const st = zustand(fid), opt = { wahl: { ...st.wahl }, links: st.links, richtung: st.richtung };
  const c = ctx({ dateien: Z.dok[fid]?.fertig ? Z.dok[fid].n : undefined });
  const P = KL.planen(f, k, opt, c);
  if (!P.ok) { toast(P.fehler, 'fehler'); return; }
  const titel = KL.aktionText(f, k);
  const ok = await dialog(`Das passiert: ${titel}`, `<ul class="kl-passiert" id="kl-passiert">${P.texte.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="mut klein">Geschrieben wird erst nach „${esc(titel)}“ – ganz oder gar nicht.</p>`, { okText: titel });
  if (!ok) return;
  const r = stapel(() => KL.entscheiden(hol(fid), k, opt, SPEICHER, ctx({ dateien: c.dateien })));
  if (!r.ok) { toast(r.fehler, 'fehler'); still(); return; }
  if (P.ops.some(o => o.id === 'katalog')) F.katalogAnwenden();   // eigener Anlagentyp aus den Zeilen angelegt
  delete Z.fall[fid]; delete Z.dok[fid];
  toast(k === 'spaeter' ? 'Zurückgestellt – der Fall bleibt offen.' : `${titel}: entschieden.`);
  still();
};
A.klDoppel = () => {
  const D = KL.doppelSuchen({ kunden: liste('kunde'), objekte: liste('objekt'), anlagen: liste('anlage'), klaerungen: liste('klaerung') });
  if (!D.length) { Z.meldung = 'Mögliche Doppel suchen: keine neuen möglichen Doppel gefunden.'; still(); return; }
  const r = stapel(() => anwenden(KL.doppelOps(D, ctx()), SPEICHER, {}));
  Z.meldung = r.ok ? `Mögliche Doppel suchen: ${D.length === 1 ? 'ein neuer Fall' : `${D.length} neue Fälle`} (${D.filter(d => d.art === 'kunde').length} Kunden, ${D.filter(d => d.art === 'anlage').length} Anlagen).` : r.fehler;
  Z.status = 'offen'; still();
};
