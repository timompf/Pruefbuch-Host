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
