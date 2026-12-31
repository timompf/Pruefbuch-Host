#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – Server (nur Python-Standardbibliothek, Python 3.8 oder neuer)

Aufgaben:
  * liefert die Oberfläche aus dem Ordner „web“ aus (offlinefähige Web-App)
  * hält die gemeinsamen Daten in SQLite (daten/servicebuch.db), Abgleich je Datensatz und Feld
  * Benutzer mit eigenem Passwort und Rollen, am Server durchgesetzt
  * Dokumentablage und Fotos als Dateien (daten/dateien), Papierkorb
  * liest Ereignisspeicher und Melderlisten, die der Browser nicht selbst lesen kann (lib/importe.py)
  * liest Exporte anderer Servicebuch-Server ein (Umzug, Zusammenlegen)
  * sichert die Datenbank jede Nacht

Start:  python server.py               (Einstellungen in einstellungen.json)
        python server.py --admin       (Administrator anlegen oder Passwort zurücksetzen)
"""
import base64
import collections
import datetime
import gzip
import hashlib
import hmac
import json
import logging
import mimetypes
import os
import re
import secrets
import shutil
import socket
import sqlite3
import ssl
import stat
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from logging.handlers import RotatingFileHandler
from urllib.parse import parse_qs, quote, unquote, urlparse

VERSION = "1.34.0"
BASIS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASIS, "lib"))
import stamm as ST  # noqa: E402  Stammdaten-Regeln (1.8.0)
import termine as TE  # noqa: E402  Arbeiten eines Termins, Verknüpfung mit Aufträgen (30.12.2026)
import notdienst as ND  # noqa: E402  Notdienst: wirksamer Dienst, Prüfungen (27.12.2026)
import geraetespeicher as GS  # noqa: E402  Speicher auf dem Gerät: Regeln (30.12.2026)
import loeschen as LOE  # noqa: E402  Löschen im laufenden Auftrag, Papierkorb (30.12.2026)
import listen as LI  # noqa: E402  Listenfelder je Id zusammenführen (P2.2)
import phasen as PHS  # noqa: E402  Auftrag mit Phasen (1.9.0)
import revision2 as R2  # noqa: E402  zweiter Abschluss wird Revision (P4)
import anmeldeschutz as AS  # noqa: E402  Wartezeiten nach Fehlversuchen, bekannte Browser (30.12.2026)
import passwortregeln as PWR  # noqa: E402  Regeln für neue Passwörter (30.12.2026)
import protokoll as PK  # noqa: E402  Serverprotokoll: Bereiche, Fristen, Suche (30.12.2026)

EINST = os.path.join(BASIS, "einstellungen.json")
STANDARD = {
    "adresse": "0.0.0.0", "port": 8080, "web": "web", "daten": "daten",
    "zertifikat": "", "schluessel": "",
    "max_upload_mb": 200, "sicherung_uhrzeit": "02:00", "sicherung_tage": 14, "papierkorb_tage": 30,
    "sitzung_tage": 30,            # so lange bleibt ein Gerät angemeldet (auch offline), danach neu anmelden
    "max_antwort_mb": 16,
    "offline_tage": 14,            # so lange nach dem letzten Kontakt mit dem Server ist eine Anmeldung ohne Verbindung möglich
    "https_port": 8443,            # zusätzlicher https-Port für früher gekoppelte Geräte; 0 = keiner (der Hauptport nimmt selbst https an)
    "aufbewahrung_jahre": 10,      # Kunden/Objekte/Anlagen mit jüngeren Protokollen lassen sich nicht löschen
    "sicherung_passwort": "",      # gesetzt: nächtliche Sicherungen werden verschlüsselt (.db.enc); lesbar mit python server.py --entschluesseln
    "pdf_browser": "",             # Pfad zu Edge/Chrome/Chromium für Protokolle als PDF im Mail-Versand (leer = selbst suchen)
    "ghostscript": "",             # Pfad zu Ghostscript für „PDF verkleinern“ bei Plänen (leer = selbst suchen)
    "container": False, "aussen_adresse": "", "aussen_port": 0, "aussen_https_port": 0,   # setzt docker/start.py: Adresse und Ports, unter denen Geräte den Container erreichen
    "mail_takt_min": 5,            # so oft versucht der Server, wartende Mails aus dem Postausgang zu senden
    "passwortregeln": "streng",    # neue Passwörter: „streng“ = 12 Zeichen, keine häufigen, kein eigener Name; „einfach“ = 8 Zeichen
    "wartezeit_kopf": 30,          # Sekunden: so lange wartet der Server auf Anfragezeile und Kopfzeilen (auch im Leerlauf einer offenen Verbindung)
}
ROLLEN = ["Benutzer", "Monteur", "Techniker", "Projektleiter", "Administrator"]
# Stufe der Rolle (Schreib-/Löschrechte je Datensatzart). Der Monteur (20.12.2026) steht auf der Stufe des Technikers;
# was er tun darf, bestimmen die Vorgaben der Rolle (ROLLEN_VORGABE, einstellbar unter Benutzer & Rechte).
STUFE = {"Benutzer": 0, "Monteur": 1, "Techniker": 1, "Projektleiter": 2, "Administrator": 3}
STUFEN_NAME = ["Benutzer", "Techniker", "Projektleiter", "Administrator"]
# Welche Rolle darf welche Datensatzart schreiben (anlegen/ändern) bzw. löschen
SCHREIBEN = {
    "kunde": 1, "objekt": 1, "anlage": 1, "termin": 1, "auftrag": 1, "notiz": 1,
    "pruefung": 1, "mangel": 1, "einsatz": 1, "ereignisse": 1,
    "wiki": 2, "wikivorschlag": 1,
    "klaerung": 2,                    # Klärungsfälle des Kundenimports (1.6.0)
    "buchung": 1, "lieferschein": 1,  # Stunden/Material und Lieferscheine am Auftrag (1.7.0)
    "plan": 1, "marker": 1, "messpunkt": 1,   # Planbibliothek, Marker auf Plänen, Messpunkte (1.7.0)
    "dokument": 1,                    # Dokumente der Anlage (1.7.0)
    "aufgabe": 1,                     # Aufgaben einer Auftragsphase (1.9.0)
    "terminserie": 1,                 # Regel einer Terminserie; Vorkommen sind Termine (1.9.0)
    "einstellung": 3,
    "stammvorschlag": 1,              # Änderungsvorschläge zu Kunden-, Objekt- und Anlagendaten (21.12.2026), bestätigt von jemandem mit dem Stammdaten-Recht
    "loeschantrag": 1,                # „Löschung beantragen“ bei fremden Anhängen und Dokumenten (30.12.2026), siehe loeschantrag_pruefen
    "notdienst": 2,                   # Notdienst, Grundplan (27.12.2026): Schreiben nach dem Recht „notdienst“ (VERW_SCHREIBEN), sehen dürfen alle
    "notdiensttausch": 1,             # Tausch, Übernahme, Vertretung: Anfrage und Antwort der Techniker (notdiensttausch_pruefen)
    "person": 2,                      # Technikerverwaltung: Personen (Name, Schreibweisen, Zusammenführung), ohne Anlagenbezug wie `wiki` (Liste 14.12.2026)
}
IMPORTPROTOKOLL = "importlog"         # Einstellung „Importprotokoll“: schreibt schon der Projektleiter (Import ab Projektleiter), löschen nur der Administrator
LOESCHEN = {"kunde": 2, "objekt": 2, "anlage": 2, "pruefung": 2, "mangel": 2, "wiki": 2, "klaerung": 2, "einstellung": 3,
           "buchung": 1, "lieferschein": 1, "plan": 2, "marker": 1, "messpunkt": 1, "dokument": 2, "aufgabe": 1, "terminserie": 1, "person": 3, "loeschantrag": 3}   # Mängel werden als „gelöscht“ vermerkt, nicht entfernt
ARTEN = set(SCHREIBEN)
ID_OK = re.compile(r"^[A-Za-z0-9_\-]{1,64}$")
FELD_OK = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,39}$")     # keine internen Felder mit „_“ am Anfang
ENDUNGEN = {"jpg", "jpeg", "png", "gif", "webp", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv",
            "dwg", "dxf", "zip", "msg", "eml", "odt", "ods", "rtf", "xml", "log", "mdb", "svg", "json"}
KATEGORIEN = ["Plan", "Übersichtsplan", "Feuerwehrlaufkarten", "Steuermatrix", "Brandschutzkonzept", "TAB", "Datenblatt", "Programmierung", "Prüfbericht", "Protokoll", "Foto", "Angebot", "Vertrag", "Unterschrift", "Lieferschein", "Dokumentation", "Vorlage",
              "Blockschaltbild", "Meldegruppenverzeichnis", "Lautsprecherverzeichnis", "Zentralendatei", "Sonstiges"]
ANHANG_META = ("ausgewertet", "ziel", "ganzerAuftrag", "nurAuftrag")      # zusätzliche Angaben zu einer Datei: Anhänge im Auftrag (30.12.2026)
# feste Inhaltstypen: unter Windows liefert mimetypes je nach Registry z. B. „text/plain“ für .js – dann lädt der Browser die Module nicht
# Antworten in Textform gehen gepackt (gzip) an Aufrufer, die das annehmen: Abgleich und Oberfläche brauchen dann einen Bruchteil der Datenmenge
PACK_AB = 1024
PACK_TYPEN = {"application/json", "text/html", "text/javascript", "text/css", "text/plain", "image/svg+xml", "application/manifest+json"}
STATISCH = {}          # Datei der Oberfläche -> (Änderungszeit, Größe, ETag, Inhalt, gepackt): nicht bei jedem Aufruf neu lesen und packen
TYPEN_WEB = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
             ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
             ".wasm": "application/wasm", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
INLINE = {"pdf": "application/pdf", "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "gif": "image/gif",
          "webp": "image/webp", "txt": "text/plain; charset=utf-8", "csv": "text/plain; charset=utf-8"}

import archiv as AR       # noqa: E402  Regeln des Archivs (30.12.2026)
import partner as P       # noqa: E402  Abgleich App ↔ Laptop ohne Server (seit 21.12.2026)
import kopplung as K      # noqa: E402  Kopplung von Geräten (Einmal-Code, Gerätebindung, Abgleich Gerät ↔ Server)
import tresor as T        # noqa: E402  Verschlüsselung der Daten auf Geräten
import mailgeheim as MG   # noqa: E402  Kennwort des Mail-Kontos am Server verschlüsselt ablegen (30.12.2026)
import aktualisierung as UPD  # noqa: E402  neue Versionen: Unterschrift prüfen, laden (28.12.2026)
import zipupdate as ZU      # noqa: E402  Update im ZIP-Ordner (28.12.2026)
import geraetupdate as GU   # noqa: E402  Updates auf Laptops (29.12.2026)
import archivdienst as AD   # noqa: E402  Archiv für Gelöschtes, endgültiges Löschen (30.12.2026)
import btbruecke           # noqa: E402  Bluetooth-Brücke (Kennzeichnung der Anfragen über Bluetooth)

cfg = {}
log = logging.getLogger("servicebuch")
lokal = threading.local()
schreib_sperre = threading.Lock()        # Abgleich-Schreibvorgänge nacheinander (Folgenummern lückenlos)
sicherung_sperre = threading.Lock()
versuche = {}                             # (ip, login) -> [Anzahl, gesperrt_bis]
versuche_sperre = threading.Lock()
VERSUCHE_MAX = 20000                      # so viele Einträge höchstens; darüber entfallen alle ohne laufende Sperre
WARTEZEIT_INHALT, WARTEZEIT_SENDEN = 300, 3600     # Sekunden: Pause beim Empfang des Inhalts; Dauer einer Antwort (große Dateien über langsame Leitungen)
BLIND = {"salz": "p6$" + secrets.token_hex(16), "je_minute": 20, "zaehler": {}}      # Rechenzeit für unbekannte Anmeldenamen (siehe blind_rechnen)


def versuch_beginnen(key):
    """Fehlversuche je (Adresse, Anmeldename): fünf, dann eine Minute Sperre. Der Versuch zählt beim Beginn. Ein Erfolg nimmt den Eintrag
    heraus (versuch_gelungen), ein Abbruch ohne Passwortprüfung zählt nicht (versuch_zurueck). → True, wenn mit diesem Versuch die Sperre beginnt"""
    with versuche_sperre:
        jetzt_ = time.time()
        n, bis = versuche.get(key, (0, 0))
        if bis > jetzt_:
            raise Fehler(429, "Zu viele Fehlversuche. Bitte in einer Minute erneut versuchen.")
        if len(versuche) > VERSUCHE_MAX:
            for k in [k for k, v in versuche.items() if v[1] <= jetzt_]:
                del versuche[k]
        versuche[key] = (0, jetzt_ + 60) if n + 1 >= 5 else (n + 1, 0)
        return n + 1 >= 5


def versuch_gelungen(key):
    with versuche_sperre:
        versuche.pop(key, None)


def versuch_zurueck(key):
    with versuche_sperre:
        n, bis = versuche.get(key, (0, 0))
        n = 4 if bis else n - 1
        if n > 0:
            versuche[key] = (n, 0)
        else:
            versuche.pop(key, None)


SCHUTZ = None                              # Anmeldeschutz des Servers (lib/anmeldeschutz.py); auf Geräten zählt versuch_beginnen


def dauer_text(sek):
    m = max(1, -(-int(sek) // 60))
    return "%d Stunden" % -(-m // 60) if m > 90 else "1 Minute" if m == 1 else "%d Minuten" % m


def schutz_beginnen(h, login, konto=None, **k):
    """Darf jetzt ein Passwort geprüft werden? h: Anfrage, konto: Zeile des Kontos oder None → Versuch, sonst 429 mit der Restzeit"""
    adresse, lokal = h.anmelde_adresse()
    try:
        return SCHUTZ.beginnen(login, adresse, konto=konto["id"] if konto else "", lokal=lokal, **k)
    except AS.Warten as w:
        if w.neu:
            sperre_protokollieren(konto)
        if w.art == "gesperrt":
            t = "Zu viele Fehlversuche für diesen Anmeldenamen. Anmelden geht an einem Browser, an dem du schon angemeldet warst, nach Freigabe durch einen Administrator oder in %s." % dauer_text(w.sekunden)
        else:
            t = "Zu viele Fehlversuche%s. Bitte in %s erneut versuchen." % (" von diesem Anschluss" if w.art == "adresse" else "", dauer_text(w.sekunden))
        raise Fehler(429, t, {"warten": w.sekunden, "art": w.art})


def sperre_protokollieren(konto):
    if konto and konto["aktiv"]:
        verlauf(konto["name"], "Anmeldung für unbekannte Browser gesperrt", "%d Fehlversuche in 24 Stunden, gesperrt bis zur Freigabe, längstens 24 Stunden" % AS.SPERRE_AB, "anmeldung")


def schutz_falsch(v, login, adresse, konto=None, art=""):
    """Falsches Passwort am Server: zählen, protokollieren, ab 50 in 24 Stunden unbekannte Browser sperren."""
    e = v.falsch()
    fehlversuch(login, adresse, konto, e["wartet"], art)
    if e["stufe"] == 4:
        sperre_protokollieren(konto)


def passwort_pruefen(pw, login="", name=""):
    """Regeln für ein neues Passwort; am eigenständigen Gerät nur die einfachen."""
    t = PWR.fehler(pw, login, name, streng=not cfg.get("geraet") and cfg.get("passwortregeln") != "einfach")
    if t:
        raise Fehler(400, t)


def blind_rechnen(ip, pw):
    """Unbekannter Anmeldename: dieselbe Rechenzeit wie bei einem bekannten. Je Adresse höchstens BLIND[je_minute] Mal in der Minute."""
    with versuche_sperre:
        z = BLIND["zaehler"]
        if len(z) > 5000:
            z.clear()
        n, seit = z.get(ip, (0, 0))
        if time.time() - seit > 60:
            n, seit = 0, time.time()
        z[ip] = (n + 1, seit)
    if n < BLIND["je_minute"]:
        pw_hash(pw, BLIND["salz"])
    return False


# ---------------------------------------------------------------- Einstellungen
def pfad(name):
    return name if os.path.isabs(name) else os.path.join(BASIS, name)


def einstellungen_laden():
    c = dict(STANDARD)
    if os.path.exists(EINST):
        with open(EINST, encoding="utf-8-sig") as f:
            c.update(json.load(f))
    return c


def jetzt():
    return datetime.datetime.now().isoformat(timespec="seconds")


# ---------------------------------------------------------------- Datenbank
SCHEMA = """
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS benutzer(id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL, kuerzel TEXT,
  rolle TEXT NOT NULL, salz TEXT, hash TEXT, aktiv INTEGER NOT NULL DEFAULT 1, wechseln INTEGER NOT NULL DEFAULT 1, angelegt TEXT, geaendert TEXT);
CREATE TABLE IF NOT EXISTS sitzungen(h TEXT PRIMARY KEY, benutzer TEXT NOT NULL, geraet TEXT, angelegt TEXT, zuletzt TEXT, ablauf REAL);
CREATE TABLE IF NOT EXISTS daten(id TEXT PRIMARY KEY, art TEXT NOT NULL, d TEXT NOT NULL, v INTEGER NOT NULL, fv TEXT NOT NULL DEFAULT '{}',
  weg INTEGER NOT NULL DEFAULT 0, anlage TEXT, von TEXT, zeit TEXT);
CREATE INDEX IF NOT EXISTS daten_v ON daten(v);
CREATE INDEX IF NOT EXISTS daten_art ON daten(art, weg);
CREATE TABLE IF NOT EXISTS konflikte(id INTEGER PRIMARY KEY, datensatz TEXT, art TEXT, feld TEXT, verworfen TEXT, behalten TEXT,
  von TEXT, zeit TEXT, erledigt INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS dateien(id TEXT PRIMARY KEY, anlage TEXT, name TEXT NOT NULL, endung TEXT, kat TEXT, bezug TEXT, groesse INTEGER,
  sha TEXT, von TEXT, zeit TEXT, weg INTEGER NOT NULL DEFAULT 0, weg_am TEXT);
CREATE INDEX IF NOT EXISTS dateien_anlage ON dateien(anlage, weg, zeit DESC);
CREATE TABLE IF NOT EXISTS verlauf(id INTEGER PRIMARY KEY, zeit TEXT, wer TEXT, aktion TEXT, ziel TEXT);
CREATE TABLE IF NOT EXISTS kontomail(benutzer TEXT PRIMARY KEY, d TEXT NOT NULL, pw TEXT);
CREATE TABLE IF NOT EXISTS postausgang(id INTEGER PRIMARY KEY, benutzer TEXT NOT NULL, wer TEXT, anlage TEXT, d TEXT NOT NULL, zeit TEXT, versuche INTEGER NOT NULL DEFAULT 0, fehler TEXT);
CREATE TABLE IF NOT EXISTS mailversand(id INTEGER PRIMARY KEY, anlage TEXT, zeit TEXT, wer TEXT, an TEXT, betreff TEXT, anhaenge TEXT, dateien TEXT, status TEXT);
CREATE INDEX IF NOT EXISTS mailversand_anlage ON mailversand(anlage, id DESC);
"""


def db():
    d = getattr(lokal, "db", None)
    if d is None:
        d = sqlite3.connect(os.path.join(pfad(cfg["daten"]), "servicebuch.db"), timeout=60, isolation_level=None, factory=_Verbindung)
        d.row_factory = sqlite3.Row
        d.execute("PRAGMA journal_mode=WAL")
        d.execute("PRAGMA synchronous=NORMAL")
        d.execute("PRAGMA busy_timeout=60000")
        if cfg.get("geraet"):
            d.execute("PRAGMA secure_delete=ON")     # gelöschte Inhalte (Schlüsselpakete, Sitzungen) werden überschrieben
            K.funktionen(d)          # ver- und entschlüsseln in den Sichten (siehe kopplung.sichten)
        else:
            d.execute("PRAGMA secure_delete=FAST")   # ersetzte Fassungen nicht im freien Platz der Seiten stehen lassen (endgültiges Löschen, archivdienst.py)
        lokal.db = d
    return d


def db_start():
    os.makedirs(pfad(cfg["daten"]), exist_ok=True)
    for u in ("dateien", "sicherung", "postausgang"):
        os.makedirs(os.path.join(pfad(cfg["daten"]), u), exist_ok=True)
    global SCHUTZ
    SCHUTZ = None if cfg.get("geraet") else AS.Schutz(os.path.join(pfad(cfg["daten"]), "anmeldeschutz.db"))
    d = db()
    if cfg.get("geraet"):
        K.schema_geraet(d, SCHEMA + K.SCHEMA + P.SCHEMA)
    else:
        d.executescript(SCHEMA)
        d.executescript(K.SCHEMA)
        d.executescript(P.SCHEMA)
    K.schema_nach(d)
    if not d.execute("SELECT v FROM meta WHERE k='seq'").fetchone():
        d.execute("INSERT INTO meta VALUES('seq','0')")
        d.execute("INSERT INTO meta VALUES('kennung',?)", (secrets.token_hex(8),))
        d.execute("INSERT INTO meta VALUES('schema','1')")
    spalten_b = [r[1] for r in d.execute("PRAGMA table_info(benutzer)")]
    for sp in ("rechte", "antrag"):
        if sp not in spalten_b:
            d.execute("ALTER TABLE benutzer ADD COLUMN %s TEXT" % sp)   # Einschränkungen/Tätigkeiten bzw. offene Registrierung
    if "pw_stand" not in spalten_b:      # seit 1.5.2: zählt Passwortwechsel (Geräte erkennen daran ein geändertes Passwort, ohne einen Prüfwert zu kennen)
        d.execute("ALTER TABLE benutzer ADD COLUMN pw_stand INTEGER NOT NULL DEFAULT 0")
    if "meta" not in [r[1] for r in d.execute("PRAGMA table_info(dateien)")]:
        d.execute("ALTER TABLE dateien ADD COLUMN meta TEXT")   # Dokumentangaben: Titel, Revision, Datum, gültig, ersetzt
    if "loeschen" not in [r[1] for r in d.execute("PRAGMA table_info(sitzungen)")]:
        d.execute("ALTER TABLE sitzungen ADD COLUMN loeschen INTEGER NOT NULL DEFAULT 0")   # 1 = Gerät soll beim nächsten Kontakt seine Daten löschen
    if cfg.get("geraet"):
        K.sichten(d)
    else:
        PK.spalten(d)            # Serverprotokoll: Bereich, Adresse, Änderungen (30.12.2026); Geräte behalten ihren kurzen Verlauf
        mail_pw_umstellen(d)
        AD.start(d)
    sicht_ausloeser(d)


def meta(k, std=""):
    r = db().execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone()
    return r[0] if r else std


def naechste_seq(d):
    n = int(d.execute("SELECT v FROM meta WHERE k='seq'").fetchone()[0]) + 1
    d.execute("UPDATE meta SET v=? WHERE k='seq'", (str(n),))
    return n


def verlauf(wer, aktion, ziel="", bereich=None, adresse="", aend=None):
    """Eintrag ins Serverprotokoll (lib/protokoll.py); ohne Bereich ergibt er sich aus dem Text. aend: [[Bezeichnung, vorher, nachher], …].
    Nie Passwörter, Schlüssel oder Codes übergeben. Auf einem Gerät: kurzer eigener Verlauf."""
    try:
        if cfg.get("geraet"):
            db().execute("INSERT INTO verlauf(zeit,wer,aktion,ziel) VALUES(?,?,?,?)", (jetzt(), wer, aktion, ziel[:300]))
        else:
            PK.schreiben(db(), jetzt(), wer, aktion, ziel, bereich, adresse, aend)
    except sqlite3.Error:
        pass


FEHLVERSUCHE = PK.Fehlversuche()


def fehlversuch(name, adresse, konto=None, wartet=0, art=""):
    """Fehlgeschlagene Anmeldung am Server mit eingetipptem Namen und Adresse; wartet: mit diesem Versuch begann eine Wartezeit (Sekunden)."""
    if cfg.get("geraet"):
        return
    ziel = "Konto von %s%s" % (konto["name"], "" if konto["aktiv"] else " (nicht aktiv)") if konto else "kein Konto mit diesem Namen"
    try:
        FEHLVERSUCHE.melden(db(), jetzt(), name, adresse, ziel, art, bool(konto))
        if wartet:
            FEHLVERSUCHE.melden(db(), jetzt(), name, adresse, "%s Wartezeit; %s" % (dauer_text(wartet), ziel), "gesperrt", bool(konto))
    except sqlite3.Error:
        pass


# ---------------------------------------------------------------- Kennwort des Mail-Kontos (am Server verschlüsselt, siehe lib/mailgeheim.py)
MAIL_PW_NEU = "Das Kennwort des E-Mail-Kontos ist auf diesem Server nicht mehr lesbar (zum Beispiel nach einem Umzug auf einen anderen Rechner). Bitte unter Einstellungen › Mein Konto › E-Mail neu eintragen."


def mail_pw_ein(benutzer, klar):
    """Kennwort → Wert für kontomail.pw. Auf einem Gerät verschlüsselt die Sicht der Tabelle (Schlüssel des Geräts)."""
    if cfg.get("geraet") or not klar:
        return klar or ""
    return MG.ein(MG.schluessel(pfad(cfg["daten"]), anlegen=True), benutzer, klar)


def mail_pw_aus(benutzer, wert):
    """Wert aus kontomail.pw → Kennwort; None, wenn es sich am Server nicht mehr lesen lässt (dann: neu eintragen)"""
    if cfg.get("geraet") or not wert:
        return wert or ""
    return MG.aus(MG.schluessel(pfad(cfg["daten"])), benutzer, wert)


MAIL_ALLGEMEIN = "@allgemein"          # Zeile in kontomail: das allgemeine Postfach, das der Administrator einstellt (30.12.2026)


def mail_allgemein(d):
    """Allgemeines Postfach → (Einstellungen, gespeichertes Kennwort) oder (None, None), wenn keines eingetragen ist"""
    import post
    if cfg.get("geraet"):       # gekoppeltes Gerät: kennt nur Adresse und Name (vom Server beim Abgleich); gesendet wird über den Server
        c = _json(meta("hub_mail_allgemein"), {})
        return (dict(c, ueber_server=True), None) if c.get("absender") else (None, None)
    r = d.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (MAIL_ALLGEMEIN,)).fetchone()
    c = _json(r["d"], {}) if r else {}
    return (c, r["pw"]) if post.bereit(c) else (None, None)


def mail_abschicken(c, an, kopie, betreff, text, anh, bcc=()):
    """Eine Mail hinausgeben: über den Ausgangsserver aus c oder, auf einem gekoppelten Gerät mit allgemeinem Postfach, über den Server
    (das Kennwort des Postfachs bleibt dort). post.MailFehler(netz=True), wenn Ausgangsserver bzw. Server gerade nicht erreichbar sind."""
    import post
    if not c.get("ueber_server"):
        return post.senden_roh(c, an, kopie, betreff, text, anh, bcc)
    try:
        K.anfrage("POST", "/api/hub/mail", {"an": an, "kopie": kopie, "betreff": betreff, "text": text, "eigene": c.get("eigene") or "", "antwort_an": c.get("antwort_an") or "",
                                            "absender_name": c.get("absender_name") or "", "anhaenge": [[n, mime, base64.b64encode(b).decode("ascii")] for n, mime, b in anh]}, timeout=120)
    except K.Netz:
        raise post.MailFehler("Der Server ist gerade nicht erreichbar; das allgemeine Postfach sendet über ihn.", netz=True)
    except K.HostFehler as e:
        raise post.MailFehler(e.text, netz=bool(e.extra.get("netz")))


def mail_vom_geraet(d, ich, x):
    """Mail eines gekoppelten Geräts über das allgemeine Postfach senden (lib/kopplung.py, /api/hub/mail). x wie in mail_abschicken."""
    import post
    if not darf_taetig(ich, "mail"):
        raise Fehler(403, "Der Mail-Versand ist für dich nicht freigegeben.")
    allg, apw = mail_allgemein(d)
    if not allg:
        raise Fehler(409, "Am Server ist kein allgemeines Postfach mehr eingestellt. Bitte abgleichen und den eigenen Ausgangsserver verwenden.")
    pw = mail_pw_aus(MAIL_ALLGEMEIN, apw)
    if pw is None and allg.get("benutzer"):
        raise Fehler(409, "Das Kennwort des allgemeinen Postfachs ist am Server nicht mehr lesbar. Bitte den Administrator, es neu einzutragen.")
    try:
        an, kopie = post.adressen(x.get("an")), post.adressen(x.get("kopie"))
        eigene, antwort = (post.adressen(x.get("eigene")) + [""])[0], (post.adressen(x.get("antwort_an")) + [""])[0]
    except ValueError as e:
        raise Fehler(400, str(e))
    betreff, text = str(x.get("betreff") or "").strip()[:200], str(x.get("text") or "")[:TEXT_MAX]
    if not an or not betreff:
        raise Fehler(400, "Empfänger und Betreff fehlen.")
    anh = []
    try:
        for n, mime, b in (x.get("anhaenge") or [])[:50]:
            anh.append((str(n)[:200], str(mime)[:100], base64.b64decode(b, validate=True)))
    except (TypeError, ValueError):
        raise Fehler(400, "Ungültiger Anhang.")
    if sum(len(b) for _, _, b in anh) > 30 * 1048576:
        raise Fehler(413, "Die Anhänge sind zusammen größer als 30 MB.")
    c = dict(allg, pw=pw or "", absender_name=str(x.get("absender_name") or "").strip()[:100] or allg.get("absender_name") or "", antwort_an=antwort or eigene)
    try:
        post.senden_roh(c, an, kopie, betreff, text, anh, [eigene] if eigene else [])
    except post.MailFehler as e:
        raise Fehler(503 if e.netz else 502, e.text, {"netz": bool(e.netz)})
    verlauf(ich["name"], "Mail gesendet", mail_ziel(betreff, an + kopie))
    return {"ok": True}


def mail_wirksam(d, benutzer):
    """Womit die Mails dieses Benutzers hinausgehen → (Einstellungen mit pw und bcc, Fehlertext oder '').
    Mit allgemeinem Postfach: dessen Server, Adresse und Kennwort; vom Benutzer kommen Name, Signatur, Antwortadresse und die eigene
    Adresse (Blindkopie jeder Mail, Antwortadresse). Ohne: der eigene Ausgangsserver des Benutzers, wie bisher."""
    import post
    r = d.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (benutzer,)).fetchone()
    eigen = _json(r["d"], {}) if r else {}
    allg, apw = mail_allgemein(d)
    if allg:
        c = dict(allg, absender_name=eigen.get("absender_name") or allg.get("absender_name") or "", signatur=eigen.get("signatur") or "",
                 antwort_an=eigen.get("antwort_an") or eigen.get("absender") or "", eigene=eigen.get("absender") or "", allgemein=True)
        c["bcc"] = [c["eigene"]] if c["eigene"] else []
        if c.get("ueber_server"):
            return dict(c, server="", pw=""), ""
        pw, wessen = mail_pw_aus(MAIL_ALLGEMEIN, apw), "Das Kennwort des allgemeinen Postfachs ist am Server nicht mehr lesbar. Bitte den Administrator, es unter Einstellungen › Server & Sicherung › Mail-Postfach neu einzutragen."
    else:
        c = dict(eigen, eigene=eigen.get("absender") or "", allgemein=False)
        c["bcc"] = [c["eigene"]] if c.get("kopie_an_mich") and c["eigene"] else []
        if not post.bereit(c):
            return c, "Bitte zuerst unter Einstellungen › Mein Konto › E-Mail den eigenen Ausgangsserver eintragen."
        pw, wessen = mail_pw_aus(benutzer, r["pw"]), MAIL_PW_NEU
    if pw is None and not c.get("benutzer"):
        pw = ""                 # ohne Anmeldung am Ausgangsserver wird es nicht gebraucht
    c["pw"] = pw or ""
    return c, (wessen if pw is None else "")


def mail_pw_umstellen(d):
    """Einträge im früheren Format (bis Version 1.32.1) beim Start in das neue bringen; der alte Inhalt wird überschrieben."""
    rows = d.execute("SELECT benutzer, pw FROM kontomail WHERE pw IS NOT NULL AND pw<>'' AND substr(pw,1,?)<>?", (len(MG.VOR), MG.VOR)).fetchall()
    if not rows:
        return
    d.execute("PRAGMA secure_delete=ON")
    d.execute("BEGIN IMMEDIATE")
    try:
        for r in rows:
            d.execute("UPDATE kontomail SET pw=? WHERE benutzer=?", (mail_pw_ein(r["benutzer"], r["pw"]), r["benutzer"]))
        d.execute("COMMIT")
    except BaseException:
        d.execute("ROLLBACK")
        raise
    d.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    d.execute("PRAGMA secure_delete=OFF")
    log.info("E-Mail-Einstellungen: %d Kennwörter verschlüsselt abgelegt", len(rows))


def abmeldung_server(name, anzahl, grund):
    """Der Server beendet Anmeldungen einer Person (Konto deaktiviert, Passwort neu, abgelaufen …)."""
    if anzahl > 0 and not cfg.get("geraet"):
        verlauf(name, "Abmeldung durch den Server", "%s (%s)" % (grund, "1 Anmeldung" if anzahl == 1 else "%d Anmeldungen" % anzahl))


def anmeldungen(d, bid):
    return d.execute("SELECT COUNT(*) FROM sitzungen WHERE benutzer=? AND ablauf>?", (bid, time.time())).fetchone()[0]


def protokoll_fristen():
    w = {a: meta("protokoll_" + a) for a in PK.STANDARD}
    return {a: int(w[a]) if w[a].isdigit() and PK.frist_ok(a, int(w[a])) else PK.STANDARD[a] for a in w}


# ---------------------------------------------------------------- Passwörter
PW_RUNDEN = 600000          # PBKDF2-SHA256 seit 1.5.2 (Salz mit Kennung „p6$“); ältere Prüfwerte mit 200 000 Runden werden bei der Anmeldung aufgewertet


def pw_hash(pw, salz):
    if salz.startswith("p6$"):
        return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salz[3:]), PW_RUNDEN).hex()
    return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salz), 200000).hex()


def pw_aufwerten(d, row, pw):
    """Nach erfolgreicher Prüfung: einen älteren Prüfwert auf PW_RUNDEN umstellen (gleiches Passwort, Passwortstand bleibt)."""
    if row and row["salz"] and not row["salz"].startswith("p6$"):
        salz = "p6$" + secrets.token_hex(16)
        d.execute("UPDATE benutzer SET salz=?, hash=? WHERE id=?", (salz, pw_hash(pw, salz), row["id"]))


def pw_setzen(d, bid, pw, wechseln):
    salz = "p6$" + secrets.token_hex(16)
    d.execute("UPDATE benutzer SET salz=?, hash=?, wechseln=?, geaendert=?, pw_stand=pw_stand+1 WHERE id=?", (salz, pw_hash(pw, salz), 1 if wechseln else 0, jetzt(), bid))
    d.execute("DELETE FROM sitzungen WHERE benutzer=?", (bid,))   # alte Anmeldungen enden
    if SCHUTZ:
        SCHUTZ.browser_vergessen(bid)
    if cfg.get("geraet"):
        K.konto_merken(bid, pw)        # Gerät: Schlüssel der Daten auch mit dem neuen Passwort einpacken


def pw_pruefen(row, pw):
    if not row or not row["hash"] or not row["salz"]:
        return False
    return hmac.compare_digest(pw_hash(pw, row["salz"]), row["hash"])


def benutzer_anlegen(d, login, name, rolle, pw, kuerzel="", wechseln=True):
    bid = "u" + secrets.token_hex(6)
    d.execute("INSERT INTO benutzer(id,login,name,kuerzel,rolle,aktiv,wechseln,angelegt) VALUES(?,?,?,?,?,1,1,?)",
              (bid, login.strip(), name.strip(), kuerzel.strip(), rolle, jetzt()))
    pw_setzen(d, bid, pw, wechseln)
    return bid


def _json(t, std):
    try:
        v = json.loads(t) if t else std
        return v if isinstance(v, type(std)) else std
    except (ValueError, TypeError):
        return std


def benutzer_info(r):
    k = r.keys()
    return {"id": r["id"], "login": r["login"], "name": r["name"], "kuerzel": r["kuerzel"] or "", "rolle": r["rolle"],
            "aktiv": bool(r["aktiv"]), "wechseln": bool(r["wechseln"]), "rechte": _json(r["rechte"] if "rechte" in k else None, {}),
            "antrag": _json(r["antrag"] if "antrag" in k else None, {}) or None}


# ---------------------------------------------------------------- Rechte: Einschränkungen je Benutzer, Tätigkeiten
# seit 1.4: Einsätze einzeln (vorher eine Tätigkeit „einsaetze“), dazu Revision und Mail-Versand; je Hersteller und Fabrikat abweichend möglich
# Vorgänge mit Startrecht (23.12.2026): je Rolle und Konto „selbst“, „nur zugewiesen“ oder „nein“ (start_stand). Gleiche Werte in web/js/rollenrechte.js.
VORGAENGE = {"wartung": "Wartung", "inspektion": "Inspektion", "meldertausch": "Meldertausch", "inbetriebnahme": "Inbetriebnahme", "stoerung": "Störungseinsatz",
             "instandsetzung": "Instandsetzung", "aenderung": "Anlagenänderung (technische Daten)", "abnahme": "Begleitung Sachverständigenabnahme",
             "aufschaltung": "Aufschaltung (Feuerwehr, NSL)", "uebergabe": "Übergabe und Unterweisung"}
TAETIGKEITEN = dict(VORGAENGE, revision="Protokolle nachträglich bearbeiten (Revision)", maengel="Mängel abstellen",
                    auftraege="Aufträge anlegen und ändern", mail="Dokumente per E-Mail versenden")
# Teil F (19.12.2026): die Tätigkeit „Errichtung / Montage“ entfällt; frühere Errichtungen zählen zur Instandsetzung
EINSATZ_TAET = {"instandsetzung": "instandsetzung", "stoerung": "stoerung", "errichtung": "instandsetzung", "abnahme": "abnahme", "sv": "abnahme",
                "aufschaltung": "aufschaltung", "uebergabe": "uebergabe", "unterweisung": "uebergabe"}
# Vorgaben je Rolle (20.12.2026): Tätigkeiten und Stammdaten-Rechte, die gelten, solange für ein Konto keine eigene Liste eingetragen ist.
# Der Administrator ändert sie unter Benutzer & Rechte (Einstellung „rollenrechte“, je Rolle ein Feld {taetig, stamm}); Administratoren dürfen immer alles.
# Gleiche Werte in web/js/rollenrechte.js.
STAMM_RECHTE = {"kunde": "Kundendaten anlegen und ändern", "objekt": "Objektdaten anlegen und ändern", "anlage": "Anlagendaten anlegen und ändern"}
# Zusätzliche Stammdaten-Rechte ohne eigene Datensatzart (21.12.2026): wer selbst nicht ändern darf, schlägt eine Änderung vor; bestätigt wird sie von
# jemandem mit dem Recht für die Art (Datensatz „stammvorschlag“, siehe stammvorschlag_pruefen)
STAMM_ZUSATZ = {"vorschlag": "Änderungen an Kunden-, Objekt- und Anlagendaten vorschlagen"}
# Dokument-Rechte (Lastenheft 16.12.2026, 2.6 E): Mindeststufe der Rolle = Auslieferungsstand; seit 21.12.2026 je Rolle einstellbar (rollenrechte[Rolle].dok)
DOK_RECHTE = {"dok_bearbeiten": 1, "dok_unterschreiben": 1, "dok_kunde": 1, "dok_siegel": 2, "dok_loeschen": 2}
DOK_RECHT_NAMEN = {"dok_bearbeiten": "Dokumente bearbeiten und erstellen", "dok_unterschreiben": "als Errichter unterschreiben",
                   "dok_kunde": "Kunden unterschreiben lassen", "dok_siegel": "Siegel aufheben bzw. Revision anlegen", "dok_loeschen": "Dokumente löschen"}
# Verwaltungsrechte (21.12.2026), bis dahin fest ab Projektleiter; je Rolle (rollenrechte[Rolle].verw) und je Konto (rechte.verw). Gleiche Werte in web/js/rollenrechte.js.
VERW_RECHTE = {"loeschen": "Kunden, Objekte, Anlagen und Prüfungen löschen", "import": "Kundenliste importieren und Klärungsliste bearbeiten",
               "wiki": "Wiki-Artikel anlegen, ändern und löschen", "kopplung": "Kopplungsanfragen von Geräten freigeben",
               # weitere Verwaltungsrechte (21.12.2026, Runde 3)
               "kataloge": "Auswahllisten, Anlagentypen, Fristen, Checklisten und Import-Begriffe pflegen", "dateien": "alle Fotos, Dateien, Pläne, Mängel und Ereignisse löschen",
               "personen": "Technikerliste pflegen (anlegen, ändern, zusammenführen)", "geraete": "Geräte koppeln und gekoppelte Geräte verwalten",
               "sicherung": "Datensicherung, Export und Import eines anderen Servicebuchs", "buchen": "an allen Aufträgen Stunden und Material buchen",
               "notdienst": "Notdienst vergeben, übliche Dauer und Arbeitszeiten einstellen",
               "protokoll": "Serverprotokoll ansehen"}
VERW_PL = ["loeschen", "import", "wiki", "kopplung", "dateien", "personen", "buchen", "notdienst"]           # Auslieferung Projektleiter: was vorher ab Projektleiter ging
VERW_SCHREIBEN = {"klaerung": "import", "wiki": "wiki", "notdienst": "notdienst"}                                       # Schreiben dieser Arten: Recht statt Stufe Projektleiter
VERW_LOESCHEN = {"kunde": "loeschen", "objekt": "loeschen", "anlage": "loeschen", "pruefung": "loeschen", "klaerung": "import", "wiki": "wiki",
                 "plan": "dateien", "mangel": "dateien", "ereignisse": "dateien", "person": "personen",
                 "notdienst": "notdienst", "notdiensttausch": "notdienst"}
# Einstellungen, die statt des Administrators ein Verwaltungsrecht schreibt (21.12.2026); bei „vorgaben“ nur die genannten Felder
EINST_VERW = {"listen": "kataloge", "katalog": "kataloge", "checklisten": "kataloge", "importvorlagen": "kataloge", "tabzuordnung": "kataloge",
              "wikikat": "wiki", "technikerverschieden": "personen", "notdienst": "notdienst", IMPORTPROTOKOLL: "import"}
VORGABEN_VERW = {"akkuJahre": "kataloge", "ohneKomp": "kataloge", "lebensdauer": "kataloge", "pruefergebnisse": "kataloge",
                 "umfang": "geraete", "vorschauTage": "geraete", "sperrfristTage": "geraete",
                 "speicherApp": "geraete", "speicherLaptop": "geraete", "speicherLaufend": "geraete", "papierkorbTage": "sicherung"}
# Termine planen je Rolle bzw. Konto (rollenrechte[Rolle].termine, rechte.termine); sehen dürfen alle
TERMINE = {"alle": "alle Termine planen", "eigene": "nur eigene Termine planen", "keine": "keine Termine planen"}
# Inbetriebnahme abschließen (30.12.2026): selbst oder als Anfrage an den Projektleiter; ab Projektleiter immer selbst
ABSCHLUSS = {"selbst": "Inbetriebnahme selbst abschließen", "anfrage": "Abschluss der Inbetriebnahme beim Projektleiter anfragen"}
# Eigene Fotos und Dateien selbst löschen: Stunden nach dem Hochladen (0 = nie), je Rolle bzw. Konto (fotofrist); mit Recht „dateien“ jederzeit alle
FOTOFRIST_STD = [0, 1, 4, 24, 72, 168]
FOTOFRIST_VORGABE = 24
# Im laufenden Auftrag Anhänge und Dokumente löschen (30.12.2026), je Rolle bzw. Konto (anhaenge); ohne Wert: alle mit dem Recht „dateien“, sonst eigene
ANHAENGE = ("alle", "eigene", "keine")
# Sperrfrist je Rolle (rollenrechte[Rolle].sperrfrist) und Konto (rechte.sperrfrist) in Tagen, 0 = unbegrenzt; ohne Wert gilt die allgemeine Vorgabe
SPERRFRIST_TAGE = [0, 1, 3, 7, 14, 30, 60, 90]
ROLLEN_VORGABE = {
    "Benutzer": {"taetig": ["mail"], "selbst": [], "stamm": [], "dok": [], "verw": [], "termine": "keine", "abschluss": "anfrage"},
    "Monteur": {"taetig": ["wartung", "inspektion", "meldertausch", "stoerung", "instandsetzung", "maengel", "mail"], "selbst": ["wartung", "inspektion"], "stamm": ["vorschlag"],
                "dok": [k for k, v in DOK_RECHTE.items() if v <= 1], "verw": [], "termine": "eigene", "abschluss": "anfrage"},
    "Techniker": {"taetig": [t for t in TAETIGKEITEN if t != "auftraege"], "selbst": ["wartung", "inspektion", "meldertausch", "stoerung", "aenderung"],
                  "stamm": list(STAMM_RECHTE) + ["vorschlag"], "dok": [k for k, v in DOK_RECHTE.items() if v <= 1], "verw": [],
                  "termine": "eigene", "abschluss": "selbst"},
    "Projektleiter": {"taetig": list(TAETIGKEITEN), "selbst": list(VORGAENGE), "stamm": list(STAMM_RECHTE) + ["vorschlag"], "dok": [k for k, v in DOK_RECHTE.items() if v <= 2], "verw": list(VERW_PL),
                      "termine": "alle", "abschluss": "selbst"},
}
# Automatisch abmelden nach Minuten ohne Eingabe (21.12.2026): je Rolle (rollenrechte[Rolle].abmelden) und je Konto (rechte.abmelden); 0 = keine Vorgabe.
# Die Oberfläche meldet nach dieser Zeit ohne Eingabe ab (web/js/app.js); die Vorgabe ist eine Obergrenze für die Wahl auf dem Gerät.
# Der Server beendet eine Sitzung außerdem selbst, wenn sie so lange keinen Kontakt hatte (30.12.2026, siehe ich()) – etwa nach geschlossenem Browser.
ABMELDEN_MIN = [0, 5, 15, 30, 60, 120, 240, 480]
# Anlagendaten im Sinn des Stammdaten-Rechts: was „Anlage bearbeiten“, „Vertragskunde“ und „Objekt der Anlage“ ändern. Die Technik (Meldegruppen,
# Netzteile, Steuergruppen, Ringe, Firmware, Schnittstelle …) pflegen Prüfung, Inbetriebnahme und Einsätze mit – sie bleibt frei.
STAMM_ANLAGE = {"typ", "bez", "name", "anr", "vertrag", "zeit", "techniker", "hersteller", "modell", "standort", "intervall", "start", "soll",
                "kunde", "objekt", "ehemalig", "zbem", "ue", "notstrom", "profil", "notiz"}
STAMM_FREI = {"kunde": {"ausgeblendet"}, "objekt": {"tab"}}   # bei Kunden und Objekten alles außer diesen Feldern (Ausblendung, TAB-Vorgabe aus dem Auftrag)
REV_GRUENDE = ["Nachprüfung", "Anpassung", "Korrektur eines Eingabefehlers", "Nachtrag fehlender Angaben", "Änderung auf Wunsch des Betreibers", "Sonstiges",
               "Zusammenführung zweier Abschlüsse"]   # letzter Grund: setzt nur der Server (P4.2)
REV_FELDER = ("rev", "rev_nr", "rev_log", "rev_alt", "sig_frueher")      # sig_frueher: nach einem zweiten Abschluss ersetzte Unterschriften (Fix P4)
TEXT_MAX = 20000
# Listenfelder, die der Server je Id zusammenführt (P2.2, Festlegung 1 vom 15.12.2026): Regeln und Prüfwert in lib/listen.py
LISTEN_JE_ID = LI.LISTEN_JE_ID


def listen_basis(aend, art, k):
    """Geprüfte Basis des Felds k aus aend["listenBasis"] (Menge der Ids oder dict Id → Prüfwert) – None, wenn das Feld nicht je Id geführt
    wird oder die Angabe fehlt bzw. ungültig ist (dann wie bei alten Geräten: spätere Änderung gewinnt, die andere Fassung ganz als Konflikt)."""
    lb = LI.listenbasis_rein(aend.get("listenBasis"), art)
    return LI.basis_rein(lb[k]) if lb and k in lb else None


def vorgaben_server(d):
    r = d.execute("SELECT d FROM daten WHERE id='vorgaben' AND art='einstellung' AND weg=0").fetchone()
    return _json(r["d"], {}) if r else {}


def offline_tage(ich=None):
    """Sperrfrist in Tagen: so lange nach dem letzten Kontakt mit dem Server arbeitet ein Gerät ohne Verbindung (0 = unbegrenzt).
    Einstellbar unter Einstellungen › Geräte › Vorgaben; sonst der Wert aus einstellungen.json. Ein Gerät kennt die Frist, die ihm der Server genannt hat.
    ich = Konto (21.12.2026): eine Sperrfrist des Kontos bzw. seiner Rolle geht der allgemeinen Vorgabe vor."""
    if not cfg.get("geraet") and ich and ich.get("rolle"):
        k = _json(ich.get("rechte"), {}).get("sperrfrist")
        k = k if _sperr_ok(k) else rollen_vorgabe(ich["rolle"])["sperrfrist"]
        if k is not None:
            return k
    if not cfg.get("geraet"):
        v = vorgaben_server(db()).get("sperrfristTage")
        if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 3650:
            return int(v)
    return int(cfg.get("offline_tage", 14) or 0)


def datei_aad(p):
    """Zusatzdaten für eine Datei auf einem Gerät: ihr Pfad im Datenordner (z. B. dateien/ab/abcd…) – vertauschte Dateien fallen auf."""
    return os.path.relpath(os.path.abspath(p), os.path.abspath(pfad(cfg["daten"]))).replace(os.sep, "/")


def datei_schreiben(ziel, inhalt):
    """Datei ablegen (erst vollständig schreiben, dann umbenennen); auf einem Gerät verschlüsselt."""
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    with open(ziel + ".tmp", "wb") as f:
        f.write(T.enc_bytes(inhalt, datei_aad(ziel)) if cfg.get("geraet") else inhalt)      # an ihren Platz gebunden
    os.replace(ziel + ".tmp", ziel)


def datei_lesen(p):
    with open(p, "rb") as f:
        b = f.read()
    return T.dec_bytes(b, datei_aad(p)) if cfg.get("geraet") else b


def klaerung_sichtbar(ich, V):
    """Klärungsfälle des Kundenimports (1.6.0) nur für Rolle ≥ Projektleiter mit uneingeschränkter Sicht: ein Fall enthält Import-Zeilen beliebiger Kunden
    und seine Entscheidung wirkt auf den ganzen Bestand (Zusammenführen, Ausblenden, Doppelsuche) – mit eingeschränkten Rechten weder sinnvoll noch zulässig."""
    return darf_verw(ich, "import") and V is None      # seit 21.12.2026 eigenes Recht (Auslieferung: ab Projektleiter)


def klaerung_schreibbar(d, ich, V, geraet=None):
    """Klärungsfälle schreiben bzw. löschen nur, wer sie auch lesen darf (klaerung_sichtbar) – und nicht von einem Gerät mit eingeschränktem Umfang
    („zugewiesen“ bzw. „nichts“: Abfrage umfang=zugewiesen beim Senden; auf einem gekoppelten Gerät dessen eigener Umfang)."""
    if not klaerung_sichtbar(ich, V):
        return False
    if geraet and geraet.get("umfang") == "zugewiesen":
        return False
    if cfg.get("geraet") and meta("hub_umfang", "") in ("zugewiesen", "nichts"):
        return False
    return True


def meine_namen(d, ich):
    """Namensschlüssel eines Kontos (Technikerverwaltung, Spec B – wie `meineNamen` in web/js/personen.js): Name und Aliase aller nicht
    zusammengeführten Personen mit diesem Konto, dazu der Kontoname. Damit erkennt „nur zugewiesene Anlagen“ auch alte Schreibweisen nach dem Zusammenführen.
    P1.7 (Entwurf 15.12.2026, P1.4): Der Kontoname zählt nur, wenn kein anderes aktives Konto denselben Schlüssel hat und keine Person mit diesem
    Namen oder Alias einem anderen Konto zugeordnet ist – sonst sähen zwei gleich (oder nur anders) geschriebene Konten gegenseitig ihre Anlagen."""
    k = ST.schluessel(ich["name"])
    out, mehrdeutig = set(), False
    for r in d.execute("SELECT name FROM benutzer WHERE aktiv=1 AND id IS NOT ?", (ich.get("id"),)):
        if ST.schluessel(r["name"]) == k:
            mehrdeutig = True
    for r in d.execute("SELECT d FROM daten WHERE art='person' AND weg=0"):
        p = _json(r["d"], {})
        if not isinstance(p, dict) or p.get("zusammengefuehrt") or not p.get("konto"):
            continue
        al = p.get("aliase") if isinstance(p.get("aliase"), list) else []
        sl = {ST.schluessel(n) for n in [p.get("name")] + al if isinstance(n, str)}
        if p.get("konto") == ich.get("id"):
            out |= sl
        elif k in sl:
            mehrdeutig = True
    if not mehrdeutig:
        out.add(k)
    out.discard("")
    return out


_KATALOG_STATUS = {}


def auftrag_fertig_regel(d):
    """Wie F.auftragFertig (web/js/fach.js): fertig = archiv, letzter Eintrag der Liste „Auftragsstatus“ (Einstellungen › Kataloge › Auswahllisten,
    sonst Vorgabe aus web/katalog.json) oder Status „abgeschlossen“. Liefert eine Funktion auftrag → bool."""
    r = d.execute("SELECT d FROM daten WHERE id='listen' AND art='einstellung' AND weg=0").fetchone()
    l = (_json(r["d"], {}) if r else {}).get("auftragstatus")
    if not isinstance(l, list):
        pf = os.path.join(pfad(cfg["web"]), "katalog.json")
        if pf not in _KATALOG_STATUS:
            try:
                with open(pf, encoding="utf-8") as f:
                    _KATALOG_STATUS[pf] = ((json.load(f).get("listen") or {}).get("auftragstatus") or [])
            except (OSError, ValueError):
                _KATALOG_STATUS[pf] = []
        l = _KATALOG_STATUS[pf]
    letzter = l[-1] if l else None
    def fertig(x):
        return bool(x.get("archiv")) or (letzter is not None and x.get("status") == letzter) or str(x.get("status") or "").lower() == "abgeschlossen"
    fertig.stand = letzter or "abgeschlossen"      # damit wird ein Auftrag fertig (wie F.listen().auftragstatus.at(-1))
    return fertig


# ---------------------------------------------------------------- Zwischenspeicher für sicht()/sicht_filter() (P1.3 vom 15.12.2026)
# sicht() las bei jeder einzelnen Änderung eines Pakets alle Objekte, Aufträge, Termine, … – jetzt einmal je Sichtstand.
# Der Sichtstand (meta.sicht_stand) zählt Auslöser in der Datenbank hoch (sicht_ausloeser): bei jedem Schreiben eines Datensatzes der SICHT_ARTEN,
# der Einstellungen „listen“/„vorgaben“ und bei jeder Änderung an einem Konto (Tabelle benutzer, gleich von welcher Stelle: Benutzer-Endpunkt,
# Registrierung, Kontenabgleich am Gerät, auch an fremden Konten). Auslöser statt Aufrufen an jeder Schreibstelle: keine Stelle kann es vergessen.
# Ein ROLLBACK setzt den Sichtstand zurück; Einträge aus der verworfenen Transaktion trügen dann einen Stand, den das nächste Schreiben wieder erreicht –
# deshalb leert jedes ROLLBACK den Speicher (_Verbindung) und erhöht die Generation (Rechnungen, die davor begannen, landen nicht mehr im Speicher).
SICHT_ARTEN = {"anlage", "objekt", "kunde", "auftrag", "termin", "pruefung", "einsatz", "person"}
SICHT_EINSTELLUNGEN = ("listen", "vorgaben")
SICHT_GROESSE = 64
_sicht_speicher = collections.OrderedDict()
_sicht_sperre = threading.Lock()      # eigene Sperre: sicht() läuft oft unter schreib_sperre (nicht wiedereintrittsfähig)
_sicht_gen = [0]


def sicht_leeren():
    """Zwischenspeicher verwerfen (ROLLBACK, Start)."""
    with _sicht_sperre:
        _sicht_gen[0] += 1
        _sicht_speicher.clear()


def sicht_stand_erhoehen(d):
    """Sichtstand von Hand erhöhen (die Auslöser tun es beim Schreiben selbst)."""
    d.execute("UPDATE meta SET v=CAST(CAST(v AS INTEGER)+1 AS TEXT) WHERE k='sicht_stand'")


def sicht_ausloeser(d):
    """Auslöser, die den Sichtstand erhöhen; bei jedem Start neu angelegt (passen so zu SICHT_ARTEN und neuen Spalten von benutzer).
    Auf einem Gerät liegen sie an g_daten (darunter die Sicht „daten“) – id und art sind dort nicht verschlüsselt."""
    d.execute("INSERT OR IGNORE INTO meta(k,v) VALUES('sicht_stand','0')")
    t = "g_daten" if d.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='g_daten'").fetchone() else "daten"
    hoch = "UPDATE meta SET v=CAST(CAST(v AS INTEGER)+1 AS TEXT) WHERE k='sicht_stand';"
    arten = ",".join("'%s'" % a for a in sorted(SICHT_ARTEN))
    einst = ",".join("'%s'" % a for a in SICHT_EINSTELLUNGEN)
    wann = lambda z: "(%s.art IN (%s) OR (%s.art='einstellung' AND %s.id IN (%s)))" % (z, arten, z, z, einst)
    sp = [r[1] for r in d.execute("PRAGMA table_info(benutzer)")]
    geaendert = " OR ".join("OLD.%s IS NOT NEW.%s" % (n, n) for n in sp)
    for name, sql in (
            ("sicht_daten_i", "AFTER INSERT ON %s WHEN %s" % (t, wann("NEW"))),
            ("sicht_daten_u", "AFTER UPDATE ON %s WHEN %s OR %s" % (t, wann("NEW"), wann("OLD"))),
            ("sicht_daten_d", "AFTER DELETE ON %s WHEN %s" % (t, wann("OLD"))),
            ("sicht_benutzer_i", "AFTER INSERT ON benutzer"),
            ("sicht_benutzer_u", "AFTER UPDATE ON benutzer WHEN %s" % geaendert),
            ("sicht_benutzer_d", "AFTER DELETE ON benutzer")):
        d.execute("DROP TRIGGER IF EXISTS %s" % name)
        d.execute("CREATE TRIGGER %s %s BEGIN %s END" % (name, sql, hoch))
    sicht_leeren()


class _Verbindung(sqlite3.Connection):
    """Datenbankverbindung, die bei ROLLBACK den Sicht-Zwischenspeicher leert (siehe oben) – vorher und nachher: vorher, damit kein Treffer aus der
    verworfenen Transaktion mehr ausgegeben wird, während sie zurückgerollt wird; nachher, damit auch Rechnungen aus dieser Zeit nicht abgelegt werden."""
    def execute(self, sql, *a):
        if type(sql) is str and sql.lstrip()[:8].upper() == "ROLLBACK":
            sicht_leeren()
            try:
                if not self.in_transaction:      # SQLite hat schon selbst zurückgerollt (z. B. Datenträger voll): der eigentliche Fehler soll sichtbar bleiben
                    return None
                return super().execute(sql, *a)
            finally:
                sicht_leeren()
        return super().execute(sql, *a)

    def rollback(self):
        sicht_leeren()
        try:
            return super().rollback()
        finally:
            sicht_leeren()


def _sicht_stand(d):
    r = d.execute("SELECT v FROM meta WHERE k='sicht_stand'").fetchone()
    return r[0] if r else None


def _sicht_merken(schluessel, rechnen):
    """Wert aus dem Speicher oder rechnen und ablegen. schluessel None (kein Sichtstand): immer rechnen."""
    if schluessel is None:
        return rechnen()
    with _sicht_sperre:
        gen = _sicht_gen[0]
        k = (gen,) + schluessel
        if k in _sicht_speicher:
            _sicht_speicher.move_to_end(k)
            return _sicht_speicher[k]
    wert = rechnen()
    with _sicht_sperre:
        if _sicht_gen[0] == gen:        # inzwischen geleert (ROLLBACK): nicht ablegen
            _sicht_speicher[k] = wert
            _sicht_speicher.move_to_end(k)
            while len(_sicht_speicher) > SICHT_GROESSE:
                _sicht_speicher.popitem(last=False)
    return wert


def _hash(x):
    if not isinstance(x, str):
        x = json.dumps(x, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha1(x.encode("utf-8")).hexdigest()


def sicht(d, ich, geraet=None):
    """Sichtbare Anlagen (siehe _sicht_rechnen), aus dem Zwischenspeicher. Liefert eine Kopie."""
    st = _sicht_stand(d)
    g = geraet or {}
    k = None if st is None else ("s", cfg.get("daten"), st, ich.get("id"), ich.get("rolle"), ich.get("name"), _hash(ich.get("rechte")),
                                g.get("umfang"), frozenset(g.get("plus") or ()), datetime.date.today().isoformat())
    V = _sicht_merken(k, lambda: _sicht_rechnen(d, ich, geraet))
    return None if V is None else set(V)


def _sicht_rechnen(d, ich, geraet=None):
    """Sichtbare Anlagen eines Benutzers: None = alle (Administrator, keine Einschränkung), sonst Menge der Anlagen-Kennungen.
    geraet = {"umfang": "zugewiesen", "plus": {Anlagen}}: Auswahl des Geräts beim Abgleich (seit 1.4) – schränkt nur weiter ein, nie mehr als die Rechte erlauben."""
    admin = STUFE[ich["rolle"]] >= 3
    gz = bool(geraet and geraet.get("umfang") == "zugewiesen")
    plus = set((geraet or {}).get("plus") or ())
    if admin and not gz:
        return None
    rc = {} if admin else _json(ich.get("rechte"), {})
    zug = rc.get("zugewiesen")
    if zug is None and not admin and STUFE[ich["rolle"]] <= 1 and vorgaben_server(d).get("umfang") == "zugewiesen":
        zug = True
    listen = {k: set(rc.get(k) or []) for k in ("kunden", "anlagen", "typen", "hersteller")}
    if not zug and not gz and not any(listen.values()):
        return None
    objekte = {r["id"]: {x[0] for x in ST.kunden_des_objekts(_json(r["d"], {}))} for r in d.execute("SELECT id,d FROM daten WHERE art='objekt' AND weg=0")}
    durch_auftrag = set()          # Anlagen eines Auftrags, dessen Kunde in der Liste steht (1.8.0)
    if listen["kunden"]:
        for r in d.execute("SELECT d FROM daten WHERE art='auftrag' AND weg=0"):
            x = _json(r["d"], {})
            if isinstance(x.get("kunde"), str) and x["kunde"] in listen["kunden"]:
                durch_auftrag |= auftrag_anlagen(x)
    namen = meine_namen(d, ich)
    nahe = set()
    if zug or gz:
        tage = int(vorgaben_server(d).get("vorschauTage") or 14)
        von, bis = (datetime.date.today() - datetime.timedelta(days=7)).isoformat(), (datetime.date.today() + datetime.timedelta(days=tage)).isoformat()
        for r in d.execute("SELECT art,anlage,d FROM daten WHERE art IN ('termin','pruefung') AND weg=0 AND anlage IS NOT NULL"):
            x = _json(r["d"], {})
            tech = x.get("techniker")
            techs = tech if isinstance(tech, list) else [tech]
            if any(isinstance(t, str) and ST.schluessel(t) in namen for t in techs) and (x.get("status") == "laufend" or x.get("datum") and str(x["datum"]) <= bis and max(str(x["datum"]), str(x.get("bisDatum") or "")) >= von):   # mehrtägig: bis zum letzten Tag
                nahe |= TE.alle_anlagen(x) if r["art"] == "termin" else {r["anlage"]}
        # offene Aufträge und offene Einsätze mit mir als Techniker (Spec C, Abschluss-Review): ihre Anlagen gehören dazu, unabhängig vom Datum
        mein = lambda t: isinstance(t, str) and ST.schluessel(t) in namen
        fertig = auftrag_fertig_regel(d)
        for r in d.execute("SELECT d FROM daten WHERE art='auftrag' AND weg=0"):
            x = _json(r["d"], {})
            if isinstance(x, dict) and auftrag_namen(x) & namen and not fertig(x):      # auch wer nur einer Anlage des Auftrags zugewiesen ist (29.12.2026)
                nahe |= auftrag_anlagen(x)
        for r in d.execute("SELECT anlage,d FROM daten WHERE art='einsatz' AND weg=0 AND anlage IS NOT NULL"):
            x = _json(r["d"], {})
            if isinstance(x, dict) and x.get("status") == "offen" and mein(x.get("techniker")):
                nahe.add(r["anlage"])
    out = set()
    for r in d.execute("SELECT id,d FROM daten WHERE art='anlage' AND weg=0"):
        a = _json(r["d"], {})
        kunden = objekte.get(a.get("objekt"), set()) | ({a["kunde"]} if isinstance(a.get("kunde"), str) and a["kunde"] else set())   # Objekt-Rolle oder Vertragskunde
        frei = (not listen["kunden"] and not listen["anlagen"]) or bool(kunden & listen["kunden"]) or r["id"] in durch_auftrag or r["id"] in listen["anlagen"]
        if not frei or (listen["typen"] and a.get("typ") not in listen["typen"]) or (listen["hersteller"] and a.get("hersteller") not in listen["hersteller"]):
            continue
        eigen = (isinstance(a.get("techniker"), str) and ST.schluessel(a["techniker"]) in namen) or r["id"] in nahe
        if zug and not eigen:
            continue
        if gz and not eigen and r["id"] not in plus:
            continue
        out.add(r["id"])
    return out


def sicht_filter(d, V, ich=None):
    """Sichtbare Objekte und Kunden (siehe _sicht_filter_rechnen), aus dem Zwischenspeicher. Liefert Kopien."""
    st = _sicht_stand(d)
    k = None if st is None or V is None else ("f", cfg.get("daten"), st, _hash(sorted(V)), _hash(ich.get("rechte")) if ich else None)
    ob, ku = _sicht_merken(k, lambda: _sicht_filter_rechnen(d, V, ich))
    return set(ob), set(ku)


def _sicht_filter_rechnen(d, V, ich=None):
    """Kennungen der sichtbaren Objekte und Kunden zu den sichtbaren Anlagen (1.8.0): Objekte sichtbarer Anlagen und Objekte, die mit einem
    Kunden aus der Kundenliste verbunden sind; Kunden = Vertragskunden sichtbarer Anlagen, Auftragskunden sichtbarer Aufträge, Kunden sichtbarer Objekte."""
    ob, ku = set(), set()
    eigene = set((_json(ich.get("rechte"), {}) or {}).get("kunden") or []) if ich else set()
    for r in d.execute("SELECT id,d FROM daten WHERE art='anlage'"):
        if r["id"] in V:
            a = _json(r["d"], {})
            if a.get("objekt"):
                ob.add(a["objekt"])
            if isinstance(a.get("kunde"), str) and a["kunde"]:
                ku.add(a["kunde"])
    objekte = [(r["id"], ST.kunden_des_objekts(_json(r["d"], {}))) for r in d.execute("SELECT id,d FROM daten WHERE art='objekt'")]
    for oid, kl in objekte:
        if eigene and any(x[0] in eigene for x in kl):
            ob.add(oid)
    for oid, kl in objekte:
        if oid in ob:
            ku |= {x[0] for x in kl}
    for r in d.execute("SELECT d FROM daten WHERE art='auftrag' AND weg=0"):
        x = _json(r["d"], {})
        if isinstance(x.get("kunde"), str) and x["kunde"] and auftrag_anlagen(x) & V:
            ku.add(x["kunde"])
    return ob, ku


def loeschen_zuletzt(aend):
    """Löschungen eines Pakets nach den übrigen Änderungen (stabil): „Verbindungen lösen und löschen“ schickt beides zusammen,
    die Reihenfolge im Paket folgt aber nicht der Reihenfolge der Bedienung (1.8.0)."""
    return [a for a in aend if not (isinstance(a, dict) and a.get("weg"))] + [a for a in aend if isinstance(a, dict) and a.get("weg")]


VO_DATUM = re.compile(r"^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$")
VO_ZEIT = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
VO_VORGANG = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def vo_gueltig(v):
    """Eintrag „Zeit vor Ort“ (vo_<id>, Spec C): Datum JJJJ-MM-TT, Beginn HH:MM, Ende HH:MM oder leer (läuft), Techniker höchstens 80 Zeichen,
    optional vorgang = Kennung der Phase (1.0b).
    Gelöschter Eintrag (P1.9, „Eintrag löschen“): weg = true (nur genau true); dann sind Datum und Beginn nicht nötig, vorhandene Felder werden geprüft."""
    if not isinstance(v, dict) or set(v) - {"datum", "von", "bis", "techniker", "weg", "vorgang"}:
        return False
    if "vorgang" in v and not (isinstance(v["vorgang"], str) and VO_VORGANG.match(v["vorgang"])):   # Phase am Auftrag (Lastenheft 16.12.2026, 1.0b)
        return False
    weg = "weg" in v
    if weg and v["weg"] is not True:
        return False
    return ((weg and "datum" not in v or isinstance(v.get("datum"), str) and bool(VO_DATUM.match(v["datum"])))
            and (weg and "von" not in v or isinstance(v.get("von"), str) and bool(VO_ZEIT.match(v["von"])))
            and isinstance(v.get("bis", ""), str) and (v.get("bis", "") == "" or bool(VO_ZEIT.match(v["bis"])))
            and isinstance(v.get("techniker", ""), str) and len(v.get("techniker", "")) <= 80)


# ---------------------------------------------------------------- Lastenheft 16.12.2026 (2.6 E): Siegel, zweistufige Unterschrift, Dokument-Rechte
DOK_INHALT = ("titel", "kopf", "bloecke")
# DOK_RECHTE und DOK_RECHT_NAMEN stehen bei den Vorgaben je Rolle (ROLLEN_VORGABE)


def _js_zahl(v):
    """Zahl wie JSON.stringify in JavaScript (1.0 → „1“, 1e-07 → „1e-7“)"""
    if isinstance(v, int):
        return str(v)
    if v != v or v in (float("inf"), float("-inf")):
        return "null"
    if v.is_integer() and abs(v) < 1e21:
        return str(int(v))
    r = repr(v)
    return re.sub(r"e([+-])0*(\d)", r"e\1\2", r)


def js_stabil(v):
    """wie stabil() in web/js/signatur.js: JSON mit sortierten Schlüsseln, ohne Leerzeichen"""
    if isinstance(v, list):
        return "[" + ",".join(js_stabil(x) for x in v) + "]"
    if isinstance(v, dict) and v:
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + js_stabil(v[k]) for k in sorted(v)) + "}"
    if isinstance(v, dict):
        return "{}"
    if isinstance(v, bool) or v is None:
        return json.dumps(v)
    if isinstance(v, (int, float)):
        return _js_zahl(v)
    return json.dumps(v, ensure_ascii=False)


def dok_inhalt(dd):
    return {"titel": dd.get("titel") if dd.get("titel") is not None else "", "kopf": dd.get("kopf"), "bloecke": dd.get("bloecke") if dd.get("bloecke") is not None else []}


def dok_hash(inhalt):
    """wie dokHash() in signatur.js"""
    return hashlib.sha256(js_stabil(inhalt).encode("utf-8")).hexdigest()


def _runden(striche):
    import math
    return [[[math.floor(float(p[0]) * 1e4 + 0.5) / 1e4, math.floor(float(p[1]) * 1e4 + 0.5) / 1e4] for p in (st or [])] for st in (striche or [])]


def signatur_gueltig(sig, dok):
    """wie signaturPruefen() in signatur.js: Unterschrift (Striche, Zeit, Gerät) an dok (hier: Hash des Siegels) gebunden"""
    try:
        if not isinstance(sig, dict) or not sig.get("striche") or not isinstance(sig.get("ts"), str) or not isinstance(sig.get("geraet"), str):
            return False
        return sig.get("h") == hashlib.sha256((js_stabil(_runden(sig["striche"])) + "|" + str(dok) + "|" + sig["ts"] + "|" + sig["geraet"]).encode("utf-8")).hexdigest()
    except (TypeError, ValueError, IndexError):
        return False


def darf_dok(ich, recht, dok=None):
    """Dokument-Recht: Administrator immer; Einzelrechte (rechte.dok = Liste) gelten genau so; sonst Vorgabe der Rolle (rollen_vorgabe).
    „Siegel aufheben“ hat außerdem der Ersteller des Dokuments."""
    if STUFE[ich["rolle"]] >= 3:
        return True
    if recht == "dok_siegel" and isinstance(dok, dict) and dok.get("ersteller") and dok.get("ersteller") == ich.get("name"):
        return True
    rc = _json(ich.get("rechte"), {})
    if isinstance(rc.get("dok"), list):
        return recht in rc["dok"]
    return recht in rollen_vorgabe(ich["rolle"])["dok"]      # Vorgabe der Rolle (seit 21.12.2026 einstellbar, Auslieferung = Mindeststufe)


def dok_pruefen(alt, felder, ich):
    """Versiegelten Inhalt ändern oder Siegel aufheben nur mit „Siegel aufheben“ (403); Siegel muss zum Inhalt passen,
    Unterschriften us_<rolle> zum Siegel (400)."""
    s_alt = alt.get("siegel") if isinstance(alt.get("siegel"), dict) and alt["siegel"].get("h") else None
    if s_alt:
        aendert = any(k in felder and felder[k] != alt.get(k) for k in DOK_INHALT) or ("siegel" in felder and felder["siegel"] != alt.get("siegel"))
        if aendert and not darf_dok(ich, "dok_siegel", alt):
            raise Fehler(403, "Das Dokument ist fertiggestellt (versiegelt). Ändern oder eine Revision anlegen dürfen nur Projektleiter, Administratoren und der Ersteller.")
    neu = {**alt, **felder}
    s_neu = neu.get("siegel") if isinstance(neu.get("siegel"), dict) and neu["siegel"].get("h") else None
    if "siegel" in felder and s_neu and dok_hash(dok_inhalt(neu)) != s_neu["h"]:
        raise Fehler(400, "Das Siegel passt nicht zum Inhalt des Dokuments.")
    if s_neu and any(k in felder for k in DOK_INHALT) and dok_hash(dok_inhalt(neu)) != s_neu["h"]:
        raise Fehler(400, "Das Dokument ist versiegelt; der Inhalt passt nicht mehr zum Siegel. Bitte zuerst das Siegel aufheben oder eine Revision anlegen.")
    for k, v in felder.items():
        if k.startswith("us_") and v and not (isinstance(v, dict) and v.get("weg")):
            if not s_neu or not signatur_gueltig(v, s_neu["h"]):
                raise Fehler(400, "Die Unterschrift „%s“ passt nicht zum Stand des Dokuments (inzwischen geändert). Bitte neu unterschreiben." % k[3:])


TECHNIKER_VORSILBEN_AUFTRAG = ("vo_", "be_", "no_")      # dw_<id> (gelöschtes Protokoll) setzt nur der Server
TECHNIKER_FELDER_AUFTRAG = ("pausiert", "gemeldet", "dokuRev")


def nur_technikerfelder(art, row, felder, weg):
    """Änderung am bestehenden Auftrag, die nur Felder setzt, die jeder Techniker schreiben darf (Auftrag als Kette, Stufe 1, Entwurf 18.12.2026):
    Zeiten vor Ort (vo_<id>) und „pausiert“ – Starten, Pausieren, Fortsetzen (Spec C) –, Berichtseinträge (be_<id>), Notizen (no_<id>),
    „fertig gemeldet“ (gemeldet) und die bestätigte Revisionsprüfung der Dokumentation (dokuRev).
    Das darf jedes Konto ab Stufe 1, das den Auftrag sieht – ohne Tätigkeit „Aufträge“ und auch, wenn weitere Anlagen des Auftrags nicht freigegeben sind.
    Nicht für gelöschte Aufträge: sonst entfielen Sicht- und Tätigkeitsprüfung, und die Änderung holte den Auftrag zurück (weg = 0)."""
    return (art == "auftrag" and bool(row) and not row["weg"] and not weg and bool(felder)
            and all(k.startswith(TECHNIKER_VORSILBEN_AUFTRAG) or k in TECHNIKER_FELDER_AUFTRAG for k in felder))


def vermerk_gueltig(v, wahl=None):
    """Vermerk am Auftrag (gemeldet, zurueck, dokuRev): None oder {zeit, von, hinweis} – Zeit und Name als kurzer Text, Hinweis höchstens 2000 Zeichen;
    wahl = erlaubte Werte des Felds „wahl“ (dokuRev)."""
    if v is None:
        return True
    if not isinstance(v, dict) or not isinstance(v.get("zeit"), str) or not 10 <= len(v["zeit"]) <= 40:
        return False
    if not isinstance(v.get("von", ""), str) or len(v.get("von", "")) > 80 or not isinstance(v.get("hinweis", ""), str) or len(v.get("hinweis", "")) > 2000:
        return False
    return wahl is None or v.get("wahl") in wahl


def schritt_gueltig(v):
    """Schritt eines Auftrags (sch_<id>): None oder {art, pos, vorgang?, weg?} – Art als kurzer Text, Position als Zahl, Vorgang als Kennung."""
    if v is None:
        return True
    if not isinstance(v, dict) or not isinstance(v.get("art"), str) or not 1 <= len(v["art"]) <= 30:
        return False
    if isinstance(v.get("pos"), bool) or not isinstance(v.get("pos"), (int, float)):
        return False
    if v.get("vorgang") not in (None, "") and not (isinstance(v["vorgang"], str) and ID_OK.match(v["vorgang"])):
        return False
    return v.get("weg") in (None, True, False)


MAX_TECHNIKER = 30


def namensliste_ok(v):
    return isinstance(v, list) and len(v) <= MAX_TECHNIKER and all(isinstance(x, str) and len(x) <= 200 for x in v)


def anlage_feldname(aid):
    """Feld der Zuweisung einer Anlage am Auftrag – wie feldname in web/js/zuweisung.js."""
    return "at_" + re.sub(r"[^A-Za-z0-9_]", "_", str(aid))[:37]


def zuweisung_gueltig(k, v):
    """at_<Anlage> = None oder {anlage, techniker: [Namen], haupt} – der Feldname gehört zur Anlage (ein Feld je Anlage: kein Konflikt zwischen zwei Geräten)."""
    if v is None:
        return True
    return (isinstance(v, dict) and not set(v) - {"anlage", "techniker", "haupt"} and isinstance(v.get("anlage"), str) and bool(ID_OK.match(v["anlage"]))
            and anlage_feldname(v["anlage"]) == k and namensliste_ok(v.get("techniker", [])) and isinstance(v.get("haupt", ""), str) and len(v.get("haupt", "")) <= 200)


def stamm_pruefen(art, felder, alt=None):
    """Kundenverweise (1.8.0): anlage.kunde/auftrag.kunde leer oder gültige Kennung; kr_<kunde> = None oder {kunde, rolle, protokolle},
    Feldname passend zur Kennung. Sonst 400 – ein falscher Typ legte sonst die Sichtberechnung aller beschränkten Benutzer lahm.
    alt = gespeicherte Felder des Datensatzes: Grenzen, die ältere Daten überschreiten dürfen (Kürzel der Person), gelten nur bei Änderung."""
    ok_id = lambda v: isinstance(v, str) and bool(ID_OK.match(v))
    if art in ("anlage", "auftrag") and "kunde" in felder and felder["kunde"] not in (None, "") and not ok_id(felder["kunde"]):
        raise Fehler(400, "Ungültiger Kunde.")
    if art == "einstellung":   # Darstellung je Konto (22.12.2026): b_<Konto> = {modus, farbe, form, aufbau}, sonst nichts
        for k, v in felder.items():
            if k.startswith("b_") and v is not None and not (isinstance(v, dict) and set(v) <= {"modus", "farbe", "form", "aufbau"} and all(isinstance(x, str) and re.match(r"^[a-z]{0,20}$", x) for x in v.values())) \
                    and not (isinstance(v, dict) and set(v) <= {"tage", "laufend"} and GS.tage_ok(v.get("tage")) and isinstance(v.get("laufend", True), bool)):      # Speicher auf den Geräten (30.12.2026)
                raise Fehler(400, "Ungültige Darstellung.")
    if art == "person":   # Technikerverwaltung (B3): Name, Schreibweisen, Konto, Zusammenführung
        al = felder.get("aliase")
        if "aliase" in felder and al is not None and (not isinstance(al, list) or len(al) > 50 or any(not isinstance(x, str) or len(x) > 80 for x in al)):
            raise Fehler(400, "Ungültige Schreibweisen der Person.")
        if "name" in felder and (not isinstance(felder["name"], str) or len(felder["name"]) > 80):
            raise Fehler(400, "Ungültiger Name der Person.")
        for k in ("konto", "zusammengefuehrt"):
            if k in felder and felder[k] not in (None, "") and not ok_id(felder[k]):
                raise Fehler(400, "Ungültiger Verweis der Person.")
        if "kuerzel" in felder and felder["kuerzel"] is not None and felder["kuerzel"] != (alt or {}).get("kuerzel") and (not isinstance(felder["kuerzel"], str) or len(felder["kuerzel"]) > 20):
            raise Fehler(400, "Ungültiges Kürzel der Person (höchstens 20 Zeichen).")
        if "aktiv" in felder and felder["aktiv"] is not None and not isinstance(felder["aktiv"], bool):
            raise Fehler(400, "Ungültiger Wert „aktiv“.")
    if art in ("auftrag", "pruefung", "einsatz"):   # Zeiten vor Ort (Spec C): vo_<id> = {datum, von, bis, techniker}, pausiert = bool
        for k, v in felder.items():
            if k.startswith("vo_") and v is not None and not vo_gueltig(v):
                raise Fehler(400, "Ungültige Zeit vor Ort (Datum JJJJ-MM-TT, Beginn und Ende HH:MM, Techniker).")
        if "pausiert" in felder and felder["pausiert"] is not None and not isinstance(felder["pausiert"], bool):
            raise Fehler(400, "Ungültiger Wert „pausiert“.")
    if art == "auftrag":   # Auftrag als Kette (Stufe 1): Schritte und Vermerke
        for k, v in felder.items():
            if k.startswith("sch_") and not schritt_gueltig(v):
                raise Fehler(400, "Ungültiger Schritt (Art, Position, Vorgang).")
            if k.startswith("at_") and not zuweisung_gueltig(k, v):
                raise Fehler(400, "Ungültige Zuweisung der Techniker einer Anlage.")
    if art == "termin":
        for k, v in felder.items():
            if (k.startswith("vk_") or k == "anlagen") and not TE.gueltig(k, v):
                raise Fehler(400, "Ungültige Arbeit am Termin.")
    if art in ("auftrag", "termin", "terminserie"):
        t = felder.get("techniker")      # mehrere Techniker (29.12.2026, am Termin 30.12.2026): Text oder Liste von Namen
        if isinstance(t, (dict, bool)) or (isinstance(t, list) and not namensliste_ok(t)):
            raise Fehler(400, "Ungültige Technikerliste (höchstens %d Namen)." % MAX_TECHNIKER)
    if art == "auftrag":
        if felder.get("hauptzustaendig") is not None and (not isinstance(felder["hauptzustaendig"], str) or len(felder["hauptzustaendig"]) > 200):
            raise Fehler(400, "Ungültiger Hauptzuständiger.")
        for k in ("gemeldet", "zurueck"):
            if k in felder and not vermerk_gueltig(felder[k]):
                raise Fehler(400, "Ungültiger Vermerk „%s“ (Zeit, Name, Hinweis höchstens 2000 Zeichen)." % k)
        if "dokuRev" in felder and not vermerk_gueltig(felder["dokuRev"], ("bleibt", "neu")):
            raise Fehler(400, "Ungültige Angabe zur Revision der Dokumentation.")
    if art == "objekt":
        if "kunde" in felder and felder["kunde"] not in (None, "") and not ok_id(felder["kunde"]):
            raise Fehler(400, "Ungültiger Kunde.")
        for k, v in felder.items():
            if not k.startswith("kr_") or v is None:
                continue
            if not isinstance(v, dict) or not ok_id(v.get("kunde")) or ST.feldname(v["kunde"]) != k or not isinstance(v.get("rolle", ""), str) \
                    or len(v.get("rolle", "")) > 60 or not isinstance(v.get("protokolle", False), bool) or set(v) - {"kunde", "rolle", "protokolle"}:
                raise Fehler(400, "Ungültige Verbindung zwischen Kunde und Objekt.")


TEXT_ARTEN = ("mangel", "auftrag", "notiz", "termin", "aufgabe", "terminserie")


def felder_trennen(art, felder, alt=None):
    """Feldprüfung je Feld (stamm_pruefen, Textlänge) → (gültige Felder, abgelehnt = [(feld, wert, fehlertext)]).
    Ein ungültiges Feld verwirft nur sich selbst; sind alle gesendeten Felder ungültig, wie bisher 400 (dann bliebe nichts zu übernehmen)."""
    ok, ab = {}, []
    for k, v in felder.items():
        try:
            stamm_pruefen(art, {k: v}, alt)
            if isinstance(v, str) and len(v) > TEXT_MAX and k != "protokoll" and art in TEXT_ARTEN:
                raise Fehler(400, "Der Text im Feld „%s“ ist zu lang (höchstens %d Zeichen)." % (k, TEXT_MAX))
        except Fehler as e:
            ab.append((k, v, e.text))
            continue
        ok[k] = v
    if ab and not ok:
        raise Fehler(400, ab[0][2])
    return ok, ab


def nicht_ausgeben(r):
    """Notizen „nur für mich“ (Art eigennotiz) gab es nur in Testständen vom 29.12.2026, veröffentlicht nie: seitdem sind Notizen „Intern“ und stehen am Auftrag.
    Vorhandene wurden privat geschrieben. Sie bleiben in der Datenbank, gehen aber an niemanden mehr."""
    return r["art"] == "eigennotiz"


def abgelehnt_ablegen(d, rid, art, abgelehnt, dd, wer, erg):
    """Abgelehnte Felder einer sonst übernommenen Änderung unter Einstellungen › Abgleich › Konflikte aufheben (verworfen = Wert des Geräts,
    behalten = Stand des Servers) und im Ergebnis nennen („abgelehnt“: [{feld, fehler}]), damit das Gerät es meldet. Erst nach dem
    Schreiben: wird die Änderung vorher noch abgelehnt, entsteht kein Konflikt zu einer Änderung, die es nicht gibt."""
    for k, v, _t in abgelehnt:
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (rid, art, k, json.dumps(v, ensure_ascii=False)[:200000], json.dumps(dd.get(k), ensure_ascii=False)[:200000], wer, jetzt()))
    if abgelehnt:
        erg["abgelehnt"] = [{"feld": k, "fehler": t} for k, _v, t in abgelehnt]
    return erg


def aufgabe_pruefen(d, a):
    """Aufgabe (1.9.0, B4): Auftrag Pflicht; eine Phase (vorgang) muss ein Einsatz oder eine Prüfung desselben Auftrags sein."""
    if not isinstance(a.get("auftrag"), str) or not ID_OK.match(a["auftrag"]):
        raise Fehler(400, "Aufgabe ohne gültigen Auftrag.")
    v = a.get("vorgang")
    if v:
        r = d.execute("SELECT art,d FROM daten WHERE id=? AND weg=0", (v,)).fetchone() if isinstance(v, str) else None
        if not r or r["art"] not in ("einsatz", "pruefung") or _json(r["d"], {}).get("auftrag") != a["auftrag"]:
            raise Fehler(400, "Die Phase gehört nicht zu diesem Auftrag.")


def aufgabe_anlage(d, a):
    """Anlage einer Aufgabe (Nacharbeit 1.9.0): immer die ihrer Phase; ohne Phase und ohne eigene Anlage die des Auftrags – damit gilt die Sichtbarkeit der Anlage."""
    for rid in ((a.get("vorgang"),) if a.get("vorgang") else (None,) if a.get("anlage") else (a.get("auftrag"),)):
        if isinstance(rid, str) and rid:
            r = d.execute("SELECT d FROM daten WHERE id=? AND weg=0", (rid,)).fetchone()
            x = _json(r["d"], {}) if r else {}
            an = x.get("anlage") or next((y for y in (x.get("anlagen") or []) if isinstance(y, str)), None)
            if isinstance(an, str) and an:
                return an
    return None


def kunde_verweise(d, kid):
    """(Objekte mit Verbindung, Anlagen mit Vertrag, Aufträge) eines Kunden (1.8.0)."""
    n_o = sum(1 for r in d.execute("SELECT d FROM daten WHERE art='objekt' AND weg=0") if any(x[0] == kid for x in ST.kunden_des_objekts(_json(r["d"], {}))))
    n_a = sum(1 for r in d.execute("SELECT d FROM daten WHERE art='anlage' AND weg=0") if _json(r["d"], {}).get("kunde") == kid)
    n_au = sum(1 for r in d.execute("SELECT d FROM daten WHERE art='auftrag' AND weg=0") if _json(r["d"], {}).get("kunde") == kid)
    return n_o, n_a, n_au


def _abmelden_ok(m):
    return isinstance(m, int) and not isinstance(m, bool) and m in ABMELDEN_MIN


def abmelden_min(ich):
    """Vorgabe „Automatisch abmelden“ in Minuten für ein Konto: eigener Wert (rechte.abmelden, auch 0 = „ohne Vorgabe“), sonst der Wert der Rolle; 0 = keine.
    Dieselbe Regel wie abmeldenVorgabe in web/js/rollenrechte.js."""
    k = _json(ich["rechte"], {}).get("abmelden")
    return k if _abmelden_ok(k) else rollen_vorgabe(ich["rolle"])["abmelden"]


def abmelden_text(m):
    """„15 Minuten“, „1 Stunde“, „2 Stunden“ – wie abmeldenText in web/js/rollenrechte.js"""
    return "%d Minuten" % m if m < 60 else ("1 Stunde" if m == 60 else "%d Stunden" % (m // 60))


def taetig_ergaenzen(tl):
    """Listen von vor dem 23.12.2026 kennen Störung, Meldertausch und Anlagenänderung nicht: sie folgen den Tätigkeiten, unter denen sie bis dahin
    liefen („einsaetze“: Rechte aus Version 1.3). Wie taetigErgaenzen in web/js/rollenrechte.js."""
    out = list(tl)
    for t, aus in (("stoerung", ("instandsetzung", "einsaetze")), ("meldertausch", ("wartung", "inbetriebnahme", "instandsetzung", "einsaetze")), ("aenderung", ("wartung",))):
        if t not in out and any(x in tl for x in aus):
            out.append(t)
    return out


TAETIG_V = 4      # Stand der Listen mit Startrechten: 4 = kennt „Aufschaltung“ (29.12.2026); Rolle: Feld tv, Konto: taetigV


def mit_aufschaltung(tl, v=None):
    """Listen vor Stand 4 kennen die Aufschaltung nicht: sie folgt der Sachverständigenabnahme. Wie mitAufschaltung in web/js/rollenrechte.js."""
    if (isinstance(v, int) and v >= TAETIG_V) or "abnahme" not in tl or "aufschaltung" in tl:
        return tl
    return list(tl) + ["aufschaltung"]


def rollen_vorgabe(rolle):
    """Vorgabe der Rolle {taetig, selbst, stamm, dok, abmelden}: eingestellt (Einstellung „rollenrechte“), sonst ROLLEN_VORGABE (abmelden: 0 = keine Vorgabe)."""
    adm = STUFE.get(rolle, 0) >= 3
    v = ROLLEN_VORGABE.get(rolle) or {"taetig": [], "selbst": [], "stamm": [], "dok": list(DOK_RECHTE) if adm else [], "verw": list(VERW_RECHTE) if adm else [],
                                      "termine": "alle" if adm else "keine", "abschluss": "selbst" if adm else "anfrage"}
    out = {"taetig": list(v["taetig"]), "selbst": list(v["selbst"]), "stamm": list(v["stamm"]), "dok": list(v["dok"]), "abmelden": 0, "verw": list(v["verw"]), "sperrfrist": None,
           "termine": v["termine"], "fotofrist": FOTOFRIST_VORGABE, "anhaenge": "", "abschluss": v["abschluss"]}
    r = db().execute("SELECT d FROM daten WHERE id='rollenrechte' AND art='einstellung' AND weg=0").fetchone()
    e = _json(r["d"], {}).get(rolle) if r else None
    if isinstance(e, dict):
        if isinstance(e.get("taetig"), list):
            out["taetig"] = [t for t in mit_aufschaltung(e["taetig"] if isinstance(e.get("selbst"), list) else taetig_ergaenzen(e["taetig"]), e.get("tv")) if t in TAETIGKEITEN]
        out["selbst"] = [t for t in (mit_aufschaltung(e["selbst"], e.get("tv")) if isinstance(e.get("selbst"), list) else out["selbst"]) if t in VORGAENGE and t in out["taetig"]]
        if isinstance(e.get("stamm"), list):
            out["stamm"] = [t for t in e["stamm"] if t in STAMM_RECHTE or t in STAMM_ZUSATZ]
        if isinstance(e.get("dok"), list):
            out["dok"] = [t for t in e["dok"] if t in DOK_RECHTE]
        if _abmelden_ok(e.get("abmelden")):
            out["abmelden"] = e["abmelden"]
        if isinstance(e.get("verw"), list):
            out["verw"] = [t for t in e["verw"] if t in VERW_RECHTE]
        if _sperr_ok(e.get("sperrfrist")):
            out["sperrfrist"] = e["sperrfrist"]
        if e.get("termine") in TERMINE:
            out["termine"] = e["termine"]
        if _foto_ok(e.get("fotofrist")):
            out["fotofrist"] = e["fotofrist"]
        if e.get("anhaenge") in ANHAENGE:
            out["anhaenge"] = e["anhaenge"]
        if STUFE.get(rolle, 0) < 2 and e.get("abschluss") in ABSCHLUSS:
            out["abschluss"] = e["abschluss"]
    return out


def _foto_ok(h):
    return isinstance(h, int) and not isinstance(h, bool) and h in FOTOFRIST_STD


def fotofrist_text(h):
    return "nie" if not h else "%d Stunde%s" % (h, "" if h == 1 else "n") if h < 24 else "1 Tag" if h == 24 else "%d Tage" % (h // 24)


def termine_recht(ich):
    """Termine planen: "alle" | "eigene" | "keine" – Administrator alle, Benutzer keine; sonst Konto (rechte.termine) vor Rolle. Wie termineRecht in web/js/rollenrechte.js."""
    st = STUFE.get(ich["rolle"], 0)
    if st >= 3:
        return "alle"
    if st < 1:
        return "keine"
    k = _json(ich.get("rechte"), {}).get("termine")
    return k if k in TERMINE else rollen_vorgabe(ich["rolle"])["termine"]


def abschluss_recht(ich):
    """Inbetriebnahme abschließen: "selbst" | "anfrage" – ab Projektleiter immer selbst; sonst Konto (rechte.abschluss) vor Rolle. Wie abschlussRecht in web/js/rollenrechte.js."""
    if STUFE.get(ich["rolle"], 0) >= 2:
        return "selbst"
    k = _json(ich.get("rechte"), {}).get("abschluss")
    return k if k in ABSCHLUSS else rollen_vorgabe(ich["rolle"])["abschluss"]


def fotofrist(ich):
    """Stunden, in denen ein Konto eigene Fotos und Dateien selbst löschen darf (Konto vor Rolle, 0 = nie)."""
    k = _json(ich.get("rechte"), {}).get("fotofrist")
    return k if _foto_ok(k) else rollen_vorgabe(ich["rolle"])["fotofrist"]


def anhaenge_recht(ich, dok=False):
    """Im laufenden Auftrag löschen: "alle" | "eigene" | "keine" – Konto vor Rolle, ohne Wert alle mit dem Recht „dateien“, bei Dokumenten auch mit „Dokumente löschen“. Wie anhaengeRecht in web/js/rollenrechte.js."""
    st = STUFE.get(ich["rolle"], 0)
    if st >= 3 or st < 1:
        return "alle" if st >= 3 else "keine"
    k = _json(ich.get("rechte"), {}).get("anhaenge")
    return k if k in ANHAENGE else rollen_vorgabe(ich["rolle"])["anhaenge"] or ("alle" if darf_verw(ich, "dateien") or (dok and darf_dok(ich, "dok_loeschen")) else "eigene")


def _namen(v):
    """Namensschlüssel eines Felds (Text mit Kommas oder Liste) – wie namenVon in web/js/rollenrechte.js."""
    out = set()
    for x in (v if isinstance(v, list) else [v]):
        for t in str(x if x is not None else "").split(","):
            k = ST.schluessel(t.strip())
            if k:
                out.add(k)
    return out


HAUPT_VERTRETUNG = False      # True: Projektleiter und Administrator kennzeichnen auch dann, wenn ein anderer hauptzuständig ist (wie in web/js/zuweisung.js)


def anlage_zuweisung(au, aid):
    """Zuweisung einer Anlage im Auftrag (at_<Anlage>) oder {}."""
    z = au.get(anlage_feldname(aid)) if aid else None
    return z if isinstance(z, dict) and z.get("anlage") == aid else {}


def auftrag_namen(au):
    """Namensschlüssel aller zugewiesenen Techniker: Auftrag, Hauptzuständige und seine Anlagen – wie alle in web/js/zuweisung.js."""
    out = _namen(au.get("techniker")) | _namen(au.get("hauptzustaendig"))
    for a in auftrag_anlagen(au):
        z = anlage_zuweisung(au, a)
        out |= _namen(z.get("techniker")) | _namen(z.get("haupt"))
    return out


def haupt_namen(au, b):
    """Namensschlüssel der Hauptzuständigen einer Buchung: der ihrer Anlage und der des ganzen Auftrags; leer = keiner bestimmt – wie hauptFuer in web/js/zuweisung.js."""
    return _namen(au.get("hauptzustaendig")) | (set() if b.get("ohneAnlage") else _namen(anlage_zuweisung(au, b.get("anlage")).get("haupt")))


def verbuchen_pruefen(d, ich, alt, felder, weg):
    """Hauptzuständiger (29.12.2026): Gibt es für die Anlage der Buchung oder den ganzen Auftrag einen, kennzeichnet nur er Stunden und Material als
    verbucht (nachweis = nachgewiesen) und ändert oder löscht verbuchte Zeilen. Frei bleiben Umhängen (Auftrag, Schritt, Lieferschein) und das
    Zusammenführen von Technikernamen (Recht „personen“). alt = gespeicherte Buchung oder None."""
    war = bool(alt) and alt.get("nachweis") == "nachgewiesen"
    neu = {**(alt or {}), **felder}
    if war:
        anders = {k for k, v in felder.items() if v != alt.get(k)} - {"auftrag", "vorgang", "lieferschein"}
        if not weg and (not anders or (anders == {"techniker"} and darf_verw(ich, "personen"))):
            return
    elif weg or neu.get("nachweis") != "nachgewiesen":
        return
    if HAUPT_VERTRETUNG and STUFE.get(ich["rolle"], 0) >= 2:
        return
    meine = None
    for b in ([alt] if war else [alt, neu] if alt else [neu]):
        r = d.execute("SELECT d FROM daten WHERE id=? AND art='auftrag' AND weg=0", (b.get("auftrag"),)).fetchone() if isinstance(b.get("auftrag"), str) else None
        haupt = haupt_namen(_json(r["d"], {}), b) if r else set()
        if haupt:
            meine = meine_namen(d, ich) if meine is None else meine
            if not haupt & meine:
                raise Fehler(403, "Als verbucht (nachgewiesen) kennzeichnet und ändert diese Zeile nur der Hauptzuständige.", {"ablegen": True} if alt and felder and not weg else None)


def auftrag_zustaendig(d, ich, aid, nur_vorgaenge=False, ausser=None):
    """Zuständig für den Auftrag (21.12.2026): als Projektleiter oder Techniker des Auftrags eingetragen, einer seiner Anlagen zugewiesen oder Techniker einer seiner Phasen
    (Einsätze und Prüfungen mit auftrag = aid, ohne die Kennung ausser); nur_vorgaenge: die Eintragung am Auftrag selbst zählt nicht. Wie zustaendig in web/js/rollenrechte.js."""
    if not aid or not isinstance(aid, str):
        return False
    r = d.execute("SELECT d FROM daten WHERE id=? AND art='auftrag' AND weg=0", (aid,)).fetchone()
    if not r:
        return False
    meine = meine_namen(d, ich)
    au = _json(r["d"], {})
    if not nur_vorgaenge and (_namen(au.get("projektleiter")) | auftrag_namen(au)) & meine:
        return True
    for p in d.execute("SELECT id,d FROM daten WHERE art IN ('einsatz','pruefung') AND weg=0 AND d LIKE ?", ("%" + aid + "%",)):
        pd = _json(p["d"], {})
        if p["id"] != ausser and pd.get("auftrag") == aid and _namen(pd.get("techniker")) & meine:
            return True
    return False


# ---------------------------------------------------------------- Löschen im laufenden Auftrag, Papierkorb (30.12.2026, Regeln in lib/loeschen.py)
ZU_TEXT = "Der Auftrag ist abgeschlossen. Anhänge, Dokumente und Aufgaben lassen sich nicht mehr löschen."
LOE_SAETZE = ("dokument", "aufgabe")      # Datensätze mit den Löschregeln des laufenden Auftrags; Dateien stehen in einer eigenen Tabelle


def _satz(d, rid):
    """Datensatz als dict mit id; Gelöschtes nur bei Dokumenten (ihre PDF liegt mit im Papierkorb)."""
    r = d.execute("SELECT id,art,d,weg FROM daten WHERE id=?", (rid,)).fetchone() if rid and isinstance(rid, str) else None
    return dict(_json(r["d"], {}), id=r["id"], art_=r["art"]) if r and (not r["weg"] or r["art"] == "dokument") else None


def _phasen(d, aid):
    return [p for p in (_json(r["d"], {}) for r in d.execute("SELECT d FROM daten WHERE art IN ('einsatz','pruefung') AND weg=0")) if p.get("auftrag") == aid]


def loesch_stand(d, x):
    """→ (stand, (auftrag, vorgang)) einer Datei bzw. eines Datensatzes."""
    ort = LOE.ort_von(x, lambda i: _satz(d, i))
    return LOE.stand(ort, auftrag_fertig_regel(d), lambda i: _phasen(d, i)), ort


def dateien_der_anlage(d, V, anlage):
    """Dateien einer Anlage, neueste zuerst, dazu „ganzer Auftrag“ von Aufträgen, die auch diese Anlage umfassen (31.12.2026)
    → [(Zeile, Herkunft)]. Herkunft = {auftrag, nummer, vorgang, stand}: Die Anlage zeigt Dateien eines Auftrags erst, wenn er abgeschlossen ist (stand „zu“).
    Gerechnet wird je Bezug einmal; V = sichtbare Anlagen oder None."""
    saetze, phasen, je_bezug, fertig = {}, {}, {}, auftrag_fertig_regel(d)

    def hol(i):
        if i not in saetze:
            saetze[i] = _satz(d, i)
        return saetze[i]

    def alle_phasen(i):
        if i not in phasen:
            phasen[i] = _phasen(d, i)
        return phasen[i]

    def herkunft(r):
        b = r["bezug"] or ""
        if b not in je_bezug:
            ort = LOE.ort_von({"bezug": b}, hol) if b else (None, None)
            au, v = ort
            je_bezug[b] = au, {"auftrag": (au or {}).get("id") or "", "nummer": str((au or {}).get("nummer") or ""), "vorgang": (v or {}).get("id") or "",
                               "stand": LOE.stand(ort, fertig, alle_phasen)}
        return je_bezug[b]
    L = [(r, herkunft(r)[1]) for r in d.execute("SELECT * FROM dateien WHERE anlage=? AND weg=0 ORDER BY zeit DESC LIMIT 2000", (anlage,))]
    if anlage:
        for r in d.execute("SELECT * FROM dateien WHERE anlage<>? AND weg=0 AND meta LIKE '%\"ganzerAuftrag\": true%' ORDER BY zeit DESC LIMIT 2000", (anlage,)):
            au, h = herkunft(r)
            if au and anlage in (au.get("anlagen") or [au.get("anlage")]) and (V is None or r["anlage"] in V):
                L.append((r, h))
    return L


def datei_frei(ich, r):
    """Eigene Datei innerhalb der Frist (Fotofrist, Stunden nach dem Hochladen; seit 31.12.2026 nicht nur Fotos). Für die PDF eines Dokuments gilt das Recht am Dokument."""
    h = fotofrist(ich)
    try:
        alter = (datetime.datetime.now() - datetime.datetime.fromisoformat(str(r.get("zeit") or "")[:19])).total_seconds() / 3600
    except ValueError:
        return False
    return bool(h and r.get("von") == ich["name"] and alter <= h and (r.get("kat") == "Foto" or not str(r.get("bezug") or "").startswith("dokument:")))


def loesch_urteil(d, ich, art, x, antrag=None):
    """Was darf das Konto mit dieser Datei (art „datei“), diesem Dokument bzw. dieser Aufgabe? → 'loeschen' | 'antrag' | 'zu' | ''."""
    st, ort = loesch_stand(d, x)
    dok = art == "dokument"
    eigen = x.get("von") == ich["name"] or (dok and x.get("ersteller") == ich["name"])
    if antrag is None:
        antrag = st == "laufend" and eigen and bool(antraege_offen(d, x["id"]))
    return LOE.urteil(stand=st, stufe=STUFE.get(ich["rolle"], 0), recht=anhaenge_recht(ich, dok), eigen=eigen, antrag=antrag,
                      pl=bool(st == "laufend" and ort[0] and _namen(ort[0].get("projektleiter")) & meine_namen(d, ich)),
                      alt=art == "aufgabe" or (darf_dok(ich, "dok_loeschen") if dok else darf_verw(ich, "dateien") or datei_frei(ich, x)))


def antraege_offen(d, ziel=None, auftrag=None):
    """Offene Löschanträge zu einem Eintrag bzw. in einem Auftrag → [(id, Inhalt)]."""
    L = [(r["id"], _json(r["d"], {})) for r in d.execute("SELECT id,d FROM daten WHERE art='loeschantrag' AND weg=0")]
    return [(i, x) for i, x in L if x.get("status") == "offen" and (ziel is None or x.get("ziel") == ziel) and (auftrag is None or x.get("auftrag") == auftrag)]


def felder_vom_server(d, rid, felder):
    """Felder eines Datensatzes setzen, ohne sie als Änderung des Geräts vorzumerken: Der Server zieht denselben Schluss selbst."""
    r = d.execute("SELECT d,fv FROM daten WHERE id=?", (rid,)).fetchone()
    seq, fv = naechste_seq(d), _json(r["fv"], {})
    fv.update({k: seq for k in felder})
    d.execute("UPDATE daten SET d=?, fv=?, v=? WHERE id=?", (json.dumps(dict(_json(r["d"], {}), **felder), ensure_ascii=False), json.dumps(fv), seq, rid))


def antraege_schliessen(d, status, wer, ziel=None, auftrag=None):
    for i, _ in antraege_offen(d, ziel, auftrag):
        felder_vom_server(d, i, {"status": status, "durch": wer, "erledigt": jetzt()})


def loeschantrag_pruefen(d, ich, row, felder, weg):
    """„Löschung beantragen“: anlegen für einen fremden Anhang im laufenden Auftrag; ablehnen, wer ihn löschen dürfte (Projektleiter, Hochladender);
    zurückziehen, wer beantragt hat. „angenommen“ und „verfallen“ setzt nur der Server (Löschen bzw. Abschluss). → bereinigte Felder"""
    alt = _json(row["d"], {}) if row and not row["weg"] else {}
    if weg:
        return felder
    if alt:
        felder = {k: v for k, v in felder.items() if k in ("status", "antwort")}
        if alt.get("status") != "offen" or not felder:
            return {}            # inzwischen entschieden: nichts mehr zu ändern
    x = dict(alt, **felder)
    if x.get("ziel_art") not in ("datei",) + LOE_SAETZE or not isinstance(x.get("ziel"), str) or not ID_OK.match(x["ziel"]):
        raise Fehler(400, "Löschantrag ohne gültiges Ziel.")
    z = d.execute("SELECT * FROM dateien WHERE id=? AND weg=0", (x["ziel"],)).fetchone() if x["ziel_art"] == "datei" else d.execute("SELECT * FROM daten WHERE id=? AND art=? AND weg=0", (x["ziel"], x["ziel_art"])).fetchone()
    if z:
        z = dict(z) if x["ziel_art"] == "datei" else dict(_json(z["d"], {}), id=z["id"], anlage=z["anlage"])
        V = sicht(d, ich)
        if V is not None and z.get("anlage") and z["anlage"] not in V:
            raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")
    if not alt:
        if not z:
            raise Fehler(409, "Diesen Eintrag gibt es nicht mehr.")
        u = loesch_urteil(d, ich, x["ziel_art"], z, antrag=False)
        if u == "zu":
            raise Fehler(409, ZU_TEXT)
        if x.get("status") != "offen" or u not in ("antrag", "loeschen"):
            raise Fehler(403, "Löschungen beantragen ist für dich nicht freigegeben.")
        au, v = loesch_stand(d, z)[1]
        return {"ziel": x["ziel"], "ziel_art": x["ziel_art"], "status": "offen", "titel": str(z.get("name") or z.get("titel") or z.get("art") or "Dokument")[:200], "anlage": z.get("anlage") or "",
                "auftrag": (au or {}).get("id", ""), "vorgang": (v or {}).get("id", ""), "eigner": z.get("von") or z.get("ersteller") or "", "von": ich["name"], "zeit": jetzt(), "grund": str(x.get("grund") or "")[:500]}
    if x["status"] == "zurueckgezogen" and alt.get("von") == ich["name"]:
        return {"status": "zurueckgezogen", "erledigt": jetzt()}
    if x["status"] == "abgelehnt" and (not z or loesch_urteil(d, ich, x["ziel_art"], z, antrag=True) == "loeschen"):
        return {"status": "abgelehnt", "durch": ich["name"], "erledigt": jetzt(), "antwort": str(x.get("antwort") or "")[:500]}
    raise Fehler(403, "Über diesen Antrag entscheidet der Projektleiter oder wer den Eintrag hochgeladen bzw. angelegt hat.")


def nach_dokument_weg(d, ich, x, wer):
    """Dokument gelöscht: abgelegte PDF mit in den Papierkorb, fertiges Protokoll am Auftrag vermerken (dw_<id>), offene Anträge schließen."""
    for r in d.execute("SELECT * FROM dateien WHERE bezug=? AND weg=0", ("dokument:" + x["id"],)).fetchall():
        datei_weg(d, r, wer)
    st, (au, _) = loesch_stand(d, x)
    if x.get("fertig") and x.get("art") in LOE.PROTOKOLL_ARTEN and st == "laufend" and au and not au.get("intern"):
        felder_vom_server(d, au["id"], {"dw_" + x["id"][:36]: {"art": x["art"], "titel": str(x.get("titel") or "")[:200], "schritt": LOE.schritt_von(x), "zeit": jetzt(), "von": wer}})
    antraege_schliessen(d, "angenommen", wer, ziel=x["id"])


def datei_weg(d, r, wer, mit=""):
    """Datei in den Papierkorb. mit = Kennung des Plans oder Lieferscheins, mit dem sie geht (steht dann nicht eigens im Papierkorb)."""
    d.execute("UPDATE dateien SET weg=1, weg_am=?, meta=? WHERE id=?", (jetzt(), json.dumps(dict(_json(r["meta"], {}), geloeschtVon=wer, **({"geloeschtMit": mit} if mit else {})), ensure_ascii=False), r["id"]))
    verweis_nachfuehren(d, r, True)


def datei_zurueck(d, r):
    d.execute("UPDATE dateien SET weg=0, weg_am=NULL, meta=? WHERE id=?", (json.dumps({k: v for k, v in _json(r["meta"], {}).items() if k not in ("geloeschtVon", "geloeschtMit")}, ensure_ascii=False), r["id"]))
    verweis_nachfuehren(d, r, False)


# ---- Löschen nachgerüstet (31.12.2026, docs/superpowers/specs/2026-12-31-loeschen-nachruesten-design.md).
# Was mitgeht, bestimmt nur der Server; Geräte bekommen es mit dem Abgleich. Lehnt er die Löschung ab, ist am Gerät nichts verloren.
MIT = '%"geloeschtMit":%'           # Mitgelöschtes erkennen (im Text eines Eintrags stünde \" statt ")
PLANSTAND_ABGELEGT = "Unter Dokumente abgelegt"     # von Hand abgelegter Planstand (planAblegen in planeditor.js): löschbar, die Stände aus einem Abschluss nicht


def verweis_nachfuehren(d, r, weg):
    """Foto am Mangel, Beleg am Lieferschein: der Eintrag nennt eine gelöschte Datei nicht mehr und eine zurückgeholte wieder."""
    art, _, rid = str(r["bezug"] or "").partition(":")
    if cfg.get("geraet") or art not in ("mangel", "lieferschein"):
        return
    z = d.execute("SELECT d FROM daten WHERE id=? AND art=? AND weg=0", (rid, art)).fetchone()
    if not z:
        return
    x, fid = _json(z["d"], {}), r["id"]
    if art == "mangel":
        L = x.get("fotos") if isinstance(x.get("fotos"), list) else []
        neu = [f for f in L if f != fid] + ([] if weg else [fid])
        if weg and fid in L or not weg and fid not in L:
            felder_vom_server(d, rid, {"fotos": neu})
    elif weg and x.get("datei") == fid or not weg and not x.get("datei"):
        felder_vom_server(d, rid, {"datei": "" if weg else fid})


def plan_der_seite(d, fid, ausser=""):
    """Plan oder Planstand, der diese Datei als Seite nutzt → dict mit id oder None."""
    for r in d.execute("SELECT id,d FROM daten WHERE art='plan' AND weg=0 AND id<>? AND d LIKE ?", (ausser, "%" + fid + "%")):
        x = _json(r["d"], {})
        if fid in (x.get("seiten") or []):
            return dict(x, id=r["id"])
    return None


def mitgehen(d, art, rid, x, wer):
    """Plan bzw. Lieferschein gelöscht: Seiten und Marker bzw. Beleg gehen mit. Seiten, die noch ein Planstand nutzt, bleiben."""
    if cfg.get("geraet"):
        return
    if art == "plan":
        F = [f for f in x.get("seiten") or [] if isinstance(f, str) and not plan_der_seite(d, f, rid)]
        for m in d.execute("SELECT id,d FROM daten WHERE art='marker' AND weg=0 AND d LIKE ?", ("%" + rid + "%",)).fetchall():
            y = _json(m["d"], {})
            if y.get("plan") == rid:
                felder_vom_server(d, m["id"], {"geloeschtMit": rid})
                d.execute("UPDATE daten SET weg=1, von=?, zeit=? WHERE id=?", (wer, jetzt(), m["id"]))
    else:
        F = [r["id"] for r in d.execute("SELECT id FROM dateien WHERE bezug=?", ("lieferschein:" + rid,))]
    for f in F:
        r = d.execute("SELECT * FROM dateien WHERE id=? AND weg=0", (f,)).fetchone()
        if r:
            datei_weg(d, r, wer, rid)


def mitkommen(d, art, rid):
    """Plan bzw. Lieferschein wiederhergestellt: was mitging, kommt zurück; beim Plan auch Seiten, die inzwischen mit einem Planstand gingen."""
    if cfg.get("geraet") or art not in ("plan", "lieferschein"):
        return
    z = d.execute("SELECT d FROM daten WHERE id=?", (rid,)).fetchone()
    S_ = (_json(z["d"], {}).get("seiten") or []) if z and art == "plan" else []
    for r in d.execute("SELECT * FROM dateien WHERE weg=1 AND meta LIKE ?", (MIT,)).fetchall():
        if _json(r["meta"], {}).get("geloeschtMit") == rid or r["id"] in S_:
            datei_zurueck(d, r)
    for m in d.execute("SELECT id,d FROM daten WHERE art='marker' AND weg=1 AND d LIKE ?", (MIT,)).fetchall() if art == "plan" else []:
        x = _json(m["d"], {})
        if x.pop("geloeschtMit", None) == rid:
            d.execute("UPDATE daten SET d=?, weg=0, v=?, zeit=? WHERE id=?", (json.dumps(x, ensure_ascii=False), naechste_seq(d), jetzt(), m["id"]))


def protokolle_fehlen(d, aid, au):
    if not any(k.startswith("dw_") for k in au):
        return []
    P = {r["id"] for r in d.execute("SELECT id,d FROM daten WHERE art IN ('einsatz','pruefung') AND weg=0") if _json(r["d"], {}).get("auftrag") == aid}
    D = [_json(r["d"], {}) for r in d.execute("SELECT d FROM daten WHERE art='dokument' AND weg=0")]
    fehlt = LOE.fehlende_protokolle(au, [x for x in D if x.get("auftrag") == aid or LOE.schritt_von(x) in P])
    weg = {r["id"] for r in d.execute("SELECT id FROM daten WHERE art IN ('einsatz','pruefung') AND weg=1")}      # Schritt gelöscht: sein Protokoll wird nicht mehr verlangt
    return [x for x in fehlt if x.get("schritt") not in weg]


def papierkorb_tage(d):
    t = vorgaben_server(d).get("papierkorbTage")
    return t if t in LOE.PAPIERKORB_TAGE else int(cfg["papierkorb_tage"])


def zurueck_darf(d, ich, art, x, geloescht_von):
    """Wiederherstellen: wer löschen dürfte oder selbst gelöscht hat; nach dem Abschluss mit dem Recht „dateien“."""
    if STUFE.get(ich["rolle"], 0) < 1:
        return False
    u = loesch_urteil(d, ich, art, x)
    return darf_verw(ich, "dateien") if u == "zu" else u == "loeschen" or geloescht_von == ich["name"]


def satz_zurueck_darf(ich, art):
    """Übrige Einträge aus dem Papierkorb holen: wer diese Art löschen darf."""
    return STUFE.get(ich["rolle"], 0) >= loesch_stufe(ich, art) and (art not in STAMM_RECHTE or darf_stamm(ich, art))


def papierkorb_liste(d, ich, auftrag=""):
    """Gelöschtes, das sich noch wiederherstellen lässt: Dateien und Dokumente, ohne auftrag am Server auch alle übrigen Einträge (30.12.2026, Archiv).
    Ersetzte PDF und die PDF gelöschter Dokumente erscheinen nicht eigens. frei: keine gesetzliche Frist, vorzeitig löschbar."""
    V, tage, L = sicht(d, ich), papierkorb_tage(d), []
    sichtbar = lambda a: V is None or not a or a in V
    weg_dok = {r["id"]: r for r in d.execute("SELECT * FROM daten WHERE art='dokument' AND weg=1")}

    def dazu(art, x, name, kat, von, am):
        au, v = loesch_stand(d, x)[1]
        if auftrag and auftrag not in ((au or {}).get("id"), (v or {}).get("id")):
            return
        try:
            bis = (datetime.datetime.fromisoformat(am[:19]) + datetime.timedelta(days=tage)).date().isoformat()
        except ValueError:
            bis = ""
        L.append({"art": art, "id": x["id"], "name": name, "kat": kat, "anlage": x.get("anlage") or "", "auftrag": (au or {}).get("id", ""), "nummer": (au or {}).get("nummer", ""), "am": am, "von": von, "bis": bis,
                  "darf": zurueck_darf(d, ich, art, x, von) if art in ("datei",) + LOE_SAETZE else satz_zurueck_darf(ich, art), "artname": AR.ART_NAMEN.get(art, art), "frei": AR.klasse(art, x) == "andere"})
    for r in d.execute("SELECT * FROM dateien WHERE weg=1 AND weg_am IS NOT NULL"):
        b = str(r["bezug"] or "")
        if sichtbar(r["anlage"]) and not b.startswith("vorlage:") and not (b.startswith("dokument:") and b[9:] in weg_dok) and not _json(r["meta"], {}).get("geloeschtMit"):
            dazu("datei", dict(r), r["name"], r["kat"], _json(r["meta"], {}).get("geloeschtVon") or "", str(r["weg_am"]))
    for r in weg_dok.values():
        x = _json(r["d"], {})
        g = x.get("geloescht") or {}
        if x and sichtbar(r["anlage"]):
            dazu("dokument", dict(x, id=r["id"], anlage=r["anlage"]), x.get("titel") or "Dokument", x.get("art") or "", g.get("von") or r["von"] or "", str(g.get("zeit") or r["zeit"] or ""))
    for r in d.execute("SELECT * FROM daten WHERE art='aufgabe' AND weg=1 AND d<>'{}'"):
        if sichtbar(r["anlage"]):
            x = _json(r["d"], {})
            g = x.get("geloescht") or {}
            dazu("aufgabe", dict(x, id=r["id"], anlage=r["anlage"]), x.get("titel") or "Aufgabe", "", g.get("von") or r["von"] or "", str(g.get("zeit") or r["zeit"] or ""))
    if not auftrag and not cfg.get("geraet"):
        for r in d.execute("SELECT * FROM daten WHERE weg=1 AND d<>'{}' AND art NOT IN ('dokument','aufgabe','einstellung','eigennotiz','loeschantrag') AND NOT (art='marker' AND d LIKE ?)", (MIT,)):
            if V is None or (r["anlage"] and r["anlage"] in V):
                x = _json(r["d"], {})
                dazu(r["art"], dict(x, id=r["id"], anlage=r["anlage"]), AR.titel(r["art"], x), "", r["von"] or "", str(r["zeit"] or ""))
    return sorted(L, key=lambda x: x["am"], reverse=True)


def buchung_erlaubt(d, ich, b):
    """Buchung bzw. Lieferschein ohne Recht „buchen“: am Auftrag, für den das Konto zuständig ist, oder die eigenen Stunden (wer vor Ort war, bucht seine Zeit)."""
    if auftrag_zustaendig(d, ich, b.get("auftrag")):
        return True
    return b.get("typ") == "stunde" and bool(_namen(b.get("techniker")) & meine_namen(d, ich))


def termin_erlaubt(d, ich, t):
    """Darf das Konto diesen Termin (bzw. diese Terminserie) in dieser Fassung haben? Wie terminErlaubt in web/js/rollenrechte.js."""
    r = termine_recht(ich)
    if r == "alle":
        return True
    if r != "eigene":
        return False
    return bool(_namen(t.get("techniker")) & meine_namen(d, ich)) or any(auftrag_zustaendig(d, ich, a) for a in TE.auftraege(t))


def _sperr_ok(t):
    return isinstance(t, int) and not isinstance(t, bool) and t in SPERRFRIST_TAGE


def darf_verw(ich, recht):
    """Verwaltungsrecht (VERW_RECHTE): Administrator immer, Benutzer nie; sonst die Liste des Kontos (rechte.verw), ohne Liste die Vorgabe der Rolle."""
    st = STUFE.get(ich["rolle"], 0)
    if st >= 3:
        return True
    if st < 1:
        return False
    rc = _json(ich.get("rechte"), {})
    return recht in (rc["verw"] if isinstance(rc.get("verw"), list) else rollen_vorgabe(ich["rolle"])["verw"])


def loesch_stufe(ich, art):
    """Nötige Stufe zum Löschen bzw. Wiederherstellen einer Art; bei Arten mit Verwaltungsrecht 1 oder (ohne Recht) unerreichbar."""
    r = VERW_LOESCHEN.get(art)
    if r:
        return 1 if darf_verw(ich, r) else 99
    return LOESCHEN.get(art, SCHREIBEN[art])


def darf_stamm(ich, art):
    """Stammdaten (Kunde, Objekt, Anlage) anlegen und ändern: Administrator immer; sonst die Liste des Kontos (rechte.stamm), ohne Liste die Vorgabe der Rolle."""
    if STUFE.get(ich["rolle"], 0) >= 3:
        return True
    rc = _json(ich.get("rechte"), {})
    return art in (rc["stamm"] if isinstance(rc.get("stamm"), list) else rollen_vorgabe(ich["rolle"])["stamm"])


SV_STATUS = ("offen", "angenommen", "abgelehnt", "zurueckgezogen")


def stammvorschlag_sichtbar(x, V, ob, ku):
    """Änderungsvorschlag sichtbar, wenn sein Ziel (Kunde, Objekt, Anlage) sichtbar ist (V = None: alles)."""
    if V is None:
        return True
    z, za = x.get("ziel"), x.get("ziel_art")
    return (za == "anlage" and z in V) or (za == "objekt" and z in ob) or (za == "kunde" and z in ku)


def stammvorschlag_pruefen(d, ich, row, felder, weg, V):
    """Änderungsvorschlag (21.12.2026): anlegen mit dem Recht „vorschlagen“ (oder dem Recht für die Art), nur offen und zu einem sichtbaren Ziel;
    annehmen bzw. ablehnen nur mit dem Stammdaten-Recht der Art; der Vorschlagende darf seinen offenen Vorschlag ändern oder zurückziehen.
    Übernommen werden die Werte nicht hier, sondern als eigene Änderung des Bestätigenden am Ziel (dort gelten die Stammdaten-Rechte)."""
    alt = _json(row["d"], {}) if row and not row["weg"] else {}
    x = dict(alt, **felder)
    za, z = x.get("ziel_art"), x.get("ziel")
    if alt and (alt.get("ziel_art") != za or alt.get("ziel") != z):
        raise Fehler(400, "Das Ziel eines Vorschlags lässt sich nicht ändern.")
    if za not in STAMM_RECHTE or not isinstance(z, str) or not ID_OK.match(z):
        raise Fehler(400, "Vorschlag ohne gültiges Ziel.")
    if not isinstance(x.get("felder"), dict) or not x["felder"] or any(not isinstance(k, str) or not FELD_OK.match(k) for k in x["felder"]):
        raise Fehler(400, "Vorschlag ohne gültige Felder.")
    if x.get("status") not in SV_STATUS:
        raise Fehler(400, "Ungültiger Stand des Vorschlags.")
    if V is not None:
        ob, ku = sicht_filter(d, V, ich)
        if not stammvorschlag_sichtbar(x, V, ob, ku):
            raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")
    if STUFE[ich["rolle"]] >= 3 or darf_stamm(ich, za):
        return
    if weg:
        raise Fehler(403, "Vorschläge löschen ist für dich nicht freigegeben.")
    if not alt:
        if not darf_stamm(ich, "vorschlag") or x["status"] != "offen":
            raise Fehler(403, "%s ist für dich nicht freigegeben." % STAMM_ZUSATZ["vorschlag"])
        if x.get("von") != ich["name"]:
            raise Fehler(400, "Ein Vorschlag nennt den, der ihn macht.")
        return
    if alt.get("von") != ich["name"] or alt.get("status") != "offen" or x["status"] not in ("offen", "zurueckgezogen"):
        raise Fehler(403, "Annehmen oder ablehnen darf nur, wer %s darf." % STAMM_RECHTE[za].replace(" anlegen und ändern", " ändern"))


def notdienst_daten(d):
    """(Dienste, Wechsel, kanon) aus der Datenbank – für die Prüfungen der Notdienste"""
    L = {"notdienst": [], "notdiensttausch": [], "person": []}
    for r in d.execute("SELECT id,art,d FROM daten WHERE art IN ('notdienst','notdiensttausch','person') AND weg=0"):
        x = _json(r["d"], {})
        if isinstance(x, dict):
            L[r["art"]].append(dict(x, id=r["id"]))
    return [x for x in L["notdienst"] if ND.zeit_ok(x.get("von")) and ND.zeit_ok(x.get("bis"))], L["notdiensttausch"], ND.kanon(L["person"], [dict(r) for r in d.execute("SELECT id,name FROM benutzer WHERE aktiv=1")])


def notdienst_konto(d, kid):
    """Aktives Konto, das Anfragen beantworten kann? Ein gekoppeltes Gerät kennt nicht alle Konten – dort entscheidet erst der Server."""
    if cfg.get("geraet"):
        return True
    r = d.execute("SELECT rolle FROM benutzer WHERE id=? AND aktiv=1", (kid,)).fetchone()
    return bool(r) and STUFE.get(r["rolle"], 0) >= 1


def notdienst_pruefen(d, rid, row, felder):
    """Dienst des Grundplans: gültige Zeiten, bekannter Techniker, keine Überschneidung (das Recht prüft zusammenfuehren über VERW_SCHREIBEN)."""
    alt = _json(row["d"], {}) if row and not row["weg"] else {}
    x = dict(alt, **felder)
    if not ND.zeit_ok(x.get("von")) or not ND.zeit_ok(x.get("bis")) or x["von"] >= x["bis"]:
        raise Fehler(400, "Notdienst: Beginn und Ende sind ungültig.")
    if ND.tage(x["von"], x["bis"]) > ND.MAX_TAGE:
        raise Fehler(400, "Ein Notdienst dauert höchstens %d Tage." % ND.MAX_TAGE)
    if not isinstance(x.get("person"), str) or not ID_OK.match(x["person"]):
        raise Fehler(400, "Notdienst ohne Techniker.")
    for k, n in (("name", 80), ("quelle", 20), ("notiz", 500)):
        if felder.get(k) is not None and (not isinstance(felder[k], str) or len(felder[k]) > n):
            raise Fehler(400, "Notdienst: Angabe „%s“ ist ungültig." % k)
    dienste, _w, _k = notdienst_daten(d)
    if x["person"] != alt.get("person") and not cfg.get("geraet") and not d.execute("SELECT 1 FROM benutzer WHERE id=? AND aktiv=1", (x["person"],)).fetchone() \
            and not d.execute("SELECT 1 FROM daten WHERE id=? AND art='person' AND weg=0", (x["person"],)).fetchone():
        raise Fehler(400, "Diesen Techniker gibt es nicht (mehr).")
    u = ND.ueberschneidet(dienste, x["von"], x["bis"], rid)
    if u:
        raise Fehler(409, "Der Notdienst überschneidet sich mit dem von %s (%s bis %s)." % (u.get("name") or "einem anderen Techniker", ND.text(u["von"]), ND.text(u["bis"])))


def notdiensttausch_pruefen(d, ich, rid, row, felder):
    """Anfrage zu Tausch oder Übernahme und ihre Antwort (Entscheidung Timon 27.12.2026: die Zusage des Kollegen genügt). Anfragen stellt jeder nur für sich,
    zusagen und ablehnen darf nur der gefragte Kollege, zurückziehen nur der Antragsteller, aufheben und Vertretungen direkt eintragen, wer Notdienste vergibt.
    → Felder mit den Zeiten und Namen, die der Server setzt."""
    felder = {k: v for k, v in felder.items() if k not in ("gestellt", "entschieden", "entschiedenVon", "aufgehoben", "aufgehobenVon")}
    alt = _json(row["d"], {}) if row and not row["weg"] else {}
    x, recht, zeit = dict(alt, **felder), darf_verw(ich, "notdienst"), datetime.datetime.now()
    jetzt_ = zeit.isoformat(timespec="minutes")
    dienste, wechsel, KN = notdienst_daten(d)
    wechsel = [w for w in wechsel if w["id"] != rid]
    W = ND.wirksam(dienste, wechsel, KN)
    genau = zeit.isoformat(timespec="microseconds")          # Reihenfolge der Zusagen

    def moeglich():
        for t in x["teile"]:
            if not ND.haelt(W, KN(t["ab"]), t["von"], t["bis"]):
                raise Fehler(409, "%s hat den Notdienst vom %s bis %s nicht%s." % ((x.get("namen") or {}).get(t["ab"]) or "Der Techniker", ND.text(t["von"]), ND.text(t["bis"]), " mehr" if alt else ""))

    def rechtzeitig():
        if min(t["von"] for t in x["teile"]) <= jetzt_:
            raise Fehler(409, "Der Zeitraum hat schon begonnen. Bitte einen späteren Beginn anfragen.")
    if not alt:
        f = ND.teile_fehler(x)
        if f:
            raise Fehler(400, f)
        if not isinstance(x.get("nachricht") or "", str) or len(x.get("nachricht") or "") > 500 or not isinstance(x.get("namen") or {}, dict) \
                or any(not isinstance(n, str) or len(n) > 80 for n in (x.get("namen") or {}).values()):
            raise Fehler(400, "Ungültige Nachricht zur Anfrage.")
        felder = {k: v for k, v in felder.items() if k in ("art", "antrag", "partner", "teile", "stand", "nachricht", "namen")}
        if x.get("stand") == "angenommen" and recht:        # Vertretung direkt eintragen
            moeglich()
            return dict(felder, direkt=True, gestellt=genau, entschieden=genau, entschiedenVon=ich["name"])
        if x.get("stand") != "offen":
            raise Fehler(403, "Eine Anfrage wird erst mit der Zusage des Kollegen gültig.")
        if KN(x["antrag"]) != ich["id"]:
            raise Fehler(403, "Tausch und Übernahme fragst du nur für dich selbst an.")
        if not notdienst_konto(d, KN(x["partner"])):
            raise Fehler(409, "Dieser Techniker kann nicht antworten: Er hat kein Konto, das Anfragen beantworten darf. Eine Vertretung trägt ein, wer Notdienste vergibt.")
        rechtzeitig(); moeglich()
        return dict(felder, gestellt=genau)
    if any(k not in ("stand",) and alt.get(k) != v for k, v in felder.items()):
        raise Fehler(400, "Eine gestellte Anfrage lässt sich nicht ändern. Bitte zurückziehen und neu anfragen.")
    neu, vorher = x.get("stand"), alt.get("stand")
    if neu == vorher:
        return felder
    if neu not in ND.STAND or neu == "offen":
        raise Fehler(400, "Ungültiger Stand der Anfrage.")
    if neu == "aufgehoben":
        if not recht:
            raise Fehler(403, "Einen Wechsel hebt nur auf, wer Notdienste vergibt.")
        if vorher != "angenommen":
            raise Fehler(409, "Aufheben lässt sich nur ein gültiger Wechsel.")
        for w in ND.gueltige_wechsel(wechsel):
            if (w.get("entschieden") or "~") > (alt.get("entschieden") or "") and any(a["von"] < b["bis"] and b["von"] < a["bis"] for a in alt["teile"] for b in w.get("teile") or []):
                raise Fehler(409, "Auf diesem Wechsel baut ein späterer auf. Bitte zuerst den späteren aufheben.")
        return dict(felder, aufgehoben=genau, aufgehobenVon=ich["name"])
    wer = KN(alt["antrag"] if neu == "zurueckgezogen" else alt["partner"])
    if wer != ich["id"]:
        raise Fehler(403, "Zurückziehen kann nur der Antragsteller." if neu == "zurueckgezogen" else "Zusagen oder ablehnen kann nur der gefragte Kollege.")
    if vorher != "offen":
        raise Fehler(409, "Die Anfrage ist schon %s." % {"angenommen": "angenommen", "abgelehnt": "abgelehnt", "zurueckgezogen": "zurückgezogen", "aufgehoben": "aufgehoben"}.get(vorher, "erledigt"))
    if neu == "angenommen":
        rechtzeitig(); moeglich()
    return dict(felder, entschieden=genau, entschiedenVon=ich["name"])


def stamm_betroffen(art, alt, felder, neu_oder_weg):
    """Berührt die Änderung Stammdaten? Neu, gelöscht oder ein geändertes Stammdatenfeld (unverändert Mitgeschicktes zählt nicht)."""
    if art not in STAMM_RECHTE:
        return False
    if neu_oder_weg:
        return True
    geaendert = {k for k, v in felder.items() if alt.get(k) != v and not (v in (None, "", []) and alt.get(k) in (None, "", []))}
    return bool(geaendert & STAMM_ANLAGE) if art == "anlage" else bool(geaendert - STAMM_FREI[art])


def vorgang_taetigkeit(art, vorgangsart):
    """Tätigkeit (VORGAENGE) eines Vorgangs: Prüfung oder Einsatz dieser Art. Wie PRUEF_TAET und EINSATZ_TAET in web/js/fach.js."""
    if art == "einsatz":
        return EINSATZ_TAET.get(str(vorgangsart), "instandsetzung")
    return {"Inbetriebnahme": "inbetriebnahme", "Inspektion": "inspektion", "Meldertausch": "meldertausch", "Anlagenänderung": "aenderung"}.get(str(vorgangsart or ""), "wartung")


def start_stand(ich, v, anlage=None):
    """Startrecht für einen Vorgang: "selbst" | "zugewiesen" | "" (nein). Wie startStand in web/js/rollenrechte.js."""
    st = STUFE.get(ich["rolle"], 0)
    if st >= 3:
        return "selbst"
    if st < 1 or not darf_taetig(ich, v, anlage):
        return ""
    rc = _json(ich.get("rechte"), {})
    return "selbst" if v in (mit_aufschaltung(rc["selbst"], rc.get("taetigV")) if isinstance(rc.get("selbst"), list) else rollen_vorgabe(ich["rolle"])["selbst"]) else "zugewiesen"


def wartungstermin(art):
    """Terminart einer Wartung oder Inspektion, auch mit eigenem Zusatz („Wartung BMA“); ohne Art (älterer Bestand) = Wartung. Wie wartungstermin in web/js/rollenrechte.js."""
    return not art or bool(re.match(r"(wartung|inspektion)(?![a-zäöüß])", str(art).strip(), re.I))


def vorgang_zugewiesen(d, ich, art, rid, x):
    """Ist der neue Vorgang x (Prüfung oder Einsatz) dem Konto zugewiesen? Zuständig für seinen Auftrag; ein interner Auftrag zählt nur mit einem
    anderen eigenen Vorgang darin (Folgeschritt). Wer Aufträge anlegen darf, weist sich mit dem Auftrag selbst zu. Wartung und Inspektion: auch ein
    offener Termin der Anlage, in dem das Konto steht. Wie darfStarten in web/js/fach.js."""
    aid = x.get("auftrag")
    r = d.execute("SELECT d FROM daten WHERE id=? AND art='auftrag' AND weg=0", (aid,)).fetchone() if isinstance(aid, str) and aid else None
    if r:
        intern = bool(_json(r["d"], {}).get("intern"))
        if not intern and darf_taetig(ich, "auftraege", anlage_daten(d, x.get("anlage"))):
            return True
        if auftrag_zustaendig(d, ich, aid, nur_vorgaenge=intern, ausser=rid):
            return True
    if vorgang_taetigkeit(art, x.get("art")) in ("wartung", "inspektion"):
        meine = meine_namen(d, ich)
        aid = str(x.get("anlage") or "")
        for t in d.execute("SELECT d FROM daten WHERE art='termin' AND weg=0 AND (anlage=? OR instr(d,?)>0)", (aid, json.dumps(aid))) if aid else ():      # auch als weitere Anlage des Termins
            td = _json(t["d"], {})
            if _namen(td.get("techniker")) & meine and any(aid in a["anlagen"] and not a.get("erledigt") and wartungstermin(a.get("art")) for a in TE.arbeiten(td)):
                return True
    return False


def darf_taetig(ich, t, anlage=None):
    """Tätigkeit freigegeben? anlage = Daten der Anlage: Für ihren Hersteller bzw. ihr Fabrikat kann eine eigene Liste gelten (rechte.taetigHer)."""
    if STUFE[ich["rolle"]] >= 3:
        return True
    rc = _json(ich.get("rechte"), {})
    tl = rc.get("taetig")
    her = rc.get("taetigHer")
    if isinstance(her, dict) and her and isinstance(anlage, dict):
        h, m = str(anlage.get("hersteller") or "").strip().lower(), str(anlage.get("modell") or "").strip().lower()
        klein = {str(k).strip().lower(): v for k, v in her.items() if isinstance(v, list)}
        if h and m and (h + "|" + m) in klein:
            tl = klein[h + "|" + m]
        elif h and h in klein:
            tl = klein[h]
    if tl is None:   # nichts eingetragen: Vorgabe der Rolle (Techniker: alles außer „Aufträge anlegen und ändern“, Entwurf 18.12.2026; Monteur: 20.12.2026)
        return t in rollen_vorgabe(ich["rolle"])["taetig"]
    v = rc.get("taetigV")
    if t in mit_aufschaltung(tl if isinstance(v, int) and v >= 3 else taetig_ergaenzen(tl), v):
        return True
    if v:
        return False
    # Rechte aus Version 1.3: „Einsätze“ deckte alle Einsatzarten ab, Revision und Mail gab es noch nicht
    if t in EINSATZ_TAET.values():
        return "einsaetze" in tl
    if t == "revision":
        return "wartung" in tl or "einsaetze" in tl
    return t == "mail"


def auftrag_anlagen(dd):
    """Anlagen eines Auftrags (seit 1.7.0 mehrere: anlagen; anlage bleibt die erste)."""
    out = set(x for x in (dd.get("anlagen") or []) if isinstance(x, str))
    if dd.get("anlage"):
        out.add(dd["anlage"])
    return out


# Verweise auf andere Datensätze: immer eine Kennung (Text) oder leer
VERWEIS_FELDER = ("anlage", "objekt", "kunde", "auftrag", "pruefung", "vorgang")
VERWEIS_ARTEN = {"anlage", "objekt", "termin", "auftrag", "notiz", "pruefung", "mangel", "einsatz", "ereignisse", "buchung", "lieferschein", "plan", "marker",
                 "messpunkt", "dokument", "aufgabe", "terminserie"}


def bezug_frei(d, V, felder):
    """Eingeschränkte Sicht: Ein Eintrag hängt nur an Aufträgen und Vorgängen, die der Benutzer sieht. Ein Bezug auf einen Datensatz, den der
    Server noch nicht kennt (offline angelegt, folgt im selben Abgleich), bleibt möglich."""
    for k in ("auftrag", "pruefung", "vorgang"):
        ref = felder.get(k)
        if not isinstance(ref, str) or not ID_OK.match(ref):
            continue
        r = d.execute("SELECT art,anlage,d FROM daten WHERE id=? AND art IN ('auftrag','pruefung','einsatz')", (ref,)).fetchone()
        if r and r["anlage"] and r["anlage"] not in V and not sichtbar_mehrfach(r, V):
            return False
    return True


DATEI_META = ("titel", "rev", "datum", "notiz", "ersetzt", "gueltig", "planart") + ANHANG_META     # Angaben zu einer Datei, die der Server übernimmt


def sichtbar_mehrfach(r, V):
    """Auftrag oder Termin mit mehreren Anlagen: sichtbar, wenn eine seiner Anlagen freigegeben ist."""
    if r["art"] == "termin":
        return bool(TE.alle_anlagen(_json(r["d"], {})) & V)
    if r["art"] != "auftrag":
        return False
    return bool(auftrag_anlagen(_json(r["d"], {})) & V)


def anlage_daten(d, aid):
    r = d.execute("SELECT d FROM daten WHERE id=? AND art='anlage'", (aid,)).fetchone() if aid else None
    return _json(r["d"], {}) if r else {}


def sig_zeiten(x):
    """Kennungen aller Unterschriften eines Protokolls (Prüfung: Techniker/Betreiber, Einsatz: dazu Personen)."""
    out = []
    for s in (x.get("unterschriften") or {}).values() if isinstance(x.get("unterschriften"), dict) else []:
        if isinstance(s, dict) and sig_kennung(s):
            out.append(sig_kennung(s))
    for p in x.get("personen") or []:
        if isinstance(p, dict) and sig_kennung(p):
            out.append(sig_kennung(p))
    return out


def sig_frueher(x):
    """Kennungen der Unterschriften, die ein zweiter Abschluss ersetzt hat (Fix P4): auch sie zählen in einer Revision nicht als neu."""
    return [str(k) for k in (x.get("sig_frueher") or []) if k] if isinstance(x.get("sig_frueher"), list) else []


def sig_kennung(s):
    """Kennung einer Unterschrift: eigene Kennung (seit 1.4), sonst ihr Zeitstempel. Unterschriften entstehen oft in derselben Sekunde."""
    return str(s.get("sid") or s.get("ts") or "")


def revision_regeln(d, art, alt, felder, ich, weg):
    """Revisionen der Prüf- und Einsatzprotokolle: ein abgeschlossenes Protokoll wieder öffnen, ändern, neu
    unterschreiben, abschließen. Gibt (felder, vom_server_gesetzt) zurück oder löst Fehler aus. Die Sicherung der gültigen Fassung (rev.basis)
    und die Nummern setzt nur der Server."""
    fertig, offen = "abgeschlossen", ("laufend" if art == "pruefung" else "offen")
    was = "Die Prüfung" if art == "pruefung" else "Der Einsatz"
    rev = alt.get("rev") if isinstance(alt.get("rev"), dict) else None
    if weg:
        if rev or alt.get("rev_nr"):
            raise Fehler(409, "%s ist bzw. war abgeschlossen (Revision) und wird nicht gelöscht. Eine laufende Bearbeitung bitte verwerfen." % was)
        return felder, set()
    neu = felder.get("rev")
    felder = {k: v for k, v in felder.items() if k not in REV_FELDER}
    if not rev:
        sofort = isinstance(neu, dict) and bool(neu.get("fertig")) and felder.get("status") == fertig   # ohne Verbindung begonnen und schon wieder abgeschlossen
        if not (alt.get("status") == fertig and isinstance(neu, dict) and not neu.get("verwerfen") and (felder.get("status") == offen or sofort)):
            return felder, set()
        if alt.get("storno"):
            raise Fehler(409, "Ein storniertes Protokoll lässt sich nicht bearbeiten.")
        if STUFE[ich["rolle"]] < 1 or not darf_taetig(ich, "revision", anlage_daten(d, alt.get("anlage"))):
            raise Fehler(403, "Protokolle nachträglich bearbeiten ist für dich nicht freigegeben.")
        grund = str(neu.get("grund") or "")
        rev = {"nr": int(alt.get("rev_nr") or 1) + 1, "grund": grund if grund in REV_GRUENDE else "", "bem": str(neu.get("bem") or "")[:500],
               "von": ich["name"], "seit": jetzt(), "html": str(neu.get("html") or alt.get("protokoll") or "")[:4000000], "sigAlt": sig_zeiten(alt) + sig_frueher(alt),
               "basis": {k: v for k, v in alt.items() if k != "rev"}}
        if not sofort:
            return dict(felder, status=offen, rev=rev), {"status", "rev"}
    elif isinstance(neu, dict) and neu.get("verwerfen"):
        basis = rev.get("basis") or {}
        zurueck = {k: None for k in alt if k not in basis}
        zurueck.update(basis)
        zurueck["rev"] = None
        return zurueck, set(zurueck)
    # in Revision
    if felder.get("status") == "abgebrochen":
        raise Fehler(409, "Das Protokoll ist in Bearbeitung (Revision R%02d). Bitte die Bearbeitung verwerfen statt abzubrechen." % rev.get("nr", 2))
    if felder.get("storno"):
        raise Fehler(409, "Das Protokoll ist in Bearbeitung (Revision). Bitte zuerst abschließen oder verwerfen.")
    if felder.get("status") == fertig:
        u = felder.get("unterschriften") if "unterschriften" in felder else alt.get("unterschriften")
        s = (u or {}).get("techniker") if isinstance(u, dict) else None
        if not isinstance(s, dict) or not sig_kennung(s) or sig_kennung(s) in (rev.get("sigAlt") or []):
            raise Fehler(409, "Die Revision braucht eine neue Unterschrift des Technikers.")
        log_ = list(alt.get("rev_log") or []) + [{"nr": rev.get("nr"), "zeit": jetzt(), "von": ich["name"], "grund": rev.get("grund") or "", "bem": rev.get("bem") or ""}]
        alte = list(alt.get("rev_alt") or []) + [{"nr": int(rev.get("nr") or 2) - 1, "html": rev.get("html") or "", "bis": jetzt(),
                                                  "abgeschlossen": (rev.get("basis") or {}).get("abgeschlossen") or ""}]
        felder.update(rev=None, rev_nr=rev.get("nr"), rev_log=log_, rev_alt=alte)
        return felder, {"rev", "rev_nr", "rev_log", "rev_alt"}
    return felder, set()


def intern_nummer_frei(d, rid, nummer):
    """Interne Auftragsnummern (IA + Jahr + Kalenderwoche + laufende Nummer) entstehen auf den Geräten auch ohne Verbindung.
    Trifft dieselbe Nummer zweimal ein, vergibt der Server die nächste freie dieser Woche."""
    m = re.match(r"^(IA\d{4})(\d{4})$", str(nummer or ""))
    if not m:
        return nummer
    belegt = set()
    for r in d.execute("SELECT id,d FROM daten WHERE art='auftrag' AND weg=0"):
        if r["id"] != rid:
            belegt.add(str(_json(r["d"], {}).get("nummer") or ""))
    if nummer not in belegt:
        return nummer
    n = 1
    while "%s%04d" % (m.group(1), n) in belegt and n < 9999:
        n += 1
    return "%s%04d" % (m.group(1), n)


# ---------------------------------------------------------------- Abgleich
def juengstes_protokoll(d, art, rid):
    """Datum des jüngsten abgeschlossenen Protokolls (Prüfung/Einsatz) unter einem Kunden, Objekt oder einer Anlage."""
    anlagen = {rid} if art == "anlage" else set()
    if art in ("kunde", "objekt"):
        objekte = {rid} if art == "objekt" else {r["id"] for r in d.execute("SELECT id,d FROM daten WHERE art='objekt' AND weg=0") if any(x[0] == rid for x in ST.kunden_des_objekts(json.loads(r["d"])))}
        anlagen = {r["id"] for r in d.execute("SELECT id,d FROM daten WHERE art='anlage' AND weg=0") if json.loads(r["d"]).get("objekt") in objekte or (art == "kunde" and json.loads(r["d"]).get("kunde") == rid)}
    best = ""
    for a in anlagen:
        for r in d.execute("SELECT d FROM daten WHERE anlage=? AND art IN ('pruefung','einsatz') AND weg=0", (a,)):
            x = json.loads(r["d"])
            if (x.get("status") == "abgeschlossen" or x.get("rev")) and not x.get("storno"):   # in Revision zählt die bisherige Fassung weiter
                dat = str(x.get("datum") or (x.get("tage") or [""])[0] or "")[:10]
                best = max(best, dat)
    return best


def protokoll_neu_erzeugt(alt, felder, fv=None, basis=None):
    """P4.3: Nach einem zweiten Abschluss steht `protokoll_neu` am Datensatz (das Protokoll gehört zu R01 und wird neu erzeugt). Das Gerät, das es
    neu erzeugt hat, sendet genau {protokoll, protokoll_neu: None} (ohne gespeichertes Protokoll nur {protokoll_neu: None}) – nur dann (und nur solange der Server `protokoll_neu` führt) darf ein
    abgeschlossenes Protokoll sein HTML ändern. R6: `protokoll_neu` wird über `is None` geprüft. Rechte und Sicht prüft der Aufrufer wie sonst.
    Fix P4 (M1): nur wenn das Gerät den Stand mit `protokoll_neu` kannte (basis ≥ Feldversion von protokoll_neu) – sonst erzeugte es das
    Protokoll aus einer älteren Fassung."""
    if fv is not None and int(fv.get("protokoll_neu", 0) or 0) > int(basis or 0):
        return False
    if not (bool(alt.get("protokoll_neu")) and not alt.get("storno") and isinstance(felder, dict) and felder.get("protokoll_neu", 0) is None):
        return False
    # Lastenheft 16.12.2026 (5.0): Prüfungen ohne gespeichertes Protokoll (das Protokoll ist das Dokument „pruefprotokoll“/„ibnprotokoll“, dessen
    # neuer Stand ein eigener Datensatz ist) senden nur {protokoll_neu: None}; mit gespeichertem Protokoll braucht es weiter das neue HTML.
    if set(felder) == {"protokoll_neu"}:
        return not str(alt.get("protokoll") or "").strip()
    return set(felder) == {"protokoll", "protokoll_neu"} and isinstance(felder["protokoll"], str) and bool(felder["protokoll"].strip())


def storno_pruefen(alt, felder, text, fv=None, basis=None):
    """Abgeschlossene Protokolle sind unveränderlich. Erlaubt ist genau ein Storno mit Begründung; der Status bleibt.
    Ausnahme: das neu erzeugte Protokoll nach einem zweiten Abschluss (`protokoll_neu_erzeugt`)."""
    if protokoll_neu_erzeugt(alt, felder, fv, basis):
        return
    geaendert = {k for k, v in felder.items() if alt.get(k) != v} - {"ohne_zuweisung", "ab_spaet"}      # Vermerk zur Kenntnis genommen (23.12.2026): gehört nicht zum Protokoll
    if not geaendert:
        return
    if geaendert - {"storno"}:
        raise Fehler(409, text)
    st = felder.get("storno")
    if alt.get("storno"):
        raise Fehler(409, "Das Protokoll ist bereits storniert.")
    if not isinstance(st, dict) or not str(st.get("grund") or "").strip():
        raise Fehler(409, "Ein Storno braucht eine Begründung.")


AB_FELDER = ("ab_anfrage", "ab_antwort", "ab_geaendert", "ab_spaet")
AB_ANTWORTEN = ("zurueck", "zurueckgezogen", "abgeschlossen", "abgebrochen")
# gehört zum Abschluss selbst und nicht zu den Ergebnissen: entfällt, wenn daraus eine Anfrage wird
AB_ABSCHLUSS = ("status", "abgeschlossen", "neueMaengel", "planstand", "protokoll")
# keine Änderung an den Ergebnissen
AB_NEBENBEI = ("pausiert", "protokoll", "ohne_zuweisung", "status", "abgebrochen", "abbrueche")


def abschlussanfrage_offen(p):
    """Wartet die Inbetriebnahme auf den Projektleiter? Wie offen in web/js/abschlussanfrage.js."""
    q, a = p.get("ab_anfrage"), p.get("ab_antwort")
    return (p.get("art") == "Inbetriebnahme" and p.get("status") == "laufend" and not p.get("rev") and isinstance(q, dict) and bool(q.get("id"))
            and not (isinstance(a, dict) and a.get("zu") == q["id"]))


def abschlussanfrage_regeln(d, ich, alt, felder):
    """Abschluss einer Inbetriebnahme beim Projektleiter anfragen (30.12.2026, Entwurf 2026-12-30-ibn-abschluss-anfrage-design.md) → (felder, vom Server gesetzt).
    Name und Vermerke setzt der Server. Die erste Antwort auf eine Anfrage gilt, eine zweite entfällt ohne Konflikt. Den Abschluss eines Kontos, das nur
    anfragen darf (Gerät mit älterer Version), macht der Server zur Anfrage: Die Ergebnisse bleiben, abgeschlossen wird erst vom Projektleiter."""
    anfrage, antwort, eigene = felder.get("ab_anfrage"), felder.get("ab_antwort"), any(k in felder for k in AB_FELDER)
    neu = {k: v for k, v in felder.items() if k not in AB_FELDER}
    if (alt.get("art") or felder.get("art")) != "Inbetriebnahme" or alt.get("rev") or felder.get("rev"):
        return neu, set()
    stufe, recht, text = STUFE[ich["rolle"]], abschluss_recht(ich), lambda x, n: isinstance(x, str) and len(x) <= n
    if anfrage is not None and not (isinstance(anfrage, dict) and text(anfrage.get("id"), 64) and ID_OK.match(anfrage["id"]) and text(anfrage.get("zeit"), 40) and text(anfrage.get("hinweis", ""), 2000)
                                    and isinstance(anfrage.get("offen", []), list) and len(anfrage.get("offen", [])) <= 20 and all(text(x, 300) for x in anfrage.get("offen", []))):
        raise Fehler(400, "Ungültige Anfrage zum Abschluss.")
    if antwort is not None and not (isinstance(antwort, dict) and text(antwort.get("zu"), 64) and antwort.get("art") in AB_ANTWORTEN and text(antwort.get("zeit", ""), 40) and text(antwort.get("hinweis", ""), 2000)):
        raise Fehler(400, "Ungültige Antwort auf die Anfrage zum Abschluss.")
    wieder = wiederaufnahme(alt, felder)
    if alt.get("status") in ("abgeschlossen", "abgebrochen") and not wieder:
        if eigene and not neu and (anfrage or (antwort and antwort["art"] == "zurueckgezogen")) and alt["status"] == "abgeschlossen":
            neu["ab_spaet"] = {"zeit": jetzt(), "von": ich["name"]}      # kam zu spät: Der Abschluss gilt, das Konto bekommt in „Mein Bereich“ einen Hinweis
        return neu, set(neu) & set(AB_FELDER)
    if neu.get("status") == "abgeschlossen" and recht == "anfrage" and not (not alt and neu.get("importiert") and darf_verw(ich, "import")):
        zeit = str(neu.get("abgeschlossen") or "")[:40] or jetzt()
        neu = {k: v for k, v in neu.items() if k not in AB_ABSCHLUSS}
        if alt.get("status") != "laufend":
            neu["status"] = "laufend"
        if not abschlussanfrage_offen(alt):
            anfrage = {"id": "s" + re.sub(r"\D", "", zeit), "zeit": zeit, "hinweis": "", "offen": []}
    if anfrage and anfrage["id"] != (alt.get("ab_anfrage") or {}).get("id"):
        neu["ab_anfrage"] = {"id": anfrage["id"], "zeit": anfrage["zeit"], "von": ich["name"], "hinweis": anfrage.get("hinweis", ""), "offen": anfrage.get("offen", [])}
        if alt.get("ab_geaendert"):
            neu["ab_geaendert"] = None
    q = neu.get("ab_anfrage") or alt.get("ab_anfrage") or {}
    unbeantwortet = bool(q.get("id")) and (alt.get("ab_antwort") or {}).get("zu") != q["id"]
    ende = neu.get("status") if neu.get("status") in ("abgeschlossen", "abgebrochen") else ""
    if unbeantwortet and antwort and antwort["zu"] == q["id"] and antwort["art"] in ("zurueck", "zurueckgezogen") and not ende:
        if antwort["art"] == "zurueck":
            if stufe < 2:
                raise Fehler(403, "Zurückgeben können nur Projektleiter und Administratoren.")
            if not antwort.get("hinweis", "").strip():
                raise Fehler(400, "Zum Zurückgeben gehört eine Bemerkung.")
        elif stufe < 2 and recht != "selbst" and ST.schluessel(q.get("von") or "") not in meine_namen(d, ich):
            raise Fehler(403, "Die Anfrage zieht zurück, wer sie gestellt hat.")
        neu["ab_antwort"] = {"zu": q["id"], "art": antwort["art"], "von": ich["name"], "zeit": antwort.get("zeit") or jetzt(), "hinweis": antwort.get("hinweis", "").strip()}
    elif unbeantwortet and ende:
        neu["ab_antwort"] = {"zu": q["id"], "art": ende, "von": ich["name"], "zeit": jetzt(), "hinweis": ""}
    if abschlussanfrage_offen(alt) and "ab_anfrage" not in neu and "ab_antwort" not in neu and stufe < 2 \
            and any(alt.get(k) != v for k, v in neu.items() if k not in AB_NEBENBEI and not k.startswith(("vo_", "no_"))):
        neu["ab_geaendert"] = {"zeit": jetzt(), "von": ich["name"]}      # Ergebnisse eines anderen Geräts: nichts geht verloren, der Projektleiter sieht es
    return neu, set(neu) & set(AB_FELDER)


WIEDER_ARTEN = ("Inbetriebnahme", "Meldertausch", "Anlagenänderung")      # wie ARTEN in web/js/wiederaufnahme.js


def wiederaufnahme(alt, felder):
    """Nimmt diese Änderung eine abgebrochene Inbetriebnahme (Meldertausch, Anlagenänderung) wieder auf (30.12.2026)? Erkennbar am neuen Eintrag in
    „abbrueche“, der den bisherigen Abbruch festhält. Ohne Verbindung kann der Vorgang danach schon abgeschlossen oder erneut abgebrochen sein."""
    if alt.get("status") != "abgebrochen" or alt.get("art") not in WIEDER_ARTEN:
        return False
    bisher, neu, ab = alt.get("abbrueche") or [], felder.get("abbrueche"), alt.get("abgebrochen") or {}
    if not isinstance(neu, list) or len(neu) <= len(bisher) or neu[:len(bisher)] != bisher or not isinstance(ab, dict):
        return False
    if not all(isinstance(e, dict) and str(e.get("weiterVon") or "").strip() and str(e.get("weiterZeit") or "").strip() for e in neu[len(bisher):]):
        return False
    if any(neu[len(bisher)].get(k) != ab.get(k) for k in ("grund", "zeit", "von")):
        return False
    status = felder.get("status", "abgebrochen")
    if status == "abgebrochen":
        return isinstance(felder.get("abgebrochen"), dict)
    return status in ("laufend", "abgeschlossen") and "abgebrochen" in felder and not felder["abgebrochen"]


def wiederaufnahme_pruefen(d, ich, rid, alt, felder):
    """Sperren wie sperre() in web/js/wiederaufnahme.js. Fertige Arbeit (ohne Verbindung fortgesetzt und beendet) scheitert nicht mehr an einem anderen
    laufenden Vorgang oder am Auftrag. Abgelehntes steht unter Konflikte."""
    def nein(code, text):
        raise Fehler(code, text, {"ablegen": True})
    if alt.get("storno"):
        nein(409, "Der Vorgang ist storniert und lässt sich nicht fortsetzen.")
    aid = alt.get("anlage")
    if not d.execute("SELECT 1 FROM daten WHERE id=? AND art='anlage' AND weg=0", (aid,)).fetchone():
        nein(409, "Die Anlage gibt es nicht mehr.")
    t = vorgang_taetigkeit("pruefung", alt.get("art"))
    if not darf_taetig(ich, t, anlage_daten(d, aid)):
        nein(403, "Die Tätigkeit „%s“ ist für dich nicht freigegeben." % TAETIGKEITEN[t])
    if felder.get("status") != "laufend":
        return
    for r in d.execute("SELECT d FROM daten WHERE anlage=? AND art='pruefung' AND weg=0 AND id<>?", (aid, rid)):
        x = _json(r["d"], {})
        if x.get("status") == "laufend":
            nein(409, "An der Anlage läuft schon ein anderer Vorgang (%s)." % (x.get("art") or "Prüfung"))
    r = d.execute("SELECT d FROM daten WHERE id=? AND art='auftrag' AND weg=0", (alt.get("auftrag"),)).fetchone() if alt.get("auftrag") else None
    au = _json(r["d"], {}) if r else {}
    if au.get("archiv") or (not au.get("intern") and auftrag_fertig_regel(d)(au)):
        nein(409, "Der Auftrag ist abgeschlossen.")


def interne_wieder_schliessen(d, wer, ich, abgelehnt):
    """Wiederaufnahme abgelehnt: Den internen Auftrag hat das Gerät dafür schon geöffnet und eine Zeit begonnen (eigener Datensatz, angenommen). Ohne
    anderen offenen Vorgang schließt er sich hier wieder, sonst bliebe er mit laufender Zeit unbemerkt offen. abgelehnt = Änderungen dieses Pakets."""
    fertig = None
    for a in abgelehnt:
        if not (isinstance(a, dict) and a.get("art") == "pruefung" and isinstance(a.get("felder"), dict) and a["felder"].get("abbrueche")):
            continue
        r = d.execute("SELECT d FROM daten WHERE id=? AND art='pruefung' AND weg=0", (a.get("id"),)).fetchone()
        p = _json(r["d"], {}) if r else {}
        au = d.execute("SELECT d,v FROM daten WHERE id=? AND art='auftrag' AND weg=0", (p.get("auftrag"),)).fetchone() if p.get("status") == "abgebrochen" and p.get("auftrag") else None
        A = _json(au["d"], {}) if au else {}
        fertig = fertig or auftrag_fertig_regel(d)
        if not A.get("intern") or fertig(A):
            continue
        offen = [x for x in (_json(z["d"], {}) for z in d.execute("SELECT d FROM daten WHERE art IN ('pruefung','einsatz') AND weg=0 AND d LIKE ?", ("%" + p["auftrag"] + "%",)))
                 if x.get("auftrag") == p["auftrag"] and x.get("status") not in ("abgeschlossen", "abgebrochen", "storniert")]
        if offen:
            continue
        zeit = jetzt()
        felder = {"status": fertig.stand, "pausiert": False, "verlauf": (A.get("verlauf") or []) + [{"stand": fertig.stand, "zeit": zeit, "von": wer}]}
        for k, v in A.items():
            if k.startswith("vo_") and isinstance(v, dict) and not v.get("bis"):
                heute_auf = v.get("datum") == zeit[:10] and str(v.get("von") or "") <= zeit[11:16]
                felder[k] = dict(v, bis=zeit[11:16] if heute_auf else v.get("von"))
        try:
            zusammenfuehren(d, wer, {"id": p["auftrag"], "art": "auftrag", "basis": au["v"], "felder": felder}, ich)
        except Fehler:
            pass      # z. B. fehlendes Recht: dann bleibt er offen wie bisher


ZUSAMMEN_GRUND = "Zusammenführung zweier Abschlüsse"
ZUSAMMEN_VON = "zweiter Abschluss"      # „von“ der Konflikte: verworfen/behalten sind Teilwerte ({nr: …} bzw. {schlüssel: …}) des Felds
ZUSAMMEN_IBN = " Anlagendaten aus zwei Abschlüssen – bitte prüfen"
DOPPELT = "erledigt (doppelt)"


def zweiter_abschluss(art, alt, felder, fv, basis, kennzeichen=False):
    """Zweiter Abschluss derselben Prüfung bzw. desselben Einsatzes (P4, Entscheidung B2): am Server abgeschlossen (nicht storniert, keine laufende
    Revision), die Änderung schließt ab, ohne eigene Revision, und das Gerät kannte den Abschluss nicht (fv.status > basis; kennzeichen: ein
    gekoppeltes Gerät hat ihn schon bei sich erkannt). felder = die gesendeten Felder, VOR revision_regeln (R6: sonst sähe eine offline begonnene
    Revision („sofort“) ohne ihr rev wie ein zweiter Abschluss aus)."""
    return (art in ("pruefung", "einsatz") and isinstance(alt, dict) and alt.get("status") == "abgeschlossen" and not alt.get("storno") and not alt.get("rev")
            and isinstance(felder, dict) and felder.get("status") == "abgeschlossen" and not felder.get("rev")
            and (int(fv.get("status", 0) or 0) > basis or kennzeichen is True))


def _mangel_schluessel(m):
    """Gleicher Mangel aus zwei Abschlüssen: gleiche Prüfung (bzw. Vorgang), gleicher Bezug, gleicher Text. Mängel aus Einsätzen tragen keinen
    Verweis: dort zählen Anlage, Quelle und Datum. Ohne Verweis und ohne Quelle (von Hand angelegt) → None (nie doppelt)."""
    if not isinstance(m, dict) or not str(m.get("text") or "").strip() or m.get("status") == "geloescht":
        return None
    ref = m.get("pruefung") or m.get("vorgang")
    if ref:
        k = ["p", str(ref)]
    elif m.get("quelle"):
        k = ["q", str(m.get("anlage") or ""), str(m["quelle"]), str(m.get("datum") or "")]
    else:
        return None
    return json.dumps(k + [m.get("bezug"), " ".join(str(m["text"]).split())], sort_keys=True, ensure_ascii=False)


def mangel_doppelt_beim_eintreffen(d, rid, felder):
    """Neuer Mangel (Festlegung 3): gibt es schon denselben (älteren, nicht selbst doppelten) Mangel, wird der neue markiert statt gelöscht."""
    s = _mangel_schluessel(felder)
    if not s:
        return felder
    for r in d.execute("SELECT id,d FROM daten WHERE art='mangel' AND weg=0 AND anlage=? AND id<>? ORDER BY v", (felder.get("anlage") or "", rid)):
        m = _json(r["d"], {})
        if not m.get("doppelt") and _mangel_schluessel(m) == s:
            return dict(felder, doppelt=r["id"], status=DOPPELT)
    return felder


def maengel_doppelt_nachtragen(d, art, rid, p, wer):
    """Beim Zusammenführen zweier Abschlüsse: schon vorhandene gleiche Mängel nachträglich markieren (der früher gespeicherte bleibt)."""
    erst = {}
    for r in d.execute("SELECT id,d,fv FROM daten WHERE art='mangel' AND weg=0 AND anlage=? ORDER BY v", (p.get("anlage") or "",)).fetchall():
        m = _json(r["d"], {})
        bezug = m.get("pruefung") == rid or m.get("vorgang") == rid or (art == "einsatz" and not m.get("pruefung") and not m.get("vorgang"))
        s = _mangel_schluessel(m) if bezug else None
        if not s or m.get("doppelt"):
            continue
        if s not in erst:
            erst[s] = r["id"]
            continue
        seq = naechste_seq(d)
        m.update(doppelt=erst[s], status=DOPPELT)
        fv = _json(r["fv"], {})
        fv.update(doppelt=seq, status=seq)
        d.execute("UPDATE daten SET d=?, v=?, fv=?, von=?, zeit=? WHERE id=?", (json.dumps(m, ensure_ascii=False), seq, json.dumps(fv), wer, jetzt(), r["id"]))


def unterschrift_als_konflikt(d, art, rid, alt, felder):
    """K1.2: Zweiter Abschluss ohne neue Ergebnisse, aber mit anderen Unterschriften/Personen → keine Revision, die Abweichung als Konflikt
    „zweiter Abschluss“ (je Feld höchstens einmal mit demselben Wert)."""
    for feld in ("unterschriften", "personen"):
        v = felder.get(feld)
        if v is None or v == alt.get(feld):
            continue
        verworfen = json.dumps(v, ensure_ascii=False)
        if d.execute("SELECT 1 FROM konflikte WHERE datensatz=? AND feld=? AND verworfen=? AND von=?", (rid, feld, verworfen, ZUSAMMEN_VON)).fetchone():
            continue
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (rid, art, feld, verworfen, json.dumps(alt.get(feld), ensure_ascii=False), ZUSAMMEN_VON, jetzt()))


def abschluss_als_revision(d, art, rid, alt, felder, ich, wer, roh=None):
    """Zweiten Abschluss als Revision rev_nr + 1 einarbeiten (Spec P4 „Ablauf am Server“). → (felder, vom_server, nr) bzw. (felder, set(), None),
    wenn die Zusammenführung nichts Neues ergibt (z. B. derselbe Abschluss noch einmal gesendet: dann nichts schreiben, kein 409).
    vom_server: nur die Felder, die R2 selbst zusammenführt (abweichende Werte legt sie selbst ab), dazu Revision, status, protokoll_neu; alle
    übrigen (bem, arbeiten, unterschriften, vo_* …) laufen durch den normalen Abgleich je Feld (Fix-Runde 1).
    roh = die gesendeten Felder: Trägt die Techniker-Unterschrift eine Kennung, die ein früherer, schon zusammengeführter Abschluss trug
    (sig_frueher), ist es die Wiederholung dieses Abschlusses (M6) – nichts Neues. K1.2: die aktuellen Unterschriften zählen dafür nicht (ging die
    Antwort auf eine Unterschrift verloren, würden sonst die Ergebnisse des erneut gesendeten Abschlusses still verworfen).
    Ergeben sich keine neuen Ergebnisse, trägt der Abschluss aber eine andere Unterschrift, wird sie als Konflikt „zweiter Abschluss“ abgelegt."""
    u = (roh or felder).get("unterschriften")
    s = u.get("techniker") if isinstance(u, dict) else None
    if isinstance(s, dict) and sig_kennung(s) and sig_kennung(s) in set(sig_frueher(alt)):
        return {}, set(), None
    zus, konfl, kurz = R2.abschluesse_zusammenfuehren(alt, felder)
    ohne_pos = lambda x: {n: ({kk: vv for kk, vv in e.items() if kk != "pos"} if isinstance(e, dict) else e) for n, e in x.items()} if isinstance(x, dict) else x
    konfl = [c for c in konfl if ohne_pos(c[1]) != ohne_pos(c[2])]      # nur die Reihenfolge (pos, neu durchgezählt) verschieden: kein Konflikt
    neu = {k for k, v in zus.items() if k not in R2.VOM_GERAET and k != "kette_vermerk" and alt.get(k) != v}
    if not neu and not konfl:
        unterschrift_als_konflikt(d, art, rid, alt, roh or felder)
        return {}, set(), None
    t = vorgang_taetigkeit(art, alt.get("art"))
    if not darf_taetig(ich, t, anlage_daten(d, alt.get("anlage"))):
        raise Fehler(403, "Die Tätigkeit „%s“ ist für dich nicht freigegeben." % TAETIGKEITEN[t], {"ablegen": True})
    # Fix P4 (Befund 1): Basis und Kennzeichen kommen vom Client – der zweite Abschluss ändert ein abgeschlossenes Protokoll wie eine Revision
    if not darf_taetig(ich, "revision", anlage_daten(d, alt.get("anlage"))):
        raise Fehler(403, "Ein abgeschlossenes Protokoll nachträglich ändern (zweiter Abschluss als Revision) ist für dich nicht freigegeben.", {"ablegen": True})
    bisher = int(alt.get("rev_nr") or 1)
    nr = bisher + 1
    if art == "pruefung" and alt.get("art") == "Inbetriebnahme":
        kurz += "." + ZUSAMMEN_IBN
    # M1: Ist das Protokoll der bisherigen Fassung noch nicht neu erzeugt (protokoll_neu), gehört das gespeicherte HTML zur Fassung davor
    vorige = {"nr": bisher, "html": "", "nicht_erzeugt": True} if alt.get("protokoll_neu") else {"nr": bisher, "html": str(alt.get("protokoll") or "")}
    alte = list(alt.get("rev_alt") or []) + [dict(vorige, bis=jetzt(), abgeschlossen=alt.get("abgeschlossen") or "")]
    log_ = list(alt.get("rev_log") or []) + [{"nr": nr, "zeit": jetzt(), "von": ich["name"], "grund": ZUSAMMEN_GRUND, "bem": kurz[:500]}]
    for feld, verworfen, behalten in konfl:
        # Teilwerte je Melder-Nr. bzw. Schlüssel: „Wert übernehmen“ (P4.3) setzt sie in das Feld ein, statt es ganz zu ersetzen (von = ZUSAMMEN_VON)
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (rid, art, feld, json.dumps(verworfen, ensure_ascii=False), json.dumps(behalten, ensure_ascii=False), ZUSAMMEN_VON, jetzt()))
    frueher = list(dict.fromkeys(sig_frueher(alt) + sig_zeiten(alt)))      # Befund 2b: ersetzte Unterschriften zählen in einer Revision nicht als neu
    zus = dict(zus, status="abgeschlossen", rev_nr=nr, rev_log=log_, rev_alt=alte, protokoll_neu=True, sig_frueher=frueher)
    maengel_doppelt_nachtragen(d, art, rid, alt, wer)
    # vom Server bestimmt sind nur die Felder, die R2 selbst zusammenführt, dazu Revision, status, protokoll_neu; alle übrigen (bem, arbeiten,
    # unterschriften, kette, vo_* …) laufen durch den normalen Abgleich: wurde das Feld seit der Basis geändert und ist es verschieden → Konflikt
    r2 = lambda k: (R2._mg_feld(k) or k in R2.JE_SCHLUESSEL or k.startswith("i_") or k in ("tage", "techniker", "neueMaengel", "kette_vermerk")
                    or k in R2.SPAETER)
    return zus, {k for k in zus if r2(k)} | {"status", "protokoll_neu", "rev_nr", "rev_log", "rev_alt", "sig_frueher"}, nr


# ---------------------------------------------------------------- Serverprotokoll: was von den Datensätzen hineingehört (30.12.2026)
RECHTE_NAMEN = {"kunden": "Kunden", "anlagen": "Anlagen", "typen": "Anlagentypen", "hersteller": "Hersteller", "zugewiesen": "Nur zugewiesene Anlagen", "taetig": "Tätigkeiten",
                "selbst": "Ohne Zuweisung beginnen", "taetigHer": "Tätigkeiten je Hersteller", "stamm": "Stammdaten", "dok": "Dokumente", "verw": "Verwaltung",
                "abmelden": "Automatisch abmelden (Minuten)", "sperrfrist": "Sperrfrist (Tage)", "termine": "Termine planen", "fotofrist": "Eigene Dateien löschen (Stunden)"}
RECHTE_VORGABE = {"taetig", "selbst", "stamm", "dok", "verw", "abmelden", "sperrfrist", "termine", "fotofrist", "zugewiesen"}      # ohne eigenen Wert gilt die Vorgabe der Rolle
RECHTE_TEXT = {"taetig": TAETIGKEITEN, "selbst": TAETIGKEITEN, "stamm": dict(STAMM_RECHTE, **STAMM_ZUSATZ), "dok": DOK_RECHT_NAMEN, "verw": VERW_RECHTE}
EINST_NAMEN = {"vorgaben": "Vorgaben", "listen": "Auswahllisten", "katalog": "Anlagentypen", "checklisten": "Checklisten & TAB", "importvorlagen": "Import-Begriffe",
               "tabzuordnung": "TAB-Zuordnung", "wikikat": "Wiki-Kategorien", "technikerverschieden": "Verschiedene Techniker", "notdienst": "Arbeitszeit & Notdienst", "darstellung": "Darstellung"}
EINST_FELDER = {"firma": "Firma", "nachweis": "Nachweis", "registrierung": "Registrierung", "sperrfristTage": "Sperrfrist (Tage)", "umfang": "Abgleichsumfang", "vorschauTage": "Vorschau (Tage)",
                "akkuJahre": "Akkus tauschen (Jahre)", "ohneKomp": "Melder ohne Kompensation (Jahre)", "lebensdauer": "Lebensdauer der Melder", "pruefergebnisse": "Prüfergebnisse", "art": "Wartungsarten",
                "punkt": "Ergebnisse der Prüfpunkte", "zustand": "Anlagenzustände", "frist": "Austauschfristen", "din": "Überbrückungszeiten BMA", "emaDin": "Überbrückungszeiten EMA",
                "faktor": "Bemessungsfaktor", "auftragstatus": "Auftragsstatus", "vertrag": "Vertragsarten", "terminart": "Terminarten", "zone": "Fahrzonen", "kundenrolle": "Kundenrollen",
                "emaAlarm": "EMA Alarmtypen", "emaMelder": "EMA Meldertypen", "kabel": "Kabeltypen", "steuerart": "Steuerungsarten", "geraetetypen": "Gerätetypen", "symbole": "Symbole",
                "startTag": "Dienst beginnt (Wochentag, 1 = Montag)", "startZeit": "Dienst beginnt (Uhrzeit)", "endeTag": "Dienst endet (Wochentag, 1 = Montag)", "endeZeit": "Dienst endet (Uhrzeit)",
                "vorlauf": "Erinnerung (Tage vorher)", "kurz": "Zweite Erinnerung (Tage vorher)", "land": "Bundesland",
                **{"az_%d" % i: "Arbeitszeit " + t for i, t in enumerate(("Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"), 1)},
                "hersteller": "Hersteller BMA", "emaHersteller": "Hersteller EMA", "ueHersteller": "Hersteller ÜE", "akkus": "Akkus", "liste": "Liste"}
IMPORT_ZAHLEN = {"kundenNeu": "Kunden neu", "kundenGeaendert": "Kunden geändert", "kundenUmbenannt": "Kunden umbenannt", "objekteNeu": "Objekte neu", "objekteGeaendert": "Objekte geändert",
                 "anlagenNeu": "Anlagen neu", "anlagenGeaendert": "Anlagen geändert", "kuendigungenDatei": "Kündigungen laut Datei", "kuendigungenVorschlag": "Kündigungen (fehlt in der Liste)",
                 "reaktivierungen": "Wieder aktiv", "klaerungenNeu": "Klärungsfälle neu", "klaerungenAktualisiert": "Klärungsfälle aktualisiert", "klaerungenWiederOffen": "Klärungsfälle wieder offen"}
PROT_ARTEN = {"kunde": ("Kunde", "Kunden"), "objekt": ("Objekt", "Objekte"), "anlage": ("Anlage", "Anlagen"), "pruefung": ("Prüfung", ""), "person": ("Techniker", "Techniker")}


def datensatz_titel(d, art, rid, x=None):
    """Lesbarer Name eines Datensatzes für das Serverprotokoll."""
    if x is None:
        r = d.execute("SELECT d FROM daten WHERE id=?", (rid,)).fetchone()
        x = _json(r["d"], {}) if r else {}
    if art == "anlage":
        ob = d.execute("SELECT d FROM daten WHERE id=?", (str(x.get("objekt") or ""),)).fetchone()
        return " · ".join(str(t) for t in (x.get("bez") or x.get("name"), x.get("anr"), _json(ob["d"], {}).get("name") if ob else "") if t) or rid
    if art == "pruefung":
        return ", ".join(str(t) for t in (x.get("art"), ".".join(reversed(str(x.get("datum") or "")[:10].split("-"))), datensatz_titel(d, "anlage", x["anlage"]) if x.get("anlage") else "") if t) or rid
    return str(x.get("name") or rid)


def rechte_unterschied(d, alt, neu, vorgabe="Vorgabe der Rolle"):
    aus = []
    text = lambda k, x: datensatz_titel(d, "kunde" if k == "kunden" else "anlage", x) if k in ("kunden", "anlagen") else RECHTE_TEXT.get(k, {}).get(x, x)
    lesbar = lambda k, v: TERMINE.get(v, v) if k == "termine" else v
    for k, name in RECHTE_NAMEN.items():
        a, n = lesbar(k, alt.get(k)), lesbar(k, neu.get(k))
        if a == n:
            continue
        if k in RECHTE_VORGABE and (a is None or n is None):
            zeig = lambda v: vorgabe if v is None else ", ".join(text(k, x) for x in v[:6]) + (" und %d weitere" % (len(v) - 6) if len(v) > 6 else "") or "nichts" if isinstance(v, list) else PK.wert(v)
            aus.append([name, zeig(a), zeig(n)])
        else:
            aus += PK.unterschied({k: a}, {k: n}, RECHTE_NAMEN, text)
    return aus


def notdienst_lesbar(x):
    """Arbeitszeiten und eigene Feiertage der Einstellung „notdienst“ als Text."""
    def text(k, v):
        if k.startswith("az_") and isinstance(v, dict):
            return "%s–%s" % (v.get("von"), v.get("bis")) if v.get("von") or v.get("bis") else "keine"
        if k.startswith("ft_") and isinstance(v, dict):
            return "%s %s" % (".".join(reversed(str(v.get("datum") or "")[:10].split("-"))), v.get("name") or "")
        return v
    return {k: text(k, v) for k, v in x.items()}


def aenderung_protokollieren(d, wer, art, rid, alt, neu, war_weg, ist_weg, angelegt):
    """Nach einer übernommenen Änderung: Einstellungen, Importe, Gelöschtes, Wiederhergestelltes und Zusammengeführtes. Alles andere bleibt draußen."""
    if art == "einstellung":
        if rid == "rollenrechte":
            objekt = lambda v: v if isinstance(v, dict) else {}
            alt, neu = {} if war_weg else alt, {} if ist_weg else neu
            for rolle in dict.fromkeys(list(alt) + list(neu)):
                std = dict(ROLLEN_VORGABE.get(rolle) or {}, abmelden=0, fotofrist=FOTOFRIST_VORGABE)
                u = rechte_unterschied(d, dict(std, **objekt(alt.get(rolle))), dict(std, **objekt(neu.get(rolle))), "allgemeine Vorgabe") if alt.get(rolle) != neu.get(rolle) else []
                if u:
                    verlauf(wer, "Vorgaben der Rolle geändert", rolle, "konten", aend=u)
        elif rid == IMPORTPROTOKOLL:
            for e in neu.get("liste") if isinstance(neu.get("liste"), list) else []:
                if isinstance(e, dict) and e not in (alt["liste"] if isinstance(alt.get("liste"), list) else []):
                    z = e.get("zahlen") if isinstance(e.get("zahlen"), dict) else {}
                    verlauf(wer, "Kundenliste importiert", str(e.get("datei") or ""), "import", aend=[[t, "", z[k]] for k, t in IMPORT_ZAHLEN.items() if z.get(k)])
        else:
            weg = lambda x: {k: v for k, v in x.items() if not (rid == "darstellung" and k.startswith("b_"))}      # Darstellung des eigenen Kontos
            alt, neu = weg(alt), {} if ist_weg else weg(neu)
            if rid == "notdienst":
                alt, neu = notdienst_lesbar(alt), notdienst_lesbar(neu)
            u = PK.unterschied(alt, neu, dict(EINST_FELDER, **{k: "Eigener Feiertag" for k in list(alt) + list(neu) if k.startswith("ft_")}))
            if u:
                verlauf(wer, "Einstellung geändert: " + EINST_NAMEN.get(rid, rid), "", "einstellungen", aend=u)
        return
    if art not in PROT_ARTEN:
        return
    ein, mehr = PROT_ARTEN[art]
    if not angelegt and ist_weg != war_weg:
        verlauf(wer, "%s %s" % (ein, "gelöscht" if ist_weg else "wiederhergestellt"), datensatz_titel(d, art, rid, neu), "import")
    a, n = alt.get("zusammengefuehrt"), neu.get("zusammengefuehrt")
    if mehr and bool(a) != bool(n):
        ziel = (n or a).get("in") if isinstance(n or a, dict) else (n or a)
        verlauf(wer, mehr + (" zusammengeführt" if n else ": Zusammenführung aufgehoben"), "%s → %s" % (datensatz_titel(d, art, rid, neu), datensatz_titel(d, art, str(ziel))), "import")
    if art == "anlage":
        for k, v in neu.items():
            if k.startswith("imp_") and k not in alt and isinstance(v, dict):
                txt = lambda L: ", ".join(str(x) for x in L) if isinstance(L, list) else ""
                verlauf(wer, "Anlagendaten importiert", datensatz_titel(d, art, rid, neu), "import", aend=[[t, "", txt(v.get(f))] for t, f in (("Dateien", "dateien"), ("Übernommen", "was")) if txt(v.get(f))])


def zusammenfuehren(d, wer, aend, ich, geraet=None, umzug=False):
    """Eine Änderung einarbeiten. aend = {id, art, basis, felder:{…}, weg?}.
    Je Feld gilt: wurde es seit dem Stand des Geräts (basis) am Server nicht geändert, wird es übernommen.
    Wurde dasselbe Feld inzwischen auch am Server geändert, gewinnt die spätere Änderung (dieses Gerät);
    der verworfene Wert wird als Konflikt aufgehoben und lässt sich wiederherstellen.
    umzug: Import eines ganzen Servicebuchs – verbuchte Buchungen kommen verbucht mit."""
    if not isinstance(aend, dict):
        raise Fehler(400, "Ungültige Änderung.")
    rid, art = aend.get("id"), aend.get("art")
    if not isinstance(rid, str) or not ID_OK.match(rid):
        raise Fehler(400, "Ungültige Kennung.")
    if art not in ARTEN:
        raise Fehler(400, "Unbekannte Art: %s" % art)
    felder = aend.get("felder") or {}
    if not isinstance(felder, dict) or any(not FELD_OK.match(k) for k in felder):
        raise Fehler(400, "Ungültige Felder.")
    if art in VERWEIS_ARTEN and any(felder.get(k) is not None and not isinstance(felder[k], str) for k in VERWEIS_FELDER):
        raise Fehler(400, "Ungültige Felder.")      # Verweise sind Kennungen (Text) oder leer – sonst scheiterte die Sichtprüfung am ganzen Paket
    basis = aend.get("basis") or 0
    if not isinstance(basis, int):
        raise Fehler(400, "Ungültiger Stand.")
    row = d.execute("SELECT * FROM daten WHERE id=?", (rid,)).fetchone()
    if row and row["art"] != art:
        raise Fehler(409, "Die Kennung gehört zu einem anderen Datensatz.")
    weg = bool(aend.get("weg"))
    if row and row["weg"] and row["d"] == "{}" and art != "einstellung":
        # leere Kennung: Inhalt im Archiv oder endgültig gelöscht (lib/archivdienst.py) – sie bleibt leer, auch wenn ein Gerät noch Felder schickt
        if weg or not felder:
            return {"id": rid, "v": row["v"], "d": {}, "weg": True, "konflikt": []}
        wo = AD.bekannt(d, "satz", rid)
        if wo == "endgueltig":
            raise Fehler(409, "Dieser Eintrag ist endgültig gelöscht.", {"geloescht": True})
        if aend.get("wiederherstellen") is True:
            raise Fehler(409, "Dieser Eintrag liegt im Archiv. Ein Administrator kann ihn dort wiederherstellen." if wo else "Dieser Eintrag ist gelöscht. Ein Administrator kann ihn am Server wiederherstellen, solange er im Archiv liegt.", {"geloescht": True})
    # Feldprüfung je Feld: ein ungültiges Feld verwirft nicht den ganzen (womöglich neuen) Datensatz, sondern nur sich selbst;
    # es wird am Ende als Konflikt aufgehoben (abgelehnt_ablegen). Sind alle gesendeten Felder ungültig, bleibt es beim 400.
    felder, abgelehnt = felder_trennen(art, felder, _json(row["d"], {}) if row and art == "person" else None)
    if abgelehnt:
        aend = dict(aend, felder=felder)     # ein gekoppeltes Gerät reicht nur die übernommenen Felder weiter
    if art == "aufgabe":
        felder = {k: v for k, v in felder.items() if k != "geloescht" and (k != "von" or not row or umzug)}      # Ersteller und Löschvermerk setzt der Server
        if not row and not umzug:
            felder["von"] = ich["name"]
    if art == "aufgabe" and not weg:
        aufgabe_pruefen(d, {**(_json(row["d"], {}) if row else {}), **felder})
    if art == "objekt" and not weg and felder.get("kunde"):
        # Gerät bis 1.7.x schreibt noch objekt.kunde (1.8.0): als Verbindung mit Rolle übernehmen, kunde selbst nicht mehr speichern
        felder = dict(felder)
        k = str(felder["kunde"])
        alt_o = {kk: vv for kk, vv in (_json(row["d"], {}) if row else {}).items() if kk != "kunde"}
        alt_o.update({kk: vv for kk, vv in felder.items() if kk != "kunde"})
        if not any(x[0] == k for x in ST.kunden_des_objekts(alt_o)):
            felder.update(ST.verbindung(k, "Betreiber", True))
        felder["kunde"] = None
    stufe = STUFE[ich["rolle"]]
    noetig = loesch_stufe(ich, art)
    if weg and art == "pruefung" and row and json.loads(row["d"]).get("status") == "laufend":
        noetig = SCHREIBEN[art]          # eine laufende Prüfung darf verwerfen, wer prüfen darf
    vr = EINST_VERW.get(rid) if art == "einstellung" else VERW_SCHREIBEN.get(art)
    schreib = (1 if darf_verw(ich, vr) else 99) if vr else SCHREIBEN[art]      # Verwaltungsrecht statt Stufe (21.12.2026)
    if art == "einstellung" and rid == "vorgaben" and not weg and felder and stufe < 3 \
            and all(k in VORGABEN_VERW and darf_verw(ich, VORGABEN_VERW[k]) for k in felder):
        schreib = 1          # Fristen (Recht „kataloge“) bzw. Vorgaben für alle Geräte (Recht „geraete“); die übrigen Vorgaben bleiben beim Administrator
    if art == "einstellung" and rid in ("darstellung", "geraetespeicher") and not weg and felder and set(felder) == {"b_" + str(ich.get("id"))}:
        schreib = 0          # Darstellung (22.12.2026) und Speicher auf den Geräten (30.12.2026) des eigenen Kontos: auch ein Benutzer ohne Schreibrechte, aber nie die eines anderen
    if art == "person" and not weg:
        schreib = 1 if darf_verw(ich, "personen") or darf_verw(ich, "import") else 99    # Kundenlisten-Import legt Personen an
    if weg and art == "dokument" and stufe >= schreib:   # Lastenheft 16.12.2026 (2.6 E): Recht „Dokumente löschen“ (Rolle oder Einzelrecht)
        if not row["weg"] if row else not darf_dok(ich, "dok_loeschen"):
            u = loesch_urteil(d, ich, "dokument", dict(_json(row["d"], {}), id=rid)) if row else ""
            if u != "loeschen":
                raise Fehler(403, ZU_TEXT if u == "zu" else "Das Dokument hat jemand anders erstellt. Du kannst die Löschung beantragen." if u == "antrag" else "Dokumente löschen ist für dich nicht freigegeben.")
    elif weg and art == "aufgabe" and row and not row["weg"] and stufe >= schreib:      # 30.12.2026: eigene direkt, fremde auf Antrag, nach dem Abschluss keine
        u = loesch_urteil(d, ich, "aufgabe", dict(_json(row["d"], {}), id=rid))
        if u != "loeschen":
            raise Fehler(403, ZU_TEXT if u == "zu" else "Die Aufgabe hat jemand anders angelegt. Du kannst die Löschung beantragen." if u == "antrag" else "Im Auftrag löschen ist für dich nicht freigegeben.")
    elif stufe < schreib or (weg and stufe < noetig):
        raise Fehler(403, "Dafür fehlt die Berechtigung (Rolle %s)." % ich["rolle"] if stufe < 1 or (99 not in (schreib, noetig if weg else 0)) else "Dafür fehlt dir das Recht (Einstellungen › Benutzer & Rechte › Rechte).")
    if art in STAMM_RECHTE and not darf_stamm(ich, art):
        alt_s = _json(row["d"], {}) if row else {}
        if stamm_betroffen(art, alt_s, felder, weg or not row or bool(row["weg"])):
            raise Fehler(403, "%s ist für dich nicht freigegeben." % STAMM_RECHTE[art], {"ablegen": True} if row and felder and not weg else None)
    if art == "stammvorschlag":
        stammvorschlag_pruefen(d, ich, row, felder, weg, sicht(d, ich))
    if art == "loeschantrag":
        felder = loeschantrag_pruefen(d, ich, row, felder, weg)
    if art in ("plan", "lieferschein") and weg and row and not row["weg"]:
        x = dict(_json(row["d"], {}), id=rid)
        if loesch_stand(d, x)[0] == "zu":
            raise Fehler(403, ZU_TEXT)
        if x.get("kopieVon") and x.get("grund") != PLANSTAND_ABGELEGT:
            raise Fehler(403, "Der Planstand gehört zu einem Abschluss und bleibt.")
    if art == "dokument" and row and not weg and any(k in felder and _json(row["d"], {}).get(k) and felder[k] != _json(row["d"], {})[k] for k in ("auftrag", "vorgang", "pruefung")) \
            and loesch_stand(d, dict(_json(row["d"], {}), id=rid))[0] == "zu":
        raise Fehler(403, "Der Auftrag ist abgeschlossen. Das Dokument bleibt bei ihm.")
    if art == "einstellung" and rid == "notdienst" and not weg and not all(ND.einstellung_ok(k, v) for k, v in felder.items()):
        raise Fehler(400, "Ungültige Angabe in den Einstellungen zum Notdienst.")
    if art == "notdienst" and not weg:
        notdienst_pruefen(d, rid, row, felder)
    if art == "notdiensttausch" and not weg:
        felder = notdiensttausch_pruefen(d, ich, rid, row, felder)
    if art in ("termin", "terminserie") and termine_recht(ich) != "alle":
        alt_t = _json(row["d"], {}) if row and not row["weg"] else None
        nur_erledigt = bool(row) and not weg and TE.nur_erledigt(alt_t, felder)   # Erledigt-Haken (z. B. beim Abschluss einer Prüfung) setzt jeder
        if not nur_erledigt and ((alt_t is not None and not termin_erlaubt(d, ich, alt_t)) or (not weg and not termin_erlaubt(d, ich, {**(alt_t or {}), **felder}))):
            raise Fehler(403, "Diesen Termin darfst du nicht planen (Einstellungen › Benutzer & Rechte › Rechte › Termine).", {"ablegen": True} if row and felder and not weg else None)
    if art in ("buchung", "lieferschein") and not darf_verw(ich, "buchen"):
        alt_b = _json(row["d"], {}) if row and not row["weg"] else None
        if not ((alt_b is None or buchung_erlaubt(d, ich, alt_b)) and (weg or buchung_erlaubt(d, ich, {**(alt_b or {}), **felder}))):
            raise Fehler(403, "An diesem Auftrag darfst du nicht buchen: nur der Projektleiter und die Techniker des Auftrags (Einstellungen › Benutzer & Rechte › Rechte).",
                         {"ablegen": True} if row and felder and not weg else None)
    if art == "buchung" and not umzug:
        verbuchen_pruefen(d, ich, _json(row["d"], {}) if row and not row["weg"] else None, felder, weg)
    if art == "person" and not weg and stufe < 3:
        # Konto und Schreibweisen bestimmen, welche Anlagen ein Konto mit „nur zugewiesene Anlagen“ sieht (meine_namen) – das ordnet nur der Administrator zu.
        # Der Projektleiter legt Personen ohne Konto und ohne Aliase an (Kundenlisten-Import) und ändert Name, Kürzel, aktiv (bei Personen mit Konto nur Kürzel, aktiv); Unverändertes darf mitkommen.
        alt_p = _json(row["d"], {}) if row else {}
        leer = lambda v: v in (None, "", [])
        for k in ("konto", "aliase"):
            # Schreibweisen zählen für die Sicht nur bei Personen mit Konto (meine_namen): ohne Konto pflegt sie, wer die Technikerliste pflegt (21.12.2026)
            if k == "aliase" and not alt_p.get("konto") and leer(felder.get("konto")):
                continue
            if k in felder and felder[k] != alt_p.get(k) and not (leer(felder[k]) and leer(alt_p.get(k))):
                raise Fehler(403, "Konto und Schreibweisen eines Technikers ordnet nur der Administrator zu.")
        if alt_p.get("konto"):   # Person mit Konto: Name und Zusammenführung bestimmen, welche Anlagen das Konto sieht (Liste 15.12.2026)
            for k in ("name", "zusammengefuehrt"):
                if k in felder and felder[k] != alt_p.get(k) and not (leer(felder[k]) and leer(alt_p.get(k))):
                    raise Fehler(403, "Name und Zusammenführung eines Technikers mit Konto ändert nur der Administrator.")
    if art in ("pruefung", "einsatz") and "ohne_zuweisung" in felder and not (row and felder["ohne_zuweisung"] is None and darf_taetig(ich, "auftraege")):
        felder = {k: v for k, v in felder.items() if k != "ohne_zuweisung"}      # Vermerk setzt nur der Server; zur Kenntnis nimmt ihn, wer Aufträge ändern darf
    nur_vo = nur_technikerfelder(art, row, felder, weg)   # Starten/Pausieren, Berichtseintrag, Notiz, Fertig melden am Auftrag: nur Sicht nötig (Spec C, Kette Stufe 1)
    V = sicht(d, ich)
    if art == "klaerung" and not klaerung_schreibbar(d, ich, V, geraet):
        # wie beim Lesen: nur Projektleiter mit uneingeschränkter Sicht (Abschluss 1.6.0) – sonst setzte ein Gerät, das den entschiedenen Fall nicht kennt,
        # ihn beim Import zurück; die Antwort nennt keinen Inhalt des Falls
        raise Fehler(403, "Klärungsfälle sind nur mit uneingeschränkter Sicht freigegeben.")
    # Sicht auch für gelöschte Datensätze prüfen (P1.2): sonst holte ein Konto mit eingeschränkter Sicht fremde gelöschte Einträge zurück
    if V is not None and row:
        ziel = rid if art == "anlage" else row["anlage"]
        if art in ("kunde", "objekt"):
            ob, ku = sicht_filter(d, V, ich)
            if rid not in (ob if art == "objekt" else ku):
                raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")
        elif ziel and ziel not in V and not ((nur_vo or art == "termin") and sichtbar_mehrfach(row, V)):
            # K2.3: die Änderung geht nicht verloren (z. B. Anlage inzwischen gelöscht oder nicht mehr zugewiesen) – der Aufrufer legt die Felder
            # unter Einstellungen › Abgleich › Konflikte ab; sichtbar nur für Konten mit Sicht auf diese Anlage
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.", {"ablegen": True} if felder and not weg else None)
        if art == "auftrag" and not nur_vo and not auftrag_anlagen(json.loads(row["d"])) <= V:
            raise Fehler(403, "Der Auftrag umfasst eine Anlage, die für dich nicht freigegeben ist.")
    wieder = bool(row and row["weg"] and not weg and felder)     # an den gesendeten Feldern gemessen: vom Server ergänzte Felder (Anlage einer Aufgabe, Revision) beleben nicht
    if wieder:
        # Wiederbeleben (P1.2): nur ausdrücklich (Kennzeichen neben den Feldern) und mit dem Recht, diese Art zu löschen –
        # ohne die Sonderregel „laufende Prüfung verwerfen“. Abgelehnte Felder hebt der Aufrufer in `konflikte` auf (extra „ablegen“).
        if aend.get("wiederherstellen") is not True:
            z = str(row["zeit"] or "")[:10]
            datum = ".".join(reversed(z.split("-"))) if z else "?"
            raise Fehler(409, "Dieser Eintrag wurde inzwischen gelöscht (am %s von %s). Deine Änderung wurde nicht übernommen; "
                              "sie ist unter Einstellungen › Abgleich › Konflikte aufgehoben." % (datum, row["von"] or "?"), {"ablegen": True, "geloescht": True})
        if art in LOE_SAETZE:
            x = _json(row["d"], {})
            if not zurueck_darf(d, ich, art, dict(x, id=rid), (x.get("geloescht") or {}).get("von") or row["von"]):
                raise Fehler(403, "Wiederherstellen ist für dich nicht freigegeben.", {"ablegen": True})
            felder = dict(felder, geloescht=None)
        elif stufe < loesch_stufe(ich, art):
            raise Fehler(403, "Wiederherstellen ist für dich nicht freigegeben.", {"ablegen": True})
    if art == "termin" and row and weg and TE.hat_fremdes(_json(row["d"], {}), V):
        raise Fehler(403, "Zu diesem Termin gehört eine Arbeit an einer Anlage, die für dich nicht freigegeben ist. Nimm nur deine Arbeiten heraus.")
    if V is not None and not weg:
        if art == "termin" and not {a for k, v in felder.items() if v and (k == "anlagen" or TE.VK.match(k)) for a in (v if k == "anlagen" else v.get("anlagen") or [])} <= V:
            raise Fehler(403, "Der Termin umfasst eine Anlage, die für dich nicht freigegeben ist.")
        if art not in ("anlage", "objekt", "kunde", "einstellung", "wiki", "wikivorschlag", "person") and felder.get("anlage") and felder["anlage"] not in V:
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")   # neuer Eintrag oder Umhängen an eine fremde Anlage
        if art not in ("anlage", "objekt", "kunde", "einstellung", "wiki", "wikivorschlag", "person") and not bezug_frei(d, V, felder):
            raise Fehler(403, "Der Auftrag oder Vorgang, zu dem dieser Eintrag gehört, ist für dich nicht freigegeben.")
        if art == "auftrag" and isinstance(felder.get("anlagen"), list) and not set(x for x in felder["anlagen"] if isinstance(x, str)) <= V:
            raise Fehler(403, "Der Auftrag umfasst eine Anlage, die für dich nicht freigegeben ist.")
        if art == "anlage" and felder.get("objekt"):
            ob, ku = sicht_filter(d, V, ich)
            ziel = felder["objekt"]
            fremd = any(_json(r["d"], {}).get("objekt") == ziel for r in d.execute("SELECT d FROM daten WHERE art='anlage' AND weg=0"))
            if fremd and ziel not in ob:
                raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")   # nur eigene oder noch leere Objekte
        neue_kunden = [v.get("kunde") for k, v in felder.items() if art == "objekt" and k.startswith("kr_") and isinstance(v, dict)]
        if art in ("anlage", "auftrag") and felder.get("kunde"):
            neue_kunden.append(felder["kunde"])
        if neue_kunden:
            ob, ku = sicht_filter(d, V, ich)
            for k in neue_kunden:
                if k not in ku and kunde_verweise(d, k) != (0, 0, 0):
                    raise Fehler(403, "Dieser Kunde ist für dich nicht freigegeben.")   # nur eigene oder noch nirgends zugeordnete Kunden
    if not row and not weg:
        t = vorgang_taetigkeit(art, felder.get("art")) if art in ("pruefung", "einsatz") else None
        if art == "auftrag" and not felder.get("intern"):
            t = "auftraege"          # interne Aufträge entstehen von selbst mit einem Einsatz
        if t and not darf_taetig(ich, t, anlage_daten(d, felder.get("anlage"))):
            raise Fehler(403, "Die Tätigkeit „%s“ ist für dich nicht freigegeben." % TAETIGKEITEN[t])
        if art in ("pruefung", "einsatz"):
            felder = {k: v for k, v in felder.items() if k not in REV_FELDER}
            if not cfg.get("geraet") and start_stand(ich, t, anlage_daten(d, felder.get("anlage"))) != "selbst" and not vorgang_zugewiesen(d, ich, art, rid, felder):
                # Startrecht „nur zugewiesen“ (23.12.2026): begonnene Arbeit geht nicht verloren (offline begonnen, Auftrag inzwischen umverteilt) – das Büro sieht den Vermerk
                felder["ohne_zuweisung"] = {"von": ich["name"], "zeit": jetzt()}
    vom_server = set()
    if art == "termin" and not weg:      # fremde Arbeiten bewahren, Abbild für ältere App-Stände rechnen
        gesendet, felder = set(felder), TE.schreiben(_json(row["d"], {}) if row else {}, felder, V)
        vom_server |= (set(felder) - gesendet) | (set(TE.ABBILD) & set(felder) if TE.eintraege({**(_json(row["d"], {}) if row else {}), **felder}) else set())
    if art == "aufgabe" and not weg:
        a_neu = {**(_json(row["d"], {}) if row else {}), **felder}
        ab = aufgabe_anlage(d, a_neu)
        if ab and ab != a_neu.get("anlage") or not a_neu.get("anlage"):
            if ab and V is not None and ab not in V:
                raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
            if ab:
                felder = dict(felder, anlage=ab)
                vom_server.add("anlage")
    ab_server = set()
    if art == "pruefung" and not weg and not umzug:
        felder, ab_server = abschlussanfrage_regeln(d, ich, _json(row["d"], {}) if row else {}, felder)
    zusammen = None
    if art in ("pruefung", "einsatz") and row:
        roh_felder = felder
        felder, vom_server = revision_regeln(d, art, json.loads(row["d"]), felder, ich, weg)
        alt_z = json.loads(row["d"])
        if not weg and "rev" not in vom_server and zweiter_abschluss(art, alt_z, roh_felder, json.loads(row["fv"] or "{}"), basis,
                                                                        bool(ich.get("hub")) and aend.get("zweiterAbschluss") is True):
            # Kennzeichen zweiterAbschluss nur von gekoppelten Geräten (Fix P4, Befund 1); sonst zählt allein die Basis
            # zweiter Abschluss (P4.2): Revision mit den Ergebnissen beider Geräte statt 409 (storno_pruefen unten wird übersprungen)
            felder, vom_server, zusammen = abschluss_als_revision(d, art, rid, alt_z, felder, ich, wer, roh_felder)
            if not zusammen:
                # nichts Neues (z. B. derselbe Abschluss noch einmal): nichts schreiben, kein 409; ein gekoppeltes Gerät reicht die Änderung mit
                # Kennzeichen weiter, damit auch der Server sie als zweiten Abschluss erkennt (sonst storno_pruefen → 409, Scheinkonflikte)
                if cfg.get("geraet"):
                    K.merken(d, dict(aend, zweiterAbschluss=True))
                return abgelehnt_ablegen(d, rid, art, abgelehnt, alt_z, wer, {"id": rid, "v": row["v"], "d": alt_z, "weg": bool(row["weg"]), "konflikt": []})
    vom_server = vom_server | ab_server
    # M5: „erledigt (doppelt)“ setzt der Server selbst; vom Client nur mit dem Recht „Mängel abstellen“ (wie „behoben“)
    doppelt_vom_client = art == "mangel" and felder.get("status") == DOPPELT and not (row and _json(row["d"], {}).get("status") == DOPPELT)
    if art == "mangel" and not row and not weg:
        felder = mangel_doppelt_beim_eintreffen(d, rid, felder)      # doppelter Mangel aus zwei Abschlüssen (Festlegung 3)
    if art == "auftrag" and not weg and felder.get("nummer") and (felder.get("intern") or (row and json.loads(row["d"]).get("intern") and "intern" not in felder)):
        frei = intern_nummer_frei(d, rid, felder["nummer"])
        if frei != felder["nummer"]:
            felder = dict(felder, nummer=frei)
            vom_server.add("nummer")
    if art == "auftrag" and row and not nur_vo and not json.loads(row["d"]).get("intern") and not darf_taetig(ich, "auftraege", anlage_daten(d, row["anlage"])):
        raise Fehler(403, "Aufträge ändern ist für dich nicht freigegeben.")
    if art == "mangel" and (felder.get("status") == "behoben" or doppelt_vom_client) and not darf_taetig(ich, "maengel", anlage_daten(d, (row["anlage"] if row else None) or felder.get("anlage"))):
        raise Fehler(403, "Mängel abstellen ist für dich nicht freigegeben.")
    if art == "dokument" and not weg:
        dok_pruefen(_json(row["d"], {}) if row else {}, felder, ich)     # Lastenheft 16.12.2026 (2.6 E)
    if art == "pruefung" and row and not weg:
        alt = json.loads(row["d"])
        # abgeschlossene Prüfungen sind unveränderlich; erlaubt ist nur das Stornieren (mit Begründung), bei abgebrochenen die Wiederaufnahme
        if wiederaufnahme(alt, felder):
            wiederaufnahme_pruefen(d, ich, rid, alt, felder)
        elif alt.get("status") in ("abgeschlossen", "abgebrochen") and "rev" not in vom_server and zusammen is None:
            storno_pruefen(alt, felder, "Die Prüfung ist abgeschlossen bzw. abgebrochen und kann nicht mehr geändert werden.", json.loads(row["fv"] or "{}"), basis)
    if art in ("kunde", "objekt", "anlage") and row and weg and not row["weg"]:
        jung = juengstes_protokoll(d, art, rid)
        jahre = int(cfg.get("aufbewahrung_jahre", 10) or 0)
        if jung and jahre and jung > (datetime.date.today() - datetime.timedelta(days=365 * jahre + jahre // 4)).isoformat():
            raise Fehler(409, "Zu diesem Eintrag gibt es Protokolle vom %s. Prüf- und Einsatzprotokolle werden %d Jahre aufbewahrt; "
                              "der Eintrag kann erst danach gelöscht werden. Nicht mehr betreute Anlagen bitte als „ehemalig“ kennzeichnen." % (".".join(reversed(jung.split("-"))), jahre))
    if art == "kunde" and row and weg and not row["weg"]:
        n_o, n_a, n_au = kunde_verweise(d, rid)
        if n_o or n_a or n_au:
            teile = [t for t in (n_o and "%d %s" % (n_o, "Objekt" if n_o == 1 else "Objekte"), n_a and "%d %s" % (n_a, "Vertrag" if n_a == 1 else "Verträge"),
                                 n_au and "%d %s" % (n_au, "Auftrag" if n_au == 1 else "Aufträge")) if t]
            raise Fehler(409, "An diesem Kunden hängen noch %s. Bitte zuerst die Verbindungen lösen." % ", ".join(teile))
    if art == "objekt" and row and weg and not row["weg"]:
        n = sum(1 for r in d.execute("SELECT d FROM daten WHERE art='anlage' AND weg=0") if _json(r["d"], {}).get("objekt") == rid)
        if n:
            raise Fehler(409, "Diesem Objekt %s noch %d %s zugeordnet. Bitte zuerst die Anlagen einem anderen Objekt zuordnen." % ("ist" if n == 1 else "sind", n, "Anlage" if n == 1 else "Anlagen"))
    if art in ("pruefung", "einsatz") and row and weg and json.loads(row["d"]).get("status") == "abgeschlossen":
        raise Fehler(409, "Abgeschlossene Protokolle werden nicht gelöscht, sondern storniert.")
    if art == "einsatz" and row and not weg:
        alt = json.loads(row["d"])
        if alt.get("status") == "abgeschlossen" and "rev" not in vom_server and zusammen is None:
            storno_pruefen(alt, felder, "Der Einsatz ist abgeschlossen und kann nicht mehr geändert werden.", json.loads(row["fv"] or "{}"), basis)
    if art == "auftrag" and row and not weg and "status" in felder and not _json(row["d"], {}).get("intern"):
        fertig, alt_a = auftrag_fertig_regel(d), _json(row["d"], {})
        if not fertig(alt_a) and fertig(dict(alt_a, status=felder["status"], archiv=None)):
            fehlt = protokolle_fehlen(d, rid, alt_a)
            if fehlt:
                raise Fehler(409, "Für den Abschluss fehlt: %s. Es wurde gelöscht und muss neu erstellt werden." % ", ".join(x.get("titel") or x["art"] for x in fehlt), {"ablegen": True})
            nach_schluss = True
        else:
            nach_schluss = False
    else:
        nach_schluss = art == "auftrag" and bool(felder.get("archiv")) and not weg
    if art in LOE_SAETZE and weg and row and not row["weg"]:
        felder = dict(felder, geloescht={"von": ich["name"], "zeit": jetzt()})
        vom_server.add("geloescht")
    seq = naechste_seq(d)
    konflikt = []
    # gekoppeltes Gerät (P2.2): je Id geführte Listen gehen in der hier zusammengeführten Fassung an den Server, mit der Basis = Stand vor
    # dieser Änderung (Prüfwerte); sonst ginge ein Eintrag verloren, den das Gerät inzwischen vom Server kennt
    alt_d = _json(row["d"], {}) if row else {}
    weiter_lb = {k: LI.basis_aus(alt_d.get(k)) for k in felder if listen_basis(aend, art, k) is not None} if cfg.get("geraet") and not weg else {}
    if row:
        dd, fv = json.loads(row["d"]), json.loads(row["fv"] or "{}")
        for k, v in felder.items():
            lb = listen_basis(aend, art, k) if fv.get(k, 0) > basis and k not in vom_server and not weg else None
            if lb is not None and isinstance(v, list):
                # je Id statt des ganzen Felds (R5: dann kein Konflikt des ganzen Felds, er höbe die Zusammenführung auf)
                v, streit = LI.liste_je_id(dd.get(k), v, lb)
                for verworfen, behalten in streit:
                    # K2.1: je Id nur der eine Eintrag; „Verworfenen übernehmen“ setzt nur ihn ein (eintragEinsetzen in abschluss.js)
                    d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                              (rid, art, k, json.dumps(verworfen, ensure_ascii=False), json.dumps(behalten, ensure_ascii=False), wer, jetzt()))
                if streit:
                    konflikt.append(k)
            elif fv.get(k, 0) > basis and dd.get(k) != v and k not in vom_server:
                konflikt.append(k)
                d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                          (rid, art, k, json.dumps(dd.get(k), ensure_ascii=False), json.dumps(v, ensure_ascii=False), wer, jetzt()))
            if v is None and k in vom_server and k != "rev":
                dd.pop(k, None)          # beim Verwerfen einer Revision: Felder, die es in der gültigen Fassung nicht gab
            else:
                dd[k] = v
            fv[k] = seq
        neu_weg = 1 if weg else (0 if wieder else row["weg"])
        anlage = dd.get("anlage") if art != "anlage" else rid
        d.execute("UPDATE daten SET d=?, v=?, fv=?, weg=?, anlage=?, von=?, zeit=? WHERE id=?",
                  (json.dumps(dd, ensure_ascii=False), seq, json.dumps(fv), neu_weg, anlage, wer, jetzt(), rid))
    else:
        dd = dict(felder)
        fv = {k: seq for k in felder}
        anlage = dd.get("anlage") if art != "anlage" else rid
        d.execute("INSERT INTO daten(id,art,d,v,fv,weg,anlage,von,zeit) VALUES(?,?,?,?,?,?,?,?,?)",
                  (rid, art, json.dumps(dd, ensure_ascii=False), seq, json.dumps(fv), 1 if weg else 0, anlage, wer, jetzt()))
    if art == "dokument" and weg and row and not row["weg"]:
        nach_dokument_weg(d, ich, dict(dd, id=rid), ich["name"])
    if art == "aufgabe" and weg and row and not row["weg"]:
        antraege_schliessen(d, "angenommen", ich["name"], ziel=rid)
    if art in ("plan", "lieferschein") and weg and row and not row["weg"]:
        mitgehen(d, art, rid, dd, ich["name"])
    if wieder:
        mitkommen(d, art, rid)
    if art == "dokument" and wieder:
        for r in d.execute("SELECT * FROM dateien WHERE bezug=? AND weg=1 AND weg_am IS NOT NULL ORDER BY zeit DESC LIMIT 1", ("dokument:" + rid,)).fetchall():
            datei_zurueck(d, r)
    if nach_schluss:
        antraege_schliessen(d, "verfallen", ich["name"], auftrag=rid)
    if art == "klaerung" and not weg and isinstance(felder.get("verlauf"), list):
        # Klärungsliste (1.6.0, Spec 4.5): jede Entscheidung (Eintrag mit „aktion“) auch im Verlauf des Servers – wer, wann, was; nur neue Einträge
        # neu = Einträge, die im bisherigen Stand noch nicht stehen (Vergleich der Einträge, nicht der Position: Geräte mit älterem Stand)
        schl = lambda e: json.dumps([e.get("datum"), e.get("von"), e.get("was"), e.get("aktion")], ensure_ascii=False) if isinstance(e, dict) else ""
        alt = {schl(e) for e in (_json(row["d"], {}).get("verlauf") or [])} if row else set()
        for e in felder["verlauf"]:
            if isinstance(e, dict) and e.get("aktion") and schl(e) not in alt:
                alt.add(schl(e))
                verlauf(wer, "Klärungsfall", "%s: %s" % (dd.get("grund") or rid, str(e.get("was") or "")))
    if not cfg.get("geraet") and not umzug:
        try:
            aenderung_protokollieren(d, wer, art, rid, alt_d, dd, bool(row and row["weg"]), bool(weg or (row and row["weg"] and not wieder)), not row)
        except Exception:      # ungewöhnliche Werte: die Änderung selbst gilt trotzdem
            log.exception("Serverprotokoll: Eintrag zu %s nicht möglich", rid)
    if cfg.get("geraet"):
        # gekoppeltes Gerät: dieselbe Änderung später dem Server vorlegen (je Id geführte Listen zusammengeführt, siehe weiter_lb)
        weiter = dict(aend, felder=dict(aend.get("felder") or {}, **{k: dd.get(k) for k in weiter_lb}), listenBasis=weiter_lb) if weiter_lb else aend
        if zusammen is not None:
            # hier erkannt (das Gerät kennt den Abschluss schon, die Oberfläche nicht): der Server erkennt es am Kennzeichen, nicht an der Basis
            weiter = dict(weiter, zweiterAbschluss=True)
        K.merken(d, weiter)
    erg = {"id": rid, "v": seq, "d": TE.fuer_sicht(dd, V) if art == "termin" else dd, "weg": weg, "konflikt": konflikt}
    if zusammen:
        erg["revision_zusammen"] = zusammen     # Hinweis für das Gerät: „… als Revision R0n zusammengeführt“
    return abgelehnt_ablegen(d, rid, art, abgelehnt, dd, wer, erg)


def import_geloescht(n):
    """Hinweis der Importe (P1.2): Einträge, die hier gelöscht sind, belebt ein Import nicht wieder (Fehler mit extra „geloescht“)."""
    if not n:
        return []
    return ["1 Eintrag ist hier gelöscht und wurde nicht wiederhergestellt." if n == 1 else "%d Einträge sind hier gelöscht und wurden nicht wiederhergestellt." % n]


NEU_FELD = "_neu"       # Konflikt „neuer Eintrag“: verworfen = alle Felder, behalten = Grund der Ablehnung
DATEI_FELD = "_datei"   # Konflikt „neue Datei“: verworfen = Angaben, behalten = Grund; der Inhalt liegt schon an seinem Platz (datei_pfad), ohne Zeile in „dateien“
AUFHEBEN_MAX = 1024 ** 3      # so viele Bytes abgelehnter Dateien hebt der Server je Absender auf; was darüber liegt, bleibt am Gerät


def datei_aufheben(d, nid, x, inhalt, wer, von, grund):
    """Datei, zu der die Berechtigung fehlt, unter Konflikte aufheben statt verwerfen (31.12.2026). x = {anlage, name, kat, bezug, meta}. → aufgehoben?"""
    if d.execute("SELECT 1 FROM dateien WHERE id=?", (nid,)).fetchone() or AD.bekannt(d, "datei", nid):
        return True          # inzwischen übernommen
    z = d.execute("SELECT von FROM konflikte WHERE datensatz=? AND feld=?", (nid, DATEI_FELD)).fetchone()
    if z:
        return z["von"] == von          # erneut gesendet; eine fremde Kennung überschreibt nichts
    if len(inhalt) + sum(int(_json(r["verworfen"], {}).get("groesse") or 0) for r in d.execute("SELECT verworfen FROM konflikte WHERE feld=? AND von=?", (DATEI_FELD, von))) > AUFHEBEN_MAX:
        return False
    datei_schreiben(datei_pfad(nid), inhalt)
    d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
              (nid, "datei", DATEI_FELD, json.dumps(dict(x, groesse=len(inhalt), wer=wer), ensure_ascii=False), json.dumps(grund, ensure_ascii=False), von, jetzt()))
    return True


def aufgehobene_dateien_entfernen(d, grenze):
    """Erledigte Konflikte „neue Datei“, deren Frist um ist: Inhalt entfernen, wenn die Datei nicht übernommen wurde."""
    for r in d.execute("SELECT datensatz FROM konflikte WHERE feld=? AND erledigt=1 AND erledigt_am<?", (DATEI_FELD, grenze)).fetchall():
        if ID_OK.match(r["datensatz"]) and not d.execute("SELECT 1 FROM dateien WHERE id=?", (r["datensatz"],)).fetchone() and not AD.bekannt(d, "datei", r["datensatz"]):
            try:
                os.remove(datei_pfad(r["datensatz"]))
            except FileNotFoundError:
                pass
            except OSError:
                log.exception("Aufgehobene Datei ließ sich nicht entfernen")


def datei_anlegen(d, nid, x, inhalt, wer):
    """Datei prüfen und ablegen (Hochladen, Übernehmen aus Konflikte). x = {anlage, name, kat, bezug, meta} → Größe vor und nach dem Verkleinern oder {}"""
    name, bezug, meta = x["name"], x["bezug"], x["meta"]
    endung = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if bezug == "vorlage:logo" and (len(inhalt) > 512 * 1024 or (endung == "svg" and re.search(rb"<script|\son\w+\s*=", inhalt, re.I))):
        raise Fehler(422, "Das Firmenlogo muss eine PNG- oder SVG-Datei bis 512 KB ohne Skripte sein.")
    plan = {}
    if meta.get("nurPdf") and inhalt[:5] != b"%PDF-":      # Pläne: nur PDF (geprüft am Dateianfang, nicht an der Endung)
        raise Fehler(422, "„%s“ ist keine PDF-Datei. Pläne werden nur als PDF angenommen." % name)
    if meta.get("klein") and inhalt[:5] == b"%PDF-":
        import pdfwandler
        kleiner = pdfwandler.pdf_verkleinern(inhalt)
        plan = {"vorher": len(inhalt), "nachher": len(kleiner) if kleiner else len(inhalt)}
        if kleiner:
            inhalt = kleiner
    datei_schreiben(datei_pfad(nid), inhalt)
    K.zustand["dateien"] = True
    kat = x["kat"] if x["kat"] in KATEGORIEN else "Sonstiges"
    meta = {k: str(v)[:300] if not isinstance(v, bool) else v for k, v in meta.items() if k in DATEI_META}
    meta.update(plan)
    anlage = x["anlage"][:64]
    d.execute("INSERT INTO dateien(id,anlage,name,endung,kat,bezug,groesse,sha,von,zeit,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
              (nid, anlage, name, endung, kat, bezug[:120], len(inhalt), hashlib.sha256(inhalt).hexdigest(), wer, jetzt(), json.dumps(meta, ensure_ascii=False)))
    if meta.get("ersetzt") and ID_OK.match(meta["ersetzt"]):   # neue Version: die bisherige gilt nicht mehr, bleibt aber erhalten
        alt = d.execute("SELECT meta FROM dateien WHERE id=? AND anlage=?", (meta["ersetzt"], anlage)).fetchone()
        if alt:
            am = _json(alt["meta"], {})
            am.update(gueltig=False, ersetztDurch=nid)
            d.execute("UPDATE dateien SET meta=? WHERE id=?", (json.dumps(am, ensure_ascii=False), meta["ersetzt"]))
    return plan


def neuen_ablegen(d, a, e, von):
    """Neuen Eintrag, den der Server als Ganzes ablehnt, vollständig unter Konflikte aufheben (30.12.2026): eine Zeile je Eintrag und Absender,
    erneut Gesendetes ergänzt sie. Ein gekoppeltes Gerät reicht ihn stattdessen an den Server weiter, dort sieht ihn der Projektleiter. → aufgehoben?"""
    if not (isinstance(a, dict) and isinstance(a.get("felder"), dict) and isinstance(a.get("id"), str) and ID_OK.match(a["id"])) or a.get("weg"):
        return False
    art = a.get("art")
    if art not in ARTEN or art == "loeschantrag" or d.execute("SELECT 1 FROM daten WHERE id=?", (a["id"],)).fetchone():
        return False
    felder = {k: v for k, v in a["felder"].items() if FELD_OK.match(str(k)) and k not in REV_FELDER}
    if not felder:
        return False
    try:
        json.dumps(felder)
    except RecursionError:      # zu tief geschachtelt: sonst scheiterte das ganze Paket
        return False
    if cfg.get("geraet") and K.nachreichen(d, dict(a, felder=felder)):
        return True
    grund = json.dumps(e.text, ensure_ascii=False)
    r = d.execute("SELECT id,verworfen FROM konflikte WHERE datensatz=? AND art=? AND feld=? AND von=? AND erledigt=0", (a["id"], art, NEU_FELD, von)).fetchone()
    if r:
        d.execute("UPDATE konflikte SET verworfen=?, behalten=?, zeit=? WHERE id=?",
                  (json.dumps(dict(_json(r["verworfen"], {}), **felder), ensure_ascii=False), grund, jetzt(), r["id"]))
    else:
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (a["id"], art, NEU_FELD, json.dumps(felder, ensure_ascii=False), grund, von, jetzt()))
    return True


def neuen_uebernehmen(d, z, ich):
    """Aufgehobenen neuen Eintrag anlegen, mit den Rechten des Übernehmenden. z = Zeile aus konflikte. Gibt es ihn inzwischen, kommen nur Felder dazu,
    die ihm fehlen. Zeilen von vor dem 30.12.2026 tragen je Feld einen Konflikt: sie gehören zusammen. Läuft in der Transaktion des Aufrufers."""
    rows = d.execute("SELECT * FROM konflikte WHERE datensatz=? AND art=? AND erledigt=0 ORDER BY id", (z["datensatz"], z["art"])).fetchall()
    row = d.execute("SELECT d,v,weg FROM daten WHERE id=?", (z["datensatz"],)).fetchone()
    if row and row["weg"]:
        raise Fehler(409, "Dieser Eintrag wurde inzwischen gelöscht.")
    if row:
        rows = [r for r in rows if r["feld"] == NEU_FELD]
    felder = {}
    for r in rows:
        try:
            w = json.loads(r["verworfen"])
        except (TypeError, ValueError):      # frühere Zeilen sind bei 200 000 Zeichen gekürzt
            continue
        if r["feld"] == NEU_FELD:
            felder.update(w)
        elif r["feld"] != "weg":
            felder[r["feld"]] = w
    vorhanden = _json(row["d"], {}) if row else {}
    felder = {k: v for k, v in felder.items() if k not in vorhanden}
    for k in VERWEIS_FELDER:
        b = felder.get(k)
        if isinstance(b, str) and b and not d.execute("SELECT 1 FROM daten WHERE id=?", (b,)).fetchone():
            o = d.execute("SELECT art FROM konflikte WHERE datensatz=? AND erledigt=0", (b,)).fetchone()
            if o:
                raise Fehler(409, "Bitte zuerst übernehmen, wozu dieser Eintrag gehört (%s, steht ebenfalls unter Konflikte)." % AR.ART_NAMEN.get(o["art"], o["art"]))
    if not row and not felder:
        raise Fehler(409, "Der aufgehobene Eintrag ist nicht lesbar.")
    if felder:
        zusammenfuehren(d, ich["name"], {"id": z["datensatz"], "art": z["art"], "basis": row["v"] if row else 0, "felder": felder}, ich)
    for r in rows:
        d.execute("UPDATE konflikte SET erledigt=1 WHERE id=?", (r["id"],))
        if not cfg.get("geraet"):
            d.execute("UPDATE konflikte SET erledigt_am=? WHERE id=?", (jetzt(), r["id"]))


def neuer_sichtbar(z, V):
    """Aufgehobener neuer Eintrag bei eingeschränkter Sicht: nur mit einer Anlage, und alle Anlagen müssen freigegeben sein."""
    f = _json(z["verworfen"], {}) if z["feld"] in (NEU_FELD, DATEI_FELD) else {}
    try:
        an = auftrag_anlagen(f)
    except TypeError:
        return False
    return z["art"] not in ("anlage", "objekt", "kunde") and bool(an) and an <= V


def aenderung_aufheben(d, a, e, von):
    """Abgelehnte Änderung an einem vorhandenen Eintrag aufheben, die sonst nur gemeldet würde (31.12.2026). Klärungsfälle und Löschanträge nicht: dort zählt
    allein der Stand des Servers. Ein gekoppeltes Gerät legt sie dem Server vor. → aufgehoben?"""
    if not isinstance(a, dict) or a.get("weg") or not a.get("felder") or e.code not in (400, 403, 409, 422) or a.get("art") in ("klaerung", "loeschantrag") or e.extra.get("geloescht"):
        return False      # geloescht: endgültig Gelöschtes oder Archiviertes bekommt keinen Inhalt zurück
    if cfg.get("geraet") and isinstance(a["felder"], dict) and isinstance(a.get("id"), str) and a.get("art") in ARTEN and all(FELD_OK.match(str(k)) for k in a["felder"]):
        try:
            if K.nachreichen(d, a):
                return True
        except RecursionError:
            return False
    return konflikt_ablegen(d, a, e, ("%s (nicht übernommen: %s)" % (von, e.text))[:300])


def konflikt_ablegen(d, a, e, von):
    """Felder einer abgelehnten Änderung als Konflikt aufheben (verworfen = Wert des Geräts, behalten = Stand des Servers), damit nichts verloren geht.
    Neue Einträge (noch kein Datensatz am Server): neuen_ablegen. e = der Fehler (nur zur Nachvollziehbarkeit im Aufruf). → steht die Eingabe unter Konflikte?"""
    if not (isinstance(a, dict) and isinstance(a.get("felder"), dict) and isinstance(a.get("id"), str) and ID_OK.match(a["id"])):
        return False
    alt = d.execute("SELECT art,d FROM daten WHERE id=?", (a["id"],)).fetchone()
    if a.get("art") == "eigennotiz" or (alt and alt["art"] == "eigennotiz"):
        return False      # Teststand mit Notizen „nur für mich“: die Konflikte sieht der Projektleiter
    if not alt or alt["art"] != a.get("art"):
        return False
    da = False
    dd = _json(alt["d"], {})
    felder = dict(a["felder"], **({"weg": True} if a.get("weg") else {}))
    for k, v in list(felder.items())[:5000]:
        if FELD_OK.match(str(k)) and k not in REV_FELDER and k not in AB_FELDER and k not in ("protokoll", "protokoll_neu") and dd.get(k) != v:
            try:
                w = json.dumps(v, ensure_ascii=False)          # ungekürzt: gekürzt ließe es sich nicht mehr übernehmen
            except RecursionError:
                continue
            da = True
            if d.execute("SELECT 1 FROM konflikte WHERE datensatz=? AND feld=? AND erledigt=0 AND von=? AND verworfen=?", (a["id"], k, von, w)).fetchone():
                continue
            d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                      (a["id"], a.get("art"), k, w, json.dumps(dd.get(k), ensure_ascii=False), von, jetzt()))
    return da


class Fehler(Exception):
    def __init__(self, code, text, extra=None):
        super().__init__(text)
        self.code, self.text, self.extra = code, text, extra or {}


# ---------------------------------------------------------------- Sicherung und Aufräumen
K.S, K.Fehler = sys.modules[__name__], Fehler
AD.S = sys.modules[__name__]
P.S, P.Fehler = sys.modules[__name__], Fehler


def sicherung_machen():
    with sicherung_sperre:
        ziel_dir = os.path.join(pfad(cfg["daten"]), "sicherung")
        name = "servicebuch-%s.db" % datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        ziel = os.path.join(ziel_dir, name)
        q = sqlite3.connect(os.path.join(pfad(cfg["daten"]), "servicebuch.db"), timeout=60)
        z = sqlite3.connect(ziel)
        try:
            q.backup(z)
        finally:
            z.close()
            q.close()
        if cfg.get("sicherung_passwort"):   # verschlüsselte Sicherung (AES-256-GCM)
            import sicherung_krypto as SK
            with open(ziel, "rb") as f:
                roh = f.read()
            with open(ziel + ".enc", "wb") as f:
                f.write(SK.sicherung_verschluesseln(roh, str(cfg["sicherung_passwort"])))
            os.remove(ziel)
            name += ".enc"
        alle = sorted(f for f in os.listdir(ziel_dir) if f.startswith("servicebuch-") and (f.endswith(".db") or f.endswith(".db.enc")))
        grenze = time.time() - int(cfg["sicherung_tage"]) * 86400
        for f in alle[:-3]:                         # die letzten drei bleiben immer
            p = os.path.join(ziel_dir, f)
            if os.path.getmtime(p) < grenze:
                os.remove(p)
        log.info("Sicherung erstellt: %s", name)
        return name


# ---------------------------------------------------------------- Sicherung an einem zweiten Ablageort (30.12.2026)
ZIEL_ORDNER = "servicebuch-sicherung"       # Unterordner, den der Server am zweiten Ablageort anlegt und pflegt
auslagern_sperre = threading.Lock()
auslagern_offen = 0                         # angestoßene, noch nicht beendete Läufe (für die Anzeige „läuft“)
LIESMICH = """BMA Servicebuch – Sicherung am zweiten Ablageort

Diesen Ordner pflegt der Server nach jeder Sicherung selbst. Bitte nichts darin ändern.

  sicherung/    Sicherungen der Datenbank (servicebuch-JJJJMMTT-HHMMSS.db; mit Sicherungs-Passwort: .db.enc)
  dateien/      Fotos, Dokumente und Pläne
  zertifikat/   Zertifikat des Servers für https (damit gekoppelte Geräte den Server wiedererkennen)
  stand.json    zuletzt gemerkter Stand (damit Geräte nach dem Wiederherstellen ihren Stand neu laden)

Wiederherstellen auf einem neuen Rechner:
  1. BMA Servicebuch installieren, aber noch nicht einrichten; den Server beenden.
  2. Im Datenordner „daten“ des Servers die Ordner dateien und zertifikat sowie stand.json durch die von hier ersetzen.
  3. Die neueste Datei aus sicherung/ als „servicebuch.db“ in den Datenordner legen
     (eine .db.enc vorher entschlüsseln: python server.py --entschluesseln <Datei>).
  4. Server starten. Die Anleitung „Server wiederherstellen“ im Programm beschreibt die Schritte ausführlich.

Nicht enthalten: die Datei einstellungen.json im Programmordner (Port, Sicherungs-Passwort) und ein eigenes Zertifikat außerhalb des Datenordners.
"""


def sicherung_ziel():
    """Zweiter Ablageort der Sicherung (Ordner auf einem anderen Laufwerk): in der Oberfläche eingetragen; '' = keiner"""
    return (meta("sicherung_ziel") or "").strip()


def sicherung_ziel_pruefen(p):
    """Eingabe der Oberfläche prüfen → bereinigter Pfad ('' = abschalten); Fehler 400 mit Begründung"""
    if not isinstance(p, str) or (p.strip() and not os.path.isabs(p.strip())):
        raise Fehler(400, "Bitte den vollständigen Pfad des Ordners angeben, zum Beispiel /mnt/sicherung oder E:\\Servicebuch.")
    p = p.strip()
    if not p:
        return ""
    p = os.path.normpath(p)[:500]
    if not os.path.isdir(p):
        raise Fehler(400, "Diesen Ordner gibt es nicht am Server (oder das Laufwerk ist nicht eingehängt). Bitte zuerst anlegen.")
    daten, echt = os.path.realpath(pfad(cfg["daten"])), os.path.realpath(p)
    if echt == daten or echt.startswith(daten + os.sep):
        raise Fehler(400, "Der zweite Ablageort darf nicht im Datenordner des Servers liegen – er soll auf einem anderen Laufwerk sein.")
    probe = os.path.join(p, ZIEL_ORDNER, ".probe")
    try:
        os.makedirs(os.path.dirname(probe), exist_ok=True)
        with open(probe, "wb") as f:
            f.write(b"x")
        os.remove(probe)
    except OSError:
        raise Fehler(400, "In diesen Ordner kann der Server nicht schreiben. Bitte dem Konto des Servers das Schreiben erlauben.")
    return p


def sicherung_ziel_info():
    """Was die Oberfläche zum zweiten Ablageort zeigt: {ordner, stand, warnung, hinweis}"""
    ordner = sicherung_ziel()
    if not ordner or cfg.get("geraet"):
        return {"ordner": "", "stand": None, "warnung": "", "hinweis": ""}
    stand = _json(meta("sicherung_ziel_stand"), {}) or None
    laeuft = auslagern_offen > 0
    warnung = hinweis = ""
    if stand and not laeuft:
        if not stand.get("ok"):
            warnung = "Zweiter Ablageort der Sicherung: " + str(stand.get("text") or "Fehler")
        elif str(stand.get("zeit") or "") < (datetime.datetime.now() - datetime.timedelta(days=2)).isoformat(timespec="seconds"):
            warnung = "Die letzte Sicherung am zweiten Ablageort ist vom %s." % ".".join(reversed(str(stand.get("zeit"))[:10].split("-")))
    try:
        if os.stat(ordner).st_dev == os.stat(pfad(cfg["daten"])).st_dev:
            hinweis = "Der Ordner liegt auf demselben Laufwerk wie die Daten des Servers. Gegen den Ausfall des Laufwerks schützt nur ein anderes."
    except OSError:
        pass
    if stand is not None or laeuft:
        stand = dict(stand or {}, laeuft=laeuft)
    return {"ordner": ordner, "stand": stand, "warnung": warnung, "hinweis": hinweis}


def _kopie(quelle, ziel):
    """Datei vollständig kopieren (erst daneben schreiben, dann umbenennen) → Größe"""
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    shutil.copyfile(quelle, ziel + ".tmp")
    os.replace(ziel + ".tmp", ziel)
    return os.path.getsize(ziel)


def _baum(ordner):
    """{Pfad relativ mit „/“: Größe} aller fertigen Dateien unter dem Ordner"""
    aus = {}
    for wurzel, _, dateien in os.walk(ordner):
        for n in dateien:
            if not n.endswith(".tmp"):
                try:
                    p = os.path.join(wurzel, n)
                    aus[os.path.relpath(p, ordner).replace(os.sep, "/")] = os.path.getsize(p)
                except OSError:
                    pass
    return aus


def sicherung_auslagern():
    """Nach einer Sicherung: Sicherungen der Datenbank, Dateien, Zertifikat und gemerkten Stand an den zweiten Ablageort bringen.
    Kopiert nur, was dort fehlt oder eine andere Größe hat. Was am Server gelöscht wurde, bleibt dort noch so lange wie die Sicherungen der
    Datenbank (sicherung_tage) und verschwindet dann. Das Ergebnis steht in meta sicherung_ziel_stand (Anzeige, Warnung)."""
    global auslagern_offen
    ordner = sicherung_ziel()
    if not ordner or cfg.get("geraet"):
        auslagern_offen = max(0, auslagern_offen - 1)
        return
    auslagern_sperre.acquire()              # ein zweiter Anstoß wartet und holt nach, was inzwischen dazukam
    beginn, kopiert, groesse, anzahl = time.time(), 0, 0, 0
    try:
        try:
            if not os.path.isdir(ordner):
                raise FileNotFoundError(ordner)
            daten, ziel = pfad(cfg["daten"]), os.path.join(ordner, ZIEL_ORDNER)
            os.makedirs(ziel, exist_ok=True)
            if os.name == "posix":
                os.chmod(ziel, 0o700)
            with open(os.path.join(ziel, "LIESMICH.txt"), "w", encoding="utf-8") as f:
                f.write(LIESMICH)
            # 1. Sicherungen der Datenbank: alle des Servers; was dort fehlt, verschwindet hier erst nach der Frist (Datum im Namen),
            #    die drei jüngsten bleiben immer – ein Datenordner ohne „sicherung“ räumt den zweiten Ort also nicht leer
            q, z = _baum(os.path.join(daten, "sicherung")), _baum(os.path.join(ziel, "sicherung"))
            for n, g in q.items():
                if z.get(n) != g:
                    groesse += _kopie(os.path.join(daten, "sicherung", n), os.path.join(ziel, "sicherung", n))
            grenze = "servicebuch-" + (datetime.date.today() - datetime.timedelta(days=int(cfg["sicherung_tage"]))).strftime("%Y%m%d")
            for n in sorted(set(z) | set(q))[:-3]:
                if n in z and n not in q and n < grenze:
                    os.remove(os.path.join(ziel, "sicherung", n))
            # 2. Dateien: was fehlt oder dort eine andere Größe hat
            q, z = _baum(os.path.join(daten, "dateien")), _baum(os.path.join(ziel, "dateien"))
            anzahl = len(q)
            for n, g in q.items():
                if z.get(n) != g:
                    groesse += _kopie(os.path.join(daten, "dateien", n), os.path.join(ziel, "dateien", n))
                    kopiert += 1
            # 3. am Server Gelöschtes: erst nach Ablauf der Frist auch dort entfernen
            merk = os.path.join(ziel, "entfernt.json")
            try:
                with open(merk, encoding="utf-8") as f:
                    entfernt = {k: str(v) for k, v in json.load(f).items()}
            except (OSError, ValueError, AttributeError):
                entfernt = {}
            heute = datetime.date.today()
            grenze = (heute - datetime.timedelta(days=int(cfg["sicherung_tage"]))).isoformat()
            for n in z:
                if n in q:
                    entfernt.pop(n, None)
                elif entfernt.setdefault(n, heute.isoformat()) <= grenze:
                    os.remove(os.path.join(ziel, "dateien", n))
                    entfernt.pop(n)
            entfernt = {k: v for k, v in entfernt.items() if k in z}
            with open(merk + ".tmp", "w", encoding="utf-8") as f:
                json.dump(entfernt, f)
            os.replace(merk + ".tmp", merk)
            # 4. Zertifikat und gemerkter Stand
            for n in _baum(os.path.join(daten, "zertifikat")):
                _kopie(os.path.join(daten, "zertifikat", n), os.path.join(ziel, "zertifikat", n))
            if os.path.exists(os.path.join(daten, "stand.json")):
                _kopie(os.path.join(daten, "stand.json"), os.path.join(ziel, "stand.json"))
            stand = {"ok": True, "text": "%d Dateien gesichert, %d davon neu kopiert (%.1f MB)" % (anzahl, kopiert, groesse / 1048576)}
        except FileNotFoundError:
            stand = {"ok": False, "text": "Der Ordner „%s“ ist nicht erreichbar (Laufwerk ausgeschaltet oder nicht eingehängt?)." % ordner}
        except OSError as e:
            stand = {"ok": False, "text": "Der Ablageort ist voll." if speicher_voll(e) else "Kopieren nach „%s“ fehlgeschlagen (%s)." % (ordner, e.strerror or type(e).__name__)}
        stand.update(zeit=jetzt(), kopiert=kopiert, dateien=anzahl, mb=round(groesse / 1048576, 1), dauer=round(time.time() - beginn, 1))
        if stand["ok"]:
            stand["zuletzt_ok"] = stand["zeit"]
        else:
            stand["zuletzt_ok"] = _json(meta("sicherung_ziel_stand"), {}).get("zuletzt_ok", "")
            log.warning("Sicherung am zweiten Ablageort: %s", stand["text"])
        meta_setzen("sicherung_ziel_stand", json.dumps(stand, ensure_ascii=False))
    except Exception:
        log.exception("Fehler bei der Sicherung am zweiten Ablageort")
    finally:
        auslagern_offen = max(0, auslagern_offen - 1)
        auslagern_sperre.release()


def auslagern_starten():
    """Sicherung am zweiten Ablageort im Hintergrund anstoßen (kann beim ersten Mal lange dauern)"""
    global auslagern_offen
    if sicherung_ziel() and not cfg.get("geraet"):
        auslagern_offen += 1
        threading.Thread(target=sicherung_auslagern, daemon=True).start()


def papierkorb_leeren():
    """Jede Nacht am Server: Papierkorb ins Archiv, bestätigte Löschungen ausführen (lib/archivdienst.py), abgelaufene Sitzungen und alten Verlauf entfernen."""
    d = db()
    AD.nachts(d)
    if not cfg.get("geraet"):
        for r in d.execute("SELECT b.name, COUNT(*) AS n FROM sitzungen s JOIN benutzer b ON b.id=s.benutzer WHERE s.ablauf<? GROUP BY b.id", (time.time(),)).fetchall():
            abmeldung_server(r["name"], r["n"], "lange nicht benutzt, abgelaufen")
        PK.kuerzen(d, protokoll_fristen(), datetime.datetime.now())
    d.execute("DELETE FROM sitzungen WHERE ablauf<?", (time.time(),))


def mail_nachweis(d, anlage, wer, auftrag, status):
    d.execute("INSERT INTO mailversand(anlage,zeit,wer,an,betreff,anhaenge,dateien,status) VALUES(?,?,?,?,?,?,?,?)",
              (anlage, jetzt(), wer, ", ".join(auftrag.get("an") or []), auftrag.get("betreff") or "", json.dumps(auftrag.get("namen") or [], ensure_ascii=False),
               json.dumps(auftrag.get("ids") or []), status))


def mail_ziel(betreff, an):
    """Mail im Serverprotokoll: Betreff und Anzahl der Empfänger; die Adressen stehen im Versandnachweis der Anlage."""
    return "%s (%s)" % (betreff or "ohne Betreff", "1 Empfänger" if len(an) == 1 else "%d Empfänger" % len(an))


def postausgang_entfernen(d, pid):
    d.execute("DELETE FROM postausgang WHERE id=?", (pid,))
    shutil.rmtree(os.path.join(pfad(cfg["daten"]), "postausgang", str(pid)), ignore_errors=True)


postausgang_sperre = threading.Lock()


def postausgang_senden(nur=None):
    """Wartende Mails erneut versuchen (alle, oder nur die eines Benutzers). Ergebnis: {gesendet, wartet, fehler}."""
    import post
    d = db()
    erg = {"gesendet": 0, "wartet": 0, "fehler": 0}
    with postausgang_sperre:
        rows = d.execute("SELECT * FROM postausgang" + (" WHERE benutzer=?" if nur else "") + " ORDER BY id", (nur,) if nur else ()).fetchall()
        for r in rows:
            c, hindert = mail_wirksam(d, r["benutzer"])
            a = _json(r["d"], {})
            if hindert:
                d.execute("UPDATE postausgang SET fehler=? WHERE id=?", (hindert if post.bereit(c) else "E-Mail-Einstellungen fehlen.", r["id"]))
                erg["fehler"] += 1
                continue
            ordner = os.path.join(pfad(cfg["daten"]), "postausgang", str(r["id"]))
            anh = []
            try:
                for i, (n, mime) in enumerate(json.loads(datei_lesen(os.path.join(ordner, "anhaenge.json")).decode("utf-8"))):
                    anh.append((n, mime, datei_lesen(os.path.join(ordner, "%d.bin" % i))))
            except (OSError, ValueError, T.TresorFehler):
                anh = []
            try:
                mail_abschicken(c, a.get("an") or [], a.get("kopie") or [], a.get("betreff") or "", a.get("text") or "", anh, c["bcc"])
            except post.MailFehler as e:
                d.execute("UPDATE postausgang SET versuche=versuche+1, fehler=? WHERE id=?", (e.text, r["id"]))
                erg["wartet" if e.netz else "fehler"] += 1
                continue
            mail_nachweis(d, r["anlage"], r["wer"], a, "gesendet")
            verlauf(r["wer"] or "", "Mail gesendet", mail_ziel(a.get("betreff"), (a.get("an") or []) + (a.get("kopie") or [])))
            postausgang_entfernen(d, r["id"])
            erg["gesendet"] += 1
    return erg


# ---------------------------------------------------------------- Updates (28.12.2026)
update_sperre = threading.Lock()
UPDATE = {}             # {"art", "ordner", "stand"}: setzt installation/installiert.py, wenn eine eigene Aufgabe mit Rechten einspielt (einspielen.py)


def update_wunsch():
    return UPD.wunsch_pruefen(dict(UPD.STANDARD, **json.loads(meta("update_wunsch") or "{}")))


def update_wunsch_gilt():
    """Ist die tägliche Suche aus, wird auch nachts nichts gesucht und eingespielt."""
    w = update_wunsch()
    return w if meta("update_suchen", "1") == "1" else dict(w, modus="melden")


def update_wunsch_setzen(**x):
    w = dict(update_wunsch(), **x)
    meta_setzen("update_wunsch", json.dumps(w))
    update_wunsch_hinterlegen()


def update_wunsch_hinterlegen():
    """Installierter Server: Wunsch für die Aufgabe mit Rechten ablegen."""
    if UPDATE:
        p = os.path.join(UPDATE["ordner"], "update-wunsch.json")
        with open(p + ".neu", "w", encoding="utf-8") as f:
            json.dump(update_wunsch_gilt(), f)
        os.replace(p + ".neu", p)


def update_art():
    if UPDATE.get("takt"):          # Docker: nur, solange der Zeitplan auf dem Docker-Rechner läuft
        try:
            return UPDATE["art"] if time.time() - os.path.getmtime(UPDATE["takt"]) < 3 * 3600 else None
        except OSError:
            return None
    return UPDATE.get("art") or ("zip" if ZU.moeglich(BASIS, cfg) else None)


def update_ergebnis():
    """Letzter Durchlauf des Einspielens."""
    if not UPDATE:
        return json.loads(meta("update_ergebnis") or "{}")
    try:
        with open(UPDATE["stand"], encoding="utf-8") as f:
            d = json.load(f)
            return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def update_zip_durchlauf():
    """ZIP-Ordner: im Hintergrund einspielen und neu starten."""
    def einspielen(info, beginnt):
        log.info("Update auf Version %s", info["version"])
        sicherung_machen()
        ZU.einspielen(info, BASIS, pfad(cfg["daten"]), VERSION, beginnt)

    alt = update_ergebnis()
    neu = UPD.durchlauf(update_wunsch_gilt(), alt, datetime.datetime.now(), VERSION, einspielen, lambda s: meta_setzen("update_ergebnis", json.dumps(s, ensure_ascii=False)))
    if neu.get("ergebnis") == "ok" and neu != alt:
        log.info("Neustart mit Version %s", neu["version"])
        schreib_sperre.acquire(timeout=30)          # laufende Speicherung abwarten; bleibt bis zum Neustart gesperrt
        ZU.neu_starten(BASIS)


def meta_setzen(k, v):
    with schreib_sperre:
        d = db()
        d.execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, str(v)))
        d.commit()


def update_stand():
    """Was der Administrator sieht. „neu“ nur, solange die freigegebene Version neuer ist als die laufende."""
    s = json.loads(meta("update_stand") or "{}")
    neu = s.get("neu")
    if neu and not UPD.neuer(neu["version"], VERSION):
        neu = None
    w, e = update_wunsch(), update_ergebnis()
    return {"version": VERSION, "bereit": bool(UPD.SCHLUESSEL), "suchen": meta("update_suchen", "1") == "1", "geprueft": s.get("geprueft"),
            "fehler": s.get("fehler"), "neu": neu, "einspielen": update_art(), "docker": UPDATE.get("art") == "docker", "wunsch": {k: w[k] for k in ("modus", "von", "bis")},
            "wartet": bool(w["jetzt"]) and w["jetzt"] != e.get("wunsch"), "ergebnis": {k: str(e.get(k) or "") for k in ("ergebnis", "version", "zeit", "text", "gescheitert")},
            "seite": "%s/releases/tag/v%s" % (UPD.HOST, neu["version"]) if neu else None}


def update_suchen():
    """Bei GitHub nach einer freigegebenen Version sehen und das Ergebnis merken. Eine schon gefundene Version bleibt bei einem Fehler stehen."""
    with update_sperre:
        s = json.loads(meta("update_stand") or "{}")
        s.update(geprueft=jetzt(), fehler=None)
        try:
            i = UPD.suchen()
            s["neu"] = {"version": i["version"], "datum": i["datum"], "neuerungen": i["neuerungen"]} if UPD.neuer(i["version"], VERSION) else None
        except UPD.KeineFreigabe:
            s["neu"] = None
        except UPD.UpdateFehler as e:
            s["fehler"] = str(e)
            log.warning("Update-Suche: %s", e)
        meta_setzen("update_stand", json.dumps(s, ensure_ascii=False))


GERAET_UPDATE = GU.Lauf(VERSION, lambda: K.m_hol("hub_version") or "" if K.gekoppelt() else None, lambda: K.gemessen())


def geraet_update(x=None):
    """Updates auf dem Laptop: Stand, dazu auf Wunsch modus auto/melden, suchen, laden, neustart."""
    L = GERAET_UPDATE
    if x is not None:
        a = x.get("aktion")
        if x.get("modus") in ("auto", "melden") and GU.EIN:
            L.modus(x["modus"])
        elif a in ("suchen", "laden") and UPD.SCHLUESSEL and (a == "suchen" or GU.EIN):
            t = threading.Thread(target=L.durchlauf, args=(True, a == "laden"), daemon=True)
            t.start()
            t.join(8 if a == "suchen" else 1)       # suchen geht schnell; beim Laden zeigt „laeuft“ den Fortschritt
        elif a == "neustart" and GU.EIN and L.stand()["lage"] == "bereit":
            if GU.EIN["art"] == "apk":
                raise Fehler(400, "In der App installiert Android die neue Version.")
            L.neustart()
        else:
            raise Fehler(400, "Unbekannte Aktion.")
    f = L.fortschritt               # vor dem Stand lesen: Ist das Laden dazwischen fertig, stimmt der Stand schon
    s = L.stand()
    neu = s["version"] if s["lage"] != "aktuell" else ""
    return {"version": VERSION, "bereit": bool(UPD.SCHLUESSEL), "art": GU.EIN.get("art"), "gekoppelt": K.gekoppelt(), "modus": s["modus"], "lage": s["lage"], "text": s["text"],
            "neu": {"version": neu, "datum": s.get("datum") or "", "neuerungen": s.get("neuerungen") or []} if neu else None, "geprueft": s.get("geprueft"),
            "laeuft": f, "geladen": L.geladen(), "groesse": s.get("groesse") or 0, "gescheitert": s["gescheitert"], "seite": "%s/releases/tag/v%s" % (UPD.HOST, neu) if neu else None}


def hintergrund():
    zuletzt = ""
    mail_zuletzt = time.time()
    geraet_ab = time.time() + 60           # erst abgleichen lassen: Der Server nennt dabei seine Version
    update_naechste = time.time() + 300 + secrets.randbelow(3300)      # nicht alle Server zur selben Minute
    while True:
        time.sleep(30)
        try:
            if time.time() - mail_zuletzt >= max(1, int(cfg.get("mail_takt_min", 5) or 5)) * 60:
                mail_zuletzt = time.time()
                if db().execute("SELECT 1 FROM postausgang LIMIT 1").fetchone() and (not cfg.get("geraet") or T.offen()):
                    postausgang_senden()
        except Exception:
            log.exception("Fehler im Postausgang")
        try:
            heute = datetime.date.today().isoformat()
            if datetime.datetime.now().strftime("%H:%M") >= cfg["sicherung_uhrzeit"] and zuletzt != heute and not cfg.get("geraet"):
                zuletzt = heute
                try:
                    verlauf("Server", "Nächtliche Sicherung", sicherung_machen())
                except Exception as e:
                    verlauf("Server", "Nächtliche Sicherung fehlgeschlagen", "%s: %s" % (type(e).__name__, e))
                    raise
                papierkorb_leeren()
                auslagern_starten()
        except Exception:
            log.exception("Fehler bei der nächtlichen Sicherung")
        try:
            if time.time() >= update_naechste and not cfg.get("geraet"):
                update_naechste = time.time() + 86400
                if UPD.SCHLUESSEL and meta("update_suchen", "1") == "1":
                    update_suchen()
        except Exception:
            log.exception("Fehler bei der Update-Suche")
        try:
            if UPD.SCHLUESSEL and cfg.get("geraet") and (GU.EIN or not cfg.get("app")) and time.time() >= geraet_ab:
                GERAET_UPDATE.durchlauf()
        except Exception:
            log.exception("Fehler beim Update des Geräts")
        try:
            if UPD.SCHLUESSEL and not UPDATE and not cfg.get("geraet") and update_art() == "zip":
                update_zip_durchlauf()
        except Exception:
            log.exception("Fehler beim Update")


HTTPS_DATEI = []    # Pfad des Zertifikats
HTTPS = {}          # {"port", "fp"}: https des Servers (Zertifikat aus den Einstellungen oder selbst erzeugt)


def zertifikat_bereit():
    """Zertifikat für https: aus den Einstellungen, sonst ein eigenes in daten/zertifikat (selbst signiert, 10 Jahre; erzeugt mit dem Paket
    cryptography, dem Programm openssl oder lib/zertifikat.py). → (crt, key, Fingerabdruck SHA-256) oder None, wenn keins zur Hand ist."""
    if cfg.get("zertifikat") and cfg.get("schluessel"):
        crt, key = pfad(cfg["zertifikat"]), pfad(cfg["schluessel"])
    else:
        ordner = os.path.join(pfad(cfg["daten"]), "zertifikat")
        os.makedirs(ordner, exist_ok=True)
        crt, key = os.path.join(ordner, "server.crt"), os.path.join(ordner, "server.key")
        if not (os.path.exists(crt) and os.path.exists(key)) and not zertifikat_erzeugen(crt, key):
            return None
    try:
        with open(crt, encoding="ascii") as f:
            fp = hashlib.sha256(ssl.PEM_cert_to_DER_cert(f.read())).hexdigest()
    except (OSError, ValueError):
        return None
    return crt, key, fp


def zertifikat_erzeugen(crt, key):
    import socket as so
    name = so.gethostname() or "servicebuch"
    try:
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.x509.oid import NameOID
        import ipaddress
        k = ec.generate_private_key(ec.SECP256R1())
        n = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "BMA Servicebuch " + name)])
        alt = [x509.DNSName(name), x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]
        jetzt_ = datetime.datetime.now(datetime.timezone.utc)
        c = (x509.CertificateBuilder().subject_name(n).issuer_name(n).public_key(k.public_key()).serial_number(x509.random_serial_number())
             .not_valid_before(jetzt_ - datetime.timedelta(days=1)).not_valid_after(jetzt_ + datetime.timedelta(days=3650))
             .add_extension(x509.SubjectAlternativeName(alt), critical=False).sign(k, hashes.SHA256()))
        with open(key, "wb") as f:
            f.write(k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        with open(crt, "wb") as f:
            f.write(c.public_bytes(serialization.Encoding.PEM))
        return True
    except Exception:
        pass
    exe = shutil.which("openssl")
    if exe:
        import subprocess
        try:
            subprocess.run([exe, "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-keyout", key, "-out", crt,
                            "-days", "3650", "-subj", "/CN=BMA Servicebuch %s" % name, "-addext", "subjectAltName=DNS:%s,DNS:localhost,IP:127.0.0.1" % name], check=True, capture_output=True, timeout=60)
            return os.path.exists(crt) and os.path.exists(key)
        except (OSError, subprocess.SubprocessError):
            pass
    try:                                 # ohne Zusatzpaket und ohne openssl (seit 28.12.2026: https ist Pflicht)
        import zertifikat
        c, k = zertifikat.erzeugen("BMA Servicebuch " + name, [x for x in (name, "localhost") if x.isascii()], ["127.0.0.1"])
        for datei, text in ((key, k), (crt, c)):
            with open(datei, "w", encoding="ascii") as f:
                f.write(text)
        return True
    except (OSError, ValueError):
        log.exception("Kein Zertifikat für https: %s ist nicht beschreibbar", os.path.dirname(crt))
        return False


def eigene_adressen(host):
    """(Adressen, Name, Hinweis): unter welchen Adressen Geräte diesen Server erreichen. host = Host-Kopfzeile der Anfrage."""
    import socket as so
    name, adr = so.gethostname(), []
    if cfg.get("container"):          # die eigenen Adressen des Containers erreicht kein Gerät: eingestellte Adresse, sonst die, über die der Browser kommt
        a = cfg.get("aussen_adresse") or re.sub(r":\d*$", "", host)
        if a and a not in ("localhost", "[::1]") and not a.startswith("127."):
            return [a], a, ""
        return [], name, ("Der Server läuft in Docker und kennt seine Adresse im Netz nicht. Bitte SB_ADRESSE in der Datei .env eintragen "
                          "oder das Servicebuch über die IP-Adresse des Rechners statt über localhost öffnen.")
    try:
        for i in so.getaddrinfo(name, None, so.AF_INET):
            if not i[4][0].startswith("127.") and i[4][0] not in adr:
                adr.append(i[4][0])
    except OSError:
        pass
    try:
        with so.socket(so.AF_INET, so.SOCK_DGRAM) as x:
            x.connect(("10.255.255.255", 1))
            if x.getsockname()[0] not in adr and not x.getsockname()[0].startswith("127."):
                adr.insert(0, x.getsockname()[0])
    except OSError:
        pass
    return adr, name, ""


SPEICHER_VOLL = "Der Speicher dieses Rechners ist voll. Die Änderung wurde nicht gespeichert. Bitte Platz schaffen (Administrator) und es erneut versuchen."


def speicher_voll(e):
    """Schreiben gescheitert, weil der Datenträger voll ist (auch Kontingent oder Größengrenze)?"""
    import errno
    if isinstance(e, OSError) and e.errno in (errno.ENOSPC, errno.EDQUOT, errno.EFBIG):
        return True
    return isinstance(e, sqlite3.Error) and ("disk is full" in str(e).lower() or "disk i/o error" in str(e).lower() and frei_mb() < 1)


def frei_mb():
    try:
        return shutil.disk_usage(pfad(cfg["daten"])).free / 1048576
    except OSError:
        return 1e9


def stand_pfad():
    return os.path.join(pfad(cfg["daten"]), "stand.json")


def stand_merken():
    """Kennung und erreichten Stand (seq) neben der Datenbank festhalten – nur bereits gespeicherte Stände, daher nie höher als die Datenbank."""
    try:
        x = {"kennung": meta("kennung"), "seq": int(meta("seq", "0"))}
        with open(stand_pfad() + ".tmp", "w", encoding="utf-8") as f:
            json.dump(x, f)
        os.replace(stand_pfad() + ".tmp", stand_pfad())
    except (OSError, ValueError, sqlite3.Error):
        log.exception("Stand nicht gemerkt")


def stand_pruefen():
    """Beim Start des Servers: Liegt die Datenbank hinter dem zuletzt gemerkten Stand, wurde eine Sicherung zurückgespielt. Dann bekommt der Server
    eine neue Kennung – gekoppelte Geräte und Browser laden daraufhin seinen Stand vollständig neu, statt an einem höheren Stand weiterzumachen."""
    try:
        with open(stand_pfad(), encoding="utf-8") as f:
            x = json.load(f)
    except (OSError, ValueError):
        return False
    seq = int(meta("seq", "0"))
    if x.get("kennung") == meta("kennung") and seq < int(x.get("seq") or 0):
        neu = secrets.token_hex(8)
        db().execute("UPDATE meta SET v=? WHERE k='kennung'", (neu,))
        verlauf("Server", "Wiederherstellung erkannt", "Stand %d statt %d – neue Serverkennung, Geräte laden den Stand neu" % (seq, int(x["seq"])))
        log.warning("Datenbank liegt hinter dem gemerkten Stand (%s < %s): Sicherung zurückgespielt, neue Kennung %s", seq, x["seq"], neu)
        return True
    return False


rueckstand_zuletzt = 0.0


def rueckstand_pruefen(kennung, seit):
    """Ein Gerät oder Browser nennt einen Stand, den diese Datenbank nie erreicht hat (gleiche Kennung, seit > seq): Dann wurde eine ältere
    Datenbank zurückgespielt, ohne dass der Server es beim Start merken konnte (z. B. Datenordner aus einer Dateisicherung, neuer Rechner).
    Der Server bekommt eine neue Kennung – alle Geräte und Browser laden seinen Stand daraufhin neu, statt an ihrem höheren Stand weiterzumachen
    und Änderungen zu verpassen. Höchstens einmal in zehn Minuten. → True, wenn die Kennung gewechselt hat."""
    global rueckstand_zuletzt
    if cfg.get("geraet") or not kennung or not isinstance(seit, int) or isinstance(seit, bool):
        return False
    with schreib_sperre:
        seq = int(meta("seq", "0"))
        if kennung != meta("kennung") or seit <= seq or time.time() - rueckstand_zuletzt < 600:
            return False
        rueckstand_zuletzt = time.time()
        neu = secrets.token_hex(8)
        db().execute("UPDATE meta SET v=? WHERE k='kennung'", (neu,))
        verlauf("Server", "Wiederherstellung erkannt", "Ein Gerät kennt Stand %d, die Datenbank nur %d – neue Serverkennung, Geräte laden den Stand neu" % (seit, seq))
        log.warning("Ein Gerät kennt Stand %s, die Datenbank nur %s: ältere Datenbank zurückgespielt, neue Kennung %s", seit, seq, neu)
    stand_merken()
    return True


def stand_takt():
    while True:
        time.sleep(5)
        stand_merken()


def datei_pfad(fid):
    return os.path.join(pfad(cfg["daten"]), "dateien", fid[:2], fid)


# ---------------------------------------------------------------- HTTP
class Handler(BaseHTTPRequestHandler):
    server_version = "BMA-Servicebuch"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    REST_MAX = 65536      # so viel ungelesener Anfrageinhalt wird verworfen; darüber endet die Verbindung
    rest = 0              # noch nicht gelesene Bytes der laufenden Anfrage

    def log_message(self, f, *a):
        pass

    # --- Antworten
    def antwort(self, code, daten=None, typ="application/json; charset=utf-8", extra=None):
        if isinstance(daten, (dict, list)):
            body = json.dumps(daten, ensure_ascii=False).encode("utf-8")
        elif isinstance(daten, str):
            body = daten.encode("utf-8")
        else:
            body = daten or b""
        self.wartezeit(WARTEZEIT_SENDEN)
        gepackt = self.nimmt_gzip(typ, len(body))
        if gepackt:
            body = gzip.compress(body, 5, mtime=0)
        self.send_response(code)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(body)))
        if gepackt:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        if self.rest > self.REST_MAX:
            self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def nimmt_gzip(self, typ, laenge):
        """Text ab PACK_AB Bytes, wenn der Aufrufer gzip annimmt (ältere Geräte nennen es nicht und bekommen die Antwort wie bisher)."""
        return (laenge >= PACK_AB and typ.split(";")[0].strip().lower() in PACK_TYPEN
                and bool(re.search(r"(^|,)\s*gzip\s*(,|$)", (self.headers.get("Accept-Encoding") or "").lower())))

    def antwort_datei(self, p, name, typ):
        """Große Datei in Stücken senden, ohne sie ganz in den Speicher zu nehmen."""
        self.wartezeit(WARTEZEIT_SENDEN)
        self.send_response(200)
        for k, v in (("Content-Type", typ), ("Content-Length", str(os.path.getsize(p))), ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                     ("Cache-Control", "no-store"), ("Content-Disposition", "attachment; filename*=UTF-8''" + quote(name))):
            self.send_header(k, v)
        self.end_headers()
        with open(p, "rb") as f:
            shutil.copyfileobj(f, self.wfile, 1 << 20)

    def body(self, limit):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise Fehler(400, "Ungültige Länge.")
        if n > limit:
            raise Fehler(413, "Die Datei ist zu groß (höchstens %d MB)." % (limit // 1048576))
        self.rest = 0
        return self.rfile.read(n) if n else b""

    def rest_verwerfen(self):
        """Anfrageinhalt, den die Schnittstelle nicht gelesen hat, aus der offenen Verbindung nehmen – sonst beginnt die nächste Anfrage mit ihm („{}GET“ → 501)."""
        n, self.rest = self.rest, 0
        try:
            if n > self.REST_MAX:
                self.close_connection = True
            elif n:
                self.rfile.read(n)
        except OSError:
            self.close_connection = True

    def json_body(self, limit=64 * 1048576):
        b = self.body(limit)
        try:
            x = json.loads(b.decode("utf-8") or "{}")
        except (ValueError, UnicodeDecodeError, RecursionError):     # RecursionError: sehr tief geschachtelt
            raise Fehler(400, "Ungültige Daten.")
        if not isinstance(x, dict):   # alle Schnittstellen erwarten ein JSON-Objekt
            raise Fehler(400, "Ungültige Daten.")
        return x

    def ip(self):
        return self.client_address[0]

    def anmelde_adresse(self):
        """→ (Adresse, am Server-PC selbst?) für die Zählung der Fehlversuche. Hinter einem Reverse-Proxy auf demselben Rechner zählt die Adresse, die
        er zuletzt angehängt hat; solche Anfragen und die über Bluetooth gelten nie als „am Server-PC“."""
        ip = self.ip()
        if ip not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
            return ip, False
        fern = (self.headers.get("X-Forwarded-For") or self.headers.get("X-Real-IP") or "").split(",")[-1].strip()
        if fern:
            return (fern if AS.adresse_ok(fern) else ip), False
        return ip, not (getattr(self, "bt", False) or any(self.headers.get(k) for k in ("X-Forwarded-Proto", "X-Forwarded-Host", "Forwarded", "Via")))

    # --- Anmeldung
    def ich(self, pflicht=True):
        t = self.headers.get("Authorization", "")
        if t.startswith("Geraet ") and not cfg.get("geraet"):
            return K.geraet_ich(db(), t[7:].strip())      # gekoppeltes Gerät: gilt wie das gebundene Konto, aber nur für den Abgleich (siehe api)
        if t.startswith("Bearer ") and cfg.get("geraet"):
            K.frist_pruefen()
            if not T.offen():         # Daten verschlossen (Sperrfrist, Sperre, Neustart): Sitzungen gelten nicht mehr
                db().execute("DELETE FROM sitzungen")
                if pflicht:
                    raise Fehler(401, "Die Sperrfrist ist abgelaufen: Seit dem letzten Kontakt mit dem Server ist zu viel Zeit vergangen. Die Daten bleiben verschlüsselt, bis du dich "
                                      "mit Verbindung zum Server neu anmeldest." if K.frist_abgelaufen() else "Bitte anmelden.", {"frist": K.frist_abgelaufen()})
                return None
        if t.startswith("Bearer "):
            h = hashlib.sha256(t[7:].strip().encode()).hexdigest()
            d = db()
            r = d.execute("SELECT s.h, s.ablauf, s.zuletzt, s.loeschen, b.* FROM sitzungen s JOIN benutzer b ON b.id=s.benutzer WHERE s.h=?", (h,)).fetchone()
            if r and r["loeschen"]:
                d.execute("DELETE FROM sitzungen WHERE h=?", (h,))
                verlauf(r["name"], "Gerät gelöscht (Fernlöschung ausgeführt)", "")
                raise Fehler(410, "Dieses Gerät wurde vom Administrator abgemeldet. Die Daten auf diesem Gerät werden gelöscht.", {"loeschen": True})
            if r and r["ablauf"] > time.time() and r["aktiv"]:
                dauer = int(cfg["sitzung_tage"]) * 86400
                ruht = time.time() - (r["ablauf"] - dauer)        # Sekunden seit dem gemerkten letzten Kontakt (der Ablauf wird mit jedem Kontakt neu gesetzt)
                m = 0 if cfg.get("geraet") else abmelden_min(r)   # Vorgabe „Automatisch abmelden“ gilt auch am Server (30.12.2026); auf dem Gerät übernimmt das die Oberfläche
                if m and ruht > m * 60:
                    # Nur diese Sitzung endet: Konto und Daten bleiben, neu anmelden genügt; gekoppelte Geräte (Anmeldung „Geraet“) betrifft das nicht.
                    d.execute("DELETE FROM sitzungen WHERE h=?", (h,))
                    abmeldung_server(r["name"], 1, "nach %s ohne Kontakt" % abmelden_text(m))
                    if pflicht:
                        raise Fehler(401, "Nach %s ohne Kontakt zum Server abgemeldet (Vorgabe des Administrators). Bitte neu anmelden." % abmelden_text(m), {"leerlauf": m})
                    return None
                if ruht > (30 if m else 600):                     # mit Vorgabe den Kontakt öfter merken, sonst wie bisher alle 10 Minuten
                    d.execute("UPDATE sitzungen SET zuletzt=?, ablauf=? WHERE h=?", (jetzt(), time.time() + dauer, h))
                return dict(r)
        if pflicht:
            raise Fehler(401, "Bitte anmelden.")
        return None

    def darf(self, ich, stufe):
        if STUFE[ich["rolle"]] < stufe:
            raise Fehler(403, "Dafür brauchst du die Rolle %s." % STUFEN_NAME[stufe])

    def darf_recht(self, ich, recht, voll=False):
        """Verwaltungsrecht (VERW_RECHTE) nötig; voll = zusätzlich uneingeschränkte Sicht (Export und Import betreffen alle Daten)."""
        if not darf_verw(ich, recht):
            raise Fehler(403, "Dafür fehlt dir das Recht „%s“ (Einstellungen › Benutzer & Rechte › Rechte)." % VERW_RECHTE[recht])
        if voll and sicht(db(), ich) is not None:
            raise Fehler(403, "Dafür brauchst du die Sicht auf alle Anlagen.")

    # --- Verteilung
    def do_GET(self):
        self.tun("GET")

    def do_HEAD(self):
        self.tun("GET")

    def do_POST(self):
        self.tun("POST")

    def do_PUT(self):
        self.tun("PUT")

    def do_DELETE(self):
        self.tun("DELETE")

    def handle_one_request(self):
        """Wartezeiten je Abschnitt: kurz für Anfragezeile und Kopfzeilen (auch im Leerlauf einer offenen Verbindung), länger für Pausen im
        Inhalt (Hochladen über langsame Leitungen), lang für die Antwort (große Dateien)."""
        self.wartezeit(float(cfg.get("wartezeit_kopf") or 30))
        super().handle_one_request()

    def wartezeit(self, sek):
        try:
            self.connection.settimeout(sek)
        except OSError:
            pass

    def tun(self, m):
        self.wartezeit(WARTEZEIT_INHALT)
        try:
            self.rest = max(0, int(self.headers.get("Content-Length") or 0))
        except ValueError:
            self.rest = self.REST_MAX + 1      # Länge unbekannt: Verbindung danach beenden
        try:
            self.bearbeiten(m)
        finally:
            self.rest_verwerfen()

    def bearbeiten(self, m):
        u = urlparse(self.path)
        p, q = unquote(u.path), parse_qs(u.query)
        self.bt = btbruecke.ueber_bluetooth(self.headers.get("X-SB-Weg"))      # Anfrage kam über die Bluetooth-Brücke (Server bzw. Partner-Brücke am Laptop)
        try:
            if cfg.get("geraet") and self.bt and not (p == "/api/status" or p.startswith("/api/partner/")):
                raise Fehler(403, "Über Bluetooth nimmt dieses Gerät nur die verbundene App an.")     # Partnerabgleich (21.12.2026)
            if cfg.get("geraet") and (self.headers.get("Host") or "").split(":")[0] not in ("127.0.0.1", "localhost", "[::1]"):
                raise Fehler(403, "Dieses Servicebuch ist nur auf dem Gerät selbst erreichbar.")      # schützt vor Aufrufen fremder Webseiten über einen Namen
            if cfg.get("geraet") and (p.startswith("/geraet/") or p.startswith("/api/")) and not self.eigene_seite():
                raise Fehler(403, "Diese Anfrage kommt nicht von der Oberfläche des Servicebuchs auf diesem Gerät.")
            if cfg.get("lokal_token") and (p.startswith("/geraet/") or (p.startswith("/api/") and p != "/api/status")) \
                    and not hmac.compare_digest(self.headers.get("X-SB-Lokal") or "", cfg["lokal_token"]):
                raise Fehler(403, "Nur die App selbst spricht das Servicebuch auf diesem Gerät an.")     # andere Apps erreichen 127.0.0.1 ebenfalls
            if not cfg.get("geraet") and not self.verschluesselt() and self.nur_https(m, p):
                return
            if p.startswith("/api/"):
                self.api(m, p[5:].strip("/"), q)
            elif p.startswith("/geraet/") and cfg.get("geraet"):
                K.geraet_offen(self, m, p[8:].strip("/"))   # Status und Koppeln – nur auf dem Gerät selbst erreichbar (127.0.0.1)
            elif m == "GET" and p == "/geraet/status":
                self.antwort(200, {"geraet": False})      # die Oberfläche fragt, ob sie auf einem gekoppelten Gerät läuft (geraet.py, Android-App)
            elif m == "GET" and p == "/servicebuch.crt" and HTTPS:      # öffentlicher Teil des Zertifikats, um ihm im Browser zu vertrauen
                with open(HTTPS_DATEI[0], "rb") as f:
                    self.antwort(200, f.read(), "application/x-x509-ca-cert")
            elif m == "GET":
                self.statisch(p)
            else:
                raise Fehler(405, "Nicht erlaubt.")
        except Fehler as e:
            self.antwort(e.code, dict({"fehler": e.text}, **e.extra))
        except (BrokenPipeError, ConnectionResetError):
            pass
        except TimeoutError:                 # Inhalt kam nicht weiter oder die Antwort wurde nicht abgenommen
            self.close_connection = True
        except (T.TresorZu, sqlite3.OperationalError) as e:
            if cfg.get("geraet") and not T.offen():      # Zugriff auf verschlüsselte Inhalte ohne geöffneten Schlüssel
                return self.antwort(401, {"fehler": "Die Daten dieses Geräts sind verschlossen. Bitte anmelden."})
            log.exception("Fehler bei %s %s", m, p)
            if speicher_voll(e):
                return self.antwort(507, {"fehler": SPEICHER_VOLL})
            self.antwort(500, {"fehler": "Interner Fehler am Server (siehe daten/server.log)." if not isinstance(e, T.TresorZu) else str(e)})
        except Exception as e:
            log.exception("Fehler bei %s %s", m, p)
            try:
                if speicher_voll(e):
                    self.antwort(507, {"fehler": SPEICHER_VOLL})
                else:
                    self.antwort(500, {"fehler": "Interner Fehler am Server (siehe daten/server.log)."})
            except Exception:
                pass

    def eigene_seite(self):
        """Gerät: Stammt die Anfrage einer Webseite von der Oberfläche dieses Geräts? Browser nennen die Herkunft (Origin, Sec-Fetch-Site);
        eine andere Seite im selben Browser bekommt keine Antwort von /api und /geraet. Programme ohne diese Angaben (Abgleich mit der App,
        Installation, Bluetooth-Brücke) sind keine Webseiten und nicht betroffen."""
        sfs = (self.headers.get("Sec-Fetch-Site") or "").strip().lower()
        if sfs and sfs not in ("same-origin", "none"):
            return False
        o = (self.headers.get("Origin") or "").strip().lower()
        hier = (self.headers.get("Host") or "").strip().lower()
        return not o or o in ("http://" + hier, "https://" + hier)

    # --- https ist Pflicht (Vorgabe 28.12.2026)
    def verschluesselt(self):
        """Kann unterwegs niemand mitlesen? https; Anfragen dieses Rechners selbst (localhost, Bluetooth-Brücke); vorgeschalteter Reverse-Proxy mit https."""
        return (isinstance(self.connection, ssl.SSLSocket) or self.client_address[0].startswith("127.")
                or (self.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower() == "https")

    def https_port(self):
        """https-Port aus Sicht des Aufrufers: Jeder Port nimmt http und https an – also gilt der, über den er gerade fragt (auch hinter
        einer Portweiterleitung oder Docker; Port 8443 kann in der Firewall gesperrt sein)."""
        if not HTTPS:
            return None
        try:
            return urlparse("//" + (self.headers.get("Host") or "")).port or 80
        except ValueError:
            return HTTPS["port"]

    def nur_https(self, m, p):
        """Unverschlüsselte Anfrage aus dem Netz. True = beantwortet; False = harmlos, weiter wie sonst (Programmdateien, Status und die
        Stammdaten, mit denen ein noch über http gekoppeltes Gerät von https erfährt und umsteigt)."""
        if p == "/api/status" or (p == "/api/hub/stamm" and m == "GET" and self.headers.get("Authorization", "").startswith("Geraet ")):
            return False
        if m == "GET" and p in ("", "/", "/index.html"):
            self.statisch("/umzug.html")          # leitet auf https um; sichert vorher, was in diesem Browser noch nicht gesendet ist
            return True
        if m == "GET" and not p.startswith("/api/"):
            return False
        ziel = "https://%s" % re.sub(r"[^A-Za-z0-9.:\[\]\-]", "", self.headers.get("Host") or "")
        raise Fehler(426, "Der Server nimmt nur noch verschlüsselte Verbindungen an. Bitte %s verwenden – in der App mit dem QR-Code koppeln." % ziel, {"https": ziel})

    def bt_grenzen(self, m, a, teile, q):
        """Grenzen für Anfragen über die Bluetooth-Brücke (seit 1.5.2 am Server durchgesetzt): Status und Koppeln; sonst nur gekoppelte Geräte
        auf ihren Schnittstellen; der Abgleich liefert von selbst nur Stammdaten (sonst je Anlage auf Anforderung); Dateien bis 100 KB."""
        if a == "status" or (a == "hub" and teile[1:] in (["koppeln"], ["anfrage"], ["abholen"])):
            return
        if not self.headers.get("Authorization", "").startswith("Geraet ") or a not in ("hub", "sync", "dateien", "qr", "daten"):
            raise Fehler(403, "Über Bluetooth nur für gekoppelte Geräte und ihren Abgleich.")
        if a == "sync" and m == "GET" and (q.get("nur") or [""])[0] not in ("stamm", "keine"):
            q["nur"] = ["stamm"]
        groesse = 0
        if a == "dateien" and m == "POST":
            try:
                groesse = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                groesse = 0
        elif a == "dateien" and m == "GET" and len(teile) > 1 and ID_OK.match(teile[1]):
            r = db().execute("SELECT groesse FROM dateien WHERE id=?", (teile[1],)).fetchone()
            groesse = int(r["groesse"] or 0) if r else 0
        if groesse > K.BT_DATEI_MAX:
            raise Fehler(413, "Dateien über %d KB (Bilder, PDFs) gehen nur über das Netzwerk." % (K.BT_DATEI_MAX // 1024))

    def statisch(self, p):
        web = os.path.realpath(pfad(cfg["web"]))
        if p in ("", "/"):
            p = "/index.html"
        ziel = os.path.realpath(os.path.join(web, p.lstrip("/")))
        if not ziel.startswith(web + os.sep) or not os.path.isfile(ziel):
            raise Fehler(404, "Nicht gefunden.")
        typ = TYPEN_WEB.get(os.path.splitext(ziel)[1].lower()) or mimetypes.guess_type(ziel)[0] or "application/octet-stream"
        st = os.stat(ziel)
        e = STATISCH.get(ziel)
        if not e or e[0] != st.st_mtime_ns or e[1] != st.st_size:
            with open(ziel, "rb") as f:
                inhalt = f.read()
            packbar = len(inhalt) >= PACK_AB and typ.split(";")[0].strip().lower() in PACK_TYPEN
            e = (st.st_mtime_ns, st.st_size, 'W/"%s"' % hashlib.sha256(inhalt).hexdigest()[:24], inhalt, gzip.compress(inhalt, 6, mtime=0) if packbar else None)
            if len(inhalt) <= 4 * 1048576:
                STATISCH[ziel] = e
        etag, inhalt = e[2], e[3]
        extra = {"Cache-Control": "no-cache", "ETag": etag}       # no-cache: der Browser fragt jedes Mal nach, bekommt Unverändertes aber nicht erneut (304)
        if e[4] is not None:
            extra["Vary"] = "Accept-Encoding"
        if etag in [x.strip() for x in (self.headers.get("If-None-Match") or "").split(",")]:
            self.send_response(304)
            for k, v in extra.items():
                self.send_header(k, v)
            self.end_headers()
            return
        if e[4] is not None and self.nimmt_gzip(typ, len(inhalt)):
            inhalt = e[4]
            extra["Content-Encoding"] = "gzip"
        if ziel.endswith(".html"):
            extra["Content-Security-Policy"] = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
                                                "script-src 'self' 'wasm-unsafe-eval'; media-src 'self' blob:; connect-src 'self' http://127.0.0.1:8765 http://localhost:8765; "
                                                "frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
            extra["X-Frame-Options"] = "DENY"
        self.wartezeit(WARTEZEIT_SENDEN)
        self.send_response(200)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(inhalt)))
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in extra.items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(inhalt)

    def api(self, m, p, q):
        teile = p.split("/")
        a = teile[0]
        if a == "status" and m == "GET":
            n = db().execute("SELECT COUNT(*) FROM benutzer").fetchone()[0]
            return self.antwort(200, {"app": "BMA Servicebuch", "version": VERSION, "eingerichtet": n > 0, "kennung": meta("kennung"),
                                      "registrierung": not cfg.get("geraet") and bool(vorgaben_server(db()).get("registrierung")), "geraet": bool(cfg.get("geraet")), "https": self.https_port()})     # https: Port für Geräte, die über http anklopfen
        ger = bool(cfg.get("geraet"))
        if ger and a == "partner":
            return P.api(self, m, teile[1:], q)          # App ↔ Laptop: nur über die Partner-Brücke, mit Partner-Kennwort
        if getattr(self, "bt", False) and not ger:
            self.bt_grenzen(m, a, teile, q)
        if ger and (a in ("hub", "kopplung", "registrieren") or (a == "einrichten" and K.gekoppelt())):
            raise Fehler(409, "Das geht nur am Server, nicht auf einem gekoppelten Gerät.")
        if a == "hub" and teile[1:] == ["koppeln"] and m == "POST":
            return K.host_koppeln(self)
        if a == "hub" and teile[1:] in (["anfrage"], ["abholen"]):
            return K.host_offen(self, m, teile[1])
        if a == "registrieren" and m == "POST":
            return self.registrieren()
        if a == "einrichten" and m == "POST":
            return self.einrichten()
        if a == "anmelden" and m == "POST":
            return self.anmelden()
        ich = self.ich()
        if ich.get("hub"):         # Anfrage eines gekoppelten Geräts: nur Abgleich, Dateien, Kennungssuche und die Geräte-Schnittstellen
            if a == "hub":
                return K.host_hub(self, m, teile[1:], q, ich)
            if a not in ("sync", "dateien", "qr", "daten"):
                raise Fehler(403, "Für gekoppelte Geräte nicht vorgesehen.")
            if ich.get("hub_art") == "status":
                raise Fehler(403, "Mit dem Status-Kennwort des Geräts nicht erlaubt.")
        elif a == "hub":
            raise Fehler(403, "Nur für gekoppelte Geräte.")
        if a == "kopplung":
            return K.host_kopplung(self, m, teile[1:], q, ich)
        if a == "geraet" and ger:
            return K.geraet_api(self, m, teile[1:], q, ich)
        if ger and K.gekoppelt() and ((a == "benutzer" and m != "GET") or a == "import"):
            raise Fehler(409, "Benutzer, Rollen und Übernahmen aus anderen Programmen führt der Server. Bitte dort ändern – dieses Gerät übernimmt es beim nächsten Abgleich.")
        if a == "abmelden" and m == "POST":
            g = db().execute("SELECT geraet FROM sitzungen WHERE h=?", (ich["h"],)).fetchone()
            db().execute("DELETE FROM sitzungen WHERE h=?", (ich["h"],))
            if not ger:
                verlauf(ich["name"], "Abmeldung", (g["geraet"] if g else "") or "")
            if ger:
                K.abgemeldet()
            return self.antwort(200, {"ok": True})
        if a == "ich" and m == "GET":
            import pdfwandler
            return self.antwort(200, {"benutzer": benutzer_info(ich), "offline_tage": offline_tage(ich), "taetigkeiten": TAETIGKEITEN, "dokRechte": {"namen": DOK_RECHT_NAMEN, "vorgabe": DOK_RECHTE},
                                      "server": {"pdf": bool(pdfwandler.verfuegbar()), "pdf_klein": bool(pdfwandler.gs_pfad()), "rev_gruende": REV_GRUENDE, "papierkorb_tage": papierkorb_tage(db()), "geraet": ger}})
        if a == "passwort" and m == "POST":
            return self.passwort(ich)
        if a == "browser" and m == "POST" and not ger:      # vor dem Update angemeldet: dieser Browser gilt ab jetzt als bekannt
            return self.antwort(200, {"browser": SCHUTZ.browser_merken(ich["id"], str(self.json_body(4096).get("browser") or ""))[0]})
        if ich["wechseln"]:
            raise Fehler(403, "Bitte zuerst ein eigenes Passwort festlegen.", {"wechseln": True})
        if a == "sync":
            return self.sync_holen(q, ich) if m == "GET" else self.sync_senden(ich, q)
        if a == "daten" and m == "GET" and len(teile) > 1 and ID_OK.match(teile[1]):
            d = db()
            r = d.execute("SELECT id,art,d,v,weg,anlage FROM daten WHERE id=?", (teile[1],)).fetchone()
            if r:
                V = sicht(d, ich)   # Einschränkungen wie im Abgleich: Unsichtbares gilt als nicht vorhanden
                if nicht_ausgeben(r) or (r["art"] == "klaerung" and not klaerung_sichtbar(ich, V)):
                    r = None
                elif V is not None:
                    ob, ku = sicht_filter(d, V, ich)
                    a = r["art"]
                    if (a == "anlage" and r["id"] not in V) or (a == "objekt" and r["id"] not in ob) or (a == "kunde" and r["id"] not in ku) \
                            or (a not in ("anlage", "objekt", "kunde") and r["anlage"] and r["anlage"] not in V and not sichtbar_mehrfach(r, V)) \
                            or (a == "stammvorschlag" and not stammvorschlag_sichtbar(_json(r["d"], {}), V, ob, ku)):
                        r = None
            if not r:
                return self.antwort(200, {"id": teile[1], "fehlt": True})
            return self.antwort(200, {"id": r["id"], "art": r["art"], "d": TE.fuer_sicht(json.loads(r["d"]), V) if r["art"] == "termin" else json.loads(r["d"]), "v": r["v"], "weg": bool(r["weg"])})
        if a == "techniker" and m == "GET":
            rows = db().execute("SELECT id,name,kuerzel,rolle FROM benutzer WHERE aktiv=1 ORDER BY name").fetchall()
            return self.antwort(200, {"liste": [dict(r) for r in rows]})
        if a == "benutzer":
            return self.benutzer(m, teile[1] if len(teile) > 1 else "", ich)
        if a == "papierkorb":
            return self.papierkorb(m, q, ich)
        if a == "archiv":
            return AD.anfrage(self, m, teile[1] if len(teile) > 1 else "", ich, lambda k: (q.get(k) or [""])[0])
        if a == "dateien":
            return self.dateien(m, teile[1] if len(teile) > 1 else "", q, ich)
        if a == "plan" and len(teile) > 1 and teile[1] == "seiten" and m == "POST":
            return self.plan_seiten(q, ich)
        if a == "plan" and len(teile) > 1 and teile[1] == "texte" and m == "POST":
            return self.plan_texte(q, ich)
        if a == "dokument" and len(teile) > 1 and teile[1] == "pdf" and m == "POST":
            return self.dokument_pdf(q, ich)
        if a == "konflikte":
            return self.konflikte(m, teile[1] if len(teile) > 1 else "", ich, q, teile[2] if len(teile) > 2 else "")
        if a == "sicherung":
            self.darf_recht(ich, "sicherung")
            if m == "GET" and teile[1:] == ["hinweis"]:        # für „Mein Bereich“: nur, was ein Eingreifen braucht
                return self.antwort(200, {"warnung": sicherung_ziel_info()["warnung"]})
            if m == "PUT":                                      # zweiten Ablageort eintragen oder entfernen
                self.darf_recht(ich, "sicherung", voll=True)
                if cfg.get("geraet"):
                    raise Fehler(400, "Die Sicherung richtet der Administrator am Server ein.")
                ziel = sicherung_ziel_pruefen(self.json_body(4096).get("ziel"))
                meta_setzen("sicherung_ziel", ziel)
                meta_setzen("sicherung_ziel_stand", "")
                verlauf(ich["name"], "Zweiter Ablageort der Sicherung", ziel or "entfernt")
                return self.antwort(200, {"ziel": sicherung_ziel_info()})
            if m == "POST":
                try:
                    name = sicherung_machen()
                except Exception as e:
                    verlauf(ich["name"], "Sicherung fehlgeschlagen", "%s: %s" % (type(e).__name__, e))
                    raise
                verlauf(ich["name"], "Sicherung", name)
                auslagern_starten()
                return self.antwort(200, {"datei": name, "ziel": bool(sicherung_ziel())})
            ziel_dir = os.path.join(pfad(cfg["daten"]), "sicherung")
            l = sorted((f for f in os.listdir(ziel_dir) if f.endswith(".db") or f.endswith(".db.enc")), reverse=True)
            return self.antwort(200, {"liste": [{"name": f, "groesse": os.path.getsize(os.path.join(ziel_dir, f))} for f in l], "ziel": sicherung_ziel_info()})
        if a == "export" and m == "GET":
            self.darf_recht(ich, "sicherung", voll=True)
            rows = db().execute("SELECT id,art,d,v,weg FROM daten WHERE art<>'eigennotiz' ORDER BY id").fetchall()      # siehe nicht_ausgeben
            daten = [{"id": r["id"], "art": r["art"], "d": json.loads(r["d"]), "weg": bool(r["weg"])} for r in rows]
            verlauf(ich["name"], "Export")
            return self.antwort(200, {"app": "BMA Servicebuch", "version": VERSION, "erstellt": jetzt(), "daten": daten},
                                extra={"Content-Disposition": "attachment; filename=\"servicebuch-export.json\""})
        if a == "import" and len(teile) > 1 and teile[1] == "servicebuch" and m == "POST":
            return self.import_servicebuch(ich, q)
        if a == "geraete":
            return self.geraete(m, teile[1] if len(teile) > 1 else "", ich)
        if a == "mail":
            return self.mail(m, teile[1:], q, ich)
        if a == "qr" and m == "GET" and len(teile) > 1:
            return self.qr_suchen(teile[1], ich)
        if a == "zugang" and m == "GET":
            return self.zugang(ich)
        if a == "abgleichsdatei" and m == "POST":
            return self.abgleichsdatei(ich)
        if a == "ereignislog" and m == "POST":
            return self.parser(ich, "ereignislog")
        if a == "melderquelle" and m == "POST":
            return self.parser(ich, "melderquelle")
        if a == "serverinfo" and m == "GET":
            self.darf_recht(ich, "sicherung")
            d = db()
            du = shutil.disk_usage(pfad(cfg["daten"]))
            return self.antwort(200, {
                "version": VERSION, "seq": int(meta("seq", "0")),
                "datensaetze": d.execute("SELECT COUNT(*) FROM daten WHERE weg=0").fetchone()[0],
                "dateien": d.execute("SELECT COUNT(*), COALESCE(SUM(groesse),0) FROM dateien WHERE weg=0").fetchone()[:],
                "frei": du.free, "konflikte": d.execute("SELECT COUNT(*) FROM konflikte WHERE erledigt=0").fetchone()[0],
                "geraete": [dict(r) for r in d.execute("SELECT substr(s.h,1,16) AS k, s.geraet, s.zuletzt, s.angelegt, s.loeschen, b.name FROM sitzungen s JOIN benutzer b ON b.id=s.benutzer ORDER BY s.zuletzt DESC LIMIT 100")],
                "verlauf": [dict(r) for r in d.execute("SELECT zeit,wer,aktion,ziel FROM verlauf ORDER BY id DESC LIMIT 50")] if cfg.get("geraet") or darf_verw(ich, "protokoll") and sicht(d, ich) is None else []})
        if a == "protokoll" and not cfg.get("geraet"):
            return self.serverprotokoll(m, teile[1] if len(teile) > 1 else "", q, ich)
        if a == "anmeldeschutz" and not ger:
            return self.anmeldeschutz(m, teile[1] if len(teile) > 1 else "", ich)
        if a == "update" and not cfg.get("geraet"):
            self.darf_recht(ich, "sicherung")
            if m == "POST":
                x = self.json_body(4096)
                if isinstance(x.get("suchen"), bool):
                    meta_setzen("update_suchen", "1" if x["suchen"] else "0")
                    update_wunsch_hinterlegen()
                    verlauf(ich["name"], "Update-Suche " + ("eingeschaltet" if x["suchen"] else "ausgeschaltet"))
                elif x.get("modus") in ("auto", "melden") and update_art():
                    update_wunsch_setzen(modus=x["modus"])
                    verlauf(ich["name"], "Updates: " + ("automatisch einspielen" if x["modus"] == "auto" else "nur melden"))
                elif isinstance(x.get("von"), str) and isinstance(x.get("bis"), str) and update_art():
                    if not (UPD.UHR.fullmatch(x["von"]) and UPD.UHR.fullmatch(x["bis"])) or x["von"] == x["bis"]:
                        raise Fehler(400, "Bitte zwei verschiedene Uhrzeiten angeben.")
                    alt = update_wunsch()
                    update_wunsch_setzen(von=x["von"], bis=x["bis"])
                    verlauf(ich["name"], "Updates: Zeitfenster geändert", aend=PK.unterschied({k: alt.get(k) for k in ("von", "bis")}, {"von": x["von"], "bis": x["bis"]}))
                elif x.get("aktion") == "einspielen" and update_art() and update_stand()["neu"]:
                    update_wunsch_setzen(jetzt=secrets.token_hex(8))
                    verlauf(ich["name"], "Update angestoßen", update_stand()["neu"]["version"])
                elif x.get("aktion") == "suchen" and UPD.SCHLUESSEL:
                    update_suchen()
                else:
                    raise Fehler(400, "Unbekannte Aktion.")
            return self.antwort(200, update_stand())
        raise Fehler(404, "Unbekannte Anfrage.")

    # --- Serverprotokoll (30.12.2026): Einsicht mit dem Recht „protokoll“ und Sicht auf alle Anlagen; Fristen stellt der Administrator ein
    def serverprotokoll(self, m, was, q, ich):
        d = db()
        if was == "fristen" and m == "PUT":
            self.darf(ich, 3)
            x, alt = self.json_body(4096), protokoll_fristen()
            neu = {a: x.get(a, alt[a]) for a in alt}
            if not all(PK.frist_ok(a, t) for a, t in neu.items()):
                raise Fehler(400, "Diese Aufbewahrung ist nicht vorgesehen.")
            for a, t in neu.items():
                meta_setzen("protokoll_" + a, str(t))
            u = PK.unterschied(alt, neu, {"anmeldung": "Anmeldung (Tage)", "verwaltung": "Übrige Bereiche (Tage)"})
            if u:
                verlauf(ich["name"], "Aufbewahrung des Serverprotokolls geändert", aend=u)
            return self.antwort(200, {"fristen": neu})
        if m != "GET" or was not in ("", "csv"):
            raise Fehler(405, "Nicht erlaubt.")
        self.darf_recht(ich, "protokoll", voll=True)
        g = lambda k: (q.get(k) or [""])[0].strip()[:200]
        f = {"von": g("von") if re.fullmatch(r"\d{4}-\d\d-\d\d", g("von")) else "", "bis": g("bis") if re.fullmatch(r"\d{4}-\d\d-\d\d", g("bis")) else "",
             "bereich": g("bereich") if g("bereich") in PK.BEREICHE else "", "person": g("person"), "suche": g("suche") if len(g("suche")) >= 2 else ""}
        if was == "csv":
            e = PK.suchen(d, f, 0)["eintraege"]
            namen = {"von": "ab", "bis": "bis", "bereich": "Bereich", "person": "Person", "suche": "Suche"}
            verlauf(ich["name"], "Serverprotokoll gespeichert", "%d Einträge%s" % (len(e), "".join(", %s: %s" % (namen[k], PK.BEREICHE.get(v, v) if k == "bereich" else v) for k, v in f.items() if v)))
            return self.antwort(200, {"name": "serverprotokoll-%s.csv" % datetime.date.today().isoformat(), "text": PK.csv_text(e)})
        if not d.execute("SELECT 1 FROM verlauf WHERE bereich='server' AND zeit>=? AND wer=? AND aktion='Serverprotokoll angesehen'", (datetime.date.today().isoformat(), ich["name"])).fetchone():
            verlauf(ich["name"], "Serverprotokoll angesehen")
        n = int(g("max")) if re.fullmatch(r"\d{1,6}", g("max")) else 100
        return self.antwort(200, dict(PK.suchen(d, f, min(max(n, 1), 50000)), bereiche=PK.BEREICHE, fristen=protokoll_fristen(), auswahl=PK.FRISTEN))

    # --- Einrichtung und Anmeldung
    def einrichten(self):
        x = self.json_body(65536)
        login, name, pw = str(x.get("login", "")).strip(), str(x.get("name", "")).strip(), str(x.get("passwort", ""))
        if not login or not name:
            raise Fehler(400, "Bitte Anmeldename, vollständigen Namen und ein Passwort angeben.")
        passwort_pruefen(pw, login, name)
        d = db()
        with schreib_sperre:
            if d.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0]:
                raise Fehler(409, "Der Server ist schon eingerichtet.")
            bid = benutzer_anlegen(d, login, name, "Administrator", pw, wechseln=False)
        if cfg.get("geraet"):
            K.entsperren({"id": bid}, pw)      # eigenständiges Gerät: Schlüssel der Daten entsteht mit dem ersten Konto
        verlauf(name, "Einrichtung", "erster Administrator")
        return self.antwort(200, self.sitzung(d, bid, str(x.get("geraet", ""))))

    def sitzung(self, d, bid, geraet):
        if cfg.get("geraet"):
            K.anmeldung_fertig()
        token = secrets.token_urlsafe(32)
        d.execute("INSERT INTO sitzungen(h,benutzer,geraet,angelegt,zuletzt,ablauf) VALUES(?,?,?,?,?,?)",
                  (hashlib.sha256(token.encode()).hexdigest(), bid, geraet[:80], jetzt(), jetzt(), time.time() + int(cfg["sitzung_tage"]) * 86400))
        r = d.execute("SELECT * FROM benutzer WHERE id=?", (bid,)).fetchone()
        return {"token": token, "benutzer": benutzer_info(r), "kennung": meta("kennung"), "offline_tage": offline_tage(dict(r))}

    def anmelden(self):
        x = self.json_body(65536)
        login, pw = str(x.get("login", "")).strip().encode("utf-8", "replace").decode(), str(x.get("passwort", "")).encode("utf-8", "replace").decode()
        d = db()
        if not cfg.get("geraet"):
            return self.anmelden_server(d, x, login, pw)
        key = (self.ip(), login.lower())
        versuch_beginnen(key)
        if x.get("bio") and cfg.get("app"):      # Android-App: Geheimnis aus dem Keystore, freigegeben durch Fingerabdruck oder Gesicht (25.12.2026)
            r = K.bio_entsperren(str(x.get("benutzer") or ""), str(x["bio"]))
            versuch_gelungen(key)
            verlauf(r["name"], "Anmeldung", (str(x.get("geraet", "")) + " (Fingerabdruck/Gesicht)")[:80])
            if K.gekoppelt():
                K.anstossen()
            return self.antwort(200, self.sitzung(d, r["id"], str(x.get("geraet", ""))))
        if K.gekoppelt():
            try:
                return self.anmelden_geraet(d, x, login, pw, key)
            except Fehler as e:
                if e.code != 401:
                    versuch_zurueck(key)      # Sperrfrist, anderes Konto, Server nicht erreichbar: kein Fehlversuch
                raise
        r = d.execute("SELECT * FROM benutzer WHERE login=?", (login,)).fetchone()
        if not r or not r["aktiv"] or not pw_pruefen(r, pw):
            log.warning("Anmeldung fehlgeschlagen: %s", login)
            raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
        versuch_gelungen(key)
        pw_aufwerten(d, r, pw)
        K.entsperren(r, pw)          # eigenständiges Gerät: Schlüssel der Gerätedaten mit dem Passwort öffnen
        verlauf(r["name"], "Anmeldung", str(x.get("geraet", ""))[:80])
        return self.antwort(200, self.sitzung(d, r["id"], str(x.get("geraet", ""))))

    def anmelden_server(self, d, x, login, pw):
        """Anmeldung am Server (Browser): Wartezeiten und Sperre nach lib/anmeldeschutz.py; ein bekannter Browser schickt seine Kennung mit."""
        browser = str(x.get("browser") or "")
        r = d.execute("SELECT * FROM benutzer WHERE login=?", (login,)).fetchone()
        v, adresse = schutz_beginnen(self, login, r, browser=browser), self.anmelde_adresse()[0]
        passt = pw_pruefen(r, pw) if r and r["hash"] and r["salz"] else blind_rechnen(adresse, pw)
        if r and not r["aktiv"] and r["antrag"] and passt:
            v.zurueck()
            raise Fehler(403, "Deine Registrierung ist noch nicht freigegeben. Ein Administrator muss sie bestätigen.")
        if not r or not r["aktiv"] or not passt:
            log.warning("Anmeldung fehlgeschlagen: %s von %s", login, adresse)
            schutz_falsch(v, login, adresse, r)
            raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
        v.gelungen()
        pw_aufwerten(d, r, pw)
        browser, neu = SCHUTZ.browser_merken(r["id"], browser)
        verlauf(r["name"], "Anmeldung", " · ".join(t for t in (str(x.get("geraet", ""))[:80], "neuer Browser" if neu else "") if t))
        aus, h = dict(self.sitzung(d, r["id"], str(x.get("geraet", ""))), browser=browser), SCHUTZ.hinweis(r["id"])
        if h:
            aus["fehlversuche"] = dict(h, zeit=datetime.datetime.fromtimestamp(h["zeit"]).isoformat(timespec="seconds"))
        return self.antwort(200, aus)

    def anmeldeschutz(self, m, was, ich):
        """Viele Fehlversuche in 24 Stunden: Übersicht und Freigabe, nur für Administratoren (30.12.2026)."""
        if ich["rolle"] != "Administrator":
            raise Fehler(403, "Dafür fehlt die Berechtigung.")
        d = db()
        if m == "POST" and was == "freigeben":
            login = str(self.json_body(4096).get("login") or "").lower()      # in Python: SQLite vergleicht Umlaute nicht ohne Groß- und Kleinschreibung
            r = next((b for b in d.execute("SELECT login,name FROM benutzer") if b["login"].lower() == login), None)
            if not r:
                raise Fehler(404, "Unbekannter Benutzer.")
            if SCHUTZ.freigeben(r["login"]):
                verlauf(ich["name"], "Anmeldung freigegeben", r["name"], "anmeldung")
            return self.antwort(200, {"ok": True})
        if m != "GET" or was:
            raise Fehler(405, "Nicht erlaubt.")
        namen = {b["login"].lower(): b["name"] for b in d.execute("SELECT login,name FROM benutzer WHERE aktiv=1")}
        zeit = lambda t: datetime.datetime.fromtimestamp(t).isoformat(timespec="seconds") if t else None
        return self.antwort(200, {"liste": [dict(e, name=namen[e["login"]], zuletzt=zeit(e["zuletzt"]), bis=zeit(e["bis"])) for e in SCHUTZ.uebersicht() if e["login"] in namen]})

    def anmelden_geraet(self, d, x, login, pw, key):
        """Anmeldung an einem gekoppelten Gerät (seit 1.5.2 ohne Passwort-Prüfwert): Das Passwort gilt als richtig, wenn es das Schlüsselpaket des
        gebundenen Kontos öffnet – oder, ohne Paket (erste Anmeldung, Sperrfrist abgelaufen, Passwort geändert), wenn der Server es bestätigt."""
        server_da = False
        if K.frist_abgelaufen() or not d.execute("SELECT 1 FROM benutzer WHERE login=?", (login,)).fetchone():
            try:
                K.stamm_holen(timeout=8)      # Frist abgelaufen oder Konto noch unbekannt: frischen Stand vom Server holen, wenn er erreichbar ist
                server_da = True
            except (K.Netz, K.HostFehler):
                pass
        K.frist_pruefen()
        frist = K.frist_abgelaufen()
        if frist and not server_da:
            raise Fehler(403, "Die Sperrfrist ist abgelaufen: Seit dem letzten Kontakt mit dem Server ist zu viel Zeit vergangen. Die Daten bleiben verschlüsselt; "
                              "anmelden geht erst wieder mit Verbindung zum Server (Netzwerk, VPN oder Bluetooth).", {"frist": True})
        g = d.execute("SELECT id,name FROM benutzer WHERE id=?", (K.m_hol("hub_gebunden"),)).fetchone()
        r = d.execute("SELECT * FROM benutzer WHERE login=?", (login,)).fetchone()
        if r and g and r["id"] != g["id"]:
            raise Fehler(403, "Dieses Gerät ist an das Konto von %s gebunden. Ein anderes Konto ordnet der Administrator am Server zu (Einstellungen › Geräte › Kopplung)." % g["name"])
        try:
            if not r or not r["aktiv"]:
                raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
            K.entsperren(r, pw, ueber_server=frist)        # Frist abgelaufen, Server erreichbar: nur der Server öffnet
        except Fehler as e:
            if e.code == 401:
                log.warning("Anmeldung am Gerät fehlgeschlagen: %s", login)
            raise
        versuch_gelungen(key)
        verlauf(r["name"], "Anmeldung", str(x.get("geraet", ""))[:80])
        K.anstossen()
        return self.antwort(200, self.sitzung(d, r["id"], str(x.get("geraet", ""))))

    def passwort(self, ich):
        x = self.json_body(65536)
        alt, neu = str(x.get("alt", "")), str(x.get("neu", ""))
        d = db()
        r = d.execute("SELECT * FROM benutzer WHERE id=?", (ich["id"],)).fetchone()
        gekoppelt = bool(cfg.get("geraet") and K.gekoppelt())
        if not gekoppelt:          # gekoppeltes Gerät: das bisherige Passwort prüft der Server
            v = schutz_beginnen(self, r["login"], r, geraet="konto:" + r["id"]) if SCHUTZ else None
            if not pw_pruefen(r, alt):
                if v:
                    schutz_falsch(v, r["login"], self.anmelde_adresse()[0], r, "Passwort ändern")
                raise Fehler(400, "Das bisherige Passwort stimmt nicht.")
            if v:
                v.gelungen()
        if neu == alt:
            raise Fehler(400, "Das neue Passwort muss sich vom bisherigen unterscheiden.")
        passwort_pruefen(neu, r["login"], r["name"])
        if cfg.get("geraet") and K.gekoppelt():      # der Server führt die Konten: dort ändern, dann hier übernehmen
            try:
                hs = K.anfrage_passwort("/api/hub/passwort", {"alt": alt, "neu": neu})
            except K.Netz:
                raise Fehler(503, "Das Passwort lässt sich nur mit Verbindung zum Server ändern.")
            except K.HostFehler as e:
                raise Fehler(400 if e.code < 500 else 502, e.text)
            d.execute("UPDATE benutzer SET wechseln=0, geaendert=?, pw_stand=? WHERE id=?", (jetzt(), int(hs.get("pwv") or 0), ich["id"]))
            d.execute("DELETE FROM sitzungen WHERE benutzer=?", (ich["id"],))
            K.konto_merken(ich["id"], neu)
            return self.antwort(200, self.sitzung(d, ich["id"], str(x.get("geraet", ""))))
        n = anmeldungen(d, ich["id"]) - 1         # die eigene geht gleich weiter
        pw_setzen(d, ich["id"], neu, False)
        verlauf(ich["name"], "Passwort geändert")
        abmeldung_server(ich["name"], n, "Passwort geändert")
        aus = self.sitzung(d, ich["id"], str(x.get("geraet", "")))
        if SCHUTZ:                                # die übrigen Browser sind unbekannt, dieser bleibt
            aus["browser"] = SCHUTZ.browser_merken(ich["id"], str(x.get("browser") or ""))[0]
        return self.antwort(200, aus)

    # --- Abgleich
    def sync_holen(self, q, ich):
        try:
            seit = int((q.get("seit") or ["0"])[0])
        except ValueError:
            raise Fehler(400, "Ungültiger Stand.")
        kennung = (q.get("kennung") or [""])[0]
        rueckstand_pruefen(kennung, seit)
        if kennung and kennung != meta("kennung"):
            seit = 0   # anderer Server (z. B. nach Wiederherstellung): alles neu holen
        grenze = int(cfg["max_antwort_mb"]) * 1048576
        d = db()
        aus, groesse, mehr = [], 0, False
        stand = int(meta("seq", "0"))      # zuerst den Stand, dann nur Einträge bis zu diesem Stand
        # Auswahl des Geräts (Einstellungen › Mein Konto › Meine Geräte): nur zugewiesene Anlagen, dazu einzeln nachgeladene (z. B. nach dem Scan einer Kennung)
        plus = {x for x in (q.get("plus") or [""])[0].split(",") if ID_OK.match(x)}
        geraet = {"umfang": "zugewiesen", "plus": plus} if (q.get("umfang") or [""])[0] == "zugewiesen" else None
        V = sicht(d, ich, geraet)
        sig = "alle" if V is None else hashlib.sha1(",".join(sorted(V)).encode()).hexdigest()[:16]
        if cfg.get("geraet"):
            sig += ":" + meta("hub_runde", "0")      # nach dem Bereinigen bzw. geändertem Umfang lädt die Oberfläche neu und entfernt, was fehlt
        if V is not None:
            ob, ku = sicht_filter(d, V, ich)
        gezaehlt, zuletzt_v = 0, seit
        kl_ok = klaerung_sichtbar(ich, V)   # Klärungsfälle nur ab Projektleiter mit voller Sicht (Abschluss 1.6.0)
        # Abgleich über Bluetooth: nur=stamm → Stammdaten und die Daten der Anlagen in „voll“; nur=keine → nur die Anlagen in „voll“ (Anforderung am Gerät)
        nur = (q.get("nur") or [""])[0]
        voll = {x for x in (q.get("voll") or [""])[0].split(",") if ID_OK.match(x)}
        for r in d.execute("SELECT id,art,d,v,weg,anlage FROM daten WHERE v>? AND v<=? ORDER BY v LIMIT 5000", (seit, stand)):
            gezaehlt += 1
            zuletzt_v = r["v"]
            if nur and not ((nur == "stamm" and r["art"] in K.STAMM_ARTEN) or r["anlage"] in voll or (r["art"] == "anlage" and r["id"] in voll) or (r["art"] == "termin" and TE.alle_anlagen(_json(r["d"], {})) & voll)):
                continue
            if nicht_ausgeben(r) or (r["art"] == "klaerung" and not kl_ok):
                continue
            if V is not None:
                a = r["art"]
                if (a == "anlage" and r["id"] not in V) or (a == "objekt" and r["id"] not in ob) or (a == "kunde" and r["id"] not in ku) \
                        or (a not in ("anlage", "objekt", "kunde") and r["anlage"] and r["anlage"] not in V and not sichtbar_mehrfach(r, V)) \
                        or (a == "stammvorschlag" and not r["weg"] and not stammvorschlag_sichtbar(_json(r["d"], {}), V, ob, ku)):
                    continue
            e = {"id": r["id"], "art": r["art"], "d": TE.fuer_sicht(json.loads(r["d"]), V) if r["art"] == "termin" else json.loads(r["d"]), "v": r["v"], "weg": bool(r["weg"])}
            groesse += len(r["d"]) + 80
            aus.append(e)
            if groesse > grenze:
                mehr = True
                break
        if gezaehlt == 5000:
            mehr = True
        bis = zuletzt_v if mehr else stand
        return self.antwort(200, {"eintraege": aus, "bis": bis, "mehr": mehr, "kennung": meta("kennung"), "sicht": sig, "rechte": _json(ich.get("rechte"), {}), "rolle": ich["rolle"]})

    def sync_senden(self, ich, q=None):
        x = self.json_body()
        # Umfang des sendenden Geräts (wie beim Holen): „zugewiesen“ schränkt Klärungsfälle ein
        geraet = {"umfang": "zugewiesen"} if ((q or {}).get("umfang") or [""])[0] == "zugewiesen" else None
        aend = x.get("aenderungen")
        if not isinstance(aend, list) or len(aend) > 2000:
            raise Fehler(400, "Ungültige Daten.")
        st = x.get("stand")              # neuere Geräte nennen beim Senden ihren Stand: so fällt eine zurückgespielte Datenbank auf, bevor ihre Änderungen den Zähler erhöhen
        if isinstance(st, dict):
            rueckstand_pruefen(str(st.get("kennung") or ""), st.get("seit"))
        erg, fehler, abgel = [], [], []
        d = db()
        with schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                for a in loeschen_zuletzt(aend):
                    # Partnerabgleich (21.12.2026): Kennungen der Einträge eines gekoppelten Geräts. Kam alles schon an (z. B. über den Partner, dessen
                    # Quittung verloren ging), gilt die Änderung als erledigt – nichts doppelt
                    uids = [u for u in (a.get("uids") or []) if isinstance(u, str) and len(u) <= 64][:500] if ich.get("hub") and isinstance(a, dict) and isinstance(a.get("uids"), list) else []
                    if uids and len(uids) == d.execute("SELECT COUNT(*) FROM hub_uid WHERE uid IN (%s)" % ",".join("?" * len(uids)), uids).fetchone()[0]:
                        r0 = d.execute("SELECT id,art,v,d,weg FROM daten WHERE id=?", (a.get("id"),)).fetchone()
                        if r0:
                            erg.append({"id": r0["id"], "v": r0["v"], "d": TE.fuer_sicht(json.loads(r0["d"]), sicht(d, ich, geraet)) if r0["art"] == "termin" else json.loads(r0["d"]), "weg": bool(r0["weg"]), "konflikt": []})
                        continue
                    try:
                        erg.append(zusammenfuehren(d, ich["name"], {k: v for k, v in a.items() if k != "uids"} if isinstance(a, dict) else a, ich, geraet))
                        for u in uids:
                            d.execute("INSERT OR IGNORE INTO hub_uid(uid,zeit) VALUES(?,?)", (u, time.time()))
                    except Fehler as e:
                        ab = {"id": a.get("id") if isinstance(a, dict) else None, "code": e.code, "fehler": e.text}
                        fehler.append(ab); abgel.append(a)
                        von_g = self.absender(ich)
                        if neuen_ablegen(d, a, e, von_g):
                            ab["aufgehoben"] = True      # neuer Eintrag (30.12.2026): das Gerät nennt, wo er liegt
                            continue
                        # Revision und Abgleich: Hat ein Gerät an einem Protokoll weitergearbeitet, das am Server inzwischen abgeschlossen ist
                        # (oder umgekehrt), bleibt der Stand des Servers; die Fassung des Geräts wird als Konflikt aufgehoben statt verworfen.
                        # Seit 1.5.2 gilt das für jede abgelehnte Änderung eines gekoppelten Geräts (z. B. Rechte inzwischen geändert): nichts geht verloren.
                        # Seit P1.2 (15.12.2026) ebenso jede Änderung an einem inzwischen gelöschten Datensatz (Fehler mit extra „ablegen“).
                        protokoll_konflikt = e.code == 409 and isinstance(a, dict) and a.get("art") in ("pruefung", "einsatz")
                        vom_hub = bool(ich.get("hub")) and e.code in (403, 409, 422)      # eigener Name: „geraet“ ist der Umfang des sendenden Geräts (gilt für das ganze Paket)
                        if protokoll_konflikt or vom_hub or e.extra.get("ablegen"):
                            von = ich["name"] if not vom_hub and e.extra.get("geloescht") else ("%s (nicht übernommen: %s)" % (von_g, e.text))[:300]
                            da = konflikt_ablegen(d, a, e, von)
                        else:
                            da = aenderung_aufheben(d, a, e, von_g)
                        if da and not e.extra.get("geloescht") and not a.get("weg"):       # beim gelöschten Eintrag nennt schon der Fehlertext den Ort
                            ab["aufgehoben"] = "aenderung"
                interne_wieder_schliessen(d, ich["name"], ich, abgel)
                if ich.get("hub"):
                    d.execute("DELETE FROM hub_uid WHERE zeit<?", (time.time() - 60 * 86400,))      # Kennungen 60 Tage merken
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        return self.antwort(200, {"ergebnisse": erg, "fehler": fehler})

    def absender(self, ich):
        """Name unter Konflikte; bei einem gekoppelten Gerät mit dessen Namen"""
        return ich["name"] if not ich.get("hub") else ("%s · %s" % (ich["name"], ich.get("hub_name") or "Gerät"))[:300]

    def konflikte(self, m, kid, ich, q=None, tun=""):
        d = db()
        if m == "GET" and kid.isdigit() and tun == "datei":        # aufgehobene Datei ansehen
            self.darf(ich, 2)
            z = d.execute("SELECT * FROM konflikte WHERE id=? AND feld=? AND erledigt=0", (int(kid), DATEI_FELD)).fetchone()
            if not z or not os.path.exists(datei_pfad(z["datensatz"])):
                raise Fehler(404, "Datei nicht gefunden.")
            V = sicht(d, ich)
            if V is not None and not neuer_sichtbar(z, V):
                raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")
            name = str(_json(z["verworfen"], {}).get("name") or "Datei")
            endung = name.rsplit(".", 1)[-1].lower()
            return self.antwort(200, datei_lesen(datei_pfad(z["datensatz"])), INLINE.get(endung, "application/octet-stream"),
                                {"Content-Disposition": "attachment; filename*=UTF-8''%s" % quote(name), "Content-Security-Policy": "sandbox", "Cache-Control": "no-store"})
        if m == "GET":
            # marken=1 (21.12.2026): Marke „⚠“ an Feldern – ab Techniker, nur Konflikte sichtbarer Datensätze und nur, was die Marke braucht.
            # Die Liste unter Einstellungen und das Erledigen bleiben ab Projektleiter.
            marken = ((q or {}).get("marken") or [""])[0] == "1"
            self.darf(ich, 1 if marken else 2)
            rows = d.execute("SELECT * FROM konflikte WHERE erledigt=0%s ORDER BY id DESC LIMIT %d" % (" AND substr(feld,1,1)<>'_'" if marken else "", 1000 if marken else 200)).fetchall()
            V = sicht(d, ich)
            if V is not None:   # eingeschränkte Konten sehen nur Konflikte ihrer Anlagen (Kunden und Objekte nach sicht_filter)
                info = {r["id"]: r for r in d.execute("SELECT id,art,anlage FROM daten WHERE id IN (%s)" % ",".join("?" * len(rows)), [r["datensatz"] for r in rows])} if rows else {}
                ob, ku = sicht_filter(d, V, ich) if any(r["art"] in ("kunde", "objekt") for r in info.values()) else (set(), set())

                def sichtbar(ds):
                    r = info.get(ds)
                    if not r:
                        return False
                    if r["art"] == "kunde":
                        return ds in ku
                    if r["art"] == "objekt":
                        return ds in ob
                    return (ds if r["art"] == "anlage" else r["anlage"]) in V
                # Arbeiten eines Termins können andere Anlagen betreffen: nur, wer sie alle sieht
                def arbeit_frei(r):
                    if r["art"] != "termin" or not (r["feld"].startswith("vk_") or r["feld"] == "anlagen"):
                        return True
                    werte = [_json(r[k], None) for k in ("verworfen", "behalten")]
                    return all(set(w if isinstance(w, list) else (w or {}).get("anlagen") or []) <= V and (isinstance(w, list) or not w or w.get("anlagen")) for w in werte)
                rows = [r for r in rows if (neuer_sichtbar(r, V) if r["feld"] in (NEU_FELD, DATEI_FELD) else sichtbar(r["datensatz"]) and arbeit_frei(r))]
            if marken:
                return self.antwort(200, {"liste": [{k: r[k] for k in ("id", "datensatz", "art", "feld", "verworfen", "behalten", "von", "zeit")} for r in rows]})
            # weg: der Datensatz ist am Server gelöscht – die Oberfläche bietet dann „Eintrag wiederherstellen“ statt „Verworfenen übernehmen“ (P1.2)
            # archiv: der Inhalt liegt im Archiv (nur noch die leere Kennung da), zurück holt ihn dort der Administrator
            weg = {r["id"]: r["d"] == "{}" for r in d.execute("SELECT id,d FROM daten WHERE weg=1 AND id IN (%s)" % ",".join("?" * len(rows)), [r["datensatz"] for r in rows])} if rows else {}
            # neu: den Eintrag gibt es am Server noch nicht – die Oberfläche bietet „Eintrag übernehmen“ (30.12.2026)
            da = {r["id"] for r in d.execute("SELECT id FROM daten WHERE id IN (%s)" % ",".join("?" * len(rows)), [r["datensatz"] for r in rows])} if rows else set()
            return self.antwort(200, {"liste": [dict(r, weg=r["datensatz"] in weg, archiv=bool(weg.get(r["datensatz"])), neu=r["datensatz"] not in da) for r in rows]})
        if m == "POST" and kid.isdigit():
            self.darf(ich, 2)
            z = d.execute("SELECT * FROM konflikte WHERE id=?", (int(kid),)).fetchone()
            if z and z["feld"] in (NEU_FELD, DATEI_FELD):
                V = sicht(d, ich)
                if V is not None and not neuer_sichtbar(z, V):
                    raise Fehler(403, "Dieser Eintrag ist für dich nicht freigegeben.")
            if tun == "uebernehmen":
                with schreib_sperre:
                    d.execute("BEGIN IMMEDIATE")
                    try:
                        z = d.execute("SELECT * FROM konflikte WHERE id=? AND erledigt=0", (int(kid),)).fetchone()
                        if not z:
                            raise Fehler(409, "Dieser Konflikt ist schon erledigt.")
                        if z["feld"] not in (NEU_FELD, DATEI_FELD) and d.execute("SELECT 1 FROM daten WHERE id=?", (z["datensatz"],)).fetchone():
                            raise Fehler(409, "Den Eintrag gibt es am Server. Übernommen wird hier nur ein neuer Eintrag.")
                        if z["feld"] == DATEI_FELD:
                            x = _json(z["verworfen"], {})
                            if not os.path.exists(datei_pfad(z["datensatz"])):
                                raise Fehler(404, "Datei nicht gefunden.")
                            if not d.execute("SELECT 1 FROM dateien WHERE id=?", (z["datensatz"],)).fetchone():
                                datei_anlegen(d, z["datensatz"], x, datei_lesen(datei_pfad(z["datensatz"])), x.get("wer") or z["von"])      # Urheber bleibt der Absender
                            d.execute("UPDATE konflikte SET erledigt=1 WHERE id=?", (z["id"],))
                            if not cfg.get("geraet"):
                                d.execute("UPDATE konflikte SET erledigt_am=? WHERE id=?", (jetzt(), z["id"]))
                        else:
                            neuen_uebernehmen(d, z, ich)
                        d.execute("COMMIT")
                    except Exception:
                        d.execute("ROLLBACK")
                        raise
                return self.antwort(200, {"ok": True, "id": z["datensatz"]})
            if tun:
                raise Fehler(404, "Unbekannte Aktion.")
            d.execute("UPDATE konflikte SET erledigt=1 WHERE id=?", (int(kid),))
            if not cfg.get("geraet"):
                d.execute("UPDATE konflikte SET erledigt_am=? WHERE id=?", (jetzt(), int(kid)))
            return self.antwort(200, {"ok": True})
        raise Fehler(405, "Nicht erlaubt.")

    # --- Benutzer
    def benutzer(self, m, bid, ich):
        d = db()
        if m == "GET":
            if STUFE[ich["rolle"]] < 3 and (darf_verw(ich, "geraete") or darf_verw(ich, "personen")):
                # Kontenliste ohne Rechte für Technikerliste und Geräte-Kopplung (21.12.2026): Name, Anmeldename, Kürzel, Rolle, Zustand
                kurz = lambda i: dict({k: i[k] for k in ("id", "login", "name", "kuerzel", "rolle", "aktiv")}, antrag=bool(i["antrag"]))
                return self.antwort(200, {"liste": [kurz(benutzer_info(r)) for r in d.execute("SELECT * FROM benutzer ORDER BY name")], "rollen": ROLLEN, "kurz": True})
            self.darf(ich, 3)
            return self.antwort(200, {"liste": [benutzer_info(r) for r in d.execute("SELECT * FROM benutzer ORDER BY name")], "rollen": ROLLEN})
        self.darf(ich, 3)
        x = self.json_body(65536)
        rolle = x.get("rolle")
        if rolle is not None and rolle not in ROLLEN:
            raise Fehler(400, "Unbekannte Rolle.")
        if m == "POST" and not bid:
            login, name, pw = str(x.get("login", "")).strip(), str(x.get("name", "")).strip(), str(x.get("passwort", ""))
            if not login or not name or not rolle:
                raise Fehler(400, "Bitte Anmeldename, vollständigen Namen, Rolle und ein Startpasswort angeben.")
            passwort_pruefen(pw, login, name)
            if d.execute("SELECT 1 FROM benutzer WHERE login=?", (login,)).fetchone():
                raise Fehler(409, "Diesen Anmeldenamen gibt es schon.")
            norm = lambda t: re.sub(r"[^a-zäöüß]", "", t.lower())
            if not x.get("trotzdem") and any(norm(b["name"]) == norm(name) for b in d.execute("SELECT name FROM benutzer")):
                raise Fehler(409, "Eine Person mit diesem Namen gibt es schon. Bitte prüfen (zum Anlegen trotzdem erneut senden mit „trotzdem“).", {"doppelt": True})
            nid = benutzer_anlegen(d, login, name, rolle, pw, str(x.get("kuerzel", "")))
            verlauf(ich["name"], "Benutzer angelegt", name, aend=[["Rolle", "", rolle]])
            return self.antwort(200, {"id": nid})
        if m == "PUT" and bid:
            r = d.execute("SELECT * FROM benutzer WHERE id=?", (bid,)).fetchone()
            if not r:
                raise Fehler(404, "Unbekannter Benutzer.")
            if x.get("passwort"):      # vor allen Änderungen prüfen
                passwort_pruefen(str(x["passwort"]), r["login"], str(x.get("name") or r["name"]))
            n_an = anmeldungen(d, bid)
            neu_rolle = rolle or r["rolle"]
            neu_aktiv = bool(x.get("aktiv", r["aktiv"]))
            if r["rolle"] == "Administrator" and (neu_rolle != "Administrator" or not neu_aktiv):
                n = d.execute("SELECT COUNT(*) FROM benutzer WHERE rolle='Administrator' AND aktiv=1").fetchone()[0]
                if n <= 1:
                    raise Fehler(409, "Der letzte aktive Administrator kann nicht geändert werden.")
            d.execute("UPDATE benutzer SET name=?, kuerzel=?, rolle=?, aktiv=?, geaendert=? WHERE id=?",
                      (str(x.get("name", r["name"])).strip() or r["name"], str(x.get("kuerzel", r["kuerzel"] or "")).strip(), neu_rolle,
                       1 if neu_aktiv else 0, jetzt(), bid))
            if "rechte" in x:
                rc = x.get("rechte") if isinstance(x.get("rechte"), dict) else {}
                sauber = {k: [str(v)[:64] for v in rc.get(k) or [] if isinstance(v, str)][:2000] for k in ("kunden", "anlagen", "typen", "hersteller") if rc.get(k)}
                if rc.get("zugewiesen") in (True, False):
                    sauber["zugewiesen"] = rc["zugewiesen"]
                if isinstance(rc.get("taetig"), list):
                    sauber["taetig"] = [t for t in rc["taetig"] if t in TAETIGKEITEN or t == "einsaetze"]
                    if rc.get("taetigV"):
                        # 2: Einsatzarten einzeln (seit 1.4); 3: auch Störung, Meldertausch und Anlagenänderung (23.12.2026); 4: auch Aufschaltung (29.12.2026)
                        sauber["taetigV"] = min(rc["taetigV"], TAETIG_V) if isinstance(rc["taetigV"], int) and rc["taetigV"] >= 3 else 2
                if isinstance(rc.get("selbst"), list):  # ohne Zuweisung beginnen (23.12.2026); fehlt die Liste, gilt die Vorgabe der Rolle
                    sauber["selbst"] = [t for t in rc["selbst"] if t in VORGAENGE]
                if isinstance(rc.get("taetigHer"), dict):   # abweichende Tätigkeiten je Hersteller („Hekatron“) oder Fabrikat („Hekatron|Integral IP“)
                    her = {str(k)[:120]: [t for t in v if t in TAETIGKEITEN] for k, v in list(rc["taetigHer"].items())[:200] if isinstance(v, list) and str(k).strip()}
                    if her:
                        sauber["taetigHer"] = her
                        if isinstance(rc.get("taetigV"), int) and rc["taetigV"] >= 3:
                            sauber["taetigV"] = min(rc["taetigV"], TAETIG_V)
                if isinstance(rc.get("stamm"), list):   # Stammdaten-Rechte (20.12.2026); fehlt die Liste, gilt die Vorgabe der Rolle
                    sauber["stamm"] = [t for t in rc["stamm"] if t in STAMM_RECHTE or t in STAMM_ZUSATZ]
                if isinstance(rc.get("dok"), list):   # Dokument-Rechte (Lastenheft 16.12.2026, 2.6 E); fehlt die Liste, gilt die Vorgabe der Rolle
                    sauber["dok"] = [t for t in rc["dok"] if t in DOK_RECHTE]
                if _abmelden_ok(rc.get("abmelden")):    # automatisch abmelden (21.12.2026); fehlt der Wert, gilt die Vorgabe der Rolle
                    sauber["abmelden"] = rc["abmelden"]
                if isinstance(rc.get("verw"), list):    # Verwaltungsrechte (21.12.2026); fehlt die Liste, gilt die Vorgabe der Rolle
                    sauber["verw"] = [t for t in rc["verw"] if t in VERW_RECHTE]
                if _sperr_ok(rc.get("sperrfrist")):     # Sperrfrist des Kontos (21.12.2026)
                    sauber["sperrfrist"] = rc["sperrfrist"]
                if rc.get("termine") in TERMINE:        # Termine planen (21.12.2026)
                    sauber["termine"] = rc["termine"]
                if rc.get("abschluss") in ABSCHLUSS:    # Inbetriebnahme abschließen (30.12.2026)
                    sauber["abschluss"] = rc["abschluss"]
                if _foto_ok(rc.get("fotofrist")):       # eigene Fotos löschen bis … Stunden (21.12.2026)
                    sauber["fotofrist"] = rc["fotofrist"]
                if rc.get("anhaenge") in ANHAENGE:      # im laufenden Auftrag löschen (30.12.2026)
                    sauber["anhaenge"] = rc["anhaenge"]
                d.execute("UPDATE benutzer SET rechte=? WHERE id=?", (json.dumps(sauber, ensure_ascii=False), bid))
            if "antrag" in x and not x.get("antrag"):
                d.execute("UPDATE benutzer SET antrag=NULL WHERE id=?", (bid,))
            if not neu_aktiv:
                d.execute("DELETE FROM sitzungen WHERE benutzer=?", (bid,))
                if SCHUTZ:
                    SCHUTZ.browser_vergessen(bid)
            if x.get("passwort"):
                pw_setzen(d, bid, str(x["passwort"]), True)
            n = d.execute("SELECT * FROM benutzer WHERE id=?", (bid,)).fetchone()
            stand = lambda b: {"Name": b["name"], "Kürzel": b["kuerzel"] or "", "Rolle": b["rolle"], "Aktiv": bool(b["aktiv"])}
            frei = bool(r["antrag"] and not n["antrag"] and n["aktiv"])
            u = PK.unterschied(stand(r), stand(n))
            if frei or u:
                verlauf(ich["name"], "Registrierung freigegeben" if frei else "Benutzer geändert", n["name"], aend=[["Rolle", "", n["rolle"]]] if frei else u)
            u = rechte_unterschied(d, _json(r["rechte"], {}), _json(n["rechte"], {}))
            if u:
                verlauf(ich["name"], "Rechte geändert", n["name"], aend=u)
            if x.get("passwort"):
                verlauf(ich["name"], "Startpasswort gesetzt", n["name"])
            if x.get("passwort") or not neu_aktiv:
                abmeldung_server(n["name"], n_an, "neues Startpasswort" if neu_aktiv else "Konto deaktiviert")
            return self.antwort(200, {"ok": True})
        if m == "DELETE" and bid:
            r = d.execute("SELECT * FROM benutzer WHERE id=?", (bid,)).fetchone()
            if not r or not r["antrag"]:
                raise Fehler(409, "Nur offene Registrierungen lassen sich löschen; Benutzer werden deaktiviert.")
            d.execute("DELETE FROM benutzer WHERE id=?", (bid,))
            verlauf(ich["name"], "Registrierung abgelehnt", r["name"])
            return self.antwort(200, {"ok": True})
        raise Fehler(405, "Nicht erlaubt.")

    def registrieren(self):
        """Selbst registrieren: legt ein inaktives Konto an, das ein Administrator freigibt."""
        d = db()
        if not vorgaben_server(d).get("registrierung"):
            raise Fehler(403, "Die Registrierung ist ausgeschaltet. Bitte den Administrator um einen Zugang bitten.")
        key = (self.ip(), "registrieren")
        with versuche_sperre:
            n, bis = versuche.get(key, (0, 0))
            if bis > time.time():
                raise Fehler(429, "Zu viele Anfragen. Bitte später erneut versuchen.")
            versuche[key] = (0, time.time() + 600) if n >= 4 else (n + 1, 0)
        x = self.json_body(65536)
        login, name, pw = str(x.get("login", "")).strip().lower(), " ".join(str(x.get("name", "")).split()), str(x.get("passwort", ""))
        if not re.fullmatch(r"[a-z0-9._-]{3,40}", login):
            raise Fehler(400, "Anmeldename: 3 bis 40 Zeichen (Kleinbuchstaben, Ziffern, . _ -).")
        if len(name.split()) < 2 or len(name) > 80:
            raise Fehler(400, "Bitte Vor- und Nachnamen angeben.")
        passwort_pruefen(pw, login, name)
        if d.execute("SELECT 1 FROM benutzer WHERE login=?", (login,)).fetchone():
            raise Fehler(409, "Diesen Anmeldenamen gibt es schon.")
        bid = benutzer_anlegen(d, login, name, "Benutzer", pw, "", wechseln=False)
        d.execute("UPDATE benutzer SET aktiv=0, antrag=? WHERE id=?", (json.dumps({"datum": jetzt(), "bemerkung": str(x.get("bemerkung", ""))[:300], "ip": self.ip()}), bid))
        verlauf(name, "Registrierung beantragt", login)
        return self.antwort(200, {"ok": True})

    # --- Dateien
    def dokument_pdf(self, q, ich):
        """Dokument fertigstellen (1.7.0): HTML → PDF mit dem Browser des Servers, Ablage an der Anlage (kat „Dokumentation“, nicht bearbeitbar).
        Liste 13.12.2026: mit kat=Plan (abgelegter Plan aus dem Planeditor) in der Kategorie „Plan“; andere Kategorien nimmt die Route nicht an."""
        self.darf(ich, 1)
        d = db()
        g = lambda k, s="": (q.get(k) or [s])[0]
        anlage = g("anlage")
        V = sicht(d, ich)
        if not anlage or (V is not None and anlage not in V):
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
        html = self.body(20 * 1048576).decode("utf-8", "replace")
        import pdfwandler
        if not pdfwandler.verfuegbar():
            raise Fehler(422, "Für PDF braucht der Server Edge, Chrome oder Chromium. Das Dokument ist fertiggestellt; drucke es als PDF oder lege die PDF später ab.")
        try:
            pdf = pdfwandler.html_zu_pdf(html, sicher=True)
        except Exception as e:
            raise Fehler(422, "Die PDF konnte nicht erzeugt werden (%s)." % e)
        if not pdf:
            raise Fehler(422, "Die PDF konnte nicht erzeugt werden.")
        nid = "f" + uuid.uuid4().hex
        name = (re.sub(r"[^\w .-]+", "_", g("name") or "Dokument")[:150]) + ".pdf"
        datei_schreiben(datei_pfad(nid), pdf)
        if g("bezug").startswith("dokument:"):   # Lastenheft 16.12.2026 (2.6): neue PDF desselben Dokuments ersetzt die vorige
            d.execute("UPDATE dateien SET weg=1 WHERE anlage=? AND bezug=? AND weg=0", (anlage[:64], g("bezug")[:120]))
        d.execute("INSERT INTO dateien(id,anlage,name,endung,kat,bezug,groesse,sha,von,zeit,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                  (nid, anlage[:64], name, "pdf", "Plan" if g("kat") == "Plan" else "Dokumentation", g("bezug")[:120], len(pdf), hashlib.sha256(pdf).hexdigest(), ich["name"], jetzt(), json.dumps({"gesperrt": True}, ensure_ascii=False)))
        K.zustand["dateien"] = True
        return self.antwort(200, {"id": nid, "name": name})

    def plan_seiten(self, q, ich):
        """Planbibliothek (1.7.0): hochgeladene PDF → Seitenbilder (PNG), Bild → eine Seite. Legt die Seiten als Dateien (kat „Plan“) ab."""
        self.darf(ich, 1)
        d = db()
        g = lambda k, s="": (q.get(k) or [s])[0]
        anlage = g("anlage")
        V = sicht(d, ich)
        if not anlage or (V is not None and anlage not in V):
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
        name = (g("name").strip() or "Plan")[:160]
        inhalt = self.body(int(cfg["max_upload_mb"]) * 1048576)
        texte = []
        if inhalt[:5] == b"%PDF-":
            import pdfwandler
            try:
                bilder = pdfwandler.pdf_seiten(inhalt)
            except pdfwandler.KeinGhostscript as e:
                raise Fehler(422, str(e))
            except Exception as e:      # Zeitlimit, Fehler von Ghostscript
                raise Fehler(422, "Die PDF konnte nicht gewandelt werden (%s)." % e)
            seiten = [(b, "png") for b in bilder]
            groessen = [(b * 72 / 110, h * 72 / 110) for b, h in map(pdfwandler.png_groesse, bilder)]   # 110 dpi wie pdf_seiten
            texte = pdfwandler.pdf_texte(inhalt, groessen)
            if not pdfwandler.nummern_im_text(texte):   # Scan oder als Linien gezeichnete Schrift (29.12.2026): feiner zeichnen, damit sie sich aus dem Bild lesen lässt (planlesen.js)
                try:
                    fein = pdfwandler.pdf_seiten_fein(inhalt, groessen)
                    if len(fein) == len(seiten):
                        seiten = [(b, "jpg") for b in fein]
                except Exception:   # der Plan ist auch mit den einfachen Seitenbildern brauchbar
                    pass
        elif inhalt[:8] == b"\x89PNG\r\n\x1a\n":
            seiten = [(inhalt, "png")]
        elif inhalt[:3] == b"\xff\xd8\xff":
            seiten = [(inhalt, "jpg")]
        else:
            raise Fehler(422, "Pläne bitte als PDF oder Bild (PNG/JPG) hochladen.")
        bezug = ("plan:" + g("plan")) if ID_OK.match(g("plan") or "-") else ""
        ids = []
        for i, (b, endung) in enumerate(seiten):
            nid = "f" + uuid.uuid4().hex
            datei_schreiben(datei_pfad(nid), b)
            d.execute("INSERT INTO dateien(id,anlage,name,endung,kat,bezug,groesse,sha,von,zeit,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                      (nid, anlage[:64], "%s – Seite %d.%s" % (name.rsplit(".", 1)[0], i + 1, endung), endung, "Plan", bezug[:120], len(b), hashlib.sha256(b).hexdigest(), ich["name"], jetzt(),
                       json.dumps({"planseite": i + 1}, ensure_ascii=False)))
            ids.append(nid)
        K.zustand["dateien"] = True
        return self.antwort(200, {"seiten": ids, "texte": texte})

    def plan_texte(self, q, ich):
        """Melder erkennen (23.12.2026) bei Plänen, die ohne Texte gespeichert sind: dieselbe PDF noch einmal lesen; abgelegt wird nichts."""
        self.darf(ich, 1)
        anlage = (q.get("anlage") or [""])[0]
        V = sicht(db(), ich)
        if not anlage or (V is not None and anlage not in V):
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
        inhalt = self.body(int(cfg["max_upload_mb"]) * 1048576)
        if inhalt[:5] != b"%PDF-":
            raise Fehler(422, "Bitte die PDF-Datei des Plans wählen – aus Bildern lassen sich keine Beschriftungen lesen.")
        import pdfwandler
        try:
            bilder = pdfwandler.pdf_seiten(inhalt, dpi=36)   # nur für Seitenzahl und -größe
        except pdfwandler.KeinGhostscript:
            raise Fehler(422, "Zum Lesen der Beschriftungen braucht der Server Ghostscript (einstellungen.json „ghostscript“).")
        except Exception as e:
            raise Fehler(422, "Die PDF konnte nicht gelesen werden (%s)." % e)
        return self.antwort(200, {"texte": pdfwandler.pdf_texte(inhalt, [(b * 2, h * 2) for b, h in map(pdfwandler.png_groesse, bilder)])})

    def papierkorb(self, m, q, ich):
        """Papierkorb (30.12.2026): GET ?auftrag=… bzw. alles (Recht „dateien“ oder „sicherung“); POST {art, id, was: zurueck}. Endgültig gelöscht wird nur im Archiv (lib/archivdienst.py)."""
        d = db()
        if m == "GET":
            au = (q.get("auftrag") or [""])[0]
            if not au and not (darf_verw(ich, "dateien") or darf_verw(ich, "sicherung")):
                raise Fehler(403, "Der Papierkorb ist für dich nicht freigegeben.")
            return self.antwort(200, {"liste": papierkorb_liste(d, ich, au), "tage": papierkorb_tage(d)})
        if m != "POST":
            raise Fehler(405, "Nicht erlaubt.")
        self.darf(ich, 1)
        x = self.json_body(4096)
        art, rid, was = x.get("art"), str(x.get("id") or ""), x.get("was")
        e = next((y for y in papierkorb_liste(d, ich) if y["art"] == art and y["id"] == rid), None)
        if not e:
            raise Fehler(404, "Der Eintrag liegt nicht mehr im Papierkorb.")
        if was == "zurueck":
            if not e["darf"]:
                raise Fehler(403, "Wiederherstellen ist für dich nicht freigegeben.")
            with schreib_sperre:
                if art == "datei":
                    datei_zurueck(d, d.execute("SELECT * FROM dateien WHERE id=?", (rid,)).fetchone())
                elif art not in LOE_SAETZE:
                    d.execute("UPDATE daten SET weg=0, v=?, von=?, zeit=? WHERE id=? AND weg=1 AND d<>'{}'", (naechste_seq(d), ich["name"], jetzt(), rid))
                    mitkommen(d, art, rid)
                else:
                    r = d.execute("SELECT * FROM daten WHERE id=?", (rid,)).fetchone()
                    alt = _json(r["d"], {})
                    felder = {"titel": alt.get("titel") or ""}
                    if art == "aufgabe" and alt.get("vorgang") and not d.execute("SELECT 1 FROM daten WHERE id=? AND weg=0", (alt["vorgang"],)).fetchone():
                        felder["vorgang"] = ""          # Schritt inzwischen gelöscht: die Aufgabe kommt ohne Schritt zurück
                    d.execute("BEGIN IMMEDIATE")
                    try:
                        zusammenfuehren(d, ich["name"], {"id": rid, "art": art, "basis": r["v"], "felder": felder, "wiederherstellen": True}, ich)
                        d.execute("COMMIT")
                    except Exception:
                        d.execute("ROLLBACK")
                        raise
            K.zustand["dateien"] = True
        else:
            raise Fehler(400, "Unbekannte Aktion.")
        verlauf(ich["name"], "Aus dem Papierkorb geholt", e["name"])
        return self.antwort(200, {"ok": True})

    def datei_umhaengen(self, d, V, r, anlage, bezug):
        """Anhang einer anderen Anlage oder einem anderen Schritt zuordnen: nur Dateien an Auftrag oder Schritt, nur im Sichtbereich des Benutzers.
        Ein Vorgang, den der Server noch nicht kennt (offline angelegt), bleibt möglich."""
        frei = re.compile(r"^(auftrag|vorgang):([A-Za-z0-9_\-]{1,64})$")
        neu = frei.match(bezug)
        if not neu or not frei.match(r["bezug"] or "") or not ID_OK.match(anlage) or anlage in ("vorlagen", "wiki"):
            raise Fehler(400, "Diese Datei lässt sich nicht so zuordnen.")
        if V is None:
            return
        v = d.execute("SELECT anlage FROM daten WHERE id=? AND art IN ('pruefung','einsatz')", (neu.group(2),)).fetchone() if neu.group(1) == "vorgang" else None
        if anlage not in V or (v and v["anlage"] and v["anlage"] not in V):
            raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")

    def dateien(self, m, fid, q, ich):
        d = db()
        g = lambda k, s="": (q.get(k) or [s])[0]
        V = sicht(d, ich)
        allgemein = ("", "vorlagen", "wiki")

        def anlage_frei(anlage):
            if V is not None and anlage and anlage not in allgemein and anlage not in V:
                raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
        if m == "GET" and not fid:
            anlage, bezug = g("anlage"), g("bezug")
            anlage_frei(anlage)
            if bezug or "bezuege" in q:       # bezuege: alle Dateien eines Auftrags samt seiner Schritte und Mängel in einer Abfrage
                B = [bezug] if bezug else [x for x in dict.fromkeys(g("bezuege").split(",")) if x][:300]
                rows = d.execute("SELECT * FROM dateien WHERE bezug IN (%s) AND weg=0 ORDER BY zeit" % ",".join("?" * len(B)), B).fetchall() if B else []
                rows = [(r, None) for r in rows if V is None or r["anlage"] in allgemein or r["anlage"] in V]
            else:
                rows = dateien_der_anlage(d, V, anlage)
            versand = {}
            for v in d.execute("SELECT zeit,wer,an,dateien,status FROM mailversand WHERE anlage=? ORDER BY id", (anlage,)) if anlage else []:
                for fid2 in _json(v["dateien"], []):
                    versand[fid2] = {"zeit": v["zeit"], "wer": v["wer"], "an": v["an"], "status": v["status"]}
            return self.antwort(200, {"liste": [{**dict(r), "meta": _json(r["meta"], {}), "versand": versand.get(r["id"]), **({"herkunft": h} if h else {})} for r, h in rows], "kategorien": KATEGORIEN})
        if m == "POST" and not fid:
            ab = None
            try:
                self.darf(ich, 3 if g("bezug").startswith("vorlage:") else 1)   # Firmenvorlagen nur Administrator
                anlage_frei(g("anlage"))
            except Fehler as e:
                if e.code != 403 or cfg.get("geraet") or g("bezug").startswith("vorlage:") or g("anlage") == "vorlagen":
                    raise
                ab = e           # fehlende Berechtigung: Inhalt annehmen und unter Konflikte aufheben (31.12.2026)
            name = g("name").strip()[:180] or "Datei"
            endung = name.rsplit(".", 1)[-1].lower() if "." in name else ""
            if endung not in ENDUNGEN:
                raise Fehler(400, "Dateityp .%s ist nicht erlaubt." % endung)
            nid = g("id") or ("f" + uuid.uuid4().hex)
            if not ID_OK.match(nid):
                raise Fehler(400, "Ungültige Kennung.")
            x = {"anlage": g("anlage")[:64], "name": name, "kat": g("kat"), "bezug": g("bezug")[:120], "meta": _json(g("meta"), {})}
            if ab:
                inhalt = self.body(int(cfg["max_upload_mb"]) * 1048576)
                with schreib_sperre:
                    da = datei_aufheben(d, nid, x, inhalt, ich["name"], self.absender(ich), ab.text)
                raise Fehler(403, ab.text, {"aufgehoben": True} if da else None)
            if d.execute("SELECT 1 FROM dateien WHERE id=?", (nid,)).fetchone() or AD.bekannt(d, "datei", nid):
                return self.antwort(200, {"id": nid, "schon": True})   # erneut gesendet (Warteschlange): nichts doppelt
            plan = datei_anlegen(d, nid, x, self.body(int(cfg["max_upload_mb"]) * 1048576), ich["name"])
            return self.antwort(200, dict({"id": nid}, **plan))
        if not ID_OK.match(fid or "-"):
            raise Fehler(400, "Ungültige Kennung.")
        if m in ("PUT", "DELETE"):
            K.zustand["dateien"] = True          # am Gerät: Angaben bzw. Löschung beim nächsten Abgleich an den Server geben
        r = d.execute("SELECT * FROM dateien WHERE id=?", (fid,)).fetchone()
        if not r or (V is not None and r["anlage"] not in allgemein and r["anlage"] not in V):
            raise Fehler(404, "Datei nicht gefunden.", None if r else {"grund": "unterwegs"})     # Datensatz schon da, Datei noch nicht übertragen
        if m in ("PUT", "DELETE") and (r["bezug"] or "").startswith("vorlage:"):
            self.darf(ich, 3)
        if m == "GET":
            p = datei_pfad(fid)
            grund = "" if os.path.exists(p) else K.datei_nachladen(fid) if cfg.get("geraet") else "fehlt"
            if grund:
                raise Fehler(404, "Die Datei fehlt auf dem Server." if grund == "fehlt" else "Die Datei liegt noch nicht auf diesem Gerät.", {"grund": grund})
            inhalt = datei_lesen(p)
            if cfg.get("geraet") and not r["weg"]:
                K.datei_genutzt(fid)
            typ = INLINE.get(r["endung"], "application/octet-stream")
            art = "inline" if r["endung"] in INLINE and g("download") != "1" else "attachment"
            return self.antwort(200, inhalt, typ, {"Content-Disposition": "%s; filename*=UTF-8''%s" % (art, quote(r["name"])),
                                                   "Content-Security-Policy": "sandbox", "Cache-Control": "private, max-age=86400"})
        if m == "PUT":
            self.darf(ich, 1)
            x = self.json_body(65536)
            if r["weg"]:
                if x.get("weg") is not False:
                    raise Fehler(409, "Die Datei liegt im Papierkorb.")
                if not zurueck_darf(d, ich, "datei", dict(r), _json(r["meta"], {}).get("geloeschtVon")):
                    raise Fehler(403, "Wiederherstellen ist für dich nicht freigegeben.")
                datei_zurueck(d, r)
                verlauf(ich["name"], "Datei wiederhergestellt", r["name"])
                return self.antwort(200, {"ok": True})
            am = _json(r["meta"], {})
            for k in ("titel", "rev", "datum", "notiz", "planart"):
                if k in x:
                    am[k] = str(x[k])[:300]
            if "gueltig" in x:
                am["gueltig"] = bool(x["gueltig"])
            for k in ("ausgewertet", "ziel"):
                if k in x:
                    am[k] = str(x[k] or "")[:300]
            for k in ("ganzerAuftrag", "nurAuftrag"):
                if k in x:
                    am[k] = bool(x[k])
            kat = x.get("kat") if x.get("kat") in KATEGORIEN else r["kat"]
            anlage, bezug = str(x.get("anlage", r["anlage"]) or "")[:64], str(x.get("bezug", r["bezug"]) or "")[:120]
            if (anlage, bezug) != (r["anlage"] or "", r["bezug"] or ""):
                if loesch_stand(d, dict(r))[0] == "zu":
                    raise Fehler(403, "Der Auftrag ist abgeschlossen. Seine Anhänge bleiben bei ihm.")
                self.datei_umhaengen(d, V, r, anlage, bezug)
                am["zugeordnet"] = jetzt() + " " + uuid.uuid4().hex[:6]        # eindeutig; die Angaben ändern sich mit: Geräte erkennen das Umhängen am Fingerabdruck (kopplung.datei_fp)
            d.execute("UPDATE dateien SET meta=?, kat=?, anlage=?, bezug=? WHERE id=?", (json.dumps(am, ensure_ascii=False), kat, anlage, bezug, fid))
            return self.antwort(200, {"ok": True})
        if m == "DELETE":
            self.darf(ich, 1)
            if r["weg"]:
                return self.antwort(200, {"ok": True})
            p = plan_der_seite(d, fid)
            if p:
                raise Fehler(403, "Die Datei ist eine Seite des Plans „%s“ und geht nur mit ihm." % (p.get("name") or "ohne Namen"))
            u = loesch_urteil(d, ich, "datei", dict(r))
            if u != "loeschen":
                h = fotofrist(ich)
                raise Fehler(403, ZU_TEXT if u == "zu" else "Den Anhang hat jemand anders hochgeladen. Du kannst die Löschung beantragen." if u == "antrag"
                             else "Löschen darfst du nur eigene Dateien, bis %s nach dem Hochladen (Einstellungen › Benutzer & Rechte › Rechte)." % fotofrist_text(h)
                             if h else "Dateien löschen ist für dich nicht freigegeben (Einstellungen › Benutzer & Rechte › Rechte).")
            with schreib_sperre:
                datei_weg(d, r, ich["name"])
                antraege_schliessen(d, "angenommen", ich["name"], ziel=fid)
            verlauf(ich["name"], "Datei gelöscht", r["name"])
            return self.antwort(200, {"ok": True})
        raise Fehler(405, "Nicht erlaubt.")

    # --- Anlagenkennung: Anlage zu einer gescannten Kennung, auch wenn sie (noch) nicht auf dem Gerät liegt
    def qr_suchen(self, k, ich):
        m = re.search(r"[A-Z2-7]{16}", str(k).upper())
        if not m:
            raise Fehler(400, "Ungültige Kennung.")
        d = db()
        V = sicht(d, ich)
        for r in d.execute("SELECT id,d FROM daten WHERE art='anlage' AND weg=0"):
            if _json(r["d"], {}).get("qr") == m.group(0) and (V is None or r["id"] in V):
                return self.antwort(200, {"anlage": r["id"]})
        if cfg.get("geraet") and not ich.get("hub"):
            aid = K.qr_nachladen(m.group(0))      # liegt nicht auf dem Gerät: beim Server nachfragen und die Anlage holen
            if aid:
                return self.antwort(200, {"anlage": aid, "nachgeladen": True})
        raise Fehler(404, "Zu dieser Kennung gibt es keine Anlage (unbekannt oder für dich nicht freigegeben)." + (" Ohne Verbindung zum Server findet das Gerät nur Anlagen, die es schon geladen hat." if cfg.get("geraet") and not K.zustand["netz"] else ""))

    def zugang(self, ich):
        """Adressen dieses Servers zum Koppeln (QR-Code, Adresse und Port wählbar): seit 1.5.5 für jedes angemeldete Konto, das seinen
        eigenen Kopplungscode abholt; Benutzerliste und Bluetooth bleiben dem Administrator vorbehalten."""
        adr, name, hinweis = eigene_adressen(self.headers.get("Host") or "")
        host, port = self.headers.get("Host") or "", cfg.get("aussen_port") or cfg["port"]
        ports = list(dict.fromkeys(x for x in (port, HTTPS.get("port")) if x))      # beide nehmen https an
        return self.antwort(200, {"adressen": ["https://%s:%s" % (a_, x) for x in ports for a_ in adr], "host": host, "name": name, "hinweis": hinweis, "kennung": meta("kennung"), "ips": adr,
                                  "ports": {"http": port, "https": HTTPS.get("port"), "schema": "https"},      # http: Hauptport
                                  "https": dict(HTTPS) if HTTPS else None, "registrierung": bool(vorgaben_server(db()).get("registrierung"))})

    # --- Mail-Versand: eigener Ausgangsserver je Benutzer, Anhänge als PDF, Postausgang, Versandnachweis
    def mail_cfg(self, ich, pflicht=True):
        c, hindert = mail_wirksam(db(), ich["id"])
        if pflicht and hindert:
            raise Fehler(409, hindert)
        return c

    def mail_allgemein_api(self, m, teile, ich):
        """Allgemeines Postfach: Der Administrator trägt Server, Adresse und Kennwort einmal ein; dann gehen alle Mails darüber hinaus."""
        import post
        d = db()
        self.darf(ich, 3)
        if cfg.get("geraet"):
            raise Fehler(400, "Das allgemeine Postfach stellt der Administrator am Server ein.")
        alt = d.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (MAIL_ALLGEMEIN,)).fetchone()
        if m == "GET" and not teile:
            c = _json(alt["d"], {}) if alt else {}
            return self.antwort(200, dict({"sicherheit": "starttls", "port": 587}, **c, aktiv=post.bereit(c), pw_gesetzt=bool(alt and mail_pw_aus(MAIL_ALLGEMEIN, alt["pw"]))))
        if m == "PUT" and not teile:
            x = self.json_body(65536)
            try:
                c = post.einstellungen_rein(x)
            except ValueError as e:
                raise Fehler(400, str(e))
            if not post.bereit(c):
                raise Fehler(400, "Bitte Adresse und Ausgangsserver des allgemeinen Postfachs angeben.")
            c = {k: c[k] for k in ("absender", "absender_name", "server", "port", "sicherheit", "benutzer")}
            pw = mail_pw_ein(MAIL_ALLGEMEIN, str(x["passwort"])[:500]) if isinstance(x.get("passwort"), str) and x["passwort"] != "" else (alt["pw"] if alt else "")
            if x.get("passwort_loeschen"):
                pw = ""
            d.execute("INSERT OR REPLACE INTO kontomail(benutzer,d,pw) VALUES(?,?,?)", (MAIL_ALLGEMEIN, json.dumps(c, ensure_ascii=False), pw))
            verlauf(ich["name"], "Allgemeines Mail-Postfach eingestellt", "%s über %s" % (c["absender"], c["server"]))
            return self.antwort(200, {"ok": True})
        if m == "DELETE" and not teile:
            d.execute("DELETE FROM kontomail WHERE benutzer=?", (MAIL_ALLGEMEIN,))
            if alt:
                verlauf(ich["name"], "Allgemeines Mail-Postfach entfernt", "")
            return self.antwort(200, {"ok": True})
        if m == "POST" and teile == ["test"]:
            c, apw = mail_allgemein(d)
            if not c:
                raise Fehler(409, "Es ist kein allgemeines Postfach eingetragen.")
            pw = mail_pw_aus(MAIL_ALLGEMEIN, apw)
            if pw is None and c.get("benutzer"):
                raise Fehler(409, "Das Kennwort des allgemeinen Postfachs ist nicht mehr lesbar. Bitte neu eintragen.")
            try:
                post.senden_roh(dict(c, pw=pw or ""), [c["absender"]], [], "BMA Servicebuch – Testmail", "Diese Testmail bestätigt die Einstellungen des allgemeinen Postfachs im BMA Servicebuch.", [])
            except post.MailFehler as e:
                raise Fehler(502, e.text)
            return self.antwort(200, {"ok": True, "an": c["absender"]})
        raise Fehler(404, "Unbekannte Anfrage.")

    def mail(self, m, teile, q, ich):
        import post
        import pdfwandler
        d = db()
        a = teile[0] if teile else ""
        self.darf(ich, 1)
        if a == "allgemein":
            return self.mail_allgemein_api(m, teile[1:], ich)
        if a == "einstellungen" and m == "GET":
            r = d.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (ich["id"],)).fetchone()
            c = _json(r["d"], {}) if r else {}
            allg = mail_allgemein(d)[0]
            return self.antwort(200, dict({"sicherheit": "starttls", "port": 587}, **c, pw_gesetzt=bool(r and mail_pw_aus(ich["id"], r["pw"])), pdf=bool(pdfwandler.verfuegbar()),
                                          allgemein={"absender": allg["absender"], "absender_name": allg.get("absender_name") or ""} if allg else None))
        if a == "einstellungen" and m == "PUT":
            x = self.json_body(65536)
            try:
                c = post.einstellungen_rein(x)
            except ValueError as e:
                raise Fehler(400, str(e))
            alt = d.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (ich["id"],)).fetchone()
            if mail_allgemein(d)[0]:        # mit allgemeinem Postfach gibt die Oberfläche nur die eigenen Angaben; der eigene Ausgangsserver bleibt gespeichert
                c = dict(_json(alt["d"], {}) if alt else {"server": "", "port": 0, "sicherheit": "starttls", "benutzer": "", "kopie_an_mich": False},
                         **{k: c[k] for k in ("absender", "absender_name", "antwort_an", "signatur")})
            pw = mail_pw_ein(ich["id"], str(x["passwort"])[:500]) if isinstance(x.get("passwort"), str) and x["passwort"] != "" else (alt["pw"] if alt else "")
            if x.get("passwort_loeschen"):
                pw = ""
            d.execute("INSERT OR REPLACE INTO kontomail(benutzer,d,pw) VALUES(?,?,?)", (ich["id"], json.dumps(c, ensure_ascii=False), pw))
            if cfg.get("geraet"):
                K.m_setz("hub_mail_lokal", "1")
            else:
                u = PK.unterschied(*({k: b.get(k) for k in ("absender", "server", "port", "sicherheit", "benutzer")} for b in (_json(alt["d"], {}) if alt else {}, c)),
                                   namen={"absender": "Absender", "server": "Ausgangsserver", "port": "Port", "sicherheit": "Verschlüsselung", "benutzer": "Benutzername"})
                if x.get("passwort_loeschen") or (isinstance(x.get("passwort"), str) and x["passwort"] != ""):
                    u.append(["Kennwort", "", "gelöscht" if x.get("passwort_loeschen") else "geändert"])
                if u:
                    verlauf(ich["name"], "E-Mail-Zugang geändert", aend=u)
            return self.antwort(200, {"ok": True})
        if a == "versand" and m == "GET":
            anlage = (q.get("anlage") or [""])[0]
            V = sicht(d, ich)
            if V is not None and anlage not in V:
                raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
            rows = d.execute("SELECT id,zeit,wer,an,betreff,anhaenge,dateien,status FROM mailversand WHERE anlage=? ORDER BY id DESC LIMIT 500", (anlage,)).fetchall()
            return self.antwort(200, {"liste": [dict(r, anhaenge=_json(r["anhaenge"], []), dateien=_json(r["dateien"], [])) for r in rows]})
        if a == "postausgang" and m == "GET":
            rows = d.execute("SELECT id,anlage,d,zeit,versuche,fehler FROM postausgang WHERE benutzer=? ORDER BY id", (ich["id"],)).fetchall()
            return self.antwort(200, {"liste": [dict(id=r["id"], anlage=r["anlage"], zeit=r["zeit"], versuche=r["versuche"], fehler=r["fehler"] or "",
                                                     **{k: _json(r["d"], {}).get(k) for k in ("an", "kopie", "betreff", "namen")}) for r in rows]})
        if a == "postausgang" and m == "DELETE" and len(teile) > 1 and teile[1].isdigit():
            r = d.execute("SELECT id FROM postausgang WHERE id=? AND benutzer=?", (int(teile[1]), ich["id"])).fetchone()
            if not r:
                raise Fehler(404, "Diese Mail liegt nicht (mehr) im Postausgang.")
            postausgang_entfernen(d, r["id"])
            return self.antwort(200, {"ok": True})
        if a == "postausgang" and m == "POST" and teile[1:] == ["senden"]:
            return self.antwort(200, postausgang_senden(nur=ich["id"]))
        if not darf_taetig(ich, "mail"):
            raise Fehler(403, "Der Mail-Versand ist für dich nicht freigegeben.")
        if a == "test" and m == "POST":
            c = self.mail_cfg(ich)
            if not c["eigene"]:
                raise Fehler(409, "Bitte zuerst unter Einstellungen › Mein Konto › E-Mail die eigene Adresse eintragen: Dorthin geht die Testmail.")
            try:
                mail_abschicken(c, [c["eigene"]], [], "BMA Servicebuch – Testmail", "Diese Testmail bestätigt die E-Mail-Einstellungen von %s im BMA Servicebuch.\n\n%s" % (ich["name"], c.get("signatur") or ""), [])
            except post.MailFehler as e:
                raise Fehler(502, e.text)
            return self.antwort(200, {"ok": True, "an": c["eigene"]})
        if a == "vorschlag" and m == "GET":
            anlage = (q.get("anlage") or [""])[0]
            V = sicht(d, ich)
            if V is not None and anlage not in V:
                raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
            an = anlage_daten(d, anlage)
            ob = d.execute("SELECT d FROM daten WHERE id=? AND art='objekt'", (an.get("objekt") or "",)).fetchone()
            ob = _json(ob["d"], {}) if ob else {}
            au_id = (q.get("auftrag") or [""])[0]
            au = d.execute("SELECT d FROM daten WHERE id=? AND art='auftrag' AND weg=0", (au_id,)).fetchone() if au_id else None
            au = _json(au["d"], {}) if au else {}
            if au and V is not None and not auftrag_anlagen(au) & V:
                au = {}
            haupt = au.get("kunde") or an.get("kunde") or (ST.kunden_des_objekts(ob) or [("",)])[0][0]   # Auftragskunde, Vertragskunde, erster Objektkunde
            kids = [haupt] + [x[0] for x in ST.kunden_des_objekts(ob) if x[2] and x[0] != haupt]           # + Kunden mit Haken „erhält Protokolle“
            kontakte = list(au.get("kontakte") or []) + list(ob.get("kontakte") or [])
            kd = {}
            for kid in kids:
                r_ = d.execute("SELECT d FROM daten WHERE id=? AND art='kunde' AND weg=0", (kid or "",)).fetchone()
                k_ = _json(r_["d"], {}) if r_ else {}
                kd = kd or k_
                kontakte += k_.get("kontakte") or []
            emp = []
            for e in ST.kontakt_mails(kontakte):
                if post.MAIL_RX.match(e["email"]) and e["email"].lower() not in (x["email"].lower() for x in emp):
                    emp.append(e)
            c, hindert = mail_wirksam(d, ich["id"])
            return self.antwort(200, {"empfaenger": emp, "signatur": c.get("signatur") or "", "bereit": post.bereit(c) or bool(c.get("ueber_server")), "allgemein": c["absender"] if c.get("allgemein") else "", "eigene": c.get("eigene") or "", "pdf": bool(pdfwandler.verfuegbar()),
                                      "anlage": " – ".join(x for x in (kd.get("name"), ob.get("name"), an.get("bez")) if x)})
        if a == "senden" and m == "POST":
            c = self.mail_cfg(ich)
            x = self.json_body(48 * 1048576)
            try:
                an, kopie = post.adressen(x.get("an")), post.adressen(x.get("kopie"))
            except ValueError as e:
                raise Fehler(400, str(e))
            if not an:
                raise Fehler(400, "Bitte mindestens einen Empfänger angeben.")
            betreff, text = str(x.get("betreff") or "").strip()[:200], str(x.get("text") or "")[:TEXT_MAX]
            if not betreff:
                raise Fehler(400, "Bitte einen Betreff angeben.")
            anlage = str(x.get("anlage") or "")[:64]
            V = sicht(d, ich)
            if V is not None and anlage and anlage not in V:
                raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
            anh, ids = [], []
            for fid in x.get("dateien") if isinstance(x.get("dateien"), list) else []:
                r = d.execute("SELECT * FROM dateien WHERE id=? AND weg=0", (str(fid),)).fetchone() if isinstance(fid, str) and ID_OK.match(fid) else None
                if not r or (V is not None and r["anlage"] not in ("", "vorlagen", "wiki") and r["anlage"] not in V) or not (os.path.exists(datei_pfad(r["id"])) or (cfg.get("geraet") and not K.datei_nachladen(r["id"]))):
                    raise Fehler(404, "Ein gewähltes Dokument gibt es nicht (mehr).")
                anh.append((r["name"], INLINE.get(r["endung"], mimetypes.guess_type(r["name"])[0] or "application/octet-stream").split(";")[0], datei_lesen(datei_pfad(r["id"]))))
                ids.append(r["id"])
            for pr in x.get("protokolle") if isinstance(x.get("protokolle"), list) else []:
                if not isinstance(pr, dict) or not isinstance(pr.get("html"), str) or not pr["html"].strip():
                    raise Fehler(400, "Ungültiges Protokoll.")
                # P4.3: das Protokoll nach einem zweiten Abschluss wird gerade neu erzeugt – das alte HTML nicht versenden
                if isinstance(pr.get("bezug"), str) and ID_OK.match(pr["bezug"]):
                    br = d.execute("SELECT d,anlage FROM daten WHERE id=? AND art IN ('pruefung','einsatz') AND weg=0", (pr["bezug"],)).fetchone()
                    if br and (V is None or br["anlage"] in V) and _json(br["d"], {}).get("protokoll_neu"):
                        raise Fehler(409, "Protokoll wird neu erstellt – bitte einen Moment")
                try:
                    pdf = pdfwandler.html_zu_pdf(pr["html"])      # Anhänge immer als PDF
                except RuntimeError as e:
                    raise Fehler(503, str(e))
                nm = re.sub(r'[\\/:*?"<>|\r\n]+', "_", str(pr.get("name") or "Protokoll").strip())[:120] or "Protokoll"
                anh.append((nm + ".pdf", "application/pdf", pdf))
                if isinstance(pr.get("bezug"), str) and ID_OK.match(pr["bezug"]):
                    ids.append(pr["bezug"])
            if not anh and not text.strip():
                raise Fehler(400, "Die Mail hat weder Text noch Anhang.")
            if sum(len(b) for _, _, b in anh) > 30 * 1048576:
                raise Fehler(413, "Die Anhänge sind zusammen größer als 30 MB.")
            auftrag = {"an": an, "kopie": kopie, "betreff": betreff, "text": text, "namen": [n for n, _, _ in anh], "ids": ids}
            try:
                mail_abschicken(c, an, kopie, betreff, text, anh, c["bcc"])
            except post.MailFehler as e:
                if not e.netz:
                    raise Fehler(502, e.text)
                # keine Verbindung zum Ausgangsserver: in den Postausgang, der Server versucht es alle paar Minuten erneut
                with schreib_sperre:      # Nummer selbst vergeben (auf einem Gerät läuft das Einfügen über eine Sicht)
                    pid = d.execute("SELECT COALESCE(MAX(id),0)+1 FROM postausgang").fetchone()[0]
                    d.execute("INSERT INTO postausgang(id,benutzer,wer,anlage,d,zeit,versuche,fehler) VALUES(?,?,?,?,?,?,1,?)", (pid, ich["id"], ich["name"], anlage, json.dumps(auftrag, ensure_ascii=False), jetzt(), e.text))
                ordner = os.path.join(pfad(cfg["daten"]), "postausgang", str(pid))
                merk = []
                for i, (n, mime, b) in enumerate(anh):
                    datei_schreiben(os.path.join(ordner, "%d.bin" % i), b)
                    merk.append([n, mime])
                datei_schreiben(os.path.join(ordner, "anhaenge.json"), json.dumps(merk).encode("utf-8"))
                return self.antwort(202, {"wartet": True, "id": pid, "hinweis": e.text + " Die Mail liegt im Postausgang und wird automatisch erneut gesendet."})
            mail_nachweis(d, anlage, ich["name"], auftrag, "gesendet")
            verlauf(ich["name"], "Mail gesendet", mail_ziel(betreff, an + kopie))
            return self.antwort(200, {"ok": True})
        raise Fehler(404, "Unbekannte Anfrage.")

    # --- Importe
    def parser(self, ich, art):
        self.darf(ich, 1)
        import importe as I
        name = unquote(self.headers.get("X-Dateiname", ""))
        b = self.body(100 * 1048576)
        try:
            r = I.ereignislog(b, name) if art == "ereignislog" else I.melderquelle(b, name)
        except I.ImportFehler as e:
            raise Fehler(422, str(e))
        if r is None:
            raise Fehler(422, "Das Format wurde nicht erkannt.")
        return self.antwort(200, r)

    def geraete(self, m, k, ich):
        """Angemeldete Geräte: eigene sehen alle; wer Geräte verwalten darf (Recht „geraete“, Auslieferung Administrator), sieht alle Geräte, meldet ab oder lässt sie löschen."""
        d = db()
        admin = darf_verw(ich, "geraete")
        if m == "GET":
            sql = "SELECT substr(s.h,1,16) AS k, s.geraet, s.angelegt, s.zuletzt, s.loeschen, s.benutzer, b.name, (s.h=?) AS dieses FROM sitzungen s JOIN benutzer b ON b.id=s.benutzer"
            rows = d.execute(sql + ("" if admin else " WHERE s.benutzer=?") + " ORDER BY s.zuletzt DESC", (ich["h"],) if admin else (ich["h"], ich["id"])).fetchall()
            return self.antwort(200, {"liste": [dict(r) for r in rows]})
        if m != "POST" or not re.match(r"^[0-9a-f]{16}$", k or ""):
            raise Fehler(400, "Ungültige Anfrage.")
        x = self.json_body(4096)
        aktion = x.get("aktion")
        r = d.execute("SELECT s.h, s.benutzer, s.geraet, b.name FROM sitzungen s JOIN benutzer b ON b.id=s.benutzer WHERE substr(s.h,1,16)=?", (k,)).fetchone()
        if not r:
            raise Fehler(404, "Das Gerät ist nicht mehr angemeldet.")
        if r["benutzer"] != ich["id"] and not admin:
            raise Fehler(403, "Fremde Geräte darf nur ein Administrator abmelden.")
        if aktion == "abmelden":
            d.execute("DELETE FROM sitzungen WHERE h=?", (r["h"],))
        elif aktion == "loeschen":
            if r["h"] == ich["h"]:
                raise Fehler(409, "Das eigene, gerade benutzte Gerät leerst du unter Einstellungen › Mein Konto › Meine Geräte › „Gerät leeren“.")
            d.execute("UPDATE sitzungen SET loeschen=1 WHERE h=?", (r["h"],))
        else:
            raise Fehler(400, "Unbekannte Aktion.")
        verlauf(ich["name"], "Gerät abgemeldet" if aktion == "abmelden" else "Fernlöschung angeordnet", "%s (%s)" % (r["geraet"] or "Gerät", r["name"]))
        return self.antwort(200, {"ok": True})

    def abgleichsdatei(self, ich):
        """Änderungen eines Geräts ohne Netz übernehmen (Datei per USB-Stick, E-Mail oder Bluetooth-Dateiübertragung).
        Es gelten die Rechte des einlesenden Benutzers; Urheber im Verlauf: „Name (Abgleichsdatei von …)“."""
        self.darf(ich, 1)
        import base64
        x = self.json_body(700 * 1048576)
        if not isinstance(x, dict) or x.get("art") != "abgleichsdatei" or not isinstance(x.get("aenderungen"), list):
            raise Fehler(422, "Das ist keine Abgleichsdatei des BMA Servicebuchs.")
        if x.get("kennung") and x["kennung"] != meta("kennung"):
            raise Fehler(409, "Die Abgleichsdatei stammt von einem Gerät, das mit einem anderen Server verbunden war.")
        wer = "%s (Abgleichsdatei von %s)" % (ich["name"], str(x.get("von", "?"))[:60])
        erg, fehler, abgel = 0, [], []
        d = db()
        with schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                for a_ in loeschen_zuletzt(x["aenderungen"][:20000]):
                    try:
                        zusammenfuehren(d, wer, a_, ich)
                        erg += 1
                    except Fehler as e:
                        fehler.append({"id": a_.get("id") if isinstance(a_, dict) else None, "code": e.code, "fehler": e.text}); abgel.append(a_)
                        if neuen_ablegen(d, a_, e, wer):
                            continue
                        protokoll_konflikt = e.code == 409 and isinstance(a_, dict) and a_.get("art") in ("pruefung", "einsatz")
                        if protokoll_konflikt or e.extra.get("ablegen"):
                            konflikt_ablegen(d, a_, e, wer)       # wie beim Abgleich: abgelehnte Felder unter Einstellungen › Abgleich › Konflikte (P1.2)
                        else:
                            aenderung_aufheben(d, a_, e, wer)
                interne_wieder_schliessen(d, wer, ich, abgel)
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        n_dat, V = 0, sicht(d, ich)
        for f in x.get("dateien") or []:
            if not isinstance(f, dict) or not ID_OK.match(str(f.get("id", ""))) or d.execute("SELECT 1 FROM dateien WHERE id=?", (f["id"],)).fetchone() \
                    or AD.bekannt(d, "datei", f["id"]):
                continue
            name = str(f.get("name") or "Datei")[:180]
            endung = name.rsplit(".", 1)[-1].lower() if "." in name else ""
            if endung not in ENDUNGEN:
                continue
            # dieselben Regeln wie beim Hochladen (dateien): Sicht auf die Anlage, Firmenvorlagen nur Administrator, Größe, Logo, bekannte Angaben
            anlage, bezug = str(f.get("anlage") or "")[:64], str(f.get("bezug") or "")[:120]
            try:
                if bezug.startswith("vorlage:") and STUFE[ich["rolle"]] < 3:
                    raise Fehler(403, "Firmenvorlagen legt nur ein Administrator ab.")
                if V is not None and anlage and anlage not in ("vorlagen", "wiki") and anlage not in V:
                    raise Fehler(403, "Diese Anlage ist für dich nicht freigegeben.")
                try:
                    inhalt = base64.b64decode(str(f.get("inhalt", "")), validate=True)
                except ValueError:
                    raise Fehler(422, "Der Inhalt der Datei ist beschädigt.")
                if len(inhalt) > int(cfg["max_upload_mb"]) * 1048576:
                    raise Fehler(413, "Die Datei ist zu groß.")
                if bezug == "vorlage:logo" and (len(inhalt) > 512 * 1024 or (endung == "svg" and re.search(rb"<script|\son\w+\s*=", inhalt, re.I))):
                    raise Fehler(422, "Das Firmenlogo muss eine PNG- oder SVG-Datei bis 512 KB ohne Skripte sein.")
            except Fehler as e:
                fehler.append({"id": f["id"], "code": e.code, "fehler": "%s: %s" % (name, e.text)})
                continue
            fm = f.get("meta") if isinstance(f.get("meta"), dict) else {}
            fm = {k: str(v)[:300] if not isinstance(v, bool) else v for k, v in fm.items() if k in DATEI_META}
            datei_schreiben(datei_pfad(f["id"]), inhalt)
            d.execute("INSERT INTO dateien(id,anlage,name,endung,kat,bezug,groesse,sha,von,zeit,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                      (f["id"], anlage, name, endung, f.get("kat") if f.get("kat") in KATEGORIEN else "Sonstiges", bezug,
                       len(inhalt), hashlib.sha256(inhalt).hexdigest(), wer, jetzt(), json.dumps(fm, ensure_ascii=False)))
            n_dat += 1
        verlauf(ich["name"], "Abgleichsdatei eingelesen", "%s: %d Änderungen, %d Dateien" % (x.get("von", ""), erg, n_dat))
        return self.antwort(200, {"uebernommen": erg, "dateien": n_dat, "fehler": fehler})

    def import_servicebuch(self, ich, q):
        """Export eines anderen BMA-Servicebuch-Servers einlesen (Umzug, Zusammenlegen). Vorhandenes wird feldweise zusammengeführt."""
        self.darf_recht(ich, "sicherung", voll=True)
        x = self.json_body(512 * 1048576)
        if not isinstance(x, dict) or x.get("app") != "BMA Servicebuch" or not isinstance(x.get("daten"), list):
            raise Fehler(422, "Das ist kein Export des BMA Servicebuchs (Einstellungen › Server & Sicherung › Sicherung).")
        anzahl, hinweise, gueltig = {}, [], []
        for rec in x["daten"]:
            if not isinstance(rec, dict) or rec.get("art") not in ARTEN or not isinstance(rec.get("id"), str) or not ID_OK.match(rec["id"]) or not isinstance(rec.get("d"), dict):
                continue
            if rec.get("weg"):
                continue
            felder = {k: v for k, v in rec["d"].items() if FELD_OK.match(k)}
            gueltig.append({"id": rec["id"], "art": rec["art"], "basis": 0, "felder": felder})
            anzahl[rec["art"]] = anzahl.get(rec["art"], 0) + 1
        verworfen = len(x["daten"]) - len(gueltig)
        if verworfen:
            hinweise.append("%d gelöschte oder ungültige Einträge wurden nicht übernommen." % verworfen)
        hinweise.append("Dateien (Dokumente, Fotos) sind nicht Teil des Exports; sie bleiben auf dem alten Server bzw. in dessen Sicherung.")
        bericht = {"anzahl": anzahl, "hinweise": hinweise, "version": x.get("version", ""), "erstellt": x.get("erstellt", "")}
        if (q.get("probe") or [""])[0] == "1":
            return self.antwort(200, {"bericht": bericht})
        d = db()
        with schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                fest, geloescht = 0, 0
                spaeter = {"aufgabe": 1, "termin": 1, "terminserie": 1}   # 1.9.0: erst nach Einsätzen und Prüfungen (Aufgaben prüfen ihre Phase)
                for rec in sorted(gueltig, key=lambda r: spaeter.get(r["art"], 0)):
                    try:
                        zusammenfuehren(d, ich["name"], rec, ich, umzug=True)
                    except Fehler as e:
                        if e.extra.get("geloescht"):
                            geloescht += 1
                        else:
                            fest += 1
                if fest:
                    hinweise.append("%d Einträge waren hier schon abgeschlossen und blieben unverändert." % fest)
                hinweise += import_geloescht(geloescht)
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        verlauf(ich["name"], "Servicebuch-Export übernommen", PK.anzahl_text(anzahl))
        return self.antwort(200, {"bericht": bericht})


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128
    allow_reuse_address = True
    tls = None                           # ssl.SSLContext: der Port nimmt dann http und https an (das erste Byte entscheidet)

    def process_request_thread(self, request, client_address):
        """Je Verbindung im eigenen Thread, damit ein langsamer Verbindungsaufbau die anderen nicht aufhält."""
        if self.tls:
            try:
                request.settimeout(20)
                if request.recv(1, socket.MSG_PEEK) == b"\x16":        # TLS-Handshake
                    request = self.tls.wrap_socket(request, server_side=True)
                request.settimeout(None)
            except OSError:              # auch ssl.SSLError: z. B. Zertifikat im Browser abgelehnt
                return self.shutdown_request(request)
        super().process_request_thread(request, client_address)


def admin_cli():
    import getpass
    d = db()
    login = input("Anmeldename des Administrators: ").strip()
    name = input("Vollständiger Name: ").strip()
    pw = getpass.getpass("Neues Passwort (mindestens %d Zeichen): " % PWR.MINDESTENS)
    if not login or not name:
        print("Abgebrochen: Angaben unvollständig.")
        return
    try:
        passwort_pruefen(pw, login, name)
    except Fehler as e:
        print("Abgebrochen: " + e.text)
        return
    r = d.execute("SELECT id FROM benutzer WHERE login=?", (login,)).fetchone()
    if r:
        d.execute("UPDATE benutzer SET rolle='Administrator', aktiv=1, name=? WHERE id=?", (name, r["id"]))
        pw_setzen(d, r["id"], pw, False)
        verlauf("Server (Befehlszeile)", "Benutzer geändert", name, aend=[["Rolle", "", "Administrator"], ["Passwort", "", "neu gesetzt"]])
        print("Passwort und Rolle von %s neu gesetzt." % login)
    else:
        benutzer_anlegen(d, login, name, "Administrator", pw, wechseln=False)
        verlauf("Server (Befehlszeile)", "Benutzer angelegt", name, aend=[["Rolle", "", "Administrator"]])
        print("Administrator %s angelegt." % login)
    if SCHUTZ:
        SCHUTZ.freigeben(login)      # eine Sperre nach Fehlversuchen endet damit
        print("Wartezeiten und Sperren für %s sind aufgehoben. Falls die Anmeldung trotzdem wartet: Server neu starten." % login)


def rechte_eng():
    """Linux und macOS: Datenordner, Einstellungsdatei und alles, was das Programm anlegt, gehören nur dem Konto, unter dem es läuft
    (30.12.2026) – bei jeder Installationsart gleich. Ein Datenordner, den Gruppe oder andere betreten dürfen, wird einmal samt Inhalt
    umgestellt; was der Betreiber danach an einem Unterordner selbst freigibt, bleibt. In der Android-App regelt das System den Zugriff."""
    if os.name != "posix" or cfg.get("app"):
        return
    os.umask(0o077)
    ordner = pfad(cfg["daten"])

    def eng(p):
        try:
            st = os.lstat(p)
            if not stat.S_ISLNK(st.st_mode) and st.st_mode & 0o077:
                os.chmod(p, stat.S_IMODE(st.st_mode) & 0o700)
        except OSError:
            pass                # gehört einem anderen Konto (z. B. Programmordner des Dienstes): bleibt, wie es ist
    try:
        os.makedirs(ordner, exist_ok=True)
        if os.stat(ordner).st_mode & 0o077:
            eng(ordner)
            for wurzel, dirs, dateien in os.walk(ordner):
                for n in dirs + dateien:
                    eng(os.path.join(wurzel, n))
    except OSError:
        pass
    if not cfg.get("geraet"):
        eng(EINST)


def vorbereiten(c):
    """Einstellungen übernehmen, Datenbank und Protokolldatei öffnen (Server und Gerät)."""
    global cfg
    cfg = c
    rechte_eng()
    import pdfwandler
    pdfwandler.EIGEN.update(browser=str(cfg.get("pdf_browser") or ""), gs=str(cfg.get("ghostscript") or ""))
    db_start()
    if not log.handlers:
        hd = RotatingFileHandler(os.path.join(pfad(cfg["daten"]), "server.log"), maxBytes=2_000_000, backupCount=3, encoding="utf-8")
        hd.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        log.addHandler(hd)
        log.setLevel(logging.INFO)
    if cfg.get("geraet"):
        K.cfg_anwenden()
        K.frist_pruefen()               # Sperrfrist schon beim Start abgelaufen: Passwort-Fassungen des Schlüssels löschen


def geraet_start(daten, web, port, app=False, takt=10):
    """Vollständiges Servicebuch auf dem Gerät starten (Android-App, geraet.py): eigene Datenbank, nur über 127.0.0.1 erreichbar, gleicht mit dem
    gekoppelten Server ab. Liefert (Server-Objekt, Port)."""
    if not T.AES:
        raise RuntimeError("Für das Servicebuch auf einem Gerät fehlt das Paket „cryptography“ (AES-256-GCM). Bitte installieren: pip install cryptography")
    c = dict(STANDARD)
    c.update(adresse="127.0.0.1", port=int(port), daten=os.path.abspath(daten), web=os.path.abspath(web), geraet=True, app=bool(app), hub_takt=takt,
             lokal_token=secrets.token_urlsafe(24) if app else "")      # Android-App: nur die eigene Oberfläche darf den Dienst ansprechen (seit 1.5.2)
    vorbereiten(c)
    db().execute("DELETE FROM sitzungen")         # frühere Anmeldungen gelten nach einem Neustart nicht mehr (siehe Handler.ich)
    srv = Server(("127.0.0.1", int(port)), Handler)
    cfg["port"] = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    threading.Thread(target=hintergrund, daemon=True).start()
    threading.Thread(target=K.schleife, daemon=True).start()
    try:
        ok_p, txt_p = P.bruecke_starten()     # Laptop: Bluetooth für die App (Partnerabgleich), wenn eingeschaltet
        if ok_p:
            log.info("Partner-Brücke: %s", txt_p)
    except Exception:
        log.exception("Partner-Brücke nicht gestartet")
    log.info("Start %s als Gerät auf Port %s", VERSION, cfg["port"])
    return srv, cfg["port"]


def stamm_umstellen():
    """Einmalige Umstellung der Stammdaten auf 1.8.0 (Spec A2): objekt.kunde → kr_-Verbindung, leerer Vertragskunde ← Objektkunde,
    Ansprechpartner-Text des Auftrags → kontakte. Läuft nur am Server (nicht auf gekoppelten Geräten), mit neuer Sequenz, damit Geräte es abholen."""
    if cfg.get("geraet") or meta("stamm18") == "1":
        return
    d = db()
    with d:
        objekte = {r["id"]: _json(r["d"], {}) for r in d.execute("SELECT id,d FROM daten WHERE art='objekt'")}
        aend = []
        for r in d.execute("SELECT id,art,d FROM daten WHERE art IN ('anlage','auftrag') AND weg=0"):
            x = _json(r["d"], {})
            f = ST.anlage_umstellen(x, objekte.get(x.get("objekt"))) if r["art"] == "anlage" else ST.auftrag_umstellen(x)
            if f:
                aend.append((r["id"], f))
        aend += [(oid, f) for oid, f in ((oid, ST.objekt_umstellen(o)) for oid, o in objekte.items()) if f]
        for rid, f in aend:
            row = d.execute("SELECT d,fv FROM daten WHERE id=?", (rid,)).fetchone()
            dd, fv, seq = json.loads(row["d"]), json.loads(row["fv"] or "{}"), naechste_seq(d)
            for k, v in f.items():
                dd[k] = v
                fv[k] = seq
            d.execute("UPDATE daten SET d=?, v=?, fv=?, zeit=? WHERE id=?", (json.dumps(dd, ensure_ascii=False), seq, json.dumps(fv), jetzt(), rid))
        d.execute("INSERT INTO meta(k,v) VALUES('stamm18','1') ON CONFLICT(k) DO UPDATE SET v='1'")
    if aend:
        log.info("Stammdaten 1.8.0: %d Datensätze umgestellt", len(aend))


def phasen_umstellen():
    """Einmalige Umstellung auf 1.9.0 (Spec B4): To-do-Notizen von Vorgängen mit Auftrag werden Aufgaben (Kennung ag_<vorgang>_<notiz>),
    die Notizfelder null. Nur am Server, mit neuer Sequenz, damit Geräte es abholen."""
    if cfg.get("geraet") or meta("phasen19") == "1":
        return
    d = db(); n = 0
    with d:
        for r in d.execute("SELECT id,d FROM daten WHERE art IN ('einsatz','pruefung') AND weg=0").fetchall():
            aufgaben, felder = PHS.todos_zu_aufgaben(r["id"], _json(r["d"], {}))
            for aid, a in aufgaben:
                if d.execute("SELECT 1 FROM daten WHERE id=?", (aid,)).fetchone():
                    continue
                seq = naechste_seq(d)
                d.execute("INSERT INTO daten(id,art,d,v,fv,weg,anlage,von,zeit) VALUES(?,?,?,?,?,?,?,?,?)",
                          (aid, "aufgabe", json.dumps(a, ensure_ascii=False), seq, json.dumps({k: seq for k in a}), 0, a.get("anlage") or None, "Umstellung 1.9.0", jetzt()))
                n += 1
            if felder and _json(r["d"], {}).get("status") not in ("abgeschlossen", "abgebrochen"):   # abgeschlossene Protokolle bleiben unverändert
                row = d.execute("SELECT d,fv FROM daten WHERE id=?", (r["id"],)).fetchone()
                dd, fv, seq = json.loads(row["d"]), json.loads(row["fv"] or "{}"), naechste_seq(d)
                for k, v in felder.items():
                    dd[k] = v
                    fv[k] = seq
                d.execute("UPDATE daten SET d=?, v=?, fv=?, zeit=? WHERE id=?", (json.dumps(dd, ensure_ascii=False), seq, json.dumps(fv), jetzt(), r["id"]))
        d.execute("INSERT INTO meta(k,v) VALUES('phasen19','1') ON CONFLICT(k) DO UPDATE SET v='1'")
    if n:
        log.info("Phasen 1.9.0: %d To-dos als Aufgaben übernommen", n)


def main():
    vorbereiten(einstellungen_laden())
    if "--entschluesseln" in sys.argv:   # verschlüsselte Sicherung lesbar machen: python server.py --entschluesseln datei.db.enc
        import getpass
        import sicherung_krypto as SK
        quelle = sys.argv[sys.argv.index("--entschluesseln") + 1]
        with open(quelle, "rb") as f:
            blob = f.read()
        try:
            roh = SK.sicherung_entschluesseln(blob, getpass.getpass("Passwort der Sicherung: "))
        except SK.KryptoFehler as e:
            print(e)
            return
        ziel = quelle[:-4] if quelle.endswith(".enc") else quelle + ".db"
        with open(ziel, "wb") as f:
            f.write(roh)
        print("Entschlüsselt: %s" % ziel)
        return
    if "--admin" in sys.argv:
        return admin_cli()
    srv = Server((cfg["adresse"], int(cfg["port"])), Handler)
    z = zertifikat_bereit()
    if not z:
        raise SystemExit("Das Zertifikat aus einstellungen.json (zertifikat/schluessel) lässt sich nicht lesen." if cfg.get("zertifikat") and cfg.get("schluessel")
                         else "Ohne Zertifikat startet der Server nicht (https ist Pflicht). Bitte die Rechte des Ordners „zertifikat“ im Datenordner prüfen.")
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.load_cert_chain(z[0], z[1])
    Server.tls = ctx                     # jeder Port nimmt http und https an; http aus dem Netz wird umgeleitet bzw. abgewiesen (nur_https)
    HTTPS_DATEI[:] = [z[0]]
    HTTPS.update(port=int(cfg.get("aussen_port") or cfg["port"]), fp=z[2])
    if int(cfg.get("https_port") or 0) not in (0, int(cfg["port"])) and not (cfg.get("zertifikat") and cfg.get("schluessel")):
        try:                             # zusätzlicher Port für Geräte, die ihn aus früheren Versionen kennen
            srv2 = Server((cfg["adresse"], int(cfg["https_port"])), Handler)
            threading.Thread(target=srv2.serve_forever, daemon=True).start()
            HTTPS.update(port=int(cfg.get("aussen_https_port") or srv2.server_address[1]))
        except OSError as e:
            log.warning("https-Port %s nicht verfügbar: %s", cfg["https_port"], e)
    if meta("protokoll_version") != VERSION:         # Serverprotokoll: erster Start mit dieser Version
        if db().execute("SELECT 1 FROM benutzer LIMIT 1").fetchone():
            verlauf("Server", "Neue Version", VERSION, aend=[["Version", meta("protokoll_version") or "früher", VERSION]])
        meta_setzen("protokoll_version", VERSION)
    stamm_umstellen()
    phasen_umstellen()
    threading.Thread(target=hintergrund, daemon=True).start()
    stand_pruefen()
    stand_merken()
    update_wunsch_hinterlegen()
    if os.environ.get("SB_BT_BRUECKE_TEST"):     # Tests: Bluetooth-Brücke mit TCP statt Funk
        btbruecke.start_tcp(int(os.environ["SB_BT_BRUECKE_TEST"]), int(cfg["port"]))
    threading.Thread(target=stand_takt, daemon=True).start()
    if meta("bt_an") == "1":            # Abgleich der App über Bluetooth (Einstellungen › Benutzer)
        ok_bt, txt_bt = K.bt_starten()
        log.info("Bluetooth: %s", txt_bt)
        print("  Bluetooth-Abgleich: %s" % txt_bt)
    eingerichtet = db().execute("SELECT COUNT(*) FROM benutzer").fetchone()[0] > 0
    print("BMA Servicebuch %s – Server läuft" % VERSION)
    print("  Im Browser öffnen: http://localhost:%s  (von anderen Geräten: https://RECHNERNAME:%s)" % (cfg["port"], cfg["port"]))
    print("  Fingerabdruck des Zertifikats (SHA-256): %s" % z[2])
    if not eingerichtet:
        print("  Erster Start: Im Browser den ersten Administrator anlegen.")
    print("  Beenden mit Strg+C. Dieses Fenster muss offen bleiben.")
    log.info("Start %s auf Port %s", VERSION, cfg["port"])
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("Server beendet.")


if __name__ == "__main__":
    main()
