# Anmeldesicherheit – Umsetzungsplan

**Spec:** `docs/superpowers/specs/2026-12-30-anmeldesicherheit-design.md` · Ausführung: superpowers:executing-plans

## Review Focus
- Viele gleichzeitige Versuche: nicht mehr Prüfungen als erlaubt.
- Uhr des Servers springt zurück: niemand wartet länger als die Stufe vorsieht.
- Fehlende oder beschädigte `anmeldeschutz.db`: Anmelden geht, Datei wird neu angelegt.
- Letzter Administrator am Server-PC: kommt nach der Wartezeit hinein; Befehlszeile hebt Sperren auf.
- Browser ohne Speicher (privates Fenster): Anmelden geht, gilt als unbekannt.

### Task 1: `lib/anmeldeschutz.py` (Test `tests/anmeldeschutz_test.py`)
- `Schutz(pfad)`; `beginnen(login, adresse, browser="", konto="", lokal=False, geraet="", jetzt=None) -> Versuch` oder `Warten(sekunden, art)` mit art `zeit|adresse|gesperrt`
- `Versuch.gelungen()`, `.zurueck()`, `.falsch() -> {"wartet": s, "stufe": 0|3|4}`
- `browser_merken(konto, browser) -> (token, neu)`, `browser_vergessen(konto)`, `hinweis(konto)`, `uebersicht()`, `freigeben(login)`
### Task 2: `lib/passwortregeln.py` (Test `tests/passwortregeln_test.py`): `fehler(pw, login="", name="", streng=True) -> str`
### Task 3: Einbau in `server.py` und `lib/kopplung.py` (Test `tests/server_test_anmeldeschutz.py`); `GET /api/anmeldeschutz`, `POST /api/anmeldeschutz/freigeben {login}` nur für Administratoren
### Task 4: Oberfläche: Restzeit auf der Anmeldeseite, Hinweis an die Person, Zeile in „Mein Bereich“, Texte „mindestens 12 Zeichen“, Hilfeseite (Test `tests/browser_anmeldeschutz.py`)
### Task 5: AENDERUNGEN, TODO, volle Tests, Durchsicht, Pull Request
