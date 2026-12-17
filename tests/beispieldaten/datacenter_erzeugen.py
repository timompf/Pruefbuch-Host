"""Erzeugt die erfundenen Beispieldateien „Hekatron DataCenter › Daten › BMZ-Elemente“ (Lastenheft 16.12.2026, 4.1) in drei Formaten
mit gleichem Inhalt: CSV (UTF-8 mit BOM, „;“, CRLF), TXT (UTF-16 LE, Tabulator), XLSX (ein Blatt) – dazu „Daten / Info / Summe“ zum Abweisen.
Alle Inhalte sind erfunden (keine Kundendaten). Aufruf: python tests/beispieldaten/datacenter_erzeugen.py"""
import os, openpyxl

HIER = os.path.dirname(os.path.abspath(__file__))
KOPF = ["Typ", "Subtyp", "BMZ Sub-Typ", "Überwacht", "Nr", "SubNr", "Kundentext", "Anzahl", "P-Indikator", "Sockel-Sirene", "Hardware", "Alarmzwischenspeicher",
        "Verzögerungsebene", "Nacht", "Tag", "Intervention", "Teilzentrale", "BMZ Modul", "Modul Position", "Anschluß", "Ring", "Ring Position",
        "Angeschlossen an Modul", "Modul-Anschluß", "CAD", "PA", "Proj.", "Text"]


def z(**w):
    return [str(w.get(k, "")) for k in ["typ", "sub", "bmz", "ueb", "nr", "subnr", "text", "anz", "pi", "sockel", "hw", "azs", "verz", "nacht", "tag", "int", "tz", "modul", "mpos", "ansch", "ring", "rpos", "anmod", "modansch", "cad", "pa", "proj", "t"]]


Z = []
# 6 Meldergruppen, 20 Melder auf zwei Ringen (Ring Position = Top-Adresse)
GR = [(1, "Handfeuermelder", "HFM Treppenhaus Nord", "1", [("DKM", "MCP-535X", 1), ("DKM", "MCP-535X", 2)]),
      (2, "automatischer Melder", "Flur EG West", "1", [("Mehrkriterien", "MTD-533X-05", p) for p in (3, 4, 5, 6)]),
      (3, "automatischer Melder", "Lager EG", "1", [("Mehrkriterien", "MTD-533X-05", p) for p in (7, 8, 9)]),
      (4, "automatischer Melder", "Flur OG", "1,2", [("Mehrkriterien", "MTD-533X-05", 10), ("Mehrkriterien", "MTD-533X-05", 11), ("MaxDif", "TDX-533X", 12)]),
      (5, "Sonderbrandmelder", "Ansaugsystem Archiv", "2", [("RAS", "ASD-535-1/3", 2), ("RAS", "ASD-535-1/3", 3)]),
      (6, "automatischer Melder", "Werkstatt", "2", [("Mehrkriterien", "MTD-533X-05", p) for p in (9, 8, 7, 6, 5, 4)])]
for mg, art, text, ring, M in GR:
    Z.append(z(typ="Meldergruppe", bmz=art, nr=mg, text=text, azs="-", verz="-", nacht="Unverzögert", tag="-", tz=1, modul="B8 DXI2", mpos=3, ansch=1, ring=ring, pa="-", proj="OK", t="OK"))
    for i, (sub, hw, pos) in enumerate(M, 1):
        r = ring.split(",")[-1] if mg == 4 and i == 3 else ring.split(",")[0]
        Z.append(z(typ="Meldergruppe", sub=sub, bmz=art, nr=mg, subnr=i, text="*" + text + (" " + str(i) if len(M) > 1 else ""), anz=1, hw=hw, azs="-", verz="-", nacht="Unverzögert",
                   tag="-", tz=1, modul="B8 DXI2", mpos=3, ansch=1, ring=r, rpos=pos, pa="OK", proj="-", t="-"))
# 4 Steuerungen: Hauptmelder, Hauptsirene, Störung zu …, eine am Ring über ein Modul
Z.append(z(typ="Steuerung", bmz="Hauptmelder", ueb="Ja", nr=1, text="Hauptmelder Feuer zu Leitstelle Muster", anz=1, tz=1, modul="B8 BAF", mpos=9, ansch=1, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Steuerung", bmz="Hauptsirene", ueb="Ja", nr=2, text="Blitzleuchte Zufahrt", anz=1, tz=1, modul="B8 BAF", mpos=9, ansch=2, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Steuerung", ueb="Nein", nr=101, text="Störung zu Leitstelle Muster", anz=1, tz=1, modul="B8 BAF", mpos=9, ansch=1, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Steuerung", sub="Typ 2 (OI2, OI3, REL4, FOL, O2I4, MDH)", bmz="Brandfallsteuerung", ueb="Nein", nr=1101, text="Ansteuerung RWA Halle", anz=1, tz=1, modul="B8 DXI2", mpos=3, ansch=1,
           ring=2, rpos=13, anmod="BX-REL4", modansch=1, pa="OK", proj="OK", t="OK"))
# 2 Module mit verknüpften Eingängen/Steuerungen
Z.append(z(typ="Modul", nr="1 (E)", text="# E: 1 | S: 1101", anz=1, hw="BX-OI3", tz=1, ring=2, rpos=12, pa="OK", proj="-", t="-"))
Z.append(z(typ="Modul", nr="1101 (S)", text="# S: 1101", anz=1, hw="BX-REL4", tz=1, ring=2, rpos=13, pa="OK", proj="-", t="-"))
# 2 Eingänge (einer am Ring, ein Amok-Taster), 2 Extern, 1 Alarmierungsbereich, 1 Verzögerungsebene
Z.append(z(typ="Eingang", ueb="Nein", nr=1, text="Störung Lüftung", anz=1, tz=1, modul="B8 DXI2", mpos=3, ansch=1, ring=2, rpos=12, anmod="BX-OI3", modansch=1, pa="OK", proj="OK", t="OK"))
Z.append(z(typ="Eingang", nr=501, text="Amok-Taster Flur OG", anz=1, hw="MCP-535X", tz=1, modul="B8 DXI2", mpos=3, ansch=1, ring=1, rpos=13, pa="OK", proj="OK", t="OK"))
Z.append(z(typ="Extern", nr=500, text="Amok-Taster OG", anz=1, tz=1, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Extern", nr=1001, text="Störung Netzteil Halle", anz=1, tz=1, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Alarmierungsbereich", bmz="Akustik", nr=1, anz=1, tz=1, pa="-", proj="OK", t="Fehlt"))
Z.append(z(typ="Verzögerungsebene", nr=1, anz=1, pa="-", proj="OK", t="Fehlt"))
# Zentrale, Akku, Bedienteile, Feuerwehrperipherie, Ring, Netz
Z.append(z(typ="Teilzentrale", nr=1, anz=1, hw="Integral EvoxX MF - B8-SCU-C", tz=1, pa="OK", proj="OK", t="Fehlt"))
Z.append(z(typ="Batterie", nr=1, anz=1, hw="Akku M 2 x 44Ah", tz=1, modul="B8 PSU", mpos=10, pa="-", proj="OK", t="Fehlt"))
Z.append(z(typ="Bedienfeld", nr=1, text="Bedienfeld Zentrale KG", anz=1, hw="B8 ABF-MAP intern", tz=1, modul="B8 ABF-MAP intern", mpos=0, ansch=1, pa="-", proj="OK", t="OK"))
Z.append(z(typ="Bedienfeld", nr=60101, anz=1, tz=1, modul="B8 MCU32", mpos=1, pa="-", proj="OK", t="Fehlt"))
Z.append(z(typ="Feuerwehrbedienfeld", nr=101, anz=1, hw="B3 FAT", tz=1, modul="B8 BAF", mpos=9, ansch=1, pa="-", proj="OK", t="Fehlt"))
Z.append(z(typ="Ring", sub="DXI (Ring)", nr=1, anz=1, tz=1, modul="B8 DXI2", mpos=3, ansch=1, pa="OK", proj="OK", t="Fehlt"))
Z.append(z(typ="Ring", sub="DXI (Ring)", nr=2, anz=1, tz=1, modul="B8 DXI2", mpos=3, ansch=3, pa="OK", proj="OK", t="Fehlt"))
Z.append(z(typ="Netz", nr=1, text="Netzstörung BMZ  UV Keller", anz=1, tz=1, modul="B8 PSU", mpos=10, pa="-", proj="OK", t="OK"))

name = os.path.join(HIER, "hekatron_datacenter_bmz")
with open(name + ".csv", "w", encoding="utf-8-sig", newline="") as f:
    f.write("Daten / BMZ-Elemente\r\n" + "\r\n".join(";".join(r) for r in [KOPF] + Z) + "\r\n")
with open(name + ".txt", "w", encoding="utf-16", newline="") as f:   # „utf-16“ schreibt die BOM (FF FE, Little Endian)
    f.write("Daten / BMZ-Elemente\r\n" + "\r\n".join("\t".join(r) for r in [KOPF] + Z) + "\r\n")
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "BMZ-Elemente"
ws.append(["Daten / BMZ-Elemente"])
for r in [KOPF] + Z: ws.append([int(v) if v.isdigit() else v for v in r])
wb.save(name + ".xlsx")
with open(os.path.join(HIER, "hekatron_datacenter_info_summe.csv"), "w", encoding="utf-8-sig", newline="") as f:
    f.write("Daten / Info / Summe\r\nTyp;Anzahl\r\nMeldergruppe;6\r\nMelder;20\r\nSteuerung;4\r\n")
print("geschrieben:", name + ".{csv,txt,xlsx}")
