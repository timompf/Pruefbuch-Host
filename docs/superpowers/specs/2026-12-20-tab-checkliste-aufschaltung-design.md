# Checkliste „Abnahme & Aufschaltung“ und TAB-Punkte geordnet (20.12.2026)

## Auftrag (Timon, 20.12.2026)
> Prüfe die Checklisten der TABs. Doppelte Punkte oder welche, die dasselbe meinen, sollen zusammengeführt werden. Beachte, dass die eine Checkliste als Vorbereitung für die Aufschaltung sein soll. Überlege daher, welche Reihenfolge und Unterteilung sinnvoll wäre und welche Punkte wegfallen können. Ich möchte alles abhaken, was ich in der Vorbereitung für die Aufschaltung machen muss und was während der Aufschaltung durchgeführt wird.

## Befund (vorher)
- Die IBN-Checkliste einer BMA bestand aus vier Katalog-Abschnitten (Unterlagen vor Beginn · Abnahme · Aufschaltung · Dokumentation an der Anlage) und hängte die Punkte der TAB als **eigene Zeilen** an. Dadurch stand vieles doppelt, z. B. Stadt Hannover: „Termin abgestimmt (Hannover: 14 Tage Vorlauf)“ und „Abnahmetermin mit 14 Tagen Vorlauf“, „Feuerwehrlaufkarten hinterlegt“ und „Laufkarten A3 farbig …“, „Prüfbericht SV liegt vor“ und „Prüfung durch Prüfsachverständigen …“. Mit der TAB Stadt Hannover waren es 36 Zeilen; 10 der 11 TAB-Zeilen meinten einen vorhandenen Punkt. Jetzt sind es 28 (Peine 38 → 31, Braunschweig 34 → 28).
- Die Reihenfolge folgte den Katalog-Abschnitten, nicht der Arbeit: „Abnahme“ stand vor „Aufschaltung“, der Termin mitten in der Liste.
- Punkte der Übergabe (Instandhaltungsvertrag, Bedienungsanleitung und Zugangsmittel, Bestandspläne, Firmenaufkleber) standen auch hier, obwohl die Checkliste Übergabe sie führt.
- Einige TAB-Punkte der Übergabe und Unterweisung gehören zur Vorbereitung der Aufschaltung (Meldung der eingewiesenen Personen an die Leitstelle, Einweisung der örtlichen Feuerwehr), andere wiederholten allgemeine Punkte wörtlich (Salzgitter, Schaumburg: „Keine Rückstellung vor Eintreffen der Feuerwehr“; Peine: Mängelliste).

## Neu
### Aufbau der Checkliste (BMA)
Sechs Schritte der **Vorbereitung** in der Reihenfolge der Arbeit, danach **der Termin**:

1. Vorbereitung: Anmeldung und Verträge
2. Vorbereitung: Abstimmung mit der Feuerwehr
3. Vorbereitung: Anlage betriebsbereit
4. Vorbereitung: Feuerwehrperipherie
5. Vorbereitung: Dokumentation an der Anlage
6. Vorbereitung: Nachweise zur Abnahme
7. Am Termin: Abnahme und Aufschaltung

Andere Anlagenarten (EMA, SAA, RWA, …) bleiben unverändert – für sie gibt es keine TAB-Punkte.

### Zusammenführen
- Ein TAB-Punkt, der einen allgemeinen Punkt nur genauer fasst, nennt ihn in `web/tab.json` als **Ziel**: `[gruppe, id, text, { "ziel": "w1", "alt": [...] }]`. In der Checkliste steht dann **eine** Zeile mit dem Text der TAB und dem Hinweis „TAB …“; eine Empfehlung wird dabei zur Pflicht laut TAB.
- Fasst eine TAB mehrere Anforderungen an dieselbe Sache, stehen sie in einer Zeile (z. B. Peine: drei eingewiesene Personen **und** Betreiberbestätigung Anhang B).
- Haken, die in laufenden Inbetriebnahmen schon unter der alten Kennung gesetzt sind (`alt`), zählen beim zusammengeführten Punkt weiter und werden beim Abschluss unter der neuen Kennung festgeschrieben. Abgeschlossene Inbetriebnahmen ändern sich nicht.
- Hat der Administrator eine eigene Liste ohne den Zielpunkt, erscheint der TAB-Punkt wie bisher als eigene Zeile.
- Zusammengeführte Grundpunkte: „Steuermatrix liegt vor“ (u03) steht in „Ausführungsunterlagen aktuell“ (u02); „Soll-Ist-Vergleich“ (u05) im Inbetriebsetzungsprotokoll (ab_ibs).

### Weggefallen (gehören zur Übergabe und stehen dort in der Checkliste)
| Punkt | steht weiter in |
| --- | --- |
| d02 Firmenaufkleber angebracht | – (für die Aufschaltung ohne Bedeutung) |
| d08 Bestandspläne mit allen Melderstandorten übergeben | Übergabe: Pläne, Meldergruppen- und Geräteverzeichnis übergeben |
| g04 Betriebs- und Bedienungsanleitung, Zugangsmittel übergeben | Übergabe: Schlüssel und Zugangsdaten; Unterweisung: Bedienungsanleitung und Kurzanleitung übergeben |
| g05 Instandhaltungsvertrag | Übergabe: Instandhaltungsvertrag besprochen bzw. abgeschlossen |

### Verschoben zwischen den Listen
| TAB-Punkt | vorher | jetzt |
| --- | --- | --- |
| Eingewiesene Personen an die Leitstelle gemeldet (Hannover, Region, Schaumburg, Peine, Braunschweig) | Übergabe | Abnahme & Aufschaltung, Punkt w4 |
| Einweisung der örtlichen Feuerwehr (Peine t_pe_18, Gifhorn t_gf_06) | Unterweisung | Abnahme & Aufschaltung, mit dem Einweisungsprotokoll zusammen |
| Kurzbedienungsanleitung an der BMZ (Peine) | Übergabe | Abnahme & Aufschaltung, Punkt d07 |
| Fehlalarmkosten (Hannover), Abschaltungen melden (Schaumburg, Braunschweig), Laufkarten aktuell halten (Region) | Übergabe | Unterweisung, im passenden allgemeinen Punkt |

### Zuordnung der TAB-Punkte (Abnahme & Aufschaltung)

**Vorbereitung: Anmeldung und Verträge**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| u01 | Planungsauftrag bzw. Brandmelde- und Alarmierungskonzept liegt vor | Stadt Hannover (t_hs_03); Landkreis Peine (t_pe_01); Stadt Braunschweig (t_bs_01) |
| ab_antrag | Aufschaltung bei der Brandschutzdienststelle bzw. dem Konzessionär angemeldet (Frist laut TAB) | Stadt Hannover (t_hs_01); Landkreis Holzminden (t_hol_10); Stadt Hameln (t_hm_01); Stadt Braunschweig (t_bs_03); Landkreis Celle (t_ce_01) |
| ab_ue_vertrag | Vertrag über die Alarmübertragung mit dem Konzessionär geschlossen | Region Hannover (t_rh_01); Landkreis Hameln-Pyrmont (t_hp_01); Landkreis Holzminden (t_hol_01) |
| w5 | Konzessionär / Aufschaltweg (IP, GSM, Router, SIM) | – |
| ab_schliessung | Feuerwehr-Schließung (Schließzylinder) und Vereinbarung über das FSD beantragt | Stadt Hannover (t_hs_06); Region Hannover (t_rh_02); Landkreis Schaumburg (t_sb_04); Landkreis Gifhorn (t_gf_03) |

**Vorbereitung: Abstimmung mit der Feuerwehr**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| ab_lk_freigabe | Laufkarten-Entwürfe eingereicht und von der Feuerwehr freigegeben | Stadt Hannover (t_hs_09b); Region Hannover (t_rh_06); Landkreis Schaumburg (t_sb_08b); Landkreis Peine (t_pe_03); Stadt Braunschweig (t_bs_02); Landkreis Celle (t_ce_04b); Landkreis Gifhorn (t_gf_04b) |
| ab_fwplan | Feuerwehrplan mit der Feuerwehr abgestimmt (falls gefordert) | Stadt Hannover (t_hs_10); Region Hannover (t_rh_11); Landkreis Schaumburg (t_sb_02) |
| w4 | Erreichbare eingewiesene Personen (Alarmierungsliste) und Rückrufnummer an Leitstelle bzw. Konzessionär gemeldet | Stadt Hannover (t_hs_12); Region Hannover (t_rh_13); Landkreis Schaumburg (t_sb_10); Landkreis Peine (t_pe_14, t_pe_05); Stadt Braunschweig (t_bs_10, t_bs_05) |
| w1 | Termin für Abnahme und Aufschaltung mit Feuerwehr, Konzessionär und Betreiber abgestimmt | Stadt Hannover (t_hs_02); Landkreis Peine (t_pe_07); Landkreis Celle (t_ce_02); Stadt Hildesheim (t_hi_01) |

Eigene TAB-Punkte dieser Gruppe: Landkreis Peine: Einweisung der örtlichen Feuerwehr (Begehung, BMA, FSD und Blitzleuchte, Zufahrt, Laufkarten); Einweisungsprotokoll (Anhang F) spätestens zur Abnahme (t_pe_06, t_pe_18) · Landkreis Gifhorn: Feuerwehr eingewiesen (einschließlich Umgang mit dem Betriebsbuch) und Personal eingewiesen; Protokolle A.6 und A.7 vor Vergabe des Aufschalttermins (t_gf_01, t_gf_06)

**Vorbereitung: Anlage betriebsbereit**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| u04 | Montage vollständig und mängelfrei abgeschlossen | – |
| u02 (+u03) | Ausführungsunterlagen aktuell (Installationsplan, Liste der Anlagenteile, Blockdiagramm, Anlagenbeschreibung, Steuermatrix) | – |
| ab_ibs (+u05) | Inbetriebsetzung abgeschlossen, Protokoll erstellt (Positivliste aller Prüfungen, Soll-Ist-Vergleich) | Landkreis Peine (t_pe_04) |

**Vorbereitung: Feuerwehrperipherie**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| ab_fibs | Feuerwehr-Informations- und Bedienstelle: FBF und FAT montiert, Laufkartendepot vorhanden | Stadt Hannover (t_hs_07); Region Hannover (t_rh_08); Landkreis Schaumburg (t_sb_03) |
| w3 | FSD und Freischaltelement eingebaut, Feuerwehr-Schließzylinder eingesetzt, Objektschlüssel hinterlegt | Stadt Hannover (t_hs_06b); Region Hannover (t_rh_07); Landkreis Schaumburg (t_sb_05); Landkreis Peine (t_pe_10); Stadt Braunschweig (t_bs_07) |
| ab_ersatz | Ersatzgläser für Handfeuermelder und Schilder „Außer Betrieb“ an der BMZ | Stadt Hannover (t_hs_08); Region Hannover (t_rh_09); Landkreis Schaumburg (t_sb_07) |

Eigene TAB-Punkte dieser Gruppe: Stadt Hannover: Prüfmelder an der Erstinformationsstelle (bei IP-Übertragung) (t_hs_05) · Landkreis Schaumburg: Blitzleuchte rot, zusätzlich gelb je Löschanlage (t_sb_06) · Landkreis Peine: Handfeuermelder rot nur bei Durchschaltung zur Feuerwehr, Hausalarm blau (RAL 5010) (t_pe_11) · Stadt Braunschweig: FSE nach VdS, höchstens 1,80 m, Staubschutzblende „F“, keine Vandalismusrosette (t_bs_08)

**Vorbereitung: Dokumentation an der Anlage**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| d03 | Feuerwehrlaufkarten an der BMZ bzw. im Laufkartendepot hinterlegt | Stadt Hannover (t_hs_09); Region Hannover (t_rh_10); Landkreis Schaumburg (t_sb_08); Landkreis Peine (t_pe_12); Stadt Braunschweig (t_bs_09); Landkreis Celle (t_ce_04); Landkreis Gifhorn (t_gf_04) |
| d01 | Betriebsbuch ausgefüllt und hinterlegt | – |
| d07 | Objektbezogene Kurzbedienungsanleitung an der BMZ | Landkreis Peine (t_pe_15) |

Eigene TAB-Punkte dieser Gruppe: Landkreis Peine: Linienbelegungsverzeichnis und Blockschaltbild an der BMZ (t_pe_13)

**Vorbereitung: Nachweise zur Abnahme**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| w2 | Zertifizierung des Errichters nach DIN 14675 liegt vor | – |
| g08 | Errichterbescheinigung erstellt | Landkreis Schaumburg (t_sb_01); Stadt Hameln (t_hm_02) |
| ab_sv | Prüfbericht eines Prüfsachverständigen liegt vor (mängelfrei) | Stadt Hannover (t_hs_11); Region Hannover (t_rh_12); Stadt Braunschweig (t_bs_04) |
| ab_sv_loesch | Sachverständigenbericht für angeschaltete Löschanlagen und Brandfallsteuerungen | Landkreis Peine (t_pe_08); Landkreis Gifhorn (t_gf_02) |
| g03 | Abweichungen von Planung bzw. Regelwerken mit Begründung | – |

Eigene TAB-Punkte dieser Gruppe: Region Hannover: Störweiterleitung an eine ständig besetzte Stelle nachgewiesen (t_rh_04) · Region Hannover: Bei SAA: Anschaltprotokoll nach DIN VDE 0833-4 (t_rh_05) · Landkreis Peine: Fachplaner zertifiziert (t_pe_02)

**Am Termin: Abnahme und Aufschaltung**

| Kennung | Punkt | Zusammengeführte TAB-Punkte |
| --- | --- | --- |
| ab_anwesend | Beteiligte anwesend (Betreiber, Errichter, Feuerwehr, Konzessionär) | Stadt Hannover (t_hs_04); Region Hannover (t_rh_03) |
| w6 | Hauptmelder-Nr. / ÜE-Nr. | – |
| w7 | Probealarm: Alarm bei der Leitstelle angekommen, Störung und Sabotage an der vereinbarten Stelle angekommen | Landkreis Peine (t_pe_09); Stadt Braunschweig (t_bs_06) |
| g07 | Abnahme durch die Feuerwehr erfolgt, Anlage aufgeschaltet | Landkreis Peine (t_pe_04b) |

Eigene TAB-Punkte dieser Gruppe: Landkreis Celle: Inbetriebnahme des FSD durch die Kommune (t_ce_03)

## Offen / zur Prüfung durch den Auftraggeber
- Die TAB-Texte sind weiter eigene Worte nach den TABs (Prüfung 11.12.2026); beim Zusammenführen wurde nichts inhaltlich ergänzt. Verbindlich bleibt die jeweils gültige TAB.
- Sollen „Planungsgespräch“ und „Brandmelde- und Alarmierungskonzept“ in der Checkliste bleiben? Sie liegen meist lange vor der Inbetriebnahme, sind aber Voraussetzung der Aufschaltung (Hannover, Peine, Braunschweig).
