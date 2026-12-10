"""BMA Servicebuch – HTML → PDF für den Mail-Versand und PDF verkleinern für Pläne (aus dem Service Assistant v87/v89).
- Protokolle liegen als HTML vor; als Anhang gehen sie immer als PDF. Der Server nutzt dazu ein installiertes Edge, Chrome oder Chromium
  ohne Fenster (headless). Windows hat Edge immer. Eigener Pfad: einstellungen.json "pdf_browser" (oder Umgebungsvariable SB_PDF_BROWSER).
- Pläne verkleinern: Ghostscript, wenn installiert. Eigener Pfad: einstellungen.json "ghostscript" (oder Umgebungsvariable SB_GS).
"""
import os, shutil, subprocess, sys, tempfile, threading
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


def html_bereinigen(html):
    """HTML aus dem Browser für die PDF (Dokumente, 1.7.0): keine Skripte, Frames, eingebetteten Objekte, Weiterleitungen, Ereignis-Attribute,
    Datei- oder Netzadressen (nur data:-Bilder); dazu eine Content-Security-Policy. Der Wandler öffnet die Seite als Datei – sonst ließe sich
    über <iframe src="file:///…"> eine Datei des Servers in die PDF holen."""
    import re
    h = str(html or "")
    h = re.sub(r"<(%s)\b[^>]*>.*?</\1\s*>" % _GEFAHR_TAGS, "", h, flags=re.I | re.S)
    h = re.sub(r"</?(%s)\b[^>]*>" % _GEFAHR_TAGS, "", h, flags=re.I)
    h = re.sub(r"<meta\b(?![^>]*\bcharset=)[^>]*>", "", h, flags=re.I)
    h = re.sub(r"\son[a-z]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", "", h, flags=re.I)
    h = re.sub(r"\s(src|href|xlink:href|srcset|poster|background|data|action|formaction)\s*=\s*(\"(?!data:image/|#)[^\"]*\"|'(?!data:image/|#)[^']*'|(?![\"']|data:image/|#)[^\s>]+)", "", h, flags=re.I)
    h = re.sub(r"url\(\s*(?![\"']?data:)[^)]*\)", "none", h, flags=re.I)
    h = re.sub(r"@import[^;]*;", "", h, flags=re.I)
    meta = '<meta http-equiv="Content-Security-Policy" content="%s">' % CSP
    if re.search(r"<head[^>]*>", h, re.I):
        h = re.sub(r"(<head[^>]*>)", r"\1" + meta, h, count=1, flags=re.I)
    else:
        h = meta + h
    return h


def html_zu_pdf(html, sicher=False):
    """HTML (vollständiges Dokument) → PDF-Bytes. RuntimeError, wenn kein Wandler da ist oder die Umwandlung scheitert.
    sicher=True: HTML aus dem Browser – bereinigen (Content-Security-Policy ohne Skripte, Frames und Ladevorgänge)."""
    if sicher:
        html = html_bereinigen(html)
    w = verfuegbar()
    if w is None:
        raise RuntimeError("Kein PDF-Wandler gefunden – bitte Microsoft Edge, Google Chrome oder Chromium installieren "
                           "am Server installieren (oder den Pfad in einstellungen.json unter \"pdf_browser\" angeben).")
    with tempfile.TemporaryDirectory(prefix="sb_pdf_") as d:
        quelle, ziel = Path(d) / "dok.html", Path(d) / "dok.pdf"
        quelle.write_text(html, encoding="utf-8")
        if True:
            args = [w, "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
                    *(["--disable-remote-fonts"] if sicher else []),   # Skripte, Frames und Ladevorgänge sperrt die CSP der bereinigten Seite
                    "--hide-scrollbars", f"--user-data-dir={Path(d) / 'profil'}", "--no-pdf-header-footer", "--print-to-pdf-no-header",
                    f"--print-to-pdf={ziel}", quelle.as_uri()]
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
