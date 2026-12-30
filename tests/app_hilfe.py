"""Testhilfe: startet das Servicebuch wie in der Android-App (app=True) und schreibt den Zugangswert der Oberfläche in eine Datei.
Aufruf: python app_hilfe.py PORT DATENORDNER DATEI_FUER_DEN_WERT
Mit SB_HG_TEST=<Ordner> spielt es auch die Aufrufe der App nach: Legt der Test dort die Datei lauf, zu oder auf an, läuft ein Hintergrundabgleich, wird
die App geschlossen oder wieder geöffnet; das Ergebnis steht danach in <Ordner>/ergebnis. langsam = Abruf vom Server dauert 3 s, tot = der Prozess stirbt,
nachdem der Server eine Sendung angenommen hat, stopp = Zeichen von Android vor der zweiten Anfrage, stopp_mitten = erst nach dem ersten Abruf."""
import os, sys, time
sys.path.insert(0, os.getcwd())
import geraet
import server
a = sys.argv[1:]
O = os.environ.get("SB_HG_TEST")
da = lambda n: O and os.path.exists(os.path.join(O, n))
if O:
    import kopplung as K
    K.HINTERGRUND["moeglich"] = True
    anfrage = K.anfrage

    def anfrage_test(m, p, *w, **k):
        if da("langsam") and m == "GET" and p.startswith("/api/sync"):
            time.sleep(3)
        x = anfrage(m, p, *w, **k)
        if da("tot") and m == "POST" and p.startswith("/api/sync"):
            os._exit(9)
        if da("stopp") or da("stopp_mitten") and m == "GET" and p.startswith("/api/sync"):
            K.hintergrund_stopp()
        return x
    K.anfrage = anfrage_test
geraet.start(daten=a[1], port=int(a[0]), app=True, takt=float(os.environ.get("SB_HG_TAKT") or 0.5))
with open(a[2], "w") as f:
    f.write(server.cfg.get("lokal_token") or "")
while True:
    for n in ("lauf", "zu", "auf"):
        if da(n):
            os.remove(os.path.join(O, n))
            e = K.hintergrund_lauf() if n == "lauf" else K.app_zu() if n == "zu" else K.app_offen()
            with open(os.path.join(O, "neu"), "w") as f:
                f.write(str(e))
            os.replace(os.path.join(O, "neu"), os.path.join(O, "ergebnis"))
    time.sleep(0.05 if O else 3600)
