# -*- coding: utf-8 -*-
"""BMA Servicebuch – Windows-Dienst ohne Zusatzpakete (ctypes, Schnittstelle der Dienststeuerung in advapi32).

Aufruf nur durch die Dienststeuerung: BMA-Servicebuch-Dienst.exe -I dienst_win.py ORDNER
„Gestartet“ meldet der Dienst erst, wenn der Server antwortet. Startet er nicht, scheitert die Installation, und Windows stellt die alte Version wieder her.
"""
import ctypes
import os
import sys
import threading
import time
import traceback
from ctypes import wintypes as W

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import installiert as I  # noqa: E402

NAME = "BMAServicebuch"
GESTOPPT, STARTET, STOPPT, LAEUFT = 1, 2, 3, 4
ANNEHMEN = 0x1 | 0x4            # Stopp, Herunterfahren
FEHLER_DIENST = 1066            # ERROR_SERVICE_SPECIFIC_ERROR


class Status(ctypes.Structure):
    _fields_ = [(n, W.DWORD) for n in ("art", "stand", "annehmen", "fehler", "eigen", "schritt", "warten")]


HAUPT = ctypes.WINFUNCTYPE(None, W.DWORD, ctypes.POINTER(W.LPWSTR))
STEUERN = ctypes.WINFUNCTYPE(W.DWORD, W.DWORD, W.DWORD, W.LPVOID, W.LPVOID)


class Eintrag(ctypes.Structure):
    _fields_ = [("name", W.LPWSTR), ("haupt", HAUPT)]


api = ctypes.WinDLL("advapi32", use_last_error=True)
api.RegisterServiceCtrlHandlerExW.argtypes = [W.LPCWSTR, STEUERN, W.LPVOID]
api.RegisterServiceCtrlHandlerExW.restype = W.HANDLE
api.SetServiceStatus.argtypes = [W.HANDLE, ctypes.POINTER(Status)]
api.StartServiceCtrlDispatcherW.argtypes = [ctypes.POINTER(Eintrag)]

ordner = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ""
halt = threading.Event()
griff = None


def melden(stand, schritt=0, fehler=0):
    s = Status(0x10, stand, ANNEHMEN if stand == LAEUFT else 0, FEHLER_DIENST if fehler else 0, fehler, schritt, 15000 if stand in (STARTET, STOPPT) else 0)
    api.SetServiceStatus(griff, ctypes.byref(s))


def protokoll(text):
    try:
        with open(os.path.join(ordner, "dienst.log"), "a", encoding="utf-8") as f:
            f.write("%s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), text))
    except OSError:
        pass


def server():
    try:
        I.server_starten(ordner)
    except BaseException as e:      # auch SystemExit aus server.py
        protokoll(str(e) if isinstance(e, I.Meldung) else traceback.format_exc())


@STEUERN
def steuern(befehl, _a, _b, _c):
    if befehl in (1, 5):            # Stopp, Herunterfahren
        melden(STOPPT, 1)
        halt.set()
    return 0


@HAUPT
def haupt(_n, _a):
    global griff
    griff = api.RegisterServiceCtrlHandlerExW(NAME, steuern, None)
    fehler, t = 0, threading.Thread(target=server, daemon=True)
    try:
        melden(STARTET, 1)
        t.start()
        port, schritt = 0, 1
        while t.is_alive() and not halt.is_set():
            schritt += 1
            melden(STARTET, schritt)
            port = int(I._lesen(os.path.join(ordner, "einstellungen.json")).get("port") or 8080)
            if I.antwortet(port) is not None:
                melden(LAEUFT)
                while t.is_alive() and not halt.wait(1):
                    pass
                break
            halt.wait(0.5)
        if not halt.is_set():
            fehler = 1
        elif "server" in sys.modules:
            sys.modules["server"].schreib_sperre.acquire(timeout=10)       # laufende Speicherung abwarten
    except Exception:
        fehler = 2
        protokoll(traceback.format_exc())
    melden(GESTOPPT, 0, fehler)


if __name__ == "__main__":
    tabelle = (Eintrag * 2)(Eintrag(NAME, haupt), Eintrag(None, HAUPT()))
    if not api.StartServiceCtrlDispatcherW(tabelle):
        print("Dieses Programm startet nur als Windows-Dienst (Fehler %d)." % ctypes.get_last_error())
        sys.exit(1)
