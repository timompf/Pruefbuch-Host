"""AES-256-GCM in reinem Python (nur Standardbibliothek) für die verschlüsselte Datensicherung des Servicebuchs (b"SBV1" + Salz + Nonce + Daten, Schlüssel per scrypt).

Die Übernahme der Datenbank des Service Assistant (bma.enc) ist seit 20.12.2026 entfernt; der Modulname bleibt, weil Server und App ihn einbinden."""
import hashlib



class SaFehler(Exception):
    pass


# ---------------------------------------------------------------- AES-256 (nur Verschlüsseln, für GCM/CTR)
_S = [0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76, 0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
      0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15, 0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
      0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84, 0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
      0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8, 0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
      0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73, 0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
      0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79, 0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
      0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a, 0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
      0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf, 0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16]


def _xt(a):
    a <<= 1
    return (a ^ 0x11b) & 0xff if a & 0x100 else a


_T0 = []
for _x in _S:
    _2, _3 = _xt(_x), _xt(_x) ^ _x
    _T0.append((_2 << 24) | (_x << 16) | (_x << 8) | _3)
_T1 = [((t >> 8) | ((t & 0xff) << 24)) for t in _T0]
_T2 = [((t >> 8) | ((t & 0xff) << 24)) for t in _T1]
_T3 = [((t >> 8) | ((t & 0xff) << 24)) for t in _T2]


def _schluessel(k):
    nk, w, rc = len(k) // 4, [int.from_bytes(k[i:i + 4], "big") for i in range(0, len(k), 4)], 1
    while len(w) < 4 * (nk + 7):
        t = w[-1]
        if len(w) % nk == 0:
            t = ((t << 8) & 0xffffffff) | (t >> 24)
            t = (_S[t >> 24] << 24) | (_S[(t >> 16) & 0xff] << 16) | (_S[(t >> 8) & 0xff] << 8) | _S[t & 0xff]
            t ^= rc << 24
            rc = _xt(rc)
        elif nk > 6 and len(w) % nk == 4:
            t = (_S[t >> 24] << 24) | (_S[(t >> 16) & 0xff] << 16) | (_S[(t >> 8) & 0xff] << 8) | _S[t & 0xff]
        w.append(w[-nk] ^ t)
    return w


def _block(w, b):
    s0, s1, s2, s3 = (int.from_bytes(b[i:i + 4], "big") ^ w[i // 4] for i in (0, 4, 8, 12))
    r = len(w) // 4 - 1
    for i in range(1, r):
        k = 4 * i
        t0 = _T0[s0 >> 24] ^ _T1[(s1 >> 16) & 0xff] ^ _T2[(s2 >> 8) & 0xff] ^ _T3[s3 & 0xff] ^ w[k]
        t1 = _T0[s1 >> 24] ^ _T1[(s2 >> 16) & 0xff] ^ _T2[(s3 >> 8) & 0xff] ^ _T3[s0 & 0xff] ^ w[k + 1]
        t2 = _T0[s2 >> 24] ^ _T1[(s3 >> 16) & 0xff] ^ _T2[(s0 >> 8) & 0xff] ^ _T3[s1 & 0xff] ^ w[k + 2]
        t3 = _T0[s3 >> 24] ^ _T1[(s0 >> 16) & 0xff] ^ _T2[(s1 >> 8) & 0xff] ^ _T3[s2 & 0xff] ^ w[k + 3]
        s0, s1, s2, s3 = t0, t1, t2, t3
    k = 4 * r
    o = b""
    for a, bb, c, d, kk in ((s0, s1, s2, s3, w[k]), (s1, s2, s3, s0, w[k + 1]), (s2, s3, s0, s1, w[k + 2]), (s3, s0, s1, s2, w[k + 3])):
        o += ((_S[a >> 24] << 24 | _S[(bb >> 16) & 0xff] << 16 | _S[(c >> 8) & 0xff] << 8 | _S[d & 0xff]) ^ kk).to_bytes(4, "big")
    return o


def _gmul(x, y):
    r, R = 0, 0xE1 << 120
    for i in range(127, -1, -1):
        if (y >> i) & 1:
            r ^= x
        x = (x >> 1) ^ R if x & 1 else x >> 1
    return r


def gcm_entschluesseln(key, nonce, daten, tag, aad):
    w = _schluessel(key)
    H = int.from_bytes(_block(w, b"\0" * 16), "big")
    tab = [[_gmul(H, b << (8 * (15 - i))) for b in range(256)] for i in range(16)]   # 8-Bit-Tabellen für GHASH

    def ghash_upd(y, blk):
        x = y ^ int.from_bytes(blk.ljust(16, b"\0"), "big")
        r = 0
        for i, b in enumerate(x.to_bytes(16, "big")):
            r ^= tab[i][b]
        return r
    y = 0
    for i in range(0, len(aad), 16):
        y = ghash_upd(y, aad[i:i + 16])
    for i in range(0, len(daten), 16):
        y = ghash_upd(y, daten[i:i + 16])
    y = ghash_upd(y, ((len(aad) * 8) << 64 | len(daten) * 8).to_bytes(16, "big"))
    j0 = nonce + b"\0\0\0\1" if len(nonce) == 12 else None
    if j0 is None:
        raise SaFehler("Unerwartete Nonce-Länge.")
    erwartet = (y ^ int.from_bytes(_block(w, j0), "big")).to_bytes(16, "big")
    if not hashlib.sha256(erwartet).digest() == hashlib.sha256(tag).digest():
        raise SaFehler("Das Passwort ist falsch (oder die Datei ist beschädigt).")
    zaehler = int.from_bytes(nonce, "big") << 32
    aus = bytearray(len(daten))
    for i in range(0, len(daten), 16):
        zaehler_n = zaehler | ((2 + i // 16) & 0xffffffff)
        ks = _block(w, zaehler_n.to_bytes(16, "big"))
        teil = daten[i:i + 16]
        aus[i:i + len(teil)] = bytes(a ^ b for a, b in zip(teil, ks))
    return bytes(aus)


def gcm_verschluesseln(key, nonce, daten, aad):
    """AES-256-GCM verschlüsseln → Geheimtext + Prüfwert (16 Byte)."""
    w = _schluessel(key)
    zaehler = int.from_bytes(nonce, "big") << 32
    aus = bytearray(len(daten))
    for i in range(0, len(daten), 16):
        ks = _block(w, (zaehler | ((2 + i // 16) & 0xffffffff)).to_bytes(16, "big"))
        teil = daten[i:i + 16]
        aus[i:i + len(teil)] = bytes(a ^ b for a, b in zip(teil, ks))
    H = int.from_bytes(_block(w, b"\0" * 16), "big")
    tab = [[_gmul(H, b << (8 * (15 - i))) for b in range(256)] for i in range(16)]

    def upd(y, blk):
        x = y ^ int.from_bytes(blk.ljust(16, b"\0"), "big")
        r = 0
        for i, b in enumerate(x.to_bytes(16, "big")):
            r ^= tab[i][b]
        return r
    y = 0
    for i in range(0, len(aad), 16):
        y = upd(y, aad[i:i + 16])
    for i in range(0, len(aus), 16):
        y = upd(y, bytes(aus[i:i + 16]))
    y = upd(y, ((len(aad) * 8) << 64 | len(aus) * 8).to_bytes(16, "big"))
    return bytes(aus) + (y ^ int.from_bytes(_block(w, nonce + b"\0\0\0\1"), "big")).to_bytes(16, "big")


SB_MAGIC = b"SBV1"


def sicherung_verschluesseln(daten, passwort):
    """Datensicherung des Servicebuchs verschlüsseln: b"SBV1" + Salz + Nonce + AES-256-GCM (Schlüssel per scrypt)."""
    import os
    salz, nonce = os.urandom(16), os.urandom(12)
    key = hashlib.scrypt(passwort.encode(), salt=salz, n=2 ** 15, r=8, p=1, maxmem=2 ** 27, dklen=32)
    return SB_MAGIC + salz + nonce + gcm_verschluesseln(key, nonce, daten, SB_MAGIC)


def sicherung_entschluesseln(blob, passwort):
    if blob[:4] != SB_MAGIC:
        raise SaFehler("Das ist keine verschlüsselte Sicherung des Servicebuchs.")
    key = hashlib.scrypt(passwort.encode(), salt=blob[4:20], n=2 ** 15, r=8, p=1, maxmem=2 ** 27, dklen=32)
    return gcm_entschluesseln(key, blob[20:32], blob[32:-16], blob[-16:], SB_MAGIC)
