"""Servertests – Notizen „nur für mich“ (Art eigennotiz, Entwurf 29.12.2026): sehen, ändern und löschen darf sie nur ihr Konto.
Aufruf: python tests/server_test_eigennotiz.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import PW, Umgebung, req, warte

ok, fehler = 0, []
TEXT = "Schlüsselcode liegt im Handschuhfach"


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def aend(U, wer, rid, felder, basis=0, **mehr):
    st, x = req(U.host, "/api/sync", {"aenderungen": [dict({"id": rid, "art": "eigennotiz", "basis": basis, "felder": felder}, **mehr)]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    return (f[0]["code"] if f else st), x


def sieht(U, wer):
    return {e["id"]: e for e in req(U.host, "/api/sync?seit=0", None, U.tok[wer])[1]["eintraege"] if e["art"] == "eigennotiz"}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    N = {"konto": U.id["tom"], "bezug": "e1", "bezugArt": "einsatz", "anlage": "a1", "text": TEXT, "ab": "Bericht", "ts": "2026-12-29 09:00:00"}
    st, x = aend(U, "tom", "en1", N)
    pruefe(st == 200, "Techniker legt eine eigene Notiz an", x)
    pruefe(sieht(U, "tom").get("en1", {}).get("d", {}).get("text") == TEXT, "Besitzer bekommt sie im Abgleich")
    pruefe(not sieht(U, "admin") and not sieht(U, "paula"), "Administrator und Projektleiter bekommen sie nicht")
    pruefe(U.hol(U.host, U.A, "en1").get("fehlt") is True and U.hol(U.host, U.tok["tom"], "en1")["d"]["text"] == TEXT, "Einzelabruf: für andere nicht vorhanden")

    st, x = aend(U, "admin", "en1", {"text": "überschrieben"}, 999)
    pruefe(st == 403 and TEXT not in json.dumps(x, ensure_ascii=False), "fremde Notiz ändern: 403 ohne Inhalt", x)
    st, x = aend(U, "admin", "en1", {}, 999, weg=True)
    pruefe(st == 403 and "en1" in sieht(U, "tom") and not sieht(U, "tom")["en1"]["weg"], "fremde Notiz löschen: 403", x)
    st, _ = aend(U, "admin", "en2", dict(N, text="untergeschoben"))
    pruefe(st == 403 and "en2" not in sieht(U, "tom"), "Notiz unter fremdem Konto anlegen: 403")
    st, _ = aend(U, "tom", "en3", {k: v for k, v in N.items() if k != "konto"})
    pruefe(st == 200 and sieht(U, "tom")["en3"]["d"]["konto"] == U.id["tom"], "ohne Konto: Besitzer ist, wer sie anlegt")
    st, _ = aend(U, "tom", "en3", {"konto": U.id["admin"], "text": "neu"}, 999)
    d = sieht(U, "tom").get("en3", {}).get("d", {})
    pruefe(d.get("konto") == U.id["tom"] and not sieht(U, "admin"), "Besitzer lässt sich nicht ändern", (st, d))
    st, _ = aend(U, "tom", "en3", {"text": "x" * 20001}, 999)
    pruefe(st == 400, "zu langer Text: 400", st)

    # gleichzeitig auf zwei eigenen Geräten geändert: spätere Fassung gilt, nichts unter Konflikte
    st, x = aend(U, "tom", "en1", {"text": "Gerät 1"}, 999)
    st, x = aend(U, "tom", "en1", {"text": "Gerät 2"}, 1)
    pruefe(st == 200 and x["ergebnisse"][0]["konflikt"] == [] and sieht(U, "tom")["en1"]["d"]["text"] == "Gerät 2", "spätere Fassung gilt, kein Konflikt gemeldet", x)
    aend(U, "tom", "en1", {}, 999, weg=True); aend(U, "tom", "en1", {"text": "nach dem Löschen"}, 1)
    n = U.hostdb().execute("SELECT COUNT(*) FROM konflikte WHERE art='eigennotiz'").fetchone()[0]
    pruefe(n == 0, "keine Ablage unter Konflikte", n)
    pruefe(sieht(U, "tom")["en1"]["weg"] and "en1" not in sieht(U, "admin"), "gelöschte Notiz: nur der Besitzer erfährt davon")

    st, x = req(U.host, "/api/export", None, U.A)
    pruefe(st == 200 and x["daten"] is not None and not [e for e in x["daten"] if e["art"] == "eigennotiz"], "nicht im Export")
    st, x = req(U.host, "/api/import/servicebuch", {"app": "BMA Servicebuch", "daten": [{"id": "en9", "art": "eigennotiz", "d": {"text": "x"}}]}, U.A)
    pruefe(st == 200 and not sieht(U, "admin") and "eigennotiz" not in x["bericht"]["anzahl"], "Import übernimmt keine", x)
    st, x = req(U.host, "/api/abgleichsdatei", {"art": "abgleichsdatei", "von": "Tom Tech", "aenderungen": [{"id": "en8", "art": "eigennotiz", "basis": 0, "felder": N}]}, U.A)
    pruefe(st == 200 and x["uebernommen"] == 0 and not sieht(U, "admin"), "Abgleichsdatei eines anderen Kontos legt keine an", x)

    # gekoppeltes Gerät: dasselbe Konto sieht seine Notizen dort, neue kommen am Server unter dem Konto an
    t = U.koppeln("G1", "tom"); U.jetzt("G1", t)
    pruefe(warte(lambda: "en3" in {e["id"] for e in req(U.url("G1"), "/api/sync?seit=0", None, t)[1]["eintraege"]}), "gekoppeltes Gerät: eigene Notiz kommt an")
    U.sync(U.url("G1"), t, {"id": "en5", "art": "eigennotiz", "basis": 0, "felder": dict(N, text="vom Gerät")}); U.jetzt("G1", t)
    pruefe(warte(lambda: "en5" in sieht(U, "tom")) and "en5" not in sieht(U, "admin"), "Notiz vom Gerät: am Server nur für das eigene Konto")

    # bisher eigenständiges Gerät: Kontokennungen gelten nur dort; beim Koppeln gehen die Notizen auf das Konto am Server über
    U.start_geraet("G2")
    st, x = req(U.url("G2"), "/api/einrichten", {"login": "tom", "name": "Tom Tech", "passwort": PW["tom"]})
    pruefe(st == 200, "eigenständiges Gerät eingerichtet", x)
    U.sync(U.url("G2"), x["token"], {"id": "en6", "art": "eigennotiz", "basis": 0, "felder": {"bezug": "e1", "text": "eigenständig"}})
    st, x = req(U.url("G2"), "/geraet/koppeln", {"adresse": U.host, "code": U.code("tom"), "name": "G2"}, x["token"])
    pruefe(st == 200, "gekoppelt", x)
    t = U.anmelden("G2", "tom"); U.jetzt("G2", t)
    pruefe(warte(lambda: sieht(U, "tom").get("en6", {}).get("d", {}).get("text") == "eigenständig"), "Notiz vom bisher eigenständigen Gerät geht auf das Konto am Server über")
finally:
    U.ende()
print("eigennotiz: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
