"""Servertest – Hinweis auf neue Versionen (28.12.2026): nur mit Verwaltungsrecht, Suche abschaltbar, Ergebnis geprüft, am Gerät nicht vorhanden.
GitHub ist durch eine Datei ersetzt. Aufruf: python tests/server_test_update.py (braucht cryptography)"""
import hashlib, json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HIER, os.path.join(os.path.dirname(HIER), "lib")]
import aktualisierung as UPD
from sicherheit_test import Umgebung, req
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


K = Ed25519PrivateKey.generate()


def vorbereiten(U, schluessel=True):
    """In der Kopie des Programms: eigener Schlüssel, statt GitHub die Datei netz.json (fehlt sie: 404)."""
    p = os.path.join(U.tmp, "lib", "aktualisierung.py")
    s = open(p, encoding="utf-8").read()
    a, b = s.index("SCHLUESSEL = ["), s.index("]", s.index("SCHLUESSEL = [")) + 1
    pub = K.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()
    s = s[:a] + ("SCHLUESSEL = [%r]" % pub if schluessel else "SCHLUESSEL = []") + s[b:]
    s += "\n\ndef oeffnen(url):\n    import io\n    try:\n        return io.BytesIO(open(%r, 'rb').read())\n    except FileNotFoundError:\n        raise urllib.error.HTTPError(url, 404, '', {}, None)\n" % netz(U)
    open(p, "w", encoding="utf-8").write(s)


def netz(U):
    return os.path.join(U.tmp, "netz.json")


def anbieten(U, version, k=K):
    d = json.dumps({"version": version, "datum": "2026-12-28", "neuerungen": ["<b>Neu</b>"],
                    "dateien": {a: {"groesse": 1, "sha256": hashlib.sha256(b"x").hexdigest()} for a in UPD.DATEIEN}}).encode()
    open(netz(U), "wb").write(UPD.packen(d, k.sign(UPD.ZWECK + d)))


if __name__ == "__main__":
    U = Umgebung()
    try:
        vorbereiten(U); U.start_host(); U.einrichten()
        A, W = U.A, U.host
        suche = lambda: req(W, "/api/update", {"aktion": "suchen"}, A)
        pruefe(req(W, "/api/update")[0] == 401, "ohne Anmeldung kein Zugriff")
        pruefe(req(W, "/api/update", None, U.tok["tom"])[0] == 403 and req(W, "/api/update", {"aktion": "suchen"}, U.tok["tom"])[0] == 403, "Techniker: kein Zugriff")
        s, x = req(W, "/api/update", None, A)
        pruefe(s == 200 and x["bereit"] and x["suchen"] and not x["geprueft"] and not x["neu"], "Anfang: Suche an, noch nichts gesucht", x)
        x = suche()[1]; pruefe(x["geprueft"] and not x["neu"] and not x["fehler"], "nichts freigegeben: kein Hinweis, kein Fehler", x)
        anbieten(U, "99.0.0"); x = suche()[1]
        pruefe(x["neu"] and x["neu"]["version"] == "99.0.0" and x["seite"] == UPD.HOST + "/releases/tag/v99.0.0", "neue Version gemeldet", x)
        anbieten(U, "99.1.0", Ed25519PrivateKey.generate()); x = suche()[1]
        pruefe("Unterschrift" in (x["fehler"] or "") and x["neu"]["version"] == "99.0.0", "fremde Unterschrift: Fehler, Version nicht übernommen", x)
        anbieten(U, "1.0.0"); x = suche()[1]; pruefe(not x["neu"] and not x["fehler"], "ältere Version: kein Hinweis", x)
        x = req(W, "/api/update", {"suchen": False}, A)[1]; pruefe(x["suchen"] is False, "Suche ausgeschaltet", x)
        pruefe(req(W, "/api/update", {"aktion": "installieren"}, A)[0] == 400, "unbekannte Aktion abgelehnt")
        pruefe("99.0.0" not in json.dumps(req(W, "/api/status")[1]), "Status ohne Anmeldung verrät nichts über Updates")
    finally:
        U.ende()
    U = Umgebung()
    try:
        vorbereiten(U, False); U.start_host(); U.einrichten(); anbieten(U, "99.0.0")
        pruefe(req(U.host, "/api/update", None, U.A)[1]["bereit"] is False and req(U.host, "/api/update", {"aktion": "suchen"}, U.A)[0] == 400, "ohne Schlüssel im Programm: keine Suche")
    finally:
        U.ende()
    print("Updates (Server): %d bestanden, %d Fehler" % (ok, len(fehler)))
    sys.exit(1 if fehler else 0)
