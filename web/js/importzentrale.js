// BMA Servicebuch – Unterreiter „Import & Zentrale“ (Entwurf 20.12.2026): Herstellerdateien an einer Stelle lesen, je Bereich mit dem Bestand
// abgleichen und übernehmen – im Vorgang (IBN, Anlagenänderung) in den Entwurf, an der Anlage direkt (kleinere Änderungen) bzw. über
// „Anlagenänderung starten“ (größere Änderungen: Melder, Ringteilnehmer, weitere Zentrale kommen hinzu oder entfallen).
// Offener Vorschlag: Feld iv_zentrale der Prüfung bzw. Anlage (Zentralen, Baugruppen, Netzteile, Geräte, erledigte Bereiche).
// Die Melder-, Ring- und Steuergruppenübernahme nutzt den bisherigen Import-Dialog (mit der hier gelesenen Datei).
import { A, UI, $, esc, de, jetztIso, uid, toast, mehrzahl } from './kern.js';
import { hol, speichere } from './speicher.js';
import * as F from './fach.js';
import * as SG from './steuergruppen.js';
import * as IA from './importabgleich.js';
import * as ZA from './zentralenausbau.js';
import * as NZ from './netzzentrale.js';
import { verlaufHtml, beginne } from './importverlauf.js';
import { steuerImportDialog } from './steuerimportui.js';
import { hauptzentraleSetzen, zentraleFelder, istBaugruppe, znrVon } from './geraete.js';

const SITZ = new Map();          // Anlage-Id → { P, dateien } – gelesene Datei dieser Sitzung (für Melder, Ringe, Steuergruppen)
const FLAGS = ['bestand', 'entwurf', 'geaendert', 'ergaenzt', 'entfernen', 'ersetzt'];
const sauber = e => Object.fromEntries(Object.entries(e || {}).filter(([k]) => !FLAGS.includes(k)));
const KAT_MARKE = { ok: ['gruen', '✓', 'im Katalog'], unsicher: ['gelb', '?', 'Katalog unsicher'], fehlt: ['grau', '✎', 'nicht im Katalog'] };
const STAND = { gleich: ['grau', 'gleich'], abweichend: ['gelb', 'abweichend'], neu: ['blau', 'neu'], fehlt: ['grau', 'nicht in der Datei'] };
const FELD = { hersteller: 'Hersteller', typ: 'Typ', sn: 'SN', sw: 'SW', artnr: 'Art.-Nr.', steckplatz: 'Steckplatz', prod: 'Produktion', anz: 'Akkus', ah: 'Ah', vds: 'VdS' };
const uText = U => U.map(u => `${FELD[u.feld] || u.feld} ${u.alt || '–'} → ${u.neu}`).join(', ');
/** Stand einer Zeile; weicht ein ausgefülltes Feld ab, entscheidet ein Haken je Zeile (b = Bereich), sonst bleibt die eigene Angabe (30.12.2026) */
const stand = (r, b, darf) => { const [f, t] = STAND[r.status], K = IA.konflikte(r), dazu = (r.unterschiede || []).filter(u => !u.geschuetzt && u.alt === '');
  return `<span class="marke ${f}">${t}</span>${dazu.length ? `<br><small class="mut">wird ergänzt: ${esc(uText(dazu))}</small>` : ''}${K.length ? darf ? `<label class="check klein iz-wahl"><input type="checkbox" data-izk="${esc(`${b}|${r.bestand.id}`)}"> aus der Datei: ${esc(uText(K))}</label>` : `<br><small class="mut">${esc(uText(K))}</small>` : ''}`; };

/** Kontext: Vorgang (Entwurf) oder Anlage (direkt) */
async function kontext(art, id) {
  const p = art === 'pruefung' ? hol(id) : null, a = hol(p ? p.anlage : id);
  const IB = p ? await import('./ibnanlage.js') : null;
  const gl = () => (p ? IB.listeEntwurf(p, 'geraeteliste', a).filter(x => !x.entfernen) : (a.geraeteliste || [])).filter(Boolean);
  const netz = () => (p ? IB.listeEntwurf(p, 'netz', a).filter(x => !x.entfernen) : (a.netz || [])).filter(Boolean);
  const melder = () => (p ? IB.entwurfGruppen(p, a) : F.gruppenVon(a)).flatMap(g => (g.melder || []).map(m => ({ mg: g.mg, nr: m.nr })));
  return { art, id, p, a, IB, gl, netz, melder, ziel: p ? { art: 'pruefung', id } : { art: 'anlage', id: a.id }, iv: (p || a).iv_zentrale || null,
    darf: p ? true : F.darf(1), stFrei: !p && (await import('./anlage.js')).steuerFrei(a) };
}

/** Vorschlag (iv_zentrale) aus einem gelesenen Import P */
function vorschlagAus(P, dateien, alt = null) {
  const zu = e => F.artikelZuordnen(e), B = P.baugruppen || [];   // Zentrale ohne Typ (Hekatron-XML): aus der Hauptrechner-Baugruppe ihrer Nummer
  P = { ...P, zentralen: (P.zentralen || []).map(z => { if (z.typ) { const zt = ZA.zentraleTyp(z, F.GERAETETYPEN, zu); return zt ? { ...z, marke: z.marke || zt.marke, typ: zt.typ } : z; } const t = ZA.zentraleAusBaugruppen(B.filter(b => String(b.znr ?? '1') === String(z.nr ?? '1')), F.GERAETETYPEN, zu); return t ? { ...z, marke: z.marke || t.marke, typ: t.typ, bez: z.bez || t.bez } : z; }) };
  const { netzgeraete } = importeNetz(P), haupt = alt?.haupt || ZA.hauptzentraleVorschlag(P.zentralen || [], P.geraete || []);
  const netz = SG.geraeteVorschlag([], P.akkus || [], { netzgeraete }).filter(g => g.ziel === 'netz');
  return { zeit: jetztIso(), dateien, fmt: P.fmt || '', zentralen: P.zentralen || [], baugruppen: P.baugruppen || [], netz, geraete: (P.geraete || []).filter(g => g && g.kat !== 'netzteil'),
    hinweise: P.hinweise || {}, haupt: haupt || null, erledigt: {} };
}
let importeNetz = () => ({ netzgeraete: [] });   // importe.js › zentralenNetz (beim ersten Lesen geladen)

/** Einträge eines Netzteil-Vorschlags wie „Übernehmen“ im Steuergruppen-Reiter */
const netzEintrag = (g, IB) => ({ ort: g.bez || 'Netzteil', ...(g.hersteller ? { hersteller: g.hersteller } : {}), ...(g.typ ? { typ: g.typ } : {}), ...(IB?.akkuVon ? IB.akkuVon(g.akkutyp) : g.akkutyp ? { akkutyp: g.akkutyp } : {}),
  ...(g.akkuanz ? { anz: String(g.akkuanz) } : {}), ...(g.ah ? { ah: String(g.ah).replace('.', ',') } : {}), ...(g.bg ? { bg: g.bg, znr: g.znr || '1' } : {}) });
const geraetEintrag = g => { const z = g.typ ? F.artikelZuordnen({ marke: g.hersteller || '', typ: g.typ }).treffer : null;
  return Object.fromEntries(Object.entries({ kat: g.kat || 'sonstige', unterart: g.unterart || '', bez: g.bez || z?.bez || 'Gerät', hersteller: z?.marke || g.hersteller || '', typ: z?.typ || g.typ || '', vds: z?.vds || '', anz: '1', ...(g.znr ? { znr: String(g.znr) } : {}) }).filter(([, v]) => v !== '')); };

/** Abgleich aller Bereiche gegen den Bestand */
function abgleich(K) {
  const iv = K.iv || {}, G = IA.geraeteAusImport(iv, e => F.artikelZuordnen(e), iv.haupt), GL = K.gl();
  const zen = IA.abgleichen('zentrale', GL.filter(g => g.kat === 'zentrale' && !istBaugruppe(g)), G.zentralen, { felder: ['hersteller', 'typ', 'sn', 'sw', 'artnr'] });
  const bg = IA.abgleichen('baugruppe', GL.filter(istBaugruppe), G.baugruppen, { felder: ['typ', 'artnr', 'sn', 'sw', 'steckplatz', 'prod'] });
  const netz = IA.abgleichen('netz', K.netz(), (iv.netz || []).map(g => netzEintrag(g, K.IB)), { felder: ['typ', 'anz', 'ah'] });
  const ger = IA.abgleichen('geraet', GL.filter(g => g.kat !== 'zentrale'), (iv.geraete || []).map(geraetEintrag), { felder: ['typ', 'vds'] });
  const sitz = SITZ.get(K.a.id), P = sitz?.P;
  const MI = P ? IA.melderAusImport(P) : [], mgs = new Set(MI.map(m => +m.mg));
  const mel = P ? IA.abgleichen('melder', K.melder(), MI).filter(r => r.status !== 'fehlt' || mgs.has(+r.bestand.mg)) : [];   // Teil-Dateien: nur Gruppen der Datei können entfallen
  const RT = P ? SG.ringTeilnehmer(P.teilnehmer) : [], tn = P && (K.a.teilnehmer || []).length ? IA.abgleichen('teilnehmer', K.a.teilnehmer, RT) : [];
  // Größere Änderung (nur an der Anlage): Melder neu/entfallen (Anlage hat schon Melder), neue Ringteilnehmer (Anlage hat schon eine Ringliste),
  // eine weitere Zentrale (die Geräteliste hat schon eine) – Entscheidung Timon 20.12.2026, Abgrenzung im Entwurf
  const gross = !K.p && IA.grosseAenderung({ melder: K.melder().length ? mel : [], teilnehmer: tn.filter(r => r.status === 'neu'), zentrale: zen.some(r => r.bestand) || GL.some(g => g.kat === 'zentrale' && !istBaugruppe(g)) ? zen.filter(r => r.status === 'neu') : [] });
  return { G, zen, bg, netz, ger, mel, RT, tn, P, gross };
}

/** Ansicht in el; art 'pruefung' (Entwurf eines Vorgangs) oder 'anlage' (Anlagentechnik) */
export async function importZentraleAnsicht(el, { art, id }) {
  const K = await kontext(art, id); if (!K.a) return;
  el.dataset.izArt = art; el.dataset.izId = id;
  const iv = K.iv, sitz = SITZ.get(K.a.id), R = iv ? abgleich(K) : null, an = !K.p;
  // Erklärungen zu Karten, Abgleich und Anlagenänderung stehen in der Hilfe (Wiki „bedienung-import“, Vorgabe 20.12.2026: große Erklärtexte in die Hilfe)
  const kopf = `<div class="titelzeile"><h3>Import &amp; Zentrale</h3>${await anleitung(K.a)}</div>
    <p class="mut" id="iz-kurz">Dateien der Zentrale wählen (auch mehrere) und je Karte übernehmen – Vorhandenes wird nicht doppelt angelegt.${an ? '' : ' Alles geht in den Entwurf dieses Vorgangs.'}</p>
    ${K.darf ? `<div class="iz-datei" id="iz-kopf"><input type="file" id="iz-datei" multiple accept=".csv,.txt,.xlsx,.xml,.docx,.pdf,.mdb,.zip,.xls" aria-label="Dateien der Zentrale wählen"> <label class="check"><input type="checkbox" id="mi-wr" checked> Melderalter aus der Betriebszeit berechnen</label></div>` : ''}
    ${iv ? `<p class="klein" id="iz-quelle"><b>${esc(iv.fmt || 'Import')}</b> · ${esc((iv.dateien || []).join(', '))} · gelesen ${esc(de(iv.zeit))}${K.darf ? ' <button class="b mini imtext" data-a="izVerwerfen">Vorschlag verwerfen</button>' : ''}</p>` : ''}`;
  if (!iv) { el.innerHTML = `${kopf}<p class="leer" id="iz-leer">Noch keine Datei gelesen.</p>${verlaufHtml(K.a, K.p, K.darf)}`; return; }
  const kn = (bereich, n, txt = 'Übernehmen') => { if (!K.darf) return ''; 
    return `<button class="b" data-a="izUebernehmen" data-b="${bereich}" data-n="${n}" ${n ? '' : 'disabled'}>${n ? `${txt} (${n})` : iv.erledigt?.[bereich] ? '✓ übernommen' : txt}</button>`; };
  const zahl = E => { const z = IA.zaehlen(E); return `<p class="kennzahlen klein"><span><b>${z.gleich}</b> gleich</span><span><b>${z.abweichend}</b> abweichend</span><span><b>${z.neu}</b> neu</span><span><b>${z.fehlt}</b> nicht in der Datei</span></p>`; };
  const offen = E => E.filter(r => r.status === 'neu' || (r.status === 'abweichend' && IA.ergaenzbar(r))).length;
  // Karte Meldegruppen und Melder (mit Ringen und Steuergruppen-Vorschlag über den bisherigen Dialog)
  const melKarte = `<section class="karte iz-karte" id="iz-melder"><h4>Meldegruppen, Melder, Ringe</h4>
    ${R.P ? `${zahl(R.mel)}<p class="klein mut">${mehrzahl(R.RT.length, 'Ringteilnehmer', 'Ringteilnehmer')}</p>`
      : '<p class="mut klein">Für Melder und Ringe die Datei bitte erneut wählen.</p>'}
    <div class="knopfreihe iz-fuss">${!K.darf ? '' : R.gross ? '<button class="b" data-a="izAenderung">Anlagenänderung starten</button>' : `<button class="b" data-a="izMelder" ${R.P ? '' : 'disabled'}>Ansehen und übernehmen …</button>`}</div>
    ${R.gross ? '<p class="hinweis klein" id="iz-gross">Größere Änderung: bitte in einer Anlagenänderung übernehmen, der Vorschlag geht mit.</p>' : ''}</section>`;
  // Karte Steuerungen (30.12.2026): geführter Import – offener Vorschlag (sgv) oder die gelesene Datei
  const SV = F.typInfo(K.a.typ).steuer ? await steuerVorschlag(K) : null, SN = SV ? steuerZahlen(K, SV) : null, sFrei = K.p || K.stFrei;
  const stKarte = F.typInfo(K.a.typ).steuer ? `<section class="karte iz-karte" id="iz-steuer"><h4>Steuerungen</h4>
    ${SN ? `<p class="kennzahlen klein"><span><b>${SN.zu}</b> schon vorhanden</span><span><b>${SN.neu}</b> neu</span></p><p class="klein mut">Vor dem Übernehmen siehst du jeden Unterschied zu deinen Angaben.</p>` : R.P ? '<p class="mut klein">Nichts Neues in der Datei.</p>' : '<p class="mut klein">Für Steuerungen die Datei bitte erneut wählen.</p>'}
    <div class="knopfreihe iz-fuss">${!K.darf ? '' : SN && !sFrei ? '<button class="b" data-a="izAenderung">Anlagenänderung starten</button>' : `<button class="b" data-a="izSteuer" ${SN ? '' : 'disabled'}>Ansehen und übernehmen …</button>`}</div></section>` : '';
  // Karte Zentrale und Baugruppen: je Zentrale ein Block
  const ZN = [...new Set([...R.G.zentralen.map(znrVon), ...R.G.baugruppen.map(znrVon)])].sort((x, y) => x.localeCompare(y, 'de', { numeric: true }));
  const katStatus = g => { const k = ZA.katalogStatus({ marke: g.hersteller, typ: g.typ, artnr: g.artnr }, e => F.artikelZuordnen(e)); const [f, z, t] = KAT_MARKE[k.status]; return `<span class="marke ${f}" title="${t}">${z}</span>`; };
  const zeileBg = r => { const g = r.neu || r.bestand; return `<tr><td>${esc(g.steckplatz || '')}</td><td>${esc(g.typ || '')}<br><small class="mut">${esc(g.bez || '')}</small></td><td>${esc(g.artnr || '')}</td><td>${esc(g.sn || '')}</td><td>${katStatus(g)}</td><td>${stand(r, 'zentrale', K.darf)}</td></tr>`; };
  const zenBlock = nr => { const z = R.zen.find(r => znrVon(r.neu || r.bestand) === nr), g = z ? (z.neu || z.bestand) : null, B = R.bg.filter(r => znrVon(r.neu || r.bestand) === nr);
    return `<div class="iz-zentrale" data-znr="${esc(nr)}"><div class="titelzeile"><b>Zentrale ${esc(nr)}${g ? ` – ${esc(g.typ || g.bez || '')}` : ''}</b>${g ? ` ${katStatus(g)} ${stand(z, 'zentrale', K.darf && !(R.gross && an))}` : ''}
      ${ZN.length > 1 && K.darf ? `<label class="check klein"><input type="radio" name="iz-haupt" value="${esc(nr)}" ${String(iv.haupt) === nr ? 'checked' : ''}> Hauptzentrale</label>` : ''}</div>
      ${B.length ? `<div class="tabelle-rahmen"><table class="liste eng"><thead><tr><th>Steckplatz</th><th>Baugruppe</th><th>Art.-Nr.</th><th>SN</th><th>Katalog</th><th>Stand</th></tr></thead><tbody>${B.map(zeileBg).join('')}</tbody></table></div>` : '<p class="mut klein">Keine Baugruppen in der Datei.</p>'}</div>`; };
  const nZen = offen(R.zen) + offen(R.bg);
  const zenKarte = `<section class="karte iz-karte" id="iz-zentrale"><h4>Zentrale und Baugruppen</h4>${zahl([...R.zen, ...R.bg])}
    ${ZN.length ? ZN.map(zenBlock).join('') : '<p class="mut klein">Die Datei enthält keine Angaben zur Zentrale.</p>'}
    <div class="knopfreihe iz-fuss">${kn('zentrale', R.gross && an ? offen(R.bg) : nZen)}${K.darf ? '<button class="b" data-a="izBaugruppeNeu">＋ Baugruppe aus Katalog</button>' : ''}</div>
    <p class="mut klein">✓ im Katalog · ? Katalog unsicher (bitte am Typschild prüfen) · ✎ nicht im Katalog – nach der Übernahme in der Geräteliste anpassen.</p></section>`;
  const tab = (E, sp, b) => E.length ? `<div class="tabelle-rahmen"><table class="liste eng"><thead><tr>${sp.map(s => `<th>${s[1]}</th>`).join('')}<th>Stand</th></tr></thead><tbody>${E.map(r => { const g = r.neu || r.bestand; return `<tr>${sp.map(([k]) => `<td>${esc(g[k] ?? '')}</td>`).join('')}<td>${stand(r, b, K.darf)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="mut klein">Nichts in der Datei.</p>';
  const bed = iv.hinweise?.netzteil || [];
  const netzKarte = F.typInfo(K.a.typ).netz ? `<section class="karte iz-karte" id="iz-netz"><h4>Netzteile und Akkus</h4>${zahl(R.netz)}${tab(R.netz.filter(r => r.status !== 'fehlt'), [['ort', 'Ort'], ['typ', 'Typ'], ['anz', 'Akkus'], ['ah', 'Ah']], 'netz')}
    ${bed.length ? `<p class="hinweis klein" id="iz-bedarf">${mehrzahl(bed.length, 'Koppler braucht', 'Koppler brauchen')} eine Fremdversorgung: ${esc(bed.slice(0, 6).map(x => `${x.typ} (Ring ${x.ring}/${x.adresse})`).join(', '))}${bed.length > 6 ? ' …' : ''}. Netzteil im Reiter „Ringe“ am Modul anlegen.</p>` : ''}
    <div class="knopfreihe iz-fuss">${kn('netz', offen(R.netz))}</div></section>` : '';
  const gerKarte = `<section class="karte iz-karte" id="iz-geraete"><h4>Geräte und Feuerwehrperipherie</h4>${zahl(R.ger)}${tab(R.ger.filter(r => r.status !== 'fehlt'), [['bez', 'Bezeichnung'], ['typ', 'Typ'], ['unterart', 'Unterart']], 'geraete')}
    <div class="knopfreihe iz-fuss">${kn('geraete', offen(R.ger))}</div></section>`;
  el.innerHTML = `${kopf}${(sitz?.P?.hin || []).length ? `<details class="klein"><summary>Hinweise zur Datei (${sitz.P.hin.length})</summary>${sitz.P.hin.map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}</details>` : ''}
    <div class="iz-karten">${melKarte}${stKarte}${zenKarte}${netzKarte}${gerKarte}</div>${verlaufHtml(K.a, K.p, K.darf)}`;
}
async function anleitung(a) { try { const W = await import('./wiki.js'); return W.anleitungLink(W.anleitungFuer(a.hersteller, a.modell)); } catch { return ''; } }
const wurzel = el => el.closest('[data-iz-art]') || $('[data-iz-art]');
const neu = () => UI.neuZeichnen();
const kText = (s, n) => n ? mehrzahl(n, s[0], s[1]) : '';

document.addEventListener('change', async e => {
  if (e.target.id !== 'iz-datei') return;
  const w = wurzel(e.target), files = [...e.target.files]; if (!w || !files.length) return;
  try { toast(`${await dateienEinlesen(w.dataset.izArt, w.dataset.izId, files, w)} gelesen.`); neu(); }
  catch (err) { toast(err.message || String(err), 'fehler'); }
});
/** Dateien der Zentrale lesen und als Vorschlag ablegen (Karten in „Import & Zentrale“) → Name des Formats; w: Bereich mit „Melderalter berechnen“ */
export async function dateienEinlesen(art, id, files, w = document.createElement('div')) {
  const K = await kontext(art, id); w._aid = K.a.id;
  const I = await import('./importe.js'); importeNetz = I.zentralenNetz;
  const P = await I.dateienLesen(files, w, K.netz());
  if (!P) throw new Error('Datei nicht erkannt.');
  SITZ.set(K.a.id, { P, dateien: files.map(f => f.name) });
  speichere(K.ziel.art, K.ziel.id, { iv_zentrale: vorschlagAus(P, files.map(f => f.name), K.iv) });
  return P.fmt || 'Datei';
}
// Haken „aus der Datei“: Knopf der Karte zählt mit
document.addEventListener('change', e => { const c = e.target.closest?.('[data-izk]'), k = c?.closest('.iz-karte'), b = k?.querySelector('[data-a="izUebernehmen"]'); if (!b) return;
  const n = +b.dataset.n + k.querySelectorAll('[data-izk]:checked').length; b.disabled = !n; b.textContent = n ? `Übernehmen (${n})` : 'Übernehmen'; });
A.izVerwerfen = async el => { const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId); SITZ.delete(K.a.id); speichere(K.ziel.art, K.ziel.id, { iv_zentrale: null }); neu(); };
document.addEventListener('change', async e => { const el = e.target; if (el.name !== 'iz-haupt') return; const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId); speichere(K.ziel.art, K.ziel.id, { iv_zentrale: { ...K.iv, haupt: el.value } }); neu(); });   // Hauptzentrale
A.izMelder = async el => {
  const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId), P = SITZ.get(K.a.id)?.P; if (!P) return toast('Bitte die Datei erneut wählen.', 'fehler');
  const { melderImportDialog } = await import('./importe.js'); await melderImportDialog(K.a.id, K.p ? K.id : '', P, SITZ.get(K.a.id).dateien);
  const K2 = await kontext(K.art, K.id); if (K2.iv) speichere(K.ziel.art, K.ziel.id, { iv_zentrale: { ...K2.iv, erledigt: { ...(K2.iv.erledigt || {}), melder: true } } });
};
/** Steuerungen, die zu übernehmen sind: der offene Vorschlag, sonst aus der gelesenen Datei; null = nichts */
async function steuerVorschlag(K) {
  const r = K.p || K.a; if (r.sgv?.gruppen?.length) return r.sgv;
  const sitz = SITZ.get(K.a.id); if (!sitz?.P) return null;
  const I = await import('./importe.js'), v = I.vorschlagVon(sitz.P, { mitGruppen: true, steuer: K.p ? I.steuerVorhanden(K.p, K.a) : K.a.steuer || [], sgi: r.sgi });
  return v?.gruppen?.length ? { ...v, geraete: r.sgv?.geraete || [], dateien: sitz.dateien } : null;
}
const steuerZahlen = (K, v) => { const Z = v.zuordnung || [], zu = Z.filter(z => z.wahl === 'zu').length; return { zu, neu: v.gruppen.length - zu }; };
A.izSteuer = async el => {
  const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId), v = await steuerVorschlag(K); if (!v) return toast('Bitte die Datei erneut wählen.', 'fehler');
  if ((K.p || K.a).sgv !== v) speichere(K.ziel.art, K.ziel.id, { sgv: v });
  await steuerImportDialog(K.p ? K.IB.sgZiel() : (await import('./anlage.js')).sgZiel(K.a)); neu();
};
A.izAenderung = async el => {
  const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId);
  const pid = await (await import('./ibn.js')).aenderungStarten(K.a.id, { titel: 'Daten der Zentrale übernehmen' }); if (!pid) return;
  if (K.iv) speichere('pruefung', pid, { iv_zentrale: { ...K.iv, erledigt: {} } });   // Vorschlag geht in den neuen Vorgang mit
  (await import('./ibnanlage.js')).iaReiterSetzen('import');
};
A.izBaugruppeNeu = async el => {
  const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId), vor = { kat: 'zentrale', unterart: 'Baugruppe', znr: String(K.iv?.haupt || '1'), anz: '1' };
  if (K.p) return K.IB.listeDialog('geraeteliste', '', null, vor);
  const AN = await import('./anlage.js'); return AN.listenDialog('geraeteliste', 'Baugruppe der Zentrale', AN.GLF, -1, vor);
};
A.izUebernehmen = async el => {
  const w = wurzel(el), K = await kontext(w.dataset.izArt, w.dataset.izId), R = abgleich(K), b = el.dataset.b, an = !K.p, M = beginne(K.ziel.id);
  const datei = new Set([...w.querySelectorAll('[data-izk]:checked')].map(c => c.dataset.izk)), ausDatei = r => datei.has(`${b}|${r.bestand?.id}`);
  const offenE = E => E.filter(r => r.status === 'neu' || (r.status === 'abweichend' && (IA.ergaenzbar(r) || ausDatei(r))));
  let was = '';
  if (b === 'zentrale' || b === 'geraete') {
    const vorher = K.gl().map(sauber), L = vorher.map(x => ({ ...x })), E = b === 'zentrale' ? [...(R.gross && an ? [] : offenE(R.zen)), ...offenE(R.bg)] : offenE(R.ger);
    let n = 0, m = 0;
    for (const r of E) { if (r.status === 'neu') { L.push({ id: uid('g').slice(0, 12), ...r.neu }); n++; } else { const e = IA.uebernehmen(r, ausDatei(r)), i = L.findIndex(x => String(x.id) === String(r.bestand.id)); if (i >= 0) { L[i] = sauber(e); m++; } } }
    const hz = b === 'zentrale' && K.iv?.haupt ? L.find(x => x.kat === 'zentrale' && !istBaugruppe(x) && znrVon(x) === String(K.iv.haupt)) : null;
    const L2 = b === 'zentrale' ? hauptzentraleSetzen(L, hz?.id) : L;
    listeSchreiben(K, 'geraeteliste', vorher, L2, b === 'zentrale' ? zentraleFelder(K.a, L2) : {});
    if (b === 'zentrale') { const N = K.netz().map(sauber), N2 = NZ.ausImport(N, L2); if (N2 !== N) listeSchreiben(K, 'netz', N, N2, {}); }   // Netzgeräte, die vor ihrer Zentrale übernommen wurden
    was = [kText(['neuer Eintrag', 'neue Einträge'], n), kText(['Eintrag ergänzt', 'Einträge ergänzt'], m)].filter(Boolean).join(', ') || 'nichts geändert';
  } else if (b === 'netz') {
    const vorher = K.netz().map(sauber), L = vorher.map(x => ({ ...x })); let n = 0;
    for (const r of offenE(R.netz)) { if (r.status === 'neu') { L.push({ id: uid('n').slice(0, 12), ...r.neu }); n++; } else { const i = L.findIndex(x => String(x.id) === String(r.bestand.id)); if (i >= 0) L[i] = sauber(IA.uebernehmen(r, ausDatei(r))); } }
    listeSchreiben(K, 'netz', vorher, NZ.ausImport(L, K.gl()), {}); was = kText(['Netzteil', 'Netzteile'], n) || 'Netzteile ergänzt';
  }
  const iv = { ...K.iv, erledigt: { ...(K.iv?.erledigt || {}), [b]: true } };
  speichere(K.ziel.art, K.ziel.id, { iv_zentrale: iv });
  M.ende({ art: K.ziel.art, dateien: K.iv?.dateien || [], was: `${{ zentrale: 'Zentrale/Baugruppen', netz: 'Netzteile', geraete: 'Geräte' }[b]}: ${was}` });
  toast(`${{ zentrale: 'Zentrale und Baugruppen', netz: 'Netzteile', geraete: 'Geräte' }[b]}: ${was}${an ? ' (direkt in der Anlage)' : ' (im Entwurf)'}.`); neu();
};
/** Liste speichern: an der Anlage ganz (je Id abgeglichen), im Vorgang als Entwurfsfelder el_<liste>_<id> (Bestand geändert: ersetzt) */
function listeSchreiben(K, liste, vorher, nachher, dazu) {
  if (!K.p) { speichere('anlage', K.a.id, { [liste]: nachher, ...dazu }); return; }
  const B = new Map(K.IB.listeEntwurf(K.p, liste, K.a).map(x => [String(x.id), x])), f = {};
  for (const e of nachher) { const v = vorher.find(x => String(x.id) === String(e.id)); if (v && JSON.stringify(v) === JSON.stringify(e)) continue; const b = B.get(String(e.id));
    f[`el_${liste}_${e.id}`] = b && (b.bestand || b.geaendert) ? { ...e, ersetzt: true } : e; }
  if (Object.keys(f).length) speichere('pruefung', K.p.id, f);
}
