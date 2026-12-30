"""BMA Servicebuch – Kennwort des eigenen Mail-Kontos am Server verschlüsselt ablegen (30.12.2026)

Am Server steht das Kennwort des Ausgangsservers in der Tabelle kontomail (Spalte pw) nur verschlüsselt: „mk1:“ + Base64(Nonce + Geheimtext +
Prüfwert), AES-256-GCM, gebunden an das Konto (Zusatzdaten) – ein Wert aus einer anderen Zeile gilt nicht. Der Schlüssel (32 Byte Zufall) liegt
als eigene Datei im Datenordner (mail.schluessel, nur für den Besitzer lesbar), nicht in der Datenbank und nicht in deren Sicherungen. Fehlt die
Datei (Umzug auf einen anderen Rechner ohne sie), sind die Werte nicht mehr lesbar; das Kennwort wird dann einmal neu eingetragen.
Auf gekoppelten Geräten ist die Tabelle ohnehin mit dem Schlüssel des Geräts verschlüsselt (lib/tresor.py); dort wird dieses Modul nicht benutzt.
Verfahren: Paket „cryptography“, wenn vorhanden, sonst dasselbe Verfahren aus lib/sicherung_krypto.py (reine Standardbibliothek).
"""
import base64
import os
import threading

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except BaseException:      # nicht installiert oder auf dieser Plattform nicht ladbar
    AESGCM = None

VOR, DATEI = "mk1:", "mail.schluessel"
_sperre, _merk = threading.Lock(), {}


def verschluesselt(wert):
    return isinstance(wert, str) and wert.startswith(VOR)


def schluessel(ordner, anlegen=False):
    """Schlüssel aus <ordner>/mail.schluessel; None, wenn es ihn nicht gibt (anlegen=True erzeugt ihn dann)."""
    p = os.path.join(ordner, DATEI)
    with _sperre:
        k = _merk.get(p)
        if k and os.path.exists(p):
            return k
        try:
            with open(p, "rb") as f:
                k = f.read()
        except OSError:
            k = b""
        if len(k) != 32:
            if not anlegen:
                _merk.pop(p, None)
                return None
            k = os.urandom(32)
            neu = p + ".neu"
            fd = os.open(neu, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            try:
                os.write(fd, k)
                os.fsync(fd)
            finally:
                os.close(fd)
            try:
                os.chmod(neu, 0o600)
            except OSError:
                pass
            os.replace(neu, p)
        _merk[p] = k
        return k


def _zusatz(benutzer):
    return ("kontomail|pw|%s" % benutzer).encode("utf-8")


def ein(key, benutzer, klar):
    """Kennwort im Klartext → Wert für die Spalte pw ('' bleibt '')"""
    if not klar:
        return ""
    nonce, daten = os.urandom(12), str(klar).encode("utf-8")
    if AESGCM:
        ct = AESGCM(key).encrypt(nonce, daten, _zusatz(benutzer))
    else:
        import sicherung_krypto as SK
        ct = SK.gcm_verschluesseln(key, nonce, daten, _zusatz(benutzer))
    return VOR + base64.b64encode(nonce + ct).decode("ascii")


def aus(key, benutzer, wert):
    """Wert der Spalte pw → Kennwort im Klartext; None, wenn er sich nicht lesen lässt (Schlüssel fehlt, fremde Zeile, beschädigt)"""
    if not wert:
        return ""
    if not verschluesselt(wert) or not key:
        return None
    try:
        roh = base64.b64decode(wert[len(VOR):], validate=True)
        nonce, ct = roh[:12], roh[12:]
        if len(ct) < 16:
            return None
        if AESGCM:
            return AESGCM(key).decrypt(nonce, ct, _zusatz(benutzer)).decode("utf-8")
        import sicherung_krypto as SK
        return SK.gcm_entschluesseln(key, nonce, ct[:-16], ct[-16:], _zusatz(benutzer)).decode("utf-8")
    except Exception:
        return None
