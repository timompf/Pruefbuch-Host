"""Testhilfe: startet das Servicebuch wie in der Android-App (app=True) und schreibt den Zugangswert der Oberfläche in eine Datei.
Aufruf: python app_hilfe.py PORT DATENORDNER DATEI_FUER_DEN_WERT"""
import os, sys, time
sys.path.insert(0, os.getcwd())
import geraet
import server
a = sys.argv[1:]
geraet.start(daten=a[1], port=int(a[0]), app=True, takt=0.5)
with open(a[2], "w") as f:
    f.write(server.cfg.get("lokal_token") or "")
while True:
    time.sleep(3600)
