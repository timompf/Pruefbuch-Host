// BMA Servicebuch – Karte „Steuerungen aus dem Import“ (Auftrag 15.12.2026, Paket P2): gemeinsam für Vorgänge (Feld sgv der Prüfung, ibnanlage.js) und
// Anlagentechnik › Steuergruppen (Feld sgv der Anlage, anlage.js). Hier werden die Gruppen der Datei geordnet (Zusammenlegen, Aufteilen, Verschieben, Name, Art);
// „Übernehmen …“ öffnet den geführten Import (30.12.2026, steuerimportui.js): Zuordnen, Unterschiede, Zusammenfassung. Was Übernehmen heißt, bestimmt das Ziel:
// ziel = { art: 'pruefung'|'anlage', id, vorhandene: r => [Steuergruppen mit id], uebernehmen: (r, zuordnung, wahl) => … }.
// Das Modul merkt sich das zuletzt gezeichnete Ziel in ZIEL – es gibt je Seite nur eine Karte.
import { A, UI, $$, esc, frage, toast } from './kern.js';
import { anleitungLink } from './wiki.js';
import { hol, speichere } from './speicher.js';
import * as SG from './steuergruppen.js';
import * as SA from './steuerarten.js';
import { steuerImportDialog } from './steuerimportui.js';

let ZIEL = null;
export const sgLeer = v => !v || (!(v.gruppen || []).length && !(v.geraete || []).length);
const artOptionen = (arten, w) => { const o = a => `<option ${a === w ? 'selected' : ''}>${esc(a)}</option>`, da = arten.some(g => g.werte.includes(w)); return `${w && !da ? o(w) : ''}${arten.map(g => `<optgroup label="${esc(g.name)}">${g.werte.map(o).join('')}</optgroup>`).join('')}`; };
/** Karte #sg-vorschlag zum Datensatz r (Prüfung oder Anlage). o: { arten (Steuerungsarten in Gruppen, steuerdialog.js › artWahl), mitGruppen, geraeteHtml (Geräte-Vorschläge, nur IBN) } */
export function sgKarte(ziel, r, { arten = [], mitGruppen = true, geraeteHtml = '' } = {}) {
  const v = r?.sgv; if (sgLeer(v) || (!mitGruppen && !geraeteHtml)) return '';
  ZIEL = ziel;
  const tn = v.tn || [], keys = SG.schluessel(tn), nach = new Map(keys.map((k, i) => [k, tn.filter(t => t && typeof t === 'object')[i]])), G = mitGruppen ? v.gruppen || [] : [];
  const tnZeile = (g, k) => { const t = nach.get(k) || {}, info = [t.ring ? `Ring ${t.ring}` : '', t.adresse, t.typ, t.mg != null && t.mg !== '' ? `MG ${t.mg}` : t.zone].filter(Boolean).join(' · ');
    return `<li><span><label class="check"><input type="checkbox" data-sgm="${esc(k)}"> ${esc(t.ort || t.adresse || k)}</label> <small class="mut">${esc(info)}</small></span>${G.length > 1 ? `<select data-c="sgVerschieben" data-sgk="${esc(k)}" aria-label="${esc(t.ort || k)} in eine andere Gruppe verschieben"><option value="">verschieben nach …</option>${G.filter(x => x !== g).map(x => `<option value="${esc(x.id)}">${esc(x.gruppe)}</option>`).join('')}</select>` : ''}</li>`; };
  // 3.4 B4: als ÜE-Meldung erkannte Steuerung einer Übertragungseinrichtung zuordnen (Auswahl, nichts automatisch)
  const UE = ziel.ueGeraete ? ziel.ueGeraete(r) : [];
  const ueWahl = g => `<select data-c="sgGruppe" data-id="${esc(g.id)}" data-f="ue" aria-label="Übertragungseinrichtung der Meldung"><option value="">– welche ÜE? –</option>${UE.map(u => `<option value="${esc(u.id)}" ${g.ue === u.id ? 'selected' : ''}>ÜE ${esc(u.bez || u.typ || u.id)}</option>`).join('')}</select>`;
  // 29.12.2026: was der Import über die Gruppe weiß – erst mit „Übernehmen“ gespeichert, an vorhandenen Gruppen nur in leere Felder
  const angaben = g => { const x = SG.angabenVon(g.mitglieder.map(k => nach.get(k)).filter(Boolean)), T = [x.nr ? `Nr. ${x.nr}` : '', x.znr && x.znr !== '1' ? `Zentrale ${x.znr}` : '', SA.ausgangText(x), x.anschluss, x.durch ? `ausgelöst durch ${x.durch}` : ''].filter(Boolean);
    return T.length ? `<p class="sg-angaben klein">${esc(T.join(' · '))}</p>` : ''; };
  const gruppen = G.length ? `<ul class="sg-liste">${G.map(g => `<li class="sg-gruppe" data-sgg="${esc(g.id)}"><div class="sg-kopf"><input type="checkbox" data-sgwahl="${esc(g.id)}" aria-label="Gruppe ${esc(g.gruppe)} wählen">
      <input data-c="sgGruppe" data-id="${esc(g.id)}" data-f="gruppe" value="${esc(g.gruppe)}" maxlength="80" aria-label="Name der Steuergruppe">
      <select data-c="sgGruppe" data-id="${esc(g.id)}" data-f="art" aria-label="Steuerungsart">${artOptionen(arten, g.art)}</select>
      <span class="marke grau" title="Teilnehmer">${g.mitglieder.length}</span>${SA.istUebertragung(g) && UE.length ? ueWahl(g) : ''}</div>${angaben(g)}<ul class="sg-mitglieder">${g.mitglieder.map(k => tnZeile(g, k)).join('')}</ul></li>`).join('')}</ul>
    <div class="knopfreihe"><button class="b" data-a="sgZusammen" title="angehakte Gruppen zu einer zusammenlegen">Zusammenlegen</button><button class="b" data-a="sgAufteilen" title="angehakte Teilnehmer einer Gruppe in eine neue Gruppe">Aufteilen</button><button class="b primaer" data-a="sgUebernehmen">Übernehmen …</button><button class="b gefahr" data-a="sgVerwerfen">Verwerfen</button></div>` : '';
  return `<div class="karte" id="sg-vorschlag"><h3>${G.length ? 'Steuerungen aus dem Import' : 'Vorschlag aus dem Import'} <small class="mut">${esc(v.fmt || 'Import')}</small></h3>${anleitungLink('bedienung-import')}
    ${G.length ? `<p class="mut klein">Gruppen bei Bedarf ordnen. Bei „Übernehmen …“ siehst du je Steuerung, was sich ändert.</p>` : ''}${gruppen}${geraeteHtml}</div>`;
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
A.sgGruppe = el => { const w = el.value.trim(); if (el.dataset.f === 'gruppe' && !w) { toast('Die Steuergruppe braucht einen Namen.'); UI.neuZeichnen(); return; } sgGruppen(v => v.map(g => g.id === el.dataset.id ? { ...g, [el.dataset.f]: w, hand: true } : g)); };
A.sgUebernehmen = () => ZIEL && steuerImportDialog(ZIEL);
A.sgVerwerfen = async () => { if (!await frage('Vorschlag verwerfen', 'Den Vorschlag der Steuergruppen verwerfen? Es wird keine Steuergruppe angelegt.', 'Verwerfen')) return; const v = sgv(); if (v) sgSpeichern({ ...v, gruppen: [] }); };
