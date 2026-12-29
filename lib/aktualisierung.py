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
import hashlib
import json
import os
import re
import stat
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


def oeffnen(url):
    """Verbindung zu GitHub, nur https mit geprüftem Zertifikat. Gesendet wird nichts über diese Installation."""
    if not adresse_erlaubt(url):
        raise UpdateFehler("Unerwartete Adresse für Updates.")
    return urllib.request.build_opener(_Weiter).open(urllib.request.Request(url, headers={"User-Agent": "Servicebuch-Update"}), timeout=30)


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
        raise UpdateFehler("GitHub antwortet mit Fehler %d." % e.code)
    except OSError:
        raise UpdateFehler("GitHub ist nicht erreichbar.")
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


def laden(info, art, ordner, installiert):
    """Datei zu geprüften Angaben (suchen) laden → Pfad. Größe und SHA-256 müssen stimmen, sonst bleibt nichts liegen.
    ordner darf nur für den beschreibbar sein, der danach installiert – sonst ließe sich die Datei nach der Prüfung austauschen."""
    if not neuer(info["version"], installiert):
        raise UpdateFehler("Version %s ist nicht neuer als die installierte %s." % (info["version"], installiert))
    soll, ziel = info["dateien"][art], os.path.join(ordner, DATEIEN[art][1] % info["version"])
    teil, h, n = ziel + ".teil", hashlib.sha256(), 0
    if os.path.lexists(teil):
        os.remove(teil)
    try:
        with oeffnen(datei_adresse(art, info["version"])) as r, open(os.open(teil, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o600), "wb") as f:
            while True:
                b = r.read(1 << 16)
                if not b:
                    break
                n += len(b)
                if n > soll["groesse"]:
                    break
                h.update(b)
                f.write(b)
            f.flush()
            os.fsync(f.fileno())
        if n != soll["groesse"] or h.hexdigest() != soll["sha256"]:
            raise UpdateFehler("Die geladene Datei stimmt nicht mit der freigegebenen überein. Sie wurde gelöscht.")
        os.replace(teil, ziel)
        return ziel
    except OSError as e:
        raise UpdateFehler("Das Update ließ sich nicht laden (%s)." % e)
    finally:
        if os.path.lexists(teil):
            os.remove(teil)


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
