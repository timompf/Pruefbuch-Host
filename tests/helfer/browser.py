"""Gemeinsamer Browser-Helfer der Browsertests (Task P1.2, 15.12.2026).
starten(p, *zusatz) startet Chrome (/usr/bin/google-chrome) mit den Schaltern, die auf GitHub Actions nötig sind, und setzt die Wartezeit von expect.
TEST_ZEIT: Wartezeit in ms aus der Umgebung (Vorgabe 10000; GitHub Actions setzt 20000 in .github/workflows/tests.yml).
Selbsttest: python3 tests/helfer/browser.py"""
import os
from playwright.sync_api import expect

TEST_ZEIT = int(os.environ.get("TEST_ZEIT", "10000"))
CHROME = "/usr/bin/google-chrome"
SCHALTER = ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]


def starten(p, *zusatz):
    """Chrome starten (zusatz: weitere Kommandozeilen-Schalter); setzt die Wartezeit von expect auf TEST_ZEIT"""
    expect.set_options(timeout=TEST_ZEIT)
    return p.chromium.launch(executable_path=CHROME, args=SCHALTER + list(zusatz))


if __name__ == "__main__":
    import subprocess, sys
    from playwright.sync_api import sync_playwright
    fehler = []
    print("TEST_ZEIT ohne Umgebung:", TEST_ZEIT)
    if TEST_ZEIT != 10000:
        fehler.append("TEST_ZEIT ohne Umgebung ist %r statt 10000" % TEST_ZEIT)
    with sync_playwright() as p:
        b = starten(p)
        pg = b.new_page(); pg.goto("about:blank")
        if pg.evaluate("location.href") != "about:blank":
            fehler.append("about:blank nicht geöffnet")
        b.close()
        b = starten(p, "--lang=de-DE")   # zusätzliche Schalter (später Kamera-Attrappe der Lager-Scantests)
        b.close()
    print("Chrome startet und öffnet about:blank")
    hier = os.path.dirname(os.path.abspath(__file__))
    aus = subprocess.run([sys.executable, "-c", "import sys; sys.path.insert(0, %r); import browser; print(browser.TEST_ZEIT)" % hier],
                         env={**os.environ, "TEST_ZEIT": "20000"}, capture_output=True, text=True)
    print("TEST_ZEIT mit TEST_ZEIT=20000:", aus.stdout.strip() or aus.stderr.strip()[-200:])
    if aus.stdout.strip() != "20000":
        fehler.append("TEST_ZEIT mit Umgebung ist %r statt 20000" % aus.stdout.strip())
    print("Browser-Helfer:", "FEHLER " + "; ".join(fehler) if fehler else "alles in Ordnung")
    sys.exit(1 if fehler else 0)
