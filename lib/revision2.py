"""Zweiter Abschluss derselben Prüfung wird Revision (P4, Entscheidung B2; Festlegungen 2–4 vom 15.12.2026): reine Regeln der Zusammenführung.

abschluesse_zusammenfuehren(server, geraet) führt die Felder eines zweiten, offline erfolgten Abschlusses (geraet: gesendete Felder)
mit der gültigen Fassung am Server (server: Datensatz d) zusammen. Ergebnis (felder, konflikte, zusammenfassung):
- felder: die zu schreibenden Felder (nur Schlüssel des Geräts, dazu alle Meldegruppen m_* und der Vermerk „kette_vermerk“, wenn Melder zusammengeführt wurden);
  „kette“ und „h“ bleiben je Quelle (Prüfkette nachvollziehbar); kette_vermerk = {server: Kette des Servers, geraet: Kette des Geräts, art: „zusammengeführt“};
- konflikte: [(feld, verworfen, behalten)], je Melder-Nr. bzw. Schlüssel ein Eintrag {nr/schlüssel: wert};
- zusammenfassung: Kurzfassung für rev_log.bem, z. B. „MG 3: 4 Melder vom zweiten Gerät; 2 abweichende Ergebnisse (siehe Konflikte)“.

Dieselben Regeln stehen in web/js/abschluss.js; beide werden gegen tests/beispieldaten/abschluesse_faelle.json geprüft
(tests/revision2_test.py, tests/abschluss_test.mjs). Eine Änderung hier gehört immer auch dort hin."""
import copy
import json
import re

# = mangelstatus in web/katalog.json (der Server lädt den Katalog nicht)
MANGELSTATUS = ["Defekt", "Eingeschränkt funktionsfähig", "Austausch erforderlich"]
# Objekte je Schlüssel (IBN-Abschnitte i_<id> zusätzlich, ibk = Kopfdaten der IBN)
JE_SCHLUESSEL = {"punkte", "steuer", "geraete", "netz", "bau", "zusatz", "ibk"}
VOM_GERAET = {"unterschriften", "plaus", "hinweise", "abgleich"}
SPAETER = {"datum", "abgeschlossen"}
NIE = {"protokoll"}
KETTE = "zusammengeführt"


def _text_liste(L):
    """Einträge von tage/techniker als Text; Objekte, Listen, null und Wahrheitswerte entfallen (wie web/js/abschluss.js)"""
    erg = []
    for x in L if isinstance(L, list) else []:
        if isinstance(x, bool) or not isinstance(x, (str, int, float)):
            continue
        erg.append(str(int(x)) if isinstance(x, float) and x.is_integer() else str(x))
    return erg


def _kanon(v):
    return json.dumps(v, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def _gleich(a, b):
    return _kanon(a) == _kanon(b)


def _natuerlich(s):
    """Sortierschlüssel: Ziffernfolgen als Zahl (MG 2 vor MG 12)"""
    s = str(s)
    return s.zfill(12) if s.isdigit() else s


def _wert(v):
    return v.get("e") if isinstance(v, dict) else v


def _ist_mangel(v):
    w = _wert(v)
    return isinstance(w, str) and w in MANGELSTATUS


def _je_nr(feld, s, g, konflikte):
    """Melder-Ergebnisse m_* je Nr.: spätere Zeit (ts) gewinnt, bei gleicher Zeit das Gerät → (Ergebnis, neue Nrn. vom Gerät)"""
    erg, neu = dict(s), []
    for nr in sorted(g, key=_natuerlich):
        gw = g[nr]
        if nr not in s:
            erg[nr] = gw; neu.append(nr); continue
        sw = s[nr]
        if _gleich(sw, gw):
            continue
        sts = str(sw.get("ts") or "") if isinstance(sw, dict) else ""
        gts = str(gw.get("ts") or "") if isinstance(gw, dict) else ""
        if sts > gts:
            konflikte.append((feld, {nr: gw}, {nr: sw}))
        else:
            erg[nr] = gw
            konflikte.append((feld, {nr: sw}, {nr: gw}))
    return erg, neu


def _unsicher(s, g):
    """u_<mg> (erneut prüfen) je Nr.: gilt, sobald eine Seite es verlangt (logisches ODER, kein Konflikt)"""
    erg = dict(s)
    for nr in sorted(g, key=_natuerlich):
        if nr not in s or not s[nr]:
            erg[nr] = g[nr]
    return erg, [nr for nr in sorted(g, key=_natuerlich) if nr not in s]


def _punkt(feld, s, g, konflikte):
    """Checklistenpunkt ck_<id> (ganzer Wert oder null): spätere Zeit (ts) gewinnt, bei gleicher Zeit das Gerät; Unterlegener als Konflikt"""
    if _gleich(s, g):
        return g
    sts = str(s.get("ts") or "") if isinstance(s, dict) else ""
    gts = str(g.get("ts") or "") if isinstance(g, dict) else ""
    if sts > gts:
        konflikte.append((feld, g, s))
        return s
    konflikte.append((feld, s, g))
    return g


def _je_schluessel(feld, s, g, konflikte):
    """Objekte je Schlüssel: gleicher Schlüssel mit anderem Wert → Mangelstatus vor „ok“, sonst Gerät"""
    erg = dict(s)
    for k in sorted(g, key=_natuerlich):
        gw = g[k]
        if k not in s:
            erg[k] = gw; continue
        sw = s[k]
        if _gleich(sw, gw):
            continue
        if _ist_mangel(sw) and not _ist_mangel(gw):
            konflikte.append((feld, {k: gw}, {k: sw}))
        else:
            erg[k] = gw
            konflikte.append((feld, {k: sw}, {k: gw}))
    return erg


def _mg_feld(k):
    return re.match(r"^[mu]_.+", k) is not None


def abschluesse_zusammenfuehren(server, geraet):
    server = copy.deepcopy(server or {})
    geraet = copy.deepcopy(geraet or {})
    felder, konflikte, neu_je_mg = {}, [], {}
    for k in sorted(geraet, key=_natuerlich):
        gw, sw = geraet[k], server.get(k)
        if k in NIE:
            continue
        if k.startswith("ck_") and len(k) > 3:
            felder[k] = _punkt(k, sw, gw, konflikte) if k in server else gw
        elif k == "ckfest":
            felder[k] = True if (gw or sw) else gw
        elif _mg_feld(k) and isinstance(gw, dict):
            if isinstance(sw, dict):
                felder[k], neu = (_unsicher(sw, gw) if k.startswith("u_") else _je_nr(k, sw, gw, konflikte))
            else:
                felder[k], neu = gw, sorted(gw, key=_natuerlich)
            if k.startswith("m_") and neu:
                neu_je_mg[k[2:]] = len(neu)
        elif (k in JE_SCHLUESSEL or k.startswith("i_")) and isinstance(gw, dict):
            felder[k] = _je_schluessel(k, sw, gw, konflikte) if isinstance(sw, dict) else gw
        elif k in ("tage", "techniker") and isinstance(gw, list):
            felder[k] = sorted(set(_text_liste(gw)) | set(_text_liste(sw)))
        elif k == "neueMaengel" and isinstance(gw, list):
            ids = lambda x: x.get("id") if isinstance(x, dict) else x
            erg = list(sw) if isinstance(sw, list) else []
            da = {_kanon(ids(x)) for x in erg}
            for x in gw:
                if _kanon(ids(x)) not in da:
                    erg.append(x); da.add(_kanon(ids(x)))
            felder[k] = erg
        elif k in SPAETER:
            felder[k] = max(str(gw or ""), str(sw or "")) if (gw or sw) else gw
        else:
            # VOM_GERAET, vo_*/no_*/el_*/ez_* (Felder je Eintrag) und alle übrigen: unverändert vom Gerät
            felder[k] = gw
    if server.get("ckfest") and "ckfest" not in felder and any(k.startswith("ck") for k in geraet):
        felder["ckfest"] = True   # festgeschrieben bleibt es, auch wenn das Gerät es nicht sendet
    if any(k.startswith("m_") for k in geraet):
        # alle Meldegruppen gehören zur neuen Zählung: pos nach ts neu durchgezählt (auch Gruppen nur am Server)
        for k, v in server.items():
            if k.startswith("m_") and isinstance(v, dict) and k not in felder:
                felder[k] = dict(v)
        alle = []
        for k in felder:
            if k.startswith("m_") and isinstance(felder[k], dict):
                felder[k] = {nr: (dict(e) if isinstance(e, dict) else e) for nr, e in felder[k].items()}
                for nr, e in felder[k].items():
                    if isinstance(e, dict):
                        alle.append((str(e.get("ts") or ""), _natuerlich(k[2:]), _natuerlich(nr), k, nr))
        for i, (_, _, _, k, nr) in enumerate(sorted(alle)):
            felder[k][nr]["pos"] = i + 1
        # Vermerk, sobald beide Seiten Melder haben (auch in verschiedenen Meldegruppen); kette selbst bleibt unverändert
        hat = lambda d: any(k.startswith("m_") and isinstance(v, dict) and v for k, v in d.items())
        if hat(server) and hat(geraet):
            felder["kette_vermerk"] = {"server": str(server.get("kette") or ""), "geraet": str(geraet.get("kette") or ""), "art": KETTE}
    teile = [f"MG {mg}: {n} Melder vom zweiten Gerät" for mg, n in sorted(neu_je_mg.items(), key=lambda x: _natuerlich(x[0]))]
    if konflikte:
        teile.append(f"1 abweichendes Ergebnis (siehe Konflikte)" if len(konflikte) == 1 else f"{len(konflikte)} abweichende Ergebnisse (siehe Konflikte)")
    return felder, konflikte, "; ".join(teile) or "keine neuen Ergebnisse vom zweiten Gerät"
