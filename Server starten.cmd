@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py & goto ende)
where python >nul 2>nul && (python server.py & goto ende)
echo Python 3 wurde nicht gefunden. Bitte von python.org installieren und dabei "Add python.exe to PATH" ankreuzen.
:ende
pause
