"""Listenfelder, die je Id zusammengeführt werden (P2.2, Festlegung 1 vom 15.12.2026; netz seit K2.1, geraeteliste seit 20.12.2026).

Das Gerät schickt neben den Feldern „listenBasis“ = {Feld: {Id: Prüfwert des Eintrags im Basis-Stand}} (3-Wege-Abgleich je Id).
Die reine Id-Liste {Feld: [Ids]} (erste Fassung) gilt weiter: dann Liste des Geräts plus die Einträge des Servers, deren Id weder beim Gerät
noch in der Basis steht. Ohne gültige Angabe gilt wie bei alten Geräten: spätere Änderung gewinnt, die andere Fassung ganz als Konflikt.

Der Prüfwert muss mit listenHash() in web/js/speicher.js übereinstimmen (gemeinsame Falldatei tests/beispieldaten/listen_hash.json):
FNV-1a 32 Bit über kanonisches JSON (Schlüssel sortiert, ohne Leerzeichen, ganzzahlige Kommazahlen als Ganzzahl), acht Hex-Ziffern."""
import json

LISTEN_JE_ID = {("anlage", "steuer"), ("anlage", "netz"), ("anlage", "geraeteliste")}      # netz seit K2.1, geraeteliste seit Import & Zentrale (20.12.2026)
BASIS_MAX = 2000


def _kanon(v):
    if isinstance(v, float) and v.is_integer():
        return int(v)
    if isinstance(v, dict):
        return {str(k): _kanon(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_kanon(x) for x in v]
    return v


def listen_hash(e):
    """Prüfwert eines Listeneintrags (acht Hex-Ziffern)."""
    h = 0x811c9dc5
    for b in json.dumps(_kanon(e), sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return "%08x" % h


def eintrag_id(e):
    """Id eines Eintrags als Text, None ohne Id."""
    i = e.get("id") if isinstance(e, dict) else None
    return str(i) if isinstance(i, (str, int)) and not isinstance(i, bool) and i != "" else None


def basis_aus(liste):
    """{Id: Prüfwert} eines Stands (Einträge ohne Id fehlen)."""
    return {eintrag_id(e): listen_hash(e) for e in (liste if isinstance(liste, list) else []) if eintrag_id(e) is not None}


def basis_rein(wert):
    """Geprüfte Basis eines Felds: Menge der Ids (Id-Liste), dict Id → Prüfwert oder None (ungültig)."""
    if isinstance(wert, list):
        return set(wert) if len(wert) <= BASIS_MAX and all(isinstance(x, str) for x in wert) else None
    if isinstance(wert, dict):
        ok = len(wert) <= BASIS_MAX and all(isinstance(k, str) and isinstance(v, str) and len(v) <= 16 for k, v in wert.items())
        return dict(wert) if ok else None
    return None


def listenbasis_rein(lb, art):
    """listenBasis einer Änderung nur in geprüfter Form (Felder, die für diese Art je Id geführt werden); None, wenn nichts Gültiges bleibt."""
    if not isinstance(lb, dict):
        return None
    aus = {k: v for k, v in lb.items() if (art, k) in LISTEN_JE_ID and basis_rein(v) is not None}
    return aus or None


def liste_je_id(server_liste, geraet_liste, basis):
    """Liste je Id zusammenführen. basis = Menge der Ids (erste Fassung) oder dict Id → Prüfwert (3-Wege).
    → (liste, verworfen) – verworfen: je Konflikt (K2.1) nur der eine Eintrag als (verworfen, behalten):
    verworfen = {je_id, aktion („ersetzen“ | „entfernen“ | „anhaengen“), eintrag (Fassung des Servers bzw. None)},
    behalten = {je_id, eintrag (Eintrag im Ergebnis bzw. None)}. „Verworfenen übernehmen“ setzt nur diesen Eintrag ein (eintrag_einsetzen).
    Server-Einträge ohne Id werden nicht angehängt (das Gerät ging von ihnen aus)."""
    G = list(geraet_liste) if isinstance(geraet_liste, list) else []
    S_ = [e for e in (server_liste if isinstance(server_liste, list) else []) if eintrag_id(e) is not None]
    beim_server = {eintrag_id(e): e for e in S_}
    beim_geraet = {eintrag_id(e) for e in G if eintrag_id(e) is not None}
    liste, streit = [], []            # streit: (art, id, Eintrag des Servers) mit art „ersetzen“, „entfernen“, „anhaengen“
    if not isinstance(basis, dict):   # erste Fassung: nur Ids
        ids = set(basis or ())
        liste = list(G)
        for i, e in ((eintrag_id(g), g) for g in G):
            if i is not None and i in beim_server and beim_server[i] != e:
                streit.append(("ersetzen", i, beim_server[i]))
        liste += [e for e in S_ if eintrag_id(e) not in beim_geraet and eintrag_id(e) not in ids]
    else:
        for e in G:
            i = eintrag_id(e)
            if i is None:
                liste.append(e)
            elif i in beim_server:
                s = beim_server[i]
                if i in basis and listen_hash(e) == basis[i]:
                    liste.append(s)                                   # am Gerät unverändert → Fassung des Servers
                else:
                    liste.append(e)                                   # am Gerät geändert (oder neu) → Gerät gewinnt
                    if s != e and (i not in basis or listen_hash(s) != basis[i]):
                        streit.append(("ersetzen", i, s))
            elif i in basis:                                          # am Server inzwischen entfernt
                if listen_hash(e) != basis[i]:
                    liste.append(e)                                   # am Gerät geändert → bleibt, Konflikt
                    streit.append(("entfernen", i, None))
            else:
                liste.append(e)                                       # nur am Gerät neu
        for s in S_:
            i = eintrag_id(s)
            if i in beim_geraet:
                continue
            if i in basis:                                            # am Gerät entfernt: bleibt entfernt
                if listen_hash(s) != basis[i]:
                    streit.append(("anhaengen", i, s))                # … am Server aber inzwischen geändert
            else:
                liste.append(s)                                       # woanders neu angelegt
    im_ergebnis = {eintrag_id(x): x for x in liste if eintrag_id(x) is not None}
    verworfen = [({"je_id": i, "aktion": art, "eintrag": s}, {"je_id": i, "eintrag": im_ergebnis.get(i)}) for art, i, s in streit]
    return liste, verworfen


def eintrag_einsetzen(liste, konflikt):
    """„Verworfenen übernehmen“ eines Konflikts je Id: nur diesen Eintrag in die heutige Liste einsetzen (ersetzen bzw. anhängen,
    eintrag None → entfernen). Gleich wie eintragEinsetzen() in web/js/abschluss.js."""
    L = list(liste) if isinstance(liste, list) else []
    i, e = str(konflikt.get("je_id")), konflikt.get("eintrag")
    pos = next((n for n, x in enumerate(L) if eintrag_id(x) == i), None)
    if e is None:
        return [x for x in L if eintrag_id(x) != i]
    if pos is None:
        return L + [e]
    L[pos] = e
    return L
