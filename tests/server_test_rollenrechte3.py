"""Servertests – weitere Rechte je Rolle und Konto (Auftrag Timon 21.12.2026, Runde 3): Kataloge und Listen, Dateien löschen (eigene Fotos
innerhalb einer Frist), Technikerliste, Geräte koppeln, Sicherung und Export, Termine planen, Stunden und Material buchen.
Aufruf: python tests/server_test_rollenrechte3.py"""
import base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def aend(U, wer, rid, felder, art, basis=999, weg=False):
    a = {"id": rid, "art": art, "basis": basis, "felder": felder}
    if weg:
        a["weg"] = True
    st, x = req(U.host, "/api/sync", {"aenderungen": [a]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    rechte = lambda wer, rc: req(U.host, "/api/benutzer/" + U.id[wer], {"rechte": rc}, U.A, "PUT")[0]

    # ---- Kataloge und Listen (Auslieferung: Administrator)
    pruefe(aend(U, "paula", "listen", {"auftragstatus": ["offen", "fertig"]}, "einstellung", 0) == 403, "Projektleiter: Auswahllisten nach Auslieferung verboten (403)")
    pruefe(aend(U, "admin", "rollenrechte", {"Projektleiter": {"verw": ["kataloge", "personen", "dateien", "buchen"]}}, "einstellung", 0) == 200, "Administrator: Projektleiter mit Kataloge, Technikerliste, Dateien, Buchen")
    pruefe(aend(U, "paula", "listen", {"auftragstatus": ["offen", "fertig"]}, "einstellung", 0) == 200, "Projektleiter mit Recht „Kataloge“: Auswahllisten speichern")
    pruefe(aend(U, "paula", "katalog", {"typen": {}}, "einstellung", 0) == 200 and aend(U, "paula", "checklisten", {"x": {}}, "einstellung", 0) == 200, "… Anlagentypen und Checklisten speichern")
    pruefe(aend(U, "paula", "vorgaben", {"akkuJahre": 5}, "einstellung", 0) == 200, "… Fristen (Akkus) in den Vorgaben speichern")
    pruefe(aend(U, "paula", "vorgaben", {"akkuJahre": 4, "firma": "Fremd"}, "einstellung") == 403, "… Firmenangaben in den Vorgaben bleiben beim Administrator (403)")
    pruefe(aend(U, "paula", "vorgaben", {"sperrfristTage": 3}, "einstellung") == 403, "… Vorgaben für alle Geräte ohne Recht „Geräte“ (403)")
    pruefe(aend(U, "paula", "rollenrechte", {"Techniker": {"verw": ["kataloge"]}}, "einstellung") == 403, "… Rechte der Rollen bleiben beim Administrator (403)")
    pruefe(aend(U, "tom", "listen", {"auftragstatus": ["x"]}, "einstellung") == 403, "Techniker ohne Recht: Auswahllisten 403")

    # ---- Darstellung je Konto (22.12.2026): jedes Konto nur sein eigenes Feld, auch die Rolle „Benutzer“
    pruefe(aend(U, "tom", "darstellung", {"b_" + U.id["tom"]: {"modus": "dunkel", "farbe": "marine"}}, "einstellung", 0) == 200, "Darstellung: eigenes Konto speichern")
    pruefe(aend(U, "tom", "darstellung", {"b_" + U.id["bob"]: {"modus": "hell"}}, "einstellung") == 403, "… fremdes Konto 403")
    pruefe(aend(U, "tom", "darstellung", {"b_" + U.id["tom"]: {"modus": "hell"}, "b_" + U.id["bob"]: {"modus": "hell"}}, "einstellung") == 403, "… eigenes zusammen mit fremdem Konto 403")
    pruefe(aend(U, "tom", "darstellung", {"b_" + U.id["tom"]: {"modus": "\"><b>"}}, "einstellung") == 400, "… ungültiger Wert 400")
    pruefe(aend(U, "tom", "darstellung", {}, "einstellung", weg=True) == 403, "… Einstellung löschen 403")
    pruefe(aend(U, "bob", "darstellung", {"b_" + U.id["bob"]: {"aufbau": "app", "modus": "hell"}}, "einstellung") == 200, "… Aufbau „Wie die App“ speichern (22.12.2026)")
    pruefe(aend(U, "bob", "darstellung", {"b_" + U.id["bob"]: {"aufbau": "app", "skript": "x"}}, "einstellung") == 400, "… unbekannter Schlüssel 400")
    lid = req(U.host, "/api/benutzer", {"login": "lena", "name": "Lena Leser", "rolle": "Benutzer", "passwort": "start12345"}, U.A)[1]["id"]
    tk = req(U.host, "/api/anmelden", {"login": "lena", "passwort": "start12345"})[1]["token"]
    tk = (req(U.host, "/api/passwort", {"alt": "start12345", "neu": "lenageheim1"}, tk)[1] or {}).get("token") or tk
    U.tok["lena"] = tk
    pruefe(aend(U, "lena", "darstellung", {"b_" + lid: {"farbe": "gruen"}}, "einstellung") == 200, "… auch mit der Rolle „Benutzer“")
    pruefe(aend(U, "lena", "listen", {"auftragstatus": ["x"]}, "einstellung") == 403, "… andere Einstellungen weiter 403")
    d = next(e["d"] for e in req(U.host, "/api/sync?seit=0", None, U.tok["bob"])[1]["eintraege"] if e["id"] == "darstellung")
    pruefe(d.get("b_" + U.id["tom"]) == {"modus": "dunkel", "farbe": "marine"} and d.get("b_" + U.id["bob"]) == {"aufbau": "app", "modus": "hell"}, "Darstellung kommt mit dem Abgleich auf die Geräte", d)
    pruefe(all(g.get("benutzer") for g in req(U.host, "/api/geraete", None, U.A)[1]["liste"]), "Angemeldete Geräte nennen das Konto")

    # ---- Technikerliste (Auslieferung: Projektleiter)
    pruefe(aend(U, "tom", "pe1", {"name": "Neu Mann"}, "person", 0) == 403, "Techniker: Person anlegen nach Auslieferung verboten (403)")
    pruefe(aend(U, "paula", "pe1", {"name": "Neu Mann"}, "person", 0) == 200, "Projektleiter mit Recht „Technikerliste“: Person anlegen")
    pruefe(aend(U, "paula", "pe1", {}, "person", weg=True) == 200, "… und löschen (vorher nur Administrator)")
    pruefe(aend(U, "paula", "pe2", {"name": "Mit Konto", "konto": U.id["tom"]}, "person", 0) == 403, "… Konto zuordnen bleibt beim Administrator (403)")
    pruefe(rechte("tom", {"verw": ["personen"]}) == 200 and aend(U, "tom", "pe3", {"name": "Dritter"}, "person", 0) == 200, "Techniker mit Recht „Technikerliste“: Person anlegen")
    st, x = req(U.host, "/api/benutzer", None, U.tok["tom"])
    pruefe(st == 200 and x.get("kurz") and all("rechte" not in b for b in x["liste"]), "… Kontenliste ohne Rechte abrufbar", x)
    pruefe(req(U.host, "/api/benutzer", None, U.tok["bob"])[0] == 403, "Techniker ohne Recht: Kontenliste 403")

    # ---- Geräte koppeln (Auslieferung: Administrator)
    pruefe(req(U.host, "/api/kopplung", {"benutzer": U.id["bob"]}, U.tok["paula"])[0] == 403, "Projektleiter: Kopplungscode nach Auslieferung verboten (403)")
    rechte("paula", {"verw": ["geraete"]})
    st, x = req(U.host, "/api/kopplung", {"benutzer": U.id["bob"]}, U.tok["paula"])
    pruefe(st == 200 and x.get("code"), "Projektleiter mit Recht „Geräte“: Kopplungscode für Bob", x)
    adm = next(b["id"] for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "admin")
    pruefe(req(U.host, "/api/kopplung", {"benutzer": adm}, U.tok["paula"])[0] == 403, "… nicht für ein Administrator-Konto (403)")
    st, x = req(U.host, "/api/kopplung/geraete", None, U.tok["paula"])
    pruefe(st == 200 and x.get("admin") is True, "… sieht alle gekoppelten Geräte", x)
    pruefe(aend(U, "paula", "vorgaben", {"sperrfristTage": 3, "umfang": "alles"}, "einstellung") == 200, "… Vorgaben für alle Geräte speichern")
    pruefe(req(U.host, "/api/geraete", None, U.tok["paula"])[0] == 200, "… angemeldete Geräte abrufen")

    # ---- Sicherung und Export (Auslieferung: Administrator)
    pruefe(req(U.host, "/api/sicherung", None, U.tok["paula"])[0] == 403 and req(U.host, "/api/export", None, U.tok["paula"])[0] == 403, "Projektleiter: Sicherung und Export nach Auslieferung 403")
    rechte("paula", {"verw": ["sicherung"]})
    pruefe(req(U.host, "/api/sicherung", None, U.tok["paula"])[0] == 200 and req(U.host, "/api/serverinfo", None, U.tok["paula"])[0] == 200, "Projektleiter mit Recht „Sicherung“: Sicherungen und Serverzustand")
    pruefe(req(U.host, "/api/export", None, U.tok["paula"])[0] == 200, "… Export bei voller Sicht")
    rechte("paula", {"verw": ["sicherung"], "anlagen": ["a1"]})
    pruefe(req(U.host, "/api/export", None, U.tok["paula"])[0] == 403, "… Export mit eingeschränkter Sicht verboten (403)")
    rechte("paula", {})

    # ---- Dateien löschen: alle mit Recht „dateien“, sonst eigene Fotos innerhalb der Frist
    hoch = lambda wer, kat, name: req(U.host, "/api/dateien?anlage=a1&name=%s&kat=%s" % (name, kat), None, U.tok[wer], "POST", roh=PNG)[1].get("id")
    f_tom, f_bob, d_tom = hoch("tom", "Foto", "t.png"), hoch("bob", "Foto", "b.png"), hoch("tom", "Datenblatt", "d.png")
    pruefe(all((f_tom, f_bob, d_tom)), "Dateien hochgeladen")
    pruefe(req(U.host, "/api/dateien/" + f_bob, None, U.tok["tom"], "DELETE")[0] == 403, "Techniker: fremdes Foto löschen verboten (403, vorher erlaubt)")
    pruefe(req(U.host, "/api/dateien/" + d_tom, None, U.tok["tom"], "DELETE")[0] == 200, "Techniker: eigene Datei innerhalb der Frist löschen (seit 31.12.2026 wie Fotos)")
    pruefe(req(U.host, "/api/dateien/" + f_tom, None, U.tok["tom"], "DELETE")[0] == 200, "Techniker: eigenes Foto innerhalb der Frist löschen")
    aend(U, "admin", "rollenrechte", {"Techniker": {"fotofrist": 0}}, "einstellung")
    pruefe(req(U.host, "/api/dateien/" + hoch("bob", "Foto", "b2.png"), None, U.tok["bob"], "DELETE")[0] == 403, "Frist 0 (nie): auch eigenes Foto 403")
    pruefe(req(U.host, "/api/dateien/" + d_tom, None, U.tok["paula"], "DELETE")[0] == 200, "Projektleiter mit Recht „Dateien“: jede Datei löschen")
    pruefe(aend(U, "tom", "mg1", {"anlage": "a1", "text": "Mangel"}, "mangel", 0) == 200 and aend(U, "tom", "mg1", {}, "mangel", weg=True) == 403, "Techniker: Mangel löschen 403")
    pruefe(aend(U, "tom", "ev1", {"anlage": "a1", "quelle": "x", "ev": []}, "ereignisse", 0) == 200 and aend(U, "tom", "ev1", {}, "ereignisse", weg=True) == 403, "Techniker: Ereignisse entfernen 403 (vorher erlaubt)")
    pruefe(aend(U, "paula", "ev1", {}, "ereignisse", weg=True) == 200, "Projektleiter mit Recht „Dateien“: Ereignisse entfernen")

    # ---- Termine planen
    T = {"anlage": "a1", "art": "Wartung", "datum": "2027-01-10", "techniker": "Tom Tech"}
    pruefe(aend(U, "tom", "te1", T, "termin", 0) == 200, "Techniker: eigenen Termin anlegen (Vorgabe „eigene“)")
    pruefe(aend(U, "tom", "te2", dict(T, techniker="Bob Bau"), "termin", 0) == 403, "Techniker: Termin für Bob anlegen 403")
    pruefe(aend(U, "tom", "te1", {"techniker": "Bob Bau"}, "termin") == 403, "Techniker: eigenen Termin an Bob weitergeben 403")
    pruefe(aend(U, "paula", "te3", dict(T, techniker="Bob Bau"), "termin", 0) == 200, "Projektleiter: Termin für Bob (Vorgabe „alle“)")
    pruefe(aend(U, "paula", "te5", dict(T, techniker=["Bob Bau", "Tom Tech"]), "termin", 0) == 200 and aend(U, "tom", "te5", {"datum": "2027-01-11"}, "termin") == 200, "mehrere Techniker am Termin: jeder verschiebt ihn")
    pruefe(aend(U, "tom", "te5", {"techniker": ["Bob Bau"]}, "termin") == 403 and aend(U, "paula", "te5", {"techniker": {"x": 1}}, "termin") == 400, "Techniker des Termins: sich selbst austragen 403, ungültige Liste 400")
    pruefe(aend(U, "tom", "te3", {"datum": "2027-01-11"}, "termin") == 403, "Techniker: Bobs Termin verschieben 403")
    pruefe(aend(U, "tom", "te3", {"erledigt": True}, "termin") == 200, "Techniker: fremden Termin als erledigt markieren (Abschluss der Prüfung)")
    pruefe(aend(U, "admin", "rollenrechte", {"Techniker": {"termine": "keine"}}, "einstellung") == 200 and aend(U, "tom", "te1", {"datum": "2027-01-12"}, "termin") == 403, "Vorgabe „keine“: auch eigener Termin 403")
    rechte("tom", {"termine": "alle"})
    pruefe(aend(U, "tom", "te3", {"datum": "2027-01-13"}, "termin") == 200, "Konto mit „alle Termine planen“ geht vor der Rolle")
    rechte("tom", {})

    # ---- Stunden und Material buchen: Projektleiter und Techniker des Auftrags
    pruefe(aend(U, "admin", "au1", {"anlage": "a1", "nummer": "A-1", "titel": "Auftrag", "datum": "2026-12-21", "techniker": "Bob Bau", "projektleiter": "Paula Projekt"}, "auftrag", 0) == 200, "Auftrag mit Projektleiter und Techniker angelegt")
    B = {"auftrag": "au1", "typ": "material", "datum": "2026-12-21", "menge": 1, "text": "Melder"}
    pruefe(aend(U, "bob", "bu1", B, "buchung", 0) == 200, "Techniker des Auftrags: Material buchen")
    pruefe(aend(U, "tom", "bu2", B, "buchung", 0) == 403, "Anderer Techniker: Material am fremden Auftrag 403")
    pruefe(aend(U, "tom", "bu3", {"auftrag": "au1", "typ": "stunde", "datum": "2026-12-21", "std": 2, "techniker": "Tom Tech"}, "buchung", 0) == 200, "Anderer Techniker: eigene Stunden buchen erlaubt")
    pruefe(aend(U, "tom", "bu4", {"auftrag": "au1", "typ": "stunde", "datum": "2026-12-21", "std": 2, "techniker": "Bob Bau"}, "buchung", 0) == 403, "… Stunden für Bob 403")
    pruefe(aend(U, "tom", "bu1", {"menge": 3}, "buchung") == 403, "… Bobs Buchung ändern 403")
    rechte("paula", {"verw": []})
    pruefe(aend(U, "paula", "bu5", B, "buchung", 0) == 200, "Projektleiter des Auftrags ohne Recht „buchen“: buchen erlaubt")
    pruefe(aend(U, "tom", "ei1", {"anlage": "a1", "art": "instandsetzung", "datum": "2026-12-21", "status": "offen", "auftrag": "au1", "techniker": ["Tom Tech"]}, "einsatz", 0) == 200
           and aend(U, "tom", "bu2", B, "buchung", 0) == 200, "Techniker einer Phase des Auftrags: buchen erlaubt")
    rechte("bob", {"verw": ["buchen"]})
    pruefe(aend(U, "bob", "au2", {"anlage": "a1", "nummer": "A-2", "titel": "Fremd", "datum": "2026-12-21", "techniker": "Ada Admin"}, "auftrag", 0) in (200, 403), "zweiter Auftrag")
    aend(U, "admin", "au2", {"anlage": "a1", "nummer": "A-2", "titel": "Fremd", "datum": "2026-12-21", "techniker": "Ada Admin"}, "auftrag", 0)
    pruefe(aend(U, "bob", "bu6", dict(B, auftrag="au2"), "buchung", 0) == 200, "Konto mit Recht „an allen Aufträgen buchen“")
    pruefe(aend(U, "tom", "bu7", dict(B, auftrag="au2"), "buchung", 0) == 403, "ohne Recht und nicht zuständig: 403")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    rechte("tom", {"termine": "quatsch", "fotofrist": 5})
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    pruefe("termine" not in b["rechte"] and "fotofrist" not in b["rechte"], "Ungültige Werte für Termine und Fotofrist verworfen", b["rechte"])
finally:
    U.ende()
print("\nRollenrechte Runde 3 (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
