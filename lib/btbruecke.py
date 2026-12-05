"""Bluetooth-Brücke des Servers (seit 1.5.1, aus dem Service Assistant übernommen): Abgleich der Android-App über Bluetooth ohne Netzwerk.

Die App baut eine serielle Bluetooth-Verbindung (RFCOMM) zum PC auf. Diese Brücke nimmt sie an und reicht die Bytes unverändert an den
Server weiter. Dadurch gelten dieselben Regeln wie im Netzwerk: Das Gerät meldet sich mit seinem Geräte-Kennwort an und erreicht nur die
Schnittstellen für gekoppelte Geräte. Läuft der Server mit https, reicht die Verschlüsselung von der App bis zum Server.

Unterstützt: Windows und Linux (BlueZ), über das Python-Modul socket (AF_BLUETOOTH, BTPROTO_RFCOMM). macOS wird nicht unterstützt.
Der PC lauscht auf einem festen RFCOMM-Kanal (Standard 22, einstellbar). Unter Windows wird zusätzlich ein Dienst (SDP) mit der eigenen
Dienstkennung angemeldet, damit die App den Kanal auch ohne Kanalnummer findet; unter Linux verbindet die App direkt über die Kanalnummer.
Vorher müssen PC und Handy im Betriebssystem einmal per Bluetooth gekoppelt werden.
"""
import socket, sys, threading, time

DIENST_UUID = "5b6f1c7e-2d43-4a8f-9c51-0e7a3b9d4f62"   # gleiche Kennung in der App (BtTunnel.kt)
STANDARD_KANAL = 22
PUFFER = 16 * 1024

ZUSTAND = {"laeuft": False, "kanal": 0, "fehler": "", "verbindungen": 0, "zuletzt": None, "sdp": False, "ziel_port": 0, "ziel_host": "127.0.0.1"}
_srv = {"sock": None, "stop": False}


def verfuegbar():
    """(bool, Grund) – ob dieses System Bluetooth-RFCOMM über Python kann."""
    if sys.platform == "darwin":
        return False, "macOS wird für die Bluetooth-Synchronisierung nicht unterstützt."
    if not (hasattr(socket, "AF_BLUETOOTH") and hasattr(socket, "BTPROTO_RFCOMM")):
        return False, "Dieses Python unterstützt kein Bluetooth (AF_BLUETOOTH fehlt)."
    return True, ""


def _pumpe(a, b):
    try:
        while True:
            d = a.recv(PUFFER)
            if not d:
                break
            b.sendall(d)
    except OSError:
        pass
    finally:
        for s in (a, b):
            try:
                s.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def _verbindung(bt, ziel_port):
    try:
        tcp = socket.create_connection((ZUSTAND.get("ziel_host") or "127.0.0.1", ziel_port), timeout=10)
        tcp.settimeout(None)
    except OSError as e:
        ZUSTAND["fehler"] = f"Server nicht erreichbar: {e}"
        bt.close()
        return
    ZUSTAND["verbindungen"] += 1
    ZUSTAND["zuletzt"] = time.strftime("%Y-%m-%dT%H:%M:%S")
    t = threading.Thread(target=_pumpe, args=(tcp, bt), daemon=True)
    t.start()
    _pumpe(bt, tcp)
    t.join(timeout=5)
    for s in (bt, tcp):
        try:
            s.close()
        except OSError:
            pass


def _binden(kanal):
    s = socket.socket(socket.AF_BLUETOOTH, socket.SOCK_STREAM, socket.BTPROTO_RFCOMM)
    letzter = None
    for adr in (getattr(socket, "BDADDR_ANY", "00:00:00:00:00:00"), "00:00:00:00:00:00", ""):
        try:
            s.bind((adr, kanal))
            return s
        except (OSError, TypeError) as e:
            letzter = e
    s.close()
    raise OSError(f"RFCOMM-Kanal {kanal} lässt sich nicht öffnen ({letzter}). Ist Bluetooth eingeschaltet und der Kanal frei?")


def start(ziel_port, kanal=STANDARD_KANAL, ziel_host="127.0.0.1"):
    """Brücke starten (einmal). ziel_port: Port des Servers auf diesem Rechner. Gibt (ok, Text) zurück."""
    ZUSTAND["ziel_host"] = ziel_host or "127.0.0.1"
    ok, grund = verfuegbar()
    if not ok:
        ZUSTAND["fehler"] = grund
        return False, grund
    if ZUSTAND["laeuft"]:
        return True, "läuft bereits"
    try:
        s = _binden(int(kanal))
        s.listen(2)
    except OSError as e:
        ZUSTAND["fehler"] = str(e)
        return False, str(e)
    _srv.update(sock=s, stop=False)
    ZUSTAND.update(laeuft=True, kanal=int(kanal), fehler="", ziel_port=ziel_port)
    if sys.platform.startswith("win"):
        try:
            ZUSTAND["sdp"] = _windows_sdp(s, int(kanal))
        except Exception as e:   # Dienstanmeldung ist eine Hilfe, kein Muss (Verbindung über die Kanalnummer geht trotzdem)
            ZUSTAND["sdp"] = False
            ZUSTAND["fehler"] = f"Dienst nicht angemeldet ({type(e).__name__}) – Verbindung über Kanal {kanal}"

    def schleife():
        while not _srv["stop"]:
            try:
                bt, _ = s.accept()
            except OSError:
                if _srv["stop"]:
                    break
                time.sleep(1)
                continue
            threading.Thread(target=_verbindung, args=(bt, ziel_port), daemon=True).start()
        ZUSTAND["laeuft"] = False
    threading.Thread(target=schleife, daemon=True).start()
    return True, f"Bluetooth bereit (Kanal {kanal})"


def stop():
    _srv["stop"] = True
    s = _srv.get("sock")
    if s:
        try:
            s.close()
        except OSError:
            pass
    ZUSTAND["laeuft"] = False


def _windows_sdp(sock, kanal):
    """Dienst (SDP) unter Windows anmelden: WSASetServiceW mit SOCKADDR_BTH (AF_BTH, Dienstkennung, Kanal). True bei Erfolg."""
    import ctypes, uuid
    from ctypes import wintypes

    class GUID(ctypes.Structure):
        _fields_ = [("Data1", wintypes.DWORD), ("Data2", wintypes.WORD), ("Data3", wintypes.WORD), ("Data4", ctypes.c_ubyte * 8)]

    class SOCKADDR_BTH(ctypes.Structure):
        _pack_ = 1
        _fields_ = [("addressFamily", ctypes.c_ushort), ("btAddr", ctypes.c_ulonglong), ("serviceClassId", GUID), ("port", ctypes.c_ulong)]

    class SOCKET_ADDRESS(ctypes.Structure):
        _fields_ = [("lpSockaddr", ctypes.c_void_p), ("iSockaddrLength", ctypes.c_int)]

    class CSADDR_INFO(ctypes.Structure):
        _fields_ = [("LocalAddr", SOCKET_ADDRESS), ("RemoteAddr", SOCKET_ADDRESS), ("iSocketType", ctypes.c_int), ("iProtocol", ctypes.c_int)]

    class WSAQUERYSETW(ctypes.Structure):
        _fields_ = [("dwSize", wintypes.DWORD), ("lpszServiceInstanceName", wintypes.LPWSTR), ("lpServiceClassId", ctypes.POINTER(GUID)),
                    ("lpVersion", ctypes.c_void_p), ("lpszComment", wintypes.LPWSTR), ("dwNameSpace", wintypes.DWORD), ("lpNSProviderId", ctypes.c_void_p),
                    ("lpszContext", wintypes.LPWSTR), ("dwNumberOfProtocols", wintypes.DWORD), ("lpafpProtocols", ctypes.c_void_p),
                    ("lpszQueryString", wintypes.LPWSTR), ("dwNumberOfCsAddrs", wintypes.DWORD), ("lpcsaBuffer", ctypes.POINTER(CSADDR_INFO)),
                    ("dwOutputFlags", wintypes.DWORD), ("lpBlob", ctypes.c_void_p)]

    u = uuid.UUID(DIENST_UUID)
    g = GUID(u.fields[0], u.fields[1], u.fields[2], (ctypes.c_ubyte * 8)(*u.bytes[8:]))
    adr = sock.getsockname()
    mac = str(adr[0] if isinstance(adr, tuple) else adr).replace(":", "")
    bth = SOCKADDR_BTH(32, int(mac or "0", 16), GUID(), kanal)   # AF_BTH = 32
    cs = CSADDR_INFO(SOCKET_ADDRESS(ctypes.cast(ctypes.pointer(bth), ctypes.c_void_p), ctypes.sizeof(bth)), SOCKET_ADDRESS(None, 0), 1, 3)  # SOCK_STREAM, BTHPROTO_RFCOMM
    qs = WSAQUERYSETW()
    qs.dwSize = ctypes.sizeof(WSAQUERYSETW)
    qs.lpszServiceInstanceName = "BMA Servicebuch Abgleich"
    qs.lpServiceClassId = ctypes.pointer(g)
    qs.lpszComment = "BMA Servicebuch"
    qs.dwNameSpace = 16   # NS_BTH
    qs.dwNumberOfCsAddrs = 1
    qs.lpcsaBuffer = ctypes.pointer(cs)
    r = ctypes.windll.ws2_32.WSASetServiceW(ctypes.byref(qs), 0, 0)   # RNRSERVICE_REGISTER
    _windows_sdp.halten = (g, bth, cs, qs)   # Speicher nicht freigeben, solange der Dienst angemeldet ist
    return r == 0
