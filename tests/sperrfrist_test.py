# -*- coding: utf-8 -*-
"""Anmeldung nach abgelaufener Sperrfrist: Der Abgleich-Takt (frist_pruefen) darf das Gerät nicht wieder sperren, während es gerade mit dem
Server geöffnet wird und der neue Serverkontakt noch nicht vermerkt ist (29.12.2026)."""
import os, sys, threading, time, types

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import kopplung as K

kontakt, gesperrt, im_fenster = threading.Event(), [], threading.Event()


def zeit_merken(kontakt_=False, **k):
    im_fenster.set(); time.sleep(0.4); kontakt.set()      # hält das Fenster zwischen Öffnen und Vermerken offen


K.S = types.SimpleNamespace(db=lambda: types.SimpleNamespace(execute=lambda *a: types.SimpleNamespace(fetchone=lambda: None)))
K.m_hol = lambda k, *a: {"hub_token": "t", "hub_dtoken": "d", "tresor_bestand": "2"}.get(k, "x")
K.m_setz = lambda *a: None
K.anfrage_passwort = lambda *a, **k: {"r": "00"}
K.T.auspacken_roh = lambda *a, **k: b"k" * 32
K.konto_merken = lambda *a: None
K.zeit_merken = zeit_merken
K.frist_abgelaufen = lambda: not kontakt.is_set()


def sperren_lokal(grund=""):
    gesperrt.append(grund); K.T.schluessel = None


K.sperren_lokal = sperren_lokal
K.T.schluessel = None
t = threading.Thread(target=K.entsperren, args=({"id": "u1"}, "geheim"), kwargs={"ueber_server": True}, daemon=True); t.start()
assert im_fenster.wait(5), "Öffnen hat nicht begonnen"
K.frist_pruefen()
t.join(5)
assert not gesperrt and K.T.offen(), "Gerät wurde beim Anmelden wieder gesperrt"
kontakt.clear(); K.frist_pruefen()
assert gesperrt and not K.T.offen(), "abgelaufene Sperrfrist sperrt weiterhin"
print("Sperrfrist: 2 Prüfungen bestanden")
