"""Erfundene Access-Datei (Jet 4, .mdb) für die Tests des Notifier-Imports: schreibt nur, was lib/mdb.py liest
(Tabellenliste MSysObjects, Tabellendefinitionen, Datenseiten mit festen und variablen Spalten). Alle Werte sind ausgedacht.
Aufbau nach der Formatbeschreibung des Projekts mdbtools (HACKING)."""
import struct

PG = 4096
LANG, GANZ, TEXT = 4, 3, 10
BREITE = {LANG: 4, GANZ: 2}


def _tdef(spalten, zeilen):
    s = bytearray(PG)
    s[0] = 2
    nvar = sum(1 for _, t in spalten if t == TEXT)
    struct.pack_into("<i", s, 16, zeilen)
    struct.pack_into("<H", s, 43, nvar)
    struct.pack_into("<H", s, 45, len(spalten))
    p, fest, var = 63, 0, 0
    for i, (_, t) in enumerate(spalten):
        e = bytearray(25)
        e[0] = t
        struct.pack_into("<H", e, 5, i)
        if t == TEXT:
            struct.pack_into("<H", e, 7, var)
            struct.pack_into("<H", e, 23, 510)
            var += 1
        else:
            e[15] = 1
            struct.pack_into("<H", e, 21, fest)
            struct.pack_into("<H", e, 23, BREITE[t])
            fest += BREITE[t]
        s[p:p + 25] = e
        p += 25
    for name, _ in spalten:
        n = name.encode("utf-16le")
        struct.pack_into("<H", s, p, len(n))
        s[p + 2:p + 2 + len(n)] = n
        p += 2 + len(n)
    return s


def _zeile(spalten, werte):
    fest, var, maske = b"", [], bytearray((len(spalten) + 7) // 8)
    for i, ((_, t), w) in enumerate(zip(spalten, werte)):
        if w is not None:
            maske[i // 8] |= 1 << (i % 8)
        if t == TEXT:
            var.append(("" if w is None else w).encode("utf-16le"))
        else:
            fest += struct.pack("<i" if t == LANG else "<h", w or 0)
    r = struct.pack("<H", len(spalten)) + fest
    offs = []
    for v in var:
        offs.append(len(r))
        r += v
    offs.append(len(r))
    if var:
        r += b"".join(struct.pack("<H", o) for o in reversed(offs)) + struct.pack("<H", len(var))
    return r + bytes(maske)


def _daten(tdef_seite, zeilen):
    """Datenseiten: Zeilen liegen vom Seitenende her, die Zeiger ab Byte 14."""
    seiten, s, ende, n = [], None, PG, 0
    for r in zeilen:
        if s is None or ende - len(r) < 14 + 2 * (n + 1):
            s, ende, n = bytearray(PG), PG, 0
            s[0] = 1
            struct.pack_into("<I", s, 4, tdef_seite)
            seiten.append(s)
        ende -= len(r)
        s[ende:ende + len(r)] = r
        struct.pack_into("<H", s, 14 + 2 * n, ende)
        n += 1
        struct.pack_into("<H", s, 12, n)
    return seiten


def erzeuge(tabellen):
    """tabellen: {Name: ([(Spalte, Typ), …], [Zeile, …])} → Bytes der .mdb"""
    kopf = bytearray(PG)
    kopf[0:4] = b"\x00\x01\x00\x00"
    kopf[4:19] = b"Standard Jet DB"
    kopf[0x14] = 1
    sys_spalten = [("Id", LANG), ("Name", TEXT), ("Type", GANZ), ("Flags", LANG)]
    seiten = [kopf, bytearray(PG), None]          # Seite 2: Definition von MSysObjects (kommt unten)
    eintraege = [(2, "MSysObjects", 1, -2147483648)]
    rest = []
    naechste = 3 + 1                                # Seite 3: Daten von MSysObjects
    for name, (spalten, zeilen) in tabellen.items():
        d = _daten(naechste, [_zeile(spalten, z) for z in zeilen])
        rest += [_tdef(spalten, len(zeilen))] + d
        eintraege.append((naechste, name, 1, 0))
        naechste += 1 + len(d)
    seiten[2] = _tdef(sys_spalten, len(eintraege))
    sysd = _daten(2, [_zeile(sys_spalten, e) for e in eintraege])
    assert len(sysd) == 1
    return b"".join(bytes(x) for x in seiten + sysd + rest)


def notifier():
    """Erfundene Notifier-Datenbank: 2 Meldergruppen, 1 Druckknopfmelder, 1 Sirene, 1 Relaismodul, 1 Eintrag ohne Nummer, 1 doppelter."""
    geraete = [("DeviceID", LANG), ("PanelID", LANG), ("NetworkZoneNum", LANG), ("ZoneRefNum", LANG), ("PhysicalDevType", TEXT), ("Description", TEXT)]
    return erzeuge({
        "tblPanelHeader": ([("PanelID", LANG), ("Signature", TEXT), ("Description", TEXT)], [(1, "ID3000VM4.72", "Musterhalle Nord")]),
        "tblZoneReference": ([("NetworkZoneID", LANG), ("Description", TEXT)], [(1, "Halle Erdgeschoss"), (2, "Büro Obergeschoss")]),
        "tblLoopSettings": ([("PanelID", LANG), ("NumberOfLoops", LANG)], [(1, 2)]),
        "tblDevices": (geraete, [
            (101, 1, 1, 1, "Optical Smoke", "1/1 Halle Tor"),
            (102, 1, 1, 2, "Multi Sensor", "1/2 Halle Mitte"),
            (103, 1, 2, 1, "Heat", "2/1 Teeküche"),
            (104, 1, 2, 2, "Call Point", "2/2 Ausgang"),
            (105, 1, 2, 3, "Sounder", "Sirene Flur"),
            (106, 1, None, None, "Relay", "Aufzug"),
            (107, 1, None, None, "Optical Smoke", "ohne Nummer"),
            (108, 1, 1, 1, "Optical Smoke", "doppelt"),
        ] + [(200 + i, 1, 3, i, "Optical Smoke", "Lager %d" % i) for i in range(1, 121)]),      # 120 Melder: mehrere Datenseiten
    })
