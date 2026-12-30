"""Regeln für neue Passwörter (30.12.2026)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import passwortregeln as PR
ok, fehler = 0, []
def pruefe(b, t, zeig=None):
    global ok
    if b: ok += 1; print("  ok  " + t)
    else: fehler.append(t); print("  FEHLER " + t, "" if zeig is None else zeig)
for pw in ("kranich wandert spät", "Regal-Lampe-Wolke", "x7Kq!vP29sLm", "drei gelbe Schirme", "Automatenkuchen", "ÄpfelUndBirnen"):
    pruefe(PR.fehler(pw, "tom", "Tom Tech") == "", "angenommen: " + pw, PR.fehler(pw, "tom", "Tom Tech"))
for pw in ("kurz", "elfZeichen1", "           a"):
    pruefe("12 Zeichen" in PR.fehler(pw, "tom", "Tom Tech"), "zu kurz: " + pw)
for pw in ("Passwort2026!", "passwortpasswort", "123456789012", "qwertzuiopü+", "aaaaaaaaaaaa", "abababababab", "Sommer2026!!!", "P@ssw0rt1234", "Servicebuch1", "Brandmelder2026", "abcdefghijkl", "987654321098", "Feuerwehr112112"):
    pruefe("häufig" in PR.fehler(pw, "tom", "Tom Tech"), "zu einfach: " + pw, PR.fehler(pw, "tom", "Tom Tech"))
for pw, l, n in (("Mustermann-Garten", "m.mustermann", "Max Mustermann"), ("garten-tom-lampe", "tom", "Tom Tech"), ("m.mustermann!!", "m.mustermann", "Ina Test"), ("MÜLLERSgarten77", "x1", "Eva Müller")):
    pruefe("Namen" in PR.fehler(pw, l, n), "eigener Name: " + pw, PR.fehler(pw, l, n))
pruefe(PR.fehler("a" * 300, "tom", "") != "" and PR.fehler("start12345", "tom", "", streng=False) == "" and PR.fehler("kurz", "tom", "", streng=False) and PR.fehler("tomtomtom", "tomtomtom", "", streng=False), "einfache Regeln: 8 Zeichen, nicht der Anmeldename")
print("Passwortregeln: %d bestanden, %d Fehler" % (ok, len(fehler))); sys.exit(1 if fehler else 0)
