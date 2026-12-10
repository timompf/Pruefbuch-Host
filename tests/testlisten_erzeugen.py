"""Testlisten im Schema „Wartungsplan_test.xlsx“ erzeugen (nur erfundene Testdaten, keine Kundendaten).
Aufruf: python3 tests/testlisten_erzeugen.py [--seed N] [--ziel ORDNER] [--json export.json]
  ohne --json: der Export wird mit  node tests/testlisten_export.mjs  (Testdaten-Generator + Referenzlauf der Planung und Übernahme, Politik „spaeter“) frisch erzeugt.
Schreibt in den Zielordner (Standard tests/ergebnisse/testlisten):
  00 Grundbestand Servicebuch-Export.json   Bestand vor dem ersten Import (Import über Einstellungen › Datenübernahme)
  01 … 12 Wartungsplan Test.xlsx            Blatt „Wartungsplan“, Kopfzeile mit den 18 Spalten (8. „Typ“ = Anlagentyp, 18. „Typ“ = Typ der Zentrale)
  LIES MICH.txt                             Zweck, Reihenfolge, Inhalt je Liste, erwartete Zahlen (aus dem Referenzlauf)"""
import json, os, subprocess, sys, datetime

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ABW = {  # Kennung der Abweichungsklasse (Generator) → Beschreibung
    "name_tippfehler": "Tippfehler im Kundennamen", "name_rechtsform_fehlt": "Rechtsform im Kundennamen fehlt", "name_rechtsform": "andere Schreibweise der Rechtsform",
    "name_gross": "Kundenname in Großbuchstaben", "name_umlaut": "Umlaute umschrieben (ae/oe/ue)", "name_zusammengeschrieben": "Wörter im Kundennamen zusammengeschrieben",
    "name_wort_fehlt": "Wort im Kundennamen fehlt", "name_reihenfolge": "Wortreihenfolge im Kundennamen vertauscht", "mehrere_typen_in_zeile": "mehrere Anlagentypen eines Objekts in aufeinanderfolgenden Zeilen",
    "typ_synonym": "Anlagentyp als Synonym/Abkürzung", "typ_bmz": "Anlagentyp „BMZ“ statt Brandmeldeanlage", "techniker_leer": "Techniker leer", "strasse_abk": "Straße abgekürzt (Kundenanschrift)",
    "strasse_abk_standort": "Straße abgekürzt (Standort)", "fabrikat_leer": "Fabrikat leer", "zentrale_leer": "Typ der Zentrale leer", "zone_leer": "Zone leer", "hausnr_leer": "Hausnummer fehlt (Kundenanschrift)",
    "hausnr_leer_standort": "Hausnummer fehlt (Standort)", "anr_fehlt": "Anlagennummer fehlt", "anr_ohne_fuehrende_null": "Anlagennummer ohne führende Null", "anr_fuehrende_null": "Anlagennummer mit führender Null",
    "anr_leerzeichen": "Leerzeichen in der Anlagennummer", "anr_platzhalter": "Platzhalter statt Anlagennummer", "anr_gewechselt": "Anlagennummer gewechselt", "standort_leer": "Standort (Straße/Ort) leer",
    "objekt_abk": "Objektname abgekürzt", "objekt_umzug": "Objekt mit neuer Anschrift", "kundenanschrift_leer": "Kundenanschrift leer", "kundennr_leer": "Kunden-Nr. fehlt (Kunde wird ohne Nummer angelegt)", "name_leer": "Kundenname fehlt (Ersatzname aus Kürzel/Objekt)", "nr_fremd": "Kunden-Nr. einer anderen Firma",
    "doppelzeile": "doppelte Zeile", "summenzeile": "Summenzeile am Ende", "kurzzeile": "Zeile mit zu wenigen Spalten", "reihenfolge_gemischt": "Zeilen eines Kunden nicht zusammenhängend",
    "wegfall": "Anlage fehlt in der Liste (nicht mehr unter Vertrag)", "kuendigung_laut_datei": "Kündigung laut Datei (Vertrag „Kein Wartungsvertrag“)", "wiederauftauchen": "gekündigte Anlage taucht wieder auf",
    "defekt_zeit_negativ": "Fehlerzeile: negative Zeit", "defekt_kundennr_unplausibel": "Fehlerzeile: Kunden-Nr. unplausibel",
    "defekt_intervall_unplausibel": "Fehlerzeile: Wartungsintervall unplausibel"}


def lade(seed, json_pfad):
    if not json_pfad:
        json_pfad = os.path.join(os.environ.get("TMPDIR", "/tmp"), "testlisten-export-%d.json" % seed)
        r = subprocess.run(["node", os.path.join(BASIS, "tests", "testlisten_export.mjs"), json_pfad, "--seed", str(seed)], cwd=BASIS, capture_output=True, text=True)
        if r.returncode: raise SystemExit("Export fehlgeschlagen: " + r.stderr[-500:])
    return json.load(open(json_pfad, encoding="utf-8"))


def schreibe(E, ziel):
    import openpyxl
    os.makedirs(ziel, exist_ok=True)
    dateien = []
    for i, L in enumerate(E["listen"], 1):
        wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Wartungsplan"
        ws.append(E["kopf"])
        for z in L["zeilen"]: ws.append(z)
        pfad = os.path.join(ziel, "%02d Wartungsplan Test.xlsx" % i); wb.save(pfad); dateien.append(pfad)
    gb = os.path.join(ziel, "00 Grundbestand Servicebuch-Export.json")
    with open(gb, "w", encoding="utf-8") as f:
        json.dump({"app": "BMA Servicebuch", "version": "1.6.0", "erstellt": datetime.date.today().isoformat(), "daten": E["grundbestand"]}, f, ensure_ascii=False)
    n = {a: len([x for x in E["grundbestand"] if x["art"] == a]) for a in ("kunde", "objekt", "anlage", "pruefung", "mangel")}
    vertr = ", ".join(next(x for x in E["grundbestand"] if x["art"] == "einstellung")["d"]["vertrag"])
    T = ["LIES MICH – Testlisten für den Kundenimport (Version 1.6.0)", "=" * 64, "",
         "Zweck", "-----",
         "Zwölf aufeinanderfolgende Wartungslisten im Schema der Servex-Kundenliste „Wartungsplan_test.xlsx“ (Blatt „Wartungsplan“, 18 Spalten, Kopfzeile:",
         "  " + " | ".join(E["kopf"]) + ").",
         "Die achte Spalte „Typ“ ist der Anlagentyp, die letzte Spalte „Typ“ der Typ der Zentrale.",
         "Alle Daten sind erfunden (Generator tests/import_generator.mjs, Seed %d); es sind keine Kundendaten enthalten." % E["seed"],
         "Die Listen bilden einen Zeitverlauf: neue Kunden und Anlagen, Kündigungen, Wiederauftauchen, Umzüge, Techniker- und Vertragswechsel, Schreibfehler und Lücken.",
         "Jede dritte Liste (03, 06, 09, 12) ist eine Teilliste, alle anderen sind vollständig.", "",
         "So wird getestet (empfohlen)", "----------------------------",
         "1. Frische Test-Installation (nicht die Echtinstallation!). Unter Einstellungen › Benutzer diese Techniker anlegen (Rolle „Techniker“, beliebiges Passwort, mindestens 8 Zeichen; die Namen müssen genau so lauten):",
         "   " + "; ".join("%s (%s)" % (u["name"], u["kuerzel"]) for u in E["benutzer"]) + ".",
         "2. Einstellungen › Datenübernahme › „Export eines anderen BMA-Servicebuch-Servers“: „00 Grundbestand Servicebuch-Export.json“ einlesen und „Jetzt übernehmen“.",
         "   Mit übernommen wird die Auswahlliste „Vertrag“ (%s) – sie muss so lauten, sonst würde jeder „Basisvertrag“ als Änderung zu „Basis“ erscheinen." % vertr,
         "   Das ist der Bestand vor dem ersten Import (%d Kunden, %d Objekte, %d Anlagen, %d Prüfungen, %d Mängel – alles erfunden)." % (n["kunde"], n["objekt"], n["anlage"], n["pruefung"], n["mangel"]),
         "3. Kundenimport: die Listen der Reihe nach 01 → 12 einlesen. Je Liste:",
         "   - Bei den Listen 01, 02, 04, 05, 07, 08, 10, 11 den Schalter „Diese Liste ist vollständig“ anhaken; bei 03, 06, 09, 12 (Teillisten) nicht.",
         "   - Rückfragen zur doppelten Anlagennummer: Bei „zusätzliche Anlage …“ (Standard bei neuen Anlagen) umstellen auf „später klären“; Rückfragen mit „ohne Anlagennummer zuordnen“ so lassen.",
         "     Der Standard „zusätzlich“ würde andere Zahlen ergeben als unten angegeben.",
         "   - Klärungsfälle nicht entscheiden (bleiben offen), Kündigungsvorschläge NICHT ankreuzen, Kündigungen laut Datei (Häkchen „Kündigung laut Datei“ in der Zeile) NICHT anhaken.",
         "   - Vorschau mit den Zahlen unten vergleichen, dann „Importieren“.",
         "4. Nach Liste 12: unter Vorgänge › Klärungsliste sind die offenen Fälle zu sehen; sie dürfen beliebig entschieden werden (Zusammenführen, Später …).",
         "Andere Reihenfolge, andere Entscheidungen oder eine Echtinstallation führen zu anderen Zahlen – die Erwartung gilt nur für genau diesen Ablauf.",
         "Ohne den Grundbestand (leere Installation, Liste 01 zuerst) ist alles aus Liste 01 „neu“; die Zahlen unten gelten dann nicht.", "",
         "Erwartete Zahlen (aus dem Referenzlauf der Entwicklung – Ablauf wie oben beschrieben)", "--------------------------------------------------------------------------",
         "Spalten: Zeilen | neue Kunden | neue Objekte | neue Anlagen | geänderte Anlagen | Reaktivierungen | neue Klärungsfälle | Rückfragen | Kündigungsvorschläge zum Ankreuzen | Kündigungen laut Datei | Fehlerzeilen", ""]
    for i, L in enumerate(E["listen"], 1):
        w = L["erwartet"]
        T += ["Liste %02d – %s" % (i, "vollständig" if L["vollstaendig"] else "Teilliste (nicht vollständig)"),
              "  Datei: %02d Wartungsplan Test.xlsx" % i,
              "  Erwartung: %d Zeilen | %d neue Kunden | %d neue Objekte | %d neue Anlagen | %d geänderte Anlagen | %d Reaktivierungen | %d neue Klärungsfälle | %d Rückfragen | %d Kündigungsvorschläge zum Ankreuzen; zusätzlich %d Kündigungen laut Datei zum Bestätigen (Vertrag „Kein Wartungsvertrag“, nicht angehakt) | %d Fehlerzeilen"
              % (w["zeilen"], w["kundenNeu"], w["objekteNeu"], w["anlagenNeu"], w["anlagenGeaendert"], w["reaktivierungen"], w["klaerungenNeu"], w["rueckfragen"], w["kuendigungVorgeschlagen"], w["kuendigungLautDatei"], w["fehlerzeilen"]),
              "  Kündigungsvorschläge erscheinen nur bei angehaktem „vollständig“ – sie bleiben unangekreuzt." if L["vollstaendig"] else "  Teilliste: keine Kündigungsliste (Anlagen, die nicht in der Liste stehen, bleiben unverändert).",
              "  Enthaltene Abweichungen (Anzahl Zeilen/Fälle):"]
        T += ["    - %s: %d" % (ABW.get(k, k), v) for k, v in sorted(L["abweichungen"].items(), key=lambda kv: (-kv[1], kv[0]))]
        T.append("")
    b = E["endbestand"]; aktiv = lambda x: not x.get("zusammengefuehrt")
    ak = [x for x in b["anlage"] if aktiv(x)]
    ohne = [x for x in ak if x.get("vertrag") == "Kein Wartungsvertrag"]
    wieder = [x for x in ak if x.get("gekuendigt") and x.get("vertrag") != "Kein Wartungsvertrag"]
    T += ["Erwarteter Endbestand nach Liste 12 (aus dem Referenzlauf der Entwicklung)", "-----------------------------------------------------------------------",
          "  %d Kunden (aktiv), %d Objekte, %d Anlagen, %d offene Klärungsfälle." % (len([x for x in b["kunde"] if aktiv(x)]), len([x for x in b["objekt"] if aktiv(x)]), len(ak), len([x for x in b["klaerung"] if x.get("status") != "erledigt"])),
          "  Anlagen mit Kündigungsvermerk: %d. Davon stehen aktuell auf „Kein Wartungsvertrag“: %d; %d sind mit Kündigungsvermerk wieder unter Vertrag (Reaktivierung, der Vermerk bleibt erhalten)." % (len(ohne) + len(wieder), len(ohne), len(wieder)), ""]
    T += ["Begriffe", "--------",
          "- Klärungsfall: Zeile, bei der das Programm nicht sicher ist, zu welchem vorhandenen Kunden bzw. welcher Anlage sie gehört. Es legt nichts Neues an und führt nichts zusammen; der Fall steht in der Klärungsliste, bis ihn jemand entscheidet.",
          "- Rückfrage: Frage bei doppelter Anlagennummer (zusätzliche Anlage, später klären, ohne Anlagennummer zuordnen).",
          "- Reaktivierung: eine zuvor gekündigte Anlage steht wieder mit Vertrag in der Liste und wird wieder unter Vertrag geführt.",
          "- Fehlerzeile: Zeile mit einem Fehler (z. B. ohne Kundenname, unplausible Zahl); wird nicht übernommen und in der Vorschau gemeldet – das ist gewollt.",
          "- Vollständige Liste / Teilliste: Eine vollständige Liste enthält alle Anlagen mit Vertrag; nur dann dürfen fehlende Anlagen zur Kündigung vorgeschlagen werden (Schalter „Diese Liste ist vollständig“). Eine Teilliste enthält nur einen Teil der Kunden; fehlende Anlagen bleiben unverändert.",
          "- Kündigungsvorschlag: Anlage mit Vertrag, die in einer vollständigen Liste fehlt. Sie wird nur gekündigt, wenn man sie ausdrücklich ankreuzt; in diesem Test wird nichts angekreuzt.",
          "- Kündigungsvermerk: Bei jeder Kündigung (angekreuzter Vorschlag oder bestätigte Kündigung laut Datei) merkt sich das Programm an der Anlage Datum, Datei, wer gekündigt hat und den Stand davor (Vertrag, Wartungsfelder, Intervall, Startmonat). Der Vermerk bleibt auch nach einer Reaktivierung erhalten; mit ihm lässt sich der frühere Vertrag wiederherstellen.",
          "- Kündigung laut Datei: In der Liste steht bei der Anlage der Vertrag „Kein Wartungsvertrag“. Sie wird vorgeschlagen, ist aber nicht angehakt; gekündigt wird erst, wenn man das Häkchen in der Zeile setzt (in diesem Test nicht).", "",
          "Nur für Entwickler", "-----------------",
          "- Erzeugen der Dateien: python3 tests/testlisten_erzeugen.py [--seed N]   (Seed %d; Datenexport: %s)" % (E["seed"], E["befehl"].replace("<datei>", "export.json")),
          "- Referenzlauf: node tests/import_simulation.mjs --seed %d --politik spaeter" % E["seed"],
          "- Automatischer Browsertest (führt diesen Ablauf aus und vergleicht Zahlen und Endbestand mit dem Referenzlauf): python3 tests/mit_server.py tests/browser_import.py testlisten", ""]
    with open(os.path.join(ziel, "LIES MICH.txt"), "w", encoding="utf-8", newline="\r\n") as f: f.write("\n".join(T))
    return dateien + [gb, os.path.join(ziel, "LIES MICH.txt")]


if __name__ == "__main__":
    a = sys.argv[1:]
    def wert(n, d=None): return a[a.index(n) + 1] if n in a else d
    seed = int(wert("--seed", 1)); ziel = wert("--ziel", os.path.join(BASIS, "tests", "ergebnisse", "testlisten"))
    E = lade(seed, wert("--json"))
    for p in schreibe(E, ziel): print("%8d  %s" % (os.path.getsize(p), p))
