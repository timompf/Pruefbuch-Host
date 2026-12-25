# Eigenes Programmfenster der Laptop-Installation – Entwurf

Auftrag (Timon, 25.12.2026): „ich hätte gerne, wenn ich das programm auf windows oder linux installiere, dass es ein eigenes fenster bekommt und nicht im browser ausgeführt wird“.

## Ziel
- Das installierte Servicebuch am Laptop (MSI Form „Laptop“, Flatpak) erscheint als eigenes Programm: eigenes Fenster ohne Adressfeld und Reiter, eigenes Symbol.
- Nicht Ziel: Server (Dienst ohne Fenster, Büro-PCs nutzen den Browser), ZIP-Ordner, Docker, Android-App. Die Oberfläche (`web/`) bleibt unverändert.
- Darf nicht passieren: Drucken, Herunterladen, Datei ansehen oder Dateiauswahl gehen im Fenster verloren; Daten gehen beim Umstieg verloren.

## Wege
| Weg | Für | Gegen |
| --- | --- | --- |
| Edge als Programmfenster (`msedge --app`) | keine neuen Pakete, verhält sich wie der Browser | im Task-Manager steht Edge; im Flatpak nicht möglich (kein Start fremder Programme) |
| **Eingebautes Fenster** – Windows: WebView2 über pywebview; Linux: GTK 4 + WebKitGTK 6 der GNOME-Laufzeit | Fenster gehört zum Programm; Linux ohne neue Pakete | Windows: fünf mitgelieferte Pakete; Verhalten (Download, neue Fenster) selbst geregelt; nur auf GitHub prüfbar |
| Electron/Tauri | ein Fenster für alles | eigener Bauweg, >100 MB bzw. Rust; widerspricht „keine neuen Abhängigkeiten“ |

Entscheidung Timon (Karte im Projekt, 25.12.2026): **eingebautes Fenster (WebView2)** unter Windows. Linux: GTK/WebKitGTK (meine Wahl – einzige Möglichkeit in der Sandbox ohne Zusatzpakete; pywebview nutzt dort noch GTK 3).

## Verhalten
- Start (`installiert.py laptop`): Servicebuch starten, Fenster öffnen. **Fenster schließen beendet das Servicebuch** (laufende Speicherung wird abgewartet).
- Zweiter Start: kein zweites Fenster, das offene kommt nach vorn. Läuft das Servicebuch ohne Fenster, öffnet sich der Browser.
- Kein Fenster möglich (WebView2 fehlt, kein Bildschirm, Fehler beim Aufbau): wie bisher Browser, Servicebuch läuft bis `beenden`; Grund in `fenster/fehler.log` im Datenordner.
- `installiert.py beenden` (Update des MSI) schließt auch das Fenster. `--ohne-fenster` (alt: `--ohne-browser`) startet ohne Fenster.
- Eigene Adressen und `blob:` bleiben im Programm; `window.open` (Datei ansehen) öffnet ein weiteres Fenster; fremde Adressen öffnet das System.
- Herunterladen: Speichern-Dialog (Flatpak: Portal, kein Dateizugriff nötig). Drucken: Dialog des Systems. Windows: Rechtsklick-Menü und Tastenkürzel wie im Browser.
- Speicher des Fensters und Fenstergröße im Datenordner unter `fenster/`. Folge: einmal neu anmelden, Darstellung neu wählen; Daten und Kopplung liegen im Dienst und bleiben.
- Der Eintrag „Servicebuch beenden“ (Startmenü, Symbol) entfällt.

## Umsetzung
- `installation/fenster.py`: `zeigen(url, ordner, ende)` (wartet bis zum Schließen, `False` = kein Fenster), `nach_vorn()`; reine Teile `fremd()`, `groesse()`.
- Linux: `Gtk.Application` mit der Kennung des Flatpaks (ein Fenster je Sitzung über D-Bus), `WebKit.NetworkSession` im Datenordner.
- Windows: pywebview 6.2.1 mit `gui="edgechromium"`; zwei Stellen von pywebview werden überschrieben (neue Fenster, Kontextmenü/Tastenkürzel) – Version deshalb fest mit Prüfsumme. Pakete: pywebview, pythonnet, clr_loader, bottle, typing_extensions, proxy_tools (nur Quellpaket: eine Datei, ohne Bau entpackt).
- Flatpak: Laufzeit `org.gnome.Platform//51`; neue Rechte nur `wayland`, `fallback-x11`, `ipc`, `dri`.

## Prüfung
- `tests/installation_fenster_test.py`: Ablauf mit nachgestelltem Fenster; echtes GTK-Fenster unter virtuellem Bildschirm, wo vorhanden.
- GitHub: `tests/installation_flatpak.sh` (Fenster im Flatpak, Rechte der Sandbox), `tests/installation_windows.ps1` (Fenster, zweiter Start, Schließen, `beenden`).
- Von Hand (Timon): Drucken, Herunterladen, PDF ansehen und Kamera unter Windows; Fenster im Flatpak.

## Grenzen
- Kamera im Flatpak nicht freigegeben (bräuchte Gerätezugriff): Anlagenkennung eintippen.
- Unter Windows steht WebView2 im Task-Manager als Unterprozess von „BMA-Servicebuch.exe“.
