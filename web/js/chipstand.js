// Zustand des Abgleich-Punkts (Kopfzeile): reine Logik ohne Imports.
// k = Farbe (blau läuft · grau ohne Server · rot Fehler/Server nicht erreichbar · gelb Daten ausstehend · grün abgeglichen),
// t = langer Text, z = Kurzzeichen am Handy (höchstens drei Zeichen).
export function chipZustand({ laeuft, online, fehler, offen = 0, warte = 0, nurLokal } = {}) {
  const n = (offen || 0) + (warte || 0), zahl = n > 99 ? '99+' : String(n);
  const s = n ? ' · ' + n + ' ausstehend' : '';
  if (laeuft) return { k: 'blau', t: 'Abgleich läuft …', z: '↻' };
  if (nurLokal) return { k: 'grau', t: 'Ohne Server', z: '⦸' };
  if (online === false) return { k: 'rot', t: 'Server nicht erreichbar' + s, z: '⚠' };
  if (fehler) return { k: 'rot', t: 'Fehler beim Abgleich' + s, z: '⚠' };
  if (n) return { k: 'gelb', t: `${n} ausstehend`, z: zahl };
  return { k: 'gruen', t: 'Abgeglichen', z: '✓' };
}
// Eingabe für chipZustand: im Browser aus dem Zustand der Oberfläche S; auf einem Gerät (Android-App, geraet.py) sprechen Oberfläche
// und lokaler Dienst über 127.0.0.1 – dort zählen Kopplung, Netz, offene Daten und Lauf des Geräts (g = Antwort von /geraet/status, sonst null);
// g.fehler ist der letzte Fehler des Geräts beim Abgleich mit dem Server (hub_fehler) und färbt den Punkt rot.
export function chipEingang(S, g) {
  if (!g) return { laeuft: S.laeuft, online: S.online, fehler: S.fehler, offen: S.offen, warte: S.warte, nurLokal: false };
  return { laeuft: !!(S.laeuft || g.laeuft), online: !!g.netz, fehler: S.fehler || g.fehler, offen: (S.offen || 0) + (g.offen || 0), warte: S.warte, nurLokal: !g.gekoppelt };
}
