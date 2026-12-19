// BMA Servicebuch – Auftragsblatt (Auftragskette Stufe 1, Entwurf 18.12.2026, Abschnitt 3): der Arbeitsauftrag für den Techniker auf einen Blick –
// was zu tun ist, worauf zu achten ist, wer vor Ort ist, wo es ist – und die Sammlung aller Mängel, Notizen und Fotos des Auftrags.
// Leere Angaben erzeugen keine Zeile. Alles aus der lokalen Datenbank; nur die Fotoliste braucht den Server.
import { $, esc, de, heute } from './kern.js';
import { hol, liste, dateienListe, warteschlange } from './speicher.js';
import * as F from './fach.js';
import * as K from './kette.js';
import * as KT from './kontakte.js';
import { kontaktFunktion } from './stamm.js';

const nr = t => String(t || '').replace(/[^\d+]/g, '');
const tel = d => `<a class="vo-tel" href="${/mail/i.test(d.art) ? 'mailto:' + esc(d.wert) : 'tel:' + esc(nr(d.wert))}">${esc(d.wert)}</a>`;
/** Ansprechpartner vor Ort: die des Auftrags, sonst die des Objekts (Hauptansprechpartner zuerst) */
function vorOrt(au, o) {
  const A = (Array.isArray(au.kontakte) ? au.kontakte : []).filter(x => x && x.name);
  if (A.length) return A.map(x => `<li><b>${esc(x.name)}</b>${kontaktFunktion(x) ? ` <small class="mut">${esc(kontaktFunktion(x))}</small>` : ''} ${KT.kontaktDaten(x).map(tel).join(' ')}</li>`).join('');
  let O = (o?.kontakte || []).filter(x => x && (x.name || x.telefon)); O = [...O.filter(x => x.haupt), ...O.filter(x => !x.haupt)];
  return O.map(x => `<li><b>${esc(x.name || '')}</b>${x.funktion ? ` <small class="mut">${esc(x.funktion)}</small>` : ''} ${x.telefon ? tel({ art: 'Telefon', wert: x.telefon }) : ''}</li>`).join('');
}
/** Einträge der Sammlung aus den lokalen Daten (Fotos kommen beim Aufklappen dazu) */
function sammeln(au, kette, dateien = []) {
  const I = kette.filter(s => s.vorgang && s.stand !== 'fehlt').map(s => s.vorgang), S = new Set(I);
  const M = liste('mangel', m => (S.has(m.vorgang) || S.has(m.pruefung)) && F.mangelSichtbar(m)).map(m => ({ id: m.id, text: m.text || '', offen: F.istOffen(m), vorgang: S.has(m.vorgang) ? m.vorgang : m.pruefung }));
  const no = (r, vorgang) => Object.entries(r || {}).filter(([k, v]) => k.startsWith('no_') && v && !v.weg && String(v.text || '').trim()).map(([, v]) => ({ id: v.id, text: v.text, art: v.art || '', ts: v.ts || '', vorgang }));
  const N = [...I.flatMap(v => no(hol(v), v)), ...no(au, '')].sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  return K.sammlung({ kette, maengel: M, notizen: N, dateien });
}
const ziel = (au, x, ab) => x.vorgang ? `#/auftrag/${esc(au.id)}/phase-${esc(x.vorgang)}/${ab}` : `#/auftrag/${esc(au.id)}/bericht`;
/** Blatt in el zeichnen. kette = Kette des Auftrags (für die Namen der Schritte) */
export function blattZeichnen(el, au, kette) {
  const a = hol(au.anlage), o = F.objektVon(a), h = heute();
  const T = liste('termin', t => t.auftrag === au.id && !t.erledigt && (t.datum || '') >= h).sort((x, y) => String(x.datum + (x.zeit || '')).localeCompare(String(y.datum + (y.zeit || ''))))[0];
  const pos = F.posFest(au).map(p => `${esc(p.anz)} ${esc(p.einheit || '')} ${esc(p.artikel)}`), kont = vorOrt(au, o), adr = F.anschrift(o);
  const geplant = [T ? `${de(T.datum)}${T.zeit ? ' ' + esc(T.zeit) : ''}${T.techniker ? ' · ' + esc([].concat(T.techniker).join(', ')) : ''}` : '', au.zeit ? 'Aufwand ' + esc(au.zeit) : ''].filter(Boolean).join(' · ');
  const Z = [['Zu tun', au.text ? `<span class="umbruch">${esc(au.text)}</span>` : ''], ['Grund', au.massnahme ? esc(au.massnahme) : ''], ['Achtung', au.besonderheiten ? `<b>${esc(au.besonderheiten)}</b>` : ''],
    ['Material', pos.join('<br>')], ['Geplant', geplant], ['Vor Ort', kont ? `<ul class="schlicht vo-kontakte">${kont}</ul>` : ''],
    ['Ort', o ? `<a href="#/objekt/${esc(o.id)}">${esc(o.name || '')}</a>${adr ? `<br>${esc(adr)} <a class="b klein" data-karte href="geo:0,0?q=${encodeURIComponent(adr)}" title="In der Karten-App öffnen">Karte</a>` : ''}${a?.standort ? `<br><span class="mut">Zentrale:</span> ${esc(a.standort)}` : ''}` : ''],
    ['Notiz', au.notiz ? esc(au.notiz) : '']].filter(([, v]) => v);
  const X = sammeln(au, kette), offen = X.maengel.filter(m => m.offen).length;
  const zr = au.zurueck && !K.istGemeldet(au) ? au.zurueck : null;
  const gruppe = (k, name, n, zusatz, innen) => `<details data-sammlung="${k}"><summary>${name} <b>${n}</b>${zusatz}</summary>${innen}</details>`;
  el.innerHTML = `${zr ? `<p class="hinweis" id="au-zurueck"><b>Vom Büro zurückgegeben</b>${zr.zeit ? ' am ' + de(String(zr.zeit).slice(0, 10)) : ''}${zr.von ? ' von ' + esc(zr.von) : ''}: ${esc(zr.hinweis || '')}</p>` : ''}
    <section class="karte blatt" id="au-blatt"><h2>Arbeitsauftrag</h2>${Z.length ? `<dl class="daten">${Z.map(([n, v]) => `<dt>${n}</dt><dd>${v}</dd>`).join('')}</dl>` : '<p class="leer">Zu diesem Auftrag ist noch nichts hinterlegt.</p>'}
    <div id="au-sammlung">${X.maengel.length ? gruppe('maengel', 'Mängel', X.maengel.length, offen ? ` <span class="marke rot">${offen} offen</span>` : '', `<ul class="schlicht">${X.maengel.map(m => `<li><a href="${ziel(au, m, 'maengel')}">${esc(m.text)}</a> <small class="mut">${esc(m.schritt)}</small> ${m.offen ? '' : '<span class="marke gruen">behoben</span>'}</li>`).join('')}</ul>`) : ''}
      ${X.notizen.length ? gruppe('notizen', 'Notizen', X.notizen.length, '', `<ul class="schlicht">${X.notizen.map(n => `<li><a href="${ziel(au, n, n.art === 'protokoll' ? 'bemerkungen' : 'notizen')}">${esc(n.text)}</a> <small class="mut">${esc(n.schritt)}</small></li>`).join('')}</ul>`) : ''}
      ${kette.some(s => s.vorgang && s.stand !== 'fehlt') ? gruppe('fotos', 'Fotos', '', '', '<div class="bl-fotos"><p class="mut">Lade …</p></div>') : ''}</div></section>`;
  const fd = $('[data-sammlung="fotos"]', el);
  if (fd) fd.addEventListener('toggle', () => { if (fd.open) fotosLaden(fd.querySelector('.bl-fotos'), au, kette); });
}
/** Fotos aller Schritte: noch nicht hochgeladene (lokal) und die des Servers; ohne Verbindung nur die lokalen, mit Hinweis */
async function fotosLaden(d, au, kette) {
  const I = kette.filter(s => s.vorgang && s.stand !== 'fehlt').map(s => s.vorgang);
  let D = (await warteschlange().catch(() => [])).filter(f => I.some(v => f.bezug === 'vorgang:' + v)).map(f => ({ ...f, warte: true })), hinweis = '';
  if (navigator.onLine === false) hinweis = 'Ohne Verbindung: nur bereits geladene Dateien.';
  else try { for (const r of await Promise.all(I.map(v => dateienListe(null, 'vorgang:' + v)))) D.push(...(r.liste || []).map(f => ({ ...f, bezug: f.bezug || '' }))); } catch (e) { hinweis = 'Ohne Verbindung: nur bereits geladene Dateien.'; }
  if (!d.isConnected) return;
  const FO = K.sammlung({ kette, dateien: D.map(f => ({ id: f.id, name: f.name, kat: f.kat, bezug: f.bezug })) }).fotos;
  d.innerHTML = `${hinweis ? `<p class="mut klein">${esc(hinweis)}</p>` : ''}${FO.length ? `<ul class="schlicht">${FO.map(f => `<li><a href="#/auftrag/${esc(au.id)}/phase-${esc(f.vorgang)}/dokumente">${esc(f.name)}</a> <small class="mut">${esc(f.schritt)}</small></li>`).join('')}</ul>` : hinweis ? '' : '<p class="leer">Noch keine Fotos.</p>'}`;
}
