@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
rem Richtet den Server als geplante Aufgabe ein: Start beim Hochfahren, auch ohne Windows-Anmeldung (Konto SYSTEM).
net session >nul 2>&1 || (echo Bitte mit Rechtsklick "Als Administrator ausfuehren" starten. & pause & exit /b 1)
cd /d "%~dp0"

rem 1. Vollstaendigen Pfad von Python ermitteln (das Konto SYSTEM kennt den PATH des Benutzers nicht)
set "PY="
for /f "usebackq delims=" %%p in (`py -3 -c "import sys;print(sys.executable)" 2^>nul`) do if not defined PY set "PY=%%p"
if not defined PY for /f "usebackq delims=" %%p in (`python -c "import sys;print(sys.executable)" 2^>nul`) do if not defined PY set "PY=%%p"
if not defined PY (
  echo FEHLER: Python 3 wurde nicht gefunden. Bitte von python.org installieren
  echo         ^(am besten "Install for all users"^) und dieses Skript erneut starten.
  pause & exit /b 1
)
if not exist "!PY!" (
  echo FEHLER: Python-Pfad "!PY!" ist nicht vorhanden.
  pause & exit /b 1
)
echo Python: !PY!
echo !PY! | findstr /i "\\WindowsApps\\" >nul && (
  echo FEHLER: Das ist die Microsoft-Store-Fassung von Python. Sie laeuft nicht unter dem Konto SYSTEM.
  echo         Bitte Python von python.org installieren ^("Install for all users"^).
  pause & exit /b 1
)

rem 2. Pruefen, ob das Konto SYSTEM diesen Pfad lesen darf (bei Installation nur fuer einen Benutzer evtl. nicht)
icacls "!PY!" | findstr /i /c:"SYSTEM" /c:"Jeder" /c:"Everyone" /c:"Benutzer" /c:"Users" >nul || (
  echo WARNUNG: Fuer "!PY!" ist kein Lesezugriff fuer SYSTEM eingetragen.
  echo          Empfohlen: Python fuer alle Benutzer installieren.
)

rem 3. Server-Einstellungen pruefen und Port lesen
"!PY!" -c "import json;json.load(open('einstellungen.json',encoding='utf-8'))" || (echo FEHLER: einstellungen.json ist nicht lesbar. & pause & exit /b 1)
set "PORT=8080"
for /f "usebackq delims=" %%p in (`"!PY!" -c "import json;print(int(json.load(open('einstellungen.json',encoding='utf-8')).get('port',8080)))"`) do set "PORT=%%p"

rem 4. Aufgabe anlegen und das Ergebnis pruefen
schtasks /Create /TN "BMA Servicebuch Server" /TR "\"!PY!\" \"%~dp0server.py\"" /SC ONSTART /RU SYSTEM /RL HIGHEST /F
if errorlevel 1 (
  echo.
  echo FEHLER: Die geplante Aufgabe konnte nicht angelegt werden ^(schtasks Rueckgabe !errorlevel!^).
  pause & exit /b 1
)
schtasks /Query /TN "BMA Servicebuch Server" >nul 2>&1
if errorlevel 1 (
  echo FEHLER: Die geplante Aufgabe ist nach dem Anlegen nicht vorhanden.
  pause & exit /b 1
)

rem 5. Windows-Firewall: eingehende Verbindungen auf dem Port erlauben (sonst erreichen andere Geraete den Server nicht)
netsh advfirewall firewall delete rule name="BMA Servicebuch Server" >nul 2>&1
netsh advfirewall firewall add rule name="BMA Servicebuch Server" dir=in action=allow protocol=TCP localport=!PORT! >nul
rem    seit 1.5.2 zusaetzlich https fuer gekoppelte Geraete (einstellungen.json "https_port", Standard 8443; 0 = aus)
set "HPORT=8443"
for /f "usebackq delims=" %%p in (`"!PY!" -c "import json;print(int(json.load(open('einstellungen.json',encoding='utf-8')).get('https_port',8443)))"`) do set "HPORT=%%p"
netsh advfirewall firewall delete rule name="BMA Servicebuch https" >nul 2>&1
if not "!HPORT!"=="0" netsh advfirewall firewall add rule name="BMA Servicebuch https" dir=in action=allow protocol=TCP localport=!HPORT! >nul
if errorlevel 1 (echo WARNUNG: Firewall-Regel fuer Port !PORT! konnte nicht angelegt werden.) else (echo Firewall: Port !PORT! freigegeben.)

rem 6. Gleich starten und Erreichbarkeit pruefen
schtasks /Run /TN "BMA Servicebuch Server" >nul
timeout /t 5 /nobreak >nul
"!PY!" -c "import urllib.request,sys;sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:!PORT!/api/status',timeout=5).status==200 else 1)" >nul 2>&1
if errorlevel 1 (
  echo.
  echo Die Aufgabe ist angelegt, der Server antwortet aber noch nicht auf Port !PORT!.
  echo Bitte in daten\server.log nachsehen. Bei https-Betrieb ist diese Pruefung nicht aussagekraeftig.
) else (
  echo.
  echo Erfolg: Der Server laeuft und startet ab jetzt bei jedem Hochfahren, auch ohne Windows-Anmeldung.
)
echo Pruefen Sie nach einem Neustart von einem zweiten Geraet aus: http://^<Name dieses PCs^>:!PORT!
pause
