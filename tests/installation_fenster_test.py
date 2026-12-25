"""Tests des eigenen Programmfensters der Laptop-Installation (installation/fenster.py, installation/installiert.py › laptop).
Aufruf: python tests/installation_fenster_test.py
Der Teil mit echtem Fenster läuft nur, wo GTK 4, WebKitGTK 6, xvfb-run und xdotool vorhanden sind (sonst „übersprungen“) – das Flatpak prüft
tests/installation_flatpak.sh, das Windows-Fenster tests/installation_windows.ps1."""
import glob, json, os, shutil, socket, subprocess, sys, tempfile, time
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(W, "installation"))
import installiert as I
import fenster as F

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:600])


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0)); return s.getsockname()[1]


def warte(f, sekunden=30):
    ende = time.time() + sekunden
    while time.time() < ende:
        if f():
            return True
        time.sleep(0.3)
    return False


# Ein Laptop-Start im eigenen Prozess mit einem nachgestellten Fenster: FENSTER ist der Rumpf von zeigen(url, ordner, ende)
TREIBER = """
import os, sys, time
sys.path.insert(0, %(inst)r)
import installiert as I
M = %(merk)r
def merke(n, t=""):
    with open(os.path.join(M, n), "w") as f: f.write(str(t))
class Fenster:
    @staticmethod
    def zeigen(url, ordner, ende):
%(zeigen)s
    @staticmethod
    def nach_vorn():
        merke("vorn"); return %(vorn)s
I.oeffnen = lambda url: merke("browser", url)
sys.exit(I.main(["laptop", "--ordner", %(ordner)r, "--port", %(port)r], Fenster))
"""


def treiber(ordner, port, merk, zeigen, vorn="True"):
    code = TREIBER % dict(inst=os.path.join(W, "installation"), merk=merk, ordner=ordner, port=str(port), vorn=vorn,
                          zeigen="\n".join("        " + z for z in zeigen.strip("\n").split("\n")))
    return subprocess.Popen([sys.executable, "-c", code], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)


def geraet(port):
    return (I.antwortet(port, "/geraet/status") or {}).get("geraet")


T = tempfile.mkdtemp(prefix="sb_fenster_")
try:
    # ---- reine Teile
    pruefe(not F.fremd("http://127.0.0.1:48715/#/anlage/1", "http://127.0.0.1:48715") and not F.fremd("blob:http://127.0.0.1:48715/ab-cd", "http://127.0.0.1:48715")
           and not F.fremd("about:blank", "http://127.0.0.1:48715"), "eigene Seiten, Dateien (blob:) und leere Fenster bleiben im Programm")
    pruefe(F.fremd("https://example.org/x", "http://127.0.0.1:48715") and F.fremd("http://127.0.0.1:8080/", "http://127.0.0.1:48715")
           and F.fremd("mailto:a@example.org", "http://127.0.0.1:48715"), "fremde Adressen, andere Ports und mailto: gehen an das System")
    o = os.path.join(T, "g")
    pruefe(F.groesse(o) == (1280, 860, False), "Fenstergröße: Vorgabe beim ersten Start")
    F.groesse_merken(o, 1000, 700, True)
    pruefe(F.groesse(o) == (1000, 700, True), "Fenstergröße wird gemerkt")
    with open(os.path.join(o, "fenster", "groesse.json"), "w") as f:
        f.write("{kaputt")
    pruefe(F.groesse(o) == (1280, 860, False), "kaputte Größenangabe: Vorgabe")
    F.groesse_merken(o, 10, 99999, False)
    pruefe(F.groesse(o) == (480, 4000, False), "Fenstergröße bleibt in sinnvollen Grenzen")

    # ---- Ablauf in installiert.py mit nachgestelltem Fenster
    l1, m1, p = os.path.join(T, "l1"), os.path.join(T, "m1"), freier_port(); os.makedirs(m1)
    pr = treiber(l1, p, m1, """
merke("url", url); merke("ordner", ordner)
merke("antwort", (I.antwortet(%d, "/geraet/status") or {}).get("geraet"))
return True""" % p)
    aus = pr.communicate(timeout=60)[0].decode("utf-8")
    lies = lambda m, n: open(os.path.join(m, n)).read() if os.path.exists(os.path.join(m, n)) else None
    pruefe(pr.returncode == 0 and lies(m1, "url") == "http://127.0.0.1:%d" % p and lies(m1, "ordner") == l1, "Start zeigt das Fenster mit der eigenen Adresse", aus)
    pruefe(lies(m1, "antwort") == "True", "das Servicebuch läuft, solange das Fenster offen ist")
    pruefe(lies(m1, "browser") is None, "mit Fenster wird kein Browser geöffnet")
    pruefe(not geraet(p), "Fenster schließen beendet das Servicebuch")

    l2, m2, p = os.path.join(T, "l2"), os.path.join(T, "m2"), freier_port(); os.makedirs(m2)
    pr = treiber(l2, p, m2, "return False")
    pruefe(warte(lambda: geraet(p)) and warte(lambda: lies(m2, "browser") == "http://127.0.0.1:%d" % p, 10), "ohne Fenster (kein WebView2, kein Bildschirm): wie bisher im Browser")
    zweit = treiber(l2, p, m2, "return True", vorn="False")
    pruefe(zweit.wait(30) == 0 and pr.poll() is None and lies(m2, "vorn") == "", "zweiter Aufruf startet nichts doppelt und fragt nach dem Fenster")
    pruefe(I.beenden(l2, p) and pr.wait(20) == 0, "ohne Fenster läuft es bis „beenden“")

    l3, m3, p = os.path.join(T, "l3"), os.path.join(T, "m3"), freier_port(); os.makedirs(m3)
    pr = treiber(l3, p, m3, """
merke("offen")
while not ende():
    time.sleep(0.2)
merke("zu")
return True""")
    pruefe(warte(lambda: geraet(p) and lies(m3, "offen") is not None), "Fenster offen")
    os.remove(os.path.join(m3, "offen"))
    zweit = treiber(l3, p, m3, "return True")
    pruefe(zweit.wait(30) == 0 and lies(m3, "vorn") == "" and lies(m3, "browser") is None and lies(m3, "offen") is None, "zweiter Aufruf holt das offene Fenster nach vorn – kein zweites Fenster, kein Browser")
    pruefe(I.beenden(l3, p) and pr.wait(20) == 0 and lies(m3, "zu") == "", "„beenden“ (z. B. beim Update) schließt auch das Fenster")

    # ---- echtes Fenster (Linux)
    py = next((x for x in [sys.executable, "/usr/bin/python3", *sorted(glob.glob("/usr/bin/python3.[0-9]*[0-9]"))] if os.path.exists(x) and subprocess.run(
        [x, "-c", "import gi; gi.require_version('Gtk', '4.0'); gi.require_version('WebKit', '6.0'); from gi.repository import Gtk, WebKit"],
        capture_output=True).returncode == 0), None)
    if not (py and shutil.which("xvfb-run") and shutil.which("xdotool") and shutil.which("dbus-run-session")):
        print("  übersprungen: echtes Fenster (GTK 4, WebKitGTK 6, xvfb-run, xdotool oder dbus-run-session fehlen)")
    else:
        l4, p = os.path.join(T, "l4"), freier_port()
        skript = os.path.join(T, "echt.sh")
        with open(skript, "w") as f:
            f.write("""set -u
PY=%(py)s; I=%(inst)s/installiert.py; O=%(o)s; P=%(p)d
fenster() { xdotool search --onlyvisible --name "BMA Servicebuch" 2>/dev/null | wc -l; }
bis() { for _ in $(seq 100); do [ "$(fenster)" = "$1" ] && return 0; sleep 0.3; done; return 1; }
$PY $I laptop --ordner $O --port $P & A=$!
bis 1 && echo "ok fenster" || echo "FEHLER fenster"
for _ in $(seq 100); do [ -d $O/fenster/daten ] && break; sleep 0.3; done; sleep 3
$PY $I laptop --ordner $O --port $P; echo "zweit $?"
sleep 2; [ "$(fenster)" = 1 ] && kill -0 $A && echo "ok einzeln" || echo "FEHLER einzeln"
xdotool search --onlyvisible --name "BMA Servicebuch" | head -1 | xargs xdotool windowclose
for _ in $(seq 100); do kill -0 $A 2>/dev/null || break; sleep 0.3; done
kill -0 $A 2>/dev/null && { echo "FEHLER ende"; kill $A; } || echo "ok ende"
$PY $I laptop --ordner $O --port $P & A=$!
bis 1 && echo "ok wieder" || echo "FEHLER wieder"
$PY $I beenden --ordner $O --port $P; echo "beenden $?"
wait $A; echo "aus $?"
""" % dict(py=py, inst=os.path.join(W, "installation"), o=l4, p=p))
        r = subprocess.run(["dbus-run-session", "--", "xvfb-run", "-a", "-s", "-screen 0 1400x1000x24", "bash", skript], capture_output=True, timeout=240,
                           env=dict(os.environ, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS="1", GDK_BACKEND="x11", NO_AT_BRIDGE="1"))
        aus = r.stdout.decode("utf-8", "replace") + r.stderr.decode("utf-8", "replace")
        pruefe("ok fenster" in aus, "echtes Fenster: erscheint mit dem Titel „BMA Servicebuch“", aus)
        pruefe("zweit 0" in aus and "ok einzeln" in aus, "echtes Fenster: zweiter Aufruf öffnet kein zweites", aus)
        pruefe("ok ende" in aus, "echtes Fenster: Schließen beendet das Servicebuch", aus)
        pruefe("ok wieder" in aus and "beenden 0" in aus and "aus 0" in aus, "echtes Fenster: „beenden“ schließt es", aus)
        pruefe(os.path.isdir(os.path.join(l4, "fenster", "daten")) and os.path.exists(os.path.join(l4, "fenster", "groesse.json")), "echtes Fenster: eigener Speicher und Größe im Datenordner", aus)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("Programmfenster: %d bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
