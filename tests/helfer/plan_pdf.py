"""Erfundener Grundriss als PDF mit echtem Text (Melder erkennen, 23.12.2026) – ohne Zusatzpakete.
plan_pdf([[(x, y, Text, Größe), …], …], linien=[(x0, y0, x1, y1), …]) → Bytes; A4 quer, Koordinaten in Punkt von unten links."""


def plan_pdf(seiten, linien=()):
    obj, kinder = [None, None, b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"], []
    for texte in seiten:
        c = "".join("%g %g m %g %g l S\n" % l for l in linien)
        c += "".join("BT /F1 %g Tf %g %g Td (%s) Tj ET\n" % (g, x, y, t.replace("(", "\\(").replace(")", "\\)")) for x, y, t, g in texte)
        b = c.encode("latin-1")
        obj.append(b"<< /Length %d >>\nstream\n%s\nendstream" % (len(b), b))
        obj.append(b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>" % len(obj))
        kinder.append(len(obj))
    obj[0] = b"<< /Type /Catalog /Pages 2 0 R >>"
    obj[1] = b"<< /Type /Pages /Count %d /Kids [%s] >>" % (len(kinder), b" ".join(b"%d 0 R" % k for k in kinder))
    aus, lage = b"%PDF-1.4\n", []
    for i, o in enumerate(obj):
        lage.append(len(aus)); aus += b"%d 0 obj\n%s\nendobj\n" % (i + 1, o)
    x = len(aus)
    aus += b"xref\n0 %d\n0000000000 65535 f \n" % (len(obj) + 1) + b"".join(b"%010d 00000 n \n" % p for p in lage)
    return aus + b"trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(obj) + 1, x)


RAUM = [(60, 60, 780, 60), (780, 60, 780, 540), (780, 540, 60, 540), (60, 540, 60, 60), (300, 60, 300, 540), (540, 60, 540, 540), (60, 300, 780, 300)]
# Anlage a1 der Browsertests hat MG 1 mit den Meldern 1–3; 1/4 (als „1 - 4“), MG 5 (DKM) und MG 6 (ohne Kürzel) sind neu, „Blatt 1/2“ und „M 1/100“ keine Melder
MELDER = [(150, 420, "1/1", 9), (400, 420, "1/2", 9), (640, 420, "001/003", 9), (150, 180, "1 - 4", 9), (400, 180, "5/1", 9), (400, 169, "DKM", 9), (640, 180, "5/2 DKM", 9),
          (700, 100, "6/1", 9), (90, 510, "Büro 12", 11), (330, 510, "Lager", 11), (700, 30, "Blatt 1/2", 9), (600, 30, "M 1/100", 9)]


def scan_pdf(png, breite=842):
    """PDF, deren Seite nur aus einem Bild besteht (wie ein Scan). png: Bytes einer PNG ohne Zeilensprung (Palette, Grau oder RGB)."""
    import struct
    i, idat, pal = 8, b"", b""
    while i < len(png):
        n, typ = struct.unpack(">I", png[i:i + 4])[0], png[i + 4:i + 8]
        d = png[i + 8:i + 8 + n]; i += 12 + n
        if typ == b"IHDR":
            b, h, tiefe, art = struct.unpack(">IIBB", d[:10])
        elif typ == b"PLTE":
            pal = d
        elif typ == b"IDAT":
            idat += d
    raum = b"[/Indexed /DeviceRGB %d <%s>]" % (len(pal) // 3 - 1, pal.hex().encode()) if art == 3 else b"/DeviceGray" if art == 0 else b"/DeviceRGB"
    hoch = breite * h / b
    inhalt = b"q %g 0 0 %g 0 0 cm /B Do Q" % (breite, hoch)
    obj = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Count 1 /Kids [5 0 R] >>",
           b"<< /Type /XObject /Subtype /Image /Width %d /Height %d /BitsPerComponent %d /ColorSpace %s /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors %d /BitsPerComponent %d /Columns %d >> /Length %d >>\nstream\n%s\nendstream" % (b, h, tiefe, raum, 3 if art == 2 else 1, tiefe, b, len(idat), idat),
           b"<< /Length %d >>\nstream\n%s\nendstream" % (len(inhalt), inhalt),
           b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %g %g] /Resources << /XObject << /B 3 0 R >> >> /Contents 4 0 R >>" % (breite, hoch)]
    aus, lage = b"%PDF-1.4\n", []
    for k, o in enumerate(obj):
        lage.append(len(aus)); aus += b"%d 0 obj\n%s\nendobj\n" % (k + 1, o)
    x = len(aus)
    aus += b"xref\n0 %d\n0000000000 65535 f \n" % (len(obj) + 1) + b"".join(b"%010d 00000 n \n" % p for p in lage)
    return aus + b"trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(obj) + 1, x)
