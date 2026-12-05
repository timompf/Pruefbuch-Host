"""Erzeugt tests/beispieldaten/sa_beispiel.enc (Passwort „Test-Passwort1!“) im Format des Service Assistant – braucht das Paket cryptography (nur für diesen Test)."""
import json, os, sqlite3, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
c = sqlite3.connect(":memory:")
c.executescript("""
CREATE TABLE kunden(id INTEGER PRIMARY KEY, name, adresse, kontakt, notiz, daten);
CREATE TABLE anlagen(id INTEGER PRIMARY KEY, kunde_id INTEGER, bezeichnung, hersteller, profil, port, notiz, daten);
CREATE TABLE pruefungen(id INTEGER PRIMARY KEY, anlage_id INTEGER, datum, pruefer, akku, checkliste, bemerkung, wartung, melder, status);
CREATE TABLE maengel(id INTEGER PRIMARY KEY, anlage_id INTEGER, pruefung_id INTEGER, datum, techniker, text, ort, status, frei_datum, frei_von, frei_bem, frei_pid INTEGER, del_datum, del_von, del_grund, del_pid, mart, mbezug, quelle);
CREATE TABLE auftraege(id INTEGER PRIMARY KEY, anlage_id INTEGER, nummer, datum, titel, positionen, beschreibung, stand, verlauf, notiz);
CREATE TABLE einstellungen(k TEXT PRIMARY KEY, v);
CREATE TABLE termine(id INTEGER PRIMARY KEY, anlage_id INTEGER NOT NULL, datum, zeit, art, notiz, erledigt);
CREATE TABLE vorgaenge(id INTEGER PRIMARY KEY, anlage_id INTEGER, art, datum, status, techniker, titel, daten, notiz);
CREATE TABLE dokumente(id INTEGER PRIMARY KEY, anlage_id INTEGER, pruefung_id INTEGER, art, titel, version INTEGER, ersetzt_id INTEGER, dateiname, mime, sha256, groesse INTEGER, erstellt, ersteller, abgeschlossen INTEGER DEFAULT 0, notiz, daten, uuid);
CREATE TABLE dok_inhalt(uuid TEXT PRIMARY KEY, sha256 TEXT, groesse INTEGER, daten BLOB);
""")
J = lambda x: json.dumps(x, ensure_ascii=False)
c.execute("INSERT INTO einstellungen VALUES('benutzer',?)", (J([{"id": 7, "name": "Jörg Müller"}]),))
c.execute("INSERT INTO kunden VALUES(1,'Stadtwerke Hannover AG','','','',?)", (J({"nr": "10001", "kz": "SWH", "an": [{"art": "", "str": "Ihmeplatz 2", "plz": "30169", "ort": "Hannover"}], "ap": [{"vorname": "Petra", "nachname": "Kunz", "funktion": "Haustechnik", "tel": "0511 123", "mail": "p.kunz@example.org"}]}),))
c.execute("INSERT INTO anlagen VALUES(1,1,'Verwaltung Ihmeplatz','Esser','beispiel','','Zugang über Pforte',?)", (J({
    "aart": "Brandmeldeanlage", "anr": "10357", "tech_id": "7", "wtyp": "Premium", "wint": "3", "wzj": "8", "fz": "0001", "typ": "IQ8Control M", "qr": "ABCDEFGHJKLMNPQR",
    "mg": [{"mg": 1, "anz": 5, "typ": "ORM", "text": "Flur EG", "pl": "1", "bj": "03.19", "mt": {"5": "O/T"}}, {"mg": 2, "anz": 2, "typ": "DKM", "text": "Treppenhaus"}],
    "pp": [{"g": "fw", "n": "FSE", "anz": 1}, {"g": "st", "n": "Brandschutzklappen", "anz": 2, "o": {"1": "Keller", "2": "Dach"}}, {"g": "st", "n": "Funktionale Kette", "anz": 1}],
    "stm": {"v": 2, "s": {"st|Brandschutzklappen": {"b": [{"k": 1, "g": [{"m": 1, "n": 1}, {"m": 2, "n": 1}]}]}}},
    "ak": [{"name": "BMZ", "usp": "24", "akh": "Panasonic", "akt": "LC-P1212", "anz": "2", "kap": "12", "ul": "27,3", "ir": "120", "ia": "450", "soll": "72 h", "ein": "05.21"}],
    "ber": [{"id": "x1", "name": "Erdgeschoss", "mg": [1, 2]}]}),))
c.execute("INSERT INTO anlagen VALUES(2,1,'Lager','D+H','','','',?)", (J({"aart": "Videoüberwachung", "wint": "12", "an_kunde": True}),))
c.execute("INSERT INTO maengel VALUES(1,1,1,'2026-03-10','Jörg Müller','Melder verschmutzt','MG 1/3','offen',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Verschmutzt','','')")
c.execute("INSERT INTO maengel VALUES(2,1,1,'2026-03-10','Jörg Müller','Laufkarte fehlt','','behoben','2026-04-02','Anna Fischer','neu gedruckt',NULL,NULL,NULL,NULL,NULL,'Sonstiges','','SV')")
c.execute("INSERT INTO auftraege VALUES(1,1,'A-77','2026-04-01','Melder tauschen',?,'5 Melder MG 1','Beauftragt',?,'')", (J([{"anz": 5, "ein": "Stk.", "bez": "IQ8Quad O"}]), J([{"s": "Angebot erstellt", "d": "2026-03-20"}, {"s": "Beauftragt", "d": "2026-04-01"}])))
c.execute("INSERT INTO termine VALUES(1,1,'2026-06-15','09:00','Wartung','Q2',0)")
c.execute("INSERT INTO pruefungen VALUES(1,1,'2026-03-10','7','','','Alles gut',?,?,'abgeschlossen')", (J({"art": "Wartung und Inspektion"}), J({"1": {"1": "ok", "2": "ok"}})))
c.execute("INSERT INTO vorgaenge VALUES(1,1,'instandsetzung','2026-04-02','abgeschlossen','Anna Fischer','Laufkarte',?,'')", (J({"arbeiten": "Laufkarte neu gedruckt"}),))
c.execute("INSERT INTO dokumente(id,anlage_id,art,titel,dateiname,uuid) VALUES(1,1,'sv','SV-Bericht 2026','sv-bericht.pdf','u1')")
c.execute("INSERT INTO dok_inhalt VALUES('u1','',9,?)", (b"%PDF-1.4\n",))
c.commit()
daten = "\n".join(c.iterdump()).encode("utf-8")
pw, salz, nonce = "Test-Passwort1!", os.urandom(16), os.urandom(12)
key = Scrypt(salt=salz, length=32, n=2 ** 15, r=8, p=1).derive(pw.encode())
blob = b"BMA1" + salz + nonce + AESGCM(key).encrypt(nonce, daten, b"BMA1")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "beispieldaten", "sa_beispiel.enc"), "wb").write(blob)
print(len(blob), "Byte")
