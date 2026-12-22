#!/bin/sh
# Baut das Flatpak-Paket als eine Datei: sh installation/flatpak/bauen.sh AUSGABEORDNER  (braucht flatpak, flatpak-builder und die Quelle „flathub“)
set -eu
H=$(cd "$(dirname "$0")" && pwd); W=$(cd "$H/../.." && pwd); mkdir -p "$1"; A=$(cd "$1" && pwd); ID=io.github.timompf.Servicebuch
R=$(sed -n "s/^runtime-version: '\(.*\)'/\1/p" "$H/$ID.yml")
V=$(sed -n 's/^VERSION = "\([^"]*\)".*/\1/p' "$W/server.py")
flatpak install --user --noninteractive flathub "org.freedesktop.Sdk//$R" "org.freedesktop.Platform//$R"
PY=$(flatpak run --command=python3 "org.freedesktop.Sdk//$R" -c 'import sys; print("%d.%d" % sys.version_info[:2])')
echo "Python der Laufzeitumgebung: $PY"
python3 "$W/installation/paket.py" "$W/bau/flatpak-programm" --system linux --python "$PY"
flatpak-builder --user --force-clean --disable-rofiles-fuse --state-dir="$W/bau/flatpak-zustand" --repo="$W/bau/flatpak-repo" "$W/bau/flatpak" "$H/$ID.yml"
flatpak build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo "$W/bau/flatpak-repo" "$A/BMA-Servicebuch-Laptop-$V-linux-x86_64.flatpak" "$ID"
