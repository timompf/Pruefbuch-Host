#!/usr/bin/env python3
"""BMA Servicebuch – automatische Updates mit Docker, Teil im Hilfscontainer (Aufruf: docker/aktualisieren.sh, Zeitplan auf dem Docker-Rechner)

Der Server im Container kommt weder an sein Image noch an den Programmordner. Er hinterlegt nur den Wunsch des Administrators (/daten/update-wunsch.json). Diese
Datei gilt als nicht vertrauenswürdig: Sie bestimmt höchstens, OB und WANN eine neuere, unterschriebene Version kommt – nie welche oder woher.

  aktualisieren.py suchen        prüfen und, wenn ein Update dran ist, laden und die Programmdateien tauschen. Rückgabe 10: getauscht, jetzt neu bauen; 11: wie 10, nach einer Unterbrechung
  aktualisieren.py gelungen      neue Version läuft
  aktualisieren.py zurueck       vorige Programmdateien zurückholen und den Fehler vermerken

/programm ist der Programmordner des Docker-Rechners. In /programm/.update stehen stand.json und takt; der Server darf sie nur lesen.
"""
import datetime
import hashlib
import json
import os
import shutil
import sys
import zipfile

HIER = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HIER, "lib"))
import aktualisierung as U  # noqa: E402
import zipupdate as ZU  # noqa: E402

PROGRAMM = os.environ.get("SB_PROGRAMM") or "/programm"      # SB_*: nur für Tests ohne Container
ORDNER = os.environ.get("SB_ORDNER") or "/daten"
ABLAGE = os.path.join(PROGRAMM, ".update")
STAND = os.path.join(ABLAGE, "stand.json")
GETAUSCHT, WEITER = 10, 11
# SHA-256 (Zeilenenden \n) aller ausgelieferten Fassungen von docker-compose.yml. Eine selbst geänderte wird nie überschrieben.
# tests/docker_update_test.py schlägt fehl, wenn die jetzige Fassung hier fehlt.
COMPOSE = {
    "4d2575593d10cd7be4279fa60c7811cf6c238b33ad168c02ee45b5baab66c8ad",      # 29.12.2026
}


def version(ordner=PROGRAMM):
    with open(os.path.join(ordner, "server.py"), encoding="utf-8") as f:
        return U.re.search(r'^VERSION = "([^"]+)"', f.read(), U.re.M).group(1)


def summe(datei):
    with open(datei, "rb") as f:
        return hashlib.sha256(f.read().replace(b"\r\n", b"\n")).hexdigest()


def besitzer(*pfade):
    """Neue Dateien gehören dem, dem der Programmordner gehört (der Hilfscontainer läuft als root)."""
    s = os.stat(PROGRAMM)
    if os.getuid() != 0:
        return
    for p in pfade:
        for w, ordner, dateien in os.walk(p):
            for x in [w] + [os.path.join(w, n) for n in ordner + dateien]:
                os.lchown(x, s.st_uid, s.st_gid)
        if os.path.isfile(p):
            os.lchown(p, s.st_uid, s.st_gid)


def merken(s):
    with open(STAND + ".neu", "w", encoding="utf-8") as f:
        json.dump(s, f, ensure_ascii=False)
    os.chmod(STAND + ".neu", 0o644)
    os.replace(STAND + ".neu", STAND)


def hindernis():
    if os.path.exists(os.path.join(PROGRAMM, ".git")):
        return "Der Programmordner stammt aus Git. Bitte dort mit „git pull“ aktualisieren."
    if summe(os.path.join(PROGRAMM, "docker-compose.yml")) not in COMPOSE:
        return "docker-compose.yml wurde geändert und würde überschrieben. Eigene Werte bitte in .env oder docker-compose.override.yml eintragen (docker/LIESMICH.md)."
    return None


def suchen(zeit=None):
    os.makedirs(ABLAGE, exist_ok=True)
    os.chmod(ABLAGE, 0o755)
    with open(os.path.join(ABLAGE, "takt"), "w"):       # zeigt dem Server, dass der Zeitplan läuft
        pass
    roh = U.fremd_lesen(os.path.join(ORDNER, "update-wunsch.json"))
    if not roh:
        return 0
    getauscht = []

    def einspielen(info, beginnt):
        h = hindernis()
        if h:
            raise U.UpdateFehler(h)
        laden, neu = os.path.join(ABLAGE, "laden"), os.path.join(PROGRAMM, ZU.NEU)
        try:
            for d in (laden, neu):
                shutil.rmtree(d, ignore_errors=True)
                os.mkdir(d, 0o700)
            p = U.laden(info, "zip", laden, version())
            beginnt()
            ZU.entpacken(p, neu, info["version"])
            besitzer(neu)
            ZU.tauschen(PROGRAMM, neu)
            besitzer(os.path.join(PROGRAMM, ZU.ALT))
        except zipfile.BadZipFile as e:
            raise U.UpdateFehler("Das Update ist beschädigt (%s)." % e)
        finally:
            for d in (laden, neu):
                shutil.rmtree(d, ignore_errors=True)
        getauscht.append(1)
        raise U.Laeuft(None)                            # weiter geht es in aktualisieren.sh: bauen, starten, prüfen

    alt = U.fremd_lesen(STAND)
    if alt.get("ergebnis") == "laeuft":                 # beim letzten Mal unterbrochen (Stromausfall)
        if version() == alt.get("version"):
            return WEITER
        merken(dict(alt, ergebnis="fehler", gescheitert=alt.get("version") or "", text="Das Update wurde unterbrochen. Es wurde nichts geändert."))
        return 0
    neu = U.durchlauf(U.wunsch_pruefen(roh), alt, zeit or datetime.datetime.now(), version(), einspielen, merken)
    if neu.get("text") and neu != alt:
        print(neu["text"], file=sys.stderr)
    return GETAUSCHT if getauscht else 0


def gelungen():
    merken(dict(U.fremd_lesen(STAND), ergebnis="ok", gescheitert="", text=""))
    print("Version %s läuft." % version())
    return 0


def zurueck(text=None):
    """Umkehrung von zipupdate.tauschen: Was in „vorherige-version“ liegt, kommt zurück; was neu dazukam, bleibt ohne Wirkung liegen."""
    st, alt = U.fremd_lesen(STAND), os.path.join(PROGRAMM, ZU.ALT)
    if os.path.isfile(os.path.join(alt, "server.py")):
        for n in sorted(os.listdir(alt)):
            ziel = os.path.join(PROGRAMM, n)
            if os.path.isdir(ziel) and not os.path.islink(ziel):
                shutil.rmtree(ziel)
            elif os.path.lexists(ziel):
                os.remove(ziel)
            os.rename(os.path.join(alt, n), ziel)
    text = text or "Version %s startete nicht. Es läuft wieder Version %s." % (st.get("version"), version())
    merken(dict(st, ergebnis="fehler", gescheitert=st.get("version") or "", text=text))
    print(text, file=sys.stderr)
    return 0


if __name__ == "__main__":
    was = {"suchen": suchen, "gelungen": gelungen, "zurueck": zurueck}.get(sys.argv[1] if len(sys.argv) == 2 else "")
    if not was:
        print(__doc__)
        sys.exit(2)
    sys.exit(was())
