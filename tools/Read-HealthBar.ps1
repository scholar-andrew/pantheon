# Developer check for Pantheon's screen reading (R133): runs the health-bar and plate readers on saved screenshots.
# Usage: powershell -File tools\Read-HealthBar.ps1 -Images a.png,b.png [-Ocr] [-Why]
#   -Ocr  also reads the plate's name, level and stack counts (Windows OCR)
#   -Why  lists why each candidate run near the middle was not taken as the bar
param([Parameter(Mandatory = $true)][string[]]$Images, [switch]$Ocr, [switch]$Why)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '..\trainer\Pantheon.Trainer.psm1') -Force
Import-PantheonVision
$templates = Get-PantheonGlyphTemplates -Root (Get-PantheonTrainerFolder)
foreach ($path in ($Images | ForEach-Object { $_ -split ',' } | Where-Object { $_ })) {
    $bmp = New-Object System.Drawing.Bitmap((Resolve-Path $path).Path)
    if ($Why) { [Pantheon.Vision]::Trace = New-Object 'System.Collections.Generic.List[string]' }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $r = [Pantheon.Vision]::ReadHealthBar($bmp)
    $sw.Stop()
    $runs = ($r.Runs | ForEach-Object { $_.Colour + ' ' + $_.X0 + '-' + $_.X1 }) -join ', '
    '{0}: {1}x{2}, found={3} y={4} left={5} right={6} caps={7} fill={8:N3} green={9:N3} runs=[{10}] ({11} ms)' -f (Split-Path $path -Leaf), $bmp.Width, $bmp.Height, $r.Found, $r.Y, $r.Left, $r.Right, $r.CapsSeen, $r.Fill, $r.Damage, $runs, $sw.ElapsedMilliseconds
    if ($r.Found) {
        $p = Read-PantheonPlate -Bitmap $bmp -Bar $r -Templates $templates -Ocr:$Ocr
        '  statuses: {0}; unknown icons: {1}' -f ((@($p.Statuses.Keys) | ForEach-Object { $_ + ' ' + $p.Statuses[$_] }) -join ', '), $p.Unknown
        if ($Ocr) { '  name read "{0}" -> {1}; level {2}' -f $p.Read, $(if ($p.Name) { $p.Name.Name + ' (' + $p.Name.Faction + ', ' + $p.Name.Score + ')' } else { '-' }), $p.Level }
    }
    if ($Why) { [Pantheon.Vision]::Trace | Select-Object -First 40 | ForEach-Object { '  ' + $_ }; [Pantheon.Vision]::Trace = $null }
    $bmp.Dispose()
}
