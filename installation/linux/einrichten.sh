#!/bin/sh
# BMA Servicebuch – Server unter Linux einrichten (läuft aus der .run-Datei, siehe kopf.sh). Braucht systemd und Python ab 3.11.
set -eu
umask 022
PROG=/opt/bma-servicebuch
ORDNER=/var/lib/bma-servicebuch
NUTZER=bma-servicebuch
DIENST=bma-servicebuch.service
UNIT=/etc/systemd/system/$DIENST
ABLAGE=/var/lib/bma-servicebuch-update    # nur root schreibt: geladene Updates und ihr Ergebnis (einspielen.py)
UPD=bma-servicebuch-update
PORT="" VON="" FIREWALL="" JA=0 TUN=installieren

hilfe() {
  cat <<EOT
BMA Servicebuch – Server für Linux
  sudo sh DATEI.run                       installieren oder aktualisieren (fragt nach)
    --ja                                  ohne Rückfragen
    --port 8080                           Port der Oberfläche
    --uebernehmen ORDNER                  Daten eines bisherigen ZIP-Ordners übernehmen (Original bleibt)
    --firewall                            Ports in ufw bzw. firewalld freigeben
  sudo sh DATEI.run --deinstallieren      Programm entfernen, Daten bleiben
Für Laptops (offline) gibt es das Flatpak-Paket.
EOT
}
ende() { echo "FEHLER: $*" >&2; exit 1; }
frage() { [ "$JA" = 1 ] && return 1; printf '%s [j/N] ' "$1"; read -r a </dev/tty || return 1; case "$a" in j|J|ja|Ja) return 0;; *) return 1;; esac; }

while [ $# -gt 0 ]; do
  case "$1" in
    --ja) JA=1;;
    --firewall) FIREWALL=1;;
    --port|--uebernehmen) [ $# -ge 2 ] || ende "$1 braucht eine Angabe."
      if [ "$1" = --port ]; then PORT=$2; else VON=$2; fi; shift;;
    --deinstallieren) TUN=deinstallieren;;
    -h|--help|--hilfe) hilfe; exit 0;;
    *) hilfe >&2; ende "Unbekannte Angabe: $1";;
  esac
  shift
done
case "$PORT" in *[!0-9]*) ende "Der Port muss eine Zahl sein.";; esac
[ -z "$PORT" ] || { [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ]; } || ende "Der Port muss zwischen 1024 und 65535 liegen."

[ "$(id -u)" = 0 ] || ende "Bitte mit sudo starten."
[ -d /run/systemd/system ] || ende "Dieses System nutzt kein systemd. Bitte das ZIP oder Docker verwenden (LIES MICH.txt)."

if [ "$TUN" = deinstallieren ]; then
  systemctl disable --now "$DIENST" 2>/dev/null || true
  systemctl disable --now "$UPD.timer" 2>/dev/null || true
  rm -f "$UNIT" "/etc/systemd/system/$UPD.service" "/etc/systemd/system/$UPD.timer"; systemctl daemon-reload
  rm -rf "$PROG" "$PROG.alt" "$PROG.neu" "$ABLAGE"
  echo "Das Programm ist entfernt. Die Daten liegen weiter unter $ORDNER."
  exit 0
fi

PY=""
for p in python3 python3.14 python3.13 python3.12 python3.11; do
  p=$(command -v "$p" 2>/dev/null) || continue
  "$p" -c 'import sys, ssl, sqlite3; sys.exit(sys.version_info < (3, 11))' 2>/dev/null && { PY=$p; break; }
done
[ -n "$PY" ] || ende "Python ab 3.11 fehlt. Bitte über die Paketverwaltung installieren (Paket python3 bzw. python)."
HIER=$(cd "$(dirname "$0")" && pwd)
inst() { "$PY" -I "$HIER/programm/installiert.py" "$@"; }
# Schreibzugriffe im Datenordner als Dienstkonto: Der Ordner gehört dem Dienst, root dürfte dort in untergeschobene Verweise schreiben (automatische Updates).
# als_dienst PROGRAMMORDNER …
als_dienst() {   # Kontowechsel mit Python: runuser fehlt auf sehr kleinen Systemen (z. B. Fedora ohne util-linux)
  d=$1; shift
  "$PY" -I -c 'import os, pwd, sys
k = pwd.getpwnam(sys.argv[1]); os.initgroups(k.pw_name, k.pw_gid); os.setgid(k.pw_gid); os.setuid(k.pw_uid)
os.environ["HOME"] = k.pw_dir; os.execv(sys.executable, [sys.executable, "-I"] + sys.argv[2:])' "$NUTZER" "$d/installiert.py" "$@"
}
einrichten() { if [ -n "$VON" ]; then inst einrichten "$@"; else als_dienst "$PROG.neu" einrichten "$@"; fi; }

inst darf --ordner "$ORDNER" || ende "Es ist schon eine neuere Version installiert."
NEU=1; [ -f "$ORDNER/einstellungen.json" ] && NEU=0
if [ "$NEU" = 1 ]; then
  if [ "$JA" = 0 ] && [ -z "$VON" ]; then
    printf 'Ordner eines bisherigen Servicebuchs übernehmen (leer = neu beginnen): '; read -r VON </dev/tty || VON=""
  fi
  P=${PORT:-8080}
  if [ -z "$VON" ] || [ -n "$PORT" ]; then
    "$PY" -c 'import socket,sys; s=socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("0.0.0.0", int(sys.argv[1])))' "$P" 2>/dev/null \
      || ende "Port $P ist belegt. Bitte das andere Programm beenden oder mit --port einen anderen Port wählen."
  fi
elif [ -n "$VON" ]; then
  ende "Es sind schon Daten vorhanden ($ORDNER). --uebernehmen geht nur bei der ersten Installation."
fi

getent passwd "$NUTZER" >/dev/null || useradd --system --user-group --home-dir "$ORDNER" --no-create-home --shell "$(command -v nologin || echo /bin/false)" "$NUTZER"
install -d -m 700 -o "$NUTZER" -g "$NUTZER" "$ORDNER"
install -d -m 755 -o root -g root "$ABLAGE"

rm -rf "$PROG.neu"
mkdir -p "$PROG.neu"
cp -R "$HIER/programm/." "$PROG.neu/"
chown -R root:root "$PROG.neu"; chmod -R u=rwX,go=rX "$PROG.neu"
cat > "$PROG.neu/admin-passwort" <<EOT
#!/bin/sh
# Administrator anlegen oder Passwort neu setzen: sudo $PROG/admin-passwort
exec runuser -u $NUTZER -- "$PY" -I $PROG/installiert.py admin --ordner $ORDNER
EOT
chmod 755 "$PROG.neu/admin-passwort"

if ! ( umask 077; einrichten --ordner "$ORDNER" ${PORT:+--port "$PORT"} ${VON:+--von "$VON"} ); then
  rm -rf "$PROG.neu"; ende "Die Einrichtung wurde abgebrochen."
fi
chown -R "$NUTZER:$NUTZER" "$ORDNER"; chmod -R go= "$ORDNER"

HATTE=0; [ -d "$PROG" ] && [ -f "$UNIT" ] && HATTE=1
systemctl stop "$DIENST" 2>/dev/null || true
rm -rf "$PROG.alt"
if [ "$HATTE" = 1 ]; then cp "$UNIT" "$PROG.neu/dienst.vorher"; fi
[ -d "$PROG" ] && mv "$PROG" "$PROG.alt"
mv "$PROG.neu" "$PROG"
sed "s|@PYTHON@|$PY|" "$HIER/$DIENST" > "$UNIT"; chmod 644 "$UNIT"
command -v restorecon >/dev/null 2>&1 && restorecon -R "$PROG" "$ORDNER" "$UNIT" >/dev/null 2>&1 || true
systemctl daemon-reload
PORT=$("$PY" -c 'import json,sys; print(int(json.load(open(sys.argv[1], encoding="utf-8")).get("port", 8080)))' "$ORDNER/einstellungen.json")

if ! { systemctl enable "$DIENST" >/dev/null 2>&1 && systemctl restart "$DIENST" && inst warten --port "$PORT"; }; then
  echo "Der Server antwortet nicht. Letzte Meldungen:" >&2
  journalctl -u "$DIENST" -n 20 --no-pager >&2 || true
  systemctl stop "$DIENST" 2>/dev/null || true
  if [ "$HATTE" = 1 ]; then
    ( umask 077; als_dienst "$PROG" zurueck --ordner "$ORDNER" ) || true
    chown -R "$NUTZER:$NUTZER" "$ORDNER"
    cp "$PROG/dienst.vorher" "$UNIT"
    rm -rf "$PROG"; mv "$PROG.alt" "$PROG"
    systemctl daemon-reload; systemctl restart "$DIENST" || true
    ende "Das Update ist gescheitert. Die bisherige Version samt Daten ist wieder da."
  fi
  ende "Der Server startet nicht. Einzelheiten: journalctl -u $DIENST"
fi
rm -rf "$PROG.alt" "$PROG/dienst.vorher"

# Automatische Updates: eigene Aufgabe als root, der Dienst selbst bekommt keine Rechte. Den laufenden Durchlauf (dieses Update) nicht neu starten.
sed "s|@PYTHON@|$PY|" "$HIER/$UPD.service" > "/etc/systemd/system/$UPD.service"; cp "$HIER/$UPD.timer" "/etc/systemd/system/$UPD.timer"
chmod 644 "/etc/systemd/system/$UPD.service" "/etc/systemd/system/$UPD.timer"
command -v restorecon >/dev/null 2>&1 && restorecon -R "$ABLAGE" "/etc/systemd/system/$UPD.service" "/etc/systemd/system/$UPD.timer" >/dev/null 2>&1 || true
systemctl daemon-reload
systemctl enable --now "$UPD.timer" >/dev/null 2>&1 || echo "Hinweis: Automatische Updates ließen sich nicht einschalten (systemctl status $UPD.timer)." >&2

HPORT=$("$PY" -c 'import json,sys; print(int(json.load(open(sys.argv[1], encoding="utf-8")).get("https_port", 8443) or 0))' "$ORDNER/einstellungen.json")
FW=""
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then FW=ufw
elif command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then FW=firewalld; fi
if [ -n "$FW" ]; then
  if [ -n "$FIREWALL" ] || { [ "$NEU" = 1 ] && frage "Andere Geräte im Netz sollen den Server erreichen: Ports $PORT und $HPORT in $FW freigeben?"; }; then
    for p in "$PORT" "$HPORT"; do
      [ "$p" = 0 ] && continue
      if [ "$FW" = ufw ]; then ufw allow "$p/tcp" >/dev/null; else firewall-cmd --quiet --permanent --add-port="$p/tcp"; firewall-cmd --quiet --add-port="$p/tcp"; fi
    done
  else
    echo "Firewall ($FW) unverändert. Freigeben: Ports $PORT und $HPORT (TCP)."
  fi
fi
echo
echo "Fertig: Der Server läuft und startet bei jedem Hochfahren."
echo "  Oberfläche:  http://localhost:$PORT   (andere Geräte: https://$(uname -n):$PORT)"
echo "  Daten:       $ORDNER   (in die Datensicherung aufnehmen)"
[ "$NEU" = 1 ] && [ -z "$VON" ] && echo "  Im Browser zuerst den Administrator anlegen – am besten sofort."
exit 0
