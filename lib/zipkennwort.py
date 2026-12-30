"""Datei in ein ZIP mit Kennwort legen (AES-256, Format WinZip AE-2): lesbar mit 7-Zip und WinRAR. Eine einzige Datei im ZIP, damit von außen keine Namen zu sehen sind.
Braucht das Paket cryptography (wie die verschlüsselte Sicherung)."""
import hashlib
import hmac
import os
import secrets
import struct

BLOCK = 1 << 20
GRENZE = 0xFFFFFFFF - 1024


def _schluessel(kennwort, salz):
    k = hashlib.pbkdf2_hmac("sha1", kennwort.encode("utf-8"), salz, 1000, 66)
    return k[:32], k[32:64], k[64:]


class _Strom:
    """AES-CTR mit Zähler ab 1, niederwertiges Byte zuerst (so verlangt es das Format)."""
    def __init__(self, schluessel):
        from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
        self.e = Cipher(algorithms.AES(schluessel), modes.ECB()).encryptor()
        self.n = 1

    def __call__(self, b):
        z = (len(b) + 15) // 16
        s = self.e.update(b"".join(i.to_bytes(16, "little") for i in range(self.n, self.n + z)))[:len(b)]
        self.n += z
        return (int.from_bytes(b, "big") ^ int.from_bytes(s, "big")).to_bytes(len(b), "big")


def verschluesseln(quelle, ziel, kennwort, name):
    gross = os.path.getsize(quelle)
    if gross > GRENZE:
        raise ValueError("zu groß")
    salz = secrets.token_bytes(16)
    ks, km, pruef = _schluessel(kennwort, salz)
    n, laenge = name.encode("utf-8"), gross + 28                  # Salz 16, Prüfwert 2, Siegel 10
    zusatz = struct.pack("<HHHBBBH", 0x9901, 7, 2, 0x41, 0x45, 3, 0)
    kopf = struct.pack("<HHHHHIIIHH", 51, 0x801, 99, 0, 0x21, 0, laenge, gross, len(n), len(zusatz))
    strom, siegel = _Strom(ks), hmac.new(km, digestmod=hashlib.sha1)
    with open(quelle, "rb") as q, open(ziel, "wb") as z:
        z.write(b"PK\x03\x04" + kopf + n + zusatz + salz + pruef)
        while True:
            b = q.read(BLOCK)
            if not b:
                break
            c = strom(b)
            siegel.update(c)
            z.write(c)
        z.write(siegel.digest()[:10])
        ab = z.tell()
        verz = b"PK\x01\x02" + struct.pack("<H", 51) + kopf + struct.pack("<HHHII", 0, 0, 0, 0, 0) + n + zusatz
        z.write(verz + b"PK\x05\x06" + struct.pack("<HHHHIIH", 0, 0, 1, 1, len(verz), ab, 0))


def entschluesseln(quelle, kennwort):
    """Gegenstück für die Tests → Inhalt."""
    with open(quelle, "rb") as f:
        b = f.read()
    gross, ln, lz = struct.unpack("<IHH", b[22:30])
    a = 30 + ln + lz
    ks, km, pruef = _schluessel(kennwort, b[a:a + 16])
    c = b[a + 18:a + 18 + gross]
    if b[a + 16:a + 18] != pruef or not hmac.compare_digest(hmac.new(km, c, hashlib.sha1).digest()[:10], b[a + 18 + gross:a + 28 + gross]):
        raise ValueError("Kennwort falsch oder Datei beschädigt")
    return _Strom(ks)(c)
