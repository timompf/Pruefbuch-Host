#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Geräte-Dienst (nur Python-Standardbibliothek)

Läuft auf dem Gerät selbst (in der Android-App oder auf einem Laptop) und macht zwei Dinge:
  * liefert die Oberfläche aus dem Ordner „web“ über http://127.0.0.1:<Port> aus – dadurch startet das Servicebuch auch ohne Netz und
    ohne https, und Kamera (Live-Scan) sowie Offline-Speicher stehen zur Verfügung;
  * reicht alle Anfragen unter /api/ an den eingetragenen Servicebuch-Server weiter (Abgleich, Anmeldung, Dateien, Mail).

Die Daten des Geräts liegen wie im Browser in der Oberfläche (IndexedDB), nicht in diesem Dienst. Der Dienst merkt sich nur die Adresse des
Servers (und bei https mit eigenem Zertifikat dessen Fingerabdruck) in geraet.json. Er ist nur auf diesem Gerät erreichbar (127.0.0.1).

Start am Laptop:  python geraet.py            (danach http://127.0.0.1:48715 öffnen)
                  python geraet.py --port 48715 --daten ORDNER
In der Android-App startet ihn android_main.py.
"""
import hashlib
import http.client
import json
import mimetypes
import os
import re
import socket
import ssl
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

VERSION = "1.4.0"
PORT = 48715          # fest: Der Speicher der Oberfläche hängt an Adresse und Port – ein wechselnder Port ergäbe jedes Mal ein leeres Gerät
BASIS = os.path.dirname(os.path.abspath(__file__))
TYPEN = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
         ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
         ".wasm": "application/wasm", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
         ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
CSP = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; media-src 'self' blob:; "
       "connect-src 'self' http://127.0.0.1:8765 http://localhost:8765; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
KOPF_HIN = ("Authorization", "Content-Type")
KOPF_HER = ("Content-Type", "Content-Disposition", "Content-Security-Policy", "Cache-Control")

zustand = {"web": os.path.join(BASIS, "web"), "daten": BASIS, "port": PORT}
sperre = threading.Lock()


class Fehler(Exception):
    def __init__(self, code, text, extra=None):
        super().__init__(text)
        self.code, self.text, self.extra = code, text, extra or {}


# ---------------------------------------------------------------- Einstellungen des Geräts
def cfg_pfad():
    return os.path.join(zustand["daten"], "geraet.json")


def cfg_laden():
    try:
        with open(cfg_pfad(), encoding="utf-8") as f:
            c = json.load(f)
        return c if isinstance(c, dict) else {}
    except (OSError, ValueError):
        return {}


def cfg_speichern(c):
    os.makedirs(zustand["daten"], exist_ok=True)
    tmp = cfg_pfad() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(c, f)
    os.replace(tmp, cfg_pfad())


def adresse_rein(t):
    """Eingabe oder QR-Inhalt → „http(s)://rechner:port“. ValueError bei Unbrauchbarem."""
    t = str(t or "").strip()
    if not t:
        raise ValueError("Bitte die Adresse des Servers angeben.")
    if not re.match(r"^https?://", t, re.I):
        t = "http://" + t
    u = urlparse(t)
    try:
        port = u.port
    except ValueError:
        port = -1
    if u.scheme not in ("http", "https") or not u.hostname or not re.fullmatch(r"[A-Za-z0-9.\-:]+", u.hostname) or port == -1:
        raise ValueError("Das ist keine gültige Serveradresse (Beispiel: http://servicebuch:8080).")
    if u.username or u.password:
        raise ValueError("Die Adresse darf keine Zugangsdaten enthalten.")
    return "%s://%s%s" % (u.scheme, u.hostname if ":" not in u.hostname else "[%s]" % u.hostname, ":%d" % u.port if u.port else "")


# ---------------------------------------------------------------- Verbindung zum Server
def verbinden(basis, fingerabdruck="", timeout=30):
    """HTTP(S)-Verbindung zum Server. Bei https mit hinterlegtem Fingerabdruck gilt genau dieses Zertifikat (eigene Zertifizierungsstelle oder
    selbst signiert); ohne Fingerabdruck prüft das Gerät das Zertifikat wie ein Browser."""
    u = urlparse(basis)
    if u.scheme == "https":
        if fingerabdruck:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
        else:
            ctx = ssl.create_default_context()
        c = http.client.HTTPSConnection(u.hostname, u.port or 443, timeout=timeout, context=ctx)
        c.connect()
        if fingerabdruck:
            ist = hashlib.sha256(c.sock.getpeercert(binary_form=True) or b"").hexdigest()
            if ist != fingerabdruck.lower().replace(":", ""):
                c.close()
                raise ssl.SSLError("Das Zertifikat des Servers hat sich geändert.")
        return c
    c = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=timeout)
    c.connect()
    return c


def zert_fingerabdruck(basis):
    u = urlparse(basis)
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((u.hostname, u.port or 443), timeout=8) as s:
        with ctx.wrap_socket(s, server_hostname=u.hostname) as t:
            return hashlib.sha256(t.getpeercert(binary_form=True) or b"").hexdigest()


def server_pruefen(basis, fingerabdruck=""):
    """Antwortet dort ein BMA Servicebuch? Gibt dessen Status zurück; Fehler mit verständlichem Text."""
    try:
        c = verbinden(basis, fingerabdruck, timeout=8)
        try:
            c.request("GET", "/api/status")
            r = c.getresponse()
            roh = r.read(65536)
        finally:
            c.close()
    except ssl.SSLCertVerificationError as e:
        try:
            fp = zert_fingerabdruck(basis)
        except OSError:
            fp = ""
        raise Fehler(409, "Das Zertifikat des Servers ist auf diesem Gerät nicht als vertrauenswürdig bekannt (%s). Stimmt der Fingerabdruck mit dem des Servers überein, "
                          "kann ihm dieses Gerät dauerhaft vertrauen." % (e.verify_message or "unbekannter Aussteller"), {"zertifikat": True, "fingerabdruck": fp})
    except (OSError, http.client.HTTPException) as e:
        raise Fehler(502, "Der Server ist unter %s nicht erreichbar (%s). Adresse, WLAN bzw. VPN prüfen." % (basis, e.__class__.__name__))
    try:
        x = json.loads(roh.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        x = None
    if not isinstance(x, dict) or x.get("app") != "BMA Servicebuch":
        raise Fehler(422, "Unter %s antwortet kein BMA Servicebuch." % basis)
    return x


# ---------------------------------------------------------------- Anfragen
class Handler(BaseHTTPRequestHandler):
    server_version = "BMA-Servicebuch-Geraet"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def log_message(self, f, *a):
        pass

    def antwort(self, code, daten=None, typ="application/json; charset=utf-8", extra=None):
        body = json.dumps(daten, ensure_ascii=False).encode("utf-8") if isinstance(daten, (dict, list)) else (daten or b"")
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in (extra or {"Cache-Control": "no-store"}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def body(self, limit=256 * 1048576):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise Fehler(400, "Ungültige Länge.")
        if n > limit:
            raise Fehler(413, "Die Datei ist zu groß.")
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        self.tun("GET")

    def do_HEAD(self):
        self.tun("GET")

    def do_POST(self):
        self.tun("POST")

    def do_PUT(self):
        self.tun("PUT")

    def do_DELETE(self):
        self.tun("DELETE")

    def tun(self, m):
        try:
            # nur dieses Gerät: Anfragen mit fremdem Rechnernamen (DNS-Umleitung) werden abgewiesen
            host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
            if host not in ("127.0.0.1", "localhost", "::1"):
                raise Fehler(403, "Nur auf diesem Gerät erreichbar.")
            p = unquote(urlparse(self.path).path)
            if p.startswith("/api/"):
                return self.weiter(m)
            if p.startswith("/geraet/"):
                return self.geraet(m, p[8:].strip("/"))
            if m != "GET":
                raise Fehler(405, "Nicht erlaubt.")
            return self.statisch(p)
        except Fehler as e:
            self.antwort(e.code, dict({"fehler": e.text}, **e.extra))
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:      # der Dienst darf nie hängen bleiben
            try:
                self.antwort(500, {"fehler": "Fehler im Geräte-Dienst: %s" % e.__class__.__name__})
            except Exception:
                pass

    def statisch(self, p):
        web = os.path.realpath(zustand["web"])
        if p in ("", "/"):
            p = "/index.html"
        ziel = os.path.realpath(os.path.join(web, p.lstrip("/")))
        if not ziel.startswith(web + os.sep) or not os.path.isfile(ziel):
            raise Fehler(404, "Nicht gefunden.")
        typ = TYPEN.get(os.path.splitext(ziel)[1].lower()) or mimetypes.guess_type(ziel)[0] or "application/octet-stream"
        with open(ziel, "rb") as f:
            inhalt = f.read()
        extra = {"Cache-Control": "no-cache"}
        if ziel.endswith(".html"):
            extra.update({"Content-Security-Policy": CSP, "X-Frame-Options": "DENY"})
        self.antwort(200, inhalt, typ, extra)

    def geraet(self, m, was):
        c = cfg_laden()
        if was == "status" and m == "GET":
            return self.antwort(200, {"geraet": True, "version": VERSION, "server": c.get("server") or "", "fingerabdruck": c.get("fingerabdruck") or "", "app": bool(zustand.get("app"))})
        if was == "server" and m == "POST":
            try:
                x = json.loads(self.body(65536).decode("utf-8") or "{}")
            except (ValueError, UnicodeDecodeError):
                raise Fehler(400, "Ungültige Daten.")
            if not isinstance(x, dict):
                raise Fehler(400, "Ungültige Daten.")
            if x.get("trennen"):
                with sperre:
                    cfg_speichern({})
                return self.antwort(200, {"ok": True, "server": ""})
            try:
                basis = adresse_rein(x.get("url"))
            except ValueError as e:
                raise Fehler(400, str(e))
            fp = re.sub(r"[^0-9a-f]", "", str(x.get("fingerabdruck") or "").lower()) if x.get("vertrauen") else ""
            if fp and len(fp) != 64:
                raise Fehler(400, "Ungültiger Fingerabdruck.")
            st = server_pruefen(basis, fp)
            with sperre:
                cfg_speichern({"server": basis, "fingerabdruck": fp, "kennung": st.get("kennung") or ""})
            return self.antwort(200, {"ok": True, "server": basis, "version": st.get("version"), "eingerichtet": bool(st.get("eingerichtet")), "gewechselt": bool(c.get("kennung") and st.get("kennung") and c["kennung"] != st["kennung"])})
        raise Fehler(404, "Unbekannte Anfrage.")

    def weiter(self, m):
        """Anfrage unter /api/ unverändert an den Server reichen. Ist er nicht erreichbar: 502 mit Kennzeichen – die Oberfläche arbeitet dann offline weiter."""
        c = cfg_laden()
        offline = {"Cache-Control": "no-store", "X-Servicebuch-Geraet": "offline"}
        if not c.get("server"):
            return self.antwort(502, {"fehler": "Es ist noch kein Server eingetragen."}, extra=dict(offline, **{"X-Servicebuch-Geraet": "kein-server"}))
        body = self.body()
        gross = len(body) > 1048576 or "/import/" in self.path or "/mail/" in self.path or "/dateien" in self.path
        try:
            v = verbinden(c["server"], c.get("fingerabdruck") or "", timeout=300 if gross else 30)
            try:
                kopf = {k: self.headers[k] for k in KOPF_HIN if self.headers.get(k)}
                v.request(m if self.command != "HEAD" else "HEAD", self.path, body=body or None, headers=kopf)
                r = v.getresponse()
                daten = r.read()
            finally:
                v.close()
        except (OSError, http.client.HTTPException) as e:
            return self.antwort(502, {"fehler": "Keine Verbindung zum Server (%s)." % e.__class__.__name__}, extra=offline)
        self.send_response(r.status)
        for k in KOPF_HER:
            if r.getheader(k):
                self.send_header(k, r.getheader(k))
        self.send_header("Content-Length", str(len(daten)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(daten)


class Dienst(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start(daten=None, web=None, port=None, app=False):
    """Dienst im Hintergrund starten; liefert den Port. Der Port ist fest (siehe PORT); ist er belegt, wird das gemeldet."""
    if daten:
        zustand["daten"] = daten
    if web:
        zustand["web"] = web
    zustand["app"] = app
    p = int(port or PORT)
    d = Dienst(("127.0.0.1", p), Handler)
    zustand["port"] = d.server_address[1]
    threading.Thread(target=d.serve_forever, daemon=True).start()
    zustand["dienst"] = d
    return zustand["port"]


def main():
    a = sys.argv[1:]
    port = int(a[a.index("--port") + 1]) if "--port" in a else PORT
    daten = a[a.index("--daten") + 1] if "--daten" in a else BASIS
    p = start(daten=daten, port=port)
    print("BMA Servicebuch – Geräte-Dienst %s: http://127.0.0.1:%d (Strg+C beendet)" % (VERSION, p))
    c = cfg_laden()
    print("Server: %s" % (c.get("server") or "noch nicht eingetragen – beim ersten Öffnen im Browser angeben"))
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
