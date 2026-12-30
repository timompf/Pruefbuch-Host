# -*- coding: utf-8 -*-
"""BMA Servicebuch – neue Versionen auf GitHub finden, prüfen und laden (nur Python-Standardbibliothek)

Das Repository ist öffentlich, GitHub selbst gilt hier als nicht vertrauenswürdig: Eine Version zählt erst, wenn die Datei update.json ihres
Releases mit einem der Schlüssel in SCHLUESSEL unterschrieben ist (Ed25519). Sie nennt je Installationsart Name, Größe und SHA-256.
Unterschrieben wird nur nach der Freigabe durch den Auftraggeber (.github/workflows/release.yml, docs/UPDATE-FREIGABE.md).

Regeln: ohne gültige Unterschrift kein Hinweis und kein Laden; nie eine gleiche oder ältere Version; Adressen und Dateinamen bildet das Programm
selbst, update.json kann keine vorgeben. Diese Regeln sind weder über Einstellungen noch über Umgebungsvariablen abschaltbar.
"""
import base64
import binascii
import errno
import hashlib
import http.client
import json
import os
import re
import socket
import ssl
import stat
import time
import urllib.error
import urllib.parse
import urllib.request

# Öffentliche Schlüssel (hex), erzeugt mit tools/update_schluessel.sh: erst der aktive, dann die Reserve. Leer = Update-Prüfung aus.
SCHLUESSEL = [
    "62a8bab017e13b084af28cc33428ae794a57d512954b781a77d196229eb9638d",      # aktiv (28.12.2026)
    "f473c074ada4f33732ed15377113add7e44db3907fe7227a0b0993138e997298",      # Reserve (28.12.2026)
]

ZWECK = b"BMA-Servicebuch-Update-1\n"       # steht vor den unterschriebenen Daten: Eine Unterschrift für etwas anderes gilt hier nie
HOST, APP = "https://github.com/timompf/Pruefbuch-Host", "https://github.com/timompf/pruefbuch-android"
QUELLE = HOST + "/releases/latest/download/update.json"
DATEIEN = {
    "zip": (HOST, "BMA-Servicebuch-%s.zip"),
    "msi": (HOST, "BMA-Servicebuch-%s-windows-x64.msi"),
    "run": (HOST, "BMA-Servicebuch-Server-%s-linux-x86_64.run"),
    "flatpak": (HOST, "BMA-Servicebuch-Laptop-%s-linux-x86_64.flatpak"),
    "apk": (APP, "BMA-Servicebuch-%s.apk"),
}
MAX_INFO, MAX_DATEI = 64 * 1024, 400 * 1024 * 1024
VERSION_OK = re.compile(r"(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})", re.A)


class UpdateFehler(Exception):
    """Verständliche Meldung für den Administrator."""


class Unterbrochen(UpdateFehler):
    """Die Verbindung fehlt oder ist abgerissen; später noch einmal versuchen lohnt sich."""


class Laeuft(Exception):
    """Die Installation läuft nach dem Ende dieses Programms weiter (Windows); das Ergebnis stellt der nächste Durchlauf fest."""


class KeineFreigabe(UpdateFehler):
    """Am Release hängt (noch) keine update.json."""


# ---------------------------------------------------------------- Ed25519 prüfen (RFC 8032, 5.1.7)
# Eigene Fassung, weil der Server ohne Zusatzpakete läuft. Verarbeitet nur öffentliche Werte; unterschrieben wird hier nie.
_P = 2 ** 255 - 19
_L = 2 ** 252 + 27742317777372353535851937790883648493
_D = -121665 * pow(121666, _P - 2, _P) % _P
_W = pow(2, (_P - 1) // 4, _P)


def _plus(a, b):
    k, l = (a[1] - a[0]) * (b[1] - b[0]) % _P, (a[1] + a[0]) * (b[1] + b[0]) % _P
    m, n = 2 * a[3] * b[3] * _D % _P, 2 * a[2] * b[2] % _P
    e, f, g, h = l - k, n - m, n + m, l + k
    return e * f % _P, g * h % _P, f * g % _P, e * h % _P


def _mal(s, q):
    r = (0, 1, 1, 0)
    while s:
        if s & 1:
            r = _plus(r, q)
        q = _plus(q, q)
        s >>= 1
    return r


def _gleich(a, b):
    return (a[0] * b[2] - b[0] * a[2]) % _P == 0 and (a[1] * b[2] - b[1] * a[2]) % _P == 0


def _punkt(b):
    y = int.from_bytes(b, "little")
    vz, y = y >> 255, y & ((1 << 255) - 1)
    if y >= _P:
        return None
    x2 = (y * y - 1) * pow(_D * y * y + 1, _P - 2, _P) % _P
    x = pow(x2, (_P + 3) // 8, _P)
    if (x * x - x2) % _P:
        x = x * _W % _P
    if (x * x - x2) % _P or (x == 0 and vz):
        return None
    if x & 1 != vz:
        x = _P - x
    return x, y, 1, x * y % _P


_B = _punkt((4 * pow(5, _P - 2, _P) % _P).to_bytes(32, "little"))


def ed25519_gueltig(schluessel, daten, unterschrift):
    if len(schluessel) != 32 or len(unterschrift) != 64:
        return False
    a, r, s = _punkt(schluessel), _punkt(unterschrift[:32]), int.from_bytes(unterschrift[32:], "little")
    if a is None or r is None or s >= _L or _gleich(_mal(8, a), (0, 1, 1, 0)):     # auch keine Schlüssel kleiner Ordnung
        return False
    h = int.from_bytes(hashlib.sha512(unterschrift[:32] + schluessel + daten).digest(), "little") % _L
    return _gleich(_mal(s, _B), _plus(r, _mal(h, a)))


# ---------------------------------------------------------------- update.json
def zahlen(version):
    m = VERSION_OK.fullmatch(version) if isinstance(version, str) else None
    if not m:
        raise UpdateFehler("Die Update-Angaben sind ungültig (Version).")
    return tuple(int(x) for x in m.groups())


def neuer(a, b):
    return zahlen(a) > zahlen(b)


def packen(daten, unterschrift):
    """Inhalt von update.json: unterschriebene Daten und Unterschrift in einer Datei, damit beide immer zusammenpassen."""
    return json.dumps({"daten": base64.b64encode(daten).decode(), "unterschrift": base64.b64encode(unterschrift).decode()}).encode()


def lesen(roh):
    """update.json prüfen → {"version", "datum", "neuerungen", "dateien": {art: {"groesse", "sha256"}}}. Erst die Unterschrift, dann der Inhalt."""
    if not SCHLUESSEL:
        raise UpdateFehler("In dieser Version ist kein Schlüssel für Updates hinterlegt.")
    try:
        h = json.loads(roh)
        daten, u = base64.b64decode(h["daten"], validate=True), base64.b64decode(h["unterschrift"], validate=True)
    except (ValueError, KeyError, TypeError, RecursionError, binascii.Error):
        raise UpdateFehler("Die Update-Angaben sind nicht lesbar.")
    if not any(ed25519_gueltig(bytes.fromhex(k), ZWECK + daten, u) for k in SCHLUESSEL):
        raise UpdateFehler("Die Unterschrift der Update-Angaben ist ungültig. Es wird nichts installiert.")
    return inhalt_pruefen(daten)


def inhalt_pruefen(daten):
    try:
        d = json.loads(daten)
        v, datum, neu, dateien = d["version"], d["datum"], d["neuerungen"], d["dateien"]
        zahlen(v)
        gut = (isinstance(datum, str) and re.fullmatch(r"\d{4}-\d\d-\d\d", datum, re.A)
               and isinstance(neu, list) and len(neu) <= 30 and all(isinstance(x, str) and len(x) <= 300 for x in neu)
               and isinstance(dateien, dict) and set(dateien) == set(DATEIEN)
               and all(type(x["groesse"]) is int and 0 < x["groesse"] <= MAX_DATEI and re.fullmatch(r"[0-9a-f]{64}", x["sha256"]) for x in dateien.values()))
    except (ValueError, KeyError, TypeError, RecursionError):
        gut = False
    if not gut:
        raise UpdateFehler("Die Update-Angaben sind ungültig.")
    return {"version": v, "datum": datum, "neuerungen": neu, "dateien": {k: {"groesse": x["groesse"], "sha256": x["sha256"]} for k, x in dateien.items()}}


# ---------------------------------------------------------------- Netz
def adresse_erlaubt(url):
    u = urllib.parse.urlsplit(url)
    return u.scheme == "https" and u.port in (None, 443) and not u.username and \
        (u.hostname == "github.com" or (u.hostname or "").endswith(".githubusercontent.com"))


class _Weiter(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not adresse_erlaubt(newurl):
            raise UpdateFehler("GitHub leitet auf eine unerwartete Adresse um. Abgebrochen.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def netz_text(e):
    """Woran es lag, in Worten, die dem Benutzer weiterhelfen."""
    if isinstance(e, urllib.error.HTTPError):
        if e.code in (403, 429):
            return "GitHub begrenzt gerade die Abrufe aus diesem Netz. Bitte später noch einmal versuchen."
        return "GitHub hat gerade eine Störung (Fehler %d). Bitte später noch einmal versuchen." % e.code if e.code >= 500 else "GitHub antwortet mit Fehler %d." % e.code
    if isinstance(e, urllib.error.URLError) and isinstance(e.reason, BaseException):
        e = e.reason
    if isinstance(e, ssl.SSLCertVerificationError):
        return "Die sichere Verbindung zu GitHub kam nicht zustande. Bitte Datum und Uhrzeit des Geräts prüfen. Auch ein Filter im Netz kann die Ursache sein."
    if isinstance(e, TimeoutError):            # auch socket.timeout
        return "GitHub antwortet nicht rechtzeitig. Die Internetverbindung ist langsam oder unterbrochen."
    if isinstance(e, socket.gaierror) or getattr(e, "errno", None) in (errno.ENETUNREACH, errno.EHOSTUNREACH, errno.ENETDOWN):
        return "Keine Verbindung ins Internet. Bitte WLAN oder mobile Daten prüfen."
    if isinstance(e, ConnectionRefusedError):
        return "Dieses Netz lässt keine Verbindung zu GitHub zu."
    return "Die Verbindung zu GitHub ist abgerissen."


def oeffnen(url, ab=0):
    """Verbindung zu GitHub, nur https mit geprüftem Zertifikat. Gesendet wird nichts über diese Installation. ab: erst ab diesem Byte."""
    if not adresse_erlaubt(url):
        raise UpdateFehler("Unerwartete Adresse für Updates.")
    return urllib.request.build_opener(_Weiter).open(urllib.request.Request(url, headers=dict({"User-Agent": "Servicebuch-Update"}, **({"Range": "bytes=%d-" % ab} if ab else {}))), timeout=30)


def holen(version=None):
    """update.json der neuesten bzw. einer bestimmten Version, ungeprüft."""
    if version is not None:
        zahlen(version)
    try:
        with oeffnen(QUELLE if version is None else "%s/releases/download/v%s/update.json" % (HOST, version)) as r:
            roh = r.read(MAX_INFO + 1)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            raise KeineFreigabe("Es ist noch keine Version für Updates freigegeben.")
        raise Unterbrochen(netz_text(e))
    except (OSError, http.client.HTTPException) as e:
        raise Unterbrochen(netz_text(e))
    if len(roh) > MAX_INFO:
        raise UpdateFehler("Die Update-Angaben sind zu groß.")
    return roh


def suchen():
    """Neueste freigegebene Version (geprüft)."""
    return lesen(holen())


def datei_adresse(art, version):
    zahlen(version)
    basis, name = DATEIEN[art]
    return "%s/releases/download/v%s/%s" % (basis, version, name % version)


warten = time.sleep
PAUSEN = (2, 5, 10)             # Sekunden bis zum nächsten Versuch; zählt neu, sobald wieder etwas ankommt


def laden(info, art, ordner, installiert, weiter=False, melden=None):
    """Datei zu geprüften Angaben (suchen) laden → Pfad. Größe und SHA-256 müssen stimmen, sonst bleibt nichts liegen.
    ordner darf nur für den beschreibbar sein, der danach installiert – sonst ließe sich die Datei nach der Prüfung austauschen.
    weiter: nach einem Abriss an der Stelle weiterladen und den Rest (.teil) für den nächsten Aufruf liegen lassen; geprüft wird immer die ganze Datei.
    melden(phase, geladen): "laedt", "wartet" (Verbindung weg, nächster Versuch folgt), "prueft"."""
    if not neuer(info["version"], installiert):
        raise UpdateFehler("Version %s ist nicht neuer als die installierte %s." % (info["version"], installiert))
    soll, ziel = info["dateien"][art], os.path.join(ordner, DATEIEN[art][1] % info["version"])
    teil, gesamt, sage = ziel + ".teil", soll["groesse"], melden or (lambda phase, n: None)
    rest = False
    try:
        if os.path.lexists(teil) and not (weiter and stat.S_ISREG(os.lstat(teil).st_mode) and os.path.getsize(teil) <= gesamt):
            os.remove(teil)
        with open(os.open(teil, os.O_RDWR | os.O_CREAT | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0), 0o600), "r+b") as f:
            n = f.seek(0, os.SEEK_END)
            leer = 0                                    # Versuche hintereinander, bei denen nichts ankam
            while n < gesamt:
                sage("laedt", n)
                vorher, grund = n, None
                try:
                    with (oeffnen(datei_adresse(art, info["version"]), n) if n else oeffnen(datei_adresse(art, info["version"]))) as r:
                        if n and getattr(r, "status", 200) != 206:      # GitHub schickt alles statt des Rests
                            n = vorher = 0
                            f.seek(0)
                            f.truncate()
                        while n <= gesamt:
                            b = r.read(1 << 16)
                            if not b:
                                break
                            try:
                                f.write(b)
                            except OSError as e:
                                raise _Ablage(e)
                            n += len(b)
                            sage("laedt", min(n, gesamt))
                except urllib.error.HTTPError as e:
                    if e.code not in (403, 429) and e.code < 500:
                        raise UpdateFehler(netz_text(e))
                    grund = netz_text(e)
                except (OSError, http.client.HTTPException) as e:
                    grund = netz_text(e)
                if n > gesamt or not weiter and grund is None:
                    break
                if n < gesamt:
                    leer = leer + 1 if n <= vorher else 0
                    if not weiter or leer >= len(PAUSEN):
                        rest = weiter
                        raise Unterbrochen(grund or "Die Verbindung zu GitHub ist abgerissen.")
                    sage("wartet", n)
                    warten(PAUSEN[leer])
            sage("prueft", min(n, gesamt))
            f.flush()
            os.fsync(f.fileno())
            f.seek(0)
            h = hashlib.sha256()
            for b in iter(lambda: f.read(1 << 20), b""):
                h.update(b)
        if n != gesamt or h.hexdigest() != soll["sha256"]:
            raise UpdateFehler("Die geladene Datei stimmt nicht mit der freigegebenen überein. Sie wurde gelöscht.")
        os.replace(teil, ziel)
        return ziel
    except (_Ablage, OSError) as e:
        e = e.args[0] if isinstance(e, _Ablage) else e
        raise UpdateFehler("Auf diesem Gerät ist zu wenig Speicher frei. Nötig sind %d MB." % (gesamt // 1000000 + 1) if e.errno == errno.ENOSPC else "Das Update ließ sich nicht speichern (%s)." % e)
    finally:
        if not rest and os.path.lexists(teil):
            os.remove(teil)


class _Ablage(Exception):
    """Schreiben auf die eigene Platte schlug fehl (kein Netzfehler)."""


def fremd_lesen(datei, grenze=8192):
    """JSON aus einer fremden Hand: keine Verweise, keine Geräte oder Pipes, begrenzte Größe."""
    try:
        f = os.open(datei, os.O_RDONLY | sum(getattr(os, k, 0) for k in ("O_NOFOLLOW", "O_NONBLOCK", "O_CLOEXEC", "O_BINARY")))
    except OSError:
        return {}
    try:
        s = os.fstat(f)
        if not stat.S_ISREG(s.st_mode) or s.st_size > grenze:
            return {}
        d = json.loads(os.read(f, grenze))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError, RecursionError):
        return {}
    finally:
        os.close(f)


# ---------------------------------------------------------------- Wann einspielen? (gemeinsam für ZIP und installation/einspielen.py)
UHR = re.compile(r"([01]\d|2[0-3]):[0-5]\d", re.A)
STANDARD = {"modus": "auto", "von": "02:00", "bis": "04:00", "jetzt": ""}


def wunsch_pruefen(d):
    """Einstellungen des Administrators. Unbekanntes wird verworfen; kaputte Angaben heißen „nur melden“, nie „einspielen“."""
    d = d if isinstance(d, dict) else {}
    w = {"modus": "auto" if d.get("modus") == "auto" else "melden", "jetzt": ""}
    for k in ("von", "bis"):
        w[k] = d[k] if isinstance(d.get(k), str) and UHR.fullmatch(d[k]) else STANDARD[k]
    if isinstance(d.get("jetzt"), str) and re.fullmatch(r"[0-9a-f]{16}", d["jetzt"]):
        w["jetzt"] = d["jetzt"]
    return w


def faellig(w, stand, zeit):
    """'jetzt' (Knopf, je Druck einmal), 'nacht' (im Zeitfenster, einmal je Tag) oder None."""
    if w["jetzt"] and w["jetzt"] != stand.get("wunsch"):
        return "jetzt"
    uhr = zeit.strftime("%H:%M")
    drin = w["von"] <= uhr < w["bis"] if w["von"] < w["bis"] else uhr >= w["von"] or uhr < w["bis"]
    return "nacht" if w["modus"] == "auto" and drin and stand.get("gesucht") != zeit.date().isoformat() else None


def durchlauf(w, stand, zeit, installiert, einspielen, merken):
    """Ein Durchlauf: suchen und einspielen(info, beginnt). einspielen ruft beginnt() nach dem Laden auf: Ab da gilt der Versuch als gescheitert, bis er gelingt
    (auch bei Stromausfall). Eine gescheiterte Version kommt nachts nicht wieder an die Reihe, nur auf Knopfdruck; ein abgebrochener Download schon."""
    was = faellig(w, stand, zeit)
    if not was:
        return stand
    davor, stand = stand, dict(stand, wunsch=w["jetzt"], zeit=zeit.isoformat(timespec="seconds"))
    if was == "nacht":
        stand["gesucht"] = zeit.date().isoformat()
    try:
        info = suchen()
        v = info["version"]
        if not neuer(v, installiert):
            stand.update(ergebnis="aktuell", version=installiert, text="")
        elif was == "nacht" and stand.get("gescheitert") == v:
            stand["zeit"] = davor.get("zeit")
        else:
            def beginnt():
                stand["gescheitert"] = v
                merken(stand)

            stand.update(ergebnis="laeuft", version=v, text="")
            merken(stand)
            einspielen(info, beginnt)
            stand.update(ergebnis="ok", gescheitert="")
    except Laeuft as e:
        stand["pid"] = e.args[0]
    except KeineFreigabe:
        stand.update(ergebnis="aktuell", version=installiert, text="")
    except UpdateFehler as e:
        stand.update(ergebnis="fehler", text=str(e))
    except OSError as e:
        stand.update(ergebnis="fehler", text="Das Update ließ sich nicht einspielen (%s)." % e)
    merken(stand)
    return stand
