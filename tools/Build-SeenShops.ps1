# Builds app\data\shops-seen.json: shops read from the game's own vendor screens before the wiki lists them (the Tau
# vendors, read on 2026-12-09), with game ids looked up by name in DE's Public Export (-Export: a folder of Export*.json).
# The prices, ranks and vendors below are as the game showed them; the page adds these shops only where its shop table
# has none by the same tag, name or wiki title (PantheonShops.addSeen), so a table built from the wiki takes over.
param([string]$Export, [string]$Out)
$ErrorActionPreference = 'Stop'
$names = @{}; $recipeOf = @{}
foreach ($f in Get-ChildItem $Export -Filter 'Export*.json') {
    $t = [IO.File]::ReadAllText($f.FullName)
    foreach ($m in [regex]::Matches($t, '"uniqueName"\s*:\s*"([^"]+)"\s*,\s*"name"\s*:\s*"([^"]+)"')) {
        $k = $m.Groups[2].Value.ToUpperInvariant(); $id = $m.Groups[1].Value
        if (-not $names.ContainsKey($k)) { $names[$k] = New-Object System.Collections.ArrayList }
        [void]$names[$k].Add($id)
    }
    foreach ($m in [regex]::Matches($t, '"name"\s*:\s*"([^"]+)"\s*,\s*"uniqueName"\s*:\s*"([^"]+)"')) {
        $k = $m.Groups[1].Value.ToUpperInvariant(); $id = $m.Groups[2].Value
        if (-not $names.ContainsKey($k)) { $names[$k] = New-Object System.Collections.ArrayList }
        [void]$names[$k].Add($id)
    }
    if ($f.Name -eq 'ExportRecipes.json') {
        foreach ($m in [regex]::Matches($t, '"uniqueName"\s*:\s*"([^"]+)"\s*,\s*"resultType"\s*:\s*"([^"]+)"')) { $recipeOf[$m.Groups[2].Value] = $m.Groups[1].Value }
    }
}
function Find-Id([string]$Name) {
    $k = $Name.ToUpperInvariant()
    if (-not $names.ContainsKey($k)) { return $null }
    $ids = @($names[$k])
    $bronze = @($ids | Where-Object { $_ -match 'VoidProjection.*Bronze$' })
    if ($bronze.Count) { return $bronze[0] }
    return $ids[0]
}
$missing = New-Object System.Collections.ArrayList
function W([string]$Name, $Cost, [string]$Cur, $Rank, [string]$Vendor, [string]$Cat, [string]$Lookup, [hashtable]$More) {
    $w = [ordered]@{ name = $Name; cost = $Cost; currency = $Cur }
    if ($null -ne $Rank) { $w.rank = $Rank; $w.rankTitle = $script:titles[[int]$Rank] }
    if ($Vendor) { $w.vendor = $Vendor }
    $look = $(if ($Lookup) { $Lookup } else { $Name })
    if ($look -match '^(.*) Blueprint$') {
        $base = Find-Id $Matches[1]; $bk = $Matches[1].ToUpperInvariant()
        if ($names.ContainsKey($bk)) { $withRecipe = @($names[$bk] | Where-Object { $recipeOf.ContainsKey($_) }); if ($withRecipe.Count) { $base = $withRecipe[0] } }
        if ($base -and $recipeOf.ContainsKey($base)) { $w.blueprint = $true; $w.types = @($recipeOf[$base]); $w.product = $base }
        else { $id = Find-Id $look; if ($id) { $w.types = @($id) } else { [void]$missing.Add("$Name") } }
    } else {
        $id = Find-Id $look
        if ($id) { $w.types = @($id) } else { [void]$missing.Add("$Name") }
    }
    $w.cat = $Cat
    if ($More) { foreach ($k in $More.Keys) { $w[$k] = $More[$k] } }
    return $w
}

# ---- Fornax Alliance (Fornax: Lastbloom Lounge, Manifold 90-BF, Elder Rustgarden) ----
# Ranks: the Fornax sigils in DE's export (TauFornaxRankOne Curiosity ... RankFive Blockbuster).
$script:titles = @{ 0 = 'Neutral'; 1 = 'Curiosity'; 2 = 'Feature'; 3 = 'Headliner'; 4 = 'Celebrity'; 5 = 'Blockbuster' }
$fx = New-Object System.Collections.ArrayList
$T = 'Takkatamma'
foreach ($p in 'Chassis', 'Neuroptics', 'Systems') { [void]$fx.Add((W "Brysko $p Blueprint" 20000 'standing' 2 $T 'frames')) }
[void]$fx.Add((W 'Brysko Blueprint' 50000 'standing' 4 $T 'frames'))
[void]$fx.Add((W "The Last 'Frame Of Fornax Honoria" 50000 'standing' 5 $T 'sigils'))
[void]$fx.Add((W "Larynde's Front Row Honoria" 50000 'standing' 5 $T 'sigils'))
$V = 'Vyathan'
[void]$fx.Add((W 'Dabormu Blueprint' 15000 'standing' 2 $V 'weapons'))
[void]$fx.Add((W 'Dabormu Blade Blueprint' 5000 'standing' 2 $V 'weapons'))
[void]$fx.Add((W 'Dabormu Handle Blueprint' 5000 'standing' 2 $V 'weapons'))
[void]$fx.Add((W 'Rain & Shine Blueprint' 15000 'standing' 3 $V 'weapons'))
[void]$fx.Add((W 'Rain & Shine Left Gauntlet Blueprint' 5000 'standing' 3 $V 'weapons'))
[void]$fx.Add((W 'Rain & Shine Right Gauntlet Blueprint' 15000 'standing' 3 $V 'weapons'))
[void]$fx.Add((W 'Vondar Blueprint' 15000 'standing' 4 $V 'weapons'))
foreach ($p in 'Barrel', 'Receiver', 'Stock') { [void]$fx.Add((W "Vondar $p Blueprint" 5000 'standing' 4 $V 'weapons')) }
[void]$fx.Add((W 'Clocked-In Honoria' 50000 'standing' 5 $V 'sigils' 'Clocked In Honoria'))
# Garvon: Portau cards for Chips and a resource, one each per customer; the stock refreshes (a timer of about 4 h was seen).
$G = 'Garvon'
$cards = @(@('Ace', 475, 'Distilled Lashali'), @('King', 136, 'Lastbloom Signet'), @('Queen', 147, 'Distilled Lashali'), @('Jack', 36, 'Lastbloom Signet'), @('Joker', 70, 'Sentient Vitalizer'))
foreach ($c in $cards) { [void]$fx.Add((W "Fornax Alliance $($c[0]) Card" 5000 'Chips' $null $G 'resources' $null @{ extra = "+ $($c[1]) $($c[2])" })) }
# Helamek: Chips (arcanes for standing).
$H = 'Helamek'
[void]$fx.Add((W 'Plat Flip Emote' 1000000 'Chips' $null $H 'othercos'))
foreach ($s in 'Curiosity', 'Feature', 'Headliner', 'Celebrity', 'Blockbuster') { [void]$fx.Add((W "$s Sigil" 5000 'Chips' $null $H 'sigils')) }
foreach ($a in 'Secondary Dauntless', 'Shotgun Chipflip', 'Melee Scourge', 'Arcane Transposition') { [void]$fx.Add((W $a 5000 'standing' $null $H 'arcanes')) }
foreach ($s in 'Fornax Incubation Vault', 'Fornax Trophy Vault', 'Fornax Filtration Vault', 'Lastbloom Lounge', 'Manifold 90-Bf', 'Elder Rustgarden') { [void]$fx.Add((W "$s Scene" 100000 'Chips' $null $H 'scenes')) }
$deco = @(
    @('Bloom Consignment Crate', 40000), @('Small Fornax Strongbox', 40000), @('Large Fornax Strongbox', 80000), @('Closed Flora Planter', 40000), @('Empty Flora Planter', 40000),
    @('Open Flora Planter', 40000), @("Hunra's Safe", 80000), @('Fornax Bit', 2000), @('Handful Of Bits', 8000), @('Small Pile Of Bits', 16000), @('Large Pile Of Bits', 32000),
    @('Stack Of Bits', 64000), @('Lastbloom Chip', 2000), @('Handful Of Chips', 8000), @('Small Pile Of Chips', 16000), @('Large Pile Of Chips', 32000), @('Stack Of Chips', 64000),
    @('Stolen Lastbloom Chip', 2000), @('Handful Of Stolen Chips', 8000), @('Small Pile Of Stolen Chips', 16000), @('Large Pile Of Stolen Chips', 32000), @('Stack Of Stolen Chips', 64000),
    @('Fornax Security Bypass', 15000), @("Albrecht's Workstool", 40000), @("Albrecht's Workbench", 60000), @('Lastbloom Bartop', 80000), @('Lastbloom Lounger', 40000),
    @('Lastbloom Frondulyte', 40000), @('Lastbloom Dendric Topiaroid', 40000), @('Lastbloom Dendric Tower', 40000), @('Lastbloom Sprathic Bud', 40000), @('Lastbloom Sprathic Shrub', 40000),
    @('Lastbloom Nikean Sprout', 40000), @('Lastbloom Nikean Sapling', 40000), @('Lastbloom Nikean Foliax', 40000))
foreach ($d in $deco) { $alt = $(if ($names.ContainsKey(($d[0] + ' Decoration').ToUpperInvariant())) { $null } else { $d[0] }); [void]$fx.Add((W "$($d[0]) Decoration" $d[1] 'Chips' $null $H 'decor' $alt)) }
foreach ($suit in 'Blooms', 'Cores', 'Moons', 'Suns') { foreach ($face in 'Ace', 'Jack', 'King', 'Queen') { $cost = $(if ($face -eq 'Queen' -and $suit -eq 'Suns') { 4000 } else { 2000 }); [void]$fx.Add((W "$face Of $suit Decoration" $cost 'Chips' $null $H 'decor')) } }
[void]$fx.Add((W 'Joker Decoration' 2000 'Chips' $null $H 'decor'))
foreach ($n in 'Lastbloom', 'Manifold', 'Rustgarden') { [void]$fx.Add((W "The Fornax Informer $n Newsstand" 150000 'Chips' $null $H 'decor')) }
[void]$fx.Add((W 'The Fornax Informer Newspaper Stack' 20000 'Chips' $null $H 'decor'))
[void]$fx.Add((W 'Amn-Orlin Honoria' 100000 'Chips' $null $H 'sigils'))
$fornaxTitles = $script:titles.Clone()

# ---- Cleaving Glaive (Perita: World-Seeder Oasis; the game's HighMoonSyndicate) ----
# Rank order as the game's Syndicates screen shows it (Profile > Syndicates > Tau, checked 2026-12-09).
$script:titles = @{ 0 = 'Neutral'; 1 = 'Ancient Foe'; 2 = 'Distrusted'; 3 = 'Tolerated'; 4 = 'Sump-Killer'; 5 = 'Glaive-Friend' }
$R = @{ 'Ancient Foe' = 1; 'Distrusted' = 2; 'Tolerated' = 3; 'Sump-Killer' = 4; 'Glaive-Friend' = 5 }
$cg = New-Object System.Collections.ArrayList
$N = 'Chief Neressh'
$ner = @(
    @('Sump Kaithe Skin', 50000, 'Sump-Killer', 'othercos'), @('Dazannah Chamfron', 25000, 'Sump-Killer', 'othercos'), @('Dazannah Saddle', 10000, 'Distrusted', 'othercos'),
    @('Sump Signa Blueprint', 50000, 'Sump-Killer', 'framecos'), @('Kigah Signa Blueprint', 75000, 'Glaive-Friend', 'framecos'),
    @('Cleaving Glaive Two Tails Syandana', 15000, 'Tolerated', 'framecos'), @('Cleaving Glaive Square Syandana', 15000, 'Distrusted', 'framecos'),
    @('Catulast Operator Sylket', 7500, 'Ancient Foe', 'othercos'),
    @('Dazannah Hammer Skin', 25000, 'Sump-Killer', 'weaponcos'), @('Dazannah Bow Skin', 10000, 'Tolerated', 'weaponcos'), @('Dazannah Archgun Skin', 15000, 'Glaive-Friend', 'weaponcos'),
    @('Dazannah Lever Rifle Skin', 10000, 'Ancient Foe', 'weaponcos'), @('Dazannah Nikana Skin', 7500, 'Ancient Foe', 'weaponcos'), @('Dazannah Staff Skin', 7500, 'Ancient Foe', 'weaponcos'),
    @('Dazannah Glaive Skin', 15000, 'Glaive-Friend', 'weaponcos'), @('Dazannah Kunai Skin', 7500, 'Distrusted', 'weaponcos'),
    @('Wartorn Perita Scene', 50000, 'Tolerated', 'scenes'), @('Keepers Of The Old Ways Scene', 50000, 'Tolerated', 'scenes'), @('Thumper Graveyard Scene', 50000, 'Sump-Killer', 'scenes'), @('Oasis Of Hope Scene', 50000, 'Sump-Killer', 'scenes'),
    @('Skaut Prime Skin Blueprint', 100000, 'Glaive-Friend', 'othercos'), @('Verdant Ephemera', 75000, 'Glaive-Friend', 'framecos'), @('Adis Floof Bloom', 15000, 'Tolerated', 'decor'),
    @('Excalibur Mural', 7500, 'Tolerated', 'decor'), @('Uriel Mural', 7500, 'Distrusted', 'decor'),
    @('Sump Kigah Stencil', 5000, 'Ancient Foe', 'decor'), @('Cleaving Glaive Scrawl Stencil', 5000, 'Ancient Foe', 'decor'), @('Sump War Scrawl Stencil', 5000, 'Distrusted', 'decor'),
    @('Cleaving Glaive The Old Ways Stencil', 5000, 'Distrusted', 'decor'), @('Sump Raid Stencil', 5000, 'Tolerated', 'decor'), @('Cleaving Glaive Blazon Stencil', 5000, 'Tolerated', 'decor'),
    @('Sump Pauldrons', 15000, 'Sump-Killer', 'framecos'))
foreach ($x in $ner) { [void]$cg.Add((W $x[0] $x[1] 'standing' $R[$x[2]] $N $x[3])) }
$C = 'Catulast'
$relics = @(@('Axi F6', 'Sump-Killer'), @('Lith O8', 'Tolerated'), @('Lith M11', 'Ancient Foe'), @('Meso C16', 'Ancient Foe'), @('Meso E9', 'Ancient Foe'), @('Neo R7', 'Ancient Foe'),
    @('Neo L9', 'Tolerated'), @('Axi S22', 'Tolerated'), @('Axi N26', 'Distrusted'), @('Lith M12', 'Distrusted'), @('Lith N27', 'Tolerated'), @('Meso S23', 'Sump-Killer'),
    @('Meso V19', 'Ancient Foe'), @('Neo D11', 'Sump-Killer'), @('Neo A26', 'Tolerated'), @('Axi A27', 'Ancient Foe'), @('Axi B13', 'Tolerated'), @('Lith V20', 'Ancient Foe'),
    @('Meso S24', 'Distrusted'), @('Lith G16', 'Distrusted'), @('Meso B14', 'Distrusted'), @('Neo R8', 'Distrusted'))
foreach ($x in $relics) { [void]$cg.Add((W "$($x[0]) Relic" 7500 'standing' $R[$x[1]] $C 'consumables')) }
[void]$cg.Add((W 'Arcane Glacier' 7500 'standing' 5 $C 'arcanes'))
[void]$cg.Add((W 'Arcane Excision' 7500 'standing' 5 $C 'arcanes'))
[void]$cg.Add((W 'Primary Darkshot' 5500 'standing' 4 $C 'arcanes'))
[void]$cg.Add((W 'Arcane Rapport' 5500 'standing' 4 $C 'arcanes'))
[void]$cg.Add((W 'Entomologist Honoria' 5000 'standing' 5 $C 'sigils' "Perita's Entomologist Honoria"))
foreach ($a in @(@(15, 225), @(10, 150), @(5, 75))) { [void]$cg.Add((W "$($a[0]) Aya" $a[1] 'Distilled Lashali' $null "$C (Trade for Aya)" 'resources' 'Aya')) }

$table = [ordered]@{
    _source = "Read from the game's own vendor screens on 2026-12-09 (build 2026.12.08.23.26), before the WARFRAME Wiki listed these vendors; game ids from DE's Public Export of that build. Shops in the wiki's table with the same tag replace these."
    _keys   = "Same shape as data\wiki\shops.json (shops[tag]); shops only. A shop's note says what was not seen."
    readAt  = 1796774400000
    limits  = [ordered]@{
        TauFornaxSyndicate = @([ordered]@{ vendor = '^Garvon'; match = 'Card$'; limit = 1; per = 'restock'; every = 'about every 4 hours, as his timer showed on 9 December 2026' })
        HighMoonSyndicate  = @([ordered]@{ vendor = 'Trade for Aya'; match = 'Aya$'; limit = 1; per = 'week' })
    }
    shops   = [ordered]@{
        TauFornaxSyndicate = [ordered]@{
            name = 'Fornax Alliance'; wikiTitle = 'Fornax Alliance'; seen = $true
            ranks = @(5, 4, 3, 2, 1, 0 | ForEach-Object { [ordered]@{ rank = $_; title = $fornaxTitles[$_] } })
            vendors = @(@{ name = 'Takkatamma' }, @{ name = 'Vyathan' }, @{ name = 'Garvon' }, @{ name = 'Helamek' })
            note = "Fornax, in the Tau system: Takkatamma (Lastbloom Lounge), Vyathan (Manifold 90-BF) and Helamek (Elder Rustgarden) sell for Fornax Alliance standing or Chips; Garvon (Lastbloom Lounge) trades Portau cards, one of each per customer until his wares refresh. Prices as the game showed them on 9 December 2026."
            wares = @($fx)
        }
        HighMoonSyndicate  = [ordered]@{
            name = 'Cleaving Glaive'; wikiTitle = 'Cleaving Glaive'; seen = $true
            ranks = @(5, 4, 3, 2, 1, 0 | ForEach-Object { [ordered]@{ rank = $_; title = $script:titles[$_] } })
            vendors = @(@{ name = 'Chief Neressh' }, @{ name = 'Catulast' })
            note = "Perita's World-Seeder Oasis, in the Tau system. Catulast's Aya are traded for Distilled Lashali, one of each per customer a week."
            wares = @($cg)
        }
    }
}
$json = $table | ConvertTo-Json -Depth 8 -Compress
[IO.File]::WriteAllText($Out, $json, (New-Object Text.UTF8Encoding($false)))
"wares: Fornax $($fx.Count), Cleaving Glaive $($cg.Count)"
"not found in the export ($($missing.Count)): " + ($missing -join '; ')
