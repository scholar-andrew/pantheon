# Compares Pantheon's standing engine with the Syndicates & Vendors tool's own report on the same inventory
# (developer only; plan 24 step 1: "the numbers must match S&V's").
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Compare-Standing.ps1 -SvFolder <S&V folder>
#            -Inventory <a made-up inventory .json> -GameData <a folder holding DE's ExportResources.json>
#
# Both sides only calculate. S&V's module is imported to call its pure report function (the S&V window is not
# started and nothing in its folder is written); it loads AlecaFrame's JSON library and item names, read only.
# Pantheon's side runs app\js\engine\standing.js in Windows' own JavaScript engine, as the helper runs engine files.
# Use a made-up inventory: tests never run on the owner's account data.

param([Parameter(Mandatory)][string]$SvFolder, [Parameter(Mandatory)][string]$Inventory, [Parameter(Mandatory)][string]$GameData,
    [long]$NowMs = 1800000000000, [long]$SnapshotMs = 1799999000000)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$epoch = New-Object DateTime 1970, 1, 1, 0, 0, 0, ([DateTimeKind]::Utc)
$text = [System.IO.File]::ReadAllText($Inventory, $utf8)

# ---- S&V's side ----
Import-Module (Join-Path $SvFolder 'SyndicatesVendors.psm1') -Force
$svConfig = Get-Content (Join-Path $SvFolder 'data\syndicates.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$svNames = Get-AfItemNames
$sv = Get-SyndicateReport -InventoryJson $text -Config $svConfig -SnapshotUtc $epoch.AddMilliseconds($SnapshotMs) -NowUtc $epoch.AddMilliseconds($NowMs) -ItemNames $svNames

# ---- Pantheon's side ----
Import-Module (Join-Path $repoRoot 'helper\Pantheon.Watch.psm1') -Force
$names = @{}
$resources = [System.IO.File]::ReadAllText((Join-Path $GameData 'ExportResources.json'), $utf8) | ConvertFrom-Json
foreach ($r in $resources.ExportResources) { if ($r.uniqueName -and $r.name) { $names[[string]$r.uniqueName] = [string]$r.name } }
Add-Type -AssemblyName System.Web.Extensions
$serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$serializer.MaxJsonLength = [int]::MaxValue
$namesJson = $serializer.Serialize($names)
$script = 'var N = JSON.parse(NAMES); JSON.stringify(PantheonStanding.report(JSON.parse(INV), JSON.parse(CFG), { now: ' + $NowMs + ', snapshotAt: ' + $SnapshotMs + ', name: function (id) { return N[id] || null; } }))'
$mineJson = Invoke-PantheonEngine -AppRoot (Join-Path $repoRoot 'app') -Files @('standing') -Globals @{ INV = $text; CFG = [System.IO.File]::ReadAllText((Join-Path $repoRoot 'app\data\wiki\standing.json'), $utf8); NAMES = $namesJson } -Script $script
$mine = $mineJson | ConvertFrom-Json

# ---- Compare ----
$differences = New-Object System.Collections.Generic.List[string]
function Same($a, $b) {
    if ($null -eq $a -and $null -eq $b) { return $true }
    if ($null -eq $a -or $null -eq $b) { return $false }
    if ($a -is [bool] -or $b -is [bool]) { return ([bool]$a -eq [bool]$b) }
    $da = 0.0; $db = 0.0
    if ([double]::TryParse([string]$a, [ref]$da) -and [double]::TryParse([string]$b, [ref]$db)) { return ([Math]::Abs($da - $db) -lt 0.0001) }
    return ([string]$a -ceq [string]$b)
}
function Compare-Fields($what, $svObject, $myObject, [string[]]$fields) {
    foreach ($f in $fields) {
        $camel = $f.Substring(0, 1).ToLowerInvariant() + $f.Substring(1)
        $a = $svObject.$f; $b = $myObject.$camel
        if (-not (Same $a $b)) { $differences.Add("${what}: $f is '$a' in S&V, '$b' in Pantheon") }
    }
}
Compare-Fields 'report' $sv $mine @('MasteryRank', 'DailyCap', 'CapIsEstimated', 'Credits', 'RegalAya', 'RelayLeftToday')
$rowFields = @('Group', 'Name', 'Rank', 'MaxRank', 'Standing', 'AccountCap', 'RoomToCap', 'Maxed', 'Hostile', 'NoDailyLimit', 'NoStanding', 'ShopOnly', 'HasDailyLimit', 'RankStanding', 'RankLimit',
    'CountsTowardLimit', 'DailyLimit', 'LeftToday', 'SharedLimit', 'StashValue', 'Usable', 'Wasted', 'DaysToCap', 'DaysToUseUp', 'TimesOverMax', 'StashInDaysOfLimit', 'DaysToCapAfterStash', 'RoomBeforeRankUp', 'TradeInVendor')
$mineByTag = @{}; foreach ($r in $mine.factions) { $mineByTag[[string]$r.tag] = $r }
$rowsChecked = 0; $itemsChecked = 0
foreach ($r in $sv.Factions) {
    $m = $mineByTag[[string]$r.Tag]
    if (-not $m) { $differences.Add("row $($r.Tag): missing in Pantheon"); continue }
    $rowsChecked++
    $fields = $rowFields
    if ($r.Group -eq 'New') { $fields = @($rowFields | Where-Object { $_ -ne 'Name' }) + @() }
    Compare-Fields "row $($r.Tag)" $r $m $fields
    if (@($r.Items).Count -ne @($m.items).Count) { $differences.Add("row $($r.Tag): $(@($r.Items).Count) trade-in lines in S&V, $(@($m.items).Count) in Pantheon") }
    else { for ($i = 0; $i -lt @($r.Items).Count; $i++) { $itemsChecked++; Compare-Fields "row $($r.Tag) item $($r.Items[$i].Name)" $r.Items[$i] $m.items[$i] @('Type', 'Name', 'Kind', 'Count', 'Each', 'Value') } }
    if (@($r.Currencies).Count -ne @($m.currencies).Count) { $differences.Add("row $($r.Tag): currency count differs") }
    else { for ($i = 0; $i -lt @($r.Currencies).Count; $i++) { Compare-Fields "row $($r.Tag) currency" $r.Currencies[$i] $m.currencies[$i] @('Name', 'Count', 'Type') } }
    if ($r.Shop) { Compare-Fields "row $($r.Tag) shop" $r.Shop $m.shop @('Vendor', 'Stock', 'PerWeek', 'NeedAll', 'NeedNew', 'CountAll', 'CountNew', 'WeeksAll', 'WeeksNew') }
}
foreach ($r in $mine.factions) { if (-not (@($sv.Factions) | Where-Object { $_.Tag -eq $r.tag })) { $differences.Add("row $($r.tag): only in Pantheon") } }
for ($i = 0; $i -lt [Math]::Max(@($sv.Flexible).Count, @($mine.flexible).Count); $i++) {
    if ($i -ge @($sv.Flexible).Count -or $i -ge @($mine.flexible).Count) { $differences.Add('flexible: count differs'); break }
    Compare-Fields "flexible $($sv.Flexible[$i].Name)" $sv.Flexible[$i] $mine.flexible[$i] @('Type', 'Name', 'Count', 'Each', 'Value', 'BestTarget', 'BestRoom', 'Days')
}
Compare-Fields 'nightwave' $sv.Nightwave $mine.nightwave @('OldCreds', 'OldCredsCredits', 'StandingPerRank', 'PrestigeCreds')
for ($i = 0; $i -lt [Math]::Max(@($sv.Nightwave.Seasons).Count, @($mine.nightwave.seasons).Count); $i++) {
    if ($i -ge @($sv.Nightwave.Seasons).Count -or $i -ge @($mine.nightwave.seasons).Count) { $differences.Add('nightwave: season count differs'); break }
    Compare-Fields "nightwave $($sv.Nightwave.Seasons[$i].Tag)" $sv.Nightwave.Seasons[$i] $mine.nightwave.seasons[$i] @('Tag', 'Name', 'IsCurrent', 'Rank', 'Ranks', 'Prestige', 'Standing', 'ToNextRank', 'ToFinalRank', 'Creds', 'SellCredits')
}
$svTips = @($sv.Tips | ForEach-Object { "$($_.Group)|$($_.Kind)|$($_.Text)" })
$myTips = @($mine.tips | ForEach-Object { "$($_.group)|$($_.kind)|$($_.text)" })
foreach ($t in $svTips) { if ($myTips -cnotcontains $t) { $differences.Add("tip only in S&V: $t") } }
foreach ($t in $myTips) { if ($svTips -cnotcontains $t) { $differences.Add("tip only in Pantheon: $t") } }

"Compared $rowsChecked rows, $itemsChecked trade-in lines, $(@($sv.Flexible).Count) flexible items, $(@($sv.Nightwave.Seasons).Count) Nightwave seasons, $($svTips.Count) tips."
if ($differences.Count) { "$($differences.Count) differences:"; $differences | Select-Object -First 80; exit 1 }
'No differences: Pantheon''s standing engine and S&V''s report agree on this inventory.'
exit 0
