"""Arbeiten eines Termins (30.12.2026, Entwurf 2026-12-30-termine-verknuepfen-design.md). Gleichlautend mit web/js/arbeiten.js.
Ein Termin hat Anlagen (`anlagen`) und je Arbeit ein Feld vk_<id> = {id, pos, art, anlagen, auftrag, vorgang, jahr, quartal, erledigt};
leere `anlagen` der Arbeit = alle des Termins. `anlage, art, auftrag, vorgang, jahr, quartal, erledigt` am Termin sind das Abbild der ersten Arbeit für
ältere App-Stände. Der Server rechnet das Abbild selbst und bewahrt Arbeiten, die ein Konto nicht sehen darf."""
import re

VK = re.compile(r"^vk_[A-Za-z0-9_]{1,36}$")
ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
ABBILD = ("anlage", "art", "auftrag", "vorgang", "jahr", "quartal", "erledigt")
FELDER = {"id", "pos", "art", "anlagen", "auftrag", "vorgang", "jahr", "quartal", "erledigt"}


def _texte(x):
    return list(dict.fromkeys(v for v in (x if isinstance(x, list) else [x]) if isinstance(v, str) and v))


def eintraege(t):
    return {k: v for k, v in (t or {}).items() if VK.match(k) and isinstance(v, dict)}


def anlagen(t):
    """Anlagen des Termins in ihrer Reihenfolge."""
    return _texte(t.get("anlagen") or t.get("anlage"))


def arbeiten(t):
    """Alle Arbeiten mit aufgelösten Anlagen; ein Termin ohne vk_ ist eine Arbeit."""
    E, an = eintraege(t), anlagen(t)
    if not E:
        return [{k: t.get(k) for k in ("art", "auftrag", "vorgang", "erledigt")} | {"anlagen": an}]
    return sorted(({**v, "anlagen": _texte(v.get("anlagen")) or ([] if v.get("fremd") else an)} for v in E.values()),
                  key=lambda a: (a.get("pos") or 0, str(a.get("id") or "")))


def alle_anlagen(t):
    return set(anlagen(t)) | {x for a in arbeiten(t) for x in a["anlagen"]}


def auftraege(t):
    return set(_texte([a.get("auftrag") for a in arbeiten(t)]))


def gueltig(k, v):
    """Ist das Feld vk_<id> bzw. `anlagen` eines Termins in Ordnung?"""
    ids = lambda L: isinstance(L, list) and len(L) <= 200 and all(isinstance(x, str) and ID.match(x) for x in L)
    if k == "anlagen":
        return v is None or ids(v)
    if not VK.match(k):
        return False
    if v is None:
        return True
    if not isinstance(v, dict) or v.get("id") != k[3:]:
        return False
    if v.get("fremd"):      # Platzhalter einer Arbeit ohne Freigabe: schreiben() lässt ihn weg
        return True
    zahl = lambda x, a, b: x in (None, "") or (isinstance(x, int) and not isinstance(x, bool) and a <= x <= b)
    return (not set(v) - FELDER and zahl(v.get("pos"), 0, 1000) and ids(v.get("anlagen") or []) and isinstance(v.get("art") or "", str) and len(v.get("art") or "") <= 200
            and all(x in (None, "") or (isinstance(x, str) and bool(ID.match(x))) for x in (v.get("auftrag"), v.get("vorgang")))
            and zahl(v.get("jahr"), 1900, 2200) and zahl(v.get("quartal"), 1, 4) and isinstance(v.get("erledigt", False), bool))


def abbild(t):
    """Felder der ersten Arbeit am Termin; {} ohne vk_."""
    if not eintraege(t):
        return {}
    L, an = arbeiten(t), anlagen(t)
    eigene = [a for a in L if not a.get("fremd")]
    if not eigene:
        return {}
    a = eigene[0]
    return {"anlage": (a["anlagen"] or an or [""])[0], "erledigt": all(bool(x.get("erledigt")) for x in L), **{k: a.get(k) or "" for k in ("art", "auftrag", "vorgang", "jahr", "quartal")}}


def _fremd(t, V):
    """Kennungen (Feldnamen) der Arbeiten, an deren Anlagen das Konto keine sieht."""
    an = anlagen(t)
    return set() if V is None else {k for k, v in eintraege(t).items() if (_texte(v.get("anlagen")) or an) and not set(_texte(v.get("anlagen")) or an) & V}


def hat_fremdes(t, V):
    return bool(_fremd(t, V))


def fuer_sicht(t, V):
    """Der Termin, wie ihn ein Konto mit der Sicht V bekommt: andere Anlagen fehlen, andere Arbeiten stehen ohne Einzelheiten da."""
    if V is None or alle_anlagen(t) <= V:
        return t
    x, fremd = dict(t), _fremd(t, V)
    if "anlagen" in x:
        x["anlagen"] = [a for a in anlagen(t) if a in V]
    for k, v in eintraege(t).items():
        x[k] = {"id": v.get("id"), "pos": v.get("pos") or 0, "erledigt": bool(v.get("erledigt")), "fremd": True} if k in fremd else {**v, "anlagen": [a for a in _texte(v.get("anlagen")) if a in V]}
    return {**x, **abbild(x)}


def schreiben(alt, felder, V):
    """Felder einer Änderung → was wirklich geschrieben wird: Arbeiten und Anlagen außerhalb der Sicht bleiben, das Abbild rechnet der Server."""
    f, alt = dict(felder), alt or {}
    fremd = _fremd(alt, V)
    versteckt = [a for a in anlagen(alt) if V is not None and a not in V]
    for k in list(f):
        if VK.match(k) and (k in fremd or (isinstance(f[k], dict) and f[k].get("fremd"))):
            del f[k]
        elif VK.match(k) and isinstance(f[k], dict) and isinstance(alt.get(k), dict):
            weg = [a for a in _texte(alt[k].get("anlagen")) if V is not None and a not in V]
            if weg and f[k].get("anlagen"):
                f[k] = {**f[k], "anlagen": _texte(list(f[k]["anlagen"]) + weg)}
    if isinstance(f.get("anlagen"), list) and versteckt:
        f["anlagen"] = _texte(f["anlagen"] + versteckt)
    E = eintraege(alt)
    if E and not any(VK.match(k) or k == "anlagen" for k in f) and set(f) & set(ABBILD):
        # älterer App-Stand kennt nur das Abbild: „erledigt“ gilt für alles, was das Konto sieht, der Rest für die erste Arbeit
        if "erledigt" in f:
            for k, v in E.items():
                if k not in fremd and bool(v.get("erledigt")) != bool(f["erledigt"]):
                    f[k] = {**v, "erledigt": bool(f["erledigt"])}
        erste = next((a["id"] for a in arbeiten(alt) if "vk_" + str(a["id"]) not in fremd), None)
        neu = {k: f[k] for k in ("art", "auftrag", "vorgang", "jahr", "quartal") if k in f}
        if erste and "anlage" in f and f["anlage"]:
            neu["anlagen"] = [f["anlage"]]
            f["anlagen"] = _texte(anlagen(alt) + [f["anlage"]])
        if erste and neu:
            f["vk_" + erste] = {**E["vk_" + erste], **f.get("vk_" + erste, {}), **neu}
    ab = abbild({**alt, **f})
    for k, v in ab.items():
        if alt.get(k) != v or k in f:
            f[k] = v
    return f


def nur_erledigt(alt, felder):
    """Ändert das nur „erledigt“ (am Termin oder an einzelnen Arbeiten)?"""
    ohne = lambda v: {k: w for k, w in v.items() if k != "erledigt" and w not in (None, "", [], 0)}
    return bool(felder) and all(k == "erledigt" or (VK.match(k) and isinstance(v, dict) and isinstance((alt or {}).get(k), dict) and (v.get("fremd") or ohne(v) == ohne(alt[k]))) for k, v in felder.items())
