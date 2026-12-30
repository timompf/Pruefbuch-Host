// BMA Servicebuch – Dateien ansehen (30.12.2026): Bilder in einem Fenster mit Zoom (zoomflaeche.js), alles andere im passenden Programm.
// In der App lädt die Hülle keine zweite Seite: Dort geht der Inhalt an Android, das ihn ablegt und öffnet.
import { $, esc, dialog, toast, blobB64 } from './kern.js';
import { dateiUrl, warteschlange, api } from './speicher.js';
import { zoomFlaeche, leiste } from './zoomflaeche.js';
import { bildLaden } from './bildladen.js';
import { hinweis, grundAus } from './ladehinweis.js';

const BILD = /\.(jpe?g|png|gif|webp|bmp|avif)$/i, ENDUNG = /\.(pdf|jpe?g|png|gif|webp|bmp|avif|svg|docx?|xlsx?|pptx?|txt|csv|dwg|dxf|zip|msg|eml|od[ts]|rtf|xml|log|mdb)$/i, IM_TAB = /\.(pdf|jpe?g|png|gif|webp|txt)$/i;
/** Inhalt der Datei; nicht über fetch(dateiUrl), das sperrt die Sicherheitsregel der Seite (connect-src) */
const inhalt = async id => (await warteschlange()).find(f => f.id === id)?.blob || api('dateien/' + encodeURIComponent(id), { antwort: 'blob' });
const istBild = async u => { const b = new Image(); b.src = u; try { await b.decode(); return true; } catch { return false; } };

/** Bild im Fenster: ganz zu sehen, zoomen und bewegen wie der Plan. Solange es lädt oder fehlt, steht dort der Hinweis. → 'kaputt', wenn die Datei kein Bild ist */
function bildFenster(titel, id) {
  let waechter = null, ladenAus = null;
  return dialog(titel, `${leiste()}<div class="zoomflaeche" tabindex="0" role="group" aria-label="Bild, mit den Pfeiltasten verschieben"><img class="foto-gross" alt="${esc(titel)}" draggable="false"></div>`, { breit: true, knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' }, d => {
    d.classList.add('zoomfenster'); const fl = $('.zoomflaeche', d), bild = $('img', fl);
    const ZF = zoomFlaeche({ fl, leiste: $('.zoomleiste', d), rad: 'immer', doppelt: true, inhalt: () => bild.getBoundingClientRect(),
      groesse: z => { const r = bild.naturalHeight / bild.naturalWidth || 1; bild.style.width = Math.floor(Math.min(fl.offsetWidth - 2, (fl.offsetHeight - 2) / r, Math.max(bild.naturalWidth, 240))) * z + 'px'; } });
    waechter = new ResizeObserver(() => ZF.neu()); waechter.observe(fl); d.addEventListener('keydown', ZF.taste);
    fl.focus({ preventScroll: true });   // Tasten wirken sofort
    ladenAus = bildLaden({ id, bild, kasten: fl, was: 'Das Bild', sperren: [$('.zoomleiste', d)], da: () => ZF.neu(), kaputt: () => d._fertig('kaputt') });
  }).finally(() => { waechter?.disconnect(); ladenAus?.(); });
}
/** Datei öffnen: { id, name, titel }. Ohne Endung im Namen entscheidet der Inhalt, ob es ein Bild ist. */
export async function dateiZeigen({ id, name = 'Datei', titel = name }) {
  if (BILD.test(name) && await bildFenster(titel, id) !== 'kaputt') return;
  const laedt = setTimeout(() => toast('Die Datei wird geladen …'), 600);
  try {
    const endung = ENDUNG.test(name), u = await dateiUrl(id);
    if (!endung && await istBild(u)) { clearTimeout(laedt); await bildFenster(titel, id); return; }
    if (window.SBAndroid?.speichern) { const b = await inhalt(id); window.SBAndroid.speichern(endung || b.type !== 'application/pdf' ? name : name + '.pdf', await blobB64(b), b.type || 'application/octet-stream', true); return; }
    const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; if (endung && !IM_TAB.test(name)) a.download = name; a.click();
  } catch (e) { const g = grundAus(e), t = hinweis(g, 'Die Datei', e.message); toast(`${t.titel} ${g === 'fehlt' || g === 'fehler' ? t.text : 'Bitte später erneut öffnen.'}`.trim(), 'fehler'); }
  finally { clearTimeout(laedt); }
}
