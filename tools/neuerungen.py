#!/usr/bin/env python3
"""„Was ist neu“ im Programm: web/neuerungen.json aus AENDERUNGEN.md erzeugen (die letzten Versionen, ohne „Unveröffentlicht“ und ohne Dateilisten)

  python3 tools/neuerungen.py          Datei schreiben – beim Release, nachdem „Unveröffentlicht“ zum Abschnitt der Version geworden ist
tests/neuerungen_test.py meldet, wenn die Datei nicht zu AENDERUNGEN.md passt.
"""
import json
import os
import re

BASIS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZIEL = os.path.join(BASIS, "web", "neuerungen.json")
ANZAHL = 10
TECHNIK = re.compile(r"^\s*[-*]\s+\**(?:Neue |Geänderte )?(Datei(?:en)?|Tests?|Technik|Für Entwickler)\b[^:]{0,40}:", re.I)


VERWEIS = re.compile(r"\s*\([^()]*`[^`]*\.(?:js|css|py|json|md|mjs|html|yml|sh|cmd)[^`]*`[^()]*\)")      # „(`web/js/…`)“: für Benutzer ohne Belang


def versionen(text, anzahl=ANZAHL):
    aus = []
    for m in re.finditer(r"^## Version (\d+(?:\.\d+)+)\b(.*?)$(.*?)(?=^## |\Z)", text, re.M | re.S):
        kopf = re.match(r"^(?:\s*[–-]\s*(.*?))?\s*(?:\(([\d.]+)\))?\s*$", m.group(2))
        zeilen, weg = [], False
        for z in m.group(3).strip().splitlines():
            if TECHNIK.match(z):
                weg = True
            elif not (weg and re.match(r"^\s+\S", z)):       # eingerückte Fortsetzung einer weggelassenen Zeile
                weg = False
                zeilen.append(VERWEIS.sub("", re.sub(r"^(###.*?)\s*\([\d.]+\)\s*$", r"\1", z.rstrip())))
        aus.append({"version": m.group(1), "datum": (kopf and kopf.group(2)) or "", "titel": (kopf and kopf.group(1)) or "", "text": "\n".join(zeilen).strip()})
        if len(aus) == anzahl:
            break
    return aus


def erzeugen():
    with open(os.path.join(BASIS, "AENDERUNGEN.md"), encoding="utf-8") as f:
        return json.dumps({"versionen": versionen(f.read())}, ensure_ascii=False, indent=1) + "\n"


if __name__ == "__main__":
    with open(ZIEL, "w", encoding="utf-8", newline="\n") as f:
        f.write(erzeugen())
    print("Geschrieben:", os.path.relpath(ZIEL, BASIS))
