"""Anmeldeschutz des Servers (30.12.2026): steigende Wartezeiten nach Fehlversuchen, bekannte Browser, Sperre für unbekannte Browser.
Entwurf: docs/superpowers/specs/2026-12-30-anmeldesicherheit-design.md. Eigene kleine Datenbank: Anmeldungen warten nie auf einen laufenden Import,
und die Zählung steht nicht in Sicherungen. Für nicht vorhandene Anmeldenamen gelten dieselben Regeln (die Antwort verrät nichts)."""
import functools
import hashlib
import ipaddress
import os
import re
import secrets
import sqlite3
import threading
import time

JE_STUFE, WARTEN = 5, (60, 300, 900, 3600)          # je fünf Fehlversuche die nächste Wartezeit; danach immer die letzte
TAG = 86400
HINWEIS_AB, SPERRE_AB = 20, 50                      # Fehlversuche für ein Konto in 24 Stunden, egal von wo
ADRESSE_AB, ADRESSE_ZEIT = 30, 900                  # Fehlversuche einer Adresse über mehrere Konten in 15 Minuten
BROWSER_TAGE = 90
PERSON_AB = 5                                       # so viele fremde Fehlversuche, bis die Person davon erfährt
HOECHSTENS = 200000                                 # Zeilen; darüber entfallen die ältesten
SCHEMA = """
CREATE TABLE IF NOT EXISTS wartezeit(k TEXT PRIMARY KEY, n INTEGER NOT NULL, bis REAL NOT NULL, zuletzt REAL NOT NULL);
CREATE INDEX IF NOT EXISTS wartezeit_zuletzt ON wartezeit(zuletzt);
CREATE TABLE IF NOT EXISTS versuch(id INTEGER PRIMARY KEY, login TEXT NOT NULL, adresse TEXT NOT NULL, zeit REAL NOT NULL);
CREATE INDEX IF NOT EXISTS versuch_login ON versuch(login, zeit);
CREATE INDEX IF NOT EXISTS versuch_adresse ON versuch(adresse, zeit);
CREATE INDEX IF NOT EXISTS versuch_zeit ON versuch(zeit);
CREATE TABLE IF NOT EXISTS sperre(login TEXT PRIMARY KEY, seit REAL NOT NULL, bis REAL NOT NULL);
CREATE TABLE IF NOT EXISTS browser(h TEXT NOT NULL, konto TEXT NOT NULL, zuletzt REAL NOT NULL, PRIMARY KEY(h, konto));
CREATE TABLE IF NOT EXISTS hinweis(konto TEXT PRIMARY KEY, anzahl INTEGER NOT NULL, zeit REAL NOT NULL, adresse TEXT);
"""


class Warten(Exception):
    """Zurzeit kein Versuch möglich. art: zeit (eigene Wartezeit), adresse, gesperrt (nur unbekannte Browser).
    neu: Mit dieser Anfrage begann die Sperre (für das Serverprotokoll)."""
    def __init__(self, sekunden, art, neu=False):
        super().__init__(art)
        self.sekunden, self.art, self.neu = max(1, int(sekunden + 0.999)), art, neu


def _sicher(f):
    """Die Zählung darf nie eine Anmeldung oder die Verwaltung aufhalten: Bei einem Fehler der Datei weicht sie aus und versucht es noch einmal."""
    @functools.wraps(f)
    def g(self, *a, **k):
        s = self if isinstance(self, Schutz) else self.s
        with s.sperre:
            try:
                return f(self, *a, **k)
            except sqlite3.Error as e:
                s._ausweichen(e)
                return f(self, *a, **k)
    return g


def netz(adresse):
    """IPv4: die Adresse; IPv6: das Netz (/64), weil ein Anschluss darin beliebig viele Adressen hat."""
    try:
        a = ipaddress.ip_address(adresse.split("%")[0])
        a = getattr(a, "ipv4_mapped", None) or a
        return str(a) if a.version == 4 else str(ipaddress.ip_network((a, 64), strict=False))
    except ValueError:
        return adresse


def adresse_ok(t):
    try:
        return bool(ipaddress.ip_address(t))
    except ValueError:
        return False


def _h(t):
    return hashlib.sha256(t.encode()).hexdigest()


TABELLEN = {"wartezeit": "k,n,bis,zuletzt", "versuch": "login,adresse,zeit", "sperre": "login,seit,bis", "browser": "h,konto,zuletzt", "hinweis": "konto,anzahl,zeit,adresse"}


def _kennung(t):
    return t if isinstance(t, str) and re.fullmatch(r"[A-Za-z0-9_-]{43}", t) else ""


class Versuch:
    def __init__(self, s, k, nr, login, adresse, konto, bekannt, jetzt):
        self.s, self.k, self.nr, self.login, self.adresse, self.konto, self.bekannt, self.jetzt = s, k, nr, login, adresse, konto, bekannt, jetzt

    @_sicher
    def gelungen(self):
        """Richtiges Passwort: die Wartezeit dieses Browsers beginnt von vorn."""
        with self.s.sperre:
            self.s.d.execute("DELETE FROM versuch WHERE id=?", (self.nr,))
            self.s.d.execute("DELETE FROM wartezeit WHERE k=?", (self.k,))

    @_sicher
    def zurueck(self):
        """Ohne Prüfung abgebrochen: zählt nicht."""
        with self.s.sperre:
            self.s.d.execute("DELETE FROM versuch WHERE id=?", (self.nr,))
            self.s.d.execute("UPDATE wartezeit SET n=n-1, bis=0 WHERE k=? AND n>0", (self.k,))

    @_sicher
    def falsch(self):
        """→ {wartet: Sekunden, wenn mit diesem Versuch eine Wartezeit begann, stufe: 3 Hinweis | 4 Sperre | 0}"""
        with self.s.sperre:
            d = self.s.d
            r = d.execute("SELECT n, bis FROM wartezeit WHERE k=?", (self.k,)).fetchone()
            anzahl = self.s._anzahl(self.login, self.jetzt)
            stufe = 3 if anzahl == HINWEIS_AB else 0
            if anzahl >= SPERRE_AB and not self.s._gesperrt(self.login, self.jetzt):
                d.execute("INSERT OR REPLACE INTO sperre VALUES(?,?,?)", (self.login, self.jetzt, self.jetzt + TAG))
                stufe = 4
            if self.konto and not self.bekannt:
                d.execute("INSERT INTO hinweis VALUES(?,1,?,?) ON CONFLICT(konto) DO UPDATE SET anzahl=anzahl+1, zeit=excluded.zeit, adresse=excluded.adresse", (self.konto, self.jetzt, self.adresse))
            return {"wartet": int(r[1] - self.jetzt) if r and r[0] % JE_STUFE == 0 and r[1] > self.jetzt else 0, "stufe": stufe}


class Schutz:
    def __init__(self, datei):
        self.datei, self.sperre, self.geraeumt, self.d, self.speicher = datei, threading.RLock(), 0, None, False
        try:
            self.d = self._oeffnen(datei)
        except sqlite3.Error as e:
            self._ausweichen(e)

    def _oeffnen(self, datei):
        d = sqlite3.connect(datei, timeout=5, isolation_level=None, check_same_thread=False)
        try:
            d.execute("PRAGMA synchronous=OFF")      # ein Stromausfall kostet höchstens die letzten Zählungen
            d.executescript(SCHEMA)
            for t in TABELLEN:
                d.execute("SELECT * FROM %s LIMIT 1" % t).fetchall()
        except sqlite3.Error:
            d.close()
            raise
        return d

    @staticmethod
    def _uebernehmen(von, nach):
        """Stand übertragen, soweit er sich lesen lässt."""
        for t, spalten in TABELLEN.items():
            try:
                zeilen = von.execute("SELECT %s FROM %s" % (spalten, t)).fetchall()
            except sqlite3.Error:
                continue
            for z in zeilen:
                nach.execute("INSERT OR REPLACE INTO %s(%s) VALUES(%s)" % (t, spalten, ",".join("?" * len(z))), z)

    def _ausweichen(self, fehler):
        """Beschädigte Datei neu anlegen; nicht beschreibbar oder belegt: im Arbeitsspeicher weiterzählen, _raeumen kehrt zur Datei zurück."""
        alt, neu = self.d, None
        if not isinstance(fehler, sqlite3.OperationalError):
            self.schliessen()
            alt = None
            try:
                for e in ("", "-wal", "-shm", "-journal"):
                    if os.path.exists(self.datei + e):
                        os.remove(self.datei + e)
                neu = self._oeffnen(self.datei)
            except (OSError, sqlite3.Error):
                neu = None
        self.speicher = neu is None
        if neu is None:
            neu = self._oeffnen(":memory:")
            if alt:
                self._uebernehmen(alt, neu)
                alt.close()
        self.d = neu

    def _zur_datei(self):
        try:
            d = self._oeffnen(self.datei)
        except sqlite3.Error:
            return
        try:
            d.execute("BEGIN IMMEDIATE")
            d.execute("DELETE FROM versuch")      # der Arbeitsspeicher hat den Stand übernommen
            d.execute("DELETE FROM sperre")
            self._uebernehmen(self.d, d)
            d.execute("COMMIT")
        except sqlite3.Error:
            d.close()
            return
        self.d.close()
        self.d, self.speicher = d, False

    def schliessen(self):
        if self.d:
            self.d.close()

    def _uhr(self, jetzt):
        """Die Uhr wurde zurückgestellt: Zeiten aus der Zukunft gelten ab jetzt, sonst wartete jemand länger als vorgesehen."""
        z = jetzt + 5
        self.d.execute("UPDATE wartezeit SET bis=CASE WHEN bis>0 THEN ?+bis-zuletzt ELSE 0 END, zuletzt=? WHERE zuletzt>?", (jetzt, jetzt, z))
        self.d.execute("UPDATE versuch SET zeit=? WHERE zeit>?", (jetzt, z))
        self.d.execute("UPDATE sperre SET bis=?+bis-seit, seit=? WHERE seit>?", (jetzt, jetzt, z))
        self.d.execute("UPDATE browser SET zuletzt=? WHERE zuletzt>?", (jetzt, z))

    def _raeumen(self, jetzt):
        if 0 <= jetzt - self.geraeumt < 60:
            return
        self.geraeumt = jetzt
        if self.speicher:
            self._zur_datei()
        self.d.execute("DELETE FROM versuch WHERE zeit<=?", (jetzt - TAG,))
        self.d.execute("DELETE FROM wartezeit WHERE zuletzt<=? AND bis<=?", (jetzt - TAG, jetzt))
        self.d.execute("DELETE FROM sperre WHERE bis<=?", (jetzt,))
        self.d.execute("DELETE FROM browser WHERE zuletzt<=?", (jetzt - BROWSER_TAGE * TAG,))
        for t in ("versuch", "wartezeit"):
            zu_viel = self.d.execute("SELECT COUNT(*) FROM " + t).fetchone()[0] - HOECHSTENS
            if zu_viel > 0:
                self.d.execute("DELETE FROM %s WHERE rowid IN (SELECT rowid FROM %s ORDER BY rowid LIMIT ?)" % (t, t), (zu_viel,))

    def _anzahl(self, login, jetzt):
        return self.d.execute("SELECT COUNT(*) FROM versuch WHERE login=? AND zeit>?", (login, jetzt - TAG)).fetchone()[0]

    def _gesperrt(self, login, jetzt):
        r = self.d.execute("SELECT bis FROM sperre WHERE login=? AND bis>?", (login, jetzt)).fetchone()
        return min(r[0] - jetzt, TAG) if r else 0

    @_sicher
    def bekannt(self, konto, browser, jetzt=None):
        jetzt, browser = time.time() if jetzt is None else jetzt, _kennung(browser)
        with self.sperre:
            return bool(konto and browser and self.d.execute("SELECT 1 FROM browser WHERE h=? AND konto=? AND zuletzt>?", (_h(browser), konto, jetzt - BROWSER_TAGE * TAG)).fetchone())

    @_sicher
    def beginnen(self, login, adresse, browser="", konto="", lokal=False, geraet="", jetzt=None):
        """Vor der Prüfung des Passworts: Der Versuch zählt sofort, damit auch gleichzeitige Anfragen mitzählen. lokal: am Server-PC selbst;
        geraet: Kennung eines gekoppelten Geräts (gilt wie ein bekannter Browser)."""
        jetzt = time.time() if jetzt is None else jetzt
        login, adr = login.strip().lower()[:200], netz(adresse)
        with self.sperre:
            self._uhr(jetzt)
            self._raeumen(jetzt)
            bekannt = bool(geraet) or self.bekannt(konto, browser, jetzt)
            k = "\n".join(("g", geraet) if geraet else ("b", _h(browser), login) if bekannt else ("a", adr, login))
            r = self.d.execute("SELECT n, bis, zuletzt FROM wartezeit WHERE k=?", (k,)).fetchone()
            n = r[0] if r and jetzt - r[2] < TAG else 0
            stufe = lambda n: WARTEN[min(n // JE_STUFE, len(WARTEN)) - 1]
            if n and n % JE_STUFE == 0 and r[1] > jetzt:
                raise Warten(min(r[1] - jetzt, stufe(n)), "zeit")
            if not bekannt and not lokal:
                rest = self._gesperrt(login, jetzt)
                if rest:
                    raise Warten(rest, "gesperrt")
                if self._anzahl(login, jetzt) >= SPERRE_AB:      # noch laufende Prüfungen zählen mit: nie mehr als SPERRE_AB
                    self.d.execute("INSERT OR REPLACE INTO sperre VALUES(?,?,?)", (login, jetzt, jetzt + TAG))
                    raise Warten(TAG, "gesperrt", True)
                seit = [z[0] for z in self.d.execute("SELECT zeit FROM versuch WHERE adresse=? AND zeit>? ORDER BY zeit DESC LIMIT ?", (adr, jetzt - ADRESSE_ZEIT, ADRESSE_AB))]
                if len(seit) >= ADRESSE_AB and self.d.execute("SELECT COUNT(DISTINCT login) FROM versuch WHERE adresse=? AND zeit>?", (adr, jetzt - ADRESSE_ZEIT)).fetchone()[0] > 1:
                    raise Warten(min(seit[0] + ADRESSE_ZEIT - jetzt, ADRESSE_ZEIT), "adresse")
            n += 1
            self.d.execute("INSERT OR REPLACE INTO wartezeit VALUES(?,?,?,?)", (k, n, jetzt + stufe(n) if n % JE_STUFE == 0 else 0, jetzt))
            nr = self.d.execute("INSERT INTO versuch(login,adresse,zeit) VALUES(?,?,?)", (login, adr, jetzt)).lastrowid
        return Versuch(self, k, nr, login, adresse, konto, bekannt, jetzt)

    # ---------------------------------------------------------------- bekannte Browser
    @_sicher
    def browser_merken(self, konto, browser="", jetzt=None):
        """Nach richtiger Anmeldung → (Kennung für diesen Browser, neu?). Gespeichert wird nur der Prüfwert."""
        jetzt = time.time() if jetzt is None else jetzt
        browser = _kennung(browser) or secrets.token_urlsafe(32)
        with self.sperre:
            neu = not self.bekannt(konto, browser, jetzt)
            self.d.execute("INSERT OR REPLACE INTO browser VALUES(?,?,?)", (_h(browser), konto, jetzt))
        return browser, neu

    @_sicher
    def browser_vergessen(self, konto):
        with self.sperre:
            self.d.execute("DELETE FROM browser WHERE konto=?", (konto,))

    # ---------------------------------------------------------------- Hinweise und Freigabe
    @_sicher
    def hinweis(self, konto):
        """Fremde Fehlversuche seit der letzten Anmeldung, einmalig → {anzahl, zeit, adresse} | None"""
        with self.sperre:
            r = self.d.execute("SELECT anzahl, zeit, adresse FROM hinweis WHERE konto=?", (konto,)).fetchone()
            self.d.execute("DELETE FROM hinweis WHERE konto=?", (konto,))
        return {"anzahl": r[0], "zeit": r[1], "adresse": r[2]} if r and r[0] >= PERSON_AB else None

    @_sicher
    def uebersicht(self, jetzt=None):
        """Anmeldenamen mit vielen Fehlversuchen in 24 Stunden → [{login, anzahl, adressen, zuletzt, bis}], bis: Ende der Sperre oder None"""
        jetzt = time.time() if jetzt is None else jetzt
        with self.sperre:
            aus = [{"login": r[0], "anzahl": r[1], "adressen": r[2], "zuletzt": r[3], "bis": None} for r in self.d.execute(
                "SELECT login, COUNT(*), COUNT(DISTINCT adresse), MAX(zeit) FROM versuch WHERE zeit>? GROUP BY login HAVING COUNT(*)>=?", (jetzt - TAG, HINWEIS_AB))]
            for r in self.d.execute("SELECT login, seit, bis FROM sperre WHERE bis>?", (jetzt,)).fetchall():
                e = next((x for x in aus if x["login"] == r[0]), None)
                if not e:
                    e = {"login": r[0], "anzahl": self._anzahl(r[0], jetzt), "adressen": 0, "zuletzt": r[1]}
                    aus.append(e)
                e["bis"] = r[2]
        return aus

    @_sicher
    def freigeben(self, login):
        """Sperre aufheben und die Zählung dieses Anmeldenamens von vorn beginnen. → War er gesperrt?"""
        login = login.strip().lower()
        with self.sperre:
            war = bool(self.d.execute("DELETE FROM sperre WHERE login=?", (login,)).rowcount)
            self.d.execute("DELETE FROM versuch WHERE login=?", (login,))
            self.d.execute("DELETE FROM wartezeit WHERE k LIKE 'a%' AND substr(k, -?)=?", (len(login) + 1, "\n" + login))
        return war
