"""Servertests Technikerverwaltung (Liste vom 14.12.2026, Task B1): Datenart `person` – Rechte und Sichtbarkeit.
Aufruf: python tests/server_test_personen.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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


def feld_abgelehnt(st, x, feld):
    """Ungültiges Feld: allein gesendet → 400; neben gültigen Feldern → nur dieses Feld abgelehnt (nicht gespeichert, im Ergebnis genannt)"""
    if code(st, x) == 400:
        return True
    e = ((x or {}).get("ergebnisse") or [{}])[0]
    return feld in [a["feld"] for a in e.get("abgelehnt", [])] and feld not in e.get("d", {})


def aend(tok, u, *a):
    return req(u.host, "/api/sync", {"aenderungen": list(a)}, tok)


# Abschluss B (Review 2a): Namensschlüssel in Python (lib/stamm.py) und JavaScript (web/js/personen.js) gleich
import json, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import stamm as ST
PROBE = ["MÜLLER HANS", "Hans Müller", " hans  müller ", "Hans Mueller", "Straße Groß", "ÄÖÜ äöü", "a\tb\u00a0c", "Zoë Ångström", "x\u001cy", "Éva É", "", None, "𝒜 b Z"]
js = subprocess.run(["node", "--input-type=module", "-e", "const P = await import(process.argv[1]); console.log(JSON.stringify(JSON.parse(process.argv[2]).map(P.schluessel)))",
                     "file://" + os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "js", "personen.js"), json.dumps(PROBE)], capture_output=True, text=True)
pruefe(js.returncode == 0 and json.loads(js.stdout) == [ST.schluessel(n) for n in PROBE], "schluessel: Python wie JavaScript", (js.stdout, js.stderr, [ST.schluessel(n) for n in PROBE]))

U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom", "paula"))
    P = {"id": "pe1", "art": "person", "basis": 0, "felder": {"name": "Hans Müller", "aliase": [], "konto": "", "aktiv": True}}   # wie der Import: ohne Konto, ohne Aliase
    st, x = aend(U.tok["tom"], U, P)
    pruefe(code(st, x) == 403, "Techniker darf keine Person schreiben (403)", (st, x))
    st, x = aend(U.tok["paula"], U, P)
    pruefe(code(st, x) == 200, "Projektleiter legt Person an", (st, x))
    st, x = aend(U.tok["tom"], U, {"id": "pe1", "art": "person", "basis": 999, "weg": True, "felder": {}})
    pruefe(code(st, x) == 403, "Techniker ohne Recht „Technikerliste“ darf Person nicht löschen (403; Projektleiter seit 21.12.2026 mit diesem Recht)", (st, x))
    st, x = aend(U.A, U, {"id": "pe1", "art": "person", "basis": 999, "weg": True, "felder": {}})
    pruefe(code(st, x) == 200, "Administrator darf Person löschen", (st, x))
    aend(U.A, U, {"id": "pe2", "art": "person", "basis": 0, "felder": {"name": "Eva Schmidt"}})
    # Konto mit umfang=zugewiesen (Gerät): Personen kommen wie Wiki beim Abgleich an
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"zugewiesen": True}}, U.A, "PUT")
    st, x = req(U.host, "/api/sync?seit=0", None, U.tok["tom"])
    ids = {e["id"] for e in x["eintraege"] if not e.get("weg")}
    pruefe("pe2" in ids and "a2" not in ids, "Techniker mit „zugewiesen“ erhält Personen, fremde Anlagen nicht", ids)
    st, x = req(U.host, "/api/sync?seit=0&umfang=zugewiesen", None, U.A)
    pruefe("pe2" in {e["id"] for e in x["eintraege"]}, "Gerät mit umfang=zugewiesen erhält Personen")
    # B3: Feldprüfung der Person
    schlecht = [({"aliase": "Hans"}, "aliase keine Liste"), ({"aliase": [1]}, "alias keine Zeichenkette"), ({"aliase": ["x" * 81]}, "alias zu lang"),
                ({"aliase": ["a%d" % i for i in range(51)]}, "mehr als 50 Aliase"), ({"konto": "../x"}, "ungültiges Konto"), ({"name": "x" * 81}, "Name zu lang"),
                ({"name": 5}, "Name keine Zeichenkette"), ({"aktiv": "ja"}, "aktiv kein bool"), ({"zusammengefuehrt": "a b"}, "ungültige Zusammenführung"),
                ({"kuerzel": 5}, "Kürzel keine Zeichenkette"), ({"kuerzel": "x" * 21}, "Kürzel zu lang")]
    for i, (f, t) in enumerate(schlecht):
        st, x = aend(U.A, U, {"id": "pf%d" % i, "art": "person", "basis": 0, "felder": {"name": "Test", **f}})
        pruefe(feld_abgelehnt(st, x, next(iter(f))), "Person abgelehnt: " + t, (st, x))
    st, x = aend(U.A, U, {"id": "pg1", "art": "person", "basis": 0, "felder": {"name": "Gut", "aliase": ["G."], "konto": "", "aktiv": True, "zusammengefuehrt": ""}})
    pruefe(code(st, x) == 200, "gültige Person angenommen", (st, x))
    st, x = aend(U.A, U, {"id": "pg2", "art": "person", "basis": 0, "felder": {"name": "Gut2", "konto": U.id["tom"], "zusammengefuehrt": "pg1"}})
    pruefe(code(st, x) == 200, "Person mit Konto und Zusammenführung angenommen", (st, x))
    st, x = aend(U.A, U, {"id": "pg3", "art": "person", "basis": 0, "felder": {"name": "Gut3", "kuerzel": "G3"}})
    pruefe(code(st, x) == 200, "Person mit Kürzel angenommen", (st, x))

    # Abschluss B (Review 2b): Konto und Schreibweisen ordnet nur der Administrator zu – sie bestimmen, welche Anlagen ein Konto mit „zugewiesen“ sieht
    st, x = aend(U.tok["paula"], U, {"id": "pp1", "art": "person", "basis": 0, "felder": {"name": "Paul Neu", "aliase": ["NEU PAUL"]}})
    # seit 21.12.2026 (Recht „Technikerliste“): Schreibweisen einer Person OHNE Konto pflegt, wer die Liste pflegt – für die Sicht zählen nur Personen mit Konto
    pruefe(code(st, x) == 200, "Projektleiter: neue Person ohne Konto mit Aliasen erlaubt (Recht Technikerliste)", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp2", "art": "person", "basis": 0, "felder": {"name": "Paul Neu", "konto": U.id["tom"]}})
    pruefe(code(st, x) == 403, "Projektleiter: neue Person mit Konto abgelehnt (403)", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 0, "felder": {"name": "Paul Neu", "kuerzel": "PN", "aliase": [], "konto": None, "aktiv": True}})
    pruefe(code(st, x) == 200, "Projektleiter: Person mit leerem Konto und leeren Aliasen angelegt", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"name": "Paul Neumann", "kuerzel": "PNM", "aktiv": False}})
    pruefe(code(st, x) == 200, "Projektleiter ändert Name, Kürzel, aktiv", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"aliase": ["P. Neu"]}})
    pruefe(code(st, x) == 200, "Projektleiter: Aliase einer Person ohne Konto ändern erlaubt (Recht Technikerliste)", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"aliase": []}})
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"konto": U.id["tom"]}})
    pruefe(code(st, x) == 403, "Projektleiter: Konto zuordnen abgelehnt (403)", (st, x))
    st, x = aend(U.A, U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"aliase": ["P. Neu"], "konto": U.id["paula"]}})
    pruefe(code(st, x) == 200, "Administrator ordnet Konto und Aliase zu", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"name": "Paul Neumann", "aliase": ["P. Neu"], "konto": U.id["paula"]}})
    pruefe(code(st, x) == 200, "Projektleiter: unveränderte Aliase/Konto mitgeschickt (z. B. vom Gerät) angenommen", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pp3", "art": "person", "basis": 999, "felder": {"aliase": [], "konto": None}})
    pruefe(code(st, x) == 403, "Projektleiter: Aliase und Konto leeren abgelehnt (403)", (st, x))

    # Abschluss B (Review 2a): „nur zugewiesene Anlagen“ erkennt das Konto über Kontoname + Name und Aliase seiner Personen (Namensschlüssel wie personen.js)
    heute = __import__("datetime").date.today().isoformat()
    U.sync(U.host, U.A, {"id": "a4", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Alias", "techniker": "T. Techniker"}},
           {"id": "a5", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Wortfolge", "techniker": "TECH  TOM"}},
           {"id": "a6", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Zusammengeführt", "techniker": "Zz Weg"}},
           {"id": "a7", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Termin", "techniker": "Niemand"}},
           {"id": "a8", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Fremdalias", "techniker": "Fremd Alias"}},
           {"id": "t7", "art": "termin", "basis": 0, "felder": {"anlage": "a7", "techniker": "TOMMY T", "datum": heute}},
           {"id": "px1", "art": "person", "basis": 0, "felder": {"name": "Thomas Techniker", "konto": U.id["tom"], "aliase": ["T. Techniker", "Tommy T"]}},
           {"id": "px2", "art": "person", "basis": 0, "felder": {"name": "Alt Tom", "konto": U.id["tom"], "aliase": ["Zz Weg"], "zusammengefuehrt": "px1"}},
           {"id": "px3", "art": "person", "basis": 0, "felder": {"name": "Paula Fremd", "konto": U.id["paula"], "aliase": ["Fremd Alias"]}})
    for url, tok, wer in (("/api/sync?seit=0", U.tok["tom"], "Recht „zugewiesen“"), ("/api/sync?seit=0&umfang=zugewiesen", U.tok["tom"], "Gerät umfang=zugewiesen")):
        st, x = req(U.host, url, None, tok)
        ids = {e["id"] for e in x["eintraege"] if not e.get("weg") and e.get("art") == "anlage"}
        pruefe({"a1", "a4", "a5", "a7"} <= ids, wer + ": Anlagen mit Alias, anderer Wortfolge und Termin unter Alias sichtbar", ids)
        pruefe(not ids & {"a2", "a3", "a6", "a8"}, wer + ": fremde Anlagen, Alias einer zusammengeführten Person und Alias eines anderen Kontos nicht", ids)
    st, x = req(U.host, "/api/sync?seit=0&umfang=zugewiesen", None, U.tok["paula"])
    ids = {e["id"] for e in x["eintraege"] if not e.get("weg") and e.get("art") == "anlage"}
    pruefe("a8" in ids and "a4" not in ids, "Gerät umfang=zugewiesen (Projektleiter): eigener Alias ja, fremder nein", ids)

    # P1.7 (Entwurf 15.12.2026, P1.4): zwei Konten mit gleichem Namensschlüssel sehen nicht gegenseitig ihre Anlagen
    def konto(login, name):
        s, x = req(U.host, "/api/benutzer", {"login": login, "name": name, "rolle": "Techniker", "passwort": "start12345"}, U.A)
        assert s == 200, (s, x)
        req(U.host, "/api/benutzer/" + x["id"], {"rechte": {"zugewiesen": True}}, U.A, "PUT")
        t = req(U.host, "/api/anmelden", {"login": login, "passwort": "start12345"})[1]["token"]
        return x["id"], req(U.host, "/api/passwort", {"alt": "start12345", "neu": login + "geheim1"}, t)[1]["token"]

    def anlagen(tok):
        st, x = req(U.host, "/api/sync?seit=0", None, tok)
        return {e["id"] for e in x["eintraege"] if not e.get("weg") and e.get("art") == "anlage"}

    U.sync(U.host, U.A, {"id": "b1", "art": "anlage", "basis": 0, "felder": {"objekt": "o1", "typ": "bma", "name": "BMZ Jan", "techniker": "Jan Müller"}})
    jan_id, jan = konto("jan", "Jan Müller")
    pruefe("b1" in anlagen(jan), "P1.7: einziges Konto „Jan Müller“ sieht seine Anlage", anlagen(jan))
    mue_id, mue = konto("mue", "Mueller Jan")
    pruefe("b1" not in anlagen(jan), "P1.7: zweites Konto mit gleichem Schlüssel angelegt → sofort nicht mehr sichtbar für „Jan Müller“", anlagen(jan))
    pruefe("b1" not in anlagen(mue), "P1.7: „Mueller Jan“ sieht die Anlage von „Jan Müller“ nicht", anlagen(mue))
    req(U.host, "/api/benutzer/" + mue_id, {"name": "Karl Kraus"}, U.A, "PUT")
    pruefe("b1" in anlagen(jan), "P1.7: anderes Konto umbenannt → sofort wieder sichtbar", anlagen(jan))
    req(U.host, "/api/benutzer/" + mue_id, {"name": "Mueller Jan"}, U.A, "PUT")
    pruefe("b1" not in anlagen(jan), "P1.7: wieder gleich benannt → sofort nicht sichtbar", anlagen(jan))
    st, x = aend(U.A, U, {"id": "pj1", "art": "person", "basis": 0, "felder": {"name": "Jan Müller", "konto": jan_id}})
    pruefe(code(st, x) == 200, "P1.7: Person „Jan Müller“ dem Konto jan zugeordnet", (st, x))
    pruefe("b1" in anlagen(jan), "P1.7: mit zugeordneter Person sieht jan die Anlage", anlagen(jan))
    pruefe("b1" not in anlagen(mue), "P1.7: mue weiterhin nicht", anlagen(mue))
    req(U.host, "/api/benutzer/" + jan_id, {"aktiv": False}, U.A, "PUT")
    pruefe("b1" not in anlagen(mue), "P1.7: Konto jan gesperrt, Person aber jan zugeordnet → mue sieht die Anlage nicht", anlagen(mue))
    aend(U.A, U, {"id": "pj1", "art": "person", "basis": 999, "weg": True, "felder": {}})
    pruefe("b1" in anlagen(mue), "P1.7: kein anderes aktives Konto und keine fremde Person → Kontoname zählt", anlagen(mue))

    # Liste 15.12. (P1.5): B1 – Feldprüfung der Person (steht in stamm_pruefen; hier die fehlenden Fälle)
    st, x = aend(U.A, U, {"id": "pv1", "art": "person", "basis": 0, "felder": {"name": "V", "aliase": "x"}})
    pruefe(feld_abgelehnt(st, x, "aliase"), "P1.5 B1: aliase als Text statt Liste → abgelehnt", (st, x))
    st, x = aend(U.A, U, {"id": "pv2", "art": "person", "basis": 0, "felder": {"name": "V", "konto": "a b"}})
    pruefe(feld_abgelehnt(st, x, "konto"), "P1.5 B1: konto nicht nach ID_OK → abgelehnt", (st, x))
    # Final B: an einer Person mit Konto ändert nur der Administrator name und zusammengefuehrt
    aend(U.A, U, {"id": "pk1", "art": "person", "basis": 0, "felder": {"name": "Tom Konto", "konto": U.id["tom"], "aktiv": True, "kuerzel": "TK"}})
    aend(U.A, U, {"id": "pk2", "art": "person", "basis": 0, "felder": {"name": "Ziel Person"}})
    st, x = aend(U.tok["paula"], U, {"id": "pk1", "art": "person", "basis": 999, "felder": {"name": "Tom Anders"}})
    pruefe(code(st, x) == 403, "P1.5: Projektleiter setzt name an Person mit Konto → 403", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pk1", "art": "person", "basis": 999, "felder": {"zusammengefuehrt": "pk2"}})
    pruefe(code(st, x) == 403, "P1.5: Projektleiter setzt zusammengefuehrt an Person mit Konto → 403", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pk1", "art": "person", "basis": 999, "felder": {"name": "Tom Konto", "kuerzel": "TKO", "aktiv": False}})
    pruefe(code(st, x) == 200, "P1.5: Projektleiter ändert Kürzel und aktiv an Person mit Konto, unveränderter Name darf mitkommen", (st, x))
    aend(U.tok["paula"], U, {"id": "po1", "art": "person", "basis": 0, "felder": {"name": "Ohne Konto"}})
    st, x = aend(U.tok["paula"], U, {"id": "po1", "art": "person", "basis": 999, "felder": {"name": "Ohne Konto Neu", "zusammengefuehrt": "pk2"}})
    pruefe(code(st, x) == 200, "P1.5: Projektleiter ändert name und zusammengefuehrt an Person ohne Konto", (st, x))
    st, x = aend(U.A, U, {"id": "pk1", "art": "person", "basis": 999, "felder": {"name": "Tom Anders", "zusammengefuehrt": "pk2"}})
    pruefe(code(st, x) == 200, "P1.5: Administrator ändert name und zusammengefuehrt an Person mit Konto", (st, x))
    # Final B: Kürzel älterer Daten (> 20 Zeichen) – Länge nur prüfen, wenn sich das Feld ändert
    aend(U.A, U, {"id": "pa1", "art": "person", "basis": 0, "felder": {"name": "Alt Daten", "kuerzel": "AD", "aktiv": True}})
    lang = "K" * 25
    c = U.hostdb(); c.execute("UPDATE daten SET d=json_set(d, '$.kuerzel', ?) WHERE id='pa1'", (lang,)); c.commit(); c.close()
    st, x = aend(U.tok["paula"], U, {"id": "pa1", "art": "person", "basis": 999, "felder": {"aktiv": False, "kuerzel": lang}})
    pruefe(code(st, x) == 200, "P1.5: Altdaten-Kürzel mit 25 Zeichen unverändert mitgesendet, nur aktiv geändert → 200", (st, x))
    st, x = aend(U.tok["paula"], U, {"id": "pa1", "art": "person", "basis": 999, "felder": {"kuerzel": "L" * 25}})
    pruefe(code(st, x) == 400, "P1.5: geändertes Kürzel mit 25 Zeichen → 400", (st, x))
finally:
    U.ende()
print("%d ok, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
