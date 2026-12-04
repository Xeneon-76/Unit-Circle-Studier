# Run by "Set up Unit Circle Study.cmd".
# Adds "Unit Circle Study" shortcuts (theta icon) to the app folder, Desktop and Start menu that open the app in its
# own window (Edge or Chrome app mode, your normal browser profile), then opens the app.
# It only uses programs that come with Windows or the browser, so Smart App Control allows it.
$ErrorActionPreference = "Stop"
$dir = Split-Path $PSScriptRoot -Parent
$index = Join-Path $dir "index.html"
$icon = (Join-Path $PSScriptRoot "theta.ico") + ",0"

$browser = $null
foreach ($n in "msedge.exe", "chrome.exe") {
  foreach ($hive in "HKLM:", "HKCU:") {
    $k = "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$n"
    if (-not $browser -and (Test-Path $k)) { $browser = (Get-ItemProperty $k)."(default)" }
  }
}
if (-not $browser) {
  # No Edge or Chrome: just open the page in the default browser
  Start-Process $index
  exit 0
}
$appArgs = '--app="' + $index + '"'

# Create (or repair, if the folder moved) the shortcuts
$sh = New-Object -ComObject WScript.Shell
$made = @()
foreach ($folder in $dir, [Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("Programs")) {
  $path = Join-Path $folder "Unit Circle Study.lnk"
  $l = $sh.CreateShortcut($path)
  if ((Test-Path $path) -and $l.TargetPath -eq $browser -and $l.Arguments -eq $appArgs -and $l.IconLocation -eq $icon) { continue }
  $l.TargetPath = $browser
  $l.Arguments = $appArgs
  $l.WorkingDirectory = $dir
  $l.IconLocation = $icon
  $l.Description = "Unit Circle Study"
  $l.Save()
  $made += $folder
}

Start-Process $browser $appArgs
if ($made.Count -gt 0) {
  Write-Output ""
  Write-Output "  Added a 'Unit Circle Study' shortcut (theta icon) to this folder, your Desktop and Start menu."
  Write-Output "  Open the app from any of them from now on. If you move this folder, run this file again."
  Start-Sleep -Seconds 6
}
exit 0
