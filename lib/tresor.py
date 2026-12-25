"""BMA Servicebuch – Verschlüsselung der Daten auf gekoppelten Geräten (seit 1.5.1)

Auf einem Gerät (Android-App, geraet.py) liegen die Inhalte der Datenbank und alle Dateien verschlüsselt. Der Schlüssel des Geräts (32 Byte
Zufall) steht nie im Klartext auf dem Speicher:
  * eingepackt mit dem Passwort des Kontos (Tabelle tresor) – damit öffnet die Anmeldung die Daten auch ohne Verbindung, solange die
    Sperrfrist läuft. Läuft sie ab oder wird das Gerät gesperrt, löscht das Gerät diese Fassung;
  * eingepackt mit einem Geheimnis, das nur der Server kennt (meta tresor_srv) – der Server gibt es nur einem nicht gesperrten Gerät und nur
    gegen das Passwort des gebundenen Kontos heraus. Nach Ablauf der Sperrfrist ist das der einzige Weg zu den Daten.
  * in der Android-App wahlweise mit einem Geheimnis, das der Android Keystore nur nach Fingerabdruck oder Gesicht freigibt (tresor.bio,
    25.12.2026). Es steht in der Zeile des Passwortpakets und wird mit ihr gelöscht – Sperrfrist und Gerätesperre gelten also ebenso.
Im laufenden Programm steht der Schlüssel nur im Arbeitsspeicher (schluessel), solange jemand angemeldet ist.

Verfahren: AES-256-GCM aus dem Paket „cryptography“ (seit 1.5.2 Pflicht für Geräte; in der Android-App immer vorhanden). Jeder Wert ist mit
Zusatzdaten an seinen Platz gebunden (Tabelle, Spalte, Datensatz bzw. Datei-Kennung): vertauschte oder eingeschleuste Werte fallen auf.
Nach der Umschlüsselung des Bestands (streng) werden Klartext und ältere Formate nicht mehr angenommen. Ältere Formate (1.5.0 Klartext, 1.5.1 „sbv:“
und das frühere Verfahren aus der Standardbibliothek) werden nur noch gelesen, um sie umzuschlüsseln.
In der Android-App liegt das mit dem Passwort eingepackte Schlüsselpaket zusätzlich im Android Keystore eingepackt (ks1:): Eine Kopie der Datenbank
lässt sich außerhalb des Geräts nicht offline angreifen.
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
VOR_TEXT, VOR_DATEI, BLOCK = "sbv:", b"SBT\x01", 1 << 20         # Formate bis 1.5.1 (nur noch lesen)
VOR_TEXT2, VOR_DATEI2 = "sbw:", b"SBT\x02"                          # seit 1.5.2: mit Zusatzdaten (Platz des Werts)
schluessel = None          # Schlüssel des Geräts, solange es geöffnet ist
streng = False             # True, sobald der Bestand umgeschlüsselt ist: Klartext und alte Formate gelten dann als Manipulation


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


def verschl(klar, key=None, aad=None):
    """Bytes → Kennung des Verfahrens (1 Byte) + Geheimtext (AES-256-GCM; aad = Zusatzdaten, die beim Entschlüsseln gleich sein müssen)"""
    k = _key(key)
    if not AES:
        raise TresorFehler("Für die verschlüsselten Daten des Geräts fehlt das Paket „cryptography“ (pip install cryptography).")
    nonce = os.urandom(12)
    return b"a" + nonce + AESGCM(k).encrypt(nonce, klar, aad.encode("utf-8") if isinstance(aad, str) else aad)


def entschl(blob, key=None, aad=None):
    k = _key(key)
    art, rest = blob[:1], blob[1:]
    try:
        if art == b"a":
            if not AES:
                raise TresorFehler("Diese Daten wurden mit AES verschlüsselt; dafür fehlt hier das Paket „cryptography“ (pip install cryptography).")
            return AESGCM(k).decrypt(rest[:12], rest[12:], aad.encode("utf-8") if isinstance(aad, str) else aad)
        if art == b"s" and len(rest) >= 32 and aad is None:      # früheres Verfahren aus der Standardbibliothek (nur noch lesen)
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
def enc_text(v, aad=""):
    if v is None:
        return v
    return VOR_TEXT2 + base64.b64encode(verschl(str(v).encode("utf-8"), aad=aad or "")).decode("ascii")


def dec_text(v, aad=""):
    if not isinstance(v, str):
        return v
    if v.startswith(VOR_TEXT2):
        return entschl(base64.b64decode(v[len(VOR_TEXT2):]), aad=aad or "").decode("utf-8")
    if streng:
        raise TresorFehler("Ein geschützter Wert liegt unverschlüsselt bzw. im alten Format vor – die Datenbank des Geräts wurde verändert.")
    if v.startswith(VOR_TEXT):
        return entschl(base64.b64decode(v[len(VOR_TEXT):])).decode("utf-8")      # Format 1.5.1
    return v                      # Klartext aus 1.5.0


# ---------------------------------------------------------------- Dateien
def enc_bytes(b, aad=""):
    return VOR_DATEI2 + verschl(b, aad=aad or "")


def dec_bytes(b, aad=""):
    if b[:4] == VOR_DATEI2:
        return entschl(b[4:], aad=aad or "")
    if streng:
        raise TresorFehler("Eine Datei des Geräts liegt unverschlüsselt bzw. im alten Format vor – sie wurde verändert.")
    return entschl(b[4:]) if b[:4] == VOR_DATEI else b


# ---------------------------------------------------------------- Schlüssel einpacken
def _kek(passwort, salz, art):
    if art == "scrypt16":            # seit 1.5.2 (64 MiB Speicher je Versuch)
        return hashlib.scrypt(passwort.encode("utf-8"), salt=salz, n=2 ** 16, r=8, p=1, maxmem=2 ** 27, dklen=32)
    if art == "scrypt":              # bis 1.5.1
        return hashlib.scrypt(passwort.encode("utf-8"), salt=salz, n=2 ** 14, r=8, p=1, maxmem=2 ** 26, dklen=32)
    return hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), b"sb-wrap" + salz, 300000)


def _keystore():
    """Android Keystore der App (de.servicebuch.Schluesselbund) oder None (Laptop, Tests)."""
    try:
        from java import jclass
        return jclass("de.servicebuch.Schluesselbund")
    except Exception:
        return None


def ks_ein(text):
    """Schlüsselpaket zusätzlich mit einem nicht exportierbaren Schlüssel des Android Keystore einpacken (ks1:); ohne Keystore unverändert."""
    ks = _keystore()
    if ks is None:
        return text
    try:
        return "ks1:" + str(ks.einpacken(text))
    except Exception:
        return text


def ks_aus(text):
    """→ inneres Paket oder None (Keystore-Schlüssel fehlt bzw. Paket passt nicht zu diesem Gerät)."""
    if not str(text or "").startswith("ks1:"):
        return text
    ks = _keystore()
    if ks is None:
        return None
    try:
        return str(ks.auspacken(text[4:]))
    except Exception:
        return None


def einpacken(passwort, key=None):
    """Geräteschlüssel mit einem Passwort einpacken → Text (in der App zusätzlich im Keystore eingepackt)"""
    salz = os.urandom(16)
    art = "scrypt16" if hasattr(hashlib, "scrypt") else "pbkdf2"
    try:
        kek = _kek(passwort, salz, art)
    except (ValueError, AttributeError, MemoryError):          # scrypt in diesem Python nicht nutzbar
        art = "pbkdf2"
        kek = _kek(passwort, salz, art)
    return ks_ein(json.dumps({"k": art, "s": base64.b64encode(salz).decode(), "c": base64.b64encode(verschl(_key(key), kek)).decode()}))


def auspacken(passwort, paket):
    """→ Geräteschlüssel oder None (Passwort passt nicht)."""
    try:
        p = json.loads(ks_aus(paket) or "")
        key = entschl(base64.b64decode(p["c"]), _kek(passwort, base64.b64decode(p["s"]), p.get("k") or "pbkdf2"))
        return key if len(key) == 32 else None
    except (ValueError, KeyError, TypeError, TresorFehler):
        return None


def einpacken_roh(geheimnis, key=None, zweck=b"sb-srv"):
    """Geräteschlüssel mit einem Geheimnis (32 Byte Zufall) einpacken: sb-srv = bewahrt nur der Server auf, sb-bio = gibt nur der Sensor des Handys frei."""
    return base64.b64encode(verschl(_key(key), hashlib.sha256(zweck + geheimnis).digest())).decode()


def auspacken_roh(geheimnis, paket, zweck=b"sb-srv"):
    try:
        key = entschl(base64.b64decode(paket or ""), hashlib.sha256(zweck + geheimnis).digest())
        return key if len(key) == 32 else None
    except (ValueError, TresorFehler):
        return None
