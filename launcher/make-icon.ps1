# Draws the θ app icon: black rounded square, white θ built from an oval ring and a crossbar.
# Drawn as geometry (not a font glyph) so it is exactly centered, and snapped to whole pixels
# at every size so small icons stay sharp.
# Writes launcher\theta.ico (for the .exe) and icons\icon-*.png (for the web app).
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

function New-ThetaBitmap([int]$s) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $g.PixelOffsetMode = "HighQuality"   # pixel i covers i..i+1, so whole-number edges are crisp
  $g.Clear([System.Drawing.Color]::Transparent)

  # rounded square
  $r = [single][math]::Round($s * 0.2); $d = $r * 2
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc(0, 0, $d, $d, 180, 90)
  $path.AddArc($s - $d, 0, $d, $d, 270, 90)
  $path.AddArc($s - $d, $s - $d, $d, $d, 0, 90)
  $path.AddArc(0, $s - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(17, 17, 17))), $path)

  # θ: stroke t, outer half-width a, outer half-height b, all whole pixels
  $c = $s / 2
  $t = [math]::Max(2, [math]::Round($s * 0.11))
  $a = [math]::Round($s * 0.25)
  $b = [math]::Round($s * 0.36)
  $white = [System.Drawing.Brushes]::White
  $ring = New-Object System.Drawing.Drawing2D.GraphicsPath
  $ring.AddEllipse([single]($c - $a), [single]($c - $b), [single](2 * $a), [single](2 * $b))
  $ring.AddEllipse([single]($c - $a + $t), [single]($c - $b + $t), [single](2 * ($a - $t)), [single](2 * ($b - $t)))
  $ring.FillMode = "Alternate"
  $g.FillPath($white, $ring)
  $barTop = [math]::Round($c - $t / 2)
  $g.FillRectangle($white, [single]($c - $a + $t / 2), [single]$barTop, [single](2 * $a - $t), [single]$t)

  $g.Dispose()
  return $bmp
}

function Get-PngBytes($bmp) {
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  return , $ms.ToArray()
}

# .ico for the launcher
$sizes = 16, 20, 24, 32, 40, 48, 64, 128, 256
$pngs = @()
# Small sizes as classic 32-bit DIB entries (readable by every Windows component), 256 as PNG
function Get-DibBytes($bmp) {
  $s = $bmp.Width
  $ms = New-Object System.IO.MemoryStream
  $w = New-Object System.IO.BinaryWriter $ms
  $w.Write([uint32]40); $w.Write([int32]$s); $w.Write([int32]($s * 2)); $w.Write([uint16]1); $w.Write([uint16]32)
  $w.Write([uint32]0); $w.Write([uint32]0); $w.Write([int32]0); $w.Write([int32]0); $w.Write([uint32]0); $w.Write([uint32]0)
  for ($y = $s - 1; $y -ge 0; $y--) {          # bottom-up BGRA rows
    for ($x = 0; $x -lt $s; $x++) { $p = $bmp.GetPixel($x, $y); $w.Write([byte]$p.B); $w.Write([byte]$p.G); $w.Write([byte]$p.R); $w.Write([byte]$p.A) }
  }
  $maskRow = [math]::Ceiling($s / 32) * 4       # AND mask, all zero (alpha does the work)
  $w.Write((New-Object byte[] ($maskRow * $s)))
  $w.Flush()
  return , $ms.ToArray()
}
foreach ($s in $sizes) {
  $bmp = New-ThetaBitmap $s
  if ($s -ge 256) { $pngs += , (Get-PngBytes $bmp) } else { $pngs += , (Get-DibBytes $bmp) }
  $bmp.Dispose()
}

$fs = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $len = $pngs[$i].Length
  $dim = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([uint16]1); $bw.Write([uint16]32)
  $bw.Write([uint32]$len); $bw.Write([uint32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $PSScriptRoot "theta.ico"), $fs.ToArray())

# PNGs for the web app (favicon / install icons)
foreach ($s in 32, 192, 512) {
  $bmp = New-ThetaBitmap $s
  $bmp.Save((Join-Path $root "icons\icon-$s.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}
Write-Output "icons written"
