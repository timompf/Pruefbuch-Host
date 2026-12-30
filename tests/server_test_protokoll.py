"""Servertests: Serverprotokoll (30.12.2026) – Ereignisse, Rechte, Filter, Export, Fristen. Aufruf: python tests/server_test_protokoll.py"""
import json, os, sys, datetime, sqlite3
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW
from urllib.parse import quote

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:700])


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "bob", "paula")); H, A = U.host, U.A

    def prot(tok=None, **f):
        return req(H, "/api/protokoll?" + "&".join("%s=%s" % (k, quote(str(v))) for k, v in f.items()), None, tok or A)

    def ein(aktion, **f):
        return [e for e in prot(max=5000, **f)[1]["eintraege"] if e["aktion"] == aktion]

    def aend(e):
        return {n: (a, b) for n, a, b in e["aend"]}

    def benutzer(login, **x):
        return req(H, "/api/benutzer/" + U.id[login], x, A, "PUT")

    def setze(rid, art, tok=None, **felder):
        v = U.hol(H, A, rid).get("v") or 0
        return req(H, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": v, "felder": felder}]}, tok or A)[1]

    # ---------------- Recht
    s, x = prot(); pruefe(s == 200 and x["gesamt"] > 0 and x["bereiche"]["konten"] == "Konten & Rechte", "Administrator sieht das Serverprotokoll", (s, x))
    pruefe(prot(U.tok["paula"])[0] == 403 and prot(U.tok["tom"])[0] == 403, "Projektleiter und Techniker ab Werk nicht")
    benutzer("paula", rechte={"verw": ["protokoll", "sicherung"]})
    pruefe(prot(U.tok["paula"])[0] == 200, "mit dem Recht „Serverprotokoll ansehen“ schon")
    pruefe(req(H, "/api/protokoll/fristen", {"anmeldung": 30, "verwaltung": 365}, U.tok["paula"], "PUT")[0] == 403, "Aufbewahrung ändert nur der Administrator")
    benutzer("paula", rechte={"verw": ["protokoll"], "anlagen": ["a1"]})
    pruefe(prot(U.tok["paula"])[0] == 403, "mit eingeschränkter Sicht keine Einsicht")
    benutzer("paula", rechte={"verw": ["sicherung"]})
    pruefe(req(H, "/api/serverinfo", None, U.tok["paula"])[1].get("verlauf") == [], "Zustand des Servers ohne Protokoll, wenn das Recht fehlt")
    benutzer("paula", rechte={})
    pruefe(len(ein("Serverprotokoll angesehen", person="Ada Admin")) == 1, "Einsicht steht einmal je Tag und Person im Protokoll")
    pruefe(prot()[1]["eintraege"][0]["bereich"] == "konten", "Bereich an jedem Eintrag")

    # ---------------- Anmeldung
    for i in range(3):
        req(H, "/api/anmelden", {"login": "Tom", "passwort": "falsch-geheim"})
    req(H, "/api/anmelden", {"login": "=niemand", "passwort": "falsch-geheim"})
    e = ein("Anmeldung fehlgeschlagen", bereich="anmeldung"); je = {x["wer"]: x for x in e}
    pruefe(je.get("Tom", {}).get("anzahl") == 3 and je["Tom"]["adresse"] == "127.0.0.1" and "Tom Tech" in je["Tom"]["ziel"] and "=niemand" in je and "kein Konto" in je["=niemand"]["ziel"], "Fehlversuche mit Name, Adresse und Anzahl", e)
    for i in range(2):
        req(H, "/api/anmelden", {"login": "Tom", "passwort": "falsch-geheim"})
    pruefe(len(ein("Anmeldung fehlgeschlagen (gesperrt)")) == 1, "Sperre nach fünf Fehlversuchen steht im Protokoll", ein("Anmeldung fehlgeschlagen (gesperrt)"))
    pruefe("Tom" not in prot()[1]["personen"] and "Tom Tech" in prot()[1]["personen"], "Filter „Person“ ohne eingetippte Namen", prot()[1]["personen"])
    t = req(H, "/api/anmelden", {"login": "bob", "passwort": PW["bob"], "geraet": "Browser am PC"})[1]["token"]
    req(H, "/api/abmelden", {}, t)
    pruefe(ein("Abmeldung", person="Bob Bau") and ein("Abmeldung")[0]["ziel"] == "Browser am PC", "Abmeldung durch die Person", ein("Abmeldung"))
    # Anfrage eines Kopplungscodes mit falschem Passwort
    s, x = req(H, "/api/hub/anfrage", {"login": "bob", "passwort": "falsch-geheim", "name": "Handy"}); e = ein("Anmeldung fehlgeschlagen (Kopplungsanfrage)")
    pruefe(s == 401 and len(e) == 1 and "Bob Bau" in e[0]["ziel"], "Kopplungsanfrage mit falschem Passwort", (s, e))
    req(H, "/api/hub/koppeln", {"code": "ABCD2345", "name": "Fremdes Handy"}); e = ein("Kopplungscode ungültig", bereich="anmeldung")
    pruefe(len(e) == 1 and e[0]["adresse"] == "127.0.0.1" and "Fremdes Handy" not in prot()[1]["personen"], "ungültiger Kopplungscode", e)

    # ---------------- Konten und Rechte
    benutzer("bob", name="Bob Bauer", rolle="Projektleiter")
    e = ein("Benutzer geändert")[0]; pruefe(aend(e) == {"Name": ("Bob Bau", "Bob Bauer"), "Rolle": ("Techniker", "Projektleiter")}, "Name und Rolle mit vorher und nachher", e)
    n = len(ein("Benutzer geändert")); benutzer("bob", name="Bob Bauer", rolle="Projektleiter")
    pruefe(len(ein("Benutzer geändert")) == n, "nichts geändert: kein Eintrag")
    benutzer("bob", rechte={"verw": ["wiki", "import"], "abmelden": 30}); benutzer("bob", rechte={"verw": ["wiki", "geraete"], "abmelden": 60, "anlagen": ["a1", "a3"]})
    e = ein("Rechte geändert"); a0, a1 = aend(e[0]), aend(e[1])
    pruefe(a1["Verwaltung"][0] == "Vorgabe der Rolle" and a1["Automatisch abmelden (Minuten)"] == ("Vorgabe der Rolle", "30"), "Rechte: vorher Vorgabe der Rolle", e[1])
    pruefe("dazu: Geräte koppeln" in a0["Verwaltung"][1] and "weg: Kundenliste importieren" in a0["Verwaltung"][1] and a0["Automatisch abmelden (Minuten)"] == ("30", "60") and "BMZ Halle" in a0["Anlagen"][1], "Rechte: was dazukam und wegfiel, mit Namen", e[0])
    t = req(H, "/api/anmelden", {"login": "bob", "passwort": PW["bob"], "geraet": "PC"})[1]["token"]
    benutzer("bob", passwort="neues-start-1")
    pruefe(ein("Startpasswort gesetzt")[0]["ziel"] == "Bob Bauer" and ein("Abmeldung durch den Server")[0]["wer"] == "Bob Bauer", "Startpasswort gesetzt, Anmeldungen beendet", ein("Abmeldung durch den Server"))
    req(H, "/api/anmelden", {"login": "bob", "passwort": "neues-start-1"}); benutzer("bob", aktiv=False)
    pruefe(aend(ein("Benutzer geändert")[0]) == {"Aktiv": ("ja", "nein")} and "deaktiviert" in ein("Abmeldung durch den Server")[0]["ziel"], "Deaktiviert: Eintrag und Abmeldung", ein("Abmeldung durch den Server"))
    setze("vorgaben", "einstellung", registrierung=True)
    req(H, "/api/registrieren", {"login": "nina.neu", "name": "Nina Neu", "passwort": "nina-passwort"})
    nid = next(b["id"] for b in req(H, "/api/benutzer", None, A)[1]["liste"] if b["login"] == "nina.neu")
    req(H, "/api/benutzer/" + nid, {"aktiv": True, "rolle": "Techniker", "antrag": None}, A, "PUT")
    pruefe(ein("Registrierung freigegeben")[0]["ziel"] == "Nina Neu" and aend(ein("Registrierung freigegeben")[0])["Rolle"][1] == "Techniker", "Registrierung freigegeben", ein("Registrierung freigegeben"))
    setze("rollenrechte", "einstellung", Projektleiter={"tv": 4, "verw": ["wiki"], "termine": "eigene"})
    e = ein("Vorgaben der Rolle geändert")[0]; pruefe(e["ziel"] == "Projektleiter" and e["bereich"] == "konten" and "weg" in aend(e)["Verwaltung"][1] and aend(e)["Termine planen"] == ("alle Termine planen", "nur eigene Termine planen") and len(e["aend"]) == 2, "Vorgaben der Rolle: gegen die mitgelieferten", e)
    setze("rollenrechte", "einstellung", Projektleiter=None)

    # ---------------- Einstellungen
    e = ein("Einstellung geändert: Vorgaben")[0]; pruefe(aend(e) == {"Registrierung": ("", "ja")} and e["bereich"] == "einstellungen", "Registrierung eingeschaltet", e)
    setze("vorgaben", "einstellung", sperrfristTage=14); setze("vorgaben", "einstellung", sperrfristTage=30, registrierung=True)
    e = ein("Einstellung geändert: Vorgaben")[0]; pruefe(aend(e) == {"Sperrfrist (Tage)": ("14", "30")}, "Sperrfrist vorher und nachher, Unverändertes fehlt", e)
    setze("listen", "einstellung", vertrag=["A", "B"]); setze("listen", "einstellung", vertrag=["A", "C"])
    pruefe(aend(ein("Einstellung geändert: Auswahllisten")[0]) == {"Vertragsarten": ("", "dazu: C · weg: B")}, "Auswahlliste: was dazukam und wegfiel", ein("Einstellung geändert: Auswahllisten")[0])
    n = prot()[1]["gesamt"]; setze("darstellung", "einstellung", **{"b_" + U.id["admin"]: {"farbe": "blau"}}); setze("n1", "notiz", text="geheime Notiz"); setze("a1", "anlage", standort="Keller")
    pruefe(prot()[1]["gesamt"] == n, "eigene Darstellung, Notizen und Anlagendaten kommen nicht ins Protokoll")

    # ---------------- Import und Löschen
    U.sync(H, A, {"id": "k9", "art": "kunde", "basis": 0, "felder": {"name": "Weg GmbH"}}, {"id": "k8", "art": "kunde", "basis": 0, "felder": {"name": "Ziel AG"}}, {"id": "k7", "art": "kunde", "basis": 0, "felder": {"name": "Quelle KG"}})
    U.sync(H, A, {"id": "k9", "art": "kunde", "basis": 10 ** 6, "weg": True, "felder": {}})
    pruefe(ein("Kunde gelöscht")[0]["ziel"] == "Weg GmbH", "Kunde gelöscht", ein("Kunde gelöscht"))
    U.sync(H, A, {"id": "k9", "art": "kunde", "basis": 10 ** 6, "weg": True, "felder": {}})
    pruefe(len(ein("Kunde gelöscht")) == 1, "erneut gesendet: kein zweiter Eintrag")
    U.sync(H, A, {"id": "k9", "art": "kunde", "basis": 10 ** 6, "wiederherstellen": True, "felder": {"name": "Weg GmbH"}})
    pruefe(ein("Kunde wiederhergestellt")[0]["ziel"] == "Weg GmbH", "Kunde wiederhergestellt")
    setze("k7", "kunde", zusammengefuehrt={"in": "k8"})
    pruefe(ein("Kunden zusammengeführt")[0]["ziel"] == "Quelle KG → Ziel AG", "Kunden zusammengeführt", ein("Kunden zusammengeführt"))
    U.sync(H, A, {"id": "p1", "art": "person", "basis": 0, "felder": {"name": "Max Alt"}}, {"id": "p2", "art": "person", "basis": 0, "felder": {"name": "Max Neu"}}); setze("p1", "person", zusammengefuehrt="p2")
    pruefe(ein("Techniker zusammengeführt")[0]["ziel"] == "Max Alt → Max Neu", "Techniker zusammengeführt")
    z = {"datum": "2026-12-30T10:00:00", "datei": "liste.xlsx", "von": "Ada Admin", "zahlen": {"kundenNeu": 12, "anlagenGeaendert": 3, "typen": 0}}
    setze("importlog", "einstellung", liste=[z]); setze("importlog", "einstellung", liste=[z, dict(z, datei="zwei.xlsx")])
    e = ein("Kundenliste importiert"); pruefe([x["ziel"] for x in e] == ["zwei.xlsx", "liste.xlsx"] and aend(e[0]) == {"Kunden neu": ("", "12"), "Anlagen geändert": ("", "3")}, "Kundenimport mit Zahlen", e)
    setze("a1", "anlage", imp_1767090000={"zeit": "2026-12-30T10:00:00", "von": "Ada Admin", "dateien": ["melder.csv"], "was": ["12 Melder neu"]})
    e = ein("Anlagendaten importiert"); pruefe(len(e) == 1 and "BMZ Halle" in e[0]["ziel"] and aend(e[0])["Dateien"][1] == "melder.csv" and e[0]["bereich"] == "import", "Anlagenimport", e)

    # ---------------- Ungewöhnliche Werte halten die Änderung nicht auf; 0, Löschen der Vorgaben, Notdienst lesbar
    r = U.sync(H, A, {"id": "rollenrechte", "art": "einstellung", "basis": 10**9, "felder": {"Techniker": {"termine": ["a"]}}}, {"id": "kx", "art": "kunde", "basis": 0, "felder": {"name": "Beifang GmbH"}})
    pruefe(any(x["id"] == "kx" for x in r.get("ergebnisse", r.get("antworten", []))) or "Beifang GmbH" in json.dumps(req(H, "/api/sync?seit=0", None, A)[1], ensure_ascii=False), "ungewöhnlicher Wert: die übrigen Änderungen kommen an", r)
    setze("importlog", "einstellung", liste=5); n = len(ein("Kundenliste importiert")); setze("importlog", "einstellung", liste=[dict(z, datei="drei.xlsx")])
    pruefe(len(ein("Kundenliste importiert")) == n + 1, "Importprotokoll nach ungewöhnlichem Stand", ein("Kundenliste importiert"))
    setze("rollenrechte", "einstellung", Techniker={"abmelden": 30}); setze("rollenrechte", "einstellung", Techniker={"abmelden": 0})
    e = ein("Vorgaben der Rolle geändert"); pruefe(aend(e[0]).get("Automatisch abmelden (Minuten)") == ("30", "0"), "0 steht als 0 da", e[0])
    setze("notdienst", "einstellung", vorlauf=0, az_1={"von": "08:00", "bis": "17:00"}); setze("notdienst", "einstellung", vorlauf=5, az_1={"von": "", "bis": ""})
    e = ein("Einstellung geändert: Arbeitszeit & Notdienst"); pruefe(aend(e[0]) == {"Erinnerung (Tage vorher)": ("0", "5"), "Arbeitszeit Montag": ("08:00–17:00", "keine")}, "Notdienst lesbar", e[0])
    setze("rollenrechte", "einstellung", Techniker={"abmelden": 60}); n = len(ein("Vorgaben der Rolle geändert")); U.sync(H, A, {"id": "rollenrechte", "art": "einstellung", "basis": 10**9, "felder": {}, "weg": True})
    pruefe(len(ein("Vorgaben der Rolle geändert")) > n, "gelöschte Rollenvorgaben stehen im Protokoll")

    # ---------------- Geräte, Server
    U.koppeln("g1", "tom"); gid = req(H, "/api/kopplung/geraete", None, A)[1]["liste"][0]["id"]
    req(H, "/api/kopplung/geraete/" + gid, {"name": "Handy Tom", "frist": 7}, A, "PUT")
    e = ein("Gerät geändert"); pruefe(len(e) == 1 and aend(e[0]) == {"Name": ("Gerät g1", "Handy Tom"), "Sperrfrist (Tage)": ("Vorgabe", "7")} and e[0]["bereich"] == "geraete", "Name und Frist eines Geräts", e)
    req(H, "/api/sicherung", {}, A); req(H, "/api/export", None, A)
    pruefe(ein("Sicherung")[0]["bereich"] == "server" and ein("Export"), "Sicherung und Export")
    req(H, "/api/mail/einstellungen", {"absender": "ada@example.org", "server": "smtp.example.org", "port": 587, "sicherheit": "starttls", "benutzer": "ada", "passwort": "mail-geheim-77"}, A, "PUT")
    e = ein("E-Mail-Zugang geändert"); pruefe(len(e) == 1 and aend(e[0])["Kennwort"] == ("", "geändert") and e[0]["bereich"] == "einstellungen", "E-Mail-Zugang", e)

    # ---------------- Filter, CSV, Fristen
    pruefe(all(e["bereich"] == "import" for e in prot(bereich="import")[1]["eintraege"]) and prot(suche="ziel ag")[1]["gesamt"] == 1 and prot(suche="z")[1]["gesamt"] == prot()[1]["gesamt"], "Filter Bereich, Suche ab 2 Zeichen")
    pruefe(len(prot(max=5)[1]["eintraege"]) == 5 and prot(max="quatsch")[0] == 200 and prot(von="2999-01-01")[1]["gesamt"] == 0, "Höchstzahl, Zeitraum")
    s, x = req(H, "/api/protokoll/csv?bereich=anmeldung", None, A)
    pruefe(s == 200 and x["name"].endswith(".csv") and "'=niemand" in x["text"] and "Kunde gelöscht" not in x["text"], "CSV mit den gesetzten Filtern", x if s != 200 else x["text"][:300])
    pruefe("Bereich: Anmeldung" in ein("Serverprotokoll gespeichert")[0]["ziel"], "Speichern steht im Protokoll", ein("Serverprotokoll gespeichert"))
    pruefe(req(H, "/api/protokoll/fristen", {"anmeldung": 1, "verwaltung": 730}, A, "PUT")[0] == 400, "nur angebotene Fristen")
    s, x = req(H, "/api/protokoll/fristen", {"anmeldung": 30, "verwaltung": 1095}, A, "PUT")
    pruefe(s == 200 and prot()[1]["fristen"] == {"anmeldung": 30, "verwaltung": 1095} and aend(ein("Aufbewahrung des Serverprotokolls geändert")[0]) == {"Anmeldung (Tage)": ("90", "30"), "Übrige Bereiche (Tage)": ("730", "1095")}, "Aufbewahrung ändern", ein("Aufbewahrung des Serverprotokolls geändert"))
    alles = json.dumps(prot(max=5000)[1], ensure_ascii=False)
    pruefe(not any(g in alles for g in ("falsch-geheim", "ABCD2345", "mail-geheim-77", "neues-start-1", "nina-passwort", "geheime Notiz") + tuple(PW.values())), "keine Passwörter und Notizinhalte im Protokoll")
    # Gerät: eigener kurzer Verlauf, kein Serverprotokoll
    t = U.anmelden("g1", "tom"); s, x = req(U.url("g1"), "/api/protokoll", None, t); pruefe(s in (403, 404), "am Gerät kein Serverprotokoll", (s, x))

    # ---------------- Neustart: neue Version, ältere Datenbank
    U.stopp("host"); c = U.hostdb()
    c.execute("UPDATE meta SET v='1.0.0' WHERE k='protokoll_version'"); c.execute("INSERT INTO sitzungen(h,benutzer,geraet,ablauf) VALUES('alt',?,'Altes Handy',1)", (U.id["tom"],))
    c.execute("DROP INDEX verlauf_bereich"); [c.execute("ALTER TABLE verlauf DROP COLUMN " + s_) for s_ in ("bereich", "adresse", "aend", "anzahl", "bis")]
    c.commit(); n = c.execute("SELECT COUNT(*) FROM verlauf").fetchone()[0]; c.close(); U.start_host()
    x = prot(max=5000)[1]; pruefe(x["gesamt"] == n + 1 and ein("Neue Version")[0]["aend"][0][1] == "1.0.0" and len(ein("Kunde gelöscht", bereich="import")) == 1, "ältere Datenbank: alles da, Bereiche ergänzt, neue Version vermerkt", (n, x["gesamt"]))
    U.stopp("host"); U.start_host(); pruefe(prot()[1]["gesamt"] == n + 1, "Neustart ohne neue Version: kein Eintrag")
finally:
    U.ende()
print("Servertests Serverprotokoll: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
