// BMA Servicebuch – ungespeicherte Änderungen in den Einstellungen (29.12.2026): vor dem Verlassen der Seite nachfragen.
// Zwei Wege: Bereiche mit data-sichern="Name" (Formulare: jede Eingabe darin zählt, bis „Speichern“ gespeichert() ruft oder die Seite neu gezeichnet ist)
// und angemeldete Arbeitskopien (arbeitskopie: Listen, Prüfregeln, Anlagentyp), die auch ein Neuzeichnen überstehen.
import { $, $$, frage } from './kern.js';
import { S } from './speicher.js';

const KOPIEN = [];
/** Arbeitskopie anmelden: name() → Name der Seite, solange etwas offen ist, sonst '' · weg(): Kopie verwerfen */
export const arbeitskopie = (name, weg) => { KOPIEN.push({ name, weg }); };
const merken = e => { const z = e.target.closest?.('[data-sichern]'); if (z) z._offen = true; };
document.addEventListener('input', merken); document.addEventListener('change', merken);
/** Nach dem Speichern ohne Neuzeichnen: der Bereich gilt wieder als gespeichert */
export const gespeichert = () => { for (const z of $$('[data-sichern]')) z._offen = false; };
/** Name der Seite mit ungespeicherten Änderungen, sonst '' (auch nach dem Abmelden) */
export const ungespeichert = () => !S.token || !$('#einh') ? '' : KOPIEN.map(k => k.name()).find(Boolean) || $$('[data-sichern]').find(z => z._offen)?.dataset.sichern || '';
/** → true, wenn nichts offen ist oder der Benutzer verwirft */
export async function verlassenFragen() {
  const n = ungespeichert(); if (!n) return true;
  if (!await frage('Nicht gespeichert', `Die Änderungen unter „${n}“ sind noch nicht gespeichert. Beim Verlassen gehen sie verloren.`, 'Verwerfen', 'Hier bleiben')) return false;
  KOPIEN.forEach(k => k.weg()); gespeichert(); return true;
}
let fragt = false;
const weiter = async tun => { if (fragt) return; fragt = true; const ja = await verlassenFragen(); fragt = false; if (ja) tun(); };
// Verweis angeklickt: fragen, bevor die Adresse wechselt
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || a.target || a.href === location.href || !ungespeichert()) return;
  e.preventDefault(); e.stopImmediatePropagation(); weiter(() => { location.href = a.href; });
}, true);
// Adresse schon gewechselt („Zurück“ des Browsers, Blättern am Handy): Adresse zurückstellen, dann fragen. Zuerst (capture), damit weder die Seite wechselt
// noch eine Arbeitskopie verworfen wird, bevor die Antwort da ist
addEventListener('hashchange', e => {
  if (!ungespeichert()) return;
  e.stopImmediatePropagation();
  const ziel = location.href; history.replaceState(history.state, '', e.oldURL); weiter(() => location.replace(ziel));
}, true);
