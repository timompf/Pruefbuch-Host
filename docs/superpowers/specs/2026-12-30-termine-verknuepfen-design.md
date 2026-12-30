# Termine von Aufträgen lösen und verknüpfen

Stand 30.12.2026, 16:42 Uhr beauftragt. **Freigegeben 30.12.2026, 17:22 Uhr.** Plan: `../plans/2026-12-30-termine-verknuepfen.md`. ● = Vorschlag dieses Entwurfs. Baut auf `2026-12-30-termine-mehrtaegig-design.md` auf und ersetzt dort „Mehrere Arten“ (`weitereArten`).

## Vorgabe
- Im Termin steht, dass am selben Tag beim selben Objekt oder an derselben Anlage z. B. eine Wartung und ein Auftrag gemacht werden. Was nicht zum Auftrag gehört, taucht im Auftrag nicht auf.
- Ein Termin beim Objekt kann mehrere Anlagen haben.
- Termin und Auftrag sind eigenständig und verknüpft. Ein Termin aus dem Auftrag ist nur eine Verknüpfung, weitere lassen sich ergänzen.
- Ein Termin-Fenster für alle Stellen, je nach Stelle vorausgefüllt.

## Nicht Teil davon
Ein Termin bei mehreren Objekten, Fahrtplanung, eigene Uhrzeit je Arbeit, Kalender des Handys.

## Wege
1. **Ein Termin mit einer Liste von Arbeiten (vorgeschlagen):** jede Arbeit hat Art, Anlagen und auf Wunsch einen Auftrag. Einmal verschieben genügt, jeder Auftrag liest nur seine Arbeiten.
2. Je Arbeit ein Termin, zu einer Gruppe verbunden: Der Auftrag bliebe ohne Umbau sauber, aber im Kalender stünden mehrere Einträge zur selben Zeit und jede Verschiebung müsste alle treffen. Widerspricht „Ein Ereignis = ein Termin“.
3. Termin mit bloßer Liste von Aufträgen: Es bliebe offen, welche Art zu welchem Auftrag gehört, die Trennung wäre nicht möglich.

## Daten (Datensatz `termin`)
- `objekt`, `anlagen` (Liste der gewählten Anlagen).
- `vk_<id>` je Arbeit: `{ id, pos, art, anlagen, auftrag, vorgang, jahr, quartal, erledigt }`; leere `anlagen` = alle gewählten; `null` = entfernt. Je Arbeit ein Feld, damit zwei Geräte verschiedene Arbeiten ändern können.
- `anlage`, `art`, `auftrag`, `vorgang`, `jahr`, `quartal`, `erledigt` bleiben als Abbild der ersten Arbeit für ältere App-Stände bestehen (`erledigt` erst, wenn alle Arbeiten erledigt sind).
- Bestand wird nicht umgeschrieben: Ein Termin ohne `vk_` gilt beim Lesen als Termin mit einer Arbeit je Art. Umgestellt wird er beim nächsten Speichern.
- Gelesen wird nur über ein reines Modul (`arbeitenVon(t)`, `arbeitenFuer(t, { auftrag, vorgang, anlage })`), nicht über `t.auftrag` oder `t.anlage`.

## Regeln
- Auftrag und Auftragsblatt zeigen Tag, Uhrzeit, Techniker und nur die eigenen Arbeiten. ● Andere Arbeiten, deren Anlagen und die Notiz des Termins erscheinen dort nicht. Dasselbe gilt für Abschlusslisten und Berichte.
- Die Anlage zeigt die Arbeiten, die sie betreffen; Kalender, Terminliste und „Mein Bereich“ zeigen den ganzen Termin.
- ● „erledigt“ gilt je Arbeit: Der Abschluss des Auftrags erledigt nur seine Arbeiten, der Abschluss der Wartung nur ihre Anlage. Der Termin ist erledigt, wenn alles erledigt ist. Betrifft eine Wartung mehrere Anlagen, legt das Speichern je Anlage eine Arbeit an; das Fenster zeigt gleiche zusammengefasst.
- ● Verschieben gilt für den ganzen Termin. Aus dem Auftrag heraus fragt das Fenster einmal nach, wenn andere Arbeiten mitziehen.
- ● Entfernen im Auftrag löst nur die Verknüpfung. War es die letzte Arbeit, fragt das Programm, ob der Termin gelöscht wird. Ein gelöschter Auftrag löst seine Verknüpfungen.
- Quartal nur bei Arbeiten Wartung und Inspektion; ist nur das Quartal bekannt, darf der Tag dort wie bisher fehlen.
- Techniker gelten für den ganzen Termin. ● Vorschlag: die Zugewiesenen aller verknüpften Aufträge. Bei Technikerwechsel in einem Auftrag bleiben Techniker, die wegen einer anderen Arbeit eingetragen sind.
- Rechte unverändert. Ein Termin ist sichtbar, sobald eine seiner Anlagen freigegeben ist. ● Arbeiten an nicht freigegebenen Anlagen stehen nur als „weitere Arbeit“ ohne Einzelheiten da; der Server liefert ihre Daten nicht aus und bewahrt sie beim Speichern.
- Folgetermine übernehmen Objekt, Anlagen und Arbeiten. Wiederholungen gibt es nur für Termine mit einer Arbeit.

## Ein Fenster
- Abschnitte: Wo (Objekt, Anlagen), Was wird gemacht (Arbeiten), Wer und wann (Techniker, Zeit, Tage, Folgetermine), Notiz.
- Ohne Objekt ist es ein eigener Termin: Titel statt Anlagen und Arbeiten.
- Vorbelegt je Stelle: Auftrag → Objekt, seine Anlagen, eine Arbeit mit Auftrag; Schritt → dazu Schritt und Art; Anlage → Objekt, diese Anlage, Art Wartung; Kalender → nur der Tag; Objekt → Objekt.
- Eine Anlage am Objekt ist gleich gewählt. Mit nur einer Arbeit steht kein Rahmen um die Arbeit.
- ● Im Auftrag zusätzlich „Termin verknüpfen“: vorhandene offene Termine desselben Objekts. Beim Anlegen weist das Fenster auf einen Termin am selben Tag beim selben Objekt hin und bietet „Dazu nehmen“ an.
- Aufträge zur Auswahl: offene Aufträge der gewählten Anlagen.

## Prüfung
Reine Regeln mit `tests/*_test.mjs`, Sicht und Bewahren am Server mit `tests/server_test_*.py`, Fenster und Listen mit Playwright, danach Durchsicht an PC und Handy.
