# Prüft das MSI auf einem Windows-Rechner (als Administrator): Server und Laptop installieren, Update, gescheitertes Update, Deinstallation.
# Aufruf: pwsh tests/installation_windows.ps1 -Msi A.msi -MsiNeu B.msi -MsiKaputt C.msi -MsiAuto D.msi   – NUR in GitHub Actions
param([string]$Msi, [string]$MsiNeu, [string]$MsiKaputt, [string]$MsiAuto)
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'nur in GitHub Actions' }
$O = "$env:ProgramData\BMA Servicebuch"; $PF = "$env:ProgramFiles\BMA Servicebuch"
$LP = "$env:LOCALAPPDATA\Programs\BMA Servicebuch"; $LD = "$env:LOCALAPPDATA\BMA Servicebuch"
$log = "$env:RUNNER_TEMP\msi.log"
function Zeige-Protokoll { Get-Content $log -ErrorAction Ignore | Select-String 'return value 3|Fehler|Error|CustomAction|BMA' | Select-Object -Last 60 | Out-Host
  Get-Content "$O\dienst.log", "$O\einrichten.log", "$O\daten\server.log" -ErrorAction Ignore | Select-Object -Last 60 | Out-Host }
function Pruefe($b, $t) { if ($b) { Write-Host "  ok  $t" } else { Write-Host "  FEHLER $t"; Zeige-Protokoll; exit 1 } }
function Msi([string[]]$a) { (Start-Process msiexec -ArgumentList ($a + @('/qn', '/norestart', '/l*v', "`"$log`"")) -Wait -PassThru).ExitCode }
function Rest { if (Test-Path $PF) { Get-ChildItem $PF -Recurse -Force -ErrorAction Ignore | Select-Object -First 30 | ForEach-Object { Write-Host "    übrig: $($_.FullName)" } } }
# Deinstallation, während ein fremdes Programm einen Ordner offen hält (wie ein Virenscanner), bis alle Dateien weg sind
function MsiWegBelegt($m) {
  $h = Start-Process ping -ArgumentList '-n', '120', '127.0.0.1' -WorkingDirectory "$PF\Lib\encodings\__pycache__" -PassThru -WindowStyle Hidden
  $x = Start-Process msiexec -ArgumentList '/x', "`"$m`"", '/qn', '/norestart', '/l*v', "`"$log`"" -PassThru; $null = $x.Handle
  foreach ($i in 1..600) { try { if (-not [IO.Directory]::GetFiles($PF, '*', 'AllDirectories')) { break } } catch { if (-not (Test-Path $PF)) { break } }; Start-Sleep -Milliseconds 100 }
  Start-Sleep 1; $offen = Test-Path "$PF\Lib\encodings\__pycache__"; Stop-Process -Id $h.Id -Force; $x.WaitForExit()
  Write-Host "    belegter Ordner war zunächst übrig: $offen"; $x.ExitCode }
function Antwort($p, $pfad = '/api/status') { try { Invoke-RestMethod "http://127.0.0.1:$p$pfad" -TimeoutSec 5 } catch { $null } }
function Db($datei, $sql) { python -c "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);r=c.execute(sys.argv[2]).fetchone();c.commit();print(r[0] if r else '')" $datei $sql }
$db = "$O\daten\servicebuch.db"; $server = @('ALLUSERS=1', 'MSIINSTALLPERUSER=""')

# Server
Pruefe ((Msi (@('/i', "`"$Msi`"") + $server)) -eq 0) 'Server: Installation ohne Rückfragen'
Pruefe (Antwort 8080) 'Server antwortet'
$d = Get-CimInstance Win32_Service -Filter "Name='BMAServicebuch'"
Pruefe ($d.StartMode -eq 'Auto' -and $d.State -eq 'Running') 'Dienst startet beim Hochfahren'
Pruefe ($d.StartName -eq 'NT SERVICE\BMAServicebuch') 'Dienst läuft mit eingeschränktem Konto'
$acl = (Get-Acl $O).Access.IdentityReference.Value -join ','
Pruefe ($acl -notmatch 'Users|Everyone|Benutzer') "Datenordner nur für Dienst und Administratoren ($acl)"
Pruefe ((Get-NetFirewallRule -DisplayName 'BMA Servicebuch*').Count -eq 2) 'Firewall-Regeln angelegt'
Pruefe ((Invoke-WebRequest http://127.0.0.1:8080/).Content -match '<html') 'Oberfläche wird ausgeliefert'
Pruefe (Test-Path "$O\daten\zertifikat\server.crt") 'https-Zertifikat erzeugt'
python "$PSScriptRoot/installation_pdf.py" 8080; Pruefe ($LASTEXITCODE -eq 0) 'Administrator angelegt, PDF aus dem Dienst'
Db $db "INSERT OR REPLACE INTO meta VALUES('probe','eins')" | Out-Null
Pruefe ((Msi (@('/i', "`"$MsiNeu`"") + $server)) -eq 0) 'Server: Update'
Pruefe ((Antwort 8080) -and (Db $db "SELECT v FROM meta WHERE k='probe'") -eq 'eins') 'Update behält die Daten'
Pruefe ((Get-Content "$O\installation.json" -Raw) -match '99\.0\.0') 'neue Version läuft'
Pruefe ((Msi (@('/i', "`"$MsiKaputt`"") + $server)) -ne 0) 'kaputtes Update scheitert'
Start-Sleep 5
Pruefe ((Antwort 8080) -and (Db $db "SELECT v FROM meta WHERE k='probe'") -eq 'eins' -and (Select-String 'VERSION = "99.0.0"' "$PF\programm\server.py" -Quiet)) 'danach läuft die alte Version samt Daten'
Pruefe ((Msi (@('/i', "`"$Msi`"") + $server)) -ne 0) 'ältere Version abgelehnt'
# Automatische Updates: GitHub ist durch einen Ordner ersetzt, unterschrieben mit einem Wegwerf-Schlüssel (installation_update.py)
$U = "$env:ProgramFiles\BMA Servicebuch Update"; $N = "$env:RUNNER_TEMP\netz"; $H = "$PSScriptRoot/installation_update.py"; $TN = 'BMA Servicebuch Update'
$t = Get-ScheduledTask -TaskName $TN -ErrorAction Ignore
Pruefe ($t -and $t.Principal.UserId -match 'SYSTEM') 'Update-Aufgabe läuft als SYSTEM'
$acl = (icacls $U | Out-String); Pruefe ($acl -notmatch 'Users:.*\((F|M|W)\)') "Ablage der Updates: Benutzer lesen nur ($acl)"
$acl = (icacls $O | Out-String); Pruefe ($acl -match 'BMAServicebuch:\((?!F\))') "Datenordner selbst: Dienst darf ihn nicht ersetzen ($acl)"
function Stand { try { Get-Content "$U\stand.json" -Raw -Encoding utf8 | ConvertFrom-Json } catch { $null } }
function Update($msi, $v) {
  python $H msi "$PF\programm" $v $N $msi; if ($LASTEXITCODE) { throw 'anbieten' }
  python $H wunsch $O; if ($LASTEXITCODE) { throw 'wunsch' }
  Start-ScheduledTask -TaskName $TN
  foreach ($i in 1..60) {     # die Aufgabe selbst käme erst nach fünf Minuten wieder
    Start-Sleep 5; $s = Stand; if ($s.version -eq $v -and $s.ergebnis -in 'ok', 'fehler') { break }
    if ((Get-ScheduledTask -TaskName $TN).State -eq 'Ready') { Start-ScheduledTask -TaskName $TN -ErrorAction Ignore }
  }
  $s | Out-Host; $s }
$s = Update $MsiKaputt '99.1.0'
if ($s.ergebnis -ne 'fehler') { Get-Content "$U\msi.log" -Tail 60 -ErrorAction Ignore | Out-Host }
Pruefe ($s.ergebnis -eq 'fehler' -and $s.gescheitert -eq '99.1.0' -and (Antwort 8080) -and (Select-String 'VERSION = "99.0.0"' "$PF\programm\server.py" -Quiet)) 'kaputte Version von selbst zurückgenommen'
$s = Update $MsiAuto '99.2.0'
if ($s.ergebnis -ne 'ok') { Get-Content "$U\msi.log" -Tail 60 -ErrorAction Ignore | Out-Host }
Pruefe ($s.ergebnis -eq 'ok' -and (Antwort 8080) -and (Db $db "SELECT v FROM meta WHERE k='probe'") -eq 'eins' -and (Select-String 'VERSION = "99.2.0"' "$PF\programm\server.py" -Quiet)) 'freigegebene Version selbst eingespielt, Daten bleiben'
Pruefe (Get-ScheduledTask -TaskName $TN -ErrorAction Ignore) 'Update-Aufgabe bleibt nach dem Update'
Pruefe ((Msi @('/x', "`"$MsiAuto`"")) -eq 0) 'Server: Deinstallation'
Pruefe (-not (Get-ScheduledTask -TaskName $TN -ErrorAction Ignore) -and -not (Test-Path $U)) 'Update-Aufgabe und Ablage entfernt'
Rest; Pruefe (-not (Get-Service BMAServicebuch -ErrorAction Ignore) -and -not (Test-Path $PF)) 'Dienst und Programmordner entfernt'
Pruefe ((Db $db "SELECT v FROM meta WHERE k='probe'") -eq 'eins') 'Daten bleiben'

# Übernahme aus einem ZIP-Ordner
$z = "$env:RUNNER_TEMP\alt mit leer"; New-Item $z -ItemType Directory | Out-Null
Move-Item "$O\daten" "$z\daten"; Remove-Item $O -Recurse -Force; '{"port": 8080, "daten": "daten"}' | Set-Content "$z\einstellungen.json"
Pruefe ((Msi (@('/i', "`"$Msi`"", 'SERVERPORT=80') + $server)) -ne 0 -and (Select-String 'gültiger Port' "$O\einrichten.log" -Quiet)) 'ungültiger Port: abgebrochen, Grund im Protokoll'
Remove-Item $O -Recurse -Force
Pruefe ((Msi (@('/i', "`"$Msi`"", 'SERVERPORT=8090', "UEBERNAHME=`"$z`"") + $server)) -eq 0) 'Übernahme aus dem ZIP-Ordner'
Pruefe ((Antwort 8090) -and (Db $db "SELECT v FROM meta WHERE k='probe'") -eq 'eins' -and (Test-Path "$z\daten\servicebuch.db")) 'Daten übernommen, Original bleibt'
Pruefe ((MsiWegBelegt $Msi) -eq 0) 'Deinstallation bei belegtem Ordner'
Rest; Pruefe (-not (Test-Path $PF)) '… auch dann bleibt kein Ordner zurück'

# Laptop
Pruefe ((Msi @('/i', "`"$Msi`"")) -eq 0) 'Laptop: Installation'
Pruefe ((Test-Path "$LP\BMA-Servicebuch.exe") -and -not (Test-Path $PF) -and -not (Get-Service BMAServicebuch -ErrorAction Ignore)) 'nur im Benutzerprofil, kein Dienst'
Pruefe (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\BMA Servicebuch\BMA Servicebuch.lnk") 'Eintrag im Startmenü'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'laptop', '--ohne-fenster'
foreach ($i in 1..40) { if ((Antwort 48715 '/geraet/status').geraet) { break }; Start-Sleep 1 }
Pruefe ((Antwort 48715 '/geraet/status').geraet) 'Laptop antwortet als Gerät'
Pruefe (Test-Path "$LD\daten\servicebuch.db") 'Daten im Benutzerprofil'
Pruefe ((Msi @('/i', "`"$MsiNeu`"")) -eq 0) 'Laptop: Update bei laufendem Programm'
Pruefe (Select-String 'VERSION = "99.0.0"' "$LP\programm\server.py" -Quiet) 'neue Version installiert'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'laptop', '--ohne-fenster'
foreach ($i in 1..40) { if (Antwort 48715) { break }; Start-Sleep 1 }
Pruefe (Antwort 48715) 'startet nach dem Update'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'beenden' -Wait
Pruefe (-not (Antwort 48715)) 'Beenden'
# Automatisches Update: lädt im laufenden Programm, das Setup läuft nach dem Beenden; „danach“ = „Jetzt neu starten“
python $H msi "$LP\programm" '99.2.0' $N $MsiAuto; if ($LASTEXITCODE) { throw 'anbieten' }
function LStand { try { Get-Content "$LD\update\stand.json" -Raw -Encoding utf8 | ConvertFrom-Json } catch { $null } }
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'laptop', '--ohne-fenster'
foreach ($i in 1..180) { if ((LStand).lage -eq 'bereit') { break }; Start-Sleep 1 }
LStand | Out-Host
Pruefe ((LStand).lage -eq 'bereit' -and (LStand).version -eq '99.2.0' -and (Antwort 48715 '/geraet/status').version -eq '99.0.0') 'Laptop: neue Version im Hintergrund geladen'
New-Item "$LD\update\danach" -ItemType File | Out-Null
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'beenden'
foreach ($i in 1..180) { if ((Antwort 48715 '/geraet/status').version -eq '99.2.0') { break }; Start-Sleep 1 }
LStand | Out-Host
if ((LStand).ergebnis -ne 'ok') { Get-Content "$LD\update\msi.log" -Tail 60 -ErrorAction Ignore | Out-Host }
Pruefe ((Antwort 48715 '/geraet/status').version -eq '99.2.0' -and (LStand).ergebnis -eq 'ok') 'Laptop: nach dem Beenden installiert und von selbst wieder geöffnet'
Pruefe (-not (Test-Path "$LD\update\neu.msi") -and (Test-Path "$LD\daten\servicebuch.db")) 'Laptop: aufgeräumt, Daten bleiben'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'beenden' -Wait
foreach ($i in 1..20) { if (-not (Get-Process BMA-Servicebuch -ErrorAction Ignore)) { break }; Start-Sleep 1 }
# Eigenes Programmfenster (WebView2): erscheint, zweiter Aufruf öffnet kein zweites, Schließen beendet das Servicebuch
function Fenster { @(Get-Process BMA-Servicebuch -ErrorAction Ignore | Where-Object { $_.MainWindowTitle -eq 'BMA Servicebuch' }) }
$start = @('-I', "`"$LP\programm\installiert.py`"", 'laptop')
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList $start
foreach ($i in 1..60) { if ((Fenster).Count -eq 1 -and (Test-Path "$LD\fenster\EBWebView")) { break }; Start-Sleep 1 }
if (Test-Path "$LD\fenster\fehler.log") { Get-Content "$LD\fenster\fehler.log" }
Pruefe ((Fenster).Count -eq 1 -and (Antwort 48715 '/geraet/status').geraet) 'Programmfenster „BMA Servicebuch“ ist offen'
Pruefe (Test-Path "$LD\fenster\EBWebView") 'Speicher des Fensters im Datenordner'
Pruefe (-not (Get-Process msedge, chrome, firefox -ErrorAction Ignore | Where-Object { $_.MainWindowTitle -like '*Servicebuch*' })) 'kein Browser geöffnet'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList $start -Wait
Start-Sleep 3
Pruefe ((Fenster).Count -eq 1 -and @(Get-Process BMA-Servicebuch).Count -eq 1) 'zweiter Aufruf öffnet kein zweites Fenster'
(Fenster)[0].CloseMainWindow() | Out-Null
foreach ($i in 1..40) { if (-not (Antwort 48715) -and -not (Get-Process BMA-Servicebuch -ErrorAction Ignore)) { break }; Start-Sleep 1 }
Pruefe (-not (Antwort 48715) -and -not (Get-Process BMA-Servicebuch -ErrorAction Ignore)) 'Fenster schließen beendet das Servicebuch'
Pruefe (Test-Path "$LD\fenster\groesse.json") 'Fenstergröße gemerkt'
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList $start
foreach ($i in 1..60) { if ((Fenster).Count -eq 1) { break }; Start-Sleep 1 }
Start-Process "$LP\BMA-Servicebuch.exe" -ArgumentList '-I', "`"$LP\programm\installiert.py`"", 'beenden' -Wait
foreach ($i in 1..20) { if (-not (Get-Process BMA-Servicebuch -ErrorAction Ignore)) { break }; Start-Sleep 1 }
Pruefe (-not (Antwort 48715) -and -not (Get-Process BMA-Servicebuch -ErrorAction Ignore)) '„beenden“ schließt auch das Fenster'
Pruefe (-not (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\BMA Servicebuch\BMA Servicebuch beenden.lnk")) 'kein Eintrag „beenden“ mehr im Startmenü'
Pruefe ((Msi @('/x', "`"$MsiAuto`"")) -eq 0 -and -not (Test-Path "$LP\programm") -and (Test-Path "$LD\daten\servicebuch.db")) 'Deinstallation lässt die Daten stehen'
Write-Host 'Windows-Installation: alles bestanden'; exit 0
