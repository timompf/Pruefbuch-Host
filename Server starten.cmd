@echo off
chcp 65001 >nul
cd /d "%~dp0"
set SB_STARTER=1
where py >nul 2>nul && goto mitpy
where python >nul 2>nul && goto mitpython
echo Python 3 wurde nicht gefunden. Bitte von python.org installieren und dabei "Add python.exe to PATH" ankreuzen.
goto ende
rem Rueckgabe 75: Update eingespielt, neue Version starten
:mitpy
py -3 server.py
if %errorlevel%==75 goto mitpy
goto ende
:mitpython
python server.py
if %errorlevel%==75 goto mitpython
:ende
pause
