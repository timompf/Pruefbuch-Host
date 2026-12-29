"""Servertests – Notizen „Intern“ (29.12.2026): Felder no_<id> am Auftrag, sichtbar und änderbar für alle Kollegen, die den Auftrag sehen – auch wenn sie nur
eine seiner Anlagen sehen und wenn er abgeschlossen ist. Notizen „nur für mich“ aus Testständen (Art eigennotiz) gibt der Server an niemanden aus.
Aufruf: python tests/server_test_notiz_intern.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sicherheit_test import Umgebung, req, warte

ok, fehler = 0, []
TEXT, PRIVAT = "Schlüsselcode liegt im Handschuhfach", "Privat geschrieben"


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def senden(U, wer, a):
    st, x = req(U.host, "/api/sync", {"aenderungen": [a]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    return (f[0]["code"] if f else st), x


def eintraege(basis, tok):
    return {e["id"]: e for e in req(basis, "/api/sync?seit=0", None, tok)[1]["eintraege"]}


U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    U.sync(U.host, U.A, *[{"id": i, "art": "anlage", "basis": 0, "felder": {"typ": "BMA", "name": i}} for i in ("niA", "niB", "niC")],
           {"id": "niAu", "art": "auftrag", "basis": 0, "felder": {"nummer": "NI-1", "titel": "Umbau", "anlage": "niA", "anlagen": ["niA", "niB"], "status": "In Arbeit"}})
    for wer, anl in (("paula", "niB"), ("bob", "niC")):
        req(U.host, "/api/benutzer/%s" % U.id[wer], {"rechte": {"anlagen": [anl]}}, U.A, "PUT")
    n = {"id": "n1", "art": "intern", "text": TEXT, "ts": "2026-12-29 09:00:00", "von": "Tom Tech", "schritt": "e1", "ab": "Bericht"}
    au = lambda **f: {"id": "niAu", "art": "auftrag", "basis": 999, "felder": f}

    st, x = senden(U, "tom", au(no_n1=n))
    pruefe(st == 200, "Techniker trägt eine interne Notiz am Auftrag ein", x)
    pruefe(eintraege(U.host, U.A)["niAu"]["d"].get("no_n1", {}).get("text") == TEXT, "andere Kollegen bekommen sie im Abgleich")
    pruefe(eintraege(U.host, U.tok["paula"]).get("niAu", {}).get("d", {}).get("no_n1", {}).get("text") == TEXT, "auch wer nur eine der Anlagen des Auftrags sieht")
    pruefe(TEXT not in json.dumps(eintraege(U.host, U.tok["bob"]), ensure_ascii=False) and U.hol(U.host, U.tok["bob"], "niAu").get("fehlt") is True, "wer den Auftrag nicht sieht, bekommt sie nicht")
    st, x = senden(U, "paula", au(no_n1=dict(n, text="ergänzt", bearbVon="Paula")))
    pruefe(st == 200 and eintraege(U.host, U.tok["tom"])["niAu"]["d"]["no_n1"]["text"] == "ergänzt", "Kollegin mit Teilsicht ändert sie", x)
    st, x = senden(U, "bob", au(no_n2=dict(n, id="n2")))
    pruefe(st == 403 and "no_n2" not in eintraege(U.host, U.A)["niAu"]["d"], "ohne Sicht auf den Auftrag: 403", x)
    U.sync(U.host, U.A, au(status="Abgeschlossen"))
    st, x = senden(U, "tom", au(no_n3=dict(n, id="n3", text="Nachtrag")))
    pruefe(st == 200 and eintraege(U.host, U.A)["niAu"]["d"].get("no_n3", {}).get("text") == "Nachtrag", "nach dem Abschluss weiter möglich", x)
    st, x = req(U.host, "/api/export", None, U.A)
    pruefe(st == 200 and any(e["id"] == "niAu" and "no_n1" in e["d"] for e in x["daten"]), "im Export enthalten")

    t = U.koppeln("G1", "tom"); U.jetzt("G1", t)
    pruefe(warte(lambda: "no_n1" in eintraege(U.url("G1"), t).get("niAu", {}).get("d", {})), "gekoppeltes Gerät: Notiz kommt an")
    U.sync(U.url("G1"), t, au(no_n4=dict(n, id="n4", text="vom Gerät"))); U.jetzt("G1", t)
    pruefe(warte(lambda: "no_n4" in eintraege(U.host, U.tok["paula"])["niAu"]["d"]), "Notiz vom Gerät: am Server für die Kollegen da")

    # Teststände vom 29.12.2026: privat geschriebene Notizen werden nicht nachträglich sichtbar
    h = U.hostdb(); v = h.execute("SELECT MAX(v) FROM daten").fetchone()[0]
    h.execute("INSERT INTO daten(id,art,d,fv,v,weg,anlage,von,zeit) VALUES('enAlt','eigennotiz',?,'{}',?,0,'niA','Tom Tech','2026-12-29 09:00:00')", (json.dumps({"konto": U.id["tom"], "text": PRIVAT}, ensure_ascii=False), v)); h.commit(); h.close()
    alle = [eintraege(U.host, k) for k in (U.A, U.tok["tom"], U.tok["paula"])] + [U.hol(U.host, U.A, "enAlt"), req(U.host, "/api/export", None, U.A)[1]["daten"]]
    pruefe(PRIVAT not in json.dumps(alle, ensure_ascii=False), "alte private Notiz: weder Abgleich noch Einzelabruf noch Export")
    st, x = senden(U, "tom", {"id": "enAlt", "art": "eigennotiz", "basis": 999, "felder": {"text": PRIVAT + " 2"}})
    pruefe(st == 400 and PRIVAT not in json.dumps([list(r) for r in U.hostdb().execute("SELECT verworfen,behalten FROM konflikte")], ensure_ascii=False), "alte Art wird abgewiesen, ohne Ablage unter Konflikte", (st, x))
finally:
    U.ende()
print("Notizen intern: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
