// BMA Servicebuch – Anlagentypen und Prüfpunkte bearbeiten:
// eigene Anlagentypen, Merkmale, Seiten mit Feldern, Felder in Kopf/Abschluss, Prüfpunkt-Blöcke und Prüfpunkte. Gespeichert als Einstellung „katalog“.
import { A, UI, $, $$, esc, dialog, frage, felder, lesen, pflicht, toast, mehrzahl, nurBei, wachsen } from './kern.js';
import { arbeitskopie } from './ungespeichert.js';
import { hol, liste, speichere } from './speicher.js';
import * as F from './fach.js';
import { typKey } from './kundenplan.js';
import { anleitungLink } from './wiki.js';
import { PAPIERKORB } from './loeschknopf.js';

const ED = { key: '', typ: null, geaendert: false };
arbeitskopie(() => ED.typ && ED.geaendert ? `Anlagentyp ${ED.typ.name}` : '', () => { ED.typ = null; ED.geaendert = false; });
const klon = x => JSON.parse(JSON.stringify(x));
const ARTEN = [['text', 'Text'], ['textlang', 'Mehrzeiliger Text'], ['zahl', 'Zahl'], ['datum', 'Datum'], ['wahl', 'Auswahl'], ['janein', 'Ja/Nein']];
const NUR = [['', 'immer'], ['W', 'nur Wartung'], ['N', 'nur mit Notstrom'], ['WN', 'nur Wartung, mit Notstrom']];
const herkunft = () => ({ ...F.KAT.herkunft, S: F.KAT.herkunft.S || 'Servex-Leitfaden' });

export function anlagentypenAnsicht(c) {
  if (!F.darfVerw('kataloge')) { c.innerHTML = '<p class="hinweis">Dafür fehlt dir das Recht „Auswahllisten, Anlagentypen … pflegen“ (Einstellungen › Benutzer &amp; Rechte › Rechte).</p>'; return; }
  const T = F.KAT.typen, benutzt = t => liste('anlage', a => a.typ === t).length, kat = hol('katalog') || {};
  if (!ED.typ) {
    c.innerHTML = `<div class="titelzeile"><h2>Anlagentypen und Prüfpunkte</h2>${anleitungLink('bedienung-pruefvorgaben')}<button class="b primaer" data-a="keNeu">＋ Eigener Anlagentyp</button></div><p class="mut">Prüfpunkte der Anlagentypen anpassen und eigene Anlagentypen anlegen; abgeschlossene Protokolle bleiben unverändert.</p>
      <table class="liste"><thead><tr><th>Anlagentyp</th><th>Kürzel</th><th>Prüfpunkte</th><th>Anlagen</th><th>Stand</th><th></th></tr></thead><tbody>
      ${Object.entries(T).map(([k, t]) => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.kurz || k)}</td><td>${t.bloecke.reduce((s, b) => s + b.punkte.length, 0)}</td><td>${benutzt(k)}</td>
        <td>${t.eigen ? '<span class="marke blau">eigener Typ</span>' : t.geaendert ? '<span class="marke gelb">angepasst</span>' : '<span class="marke grau">Auslieferung</span>'}</td>
        <td class="aktionen"><button class="b mini" data-a="keBearb" data-k="${k}">Bearbeiten</button> <button class="b mini" data-a="keKopie" data-k="${k}">Kopieren</button>
        ${t.geaendert ? ` <button class="b mini" data-a="keZurueck" data-k="${k}">Auf Auslieferung zurücksetzen</button>` : ''}${t.eigen && !benutzt(k) ? ` <button class="b loesch" data-a="keWeg" data-k="${k}" aria-label="${esc(t.name)}: Löschen" title="${esc(t.name)}: Löschen">${PAPIERKORB}</button>` : ''}
        ${!t.eigen && !benutzt(k) ? ` <button class="b mini" data-a="keAus" data-k="${k}">Ausblenden</button>` : ''}</td></tr>`).join('')}</tbody></table>
      ${(kat.entfernt || []).length ? `<p class="mut">Ausgeblendet:</p><ul class="knopfspalte">${(kat.entfernt).map(k => `<li><span>${esc(F.basisTyp(k)?.name || k)}</span><button class="b mini" data-a="keEin" data-k="${k}">Wieder einblenden</button></li>`).join('')}</ul>` : ''}`;
    return;
  }
  const t = ED.typ, H = herkunft();
  const seiten = t.seiten || [], kf = (t.felder || []).filter(f => ['kopf', 'ue', 'abschluss'].includes(f.bereich));
  c.innerHTML = `<div class="titelzeile"><h2>${esc(t.name)} <small class="mut">${esc(ED.key)}</small></h2><div class="knopfreihe"><button class="b" data-a="keAbbr">${ED.geaendert ? 'Verwerfen' : 'Zurück'}</button><button class="b primaer" data-a="keSpeichern" ${ED.geaendert ? '' : 'disabled'}>Speichern</button></div></div>
    ${ED.geaendert ? '<p class="hinweis">Ungespeicherte Änderungen.</p>' : ''}
    <div class="karte raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 60 }], ['kurz', 'Kürzel (für Bezeichnungen)', 'text', { max: 12 }],
      ['melder', 'Meldegruppen und Melder', 'wahl', { werte: [['', 'keine'], ['ja', 'Meldegruppen (wie BMA)'], ['einzeln', 'einzelne Melder (wie EMA)']] }], ['steuer', 'Steuergruppen und Steuermatrix', 'janein'],
      ['netz', 'Netzteile und Akkus', 'janein'], ['notstrom', 'Notstromversorgung', 'wahl', { werte: [['immer', 'immer vorhanden'], ['feld', 'je Anlage angeben']] }], ['ue', 'Übertragungseinrichtung', 'janein']],
      { ...t, melder: t.melder === true ? 'ja' : t.melder || '', steuer: t.steuer ? 'Ja' : 'Nein', netz: t.netz ? 'Ja' : 'Nein', ue: t.ue ? 'Ja' : 'Nein' }, 'ke-')}</div>
    <h3>Prüfpunkte</h3>
    ${t.bloecke.map((b, bi) => `<div class="karte keblock"><div class="titelzeile"><input class="ketitel" value="${esc(b.titel)}" data-c="keBlock" data-b="${bi}" aria-label="Titel des Blocks" maxlength="80">
      <div class="knopfreihe"><button class="b mini" data-a="keBlockAuf" data-b="${bi}" ${bi ? '' : 'disabled'} aria-label="Block nach oben">↑</button><button class="b mini" data-a="keBlockAb" data-b="${bi}" ${bi < t.bloecke.length - 1 ? '' : 'disabled'} aria-label="Block nach unten">↓</button><button class="b loesch" data-a="keBlockWeg" data-b="${bi}" aria-label="${esc(b.titel)}: Block entfernen" title="${esc(b.titel)}: Block entfernen">${PAPIERKORB}</button></div></div>
      <table class="liste eng"><thead><tr><th>Prüfpunkt</th><th>Herkunft</th><th>Gilt</th><th>Hinweis</th><th></th></tr></thead><tbody>
      ${b.punkte.map((p, pi) => `<tr><td><textarea class="wachs" rows="1" data-c="kePunkt" data-b="${bi}" data-p="${pi}" data-f="n" maxlength="200" aria-label="Prüfpunkt">${esc(p.n)}</textarea></td>
        <td><select data-c="kePunkt" data-b="${bi}" data-p="${pi}" data-f="h" aria-label="Herkunft">${Object.entries(H).map(([k, v]) => `<option value="${k}" ${p.h === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></td>
        <td><select data-c="kePunkt" data-b="${bi}" data-p="${pi}" data-f="nur" aria-label="Gilt">${NUR.map(([k, v]) => `<option value="${k}" ${(p.nur || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td><textarea class="wachs" rows="1" data-c="kePunkt" data-b="${bi}" data-p="${pi}" data-f="hin" maxlength="400" aria-label="Hinweis">${esc(p.hin || '')}</textarea></td>
        <td class="aktionen"><button class="b mini" data-a="kePAuf" data-b="${bi}" data-p="${pi}" ${pi ? '' : 'disabled'} aria-label="nach oben">↑</button><button class="b mini" data-a="kePAb" data-b="${bi}" data-p="${pi}" ${pi < b.punkte.length - 1 ? '' : 'disabled'} aria-label="nach unten">↓</button><button class="b loesch" data-a="kePWeg" data-b="${bi}" data-p="${pi}" aria-label="${esc(p.n)}: Prüfpunkt entfernen" title="${esc(p.n)}: Prüfpunkt entfernen">×</button></td></tr>`).join('')}</tbody></table>
      <button class="b klein" data-a="kePNeu" data-b="${bi}">＋ Prüfpunkt</button></div>`).join('')}
    <button class="b" data-a="keBlockNeu">＋ Block</button>
    <h3>Eigene Seiten der Anlagentechnik</h3><p class="mut">„Angaben“ = ein Formular (z. B. Zentrale), „Liste“ = mehrere Einträge (z. B. Geräte, Türen); Listen mit „wird geprüft“ erscheinen in der Wartung als Geräteprüfung.</p>
    ${seiten.map((s, si) => `<div class="karte"><div class="titelzeile"><b>${esc(s.titel)}</b> <small class="mut">${s.art === 'liste' ? 'Liste' + (s.pruefen ? ', wird geprüft' : '') : 'Angaben'}</small><div class="knopfreihe"><button class="b mini" data-a="keSeite" data-s="${si}">Bearbeiten</button><button class="b loesch" data-a="keSeiteWeg" data-s="${si}" aria-label="${esc(s.titel)}: Seite entfernen" title="${esc(s.titel)}: Seite entfernen">${PAPIERKORB}</button></div></div>
      <ul class="knopfspalte">${(t.felder || []).filter(f => f.bereich === s.id).map(f => `<li><span>${esc(f.name)} <small class="mut">${esc((ARTEN.find(a => a[0] === f.art) || [0, f.art])[1])}${f.haupt ? ', Hauptfeld' : ''}${f.werte ? ': ' + esc(f.werte.join(', ')).slice(0, 80) : ''}</small></span><button class="b mini" data-a="keFeld" data-id="${f.id}">Bearbeiten</button></li>`).join('') || '<li class="mut">noch keine Felder</li>'}</ul>
      <button class="b mini" data-a="keFeldNeu" data-bereich="${s.id}">＋ Feld</button></div>`).join('')}
    <button class="b" data-a="keSeiteNeu">＋ Seite</button>
    <h3>Felder in Kopfdaten, ÜE und Abschluss der Wartung</h3>
    <ul class="knopfspalte">${kf.map(f => `<li><span>${esc(f.name)} <small class="mut">(${{ kopf: 'Kopfdaten', ue: 'Übertragungseinrichtung', abschluss: 'Abschluss' }[f.bereich]}, ${esc((ARTEN.find(a => a[0] === f.art) || [0, f.art])[1])})</small></span><button class="b mini" data-a="keFeld" data-id="${f.id}">Bearbeiten</button></li>`).join('') || '<li class="mut">keine</li>'}</ul>
    <button class="b mini" data-a="keFeldNeu" data-bereich="kopf">＋ Feld</button>`;
  $$('[id^="ke-"]', c).forEach(i => i.addEventListener('change', () => { const x = lesen($('.karte.raster', c));
    Object.assign(t, { name: x.name || t.name, kurz: x.kurz, melder: x.melder === 'ja' ? true : x.melder || false, steuer: x.steuer === 'Ja', netz: x.netz === 'Ja', notstrom: x.notstrom || 'feld', ue: x.ue === 'Ja' }); geaendert(); }));
  wachsen(c);
}
const neu = () => UI.neuZeichnen();
function geaendert() { ED.geaendert = true; const h = $('[data-a="keSpeichern"]'); if (h) h.disabled = false; }
function oeffnen(key, typ) { Object.assign(ED, { key, typ: klon(typ), geaendert: false }); for (const k of ['seiten', 'felder']) ED.typ[k] = ED.typ[k] || []; delete ED.typ.geaendert; neu(); }
A.keBearb = el => oeffnen(el.dataset.k, F.KAT.typen[el.dataset.k]);
A.keAbbr = async () => { if (ED.geaendert && !await frage('Änderungen verwerfen', 'Die ungespeicherten Änderungen gehen verloren.', 'Verwerfen')) return; ED.typ = null; neu(); };
async function neuerTyp(vorlage) {
  const ok = await dialog(vorlage ? `Kopie von „${vorlage.name}“` : 'Eigener Anlagentyp', `<div class="raster">${felder([['name', 'Name', 'text', { pflicht: true, max: 60, platz: 'z. B. Videoüberwachung' }], ['kurz', 'Kürzel', 'text', { max: 12, platz: 'z. B. VÜA' }]], { name: vorlage ? vorlage.name + ' (Kopie)' : '' })}</div>`, {
    okText: 'Anlegen', beiOk: d => { pflicht(d); const x = lesen(d); if (Object.values(F.KAT.typen).some(t => t.name.toLowerCase() === x.name.toLowerCase())) throw new Error('Diesen Namen gibt es schon.'); d._x = x; return x; }
  });
  if (!ok) return;
  const x = typeof ok === 'object' ? ok : null; if (!x) return;
  const key = typKey(x.name, new Set(Object.keys(F.KAT.typen)));
  const t = vorlage ? { ...klon(vorlage), name: x.name, kurz: x.kurz || x.name.slice(0, 12), eigen: true } : F.eigenerTyp(x.name, x.kurz);
  oeffnen(key, t); ED.geaendert = true; neu();
}
A.keNeu = () => neuerTyp(null);
A.keKopie = el => neuerTyp(F.KAT.typen[el.dataset.k]);
function katalogSpeichern(f) { const k = hol('katalog') || {}; const n = { typen: { ...(k.typen || {}) }, entfernt: [...(k.entfernt || [])] }; f(n); speichere('einstellung', 'katalog', n); F.katalogAnwenden(); neu(); }
A.keSpeichern = () => {
  const t = ED.typ;
  if (!t.name?.trim()) { toast('Der Anlagentyp braucht einen Namen.', 'fehler'); return; }
  for (const b of t.bloecke) { b.punkte = b.punkte.filter(p => p.n.trim()); for (const p of b.punkte) { p.n = p.n.trim(); if (!p.id) p.id = F.punktId(p.n); if (!p.nur) delete p.nur; if (!p.hin) delete p.hin; } }
  const ids = t.bloecke.flatMap(b => b.punkte.map(p => p.id)); if (new Set(ids).size !== ids.length) { toast('Zwei Prüfpunkte haben denselben Namen. Bitte einen umbenennen.', 'fehler'); return; }
  const save = klon(t); delete save.eigen;
  katalogSpeichern(n => { n.typen[ED.key] = save; });
  ED.geaendert = false; toast('Anlagentyp gespeichert.'); neu();
};
A.keZurueck = async el => { if (!await frage('Auf Auslieferung zurücksetzen', 'Alle Anpassungen dieses Anlagentyps verwerfen?', 'Zurücksetzen')) return; katalogSpeichern(n => { delete n.typen[el.dataset.k]; }); };
A.keWeg = async el => { if (!await frage('Anlagentyp löschen', `„${F.KAT.typen[el.dataset.k].name}“ löschen?`, 'Löschen')) return; katalogSpeichern(n => { delete n.typen[el.dataset.k]; }); };
A.keAus = async el => { if (!await frage('Anlagentyp ausblenden', `„${F.KAT.typen[el.dataset.k].name}“ wird bei neuen Anlagen nicht mehr angeboten.`, 'Ausblenden')) return; katalogSpeichern(n => { if (!n.entfernt.includes(el.dataset.k)) n.entfernt.push(el.dataset.k); }); };
A.keEin = el => katalogSpeichern(n => { n.entfernt = n.entfernt.filter(k => k !== el.dataset.k); });
// Blöcke und Punkte
const B = el => ED.typ.bloecke[+el.dataset.b];
const tausch = (L, i, j) => { [L[i], L[j]] = [L[j], L[i]]; geaendert(); neu(); };
A.keBlock = el => { B(el).titel = el.value; geaendert(); };
A.keBlockAuf = el => tausch(ED.typ.bloecke, +el.dataset.b, +el.dataset.b - 1);
A.keBlockAb = el => tausch(ED.typ.bloecke, +el.dataset.b, +el.dataset.b + 1);
A.keBlockWeg = async el => { const b = B(el); if (b.punkte.length && !await frage('Block entfernen', `Block „${b.titel}“ mit ${mehrzahl(b.punkte.length, 'Prüfpunkt', 'Prüfpunkten')} entfernen?`, 'Entfernen')) return; ED.typ.bloecke.splice(+el.dataset.b, 1); geaendert(); neu(); };
A.keBlockNeu = () => { ED.typ.bloecke.push({ titel: 'Neuer Block', punkte: [] }); geaendert(); neu(); };
A.kePunkt = el => { const p = B(el).punkte[+el.dataset.p]; if (el.dataset.f === 'n' && p.n !== el.value) { const alt = p.id; p.n = el.value; if (alt?.startsWith('q') || !alt) p.id = F.punktId(el.value); } else p[el.dataset.f] = el.value; geaendert(); };
A.kePAuf = el => tausch(B(el).punkte, +el.dataset.p, +el.dataset.p - 1);
A.kePAb = el => tausch(B(el).punkte, +el.dataset.p, +el.dataset.p + 1);
A.kePWeg = el => { B(el).punkte.splice(+el.dataset.p, 1); geaendert(); neu(); };
A.kePNeu = el => { B(el).punkte.push({ id: '', n: '', h: 'E' }); geaendert(); neu(); setTimeout(() => { const i = $$(`[data-c="kePunkt"][data-b="${el.dataset.b}"][data-f="n"]`).pop(); i?.focus(); }); };
// Seiten und Felder
A.keSeiteNeu = () => seiteDialog(-1);
A.keSeite = el => seiteDialog(+el.dataset.s);
async function seiteDialog(i) {
  const t = ED.typ, s = i >= 0 ? t.seiten[i] : { titel: '', art: 'angaben', eintrag: 'Eintrag', pruefen: false };
  const ok = await dialog(i >= 0 ? 'Seite bearbeiten' : 'Neue Seite', `<div class="raster">${felder([['titel', 'Titel', 'text', { pflicht: true, max: 60 }], ['art', 'Art', 'wahl', { pflicht: true, altleer: true, werte: [['angaben', 'Angaben (ein Formular)'], ['liste', 'Liste (mehrere Einträge)']] }],
    ['eintrag', 'Bezeichnung eines Eintrags', 'text', { max: 30 }], ['pruefen', 'wird in der Wartung geprüft', 'check']], s)}</div>`, {
    beiOk: d => { pflicht(d); const x = lesen(d); if (x.art !== 'liste') x.pruefen = false; if (i >= 0) Object.assign(t.seiten[i], x); else t.seiten.push({ id: 's' + Date.now().toString(36), menue: 'anlagentechnik', ...x, ...(x.pruefen ? { schritt: '8' } : {}) }); }
  }, d => { nurBei(d, '#f-eintrag', '#f-art', 'liste'); nurBei(d, '#f-pruefen', '#f-art', 'liste'); });
  if (ok) { if (!t.geraeteTitel && t.seiten.some(x => x.pruefen)) t.geraeteTitel = 'Geräteprüfung'; geaendert(); neu(); }
}
A.keSeiteWeg = async el => { const t = ED.typ, s = t.seiten[+el.dataset.s]; if (!await frage('Seite entfernen', [['weg', 'Wird entfernt', `Seite „${s.titel}“ mit ihren Feldern`], ['bleibt', 'Bleibt gespeichert', 'Schon erfasste Angaben in den Anlagen', 'werden nicht mehr angezeigt']], 'Entfernen')) return; t.felder = t.felder.filter(f => f.bereich !== s.id); t.seiten.splice(+el.dataset.s, 1); geaendert(); neu(); };
A.keFeldNeu = el => feldDialog(null, el.dataset.bereich);
A.keFeld = el => feldDialog(ED.typ.felder.find(f => f.id === el.dataset.id));
async function feldDialog(f, bereich) {
  const t = ED.typ, w = f ? { ...f, werte: (f.werte || []).join('\n') } : { art: 'text', bereich };
  const bereiche = [...t.seiten.map(s => [s.id, 'Seite: ' + s.titel]), ['kopf', 'Wartung: Kopfdaten'], ['ue', 'Wartung: Übertragungseinrichtung'], ['abschluss', 'Wartung: Abschluss']];
  const ok = await dialog(f ? 'Feld bearbeiten' : 'Neues Feld', `<div class="raster">${felder([['name', 'Beschriftung', 'text', { pflicht: true, max: 80 }], ['art', 'Art', 'wahl', { pflicht: true, altleer: true, werte: ARTEN }], ['bereich', 'Wo', 'wahl', { pflicht: true, werte: bereiche }],
    ['werte', 'Auswahlwerte (je Zeile einer)', 'textlang', { zeilen: 4, stern: true }], ['haupt', 'Hauptfeld (Bezeichnung eines Listeneintrags)', 'check']], w)}</div>`, {
    knoepfe: `${f ? '<button class="b gefahr" value="weg">Entfernen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`,
    beiOk: d => { pflicht(d); const x = lesen(d); const werte = x.werte.split(/\r?\n/).map(s => s.trim()).filter(Boolean); if (x.art === 'wahl' && werte.length < 2) throw new Error('Eine Auswahl braucht mindestens zwei Werte.');
      const n = { name: x.name, art: x.art, bereich: x.bereich, ...(x.art === 'wahl' ? { werte } : {}), ...(x.haupt ? { haupt: true } : {}) };
      if (f) { Object.keys(f).filter(k => k !== 'id').forEach(k => delete f[k]); Object.assign(f, n); } else t.felder.push({ id: (ED.key + '-' + Date.now().toString(36)).toLowerCase(), ...n }); }
  }, d => nurBei(d, '#f-werte', '#f-art', 'wahl'));
  if (ok === 'weg') t.felder = t.felder.filter(x => x !== f);
  if (ok) { geaendert(); neu(); }
}
