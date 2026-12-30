"""Minimaler, reiner Python-Leser für Microsoft-Access-Dateien im Jet-4-Format (.mdb, Access 2000/2002/2003).

Nur lesend, ohne Zusatzpakete. Unterstützt: Tabellenliste (MSysObjects), Spaltentypen Boolean, Byte, Integer, Long, Währung, Single, Double,
Datum/Uhrzeit, Text (auch komprimiertes Unicode), Memo (inline und einseitig/mehrseitig), Binär, GUID. Gelöschte Zeilen werden übersprungen.
Nicht unterstützt (wird klar gemeldet): Jet 3 (Access 97), ACCE-Formate (.accdb), verschlüsselte Dateien.
Beschrieben ist das Format u. a. in der Dokumentation des Projekts mdbtools (HACKING).
"""
import struct, datetime

PG = 4096


class MdbFehler(Exception):
    pass


BESCHAEDIGT = "Die Access-Datei ist beschädigt oder unvollständig und lässt sich nicht lesen. Bitte die Datenbank erneut aus der Programmiersoftware sichern."


def _u16(b, o):
    return struct.unpack_from("<H", b, o)[0]


def _i16(b, o):
    return struct.unpack_from("<h", b, o)[0]


def _u32(b, o):
    return struct.unpack_from("<I", b, o)[0]


def _i32(b, o):
    return struct.unpack_from("<i", b, o)[0]


def _text(raw):
    """Jet-4-Text: UTF-16LE, optional mit 0xFF 0xFE als Kennung für „komprimiertes Unicode“ (Latin-1-Bytes, 0x00 schaltet um)."""
    if raw[:2] == b"\xff\xfe":
        out, i, komp = [], 2, True
        while i < len(raw):
            if raw[i] == 0:
                komp = not komp
                i += 1
            elif komp:
                out.append(chr(raw[i]))
                i += 1
            else:
                out.append(raw[i:i + 2].decode("utf-16le", "replace"))
                i += 2
        return "".join(out)
    return raw.decode("utf-16le", "replace")


class Mdb:
    def __init__(self, daten: bytes):
        if len(daten) < 2 * PG or len(daten) % PG:
            raise MdbFehler("Das ist keine gültige Access-Datei (Größe passt nicht zu 4-KB-Seiten).")
        if daten[4:19] != b"Standard Jet DB":
            raise MdbFehler("Das ist keine Access-Datei im Format „Standard Jet DB“ (.mdb). Neuere .accdb-Dateien werden nicht unterstützt.")
        ver = daten[0x14]
        if ver == 0:
            raise MdbFehler("Access-97-Dateien (Jet 3) werden nicht unterstützt. Bitte in Access als .mdb 2000/2002 speichern.")
        if ver > 1:
            raise MdbFehler(f"Dieses Access-Format (Jet-Version {ver}) wird nicht unterstützt (unterstützt: Access 2000 bis 2003, Jet 4).")
        self.d = daten
        self.n = len(daten) // PG
        self._tabellen = None

    def seite(self, i):
        return self.d[i * PG:(i + 1) * PG]

    # ---- Tabellendefinition ----
    def _tdef(self, pg):
        s = self.seite(pg)
        if s[0] != 0x02:
            raise MdbFehler(f"Seite {pg} ist keine Tabellendefinition.")
        buf, nxt = bytearray(s), _u32(s, 4)
        n = 0
        while nxt and n < 64:
            s2 = self.seite(nxt)
            buf += s2[8:]
            nxt = _u32(s2, 4)
            n += 1
        b = bytes(buf)
        anz_zeilen, nvar, ncol, nidx, nridx = _i32(b, 16), _u16(b, 43), _u16(b, 45), _i32(b, 47), _i32(b, 51)
        p = 63 + nridx * 12
        cols = []
        for _ in range(ncol):
            e = b[p:p + 25]
            typ, num, ovar, flags, ofix, size = e[0], _u16(e, 5), _u16(e, 7), e[15], _u16(e, 21), _u16(e, 23)
            cols.append({"typ": typ, "num": num, "var": ovar, "fix": bool(flags & 1), "off": ofix, "size": size})
            p += 25
        for c in cols:
            ln = _u16(b, p)
            c["name"] = _text(b[p + 2:p + 2 + ln])
            p += 2 + ln
        cols.sort(key=lambda c: c["num"])
        return {"cols": cols, "nvar": nvar, "zeilen": anz_zeilen}

    def _lval(self, rec):
        """Memo/OLE: 12 Byte Verweis (Länge+Flags, Zeilenzeiger, …)."""
        if len(rec) < 12:
            return b""
        ln = _u32(rec, 0)
        flags, ln = ln >> 24, ln & 0x00FFFFFF
        if flags & 0x80:
            return rec[12:12 + ln]
        ptr = _u32(rec, 4)
        pg, row = ptr >> 8, ptr & 0xFF
        out = b""
        n = 0
        while pg and n < 100000:
            r = self._zeile(self.seite(pg), row)
            if r is None:
                break
            nxt = _u32(r, 0)
            if flags & 0x40:
                return r[4:][:ln] if False else r[4:4 + ln]
            out += r[4:]
            if not nxt:
                break
            pg, row = nxt >> 8, nxt & 0xFF
            n += 1
        return out[:ln]

    def _zeile(self, s, i, tiefe=0):
        """Rohbytes der Zeile i einer Datenseite (None bei gelöscht)."""
        if tiefe > 8 or len(s) < PG:      # Verweiskette ohne Ende bzw. Seite außerhalb der Datei: die Datei ist beschädigt
            raise MdbFehler(BESCHAEDIGT)
        anz = _u16(s, 12)
        if i >= anz:
            return None
        o = _u16(s, 14 + 2 * i)
        if o & 0x8000:
            return None
        start = o & 0x1FFF
        ende = PG if i == 0 else (_u16(s, 14 + 2 * (i - 1)) & 0x1FFF)
        if o & 0x4000:  # Verweis auf andere Zeile (Überlauf)
            ptr = _u32(s, start)
            return self._zeile(self.seite(ptr >> 8), ptr & 0xFF, tiefe + 1)
        return s[start:ende]

    def _wert(self, c, raw):
        t = c["typ"]
        try:
            if t == 2:
                return raw[0]
            if t == 3:
                return _i16(raw, 0)
            if t == 4:
                return _i32(raw, 0)
            if t == 5:
                return struct.unpack_from("<q", raw, 0)[0] / 10000
            if t == 6:
                return struct.unpack_from("<f", raw, 0)[0]
            if t == 7:
                return struct.unpack_from("<d", raw, 0)[0]
            if t == 8:
                tage = struct.unpack_from("<d", raw, 0)[0]
                return (datetime.datetime(1899, 12, 30) + datetime.timedelta(days=tage)).isoformat(sep=" ")
            if t == 10:
                return _text(raw)
            if t == 12:
                return _text(self._lval(raw)) if len(raw) >= 12 else ""
            if t == 11:
                return self._lval(raw)
            if t == 9:
                return bytes(raw)
            if t == 15:
                return raw[:16].hex()
        except (struct.error, IndexError):
            return None
        return raw

    def _zeilen_lesen(self, tdef_pg, td):
        cols = td["cols"]
        nc = len(cols)
        mask_sz = (nc + 7) // 8
        out = []
        for pg in range(2, self.n):
            s = self.seite(pg)
            if s[0] != 0x01 or _u32(s, 4) != tdef_pg:
                continue
            for i in range(_u16(s, 12)):
                r = self._zeile(s, i)
                if not r or len(r) < 2 + mask_sz + 2:
                    continue
                ende = len(r)
                n_cols = _u16(r, 0)
                mask = r[ende - mask_sz:ende]
                nvar = _u16(r, ende - mask_sz - 2) if td["nvar"] else 0  # ohne variable Spalten fehlt der Zähler
                offs = [_u16(r, ende - mask_sz - 4 - 2 * k) for k in range(nvar + 1)] if nvar else []
                zeile = {}
                for c in cols:
                    k = c["num"]
                    if k >= n_cols:
                        zeile[c["name"]] = None
                        continue
                    gesetzt = bool(mask[k // 8] & (1 << (k % 8))) if k // 8 < len(mask) else False
                    if c["typ"] == 1:
                        zeile[c["name"]] = gesetzt
                        continue
                    if not gesetzt:
                        zeile[c["name"]] = None
                        continue
                    if c["fix"]:
                        a = 2 + c["off"]
                        zeile[c["name"]] = self._wert(c, r[a:a + c["size"]])
                    else:
                        v = c["var"]
                        if v >= nvar:
                            zeile[c["name"]] = None
                            continue
                        zeile[c["name"]] = self._wert(c, r[offs[v]:offs[v + 1]])
                out.append(zeile)
        return out

    def tabellen(self):
        """Dict Tabellenname → Seitennummer der Tabellendefinition (aus MSysObjects)."""
        if self._tabellen is None:
            td = self._tdef(2)
            ob = self._zeilen_lesen(2, td)
            t = {}
            for z in ob:
                nm, typ, fl = z.get("Name"), z.get("Type"), z.get("Flags") or 0
                if nm and typ == 1 and not nm.startswith("MSys") and not (fl & 0x80000000):
                    t[nm] = (z.get("Id") or 0) & 0x00FFFFFF
            self._tabellen = t
        return self._tabellen

    def spalten(self, name):
        return [c["name"] for c in self._tdef(self.tabellen()[name])["cols"]]

    def zeilen(self, name):
        pg = self.tabellen()[name]
        return self._zeilen_lesen(pg, self._tdef(pg))
