"""Hilfe für installation_linux.sh: eine Version „freigeben“, ohne GitHub. NUR auf Wegwerf-Rechnern.
  installation_update.py anbieten PAKETORDNER VERSION NETZORDNER KOPF.run   .run bauen, unterschreiben; installiertes Programm und Paket auf NETZORDNER umstellen
  installation_update.py msi PROGRAMMORDNER VERSION NETZORDNER DATEI.msi          fertiges MSI unterschreiben, installiertes Programm umstellen (Windows)
  installation_update.py wunsch DATENORDNER                                 „Jetzt aktualisieren“ hinterlegen wie der Server"""
import glob, hashlib, json, os, re, secrets, subprocess, sys
OPT = sys.argv[2] if sys.argv[1] == "msi" else "/opt/bma-servicebuch" if os.name != "nt" else os.path.join(os.environ["ProgramFiles"], "BMA Servicebuch", "programm")
sys.path[:0] = [OPT + "/lib", OPT + "/pakete/gemeinsam", OPT + "/pakete/cp%d%d" % sys.version_info[:2]]
import aktualisierung as U

if sys.argv[1] == "wunsch":
    p = os.path.join(sys.argv[2], "update-wunsch.json")
    json.dump({"modus": "melden", "von": "02:00", "bis": "04:00", "jetzt": secrets.token_hex(8)}, open(p, "w"))
    sys.exit(0)
paket, version, netz, kopf = sys.argv[2:6]
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
k = Ed25519PrivateKey.generate(); pub = k.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()
for d in (OPT,) if sys.argv[1] == "msi" else (OPT, os.path.join(paket, "programm")):
    p = os.path.join(d, "lib", "aktualisierung.py"); s = open(p, encoding="utf-8").read()
    s = re.sub(r"SCHLUESSEL = \[[^\]]*\]", "SCHLUESSEL = [%r]" % pub, s, count=1)
    if "# PROBE" not in s:
        s += "\n\ndef oeffnen(url):     # PROBE\n    return open(%r + '/' + url.rsplit('/', 1)[1], 'rb')\n" % netz
    open(p, "w", encoding="utf-8").write(s)
    for x in glob.glob(os.path.join(d, "lib", "__pycache__", "aktualisierung.*")):      # im MSI vorab übersetzt, sonst gälte die Änderung nicht
        os.remove(x)
os.makedirs(netz, exist_ok=True)


def freigeben(art, inhalt):
    open(os.path.join(netz, U.DATEIEN[art][1] % version), "wb").write(inhalt)
    f = {"groesse": len(inhalt), "sha256": hashlib.sha256(inhalt).hexdigest()}
    d = json.dumps({"version": version, "datum": "2026-12-28", "neuerungen": [], "dateien": {a: f for a in U.DATEIEN}}).encode()
    open(os.path.join(netz, "update.json"), "wb").write(U.packen(d, k.sign(U.ZWECK + d)))


if sys.argv[1] == "msi":
    freigeben("msi", open(kopf, "rb").read())
    sys.exit(0)
p = os.path.join(paket, "programm", "server.py"); s = open(p, encoding="utf-8").read()
open(p, "w", encoding="utf-8").write(re.sub(r'(?m)^VERSION = ".*"', 'VERSION = "%s"' % version, s))
tgz = subprocess.run(["tar", "-C", paket, "-cz", "."], check=True, capture_output=True).stdout
roh = open(kopf, "rb").read(); marke = b"\n__ARCHIV__\n"
kopf = re.sub(rb"(?m)^SUMME=.*$", b"SUMME=" + hashlib.sha256(tgz).hexdigest().encode(), roh[:roh.index(marke)]) + marke
freigeben("run", kopf + tgz)
