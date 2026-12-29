// BMA Servicebuch – Karte „Steuergruppen: Import und Anlage“ (Auftrag 15.12.2026, Paket P2): gemeinsam für die Inbetriebnahme (Feld sgv der Prüfung,
// ibnanlage.js, P2.3) und Anlagentechnik › Steuergruppen (Feld sgv der Anlage, anlage.js, P2.4).
// Links die Gruppen aus dem Import (Zusammenlegen, Aufteilen, Verschieben), rechts die vorhandenen Steuergruppen; je Gruppe eine Zuordnung
// („neu anlegen“, „zu bestehender Gruppe <X>“, „ignorieren“). Erst „Übernehmen“ setzt alle Zuordnungen um – was das heißt, bestimmt das Ziel:
// ziel = { art: 'pruefung'|'anlage', id, vorhandene: r => [Steuergruppen mit id], uebernehmen: r => … }.
// Die Karte zeigt immer das zuletzt gezeichnete Ziel; die Aktionen (A.sg…) arbeiten auf diesem Ziel.
// Das Modul merkt sich das zuletzt gezeichnete Ziel in ZIEL – es gibt je Seite nur eine Karte.
import { A, UI, $$, esc, frage, toast } from './kern.js';
import { anleitungA } from './wiki.js';
import { hol, speichere } from './speicher.js';
import * as SG from './steuergruppen.js';
import * as SA from './steuerarten.js';

let ZIEL = null;
export const sgLeer = v => !v || (!(v.gruppen || []).length && !(v.geraete || []).length);
const artOptionen = (arten, w) => { const o = a => `<option ${a === w ? 'selected' : ''}>${esc(a)}</option>`, da = arten.some(g => g.werte.includes(w)); return `${w && !da ? o(w) : ''}${arten.map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(o).join('')}</optgroup>`).join('')}`; };
const zeilenVon = o => (Array.isArray(o) ? o : String(o ?? '').split(/\r?\n/)).map(z => String(z ?? '').trim()).filter(Boolean);
/** vorhandene Steuergruppen des Ziels (nur mit Id) und wirksame Zuordnung des Vorschlags r.sgv */
export function sgAbgleich(ziel, r) {
  const v = r?.sgv || {}, H = (ziel.vorhandene(r) || []).filter(x => x && x.id != null && String(x.id) !== '');
  return { H, ...SG.zuordnungWirksam(v.gruppen || [], H, v.tn || [], v.zuordnung || []) };
}
const sgListe = L => L.length ? `<ul class="sg-orte">${L.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : '<span class="mut">–</span>';
const marke = h => h.ergaenzt ? '<span class="marke grau">Bestand · ergänzt</span>' : h.bestand ? '<span class="marke grau">Bestand</span>' : h.entwurf ? '<span class="marke gruen">Entwurf</span>' : '';
/** Karte #sg-vorschlag zum Datensatz r (Prüfung oder Anlage). o: { arten (Steuerungsarten in Gruppen, steuerdialog.js › artWahl), mitGruppen, geraeteHtml (Geräte-Vorschläge, nur IBN) } */
export function sgKarte(ziel, r, { arten = [], mitGruppen = true, geraeteHtml = '' } = {}) {
  const v = r?.sgv; if (sgLeer(v) || (!mitGruppen && !geraeteHtml)) return '';
  ZIEL = ziel;
  const tn = v.tn || [], keys = SG.schluessel(tn), nach = new Map(keys.map((k, i) => [k, tn.filter(t => t && typeof t === 'object')[i]])), G = mitGruppen ? v.gruppen || [] : [];
  const AB = G.length ? sgAbgleich(ziel, r) : { H: [], zuordnung: [], nurAnlage: [] }, HN = new Map(AB.H.map(h => [String(h.id), h]));
  const tnZeile = (g, k) => { const t = nach.get(k) || {}, info = [t.ring ? `Ring ${t.ring}` : '', t.adresse, t.typ, t.mg != null && t.mg !== '' ? `MG ${t.mg}` : t.zone].filter(Boolean).join(' · ');
    return `<li><span><label class="check"><input type="checkbox" data-sgm="${esc(k)}"> ${esc(t.ort || t.adresse || k)}</label> <small class="mut">${esc(info)}</small></span>${G.length > 1 ? `<select data-c="sgVerschieben" data-sgk="${esc(k)}" aria-label="${esc(t.ort || k)} in eine andere Gruppe verschieben"><option value="">verschieben nach …</option>${G.filter(x => x !== g).map(x => `<option value="${esc(x.id)}">${esc(x.gruppe)}</option>`).join('')}</select>` : ''}</li>`; };
  // 3.4 B4: als ÜE-Meldung erkannte Steuerung einer Übertragungseinrichtung zuordnen (Auswahl, nichts automatisch)
  const UE = ziel.ueGeraete ? ziel.ueGeraete(r) : [];
  const ueWahl = g => `<select data-c="sgGruppe" data-id="${esc(g.id)}" data-f="ue" aria-label="Übertragungseinrichtung der Meldung"><option value="">– welche ÜE? –</option>${UE.map(u => `<option value="${esc(u.id)}" ${g.ue === u.id ? 'selected' : ''}>ÜE ${esc(u.bez || u.typ || u.id)}</option>`).join('')}</select>`;
  // 29.12.2026: was der Import über die Gruppe weiß – erst mit „Übernehmen“ gespeichert, an vorhandenen Gruppen nur in leere Felder
  const angaben = g => { const x = SG.angabenVon(g.mitglieder.map(k => nach.get(k)).filter(Boolean)), T = [x.nr ? `Nr. ${x.nr}` : '', x.znr && x.znr !== '1' ? `Zentrale ${x.znr}` : '', SA.ausgangText(x), x.anschluss, x.durch ? `ausgelöst durch ${x.durch}` : ''].filter(Boolean);
    return T.length ? `<p class="sg-angaben klein">${esc(T.join(' · '))}</p>` : ''; };
  const hName = h => `${h.gruppe || '–'}${h.entwurf ? ' (Entwurf)' : ''}`;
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
  const vorhanden = AB.H.length ? `<div class="sg-vorhanden"><h4>Vorhandene Steuergruppen</h4><ul class="sg-liste">${AB.H.filter(h => !AB.nurAnlage.includes(String(h.id))).map(h => `<li><strong>${esc(h.gruppe || '–')}</strong> ${marke(h)}<small class="mut">${esc([h.nr ? `Nr. ${h.nr}` : '', SA.artVon(h)].filter(Boolean).join(' · '))}${h.anz != null && h.anz !== '' ? ` · Anzahl ${esc(h.anz)}` : ''}</small>${sgListe(zeilenVon(h.orte))}</li>`).join('')}</ul>
      ${AB.nurAnlage.length ? `<div id="sg-nur-anlage"><p class="mut klein">Nicht im Import – bleibt unverändert (z. B. Steuerung direkt an der Zentrale)</p><ul class="sg-liste">${AB.nurAnlage.map(id => HN.get(id)).map(h => `<li><strong>${esc(h.gruppe || '–')}</strong> <small class="mut">${esc([h.nr ? `Nr. ${h.nr}` : '', SA.artVon(h)].filter(Boolean).join(' · '))}${h.anz != null && h.anz !== '' ? ` · Anzahl ${esc(h.anz)}` : ''}</small>${sgListe(zeilenVon(h.orte))}</li>`).join('')}</ul></div>` : ''}</div>` : '';
  const gruppen = G.length ? `<div class="sg-abgleich"><div class="sg-import"><h4>Aus dem Import</h4><ul class="sg-liste">${G.map(g => `<li class="sg-gruppe" data-sgg="${esc(g.id)}"><div class="sg-kopf"><input type="checkbox" data-sgwahl="${esc(g.id)}" aria-label="Gruppe ${esc(g.gruppe)} wählen">
      <input data-c="sgGruppe" data-id="${esc(g.id)}" data-f="gruppe" value="${esc(g.gruppe)}" maxlength="80" aria-label="Name der Steuergruppe">
      <select data-c="sgGruppe" data-id="${esc(g.id)}" data-f="art" aria-label="Steuerungsart">${artOptionen(arten, g.art)}</select>
      <span class="marke grau" title="Teilnehmer">${g.mitglieder.length}</span>${SA.istUebertragung(g) && UE.length ? ueWahl(g) : ''}</div>${angaben(g)}${zuordnung(g)}<ul class="sg-mitglieder">${g.mitglieder.map(k => tnZeile(g, k)).join('')}</ul></li>`).join('')}</ul></div>${vorhanden}</div>
    <label class="check"><input type="checkbox" id="sg-anzorte" data-c="sgAnzOrte" ${v.anzOrte ? 'checked' : ''}> Anzahl und Orte ergänzen (bei „zu bestehender Gruppe“)</label>
    <div class="knopfreihe"><button class="b" data-a="sgZusammen" title="angehakte Gruppen zu einer zusammenlegen">Zusammenlegen</button><button class="b" data-a="sgAufteilen" title="angehakte Teilnehmer einer Gruppe in eine neue Gruppe">Aufteilen</button><button class="b primaer" data-a="sgUebernehmen">Übernehmen</button><button class="b gefahr" data-a="sgVerwerfen">Verwerfen</button></div>` : '';
  return `<div class="karte" id="sg-vorschlag"><h3>${G.length ? 'Steuergruppen: Import und Anlage' : 'Vorschlag aus dem Import'} <small class="mut">${esc(v.fmt || 'Import')}</small></h3>
    ${G.length ? `<p class="mut klein">Je Gruppe „neu anlegen“, „zu bestehender Gruppe“ oder „ignorieren“ wählen; erst „Übernehmen“ setzt alles um. ${anleitungA('bedienung-import')}</p>` : ''}${gruppen}${geraeteHtml}</div>`;
}
/** Vorschlag des Ziels speichern (leer → null) und neu zeichnen */
export const sgSpeichern = v => { if (!ZIEL) return; speichere(ZIEL.art, ZIEL.id, { sgv: sgLeer(v) ? null : v }); UI.neuZeichnen(); };
const sgv = () => ZIEL ? hol(ZIEL.id)?.sgv : null;
const sgGruppen = f => { const v = sgv(); if (v) sgSpeichern({ ...v, gruppen: f(v.gruppen || []) }); };
const angehakt = sel => $$(`#sg-vorschlag ${sel}:checked`);
A.sgZusammen = () => { const ids = angehakt('[data-sgwahl]').map(c => c.dataset.sgwahl); if (ids.length < 2) { toast('Bitte mindestens zwei Gruppen anhaken.'); return; } sgGruppen(v => SG.zusammenlegen(v, ids)); };
A.sgAufteilen = () => {
  const C = angehakt('[data-sgm]'), gs = [...new Set(C.map(c => c.closest('[data-sgg]').dataset.sgg))];
  if (gs.length !== 1) { toast(gs.length ? 'Bitte nur Teilnehmer einer Gruppe anhaken.' : 'Bitte die Teilnehmer anhaken, die eine neue Gruppe bilden.'); return; }
  sgGruppen(v => SG.aufteilen(v, gs[0], C.map(c => c.dataset.sgm)));
};
A.sgVerschieben = el => { if (el.value) sgGruppen(v => SG.verschieben(v, el.dataset.sgk, el.value)); };
A.sgGruppe = el => { const w = el.value.trim(); if (el.dataset.f === 'gruppe' && !w) { toast('Die Steuergruppe braucht einen Namen.'); UI.neuZeichnen(); return; } sgGruppen(v => v.map(g => g.id === el.dataset.id ? { ...g, [el.dataset.f]: w } : g)); };
A.sgWahl = el => { const v = sgv(); if (!v) return; const [wahl, ...z] = el.value.split(':'), ziel = z.join(':');
  sgSpeichern({ ...v, zuordnung: [...(v.zuordnung || []).filter(x => x.vid !== el.dataset.id), { vid: el.dataset.id, wahl, ...(wahl === 'zu' ? { ziel } : {}) }] }); };
A.sgAnzOrte = el => { const v = sgv(); if (v) sgSpeichern({ ...v, anzOrte: !!el.checked }); };
A.sgUebernehmen = () => { if (ZIEL) { const r = hol(ZIEL.id); if (r?.sgv?.gruppen?.length) ZIEL.uebernehmen(r); } };
A.sgVerwerfen = async () => { if (!await frage('Vorschlag verwerfen', 'Den Vorschlag der Steuergruppen verwerfen? Es wird keine Steuergruppe angelegt.', 'Verwerfen')) return; const v = sgv(); if (v) sgSpeichern({ ...v, gruppen: [] }); };
