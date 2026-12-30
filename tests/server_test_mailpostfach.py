"""Servertests – allgemeines Mail-Postfach (30.12.2026):
Ohne Eintrag des Administrators sendet jeder über seinen eigenen Ausgangsserver, wie bisher. Trägt der Administrator ein allgemeines
Postfach ein, gehen alle Mails darüber hinaus; eigene Ausgangsserver ruhen. Jeder Benutzer gibt seine eigene Adresse an: Dorthin geht
eine Blindkopie jeder Mail, die er versendet, und sie steht als Antwortadresse in der Mail.
Aufruf: python tests/server_test_mailpostfach.py"""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, frei

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "helfer"))
from smtp_test import POST, starten

(SMTP_PORT, srv), ZU = starten(), frei()          # ZU: dort hört niemand
U = Umgebung()
KW_TOM, KW_ALLG = "Erfunden-Tom-4711", "Erfunden-Service-9911"      # erfundene Kennwörter der Test-Mailkonten
KUNDE = "kunde@kunde.example"


def konto(login, **mehr):
    return dict({"absender": login + "@firma.example", "absender_name": login.title() + " Test", "server": "127.0.0.1", "port": SMTP_PORT, "sicherheit": "keine", "benutzer": login + "@firma.example"}, **mehr)


def allgemein(**mehr):
    return dict({"absender": "service@firma.example", "absender_name": "Musterfirma Service", "server": "127.0.0.1", "port": SMTP_PORT, "sicherheit": "keine", "benutzer": "service"}, **mehr)


def senden(tok, betreff="Protokoll"):
    return req(U.host, "/api/mail/senden", {"anlage": "", "an": KUNDE, "betreff": betreff, "text": "Guten Tag"}, tok)


def zeile(benutzer):
    c = U.hostdb(); r = c.execute("SELECT d,pw FROM kontomail WHERE benutzer=?", (benutzer,)).fetchone(); c.close()
    return (json.loads(r[0]), r[1]) if r else None


def in_dateien(text):
    return [os.path.basename(p) for p in glob.glob(os.path.join(U.tmp, "daten", "servicebuch.db*")) if text.encode() in open(p, "rb").read()]


try:
    U.start_host(); U.einrichten()
    T, P, B, A = U.tok["tom"], U.tok["paula"], U.tok["bob"], U.A

    print("Ohne allgemeines Postfach: wie bisher")
    s, x = req(U.host, "/api/mail/einstellungen", konto("tom", passwort=KW_TOM), T, "PUT"); pruefe(s == 200, "Tom trägt seinen eigenen Ausgangsserver ein", (s, x))
    s, x = senden(T); m = POST[-1] if POST else {}
    pruefe(s == 200 and m.get("anmeldung") == ("tom@firma.example", KW_TOM) and m.get("von") == "tom@firma.example" and m.get("an") == [KUNDE], "Tom sendet über seinen eigenen Server", (s, x, m))
    s, x = senden(P); pruefe(s == 409 and "Ausgangsserver" in str(x.get("fehler", "")), "Paula ohne Einstellungen: Hinweis auf den eigenen Ausgangsserver", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", None, T); pruefe(s == 200 and x.get("allgemein") is None, "Einstellungen melden: kein allgemeines Postfach", x)
    s, x = req(U.host, "/api/mail/allgemein", None, A); pruefe(s == 200 and x.get("aktiv") is False, "Administrator sieht: keines eingetragen", (s, x))

    print("Nur der Administrator stellt es ein")
    for wer, tok in (("Techniker", T), ("Projektleiter", P)):
        s, x = req(U.host, "/api/mail/allgemein", allgemein(passwort=KW_ALLG), tok, "PUT"); pruefe(s == 403, wer + " darf es nicht eintragen", (s, x))
        s, x = req(U.host, "/api/mail/allgemein", None, tok); pruefe(s == 403, wer + " darf die Einstellungen nicht lesen", (s, x))
    s, x = req(U.host, "/api/mail/allgemein", allgemein(absender="kein-at", passwort=KW_ALLG), A, "PUT"); pruefe(s == 400 and "Ungültige" in str(x.get("fehler", "")), "ungültige Adresse: Meldung", (s, x))
    s, x = req(U.host, "/api/mail/allgemein", allgemein(server="", passwort=KW_ALLG), A, "PUT"); pruefe(s == 400, "ohne Ausgangsserver: Meldung", (s, x))
    s, x = req(U.host, "/api/mail/allgemein", allgemein(passwort=KW_ALLG), A, "PUT"); pruefe(s == 200, "Administrator trägt das allgemeine Postfach ein", (s, x))
    z = zeile("@allgemein"); pruefe(bool(z) and z[1].startswith("mk1:") and not in_dateien(KW_ALLG), "sein Kennwort liegt verschlüsselt in der Datenbank", z)
    s, x = req(U.host, "/api/mail/allgemein", None, A)
    pruefe(s == 200 and x.get("aktiv") is True and x.get("absender") == "service@firma.example" and x.get("pw_gesetzt") is True and KW_ALLG not in str(x), "Administrator liest die Einstellungen ohne Kennwort", x)
    c = U.hostdb(); v = c.execute("SELECT aktion, ziel FROM verlauf ORDER BY id DESC LIMIT 1").fetchone(); c.close()
    pruefe(v and "Postfach" in v[0] and KW_ALLG not in str(v), "Eintrag im Verlauf", v)

    print("Versand über das allgemeine Postfach")
    s, x = req(U.host, "/api/mail/einstellungen", None, T)
    pruefe(s == 200 and (x.get("allgemein") or {}).get("absender") == "service@firma.example" and KW_ALLG not in str(x) and "benutzer" not in (x.get("allgemein") or {}), "Tom erfährt Adresse und Name des allgemeinen Postfachs, sonst nichts", x)
    s, x = senden(T); m = POST[-1]
    pruefe(s == 200 and m["anmeldung"] == ("service", KW_ALLG) and m["von"] == "service@firma.example", "Toms Mail geht über das allgemeine Postfach", (s, x, m))
    pruefe(sorted(m["an"]) == sorted([KUNDE, "tom@firma.example"]), "Blindkopie an Toms eigene Adresse", m["an"])
    pruefe("bcc" not in m["kopf"] and "tom@firma.example" not in m["kopf"].get("to", "") + m["kopf"].get("cc", ""), "… für den Empfänger nicht sichtbar", m["kopf"])
    pruefe("service@firma.example" in m["kopf"].get("from", "") and "Tom Test" in m["kopf"].get("from", ""), "Absender: allgemeine Adresse mit Toms Namen", m["kopf"].get("from"))
    pruefe(m["kopf"].get("reply-to") == "tom@firma.example", "Antworten gehen an Toms eigene Adresse", m["kopf"].get("reply-to"))
    s, x = req(U.host, "/api/mail/vorschlag?anlage=a2", None, P); pruefe(s == 200 and x.get("bereit") is True, "Paula ohne eigene Einstellungen: Versand ist bereit", (s, x))
    s, x = senden(P); m = POST[-1]
    pruefe(s == 200 and m["von"] == "service@firma.example" and m["an"] == [KUNDE] and "reply-to" not in m["kopf"], "Paula ohne eigene Adresse: Versand ohne Blindkopie und Antwortadresse", (s, x, m))
    pruefe("Musterfirma Service" in m["kopf"].get("from", ""), "… mit dem Namen des allgemeinen Postfachs", m["kopf"].get("from"))
    s, x = req(U.host, "/api/mail/einstellungen", {"absender": "paula@firma.example", "signatur": "Gruß Paula"}, P, "PUT"); pruefe(s == 200, "Paula trägt nur ihre eigene Adresse ein", (s, x))
    s, x = senden(P); m = POST[-1]; pruefe(s == 200 and sorted(m["an"]) == sorted([KUNDE, "paula@firma.example"]) and m["kopf"].get("reply-to") == "paula@firma.example", "danach: Blindkopie und Antwortadresse", m)
    s, x = req(U.host, "/api/mail/einstellungen", {"absender": "tom@firma.example", "absender_name": "Tom Test", "antwort_an": "buero@firma.example"}, T, "PUT")
    z = zeile(U.id["tom"]); pruefe(s == 200 and z[0].get("server") == "127.0.0.1" and z[0].get("benutzer") == "tom@firma.example" and z[1].startswith("mk1:"), "Toms eigener Ausgangsserver bleibt gespeichert", z)
    s, x = senden(T); m = POST[-1]; pruefe(m["kopf"].get("reply-to") == "buero@firma.example" and "tom@firma.example" in m["an"], "eigene Antwortadresse hat Vorrang", m)

    print("Testmail")
    s, x = req(U.host, "/api/mail/test", {}, T); m = POST[-1]
    pruefe(s == 200 and x.get("an") == "tom@firma.example" and m["an"] == ["tom@firma.example"] and m["anmeldung"] == ("service", KW_ALLG), "Testmail geht über das allgemeine Postfach an die eigene Adresse", (s, x, m))
    n = len(POST); s, x = req(U.host, "/api/mail/test", {}, B); pruefe(s == 409 and "eigene" in str(x.get("fehler", "")).lower() and len(POST) == n, "ohne eigene Adresse: Hinweis statt Testmail", (s, x))
    s, x = req(U.host, "/api/mail/allgemein/test", {}, A); m = POST[-1]
    pruefe(s == 200 and m["an"] == ["service@firma.example"] and m["anmeldung"] == ("service", KW_ALLG), "Administrator prüft das Postfach mit einer Testmail an dessen Adresse", (s, x, m))
    s, x = req(U.host, "/api/mail/allgemein/test", {}, T); pruefe(s == 403, "… nur er", (s, x))

    print("Speichern ohne Kennwort, Postausgang")
    s, x = req(U.host, "/api/mail/allgemein", allgemein(port=ZU), A, "PUT"); z = zeile("@allgemein")
    pruefe(s == 200 and z[1].startswith("mk1:"), "Speichern ohne Kennwort behält das bisherige", (s, x))
    n = len(POST); s, x = senden(T, "Wartet"); pruefe(s == 202 and x.get("wartet") and len(POST) == n, "Postfach nicht erreichbar: Mail wartet im Postausgang", (s, x))
    s, x = req(U.host, "/api/mail/allgemein", allgemein(), A, "PUT")
    s, x = req(U.host, "/api/mail/postausgang/senden", {}, T); m = POST[-1]
    pruefe(s == 200 and x.get("gesendet") == 1 and m["anmeldung"] == ("service", KW_ALLG) and "tom@firma.example" in m["an"] and m["kopf"].get("reply-to") == "buero@firma.example",
           "nachgesendet über das allgemeine Postfach, mit Blindkopie und Antwortadresse", (s, x, m))

    print("Gekoppeltes Gerät: Versand über den Server, das Kennwort bleibt dort")
    TG = U.koppeln("g1", "tom"); U.jetzt("g1", TG); GER = U.url("g1")
    s, x = req(GER, "/api/mail/einstellungen", None, TG)
    pruefe(s == 200 and (x.get("allgemein") or {}).get("absender") == "service@firma.example", "das Gerät kennt das allgemeine Postfach (Adresse und Name)", x)
    s, x = req(GER, "/api/mail/einstellungen", {"absender": "tom@firma.example", "absender_name": "Tom Test", "antwort_an": "tom.unterwegs@firma.example"}, TG, "PUT"); pruefe(s == 200, "eigene Angaben am Gerät speichern", (s, x))
    s, x = req(GER, "/api/mail/vorschlag?anlage=a1", None, TG); pruefe(s == 200 and x.get("bereit") is True and x.get("allgemein") == "service@firma.example", "Versand am Gerät ist bereit", (s, x))
    n = len(POST); s, x = req(GER, "/api/mail/senden", {"anlage": "a1", "an": KUNDE, "betreff": "Vom Gerät", "text": "Guten Tag"}, TG); m = POST[-1]
    pruefe(s == 200 and len(POST) == n + 1 and m["anmeldung"] == ("service", KW_ALLG) and m["von"] == "service@firma.example", "Mail vom Gerät geht über das allgemeine Postfach", (s, x, m))
    pruefe(sorted(m["an"]) == sorted([KUNDE, "tom@firma.example"]) and m["kopf"].get("reply-to") == "tom.unterwegs@firma.example" and "Tom Test" in m["kopf"].get("from", ""),
           "… mit Blindkopie, Antwortadresse und Namen, wie am Gerät gerade eingetragen (noch vor dem Abgleich)", m)
    con = U.db("g1"); zeilen = con.execute("SELECT benutzer FROM g_kontomail").fetchall(); nachweis = con.execute("SELECT id, status FROM g_mailversand ORDER BY id DESC LIMIT 1").fetchone(); con.close()
    pruefe(len(zeilen) == 1, "am Gerät liegt keine Zeile für das allgemeine Postfach", zeilen)
    pruefe(not [f for f in glob.glob(os.path.join(U.ger["g1"]["daten"], "**", "*"), recursive=True) if os.path.isfile(f) and KW_ALLG.encode() in open(f, "rb").read()], "… und sein Kennwort steht in keiner Datei des Geräts")
    pruefe(bool(nachweis) and nachweis[1] == "gesendet", "Versandnachweis am Gerät", nachweis)
    c = U.hostdb(); v = c.execute("SELECT wer, aktion, ziel FROM verlauf WHERE aktion='Mail gesendet' ORDER BY id DESC LIMIT 1").fetchone(); c.close()
    pruefe(bool(v) and v[0] == "Tom Tech" and "Vom Gerät" in v[2], "Verlauf am Server nennt den Absender", v)
    s, x = req(GER, "/api/mail/test", {}, TG); m = POST[-1]; pruefe(s == 200 and m["an"] == ["tom@firma.example"], "Testmail vom Gerät an die eigene Adresse", (s, x, m))
    TA = U.koppeln("g2", "admin"); s, x = req(U.url("g2"), "/api/mail/allgemein", allgemein(passwort="x"), TA, "PUT"); pruefe(s == 400 and "am Server" in str(x.get("fehler", "")), "auf einem Gerät lässt sich das Postfach nicht einstellen", (s, x))
    U.stopp("host")
    n = len(POST); s, x = req(GER, "/api/mail/senden", {"anlage": "a1", "an": KUNDE, "betreff": "Ohne Server", "text": "Guten Tag"}, TG)
    pruefe(s == 202 and x.get("wartet") and "Server" in str(x.get("hinweis", "")) and len(POST) == n, "Server nicht erreichbar: Mail wartet im Postausgang des Geräts", (s, x))
    U.start_host()
    s, x = req(GER, "/api/mail/postausgang/senden", {}, TG); m = POST[-1]
    pruefe(s == 200 and x.get("gesendet") == 1 and len(POST) == n + 1 and "tom@firma.example" in m["an"] and m["kopf"].get("subject") == "Ohne Server", "sobald der Server wieder da ist, geht sie hinaus", (s, x, m))
    U.admin_neu(); A = U.A

    print("Neustart, Entfernen")
    U.stopp("host"); U.start_host()
    s, x = senden(T); m = POST[-1]; pruefe(s == 200 and m["anmeldung"] == ("service", KW_ALLG), "gilt nach dem Neustart weiter", (s, x, m))
    s, x = req(U.host, "/api/mail/allgemein", None, T, "DELETE"); pruefe(s == 403, "Techniker darf es nicht entfernen", (s, x))
    s, x = req(U.host, "/api/mail/allgemein", None, A, "DELETE"); pruefe(s == 200 and zeile("@allgemein") is None, "Administrator entfernt das allgemeine Postfach", (s, x))
    s, x = senden(T); m = POST[-1]
    pruefe(s == 200 and m["anmeldung"] == ("tom@firma.example", KW_TOM) and m["von"] == "tom@firma.example" and m["an"] == [KUNDE], "Tom sendet wieder über seinen eigenen Server", (s, x, m))
    s, x = senden(P); pruefe(s == 409 and "Ausgangsserver" in str(x.get("fehler", "")), "Paula braucht wieder einen eigenen Ausgangsserver", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", None, T); pruefe(x.get("allgemein") is None and x.get("server") == "127.0.0.1", "Einstellungen zeigen wieder den eigenen Server", x)
    n = len(POST); s, x = req(GER, "/api/mail/senden", {"anlage": "a1", "an": KUNDE, "betreff": "Nach dem Entfernen", "text": "Guten Tag"}, TG)
    pruefe(s in (409, 502) and "allgemein" in str(x.get("fehler", "")).lower() and len(POST) == n, "Gerät vor dem Abgleich: der Server lehnt ab, weil es kein allgemeines Postfach mehr gibt", (s, x))
    U.jetzt("g1", TG); s, x = req(GER, "/api/mail/einstellungen", None, TG); pruefe(s == 200 and x.get("allgemein") is None, "nach dem Abgleich zeigt das Gerät wieder den eigenen Ausgangsserver", x)
finally:
    U.ende(); srv.shutdown()

print("\n%d Prüfungen bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
for f in fehler:
    print("  FEHLER: " + f)
sys.exit(1 if fehler else 0)
