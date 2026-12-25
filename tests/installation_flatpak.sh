#!/bin/bash
# Prüft das Flatpak-Paket: installieren, starten, Sandbox, eigenes Fenster, zweiter Aufruf, Update, beenden, entfernen.
# Aufruf: xvfb-run bash tests/installation_flatpak.sh DATEI.flatpak – NUR in GitHub Actions (braucht xdotool, wmctrl, openbox und einen Bildschirm)
set -euo pipefail
ID=io.github.timompf.Servicebuch; D=$HOME/.var/app/$ID/data/bma-servicebuch; U=http://127.0.0.1:48715
[ -n "${CI:-}" ] || { echo "nur in GitHub Actions"; exit 1; }
ja() { echo "  ok  $1"; }
nein() { echo "  FEHLER $1"; exit 1; }
auf() { for _ in $(seq 60); do curl -fsS --max-time 2 $U/geraet/status 2>/dev/null | grep -q '"geraet": *true' && return 0; sleep 0.5; done; return 1; }
flatpak install --user --noninteractive --reinstall "$1"
RECHTE=$(flatpak info --user --show-permissions $ID); echo "$RECHTE"
# Für das eigene Fenster darf das Paket an den Bildschirm (Wayland, ersatzweise X11 – Flatpak führt das als „x11;fallback-x11“ –, Grafikkarte),
# sonst an nichts: keine Dateien, keine Kamera, keine fremden Programme
! echo "$RECHTE" | grep -qE "filesystems|org.freedesktop.Flatpak" && [ "$(echo "$RECHTE" | sed -n 's/^sockets=//p')" = "x11;wayland;fallback-x11;" ] && [ "$(echo "$RECHTE" | sed -n 's/^devices=//p')" = "dri;" ] \
  && ja "Sandbox: nur Bildschirm, keine Dateien, Kamera oder fremden Programme" || nein "Sandbox: nur Bildschirm, keine Dateien, Kamera oder fremden Programme"
flatpak run $ID laptop --ohne-fenster & P=$!
auf && ja "Servicebuch antwortet als Gerät" || nein "Servicebuch antwortet als Gerät"
[ -f "$D/daten/servicebuch.db" ] && ja "Daten im eigenen Bereich" || nein "Daten im eigenen Bereich"
timeout 30 flatpak run $ID laptop --ohne-fenster && kill -0 $P && ja "zweiter Aufruf startet nichts doppelt" || nein "zweiter Aufruf startet nichts doppelt"
timeout 40 flatpak run $ID beenden && wait $P && ja "Beenden schließt das Servicebuch" || nein "Beenden schließt das Servicebuch"
# Eigenes Programmfenster (virtueller Bildschirm): erscheint, zweiter Aufruf öffnet kein zweites, Schließen beendet das Servicebuch
fenster() { xdotool search --onlyvisible --name "BMA Servicebuch" 2>/dev/null | wc -l; }
bis() { for _ in $(seq 100); do [ "$(fenster)" = "$1" ] && return 0; sleep 0.5; done; return 1; }
openbox & sleep 2                               # Fensterverwaltung: Schließen wie am echten Bildschirm
flatpak run $ID & P=$!
bis 1 && auf && ja "Programmfenster „BMA Servicebuch“ ist offen" || { cat "$D/fenster/fehler.log" 2>/dev/null; nein "Programmfenster „BMA Servicebuch“ ist offen"; }
for _ in $(seq 60); do [ -d "$D/fenster/daten" ] && break; sleep 0.5; done
[ -d "$D/fenster/daten" ] && ja "Speicher des Fensters im eigenen Bereich" || nein "Speicher des Fensters im eigenen Bereich"
timeout 30 flatpak run $ID && sleep 2 && [ "$(fenster)" = 1 ] && kill -0 $P && ja "zweiter Aufruf öffnet kein zweites Fenster" || nein "zweiter Aufruf öffnet kein zweites Fenster"
wmctrl -c "BMA Servicebuch"                     # schließen wie mit dem Kreuz im Fensterrahmen
wait $P && ! curl -fsS --max-time 2 $U/geraet/status >/dev/null 2>&1 && ja "Fenster schließen beendet das Servicebuch" || nein "Fenster schließen beendet das Servicebuch"
flatpak run $ID & P=$!
bis 1 && timeout 40 flatpak run $ID beenden && wait $P && ja "„beenden“ (Update) schließt auch das Fenster" || nein "„beenden“ (Update) schließt auch das Fenster"
flatpak uninstall --user --noninteractive $ID && [ -f "$D/daten/servicebuch.db" ] && ja "Entfernen lässt die Daten stehen" || nein "Entfernen lässt die Daten stehen"
# Übernahme aus einem ZIP-Ordner (geraet-daten) mit einmaligem Lesezugriff
Z=$HOME/alt; mkdir -p "$Z"; mv "$D/daten" "$Z/geraet-daten"; rm -rf "$D"
flatpak install --user --noninteractive "$1"
flatpak run --filesystem="$Z:ro" $ID einrichten --art laptop --ordner "$D" --von "$Z" && [ -f "$D/daten/servicebuch.db" ] && ja "Übernahme aus dem bisherigen Ordner" || nein "Übernahme aus dem bisherigen Ordner"
echo "Flatpak: alles bestanden"
