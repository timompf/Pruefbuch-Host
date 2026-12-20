"""Servertests Zeiten vor Ort und Pausieren (Liste vom 14.12.2026, Paket C, Abschluss-Review):
- Starten/Pausieren am Auftrag (nur Felder vo_<id> und pausiert) darf jedes Konto ab Stufe 1, das den Auftrag sieht – auch ohne Tätigkeit „Aufträge“
  und auch, wenn der Auftrag weitere Anlagen außerhalb der eigenen Sicht umfasst; alle anderen Felder bleiben wie bisher geschützt.
- Werte von vo_<id> und pausiert werden geprüft (400).
- „nur zugewiesene Anlagen“: offene Aufträge und offene Einsätze mit mir als Techniker machen ihre Anlagen sichtbar.
Aufruf: python tests/server_test_vorort.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def code(st, x):
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


def aend(tok, u, *a):
    return req(u.host, "/api/sync", {"aenderungen": list(a)}, tok)


VO = {"datum": "2026-12-14", "von": "07:30", "bis": "", "techniker": "Tom Tech"}


def sichtbar(u, tok, pfad="/api/sync?seit=0"):
    st, x = req(u.host, pfad, None, tok)
    return {e["id"] for e in x.get("eintraege", []) if not e.get("weg")}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    A = U.A
    # ---- (a) Techniker ohne Tätigkeit „Aufträge“
    U.sync(U.host, A, {"id": "au1", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1"], "nummer": "A-1", "titel": "Auftrag eins", "datum": "2026-12-14", "status": "Beauftragt", "techniker": "Tom Tech"}})
    st, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"taetig": ["wartung"]}}, A, "PUT")
    pruefe(st == 200, "Rechte gesetzt: nur Wartung", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_t1": VO, "pausiert": False}})
    pruefe(code(st, x) == 200, "ohne Tätigkeit „Aufträge“: Starten am Auftrag (vo_ + pausiert) erlaubt", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_t1": dict(VO, bis="16:00"), "pausiert": True}})
    pruefe(code(st, x) == 200, "ohne Tätigkeit „Aufträge“: Pausieren am Auftrag erlaubt", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"titel": "geändert"}})
    pruefe(code(st, x) == 403, "ohne Tätigkeit „Aufträge“: Titel ändern weiter verboten (403)", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_t2": VO, "titel": "geändert"}})
    pruefe(code(st, x) == 403, "vo_ zusammen mit anderem Feld: weiter verboten (403)", (st, x))
    d = U.hol(U.host, A, "au1")["d"]
    pruefe(d.get("vo_t1", {}).get("bis") == "16:00" and d.get("pausiert") is True and d.get("titel") == "Auftrag eins" and "vo_t2" not in d, "Server-Stand: Zeit erfasst, Titel unverändert", d)
    st, x = aend(U.tok["tom"], U, {"id": "auneu", "art": "auftrag", "basis": 0, "felder": {"vo_t1": VO, "pausiert": False}})
    pruefe(code(st, x) == 403, "neuer Auftrag nur mit vo_: weiter Tätigkeit „Aufträge“ nötig (403)", (st, x))

    # ---- (b) Auftrag mit zwei Anlagen, eine außerhalb der Sicht („nur zugewiesene“)
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"zugewiesen": True}}, A, "PUT")
    U.sync(U.host, A, {"id": "au2", "art": "auftrag", "basis": 0, "felder": {"anlage": "a1", "anlagen": ["a1", "a3"], "nummer": "A-2", "titel": "Zwei Anlagen", "datum": "2026-12-14", "status": "Beauftragt", "techniker": "Bob Bau"}},
           {"id": "au3", "art": "auftrag", "basis": 0, "felder": {"anlage": "a3", "anlagen": ["a3"], "nummer": "A-3", "titel": "Fremd", "datum": "2026-12-14", "status": "Beauftragt", "techniker": "Bob Bau"}})
    ids = sichtbar(U, U.tok["tom"])
    pruefe("a1" in ids and "a3" not in ids and "au2" in ids and "au3" not in ids, "Sicht: a1 und au2 ja, a3 und au3 nein", ids)
    st, x = aend(U.tok["tom"], U, {"id": "au2", "art": "auftrag", "basis": 999, "felder": {"vo_t3": VO, "pausiert": False}})
    pruefe(code(st, x) == 200, "Auftrag mit fremder zweiter Anlage: vo_ schreiben erlaubt", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au2", "art": "auftrag", "basis": 999, "felder": {"titel": "x"}})
    pruefe(code(st, x) == 403, "Auftrag mit fremder zweiter Anlage: anderes Feld weiter 403", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au3", "art": "auftrag", "basis": 999, "felder": {"vo_t4": VO, "pausiert": False}})
    pruefe(code(st, x) == 403, "unsichtbarer Auftrag: vo_ schreiben verboten (403)", (st, x))
    schlecht = [({"vo_x": "07:30"}, "vo_ keine Zuordnung"), ({"vo_x": dict(VO, datum="14.12.2026")}, "Datum falsch"), ({"vo_x": dict(VO, von="7:30")}, "Beginn falsch"),
                ({"vo_x": dict(VO, bis="25:00")}, "Ende falsch"), ({"vo_x": dict(VO, techniker=5)}, "Techniker keine Zeichenkette"), ({"vo_x": dict(VO, techniker="x" * 81)}, "Techniker zu lang"),
                ({"vo_x": dict(VO, von="")}, "Beginn leer"), ({"vo_x": dict(VO, mehr="x")}, "unbekannter Schlüssel"), ({"pausiert": "ja"}, "pausiert kein bool"),
                ({"vo_x": dict(VO, weg="ja")}, "weg kein bool"), ({"vo_x": dict(VO, weg=1)}, "weg = 1 statt true"), ({"vo_x": dict(VO, weg=False)}, "weg = false"),
                ({"vo_x": {"weg": "true"}}, "nur weg als Zeichenkette"), ({"vo_x": dict(VO, weg=True, datum="gestern")}, "gelöscht, aber Datum falsch"),
                ({"vo_x": {"weg": True, "mehr": 1}}, "gelöscht mit unbekanntem Schlüssel"), ({"vo_x": dict(VO, vorgang=5)}, "Phase keine Zeichenkette"),
                ({"vo_x": dict(VO, vorgang="x" * 65)}, "Phase zu lang"), ({"vo_x": dict(VO, vorgang="a b")}, "Phase mit unzulässigen Zeichen")]
    for f, t in schlecht:
        st, x = aend(U.tok["tom"], U, {"id": "au2", "art": "auftrag", "basis": 999, "felder": f})
        pruefe(code(st, x) == 400, "abgelehnt (400): " + t, (st, x))
    # ---- Zeit löschen (P1.9, Dialog ✎ „Eintrag löschen“): vo_<id> mit weg: true wird übernommen, auch ohne weitere Felder
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_t1": dict(VO, bis="16:00", weg=True)}})
    pruefe(code(st, x) == 200, "Zeit löschen: vollständiger Eintrag mit weg: true angenommen", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_tw": {"weg": True}}})
    pruefe(code(st, x) == 200, "Zeit löschen: nur weg: true (ohne weitere Felder) angenommen", (st, x))
    d = U.hol(U.host, A, "au1")["d"]
    pruefe(d.get("vo_t1", {}).get("weg") is True and d.get("vo_tw") == {"weg": True}, "Server-Stand: gelöschte Zeiten gespeichert", d)
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_t9": VO}})
    pruefe(code(st, x) == 200, "normaler Eintrag ohne weg weiter angenommen", (st, x))
    # Lastenheft 16.12.2026 (1.0b): Zeit vor Ort am Auftrag mit der Phase, in der sie begonnen wurde
    st, x = aend(U.tok["tom"], U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"vo_tp": dict(VO, vorgang="p-1_x")}})
    pruefe(code(st, x) == 200 and U.hol(U.host, A, "au1")["d"].get("vo_tp", {}).get("vorgang") == "p-1_x", "Eintrag mit Phase (vorgang) angenommen und gespeichert", (st, x))
    st, x = aend(A, U, {"id": "pz1", "art": "pruefung", "basis": 0, "felder": {"vo_x": dict(VO, datum="gestern")}})
    pruefe(code(st, x) == 400, "vo_ an Prüfung wird ebenso geprüft (400)", (st, x))

    # ---- Abgelehntes Feld (TODO aus 1b): nur das Feld verwerfen und als Konflikt aufheben, nicht den ganzen (neuen) Datensatz
    def konflikte_zu(rid):
        return [k for k in req(U.host, "/api/konflikte", None, A)[1].get("liste", []) if k["datensatz"] == rid]
    st, x = aend(A, U, {"id": "pz2", "art": "pruefung", "basis": 0, "felder": {"anlage": "a2", "art": "Wartung", "status": "laufend", "vo_x": dict(VO, datum="gestern")}})
    e = (x.get("ergebnisse") or [{}])[0]
    pruefe(code(st, x) == 200 and [a["feld"] for a in e.get("abgelehnt", [])] == ["vo_x"], "neue Prüfung mit ungültigem vo_: übernommen, nur vo_x abgelehnt", (st, x))
    d = U.hol(U.host, A, "pz2")
    pruefe(d.get("d", {}).get("art") == "Wartung" and "vo_x" not in d.get("d", {}), "Server-Stand: Prüfung gespeichert, ohne vo_x", d)
    ko = konflikte_zu("pz2")
    pruefe(len(ko) == 1 and ko[0]["feld"] == "vo_x" and "gestern" in ko[0]["verworfen"] and ko[0]["behalten"] == "null", "abgelehntes Feld als Konflikt aufgehoben (verworfen = Wert des Geräts)", ko)
    st, x = aend(A, U, {"id": "auI", "art": "auftrag", "basis": 0, "felder": {"anlage": "a2", "anlagen": ["a2"], "intern": True, "nummer": "I-1",
                                                                                         "titel": "Interner Auftrag", "vo_y": dict(VO, mehr="x"), "pausiert": False}})
    e = (x.get("ergebnisse") or [{}])[0]
    pruefe(code(st, x) == 200 and [a["feld"] for a in e.get("abgelehnt", [])] == ["vo_y"] and "vo_y" not in e.get("d", {}), "neuer interner Auftrag mit unbekanntem Schlüssel in vo_: bleibt erhalten", (st, x))
    d = U.hol(U.host, A, "auI")
    pruefe(d.get("d", {}).get("titel") == "Interner Auftrag" and d.get("d", {}).get("pausiert") is False and "vo_y" not in d.get("d", {}), "Server-Stand: interner Auftrag ohne vo_y", d)
    pruefe([k["feld"] for k in konflikte_zu("auI")] == ["vo_y"], "Konflikt für vo_y abgelegt", konflikte_zu("auI"))
    st, x = aend(A, U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"titel": "Neuer Titel", "vo_t1": {"datum": "kaputt"}}})
    e = (x.get("ergebnisse") or [{}])[0]
    d = U.hol(U.host, A, "au1")["d"]
    pruefe(code(st, x) == 200 and d.get("titel") == "Neuer Titel" and d.get("vo_t1", {}).get("bis") == "16:00" and e.get("abgelehnt"),
           "bestehender Auftrag: gültiges Feld übernommen, ungültiges abgelehnt, Server-Wert bleibt", (st, x, d))
    ko = [k for k in konflikte_zu("au1") if k["feld"] == "vo_t1"]
    pruefe(len(ko) == 1 and "kaputt" in ko[0]["verworfen"] and "16:00" in ko[0]["behalten"], "Konflikt: verworfen = Gerät, behalten = Server", ko)
    st, x = aend(A, U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"titel": "x" * 20001}})
    pruefe(code(st, x) == 400 and U.hol(U.host, A, "au1")["d"].get("titel") == "Neuer Titel", "zu langer Text als einziges Feld: wie bisher abgelehnt (400)", (st, x))
    st, x = aend(A, U, {"id": "au1", "art": "auftrag", "basis": 999, "felder": {"titel": "x" * 20001, "pausiert": True}})
    d = U.hol(U.host, A, "au1")["d"]
    pruefe(code(st, x) == 200 and d.get("titel") == "Neuer Titel" and d.get("pausiert") is True, "zu langer Text neben gültigem Feld: nur der Text abgelehnt", (st, x))

    # ---- Nachprüfung: gelöschter fremder Auftrag darf über vo_/pausiert nicht wiederauferstehen
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"zugewiesen": True, "taetig": ["wartung"]}}, A, "PUT")
    U.sync(U.host, A, {"id": "au3", "art": "auftrag", "basis": 999, "weg": True, "felder": {}})
    st, x = aend(U.tok["tom"], U, {"id": "au3", "art": "auftrag", "basis": 999, "felder": {"pausiert": False}})
    pruefe(code(st, x) == 403, "gelöschter fremder Auftrag: pausiert schreiben verboten (403)", (st, x))
    pruefe(U.hol(U.host, A, "au3").get("weg") is True, "gelöschter Auftrag bleibt gelöscht", U.hol(U.host, A, "au3"))
    st, x = aend(U.tok["tom"], U, {"id": "au2", "art": "auftrag", "basis": 999, "felder": {"vo_t5": VO, "pausiert": False}})
    pruefe(code(st, x) == 200, "sichtbarer, nicht gelöschter Auftrag nimmt vo_ weiter an (taetig nur Wartung, zugewiesen)", (st, x))
    # ---- (3) Sicht „nur zugewiesene“: offene Aufträge und Einsätze mit mir als Techniker
    U.sync(U.host, A, {"id": "a4", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Werk 4", "techniker": "Bob Bau", "qr": "AAAAAAAAAAAAAAA4"}},
           {"id": "a5", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Werk 5", "techniker": "Bob Bau", "qr": "AAAAAAAAAAAAAAA5"}},
           {"id": "a6", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Werk 6", "techniker": "Bob Bau", "qr": "AAAAAAAAAAAAAAA6"}},
           {"id": "au4", "art": "auftrag", "basis": 0, "felder": {"anlage": "a4", "anlagen": ["a4", "a5"], "nummer": "A-4", "titel": "Mein Auftrag", "datum": "2025-01-01", "status": "Beauftragt", "techniker": "TOM  tech"}},
           {"id": "e1", "art": "einsatz", "basis": 0, "felder": {"anlage": "a6", "art": "Störung", "datum": "2025-01-01", "status": "offen", "techniker": "Tom Tech", "titel": "Störung"}})
    ids = sichtbar(U, U.tok["tom"])
    pruefe({"a4", "a5", "au4"} <= ids, "offener Auftrag mit mir als Techniker: seine Anlagen sichtbar", ids)
    pruefe({"a6", "e1"} <= ids, "offener Einsatz mit mir als Techniker: Anlage sichtbar", ids)
    ids = sichtbar(U, A, "/api/sync?seit=0&umfang=zugewiesen")
    pruefe("a4" not in ids and "a6" not in ids, "Gerät des Administrators (umfang=zugewiesen): fremde Aufträge/Einsätze zählen nicht", ids)
    U.sync(U.host, A, {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"status": "Abgeschlossen"}},
           {"id": "e1", "art": "einsatz", "basis": 999, "felder": {"status": "abgeschlossen"}})
    ids = sichtbar(U, U.tok["tom"])
    pruefe("a4" not in ids and "a5" not in ids and "a6" not in ids, "abgeschlossener Auftrag (letzter Stand der Liste) und Einsatz: Anlagen nicht mehr sichtbar", ids)
    # eigene Liste der Auftragsstände (Einstellungen › Listen): letzter Eintrag = erledigt
    U.sync(U.host, A, {"id": "listen", "art": "einstellung", "basis": 999, "felder": {"auftragstatus": ["Neu", "In Arbeit", "Erledigt"]}},
           {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"status": "In Arbeit"}})
    pruefe("a4" in sichtbar(U, U.tok["tom"]), "eigene Liste: „In Arbeit“ ist offen", None)
    U.sync(U.host, A, {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"status": "Erledigt"}})
    pruefe("a4" not in sichtbar(U, U.tok["tom"]), "eigene Liste: „Erledigt“ (letzter Eintrag) ist fertig", None)
    U.sync(U.host, A, {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"status": "In Arbeit", "archiv": True}})
    pruefe("a4" not in sichtbar(U, U.tok["tom"]), "archivierter Auftrag ist fertig", None)
    U.sync(U.host, A, {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"archiv": False, "techniker": "Admin Ada"}})
    pruefe("a4" not in sichtbar(U, U.tok["tom"]), "Auftrag eines anderen Technikers: Anlage nicht sichtbar", None)
    U.sync(U.host, A, {"id": "au4", "art": "auftrag", "basis": 999, "felder": {"techniker": "Ada Admin"}})
    ids = sichtbar(U, A, "/api/sync?seit=0&umfang=zugewiesen")
    pruefe("a4" in ids and "a5" in ids, "Gerät mit umfang=zugewiesen: offener eigener Auftrag zählt", ids)
finally:
    U.ende()

print("\n%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
