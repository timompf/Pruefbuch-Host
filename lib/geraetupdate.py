# -*- coding: utf-8 -*-
"""BMA Servicebuch – automatische Updates auf Laptops und in der Android-App (29.12.2026)

Ein gekoppeltes Gerät holt genau die Version seines Servers, nie eine neuere; ein nicht gekoppeltes die neueste freigegebene. Vom Server kommt nur die Nummer:
Angaben und Datei kommen von GitHub und müssen unterschrieben sein (aktualisierung.py). Geladen wird im Hintergrund, eingespielt erst nach dem Beenden:

  Windows (MSI)  nach dem Schließen des Fensters läuft das Setup ohne Rückfragen; das Ergebnis zeigt der nächste Start.
  Linux (Flatpak)  Das Paket selbst kann ein Programm darin nicht ersetzen. installiert.py startet deshalb das unterschriebene ZIP aus dem Datenordner. Es wird vor
                 jedem Start geprüft und frisch entpackt. Startet eine neue Version nicht, läuft beim nächsten Versuch wieder die vorige.

  Android        Die Hülle (pruefbuch-android, Aktualisierung.kt) übergibt die geprüfte APK dem Installationsdienst von Android. Der nimmt sie nur mit derselben
                 App-Signatur an. Von selbst geladen wird nur im WLAN.

Alles liegt in „update“ neben den Daten: stand.json, neu.json + neu.zip/.msi/.apk (geladen), aktiv.json + aktiv.zip (läuft), programm/ (entpackt).
"""
import datetime
import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import sys
import threading
import time
import zipfile

import aktualisierung as U
import zipupdate as ZU

EIN = {}                # {"art": "msi" | "flatpak" | "apk", "ordner", "huelle"}: setzt installation/installiert.py bzw. android_main.py. Leer = aus dem ZIP-Ordner gestartet, nur melden
HUELLE_NOETIG = 1       # so neu muss HUELLE in installation/installiert.py mindestens sein, damit diese Version in einem Flatpak läuft
DATEI = {"msi": "msi", "flatpak": "zip", "apk": "apk"}
TAG, STUNDE = 86400, 3600
IM_WLAN = "Wird im WLAN geladen."


# ---------------------------------------------------------------- Ablage
def _pfad(ordner, name):
    return os.path.join(ordner, "update", name)


def _weg(ordner, *namen):
    for n in namen:
        p = _pfad(ordner, n)
        if os.path.isdir(p) and not os.path.islink(p):
            shutil.rmtree(p, ignore_errors=True)
        elif os.path.lexists(p):
            os.remove(p)


def neu_weg(ordner):
    _weg(ordner, "neu.json", "neu.zip", "neu.msi", "neu.apk", "angaben.json", "laden")


def stand_lesen(ordner):
    s = U.fremd_lesen(_pfad(ordner, "stand.json"), 65536)
    return dict({"modus": "auto", "lage": "aktuell", "version": "", "text": "", "gescheitert": "", "versuch": "", "ergebnis": ""}, **s)


def stand_schreiben(ordner, s):
    p = _pfad(ordner, "stand.json")
    os.makedirs(os.path.dirname(p), mode=0o700, exist_ok=True)
    with open(p + ".neu", "w", encoding="utf-8") as f:
        json.dump(s, f, ensure_ascii=False)
    os.replace(p + ".neu", p)


def geprueft(ordner, name, art):
    """Angaben zu name.json + name.zip/.msi – oder None, wenn Unterschrift, Größe oder Prüfsumme nicht stimmen."""
    try:
        with open(_pfad(ordner, name + ".json"), "rb") as f:
            info = U.lesen(f.read(U.MAX_INFO))
        soll, h, n = info["dateien"][DATEI[art]], hashlib.sha256(), 0
        with open(_pfad(ordner, "%s.%s" % (name, DATEI[art])), "rb") as f:
            for b in iter(lambda: f.read(1 << 20), b""):
                n += len(b)
                h.update(b)
        return info if n == soll["groesse"] and h.hexdigest() == soll["sha256"] else None
    except (OSError, U.UpdateFehler):
        return None


def huelle_noetig(datei):
    with zipfile.ZipFile(datei) as z:
        try:
            m = re.search(rb"^HUELLE_NOETIG = (\d+)", z.read(ZU.WURZEL + "lib/geraetupdate.py"), re.M)
        except KeyError:
            m = None
    return int(m.group(1)) if m else 1


# ---------------------------------------------------------------- suchen und laden (im laufenden Programm)
class Lauf:
    def __init__(self, version, server, mobil=lambda: False):
        """server(): Version des gekoppelten Servers, "" solange unbekannt, None ohne Kopplung. mobil(): gerade nur über mobile Daten verbunden?"""
        self.mobil = mobil
        self.version, self.server, self.sperre, self.naechste, self.zuletzt = version, server, threading.Lock(), 0, None
        self.fortschritt = None         # solange ein Durchlauf im Netz ist: {"phase": sucht | laedt | wartet | prueft, "geladen", "gesamt"}
        self.gewuenscht = False         # der laufende Durchlauf lädt auf Wunsch des Benutzers
        self.abrisse = 0
        self.ohne = {}                  # Stand ohne eigenen Ordner (ZIP) nur im Speicher

    def stand(self):
        s = stand_lesen(EIN["ordner"]) if EIN else dict(stand_lesen(""), **self.ohne)
        if s["lage"] == "laedt" and not self.fortschritt:       # beim Laden beendet
            s.update(lage="verfuegbar", text="Das Laden wurde unterbrochen. Es geht dort weiter, wo es aufgehört hat.")
        return s

    def geladen(self):
        """So viele Bytes der gemeldeten Version liegen von einem abgerissenen Laden schon da."""
        s = self.stand()
        try:
            return os.path.getsize(os.path.join(_pfad(EIN["ordner"], "laden"), U.DATEIEN[DATEI[EIN["art"]]][1] % s["version"] + ".teil")) if EIN and s["version"] else 0
        except OSError:
            return 0

    def merken(self, **x):
        if EIN:
            stand_schreiben(EIN["ordner"], dict(self.stand(), **x))
        else:
            self.ohne.update(x)

    def modus(self, m):
        self.merken(modus="auto" if m == "auto" else "melden", gewollt="")
        self.naechste = 0

    def durchlauf(self, knopf=False, laden=False):
        """Alle 30 Sekunden aufgerufen; ins Netz geht es nur, wenn der Server neuer ist bzw. (ohne Kopplung) einmal am Tag."""
        if not self.sperre.acquire(blocking=False):
            # Tippt der Benutzer auf „Laden“, während im Hintergrund nur nachgesehen wird, darf das nicht verloren gehen: kurz warten, dann laden
            if not laden or self.gewuenscht or (self.fortschritt or {}).get("phase") in ("laedt", "wartet", "prueft") or not self.sperre.acquire(timeout=60):
                return self.stand()
        self.gewuenscht = laden
        try:
            soll = self.server()
            if soll is not None:
                try:
                    neuer = U.neuer(soll, self.version)
                except U.UpdateFehler:
                    neuer = False
                if not neuer:
                    s = self.stand()
                    if s["lage"] not in ("aktuell", "laeuft"):
                        if EIN:
                            neu_weg(EIN["ordner"])
                        self.merken(lage="aktuell", version="", text="")
                    return self.stand()
            if soll != self.zuletzt:
                self.zuletzt, self.naechste = soll, 0
            s = self.stand()
            if s["lage"] == "bereit" and soll in (None, s["version"]) and time.time() < self.naechste:
                return s
            if not knopf and (time.time() < self.naechste or s["text"] == IM_WLAN and soll in (None, s["version"]) and self.mobil()):
                return s
            self.naechste = time.time() + STUNDE + random.randrange(1800)       # gilt nach einem Fehler; nicht alle Geräte zur selben Minute
            self.fortschritt = {"phase": "sucht", "geladen": 0, "gesamt": 0}
            if self._holen(soll, laden):
                self.naechste = time.time() + TAG
            self.fortschritt = None
            return self.stand()
        finally:
            self.fortschritt, self.gewuenscht = None, False
            self.sperre.release()

    def _angaben(self, soll, laden):
        """update.json. Wurde diese Version eben erst gemeldet und tippt der Benutzer auf „Laden“, liegt sie schon da."""
        if EIN and laden:
            try:
                with open(_pfad(EIN["ordner"], "angaben.json"), "rb") as f:
                    roh = f.read(U.MAX_INFO)
                if U.lesen(roh)["version"] == (soll or self.stand()["version"]):
                    return roh
            except (OSError, U.UpdateFehler):
                pass
        return U.holen(soll)

    def _holen(self, soll, laden):
        zeit = datetime.datetime.now().isoformat(timespec="seconds")
        try:
            laden = laden or bool(soll and self.stand().get("gewollt") == soll)       # vom Benutzer begonnen, dann abgerissen
            roh = self._angaben(soll, laden)
            info = U.lesen(roh)
            v = info["version"]
            if soll is not None and v != soll:
                raise U.UpdateFehler("Die Update-Angaben gehören zu einer anderen Version. Es wird nichts installiert.")
            if not U.neuer(v, self.version):
                if EIN:
                    neu_weg(EIN["ordner"])
                self.merken(lage="aktuell", version="", text="", geprueft=zeit)
                return True
            s = self.stand()
            if s["lage"] in ("bereit", "paket") and s["version"] == v:
                self.merken(geprueft=zeit)
                return True
            neu = {"version": v, "datum": info["datum"], "neuerungen": info["neuerungen"], "geprueft": zeit}
            if EIN:
                neu["groesse"] = info["dateien"][DATEI[EIN["art"]]]["groesse"]
                os.makedirs(_pfad(EIN["ordner"], ""), mode=0o700, exist_ok=True)
                with open(_pfad(EIN["ordner"], "angaben.json"), "wb") as f:
                    f.write(roh)
            if not EIN or not laden and (s["modus"] != "auto" or s["gescheitert"] == v):
                fehler = s["gescheitert"] == v and s["lage"] == "fehler"
                self.merken(lage="fehler" if fehler else "verfuegbar", text=s["text"] if fehler else "", **neu)
                return True
            if not laden and self.mobil():
                self.merken(lage="verfuegbar", text=IM_WLAN, **neu)
                self.naechste = 0            # sobald WLAN da ist
                return False
            self.fortschritt = {"phase": "laedt", "geladen": 0, "gesamt": neu["groesse"]}
            self.merken(lage="laedt", text="", gewollt=v if laden else "", **neu)
            self._laden(roh, info)
            self.abrisse = 0
            return True
        except U.KeineFreigabe:
            self.merken(lage="aktuell", version="", geprueft=zeit, text="" if soll is None else "Der Server hat Version %s. Sie ist für automatische Updates nicht freigegeben." % soll)
        except U.Unterbrochen as e:         # bald noch einmal: nach 5, 10, 20, 40, dann 60 Minuten
            self.merken(lage="fehler", text=str(e), geprueft=zeit)
            self.naechste = time.time() + min(STUNDE, 300 * 2 ** min(self.abrisse, 4)) + random.randrange(60)
            self.abrisse += 1
        except U.UpdateFehler as e:
            _weg(EIN["ordner"], "angaben.json") if EIN else None
            self.merken(lage="fehler", text=str(e), geprueft=zeit)
        except (OSError, zipfile.BadZipFile) as e:
            self.merken(lage="fehler", text="Das Update ließ sich nicht laden (%s)." % e, geprueft=zeit)
        return False

    def _laden(self, roh, info):
        o, art = EIN["ordner"], EIN["art"]
        _weg(o, "neu.json", "neu.zip", "neu.msi", "neu.apk")
        d, rest = _pfad(o, "laden"), U.DATEIEN[DATEI[art]][1] % info["version"] + ".teil"
        os.makedirs(d, mode=0o700, exist_ok=True)
        for n in os.listdir(d):
            if n != rest:
                _weg(o, os.path.join("laden", n))
        gesamt, behalten = info["dateien"][DATEI[art]]["groesse"], False

        def melden(phase, n):
            self.fortschritt = {"phase": phase, "geladen": n, "gesamt": gesamt}
        try:
            p = U.laden(info, DATEI[art], d, self.version, weiter=True, melden=melden)
            if art == "flatpak" and huelle_noetig(p) > EIN["huelle"]:
                self.merken(lage="paket", text="Diese Version braucht ein neues Installationspaket. Bitte einmal von Hand laden und installieren; die Daten bleiben.")
                return
            os.replace(p, _pfad(o, "neu." + DATEI[art]))
            with open(_pfad(o, "neu.json"), "wb") as f:
                f.write(roh)
            self.merken(lage="bereit", gescheitert="", text="", gewollt="")
        except U.Unterbrochen:
            behalten = True
            raise
        finally:
            _weg(o, "angaben.json", *([] if behalten else ["laden"]))

    def neustart(self):
        """Beenden und wieder öffnen: Die Fensterschleife in installiert.py achtet auf „beenden“."""
        for p in (_pfad(EIN["ordner"], "danach"), os.path.join(EIN["ordner"], "beenden")):
            with open(p, "w"):
                pass


# ---------------------------------------------------------------- vor dem Start und nach dem Beenden (installiert.py)
def _gescheitert(ordner, v, text):
    neu_weg(ordner)
    stand_schreiben(ordner, dict(stand_lesen(ordner), lage="fehler", ergebnis="fehler", version=v, gescheitert=v, versuch="", text=text))


def beim_start(ordner, version, nach_update=False):
    """Windows und Android: Ergebnis der Installation feststellen. False = das Setup läuft noch; es öffnet das Servicebuch danach selbst."""
    s = stand_lesen(ordner)
    if s["lage"] != "laeuft":
        return True
    if EIN.get("art") == "msi" and not nach_update and time.time() - float(s.get("seit") or 0) < 1800 and lebt(s.get("pid")):
        with open(_pfad(ordner, "danach"), "w"):
            pass
        return False
    _weg(ordner, "danach")
    if version == s["versuch"]:
        neu_weg(ordner)
        stand_schreiben(ordner, dict(s, lage="aktuell", ergebnis="ok", gescheitert="", versuch="", text=""))
    else:
        _gescheitert(ordner, s["versuch"], "Version %s ließ sich nicht installieren, die bisherige läuft weiter.%s"
                     % (s["versuch"], " Einzelheiten: " + _pfad(ordner, "msi.log") if EIN.get("art") == "msi" else ""))
    return True


# ---------------------------------------------------------------- Android (Aufrufe aus android_main.py)
def apk_bereit(ordner, version, still):
    """Pfad der geladenen APK, unmittelbar vor der Übergabe noch einmal geprüft – oder "". still: ohne Zutun des Benutzers, also nur mit „automatisch“."""
    s = stand_lesen(ordner)
    if s["lage"] != "bereit" or still and s["modus"] != "auto":
        return ""
    info = geprueft(ordner, "neu", "apk")
    if not info or not U.neuer(info["version"], version):
        neu_weg(ordner)
        stand_schreiben(ordner, dict(s, lage="aktuell", version=""))
        return ""
    stand_schreiben(ordner, dict(s, lage="laeuft", versuch=info["version"]))
    return _pfad(ordner, "neu.apk")


def apk_abgebrochen(ordner, text):
    """Android hat nicht installiert. Ohne Text: Der Benutzer hat abgelehnt, die Datei bleibt für später liegen."""
    s = stand_lesen(ordner)
    if s["lage"] == "laeuft":
        if text:
            _gescheitert(ordner, s["versuch"], "Version %s ließ sich nicht installieren: %s" % (s["versuch"], text[:200]))
        else:
            stand_schreiben(ordner, dict(s, lage="bereit", versuch=""))


def programm(ordner, eigen):
    """Flatpak: Ordner der geladenen Version, mit der gestartet werden soll – oder None (Programm aus dem Paket). eigen: Version des Pakets.
    Nach dem Start muss gelungen() folgen, sonst gilt die neue Version beim nächsten Mal als gescheitert."""
    s = stand_lesen(ordner)
    if s["versuch"]:
        _gescheitert(ordner, s["versuch"], "Version %s startete nicht. Es läuft wieder die bisherige." % s["versuch"])
        s = stand_lesen(ordner)
    ziel = _pfad(ordner, "programm")
    for name in ("neu", "aktiv"):
        if not os.path.exists(_pfad(ordner, name + ".json")):
            continue
        info = geprueft(ordner, name, "flatpak")
        if info and U.neuer(info["version"], eigen):
            try:
                _weg(ordner, "programm")
                os.makedirs(ziel, mode=0o700)
                ZU.entpacken(_pfad(ordner, name + ".zip"), ziel, info["version"])
            except (OSError, zipfile.BadZipFile, U.UpdateFehler):
                info = None
            if info:
                if name == "neu":
                    stand_schreiben(ordner, dict(s, versuch=info["version"]))
                return ziel
        _weg(ordner, name + ".json", name + ".zip")
        if name == "neu" and s["lage"] == "bereit":
            s = dict(s, lage="aktuell", version="")
            stand_schreiben(ordner, s)
    _weg(ordner, "programm")
    return None


def gelungen(ordner):
    """Flatpak: Die mit programm() gewählte Version läuft."""
    s = stand_lesen(ordner)
    if s["versuch"]:
        for e in ("zip", "json"):
            os.replace(_pfad(ordner, "neu." + e), _pfad(ordner, "aktiv." + e))
        stand_schreiben(ordner, dict(s, lage="aktuell", ergebnis="ok", gescheitert="", versuch="", text=""))


def beim_ende(ordner, version):
    """Nach dem Beenden: Windows startet das Setup. True = gleich wieder öffnen (macht unter Windows das Setup)."""
    danach = os.path.exists(_pfad(ordner, "danach"))
    s = stand_lesen(ordner)
    if EIN.get("art") == "msi" and s["lage"] == "bereit" and not setup_aktiv():
        info = geprueft(ordner, "neu", "msi")
        if info and U.neuer(info["version"], version):
            pid = msi_starten(_pfad(ordner, "neu.msi"), _pfad(ordner, "msi.log"), _pfad(ordner, "danach"))
            stand_schreiben(ordner, dict(s, lage="laeuft", versuch=info["version"], pid=pid, seit=time.time()))
            return False
        neu_weg(ordner)
        stand_schreiben(ordner, dict(s, lage="aktuell", version=""))
    _weg(ordner, "danach")
    return danach


# ---------------------------------------------------------------- Windows
def _system32(name):
    return os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", name)


def msi_starten(datei, protokoll, danach):
    """Losgelöst: kurz warten, bis dieses Programm beendet ist, Setup je Benutzer ohne Rückfragen; liegt dann „danach“ da, das Servicebuch wieder öffnen.
    Die Pfade gehen über Umgebungsvariablen, damit Sonderzeichen im Benutzernamen in cmd nichts bewirken."""
    env = dict(os.environ, SB_MSIEXEC=_system32("msiexec.exe"), SB_MSI=datei, SB_LOG=protokoll, SB_DANACH=danach, SB_EXE=sys.executable, SB_START=os.path.abspath(sys.argv[0]))
    befehl = ('"%s" /d /s /c "ping -n 4 127.0.0.1 >nul & start "" /wait "%%SB_MSIEXEC%%" /i "%%SB_MSI%%" /qn /norestart /l*v "%%SB_LOG%%" '
              '& if exist "%%SB_DANACH%%" start "" "%%SB_EXE%%" -I "%%SB_START%%" laptop --nach-update"') % _system32("cmd.exe")
    return subprocess.Popen(befehl, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env, cwd=_system32(""),
                            creationflags=0x08000000 | 0x200).pid         # CREATE_NO_WINDOW, CREATE_NEW_PROCESS_GROUP


def lebt(pid):
    import ctypes
    k = ctypes.windll.kernel32
    k.OpenProcess.restype = ctypes.c_void_p
    h = k.OpenProcess(0x1000, False, int(pid or 0))        # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return False
    c = ctypes.c_ulong()
    k.GetExitCodeProcess(ctypes.c_void_p(h), ctypes.byref(c))
    k.CloseHandle(ctypes.c_void_p(h))
    return c.value == 259                                  # STILL_ACTIVE


def setup_aktiv():
    """Läuft gerade irgendein Setup? Etwa die Deinstallation, die dieses Programm eben geschlossen hat."""
    import ctypes
    k = ctypes.windll.kernel32
    k.OpenMutexW.restype = ctypes.c_void_p
    h = k.OpenMutexW(0x00100000, False, "Global\\_MSIExecute")
    if h:
        k.CloseHandle(ctypes.c_void_p(h))
        return True
    return k.GetLastError() == 5       # vorhanden, aber fremd
