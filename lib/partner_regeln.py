"""Abgleich App ↔ Laptop (Partner, 21.12.2026): reine Entscheidungsregeln, ohne Imports.

Ein Gerät arbeitet einen Eintrag aus dem Partner-Tagebuch (partner_aus des anderen Geräts) ein. Es vergleicht je Feld mit seinen eigenen, dem
Partner noch nicht gegebenen Änderungen: Haben beide dasselbe Feld verschieden geändert, gilt die spätere Bearbeitung (bei gleicher Zeit die
eigene); der unterlegene Wert wird als Konflikt aufgehoben. Zeiten sind Texte im Format von server.jetzt() und lassen sich als Text vergleichen.
Entwurf: docs/superpowers/specs/2026-12-21-abgleich-app-laptop-design.md (Abschnitte 7, 8, 10).
"""


def felder_entscheiden(fremd, fremd_zeit, eigen_offen, aktuell):
    """fremd: Felder des Partner-Eintrags; fremd_zeit: Zeit seiner Bearbeitung; eigen_offen: Feld → Zeit der eigenen, noch nicht ausgetauschten
    Änderung; aktuell: jetziger Datensatz. → (uebernehmen, konflikte [(feld, verworfen, behalten)], eigen_streichen)"""
    uebernehmen, konflikte, streichen = {}, [], set()
    for k, wert in fremd.items():
        jetzt = aktuell.get(k)
        if k in aktuell and jetzt == wert:
            continue
        eigen = eigen_offen.get(k)
        if eigen is None:
            uebernehmen[k] = wert
        elif fremd_zeit > eigen:
            uebernehmen[k] = wert
            konflikte.append((k, jetzt, wert))
            streichen.add(k)
        else:
            konflikte.append((k, wert, jetzt))
    return uebernehmen, konflikte, streichen


def loeschen_entscheiden(fremd_weg, fremd_zeit, eigen_spaetester, aktuell_weg):
    """Löschen bzw. Wiederherstellen durch den Partner. eigen_spaetester: Zeit der spätesten eigenen, noch nicht ausgetauschten Änderung am
    Datensatz (oder None). → (neuer Wert für weg oder None = unverändert, Konflikt ablegen?)"""
    if bool(fremd_weg) == bool(aktuell_weg):
        return None, False
    if eigen_spaetester is not None and eigen_spaetester > fremd_zeit:
        return None, True
    return bool(fremd_weg), False


def felder_angleichen(eintrag_felder, aktuell):
    """Gewanderter Server-Eintrag des Partners: nur die Felder behalten, deren Wert dem Stand dieses Geräts entspricht (sonst hat dieses Gerät
    eine neuere Entscheidung, die mit seinen eigenen Einträgen zum Server geht). Ein geleertes Feld (None) gilt als gleich mit einem fehlenden."""
    return {k: v for k, v in eintrag_felder.items() if aktuell.get(k) == v and (k in aktuell or v is None)}
