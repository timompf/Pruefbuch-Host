# Streichliste Katalog Inbetriebnahme (Spec 1.7)

Stand: erzeugt aus `web/katalog.json`. **Status: zur Freigabe – noch nicht angewendet.**

Nach der Freigabe: in `katalog-streichliste.json` `"freigegeben": true` setzen (einzelne Zeilen vorher löschen, wenn sie bleiben sollen) und `node tools/katalog_streichliste.mjs anwenden` ausführen. `node tests/katalog_test.mjs` prüft danach, dass keine gestrichene ID und keine doppelten Texte mehr vorhanden sind.

## BMA (23)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| melder | m06 | Reihenfolge der Auslösungen mit dem Ereignisspeicher verglichen | Reihenfolge mit Ereignisspeicher | Kontrollliste (Abgleich) |
| melder | m08 | Funktionsprüfung Handfeuermelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m09 | Funktionsprüfung Multisensormelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m10 | Funktionsprüfung Rauchmelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m11 | Funktionsprüfung Wärmemelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m12 | Funktionsprüfung linienförmiger Rauchmelder (Werte notiert) | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m13 | Funktionsprüfung Rauchansaugsysteme (Luftstrom-Sollwert, Rohrbruch/Verstopfung, Alarm am letzten Loch) | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m14 | Funktionsprüfung linienförmiger Wärmemelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m15 | Funktionsprüfung Sprinklerkontakte | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m16 | Funktionsprüfung Strömungswächter | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m17 | Funktionsprüfung Funkkomponenten | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| alarm | a02 | Schallmessung durchgeführt, Schallmessprotokoll erstellt | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| alarm | a03 | Alarm-Schallpegel > 65 dB (Schlaf-/Ruheräume > 75 dB) und < 120 dB | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| alarm | a04 | Alarm-Schallpegel mind. 10 dB über Betriebs-Schallpegel | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| doku | d04 | Meldegruppenverzeichnis erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d05 | Blockschaltbild erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d06 | Übersicht Ansteuerungen erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## EMA (17)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| melder | m02 | Funktionsprüfung Magnetkontakte | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m03 | Funktionsprüfung Riegelschaltkontakte | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m04 | Funktionsprüfung Rolltorkontakte | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m05 | Funktionsprüfung Glasbruchsensoren | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m06 | Funktionsprüfung Bewegungsmelder (Gehtest) | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m07 | Funktionsprüfung Lichtschranken | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m08 | Funktionsprüfung Überfallmelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| melder | m09 | Funktionsprüfung Rauchmelder | Anzahlpunkt je Meldertyp | Melder-Matrix (Anzahl abgeleitet) |
| doku | d03 | Meldergruppenverzeichnis erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d04 | Blockschaltbild erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d05 | Übersicht Ansteuerungen erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## SAA (16)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
| mess | sm1 | Schallmessung durchgeführt, Schallmessprotokoll erstellt | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| mess | sm2 | Alarm-Schallpegel 10 dB über Ruheschallpegel | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| mess | sm3 | Alarm-Schallpegel über 75 dB | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| mess | sm4 | STIPA-Messung durchgeführt, Messprotokoll erstellt | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| mess | sm5 | Kleinster STIPA-Wert (Kreise A und B) | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| mess | sm6 | Kleinster STIPA-Wert (nur Kreis A oder nur Kreis B) | Schallpegel/Sprachverständlichkeit | Reiter Schallmessung (Messung) |
| doku | d03 | Lautsprecherverzeichnis erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d04 | Blockschaltbild erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d05 | Übersicht Ansteuerungen erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d06 | Verteilerpläne erstellt | doppelt zu „Kabelnetz“ | Kabelnetz |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## RWA (7)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Akkus und Netzteile“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Akkus und Netzteile“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Akkus und Netzteile“ | Netzteile und Akkus |
| doku | d01 | Dokumentation erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## FSA (3)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## SIBE (3)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## ALLG (7)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| doku | d03 | Dokumentation erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

