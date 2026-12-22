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
sh "$R" --deinstallieren </dev/null
[ ! -d /opt/bma-servicebuch ] && [ "$(lies)" = eins ] && ! antwort $P 2>/dev/null && ja "Deinstallation lässt die Daten stehen" || nein "Deinstallation lässt die Daten stehen"
# Übernahme aus einem ZIP-Ordner
mkdir "$T/zip"; mv $O/daten "$T/zip/daten"; rm -rf $O; echo '{"port": 8090, "daten": "daten"}' > "$T/zip/einstellungen.json"
sh "$R" --ja --uebernehmen "$T/zip" </dev/null || nein "Übernahme"
antwort 8090 && [ "$(lies)" = eins ] && [ -f "$T/zip/daten/servicebuch.db" ] && ja "Übernahme aus dem ZIP-Ordner, Original bleibt" || nein "Übernahme aus dem ZIP-Ordner, Original bleibt"
sh "$R" --deinstallieren </dev/null; rm -rf "$T"
echo "Linux-Installation: alles bestanden"
