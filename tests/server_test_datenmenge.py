"""Servertests: Antworten in Textform (JSON, Oberfläche) gehen gepackt (gzip) an Aufrufer, die das annehmen; unveränderte Dateien der Oberfläche
werden nicht erneut übertragen (ETag, 304). Gerüst wie tests/sicherheit_test.py. Aufruf: python tests/server_test_datenmenge.py"""
import os, sys, json, gzip, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def hol(url, kopf=None, methode="GET"):
    r = urllib.request.Request(url, headers=kopf or {}, method=methode)
    try:
        with urllib.request.urlopen(r, timeout=60) as x:
            return x.status, dict((k.lower(), v) for k, v in x.headers.items()), x.read()
    except urllib.error.HTTPError as e:
        return e.code, dict((k.lower(), v) for k, v in e.headers.items()), e.read()


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",)); H, A = U.host, U.A
    U.sync(H, A, *[{"id": "dm%d" % i, "art": "notiz", "basis": 0, "felder": {"anlage": "a1", "text": "Erfundene Notiz Nummer %d mit etwas Text zum Packen" % i}} for i in range(300)])
    auth = {"Authorization": "Bearer " + A}
    # ---------------- JSON
    s, k, roh = hol(H + "/api/sync?seit=0", auth)
    pruefe(s == 200 and "content-encoding" not in k, "ohne Angabe des Aufrufers ungepackt (ältere Geräte)", k)
    s, k2, b = hol(H + "/api/sync?seit=0", dict(auth, **{"Accept-Encoding": "gzip"}))
    pruefe(s == 200 and k2.get("content-encoding") == "gzip" and "accept-encoding" in k2.get("vary", "").lower(), "mit „Accept-Encoding: gzip“ gepackt", k2)
    pruefe(k2.get("content-encoding") == "gzip" and json.loads(gzip.decompress(b)) == json.loads(roh) and len(b) < len(roh) / 3, "gleicher Inhalt, weniger als ein Drittel der Größe", (len(b), len(roh)))
    pruefe(int(k2.get("content-length", -1)) == len(b), "Länge der Antwort stimmt", (k2.get("content-length"), len(b)))
    s, k, b = hol(H + "/api/status", {"Accept-Encoding": "gzip"})
    pruefe(s == 200 and "content-encoding" not in k and json.loads(b)["app"], "kurze Antworten bleiben ungepackt", k)
    s, k, b = hol(H + "/api/sync?seit=0", dict(auth, **{"Accept-Encoding": "br, deflate"}))
    pruefe("content-encoding" not in k and json.loads(b), "andere Verfahren: ungepackt", k)
    # ---------------- Dateien bleiben, wie sie sind
    png = bytes.fromhex("89504e470d0a1a0a") + b"\x00" * 3000
    s, x = req(H, "/api/dateien?anlage=a1&name=bild.png&kat=Foto", None, A, roh=png)
    s, k, b = hol(H + "/api/dateien/" + x["id"], dict(auth, **{"Accept-Encoding": "gzip"}))
    pruefe(s == 200 and "content-encoding" not in k and b == png, "abgelegte Dateien werden nicht gepackt", k)
    # ---------------- Oberfläche
    s, k, roh = hol(H + "/js/app.js")
    pruefe(s == 200 and k.get("etag") and "content-encoding" not in k, "Datei der Oberfläche trägt eine Kennung (ETag)", k)
    s, k2, b = hol(H + "/js/app.js", {"Accept-Encoding": "gzip, deflate, br"})
    pruefe(k2.get("content-encoding") == "gzip" and gzip.decompress(b) == roh and k2.get("etag"), "Oberfläche gepackt, gleicher Inhalt", (k2, len(b)))
    s, k3, b = hol(H + "/js/app.js", {"Accept-Encoding": "gzip", "If-None-Match": k2["etag"]})
    pruefe(s == 304 and b == b"", "unverändert: 304 ohne Inhalt", (s, len(b)))
    s, k3, b = hol(H + "/js/app.js", {"If-None-Match": '"anders"'})
    pruefe(s == 200 and b == roh, "andere Kennung: Datei kommt", s)
    with open(os.path.join(U.tmp, "web", "js", "app.js"), "ab") as f:
        f.write(b"\n// geaendert\n")
    s, k4, b = hol(H + "/js/app.js", {"Accept-Encoding": "gzip", "If-None-Match": k2["etag"]})
    pruefe(s == 200 and k4.get("etag") != k2["etag"] and gzip.decompress(b).endswith(b"// geaendert\n"), "geänderte Datei kommt neu, mit neuer Kennung", (s, k4.get("etag")))
    s, k, b = hol(H + "/", {"Accept-Encoding": "gzip"})
    pruefe(s == 200 and "content-security-policy" in k and k.get("x-frame-options") == "DENY" and k.get("etag") and b"<html" in b[:200].lower(), "Startseite: Sicherheits-Kopfzeilen bleiben", k)
    s, k9, b = hol(H + "/", {"If-None-Match": k["etag"]})
    pruefe(s == 304, "Startseite unverändert: 304", s)
    s, k, b = hol(H + "/js/app.js", {"Accept-Encoding": "gzip"}, methode="HEAD")
    pruefe(s == 200 and b == b"", "HEAD ohne Inhalt", (s, len(b)))
    s, k, b = hol(H + "/gibtsnicht.js", {"Accept-Encoding": "gzip"})
    pruefe(s == 404, "fehlende Datei: 404", s)
    # ---------------- gekoppeltes Gerät holt gepackt und versteht es
    T = U.koppeln("G1", "tom"); U.jetzt("G1", T)
    s, x = req(U.url("G1"), "/api/daten/dm7", None, T)
    pruefe(s == 200 and "Nummer 7 " in x.get("d", {}).get("text", ""), "Gerät: Abgleich mit gepackten Antworten", (s, x))
    import sqlite3
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
    import kopplung
    pruefe(kopplung.entpacken(gzip.compress(b'{"a": 1}'), "gzip") == b'{"a": 1}' and kopplung.entpacken(b'{"a": 1}', "") == b'{"a": 1}', "Gerät: entpackt nur, was gepackt ist")
finally:
    U.ende()
print("Servertests Datenmenge: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
