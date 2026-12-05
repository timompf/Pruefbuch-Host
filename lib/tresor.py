"""BMA Servicebuch – Verschlüsselung der Daten auf gekoppelten Geräten (seit 1.5.1)

Auf einem Gerät (Android-App, geraet.py) liegen die Inhalte der Datenbank und alle Dateien verschlüsselt. Der Schlüssel des Geräts (32 Byte
Zufall) steht nie im Klartext auf dem Speicher:
  * eingepackt mit dem Passwort des Kontos (Tabelle tresor) – damit öffnet die Anmeldung die Daten auch ohne Verbindung, solange die
    Sperrfrist läuft. Läuft sie ab oder wird das Gerät gesperrt, löscht das Gerät diese Fassung;
  * eingepackt mit einem Geheimnis, das nur der Server kennt (meta tresor_srv) – der Server gibt es nur einem nicht gesperrten Gerät und nur
    gegen das Passwort des gebundenen Kontos heraus. Nach Ablauf der Sperrfrist ist das der einzige Weg zu den Daten.
Im laufenden Programm steht der Schlüssel nur im Arbeitsspeicher (schluessel), solange jemand angemeldet ist.

Verfahren: AES-256-GCM, wenn das Paket „cryptography“ vorhanden ist (in der Android-App immer). Sonst – z. B. geraet.py auf einem Laptop ohne
Zusatzpakete – ein Verfahren aus der Standardbibliothek: Schlüsselstrom aus SHAKE-256, Prüfwert HMAC-SHA-256 (verschlüsseln, dann prüfen).
Jeder Wert trägt die Kennung seines Verfahrens; Klartext aus älteren Versionen wird unverändert gelesen und beim nächsten Schreiben verschlüsselt.
"""
import base64
import hashlib
import hmac
import json
import os

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    AES = True
except BaseException:      # nicht installiert oder auf dieser Plattform nicht ladbar (ein beschädigtes Paket bricht mit eigenen Fehlerklassen ab)
    AESGCM, AES = None, False

if os.environ.get("SB_OHNE_AES"):          # für Tests des Verfahrens aus der Standardbibliothek
    AES = False
VOR_TEXT, VOR_DATEI, BLOCK = "sbv:", b"SBT\x01", 1 << 20
schluessel = None          # Schlüssel des Geräts, solange es geöffnet ist


class TresorZu(Exception):
    """Die Daten des Geräts sind nicht geöffnet (niemand angemeldet, Sperrfrist abgelaufen oder Gerät gesperrt)."""


class TresorFehler(Exception):
    pass


def offen():
    return schluessel is not None


def _key(key=None):
    k = key if key is not None else schluessel
    if k is None:
        raise TresorZu("Die Daten dieses Geräts sind gesperrt. Bitte anmelden.")
    return k


def _strom(ke, nonce, daten):
    out = []
    for i in range(0, len(daten), BLOCK):
        teil = daten[i:i + BLOCK]
        s = hashlib.shake_256(ke + nonce + (i // BLOCK).to_bytes(8, "big")).digest(len(teil))
        out.append((int.from_bytes(teil, "little") ^ int.from_bytes(s, "little")).to_bytes(len(teil), "little"))
    return b"".join(out)


def verschl(klar, key=None):
    """Bytes → Kennung des Verfahrens (1 Byte) + Geheimtext"""
    k = _key(key)
    if AES:
        nonce = os.urandom(12)
        return b"a" + nonce + AESGCM(k).encrypt(nonce, klar, None)
    ke, km = hashlib.sha256(b"sb-enc" + k).digest(), hashlib.sha256(b"sb-mac" + k).digest()
    nonce = os.urandom(16)
    ct = _strom(ke, nonce, klar)
    return b"s" + nonce + hmac.new(km, nonce + ct, hashlib.sha256).digest()[:16] + ct


def entschl(blob, key=None):
    k = _key(key)
    art, rest = blob[:1], blob[1:]
    try:
        if art == b"a":
            if not AES:
                raise TresorFehler("Diese Daten wurden mit AES verschlüsselt; dafür fehlt hier das Paket „cryptography“ (pip install cryptography).")
            return AESGCM(k).decrypt(rest[:12], rest[12:], None)
        if art == b"s" and len(rest) >= 32:
            ke, km = hashlib.sha256(b"sb-enc" + k).digest(), hashlib.sha256(b"sb-mac" + k).digest()
            nonce, mac, ct = rest[:16], rest[16:32], rest[32:]
            if hmac.compare_digest(mac, hmac.new(km, nonce + ct, hashlib.sha256).digest()[:16]):
                return _strom(ke, nonce, ct)
    except TresorFehler:
        raise
    except Exception:
        pass
    raise TresorFehler("Daten lassen sich nicht entschlüsseln (falscher Schlüssel oder beschädigt).")


# ---------------------------------------------------------------- Werte der Datenbank (als SQL-Funktionen sb_enc / sb_dec eingehängt)
def enc_text(v):
    if v is None or (isinstance(v, str) and v.startswith(VOR_TEXT)):
        return v
    return VOR_TEXT + base64.b64encode(verschl(str(v).encode("utf-8"))).decode("ascii")


def dec_text(v):
    if not isinstance(v, str) or not v.startswith(VOR_TEXT):
        return v                      # Klartext (ältere Version) oder kein Text
    return entschl(base64.b64decode(v[len(VOR_TEXT):])).decode("utf-8")


# ---------------------------------------------------------------- Dateien
def enc_bytes(b):
    return b if b[:4] == VOR_DATEI else VOR_DATEI + verschl(b)


def dec_bytes(b):
    return entschl(b[4:]) if b[:4] == VOR_DATEI else b


# ---------------------------------------------------------------- Schlüssel einpacken
def _kek(passwort, salz, art):
    if art == "scrypt":
        return hashlib.scrypt(passwort.encode("utf-8"), salt=salz, n=2 ** 14, r=8, p=1, maxmem=2 ** 26, dklen=32)
    return hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), b"sb-wrap" + salz, 300000)


def einpacken(passwort, key=None):
    """Geräteschlüssel mit einem Passwort einpacken → Text"""
    salz = os.urandom(16)
    art = "scrypt" if hasattr(hashlib, "scrypt") else "pbkdf2"
    try:
        kek = _kek(passwort, salz, art)
    except (ValueError, AttributeError):          # scrypt in diesem Python nicht nutzbar
        art = "pbkdf2"
        kek = _kek(passwort, salz, art)
    return json.dumps({"k": art, "s": base64.b64encode(salz).decode(), "c": base64.b64encode(verschl(_key(key), kek)).decode()})


def auspacken(passwort, paket):
    """→ Geräteschlüssel oder None (Passwort passt nicht)."""
    try:
        p = json.loads(paket or "")
        key = entschl(base64.b64decode(p["c"]), _kek(passwort, base64.b64decode(p["s"]), p.get("k") or "pbkdf2"))
        return key if len(key) == 32 else None
    except (ValueError, KeyError, TypeError, TresorFehler):
        return None


def einpacken_roh(geheimnis, key=None):
    """Geräteschlüssel mit dem Geheimnis einpacken, das nur der Server aufbewahrt."""
    return base64.b64encode(verschl(_key(key), hashlib.sha256(b"sb-srv" + geheimnis).digest())).decode()


def auspacken_roh(geheimnis, paket):
    try:
        key = entschl(base64.b64decode(paket or ""), hashlib.sha256(b"sb-srv" + geheimnis).digest())
        return key if len(key) == 32 else None
    except (ValueError, TresorFehler):
        return None
