# Einstellungen neu ordnen – Entwurf und Umsetzung (20.12.2026)

Auftrag (Timon, 20.12.2026): „Prüfe die gesamten Einstellungen und ihre Titel. Versuch alles sinnvoll aufzuteilen und zuzuordnen und intuitiv zu benennen. Die einzelnen Abschnitte kannst du, falls notwendig, umschreiben, damit alles besser lesbar und übersichtlicher wird – hier hast du freie Hand.“

## Befund (Stand 1.18.0)

15 Reiter in einer flachen Liste, Persönliches, Gerät und Verwaltung gemischt:
Konto & Geräte · E-Mail · Synchronisierung · Benutzer · Techniker · Auswahllisten · Anlagentypen · Vorgaben · Checklisten · Importvorlagen · Dokumente · Server und Sicherung · Datenübernahme · Darstellung · Über.

| Problem | Beispiel |
|---|---|
| Ein Thema an drei Stellen | Geräte: eigene Geräte unter „Konto & Geräte“, gekoppelte/angemeldete Geräte unter „Benutzer“, Sperrfrist und Bluetooth unter „Synchronisierung“, Datenumfang der Geräte unter „Vorgaben“ |
| Sammelreiter ohne Thema | „Vorgaben“ mischte Firmenname, Datenumfang der Geräte, Termin-Vorschau, Nachweise, Selbstregistrierung, Lebensdauer, Prüfergebnisse und Übergabe-Checkliste |
| Tote Einstellung | Übergabe-Checkliste unter „Vorgaben“ (`vorgaben.uebergabe`) wird seit 1.9.0 nirgends gelesen; maßgeblich ist „Checklisten“ |
| Gleicher Name, zwei Listen | „Prüfergebnisse“ unter Vorgaben (Melder, mit Kategorie) und unter Auswahllisten (Prüfpunkte, Steuergruppen, Geräte) |
| Falscher Ort | Word-Vorlagen (Dokumente erzeugen) unter „Importvorlagen“; „Gleichzeitige Änderungen“ (Server, Projektleiter) unter „Synchronisierung“ (dieses Gerät) |
| Sehr lange Seite | „Auswahllisten“ mit fünf Karten (Anlagen, Akkus, 15 Listen in einer Liste, Gerätetypen, Symbole) |

## Neue Ordnung

| Gruppe | Reiter (Adresse) | Inhalt | Rolle |
|---|---|---|---|
| Persönlich | Mein Konto (`''`) | Name, Rolle, Passwort, automatisch abmelden | alle |
| | Meine Geräte (`geraet`) | Smartphone koppeln, Kopplungscode anfordern, eigene gekoppelte und angemeldete Geräte, Gerät weitergeben | alle |
| | E-Mail-Versand (`mail`) | eigener Ausgangsserver, Postausgang | Techniker |
| Dieses Gerät | Abgleich (`abgleich`) | Stand, Verbindung zum Server (App), Datenumfang, Bereinigen, Abgleich ohne Netz | alle |
| | Darstellung (`darstellung`) | Farbmodus, Design, Form | alle |
| Team | Benutzer & Rechte (`benutzer`) | Benutzer, Rechte, offene Registrierungen, Selbst registrieren | Admin |
| | Techniker (`techniker`) | Namen aus den Daten, zusammenführen | Admin |
| | Geräte & Kopplung (`geraete`) | Gerät koppeln, Anfragen freigeben, gekoppelte und angemeldete Geräte, Vorgaben für alle Geräte (Datenumfang, Termin-Vorschau, Sperrfrist), Bluetooth | Admin, nur am Server |
| Firma | Firma & Dokumente (`firma`) | Firmenname, Nachweise üblicherweise, Firmenlogo, Word-Vorlagen | Admin |
| Prüfung & Wartung | Anlagentypen (`anlagentypen`) | Katalog-Editor | Admin |
| | Fristen & Prüfergebnisse (`pruefung`) | Lebensdauer der Melder, Akkus, Prüfergebnisse der Melder | Admin |
| | Checklisten & TAB (`checklisten`) | Checklisten Unterweisung/Übergabe/Abnahme, TAB-Zuordnung der Orte | Admin |
| Listen & Kataloge | Hersteller & Typen (`hersteller`) | Anlagen, Akkus, eigene Gerätetypen | Admin |
| | Auswahllisten (`listen`) | übrige Listen, nach Thema gruppiert | Admin |
| | Plansymbole (`symbole`) | Gruppen und Reihenfolge der Symbole | Admin |
| Daten & Server | Datenübernahme (`uebernahme`) | BMA Prüfbuch, Service Assistant, anderer Server | Admin |
| | Import-Begriffe (`importvorlagen`) | Begriffe für Kundenliste und Melderlisten | Admin |
| | Gleichzeitige Änderungen (`konflikte`) | verworfene Werte übernehmen, Einträge wiederherstellen | Projektleiter, nur am Server |
| | Server & Sicherung (`server`) | Zustand, Sicherung, JSON-Export, Verlauf | Admin |
| Programm | Über das Programm (`info`) | Version, Neuerungen | alle |

Ein Techniker sieht 6 Reiter in drei Gruppen (Persönlich, Dieses Gerät, Programm); die Verwaltung erscheint erst für Projektleiter und Administratoren.

## Regeln der Benennung
- Reiter nach dem, was man dort **tut oder findet**, nicht nach der Technik („Abgleich“ statt „Synchronisierung“, „Import-Begriffe“ statt „Importvorlagen“).
- Zwei Themen in einem Reiter mit „&“ (wie im Seitenmenü der Anlage).
- Jede Seite: Überschrift wie der Reiter, ein Satz Einleitung, Erklärungen klein darunter oder in der Karte.

## Verträglichkeit
- Alte Adressen: `#/einstellungen/vorgaben` → Fristen & Prüfergebnisse, `…/dokumente` → Firma & Dokumente. `…/geraet` zeigt wieder „Meine Geräte“.
- Gespeicherte Daten unverändert (Einstellung `vorgaben`, `listen` usw.); die Übergabe-Checkliste der Vorgaben bleibt in den Daten, wird aber nicht mehr angezeigt.
- Element-Kennungen (`#vg-…`, `#le-…`, `#ab-frist`, `#ab-konflikte`, `#hubgeraete`) bleiben, damit Tests und Verweise stabil sind.
- Am Handy: Gruppenüberschriften blendet `leiste.js` in der waagerechten Leiste aus (wie im Seitenmenü der Inbetriebnahme).

## Nachtrag 20.12.2026 abends: Reiter zusammengelegt, Abschnitte

Auftrag Timon: Import-Begriffe mit getrennten Feldern für Begriff und Bedeutung, vorhandene Begriffe übersichtlich; danach die Reiter erneut prüfen, zusammenlegen und in Abschnitte teilen.

| Gruppe | Reiter | Abschnitte (Unterreiter) |
|---|---|---|
| Persönlich | Mein Konto | Anmeldung · E-Mail-Versand |
| | Meine Geräte | – |
| Dieses Gerät | Abgleich & Darstellung | Abgleich · Darstellung |
| Team | Benutzer & Techniker | Benutzer & Rechte · Techniker |
| | Geräte & Kopplung | – |
| Firma | Firma & Dokumente | – |
| Prüfung & Wartung | Anlagentypen · Fristen & Prüfergebnisse · Checklisten & TAB | – (je ein großer Editor) |
| Listen & Importe | Listen & Symbole | Auswahllisten · Hersteller & Typen · Plansymbole |
| | Import-Begriffe | – |
| Server | Server & Sicherung | Zustand & Sicherung · Datenübernahme |
| | Gleichzeitige Änderungen | – (eigene Rolle: Projektleiter) |
| Programm | Über das Programm | – |

Regeln:
- Zusammen gehört, was dieselbe Person für denselben Zweck einstellt; getrennt bleibt, was eine andere Mindestrolle braucht (Gleichzeitige Änderungen ab Projektleiter, Geräte & Kopplung nur am Server).
- Große Editoren (Anlagentypen, Checklisten) bleiben eigene Reiter; Abschnitte sind Unterreiter mit eigener Adresse, keine lange Seite.
- Reiternamen höchstens ~22 Zeichen (Handy-Leiste neben „Mehr“).
- Erklärtexte über einem Satz gehören in die Hilfe (Wiki, Vorgabe in docs/VORGABEN.md).
