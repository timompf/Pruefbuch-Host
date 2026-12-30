"""Sehr kleiner SMTP-Testserver für die Tests (30.12.2026): Anmeldung mit AUTH PLAIN, ohne Verschlüsselung; merkt sich Anmeldung, Umschlag und
Kopfzeilen jeder Mail in POST. Aufruf: port, srv = smtp_test.starten()  …  srv.shutdown()"""
import base64, socket, socketserver, threading

POST = []          # angekommen: {anmeldung: (benutzer, kennwort) | None, von, an: [..], kopf: {name: wert}}


class Smtp(socketserver.StreamRequestHandler):
    def handle(self):
        w = lambda t: (self.wfile.write((t + "\r\n").encode()), self.wfile.flush())
        w("220 test"); von, an, anm = "", [], None
        while True:
            z = self.rfile.readline()
            if not z:
                return
            b = z.decode("utf-8", "replace").strip(); u = b.upper()
            if u.startswith("EHLO"): w("250-test"); w("250 AUTH PLAIN")
            elif u.startswith("AUTH PLAIN"):
                teile = base64.b64decode(b.split()[2]).decode("utf-8", "replace").split("\0")
                anm = (teile[1], teile[2]); w("235 ok")
            elif u.startswith("MAIL FROM"): von = b[10:].split()[0].strip("<>"); w("250 ok")
            elif u.startswith("RCPT TO"): an.append(b[8:].strip("<> ")); w("250 ok")
            elif u == "DATA":
                w("354 los"); kopf, im_kopf, letzter = {}, True, ""
                while True:
                    l = self.rfile.readline()
                    if l in (b".\r\n", b".\n", b""):
                        break
                    t = l.decode("utf-8", "replace").rstrip("\r\n")
                    if im_kopf and not t:
                        im_kopf = False
                    elif im_kopf and t[:1] in " \t" and letzter:
                        kopf[letzter] += " " + t.strip()
                    elif im_kopf and ":" in t:
                        letzter = t.split(":", 1)[0].lower(); kopf[letzter] = t.split(":", 1)[1].strip()
                POST.append({"anmeldung": anm, "von": von, "an": an, "kopf": kopf}); von, an = "", []; w("250 ok")
            elif u == "QUIT": w("221 bye"); return
            else: w("250 ok")


def frei():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close()
    return p


def starten():
    port = frei()
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", port), Smtp); threading.Thread(target=srv.serve_forever, daemon=True).start()
    return port, srv
