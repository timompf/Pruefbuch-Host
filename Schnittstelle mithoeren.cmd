@echo off
chcp 65001 >nul
rem Schnittstellen-Helfer: auf dem Laptop an der Zentrale starten (fuer echte Schnittstellen einmalig: py -3 -m pip install pyserial)
cd /d "%~dp0"
where py >nul 2>nul && (py -3 mitlesen.py & goto ende)
where python >nul 2>nul && (python mitlesen.py & goto ende)
echo Python 3 wurde nicht gefunden. Bitte von python.org installieren und dabei "Add python.exe to PATH" ankreuzen.
:ende
pause
