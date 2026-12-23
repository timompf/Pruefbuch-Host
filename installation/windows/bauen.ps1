# Baut das MSI: pwsh installation/windows/bauen.ps1 -Ausgabe ORDNER   (braucht git, Python und .NET; WiX 5 wird als dotnet-Werkzeug geladen)
param([Parameter(Mandatory)][string]$Ausgabe)
$ErrorActionPreference = 'Stop'; $PSNativeCommandUseErrorActionPreference = $true
$H = $PSScriptRoot; $W = (Resolve-Path "$H/../..").Path
$Python = '3.13.17'; $PythonSha = 'DCE409744B088F94C6E37BA41F8100C384C27E029E843237364C602D30D475E5'
$Wix = '5.0.2'
$Version = [regex]::Match((Get-Content "$W/server.py" -Raw -Encoding utf8), '(?m)^VERSION = "([^"]+)"').Groups[1].Value
$P = "$W/bau/windows"
Remove-Item $P -Recurse -Force -ErrorAction Ignore
python "$W/installation/paket.py" "$P/programm" --system windows --python 3.13

# Python für Windows aus dem offiziellen NuGet-Paket (Python Software Foundation)
$zip = "$W/bau/python.zip"
Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/python/$Python/python.$Python.nupkg" -OutFile $zip
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $PythonSha) { throw 'Prüfsumme des Python-Pakets stimmt nicht.' }
Remove-Item "$W/bau/python" -Recurse -Force -ErrorAction Ignore
Expand-Archive $zip "$W/bau/python"
$T = "$W/bau/python/tools"
Remove-Item "$T/include", "$T/libs", "$T/Scripts", "$T/Lib/test", "$T/Lib/idlelib", "$T/Lib/tkinter", "$T/Lib/turtledemo", "$T/Lib/ensurepip", "$T/Lib/site-packages" -Recurse -Force -ErrorAction Ignore
Copy-Item "$T/*" $P -Recurse
Move-Item "$P/LICENSE.txt" "$P/Python-Lizenz.txt"
Move-Item "$P/pythonw.exe" "$P/BMA-Servicebuch.exe"           # eigener Name: im Task-Manager erkennbar, beim Update gezielt beendbar
Move-Item "$P/python.exe" "$P/BMA-Servicebuch-Dienst.exe"
Copy-Item "$H/dienst_win.py" "$P/programm"
Copy-Item "$H/symbol.ico" $P
@"
@echo off
rem Administrator anlegen oder Passwort neu setzen (nur Server). Als Administrator ausfuehren.
"%~dp0BMA-Servicebuch-Dienst.exe" -I "%~dp0programm\installiert.py" admin --ordner "%ProgramData%\BMA Servicebuch"
pause
"@ | Set-Content "$P/Administrator-Passwort.cmd" -Encoding ascii
# vorab übersetzen: Der Programmordner ist im Betrieb schreibgeschützt
& "$P/BMA-Servicebuch-Dienst.exe" -I -m compileall -q --invalidation-mode unchecked-hash "$P/Lib" "$P/programm"

# Kennung des Dienstkontos NT SERVICE\BMAServicebuch: aus dem Namen berechnet
$h20 = [Security.Cryptography.SHA1]::HashData([Text.Encoding]::Unicode.GetBytes('BMASERVICEBUCH'))
$sid = 'S-1-5-80-' + ((0..4 | ForEach-Object { [BitConverter]::ToUInt32($h20, $_ * 4) }) -join '-')

$Ziel = (New-Item $Ausgabe -ItemType Directory -Force).FullName
if (-not (Test-Path "$W/bau/wix/wix.exe")) { dotnet tool install wix --version $Wix --tool-path "$W/bau/wix" | Out-Host }
$wixexe = "$W/bau/wix/wix.exe"
Push-Location $H
try {
  foreach ($e in 'UI', 'Util', 'Firewall') { & $wixexe extension add "WixToolset.$e.wixext/$Wix" }
  & $wixexe build servicebuch.wxs -arch x64 -culture de-DE -ext WixToolset.UI.wixext -ext WixToolset.Util.wixext -ext WixToolset.Firewall.wixext `
    -d "Version=$Version" -d "Programm=$P" -d "DienstSid=$sid" -pdbtype none -o "$Ziel/BMA-Servicebuch-$Version-windows-x64.msi"
} finally { Pop-Location }
