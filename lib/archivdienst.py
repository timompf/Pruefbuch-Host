"""Archiv für Gelöschtes am Server (30.12.2026): Umzug aus dem Papierkorb, Fristen, Bestätigen, endgültiges Löschen, Export. Regeln in lib/archiv.py.
Nur am Server; gekoppelte Geräte haben kein Archiv. Nach dem Umzug bleibt in `daten` die leere Kennung (d = {}, weg = 1): Sie nimmt den Geräten den Inhalt
und verhindert, dass ein Gerät oder ein Import den Eintrag wieder anlegt (server.zusammenfuehren)."""
import datetime
import json
import os
import tempfile

import archiv as AR
import archivexport as AX

S = None            # server.py (setzt es beim Laden, wie bei kopplung)
STAPEL = 200        # so viele Einträge je Transaktion: Abgleiche kommen dazwischen an die Reihe
SEITE = 50
SCHEMA = """
CREATE TABLE IF NOT EXISTS archiv(typ TEXT NOT NULL, id TEXT NOT NULL, art TEXT NOT NULL, klasse TEXT NOT NULL, titel TEXT, d TEXT NOT NULL, anlage TEXT, verweise TEXT NOT NULL DEFAULT '[]',
  zu TEXT, von TEXT, geloescht TEXT, vorgang TEXT, sperre TEXT, groesse INTEGER NOT NULL DEFAULT 0, lauf INTEGER, PRIMARY KEY(typ, id));
CREATE INDEX IF NOT EXISTS archiv_zu ON archiv(zu);
CREATE TABLE IF NOT EXISTS endgueltig(typ TEXT NOT NULL, id TEXT NOT NULL, art TEXT, zeit TEXT, PRIMARY KEY(typ, id));
CREATE TABLE IF NOT EXISTS loeschlauf(id INTEGER PRIMARY KEY, wer TEXT, zeit TEXT, am TEXT, stand TEXT NOT NULL, posten TEXT NOT NULL DEFAULT '{}', mails TEXT, grund TEXT);
"""


def start(d):
    d.executescript(SCHEMA)
    if "erledigt_am" not in [r[1] for r in d.execute("PRAGMA table_info(konflikte)")]:
        d.execute("ALTER TABLE konflikte ADD COLUMN erledigt_am TEXT")
        d.execute("UPDATE konflikte SET erledigt_am=? WHERE erledigt=1", (S.jetzt(),))      # früher erledigte: Frist beginnt mit dem Update
    reste(os.path.join(S.pfad(S.cfg["daten"]), "sicherung"))
    nachloeschen(d)


class _Transaktion:
    """Schreiben unter der Sperre des Abgleichs, ganz oder gar nicht."""
    def __init__(self, d):
        self.d = d

    def __enter__(self):
        S.schreib_sperre.acquire()
        try:
            self.d.execute("BEGIN IMMEDIATE")
        except Exception:
            S.schreib_sperre.release()
            raise

    def __exit__(self, art, *_):
        try:
            self.d.execute("ROLLBACK" if art else "COMMIT")
        finally:
            S.schreib_sperre.release()


# ---------------------------------------------------------------- Papierkorb → Archiv
def _ablegen(d, typ, rid, art, kl, titel, inhalt, anlage, verweise, zu, von, geloescht, vorgang, groesse):
    d.execute("INSERT OR REPLACE INTO archiv(typ,id,art,klasse,titel,d,anlage,verweise,zu,von,geloescht,vorgang,groesse) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
              (typ, rid, art, kl, titel, inhalt, anlage, json.dumps(sorted(verweise)), zu, von, geloescht, str(vorgang), groesse))


def _datei_ablegen(d, r, dok=None):
    """Zeile aus `dateien` ins Archiv; die Datei selbst bleibt an ihrem Platz. dok = (id, klasse, vorgang, gelöscht) des Dokuments, zu dem sie gehört."""
    x = dict(r)
    m = S._json(x.get("meta"), {})
    weg = dok[3] if dok else str(x["weg_am"])
    _ablegen(d, "datei", x["id"], "datei", dok[1] if dok else AR.klasse("datei", x), x["name"], json.dumps(x, ensure_ascii=False), x["anlage"], AR.verweise({}, x["anlage"]), dok[0] if dok else None,
             m.get("geloeschtVon") or "", weg, dok[2] if dok else AR.vorgang_tag({"zeit": str(x["zeit"] or ""), "datum": str(m.get("datum") or "")}, weg), int(x["groesse"] or 0))
    d.execute("DELETE FROM dateien WHERE id=?", (x["id"],))


def _satz_ablegen(d, r):
    x = S._json(r["d"], {})
    g = x.get("geloescht") if isinstance(x.get("geloescht"), dict) else {}
    weg = str(g.get("zeit") or r["zeit"] or S.jetzt())
    kl, tag = AR.klasse(r["art"], x), AR.vorgang_tag(x, weg)
    _ablegen(d, "satz", r["id"], r["art"], kl, AR.titel(r["art"], x), r["d"], r["anlage"], AR.verweise(x, r["anlage"]), None, g.get("von") or r["von"] or "", weg, tag, len(r["d"].encode("utf-8")))
    d.execute("UPDATE daten SET d='{}', fv='{}', v=? WHERE id=?", (S.naechste_seq(d), r["id"]))
    if r["art"] == "dokument":
        for f in d.execute("SELECT * FROM dateien WHERE bezug=? AND weg=1", ("dokument:" + r["id"],)).fetchall():
            _datei_ablegen(d, f, (r["id"], kl, tag, weg))
    if r["art"] in ("plan", "lieferschein"):        # Seiten und Marker bzw. Beleg gehen mit (31.12.2026, server.mitgehen)
        for f in d.execute("SELECT * FROM dateien WHERE weg=1 AND meta LIKE ?", (S.MIT,)).fetchall():
            if S._json(f["meta"], {}).get("geloeschtMit") == r["id"]:
                _datei_ablegen(d, f, (r["id"], kl, tag, weg))
        for m in d.execute("SELECT * FROM daten WHERE art='marker' AND weg=1 AND d LIKE ?", (S.MIT,)).fetchall():
            y = S._json(m["d"], {})
            if y.get("geloeschtMit") == r["id"]:
                _ablegen(d, "satz", m["id"], "marker", kl, AR.titel("marker", y), m["d"], m["anlage"], AR.verweise(y, m["anlage"]), r["id"], m["von"] or "", weg, tag, len(m["d"].encode("utf-8")))
                d.execute("UPDATE daten SET d='{}', fv='{}', v=? WHERE id=?", (S.naechste_seq(d), m["id"]))


def umziehen(d, grenze):
    """Was länger als die Papierkorbfrist gelöscht ist, zieht ins Archiv → Anzahl."""
    d.execute("PRAGMA secure_delete=ON")
    n, nie = 0, ",".join("'%s'" % a for a in AR.NIE)
    while True:
        with _Transaktion(d):
            L = d.execute("SELECT * FROM daten WHERE weg=1 AND zeit<? AND d<>'{}' AND art NOT IN (%s) AND NOT (art='marker' AND d LIKE ?) LIMIT %d" % (nie, STAPEL), (grenze, S.MIT)).fetchall()
            for r in L:
                _satz_ablegen(d, r)
        n += len(L)
        if len(L) < STAPEL:
            break
    while True:
        with _Transaktion(d):        # die PDF eines Dokuments im Papierkorb wartet auf ihr Dokument, Mitgelöschtes auf seinen Plan bzw. Lieferschein
            L = d.execute("SELECT * FROM dateien WHERE weg=1 AND weg_am<? AND COALESCE(meta,'') NOT LIKE ? AND NOT EXISTS (SELECT 1 FROM daten WHERE art='dokument' AND weg=1 AND d<>'{}' AND 'dokument:'||daten.id=dateien.bezug) LIMIT %d"
                          % STAPEL, (grenze, S.MIT)).fetchall()
            for r in L:
                _datei_ablegen(d, r)
        n += len(L)
        if len(L) < STAPEL:
            return n


def einzeln(d, typ, rid):
    """Eintrag aus dem Papierkorb sofort ins Archiv (vorzeitige Löschung)."""
    if typ == "datei":
        r = d.execute("SELECT * FROM dateien WHERE id=? AND weg=1 AND weg_am IS NOT NULL", (rid,)).fetchone()
        if r:
            _datei_ablegen(d, r)
    else:
        r = d.execute("SELECT * FROM daten WHERE id=? AND weg=1 AND d<>'{}'", (rid,)).fetchone()
        if r and r["art"] not in AR.NIE:
            _satz_ablegen(d, r)


def bekannt(d, typ, rid):
    """Liegt der Eintrag im Archiv oder ist er endgültig gelöscht? → 'archiv' | 'endgueltig' | ''"""
    if S.cfg.get("geraet"):
        return ""
    return "archiv" if d.execute("SELECT 1 FROM archiv WHERE typ=? AND id=?", (typ, rid)).fetchone() else "endgueltig" if d.execute("SELECT 1 FROM endgueltig WHERE typ=? AND id=?", (typ, rid)).fetchone() else ""


# ---------------------------------------------------------------- Fristen
def fristen(d):
    V = S.vorgaben_server(d)
    return {k: AR.frist(k, V, S.cfg.get("aufbewahrung_jahre", 10)) for k in AR.KLASSEN}


def warten(d):
    w = S.vorgaben_server(d).get("archivWarten")
    return w if w in AR.WARTEN and not isinstance(w, bool) else AR.WARTEN_STD


KOPF = ("dokument", "plan", "lieferschein")          # Einträge, mit denen anderes geht (Spalte zu)


def zeilen(d):
    """Alle Einträge des Archivs mit dem Ende ihrer Aufbewahrung, ohne die Dateien, die zu einem Dokument gehören (die gehen mit ihm)."""
    F, mit = fristen(d), {}
    for r in d.execute("SELECT zu, SUM(typ='datei'), SUM(groesse) FROM archiv WHERE zu IS NOT NULL GROUP BY zu"):
        mit[r[0]] = (r[1], r[2] or 0)
    L = []
    for r in d.execute("SELECT typ,id,art,klasse,titel,anlage,verweise,von,geloescht,vorgang,sperre,groesse,lauf FROM archiv WHERE zu IS NULL"):
        n, b = mit.get(r["id"], (0, 0)) if r["art"] in KOPF else (0, 0)
        L.append(dict(r, k=(r["typ"], r["id"]), verweise=set(S._json(r["verweise"], [])), bis=AR.bis(r["klasse"], r["vorgang"], r["geloescht"], F[r["klasse"]]),
                      dateien=n + (r["typ"] == "datei"), groesse=r["groesse"] + b))
    return L


def mail_zeilen(d, heute):
    """Nachweise gesendeter Mails nach Ablauf der Frist → (Zeilen, Anlagen der übrigen)."""
    f, L, rest = fristen(d)["auftrag"], [], set()
    for r in d.execute("SELECT id,anlage,zeit FROM mailversand"):
        b = AR.bis("auftrag", r["zeit"], r["zeit"], f)
        if b < heute:
            L.append({"k": ("mail", r["id"]), "typ": "mail", "id": r["id"], "art": "mail", "klasse": "auftrag", "titel": "", "vorgang": str(r["zeit"])[:10], "geloescht": "", "bis": b, "sperre": None, "lauf": None,
                      "verweise": AR.verweise({}, r["anlage"]), "dateien": 0, "groesse": 0})
        else:
            rest.add(r["anlage"])
    return L, rest


def gehalten(d, Z):
    """Kunden, Objekte und Anlagen, auf die noch etwas außerhalb des Archivs verweist. Nur nötig, wenn solche im Archiv liegen."""
    if not any(z["art"] in AR.STAMM for z in Z):
        return set()
    H = {r[0] for r in d.execute("SELECT DISTINCT anlage FROM daten WHERE d<>'{}' AND anlage IS NOT NULL")} | {r[0] for r in d.execute("SELECT DISTINCT anlage FROM dateien WHERE anlage IS NOT NULL")}
    for r in d.execute("SELECT d,anlage FROM daten WHERE d<>'{}' AND art NOT IN ('einstellung','pruefung','einsatz','ereignisse','marker','messpunkt','wiki')"):
        H |= AR.verweise(S._json(r["d"], {}), r["anlage"])
    return H


def faellig(d, heute=None, ausser=()):
    """→ (alle Zeilen, fällige). ausser: Klassen, die nicht gelöscht werden sollen – sie halten Kunde, Objekt und Anlage."""
    heute = heute or datetime.date.today()
    M, rest = mail_zeilen(d, heute)
    Z = zeilen(d)
    F = AR.faellige([dict(z, sperre=1) if z["klasse"] in ausser else z for z in Z + M], gehalten(d, Z) | rest, heute)
    return Z, [z for z in Z + M if z["k"] in F]


def gruppen(L):
    G = {}
    for z in L:
        g = G.setdefault(z["klasse"], {"klasse": z["klasse"], "name": AR.KLASSEN[z["klasse"]]["name"], "anzahl": 0, "dateien": 0, "bytes": 0, "mails": 0, "letzter": ""})
        g["anzahl"] += 1
        g["dateien"] += z["dateien"]
        g["bytes"] += z["groesse"]
        g["mails"] += z["typ"] == "mail"
        g["letzter"] = max(g["letzter"], str(z["geloescht"] if z["klasse"] == "andere" else z["vorgang"])[:10])
    return [G[k] for k in AR.KLASSEN if k in G]


def _planbar(d, heute=None, ausser=()):
    Z, F = faellig(d, heute, ausser)
    vergeben = {i for r in d.execute("SELECT mails FROM loeschlauf WHERE stand='geplant'") for i in S._json(r["mails"], [])}
    return Z, [z for z in F if not z["lauf"] and not (z["typ"] == "mail" and z["id"] in vergeben)]


# ---------------------------------------------------------------- Bestätigen, zurücknehmen, ausführen
def _fehler(code, text):
    return S.Fehler(code, text)


def bestaetigen(d, wer, klassen, tage, anzahl):
    """Löschung der fälligen Einträge dieser Klassen vormerken. anzahl = was der Administrator gesehen hat."""
    if not isinstance(klassen, list) or not klassen or any(k not in AR.KLASSEN for k in klassen) or tage not in AR.WARTEN or isinstance(tage, bool):
        raise _fehler(400, "Ungültige Auswahl.")
    with _Transaktion(d):
        _, alle = _planbar(d)
        if sum(z["klasse"] in klassen for z in alle) != anzahl:
            raise _fehler(409, "Die Liste hat sich inzwischen geändert. Bitte noch einmal prüfen.")
        L = [z for z in _planbar(d, ausser=[k for k in AR.KLASSEN if k not in klassen])[1] if z["klasse"] in klassen]
        if not L:
            raise _fehler(409, "Diese Kunden, Objekte oder Anlagen werden noch von anderen Einträgen gebraucht.")
        lauf, am = _vormerken(d, wer, L, tage, None)
    S.verlauf(wer, "Löschung bestätigt", "%s, endgültig am %s" % (_posten_text(L), AX.tag(am)))
    S.meta_setzen("archiv_hinweis", json.dumps({"monat": am_monat(), "anzahl": 0}))
    return {"lauf": lauf, "am": am, "anzahl": len(L), "bleiben": anzahl - len(L)}


def am_monat():
    return datetime.date.today().isoformat()[:7]


def _vormerken(d, wer, L, tage, grund):
    am = (datetime.date.today() + datetime.timedelta(days=tage)).isoformat()
    posten = {g["klasse"]: g["anzahl"] for g in gruppen(L)}
    lauf = d.execute("INSERT INTO loeschlauf(wer,zeit,am,stand,posten,mails,grund) VALUES(?,?,?,'geplant',?,?,?)",
                     (wer, S.jetzt(), am, json.dumps(posten), json.dumps([z["id"] for z in L if z["typ"] == "mail"]), grund)).lastrowid
    d.executemany("UPDATE archiv SET lauf=? WHERE typ=? AND id=?", [(lauf, z["typ"], z["id"]) for z in L if z["typ"] != "mail"])
    return lauf, am


def _posten_text(L):
    return ", ".join("%s: %d" % (g["name"], g["anzahl"]) for g in gruppen(L)) or "nichts"


def zuruecknehmen(d, wer, lauf):
    with _Transaktion(d):
        r = d.execute("SELECT * FROM loeschlauf WHERE id=? AND stand='geplant'", (lauf,)).fetchone()
        if not r:
            raise _fehler(409, "Diese Löschung ist schon ausgeführt oder zurückgenommen.")
        d.execute("UPDATE loeschlauf SET stand='zurueckgenommen', mails=NULL WHERE id=?", (lauf,))
        d.execute("UPDATE archiv SET lauf=NULL WHERE lauf=?", (lauf,))
    S.verlauf(wer, "Löschung zurückgenommen", "geplant für %s" % AX.tag(r["am"]))


def vorzeitig(d, wer, typ, rid, grund):
    if grund not in AR.GRUENDE:
        raise _fehler(400, "Bitte einen Grund wählen.")
    with _Transaktion(d):
        einzeln(d, typ, rid)
        Z = zeilen(d)
        z = next((z for z in Z if z["k"] == (typ, rid)), None)
        if not z:
            raise _fehler(404, "Der Eintrag liegt nicht im Archiv.")
        if z["klasse"] != "andere":
            raise _fehler(409, "Für „%s“ gilt eine Aufbewahrungsfrist bis %s. Vorher lässt sich der Eintrag nicht löschen." % (AR.KLASSEN[z["klasse"]]["name"], AX.tag(str(z["bis"]))))
        _vorzeitig_frei(d, Z, z)
        if z["lauf"]:
            raise _fehler(409, "Die Löschung ist schon vorgemerkt.")
        lauf, am = _vormerken(d, wer, [z], 1, grund)
    S.verlauf(wer, "Vorzeitige Löschung bestätigt", "%s: 1, Grund: %s, endgültig am %s" % (AR.KLASSEN["andere"]["name"], grund, AX.tag(am)))
    return {"lauf": lauf, "am": am}


def _vorzeitig_frei(d, Z, z):
    if z["sperre"]:
        raise _fehler(409, "Der Eintrag hat eine Löschsperre.")
    if z["art"] in AR.STAMM and (z["id"] in gehalten(d, Z) or any(z["id"] in y["verweise"] for y in Z if y["k"] != z["k"]) or z["id"] in {r[0] for r in d.execute("SELECT DISTINCT anlage FROM mailversand")}):
        raise _fehler(409, "Zu diesem Eintrag wird noch etwas aufbewahrt. Er lässt sich erst danach löschen.")


def _merkdatei():
    return os.path.join(S.pfad(S.cfg["daten"]), "endgueltig.txt")


def _merken(L):
    """Kennungen zusätzlich außerhalb der Datenbank festhalten, bevor gelöscht wird (siehe nachloeschen). Nur Kennungen, keine Inhalte."""
    with open(_merkdatei(), "a", encoding="ascii", errors="ignore") as f:
        f.writelines("%s;%s;%s;%s\n" % z for z in L)
        f.flush()
        os.fsync(f.fileno())


def _tilgen(d, typ, rid, art, zeit):
    """Inhalt aus der Datenbank nehmen; die Kennung bleibt. Die Datei selbst entfernt der Aufrufer nach dem COMMIT."""
    if typ == "mail":
        i, _, z = rid.partition("@")
        d.execute("DELETE FROM mailversand WHERE id=? AND zeit=?", (i, z))
    else:
        d.execute("DELETE FROM archiv WHERE typ=? AND id=?", (typ, rid))
        d.execute("DELETE FROM konflikte WHERE datensatz=?", (rid,))
        if typ == "datei":
            d.execute("DELETE FROM dateien WHERE id=?", (rid,))
        else:
            r = d.execute("SELECT d,weg FROM daten WHERE id=?", (rid,)).fetchone()
            if not r:
                d.execute("INSERT INTO daten(id,art,d,v,fv,weg,zeit) VALUES(?,?,'{}',?,'{}',1,?)", (rid, art, S.naechste_seq(d), zeit))
            elif r["d"] != "{}" or not r["weg"]:
                d.execute("UPDATE daten SET d='{}', fv='{}', weg=1, von=NULL, v=? WHERE id=?", (S.naechste_seq(d), rid))
            else:
                d.execute("UPDATE daten SET von=NULL WHERE id=?", (rid,))
    d.execute("INSERT OR REPLACE INTO endgueltig(typ,id,art,zeit) VALUES(?,?,?,?)", (typ, rid, art, zeit))


def _dateien_entfernen(ids):
    for i in ids:
        try:
            os.remove(S.datei_pfad(i))
        except FileNotFoundError:
            pass
        except OSError:
            S.log.exception("Datei ließ sich nicht entfernen")


def ausfuehren(d, heute=None):
    """Bestätigte Löschungen, deren Tag gekommen ist. Vorher noch einmal prüfen: Löschsperre, verlängerte Frist oder neue Verweise halten einen Eintrag zurück."""
    heute = heute or datetime.date.today()
    n = 0
    for lauf in d.execute("SELECT * FROM loeschlauf WHERE stand='geplant' AND am<=? ORDER BY id", (heute.isoformat(),)).fetchall():
        d.execute("PRAGMA secure_delete=ON")          # Inhalte in der Datenbankdatei überschreiben
        with _Transaktion(d):
            if d.execute("SELECT stand FROM loeschlauf WHERE id=?", (lauf["id"],)).fetchone()[0] != "geplant":
                continue
            Z, F = faellig(d, heute)
            if lauf["grund"]:
                L = []
                for z in Z:
                    if z["lauf"] == lauf["id"]:
                        try:
                            _vorzeitig_frei(d, Z, z)
                            L.append(z)
                        except S.Fehler:
                            pass
            else:
                M = set(S._json(lauf["mails"], []))
                L = [z for z in F if z["lauf"] == lauf["id"] or (z["typ"] == "mail" and z["id"] in M)]
            W, jetzt = [], S.jetzt()
            for z in L:
                if z["typ"] == "mail":
                    W.append(("mail", "%s@%s" % (z["id"], d.execute("SELECT zeit FROM mailversand WHERE id=?", (z["id"],)).fetchone()[0]), "mail", jetzt))
                    continue
                W.append((z["typ"], z["id"], z["art"], jetzt))
                if z["art"] in KOPF:
                    W += [(r[0], r[1], r[2], jetzt) for r in d.execute("SELECT typ,id,art FROM archiv WHERE zu=?", (z["id"],))]
            _merken(W)
            for w in W:
                _tilgen(d, w[0], w[1], w[2], w[3])
            d.execute("UPDATE archiv SET lauf=NULL WHERE lauf=?", (lauf["id"],))
            d.execute("UPDATE loeschlauf SET stand='ausgefuehrt', posten=?, mails=NULL WHERE id=?", (json.dumps({g["klasse"]: g["anzahl"] for g in gruppen(L)}), lauf["id"]))
        _dateien_entfernen([w[1] for w in W if w[0] == "datei"])
        d.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        S.verlauf("Server", "Endgültig gelöscht", "%s, bestätigt von %s" % (_posten_text(L), lauf["wer"]))
        n += len(L)
    return n


def nachloeschen(d):
    """Beim Start: Nach dem Zurückspielen einer Sicherung ist endgültig Gelöschtes wieder da – anhand der Merkdatei sofort erneut löschen."""
    da = {(r["typ"], r["id"]): r for r in d.execute("SELECT typ,id,art,zeit FROM endgueltig")}
    M = {}
    if os.path.exists(_merkdatei()):
        with open(_merkdatei(), encoding="ascii", errors="ignore") as f:
            for z in f:
                t = z.rstrip("\n").split(";")
                if len(t) == 4 and t[0] in ("satz", "datei", "mail") and t[1]:
                    M[(t[0], t[1])] = t
    fehlt = [t for k, t in M.items() if k not in da]
    if fehlt:
        d.execute("PRAGMA secure_delete=ON")
        with _Transaktion(d):
            for t in fehlt:
                _tilgen(d, *t)
        S.verlauf("Server", "Zurückgespielte Sicherung", "%d endgültig gelöschte Einträge erneut gelöscht" % len(fehlt))
    _dateien_entfernen([i for (typ, i) in set(M) | set(da) if typ == "datei" and S.ID_OK.match(i)])
    neu = [(r["typ"], r["id"], r["art"], r["zeit"]) for k, r in da.items() if k not in M]
    if neu:                  # Merkdatei fehlt oder ist älter
        _merken(neu)


def nachts(d):
    """Jede Nacht nach der Sicherung (server.papierkorb_leeren)."""
    grenze = (datetime.datetime.now() - datetime.timedelta(days=S.papierkorb_tage(d))).isoformat(timespec="seconds")
    umziehen(d, grenze)
    ausfuehren(d)
    alt = (datetime.datetime.now() - datetime.timedelta(days=AR.KONFLIKT_TAGE)).isoformat(timespec="seconds")
    S.aufgehobene_dateien_entfernen(d, alt)
    d.execute("DELETE FROM konflikte WHERE erledigt=1 AND erledigt_am<?", (alt,))
    if S._json(S.meta("archiv_hinweis"), {}).get("monat") != am_monat():          # Vorschlag höchstens einmal im Monat
        S.meta_setzen("archiv_hinweis", json.dumps({"monat": am_monat(), "anzahl": len(_planbar(d)[1])}))


# ---------------------------------------------------------------- Wiederherstellen
def zurueck(d, wer, typ, rid):
    """Aus dem Archiv holen, samt Kunde, Objekt und Anlage, zu denen der Eintrag gehört → Anzahl."""
    with _Transaktion(d):
        if not d.execute("SELECT 1 FROM archiv WHERE typ=? AND id=? AND zu IS NULL", (typ, rid)).fetchone():
            raise _fehler(404, "Der Eintrag liegt nicht mehr im Archiv.")
        n = _zurueck(d, wer, typ, rid)
    S.verlauf(wer, "Aus dem Archiv geholt", "%d %s" % (n, "Eintrag" if n == 1 else "Einträge"))
    return n


def _zurueck(d, wer, typ, rid):
    r = d.execute("SELECT * FROM archiv WHERE typ=? AND id=?", (typ, rid)).fetchone()
    if not r:            # Kunde, Objekt oder Anlage im Papierkorb
        return d.execute("UPDATE daten SET weg=0, v=?, von=?, zeit=? WHERE id=? AND weg=1 AND d<>'{}' AND art IN ('anlage','objekt','kunde')", (S.naechste_seq(d), wer, S.jetzt(), rid)).rowcount if typ == "satz" else 0
    x, n = S._json(r["d"], {}), 1
    d.execute("DELETE FROM archiv WHERE typ=? AND id=?", (typ, rid))
    if typ == "datei":
        _datei_zurueck(d, x, True)
    else:
        x.pop("geloescht", None)
        seq = S.naechste_seq(d)
        d.execute("UPDATE daten SET d=?, fv=?, v=?, weg=0, anlage=?, von=?, zeit=? WHERE id=?", (json.dumps(x, ensure_ascii=False), json.dumps({k: seq for k in x}), seq, r["anlage"], wer, S.jetzt(), rid))
        F = [S._json(f["d"], {}) for f in d.execute("SELECT d FROM archiv WHERE zu=?", (rid,))] if r["art"] == "dokument" else []
        jung = max((f for f in F if f.get("weg_am")), key=lambda f: str(f.get("zeit") or ""), default=None)
        for f in F:
            _datei_zurueck(d, f, f is jung)            # frühere, ersetzte PDF bleiben ersetzt
        if F:
            d.execute("DELETE FROM archiv WHERE zu=?", (rid,))
        if r["art"] in ("plan", "lieferschein"):
            for f in d.execute("SELECT * FROM archiv WHERE zu=? OR typ='datei'", (rid,)).fetchall():
                if f["zu"] != rid and f["id"] not in (x.get("seiten") or []):       # Seite, die inzwischen mit einem Planstand ging: gehört auch zu diesem Plan
                    continue
                y = S._json(f["d"], {})
                d.execute("DELETE FROM archiv WHERE typ=? AND id=?", (f["typ"], f["id"]))
                if f["typ"] == "datei":
                    _datei_zurueck(d, y, True)
                else:
                    y.pop("geloeschtMit", None)
                    seq = S.naechste_seq(d)
                    d.execute("UPDATE daten SET d=?, fv=?, v=?, weg=0, anlage=?, von=?, zeit=? WHERE id=?", (json.dumps(y, ensure_ascii=False), json.dumps({k: seq for k in y}), seq, f["anlage"], wer, S.jetzt(), f["id"]))
            S.mitkommen(d, r["art"], rid)
    for v in S._json(r["verweise"], []):
        if v != rid:
            n += _zurueck(d, wer, "satz", v)
    return n


def _datei_zurueck(d, x, sichtbar):
    if sichtbar:
        x = dict(x, weg=0, weg_am=None, meta=json.dumps({k: v for k, v in S._json(x.get("meta"), {}).items() if k not in ("geloeschtVon", "geloeschtMit")}, ensure_ascii=False))
    K = ("id", "anlage", "name", "endung", "kat", "bezug", "groesse", "sha", "von", "zeit", "weg", "weg_am", "meta")
    d.execute("INSERT INTO dateien(%s) VALUES(%s)" % (",".join(K), ",".join("?" * len(K))), tuple(x.get(k) for k in K))


def sperren(d, wer, typ, rid, grund):
    grund = str(grund or "").strip()[:300]
    with _Transaktion(d):
        r = d.execute("SELECT sperre FROM archiv WHERE typ=? AND id=? AND zu IS NULL", (typ, rid)).fetchone()
        if not r:
            raise _fehler(404, "Der Eintrag liegt nicht im Archiv.")
        d.execute("UPDATE archiv SET sperre=?, lauf=CASE WHEN ? THEN NULL ELSE lauf END WHERE typ=? AND id=?", (grund or None, 1 if grund else 0, typ, rid))
    S.verlauf(wer, "Löschsperre gesetzt" if grund else "Löschsperre aufgehoben", "1 Eintrag im Archiv")


# ---------------------------------------------------------------- Anzeige und Export
def orte(d):
    """Namen zu Kunde, Objekt und Anlage, auch aus dem Archiv → f(Verweise) = (Kunde, Objekt, Kennungen der Kunden)."""
    N = {}
    for r in d.execute("SELECT id,art,d FROM daten WHERE art IN ('kunde','objekt','anlage') AND d<>'{}' UNION ALL SELECT id,art,d FROM archiv WHERE art IN ('kunde','objekt','anlage')"):
        N[r["id"]] = (r["art"], S._json(r["d"], {}))

    def f(V):
        alle, neu = set(), set(V)
        while neu:
            i = neu.pop()
            if i in N and i not in alle:
                alle.add(i)
                if N[i][0] != "kunde":
                    neu |= AR.verweise(N[i][1]) - alle
        k = sorted(i for i in alle if N[i][0] == "kunde")
        name = lambda art: next((AR.titel(art, N[i][1]) for i in sorted(alle) if N[i][0] == art), "")
        return name("kunde"), name("objekt"), k
    return f


def ansicht(z, ort, wahl=None):
    k, o, _ = ort(z["verweise"])
    if z["art"] in ("kunde", "objekt"):
        k, o = "" if z["art"] == "kunde" else k, ""
    return {"typ": z["typ"], "id": z["id"], "art": z["art"], "artname": AR.ART_NAMEN.get(z["art"], z["art"]), "klasse": z["klasse"], "titel": z["titel"], "kunde": k, "objekt": o, "von": z["von"],
            "geloescht": z["geloescht"], "bis": z["bis"].isoformat(), "sperre": z["sperre"], "lauf": z["lauf"], "dateien": z["dateien"]}


def liste(d, q="", klasse="", nur="", seite=0):
    Z = zeilen(d)
    if nur == "faellig":
        Z = [z for z in _planbar(d)[1] if z["typ"] != "mail"]
    ort = orte(d)
    L = [ansicht(z, ort) for z in Z if not klasse or z["klasse"] == klasse]
    w = [t for t in q.lower().split() if t]
    L = [x for x in L if all(t in " ".join((x["titel"] or "", x["artname"], x["kunde"], x["objekt"], x["von"] or "")).lower() for t in w)]
    L.sort(key=lambda x: x["geloescht"] or "", reverse=True)
    return {"liste": L[seite * SEITE:(seite + 1) * SEITE], "anzahl": len(L), "seite": seite, "je": SEITE}


def stand(d):
    Z, F = _planbar(d)
    f = fristen(d)
    korb = d.execute("SELECT COUNT(*) FROM daten WHERE weg=1 AND d<>'{}' AND art NOT IN ('einstellung','eigennotiz','loeschantrag') AND NOT (art='marker' AND d LIKE ?)", (S.MIT,)).fetchone()[0] + \
        d.execute("SELECT COUNT(*) FROM dateien WHERE weg=1 AND weg_am IS NOT NULL AND COALESCE(meta,'') NOT LIKE ? AND NOT EXISTS (SELECT 1 FROM daten WHERE art='dokument' AND weg=1 AND 'dokument:'||daten.id=dateien.bezug)", (S.MIT,)).fetchone()[0]
    ort = orte(d) if Z else None
    kunden = {}
    for z in Z:
        for k in ort(z["verweise"])[2]:
            kunden[k] = kunden.get(k, 0) + 1
    namen = {r["id"]: AR.titel("kunde", S._json(r["d"], {})) for r in d.execute("SELECT id,d FROM daten WHERE art='kunde' AND d<>'{}' UNION ALL SELECT id,d FROM archiv WHERE art='kunde'")} if kunden else {}
    return {"papierkorb": korb, "tage": S.papierkorb_tage(d), "archiv": len(Z), "bytes": sum(z["groesse"] for z in Z), "faellig": gruppen(F), "warten": warten(d),
            "werte": [{"tage": t} for t in AR.WARTEN], "gruende": AR.GRUENDE, "sicherung_tage": int(S.cfg["sicherung_tage"]),
            "klassen": [{"klasse": k, "name": v["name"], "grund": v["grund"], "feld": v["feld"], "wert": f[k], "werte": [[w, AR.frist_text(w)] for w in ([] if f[k] in v["werte"] else [f[k]]) + v["werte"] if k != "protokoll" or int(w[:-1]) >= int(S.cfg.get("aufbewahrung_jahre", 10) or 0)],
                         "text": AR.frist_text(f[k])} for k, v in AR.KLASSEN.items()],
            "kunden": sorted(({"id": k, "name": namen.get(k, "Kunde"), "anzahl": n} for k, n in kunden.items()), key=lambda x: x["name"].lower()),
            "laeufe": [{"id": r["id"], "wer": r["wer"], "zeit": r["zeit"], "am": r["am"], "grund": r["grund"], "anzahl": sum(S._json(r["posten"], {}).values()), "posten": [AR.KLASSEN[k]["name"] + ": %d" % n for k, n in S._json(r["posten"], {}).items()]}
                       for r in d.execute("SELECT * FROM loeschlauf WHERE stand='geplant' ORDER BY am, id")]}


def hinweis(d, ich):
    """„Mein Bereich“: Vorschlag des Monats und die nächste geplante Löschung."""
    h = S._json(S.meta("archiv_hinweis"), {})
    ruhe = S.meta("archiv_ruhe_" + str(ich["id"])) == am_monat()
    r = d.execute("SELECT am, posten FROM loeschlauf WHERE stand='geplant' ORDER BY am, id LIMIT 1").fetchone()
    zeigen = not ruhe and h.get("monat") == am_monat() and h.get("anzahl")
    return {"faellig": len(_planbar(d)[1]) if zeigen else 0, "geplant": {"am": r["am"], "anzahl": sum(S._json(r["posten"], {}).values())} if r and not ruhe else None}


def eintraege(d, umfang, wahl):
    """Einträge für den Export → (Liste, Beschreibung)."""
    ort = orte(d)
    if umfang == "faellig":
        L, text = _planbar(d)[1], "Frist abgelaufen"
        if isinstance(wahl.get("klassen"), list):
            L = [z for z in L if z["klasse"] in wahl["klassen"]]
    elif umfang == "alles":
        L, text = zeilen(d), "Ganzes Archiv"
    elif umfang == "kunde":
        L, text = [z for z in zeilen(d) if wahl.get("kunde") in ort(z["verweise"] | {z["id"]})[2]], "Ein Kunde"
    elif umfang == "eintrag":
        L, text = [z for z in zeilen(d) if z["k"] == (wahl.get("typ"), wahl.get("id"))], "Ein Eintrag"
    else:
        raise _fehler(400, "Unbekannter Umfang.")
    if not L:
        raise _fehler(404, "Dazu liegt nichts im Archiv.")
    E = []
    for z in L:
        if z["typ"] == "mail":
            m = dict(d.execute("SELECT * FROM mailversand WHERE id=?", (z["id"],)).fetchone())
            E.append({"typ": "mail", "id": "mail-%d" % z["id"], "art": "mail", "klasse": "auftrag", "titel": m["betreff"] or "Mail", "kunde": ort(z["verweise"])[0], "objekt": ort(z["verweise"])[1], "geloescht": "", "von": m["wer"], "bis": z["bis"].isoformat(), "d": m})
            continue
        x = ansicht(z, ort)
        for r in d.execute("SELECT * FROM archiv WHERE (typ=? AND id=?) OR zu=? ORDER BY zu", (z["typ"], z["id"], z["id"] if z["art"] in KOPF else "-")).fetchall():
            e = dict({k: x[k] for k in ("klasse", "kunde", "objekt", "geloescht", "von", "bis")}, typ=r["typ"], id=r["id"], art=r["art"], titel=r["titel"], d=S._json(r["d"], {}))
            if r["typ"] == "datei":
                e["pfad"] = S.datei_pfad(r["id"])
            E.append(e)
    return E, text


def export(d, wer, umfang, wahl, kennwort=""):
    """ZIP schreiben → (Pfad, Name). Der Aufrufer sendet und löscht die Datei."""
    kennwort = str(kennwort or "")
    if kennwort and len(kennwort) < 10:
        raise _fehler(400, "Das Kennwort braucht mindestens 10 Zeichen.")
    E, text = eintraege(d, umfang, wahl)
    ordner = os.path.join(S.pfad(S.cfg["daten"]), "sicherung")
    P = []

    def neu():
        h, p = tempfile.mkstemp(prefix="archivexport-", suffix=".tmp", dir=ordner)
        os.close(h)
        P.append(p)
        return p
    try:
        ziel = neu()
        AX.schreiben(ziel, E, S.jetzt(), wer, text)
        if kennwort:
            import zipkennwort as ZK
            offen, ziel = ziel, neu()
            try:
                ZK.verschluesseln(offen, ziel, kennwort, "Archiv.zip")
            except ImportError:
                raise _fehler(422, "Für den Export mit Kennwort fehlt am Server das Python-Paket „cryptography“.")
            except ValueError:
                raise _fehler(413, "Mehr als 4 GB lassen sich nicht mit Kennwort exportieren. Bitte je Kunde exportieren.")
            os.remove(offen)
        S.verlauf(wer, "Archiv exportiert", "%s, %d Einträge" % (text, len(E)))
        return ziel, "Archiv %s.zip" % datetime.date.today().isoformat()
    except BaseException:
        for p in P:
            if os.path.exists(p):
                os.remove(p)
        raise


def reste(ordner):
    """Nach einem Absturz liegen gebliebene Exporte entfernen (beim Start)."""
    for f in os.listdir(ordner):
        if f.startswith("archivexport-"):
            os.remove(os.path.join(ordner, f))


# ---------------------------------------------------------------- Schnittstelle /api/archiv/…
def anfrage(h, m, was, ich, g):
    """h = Handler des Servers; nur Administratoren (prüft auch jeden Aufruf vom Gerät aus)."""
    h.darf(ich, 3)
    if S.cfg.get("geraet"):
        raise _fehler(404, "Das Archiv gibt es nur am Server.")
    d = S.db()
    if m == "GET":
        if not was:
            return h.antwort(200, stand(d))
        if was == "liste":
            return h.antwort(200, liste(d, g("q")[:200], g("klasse"), g("nur"), min(int(g("seite") or 0), 100000) if g("seite").isdigit() or not g("seite") else 0))
        if was == "hinweis":
            return h.antwort(200, hinweis(d, ich))
        raise _fehler(404, "Unbekannt.")
    if m != "POST":
        raise _fehler(405, "Nicht erlaubt.")
    x = h.json_body(65536)
    typ, rid = x.get("typ"), str(x.get("id") or "")
    if was in ("zurueck", "sperre", "vorzeitig") and (typ not in ("satz", "datei") or not S.ID_OK.match(rid)):
        raise _fehler(400, "Ungültige Kennung.")
    if was == "bestaetigen":
        return h.antwort(200, bestaetigen(d, ich["name"], x.get("klassen"), x.get("tage"), x.get("anzahl")))
    if was == "zuruecknehmen":
        zuruecknehmen(d, ich["name"], x.get("lauf") if isinstance(x.get("lauf"), int) else 0)
    elif was == "zurueck":
        return h.antwort(200, {"anzahl": zurueck(d, ich["name"], typ, rid)})
    elif was == "sperre":
        sperren(d, ich["name"], typ, rid, x.get("grund"))
    elif was == "vorzeitig":
        return h.antwort(200, vorzeitig(d, ich["name"], typ, rid, x.get("grund")))
    elif was == "ruhe":
        S.meta_setzen("archiv_ruhe_" + str(ich["id"]), am_monat())
    elif was == "export":
        p, name = export(d, ich["name"], x.get("umfang"), x, x.get("kennwort"))
        try:
            return h.antwort_datei(p, name, "application/zip")
        finally:
            os.remove(p)
    else:
        raise _fehler(404, "Unbekannt.")
    return h.antwort(200, {"ok": True})
