#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BMA Servicebuch – eigenes Programmfenster der Laptop-Installation (statt eines Reiters im Browser)

  zeigen(url, ordner, ende)   Fenster mit der Oberfläche öffnen und warten, bis es geschlossen wird. Liefert False, wenn hier kein Fenster möglich
                              ist (dann öffnet installiert.py wie bisher den Browser). ende() wird laufend gefragt: True schließt das Fenster.
  nach_vorn()                 das schon offene Fenster nach vorn holen; False, wenn keines offen ist

Linux (Flatpak): GTK 4 mit WebKitGTK 6 aus der Laufzeitumgebung org.gnome.Platform – keine zusätzlichen Pakete.
Windows (MSI):   WebView2 (in Windows 10/11 enthalten) über das mitgelieferte Paket pywebview.
Der Speicher des Fensters (Anmeldung, Darstellung) liegt im Datenordner unter fenster/, nie im Programmordner.
"""
import json
import os
import sys
import traceback

TITEL = "BMA Servicebuch"
KENNUNG = "io.github.timompf.Servicebuch"
GROESSE = (1280, 860, False)        # Breite, Höhe, maximiert


# ---------------------------------------------------------------- reine Teile
def fremd(url, basis):
    """Gehört die Adresse nicht zur eigenen Oberfläche? Dann öffnet sie das System (Browser, Mailprogramm) – nicht das Programmfenster."""
    url = str(url or "")
    if url.startswith("blob:"):
        url = url[5:]
    if not url or url.startswith(("about:", "data:")):
        return False
    return not (url == basis or url.startswith((basis + "/", basis + "#", basis + "?")))


def _datei(ordner):
    return os.path.join(ordner, "fenster", "groesse.json")


def groesse(ordner):
    try:
        with open(_datei(ordner), encoding="utf-8") as f:
            g = json.load(f)
        return (max(480, min(8000, int(g["breite"]))), max(400, min(4000, int(g["hoehe"]))), bool(g.get("maximiert")))
    except (OSError, ValueError, KeyError, TypeError):
        return GROESSE


def groesse_merken(ordner, breite, hoehe, maximiert):
    try:
        os.makedirs(os.path.dirname(_datei(ordner)), exist_ok=True)
        with open(_datei(ordner), "w", encoding="utf-8") as f:
            json.dump({"breite": int(breite), "hoehe": int(hoehe), "maximiert": bool(maximiert)}, f)
    except OSError:
        pass


def _fehler(ordner):
    """Warum kein Fenster? Für die Fehlersuche in fenster/fehler.log – das Programm läuft im Browser weiter."""
    try:
        os.makedirs(os.path.join(ordner, "fenster"), exist_ok=True)
        with open(os.path.join(ordner, "fenster", "fehler.log"), "w", encoding="utf-8") as f:
            f.write(traceback.format_exc())
    except OSError:
        pass


# ---------------------------------------------------------------- Linux: GTK 4 + WebKitGTK 6
def _gtk():
    import gi
    gi.require_version("Gtk", "4.0")
    gi.require_version("WebKit", "6.0")
    from gi.repository import Gio, GLib, Gtk, WebKit
    return Gio, GLib, Gtk, WebKit


def _gtk_zeigen(url, ordner, ende):
    Gio, GLib, Gtk, WebKit = _gtk()
    if not Gtk.init_check():
        return False                    # kein Bildschirm
    app = Gtk.Application(application_id=KENNUNG, flags=Gio.ApplicationFlags.DEFAULT_FLAGS)
    haupt = []
    netz = WebKit.NetworkSession.new(os.path.join(ordner, "fenster", "daten"), os.path.join(ordner, "fenster", "zwischenspeicher"))
    einst = WebKit.Settings()
    einst.set_javascript_can_open_windows_automatically(True)       # Dateien ansehen: window.open nach dem Laden der Datei
    einst.set_enable_media_stream(True)                             # Kamera für den Scan der Anlagenkennung
    einst.set_enable_developer_extras(False)

    def system(adresse, f):
        Gtk.UriLauncher.new(adresse).launch(f, None, None)

    def speichern(laden, name):
        """Herunterladen: Speichern-Dialog (im Flatpak über das Portal – ohne Zugriff auf die Ordner des Benutzers)."""
        dialog = Gtk.FileDialog(title="Speichern", initial_name=name or "Datei")

        def fertig(d, ergebnis):
            try:
                ziel = d.save_finish(ergebnis).get_path()
            except GLib.Error:
                laden.cancel()
                return
            laden.set_allow_overwrite(True)
            laden.set_destination(ziel)
        dialog.save(app.get_active_window(), None, fertig)
        return True

    netz.connect("download-started", lambda _n, laden: laden.connect("decide-destination", speichern))

    def ansicht(f, verwandt=None):
        a = WebKit.WebView(related_view=verwandt) if verwandt else WebKit.WebView(network_session=netz, settings=einst)

        def lenken(_a, entscheidung, art):
            if art in (WebKit.PolicyDecisionType.NAVIGATION_ACTION, WebKit.PolicyDecisionType.NEW_WINDOW_ACTION):
                adresse = entscheidung.get_navigation_action().get_request().get_uri()
                if fremd(adresse, url):
                    system(adresse, f)
                    entscheidung.ignore()
                    return True
            return False

        def erlauben(_a, anfrage):
            if isinstance(anfrage, WebKit.UserMediaPermissionRequest) and not fremd(a.get_uri(), url):
                anfrage.allow()
            else:
                anfrage.deny()
            return True

        def weiteres(_a, _aktion):
            """window.open (Datei ansehen): eigenes kleines Fenster im Programm."""
            f2 = Gtk.ApplicationWindow(application=app, title=TITEL)
            f2.set_default_size(1000, 760)
            a2 = ansicht(f2, a)
            a2.connect("ready-to-show", lambda *_: f2.present())
            a2.connect("close", lambda *_: f2.close())
            return a2
        a.connect("decide-policy", lenken)
        a.connect("permission-request", erlauben)
        a.connect("create", weiteres)
        f.set_child(a)
        return a

    def zu(_f):
        GLib.idle_add(app.quit)         # Schließen des Hauptfensters beendet das Programm, auch wenn noch eine Datei offen ist
        return False

    def start(_app):
        if haupt:
            haupt[0].present()          # zweiter Aufruf: Fenster nach vorn
            return
        b, h, maxi = groesse(ordner)
        f = Gtk.ApplicationWindow(application=app, title=TITEL)
        f.set_default_size(b, h)
        if maxi:
            f.maximize()
        f.connect("close-request", zu)
        ansicht(f).load_uri(url)
        haupt.append(f)
        f.present()

    stand = list(groesse(ordner))

    def takt():
        if haupt and haupt[0].get_width() > 0:     # Größe laufend merken: Beim Schließen ist das Fenster je nach Weg schon abgebaut
            if haupt[0].is_maximized():
                stand[2] = True
            else:
                stand[:] = [haupt[0].get_width(), haupt[0].get_height(), False]
        if ende():
            app.quit()
            return False
        return True
    Gtk.Window.set_default_icon_name(KENNUNG)
    app.connect("activate", start)
    GLib.timeout_add(500, takt)
    app.run(None)
    if haupt:
        groesse_merken(ordner, *stand)
    return bool(haupt)


def _gtk_vorn():
    Gio, _GLib, Gtk, _WebKit = _gtk()
    if not Gtk.init_check():
        return False
    app = Gtk.Application(application_id=KENNUNG, flags=Gio.ApplicationFlags.DEFAULT_FLAGS)
    app.register(None)
    if not app.get_is_remote():
        return False
    app.activate()
    return True


# ---------------------------------------------------------------- Windows: WebView2 über pywebview
def _win_zeigen(url, ordner, ende):
    import ctypes
    import threading
    import time
    import webbrowser
    import webview
    from webview.platforms import winforms as W
    if not W.is_chromium:
        return False                    # WebView2 fehlt (altes Windows)
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("timompf.BMAServicebuch")     # eigener Eintrag in der Taskleiste
    except (AttributeError, OSError):
        pass
    E = W.Chromium.EdgeChrome
    bereit_alt = E.on_webview_ready

    def bereit(self, sender, args):
        bereit_alt(self, sender, args)
        if args.IsSuccess:              # wie im Browser: Rechtsklick (Einfügen, Rechtschreibung), Strg+F, Strg+P, Zoom
            e = sender.CoreWebView2.Settings
            e.AreDefaultContextMenusEnabled = True
            e.AreBrowserAcceleratorKeysEnabled = True

    def weiteres(self, sender, args):
        adresse = str(args.get_Uri())
        if fremd(adresse, url):
            args.set_Handled(True)
            webbrowser.open(adresse)
        # sonst (Datei ansehen, blob:) öffnet WebView2 selbst ein Fenster im Programm
    E.on_webview_ready, E.on_new_window_request = bereit, weiteres
    webview.settings["ALLOW_DOWNLOADS"] = True
    b, h, maxi = groesse(ordner)
    f = webview.create_window(TITEL, url, width=b, height=h, min_size=(480, 400), maximized=maxi, text_select=True, zoomable=True)
    stand = {"offen": False}

    def merken(*_):
        try:
            groesse_merken(ordner, f.width, f.height, False)
        except Exception:               # Fenster schon abgebaut
            pass
    f.events.shown += lambda *_: stand.update(offen=True)
    f.events.closing += merken

    def waechter():
        while not ende():
            time.sleep(0.5)
        f.destroy()
    threading.Thread(target=waechter, daemon=True).start()
    symbol = os.path.join(os.path.dirname(sys.executable), "symbol.ico")
    webview.start(gui="edgechromium", private_mode=False, storage_path=os.path.join(ordner, "fenster"), icon=symbol if os.path.exists(symbol) else None)
    return stand["offen"]


def _win_vorn():
    import ctypes
    u = ctypes.windll.user32
    f = u.FindWindowW(None, TITEL)
    if not f:
        return False
    if u.IsIconic(f):
        u.ShowWindow(f, 9)              # SW_RESTORE
    u.SetForegroundWindow(f)
    return True


# ---------------------------------------------------------------- Aufrufe aus installiert.py
def zeigen(url, ordner, ende):
    try:
        return (_win_zeigen if sys.platform.startswith("win") else _gtk_zeigen)(url, ordner, ende)
    except Exception:
        _fehler(ordner)
        return False


def nach_vorn():
    try:
        return (_win_vorn if sys.platform.startswith("win") else _gtk_vorn)()
    except Exception:
        return False
