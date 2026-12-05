"""CI-Rauchtest: startet den Geräte-Dienst wie in der App (android_main, Python 3.11) und prüft Oberfläche und Dienst.
Aufruf aus android/: PYTHONPATH=..:app/src/main/python python ci/smoke.py"""
import json, sys, tempfile, urllib.request, urllib.error
import android_main, geraet
geraet.PORT = 0     # im Test ein freier Port (in der App fest)
port = android_main.start(tempfile.mkdtemp())
B = "http://127.0.0.1:%d" % port
def hol(p):
    try:
        with urllib.request.urlopen(B + p, timeout=20) as x: return x.status, x.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
fehler = []
def ok(b, t):
    print(("ok     " if b else "FEHLER ") + t); b or fehler.append(t)
ok(port > 0, "Dienst gestartet")
c, s = hol("/"); ok(c == 200 and b"BMA Servicebuch" in s, "Oberfläche")
for p in ("/js/app.js", "/js/scan.js", "/app.css", "/katalog.json", "/zxing/zx.js", "/zxing/zxing_reader.wasm"):
    c, s = hol(p); ok(c == 200 and len(s) > 100, "GET " + p)
c, s = hol("/geraet/status"); st = json.loads(s); ok(c == 200 and st["geraet"] and st["app"] and st["server"] == "", "Status des Dienstes")
c, s = hol("/api/status"); ok(c == 502, "ohne Server: 502")
sys.exit(1 if fehler else 0)
