#!/bin/bash
# Prüft die Linux-Installationsdatei auf einem Rechner mit systemd (als root): installieren, Update, gescheitertes Update, Deinstallation, Übernahme.
# Aufruf: bash tests/installation_linux.sh DATEI.run     – NUR auf Wegwerf-Rechnern (GitHub Actions), entfernt /var/lib/bma-servicebuch!
set -euo pipefail
R=$1; O=/var/lib/bma-servicebuch; P=8080
ja() { echo "  ok  $1"; }
nein() { echo "  FEHLER $1"; journalctl -u bma-servicebuch -n 40 --no-pager || true; dmesg 2>/dev/null | grep -iE 'seccomp|type=1326|segfault|trap' | tail -5 || true; exit 1; }
antwort() { curl -fsS --max-time 5 "http://127.0.0.1:$1/api/status" >/dev/null; }
[ -n "${CI:-}" ] || nein "nur in GitHub Actions"
PY=$(command -v python3); T=$(mktemp -d)
sh "$R" --ja </dev/null || nein "Installation"
antwort $P && ja "Server antwortet" || nein "Server antwortet"
[ "$(systemctl is-enabled bma-servicebuch)" = enabled ] && ja "startet beim Hochfahren" || nein "startet beim Hochfahren"
[ "$(stat -c '%U %a' $O)" = "bma-servicebuch 700" ] && ja "Datenordner nur für das Dienstkonto" || nein "Datenordner nur für das Dienstkonto"
[ "$(ps -o user:20= -p "$(systemctl show -p MainPID --value bma-servicebuch)" | tr -d ' ')" = bma-servicebuch ] && ja "läuft nicht als root" || nein "läuft nicht als root"
curl -fsS "http://127.0.0.1:$P/" | grep -qi "<html" && ja "Oberfläche wird ausgeliefert" || nein "Oberfläche wird ausgeliefert"
[ -f $O/daten/zertifikat/server.crt ] && ja "https-Zertifikat erzeugt" || nein "https-Zertifikat erzeugt"
"$PY" "$(dirname "$0")/installation_pdf.py" $P || nein "PDF aus dem Dienst"
# Markierung in der Datenbank übersteht Update und Deinstallation
mark() { "$PY" -c "import sqlite3,sys;c=sqlite3.connect('$O/daten/servicebuch.db');c.execute(\"INSERT OR REPLACE INTO meta VALUES('probe',?)\",(sys.argv[1],));c.commit()" "$1"; }
lies() { "$PY" -c "import sqlite3;print(sqlite3.connect('$O/daten/servicebuch.db').execute(\"SELECT v FROM meta WHERE k='probe'\").fetchone()[0])"; }
mark eins
# Archiv auspacken, um andere Versionen nachzustellen
N=$(awk '/^__ARCHIV__$/ { print NR + 1; exit }' "$R"); mkdir "$T/neu"; tail -n +"$N" "$R" | tar xz -C "$T/neu"
sed -i 's/^VERSION = ".*"/VERSION = "99.0.0"/' "$T/neu/programm/server.py"
cp -R "$T/neu" "$T/kaputt"; sed -i 's/^VERSION = ".*"/VERSION = "99.1.0"/' "$T/kaputt/programm/server.py"
echo 'def main(): raise SystemExit("absichtlich kaputt")' >> "$T/kaputt/programm/server.py"
sed -i '/^if __name__ == "__main__":/,/^    main()/d' "$T/kaputt/programm/server.py"
sh "$T/neu/einrichten.sh" --ja </dev/null || nein "Update"
antwort $P && [ "$(lies)" = eins ] && grep -q 99.0.0 $O/installation.json && ja "Update behält die Daten" || nein "Update behält die Daten"
ls $O/vor-update/*.db >/dev/null && ja "Datenbank vor dem Update gesichert" || nein "Datenbank vor dem Update gesichert"
if sh "$T/kaputt/einrichten.sh" --ja </dev/null; then nein "kaputtes Update müsste scheitern"; fi
sleep 3; antwort $P && [ "$(lies)" = eins ] && grep -q 'VERSION = "99.0.0"' /opt/bma-servicebuch/server.py && ja "gescheitertes Update: alte Version läuft wieder" || nein "gescheitertes Update: alte Version läuft wieder"
if sh "$R" --ja </dev/null; then nein "ältere Version müsste abgelehnt werden"; fi
antwort $P && ja "ältere Version abgelehnt, Server läuft weiter" || nein "ältere Version abgelehnt, Server läuft weiter"
# Automatische Updates: GitHub ist durch einen Ordner ersetzt, unterschrieben wird mit einem Wegwerf-Schlüssel (installation_update.py)
systemctl is-active -q bma-servicebuch-update.timer && ja "Update-Aufgabe eingeschaltet" || nein "Update-Aufgabe eingeschaltet"
S=/var/lib/bma-servicebuch-update; NETZ=/var/lib/bma-probe-netz      # nicht in /tmp: Die Aufgabe hat ein eigenes (PrivateTmp)
[ "$(stat -c '%U %a' $S)" = "root 755" ] && ja "Ablage der Updates gehört root" || nein "Ablage der Updates gehört root"
systemctl stop bma-servicebuch-update.timer
H="$(dirname "$0")/installation_update.py"
update() { "$PY" "$H" wunsch "$O"; systemctl start bma-servicebuch-update.service || true; }
"$PY" "$H" anbieten "$T/kaputt" 99.1.0 "$NETZ" "$R"
# Ein übernommener Dienst legt Verweise aus: root darf dort nichts schreiben
echo unberuehrt > /etc/bma-probe; ln -s /etc/bma-probe $O/einstellungen.json.neu; ln -s /etc/bma-probe $O/installation.json.neu
update; sleep 2
grep -q '"gescheitert": "99.1.0"' $S/stand.json || { cat $S/stand.json; journalctl -u bma-servicebuch-update -n 40 --no-pager; nein "Setup lief mit den Verweisen"; }
[ "$(cat /etc/bma-probe)" = unberuehrt ] && ja "untergeschobene Verweise werden nicht mit root-Rechten beschrieben" || nein "untergeschobene Verweise werden nicht mit root-Rechten beschrieben"
grep -q 'VERSION = "99.0.0"' /opt/bma-servicebuch/server.py && antwort $P && ja "… und die bisherige Version läuft weiter" || nein "… und die bisherige Version läuft weiter"
rm -f $O/einstellungen.json.neu $O/installation.json.neu /etc/bma-probe
update; sleep 3
grep -q '"fehler"' $S/stand.json && grep -q '"gescheitert": "99.1.0"' $S/stand.json && journalctl -u bma-servicebuch-update --no-pager | grep -q "bisherige Version samt Daten ist wieder da" && antwort $P && [ "$(lies)" = eins ] && grep -q 'VERSION = "99.0.0"' /opt/bma-servicebuch/server.py && ja "kaputte Version von selbst zurückgenommen" || { cat $S/stand.json; nein "kaputte Version von selbst zurückgenommen"; }
"$PY" "$H" anbieten "$T/neu" 99.2.0 "$NETZ" "$R"
echo x >> "$NETZ/BMA-Servicebuch-Server-99.2.0-linux-x86_64.run"; update
grep -q "stimmt nicht" $S/stand.json && grep -q 'VERSION = "99.0.0"' /opt/bma-servicebuch/server.py && ja "veränderte Datei nicht eingespielt" || nein "veränderte Datei nicht eingespielt"
"$PY" "$H" anbieten "$T/neu" 99.2.0 "$NETZ" "$R"; update
antwort $P && [ "$(lies)" = eins ] && grep -q 'VERSION = "99.2.0"' /opt/bma-servicebuch/server.py && grep -q '"ok"' $S/stand.json && ja "freigegebene Version selbst eingespielt" || { cat $S/stand.json; journalctl -u bma-servicebuch-update -n 40 --no-pager; nein "freigegebene Version selbst eingespielt"; }
[ ! -e $S/laden ] && ja "geladene Datei wieder gelöscht" || nein "geladene Datei wieder gelöscht"
sh "$R" --deinstallieren </dev/null
[ ! -e /etc/systemd/system/bma-servicebuch-update.timer ] && [ ! -e $S ] && ja "Deinstallation entfernt die Update-Aufgabe" || nein "Deinstallation entfernt die Update-Aufgabe"
[ ! -d /opt/bma-servicebuch ] && [ "$(lies)" = eins ] && ! antwort $P 2>/dev/null && ja "Deinstallation lässt die Daten stehen" || nein "Deinstallation lässt die Daten stehen"
# Übernahme aus einem ZIP-Ordner
mkdir "$T/zip"; mv $O/daten "$T/zip/daten"; rm -rf $O; echo '{"port": 8090, "daten": "daten"}' > "$T/zip/einstellungen.json"
sh "$R" --ja --uebernehmen "$T/zip" </dev/null || nein "Übernahme"
antwort 8090 && [ "$(lies)" = eins ] && [ -f "$T/zip/daten/servicebuch.db" ] && ja "Übernahme aus dem ZIP-Ordner, Original bleibt" || nein "Übernahme aus dem ZIP-Ordner, Original bleibt"
sh "$R" --deinstallieren </dev/null; rm -rf "$T" "$NETZ"
echo "Linux-Installation: alles bestanden"
