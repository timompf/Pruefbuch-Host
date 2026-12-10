# Streichliste Katalog Inbetriebnahme (Spec 1.7)

**Status: freigegeben am 10.12.2026 und angewendet** (`node tools/katalog_streichliste.mjs anwenden`).

Ausgenommen und weiter im Katalog: Anzahlpunkte je Meldertyp (BMA m08–m17, EMA m02–m09 – Werte aus der Melder-Matrix, Haken „manuell erfassen“) und Schallpunkte (BMA a02–a04, SAA sm1–sm6 – im Reiter Schallmessung, aus den Messungen ausgefüllt).

## BMA (10)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| melder | m06 | Reihenfolge der Auslösungen mit dem Ereignisspeicher verglichen | Reihenfolge mit Ereignisspeicher | Kontrollliste (Abgleich) |
| doku | d04 | Meldegruppenverzeichnis erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d05 | Blockschaltbild erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d06 | Übersicht Ansteuerungen erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## EMA (9)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile und Akkus“ | Netzteile und Akkus |
| doku | d03 | Meldergruppenverzeichnis erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d04 | Blockschaltbild erstellt | Dokument erstellt | Reiter Dokumentation |
| doku | d05 | Übersicht Ansteuerungen erstellt | Dokument erstellt | Reiter Dokumentation |
| uebergabe | g01 | Unterweisung durchgeführt | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g02 | Unterwiesene Personen (Namen) | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |
| uebergabe | g06 | Prüfung durch Prüfsachverständigen | durch verknüpften Vorgang belegt | Vorgänge Unterweisung / Abnahme / SV |

## SAA (10)

| Abschnitt | ID | Text | Grund | Ziel |
|---|---|---|---|---|
| energie | e1 | Netzanschluss mit eigener Sicherung, rot gekennzeichnet | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
| energie | e2 | Netzanschluss ohne FI-Schalter bzw. eigener FI-Schalter | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
| energie | e3 | Schutzleiter ordnungsgemäß angeschlossen | doppelt zu „Netzteile, Akkus und Zusatzstromversorgungen“ | Netzteile und Akkus |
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

