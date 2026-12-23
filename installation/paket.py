#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Stellt den Programmordner der Installationen zusammen: Programm, installiert.py und mitgelieferte Pakete.

  python installation/paket.py ZIELORDNER --system linux|windows --python 3.11,3.12,…
Kopiert nur eingecheckte Dateien. Pakete kommen fertig von pypi.org, geprüft gegen die Prüfsummen in anforderungen.txt.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
PROGRAMM = ["server.py", "geraet.py", "einstellungen.json", "LIES MICH.txt", "lib", "web"]
PLATTFORM = {"linux": "manylinux_2_17_x86_64", "windows": "win_amd64"}


def anforderungen():
    """anforderungen.txt je Paket: {name: Text samt Prüfsummen}"""
    with open(os.path.join(HIER, "anforderungen.txt"), encoding="utf-8") as f:
        return {m.group(1): m.group(0) for m in re.finditer(r"^([a-z0-9_-]+)==(?:.*\\\n)*.*$", f.read(), re.M)}


def paket(ziel, namen, system, python):
    alle = anforderungen()
    with tempfile.TemporaryDirectory() as t:
        r = os.path.join(t, "r.txt")
        with open(r, "w", encoding="utf-8") as f:
            f.write("\n".join(alle[n] for n in namen) + "\n")
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--no-compile", "--no-deps", "--require-hashes",
                        "--only-binary=:all:", "--platform", PLATTFORM[system], "--implementation", "cp", "--python-version", python,
                        "--target", ziel, "-r", r], check=True)


def main(a):
    ziel, system, pythons = os.path.abspath(a[0]), a[a.index("--system") + 1], a[a.index("--python") + 1].split(",")
    shutil.rmtree(ziel, ignore_errors=True)
    os.makedirs(ziel)
    dateien = subprocess.run(["git", "-C", WURZEL, "ls-files", "-z", "--", *PROGRAMM], check=True, capture_output=True).stdout.decode("utf-8").split("\0")
    for d in filter(None, dateien):
        z = os.path.join(ziel, d)
        os.makedirs(os.path.dirname(z), exist_ok=True)
        shutil.copyfile(os.path.join(WURZEL, d), z)
    shutil.copyfile(os.path.join(HIER, "installiert.py"), os.path.join(ziel, "installiert.py"))
    paket(os.path.join(ziel, "pakete", "gemeinsam"), ["cryptography", "pycparser"], system, pythons[0])
    for p in pythons:
        paket(os.path.join(ziel, "pakete", "cp" + p.replace(".", "")), ["cffi"], system, p)
    print("Programmordner fertig: %s" % ziel)


if __name__ == "__main__":
    main(sys.argv[1:])
