#!/usr/bin/env python3
"""Angaben für update.json erzeugen und die fertige Datei prüfen (nur für .github/workflows/release.yml, Schritt „Update freigeben“)

  freigabe.py angaben VERSION ORDNER SUMMEN ZIEL    aus den Dateien des Releases; SUMMEN: Prüfsummen aus dem Bau (sha256sum), damit dazwischen nichts ausgetauscht wurde
  freigabe.py packen  ZIEL UNTERSCHRIFT UPDATE.JSON  zusammenfügen und mit den Schlüsseln aus lib/aktualisierung.py prüfen
"""
import datetime
import hashlib
import json
import os
import re
import sys

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(BASIS, "lib"))
import aktualisierung as U  # noqa: E402


def neuerungen(text, version):
    """Überschriften des Abschnitts der Version aus AENDERUNGEN.md, ohne Datum."""
    m = re.search(r"^## Version %s\b.*?$(.*?)(?=^## |\Z)" % re.escape(version), text, re.M | re.S)
    return [re.sub(r"\s*\([\d.]+\)\s*$", "", x).strip()[:300] for x in re.findall(r"^### (.+)$", m.group(1) if m else "", re.M)][:30]


def angaben(version, ordner, aenderungen, summen, datum):
    gebaut = dict((n.lstrip("*"), h) for h, n in (z.split(None, 1) for z in summen.splitlines() if z.strip()))
    dateien = {}
    for art, (_, name) in U.DATEIEN.items():
        name = name % version
        p = os.path.join(ordner, name)
        if not os.path.exists(p):
            raise SystemExit("Es fehlt: %s. Erst freigeben, wenn alle Dateien fertig sind." % name)
        with open(p, "rb") as f:
            h = hashlib.file_digest(f, "sha256").hexdigest()
        if art != "apk" and gebaut.get(name) != h:         # die App entsteht im anderen Repository; ihr Zertifikat prüft release.yml
            raise SystemExit("%s ist nicht die Datei aus diesem Lauf. Keine Freigabe." % name)
        dateien[art] = {"groesse": os.path.getsize(p), "sha256": h}
    d = json.dumps({"version": version, "datum": datum, "neuerungen": neuerungen(aenderungen, version), "dateien": dateien}, ensure_ascii=False, sort_keys=True).encode()
    U.inhalt_pruefen(d)
    return d


def main(a):
    if a[0] == "angaben":
        with open(os.path.join(BASIS, "AENDERUNGEN.md"), encoding="utf-8") as f, open(a[3], encoding="utf-8") as s:
            d = angaben(a[1], a[2], f.read(), s.read(), datetime.date.today().isoformat())
        with open(a[4], "wb") as f:
            f.write(d)
        with open(a[4] + ".unterschreiben", "wb") as f:
            f.write(U.ZWECK + d)
    elif a[0] == "packen":
        with open(a[1], "rb") as f, open(a[2], "rb") as u:
            p = U.packen(f.read(), u.read())
        print("Freigegeben: Version", U.lesen(p)["version"])
        with open(a[3], "wb") as f:
            f.write(p)


if __name__ == "__main__":
    main(sys.argv[1:])
