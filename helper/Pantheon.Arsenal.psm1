# Pantheon: numbers from labelled Arsenal pictures (for the Kata check in Hephaestus). Windows PowerShell 5.1.
#
# What it reads: the label files of the trainer's snapshots, %LOCALAPPDATA%\Pantheon\trainer\snapshots\<id>.json
# (or under PANTHEON_HOME). Only the labels: never a picture, and nothing is written.
# What it gives: for each snapshot of the Arsenal or of an item's upgrade screen, the item's name and the numbers the
# game showed, grouped under the stat list's headings. A stat is a label and the value on its row; rows are told
# apart by where they sit, so a stat label's stored name does not matter. From the upgrade screen it also gives the
# fitted mods, the arcanes and the open config's name; those are found by the names the labels carry
# ("Fitted mod, slot 3", "Exilus mod", "Aura mod", "Stance mod", "Arcane 1", "Config tab A (selected)").

Set-StrictMode -Version 2.0

$script:ArsenalMax = 200          # newest snapshots looked at
$script:ArsenalMaxBytes = 2MB     # a larger label file is skipped
$script:ArsenalPanelX = 0.75      # Arsenal: the item panel starts right of this part of the window's width
$script:UpgradePanel = @(0.15, 0.34, 0.14, 0.57)   # upgrade screen: the stat list's left, right, top, bottom
$script:UpgradeScreen = 'Arsenal: Upgrade (mods)'
$script:ArsenalRowGap = 0.009     # fields whose middles are closer than this part of the height share a row
$script:ArsenalKeys = @{
    'critical chance' = 'critChance'; 'critical damage' = 'critMultiplier'; 'status' = 'statusChance'
    'fire rate' = 'fireRate'; 'attack speed' = 'fireRate'; 'multishot' = 'multishot'; 'magazine' = 'magazine'
    'reload' = 'reload'; 'total' = 'total'; 'punch through' = 'punchThrough'
}

function Get-PantheonArsenalValue {
    # A number as the Arsenal writes it ("2,100", "34%", "5.6x", "0.6s", "2.7m"), or $null when it is not a number.
    param([string]$Text)
    $t = ([string]$Text).Trim() -replace '[,\s]', ''
    if ($t -notmatch '^(-?\d{1,12}(?:\.\d{1,6})?)(%|x|s|m)?$') { return $null }
    return [double]::Parse($Matches[1], [System.Globalization.CultureInfo]::InvariantCulture)
}

function ConvertTo-PantheonArsenalReading {
    # One snapshot's label record (as stored) -> @{ id; at; screen ('arsenal' or 'upgrade'); item; slot; confirmed;
    # sections[{ heading; stats[{ key; label; value }] }]; and from the upgrade screen: config; mods[{ slot; name }]
    # (slot '1'..'8', 'exilus', 'aura' or 'stance'); arcanes[]; modsComplete (false when a hovered mod covers others) },
    # or $null when it is neither screen or shows nothing Pantheon uses.
    param($Record)
    if (-not $Record) { return $null }
    $upgrade = [string]$Record.screen -eq $script:UpgradeScreen
    if (-not $upgrade -and [string]$Record.screen -ne 'Arsenal') { return $null }
    $id = [string]$Record.id
    if ($id -notmatch '^\d{6,16}$') { return $null }
    $fields = @()
    $mods = @(); $arcanes = @(); $config = ''; $title = ''
    foreach ($f in @($Record.fields)) {
        if (-not $f) { continue }
        $kind = [string]$f.kind
        if ($kind -eq 'Not text' -or $kind -eq 'Icon or graphic') { continue }
        $says = ([string]$f.says).Trim()
        if (-not $says -or $says.Length -gt 80) { continue }
        try { $x = [double]$f.fx; $y = [double]$f.fy; $w = [double]$f.fw; $h = [double]$f.fh } catch { continue }
        if ($x -lt 0 -or $x -gt 1 -or $y -lt 0 -or $y -gt 1) { continue }
        $name = [string]$f.name
        if ($upgrade) {
            if ($name -match '^Fitted mod, slot ([1-8])$') { $mods += [pscustomobject][ordered]@{ slot = $Matches[1]; name = $says }; continue }
            if ($name -match '^(Exilus|Aura|Stance) mod$') { $mods += [pscustomobject][ordered]@{ slot = $Matches[1].ToLowerInvariant(); name = $says }; continue }
            if ($name -match '^Arcane [1-4]$') { $arcanes += $says; continue }
            if ($name -match '^Config tab [A-Z] \(selected\)$') { $config = $says; continue }
            if ($name -match '^Screen title') { $title = $says; continue }
            if ($x -lt $script:UpgradePanel[0] -or $x -gt $script:UpgradePanel[1] -or $y -lt $script:UpgradePanel[2] -or $y -gt $script:UpgradePanel[3]) { continue }
        } elseif ($x -lt $script:ArsenalPanelX) { continue }
        $fields += [pscustomobject]@{ Name = $name; Says = $says; X = $x; Cy = $y + $h / 2.0 }
    }
    $slot = ''; $item = ''; $top = 0.0
    if ($upgrade) {
        # The title reads "UPGRADES/<ITEM> [<rank>]".
        if ($title -notmatch '^UPGRADES\s*/\s*(.{1,60}?)\s*(?:\[\d{1,3}\])?$') { return $null }
        $item = ($Matches[1].Trim() -replace '^UNRANKED\s+', '')
    } else {
        $nameField = @($fields | Where-Object { $_.Name -match '^Selected Item Name' } | Sort-Object Cy) | Select-Object -First 1
        if (-not $nameField) { return $null }
        if ($nameField.Name -match '\(([^)]{1,40})\)') { $slot = $Matches[1] }
        $item = $nameField.Says; $top = $nameField.Cy + $script:ArsenalRowGap
    }
    $panelLeft = if ($upgrade) { $script:UpgradePanel[0] } else { $script:ArsenalPanelX }

    # Rows: the stat list's fields, grouped by height.
    $rows = New-Object System.Collections.ArrayList
    foreach ($f in @($fields | Where-Object { $_.Cy -gt $top } | Sort-Object Cy, X)) {
        if ($rows.Count -and [Math]::Abs($f.Cy - $rows[$rows.Count - 1].Cy) -lt $script:ArsenalRowGap) { $rows[$rows.Count - 1].Items += $f; continue }
        [void]$rows.Add([pscustomobject]@{ Cy = $f.Cy; Items = @($f) })
    }
    $sections = New-Object System.Collections.ArrayList
    $current = $null
    foreach ($row in $rows) {
        $items = @($row.Items | Sort-Object X)
        $left = $items[0]
        if ($items.Count -eq 1) {
            # A heading stands alone on its row, in capitals ("QUICK SHOT", "HEAVY ATTACK").
            if ($left.Says -cmatch '^[A-Z][A-Z0-9 ''-]{1,39}$' -and $left.X -lt $panelLeft + 0.09) {
                $current = [pscustomobject]@{ heading = $left.Says; stats = @() }; [void]$sections.Add($current)
            }
            continue
        }
        $right = @($items | Where-Object { $_.X -gt $left.X + 0.04 }) | Select-Object -Last 1
        if (-not $right) { continue }
        $value = Get-PantheonArsenalValue $right.Says
        if ($null -eq $value) { continue }
        $label = $left.Says.ToLowerInvariant()
        $heading = if ($current) { $current.heading } else { '' }
        $key = $script:ArsenalKeys[$label]
        if ($label -eq 'damage' -and $heading -eq 'HEAVY ATTACK') { $key = 'heavyDamage' }
        if (-not $key) { continue }
        if (-not $current) { $current = [pscustomobject]@{ heading = ''; stats = @() }; [void]$sections.Add($current) }
        if (@($current.stats | Where-Object { $_.key -eq $key }).Count) { continue }
        $current.stats += [pscustomobject][ordered]@{ key = $key; label = $left.Says; value = $value }
    }
    $kept = @($sections | Where-Object { @($_.stats).Count })
    if (-not $kept.Count -and -not $mods.Count) { return $null }
    $at = 0L; try { $at = [long]$Record.at } catch { }
    $reading = [ordered]@{
        id = $id; at = $at; screen = $(if ($upgrade) { 'upgrade' } else { 'arsenal' }); item = $item; slot = $slot; confirmed = ($Record.done -eq $true)
        reader = $(if ($Record.PSObject.Properties['reader'] -and [string]$Record.reader -match '^[\w.+ -]{1,40}$') { [string]$Record.reader } else { '' })
        sections = @($kept | ForEach-Object { [pscustomobject][ordered]@{ heading = $_.heading; stats = @($_.stats) } })
    }
    if ($upgrade) {
        $reading.config = $config; $reading.mods = @($mods | Sort-Object slot); $reading.arcanes = @($arcanes)
        $reading.modsComplete = ([string]$Record.layout -notmatch 'hovered')
    }
    return [pscustomobject]$reading
}

function Get-PantheonArsenalReadings {
    # The readings of the newest labelled Arsenal and upgrade-screen snapshots, newest first. A missing folder gives none.
    param($Settings)
    $dir = Join-Path (Join-Path $Settings.DataRoot 'trainer') 'snapshots'
    if (-not (Test-Path -LiteralPath $dir)) { return @() }
    $out = @()
    $files = @(Get-ChildItem -LiteralPath $dir -Filter '*.json' -File | Where-Object { $_.BaseName -match '^\d{6,16}$' } | Sort-Object Name -Descending | Select-Object -First $script:ArsenalMax)
    foreach ($file in $files) {
        if ($file.Length -gt $script:ArsenalMaxBytes) { continue }
        try { $record = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { continue }
        $reading = ConvertTo-PantheonArsenalReading -Record $record
        if ($reading) { $out += $reading }
    }
    return @($out)
}

# ---------- Hit pictures (the Simulacrum hit check) ----------
$script:HitScreen = 'Simulacrum: hits'
$script:HitMaxNumbers = 200
function ConvertTo-PantheonHitReading {
    # One snapshot's label record -> @{ id; at; layout; confirmed; reader; numbers[{ text; colour; by }] }, or $null
    # when it is not a hit picture or holds no number. A number is a field of kind 'Damage number' whose text reads as
    # one ("1,437", "1.4K", "2.3M"); its colour is in the field's name ("Damage number (yellow)"); by = who wrote
    # the text ('reader', or 'owner' when the player typed or corrected it).
    param($Record)
    if (-not $Record -or [string]$Record.screen -ne $script:HitScreen) { return $null }
    $numbers = @()
    foreach ($f in @($Record.fields)) {
        if (-not $f -or [string]$f.kind -ne 'Damage number') { continue }
        $text = ([string]$f.says).Trim() -replace '\s', ''
        if ($text -notmatch '^\d{1,3}(?:,\d{3})*$' -and $text -notmatch '^\d{1,9}$' -and $text -notmatch '^\d{1,3}(?:[.,]\d{1,2})?[KkMmBb]$') { continue }
        $colour = ''
        if ([string]$f.name -match '\((white|yellow|orange|red|cyan|purple)\)') { $colour = $Matches[1] }
        $by = 'reader'
        if ([string]$f.origin -eq 'owner' -or [string]$f.says -ne [string]$f.read) { $by = 'owner' }
        $numbers += [ordered]@{ text = $text; colour = $colour; by = $by }
        if ($numbers.Count -ge $script:HitMaxNumbers) { break }
    }
    if (-not $numbers.Count) { return $null }
    $at = 0L; [void][long]::TryParse([string]$Record.at, [ref]$at)
    $reader = ''
    if ($Record.PSObject.Properties['reader']) { $reader = [string]$Record.reader }
    return [ordered]@{ id = [string]$Record.id; at = $at; layout = [string]$Record.layout; confirmed = [bool]$Record.done; reader = $reader; numbers = @($numbers) }
}
function Get-PantheonHitReadings {
    # The numbers of the newest labelled hit pictures, newest first. Labels only: never a picture, nothing written.
    param($Settings)
    $dir = Join-Path (Join-Path $Settings.DataRoot 'trainer') 'snapshots'
    if (-not (Test-Path -LiteralPath $dir)) { return @() }
    $out = @()
    $files = @(Get-ChildItem -LiteralPath $dir -Filter '*.json' -File | Where-Object { $_.BaseName -match '^\d{6,16}$' } | Sort-Object Name -Descending | Select-Object -First $script:ArsenalMax)
    foreach ($file in $files) {
        if ($file.Length -gt $script:ArsenalMaxBytes) { continue }
        try { $record = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { continue }
        $reading = ConvertTo-PantheonHitReading -Record $record
        if ($reading) { $out += $reading }
    }
    return @($out)
}

Export-ModuleMember -Function Get-PantheonArsenalReadings, ConvertTo-PantheonArsenalReading, Get-PantheonArsenalValue, Get-PantheonHitReadings, ConvertTo-PantheonHitReading
