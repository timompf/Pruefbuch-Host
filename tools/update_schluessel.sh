#!/bin/sh
# Schlüsselpaare für die Freigabe von Updates erzeugen – einmalig, auf dem eigenen Rechner, nie im Repository-Ordner.
#   sh tools/update_schluessel.sh ORDNER        (braucht openssl ab 3.0)
# „aktiv“ kommt als Secret nach GitHub, „reserve“ bleibt offline für den Fall, dass „aktiv“ bekannt wird. Anleitung: docs/UPDATE-FREIGABE.md
set -eu
[ $# = 1 ] || { echo "Aufruf: sh tools/update_schluessel.sh ORDNER" >&2; exit 2; }
umask 077
mkdir -p "$1"
if git -C "$1" rev-parse --is-inside-work-tree >/dev/null 2>&1; then echo "FEHLER: Der Ordner liegt in einem Git-Repository. Bitte einen anderen wählen." >&2; exit 1; fi
for n in aktiv reserve; do [ ! -e "$1/$n.geheim" ] || { echo "FEHLER: $1/$n.geheim gibt es schon." >&2; exit 1; }; done
for n in aktiv reserve; do
  openssl genpkey -algorithm ed25519 -out "$1/$n.geheim"
  echo "Öffentlich ($n): $(openssl pkey -in "$1/$n.geheim" -pubout -outform DER | tail -c 32 | od -An -v -tx1 | tr -d ' \n')"
done
echo "Die beiden Zeilen oben sind öffentlich. Die Dateien *.geheim niemandem geben und nicht in einen Chat kopieren."
