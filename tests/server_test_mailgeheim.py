"""Servertests – Kennwort des eigenen Mail-Kontos am Server (30.12.2026):
Der Server speichert das Kennwort des Ausgangsservers verschlüsselt; der Schlüssel liegt in einer eigenen Datei neben der Datenbank
(daten/mail.schluessel), nicht in ihr. Bestehende Einträge stellt der Server beim Start um. Fehlt der Schlüssel (Umzug auf einen
anderen Rechner ohne diese Datei), gilt das Kennwort als nicht gesetzt und wird einmal neu eingetragen.
Aufruf: python tests/server_test_mailgeheim.py"""
import base64, glob, os, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, frei

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


ANMELDUNG, POST = [], []          # am Test-Mailserver angekommen: (benutzer, kennwort) und (von, [an])


class Smtp(socketserver.StreamRequestHandler):
    """Sehr kleiner SMTP-Testserver mit Anmeldung (AUTH PLAIN), ohne Verschlüsselung."""
    def handle(self):
        w = lambda t: (self.wfile.write((t + "\r\n").encode()), self.wfile.flush())
        w("220 test"); von, an = "", []
        while True:
            z = self.rfile.readline()
            if not z:
                return
            b = z.decode("utf-8", "replace").strip(); u = b.upper()
            if u.startswith("EHLO"): w("250-test"); w("250 AUTH PLAIN")
            elif u.startswith("AUTH PLAIN"):
                teile = base64.b64decode(b.split()[2]).decode("utf-8", "replace").split("\0")
                ANMELDUNG.append((teile[1], teile[2])); w("235 ok")
            elif u.startswith("MAIL FROM"): von = b[10:]; w("250 ok")
            elif u.startswith("RCPT TO"): an.append(b[8:].strip("<> ")); w("250 ok")
            elif u == "DATA":
                w("354 los")
                while self.rfile.readline() not in (b".\r\n", b".\n", b""):
                    pass
                POST.append((von, an)); von, an = "", []; w("250 ok")
            elif u == "QUIT": w("221 bye"); return
            else: w("250 ok")


SMTP_PORT = frei()
srv = socketserver.ThreadingTCPServer(("127.0.0.1", SMTP_PORT), Smtp); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = Umgebung()
KW_TOM, KW_PAULA, KW_BOB = "Erfunden-Tom-4711", "Erfunden-Paula-0815", "Erfunden-Bob-2468"      # erfundene Kennwörter der Test-Mailkonten
SCHLUESSEL = os.path.join(U.tmp, "daten", "mail.schluessel")


def konto(login, **mehr):
    return dict({"absender": login + "@firma.example", "absender_name": login, "server": "127.0.0.1", "port": SMTP_PORT, "sicherheit": "keine", "benutzer": login + "@firma.example"}, **mehr)


def spalte(login):
    c = U.hostdb(); r = c.execute("SELECT pw FROM kontomail WHERE benutzer=?", (U.id[login],)).fetchone(); c.close()
    return r[0] if r else None


def in_dateien(text, muster="servicebuch.db*"):
    """Steht der Text lesbar in einer der Dateien der Datenbank (auch im Schreibprotokoll) bzw. in den Sicherungen?"""
    return [os.path.basename(p) for p in glob.glob(os.path.join(U.tmp, "daten", muster)) if text.encode() in open(p, "rb").read()]


def neustart():
    U.stopp("host"); U.start_host()


try:
    print("Verfahren")
    sys.path.insert(0, os.path.join(U.tmp, "lib"))
    import mailgeheim as MG
    k1, k2 = os.urandom(32), os.urandom(32)
    w = MG.ein(k1, "b1", "Erfunden-äöü-1")
    pruefe(w.startswith("mk1:") and MG.aus(k1, "b1", w) == "Erfunden-äöü-1", "verschlüsseln und wieder lesen")
    pruefe(MG.aus(k2, "b1", w) is None and MG.aus(k1, "b2", w) is None and MG.aus(None, "b1", w) is None, "anderer Schlüssel, anderes Konto, kein Schlüssel: nicht lesbar")
    pruefe(MG.aus(k1, "b1", w[:-6] + "AAAA==") is None and MG.aus(k1, "b1", "mk1:###") is None and MG.aus(k1, "b1", "klartext") is None, "veränderter oder fremder Wert: nicht lesbar")
    pruefe(MG.ein(k1, "b1", "") == "" and MG.aus(k1, "b1", "") == "" and MG.aus(None, "b1", None) == "", "leer bleibt leer")
    if MG.AESGCM:          # beide Wege (Paket „cryptography“ und reine Standardbibliothek) lesen die Werte des jeweils anderen
        mit = MG.AESGCM; MG.AESGCM = None
        w2 = MG.ein(k1, "b1", "Erfunden-äöü-2"); ohne_gelesen = MG.aus(k1, "b1", w)
        MG.AESGCM = mit
        pruefe(ohne_gelesen == "Erfunden-äöü-1" and MG.aus(k1, "b1", w2) == "Erfunden-äöü-2", "ohne das Paket „cryptography“ dasselbe Format")

    U.start_host(); U.einrichten()
    T, P, B = U.tok["tom"], U.tok["paula"], U.tok["bob"]

    print("Speichern")
    s, x = req(U.host, "/api/mail/einstellungen", konto("tom", passwort=KW_TOM), T, "PUT"); pruefe(s == 200, "Einstellungen mit Kennwort speichern", (s, x))
    w = spalte("tom"); pruefe(isinstance(w, str) and w.startswith("mk1:") and KW_TOM not in w, "in der Datenbank steht das Kennwort verschlüsselt", w)
    s, x = req(U.host, "/api/mail/einstellungen", None, T); pruefe(s == 200 and x["pw_gesetzt"] is True and KW_TOM not in str(x), "die Oberfläche erfährt nur „gesetzt“", x)
    pruefe(os.path.isfile(SCHLUESSEL) and os.path.getsize(SCHLUESSEL) == 32, "der Schlüssel liegt als eigene Datei im Datenordner")
    if os.name == "posix":
        pruefe(os.stat(SCHLUESSEL).st_mode & 0o777 == 0o600, "… nur für den Besitzer lesbar", oct(os.stat(SCHLUESSEL).st_mode))
    c = U.hostdb(); roh = open(SCHLUESSEL, "rb").read(); n = c.execute("SELECT count(*) FROM meta WHERE v IN (?,?)", (roh.hex(), base64.b64encode(roh).decode())).fetchone()[0]; c.close()
    pruefe(n == 0, "… und nicht in der Datenbank")
    s, x = req(U.host, "/api/mail/test", {}, T); pruefe(s == 200 and ANMELDUNG[-1:] == [("tom@firma.example", KW_TOM)] and POST[-1:] == [("<tom@firma.example>", ["tom@firma.example"])], "Testmail: Anmeldung am Ausgangsserver mit dem richtigen Kennwort", (s, x, ANMELDUNG[-1:], POST[-1:]))
    w1 = spalte("tom")
    s, x = req(U.host, "/api/mail/einstellungen", konto("tom", signatur="Gruß"), T, "PUT"); req(U.host, "/api/mail/test", {}, T)
    pruefe(s == 200 and ANMELDUNG[-1] == ("tom@firma.example", KW_TOM), "Speichern ohne Kennwort behält das bisherige", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", konto("tom", passwort=KW_TOM), T, "PUT")
    pruefe(spalte("tom") != w1 and spalte("tom").startswith("mk1:"), "dasselbe Kennwort ergibt bei jedem Speichern einen anderen Wert")

    print("Sicherung")
    s, x = req(U.host, "/api/sicherung", {}, U.A); pruefe(s == 200 and x.get("datei"), "Sicherung erstellen", (s, x))
    pruefe(not in_dateien(KW_TOM, "sicherung/*") and not in_dateien(KW_TOM), "weder Datenbank noch Sicherung enthalten das Kennwort lesbar", in_dateien(KW_TOM, "sicherung/*") + in_dateien(KW_TOM))
    pruefe(not glob.glob(os.path.join(U.tmp, "daten", "sicherung", "*schluessel*")), "der Schlüssel liegt nicht bei den Sicherungen")

    print("Bestand einer älteren Version")
    U.stopp("host")
    c = U.hostdb()
    c.execute("INSERT OR REPLACE INTO kontomail(benutzer,d,pw) VALUES(?,?,?)", (U.id["paula"], __import__("json").dumps(konto("paula")), KW_PAULA))      # Eintrag im früheren Format
    c.execute("INSERT OR REPLACE INTO kontomail(benutzer,d,pw) VALUES(?,?,?)", (U.id["bob"], __import__("json").dumps(konto("bob")), ""))
    c.commit(); c.close()
    pruefe(in_dateien(KW_PAULA) != [], "(Vorbedingung: Eintrag im früheren Format angelegt)")
    U.start_host()
    w = spalte("paula"); pruefe(isinstance(w, str) and w.startswith("mk1:"), "nach dem Start ist der alte Eintrag umgestellt", w)
    pruefe(not in_dateien(KW_PAULA), "… und steht nirgends mehr lesbar in den Dateien der Datenbank", in_dateien(KW_PAULA))
    pruefe(spalte("bob") == "", "ein leeres Kennwort bleibt leer", spalte("bob"))
    s, x = req(U.host, "/api/mail/test", {}, P); pruefe(s == 200 and ANMELDUNG[-1] == ("paula@firma.example", KW_PAULA), "Versand mit dem umgestellten Kennwort", (s, x, ANMELDUNG[-1:]))
    s, x = req(U.host, "/api/mail/einstellungen", None, B); pruefe(s == 200 and x["pw_gesetzt"] is False, "ohne Kennwort: „nicht gesetzt“", x)
    s, x = req(U.host, "/api/mail/einstellungen", None, T); pruefe(x["pw_gesetzt"] is True, "Toms Kennwort gilt nach dem Neustart weiter", x)
    neustart(); pruefe(spalte("paula") == w, "ein weiterer Start ändert nichts mehr")

    print("Wert gehört zum Konto")
    c = U.hostdb(); c.execute("UPDATE kontomail SET pw=? WHERE benutzer=?", (spalte("tom"), U.id["bob"])); c.commit(); c.close()
    s, x = req(U.host, "/api/mail/einstellungen", None, B); pruefe(s == 200 and x["pw_gesetzt"] is False, "ein Wert aus einer fremden Zeile gilt nicht", x)
    n = len(ANMELDUNG); s, x = req(U.host, "/api/mail/test", {}, B)
    pruefe(s == 409 and "neu ein" in str(x.get("fehler", "")) and len(ANMELDUNG) == n, "… Versand: Hinweis, das Kennwort neu einzutragen, keine Anmeldung am Ausgangsserver", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", konto("bob", passwort=KW_BOB), B, "PUT"); req(U.host, "/api/mail/test", {}, B)
    pruefe(s == 200 and ANMELDUNG[-1] == ("bob@firma.example", KW_BOB), "neu eintragen stellt den Versand wieder her", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", konto("bob", passwort_loeschen=True), B, "PUT")
    pruefe(s == 200 and spalte("bob") == "", "Kennwort löschen leert den Eintrag", spalte("bob"))

    print("Schlüssel fehlt (Umzug ohne die Datei)")
    U.stopp("host"); os.remove(SCHLUESSEL); U.start_host()
    s, x = req(U.host, "/api/mail/einstellungen", None, T); pruefe(s == 200 and x["pw_gesetzt"] is False and x.get("server") == "127.0.0.1", "Kennwort gilt als nicht gesetzt, die übrigen Einstellungen bleiben", x)
    n = len(ANMELDUNG); s, x = req(U.host, "/api/mail/test", {}, T); pruefe(s == 409 and "neu ein" in str(x.get("fehler", "")) and len(ANMELDUNG) == n, "Versand: Hinweis, das Kennwort neu einzutragen", (s, x))
    s, x = req(U.host, "/api/mail/einstellungen", konto("tom", passwort=KW_TOM), T, "PUT"); s2, x2 = req(U.host, "/api/mail/test", {}, T)
    pruefe(s == 200 and s2 == 200 and ANMELDUNG[-1] == ("tom@firma.example", KW_TOM) and os.path.getsize(SCHLUESSEL) == 32, "neu eintragen: neuer Schlüssel, Versand geht wieder", (s, x, s2, x2))
finally:
    U.ende(); srv.shutdown()

print("\n%d Prüfungen bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
for f in fehler:
    print("  FEHLER: " + f)
sys.exit(1 if fehler else 0)
