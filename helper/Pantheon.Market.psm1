# Pantheon trade prices: what players pay each other for one item (session s52; Windows PowerShell 5.1).
#
# What it does: gives Seshat the going platinum price of a tradeable item, from the community trading site
# warframe.market's public figures:
#   https://api.warframe.market/v1/items/<item>/statistics
#   { payload: { statistics_closed: { "48hours": [...], "90days": [{ datetime, volume, min_price, max_price, median, ... }] } } }
# When it asks: only when the player presses "Get prices" in Seshat, with the "trade prices" setting on, one item a
# request. An answer is kept for six hours (<data>\market\<item>.json), "no such item" for a day.
# What it sends: one plain request per item, client name "Pantheon", the item's public name in the address and
# nothing about the player. At least 0.4 seconds between requests; after a failure nothing is asked for ten minutes.
# Every outside request is logged (logs\requests.jsonl).
# What it refuses: an item name that is not plain words, an answer over 1 MB or not in the shape above. Only numbers
# are kept.
# Tests: PANTHEON_MARKET points at a folder of made-up <item>.json files; 'off' never asks.

Set-StrictMode -Version 2.0

$script:MarketUtf8 = New-Object System.Text.UTF8Encoding($false)
$script:MarketMaxBytes = 1MB
$script:MarketKeepMs = 21600000L
$script:MarketNoneMs = 86400000L
$script:MarketPauseMs = 600000L
$script:MarketGapMs = 400
$script:MarketFailedAt = 0L
$script:MarketLastAt = 0L
$script:MarketName = "^[A-Za-z0-9][A-Za-z0-9 '&.\-]{1,79}$"

function Get-PantheonMarketSource {
    $base = $env:PANTHEON_MARKET
    if (-not $base) { $base = 'https://api.warframe.market/v1/items' }
    if ($base -eq 'off') { return $null }
    return $base
}

function Get-PantheonMarketUrlName {
    # "Rhino Prime Neuroptics Blueprint" -> "rhino_prime_neuroptics_blueprint". Returns '' for a name that is not plain words.
    param([string]$Name)
    $n = ([string]$Name).Trim()
    if ($n -notmatch $script:MarketName) { return '' }
    $u = $n.ToLowerInvariant().Replace('&', 'and').Replace("'", '').Replace('.', '')
    $u = [regex]::Replace($u, '[ \-]+', '_').Trim('_')
    if ($u -notmatch '^[a-z0-9_]{2,90}$') { return '' }
    return $u
}

function Write-PantheonMarketLog {
    param($Settings, [string]$Url, [bool]$Ok, [long]$Bytes, [string]$Problem)
    try {
        $logDir = Join-Path $Settings.DataRoot 'logs'
        if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
        $entry = [ordered]@{ at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); url = $Url; ok = $Ok; bytes = $Bytes; problem = $Problem }
        [System.IO.File]::AppendAllText((Join-Path $logDir 'requests.jsonl'), (($entry | ConvertTo-Json -Compress) + "`n"), $script:MarketUtf8)
    } catch { }
}

function Get-PantheonMarketProp {
    param($Object, [string]$Name)
    if ($null -eq $Object -or $Object -is [string] -or $Object -is [ValueType]) { return $null }
    $p = $Object.PSObject.Properties[$Name]
    if ($p) { return $p.Value }
    return $null
}

function ConvertTo-PantheonMarketPrice {
    # The last seven days of finished trades (the last two days when the longer list is empty), as plain numbers:
    # @{ median (weighted by how many traded); low; high; volume; days }. $null when nothing was traded or the shape is wrong.
    param($Parsed)
    $closed = Get-PantheonMarketProp (Get-PantheonMarketProp $Parsed 'payload') 'statistics_closed'
    if ($null -eq $closed) { throw 'The answer is not in the expected shape' }
    $rows = @(Get-PantheonMarketProp $closed '90days')
    if ($rows.Count -eq 0 -or $null -eq $rows[0]) { $rows = @(Get-PantheonMarketProp $closed '48hours') }
    $use = New-Object System.Collections.ArrayList
    foreach ($r in $rows) {
        if ($null -eq $r) { continue }
        # A mod's or arcane's figures come once per rank: only the unranked ones count here.
        $rank = Get-PantheonMarketProp $r 'mod_rank'
        if ($null -ne $rank -and [double]$rank -ne 0) { continue }
        $m = Get-PantheonMarketProp $r 'median'; $v = Get-PantheonMarketProp $r 'volume'
        if ($m -isnot [ValueType] -or $v -isnot [ValueType]) { continue }
        if ([double]$m -le 0 -or [double]$m -gt 1000000 -or [double]$v -le 0 -or [double]$v -gt 10000000) { continue }
        $lo = Get-PantheonMarketProp $r 'min_price'; $hi = Get-PantheonMarketProp $r 'max_price'
        [void]$use.Add(@{ median = [double]$m; volume = [double]$v
            low = $(if ($lo -is [ValueType] -and [double]$lo -gt 0) { [double]$lo } else { [double]$m })
            high = $(if ($hi -is [ValueType] -and [double]$hi -gt 0) { [double]$hi } else { [double]$m }) })
    }
    if ($use.Count -eq 0) { return $null }
    $last = @($use | Select-Object -Last 7)
    $sum = 0.0; $vol = 0.0; $low = [double]::MaxValue; $high = 0.0
    foreach ($r in $last) { $sum += $r.median * $r.volume; $vol += $r.volume; if ($r.low -lt $low) { $low = $r.low }; if ($r.high -gt $high) { $high = $r.high } }
    return [ordered]@{ median = [Math]::Round($sum / $vol, 1); low = [Math]::Round($low, 1); high = [Math]::Round($high, 1); volume = [long]$vol; days = $last.Count }
}

function Get-PantheonMarketAnswer {
    # One request for one item. Returns @{ state = 'ok' | 'none' | 'failed'; price; problem }.
    param($Settings, [string]$Base, [string]$Url, [long]$NowMs)
    $isWeb = ($Base -match '^https?://')
    $source = $(if ($isWeb) { $Base.TrimEnd('/') + '/' + $Url + '/statistics' } else { Join-Path $Base ($Url + '.json') })
    $problem = ''; $bytes = 0L; $price = $null; $none = $false
    try {
        if ($isWeb) {
            $since = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - $script:MarketLastAt
            if ($since -ge 0 -and $since -lt $script:MarketGapMs) { Start-Sleep -Milliseconds ($script:MarketGapMs - [int]$since) }
            $script:MarketLastAt = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
            try { $answer = Invoke-WebRequest -Uri $source -UseBasicParsing -TimeoutSec 20 -UserAgent 'Pantheon' }
            catch [System.Net.WebException] {
                $resp = $_.Exception.Response
                if ($resp -and [int]$resp.StatusCode -eq 404) { $none = $true } else { throw }
            }
            if (-not $none) { $raw = $answer.RawContentStream.ToArray() }
        } else {
            if (-not (Test-Path -LiteralPath $source)) { $none = $true }
            else {
                if ((Get-Item -LiteralPath $source).Length -gt $script:MarketMaxBytes) { throw 'The answer is too large' }
                $raw = [System.IO.File]::ReadAllBytes($source)
            }
        }
        if (-not $none) {
            $bytes = $raw.Length
            if ($bytes -gt $script:MarketMaxBytes) { throw 'The answer is too large' }
            $price = ConvertTo-PantheonMarketPrice -Parsed ($script:MarketUtf8.GetString($raw) | ConvertFrom-Json)
        }
    } catch { $problem = $_.Exception.Message }
    Write-PantheonMarketLog -Settings $Settings -Url $(if ($isWeb) { $source } else { 'file' }) -Ok (-not $problem) -Bytes $bytes -Problem $(if ($none) { 'no such item' } else { $problem })
    if ($problem) { return @{ state = 'failed'; price = $null; problem = $problem } }
    if ($none) { return @{ state = 'none'; price = $null; problem = '' } }
    return @{ state = 'ok'; price = $price; problem = '' }
}

function Get-PantheonMarketPrice {
    # What the page gets for one item name:
    #   @{ ok; setting; name; price (@{ median; low; high; volume; days } or $null = nobody traded it or no such item);
    #      known (the site has the item); fetchedAt; problem; credit }
    param($Settings, [string]$Name, [long]$NowMs, [string]$Setting)
    $out = [ordered]@{ ok = $true; setting = 'on'; name = ([string]$Name).Trim(); price = $null; known = $false; fetchedAt = 0L; problem = ''; credit = 'warframe.market' }
    if ($Setting -ne 'on') { $out.setting = 'off'; return $out }
    $url = Get-PantheonMarketUrlName -Name $Name
    if (-not $url) { $out.ok = $false; $out.problem = 'Send the plain name of one item'; return $out }
    $root = Join-Path $Settings.DataRoot 'market'
    $path = Join-Path $root ($url + '.json')
    $kept = $null
    if (Test-Path -LiteralPath $path) { try { $kept = [System.IO.File]::ReadAllText($path, $script:MarketUtf8) | ConvertFrom-Json } catch { $kept = $null } }
    $fill = {
        param($k)
        $out.fetchedAt = [long]$k.fetchedAt; $out.known = [bool]$k.known
        $p = Get-PantheonMarketProp $k 'price'
        if ($p) { $out.price = [ordered]@{ median = [double]$p.median; low = [double]$p.low; high = [double]$p.high; volume = [long]$p.volume; days = [int]$p.days } }
    }
    if ($kept) {
        $age = $NowMs - [long]$kept.fetchedAt
        if ($age -ge 0 -and $age -lt $(if ($kept.known) { $script:MarketKeepMs } else { $script:MarketNoneMs })) { & $fill $kept; return $out }
    }
    $base = Get-PantheonMarketSource
    if (-not $base) { if ($kept) { & $fill $kept }; return $out }
    if ($script:MarketFailedAt -gt 0 -and ($NowMs - $script:MarketFailedAt) -lt $script:MarketPauseMs) {
        if ($kept) { & $fill $kept }
        $out.problem = 'The last try failed; trying again within ten minutes'; return $out
    }
    # A Warframe's part is listed with "blueprint" at the end and some things without: when the first name is not
    # there, the other is tried once.
    $other = $(if ($url -match '_blueprint$') { $url -replace '_blueprint$', '' } else { $url + '_blueprint' })
    $got = Get-PantheonMarketAnswer -Settings $Settings -Base $base -Url $url -NowMs $NowMs
    if ($got.state -eq 'none') { $got = Get-PantheonMarketAnswer -Settings $Settings -Base $base -Url $other -NowMs $NowMs }
    if ($got.state -eq 'failed') {
        $script:MarketFailedAt = $NowMs
        if ($kept) { & $fill $kept }
        $out.problem = [string]$got.problem; return $out
    }
    $script:MarketFailedAt = 0L
    $made = [ordered]@{ fetchedAt = $NowMs; known = ($got.state -eq 'ok'); price = $got.price }
    if (-not (Test-Path -LiteralPath $root)) { New-Item -ItemType Directory -Path $root -Force | Out-Null }
    [System.IO.File]::WriteAllText($path + '.part', ($made | ConvertTo-Json -Depth 4 -Compress), $script:MarketUtf8)
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
    Move-Item -LiteralPath ($path + '.part') -Destination $path
    & $fill ([System.IO.File]::ReadAllText($path, $script:MarketUtf8) | ConvertFrom-Json)
    return $out
}

Export-ModuleMember -Function Get-PantheonMarketPrice, Get-PantheonMarketUrlName, ConvertTo-PantheonMarketPrice
