"""Testhilfe: startet ein Skript (geraet.py) mit verstellter Uhr – SB_ZEIT_OFFSET Sekunden (simuliert eine manipulierte Gerätezeit)."""
import os, runpy, sys, time
_off = float(os.environ.get("SB_ZEIT_OFFSET", "0") or 0)
if _off:
    _t = time.time
    time.time = lambda: _t() + _off
sys.argv = sys.argv[1:]
sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[0])))
runpy.run_path(sys.argv[0], run_name="__main__")
