"""Vertrauliches im öffentlichen Repository verhindern (Prüfung vom 21.12.2026): alle eingecheckten Dateien werden geprüft auf
- verbotene Dateiarten (Signaturschlüssel, Zertifikate mit privatem Schlüssel, .env, Ordner „Fachwissen“),
- private Schlüssel, GitHub-Tokens und Kennwörter von Schlüsseln im Inhalt,
- Mailadressen außerhalb erfundener Domains (example.org/.com/.net, *.example, *.test, *.invalid),
- Dateien, die byte-gleich mit bekannten Herstellerexporten aus „Fachwissen“ sind (nur SHA-1, keine Inhalte).
Schlägt der Test an: die Datei aus dem Commit nehmen bzw. durch erfundene Daten ersetzen – nicht den Test abschwächen (CLAUDE.md, MITARBEIT.md).
Aufruf: python3 tests/vertraulich_test.py"""
import hashlib, os, re, subprocess, sys
import zipfile

B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok_n = fehl = 0
def pruefe(b, t):
    global ok_n, fehl
    if b: ok_n += 1
    else: fehl += 1; print("FEHLER", t)

VERBOTEN = re.compile(r'(^|/)(keystore/|Fachwissen/|signatur\.properties$|\.env(\..*)?$|GitHub-Secrets[^/]*$)|\.(jks|keystore|p12|pfx|pem|key|p8)$', re.I)
INHALT = [
    (re.compile(rb'-----BEGIN [A-Z ]*PRIVATE KEY-----'), "privater Schlüssel"),
    (re.compile(rb'\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})'), "GitHub-Token"),
    (re.compile(rb'(?im)\b(store|key)Pass(word)?\s*[=:]\s*["\']?[^\s"\'(){}$]{4,}["\']?\s*$'), "Kennwort eines Schlüssels"),
]
MAIL = re.compile(rb'[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}')
MAIL_ERLAUBT = re.compile(rb'@((.+\.)?example\.(org|com|net)|.+\.(example|test|invalid))$', re.I)
# SHA-1 der Herstellerexporte und Bücher aus „Fachwissen“ (Stand 21.12.2026), Inhalt mit LF-Zeilenenden; enthält keine Daten
FACHWISSEN = {
    "47f2fd7058af49c56e8b08a5d6528e0c14f4b437",
    "84afe43042e2586a66b558c753a4c08681782219",
    "70795ea035045d05e2a7a47464176f6a2ddff170",
    "eb765b7db5ab6281cbe53bd7de9d7b8d53719fb9",
    "dbbc40095cc498e1258f3b803adf678e2694fbbc",
    "2b41d304ec1d9253df70683ac9ba42fbe03ef067",
    "ae75605e729948dd36275a190ea1e5a26693bf3b",
    "473645d9281b83538313170108fe61d6533c72a2",
    "f2397ae5e1bd86bba1e835ddc438ea36bbebfda2",
    "65957f1ff2e710ec49f1c9029ee3a852237e9014",
    "2f261879f38cbeb75845c56aad2e74c4f36cb77a",
    "730b6329a2e6bd65ba5409b0048abc7ad76eec70",
    "fe8202db4aae1176ad180acf8ef39ff5616ec522",
    "c239c76bcf9c7dcd9ff9cd34343ce2b11bac27cc",
    "94b309e513c4bce459de453bcba43aa68a699f72",
    "5e1dbabd5eaa34d76a83fa536498717704825f84",
    "ae0074411c8a7ef1a9b381678e072a6494ea0b3c",
    "489eddff4699c8fd769be501dbdbbbec372d1016",
    "1e5f71e47cff9e8255c909d4d36c0daf493f53da",
    "fb76d076f34c447ec98c05618cfbb46cf61e81ed",
    "7e9cb50ec9cffa8194db0d4df4d95600922b3477",
    "3e6a15278df4cd1a1b7bddf1b5695052cf9d91e0",
    "91a8b66fcfd530c6d4445cbc284da7401defbc86",
    "5a8785ad5f003d9826266ca82bc59221ffc89f95",
    "b78a9234fe2f5e1061b224bfcc5e5df3c4c93897",
    "7425fef056f4c4dc70102bbdb015cbdc9dd3090f",
    "f8ebfc72c9c64b265407bc3ee2770eecc47906d2",
    "8617ce5e65327c1125bd076bb7763eab7c6e7b7b",
    "92614eb1b049841509d0a891ac665fd6faca5cee",
    "a665f3df105442a0a224a1ecb1f61138751998ba",
    "be74ff5172bd1c57cf574c30dd177fc34536c3bc",
    "fb64d07ec31cd94fb9feb77704639f6103b15d2b",
    "9f40b8be6233d24fdb6e3017b4d7b2c4bbc9acc6",
    "66ed524279a77f4770a2bc9aec225e0f9cf5c4a4",
    "de1f2a1ace8cdfee5ee508860f2857acb96a1177",
    "f91c64e65f01476c49db45b20e69e2e4975c4f12",
    "de28200ab47a66566495a23a6f45b848f236a6c8",
    "d453ada474a2122bfe0369cda7e1ec538f6aac60",
    "dec51e6dbc70619c62edb1115298d8d36ac8f386",
    "8d83c21dd5c02f60b955806070089c9bd76b1c66",
    "6c1f7ee1b69df865ab832e72b18b09aa3233069f",
    "a547f234fc2c95d229fba97684e02aa4903709c6",
    "ac01b1234699994b09a0e47d7564baedf457ca57",
}

dateien = [f for f in subprocess.run(["git", "-C", B, "ls-files", "-z"], capture_output=True, check=True).stdout.decode("utf-8").split("\0") if f]
pruefe(len(dateien) > 100, "Dateiliste aus git gelesen (%d)" % len(dateien))
for f in dateien:
    pruefe(not VERBOTEN.search(f), "verbotene Datei im Repository: " + f)
    pfad = os.path.join(B, f)
    if not os.path.isfile(pfad) or os.path.getsize(pfad) > 20_000_000 or f == "tests/vertraulich_test.py": continue
    d = open(pfad, "rb").read()
    for r, art in INHALT:
        pruefe(not r.search(d), "%s in %s" % (art, f))
    for m in MAIL.finditer(d):
        pruefe(bool(MAIL_ERLAUBT.search(m.group(0))), "Mailadresse ohne erfundene Domain in %s: %s" % (f, m.group(0).decode("utf-8", "replace")))
    lf = d.replace(b"\r\n", b"\n")
    pruefe(not {hashlib.sha1(d).hexdigest(), hashlib.sha1(lf).hexdigest(), hashlib.sha1(lf.replace(b"\n", b"\r\n")).hexdigest()} & FACHWISSEN, "Datei ist eine Kopie aus „Fachwissen“: " + f)

# Office-Dateien tragen Verfasser und Pfade in ihren Eigenschaften (gepackt, für die Muster oben unsichtbar): Vorlagen nennen keine Personen
for f in [x for x in dateien if x.startswith("web/vorlagen/") and x.endswith((".docx", ".xlsx"))]:
    with zipfile.ZipFile(os.path.join(B, f)) as z:
        kern = z.read("docProps/core.xml").decode("utf-8") if "docProps/core.xml" in z.namelist() else ""
        pruefe(all(n in ("", "BMA Servicebuch") for n in re.findall(r"<(?:dc:creator|cp:lastModifiedBy)>([^<]*)", kern)), "Vorlage nennt einen Verfasser in den Dateieigenschaften: " + f)
        pruefe(not any(re.search(rb"[A-Z]:[\\/]+Users|/home/", z.read(n)) for n in z.namelist() if n.endswith((".xml", ".rels"))), "Vorlage enthält einen Pfad mit Benutzernamen: " + f)

# Selbstprüfung der Muster (damit der Test nicht still nichts findet)
pruefe(VERBOTEN.search("keystore/x.jks") and VERBOTEN.search("a/servicebuch.jks") and VERBOTEN.search(".env") and VERBOTEN.search("Fachwissen/Esser/x.csv") and not VERBOTEN.search("web/js/app.js"), "Muster: verbotene Dateiarten")
pruefe(INHALT[2][0].search(b"storePassword=geheim123") and not INHALT[2][0].search(b'storePassword = System.getenv("SB_KEYSTORE_PW") ?: ""'), "Muster: Kennwort eines Schlüssels")
pruefe(MAIL_ERLAUBT.search(b"tom@firma.example") and MAIL_ERLAUBT.search(b"a@example.org") and not MAIL_ERLAUBT.search(b"max@gmail.com"), "Muster: Mailadressen")
print("Vertraulich: %d bestanden, %d fehlgeschlagen" % (ok_n, fehl))
sys.exit(1 if fehl else 0)
