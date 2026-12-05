"""Übernahme der verschlüsselten Datenbank des Service Assistant (bma.enc) – nur Python-Standardbibliothek.

Format (Service Assistant app.py): b"BMA1" + Salz (16) + Nonce (12) + AES-256-GCM(SQL-Abbild, AAD = b"BMA1"); Schlüssel = scrypt(Passwort, Salz, n=2^15, r=8, p=1, 32 Byte).
AES und GHASH sind hier in reinem Python umgesetzt (langsamer als eine Bibliothek, für Datenbanken bis einige 10 MB aber ausreichend).
Das SQL-Abbild wird in eine Datenbank im Arbeitsspeicher geladen und auf die Datensätze des Servicebuchs abgebildet:
Kunden → Kunden, Objekt/Anlage → Objekt + Anlage (Meldegruppen, Ansteuerungen, Akkus, Steuermatrix, QR-Kennung), Mängel, Aufträge, Termine,
abgeschlossene Prüfungen und Vorgänge als schreibgeschützte Protokolle, Dokumente als Dateien. Kennungen „sa-…“ bleiben bei erneutem Einlesen gleich."""
import hashlib, html, json, re, sqlite3

MAGIC = b"BMA1"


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


def entschluesseln(blob, passwort):
    if len(blob) < 48 or blob[:4] != MAGIC:
        raise SaFehler("Das ist keine Datenbank des Service Assistant (bma.enc).")
    salz, nonce, rest = blob[4:20], blob[20:32], blob[32:]
    try:
        key = hashlib.scrypt(passwort.encode(), salt=salz, n=2 ** 15, r=8, p=1, maxmem=2 ** 27, dklen=32)
    except (ValueError, AttributeError):
        raise SaFehler("Dieses Python kann scrypt nicht (OpenSSL zu alt).")
    return gcm_entschluesseln(key, nonce, rest[:-16], rest[-16:], MAGIC)


# ---------------------------------------------------------------- Abbildung
def _j(v, std):
    try:
        x = json.loads(v) if isinstance(v, str) and v else std
        return x if isinstance(x, type(std)) else std
    except ValueError:
        return std


def _s(v):
    return str(v).strip() if v is not None else ""


def _bloecke(d, key):
    return [b for b in (d.get(key) if isinstance(d.get(key), list) else []) if isinstance(b, dict) and any(_s(v) for k, v in b.items() if k not in ("art", "id"))]


TYPREGELN = [("BMA", r"brandmelde|^bma\b|^bmz\b|^bma$"), ("EMA", r"einbruch|^ema\b|^ema$|ueberfall|^uema"), ("RWA", r"^rwa|rauchundwaermeabzug|rauchabzug"),
             ("SAA", r"sprachalarm|^saa|^ela\b|^ela$|elektroakust"), ("FSA", r"feststell|^fsa"), ("SIBE", r"sicherheitsbeleucht|notbeleucht|notlicht|^sibe")]


def _norm(t):
    t = _s(t).lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    return re.sub(r"[^a-z0-9/]", "", t)


def _fnv(s):
    h = 0x811c9dc5
    for c in s:
        h ^= ord(c)
        h = (h * 0x01000193) & 0xffffffff
    return "%08x" % h


def _monate_soll(m):
    try:
        m = int(float(str(m).replace(",", ".")))
    except ValueError:
        return None
    if m <= 0:
        return None
    n = max(1, min(4, round(12 / m)))
    return {1: [False, False, False, True], 2: [False, True, False, True], 3: [True, True, True, False], 4: [True, True, True, True]}[n]


def _quartal(d):
    m = re.match(r"(\d{4})-(\d\d)", _s(d))
    return (int(m.group(1)), (int(m.group(2)) + 2) // 3) if m else (None, None)


def _datum(d):
    d = _s(d)
    m = re.match(r"(\d{4}-\d\d-\d\d)", d)
    if m:
        return m.group(1)
    m = re.match(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", d)
    return "%s-%02d-%02d" % (m.group(3), int(m.group(2)), int(m.group(1))) if m else ""


def umwandeln(sql_text, katalog, vorhandene_typen):
    """SQL-Abbild → (datensaetze, dateien, bericht). katalog: web/katalog.json; vorhandene_typen: Einstellung „katalog“.typen (eigene Typen)."""
    con = sqlite3.connect(":memory:")
    try:
        con.executescript(sql_text)
    except sqlite3.Error as e:
        raise SaFehler("Das SQL-Abbild ließ sich nicht lesen: %s" % e)
    con.row_factory = sqlite3.Row
    tabellen = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    q = lambda sql: [dict(r) for r in con.execute(sql)] if all(t in tabellen for t in re.findall(r"FROM (\w+)", sql)) else []
    out, dateien, hinweise = [], [], []
    anzahl = {}

    def neu(art, rid, d):
        out.append({"id": rid, "art": art, "d": d})
        anzahl[art] = anzahl.get(art, 0) + 1
    # Anlagentypen
    basis = {k: v for k, v in katalog["typen"].items()}
    eigene = dict(vorhandene_typen or {})
    ids_basis = {}
    for t in basis.values():
        for b in t["bloecke"]:
            for p in b["punkte"]:
                ids_basis.setdefault(p["n"].lower(), p["id"])
    neue_typen = {}

    def typ_von(text):
        k = _norm(re.sub(r"^([A-ZÄÖÜ]{2,6})[\s\-]+anlagen?$", r"\1", _s(text), flags=re.I))
        if not k:
            return "BMA"
        for c, rx in TYPREGELN:
            if re.search(rx, k):
                return c
        for key, t in {**basis, **eigene, **neue_typen}.items():
            if _norm(t.get("name")) == k or _norm(t.get("kurz")) == k:
                return key
        name = _s(text)[:60]
        key = ("X" + re.sub(r"[^A-Z0-9]", "", name.upper().replace("Ä", "AE").replace("Ö", "OE").replace("Ü", "UE")))[:6]
        i = 2
        while key in basis or key in eigene or key in neue_typen:
            key = key[:5] + str(i)
            i += 1

        def P(n, h="T", nur=None):
            x = {"id": ids_basis.get(n.lower()) or "q" + _fnv(n.lower()), "n": n, "h": h}
            if nur:
                x["nur"] = nur
            return x
        neue_typen[key] = {"name": name, "kurz": name[:12], "melder": False, "steuer": False, "netz": True, "notstrom": "feld", "notstromFeld": "", "ue": False, "seiten": [], "felder": [],
                           "bloecke": [{"titel": "Allgemein", "punkte": [P("Kontrolle des optischen Anlagenzustands"), P("Funktionsprüfung nach Herstellerangaben"), P("Störungs- und Alarmweiterleitung"), P("Betriebsbuch"), P("Dokumentation vollständig und aktuell", "E", "W")]},
                                       {"titel": "Energieversorgung", "punkte": [P("Funktion bei Netzausfall", "E", "N"), P("Akkus nach Herstellerangaben geprüft bzw. getauscht", "E", "N")]}]}
        return key

    benutzer = {}
    if "einstellungen" in tabellen:
        for r in con.execute("SELECT k, v FROM einstellungen"):
            if r["k"] == "benutzer":
                for b in _j(r["v"], []):
                    if isinstance(b, dict) and b.get("id") is not None:
                        benutzer[str(b["id"])] = _s(b.get("name"))
    kunden = {}
    for k in q("SELECT * FROM kunden"):
        d = _j(k.get("daten"), {})
        an = _bloecke(d, "an")
        a0 = an[0] if an else {}
        if not a0 and _s(k.get("adresse")):
            m = re.match(r"(.+?),\s*(\d{5})\s+(.+)", _s(k.get("adresse")))
            a0 = {"str": m.group(1), "plz": m.group(2), "ort": m.group(3)} if m else {"str": _s(k.get("adresse"))}
        rid = "sa-k%s" % k["id"]
        kunden[k["id"]] = {"rid": rid, "d": d, "an": an, "ap": _bloecke(d, "ap")}
        neu("kunde", rid, {"name": _s(k.get("name")) or "Kunde %s" % k["id"], "nr": _s(d.get("nr")) or "SA-%s" % k["id"], "nrs": [_s(x) for x in d.get("nrs") or [] if _s(x)], "kz": _s(d.get("kz")),
                           "strasse": _s(a0.get("str")), "plz": _s(a0.get("plz")), "ort": _s(a0.get("ort")), **({"notiz": _s(k.get("notiz"))} if _s(k.get("notiz")) else {}),
                           **({"ehemalig": True} if _s(d.get("gekuendigt")) else {})})
    for a in q("SELECT * FROM anlagen"):
        d, kd = _j(a.get("daten"), {}), kunden.get(a.get("kunde_id"))
        if not kd:
            hinweise.append("Objekt/Anlage „%s“ ohne Kunden wurde übersprungen." % _s(a.get("bezeichnung")))
            continue
        an = _bloecke(d, "an")
        adr = an[0] if an else (kd["an"][0] if kd["an"] else {})
        aps = _bloecke(d, "ap") or kd["ap"]
        kontakte = [{"name": _s(p.get("name")) or " ".join(x for x in (_s(p.get("vorname")), _s(p.get("nachname"))) if x), "vorname": _s(p.get("vorname")), "nachname": _s(p.get("nachname")),
                     "funktion": _s(p.get("funktion")), "telefon": _s(p.get("tel")) or _s(p.get("mobil")), "mobil": _s(p.get("mobil")), "email": _s(p.get("mail")), "haupt": i == 0} for i, p in enumerate(aps)]
        oid, aid = "sa-o%s" % a["id"], "sa-a%s" % a["id"]
        neu("objekt", oid, {"kunde": kd["rid"], "name": _s(a.get("bezeichnung")) or "Objekt %s" % a["id"], "strasse": _s(adr.get("str")), "plz": _s(adr.get("plz")), "ort": _s(adr.get("ort")),
                            "zone": _s(d.get("fz")).lstrip("0") or _s(d.get("fz")), "kontakte": kontakte, **({"hname": kontakte[0]["name"], "htel": kontakte[0]["telefon"], "hmail": kontakte[0]["email"]} if kontakte else {})})
        typ = typ_von(d.get("aart"))
        gruppen = []
        for g in d.get("mg") or []:
            if not isinstance(g, dict):
                continue
            try:
                mg = int(str(g.get("mg")).strip())
                anz = max(0, min(255, int(float(str(g.get("anz") or 0).replace(",", ".")))))
            except ValueError:
                continue
            art = _s(g.get("typ"))
            mt, mpl, bjm = (g.get(k) if isinstance(g.get(k), dict) else {} for k in ("mt", "mpl", "bjm"))
            melder = []
            for nr in range(1, anz + 1):
                m = {"nr": nr}
                if _s(mt.get(str(nr))) and _s(mt.get(str(nr))) != art:
                    m["art"] = _s(mt.get(str(nr)))
                if _s(bjm.get(str(nr))):
                    m["alter"] = _s(bjm.get(str(nr)))
                melder.append(m)
            gruppen.append({"id": "g%s" % mg, "mg": mg, "typ": "hand" if art in ("DKM", "FSE") else "tech" if art in ("TM", "SPK") else "auto", "art": art, "text": _s(g.get("text")) or _s(g.get("ort")),
                            "ring": _s(g.get("pl")), "alter": _s(g.get("bj")), "melder": melder})
        steuer, skey = [], {}
        for i, p in enumerate(d.get("pp") or []):
            if not isinstance(p, dict) or _s(p.get("n")).lower() == "funktionale kette":
                continue
            o = p.get("o") if isinstance(p.get("o"), dict) else {}
            n = int(p.get("anz") or 1) if str(p.get("anz") or "1").isdigit() else 1
            sid = "s%s" % i
            steuer.append({"id": sid, "gruppe": _s(p.get("n")), "art": "Feuerwehrperipherie" if p.get("g") == "fw" else "Steuerung", "anz": str(n), "orte": "\n".join(_s(o.get(str(j))) for j in range(1, n + 1)).rstrip()})
            skey["%s|%s" % (p.get("g"), _s(p.get("n")))] = sid
        matrix = {}
        stm = d.get("stm") if isinstance(d.get("stm"), dict) else {}
        for k, e in (stm.get("s") or {}).items():
            sid = skey.get(k.split("#")[0])
            if not sid or not isinstance(e, dict):
                continue
            for b in e.get("b") or []:
                for g in b.get("g") or []:
                    try:
                        matrix.setdefault(sid, set()).add(int(g.get("m")))
                    except (TypeError, ValueError):
                        pass
        netz = []
        for i, k_ in enumerate(d.get("ak") if isinstance(d.get("ak"), list) else []):
            if not isinstance(k_, dict) or not any(_s(v) for v in k_.values()):
                continue
            ub = _s(k_.get("usp")) or "24"
            try:
                anz, kap = int(float(_s(k_.get("anz")) or 2)), float(_s(k_.get("kap")).replace(",", ".") or 0)
                strings = max(1, anz // max(1, int(float(ub)) // 12))
                ah = round(kap / strings, 1) if kap else ""
                ah = int(ah) if ah != "" and float(ah).is_integer() else ah
            except ValueError:
                anz, ah = _s(k_.get("anz")), _s(k_.get("kap"))
            ein = _s(k_.get("ein")) or _s(k_.get("her"))
            m = re.match(r"(\d{1,2})[./](\d{2,4})$", ein)
            netz.append({"id": "n%s" % i, "ort": _s(k_.get("name")) or "Netzteil %s" % (i + 1), "ub": ub, "akku": " ".join(x for x in (_s(k_.get("akh")), _s(k_.get("akt"))) if x), "anz": str(anz), "ah": str(ah).replace(".", ","),
                         "ul": _s(k_.get("ul")), "ir": _s(k_.get("ir")), "ia": _s(k_.get("ia")), "din": re.sub(r"\D", "", _s(k_.get("soll"))) or "",
                         "einbau": ("%04d-%02d-01" % (int(m.group(2)) + (2000 if len(m.group(2)) == 2 else 0), int(m.group(1)))) if m else ""})
        tech = benutzer.get(_s(d.get("tech_id"))) or _s(d.get("tech"))
        zeit = None
        try:
            zeit = round(float(_s(d.get("wzj")).replace(",", ".")), 2) if _s(d.get("wzj")) else (round(float(_s(d.get("wz")).replace(",", ".")) * 12 / int(d.get("wint")), 2) if _s(d.get("wz")) and _s(d.get("wint")) else None)
        except (ValueError, ZeroDivisionError):
            zeit = None
        bereiche = [{"id": "b%s" % (b.get("id") or i), "name": _s(b.get("name")), "mg": [int(x) for x in b.get("mg") or [] if str(x).isdigit()]} for i, b in enumerate(d.get("ber") or []) if isinstance(b, dict) and _s(b.get("name"))]
        neu("anlage", aid, {"objekt": oid, "typ": typ, "bez": "%s%s" % ((basis.get(typ) or neue_typen.get(typ) or eigene.get(typ) or {}).get("kurz", typ), (" " + _s(d.get("anr"))) if _s(d.get("anr")) else ""),
                            "anr": _s(d.get("anr")), "knr": _s(d.get("knr")), "techniker": tech, "vertrag": _s(d.get("wtyp")), "soll": _monate_soll(d.get("wint")) or [True, True, True, True], "zeit": zeit,
                            "hersteller": _s(a.get("hersteller")), "modell": _s(d.get("typ")), "gruppen": gruppen, "steuer": steuer, "matrix": {k: sorted(v) for k, v in matrix.items()}, "netz": netz,
                            "seiten": {}, "profil": _s(a.get("profil")), **({"notiz": _s(a.get("notiz"))} if _s(a.get("notiz")) else {}), **({"qr": _s(d.get("qr"))} if re.fullmatch(r"[A-Z2-7]{16}", _s(d.get("qr"))) else {}),
                            **({"bereiche": bereiche} if bereiche else {}), **({"ehemalig": True} if _s(d.get("gekuendigt")) else {}), "importiert": {"quelle": "Service Assistant", "id": a["id"]}})
    a_ids = {r["id"][4:] for r in out if r["art"] == "anlage"}
    ok_a = lambda x: str(x) in a_ids
    for m in q("SELECT * FROM maengel"):
        if not ok_a(m.get("anlage_id")):
            continue
        st = _s(m.get("status")) or "offen"
        d = {"anlage": "sa-a%s" % m["anlage_id"], "datum": _datum(m.get("datum")), "von": benutzer.get(_s(m.get("techniker"))) or _s(m.get("techniker")),
             "text": _s(m.get("text")) + (" (%s)" % _s(m.get("ort")) if _s(m.get("ort")) else ""), "art": _s(m.get("mart")) or "Defekt", "status": st if st in ("offen", "behoben", "geloescht") else "offen",
             "bezug": {"typ": "frei"}, "fotos": [], "quelle": {"SV": "Sachverständigenprüfung", "Instandsetzung": "Eigene Prüfung"}.get(_s(m.get("quelle")), "Eigene Prüfung")}
        if st == "behoben":
            d["behoben"] = {"datum": _datum(m.get("frei_datum")), "von": _s(m.get("frei_von")), "bem": _s(m.get("frei_bem"))}
        if st == "geloescht":
            d["geloescht"] = {"datum": _datum(m.get("del_datum")), "von": _s(m.get("del_von")), "grund": _s(m.get("del_grund"))}
        neu("mangel", "sa-m%s" % m["id"], d)
    for a in q("SELECT * FROM auftraege"):
        pos = [{"anz": _s(p.get("anz")), "einheit": _s(p.get("ein")) or "Stk.", "artikel": _s(p.get("bez"))} for p in _j(a.get("positionen"), []) if isinstance(p, dict) and _s(p.get("bez"))]
        verl = [{"stand": _s(v.get("s")), "zeit": _s(v.get("d")), "von": _s(v.get("b"))} for v in _j(a.get("verlauf"), []) if isinstance(v, dict)]
        neu("auftrag", "sa-au%s" % a["id"], {"anlage": ("sa-a%s" % a["anlage_id"]) if ok_a(a.get("anlage_id")) else "", "nummer": _s(a.get("nummer")) or "SA-%s" % a["id"], "datum": _datum(a.get("datum")),
                                             "titel": _s(a.get("titel")) or "Auftrag", "text": _s(a.get("beschreibung")), "positionen": pos, "status": _s(a.get("stand")), "verlauf": verl, "notiz": _s(a.get("notiz"))})
    for t in q("SELECT * FROM termine"):
        if not ok_a(t.get("anlage_id")):
            continue
        j, qq = _quartal(t.get("datum"))
        neu("termin", "sa-t%s" % t["id"], {"anlage": "sa-a%s" % t["anlage_id"], "datum": _datum(t.get("datum")), "zeit": _s(t.get("zeit")), "art": _s(t.get("art")) or "Wartung", "notiz": _s(t.get("notiz")),
                                           "erledigt": bool(t.get("erledigt")), "jahr": j, "quartal": qq})
    esc = lambda s: html.escape(_s(s))
    for p in q("SELECT * FROM pruefungen"):
        if not ok_a(p.get("anlage_id")) or _s(p.get("status")) in ("laufend", "abgebrochen"):
            continue
        j, qq = _quartal(p.get("datum"))
        w = _j(p.get("wartung"), {})
        art = "Inspektion" if "inspektion" in _s(w.get("art")).lower() and "wartung" not in _s(w.get("art")).lower() else "Wartung"
        melder = _j(p.get("melder"), {})
        ok = sum(1 for g in melder.values() if isinstance(g, dict) for v in g.values() if v in ("ok", "g", 1, True, "1")) if isinstance(melder, dict) else 0
        prot = ("<!DOCTYPE html><html lang=\"de\"><head><meta charset=\"utf-8\"><title>Protokoll</title><style>body{font:11pt Arial,sans-serif;margin:16mm}</style></head><body>"
                "<h1>%s (aus dem Service Assistant)</h1><p><b>Datum:</b> %s · <b>Prüfer:</b> %s</p>%s%s<p style=\"color:#555\">Übernommen aus der Datenbank des Service Assistant (Prüfung %s); "
                "das vollständige Protokoll liegt im Service Assistant bzw. in den abgelegten Dokumenten.</p></body></html>") % (
            esc(art), esc(_datum(p.get("datum"))), esc(benutzer.get(_s(p.get("pruefer"))) or p.get("pruefer")), ("<p><b>Bemerkung:</b> %s</p>" % esc(p.get("bemerkung"))) if _s(p.get("bemerkung")) else "",
            ("<p>%s Melder als geprüft vermerkt.</p>" % ok) if ok else "", p["id"])
        neu("pruefung", "sa-p%s" % p["id"], {"anlage": "sa-a%s" % p["anlage_id"], "art": art, "jahr": j, "quartal": qq, "datum": _datum(p.get("datum")), "tage": [_datum(p.get("datum"))],
                                             "techniker": [benutzer.get(_s(p.get("pruefer"))) or _s(p.get("pruefer"))], "status": "abgeschlossen", "importiert": True, "protokoll": prot})
    for v in q("SELECT * FROM vorgaenge"):
        if not ok_a(v.get("anlage_id")):
            continue
        dd = _j(v.get("daten"), {})
        fertig = _s(v.get("status")) == "abgeschlossen"
        d = {"anlage": "sa-a%s" % v["anlage_id"], "art": _s(v.get("art")) if _s(v.get("art")) in ("instandsetzung", "errichtung", "uebergabe", "unterweisung") else "instandsetzung",
             "titel": _s(v.get("titel")), "datum": _datum(v.get("datum")), "techniker": _s(v.get("techniker")), "arbeiten": _s(dd.get("arbeiten") or dd.get("text") or v.get("notiz")), "status": "abgeschlossen" if fertig else "offen", "importiert": True}
        if fertig:
            d["protokoll"] = "<!DOCTYPE html><html lang=\"de\"><head><meta charset=\"utf-8\"></head><body style=\"font:11pt Arial,sans-serif;margin:16mm\"><h1>%s</h1><p>%s · %s</p><p>%s</p><p style=\"color:#555\">Übernommen aus dem Service Assistant.</p></body></html>" % (esc(d["titel"] or d["art"]), esc(d["datum"]), esc(d["techniker"]), esc(d["arbeiten"]))
        neu("einsatz", "sa-v%s" % v["id"], d)
    if "dokumente" in tabellen and "dok_inhalt" in tabellen:
        spalten = [r[1] for r in con.execute("PRAGMA table_info(dokumente)")]
        if "uuid" in spalten:
            KAT = {"laufkarten": "Feuerwehrlaufkarten", "plan": "Plan", "steuermatrix": "Steuermatrix", "konzept": "Brandschutzkonzept", "tab": "TAB", "datenblatt": "Datenblatt", "programmierung": "Programmierung", "sv": "Prüfbericht", "foto": "Foto"}
            for r in con.execute("SELECT d.id, d.anlage_id, d.art, d.titel, d.dateiname, i.daten FROM dokumente d JOIN dok_inhalt i ON i.uuid=d.uuid"):
                if not ok_a(r["anlage_id"]) or not r["daten"] or r["art"] == "unterschrift":
                    continue
                name = _s(r["dateiname"]) or (_s(r["titel"]) + ".pdf")
                dateien.append({"id": "fsa%s" % r["id"], "anlage": "sa-a%s" % r["anlage_id"], "name": name[:180], "endung": name.rsplit(".", 1)[-1].lower() if "." in name else "",
                                "kat": KAT.get(_s(r["art"]), "Sonstiges"), "bezug": "", "inhalt": bytes(r["daten"])})
    if neue_typen:
        hinweise.append("Neue eigene Anlagentypen: %s (Prüfpunkte unter Einstellungen › Anlagentypen ergänzen)." % ", ".join(t["name"] for t in neue_typen.values()))
    hinweise.append("Benutzerkonten des Service Assistant werden nicht übernommen; bitte unter Einstellungen › Benutzer anlegen.")
    hinweise.append("Prüfungen werden als kurze, schreibgeschützte Protokolle übernommen (Datum, Prüfer, Bemerkung); Einzelergebnisse bleiben im Service Assistant.")
    anzahl["dateien"] = len(dateien)
    return out, dateien, {"anzahl": anzahl, "hinweise": hinweise, "neueTypen": neue_typen}
