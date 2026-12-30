"""Regeln für neue Passwörter (30.12.2026)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import passwortregeln as PR
ok, fehler = 0, []
def pruefe(b, t, zeig=None):
    global ok
    if b: ok += 1; print("  ok  " + t)
    else: fehler.append(t); print("  FEHLER " + t, "" if zeig is None else zeig)
for pw in ("kranich wandert spät", "Regal-Lampe-Wolke", "x7Kq!vP29sLm", "drei gelbe Schirme", "Automatenkuchen", "1K9x!7Bq$2Zp", "Sommer-Regal-Test", "k8Tz-4mQx-9rBw", "ÄpfelUndBirnen"):
    pruefe(PR.fehler(pw, "tom", "Tom Tech") == "", "angenommen: " + pw, PR.fehler(pw, "tom", "Tom Tech"))
for pw in ("kurz", "elfZeichen1", "           a"):
    pruefe("12 Zeichen" in PR.fehler(pw, "tom", "Tom Tech"), "zu kurz: " + pw)
for pw in ("Passwort2026!", "passwortpasswort", "123456789012", "qwertzuiopü+", "aaaaaaaaaaaa", "abababababab", "Sommer2026!!!", "P@ssw0rt1234", "Servicebuch1", "Brandmelder2026", "abcdefghijkl", "987654321098", "Feuerwehr112112", "qwertz123456", "123456qwertz", "qwertzuiop123", "asdfghjkl123", "abc123456789", "1234567890ab", "asdf1234asdf", "SommerWinter26", "hallowelt123", "meinpasswort1"):
    pruefe("häufig" in PR.fehler(pw, "tom", "Tom Tech"), "zu einfach: " + pw, PR.fehler(pw, "tom", "Tom Tech"))
for pw, l, n in (("Mustermann-Garten", "m.mustermann", "Max Mustermann"), ("garten-tom-lampe", "tom", "Tom Tech"), ("m.mustermann!!", "m.mustermann", "Ina Test"), ("MÜLLERSgarten77", "x1", "Eva Müller")):
    pruefe("Namen" in PR.fehler(pw, l, n), "eigener Name: " + pw, PR.fehler(pw, l, n))
pruefe(PR.fehler("a" * 300, "tom", "") != "" and PR.fehler("start12345", "tom", "", streng=False) == "" and PR.fehler("kurz", "tom", "", streng=False) and PR.fehler("tomtomtom", "tomtomtom", "", streng=False), "einfache Regeln: 8 Zeichen, nicht der Anmeldename")
for pw, l, n in (("Lottoschein-Regal", "otto", "Otto Weber"), ("blaue Bergziege tanzt", "x1", "Jan Berg"), ("Wasser-von-Lampe-Dach", "x1", "Ina von Stein"), ("Optimomentum-Lampe", "timo", "Timo Kern")):
    pruefe(PR.fehler(pw, l, n) == "", "Name nur zufällig enthalten: " + pw, PR.fehler(pw, l, n))
pruefe("Namen" in PR.fehler("otto-Garten-77", "otto", "Otto Weber") and "Namen" in PR.fehler("Garten77Timo99", "timo", "Timo Kern"), "kurzer Name als eigenes Wort")
print("Passwortregeln: %d bestanden, %d Fehler" % (ok, len(fehler))); sys.exit(1 if fehler else 0)
