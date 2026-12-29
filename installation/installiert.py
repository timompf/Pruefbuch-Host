#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Start des installierten Programms (MSI, Flatpak, Linux-Installationsdatei)

Hält Programm und Daten getrennt: Der Programmordner wird bei jedem Update ersetzt, Daten und Einstellungen liegen in einem eigenen Ordner.
server.py und geraet.py bleiben unverändert; ZIP, Docker und Android-App benutzen diese Datei nicht.

  installiert.py server      --ordner O                         Server (Vordergrund; der Windows-Dienst nutzt dienst_win.py)
  installiert.py laptop      [--ordner O] [--ohne-fenster]      Servicebuch auf diesem Gerät im eigenen Fenster (fenster.py); läuft es schon, kommt das Fenster nach vorn
  installiert.py beenden     [--ordner O]                       laufendes Servicebuch auf diesem Gerät beenden
  installiert.py einrichten  --ordner O [--port P] [--von ALT] [--art server|laptop]   Einstellungen anlegen, Daten eines ZIP-Ordners übernehmen
  installiert.py darf        --ordner O                         Rückgabe 1, wenn die Daten von einer neueren Version stammen
  installiert.py zurueck     --ordner O                         nach einem gescheiterten Update die Datenbank von vorher zurückholen
  installiert.py warten      --port P                           warten, bis der Server antwortet
  installiert.py admin       --ordner O                         Administrator anlegen oder Passwort neu setzen
"""
import http.client
import json
import os
import re
import shutil
import socket
import sqlite3
import ssl
import subprocess
import sys
import time
import urllib.request

sys.dont_write_bytecode = True      # der Programmordner ist schreibgeschützt bzw. soll bei der Deinstallation leer werden
HIER = os.path.dirname(os.path.abspath(__file__))
PROGRAMM = HIER if os.path.exists(os.path.join(HIER, "server.py")) else os.path.dirname(HIER)
PAKET = PROGRAMM                    # hier liegen die mitgelieferten Pakete; PROGRAMM zeigt nach einem Update im Flatpak auf die geladene Version
HUELLE = 1                          # erhöhen, wenn eine Programmversion diese Datei, fenster.py oder die Pakete in neuer Fassung braucht (HUELLE_NOETIG in lib/geraetupdate.py)
LAPTOP_PORT = 48715                 # wie geraet.py: Der Browserspeicher hängt am Port
SICHERUNGEN = 3                     # so viele Datenbanken „vor dem Update“ bleiben liegen


class Meldung(Exception):
    """Verständliche Meldung für den Benutzer."""


def pakete_einbinden():
    """Mitgelieferte Pakete: gemeinsam/ für jede Python-Version, cp3xx/ nur für die passende (cffi)."""
    p = os.path.join(PAKET, "pakete")
    for u in ("cp%d%d" % sys.version_info[:2], "gemeinsam"):
        d = os.path.join(p, u)
        if os.path.isdir(d) and d not in sys.path:
            sys.path.insert(0, d)
    if PROGRAMM not in sys.path:
        sys.path.insert(0, PROGRAMM)


def version():
    with open(os.path.join(PROGRAMM, "server.py"), encoding="utf-8") as f:
        return re.search(r'^VERSION = "([^"]+)"', f.read(), re.M).group(1)


def _zahlen(v):
    return tuple(int(x) for x in re.findall(r"\d+", str(v))[:3])


def _lesen(datei):
    try:
        with open(datei, encoding="utf-8-sig") as f:
            d = json.load(f)
            return d if isinstance(d, dict) else {}
    except FileNotFoundError:
        return {}


def _schreiben(datei, d):
    neu = datei + ".neu"
    with open(neu, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    os.replace(neu, datei)


def datenordner(ordner):
    return os.path.join(ordner, "daten")


def stand(ordner):
    return _lesen(os.path.join(ordner, "installation.json"))


def db_kopieren(von, nach):
    """Datenbank samt Änderungen aus der WAL-Datei kopieren."""
    q = sqlite3.connect(von, timeout=30)
    z = sqlite3.connect(nach)
    try:
        q.backup(z)
    finally:
        z.close()
        q.close()


# ---------------------------------------------------------------- Update
def darf(ordner, neu=None):
    alt = stand(ordner).get("version")
    return not alt or _zahlen(alt) <= _zahlen(neu or version())


def update_vorbereiten(ordner, neu=None):
    """Vor dem ersten Start einer neuen Version: Datenbank sichern und die Version vermerken."""
    neu, s = neu or version(), stand(ordner)
    alt = s.get("version")
    if alt == neu:
        return None
    if not darf(ordner, neu):
        raise Meldung("Die Daten stammen von Version %s, installiert ist die ältere Version %s. Bitte die neuere Version installieren." % (alt, neu))
    db, ziel = os.path.join(datenordner(ordner), "servicebuch.db"), None
    if os.path.exists(db):
        d = os.path.join(ordner, "vor-update")
        os.makedirs(d, exist_ok=True)
        ziel = os.path.join(d, "%s_%s.db" % (time.strftime("%Y%m%d-%H%M%S"), alt or "unbekannt"))
        db_kopieren(db, ziel)
        for x in sorted(f for f in os.listdir(d) if f.endswith(".db"))[:-SICHERUNGEN]:
            os.remove(os.path.join(d, x))
    _schreiben(os.path.join(ordner, "installation.json"), {"version": neu, "vorher": alt, "sicherung": ziel})
    return ziel


def zurueck(ordner, neu=None):
    """Update gescheitert: Datenbank von vor dem Update zurückholen. Nur, wenn diese Version sie angefasst hat."""
    s = stand(ordner)
    if s.get("version") != (neu or version()) or not s.get("vorher"):
        return False
    # Läuft unter Windows als SYSTEM: Der Name kommt vom Dienst, deshalb nur eine echte Datei aus „vor-update“ und nur in den echten Datenordner
    db = os.path.join(datenordner(ordner), "servicebuch.db")
    sich = os.path.join(ordner, "vor-update", re.split(r"[\\/:]", str(s.get("sicherung") or ""))[-1])
    echt = os.path.normcase(os.path.realpath(ordner))
    if os.path.isfile(sich) and all(os.path.normcase(os.path.realpath(x)) == os.path.join(echt, os.path.normcase(os.path.relpath(x, ordner))) for x in (sich, db)):
        for e in ("-wal", "-shm"):
            if os.path.exists(db + e):
                os.remove(db + e)
        shutil.copyfile(sich, db)
    _schreiben(os.path.join(ordner, "installation.json"), {"version": s["vorher"]})
    return True


# ---------------------------------------------------------------- Einrichten und Übernahme aus dem ZIP-Ordner
def antwortet(port, pfad="/api/status"):
    """Antwort eines Servicebuchs auf diesem Rechner als dict – oder None. Auch, wenn der Hauptport auf https steht (eigenes Zertifikat, nur 127.0.0.1)."""
    tls = ssl.create_default_context()
    tls.check_hostname, tls.verify_mode = False, ssl.CERT_NONE
    auf = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPSHandler(context=tls))
    for art in ("http", "https"):
        try:
            with auf.open("%s://127.0.0.1:%d%s" % (art, int(port), pfad), timeout=3) as r:
                d = json.loads(r.read().decode("utf-8"))
                return d if isinstance(d, dict) else None
        except (OSError, ValueError, http.client.HTTPException):
            pass
    return None


def quelle_finden(von, art):
    """(Datenordner, Einstellungen) eines entpackten ZIP-Ordners."""
    von = os.path.abspath(von)
    if art == "laptop":
        for d in (os.path.join(von, "geraet-daten"), von):
            if os.path.exists(os.path.join(d, "servicebuch.db")):
                return d, {}
    else:
        e = _lesen(os.path.join(von, "einstellungen.json"))
        d = os.path.join(von, str(e.get("daten") or "daten"))       # ein absoluter Pfad in „daten“ gewinnt
        if os.path.exists(os.path.join(d, "servicebuch.db")):
            return d, e
    raise Meldung("In „%s“ liegen keine Daten des Servicebuchs. Bitte den Ordner angeben, in dem bisher „%s“ liegt." % (von, "geraet.py" if art == "laptop" else "server.py"))


def uebernehmen(ordner, von, art):
    """Daten kopieren, das Original bleibt unverändert. Vorhandene Daten am Ziel werden nie überschrieben. → übernommene Einstellungen"""
    ziel = datenordner(ordner)
    if os.path.exists(os.path.join(ziel, "servicebuch.db")):
        raise Meldung("Am Ziel sind schon Daten vorhanden (%s). Es wurde nichts übernommen." % ziel)
    quelle, e = quelle_finden(von, art)
    port = LAPTOP_PORT if art == "laptop" else e.get("port", 8080)
    if antwortet(port) is not None:
        raise Meldung("Das bisherige Servicebuch läuft noch (Port %s). Bitte zuerst beenden, damit keine Eingabe verloren geht." % port)
    halb = ziel + ".uebernahme"
    shutil.rmtree(halb, ignore_errors=True)
    shutil.copytree(quelle, halb, ignore=lambda d, n: [x for x in n if x.startswith("servicebuch.db") or x == "beenden"])
    # Datenbank samt offener WAL-Datei als Dateien kopieren und erst die Kopie öffnen: Die Quelle ist evtl. nur lesbar (Flatpak) und bleibt unberührt
    db = os.path.join(halb, "servicebuch.db")
    for e2 in ("", "-wal"):
        if os.path.exists(os.path.join(quelle, "servicebuch.db" + e2)):
            shutil.copyfile(os.path.join(quelle, "servicebuch.db" + e2), db + e2)
    c = sqlite3.connect(db)
    try:
        c.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchall()
        gut = c.execute("PRAGMA quick_check").fetchone()[0] == "ok"
    except sqlite3.DatabaseError:
        gut = False
    finally:
        c.close()
    if not gut:
        shutil.rmtree(halb, ignore_errors=True)
        raise Meldung("Die Datenbank in „%s“ ist beschädigt. Es wurde nichts übernommen." % quelle)
    for k, name in (("zertifikat", "eigen.crt"), ("schluessel", "eigen.key")):
        if e.get(k):
            alt = os.path.join(os.path.abspath(von), e[k])
            os.makedirs(os.path.join(halb, "zertifikat"), exist_ok=True)
            shutil.copyfile(alt, os.path.join(halb, "zertifikat", name))
            e[k] = os.path.join(ziel, "zertifikat", name)
    if os.path.isdir(ziel):
        shutil.rmtree(ziel) if not os.listdir(ziel) else os.rename(ziel, ziel + time.strftime(".alt-%Y%m%d-%H%M%S"))
    os.rename(halb, ziel)
    return e


def port_pruefen(port):
    """Port aus dem Windows-Setup: gültig und frei (der eigene Dienst steht zu diesem Zeitpunkt)."""
    if not re.fullmatch(r"\d{2,5}", str(port)) or not 1024 <= int(port) <= 65535:
        raise Meldung("„%s“ ist kein gültiger Port. Erlaubt sind Zahlen von 1024 bis 65535, üblich ist 8080." % port)
    with socket.socket() as s:
        if not sys.platform.startswith("win"):
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(("0.0.0.0", int(port)))
        except OSError:
            raise Meldung("Port %s ist durch ein anderes Programm belegt – vielleicht läuft das bisherige Servicebuch noch. Bitte beenden oder einen anderen Port wählen." % port)


def einrichten(ordner, port=None, von=None, art="server"):
    ordner = os.path.abspath(ordner)
    os.makedirs(ordner, exist_ok=True)
    e = uebernehmen(ordner, von, art) if von else {}
    if art == "laptop":
        return
    datei = os.path.join(ordner, "einstellungen.json")
    if not os.path.exists(datei) or von:
        grund = _lesen(os.path.join(PROGRAMM, "einstellungen.json"))
        grund.update(e)
        e = grund
    else:
        e = _lesen(datei)
    e.update(web="web", daten=datenordner(ordner))
    if port:
        e["port"] = int(port)
    _schreiben(datei, e)


# ---------------------------------------------------------------- Start
def server_modul(ordner):
    """server.py mit den Einstellungen aus dem Datenordner laden."""
    pakete_einbinden()
    ordner = os.path.abspath(ordner)
    if not os.path.exists(os.path.join(ordner, "einstellungen.json")):
        einrichten(ordner)
    import server
    server.EINST = os.path.join(ordner, "einstellungen.json")
    if os.path.exists(os.path.join(PROGRAMM, "einspielen.py")):
        import einspielen
        if os.path.normcase(ordner) == os.path.normcase(einspielen.ORDNER) and os.path.isdir(einspielen.ABLAGE):       # die Aufgabe mit Rechten ist eingerichtet
            server.UPDATE.update(art="msi" if einspielen.WINDOWS else "run", ordner=ordner, stand=os.path.join(einspielen.ABLAGE, "stand.json"))
    return server


def server_starten(ordner):
    s = server_modul(ordner)
    update_vorbereiten(ordner)
    sys.argv = sys.argv[:1]
    s.main()


def standard_ordner():
    if sys.platform.startswith("win"):
        return os.path.join(os.environ["LOCALAPPDATA"], "BMA Servicebuch")
    return os.path.join(os.environ.get("XDG_DATA_HOME") or os.path.expanduser("~/.local/share"), "bma-servicebuch")


def oeffnen(url):
    if not sys.platform.startswith("win") and shutil.which("xdg-open"):
        subprocess.Popen(["xdg-open", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        import webbrowser
        webbrowser.open(url)


def paket_art():
    """Kann sich diese Installation selbst aktualisieren?"""
    if sys.platform.startswith("win"):
        return "msi" if os.path.exists(os.path.join(os.path.dirname(PAKET), "BMA-Servicebuch.exe")) else None
    return "flatpak" if os.path.exists("/.flatpak-info") or os.environ.get("SB_PAKET") == "flatpak" else None      # SB_PAKET: nur für Tests


def updates_vorbereiten(ordner, nach_update=False):
    """Vor dem Start: Ergebnis des letzten Setups (Windows) bzw. die geladene Version wählen (Flatpak). False = nicht starten, ein Setup läuft gerade.
    → Modul geraetupdate; None, wenn sich diese Installation nicht selbst aktualisiert."""
    global PROGRAMM
    art = paket_art()
    if not art:
        return None
    lib = os.path.join(PAKET, "lib")
    sys.path.insert(0, lib)
    import geraetupdate as G
    if art == "msi":
        ok = G.beim_start(ordner, version(), nach_update)
    else:
        v = G.stand_lesen(ordner)["versuch"]
        if v:
            zurueck(ordner, v)          # Fehlstart: Datenbank von vorher, dann wählt programm() die vorige Version
        neu, ok = G.programm(ordner, version()), True
        if neu:
            PROGRAMM = neu              # ab hier alles aus der geladenen Version; nur die Pakete bleiben
            for n, m in list(sys.modules.items()):
                if str(getattr(m, "__file__", None) or "").startswith(lib + os.sep):
                    del sys.modules[n]
            sys.path[:] = [p for p in sys.path if p not in (lib, PAKET)]
            sys.path[:0] = [PROGRAMM, os.path.join(PROGRAMM, "lib")]
    import geraetupdate as G            # evtl. die Fassung der geladenen Version
    G.EIN.update(art=art, ordner=ordner, huelle=HUELLE)
    return G if ok else False


def laptop(ordner, fenster=True, port=LAPTOP_PORT, F=None, nach_update=False):
    """Servicebuch auf diesem Gerät im eigenen Programmfenster (fenster.py). Fenster schließen beendet es. Ist hier kein Fenster möglich,
    öffnet sich wie früher der Browser und das Servicebuch läuft bis „beenden“."""
    url = "http://127.0.0.1:%d" % port
    if fenster and F is None:
        pakete_einbinden()
        import fenster as F
    if (antwortet(port, "/geraet/status") or {}).get("geraet"):
        if fenster and not F.nach_vorn():
            oeffnen(url)
        return
    pakete_einbinden()
    ordner = os.path.abspath(ordner)
    os.makedirs(ordner, mode=0o700, exist_ok=True)
    halt = os.path.join(ordner, "beenden")
    if os.path.exists(halt):
        os.remove(halt)
    G = updates_vorbereiten(ordner, nach_update)
    if G is False:
        return
    versuch = G and G.stand_lesen(ordner)["versuch"]
    try:
        update_vorbereiten(ordner)
        import geraet
        geraet.start(daten=datenordner(ordner), port=port)
        if versuch:
            if (antwortet(port, "/geraet/status") or {}).get("version") != versuch:
                raise RuntimeError("Version %s antwortet nicht." % versuch)
            G.gelungen(ordner)
    except BaseException as e:
        if versuch and not isinstance(e, KeyboardInterrupt) and not (isinstance(e, OSError) and antwortet(port) is not None):
            print("Version %s startet nicht (%s). Zurück zur vorigen." % (versuch, e), file=sys.stderr, flush=True)
            neu_oeffnen()
        if not isinstance(e, OSError):
            raise
        raise Meldung("Port %d ist durch ein anderes Programm belegt. Bitte dieses beenden und das Servicebuch erneut starten. (%s)" % (port, e))
    if not (fenster and F.zeigen(url, ordner, lambda: os.path.exists(halt))):
        if fenster:
            oeffnen(url)
        while not os.path.exists(halt):
            time.sleep(1)
    if os.path.exists(halt):
        os.remove(halt)
    import server
    server.schreib_sperre.acquire(timeout=10)      # laufende Speicherung abwarten
    if G and G.beim_ende(ordner, version()):
        neu_oeffnen()


def neu_oeffnen():
    """Denselben Aufruf noch einmal, im selben Prozess (Flatpak: gleiche Sandbox)."""
    os.execv(sys.executable, [sys.executable, "-I", os.path.abspath(__file__)] + sys.argv[1:])


def beenden(ordner, port=LAPTOP_PORT):
    if antwortet(port, "/geraet/status") is None:
        return True
    with open(os.path.join(ordner, "beenden"), "w"):
        pass
    for _ in range(40):
        if antwortet(port, "/geraet/status") is None:
            return True
        time.sleep(0.5)
    return False


def warten(port, sekunden=60):
    ende = time.time() + sekunden
    while time.time() < ende:
        if antwortet(port) is not None:
            return True
        time.sleep(0.5)
    return False


def melden(text, ordner=None, fenster=None):
    """Meldung an den Benutzer. Aus dem Windows-Installer (--fenster UILEVEL) ins Protokoll einrichten.log und nur mit Oberfläche (5) als Fenster –
    bei einer Installation ohne Rückfragen bliebe ein Fenster unbemerkt stehen."""
    if fenster is not None:
        try:
            with open(os.path.join(ordner, "einrichten.log"), "a", encoding="utf-8") as f:
                f.write("%s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), text))
        except OSError:
            pass
    if sys.platform.startswith("win") and (fenster == "5" or (fenster is None and not sys.stderr)):
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, "BMA Servicebuch", 0x10 | (0x200000 if fenster else 0))     # 0x200000: auch aus dem Systemkonto sichtbar
    elif sys.stderr:
        print(text, file=sys.stderr)


def main(a, F=None):
    def wert(k, std=None):
        return a[a.index(k) + 1].strip().strip('"') if k in a and a.index(k) + 1 < len(a) else std
    was = a[0] if a else "laptop"
    ordner = wert("--ordner") or standard_ordner()
    try:
        if was == "server":
            server_starten(ordner)
        elif was == "laptop":
            laptop(ordner, "--ohne-fenster" not in a and "--ohne-browser" not in a, int(wert("--port") or LAPTOP_PORT), F, "--nach-update" in a)
        elif was == "beenden":
            return 0 if beenden(ordner, int(wert("--port") or LAPTOP_PORT)) else 1
        elif was == "einrichten":
            if wert("--fenster") and wert("--port"):
                port_pruefen(wert("--port"))
            einrichten(ordner, wert("--port") or None, wert("--von") or None, wert("--art") or "server")
        elif was == "darf":
            return 0 if darf(ordner) else 1
        elif was == "zurueck":
            zurueck(ordner)
        elif was == "warten":
            return 0 if warten(int(wert("--port") or 8080)) else 1
        elif was == "admin":
            s = server_modul(ordner)
            s.vorbereiten(s.einstellungen_laden())
            s.admin_cli()
        else:
            print(__doc__)
            return 2
    except Meldung as e:
        melden(str(e), ordner, wert("--fenster"))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
