#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Updates des installierten Servers einspielen

Läuft alle fünf Minuten mit Rechten: Linux als root (bma-servicebuch-update.timer), Windows als SYSTEM (Aufgabe „BMA Servicebuch Update“, legt das MSI an).

Der Server selbst darf sein Programm nicht ändern. Er hinterlegt nur den Wunsch des Administrators (update-wunsch.json in seinem Datenordner). Diese Datei gilt
als nicht vertrauenswürdig: Sie bestimmt höchstens, OB und WANN eine neuere, unterschriebene Version kommt – nie welche oder woher.
Geladen wird in einen Ordner, den der Dienst nicht beschreiben kann; das Ergebnis steht dort lesbar für den Server (stand.json).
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

WINDOWS = sys.platform.startswith("win")
if WINDOWS:     # Ablage unter „Programme“: Dort schreiben nur Administratoren; in ProgramData könnte jeder Benutzer den Ordner vorab anlegen
    ORDNER, ABLAGE = (os.path.join(os.environ.get(k, "C:\\"), n) for k, n in (("ProgramData", "BMA Servicebuch"), ("ProgramFiles", "BMA Servicebuch Update")))
else:
    ORDNER, ABLAGE = "/var/lib/bma-servicebuch", "/var/lib/bma-servicebuch-update"
AUFGABE = "BMA Servicebuch Update"


def lesen(datei, grenze=8192):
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


def version():
    with open(os.path.join(HIER, "server.py"), encoding="utf-8") as f:
        return U.re.search(r'^VERSION = "([^"]+)"', f.read(), U.re.M).group(1)


def system32(name):
    return os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", name)


def msi_starten(datei, protokoll):
    """Setup ohne Rückfragen, losgelöst: Es ersetzt auch die Dateien, mit denen dieses Programm läuft. Scheitert es, stellt Windows die alte Version wieder her."""
    befehl = '"%s" /i "%s" /qn /norestart /l*v "%s" ALLUSERS=1 MSIINSTALLPERUSER=""' % (system32("msiexec.exe"), datei, protokoll)
    return subprocess.Popen(befehl, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=os.path.dirname(system32("x")),
                            creationflags=0x8 | 0x200).pid        # DETACHED_PROCESS, CREATE_NEW_PROCESS_GROUP


def msi_laeuft(pid):
    r = subprocess.run([system32("tasklist.exe"), "/FI", "PID eq %d" % int(pid or 0), "/FI", "IMAGENAME eq msiexec.exe", "/NH", "/FO", "CSV"], capture_output=True)
    return b"msiexec.exe" in r.stdout.lower()


def nachsehen(st, ablage):
    """Windows: Ergebnis des zuletzt gestarteten Setups. None = es läuft noch."""
    if msi_laeuft(st.get("pid")):       # zuerst: Die neuen Dateien liegen schon da, bevor sich zeigt, ob der Dienst damit startet
        return None
    if version() == st.get("version"):
        st = dict(st, ergebnis="ok", gescheitert="", text="")
    else:
        st = dict(st, ergebnis="fehler", text="Version %s ließ sich nicht einspielen, die bisherige läuft weiter. Einzelheiten: %s" % (st.get("version"), os.path.join(ablage, "msi.log")))
    shutil.rmtree(os.path.join(ablage, "laden"), ignore_errors=True)
    return st


def aufgabe(an, ablage=ABLAGE):
    """Windows: geplante Aufgabe anlegen oder entfernen (ruft das MSI als SYSTEM auf)."""
    if an:
        os.makedirs(ablage, exist_ok=True)
        ruf = '\\"%s\\" -I \\"%s\\"' % (sys.executable, os.path.abspath(__file__))
        return subprocess.run('"%s" /Create /F /TN "%s" /SC MINUTE /MO 5 /RU SYSTEM /RL HIGHEST /TR "%s"' % (system32("schtasks.exe"), AUFGABE, ruf)).returncode
    subprocess.run([system32("schtasks.exe"), "/Delete", "/F", "/TN", AUFGABE])
    shutil.rmtree(ablage, ignore_errors=True)
    return 0


def main(ordner=ORDNER, ablage=ABLAGE, zeit=None):
    datei = os.path.join(ablage, "stand.json")
    if WINDOWS and os.path.normcase(os.path.realpath(ordner)) != os.path.normcase(os.path.abspath(ordner)):
        print("Der Datenordner ist umgeleitet. Es wird nichts eingespielt.", file=sys.stderr)
        return 1
    roh = lesen(os.path.join(ordner, "update-wunsch.json"))
    if not roh:
        return 0                       # der Server hat noch nichts hinterlegt
    w, st, zeit = U.wunsch_pruefen(roh), lesen(datei), zeit or datetime.datetime.now()

    def merken(s):
        with open(datei + ".neu", "w", encoding="utf-8") as f:
            json.dump(s, f, ensure_ascii=False)
        os.chmod(datei + ".neu", 0o644)
        os.replace(datei + ".neu", datei)

    if WINDOWS and st.get("ergebnis") == "laeuft":
        st = nachsehen(st, ablage)
        if st is None:
            return 0
        merken(st)

    def einspielen_windows(info, beginnt):
        laden = os.path.join(ablage, "laden")
        shutil.rmtree(laden, ignore_errors=True)
        os.mkdir(laden, 0o700)
        p = U.laden(info, "msi", laden, version())
        beginnt()
        raise U.Laeuft(msi_starten(p, os.path.join(ablage, "msi.log")))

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

    neu = U.durchlauf(w, st, zeit, version(), einspielen_windows if WINDOWS else einspielen, merken)
    if neu.get("text") and neu != st:
        print(neu["text"], file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(aufgabe(sys.argv[1] == "aufgabe-an") if len(sys.argv) > 1 else main())
