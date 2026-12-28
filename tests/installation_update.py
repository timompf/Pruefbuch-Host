"""Hilfe für installation_linux.sh: eine Version „freigeben“, ohne GitHub. NUR auf Wegwerf-Rechnern.
  installation_update.py anbieten PAKETORDNER VERSION NETZORDNER KOPF.run   .run bauen, unterschreiben; installiertes Programm und Paket auf NETZORDNER umstellen
  installation_update.py wunsch DATENORDNER                                 „Jetzt aktualisieren“ hinterlegen wie der Server"""
import glob, hashlib, json, os, re, secrets, subprocess, sys
OPT = "/opt/bma-servicebuch"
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
for d in (OPT, os.path.join(paket, "programm")):
    p = os.path.join(d, "lib", "aktualisierung.py"); s = open(p, encoding="utf-8").read()
    s = re.sub(r"SCHLUESSEL = \[[^\]]*\]", "SCHLUESSEL = [%r]" % pub, s, count=1)
    if "# PROBE" not in s:
        s += "\n\ndef oeffnen(url):     # PROBE\n    return open(%r + '/' + url.rsplit('/', 1)[1], 'rb')\n" % netz
    open(p, "w", encoding="utf-8").write(s)
p = os.path.join(paket, "programm", "server.py"); s = open(p, encoding="utf-8").read()
open(p, "w", encoding="utf-8").write(re.sub(r'(?m)^VERSION = ".*"', 'VERSION = "%s"' % version, s))
os.makedirs(netz, exist_ok=True)
tgz = subprocess.run(["tar", "-C", paket, "-cz", "."], check=True, capture_output=True).stdout
roh = open(kopf, "rb").read(); marke = b"\n__ARCHIV__\n"
kopf = re.sub(rb"(?m)^SUMME=.*$", b"SUMME=" + hashlib.sha256(tgz).hexdigest().encode(), roh[:roh.index(marke)]) + marke
datei = os.path.join(netz, U.DATEIEN["run"][1] % version)
open(datei, "wb").write(kopf + tgz)
f = {"groesse": len(kopf + tgz), "sha256": hashlib.sha256(kopf + tgz).hexdigest()}
d = json.dumps({"version": version, "datum": "2026-12-28", "neuerungen": [], "dateien": {a: f for a in U.DATEIEN}}).encode()
open(os.path.join(netz, "update.json"), "wb").write(U.packen(d, k.sign(U.ZWECK + d)))
