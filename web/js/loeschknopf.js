// BMA Servicebuch – Lösch-Schaltfläche in Zeilen und Listen (31.12.2026): klein, grau, ohne Rand; Rot erst beim Zeigen. Rein, ohne Imports.
// Papierkorb = der Eintrag wird gelöscht. × = eine Zeile wird aus einer Eingabe oder Zuordnung genommen. Aussehen: „.b.loesch“ in app.css.
// Der Name der Aktion gehört immer dazu (Vorlesehilfe und Hinweis beim Zeigen). tests/loeschknopf_test.mjs prüft jede Schaltfläche im Programm.
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const PAPIERKORB = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/></svg>';
/** Eintrag löschen. attr = fertige Attribute (data-a="…"), name = Name der Aktion, z. B. „Plan Erdgeschoss löschen“ */
export const loeschKnopf = (attr, name) => `<button type="button" class="b loesch" ${attr} aria-label="${e(name)}" title="${e(name)}">${PAPIERKORB}</button>`;
/** Zeile herausnehmen */
export const wegKnopf = (attr, name) => `<button type="button" class="b loesch loesch" ${attr} aria-label="${e(name)}" title="${e(name)}">×</button>`;
