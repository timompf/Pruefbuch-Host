"""Export aus dem Archiv als ZIP: Übersicht für den Browser, CSV, alle Angaben als JSON, Dateien im Original. Rein: bekommt fertige Einträge und schreibt eine Datei.
Eintrag: {typ, id, art, klasse, titel, kunde, objekt, geloescht, von, bis, d, pfad?}"""
import csv
import html
import io
import json
import os
import re
import zipfile

from archiv import ART_NAMEN, KLASSEN

GEPACKT = {"jpg", "jpeg", "png", "gif", "webp", "zip", "pdf", "docx", "xlsx", "pptx", "odt", "ods"}


def tag(s):
    m = re.match(r"^(\d{4})-(\d\d)-(\d\d)", str(s or ""))
    return "%s.%s.%s" % (m.group(3), m.group(2), m.group(1)) if m else ""


def dateiname(e, belegt):
    """Name im ZIP: nur unbedenkliche Zeichen, kein Ordnerwechsel, jeder Name einmal."""
    n = re.sub(r"[^\w .()+\-]+", "_", re.split(r"[\\/]", str(e["titel"]))[-1]).strip(" .")[-120:] or "Datei"
    name, i = n, 1
    while name.lower() in belegt:
        i += 1
        name = "%d_%s" % (i, n)
    belegt.add(name.lower())
    return "dateien/" + name


def zelle(s):
    s = str(s if s is not None else "")
    return "'" + s if s[:1] in "=+-@\t\r" else s          # keine Formeln beim Öffnen in Excel


KOPF = ["Art", "Bezeichnung", "Kunde", "Objekt", "Gelöscht am", "Gelöscht von", "Aufbewahren bis", "Gruppe", "Datei"]


def _zeile(e, ziel):
    return [ART_NAMEN.get(e["art"], e["art"]), e["titel"], e["kunde"], e["objekt"], tag(e["geloescht"]), e["von"] or "", tag(e["bis"]), KLASSEN[e["klasse"]]["name"], ziel or ""]


def uebersicht(E, ziele, erstellt, wer, umfang):
    t = html.escape
    Z = []
    for e in E:
        z = ziele.get(e["id"])
        d = '<a href="%s">Datei öffnen</a>' % t(z) if z else "Datei fehlt am Server" if e["typ"] == "datei" else '<details><summary>Angaben</summary><pre>%s</pre></details>' % t(json.dumps(e["d"], ensure_ascii=False, indent=1)[:20000])
        Z.append("<tr>%s<td>%s</td></tr>" % ("".join("<td>%s</td>" % t(str(x)) for x in _zeile(e, z)[:-1]), d))
    return ("<!doctype html><html lang=de><meta charset=utf-8><meta http-equiv=Content-Security-Policy content=\"default-src 'none'; style-src 'unsafe-inline'\"><meta name=viewport content='width=device-width'>"
            "<title>Archiv – Übersicht</title><style>body{font:15px/1.5 system-ui,sans-serif;margin:2rem;color:#1b1f24}table{border-collapse:collapse;width:100%%}th,td{text-align:left;vertical-align:top;padding:.45rem .6rem;border-top:1px solid #d5dae0}"
            "pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:40rem}</style><h1>Archiv</h1><p>%s, %d Einträge, exportiert am %s von %s</p><table><thead><tr>%s</tr></thead><tbody>%s</tbody></table></html>"
            % (t(umfang), len(E), t(tag(erstellt)), t(wer), "".join("<th>%s</th>" % k for k in KOPF), "".join(Z)))


def schreiben(ziel, E, erstellt, wer, umfang):
    ziele, belegt = {}, set()
    with zipfile.ZipFile(ziel, "w", zipfile.ZIP_DEFLATED, allowZip64=True) as z:
        for e in E:
            if e["typ"] == "datei" and e.get("pfad") and os.path.exists(e["pfad"]):
                n = ziele[e["id"]] = dateiname(e, belegt)
                z.write(e["pfad"], n, zipfile.ZIP_STORED if n.rsplit(".", 1)[-1].lower() in GEPACKT else zipfile.ZIP_DEFLATED)
        z.writestr("uebersicht.html", uebersicht(E, ziele, erstellt, wer, umfang))
        s = io.StringIO()
        w = csv.writer(s, delimiter=";", lineterminator="\r\n")
        w.writerow(KOPF)
        w.writerows([[zelle(x) for x in _zeile(e, ziele.get(e["id"]))] for e in E])
        z.writestr("eintraege.csv", b"\xef\xbb\xbf" + s.getvalue().encode("utf-8"))
        z.writestr("daten.json", json.dumps({"app": "BMA Servicebuch", "inhalt": "Archiv", "erstellt": erstellt, "umfang": umfang,
                                             "eintraege": [dict({k: v for k, v in e.items() if k != "pfad"}, datei=ziele.get(e["id"])) for e in E]}, ensure_ascii=False, indent=1))
