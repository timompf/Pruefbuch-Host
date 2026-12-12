"""Browsertest Layout (12.12.2026): Rundgang durch alle Seiten und die „＋ …“-Dialoge bei Handy- und PC-Breite – keine Überlappungen,
kein waagerechter Überlauf, kein abgeschnittener Text (Schrift unter 11 px wird nur berichtet). Prüfung: tests/layout_pruefer.py,
Rundgang: tests/layout_rundgang.py (ausführlich mit drei Breiten: python tests/mit_server.py tests/layout_rundgang.py).
Aufruf: python tests/mit_server.py tests/browser_ueberlappung.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if "--schnell" not in sys.argv:
    sys.argv.append("--schnell")
import layout_rundgang

if __name__ == "__main__":
    layout_rundgang.main()
