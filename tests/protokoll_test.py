"""Regeln des Serverprotokolls (lib/protokoll.py) ohne Server. Aufruf: python tests/protokoll_test.py"""
import datetime, os, sqlite3, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import protokoll as PR

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


# ---- Bereich aus dem Text (alte Einträge, Aufrufe anderer Stellen)
SOLL = {"Anmeldung": "anmeldung", "Anmeldung am Gerät bestätigt": "anmeldung", "Kopplungscode ungültig": "anmeldung", "Gerätedaten geöffnet (Schlüssel vom Server)": "anmeldung",
        "Abmeldung durch den Server": "anmeldung", "Gerät abgemeldet": "geraete", "Gerät gekoppelt": "geraete", "Kopplungsanfrage freigegeben": "geraete", "Fernlöschung angeordnet": "geraete",
        "Eigenes Gerät gesperrt": "geraete", "Gerät gelöscht (Fernlöschung ausgeführt)": "geraete", "Bluetooth-Abgleich eingeschaltet": "geraete", "Umbinden angeordnet": "geraete",
        "Benutzer angelegt": "konten", "Passwort geändert": "konten", "Registrierung beantragt": "konten", "Einrichtung": "konten", "Vorgaben der Rolle geändert": "konten",
        "Datei gelöscht": "import", "Klärungsfall": "import", "Servicebuch-Export übernommen": "import", "Abgleichsdatei eingelesen": "import", "Endgültig gelöscht": "import",
        "Aus dem Papierkorb geholt": "import", "Datei wiederhergestellt": "import", "Löschsperre gesetzt": "import", "Löschung bestätigt": "import", "Archiv exportiert": "import", "Sicherung": "server", "Export": "server",
        "Mail gesendet": "server", "Update-Suche eingeschaltet": "server", "Updates: nur melden": "server", "Wiederherstellung erkannt": "server", "Einstellung geändert: Vorgaben": "einstellungen"}
falsch = {a: PR.bereich_von(a) for a, b in SOLL.items() if PR.bereich_von(a) != b}
pruefe(not falsch, "Bereich aus dem Text", falsch)

# ---- Unterschiede
u = PR.unterschied({"a": 14, "b": True, "c": "x", "l": ["a", "b"]}, {"a": 30, "b": False, "c": "x", "l": ["b", "c"]}, {"a": "Frist"})
pruefe(["Frist", "14", "30"] in u and ["b", "ja", "nein"] in u and ["l", "", "dazu: c · weg: a"] in u and len(u) == 3, "Unterschiede: Zahl, ja/nein, Liste; Gleiches fehlt", u)
u = PR.unterschied({"l": list(range(40))}, {"l": list(range(20, 100))}, {})
pruefe(u == [["l", "", "60 dazu, 20 weg"]], "lange Liste: nur Anzahl", u)
u = PR.unterschied({"l": [{"n": 1}, {"n": 2}]}, {"l": [{"n": 1}, {"n": 3}]})
pruefe(u == [["l", "", "1 dazu, 1 weg"]], "Liste mit Unterlisten: nur Anzahl", u)
u = PR.unterschied({"l": ["a", "b"]}, {"l": ["b", "a"]})
pruefe(u == [["l", "", "Reihenfolge geändert"]], "Liste nur umsortiert", u)
pruefe(PR.unterschied({}, {"x": {"a": 1}}) == [["x", "", "geändert"]] and PR.unterschied({"x": None}, {}) == [] and PR.unterschied({"x": "alt"}, {"x": None}) == [["x", "alt", "leer"]], "Objekt, leer, entfernt")
pruefe(len(PR.unterschied({}, {"x": "y" * 5000})[0][2]) <= 200, "langer Text gekürzt")

# ---- Tabelle einer älteren Version
d = sqlite3.connect(":memory:", isolation_level=None); d.row_factory = sqlite3.Row
d.execute("CREATE TABLE verlauf(id INTEGER PRIMARY KEY, zeit TEXT, wer TEXT, aktion TEXT, ziel TEXT)")
d.execute("INSERT INTO verlauf(zeit,wer,aktion,ziel) VALUES('2026-12-01T10:00:00','Ada','Benutzer angelegt','Tom'),('2026-12-02T10:00:00','Tom','Anmeldung','PC')")
PR.spalten(d); PR.spalten(d)
pruefe([r["bereich"] for r in d.execute("SELECT bereich FROM verlauf ORDER BY id")] == ["konten", "anmeldung"], "alte Einträge bekommen ihren Bereich")

# ---- Fehlversuche zusammengefasst
F = PR.Fehlversuche()
t0 = datetime.datetime(2026, 12, 30, 8, 0, 0)
z = lambda s: (t0 + datetime.timedelta(seconds=s)).isoformat(timespec="seconds")
for i in range(7):
    F.melden(d, z(i * 10), "Tom", "192.0.2.1", "Konto Tom Tech")
F.melden(d, z(5), "TOM", "192.0.2.2", "Konto Tom Tech")
r = d.execute("SELECT * FROM verlauf WHERE aktion LIKE 'Anmeldung fehlgeschlagen%' ORDER BY id").fetchall()
pruefe(len(r) == 2 and r[0]["anzahl"] == 7 and r[0]["bis"] == z(60) and r[0]["adresse"] == "192.0.2.1" and r[0]["wer"] == "Tom" and r[1]["anzahl"] == 1, "je Name und Adresse ein Eintrag mit Anzahl", [dict(x) for x in r])
F.melden(d, z(700), "tom", "192.0.2.1", "")
pruefe(d.execute("SELECT COUNT(*) FROM verlauf WHERE aktion LIKE 'Anmeldung fehlgeschlagen%'").fetchone()[0] == 3, "nach 10 Minuten ein neuer Eintrag")
vor = d.execute("SELECT COUNT(*) FROM verlauf").fetchone()[0]
for i in range(3000):
    F.melden(d, z(800), "name%d" % i, "192.0.2.9", "")
neu = d.execute("SELECT COUNT(*) FROM verlauf").fetchone()[0] - vor
pruefe(neu <= 21, "viele Namen einer Adresse: höchstens 20 Einträge und ein Sammeleintrag", neu)
r = d.execute("SELECT * FROM verlauf WHERE wer='verschiedene Namen'").fetchone()
pruefe(r and r["anzahl"] == 2980, "Sammeleintrag zählt weiter", dict(r) if r else None)
vor = d.execute("SELECT COUNT(*) FROM verlauf").fetchone()[0]
for i in range(3000):
    F.melden(d, z(810), "x", "10.0.%d.%d" % (i // 250, i % 250), "")
pruefe(d.execute("SELECT COUNT(*) FROM verlauf").fetchone()[0] - vor <= 201, "viele Adressen: begrenzt")
# zurückgerollt: der gemerkte Eintrag fehlt – der nächste Versuch legt neu an
d.execute("DELETE FROM verlauf WHERE wer='tom'"); F.melden(d, z(705), "tom", "192.0.2.1", "")
pruefe(d.execute("SELECT COUNT(*) FROM verlauf WHERE wer='tom'").fetchone()[0] == 1, "fehlender Eintrag wird neu angelegt")

# ---- Suchen
d.execute("DELETE FROM verlauf")
PR.schreiben(d, z(0), "Ada Admin", "Rolle geändert", "Theo Übel", aend=[["Rolle", "Techniker", "Projektleiter"]], bereich="konten")
for i in range(150):
    PR.schreiben(d, z(i), "Server", "Sicherung", "datei%d" % i)
PR.schreiben(d, z(0), "=cmd|'x'!A0", "Anmeldung fehlgeschlagen", "", adresse="192.0.2.1")
s = PR.suchen(d, {}, 100)
pruefe(s["gesamt"] == 152 and len(s["eintraege"]) == 100 and s["eintraege"][0]["aktion"].startswith("Anmeldung"), "neueste zuerst, 100 Einträge, Gesamtzahl", s["gesamt"])
pruefe(s["personen"] == ["Ada Admin", "Server"], "Personen ohne eingetippte Namen", s["personen"])
pruefe(PR.suchen(d, {"bereich": "konten"}, 100)["eintraege"][0]["aend"] == [["Rolle", "Techniker", "Projektleiter"]], "Bereich, Änderungen als Liste")
pruefe(PR.suchen(d, {"suche": "übel"}, 100)["gesamt"] == 1 and PR.suchen(d, {"suche": "projektLEITER"}, 100)["gesamt"] == 1, "Suche: Umlaute, vorher/nachher")
pruefe(PR.suchen(d, {"suche": "100%"}, 100)["gesamt"] == 0 and PR.suchen(d, {"suche": "_"}, 100)["gesamt"] == 0, "Suche nimmt % und _ wörtlich")
pruefe(PR.suchen(d, {"person": "Ada Admin"}, 100)["gesamt"] == 1 and PR.suchen(d, {"von": "2026-12-31"}, 100)["gesamt"] == 0 and PR.suchen(d, {"bis": "2026-12-30"}, 100)["gesamt"] == 152, "Person, von, bis (Tag eingeschlossen)")

# ---- 0 ist ein Wert, nicht leer
pruefe([[PR._rein(x, 200) for x in z_] for z_ in PR.unterschied({"a": 0, "b": 30}, {"a": 30, "b": 0})] == [["a", "0", "30"], ["b", "30", "0"]], "0 steht als 0 im Protokoll", PR.unterschied({"a": 0, "b": 30}, {"a": 30, "b": 0}))
# ---- bestehende Konten bleiben einzeln sichtbar, auch bei sehr vielen Namen
d2 = sqlite3.connect(":memory:"); d2.row_factory = sqlite3.Row
d2.execute("CREATE TABLE verlauf(id INTEGER PRIMARY KEY AUTOINCREMENT, zeit TEXT, wer TEXT, aktion TEXT, ziel TEXT)"); PR.spalten(d2); F2 = PR.Fehlversuche()
for i in range(230):
    F2.melden(d2, z(1), "erfunden%d" % i, "192.0.2.%d" % (i // 15), "")
for i in range(40):
    F2.melden(d2, z(2), "admin", "192.0.2.1" if i < 6 else "198.51.100.%d" % i, "Konto von Ada Admin", bekannt=True)
r = d2.execute("SELECT adresse, anzahl, ziel FROM verlauf WHERE wer='admin'").fetchall()
pruefe(sum(x["anzahl"] for x in r) == 40 and len(r) <= 2 and all("Ada" in x["ziel"] for x in r), "angegriffenes Konto wird genannt, Einträge begrenzt", [tuple(x) for x in r])

# ---- Anzahl je Datenart lesbar statt als Rohdaten, auch bei älteren Einträgen
pruefe(PR.anzahl_text({"kunde": 1, "anlage": 2, "wer_weiss": 3, "mangel": 0}) == "Kunden: 1, Anlagen: 2, Weitere: 3", "Anzahl je Datenart lesbar", PR.anzahl_text({"kunde": 1, "anlage": 2, "wer_weiss": 3}))
d3 = sqlite3.connect(":memory:"); d3.row_factory = sqlite3.Row
d3.execute("CREATE TABLE verlauf(id INTEGER PRIMARY KEY AUTOINCREMENT, zeit TEXT, wer TEXT, aktion TEXT, ziel TEXT)"); PR.spalten(d3)
for t in ('{"kunde": 2, "termin": 1}', '{kaputt', "Halle {3}"):
    PR.schreiben(d3, z(3), "Ada", "Servicebuch-Export übernommen", t)
r = [e["ziel"] for e in PR.suchen(d3, {}, 0)["eintraege"]]
pruefe(r == ["Halle {3}", "{kaputt", "Kunden: 2, Termine: 1"], "ältere Einträge mit Rohdaten werden lesbar", r)

# ---- CSV
c = PR.csv_text(PR.suchen(d, {}, 0)["eintraege"])
zeilen = c.split("\r\n")
pruefe(c.startswith("\ufeffZeit;Bereich;Person;Ereignis;Betrifft;") and len(zeilen) == 154, "CSV: Kopf, alle Zeilen", (zeilen[0], len(zeilen)))
import csv, io
for name in ("x,=1+1,y", 'x",=1+1', "=1+1", 'a;"=1+1'):
    t = PR.csv_text([{"zeit": z(0), "bereich": "anmeldung", "wer": name, "aktion": "A", "ziel": "", "aend": [], "anzahl": 1, "bis": None, "adresse": ""}])[1:]
    pruefe(not any(f.lstrip('" ')[:1] in ("=", "+", "-", "@") for tr in ",;\t" for ze in csv.reader(io.StringIO(t), delimiter=tr) for f in ze if f) and not any(f.lstrip('" ')[:1] == "=" for f in t.replace(";", ",").split(",")), "CSV: keine Formel, egal welches Trennzeichen: " + name, t)
pruefe(not any(f.lstrip('"').startswith(("=", "+", "-", "@")) for z_ in zeilen for f in z_.split(";")), "CSV: keine Formeln")
pruefe("Rolle: Techniker → Projektleiter" in c and "30.12.2026 08:00:00" in c, "CSV: Änderungen und Zeit lesbar")

# ---- Kürzen
d.execute("DELETE FROM verlauf"); j = datetime.datetime(2026, 12, 30)
for tage in (10, 100, 800):
    t = (j - datetime.timedelta(days=tage)).isoformat(timespec="seconds")
    PR.schreiben(d, t, "Tom", "Anmeldung", ""); PR.schreiben(d, t, "Ada", "Benutzer angelegt", "")
PR.kuerzen(d, PR.STANDARD, j)
pruefe([(r["aktion"], r["zeit"][:10]) for r in d.execute("SELECT aktion,zeit FROM verlauf ORDER BY id")] == [("Anmeldung", "2026-12-20"), ("Benutzer angelegt", "2026-12-20"), ("Benutzer angelegt", "2026-09-21")], "Anmeldung 90 Tage, Verwaltung 2 Jahre",
       [tuple(r) for r in d.execute("SELECT aktion,zeit FROM verlauf")])
pruefe(PR.frist_ok("anmeldung", 30) and not PR.frist_ok("anmeldung", 1) and not PR.frist_ok("anmeldung", True) and not PR.frist_ok("x", 30), "erlaubte Fristen")
print("Serverprotokoll, Regeln: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
