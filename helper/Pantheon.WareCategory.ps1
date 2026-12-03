# Which category a shop ware is filed under (plan 33 step 2, s57): the category tabs on Ebisu's shop screens and the
# symbol at the top of a ware tile's column. Windows PowerShell 5.1. Keep ASCII.
#
# The rule is the Syndicates & Vendors tool's Get-WareCategory (SyndicatesVendors.psm1, version 1.11.1), carried over
# unchanged apart from its name; its cases were worked out there with the owner (2026-11-20). It needs AlecaFrame's
# item lists ("File|type" of an item, Warframe and weapon names), so the shop-table builder applies it and writes the
# answer on each ware as "cat"; the page only reads that.

function Get-PantheonWareCategory {
    <#
      Which tab a ware goes under on shop screens and search results. Uses the item id's path,
      AlecaFrame's "File|type" for it ($Kind; for a blueprint also the product's $ProductKind and
      $ProductId), the name, and $Hint (the wiki picture's file name, e.g. "RyokuGeminiSkin.png").
      $Frames / $Weapons are lowercase Warframe and weapon names (they decide whose skin it is).
      Returns: resources, consumables, mods, arcanes, frames, weapons, companions, weaponcos, framecos, othercos,
      sigils, scenes, keys, decor or misc. ("frames" = Warframes plus Archwings, Necramechs and K-Drives;
      "companions" = Sentinels, MOAs, Kubrows, Kavats and the rest, with their parts; "weapons" = every weapon, amp, kitgun and zaw, and their parts; relics are consumables.)
    #>
    param([string]$Name, [string]$Id, [string]$Kind, [string]$ProductKind, [string]$ProductId, [string]$Hint, $Frames, $Weapons)
    $hintWords = ([regex]::Replace(($Hint -replace '\.(png|jpe?g|gif|webp)$', ''), '(?<=[a-z0-9])(?=[A-Z])', ' ')).ToLowerInvariant()
    $n = $Name.ToLowerInvariant()
    $t = "$n | $hintWords"                       # name plus picture-name words, for keywords
    $p = "$Id | $ProductId".ToLowerInvariant()
    $k = $Kind
    $file = ($k -split '\|')[0]; $type = if ($k -match '\|') { ($k -split '\|', 2)[1] } else { '' }
    $pfile = ($ProductKind -split '\|')[0]; $ptype = if ($ProductKind -match '\|') { ($ProductKind -split '\|', 2)[1] } else { '' }
    $hasWord = { param($set) foreach ($w in ($n -split '[^a-z0-9-]+')) { if ($w -and $set -and $set.Contains($w)) { return $true } }; $false }

    # The Mandachord (Octavia's instrument) is Warframe gear, whatever else its name or picture suggests (owner 2026-11-20)
    if ($n -match '\bmandachord\b') { return 'frames' }
    # Mission keys: abyssal and other beacons, key items
    # (also the arcade games Happy Zephyr and Wyrmius, Grendel's Locators, and Simulacrum keys and arenas; owner 2026-11-20)
    if (($p -match '/types/keys/' -and $n -notmatch '\bmandachord\b') -or $type -eq 'Key' -or $n -match '\bbeacons?\b|\blocator\b|\bsimulacrum\b|\bvoid-signal\b|\boubliette\b' -or
        $p -match '/items/arcade/|/dangerroom' -or
        ($n -match '\bkeys?\b' -and $n -notmatch 'sugatra|keychain|keyboard|\bscene\b')) { return 'keys' }   # ("Vista Suite Key"; not the Atomicycle Key Sugatra or Color Key Scene)
    # Scenes (Captura)
    if ($type -eq 'Captura' -or $p -match 'photobooth' -or $n -match '\bscene\b') { return 'scenes' }
    # Sigils, glyphs, emblems (and Honoria, which also sit on your profile)
    # ("Gauss In Action" and the other "In Action" pictures are glyphs: /AvatarImages/ ids)
    if ($file -in 'Sigils', 'Glyphs', 'Honoria' -or $type -eq 'Glyph' -or $p -match '/skins/clan/|/sigils/|/avatarimages/' -or
        $n -match '\b(sigil|glyph|emblem|honoria|badge)\b|\bin action$' -or $hintWords -match '^honoria$') { return 'sigils' }   # (Honoria titles: their picture is Honoria.png)
    # Decorations: orbiter/dojo/dormizone decorations, Noggles, trophies, displays, Ayatan sculptures
    if ($type -in 'Ship Decoration', 'Ayatan Sculpture' -or $p -match '/shipdecos/|trophyblueprints|/fusiontreasures/' -or
        $n -match '\b(noggle|statue|trophy|display|poster|decorations?|floof|bobblehead|figurine|plush|scarecrow|lantern|banner|rug|ayatan|stencil)\b' -or
        # Dormizone / orbiter plants and containers (the wiki lists them without an item id)
        $n -match '\b(planters?|plants?|ferns?|flowers?|flowerpot|bush|bushcluster|ivy|grasstuft|shrub|hedge|ficustree|ghostbush|storage box|storage container|container|lid)\b|\bvallis mushrooms\b' -or
        # Dormizone furniture and the like
        $n -match '^zariman \w|\b(bench|locker|cabinet|receptacle|effigy|senate seat|musical equipment)\b') { return 'decor' }
    # Arcanes (and arcane collections), then mods
    if (($file -eq 'Arcanes' -or $p -match '/cosmeticenhancers/' -or $n -match '\barcanes?\b|^zid-an ') -and $n -notmatch 'adapter|dissolution') { return 'arcanes' }
    if (($file -eq 'Mods' -or $p -match '/upgrades/mods/|augmentcard' -or $n -match '\bmods?\b') -and $n -notmatch 'adapter') { return 'mods' }
    # Relics and relic packs are consumables (owner, 2026-11-20)
    if ($file -eq 'Relics' -or $p -match '/projections/|relicpack' -or $n -match '\brelics?\b') { return 'consumables' }
    # Consumables: Forma, Catalysts, Reactors, adapters, ciphers, boosters, specters, Archon Shards, gear items
    # (also gear-tool upgrades: the Simaris scanner and Sunpoint drill "Widgets")
    if ($n -match '\bforma\b|orokin (catalyst|reactor)|\bcatalyst\b|\breactor\b|exilus|adapter|\bcipher\b|booster|specter|restore|fireworks|archon shard|\bwidget\b|\bvoid surplus\b|\btransmuter\b' -or
        $p -match '/miscitems/(libraryscanner|solarisminingtool)\w*upgrade' -or
        $file -eq 'Gear' -or $type -in 'Equipment Adapter', 'Focus Lens', 'Specter', 'Fish Bait' -or $p -match '/restoratives/|/boosters/') { return 'consumables' }
    # Resources (materials, refining blueprints, fish, gems, cores), before cosmetics so "Necramech Weapon Receiver" stays a resource
    if ($file -in 'Resources', 'Fish' -or $type -in 'Resource', 'Gem', 'Plant', 'Fish', 'Fish Part', 'Conservation Tag', 'Medallion' -or
        $n -match '\(x\s*\d+\)\s*blueprint|\bx\s*\d+\s*blueprint|sentient core|core conversion') { return 'resources' }
    # Companions: Sentinels, MOAs, Kubrows, Kavats, Hounds, Predasites, Vulpaphylas and their parts and
    # blueprints (owner 2026-11-20). Not their weapons, skins, mods (Bonds, precepts) or restoratives.
    if (($file -in 'Sentinels', 'Pets' -or $pfile -in 'Sentinels', 'Pets' -or
         $p -match '/types/friendly/pets/|/types/sentinels/|/recipes/moapetparts/|/recipes/.*(sentinel|kubrow|catbrow|kavat|zanuka|hound|predasite|vulpaphyla)|/powersuits/sentinel' -or
         $n -match '\b(sentinel|moa|kubrow|kavat|hound|predasite|vulpaphyla)\b.*blueprint') -and
        $p -notmatch '/weapons/|/recipes/weapons/|/skins/|/upgrades/|sentinelprecepts|/restoratives/' -and $file -notin 'Skins', 'Mods', 'SentinelWeapons') { return 'companions' }
    # Warframe and weapon part blueprints, before cosmetics: a Neuroptics picture looks like a helmet
    # ("Styanax Neuroptics Blueprint" is a Warframe part, not a Warframe cosmetic)
    if ($n -match '\b(neuroptics|chassis|systems|carapace|cerebrum)\b.*\bblueprint\b' -or $p -match '/recipes/warframerecipes/') { return 'frames' }
    if ($n -match '\b(blade|handle|barrel|receiver|stock|grip|string|limb|hilt|link|ornament|pouch|disc|gaze|loader|chamber|brace|prism|scaffold)\b.*\bblueprint\b' -or $p -match '/recipes/weapons/(?!.*skin)') { return 'weapons' }
    # An item that is itself a weapon (Sirocco and Rumblejack are Drifter weapons, not Drifter cosmetics)
    if ($Id -match '^/Lotus/Weapons/' -and $Id -notmatch '/Skins?/' -and $file -ne 'Skins') { return 'weapons' }
    # Cosmetics: other (operator, drifter, companions, vehicles, ship, music, emotes, colours)
    if ($p -match '/skins/(sentinels|operator|drifter|hoverboard|kubrow|catbrow|kavat|archwing|ship|liset|railjack|crewship|necramech|mech|pets|moa|zanuka|vulpaphyla|predasite|horse|motorcycle)' -or
        $p -match '/operatorarmour/|/upgrades/skins/operator/|/drifter|/songitems/' -or $type -in 'Emotes', 'Color Palette', 'Fur Color', 'Fur Pattern', 'Themes', 'Theme Background', 'Theme Sound', 'Note Packs' -or
        $type -eq 'Orbiter' -or $p -match '/types/items/ships/' -or
        $n -match '\b(operator|drifter|sentinel|archwing|k-drive|liset|landing craft|railjack|kubrow|kavat|moa|necramech|amp|shawzin|emote|color (palette|pack)|login music|apparel|ventikid|gene-masking|prime theme)\b') { return 'othercos' }
    $isCos = ($file -eq 'Skins' -or $pfile -eq 'Skins' -or $p -match '/upgrades/skins/|/recipes/helmets/|/weapons/skins/|/recipes/.*skin|/warframeskins/' -or
              $t -match '\b(skin|helmet|syandana|ephemera|armor|armour|plates?|spurs|regalia|signa|sugatra|animation set|attachments?|chest guard|pauldrons?|cuirass|greaves)\b')
    if ($isCos) {
        # armour pieces, helmets, syandanas and ephemeras are Warframe cosmetics even when a weapon shares the name ("Elixis Latron Shoulder Plate")
        if ($p -match '/skins/armor/|/skins/scarves/|/skins/effects/|/recipes/helmets/|/warframeskins/' -or
            $n -match '\b(armor|armour|plates?|chest|spurs|pauldrons?|syandana|ephemera|helmet|regalia|signa|cuirass|greaves)\b') { return 'framecos' }
        if ($p -match '/skins/weapons/|/weapons/skins/|/skins/pvp/|sugatra' -or $n -match '\bsugatra\b' -or (& $hasWord $Weapons)) { return 'weaponcos' }
        return 'framecos'
    }
    # Weapons (and amps, kitguns, zaws), and their parts and blueprints
    $weaponFiles = 'Primary', 'Secondary', 'Melee', 'Arch-Gun', 'Arch-Melee', 'SentinelWeapons'
    if ($file -in $weaponFiles -or $pfile -in $weaponFiles -or $type -in 'Exalted Weapon', 'Kitgun Component', 'Amp', 'Zaw Component' -or $ptype -in 'Zaw Component', 'Kitgun Component' -or
        $p -match '/weapons/|/recipes/weapons/|/weaponparts/|/operatoramplifiers/|/modularmelee|/modularsecondary|/modularprimary|/sentinelweapons/' -or
        $n -match '\b(blade|handle|barrel|receiver|stock|grip|string|limb|hilt|head|link|ornament|pouch|disc|gaze|loader|chamber|brace|prism|scaffold)\b.*blueprint') { return 'weapons' }
    # Warframes, Archwings, Necramechs and K-Drives, and their parts and blueprints (companions are their own category)
    $frameFiles = 'Warframes', 'Archwing'
    if ($file -in $frameFiles -or $pfile -in $frameFiles -or $type -in 'K-Drive Component' -or $ptype -in 'K-Drive Component' -or
        $p -match '/powersuits/|/recipes/warframerecipes/|/hoverboard/|/modular|/landingcraftrecipes/' -or $n -match '\bprime bundle\b|\bwarframe\b' -or
        $n -match '\b(chassis|neuroptics|systems|carapace|cerebrum|engine|harness|wings|avionics|fuselage|motor|casing|pod)\b.*blueprint' -or
        ($file -eq 'Components' -and $n -match 'blueprint')) { return 'frames' }
    # "<Warframe> Blueprint" without an item id ("Titania Blueprint")
    if ($n -match '^(.+?)\s+blueprint$' -and $Frames -and $Frames.Contains($Matches[1].Trim())) { return 'frames' }
    if ($n -match '^(.+?)\s+blueprint$' -and $Weapons -and $Weapons.Contains($Matches[1].Trim())) { return 'weapons' }
    # Augments the wiki lists as "Name (Warframe)" without an item id
    if ($n -match '\(([a-z0-9 -]+)\)\s*$' -and $Frames -and $Frames.Contains($Matches[1].Trim())) { return 'mods' }
    # Resources by name: Kuva, Endo, currencies, refined materials
    if ($p -match '/miscitems/|/resources/|/gems/|/mushroomjournal/|/fish/' -or
        $n -match '\b(kuva|endo|credits|ducats|aya|essence|alloy|azurite|crimzian|devar|bapholite|xenorhast|vosfor|toroid|pearl|nitain)\b') { return 'resources' }
    'misc'
}
