"""Termine mit mehreren Arbeiten und Anlagen am Server (30.12.2026): Sicht, Bewahren fremder Arbeiten, Abbild für ältere App-Stände, Rechte.
Nur erfundene Testdaten. Aufruf: python3 tests/server_test_termine.py"""
import json, os, shutil, sys, tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
sys.path.insert(0, BASIS)
sys.path.insert(0, os.path.join(BASIS, "lib"))
import server as S  # noqa: E402
import termine as TE  # noqa: E402

ok, fehler = [0], []


def pruefe(b, text, zeig=None):
    if b:
        ok[0] += 1
    else:
        fehler.append(text)
        print("FEHLER:", text, "" if zeig is None else repr(zeig)[:400], flush=True)


TMP = tempfile.mkdtemp(prefix="sbtermine_")
S.cfg.clear(); S.cfg.update(S.STANDARD); S.cfg["daten"] = TMP; S.cfg["web"] = os.path.join(BASIS, "web")
S.db_start()
d = S.db()
ADA = {"id": "uada", "name": "Ada Admin", "rolle": "Administrator", "rechte": None}
TOM = {"id": "utom", "name": "Tom Tech", "rolle": "Techniker", "rechte": json.dumps({"anlagen": ["a1"], "termine": "alle"})}
BOB = {"id": "ubob", "name": "Bob Bau", "rolle": "Techniker", "rechte": json.dumps({"termine": "eigene"})}
for x in (ADA, TOM, BOB):
    d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln,rechte) VALUES(?,?,?,?,1,0,?)", (x["id"], x["id"], x["name"], x["rolle"], x["rechte"]))


def schreibe(ich, rid, art, felder, weg=False, basis=None):
    r = d.execute("SELECT v FROM daten WHERE id=?", (rid,)).fetchone()
    return S.zusammenfuehren(d, ich["name"], {"id": rid, "art": art, "basis": (r["v"] if r else 0) if basis is None else basis, "felder": felder, "weg": weg}, ich)


def code(f):
    try:
        f()
    except S.Fehler as e:
        return e.code
    return 200


roh = lambda rid: json.loads(d.execute("SELECT d FROM daten WHERE id=?", (rid,)).fetchone()["d"])
schreibe(ADA, "o1", "objekt", {"name": "Testobjekt"})
for a in ("a1", "a2", "a3"):
    schreibe(ADA, a, "anlage", {"objekt": "o1", "typ": "bma", "name": "BMZ " + a})
schreibe(ADA, "au1", "auftrag", {"anlage": "a1", "anlagen": ["a1"], "nummer": "T-1", "titel": "Melder erweitern", "status": "Beauftragt", "techniker": "Bob Bau"})
IS = {"id": "is", "pos": 1, "art": "Instandsetzung", "anlagen": ["a1"], "auftrag": "au1", "vorgang": "", "jahr": "", "quartal": "", "erledigt": False}
WA = {"id": "wa", "pos": 0, "art": "Wartung", "anlagen": ["a2"], "auftrag": "", "vorgang": "", "jahr": 2027, "quartal": 1, "erledigt": False}
schreibe(ADA, "t1", "termin", {"objekt": "o1", "anlagen": ["a1", "a2"], "vk_is": IS, "vk_wa": WA, "datum": "2027-01-12", "techniker": "Tom Tech", "notiz": "Tor 2"})

x = roh("t1")
pruefe((x["anlage"], x["art"], x["auftrag"], x["quartal"], x["erledigt"]) == ("a2", "Wartung", "", 1, False), "Abbild der ersten Arbeit rechnet der Server", x)

# Sicht: Tom sieht nur a1
V = S.sicht(d, TOM)
z = d.execute("SELECT id,art,d,anlage FROM daten WHERE id='t1'").fetchone()
pruefe(V == {"a1"} and z["anlage"] == "a2" and S.sichtbar_mehrfach(z, V) and not S.sichtbar_mehrfach(z, {"a3"}), "sichtbar, sobald eine Anlage freigegeben ist", V)
y = TE.fuer_sicht(x, V)
pruefe(y["anlagen"] == ["a1"] and y["vk_wa"] == {"id": "wa", "pos": 0, "erledigt": False, "fremd": True} and y["art"] == "Instandsetzung" and y["anlage"] == "a1" and "Wartung" not in json.dumps(y) and "a2" not in json.dumps(y),
       "fremde Arbeit ohne Einzelheiten", y)
pruefe(TE.fuer_sicht(x, None) is x and TE.fuer_sicht(x, {"a1", "a2"}) is x, "volle Sicht unverändert")

# Tom ändert Tag und seine Arbeit; die fremde bleibt
e = schreibe(TOM, "t1", "termin", {"datum": "2027-01-13", "anlagen": ["a1"], "vk_is": {**IS, "pos": 0, "art": "Montage"}, "vk_wa": None, "anlage": "a1", "art": "Montage", "auftrag": "au1"})
x = roh("t1")
pruefe(x["vk_wa"] == WA and sorted(x["anlagen"]) == ["a1", "a2"] and x["vk_is"]["art"] == "Montage" and x["datum"] == "2027-01-13", "fremde Arbeit und Anlage bleiben beim Speichern", x)
pruefe("a2" not in json.dumps(e["d"]) and e["d"]["vk_wa"].get("fremd") and not e["konflikt"], "Antwort ohne Einzelheiten, kein Konflikt", e)
pruefe(code(lambda: schreibe(TOM, "t1", "termin", {"anlagen": ["a1", "a3"]})) == 403 and code(lambda: schreibe(TOM, "t1", "termin", {"vk_neu": {"id": "neu", "art": "Montage", "anlagen": ["a3"]}})) == 403, "Anlage ohne Freigabe: abgelehnt")
pruefe(code(lambda: schreibe(TOM, "t1", "termin", {}, weg=True)) == 403 and code(lambda: schreibe(TOM, "t1", "termin", {"erledigt": True, "vk_is": {**x["vk_is"], "erledigt": True}})) == 200, "Löschen mit fremder Arbeit gesperrt, Erledigen erlaubt")
pruefe(roh("t1")["erledigt"] is False and roh("t1")["vk_is"]["erledigt"] is True, "Termin bleibt offen, solange die fremde Arbeit offen ist", roh("t1"))

# älterer App-Stand kennt nur das Abbild
schreibe(ADA, "t2", "termin", {"anlagen": ["a1", "a2"], "vk_is": {**IS, "pos": 0}, "vk_wa": {**WA, "pos": 1}, "datum": "2027-02-01", "techniker": "Bob Bau"})
schreibe(ADA, "t2", "termin", {"art": "Lieferung", "auftrag": ""})
x = roh("t2")
pruefe(x["vk_is"]["art"] == "Lieferung" and x["vk_is"]["auftrag"] == "" and x["vk_wa"] == {**WA, "pos": 1} and x["art"] == "Lieferung", "älterer Stand: Änderung geht an die erste Arbeit", x)
schreibe(ADA, "t2", "termin", {"erledigt": True})
pruefe(roh("t2")["vk_is"]["erledigt"] and roh("t2")["vk_wa"]["erledigt"] and roh("t2")["erledigt"], "älterer Stand: erledigt gilt für alle Arbeiten", roh("t2"))

# zwei Geräte, verschiedene Arbeiten
v = d.execute("SELECT v FROM daten WHERE id='t2'").fetchone()["v"]
schreibe(ADA, "t2", "termin", {"vk_is": {**x["vk_is"], "art": "Montage", "erledigt": True}}, basis=v)
e = schreibe(ADA, "t2", "termin", {"vk_wa": {**x["vk_wa"], "quartal": 2, "erledigt": True}, "art": "Lieferung"}, basis=v)
x = roh("t2")
pruefe(not e["konflikt"] and x["vk_is"]["art"] == "Montage" and x["vk_wa"]["quartal"] == 2 and x["art"] == "Montage", "zwei Geräte ändern verschiedene Arbeiten: beides bleibt, Abbild stimmt", (e["konflikt"], x))

# Prüfung der Felder
ab = schreibe(ADA, "t2", "termin", {"notiz": "x", "vk_z": {"id": "y", "art": "Montage"}})
pruefe(ab.get("abgelehnt") and "vk_z" not in roh("t2") and code(lambda: schreibe(ADA, "t2", "termin", {"vk_z": "x"})) == 400 and code(lambda: schreibe(ADA, "t2", "termin", {"anlagen": "a1"})) == 400, "ungültige Arbeit abgelehnt", ab)

# Rechte „eigene Termine“: zuständig über jeden verknüpften Auftrag
schreibe(ADA, "t3", "termin", {"anlagen": ["a1", "a2"], "vk_wa": WA, "vk_is": IS, "datum": "2027-03-01", "techniker": "Tom Tech"})
pruefe(code(lambda: schreibe(BOB, "t3", "termin", {"notiz": "Bob"})) == 200, "Techniker des zweiten Auftrags darf den Termin planen")
schreibe(ADA, "t4", "termin", {"anlagen": ["a2"], "vk_wa": WA, "datum": "2027-03-01", "techniker": "Tom Tech"})
pruefe(code(lambda: schreibe(BOB, "t4", "termin", {"notiz": "Bob"})) == 403 and code(lambda: schreibe(BOB, "t4", "termin", {"vk_wa": {**WA, "erledigt": True}, "erledigt": True})) == 200
       and code(lambda: schreibe(BOB, "t4", "termin", {"vk_wa": {**WA, "art": "Montage", "erledigt": True}})) == 403, "fremder Termin: nur „erledigt“")
# Startrecht über eine weitere Arbeit
schreibe(ADA, "t5", "termin", {"anlagen": ["a3", "a1"], "vk_is": {**IS, "pos": 0, "auftrag": ""}, "vk_wa": {**WA, "pos": 1, "anlagen": ["a3"]}, "datum": "2027-03-01", "techniker": "Bob Bau"})
pruefe(S.vorgang_zugewiesen(d, BOB, "pruefung", "p1", {"art": "Wartung", "anlage": "a3"}) and not S.vorgang_zugewiesen(d, BOB, "pruefung", "p1", {"art": "Wartung", "anlage": "a2"}), "Wartung starten: Termin mit dieser Arbeit zählt")
# Bestand unverändert
schreibe(ADA, "alt", "termin", {"anlage": "a1", "art": "Wartung", "datum": "2027-04-01", "techniker": "Tom Tech"})
schreibe(BOB, "alt", "termin", {"erledigt": True})
pruefe(roh("alt") == {"anlage": "a1", "art": "Wartung", "datum": "2027-04-01", "techniker": "Tom Tech", "erledigt": True}, "Bestand wird nicht umgeschrieben", roh("alt"))

print("Termine am Server: %d gut, %d Fehler" % (ok[0], len(fehler)))
shutil.rmtree(TMP, ignore_errors=True)
sys.exit(1 if fehler else 0)
