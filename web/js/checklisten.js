// BMA Servicebuch – Checklisten Unterweisung, Übergabe (1.9.0, Spec B10) und IBN „Abnahme & Aufschaltung“ mit TAB-Profilen (Spec 2026-12-11). Rein, ohne Imports.
// Je Punkt ein Feld ck_<id> an der Phase = { an, grund?, text?, gruppe?, kat?, frei? }; freie Punkte ck_f<id>. Nur angehakte Punkte stehen im Dokument.
// Kategorien: P = Norm-Pflicht (DIN 14675-1:2020-01, DIN VDE 0833-1/-2), P-TAB = Pflicht laut örtlicher TAB der Feuerwehr, E = Empfehlung.
// Die Vorgabe ist ein Platzhalter aus der Recherche, bis der Auftraggeber seine Punkte liefert; der Administrator ändert sie unter Einstellungen › Checklisten & TAB.
const g = (gruppe, punkte) => ({ gruppe, punkte: punkte.map(([id, kat, text, norm]) => ({ id, kat, text, ...(norm ? { norm } : {}) })) });
const BMA_U = [
  g('Rahmen und Rollen', [['u_rolle_betreiber', 'P', 'Betreiber, beauftragte und eingewiesene Personen benannt', 'DIN 14675-1, 11.2'], ['u_rolle_instand', 'P', 'Instandhaltungsfirma und Zuständigkeiten erläutert'], ['u_rolle_fw', 'E', 'Zusammenarbeit mit der Feuerwehr erläutert'], ['u_rolle_drei', 'E', 'Mindestens drei erreichbare eingewiesene Personen benannt']]),
  g('Aufbau der Anlage', [['u_aufbau_bmz', 'P', 'Brandmelderzentrale, Bedienfeld und Standorte gezeigt'], ['u_aufbau_melder', 'P', 'Melderarten und Meldebereiche erläutert'], ['u_aufbau_plaene', 'E', 'Übersichtspläne und Meldergruppenverzeichnis gezeigt']]),
  g('Anzeigen und Bedienung der BMZ', [['u_bed_anzeigen', 'P', 'Anzeigen Alarm, Störung, Abschaltung erklärt', 'DIN VDE 0833-2'], ['u_bed_quitt', 'P', 'Quittieren, Akustik abschalten und Rückstellen geübt'], ['u_bed_abschalt', 'P', 'Melder und Meldergruppen ab- und einschalten geübt'], ['u_bed_revision', 'E', 'Revisions- und Prüfbetrieb erläutert']]),
  g('Alarmorganisation', [['u_alarm_ablauf', 'P', 'Ablauf bei Alarm und Verhalten der Anwesenden erläutert'], ['u_alarm_pm', 'P', 'Personal-Melde-System: Interventionszeit (30 s) und Erkundungszeit (3 min) erklärt', 'DIN VDE 0833-2'], ['u_alarm_plan', 'E', 'Alarm- und Räumungsplan abgestimmt']]),
  g('Feuerwehr-Peripherie', [['u_fw_rueckstellen', 'P-TAB', 'FBF und FAT bedient nur die Feuerwehr; keine Rückstellung vor ihrem Eintreffen'], ['u_fw_fbf', 'P-TAB', 'Feuerwehr-Bedienfeld und Feuerwehr-Anzeigetableau erklärt'], ['u_fw_laufkarten', 'P-TAB', 'Feuerwehrlaufkarten: Aufbewahrung und Aktualisierung erklärt'], ['u_fw_fsd', 'P-TAB', 'Feuerwehr-Schlüsseldepot und Freischaltelement erklärt'], ['u_fw_blitz', 'E', 'Blitzleuchte und Zugang für die Feuerwehr gezeigt']]),
  g('Übertragungseinrichtung und Fehlalarme', [['u_ue_aufschaltung', 'P', 'Aufschaltung zur Leitstelle und Probealarm erläutert'], ['u_ue_fehlalarm', 'P', 'Ursachen von Fehlalarmen und deren Vermeidung erläutert'], ['u_ue_kosten', 'E', 'Kostenfolgen von Fehlalarmen angesprochen']]),
  g('Abschaltungen und Ersatzmaßnahmen', [['u_ab_gruende', 'P', 'Gründe und Ablauf von Abschaltungen (z. B. bei Bauarbeiten) erläutert'], ['u_ab_melden', 'P-TAB', 'Meldung längerer Abschaltungen an die Feuerwehr bzw. Leitstelle erklärt'], ['u_ab_ersatz', 'P-TAB', 'Ersatzmaßnahmen bei längerer Abschaltung (z. B. über 72 Stunden laut TAB) erläutert']]),
  g('Betriebsbuch', [['u_bb_eintrag', 'P', 'Betriebsbuch: Eintragungen bei Ereignissen, Abschaltungen und Instandhaltung erklärt', 'DIN 14675-1'], ['u_bb_ort', 'E', 'Aufbewahrungsort des Betriebsbuchs festgelegt']]),
  g('Betreiberpflichten', [['u_pf_inspektion', 'P', 'Inspektion vierteljährlich und Wartung jährlich erläutert', 'DIN VDE 0833-1'], ['u_pf_steuer', 'P', 'Prüfung der Steuerkette (Brandfallsteuerungen) erläutert'], ['u_pf_melder', 'P', 'Austausch der Melder nach Herstellerangabe bzw. Betriebsdauer erläutert'], ['u_pf_sv', 'P-TAB', 'Prüfung durch Sachverständige nach Landesrecht erläutert']]),
  g('Kontakte', [['u_k_errichter', 'P', 'Kontaktdaten Errichter und Instandhalter übergeben'], ['u_k_stoerung', 'E', 'Erreichbarkeit bei Störungen außerhalb der Geschäftszeit geklärt']]),
  g('Abschluss', [['u_ab_fragen', 'P', 'Fragen der Teilnehmer geklärt'], ['u_ab_unterlagen', 'P', 'Bedienungsanleitung und Kurzanleitung übergeben'], ['u_ab_unterschrift', 'P', 'Teilnahme durch Unterschrift bestätigt']]),
];
const BMA_UE = [   // Zugehörigkeit geprüft (Spec 2026-12-11, Tabelle Z): Inbetriebsetzung, Abnahme durch SV, Aufschaltung und FSD stehen in der IBN-Checkliste
  g('Konzept und Abweichungen', [['ue_abweichung', 'P', 'Abweichungen vom Konzept dem Betreiber erläutert', 'DIN 14675-1, 9.4']]),
  g('Abnahme', [['ue_abnahme_maengel', 'P', 'Mängelliste mit Fristen und Ersatzmaßnahmen übergeben']]),
  g('Schlüssel und Zugänge', [['ue_schluessel', 'P', 'Schlüssel und Zugangsdaten übergeben']]),
  g('Dokumentation', [['ue_doku_plaene', 'P', 'Pläne, Meldergruppen- und Geräteverzeichnis übergeben', 'DIN 14675-1, 10'], ['ue_doku_protokolle', 'P', 'Inbetriebnahme- und Prüfprotokolle übergeben'], ['ue_doku_laufkarten', 'P-TAB', 'Feuerwehrlaufkarten übergeben'], ['ue_doku_betriebsbuch', 'P', 'Betriebsbuch übergeben, Übergabe und Einweisung eingetragen', 'DIN VDE 0833-1, 5.4'], ['ue_aushang', 'P-TAB', 'Aushang an der BMZ: eingewiesene Personen, Instandhalter, Kurzbedienungsanleitung']]),
  g('Verträge', [['ue_vertrag_instand', 'P', 'Instandhaltungsvertrag besprochen bzw. abgeschlossen'], ['ue_vertrag_ue', 'E', 'Vertrag zur Aufschaltung geklärt']]),
  g('Verantwortungsübergang', [['ue_unterweisung', 'P', 'Unterweisung des Betreibers durchgeführt'], ['ue_uebergang', 'P', 'Übergang der Verantwortung auf den Betreiber mit Datum bestätigt']]),
];
const spez = (pre, punkte) => [g('Allgemein', [[pre + '_bedienung', 'P', 'Bedienung und Anzeigen der Anlage erklärt'], [pre + '_stoerung', 'P', 'Verhalten bei Störung erklärt'], [pre + '_pflichten', 'P', 'Prüf- und Wartungspflichten des Betreibers erläutert']]), g('Anlagenspezifisch', punkte)];
const ueSpez = (pre, punkte) => [g('Allgemein', [[pre + '_doku', 'P', 'Dokumentation und Protokolle übergeben'], [pre + '_unterw', 'P', 'Unterweisung des Betreibers durchgeführt'], [pre + '_uebergang', 'P', 'Übergang der Verantwortung bestätigt']]), g('Anlagenspezifisch', punkte)];
export const VORGABE = {
  unterweisung: { bma: BMA_U,
    saa: spez('u_saa', [['u_saa_durchsage', 'E', 'Durchsagen und Alarmtexte erklärt'], ['u_saa_sprechstelle', 'E', 'Feuerwehr-Sprechstelle gezeigt']]),
    ema: spez('u_ema', [['u_ema_scharf', 'E', 'Scharf- und Unscharfschalten geübt'], ['u_ema_codes', 'E', 'Codes und Berechtigungen vergeben']]),
    rwa: spez('u_rwa', [['u_rwa_ausloesen', 'E', 'Auslösen und Rückstellen der Rauchabzüge geübt'], ['u_rwa_lueftung', 'E', 'Lüftungsfunktion erklärt']]),
    sibe: spez('u_sibe', [['u_sibe_test', 'E', 'Funktionstest und Prüfbuch erklärt'], ['u_sibe_akku', 'E', 'Betriebsdauer der Batterie erläutert']]),
    fsa: spez('u_fsa', [['u_fsa_freihalten', 'E', 'Schließbereich der Türen freihalten erläutert'], ['u_fsa_ausloesen', 'E', 'Handauslösung gezeigt']]),
    sonst: spez('u_so', [['u_so_hinweise', 'E', 'Besondere Hinweise des Herstellers erläutert']]) },
  uebergabe: { bma: BMA_UE,
    saa: ueSpez('ue_saa', [['ue_saa_durchsagen', 'E', 'Durchsagetexte und Alarmierungsbereiche übergeben']]), ema: ueSpez('ue_ema', [['ue_ema_codes', 'E', 'Codes und Schlüssel übergeben']]),
    rwa: ueSpez('ue_rwa', [['ue_rwa_ausloesung', 'E', 'Auslöseprobe durchgeführt']]), sibe: ueSpez('ue_sibe', [['ue_sibe_pruefbuch', 'E', 'Prüfbuch übergeben']]),
    fsa: ueSpez('ue_fsa', [['ue_fsa_abnahme', 'E', 'Abnahmeprüfung der Feststellanlage durchgeführt']]), sonst: ueSpez('ue_so', [['ue_so_hinweise', 'E', 'Besondere Hinweise des Herstellers übergeben']]) },
};
export const KATEGORIEN = { P: 'Norm-Pflicht', 'P-TAB': 'Pflicht laut TAB', E: 'Empfehlung' };
const ART = { BMA: 'bma', SAA: 'saa', ELA: 'saa', EMA: 'ema', RWA: 'rwa', SIBE: 'sibe', FSA: 'fsa' };
export const anlagenart = a => ART[String(a?.typ || '').toUpperCase()] || 'sonst';
/** Vorgabe einer Liste: eigene des Administrators (Einstellung „checklisten“) oder die mitgelieferte */
export const vorgabeFuer = (liste, art, eigene = {}, katalogTyp = null) => eigene?.[liste]?.[art]?.length ? eigene[liste][art] : liste === 'ibn' ? ibnGrundliste(katalogTyp) : VORGABE[liste]?.[art] || VORGABE[liste].sonst;
// IBN-Checkliste „Abnahme & Aufschaltung“ (Spec 2026-12-11, A4): Grundliste aus den Katalogabschnitten mit Merkmal checkliste (IDs bleiben)
const IBN_GRUPPEN = [['unterlagen', 'Unterlagen vor Beginn'], ['uebergabe', 'Abnahme'], ['aufschaltung', 'Aufschaltung'], ['doku', 'Dokumentation an der Anlage']];
const IBN_NEU = [['ab_ibs', 'P', 'Inbetriebsetzungsprotokoll erstellt (Positivliste aller Prüfungen)', 'DIN 14675-1, 8.3'], ['ab_sv', 'P-TAB', 'Prüfbericht eines Prüfsachverständigen liegt vor (mängelfrei)']];
/** Grundliste der IBN-Checkliste eines Anlagentyps; katalogTyp = Katalog der IBN dieses Typs ({ abschnitte }) */
export function ibnGrundliste(katalogTyp) {
  const AB = katalogTyp?.abschnitte || [], out = [];
  for (const [id, gruppe] of IBN_GRUPPEN) {
    const s = AB.find(x => x.id === id);
    const punkte = (s?.p || []).map(([pid, text, typ]) => ({ id: pid, kat: id === 'aufschaltung' || /\bTAB\b/.test(text) ? 'P-TAB' : 'P', text, ...(typ === 't' || typ === 'd' ? { eingabe: typ } : {}) }));
    if (id === 'uebergabe' && s) {
      punkte.push(...IBN_NEU.map(([pid, kat, text, norm]) => ({ id: pid, kat, text, ...(norm ? { norm } : {}) })));
      if (AB.some(x => x.id === 'steuerung' || x.id === 'steuer')) punkte.push({ id: 'ab_sv_loesch', kat: 'E', text: 'Sachverständigenbericht für angeschaltete Löschanlagen und Brandfallsteuerungen' });
    }
    if (punkte.length) out.push({ gruppe, punkte });
  }
  return out;
}
const feld = id => 'ck_' + String(id).replace(/[^A-Za-z0-9_]/g, '').slice(0, 37);
export const punktFeld = (id, wert) => ({ [feld(id)]: wert });
export const freierPunkt = (text, gruppe, id) => ({ [feld('f' + id)]: { an: true, text: String(text || '').trim().slice(0, 300), gruppe: gruppe || '', frei: true } });
export function abwahlPruefen(punkt, grund, tabAktiv = false) { if ((punkt.kat === 'P' || (tabAktiv && punkt.kat === 'P-TAB')) && !String(grund || '').trim()) throw new Error('Ein Pflichtpunkt wird nur mit Begründung abgewählt.'); }
/** Stand der Checkliste einer Phase: Vorgabe + Felder ck_<id> (P vorangekreuzt); freie Punkte in ihrer Gruppe bzw. „Weitere Punkte“.
 *  offen (Teil F, 19.12.2026 – Checkliste „Abnahme & Aufschaltung“): nichts ist vorbelegt, jeder Punkt beginnt offen. */
export function checklisteStand(v, vorgabe, { tabAktiv = false, offen = false } = {}) {
  const W = Object.fromEntries(Object.entries(v || {}).filter(([k]) => k.startsWith('ck_')));
  if (v?.ckfest) {   // festgeschrieben (Abschluss): nur die Felder zählen – sie tragen Text, Gruppe und Kategorie; die Vorgabe wirkt nicht mehr
    const out = [];
    for (const [k, w] of Object.entries(W)) { if (!w || (!w.text && !w.frei)) continue; let gr = out.find(x => x.gruppe === (w.gruppe || 'Weitere Punkte')); if (!gr) out.push(gr = { gruppe: w.gruppe || 'Weitere Punkte', punkte: [] });
      gr.punkte.push({ id: k.slice(3), kat: w.kat || 'E', norm: w.norm || '', text: w.text || '', an: !!w.an, grund: w.grund || '', frei: !!w.frei, ...(w.tab ? { tab: w.tab } : {}), ...(w.eingabe ? { eingabe: w.eingabe, wert: w.wert || '' } : {}) }); }
    return out;
  }
  const out = vorgabe.map(gr => ({ gruppe: gr.gruppe, punkte: gr.punkte.map(p => { const w = W[feld(p.id)]; return { id: p.id, kat: w?.kat || p.kat, norm: p.norm || '', text: w?.text || p.text, an: w ? !!w.an : !offen && (p.kat === 'P' || (tabAktiv && p.kat === 'P-TAB')), grund: w?.grund || '', frei: false, ...(p.tab ? { tab: p.tab } : {}), ...(p.eingabe ? { eingabe: p.eingabe, wert: w?.wert || '' } : {}) }; }) }));
  for (const [k, w] of Object.entries(W)) {
    if (!w || !w.frei) continue;
    let gr = out.find(x => x.gruppe === w.gruppe);
    if (!gr) { gr = out.find(x => x.gruppe === 'Weitere Punkte') || (out.push({ gruppe: 'Weitere Punkte', punkte: [] }), out.at(-1)); }
    gr.punkte.push({ id: k.slice(3), kat: 'E', norm: '', text: w.text, an: !!w.an, grund: '', frei: true });
  }
  return out;
}
/** Grundliste + Punkte des TAB-Profils (in ihrer Gruppe, sonst neue Gruppe vor „Weitere Punkte“) + angepasste Texte; Vorgabe bleibt unverändert */
export function mitTab(vorgabe, liste, profil) {
  if (!profil || profil.id === 'keine') return vorgabe;
  const E = profil.ersetzt || {};
  const out = vorgabe.map(gr => ({ ...gr, punkte: gr.punkte.map(p => E[p.id] ? { ...p, text: E[p.id] } : p) }));
  for (const [gruppe, id, text] of profil.punkte?.[liste] || []) {
    let gr = out.find(x => x.gruppe === gruppe);
    if (!gr) { gr = { gruppe, punkte: [] }; const i = out.findIndex(x => x.gruppe === 'Weitere Punkte'); i < 0 ? out.push(gr) : out.splice(i, 0, gr); }
    gr.punkte = [...gr.punkte, { id, kat: 'P-TAB', text, tab: profil.name + (profil.stand ? ' ' + profil.stand : '') }];
  }
  return out;
}
/** Abschluss: Haken und Texte festschreiben (geänderte Vorgaben wirken danach nicht mehr) */
export function festschreiben(v, vorgabe, profil = null, { offen = false } = {}) {
  if (v?.ckfest) return Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('ck')));   // schon festgeschrieben (Revision): unverändert
  const f = {}, tabAktiv = !!profil && profil.id !== 'keine';
  for (const gr of checklisteStand(v, vorgabe, { tabAktiv, offen })) for (const p of gr.punkte) f[feld(p.id)] = { ...(v?.[feld(p.id)] || {}), an: p.an, text: p.text, gruppe: gr.gruppe, kat: p.kat, ...(p.norm ? { norm: p.norm } : {}), ...(p.frei ? { frei: true } : {}), ...(p.tab ? { tab: p.tab } : {}), ...(p.eingabe ? { eingabe: p.eingabe } : {}) };
  for (const k of Object.keys(v || {})) if (k.startsWith('ck_') && !(k in f)) f[k] = null;   // verwaiste Felder (entfernte Punkte, Punkte einer anderen TAB) leeren
  if (tabAktiv) f.cktab = { id: profil.id, name: profil.name, stand: profil.stand || '' };   // geltende TAB beim Abschluss (kein ck_-Feld: kein Punkt)
  f.ckfest = true;
  return f;
}
/** Zählung eines Standes für kurze Hinweise: { erledigt, offen, gesamt } */
export const zaehlung = stand => { const P = stand.flatMap(g => g.punkte), erledigt = P.filter(p => p.an).length; return { erledigt, offen: P.length - erledigt, gesamt: P.length }; };
/** Für das Dokument: nur angehakte Punkte, nach Gruppe */
export const fuerDokument = stand => stand.map(gr => ({ gruppe: gr.gruppe, punkte: gr.punkte.filter(p => p.an).map(p => p.wert ? `${p.text}: ${p.wert}` : p.text) })).filter(gr => gr.punkte.length);
// Bearbeiten der Vorgabe als Text: „# Gruppe“, darunter „P: Text [Norm]“, „P-TAB: …“, „E: …“
export const alsText = gruppen => gruppen.map(gr => `# ${gr.gruppe}\n${gr.punkte.map(p => `${p.kat}: ${p.text}${p.norm ? ` [${p.norm}]` : ''}`).join('\n')}`).join('\n\n');
const kurz = s => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.codePointAt(0)) >>> 0; return h.toString(36); };
export function ausText(text, bisher = []) {   // bisher: aktuelle Vorgabe – unveränderte Punkte (Gruppe + Text) behalten ihre Kennung, Haken offener Phasen bleiben
  const alt = new Map(bisher.flatMap(gr => gr.punkte.map(p => [gr.gruppe + '|' + p.text, p.id]))), eing = new Map(bisher.flatMap(gr => gr.punkte.filter(p => p.eingabe).map(p => [p.id, p.eingabe]))); const out = []; let nr = 0;
  for (const roh of String(text || '').split(/\r?\n/)) {
    const z = roh.trim(); if (!z) continue; nr++;
    if (z.startsWith('#')) { out.push({ gruppe: z.replace(/^#+\s*/, '').slice(0, 120), punkte: [] }); continue; }
    const m = /^(P-TAB|P|E)\s*:\s*(.+?)(?:\s*\[([^\]]+)\])?$/.exec(z);
    if (!m) throw new Error(`Zeile ${nr}: Kategorie P, P-TAB oder E fehlt („P: Text“).`);
    if (!out.length) throw new Error(`Zeile ${nr}: Punkt vor der ersten Gruppe („# Gruppe“).`);
    const gr = out.at(-1);
    { const id = alt.get(gr.gruppe + '|' + m[2].slice(0, 300)) || 'e' + kurz(gr.gruppe + '|' + m[2]); gr.punkte.push({ id, kat: m[1], text: m[2].slice(0, 300), ...(m[3] ? { norm: m[3].slice(0, 80) } : {}), ...(eing.get(id) ? { eingabe: eing.get(id) } : {}) }); }
  }
  return out.filter(g => g.punkte.length);
}
