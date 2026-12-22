// BMA Servicebuch – Objektseite (seit 1.8.0, Spec A4): Kunden mit Rolle und Haken „erhält Protokolle“ verbinden, ändern, lösen;
// Anlagen zuordnen; Ansprechpartner vor Ort. Verbindungen liegen als Felder kr_<kunde> am Objekt (stamm.js).
import { seitenName } from './appleiste.js';
import { A, UI, $, esc, dialog, frage, toast, mehrzahl, sortDe, karteKnopf } from './kern.js';
import { hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as VS from './vorschlaege.js';
import * as TB from './tab.js';
import * as ST from './stamm.js';
import { wahlFeld } from './suchwahl.js';
import { anlageZeile } from './kunde.js';

let OID = '';
/** Eingabe der Rolle: frei, mit Vorschlägen aus der Liste „Kundenrollen“; dazu immer der Haken „erhält Protokolle“ */
export const rollenFeld = (rolle = '', protokolle = false) => `<label class="feld"><span>Rolle</span><input id="ob-rolle" list="ob-rollen" maxlength="60" value="${esc(rolle)}" placeholder="z. B. Betreiber"><datalist id="ob-rollen">${F.listen().kundenrolle.map(r => `<option value="${esc(r)}">`).join('')}</datalist></label>
  <label class="check"><input type="checkbox" id="ob-protokolle" ${protokolle ? 'checked' : ''}> erhält Protokolle</label>`;
/** Rolle und Haken aus einem Dialog lesen */
export const rolleLesen = d => ({ rolle: $('#ob-rolle', d).value.trim() || 'Sonstiges', protokolle: $('#ob-protokolle', d).checked });

/** Geltende TAB der Feuerwehr (Spec 2026-12-11): am Objekt gewählt, sonst Vorschlag aus dem Ort */
function tabZeile(o, ed) {
  const g = TB.geltendeTab({}, o, F.TAB, null, hol('tabzuordnung')), vor = ['plz', 'ort'].includes(g.quelle) ? g.profil : null;
  return `<p class="ob-tab" id="ob-tab"><label>Geltende TAB <select data-c="obTab" ${ed ? '' : 'disabled'}><option value="">${vor ? `– Vorschlag aus ${g.quelle === 'plz' ? 'der PLZ' : 'dem Ort'}: ${esc(vor.name)} –` : '– keine gewählt –'}</option>${TB.profilListe(F.TAB).map(x => `<option value="${esc(x.id)}" ${o.tab === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <small class="mut">gilt für die Checklisten der Vorgänge an den Anlagen dieses Objekts</small>${g.hinweis ? `<br><small class="mut">ℹ ${esc(g.hinweis)}</small>` : ''}</p>`;
}
A.obTab = el => { speichere('objekt', OID, { tab: el.value || null }); UI.neuZeichnen(); };
export function objektAnsicht(el, oid) {
  const o = hol(oid);
  if (!o) { el.innerHTML = '<h1>Objekt nicht gefunden</h1><p><a href="#/">Zur Übersicht</a></p>'; return; }
  OID = oid;
  const ed = F.darf(1) && F.darfStamm('objekt'), vk = F.stammAenderbar('objekt'), edA = F.darf(1) && F.darfStamm('anlage'), KL = F.kundenVon(o).map(v => ({ ...v, k: hol(v.kunde) })), An = F.anlagen(a => a.objekt === oid && !a.zusammengefuehrt);
  // Befunde Teil E vom 18.12.2026 (E10, E11): Reihenfolge nach dem Einsatz – Anschrift, Fahrzone und Hinweis zum Objekt, Ansprechpartner vor Ort,
  // Anlagen mit ihrem Stand, Kunden; die Auswahl der TAB (einmalige Einstellung) steht unten.
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › Objekt</p>
    <div id="ob-kopf"><div class="titelzeile"><h1>${seitenName(`${esc(o.name || '–')} <small class="mut">${esc(F.anschrift(o))}</small>`, { titel: o.name || '–', unter: F.anschrift(o) || 'Objekt' })}</h1>${vk || F.anschrift(o) ? `<div class="knopfreihe">${karteKnopf(F.anschrift(o), 'b')}${vk ? `<button class="b" data-a="objektBearb" data-id="${oid}">Bearbeiten</button>` : ''}</div>` : ''}</div>
    ${o.zone ? `<p class="mut" id="ob-zone">Fahrzone ${esc(o.zone)}</p>` : ''}${o.notiz ? `<p class="notiz" id="ob-hinweis">${esc(o.notiz)}</p>` : ''}</div>
    ${VS.hinweisHtml(oid)}<section class="karte"><div class="titelzeile"><h2>Ansprechpartner vor Ort</h2>${vk ? `<button class="b klein" data-a="kontaktNeu" data-o="${oid}">＋ Ansprechpartner</button>` : ''}</div>
      <ul class="kontakte" id="ob-kontakte">${(o.kontakte || []).filter(x => x.name || x.telefon || x.email).map((x, i) => `<li><span><b>${x.haupt ? '★ ' : ''}${esc(x.name || '')}</b></span><span>${esc(x.funktion || '')}</span><span>${x.telefon ? `<a href="tel:${esc(x.telefon)}">${esc(x.telefon)}</a>` : ''}</span><span>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</span>${vk ? `<button class="b mini" data-a="kontaktBearb" data-o="${oid}" data-i="${i}">Bearbeiten</button>` : ''}</li>`).join('') || '<li class="mut">Keine Ansprechpartner.</li>'}</ul></section>
    <div class="spalten dicht">
    <section class="karte"><div class="titelzeile"><h2>Anlagen</h2>${edA ? '<button class="b klein" data-a="obAnlageZuordnen">Anlage zuordnen</button>' : ''}</div>
      <ul class="schlicht kd-anlagen" id="ob-anlagen">${An.map(a => anlageZeile(a)).join('') || '<li class="mut">Keine Anlagen.</li>'}</ul></section>
    <section class="karte"><div class="titelzeile"><h2>Kunden</h2>${ed ? '<button class="b primaer klein" data-a="obVerbinden">＋ Kunde verbinden</button>' : ''}</div>
      <ul class="schlicht kd-liste" id="ob-kunden">${KL.map(v => `<li data-kunde="${esc(v.kunde)}"><span>${v.k ? `<a href="#/kunde/${esc(v.kunde)}"><b>${esc(v.k.name || '–')}</b></a>` : `<b class="mut">unbekannter Kunde</b>`} <span class="marke grau">${esc(v.rolle)}</span>${v.protokolle ? ' <span class="marke blau">erhält Protokolle</span>' : ''}${v.k ? `<br><small class="mut">${esc(F.anschrift(v.k))}</small>` : ''}</span>
        ${ed ? `<span class="knopfreihe"><button class="b mini" data-a="obRolle" data-id="${esc(v.kunde)}">Rolle ändern</button><button class="b mini" data-a="obLoesen" data-id="${esc(v.kunde)}">lösen</button></span>` : ''}</li>`).join('') || '<li class="mut">Noch kein Kunde verbunden.</li>'}</ul></section>
    </div>
    <h2>Einstellungen des Objekts</h2>${tabZeile(o, F.darf(1))}`;
}

/** Kunde mit einem Objekt verbinden (Dialog mit Auswahl, Rolle, Haken) – auch von der Kundenseite aus (kid fest, Objekt wählbar) */
export async function verbindenDialog({ oid = '', kid = '' } = {}) {
  const r = await dialog(oid ? 'Kunde verbinden' : 'Objekt verbinden', `<div class="raster">${oid ? `<div class="feld breit"><span>Kunde</span>${wahlFeld('ob-kunde', 'kunde', kid)}</div>` : `<div class="feld breit"><span>Objekt</span>${wahlFeld('ob-objekt', 'objekt', '')}</div>`}${rollenFeld('Betreiber', true)}</div>`, {
    beiOk: d => {
      const k = oid ? $('#ob-kunde', d).value : kid, o = oid || $('#ob-objekt', d).value;
      if (!k || !o) throw new Error(oid ? 'Bitte einen Kunden auswählen.' : 'Bitte ein Objekt auswählen.');
      if (ST.verbunden(hol(o), k)) throw new Error('Dieser Kunde ist mit dem Objekt schon verbunden.');
      speichere('objekt', o, ST.verbindung(k, rolleLesen(d)));
    }
  });
  if (r) UI.neuZeichnen();
}
A.obVerbinden = () => verbindenDialog({ oid: OID });
A.obRolle = async el => {
  const v = F.kundenVon(hol(OID)).find(x => x.kunde === el.dataset.id); if (!v) return;
  if (await dialog(`Rolle von ${hol(v.kunde)?.name || 'Kunde'}`, `<div class="raster">${rollenFeld(v.rolle, v.protokolle)}</div>`, { beiOk: d => { speichere('objekt', OID, ST.verbindung(v.kunde, rolleLesen(d))); } })) UI.neuZeichnen();
};
A.obLoesen = async el => {
  const k = hol(el.dataset.id);
  if (await frage('Verbindung lösen', `${k?.name || 'Kunde'} vom Objekt „${hol(OID)?.name || ''}“ lösen? Anlagen, Verträge und Aufträge bleiben unverändert.`, 'Lösen')) { speichere('objekt', OID, ST.loesen(el.dataset.id)); UI.neuZeichnen(); }
};
A.obAnlageZuordnen = async () => {
  const r = await dialog('Anlage zuordnen', `<div class="feld breit"><span>Anlage</span>${wahlFeld('ob-anlage', 'anlage', '')}</div><p class="mut klein">Die Anlage wechselt in dieses Objekt (eine Anlage gehört zu genau einem Objekt).</p>`, {
    beiOk: d => { const a = hol($('#ob-anlage', d).value); if (!a) throw new Error('Bitte eine Anlage auswählen.'); speichere('anlage', a.id, { objekt: OID }); }
  });
  if (r) UI.neuZeichnen();
};

// ---------- Löschen mit Verbindungen (Spec A3): nichts wird über die Kette mitgelöscht
/** Verweise auf einen Kunden bzw. ein Objekt → { texte: ['1 Objekt', …], loesen: () => void } */
export function verweise(art, id) {
  if (art === 'kunde') {
    const ob = F.objekteVon(id).map(x => x.objekt), an = liste('anlage', a => a.kunde === id), au = liste('auftrag', a => a.kunde === id);
    return { texte: [ob.length && mehrzahl(ob.length, 'Objekt', 'Objekte'), an.length && mehrzahl(an.length, 'Vertrag', 'Verträge'), au.length && mehrzahl(au.length, 'Auftrag', 'Aufträge')].filter(Boolean),
      loesen: () => { ob.forEach(o => speichere('objekt', o.id, ST.loesen(id))); an.forEach(a => speichere('anlage', a.id, { kunde: '' })); au.forEach(a => speichere('auftrag', a.id, { kunde: '' })); } };
  }
  const an = liste('anlage', a => a.objekt === id);
  return { texte: an.length ? [mehrzahl(an.length, 'Anlage', 'Anlagen')] : [], loesen: () => an.forEach(a => speichere('anlage', a.id, { objekt: '' })) };
}
/** Löschen eines Kunden oder Objekts mit Rückfrage; hängen Verbindungen daran, nennt der Dialog sie und bietet (nur Administrator) „Verbindungen lösen und löschen“ */
export async function loeschenMitVerweisen(art, id) {
  const x = hol(id); if (!x) return;
  const v = verweise(art, id), name = x.name || (art === 'kunde' ? 'Kunde' : 'Objekt'), was = art === 'kunde' ? 'Kunde' : 'Objekt';
  if (!v.texte.length) { if (await frage(`${was} löschen`, `„${name}“ löschen?`, 'Löschen')) { loesche(id); location.hash = '#/'; } return; }
  const admin = F.darf(3);
  const r = await dialog(`${was} löschen`, `<p>An „${esc(name)}“ hängen noch <b>${esc(v.texte.join(', '))}</b>.</p><p>${admin ? 'Du kannst die Verbindungen lösen und dann löschen; Anlagen, Objekte und Aufträge selbst bleiben erhalten.' : 'Bitte zuerst die Verbindungen lösen (Objektseite, Anlage, Auftrag) oder einen Administrator bitten.'}</p>`, {
    knoepfe: `<button type="button" class="b" data-zu>Abbrechen</button>${admin ? '<button class="b gefahr" value="loesen">Verbindungen lösen und löschen</button>' : ''}`
  });
  if (r !== 'loesen') return;
  v.loesen(); loesche(id); toast(`${was} gelöscht, Verbindungen gelöst.`); location.hash = '#/';
}
