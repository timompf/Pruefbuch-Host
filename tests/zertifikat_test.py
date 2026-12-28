"""Eigenes Zertifikat ohne Zusatzpakete (lib/zertifikat.py): Aufbau, Signatur und eine echte TLS-Verbindung, die es als vertrauenswürdig prüft.
Aufruf: python tests/zertifikat_test.py"""
import os, socket, ssl, subprocess, shutil, sys, tempfile, threading

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import zertifikat as Z

n = 0


def pruefe(b, text):
    global n
    assert b, text
    n += 1


T = tempfile.mkdtemp()
try:
    assert Z._mal(Z.N) is None and Z._mal(1) == Z.G
    for lauf in range(5):          # Schlüssel, Nummer und Signatur sind zufällig: führende Nullen und Vorzeichen der Zahlen mehrfach treffen
        crt, key = Z.erzeugen("BMA Servicebuch Prüfstand", ["pruefstand", "localhost"], ["127.0.0.1", "192.168.1.10"])
        c, k = os.path.join(T, "c.pem"), os.path.join(T, "k.pem")
        open(c, "w").write(crt); open(k, "w").write(key)
        srv = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); srv.load_cert_chain(c, k)      # Schlüssel gehört zum Zertifikat
        for name, gut in (("localhost", True), ("127.0.0.1", True), ("anderer", False)):
            a, b = socket.socketpair()

            def annehmen():
                try:
                    with srv.wrap_socket(a, server_side=True) as s:
                        s.sendall(b"ok")
                except (ssl.SSLError, OSError):
                    pass
            t = threading.Thread(target=annehmen); t.start()
            try:
                with ssl.create_default_context(cafile=c).wrap_socket(b, server_hostname=name) as s:
                    ok = s.recv(2) == b"ok"
            except ssl.SSLCertVerificationError:
                ok = False
            finally:
                b.close()
            t.join()
            pruefe(ok == gut, "TLS mit geprüftem Zertifikat: %s" % name)
    if shutil.which("openssl"):
        x = subprocess.run(["openssl", "x509", "-in", c, "-noout", "-text"], capture_output=True, text=True)
        pruefe(x.returncode == 0 and "IP Address:192.168.1.10" in x.stdout and "ecdsa-with-SHA256" in x.stdout, "openssl liest das Zertifikat: " + x.stderr)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("Zertifikat: %d Prüfungen bestanden" % n)
