# Installiert Tausend per USB auf der Quest und startet es. Doppelklick auf INSTALLIEREN.bat genügt.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
$paket = 'de.zuhause.tausend'
$ordner = if ($PSScriptRoot) { $PSScriptRoot } else { Join-Path $env:TEMP 'tausend' }
New-Item -ItemType Directory -Force $ordner | Out-Null

# 1. adb finden, notfalls Googles offizielles Paket daneben entpacken
$adb = $null
$befehl = Get-Command adb -ErrorAction SilentlyContinue
if ($befehl) { $adb = $befehl.Source }
if (-not $adb) {
  $orte = @("$ordner\platform-tools\adb.exe", "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe", "$env:ANDROID_HOME\platform-tools\adb.exe", "C:\platform-tools\adb.exe", "$env:ProgramFiles\Meta Quest Developer Hub\resources\bin\adb.exe")
  foreach ($o in $orte) { if (Test-Path $o) { $adb = $o; break } }
}
if (-not $adb) {
  Write-Host 'adb fehlt, lade es von Google ...'
  Invoke-WebRequest -UseBasicParsing 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile "$ordner\pt.zip"
  Expand-Archive "$ordner\pt.zip" $ordner -Force
  $adb = "$ordner\platform-tools\adb.exe"
}
Write-Host "adb: $adb"

# 2. Die App liegt neben diesem Skript
$apk = Join-Path $ordner 'tausend.apk'
if (-not (Test-Path $apk)) { Write-Host 'tausend.apk fehlt neben diesem Skript. Erst das ganze Zip entpacken.'; return }

# 3. Auf die Brille warten. Meldungen von adb auf stderr sind keine Fehler.
$ErrorActionPreference = 'Continue'
& $adb start-server 2>$null | Out-Null
$quest = $null; $gemeldet = ''
while (-not $quest) {
  $wartet = 'Keine Brille gefunden. USB-Kabel einstecken und die Brille aufwecken.'
  foreach ($z in (& $adb devices 2>$null)) {
    if ($z -notmatch '^(\S+)\s+(device|unauthorized|offline)$') { continue }
    $id = $Matches[1]; $zustand = $Matches[2]
    if ($zustand -eq 'unauthorized') { $wartet = 'Brille aufsetzen und "USB-Debugging zulassen" bestätigen.'; continue }
    if ($zustand -eq 'device') { $marke = (& $adb -s $id shell getprop ro.product.manufacturer 2>$null) -join ''; if ($marke -match 'Oculus|Meta') { $quest = $id; break } }
  }
  if (-not $quest) { if ($wartet -ne $gemeldet) { Write-Host $wartet; $gemeldet = $wartet }; Start-Sleep 2 }
}
Write-Host "Quest gefunden: $quest"

# 4. Installieren. Wurde die alte Fassung anders signiert, muss sie vorher weg (dabei gehen nur die Rekorde verloren).
Write-Host 'Installiere ...'
$aus = (& $adb -s $quest install -r $apk 2>&1 | Out-String)
if ($aus -match 'UPDATE_INCOMPATIBLE') { & $adb -s $quest uninstall $paket | Out-Null; $aus = (& $adb -s $quest install $apk 2>&1 | Out-String) }
if ($aus -notmatch 'Success') { Write-Host $aus; Write-Host 'Das hat nicht geklappt. Schick mir den Text hier drüber.'; return }

& $adb -s $quest shell am start -n "$paket/android.app.NativeActivity" 2>&1 | Out-Null
Write-Host ''
Write-Host 'Fertig. Tausend startet jetzt in der Brille.'
Write-Host 'Später findest du es in der App-Bibliothek unter "Unbekannte Quellen".'
