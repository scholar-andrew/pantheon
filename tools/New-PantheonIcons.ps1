# Draws Pantheon's icons and writes them to app\icons (developer only; the .ico files are committed and ship).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\New-PantheonIcons.ps1 [-OutDir <folder>] [-Sheet <png>]
#
# Three styles, picked by the player in Settings (Icon): tile (gold temple on a dark indigo tile, the default),
# disc (dark temple on a gold disc) and temple (gold temple, no background). The temple is the page's brand mark
# (app\index.html), filled. Each .ico holds 16, 20, 24, 32, 40, 48, 64 and 256 pixel frames: small frames are
# 32-bit bitmaps (what the tray icon's .NET loader reads), the 256 frame is a PNG (what Windows uses for big icons).
# Sizes up to 24 get a simpler temple (three columns, one step) so it still reads at browser-tab size.
# -Sheet also writes a preview of every style and size on dark and light. Uses only System.Drawing (part of .NET).
param(
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'app\icons'),
    [string]$Sheet = ''
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$Styles = @('tile', 'disc', 'temple')
$Sizes = @(16, 20, 24, 32, 40, 48, 64, 256)

$Gold = [System.Drawing.Color]::FromArgb(255, 201, 162, 74)      # --accent
$GoldHot = [System.Drawing.Color]::FromArgb(255, 243, 210, 122)   # --accent-hot
$Ink = [System.Drawing.Color]::FromArgb(255, 20, 18, 38)          # --panel-solid, a shade darker
$TileTop = [System.Drawing.Color]::FromArgb(255, 34, 29, 58)      # the default theme's background, top
$TileBottom = [System.Drawing.Color]::FromArgb(255, 12, 11, 22)   # and bottom

function New-RoundedPath {
    param([float]$X, [float]$Y, [float]$W, [float]$H, [float]$R)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $R
    $path.AddArc($X, $Y, $d, $d, 180, 90)
    $path.AddArc($X + $W - $d, $Y, $d, $d, 270, 90)
    $path.AddArc($X + $W - $d, $Y + $H - $d, $d, $d, 0, 90)
    $path.AddArc($X, $Y + $H - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Add-Temple {
    # Fills the temple inside the square (Left, Top, Span) on a 24-unit grid.
    param($Graphics, [System.Drawing.Color]$Color, [float]$Left, [float]$Top, [float]$Span, [bool]$Simple)
    $brush = New-Object System.Drawing.SolidBrush $Color
    $u = $Span / 24
    $roof = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new($Left + 12 * $u, $Top + 2.5 * $u),
        [System.Drawing.PointF]::new($Left + 22.5 * $u, $Top + 8.5 * $u),
        [System.Drawing.PointF]::new($Left + 1.5 * $u, $Top + 8.5 * $u))
    $Graphics.FillPolygon($brush, $roof)
    if ($Simple) {
        $Graphics.FillRectangle($brush, $Left + 2.5 * $u, $Top + 9.5 * $u, 19 * $u, 2 * $u)
        foreach ($cx in 6, 12, 18) { $Graphics.FillRectangle($brush, $Left + ($cx - 1.75) * $u, $Top + 12.5 * $u, 3.5 * $u, 6 * $u) }
        $Graphics.FillRectangle($brush, $Left + 1.5 * $u, $Top + 19.5 * $u, 21 * $u, 2.5 * $u)
    } else {
        $Graphics.FillRectangle($brush, $Left + 3 * $u, $Top + 9.2 * $u, 18 * $u, 1.6 * $u)
        foreach ($cx in 5.2, 9.73, 14.27, 18.8) { $Graphics.FillRectangle($brush, $Left + ($cx - 1.1) * $u, $Top + 11.4 * $u, 2.2 * $u, 7 * $u) }
        $Graphics.FillRectangle($brush, $Left + 3 * $u, $Top + 19 * $u, 18 * $u, 1.4 * $u)
        $Graphics.FillRectangle($brush, $Left + 2 * $u, $Top + 21 * $u, 20 * $u, 1.4 * $u)
    }
    $brush.Dispose()
}

function New-PantheonIconBitmap {
    param([string]$Style, [int]$Size)
    $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $simple = ($Size -le 24)
    $top = [System.Drawing.Point]::new(0, 0)
    $bottom = [System.Drawing.Point]::new(0, $Size)
    switch ($Style) {
        'tile' {
            $path = New-RoundedPath 0 0 $Size $Size ($Size * $(if ($simple) { 0.16 } else { 0.2 }))
            $fill = [System.Drawing.Drawing2D.LinearGradientBrush]::new($top, $bottom, $TileTop, $TileBottom)
            $g.FillPath($fill, $path)
            if ($Size -ge 32) {
                $edge = $Size / 48.0
                $rim = New-RoundedPath ($edge / 2) ($edge / 2) ($Size - $edge) ($Size - $edge) ($Size * 0.2 - $edge / 2)
                $g.DrawPath([System.Drawing.Pen]::new($Gold, [float]$edge), $rim)
            }
            $k = $(if ($simple) { 0.84 } else { 0.72 })
            Add-Temple $g $Gold ($Size * (1 - $k) / 2) ($Size * (1 - $k) / 2 - $Size * 0.01) ($Size * $k) $simple
        }
        'disc' {
            $fill = [System.Drawing.Drawing2D.LinearGradientBrush]::new($top, $bottom, $GoldHot, $Gold)
            $g.FillEllipse($fill, 0, 0, $Size, $Size)
            $k = $(if ($simple) { 0.68 } else { 0.6 })
            Add-Temple $g $Ink ($Size * (1 - $k) / 2) ($Size * (1 - $k) / 2 - $Size * 0.02) ($Size * $k) $simple
        }
        'temple' {
            Add-Temple $g $Gold 0 ($Size * -0.02) $Size $simple
        }
    }
    $g.Dispose()
    return $bmp
}

function Get-IconFrameBytes {
    # 256 as PNG; smaller as a 32-bit DIB: header, bottom-up BGRA rows, then the AND mask (1 = transparent).
    param([System.Drawing.Bitmap]$Bitmap)
    $s = $Bitmap.Width
    $ms = New-Object System.IO.MemoryStream
    if ($s -ge 256) { $Bitmap.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); return $ms.ToArray() }
    $w = New-Object System.IO.BinaryWriter $ms
    $maskRow = [int]([Math]::Floor(($s + 31) / 32) * 4)
    $w.Write([int]40); $w.Write([int]$s); $w.Write([int]($s * 2)); $w.Write([int16]1); $w.Write([int16]32)
    $w.Write([int]0); $w.Write([int]($s * $s * 4 + $maskRow * $s)); $w.Write([int]0); $w.Write([int]0); $w.Write([int]0); $w.Write([int]0)
    $mask = New-Object byte[] ($maskRow * $s)
    for ($y = $s - 1; $y -ge 0; $y--) {
        $row = $s - 1 - $y
        for ($x = 0; $x -lt $s; $x++) {
            $c = $Bitmap.GetPixel($x, $y)
            $w.Write([byte]$c.B); $w.Write([byte]$c.G); $w.Write([byte]$c.R); $w.Write([byte]$c.A)
            if ($c.A -eq 0) { $mask[$row * $maskRow + [Math]::Floor($x / 8)] = $mask[$row * $maskRow + [Math]::Floor($x / 8)] -bor (0x80 -shr ($x % 8)) }
        }
    }
    $w.Write($mask)
    $w.Flush()
    return $ms.ToArray()
}

function Write-PantheonIcon {
    param([string]$Style, [string]$Path)
    $frames = foreach ($size in $Sizes) { , (Get-IconFrameBytes -Bitmap (New-PantheonIconBitmap -Style $Style -Size $size)) }
    $ms = New-Object System.IO.MemoryStream
    $w = New-Object System.IO.BinaryWriter $ms
    $w.Write([int16]0); $w.Write([int16]1); $w.Write([int16]$Sizes.Count)
    $offset = 6 + 16 * $Sizes.Count
    for ($i = 0; $i -lt $Sizes.Count; $i++) {
        $dim = $(if ($Sizes[$i] -ge 256) { 0 } else { $Sizes[$i] })
        $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
        $w.Write([int16]1); $w.Write([int16]32); $w.Write([int]$frames[$i].Length); $w.Write([int]$offset)
        $offset += $frames[$i].Length
    }
    foreach ($f in $frames) { $w.Write([byte[]]$f) }
    $w.Flush()
    [System.IO.File]::WriteAllBytes($Path, $ms.ToArray())
}

if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir | Out-Null }
foreach ($style in $Styles) {
    $path = Join-Path $OutDir "pantheon-$style.ico"
    Write-PantheonIcon -Style $style -Path $path
    Write-Host "Wrote $path"
}

if ($Sheet) {
    $sheetBmp = New-Object System.Drawing.Bitmap 900, 420
    $g = [System.Drawing.Graphics]::FromImage($sheetBmp)
    $g.Clear([System.Drawing.Color]::FromArgb(255, 32, 32, 32))
    $g.FillRectangle([System.Drawing.Brushes]::Gainsboro, 0, 210, 900, 210)
    $y = 10
    foreach ($band in 0, 1) {
        $x = 10
        foreach ($style in $Styles) {
            $big = New-PantheonIconBitmap -Style $style -Size 128
            $g.DrawImage($big, $x, $y + $band * 210)
            $xx = $x + 138
            foreach ($size in 48, 32, 24, 16) { $g.DrawImage((New-PantheonIconBitmap -Style $style -Size $size), $xx, $y + $band * 210 + 128 - $size); $xx += $size + 8 }
            $x += 300
        }
    }
    $g.Dispose()
    $sheetBmp.Save($Sheet, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host "Wrote $Sheet"
}
