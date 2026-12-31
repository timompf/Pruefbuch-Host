"""Servertests Löschen im laufenden Auftrag (Entwurf 2026-12-30-loeschen-geraetespeicher-design.md): Rechte, Löschantrag, Sperre nach dem Abschluss,
Pflichtdokumente, Papierkorb, Abgleich mit einem Gerät. Alle Daten erfunden. Aufruf: python tests/server_test_loeschen.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob")); A, H = U.A, U.host; T, PA, BO = U.tok["tom"], U.tok["paula"], U.tok["bob"]
    E = lambda i, a_, **f: {"id": i, "art": a_, "basis": 0, "felder": f}
    W = lambda i, a_="dokument": {"id": i, "art": a_, "basis": 0, "felder": {}, "weg": True}
    hoch = lambda tok, name, basis=None, **q: req(basis or H, "/api/dateien?" + "&".join("%s=%s" % x for x in dict(q, name=name).items()), None, tok, "POST", roh=b"Inhalt " + name.encode())[1]["id"]
    weg = lambda tok, f, basis=None: req(basis or H, "/api/dateien/" + f, None, tok, "DELETE")
    put = lambda tok, f, d, basis=None: req(basis or H, "/api/dateien/" + f, d, tok, "PUT")
    da = lambda tok, b, basis=None: [f["id"] for f in req(basis or H, "/api/dateien?bezuege=" + b, None, tok)[1].get("liste", [])]
    korb = lambda tok, q="", basis=None: req(basis or H, "/api/papierkorb" + q, None, tok)
    pk = lambda tok, art, i, was="zurueck", basis=None: req(basis or H, "/api/papierkorb", {"art": art, "id": i, "was": was}, tok)
    d_ = lambda i, tok=None, basis=None: U.hol(basis or H, tok or A, i)
    fe = lambda x: [(f.get("code"), f.get("fehler")) for f in x.get("fehler") or []]
    U.sync(H, A, E("au1", "auftrag", anlage="a1", anlagen=["a1", "a2"], nummer="A-1", titel="Halle", status="offen", projektleiter="Bob Bau", techniker="Tom Tech"),
           E("e1", "einsatz", anlage="a1", auftrag="au1", art="errichtung", datum="2026-12-01", status="offen"), E("au2", "auftrag", anlage="a1", nummer="A-2", titel="Büro", status="offen"))
    # ---- Rechte an Dateien
    FT, FA, FE, FX = hoch(T, "tom.pdf", anlage="a1", kat="Plan", bezug="auftrag:au1"), hoch(A, "ada.pdf", anlage="a1", kat="Plan", bezug="vorgang:e1"), hoch(A, "ada2.pdf", anlage="a1", kat="Plan", bezug="auftrag:au2"), hoch(A, "frei.pdf", anlage="a1", kat="Plan")
    pruefe(weg(T, FT)[0] == 200 and FT not in da(T, "auftrag:au1"), "Techniker: eigener Anhang geht ohne Zeitgrenze")
    s, x = weg(T, FA); pruefe(s == 403 and "beantragen" in x["fehler"], "Techniker: fremder Anhang nur auf Antrag", (s, x))
    pruefe(weg(T, FX)[0] == 403, "außerhalb von Aufträgen gilt das bisherige Recht")
    s, x = korb(T, "?auftrag=au1"); L = x["liste"]
    pruefe(s == 200 and [(e["id"], e["von"], e["darf"], e["art"], e["nummer"]) for e in L] == [(FT, "Tom Tech", True, "datei", "A-1")] and L[0]["bis"] > L[0]["am"][:10] and x["tage"] == 30, "Papierkorb des Auftrags: wer, wann, bis wann", x)
    pruefe(korb(T)[0] == 403 and korb(PA)[0] == 200, "Papierkorb aller Aufträge nur mit Recht")
    pruefe(pk(T, "datei", FT)[0] == 200 and FT in da(T, "auftrag:au1") and not korb(T, "?auftrag=au1")[1]["liste"], "Wiederherstellen")
    # ---- Löschantrag
    an = lambda i, z, art="datei", **f: E(i, "loeschantrag", ziel=z, ziel_art=art, status="offen", **f)
    x = U.sync(H, T, an("la1", FA, grund="doppelt", von="Jemand anders", eigner="quatsch")); r = d_("la1")["d"]
    pruefe(not fe(x) and (r["von"], r["eigner"], r["auftrag"], r["titel"], r["grund"], r["anlage"]) == ("Tom Tech", "Ada Admin", "au1", "ada.pdf", "doppelt", "a1"), "Antrag: Angaben setzt der Server", (x, r))
    pruefe(FA in da(T, "vorgang:e1"), "bis zur Entscheidung bleibt der Anhang")
    pruefe(fe(U.sync(H, T, E("la1", "loeschantrag", status="angenommen"))) and fe(U.sync(H, T, E("la1", "loeschantrag", status="abgelehnt"))) and d_("la1")["d"]["status"] == "offen", "Antragsteller entscheidet nicht selbst")
    U.sync(H, BO, E("la1", "loeschantrag", status="abgelehnt", antwort="wird gebraucht")); r = d_("la1")["d"]
    pruefe((r["status"], r["durch"], r["antwort"]) == ("abgelehnt", "Bob Bau", "wird gebraucht"), "Projektleiter des Auftrags lehnt ab", r)
    U.sync(H, T, E("la1", "loeschantrag", status="zurueckgezogen")); pruefe(d_("la1")["d"]["status"] == "abgelehnt", "entschieden bleibt entschieden")
    U.sync(H, T, an("la2", FA)); s, x = weg(BO, FA)
    pruefe(s == 200 and (d_("la2")["d"]["status"], d_("la2")["d"]["durch"]) == ("angenommen", "Bob Bau"), "Bestätigen = löschen: Antrag ist angenommen", (s, x, d_("la2")["d"]))
    FT2 = hoch(T, "tom2.pdf", anlage="a1", kat="Plan", bezug="auftrag:au1")
    s, x = req(H, "/api/benutzer/" + U.id["tom"], {"rechte": {"anhaenge": "keine"}}, A, "PUT"); T = U.tok["tom"]
    pruefe(weg(T, FT2)[0] == 403 and fe(U.sync(H, T, an("la3", FT2))), "Recht „nichts“: weder löschen noch beantragen")
    pruefe(not fe(U.sync(H, PA, an("la4", FT2))) and weg(T, FT2)[0] == 200, "wer hochgeladen hat, bestätigt einen Antrag auch dann")
    req(H, "/api/benutzer/" + U.id["tom"], {"rechte": {}}, A, "PUT")
    pruefe(fe(U.sync(H, T, an("la5", FT2))) and fe(U.sync(H, T, an("la6", "gibtsnicht"))) and fe(U.sync(H, T, an("la7", FX))), "kein Antrag zu Gelöschtem, Unbekanntem oder außerhalb von Aufträgen")
    # ---- Dokumente und Abschluss
    dok = lambda i, von, **f: E(i, "dokument", **dict(dict(anlage="a1", auftrag="au1", pruefung="", vorgang="e1", art="abnahme", titel="Abnahme " + i, bloecke=[], von=von), **f))
    U.sync(H, T, dok("d1", "Tom Tech", fertig="2026-12-30")); U.sync(H, A, dok("d2", "Ada Admin", art="frei"))
    PDF = hoch(T, "d1.pdf", anlage="a1", kat="Dokumentation", bezug="dokument:d1")
    pruefe("beantragen" in str(fe(U.sync(H, T, W("d2")))) and not d_("d2")["weg"], "fremdes Dokument nur auf Antrag")
    x = U.sync(H, T, W("d1")); au = d_("au1")["d"]
    pruefe(not fe(x) and d_("d1")["weg"] and au.get("dw_d1", {}).get("art") == "abnahme" and au["dw_d1"]["schritt"] == "e1" and au["dw_d1"]["von"] == "Tom Tech", "fertiges Protokoll gelöscht: am Auftrag vermerkt", (x, au))
    L = korb(T, "?auftrag=au1")[1]["liste"]
    pruefe(PDF not in da(A, "dokument:d1") and [e["id"] for e in L if e["art"] == "dokument"] == ["d1"] and PDF not in [e["id"] for e in L], "PDF liegt mit im Papierkorb, steht aber nicht eigens da", L)
    x = U.sync(H, A, E("au1", "auftrag", status="abgeschlossen"))
    pruefe("Abnahme d1" in str(fe(x)) and d_("au1")["d"]["status"] == "offen", "Abschließen gesperrt, solange das Protokoll fehlt", x)
    U.sync(H, T, dok("d3", "Tom Tech", art="abnahme")); pruefe(fe(U.sync(H, A, E("au1", "auftrag", status="abgeschlossen"))), "ein Entwurf reicht nicht")
    pruefe(pk(T, "dokument", "d1")[0] == 200 and not d_("d1")["weg"] and da(A, "dokument:d1") == [PDF] and not d_("d1")["d"].get("geloescht"), "wiederhergestellt samt PDF", d_("d1"))
    U.sync(H, T, W("d1"), dok("d4", "Tom Tech", fertig="2026-12-30")); F1 = hoch(T, "am-ende.pdf", anlage="a1", kat="Plan", bezug="vorgang:e1"); F2 = hoch(T, "korb.pdf", anlage="a1", kat="Plan", bezug="vorgang:e1"); weg(T, F2)
    U.sync(H, PA, an("la8", F1))
    x = U.sync(H, A, E("au1", "auftrag", status="abgeschlossen"))
    pruefe(not fe(x) and d_("au1")["d"]["status"] == "abgeschlossen" and d_("la8")["d"]["status"] == "verfallen", "neu erstellt: Abschluss geht, offene Anträge verfallen", (x, d_("la8")))
    s, x = weg(A, F1); pruefe(s == 403 and "abgeschlossen" in x["fehler"] and weg(T, F1)[0] == 403 and "abgeschlossen" in str(fe(U.sync(H, A, W("d4")))) and not d_("d4")["weg"], "nach dem Abschluss löscht niemand, auch kein Administrator", (s, x))
    pruefe(put(A, F1, {"bezug": "auftrag:au2"})[0] == 403 and fe(U.sync(H, A, E("d4", "dokument", auftrag="au2"))), "auch nicht über den Umweg Umhängen")
    pruefe(pk(T, "datei", F2)[0] == 403 and pk(PA, "datei", F2)[0] == 200, "Wiederherstellen nach dem Abschluss nur mit dem Recht „dateien“")
    U.sync(H, A, E("au1", "auftrag", status="offen")); pruefe(weg(T, F1)[0] == 200, "wieder geöffnet: Löschen geht wieder")
    U.sync(H, A, W("d4")); zu_ = lambda: fe(U.sync(H, A, E("au1", "auftrag", status="abgeschlossen"))); pruefe(zu_(), "Protokoll fehlt wieder: Abschluss gesperrt")
    U.sync(H, A, W("e1", "einsatz")); x = zu_(); pruefe(not x and d_("au1")["d"]["status"] == "abgeschlossen", "Schritt gelöscht: sein Protokoll wird nicht mehr verlangt", x); U.sync(H, A, E("au1", "auftrag", status="offen"))
    # ---- Aufgaben (30.12.2026): dieselben Regeln, Ersteller setzt der Server
    U.sync(H, A, E("au3", "auftrag", anlage="a1", anlagen=["a1"], nummer="A-3", titel="Hof", status="offen", projektleiter="Bob Bau"), E("e3", "einsatz", anlage="a1", auftrag="au3", art="errichtung", datum="2026-12-01", status="offen"))
    AG = lambda i, **f: E(i, "aufgabe", **dict(dict(auftrag="au3", anlage="a1", vorgang="", titel="Aufgabe " + i, material=[], erledigt=False), **f))
    U.sync(H, T, AG("t1", von="Jemand anders"), AG("t2", vorgang="e3"), AG("t4")); U.sync(H, A, AG("t3"))
    pruefe((d_("t1")["d"].get("von"), d_("t3")["d"].get("von")) == ("Tom Tech", "Ada Admin"), "Aufgabe: Ersteller setzt der Server", d_("t1"))
    U.sync(H, T, E("t3", "aufgabe", von="Tom Tech", titel="Neuer Titel")); r = d_("t3")["d"]; pruefe((r["von"], r["titel"]) == ("Ada Admin", "Neuer Titel"), "… und bleibt beim Bearbeiten", r)
    x = U.sync(H, T, W("t1", "aufgabe"), W("t2", "aufgabe")); pruefe(not fe(x) and d_("t1")["weg"] and d_("t1")["d"]["geloescht"]["von"] == "Tom Tech", "eigene Aufgabe löschen", x)
    x = U.sync(H, T, W("t3", "aufgabe")); pruefe("beantragen" in str(fe(x)) and not d_("t3")["weg"], "fremde Aufgabe nur auf Antrag", x)
    L = korb(T, "?auftrag=au3")[1]["liste"]; pruefe(sorted((e["id"], e["art"], e["name"], e["von"], e["darf"]) for e in L) == [("t1", "aufgabe", "Aufgabe t1", "Tom Tech", True), ("t2", "aufgabe", "Aufgabe t2", "Tom Tech", True)], "Papierkorb des Auftrags zeigt Aufgaben", L)
    pruefe([e["id"] for e in korb(A)[1]["liste"]].count("t1") == 1, "Papierkorb am Server: nur einmal")
    U.sync(H, A, W("e3", "einsatz")); pruefe(pk(T, "aufgabe", "t1")[0] == 200 and not d_("t1")["weg"] and not d_("t1")["d"].get("geloescht"), "wiederhergestellt", d_("t1"))
    s, x = pk(T, "aufgabe", "t2"); pruefe(s == 200 and not d_("t2")["weg"] and d_("t2")["d"]["vorgang"] == "", "wiederhergestellt, obwohl der Schritt inzwischen gelöscht ist", (s, x))
    x = U.sync(H, T, an("lt1", "t3", "aufgabe", grund="doppelt")); r = d_("lt1")["d"]; pruefe(not fe(x) and (r["titel"], r["eigner"], r["auftrag"]) == ("Neuer Titel", "Ada Admin", "au3"), "Löschantrag zur Aufgabe", (x, r))
    pruefe(not fe(U.sync(H, BO, W("t3", "aufgabe"))) and d_("lt1")["d"]["status"] == "angenommen", "Projektleiter löscht: Antrag angenommen", d_("lt1"))
    pruefe(fe(U.sync(H, T, an("lt2", "d2", "aufgabe"))), "Antrag nur mit passender Art")
    U.sync(H, A, E("au3", "auftrag", status="abgeschlossen")); x = U.sync(H, T, W("t1", "aufgabe")); pruefe("abgeschlossen" in str(fe(x)) and not d_("t1")["weg"], "nach dem Abschluss bleibt die Aufgabe", x)
    U.sync(H, A, E("au3", "auftrag", status="offen"))
    # ---- interne Aufträge, Frist
    U.sync(H, A, E("ai", "auftrag", anlage="a1", intern=True, status="offen"), E("w1", "pruefung", anlage="a1", auftrag="ai", art="Wartung", status="laufend", datum="2026-12-30"))
    FW = hoch(T, "wartung.jpg", anlage="a1", kat="Foto", bezug="vorgang:w1"); U.sync(H, A, E("w1", "pruefung", status="abgeschlossen"))
    pruefe(weg(A, FW)[0] == 403, "Wartung ohne Auftrag: gesperrt, sobald sie abgeschlossen ist")
    pruefe(pk(A, "datei", F1, "endgueltig")[0] == 400 and pk(A, "dokument", "d1", "endgueltig")[0] == 400 and d_("d1")["d"], "endgültig löschen nur noch über das Archiv (server_test_archiv)")
    pruefe(not fe(U.sync(H, A, E("vorgaben", "einstellung", papierkorbTage=90))) and korb(A)[1]["tage"] == 90, "Frist einstellbar")
    # ---- Gerät
    G = U.koppeln("g1", "tom"); g = U.url("g1"); U.jetzt("g1", G); K1 = hoch(T, "vomserver.pdf", anlage="a1", kat="Plan", bezug="auftrag:au1"); U.jetzt("g1", G)
    pruefe(weg(G, K1, g)[0] == 200 and [e["id"] for e in korb(G, "?auftrag=au1", g)[1]["liste"] if e["id"] == K1] == [K1], "am Gerät gelöscht: liegt dort im Papierkorb")
    U.jetzt("g1", G); pruefe(K1 not in da(A, "auftrag:au1") and next(e for e in korb(A)[1]["liste"] if e["id"] == K1)["von"] == "Tom Tech", "… und am Server")
    pruefe(pk(G, "datei", K1, basis=g)[0] == 200, "am Gerät zurückgeholt"); U.jetzt("g1", G); U.jetzt("g1", G)
    pruefe(K1 in da(A, "auftrag:au1") and K1 in da(G, "auftrag:au1", g), "… kommt am Server an und bleibt")
    x = U.sync(g, G, W("d4")); U.jetzt("g1", G); pruefe(not fe(x) and d_("d4")["weg"] and d_("au1")["d"].get("dw_d4"), "Dokument am Gerät gelöscht: Vermerk auch am Server", (x, d_("au1")["d"]))
    pruefe(pk(G, "dokument", "d4", basis=g)[0] == 200, "Dokument am Gerät zurückgeholt"); U.jetzt("g1", G); pruefe(not d_("d4")["weg"], "… auch am Server")
    x = U.sync(g, G, W("t4", "aufgabe")); U.jetzt("g1", G); pruefe(not fe(x) and d_("t4")["weg"] and d_("t4")["d"]["geloescht"]["von"] == "Tom Tech", "Aufgabe am Gerät gelöscht: auch am Server", (x, d_("t4")))
    pruefe(pk(G, "aufgabe", "t4", basis=g)[0] == 200, "Aufgabe am Gerät zurückgeholt"); U.jetzt("g1", G); pruefe(not d_("t4")["weg"], "… auch am Server")
    U.stopp("g1"); U.sync(H, A, E("au1", "auftrag", status="abgeschlossen")); U.start_geraet("g1"); G = U.anmelden("g1", "tom")
    U.jetzt("g1", G); pruefe(weg(G, K1, g)[0] == 403, "Gerät kennt den Abschluss: gesperrt")
    U.sync(H, A, E("au1", "auftrag", status="offen")); U.jetzt("g1", G)
    # offline gelöscht, inzwischen abgeschlossen: Der Abschluss kommt am Server zuerst an
    c = U.hostdb(); c.execute("UPDATE daten SET d=json_set(d,'$.status','abgeschlossen') WHERE id='au1'"); c.commit()
    pruefe(weg(G, K1, g)[0] == 200, "Gerät weiß noch nichts vom Abschluss"); U.sync(g, G, W("d4")); U.jetzt("g1", G); U.jetzt("g1", G)
    pruefe(K1 in da(A, "auftrag:au1") and K1 in da(G, "auftrag:au1", g) and not d_("d4")["weg"] and not d_("d4", G, g)["weg"], "Server lehnt ab: Datei und Dokument sind am Gerät wieder da")
finally:
    U.ende()
print("Löschen (Server): %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
