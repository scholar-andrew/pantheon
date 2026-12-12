# Builds Pantheon's table of vendor prices from the game's own files (developer command, 2026-12-12).
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Build-VendorPrices.ps1 [-Source <folder>]
#
# The source is warframe-public-export-plus (https://github.com/calamity-inc/warframe-public-export-plus, MIT), which
# is read from the game's files: every vendor's wares with what the game asks for them. Its ExportVendors.json (the
# vendors) and ExportSyndicates.json (the syndicates' offerings) are downloaded from GitHub, or read from -Source
# (a folder holding both). Writes app\data\game\vendor-prices.json: for each store item (written as purchases.js's
# typeOf writes it), every place it is sold and its price there. Pantheon never fetches this while it runs.
#
# A price: credits, items (game id and count; standing is { tag, cost }), or 'random': the vendor picks `pick` of a
# list each `hours` (Loid's commissions), with each one's least and most. The page names the items from the game data.

param([string]$Source)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$outFile = Join-Path $repoRoot 'app\data\game\vendor-prices.json'
$repo = 'calamity-inc/warframe-public-export-plus'; $branch = 'senpai'
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = [int]::MaxValue; $json.RecursionLimit = 64
$utf8 = New-Object System.Text.UTF8Encoding($false)

$commit = $null
function Read-Export([string]$name) {
    if ($Source) { $text = [IO.File]::ReadAllText((Join-Path $Source "$name.json"), $utf8) }
    else {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $text = $utf8.GetString((New-Object Net.WebClient).DownloadData("https://raw.githubusercontent.com/$repo/$script:ref/$name.json"))
    }
    return $json.DeserializeObject($text.TrimStart([char]0xFEFF))
}
$script:ref = $branch
if (-not $Source) {
    # The commit read, so the table says exactly which version of the data it is.
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $wc = New-Object Net.WebClient; $wc.Headers['User-Agent'] = 'Pantheon-build'
    $c = $json.DeserializeObject($wc.DownloadString("https://api.github.com/repos/$repo/commits/$branch"))
    $commit = [string]$c['sha']; $script:ref = $commit
}
$vendors = Read-Export 'ExportVendors'
$syndicates = Read-Export 'ExportSyndicates'

# An amount: a number, or { min, max } when the vendor rolls it (some credits and platinum prices).
function Get-Amount($x) { if ($x -is [System.Collections.IDictionary]) { return [ordered]@{ min = [long]$x['minValue']; max = [long]$x['maxValue'] } }; return [long]$x }
function ConvertTo-Type([string]$id) { return ($id -replace '^/Lotus/StoreItems/', '/Lotus/') }
$items = @{}
function Add-Offer([string]$store, $offer) {
    $k = ConvertTo-Type $store
    if (-not $items.ContainsKey($k)) { $items[$k] = New-Object System.Collections.ArrayList }
    [void]$items[$k].Add($offer)
}

foreach ($vk in ($vendors.Keys | Sort-Object)) {
    $v = $vendors[$vk]; $bins = $v['randomItemPricesPerBin']
    foreach ($it in @($v['items'])) {
        $o = [ordered]@{ at = ($vk -split '/')[-1] }
        if ($it['quantity'] -is [System.Collections.IDictionary] -or [long]$it['quantity'] -gt 1) { $o.quantity = Get-Amount $it['quantity'] }
        if ($it.ContainsKey('platinum')) { $o.platinum = Get-Amount $it['platinum'] }
        if ($it.ContainsKey('credits')) { $o.credits = Get-Amount $it['credits'] }
        if ($it.ContainsKey('itemPrices')) { $o.items = @($it['itemPrices'] | ForEach-Object { [ordered]@{ type = [string]$_['ItemType']; count = (Get-Amount $_['ItemCount']) } }) }
        if ($it.ContainsKey('syndicate')) { $o.standing = [ordered]@{ tag = [string]$it['syndicate']['tag']; cost = [long]$it['syndicate']['standingCost'] }; $o.rank = [int]$it['syndicate']['minRank'] }
        if ($it.ContainsKey('focusXpCost')) { $o.focus = $true }
        if ($it.ContainsKey('numRandomItemPrices') -and $bins) {
            $list = $bins[[int]$it['bin']]
            $o.random = [ordered]@{ pick = [int]$it['numRandomItemPrices']; from = @($list | ForEach-Object { [ordered]@{ type = [string]$_['type']; min = [long]$_['count']['minValue']; max = [long]$_['count']['maxValue'] } }) }
        }
        if ($it.ContainsKey('purchaseLimit')) { $o.limit = Get-Amount $it['purchaseLimit'] }
        if ($it.ContainsKey('durationHours')) { $o.hours = Get-Amount $it['durationHours'] }
        if ($it['rotatedWeekly']) { $o.weekly = $true }
        if (-not ($o.Contains('platinum') -or $o.Contains('credits') -or $o.Contains('items') -or $o.Contains('standing') -or $o.Contains('random'))) { continue }
        Add-Offer ([string]$it['storeItem']) $o
    }
}
foreach ($tag in ($syndicates.Keys | Sort-Object)) {
    foreach ($f in @($syndicates[$tag]['favours'])) {
        if (-not $f -or -not $f['storeItem']) { continue }
        $o = [ordered]@{ at = $tag; standing = [ordered]@{ tag = $tag; cost = [long]$f['standingCost'] }; rank = [int]$f['requiredLevel'] }
        if ([long]$f['creditsCost'] -gt 0) { $o.credits = [long]$f['creditsCost'] }
        Add-Offer ([string]$f['storeItem']) $o
    }
}

$sorted = [ordered]@{}
foreach ($k in ($items.Keys | Sort-Object)) { $sorted[$k] = @($items[$k]) }
$doc = [ordered]@{
    _licence = "Prices read from the game's files by warframe-public-export-plus (https://github.com/$repo), MIT License: Copyright (c) 2024-2026 Calamity, Inc.; Copyright (c) 2026 AMelonInsideLemon. The MIT notice is kept in app/data/game/LICENSE-public-export-plus.txt."
    source = [ordered]@{ repo = $repo; commit = $(if ($commit) { $commit } else { 'local: ' + $Source }); readAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
    items = $sorted
}
New-Item -ItemType Directory -Force -Path (Split-Path $outFile) | Out-Null
[IO.File]::WriteAllText($outFile, ($doc | ConvertTo-Json -Depth 10 -Compress), $utf8)
"Wrote $outFile`: $($sorted.Count) store items, $(@($items.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum) offers, from $($doc.source.commit)."
