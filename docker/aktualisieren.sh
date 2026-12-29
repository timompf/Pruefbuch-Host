#!/bin/sh
# BMA Servicebuch mit Docker: neue Versionen von selbst einspielen. Alle 10 Minuten aufrufen – als root oder als ein Benutzer, der Docker bedienen darf:
#   crontab -e      */10 * * * * sh /pfad/zum/BMA-Servicebuch/docker/aktualisieren.sh >/dev/null 2>&1
#   Synology        Systemsteuerung › Aufgabenplaner › Benutzerdefiniertes Skript (Benutzer root), Wiederholung alle 10 Minuten
# Ob und wann ein Update kommt, stellt der Administrator im Programm ein: Einstellungen › Server & Sicherung › Updates.
# Geladen und geprüft wird in einem Hilfscontainer (docker/aktualisieren.py). Startet die neue Version nicht, kommen Programm, Image und Datenbank von vorher zurück.
haupt() {
  set -u
  cd "$(dirname "$0")/.." || exit 2
  D=bma-servicebuch; W=$(pwd)
  dc() { docker compose ${SB_COMPOSE:-} "$@"; }                          # SB_COMPOSE: nur für Tests
  helfer() { dc run --rm --no-deps -T --user 0 -v "$W:/programm" --entrypoint python "$D" /app/docker/aktualisieren.py "$1" </dev/null; }
  C=$(dc ps -q "$D") && [ -n "$C" ] || { echo "Der Server läuft nicht (docker compose up -d). Es wird nichts aktualisiert."; exit 1; }
  # Nur ein Lauf zur selben Zeit; eine Sperre von vor einem Absturz gilt nach zwei Stunden nicht mehr
  S=$W/.update-sperre
  [ -z "$(find "$S" -maxdepth 0 -mmin +120 2>/dev/null)" ] || rmdir "$S"
  mkdir "$S" 2>/dev/null || { [ -d "$S" ] && exit 0; echo "Keine Schreibrechte in $W."; exit 1; }
  trap 'rmdir "$S"' EXIT; trap 'exit 1' INT TERM
  B=$(docker inspect -f '{{.Config.Image}}' "$C"); B=${B%:*}
  I=$(docker inspect -f '{{.Image}}' "$C")
  gesund() {
    n=0
    while [ $n -lt 60 ]; do
      z=$(docker inspect -f '{{.State.Health.Status}} {{.RestartCount}}' "$(dc ps -aq "$D")" 2>/dev/null)
      [ "${z% *}" = healthy ] && return 0
      [ "${z#* }" -gt 2 ] 2>/dev/null && return 1                       # startet immer wieder neu
      n=$((n + 1)); sleep 3
    done
    return 1
  }
  helfer suchen; r=$?
  case $r in
    10) docker tag "$I" "$B:vorher" || exit 1 ;;
    11) ;;                                                               # nach einer Unterbrechung weiter: „vorher“ gibt es schon
    *) exit $r ;;
  esac
  if { dc build --pull || dc build; } && dc up -d && gesund; then
    helfer gelungen
    docker image prune -f >/dev/null 2>&1                                # das ersetzte Image; „vorher“ bleibt
    exit 0
  fi
  echo "Die neue Version startet nicht. Die vorige kommt zurück."
  dc logs --tail 40 "$D"
  dc stop "$D"
  docker tag "$B:vorher" "$B"
  dc run --rm --no-deps -T "$D" zurueck </dev/null                       # Datenbank von vor dem Update
  helfer zurueck
  dc up -d --no-build && gesund || { echo "Auch die vorige Version startet nicht. Bitte „docker compose logs“ ansehen."; exit 1; }
  exit 1
}
haupt "$@"
