# Rebuilds "Unit Circle Study.exe" in the project root from Launcher.cs and theta.ico.
# Uses the C# compiler that ships with Windows (.NET Framework 4), so nothing to install.
# It loads the WebView2 SDK files in launcher\webview2 (Microsoft's signed DLLs from the
# Microsoft.Web.WebView2 NuGet package, see LICENSE.txt there) at run time. They are not embedded:
# Windows Smart App Control blocks unsigned programs that unpack DLLs.
$ErrorActionPreference = "Stop"
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root "Unit Circle Study.exe"
$wv = Join-Path $PSScriptRoot "webview2"
& $csc /nologo /target:winexe /platform:anycpu /optimize+ `
  "/win32icon:$PSScriptRoot\theta.ico" "/out:$out" `
  /r:System.Windows.Forms.dll /r:System.Drawing.dll `
  "/r:$wv\Microsoft.Web.WebView2.Core.dll" "/r:$wv\Microsoft.Web.WebView2.WinForms.dll" `
  "/resource:$PSScriptRoot\theta.ico,theta.ico" `
  "$PSScriptRoot\Launcher.cs"
if ($LASTEXITCODE -ne 0) { throw "build failed" }
Write-Output "built $out"
