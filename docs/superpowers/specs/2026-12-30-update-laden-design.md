# Update laden: Anzeige, Abbruch, Ursache (30.12.2026)

**Auftrag:** Timon hat in der App auf „Laden“ getippt. Es war nicht zu erkennen, ob geladen wird, der Knopf war weiter da, danach stand dort „GitHub ist nicht erreichbar“.

## Befund (nachgestellt)
| Beobachtung | Ursache |
|---|---|
| Knopf „Laden“ erscheint wieder | „Laden“ ruft zuerst `update.json` erneut ab. Die Antwort an die Oberfläche kommt nach höchstens 8 s, der Zustand heißt dann noch „verfügbar“. Nur bei „lädt“ fragt die Oberfläche nach. |
| zweites Tippen | kein zweiter Lauf (Sperre), aber auch keine Rückmeldung |
| „GitHub ist nicht erreichbar“ | eine Meldung für jeden Netzfehler: kein Internet, Zeitüberschreitung, Zertifikat |
| Abriss nach 20 MB | alles verworfen, nächster Versuch frühestens nach 1 bis 1,5 Stunden und von vorn |
| App beim Laden beendet | bleibt bis zum nächsten Durchlauf auf „wird geladen“ stehen |

Welche Netzstörung es bei Timon war, ist nicht mehr feststellbar.

## Wege
1. **Nur die Anzeige verbessern:** klein, Abrisse blieben teuer.
2. **Android-Dienst DownloadManager:** lädt auch bei beendeter App. Gälte nur für Android, bräuchte einen zweiten Weg für Laptops und eine neue Hülle, die Updates erst nach einer Installation von Hand bekäme.
3. **Eigenes Laden, das fortsetzt (gewählt):** ein Weg für App und Laptop, ohne neue Hülle. Geht weiter, sobald die App wieder läuft.

## Verhalten
- Ab dem ersten Tippen steht dort der Fortschritt: „Verbindung zu GitHub …“, „18,2 von 43,8 MB geladen“, „wird geprüft“. Solange gibt es keinen Knopf zum Laden. Das gilt gleich in Popup, Karte und Einstellungen. Das Popup bleibt beim Laden offen und bietet danach „Jetzt installieren“ an; schließen stört das Laden nicht.
- Vor dem Laden steht die Größe am Knopf.
- Reißt die Verbindung ab, versucht es das Programm mehrmals kurz hintereinander, danach nach 5, 10, 20, 40 und 60 Minuten. Es geht ab der Abbruchstelle weiter, auch nach einem Neustart. Ein mit „Laden“ begonnenes Laden setzt sich auch bei „nur melden“ und über mobile Daten fort.
- Der Knopf heißt nach einem Abriss „Weiterladen“ und die schon geladene Menge steht daneben.
- Meldungen nennen die Ursache: kein Internet, Zeitüberschreitung, Zertifikat oder Uhrzeit, Begrenzung durch GitHub, Störung bei GitHub, Speicher voll.

## Sicherheit
Unverändert: Unterschrift, Größe und SHA-256 gelten für die ganze Datei, egal in wie vielen Teilen sie kam. Stimmt sie nicht, wird alles gelöscht. Server, `.run`, MSI-Dienst und Docker laden wie bisher ohne Fortsetzen: Dort darf kein Rest zwischen zwei Läufen liegen.

## Nicht enthalten
Laden bei beendeter App; ein Knopf zum Abbrechen.
