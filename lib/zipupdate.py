# -*- coding: utf-8 -*-
"""BMA Servicebuch – Update eines Servers, der aus dem ZIP-Ordner läuft (28.12.2026)

Laden und prüfen (aktualisierung.py), daneben entpacken, mit einer Kopie der Datenbank probeweise starten, dann die Programmdateien tauschen und neu starten.
Daten und einstellungen.json bleiben unberührt; die bisherigen Programmdateien liegen danach in „vorherige-version“.
"""
import json
import os
import re
import shutil
import socket
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time
import urllib.request
import zipfile

import aktualisierung as U

WURZEL = "BMA-Servicebuch/"
NEU, ALT = ".update-neu", "vorherige-version"
BLEIBT = {"einstellungen.json", "daten", "geraet-daten", ".env", ".update", NEU, ALT}
NEUSTART = 75                   # Rückgabe an „Server starten.cmd“: noch einmal starten
MAX_AUSGEPACKT, MAX_EINTRAEGE = 1 << 30, 20000


def moeglich(basis, cfg):
    """Darf und kann sich dieser Ordner selbst aktualisieren? Nicht: Container, Installation, Git-Arbeitskopie, schreibgeschützter Ordner."""
    return not (cfg.get("container") or cfg.get("geraet") or os.path.exists(os.path.join(basis, ".git")) or os.path.exists(os.path.join(basis, "installiert.py"))) \
        and os.path.isfile(os.path.join(basis, "LIES MICH.txt")) and all(os.access(p, os.W_OK) for p in (basis, os.path.join(basis, "lib"), os.path.join(basis, "web"))) \
        and (os.name != "nt" or os.environ.get("SB_STARTER") == "1")


def entpacken(datei, ziel, version):
    with zipfile.ZipFile(datei) as z:
        L = z.infolist()
        if len(L) > MAX_EINTRAEGE or sum(i.file_size for i in L) > MAX_AUSGEPACKT:
            raise U.UpdateFehler("Das Update ist unerwartet groß.")
        for i in L:
            t = i.filename[len(WURZEL):].rstrip("/").split("/")
            if not i.filename.startswith(WURZEL) or "\\" in i.orig_filename or ":" in i.filename or "\0" in i.orig_filename \
                    or stat.S_ISLNK(i.external_attr >> 16) or (i.filename != WURZEL and any(x in ("", ".", "..") for x in t)):
                raise U.UpdateFehler("Das Update enthält einen unzulässigen Dateinamen.")
        for i in L:
            p = os.path.join(ziel, *i.filename[len(WURZEL):].split("/"))
            if i.is_dir():
                os.makedirs(p, exist_ok=True)
                continue
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with z.open(i) as q, open(p, "wb") as f:
                shutil.copyfileobj(q, f)
            if (i.external_attr >> 16) & 0o100:
                os.chmod(p, 0o755)
    try:
        with open(os.path.join(ziel, "server.py"), encoding="utf-8") as f:
            v = re.search(r'^VERSION = "([^"]+)"', f.read(), re.M).group(1)
    except (OSError, AttributeError):
        v = None
    if v != version:
        raise U.UpdateFehler("Das Update enthält nicht die angekündigte Version.")


def probelauf(neu, ablage, db, version, sekunden=90):
    """Neue Version auf einem freien Port mit einer Kopie der Datenbank starten. Der laufende Server merkt davon nichts."""
    with tempfile.TemporaryDirectory(dir=ablage) as t:
        q, z = sqlite3.connect(db, timeout=60), sqlite3.connect(os.path.join(t, "servicebuch.db"))
        try:
            q.backup(z)
            z.execute("DELETE FROM meta WHERE k='bt_an'")          # kein zweiter Bluetooth-Dienst
            z.execute("DELETE FROM postausgang")                   # keine Mail doppelt
            z.commit()
        finally:
            z.close()
            q.close()
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        with open(os.path.join(neu, "einstellungen.json"), "w", encoding="utf-8") as f:
            json.dump({"adresse": "127.0.0.1", "port": port, "https_port": 0, "daten": t}, f)
        p = subprocess.Popen([sys.executable, "-B", os.path.join(neu, "server.py")], cwd=neu, env={k: v for k, v in os.environ.items() if not k.startswith("SB_")},
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            auf = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            ende = time.time() + sekunden
            while time.time() < ende and p.poll() is None:
                try:
                    with auf.open("http://127.0.0.1:%d/api/status" % port, timeout=3) as r:
                        if json.loads(r.read()).get("version") == version:
                            return
                except (OSError, ValueError):
                    pass
                time.sleep(0.3)
            raise U.UpdateFehler("Version %s startete im Probelauf nicht. Es wurde nichts geändert." % version)
        finally:
            p.kill()
            p.wait()


def tauschen(basis, neu):
    """Programmdateien tauschen; scheitert ein Schritt, kommt alles zurück. *.cmd bleiben: Windows liest sie, während sie laufen."""
    alt = os.path.join(basis, ALT)
    shutil.rmtree(alt, ignore_errors=True)
    os.mkdir(alt)
    getan = []
    try:
        for n in sorted(os.listdir(neu)):
            ziel = os.path.join(basis, n)
            if n in BLEIBT or (n.lower().endswith(".cmd") and os.path.exists(ziel)):
                continue
            if os.path.lexists(ziel):
                os.rename(ziel, os.path.join(alt, n))
                getan.append((os.path.join(alt, n), ziel))
            os.rename(os.path.join(neu, n), ziel)
            getan.append((ziel, os.path.join(neu, n)))
    except OSError as e:
        for von, nach in reversed(getan):
            os.rename(von, nach)
        raise U.UpdateFehler("Die Programmdateien ließen sich nicht tauschen (%s). Die bisherige Version läuft weiter." % e)


def einspielen(info, basis, daten, installiert, beginnt=lambda: None):
    """Alles bis auf den Neustart."""
    ablage, neu = os.path.join(daten, "update"), os.path.join(basis, NEU)
    try:
        for d in (ablage, neu):
            shutil.rmtree(d, ignore_errors=True)
            os.mkdir(d, 0o700)
        p = U.laden(info, "zip", ablage, installiert)
        beginnt()
        entpacken(p, neu, info["version"])
        probelauf(neu, ablage, os.path.join(daten, "servicebuch.db"), info["version"])
        tauschen(basis, neu)
    except (OSError, sqlite3.Error, zipfile.BadZipFile) as e:
        raise U.UpdateFehler("Das Update ist gescheitert (%s). Die bisherige Version läuft weiter." % e)
    finally:
        for d in (ablage, neu):
            shutil.rmtree(d, ignore_errors=True)


def neu_starten(basis):
    if os.name == "nt":
        os._exit(NEUSTART)
    os.execv(sys.executable, [sys.executable, os.path.join(basis, "server.py")] + sys.argv[1:])
