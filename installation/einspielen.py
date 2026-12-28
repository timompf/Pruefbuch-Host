#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Updates des Linux-Servers einspielen (läuft als root über bma-servicebuch-update.timer)

Der Server selbst darf sein Programm nicht ändern. Er hinterlegt nur den Wunsch des Administrators (update-wunsch.json in seinem Datenordner). Diese Datei gilt
als nicht vertrauenswürdig: Sie bestimmt höchstens, OB und WANN eine neuere, unterschriebene Version kommt – nie welche oder woher.
Geladen wird in einen Ordner, den nur root beschreiben kann; das Ergebnis steht dort lesbar für den Server (stand.json).
"""
import datetime
import json
import os
import shutil
import stat
import subprocess
import sys

sys.dont_write_bytecode = True
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HIER, os.path.join(HIER, "lib")]
import aktualisierung as U  # noqa: E402

ORDNER, ABLAGE = "/var/lib/bma-servicebuch", "/var/lib/bma-servicebuch-update"


def lesen(datei, grenze=8192):
    """JSON aus einer fremden Hand: keine Verweise, keine Geräte oder Pipes, begrenzte Größe."""
    try:
        f = os.open(datei, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | os.O_CLOEXEC)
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


def version():
    with open(os.path.join(HIER, "server.py"), encoding="utf-8") as f:
        return U.re.search(r'^VERSION = "([^"]+)"', f.read(), U.re.M).group(1)


def main(ordner=ORDNER, ablage=ABLAGE, zeit=None):
    datei = os.path.join(ablage, "stand.json")
    roh = lesen(os.path.join(ordner, "update-wunsch.json"))
    if not roh:
        return 0                       # der Server hat noch nichts hinterlegt
    w, st, zeit = U.wunsch_pruefen(roh), lesen(datei), zeit or datetime.datetime.now()

    def merken(s):
        with open(datei + ".neu", "w", encoding="utf-8") as f:
            json.dump(s, f, ensure_ascii=False)
        os.chmod(datei + ".neu", 0o644)
        os.replace(datei + ".neu", datei)

    def einspielen(info, beginnt):
        laden = os.path.join(ablage, "laden")
        shutil.rmtree(laden, ignore_errors=True)
        os.mkdir(laden, 0o700)
        try:
            p = U.laden(info, "run", laden, version())
            beginnt()
            print("Version %s wird eingespielt." % info["version"], flush=True)
            r = subprocess.run(["/bin/sh", p, "--ja"], stdin=subprocess.DEVNULL, cwd="/")
            if r.returncode:
                raise U.UpdateFehler("Version %s ließ sich nicht einspielen. Einzelheiten: journalctl -u bma-servicebuch-update" % info["version"])
        finally:
            shutil.rmtree(laden, ignore_errors=True)

    neu = U.durchlauf(w, st, zeit, version(), einspielen, merken)
    if neu.get("text") and neu != st:
        print(neu["text"], file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
