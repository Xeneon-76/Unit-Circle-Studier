# Rebuilds "Unit Circle Study.exe" in the project root from Launcher.cs and theta.ico.
# Uses the C# compiler that ships with Windows (.NET Framework 4), so nothing to install.
$ErrorActionPreference = "Stop"
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root "Unit Circle Study.exe"
& $csc /nologo /target:winexe /optimize+ "/win32icon:$PSScriptRoot\theta.ico" "/out:$out" /r:System.Windows.Forms.dll "$PSScriptRoot\Launcher.cs"
if ($LASTEXITCODE -ne 0) { throw "build failed" }
Write-Output "built $out"
