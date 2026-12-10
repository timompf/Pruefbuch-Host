#!/bin/bash
# Alle Tests des Hauptprogramms – dieselben wie in GitHub Actions (Pull Request und main).
# Aufruf: bash tests/alle.sh            → Node- und Servertests (wenige Minuten)
#         bash tests/alle.sh --browser  → zusätzlich alle Browsertests (Chrome unter /usr/bin/google-chrome, Python-Paket playwright)
# Ausgabe je Test in tests/ergebnisse/<name>.log; Ende mit Exit-Code 1, wenn ein Test fehlschlägt.
cd "$(dirname "$0")/.." || exit 2
mkdir -p tests/ergebnisse; fehl=0
lauf() { local n="$1"; shift; if "$@" > "tests/ergebnisse/$n.log" 2>&1; then echo "ok      $n"; else echo "FEHLER  $n (siehe tests/ergebnisse/$n.log)"; fehl=1; fi; }
for f in tests/*_test.mjs; do lauf "$(basename "$f" .mjs)" node "$f"; done
for f in server_test server_test_v14 server_test_v16 server_test_v18 server_test_v19 kopplung_test sicherheit_test; do [ -f "tests/$f.py" ] && lauf "$f" python3 "tests/$f.py"; done
if [ "$1" = "--browser" ]; then
  python3 tests/testlisten_erzeugen.py > tests/ergebnisse/testlisten.log 2>&1
  for f in tests/browser_*.py; do n=$(basename "$f" .py)
    if grep -q "ibn_helfer\|Umgebung" "$f"; then lauf "$n" python3 "$f"; else lauf "$n" python3 tests/mit_server.py "$f"; fi
  done
fi
exit $fehl
