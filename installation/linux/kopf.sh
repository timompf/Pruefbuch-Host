#!/bin/sh
# BMA Servicebuch – Server für Linux, selbstentpackend. Aufruf: sudo sh DATEI.run (Hilfe: --hilfe)
# Hinter der Zeile __ARCHIV__ folgt ein tar.gz; die Prüfsumme schützt vor unvollständigen Downloads.
set -eu
SUMME=@SUMME@
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; trap 'exit 1' INT TERM
N=$(awk '/^__ARCHIV__$/ { print NR + 1; exit }' "$0")
tail -n +"$N" "$0" > "$T/a.tgz"
[ "$(sha256sum "$T/a.tgz" | cut -d' ' -f1)" = "$SUMME" ] || { echo "FEHLER: Die Datei ist beschädigt. Bitte neu herunterladen." >&2; exit 1; }
tar -xzf "$T/a.tgz" -C "$T"
sh "$T/einrichten.sh" "$@"
exit $?
__ARCHIV__
