// BMA Servicebuch – Mithören der seriellen Schnittstelle der Zentrale (nur lesen)
// Weg 1: Web Serial direkt im Browser (Chrome/Edge, nur bei https oder localhost).
// Weg 2: Schnittstellen-Helfer „mitlesen.py“ auf diesem Rechner (http://127.0.0.1:8765), auch ohne https.
// Jede Feuer-/Testalarm-Meldung mit Gruppe und Melder kann den Melder in der laufenden Prüfung sofort als geprüft setzen.
import { A, UI, $, esc, toast, jetztIso, dialog, felder, lesen } from './kern.js';
import { hol, speichere } from './speicher.js';

const HELFER = 'http://127.0.0.1:8765';
const M = { an: false, weg: '', pid: '', aid: '', rec: '', profil: null, port: null, leser: null, seit: 0, timer: null, letzte: [], live: true, puffer: [], spTimer: null };
export const mithoerenAktiv = () => M.an;
const ALARM = /feuer|test|revision|alarm/i;

async function profilLaden(name) {
  const p = await (await fetch(`profile/${encodeURIComponent(name || 'beispiel')}.json`, { cache: 'no-cache' })).json();
  p._r = (p.regeln || []).map(r => [r.typ, new RegExp(r.regex, 'i')]);
  return p;
}
function auswerten(p, zeile) {
  for (const [typ, rx] of p._r) { const m = zeile.match(rx); if (m) { const g = m.groups || {}; return { typ, mg: g.mg ? +g.mg : null, nr: g.melder ? +g.melder : null, text: (g.text || '').trim() }; } }
  return { typ: 'sonstiges', mg: null, nr: null, text: '' };
}

export function mithoerenPanel(p, a) {
  const hier = M.an && M.pid === p.id;
  return `<details class="karte mithoeren" ${hier ? 'open' : ''}><summary>Schnittstelle der Zentrale mithören ${hier ? `<span class="marke gruen">läuft (${esc(M.weg)})</span>` : ''}</summary>
    ${hier ? `<div class="knopfreihe links"><label class="check"><input type="checkbox" data-c="mhLive" ${M.live ? 'checked' : ''}> Feuer-/Testalarme sofort als geprüft setzen</label><button class="b" data-a="mhStopp">Mithören beenden</button></div>
      <div class="tabelle-rahmen klein"><table class="liste eng" id="mh-liste"><tbody>${M.letzte.slice(-12).reverse().map(zeileHtml).join('')}</tbody></table></div>`
      : `<p class="mut">Liest die Protokoll-/Druckerschnittstelle (nur lesen). Profil: <b>${esc(a.profil || 'beispiel')}</b> (Anlage bearbeiten › Schnittstellenprofil).
        Direkt im Browser geht es mit Chrome oder Edge über https; sonst den Schnittstellen-Helfer „mitlesen.py“ auf diesem Rechner starten.</p>
      <p><button class="b" data-a="mhSerial" ${'serial' in navigator ? '' : 'disabled title="Dieser Browser bzw. diese Verbindung (ohne https) unterstützt Web Serial nicht"'}>Direkt (Web Serial)</button>
      <button class="b" data-a="mhHelfer">Über den Helfer</button></p>`}</details>`;
}
const zeileHtml = e => `<tr><td>${esc(e.ts.slice(11))}</td><td>${esc(e.typ)}</td><td>${e.mg ?? ''}${e.nr != null ? '/' + e.nr : ''}</td><td><small>${esc(e.roh)}</small></td></tr>`;

function start(weg, pid) {
  const p = hol(pid);
  Object.assign(M, { an: true, weg, pid, aid: p.anlage, letzte: [], puffer: [] });
  M.rec = speichere('ereignisse', null, { anlage: p.anlage, pruefung: pid, quelle: 'Schnittstelle', fmt: weg + ' · ' + (M.profil?.name || ''), zeit: jetztIso(), ev: [] });
  UI.neuZeichnen();
}
function ereignis(e) {
  e.ts = e.ts || jetztIso();
  M.letzte.push(e); if (M.letzte.length > 500) M.letzte.shift();
  M.puffer.push({ ts: e.ts, typ: e.typ, st: e.typ, mg: e.mg, nr: e.nr, zeile: e.roh, pruef: ALARM.test(e.typ) && e.mg != null && e.nr != null });
  clearTimeout(M.spTimer); M.spTimer = setTimeout(sichern, 1500);
  const t = $('#mh-liste tbody'); if (t) { t.insertAdjacentHTML('afterbegin', zeileHtml(e)); while (t.rows.length > 12) t.deleteRow(-1); }
  if (M.live && ALARM.test(e.typ) && !/vor/i.test(e.typ) && e.mg != null && e.nr != null) {
    const p = hol(M.pid), a = hol(M.aid), key = `${e.mg}/${e.nr}`;
    const da = (a.gruppen || []).some(g => g.mg === e.mg && (g.melder || []).some(m => m.nr === e.nr));
    if (!da) { toast(`Meldung MG ${e.mg}/${e.nr}: dieser Melder ist in der Anlage nicht erfasst.`); return; }
    if (p[`m_${e.mg}`]?.[e.nr]?.e) return;
    import('./pruefung.js').then(m => { m.melderSetzen(M.pid, key, 'ok', { ts: e.ts, quelle: 'Schnittstelle' }); if (!document.querySelector('dialog[open]') && (document.activeElement?.id === 'pp-abschnitt' || !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || ''))) UI.neuZeichnen(); });
  }
}
function sichern() {
  if (!M.rec || !M.puffer.length) return;
  const r = hol(M.rec); speichere('ereignisse', M.rec, { ev: [...(r?.ev || []), ...M.puffer] }); M.puffer = [];
}
async function stopp() {
  clearInterval(M.timer); M.timer = null;
  try { if (M.leser) { await M.leser.cancel(); M.leser = null; } if (M.port) { await M.port.close(); M.port = null; } } catch (e) { }
  if (M.weg === 'Helfer') fetch(HELFER + '/stopp', { method: 'POST' }).catch(() => {});
  sichern(); M.an = false; UI.neuZeichnen();
}

A.mhLive = el => { M.live = el.checked; };
A.mhStopp = () => stopp();
A.mhSerial = async () => {
  const pid = location.hash.split('/')[2], p = hol(pid), a = hol(p.anlage);
  try {
    M.profil = await profilLaden(a.profil);
    const port = await navigator.serial.requestPort();
    const s = M.profil.serial || {};
    await port.open({ baudRate: s.baudrate || 9600, dataBits: s.bytesize || 8, stopBits: s.stopbits || 1, parity: { N: 'none', E: 'even', O: 'odd' }[s.parity || 'N'] });
    M.port = port; start('Web Serial', pid);
    const dec = new TextDecoder(M.profil.encoding === 'latin-1' ? 'windows-1252' : (M.profil.encoding || 'utf-8'));
    let rest = '';
    (async () => {
      while (M.port && M.port.readable) {
        M.leser = M.port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await M.leser.read(); if (done) break;
            rest += dec.decode(value, { stream: true });
            const teile = rest.split(/\r\n|\r|\n/); rest = teile.pop();
            for (const z of teile) if (z.trim()) ereignis({ ...auswerten(M.profil, z), roh: z.trim().slice(0, 400) });
          }
        } catch (e) { break; } finally { try { M.leser?.releaseLock(); } catch (e) { } }
      }
    })();
  } catch (e) { if (e.name !== 'NotFoundError') toast('Schnittstelle: ' + e.message, 'fehler'); }
};
A.mhHelfer = async () => {
  const pid = location.hash.split('/')[2], p = hol(pid), a = hol(p.anlage);
  let ports;
  try { ports = (await (await fetch(HELFER + '/ports')).json()).ports; }
  catch (e) { toast('Der Schnittstellen-Helfer läuft nicht. Bitte „Schnittstelle mithoeren.cmd“ (bzw. python mitlesen.py) auf diesem Rechner starten.', 'fehler'); return; }
  const x = await dialog('Schnittstelle wählen', felder([['port', 'Schnittstelle', 'wahl', { werte: ports.map(q => [q.port, `${q.port} – ${q.name}`]), pflicht: true }], ['profil', 'Profil', 'text', { std: a.profil || 'beispiel' }]]), { okText: 'Starten', beiOk: d => lesen(d) });
  if (!x) return;
  try {
    const r = await fetch(HELFER + '/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) });
    const j = await r.json(); if (!r.ok) throw new Error(j.fehler || 'Start fehlgeschlagen');
    const st = await (await fetch(HELFER + '/ereignisse?seit=0')).json(); M.seit = Math.max(0, ...st.ereignisse.map(e => e.n));
    M.profil = { name: x.profil }; start('Helfer', pid);
    M.timer = setInterval(async () => {
      try {
        const e = await (await fetch(`${HELFER}/ereignisse?seit=${M.seit}`)).json();
        for (const x2 of e.ereignisse) { M.seit = Math.max(M.seit, x2.n); ereignis({ ts: x2.ts, typ: x2.typ, mg: x2.mg, nr: x2.nr, roh: x2.roh }); }
        if (!e.laeuft) { const s = await (await fetch(HELFER + '/status')).json(); if (s.fehler) toast('Schnittstelle: ' + s.fehler, 'fehler'); stopp(); }
      } catch (err) { toast('Verbindung zum Helfer verloren.', 'fehler'); stopp(); }
    }, 1000);
  } catch (e) { toast(e.message, 'fehler'); }
};
