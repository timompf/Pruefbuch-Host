"""BMA Servicebuch – Abgleich App ↔ Laptop ohne Server (Partner, seit 21.12.2026; nur Python-Standardbibliothek)

Die Android-App und der Laptop (geraet.py) desselben Kontos gleichen per Bluetooth direkt ab, auch wenn keiner den Server erreicht.
Beide übernehmen die Änderungen des anderen in die eigene Datenbank – in beide Richtungen. Wer den Server erreicht, gibt die offenen
Server-Änderungen beider weiter; keine kommt doppelt an. Entwurf: docs/superpowers/specs/2026-12-21-abgleich-app-laptop-design.md

Laptop:  startet eine Bluetooth-Brücke (lib/btbruecke.py, Kanal PARTNER_KANAL) zu seinem eigenen Port und beantwortet /api/partner/… –
         nur Anfragen, die über die Brücke kamen und das Partner-Kennwort tragen. „App verbinden“ erzeugt einen Einmal-Code.
App:     stößt nach jedem Server-Versuch (kopplung.sync) eine Sitzung an: eigenes Tagebuch an den Laptop, Tagebuch des Laptops holen,
         offene Server-Änderungen weitergeben, Dateien.
Tagebuch (partner_aus): jede Änderung aus der eigenen Oberfläche (kopplung.merken), die der Partner noch nicht hat. Was vom Partner kommt,
         landet weder hier noch in hub_aus (kein Echo, keine doppelte Lieferung an den Server).
"""
import hashlib
import http.client
import json
import os
import re
import secrets
import time

import kopplung as K
import partner_regeln as R
import tresor as T

S = None                # Modul server.py (setzt es beim Start)
Fehler = None           # server.Fehler (setzt es beim Start)

PARTNER_KANAL = 23                          # RFCOMM-Kanal der Partner-Brücke am Laptop (die Brücke des Servers nutzt 22)
PARTNER_DATEI_MAX = 2 * 1024 * 1024         # Dateien über den Partner bis zu dieser Größe; größere warten auf den Server
CODE_MIN = 15
EMPFANGEN_TAGE = 30
SCHEMA = """
CREATE TABLE IF NOT EXISTS partner(id TEXT PRIMARY KEY, name TEXT, th TEXT NOT NULL, angelegt TEXT, zuletzt TEXT);
CREATE TABLE IF NOT EXISTS partner_code(h TEXT PRIMARY KEY, bis REAL NOT NULL);
CREATE TABLE IF NOT EXISTS partner_aus(n INTEGER PRIMARY KEY, uid TEXT NOT NULL, id TEXT NOT NULL, art TEXT NOT NULL, felder TEXT NOT NULL,
  weg INTEGER NOT NULL DEFAULT 0, zeit TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS partner_aus_id ON partner_aus(id);
CREATE TABLE IF NOT EXISTS partner_empfangen(uid TEXT PRIMARY KEY, zeit REAL NOT NULL);
CREATE TABLE IF NOT EXISTS partner_datei(id TEXT PRIMARY KEY, fp TEXT);
"""
META = ("partner_cfg", "partner_token", "partner_name", "partner_zuletzt", "partner_fehler", "partner_bt_an")
UID_OK = re.compile(r"^[A-Za-z0-9_-]{8,64}$")


class Netz(Exception):
    """Laptop nicht erreichbar"""


class PartnerFehler(Exception):
    def __init__(self, code, text):
        Exception.__init__(self, text)
        self.code, self.text = code, text


def m_hol(k, std=""):
    return K.m_hol(k, std)


def m_setz(k, v):
    K.m_setz(k, v)


def uid():
    return secrets.token_urlsafe(12)


# ================================================================ Zustand
def ist_laptop():
    """Laptop = Gerät, das selbst keinen Laptop als Partner eingetragen hat (die Rolle ergibt sich aus dem Verbinden: der Code entsteht am
    Laptop, eingegeben wird er in der App)."""
    return not m_hol("partner_token")


def verbunden():
    """App: Kennwort zum Laptop gespeichert; Laptop: eine App verbunden."""
    if m_hol("partner_token"):
        return True
    try:
        return bool(S.db().execute("SELECT 1 FROM partner").fetchone())
    except Exception:
        return False


def offen():
    try:
        return S.db().execute("SELECT COUNT(*) FROM partner_aus").fetchone()[0]
    except Exception:
        return 0


def status():
    d = S.db()
    if m_hol("partner_token"):
        c = cfg()
        return {"verbunden": True, "rolle": "app", "name": m_hol("partner_name") or c.get("name") or "Laptop", "bt": c, "zuletzt": m_hol("partner_zuletzt"),
                "fehler": m_hol("partner_fehler"), "offen": offen()}
    r = d.execute("SELECT name, zuletzt FROM partner").fetchone()
    import btbruecke
    return {"verbunden": bool(r), "rolle": "laptop" if ist_laptop() else "app", "name": r["name"] if r else "", "zuletzt": r["zuletzt"] if r else "",
            "offen": offen() if r else 0, "bt_an": m_hol("partner_bt_an") == "1", "kanal": PARTNER_KANAL,
            "bruecke": {k: btbruecke.ZUSTAND.get(k) for k in ("laeuft", "fehler", "verbindungen", "zuletzt", "sicherheit")}, "moeglich": btbruecke.verfuegbar()[0]}


def cfg():
    return S._json(m_hol("partner_cfg"), {})


def leeren(d):
    """Gerät leeren: Partner-Kopplung, Tagebuch und Zustände entfernen (in der Transaktion von kopplung.daten_leeren)."""
    for t in ("partner", "partner_code", "partner_empfangen", "partner_datei"):
        d.execute("DELETE FROM %s" % t)
    d.execute("DELETE FROM %s" % K.roh("partner_aus"))
    d.execute("DELETE FROM meta WHERE k LIKE 'partner_%'")


# ================================================================ Laptop: Bluetooth-Brücke, Code, Kopplung annehmen
def bruecke_starten():
    """Laptop: Brücke starten, wenn eingeschaltet (bzw. im Test über TCP). → (ok, Text)"""
    import btbruecke
    test = os.environ.get("SB_PARTNER_BRUECKE_TEST")
    if test:
        btbruecke.start_tcp(int(test), int(S.cfg["port"]))
        return True, "Test über TCP"
    if m_hol("partner_bt_an") != "1":
        return False, "aus"
    return btbruecke.start(int(S.cfg["port"]), PARTNER_KANAL)


def code_neu():
    if not ist_laptop():
        raise Fehler(409, "Dieses Gerät ist selbst mit einem Laptop verbunden. Den Code erzeugt der Laptop; in der App wird er eingegeben.")
    if not K.gekoppelt():
        raise Fehler(409, "Dieses Gerät ist nicht mit dem Server gekoppelt. Laptop und App müssen am selben Server und Konto hängen.")
    code = "".join(secrets.choice(K.ALPHABET) for _ in range(8))
    d = S.db()
    d.execute("DELETE FROM partner_code WHERE bis<?", (time.time(),))
    d.execute("INSERT INTO partner_code(h,bis) VALUES(?,?)", (K.th(code), time.time() + CODE_MIN * 60))
    return code


def koppeln_annehmen(x):
    """Laptop, über die Brücke: Code prüfen, gleiches Konto und gleichen Server verlangen, Partner-Kennwort ausgeben."""
    if not ist_laptop():
        raise Fehler(409, "Dieses Gerät nimmt keine Verbindung an.")
    k = "partner-code"
    K.bremse(k)
    code = re.sub(r"[^A-Z0-9]", "", str(x.get("code") or "").upper())
    d = S.db()
    with S.schreib_sperre:
        r = d.execute("SELECT h FROM partner_code WHERE h=? AND bis>=?", (K.th(code), time.time())).fetchone() if code else None
        if not r:
            K.bremse_fehler(k)
            raise Fehler(409, "Der Code ist ungültig oder abgelaufen. Bitte am Laptop einen neuen Code erzeugen.")
        if str(x.get("kennung") or "") != m_hol("hub_kennung"):
            raise Fehler(409, "Laptop und App gehören zu verschiedenen Servern. Beide müssen mit demselben Server gekoppelt sein.")
        if str(x.get("gebunden") or "") != m_hol("hub_gebunden"):
            raise Fehler(409, "Laptop und App gehören zu verschiedenen Konten. Beide müssen an dasselbe Konto gebunden sein.")
        d.execute("DELETE FROM partner_code WHERE h=?", (r["h"],))
        tok = secrets.token_urlsafe(32)
        d.execute("DELETE FROM partner")       # je Gerät höchstens ein Partner
        d.execute("DELETE FROM %s" % K.roh("partner_aus"))
        d.execute("INSERT INTO partner(id,name,th,angelegt) VALUES(?,?,?,?)", (uid(), " ".join(str(x.get("name") or "App").split())[:60], K.th(tok), S.jetzt()))
    K.bremse_ok(k)
    S.verlauf("Partner", "App verbunden", str(x.get("name") or "App")[:60])
    return {"token": tok, "name": m_hol("hub_name") or "Laptop"}


def trennen_laptop():
    S.db().execute("DELETE FROM partner")
    S.db().execute("DELETE FROM %s" % K.roh("partner_aus"))


# ================================================================ App: Weg zum Laptop, Anfragen
def basis():
    """Adresse des Laptops: BtTunnel öffnet einen Port auf dem Handy und reicht ihn per Bluetooth (Kanal PARTNER_KANAL) weiter.
    Tests ersetzen den Funkweg durch SB_PARTNER_TEST."""
    test = os.environ.get("SB_PARTNER_TEST")
    if test:
        return test
    c = cfg()
    if not c.get("adresse"):
        raise Netz("Für dieses Gerät ist kein Laptop eingerichtet.")
    try:
        from java import jclass
    except ImportError:
        raise Netz("Bluetooth gibt es nur in der Android-App.")
    try:
        port = int(jclass("de.servicebuch.BtTunnel").start(str(c["adresse"]), int(c.get("kanal") or PARTNER_KANAL)))
    except Exception as e:
        raise Netz("Keine Bluetooth-Verbindung zum Laptop (%s)." % e)
    if port <= 0:
        raise Netz("Bluetooth ist ausgeschaltet oder die Berechtigung fehlt.")
    return "http://127.0.0.1:%d" % port


def token():
    v = m_hol("partner_token")
    return T.dec_text(v, "meta.partner_token") if v else ""


def anfrage(m, p, daten=None, roh=None, timeout=60, tok=None):
    """Anfrage an den Laptop. Netz = nicht erreichbar, PartnerFehler = abgelehnt (z. B. 423 niemand angemeldet)."""
    kopf, body = {"Accept": "application/json", "Accept-Encoding": "gzip"}, None
    t = token() if tok is None else tok
    if t:
        kopf["Authorization"] = "Partner " + t
    if roh is not None:
        body, kopf["Content-Type"] = roh, "application/octet-stream"
    elif daten is not None:
        body, kopf["Content-Type"] = json.dumps(daten, ensure_ascii=False).encode("utf-8"), "application/json"
    try:
        c = K.verbinden(basis(), "", timeout=timeout)
        try:
            c.request(m, p, body=body, headers=kopf)
            r = c.getresponse()
            inhalt, code, typ = K.entpacken(r.read(), r.getheader("Content-Encoding", "")), r.status, r.getheader("Content-Type", "")
        finally:
            c.close()
    except (OSError, http.client.HTTPException) as e:
        raise Netz("Der Laptop ist nicht erreichbar (%s)." % e.__class__.__name__)
    x = inhalt
    if "json" in typ:
        try:
            x = json.loads(inhalt.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            x = {}
    if code >= 400:
        raise PartnerFehler(code, (x.get("fehler") if isinstance(x, dict) else "") or "Fehler %d" % code)
    return x


def koppeln(x):
    """App: Laptop wählen (Bluetooth), Code eingeben → verbinden."""
    if S.db().execute("SELECT 1 FROM partner").fetchone():
        raise Fehler(409, "Mit diesem Gerät ist schon eine App verbunden – es ist selbst der Laptop. Erst dort trennen.")
    if not K.gekoppelt():
        raise Fehler(409, "Dieses Gerät ist nicht mit dem Server gekoppelt. Laptop und App müssen am selben Server und Konto hängen.")
    bt = K.bt_rein(x.get("bt"))
    if not bt:
        raise Fehler(422, "Bitte den Laptop aus der Liste der gekoppelten Bluetooth-Geräte wählen.")
    bt["kanal"] = PARTNER_KANAL
    alt = m_hol("partner_cfg")
    m_setz("partner_cfg", json.dumps(bt))
    try:
        r = anfrage("POST", "/api/partner/koppeln", {"code": x.get("code"), "kennung": m_hol("hub_kennung"), "gebunden": m_hol("hub_gebunden"),
                                                      "name": m_hol("hub_name") or "App"}, timeout=30, tok="")
    except Netz as e:
        m_setz("partner_cfg", alt)
        raise Fehler(502, str(e) + " Ist am Laptop „Bluetooth für die App“ eingeschaltet?")
    except PartnerFehler as e:
        m_setz("partner_cfg", alt)
        raise Fehler(e.code if e.code in (409, 422, 423, 429) else 502, e.text)
    with S.schreib_sperre:
        d = S.db()
        d.execute("DELETE FROM %s" % K.roh("partner_aus"))
        d.execute("DELETE FROM partner_datei")
        m_setz("partner_token", T.enc_text(r["token"], "meta.partner_token"))
        m_setz("partner_name", str(r.get("name") or bt.get("name") or "Laptop")[:60])
        m_setz("partner_fehler", "")
    S.verlauf("Partner", "Mit Laptop verbunden", m_hol("partner_name"))
    return status()


def trennen_app():
    with S.schreib_sperre:
        d = S.db()
        d.execute("DELETE FROM %s" % K.roh("partner_aus"))
        d.execute("DELETE FROM partner_datei")
        for k in META:
            if k != "partner_bt_an":
                m_setz(k, "")


# ================================================================ Schnittstellen
def ich_partner(h):
    """Laptop: Partner-Kennwort prüfen → Zeile der verbundenen App (sonst 401)."""
    a = h.headers.get("Authorization", "")
    if not a.startswith("Partner "):
        raise Fehler(401, "Partner-Kennwort fehlt.")
    r = S.db().execute("SELECT * FROM partner WHERE th=?", (K.th(a[8:].strip()),)).fetchone()
    if not r:
        raise Fehler(401, "Diese App ist nicht (mehr) mit dem Laptop verbunden. Bitte neu verbinden.")
    return r


def api(h, m, t, q):
    """/api/partner/… am Laptop – nur über die Bluetooth-Brücke (h.bt)."""
    if not getattr(h, "bt", False):
        raise Fehler(403, "Nur über Bluetooth von der verbundenen App.")
    a = t[0] if t else ""
    if a == "koppeln" and m == "POST":
        return h.antwort(200, koppeln_annehmen(h.json_body(8192)))
    p = ich_partner(h)
    if not T.offen():
        raise Fehler(423, "Am Laptop ist niemand angemeldet.")
    S.db().execute("UPDATE partner SET zuletzt=? WHERE id=?", (S.jetzt(), p["id"]))
    return laptop_api(h, m, t, q, p)


def laptop_api(h, m, t, q, p):
    a = t[0] if t else ""
    if a == "aenderungen" and m == "POST":           # App → Laptop: Tagebuch der App einarbeiten
        liste = h.json_body().get("liste") or []
        if not isinstance(liste, list) or len(liste) > 2000:
            raise Fehler(400, "Ungültige Daten.")
        return h.antwort(200, {"quittiert": einarbeiten_liste(liste, p["name"] or "App")})
    if a == "aenderungen" and m == "GET":            # Laptop → App: eigenes Tagebuch
        return h.antwort(200, tagebuch(500))
    if a == "quittung" and m == "POST":              # die App hat diese Einträge übernommen
        quittieren(h.json_body().get("uids") or [])
        return h.antwort(200, {"ok": True})
    return laptop_api_weiter(h, m, t, q, p)


def laptop_api_weiter(h, m, t, q, p):
    a = t[0] if t else ""
    if a == "weitergabe" and m == "GET" and len(t) == 1:          # die App erreicht den Server: offene Server-Einträge des Laptops abholen
        return h.antwort(200, {"liste": abgeben(1000)})
    if a == "weitergabe" and m == "POST" and t[1:] == ["quittung"]:
        test = os.environ.get("SB_PARTNER_TEST_QUITTUNG_WEG")       # Tests: Quittung geht einmal verloren
        if test and os.path.exists(test):
            os.remove(test)
            raise Fehler(500, "Quittung verloren (Test).")
        abgegeben(h.json_body().get("uids") or [])
        return h.antwort(200, {"ok": True})
    if a == "weitergabe" and m == "POST" and len(t) == 1:         # die App erreicht den Server nicht: der Laptop übernimmt ihre Einträge
        liste = h.json_body().get("liste") or []
        if not isinstance(liste, list) or len(liste) > 2000:
            raise Fehler(400, "Ungültige Daten.")
        return h.antwort(200, {"quittiert": uebernehmen(liste)})
    return laptop_api_dateien(h, m, t, q, p)


DATEI_SPALTEN = ("id", "anlage", "name", "endung", "kat", "bezug", "groesse", "sha", "von", "zeit", "weg", "weg_am", "meta")


def datei_zeile(f):
    """Angaben einer Datei des Partners prüfen und für dateien(...) aufbereiten (None = ungültig)."""
    if not (isinstance(f, dict) and isinstance(f.get("id"), str) and S.ID_OK.match(f["id"]) and isinstance(f.get("name"), str) and f["name"]):
        return None
    z = {k: f.get(k) for k in DATEI_SPALTEN}
    for k in ("anlage", "name", "endung", "kat", "bezug", "sha", "von", "zeit", "weg_am"):
        z[k] = str(z[k])[:200] if z[k] is not None else None
    z["meta"] = z["meta"] if isinstance(z["meta"], str) and len(z["meta"]) <= 20000 else "{}"
    z["weg"] = 1 if z["weg"] else 0
    z["groesse"] = int(z["groesse"] or 0) if str(z["groesse"] or 0).isdigit() else 0
    return z


def datei_eintragen(d, z, inhalt):
    """Datei des Partners ablegen (vorhandene bleibt unverändert). → True, wenn neu."""
    if d.execute("SELECT 1 FROM dateien WHERE id=?", (z["id"],)).fetchone():
        return False
    S.datei_schreiben(S.datei_pfad(z["id"]), inhalt)
    z = dict(z, groesse=len(inhalt), sha=hashlib.sha256(inhalt).hexdigest())
    d.execute("INSERT INTO dateien(%s) VALUES(%s)" % (",".join(DATEI_SPALTEN), ",".join("?" * len(DATEI_SPALTEN))), tuple(z[k] for k in DATEI_SPALTEN))
    return True


def zuordnen(d, fid, f):
    """Anlage und Schritt eines umgehängten Anhangs übernehmen (30.12.2026); ein älterer Partner schickt sie nicht mit"""
    if isinstance(f.get("anlage"), str) and isinstance(f.get("bezug"), str) and (S._json(f.get("meta"), {}) or {}).get("zugeordnet"):
        d.execute("UPDATE dateien SET anlage=?, bezug=? WHERE id=?", (f["anlage"][:64], f["bezug"][:120], fid))


def hub_datei_partner(d, fid):
    """Diese Datei lädt der Partner auf den Server – hier nicht hochladen (kopplung.dateien_abgleichen überspringt fp 'partner')."""
    d.execute("INSERT INTO hub_datei(id,fp) VALUES(?,'partner') ON CONFLICT(id) DO NOTHING", (fid,))


def laptop_api_dateien(h, m, t, q, p):
    """Dateien zwischen App und Laptop (bis PARTNER_DATEI_MAX). offen = der Laptop hat sie noch nicht auf den Server geladen."""
    a = t[0] if t else ""
    if a != "dateien":
        raise Fehler(404, "Unbekannte Anfrage.")
    d = S.db()
    if m == "GET" and len(t) == 1:
        hub = {r["id"] for r in d.execute("SELECT id FROM hub_datei")}
        return h.antwort(200, {"liste": [dict({k: r[k] for k in DATEI_SPALTEN}, da=os.path.exists(S.datei_pfad(r["id"])), offen=r["id"] not in hub)
                                         for r in d.execute("SELECT * FROM dateien").fetchall()]})
    fid = t[1] if len(t) > 1 else ""
    if fid and not S.ID_OK.match(fid):
        raise Fehler(400, "Ungültige Datei.")
    if m == "GET" and len(t) == 2:
        pf = S.datei_pfad(fid)
        if not os.path.exists(pf):
            raise Fehler(404, "Datei nicht vorhanden.")
        return h.antwort(200, S.datei_lesen(pf), "application/octet-stream")
    if m == "POST" and len(t) == 1:                     # Datei der App ablegen; pflicht=1: der Laptop lädt sie auf den Server
        z = datei_zeile(S._json(q.get("info", [""])[0], {}))
        if not z:
            raise Fehler(400, "Ungültige Daten.")
        inhalt = h.body(PARTNER_DATEI_MAX)
        with S.schreib_sperre:
            if datei_eintragen(d, z, inhalt) and q.get("pflicht", ["0"])[0] != "1":
                hub_datei_partner(d, z["id"])
        K.zustand["dateien"] = True                      # beim nächsten Server-Abgleich hochladen bzw. Angaben weitergeben
        return h.antwort(200, {"ok": True})
    if m == "PUT" and len(t) == 2:                      # Angaben bzw. Löschen aus der App
        x = h.json_body(65536)
        meta = x.get("meta")
        with S.schreib_sperre:
            d.execute("UPDATE dateien SET kat=?, meta=?, weg=?, weg_am=? WHERE id=?",
                      (str(x.get("kat") or "")[:60], meta if isinstance(meta, str) and len(meta) <= 20000 else "{}", 1 if x.get("weg") else 0,
                       str(x.get("weg_am") or "")[:40] or None, fid))
            zuordnen(d, fid, x)
        K.zustand["dateien"] = True
        return h.antwort(200, {"ok": True})
    if m == "POST" and t[2:] == ["abgegeben"]:          # die App lädt sie hoch
        with S.schreib_sperre:
            hub_datei_partner(d, fid)
        return h.antwort(200, {"ok": True})
    raise Fehler(404, "Unbekannte Anfrage.")


# ================================================================ Weitergabe offener Server-Einträge (hub_aus)
def abgeben(n=1000):
    """Eigene offene Server-Einträge mit Kennung und Server-Stand (basis) – zum Weitergeben an den Partner."""
    d = S.db()
    with S.schreib_sperre:
        for r in d.execute("SELECT n FROM hub_aus WHERE uid IS NULL OR uid=''").fetchall():      # Einträge von vor dem Partnerabgleich
            d.execute("UPDATE hub_aus SET uid=? WHERE n=?", (uid(), r["n"]))
    aus = []
    for r in d.execute("SELECT * FROM hub_aus ORDER BY n LIMIT ?", (n,)).fetchall():
        b = d.execute("SELECT hv FROM hub_basis WHERE id=?", (r["id"],)).fetchone()
        aus.append({"uid": r["uid"], "id": r["id"], "art": r["art"], "felder": json.loads(r["felder"]), "weg": bool(r["weg"]),
                    "extra": S._json(r["extra"], {}) if r["extra"] else {}, "basis": r["basis"] if r["basis"] is not None else (b["hv"] if b else 0)})
    return aus


def abgegeben(uids):
    uids = [u for u in uids if isinstance(u, str) and UID_OK.match(u)]
    with S.schreib_sperre:
        d = S.db()
        for i in range(0, len(uids), 500):
            teil = uids[i:i + 500]
            d.execute("DELETE FROM hub_aus WHERE uid IN (%s)" % ",".join("?" * len(teil)), teil)


def uebernehmen(liste):
    """Server-Einträge des Partners in die eigene hub_aus übernehmen (je uid einmal). Nur Felder, deren Wert dem eigenen Stand entspricht – sonst
    hat dieses Gerät neuer entschieden; leere Einträge ohne Löschen entfallen. → quittierte uids"""
    quitt = []
    with S.schreib_sperre:
        d = S.db()
        d.execute("BEGIN IMMEDIATE")
        try:
            for e in liste:
                if not (isinstance(e, dict) and isinstance(e.get("uid"), str) and UID_OK.match(e["uid"])):
                    continue
                quitt.append(e["uid"])
                if not (isinstance(e.get("id"), str) and S.ID_OK.match(e["id"]) and e.get("art") in S.ARTEN and isinstance(e.get("felder"), dict)
                        and isinstance(e.get("basis"), int) and not isinstance(e.get("basis"), bool)):
                    continue
                if d.execute("SELECT 1 FROM partner_empfangen WHERE uid=?", (e["uid"],)).fetchone() \
                        or d.execute("SELECT 1 FROM hub_aus WHERE uid=?", (e["uid"],)).fetchone():
                    continue
                d.execute("INSERT INTO partner_empfangen(uid,zeit) VALUES(?,?)", (e["uid"], time.time()))
                row = d.execute("SELECT d, weg FROM daten WHERE id=?", (e["id"],)).fetchone()
                aktuell = json.loads(row["d"]) if row else {}
                f = R.felder_angleichen(e["felder"], aktuell)
                if not f and not e.get("weg") and not (e.get("extra") or {}).get("wiederherstellen"):
                    continue
                if e.get("weg") and row and not row["weg"]:
                    continue          # hier wiederhergestellt bzw. später geändert: das Löschen geht nicht weiter
                ex = {k: v for k, v in (e.get("extra") or {}).items() if k in K.EXTRA}
                d.execute("INSERT INTO hub_aus(id,art,felder,weg,extra,uid,basis) VALUES(?,?,?,?,?,?,?)",
                          (e["id"], e["art"], json.dumps(f, ensure_ascii=False), 1 if e.get("weg") else 0, json.dumps(ex, ensure_ascii=False) if ex else None,
                           e["uid"], int(e["basis"])))
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    return quitt


# ================================================================ Tagebuch: geben, quittieren, einarbeiten
def tagebuch(n=500):
    """Eigene, dem Partner noch nicht gegebene Änderungen (älteste zuerst)."""
    rows = S.db().execute("SELECT * FROM partner_aus ORDER BY n LIMIT ?", (n + 1,)).fetchall()
    return {"liste": [{"uid": r["uid"], "id": r["id"], "art": r["art"], "felder": json.loads(r["felder"]), "weg": bool(r["weg"]), "zeit": r["zeit"]}
                      for r in rows[:n]], "mehr": len(rows) > n}


def quittieren(uids):
    uids = [u for u in uids if isinstance(u, str) and UID_OK.match(u)]
    with S.schreib_sperre:
        d = S.db()
        for i in range(0, len(uids), 500):
            teil = uids[i:i + 500]
            d.execute("DELETE FROM partner_aus WHERE uid IN (%s)" % ",".join("?" * len(teil)), teil)


def eintrag_ok(e):
    return (isinstance(e, dict) and isinstance(e.get("uid"), str) and UID_OK.match(e["uid"]) and isinstance(e.get("id"), str) and S.ID_OK.match(e["id"])
            and e.get("art") in S.ARTEN and isinstance(e.get("felder") or {}, dict) and all(S.FELD_OK.match(k) for k in (e.get("felder") or {}))
            and isinstance(e.get("zeit"), str) and len(e["zeit"]) <= 40)


def einarbeiten_liste(liste, name):
    """Einträge des Partners in einer Transaktion einarbeiten → quittierte uids (auch bereits bekannte und unbrauchbare: sie kämen sonst immer wieder)."""
    quitt = []
    with S.schreib_sperre:
        d = S.db()
        d.execute("BEGIN IMMEDIATE")
        try:
            for e in liste:
                if isinstance(e, dict) and isinstance(e.get("uid"), str) and UID_OK.match(e["uid"]):
                    if eintrag_ok(e):
                        einarbeiten(d, e, name)
                    else:
                        S.log.warning("Partner: unbrauchbarer Eintrag übergangen (%s)", e.get("uid"))
                    quitt.append(e["uid"])
            d.execute("DELETE FROM partner_empfangen WHERE zeit<?", (time.time() - EMPFANGEN_TAGE * 86400,))
            d.execute("COMMIT")
        except Exception:
            d.execute("ROLLBACK")
            raise
    return quitt


def einarbeiten(d, e, name):
    """Einen Eintrag des Partners je Feld übernehmen (in der Transaktion). Kein hub_aus- und kein partner_aus-Eintrag; unterlegene Werte als
    Konflikt. → True, wenn sich etwas geändert hat."""
    if d.execute("SELECT 1 FROM partner_empfangen WHERE uid=?", (e["uid"],)).fetchone():
        return False
    d.execute("INSERT INTO partner_empfangen(uid,zeit) VALUES(?,?)", (e["uid"], time.time()))
    rid, art, fzeit = e["id"], e["art"], e["zeit"]
    row = d.execute("SELECT * FROM daten WHERE id=?", (rid,)).fetchone()
    if row and row["art"] != art:
        return False
    aktuell = json.loads(row["d"]) if row else {}
    eigen = {}                                            # Feld → Zeit der eigenen, noch nicht ausgetauschten Änderung
    eigen_weg = None
    for r in d.execute("SELECT felder, weg, zeit FROM partner_aus WHERE id=? ORDER BY n", (rid,)).fetchall():
        for k in json.loads(r["felder"]):
            eigen[k] = r["zeit"]
        eigen_weg = r["zeit"] if eigen_weg is None or r["zeit"] > eigen_weg else eigen_weg
    von = "Partner: %s (gleichzeitig geändert)" % name
    uebernehmen, konflikte, streichen = R.felder_entscheiden(e.get("felder") or {}, fzeit, eigen, aktuell)
    weg_neu, weg_konflikt = R.loeschen_entscheiden(bool(e.get("weg")), fzeit, eigen_weg, bool(row["weg"]) if row else False)
    for k, verworfen, behalten in konflikte:
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (rid, art, k, json.dumps(verworfen, ensure_ascii=False), json.dumps(behalten, ensure_ascii=False), von, S.jetzt()))
    if weg_konflikt:
        d.execute("INSERT INTO konflikte(datensatz,art,feld,verworfen,behalten,von,zeit) VALUES(?,?,?,?,?,?,?)",
                  (rid, art, "weg", json.dumps(bool(e.get("weg"))), json.dumps(not e.get("weg")), von, S.jetzt()))
    if streichen:                # der Partner hat gewonnen: der alte eigene Wert läuft nicht zurück
        for r in d.execute("SELECT n, felder, weg FROM partner_aus WHERE id=?", (rid,)).fetchall():
            f = {k: v for k, v in json.loads(r["felder"]).items() if k not in streichen}
            if not f and not r["weg"]:
                d.execute("DELETE FROM partner_aus WHERE n=?", (r["n"],))
            else:
                d.execute("UPDATE partner_aus SET felder=? WHERE n=?", (json.dumps(f, ensure_ascii=False), r["n"]))
    if not uebernehmen and weg_neu is None:
        return False
    if not row and not uebernehmen:
        return False
    neu = dict(aktuell, **uebernehmen)
    seq = S.naechste_seq(d)
    weg = int(weg_neu) if weg_neu is not None else (row["weg"] if row else 0)
    anlage = neu.get("anlage") if art != "anlage" else rid
    if not row:
        d.execute("INSERT INTO daten(id,art,d,v,fv,weg,anlage,von,zeit) VALUES(?,?,?,?,?,?,?,?,?)",
                  (rid, art, json.dumps(neu, ensure_ascii=False), seq, json.dumps({k: seq for k in neu}), weg, anlage, "Partner: " + name, S.jetzt()))
        return True
    fv = json.loads(row["fv"] or "{}")
    for k in uebernehmen:
        fv[k] = seq
    d.execute("UPDATE daten SET d=?, v=?, fv=?, weg=?, anlage=?, von=?, zeit=? WHERE id=?",
              (json.dumps(neu, ensure_ascii=False), seq, json.dumps(fv), weg, anlage, "Partner: " + name, S.jetzt(), rid))
    return True


# ================================================================ App: eine Sitzung mit dem Laptop
def sitzung(server_ok):
    """App, nach dem Server-Versuch (unter kopplung.sync_sperre): Tagebücher tauschen, weitergeben, Dateien. Fehler landen in partner_fehler."""
    if not m_hol("partner_token") or not T.offen():
        return
    try:
        while True:                                     # 1. App → Laptop
            x = tagebuch(500)
            if not x["liste"]:
                break
            r = anfrage("POST", "/api/partner/aenderungen", {"liste": x["liste"]}, timeout=120)
            q = r.get("quittiert") or []
            quittieren(q)
            if not q:
                break
        name = m_hol("partner_name") or "Laptop"
        for _ in range(1000):                           # 2. Laptop → App
            x = anfrage("GET", "/api/partner/aenderungen", timeout=120)
            liste = x.get("liste") or []
            if not liste:
                break
            q = einarbeiten_liste(liste, name)
            anfrage("POST", "/api/partner/quittung", {"uids": q}, timeout=60)
            if not x.get("mehr"):
                break
        weitergeben(server_ok)
        dateien(server_ok)
        m_setz("partner_zuletzt", S.jetzt())
        m_setz("partner_fehler", "")
    except Netz as e:
        m_setz("partner_fehler", str(e))
    except PartnerFehler as e:
        m_setz("partner_fehler", e.text if e.code != 401 else "Der Laptop kennt diese App nicht mehr. Bitte neu verbinden.")
    except T.TresorZu:
        pass
    except Exception:
        S.log.exception("Fehler beim Abgleich mit dem Laptop")
        m_setz("partner_fehler", "Interner Fehler beim Abgleich mit dem Laptop (siehe server.log).")


def weitergeben(server_ok):
    """App: erreicht sie den Server, holt sie die offenen Server-Einträge des Laptops und sendet sie sofort; sonst übernimmt der Laptop ihre."""
    if server_ok:
        liste = anfrage("GET", "/api/partner/weitergabe", timeout=120).get("liste") or []
        if not liste:
            return 0
        q = uebernehmen(liste)
        anfrage("POST", "/api/partner/weitergabe/quittung", {"uids": q}, timeout=60)
        try:
            K.senden()
        except (K.Netz, K.HostFehler) as e:
            S.log.warning("Weitergabe an den Server später: %s", e)
        return len(q)
    n = 0
    for _ in range(100):
        liste = abgeben(500)
        if not liste:
            break
        q = anfrage("POST", "/api/partner/weitergabe", {"liste": liste}, timeout=120).get("quittiert") or []
        abgegeben(q)
        n += len(q)
        if len(liste) < 500 or not q:
            break
    return n


def dateien(server_ok):
    """App: Dateien bis PARTNER_DATEI_MAX mit dem Laptop tauschen, Angaben und Löschungen abgleichen (bei Änderung auf beiden Seiten gilt der
    Laptop). Wer den Server erreicht, lädt hoch; der andere merkt sich hub_datei 'partner'. Größere Dateien warten auf den Server."""
    from urllib.parse import quote, urlencode
    d = S.db()
    lap = {f["id"]: f for f in anfrage("GET", "/api/partner/dateien", timeout=120).get("liste") or [] if isinstance(f, dict) and S.ID_OK.match(str(f.get("id")))}
    pst = {r["id"]: r["fp"] for r in d.execute("SELECT id,fp FROM partner_datei")}
    hub = {r["id"] for r in d.execute("SELECT id FROM hub_datei")}
    merk = lambda fid, fp: d.execute("INSERT INTO partner_datei(id,fp) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET fp=excluded.fp", (fid, fp))
    for r in d.execute("SELECT * FROM dateien").fetchall():
        fid, lf = r["id"], K.datei_fp(r)
        f = lap.get(fid)
        if f is None:                                   # dem Laptop fehlt sie
            pf = S.datei_pfad(fid)
            if fid in pst or int(r["groesse"] or 0) > PARTNER_DATEI_MAX or not os.path.exists(pf):
                continue
            pflicht = not server_ok and fid not in hub
            info = json.dumps({k: r[k] for k in DATEI_SPALTEN}, ensure_ascii=False)
            anfrage("POST", "/api/partner/dateien?" + urlencode({"info": info, "pflicht": "1" if pflicht else "0"}), roh=S.datei_lesen(pf), timeout=300)
            with S.schreib_sperre:
                if pflicht:
                    hub_datei_partner(d, fid)
                merk(fid, lf)
            continue
        ff, sf = K.datei_fp(f), pst.get(fid)
        if lf != ff and (ff != sf or lf == sf):         # am Laptop geändert (auf beiden Seiten geändert: der Laptop gilt)
            with S.schreib_sperre:
                d.execute("UPDATE dateien SET kat=?, meta=?, weg=?, weg_am=? WHERE id=?", (f.get("kat"), f.get("meta"), 1 if f.get("weg") else 0, f.get("weg_am"), fid))
                zuordnen(d, fid, f)
        elif lf != ff:                                  # in der App geändert
            anfrage("PUT", "/api/partner/dateien/" + quote(fid), {"kat": r["kat"], "meta": r["meta"], "weg": bool(r["weg"]), "weg_am": r["weg_am"], "anlage": r["anlage"], "bezug": r["bezug"]})
        with S.schreib_sperre:
            merk(fid, K.datei_fp(d.execute("SELECT kat, meta, weg FROM dateien WHERE id=?", (fid,)).fetchone()))
    eigen = {r["id"] for r in d.execute("SELECT id FROM dateien")}
    for fid, f in lap.items():                          # der App fehlt sie
        z = datei_zeile(f)
        if fid in eigen or not z or not f.get("da") or z["groesse"] > PARTNER_DATEI_MAX:
            continue
        inhalt = anfrage("GET", "/api/partner/dateien/" + quote(fid), timeout=300)
        if not isinstance(inhalt, (bytes, bytearray)):
            continue
        uebernimmt = server_ok and f.get("offen")       # der Laptop hat sie noch nicht hochgeladen, die App erreicht den Server: die App lädt hoch
        with S.schreib_sperre:
            datei_eintragen(d, z, bytes(inhalt))
            if not uebernimmt:
                hub_datei_partner(d, fid)
            merk(fid, K.datei_fp(z))
        if uebernimmt:
            anfrage("POST", "/api/partner/dateien/%s/abgegeben" % quote(fid), {})
            K.zustand["dateien"] = True


def geraet_api(h, m, t, q, ich):
    """/api/geraet/partner/… – eigene Oberfläche, angemeldet."""
    a = t[0] if t else ""
    if a == "status" and m == "GET":
        return h.antwort(200, status())
    if m != "POST":
        raise Fehler(405, "Nicht erlaubt.")
    x = h.json_body(8192)
    if a == "code":
        return h.antwort(200, {"code": code_neu(), "gueltig_min": CODE_MIN})
    if a == "koppeln":
        return h.antwort(200, koppeln(x))
    if a == "trennen":
        (trennen_laptop if ist_laptop() else trennen_app)()
        S.verlauf(ich["name"], "Partner getrennt", "")
        return h.antwort(200, status())
    if a == "bt":           # Laptop: Brücke ein/aus (aus wirkt nach dem nächsten Start; die Brücke nimmt dann nichts mehr an)
        m_setz("partner_bt_an", "1" if x.get("an") else "")
        ok, text = bruecke_starten() if x.get("an") else (True, "aus")
        return h.antwort(200, dict(status(), text=text, ok=ok))
    if a == "jetzt":
        return h.antwort(200, K.sync())
    raise Fehler(404, "Unbekannte Anfrage.")
