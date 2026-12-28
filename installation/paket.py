#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Stellt den Programmordner der Installationen zusammen: Programm, installiert.py und mitgelieferte Pakete.

  python installation/paket.py ZIELORDNER --system linux|windows --python 3.11,3.12,…
Kopiert nur eingecheckte Dateien. Pakete kommen fertig von pypi.org, geprüft gegen die Prüfsummen in anforderungen.txt.
"""
import hashlib
import io
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
PROGRAMM = ["server.py", "geraet.py", "einstellungen.json", "LIES MICH.txt", "lib", "web"]
PLATTFORM = {"linux": "manylinux_2_17_x86_64", "windows": "win_amd64"}
FENSTER = ["pywebview", "pythonnet", "clr_loader", "bottle", "typing_extensions"]     # Programmfenster unter Windows (fenster.py)
# proxy_tools (von pywebview gebraucht, eine Datei, MIT) gibt es bei pypi.org nur als Quellpaket: ohne Bau geladen, geprüft und ausgepackt
PROXY_TOOLS = ("https://files.pythonhosted.org/packages/f2/cf/77d3e19b7fabd03895caca7857ef51e4c409e0ca6b37ee6e9f7daa50b642/proxy_tools-0.1.0.tar.gz",
               "ccb3751f529c047e2d8a58440d86b205303cf0fe8146f784d1cbcd94f0a28010")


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


def proxy_tools(ziel):
    with urllib.request.urlopen(PROXY_TOOLS[0], timeout=60) as r:
        inhalt = r.read()
    if hashlib.sha256(inhalt).hexdigest() != PROXY_TOOLS[1]:
        raise SystemExit("Prüfsumme von proxy_tools stimmt nicht.")
    with tarfile.open(fileobj=io.BytesIO(inhalt)) as t:
        os.makedirs(os.path.join(ziel, "proxy_tools"), exist_ok=True)
        with open(os.path.join(ziel, "proxy_tools", "__init__.py"), "wb") as f:
            f.write(t.extractfile("proxy_tools-0.1.0/proxy_tools/__init__.py").read())


def main(a):
    ziel, system, pythons = os.path.abspath(a[0]), a[a.index("--system") + 1], a[a.index("--python") + 1].split(",")
    shutil.rmtree(ziel, ignore_errors=True)
    os.makedirs(ziel)
    dateien = subprocess.run(["git", "-C", WURZEL, "ls-files", "-z", "--", *PROGRAMM], check=True, capture_output=True).stdout.decode("utf-8").split("\0")
    for d in filter(None, dateien):
        z = os.path.join(ziel, d)
        os.makedirs(os.path.dirname(z), exist_ok=True)
        shutil.copyfile(os.path.join(WURZEL, d), z)
    for d in ("installiert.py", "fenster.py") + (("einspielen.py",) if system == "linux" else ()):
        shutil.copyfile(os.path.join(HIER, d), os.path.join(ziel, d))
    paket(os.path.join(ziel, "pakete", "gemeinsam"), ["cryptography", "pycparser"] + (FENSTER if system == "windows" else []), system, pythons[0])
    if system == "windows":
        proxy_tools(os.path.join(ziel, "pakete", "gemeinsam"))
    for p in pythons:
        paket(os.path.join(ziel, "pakete", "cp" + p.replace(".", "")), ["cffi"], system, p)
    print("Programmordner fertig: %s" % ziel)


if __name__ == "__main__":
    main(sys.argv[1:])
