"""Eigenes Zertifikat für https nur mit der Standardbibliothek (28.12.2026) – damit der Server auch ohne das Paket cryptography und ohne das
Programm openssl https anbieten kann. Erzeugt einmalig einen Schlüssel (P-256) und ein selbst signiertes Zertifikat (X.509 v3, ECDSA mit SHA-256).
Nur dafür gedacht: Die Verbindungen selbst verschlüsselt das Modul ssl von Python."""
import base64
import datetime
import hashlib
import secrets

P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
G = (0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5)


def _plus(a, b):
    if a is None or b is None:
        return a or b
    if a[0] == b[0]:
        if (a[1] + b[1]) % P == 0:
            return None
        s = (3 * a[0] * a[0] - 3) * pow(2 * a[1], P - 2, P) % P
    else:
        s = (b[1] - a[1]) * pow(b[0] - a[0], P - 2, P) % P
    x = (s * s - a[0] - b[0]) % P
    return x, (s * (a[0] - x) - a[1]) % P


def _mal(k, q=G):
    r = None
    while k:
        if k & 1:
            r = _plus(r, q)
        q, k = _plus(q, q), k >> 1
    return r


# ---------------------------------------------------------------- DER
def _der(art, *teile):
    b = b"".join(teile)
    if len(b) < 128:
        return bytes([art, len(b)]) + b
    n = (len(b).bit_length() + 7) // 8
    return bytes([art, 0x80 | n]) + len(b).to_bytes(n, "big") + b


def _folge(*t):
    return _der(0x30, *t)


def _zahl(n):
    return _der(2, n.to_bytes(n.bit_length() // 8 + 1, "big"))


def _bits(b):
    return _der(3, b"\0", b)


def _zeit(t):
    return _der(0x17, t.strftime("%y%m%d%H%M%SZ").encode()) if t.year < 2050 else _der(0x18, t.strftime("%Y%m%d%H%M%SZ").encode())


EC_KEY, P256 = bytes.fromhex("06072a8648ce3d0201"), bytes.fromhex("06082a8648ce3d030107")
ECDSA_SHA256 = _folge(bytes.fromhex("06082a8648ce3d040302"))
CN, SAN = bytes.fromhex("0603550403"), bytes.fromhex("0603551d11")


def _pem(art, der):
    t = base64.b64encode(der).decode()
    return "-----BEGIN %s-----\n%s\n-----END %s-----\n" % (art, "\n".join(t[i:i + 64] for i in range(0, len(t), 64)), art)


def erzeugen(name, dns=(), ips=(), tage=3650):
    """→ (Zertifikat, Schlüssel) als PEM. name: angezeigter Name; dns, ips: Namen und IPv4-Adressen, für die es gilt."""
    geheim = secrets.randbelow(N - 1) + 1
    x, y = _mal(geheim)
    punkt = b"\x04" + x.to_bytes(32, "big") + y.to_bytes(32, "big")
    wer = _folge(_der(0x31, _folge(CN, _der(0x0c, name.encode("utf-8")[:64].decode("utf-8", "ignore").encode("utf-8")))))
    jetzt = datetime.datetime.now(datetime.timezone.utc)
    namen = [_der(0x82, d.encode("ascii")) for d in dns] + [_der(0x87, bytes(int(z) for z in i.split("."))) for i in ips]
    kern = _folge(_der(0xa0, _zahl(2)), _zahl(secrets.randbits(120) | 1), ECDSA_SHA256, wer,
                  _folge(_zeit(jetzt - datetime.timedelta(days=1)), _zeit(jetzt + datetime.timedelta(days=tage))), wer,
                  _folge(_folge(EC_KEY, P256), _bits(punkt)), _der(0xa3, _folge(_folge(SAN, _der(4, _folge(*namen))))) if namen else b"")
    e = int.from_bytes(hashlib.sha256(kern).digest(), "big")
    r = s = 0
    while not r or not s:
        k = secrets.randbelow(N - 1) + 1
        r = _mal(k)[0] % N
        s = pow(k, N - 2, N) * (e + r * geheim) % N
    crt = _folge(kern, ECDSA_SHA256, _bits(_folge(_zahl(r), _zahl(s))))
    key = _folge(_zahl(0), _folge(EC_KEY, P256), _der(4, _folge(_zahl(1), _der(4, geheim.to_bytes(32, "big")), _der(0xa1, _bits(punkt)))))
    return _pem("CERTIFICATE", crt), _pem("PRIVATE KEY", key)
