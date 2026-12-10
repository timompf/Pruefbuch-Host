"""Auftrag mit Phasen (1.9.0, Spec B4): Umstellung der To-do-Notizen in Aufgaben – Gegenstück zu web/js/aufgaben.js (todosZuAufgaben)."""


def todos_zu_aufgaben(vid, v):
    """To-do-Notizen eines Vorgangs mit Auftrag → ([(kennung, aufgabe)], {no_…: None}). Ohne Auftrag: nichts."""
    aufgaben, felder = [], {}
    if not isinstance(v, dict) or not v.get("auftrag"):
        return aufgaben, felder
    for k, n in v.items():
        if not k.startswith("no_") or not isinstance(n, dict) or n.get("art") != "todo" or n.get("weg"):
            continue
        erl = bool(n.get("erledigt"))
        aufgaben.append((("ag_%s_%s" % (vid, n.get("id") or k[3:]))[:64], {
            "auftrag": v["auftrag"], "vorgang": vid, "anlage": v.get("anlage") or "", "titel": str(n.get("text") or "").strip()[:200] or "Aufgabe",
            "text": "", "frist": "", "benoetigt": "", "material": [], "termin": "", "erledigt": erl,
            "erledigtAm": str(n.get("erledigtTs") or "")[:10] if erl else "", "erledigtVon": (n.get("von") or "") if erl else ""}))
        felder[k] = None
    return aufgaben, felder
