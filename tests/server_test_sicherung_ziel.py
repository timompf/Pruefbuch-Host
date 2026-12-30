"""Servertests – Sicherung an einem zweiten Ablageort (30.12.2026):
Ist unter Einstellungen › Server & Sicherung ein zweiter Ablageort eingetragen (Ordner auf einem anderen Laufwerk), legt der Server dort nach
jeder Sicherung alles ab, was eine Wiederherstellung braucht: die Sicherungen der Datenbank, die Dateien (Fotos, Dokumente, Pläne), das
Zertifikat und den gemerkten Stand. Kopiert wird nur, was fehlt. Ist der Ort nicht erreichbar, steht das als Warnung bei der Sicherung.
Der Test spielt am Ende einen neuen Server allein aus dem zweiten Ablageort zurück.
Aufruf: python tests/server_test_sicherung_ziel.py"""
import datetime, glob, hashlib, json, os, shutil, sqlite3, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, PW

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:400])


U = Umgebung()
DATEN = os.path.join(U.tmp, "daten")
LAUFWERK = os.path.join(U.tmp, "zweites-laufwerk"); os.makedirs(LAUFWERK)
ZIEL = os.path.join(LAUFWERK, "servicebuch-sicherung")


def ziel_stand(warte_auf_ende=True):
    """Stand des zweiten Ablageorts, wie ihn die Oberfläche bekommt; wartet, bis ein laufendes Kopieren fertig ist"""
    for _ in range(300):
        x = req(U.host, "/api/sicherung", None, U.A)[1]["ziel"]
        if not warte_auf_ende or not (x.get("stand") or {}).get("laeuft"):
            return x
        time.sleep(0.1)
    return x


def sichern():
    s, x = req(U.host, "/api/sicherung", {}, U.A); assert s == 200, (s, x)
    return x, ziel_stand()


def hochladen(name, inhalt, tok=None):
    s, x = req(U.host, "/api/dateien?anlage=a1&name=" + name, None, tok or U.A, "POST", roh=inhalt)
    assert s in (200, 201), (s, x)
    return x["id"]


def baum(ordner):
    return sorted(os.path.relpath(os.path.join(w, n), ordner) for w, _, ds in os.walk(ordner) for n in ds)


def summe(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


try:
    U.start_host(); U.einrichten(("tom",))
    T = U.tok["tom"]

    print("Ohne zweiten Ablageort")
    s, x = req(U.host, "/api/sicherung", None, U.A); pruefe(s == 200 and x["ziel"] == {"ordner": "", "stand": None, "warnung": "", "hinweis": ""}, "Abfrage nennt keinen Ort und keine Warnung", x.get("ziel"))
    s, x = req(U.host, "/api/sicherung", {}, U.A); pruefe(s == 200 and x.get("datei") and os.listdir(LAUFWERK) == [], "Sicherung wie bisher, nichts wird ausgelagert", (s, x))

    print("Ablageort eintragen")
    for wert, wort in (("sicherung2", "vollständigen Pfad"), (os.path.join(U.tmp, "gibtsnicht"), "gibt es nicht"), (DATEN, "Datenordner"), (os.path.join(DATEN, "sicherung"), "Datenordner"),
                       (os.path.join(U.tmp, "einstellungen.json"), "gibt es nicht"), (123, "vollständigen Pfad")):
        s, x = req(U.host, "/api/sicherung", {"ziel": wert}, U.A, "PUT"); pruefe(s == 400 and wort in str(x.get("fehler", "")), "abgelehnt: %s" % (os.path.basename(str(wert)) or wert), (s, x))
    if os.name == "posix" and os.geteuid() != 0:
        zu = os.path.join(U.tmp, "gesperrt"); os.makedirs(zu); os.chmod(zu, 0o500)
        s, x = req(U.host, "/api/sicherung", {"ziel": zu}, U.A, "PUT"); pruefe(s == 400 and "schreiben" in str(x.get("fehler", "")), "abgelehnt: Ordner ohne Schreibrecht", (s, x))
    s, x = req(U.host, "/api/sicherung", {"ziel": LAUFWERK}, T, "PUT"); pruefe(s == 403, "ein Techniker darf den Ort nicht eintragen", (s, x))
    s, x = req(U.host, "/api/sicherung", {"ziel": LAUFWERK}, U.A, "PUT")
    pruefe(s == 200 and x["ziel"]["ordner"] == LAUFWERK and x["ziel"]["stand"] is None, "Ordner auf dem zweiten Laufwerk eingetragen", (s, x))
    c = U.hostdb(); n = c.execute("SELECT count(*) FROM verlauf WHERE aktion LIKE 'Zweiter Ablageort%'").fetchone()[0]; c.close(); pruefe(n == 1, "… steht im Verlauf")

    print("Erste Sicherung an den zweiten Ort")
    f1, f2 = hochladen("foto1.jpg", b"\xff\xd8erfundenes Foto 1" * 500), hochladen("plan.pdf", b"%PDF-1.4 erfundener Plan" * 2000, T)
    x, z = sichern()
    st = z["stand"] or {}
    pruefe(st.get("ok") is True and st.get("kopiert") == 2 and st.get("dateien") == 2 and z["warnung"] == "", "Stand: in Ordnung, 2 Dateien kopiert, keine Warnung", z)
    pruefe(sorted(os.listdir(os.path.join(ZIEL, "sicherung"))) == sorted(os.listdir(os.path.join(DATEN, "sicherung"))) and len(os.listdir(os.path.join(ZIEL, "sicherung"))) >= 1, "Sicherungen der Datenbank liegen auch dort", os.listdir(ZIEL))
    pruefe(baum(os.path.join(ZIEL, "dateien")) == baum(os.path.join(DATEN, "dateien")) and all(summe(os.path.join(ZIEL, "dateien", p)) == summe(os.path.join(DATEN, "dateien", p)) for p in baum(os.path.join(DATEN, "dateien"))), "Dateien liegen dort, Inhalt gleich")
    pruefe(os.path.isfile(os.path.join(ZIEL, "stand.json")) and json.load(open(os.path.join(ZIEL, "stand.json"))).get("kennung"), "gemerkter Stand liegt dort")
    pruefe(os.path.isfile(os.path.join(ZIEL, "LIESMICH.txt")) and "Wiederherstellen" in open(os.path.join(ZIEL, "LIESMICH.txt"), encoding="utf-8").read(), "Hinweis zum Wiederherstellen liegt dabei")
    pruefe(not glob.glob(os.path.join(ZIEL, "**", "*.tmp"), recursive=True) and not os.path.exists(os.path.join(ZIEL, "servicebuch.db")), "keine halben Dateien, keine laufende Datenbank")
    if os.name == "posix":
        pruefe(os.stat(ZIEL).st_mode & 0o077 == 0, "der Ordner dort gehört nur dem Konto des Servers", oct(os.stat(ZIEL).st_mode))

    print("Folgende Sicherungen")
    zeit0 = os.path.getmtime(os.path.join(ZIEL, "dateien", f1[:2], f1))
    time.sleep(1.1); f3 = hochladen("foto2.jpg", b"\xff\xd8erfundenes Foto 2" * 300)
    x, z = sichern()
    pruefe(z["stand"]["ok"] and z["stand"]["kopiert"] == 1 and z["stand"]["dateien"] == 3, "nur die neue Datei wird kopiert", z["stand"])
    pruefe(os.path.getmtime(os.path.join(ZIEL, "dateien", f1[:2], f1)) == zeit0, "vorhandene Dateien bleiben unberührt")
    open(os.path.join(ZIEL, "dateien", f2[:2], f2), "wb").write(b"abgeschnitten")
    x, z = sichern(); pruefe(z["stand"]["kopiert"] == 1 and summe(os.path.join(ZIEL, "dateien", f2[:2], f2)) == summe(os.path.join(DATEN, "dateien", f2[:2], f2)), "eine dort beschädigte Datei (andere Größe) wird ersetzt", z["stand"])
    for _ in range(3):          # die letzten drei Sicherungen bleiben immer – erst darüber greift die Frist
        time.sleep(1.05); sichern()
    alt = os.path.join(DATEN, "sicherung", "servicebuch-20200101-020000.db"); shutil.copy(glob.glob(os.path.join(DATEN, "sicherung", "*.db"))[0], alt); os.utime(alt, (time.time() - 40 * 86400,) * 2)
    shutil.copy2(alt, os.path.join(ZIEL, "sicherung", os.path.basename(alt)))
    x, z = sichern()
    pruefe(not os.path.exists(alt) and not os.path.exists(os.path.join(ZIEL, "sicherung", os.path.basename(alt))), "abgelaufene Sicherungen der Datenbank verschwinden an beiden Orten")
    pruefe(sorted(os.listdir(os.path.join(ZIEL, "sicherung"))) == sorted(os.listdir(os.path.join(DATEN, "sicherung"))), "… die übrigen stimmen überein")
    # fehlt am Server eine Sicherung (z. B. Datenordner ohne „sicherung“ zurückgespielt), bleibt sie am zweiten Ort bis zum Ablauf der Frist
    gestern = os.path.join(ZIEL, "sicherung", "servicebuch-%s-000001.db" % (datetime.date.today() - datetime.timedelta(days=1)).strftime("%Y%m%d"))
    shutil.copy(glob.glob(os.path.join(DATEN, "sicherung", "*.db"))[0], gestern)
    x, z = sichern()
    pruefe(os.path.exists(gestern) and z["stand"]["ok"], "eine Sicherung, die am Server fehlt, bleibt am zweiten Ort bis zum Ablauf der Frist", z["stand"])
    os.remove(gestern)

    print("Gelöschte Dateien")
    s, x = req(U.host, "/api/dateien/" + f3, None, U.A, "DELETE"); pruefe(s == 200, "Datei löschen (Papierkorb)", (s, x))
    c = U.hostdb(); c.execute("UPDATE dateien SET weg_am='2020-01-01T00:00:00' WHERE id=?", (f3,)); c.commit(); c.close()
    U.stopp("host"); U.start_host()
    os.remove(os.path.join(DATEN, "dateien", f3[:2], f3))          # so räumt der nächtliche Lauf nach Ablauf des Papierkorbs auf
    x, z = sichern()
    pruefe(os.path.exists(os.path.join(ZIEL, "dateien", f3[:2], f3)) and z["stand"]["ok"], "am zweiten Ort bleibt sie vorerst (so lange wie die Sicherungen der Datenbank)", z["stand"])
    m = json.load(open(os.path.join(ZIEL, "entfernt.json"))); m[f3[:2] + "/" + f3] = "2020-01-01"; json.dump(m, open(os.path.join(ZIEL, "entfernt.json"), "w"))
    x, z = sichern()
    pruefe(not os.path.exists(os.path.join(ZIEL, "dateien", f3[:2], f3)) and os.path.exists(os.path.join(ZIEL, "dateien", f1[:2], f1)), "nach Ablauf der Frist verschwindet sie auch dort, die anderen bleiben")

    print("Ablageort nicht erreichbar")
    weg = LAUFWERK + ".ausgehängt"; os.rename(LAUFWERK, weg)
    x, z = sichern()
    pruefe(x.get("datei") and z["stand"]["ok"] is False and "nicht erreichbar" in z["warnung"], "die Sicherung am Server gelingt, Warnung nennt den Ablageort", z)
    pruefe(not os.path.exists(LAUFWERK), "der Server legt den fehlenden Ordner nicht selbst an (ausgehängtes Laufwerk)")
    s, x = req(U.host, "/api/sicherung/hinweis", None, U.A); pruefe(s == 200 and "nicht erreichbar" in x.get("warnung", ""), "Hinweis für „Mein Bereich“", (s, x))
    s, x = req(U.host, "/api/sicherung/hinweis", None, T); pruefe(s == 403, "… nicht für Techniker", (s, x))
    os.rename(weg, LAUFWERK)
    x, z = sichern(); pruefe(z["stand"]["ok"] is True and z["warnung"] == "", "wieder erreichbar: Warnung verschwindet", z)
    c = U.hostdb(); st = json.loads(c.execute("SELECT v FROM meta WHERE k='sicherung_ziel_stand'").fetchone()[0]); st["zeit"] = "2020-01-01T02:00:00"
    c.execute("UPDATE meta SET v=? WHERE k='sicherung_ziel_stand'", (json.dumps(st),)); c.commit(); c.close()
    z = ziel_stand(); pruefe("01.01.2020" in z["warnung"], "länger als zwei Tage keine Sicherung am zweiten Ort: Warnung mit Datum", z)
    x, z = sichern()

    print("Wiederherstellen allein aus dem zweiten Ablageort")
    s, x = req(U.host, "/api/daten", {"art": "notiz", "d": {"anlage": "a1", "text": "nach der Sicherung"}}, U.A)
    U.stopp("host"); shutil.rmtree(DATEN)
    os.makedirs(DATEN)
    for n in ("dateien", "zertifikat"):
        if os.path.isdir(os.path.join(ZIEL, n)):
            shutil.copytree(os.path.join(ZIEL, n), os.path.join(DATEN, n))
    shutil.copy(os.path.join(ZIEL, "stand.json"), DATEN)
    shutil.copy(sorted(glob.glob(os.path.join(ZIEL, "sicherung", "*.db")))[-1], os.path.join(DATEN, "servicebuch.db"))
    U.start_host()
    s, x = req(U.host, "/api/anmelden", {"login": "admin", "passwort": PW["admin"]}); pruefe(s == 200 and x.get("token"), "neuer Server aus dem zweiten Ort: Anmelden geht", (s, x))
    A2 = x["token"]
    s, b = req(U.host, "/api/dateien/" + f2, None, A2); pruefe(s == 200 and b == b"%PDF-1.4 erfundener Plan" * 2000, "Dateien sind da", s)
    s, x = req(U.host, "/api/sicherung", None, A2); pruefe(s == 200 and x["ziel"]["ordner"] == LAUFWERK, "der Ablageort ist weiter eingetragen", x.get("ziel"))
finally:
    U.ende()

print("\n%d Prüfungen bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
for f in fehler:
    print("  FEHLER: " + f)
sys.exit(1 if fehler else 0)
