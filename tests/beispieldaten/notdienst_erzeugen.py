"""Erzeugt die erfundene Jahresübersicht „Notdienst“ für den Import-Test: notdienst_jahr.pdf (Chrome: Schriften als Identity-H mit ToUnicode, wie bei „Microsoft Print
to PDF“) und notdienst_jahr.xlsx (openpyxl). Aufbau wie eine übliche Vorlage (zwölf Monatsspalten: Tag, Wochentag, Text, Kalenderwoche; der Name steht am Freitag),
alle Namen und Angaben sind ausgedacht. Aufruf: python3 tests/beispieldaten/notdienst_erzeugen.py"""
import calendar, datetime, json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, ".."))
NAMEN = ["Amsel A.", "Sommer", "Moser", "Doris D.", "Erle-Eich", "Finkenried F."]
MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
WT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
FEIER = {"01-01": "Neujahr", "01-06": "Heilige Drei Könige", "03-26": "Karfreitag", "03-29": "Ostermontag", "05-01": "Tag der Arbeit", "05-06": "Chr. Himmel- fahrt", "05-17": "Pfingst- montag",
         "10-03": "Tag der Dt. Einheit", "10-31": "Reforma- tionstag", "12-24": "Heiligabend", "12-25": "1. Weih- nachtstag", "12-26": "2. Weih- nachtstag", "12-31": "Silvester"}
JAHR = 2027


def zelle(m, t):
    d = datetime.date(JAHR, m, t); f = FEIER.get(d.isoformat()[5:], "")
    n = NAMEN[(d.timetuple().tm_yday // 7) % len(NAMEN)] if d.weekday() == 4 else ""
    return WT[d.weekday()], f, n, str(d.isocalendar()[1]) if d.weekday() == 0 else ""


def pdf():
    from playwright.sync_api import sync_playwright
    from helfer.browser import starten
    zeilen = ""
    for t in range(1, 32):
        zeilen += "<tr>"
        for m in range(1, 13):
            if t > calendar.monthrange(JAHR, m)[1]:
                zeilen += "<td></td><td></td><td></td>"; continue
            w, f, n, k = zelle(m, t)
            zeilen += "<td class=t>%d</td><td class=w>%s</td><td class='x%s'><i>%s</i><span>%s</span></td>" % (t, w, " g" if n else "", k, " ".join(x for x in (f, n) if x))
        zeilen += "</tr>"
    html = """<meta charset=utf-8><style>@page{size:A3 landscape;margin:8mm}body{font-family:Liberation Sans,DejaVu Sans,sans-serif;margin:0}table{border-collapse:collapse;table-layout:fixed;width:100%%}
      td{border:1px solid #999;height:23px;padding:0 2px;font-size:11px;overflow:hidden}.t{width:14px;text-align:right}.w{width:18px}.x{font-size:7px;line-height:8px;white-space:normal}.x i{float:right;font-style:normal;font-size:9px}.g{background:#cfc}
      th{border:1px solid #999;font-size:13px}</style><h3>NOTDIENST-Kalender %d (inkl. Feiertage) <small>Stand 30.11.%d</small></h3><table><tr>%s</tr>%s</table>""" % (JAHR, JAHR - 1, "".join("<th colspan=3>%s</th>" % m for m in MON), zeilen)
    with sync_playwright() as p:
        b = starten(p); s = b.new_page(); s.set_content(html); s.pdf(path=os.path.join(HIER, "notdienst_jahr.pdf"), prefer_css_page_size=True, print_background=True); b.close()


def xlsx():
    import openpyxl
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Kalender"
    ws["A1"] = "NOTDIENST-Kalender %d" % JAHR
    for m in range(1, 13):
        c = (m - 1) * 4 + 1; ws.cell(3, c, MON[m - 1])
        for t in range(1, calendar.monthrange(JAHR, m)[1] + 1):
            w, f, n, k = zelle(m, t); z = 3 + t
            if m % 2:
                ws.cell(z, c, t)
            else:
                x = ws.cell(z, c, datetime.date(JAHR, m, t)); x.number_format = "d"       # viele Vorlagen führen den Tag als Datum
            ws.cell(z, c + 1, w)
            if f or n:
                ws.cell(z, c + 2, " ".join(x for x in (f, n) if x))
            if k:
                ws.cell(z, c + 3, int(k))
    wb.save(os.path.join(HIER, "notdienst_jahr.xlsx"))
    # dieselben Zeilen, wie xlsxBlaetter (importe.js) sie im Browser liest: für den Test ohne Browser
    text = lambda c: "" if c is None else str((c - datetime.date(1899, 12, 30)).days) if isinstance(c, datetime.date) else str(c)
    json.dump([[text(c) for c in r] for r in ws.iter_rows(values_only=True)], open(os.path.join(HIER, "notdienst_jahr_zeilen.json"), "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    pdf(); xlsx()
