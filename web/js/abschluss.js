// BMA Servicebuch – zweiter Abschluss derselben Prüfung wird Revision (P4, Entscheidung B2; Festlegungen 2–4 vom 15.12.2026). Rein, ohne Imports.
// abschluesseZusammenfuehren(server, geraet) → { felder, konflikte: [{ feld, verworfen, behalten }], zusammenfassung }.
// „kette“ und „h“ bleiben je Quelle (Prüfkette nachvollziehbar); der Vermerk steht in kette_vermerk = { server, geraet, art: 'zusammengeführt' }.
// Dieselben Regeln wie lib/revision2.py (Server); beide werden gegen tests/beispieldaten/abschluesse_faelle.json geprüft
// (tests/abschluss_test.mjs, tests/revision2_test.py). Eine Änderung hier gehört immer auch dort hin.

/** = mangelstatus in web/katalog.json (der Server lädt den Katalog nicht; der Test prüft die Gleichheit) */
export const MANGELSTATUS = ['Defekt', 'Eingeschränkt funktionsfähig', 'Austausch erforderlich'];
const JE_SCHLUESSEL = new Set(['punkte', 'steuer', 'geraete', 'netz', 'bau', 'zusatz', 'ibk']);   // dazu IBN-Abschnitte i_<id>
const SPAETER = new Set(['datum', 'abgeschlossen']);
const NIE = new Set(['protokoll']);
export const KETTE_ZUSAMMEN = 'zusammengeführt';

const kanon = v => Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, kanon(v[k])])) : v;
const json = v => JSON.stringify(kanon(v));
const gleich = (a, b) => json(a) === json(b);
const kopie = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
const istObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** Sortierschlüssel: Ziffernfolgen als Zahl (MG 2 vor MG 12) – wie _natuerlich in lib/revision2.py */
const nat = s => { s = String(s); return /^[0-9]+$/.test(s) ? s.padStart(12, '0') : s; };
const vgl = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const natSort = L => [...L].sort((a, b) => vgl(nat(a), nat(b)));
/** Einträge von tage/techniker als Text; Objekte, Listen, null und Wahrheitswerte entfallen (wie _text_liste in lib/revision2.py) */
const textListe = L => (Array.isArray(L) ? L : []).filter(x => typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x))).map(String);
const istMangel = v => { const w = istObj(v) ? v.e : v; return typeof w === 'string' && MANGELSTATUS.includes(w); };

/** Melder-Ergebnisse (m_<mg>, u_<mg>) je Nr.: spätere Zeit (ts) gewinnt, bei gleicher Zeit das Gerät */
function jeNr(feld, s, g, K) {
  const erg = { ...s }, neu = [];
  for (const nr of natSort(Object.keys(g))) {
    const gw = g[nr];
    if (!(nr in s)) { erg[nr] = gw; neu.push(nr); continue; }
    const sw = s[nr]; if (gleich(sw, gw)) continue;
    const sts = istObj(sw) ? String(sw.ts || '') : '', gts = istObj(gw) ? String(gw.ts || '') : '';
    if (sts > gts) K.push({ feld, verworfen: { [nr]: gw }, behalten: { [nr]: sw } });
    else { erg[nr] = gw; K.push({ feld, verworfen: { [nr]: sw }, behalten: { [nr]: gw } }); }
  }
  return [erg, neu];
}
/** u_<mg> (erneut prüfen) je Nr.: gilt, sobald eine Seite es verlangt (logisches ODER, kein Konflikt) */
function unsicher(s, g) {
  const erg = { ...s };
  for (const nr of natSort(Object.keys(g))) if (!(nr in s) || !s[nr]) erg[nr] = g[nr];
  return [erg, natSort(Object.keys(g)).filter(nr => !(nr in s))];
}
/** Checklistenpunkt ck_<id> (ganzer Wert oder null): spätere Zeit (ts) gewinnt, bei gleicher Zeit das Gerät; Unterlegener als Konflikt */
function punkt(feld, s, g, K) {
  if (gleich(s, g)) return g;
  const sts = istObj(s) ? String(s.ts || '') : '', gts = istObj(g) ? String(g.ts || '') : '';
  if (sts > gts) { K.push({ feld, verworfen: g, behalten: s }); return s; }
  K.push({ feld, verworfen: s, behalten: g }); return g;
}
/** Objekte je Schlüssel: gleicher Schlüssel mit anderem Wert → Mangelstatus vor „ok“, sonst Gerät */
function jeSchluessel(feld, s, g, K) {
  const erg = { ...s };
  for (const k of natSort(Object.keys(g))) {
    const gw = g[k];
    if (!(k in s)) { erg[k] = gw; continue; }
    const sw = s[k]; if (gleich(sw, gw)) continue;
    if (istMangel(sw) && !istMangel(gw)) K.push({ feld, verworfen: { [k]: gw }, behalten: { [k]: sw } });
    else { erg[k] = gw; K.push({ feld, verworfen: { [k]: sw }, behalten: { [k]: gw } }); }
  }
  return erg;
}

export function abschluesseZusammenfuehren(server, geraet) {
  const S = kopie(server || {}), G = kopie(geraet || {}), felder = {}, konflikte = [], neuJeMg = {};
  for (const k of natSort(Object.keys(G))) {
    const gw = G[k], sw = S[k];
    if (NIE.has(k)) continue;
    if (/^ck_./.test(k)) felder[k] = k in S ? punkt(k, sw, gw, konflikte) : gw;
    else if (k === 'ckfest') felder[k] = (gw || sw) ? true : gw;
    else if (/^[mu]_./.test(k) && istObj(gw)) {
      let neu;
      if (istObj(sw)) [felder[k], neu] = k.startsWith('u_') ? unsicher(sw, gw) : jeNr(k, sw, gw, konflikte);
      else { felder[k] = gw; neu = natSort(Object.keys(gw)); }
      if (k.startsWith('m_') && neu.length) neuJeMg[k.slice(2)] = neu.length;
    } else if ((JE_SCHLUESSEL.has(k) || k.startsWith('i_')) && istObj(gw)) felder[k] = istObj(sw) ? jeSchluessel(k, sw, gw, konflikte) : gw;
    else if ((k === 'tage' || k === 'techniker') && Array.isArray(gw)) felder[k] = [...new Set([...textListe(gw), ...textListe(sw)])].sort(vgl);
    else if (k === 'neueMaengel' && Array.isArray(gw)) {
      const id = x => json(istObj(x) ? x.id : x), erg = Array.isArray(sw) ? [...sw] : [], da = new Set(erg.map(id));
      for (const x of gw) if (!da.has(id(x))) { erg.push(x); da.add(id(x)); }
      felder[k] = erg;
    } else if (SPAETER.has(k)) felder[k] = (gw || sw) ? [String(gw || ''), String(sw || '')].sort(vgl)[1] : gw;
    else felder[k] = gw;   // unterschriften, plaus, hinweise, abgleich, vo_*/no_*/el_*/ez_* (Felder je Eintrag) und alle übrigen: vom Gerät
  }
  if (S.ckfest && !('ckfest' in felder) && Object.keys(G).some(k => k.startsWith('ck'))) felder.ckfest = true;   // festgeschrieben bleibt es, auch wenn das Gerät es nicht sendet
  if (Object.keys(G).some(k => k.startsWith('m_'))) {
    // alle Meldegruppen gehören zur neuen Zählung: pos nach ts neu durchgezählt (auch Gruppen nur am Server)
    for (const [k, v] of Object.entries(S)) if (k.startsWith('m_') && istObj(v) && !(k in felder)) felder[k] = { ...v };
    const alle = [];
    for (const k of Object.keys(felder)) if (k.startsWith('m_') && istObj(felder[k])) {
      felder[k] = Object.fromEntries(Object.entries(felder[k]).map(([nr, e]) => [nr, istObj(e) ? { ...e } : e]));
      for (const [nr, e] of Object.entries(felder[k])) if (istObj(e)) alle.push([String(e.ts || ''), nat(k.slice(2)), nat(nr), k, nr]);
    }
    alle.sort((a, b) => vgl(a[0], b[0]) || vgl(a[1], b[1]) || vgl(a[2], b[2]) || vgl(a[3], b[3]) || vgl(a[4], b[4]));
    alle.forEach(([, , , k, nr], i) => { felder[k][nr].pos = i + 1; });
    // Vermerk, sobald beide Seiten Melder haben (auch in verschiedenen Meldegruppen); kette selbst bleibt unverändert
    const hat = d => Object.entries(d).some(([k, v]) => k.startsWith('m_') && istObj(v) && Object.keys(v).length);
    if (hat(S) && hat(G)) felder.kette_vermerk = { server: String(S.kette || ''), geraet: String(G.kette || ''), art: KETTE_ZUSAMMEN };
  }
  const teile = natSort(Object.keys(neuJeMg)).map(mg => `MG ${mg}: ${neuJeMg[mg]} Melder vom zweiten Gerät`);
  if (konflikte.length) teile.push(konflikte.length === 1 ? '1 abweichendes Ergebnis (siehe Konflikte)' : `${konflikte.length} abweichende Ergebnisse (siehe Konflikte)`);
  return { felder, konflikte, zusammenfassung: teile.join('; ') || 'keine neuen Ergebnisse vom zweiten Gerät' };
}

// ---------------------------------------------------------------- Anzeige am Gerät (P4.4)
/** „von“ der Konflikte aus einem zweiten Abschluss (= ZUSAMMEN_VON in server.py): verworfen/behalten sind Teilwerte ({nr: …} bzw. {schlüssel: …}) */
export const ZUSAMMEN_VON = 'zweiter Abschluss';
const kurzKette = h => String(h).slice(0, 32) + '…';
/** Text zur Prüfkette (ohne HTML, der Aufrufer escapt): ohne Vermerk wie bisher die Prüfsumme; mit kette_vermerk beide Ketten und „zusammengeführt“ */
export function ketteText(p) {
  const v = p?.kette_vermerk;
  if (istObj(v)) {
    const t = [v.server && `erster Abschluss ${kurzKette(v.server)}`, v.geraet && `zweiter Abschluss ${kurzKette(v.geraet)}`].filter(Boolean);
    return `Prüfsumme der Melderreihenfolge (SHA-256): ${v.art || KETTE_ZUSAMMEN} aus zwei Abschlüssen${t.length ? ' – ' + t.join('; ') : ''}`;
  }
  return p?.kette ? `Prüfsumme der Melderreihenfolge (SHA-256): ${kurzKette(p.kette)}` : '';
}
/** Wert für „Verworfenen übernehmen“: z = Konflikt (verworfen als JSON-Text), aktuell = heutiger Wert des Felds.
 *  Bei einem Konflikt aus einem zweiten Abschluss ist verworfen ein Teilwert und wird in den vorhandenen Wert eingemischt; sonst ersetzt er das Feld. */
/** K2.1: Konflikt je Id einer Liste (steuer, netz): nur diesen Eintrag einsetzen (ersetzen bzw. anhängen, eintrag null → entfernen).
 *  Gleich wie eintrag_einsetzen in lib/listen.py. */
export function eintragEinsetzen(liste, k) {
  const L = Array.isArray(liste) ? kopie(liste) : [], i = String(k?.je_id), e = k?.eintrag ?? null;
  const pos = L.findIndex(x => x && typeof x === 'object' && String(x.id) === i);
  if (e === null) return L.filter(x => !(x && typeof x === 'object' && String(x.id) === i));
  if (pos < 0) return [...L, kopie(e)];
  L[pos] = kopie(e); return L;
}
export function verworfenenWert(z, aktuell) {
  const v = typeof z?.verworfen === 'string' ? JSON.parse(z.verworfen) : kopie(z?.verworfen);
  if (istObj(v) && 'je_id' in v && 'eintrag' in v) return eintragEinsetzen(aktuell, v);
  if (z?.von === ZUSAMMEN_VON && istObj(v)) return { ...(istObj(aktuell) ? kopie(aktuell) : {}), ...v };
  return v;
}
/** Feldname eines Konflikts in lesbarer Form (Dialog „Protokoll bearbeiten“): m_1 → „Meldegruppe 1“ */
const FELD_TEXT = { bem: 'Bemerkung', arbeiten: 'Arbeiten', unterschriften: 'Unterschriften', punkte: 'Prüfpunkte', steuer: 'Steuergruppen', geraete: 'Geräte', netz: 'Netzteile', bau: 'Bauliches', zusatz: 'Zusatzangaben', ibk: 'Inbetriebnahmeprotokoll', tage: 'Prüftage', techniker: 'Techniker',
  name: 'Name', nr: 'Nummer', nummer: 'Nummer', titel: 'Titel', text: 'Text', strasse: 'Straße', plz: 'PLZ', ort: 'Ort', zone: 'Zone', kunde: 'Kunde', objekt: 'Objekt', anlage: 'Anlage', anr: 'Anlagennummer', knr: 'Kunden-Nr.', typ: 'Typ', hersteller: 'Hersteller', modell: 'Typ der Zentrale',
  vertrag: 'Vertrag', intervall: 'Intervall', soll: 'Wartungsquartale', gruppen: 'Meldegruppen', ehemalig: 'ehemalig', gekuendigt: 'Kündigungsvermerk', status: 'Status', datum: 'Datum', geplantAm: 'geplant am', zeit: 'Zeit', von: 'von', bis: 'bis', kontakte: 'Ansprechpartner', telefon: 'Telefon', email: 'E-Mail', kuerzel: 'Kürzel', aktiv: 'aktiv', aliase: 'Weitere Schreibweisen', notiz: 'Notiz', beschreibung: 'Beschreibung', weg: 'gelöscht', kette: 'Prüfkette', hinweise: 'Hinweise' };
export function feldLesbar(feld) {
  const k = String(feld || '');
  if (/^m_./.test(k)) return `Meldegruppe ${k.slice(2)}`;
  if (/^u_./.test(k)) return `Meldegruppe ${k.slice(2)} (unsichere Melder)`;
  if (/^i_./.test(k)) return `Abschnitt ${k.slice(2)}`;
  return FELD_TEXT[k] || k;
}

// ---------------------------------------------------------------- Fix P4 (Befund 2, M3)
/** Kennung einer Unterschrift: eigene Kennung (seit 1.4), sonst ihr Zeitstempel (= sig_kennung in server.py) */
export const sigKennung = s => String(s?.sid || s?.ts || '');
/** Kennungen aller Unterschriften eines Protokolls, dazu die von einem zweiten Abschluss ersetzten (sig_frueher, setzt nur der Server):
 *  keine davon zählt in einer Revision als neue Unterschrift (= sig_zeiten + sig_frueher in server.py) */
export const sigZeiten = x => [...Object.values(istObj(x?.unterschriften) ? x.unterschriften : {}), ...(Array.isArray(x?.personen) ? x.personen : [])].map(sigKennung)
  .concat(Array.isArray(x?.sig_frueher) ? x.sig_frueher.map(String) : []).filter(Boolean);
const SIG_FELDER = new Set(['unterschriften', 'personen']);
/** Einstellungen › Geräte & Abgleich › Konflikte › „Verworfenen übernehmen“: Unterschriften werden an abgeschlossenen Protokollen nicht übernommen – sonst gälte
 *  die alte Unterschrift in der Revision als neu. → Hinweistext (der Konflikt lässt sich dann erledigen) bzw. '' (normal übernehmen) */
export function uebernahmeHinweis(z, r) {
  if (!['pruefung', 'einsatz'].includes(z?.art) || r?.status !== 'abgeschlossen' || !SIG_FELDER.has(z?.feld)) return '';
  return 'Unterschriften werden nicht übernommen – zum Abschluss neu unterschreiben (Protokoll bearbeiten).';
}
const ohnePos = e => istObj(e) ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'pos')) : e;
/** M3: steht der übernommene Wert im Datensatz? m = { feld, wert, teil } (teil: Teilwerte je Melder-Nr. bzw. Schlüssel eines Konflikts
 *  „zweiter Abschluss“ – eingemischt, pos wird beim Zusammenführen neu gezählt), sonst der ganze Wert des Felds */
export function wertEingemischt(m, x) {
  const ist = x?.[m?.feld];
  if (m?.teil && istObj(m.wert)) return istObj(ist) && Object.entries(m.wert).every(([k, v]) => gleich(ohnePos(ist[k]), ohnePos(v)));
  return gleich(ist, m?.wert);
}

// ---------------------------------------------------------------- K1.3: Hinweis auch, wenn erst der Server zusammengeführt hat
const ZUSAMMEN_GRUND_TEXT = 'Zusammenführung zweier Abschlüsse';
/** Text des Hinweises nach einem zweiten Abschluss (art = 'pruefung' | 'einsatz', nr = Revision) */
export const zusammenText = (art, nr) => `${art === 'einsatz' ? 'Der Einsatz' : 'Die Prüfung'} war auf einem anderen Gerät schon abgeschlossen. Deine Ergebnisse sind als Revision R${String(nr).padStart(2, '0')} zusammengeführt.`;
/** eintrag = {nr} (Revision beim Senden des Abschlusses), x = Datensatz nach dem Abgleich, name = angemeldeter Benutzer →
 *  Nummer der Revision, die der Server aus diesem Abschluss zusammengeführt hat, sonst null (normale Revision, die eines anderen, schon bekannt) */
export function zusammenMeldung(eintrag, x, name) {
  if (!eintrag || !x) return null;
  const l = (Array.isArray(x.rev_log) ? x.rev_log : []).find(e => e && e.grund === ZUSAMMEN_GRUND_TEXT && +e.nr > +(eintrag.nr || 1) && e.von === name);
  return l ? +l.nr : null;
}
