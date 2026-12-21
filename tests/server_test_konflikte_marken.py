"""Konflikt-Marken an Feldern (21.12.2026): GET /api/konflikte?marken=1 ab Techniker, nur Konflikte sichtbarer Datensätze;
die Liste unter Einstellungen und das Erledigen bleiben ab Projektleiter. Nur erfundene Testdaten.
Aufruf: python3 tests/server_test_konflikte_marken.py"""
import json, os, sys, tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS = os.path.dirname(HIER)
sys.path.insert(0, BASIS)
sys.path.insert(0, os.path.join(BASIS, "lib"))

import server as S  # noqa: E402

ok, fehler = [0], []


def pruefe(b, text, zeig=None):
    if b:
        ok[0] += 1
    else:
        fehler.append(text)
        print("FEHLER:", text, "" if zeig is None else repr(zeig)[:300], flush=True)


TMP = tempfile.mkdtemp(prefix="sbkfm_")
S.cfg.clear()
S.cfg.update(S.STANDARD)
S.cfg["daten"] = TMP
S.cfg["web"] = os.path.join(BASIS, "web")
S.db_start()
d = S.db()
ADMIN = {"id": "uadm", "name": "Ada Admin", "rolle": "Administrator", "rechte": None}
TOM = {"id": "utom", "name": "Tom Tech", "rolle": "Techniker", "rechte": json.dumps({"zugewiesen": True})}
BEN = {"id": "uben", "name": "Ben Nutzer", "rolle": "Benutzer", "rechte": None}
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln) VALUES('uadm','admin','Ada Admin','Administrator',1,0)")
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln,rechte) VALUES('utom','tom','Tom Tech','Techniker',1,0,?)", (TOM["rechte"],))
d.execute("INSERT INTO benutzer(id,login,name,rolle,aktiv,wechseln) VALUES('uben','ben','Ben Nutzer','Benutzer',1,0)")


def schreibe(ich, rid, art, felder):
    r = d.execute("SELECT v FROM daten WHERE id=?", (rid,)).fetchone()
    return S.zusammenfuehren(d, ich["name"], {"id": rid, "art": art, "basis": r["v"] if r else 0, "felder": felder}, ich)


schreibe(ADMIN, "k1", "kunde", {"name": "Testkunde"})
schreibe(ADMIN, "o1", "objekt", {"name": "Testobjekt"})
schreibe(ADMIN, "a1", "anlage", {"objekt": "o1", "typ": "bma", "name": "BMZ 1", "techniker": "Tom Tech"})
schreibe(ADMIN, "a2", "anlage", {"objekt": "o1", "typ": "bma", "name": "BMZ 2", "techniker": "Ada Admin"})
for i, (ds, art) in enumerate((("a1", "anlage"), ("a2", "anlage")), 1):
    d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
              (ds, art, "name", json.dumps("alt %d" % i), json.dumps("neu"), "Tom Tech", "2026-12-21 09:0%d:00" % i))


class H:
    def antwort(self, code, x):
        return code, x

    darf = S.Handler.darf


def rufe(ich, m="GET", kid="", q=None):
    try:
        return S.Handler.konflikte(H(), m, kid, ich, q or {})
    except S.Fehler as e:
        return e.code, e.text


c, x = rufe(TOM, q={"marken": ["1"]})
pruefe(c == 200, "Techniker darf Marken lesen", (c, x))
ids = [z["datensatz"] for z in (x.get("liste") if c == 200 else [])]
pruefe(ids == ["a1"], "nur Konflikte sichtbarer Anlagen (a1, nicht a2)", ids)
pruefe(c == 200 and set(x["liste"][0]) == {"id", "datensatz", "art", "feld", "verworfen", "behalten", "von", "zeit"}, "nur die Felder für die Marke", x)
c, x = rufe(ADMIN, q={"marken": ["1"]})
pruefe(c == 200 and len(x["liste"]) == 2, "Administrator sieht alle Marken", x)
c, x = rufe(BEN, q={"marken": ["1"]})
pruefe(c == 403, "Benutzer (Stufe 0) liest keine Marken", (c, x))
c, x = rufe(TOM)
pruefe(c == 403, "Liste unter Einstellungen bleibt ab Projektleiter", (c, x))
kid = str(d.execute("SELECT id FROM konflikte WHERE datensatz='a1'").fetchone()[0])
c, x = rufe(TOM, "POST", kid)
pruefe(c == 403, "Erledigen bleibt ab Projektleiter", (c, x))
d.execute("UPDATE konflikte SET erledigt=1 WHERE datensatz='a1'")
c, x = rufe(TOM, q={"marken": ["1"]})
pruefe(c == 200 and x["liste"] == [], "erledigte Konflikte tragen keine Marke", x)

print("konflikte_marken: %d ok, %d Fehler" % (ok[0], len(fehler)))
sys.exit(1 if fehler else 0)
