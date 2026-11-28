# The parity report of plan 24 step 5 (developer only): every shop and ware of Pantheon's own build of the shop
# table against the Syndicates & Vendors tool's own table, differences listed.
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Compare-ShopBuild.ps1 -Mine <details.json built
#            by helper\Pantheon.ShopBuilder.ps1> -SvFolder <S&V folder> [-Out <report.txt>]
#
# Reads two files, writes at most one. S&V's file is only read. Its picture fields are not compared (Pantheon keeps
# file names only). The two were built on different days, so a ware the wiki changed in between shows as a
# difference: the report says what differs, and a person says why.

param([Parameter(Mandatory)][string]$Mine, [Parameter(Mandatory)][string]$SvFolder, [string]$Out)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path (Split-Path -Parent $PSScriptRoot) 'helper\Pantheon.Shops.psm1') -Force
$a = Read-PantheonShopJson -Path $Mine
$b = Read-PantheonShopJson -Path (Join-Path $SvFolder 'data\syndicate-details.json')
$fields = @('cost', 'currency', 'extra', 'rank', 'rankTitle', 'mr', 'vendor', 'group', 'blueprint', 'allTypes', 'product', 'rotation', 'rotIndex', 'rotMatch', 'alsoAt', 'file', 'lastSeen')
$val = { param($w, $k) if ($w.ContainsKey($k) -and $null -ne $w[$k] -and -not ($w[$k] -is [bool] -and -not $w[$k])) { [string]$w[$k] } else { '' } }
$ids = { param($w) if ($w.ContainsKey('types') -and $w['types']) { (@($w['types']) | ForEach-Object { [string]$_ } | Sort-Object) -join ',' } else { '' } }
$lines = New-Object System.Collections.Generic.List[string]
$shopsSame = 0; $waresSame = 0; $waresDiffer = 0; $onlyMine = 0; $onlyTheirs = 0
foreach ($tag in @(@($a.Keys) + @($b.Keys) | Where-Object { $_ -notlike '_*' } | Sort-Object -Unique)) {
    if (-not $a.ContainsKey($tag)) { $lines.Add("SHOP $tag : only in S&V's table"); continue }
    if (-not $b.ContainsKey($tag)) { $lines.Add("SHOP $tag : only in Pantheon's build"); continue }
    $ours = @{}; $other = @{}; $n = @{}
    foreach ($w in @($a[$tag]['wares'])) { $k = [string]$w['name'] + '|' + (& $val $w 'vendor') + '|' + (& $val $w 'cost') + '|' + (& $val $w 'currency'); if ($ours.ContainsKey($k)) { $n[$k] = 1 + [int]$n[$k]; $k = "$k#$($n[$k])" }; $ours[$k] = $w }
    $n = @{}
    foreach ($w in @($b[$tag]['wares'])) { $k = [string]$w['name'] + '|' + (& $val $w 'vendor') + '|' + (& $val $w 'cost') + '|' + (& $val $w 'currency'); if ($other.ContainsKey($k)) { $n[$k] = 1 + [int]$n[$k]; $k = "$k#$($n[$k])" }; $other[$k] = $w }
    $shopLines = New-Object System.Collections.Generic.List[string]
    foreach ($k in @($ours.Keys | Sort-Object)) {
        if (-not $other.ContainsKey($k)) { $onlyMine++; $shopLines.Add("  + only in Pantheon's build: $k"); continue }
        $diff = @()
        foreach ($f in $fields) { $x = & $val $ours[$k] $f; $y = & $val $other[$k] $f; if ($x -cne $y) { $diff += "$f '$y' -> '$x'" } }
        $x = & $ids $ours[$k]; $y = & $ids $other[$k]
        if ($x -cne $y) { $diff += "types [$y] -> [$x]" }
        if ($diff.Count) { $waresDiffer++; $shopLines.Add("  ~ $k : " + ($diff -join '; ')) } else { $waresSame++ }
    }
    foreach ($k in @($other.Keys | Sort-Object)) { if (-not $ours.ContainsKey($k)) { $onlyTheirs++; $shopLines.Add("  - only in S&V's table: $k") } }
    # ranks and vendors
    $rk = { param($s) (@($s['ranks']) | Where-Object { $_ } | ForEach-Object { "$($_['rank']):$($_['title']):$($_['file'])" }) -join ',' }
    $vd = { param($s) (@($s['vendors']) | Where-Object { $_ } | ForEach-Object { "$($_['name']):$($_['activity'])" }) -join ',' }
    if ((& $rk $a[$tag]) -cne (& $rk $b[$tag])) { $shopLines.Add('  ~ the rank ladder differs') }
    if ((& $vd $a[$tag]) -cne (& $vd $b[$tag])) { $shopLines.Add('  ~ the vendor list differs') }
    if ($shopLines.Count) { $lines.Add("SHOP $tag ($($a[$tag]['name'])): $(@($a[$tag]['wares']).Count) wares in Pantheon's build, $(@($b[$tag]['wares']).Count) in S&V's"); $lines.AddRange($shopLines) } else { $shopsSame++ }
}
$summary = "Compared $(@($a.Keys | Where-Object { $_ -notlike '_*' }).Count) shops: $shopsSame the same in every ware, rank and vendor. Wares: $waresSame the same, $waresDiffer differ, $onlyMine only in Pantheon's build, $onlyTheirs only in S&V's table."
$summary
if ($Out) { [System.IO.File]::WriteAllLines($Out, [string[]](@($summary, '') + $lines.ToArray()), (New-Object System.Text.UTF8Encoding($false))); "The full list is in $Out" }
else { $lines | Select-Object -First 60 }
