"""Abgleich App ↔ Laptop ohne Server (Partner, 21.12.2026) – Server, Laptop (geraet.py) und App (geraet.py), beide an Tom gekoppelt.
Der Funkweg ist ersetzt: Die Bluetooth-Brücke des Laptops lauscht auf einem TCP-Port (SB_PARTNER_BRUECKE_TEST), die App erreicht ihn über
SB_PARTNER_TEST statt BtTunnel. Entwurf docs/superpowers/specs/2026-12-21-abgleich-app-laptop-design.md, Plan …/plans/2026-12-21-abgleich-app-laptop.md.
Aufruf: python3 tests/partner_test.py   (nur ein Teil: python3 tests/partner_test.py verbinden austausch weitergabe dateien)"""
import json, os, sqlite3, subprocess, sys, time
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from sicherheit_test import Umgebung, req, PW, frei, warte  # noqa: E402

TEILE = sys.argv[1:] or ["verbinden", "austausch", "weitergabe", "dateien"]
ok, fehler = [0], []


def pruefe(b, text, zeig=None):
    if b:
        ok[0] += 1; print("  ok  " + text, flush=True)
    else:
        fehler.append(text); print("  FEHLER " + text, "" if zeig is None else repr(zeig)[:600], flush=True)


class PU(Umgebung):
    """Umgebung mit Partner-Brücke am Laptop und Partner-Weg der App."""
    def start_partner(self, name, env):
        if name not in self.ger:
            self.ger[name] = {"port": frei(), "daten": os.path.join(self.tmp, "g_" + name)}
        g = self.ger[name]
        e = dict(os.environ, SB_ZEIT_OFFSET="0", **env)
        self.procs[name] = subprocess.Popen([sys.executable, "zeit_hilfe.py", "geraet.py", "--port", str(g["port"]), "--daten", g["daten"], "--takt", "0.5"],
                                            cwd=self.tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=e)
        self._warte(self.url(name))


def g(U, name, pfad, daten=None, tok=None, methode=None):
    return req(U.url(name), pfad, daten, tok, methode)


def status(U, name, tok):
    return g(U, name, "/api/geraet/status", None, tok)[1]


def meta(U, name, k):
    return U.meta(name, k)


def zeilen(U, name, sql, *a):
    c = U.db(name)
    try:
        return c.execute(sql, a).fetchall()
    finally:
        c.close()


def daten(U, name, tok, rid):
    s, x = g(U, name, "/api/daten/" + rid, None, tok)
    return x if s == 200 else {}


def aendern(U, name, tok, rid, art, felder, weg=False):
    v = daten(U, name, tok, rid).get("v", 0)
    s, x = g(U, name, "/api/sync", {"aenderungen": [{"id": rid, "art": art, "basis": v, "felder": felder, "weg": weg}]}, tok)
    assert s == 200 and not x.get("fehler"), (s, x)
    return x


def jetzt(U, name, tok):
    s, x = g(U, name, "/api/geraet/jetzt", {}, tok)
    assert s == 200, (s, x)
    return x


BP = frei()
U = PU()
try:
    U.start_host(); U.einrichten(nutzer=("tom", "paula"))
    U.start_partner("laptop", {"SB_PARTNER_BRUECKE_TEST": str(BP), "SB_PARTNER_TEST_QUITTUNG_WEG": os.path.join(U.tmp, "quittung_weg")})
    U.start_partner("app", {"SB_PARTNER_TEST": "http://127.0.0.1:%d" % BP})
    TL, TA = U.koppeln("laptop", "tom"), U.koppeln("app", "tom")
    jetzt(U, "laptop", TL); jetzt(U, "app", TA)
    BT = {"adresse": "00:11:22:33:44:55", "name": "Laptop Tom"}

    # ------------------------------------------------------------------ Task 2: verbinden
    if "verbinden" in TEILE:
        s, x = g(U, "laptop", "/api/geraet/partner/code", {}, TL)
        pruefe(s == 200 and len(x.get("code", "")) == 8, "laptop_code: Laptop erzeugt 8-stelligen Code", (s, x))
        code = x.get("code", "")
        s, x = g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": code}, TA)
        pruefe(s == 200, "app_verbinden: App verbindet mit dem Code", (s, x))
        st = status(U, "app", TA)
        pruefe(st.get("partner", {}).get("verbunden") is True and st["partner"].get("name"), "App-Status nennt den Laptop", st.get("partner"))
        st = status(U, "laptop", TL)
        pruefe(st.get("partner", {}).get("verbunden") is True, "Laptop-Status nennt die App", st.get("partner"))
        s, x = g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": code}, TA)
        pruefe(s == 409 and "Code" in x.get("fehler", ""), "code_einmalig: zweite Verwendung abgelehnt", (s, x))
        s, x = g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": "ABCDEFGH"}, TA)
        pruefe(s == 409, "falscher Code abgelehnt", (s, x))
        # anderes Konto: App2 an Paula
        U.start_partner("app2", {"SB_PARTNER_TEST": "http://127.0.0.1:%d" % BP})
        TP = U.koppeln("app2", "paula")
        c2 = g(U, "laptop", "/api/geraet/partner/code", {}, TL)[1]["code"]
        s, x = g(U, "app2", "/api/geraet/partner/koppeln", {"bt": BT, "code": c2}, TP)
        pruefe(s == 409 and "verschiedenen Konten" in x.get("fehler", ""), "anderes_konto_abgelehnt", (s, x))
        pruefe(status(U, "laptop", TL)["partner"].get("verbunden") is True, "Laptop bleibt mit der ersten App verbunden")
        U.stopp("app2", True)
        # Partner-Kennwort gilt nur über die Brücke
        tok = zeilen(U, "app", "SELECT v FROM meta WHERE k='partner_token'")
        pruefe(tok and tok[0][0], "App hat ein Partner-Kennwort gespeichert")
        s, x = req(U.url("laptop"), "/api/partner/aenderungen", None, "x" * 30, art="Partner")
        pruefe(s == 403, "kennwort_nur_ueber_bruecke: direkter Aufruf am Laptop-Port abgelehnt", (s, x))
        s, x = req("http://127.0.0.1:%d" % BP, "/api/kunde", None, TL)
        pruefe(s == 403, "über die Brücke nur Status und Partner-Schnittstellen", (s, x))
        s, x = req("http://127.0.0.1:%d" % BP, "/index.html", None)
        pruefe(s == 403, "über die Brücke keine Oberfläche", (s,))
        s, x = req("http://127.0.0.1:%d" % BP, "/api/partner/aenderungen", None, "falsch", art="Partner")
        pruefe(s == 401, "falsches Partner-Kennwort über die Brücke abgelehnt", (s, x))

    # ------------------------------------------------------------------ Task 3: Änderungen in beide Richtungen
    if "austausch" in TEILE:
        if "verbinden" not in TEILE:
            c = g(U, "laptop", "/api/geraet/partner/code", {}, TL)[1]["code"]
            assert g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": c}, TA)[0] == 200
        U.stopp("host")          # ab hier ohne Server
        # app_aenderung_kommt_am_laptop_an
        aendern(U, "app", TA, "k1", "kunde", {"name": "Neu App"})
        pruefe(zeilen(U, "app", "SELECT COUNT(*) FROM g_partner_aus")[0][0] == 1, "Änderung der App steht im Partner-Tagebuch")
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler", "") == "" and st["partner"].get("zuletzt"), "Partnerabgleich ohne Fehler", st.get("partner"))
        x = daten(U, "laptop", TL, "k1")
        pruefe(x.get("d", {}).get("name") == "Neu App", "app_aenderung_kommt_am_laptop_an", x)
        von = zeilen(U, "laptop", "SELECT von FROM g_daten WHERE id='k1'")[0][0]
        pruefe(von.startswith("Partner:"), "Herkunft „Partner: …“ am Laptop", von)
        # Ein Eintrag darf nur über die Weitergabe kommen (uid der App, in partner_empfangen) – nicht als eigenes Echo aus merken()
        pruefe(not zeilen(U, "laptop", "SELECT 1 FROM g_hub_aus WHERE id='k1' AND (uid IS NULL OR uid NOT IN (SELECT uid FROM partner_empfangen))"),
               "kein eigener Server-Eintrag am Laptop für die übernommene Änderung", zeilen(U, "laptop", "SELECT uid FROM g_hub_aus WHERE id='k1'"))
        pruefe(not zeilen(U, "laptop", "SELECT 1 FROM g_partner_aus WHERE id='k1'"), "kein Echo ins Tagebuch des Laptops")
        pruefe(zeilen(U, "app", "SELECT COUNT(*) FROM g_partner_aus")[0][0] == 0, "App-Tagebuch nach Quittung leer")
        # laptop_aenderung_kommt_in_der_app_an
        aendern(U, "laptop", TL, "k1", "kunde", {"ort": "Laptopstadt"})
        jetzt(U, "app", TA)
        pruefe(daten(U, "app", TA, "k1").get("d", {}).get("ort") == "Laptopstadt", "laptop_aenderung_kommt_in_der_app_an")
        pruefe(zeilen(U, "laptop", "SELECT COUNT(*) FROM g_partner_aus")[0][0] == 0, "Laptop-Tagebuch nach Quittung leer")
        pruefe(not zeilen(U, "app", "SELECT 1 FROM g_partner_aus"), "kein Echo ins Tagebuch der App")
        # gleichzeitig_spaeter_gewinnt
        aendern(U, "laptop", TL, "k1", "kunde", {"name": "Name Laptop"})
        time.sleep(1.1)
        aendern(U, "app", TA, "k1", "kunde", {"name": "Name App"})
        jetzt(U, "app", TA)
        pruefe(daten(U, "laptop", TL, "k1")["d"]["name"] == "Name App" and daten(U, "app", TA, "k1")["d"]["name"] == "Name App", "gleichzeitig_spaeter_gewinnt: beide haben den späteren Wert")
        kl = req(U.url("laptop"), "/api/konflikte?marken=1", None, TL)[1].get("liste", [])
        pruefe(any(z["feld"] == "name" and json.loads(z["verworfen"]) == "Name Laptop" and z["von"].startswith("Partner:") for z in kl), "Konflikt am Laptop mit dem verworfenen Laptop-Wert", kl)
        ka = req(U.url("app"), "/api/konflikte?marken=1", None, TA)[1].get("liste", [])
        pruefe(not ka, "in der App kein Konflikt", ka)
        # loeschen_laeuft_rueber
        aendern(U, "app", TA, "n1", "notiz", {}, weg=True)
        jetzt(U, "app", TA)
        pruefe(daten(U, "laptop", TL, "n1").get("weg") is True or zeilen(U, "laptop", "SELECT weg FROM g_daten WHERE id='n1'")[0][0] == 1, "loeschen_laeuft_rueber")
        # erneut_gesendet_wird_uebersprungen
        e = {"uid": "testuid12345", "id": "k1", "art": "kunde", "felder": {"tel": "0123"}, "weg": False, "zeit": "2026-12-21T09:00:00"}
        brk = "http://127.0.0.1:%d" % BP
        v1 = zeilen(U, "laptop", "SELECT v FROM g_daten WHERE id='k1'")[0][0]
        # über die App-Schnittstelle des Tests: Kennwort im Klartext liegt nur verschlüsselt vor → Laptop-Kennwort neu setzen
        c = U.db("laptop"); c.execute("UPDATE partner SET th=?", (__import__("hashlib").sha256(b"testkennwort").hexdigest(),)); c.commit(); c.close()
        s1, x1 = req(brk, "/api/partner/aenderungen", {"liste": [e]}, "testkennwort", art="Partner")
        v2 = zeilen(U, "laptop", "SELECT v FROM g_daten WHERE id='k1'")[0][0]
        s2, x2 = req(brk, "/api/partner/aenderungen", {"liste": [e]}, "testkennwort", art="Partner")
        v3 = zeilen(U, "laptop", "SELECT v FROM g_daten WHERE id='k1'")[0][0]
        pruefe(s1 == 200 and s2 == 200 and x2.get("quittiert") == ["testuid12345"] and v2 > v1 and v3 == v2, "erneut_gesendet_wird_uebersprungen", (s1, x1, s2, x2, v1, v2, v3))
        c = U.db("laptop"); c.execute("DELETE FROM partner"); c.commit(); c.close()     # Testkennwort entfernen, neu verbinden
        c2 = g(U, "laptop", "/api/geraet/partner/code", {}, TL)[1]["code"]
        pruefe(g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": c2}, TA)[0] == 200, "neu verbunden")
        # laptop_verschlossen: alle Sitzungen am Laptop beenden → Schlüssel weg
        req(U.url("laptop"), "/api/abmelden", {}, TL)
        aendern(U, "app", TA, "k1", "kunde", {"plz": "12345"})
        st = jetzt(U, "app", TA)
        pruefe("niemand angemeldet" in st["partner"].get("fehler", ""), "laptop_verschlossen: App zeigt den Grund", st.get("partner"))
        pruefe(zeilen(U, "app", "SELECT COUNT(*) FROM g_partner_aus")[0][0] == 1, "Tagebuch der App bleibt vollständig")
        s, x = g(U, "app", "/api/geraet/bereinigen", {"umfang": ""}, TA)
        pruefe(s == 409, "Bereinigen warnt vor Änderungen, die der Laptop noch nicht hat", (s, x))
        TL = U.anmelden("laptop", "tom")
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler") == "" and daten(U, "laptop", TL, "k1")["d"].get("plz") == "12345", "nach dem Anmelden am Laptop kommt die Änderung an", st.get("partner"))
        U.start_host()

    # ------------------------------------------------------------------ Task 4: Weitergabe an den Server
    if "weitergabe" in TEILE:
        if not status(U, "app", TA)["partner"].get("verbunden"):
            c = g(U, "laptop", "/api/geraet/partner/code", {}, TL)[1]["code"]
            assert g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": c}, TA)[0] == 200
        jetzt(U, "laptop", TL); jetzt(U, "app", TA)
        TOT = "http://127.0.0.1:%d" % frei()                      # dorthin führt kein Weg: dieses Gerät erreicht den Server nicht
        ADR = U.meta("app", "hub_adresse")
        host_kf = lambda: len(req(U.host, "/api/konflikte", None, U.A)[1]["liste"])
        host_d = lambda rid: U.hol(U.host, U.A, rid)
        kf0 = host_kf()
        # laptop_gibt_app_aenderung_an_server
        U.setmeta("app", "hub_adresse", TOT)
        aendern(U, "app", TA, "k1", "kunde", {"tel": "111"})
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler") == "", "Partnerabgleich ohne Server ohne Fehler", st.get("partner"))
        pruefe(not zeilen(U, "app", "SELECT 1 FROM g_hub_aus"), "App hat ihre Server-Einträge an den Laptop abgegeben")
        pruefe(zeilen(U, "laptop", "SELECT COUNT(*) FROM g_hub_aus WHERE id='k1'")[0][0] >= 1, "Laptop hält den Eintrag der App für den Server")
        jetzt(U, "laptop", TL)
        x = host_d("k1")
        pruefe(x["d"].get("tel") == "111", "laptop_gibt_app_aenderung_an_server", x.get("d"))
        v1 = x["v"]
        U.setmeta("app", "hub_adresse", ADR)
        jetzt(U, "app", TA); jetzt(U, "app", TA)
        pruefe(host_d("k1")["v"] == v1 and host_kf() == kf0, "danach mit Server: nichts doppelt, kein Konflikt", (host_d("k1")["v"], v1, host_kf(), kf0))
        # app_gibt_laptop_aenderung_an_server
        LADR = U.meta("laptop", "hub_adresse")
        U.setmeta("laptop", "hub_adresse", TOT)
        aendern(U, "laptop", TL, "k1", "kunde", {"ort": "L-Ort"})
        jetzt(U, "laptop", TL)
        st = jetzt(U, "app", TA)
        pruefe(host_d("k1")["d"].get("ort") == "L-Ort", "app_gibt_laptop_aenderung_an_server", (host_d("k1")["d"], st.get("partner")))
        pruefe(not zeilen(U, "laptop", "SELECT 1 FROM g_hub_aus"), "Laptop-Einträge für den Server sind abgegeben")
        # gleichzeitig: beide ändern dasselbe Feld, die App gewinnt; am Server landet der App-Wert
        aendern(U, "laptop", TL, "k1", "kunde", {"name": "Gleich Laptop"})
        time.sleep(1.1)
        aendern(U, "app", TA, "k1", "kunde", {"name": "Gleich App"})
        jetzt(U, "app", TA)
        pruefe(host_d("k1")["d"].get("name") == "Gleich App", "Server bekommt den Gewinner, nicht den verworfenen Laptop-Wert", host_d("k1")["d"].get("name"))
        # weitergabe_ohne_doppel_bei_verlorener_quittung
        flag = os.path.join(U.tmp, "quittung_weg")
        aendern(U, "laptop", TL, "k1", "kunde", {"fax": "F1"})
        jetzt(U, "laptop", TL)
        open(flag, "w").close()
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler"), "verlorene Quittung meldet einen Fehler", st.get("partner"))
        pruefe(zeilen(U, "laptop", "SELECT COUNT(*) FROM g_hub_aus WHERE id='k1'")[0][0] >= 1, "Laptop hält den Eintrag noch (ohne Quittung)")
        U.setmeta("laptop", "hub_adresse", LADR)
        jetzt(U, "laptop", TL)          # Laptop gibt selbst an den Server
        v2 = host_d("k1")["v"]
        pruefe(host_d("k1")["d"].get("fax") == "F1", "Server hat das Fax", host_d("k1")["d"])
        jetzt(U, "app", TA); jetzt(U, "app", TA)
        pruefe(host_d("k1")["v"] == v2 and host_kf() == kf0, "weitergabe_ohne_doppel_bei_verlorener_quittung", (host_d("k1")["v"], v2, host_kf(), kf0))
        pruefe(not zeilen(U, "app", "SELECT 1 FROM g_hub_aus") and not zeilen(U, "laptop", "SELECT 1 FROM g_hub_aus"), "beide ohne offene Server-Einträge")
        # Kennzeichen bleiben beim Weitergeben erhalten (wiederherstellen)
        aendern(U, "app", TA, "n3", "notiz", {"anlage": "a1", "text": "Notiz 3"}); jetzt(U, "app", TA)
        aendern(U, "app", TA, "n3", "notiz", {}, weg=True); jetzt(U, "app", TA)
        pruefe(host_d("n3").get("weg") is True, "Notiz am Server gelöscht", host_d("n3"))
        U.setmeta("app", "hub_adresse", TOT)
        v = daten(U, "app", TA, "n3").get("v", 0)
        s, x = g(U, "app", "/api/sync", {"aenderungen": [{"id": "n3", "art": "notiz", "basis": v, "felder": {"text": "Notiz 3 zurück"}, "wiederherstellen": True}]}, TA)
        pruefe(s == 200 and not x.get("fehler"), "Notiz in der App wiederhergestellt", (s, x))
        jetzt(U, "app", TA)
        ex = zeilen(U, "laptop", "SELECT extra FROM g_hub_aus WHERE id='n3'")
        pruefe(ex and "wiederherstellen" in (ex[-1][0] or ""), "Kennzeichen „wiederherstellen“ wandert mit", ex)
        jetzt(U, "laptop", TL)
        pruefe(host_d("n3").get("weg") is False and host_d("n3")["d"].get("text") == "Notiz 3 zurück", "Server stellt die Notiz wieder her", host_d("n3"))
        U.setmeta("app", "hub_adresse", ADR)

    # ------------------------------------------------------------------ Task 5: Dateien
    if "dateien" in TEILE:
        if not status(U, "app", TA)["partner"].get("verbunden"):
            c = g(U, "laptop", "/api/geraet/partner/code", {}, TL)[1]["code"]
            assert g(U, "app", "/api/geraet/partner/koppeln", {"bt": BT, "code": c}, TA)[0] == 200
        TOT = "http://127.0.0.1:%d" % frei()
        ADR, LADR = U.meta("app", "hub_adresse"), U.meta("laptop", "hub_adresse")
        hostdateien = lambda: req(U.host, "/api/dateien?anlage=a1", None, U.A)[1].get("liste", [])
        def hoch(name, gr, inhalt=None, fid=None, wer="app", tok=None):
            q = "anlage=a1&name=%s&kat=Foto" % name + ("&id=" + fid if fid else "")
            s, x = req(U.url(wer), "/api/dateien?" + q, None, tok, roh=inhalt or os.urandom(gr))
            assert s == 200, (s, x)
            return x["id"]
        # foto_app_zum_laptop
        U.setmeta("app", "hub_adresse", TOT)
        inhalt = os.urandom(50 * 1024)
        fid = hoch("foto.jpg", 0, inhalt, "fpart1", "app", TA)
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler") == "", "Dateiabgleich ohne Fehler", st.get("partner"))
        s, x = req(U.url("laptop"), "/api/dateien/fpart1?download=1", None, TL)
        pruefe(s == 200 and x == inhalt, "foto_app_zum_laptop: Laptop hat die Datei", (s, len(x) if isinstance(x, bytes) else x))
        jetzt(U, "laptop", TL)
        pruefe([f["id"] for f in hostdateien()].count("fpart1") == 1, "Laptop lädt die Datei der App auf den Server", [f["id"] for f in hostdateien()])
        U.setmeta("app", "hub_adresse", ADR)
        jetzt(U, "app", TA); jetzt(U, "laptop", TL)
        pruefe([f["id"] for f in hostdateien()].count("fpart1") == 1, "danach nichts doppelt am Server")
        pruefe(os.path.exists(os.path.join(U.ger["app"]["daten"], "dateien")) and zeilen(U, "app", "SELECT fp FROM hub_datei WHERE id='fpart1'")[0][0] not in ("partner",),
               "App kennt danach den Stand des Servers", zeilen(U, "app", "SELECT fp FROM hub_datei WHERE id='fpart1'"))
        # foto_laptop_zur_app (Laptop ohne Server, App mit Server: die App lädt hoch)
        U.setmeta("laptop", "hub_adresse", TOT)
        inhalt2 = os.urandom(40 * 1024)
        hoch("foto2.jpg", 0, inhalt2, "fpart2", "laptop", TL)
        jetzt(U, "laptop", TL)
        jetzt(U, "app", TA)
        s, x = req(U.url("app"), "/api/dateien/fpart2?download=1", None, TA)
        pruefe(s == 200 and x == inhalt2, "foto_laptop_zur_app", s)
        jetzt(U, "app", TA)
        pruefe([f["id"] for f in hostdateien()].count("fpart2") == 1, "App lädt die Datei des Laptops auf den Server", [f["id"] for f in hostdateien()])
        U.setmeta("laptop", "hub_adresse", LADR)
        jetzt(U, "laptop", TL)
        pruefe([f["id"] for f in hostdateien()].count("fpart2") == 1, "nichts doppelt")
        # grosse_datei_wartet
        U.setmeta("app", "hub_adresse", TOT)
        hoch("gross.jpg", 3 * 1024 * 1024, None, "fpart3", "app", TA)
        st = jetzt(U, "app", TA)
        pruefe(st["partner"].get("fehler") == "" and not zeilen(U, "laptop", "SELECT 1 FROM g_dateien WHERE id='fpart3'"), "grosse_datei_wartet", st.get("partner"))
        # Anhang einem Schritt zuordnen (30.12.2026): läuft in beide Richtungen
        req(U.url("app"), "/api/dateien?anlage=a1&id=fpart5&name=mg.csv&kat=Meldegruppenverzeichnis&bezug=auftrag:au1", None, TA, roh=b"MG;Text"); jetzt(U, "app", TA)
        liste5 = lambda wer, tok: [f["id"] for f in req(U.url(wer), "/api/dateien?bezuege=vorgang:e1", None, tok)[1]["liste"]]
        s1 = req(U.url("app"), "/api/dateien/fpart5", {"bezug": "vorgang:e1"}, TA, methode="PUT")[0]; jetzt(U, "app", TA)
        pruefe(s1 == 200 and liste5("laptop", TL) == ["fpart5"], "Anhang in der App zugeordnet → am Laptop", (s1, liste5("laptop", TL)))
        s1 = req(U.url("laptop"), "/api/dateien/fpart5", {"bezug": "auftrag:au1"}, TL, methode="PUT")[0]; jetzt(U, "app", TA)
        pruefe(s1 == 200 and liste5("app", TA) == [], "Anhang am Laptop zugeordnet → in der App", (s1, liste5("app", TA)))
        # Löschen läuft rüber
        s, x = req(U.url("app"), "/api/dateien/fpart1", None, TA, methode="DELETE")
        jetzt(U, "app", TA)
        pruefe(zeilen(U, "laptop", "SELECT weg FROM g_dateien WHERE id='fpart1'")[0][0] == 1, "Löschen einer Datei läuft zum Laptop")
        U.setmeta("app", "hub_adresse", ADR)
        jetzt(U, "app", TA)

    # ------------------------------------------------------------------ Leeren (zuletzt): Partner-Kopplung und Tagebuch weg
    if "verbinden" in TEILE:
        s, x = g(U, "app", "/api/geraet/leeren", {"verwerfen": True}, TA)
        pruefe(s == 200, "App geleert", (s, x))
        pruefe(not zeilen(U, "app", "SELECT v FROM meta WHERE k LIKE 'partner_%' AND v<>''"), "leeren_entfernt_partner: keine Partner-Angaben mehr",
               zeilen(U, "app", "SELECT k,v FROM meta WHERE k LIKE 'partner_%'"))
        pruefe(not zeilen(U, "app", "SELECT 1 FROM g_partner_aus"), "Partner-Tagebuch leer")
except Exception as e:
    import traceback; traceback.print_exc()
    fehler.append("Abbruch: %r" % e)
finally:
    U.ende()
print("partner_test: %d ok, %d Fehler" % (ok[0], len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
