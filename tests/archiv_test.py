"""Regeln des Archivs (lib/archiv.py), Export (lib/archivexport.py) und verschlüsseltes ZIP (lib/zipkennwort.py). Alle Daten erfunden. Aufruf: python tests/archiv_test.py"""
import datetime, io, json, os, sys, tempfile, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import archiv as AR

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


T = datetime.date.fromisoformat
K = AR.klasse
pruefe([K("pruefung", {"status": "abgeschlossen"}), K("pruefung", {"status": "laufend"}), K("mangel", {}), K("dokument", {"fertig": "2026-01-02"}), K("dokument", {})] == ["protokoll", "andere", "protokoll", "protokoll", "andere"], "Protokolle und Prüfnachweise")
pruefe([K("buchung", {}), K("lieferschein", {}), K("datei", {"kat": "Lieferschein"}), K("auftrag", {}), K("mail", {}), K("datei", {"kat": "Vertrag"})] == ["beleg"] * 3 + ["auftrag"] * 3, "Belege, Aufträge und Schriftverkehr")
pruefe([K("datei", {"kat": "Foto"}), K("termin", {}), K("kunde", {}), K("datei", {"kat": "Protokoll"})] == ["andere", "andere", "andere", "protokoll"], "Fotos und alles andere")
v = AR.vorgang_tag({"datum": "2019-03-04", "frist": "2027-01-01", "titel": "x", "zeit": "2019-05-06T10:00:00"}, "2020-01-02T08:00:00")
pruefe(v == T("2019-05-06") and AR.vorgang_tag({"titel": "x", "datum": "2019-13-40"}, "2020-01-02") == T("2020-01-02"), "Tag des Vorgangs: spätestes Datum, nie nach dem Löschtag", v)
F = AR.frist
pruefe([F(k) for k in AR.KLASSEN] == ["10j", "8j", "6j", "1j"], "Vorgaben 10, 8, 6 Jahre, 1 Jahr")
pruefe([F("beleg", {"archivBeleg": "1j"}), F("beleg", {"archivBeleg": "10j"}), F("andere", {"archivAndere": 5}), F("protokoll", {}, 12), F("protokoll", {"archivProtokoll": "15j"}, 12)] == ["8j", "10j", "1j", "12j", "15j"], "kürzer als vorgeschrieben geht nicht")
B = AR.bis
pruefe(B("beleg", "2018-01-02", "2026-12-30", "8j") == T("2026-12-31") and B("auftrag", T("2019-12-31"), "2020-05-05", "6j") == T("2025-12-31"), "gesetzliche Fristen enden am Jahresende")
pruefe(B("andere", "2010-01-01", "2024-02-29T10:00:00", "1j") == T("2025-02-28") and B("andere", None, "2026-01-01", "90t") == T("2026-04-01"), "alles andere zählt ab dem Löschtag")
z = lambda i, art, b, v=(), s="": {"k": i, "id": i, "art": art, "bis": T(b), "sperre": s, "verweise": set(v)}
H = T("2027-01-01")
L = [z("k1", "kunde", "2026-01-01", ["k1"]), z("o1", "objekt", "2026-01-01", ["k1"]), z("a1", "anlage", "2026-01-01", ["o1", "k1"]), z("t1", "termin", "2026-01-01", ["a1"])]
pruefe(AR.faellige(L, set(), H) == {"k1", "o1", "a1", "t1"}, "alles abgelaufen: alles fällig")
pruefe(AR.faellige(L + [z("b1", "buchung", "2027-01-01", ["a1"])], set(), H) == {"t1"}, "ein Beleg hält Anlage, Objekt und Kunde", AR.faellige(L + [z("b1", "buchung", "2027-01-01", ["a1"])], set(), H))
pruefe(AR.faellige(L, {"o1"}, H) == {"a1", "t1"}, "Lebendes hält Objekt und Kunde")
pruefe(AR.faellige(L[:3] + [z("t1", "termin", "2026-01-01", ["a1"], "Streitfall")], set(), H) == set(), "Löschsperre hält auch den Zusammenhang")
pruefe(AR.verweise({"kr_k1": {"kunde": "k1", "rolle": "Betreiber"}, "kr_k2": None, "anlagen": ["a1", 3], "kunde": "k3"}, "a9") == {"k1", "a1", "k3", "a9"}, "Verweise")

import archivexport as AX, zipkennwort as ZK
with tempfile.TemporaryDirectory() as o:
    q = os.path.join(o, "foto"); open(q, "wb").write(b"Bild" * 500000)
    E = [{"typ": "satz", "id": "t1", "art": "termin", "klasse": "andere", "titel": "=HYPERLINK(1)", "kunde": "Muster <b>GmbH</b>", "objekt": "Halle", "geloescht": "2026-01-01T10:00:00", "von": "Tom Tech", "bis": "2027-01-01", "d": {"titel": "x"}},
         {"typ": "datei", "id": "f1", "art": "datei", "klasse": "andere", "titel": "../böse/Foto 1.jpg", "kunde": "", "objekt": "", "geloescht": "2026-01-01T10:00:00", "von": "", "bis": "2027-01-01", "d": {"name": "x"}, "pfad": q},
         {"typ": "datei", "id": "f2", "art": "datei", "klasse": "andere", "titel": "weg.pdf", "kunde": "", "objekt": "", "geloescht": "", "von": "", "bis": "", "d": {}, "pfad": os.path.join(o, "fehlt")}]
    p = os.path.join(o, "a.zip"); AX.schreiben(p, E, "2026-12-30T10:00:00", "Ada Admin", "Ganzes Archiv")
    with zipfile.ZipFile(p) as zf:
        N = zf.namelist(); D = [n for n in N if n.startswith("dateien/")]
        pruefe(set(N) - set(D) == {"uebersicht.html", "eintraege.csv", "daten.json"} and len(D) == 1 and ".." not in D[0] and "/" not in D[0][8:] and D[0].endswith("Foto 1.jpg"), "Inhalt des ZIP, sichere Dateinamen", N)
        h, c, j = zf.read("uebersicht.html").decode(), zf.read("eintraege.csv").decode("utf-8-sig"), json.loads(zf.read("daten.json"))
        pruefe("&lt;b&gt;GmbH" in h and "<b>GmbH" not in h and "<script" not in h and "fehlt" in h, "Übersicht: Inhalte maskiert, fehlende Datei genannt")
        pruefe("'=HYPERLINK" in c and "Tom Tech" in c, "CSV: keine Formeln", c)
        pruefe([e["id"] for e in j["eintraege"]] == ["t1", "f1", "f2"] and "pfad" not in j["eintraege"][1] and zf.read(D[0]) == open(q, "rb").read(), "JSON und Datei im Original")
    g = os.path.join(o, "g.zip"); ZK.verschluesseln(p, g, "geheim-äöü-123", "Archiv.zip")
    with zipfile.ZipFile(g) as zf:
        i = zf.infolist()[0]; pruefe(zf.namelist() == ["Archiv.zip"] and i.flag_bits & 1 and i.compress_type == 99, "verschlüsselt: nur ein neutraler Name sichtbar")
    pruefe(ZK.entschluesseln(g, "geheim-äöü-123") == open(p, "rb").read(), "mit Kennwort lesbar")
    try:
        ZK.entschluesseln(g, "falsch"); pruefe(False, "falsches Kennwort")
    except ValueError:
        pruefe(True, "falsches Kennwort abgelehnt")
    try:
        import pyzipper
        with pyzipper.AESZipFile(g) as zf:
            zf.setpassword("geheim-äöü-123".encode()); pruefe(zf.read("Archiv.zip") == open(p, "rb").read(), "fremdes Programm (pyzipper) liest es")
    except ImportError:
        pass
print("Archiv (Regeln, Export): %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
