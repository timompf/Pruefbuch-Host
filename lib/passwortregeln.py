"""Regeln für neue Passwörter (30.12.2026): Länge statt Zeichenregeln, keine häufigen, keine mit dem eigenen Namen. Bestehende Passwörter bleiben gültig.
Entwurf: docs/superpowers/specs/2026-12-30-anmeldesicherheit-design.md"""
import re

MINDESTENS, HOECHSTENS = 12, 200
# Wörter, die allein (auch doppelt, mit Ziffern, Jahreszahl oder Satzzeichen) kein Passwort ergeben
HAEUFIG = set("""passwort password kennwort geheim geheimnis willkommen welcome hallo admin administrator benutzer login start startwert test testen tester standard master
schatz schatzi liebe iloveyou ichliebedich sonnenschein sunshine princess prinzessin dragon monkey football fussball fußball baseball letmein zugang neu
sommer winter herbst fruehling frühling januar februar maerz märz april mai juni juli august september oktober november dezember montag freitag wochenende
berlin hamburg muenchen münchen deutschland germany computer internet servicebuch service pruefbuch prüfbuch brandmelder brandmeldeanlage brandschutz feuerwehr feuer
alarm alarmanlage melder techniker wartung firma bma ema rauchmelder michael thomas andreas stefan daniel alexander""".split())
REIHEN = ("abcdefghijklmnopqrstuvwxyz", "01234567890123456789", "qwertzuiopü+", "qwertyuiop[]", "asdfghjklöä#", "yxcvbnm,.-", "1234567890ß´", "1qay2wsx3edc4rfv5tgb6zhn7ujm8ik,9ol.", "1q2w3e4r5t6z7u8i9o0p")
ZIFFERN = str.maketrans("013457@$!", "oieastasi")
UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def _reihe(t):
    """Nur Wiederholung oder eine Reihe auf der Tastatur?"""
    if any(len(t) % n == 0 and t == t[:n] * (len(t) // n) for n in range(1, min(5, len(t)))) or len(set(t)) < 4:
        return True
    return any(t in r * 2 or t[::-1] in r * 2 for r in REIHEN)


def _haeufig(pw):
    t = pw.lower()
    if _reihe(t):
        return True
    for x in (t, re.sub(r"[\W\d_]+$", "", t).translate(ZIFFERN)):      # „P@ssw0rt1234“ → „passwort“
        kern = re.sub(r"[\W\d_]+", "", x)
        if not kern or any(len(kern) % len(w) == 0 and kern == w * (len(kern) // len(w)) for w in HAEUFIG):
            return True
    return False


def _namen(login, name):
    teile = [login or ""] + re.split(r"[\s,.\-_@]+", (login or "") + " " + (name or ""))
    return {t.lower() for t in teile if len(t) >= 3}


def fehler(pw, login="", name="", streng=True):
    """→ Text, warum das neue Passwort nicht geht, oder "". streng=False: nur 8 Zeichen und nicht der Anmeldename (config.json: „passwortregeln“)."""
    pw = pw or ""
    if not streng:
        return "Das Passwort braucht mindestens 8 Zeichen und darf nicht der Anmeldename sein." if len(pw) < 8 or pw.strip().lower() == (login or "").strip().lower() else ""
    if len(pw.strip()) < MINDESTENS:
        return "Das Passwort braucht mindestens %d Zeichen. Gut sind drei oder vier Wörter, die nichts miteinander zu tun haben." % MINDESTENS
    if len(pw) > HOECHSTENS:
        return "Das Passwort darf höchstens %d Zeichen haben." % HOECHSTENS
    if _haeufig(pw):
        return "Dieses Passwort ist zu häufig oder zu einfach. Gut sind drei oder vier Wörter, die nichts miteinander zu tun haben."
    t = pw.lower()
    for n in _namen(login, name):
        # kurze Namen nur als eigenes Wort („tom“ steckt auch in „Automat“)
        treffer = n in t or n.translate(UMLAUTE) in t.translate(UMLAUTE) if len(n) > 3 else re.search(r"(?<![^\W\d_])%s(?![^\W\d_])" % re.escape(n), t)
        if treffer:
            return "Das Passwort darf deinen Namen oder Anmeldenamen nicht enthalten."
    return ""
