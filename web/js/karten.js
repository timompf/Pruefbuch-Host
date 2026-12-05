// BMA Servicebuch – Listen am Handy als Karten (seit 1.5.3). Jede Zelle einer Tabelle „liste“ trägt die Überschrift ihrer Spalte als data-l;
// app.css zeigt damit bis 700 px Breite jede Zeile als Karte mit festem Raster (Beschriftung über dem Wert, leere Angabe „–“ an ihrem Platz).
// Zellen unter einer leeren Überschrift (Knöpfe) erhalten die Klasse „aktion“, Zellen über mehrere Spalten „voll“, Zellen ohne Inhalt „ohne“.
// Ausnahmen (Matrizen, Wiki, Import-Vorschauen) tragen die Klasse „breit“ und bleiben Tabellen, die in ihrem Rahmen scrollen.

/** Tabellen unter wurzel (oder wurzel selbst) beschriften */
export function beschriften(wurzel = document) {
  const T = wurzel.matches?.('table.liste') ? [wurzel] : wurzel.querySelectorAll ? wurzel.querySelectorAll('table.liste') : [];
  for (const t of T) {
    const r = t.parentElement;
    if (r?.classList.contains('tabelle-rahmen')) r.classList.toggle('kartenrahmen', !t.classList.contains('breit'));
    const kopf = t.tHead?.rows[0]; if (!kopf) continue;
    const namen = [];
    for (const th of kopf.cells) for (let i = 0; i < (th.colSpan || 1); i++) namen.push(th.textContent.trim());
    for (const tb of t.tBodies) for (const tr of tb.rows) {
      let s = 0;
      for (const td of tr.cells) {
        const n = namen[s] || '';
        if (td.dataset.l !== n) td.dataset.l = n;
        td.classList.toggle('aktion', !n && td.colSpan <= 1);
        td.classList.toggle('voll', td.colSpan > 1);
        td.classList.toggle('ohne', !td.textContent.trim() && !td.querySelector('img,input,select,textarea,button,svg,canvas,a'));
        s += td.colSpan || 1;
      }
    }
  }
}

// Neu gezeichnete Seiten, Teil-Neuzeichnungen und Dialoge: hinzugefügte Tabellen und Zeilen beschriften
const offen = new Set();
let geplant = false;
function abarbeiten() {
  geplant = false;
  for (const n of offen) { const t = n.closest?.('table.liste'); beschriften(t || n); }
  offen.clear();
}
new MutationObserver(liste => {
  for (const m of liste) for (const n of m.addedNodes) if (n.nodeType === 1) offen.add(n);
  if (offen.size && !geplant) { geplant = true; queueMicrotask(abarbeiten); }
}).observe(document.documentElement, { childList: true, subtree: true });
beschriften(document);
