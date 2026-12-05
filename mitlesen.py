#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Schnittstellen-Helfer (auf dem Laptop an der Zentrale)

Hört die serielle Protokoll-/Druckerschnittstelle einer Brandmeldezentrale mit (nur lesen, es wird nie etwas gesendet),
wertet jede Zeile mit einem Profil aus (Ordner „web/profile“) und stellt die Ereignisse dem Servicebuch im Browser bereit:
    http://127.0.0.1:8765/status       Zustand, Port, Profil
    http://127.0.0.1:8765/ports        verfügbare Schnittstellen
    http://127.0.0.1:8765/ereignisse?seit=N   Ereignisse ab Nummer N
    POST http://127.0.0.1:8765/start   {"port": "COM3", "profil": "beispiel"}   (Port "SIMULATION" spielt die Demo-Zeilen ab)
    POST http://127.0.0.1:8765/stopp
Erreichbar nur von diesem Rechner (127.0.0.1). Jede Rohzeile wird zusätzlich in mitschnitte/JJJJ-MM-TT.log geschrieben.

Braucht Python 3.8+ und für echte Schnittstellen das Paket pyserial (pip install pyserial).
In Chrome/Edge kann das Servicebuch die Schnittstelle auch direkt lesen (Web Serial, nur bei https oder localhost) – dann ist
dieser Helfer nicht nötig.
"""
import datetime
import json
import os
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASIS = os.path.dirname(os.path.abspath(__file__))
PORT = 8765
lock = threading.Lock()
zustand = {"port": "", "profil": "", "laeuft": False, "fehler": "", "zeilen": 0}
ereignisse = []          # {n, ts, typ, mg, nr, text, roh}
naechste = [1]
stopp = threading.Event()


def profile():
    d = os.path.join(BASIS, "web", "profile")
    return sorted(f[:-5] for f in os.listdir(d) if f.endswith(".json")) if os.path.isdir(d) else []


def profil_laden(name):
    if not re.match(r"^[A-Za-z0-9_\-]+$", name or ""):
        raise ValueError("Ungültiger Profilname.")
    with open(os.path.join(BASIS, "web", "profile", name + ".json"), encoding="utf-8") as f:
        p = json.load(f)
    # Profile nutzen JavaScript-Schreibweise (?<name>…); Python braucht (?P<name>…)
    p["_regeln"] = [(r["typ"], re.compile(re.sub(r"\(\?<([A-Za-z_]\w*)>", r"(?P<\1>", r["regex"]), re.I)) for r in p.get("regeln", [])]
    return p


def auswerten(p, zeile):
    for typ, rx in p["_regeln"]:
        m = rx.search(zeile)
        if m:
            g = m.groupdict()
            zahl = lambda k: int(g[k]) if g.get(k) and g[k].isdigit() else None
            return {"typ": typ, "mg": zahl("mg"), "nr": zahl("melder"), "text": (g.get("text") or "").strip()}
    return {"typ": "sonstiges", "mg": None, "nr": None, "text": ""}


def merken(p, zeile):
    zeile = zeile.strip()
    if not zeile:
        return
    ts = datetime.datetime.now().isoformat(sep=" ", timespec="seconds")
    os.makedirs(os.path.join(BASIS, "mitschnitte"), exist_ok=True)
    with open(os.path.join(BASIS, "mitschnitte", ts[:10] + ".log"), "a", encoding="utf-8") as f:
        f.write("%s\t%s\n" % (ts, zeile))
    e = dict(auswerten(p, zeile), ts=ts, roh=zeile[:400])
    with lock:
        e["n"] = naechste[0]
        naechste[0] += 1
        ereignisse.append(e)
        del ereignisse[:-5000]
        zustand["zeilen"] += 1


def lesen(port, p):
    try:
        if port == "SIMULATION":
            while not stopp.is_set():
                for z in p.get("demo", []):
                    if stopp.wait(5):
                        return
                    merken(p, z)
            return
        import serial  # pyserial
        s = p.get("serial", {})
        with serial.Serial(port, baudrate=s.get("baudrate", 9600), bytesize=s.get("bytesize", 8), parity=s.get("parity", "N"),
                           stopbits=s.get("stopbits", 1), timeout=1) as ser:
            puffer = b""
            while not stopp.is_set():
                puffer += ser.read(256)
                while re.search(rb"[\r\n]", puffer):
                    z, puffer = re.split(rb"\r\n|\r|\n", puffer, maxsplit=1)
                    merken(p, z.decode(p.get("encoding", "latin-1"), "replace"))
    except ImportError:
        zustand["fehler"] = "Für echte Schnittstellen fehlt pyserial: im Eingabefenster „pip install pyserial“ ausführen."
    except Exception as e:   # Port belegt, Kabel gezogen …
        zustand["fehler"] = str(e)
    finally:
        zustand["laeuft"] = False


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def kopf(self, code, daten):
        b = json.dumps(daten, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.kopf(204, {})

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/status":
            return self.kopf(200, dict(zustand, profile=profile(), version="1.3.1"))
        if u.path == "/ports":
            try:
                from serial.tools import list_ports
                l = [{"port": p.device, "name": p.description} for p in list_ports.comports()]
            except ImportError:
                l = []
            return self.kopf(200, {"ports": l + [{"port": "SIMULATION", "name": "Demo-Zeilen aus dem Profil"}]})
        if u.path == "/ereignisse":
            try:
                seit = int(parse_qs(u.query).get("seit", ["0"])[0])
            except ValueError:
                seit = 0
            with lock:
                return self.kopf(200, {"ereignisse": [e for e in ereignisse if e["n"] > seit][:1000], "laeuft": zustand["laeuft"]})
        self.kopf(404, {"fehler": "Unbekannt"})

    def do_POST(self):
        u = urlparse(self.path)
        n = int(self.headers.get("Content-Length") or 0)
        try:
            x = json.loads(self.rfile.read(min(n, 65536)) or b"{}")
        except ValueError:
            x = {}
        if u.path == "/start":
            if zustand["laeuft"]:
                return self.kopf(409, {"fehler": "Läuft schon auf %s." % zustand["port"]})
            try:
                p = profil_laden(x.get("profil") or "beispiel")
            except Exception as e:
                return self.kopf(400, {"fehler": "Profil: %s" % e})
            stopp.clear()
            zustand.update(port=str(x.get("port") or "SIMULATION"), profil=p.get("name", ""), laeuft=True, fehler="")
            threading.Thread(target=lesen, args=(zustand["port"], p), daemon=True).start()
            return self.kopf(200, zustand)
        if u.path == "/stopp":
            stopp.set()
            return self.kopf(200, {"ok": True})
        self.kopf(404, {"fehler": "Unbekannt"})


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print("BMA Servicebuch – Schnittstellen-Helfer läuft auf http://127.0.0.1:%d (nur dieser Rechner)." % PORT)
    print("Im Servicebuch: Prüfung › Melderprüfung › Schnittstelle mithören. Beenden mit Strg+C.")
    if len(sys.argv) > 1:   # direkt starten: python mitlesen.py COM3 [profil]
        p = profil_laden(sys.argv[2] if len(sys.argv) > 2 else "beispiel")
        zustand.update(port=sys.argv[1], profil=p.get("name", ""), laeuft=True)
        threading.Thread(target=lesen, args=(sys.argv[1], p), daemon=True).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
