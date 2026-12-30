"""Servertests: Anmeldeschutz (30.12.2026) – Wartezeiten, bekannte Browser, Sperre und Freigabe, Kopplungsanfrage, Regeln für neue Passwörter.
„Fremde“ Anfragen kommen von 127.0.0.2 ff. (gelten nicht als Server-PC). Aufruf: python tests/server_test_anmeldeschutz.py"""
import http.client, json, os, sqlite3, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []
def pruefe(b, t, zeig=None):
    global ok
    if b: ok += 1; print("  ok  " + t)
    else: fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])

U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "bob", "paula")); H, A = U.host, U.tok["admin"]

    def von(adr, pfad, daten, token=None, m="POST"):
        c = http.client.HTTPConnection("127.0.0.1", U.hp, timeout=30, source_address=(adr, 0))
        c.request(m, pfad, json.dumps(daten) if daten is not None else None, {"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
        r = c.getresponse(); x = json.loads(r.read() or b"{}"); c.close(); return r.status, x
    def an(adr, login, pw, browser=""):
        return von(adr, "/api/anmelden", {"login": login, "passwort": pw, "browser": browser, "geraet": "Test"})
    prot = lambda **f: req(H, "/api/protokoll?max=500&" + "&".join("%s=%s" % x for x in f.items()), None, A)[1]["eintraege"]
    def versuche_eintragen(login, n, adr="198.51.100.%d"):      # Vorgeschichte: n Fehlversuche von fremden Adressen
        c = sqlite3.connect(os.path.join(U.tmp, "daten", "anmeldeschutz.db"), timeout=10)
        c.executemany("INSERT INTO versuch(login,adresse,zeit) VALUES(?,?,?)", [(login, adr % i, time.time() - 60) for i in range(n)]); c.commit(); c.close()

    # ---------------- Wartezeit mit Restzeit, für vorhandene und nicht vorhandene Namen gleich
    s, x = an("127.0.0.2", "tom", PW["tom"]); tom_br = x.get("browser") or ""
    pruefe(s == 200 and len(tom_br) == 43, "Anmeldung liefert die Kennung des Browsers", (s, list(x)))
    pruefe("neuer Browser" in prot(bereich="anmeldung")[0]["ziel"], "neuer Browser steht im Protokoll", prot(bereich="anmeldung")[0])
    pruefe(an("127.0.0.2", "tom", PW["tom"], tom_br)[1].get("browser") == tom_br and "neuer Browser" not in prot(bereich="anmeldung")[0]["ziel"], "beim zweiten Mal bekannt")
    erg = {}
    for name in ("bob", "gibtsnicht"):
        L = [an("127.0.0.3", name, "falsch-%d" % i) for i in range(6)]; erg[name] = [(s, {k: v for k, v in x.items() if k != "warten"}) for s, x in L]
        pruefe([s for s, _ in L] == [401] * 5 + [429] and 50 <= L[5][1]["warten"] <= 60 and "1 Minute" in L[5][1]["fehler"], "fünf Versuche, dann Restzeit: " + name, L[5])
    pruefe(erg["bob"] == erg["gibtsnicht"], "Antworten verraten nicht, ob es das Konto gibt", erg)
    pruefe(an("127.0.0.3", "bob", PW["bob"])[0] == 429 and an("127.0.0.4", "bob", PW["bob"])[0] == 200, "andere Adresse zählt für sich")
    U.stopp("host"); U.start_host(); pruefe(an("127.0.0.3", "gibtsnicht", "x")[0] == 429, "Wartezeit übersteht den Neustart")
    pruefe(any("1 Minute" in e["ziel"] for e in prot(bereich="anmeldung") if "gesperrt" in e["aktion"]), "Wartezeit steht im Protokoll")

    # ---------------- Hinweis und Sperre
    s, x = req(H, "/api/anmeldeschutz", None, A); pruefe(s == 200 and x["liste"] == [], "keine Hinweise", x)
    pruefe(req(H, "/api/anmeldeschutz", None, U.tok["paula"])[0] == 403, "nur für Administratoren")
    versuche_eintragen("tom", 19); versuche_eintragen("gibtsnicht", 30); [an("127.0.0.5", "tom", "falsch") for i in range(5)]
    s, x = req(H, "/api/anmeldeschutz", None, A)
    pruefe(len(x["liste"]) == 1 and x["liste"][0]["login"] == "tom" and x["liste"][0]["name"] and x["liste"][0]["anzahl"] == 24 and not x["liste"][0]["bis"], "Hinweis ab 20 Fehlversuchen, nur vorhandene Konten", x)
    versuche_eintragen("tom", 25, "203.0.113.%d"); an("127.0.0.6", "tom", "falsch")
    s, x = an("127.0.0.7", "tom", PW["tom"]); pruefe(s == 429 and x.get("art") == "gesperrt" and x["warten"] > 86000 and "Administrator" in x["fehler"], "unbekannter Browser gesperrt", (s, x))
    s, x = an("127.0.0.7", "tom", PW["tom"], tom_br); h = x.get("fehlversuche") or {}
    pruefe(s == 200 and h.get("anzahl") == 6 and h.get("adresse") == "127.0.0.6" and h.get("zeit"), "bekannter Browser geht weiter und zeigt den Hinweis", (s, h))
    pruefe("fehlversuche" not in an("127.0.0.7", "tom", PW["tom"], tom_br)[1], "Hinweis nur einmal")
    pruefe(an("127.0.0.1", "tom", PW["tom"])[0] == 200, "am Server-PC geht es weiter")
    e = [x for x in prot(bereich="anmeldung") if x["aktion"] == "Anmeldung für unbekannte Browser gesperrt"]; pruefe(len(e) == 1 and e[0]["wer"].lower().startswith("tom"), "Sperre steht im Protokoll", e)
    pruefe(req(H, "/api/anmeldeschutz/freigeben", {"login": "tom"}, U.tok["paula"])[0] == 403 and req(H, "/api/anmeldeschutz", None, A)[1]["liste"][0]["bis"], "freigeben nur Administratoren")
    pruefe(req(H, "/api/anmeldeschutz/freigeben", {"login": "tom"}, A)[0] == 200 and an("127.0.0.7", "tom", PW["tom"])[0] == 200 and req(H, "/api/anmeldeschutz", None, A)[1]["liste"] == [], "Freigabe")
    pruefe(prot(bereich="anmeldung")[1]["aktion"].startswith("Anmeldung freigegeben") or any(e["aktion"].startswith("Anmeldung freigegeben") and e["wer"] == "Ada Admin" for e in prot()), "Freigabe steht im Protokoll")

    # ---------------- Browser nachträglich merken, Passwortwechsel, Deaktivierung
    s, x = von("127.0.0.8", "/api/browser", {}, U.tok["bob"]); bob_br = x.get("browser"); pruefe(s == 200 and len(bob_br) == 43, "schon angemeldeter Browser wird bekannt", (s, x))
    s, x = von("127.0.0.8", "/api/passwort", {"alt": PW["bob"], "neu": "neues-Bob-1", "browser": bob_br}, U.tok["bob"]); bob = x.get("token")
    versuche_eintragen("bob", 55); an("127.0.0.9", "bob", "falsch")
    pruefe(an("127.0.0.10", "bob", "neues-Bob-1")[0] == 429 and an("127.0.0.10", "bob", "neues-Bob-1", bob_br)[0] == 200, "nach dem eigenen Passwortwechsel bleibt nur dieser Browser bekannt")
    req(H, "/api/benutzer/" + U.id["bob"], {"passwort": "start-Bob-2"}, A, "PUT"); pruefe(an("127.0.0.10", "bob", "start-Bob-2", bob_br)[0] == 429, "neues Startpasswort: Browser unbekannt")

    # ---------------- Befunde der Durchsicht
    e1, e2 = [von("127.0.0.21", "/api/anmelden", {"login": n, "passwort": "x", "browser": "\ud800"}) for n in ("tom", "gibtsnicht2")]
    pruefe(e1 == e2 and e1[0] == 401, "unlesbare Browserkennung: gleiche Antwort", (e1, e2))
    pruefe(req(H, "/api/benutzer", {"login": "Özlem", "name": "Oezlem Test", "rolle": "Techniker", "passwort": "start12345"}, A)[0] == 200, "Konto mit Umlaut")
    versuche_eintragen("özlem", 55); an("127.0.0.22", "Özlem", "falsch"); x = [y for y in req(H, "/api/anmeldeschutz", None, A)[1]["liste"] if y["login"] == "özlem"]
    pruefe(x and x[0]["bis"] and req(H, "/api/anmeldeschutz/freigeben", {"login": "özlem"}, A)[0] == 200 and an("127.0.0.22", "Özlem", "start12345")[0] == 200, "Freigabe bei Anmeldename mit Umlaut", x)
    def proxy(xff, login, pw):      # Reverse-Proxy auf demselben Rechner
        c = http.client.HTTPConnection("127.0.0.1", U.hp, timeout=30); c.request("POST", "/api/anmelden", json.dumps({"login": login, "passwort": pw}), {"Content-Type": "application/json", "X-Forwarded-For": xff}); r_ = c.getresponse(); y = json.loads(r_.read()); c.close(); return r_.status, y
    pruefe([proxy("203.0.113.9, 198.51.100.77", "gibtsnicht3", "x")[0] for i in range(6)] == [401] * 5 + [429] and proxy("198.51.100.78", "gibtsnicht3", "x")[0] == 401, "Reverse-Proxy: es zählt die Adresse des Besuchers")
    versuche_eintragen("gibtsnicht4", 55); proxy("198.51.100.79", "gibtsnicht4", "x"); pruefe(proxy("127.0.0.1", "gibtsnicht4", "x")[0] == 429, "Reverse-Proxy: gilt nicht als Server-PC")
    t = an("127.0.0.22", "Özlem", "start12345")[1]["token"]
    pruefe([von("127.0.0.22", "/api/passwort", {"alt": "geraten%d" % i, "neu": "neues-Passwort-9"}, t)[0] for i in range(6)] == [400] * 5 + [429], "bisheriges Passwort: dieselben Wartezeiten")

    # ---------------- Kopplungsanfrage und gekoppeltes Gerät
    anf = lambda adr, login, pw: von(adr, "/api/hub/anfrage", {"login": login, "passwort": pw, "name": "Handy"})
    pruefe([anf("127.0.0.11", "paula", "falsch")[0] for i in range(6)] == [401] * 5 + [429] and an("127.0.0.11", "paula", PW["paula"])[0] == 429, "Kopplungsanfrage: dieselbe Zählung wie die Anmeldung")
    versuche_eintragen("paula", 60); an("127.0.0.12", "paula", "falsch"); pruefe(anf("127.0.0.13", "paula", PW["paula"])[0] == 429, "gesperrt gilt auch für neue Geräte")

    # ---------------- Regeln für neue Passwörter (ohne „einfach“ in den Einstellungen)
    U.stopp("host"); p = os.path.join(U.tmp, "einstellungen.json"); c = json.load(open(p)); c.pop("passwortregeln", None); json.dump(c, open(p, "w")); U.start_host()
    neu = lambda pw, **x: req(H, "/api/benutzer", dict({"login": "mia", "name": "Mia Muster", "rolle": "Techniker", "passwort": pw}, **x), A)
    pruefe(neu("start12345")[0] == 400 and "12 Zeichen" in neu("start12345")[1]["fehler"] and neu("Passwort2026!")[0] == 400 and neu("Mustergarten77")[0] == 400, "Startpasswort: Länge, häufig, Name")
    pruefe(neu("Regal-Lampe-Wolke")[0] == 200 and req(H, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[0] == 200, "gutes Passwort geht, bestehende gelten weiter")
    t = req(H, "/api/anmelden", {"login": "tom", "passwort": PW["tom"]})[1]["token"]
    pruefe(req(H, "/api/passwort", {"alt": PW["tom"], "neu": "kurz12345"}, t)[0] == 400 and req(H, "/api/passwort", {"alt": PW["tom"], "neu": "drei gelbe Schirme"}, t)[0] == 200, "eigenes Passwort ändern")
    # ---------------- beschädigte Datei
    U.stopp("host"); open(os.path.join(U.tmp, "daten", "anmeldeschutz.db"), "wb").write(b"kaputt" * 900); U.start_host()
    pruefe(an("127.0.0.14", "tom", "drei gelbe Schirme")[0] == 200, "beschädigte Zählung hält keine Anmeldung auf")
    pruefe("anmeldeschutz" not in " ".join(os.listdir(os.path.join(U.tmp, "daten", "sicherung"))), "nicht in den Sicherungen")
finally:
    U.ende()
print("Servertests Anmeldeschutz: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler: print("   - " + f)
sys.exit(1 if fehler else 0)
