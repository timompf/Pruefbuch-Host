# Updates freigeben

Geräte melden nur Versionen, deren `update.json` unterschrieben ist. Unterschrieben wird nach dem Klick des Repository-Besitzers.

## Je Version
1. Release wie bisher: Release-Pull-Request zusammenführen, warten, bis ZIP, MSI, Flatpak, `.run` und die APK (pruefbuch-android) fertig sind.
2. Version prüfen.
3. GitHub › Actions › „Release Hauptprogramm“ › oberster Lauf › **Review deployments** › `freigabe` › **Approve and deploy**.

Ohne Freigabe erfährt kein Gerät von der Version. Nicht freigeben: **Reject**, Fehler beheben, neue Versionsnummer. Eine freigegebene Version wird nie überschrieben; jede Änderung braucht eine neue Nummer.

**Zurückziehen:** am Release `update.json` löschen. Wer noch nicht aktualisiert hat, bekommt die Version nicht mehr. Danach eine Korrektur mit höherer Nummer freigeben.

## Einmalig einrichten (Repository-Besitzer)
1. Schlüssel auf dem eigenen Rechner erzeugen, außerhalb jedes Repositorys: `sh tools/update_schluessel.sh ~/servicebuch-schluessel`
2. Die beiden ausgegebenen Zeilen „Öffentlich …“ in `lib/aktualisierung.py` bei `SCHLUESSEL` eintragen (Pull Request). Sie dürfen bekannt sein.
3. GitHub › Settings › Environments › **New environment** `freigabe`:
   - **Required reviewers:** nur der Besitzer
   - **Allow administrators to bypass:** aus
   - **Deployment branches and tags:** Selected branches › nur `main`
   - **Environment secrets:** `UPDATE_SCHLUESSEL` = ganzer Inhalt von `aktiv.geheim`. **Nicht** als Repository-Secret anlegen, sonst erreicht ihn jeder Ablauf.
4. `aktiv.geheim` und `reserve.geheim` offline sichern (z. B. verschlüsselter USB-Stick), danach vom Rechner löschen. Nie in Chat, Mail oder Repository.
5. Zwei-Faktor-Anmeldung für alle Konten mit Schreibrecht. Wer das Besitzerkonto übernimmt, kann auch freigeben.

## Schlüssel bekannt geworden
1. Secret in der Umgebung `freigabe` durch `reserve.geheim` ersetzen; das gestohlene Release bzw. dessen `update.json` löschen.
2. Neues Paar erzeugen, in `SCHLUESSEL` den alten aktiven Schlüssel entfernen, den neuen als Reserve eintragen, neue Version freigeben. Sie ist mit der Reserve unterschrieben, die alle Geräte schon kennen.
3. Geräte, die noch nicht aktualisiert haben, vertrauen dem alten Schlüssel weiter: Update dort anstoßen.
