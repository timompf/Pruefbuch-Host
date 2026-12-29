"""Tests des Notifier-Inspire-Imports (Task E1, Liste vom 14.12.2026): lib/importe.py inspire_zip() und Erkennung in melderquelle().
Beispieldaten erfunden: tests/helfer/inspire_beispiel.py (schreibt auch tests/beispieldaten/inspire_export.zip).
Aufruf: python3 tests/importe_inspire_test.py"""
import os, sys, io, zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(os.path.dirname(HIER), "lib"), os.path.join(HIER, "helfer")]
import importe as I
import inspire_beispiel as B

fehler = []


def pruefe(name, bed, info=""):
    print(("ok    " if bed else "FEHLER") + "  " + name + (("  – " + str(info)) if not bed and info != "" else ""))
    if not bed:
        fehler.append(name)


def test_beispieldatei_aktuell():
    pfad = os.path.join(HIER, "beispieldaten", "inspire_export.zip")
    pruefe("Beispiel-Zip liegt unter tests/beispieldaten", os.path.isfile(pfad))
    if os.path.isfile(pfad):
        z = zipfile.ZipFile(pfad)
        pruefe("Beispiel-Zip enthält configuration.xml und labels.xml", {"configuration.xml", "labels.xml"} <= set(z.namelist()))


def test_melderzeilen():
    P = I.melderquelle(B.erzeuge(), "export.zip")
    pruefe("Format", P and P["fmt"] == "Notifier Inspire – Export (Zip)", P and P.get("fmt"))
    pruefe("Kopf der Zeilen wie bei den übrigen Melderquellen", P["rows"][0] == ["MG", "Melder-Nr.", "Meldertyp", "Text", "Primärleitung", "Melderalter"])
    R = sorted(P["rows"][1:], key=lambda r: (int(r[0]), int(r[1])))
    pruefe("6 Melderzeilen (5 Melder + 1 Handmelder)", len(R) == 6, R)
    erwartet = [["1", "1", "ORM", "Testhaus EG Flur", "1", ""], ["1", "2", "O/T", "Testhaus EG Flur", "1", ""],
                ["2", "1", "T", "Testhaus OG Büros", "1", ""], ["2", "2", "ORM", "Testhaus OG Büros", "2", ""],
                ["2", "3", "ORM", "Testhaus OG Büros", "2", ""], ["3", "1", "DKM", "Testhaus Handmelder", "1", ""]]
    pruefe("MG/Nr./Typ/Gruppentext/Ring je Zeile", R == erwartet, R)
    pruefe("einz = True", P.get("einz") is True)
    pruefe("skip und mg vorhanden", isinstance(P["skip"], list) and isinstance(P["mg"], dict))


def test_teilnehmer():
    P = I.inspire_zip(B.erzeuge())
    T = P["teilnehmer"]
    pruefe("9 Teilnehmer auf den Ringen", sum(t["ring"] != "" for t in T) == 9, len(T))
    ue = [t for t in T if t.get("typ") == "fare_fre_module"]   # 29.12.2026: Übertragungen und Schlüsseldepot als Steuerungen
    pruefe("FARE, FRE und Schlüsseldepot als Steuerungen", [(t["zweck"], t["ort"], t["rolle"]) for t in ue] == [("FARE", "ÜE: Brand", "steuerung"), ("FRE", "ÜE: Störung", "steuerung"), ("KEYSAFE", "Feuerwehr-Schlüsseldepot", "steuerung")], ue)
    st = [t for t in T if t["rolle"] in ("signalgeber", "steuerung") and t["ring"]]
    pruefe("3 Teilnehmer mit Rolle signalgeber/steuerung", len(st) == 3, [(t["rolle"], t["adresse"]) for t in st])
    pruefe("2 Signalgeber", sum(t["rolle"] == "signalgeber" for t in st) == 2)
    kl = [t for t in st if t["rolle"] == "steuerung"]
    pruefe("Klappenausgang mit Zweck DAMPER_OUTPUT", len(kl) == 1 and kl[0].get("zweck") == "DAMPER_OUTPUT" and kl[0]["sg"] == {"ueberw": "Nein"}, kl)
    pruefe("Klappenausgang: Ring 2, Modul 91, Kanal 1, Ort", kl and (kl[0]["ring"], kl[0]["adresse"], kl[0].get("kanal"), kl[0]["ort"]) == ("2", "M91", 1, "Klappe Lüftung OG"), kl)
    pruefe("alle topologieSicher False", all(t["topologieSicher"] is False for t in T))
    pruefe("Zentrale aus der Panel-ID", all(t["zentrale"] == "1" for t in T))
    m = [t for t in T if t["rolle"] == "melder"]
    pruefe("6 Melder-Teilnehmer mit MG und Nr.", len(m) == 6 and all("mg" in t and "nr" in t for t in m))
    s = next(t for t in T if t["adresse"] == "S2" and t["ring"] == "1")
    pruefe("Melder-Teilnehmer: Typ = Gerätemodell, Ort aus labels.xml", (s["typ"], s["ort"], s["mg"], s["nr"]) == ("NFXI-SMT2", "Raum 0.02", 1, 2), s)
    hm = next(t for t in T if t["adresse"] == "M1")
    pruefe("Handmelder ist Rolle melder", hm["rolle"] == "melder" and hm["mg"] == 3, hm)
    sg = [t for t in st if t["rolle"] == "signalgeber"]
    pruefe("Signalgeber ohne MG (Alarmzone getrennt als zone)", all("mg" not in t and t.get("zone") == "Alarmzone 201" for t in sg), sg)
    r1 = [t for t in T if t["ring"] == "1"]
    pruefe("pos je Ring fortlaufend ab 1", [t["pos"] for t in r1] == list(range(1, len(r1) + 1)), [t["pos"] for t in r1])
    pruefe("Schlüssel zentrale|ring|adresse eindeutig", len({(t["zentrale"], t["ring"], t["adresse"]) for t in T}) == len(T))


def test_geraete_akkus():
    P = I.inspire_zip(B.erzeuge())
    G = P["geraete"]
    ua = sorted(g.get("unterart", "") for g in G if g["kat"] == "fwp")
    pruefe("Geräte fwp: ÜE, FSD, FAT, FBF", ua == sorted(["ÜE", "FSD", "FAT", "FBF"]), G)
    ue = next((g for g in G if g.get("unterart") == "ÜE"), {})
    pruefe("ÜE mit Bezeichnung 'Ansteuerung ÜE (FARE/FRE)'", ue.get("bez") == "Ansteuerung ÜE (FARE/FRE)", ue)
    pruefe("Netzteil", sum(g["kat"] == "netzteil" for g in G) == 1, G)
    pruefe("alle Geräte mit kat, unterart, bez, typ", all({"kat", "unterart", "bez", "typ"} <= set(g) for g in G))
    pruefe("akkus[0].typ == 'NP38-12'", P["akkus"] and P["akkus"][0]["typ"] == "NP38-12", P["akkus"])


def test_ohne_labels():
    P = I.melderquelle(B.erzeuge(mit_labels=False), "x.zip")
    pruefe("ohne labels.xml: kein Fehler, 6 Zeilen", P and len(P["rows"]) == 7)
    pruefe("ohne labels.xml: Hinweis auf fehlende Gruppentexte", any("labels.xml" in h for h in P["hin"]), P["hin"])
    pruefe("ohne labels.xml: Text leer", all(r[3] == "" for r in P["rows"][1:]))


def test_eingabemodul():
    P = I.inspire_zip(B.erzeuge(mit_io=True))
    T = P["teilnehmer"]
    e = [t for t in T if t["rolle"] == "eingang"]
    pruefe("Eingangskanal des E/A-Moduls → Rolle eingang", len(e) == 1 and e[0]["ort"] == "Sabotage Testdepot" and e[0].get("kanal") == 4, e)
    s = [t for t in T if t["rolle"] == "steuerung" and t["ring"] == "" and t["typ"] != "fare_fre_module"]
    pruefe("Steuerausgang des E/A-Moduls → Rolle steuerung ohne Ring", len(s) == 1 and s[0]["adresse"] == "Steckplatz 6.1", s)
    pruefe("Melderzeilen unverändert (6)", len(P["rows"]) == 7)


def test_fehler():
    for name, b, wort in [("kaputtes Zip", b"PK\x03\x04" + b"\x00" * 40, "Zip"),
                          ("Zip ohne configuration.xml", _zip({"a.txt": "x"}), "configuration.xml"),
                          ("configuration.xml fehlerhaft", _zip({"configuration.xml": "<configuration><site>"}), "configuration.xml")]:
        try:
            I.melderquelle(b, "x.zip")
            pruefe(name + " → ImportFehler", False, "kein Fehler")
        except I.ImportFehler as e:
            pruefe(name + " → ImportFehler mit verständlichem Text", wort in str(e), str(e))
        except Exception as e:
            pruefe(name + " → ImportFehler", False, repr(e))
    # unvollständige Elemente: kein Absturz, Hinweise
    c = B.configuration().replace("<number_in_zone>3</number_in_zone>", "").replace('<type_code>CLIP-HEAT</type_code>', '<type_code>CLIP-XYZ</type_code>')
    P = I.inspire_zip(_zip({"configuration.xml": c}))
    pruefe("fehlende Nr. → skip statt Absturz", any("nummer" in s["t"] for s in P["skip"]), P["skip"])
    pruefe("unbekannter Typ bleibt als Rohtext", any(r[2] == "CLIP-XYZ" for r in P["rows"][1:]), P["rows"])


def test_zu_gross():
    """Schutz vor Zip-Bomben: entpackte Größe je Datei und in Summe begrenzt (INSPIRE_MAX), sonst ImportFehler."""
    alt = I.INSPIRE_MAX
    try:
        I.INSPIRE_MAX = 2000   # configuration.xml des Beispiels ist größer
        try:
            I.melderquelle(B.erzeuge(), "x.zip")
            pruefe("zu große configuration.xml → ImportFehler", False, "kein Fehler")
        except I.ImportFehler as e:
            pruefe("zu große configuration.xml → ImportFehler „zu groß“", "zu groß" in str(e), str(e))
        cfg = len(B.configuration().encode("utf-8"))
        I.INSPIRE_MAX = cfg + 100   # configuration.xml passt, zusammen mit labels.xml nicht mehr
        try:
            I.melderquelle(B.erzeuge(), "x.zip")
            pruefe("Summe der gelesenen Dateien zu groß → ImportFehler", False, "kein Fehler")
        except I.ImportFehler as e:
            pruefe("Summe der gelesenen Dateien zu groß → ImportFehler „zu groß“", "zu groß" in str(e), str(e))
    finally:
        I.INSPIRE_MAX = alt
    pruefe("Grenze 100 MB", I.INSPIRE_MAX == 100 * 1024 * 1024)
    pruefe("Beispiel mit normaler Grenze gelesen", I.melderquelle(B.erzeuge(), "x.zip") is not None)


# ---------------------------------------------------------------- Notifier NF (Task E2): Steuerungen, Signalgeber, Eingänge als Teilnehmer
class FakeMdb:
    """Ersatz für mdb.Mdb: tabellen()/zeilen() mit erfundenen Zeilen."""
    def __init__(self, T):
        self.T = T

    def tabellen(self):
        return list(self.T)

    def zeilen(self, n):
        return self.T[n]


def _dev(i, mg, nr, typ, text=""):
    return {"DeviceID": i, "NetworkZoneNum": mg, "ZoneRefNum": nr, "PhysicalDevType": typ, "Description": text}


def _nf_mdb():
    return FakeMdb({
        "tblDevices": [
            _dev(1, 1, 1, "MULTI", "EG Flur"), _dev(2, 1, 2, "THERMO", "EG Flur"), _dev(3, 2, 1, "DKM", "Handmelder EG"),
            _dev(10, 120, 1, "Steuer", "Klappe Lüftung OG"),
            _dev(20, 101, 1, "AKUSTIK", "steu. 101 SIR. 1. OG Raum 7"), _dev(21, 102, 1, "AKUSTIK", "steu. 102 SIR. 1. OG Raum 8"),
            _dev(22, 103, 3, "AKUSTIK", "steu. 103 SIR. 2. OG Raum 9"),
            _dev(30, 98, 1, "ÜBW", "Überwachung Sprühwasser Halle 2"),
            _dev(40, None, None, "Steuer", "ohne Nummern"),
        ],
        "tblZoneReference": [{"NetworkZoneID": 1, "Description": "Testhaus EG Flur"}],
    })


def test_nf_mdb():
    alt = I.mdb.Mdb
    I.mdb.Mdb = lambda b: _nf_mdb()
    try:
        P = I.notifier_mdb(b"x")
    finally:
        I.mdb.Mdb = alt
    pruefe("NF-mdb: Melderzeilen unverändert (3)", [r[:3] for r in P["rows"][1:]] == [["1", "1", "O/T"], ["1", "2", "T"], ["2", "1", "DKM"]], P["rows"])
    T = P.get("teilnehmer", [])
    pruefe("NF-mdb: 6 Teilnehmer (1 Steuerung, 3 Signalgeber, 1 Eingang, 1 ohne Nummern)", len(T) == 6, T)
    st = [t for t in T if t["rolle"] == "steuerung" and t.get("mg") == 120]
    pruefe("NF-mdb: Steuer = Rolle steuerung mit MG 120, Text, Typ", len(st) == 1 and (st[0]["typ"], st[0]["ort"], st[0]["nr"]) == ("Steuer", "Klappe Lüftung OG", 1), st)
    sg = sorted((t["mg"], t["nr"], t["ort"]) for t in T if t["rolle"] == "signalgeber")
    pruefe("NF-mdb: AKUSTIK = signalgeber MG 101–103 mit Text", sg == [(101, 1, "steu. 101 SIR. 1. OG Raum 7"), (102, 1, "steu. 102 SIR. 1. OG Raum 8"), (103, 3, "steu. 103 SIR. 2. OG Raum 9")], sg)
    ei = [t for t in T if t["rolle"] == "eingang"]
    pruefe("NF-mdb: ÜBW = eingang MG 98", len(ei) == 1 and ei[0]["mg"] == 98 and ei[0]["typ"] == "ÜBW", ei)
    pruefe("NF-mdb: ohne Nummern als Teilnehmer ohne mg/nr", any(t["ort"] == "ohne Nummern" and "mg" not in t and "nr" not in t for t in T), T)
    pruefe("NF-mdb: Teilnehmer-Form wie Inspire", all(t["topologieSicher"] is False and {"zentrale", "ring", "pos", "adresse"} <= set(t) for t in T), T)
    pruefe("NF-mdb: Schlüssel zentrale|ring|adresse eindeutig, pos fortlaufend", len({(t["zentrale"], t["ring"], t["adresse"]) for t in T}) == len(T) and sorted(t["pos"] for t in T) == list(range(1, 7)), T)
    pruefe("NF-mdb: kein Hinweis „kein Melder“ für diese Arten", not P["skip"], P["skip"])
    pruefe("NF-mdb: Teilnehmer-Hinweis", any("Teilnehmer" in h for h in P["hin"]), P["hin"])


def test_nf_mdb_andere_arten():
    alt = I.mdb.Mdb
    I.mdb.Mdb = lambda b: FakeMdb({"tblDevices": [_dev(1, 1, 1, "MULTI", "a"), _dev(2, 5, 1, "ISOLATOR", "iso")]})
    try:
        P = I.notifier_mdb(b"x")
    finally:
        I.mdb.Mdb = alt
    pruefe("NF-mdb: andere Nicht-Melder behalten den Hinweis „kein Melder“", [s["t"] for s in P["skip"]] == ["kein Melder (ISOLATOR)"], P["skip"])
    pruefe("NF-mdb: ohne Steuerungen leere Teilnehmerliste, kein Absturz", P.get("teilnehmer") == [], P.get("teilnehmer"))


def test_nf_export():
    kopf = "Adresse:\tElementtyp:\tOrtsbezeichnung:\tGruppennummer:\tMeldernummer:\tGruppentext:"
    z = [kopf,
         "Ring 1/ Melder Adr: 1\tMULTI\tFlur\t1\t1\tTesthaus EG",
         "Ring 1/ Modul Adr.: 5\tSteuer\tKlappe OG\t120\t1\tSteuergruppe",
         "Ring 2/ Modul Adr.: 7\tAKUSTIK\tsteu. 101 SIR. 1. OG Raum 7\t101\t1\tSirenen",
         "Ring 2/ Modul Adr.:  8\tÜBW\tSprühwasser Halle 2\t98\t1\tÜberwachung",
         "Ring 2/ Modul Adr.: 10\tRELAIS\tAufzug\t121\t1\tSteuergruppe",
         "Ring 2/ Modul Adr.: 9\tISOLATOR\tiso\t5\t1\tx"]
    P = I.notifier_export("\n".join(z))
    pruefe("NF-Export: 1 Melderzeile", len(P["rows"]) == 2 and P["rows"][1][:3] == ["1", "1", "O/T"], P["rows"])
    T = P.get("teilnehmer", [])
    pruefe("NF-Export: Rollen steuerung/signalgeber/eingang", sorted(t["rolle"] for t in T) == ["eingang", "signalgeber", "steuerung", "steuerung"], T)
    sg = next((t for t in T if t["rolle"] == "signalgeber"), {})
    pruefe("NF-Export: Signalgeber Ring 2, Adresse M7, MG 101, Ort", (sg.get("ring"), sg.get("adresse"), sg.get("mg"), sg.get("nr"), sg.get("ort")) == ("2", "M7", 101, 1, "steu. 101 SIR. 1. OG Raum 7"), sg)
    pruefe("NF-Export: Hinweis nur noch für ISOLATOR", [s["t"] for s in P["skip"]] == ["kein Melder (ISOLATOR)"], P["skip"])
    pruefe("NF-Export: pos je Ring ab 1", [(t["ring"], t["pos"]) for t in T] == [("1", 1), ("2", 1), ("2", 2), ("2", 3)], T)


def test_meldung_mit_wiki():
    """P3.2: nicht erkannte Dateien – die Meldung des Servers verweist auf die Anleitung im Wiki"""
    for name, f in [("ereignislog", I.ereignislog), ("melderquelle", I.melderquelle)]:
        try:
            f(b"xyz", "x.txt")
            pruefe(name + "(b'xyz') → ImportFehler", False, "kein Fehler")
        except I.ImportFehler as e:
            pruefe(name + "(b'xyz') → ImportFehler mit „Anleitung: Wiki“", "Anleitung: Wiki › Anlagendaten importieren" in str(e), str(e))
        except Exception as e:
            pruefe(name + "(b'xyz') → ImportFehler", False, repr(e))


def _zip(dateien):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for n, t in dateien.items():
            z.writestr(n, t)
    return b.getvalue()


def test_nf_zentrale():
    """Import & Zentrale (20.12.2026): Zentrale aus tblPanelHeader.Signature, Ringmodule aus tblLoopSettings, Repeater als Tableau"""
    db = _nf_mdb()
    db.T["tblPanelHeader"] = [{"PanelID": 1, "Signature": "ID2000VM7.11", "Description": "Testkunde"}]
    db.T["tblLoopSettings"] = [{"PanelID": 1, "NumberOfLoops": 4}]
    db.T["tblRepeaters"] = [{"RepeaterID": 2, "AssociatedPanelID": 2, "Description": "Repeater 2"}]
    alt = I.mdb.Mdb
    I.mdb.Mdb = lambda b: db
    try:
        P = I.notifier_mdb(b"x")
    finally:
        I.mdb.Mdb = alt
    pruefe("NF-mdb: Zentrale ID2000 mit SW 7.11", P.get("zentralen") == [{"nr": "1", "marke": "Notifier", "typ": "ID2000", "bez": "Testkunde", "sn": "", "sw": "7.11"}], P.get("zentralen"))
    B = P.get("baugruppen", [])
    pruefe("NF-mdb: vier Ringmodule", [b["typ"] for b in B] == ["Ringmodul"] * 4 and [b["steckplatz"] for b in B] == ["Ring 1", "Ring 2", "Ring 3", "Ring 4"] and all(b["znr"] == "1" for b in B), B)
    pruefe("NF-mdb: Repeater als Tableau", any(g["kat"] == "fwp" and g["unterart"] == "FAT" and g["bez"] == "Repeater 2" for g in P.get("geraete", [])), P.get("geraete"))


def test_inspire_zentrale():
    """Import & Zentrale (20.12.2026): systemconfig.xml → Zentrale und Steckplätze"""
    xml = b"""<configuration xmlns="Fusion/ConfigurationSchemas/Fire_Panel"><site xmlns=""><network id="1"><panel_config domain_id="1"><id>1</id><type>NOTIFIER INSPIRE</type>
      <modules><sub_module id="1"><type>MAINCPU</type><serial_number>00</serial_number></sub_module><sub_module id="2"><type>NOTIFIER_EMEA_FIELDBUS_LOOP</type><serial_number>00</serial_number></sub_module>
      <sub_module id="3"><type>NOTIFIER_EMEA_FIELDBUS_LOOP</type><serial_number>A17</serial_number></sub_module><sub_module id="4"><type>CHARGER</type></sub_module><sub_module id="5"><type>FAT_FBF</type></sub_module></modules>
      </panel_config></network></site><system_configuration><panel_type>compact</panel_type><site_name>Testobjekt</site_name></system_configuration></configuration>"""
    Z, B = I.inspire_zentrale(xml)
    pruefe("Inspire: compact = E10", Z == [{"nr": "1", "marke": "Notifier", "typ": "INSPIRE E10", "bez": "Testobjekt", "sn": ""}], Z)
    pruefe("Inspire: Steckplätze als Baugruppen", [(b["typ"], b["steckplatz"], b["sn"]) for b in B] == [("MAINCPU", "1", ""), ("Ringmodul INSPIRE", "2", ""), ("Ringmodul INSPIRE", "3", "A17"), ("Lademodul INSPIRE", "4", "")], B)
    pruefe("Inspire: FAT_FBF ist keine Baugruppe (steht als Gerät)", not any(b["typ"] == "FAT_FBF" for b in B), B)
    pruefe("Inspire: ohne systemconfig", I.inspire_zentrale(b"") == ([], []))


if __name__ == "__main__":
    for f in [test_beispieldatei_aktuell, test_melderzeilen, test_teilnehmer, test_geraete_akkus, test_ohne_labels, test_eingabemodul, test_fehler, test_zu_gross, test_nf_mdb, test_nf_mdb_andere_arten, test_nf_export, test_meldung_mit_wiki, test_nf_zentrale, test_inspire_zentrale]:
        try:
            f()
        except Exception as e:
            import traceback; traceback.print_exc()
            pruefe(f.__name__ + " ohne Ausnahme", False, repr(e))
    print(f"\n{len(fehler)} Fehler" if fehler else "\nalle Tests grün")
    sys.exit(1 if fehler else 0)
