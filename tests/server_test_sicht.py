"""Zwischenspeicher für sicht() und sicht_filter() (P1.3 des Entwurfs vom 15.12.2026, Task P1.6).
Teil 1 im Prozess (import server): Zähler um _sicht_rechnen/_sicht_filter_rechnen, Sichtstand (meta.sicht_stand), Ungültigwerden bei jeder
Änderung, die die Sicht beeinflusst (Anlagen, Aufträge, Einsätze, Termine, Prüfungen, Personen/Aliase, Vorgaben, Konten), und nach ROLLBACK.
Teil 2 über Umgebung (sicherheit_test.py): eingeschränkte Rechte wirken sofort (Review Focus 2), Kontenabgleich am Gerät erhöht dessen Sichtstand.
Nur erfundene Testdaten. Aufruf: python3 tests/server_test_sicht.py"""
import datetime, json, os, shutil, sys, tempfile, time

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
sys.path.insert(0, BASIS)
sys.path.insert(0, os.path.join(BASIS, "lib"))
sys.path.insert(0, HIER)

import server as S  # noqa: E402

ok, fehler = [0], []


def pruefe(b, text, zeig=None):
    if b:
        ok[0] += 1
    else:
        fehler.append(text)
        print("FEHLER:", text, "" if zeig is None else repr(zeig)[:300], flush=True)


# ====================================================================== Teil 1: im Prozess
TMP = tempfile.mkdtemp(prefix="sbsicht_")
S.cfg.clear()
S.cfg.update(S.STANDARD)
S.cfg["daten"] = TMP
S.cfg["web"] = os.path.join(BASIS, "web")
S.db_start()
d = S.db()

ADMIN = {"id": "uadm", "name": "Ada Admin", "rolle": "Administrator", "rechte": None}
TOM = {"id": "utom", "name": "Tom Tech", "rolle": "Techniker", "rechte": json.dumps({"zugewiesen": True})}
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln) VALUES('uadm','admin','Ada Admin','Administrator',1,0)")
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln,rechte) VALUES('utom','tom','Tom Tech','Techniker',1,0,?)", (TOM["rechte"],))
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln) VALUES('upau','paula','Paula Projekt','Projektleiter',1,0)")


def schreibe(ich, rid, art, felder, weg=False):
    r = d.execute("SELECT v FROM daten WHERE id=?", (rid,)).fetchone()
    return S.zusammenfuehren(d, ich["name"], {"id": rid, "art": art, "basis": r["v"] if r else 0, "felder": felder, "weg": weg}, ich)


def stand():
    return d.execute("SELECT v FROM meta WHERE k='sicht_stand'").fetchone()[0]


schreibe(ADMIN, "k1", "kunde", {"name": "Testkunde"})
schreibe(ADMIN, "o1", "objekt", {"name": "Testobjekt"})
for aid, tech in (("a1", "Tom Tech"), ("a2", "Ada Admin"), ("a3", "Ada Admin"), ("a4", "T. Technik"), ("a5", "Ada Admin"), ("a6", "Ada Admin")):
    schreibe(ADMIN, aid, "anlage", {"objekt": "o1", "typ": "bma", "name": "BMZ " + aid, "techniker": tech})

# Zähler um die eigentliche Berechnung
zahl = {"sicht": 0, "filter": 0}
_orig_s, _orig_f = S._sicht_rechnen, S._sicht_filter_rechnen


def _zaehl_s(d_, ich, *a, **k):
    if ich.get("id") == "utom":         # nur Toms Berechnungen zählen (zusammenfuehren rechnet auch für den schreibenden Administrator)
        zahl["sicht"] += 1
    return _orig_s(d_, ich, *a, **k)


def _zaehl_f(*a, **k):
    zahl["filter"] += 1
    return _orig_f(*a, **k)


S._sicht_rechnen, S._sicht_filter_rechnen = _zaehl_s, _zaehl_f

# --- 300 Änderungen an Markern: genau eine Berechnung, Sichtstand unverändert
st0 = stand()
zahl["sicht"] = 0
t0 = time.perf_counter()
for i in range(300):
    schreibe(TOM, "m%d" % i, "marker", {"anlage": "a1", "x": i, "y": i})
dauer = time.perf_counter() - t0
pruefe(zahl["sicht"] == 1, "300 Marker-Änderungen: genau eine Berechnung von sicht()", zahl["sicht"])
pruefe(stand() == st0, "Marker ändern den Sichtstand nicht", (st0, stand()))
print("Messwert: 300 Marker-Änderungen als eingeschränkter Techniker in %.0f ms (%d Berechnung(en) von sicht())" % (dauer * 1000, zahl["sicht"]))
pruefe(S.sicht(d, TOM) == {"a1"}, "tom sieht nur a1", S.sicht(d, TOM))


def neu_gerechnet(text, f, erwartung):
    """f ändert etwas; danach muss sicht(tom) neu rechnen und erwartung(V) erfüllen."""
    S.sicht(d, TOM)                       # Zwischenspeicher füllen
    vor, st = zahl["sicht"], stand()
    S.sicht(d, TOM)
    pruefe(zahl["sicht"] == vor, "%s: vorher Treffer im Zwischenspeicher" % text)
    f()
    pruefe(stand() != st, "%s: Sichtstand erhöht" % text, (st, stand()))
    V = S.sicht(d, TOM)
    pruefe(zahl["sicht"] == vor + 1, "%s: danach neu berechnet" % text, zahl["sicht"] - vor)
    pruefe(erwartung(V), "%s: Ergebnis richtig" % text, V)


heute = datetime.date.today().isoformat()
# --- Anlage: Techniker wechselt
neu_gerechnet("anlage.techniker → Paula", lambda: schreibe(ADMIN, "a1", "anlage", {"techniker": "Paula Projekt"}), lambda V: "a1" not in V)
neu_gerechnet("anlage.techniker → Tom", lambda: schreibe(ADMIN, "a1", "anlage", {"techniker": "Tom Tech"}), lambda V: "a1" in V)
# --- offener Auftrag mit Tom als Techniker
neu_gerechnet("auftrag mit Tom", lambda: schreibe(ADMIN, "au1", "auftrag", {"anlagen": ["a2"], "anlage": "a2", "techniker": "Tom Tech", "status": "offen"}),
              lambda V: "a2" in V)
neu_gerechnet("auftrag gelöscht", lambda: schreibe(ADMIN, "au1", "auftrag", {}, weg=True), lambda V: "a2" not in V)
# --- offener Einsatz
neu_gerechnet("einsatz mit Tom", lambda: schreibe(ADMIN, "e1", "einsatz", {"anlage": "a3", "techniker": "Tom Tech", "status": "offen"}), lambda V: "a3" in V)
neu_gerechnet("einsatz erledigt", lambda: schreibe(ADMIN, "e1", "einsatz", {"status": "erledigt"}), lambda V: "a3" not in V)
# --- Termin und Prüfung in der Vorschau
neu_gerechnet("termin heute mit Tom", lambda: schreibe(ADMIN, "t1", "termin", {"anlage": "a5", "techniker": ["Tom Tech"], "datum": heute}), lambda V: "a5" in V)
tag = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
schreibe(ADMIN, "tm", "termin", {"anlage": "a6", "techniker": "Tom Tech", "datum": tag(-20), "bisDatum": tag(3)})
pruefe("a6" in S.sicht(d, TOM), "laufender Termin über mehrere Tage: Anlage gehört dazu, auch wenn er vor mehr als 7 Tagen begann")
schreibe(ADMIN, "tm", "termin", {"bisDatum": tag(-15)})
pruefe("a6" not in S.sicht(d, TOM), "vergangener Termin über mehrere Tage: Anlage gehört nicht mehr dazu")
schreibe(ADMIN, "tm", "termin", {}, weg=True)
neu_gerechnet("pruefung laufend mit Tom", lambda: schreibe(ADMIN, "p1", "pruefung", {"anlage": "a6", "techniker": "Tom Tech", "status": "laufend"}),
              lambda V: "a6" in V)
# --- Person mit Konto und Alias (meine_namen)
neu_gerechnet("person mit Alias", lambda: schreibe(ADMIN, "pe1", "person", {"name": "Tom Tech", "konto": "utom", "aliase": ["T. Technik"]}),
              lambda V: "a4" in V)
neu_gerechnet("Alias entfernt", lambda: schreibe(ADMIN, "pe1", "person", {"aliase": []}), lambda V: "a4" not in V)

# --- Konten: jede Änderung an einem Konto erhöht den Sichtstand (auch an fremden Konten: P1.7 macht meine_namen von ihnen abhängig)
for text, sql in (("Name eines fremden Kontos", "UPDATE benutzer SET name='Paula P.' WHERE id='upau'"),
                  ("aktiv am eigenen Konto", "UPDATE benutzer SET aktiv=0 WHERE id='utom'"),
                  ("aktiv zurück", "UPDATE benutzer SET aktiv=1 WHERE id='utom'"),
                  ("Rechte am Konto", "UPDATE benutzer SET rechte='{\"zugewiesen\": true}' WHERE id='upau'"),
                  ("neues Konto (Registrierung)", "INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln) VALUES('ureg','neu','Neu Ling','Benutzer',0,1)"),
                  ("Konto gelöscht", "DELETE FROM benutzer WHERE id='ureg'")):
    neu_gerechnet(text, lambda sql=sql: d.execute(sql), lambda V: V == {"a1", "a5", "a6"})
st = stand()
d.execute("UPDATE benutzer SET aktiv=1 WHERE id='utom'")      # nichts geändert
pruefe(stand() == st, "Schreiben ohne Änderung am Konto erhöht den Sichtstand nicht", (st, stand()))
st = stand()
S.benutzer_anlegen(d, "neu2", "Neu Zwei", "Techniker", "start12345")
pruefe(stand() != st, "benutzer_anlegen erhöht den Sichtstand")

# --- Rechte im Schlüssel: andere rechte.anlagen → anderes Ergebnis ohne Schreiben
ANL = dict(TOM, rechte=json.dumps({"anlagen": ["a2"]}))
pruefe(S.sicht(d, ANL) == {"a2"}, "rechte.anlagen gehört zum Schlüssel", S.sicht(d, ANL))
T2 = dict(TOM, id="utom2")      # ohne Person; P1.7: das aktive Konto utom heißt genauso → der Kontoname zählt nicht
pruefe(S.sicht(d, T2) == set(), "zweites Konto mit Toms Namen sieht Toms Anlagen nicht (P1.7)", S.sicht(d, T2))
pruefe(S.sicht(d, dict(T2, name="T. Technik")) == {"a4"}, "Name gehört zum Schlüssel", S.sicht(d, dict(T2, name="T. Technik")))
pruefe(S.sicht(d, dict(T2, name="Bob Bau")) == set(), "Name gehört zum Schlüssel (fremder Name)", S.sicht(d, dict(T2, name="Bob Bau")))
V1 = S.sicht(d, ADMIN, {"umfang": "zugewiesen", "plus": ["a1"]})
pruefe("a1" in V1 and "a4" not in V1, "Umfang und plus des Geräts gehören zum Schlüssel", V1)
V4 = S.sicht(d, ADMIN, {"umfang": "zugewiesen", "plus": ["a4"]})
pruefe("a4" in V4 and "a1" not in V4, "anderes plus → eigenes Ergebnis", V4)
pruefe(S.sicht(d, ADMIN) is None, "Administrator ohne Gerät: alles")

# --- Vorgaben: Umfang „zugewiesen“ für Techniker ohne eigene Rechte
OHNE = {"id": "uohne", "name": "Otto Ohne", "rolle": "Techniker", "rechte": None}
pruefe(S.sicht(d, OHNE) is None, "Techniker ohne Einschränkung sieht alles")
schreibe(ADMIN, "vorgaben", "einstellung", {"umfang": "zugewiesen"})
pruefe(S.sicht(d, OHNE) == set(), "Vorgabe „zugewiesen“ wirkt sofort", S.sicht(d, OHNE))

# --- Ergebnis ist eine Kopie: Änderungen des Aufrufers wirken nicht auf den Zwischenspeicher
V = S.sicht(d, TOM); V.add("fremd")
pruefe("fremd" not in S.sicht(d, TOM), "Aufrufer kann den Zwischenspeicher nicht verändern")

# --- ROLLBACK: Einträge aus der verworfenen Transaktion gelten nicht weiter
pruefe("a1" in S.sicht(d, TOM), "vor ROLLBACK: a1 sichtbar")
d.execute("BEGIN IMMEDIATE")
schreibe(ADMIN, "a1", "anlage", {"techniker": "Paula Projekt"})
pruefe("a1" not in S.sicht(d, TOM), "in der Transaktion: a1 nicht mehr sichtbar")
d.execute("ROLLBACK")
schreibe(ADMIN, "o1", "objekt", {"name": "Testobjekt neu"})     # Sichtstand erreicht wieder den Wert aus der verworfenen Transaktion
pruefe("a1" in S.sicht(d, TOM), "nach ROLLBACK und erneutem Schreiben: a1 wieder sichtbar (kein veralteter Treffer)", S.sicht(d, TOM))
d.execute("BEGIN IMMEDIATE")
schreibe(ADMIN, "a1", "anlage", {"techniker": "Paula Projekt"})
S.sicht(d, TOM)
d.rollback() if d.in_transaction else None
pruefe(not d.in_transaction, "rollback() beendet die Transaktion")
schreibe(ADMIN, "o1", "objekt", {"name": "Testobjekt 3"})
pruefe("a1" in S.sicht(d, TOM), "auch nach Connection.rollback(): kein veralteter Treffer", S.sicht(d, TOM))

# --- Sicherheit (Review P1.6): in der verworfenen Transaktion freigegeben → danach kein Zugriff
pruefe("a2" not in S.sicht(d, TOM), "vor der Transaktion: a2 nicht sichtbar")
for wie in ("ROLLBACK", "rollback()"):
    d.execute("BEGIN IMMEDIATE")
    schreibe(ADMIN, "a2", "anlage", {"techniker": "Tom Tech"})
    pruefe("a2" in S.sicht(d, TOM), "%s: in der Transaktion freigegeben (Zwischenspeicher gefüllt)" % wie)
    d.execute("ROLLBACK") if wie == "ROLLBACK" else d.rollback()
    pruefe("a2" not in S.sicht(d, TOM), "%s: direkt danach kein Zugriff auf a2" % wie, S.sicht(d, TOM))
    schreibe(ADMIN, "o1", "objekt", {"name": "Testobjekt " + wie})     # Sichtstand erreicht den Wert aus der verworfenen Transaktion
    pruefe("a2" not in S.sicht(d, TOM), "%s: auch bei gleichem Sichtstand kein Zugriff auf a2" % wie, S.sicht(d, TOM))

# --- Review P1.6: der Speicher wird auch VOR dem ROLLBACK geleert (kein Treffer aus der Transaktion, während sie zurückgerollt wird)
_orig_leeren, aufrufe = S.sicht_leeren, []
S.sicht_leeren = lambda: (aufrufe.append(d.in_transaction), _orig_leeren())
try:
    for wie in ("ROLLBACK", "rollback()"):
        aufrufe.clear()
        d.execute("BEGIN IMMEDIATE")
        d.execute("ROLLBACK") if wie == "ROLLBACK" else d.rollback()
        pruefe(aufrufe == [True, False], "%s: sicht_leeren vor und nach dem Zurückrollen" % wie, aufrufe)
finally:
    S.sicht_leeren = _orig_leeren

# --- sicht_filter: Treffer bei gleichem V, neu bei anderem V oder neuem Stand
V = S.sicht(d, TOM)
zahl["filter"] = 0
for _ in range(50):
    ob, ku = S.sicht_filter(d, V, TOM)
pruefe(zahl["filter"] == 1, "sicht_filter: 50 Aufrufe, eine Berechnung", zahl["filter"])
pruefe(ob == {"o1"}, "sicht_filter: Objekt o1", ob)
ob.add("x")
pruefe(S.sicht_filter(d, V, TOM)[0] == {"o1"}, "sicht_filter liefert Kopien")
S.sicht_filter(d, {"a2"}, TOM)
pruefe(zahl["filter"] == 2, "sicht_filter: anderes V rechnet neu", zahl["filter"])
schreibe(ADMIN, "o2", "objekt", {"name": "Objekt zwei", **S.ST.verbindung("k1", "Betreiber", True)})
KU = dict(TOM, rechte=json.dumps({"zugewiesen": True, "kunden": ["k1"]}))
ob, ku = S.sicht_filter(d, V, KU)
pruefe("o2" in ob, "sicht_filter nach neuem Objekt richtig", ob)
schreibe(ADMIN, "o2", "objekt", {}, weg=True)
schreibe(ADMIN, "a5", "anlage", {"objekt": "o2"})
pruefe("o2" in S.sicht_filter(d, {"a5"}, TOM)[0], "sicht_filter nach Umhängen einer Anlage richtig")

# --- Größe: höchstens 64 Einträge
for i in range(100):
    S.sicht(d, dict(TOM, id="ux%d" % i))
pruefe(len(S._sicht_speicher) <= 64, "höchstens 64 Einträge", len(S._sicht_speicher))

# --- sicht_stand_erhoehen und SICHT_ARTEN
st = stand()
S.sicht_stand_erhoehen(d)
pruefe(int(stand()) == int(st) + 1, "sicht_stand_erhoehen zählt hoch", (st, stand()))
pruefe(S.SICHT_ARTEN == {"anlage", "objekt", "kunde", "auftrag", "termin", "pruefung", "einsatz", "person"}, "SICHT_ARTEN")
st = stand()
schreibe(ADMIN, "listen", "einstellung", {"auftragstatus": ["offen", "fertig"]})
pruefe(stand() != st, "Einstellung „listen“ erhöht den Sichtstand")
st = stand()
schreibe(ADMIN, "sonst", "einstellung", {"x": 1})
pruefe(stand() == st, "andere Einstellung erhöht den Sichtstand nicht")

S._sicht_rechnen, S._sicht_filter_rechnen = _orig_s, _orig_f
d.close()
S.lokal.db = None
shutil.rmtree(TMP, ignore_errors=True)


# ====================================================================== Teil 2: Server und Gerät
from sicherheit_test import Umgebung, req, warte  # noqa: E402


def teil2():
    U = Umgebung()
    try:
        U.start_host(); U.einrichten(("tom",))
        T = U.tok["tom"]
        s, x = req(U.host, "/api/daten/a1", None, T)
        pruefe(s == 200, "tom liest a1 (Zwischenspeicher gefüllt)", (s, x))
        x = U.sync(U.host, T, {"id": "n1", "art": "notiz", "basis": 0, "felder": {"text": "vorher"}})
        pruefe(not x["fehler"], "tom ändert eine Notiz an a1", x)
        s, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a2"]}}, U.A, methode="PUT")
        pruefe(s == 200, "Admin schränkt tom auf a2 ein", (s, x))
        x = U.sync(U.host, T, {"id": "a1", "art": "anlage", "basis": 0, "felder": {"name": "BMZ Halle neu"}})
        f = x["fehler"][0] if x["fehler"] else {}
        pruefe(f.get("code") == 403 and f.get("fehler") == "Diese Anlage ist für dich nicht freigegeben.", "sofort 403 auf die nun fremde Anlage", x)

        # Gerät: Kontenabgleich (kopplung.stamm_holen) erhöht den Sichtstand des Geräts, ein Abgleich ohne Änderung nicht
        TG = U.koppeln("G1", "tom")
        U.jetzt("G1", TG)
        st = U.meta("G1", "sicht_stand")
        pruefe(st is not None, "Gerät hat einen Sichtstand", st)
        s, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a1", "a2"]}}, U.A, methode="PUT")
        pruefe(s == 200, "Admin ändert toms Rechte erneut", (s, x))
        pruefe(warte(lambda: (U.jetzt("G1", TG) or True) and U.meta("G1", "sicht_stand") != st, 30), "Kontenabgleich am Gerät erhöht den Sichtstand")
        s, x = req(U.url("G1"), "/api/daten/a1", None, TG)
        pruefe(s == 200 and not x.get("fehlt"), "Gerät: tom sieht a1 nach dem Abgleich", (s, x))
        # Entzug (Review P1.6): nach dem Kontenabgleich sofort kein Zugriff mehr auf a1 am Gerät
        st = U.meta("G1", "sicht_stand")
        s, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"anlagen": ["a2"]}}, U.A, methode="PUT")
        pruefe(s == 200, "Admin entzieht tom a1", (s, x))
        pruefe(warte(lambda: (U.jetzt("G1", TG) or True) and U.meta("G1", "sicht_stand") != st, 30), "Kontenabgleich am Gerät (Entzug) erhöht den Sichtstand")
        s, x = req(U.url("G1"), "/api/daten/a1", None, TG)
        pruefe(s != 200 or x.get("fehlt"), "Gerät: nach dem Entzug kein Zugriff auf a1", (s, x))
        s, x = req(U.url("G1"), "/api/daten/a2", None, TG)
        pruefe(s == 200 and not x.get("fehlt"), "Gerät: a2 bleibt sichtbar", (s, x))
    finally:
        U.ende()


teil2()
print("Sicht-Zwischenspeicher: %d bestanden, %d fehlgeschlagen" % (ok[0], len(fehler)))
sys.exit(1 if fehler else 0)
