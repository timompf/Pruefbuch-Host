"""Servertests – Rolle Monteur, Vorgaben je Rolle und Stammdaten-Rechte (Auftrag Timon 20.12.2026):
Inbetriebnahme starten nicht für jede Rolle; Anlagen-, Kunden- und Objektdaten ändern als eigenes Recht.
Aufruf: python tests/server_test_rollenrechte.py"""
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


def aend(U, wer, rid, felder, art, basis=999):
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": basis, "felder": felder}]}, U.tok[wer])
    f = (x or {}).get("fehler") or []
    return f[0]["code"] if f else st


IBN = {"anlage": "a1", "art": "Inbetriebnahme", "status": "laufend", "datum": "2026-12-20", "techniker": "x"}
WA = dict(IBN, art="Wartung")
EIN = {"anlage": "a1", "art": "instandsetzung", "datum": "2026-12-20", "status": "offen"}
U = Umgebung()


def ds(rid):
    return U.hol(U.host, U.A, rid)["d"]


try:
    U.start_host(); U.einrichten(("tom", "paula"))
    st, x = req(U.host, "/api/benutzer", {"login": "mia", "name": "Mia Montage", "rolle": "Monteur", "passwort": "start12345"}, U.A)
    pruefe(st == 200, "Monteur anlegen: 200", x)
    t = req(U.host, "/api/anmelden", {"login": "mia", "passwort": "start12345"})[1]["token"]
    U.tok["mia"] = req(U.host, "/api/passwort", {"alt": "start12345", "neu": "miageheim12"}, t)[1]["token"]
    st, x = req(U.host, "/api/benutzer", None, U.A)
    pruefe("Monteur" in x.get("rollen", []), "Rollenliste enthält „Monteur“", x.get("rollen"))
    mia = next(b["id"] for b in x["liste"] if b["login"] == "mia")
    # ---- Monteur nach Vorgabe der Rolle
    pruefe(aend(U, "mia", "pM1", IBN, "pruefung", 0) == 403, "Monteur: Inbetriebnahme starten verboten (403)")
    pruefe(aend(U, "mia", "pM2", WA, "pruefung", 0) == 200 and "ohne_zuweisung" not in ds("pM2"), "Monteur: Wartung selbst starten erlaubt (23.12.2026)")
    pruefe(aend(U, "mia", "pM5", dict(WA, art="Anlagenänderung"), "pruefung", 0) == 403, "Monteur: Anlagenänderung verboten (403)")
    pruefe(aend(U, "mia", "eM1", EIN, "einsatz", 0) == 200, "Monteur: Instandsetzung anlegen angenommen")
    pruefe(ds("eM1").get("ohne_zuweisung", {}).get("von") == "Mia Montage", "… ohne Zuweisung: Vermerk für das Büro", ds("eM1"))
    pruefe(aend(U, "mia", "pM4", dict(WA, art="Meldertausch", anlage="a2"), "pruefung", 0) == 200, "Monteur: Meldertausch (über Instandsetzung) erlaubt")
    pruefe(aend(U, "mia", "a1", {"bez": "Geändert"}, "anlage") == 403, "Monteur: Anlagendaten (Bezeichnung) ändern verboten (403)")
    pruefe(aend(U, "mia", "a1", {"gruppen": [{"mg": 1, "melder": []}]}, "anlage") == 200, "Monteur: Technik der Anlage (Meldegruppen) ändern erlaubt")
    pruefe(aend(U, "mia", "a1", {"techniker": "Tom Tech", "gruppen": []}, "anlage") == 200, "Monteur: unverändertes Stammdatenfeld darf mitkommen")
    pruefe(aend(U, "mia", "k1", {"name": "Anders"}, "kunde") == 403, "Monteur: Kundendaten ändern verboten (403)")
    pruefe(aend(U, "mia", "o1", {"strasse": "Weg 1"}, "objekt") == 403, "Monteur: Objektdaten ändern verboten (403)")
    pruefe(aend(U, "mia", "o1", {"tab": "TAB Musterstadt"}, "objekt") == 200, "Monteur: TAB-Vorgabe am Objekt (aus dem Auftrag) erlaubt")
    pruefe(aend(U, "mia", "kM", {"name": "Neukunde"}, "kunde", 0) == 403 and aend(U, "mia", "aM", {"objekt": "o1", "typ": "bma", "bez": "Neu"}, "anlage", 0) == 403, "Monteur: Kunde oder Anlage anlegen verboten (403)")
    # ---- Techniker nach Vorgabe der Rolle: wie bisher
    pruefe(aend(U, "tom", "pT1", IBN, "pruefung", 0) == 200, "Techniker: Inbetriebnahme starten erlaubt (Vorgabe)")
    pruefe(aend(U, "tom", "k1", {"name": "Testkunde 2"}, "kunde") == 200 and aend(U, "tom", "a1", {"bez": "BMZ Halle 2"}, "anlage") == 200, "Techniker: Kunden- und Anlagendaten ändern erlaubt (Vorgabe)")
    # ---- Startrechte (23.12.2026): selbst, nur zugewiesen
    pruefe(bool(ds("pT1").get("ohne_zuweisung")), "Techniker: Inbetriebnahme ohne Zuweisung angenommen und vermerkt")
    AU = {"anlage": "a1", "nummer": "2026-100", "titel": "Erweiterung", "datum": "2026-12-23", "status": "offen", "techniker": "Tom Tech"}
    pruefe(aend(U, "admin", "auZ", AU, "auftrag", 0) == 200 and aend(U, "admin", "auF", dict(AU, nummer="2026-101", techniker="Bob Bau"), "auftrag", 0) == 200, "Aufträge angelegt")
    pruefe(aend(U, "tom", "pZ1", dict(IBN, auftrag="auZ"), "pruefung", 0) == 200 and "ohne_zuweisung" not in ds("pZ1"), "Techniker: Inbetriebnahme im zugewiesenen Auftrag ohne Vermerk", ds("pZ1"))
    pruefe(aend(U, "tom", "pZ2", dict(IBN, auftrag="auF"), "pruefung", 0) == 200 and bool(ds("pZ2").get("ohne_zuweisung")), "Techniker: fremder Auftrag → Vermerk")
    pruefe(aend(U, "tom", "eZ1", dict(EIN, art="stoerung", auftrag="iaZ", techniker="Tom Tech"), "einsatz", 0) == 200 and "ohne_zuweisung" not in ds("eZ1"), "Techniker: Störungseinsatz selbst")
    pruefe(aend(U, "tom", "iaZ", dict(AU, nummer="IA26520001", intern=True), "auftrag", 0) == 200 and aend(U, "tom", "eZ2", dict(EIN, auftrag="iaZ", techniker="Tom Tech"), "einsatz", 0) == 200
           and "ohne_zuweisung" not in ds("eZ2"), "Techniker: Instandsetzung als Folgeschritt im eigenen internen Auftrag ohne Vermerk")
    pruefe(aend(U, "tom", "iaY", dict(AU, nummer="IA26520002", intern=True), "auftrag", 0) == 200 and aend(U, "tom", "eZ3", dict(EIN, auftrag="iaY", techniker="Tom Tech"), "einsatz", 0) == 200
           and bool(ds("eZ3").get("ohne_zuweisung")), "Techniker: neuer interner Auftrag ist keine Zuweisung")
    pruefe(aend(U, "tom", "eZ4", dict(EIN, auftrag="auZ", ohne_zuweisung={"von": "x"}), "einsatz", 0) == 200 and "ohne_zuweisung" not in ds("eZ4"), "Vermerk setzt nur der Server")
    pruefe(aend(U, "tom", "eZ3", {"ohne_zuweisung": None}, "einsatz") == 200 and bool(ds("eZ3").get("ohne_zuweisung")), "Techniker nimmt den Vermerk nicht selbst weg")
    aend(U, "tom", "eZ3", {"status": "abgeschlossen", "arbeiten": "x"}, "einsatz")
    pruefe(aend(U, "paula", "eZ3", {"ohne_zuweisung": None}, "einsatz") == 200 and not ds("eZ3").get("ohne_zuweisung"), "Projektleiter: zur Kenntnis genommen, auch nach dem Abschluss", ds("eZ3"))
    # ---- Vorgaben der Rolle einstellen (Administrator)
    pruefe(aend(U, "tom", "rollenrechte", {"Techniker": {"taetig": ["wartung"], "stamm": []}}, "einstellung", 0) == 403, "Techniker: Vorgaben der Rollen ändern verboten (403)")
    VG = {"Techniker": {"taetig": ["wartung", "instandsetzung", "maengel"], "stamm": ["anlage"]}, "Monteur": {"taetig": ["instandsetzung", "inbetriebnahme", "quatsch"], "stamm": ["objekt"]}}
    pruefe(aend(U, "admin", "rollenrechte", VG, "einstellung", 0) == 200, "Administrator: Vorgaben der Rollen speichern")
    pruefe(aend(U, "tom", "pT2", dict(IBN, anlage="a3"), "pruefung", 0) == 403, "Techniker: Inbetriebnahme nach geänderter Vorgabe verboten (403)")
    pruefe(aend(U, "tom", "k1", {"name": "Testkunde 3"}, "kunde") == 403 and aend(U, "tom", "a1", {"bez": "BMZ Halle 3"}, "anlage") == 200, "Techniker: nur noch Anlagendaten nach geänderter Vorgabe")
    pruefe(aend(U, "mia", "pM3", IBN, "pruefung", 0) == 200 and aend(U, "mia", "o1", {"strasse": "Weg 2"}, "objekt") == 200, "Monteur: Inbetriebnahme und Objektdaten nach geänderter Vorgabe erlaubt")
    pruefe(aend(U, "paula", "k1", {"name": "Testkunde 4"}, "kunde") == 200, "Projektleiter: ohne eingestellte Vorgabe weiter Kundendaten")
    # ---- eigene Liste des Kontos geht vor
    st, x = req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"stamm": ["kunde", "unsinn"], "taetig": ["inbetriebnahme"], "taetigV": 2}}, U.A, "PUT")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    pruefe(st == 200 and b["rechte"].get("stamm") == ["kunde"], "Stammdaten-Rechte des Kontos gespeichert, Unbekanntes verworfen", b.get("rechte"))
    pruefe(aend(U, "tom", "k1", {"name": "Testkunde 5"}, "kunde") == 200 and aend(U, "tom", "a1", {"bez": "BMZ Halle 4"}, "anlage") == 403, "Techniker mit eigener Liste: Kunde ja, Anlage nein")
    pruefe(aend(U, "tom", "pT3", dict(IBN, anlage="a3"), "pruefung", 0) == 200, "Techniker mit eigener Tätigkeit „Inbetriebnahme“: erlaubt")
    req(U.host, "/api/benutzer/" + mia, {"rechte": {"stamm": []}}, U.A, "PUT")
    pruefe(aend(U, "mia", "o1", {"strasse": "Weg 3"}, "objekt") == 403, "Monteur mit leerer eigener Liste: Objektdaten verboten, trotz Vorgabe der Rolle")
    pruefe(aend(U, "admin", "k1", {"name": "Testkunde 6"}, "kunde") == 200, "Administrator: immer erlaubt")
    # ---- automatisch abmelden je Konto (21.12.2026)
    st, x = req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"abmelden": 15}}, U.A, "PUT")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "paula")
    pruefe(st == 200 and b["rechte"].get("abmelden") == 15, "Abmelden nach 15 Minuten beim Konto gespeichert", b.get("rechte"))
    req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"abmelden": 7}}, U.A, "PUT")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "paula")
    pruefe("abmelden" not in b["rechte"], "Ungültige Minuten (7) werden verworfen", b.get("rechte"))
    req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"abmelden": 0}}, U.A, "PUT")
    st, x = req(U.host, "/api/ich", None, U.tok["paula"])
    pruefe(st == 200 and x["benutzer"]["rechte"].get("abmelden") == 0, "Konto sieht seinen Wert (0 = ohne Vorgabe) unter /api/ich", x.get("benutzer"))
    # ---- Dokument-Rechte als Vorgabe der Rolle (21.12.2026)
    DOK = {"titel": "Testdokument", "anlage": "a1", "art": "frei", "bloecke": []}
    pruefe(aend(U, "paula", "dR1", DOK, "dokument", 0) == 200 and aend(U, "paula", "dR2", DOK, "dokument", 0) == 200, "Projektleiter: Dokumente anlegen")
    pruefe(aend(U, "admin", "rollenrechte", {"Projektleiter": {"dok": ["dok_bearbeiten"]}}, "einstellung") == 200, "Administrator: Dokument-Rechte des Projektleiters einschränken")
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "dR1", "art": "dokument", "basis": 999, "weg": True, "felder": {}}]}, U.tok["paula"])
    pruefe(((x or {}).get("fehler") or [{}])[0].get("code") == 403, "Projektleiter: Dokument löschen nach geänderter Vorgabe verboten (403)", x)
    pruefe(aend(U, "admin", "rollenrechte", {"Projektleiter": {"dok": ["dok_bearbeiten", "dok_loeschen"]}}, "einstellung") == 200, "Administrator: „Dokumente löschen“ wieder erlauben")
    st, x = req(U.host, "/api/sync", {"aenderungen": [{"id": "dR2", "art": "dokument", "basis": 999, "weg": True, "felder": {}}]}, U.tok["paula"])
    pruefe(st == 200 and not (x or {}).get("fehler"), "Projektleiter: Dokument löschen nach Vorgabe erlaubt", x)
    # ---- Änderungsvorschläge zu Stammdaten (21.12.2026)
    st, x = req(U.host, "/api/benutzer", {"login": "max", "name": "Max Monteur", "rolle": "Monteur", "passwort": "start12345"}, U.A)
    t = req(U.host, "/api/anmelden", {"login": "max", "passwort": "start12345"})[1]["token"]
    U.tok["max"] = req(U.host, "/api/passwort", {"alt": "start12345", "neu": "maxgeheim12"}, t)[1]["token"]
    pruefe(aend(U, "admin", "rollenrechte", {"Monteur": {"stamm": ["vorschlag"]}}, "einstellung") == 200, "Administrator: Monteur darf Änderungen vorschlagen (wie mitgeliefert)")
    SVF = {"ziel_art": "kunde", "ziel": "k1", "felder": {"strasse": "Neuer Weg 1"}, "alt": {"strasse": ""}, "von": "Max Monteur", "datum": "2026-12-21T09:00", "status": "offen"}
    pruefe(aend(U, "max", "k1", {"strasse": "Neuer Weg 1"}, "kunde") == 403, "Monteur: Kundendaten selbst ändern weiter verboten")
    pruefe(aend(U, "max", "sv1", SVF, "stammvorschlag", 0) == 200, "Monteur: Änderung an Kundendaten vorschlagen (Vorgabe der Rolle)")
    pruefe(aend(U, "max", "sv2", dict(SVF, von="Jemand anders"), "stammvorschlag", 0) == 400, "Vorschlag im Namen eines anderen: 400")
    pruefe(aend(U, "max", "sv3", dict(SVF, ziel="gibt es nicht!"), "stammvorschlag", 0) == 400 and aend(U, "max", "sv4", dict(SVF, felder={}), "stammvorschlag", 0) == 400, "Vorschlag ohne gültiges Ziel bzw. ohne Felder: 400")
    pruefe(aend(U, "max", "sv5", dict(SVF, status="angenommen"), "stammvorschlag", 0) == 403, "Monteur: Vorschlag nicht gleich als angenommen anlegen")
    pruefe(aend(U, "max", "sv1", {"status": "angenommen"}, "stammvorschlag") == 403, "Monteur: eigenen Vorschlag nicht selbst annehmen (403)")
    pruefe(aend(U, "max", "sv1", {"ziel": "k2"}, "stammvorschlag") == 400, "Ziel eines Vorschlags bleibt fest (400)")
    pruefe(aend(U, "mia", "sv6", dict(SVF, von="Mia Montage"), "stammvorschlag", 0) == 403, "Monteur mit leerer eigener Stammdaten-Liste: vorschlagen verboten (403)")
    pruefe(aend(U, "paula", "sv1", {"status": "angenommen", "durch": "Paula", "antwort": ""}, "stammvorschlag") == 200
           and aend(U, "paula", "k1", {"strasse": "Neuer Weg 1"}, "kunde") == 200, "Projektleiter: Vorschlag annehmen und Wert übernehmen")
    pruefe(aend(U, "max", "sv7", dict(SVF, felder={"strasse": "Weg 9"}), "stammvorschlag", 0) == 200
           and aend(U, "max", "sv7", {"status": "zurueckgezogen"}, "stammvorschlag") == 200, "Monteur: eigenen offenen Vorschlag zurückziehen")
    pruefe(aend(U, "max", "sv7", {"status": "offen"}, "stammvorschlag") == 403, "Zurückgezogenen Vorschlag nicht wieder öffnen (403)")
    # ---- Verwaltungsrechte und Sperrfrist je Rolle/Konto (21.12.2026)
    weg = lambda wer, rid, art: (lambda r: ((r[1] or {}).get("fehler") or [{"code": r[0]}])[0]["code"])(req(U.host, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": 999, "weg": True, "felder": {}}]}, U.tok[wer]))
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"stamm": ["kunde"]}}, U.A, "PUT")
    pruefe(aend(U, "tom", "kT1", {"name": "Löschkunde", "nr": "T1"}, "kunde", 0) == 200 and weg("tom", "kT1", "kunde") == 403, "Techniker: Kunde löschen nach Auslieferung verboten (403)")
    pruefe(aend(U, "tom", "wT1", {"titel": "Tipp", "inhalt": "x", "kategorie": "bma"}, "wiki", 0) == 403, "Techniker: Wiki-Artikel anlegen nach Auslieferung verboten (403)")
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"stamm": ["kunde"], "verw": ["loeschen", "wiki", "quatsch"]}}, U.A, "PUT")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    pruefe(b["rechte"].get("verw") == ["loeschen", "wiki"], "Verwaltungsrechte des Kontos gespeichert, Unbekanntes verworfen", b.get("rechte"))
    pruefe(weg("tom", "kT1", "kunde") == 200, "Techniker mit Recht „löschen“: Kunde löschen erlaubt")
    pruefe(aend(U, "tom", "wT1", {"titel": "Tipp", "inhalt": "x", "kategorie": "bma"}, "wiki", 0) == 200, "Techniker mit Recht „Wiki“: Artikel anlegen erlaubt")
    st, x = req(U.host, "/api/kopplung/anfragen", None, U.tok["paula"])
    pruefe(st == 200 and x.get("darf") is True, "Projektleiter: Kopplungsanfragen freigeben (Auslieferung)", x)
    pruefe(aend(U, "admin", "rollenrechte", {"Projektleiter": {"verw": ["import"], "sperrfrist": 7}}, "einstellung") == 200, "Administrator: Projektleiter nur Import, Sperrfrist 7 Tage")
    st, x = req(U.host, "/api/kopplung/anfragen", None, U.tok["paula"])
    pruefe(st == 200 and x.get("darf") is False, "Projektleiter ohne Recht: keine Kopplungen freigeben", x)
    st, x = req(U.host, "/api/kopplung/anfragen", {"name": "Tablet"}, U.tok["tom"])
    pruefe(st == 200 and req(U.host, "/api/kopplung/anfragen/" + str(x.get("id")), {"aktion": "frei"}, U.tok["paula"])[0] in (403, 404), "Projektleiter ohne Recht: Freigeben abgelehnt", x)
    pruefe(aend(U, "paula", "kP1", {"name": "Löschkunde 2", "nr": "P1"}, "kunde", 0) == 200 and weg("paula", "kP1", "kunde") == 403, "Projektleiter ohne Recht „löschen“: 403")
    pruefe(aend(U, "paula", "wP1", {"titel": "Tipp 2", "inhalt": "x", "kategorie": "bma"}, "wiki", 0) == 403, "Projektleiter ohne Recht „Wiki“: 403")
    pruefe(aend(U, "paula", "klP1", {"status": "offen", "zeilen": []}, "klaerung", 0) == 200, "Projektleiter mit Recht „Import“: Klärungsfall schreiben")
    pruefe(aend(U, "tom", "klT1", {"status": "offen", "zeilen": []}, "klaerung", 0) == 403, "Techniker ohne Recht „Import“: Klärungsfall 403")
    st, x = req(U.host, "/api/kopplung/anfragen", {"name": "Handy"}, U.tok["paula"])
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"stamm": ["kunde"], "verw": ["kopplung"]}}, U.A, "PUT")
    pruefe(req(U.host, "/api/kopplung/anfragen/" + str(x.get("id")), {"aktion": "ablehnen"}, U.tok["tom"])[0] == 200, "Techniker mit Recht „Kopplung“: Anfrage ablehnen erlaubt")
    pruefe(req(U.host, "/api/ich", None, U.tok["paula"])[1].get("offline_tage") == 7, "Sperrfrist der Rolle: 7 Tage unter /api/ich")
    req(U.host, "/api/benutzer/" + U.id["paula"], {"rechte": {"sperrfrist": 0}}, U.A, "PUT")
    pruefe(req(U.host, "/api/ich", None, U.tok["paula"])[1].get("offline_tage") == 0, "Sperrfrist des Kontos (0 = unbegrenzt) geht vor")
    pruefe(req(U.host, "/api/ich", None, U.tok["tom"])[1].get("offline_tage") == 14, "Techniker ohne Vorgabe: allgemeine Sperrfrist")
    # ---- Startrechte je Konto (23.12.2026)
    req(U.host, "/api/benutzer/" + U.id["tom"], {"rechte": {"taetig": ["inbetriebnahme"], "selbst": ["inbetriebnahme", "quatsch"], "taetigV": 3, "taetigHer": {"Hekatron": ["wartung"]}}}, U.A, "PUT")
    b = next(b for b in req(U.host, "/api/benutzer", None, U.A)[1]["liste"] if b["login"] == "tom")
    pruefe(b["rechte"].get("selbst") == ["inbetriebnahme"] and b["rechte"].get("taetigV") == 3, "Startrechte des Kontos gespeichert, Unbekanntes verworfen", b["rechte"])
finally:
    U.ende()
print("\nRollenrechte (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
