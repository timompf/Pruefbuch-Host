// BMA Servicebuch – Checklisten Unterweisung, Übergabe (1.9.0, Spec B10) und IBN „Abnahme & Aufschaltung“ mit TAB-Profilen (Spec 2026-12-11). Rein, ohne Imports.
// Je Punkt ein Feld ck_<id> an der Phase = { an, grund?, text?, gruppe?, kat?, frei? }; freie Punkte ck_f<id>. Nur angehakte Punkte stehen im Dokument.
// Kategorien: P = Norm-Pflicht (DIN 14675-1:2020-01, DIN VDE 0833-1/-2), P-TAB = Pflicht laut örtlicher TAB der Feuerwehr, E = Empfehlung.
// Die Vorgabe ist ein Platzhalter aus der Recherche, bis der Auftraggeber seine Punkte liefert; der Administrator ändert sie unter Einstellungen › Kataloge › Checklisten & TAB.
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
/** Gruppe der Meldungen, die an die NSL übertragen und im Test geprüft werden (31.12.2026): je Vorgang selbst festgelegt, Haken = angekommen */
export const MELDUNGEN = 'Übertragene Meldungen';
const MELDUNG_VORSCHLAEGE = ['Alarm', 'Voralarm', 'Störung', 'Netzausfall', 'Akkustörung', 'Abschaltung', 'Sabotage', 'Überfall', 'Scharf/Unscharf', 'Technischer Alarm', 'Löschanlage ausgelöst'];
/** Aufschaltung zu einer NSL (29.12.2026): kurze Liste ohne TAB, alles Empfehlung – die Vorgaben kommen aus dem Vertrag mit der NSL, nicht aus einer Norm */
const nsl = (mehr = []) => [
  g('Vorbereitung: Vertrag und Daten', [['nsl_vertrag', 'E', 'Vertrag über die Aufschaltung zwischen Betreiber und NSL liegt vor'], ['nsl_objekt', 'E', 'Objektdaten an die NSL gemeldet (Anschrift, Zufahrt, Anlagentyp, Errichter)'],
    ['nsl_personen', 'E', 'Ansprechpartner mit Rückrufnummern und Reihenfolge gemeldet'], ['nsl_plan', 'E', 'Maßnahmen je Meldung mit Betreiber und NSL abgestimmt (Alarmplan)'], ['nsl_kennwort', 'E', 'Kennwort für Rückfragen und Abmeldungen vereinbart']]),
  g('Vorbereitung: Übertragung', [['nsl_geraet', 'E', 'Übertragungsgerät eingebaut, Energieversorgung und Akku geprüft'], ['nsl_wege', 'E', 'Übertragungswege eingerichtet (Hauptweg, Ersatzweg)'], ['nsl_belegung', 'E', 'Belegung der Meldungen mit der NSL abgeglichen']]),
  g(MELDUNGEN, [['nsl_alarm', 'E', 'Alarm'], ['nsl_stoerung', 'E', 'Störung'], ...mehr]),
  g('Test mit der NSL', [['nsl_testbetrieb', 'E', 'Test bei der NSL angemeldet'], ['nsl_ersatzweg', 'E', 'Ersatzweg geprüft'], ['nsl_routine', 'E', 'Routinemeldung bzw. Überwachung der Verbindung geprüft']]),
  g('Abschluss', [['nsl_scharf', 'E', 'Test beendet, NSL hat die Aufschaltung bestätigt'], ['nsl_betreiber', 'E', 'Betreiber über Ablauf bei Alarm und Abmelden vor Arbeiten informiert'], ['nsl_buch', 'E', 'Aufschaltung im Betriebsbuch eingetragen']]),
];
export const VORGABE = {
  nsl: { sonst: nsl(), ema: nsl([['nsl_sabotage', 'E', 'Sabotage'], ['nsl_ueberfall', 'E', 'Überfall'], ['nsl_schaltung', 'E', 'Scharf/Unscharf']]) },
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
// BMA (Katalog mit Abschnitt „aufschaltung“), Auftrag 20.12.2026: die Checkliste ist die Vorbereitung der Aufschaltung – in der Reihenfolge der Arbeit,
// danach der Termin selbst. Doppeltes ist zusammengeführt (alt: frühere Kennungen, ihre Haken zählen weiter). Nicht mehr hier, weil sie zur Übergabe gehören
// und dort in der Checkliste stehen: d02 Firmenaufkleber, d08 Bestandspläne (ue_doku_plaene), g04 Bedienungsanleitung/Zugangsmittel (ue_schluessel), g05 Instandhaltungsvertrag (ue_vertrag_instand).
const AG = ['Vorbereitung: Anmeldung und Verträge', 'Vorbereitung: Abstimmung mit der Feuerwehr', 'Vorbereitung: Anlage betriebsbereit', 'Vorbereitung: Feuerwehrperipherie',
  'Vorbereitung: Dokumentation an der Anlage', 'Vorbereitung: Nachweise zur Abnahme', 'Am Termin: Abnahme und Aufschaltung'];
export const IBN_BMA_GRUPPEN = AG;
// Eintrag: Kennung aus dem Katalog (Text von dort) oder [id, kat|null, text|null, { norm, alt }] – kat/text null: aus dem Katalog
const IBN_BMA = [
  [AG[0], ['u01', ['ab_antrag', 'P-TAB', 'Aufschaltung bei der Brandschutzdienststelle bzw. dem Konzessionär angemeldet (Frist laut TAB)'],
    ['ab_ue_vertrag', 'P-TAB', 'Vertrag über die Alarmübertragung mit dem Konzessionär geschlossen'], 'w5',
    ['ab_schliessung', 'P-TAB', 'Feuerwehr-Schließung (Schließzylinder) und Vereinbarung über das FSD beantragt']]],
  [AG[1], [['ab_lk_freigabe', 'P-TAB', 'Laufkarten-Entwürfe eingereicht und von der Feuerwehr freigegeben'], ['ab_fwplan', 'E', 'Feuerwehrplan mit der Feuerwehr abgestimmt (falls gefordert)'],
    ['w4', null, 'Erreichbare eingewiesene Personen (Alarmierungsliste) und Rückrufnummer an Leitstelle bzw. Konzessionär gemeldet'],
    ['w1', null, 'Termin für Abnahme und Aufschaltung mit Feuerwehr, Konzessionär und Betreiber abgestimmt']]],
  [AG[2], ['u04', ['u02', null, 'Ausführungsunterlagen aktuell (Installationsplan, Liste der Anlagenteile, Blockdiagramm, Anlagenbeschreibung, Steuermatrix)', { alt: ['u03'] }],
    ['ab_ibs', 'P', 'Inbetriebsetzung abgeschlossen, Protokoll erstellt (Positivliste aller Prüfungen, Soll-Ist-Vergleich)', { norm: 'DIN 14675-1, 8.3', alt: ['u05'] }]]],
  [AG[3], [['ab_fibs', 'P-TAB', 'Feuerwehr-Informations- und Bedienstelle: FBF und FAT montiert, Laufkartendepot vorhanden'],
    ['w3', null, 'FSD und Freischaltelement eingebaut, Feuerwehr-Schließzylinder eingesetzt, Objektschlüssel hinterlegt'],
    ['ab_ersatz', 'E', 'Ersatzgläser für Handfeuermelder und Schilder „Außer Betrieb“ an der BMZ']]],
  [AG[4], [['d03', null, 'Feuerwehrlaufkarten an der BMZ bzw. im Laufkartendepot hinterlegt'], 'd01', ['d07', null, 'Objektbezogene Kurzbedienungsanleitung an der BMZ']]],
  [AG[5], ['w2', 'g08', ['ab_sv', 'P-TAB', 'Prüfbericht eines Prüfsachverständigen liegt vor (mängelfrei)'],
    ['ab_sv_loesch', 'E', 'Sachverständigenbericht für angeschaltete Löschanlagen und Brandfallsteuerungen'], 'g03']],
  [AG[6], [['ab_anwesend', 'E', 'Beteiligte anwesend (Betreiber, Errichter, Feuerwehr, Konzessionär)'], 'w6',
    ['w7', null, 'Probealarm: Alarm bei der Leitstelle angekommen, Störung und Sabotage an der vereinbarten Stelle angekommen'],
    ['g07', null, 'Abnahme durch die Feuerwehr erfolgt, Anlage aufgeschaltet']]],
];
function ibnBma(AB) {
  const K = new Map(AB.filter(s => s.checkliste).flatMap(s => (s.p || []).map(x => [x[0], { sek: s.id, x }]))), steuer = AB.some(x => x.id === 'steuerung' || x.id === 'steuer');
  return IBN_BMA.map(([gruppe, L]) => ({ gruppe, punkte: L.map(e => {
    const [id, kat, text, o = {}] = typeof e === 'string' ? [e] : e, k = K.get(id);
    if ((id === 'ab_sv_loesch' && !steuer) || (!k && !text)) return null;
    const typ = k?.x[2];
    return { id, kat: kat || (k.sek === 'aufschaltung' || /\bTAB\b/.test(k.x[1]) ? 'P-TAB' : 'P'), text: text || k.x[1], ...(o.norm ? { norm: o.norm } : {}), ...(o.alt ? { alt: o.alt } : {}), ...(typ === 't' || typ === 'd' ? { eingabe: typ } : {}) };
  }).filter(Boolean) })).filter(g => g.punkte.length);
}
/** Grundliste der IBN-Checkliste eines Anlagentyps; katalogTyp = Katalog der IBN dieses Typs ({ abschnitte }) */
export function ibnGrundliste(katalogTyp) {
  const AB = katalogTyp?.abschnitte || [], out = [];
  if (AB.some(x => x.id === 'aufschaltung' && x.checkliste)) return ibnBma(AB);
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
/** Feld eines Punkts; ohne eigenes Feld das unter einer früheren Kennung (alt, zusammengeführte Punkte) */
const feldVon = (W, p) => W?.[feld(p.id)] || (p.alt || []).map(a => W?.[feld(a)]).find(Boolean);
export const punktFeld = (id, wert) => ({ [feld(id)]: wert });
export const freierPunkt = (text, gruppe, id) => ({ [feld('f' + id)]: { an: true, text: String(text || '').trim().slice(0, 300), gruppe: gruppe || '', frei: true } });
export function abwahlPruefen(punkt, grund, tabAktiv = false) { if ((punkt.kat === 'P' || (tabAktiv && punkt.kat === 'P-TAB')) && !String(grund || '').trim()) throw new Error('Ein Pflichtpunkt wird nur mit Begründung abgewählt.'); }
/** Stand der Checkliste einer Phase: Vorgabe + Felder ck_<id> (P vorangekreuzt); freie Punkte in ihrer Gruppe bzw. „Weitere Punkte“.
 *  meldungen: Liste mit der Gruppe MELDUNGEN (NSL); entfernte (weg) fehlen, in anderen Listen erscheint keine.
 *  offen (Teil F, 19.12.2026 – Checkliste „Abnahme & Aufschaltung“): nichts ist vorbelegt, jeder Punkt beginnt offen. */
export function checklisteStand(v, vorgabe, { tabAktiv = false, offen = false, meldungen = false } = {}) {
  const W = Object.fromEntries(Object.entries(v || {}).filter(([k]) => k.startsWith('ck_')));
  if (v?.ckfest) {   // festgeschrieben (Abschluss): nur die Felder zählen – sie tragen Text, Gruppe und Kategorie; die Vorgabe wirkt nicht mehr
    const out = [];
    for (const [k, w] of Object.entries(W)) { if (!w || (!w.text && !w.frei)) continue; let gr = out.find(x => x.gruppe === (w.gruppe || 'Weitere Punkte')); if (!gr) out.push(gr = { gruppe: w.gruppe || 'Weitere Punkte', punkte: [] });
      gr.punkte.push({ id: k.slice(3), kat: w.kat || 'E', norm: w.norm || '', text: w.text || '', an: !!w.an, grund: w.grund || '', frei: !!w.frei, ...(w.tab ? { tab: w.tab } : {}), ...(w.eingabe ? { eingabe: w.eingabe, wert: w.wert || '' } : {}) }); }
    return out;
  }
  const out = vorgabe.map(gr => ({ gruppe: gr.gruppe, punkte: gr.punkte.filter(p => !(gr.gruppe === MELDUNGEN && feldVon(W, p)?.weg)).map(p => { const w = feldVon(W, p); return { id: p.id, kat: w?.kat || p.kat, norm: p.norm || '', text: w?.text || p.text, an: w ? !!w.an : !offen && (p.kat === 'P' || (tabAktiv && p.kat === 'P-TAB')), grund: w?.grund || '', frei: false, ...(p.tab ? { tab: p.tab } : {}), ...(p.eingabe ? { eingabe: p.eingabe, wert: w?.wert || '' } : {}) }; }) }));
  if (meldungen && !out.some(x => x.gruppe === MELDUNGEN)) { const i = out.findIndex(x => /^Test/.test(x.gruppe)); out.splice(i < 0 ? out.length : i, 0, { gruppe: MELDUNGEN, punkte: [] }); }
  for (const [k, w] of Object.entries(W)) {
    if (!w || !w.frei || (w.gruppe === MELDUNGEN && !meldungen)) continue;
    let gr = out.find(x => x.gruppe === w.gruppe);
    if (!gr) { gr = out.find(x => x.gruppe === 'Weitere Punkte') || (out.push({ gruppe: 'Weitere Punkte', punkte: [] }), out.at(-1)); }
    gr.punkte.push({ id: k.slice(3), kat: 'E', norm: '', text: w.text, an: !!w.an, grund: '', frei: true });
  }
  return out;
}
/** Grundliste + Punkte des TAB-Profils + angepasste Texte; Vorgabe bleibt unverändert.
 *  TAB-Punkt [gruppe, id, text, { ziel, alt }]: mit ziel (Auftrag 20.12.2026) fasst er einen allgemeinen Punkt genauer – dessen Text wird ersetzt, die Kennung
 *  des TAB-Punkts (und alt) bleibt als frühere Kennung lesbar. Ohne ziel bzw. fehlt das Ziel in der Liste (eigene Vorgabe): eigener Punkt in seiner Gruppe,
 *  sonst neue Gruppe vor „Weitere Punkte“. ersetzt { id: text } (ältere TAB-Dateien) wirkt weiter. */
export function mitTab(vorgabe, liste, profil) {
  if (!profil || profil.id === 'keine') return vorgabe;
  const E = profil.ersetzt || {}, tab = profil.name + (profil.stand ? ' ' + profil.stand : '');
  const out = vorgabe.map(gr => ({ ...gr, punkte: gr.punkte.map(p => E[p.id] ? { ...p, text: E[p.id] } : p) }));
  for (const [gruppe, id, text, o] of profil.punkte?.[liste] || []) {
    const alt = [id, ...(o?.alt || [])], zg = o?.ziel && out.find(g => g.punkte.some(p => p.id === o.ziel));
    if (zg) { zg.punkte = zg.punkte.map(p => p.id === o.ziel ? { ...p, text, kat: p.kat === 'E' ? 'P-TAB' : p.kat, tab, alt: [...(p.alt || []), ...alt] } : p); continue; }
    let gr = out.find(x => x.gruppe === gruppe);
    if (!gr) { gr = { gruppe, punkte: [] }; const i = out.findIndex(x => x.gruppe === 'Weitere Punkte'); i < 0 ? out.push(gr) : out.splice(i, 0, gr); }
    gr.punkte = [...gr.punkte, { id, kat: 'P-TAB', text, tab, ...(o?.alt ? { alt: o.alt } : {}) }];
  }
  return out;
}
/** Abschluss: Haken und Texte festschreiben (geänderte Vorgaben wirken danach nicht mehr) */
export function festschreiben(v, vorgabe, profil = null, { offen = false, meldungen = false } = {}) {
  if (v?.ckfest) return Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('ck')));   // schon festgeschrieben (Revision): unverändert
  const f = {}, tabAktiv = !!profil && profil.id !== 'keine';
  for (const gr of checklisteStand(v, vorgabe, { tabAktiv, offen, meldungen })) for (const p of gr.punkte) f[feld(p.id)] = { ...(feldVon(v, p) || {}), an: p.an, text: p.text, gruppe: gr.gruppe, kat: p.kat, ...(p.norm ? { norm: p.norm } : {}), ...(p.frei ? { frei: true } : {}), ...(p.tab ? { tab: p.tab } : {}), ...(p.eingabe ? { eingabe: p.eingabe } : {}) };
  for (const k of Object.keys(v || {})) if (k.startsWith('ck_') && !(k in f)) f[k] = null;   // verwaiste Felder (entfernte Punkte, Punkte einer anderen TAB) leeren
  if (tabAktiv) f.cktab = { id: profil.id, name: profil.name, stand: profil.stand || '' };   // geltende TAB beim Abschluss (kein ck_-Feld: kein Punkt)
  f.ckfest = true;
  return f;
}
// Übertragene Meldungen (31.12.2026)
const gleicherText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const meldungenVon = stand => stand.find(g => g.gruppe === MELDUNGEN)?.punkte || [];
/** Meldung der Vorgabe, die in diesem Vorgang nicht übertragen wird */
export const MELDUNG_WEG = { weg: true };
export const neueMeldung = (text, id) => ({ [feld('f' + id)]: { an: false, text: String(text || '').trim().slice(0, 300), gruppe: MELDUNGEN, frei: true } });
/** Vorschläge, die in der Liste noch fehlen */
export const meldungenWahl = stand => MELDUNG_VORSCHLAEGE.filter(t => !meldungenVon(stand).some(p => gleicherText(p.text, t)));
/** Meldungen ergänzen: schon vorhandene und doppelte übergehen, entfernte der Vorgabe wieder aufnehmen → Felder */
export function meldungenDazu(texte, stand, vorgabe, neueId) {
  const f = {}, da = meldungenVon(stand).map(p => p.text), V = meldungenVon(vorgabe);
  for (const t of texte.map(x => String(x || '').trim()).filter(Boolean)) {
    if (da.some(x => gleicherText(x, t))) continue;
    da.push(t); const p = V.find(x => gleicherText(x.text, t)); Object.assign(f, p ? { [feld(p.id)]: null } : neueMeldung(t, neueId()));
  }
  return f;
}
/** Meldungen der letzten Aufschaltung für eine neue (alle offen) → Felder; ohne Vorbild gilt die Vorgabe */
export function meldungenAus(standAlt, vorgabe, neueId) {
  const M = meldungenVon(standAlt), f = {}; if (!M.length) return f;
  const V = meldungenVon(vorgabe), passt = (p, x) => p.id === x.id || gleicherText(p.text, x.text);
  for (const p of V) if (!M.some(x => passt(p, x))) f[feld(p.id)] = { ...MELDUNG_WEG };
  for (const x of M) if (!V.some(p => passt(p, x))) for (const [k, w] of Object.entries(neueMeldung(x.text, neueId()))) f[k] = { ...w, vor: true };
  return f;
}
/** Zählung eines Standes für kurze Hinweise: { erledigt, offen, gesamt } */
export const zaehlung = stand => { const P = stand.flatMap(g => g.punkte), erledigt = P.filter(p => p.an).length; return { erledigt, offen: P.length - erledigt, gesamt: P.length }; };
/** Für das Dokument: nur angehakte Punkte, nach Gruppe */
export const fuerDokument = stand => stand.map(gr => ({ gruppe: gr.gruppe === MELDUNGEN ? MELDUNGEN + ' (bei der NSL angekommen)' : gr.gruppe, punkte: gr.punkte.filter(p => p.an).map(p => p.wert ? `${p.text}: ${p.wert}` : p.text) })).filter(gr => gr.punkte.length);
// Bearbeiten der Vorgabe (Einstellungen › Checklisten & TAB, seit 29.12.2026 als Liste): { gruppe, punkte: [{ id, kat, text, norm }] }
let lfd = 0;
/** Neuer eigener Punkt mit eigener Kennung (nur a–z, 0–9: Teil des Feldnamens ck_<id>) */
export const neuerPunkt = (text, kat) => ({ id: 'e' + Date.now().toString(36) + (lfd++).toString(36) + Math.random().toString(36).slice(2, 6), kat, text });
/** Punkt um eine Stelle verschieben (r = -1 | 1), am Rand in die Nachbargruppe; → neue Stelle [Gruppe, Punkt] oder null */
export function punktSchieben(L, g, p, r) {
  const P = L[g]?.punkte; if (!P?.[p]) return null;
  if (p + r >= 0 && p + r < P.length) { [P[p], P[p + r]] = [P[p + r], P[p]]; return [g, p + r]; }
  const Z = L[g + r]?.punkte; if (!Z) return null;
  const [x] = P.splice(p, 1); if (r < 0) Z.push(x); else Z.unshift(x);
  return [g + r, r < 0 ? Z.length - 1 : 0];
}
/** Vor dem Speichern: Texte säubern, leere Punkte und Gruppen weglassen; übrige Angaben (Kennung, eingabe, alt) bleiben. Fehler als Text. */
export function listePruefen(L) {
  const kurz = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const out = L.map(gr => ({ gruppe: kurz(gr.gruppe, 120), punkte: gr.punkte.map(({ norm, ...p }) => ({ ...p, text: kurz(p.text, 300), ...(kurz(norm, 80) ? { norm: kurz(norm, 80) } : {}) })).filter(p => p.text) })).filter(gr => gr.punkte.length);
  if (!out.length) throw new Error('Die Liste ist leer.');
  if (out.some(gr => !gr.gruppe)) throw new Error('Eine Gruppe hat noch keinen Namen.');
  const doppelt = out.map(gr => gr.gruppe).find((n, i, N) => N.indexOf(n) !== i); if (doppelt) throw new Error(`Die Gruppe „${doppelt}“ gibt es zweimal.`);
  return out;
}
