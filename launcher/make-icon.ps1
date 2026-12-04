# Draws the theta app icon (black rounded square, white serif θ) at several sizes
# and packs them into launcher\theta.ico (PNG-compressed ICO entries).
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"
$out = Join-Path $PSScriptRoot "theta.ico"
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = @()

foreach ($s in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $g.TextRenderingHint = "AntiAliasGridFit"
  $g.Clear([System.Drawing.Color]::Transparent)

  # rounded square
  $r = [single]($s * 0.22); $d = $r * 2; $w = [single]($s - 1)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc(0, 0, $d, $d, 180, 90)
  $path.AddArc($w - $d, 0, $d, $d, 270, 90)
  $path.AddArc($w - $d, $w - $d, $d, $d, 0, 90)
  $path.AddArc(0, $w - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(17, 17, 17))), $path)

  # θ, centered by its actual glyph bounds
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $fam = New-Object System.Drawing.FontFamily "Cambria"
  $gp.AddString([string][char]0x03B8, $fam, 0, [single]100, (New-Object System.Drawing.PointF 0, 0), [System.Drawing.StringFormat]::GenericTypographic)
  $b = $gp.GetBounds()
  $target = $s * 0.66
  $k = $target / $b.Height
  $m = New-Object System.Drawing.Drawing2D.Matrix
  $m.Translate([single]($s / 2), [single]($s / 2))
  $m.Scale([single]$k, [single]$k)
  $m.Translate([single](-($b.X + $b.Width / 2)), [single](-($b.Y + $b.Height / 2)))
  $gp.Transform($m)
  $g.FillPath([System.Drawing.Brushes]::White, $gp)

  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngs += , $ms.ToArray()
  $g.Dispose(); $bmp.Dispose()
}

# ICO container: header, directory, then PNG blobs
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
[System.IO.File]::WriteAllBytes($out, $fs.ToArray())
Write-Output "wrote $out"
