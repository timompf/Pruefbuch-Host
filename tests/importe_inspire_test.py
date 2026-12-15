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
    pruefe("9 Teilnehmer auf den Ringen", len(T) == 9, len(T))
    st = [t for t in T if t["rolle"] in ("signalgeber", "steuerung")]
    pruefe("3 Teilnehmer mit Rolle signalgeber/steuerung", len(st) == 3, [(t["rolle"], t["adresse"]) for t in st])
    pruefe("2 Signalgeber", sum(t["rolle"] == "signalgeber" for t in st) == 2)
    kl = [t for t in st if t["rolle"] == "steuerung"]
    pruefe("Klappenausgang mit Zweck DAMPER_OUTPUT", len(kl) == 1 and kl[0].get("zweck") == "DAMPER_OUTPUT", kl)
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
    s = [t for t in T if t["rolle"] == "steuerung" and t["ring"] == ""]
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


def _zip(dateien):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for n, t in dateien.items():
            z.writestr(n, t)
    return b.getvalue()


if __name__ == "__main__":
    for f in [test_beispieldatei_aktuell, test_melderzeilen, test_teilnehmer, test_geraete_akkus, test_ohne_labels, test_eingabemodul, test_fehler, test_zu_gross]:
        try:
            f()
        except Exception as e:
            import traceback; traceback.print_exc()
            pruefe(f.__name__ + " ohne Ausnahme", False, repr(e))
    print(f"\n{len(fehler)} Fehler" if fehler else "\nalle Tests grün")
    sys.exit(1 if fehler else 0)
