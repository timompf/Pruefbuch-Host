#!/usr/bin/env python3
"""BMA Servicebuch – Start im Container (Docker, Podman, NAS)

Das Programm steckt im Image und wird bei jedem Update ersetzt. Alles Bleibende liegt im Volume /daten: Datenbank, Dateien, Sicherungen,
Zertifikat und einstellungen.json. Vor dem ersten Start einer neuen Version wird die Datenbank nach /daten/vor-update kopiert.

  start.py [server]                 Server
  start.py admin                    Administrator anlegen oder Passwort neu setzen
  start.py entschluesseln DATEI     verschlüsselte Sicherung lesbar machen
  start.py zurueck                  nach einem gescheiterten Update die Datenbank von vorher zurückholen (ruft docker/aktualisieren.sh auf)
  start.py gesund                   Rückgabe 0, wenn der Server antwortet (HEALTHCHECK)

Umgebung (setzt docker-compose.yml aus der Datei .env): SB_ADRESSE, SB_PORT, SB_HTTPS_PORT – wie der Server von außen erreichbar ist (Kopplungs-QR);
PUID, PGID – Besitzer der Dateien in /daten.
"""
import json
import os
import re
import shutil
import sqlite3
import ssl
import sys
import time
import urllib.request

PROGRAMM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDNER = os.environ.get("SB_ORDNER") or "/daten"      # SB_ORDNER, SB_INNEN*: nur für Tests ohne Container
ABLAGE = os.environ.get("SB_ABLAGE") or "/update"      # nur lesbar: Stand der automatischen Updates
PORT, HTTPS_PORT = int(os.environ.get("SB_INNEN") or 8080), int(os.environ.get("SB_INNEN_HTTPS") or 8443)
SICHERUNGEN = 3                                       # so viele Datenbanken „vor dem Update“ bleiben liegen


class Meldung(Exception):
    """Verständliche Meldung für das Protokoll des Containers."""


def lesen(datei):
    try:
        with open(datei, encoding="utf-8-sig") as f:
            d = json.load(f)
    except FileNotFoundError:
        return {}
    except ValueError as e:
        raise Meldung("%s ist fehlerhaft (%s). Bitte berichtigen oder die Datei löschen, dann entsteht sie neu." % (datei, e))
    if not isinstance(d, dict):
        raise Meldung("%s ist fehlerhaft (kein JSON-Objekt)." % datei)
    return d


def schreiben(datei, d):
    with open(datei + ".neu", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    os.replace(datei + ".neu", datei)


# ---------------------------------------------------------------- Umgebung
def zahl(name, vorgabe, von, bis):
    t = (os.environ.get(name) or "").strip()
    if not t:
        return vorgabe
    if not re.fullmatch(r"\d{1,10}", t) or not von <= int(t) <= bis:
        raise Meldung("%s=%s ist ungültig: erwartet wird eine Zahl von %d bis %d." % (name, t, von, bis))
    return int(t)


def aussen():
    """Adresse und Ports, unter denen die Geräte den Server erreichen. Im Container selbst sind sie nicht zu ermitteln."""
    a = (os.environ.get("SB_ADRESSE") or "").strip()
    if a and not re.fullmatch(r"[A-Za-z0-9.\-]{1,253}", a):
        raise Meldung("SB_ADRESSE=%s ist ungültig: nur IP-Adresse oder Name eintragen, ohne http:// und ohne Port (z. B. 192.168.1.10)." % a)
    return {"container": True, "aussen_adresse": a, "aussen_port": zahl("SB_PORT", PORT, 1, 65535), "aussen_https_port": zahl("SB_HTTPS_PORT", HTTPS_PORT, 1, 65535)}


# ---------------------------------------------------------------- Rechte
def rechte_abgeben():
    """Als root gestartet: /daten dem Benutzer PUID:PGID geben und als dieser weiterlaufen. Mit „user:“ gestartet: nichts zu tun."""
    os.umask(0o077)
    if os.getuid() == 0:
        uid, gid = zahl("PUID", 1000, 0, 2**31), zahl("PGID", 1000, 0, 2**31)
        try:
            for w, ordner, dateien in os.walk(ORDNER):
                for p in [w] + [os.path.join(w, x) for x in ordner + dateien]:
                    s = os.lstat(p)
                    if (s.st_uid, s.st_gid) != (uid, gid):
                        os.lchown(p, uid, gid)
        except OSError as e:           # manche Netzlaufwerke erlauben keinen Besitzerwechsel; ob es trotzdem geht, zeigt der Schreibtest
            print("Hinweis: Besitzer in %s nicht änderbar (%s)." % (ORDNER, e), flush=True)
        os.setgroups([])
        os.setgid(gid)
        os.setuid(uid)
    os.environ["HOME"] = "/tmp"        # Chromium legt dort Arbeitsdateien an
    probe = os.path.join(ORDNER, ".schreibtest")
    try:
        with open(probe, "w"):
            pass
        os.remove(probe)
    except OSError as e:
        raise Meldung("Der Datenordner ist für Benutzer %d:%d nicht beschreibbar (%s). Bitte die Rechte des Ordners prüfen oder PUID und PGID "
                      "auf seinen Besitzer setzen." % (os.getuid(), os.getgid(), e))


# ---------------------------------------------------------------- Update
def version():
    with open(os.path.join(PROGRAMM, "server.py"), encoding="utf-8") as f:
        return re.search(r'^VERSION = "([^"]+)"', f.read(), re.M).group(1)


def _zahlen(v):
    return tuple(int(x) for x in re.findall(r"\d+", str(v))[:3])


def update_vorbereiten(neu):
    """Vor dem ersten Start einer neuen Version die Datenbank sichern. Eine ältere Version startet nicht auf neueren Daten."""
    merker, db = os.path.join(ORDNER, "installation.json"), os.path.join(ORDNER, "servicebuch.db")
    alt = lesen(merker).get("version")
    if alt == neu:
        return None
    if alt and _zahlen(alt) > _zahlen(neu):
        raise Meldung("Die Daten stammen von Version %s, dieses Image enthält die ältere Version %s. Bitte die neuere Version verwenden." % (alt, neu))
    ziel = None
    if os.path.exists(db):
        d = os.path.join(ORDNER, "vor-update")
        os.makedirs(d, exist_ok=True)
        ziel = os.path.join(d, "%s_%s.db" % (time.strftime("%Y%m%d-%H%M%S"), alt or "unbekannt"))
        q, z = sqlite3.connect(db, timeout=30), sqlite3.connect(ziel + ".neu")
        try:
            q.backup(z)                # samt Änderungen aus der WAL-Datei
        finally:
            z.close()
            q.close()
        os.replace(ziel + ".neu", ziel)
        for x in sorted(f for f in os.listdir(d) if f.endswith(".db"))[:-SICHERUNGEN]:
            os.remove(os.path.join(d, x))
        print("Neue Version %s: Datenbank vorher gesichert (%s)." % (neu, ziel), flush=True)
    schreiben(merker, {"version": neu, "vorher": alt, "sicherung": ziel})
    return ziel


def zurueck():
    """Diese (vorige) Version läuft gleich wieder: Datenbank von vor dem Update einsetzen, falls die neue sie schon angefasst hat."""
    merker, db = os.path.join(ORDNER, "installation.json"), os.path.join(ORDNER, "servicebuch.db")
    s = lesen(merker)
    if s.get("vorher") != version() or s.get("version") == version():
        return False
    sich = os.path.join(ORDNER, "vor-update", os.path.basename(str(s.get("sicherung") or "")))
    if os.path.isfile(sich):
        for e in ("-wal", "-shm"):
            if os.path.exists(db + e):
                os.remove(db + e)
        shutil.copyfile(sich, db + ".neu")
        os.replace(db + ".neu", db)
        print("Datenbank von vor dem Update zurückgeholt (%s)." % sich, flush=True)
    schreiben(merker, {"version": s["vorher"]})
    return True


# ---------------------------------------------------------------- Start
FEST = ("adresse", "port", "https_port", "web", "daten")      # gibt der Container vor; in einstellungen.json hätten sie keine Wirkung


def server_modul():
    """server.py mit /daten/einstellungen.json. Ports und Ordner im Container stehen fest, nach außen legt sie docker-compose.yml fest."""
    datei = os.path.join(ORDNER, "einstellungen.json")
    if not os.path.exists(datei):
        schreiben(datei, {k: v for k, v in lesen(os.path.join(PROGRAMM, "einstellungen.json")).items() if k not in FEST})
    e = lesen(datei)
    e.update(aussen(), adresse="0.0.0.0", port=PORT, https_port=HTTPS_PORT, web="web", daten=ORDNER)
    sys.path.insert(0, PROGRAMM)
    import server
    server.einstellungen_laden = lambda: dict(server.STANDARD, **e)
    server.UPDATE.update(art="docker", ordner=ORDNER, stand=os.path.join(ABLAGE, "stand.json"), takt=os.path.join(ABLAGE, "takt"))      # docker/aktualisieren.sh
    return server


def gesund():
    tls = ssl.create_default_context()
    tls.check_hostname, tls.verify_mode = False, ssl.CERT_NONE        # nur 127.0.0.1, eigenes Zertifikat
    auf = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPSHandler(context=tls))
    for art in ("http", "https"):
        try:
            with auf.open("%s://127.0.0.1:%d/api/status" % (art, PORT), timeout=4) as r:
                return r.status == 200
        except (OSError, ValueError):
            pass
    return False


def main(a):
    was = a[0] if a else "server"
    if was == "gesund":
        return 0 if gesund() else 1
    if was not in ("server", "admin", "entschluesseln", "zurueck") or (was == "entschluesseln") != (len(a) == 2):
        print(__doc__)
        return 2
    try:
        rechte_abgeben()
        if was == "zurueck":
            zurueck()
            return 0
        s = server_modul()
        update_vorbereiten(version())
        if was == "server" and not s.einstellungen_laden()["aussen_adresse"]:
            print("Hinweis: SB_ADRESSE ist nicht gesetzt. Zum Koppeln von Geräten die IP-Adresse dieses Rechners eintragen (Datei .env).", flush=True)
    except Meldung as e:
        print("BMA Servicebuch: %s" % e, file=sys.stderr, flush=True)
        return 1
    sys.argv = ["server.py"] + {"server": [], "admin": ["--admin"], "entschluesseln": ["--entschluesseln"] + a[1:]}[was]
    s.main()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
