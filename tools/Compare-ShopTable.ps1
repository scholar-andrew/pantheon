# The ware-by-ware comparison of the shop table Pantheon ships (app\data\wiki\shops.json) with the Syndicates & Vendors
# tool's own table (developer only; open-gaps part 8, done on the owner's word 2026-12-03).
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Compare-ShopTable.ps1 -SvFolder <S&V folder>
#            [-Out <report.txt>]
#
# Reads S&V's data\syndicate-details.json and data\item-traits.json (only read) and Pantheon's shipped table. Per shop:
# wares only one side has; per ware both have: price, currency, second price, rank, vendor, the game items it stands
# for, what a blueprint builds, its stock rule, and whether it can be traded (S&V's tradable list against Pantheon's
# "trade" mark). Pictures are not compared (Pantheon keeps the file name, S&V a downloaded copy). The two tables were
# read from the wiki on different days, so a ware the wiki changed in between shows as a difference: the report says
# what differs; a person says why. Prints a summary; the full list goes to -Out.

param([Parameter(Mandatory)][string]$SvFolder, [string]$Out)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Import-Module (Join-Path $repoRoot 'helper\Pantheon.Shops.psm1') -Force
$mine = Read-PantheonShopJson -Path (Join-Path $repoRoot 'app\data\wiki\shops.json')
$theirs = Read-PantheonShopJson -Path (Join-Path $SvFolder 'data\syndicate-details.json')
$traits = Read-PantheonShopJson -Path (Join-Path $SvFolder 'data\item-traits.json')
$tradable = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($x in @($traits['tradable'])) { [void]$tradable.Add((([string]$x) -replace '^/Lotus/StoreItems/', '/Lotus/')) }
$plain = { param($id) ([string]$id) -replace '^/Lotus/StoreItems/', '/Lotus/' }
$val = { param($w, $k) if ($w.ContainsKey($k) -and $null -ne $w[$k] -and -not ($w[$k] -is [bool] -and -not $w[$k])) { [string]$w[$k] } else { '' } }
$ids = { param($w) if ($w.ContainsKey('types') -and $w['types']) { (@($w['types']) | Where-Object { $_ } | ForEach-Object { & $plain $_ } | Sort-Object) -join ',' } else { '' } }
# (S&V writes "permanent" for a ware always on sale; Pantheon leaves the rule out then)
$rot = { param($w) $r = & $val $w 'rotation'; if ($r -eq 'permanent') { '' } else { $r } }
$svTrade = { param($w) $t = @(@($w['types']) | Where-Object { $_ } | ForEach-Object { & $plain $_ }); if (-not $t.Count) { return $false }
    $hits = @($t | Where-Object { $tradable.Contains($_) }).Count; if ($w.ContainsKey('allTypes') -and $w['allTypes']) { $hits -eq $t.Count } else { $hits -gt 0 } }
$fields = @('cost', 'currency', 'extra', 'rank', 'mr', 'vendor', 'blueprint', 'allTypes')
$lines = New-Object System.Collections.Generic.List[string]
$count = [ordered]@{ shops = 0; same = 0; differ = 0; onlyPantheon = 0; onlySV = 0; tradeDiffers = 0; idsDiffer = 0; priceDiffers = 0 }
$myShops = $mine['shops']
foreach ($tag in @(@($myShops.Keys) + @($theirs.Keys) | Where-Object { $_ -notlike '_*' } | Sort-Object -Unique)) {
    if (-not $myShops.ContainsKey($tag)) { $lines.Add("SHOP $tag : only in S&V's table"); continue }
    if (-not $theirs.ContainsKey($tag)) { $lines.Add("SHOP $tag : only in Pantheon's table"); continue }
    $count.shops++
    $key = { param($w) [string]$w['name'] + '|' + (& $val $w 'vendor') }
    $a = @{}; $b = @{}
    foreach ($w in @($myShops[$tag]['wares'])) { $k = & $key $w; $n = 1; while ($a.ContainsKey("$k#$n")) { $n++ }; $a["$k#$n"] = $w }
    foreach ($w in @($theirs[$tag]['wares'])) { $k = & $key $w; $n = 1; while ($b.ContainsKey("$k#$n")) { $n++ }; $b["$k#$n"] = $w }
    $shopLines = New-Object System.Collections.Generic.List[string]
    foreach ($k in @($a.Keys | Sort-Object)) {
        if (-not $b.ContainsKey($k)) { $count.onlyPantheon++; $shopLines.Add("  + only in Pantheon's: $k"); continue }
        $x = $a[$k]; $y = $b[$k]; $diff = @()
        foreach ($f in $fields) { $p = & $val $x $f; $q = & $val $y $f; if ($p -cne $q) { $diff += "$f S&V '$q' / Pantheon '$p'"; if ($f -in 'cost', 'currency', 'extra') { $count.priceDiffers++ } } }
        $p = & $rot $x; $q = & $rot $y; if ($p -cne $q) { $diff += "rotation S&V '$q' / Pantheon '$p'" }
        $p = & $ids $x; $q = & $ids $y; if ($p -cne $q) { $diff += "items S&V [$q] / Pantheon [$p]"; $count.idsDiffer++ }
        $p = & $plain (& $val $x 'product'); $q = & $plain (& $val $y 'product'); if ($p -cne $q) { $diff += "builds S&V '$q' / Pantheon '$p'" }
        $p = [bool]($x.ContainsKey('trade') -and $x['trade']); $q = & $svTrade $y; if ($p -ne $q) { $diff += "tradeable S&V $q / Pantheon $p"; $count.tradeDiffers++ }
        if ($diff.Count) { $count.differ++; $shopLines.Add("  ~ $k : " + ($diff -join '; ')) } else { $count.same++ }
    }
    foreach ($k in @($b.Keys | Sort-Object)) { if (-not $a.ContainsKey($k)) { $count.onlySV++; $shopLines.Add("  - only in S&V's: $k") } }
    if ($shopLines.Count) { $lines.Add("SHOP $tag ($($myShops[$tag]['name'])): $($shopLines.Count) differences"); foreach ($l in $shopLines) { $lines.Add($l) } }
}
$summary = "Shops in both: $($count.shops). Wares the same: $($count.same); differing: $($count.differ) (price $($count.priceDiffers), game items $($count.idsDiffer), tradeable $($count.tradeDiffers)); only in Pantheon's: $($count.onlyPantheon); only in S&V's: $($count.onlySV)."
if ($Out) { [System.IO.File]::WriteAllText($Out, (@($summary, '') + @($lines) -join "`r`n"), (New-Object System.Text.UTF8Encoding($false))) }
$summary
