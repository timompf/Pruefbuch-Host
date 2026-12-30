"""Anmeldeschutz (30.12.2026): Wartezeiten, bekannte Browser, Sperre, Adressregel, Neustart – ohne Server, mit gestellter Uhr."""
import os, sys, tempfile, threading
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import anmeldeschutz as AS

ok, fehler = 0, []
def pruefe(b, t, zeig=None):
    global ok
    if b: ok += 1; print("  ok  " + t)
    else: fehler.append(t); print("  FEHLER " + t, "" if zeig is None else zeig)

T0 = 1_800_000_000
ordner = tempfile.mkdtemp(); datei = os.path.join(ordner, "a.db")
S = AS.Schutz(datei)
def versuch(login, adr, t, richtig=False, **k):
    """→ "ja" | "falsch" | (Art, Sekunden)"""
    try: v = S.beginnen(login, adr, jetzt=T0 + t, **k)
    except AS.Warten as w: return (w.art, w.sekunden)
    if richtig: v.gelungen(); return "ja"
    global letzte; letzte = v.falsch(); return "falsch"

# Stufen 1 und 2
t = 0; warten = []
for runde in range(5):
    pruefe([versuch("Tom", "192.0.2.1", t) for i in range(5)] == ["falsch"] * 5, "Runde %d: fünf Versuche" % (runde + 1))
    a, s = versuch("tom", "192.0.2.1", t); warten.append(s); pruefe(a == "zeit" and versuch("tom", "192.0.2.1", t, True)[0] == "zeit", "Wartezeit gilt auch für das richtige Passwort")
    t += s
pruefe(warten == [60, 300, 900, 3600, 3600], "1, 5, 15, 60, 60 Minuten", warten)
pruefe(versuch("tom", "192.0.2.2", 0) == "falsch", "andere Adresse: eigene Zählung")
S.schliessen(); S = AS.Schutz(datei)
t0 = t; [versuch("tom", "192.0.2.1", t) for i in range(5)]; S.schliessen(); S = AS.Schutz(datei)
pruefe(versuch("tom", "192.0.2.1", t + 10) == ("zeit", 3590), "Wartezeit übersteht den Neustart", versuch("tom", "192.0.2.1", t + 10))
pruefe(versuch("tom", "192.0.2.1", t - 86400 * 3) != "falsch" and versuch("tom", "192.0.2.1", t - 86400 * 3)[1] <= 3600, "Uhr springt zurück: höchstens die Stufe", versuch("tom", "192.0.2.1", t - 86400 * 3))
pruefe(versuch("tom", "192.0.2.1", t + 3601, True) == "ja" and [versuch("tom", "192.0.2.1", t + 3700) for i in range(6)][-1] == ("zeit", 60), "richtige Anmeldung beginnt von vorn")
[versuch("eva", "192.0.2.1", 0) for i in range(5)]; [versuch("eva", "192.0.2.1", 86500) for i in range(4)]
pruefe(versuch("eva", "192.0.2.1", 86500) == "falsch" and versuch("eva", "192.0.2.1", 86500) == ("zeit", 60), "nach 24 Stunden von vorn")
v = S.beginnen("ina", "192.0.2.1", jetzt=T0); v.zurueck(); [versuch("ina", "192.0.2.1", 1) for i in range(4)]
pruefe(versuch("ina", "192.0.2.1", 1) == "falsch", "abgebrochener Versuch zählt nicht")

# gleichzeitige Versuche
S = AS.Schutz(os.path.join(ordner, "b.db")); erg = []
def einer():
    try: S.beginnen("bob", "192.0.2.1", jetzt=T0); erg.append(1)
    except AS.Warten: erg.append(0)
L = [threading.Thread(target=einer) for i in range(40)]; [x.start() for x in L]; [x.join() for x in L]
pruefe(sum(erg) == 5, "40 gleichzeitig: genau 5 zugelassen", sum(erg))

# bekannter Browser, Stufen 3 und 4
S = AS.Schutz(os.path.join(ordner, "c.db"))
tok, neu = S.browser_merken("u1", "", jetzt=T0); pruefe(len(tok) >= 30 and neu, "neuer Browser")
pruefe(S.browser_merken("u1", tok, jetzt=T0) == (tok, False) and S.browser_merken("u2", tok, jetzt=T0) == (tok, True), "derselbe Browser, je Konto gemerkt")
pruefe(S.browser_merken("u1", "x" * 5, jetzt=T0)[0] != "xxxxx", "ungültige Kennung wird ersetzt")
stufen = []
for i in range(50):
    versuch("ada", "198.51.100.%d" % i, i, konto="u1"); stufen.append(letzte["stufe"])
pruefe([i + 1 for i, s in enumerate(stufen) if s == 3] == [20] and [i + 1 for i, s in enumerate(stufen) if s == 4] == [50], "Hinweis beim 20., Sperre beim 50.", stufen)
a = versuch("ada", "203.0.113.5", 60, True, konto="u1"); pruefe(a[0] == "gesperrt" and 86000 < a[1] <= 86400, "unbekannter Browser gesperrt, höchstens 24 Stunden", a)
pruefe(versuch("ada", "203.0.113.5", 60, True, konto="u1", browser=tok) == "ja", "bekannter Browser geht weiter")
pruefe(versuch("ada", "127.0.0.1", 60, True, konto="u1", lokal=True) == "ja" and versuch("ada", "203.0.113.5", 60, True, konto="u1", geraet="g1") == "ja", "Server-PC und gekoppeltes Gerät gehen weiter")
pruefe(versuch("ada", "203.0.113.5", 60, True, konto="u1", browser="y" * 43)[0] == "gesperrt", "fremde Kennung hilft nicht")
u = S.uebersicht(jetzt=T0 + 60); pruefe(len(u) == 1 and u[0]["login"] == "ada" and u[0]["anzahl"] == 50 and u[0]["bis"] and u[0]["adressen"] == 50, "Übersicht für Administratoren", u)
h = S.hinweis("u1"); pruefe(h["anzahl"] == 50 and h["adresse"] == "198.51.100.49" and S.hinweis("u1") is None, "Hinweis an die Person einmalig", h)
[versuch("ada", "203.0.113.5", 70, konto="u1", browser=tok) for i in range(5)]
pruefe(versuch("ada", "203.0.113.5", 70, konto="u1", browser=tok) == ("zeit", 60) and S.hinweis("u1") is None, "bekannter Browser wartet selbst, ohne Hinweis")
S.freigeben("ADA"); pruefe(versuch("ada", "203.0.113.5", 80, True, konto="u1") == "ja" and S.uebersicht(jetzt=T0 + 80) == [], "Freigabe")
S.browser_vergessen("u1"); [versuch("ada", "198.51.100.%d" % i, 100, konto="u1") for i in range(50)]
pruefe(versuch("ada", "203.0.113.5", 110, True, konto="u1", browser=tok)[0] == "gesperrt", "nach Passwortwechsel unbekannt")
pruefe(versuch("ada", "203.0.113.5", 100 + 86401, True, konto="u1") == "ja", "Sperre endet nach 24 Stunden")
tok, _ = S.browser_merken("u3", "", jetzt=T0); [versuch("cem", "198.51.100.%d" % i, 86400 * 91, konto="u3") for i in range(50)]
pruefe(versuch("cem", "203.0.113.9", 86400 * 91, True, konto="u3", browser=tok)[0] == "gesperrt", "nach 90 Tagen unbekannt")
[versuch("niemand", "198.51.100.%d" % i, 86400 * 91) for i in range(50)]
pruefe(versuch("niemand", "203.0.113.9", 86400 * 91)[0] == "gesperrt", "nicht vorhandener Name verhält sich gleich")

# Adresse
S = AS.Schutz(os.path.join(ordner, "d.db")); tok, _ = S.browser_merken("u1", "", jetzt=T0)
for i in range(30): versuch("name%d" % i, "192.0.2.7", i)
pruefe(versuch("neu", "192.0.2.7", 31, True)[0] == "adresse" and versuch("neu", "192.0.2.8", 31, True) == "ja", "30 Fehlversuche über mehrere Konten: Adresse wartet")
pruefe(versuch("ada", "192.0.2.7", 31, True, konto="u1", browser=tok) == "ja", "bekannter Browser an dieser Adresse nicht")
pruefe(versuch("neu", "192.0.2.7", 30 + 901, True) == "ja", "nach 15 Minuten wieder frei")
for i in range(30): versuch("sechs%d" % i, "2001:db8:1:2::%x" % i, 5000)
pruefe(versuch("neu", "2001:db8:1:2:ffff::1", 5001, True)[0] == "adresse" and versuch("neu", "2001:db8:1:3::1", 5001, True) == "ja", "IPv6: das Netz zählt")

# Datei
S.schliessen(); d = os.path.join(ordner, "d.db"); open(d, "wb").write(b"kaputt" * 500); S = AS.Schutz(d)
pruefe(versuch("neu", "192.0.2.7", 0, True) == "ja", "beschädigte Datei: neu angelegt, Anmelden geht")
pruefe("neu" not in "".join(map(str, open(d, "rb").read()[:0])) and tok.encode() not in open(os.path.join(ordner, "c.db"), "rb").read(), "Kennung steht nicht im Klartext in der Datei")
# ---- Befunde der Durchsicht
S = AS.Schutz(os.path.join(ordner, "e.db"))
pruefe(versuch("tom", "192.0.2.1", 0, konto="u1", browser="\ud800") == "falsch" and versuch("tom", "192.0.2.1", 0, konto="u1", browser="x" * 99999) == "falsch" and S._anzahl("tom", T0) == 2, "unlesbare Kennung gilt als unbekannt, der Versuch zählt")
[versuch("uwe", "192.0.2.3", 3 * 86400) for i in range(5)]; a = versuch("uwe", "192.0.2.3", 0)
pruefe(a == ("zeit", 60) and versuch("uwe", "192.0.2.3", 61, True) == "ja", "Uhr zurückgestellt: nach der genannten Zeit geht es weiter", a)
[versuch("udo", "198.51.100.%d" % i, 9 * 86400) for i in range(50)]; a = versuch("udo", "192.0.2.4", 100)
pruefe(a == ("gesperrt", 86400) and versuch("udo", "192.0.2.4", 100 + 86401, True) == "ja", "Uhr zurückgestellt: Sperre höchstens 24 Stunden", a)
[versuch("m%d" % i, "192.0.2.5", 20 * 86400) for i in range(30)]; a = versuch("neu", "192.0.2.5", 19 * 86400)
pruefe(a == ("adresse", 900) and versuch("neu", "192.0.2.5", 19 * 86400 + 901, True) == "ja", "Uhr zurückgestellt: Adresse", a)
S = AS.Schutz(os.path.join(ordner, "f.db")); [versuch("ria", "198.51.100.%d" % i, 0) for i in range(49)]; zu, neu_ = 0, 0
for i in range(150):
    try: S.beginnen("ria", "203.0.113.%d" % i, jetzt=T0 + 1); zu += 1
    except AS.Warten as w: neu_ += bool(w.neu)
pruefe(zu == 1 and neu_ == 1, "gleichzeitig von vielen Adressen: nicht mehr als 50, Sperre einmal gemeldet", (zu, neu_))
# Datei im Betrieb beschädigt bzw. nicht beschreibbar: alle Wege gehen weiter, danach wieder Datei
g = os.path.join(ordner, "g.db"); S = AS.Schutz(g); tok, _ = S.browser_merken("u1", "", jetzt=T0); open(g, "wb").write(b"kaputt" * 4000)
try: S.browser_vergessen("u1"); S.freigeben("x"); S.hinweis("u1"); S.uebersicht(); weiter = True
except Exception as e: weiter = repr(e)
pruefe(weiter is True, "beschädigt im Betrieb: Verwaltung geht weiter", weiter)
S.browser_merken("u1", tok, jetzt=T0); S.schliessen(); S = AS.Schutz(g); pruefe(S.bekannt("u1", tok, jetzt=T0), "danach zählt wieder die Datei")
import sqlite3
class Voll:      # Datenträger voll: lesen geht, schreiben nicht
    def __init__(s, d): s.d = d
    def execute(s, q, *a):
        if not q.startswith(("SELECT", "PRAGMA")): raise sqlite3.OperationalError("database or disk is full")
        return s.d.execute(q, *a)
    def close(s): s.d.close()
echt = AS.sqlite3.connect; AS.sqlite3.connect = lambda d, *a, **k: echt(d, *a, **k) if d == ":memory:" else (_ for _ in ()).throw(sqlite3.OperationalError("unable to open")); S.d = Voll(S.d)
pruefe([versuch("tom", "192.0.2.1", 0) for i in range(6)] == ["falsch"] * 5 + [("zeit", 60)] and S.bekannt("u1", tok, jetzt=T0), "Datenträger voll: zählt im Arbeitsspeicher, bekannte Browser bleiben")
AS.sqlite3.connect = echt; versuch("tom", "192.0.2.9", 120); S.schliessen(); S = AS.Schutz(g)
pruefe(S.bekannt("u1", tok, jetzt=T0) and S._anzahl("tom", T0 + 120) == 6, "Platz wieder da: Stand kommt in die Datei", S._anzahl("tom", T0 + 120))
print("Anmeldeschutz: %d bestanden, %d Fehler" % (ok, len(fehler))); sys.exit(1 if fehler else 0)
