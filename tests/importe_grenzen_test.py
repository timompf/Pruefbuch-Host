"""Tests – Grenzen für Importdateien am Server (30.12.2026): lib/importe.py liest XML nur bis 100 MB je Datei, höchstens 100 Ebenen tief und
höchstens 2 000 000 Elemente; größere Dateien weist der Import mit einer klaren Meldung ab, bevor er sie ganz einliest. Die Schnittstelle
nimmt Importdateien bis 100 MB an. Die Grenzen sind an Anlagen mit 16 000 Meldern bemessen (Inspire-Export: rund 20 Elemente und 0,8 KB je
Melder, also 320 000 Elemente und 12 MB) und lassen das Sechsfache zu.
Aufruf: python3 tests/importe_grenzen_test.py"""
import io, os, re, resource, sys, time, zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(os.path.dirname(HIER), "lib"), os.path.join(HIER, "helfer"), HIER]
import importe as I
import inspire_beispiel as B

ok, fehler = 0, []


def pruefe(name, bed, info=""):
    global ok
    print(("ok    " if bed else "FEHLER") + "  " + name + (("  – " + str(info)[:300]) if not bed and info != "" else ""))
    if bed:
        ok += 1
    else:
        fehler.append(name)


def abgewiesen(fn, b, name, wort):
    """→ (abgewiesen mit dem Wort in der Meldung?, Sekunden, Meldung)"""
    t = time.perf_counter()
    try:
        r = fn(b, name); text = "angenommen: " + str(type(r))
    except I.ImportFehler as e:
        text = str(e)
    return wort in text, time.perf_counter() - t, text


def zipb(dateien):
    f = io.BytesIO()
    with zipfile.ZipFile(f, "w", zipfile.ZIP_DEFLATED) as z:
        for n, b in dateien.items():
            z.writestr(n, b)
    return f.getvalue()


def beispiel():
    return {"configuration.xml": B.configuration().encode("utf-8"), "labels.xml": B.labels().encode("utf-8"), "pointdetails.xml": B.pointdetails().encode("utf-8")}


EINTRAG = b"<RevisionEntry><ElementNumber>1</ElementNumber><Text>x</Text></RevisionEntry>"
TIEF = b"<Revision>" + b"<a>" * 2000000 + b"</a>" * 2000000 + b"</Revision>"                # 14 MB
BREIT = b"<Revision>" + EINTRAG * 700000 + b"</Revision>"                                     # 54 MB, 2,1 Mio. Elemente
GROSS = b"<Revision><Text>" + b"x" * (101 * 1048576) + b"</Text></Revision>"                  # 101 MB, zwei Elemente

print("Grenzen")
pruefe("Grenzen: 100 MB, 100 Ebenen, 2 000 000 Elemente", (I.XML_MAX_BYTES, I.XML_MAX_TIEFE, I.XML_MAX_ELEMENTE) == (100 * 1048576, 100, 2000000))
vor = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
a, s, t = abgewiesen(I.ereignislog, TIEF, "a.xml", "100 Ebenen"); pruefe("zu tief verschachtelt: abgewiesen mit Meldung", a, t)
pruefe("… in unter 2 Sekunden", s < 2, "%.1f s" % s)
nach = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
pruefe("Arbeitsspeicher wächst dabei um weniger als 150 MB", nach - vor < 150, "%d MB" % (nach - vor))
a, s, t = abgewiesen(I.ereignislog, GROSS, "a.xml", "100 MB"); pruefe("XML über 100 MB: abgewiesen mit Meldung", a, t)
pruefe("… ohne sie zu lesen (unter 1 Sekunde)", s < 1, "%.1f s" % s)
for name in ("configuration.xml", "labels.xml", "systemconfig.xml"):
    dateien = beispiel(); dateien[name] = TIEF.replace(b"Revision", b"configuration")
    a, s, t = abgewiesen(I.melderquelle, zipb(dateien), "a.zip", "100 Ebenen")
    if name == "configuration.xml":
        pruefe("Inspire-Export mit zu tiefer configuration.xml: abgewiesen", a, t)
    else:
        pruefe("Inspire-Export mit zu tiefer %s: der Rest wird gelesen, die Datei übergangen" % name, t.startswith("angenommen") and s < 3, t)

print("Große Anlagen")
cfg = B.configuration().encode("utf-8")
melder = re.search(rb"<sensor p4:id.*?</sensor>", cfg, re.S).group(0)
punkt = re.search(rb"<point><uid>bi101[0-9a-z]*</uid></point>", cfg).group(0)
U1, U2 = b"bs101000000000000000000000000000", b"bi101000000000000000000000000000"
pruefe("Beispiel hat den erwarteten Aufbau", U1 in melder and U2 in melder and U2 in punkt and b"<address>1</address>" in melder)
viele = b"\n".join(melder.replace(U1, b"bs%030d" % i).replace(U2, b"bi%030d" % i).replace(b"<address>1</address>", b"<address>%d</address>" % (i + 1000)) for i in range(16000))
punkte = b"".join(punkt.replace(U2, b"bi%030d" % i) for i in range(16000))
dateien = beispiel(); dateien["configuration.xml"] = cfg.replace(melder, melder + b"\n" + viele, 1).replace(punkt, punkt + punkte, 1)
t = time.perf_counter(); P = I.melderquelle(zipb(dateien), "gross.zip"); s = time.perf_counter() - t
pruefe("Inspire-Export einer Anlage mit 16 000 Meldern wird gelesen", isinstance(P, dict) and len(P.get("teilnehmer") or []) >= 16000, len(P.get("teilnehmer") or []))
pruefe("… in unter 10 Sekunden", s < 10, "%.1f s" % s)
r = I.ereignislog(b"<Revision>" + EINTRAG * 600000 + b"</Revision>", "a.xml")           # 46 MB, 1,8 Mio. Elemente
pruefe("Revisionsliste mit 600 000 Einträgen (46 MB) wird gelesen", isinstance(r, dict) and r["stat"]["zeilen"] > 0, r if not isinstance(r, dict) else r["stat"])
del r, P
a, s, t = abgewiesen(I.ereignislog, BREIT, "a.xml", "2 000 000 Elemente"); pruefe("mehr als 2 000 000 Elemente: abgewiesen mit Meldung", a, t)

print("Übliche Dateien wie bisher")
r = I.ereignislog(b"<?xml version='1.0'?><Revision>" + EINTRAG * 20000 + b"</Revision>", "a.xml")
pruefe("Revisionsliste mit 20 000 Einträgen wird gelesen", isinstance(r, dict) and r["stat"]["zeilen"] > 0 and "Hekatron" in r["fmt"], r if not isinstance(r, dict) else r["stat"])
genau = b"<Revision>" + b"<a>" * 97 + EINTRAG + b"</a>" * 97 + b"</Revision>"                # Revision + 97 × a + RevisionEntry + Kind = 100 Ebenen
pruefe("genau 100 Ebenen sind erlaubt", isinstance(I.ereignislog(genau, "a.xml"), dict))
a, s, t = abgewiesen(I.ereignislog, genau.replace(b"<a>" * 97, b"<a>" * 98).replace(b"</a>" * 97, b"</a>" * 98), "a.xml", "100 Ebenen"); pruefe("101 Ebenen nicht", a, t)
P = I.melderquelle(zipb(beispiel()), "inspire.zip")
pruefe("Inspire-Beispiel wird gelesen wie bisher", isinstance(P, dict) and len(P.get("teilnehmer") or []) > 0, P if not isinstance(P, dict) else list(P))
a, s, t = abgewiesen(I.ereignislog, b"<Revision><a></Revision>", "a.xml", "fehlerhaft"); pruefe("fehlerhafte XML-Datei: Meldung wie bisher", a, t)
a, s, t = abgewiesen(I.ereignislog, b'<?xml version="1.0"?><!DOCTYPE l [<!ENTITY x SYSTEM "file:///etc/hostname">]><Revision><RevisionEntry><Text>&x;</Text></RevisionEntry></Revision>', "a.xml", "fehlerhaft")
pruefe("Verweise auf fremde Dateien werden nicht aufgelöst", a, t)

print("Schnittstelle")
from sicherheit_test import Umgebung, req
U = Umgebung()
try:
    U.start_host(); U.einrichten(("tom",))
    T = U.tok["tom"]
    s, x = req(U.host, "/api/ereignislog", None, T, "POST", roh=b"<Revision>" + EINTRAG * 2000 + b"</Revision>", kopf={"X-Dateiname": "a.xml"})
    pruefe("übliche Datei: gelesen", s == 200 and x.get("stat", {}).get("zeilen", 0) > 0, (s, str(x)[:200]))
    import http.client, json
    for laenge, erwartet in ((100 * 1048576 + 1, 413), (100 * 1048576, 100)):      # nur die angekündigte Länge: der Server entscheidet vor dem Hochladen
        c = http.client.HTTPConnection("127.0.0.1", U.hp, timeout=20)
        c.putrequest("POST", "/api/ereignislog"); c.putheader("Authorization", "Bearer " + T); c.putheader("Content-Length", str(laenge)); c.putheader("X-Dateiname", "a.csv")
        if erwartet == 100:
            c.putheader("Expect", "100-continue")
        c.endheaders()
        if erwartet == 413:
            a = c.getresponse(); x = json.loads(a.read() or b"{}")
            pruefe("Datei über 100 MB: 413 mit Meldung, ohne dass sie hochgeladen wird", a.status == 413 and "100 MB" in str(x.get("fehler", "")), (a.status, str(x)[:200]))
        else:
            c.sock.settimeout(1.5)
            try:
                kopf = c.sock.recv(200)
            except OSError:
                kopf = b""
            pruefe("Datei mit genau 100 MB wird nicht vorab abgewiesen", b" 413 " not in kopf, kopf)
        c.close()
    s, x = req(U.host, "/api/ereignislog", None, T, "POST", roh=TIEF, kopf={"X-Dateiname": "a.xml"})
    pruefe("zu tiefe XML-Datei: 422 mit Meldung", s == 422 and "100 Ebenen" in str(x.get("fehler", "")), (s, str(x)[:200]))
    s, x = req(U.host, "/api/ich", None, T); pruefe("der Server antwortet danach weiter", s == 200, s)
finally:
    U.ende()

print("\n%d Prüfungen bestanden, %d fehlgeschlagen" % (ok, len(fehler)))
sys.exit(1 if fehler else 0)
