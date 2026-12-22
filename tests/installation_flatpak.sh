#!/bin/bash
# Prüft das Flatpak-Paket: installieren, starten, Sandbox, zweiter Aufruf, Update, beenden, entfernen. Aufruf: bash tests/installation_flatpak.sh DATEI.flatpak – NUR in GitHub Actions
set -euo pipefail
ID=io.github.timompf.Servicebuch; D=$HOME/.var/app/$ID/data/bma-servicebuch; U=http://127.0.0.1:48715
[ -n "${CI:-}" ] || { echo "nur in GitHub Actions"; exit 1; }
ja() { echo "  ok  $1"; }
nein() { echo "  FEHLER $1"; exit 1; }
auf() { for _ in $(seq 60); do curl -fsS --max-time 2 $U/geraet/status 2>/dev/null | grep -q '"geraet": *true' && return 0; sleep 0.5; done; return 1; }
flatpak install --user --noninteractive --reinstall "$1"
RECHTE=$(flatpak info --user --show-permissions $ID); echo "$RECHTE"
! echo "$RECHTE" | grep -qE "filesystems|sockets|devices|org.freedesktop.Flatpak" && ja "Sandbox: keine Dateien, Geräte oder fremden Programme" || nein "Sandbox: keine Dateien, Geräte oder fremden Programme"
flatpak run $ID laptop --ohne-browser & P=$!
auf && ja "Servicebuch antwortet als Gerät" || nein "Servicebuch antwortet als Gerät"
[ -f "$D/daten/servicebuch.db" ] && ja "Daten im eigenen Bereich" || nein "Daten im eigenen Bereich"
timeout 30 flatpak run $ID laptop --ohne-browser && kill -0 $P && ja "zweiter Aufruf startet nichts doppelt" || nein "zweiter Aufruf startet nichts doppelt"
timeout 40 flatpak run $ID beenden && wait $P && ja "Beenden schließt das Servicebuch" || nein "Beenden schließt das Servicebuch"
flatpak uninstall --user --noninteractive $ID && [ -f "$D/daten/servicebuch.db" ] && ja "Entfernen lässt die Daten stehen" || nein "Entfernen lässt die Daten stehen"
# Übernahme aus einem ZIP-Ordner (geraet-daten) mit einmaligem Lesezugriff
Z=$HOME/alt; mkdir -p "$Z"; mv "$D/daten" "$Z/geraet-daten"; rm -rf "$D"
flatpak install --user --noninteractive "$1"
flatpak run --filesystem="$Z:ro" $ID einrichten --art laptop --ordner "$D" --von "$Z" && [ -f "$D/daten/servicebuch.db" ] && ja "Übernahme aus dem bisherigen Ordner" || nein "Übernahme aus dem bisherigen Ordner"
echo "Flatpak: alles bestanden"
