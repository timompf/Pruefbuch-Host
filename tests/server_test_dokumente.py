"""Servertests Dokumente (Lastenheft 16.12.2026, 2.6 E): Siegel, zweistufige Unterschrift, Rechte.
- Inhalt (titel, kopf, bloecke) eines versiegelten Dokuments ändern bzw. das Siegel aufheben: nur mit Recht „Siegel aufheben“
  (Vorgabe Projektleiter, Administrator, Ersteller) → sonst 403.
- Unterschriften us_<rolle> nimmt der Server nur an, wenn sie an das Siegel gebunden sind und der Inhalt zum Siegel passt.
- Zwei Geräte unterschreiben offline verschiedene Rollen → beide gespeichert.
- Hash in Python identisch zu signatur.js (gemeinsamer Testvektor, erzeugt mit web/js/signatur.js).
Aufruf: python tests/server_test_dokumente.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from sicherheit_test import Umgebung, req

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def code(st, x):
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


def aend(tok, u, *a):
    return req(u.host, "/api/sync", {"aenderungen": list(a)}, tok)


VEKTOR = json.loads('''{"sg":{"h":"f09742d035bb1388bef15716170acf1001950d945dbd30ec04ab62f167569b91","ts":"2026-12-17 10:00:00","von":"Paula Projekt"},"u1":{"striche":[[[0,0],[0.5,0.5],[1,0.2]],[[0.1235,0.3]]],"ts":"2026-12-17 10:05:00","geraet":"g1","h":"d2fb4523688c64bab0980c7f8825b07c3812cb81fa540357dda0f70aff14df88"},"u2":{"striche":[[[0,0],[0.5,0.5],[1,0.2]],[[0.1235,0.3]]],"ts":"2026-12-17 11:00:00","geraet":"g2","h":"51e25405790de11f4dfcaf911f31c7c1dfcc923ecd17b39287348b697821ccdd"}}''')
INHALT = {"titel": "Übergabebericht", "kopf": {"anlage": "BMZ"}, "bloecke": [{"art": "text", "text": "Alles übergeben"}]}

# ---- Hash wie in signatur.js
import server as SV
pruefe(SV.dok_hash(INHALT) == VEKTOR["sg"]["h"], "dok_hash wie dokHash in signatur.js (Testvektor)", SV.dok_hash(INHALT))
pruefe(SV.signatur_gueltig(VEKTOR["u1"], VEKTOR["sg"]["h"]) and SV.signatur_gueltig(VEKTOR["u2"], VEKTOR["sg"]["h"]), "signatur_gueltig wie signaturPruefen (Testvektor)")
pruefe(not SV.signatur_gueltig(dict(VEKTOR["u1"], ts="2026-12-17 10:05:01"), VEKTOR["sg"]["h"]) and not SV.signatur_gueltig(VEKTOR["u1"], "0" * 64), "falsche Zeit bzw. anderes Siegel → ungültig")

U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula", "bob"))
    A = U.A
    D = dict(INHALT, anlage="a1", art="frei", rollen=["errichter", "betreiber"], ersteller="Tom Tech")
    st, x = aend(U.tok["tom"], U, {"id": "d1", "art": "dokument", "basis": 0, "felder": D})
    pruefe(code(st, x) == 200, "Techniker legt Dokument an", (st, x))
    st, x = aend(U.tok["bob"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"siegel": VEKTOR["sg"]}})
    pruefe(code(st, x) == 200, "Fertigstellen: Siegel setzen (unversiegeltes Dokument)", (st, x))
    # ---- zwei Geräte offline, verschiedene Rollen
    st1, x1 = aend(U.tok["bob"], U, {"id": "d1", "art": "dokument", "basis": 1, "felder": {"us_errichter": VEKTOR["u1"]}})
    st2, x2 = aend(U.tok["tom"], U, {"id": "d1", "art": "dokument", "basis": 1, "felder": {"us_betreiber": VEKTOR["u2"]}})
    d = U.hol(U.host, A, "d1")["d"]
    pruefe(code(st1, x1) == 200 and code(st2, x2) == 200 and d.get("us_errichter", {}).get("h") == VEKTOR["u1"]["h"] and d.get("us_betreiber", {}).get("h") == VEKTOR["u2"]["h"],
           "zwei Geräte unterschreiben offline verschiedene Rollen → beide gespeichert", d)
    # ---- Unterschrift mit falschem Hash
    st, x = aend(U.tok["tom"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"us_kunde": dict(VEKTOR["u2"], h="ab" * 32)}})
    pruefe(code(st, x) == 400 and "us_kunde" not in U.hol(U.host, A, "d1")["d"], "Unterschrift mit falschem Hash → abgelehnt", (st, x))
    # ---- versiegelten Inhalt ändern
    st, x = aend(U.tok["bob"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"bloecke": [{"art": "text", "text": "geändert"}]}})
    pruefe(code(st, x) == 403, "Techniker (nicht Ersteller) ändert versiegeltes Dokument → 403", (st, x))
    st, x = aend(U.tok["bob"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"siegel": None}})
    pruefe(code(st, x) == 403, "Techniker (nicht Ersteller) hebt das Siegel auf → 403", (st, x))
    st, x = aend(U.tok["bob"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"verlauf": [{"text": "angesehen"}]}})
    pruefe(code(st, x) == 200, "andere Felder eines versiegelten Dokuments bleiben änderbar", (st, x))
    # ---- Projektleiter: Siegel aufheben und Inhalt ändern; danach passt eine alte Unterschrift nicht mehr
    st, x = aend(U.tok["paula"], U, {"id": "d1", "art": "dokument", "basis": 999, "felder": {"siegel": None, "us_errichter": None, "us_betreiber": None, "bloecke": [{"art": "text", "text": "geändert"}]}})
    pruefe(code(st, x) == 200, "Projektleiter hebt das Siegel auf und ändert den Inhalt", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "d1", "art": "dokument", "basis": 1, "felder": {"us_betreiber": VEKTOR["u2"]}})
    pruefe(code(st, x) == 400 and not U.hol(U.host, A, "d1")["d"].get("us_betreiber"), "Gerät B sendet danach eine Unterschrift zum alten Siegel → abgelehnt (Review Focus 1)", (st, x))
    # ---- Ersteller darf das Siegel aufheben
    aend(U.tok["tom"], U, {"id": "d2", "art": "dokument", "basis": 0, "felder": dict(D, siegel=VEKTOR["sg"])})
    st, x = aend(U.tok["tom"], U, {"id": "d2", "art": "dokument", "basis": 999, "felder": {"siegel": None}})
    pruefe(code(st, x) == 200, "Ersteller hebt das Siegel seines Dokuments auf", (st, x))
    # ---- Siegel mit falschem Hash (passt nicht zum Inhalt)
    st, x = aend(U.tok["tom"], U, {"id": "d3", "art": "dokument", "basis": 0, "felder": dict(D, siegel=dict(VEKTOR["sg"], h="cd" * 32))})
    pruefe(code(st, x) == 400, "Siegel, das nicht zum Inhalt passt → abgelehnt", (st, x))
    # ---- Einzelrecht: Siegel aufheben für Bob freigegeben
    st, x = req(U.host, "/api/benutzer/" + U.id["bob"], {"rechte": {"dok": ["dok_siegel"]}}, A, "PUT")
    aend(A, U, {"id": "d4", "art": "dokument", "basis": 0, "felder": dict(D, siegel=VEKTOR["sg"], ersteller="Ada Admin")})
    st, x = aend(U.tok["bob"], U, {"id": "d4", "art": "dokument", "basis": 999, "felder": {"siegel": None}})
    pruefe(code(st, x) == 200, "Einzelrecht „Siegel aufheben“ (rechte.dok) wirkt", (st, x))
    # ---- Löschen nur Projektleiter
    st, x = aend(U.tok["tom"], U, {"id": "d2", "art": "dokument", "basis": 999, "weg": True, "felder": {}})
    pruefe(code(st, x) == 403, "Techniker löscht Dokument → 403", (st, x))
finally:
    U.ende()
print("\n%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
