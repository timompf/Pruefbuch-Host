#!/bin/bash
# Prüft das fertige Image mit docker-compose.yml: Bau, Start, Anmeldung, PDF, Ghostscript, https, Besitzer der Dateien, Neubau mit denselben Daten, Stopp.
# Braucht Docker mit Compose. Aufruf: bash tests/docker_test.sh       (BAUEN=0: vorhandenes Image bma-servicebuch benutzen)
cd "$(dirname "$0")/.." || exit 2
T=$(mktemp -d); P=sb-probe-$$; N=$P-server
export SB_DATEN="$T/daten" SB_PORT=18080 SB_HTTPS_PORT=18443 SB_ADRESSE=192.168.1.10 PUID=1234 PGID=1234
# eigener Name: neben einem laufenden Servicebuch auf demselben Rechner benutzbar
printf 'services:\n  bma-servicebuch:\n    container_name: %s\n' "$N" > "$T/probe.yml"
dc() { docker compose --env-file /dev/null -p "$P" -f docker-compose.yml -f "$T/probe.yml" "$@"; }
ende() { local c=$?; [ $c = 0 ] || dc logs --tail 40; dc down -t 5 >/dev/null 2>&1; docker run --rm -v "$T:/t" --entrypoint rm bma-servicebuch -rf /t/daten /t/prog; rm -rf "$T"; exit $c; }
trap ende EXIT
ok() { echo "  ok  $1"; }
nein() { echo "  FEHLER $1"; exit 1; }
gesund() { for _ in $(seq 60); do [ "$(docker inspect -f '{{.State.Health.Status}}' "$N")" = healthy ] && return 0; sleep 1; done; return 1; }
post() { curl -fsSk --noproxy '*' -H 'Content-Type: application/json' ${3:+-H "Authorization: Bearer $3"} -d "$2" "https://127.0.0.1:18080/api/$1"; }

if [ "${BAUEN:-1}" = 1 ]; then dc build || nein "Bau"; ok "Image gebaut"; fi
dc up -d --no-build || nein "Start"
gesund || nein "Server wird nicht „healthy“"; ok "Server läuft (healthy)"
post einrichten '{"name":"Anna Muster","login":"anna","passwort":"Laterne-am-Kanal-7"}' | grep -q token || nein "Administrator anlegen"; ok "Administrator angelegt"
curl -fsSk --noproxy '*' https://127.0.0.1:18443/api/status | grep -q version || nein "https"; ok "https auf dem zweiten Port"
[ "$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"login":"anna","passwort":"Laterne-am-Kanal-7"}' http://127.0.0.1:18080/api/anmelden)" = 426 ] || nein "http nicht abgewiesen"; ok "Anmelden über http abgewiesen"
[ "$(docker run --rm -v "$T/daten:/d" --entrypoint find bma-servicebuch /d ! -user 1234 | wc -l)" = 0 ] || nein "Besitzer der Daten"; ok "Daten gehören PUID:PGID"
u=$(docker exec "$N" sh -c 'for p in /proc/[0-9]*; do [ "$(tr "\0" " " < $p/cmdline 2>/dev/null)" = "python /app/docker/start.py server " ] && stat -c %u $p; done')
[ "$u" = 1234 ] || nein "Server läuft nicht als PUID (sondern: $u)"; ok "Server läuft ohne root-Rechte"
docker exec -i -u 1234:1234 -e HOME=/tmp "$N" python - <<'PY' || nein "PDF und Ghostscript"
import sys; sys.path.insert(0, "/app/lib")
import pdfwandler as W
b = W.html_zu_pdf("<html><body>" + "<h1>Prüfprotokoll äöü</h1><p>erfunden</p>" * 400 + "</body></html>")
assert b[:5] == b"%PDF-" and len(b) > 5000 and W.gs_pfad(), len(b)
PY
ok "Protokoll als PDF, Ghostscript vorhanden"
s=$(date +%s); dc stop || nein "Stopp"; d=$(( $(date +%s) - s )); [ $d -lt 10 ] && docker logs "$N" 2>&1 | grep -q "Server beendet" || nein "Stopp nicht geordnet ($d s)"; ok "Stopp geordnet nach $d s"
dc down && dc up -d --no-build && gesund || nein "neuer Container"
post anmelden '{"login":"anna","passwort":"Laterne-am-Kanal-7"}' | grep -q token || nein "Daten nach neuem Container weg"; ok "Daten bleiben beim Ersetzen des Containers"

# Automatische Updates (docker/aktualisieren.sh): eigene Kopie des Programms, GitHub durch einen Ordner ersetzt, unterschrieben mit einem Wegwerf-Schlüssel
dc down -t 5; Q=$PWD; mkdir "$T/prog"; git archive HEAD | tar -x -C "$T/prog"; cd "$T/prog"
V1=$(sed -n 's/^VERSION = "\([^"]*\)".*/\1/p' server.py)
python3 "$Q/tests/docker_update.py" vorbereiten . || nein "Probe vorbereiten"
export SB_COMPOSE="--env-file /dev/null -p $P -f docker-compose.yml -f $T/probe.yml"
dc up -d --build && gesund || nein "Start der Probe"
laeuft() { curl -fsSk --noproxy '*' https://127.0.0.1:18080/api/status | grep -q "\"version\": *\"$1\""; }
update() { python3 "$Q/tests/docker_update.py" anbieten . "$1" $2 || nein "anbieten"; docker run --rm -u 1234:1234 -v "$T/daten:/d" --entrypoint python bma-servicebuch -c 'import json,secrets; json.dump({"modus": "melden", "jetzt": secrets.token_hex(8)}, open("/d/update-wunsch.json", "w"))'; sh docker/aktualisieren.sh; }
sh docker/aktualisieren.sh && laeuft "$V1" || nein "ohne Wunsch"; ok "ohne Wunsch bleibt alles, wie es ist"
update 99.1.0 kaputt && nein "kaputte Version als Erfolg gemeldet"
gesund && laeuft "$V1" && grep -q "99.1.0 startete nicht" .update/stand.json && grep -q "\"$V1\"" server.py || { cat .update/stand.json; nein "kaputte Version nicht zurückgenommen"; }; ok "kaputte Version von selbst zurückgenommen"
post anmelden '{"login":"anna","passwort":"Laterne-am-Kanal-7"}' | grep -q token || nein "Daten nach dem Zurückholen"; ok "Daten danach noch da"
update 99.2.0 || nein "Update"
laeuft 99.2.0 && grep -q '"ok"' .update/stand.json || { cat .update/stand.json; nein "neue Version läuft nicht"; }; ok "freigegebene Version selbst eingespielt"
A=$(post anmelden '{"login":"anna","passwort":"Laterne-am-Kanal-7"}' | sed 's/.*"token": *"\([^"]*\)".*/\1/')
curl -fsSk --noproxy '*' -H "Authorization: Bearer $A" https://127.0.0.1:18080/api/update | grep -q '"einspielen": *"docker"' || nein "Anzeige am Server"; ok "Daten bleiben, der Server zeigt den Stand"
[ ! -e .update-sperre ] || nein "Sperre liegt noch da"; ok "keine Sperre übrig"
cd "$Q"
echo "Docker: alles in Ordnung"
