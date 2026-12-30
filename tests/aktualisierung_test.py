"""Updates: Unterschrift, Inhalt von update.json, Laden, erlaubte Adressen, Freigabe-Werkzeug (28.12.2026)
Aufruf: python tests/aktualisierung_test.py (braucht cryptography zum Unterschreiben der Testdaten; Schlüssel entstehen bei jedem Lauf neu)"""
import base64, hashlib, io, json, os, subprocess, sys, tempfile, urllib.error
BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(BASIS, "lib"), os.path.join(BASIS, "tools")]
import aktualisierung as U
import freigabe as FG
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def scheitert(f, t, art=U.UpdateFehler):
    try:
        x = f()
    except art as e:
        return pruefe(True, t + " → " + str(e)[:60])
    except Exception as e:
        return pruefe(False, t, e)
    pruefe(False, t, x)


roh_pub = lambda k: k.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)

print("Ed25519")
# Prüfwerte aus RFC 8032, 7.1 (TEST 1 bis 3)
for pub, msg, sig in (
        ("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "", "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"),
        ("3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "72", "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"),
        ("fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025", "af82", "6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a")):
    pruefe(U.ed25519_gueltig(bytes.fromhex(pub), bytes.fromhex(msg), bytes.fromhex(sig)), "RFC 8032, Nachricht „%s“" % msg)
gut = True
for i in range(25):
    k, d = Ed25519PrivateKey.generate(), os.urandom(i * 7)
    s = k.sign(d); p = roh_pub(k); kipp = bytearray(s); kipp[i * 2] ^= 1 << (i % 8)
    gut &= U.ed25519_gueltig(p, d, s) and not U.ed25519_gueltig(p, d + b"x", s) and not U.ed25519_gueltig(p, d, bytes(kipp))
    gut &= not U.ed25519_gueltig(p, d, s[:32] + (int.from_bytes(s[32:], "little") + U._L).to_bytes(32, "little"))
pruefe(gut, "25 zufällige Schlüssel: echt angenommen; Nachricht, Unterschrift und S+L abgelehnt")
eins = (1).to_bytes(32, "little")
pruefe(not U.ed25519_gueltig(eins, b"x", eins + bytes(32)), "Schlüssel kleiner Ordnung abgelehnt")
pruefe(not U.ed25519_gueltig(b"", b"", b"") and not U.ed25519_gueltig(b"\xff" * 32, b"", b"\xff" * 64), "leere und unmögliche Werte abgelehnt")

print("update.json")
K, RESERVE, FREMD = (Ed25519PrivateKey.generate() for _ in range(3))
INHALT = {a: ("Datei " + a).encode() * 5000 for a in U.DATEIEN}


def angaben(**x):
    d = {"version": "9.8.7", "datum": "2026-12-28", "neuerungen": ["Etwas Neues"],
         "dateien": {a: {"groesse": len(b), "sha256": hashlib.sha256(b).hexdigest()} for a, b in INHALT.items()}}
    d.update(x)
    return json.dumps(d).encode()


def paket(k=K, daten=None, zweck=U.ZWECK):
    daten = angaben() if daten is None else daten
    return U.packen(daten, k.sign(zweck + daten))


pruefe(len(U.SCHLUESSEL) == len(set(U.SCHLUESSEL)) == 2 and all(U._punkt(bytes.fromhex(k)) and not U._gleich(U._mal(8, U._punkt(bytes.fromhex(k))), (0, 1, 1, 0)) for k in U.SCHLUESSEL),
       "hinterlegt: zwei verschiedene, gültige öffentliche Schlüssel")
scheitert(lambda: U.lesen(paket()), "mit den hinterlegten Schlüsseln gilt keine fremde Unterschrift")
U.SCHLUESSEL = []
scheitert(lambda: U.lesen(paket()), "ohne hinterlegten Schlüssel gilt nichts")
U.SCHLUESSEL = [roh_pub(K).hex(), roh_pub(RESERVE).hex()]
I = U.lesen(paket())
pruefe(I["version"] == "9.8.7" and I["dateien"]["msi"]["groesse"] == len(INHALT["msi"]), "gültige Angaben gelesen")
pruefe(U.lesen(paket(RESERVE))["version"] == "9.8.7", "Reserveschlüssel gilt auch")
scheitert(lambda: U.lesen(paket(FREMD)), "fremder Schlüssel")
scheitert(lambda: U.lesen(paket(zweck=b"")), "Unterschrift für einen anderen Zweck")
x = json.loads(paket()); x["daten"] = base64.b64encode(angaben(version="9.9.9")).decode()
scheitert(lambda: U.lesen(json.dumps(x)), "Inhalt nach der Unterschrift geändert")
for t, b in (("kein JSON", b"<html>"), ("Liste", b"[]"), ("leer", b""), ("tief geschachtelt", b"[" * 60000), ("ohne Unterschrift", json.dumps({"daten": x["daten"]}).encode())):
    scheitert(lambda: U.lesen(b), t)
D = json.loads(angaben())["dateien"]
for t, a in (("Version mit Pfad", {"version": "../1.0"}), ("Version mit Zeilenende", {"version": "9.8.7\n"}), ("Version als Zahl", {"version": 9}),
             ("fehlende Installationsart", {"dateien": {"zip": D["zip"]}}), ("zusätzliche Installationsart", {"dateien": dict(D, exe=D["zip"])}),
             ("Größe 0", {"dateien": dict(D, zip=dict(D["zip"], groesse=0))}), ("Größe als Wahrheitswert", {"dateien": dict(D, zip=dict(D["zip"], groesse=True))}),
             ("Prüfsumme zu kurz", {"dateien": dict(D, zip=dict(D["zip"], sha256="ab"))}), ("Neuerungen als Text", {"neuerungen": "x"}), ("Neuerung zu lang", {"neuerungen": ["x" * 301]})):
    scheitert(lambda: U.lesen(paket(daten=angaben(**a))), t)
pruefe(U.neuer("1.30.0", "1.9.9") and not U.neuer("1.29.0", "1.29.0") and not U.neuer("1.28.9", "1.29.0"), "Versionen als Zahlen verglichen")

print("Adressen")
for u, soll in (("https://github.com/x", True), ("https://release-assets.githubusercontent.com/x", True), ("http://github.com/x", False), ("https://github.com.example.org/x", False),
                ("https://example.org/github.com", False), ("https://xgithubusercontent.com/", False), ("https://github.com@example.org/x", False), ("https://github.com:8443/", False), ("file:///etc/passwd", False)):
    pruefe(U.adresse_erlaubt(u) == soll, "%s %s" % ("erlaubt:" if soll else "gesperrt:", u))
scheitert(lambda: U._Weiter().redirect_request(None, None, 302, "", {}, "https://example.org/x"), "Umleitung auf fremde Adresse")
scheitert(lambda: U.oeffnen("http://github.com/x"), "http")

print("Suchen und Laden")
netz, echt = {}, U.oeffnen


def falsch(url):
    if url not in netz:
        raise urllib.error.HTTPError(url, 404, "", {}, None)
    if isinstance(netz[url], Exception):
        raise netz[url]
    return io.BytesIO(netz[url])


U.oeffnen = falsch
scheitert(U.suchen, "noch nichts freigegeben", U.KeineFreigabe)
netz[U.QUELLE] = b"x" * (U.MAX_INFO + 1); scheitert(U.suchen, "zu große Angaben")
netz[U.QUELLE] = urllib.error.URLError("weg"); scheitert(U.suchen, "GitHub nicht erreichbar")
netz[U.QUELLE] = paket()
I = U.suchen()
with tempfile.TemporaryDirectory() as t:
    for a in U.DATEIEN:
        netz[U.datei_adresse(a, "9.8.7")] = INHALT[a]
    p = U.laden(I, "run", t, "1.29.0")
    pruefe(open(p, "rb").read() == INHALT["run"] and os.path.basename(p) == "BMA-Servicebuch-Server-9.8.7-linux-x86_64.run", "Datei geladen", p)
    pruefe(os.name == "nt" or os.stat(p).st_mode & 0o077 == 0, "nur für den Besitzer lesbar")
    os.remove(p)
    for was, b in (("veränderte Datei", b"y" + INHALT["run"][1:]), ("abgebrochene Datei", INHALT["run"][:-1]), ("zu lange Datei", INHALT["run"] + b"y")):
        netz[U.datei_adresse("run", "9.8.7")] = b
        scheitert(lambda: U.laden(I, "run", t, "1.29.0"), was); pruefe(os.listdir(t) == [], "… nichts bleibt liegen", os.listdir(t))
    netz[U.datei_adresse("run", "9.8.7")] = INHALT["run"]
    for v in ("9.8.7", "9.8.8", "10.0.0"):
        scheitert(lambda: U.laden(I, "run", t, v), "installiert ist " + v)
    if os.name != "nt":
        opfer = os.path.join(t, "opfer"); open(opfer, "w").write("bleibt")
        os.symlink(opfer, os.path.join(t, "BMA-Servicebuch-Server-9.8.7-linux-x86_64.run.teil"))
        U.laden(I, "run", t, "1.29.0"); pruefe(open(opfer).read() == "bleibt", "vorbereiteter Verweis wird nicht beschrieben")

print("Fortsetzen und Ursachen (30.12.2026)")
import errno, socket, ssl
GROSS = os.urandom(1000) * 700; name = "BMA-Servicebuch-9.8.7.apk"
IG = dict(I, dateien=dict(I["dateien"], apk={"groesse": len(GROSS), "sha256": hashlib.sha256(GROSS).hexdigest()}))
rufe, folge, U.warten = [], [], lambda s: None


class Strom(io.BytesIO):
    """Antwort von GitHub, die nach n Bytes abreißt"""
    def __init__(self, b, status=200, n=None, fehler=ConnectionResetError(104, "reset")):
        super().__init__(b); self.status, self.n, self.fehler = status, n, fehler

    def read(self, k=-1):
        if self.n is not None and self.tell() >= self.n:
            if self.fehler: raise self.fehler
            return b""
        return super().read(k if self.n is None else min(k, self.n - self.tell()))


def netzweg(url, ab=0):
    rufe.append(ab); x = folge.pop(0)
    if isinstance(x, Exception): raise x
    return x(ab)


teil = lambda n=None, **k: lambda ab: Strom(GROSS[ab:], 206 if ab else 200, n, **k)
U.oeffnen = netzweg
with tempfile.TemporaryDirectory() as t:
    laden = lambda **k: U.laden(IG, "apk", t, "1.29.0", weiter=True, **k)
    stand = []; folge[:] = [teil(200000), teil(100000, fehler=None), teil()]
    p = laden(melden=lambda *a: stand.append(a)); pruefe(open(p, "rb").read() == GROSS and rufe == [0, 200000, 300000], "Abriss: geht an der Stelle weiter", rufe)
    pruefe(stand[-1] == ("prueft", len(GROSS)) and ("laedt", 200000) in stand and any(a == "wartet" for a, _ in stand) and [n for _, n in stand] == sorted(n for _, n in stand), "Fortschritt gemeldet", stand[:4])
    os.remove(p); rufe.clear(); aus = urllib.error.URLError(socket.gaierror(7, "x")); folge[:] = [teil(200000)] + [aus] * 9
    scheitert(laden, "Internet weg", U.Unterbrochen); pruefe(os.path.getsize(os.path.join(t, name + ".teil")) == 200000 and len(rufe) < 8, "… Rest bleibt, begrenzte Versuche", rufe)
    rufe.clear(); folge[:] = [teil()]; p = laden(); pruefe(open(p, "rb").read() == GROSS and rufe == [200000], "nächster Aufruf setzt fort", rufe)
    os.remove(p); open(os.path.join(t, name + ".teil"), "wb").write(GROSS[:5000]); rufe.clear(); folge[:] = [lambda ab: Strom(GROSS)]
    p = laden(); pruefe(open(p, "rb").read() == GROSS, "GitHub schickt alles statt des Rests: von vorn")
    os.remove(p); open(os.path.join(t, name + ".teil"), "wb").write(b"x" * 5000); folge[:] = [teil()]
    scheitert(laden, "falscher Rest", U.UpdateFehler); pruefe(os.listdir(t) == [], "… alles gelöscht", os.listdir(t))
    open(os.path.join(t, name + ".teil"), "wb").write(GROSS); rufe.clear(); pruefe(open(laden(), "rb").read() == GROSS and not rufe, "schon vollständig: kein Abruf"); os.remove(p)
    folge[:] = [teil(200000)]; scheitert(lambda: U.laden(IG, "apk", t, "1.29.0"), "ohne Fortsetzen (Server)"); pruefe(os.listdir(t) == [], "… nichts bleibt liegen", os.listdir(t))
    if os.name != "nt":
        opfer = os.path.join(t, "opfer"); open(opfer, "w").write("bleibt"); os.symlink(opfer, os.path.join(t, name + ".teil")); folge[:] = [teil()]
        laden(); pruefe(open(opfer).read() == "bleibt", "Verweis statt Rest wird nicht beschrieben")
for e, w in ((urllib.error.URLError(socket.gaierror(7, "x")), "Keine Verbindung ins Internet"), (urllib.error.URLError(socket.timeout("x")), "nicht rechtzeitig"), (TimeoutError(), "nicht rechtzeitig"),
             (urllib.error.URLError(ssl.SSLCertVerificationError(1, "x")), "Uhrzeit"), (ConnectionResetError(104, "x"), "abgerissen"), (urllib.error.HTTPError("", 429, "", {}, None), "begrenzt"),
             (urllib.error.HTTPError("", 503, "", {}, None), "Störung"), (urllib.error.URLError(OSError(errno.ENETUNREACH, "x")), "Keine Verbindung ins Internet"), (urllib.error.URLError(ConnectionRefusedError(111, "x")), "Netz")):
    pruefe(w in U.netz_text(e), "Ursache: " + w, U.netz_text(e))
folge[:] = [urllib.error.URLError(socket.gaierror(7, "x"))]; scheitert(U.holen, "Angaben ohne Internet", U.Unterbrochen)
U.oeffnen = echt

print("Freigabe")
AE = "# Ä\n\n## Unveröffentlicht\n\n### Nicht dabei\n\n## Version 9.8.7 – Titel (28.12.2026)\n\n### Erstes (28.12.2026)\n- x\n### Zweites\n\n## Version 9.8.6\n### Alt\n"
pruefe(FG.neuerungen(AE, "9.8.7") == ["Erstes", "Zweites"], "Neuerungen aus AENDERUNGEN.md", FG.neuerungen(AE, "9.8.7"))
with tempfile.TemporaryDirectory() as t:
    for a, b in INHALT.items():
        open(os.path.join(t, U.DATEIEN[a][1] % "9.8.7"), "wb").write(b)
    summen = "\n".join("%s  %s" % (hashlib.sha256(b).hexdigest(), U.DATEIEN[a][1] % "9.8.7") for a, b in INHALT.items() if a != "apk")
    d = FG.angaben("9.8.7", t, AE, summen, "2026-12-28")
    pruefe(U.inhalt_pruefen(d)["dateien"]["apk"]["sha256"] == hashlib.sha256(INHALT["apk"]).hexdigest(), "Angaben aus den Dateien des Releases")
    scheitert(lambda: FG.angaben("9.8.7", t, AE, summen.replace(summen[:64], "0" * 64), "2026-12-28"), "Datei nach dem Bau ausgetauscht", SystemExit)
    scheitert(lambda: FG.angaben("9.8.7", t, AE, "", "2026-12-28"), "Prüfsummen des Baus fehlen", SystemExit)
    os.remove(os.path.join(t, U.DATEIEN["apk"][1] % "9.8.7"))
    scheitert(lambda: FG.angaben("9.8.7", t, AE, summen, "2026-12-28"), "App fehlt", SystemExit)
    if os.name != "nt":     # der ganze Weg mit openssl wie in release.yml
        r = subprocess.run(["sh", os.path.join(BASIS, "tools", "update_schluessel.sh"), os.path.join(t, "s")], capture_output=True, text=True)
        pub = [z.split()[-1] for z in r.stdout.splitlines() if z.startswith("Öffentlich")]
        pruefe(r.returncode == 0 and len(pub) == 2 and all(len(x) == 64 for x in pub), "Schlüsselpaare erzeugt", r.stdout + r.stderr)
        pruefe("PRIVATE" not in r.stdout + r.stderr and all(os.stat(os.path.join(t, "s", f)).st_mode & 0o077 == 0 for f in os.listdir(os.path.join(t, "s"))), "private Schlüssel nicht ausgegeben, nur für den Besitzer lesbar")
        r2 = subprocess.run(["sh", os.path.join(BASIS, "tools", "update_schluessel.sh"), os.path.join(t, "s")], capture_output=True, text=True)
        pruefe(r2.returncode != 0, "vorhandene Schlüssel werden nicht überschrieben")
        U.SCHLUESSEL = pub
        for i, name in enumerate(("aktiv", "reserve")):
            open(os.path.join(t, "n"), "wb").write(U.ZWECK + d)
            subprocess.run(["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", os.path.join(t, "s", name + ".geheim"), "-in", os.path.join(t, "n"), "-out", os.path.join(t, "u")], check=True)
            pruefe(U.lesen(U.packen(d, open(os.path.join(t, "u"), "rb").read()))["version"] == "9.8.7", "mit openssl unterschrieben (%s), vom Programm angenommen" % name)
print("Aktualisierung: %d bestanden, %d Fehler" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
