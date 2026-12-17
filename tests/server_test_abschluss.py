"""Servertests P4.2 (Auftrag 15.12.2026, Entscheidung B2, Festlegungen 2–4): Zwei Geräte schließen dieselbe Prüfung bzw. denselben Einsatz
ohne Verbindung ab → der zweite Abschluss wird am Server eine Revision mit den Ergebnissen beider Geräte (statt 409 und alles in `konflikte`).
Geprüft: beide Reihenfolgen, abweichende Melder (spätere Zeit gewinnt, Konflikt „zweiter Abschluss“), offline begonnene Revision (`sofort`)
bleibt beim bisherigen Ablauf, Storno weiter 409, Einsatz, doppelte Mängel („erledigt (doppelt)“, beim Eintreffen und nachträglich),
Abgleichsdatei, gekoppeltes Gerät (Senden der vorgemerkten Änderungen und Erkennung am Gerät selbst).
Aufruf: python tests/server_test_abschluss.py"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, warte

ok, fehler = 0, []
GRUND = "Zusammenführung zweier Abschlüsse"
SIG = lambda t: {"name": "T", "ts": t, "sid": t, "bild": "data:image/png;base64,AAAA"}


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


def sync(U, tok, *aend, basis_url=None):
    s, x = req(basis_url or U.host, "/api/sync", {"aenderungen": list(aend)}, tok)
    assert s == 200, (s, x)
    return x


def hol(U, tok, rid, basis_url=None):
    return req(basis_url or U.host, "/api/daten/" + rid, None, tok)[1]


def konflikte(U, rid):
    return [z for z in req(U.host, "/api/konflikte", None, U.A)[1]["liste"] if z["datensatz"] == rid]


def melder(ts, e="ok", pos=1):
    return {"e": e, "ts": ts, "pos": pos, "h": "h" + ts[-5:].replace(":", "")}


def anlegen(U, tok, rid, art="pruefung", **mehr):
    f = {"anlage": "a1", "art": "Wartung", "status": "laufend", "datum": "2026-12-10"} if art == "pruefung" else \
        {"anlage": "a1", "art": "instandsetzung", "titel": "Störung", "status": "offen", "datum": "2026-12-10"}
    f.update(mehr)
    sync(U, tok, {"id": rid, "art": art, "basis": 0, "felder": f})
    return hol(U, tok, rid)["v"]


def abschluss(rid, basis, art="pruefung", **f):
    return {"id": rid, "art": art, "basis": basis, "felder": dict({"status": "abgeschlossen"}, **f)}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    T, P, A = U.tok["tom"], U.tok["paula"], U.A

    # ---------------- A schließt ab (MG 1), B kannte den Abschluss nicht (MG 3) → Revision R02 mit beiden Ergebnissen
    v0 = anlegen(U, T, "p1")
    x = sync(U, T, abschluss("p1", v0, m_1={"1": melder("2026-12-10T10:00:00")}, tage=["2026-12-10"], abgeschlossen="2026-12-10 10:05",
                             unterschriften={"techniker": SIG("s1")}, protokoll="<p>R01 von A</p>"))
    pruefe(not x["fehler"] and "revision_zusammen" not in x["ergebnisse"][0], "erster Abschluss wie bisher", x)
    x = sync(U, P, abschluss("p1", v0, m_3={"1": melder("2026-12-10T11:00:00")}, tage=["2026-12-11"], abgeschlossen="2026-12-11 09:00",
                             unterschriften={"techniker": SIG("s2")}, protokoll="<p>von B</p>"))
    pruefe(not x["fehler"], "zweiter Abschluss wird angenommen (kein 409)", x)
    e = (x["ergebnisse"] or [{}])[0]
    pruefe(e.get("revision_zusammen") == 2, "Ergebnis trägt revision_zusammen = 2", e.get("revision_zusammen"))
    p = hol(U, A, "p1")["d"]
    pruefe(p["status"] == "abgeschlossen" and p.get("rev_nr") == 2, "Status bleibt abgeschlossen, rev_nr 2", {k: p.get(k) for k in ("status", "rev_nr")})
    pruefe(p.get("rev_alt") and p["rev_alt"][0]["nr"] == 1 and p["rev_alt"][0]["html"] == "<p>R01 von A</p>"
           and p["rev_alt"][0]["abgeschlossen"] == "2026-12-10 10:05", "rev_alt[0] = R01 mit dem Protokoll des ersten Abschlusses", p.get("rev_alt"))
    pruefe("1" in p.get("m_1", {}) and "1" in p.get("m_3", {}), "Melder MG 1 (A) und MG 3 (B) vorhanden", {k: v for k, v in p.items() if k.startswith("m_")})
    pruefe(p.get("protokoll_neu") is True and p.get("protokoll") == "<p>R01 von A</p>", "protokoll_neu gesetzt, HTML des zweiten Geräts nicht übernommen",
           {k: p.get(k) for k in ("protokoll_neu", "protokoll")})
    lg = (p.get("rev_log") or [{}])[-1]
    pruefe(lg.get("grund") == GRUND and lg.get("nr") == 2 and lg.get("von") == "Paula Projekt" and "MG 3: 1 Melder vom zweiten Gerät" in lg.get("bem", ""),
           "rev_log: Grund, Nummer, Konto des zweiten Geräts, Kurzfassung", lg)
    pruefe(p.get("tage") == ["2026-12-10", "2026-12-11"] and p.get("abgeschlossen") == "2026-12-11 09:00", "tage vereinigt, spätere Abschlusszeit", [p.get("tage"), p.get("abgeschlossen")])
    pruefe(p.get("unterschriften", {}).get("techniker", {}).get("sid") == "s2", "Unterschrift des zweiten Geräts gilt")
    pruefe(p.get("kette_vermerk", {}).get("art") == "zusammengeführt", "Vermerk zur Prüfkette", p.get("kette_vermerk"))
    k = konflikte(U, "p1")
    pruefe([z["feld"] for z in k] == ["unterschriften"] and json.loads(k[0]["verworfen"])["techniker"]["sid"] == "s1",
           "nur die Unterschrift des ersten Abschlusses als Konflikt (normaler Abgleich), keine Scheinkonflikte der zusammengeführten Felder", k)
    # derselbe Abschluss noch einmal (Wiederholung nach verlorener Antwort): keine weitere Revision
    v_vor = hol(U, A, "p1")["v"]
    x = sync(U, P, abschluss("p1", v0, m_3={"1": melder("2026-12-10T11:00:00")}, tage=["2026-12-11"], abgeschlossen="2026-12-11 09:00",
                             unterschriften={"techniker": SIG("s2")}, protokoll="<p>R01 von A</p>"))
    p = hol(U, A, "p1")["d"]
    pruefe(p.get("rev_nr") == 2 and len(p.get("rev_alt") or []) == 1, "wiederholt gesendeter Abschluss ohne neue Werte: keine dritte Fassung", [x, p.get("rev_nr")])
    pruefe(hol(U, A, "p1")["v"] == v_vor, "… und kein neuer Stand (nichts geschrieben)", [v_vor, hol(U, A, "p1")["v"]])
    x = sync(U, T, abschluss("p1", v0, m_1={"1": melder("2026-12-10T10:00:00")}, tage=["2026-12-10"], abgeschlossen="2026-12-10 10:05",
                             unterschriften={"techniker": SIG("s1")}, protokoll="<p>R01 von A</p>"))
    p = hol(U, A, "p1")["d"]
    pruefe(p.get("rev_nr") == 2, "auch die Wiederholung des ersten Abschlusses legt keine Fassung an", [x, p.get("rev_nr")])

    # ---------------- umgekehrte Reihenfolge: B zuerst, dann A
    v0 = anlegen(U, T, "p2")
    sync(U, P, abschluss("p2", v0, m_3={"1": melder("2026-12-10T11:00:00")}, protokoll="<p>R01 von B</p>", unterschriften={"techniker": SIG("s3")}))
    x = sync(U, T, abschluss("p2", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>von A</p>", unterschriften={"techniker": SIG("s4")}))
    p = hol(U, A, "p2")["d"]
    pruefe(not x["fehler"] and x["ergebnisse"][0].get("revision_zusammen") == 2 and p["rev_nr"] == 2 and "1" in p["m_1"] and "1" in p["m_3"]
           and p["rev_alt"][0]["html"] == "<p>R01 von B</p>" and p["rev_log"][-1]["von"] == "Tom Tech", "umgekehrte Reihenfolge: ebenso eine Revision mit beiden Ergebnissen", p)
    pos = sorted((v["pos"], k + "/" + n) for k in ("m_1", "m_3") for n, v in p.get(k, {}).items())
    pruefe([x_[1] for x_ in pos] == ["m_1/1", "m_3/1"] and [x_[0] for x_ in pos] == [1, 2], "pos nach Zeit neu durchgezählt", pos)

    # ---------------- gleicher Melder verschieden → spätere Zeit gewinnt, Konflikt „zweiter Abschluss“
    v0 = anlegen(U, T, "p3")
    sync(U, T, abschluss("p3", v0, m_1={"1": melder("2026-12-10T10:00:00", "ok"), "2": melder("2026-12-10T10:01:00", "ok", 2)}))
    x = sync(U, P, abschluss("p3", v0, m_1={"1": melder("2026-12-10T12:00:00", "mangel")}, punkte={"akku": {"e": "Defekt"}}))
    p = hol(U, A, "p3")["d"]
    pruefe(p["m_1"]["1"]["e"] == "mangel" and p["m_1"]["2"]["e"] == "ok", "spätere Zeit gewinnt, übrige Melder bleiben", p["m_1"])
    k = konflikte(U, "p3")
    pruefe(len(k) == 1 and k[0]["feld"] == "m_1" and k[0]["von"] == "zweiter Abschluss" and json.loads(k[0]["verworfen"]) == {"1": melder("2026-12-10T10:00:00", "ok")}
           and json.loads(k[0]["behalten"])["1"]["e"] == "mangel", "Konflikt je Melder-Nr. mit von = „zweiter Abschluss“", k)
    pruefe("1 abweichendes Ergebnis (siehe Konflikte)" in p["rev_log"][-1]["bem"], "Kurzfassung nennt die Abweichung", p["rev_log"][-1])

    # ---------------- B mit eigener Revision (offline begonnen und abgeschlossen, „sofort“) → bisheriger Ablauf (R6: auch mit Basis 0)
    v0 = anlegen(U, T, "p4")
    sync(U, T, abschluss("p4", v0, unterschriften={"techniker": SIG("s5")}, protokoll="<p>R01</p>", bem="eins"))
    x = sync(U, T, abschluss("p4", 0, rev={"grund": "Korrektur eines Eingabefehlers", "fertig": True, "html": "<p>R01</p>"}, bem="zwei",
                             unterschriften={"techniker": SIG("s6")}, protokoll="<p>R02</p>"))
    p = hol(U, A, "p4")["d"]
    pruefe(not x["fehler"] and "revision_zusammen" not in x["ergebnisse"][0] and p["rev_nr"] == 2 and p["rev_log"][-1]["grund"] == "Korrektur eines Eingabefehlers"
           and not p.get("protokoll_neu") and p["bem"] == "zwei" and p.get("rev") is None, "offline Revision (sofort): normale Revision, keine Zusammenführung", [x, p])
    x = sync(U, T, abschluss("p4", 0, rev={"grund": "Korrektur eines Eingabefehlers", "fertig": True}, bem="drei", unterschriften={"techniker": SIG("s6")}))
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and "neue Unterschrift" in x["fehler"][0]["fehler"], "offline Revision ohne neue Unterschrift: weiter 409", x)

    # ---------------- stornierte Prüfung → weiterhin 409
    v0 = anlegen(U, T, "p5")
    sync(U, T, abschluss("p5", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    sync(U, A, {"id": "p5", "art": "pruefung", "basis": 0, "felder": {"storno": {"grund": "falsche Anlage"}}})
    x = sync(U, P, abschluss("p5", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    p = hol(U, A, "p5")["d"]
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and not p.get("rev_nr") and "m_3" not in p, "stornierte Prüfung: 409 wie bisher", [x, p])
    pruefe(any(z["feld"] == "m_3" for z in konflikte(U, "p5")), "… Felder als Konflikt aufgehoben")

    # ---------------- Einsatz (Festlegung 4)
    v0 = anlegen(U, T, "e1", "einsatz")
    sync(U, T, abschluss("e1", v0, "einsatz", arbeiten="Melder getauscht", unterschriften={"techniker": SIG("s7")}, protokoll="<p>E R01</p>"))
    x = sync(U, P, abschluss("e1", v0, "einsatz", arbeiten="Melder getauscht, Linie gemessen", tage=["2026-12-11"], unterschriften={"techniker": SIG("s8")}, protokoll="<p>E B</p>"))
    e = hol(U, A, "e1")["d"]
    pruefe(not x["fehler"] and x["ergebnisse"][0].get("revision_zusammen") == 2 and e["rev_nr"] == 2 and e["rev_alt"][0]["html"] == "<p>E R01</p>"
           and e["rev_log"][-1]["grund"] == GRUND and e.get("protokoll_neu") is True and e["status"] == "abgeschlossen", "Einsatz: zweiter Abschluss wird Revision", [x, e])

    # ---------------- IBN: Hinweis auf Anlagendaten (Festlegung 2)
    v0 = anlegen(U, T, "p6", art="pruefung")
    sync(U, T, {"id": "p6", "art": "pruefung", "basis": 0, "felder": {"art": "Inbetriebnahme"}})
    v0 = hol(U, T, "p6")["v"]
    sync(U, T, abschluss("p6", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    sync(U, P, abschluss("p6", v0, m_2={"1": melder("2026-12-10T11:00:00")}))
    p = hol(U, A, "p6")["d"]
    pruefe(p.get("rev_nr") == 2 and p["rev_log"][-1]["bem"].endswith(" Anlagendaten aus zwei Abschlüssen – bitte prüfen"), "IBN: Hinweis auf die Anlagendaten", p.get("rev_log"))

    # ---------------- doppelte Mängel (Festlegung 3): markiert, nicht gelöscht
    mg = lambda mid, txt="Melder 1/2 verschmutzt", pid="p1": {"id": mid, "art": "mangel", "basis": 0,
                                                             "felder": {"anlage": "a1", "pruefung": pid, "bezug": {"typ": "melder", "mg": 1, "nr": 2}, "text": txt, "status": "offen", "art": "Defekt"}}
    sync(U, T, mg("mA"))
    x = sync(U, P, mg("mB"), mg("mC", "anderer Text"))
    d = {e["id"]: e["d"] for e in x["ergebnisse"]}
    pruefe(d["mB"].get("doppelt") == "mA" and d["mB"].get("status") == "erledigt (doppelt)", "zweiter gleicher Mangel: doppelt + „erledigt (doppelt)“", d["mB"])
    pruefe(not d["mC"].get("doppelt") and d["mC"]["status"] == "offen", "anderer Text bleibt offen", d["mC"])
    ma, mb = hol(U, A, "mA"), hol(U, A, "mB")
    pruefe(ma["d"]["status"] == "offen" and not ma["d"].get("doppelt") and not ma.get("weg") and not mb.get("weg"), "keiner gelöscht, der erste bleibt offen", [ma, mb])
    # nachträglich: zwei gleiche Mängel lagen schon vor (Stand vor P4.2) – beim Zusammenführen wird der spätere markiert
    v0 = anlegen(U, T, "p7")
    c = U.hostdb()
    try:
        for i, mid in enumerate(("mX", "mY")):
            v = c.execute("SELECT MAX(v) FROM daten").fetchone()[0] + 1
            dd = {"anlage": "a1", "pruefung": "p7", "bezug": {"typ": "gruppe", "mg": 4}, "text": "Gruppe 4 Störung", "status": "offen"}
            c.execute("INSERT INTO daten(id,art,d,v,fv,weg,anlage,von,zeit) VALUES(?,?,?,?,?,0,'a1','Test','2026-12-10')",
                      (mid, "mangel", json.dumps(dd), v, json.dumps({k: v for k in dd})))
        c.execute("UPDATE meta SET v=? WHERE k='seq'", (str(v),)) if c.execute("SELECT 1 FROM meta WHERE k='seq'").fetchone() else None
        c.commit()
    finally:
        c.close()
    sync(U, T, abschluss("p7", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    sync(U, P, abschluss("p7", v0, m_2={"1": melder("2026-12-10T11:00:00")}))
    mx, my = hol(U, A, "mX")["d"], hol(U, A, "mY")["d"]
    pruefe(not mx.get("doppelt") and my.get("doppelt") == "mX" and my.get("status") == "erledigt (doppelt)", "beim Zusammenführen nachträglich markiert", [mx, my])

    # ---------------- einfache Felder (Fix-Runde 1): normaler Abgleich – abweichender Wert des ersten Abschlusses als Konflikt
    v0 = anlegen(U, T, "p13")
    sync(U, T, abschluss("p13", v0, m_1={"1": melder("2026-12-10T10:00:00")}, bem="Bemerkung A"))
    x = sync(U, P, abschluss("p13", v0, m_3={"1": melder("2026-12-10T11:00:00")}, bem="Bemerkung B"))
    p, k = hol(U, A, "p13")["d"], konflikte(U, "p13")
    pruefe(p.get("rev_nr") == 2 and len(k) == 1 and k[0]["feld"] == "bem" and json.loads(k[0]["verworfen"]) == "Bemerkung A" and json.loads(k[0]["behalten"]) == "Bemerkung B"
           and k[0]["von"] == "Paula Projekt", "bem verschieden: genau ein Konflikt, Wert des ersten Abschlusses nachvollziehbar", [p.get("bem"), k])
    v0 = anlegen(U, T, "e2", "einsatz")
    sync(U, T, abschluss("e2", v0, "einsatz", arbeiten="Akku getauscht"))
    x = sync(U, P, abschluss("e2", v0, "einsatz", arbeiten="Akku getauscht, Ladespannung gemessen", tage=["2026-12-11"]))
    e, k = hol(U, A, "e2")["d"], konflikte(U, "e2")
    pruefe(e.get("rev_nr") == 2 and len(k) == 1 and k[0]["feld"] == "arbeiten" and json.loads(k[0]["verworfen"]) == "Akku getauscht",
           "Einsatz: arbeiten verschieden → genau ein Konflikt", [e.get("arbeiten"), k])

    # ---------------- Konto ohne die Tätigkeit: 403, Felder in den Konflikten (Fix-Runde 1)
    v0 = anlegen(U, T, "p12")
    sync(U, T, abschluss("p12", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    s, _ = req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {"taetig": ["instandsetzung"], "taetigV": 2}}, A, "PUT")
    x = sync(U, P, abschluss("p12", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    p = hol(U, A, "p12")["d"]
    pruefe(s == 200 and x["fehler"] and x["fehler"][0]["code"] == 403 and not p.get("rev_nr") and "m_3" not in p
           and any(z["feld"] == "m_3" for z in konflikte(U, "p12")), "ohne Tätigkeit „Wartung“: 403, Ergebnisse in den Konflikten", [x, p.get("rev_nr")])
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {}}, A, "PUT")

    # ---------------- Fix P4, Befund 1: der zweite Abschluss braucht das Recht „revision“ (basis und Kennzeichen kommen vom Client)
    v0 = anlegen(U, T, "p16")
    sync(U, T, abschluss("p16", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    s, _ = req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {"taetig": ["wartung"], "taetigV": 2}}, A, "PUT")
    x = sync(U, P, abschluss("p16", 0, m_3={"1": melder("2026-12-10T11:00:00")}))
    p = hol(U, A, "p16")["d"]
    pruefe(s == 200 and x["fehler"] and x["fehler"][0]["code"] == 403 and not p.get("rev_nr") and "m_3" not in p and not p.get("protokoll_neu")
           and any(z["feld"] == "m_3" for z in konflikte(U, "p16")), "nur Tätigkeit „Wartung“ (ohne „Revision“): zweiter Abschluss 403, Felder in den Konflikten", [x, p.get("rev_nr")])
    x = sync(U, P, {"id": "p16", "art": "pruefung", "basis": 0, "felder": {"protokoll": "<p>fremd</p>", "protokoll_neu": None}})
    pruefe(x["fehler"] and hol(U, A, "p16")["d"].get("protokoll") == "<p>R01</p>", "… und kann das Protokoll danach nicht ersetzen", x)
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {}}, A, "PUT")
    # Kennzeichen zweiterAbschluss vom Browser (kein gekoppeltes Gerät) wird ignoriert: Gerät kannte den Abschluss → 409 wie bisher
    v0 = anlegen(U, T, "p17")
    sync(U, T, abschluss("p17", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    a = abschluss("p17", hol(U, A, "p17")["v"], m_3={"1": melder("2026-12-10T11:00:00")})
    a["zweiterAbschluss"] = True
    x = sync(U, P, a)
    p = hol(U, A, "p17")["d"]
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and not p.get("rev_nr") and "m_3" not in p, "Browser mit Kennzeichen zweiterAbschluss: ignoriert, 409", [x, p.get("rev_nr")])

    # ---------------- Lastenheft 16.12.2026 (5.0): Prüfung ohne gespeichertes Protokoll (Protokoll ist das Dokument „pruefprotokoll“)
    v0 = anlegen(U, T, "lh5a")
    sync(U, T, abschluss("lh5a", v0, unterschriften={"techniker": SIG("s31")}))
    sync(U, P, abschluss("lh5a", v0, m_3={"1": melder("2026-12-10T12:00:00")}, unterschriften={"techniker": SIG("s32")}))
    p = hol(U, A, "lh5a")["d"]
    pruefe(p.get("rev_nr") == 2 and p.get("protokoll_neu") is True and not p.get("protokoll"), "ohne Protokoll: zweiter Abschluss wird Revision, protokoll_neu gesetzt", {k: p.get(k) for k in ("rev_nr", "protokoll_neu", "protokoll")})
    x = sync(U, T, {"id": "lh5a", "art": "pruefung", "basis": v0, "felder": {"protokoll_neu": None}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and hol(U, A, "lh5a")["d"].get("protokoll_neu") is True, "nur protokoll_neu: None mit älterer Basis → 409", x)
    x = sync(U, T, {"id": "lh5a", "art": "pruefung", "basis": hol(U, T, "lh5a")["v"], "felder": {"protokoll_neu": None, "bem": "nebenbei"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and hol(U, A, "lh5a")["d"].get("bem") != "nebenbei", "weitere Felder neben protokoll_neu → 409", x)
    s_, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "lh5d", "art": "dokument", "basis": 0, "felder": {"anlage": "a1", "pruefung": "lh5a", "art": "pruefprotokoll", "titel": "Prüf- und Wartungsprotokoll",
                                                                                     "rev": 2, "bloecke": [{"art": "html", "html": "<p>R02</p>"}], "vorher": "d30"}}]}, T)
    pruefe(s_ == 200 and not x["fehler"] and hol(U, A, "lh5d")["d"].get("rev") == 2, "neuer Stand des Dokuments zur Revision wird angenommen", x)
    x = sync(U, T, {"id": "lh5a", "art": "pruefung", "basis": hol(U, T, "lh5a")["v"], "felder": {"protokoll_neu": None}})
    pruefe(not x["fehler"] and hol(U, A, "lh5a")["d"].get("protokoll_neu") is None, "nur protokoll_neu: None mit aktueller Basis angenommen (Prüfung ohne Protokoll)", x)
    x = sync(U, T, {"id": "lh5b", "art": "pruefung", "basis": 0, "felder": {"anlage": "a1", "art": "Wartung", "status": "laufend", "datum": "2026-12-10"}})
    v = hol(U, T, "lh5b")["v"]; sync(U, T, abschluss("lh5b", v, unterschriften={"techniker": SIG("s41")}, protokoll="<p>R01</p>")); sync(U, P, abschluss("lh5b", v, m_3={"1": melder("2026-12-10T12:30:00")}, unterschriften={"techniker": SIG("s42")}))
    x = sync(U, T, {"id": "lh5b", "art": "pruefung", "basis": hol(U, T, "lh5b")["v"], "felder": {"protokoll_neu": None}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and hol(U, A, "lh5b")["d"].get("protokoll_neu") is True, "mit gespeichertem Protokoll braucht es das neue HTML → 409", x)

    # ---------------- Fix P4, Befund 2b: ersetzte Unterschriften (sig_frueher) zählen in einer späteren Revision nicht als neu
    v0 = anlegen(U, T, "p18")
    sync(U, T, abschluss("p18", v0, unterschriften={"techniker": SIG("s21")}, protokoll="<p>R01</p>"))
    sync(U, P, abschluss("p18", v0, m_3={"1": melder("2026-12-10T11:00:00")}, unterschriften={"techniker": SIG("s22")}))
    p = hol(U, A, "p18")["d"]
    pruefe(p.get("rev_nr") == 2 and "s21" in (p.get("sig_frueher") or []), "zweiter Abschluss merkt die ersetzte Unterschrift in sig_frueher", p.get("sig_frueher"))
    # M1: neu erzeugtes Protokoll nur, wenn das Gerät den Stand mit protokoll_neu kannte
    x = sync(U, T, {"id": "p18", "art": "pruefung", "basis": v0, "felder": {"protokoll": "<p>alt</p>", "protokoll_neu": None}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and hol(U, A, "p18")["d"].get("protokoll_neu") is True, "M1: Neuerzeugung mit älterer Basis → 409", x)
    x = sync(U, T, {"id": "p18", "art": "pruefung", "basis": hol(U, T, "p18")["v"], "felder": {"protokoll": "<p>R02</p>", "protokoll_neu": None}})
    pruefe(not x["fehler"] and hol(U, A, "p18")["d"].get("protokoll_neu") is None, "M1: mit aktueller Basis angenommen", x)
    x = sync(U, T, {"id": "p18", "art": "pruefung", "basis": hol(U, T, "p18")["v"], "felder": {"status": "laufend", "rev": {"grund": "Nachprüfung", "html": "<p>R02</p>"}}})
    pruefe(not x["fehler"] and hol(U, A, "p18")["d"].get("rev"), "Revision begonnen", x)
    x = sync(U, T, {"id": "p18", "art": "pruefung", "basis": hol(U, T, "p18")["v"], "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("s21")},
                                                                                         "rev": {"nr": 3, "grund": "Nachprüfung", "html": "<p>R02</p>", "fertig": True}}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and "neue Unterschrift" in x["fehler"][0]["fehler"] and hol(U, A, "p18")["d"].get("rev_nr") == 2,
           "Revision mit der Unterschrift aus R01 → Abschluss abgelehnt", x)
    x = sync(U, T, {"id": "p18", "art": "pruefung", "basis": hol(U, T, "p18")["v"], "felder": {"status": "abgeschlossen", "unterschriften": {"techniker": SIG("s23")},
                                                                                         "rev": {"nr": 3, "grund": "Nachprüfung", "html": "<p>R02</p>", "fertig": True}}})
    pruefe(not x["fehler"] and hol(U, A, "p18")["d"].get("rev_nr") == 3, "… mit neuer Unterschrift R03", x)

    # ---------------- M1: weiterer Abschluss, solange protokoll_neu gesetzt ist → vorige Fassung „nicht erzeugt“ statt des HTML von R01
    v0 = anlegen(U, T, "p19")
    sync(U, T, abschluss("p19", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    sync(U, P, abschluss("p19", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    x = sync(U, A, abschluss("p19", v0, m_5={"1": melder("2026-12-10T12:00:00")}))
    p = hol(U, A, "p19")["d"]
    ra = p.get("rev_alt") or []
    pruefe(not x["fehler"] and p.get("rev_nr") == 3 and len(ra) == 2 and ra[0]["html"] == "<p>R01</p>" and ra[1]["nr"] == 2 and ra[1]["html"] == ""
           and ra[1].get("nicht_erzeugt") is True and p.get("protokoll_neu") is True, "M1: R02 nie erzeugt → rev_alt mit nicht_erzeugt statt HTML von R01", ra)

    # ---------------- M6: wiederholter erster Abschluss nach dem zweiten → keine Schein-R03
    v0 = anlegen(U, T, "p15")
    erst = abschluss("p15", v0, m_1={"1": melder("2026-12-10T10:00:00", "ok")}, unterschriften={"techniker": SIG("s30")}, protokoll="<p>R01</p>")
    sync(U, T, erst)
    sync(U, P, abschluss("p15", v0, m_1={"1": melder("2026-12-10T12:00:00", "mangel")}, unterschriften={"techniker": SIG("s31")}))
    n_k = len(konflikte(U, "p15"))
    x = sync(U, T, erst)
    p = hol(U, A, "p15")["d"]
    pruefe(not x["fehler"] and p.get("rev_nr") == 2 and len(konflikte(U, "p15")) == n_k, "M6: Wiederholung des ersten Abschlusses → keine R03, keine neuen Konflikte",
           [x, p.get("rev_nr"), konflikte(U, "p15")])

    # ---------------- M5: Mangelstatus „erledigt (doppelt)“ vom Client nur mit dem Recht „Mängel abstellen“
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {"taetig": ["wartung"], "taetigV": 2}}, A, "PUT")
    mgP = lambda mid, txt: {"id": mid, "art": "mangel", "basis": 0, "felder": {"anlage": "a1", "pruefung": "p15", "bezug": {"typ": "melder", "mg": 1, "nr": 1}, "text": txt, "status": "offen", "art": "Defekt"}}
    sync(U, T, mgP("mD", "Melder 1/1 Kappe fehlt"))
    x = sync(U, P, mgP("mE", "Melder 1/1 Kappe fehlt"))
    pruefe(not x["fehler"] and x["ergebnisse"][0]["d"].get("status") == "erledigt (doppelt)", "M5: vom Server gesetzt – auch ohne das Recht", x)
    x = sync(U, P, mgP("mF", "anderer Mangel"))
    x = sync(U, P, {"id": "mF", "art": "mangel", "basis": hol(U, P, "mF")["v"], "felder": {"status": "erledigt (doppelt)"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 403 and hol(U, A, "mF")["d"]["status"] == "offen", "M5: vom Client ohne „Mängel abstellen“ → 403", x)
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {}}, A, "PUT")
    x = sync(U, P, {"id": "mF", "art": "mangel", "basis": hol(U, P, "mF")["v"], "felder": {"status": "erledigt (doppelt)"}})
    pruefe(not x["fehler"], "M5: mit dem Recht angenommen", x)

    # ---------------- Abgleichsdatei: derselbe Ablauf
    v0 = anlegen(U, T, "p8")
    sync(U, T, abschluss("p8", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    s, x = req(U.host, "/api/abgleichsdatei", {"art": "abgleichsdatei", "von": "Paulas Tablet", "aenderungen": [abschluss("p8", v0, m_5={"1": melder("2026-12-10T11:00:00")})]}, P)
    p = hol(U, A, "p8")["d"]
    pruefe(s == 200 and not x["fehler"] and p.get("rev_nr") == 2 and "m_5" in p and "m_1" in p and p["rev_log"][-1]["grund"] == GRUND, "Abgleichsdatei: zweiter Abschluss wird Revision", [s, x, p.get("rev_nr")])

    # ---------------- gekoppeltes Gerät: offline Ergebnisse und Abschluss in einzelnen Änderungen, A schließt am Server ab
    GT = U.koppeln("g1", "tom")
    v0 = anlegen(U, A, "p9")
    pruefe(warte(lambda: hol(U, GT, "p9", U.url("g1")).get("d", {}).get("status") == "laufend"), "Gerät hat die Prüfung")
    U.stopp("host")
    vg = hol(U, GT, "p9", U.url("g1"))["v"]
    sync(U, GT, {"id": "p9", "art": "pruefung", "basis": vg, "felder": {"m_7": {"1": melder("2026-12-10T11:00:00")}}}, basis_url=U.url("g1"))
    vg = hol(U, GT, "p9", U.url("g1"))["v"]
    sync(U, GT, {"id": "p9", "art": "pruefung", "basis": vg, "felder": {"m_7": {"1": melder("2026-12-10T11:00:00"), "2": melder("2026-12-10T11:01:00", pos=2)}}}, basis_url=U.url("g1"))
    vg = hol(U, GT, "p9", U.url("g1"))["v"]
    sync(U, GT, abschluss("p9", vg, unterschriften={"techniker": SIG("g1")}, protokoll="<p>vom Gerät</p>"), basis_url=U.url("g1"))
    U.stopp("g1")
    U.start_host(); U.admin_neu()
    sync(U, U.A, abschluss("p9", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01 am Server</p>"))
    U.start_geraet("g1"); GT = U.anmelden("g1", "tom")
    pruefe(warte(lambda: hol(U, U.A, "p9")["d"].get("rev_nr") == 2, 60), "gekoppeltes Gerät: Abschluss wird am Server Revision R02", hol(U, U.A, "p9")["d"])
    p = hol(U, U.A, "p9")["d"]
    pruefe(set(p.get("m_7", {})) == {"1", "2"} and "1" in p.get("m_1", {}) and p["rev_alt"][0]["html"] == "<p>R01 am Server</p>" and p.get("protokoll_neu") is True,
           "… mit den Ergebnissen beider Seiten", p)
    pruefe(not konflikte(U, "p9"), "… ohne abgelegte Konflikte (nichts abgelehnt)", konflikte(U, "p9"))
    pruefe(warte(lambda: hol(U, GT, "p9", U.url("g1"))["d"].get("rev_nr") == 2 and req(U.url("g1"), "/geraet/status")[1]["offen"] == 0, 30),
           "Gerät übernimmt die Fassung des Servers", hol(U, GT, "p9", U.url("g1"))["d"])
    # Erkennung am Gerät selbst: das Gerät kennt den Abschluss schon, die Oberfläche sendet mit älterem Stand
    v0 = anlegen(U, U.A, "p10")
    pruefe(warte(lambda: hol(U, GT, "p10", U.url("g1")).get("d", {}).get("status") == "laufend"), "Gerät hat p10")
    vg = hol(U, GT, "p10", U.url("g1"))["v"]
    sync(U, U.A, abschluss("p10", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    pruefe(warte(lambda: hol(U, GT, "p10", U.url("g1"))["d"].get("status") == "abgeschlossen"), "Gerät kennt den Abschluss")
    x = sync(U, GT, abschluss("p10", vg, m_8={"1": melder("2026-12-10T11:00:00")}), basis_url=U.url("g1"))
    pruefe(not x["fehler"] and x["ergebnisse"][0].get("revision_zusammen") == 2, "Gerät: Revision schon lokal", x)
    pruefe(warte(lambda: hol(U, U.A, "p10")["d"].get("rev_nr") == 2 and "m_8" in hol(U, U.A, "p10")["d"], 60), "… und am Server ebenso", hol(U, U.A, "p10")["d"])
    pruefe(not konflikte(U, "p10"), "… ohne abgelegte Konflikte", konflikte(U, "p10"))
    # derselbe Abschluss noch einmal (Wiederholung ohne Neues, Fix-Runde 1): am Gerät nichts Neues, am Server kein 409, keine Konflikte
    ab0 = int(U.meta("g1", "hub_abgelehnt") or 0)
    x = sync(U, GT, abschluss("p10", vg, m_8={"1": melder("2026-12-10T11:00:00")}), basis_url=U.url("g1"))
    pruefe(not x["fehler"], "Wiederholung am Gerät angenommen", x)
    pruefe(warte(lambda: req(U.url("g1"), "/geraet/status")[1]["offen"] == 0, 30), "Wiederholung gesendet")
    pruefe(int(U.meta("g1", "hub_abgelehnt") or 0) == ab0 and not konflikte(U, "p10") and hol(U, U.A, "p10")["d"].get("rev_nr") == 2,
           "Wiederholung: kein 409, keine Konflikte, keine dritte Fassung", [U.meta("g1", "hub_abgelehnt"), konflikte(U, "p10")])
    # K1.3: abweichender Melder, am Gerät erkannt → Konflikt „zweiter Abschluss“ am Gerät; nach der Weitergabe führt ihn der Server – am Gerät erledigt
    v0 = anlegen(U, U.A, "p34")
    pruefe(warte(lambda: hol(U, GT, "p34", U.url("g1")).get("d", {}).get("status") == "laufend"), "Gerät hat p34")
    vg = hol(U, GT, "p34", U.url("g1"))["v"]
    sync(U, U.A, abschluss("p34", v0, m_1={"1": melder("2026-12-10T10:00:00", "ok")}, protokoll="<p>R01</p>"))
    pruefe(warte(lambda: hol(U, GT, "p34", U.url("g1"))["d"].get("status") == "abgeschlossen"), "Gerät kennt den Abschluss von p34")
    def gk(alle=False):
        c = U.db("g1")
        try:
            return c.execute("SELECT id FROM g_konflikte WHERE datensatz='p34' AND von='zweiter Abschluss'" + ("" if alle else " AND erledigt=0")).fetchall()
        finally:
            c.close()
    x = sync(U, GT, abschluss("p34", vg, m_1={"1": melder("2026-12-10T11:00:00", "mangel")}), basis_url=U.url("g1"))
    pruefe(x["ergebnisse"][0].get("revision_zusammen") == 2 and len(gk(True)) == 1, "p34: am Gerät zusammengeführt, Konflikt am Gerät abgelegt", [x, gk(True)])
    pruefe(warte(lambda: req(U.url("g1"), "/geraet/status")[1]["offen"] == 0, 30), "p34 gesendet")
    sk = [z for z in konflikte(U, "p34") if z.get("von") == "zweiter Abschluss"]
    pruefe(len(sk) == 1 and not gk(), "K1.3: Konflikt „zweiter Abschluss“ einmal am Server, am Gerät nach der Weitergabe erledigt (nicht doppelt)", [sk, gk()])
    # P4.3 am Gerät: das Gerät hat die Revision lokal angelegt (protokoll_neu), erzeugt das Protokoll neu und sendet es – lokal und am Server 200
    pruefe(hol(U, GT, "p10", U.url("g1"))["d"].get("protokoll_neu") is True, "Gerät: protokoll_neu lokal gesetzt")
    ab1 = int(U.meta("g1", "hub_abgelehnt") or 0)
    x = sync(U, GT, {"id": "p10", "art": "pruefung", "basis": hol(U, GT, "p10", U.url("g1"))["v"], "felder": {"protokoll": "<p>R02 vom Gerät</p>", "protokoll_neu": None}}, basis_url=U.url("g1"))
    pruefe(not x["fehler"], "Gerät: neu erzeugtes Protokoll lokal angenommen", x)
    pruefe(warte(lambda: req(U.url("g1"), "/geraet/status")[1]["offen"] == 0, 30), "… gesendet")
    ps = hol(U, U.A, "p10")["d"]
    pg = hol(U, GT, "p10", U.url("g1"))["d"]
    pruefe(int(U.meta("g1", "hub_abgelehnt") or 0) == ab1 and ps.get("protokoll") == "<p>R02 vom Gerät</p>" and ps.get("protokoll_neu") is None and pg.get("protokoll_neu") is None,
           "… am Server kein 409, protokoll_neu auf beiden Seiten weg", [U.meta("g1", "hub_abgelehnt"), ps.get("protokoll_neu"), pg.get("protokoll_neu")])
    # und ohne protokoll_neu lokal bleibt die Sperre am Gerät
    x = sync(U, GT, {"id": "p10", "art": "pruefung", "basis": hol(U, GT, "p10", U.url("g1"))["v"], "felder": {"protokoll": "<p>nochmal</p>", "protokoll_neu": None}}, basis_url=U.url("g1"))
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "Gerät: ohne protokoll_neu → 409 wie bisher", x)
    # M7: Server hat das Protokoll inzwischen selbst neu erzeugt → 409 auf {protokoll, protokoll_neu: None} zählt am Gerät nicht als abgelehnt
    v0 = anlegen(U, U.A, "p20")
    sync(U, T, abschluss("p20", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    sync(U, P, abschluss("p20", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    pruefe(warte(lambda: hol(U, GT, "p20", U.url("g1")).get("d", {}).get("protokoll_neu") is True, 30), "M7: Gerät kennt protokoll_neu")
    U.stopp("host")
    x = sync(U, GT, {"id": "p20", "art": "pruefung", "basis": hol(U, GT, "p20", U.url("g1"))["v"], "felder": {"protokoll": "<p>vom Gerät</p>", "protokoll_neu": None}}, basis_url=U.url("g1"))
    pruefe(not x["fehler"], "M7: Gerät erzeugt ohne Verbindung neu", x)
    U.stopp("g1")
    U.start_host(); U.admin_neu()
    x = sync(U, U.A, {"id": "p20", "art": "pruefung", "basis": hol(U, U.A, "p20")["v"], "felder": {"protokoll": "<p>am Server</p>", "protokoll_neu": None}})
    pruefe(not x["fehler"], "M7: am Server zuerst neu erzeugt", x)
    ab2, hw2 = int(U.meta("g1", "hub_abgelehnt") or 0), U.meta("g1", "hub_hinweis")
    U.start_geraet("g1"); GT = U.anmelden("g1", "tom")
    pruefe(warte(lambda: req(U.url("g1"), "/geraet/status")[1]["offen"] == 0 and hol(U, GT, "p20", U.url("g1"))["d"].get("protokoll") == "<p>am Server</p>", 60),
           "M7: Gerät übernimmt das Protokoll des Servers", hol(U, GT, "p20", U.url("g1"))["d"])
    pruefe(int(U.meta("g1", "hub_abgelehnt") or 0) == ab2 and U.meta("g1", "hub_hinweis") == hw2, "M7: kein „Nicht übernommen“ am Gerät",
           [U.meta("g1", "hub_abgelehnt"), U.meta("g1", "hub_hinweis")])

    # ---------------- P4.3: Protokoll nach dem zweiten Abschluss neu erzeugen – Ausnahme und Sperre
    NEU = "<p>R02 neu erzeugt</p>"
    nr = lambda rid: hol(U, A, rid)["d"]
    # p1/p2 stehen nach dem zweiten Abschluss auf protokoll_neu = True
    pruefe(nr("p2").get("protokoll_neu") is True, "Ausgangslage: protokoll_neu gesetzt (p2)")
    # nur eines der beiden Felder, weitere Felder, falscher Wert → 409 (Sperre bleibt)
    for t, f in (("nur protokoll_neu: None (ohne Protokoll)", {"protokoll_neu": None}),
                 ("nur protokoll (protokoll_neu bleibt)", {"protokoll": "x"}),
                 ("protokoll + weiteres Feld (datum)", {"protokoll": "x", "protokoll_neu": None, "datum": "2026-12-12"}),
                 ("protokoll + weiteres Feld (bem)", {"protokoll": "x", "datum": "2026-12-12"}),
                 ("protokoll_neu: False statt None", {"protokoll": "x", "protokoll_neu": False}),
                 ("leeres protokoll", {"protokoll": "", "protokoll_neu": None})):
        x = sync(U, T, {"id": "p2", "art": "pruefung", "basis": hol(U, T, "p2")["v"], "felder": f})
        pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "Sperre: " + t + " → 409", x)
    p = nr("p2")
    pruefe(p.get("protokoll_neu") is True and p.get("protokoll") == "<p>R01 von B</p>", "… nichts geschrieben", {k: p.get(k) for k in ("protokoll_neu", "protokoll")})
    # Ausnahme: genau {protokoll, protokoll_neu: None}
    x = sync(U, T, {"id": "p2", "art": "pruefung", "basis": hol(U, T, "p2")["v"], "felder": {"protokoll": NEU, "protokoll_neu": None}})
    p = nr("p2")
    pruefe(not x["fehler"], "neu erzeugtes Protokoll wird angenommen (200 statt 409)", x)
    pruefe(p.get("protokoll") == NEU and p.get("protokoll_neu") is None and p["status"] == "abgeschlossen" and p["rev_nr"] == 2,
           "protokoll_neu fehlt bzw. ist None, Protokoll ersetzt, Status/Revision unverändert", {k: p.get(k) for k in ("protokoll_neu", "protokoll", "status", "rev_nr")})
    pruefe(p["rev_alt"][0]["html"] == "<p>R01 von B</p>", "R01 bleibt in rev_alt unverändert", p["rev_alt"])
    # danach ist die Ausnahme verbraucht: ohne protokoll_neu am Server → 409
    x = sync(U, T, {"id": "p2", "art": "pruefung", "basis": hol(U, T, "p2")["v"], "felder": {"protokoll": "y", "protokoll_neu": None}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409 and nr("p2")["protokoll"] == NEU, "danach (kein protokoll_neu mehr): Protokoll ändern → 409", x)
    # ohne protokoll_neu am Server von Anfang an (erster Abschluss, p4/p3) → 409
    x = sync(U, T, {"id": "p3", "art": "pruefung", "basis": hol(U, T, "p3")["v"], "felder": {"protokoll": "x"}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "ohne protokoll_neu am Server: {protokoll} → 409", x)
    x = sync(U, T, {"id": "p4", "art": "pruefung", "basis": hol(U, T, "p4")["v"], "felder": {"protokoll": "x", "protokoll_neu": None}})
    pruefe(x["fehler"] and x["fehler"][0]["code"] == 409, "ohne protokoll_neu am Server: {protokoll, protokoll_neu: None} → 409", x)
    # Einsatz ebenso
    x = sync(U, T, {"id": "e1", "art": "einsatz", "basis": hol(U, T, "e1")["v"], "felder": {"protokoll": NEU, "protokoll_neu": None}})
    e = nr("e1")
    pruefe(not x["fehler"] and e.get("protokoll") == NEU and e.get("protokoll_neu") is None, "Einsatz: neu erzeugtes Protokoll wird angenommen", [x, e.get("protokoll_neu")])
    # Konto ohne Schreibrecht / ohne Sicht: die Ausnahme umgeht die Rechte nicht
    v0 = anlegen(U, T, "p14")
    sync(U, T, abschluss("p14", v0, m_1={"1": melder("2026-12-10T10:00:00")}, protokoll="<p>R01</p>"))
    sync(U, P, abschluss("p14", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    pruefe(nr("p14").get("protokoll_neu") is True, "p14: protokoll_neu gesetzt")
    s, _ = req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {"anlagen": ["a-fremd"]}}, A, "PUT")
    x = sync(U, P, {"id": "p14", "art": "pruefung", "basis": hol(U, A, "p14")["v"], "felder": {"protokoll": NEU, "protokoll_neu": None}})
    pruefe(s == 200 and x["fehler"] and x["fehler"][0]["code"] == 403 and nr("p14").get("protokoll_neu") is True, "ohne Sicht auf die Anlage: 403, Ausnahme greift nicht", x)
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {}}, A, "PUT")

    # ---------------- K1.2 (zurückgestellt aus P4): Wiederholung nur über sig_frueher, Unterschrift als Konflikt, Storno, Rechte-Positivfall
    # B's Unterschrift kam an, die Antwort ging verloren; A schließt danach ohne Unterschrift ab; B sendet erneut mit Abschluss und neuen Ergebnissen
    v0 = anlegen(U, T, "p30")
    sync(U, P, {"id": "p30", "art": "pruefung", "basis": v0, "felder": {"unterschriften": {"techniker": SIG("s40")}}})
    sync(U, T, abschluss("p30", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    x = sync(U, P, abschluss("p30", v0, m_3={"1": melder("2026-12-10T11:00:00")}, unterschriften={"techniker": SIG("s40")}))
    p = hol(U, A, "p30")["d"]
    pruefe(p.get("rev_nr") == 2 and "1" in (p.get("m_3") or {}), "K1.2: aktuelle Unterschrift gilt nicht als Wiederholung → B's Ergebnisse als R02 zusammengeführt",
           [x, p.get("rev_nr"), p.get("m_3")])
    # gleiche Ergebnisse, andere Techniker-Unterschrift → keine Revision, aber Konflikt „unterschriften“
    v0 = anlegen(U, T, "p31")
    gleich = {"1": melder("2026-12-10T10:00:00")}
    sync(U, T, abschluss("p31", v0, m_1=gleich, unterschriften={"techniker": SIG("s41")}))
    sync(U, P, abschluss("p31", v0, m_1=gleich, unterschriften={"techniker": SIG("s42")}))
    p = hol(U, A, "p31")["d"]
    k = [z for z in konflikte(U, "p31") if z["feld"] == "unterschriften"]
    pruefe(not p.get("rev_nr") or p.get("rev_nr") == 1, "K1.2: gleiche Ergebnisse, andere Unterschrift → keine Revision", p.get("rev_nr"))
    pruefe(len(k) == 1 and k[0].get("von") == "zweiter Abschluss" and "s42" in json.dumps(k[0], ensure_ascii=False),
           "K1.2: … aber genau ein Konflikt „unterschriften“ (zweiter Abschluss) mit der verworfenen Unterschrift", k)
    sync(U, P, abschluss("p31", v0, m_1=gleich, unterschriften={"techniker": SIG("s42")}))
    pruefe(len([z for z in konflikte(U, "p31") if z["feld"] == "unterschriften"]) == 1, "K1.2: dieselbe Unterschrift noch einmal → kein zweiter Konflikt")
    # Storno während protokoll_neu → Neuerzeugung gesperrt
    v0 = anlegen(U, T, "p32")
    sync(U, T, abschluss("p32", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    sync(U, P, abschluss("p32", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    h = hol(U, A, "p32")
    sync(U, A, {"id": "p32", "art": "pruefung", "basis": h["v"], "felder": {"storno": {"grund": "falsche Anlage", "von": "Admin", "zeit": "2026-12-11"}}})
    h = hol(U, A, "p32")
    s, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "p32", "art": "pruefung", "basis": h["v"], "felder": {"protokoll": "<p>neu</p>", "protokoll_neu": None}}]}, T)
    h = hol(U, A, "p32")["d"]
    pruefe(h.get("storno") and h.get("protokoll_neu") is True and "<p>neu</p>" not in str(h.get("protokoll")),
           "K1.2: storniertes Protokoll mit protokoll_neu → Neuerzeugung abgelehnt", [s, x, h.get("protokoll_neu")])
    # eingeschränktes Konto mit „Revision“ → zweiter Abschluss wird R02
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {"taetig": ["wartung", "revision"], "taetigV": 2}}, A, "PUT")
    v0 = anlegen(U, T, "p33")
    sync(U, T, abschluss("p33", v0, m_1={"1": melder("2026-12-10T10:00:00")}))
    x = sync(U, P, abschluss("p33", v0, m_3={"1": melder("2026-12-10T11:00:00")}))
    p = hol(U, A, "p33")["d"]
    pruefe(p.get("rev_nr") == 2, "K1.2: eingeschränktes Konto mit „Wartung“ und „Revision“ → R02", [x, p.get("rev_nr")])
    req(U.host, "/api/benutzer/%s" % U.id["paula"], {"rechte": {}}, A, "PUT")

    # Mail: Protokoll mit bezug auf einen Datensatz mit protokoll_neu → 409 (Mail wird nicht gebaut)
    s, _ = req(U.host, "/api/mail/einstellungen", {"absender": "t@example.org", "server": "127.0.0.1", "port": 1, "sicherheit": "keine"}, T, "PUT")
    pruefe(s == 200, "Mail-Einstellungen gesetzt", s)
    mail = lambda bezug: req(U.host, "/api/mail/senden", {"an": "k@example.org", "betreff": "Protokoll", "text": "t", "anlage": "a1",
                                                           "protokolle": [{"bezug": bezug, "html": "<p>x</p>", "name": "P"}]}, T)
    s, x = mail("p14")
    pruefe(s == 409 and "Protokoll wird neu erstellt" in json.dumps(x, ensure_ascii=False), "senden mit bezug auf Datensatz mit protokoll_neu → 409 mit Text", [s, x])
    s, x = mail("p2")
    pruefe(not (s == 409 and "neu erstellt" in json.dumps(x, ensure_ascii=False)), "senden nach erledigtem Neuerzeugen: keine Sperre", [s, x])
    s, x = mail("gibts-nicht")
    pruefe(not (s == 409 and "neu erstellt" in json.dumps(x, ensure_ascii=False)), "senden mit unbekanntem bezug: keine Sperre", [s, x])

finally:
    U.ende()

print("\n%d ok, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("  -", f)
sys.exit(1 if fehler else 0)
