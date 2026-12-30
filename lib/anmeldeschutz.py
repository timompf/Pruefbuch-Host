"""Anmeldeschutz des Servers (30.12.2026): steigende Wartezeiten nach Fehlversuchen, bekannte Browser, Sperre für unbekannte Browser.
Entwurf: docs/superpowers/specs/2026-12-30-anmeldesicherheit-design.md. Eigene kleine Datenbank: Anmeldungen warten nie auf einen laufenden Import,
und die Zählung steht nicht in Sicherungen. Für nicht vorhandene Anmeldenamen gelten dieselben Regeln (die Antwort verrät nichts)."""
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
CREATE TABLE IF NOT EXISTS versuch(id INTEGER PRIMARY KEY, login TEXT NOT NULL, adresse TEXT NOT NULL, zeit REAL NOT NULL);
CREATE INDEX IF NOT EXISTS versuch_login ON versuch(login, zeit);
CREATE INDEX IF NOT EXISTS versuch_adresse ON versuch(adresse, zeit);
CREATE INDEX IF NOT EXISTS versuch_zeit ON versuch(zeit);
CREATE TABLE IF NOT EXISTS sperre(login TEXT PRIMARY KEY, seit REAL NOT NULL, bis REAL NOT NULL);
CREATE TABLE IF NOT EXISTS browser(h TEXT NOT NULL, konto TEXT NOT NULL, zuletzt REAL NOT NULL, PRIMARY KEY(h, konto));
CREATE TABLE IF NOT EXISTS hinweis(konto TEXT PRIMARY KEY, anzahl INTEGER NOT NULL, zeit REAL NOT NULL, adresse TEXT);
"""


class Warten(Exception):
    """Zurzeit kein Versuch möglich. art: zeit (eigene Wartezeit), adresse, gesperrt (nur unbekannte Browser)."""
    def __init__(self, sekunden, art):
        super().__init__(art)
        self.sekunden, self.art = max(1, int(sekunden + 0.999)), art


def netz(adresse):
    """IPv4: die Adresse; IPv6: das Netz (/64), weil ein Anschluss darin beliebig viele Adressen hat."""
    try:
        a = ipaddress.ip_address(adresse.split("%")[0])
        a = getattr(a, "ipv4_mapped", None) or a
        return str(a) if a.version == 4 else str(ipaddress.ip_network((a, 64), strict=False))
    except ValueError:
        return adresse


def _h(t):
    return hashlib.sha256(t.encode()).hexdigest()


class Versuch:
    def __init__(self, s, k, nr, login, adresse, konto, bekannt, jetzt):
        self.s, self.k, self.nr, self.login, self.adresse, self.konto, self.bekannt, self.jetzt = s, k, nr, login, adresse, konto, bekannt, jetzt

    def gelungen(self):
        """Richtiges Passwort: die Wartezeit dieses Browsers beginnt von vorn."""
        with self.s.sperre:
            self.s.d.execute("DELETE FROM versuch WHERE id=?", (self.nr,))
            self.s.d.execute("DELETE FROM wartezeit WHERE k=?", (self.k,))

    def zurueck(self):
        """Ohne Prüfung abgebrochen: zählt nicht."""
        with self.s.sperre:
            self.s.d.execute("DELETE FROM versuch WHERE id=?", (self.nr,))
            self.s.d.execute("UPDATE wartezeit SET n=n-1, bis=0 WHERE k=? AND n>0", (self.k,))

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
        self.datei, self.sperre, self.geraeumt = datei, threading.RLock(), 0
        try:
            self._oeffnen()
        except sqlite3.OperationalError:   # nicht zu öffnen (Rechte, Speicher voll): im Arbeitsspeicher zählen
            self.datei = ":memory:"
            self._oeffnen()
        except sqlite3.DatabaseError:      # beschädigt: neu anlegen, Anmelden muss gehen
            self.schliessen()
            for e in ("", "-wal", "-shm", "-journal"):
                if os.path.exists(datei + e):
                    os.remove(datei + e)
            self._oeffnen()

    def _oeffnen(self):
        self.d = sqlite3.connect(self.datei, timeout=10, isolation_level=None, check_same_thread=False)
        self.d.execute("PRAGMA synchronous=OFF")      # ein Stromausfall kostet höchstens die letzten Zählungen
        self.d.executescript(SCHEMA)
        for t in ("wartezeit", "versuch", "sperre", "browser", "hinweis"):
            self.d.execute("SELECT * FROM %s LIMIT 1" % t).fetchall()

    def schliessen(self):
        self.d.close()

    def _raeumen(self, jetzt):
        if 0 <= jetzt - self.geraeumt < 60:
            return
        self.geraeumt = jetzt
        self.d.execute("DELETE FROM versuch WHERE zeit<=? OR zeit>?", (jetzt - TAG, jetzt + TAG))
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

    def bekannt(self, konto, browser, jetzt=None):
        jetzt = time.time() if jetzt is None else jetzt
        with self.sperre:
            return bool(konto and browser and self.d.execute("SELECT 1 FROM browser WHERE h=? AND konto=? AND zuletzt>?", (_h(browser), konto, jetzt - BROWSER_TAGE * TAG)).fetchone())

    def beginnen(self, *a, **k):
        try:
            return self._beginnen(*a, **k)
        except sqlite3.Error:              # Datei im Betrieb nicht mehr beschreibbar: im Arbeitsspeicher weiterzählen
            with self.sperre:
                self.datei = ":memory:"
                self._oeffnen()
            return self._beginnen(*a, **k)

    def _beginnen(self, login, adresse, browser="", konto="", lokal=False, geraet="", jetzt=None):
        """Vor der Prüfung des Passworts: Der Versuch zählt sofort, damit auch gleichzeitige Anfragen mitzählen. lokal: am Server-PC selbst;
        geraet: Kennung eines gekoppelten Geräts (gilt wie ein bekannter Browser)."""
        jetzt = time.time() if jetzt is None else jetzt
        login, adr = login.strip().lower()[:200], netz(adresse)
        with self.sperre:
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
                seit = [z[0] for z in self.d.execute("SELECT zeit FROM versuch WHERE adresse=? AND zeit>? ORDER BY zeit DESC LIMIT ?", (adr, jetzt - ADRESSE_ZEIT, ADRESSE_AB))]
                if len(seit) >= ADRESSE_AB and self.d.execute("SELECT COUNT(DISTINCT login) FROM versuch WHERE adresse=? AND zeit>?", (adr, jetzt - ADRESSE_ZEIT)).fetchone()[0] > 1:
                    raise Warten(min(seit[0] + ADRESSE_ZEIT - jetzt, ADRESSE_ZEIT), "adresse")
            n += 1
            self.d.execute("INSERT OR REPLACE INTO wartezeit VALUES(?,?,?,?)", (k, n, jetzt + stufe(n) if n % JE_STUFE == 0 else 0, jetzt))
            nr = self.d.execute("INSERT INTO versuch(login,adresse,zeit) VALUES(?,?,?)", (login, adr, jetzt)).lastrowid
        return Versuch(self, k, nr, login, adresse, konto, bekannt, jetzt)

    # ---------------------------------------------------------------- bekannte Browser
    def browser_merken(self, konto, browser="", jetzt=None):
        """Nach richtiger Anmeldung → (Kennung für diesen Browser, neu?). Gespeichert wird nur der Prüfwert."""
        jetzt = time.time() if jetzt is None else jetzt
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", browser or ""):
            browser = secrets.token_urlsafe(32)
        with self.sperre:
            neu = not self.bekannt(konto, browser, jetzt)
            self.d.execute("INSERT OR REPLACE INTO browser VALUES(?,?,?)", (_h(browser), konto, jetzt))
        return browser, neu

    def browser_vergessen(self, konto):
        with self.sperre:
            self.d.execute("DELETE FROM browser WHERE konto=?", (konto,))

    # ---------------------------------------------------------------- Hinweise und Freigabe
    def hinweis(self, konto):
        """Fremde Fehlversuche seit der letzten Anmeldung, einmalig → {anzahl, zeit, adresse} | None"""
        with self.sperre:
            r = self.d.execute("SELECT anzahl, zeit, adresse FROM hinweis WHERE konto=?", (konto,)).fetchone()
            self.d.execute("DELETE FROM hinweis WHERE konto=?", (konto,))
        return {"anzahl": r[0], "zeit": r[1], "adresse": r[2]} if r and r[0] >= PERSON_AB else None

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

    def freigeben(self, login):
        """Sperre aufheben und die Zählung dieses Anmeldenamens von vorn beginnen. → War er gesperrt?"""
        login = login.strip().lower()
        with self.sperre:
            war = bool(self.d.execute("DELETE FROM sperre WHERE login=?", (login,)).rowcount)
            self.d.execute("DELETE FROM versuch WHERE login=?", (login,))
            self.d.execute("DELETE FROM wartezeit WHERE k LIKE 'a%' AND substr(k, -?)=?", (len(login) + 1, "\n" + login))
        return war
