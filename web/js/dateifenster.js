// BMA Servicebuch – Dateien ansehen (30.12.2026): Bilder in einem Fenster mit Zoom (zoomflaeche.js), alles andere im passenden Programm.
// In der App lädt die Hülle keine zweite Seite: Dort geht der Inhalt an Android, das ihn ablegt und öffnet.
import { $, esc, dialog, toast, blobB64 } from './kern.js';
import { dateiUrl, dateiBlob } from './speicher.js';
import { zoomFlaeche, leiste } from './zoomflaeche.js';
import { bildLaden } from './bildladen.js';
import { hinweis, grundAus } from './ladehinweis.js';

const BILD = /\.(jpe?g|png|gif|webp|bmp|avif)$/i, ENDUNG = /\.(pdf|jpe?g|png|gif|webp|bmp|avif|svg|docx?|xlsx?|pptx?|txt|csv|dwg|dxf|zip|msg|eml|od[ts]|rtf|xml|log|mdb)$/i, IM_TAB = /\.(pdf|jpe?g|png|gif|webp|txt)$/i;
/** Inhalt der Datei; nicht über fetch(dateiUrl), das sperrt die Sicherheitsregel der Seite (connect-src) */
const inhalt = dateiBlob;
const istBild = async u => { const b = new Image(); b.src = u; try { await b.decode(); return true; } catch { return false; } };

/** Bild im Fenster: ganz zu sehen, zoomen und bewegen wie der Plan. Solange es lädt oder fehlt, steht dort der Hinweis. → 'kaputt', wenn die Datei kein Bild ist */
/** folge: Fotos zum Blättern [{ id, name, titel }] mit ‹ ›, Bild ↑/↓ und, solange das ganze Bild zu sehen ist, den Pfeiltasten */
function bildFenster(titel, id, folge = []) {
  let waechter = null, ladenAus = null, i = Math.max(0, folge.findIndex(x => x.id === id)); const viele = folge.length > 1;
  return dialog(titel, `<div class="foto-kopf">${leiste()}${viele ? `<div class="foto-folge"><button type="button" class="b" data-blatt="-1" aria-label="Voriges Foto">‹</button><span role="status"></span><button type="button" class="b" data-blatt="1" aria-label="Nächstes Foto">›</button></div>` : ''}</div><div class="zoomflaeche" tabindex="0" role="group" aria-label="Bild, mit den Pfeiltasten verschieben"><img class="foto-gross" alt="${esc(titel)}" draggable="false"></div>`, { breit: true, knoepfe: '<button type="button" class="b primaer" data-zu>Schließen</button>' }, d => {
    d.classList.add('zoomfenster'); const fl = $('.zoomflaeche', d), bild = $('img', fl);
    const ZF = zoomFlaeche({ fl, leiste: $('.zoomleiste', d), rad: 'immer', doppelt: true, inhalt: () => bild.getBoundingClientRect(),
      groesse: z => { const r = bild.naturalHeight / bild.naturalWidth || 1; bild.style.width = Math.floor(Math.min(fl.offsetWidth - 2, (fl.offsetHeight - 2) / r, Math.max(bild.naturalWidth, 240))) * z + 'px'; } });
    waechter = new ResizeObserver(() => ZF.neu()); waechter.observe(fl); d.addEventListener('keydown', ZF.taste);
    fl.focus({ preventScroll: true });   // Tasten wirken sofort
    const zeigen = () => {
      const x = viele ? folge[i] : { id, titel }; ladenAus?.(); bild.removeAttribute('src'); bild.alt = x.titel; $('header h2', d).textContent = x.titel;
      if (viele) { $('.foto-folge [role=status]', d).textContent = `${i + 1} von ${folge.length}`; $('[data-blatt="-1"]', d).disabled = !i; $('[data-blatt="1"]', d).disabled = i === folge.length - 1; }
      ladenAus = bildLaden({ id: x.id, bild, kasten: fl, was: 'Das Bild', sperren: [$('.zoomleiste', d)], da: () => { ZF.setze(1); ZF.neu(); }, ...(viele ? {} : { kaputt: () => d._fertig('kaputt') }) });
    };
    const blaettern = n => { if (!folge[i + n]) return; i += n; zeigen(); if (document.activeElement?.disabled || document.activeElement === document.body) fl.focus({ preventScroll: true }); };
    if (viele) {
      d.addEventListener('click', e => { const b = e.target.closest('[data-blatt]'); if (b) blaettern(+b.dataset.blatt); });
      d.addEventListener('keydown', e => { const n = { PageUp: -1, PageDown: 1, ...(ZF.z <= 1 ? { ArrowLeft: -1, ArrowRight: 1 } : {}) }[e.key]; if (n && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); blaettern(n); } }, true);
    }
    zeigen();
  }).finally(() => { waechter?.disconnect(); ladenAus?.(); });
}
/** Datei öffnen: { id, name, titel, folge } (folge: Fotos der Liste zum Blättern). Ohne Endung im Namen entscheidet der Inhalt, ob es ein Bild ist. */
export async function dateiZeigen({ id, name = 'Datei', titel = name, folge = [] }) {
  if (BILD.test(name) && await bildFenster(titel, id, folge) !== 'kaputt') return;
  const laedt = setTimeout(() => toast('Die Datei wird geladen …'), 600);
  try {
    const endung = ENDUNG.test(name), u = await dateiUrl(id);
    if (!endung && await istBild(u)) { clearTimeout(laedt); await bildFenster(titel, id); return; }
    if (window.SBAndroid?.speichern) { const b = await inhalt(id); window.SBAndroid.speichern(endung || b.type !== 'application/pdf' ? name : name + '.pdf', await blobB64(b), b.type || 'application/octet-stream', true); return; }
    const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; if (endung && !IM_TAB.test(name)) a.download = name; a.click();
  } catch (e) { const g = grundAus(e), t = hinweis(g, 'Die Datei', e.message); toast(`${t.titel} ${g === 'fehlt' || g === 'fehler' ? t.text : 'Bitte später erneut öffnen.'}`.trim(), 'fehler'); }
  finally { clearTimeout(laedt); }
}
