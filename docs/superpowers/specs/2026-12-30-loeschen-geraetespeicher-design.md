# Anhänge löschen, Papierkorb, Gerätespeicher – Entwurf (30.12.2026)

Stand: vom Auftraggeber am 30.12.2026 freigegeben, mit seiner Ergänzung „Löschung beantragen“ (Abschnitt 1a). Bilder liegen beim Auftraggeber (nicht im Repository). Grundlage: PR #163 (Punkt „Anhänge“ im Auftrag).

## Wunsch
1. Während ein Auftrag läuft, lassen sich Dokumente und Anhänge löschen. Was zum Abschluss nötig ist, muss dafür neu erstellt werden. Nach dem Abschluss wird nichts mehr gelöscht.
2. Gelöschtes liegt eine Zeit im Papierkorb, bevor es endgültig weg ist.
3. Dateien, die App und Laptop heruntergeladen haben, verschwinden nach einer Frist vom Gerät – nur dort. Einstellbar, auch je Benutzer und Gerät.

## Grundsatz
**Löschen** gilt für alle und geht in den Papierkorb. **Vom Gerät entfernen** betrifft nur die Kopie auf diesem Gerät. Beides hat eigene Wörter, eigene Stellen und eigene Einstellungen.

## Heute
- Hochgeladene Dateien liegen nach dem Löschen schon 30 Tage auf dem Server (`papierkorb_tage`, nur in `einstellungen.json`). Niemand sieht sie dort oder holt sie zurück.
- Im Programm erstellte Dokumente lassen sich nur löschen, solange sie nicht fertiggestellt sind. Gelöschte bleiben unbegrenzt in der Datenbank.
- Techniker löschen nur eigene Fotos, 24 Stunden lang. Alles andere braucht das Recht „dateien“ (Projektleiter).
- Auch in abgeschlossenen Aufträgen löscht, wer das Recht hat.
- App und Laptop laden alle Dateien ihres Umfangs und behalten sie. Eine fehlende Datei holt das Gerät beim Öffnen nach.

## Wege
**Papierkorb**
1. **Vorhandenen Löschvermerk sichtbar machen (gewählt):** Ältere Geräte verstehen ihn, es braucht keine neue Tabelle.
2. Eigene Ablage mit Kopien: doppelter Speicher und ein zweiter Abgleich.

**Gerätespeicher**
1. **Frist seit dem letzten Öffnen (gewählt):** Was man braucht, bleibt.
2. Feste Obergrenze in MB: Man weiß vorher nicht, welche Datei unterwegs fehlt.
3. Dateien nur noch auf Abruf laden: spart am meisten, bricht aber „vollständig offline nutzbar“.

## 1 Löschen im laufenden Auftrag
- **Wo:** „⋯ › Löschen“ in Auftrag › Anhänge, Schritt › Dokumente, Auftrag › Dokumente und im Dokument selbst; auch bei fertiggestellten und unterschriebenen Dokumenten. Die Rückfrage nennt Papierkorb und Frist, bei Pflichtdokumenten zusätzlich „vor dem Abschluss neu erstellen“, bei Unterschriften, dass sie neu eingeholt werden müssen.
- **Wer:** neue Angabe je Rolle und Konto „Im laufenden Auftrag löschen“: *alle*, *eigene, andere auf Antrag*, *nichts*. Ohne Angabe: alle, wer das Recht „alle Fotos, Dateien … löschen“ hat (Auslieferung: Projektleiter), sonst eigene (Techniker, Monteur); Benutzer nichts, Administrator immer alle. Der am Auftrag eingetragene Projektleiter darf in diesem Auftrag alle. „Eigene“ heißt selbst hochgeladen oder erstellt, ohne Zeitgrenze. Außerhalb von Aufträgen gelten die bisherigen Rechte samt Fotofrist weiter.
- **Laufend** ist ein Auftrag, solange er nicht abgeschlossen und nicht archiviert ist. Bei einem internen Auftrag (Wartung ohne Auftrag) und bei Vorgängen ohne Auftrag zählt der Vorgang selbst.

## 1a Löschung beantragen (Auftraggeber, 30.12.2026)
- Bei fremden Anhängen und Dokumenten steht statt „Löschen“ „Löschung beantragen“, mit freiwilligem Grund. Bis zur Entscheidung bleibt alles, wie es ist; der Eintrag trägt „Löschung beantragt“.
- **Bestätigen** kann, wer den Anhang selbst löschen dürfte: der Projektleiter oder wer ihn hochgeladen bzw. erstellt hat. Einer von beiden genügt. Bestätigen löscht in den Papierkorb, Ablehnen geht mit freiwilliger Antwort.
- Offene Anträge stehen in „Mein Bereich“ bei allen, die entscheiden können, und am Auftrag unter den Anhängen. Wer beantragt hat, sieht dort das Ergebnis und kann zurückziehen.
- Ein eigener Datensatz `loeschantrag` je Antrag; geht auch ohne Verbindung. Offene Anträge stehen als offener Punkt im Abschluss, sperren ihn aber nicht. Mit dem Abschluss verfallen sie.

## 2 Pflichtdokumente
- Wird ein fertiggestelltes Protokoll gelöscht (`PROTOKOLL_ARTEN` in `dokumenteditor.js`), vermerkt der Auftrag das in einem eigenen Feld je Dokument (`dw_<id>`: Art, Titel, Schritt, Zeit, Name).
- Schritt „Abschluss“ zeigt es oben unter „Für den Abschluss nötig“ mit „Neu erstellen“. „Auftrag abschließen“ ist so lange gesperrt, der Grund steht daneben. „Fertig melden“ bleibt möglich.
- Gibt es im selben Schritt schon ein weiteres fertiggestelltes Dokument dieser Art, fehlt nichts. Der Punkt ist erledigt, sobald es im selben Schritt wieder ein fertiggestelltes Dokument dieser Art gibt – neu erstellt oder wiederhergestellt.
- Das ist eine ausdrückliche Ausnahme von „Abschlüsse sperrt die Plausibilität nie“. Übrige offene Punkte sperren weiterhin nicht. Aufträge, in denen nie ein Protokoll erstellt wurde, sind nicht betroffen.

## 3 Nach dem Abschluss gesperrt
- Der Server lehnt das Löschen für alle ab, auch für Administratoren: Dateien am Auftrag, an seinen Schritten und Mängeln, seine Dokumente samt abgelegter PDF und seine Planstände. Die Oberfläche bietet es nicht mehr an und nennt den Grund.
- Offline gelöscht und inzwischen abgeschlossen: Der Server lehnt ab, die Datei erscheint auf dem Gerät wieder.
- Wird der Auftrag wieder geöffnet, geht Löschen wieder.

## 4 Papierkorb
- **Im Auftrag** als aufklappbarer Block unter den Anhängen: Name, Art, gelöscht wann und von wem, „endgültig weg am“, „Wiederherstellen“. Nur sichtbar, wenn etwas darin liegt.
- **Für alle Aufträge und Anlagen** unter Einstellungen › Server & Sicherung, mit „Endgültig löschen“ (nur Administrator).
- Wiederherstellen darf, wer den Eintrag löschen dürfte, und wer ihn selbst gelöscht hat. Nach dem Abschluss braucht es das Recht „dateien“.
- Frist 7, 14, 30, 60, 90 oder 180 Tage, Vorgabe 30. Sie steht unter Einstellungen › Server & Sicherung; `papierkorb_tage` bleibt der Ausgangswert.
- Nach der Frist werden Datei und Inhalt entfernt. Bei Dokumenten bleibt nur die Kennung mit Löschvermerk, damit kein Gerät sie zurückbringt.
- Durch eine neuere PDF ersetzte Fassungen erscheinen nicht im Papierkorb.

## 5 Vom Gerät entfernen (App und Laptop)
- **Regel:** Eine Datei wird vom Gerät entfernt, wenn sie so lange weder geladen noch geöffnet wurde: 7, 14, 30, 90 Tage oder nie. Vorgabe: App 30 Tage, Laptop nie.
- **Bleibt immer:** was noch nicht auf dem Server ist, vom Server abgelehnt wurde oder über den Partner (App ↔ Laptop) noch unterwegs ist. Geprüft wird unmittelbar vor dem Entfernen gegen die Dateiliste des Servers (vorhanden, nicht gelöscht, gleiche Prüfsumme). Ohne Verbindung wird nichts entfernt.
- **Bleibt nach Vorgabe:** Dateien laufender Aufträge (abschaltbar). Firmenvorlagen und Logo bleiben ebenfalls.
- **Wieder laden:** Öffnen holt die Datei vom Server und beginnt die Frist neu. Der Abgleich lädt Entferntes nicht von selbst nach. Ohne Verbindung erscheint der Hinweis aus dem Vorhaben „Pläne und Dokumente zoomen“.
- Es geht um Fotos, Pläne und Dokumente. Stammdaten und Protokolldaten bleiben; ihren Umfang regelt weiter „Datenumfang dieses Geräts“.

**Einstellungen** (Rangfolge: Gerät, dann Konto, dann Vorgabe)
- Geräte & Abgleich › Abgleich › „Speicher auf diesem Gerät“: belegter Platz, Gilt für „mein Konto“ oder „nur dieses Gerät“, Frist, „Dateien laufender Aufträge behalten“, „Jetzt aufräumen“ mit Vorschau der Menge.
- Geräte & Abgleich › Geräte: Vorgabe für alle, getrennt für App und Laptop (Recht „geraete“).
- Im Browser erscheint der Abschnitt nicht; dort liegen keine Dateien dauerhaft.

## Ältere Stände
- Älteres Gerät, neuer Server: Löschen läuft über dieselben Wege, die Sperre greift am Server. Es entfernt nichts von selbst und kennt den Papierkorb nicht. Den Vermerk `dw_` setzt deshalb der Server, wenn er fehlt.
- Neues Gerät, älterer Server: Papierkorb und Sperre fehlen dort. Deshalb zuerst den Server aktualisieren.

## Nicht enthalten
Papierkorb für Kunden, Anlagen und Vorgänge; Entfernen von Datensätzen; Löschen gesendeter E-Mails.

## Prüfung
- Reine Regeln in `web/js/loeschregeln.js` und `lib/geraetespeicher.py` mit eigenen Tests; Gleichheit der Rechte in Oberfläche und Server wie bei `rollenrechte_test.mjs`.
- Server: Löschen je Rolle, Sperre nach Abschluss, Wiederherstellen, endgültiges Löschen, Sicht. Gerät: nicht hochgeladene Datei bleibt, Entferntes kommt nur beim Öffnen zurück, abgelehntes Löschen.
- Browser: PC und Handy, danach Design-Critique, Design-Review und Accessibility-Review der Oberfläche.
