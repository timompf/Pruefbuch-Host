// BMA Servicebuch – Plan oder Bild in eine Ansicht laden (30.12.2026): Bis es da ist, steht dort ein Hinweis (ladehinweis.js) statt eines kaputten Bildes.
// Kommt die Datei später (Verbindung, Abgleich), erscheint sie ohne Neuladen der Seite.
import { esc } from './kern.js';
import { dateiUrl, beobachte } from './speicher.js';
import { hinweis, grundAus, wartezeit } from './ladehinweis.js';

const LAUF = new Map(), LETZTE = new Map();   // je Datei: laufende Anfrage; letzter Fehlschlag { grund, meldung, zeit, versuch } – bleibt beim Neuzeichnen stehen
const PAUSE = 2500;                            // so lange nach einem Fehlschlag stößt Neuzeichnen oder Abgleich keinen neuen Versuch an
const holen = id => { if (!LAUF.has(id)) LAUF.set(id, dateiUrl(id).finally(() => LAUF.delete(id))); return LAUF.get(id); };

/** id: Datei · bild: <img> · kasten: Fläche, in der Bild und Hinweis stehen · was: „Der Plan“ · sperren: Bedienelemente, die erst mit dem Bild gehen
 *  da(url): Bild ist zu sehen · kaputt(): statt des Hinweises „lässt sich nicht anzeigen“ */
export function bildLaden({ id, bild, kasten, was = 'Der Plan', sperren = [], da = null, kaputt = null }) {
  let uhr = 0, fertig = false, ab = () => {};
  const H = document.createElement('div'); H.className = 'ladehinweis'; H.setAttribute('role', 'status');
  kasten.classList.add('ohnebild'); kasten.append(H); for (const s of sperren) s.inert = true;
  const zeige = (grund, meldung) => {
    const t = hinweis(grund, was, meldung), wart = grund === 'laedt';
    if (H.dataset.grund === grund) return;   // unverändert: Vorlesehilfen nicht wiederholen lassen
    H.dataset.grund = grund; H.innerHTML = `${wart ? '<span class="ladering" aria-hidden="true"></span>' : ''}<b>${esc(t.titel)}</b>${t.text ? `<span>${esc(t.text)}</span>` : ''}${wart ? '' : '<button type="button" class="b" data-nochmal>Erneut versuchen</button>'}`;
  };
  const ende = () => { fertig = true; clearTimeout(uhr); ab(); removeEventListener('online', sofort); };
  const scheitern = (grund, meldung) => {
    const v = { grund, meldung, zeit: Date.now(), versuch: (LETZTE.get(id)?.versuch ?? -1) + 1 }; LETZTE.set(id, v); zeige(grund, meldung);
    const w = wartezeit(grund, v.versuch); clearTimeout(uhr); if (w) uhr = setTimeout(los, w);
  };
  async function los() {
    clearTimeout(uhr); if (fertig) return; if (!kasten.isConnected) return ende();
    let u; try { u = await holen(id); } catch (e) { if (!fertig) scheitern(grundAus(e), e.message); return; }
    if (fertig) return; if (!kasten.isConnected) return ende();
    bild.src = u;
    try { await bild.decode(); } catch { if (!bild.naturalWidth) { if (fertig) return; if (kaputt) { ende(); kaputt(); } else scheitern('kaputt'); return; } }
    if (fertig) return; ende(); LETZTE.delete(id); H.remove(); kasten.classList.remove('ohnebild'); for (const s of sperren) s.inert = false; da?.(u);
  }
  const ruht = () => { const l = LETZTE.get(id); return !!l && !wartezeit(l.grund, 0); };
  const sofort = () => { if (!fertig && !LAUF.has(id) && !ruht()) los(); };
  H.addEventListener('click', e => { if (!e.target.closest('[data-nochmal]')) return; LETZTE.delete(id); H.dataset.grund = ''; zeige('laedt'); kasten.focus?.({ preventScroll: true }); los(); });
  addEventListener('online', sofort);
  ab = beobachte((ids, quelle) => { if (!kasten.isConnected) ende(); else if (quelle === 'server' && Date.now() - (LETZTE.get(id)?.zeit || 0) > PAUSE) sofort(); });
  const l = LETZTE.get(id), rest = l ? Math.max(0, l.zeit + Math.max(PAUSE, wartezeit(l.grund, l.versuch)) - Date.now()) : 0;
  if (l && (rest || ruht())) { zeige(l.grund, l.meldung); if (!ruht()) uhr = setTimeout(los, rest); } else { zeige('laedt'); los(); }
  return ende;
}
