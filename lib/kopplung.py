"""BMA Servicebuch – Kopplung von Geräten mit dem Server (nur Python-Standardbibliothek)

Wie im Service Assistant arbeitet ein gekoppeltes Gerät (Android-App, Laptop mit geraet.py) mit einem vollständigen eigenen Servicebuch samt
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
CREATE TABLE IF NOT EXISTS hub_aus(n INTEGER PRIMARY KEY, id TEXT NOT NULL, art TEXT NOT NULL, felder TEXT NOT NULL, weg INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS hub_aus_id ON hub_aus(id);
CREATE TABLE IF NOT EXISTS hub_datei(id TEXT PRIMARY KEY, fp TEXT);
"""
sync_sperre = threading.Lock()
zustand = {"laeuft": False, "versuch": 0.0, "netz": True}
koppel_versuche = {}


class Netz(Exception):
    """Server nicht erreichbar – kein Fehler, das Gerät arbeitet weiter."""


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
    """POST /api/hub/koppeln {code, geraet, name} – ohne Anmeldung; der Einmal-Code ist der Nachweis. Fehlversuche werden gebremst."""
    x = h.json_body(4096)
    ip = h.ip()
    with S.versuche_sperre:
        n, bis = koppel_versuche.get(ip, (0, 0))
        if bis > time.time():
            raise Fehler(429, "Zu viele Fehlversuche. Bitte in einer Minute erneut versuchen.")
    code = re.sub(r"[^A-Z0-9]", "", str(x.get("code") or "").upper())
    gid, name = str(x.get("geraet") or ""), " ".join(str(x.get("name") or "").split())[:60] or "Gerät"
    if not re.fullmatch(r"[a-f0-9]{16,32}", gid):
        raise Fehler(422, "Ungültige Geräteangaben.")
    d = S.db()
    with S.schreib_sperre:
        r = d.execute("SELECT benutzer,bis FROM kopplung WHERE h=?", (th(code),)).fetchone()
        ok = bool(r) and r["bis"] >= time.time()
        if ok:
            d.execute("DELETE FROM kopplung WHERE h=?", (th(code),))      # einmal verwendbar
    if not ok:
        with S.versuche_sperre:
            koppel_versuche[ip] = (0, time.time() + 60) if n + 1 >= 5 else (n + 1, 0)
        time.sleep(1.0)
        raise Fehler(403, "Der Kopplungscode ist ungültig, abgelaufen oder schon benutzt. Bitte beim Administrator einen neuen anfordern.")
    b = d.execute("SELECT * FROM benutzer WHERE id=? AND aktiv=1", (r["benutzer"],)).fetchone()
    if not b:
        raise Fehler(403, "Das Konto zu diesem Code ist gesperrt.")
    token = secrets.token_urlsafe(32)
    d.execute("INSERT OR REPLACE INTO hubgeraete(id,name,benutzer,th,angelegt,zuletzt,gesperrt,loeschen,info) VALUES(?,?,?,?,?,?,0,0,'')",
              (gid, name, b["id"], th(token), S.jetzt(), S.jetzt()))
    S.verlauf(b["name"], "Gerät gekoppelt", name)
    return h.antwort(200, {"token": token, "kennung": S.meta("kennung"), "version": S.VERSION, "benutzer": {"id": b["id"], "login": b["login"], "name": b["name"]}})


def geraet_ich(d, token):
    """Geräte-Kennwort → Identität des gebundenen Kontos (wie eine Sitzung, aber nur für den Abgleich zugelassen)."""
    g = d.execute("SELECT * FROM hubgeraete WHERE th=?", (th(token),)).fetchone()
    if not g:
        raise Fehler(401, "Dieses Gerät ist am Server nicht (mehr) gekoppelt.", {"kopplung": "fehlt"})
    if g["loeschen"]:
        if not (g["info"] or "").startswith("Daten gelöscht"):
            d.execute("UPDATE hubgeraete SET info=? WHERE id=?", ("Daten gelöscht am " + S.jetzt()[:16].replace("T", " "), g["id"]))
            S.verlauf(g["name"] or "Gerät", "Gerät gelöscht (Fernlöschung ausgeführt)", "")
        raise Fehler(410, "Dieses Gerät wurde vom Administrator abgemeldet. Die Daten auf diesem Gerät werden gelöscht.", {"loeschen": True})
    if g["gesperrt"]:
        raise Fehler(403, "Dieses Gerät ist am Server gesperrt.", {"kopplung": "gesperrt"})
    b = d.execute("SELECT * FROM benutzer WHERE id=?", (g["benutzer"] or "",)).fetchone()
    if not b or not b["aktiv"]:
        raise Fehler(403, "Diesem Gerät ist kein aktives Konto zugeordnet. Der Administrator ordnet es unter Einstellungen › Benutzer zu.", {"kopplung": "ohne-konto"})
    if (g["zuletzt"] or "")[:16] != S.jetzt()[:16]:
        d.execute("UPDATE hubgeraete SET zuletzt=? WHERE id=?", (S.jetzt(), g["id"]))
    ich = dict(b)
    ich.update(h="geraet:" + g["id"], hub=g["id"], hub_name=g["name"] or "Gerät", loeschen=0, wechseln=0)
    return ich


def host_hub(h, m, t, q, ich):
    """Schnittstellen nur für gekoppelte Geräte (Anmeldung mit dem Geräte-Kennwort)."""
    d = S.db()
    a = t[0] if t else ""
    if a == "stamm" and m == "GET":
        ben = []
        for r in d.execute("SELECT * FROM benutzer"):
            x = {k: r[k] for k in ("id", "login", "name", "kuerzel", "rolle", "aktiv", "wechseln", "angelegt", "geaendert", "rechte", "antrag")}
            if r["id"] == ich["id"]:
                x.update(salz=r["salz"], hash=r["hash"])      # nur das gebundene Konto kann sich am Gerät anmelden
            ben.append(x)
        km = d.execute("SELECT d FROM kontomail WHERE benutzer=?", (ich["id"],)).fetchone()
        return h.antwort(200, {"benutzer": ben, "gebunden": ich["id"], "geraet": ich["hub_name"], "kennung": S.meta("kennung"), "version": S.VERSION,
                               "cfg": {k: S.cfg.get(k) for k in HUB_CFG}, "kontomail": {"d": km["d"]} if km else None})      # Mail-Einstellungen ohne Passwort: es verlässt den Server nicht
    if a == "dateien" and m == "GET":
        plus = {x for x in (q.get("plus") or [""])[0].split(",") if S.ID_OK.match(x)}
        V = S.sicht(d, ich, {"umfang": "zugewiesen", "plus": plus} if (q.get("umfang") or [""])[0] == "zugewiesen" else None)
        return h.antwort(200, {"liste": [dict(r) for r in d.execute("SELECT * FROM dateien") if V is None or (r["anlage"] or "") in ("", "vorlagen", "wiki") or r["anlage"] in V]})
    if a == "versand" and m == "POST":
        for v in (h.json_body().get("liste") or [])[:500]:
            if isinstance(v, dict):
                d.execute("INSERT INTO mailversand(anlage,zeit,wer,an,betreff,anhaenge,dateien,status) VALUES(?,?,?,?,?,?,?,?)",
                          tuple(str(v.get(k) or "")[:4000] for k in ("anlage", "zeit", "wer", "an", "betreff", "anhaenge", "dateien", "status")))
        return h.antwort(200, {"ok": True})
    if a == "kontomail" and m == "POST":
        x = h.json_body(65536)
        if x.get("d") is None:
            d.execute("DELETE FROM kontomail WHERE benutzer=?", (ich["id"],))
        else:
            d.execute("INSERT INTO kontomail(benutzer,d,pw) VALUES(?,?,'') ON CONFLICT(benutzer) DO UPDATE SET d=excluded.d", (ich["id"], str(x["d"])[:20000]))      # das Passwort bleibt je Gerät bzw. am Server
        return h.antwort(200, {"ok": True})
    if a == "passwort" and m == "POST":      # Passwort am Gerät geändert: der Server führt die Konten
        x = h.json_body(65536)
        alt, neu = str(x.get("alt", "")), str(x.get("neu", ""))
        r = d.execute("SELECT * FROM benutzer WHERE id=?", (ich["id"],)).fetchone()
        if not S.pw_pruefen(r, alt):
            raise Fehler(400, "Das bisherige Passwort stimmt nicht.")
        if len(neu) < 8 or neu == alt or neu.strip().lower() == (r["login"] or "").lower():
            raise Fehler(400, "Das neue Passwort braucht mindestens 8 Zeichen, muss sich vom bisherigen unterscheiden und darf nicht der Anmeldename sein.")
        S.pw_setzen(d, ich["id"], neu, False)
        S.verlauf(ich["name"], "Passwort geändert", ich["hub_name"])
        r = d.execute("SELECT salz,hash FROM benutzer WHERE id=?", (ich["id"],)).fetchone()
        return h.antwort(200, {"salz": r["salz"], "hash": r["hash"]})
    if a == "trennen" and m == "POST":       # das Gerät wurde geleert und hebt seine Kopplung selbst auf
        d.execute("DELETE FROM hubgeraete WHERE id=?", (ich["hub"],))
        S.verlauf(ich["name"], "Gerät entkoppelt (am Gerät geleert)", ich["hub_name"])
        return h.antwort(200, {"ok": True})
    raise Fehler(404, "Unbekannte Anfrage.")


def host_kopplung(h, m, t, q, ich):
    """Verwaltung am Server: Einmal-Code erzeugen (Administrator), gekoppelte Geräte ansehen, zuordnen, sperren, löschen lassen, entfernen."""
    d = S.db()
    admin = S.STUFE[ich["rolle"]] >= 3
    if not t and m == "POST":
        h.darf(ich, 3)
        code, b = code_neu(d, h.json_body(4096).get("benutzer"), ich["name"])
        S.verlauf(ich["name"], "Kopplungscode erzeugt", b["name"])
        return h.antwort(200, {"code": code, "gueltig_min": CODE_MIN, "benutzer": {"id": b["id"], "name": b["name"], "login": b["login"]}})
    if t and t[0] == "geraete":
        if m == "GET" and len(t) == 1:
            rows = d.execute("SELECT g.id,g.name,g.benutzer,g.angelegt,g.zuletzt,g.gesperrt,g.loeschen,g.info,b.name AS benutzer_name FROM hubgeraete g LEFT JOIN benutzer b ON b.id=g.benutzer"
                             + ("" if admin else " WHERE g.benutzer=?") + " ORDER BY g.angelegt", () if admin else (ich["id"],)).fetchall()
            return h.antwort(200, {"liste": [dict(r) for r in rows], "admin": admin})
        h.darf(ich, 3)
        g = d.execute("SELECT * FROM hubgeraete WHERE id=?", (t[1] if len(t) > 1 else "",)).fetchone()
        if not g:
            raise Fehler(404, "Das Gerät gibt es nicht (mehr).")
        if m == "DELETE":
            d.execute("DELETE FROM hubgeraete WHERE id=?", (g["id"],))
            S.verlauf(ich["name"], "Kopplung aufgehoben", g["name"] or "")
            return h.antwort(200, {"ok": True})
        if m == "PUT":
            x = h.json_body(4096)
            if "benutzer" in x:
                b = d.execute("SELECT id,name FROM benutzer WHERE id=? AND aktiv=1", (str(x["benutzer"] or ""),)).fetchone()
                if x["benutzer"] and not b:
                    raise Fehler(422, "Dieses Konto gibt es nicht oder es ist gesperrt.")
                d.execute("UPDATE hubgeraete SET benutzer=? WHERE id=?", (b["id"] if b else "", g["id"]))
                S.verlauf(ich["name"], "Gerät zugeordnet", "%s → %s" % (g["name"] or "Gerät", b["name"] if b else "niemand"))
            if "name" in x:
                d.execute("UPDATE hubgeraete SET name=? WHERE id=?", (" ".join(str(x["name"]).split())[:60] or "Gerät", g["id"]))
            if "gesperrt" in x:
                d.execute("UPDATE hubgeraete SET gesperrt=? WHERE id=?", (1 if x["gesperrt"] else 0, g["id"]))
                S.verlauf(ich["name"], "Gerät gesperrt" if x["gesperrt"] else "Gerät entsperrt", g["name"] or "")
            if "loeschen" in x:          # Fernlöschung: beim nächsten Kontakt löscht das Gerät seine Daten; zurücknehmbar, solange es sich nicht gemeldet hat
                d.execute("UPDATE hubgeraete SET loeschen=?, info=? WHERE id=?", (1 if x["loeschen"] else 0, "Löschung angeordnet am " + S.jetzt()[:16].replace("T", " ") if x["loeschen"] else "", g["id"]))
                S.verlauf(ich["name"], "Fernlöschung angeordnet" if x["loeschen"] else "Fernlöschung zurückgenommen", g["name"] or "")
            return h.antwort(200, {"ok": True})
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
                raise ssl.SSLError("Das Zertifikat des Servers hat sich geändert.")
        return c
    c = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=timeout)
    c.connect()
    return c


def zert_fingerabdruck(basis):
    u = urlparse(basis)
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((u.hostname, u.port or 443), timeout=8) as s:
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


def anfrage(m, p, daten=None, roh=None, timeout=30, basis=None, fp=None, token=None):
    """Anfrage an den gekoppelten Server. Netz = nicht erreichbar, HostFehler = der Server hat abgelehnt."""
    basis = basis or m_hol("hub_adresse")
    fp = m_hol("hub_fp") if fp is None else fp
    tok = m_hol("hub_token") if token is None else token
    kopf, body = {"Accept": "application/json"}, None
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
            inhalt, code, typ = r.read(), r.status, r.getheader("Content-Type", "")
        finally:
            c.close()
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
    d = S.db()
    return d.execute("SELECT COUNT(*) FROM hub_aus").fetchone()[0] + d.execute("SELECT COUNT(*) FROM dateien WHERE id NOT IN (SELECT id FROM hub_datei)").fetchone()[0]


def frist_abgelaufen():
    """Offline-Frist: so viele Tage nach dem letzten Kontakt mit dem Server lässt sich das Gerät ohne Verbindung nutzen (Vorgabe des Servers)."""
    tage = int(S.cfg.get("offline_tage", 14) or 0)
    return gekoppelt() and tage > 0 and time.time() - m_zahl("hub_kontakt", time.time()) > tage * 86400


def status():
    d = S.db()
    b = d.execute("SELECT name,login FROM benutzer WHERE id=?", (m_hol("hub_gebunden"),)).fetchone()
    tage = int(S.cfg.get("offline_tage", 14) or 0)
    return {"geraet": True, "app": bool(S.cfg.get("app")), "version": S.VERSION, "gekoppelt": gekoppelt(), "server": m_hol("hub_adresse"), "fingerabdruck": bool(m_hol("hub_fp")),
            "gebunden": b["name"] if b else "", "login": b["login"] if b else "", "eingerichtet": d.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0] > 0,
            "zuletzt": m_hol("hub_zuletzt"), "kontakt": m_zahl("hub_kontakt"), "offline_tage": tage, "frist": frist_abgelaufen(), "fehler": m_hol("hub_fehler"),
            "offen": offen(), "laeuft": zustand["laeuft"], "netz": zustand["netz"], "umfang": m_hol("hub_umfang"), "plus": len(plus_liste()),
            "datensaetze": d.execute("SELECT COUNT(*) FROM daten WHERE weg=0").fetchone()[0],
            "dateien": d.execute("SELECT COUNT(*) FROM dateien WHERE weg=0").fetchone()[0], "runde": m_hol("hub_runde", "0")}


def merken(d, aend):
    """Eine angenommene Änderung der Oberfläche für den Server vormerken (aus zusammenfuehren, in dessen Transaktion)."""
    if not gekoppelt():
        return    # eigenständiges Gerät: beim späteren Koppeln wird der ganze Bestand vorgemerkt (geraet_koppeln)
    d.execute("INSERT INTO hub_aus(id,art,felder,weg) VALUES(?,?,?,?)",
              (aend["id"], aend["art"], json.dumps(aend.get("felder") or {}, ensure_ascii=False), 1 if aend.get("weg") else 0))


def cfg_anwenden():
    for k, v in S._json(m_hol("hub_cfg"), {}).items():
        if k in HUB_CFG and isinstance(v, (int, float)):
            S.cfg[k] = v


# ================================================================ Gerät: koppeln, leeren
def geraet_koppeln(x, sitzung=None):
    """Einmal-Code beim Server einlösen. x = {qr | adresse, code, name, vertrauen, fingerabdruck}."""
    d = S.db()
    roh, code = str(x.get("qr") or x.get("adresse") or x.get("url") or "").strip(), str(x.get("code") or "")
    mm = re.match(r"^(.*?)/?#k=([A-Za-z0-9\-]+)\s*$", roh)
    if mm:
        roh, code = mm.group(1), code or mm.group(2)
    try:
        basis = adresse_rein(roh)
    except ValueError as e:
        raise Fehler(422, str(e))
    code = re.sub(r"[^A-Z0-9]", "", code.upper())
    if len(code) != 8:
        raise Fehler(422, "Bitte den achtstelligen Kopplungscode eingeben, den der Administrator anzeigt (Einstellungen › Benutzer › „Gerät koppeln“).")
    benutzer = d.execute("SELECT COUNT(*) FROM benutzer").fetchone()[0]
    if (benutzer or gekoppelt()) and not sitzung and basis != m_hol("hub_adresse"):
        # ein benutztes Gerät an einen anderen Server hängen darf nur, wer am Gerät angemeldet ist (sonst könnte man seine Daten umleiten)
        raise Fehler(403, "Dieses Gerät ist schon eingerichtet. Zum Koppeln mit einem anderen Server bitte anmelden (Einstellungen › Dieses Gerät) oder das Gerät dort leeren.")
    if sitzung and not gekoppelt() and S.STUFE[sitzung["rolle"]] < 3:
        raise Fehler(403, "Ein eigenständig eingerichtetes Gerät koppelt nur ein Administrator dieses Geräts.")
    fp = str(x.get("fingerabdruck") or "").lower().replace(":", "") if x.get("vertrauen") else (m_hol("hub_fp") if basis == m_hol("hub_adresse") else "")
    server_pruefen(basis, fp)          # verständliche Fehler: nicht erreichbar, kein Servicebuch, Zertifikat unbekannt
    gid = m_hol("hub_id") or secrets.token_hex(12)
    name = " ".join(str(x.get("name") or "").split())[:60] or socket.gethostname()[:60] or "Gerät"
    try:
        r = anfrage("POST", "/api/hub/koppeln", {"code": code, "geraet": gid, "name": name}, basis=basis, fp=fp, token="")
    except Netz as e:
        raise Fehler(502, str(e))
    except HostFehler as e:
        raise Fehler(e.code if e.code in (403, 422, 429) else 502, e.text)
    if r.get("kennung") == S.meta("kennung"):
        raise Fehler(422, "Das ist dieses Gerät selbst – bitte die Adresse des Servers angeben.")
    if m_hol("hub_kennung") and m_hol("hub_kennung") != r.get("kennung"):
        daten_leeren(alles=True)       # anderer Server: die Daten des bisherigen bleiben nicht auf dem Gerät
    with S.schreib_sperre:
        if not gekoppelt():        # bisher eigenständig genutzt: der vorhandene Bestand geht an den Server (soweit das gebundene Konto es darf)
            for r0 in d.execute("SELECT id,art,d,weg FROM daten ORDER BY v").fetchall():
                d.execute("INSERT INTO hub_aus(id,art,felder,weg) VALUES(?,?,?,?)", (r0["id"], r0["art"], r0["d"], r0["weg"]))
        for k, v in (("hub_id", gid), ("hub_name", name), ("hub_adresse", basis), ("hub_fp", fp), ("hub_token", r["token"]), ("hub_kennung", r.get("kennung") or ""),
                     ("hub_seit", 0), ("hub_sicht", ""), ("hub_kontakt", time.time()), ("hub_gebunden", r["benutzer"]["id"]), ("hub_fehler", ""), ("hub_zuletzt", "")):
            m_setz(k, v)
        d.execute("DELETE FROM sitzungen")
    try:
        stamm_holen()
    except (Netz, HostFehler) as e:
        raise Fehler(502, "Gekoppelt, aber die Konten ließen sich nicht laden: %s" % e)
    anstossen()
    return {"ok": True, "server": basis, "benutzer": r["benutzer"]}


def daten_leeren(alles=False, aus=True):
    """Lokale Datenbank bereinigen. alles = auch Konten, Kopplung, Mail-Einstellungen (Gerät wie neu); aus = auch vorgemerkte Änderungen verwerfen."""
    d = S.db()
    with S.schreib_sperre:
        d.execute("BEGIN IMMEDIATE")
        try:
            for t in ("daten", "dateien", "konflikte", "hub_basis", "hub_datei", "mailversand") + (("hub_aus",) if aus or alles else ()) \
                    + (("benutzer", "sitzungen", "kontomail", "postausgang", "verlauf") if alles else ()):
                d.execute("DELETE FROM %s" % t)
            if alles:
                d.execute("DELETE FROM meta WHERE k LIKE 'hub_%' AND k NOT IN ('hub_id','hub_runde')")
                d.execute("UPDATE meta SET v=? WHERE k='kennung'", (secrets.token_hex(8),))     # die Oberfläche erkennt daran: anderer Bestand
            else:
                m_setz("hub_seit", 0)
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
    """Konten, Rollen, Rechte und Vorgaben des Servers übernehmen. Anmelden kann sich am Gerät nur das gebundene Konto (nur dessen Prüfwert kommt mit)."""
    x = anfrage("GET", "/api/hub/stamm", timeout=timeout)
    d = S.db()
    with S.schreib_sperre:
        d.execute("BEGIN IMMEDIATE")
        try:
            ids = []
            for b in x.get("benutzer") or []:
                ids.append(b["id"])
                alt = d.execute("SELECT hash FROM benutzer WHERE id=?", (b["id"],)).fetchone()
                d.execute("DELETE FROM benutzer WHERE login=? AND id<>?", (b["login"], b["id"]))
                d.execute("INSERT INTO benutzer(id,login,name,kuerzel,rolle,salz,hash,aktiv,wechseln,angelegt,geaendert,rechte,antrag) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) "
                          "ON CONFLICT(id) DO UPDATE SET login=excluded.login, name=excluded.name, kuerzel=excluded.kuerzel, rolle=excluded.rolle, salz=excluded.salz, hash=excluded.hash, "
                          "aktiv=excluded.aktiv, wechseln=excluded.wechseln, angelegt=excluded.angelegt, geaendert=excluded.geaendert, rechte=excluded.rechte, antrag=excluded.antrag",
                          (b["id"], b["login"], b["name"], b.get("kuerzel"), b["rolle"], b.get("salz"), b.get("hash"), 1 if b.get("aktiv") else 0, 1 if b.get("wechseln") else 0,
                           b.get("angelegt"), b.get("geaendert"), b.get("rechte"), b.get("antrag")))
                if alt and alt["hash"] and alt["hash"] != b.get("hash"):
                    d.execute("DELETE FROM sitzungen WHERE benutzer=?", (b["id"],))      # Passwort geändert oder Gerät umgebunden: neu anmelden
            d.execute("DELETE FROM benutzer WHERE id NOT IN (%s)" % ",".join("?" * len(ids)), ids)
            d.execute("DELETE FROM sitzungen WHERE benutzer<>?", (x.get("gebunden") or "",))
            if m_hol("hub_mail_lokal") != "1":
                d.execute("DELETE FROM kontomail WHERE benutzer<>?", (x.get("gebunden") or "",))
                km = x.get("kontomail")
                if km:
                    d.execute("INSERT INTO kontomail(benutzer,d,pw) VALUES(?,?,'') ON CONFLICT(benutzer) DO UPDATE SET d=excluded.d", (x["gebunden"], km["d"]))      # Passwort des Mail-Kontos gibt man am Gerät einmal selbst ein
                else:
                    d.execute("DELETE FROM kontomail WHERE benutzer=?", (x.get("gebunden") or "",))
            m_setz("hub_cfg", json.dumps(x.get("cfg") or {}))
            m_setz("hub_gebunden", x.get("gebunden") or "")
            m_setz("hub_name", x.get("geraet") or m_hol("hub_name"))
            m_setz("hub_kontakt", time.time())
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    cfg_anwenden()
    return x


def lokal_setzen(d, e):
    """Stand des Servers für einen Datensatz übernehmen (in einer Transaktion unter schreib_sperre). Felder mit vorgemerkten eigenen Änderungen
    behalten den Stand des Geräts, bis der Server sie verarbeitet hat. Gibt True zurück, wenn sich am Gerät etwas geändert hat."""
    rid, neu, weg = e["id"], dict(e.get("d") or {}), 1 if e.get("weg") else 0
    row = d.execute("SELECT * FROM daten WHERE id=?", (rid,)).fetchone()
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


def senden():
    """Vorgemerkte Änderungen in ihrer Reihenfolge an den Server geben – je Datensatz und Durchgang eine, damit der Server jede auf dem Stand der
    vorigen prüft (Revisionen, Abschluss). Reine Feldänderungen desselben Datensatzes, die aufeinander folgen, gehen zusammen."""
    d = S.db()
    for runde in range(5000):
        rows = d.execute("SELECT * FROM hub_aus ORDER BY n LIMIT 2000").fetchall()
        if not rows:
            return
        paket, zu, dabei = [], {}, {}       # zu: Datensatz → abgeschlossen für diesen Durchgang; dabei: Datensatz → Index im Paket
        for r in rows:
            rid, felder = r["id"], json.loads(r["felder"])
            if zu.get(rid):
                continue
            heikel = bool(r["weg"]) or bool(STATUS_FELDER & set(felder))
            if rid in dabei:
                if heikel:
                    zu[rid] = True
                    continue
                p = paket[dabei[rid]]
                p["felder"].update(felder)
                p["_n"].append(r["n"])
                continue
            if len(paket) >= 200:
                break
            b = d.execute("SELECT hv FROM hub_basis WHERE id=?", (rid,)).fetchone()
            paket.append({"id": rid, "art": r["art"], "basis": b["hv"] if b else 0, "felder": felder, "weg": bool(r["weg"]), "_n": [r["n"]]})
            dabei[rid] = len(paket) - 1
            if heikel:
                zu[rid] = True
        x = anfrage("POST", "/api/sync", {"aenderungen": [{k: v for k, v in p.items() if k != "_n"} for p in paket]}, timeout=120)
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
                    elif p["id"] in abg:
                        nach.append(p["id"])
                        S.verlauf("Abgleich", "Vom Server nicht übernommen", "%s: %s" % (p["art"], abg[p["id"]].get("fehler") or "")[:300])
                        m_setz("hub_hinweis", "Nicht übernommen (%s): %s" % (p["art"], abg[p["id"]].get("fehler") or ""))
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


def holen(voll=False):
    """Änderungen des Servers holen (im gewählten Umfang). voll bzw. geänderte Freigaben: alles neu und Entferntes vom Gerät nehmen."""
    d = S.db()
    if m_hol("hub_umfang") == "nichts":
        return
    seit = 0 if voll else int(m_zahl("hub_seit"))
    bereinigen, erhalten = bool(voll), set()
    for i in range(5000):
        q = dict({"seit": seit, "kennung": m_hol("hub_kennung")}, **umfang_q())
        x = anfrage("GET", "/api/sync?" + urlencode(q), timeout=120)
        sig, alt = x.get("sicht") or "", m_hol("hub_sicht")
        if x.get("kennung") and x["kennung"] != m_hol("hub_kennung"):     # Server aus einer Sicherung anderer Herkunft: Stände passen nicht mehr
            m_setz("hub_kennung", x["kennung"])
            d.execute("UPDATE hub_basis SET hv=0")
            seit, bereinigen = 0, True
            continue
        if sig and alt and sig != alt and seit > 0:
            m_setz("hub_sicht", sig)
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


def datei_fp(r):
    meta = r["meta"]
    return hashlib.sha1(json.dumps([r["kat"] or "", S._json(meta, {}) if isinstance(meta, str) else (meta or {}), 1 if r["weg"] else 0], sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def datei_laden(fid):
    inhalt = anfrage("GET", "/api/dateien/%s?download=1" % quote(fid), timeout=300)
    if not isinstance(inhalt, (bytes, bytearray)):
        raise HostFehler(502, "Unerwartete Antwort beim Laden einer Datei.")
    ziel = S.datei_pfad(fid)
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    with open(ziel + ".tmp", "wb") as f:
        f.write(inhalt)
    os.replace(ziel + ".tmp", ziel)


def datei_nachladen(fid):
    """Datei, deren Inhalt (noch) nicht auf dem Gerät liegt, bei Bedarf vom Server holen. → True, wenn sie jetzt da ist."""
    if not gekoppelt():
        return False
    try:
        datei_laden(fid)
        return True
    except (Netz, HostFehler):
        return False


def dateien_abgleichen():
    """Dateien (Fotos, Dokumente, Pläne) in beide Richtungen: neue des Geräts hochladen, die des Servers laden, Angaben und Löschungen abgleichen."""
    d = S.db()
    setz = lambda fid, fp: d.execute("INSERT INTO hub_datei(id,fp) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET fp=excluded.fp", (fid, fp))
    stand = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM hub_datei")}
    for r in d.execute("SELECT * FROM dateien").fetchall():        # 1. neu am Gerät
        if r["id"] in stand:
            continue
        p = S.datei_pfad(r["id"])
        if r["weg"] or not os.path.exists(p):
            setz(r["id"], "lokal")
            continue
        with open(p, "rb") as f:
            inhalt = f.read()
        q = {"id": r["id"], "anlage": r["anlage"] or "", "name": r["name"], "kat": r["kat"] or "", "bezug": r["bezug"] or "", "meta": r["meta"] or "{}"}
        try:
            anfrage("POST", "/api/dateien?" + urlencode(q), roh=inhalt, timeout=600)
            setz(r["id"], datei_fp(r))
        except HostFehler as e:
            if e.code not in (400, 403, 413, 422):
                raise
            setz(r["id"], "abgelehnt")
            S.verlauf("Abgleich", "Datei vom Server nicht übernommen", "%s: %s" % (r["name"], e.text))
    if m_hol("hub_umfang") == "nichts":
        return
    x = anfrage("GET", "/api/hub/dateien?" + urlencode(umfang_q()), timeout=120)
    host = {f["id"]: f for f in x.get("liste") or []}
    stand = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM hub_datei")}
    grenze = int(m_zahl("hub_gross_mb")) * 1048576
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
                d.execute("UPDATE dateien SET kat=?, meta=?, weg=?, weg_am=? WHERE id=?", (f.get("kat"), f.get("meta"), 1 if f.get("weg") else 0, f.get("weg_am"), fid))
            elif lf != hf:                                   # am Gerät geändert
                try:
                    if r["weg"] and not f.get("weg"):
                        anfrage("DELETE", "/api/dateien/" + quote(fid))
                    elif not r["weg"]:
                        am = S._json(r["meta"], {})
                        anfrage("PUT", "/api/dateien/" + quote(fid), dict({k: am[k] for k in ("titel", "rev", "datum", "notiz", "planart", "gueltig") if k in am}, kat=r["kat"]))
                    hf = lf
                except HostFehler as e:
                    if e.code not in (400, 403, 404):
                        raise
                    d.execute("UPDATE dateien SET kat=?, meta=?, weg=?, weg_am=? WHERE id=?", (f.get("kat"), f.get("meta"), 1 if f.get("weg") else 0, f.get("weg_am"), fid))
            setz(fid, hf)
        if not f.get("weg") and not os.path.exists(S.datei_pfad(fid)) and (not grenze or int(f.get("groesse") or 0) <= grenze):
            try:
                datei_laden(fid)
            except HostFehler as e:
                if e.code != 404:
                    raise
    for fid, fp in stand.items():                                   # 3. am Server nicht mehr vorhanden bzw. nicht mehr im Umfang
        if fid not in host and fp not in ("lokal", "abgelehnt"):
            d.execute("DELETE FROM dateien WHERE id=?", (fid,))
            d.execute("DELETE FROM hub_datei WHERE id=?", (fid,))
            try:
                os.remove(S.datei_pfad(fid))
            except OSError:
                pass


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


def sync(voll=False):
    """Ein vollständiger Abgleich mit dem Server. Gibt den Status zurück; ohne Verbindung arbeitet das Gerät einfach weiter."""
    if not gekoppelt():
        return status()
    if not sync_sperre.acquire(timeout=600):
        return status()
    zustand.update(laeuft=True, versuch=time.time(), dateien=False)
    try:
        stamm_holen()
        zustand["netz"] = True
        senden()
        holen(voll)
        dateien_abgleichen()
        nebenbei()
        m_setz("hub_zuletzt", S.jetzt())
        m_setz("hub_kontakt", time.time())
        m_setz("hub_fehler", "")
    except Netz:
        zustand["netz"] = False
    except HostFehler as e:
        zustand["netz"] = True
        if e.code == 410:                     # Fernlöschung durch den Administrator
            S.log.warning("Fernlöschung: Daten dieses Geräts werden entfernt")
            daten_leeren(alles=True)
        else:
            m_setz("hub_fehler", e.text)
            S.log.warning("Abgleich mit dem Server: %s %s", e.code, e.text)
    except Exception:
        S.log.exception("Fehler beim Abgleich mit dem Server")
        m_setz("hub_fehler", "Interner Fehler beim Abgleich (siehe server.log auf dem Gerät).")
    finally:
        zustand["laeuft"] = False
        sync_sperre.release()
    return status()


def anstossen(voll=False):
    threading.Thread(target=sync, args=(voll,), daemon=True).start()


def schleife():
    """Hintergrund: abgleichen, sobald Änderungen warten (zügig) bzw. regelmäßig; ohne Verbindung seltener versuchen."""
    while True:
        time.sleep(float(S.cfg.get("hub_takt", 10)))
        try:
            if not gekoppelt() or zustand["laeuft"]:
                continue
            alt, takt = time.time() - zustand["versuch"], float(S.cfg.get("hub_takt", 10))
            if ((offen() or zustand.get("dateien")) and alt >= (1.5 if zustand["netz"] else 6) * takt) or alt >= (12 if zustand["netz"] else 6) * takt:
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
    raise Fehler(404, "Unbekannte Anfrage.")


def geraet_api(h, m, t, q, ich):
    """/api/geraet/… – angemeldet am Gerät: abgleichen, Umfang wählen, lokale Datenbank bereinigen, Gerät leeren."""
    a = t[0] if t else ""
    if a == "status" and m == "GET":
        return h.antwort(200, status())
    if m != "POST":
        raise Fehler(405, "Nicht erlaubt.")
    x = h.json_body(8192)
    if a == "jetzt":
        return h.antwort(200, sync(bool(x.get("voll"))))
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
        if st["offen"] and not x.get("verwerfen") and (gekoppelt() or a == "leeren"):
            raise Fehler(409, "%d Änderungen dieses Geräts sind noch nicht am Server angekommen%s. Sie gingen verloren." % (st["offen"], "" if st["netz"] else " (keine Verbindung)"), {"offen": st["offen"]})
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
        st = server_pruefen(basis, fp)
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
    if m_hol("hub_umfang") == "zugewiesen":
        m_setz("hub_plus", json.dumps((plus_liste() + [aid])[-200:] if aid not in plus_liste() else plus_liste()))
    sync(True)
    return aid
