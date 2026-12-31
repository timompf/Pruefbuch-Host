"""BMA Servicebuch – Kopplung von Geräten mit dem Server (nur Python-Standardbibliothek)

Ein gekoppeltes Gerät arbeitet (Android-App, Laptop mit geraet.py) mit einem vollständigen eigenen Servicebuch samt
eigener Datenbank und ist damit ohne Verbindung in vollem Umfang nutzbar. Mit dem Server gleicht es ab, sobald er erreichbar ist.

Server:  Der Administrator erzeugt für ein Konto einen Einmal-Code (8 Zeichen, 15 Minuten gültig, einmal verwendbar). Das Gerät tauscht ihn
         gegen ein Geräte-Kennwort ein und ist danach an dieses Konto gebunden; der Administrator kann die Bindung ändern, das Gerät sperren,
         seine Daten löschen lassen oder die Kopplung aufheben. Das Geräte-Kennwort gilt am Server wie eine Anmeldung des gebundenen Kontos,
         aber nur für den Abgleich (Daten, Dateien, Kennungssuche).
Gerät:   Es hält die Konten des Servers vor (Passwort-Prüfwert nur für das gebundene Konto – nur dieses kann sich am Gerät anmelden), die Daten
         im gewählten Umfang und die Dateien. Änderungen werden in der Reihenfolge ihres Entstehens gemerkt (hub_aus) und dem Server genau so
         vorgelegt, wie sie die Oberfläche geschickt hat; dort gelten dieselben Regeln wie für jeden Browser (Rechte, Revisionen, Konflikte).
"""
import hashlib
import http.client
import json
import os
import re
import secrets
import shutil
import socket
import ssl
import threading
import time
from urllib.parse import quote, urlencode, urlparse

import abgleichtakt as AT
import geraetespeicher as GS
import listen as L
import tresor as T
import partner as P

S = None                # Modul server.py (setzt es beim Start)
Fehler = None           # dessen Fehlerklasse
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"     # ohne 0/O und 1/I
CODE_MIN = 15
HUB_CFG = ("offline_tage", "sitzung_tage", "aufbewahrung_jahre", "max_upload_mb", "papierkorb_tage")
SCHEMA = """
CREATE TABLE IF NOT EXISTS kopplung(h TEXT PRIMARY KEY, benutzer TEXT NOT NULL, bis REAL NOT NULL, von TEXT);
CREATE TABLE IF NOT EXISTS hubgeraete(id TEXT PRIMARY KEY, name TEXT, benutzer TEXT, th TEXT NOT NULL, angelegt TEXT, zuletzt TEXT,
  gesperrt INTEGER NOT NULL DEFAULT 0, loeschen INTEGER NOT NULL DEFAULT 0, info TEXT);
CREATE TABLE IF NOT EXISTS hub_basis(id TEXT PRIMARY KEY, hv INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hub_aus(n INTEGER PRIMARY KEY, id TEXT NOT NULL, art TEXT NOT NULL, felder TEXT NOT NULL, weg INTEGER NOT NULL DEFAULT 0, extra TEXT);
CREATE INDEX IF NOT EXISTS hub_aus_id ON hub_aus(id);
CREATE TABLE IF NOT EXISTS hub_datei(id TEXT PRIMARY KEY, fp TEXT);
CREATE TABLE IF NOT EXISTS lokal_datei(id TEXT PRIMARY KEY, genutzt REAL NOT NULL, entfernt INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS hub_uid(uid TEXT PRIMARY KEY, zeit REAL NOT NULL);
CREATE TABLE IF NOT EXISTS tresor(benutzer TEXT PRIMARY KEY, paket TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS kopplung_anfragen(id TEXT PRIMARY KEY, benutzer TEXT NOT NULL, geraet TEXT, bemerkung TEXT, zeit TEXT, status TEXT NOT NULL,
  von TEXT, entschieden TEXT, abhol TEXT);
"""
BT_DATEI_MAX = 100 * 1024          # über Bluetooth gehen nur Dateien bis zu dieser Größe; Bilder und PDFs darüber nur über das Netzwerk
STAMM_ARTEN = ("kunde", "objekt", "anlage", "einstellung", "person", "notdienst", "notdiensttausch")     # Stammdaten: das überträgt Bluetooth von selbst, alles andere auf Anforderung
# Inhalte, die auf einem Gerät verschlüsselt in der Datenbank liegen (Tabelle → Spalten); gelesen und geschrieben wird über gleichnamige Sichten
GEHEIM = {"daten": ("d",), "konflikte": ("verworfen", "behalten"), "dateien": ("name", "meta"), "postausgang": ("d", "fehler"),
          "mailversand": ("an", "betreff", "anhaenge"), "kontomail": ("d", "pw"), "verlauf": ("ziel",), "hub_aus": ("felder",),
          "partner_aus": ("felder",)}


def schema_nach(d):
    sp = [r[1] for r in d.execute("PRAGMA table_info(hubgeraete)")]
    if "schluessel" not in sp:
        d.execute("ALTER TABLE hubgeraete ADD COLUMN schluessel TEXT")     # Geheimnis, mit dem das Gerät seinen Schlüssel eingepackt hat (nur der Server kennt es)
    if "frist" not in sp:
        d.execute("ALTER TABLE hubgeraete ADD COLUMN frist INTEGER")       # eigene Sperrfrist dieses Geräts in Tagen (leer = Vorgabe)
    for neu_sp in ("th2", "th_neu", "th2_neu", "neu_benutzer"):      # neu_benutzer: angeordnetes Umbinden, wartet auf das Gerät (seit 1.5.2)      # seit 1.5.2: Daten-Kennwort (th2) neben dem Status-Kennwort (th); _neu = Tausch, gilt ab der ersten Verwendung
        if neu_sp not in sp:
            d.execute("ALTER TABLE hubgeraete ADD COLUMN %s TEXT" % neu_sp)
    if "gesperrt_selbst" not in sp:      # seit 1.5.2: Sperre durch das gebundene Konto selbst; "gesperrt" ist die Sperre des Administrators
        d.execute("ALTER TABLE hubgeraete ADD COLUMN gesperrt_selbst INTEGER NOT NULL DEFAULT 0")
    if "bio" not in [r[1] for r in d.execute("PRAGMA table_info(tresor)")]:
        d.execute("ALTER TABLE tresor ADD COLUMN bio TEXT")      # Geräteschlüssel, eingepackt für das Entsperren per Fingerabdruck/Gesicht (25.12.2026)
    # Kennzeichen einer vorgemerkten Änderung neben den Feldern (P1.2: wiederherstellen; später listenBasis), JSON. Auf einem Gerät liegt die Tabelle
    # ab dem zweiten Start unter g_hub_aus (darüber die Sicht, die sichten() danach neu anlegt), beim ersten Start und am Server unter hub_aus.
    for t in (roh("hub_aus"), "hub_aus"):
        if (d.execute("SELECT type FROM sqlite_master WHERE name=?", (t,)).fetchone() or [None])[0] == "table":
            sp_aus = [r[1] for r in d.execute("PRAGMA table_info(%s)" % t)]
            if "extra" not in sp_aus:
                d.execute("ALTER TABLE %s ADD COLUMN extra TEXT" % t)
            # Partnerabgleich (21.12.2026): uid kennzeichnet jeden Eintrag (keine doppelte Weitergabe), basis = Server-Stand eines vom Partner
            # übernommenen Eintrags (sonst gilt hub_basis)
            if "uid" not in sp_aus:
                d.execute("ALTER TABLE %s ADD COLUMN uid TEXT" % t)
            if "basis" not in sp_aus:
                d.execute("ALTER TABLE %s ADD COLUMN basis INTEGER" % t)
            break


def roh(t):
    """Name der Tabelle selbst (auf einem Gerät liegen die Tabellen mit geheimen Spalten unter g_<Name>, darüber die gleichnamige Sicht)."""
    return "g_" + t if t in GEHEIM else t


def funktionen(d):
    """Gerät, je Datenbankverbindung: die Funktionen, mit denen die Sichten ver- und entschlüsseln."""
    d.create_function("sb_enc", 2, T.enc_text)       # (Wert, Zusatzdaten „tabelle.spalte:schlüssel“)
    d.create_function("sb_dec", 2, T.dec_text)
    d.create_function("sb_enc", 1, T.enc_text)
    d.create_function("sb_dec", 1, T.dec_text)


def schema_geraet(d, skript):
    """Gerät: Schema anwenden, ohne an den Sichten anzustoßen (Tabellen und Indizes, die es unter g_<Name> schon gibt, werden übergangen)."""
    vorhanden = {r[0] for r in d.execute("SELECT name FROM sqlite_master WHERE type='view'")}
    for st in skript.split(";"):
        st = st.strip()
        m = re.match(r"CREATE (?:UNIQUE )?(?:TABLE|INDEX) IF NOT EXISTS (\w+)(?:\s+ON\s+(\w+))?", st)
        if st and not (m and (m.group(2) or m.group(1)) in vorhanden):
            d.execute(st)


def sichten(d):
    """Gerät: Jede Tabelle mit geheimen Spalten heißt in der Datei g_<Name>; unter dem bisherigen Namen liegt eine Sicht, die beim Lesen
    entschlüsselt und beim Schreiben verschlüsselt. Der übrige Code arbeitet dadurch unverändert; ohne geöffneten Schlüssel schlagen Zugriffe
    auf die Inhalte fehl. Sichten und Auslöser werden bei jedem Start neu angelegt (damit sie zu neuen Spalten passen).
    Seit 1.5.2 ist jeder Wert an seinen Platz gebunden (Zusatzdaten „tabelle.spalte:schlüssel“); ganzzahlige Schlüssel vergibt der Auslöser selbst,
    damit sie beim Verschlüsseln schon feststehen. Neue Spalten für diese Tabellen sind auf einem Gerät an g_<Name> anzufügen."""
    for t, geheim in GEHEIM.items():
        art = d.execute("SELECT type FROM sqlite_master WHERE name=?", (t,)).fetchone()
        if art and art[0] == "table":
            d.execute("ALTER TABLE %s RENAME TO g_%s" % (t, t))      # erster Start (oder Bestand aus 1.5.0, noch im Klartext)
        d.execute("DROP VIEW IF EXISTS %s" % t)
        sp = d.execute("PRAGMA table_info(g_%s)" % t).fetchall()
        namen = [x[1] for x in sp]
        pkx = [x for x in sp if x[5]][0]
        pk, ganz = pkx[1], (pkx[2] or "").upper() == "INTEGER"
        aad = lambda n, quelle: "'%s.%s:' || %s" % (t, n, quelle)
        d.execute("CREATE VIEW %s AS SELECT %s FROM g_%s" % (t, ", ".join("sb_dec(%s, %s) AS %s" % (n, aad(n, pk), n) if n in geheim else n for n in namen), t))
        pk_neu = "COALESCE(NEW.%s, (SELECT IFNULL(MAX(%s), 0) + 1 FROM g_%s))" % (pk, pk, t) if ganz else "NEW.%s" % pk
        neu = lambda x: ("COALESCE(NEW.%s, %s)" % (x[1], x[4]) if x[4] is not None else "NEW.%s" % x[1])      # ausgelassene Spalten: Vorgabewert der Tabelle
        werte = []
        for x in sp:
            if x[1] == pk:
                werte.append(pk_neu)
            elif x[1] in geheim:
                werte.append("sb_enc(%s, %s)" % (neu(x), aad(x[1], pk_neu)))
            else:
                werte.append(neu(x))
        d.execute("CREATE TRIGGER %s_ti INSTEAD OF INSERT ON %s BEGIN INSERT INTO g_%s(%s) VALUES(%s); END" % (t, t, t, ", ".join(namen), ", ".join(werte)))
        d.execute("CREATE TRIGGER %s_tu INSTEAD OF UPDATE ON %s BEGIN UPDATE g_%s SET %s WHERE %s=OLD.%s; END"
                  % (t, t, t, ", ".join("%s=%s" % (n, "sb_enc(NEW.%s, %s)" % (n, aad(n, "NEW." + pk)) if n in geheim else "NEW.%s" % n) for n in namen), pk, pk))
        d.execute("CREATE TRIGGER %s_td INSTEAD OF DELETE ON %s BEGIN DELETE FROM g_%s WHERE %s=OLD.%s; END" % (t, t, t, pk, pk))
    T.streng = S.meta("tresor_bestand") == "2"


def bt_starten():
    """Server: Bluetooth-Brücke starten, wenn sie eingeschaltet ist. → (ok, Text)"""
    import btbruecke
    adr = str(S.cfg.get("adresse") or "")
    return btbruecke.start(int(S.cfg["port"]), int(m_zahl("bt_kanal", 22)), "127.0.0.1" if adr in ("", "0.0.0.0", "::") else adr,
                           tls=False)          # auf diesem Rechner selbst nimmt der Server http an


def bt_status():
    import btbruecke
    ok, grund = btbruecke.verfuegbar()
    return dict(btbruecke.ZUSTAND, moeglich=ok, grund=grund, an=m_hol("bt_an") == "1", kanal=int(m_zahl("bt_kanal", 22)), pc=socket.gethostname())
schluessel_sperre = threading.RLock()      # Öffnen samt Serverkontakt und Prüfen der Sperrfrist schließen sich aus
sync_sperre = threading.Lock()
zustand = {"laeuft": False, "versuch": 0.0, "netz": True, "erste": 0.0, "letzte": 0.0,
           "app_zu": False, "abmelden_um": 0.0}
#   app_zu: App geschlossen; abmelden_um: Zeit des automatischen Abmeldens, während die App nicht zu sehen ist; erste/letzte: Zeit der ersten bzw. letzten noch nicht gesendeten Änderung (kurzes Sammeln)
HINTERGRUND = {"moeglich": False}          # setzt die Android-App (android_main.py), wenn sie den Abgleich im Hintergrund anstoßen kann
HINTERGRUND_MAX = 480                      # Sekunden: Android beendet eine Hintergrundaufgabe nach 10 Minuten – vorher selbst aufhören
lauf = threading.local()                   # Hintergrundlauf dieses Threads: hg = True, ende = spätestens, abbruch
hg_stopp = threading.Event()
BREMSE_MAX, BREMSE_GLOBAL = 5, 30          # Fehlversuche je Adresse bzw. insgesamt je Minute (Kopplungscode, Abholschein)
bremse_stand, bremse_global = {}, []


def bremse(k):
    """Vor der Prüfung eines Codes: einen Versuch unter der Sperre vormerken – oder 429. So zählen auch gleichzeitige Anfragen mit."""
    with S.versuche_sperre:
        jetzt = time.time()
        bremse_global[:] = [t for t in bremse_global if t > jetzt - 60]
        n, bis = bremse_stand.get(k, (0, 0))
        if bis and bis <= jetzt:
            n, bis = 0, 0
        if bis > jetzt or n >= BREMSE_MAX or len(bremse_global) >= BREMSE_GLOBAL:
            raise Fehler(429, "Zu viele Fehlversuche. Bitte in einer Minute erneut versuchen.")
        bremse_stand[k] = (n + 1, 0)


def bremse_ok(k):
    with S.versuche_sperre:
        n, bis = bremse_stand.get(k, (0, 0))
        if not bis:
            bremse_stand[k] = (max(0, n - 1), 0) if n > 1 else (0, 0)


def bremse_fehler(k):
    with S.versuche_sperre:
        n, _ = bremse_stand.get(k, (1, 0))
        bremse_stand[k] = (n, time.time() + 60) if n >= BREMSE_MAX else (n, 0)
        bremse_global.append(time.time())


class Netz(Exception):
    """Server nicht erreichbar – kein Fehler, das Gerät arbeitet weiter."""


class ZertifikatGeaendert(ssl.SSLError):
    """Der Server zeigt ein anderes Zertifikat als bei der Kopplung hinterlegt."""


class NetzZertifikat(Netz):
    """Nicht verbunden, weil das Zertifikat des Servers nicht mehr das hinterlegte ist – das Gerät nennt den Grund, statt nur „nicht erreichbar“."""


ZERT_GEAENDERT = ("Der Server meldet sich mit einem anderen Zertifikat als bei der Kopplung. Wurde er neu aufgesetzt oder sein Zertifikat erneuert, "
                  "dieses Gerät neu koppeln (Einstellungen › Geräte & Abgleich › Kopplung); die Daten bleiben. Sonst nicht verbinden und den Administrator fragen.")


class Abbruch(Exception):
    """Der Hintergrundlauf muss enden (Zeit um oder Zeichen von Android). Was noch vorgemerkt ist, geht beim nächsten Abgleich."""


class HostFehler(Exception):
    def __init__(self, code, text, extra=None):
        Exception.__init__(self, text)
        self.code, self.text, self.extra = code, text, extra or {}


def th(token):
    return hashlib.sha256(token.encode()).hexdigest()


def m_hol(k, std=""):
    return S.meta(k, std)


def m_setz(k, v):
    S.db().execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, str(v)))


def m_zahl(k, std=0):
    try:
        return float(m_hol(k, "") or std)
    except ValueError:
        return std


# ================================================================ Server: Einmal-Code, gekoppelte Geräte
def code_neu(d, bid, von):
    b = d.execute("SELECT id,name,login,aktiv FROM benutzer WHERE id=?", (str(bid or ""),)).fetchone()
    if not b or not b["aktiv"]:
        raise Fehler(422, "Dieses Konto gibt es nicht oder es ist gesperrt.")
    code = "".join(secrets.choice(ALPHABET) for _ in range(8))
    d.execute("DELETE FROM kopplung WHERE bis<?", (time.time(),))
    d.execute("INSERT INTO kopplung(h,benutzer,bis,von) VALUES(?,?,?,?)", (th(code), b["id"], time.time() + CODE_MIN * 60, von))
    return code, b


def host_koppeln(h):
    """POST /api/hub/koppeln {code, name, alt?, konto?} – ohne Anmeldung; der Einmal-Code ist der Nachweis. Fehlversuche werden gebremst.
    Seit 1.5.2 vergibt der Server die Gerätekennung. Einen vorhandenen Eintrag übernimmt nur, wer dessen Geräte-Kennwort vorlegt (alt), für
    dasselbe Konto und ohne Sperre – sonst entsteht ein neuer Eintrag ohne hinterlegtes Geheimnis. konto = das am Gerät gebundene Konto: passt
    der Code nicht dazu, wird er nicht verbraucht (409)."""
    x = h.json_body(4096)
    bk = ("koppeln", h.ip())
    bremse(bk)
    code = re.sub(r"[^A-Z0-9]", "", str(x.get("code") or "").upper())
    name = " ".join(str(x.get("name") or "").split())[:60] or "Gerät"
    alt, konto = str(x.get("alt") or ""), str(x.get("konto") or "")
    d = S.db()
    with S.schreib_sperre:
        r = d.execute("SELECT benutzer,bis FROM kopplung WHERE h=?", (th(code),)).fetchone()
        ok = bool(r) and r["bis"] >= time.time()
        if ok:
            bremse_ok(bk)
            b = d.execute("SELECT * FROM benutzer WHERE id=? AND aktiv=1", (r["benutzer"],)).fetchone()
            if not b:
                raise Fehler(403, "Das Konto zu diesem Code ist gesperrt.")
            if konto and konto != b["id"]:
                raise Fehler(409, "Dieser Code gehört zum Konto von %s, das Gerät ist an ein anderes Konto gebunden. Für ein anderes Konto das Gerät zuerst leeren." % b["name"], {"konto": True})
            g = d.execute("SELECT * FROM hubgeraete WHERE th2=? OR (th=? AND th2 IS NULL)", (th(alt), th(alt))).fetchone() if alt else None      # Nachweis: Daten-Kennwort (bzw. Kennwort aus 1.5.1)
            if g and g["benutzer"] == b["id"] and (g["gesperrt"] or g["gesperrt_selbst"]):
                raise Fehler(403, "Dieses Gerät ist am Server gesperrt. Erst entsperren lassen oder das Gerät leeren und als neues Gerät koppeln.", {"kopplung": "gesperrt"})
            d.execute("DELETE FROM kopplung WHERE h=?", (th(code),))      # einmal verwendbar
            if g and g["benutzer"] == b["id"] and not g["loeschen"]:      # dasselbe Gerät, dasselbe Konto: Eintrag, hinterlegtes Geheimnis und Frist bleiben
                gid, neu = g["id"], False
                d.execute("UPDATE hubgeraete SET name=?, zuletzt=?, info='' WHERE id=?", (name, S.jetzt(), gid))
            else:
                gid, neu = secrets.token_hex(12), True
                d.execute("INSERT INTO hubgeraete(id,name,benutzer,th,angelegt,zuletzt,gesperrt,loeschen,info) VALUES(?,?,?,'',?,?,0,0,'')", (gid, name, b["id"], S.jetzt(), S.jetzt()))
            token, dtoken = kennwoerter_neu(d, gid)
    if not ok:
        bremse_fehler(bk)
        S.verlauf(name, "Kopplungscode ungültig", "", adresse=h.ip())
        time.sleep(1.0)
        raise Fehler(403, "Der Kopplungscode ist ungültig, abgelaufen oder schon benutzt. Bitte beim Administrator einen neuen anfordern.")
    S.verlauf(b["name"], "Gerät gekoppelt" if neu else "Gerät neu gekoppelt", name)
    return h.antwort(200, {"token": token, "dtoken": dtoken, "geraet": gid, "neu": neu, "kennung": S.meta("kennung"), "version": S.VERSION, "benutzer": {"id": b["id"], "login": b["login"], "name": b["name"]}})


def geraet_ich(d, token):
    """Geräte-Kennwort → Identität des gebundenen Kontos (wie eine Sitzung, aber nur für den Abgleich zugelassen).
    Seit 1.5.2 zwei Kennwörter: Status (th, liegt am Gerät im Klartext; nur Stammdaten, Sperren, Schlüssel gegen Passwort) und Daten (th2, am Gerät
    verschlüsselt; alles Übrige). Ein Eintrag ohne th2 stammt aus 1.5.1: sein Kennwort gilt voll, bis das Gerät tauscht (token_neu). Getauschte
    Kennwörter (th_neu/th2_neu) gelten ab ihrer ersten Verwendung – dann erst verfällt das alte."""
    h_ = th(token)
    g = d.execute("SELECT * FROM hubgeraete WHERE th2=? OR th=? OR th2_neu=? OR th_neu=?", (h_, h_, h_, h_)).fetchone()
    if g and h_ in (g["th_neu"], g["th2_neu"]):
        d.execute("UPDATE hubgeraete SET th=th_neu, th2=th2_neu, th_neu=NULL, th2_neu=NULL WHERE id=?", (g["id"],))
        g = d.execute("SELECT * FROM hubgeraete WHERE id=?", (g["id"],)).fetchone()
    art = "daten" if g and g["th2"] and h_ == g["th2"] else ("voll" if g and g["th2"] is None else "status")      # th2 NULL = Bestand 1.5.1, '' = (noch) kein Daten-Kennwort
    if not g:
        raise Fehler(401, "Dieses Gerät ist am Server nicht (mehr) gekoppelt.", {"kopplung": "fehlt"})
    if g["loeschen"]:
        if not (g["info"] or "").startswith("Daten gelöscht"):
            d.execute("UPDATE hubgeraete SET info=? WHERE id=?", ("Daten gelöscht am " + S.jetzt()[:16].replace("T", " "), g["id"]))
            S.verlauf(g["name"] or "Gerät", "Gerät gelöscht (Fernlöschung ausgeführt)", "")
        raise Fehler(410, "Dieses Gerät wurde vom Administrator abgemeldet. Die Daten auf diesem Gerät werden gelöscht.", {"loeschen": True})
    if g["gesperrt"] or g["gesperrt_selbst"]:
        raise Fehler(403, "Dieses Gerät ist am Server gesperrt (%s)." % ("vom Administrator" if g["gesperrt"] else "vom eigenen Konto"), {"kopplung": "gesperrt"})
    b = d.execute("SELECT * FROM benutzer WHERE id=?", (g["benutzer"] or "",)).fetchone()
    if not b or not b["aktiv"]:
        raise Fehler(403, "Diesem Gerät ist kein aktives Konto zugeordnet. Der Administrator ordnet es unter Einstellungen › Benutzer zu.", {"kopplung": "ohne-konto"})
    if (g["zuletzt"] or "")[:16] != S.jetzt()[:16]:
        d.execute("UPDATE hubgeraete SET zuletzt=? WHERE id=?", (S.jetzt(), g["id"]))
    ich = dict(b)
    ich.update(h="geraet:" + g["id"], hub=g["id"], hub_name=g["name"] or "Gerät", hub_frist=g["frist"], hub_art=art, loeschen=0, wechseln=0)
    return ich


def umbinden_ausfuehren(d, gid, bid):
    """Gerät an ein anderes Konto binden: hinterlegtes Geheimnis und Daten-Kennwort verfallen – das neue Konto meldet sich mit Verbindung an und
    bekommt beides neu; das Gerät verwirft vorher alle Daten des bisherigen Kontos."""
    d.execute("UPDATE hubgeraete SET benutzer=?, neu_benutzer=NULL, schluessel=NULL, th2='', th2_neu=NULL WHERE id=?", (bid, gid))


def kennwoerter_neu(d, gid, sofort=True):
    """Neues Status- und Daten-Kennwort für ein gekoppeltes Gerät; sofort=False: als Tausch vormerken (das alte gilt bis zur ersten Verwendung)."""
    tok, dtok = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    if sofort:
        d.execute("UPDATE hubgeraete SET th=?, th2=?, th_neu=NULL, th2_neu=NULL WHERE id=?", (th(tok), th(dtok), gid))
    else:
        d.execute("UPDATE hubgeraete SET th_neu=?, th2_neu=? WHERE id=?", (th(tok), th(dtok), gid))
    return tok, dtok


def host_hub(h, m, t, q, ich):
    """Schnittstellen nur für gekoppelte Geräte (Anmeldung mit dem Geräte-Kennwort)."""
    d = S.db()
    a = t[0] if t else ""
    if a == "stamm" and m == "GET":
        ben = []
        for r in d.execute("SELECT * FROM benutzer"):     # ohne Passwort-Prüfwert (seit 1.5.2): das Gerät prüft Passwörter über sein Schlüsselpaket bzw. den Server
            x = {k: r[k] for k in ("id", "login", "name", "kuerzel", "rolle", "aktiv", "wechseln", "angelegt", "geaendert", "rechte", "antrag")}
            x["pwv"] = r["pw_stand"]
            ben.append(x)
        aus = {"benutzer": ben, "gebunden": ich["id"], "geraet": ich["hub_name"], "kennung": S.meta("kennung"), "version": S.VERSION, "art": ich["hub_art"],
               "cfg": dict({k: S.cfg.get(k) for k in HUB_CFG}, offline_tage=ich["hub_frist"] if ich.get("hub_frist") is not None else S.offline_tage(ich))}
        g = d.execute("SELECT n.name FROM hubgeraete g JOIN benutzer n ON n.id=g.neu_benutzer WHERE g.id=?", (ich["hub"],)).fetchone()
        if g:
            aus["umbinden"] = {"an": g["name"]}
        if S.HTTPS:
            aus["https"] = dict(S.HTTPS, port=h.https_port())        # das Gerät wechselt selbst auf https (Zertifikat über den Fingerabdruck fest hinterlegt)
        if ich["hub_art"] != "status":      # Mail-Einstellungen ohne Passwort (es verlässt den Server nicht), nur mit dem Daten-Kennwort
            km = d.execute("SELECT d FROM kontomail WHERE benutzer=?", (ich["id"],)).fetchone()
            aus["kontomail"] = {"d": km["d"]} if km else None
            allg = S.mail_allgemein(d)[0]             # allgemeines Postfach: nur Adresse und Name; gesendet wird über den Server (/api/hub/mail)
            aus["mail_allgemein"] = {"absender": allg["absender"], "absender_name": allg.get("absender_name") or ""} if allg else None
        return h.antwort(200, aus)
    if a == "token_neu" and m == "POST":      # Bestand aus 1.5.1 bzw. Tausch: neues Status- und Daten-Kennwort (das alte gilt bis zur ersten Verwendung der neuen)
        if ich["hub_art"] == "status":
            raise Fehler(403, "Mit dem Status-Kennwort des Geräts nicht erlaubt.")
        tok, dtok = kennwoerter_neu(d, ich["hub"], sofort=False)
        return h.antwort(200, {"token": tok, "dtoken": dtok})
    if a == "umbunden" and m == "POST":      # das Gerät hat die offenen Änderungen des bisherigen Kontos abgegeben: jetzt umbinden
        with S.schreib_sperre:
            g = d.execute("SELECT g.neu_benutzer, n.name FROM hubgeraete g JOIN benutzer n ON n.id=g.neu_benutzer WHERE g.id=?", (ich["hub"],)).fetchone()
            if not g:
                raise Fehler(409, "Für dieses Gerät ist kein Umbinden angeordnet.")
            umbinden_ausfuehren(d, ich["hub"], g["neu_benutzer"])
        S.verlauf(ich["name"], "Gerät umgebunden", "%s → %s" % (ich["hub_name"], g["name"]))
        return h.antwort(200, {"ok": True})
    if a not in ("schluessel",) and ich["hub_art"] == "status":
        raise Fehler(403, "Mit dem Status-Kennwort des Geräts nicht erlaubt.")
    if a == "dateien" and m == "GET":
        plus = {x for x in (q.get("plus") or [""])[0].split(",") if S.ID_OK.match(x)}
        V = S.sicht(d, ich, {"umfang": "zugewiesen", "plus": plus} if (q.get("umfang") or [""])[0] == "zugewiesen" else None)
        nur = {x for x in (q.get("anlagen") or [""])[0].split(",") if S.ID_OK.match(x)} if "anlagen" in q else None      # Bluetooth: nur angeforderte Anlagen
        return h.antwort(200, {"liste": [dict(r) for r in d.execute("SELECT * FROM dateien") if (V is None or (r["anlage"] or "") in ("", "vorlagen", "wiki") or r["anlage"] in V)
                                         and (nur is None or r["anlage"] in nur)]})
    if a == "schluessel" and m == "POST":      # Geheimnis zum Öffnen der Gerätedaten: nur gegen das Passwort des gebundenen Kontos (und nie für ein gesperrtes Gerät)
        x = h.json_body(4096)
        v = S.schutz_beginnen(h, ich["login"], ich, geraet=ich["hub"])      # gekoppeltes Gerät: gilt wie ein bekannter Browser
        g = d.execute("SELECT schluessel FROM hubgeraete WHERE id=?", (ich["hub"],)).fetchone()
        if not S.pw_pruefen(ich, str(x.get("passwort", ""))):
            S.schutz_falsch(v, ich["login"], h.anmelde_adresse()[0], ich, "am Gerät")
            raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
        v.gelungen()
        aus = {"r": g["schluessel"] if g else None}
        if x.get("dtoken_neu"):          # das Gerät hat (noch) kein Daten-Kennwort – nur gegen das Passwort des gebundenen Kontos
            with S.schreib_sperre:
                tok, dtok = kennwoerter_neu(d, ich["hub"], sofort=False)
            aus.update(token=tok, dtoken=dtok)
        elif not aus["r"]:
            raise Fehler(404, "Für dieses Gerät ist am Server kein Schlüssel hinterlegt. Bitte das Gerät leeren und neu koppeln.")
        S.verlauf(ich["name"], "Gerätedaten geöffnet (Schlüssel vom Server)" if aus["r"] else "Anmeldung am Gerät bestätigt", ich["hub_name"])
        return h.antwort(200, aus)
    if a == "schluessel_setzen" and m == "POST":
        r_ = str(h.json_body(4096).get("r") or "")
        if not re.fullmatch(r"[0-9a-f]{64}", r_):
            raise Fehler(422, "Ungültiger Schlüssel.")
        d.execute("UPDATE hubgeraete SET schluessel=? WHERE id=?", (r_, ich["hub"]))
        return h.antwort(200, {"ok": True})
    if a == "versand" and m == "POST":
        for v in (h.json_body().get("liste") or [])[:500]:
            if isinstance(v, dict):
                d.execute("INSERT INTO mailversand(anlage,zeit,wer,an,betreff,anhaenge,dateien,status) VALUES(?,?,?,?,?,?,?,?)",
                          tuple(str(v.get(k) or "")[:4000] for k in ("anlage", "zeit", "wer", "an", "betreff", "anhaenge", "dateien", "status")))
        return h.antwort(200, {"ok": True})
    if a == "mail" and m == "POST":           # Mail des Geräts über das allgemeine Postfach senden
        return h.antwort(200, S.mail_vom_geraet(d, ich, h.json_body(48 * 1048576)))
    if a == "kontomail" and m == "POST":
        x = h.json_body(65536)
        if x.get("d") is None:
            d.execute("DELETE FROM kontomail WHERE benutzer=?", (ich["id"],))
        else:
            if d.execute("SELECT 1 FROM kontomail WHERE benutzer=?", (ich["id"],)).fetchone():      # das Passwort bleibt je Gerät bzw. am Server
                d.execute("UPDATE kontomail SET d=? WHERE benutzer=?", (str(x["d"])[:20000], ich["id"]))
            else:
                d.execute("INSERT INTO kontomail(benutzer,d,pw) VALUES(?,?,'')", (ich["id"], str(x["d"])[:20000]))
        return h.antwort(200, {"ok": True})
    if a == "passwort" and m == "POST":      # Passwort am Gerät geändert: der Server führt die Konten
        x = h.json_body(65536)
        alt, neu = str(x.get("alt", "")), str(x.get("neu", ""))
        r = d.execute("SELECT * FROM benutzer WHERE id=?", (ich["id"],)).fetchone()
        v = S.schutz_beginnen(h, r["login"], r, geraet=ich["hub"])
        if not S.pw_pruefen(r, alt):
            S.schutz_falsch(v, r["login"], h.anmelde_adresse()[0], r, "am Gerät")
            raise Fehler(400, "Das bisherige Passwort stimmt nicht.")
        v.gelungen()
        if neu == alt:
            raise Fehler(400, "Das neue Passwort muss sich vom bisherigen unterscheiden.")
        S.passwort_pruefen(neu, r["login"], r["name"])
        n = S.anmeldungen(d, ich["id"])
        S.pw_setzen(d, ich["id"], neu, False)
        S.verlauf(ich["name"], "Passwort geändert", ich["hub_name"])
        S.abmeldung_server(ich["name"], n, "Passwort geändert")
        r = d.execute("SELECT pw_stand FROM benutzer WHERE id=?", (ich["id"],)).fetchone()
        return h.antwort(200, {"ok": True, "pwv": r["pw_stand"]})
    if a == "trennen" and m == "POST":       # das Gerät wurde geleert und hebt seine Kopplung selbst auf
        d.execute("DELETE FROM hubgeraete WHERE id=?", (ich["hub"],))
        S.verlauf(ich["name"], "Gerät entkoppelt (am Gerät geleert)", ich["hub_name"])
        return h.antwort(200, {"ok": True})
    raise Fehler(404, "Unbekannte Anfrage.")


def ziel_pruefen(d, ich, bid):
    """Gerät an ein Konto binden (Code erzeugen, umbinden): ohne Rolle Administrator nicht an ein Administrator-Konto – sonst verschaffte sich, wer Geräte
    verwalten darf (Recht „geraete“, 21.12.2026), über ein gekoppeltes Gerät die Rechte des Administrators."""
    if S.STUFE[ich["rolle"]] >= 3 or not bid:
        return
    r = d.execute("SELECT rolle FROM benutzer WHERE id=?", (str(bid),)).fetchone()
    if r and S.STUFE.get(r["rolle"], 0) >= 3:
        raise Fehler(403, "Geräte für ein Administrator-Konto koppelt nur ein Administrator.")


def host_kopplung(h, m, t, q, ich):
    """Verwaltung am Server: Einmal-Code erzeugen (Administrator), gekoppelte Geräte ansehen, zuordnen, sperren, löschen lassen, entfernen."""
    d = S.db()
    admin = S.darf_verw(ich, "geraete")      # seit 21.12.2026 eigenes Recht (Auslieferung: Administrator)
    if not t and m == "POST":
        h.darf_recht(ich, "geraete")
        bid = h.json_body(4096).get("benutzer")
        ziel_pruefen(d, ich, bid)
        code, b = code_neu(d, bid, ich["name"])
        S.verlauf(ich["name"], "Kopplungscode erzeugt", b["name"])
        return h.antwort(200, {"code": code, "gueltig_min": CODE_MIN, "benutzer": {"id": b["id"], "name": b["name"], "login": b["login"]}})
    if t and t[0] == "anfragen":
        return host_anfragen(h, m, t[1:], ich)
    if t and t[0] == "bluetooth":
        h.darf_recht(ich, "geraete")
        if m == "POST":
            import btbruecke
            x = h.json_body(4096)
            k = x.get("kanal", 22)
            if not (isinstance(k, int) and not isinstance(k, bool) and 1 <= k <= 30):
                raise Fehler(422, "Der Kanal muss eine ganze Zahl von 1 bis 30 sein.")
            m_setz("bt_an", "1" if x.get("an") else "")
            m_setz("bt_kanal", k)
            if btbruecke.ZUSTAND["laeuft"] and (not x.get("an") or btbruecke.ZUSTAND["kanal"] != k):
                btbruecke.stop()
                time.sleep(0.3)
            if x.get("an"):
                ok, txt = bt_starten()
                if not ok:
                    m_setz("bt_an", "")
                    raise Fehler(409, txt)
            S.verlauf(ich["name"], "Bluetooth-Abgleich " + ("eingeschaltet" if x.get("an") else "ausgeschaltet"), "")
        return h.antwort(200, bt_status())
    if t and t[0] == "geraete":
        if m == "GET" and len(t) == 1:
            rows = d.execute("SELECT g.id,g.name,g.benutzer,g.angelegt,g.zuletzt,g.gesperrt,g.gesperrt_selbst,g.loeschen,g.info,g.frist,g.neu_benutzer,b.name AS benutzer_name,"
                             "n.name AS neu_name FROM hubgeraete g LEFT JOIN benutzer b ON b.id=g.benutzer LEFT JOIN benutzer n ON n.id=g.neu_benutzer"
                             + ("" if admin else " WHERE g.benutzer=?") + " ORDER BY g.angelegt", () if admin else (ich["id"],)).fetchall()
            return h.antwort(200, {"liste": [dict(r) for r in rows], "admin": admin, "sperrfrist": S.offline_tage()})
        g = d.execute("SELECT * FROM hubgeraete WHERE id=?", (t[1] if len(t) > 1 else "",)).fetchone()
        if not g or (not admin and g["benutzer"] != ich["id"]):
            raise Fehler(404, "Das Gerät gibt es nicht (mehr).")
        if m == "PUT" and not admin:               # das eigene Gerät sperren oder entsperren darf jeder selbst (z. B. bei Verlust) – nur die eigene Sperre
            x = h.json_body(4096)
            if set(x) != {"gesperrt"}:
                raise Fehler(403, "Dafür fehlt dir das Recht „Geräte koppeln und gekoppelte Geräte verwalten“.")
            if g["gesperrt"] and not x["gesperrt"]:
                raise Fehler(403, "Dieses Gerät hat die Verwaltung gesperrt. Nur wer Geräte verwalten darf, hebt diese Sperre auf.")
            d.execute("UPDATE hubgeraete SET gesperrt_selbst=? WHERE id=?", (1 if x["gesperrt"] else 0, g["id"]))
            S.verlauf(ich["name"], "Eigenes Gerät gesperrt" if x["gesperrt"] else "Eigenes Gerät entsperrt", g["name"] or "")
            return h.antwort(200, {"ok": True})
        h.darf_recht(ich, "geraete")
        if m == "DELETE":
            d.execute("DELETE FROM hubgeraete WHERE id=?", (g["id"],))
            S.verlauf(ich["name"], "Kopplung aufgehoben", g["name"] or "")
            return h.antwort(200, {"ok": True})
        if m == "PUT":
            x = h.json_body(4096)
            if "benutzer" in x:
                ziel_pruefen(d, ich, x["benutzer"])
                b = d.execute("SELECT id,name FROM benutzer WHERE id=? AND aktiv=1", (str(x["benutzer"] or ""),)).fetchone()
                if x["benutzer"] and not b:
                    raise Fehler(422, "Dieses Konto gibt es nicht oder es ist gesperrt.")
                alt = d.execute("SELECT id FROM benutzer WHERE id=? AND aktiv=1", (g["benutzer"] or "",)).fetchone()
                if b and alt and b["id"] == alt["id"]:
                    d.execute("UPDATE hubgeraete SET neu_benutzer=NULL WHERE id=?", (g["id"],))      # Umbinden zurückgenommen
                elif b and alt:          # seit 1.5.2: erst gibt das Gerät die offenen Änderungen des bisherigen Kontos ab, dann wird es umgebunden
                    d.execute("UPDATE hubgeraete SET neu_benutzer=? WHERE id=?", (b["id"], g["id"]))
                    S.verlauf(ich["name"], "Umbinden angeordnet", "%s → %s (wartet auf das Gerät)" % (g["name"] or "Gerät", b["name"]))
                else:                    # bisher niemand bzw. ein gesperrtes Konto: sofort; das Gerät leert sich beim nächsten Kontakt
                    umbinden_ausfuehren(d, g["id"], b["id"] if b else "")
                    S.verlauf(ich["name"], "Gerät zugeordnet", "%s → %s" % (g["name"] or "Gerät", b["name"] if b else "niemand"))
            if "name" in x:
                d.execute("UPDATE hubgeraete SET name=? WHERE id=?", (" ".join(str(x["name"]).split())[:60] or "Gerät", g["id"]))
            if "gesperrt" in x:                # Administrator: sperren; entsperren hebt auch die Sperre des Kontos selbst auf
                d.execute("UPDATE hubgeraete SET gesperrt=?%s WHERE id=?" % ("" if x["gesperrt"] else ", gesperrt_selbst=0"), (1 if x["gesperrt"] else 0, g["id"]))
                S.verlauf(ich["name"], "Gerät gesperrt" if x["gesperrt"] else "Gerät entsperrt", g["name"] or "")
            if "frist" in x:             # eigene Sperrfrist dieses Geräts (Tage); leer = Vorgabe
                f_ = x["frist"]
                d.execute("UPDATE hubgeraete SET frist=? WHERE id=?", (max(0, min(3650, int(f_))) if isinstance(f_, (int, float)) and not isinstance(f_, bool) else None, g["id"]))
            if "loeschen" in x:          # Fernlöschung: beim nächsten Kontakt löscht das Gerät seine Daten; zurücknehmbar, solange es sich nicht gemeldet hat
                d.execute("UPDATE hubgeraete SET loeschen=?, info=? WHERE id=?", (1 if x["loeschen"] else 0, "Löschung angeordnet am " + S.jetzt()[:16].replace("T", " ") if x["loeschen"] else "", g["id"]))
                S.verlauf(ich["name"], "Fernlöschung angeordnet" if x["loeschen"] else "Fernlöschung zurückgenommen", g["name"] or "")
            n = d.execute("SELECT * FROM hubgeraete WHERE id=?", (g["id"],)).fetchone()
            tage = lambda r: {"Name": r["name"], "Sperrfrist (Tage)": "Vorgabe" if r["frist"] is None else r["frist"]}
            u = S.PK.unterschied(tage(g), tage(n)) if n else []
            if u:
                S.verlauf(ich["name"], "Gerät geändert", n["name"] or "", aend=u)
            return h.antwort(200, {"ok": True})
    raise Fehler(404, "Unbekannte Anfrage.")


# ================================================================ Server: Kopplungscode anfordern – Freigabe durch Administrator oder Projektleiter
def anfrage_neu(d, b, name, bemerkung, abhol=""):
    d.execute("DELETE FROM kopplung_anfragen WHERE zeit<?", ((S.datetime.datetime.now() - S.datetime.timedelta(days=14)).isoformat(timespec="seconds"),))
    if d.execute("SELECT 1 FROM kopplung_anfragen WHERE benutzer=? AND status IN ('offen','frei')", (b["id"],)).fetchone():
        raise Fehler(409, "Für dieses Konto gibt es schon eine Anfrage. Sie wartet auf die Freigabe bzw. auf das Abholen des Codes.")
    aid = "q" + secrets.token_hex(8)
    selbst = S.STUFE.get(b["rolle"], 0) >= 3          # Administrator: keine Freigabe nötig (seit 1.5.3), bleibt aber in der Liste nachvollziehbar
    status, von = ("frei", "%s (selbst, Administrator)" % b["name"]) if selbst else ("offen", None)
    d.execute("INSERT INTO kopplung_anfragen(id,benutzer,geraet,bemerkung,zeit,status,abhol,von,entschieden) VALUES(?,?,?,?,?,?,?,?,?)",
              (aid, b["id"], " ".join(str(name or "").split())[:60] or "Gerät", str(bemerkung or "")[:300], S.jetzt(), status, th(abhol) if abhol else "",
               von, S.jetzt() if selbst else None))
    S.verlauf(b["name"], "Kopplungscode angefordert und selbst freigegeben (Administrator)" if selbst else "Kopplungscode angefordert",
              " ".join(str(name or "").split())[:60])
    return aid, status


def anfrage_code(d, r):
    """Freigegebene Anfrage einlösen: genau einmal einen Einmal-Code ausgeben."""
    code, b = code_neu(d, r["benutzer"], r["von"] or "")
    d.execute("UPDATE kopplung_anfragen SET status='abgeholt', entschieden=? WHERE id=?", (S.jetzt(), r["id"]))
    S.verlauf(b["name"], "Kopplungscode abgeholt", r["geraet"] or "")
    return {"status": "frei", "code": code, "gueltig_min": CODE_MIN, "benutzer": {"id": b["id"], "name": b["name"], "login": b["login"]}}


def host_anfragen(h, m, t, ich):
    """Angemeldet am Server: eigene Anfrage stellen und den Code einmal abholen; Administrator und Projektleiter geben frei oder lehnen ab."""
    d = S.db()
    darf = S.darf_verw(ich, "kopplung")      # seit 21.12.2026 eigenes Recht (Auslieferung: ab Projektleiter)
    if not t and m == "GET":
        rows = d.execute("SELECT a.id,a.benutzer,a.geraet,a.bemerkung,a.zeit,a.status,a.von,a.entschieden,b.name AS benutzer_name FROM kopplung_anfragen a LEFT JOIN benutzer b ON b.id=a.benutzer"
                         + ("" if darf else " WHERE a.benutzer=?") + " ORDER BY a.zeit DESC LIMIT 100", () if darf else (ich["id"],)).fetchall()
        return h.antwort(200, {"liste": [dict(r, eigen=r["benutzer"] == ich["id"]) for r in rows], "darf": darf})
    if not t and m == "POST":
        x = h.json_body(4096)
        with S.schreib_sperre:
            aid, st = anfrage_neu(d, ich, x.get("name"), x.get("bemerkung"))
            return h.antwort(200, {"id": aid, "status": st})
    r = d.execute("SELECT * FROM kopplung_anfragen WHERE id=?", (t[0] if t else "",)).fetchone()
    if not r or m != "POST" or (not darf and r["benutzer"] != ich["id"]):
        raise Fehler(404, "Die Anfrage gibt es nicht (mehr).")
    aktion = h.json_body(4096).get("aktion")
    with S.schreib_sperre:
        r = d.execute("SELECT * FROM kopplung_anfragen WHERE id=?", (r["id"],)).fetchone()
        if aktion in ("frei", "ablehnen"):
            if not S.darf_verw(ich, "kopplung"):      # seit 21.12.2026 eigenes Recht (Auslieferung: ab Projektleiter)
                raise Fehler(403, "Kopplungsanfragen freigeben ist für dich nicht freigegeben.")
            if aktion == "frei" and r["benutzer"] == ich["id"]:
                raise Fehler(403, "Den eigenen Antrag gibt eine andere Person frei (Administrator oder wer Kopplungen freigeben darf).")
            if r["status"] != "offen":
                raise Fehler(409, "Über diese Anfrage ist schon entschieden.")
            d.execute("UPDATE kopplung_anfragen SET status=?, von=?, entschieden=? WHERE id=?", ("frei" if aktion == "frei" else "abgelehnt", ich["name"], S.jetzt(), r["id"]))
            b = d.execute("SELECT name FROM benutzer WHERE id=?", (r["benutzer"],)).fetchone()
            S.verlauf(ich["name"], "Kopplungsanfrage freigegeben" if aktion == "frei" else "Kopplungsanfrage abgelehnt", "%s (%s)" % (b["name"] if b else "?", r["geraet"] or "Gerät"))
            return h.antwort(200, {"ok": True})
        if aktion == "abholen":
            if r["benutzer"] != ich["id"]:
                raise Fehler(403, "Den Code holt nur das Konto ab, für das er freigegeben wurde.")
            if r["status"] != "frei":
                raise Fehler(409, "Die Anfrage ist noch nicht freigegeben." if r["status"] == "offen" else "Der Code wurde schon abgeholt bzw. die Anfrage abgelehnt. Bitte neu anfordern.")
            return h.antwort(200, anfrage_code(d, r))
        if aktion == "zurueck":
            d.execute("DELETE FROM kopplung_anfragen WHERE id=?", (r["id"],))
            S.verlauf(ich["name"], "Kopplungsanfrage zurückgezogen", r["geraet"] or "")
            return h.antwort(200, {"ok": True})
    raise Fehler(400, "Unbekannte Aktion.")


def host_offen(h, m, was):
    """Ohne Anmeldung, für ein noch nicht gekoppeltes Gerät: Code mit Anmeldename und Passwort anfordern, später mit dem Abholschein abholen."""
    d = S.db()
    x = h.json_body(8192)
    if was == "anfrage" and m == "POST":
        login, pw = str(x.get("login", "")).strip(), str(x.get("passwort", ""))
        b = d.execute("SELECT * FROM benutzer WHERE login=?", (login,)).fetchone()
        v = S.schutz_beginnen(h, login, b)      # dieselbe Zählung wie die Anmeldung
        passt = S.pw_pruefen(b, pw) if b and b["hash"] and b["salz"] else S.blind_rechnen(h.ip(), pw)
        if not b or not b["aktiv"] or not passt:
            S.schutz_falsch(v, login, h.anmelde_adresse()[0], b, "Kopplungsanfrage")
            raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
        v.gelungen()
        abhol = secrets.token_urlsafe(24)
        with S.schreib_sperre:
            aid, st = anfrage_neu(d, b, x.get("name"), x.get("bemerkung"), abhol)
        return h.antwort(200, {"id": aid, "abhol": abhol, "status": st, "benutzer": {"name": b["name"], "login": b["login"]}})
    if was == "abholen" and m == "POST":
        bk = ("abholen", h.ip())
        bremse(bk)
        with S.schreib_sperre:
            r = d.execute("SELECT * FROM kopplung_anfragen WHERE id=?", (str(x.get("id") or ""),)).fetchone()
            if not r or not r["abhol"] or not S.hmac.compare_digest(r["abhol"], th(str(x.get("abhol") or ""))):
                bremse_fehler(bk)
                time.sleep(0.5)
                raise Fehler(404, "Die Anfrage gibt es nicht (mehr).")
            bremse_ok(bk)
            if r["status"] == "frei":
                return h.antwort(200, anfrage_code(d, r))
            return h.antwort(200, {"status": r["status"], "von": r["von"] or ""})
    raise Fehler(404, "Unbekannte Anfrage.")


# ================================================================ Gerät: Verbindung zum Server
def adresse_rein(t):
    """Eingabe oder QR-Inhalt → „http(s)://rechner:port“. ValueError bei Unbrauchbarem."""
    t = str(t or "").strip()
    if not t:
        raise ValueError("Bitte die Adresse des Servers angeben.")
    if not re.match(r"^https?://", t, re.I):
        t = "http://" + t
    u = urlparse(t)
    try:
        port = u.port
    except ValueError:
        port = -1
    if u.scheme not in ("http", "https") or not u.hostname or not re.fullmatch(r"[A-Za-z0-9.\-:]+", u.hostname) or port == -1:
        raise ValueError("Das ist keine gültige Serveradresse (Beispiel: http://servicebuch:8080).")
    if u.username or u.password:
        raise ValueError("Die Adresse darf keine Zugangsdaten enthalten.")
    return "%s://%s%s" % (u.scheme, u.hostname if ":" not in u.hostname else "[%s]" % u.hostname, ":%d" % u.port if u.port else "")



def verbinden(basis, fingerabdruck="", timeout=30):
    """HTTP(S)-Verbindung zum Server. Bei https mit hinterlegtem Fingerabdruck gilt genau dieses Zertifikat (eigene Zertifizierungsstelle oder
    selbst signiert); ohne Fingerabdruck prüft das Gerät das Zertifikat wie ein Browser."""
    u = urlparse(basis)
    if u.scheme == "https":
        if fingerabdruck:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
        else:
            ctx = ssl.create_default_context()
        c = http.client.HTTPSConnection(u.hostname, u.port or 443, timeout=timeout, context=ctx)
        c.connect()
        if fingerabdruck:
            ist = hashlib.sha256(c.sock.getpeercert(binary_form=True) or b"").hexdigest()
            if ist != fingerabdruck.lower().replace(":", ""):
                c.close()
                raise ZertifikatGeaendert("Das Zertifikat des Servers hat sich geändert.")
        return c
    c = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=timeout)
    c.connect()
    return c


def zert_fingerabdruck(basis, timeout=8):
    u = urlparse(basis)
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((u.hostname, u.port or 443), timeout=timeout) as s:
        with ctx.wrap_socket(s, server_hostname=u.hostname) as t:
            return hashlib.sha256(t.getpeercert(binary_form=True) or b"").hexdigest()


def server_pruefen(basis, fingerabdruck=""):
    """Antwortet dort ein BMA Servicebuch? Gibt dessen Status zurück; Fehler mit verständlichem Text."""
    try:
        c = verbinden(basis, fingerabdruck, timeout=8)
        try:
            c.request("GET", "/api/status")
            r = c.getresponse()
            roh = r.read(65536)
        finally:
            c.close()
    except ssl.SSLCertVerificationError as e:
        try:
            fp = zert_fingerabdruck(basis)
        except OSError:
            fp = ""
        raise Fehler(409, "Das Zertifikat des Servers ist auf diesem Gerät nicht als vertrauenswürdig bekannt (%s). Stimmt der Fingerabdruck mit dem des Servers überein, "
                          "kann ihm dieses Gerät dauerhaft vertrauen." % (e.verify_message or "unbekannter Aussteller"), {"zertifikat": True, "fingerabdruck": fp})
    except (OSError, http.client.HTTPException) as e:
        raise Fehler(502, "Der Server ist unter %s nicht erreichbar (%s). Adresse, WLAN bzw. VPN prüfen." % (basis, e.__class__.__name__))
    try:
        x = json.loads(roh.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        x = None
    if not isinstance(x, dict) or x.get("app") != "BMA Servicebuch":
        raise Fehler(422, "Unter %s antwortet kein BMA Servicebuch." % basis)
    return x


def klartext(basis):
    """Ginge die Verbindung unverschlüsselt durchs Netz? http ja; dieser Rechner selbst (127.0.0.1, auch der Bluetooth-Tunnel der App) nein."""
    u = urlparse(basis or "")
    return u.scheme == "http" and not re.fullmatch(r"localhost|127(\.\d{1,3}){3}|::1", u.hostname or "")


def https_suchen(netz):
    """Bietet der Server unter dieser http-Adresse auch https an? Gefragt werden der Port, den er in seinem Status nennt, der eingetippte und 8443;
    gesendet wird dabei nichts Vertrauliches. → (https-Adresse, Fingerabdruck, von diesem Gerät anerkannt?) oder None."""
    u = urlparse(netz)
    try:
        st = server_pruefen(netz)
    except Fehler:
        st = {}                          # z. B. der https-Port ohne „https://“ eingetippt
    ports = [st.get("https"), u.port or 443, 8443]
    for port in dict.fromkeys(p for p in ports if isinstance(p, int) and 0 < p < 65536):
        neu = "https://%s:%d" % (u.hostname if ":" not in u.hostname else "[%s]" % u.hostname, port)
        try:
            fp = zert_fingerabdruck(neu, timeout=4)
            x = server_pruefen(neu, fp)
        except (OSError, Fehler):
            continue
        if st.get("kennung") and x.get("kennung") != st["kennung"]:
            continue                     # dort läuft ein anderes Servicebuch
        try:
            server_pruefen(neu)
            return neu, fp, True         # Zertifikat einer anerkannten Zertifizierungsstelle
        except Fehler:
            return neu, fp, False
    return None


def netz_absichern(netz, fp):
    """http-Adresse eingetippt: durch die https-Adresse desselben Servers ersetzen (Zertifikat vom Benutzer bestätigt, schon hinterlegt oder
    anerkannt). Bietet der Server kein https an, bleibt es bei einer Fehlermeldung (Vorgabe 28.12.2026: https ist Pflicht). → (Adresse, Fingerabdruck)"""
    if not klartext(netz):
        return netz, fp
    h = https_suchen(netz)
    if h:
        neu, ist, anerkannt = h
        if ist in (fp, m_hol("hub_fp")):
            return neu, ist
        if anerkannt:
            return neu, ""
        raise Fehler(409, "Der Server bietet eine verschlüsselte Verbindung an (%s) – mit eigenem Zertifikat, das dieses Gerät noch nicht kennt. Den Fingerabdruck zeigt der Server "
                          "unter Einstellungen › Geräte & Abgleich › Kopplung. Stimmt er überein, kann ihm dieses Gerät dauerhaft vertrauen." % neu, {"zertifikat": True, "fingerabdruck": ist})
    server_pruefen(netz)                 # nicht erreichbar bzw. kein Servicebuch: das ist dann die Meldung
    raise Fehler(409, NUR_HTTP % netz)


NUR_HTTP = ("Der Server ist unter %s nur unverschlüsselt (http) erreichbar. Das Gerät sendet darüber keine Daten. "
            "Bitte das Servicebuch am Server aktualisieren, dann nimmt er dort auch https an.")


ENTPACKT_MAX = 1024 * 1048576


def entpacken(inhalt, verfahren):
    """Antwort des Servers bzw. Partners: gepackt (gzip), wenn er es anbietet – der Abgleich braucht dann einen Bruchteil der Datenmenge.
    Ältere Server packen nicht; dann kommt der Inhalt zurück, wie er ist."""
    if "gzip" not in (verfahren or "").lower():
        return inhalt
    import zlib
    z = zlib.decompressobj(31)
    try:
        aus = z.decompress(inhalt, ENTPACKT_MAX)
    except zlib.error:
        raise OSError("Antwort nicht lesbar")
    if z.unconsumed_tail:
        raise OSError("Antwort zu groß")
    return aus


def anfrage(m, p, daten=None, roh=None, timeout=30, basis=None, fp=None, token=None):
    """Anfrage an den gekoppelten Server – über das Netzwerk oder über Bluetooth (ziel). Netz = nicht erreichbar, HostFehler = der Server hat abgelehnt."""
    if getattr(lauf, "hg", False) and (hg_stopp.is_set() or time.time() > lauf.ende):
        raise Abbruch()                  # nur hier, also nie zwischen Antwort und Vermerk
    if not basis:
        w, basis, fp0 = ziel()
        fp = fp0 if fp is None else fp
    fp = fp or ""
    if klartext(basis) and p.split("?")[0] != "/api/hub/stamm":
        raise HostFehler(426, NUR_HTTP % basis)      # noch über http gekoppelt: nur die Stammdaten fragen, sie nennen den https-Port (auf_https)
    tok = (m_hol("hub_token") if p.split("?")[0] in STATUS_PFADE else daten_token()) if token is None else token
    kopf, body = {"Accept": "application/json", "Accept-Encoding": "gzip"}, None
    if tok:
        kopf["Authorization"] = "Geraet " + tok
    if roh is not None:
        body, kopf["Content-Type"] = roh, "application/octet-stream"
    elif daten is not None:
        body, kopf["Content-Type"] = json.dumps(daten, ensure_ascii=False).encode("utf-8"), "application/json"
    try:
        c = verbinden(basis, fp, timeout=timeout)
        try:
            c.request(m, p, body=body, headers=kopf)
            r = c.getresponse()
            inhalt, code, typ = entpacken(r.read(), r.getheader("Content-Encoding", "")), r.status, r.getheader("Content-Type", "")
        finally:
            c.close()
    except ZertifikatGeaendert:
        raise NetzZertifikat(ZERT_GEAENDERT)
    except (OSError, http.client.HTTPException) as e:
        raise Netz("Der Server ist nicht erreichbar (%s)." % e.__class__.__name__)
    x = inhalt
    if "json" in typ:
        try:
            x = json.loads(inhalt.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            x = {}
    if code >= 400:
        raise HostFehler(code, (x.get("fehler") if isinstance(x, dict) else "") or "Fehler %d" % code, x if isinstance(x, dict) else {})
    return x


def anfrage_passwort(p, daten):
    """Anfrage mit Passwort an den gekoppelten Server: spricht ihn das Gerät noch über http an, vorher auf https wechseln, soweit er es anbietet."""
    if ziel()[0] == "netz" and m_hol("hub_adresse").startswith("http://"):
        try:
            auf_https(anfrage("GET", "/api/hub/stamm", timeout=15, token=m_hol("hub_token")).get("https"))
        except (Netz, HostFehler):
            pass                         # den Fehler meldet die eigentliche Anfrage
    return anfrage("POST", p, daten, timeout=15)


STATUS_PFADE = ("/api/hub/stamm", "/api/hub/schluessel", "/api/hub/umbunden")     # dafür genügt das Status-Kennwort (auch bei verschlossenen Daten)


def daten_token():
    """Daten-Kennwort des Geräts (verschlüsselt in meta.hub_dtoken; ohne geöffneten Schlüssel → TresorZu). Bestand aus 1.5.1: das alte Kennwort."""
    v = m_hol("hub_dtoken")
    return T.dec_text(v, "meta.hub_dtoken") if v else m_hol("hub_token")


def kennwoerter_merken(tok, dtok):
    """Neue Kennwörter speichern: Status im Klartext (auch ohne Anmeldung nutzbar), Daten verschlüsselt mit dem Geräteschlüssel."""
    m_setz("hub_token", tok)
    m_setz("hub_dtoken", T.enc_text(dtok, "meta.hub_dtoken") if dtok and T.offen() else "")


def kennwort_tauschen():
    """Bestand aus 1.5.1 (ein Kennwort im Klartext) bzw. fehlendes Daten-Kennwort: tauschen, solange die Daten geöffnet sind."""
    if not T.offen() or m_hol("hub_dtoken"):
        return
    x = anfrage("POST", "/api/hub/token_neu", {}, timeout=15)
    with S.schreib_sperre:
        kennwoerter_merken(x["token"], x["dtoken"])
    anfrage("GET", "/api/hub/stamm", timeout=15)          # erste Verwendung: der Server lässt das alte Kennwort jetzt verfallen


# ================================================================ Gerät: Weg zum Server (Netzwerk, Bluetooth)
def bt_cfg():
    c = S._json(m_hol("hub_bt"), {})
    return c if c.get("adresse") else {}


def bt_rein(x):
    """Auswahl des PCs aus den gekoppelten Bluetooth-Geräten prüfen → {adresse, name, kanal} oder None."""
    if not isinstance(x, dict) or not x.get("adresse"):
        return None
    adr = str(x.get("adresse") or "").strip().upper()
    if not re.fullmatch(r"[0-9A-F]{2}(:[0-9A-F]{2}){5}", adr):
        raise Fehler(422, "Bitte den PC aus der Liste der gekoppelten Bluetooth-Geräte wählen.")
    k = x.get("kanal", 22)
    return {"adresse": adr, "name": str(x.get("name") or "")[:80], "kanal": k if isinstance(k, int) and not isinstance(k, bool) and 1 <= k <= 30 else 22}


def bt_basis(c=None, schema=None):
    """Adresse des Servers über Bluetooth: Die App (BtTunnel.kt) öffnet einen Port auf dem Gerät und reicht jede Verbindung als serielle
    Bluetooth-Verbindung an den PC weiter. Für Tests ersetzt SB_BT_TEST (Adresse des Servers) den Funkweg."""
    c = c or bt_cfg()
    if not c:
        raise Netz("Bluetooth ist für dieses Gerät nicht eingerichtet.")
    test = os.environ.get("SB_BT_TEST")
    if test:
        return test
    try:
        from java import jclass
    except ImportError:
        raise Netz("Bluetooth gibt es nur in der Android-App.")
    try:
        port = int(jclass("de.servicebuch.BtTunnel").start(str(c["adresse"]), int(c.get("kanal") or 22)))
    except Exception as e:
        raise Netz("Keine Bluetooth-Verbindung zum PC (%s)." % e)
    if port <= 0:
        raise Netz("Bluetooth ist ausgeschaltet oder die Berechtigung fehlt.")
    return "%s://127.0.0.1:%d" % (schema or m_hol("hub_bt_schema") or "http", port)


def ziel(frisch=False):
    """Weg zum Server → (weg, Adresse, Fingerabdruck). weg = 'netz' oder 'bt'. Einstellung hub_weg: auto (Netzwerk, sonst Bluetooth), netz, bt."""
    modus, adr, bt = m_hol("hub_weg") or "auto", m_hol("hub_adresse"), bool(bt_cfg())
    if not adr and not bt:
        raise Netz("Für dieses Gerät ist kein Weg zum Server eingerichtet.")
    if bt and (modus == "bt" or not adr):
        w = "bt"
    elif modus == "netz" or not bt:
        w = "netz"
    elif not frisch and zustand.get("weg") and time.time() - zustand.get("weg_zeit", 0) < 30:
        w = zustand["weg"]
    else:
        try:
            verbinden(adr, m_hol("hub_fp"), timeout=4).close()
            w = "netz"
        except (OSError, http.client.HTTPException):
            w = "bt"
    zustand.update(weg=w, weg_zeit=time.time())
    return (w, adr, m_hol("hub_fp")) if w == "netz" else (w, bt_basis(), m_hol("hub_bt_fp"))


def bt_geladen():
    return [x for x in S._json(m_hol("hub_bt_geladen"), []) if isinstance(x, str) and S.ID_OK.match(x)]


# ================================================================ Gerät: Schlüssel und Sperre
def tresor_vorhanden():
    return bool(m_hol("tresor_srv")) or S.db().execute("SELECT 1 FROM tresor LIMIT 1").fetchone() is not None


def konto_merken(bid, pw):
    """Den geöffneten Schlüssel für dieses Konto mit dessen Passwort einpacken (Anmeldung ohne Verbindung innerhalb der Sperrfrist)."""
    if T.offen():
        S.db().execute("INSERT INTO tresor(benutzer,paket) VALUES(?,?) ON CONFLICT(benutzer) DO UPDATE SET paket=excluded.paket", (bid, T.einpacken(pw)))      # bio bleibt


def bio_konto():
    """Konto, das dieses Gerät per Fingerabdruck oder Gesicht entsperren kann ("" = nicht eingerichtet)."""
    r = S.db().execute("SELECT benutzer FROM tresor WHERE bio IS NOT NULL").fetchone()
    return r["benutzer"] if r else ""


def bio_einrichten(ich, pw):
    """Android-App: den Geräteschlüssel zusätzlich mit einem neuen Geheimnis einpacken und dieses der App geben. Sie legt es im Android Keystore ab,
    der es nur nach Fingerabdruck oder Gesicht herausgibt; hier bleibt es nicht gespeichert. Je Gerät ein Konto."""
    if not S.cfg.get("app"):
        raise Fehler(409, "Entsperren per Fingerabdruck oder Gesicht gibt es nur in der Android-App.")
    d, k = S.db(), ("bio", ich["id"])
    bremse(k)
    p = d.execute("SELECT paket FROM tresor WHERE benutzer=?", (ich["id"],)).fetchone()
    if not p or T.auspacken(pw, p["paket"]) is None:
        bremse_fehler(k)
        raise Fehler(400, "Das Passwort ist falsch.")
    bremse_ok(k)
    geheimnis = secrets.token_urlsafe(32)
    bio_aus()
    d.execute("UPDATE tresor SET bio=? WHERE benutzer=?", (T.einpacken_roh(geheimnis.encode(), zweck=b"sb-bio"), ich["id"]))
    return {"benutzer": ich["id"], "geheimnis": geheimnis}


def bio_aus():
    S.db().execute("UPDATE tresor SET bio=NULL")
    spuren_tilgen()


def bio_entsperren(bid, geheimnis):
    """Anmeldung mit dem Geheimnis aus dem Android Keystore: gleiche Prüfungen wie mit Passwort ohne Server (Sperrfrist, Uhr, Konto aktiv und gebunden)."""
    anmeldung_beginnt()
    d = S.db()
    frist_pruefen()
    if frist_abgelaufen():
        raise Fehler(403, "Die Sperrfrist ist abgelaufen. Bitte mit Passwort und Verbindung zum Server anmelden (Netzwerk, VPN oder Bluetooth).", {"frist": True})
    b = d.execute("SELECT b.*, t.bio FROM benutzer b JOIN tresor t ON t.benutzer=b.id WHERE b.id=? AND b.aktiv=1 AND t.bio IS NOT NULL", (bid,)).fetchone()
    key = T.auspacken_roh(geheimnis.encode(), b["bio"], zweck=b"sb-bio") if b and (not gekoppelt() or bid == m_hol("hub_gebunden")) else None
    if key is None:
        raise Fehler(401, "Entsperren ist nicht mehr möglich (z. B. Gerät gesperrt oder Passwort geändert). Bitte mit Passwort anmelden.")
    T.schluessel = key
    zeit_pruefen()
    return b


def sperren_lokal(grund=""):
    """Daten des Geräts verschließen: Schlüssel aus dem Speicher, die mit Passwörtern eingepackten Fassungen löschen, alle abmelden.
    Danach öffnet nur noch der Server (Anmeldung mit Verbindung)."""
    d = S.db()
    war = T.offen() or d.execute("SELECT 1 FROM tresor LIMIT 1").fetchone() is not None
    T.schluessel = None
    d.execute("DELETE FROM tresor")
    d.execute("DELETE FROM sitzungen")
    spuren_tilgen()
    if war:
        S.log.warning("Gerätedaten verschlossen: %s", grund)
    if grund:
        m_setz("hub_fehler", grund)


def frist_pruefen():
    """Sperrfrist abgelaufen → verschließen. Gilt nur für gekoppelte Geräte, die ihren Schlüssel am Server hinterlegt haben."""
    with schluessel_sperre:      # sonst sperrte der Abgleich-Takt ein Gerät, das gerade mit dem Server geöffnet wird und dessen neuer Kontakt noch nicht vermerkt ist
        if gekoppelt() and m_hol("tresor_srv") and frist_abgelaufen() and (T.offen() or S.db().execute("SELECT 1 FROM tresor LIMIT 1").fetchone()):
            sperren_lokal("Die Sperrfrist ist abgelaufen. Die Daten dieses Geräts bleiben verschlüsselt, bis es sich wieder mit dem Server verbindet.")


hinterlegen_sperre = threading.Lock()


def schluessel_hinterlegen():
    """Den geöffneten Geräteschlüssel zusätzlich mit einem Geheimnis einpacken, das nur der Server aufbewahrt.
    Anmeldung und Abgleich-Takt rufen das beide auf: nacheinander, damit am Server und am Gerät dasselbe Geheimnis steht."""
    with hinterlegen_sperre:
        if not gekoppelt() or not T.offen() or m_hol("tresor_srv"):
            return
        r = os.urandom(32)
        anfrage("POST", "/api/hub/schluessel_setzen", {"r": r.hex()}, timeout=15)
        m_setz("tresor_srv", T.einpacken_roh(r))


def umschluesseln():
    """Bestand aus 1.5.0 (Klartext) bzw. 1.5.1 (ohne Bindung an den Platz): einmal alles durch die Sichten schreiben und alle Dateien neu
    verschlüsseln; danach gilt der strenge Modus (Klartext und alte Formate = Manipulation). Geheime Werte in meta werden neu eingepackt."""
    d = S.db()
    T.streng = False
    dt = daten_token() if m_hol("hub_dtoken") else ""
    with S.schreib_sperre:
        d.execute("BEGIN IMMEDIATE")
        try:
            for t, geheim in GEHEIM.items():
                d.execute("UPDATE %s SET %s" % (t, ", ".join("%s=%s" % (n, n) for n in geheim)))
            if dt:
                m_setz("hub_dtoken", T.enc_text(dt, "meta.hub_dtoken"))
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    for wurzel in (os.path.join(S.pfad(S.cfg["daten"]), u) for u in ("dateien", "postausgang")):
        for ordner, _, namen in os.walk(wurzel):
            for n in namen:
                p = os.path.join(ordner, n)
                if n.endswith(".tmp"):
                    continue
                try:
                    with open(p, "rb") as f:
                        b = f.read()
                    if b[:4] != T.VOR_DATEI2:
                        S.datei_schreiben(p, T.dec_bytes(b))
                except (OSError, T.TresorFehler):
                    S.log.warning("Datei %s ließ sich nicht umschlüsseln", n)
    m_setz("tresor_bestand", "2")
    T.streng = True


def entsperren(b, pw, ueber_server=False):
    """Bei der Anmeldung: den Schlüssel des Geräts öffnen. Eigenständiges Gerät: Das Passwort ist am Gerät geprüft, es öffnet das Schlüsselpaket.
    Gekoppeltes Gerät (seit 1.5.2 ohne Passwort-Prüfwert): Das Passwort gilt als richtig, wenn es das Schlüsselpaket des Kontos öffnet – sonst
    (erste Anmeldung, Sperrfrist abgelaufen, Gerät war gesperrt, Passwort am Server geändert) nur, wenn der Server es bestätigt; dann kommt von dort
    das Geheimnis zum Öffnen. Falsches Passwort → Fehler 401."""
    anmeldung_beginnt()
    d = S.db()
    p = d.execute("SELECT paket FROM tresor WHERE benutzer=?", (b["id"],)).fetchone()
    key = T.auspacken(pw, p["paket"]) if p and not ueber_server else None
    if ueber_server:
        p = None
    if not gekoppelt():
        if not T.offen():
            if key is None:
                if tresor_vorhanden():
                    raise Fehler(403, "Die Daten dieses Geräts lassen sich mit diesem Konto nicht öffnen.")
                key = os.urandom(32)          # erstes Konto eines eigenständigen Geräts
            T.schluessel = key
    elif key is None:
        try:
            x = anfrage_passwort("/api/hub/schluessel", {"passwort": pw, "dtoken_neu": not m_hol("hub_dtoken")})
        except Netz:
            if p:
                raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
            raise Fehler(503, "Die Daten dieses Geräts sind verschlüsselt und lassen sich gerade nur mit dem Server öffnen (Sperrfrist abgelaufen, Gerät war gesperrt, "
                              "erste Anmeldung oder Passwort am Server geändert). Bitte mit Verbindung zum Server anmelden – Netzwerk, VPN oder Bluetooth.", {"gesperrt": True})
        except HostFehler as e:
            if e.code == 401:
                raise Fehler(401, "Anmeldename oder Passwort ist falsch.")
            if e.code == 429:
                raise Fehler(429, e.text)
            if e.code == 404 and not tresor_vorhanden():
                x = {}
            else:
                raise Fehler(403 if e.code != 404 else 409, e.text, {"gesperrt": True})
        if x.get("r") and m_hol("tresor_srv"):
            key = T.auspacken_roh(bytes.fromhex(x["r"]), m_hol("tresor_srv"))
            if key is None:
                raise Fehler(409, "Der am Server hinterlegte Schlüssel passt nicht zu diesem Gerät. Bitte das Gerät leeren und neu koppeln.")
        elif T.offen():
            key = T.schluessel            # schon geöffnet (weitere Sitzung); der Server hat das Passwort bestätigt
        elif not tresor_vorhanden():
            key = os.urandom(32)          # nach dem Leeren bzw. Umbinden: neuer Schlüssel, wird gleich am Server hinterlegt
        else:
            raise Fehler(409, "Für dieses Gerät ist am Server kein passender Schlüssel hinterlegt. Bitte das Gerät leeren und neu koppeln.")
        with schluessel_sperre:
            T.schluessel = key
            zeit_merken(kontakt=True)
        m_setz("hub_fehler", "")
        if x.get("dtoken"):
            kennwoerter_merken(x["token"], x["dtoken"])
    else:
        T.schluessel = key
        zeit_pruefen()               # ohne Server geöffnet: Zeitangaben gegen die verschlüsselte Fassung prüfen
    konto_merken(b["id"], pw)
    if m_hol("tresor_bestand") != "2":
        umschluesseln()
    if gekoppelt():
        try:
            schluessel_hinterlegen()
        except (Netz, HostFehler):
            pass


def abgemeldet():
    """Nach dem Abmelden: ist niemand mehr angemeldet, verschwindet der Schlüssel aus dem Arbeitsspeicher."""
    if not S.db().execute("SELECT 1 FROM sitzungen LIMIT 1").fetchone():
        T.schluessel = None


# ================================================================ Gerät: Zustand
def gekoppelt():
    return bool(m_hol("hub_token"))


def plus_liste():
    return [x for x in S._json(m_hol("hub_plus"), []) if isinstance(x, str) and S.ID_OK.match(x)]


def umfang_q():
    u = m_hol("hub_umfang")
    return {"umfang": "zugewiesen", "plus": ",".join(plus_liste())} if u == "zugewiesen" else {}


def offen():
    """Was noch nicht am Server ist: vorgemerkte Änderungen und neue Dateien."""
    return offen_daten() + len(neue_dateien())


def offen_daten():
    return S.db().execute("SELECT COUNT(*) FROM hub_aus").fetchone()[0]


def neue_dateien():
    """Dateien des Geräts, die noch nicht am Server sind: [(id, zeit)]."""
    return [(r["id"], r["zeit"]) for r in S.db().execute("SELECT id,zeit FROM dateien WHERE id NOT IN (SELECT id FROM hub_datei)")]


def gemessen():
    """Läuft die Verbindung über mobile Daten (gemessene Verbindung)? Nur in der Android-App feststellbar (ConnectivityManager über Chaquopy);
    am Laptop und bei jedem Fehler: nein – dann gilt alles wie bisher. In Tests (SB_BT_TEST) stellt meta hub_test_mobil = "1" mobile Daten nach."""
    if os.environ.get("SB_BT_TEST") and m_hol("hub_test_mobil") == "1":
        return True
    if not S.cfg.get("app"):
        return False
    try:
        from java import cast, jclass        # Chaquopy (nur in der App)
        app = cast(jclass("com.chaquo.python.android.AndroidPlatform"), jclass("com.chaquo.python.Python").getPlatform()).getApplication()
        cm = cast(jclass("android.net.ConnectivityManager"), app.getSystemService("connectivity"))
        return bool(cm.isActiveNetworkMetered())
    except Exception:
        return False


def dateiregel():
    return AT.regel_rein(m_hol("hub_dateiregel"))


def dateien_warten(bt=False, mobil=None):
    """Kennungen der neuen Dateien, die nach der Regel „Fotos nur im WLAN“ gerade warten (über Bluetooth: keine – das läuft nicht über mobile Daten)."""
    mobil = (not bt and gemessen()) if mobil is None else mobil
    if not mobil:
        return set()
    jetzt, regel = time.time(), dateiregel()
    return {fid for fid, z in neue_dateien() if not AT.datei_erlaubt(regel, True, AT.alter_s(z, jetzt))}


UHR_TOLERANZ = 600       # Sekunden: so weit darf die Uhr gegenüber der spätesten gesehenen Zeit zurückspringen (Zeitumstellung, Funkuhr)


def frist_abgelaufen():
    """Sperrfrist: so viele Tage nach dem letzten Kontakt mit dem Server lässt sich das Gerät ohne Verbindung nutzen (Vorgabe des Servers).
    Seit 1.5.2 gilt sie auch als abgelaufen, wenn die Uhr des Geräts hinter die späteste dort schon gesehene Zeit zurückgestellt wurde."""
    tage = int(S.cfg.get("offline_tage", 14) or 0)
    if not gekoppelt() or tage <= 0:
        return False
    jetzt = time.time()
    if jetzt < m_zahl("hub_uhr", 0) - UHR_TOLERANZ:
        return True
    return jetzt - m_zahl("hub_kontakt", jetzt) > tage * 86400


def zeit_merken(kontakt=False):
    """Späteste gesehene Uhrzeit (hub_uhr) und letzten Serverkontakt (hub_kontakt) festhalten – im Klartext für die Prüfung vor der Anmeldung und
    verschlüsselt (hub_zeit, mit Prüfwert) für die Prüfung danach: Ein im Klartext veränderter Zeitstempel fällt dann auf. Beim Serverkontakt
    gilt die aktuelle Uhr als richtig (auch nach einer korrigierten, zuvor vorgestellten Uhr)."""
    t = time.time()
    if not T.offen():            # verschlossen: der Kontakt zählt nicht (die verschlüsselte Fassung ließe sich nicht mitführen); die Uhr nur vorwärts
        m_setz("hub_uhr", max(m_zahl("hub_uhr", 0), t))
        return
    u = t if kontakt else max(m_zahl("hub_uhr", 0), t)
    k = t if kontakt else m_zahl("hub_kontakt", t)
    if not kontakt and m_hol("hub_zeit"):          # maßgeblich ist die verschlüsselte Fassung, nicht der Klartext
        try:
            z = json.loads(T.dec_text(m_hol("hub_zeit"), "meta.hub_zeit"))
            k, u = float(z["k"]), max(u, float(z["u"]))
        except (ValueError, KeyError, T.TresorFehler):
            pass
    m_setz("hub_uhr", u)
    m_setz("hub_kontakt", k)
    if T.offen():
        m_setz("hub_zeit", T.enc_text(json.dumps({"k": k, "u": u}), "meta.hub_zeit"))


def zeit_pruefen():
    """Nach dem Öffnen des Schlüssels ohne Server: Klartext-Zeitstempel gegen die verschlüsselte Fassung prüfen. Abweichung oder abgelaufene
    Frist → verschließen (dann öffnet nur noch der Server)."""
    if not gekoppelt() or not T.offen():
        return
    v = m_hol("hub_zeit")
    if not v:
        return zeit_merken()          # Bestand vor 1.5.2: jetzt anlegen
    try:
        z = json.loads(T.dec_text(v, "meta.hub_zeit"))
    except (ValueError, T.TresorFehler):
        z = None
    tage = int(S.cfg.get("offline_tage", 14) or 0)
    jetzt = time.time()
    falsch = not z or abs(float(z["k"]) - m_zahl("hub_kontakt")) > 1 or m_zahl("hub_uhr") < float(z["u"]) - 1
    abgelaufen = z and tage > 0 and (jetzt - float(z["k"]) > tage * 86400 or jetzt < float(z["u"]) - UHR_TOLERANZ)
    if falsch or abgelaufen:
        sperren_lokal("Die Zeitangaben dieses Geräts wurden verändert." if falsch else
                      "Die Sperrfrist ist abgelaufen. Die Daten dieses Geräts bleiben verschlüsselt, bis es sich wieder mit dem Server verbindet.")
        raise Fehler(403, "Die Sperrfrist ist abgelaufen bzw. die Zeitangaben des Geräts wurden verändert. Anmelden geht nur mit Verbindung zum Server "
                          "(Netzwerk, VPN oder Bluetooth).", {"frist": True})
    zeit_merken()


def spuren_tilgen():
    """Gelöschte Schlüsselpakete und Sitzungen auch aus dem Protokoll der Datenbank (WAL) entfernen (zusammen mit PRAGMA secure_delete)."""
    try:
        S.db().execute("PRAGMA wal_checkpoint(TRUNCATE)")
    except Exception:
        pass


def status():
    d = S.db()
    b = d.execute("SELECT name,login FROM benutzer WHERE id=?", (m_hol("hub_gebunden"),)).fetchone()
    tage = int(S.cfg.get("offline_tage", 14) or 0)
    return {"geraet": True, "app": bool(S.cfg.get("app")), "version": S.VERSION, "gekoppelt": gekoppelt(), "server": m_hol("hub_adresse"), "fingerabdruck": bool(m_hol("hub_fp")),
            "klartext": gekoppelt() and klartext(m_hol("hub_adresse")),
            "gebunden": b["name"] if b else "", "login": b["login"] if b else "", "eingerichtet": d.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0] > 0,
            "zuletzt": m_hol("hub_zuletzt"), "kontakt": m_zahl("hub_kontakt"), "offline_tage": tage, "frist": frist_abgelaufen(), "fehler": m_hol("hub_fehler"),
            "frist_rest": max(0, int(tage * 86400 - (time.time() - m_zahl("hub_kontakt", time.time())))) if gekoppelt() and tage > 0 else None,
            "offen": offen(), "wlan_wartet": zustand.get("wlan_wartet", 0), "dateiregel": dateiregel(), "laeuft": zustand["laeuft"], "netz": zustand["netz"], "umfang": m_hol("hub_umfang"), "plus": len(plus_liste()),
            "weg": zustand.get("weg") or "", "wahl": m_hol("hub_weg") or "auto", "bt": bt_cfg(), "bt_geladen": bt_geladen(), "bt_max_kb": BT_DATEI_MAX // 1024,
            "abgelehnt": int(m_zahl("hub_abgelehnt")), "hinweis": m_hol("hub_hinweis"), "offen_daten": T.offen(), "verfahren": "AES-256-GCM" if T.AES else "SHAKE-256 mit HMAC-SHA-256", "anfrage": bool(m_hol("hub_anfrage")),
            "datensaetze": d.execute("SELECT COUNT(*) FROM daten WHERE weg=0").fetchone()[0],
            "dateien": d.execute("SELECT COUNT(*) FROM dateien WHERE weg=0").fetchone()[0], "runde": m_hol("hub_runde", "0"), "partner": P.status(),
            "bio": bio_konto(), "hintergrund": hg_status()}


EXTRA = ("wiederherstellen", "listenBasis", "zweiterAbschluss")      # Kennzeichen neben den Feldern, die das Gerät unverändert an den Server weiterreicht


def extra_aus(aend):
    """Kennzeichen einer Änderung als JSON für hub_aus.extra (None ohne Kennzeichen)."""
    x = {k: aend[k] for k in EXTRA if k in aend and aend[k] is not None and k != "listenBasis"}
    lb = L.listenbasis_rein(aend.get("listenBasis"), aend.get("art"))     # nur geprüft und nur je Id geführte Felder (P2.2)
    if lb:
        x["listenBasis"] = lb
    return json.dumps(x, ensure_ascii=False) if x else None


def merken(d, aend):
    """Eine angenommene Änderung der Oberfläche für den Server vormerken (aus zusammenfuehren, in dessen Transaktion).
    Kennzeichen wie „wiederherstellen“ (P1.2) gehen in extra mit, sonst belebte der Server nicht bzw. lehnte ab."""
    if not gekoppelt():
        return    # eigenständiges Gerät: beim späteren Koppeln wird der ganze Bestand vorgemerkt (geraet_koppeln)
    felder = json.dumps(aend.get("felder") or {}, ensure_ascii=False)
    d.execute("INSERT INTO hub_aus(id,art,felder,weg,extra,uid) VALUES(?,?,?,?,?,?)",
              (aend["id"], aend["art"], felder, 1 if aend.get("weg") else 0, extra_aus(aend), P.uid()))
    if P.verbunden():        # Partnerabgleich: dieselbe Änderung ins Tagebuch für den Partner (App bzw. Laptop)
        d.execute("INSERT INTO partner_aus(uid,id,art,felder,weg,zeit) VALUES(?,?,?,?,?,?)",
                  (P.uid(), aend["id"], aend["art"], felder, 1 if aend.get("weg") else 0, S.jetzt()))
    t = time.time()                  # kurzes Sammeln (schleife): erste und letzte noch nicht gesendete Änderung
    zustand["letzte"] = t
    zustand["erste"] = zustand.get("erste") or t


def nachreichen(d, aend):
    """Eintrag bzw. Änderung, die schon das Gerät ablehnt, dem Server vorlegen: Er nimmt ihn an (Rechte inzwischen geändert) oder hebt ihn unter Konflikte auf.
    Nicht ins Tagebuch für den Partner: dort gälte er als angenommen. → vorgemerkt?"""
    if not gekoppelt():
        return False
    d.execute("INSERT INTO hub_aus(id,art,felder,weg,extra,uid) VALUES(?,?,?,0,?,?)",
              (aend["id"], aend["art"], json.dumps(aend["felder"], ensure_ascii=False), extra_aus(aend), P.uid()))
    zustand["letzte"] = t = time.time()
    zustand["erste"] = zustand.get("erste") or t
    return True


def cfg_anwenden():
    for k, v in S._json(m_hol("hub_cfg"), {}).items():
        if k in HUB_CFG and isinstance(v, (int, float)):
            S.cfg[k] = v


# ================================================================ Gerät: koppeln, leeren
def ziel_aus(x):
    """Angaben der Koppelseite → (Adresse für diese Anfrage, Fingerabdruck, Netzwerkadresse oder '', Bluetooth-Auswahl oder None, Code).
    x = {qr | adresse, code, bt: {adresse, name, kanal}, vertrauen, fingerabdruck}. Ohne Netzwerkadresse läuft alles über Bluetooth."""
    roh, code = str(x.get("qr") or x.get("adresse") or x.get("url") or "").strip(), str(x.get("code") or "")
    mm = re.match(r"^(.*?)/?#k=([A-Za-z0-9\-]+)(?:&f=([0-9a-fA-F]{16,64}))?\s*$", roh)
    qr_fp = ""
    if mm:
        roh, code, qr_fp = mm.group(1), code or mm.group(2), (mm.group(3) or "").lower()
    bt = bt_rein(x.get("bt"))
    netz = ""
    if roh:
        try:
            netz = adresse_rein(roh)
        except ValueError as e:
            raise Fehler(422, str(e))
    if not netz and not bt:
        raise Fehler(422, "Bitte die Adresse des Servers angeben oder den PC für die Bluetooth-Verbindung wählen.")
    fp = str(x.get("fingerabdruck") or "").lower().replace(":", "") if x.get("vertrauen") else ""
    if qr_fp and netz.startswith("https://"):      # Fingerabdruck aus dem Kopplungs-QR: genau dieses Zertifikat (seit 1.5.2)
        try:
            ist = zert_fingerabdruck(netz)
        except OSError as e:
            raise Fehler(502, "Der Server ist unter %s nicht erreichbar (%s)." % (netz, e.__class__.__name__))
        if not ist.startswith(qr_fp):
            raise Fehler(409, "Das Zertifikat des Servers passt nicht zum Kopplungs-QR. Bitte beim Administrator prüfen (falscher Server?).")
        fp = ist
    if netz and x.get("weg") != "bt":
        netz, fp = netz_absichern(netz, fp)
        fp = fp or (m_hol("hub_fp") if netz == m_hol("hub_adresse") else "")
        server_pruefen(netz, fp)          # verständliche Fehler: nicht erreichbar, kein Servicebuch, Zertifikat unbekannt
        return netz, fp, netz, bt, code
    letzter = None
    for schema in ([m_hol("hub_bt_schema")] if m_hol("hub_bt_schema") and bt == bt_cfg() else []) + ["http", "https"]:
        try:
            basis = bt_basis(bt, schema)
            server_pruefen(basis, fp or (m_hol("hub_bt_fp") if bt == bt_cfg() else ""))
            m_setz("hub_bt_schema", schema)
            return basis, fp or (m_hol("hub_bt_fp") if bt == bt_cfg() else ""), netz, bt, code
        except Netz as e:
            raise Fehler(502, str(e))
        except Fehler as e:
            if e.extra.get("zertifikat"):
                raise
            letzter = e
    raise Fehler(502, "Der Server antwortet über Bluetooth nicht. Am PC muss das Servicebuch laufen und dort der Bluetooth-Abgleich eingeschaltet sein "
                      "(Einstellungen › Benutzer); PC und Gerät müssen in Android per Bluetooth gekoppelt sein. (%s)" % (letzter.text if letzter else ""))


def geraet_koppeln(x, sitzung=None):
    """Einmal-Code beim Server einlösen – über das Netzwerk oder über Bluetooth.
    Ein schon eingerichtetes Gerät koppelt neu nur mit der Sitzung des gebundenen Kontos (Daten und Eintrag am Server bleiben) – oder nach dem
    Leeren (x.leeren): Dann verschwinden Daten, Konten und Schlüssel, sobald der Server den Code angenommen hat, und es koppelt als neues Gerät. So kann niemand ein fremdes Gerät
    mit dem Code seines eigenen Kontos übernehmen (seit 1.5.2)."""
    d = S.db()
    basis, fp, netz, bt, code = ziel_aus(x)
    code = re.sub(r"[^A-Z0-9]", "", code.upper())
    if len(code) != 8:
        raise Fehler(422, "Bitte den achtstelligen Kopplungscode eingeben, den der Administrator anzeigt bzw. den du nach der Freigabe abgeholt hast.")
    leeren = bool(x.get("leeren"))
    eingerichtet = d.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0] > 0 or gekoppelt()
    if eingerichtet and not leeren:
        if not sitzung or (gekoppelt() and sitzung["id"] != m_hol("hub_gebunden")):
            n = offen()
            raise Fehler(403, "Dieses Gerät ist schon eingerichtet. Neu koppeln geht nur angemeldet mit dem gebundenen Konto – oder nach dem Leeren des Geräts%s."
                         % (" (dabei gehen %d nicht gesendete Änderungen verloren)" % n if n else ""), {"leeren": True, "offen": n})
        if not gekoppelt() and S.STUFE[sitzung["rolle"]] < 3:
            raise Fehler(403, "Ein eigenständig eingerichtetes Gerät koppelt nur ein Administrator dieses Geräts.")
    wird_geleert = leeren and eingerichtet     # geleert wird erst, wenn der Server den Code angenommen hat: ein Tippfehler kostet keine ungesendete Arbeit
    name = " ".join(str(x.get("name") or "").split())[:60] or socket.gethostname()[:60] or "Gerät"
    wie_bisher = gekoppelt() and not wird_geleert     # angemeldet, gleiches Konto: den bisherigen Eintrag am Server weiterführen
    frage = {"code": code, "name": name, "geraet": m_hol("hub_id") or secrets.token_hex(12)}
    if wie_bisher:
        frage.update(alt=daten_token(), konto=m_hol("hub_gebunden"))
    try:
        r = anfrage("POST", "/api/hub/koppeln", frage, basis=basis, fp=fp, token="")
    except Netz as e:
        raise Fehler(502, str(e))
    except HostFehler as e:
        raise Fehler(e.code if e.code in (403, 409, 422, 429) else 502, e.text, e.extra)
    if r.get("kennung") == S.meta("kennung"):
        raise Fehler(422, "Das ist dieses Gerät selbst – bitte die Adresse des Servers angeben.")
    if wird_geleert:
        daten_leeren(alles=True)
        S.verlauf("Gerät", "Gerät vor dem Koppeln geleert", "")
    if m_hol("hub_kennung") and m_hol("hub_kennung") != r.get("kennung"):
        daten_leeren(alles=True)       # anderer Server: die Daten des bisherigen bleiben nicht auf dem Gerät
    if not tresor_vorhanden() and not T.offen():
        T.schluessel = os.urandom(32)  # neues Gerät: Schlüssel entsteht jetzt; er wird gleich am Server hinterlegt und bei der ersten Anmeldung mit dem Passwort eingepackt
        m_setz("tresor_bestand", "2" if not d.execute("SELECT 1 FROM g_daten LIMIT 1").fetchone() else "")
        T.streng = m_hol("tresor_bestand") == "2"
    ueber_bt = basis != netz
    gleicher_server = m_hol("hub_kennung") == r.get("kennung")
    with S.schreib_sperre:
        if not gekoppelt() and T.offen():        # bisher eigenständig genutzt: der vorhandene Bestand geht an den Server (soweit das gebundene Konto es darf)
            for r0 in d.execute("SELECT id,art,d,weg FROM daten ORDER BY v").fetchall():
                d.execute("INSERT INTO hub_aus(id,art,felder,weg,extra) VALUES(?,?,?,?,?)", (r0["id"], r0["art"], r0["d"], r0["weg"], None))   # Bestand: ohne Kennzeichen, gelöscht bleibt gelöscht
        kennwoerter_merken(r["token"], r.get("dtoken"))
        for k, v in (("hub_id", r.get("geraet") or frage["geraet"]), ("hub_name", name), ("hub_kennung", r.get("kennung") or ""),
                     ("hub_seit", 0), ("hub_seit_bt", 0), ("hub_sicht", ""), ("hub_gebunden", r["benutzer"]["id"]), ("hub_fehler", ""),
                     ("hub_zuletzt", ""), ("hub_anfrage", "")):
            m_setz(k, v)
        if netz:
            m_setz("hub_adresse", netz)
            m_setz("hub_fp", fp if not ueber_bt else m_hol("hub_fp"))
        elif not gleicher_server:
            m_setz("hub_adresse", "")
        if bt:
            m_setz("hub_bt", json.dumps(bt))
            if ueber_bt:
                m_setz("hub_bt_fp", fp)
        d.execute("DELETE FROM sitzungen")
        d.execute("DELETE FROM tresor")          # Passwort-Fassungen gehören zu den bisherigen Konten
    zeit_merken(kontakt=True)
    spuren_tilgen()
    zustand.update(weg="bt" if ueber_bt else "netz", weg_zeit=time.time())
    try:
        st = stamm_holen()
        if not ueber_bt:
            auf_https(st.get("https"))   # schon vor der ersten Anmeldung (Passwort)
        if T.offen() and r.get("neu", True):
            m_setz("tresor_srv", "")
            schluessel_hinterlegen()
    except (Netz, HostFehler) as e:
        raise Fehler(502, "Gekoppelt, aber Konten und Schlüssel ließen sich nicht abgleichen: %s Bitte erneut koppeln." % e)
    anstossen()
    return {"ok": True, "server": netz or ("Bluetooth: " + (bt or {}).get("name", "")), "weg": "bt" if ueber_bt else "netz", "benutzer": r["benutzer"]}


def anfrage_stellen(x):
    """Kopplungscode vom noch nicht gekoppelten Gerät aus anfordern (Anmeldename und Passwort des eigenen Kontos). Nach der Freigabe durch
    Administrator oder Projektleiter holt das Gerät den Code ab und koppelt sich damit selbst."""
    basis, fp, netz, bt, _ = ziel_aus(x)
    name = " ".join(str(x.get("name") or "").split())[:60] or socket.gethostname()[:60] or "Gerät"
    try:
        r = anfrage("POST", "/api/hub/anfrage", {"login": str(x.get("login") or ""), "passwort": str(x.get("passwort") or ""), "name": name, "bemerkung": str(x.get("bemerkung") or "")[:300]},
                    basis=basis, fp=fp, token="")
    except Netz as e:
        raise Fehler(502, str(e))
    except HostFehler as e:
        raise Fehler(e.code if e.code in (401, 403, 409, 429) else 502, e.text)
    m_setz("hub_anfrage", json.dumps({"id": r["id"], "abhol": r["abhol"], "adresse": netz, "bt": bt, "weg": "bt" if basis != netz else "", "fp": fp, "name": name,
                                      "benutzer": r["benutzer"]["name"], "zeit": S.jetzt()}))
    if r.get("status") == "frei":       # Administrator: sofort freigegeben – Code gleich abholen und koppeln
        return anfrage_pruefen()
    return {"status": "offen", "benutzer": r["benutzer"]["name"]}


def anfrage_pruefen(sitzung=None):
    """Stand der eigenen Anfrage beim Server erfragen; ist sie freigegeben, den Code abholen und sofort koppeln."""
    a = S._json(m_hol("hub_anfrage"), {})
    if not a.get("id"):
        return {"status": "keine"}
    ang = {"adresse": a.get("adresse") or "", "bt": a.get("bt"), "weg": a.get("weg") or "", "vertrauen": bool(a.get("fp")), "fingerabdruck": a.get("fp") or "", "name": a.get("name")}
    basis, fp, _, _, _ = ziel_aus(ang)
    try:
        r = anfrage("POST", "/api/hub/abholen", {"id": a["id"], "abhol": a["abhol"]}, basis=basis, fp=fp, token="")
    except Netz as e:
        raise Fehler(502, str(e))
    except HostFehler as e:
        if e.code == 404:
            m_setz("hub_anfrage", "")
            return {"status": "abgelehnt", "hinweis": "Die Anfrage gibt es am Server nicht mehr."}
        raise Fehler(502, e.text)
    if r.get("status") == "frei":
        erg = geraet_koppeln(dict(ang, code=r["code"]), sitzung)
        return dict(erg, status="gekoppelt")
    if r.get("status") != "offen":
        m_setz("hub_anfrage", "")
    return {"status": r.get("status"), "benutzer": a.get("benutzer"), "zeit": a.get("zeit"), "von": r.get("von") or ""}


KOPPLUNG_META = ("hub_id", "hub_runde", "hub_token", "hub_name", "hub_kennung", "hub_adresse", "hub_fp", "hub_bt", "hub_bt_fp", "hub_bt_schema", "hub_weg",
                 "hub_kontakt", "hub_cfg", "hub_umfang")


def daten_leeren(alles=False, aus=True, kopplung=False):
    """Lokale Datenbank bereinigen. alles = auch Konten, Kopplung, Mail-Einstellungen (Gerät wie neu); aus = auch vorgemerkte Änderungen verwerfen;
    kopplung = mit alles: Weg, Adresse und Status-Kennwort zum Server bleiben (Umbinden an ein anderes Konto)."""
    d = S.db()
    with S.schreib_sperre:
        d.execute("BEGIN IMMEDIATE")
        try:
            for t in ("daten", "dateien", "konflikte", "hub_basis", "hub_datei", "lokal_datei", "mailversand") + (("hub_aus",) if aus or alles else ()) \
                    + (("benutzer", "sitzungen", "kontomail", "postausgang", "verlauf", "tresor") if alles else ()):
                d.execute("DELETE FROM %s" % roh(t))       # an den Sichten vorbei: geht auch, wenn die Daten verschlossen sind
            if alles:
                P.leeren(d)
            elif aus:
                d.execute("DELETE FROM %s" % roh("partner_aus"))        # verworfene Änderungen gehen auch nicht mehr an den Partner
            if alles:
                bleibt = KOPPLUNG_META if kopplung else ("hub_id", "hub_runde")
                d.execute("DELETE FROM meta WHERE (k LIKE 'hub_%%' OR k LIKE 'tresor_%%') AND k NOT IN (%s)" % ",".join("?" * len(bleibt)), bleibt)
                m_setz("tresor_bestand", "2")         # leer: alles Neue entsteht im aktuellen Format
                T.streng = True
                T.schluessel = None
                d.execute("UPDATE meta SET v=? WHERE k='kennung'", (secrets.token_hex(8),))     # die Oberfläche erkennt daran: anderer Bestand
            else:
                m_setz("hub_seit", 0)
                m_setz("hub_seit_bt", 0)
                m_setz("hub_bt_geladen", "[]")
                m_setz("hub_sicht", "")
                m_setz("hub_versand", 0)
            m_setz("hub_runde", int(m_zahl("hub_runde")) + 1)
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    for u in ("dateien",) + (("postausgang", "sicherung") if alles else ()):
        p = os.path.join(S.pfad(S.cfg["daten"]), u)
        shutil.rmtree(p, ignore_errors=True)
        os.makedirs(p, exist_ok=True)
    try:
        d.execute("VACUUM")
    except Exception:
        pass


# ================================================================ Gerät: Abgleich mit dem Server
def stamm_holen(timeout=20):
    """Konten, Rollen, Rechte und Vorgaben des Servers übernehmen. Anmelden kann sich am Gerät nur das gebundene Konto; Prüfwerte von Passwörtern
    kommen seit 1.5.2 nicht mehr aufs Gerät – nur der Passwortstand (pwv): Ändert er sich, verfallen Schlüsselpaket und Sitzungen dieses Kontos.
    Bei verschlossenen Daten genügt das Status-Kennwort (dann ohne Mail-Einstellungen)."""
    try:
        x = anfrage("GET", "/api/hub/stamm", timeout=timeout, token=daten_token() if T.offen() and not klartext(m_hol("hub_adresse")) else m_hol("hub_token"))      # über http nie das Daten-Kennwort
    except HostFehler as e:
        if e.code != 401 or not T.offen():
            raise
        x = anfrage("GET", "/api/hub/stamm", timeout=timeout, token=m_hol("hub_token"))      # Daten-Kennwort verfallen (z. B. umgebunden): mit dem Status-Kennwort
    if not isinstance(x, dict) or not x.get("gebunden") or x["gebunden"] not in [b.get("id") for b in x.get("benutzer") or []]:
        # Antwort ohne das gebundene Konto (fremder oder alter Dienst unter dieser Adresse): nichts übernehmen, sonst gingen Konten, Anmeldung und Schlüssel verloren
        raise HostFehler(502, "Der Server hat unvollständige Stammdaten geliefert. Auf dem Gerät bleibt alles unverändert.")
    if m_hol("hub_gebunden") and x.get("gebunden") and x["gebunden"] != m_hol("hub_gebunden"):
        # am Server an ein anderes Konto gebunden: nichts vom bisherigen Konto bleibt auf dem Gerät (Daten, Schlüssel, Mail, Postausgang)
        S.log.warning("Gerät an ein anderes Konto gebunden: lokale Daten werden verworfen")
        daten_leeren(alles=True, kopplung=True)
    d = S.db()
    with S.schreib_sperre:
        d.execute("BEGIN IMMEDIATE")
        try:
            ids = []
            for b in x.get("benutzer") or []:
                ids.append(b["id"])
                alt = d.execute("SELECT pw_stand FROM benutzer WHERE id=?", (b["id"],)).fetchone()
                pwv = int(b.get("pwv") or 0)
                d.execute("DELETE FROM benutzer WHERE login=? AND id<>?", (b["login"], b["id"]))
                d.execute("INSERT INTO benutzer(id,login,name,kuerzel,rolle,salz,hash,aktiv,wechseln,angelegt,geaendert,rechte,antrag,pw_stand) VALUES(?,?,?,?,?,NULL,NULL,?,?,?,?,?,?,?) "
                          "ON CONFLICT(id) DO UPDATE SET login=excluded.login, name=excluded.name, kuerzel=excluded.kuerzel, rolle=excluded.rolle, salz=NULL, hash=NULL, "
                          "aktiv=excluded.aktiv, wechseln=excluded.wechseln, angelegt=excluded.angelegt, geaendert=excluded.geaendert, rechte=excluded.rechte, antrag=excluded.antrag, "
                          "pw_stand=excluded.pw_stand",
                          (b["id"], b["login"], b["name"], b.get("kuerzel"), b["rolle"], 1 if b.get("aktiv") else 0, 1 if b.get("wechseln") else 0,
                           b.get("angelegt"), b.get("geaendert"), b.get("rechte"), b.get("antrag"), pwv))
                if alt and alt["pw_stand"] != pwv:      # Passwort am Server geändert: altes Schlüsselpaket und Sitzungen verfallen
                    d.execute("DELETE FROM sitzungen WHERE benutzer=?", (b["id"],))
                    d.execute("DELETE FROM tresor WHERE benutzer=?", (b["id"],))
            d.execute("DELETE FROM benutzer WHERE id NOT IN (%s)" % ",".join("?" * len(ids)), ids)
            d.execute("DELETE FROM sitzungen WHERE benutzer<>?", (x.get("gebunden") or "",))
            d.execute("DELETE FROM tresor WHERE benutzer<>?", (x.get("gebunden") or "",))
            if m_hol("hub_mail_lokal") != "1" and T.offen() and "kontomail" in x:
                d.execute("DELETE FROM g_kontomail WHERE benutzer<>?", (x.get("gebunden") or "",))
                km = x.get("kontomail")
                if km and d.execute("SELECT 1 FROM g_kontomail WHERE benutzer=?", (x["gebunden"],)).fetchone():
                    d.execute("UPDATE kontomail SET d=? WHERE benutzer=?", (km["d"], x["gebunden"]))
                elif km:
                    d.execute("INSERT INTO kontomail(benutzer,d,pw) VALUES(?,?,'')", (x["gebunden"], km["d"]))      # Passwort des Mail-Kontos gibt man am Gerät einmal selbst ein
                else:
                    d.execute("DELETE FROM g_kontomail WHERE benutzer=?", (x.get("gebunden") or "",))
            if "mail_allgemein" in x:
                m_setz("hub_mail_allgemein", json.dumps(x.get("mail_allgemein") or {}))
            m_setz("hub_cfg", json.dumps(x.get("cfg") or {}))
            m_setz("hub_gebunden", x.get("gebunden") or "")
            m_setz("hub_name", x.get("geraet") or m_hol("hub_name"))
            m_setz("hub_version", str(x.get("version") or "")[:20])       # so neu darf dieses Gerät werden (geraetupdate.py)
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    zeit_merken(kontakt=True)
    spuren_tilgen()
    cfg_anwenden()
    return x


def lokal_setzen(d, e):
    """Stand des Servers für einen Datensatz übernehmen (in einer Transaktion unter schreib_sperre). Felder mit vorgemerkten eigenen Änderungen
    behalten den Stand des Geräts, bis der Server sie verarbeitet hat. Gibt True zurück, wenn sich am Gerät etwas geändert hat."""
    rid, neu, weg = e["id"], dict(e.get("d") or {}), 1 if e.get("weg") else 0
    row = d.execute("SELECT * FROM daten WHERE id=?", (rid,)).fetchone()
    # Wartet noch eine Änderung mit listenBasis (P2.2), bleibt der Server-Stand, auf dem sie beruht: sonst sähe der Server keine Änderung seit
    # der Basis und übernähme die wartende Liste ganz – ein inzwischen woanders angelegter Eintrag ginge verloren
    wartet_lb = any("listenBasis" in S._json(x["extra"], {}) for x in d.execute("SELECT extra FROM hub_aus WHERE id=? AND extra IS NOT NULL", (rid,)))
    if not wartet_lb:
        d.execute("INSERT INTO hub_basis(id,hv) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET hv=excluded.hv", (rid, int(e.get("v") or 0)))
    anlage = neu.get("anlage") if e["art"] != "anlage" else rid
    if not row:
        seq = S.naechste_seq(d)
        d.execute("INSERT INTO daten(id,art,d,v,fv,weg,anlage,von,zeit) VALUES(?,?,?,?,?,?,?,?,?)",
                  (rid, e["art"], json.dumps(neu, ensure_ascii=False), seq, json.dumps({k: seq for k in neu}), weg, anlage, "Abgleich", S.jetzt()))
        return True
    alt = json.loads(row["d"])
    for a in d.execute("SELECT felder,weg FROM hub_aus WHERE id=?", (rid,)).fetchall():
        for k in json.loads(a["felder"]):
            if k in alt:
                neu[k] = alt[k]
            else:
                neu.pop(k, None)
        weg = row["weg"]
    if neu == alt and weg == row["weg"]:
        return False
    seq = S.naechste_seq(d)
    fv = json.loads(row["fv"] or "{}")
    for k in set(neu) | set(alt):
        if neu.get(k) != alt.get(k):
            fv[k] = seq
    anlage = neu.get("anlage") if e["art"] != "anlage" else rid
    d.execute("UPDATE daten SET d=?, v=?, fv=?, weg=?, anlage=?, von=?, zeit=? WHERE id=?", (json.dumps(neu, ensure_ascii=False), seq, json.dumps(fv), weg, anlage, "Abgleich", S.jetzt(), rid))
    return True


STATUS_FELDER = {"rev", "status", "storno", "protokoll", "unterschriften"}


def wiederaufnahmen(rows):
    """Ohne Verbindung wieder aufgenommene und danach beendete Prüfungen (30.12.2026) → {Datensatz: (n der Wiederaufnahme, n des letzten Endes)}.
    Sie gehen als eine Änderung hin: Einzeln scheiterte die Wiederaufnahme an einem inzwischen laufenden Vorgang und mit ihr die fertige Arbeit."""
    beginn, bis, zu = {}, {}, set()
    for r in rows:
        rid = r["id"]
        if r["art"] != "pruefung" or rid in zu:
            continue
        felder = json.loads(r["felder"])
        if rid not in beginn:
            if felder.get("status") == "laufend" and felder.get("abbrueche") and not felder.get("rev"):
                beginn[rid] = r["n"]
            continue
        if r["weg"] or "rev" in felder or "storno" in felder or (r["extra"] if "extra" in r.keys() else None):
            zu.add(rid)      # ab hier wieder einzeln
        elif felder.get("status") in ("abgeschlossen", "abgebrochen"):
            bis[rid] = r["n"]
            if felder["status"] == "abgeschlossen":
                zu.add(rid)
    return {rid: (beginn[rid], n) for rid, n in bis.items()}


def senden():
    """Vorgemerkte Änderungen in ihrer Reihenfolge an den Server geben – je Datensatz und Durchgang eine, damit der Server jede auf dem Stand der
    vorigen prüft (Revisionen, Abschluss). Reine Feldänderungen desselben Datensatzes, die aufeinander folgen, gehen zusammen."""
    d = S.db()
    for runde in range(5000):
        rows = d.execute("SELECT * FROM hub_aus ORDER BY n LIMIT 2000").fetchall()
        if not rows:
            zustand["erste"] = 0.0       # alles gesendet; kommt während des Sendens etwas hinzu, setzt merken() die Zeit neu
            return
        paket, zu, dabei = [], {}, {}       # zu: Datensatz → abgeschlossen für diesen Durchgang; dabei: Datensatz → Index im Paket
        wieder = wiederaufnahmen(rows)
        for r in rows:
            rid, felder = r["id"], json.loads(r["felder"])
            if zu.get(rid):
                continue
            von_n, bis_n = wieder.get(rid, (0, 0))
            if von_n < r["n"] <= bis_n and rid in dabei:      # gehört zur Wiederaufnahme, die schon im Paket steht
                p = paket[dabei[rid]]
                p["felder"].update(felder)
                p["_n"].append(r["n"])
                if r["uid"]:
                    p.setdefault("uids", []).append(r["uid"])
                zu[rid] = r["n"] == bis_n
                continue
            extra = S._json(r["extra"], {}) if "extra" in r.keys() and r["extra"] else {}
            # mit Kennzeichen: allein und in eigenem Durchgang – außer listenBasis (P2.2): aufeinanderfolgende Änderungen gehen zusammen, mit den
            # neuesten Feldern und der Basis der ersten (sonst hätte der Server nach dem ersten Durchgang den neuen Stand als Basis und übernähme
            # die Liste der zweiten ganz – ein woanders angelegter Eintrag ginge verloren)
            heikel = bool(r["weg"]) or bool(STATUS_FELDER & set(felder)) or bool(set(extra) - {"listenBasis"})
            # Abschluss einer Prüfung bzw. eines Einsatzes (ohne eigene Revision) geht mit den vorigen Feldänderungen zusammen (P4.2): sonst lehnte
            # der Server die Ergebnisse ab, wenn ein anderes Gerät inzwischen abgeschlossen hat, und der zweite Abschluss käme danach mit dem neuen
            # Stand als Basis an – er würde nicht als zweiter Abschluss erkannt und landete ganz in den Konflikten
            abschluss = (r["art"] in ("pruefung", "einsatz") and not r["weg"] and felder.get("status") == "abgeschlossen" and not felder.get("rev")
                         and not (STATUS_FELDER - {"status", "unterschriften", "protokoll"}) & set(felder) and set(extra) <= {"zweiterAbschluss"})
            if rid in dabei:
                if heikel and not abschluss:
                    zu[rid] = True
                    continue
                if heikel:
                    zu[rid] = True
                    p = paket[dabei[rid]]
                    p["felder"].update(felder)
                    p.update({k: v for k, v in extra.items() if k in EXTRA})
                    p["_n"].append(r["n"])
                    if r["uid"]:
                        p.setdefault("uids", []).append(r["uid"])
                    continue
                p = paket[dabei[rid]]
                p["felder"].update(felder)
                for k, v in (extra.get("listenBasis") or {}).items():
                    p.setdefault("listenBasis", {}).setdefault(k, v)
                p["_n"].append(r["n"])
                if r["uid"]:
                    p.setdefault("uids", []).append(r["uid"])
                continue
            if len(paket) >= 200:
                break
            b = d.execute("SELECT hv FROM hub_basis WHERE id=?", (rid,)).fetchone()
            # vom Partner übernommener Eintrag (Partnerabgleich): dessen Server-Stand gilt, nicht der dieses Geräts
            basis = r["basis"] if r["basis"] is not None else (b["hv"] if b else 0)
            paket.append({"id": rid, "art": r["art"], "basis": basis, "felder": felder, "weg": bool(r["weg"]), "_n": [r["n"]],
                          **({"uids": [r["uid"]]} if r["uid"] else {}), **{k: v for k, v in extra.items() if k in EXTRA}})
            dabei[rid] = len(paket) - 1
            if heikel and r["n"] != von_n:
                zu[rid] = True
        # eingeschränkter Umfang des Geräts auch beim Senden nennen: der Server nimmt dann keine Klärungsfälle an (Abschluss 1.6.0)
        x = anfrage("POST", "/api/sync" + ("?umfang=zugewiesen" if m_hol("hub_umfang") in ("zugewiesen", "nichts") else ""),
                    {"aenderungen": [{k: v for k, v in p.items() if k != "_n"} for p in paket],
                     "stand": {"kennung": m_hol("hub_kennung"), "seit": int(m_zahl("hub_seit"))}}, timeout=120)      # der Server erkennt daran eine zurückgespielte Datenbank
        nach = []
        with S.schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                erg = {e["id"]: e for e in x.get("ergebnisse") or []}
                abg = {f.get("id"): f for f in x.get("fehler") or []}
                for p in paket:
                    d.execute("DELETE FROM hub_aus WHERE n IN (%s)" % ",".join("?" * len(p["_n"])), p["_n"])
                    if p["id"] in erg:
                        lokal_setzen(d, dict(erg[p["id"]], art=p["art"]))
                        if erg[p["id"]].get("revision_zusammen"):
                            # K1.3: Der Server hat den zweiten Abschluss zusammengeführt und führt die Konflikte „zweiter Abschluss“ selbst –
                            # die am Gerät beim eigenen Zusammenführen abgelegten sind damit erledigt (sonst stünden sie doppelt)
                            d.execute("UPDATE konflikte SET erledigt=1 WHERE datensatz=? AND von=? AND erledigt=0", (p["id"], getattr(S, "ZUSAMMEN_VON", "zweiter Abschluss")))
                    elif p["id"] in abg:
                        nach.append(p["id"])
                        if abg[p["id"]].get("code") == 409 and set(p["felder"]) in ({"protokoll", "protokoll_neu"}, {"protokoll_neu"}) and p["felder"]["protokoll_neu"] is None:   # 5.0: auch ohne HTML
                            continue     # M7: Protokoll nach zweitem Abschluss schon anderswo neu erzeugt – kein „Nicht übernommen“; Stand des Servers holen
                        S.verlauf("Abgleich", "Vom Server nicht übernommen", "%s: %s" % (p["art"], abg[p["id"]].get("fehler") or "")[:300])
                        m_setz("hub_abgelehnt", int(m_zahl("hub_abgelehnt")) + 1)
                        m_setz("hub_hinweis", "Nicht übernommen (%s): %s Die Fassung dieses Geräts liegt am Server "
                                              "(Einstellungen › Geräte & Abgleich › Konflikte)." % (p["art"], abg[p["id"]].get("fehler") or ""))
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        for rid in nach:           # abgelehnt (Rechte, Regeln): Stand des Servers zurückholen
            s = anfrage("GET", "/api/daten/" + quote(rid))
            with S.schreib_sperre:
                d.execute("BEGIN IMMEDIATE")
                try:
                    if not s.get("fehlt"):      # gibt es ihn am Server nicht, bleibt der Datensatz nur auf diesem Gerät (nichts geht verloren)
                        lokal_setzen(d, s)
                    d.execute("COMMIT")
                except Exception:
                    d.execute("ROLLBACK")
                    raise


def holen_bt(anlage=None):
    """Über Bluetooth: von selbst nur Stammdaten (Kunden, Objekte, Anlagen, Vorgaben) und die Daten der Anlagen, die am Gerät angefordert
    wurden. anlage = alles zu dieser einen Anlage jetzt holen. Der Stand des Netzwerk-Abgleichs bleibt davon unberührt – er holt später alles nach."""
    d = S.db()
    seit = 0 if anlage else int(max(m_zahl("hub_seit_bt"), m_zahl("hub_seit")))
    for i in range(5000):
        q = dict({"seit": seit, "kennung": m_hol("hub_kennung"), "nur": "keine" if anlage else "stamm", "voll": anlage or ",".join(bt_geladen())}, **umfang_q())
        x = anfrage("GET", "/api/sync?" + urlencode(q), timeout=180)
        if not anlage and seit > 0 and not x.get("mehr") and int(x.get("bis") or 0) < seit:      # Server liegt hinter dem Stand des Geräts
            seit = 0
            continue
        with S.schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                for e in x.get("eintraege") or []:
                    lokal_setzen(d, e)
                seit = int(x.get("bis") or seit)
                if not anlage:
                    m_setz("hub_seit_bt", seit)
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        if not x.get("mehr"):
            break


def anlage_laden(aid):
    """Am Gerät angefordert: alle Daten einer Anlage holen (über Bluetooth; im Netzwerk kommt ohnehin alles)."""
    if not S.ID_OK.match(str(aid or "")):
        raise Fehler(400, "Ungültige Kennung.")
    if not sync_sperre.acquire(timeout=300):
        raise Fehler(503, "Der Abgleich läuft noch. Bitte gleich noch einmal versuchen.")
    try:
        w = ziel(frisch=True)[0]
        if m_hol("hub_umfang") == "zugewiesen" and aid not in plus_liste():
            m_setz("hub_plus", json.dumps((plus_liste() + [aid])[-200:]))
        if w == "bt":
            holen_bt(aid)
            if aid not in bt_geladen():
                m_setz("hub_bt_geladen", json.dumps((bt_geladen() + [aid])[-500:]))
            dateien_abgleichen(bt=True)
        else:
            holen(m_hol("hub_umfang") == "zugewiesen")
            dateien_abgleichen()
    except Netz as e:
        raise Fehler(503, str(e))
    except HostFehler as e:
        raise Fehler(502, e.text)
    finally:
        sync_sperre.release()
    return status()


def holen(voll=False):
    """Änderungen des Servers holen (im gewählten Umfang). voll bzw. geänderte Freigaben: alles neu und Entferntes vom Gerät nehmen."""
    d = S.db()
    if m_hol("hub_umfang") == "nichts":
        return
    voll = bool(voll) or m_hol("hub_voll") == "1"      # begonnen, aber abgebrochen: noch einmal ganz, sonst bliebe Entferntes auf dem Gerät
    seit = 0 if voll else int(m_zahl("hub_seit"))
    bereinigen, erhalten = voll, set()
    if voll:
        m_setz("hub_voll", "1")
    for i in range(5000):
        q = dict({"seit": seit, "kennung": m_hol("hub_kennung")}, **umfang_q())
        x = anfrage("GET", "/api/sync?" + urlencode(q), timeout=120)
        sig, alt = x.get("sicht") or "", m_hol("hub_sicht")
        if x.get("kennung") and x["kennung"] != m_hol("hub_kennung"):     # Server aus einer Sicherung anderer Herkunft: Stände passen nicht mehr
            m_setz("hub_voll", "1")
            m_setz("hub_kennung", x["kennung"])
            d.execute("UPDATE hub_basis SET hv=0")
            seit, bereinigen = 0, True
            continue
        if sig and alt and sig != alt and seit > 0:
            m_setz("hub_voll", "1")
            m_setz("hub_sicht", sig)
            seit, bereinigen = 0, True
            continue
        if seit > 0 and not x.get("mehr") and int(x.get("bis") or 0) < seit:      # Server liegt hinter dem Stand des Geräts (Sicherung zurückgespielt)
            m_setz("hub_voll", "1")
            d.execute("UPDATE hub_basis SET hv=0")
            seit, bereinigen = 0, True
            continue
        if sig != alt:
            m_setz("hub_sicht", sig)
        with S.schreib_sperre:
            d.execute("BEGIN IMMEDIATE")
            try:
                for e in x.get("eintraege") or []:
                    erhalten.add(e["id"])
                    lokal_setzen(d, e)
                seit = int(x.get("bis") or seit)
                m_setz("hub_seit", seit)
                d.execute("COMMIT")
            except Exception:
                d.execute("ROLLBACK")
                raise
        if not x.get("mehr"):
            break
    if bereinigen:
        with S.schreib_sperre:
            weg = [r["id"] for r in d.execute("SELECT id FROM hub_basis WHERE id NOT IN (SELECT id FROM hub_aus)").fetchall() if r["id"] not in erhalten]
            for i in range(0, len(weg), 500):
                teil = weg[i:i + 500]
                d.execute("DELETE FROM daten WHERE id IN (%s)" % ",".join("?" * len(teil)), teil)
                d.execute("DELETE FROM hub_basis WHERE id IN (%s)" % ",".join("?" * len(teil)), teil)
            if weg:
                m_setz("hub_runde", int(m_zahl("hub_runde")) + 1)     # die Oberfläche lädt daraufhin neu und entfernt, was fehlt
        m_setz("hub_voll", "")
    m_setz("hub_seit_bt", int(m_zahl("hub_seit")))


def datei_fp(r):
    meta = r["meta"]
    return hashlib.sha1(json.dumps([r["kat"] or "", S._json(meta, {}) if isinstance(meta, str) else (meta or {}), 1 if r["weg"] else 0], sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def datei_laden(fid):
    inhalt = anfrage("GET", "/api/dateien/%s?download=1" % quote(fid), timeout=300)
    if not isinstance(inhalt, (bytes, bytearray)):
        raise HostFehler(502, "Unerwartete Antwort beim Laden einer Datei.")
    S.datei_schreiben(S.datei_pfad(fid), bytes(inhalt))
    datei_genutzt(fid)


# ---------------------------------------------------------------- Speicher auf diesem Gerät (30.12.2026, Regeln in geraetespeicher.py)
def datei_genutzt(fid):
    """Geladen oder geöffnet: die Frist bis zum Entfernen vom Gerät beginnt neu (höchstens einmal je Stunde schreiben)."""
    d, t = S.db(), time.time()
    r = d.execute("SELECT genutzt,entfernt FROM lokal_datei WHERE id=?", (fid,)).fetchone()
    if not r or r["entfernt"] or t - r["genutzt"] > 3600:
        d.execute("INSERT INTO lokal_datei(id,genutzt,entfernt) VALUES(?,?,0) ON CONFLICT(id) DO UPDATE SET genutzt=excluded.genutzt, entfernt=0", (fid, t))


def speicher_regel():
    d = S.db()
    e = d.execute("SELECT d FROM daten WHERE id='geraetespeicher' AND art='einstellung' AND weg=0").fetchone()
    return GS.regel(bool(S.cfg.get("app")), S._json(m_hol("speicher_regel"), {}), (S._json(e["d"], {}) if e else {}).get("b_" + m_hol("hub_gebunden")), S.vorgaben_server(d))


def dateien_host():
    x = anfrage("GET", "/api/hub/dateien?" + urlencode(umfang_q()), timeout=120)
    return {f["id"]: f for f in x.get("liste") or []}


def speicher_kandidaten(host, laufend_behalten):
    """Dateien, die auf dem Gerät liegen und sicher am Server sind → [(id, genutzt, Bytes)]."""
    d = S.db()
    fp = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM hub_datei")}
    d.execute("INSERT OR IGNORE INTO lokal_datei(id,genutzt) SELECT id,? FROM %s" % roh("dateien"), (time.time(),))      # Bestand: Frist beginnt jetzt
    genutzt = {r["id"]: r["genutzt"] for r in d.execute("SELECT id,genutzt FROM lokal_datei")}
    satz = anlagen = None
    L = []
    for r in d.execute("SELECT * FROM dateien WHERE weg=0").fetchall():
        p = S.datei_pfad(r["id"])
        if not GS.entfernbar(r, host.get(r["id"]), fp.get(r["id"])) or not os.path.exists(p):
            continue
        if laufend_behalten:
            if satz is None:      # laufende Aufträge samt ihren Anlagen: Pläne und Unterlagen vor Ort bleiben
                satz = {x["id"]: dict(S._json(x["d"], {}), id=x["id"], art_=x["art"]) for x in d.execute("SELECT id,art,d FROM daten WHERE weg=0 AND art IN ('auftrag','einsatz','pruefung','dokument','mangel','plan','lieferschein')")}
                fertig, ph = S.auftrag_fertig_regel(d), {}
                for x in satz.values():
                    if x["art_"] in ("einsatz", "pruefung"):
                        ph.setdefault(x.get("auftrag"), []).append(x)
                laeuft = lambda x: S.LOE.stand(S.LOE.ort_von(x, satz.get), fertig, lambda i: ph.get(i, [])) == "laufend"
                anlagen = set().union(*[S.auftrag_anlagen(x) for x in satz.values() if x["art_"] == "auftrag" and laeuft({"bezug": "auftrag:" + x["id"]})] or [set()])
            if r["anlage"] in anlagen or laeuft(dict(r)):
                continue
        L.append((r["id"], genutzt.get(r["id"]) or time.time(), os.path.getsize(p)))
    return L


def speicher_aufraeumen(host, tage, laufend_behalten):
    """Kopien auf diesem Gerät entfernen, die seit „tage“ Tagen weder geladen noch geöffnet wurden. Am Server ändert sich nichts. → (Zahl, Bytes)"""
    d, n, b = S.db(), 0, 0
    for fid, genutzt, groesse in speicher_kandidaten(host, laufend_behalten):
        if not GS.abgelaufen(genutzt, time.time(), tage):
            continue
        d.execute("UPDATE lokal_datei SET entfernt=1 WHERE id=?", (fid,))      # erst vermerken, dann entfernen: sonst lüde der nächste Abgleich sie nach
        try:
            os.remove(S.datei_pfad(fid))
        except OSError:
            d.execute("UPDATE lokal_datei SET entfernt=0 WHERE id=?", (fid,))
            continue
        n, b = n + 1, b + groesse
    return n, b


def speicher_takt(host):
    """Nach dem Dateiabgleich, höchstens einmal je Stunde."""
    r = speicher_regel()
    if host is None or time.time() - m_zahl("speicher_zuletzt") < 3600:
        return
    m_setz("speicher_zuletzt", time.time())
    if r["tage"]:
        n, b = speicher_aufraeumen(host, r["tage"], r["laufend"])
        if n:
            S.log.info("Speicher auf diesem Gerät: %d Dateien entfernt (%d KB)", n, b // 1024)


def speicher_stand():
    n = b = 0
    for w, _, dateien in os.walk(os.path.join(S.pfad(S.cfg["daten"]), "dateien")):
        for f in dateien:
            n, b = n + 1, b + os.path.getsize(os.path.join(w, f))
    return {"belegt": b, "dateien": n, "entfernt": S.db().execute("SELECT COUNT(*) FROM lokal_datei WHERE entfernt=1").fetchone()[0], "app": bool(S.cfg.get("app")),
            "regel": speicher_regel(), "vorgabe": GS.regel(bool(S.cfg.get("app")), None, None, S.vorgaben_server(S.db())), "tage": GS.TAGE}


def speicher_api(x):
    """/api/geraet/speicher: Stand, Regel für dieses Gerät, Vorschau, jetzt aufräumen."""
    was = x.get("was")
    if was == "regel":
        if x.get("zurueck"):
            m_setz("speicher_regel", "")
        elif GS.tage_ok(x.get("tage")):
            m_setz("speicher_regel", json.dumps({"tage": x["tage"], "laufend": x.get("laufend") is not False}))
        else:
            raise Fehler(400, "Ungültige Frist.")
        m_setz("speicher_zuletzt", 0)
    elif was in ("vorschau", "aufraeumen"):
        if not gekoppelt():
            raise Fehler(409, "Ohne Server gibt es die Dateien nur auf diesem Gerät. Es wird nichts entfernt.")
        if not sync_sperre.acquire(timeout=60):
            raise Fehler(503, "Der Abgleich läuft noch. Bitte gleich noch einmal versuchen.")
        try:
            if ziel(frisch=True)[0] == "bt":
                raise Fehler(503, "Aufräumen geht nur mit einer Netzwerkverbindung zum Server.")
            host, laufend = dateien_host(), speicher_regel()["laufend"]
            if was == "vorschau":
                K_, t = speicher_kandidaten(host, laufend), time.time()
                return dict(speicher_stand(), stufen=[{"tage": n, "n": len(L), "bytes": sum(k[2] for k in L)} for n in (0, 7, 14, 30, 90) for L in [[k for k in K_ if GS.abgelaufen(k[1], t, n)]]])
            if x.get("tage") not in (0, 7, 14, 30, 90):
                raise Fehler(400, "Ungültige Frist.")
            n, b = speicher_aufraeumen(host, x["tage"], laufend)
            return dict(speicher_stand(), entfernt_jetzt=n, bytes=b)
        except Netz:
            raise Fehler(503, "Der Server ist nicht erreichbar. Es wurde nichts entfernt.")
        except HostFehler as e:
            raise Fehler(502, e.text)
        finally:
            sync_sperre.release()
    return speicher_stand()


def datei_nachladen(fid):
    """Datei, deren Inhalt (noch) nicht auf dem Gerät liegt, bei Bedarf vom Server holen. → "", wenn sie jetzt da ist, sonst der Grund für den Hinweis
    der Oberfläche (ladehinweis.js): offline, bluetooth, unterwegs, fehlt, fehler.
    Über Bluetooth nur kleine Dateien – Bilder und PDFs darüber kommen erst mit dem Netzwerk."""
    if not gekoppelt():
        return "fehlt"
    try:
        if ziel()[0] == "bt":
            r = S.db().execute("SELECT groesse FROM g_dateien WHERE id=?", (fid,)).fetchone()
            if not r or int(r["groesse"] or 0) > BT_DATEI_MAX:
                return "bluetooth"
        datei_laden(fid)
        return ""
    except Netz:
        return "offline"
    except HostFehler as e:
        return (e.extra.get("grund") or "fehler") if e.code == 404 else "fehler"      # ohne Grund: älterer Server oder keine Berechtigung


def dateien_abgleichen(bt=False):
    """Dateien (Fotos, Dokumente, Pläne) in beide Richtungen: neue des Geräts hochladen, die des Servers laden, Angaben und Löschungen abgleichen.
    bt = über Bluetooth: nur Dateien bis BT_DATEI_MAX und nur zu den angeforderten Anlagen; alles Größere wartet auf das Netzwerk."""
    d = S.db()
    setz = lambda fid, fp: d.execute("INSERT INTO hub_datei(id,fp) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET fp=excluded.fp", (fid, fp))
    stand = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM hub_datei")}
    mobil = not bt and gemessen()
    warten = dateien_warten(bt, mobil)          # Fotos nur im WLAN (abgleichtakt.py): diese bleiben vorgemerkt
    zustand["wlan_wartet"] = len(warten)
    for r in d.execute("SELECT * FROM dateien").fetchall():        # 1. neu am Gerät
        if r["id"] in stand or r["id"] in warten:
            continue
        p = S.datei_pfad(r["id"])
        if r["weg"] or not os.path.exists(p):
            setz(r["id"], "lokal")
            continue
        if bt and int(r["groesse"] or 0) > BT_DATEI_MAX:
            continue                   # bleibt vorgemerkt, bis das Netzwerk erreichbar ist
        inhalt = S.datei_lesen(p)
        q = {"id": r["id"], "anlage": r["anlage"] or "", "name": r["name"], "kat": r["kat"] or "", "bezug": r["bezug"] or "", "meta": r["meta"] or "{}"}
        try:
            anfrage("POST", "/api/dateien?" + urlencode(q), roh=inhalt, timeout=600)
            setz(r["id"], datei_fp(r))
        except HostFehler as e:
            if e.code not in (400, 403, 413, 422):
                raise
            setz(r["id"], "abgelehnt")
            S.verlauf("Abgleich", "Datei vom Server nicht übernommen", "%s: %s" % (r["name"], e.text))
            m_setz("hub_abgelehnt", int(m_zahl("hub_abgelehnt")) + 1)
            m_setz("hub_hinweis", "Datei „%s“ nicht übernommen: %s %s" % (r["name"], e.text, "Sie liegt am Server (Einstellungen › Geräte & Abgleich › Konflikte)."
                                                                             if e.extra.get("aufgehoben") else "Sie bleibt auf diesem Gerät."))
    if m_hol("hub_umfang") == "nichts" or (bt and not bt_geladen()):
        return
    x = anfrage("GET", "/api/hub/dateien?" + urlencode(dict(umfang_q(), **({"anlagen": ",".join(bt_geladen())} if bt else {}))), timeout=120)
    host = {f["id"]: f for f in x.get("liste") or []}
    stand = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM hub_datei")}
    grenze = int(m_zahl("hub_gross_mb")) * 1048576
    entfernt = {r["id"] for r in d.execute("SELECT id FROM lokal_datei WHERE entfernt=1")}       # vom Gerät entfernt: lädt erst wieder das Öffnen
    for fid, f in host.items():                                     # 2. Stand des Servers
        if not S.ID_OK.match(fid):
            continue
        r = d.execute("SELECT * FROM dateien WHERE id=?", (fid,)).fetchone()
        hf = datei_fp(f)
        if not r:
            d.execute("INSERT INTO dateien(id,anlage,name,endung,kat,bezug,groesse,sha,von,zeit,weg,weg_am,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      tuple(f.get(k) for k in ("id", "anlage", "name", "endung", "kat", "bezug", "groesse", "sha", "von", "zeit")) + (1 if f.get("weg") else 0, f.get("weg_am"), f.get("meta")))
            setz(fid, hf)
        else:
            lf, sf = datei_fp(r), stand.get(fid)
            if lf != hf and (hf != sf or lf == sf):        # am Server geändert (bei beidseitiger Änderung gilt der Server)
                d.execute("UPDATE dateien SET kat=?, anlage=?, bezug=?, meta=?, weg=?, weg_am=? WHERE id=?",
                          (f.get("kat"), f.get("anlage"), f.get("bezug"), f.get("meta"), 1 if f.get("weg") else 0, f.get("weg_am"), fid))
            elif lf != hf:                                   # am Gerät geändert
                try:
                    if r["weg"] and not f.get("weg"):
                        anfrage("DELETE", "/api/dateien/" + quote(fid))
                    elif f.get("weg") and not r["weg"]:         # am Gerät aus dem Papierkorb geholt
                        anfrage("PUT", "/api/dateien/" + quote(fid), {"weg": False})
                    elif not r["weg"]:
                        am = S._json(r["meta"], {})
                        anfrage("PUT", "/api/dateien/" + quote(fid), dict({k: am[k] for k in ("titel", "rev", "datum", "notiz", "planart", "gueltig", "ausgewertet", "ziel", "ganzerAuftrag") if k in am}, kat=r["kat"],
                                                                              **({"anlage": r["anlage"] or "", "bezug": r["bezug"] or ""} if am.get("zugeordnet") else {})))
                    hf = lf
                except HostFehler as e:
                    if e.code not in (400, 403, 404):
                        raise
                    d.execute("UPDATE dateien SET kat=?, anlage=?, bezug=?, meta=?, weg=?, weg_am=? WHERE id=?",
                              (f.get("kat"), f.get("anlage"), f.get("bezug"), f.get("meta"), 1 if f.get("weg") else 0, f.get("weg_am"), fid))
            setz(fid, hf)
        if bt:
            grenze = BT_DATEI_MAX
        if not f.get("weg") and fid not in entfernt and not os.path.exists(S.datei_pfad(fid)) and (not grenze or int(f.get("groesse") or 0) <= grenze) \
                and not (mobil and dateiregel() != "sofort"):     # über mobile Daten keine Dateien laden – das holt der nächste Abgleich im WLAN nach
            try:
                datei_laden(fid)
            except HostFehler as e:
                if e.code != 404:
                    raise
    for fid, fp in ({} if bt else stand).items():                   # 3. am Server nicht mehr vorhanden bzw. nicht mehr im Umfang (über Bluetooth ist die Liste unvollständig)
        if fid not in host and fp not in ("lokal", "abgelehnt", "partner"):      # partner: lädt der Partner hoch
            d.execute("DELETE FROM dateien WHERE id=?", (fid,))
            d.execute("DELETE FROM hub_datei WHERE id=?", (fid,))
            d.execute("DELETE FROM lokal_datei WHERE id=?", (fid,))
            try:
                os.remove(S.datei_pfad(fid))
            except OSError:
                pass
    return None if bt else host


def nebenbei():
    """Versandnachweise der am Gerät gesendeten Mails und geänderte Mail-Einstellungen an den Server geben."""
    d = S.db()
    ab = int(m_zahl("hub_versand"))
    rows = d.execute("SELECT * FROM mailversand WHERE id>? ORDER BY id LIMIT 500", (ab,)).fetchall()
    if rows:
        anfrage("POST", "/api/hub/versand", {"liste": [dict(r) for r in rows]})
        m_setz("hub_versand", rows[-1]["id"])
    if m_hol("hub_mail_lokal") == "1":
        km = d.execute("SELECT d FROM kontomail WHERE benutzer=?", (m_hol("hub_gebunden"),)).fetchone()
        anfrage("POST", "/api/hub/kontomail", {"d": km["d"]} if km else {"d": None})
        m_setz("hub_mail_lokal", "")


# ---------------------------------------------------------------- Abgleich im Hintergrund (Android-App, 30.12.2026)
# Entwurf: docs/superpowers/specs/2026-12-30-hintergrundabgleich-design.md. Solange die App geöffnet, aber nicht zu sehen ist (andere App vorn, Bildschirm
# gesperrt), stößt sie hintergrund_lauf() etwa alle 15 Minuten an. Gespeichert wird dafür nichts: Der Schlüssel der Daten steht wie immer nur im
# Arbeitsspeicher und nur, solange jemand angemeldet ist.
def hg_an():
    return m_hol("hub_hintergrund") != "aus"


def hg_status():
    x = S._json(m_hol("hub_hg"), {})
    return {"moeglich": HINTERGRUND["moeglich"], "an": hg_an(), "gut": x.get("gut") or "", "zeit": x.get("zeit") or "", "grund": x.get("grund") or ""}


def hg_abmelden():
    """Alle Sitzungen beenden und den Schlüssel aus dem Arbeitsspeicher nehmen (App geschlossen, Zeit ohne Eingabe um)."""
    with schluessel_sperre:
        S.db().execute("DELETE FROM sitzungen")
        T.schluessel = None
        zustand["abmelden_um"] = 0.0


def hg_frist():
    """Automatisches Abmelden: Es gilt auch, während Android die Oberfläche anhält."""
    with schluessel_sperre:
        if zustand["abmelden_um"] and time.time() > zustand["abmelden_um"]:
            hg_abmelden()


def anmeldung_beginnt():
    """Die Zeit einer früheren Anmeldung gilt für die neue nicht mehr."""
    with schluessel_sperre:
        hg_frist()
        zustand["abmelden_um"] = 0.0


def anmeldung_fertig():
    """Wurde die App während der Anmeldung geschlossen, bleibt sie zu."""
    if zustand["app_zu"]:
        hg_abmelden()
        raise Fehler(409, "Die App wurde geschlossen.")


def app_offen():
    zustand["app_zu"] = False


def app_zu():
    """Die App wurde geschlossen: kein Abgleich mehr, Daten verschließen."""
    zustand["app_zu"] = True
    hg_stopp.set()
    hg_abmelden()


def hintergrund_stopp():
    """Zeichen von Android: vor der nächsten Anfrage aufhören."""
    hg_stopp.set()


def hintergrund_lauf():
    """Ein Abgleich im Hintergrund. → "aus" (abgeschaltet, nicht gekoppelt oder App geschlossen: die App streicht die Aufgabe), "aktuell", "ok", "netz",
    "zu" (niemand angemeldet: nur Konten und Sperren abgefragt), "zeit" (abgebrochen, Rest beim nächsten Mal), "fehler"."""
    hg_frist()
    if zustand["app_zu"] or not gekoppelt() or not hg_an():
        return "aus"
    if T.offen() and zustand["netz"] and not zustand["laeuft"] and time.time() - zustand["versuch"] < 120 and not m_hol("hub_fehler") and not offen_daten():
        erg = "aktuell"                  # der gewöhnliche Takt läuft noch und hat gerade abgeglichen
    else:
        hg_stopp.clear()
        lauf.hg, lauf.ende, lauf.abbruch = True, time.time() + HINTERGRUND_MAX, True
        try:
            sync()
        finally:
            lauf.hg = False
        if zustand["app_zu"] or not gekoppelt():
            return "aus"
        erg = "zeit" if lauf.abbruch else "netz" if not zustand["netz"] else "fehler" if m_hol("hub_fehler") else "ok" if T.offen() else "zu"
    t, gut = S.jetzt(), erg in ("ok", "aktuell")
    m_setz("hub_hg", json.dumps({"zeit": t, "gut": t if gut else hg_status()["gut"], "grund": "" if gut else erg}))
    return erg


def sync(voll=False):
    """Ein Abgleich mit dem Server über den gerade erreichbaren Weg. Über das Netzwerk alles; über Bluetooth Stammdaten, die eigenen Änderungen
    und angeforderte Anlagen. Sind die Daten verschlossen (niemand angemeldet), werden nur Konten und Sperren abgefragt."""
    if not gekoppelt():
        return status()
    hg = getattr(lauf, "hg", False)
    if not sync_sperre.acquire(timeout=120 if hg else 600):
        return status()
    zustand.update(laeuft=True, versuch=time.time(), dateien=False)
    lauf.abbruch = False
    try:
        frist_pruefen()
        bt = ziel(frisch=True)[0] == "bt"
        if hg and bt:
            raise Netz("Bluetooth nutzt der Abgleich im Hintergrund nicht.")
        st = stamm_holen()
        zustand["netz"] = True
        if not bt:
            auf_https(st.get("https"))
        if st.get("umbinden"):
            umbinden_abgeben(st["umbinden"].get("an") or "?", bt)
            st = stamm_holen()
        if T.offen():
            kennwort_tauschen()
            schluessel_hinterlegen()
            senden()
            if bt:
                holen_bt()
            else:
                holen(voll)
            if voll:
                S.db().execute("DELETE FROM lokal_datei WHERE entfernt=1")
            speicher_takt(dateien_abgleichen(bt=bt))
            nebenbei()
            m_setz("hub_zuletzt", S.jetzt())
        zeit_merken(kontakt=True)
        m_setz("hub_fehler", "")
    except Netz as e:
        zustand["netz"] = False
        if isinstance(e, NetzZertifikat):
            m_setz("hub_fehler", str(e))
    except HostFehler as e:
        zustand["netz"] = True
        if e.code == 410:                     # Fernlöschung durch den Administrator
            S.log.warning("Fernlöschung: Daten dieses Geräts werden entfernt")
            daten_leeren(alles=True)
        elif e.extra.get("kopplung") in ("gesperrt", "ohne-konto"):      # am Server gesperrt (Administrator oder eigenes Konto): Daten verschließen
            sperren_lokal(e.text)
        else:
            m_setz("hub_fehler", e.text)
            S.log.warning("Abgleich mit dem Server: %s %s", e.code, e.text)
    except T.TresorZu:
        pass
    except Abbruch:
        lauf.abbruch = True
    except Exception:
        S.log.exception("Fehler beim Abgleich mit dem Server")
        m_setz("hub_fehler", "Interner Fehler beim Abgleich (siehe server.log auf dem Gerät).")
    finally:
        try:
            # Partnerabgleich (21.12.2026): nach dem Server-Versuch, ob erreichbar oder nicht; server_ok bestimmt die Richtung der Weitergabe
            if not hg:
                P.sitzung(bool(zustand.get("netz")) and not m_hol("hub_fehler"))
        except Exception:
            S.log.exception("Fehler beim Abgleich mit dem Laptop")
        zustand["laeuft"] = False
        sync_sperre.release()
    return status()


def faellig(jetzt, alt, takt, p_offen=0):
    """Abgleich jetzt? alt = Sekunden seit dem letzten Versuch; p_offen = Änderungen, die der Laptop (Partnerabgleich) noch nicht hat."""
    if alt >= (12 if zustand["netz"] else 6) * takt:                 # regelmäßig: Neues vom Server holen
        return True
    if p_offen and alt >= 1.5 * takt:                                 # Partnerabgleich App → Laptop geht auch ohne Server
        return True
    if not zustand["netz"]:                                           # Server nicht erreichbar: nur der seltenere Versuch oben
        return False
    if m_hol("hub_fehler"):                                           # letzter Versuch mit Fehler: nicht bei jeder Änderung erneut
        return alt >= 1.5 * takt and offen() > 0
    if offen_daten():
        return AT.daten_faellig(jetzt, zustand.get("erste"), zustand.get("letzte"), takt)
    neu = neue_dateien()
    return bool(neu) and alt >= 1.5 * takt and len(neu) > len(dateien_warten())


def auf_https(h):
    """Bietet der Server https an und spricht das Gerät ihn noch über http an: auf https wechseln, Zertifikat über den Fingerabdruck festlegen."""
    adr = m_hol("hub_adresse")
    if not h or not adr.startswith("http://") or not h.get("port") or not re.fullmatch(r"[0-9a-f]{64}", str(h.get("fp") or "")):
        return
    u = urlparse(adr)
    neu = "https://%s:%d" % (u.hostname if ":" not in u.hostname else "[%s]" % u.hostname, int(h["port"]))
    try:
        st = server_pruefen(neu, h["fp"])
    except Fehler:
        return                            # z. B. Port in der Firewall nicht frei: bleibt bei http
    if st.get("kennung") == m_hol("hub_kennung"):
        m_setz("hub_adresse", neu)
        m_setz("hub_fp", h["fp"])
        zustand["weg_zeit"] = 0
        S.verlauf("Abgleich", "Verbindung zum Server jetzt über https", neu)


def umbinden_abgeben(an, bt=False):
    """Am Server ist Umbinden an ein anderes Konto angeordnet: zuerst die offenen Änderungen und neuen Dateien des bisherigen Kontos abgeben
    (unter dessen Namen), dann umbinden lassen; danach leert sich das Gerät (stamm_holen). Sind die Daten verschlossen, wartet es auf dessen Anmeldung."""
    if T.offen():
        senden()
        dateien_abgleichen(bt=bt)
    n = offen()
    if n:
        b = S.db().execute("SELECT name FROM benutzer WHERE id=?", (m_hol("hub_gebunden"),)).fetchone()
        raise HostFehler(409, "Dieses Gerät wird an %s übergeben. Bitte noch einmal als %s anmelden, damit %d nicht gesendete Änderungen übertragen werden – "
                              "oder das Gerät leeren (sie gehen dann verloren)." % (an, b["name"] if b else "bisheriges Konto", n))
    anfrage("POST", "/api/hub/umbunden", {}, timeout=15)


def anstossen(voll=False):
    threading.Thread(target=sync, args=(voll,), daemon=True).start()


def schleife():
    """Hintergrund: abgleichen, sobald Änderungen warten – kurz gesammelt (abgleichtakt.py: 5 s nach der letzten, spätestens 30 s nach der
    ersten Änderung) – bzw. regelmäßig; ohne Verbindung seltener versuchen. Neue Dateien, die auf WLAN warten, lösen keinen Abgleich aus."""
    while True:
        time.sleep(min(2.0, float(S.cfg.get("hub_takt", 10))))
        try:
            hg_frist()
            if zustand["app_zu"] or not gekoppelt() or zustand["laeuft"]:
                continue
            frist_pruefen()
            if T.offen() and time.time() - zustand.get("uhr", 0) > 60:
                zustand["uhr"] = time.time()
                zeit_merken()
            jetzt, takt = time.time(), float(S.cfg.get("hub_takt", 10))
            p_offen = P.offen() if not P.ist_laptop() else 0       # App: Änderungen, die der Laptop noch nicht hat, lösen den Abgleich ebenso aus
            if faellig(jetzt, jetzt - zustand["versuch"], takt, p_offen):
                sync()
        except Exception:
            S.log.exception("Fehler im Abgleich-Takt")


# ================================================================ Gerät: Schnittstellen für die Oberfläche
def geraet_offen(h, m, was):
    """/geraet/… – ohne Anmeldung, nur auf dem Gerät selbst erreichbar: Status und Koppeln."""
    if was == "status" and m == "GET":
        return h.antwort(200, status())
    if was == "koppeln" and m == "POST":
        return h.antwort(200, geraet_koppeln(h.json_body(8192), h.ich(pflicht=False)))
    if was == "anfragen" and m == "POST":      # Kopplungscode anfordern (wartet auf Freigabe)
        if gekoppelt() and not h.ich(pflicht=False):
            raise Fehler(403, "Dieses Gerät ist schon gekoppelt.")
        return h.antwort(200, anfrage_stellen(h.json_body(8192)))
    if was == "anfrage" and m == "GET":        # Stand der Anfrage; nach der Freigabe koppelt das Gerät sich selbst
        return h.antwort(200, anfrage_pruefen(h.ich(pflicht=False)))
    if was == "anfrage" and m == "DELETE":
        m_setz("hub_anfrage", "")
        return h.antwort(200, {"status": "keine"})
    raise Fehler(404, "Unbekannte Anfrage.")


def geraet_api(h, m, t, q, ich):
    """/api/geraet/… – angemeldet am Gerät: abgleichen, Umfang wählen, lokale Datenbank bereinigen, Gerät leeren."""
    a = t[0] if t else ""
    if a == "status" and m == "GET":
        return h.antwort(200, status())
    if a == "update":            # Updates dieses Geräts (geraetupdate.py)
        return h.antwort(200, S.geraet_update(h.json_body(1024) if m == "POST" else None))
    if a == "partner":           # Abgleich App ↔ Laptop (lib/partner.py)
        return P.geraet_api(h, m, t[1:], q, ich)
    if m != "POST":
        raise Fehler(405, "Nicht erlaubt.")
    x = h.json_body(8192)
    if a == "jetzt":
        return h.antwort(200, sync(bool(x.get("voll"))))
    if a == "eilig":           # Oberfläche geht in den Hintergrund (App gewechselt, Bildschirm aus): Gesammeltes jetzt senden statt warten
        if gekoppelt() and offen_daten() and not zustand["laeuft"]:
            anstossen()
        return h.antwort(200, status())
    if a == "dateiregel":      # Fotos und Dateien über mobile Daten: "" (nur WLAN, spätestens nach einem Tag), "wlan", "sofort"
        m_setz("hub_dateiregel", AT.regel_rein(x.get("regel")))
        return h.antwort(200, sync() if gekoppelt() else status())
    if a == "hintergrund" and m == "POST":     # Abgleich im Hintergrund ein- oder ausschalten (Android-App)
        if not HINTERGRUND["moeglich"]:
            raise Fehler(409, "Den Abgleich im Hintergrund gibt es nur in der Android-App.")
        m_setz("hub_hintergrund", "" if x.get("an") else "aus")
        m_setz("hub_hg", "")
        return h.antwort(200, status())
    if a == "abmelden_in" and m == "POST":     # die Oberfläche ist nicht mehr zu sehen: Sekunden bis zum automatischen Abmelden (0 = nie bzw. wieder vorn)
        n = x.get("sek")
        zustand["abmelden_um"] = time.time() + n if isinstance(n, (int, float)) and not isinstance(n, bool) and n > 0 else 0.0
        return h.antwort(200, {"ok": True})
    if a == "speicher":        # Speicher auf diesem Gerät
        return h.antwort(200, speicher_api(x))
    if a == "bio":             # Entsperren per Fingerabdruck oder Gesicht einrichten bzw. ausschalten (Android-App)
        return h.antwort(200, bio_einrichten(ich, str(x.get("passwort") or "")))
    if a == "bio_aus":
        bio_aus()
        return h.antwort(200, {"ok": True})
    if a == "hinweis":         # Hinweis auf nicht übernommene Änderungen gelesen
        m_setz("hub_abgelehnt", 0)
        m_setz("hub_hinweis", "")
        return h.antwort(200, status())
    if a == "laden":           # Daten einer Anlage anfordern (Bluetooth überträgt von selbst nur Stammdaten)
        return h.antwort(200, anlage_laden(x.get("anlage")))
    if a == "weg":             # Weg zum Server: auto (Netzwerk, sonst Bluetooth), netz, bt; dazu Auswahl des PCs für Bluetooth
        if "bt" in x:
            b = bt_rein(x["bt"])
            m_setz("hub_bt", json.dumps(b) if b else "")
            if not b or b != bt_cfg():
                m_setz("hub_bt_schema", "")
        m_setz("hub_weg", x.get("wahl") if x.get("wahl") in ("netz", "bt") else "")
        zustand["weg_zeit"] = 0
        return h.antwort(200, sync())
    if a == "umfang":
        u = x.get("umfang") if x.get("umfang") in ("", "zugewiesen", "nichts") else ""
        m_setz("hub_umfang", u)
        if u != "zugewiesen":
            m_setz("hub_plus", "[]")
        if "gross_mb" in x:
            m_setz("hub_gross_mb", max(0, int(x.get("gross_mb") or 0)))
        return h.antwort(200, sync(True))
    if a == "bereinigen" or a == "leeren":
        st = sync() if gekoppelt() else status()
        if gekoppelt() and not st["netz"] and a == "bereinigen" and x.get("umfang") != "nichts":
            raise Fehler(409, "Bereinigen geht nur mit Verbindung zum Server – sonst wäre das Gerät danach leer.")
        n_offen = st["offen"] + (st.get("partner") or {}).get("offen", 0)       # auch Änderungen, die der Partner (App/Laptop) noch nicht hat
        if n_offen and not x.get("verwerfen") and (gekoppelt() or a == "leeren"):
            raise Fehler(409, "%d Änderungen dieses Geräts sind noch nicht am Server%s angekommen%s. Sie gingen verloren."
                         % (n_offen, " bzw. beim verbundenen Laptop/der App" if (st.get("partner") or {}).get("offen") else "", "" if st["netz"] else " (keine Verbindung)"), {"offen": n_offen})
        if a == "leeren":
            if gekoppelt():
                try:
                    anfrage("POST", "/api/hub/trennen", {}, timeout=10)
                except (Netz, HostFehler):
                    pass
            daten_leeren(alles=True)
            S.verlauf(ich["name"], "Gerät geleert", "")
            return h.antwort(200, {"ok": True})
        if not gekoppelt():
            raise Fehler(409, "Dieses Gerät arbeitet ohne Server – bereinigen ließe nichts übrig. Zum Löschen aller Daten „Gerät leeren“ verwenden.")
        u = x.get("umfang") if x.get("umfang") in ("", "zugewiesen", "nichts") else ""
        vor = st["datensaetze"]
        m_setz("hub_umfang", u)
        if u != "zugewiesen" or not x.get("plus"):
            m_setz("hub_plus", "[]")
        daten_leeren(alles=False, aus=True)
        S.verlauf(ich["name"], "Lokale Datenbank bereinigt", {"": "danach alles laden", "zugewiesen": "danach nur eigene Anlagen", "nichts": "danach nichts laden"}[u])
        st = sync(True)
        return h.antwort(200, dict(st, entfernt=vor))
    if a == "server":          # Adresse des Servers ändern (z. B. Umzug, Name statt IP-Adresse); es muss derselbe Server antworten
        try:
            basis = adresse_rein(x.get("adresse") or x.get("url"))
        except ValueError as e:
            raise Fehler(422, str(e))
        fp = str(x.get("fingerabdruck") or "").lower().replace(":", "") if x.get("vertrauen") else ""
        basis, fp = netz_absichern(basis, fp)
        st = server_pruefen(basis, fp)
        zustand["weg_zeit"] = 0
        if m_hol("hub_kennung") and st.get("kennung") != m_hol("hub_kennung"):
            raise Fehler(409, "Unter dieser Adresse antwortet ein anderer Server. Für einen anderen Server das Gerät leeren und neu koppeln.")
        m_setz("hub_adresse", basis)
        m_setz("hub_fp", fp)
        return h.antwort(200, sync())
    raise Fehler(404, "Unbekannte Anfrage.")


def qr_nachladen(k):
    """Gescannte Kennung, deren Anlage nicht auf dem Gerät liegt: beim Server nachfragen und die Anlage samt ihren Daten holen."""
    if not gekoppelt():
        return None
    try:
        x = anfrage("GET", "/api/qr/" + quote(k), timeout=15)
    except (Netz, HostFehler):
        return None
    aid = x.get("anlage")
    if not aid or not S.ID_OK.match(aid):
        return None
    if m_hol("hub_umfang") == "nichts":
        m_setz("hub_umfang", "zugewiesen")
    try:
        anlage_laden(aid)
    except Fehler:
        return None
    return aid
