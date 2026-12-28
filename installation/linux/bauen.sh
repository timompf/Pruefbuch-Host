#!/bin/sh
# Baut die Linux-Installationsdatei: sh installation/linux/bauen.sh AUSGABEORDNER
set -eu
H=$(cd "$(dirname "$0")" && pwd); W=$(cd "$H/../.." && pwd); mkdir -p "$1"; A=$(cd "$1" && pwd)
V=$(sed -n 's/^VERSION = "\([^"]*\)".*/\1/p' "$W/server.py")
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 "$W/installation/paket.py" "$T/p/programm" --system linux --python 3.11,3.12,3.13,3.14,3.15
cp "$H/einrichten.sh" "$H/bma-servicebuch.service" "$H/bma-servicebuch-update.service" "$H/bma-servicebuch-update.timer" "$T/p/"
tar -C "$T/p" --owner=0 --group=0 --sort=name -czf "$T/a.tgz" .
Z="$A/BMA-Servicebuch-Server-$V-linux-x86_64.run"
sed "s/@SUMME@/$(sha256sum "$T/a.tgz" | cut -d' ' -f1)/" "$H/kopf.sh" > "$Z"; cat "$T/a.tgz" >> "$Z"; chmod 755 "$Z"
echo "$Z"
