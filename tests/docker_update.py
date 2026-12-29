"""Hilfe für docker_test.sh und installation_flatpak.sh: eine Version „freigeben“, ohne GitHub. Nur in einer Kopie des Programms.
  docker_update.py vorbereiten PROGRAMM                      Wegwerf-Schlüssel erzeugen, Programm auf den Ordner „netz“ darin umstellen
  docker_update.py anbieten PROGRAMM VERSION [kaputt]        dessen Dateien als neue Version unterschreiben"""
import hashlib, io, json, os, re, sys, zipfile
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat, PublicFormat
was, P = sys.argv[1:3]
sys.path.insert(0, os.path.join(P, "lib")); sys.dont_write_bytecode = True
N = os.environ.get("SB_NETZ") or os.path.join(P, "netz")            # wo die Dateien hier liegen …
IM_PROGRAMM = os.environ.get("SB_NETZ_INNEN") or "/programm/netz"   # … und unter welchem Namen das Programm sie sieht
schluessel = os.path.join(N, "probe-schluessel")
if was == "vorbereiten":
    os.makedirs(N, exist_ok=True)
    k = Ed25519PrivateKey.generate(); open(schluessel, "wb").write(k.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption()))
    p = os.path.join(P, "lib", "aktualisierung.py"); s = open(p, encoding="utf-8").read()
    s = re.sub(r"SCHLUESSEL = \[[^\]]*\]", "SCHLUESSEL = [%r]" % k.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex(), s, count=1)
    os.remove(p)                                                  # im Flatpak ein Verweis in dessen Ablage
    open(p, "w", encoding="utf-8").write(s + "\n\ndef oeffnen(url):     # PROBE\n    return open(%r + '/' + url.rsplit('/', 1)[1], 'rb')\n" % IM_PROGRAMM)
    sys.exit(0)
import aktualisierung as U
v, b = sys.argv[3], io.BytesIO()
with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED, strict_timestamps=False) as z:
    for n in ("geraet.py", "einstellungen.json", "LIES MICH.txt", "Dockerfile", ".dockerignore", "docker-compose.yml", "lib", "web", "docker"):
        for w, _, fs in os.walk(os.path.join(P, n)) if os.path.isdir(os.path.join(P, n)) else [(P, [], [n] if os.path.exists(os.path.join(P, n)) else [])]:
            for f in fs:
                if "__pycache__" not in w: z.write(os.path.join(w, f), "BMA-Servicebuch/" + os.path.relpath(os.path.join(w, f), P))
    s = re.sub(r'(?m)^VERSION = ".*"', 'VERSION = "%s"' % v, open(os.path.join(P, "server.py"), encoding="utf-8").read(), count=1)
    z.writestr("BMA-Servicebuch/server.py", re.sub(r"(?m)^def (main|geraet_start)\((.*)\):$", r"def \1(\2):\n    raise SystemExit('kaputt')", s) if "kaputt" in sys.argv else s)
b = b.getvalue(); f = {"groesse": len(b), "sha256": hashlib.sha256(b).hexdigest()}
d = json.dumps({"version": v, "datum": "2026-12-29", "neuerungen": ["Probe"], "dateien": {a: f for a in U.DATEIEN}}).encode()
open(os.path.join(N, U.DATEIEN["zip"][1] % v), "wb").write(b)
open(os.path.join(N, "update.json"), "wb").write(U.packen(d, Ed25519PrivateKey.from_private_bytes(open(schluessel, "rb").read()).sign(U.ZWECK + d)))
