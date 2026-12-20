// BMA Servicebuch – Melderalter-Übersicht als reine Logik (ohne Imports, Test: tests/melderalter_test.mjs).
// Auftrag 20.12.2026: Die Spalten „Art“ und „Melderalter“ rechts in der Melder-Matrix der Anlage entfallen; stattdessen steht unter der Matrix
// eine Übersicht nach Herstellungsjahr und im Reiter „Übersicht“ der Anlage eine Kurzfassung.

const zahlSort = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true });
const plusJahr = d => `${+d.slice(0, 4) + 1}${d.slice(4)}`;

/** Melder [{mg, jahr: Herstellungsjahr (Zahl) oder null, tausch: Austauschdatum 'JJJJ-MM-TT' oder ''}] und heute ('JJJJ-MM-TT') →
    { n, mitAlter, faellig, bald, aeltestes, juengstes, schnitt (Ø Alter in Jahren, gerundet), zeilen: [{jahr, alter, n, gruppen, faellig, bald, tausch}], ohne: {n, gruppen} }
    faellig: Austausch bis heute · bald: Austausch nach heute, höchstens ein Jahr später · tausch: frühestes Austauschdatum des Jahrgangs */
export function alterUebersicht(L, heute) {
  const jj = +heute.slice(0, 4), grenze = plusJahr(heute), J = new Map(), ohne = { n: 0, gruppen: new Set() };
  let faellig = 0, bald = 0, summe = 0;
  for (const m of L || []) {
    if (!Number.isInteger(m.jahr)) { ohne.n++; ohne.gruppen.add(m.mg); continue; }
    const z = J.get(m.jahr) || { jahr: m.jahr, alter: jj - m.jahr, n: 0, gruppen: new Set(), faellig: 0, bald: 0, tausch: '' }; J.set(m.jahr, z);
    z.n++; z.gruppen.add(m.mg); summe += z.alter;
    if (m.tausch && (!z.tausch || m.tausch < z.tausch)) z.tausch = m.tausch;
    if (m.tausch && m.tausch <= heute) { z.faellig++; faellig++; } else if (m.tausch && m.tausch <= grenze) { z.bald++; bald++; }
  }
  const zeilen = [...J.values()].sort((a, b) => a.jahr - b.jahr).map(z => ({ ...z, gruppen: [...z.gruppen].sort(zahlSort) })), mitAlter = (L || []).length - ohne.n;
  return { n: (L || []).length, mitAlter, faellig, bald, aeltestes: zeilen[0]?.jahr ?? null, juengstes: zeilen.at(-1)?.jahr ?? null,
    schnitt: mitAlter ? Math.round(summe / mitAlter) : null, zeilen, ohne: { n: ohne.n, gruppen: [...ohne.gruppen].sort(zahlSort) } };
}

/** Meldegruppen kurz: „MG 1–3, 5, 7, 8“ (Bereiche ab drei Gruppen); mehr als max Einträge: „… und n weitere“ */
export function gruppenKurz(G, max = 12) {
  const S = [...new Set((G || []).map(String))].sort(zahlSort); if (!S.length) return '';
  const T = []; let i = 0;
  while (i < S.length) {
    let j = i; while (j + 1 < S.length && /^\d+$/.test(S[j + 1]) && +S[j + 1] === +S[j] + 1) j++;
    if (j - i >= 2) T.push(`${S[i]}–${S[j]}`); else for (let k = i; k <= j; k++) T.push(S[k]);
    i = j + 1;
  }
  return 'MG ' + (T.length > max ? `${T.slice(0, max).join(', ')} und ${T.length - max} weitere` : T.join(', '));
}
