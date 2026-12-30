// BMA Servicebuch – Objektseite (seit 1.8.0, Spec A4): Kunden mit Rolle und Haken „erhält Protokolle“ verbinden, ändern, lösen;
// Anlagen zuordnen; Ansprechpartner vor Ort. Verbindungen liegen als Felder kr_<kunde> am Objekt (stamm.js).
import { seitenName } from './appleiste.js';
import { A, UI, $, esc, de, heute, dialog, frage, toast, mehrzahl, sortDe, karteKnopf, listenAttr, optMarke } from './kern.js';
import * as TZ from './terminzeit.js';
import { hol, liste, speichere, loesche } from './speicher.js';
import * as F from './fach.js';
import * as VS from './vorschlaege.js';
import * as TB from './tab.js';
import * as ST from './stamm.js';
import { wahlFeld } from './suchwahl.js';
import { anlageZeile } from './kunde.js';
import * as SS from './stammseite.js';
import { kachel, listeDetail, kontaktEintrag, kontaktNeuKnopf, punkteMenue } from './stammbausteine.js';

let OID = '';
/** Eingabe der Rolle: frei, mit Vorschlägen aus der Liste „Kundenrollen“; dazu immer der Haken „erhält Protokolle“ */
export const rollenFeld = (rolle = '', protokolle = false) => `<label class="feld"><span>Rolle${optMarke('leer: Sonstiges')}</span><input id="ob-rolle" ${listenAttr('ob-rollen')} maxlength="60" value="${esc(rolle)}" placeholder="z. B. Betreiber"><datalist id="ob-rollen">${F.listen().kundenrolle.map(r => `<option value="${esc(r)}">`).join('')}</datalist></label>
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
  // Kopf im Raster, Ansprechpartner als Liste mit Einzelheiten (Entwurf 2026-12-25-stammseiten-raster-design.md). Reihenfolge nach dem Einsatz
  // (Befunde E10, E11 vom 18.12.2026): Anschrift und Hinweis, Ansprechpartner, Anlagen, Kunden; die Auswahl der TAB (einmalige Einstellung) unten.
  const KV = SS.objektKontakte(o), KK = KL.filter(v => v.k).flatMap(v => SS.kundeKontakte(v.k).map(c => ({ c, k: v.k }))), bez = a => a.bez || F.typName(a.typ), lang = SS.langerHinweis(o.notiz), adr = F.anschrift(o);
  const mg = An.filter(a => F.offeneMaengel(a.id).length), nMg = mg.reduce((n, a) => n + F.offeneMaengel(a.id).length, 0), AU = [...new Map(An.flatMap(a => F.offeneAuftraege(a.id)).map(x => [x.id, x])).values()], prot = KL.filter(v => v.k && v.protokolle);
  const nT = TZ.naechsterAn(An.map(a => a.id)), te = nT?.t, teA = nT?.a;
  const tab = TB.geltendeTab({}, o, F.TAB, null, hol('tabzuordnung')), kurz = L => esc(L.slice(0, 2).join(' · ') + (L.length > 2 ? ' · …' : ''));
  el.innerHTML = `<p class="pfad"><a href="#/">Übersicht</a> › Objekt</p>
    <div id="ob-kopf"><div class="titelzeile"><h1>${seitenName(esc(o.name || '–'), { titel: o.name || '–', unter: adr || 'Objekt' })}</h1><div class="knopfreihe st-knoepfe">${karteKnopf(adr, 'b')}${vk ? `<button class="b" data-a="objektBearb" data-id="${oid}" aria-label="Objekt bearbeiten">Bearbeiten</button>` : ''}${punkteMenue([F.darfLoeschen('objekt') && `<button type="button" class="gefahr" data-a="objektLoeschen" data-id="${oid}">Objekt löschen</button>`])}</div></div>
    <div class="sk" id="ob-stand"><div class="sk-id"><p>${esc(adr) || '<span class="mut">Keine Anschrift hinterlegt.</span>'}</p>${o.zone ? `<p class="mut" id="ob-zone">Fahrzone ${esc(o.zone)}</p>` : ''}${o.notiz && !lang ? `<p class="notiz" id="ob-hinweis">${esc(o.notiz)}</p>` : ''}</div>
      ${kachel({ n: An.length, name: An.length === 1 ? 'Anlage' : 'Anlagen', unter: esc(SS.aufteilung(An.map(a => F.typInfo(a.typ).kurz || F.typName(a.typ)))), ziel: 'ob-k-anlagen' })}
      ${kachel({ n: KL.length, name: KL.length === 1 ? 'Kunde' : 'Kunden', unter: esc(SS.aufteilung(KL.map(v => v.rolle))), ziel: 'ob-k-kunden' })}
      ${kachel({ n: KV.length + KK.length, name: 'Ansprechpartner', unter: `${KV.length} vor Ort · ${KK.length} Kunden`, ziel: 'ob-ansprech' })}
      ${kachel({ n: prot.length, name: 'Protokolle an', unter: prot.length ? kurz(prot.map(v => v.k.name || '–')) : 'niemanden', ziel: 'ob-k-kunden' })}
      ${kachel({ n: nMg, name: nMg === 1 ? 'Offener Mangel' : 'Offene Mängel', unter: nMg ? kurz(mg.map(bez)) : 'keine', warn: nMg > 0, ...(mg.length === 1 ? { href: `#/anlage/${mg[0].id}/maengel` } : { ziel: 'ob-k-anlagen' }) })}
      ${kachel({ n: AU.length, name: AU.length === 1 ? 'Offener Auftrag' : 'Offene Aufträge', unter: AU.length ? kurz(AU.map(x => x.nummer || x.titel || 'Auftrag')) : 'keine', ...(AU.length === 1 ? { href: `#/auftrag/${encodeURIComponent(AU[0].id)}` } : { ziel: 'ob-k-anlagen' }) })}
      ${kachel({ name: 'Nächster Termin', unter: te ? `<span class="da">${esc(TZ.terminKurz(te))}${teA ? ' · ' + esc(bez(teA)) : ''}</span>` : 'keiner geplant', ...(F.darf(1) && F.darfTermin() ? { knopf: `<button type="button" class="b klein sk-plus" data-a="terminObjekt" data-id="${oid}" title="Termin planen" aria-label="Termin planen">＋</button>` } : {}), href: te ? `#/anlage/${teA.id}/termine` : '#/termine' })}
      ${kachel({ name: 'Geltende TAB', unter: tab.profil ? `<span class="da">${esc(tab.profil.name)}</span>${['plz', 'ort'].includes(tab.quelle) ? ' (Vorschlag)' : ''}` : 'keine gewählt', ziel: 'ob-einstellungen' })}</div>
    ${o.notiz && lang ? `<p class="notiz" id="ob-hinweis">${esc(o.notiz)}</p>` : ''}</div>
    ${VS.hinweisHtml(oid)}
    <section class="karte ld-karte" id="ob-ansprech"><div class="titelzeile"><h2>Ansprechpartner</h2>${kontaktNeuKnopf(oid, 'objekt')}</div>
      <div id="ob-kontakte">${listeDetail('ob-kontakte:' + oid, 'Ansprechpartner', [{ titel: 'Vor Ort', leer: 'Noch keiner vor Ort hinterlegt.', eintraege: KV.map(c => kontaktEintrag(c, 'objekt', o)) },
        { titel: 'Bei den Kunden', leer: 'Noch keiner bei den Kunden hinterlegt.', eintraege: KK.map(({ c, k }) => kontaktEintrag(c, 'kunde', k, KL.length > 1)) }], 'Noch keine Ansprechpartner.')}</div></section>
    <div class="spalten dicht">
    <section class="karte" id="ob-k-anlagen"><div class="titelzeile"><h2>Anlagen</h2>${edA ? '<button class="b klein" data-a="obAnlageZuordnen">Anlage zuordnen</button>' : ''}</div>
      <ul class="schlicht kd-anlagen" id="ob-anlagen">${An.map(a => anlageZeile(a)).join('') || '<li class="mut">Keine Anlagen.</li>'}</ul></section>
    <section class="karte" id="ob-k-kunden"><div class="titelzeile"><h2>Kunden</h2>${ed ? '<button class="b primaer klein" data-a="obVerbinden">＋ Kunde verbinden</button>' : ''}</div>
      <ul class="schlicht kd-liste" id="ob-kunden">${KL.map(v => { const n = esc(v.k?.name || 'unbekannter Kunde'); return `<li data-kunde="${esc(v.kunde)}"><span>${v.k ? `<a href="#/kunde/${esc(v.kunde)}"><b>${esc(v.k.name || '–')}</b></a>` : `<b class="mut">unbekannter Kunde</b>`} <span class="marke grau">${esc(v.rolle)}</span>${v.protokolle ? ' <span class="marke blau">erhält Protokolle</span>' : ''}${v.k ? `<br><small class="mut">${esc(F.anschrift(v.k))}</small>` : ''}</span>
        ${ed ? `<span class="knopfreihe"><button class="b mini" data-a="obRolle" data-id="${esc(v.kunde)}" aria-label="Rolle ändern: ${n}">Rolle ändern</button><button class="b mini" data-a="obLoesen" data-id="${esc(v.kunde)}" aria-label="lösen: ${n}">lösen</button></span>` : ''}</li>`; }).join('') || '<li class="mut">Noch kein Kunde verbunden.</li>'}</ul></section>
    </div>
    <section id="ob-einstellungen"><h2>Einstellungen des Objekts</h2>${tabZeile(o, F.darf(1))}</section>`;
}

/** Kunde mit einem Objekt verbinden (Dialog mit Auswahl, Rolle, Haken) – auch von der Kundenseite aus (kid fest, Objekt wählbar) */
export async function verbindenDialog({ oid = '', kid = '' } = {}) {
  const r = await dialog(oid ? 'Kunde verbinden' : 'Objekt verbinden', `<div class="raster">${oid ? `<div class="feld breit"><span>Kunde *</span>${wahlFeld('ob-kunde', 'kunde', kid)}</div>` : `<div class="feld breit"><span>Objekt *</span>${wahlFeld('ob-objekt', 'objekt', '')}</div>`}${rollenFeld('Betreiber', true)}</div>`, {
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
  if (await frage('Verbindung lösen', [['weg', 'Wird gelöst', `Kunde ${k?.name || ''}`.trim(), `vom Objekt „${hol(OID)?.name || ''}“`], ['bleibt', 'Bleibt gleich', 'Anlagen, Verträge und Aufträge']], 'Lösen')) { speichere('objekt', OID, ST.loesen(el.dataset.id)); UI.neuZeichnen(); }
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
