"""PDF-Erzeugung (lib/pdfwandler.py): Die Seite zeigt nur, was im Dokument selbst steht. Sie lädt nichts nach – keine Datei des Rechners,
keine Netzadresse, kein Skript – gleich, wie das HTML aufgebaut ist und ob es vorher bereinigt wurde. Aufruf: python tests/server_test_pdf_laden.py"""
import os, sys, shutil, subprocess, tempfile, threading, http.server
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import pdfwandler

ok, fehler = 0, []


def pruefe(b, t, zeig=None):
    global ok
    if b:
        ok += 1; print("  ok  " + t)
    else:
        fehler.append(t); print("  FEHLER " + t, "" if zeig is None else repr(zeig)[:300])


def text(pdf):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "d.pdf"); open(f, "wb").write(pdf)
        return subprocess.run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=txtwrite", "-sOutputFile=-", f], capture_output=True, text=True, timeout=120).stdout


# Text im Dokument, der wie ein Attribut aussieht, bleibt stehen (nur Attribute in Tags werden entfernt)
b = pdfwandler.html_bereinigen('<html><body><p>Kabel data =5 und action = Reset, src=Zentrale</p><img src="http://netz.example/x.png" alt="a"><a href="#oben">o</a></body></html>')
pruefe("Kabel data =5 und action = Reset, src=Zentrale" in b, "Text mit „data =“, „action =“, „src=“ bleibt beim Bereinigen stehen", b[-200:])
pruefe("netz.example" not in b and 'href="#oben"' in b, "Netzadressen in Tags entfallen weiter, Sprungziele bleiben", b[-200:])

if pdfwandler.verfuegbar() is None or not shutil.which("gs"):
    print("   übersprungen: ohne Chrome/Edge/Chromium und Ghostscript nicht prüfbar")
else:
    tmp = tempfile.mkdtemp()
    datei = os.path.join(tmp, "merkzettel.txt"); open(datei, "w").write("NURLOKAL4711")
    anfragen = []

    class Netz(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            anfragen.append(self.path)
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers(); self.wfile.write(b"<p>AUSDEMNETZ4712</p>")

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Netz); threading.Thread(target=srv.serve_forever, daemon=True).start()
    netz = "http://127.0.0.1:%d" % srv.server_port
    uri = "file://" + datei
    SKRIPT = "document.body.appendChild(document.createElement('p')).textContent='SKRIPT'+'LIEF4713'"
    FAELLE = {
        "Rahmen und Objekte": '<html><body><p>SICHTBAR</p><iframe src="%s"></iframe><object data="%s" type="text/plain"></object><embed src="%s" type="text/plain"><iframe src="%s/rahmen"></iframe></body></html>' % (uri, uri, uri, netz),
        "Bilder, Stile, Schriften": '<html><head><link rel="stylesheet" href="%s/stil.css"><style>@import url("%s/import.css"); body{background:url(%s/bild.png)}</style></head><body><p>SICHTBAR</p><img src="%s/bild2.png"><img src="%s"></body></html>' % (netz, netz, netz, netz, uri),
        "Skripte": '<html><body><p>SICHTBAR</p><script>%s</script><img src="x" onerror="%s"><svg onload="%s"></svg></body></html>' % (SKRIPT, SKRIPT, SKRIPT),
        "Weiterleitung": '<html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=%s/weiter"></head><body><p>SICHTBAR</p></body></html>' % netz,
        "Weiterleitung auf Datei": '<html><head><meta http-equiv="refresh" content="0;url=%s"></head><body><p>SICHTBAR</p></body></html>' % uri,
        "ungewöhnlich aufgebautes HTML": '<!--<head>--><html><body><p>SICHTBAR</p><ifr<base>ame/src="%s"></ifr<base>ame><scr<base>ipt>%s</scr<base>ipt><ifr<base>ame/src="%s/rahmen2"></ifr<base>ame></body></html>' % (uri, SKRIPT, netz),
    }
    for sicher in (False, True):
        for name, h in FAELLE.items():
            anfragen.clear()
            try:
                t = text(pdfwandler.html_zu_pdf(h, sicher=sicher))
            except RuntimeError as e:
                pruefe(False, "%s (%s): PDF entsteht" % (name, "bereinigt" if sicher else "unbereinigt"), str(e)); continue
            wie = "bereinigt" if sicher else "unbereinigt"
            pruefe("SICHTBAR" in t, "%s (%s): Inhalt des Dokuments steht in der PDF" % (name, wie), t[:200])
            pruefe("NURLOKAL4711" not in t and "AUSDEMNETZ4712" not in t and "SKRIPTLIEF4713" not in t and not anfragen,
                   "%s (%s): nichts nachgeladen, kein Skript" % (name, wie), (t[:200], anfragen))
    # Umlaute und Bilder im Dokument selbst bleiben
    png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    t = text(pdfwandler.html_zu_pdf('<html><head><meta charset="utf-8"><style>p{color:#b00020}</style></head><body><p>Prüfprotokoll äöüß</p><img src="data:image/png;base64,%s"></body></html>' % png))
    pruefe("Prüfprotokoll äöüß" in t, "Umlaute kommen richtig an", t[:200])
    srv.shutdown()
    shutil.rmtree(tmp, ignore_errors=True)
print("PDF-Erzeugung: %d bestanden, %d Fehler" % (ok, len(fehler)))
for f in fehler:
    print("   - " + f)
sys.exit(1 if fehler else 0)
