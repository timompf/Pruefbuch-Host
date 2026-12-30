"""BMA Servicebuch – HTML → PDF für den Mail-Versand und PDF verkleinern für Pläne.
- Protokolle liegen als HTML vor; als Anhang gehen sie immer als PDF. Der Server nutzt dazu ein installiertes Edge, Chrome oder Chromium
  ohne Fenster (headless). Windows hat Edge immer. Eigener Pfad: einstellungen.json "pdf_browser" (oder Umgebungsvariable SB_PDF_BROWSER).
- Pläne verkleinern: Ghostscript, wenn installiert. Eigener Pfad: einstellungen.json "ghostscript" (oder Umgebungsvariable SB_GS).
"""
import html, http.server, os, re, secrets, shutil, subprocess, sys, tempfile, threading
from pathlib import Path

ZEITLIMIT = 90
_lock = threading.Lock()   # Browser nicht parallel starten (Speicher auf kleinen Servern)


EIGEN = {"browser": "", "gs": ""}   # vom Server aus einstellungen.json gesetzt


def _kandidaten():
    eig = EIGEN["browser"] or os.environ.get("SB_PDF_BROWSER")
    if eig:
        yield eig
        return
    if sys.platform.startswith("win"):
        for basis in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LocalAppData")):
            if basis:
                yield os.path.join(basis, "Microsoft", "Edge", "Application", "msedge.exe")
                yield os.path.join(basis, "Google", "Chrome", "Application", "chrome.exe")
                yield os.path.join(basis, "Chromium", "Application", "chrome.exe")
    elif sys.platform == "darwin":
        yield "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        yield "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
        yield "/Applications/Chromium.app/Contents/MacOS/Chromium"
    for n in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge", "microsoft-edge-stable", "msedge", "chrome"):
        p = shutil.which(n)
        if p:
            yield p


def verfuegbar():
    """Pfad des Wandlers oder None."""
    for k in _kandidaten():
        if k and os.path.isfile(k) and os.access(k, os.X_OK):
            return k
    return None


_GEFAHR_TAGS = r"script|iframe|frame|frameset|object|embed|applet|link|base|form|input|button|textarea|select|audio|video|source|track|portal|noscript|template"
CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"


_TAG = re.compile(r"<[a-zA-Z/!?][^<>\"']*(?:(?:\"[^\"]*\"|'[^']*')[^<>\"']*)*>")


def html_bereinigen(html):
    """HTML aus dem Browser für die PDF (Dokumente, 1.7.0): keine Skripte, Frames, eingebetteten Objekte, Weiterleitungen, Ereignis-Attribute,
    Datei- oder Netzadressen (nur data:-Bilder); dazu eine Content-Security-Policy. Attribute entfallen nur in Tags – Text wie „data =5“ bleibt.
    Die Bereinigung ist die zweite Sicherung: Was die Seite laden und ausführen darf, legt html_zu_pdf über die Kopfzeilen fest."""
    import re
    h = str(html or "")
    h = re.sub(r"<(%s)\b[^>]*>.*?</\1\s*>" % _GEFAHR_TAGS, "", h, flags=re.I | re.S)
    h = re.sub(r"</?(%s)\b[^>]*>" % _GEFAHR_TAGS, "", h, flags=re.I)
    h = re.sub(r"<meta\b(?![^>]*\bcharset=)[^>]*>", "", h, flags=re.I)

    def attribute(m):
        t = re.sub(r"\son[a-z]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", "", m.group(0), flags=re.I)
        return re.sub(r"\s(src|href|xlink:href|srcset|poster|background|data|action|formaction)\s*=\s*(\"(?!data:image/|#)[^\"]*\"|'(?!data:image/|#)[^']*'|(?![\"']|data:image/|#)[^\s>]+)", "", t, flags=re.I)
    h = _TAG.sub(attribute, h)
    h = re.sub(r"url\(\s*(?![\"']?data:)[^)]*\)", "none", h, flags=re.I)
    h = re.sub(r"@import[^;]*;", "", h, flags=re.I)
    meta = '<meta http-equiv="Content-Security-Policy" content="%s">' % CSP
    if re.search(r"<head[^>]*>", h, re.I):
        h = re.sub(r"(<head[^>]*>)", r"\1" + meta, h, count=1, flags=re.I)
    else:
        h = meta + h
    return h


class _Ausgabe:
    """Liefert dem Wandler genau ein Dokument, und zwar nur über 127.0.0.1. Die Kopfzeilen legen fest, was die Seite darf: keine Skripte,
    keine Rahmen, keine Weiterleitung, nichts nachladen außer Bildern und Schriften, die im Dokument selbst stehen (data:). Das gilt für die
    ganze Seite, gleich wie ihr HTML aufgebaut ist. Jede andere Anfrage – der Wandler bekommt diese Adresse auch als Proxy – wird abgelehnt:
    So erreicht er weder das Netz noch andere Dienste."""

    def __init__(self, daten):
        pfad = "/" + secrets.token_urlsafe(24) + ".html"

        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path != pfad:
                    return self.send_error(403)
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(daten)))
                self.send_header("Content-Security-Policy", CSP + "; sandbox")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(daten)

            def do_CONNECT(self):
                self.send_error(403)
            do_POST = do_PUT = do_HEAD = do_CONNECT

            def log_message(self, *a):
                pass

        self.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.srv.daemon_threads = True
        self.basis = "http://127.0.0.1:%d" % self.srv.server_port
        self.adresse = self.basis + pfad

    def __enter__(self):
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    def __exit__(self, *a):
        self.srv.shutdown()
        self.srv.server_close()


def html_zu_pdf(html, sicher=False):
    """HTML (vollständiges Dokument) → PDF-Bytes. RuntimeError, wenn kein Wandler da ist oder die Umwandlung scheitert.
    Die Seite zeigt nur, was im Dokument selbst steht (siehe _Ausgabe). sicher=True: HTML zusätzlich bereinigen."""
    if sicher:
        html = html_bereinigen(html)
    w = verfuegbar()
    if w is None:
        raise RuntimeError("Kein PDF-Wandler gefunden – bitte Microsoft Edge, Google Chrome oder Chromium installieren "
                           "am Server installieren (oder den Pfad in einstellungen.json unter \"pdf_browser\" angeben).")
    with tempfile.TemporaryDirectory(prefix="sb_pdf_") as d:
        ziel = Path(d) / "dok.pdf"
        with _Ausgabe(str(html or "").encode("utf-8")) as aus:
            args = [w, "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
                    "--disable-remote-fonts", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-default-apps",
                    "--disable-domain-reliability", "--no-pings", f"--proxy-server={aus.basis}",
                    "--hide-scrollbars", f"--user-data-dir={Path(d) / 'profil'}", "--no-pdf-header-footer", "--print-to-pdf-no-header",
                    f"--print-to-pdf={ziel}", aus.adresse]
            with _lock:
                try:
                    r = subprocess.run(args, capture_output=True, timeout=ZEITLIMIT,
                                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
                except subprocess.TimeoutExpired:
                    raise RuntimeError("PDF-Erzeugung dauerte zu lange.")
                except OSError as e:
                    raise RuntimeError(f"PDF-Wandler ließ sich nicht starten ({e}).")
            if not ziel.exists():
                raise RuntimeError("PDF-Erzeugung fehlgeschlagen: " + (r.stderr or b"").decode(errors="replace")[-300:])
        b = ziel.read_bytes()
    if b[:5] != b"%PDF-":
        raise RuntimeError("PDF-Erzeugung fehlgeschlagen (keine PDF-Datei).")
    return b


# ---------- PDF verkleinern (Pläne) – Ghostscript, nur am Server ----------
_gs_ok = {}


def gs_pfad():
    """Pfad eines lauffähigen Ghostscript oder None."""
    eig = EIGEN["gs"] or os.environ.get("SB_GS")
    for k in ([eig] if eig else [shutil.which(n) for n in ("gs", "gswin64c", "gswin32c")]):
        if not k or not os.path.isfile(k) or not os.access(k, os.X_OK):
            continue
        if k not in _gs_ok:
            try:
                r = subprocess.run([k, "--version"], capture_output=True, timeout=15,
                                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
                _gs_ok[k] = r.returncode == 0 and bool(r.stdout.strip())
            except (OSError, subprocess.SubprocessError):
                _gs_ok[k] = False
        if _gs_ok[k]:
            return k
    return None


def pdf_verkleinern(daten, timeout=60):
    """PDF neu schreiben, Bilder auf 150 dpi. Gibt die kleinere Fassung zurück – oder None (kein PDF, kein Ghostscript, Fehler, Zeitlimit, nicht kleiner)."""
    if not isinstance(daten, (bytes, bytearray)) or daten[:5] != b"%PDF-":
        return None
    gs = gs_pfad()
    if gs is None:
        return None
    try:
        with tempfile.TemporaryDirectory(prefix="sb_gs_") as d:
            quelle, ziel = Path(d) / "ein.pdf", Path(d) / "aus.pdf"
            quelle.write_bytes(daten)
            r = subprocess.run([gs, "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.5", "-dPDFSETTINGS=/ebook",
                                "-dDetectDuplicateImages=true", "-dAutoRotatePages=/None", f"-sOutputFile={ziel}", str(quelle)], capture_output=True, timeout=timeout,
                               creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
            if r.returncode != 0 or not ziel.exists():
                return None
            b = ziel.read_bytes()
    except (OSError, subprocess.SubprocessError):
        return None
    return b if b[:5] == b"%PDF-" and len(b) < len(daten) else None


class KeinGhostscript(RuntimeError):
    pass


def pdf_seiten(daten, dpi=110, timeout=180, max_seiten=60):
    """Seiten einer PDF als PNG-Bilder (Planbibliothek, seit 1.7.0). Ohne Ghostscript: KeinGhostscript (klare Meldung statt Absturz)."""
    if not isinstance(daten, (bytes, bytearray)) or daten[:5] != b"%PDF-":
        raise ValueError("Keine PDF-Datei.")
    gs = gs_pfad()
    if gs is None:
        raise KeinGhostscript("Für PDF-Pläne braucht der Server Ghostscript (einstellungen.json „ghostscript“). Alternativ den Plan als Bild (PNG/JPG) hochladen.")
    with tempfile.TemporaryDirectory(prefix="sb_gs_") as d:
        quelle = Path(d) / "ein.pdf"
        quelle.write_bytes(daten)
        r = subprocess.run([gs, "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=png16m", "-r%d" % int(dpi), "-dTextAlphaBits=4", "-dGraphicsAlphaBits=4",
                            "-dFirstPage=1", "-dLastPage=%d" % int(max_seiten), "-sOutputFile=%s" % (Path(d) / "s%03d.png"), str(quelle)], capture_output=True, timeout=timeout,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
        seiten = sorted(Path(d).glob("s*.png"))
        if r.returncode != 0 or not seiten:
            raise ValueError("Die PDF konnte nicht in Bilder gewandelt werden.")
        return [x.read_bytes() for x in seiten]


# ---------- Beschriftungen aus Plänen lesen (Melder erkennen, 23.12.2026) – Ghostscript, nur am Server ----------
MAX_TEXTE = 4000          # je Seite
MAX_TEXTE_GESAMT = 12000  # je Plan (die Texte stehen am Datensatz des Plans und gehen auf alle Geräte)
_SPAN = re.compile(r'<span bbox="(-?\d+) (-?\d+) (-?\d+) (-?\d+)"[^>]*? size="([\d.]+)"[^>]*>(.*?)</span>', re.S)
_ZEICHEN = re.compile(r'<char [^>]*? c="([^"]*)"')
_TRENNER = re.compile(r"[/.\-–—−]")
_FERTIG = re.compile(r"\d\s*[/.\-–—−]\s*\d")
_NUMMER = re.compile(r"^(?:(?:[A-ZÄÖÜ]{1,4}[.:]?\s*)?\d{1,3}\s*[AB]?\s*[/\-–—−]|[A-ZÄÖÜ]{1,4}[.:]?\s*\d{1,3}\s*\.|\d{1,3}\s*[AB]\s*\.)\s*\d{1,3}$", re.I)
_MASSSTAB = re.compile(r"^(?:M\.?\s*)?1\s*/\s*(?:10|20|25|50|75|100|200|250|500)$", re.I)
_WICHTIG = re.compile(r"\d|^[A-Za-zÄÖÜ/]{1,6}$")   # Nummern und mögliche Kürzel von Meldertypen; Raumnamen und Legenden bleiben weg


def png_groesse(b):
    """(Breite, Höhe) eines PNG aus dem Dateikopf."""
    return int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big")


def _anschluss(links, rechts, abstand):
    """Gehören zwei Stücke derselben Zeile zusammen? abstand in Schriftgrößen. Um „/“, „-“ und „.“ sind größere Lücken erlaubt („3   -   12“),
    zwei vollständige Beschriftungen nebeneinander („5/1  5/2“) bleiben getrennt."""
    if _FERTIG.search(links) and _FERTIG.search(rechts):
        return False
    trenner = _TRENNER.search(links[-1:]) or _TRENNER.search(rechts[:1])
    return -0.3 <= abstand <= (1.6 if trenner else 0.8)


def texte_ordnen(seite, breite, hoehe):
    """Eine Seite der Ghostscript-Ausgabe (txtwrite, TextFormat=0; Koordinaten in Punkt, y nach unten) → [[Text, x, y, h]].
    x, y = Mitte des Textes relativ zur Seite (0…1), h = Schriftgröße relativ zur Breite. Zeichnungsprogramme schreiben „3“ „/“ „12“ oft als
    einzelne Stücke: Was in derselben Zeile unmittelbar anschließt, wird zusammengesetzt."""
    stuecke = []
    for m in _SPAN.finditer(seite):
        x0, y0, x1, y1 = (int(m.group(i)) for i in range(1, 5))
        t = html.unescape("".join(_ZEICHEN.findall(m.group(6))))
        gr = float(m.group(5)) or 1.0
        waagrecht = abs(y1 - y0) <= 1
        v = stuecke[-1] if stuecke else None
        if v and waagrecht and v["w"] and abs(v["y0"] - y0) <= 0.2 * gr and abs(v["gr"] - gr) < 0.2 * gr and _anschluss(v["t"], t, (x0 - v["x1"]) / gr):
            v["t"] += (" " if x0 - v["x1"] > 0.3 * gr else "") + t
            v["x1"] = max(v["x1"], x1)
        else:
            stuecke.append({"t": t, "x0": x0, "y0": y0, "x1": x1, "y1": y1, "gr": gr, "w": waagrecht})
    aus = []
    for s in stuecke:
        t = re.sub(r"\s+", " ", s["t"]).strip()
        if not t or len(t) > 40 or not _WICHTIG.search(t):
            continue
        # y ist die Grundlinie: bei waagrechtem Text liegt die Mitte ein Drittel der Schriftgröße darüber
        x, y = (s["x0"] + s["x1"]) / 2 / breite, ((s["y0"] + s["y1"]) / 2 - (s["gr"] * 0.35 if s["w"] else 0)) / hoehe
        if 0 <= x <= 1 and 0 <= y <= 1:
            aus.append([t, round(x, 4), round(y, 4), round(s["gr"] / breite, 5)])
    return aus[:MAX_TEXTE]


def nummern_im_text(texte):
    """Stehen im Text der PDF Beschriftungen wie „3/12“ oder „K 3A/2“? Einzelne Treffer zählen nicht (Schriftfeld), Zahlen mit Punkt nur mit Kürzel oder A/B (sonst Maße)."""
    L = [t[0].strip() for s in texte or [] for t in s.get("t") or []]
    return sum(1 for t in L if _NUMMER.match(t) and not _MASSSTAB.match(t)) >= 3


FEIN_DPI, FEIN_KANTE, FEIN_SEITEN = 300, 7000, 20   # höchste Auflösung, längste Seite in Bildpunkten, mehr Seiten bleiben grob


def pdf_seiten_fein(daten, groessen, timeout=240):
    """Seiten als JPEG in der Auflösung, die zum Lesen kleiner Beschriftungen nötig ist; längste Seite höchstens FEIN_KANTE Bildpunkte. groessen in Punkt [(b, h), …]."""
    gs = gs_pfad()
    if gs is None or not groessen or len(groessen) > FEIN_SEITEN:
        return []
    dpi = min(FEIN_DPI, int(FEIN_KANTE * 72 / max(max(g) for g in groessen)))
    if dpi <= 110:
        return []
    with tempfile.TemporaryDirectory(prefix="sb_gs_") as d:
        quelle = Path(d) / "ein.pdf"
        quelle.write_bytes(daten)
        r = subprocess.run([gs, "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=jpeg", "-dJPEGQ=88", "-r%d" % dpi, "-dTextAlphaBits=4", "-dGraphicsAlphaBits=4",
                            "-dFirstPage=1", "-dLastPage=%d" % len(groessen), "-sOutputFile=%s" % (Path(d) / "s%03d.jpg"), str(quelle)], capture_output=True, timeout=timeout,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
        return [x.read_bytes() for x in sorted(Path(d).glob("s*.jpg"))] if r.returncode == 0 else []


def pdf_texte(daten, groessen, timeout=120):
    """Beschriftungen je Seite: [{"r": Höhe/Breite, "t": [[Text, x, y, h], …]}]. groessen = Seitengrößen in Punkt [(b, h), …] wie die Seitenbilder.
    Ohne Text (Scan, als Linien gezeichnete Schrift) bleiben die Listen leer. Fehler → [] – der Plan selbst ist davon unabhängig."""
    gs = gs_pfad()
    if gs is None or not groessen:
        return []
    try:
        with tempfile.TemporaryDirectory(prefix="sb_gs_") as d:
            quelle, ziel = Path(d) / "ein.pdf", Path(d) / "text.xml"
            quelle.write_bytes(daten)
            subprocess.run([gs, "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=txtwrite", "-dTextFormat=0", "-dFirstPage=1", "-dLastPage=%d" % len(groessen),
                            "-sOutputFile=%s" % ziel, str(quelle)], capture_output=True, timeout=timeout,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform.startswith("win") else 0)
            roh = ziel.read_text(encoding="utf-8", errors="replace")
    except (OSError, subprocess.SubprocessError):
        return []
    seiten = re.findall(r"<page>(.*?)</page>", roh, re.S)
    if len(seiten) != len(groessen):   # Zuordnung zur Seite wäre unsicher
        return []
    aus, rest = [], MAX_TEXTE_GESAMT
    for s, (b, h) in zip(seiten, groessen):
        t = texte_ordnen(s, b, h)[:rest]
        rest -= len(t)
        aus.append({"r": round(h / b, 4), "t": t})
    return aus
