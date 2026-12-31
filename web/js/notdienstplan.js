// BMA Servicebuch – Notdienst vergeben (27.12.2026): einzelner Dienst, Vorplanen reihum, Import der Jahresübersicht, Einstellungen „Arbeitszeit & Notdienst“.
// Nur für Konten mit dem Recht „Notdienst vergeben“; der Server prüft es noch einmal. Rechenregeln: notdienst.js, Leser: notdienstimport.js und pdfposition.js.
import { A, UI, esc, de, heute, dialog, felder, lesen, pflicht, toast, frage, mehrzahl, sortDe } from './kern.js';
import { hol, speichere, loesche, stapel } from './speicher.js';
import * as F from './fach.js';
import * as N from './notdienst.js';
import * as I from './notdienstimport.js';
import { aehnlich } from './personen.js';
import { anleitungLink } from './wiki.js';
import { stand } from './notdiensthinweise.js';

/** Ansicht der Seite „Notdienst“: Jahr, gewählter Techniker, frühere Wochen am Handy sichtbar */
export const ND = { jahr: 0, tech: '', frueher: false };
const techniker = () => F.technikerListe().map(t => [t.konto || t.person, t.name]);
const nameVon = (id, ST) => techniker().find(t => t[0] === id)?.[1] || ST.name(id);
const besetzt = (d, ST) => `Überschneidet sich mit dem Dienst von ${ST.name(d.person)} (${N.spanne(d.von, d.bis, ST.E)}).`;

// ---------- einzelner Dienst
export async function dienstDialog(D, s = null, feiertag = '') {
  const ST = stand(), T = techniker(), w = D || s, akt = D && (T.find(([id]) => ST.K(id) === ST.K(D.person))?.[0] || D.person);
  if (D && !T.some(t => t[0] === akt)) T.push([akt, ST.name(D.person)]);
  const wechsel = D && ST.T.some(x => ['offen', 'angenommen'].includes(x.stand) && x.teile.some(t => t.von < D.bis && t.bis > D.von));
  const erg = await dialog(D ? 'Notdienst bearbeiten' : 'Notdienst vergeben', `${feiertag ? `<p class="mut">${esc(feiertag)}</p>` : ''}<div class="raster">${felder([['person', 'Techniker', 'auswahl', { werte: [['', '– bitte wählen –'], ...T], pflicht: true, breit: true }]], { person: akt || '' })}
      ${[['von', 'Beginn'], ['bis', 'Ende']].map(([k, n]) => `<label class="feld"><span>${n} *</span><input type="date" data-k="${k}" required value="${w[k].slice(0, 10)}"></label>`).join('')}
      <p class="feld breit nd-auswahl" id="nd-spanne" aria-live="polite">${esc(N.spanne(w.von, w.bis, ST.E))}</p><details class="feld breit nd-genau"><summary>Uhrzeiten ändern</summary><div class="raster">${[['vonUhr', 'Beginn', w.von], ['bisUhr', 'Ende', w.bis]].map(([k, n, v]) => `<label class="feld"><span>${n}: Uhrzeit</span><input type="time" data-k="${k}" required value="${v.slice(11)}"></label>`).join('')}</div></details>
      ${felder([['notiz', 'Notiz', 'textlang', { zeilen: 2, max: 500 }]], D || {})}</div>${wechsel ? '<p class="hinweis">Für diesen Zeitraum gibt es einen Tausch oder eine Anfrage. Er gilt nur weiter, wenn Techniker und Zeitraum dazu passen.</p>' : ''}`, {
    knoepfe: `${D ? '<button class="b gefahr links" value="weg">Löschen</button>' : ''}<button type="button" class="b" data-zu>Abbrechen</button><button class="b primaer" value="ok">Speichern</button>`, gefahr: false,
    beiOk: d => { pflicht(d); const f = lesen(d), x = { ...f, von: `${f.von}T${f.vonUhr}`, bis: `${f.bis}T${f.bisUhr}` }; if (!(x.von < x.bis)) throw new Error('Das Ende liegt vor dem Beginn.'); const u = N.ueberschneidet(stand().D, x.von, x.bis, D?.id); if (u) throw new Error(besetzt(u, ST)); return x; }
  }, d => d.addEventListener('change', e => { const f = k => d.querySelector(`[data-k="${k}"]`), z = k => `${f(k).value}T${f(k + 'Uhr').value}`;
    if (!D && e.target === f('von') && N.datumOk(e.target.value)) f('bis').value = N.schicht(e.target.value, ST.E).bis.slice(0, 10);      // übliche Dauer vorschlagen
    d.querySelector('#nd-spanne').textContent = N.zeitOk(z('von')) && N.zeitOk(z('bis')) ? N.spanne(z('von'), z('bis'), ST.E) : ''; }));
  if (!erg) return;
  if (erg === 'weg') { if (await frage('Notdienst löschen', `Notdienst von ${ST.name(D.person)}, ${N.spanne(D.von, D.bis, ST.E)}, löschen?`, 'Löschen')) { loesche(D.id); toast('Notdienst gelöscht.'); UI.neuZeichnen(); } return; }
  speichere('notdienst', D?.id || null, { von: erg.von.slice(0, 16), bis: erg.bis.slice(0, 16), person: erg.person, name: nameVon(erg.person, ST), notiz: erg.notiz || '', ...(D ? {} : { quelle: 'hand' }) });
  toast('Notdienst gespeichert.'); UI.neuZeichnen();
}

// ---------- Vorplanen: freie Wochen reihum
A.ndVorplanen = async () => {
  const ST = stand(), T = techniker(), j = Math.max(ND.jahr, +heute().slice(0, 4)), letzter = ST.D.map(d => d.bis).sort().at(-1) || '';
  // Reihenfolge: so, wie die Techniker zuletzt dran waren; wer noch keinen Dienst hatte, folgt nach dem Namen
  const reihe = [], alt = [...new Set([...ST.D].sort((a, b) => (a.von < b.von ? 1 : -1)).map(d => ST.K(d.person)))].reverse();
  for (const p of alt) { const t = T.find(([id]) => ST.K(id) === p); if (t) reihe.push(t[0]); }
  let ab = letzter.slice(0, 10) > heute() && letzter.slice(0, 4) >= String(j) ? letzter.slice(0, 10) : `${j}-01-01` > heute() ? `${j}-01-01` : heute(), bis = `${ab.slice(0, 4)}-12-31`;
  const plan = () => N.vorplanen(ST.D, ab, bis, reihe, ST.E);
  const reiheHtml = () => `<ol class="nd-reihe">${reihe.map((id, i) => `<li><span>${esc(nameVon(id, ST))}</span><button type="button" class="b klein" data-r="hoch" data-i="${i}" ${i ? '' : 'disabled'} aria-label="${esc(nameVon(id, ST))} nach oben">↑</button><button type="button" class="b klein" data-r="runter" data-i="${i}" ${i < reihe.length - 1 ? '' : 'disabled'} aria-label="${esc(nameVon(id, ST))} nach unten">↓</button><button type="button" class="b loesch" data-r="weg" data-i="${i}" aria-label="${esc(nameVon(id, ST))} aus der Reihe nehmen" title="${esc(nameVon(id, ST))} aus der Reihe nehmen">×</button></li>`).join('')}</ol>
    <label class="feld" data-ohneopt><span>Techniker hinzufügen</span><select data-r="dazu"><option value="">– wählen –</option>${T.filter(t => !reihe.includes(t[0])).map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('')}</select></label>`;
  const vorschau = () => { const P = plan(); return `<p><b>${mehrzahl(P.neu.length, 'Dienst wird', 'Dienste werden')} angelegt</b>${P.belegt ? `, ${mehrzahl(P.belegt, 'Woche ist', 'Wochen sind')} schon vergeben und ${P.belegt === 1 ? 'bleibt' : 'bleiben'}` : ''}.</p>${P.neu.length ? `<ul class="schlicht nd-vorschau">${P.neu.slice(0, 60).map(s => `<li>${esc(N.spanne(s.von, s.bis, ST.E))} <b>${esc(nameVon(s.person, ST))}</b></li>`).join('')}</ul>` : ''}`; };
  const P = await dialog('Notdienste vorplanen', `<div class="raster"><label class="feld"><span>ab *</span><input type="date" id="vp-ab" required value="${ab}"></label><label class="feld"><span>bis *</span><input type="date" id="vp-bis" required value="${bis}"></label></div>
    <h3>Reihenfolge *</h3><div id="vp-reihe">${reiheHtml()}</div><h3>Vorschau</h3><div id="vp-vor">${vorschau()}</div>`, { breit: true, okText: 'Anlegen', beiOk: d => {
      pflicht(d); if (!reihe.length) throw new Error('Bitte mindestens einen Techniker hinzufügen.'); if (!(ab <= bis)) throw new Error('Das Ende liegt vor dem Beginn.');
      if (Date.parse(bis) - Date.parse(ab) > 800 * 86400000) throw new Error('Bitte höchstens zwei Jahre auf einmal planen.');
      const p = plan(); if (!p.neu.length) throw new Error('In diesem Zeitraum ist keine Woche mehr frei.'); return p; } },
  d => {
    const neu = sel => { d.querySelector('#vp-reihe').innerHTML = reiheHtml(); d.querySelector('#vp-vor').innerHTML = vorschau(); (sel && d.querySelector(sel) || d.querySelector('[data-r="dazu"]')).focus({ preventScroll: true }); };
    d.addEventListener('change', e => { const t = e.target;
      if (t.id === 'vp-ab' || t.id === 'vp-bis') { if (!t.value) return; if (t.id === 'vp-ab') ab = t.value; else bis = t.value; if (Date.parse(bis) - Date.parse(ab) <= 800 * 86400000) d.querySelector('#vp-vor').innerHTML = vorschau(); }
      else if (t.dataset.r === 'dazu' && t.value) { reihe.push(t.value); neu(); } });
    d.addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (!b) return; const i = +b.dataset.i, r = b.dataset.r;
      if (r === 'weg') { reihe.splice(i, 1); neu(); } else { const k = r === 'hoch' ? i - 1 : i + 1; [reihe[i], reihe[k]] = [reihe[k], reihe[i]]; neu(`button[data-r="${r}"][data-i="${k}"]:not([disabled])`); } });
  });
  if (!P) return;
  stapel(() => { for (const s of P.neu) speichere('notdienst', null, { von: s.von, bis: s.bis, person: s.person, name: nameVon(s.person, ST), quelle: 'plan' }); });
  ND.jahr = +P.neu[0].von.slice(0, 4); toast(`${mehrzahl(P.neu.length, 'Dienst', 'Dienste')} angelegt.`); UI.neuZeichnen();
};

// ---------- Import der Jahresübersicht
async function datei(accept) { return new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.id = 'nd-datei'; i.hidden = true; i.onchange = () => { r(i.files[0] || null); i.remove(); }; i.oncancel = () => { r(null); i.remove(); }; document.body.append(i); i.click(); }); }
async function einlesen(f) {
  const u8 = new Uint8Array(await f.arrayBuffer());
  if (u8[0] === 0x25 && u8[1] === 0x50) { const { pdfTexte } = await import('./pdfposition.js'); return I.ausTexten(await pdfTexte(u8)); }
  if (u8[0] === 0x50 && u8[1] === 0x4b) { const { xlsxBlaetter } = await import('./importe.js'); let fehler = null; for (const b of await xlsxBlaetter(u8.buffer)) try { return I.ausZeilen(b.rows); } catch (e) { fehler ||= e; } throw fehler || new Error('Die Tabelle ist leer.'); }
  throw new Error('Bitte die Jahresübersicht als PDF oder Excel-Datei (.xlsx) wählen.');
}
A.ndImport = async el => {
  el?.closest('details')?.removeAttribute('open');
  const f = await datei('.pdf,.xlsx,application/pdf'); if (!f) return;
  let R; try { R = await einlesen(f); } catch (e) { toast(e.message || 'Die Datei lässt sich nicht lesen.', 'fehler'); return; }
  const ST = stand(), T = techniker(), namen = [...new Set(R.eintraege.map(e => e.name))].sort(sortDe), neuPerson = F.darfVerw('personen'), Z = {};
  const kurz = s => String(s).toLowerCase().replace(/[.,]/g, ' ').trim().split(/\s+/);
  // Vorschlag: gleiche oder ähnliche Schreibweise, sonst ein eindeutiger Nachname
  for (const n of namen) { const g = T.filter(t => t[1].trim().toLowerCase() === n.trim().toLowerCase()), a = g.length ? g : T.filter(t => aehnlich({ person: { name: n } }, { person: { name: t[1] } })), nach = a.length ? a : T.filter(t => kurz(n).filter(x => x.length > 2).some(x => kurz(t[1]).includes(x))); Z[n] = nach.length === 1 ? nach[0][0] : ''; }
  let ersetzen = false;
  const V = () => I.vergleich(R.eintraege, Object.fromEntries(namen.map(n => [n, Z[n] === '+' ? '+' + n : Z[n]])), ST.D, ST.T, ST.E, ST.K);
  const zahl = (v, s) => v.filter(x => x.stand === s).length;
  const ueber = () => { const v = V(), anders = v.filter(x => x.stand === 'anders'), frei = anders.filter(x => !x.getauscht), o = zahl(v, 'ohne');
    return `<ul class="schlicht"><li><b>${zahl(v, 'neu')}</b> neu</li>${zahl(v, 'gleich') ? `<li><b>${zahl(v, 'gleich')}</b> schon vorhanden</li>` : ''}${o ? `<li><b>${o}</b> ohne Zuordnung, werden ausgelassen</li>` : ''}${anders.length ? `<li><b>${anders.length}</b> ${anders.length === 1 ? 'weicht' : 'weichen'} vom Kalender ab${anders.length > frei.length ? `, davon ${anders.length - frei.length} getauscht (bleiben)` : ''}</li>` : ''}</ul>
      ${frei.length ? `<label class="check"><input type="checkbox" id="ni-ersetzen" ${ersetzen ? 'checked' : ''}> Abweichende Dienste durch die Vorlage ersetzen</label>` : ''}
      <details><summary>Alle Dienste ansehen</summary><ul class="schlicht nd-vorschau">${v.map(x => `<li>${esc(N.spanne(x.von, x.bis, ST.E))} <b>${esc(x.name)}</b>${x.stand === 'anders' ? ` <span class="marke gelb">bisher ${esc([...new Set(x.vorhanden.map(d => ST.name(d.person)))].join(' und '))}</span>` : x.stand === 'gleich' ? ' <span class="marke grau">vorhanden</span>' : x.stand === 'ohne' ? ' <span class="marke grau">ausgelassen</span>' : ''}</li>`).join('')}</ul></details>`; };
  const ok = await dialog(`Notdienst ${R.jahr} importieren`, `<p>${mehrzahl(R.eintraege.length, 'Dienst', 'Dienste')} von ${mehrzahl(namen.length, 'Techniker', 'Technikern')} gelesen. Jeder Dienst beginnt am Tag in der Vorlage.</p>
    ${R.warnungen.length ? `<div class="hinweis"><ul>${R.warnungen.slice(0, 8).map(w => `<li>${esc(w)}</li>`).join('')}${R.warnungen.length > 8 ? `<li>und ${R.warnungen.length - 8} weitere</li>` : ''}</ul></div>` : ''}
    <h3>Wer ist wer?</h3><div class="nd-zuordnung">${namen.map((n, i) => `<label><span>${esc(n)}</span><select data-n="${i}"><option value="">nicht übernehmen</option>${neuPerson ? `<option value="+">neu anlegen</option>` : ''}${T.map(([id, t]) => `<option value="${esc(id)}" ${Z[n] === id ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}</div>
    <h3>Ergebnis</h3><div id="ni-ueber">${ueber()}</div>`, { breit: true, okText: 'Übernehmen', beiOk: () => { const v = V(); if (!v.some(x => x.stand === 'neu' || (ersetzen && x.stand === 'anders' && !x.getauscht))) throw new Error(v.every(x => x.stand === 'ohne') ? 'Bitte mindestens einem Namen einen Techniker zuordnen.' : 'Es gibt nichts zu übernehmen: Alle zugeordneten Dienste sind schon im Kalender.'); } },
  d => d.addEventListener('change', e => { if (e.target.dataset.n) Z[namen[+e.target.dataset.n]] = e.target.value; else if (e.target.id === 'ni-ersetzen') ersetzen = e.target.checked; else return; d.querySelector('.fehler').textContent = ''; const offen = d.querySelector('#ni-ueber details')?.open; d.querySelector('#ni-ueber').innerHTML = ueber(); if (offen) d.querySelector('#ni-ueber details').open = true; if (e.target.id === 'ni-ersetzen') d.querySelector('#ni-ersetzen')?.focus(); }));
  if (!ok) return;
  const U = I.uebernahme(V(), ersetzen), neue = {};
  stapel(() => {
    for (const id of U.weg) loesche(id);
    for (const { vorlage, ...x } of U.neu) {
      if (!vorlage) { speichere('notdienst', null, x); continue; }      // Rest eines ersetzten Dienstes
      const anlegen = Z[vorlage] === '+', id = anlegen ? (neue[vorlage] ||= speichere('person', null, { name: vorlage, aliase: [], aktiv: true })) : Z[vorlage];
      speichere('notdienst', null, { von: x.von, bis: x.bis, person: id, name: anlegen ? vorlage : nameVon(id, ST), quelle: 'import' });
    }
  });
  ND.jahr = R.jahr; toast(`${mehrzahl(U.anzahl, 'Dienst', 'Dienste')} übernommen.`); UI.neuZeichnen();
};

// ---------- Einstellungen › Kataloge › Arbeitszeit & Notdienst
const setze = f => { speichere('einstellung', 'notdienst', f); toast('Gespeichert.'); UI.neuZeichnen(); };
export function notdienstEinstellungen(c) {
  const E = N.einstellung(hol('notdienst')), j = +heute().slice(0, 4), tagWahl = (k, v) => `<select data-c="neWahl" data-k="${k}" aria-label="${k === 'startTag' ? 'Beginn' : 'Ende'}: Wochentag">${N.TAGE.slice(1).map((t, i) => `<option value="${i + 1}" ${i + 1 === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const uhr = (k, v, n) => `<input type="time" value="${v}" data-c="neUhr" data-k="${k}" aria-label="${n}">`, zahl = (k, v, n) => `<label class="feld"><span>${n}</span><input type="number" min="0" max="90" value="${v}" data-c="neZahl" data-k="${k}"></label>`;
  const eigene = Object.entries(E.eigene).sort(), ft = Object.entries({ ...N.feiertage(j, E.land, E.eigene), ...N.feiertage(j + 1, E.land, E.eigene) });
  c.innerHTML = `<h2>Arbeitszeit & Notdienst</h2>${anleitungLink('bedienung-notdienst')}
    <div class="karte" id="ne-zeiten"><h3>Arbeitszeiten</h3><p class="mut klein">In der Arbeitszeit hat niemand Notdienst. An Feiertagen gilt das nicht. Termine über mehrere Tage übernehmen diese Zeiten.</p>
      <ul class="nd-az">${N.TAGE.slice(1).map((t, i) => { const w = i + 1, a = E.zeiten[w]; return `<li data-tag="${w}"><label class="check"><input type="checkbox" data-c="neTag" data-w="${w}" ${a ? 'checked' : ''}> ${t}</label>${a ? `<span class="nd-zeit"><input type="time" value="${a.von}" data-c="neArbeit" data-w="${w}" data-e="von" aria-label="${t} von"> bis <input type="time" value="${a.bis}" data-c="neArbeit" data-w="${w}" data-e="bis" aria-label="${t} bis"></span>` : '<span class="mut nd-zeit">keine Arbeitszeit</span>'}</li>`; }).join('')}</ul></div>
    <div class="karte" id="ne-dauer"><h3>Übliche Dauer eines Notdienstes</h3><div class="raster"><div class="feld"><span>Beginn</span><div class="nd-paar">${tagWahl('startTag', E.startTag)}${uhr('startZeit', E.startZeit, 'Beginn: Uhrzeit')}</div></div><div class="feld"><span>Ende</span><div class="nd-paar">${tagWahl('endeTag', E.endeTag)}${uhr('endeZeit', E.endeZeit, 'Ende: Uhrzeit')}</div></div></div><p class="mut klein">Gilt für neue Dienste; vorhandene bleiben, wie sie sind.</p></div>
    <div class="karte" id="ne-vorlauf"><h3>Erinnerung</h3><div class="raster">${zahl('vorlauf', E.vorlauf, 'Tage vorher')}${zahl('kurz', E.kurz, 'Noch einmal, Tage vorher')}</div><p class="mut klein">In „Mein Bereich“ und als Meldung der Android-App um 9 Uhr; 0 schaltet die Erinnerung aus.</p></div>
    <div class="karte" id="ne-feiertage"><h3>Feiertage</h3><label class="feld"><span>Bundesland</span><select data-c="neWahl" data-k="land">${Object.entries(N.LAENDER).map(([k, n]) => `<option value="${k}" ${k === E.land ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <h4>Eigene freie Tage</h4>${eigene.length ? `<ul class="knopfspalte">${eigene.map(([d, n]) => `<li><span>${de(d)} ${esc(n)}</span><button type="button" class="b loesch" data-a="neFtWeg" data-d="${d}" aria-label="${esc(n)} am ${de(d)} entfernen" title="${esc(n)} am ${de(d)} entfernen">×</button></li>`).join('')}</ul>` : '<p class="mut">Keine. Regionale Feiertage oder Betriebsferien trägst du hier ein.</p>'}<button type="button" class="b" data-a="neFtNeu">＋ Freier Tag</button>
      <details><summary>Alle Feiertage ${j} und ${j + 1}</summary><ul class="schlicht nd-ft">${ft.map(([d, n]) => `<li><span>${N.TAGE_KURZ[N.wochentag(d)]} ${de(d)}</span> ${esc(n)}</li>`).join('')}</ul></details></div>`;
}
A.neWahl = el => setze({ [el.dataset.k]: el.dataset.k === 'land' ? el.value : +el.value });
A.neUhr = el => { if (N.uhrOk(el.value)) setze({ [el.dataset.k]: el.value }); };
A.neZahl = el => { const n = Number(el.value); if (el.value === '' || !Number.isInteger(n) || n < 0 || n > 90) { toast('Bitte 0 bis 90 Tage angeben.', 'fehler'); UI.neuZeichnen(); return; } setze({ [el.dataset.k]: n }); };
A.neTag = el => { const w = el.dataset.w; setze({ ['az_' + w]: el.checked ? { ...(N.VORGABE.zeiten[w] || { von: '08:00', bis: '17:00' }) } : { von: '', bis: '' } }); };
A.neArbeit = el => {
  const z = el.closest('li'), v = e => z.querySelector(`[data-e="${e}"]`).value, a = { von: v('von'), bis: v('bis') };
  if (!N.uhrOk(a.von) || !N.uhrOk(a.bis)) return;
  if (!(a.von < a.bis)) { toast('Die Arbeitszeit endet vor dem Beginn.', 'fehler'); UI.neuZeichnen(); return; }
  setze({ ['az_' + el.dataset.w]: a });
};
A.neFtNeu = async () => { const x = await dialog('Freier Tag', `<div class="raster">${felder([['datum', 'Datum', 'datum', { pflicht: true }], ['name', 'Name', 'text', { pflicht: true }]], {})}</div>`, { beiOk: d => { pflicht(d); const f = lesen(d); return { datum: f.datum, name: f.name.slice(0, 60) }; } }); if (x) setze({ ['ft_' + x.datum.replace(/-/g, '')]: x }); };
A.neFtWeg = async el => { if (await frage('Freien Tag entfernen', `${el.getAttribute('aria-label').replace(/ entfernen$/, '')} aus den eigenen freien Tagen entfernen?`, 'Entfernen')) setze({ ['ft_' + el.dataset.d.replace(/-/g, '')]: null }); };
