# Bedient das Windows-Setup über seine Fenster (Tastatur) und legt Bilder ab. Aufruf: pwsh tests/installation_fenster.ps1 -Msi A.msi -Bilder ORDNER   – NUR in GitHub Actions
param([string]$Msi, [string]$Bilder)
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'nur in GitHub Actions' }
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$B = (New-Item $Bilder -ItemType Directory -Force).FullName; $sh = New-Object -ComObject WScript.Shell; $log = "$env:RUNNER_TEMP\msi.log"
function Bild($n) { $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $r.Width, $r.Height
  [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$B\$n.png") }
function Pruefe($b, $t) { if ($b) { Write-Host "  ok  $t" } else { Write-Host "  FEHLER $t"; Bild 'fehler'; Get-Content $log -Tail 60 -ErrorAction Ignore | Out-Host; exit 1 } }
function Taste($titel, $t) { foreach ($i in 1..60) { if ($sh.AppActivate($titel)) { break }; Start-Sleep 1 }; Start-Sleep 1; [Windows.Forms.SendKeys]::SendWait($t); Start-Sleep 1 }
function Antwort($p) { try { Invoke-RestMethod "http://127.0.0.1:$p/api/status" -TimeoutSec 5 } catch { $null } }
function Entfernen { (Start-Process msiexec -ArgumentList '/x', "`"$Msi`"", '/qn' -Wait -PassThru).ExitCode }
$titel = 'BMA Servicebuch installieren'
Remove-Item "$env:ProgramData\BMA Servicebuch", "$env:LOCALAPPDATA\BMA Servicebuch" -Recurse -Force -ErrorAction Ignore

foreach ($form in 'server', 'laptop') {
  $p = Start-Process msiexec -ArgumentList '/i', "`"$Msi`"", '/l*v', "`"$log`"" -PassThru
  if ($form -eq 'server') { Taste $titel '%s' } else { Taste $titel '%l' }
  Bild "$form-1-auswahl"; Taste $titel '%w'; Bild "$form-2-angaben"; Taste $titel '%i'
  $ziel = if ($form -eq 'server') { "$env:ProgramFiles\BMA Servicebuch\programm\server.py" } else { "$env:LOCALAPPDATA\Programs\BMA Servicebuch\programm\server.py" }
  foreach ($i in 1..150) { if ((Test-Path $ziel) -and ($form -eq 'laptop' -or (Antwort 8080))) { break }; Start-Sleep 1 }
  Start-Sleep 12; Bild "$form-3-fertig"
  Taste 'BMA Servicebuch' '{ENTER}'
  Pruefe ($p.WaitForExit(30000) -and $p.ExitCode -eq 0) "Setup-Fenster ${form}: durchgelaufen"
  if ($form -eq 'server') { Pruefe ((Antwort 8080) -and -not (Test-Path "$env:LOCALAPPDATA\Programs\BMA Servicebuch")) 'Setup-Fenster server: Dienst läuft, richtiger Ordner' }
  else { Pruefe ((Test-Path $ziel) -and -not (Test-Path "$env:ProgramFiles\BMA Servicebuch") -and -not (Get-Service BMAServicebuch -ErrorAction Ignore)) 'Setup-Fenster laptop: Benutzerprofil, kein Dienst' }
  Pruefe ((Entfernen) -eq 0) "Setup-Fenster ${form}: entfernt"
}
Write-Host 'Setup-Fenster: alles bestanden'; exit 0
