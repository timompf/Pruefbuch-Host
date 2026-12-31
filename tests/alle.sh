#!/bin/bash
# Alle Tests des Hauptprogramms – dieselben wie in GitHub Actions (Pull Request und main).
# Aufruf: bash tests/alle.sh            → Node- und Servertests (wenige Minuten)
#         bash tests/alle.sh --browser  → zusätzlich alle Browsertests (Chrome unter /usr/bin/google-chrome, Python-Paket playwright)
#         bash tests/alle.sh --nur-browser → nur die Browsertests (GitHub Actions: die übrigen laufen dort schon im Schritt davor)
#         PARALLEL=2 bash tests/alle.sh --browser → Browsertests zu zweit gleichzeitig (jeder Test hat eigenen Server, Port und Datenordner); Ausgabe in fester Reihenfolge
# Ausgabe je Test in tests/ergebnisse/<name>.log; Ende mit Exit-Code 1, wenn ein Test fehlschlägt.
cd "$(dirname "$0")/.." || exit 2
mkdir -p tests/ergebnisse; rm -f tests/ergebnisse/*.1.log; fehl=0; wackelig=""
lauf() { local n="$1"; shift; if "$@" > "tests/ergebnisse/$n.log" 2>&1; then echo "ok      $n"; else echo "FEHLER  $n (siehe tests/ergebnisse/$n.log)"; tail -n 25 "tests/ergebnisse/$n.log" | sed "s/^/   | /"; fehl=1; fi; }
# Browser- und Kopplungstests: bei Fehler einmal wiederholen (abschalten: WIEDERHOLEN=0) (langsame Rechner, z. B. GitHub Actions); der erste Lauf bleibt als <name>.1.log
lauf2() { local n="$1"; shift; [ "${WIEDERHOLEN:-1}" = 0 ] && { lauf "$n" "$@"; return; }; if "$@" > "tests/ergebnisse/$n.log" 2>&1; then echo "ok      $n"; return; fi
  mv "tests/ergebnisse/$n.log" "tests/ergebnisse/$n.1.log"
  if "$@" > "tests/ergebnisse/$n.log" 2>&1; then echo "ok      $n (erst im 2. Versuch – wackelig, siehe tests/ergebnisse/$n.1.log)"; wackelig="$wackelig $n"; else echo "FEHLER  $n (siehe tests/ergebnisse/$n.log)"; tail -n 25 "tests/ergebnisse/$n.log" | sed "s/^/   | /"; fehl=1; fi; }
NUR_BROWSER=0; [ "$1" = "--nur-browser" ] && { NUR_BROWSER=1; set -- --browser; }
if [ "$NUR_BROWSER" = 0 ]; then
for f in tests/*_test.mjs; do lauf "$(basename "$f" .mjs)" node "$f"; done
for f in server_test server_test_v14 server_test_v16 server_test_pdf_laden server_test_v18 server_test_v19 server_test_kette server_test_notiz_intern server_test_personen server_test_vorort server_test_wiederherstellen server_test_sicht server_test_listen server_test_abschluss server_test_dokumente server_test_rollenrechte server_test_rollenrechte3 server_test_notdienst server_test_konflikte_marken server_test_verbindung vorgaenger_test revision2_test partner_regeln_test sicherheit_test vertraulich_test zertifikat_test importe_inspire_test abgleichtakt_test installation_test installation_fenster_test docker_start_test aktualisierung_test einspielen_test geraetupdate_test docker_update_test server_test_update server_test_zipupdate server_test_zuweisung sperrfrist_test server_test_eingaben server_test_anmeldung server_test_datenmenge importe_mdb_test server_test_betrieb server_test_sitzung server_test_mailgeheim server_test_dateirechte importe_grenzen_test server_test_sicherung_ziel server_test_mailpostfach protokoll_test server_test_protokoll anmeldeschutz_test passwortregeln_test server_test_anmeldeschutz hintergrund_test server_test_anhaenge server_test_loeschen geraetespeicher_test archiv_test server_test_archiv server_test_wiederaufnahme server_test_abschlussanfrage server_test_termine server_test_neue_abgelehnt server_test_abgelehnt_rest server_test_loeschen_plan; do [ -f "tests/$f.py" ] && lauf "$f" python3 "tests/$f.py"; done
[ -f tests/kopplung_test.py ] && lauf2 kopplung_test python3 tests/kopplung_test.py
[ -f tests/partner_test.py ] && lauf2 partner_test python3 tests/partner_test.py
fi
browser() { local f="$1" n; n=$(basename "$f" .py)
  if grep -q "ibn_helfer\|Umgebung" "$f"; then lauf2 "$n" python3 "$f"; else lauf2 "$n" python3 tests/mit_server.py "$f"; fi; }
if [ "$1" = "--browser" ]; then
  python3 tests/testlisten_erzeugen.py > tests/ergebnisse/testlisten.log 2>&1
  if [ "${PARALLEL:-1}" -le 1 ]; then
    for f in tests/browser_*.py; do browser "$f"; done
  else
    # Parallel: die längsten Tests zuerst (bessere Auslastung); jedes Ergebnis landet in <name>.stand und wird danach in fester Reihenfolge ausgegeben.
    # Tests mit Zeitmessung (ALLEIN, z. B. „Vorschau von 3 000 Zeilen in < 5 s“) laufen danach allein – parallel teilten sie sich den Prozessor und wackelten.
    ALLEIN="browser_import"
    rm -f tests/ergebnisse/*.stand
    for f in tests/browser_ueberlappung.py tests/browser_layout.py $(ls tests/browser_*.py | grep -v "browser_ueberlappung\.py\|browser_layout\.py"); do
      echo " $ALLEIN " | grep -q " $(basename "$f" .py) " && continue
      [ -f "$f" ] || continue
      while [ "$(jobs -rp | wc -l)" -ge "$PARALLEL" ]; do wait -n; done
      ( fehl=0; wackelig=""; browser "$f" > "tests/ergebnisse/$(basename "$f" .py).stand" ) &
    done
    wait
    for n in $ALLEIN; do [ -f "tests/$n.py" ] && ( fehl=0; wackelig=""; browser "tests/$n.py" > "tests/ergebnisse/$n.stand" ); done
    for f in tests/browser_*.py; do st="tests/ergebnisse/$(basename "$f" .py).stand"; cat "$st"
      grep -q "^FEHLER" "$st" && fehl=1; grep -q "wackelig" "$st" && wackelig="$wackelig $(basename "$f" .py)"; done
    rm -f tests/ergebnisse/*.stand
  fi
fi
[ -n "$wackelig" ] && echo "WACKELIG (erst im 2. Versuch grün, bitte im Pull Request nennen):$wackelig"
exit $fehl
