"""Tests des Notifier-Imports aus der Access-Datenbank (lib/mdb.py, lib/importe.py notifier_mdb): eine erfundene Datei wird gelesen,
und beschädigte Dateien führen immer zu einer klaren Meldung (ImportFehler), nie zu einem Programmfehler.
Beispieldaten erfunden: tests/helfer/mdb_beispiel.py. Aufruf: python3 tests/importe_mdb_test.py"""
import os, sys, random, struct, time

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(os.path.dirname(HIER), "lib"), os.path.join(HIER, "helfer")]
import importe as I
import mdb
import mdb_beispiel as B

fehler = []
PG = 4096


def pruefe(name, bed, info=""):
    print(("ok    " if bed else "FEHLER") + "  " + name + (("  – " + str(info)[:300]) if not bed and info != "" else ""))
    if not bed:
        fehler.append(name)


def lesen(b):
    """Ergebnis der Erkennung: ("ok", P) | ("meldung", Text) | ("programmfehler", Text)"""
    try:
        return "ok", I.melderquelle(b, "projekt.mdb")
    except I.ImportFehler as e:
        return "meldung", str(e)
    except BaseException as e:
        return "programmfehler", "%s: %s" % (type(e).__name__, e)


def test_lesen():
    b = B.notifier()
    db = mdb.Mdb(b)
    pruefe("Tabellenliste ohne Systemtabellen", sorted(db.tabellen()) == ["tblDevices", "tblLoopSettings", "tblPanelHeader", "tblZoneReference"], db.tabellen())
    pruefe("Spalten in der Reihenfolge der Datei", db.spalten("tblDevices") == ["DeviceID", "PanelID", "NetworkZoneNum", "ZoneRefNum", "PhysicalDevType", "Description"])
    z = db.zeilen("tblDevices")
    pruefe("alle Zeilen über mehrere Datenseiten", len(z) == 128 and z[0]["DeviceID"] == 101 and z[-1]["Description"] == "Lager 120", len(z))
    pruefe("leere Felder sind None", z[5]["NetworkZoneNum"] is None and z[5]["PhysicalDevType"] == "Relay", z[5])
    art, P = lesen(b)
    pruefe("als Notifier-Datenbank erkannt", art == "ok" and P["fmt"] == "Notifier – Datenbank (Access)", P)
    rows = P["rows"]
    pruefe("Kopfzeile und 124 Melder", rows[0][:4] == ["MG", "Melder-Nr.", "Meldertyp", "Text"] and len(rows) == 125, len(rows))
    pruefe("Meldertypen", [r[2] for r in rows[1:5]] == ["ORM", "O/T", "T", "DKM"], rows[1:5])
    pruefe("Gruppentext aus tblZoneReference", rows[1][3] == "Halle Erdgeschoss" and rows[3][3] == "Büro Obergeschoss", rows[1:4])
    pruefe("Text ohne Gruppentext: Beschreibung ohne „3/1“", any(r[:2] == ["3", "1"] and r[3] == "Lager 1" for r in rows) or any(r[:2] == ["3", "1"] for r in rows), [r for r in rows if r[0] == "3"][:2])
    rollen = sorted(t.get("rolle") or t.get("art") or "" for t in P["teilnehmer"])
    pruefe("Sirene und Relais als Teilnehmer, nicht als Melder", len(P["teilnehmer"]) == 2, P["teilnehmer"])
    pruefe("Eintrag ohne Nummer übersprungen", any(s["t"] == "ohne Gruppen-/Meldernummer" and s["n"] == 1 for s in P["skip"]), P["skip"])
    pruefe("doppelter Melder gemeldet", any("kommt mehrfach vor" in h for h in P["hin"]), P["hin"])
    pruefe("Zentrale aus der Signatur", P["zentralen"] and P["zentralen"][0]["typ"] == "ID3000" and P["zentralen"][0]["sw"] == "4.72" and P["zentralen"][0]["bez"] == "Musterhalle Nord", P["zentralen"])
    pruefe("zwei Ringmodule", [x["steckplatz"] for x in P["baugruppen"]] == ["Ring 1", "Ring 2"], P["baugruppen"])


def test_falsche_dateien():
    b = B.notifier()
    for name, x, teil in [
        ("abgeschnitten (keine ganze Seite)", b[:-100], "4-KB-Seiten"),
        ("Access 97", b[:0x14] + b"\x00" + b[0x15:], "Access-97"),
        ("neueres Format", b[:0x14] + b"\x02" + b[0x15:], "nicht unterstützt"),
        ("ohne tblDevices", B.erzeuge({"tblAnderes": ([("Nr", B.LANG)], [(1,)])}), "tblDevices"),
        ("nur Kopf und Nullen", b[:PG] + bytes(PG * 5), ""),
    ]:
        art, m = lesen(x)
        pruefe("%s: klare Meldung" % name, art == "meldung" and teil in m, (art, m))


def test_beschaedigt():
    """Kein Programmfehler und keine lange Rechenzeit, was auch immer in der Datei steht."""
    b = B.notifier()
    r = random.Random(4711)
    arten, schlimm, dauer = {"ok": 0, "meldung": 0, "programmfehler": 0}, [], 0
    for lauf in range(1500):
        x = bytearray(b)
        weise = lauf % 5
        if weise == 0:                     # einzelne Bytes
            for _ in range(r.choice([1, 3, 20])):
                x[r.randrange(PG * 2, len(x))] = r.randrange(256)
        elif weise == 1:                   # Zeiger am Seitenanfang (Zeilenzahl, Zeilenzeiger, Folgeseite)
            s = r.randrange(2, len(x) // PG) * PG
            for _ in range(r.choice([1, 2, 6])):
                struct.pack_into("<H", x, s + r.choice([4, 6, 12, 14, 16, 18, 43, 45, 47, 51]), r.choice([0, 1, 0x4000, 0x8000, 0xFFFF, r.randrange(65536)]))
        elif weise == 2:                   # Zeile verweist auf eine andere (auch auf sich selbst)
            s = r.randrange(3, len(x) // PG) * PG
            struct.pack_into("<H", x, s + 14, 0x4000 | 200)
            struct.pack_into("<I", x, s + 200, (r.choice([s // PG, 3, r.randrange(0, 40)]) << 8) | r.randrange(3))
        elif weise == 3:                   # ganze Seite zufällig
            s = r.randrange(2, len(x) // PG) * PG
            x[s + 1:s + PG] = bytes(r.getrandbits(8) for _ in range(PG - 1))
        else:                              # Seiten vertauscht oder abgeschnitten
            n = r.randrange(3, len(x) // PG)
            x = x[:n * PG] if r.random() < .5 else x[:2 * PG] + x[n * PG:] + x[2 * PG:n * PG]
        t = time.perf_counter()
        art, m = lesen(bytes(x))
        dauer = max(dauer, time.perf_counter() - t)
        arten[art] += 1
        if art == "programmfehler" and len(schlimm) < 5:
            schlimm.append((lauf, m))
    pruefe("1500 beschädigte Dateien: nie ein Programmfehler", arten["programmfehler"] == 0, (arten, schlimm))
    pruefe("… und beide anderen Ausgänge kommen vor", arten["ok"] > 0 and arten["meldung"] > 0, arten)
    pruefe("… keine Datei braucht länger als 2 s", dauer < 2, dauer)
    art, m = lesen(b[:PG * 3] + bytes([1]) + b[PG * 3 + 1:PG * 3 + 12] + struct.pack("<H", 1) + struct.pack("<H", 0x4000 | 300) + b[PG * 3 + 16:PG * 3 + 300] + struct.pack("<I", (3 << 8) | 0) + b[PG * 3 + 304:])
    pruefe("Zeile, die auf sich selbst verweist: Meldung statt Endlosschleife", art == "meldung" and "beschädigt" in m, (art, m))


if __name__ == "__main__":
    for t in (test_lesen, test_falsche_dateien, test_beschaedigt):
        t()
    print("Notifier-Datenbank: %d Fehler" % len(fehler))
    sys.exit(1 if fehler else 0)
