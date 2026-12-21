## Was ändert sich?
<!-- kurz, in ganzen Sätzen: was der Benutzer danach anders sieht oder tun kann -->

## Grundlage
<!-- Lastenheft/Spec/Plan unter docs/superpowers/…, Issue-Nummer oder Aufgabe aus docs/TODO.md -->

## Prüfung
- [ ] `bash tests/alle.sh` grün (bei Änderungen an der Oberfläche auch `bash tests/alle.sh --browser`)
- [ ] neue/geänderte Funktionen haben Tests (zuerst rot, dann grün)
- [ ] `AENDERUNGEN.md` unter „Unveröffentlicht“ ergänzt
- [ ] Versionsnummer **nicht** geändert (macht nur der Release-Pull-Request)
- [ ] keine Kundendaten, Kennwörter, Schlüssel, Tokens oder Dateien aus „Fachwissen“ im Commit (Repository ist öffentlich; `tests/vertraulich_test.py` grün)
