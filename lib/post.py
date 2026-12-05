"""BMA Servicebuch – Mail-Versand (aus dem Service Assistant v87): Jeder Benutzer richtet seinen eigenen Ausgangsserver (SMTP) ein.
Dokumente gehen als Anhang, Protokolle immer als PDF (lib/pdfwandler.py). Nur Python-Standardbibliothek."""
import re
import smtplib
import socket
import ssl
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid

MAIL_RX = re.compile(r"^[^@\s<>\"',;]+@[^@\s<>\"',;]+\.[^@\s<>\"',;.]{2,}$")
SICHERHEIT = ("starttls", "ssl", "keine")


class MailFehler(Exception):
    def __init__(self, text, netz=False):
        super().__init__(text)
        self.text, self.netz = text, netz


def _s(v, n=300):
    return str(v if v is not None else "").strip()[:n]


def adressen(v):
    """Liste oder Text („a@b.de; c@d.de“) → bereinigte Liste; ValueError bei ungültigen Adressen."""
    teile = v if isinstance(v, list) else re.split(r"[;,\s]+", _s(v, 2000))
    out = []
    for a in teile:
        a = _s(a, 200)
        if not a:
            continue
        if not MAIL_RX.match(a):
            raise ValueError("Ungültige E-Mail-Adresse: %s" % a)
        if a.lower() not in (x.lower() for x in out):
            out.append(a)
    return out


def einstellungen_rein(b, alt=None):
    """Eingaben der Oberfläche bereinigen. Das Passwort steht nicht in diesem Objekt (eigene Spalte, verlässt den Server nie)."""
    alt = alt or {}
    try:
        port = int(b.get("port") or 0)
    except (TypeError, ValueError):
        raise ValueError("Der Port muss eine Zahl sein.")
    if not 0 <= port <= 65535:
        raise ValueError("Der Port muss zwischen 1 und 65535 liegen.")
    d = {"absender": _s(b.get("absender"), 200), "absender_name": _s(b.get("absender_name"), 100), "server": _s(b.get("server"), 200), "port": port,
         "sicherheit": b.get("sicherheit") if b.get("sicherheit") in SICHERHEIT else "starttls", "benutzer": _s(b.get("benutzer"), 200),
         "antwort_an": _s(b.get("antwort_an"), 200), "signatur": str(b.get("signatur") or "")[:2000], "kopie_an_mich": bool(b.get("kopie_an_mich"))}
    for k in ("absender", "antwort_an"):
        if d[k] and not MAIL_RX.match(d[k]):
            raise ValueError("Ungültige E-Mail-Adresse: %s" % d[k])
    if d["server"] and not re.fullmatch(r"[A-Za-z0-9.\-\[\]:]+", d["server"]):
        raise ValueError("Der Ausgangsserver darf nur aus einem Rechnernamen oder einer IP-Adresse bestehen.")
    return d


def bereit(d):
    return bool(d and d.get("absender") and d.get("server"))


def senden_roh(cfg, an, kopie, betreff, text, anhaenge, bcc=()):
    """Eine Mail über den Ausgangsserver des Benutzers senden. MailFehler(netz=True) bei Verbindungsproblemen (dann: Postausgang)."""
    m = EmailMessage()
    m["From"] = formataddr((cfg.get("absender_name") or "", cfg["absender"]))
    m["To"] = ", ".join(an)
    if kopie:
        m["Cc"] = ", ".join(kopie)
    if cfg.get("antwort_an"):
        m["Reply-To"] = cfg["antwort_an"]
    m["Subject"] = betreff
    m["Date"] = formatdate(localtime=True)
    m["Message-ID"] = make_msgid(domain=cfg["absender"].split("@")[-1])
    m.set_content(text or "")
    for name, mime, b in anhaenge:
        haupt, _, unter = (mime or "application/octet-stream").split(";")[0].strip().partition("/")
        m.add_attachment(b, maintype=haupt or "application", subtype=unter or "octet-stream", filename=name)
    empf = list(dict.fromkeys([*an, *kopie, *bcc]))
    host, port, art = cfg["server"], int(cfg.get("port") or 0), cfg.get("sicherheit") or "starttls"
    try:
        if art == "ssl":
            s = smtplib.SMTP_SSL(host, port or 465, timeout=30, context=ssl.create_default_context())
        else:
            s = smtplib.SMTP(host, port or 587, timeout=30)
        with s:
            s.ehlo()
            if art == "starttls":
                s.starttls(context=ssl.create_default_context())
                s.ehlo()
            if cfg.get("benutzer"):
                s.login(cfg["benutzer"], cfg.get("pw") or "")
            s.send_message(m, from_addr=cfg["absender"], to_addrs=empf)
    except smtplib.SMTPAuthenticationError:
        raise MailFehler("Anmeldung am Ausgangsserver fehlgeschlagen – Benutzername und Passwort in den E-Mail-Einstellungen prüfen.")
    except smtplib.SMTPRecipientsRefused as e:
        raise MailFehler("Der Ausgangsserver lehnt Empfänger ab: " + ", ".join(e.recipients))
    except smtplib.SMTPSenderRefused:
        raise MailFehler("Der Ausgangsserver lehnt die Absenderadresse ab.")
    except smtplib.SMTPNotSupportedError as e:
        raise MailFehler("Der Ausgangsserver unterstützt das nicht (%s) – Verschlüsselung in den E-Mail-Einstellungen prüfen." % e)
    except ssl.SSLError as e:
        raise MailFehler("Verschlüsselte Verbindung fehlgeschlagen (%s) – Port und Verschlüsselung prüfen." % (getattr(e, "reason", None) or e))
    except (smtplib.SMTPConnectError, smtplib.SMTPServerDisconnected, socket.timeout, socket.gaierror, ConnectionError, OSError) as e:
        raise MailFehler("Keine Verbindung zum Ausgangsserver (%s)." % type(e).__name__, netz=True)
    except smtplib.SMTPException as e:
        raise MailFehler("Der Ausgangsserver meldet einen Fehler: %s" % e)
