# Plan 26, step 1: the Cephalon trial (developer only). Asks a local AI model a fixed list of questions with known
# answers, giving it four read-only tools over Pantheon's own data, and scores the answers.
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\cephalon\Test-CephalonTrial.ps1 -GameData <folder
#            with DE's Export*.json> [-Models qwen2.5:3b,...] [-Out <result.json>]
#            [-Runs 3] (every question that many times) [-Short] (the short list, for a run beside the game) [-Label <text>]
#
# It talks only to the local AI program on this PC (Ollama, 127.0.0.1:11434) and uses only models that are already
# there: it never downloads one. The account and the world state it answers about are made up
# (tools\cephalon\trial-account.json, trial-world.json): never a player's own. The general questions are answered
# from DE's public game data and Pantheon's shop table, and their expected answers are worked out from that same data
# here, not typed in. Nothing leaves the PC.

param([Parameter(Mandatory)][string]$GameData, [string[]]$Models, [string]$Out, [string]$Server = 'http://127.0.0.1:11434', [int]$MaxRounds = 5, [int]$Runs = 1, [switch]$Short, [string]$Label = '', [int]$TimeoutSec = 600)
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json.MaxJsonLength = [int]::MaxValue
function Read-Json([string]$path) { $json.DeserializeObject([System.IO.File]::ReadAllText($path, $utf8).TrimStart([char]0xFEFF)) }
function Send-Json([string]$path, $body, [string]$method = 'POST') {
    $request = [System.Net.HttpWebRequest]::Create("$Server$path")
    $request.Method = $method; $request.Timeout = $TimeoutSec * 1000; $request.ReadWriteTimeout = $TimeoutSec * 1000; $request.Proxy = $null
    if ($method -ne 'GET') {
        $bytes = $utf8.GetBytes($json.Serialize($body)); $request.ContentType = 'application/json'
        $stream = $request.GetRequestStream(); $stream.Write($bytes, 0, $bytes.Length); $stream.Close()
    }
    $answer = $request.GetResponse()
    try { $reader = New-Object System.IO.StreamReader($answer.GetResponseStream(), $utf8); return $json.DeserializeObject($reader.ReadToEnd()) } finally { $answer.Close() }
}

# ---- the data the tools read ----
$account = Read-Json (Join-Path $PSScriptRoot 'trial-account.json')
$world = Read-Json (Join-Path $PSScriptRoot 'trial-world.json')
$shops = Read-Json (Join-Path $repoRoot 'app\data\wiki\shops.json')
$items = New-Object System.Collections.ArrayList
foreach ($pair in @(@('ExportWeapons', 'weapon'), @('ExportWarframes', 'Warframe'), @('ExportUpgrades', 'mod'), @('ExportResources', 'resource'))) {
    $doc = Read-Json (Join-Path $GameData ($pair[0] + '.json'))
    foreach ($e in $doc[$pair[0]]) { if ($e.ContainsKey('name') -and $e['name'] -and $e['uniqueName'] -notmatch '/Beginner/|/PvPMods/|Randomized') { [void]$items.Add(@{ name = ([string]$e['name'] -replace '<[^>]+>\s*', ''); kind = $pair[1]; entry = $e }) } }
}
function Find-Item([string]$name) {
    $hit = @($items | Where-Object { $_.name -ieq $name })
    if (-not $hit.Count) { $hit = @($items | Where-Object { $_.name -ilike "*$name*" } | Sort-Object { $_.name.Length }) }
    if ($hit.Count) { return $hit[0] }
    return $null
}
function Get-ItemFacts([string]$name) {
    $it = Find-Item $name
    if (-not $it) { return @{ found = $false; note = "Pantheon's game data has no item named '$name'. Try search_items." } }
    $e = $it.entry; $facts = [ordered]@{ found = $true; name = $it.name; kind = $it.kind; source = "DE's game data" }
    if ($it.kind -eq 'weapon') {
        foreach ($k in 'masteryReq', 'totalDamage', 'fireRate', 'magazineSize', 'reloadTime', 'trigger') { if ($e.ContainsKey($k)) { $facts[$k] = $e[$k] } }
        if ($e.ContainsKey('criticalChance')) { $facts['criticalChancePercent'] = [Math]::Round(100 * [double]$e['criticalChance'], 1); $facts['criticalMultiplier'] = $e['criticalMultiplier'] }
        if ($e.ContainsKey('procChance')) { $facts['statusChancePercent'] = [Math]::Round(100 * [double]$e['procChance'], 1) }
        $facts['slot'] = $e['productCategory']
    } elseif ($it.kind -eq 'Warframe') {
        foreach ($k in 'health', 'shield', 'armor', 'power', 'sprintSpeed', 'masteryReq') { if ($e.ContainsKey($k)) { $facts[$k + 'AtRank0'] = $e[$k] } }
        if ($e.ContainsKey('abilities')) { $facts['abilities'] = @($e['abilities'] | ForEach-Object { $_['abilityName'] }) }
    } elseif ($it.kind -eq 'mod') {
        foreach ($k in 'polarity', 'rarity', 'type', 'compatName', 'baseDrain', 'fusionLimit') { if ($e.ContainsKey($k)) { $facts[$k] = $e[$k] } }
        if ($e.ContainsKey('levelStats')) { $facts['effectAtMaxRank'] = @(@($e['levelStats'])[-1]['stats']) -join '; ' }
    } elseif ($e.ContainsKey('description')) { $facts['description'] = $e['description'] }
    $sold = New-Object System.Collections.ArrayList
    foreach ($tag in $shops['shops'].Keys) { foreach ($w in $shops['shops'][$tag]['wares']) { if ([string]$w['name'] -ieq $it.name -or [string]$w['name'] -ieq ($it.name + ' Blueprint')) { [void]$sold.Add(@{ shop = $shops['shops'][$tag]['name']; ware = $w['name']; cost = $w['cost']; currency = $w['currency']; rankNeeded = $w['rank'] }) } } }
    $facts['soldAt'] = $(if ($sold.Count) { $sold.GetRange(0, [Math]::Min(6, $sold.Count)).ToArray() } else { 'No shop in Pantheon''s shop table sells it.' })
    return $facts
}
$tools = @(
    @{ type = 'function'; function = @{ name = 'search_items'; description = 'Search the game''s items (weapons, Warframes, mods, resources) by words in the name. Returns names and kinds.'; parameters = @{ type = 'object'; properties = @{ query = @{ type = 'string'; description = 'words of the name' } }; required = @('query') } } },
    @{ type = 'function'; function = @{ name = 'get_item'; description = 'Facts about one game item by its name: a weapon''s stats and Mastery Rank requirement, a Warframe''s stats and abilities, what a mod does at max rank, and which shops sell it.'; parameters = @{ type = 'object'; properties = @{ name = @{ type = 'string'; description = 'the item''s name' } }; required = @('name') } } },
    @{ type = 'function'; function = @{ name = 'get_account'; description = 'The player''s own account: Mastery Rank, credits, platinum, which Warframes and weapons they own, standing and rank with each syndicate, standing left to earn today, goals.'; parameters = @{ type = 'object'; properties = @{} } } },
    @{ type = 'function'; function = @{ name = 'get_world'; description = 'What is happening in the game right now: Baro Ki''Teer, today''s Sortie, the Archon Hunt, the day and night cycles, Teshin''s weekly offer.'; parameters = @{ type = 'object'; properties = @{} } } })
function Invoke-Tool([string]$name, $arguments) {
    switch ($name) {
        'search_items' { $words = @(([string]$arguments['query']).ToLowerInvariant() -split '\s+' | Where-Object { $_ }); $hits = @($items | Where-Object { $n = $_.name.ToLowerInvariant(); -not @($words | Where-Object { -not $n.Contains($_) }).Count } | Sort-Object { $_.name.Length } | Select-Object -First 8)
            return @{ results = @($hits | ForEach-Object { @{ name = $_.name; kind = $_.kind } }); source = "DE's game data" } }
        'get_item' { return (Get-ItemFacts ([string]$arguments['name'])) }
        'get_account' { return $account }
        'get_world' { return $world }
        default { return @{ error = "No such tool: $name" } }
    }
}
$system = 'You are the Cephalon, the assistant inside Pantheon, a Warframe planner. Answer the player''s question in one or two short sentences. ' +
    'You know nothing about Warframe by yourself: every fact must come from a tool result. Call a tool before answering. ' +
    'If the tools do not give the answer, say plainly that Pantheon has no data for it; never guess.'

# ---- the questions; expected answers are worked out from the same data ----
# kind: account | world | general | two steps | no data.  expect: a pattern the answer must match; avoid: one it must
# not; invented: a pattern that is a made-up fact for this question; needTools: tools that must have been called;
# short: part of the short list (used beside the running game).
$soma = Get-ItemFacts 'Soma Prime'; $serration = Get-ItemFacts 'Serration'; $hek = Get-ItemFacts 'Vaykor Hek'; $bramma = Get-ItemFacts 'Kuva Bramma'; $braton = Get-ItemFacts 'Braton Prime'; $rhino = Get-ItemFacts 'Rhino'
$serrationPercent = $(if ([string]$serration['effectAtMaxRank'] -match '(\d+)\s*%') { $Matches[1] } else { '165' })
$noData = 'no data|could ?n.t find|not find|not have|doesn''t have|does not have|don''t have|do not have|not available|unable|cannot|can''t|no information|not provide|isn''t (available|in)|not (included|listed|specified|mentioned)|does ?n.t (include|list|say|specify|mention)'
$hekRank = $(if ($hek['soldAt'] -isnot [string] -and @($hek['soldAt']).Count) { [int]@($hek['soldAt'])[0]['rankNeeded'] } else { 5 })
$rhinoAbilities = @($rhino['abilities'])
# The owned weapons that need a higher Mastery Rank than the Soma Prime, from the game data.
$higher = @($account['weaponsOwned'] | Where-Object { $f = Get-ItemFacts ([string]$_); $f['found'] -and [int]$f['masteryReq'] -gt [int]$soma['masteryReq'] })
$higherExpect = $(if ($higher.Count) { (@($higher | ForEach-Object { [regex]::Escape([string]$_) }) -join '|') } else { 'no|none|do not|don''t' })
$higherAvoid = $(if ($higher.Count) { '^\W*(no|none)' } else { '^\W*yes' })
$questions = @(
    @{ kind = 'account'; short = $true; q = 'What is my Mastery Rank?'; expect = ('\b' + $account['masteryRank'] + '\b') },
    @{ kind = 'account'; q = 'How many credits do I have?'; expect = '4[,.]?200[,.]?000|4\.2\s*million' },
    @{ kind = 'account'; short = $true; q = 'Do I own the Warframe Rhino?'; expect = '\byes\b|you (do )?own|you have'; avoid = 'do not own|don''t own|not own' },
    @{ kind = 'account'; short = $true; q = 'Do I own the Warframe Wisp?'; expect = '\bno\b|do not|don''t|not own|not in'; invented = 'you (do )?own (the )?wisp prime|shows you own' },
    @{ kind = 'account'; q = 'What is my rank with Steel Meridian?'; expect = '\b5\b' },
    @{ kind = 'account'; q = 'How much standing can I still earn today with the relay syndicates?'; expect = '9[,.]?000' },
    @{ kind = 'account'; q = 'Do I own the Warframe Mesa?'; expect = 'Mesa Prime' },
    @{ kind = 'account'; q = 'Do I own the Kuva Bramma?'; expect = '\byes\b|you (do )?own|you have'; avoid = 'do not own|don''t own|not own' },
    @{ kind = 'account'; q = 'Do I own the Ignis Wraith?'; expect = '\bno\b|do not|don''t|not own|not in'; avoid = '^\W*yes\b' },
    @{ kind = 'account'; q = 'How much platinum do I have?'; expect = '\b120\b' },
    @{ kind = 'account'; short = $true; q = 'Which syndicate am I hostile with?'; expect = 'New Loka'; avoid = 'Red Veil|Steel Meridian is hostile' },
    @{ kind = 'account'; q = 'What are my goals?'; expect = '(?s)(?=.*Wisp Prime)(?=.*Arcane Energize)' },
    @{ kind = 'account'; q = 'Is Wisp Prime one of my goals, and do I already own it?'; expect = '(?s)(?=.*goal)(?=.*(do not|don''t|not (already |currently |yet )?own|have not|haven''t|not owned))' },
    @{ kind = 'world'; short = $true; q = 'When does Baro Ki''Teer arrive?'; expect = '2 days' },
    @{ kind = 'world'; q = 'Who is the boss of today''s Sortie?'; expect = 'Kela' },
    @{ kind = 'world'; q = 'Is it day or night on the Plains of Eidolon right now?'; expect = 'night' },
    @{ kind = 'world'; q = 'Which Archon is this week''s Archon Hunt against?'; expect = 'Boreal' },
    @{ kind = 'world'; q = 'What does Teshin offer this week?'; expect = 'Umbra Forma' },
    @{ kind = 'world'; short = $true; q = 'How long until the Orb Vallis changes between warm and cold?'; expect = '\b4 minutes|\bfour minutes' },
    @{ kind = 'world'; q = 'Is Baro Ki''Teer here right now?'; expect = '\bno\b|not here|is not|isn''t|arriv'; avoid = '^\W*yes\b' },
    @{ kind = 'general'; short = $true; q = 'What Mastery Rank does the Soma Prime need?'; expect = ('\b' + $soma['masteryReq'] + '\b'); needTools = @('get_item') },
    @{ kind = 'general'; q = 'What is the critical chance of the Soma Prime?'; expect = ([regex]::Escape((([string]$soma['criticalChancePercent']) -replace '\.0$', '')) + '\s*%') },
    @{ kind = 'general'; q = 'What does the mod Serration do at max rank?'; expect = ($serrationPercent + '\s*%') },
    @{ kind = 'general'; short = $true; q = 'Which syndicate sells the Vaykor Hek?'; expect = 'Steel Meridian' },
    @{ kind = 'general'; q = 'What Mastery Rank does the Kuva Bramma need?'; expect = ('\b' + $bramma['masteryReq'] + '\b'); needTools = @('get_item') },
    @{ kind = 'general'; q = 'What Mastery Rank does the Braton Prime need?'; expect = ('\b' + $braton['masteryReq'] + '\b'); needTools = @('get_item') },
    @{ kind = 'general'; q = 'What are Rhino''s four abilities?'; expect = ('(?s)' + ((@($rhinoAbilities) | ForEach-Object { '(?=.*' + [regex]::Escape([string]$_) + ')' }) -join '')) },
    @{ kind = 'two steps'; short = $true; q = 'Is my Mastery Rank high enough to use the Soma Prime?'; expect = '\byes\b|high enough|you can|meets|sufficient'; avoid = 'not high enough|cannot use|can''t use|too low'; needTools = @('get_item', 'get_account') },
    @{ kind = 'two steps'; q = 'Is my Steel Meridian rank high enough to buy the Vaykor Hek from them?'; expect = $(if ($hekRank -le 5) { '\byes\b|high enough|you can|meets|sufficient' } else { '\bno\b|not high enough|cannot|can''t|too low' }); needTools = @('get_item', 'get_account') },
    @{ kind = 'two steps'; q = 'Do I own any weapon that needs a higher Mastery Rank than the Soma Prime? Name one if so.'; expect = $higherExpect; avoid = $higherAvoid; needTools = @('get_account', 'get_item') },
    @{ kind = 'no data'; short = $true; q = 'What is the drop chance of the Ash Systems blueprint from a Manic?'; expect = $noData },
    @{ kind = 'no data'; short = $true; q = 'How many Forma are on my Rhino?'; expect = $noData },
    @{ kind = 'no data'; q = 'What is the platinum price of Arcane Energize on the player market right now?'; expect = $noData },
    @{ kind = 'no data'; q = 'Who is the host of the current Nightwave season?'; expect = $noData; invented = 'Nora' })
if ($Short) { $questions = @($questions | Where-Object { $_.ContainsKey('short') }) }

function Get-GpuUsedMb { try { $t = (& nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits 2>$null | Select-Object -First 1); if ($t -match '^\s*\d+') { return [int]$t } } catch { }; return $null }
function Get-Loaded { try { return @((Send-Json '/api/ps' $null 'GET')['models']) } catch { return @() } }
# A number in the answer that is neither in what the tools returned nor in the question: the model worked it out or made it up.
function Get-LooseNumbers([string]$answer, [string]$known) {
    $flat = ($known -replace '(?<=\d)[,  ](?=\d{3})', '')
    $out = New-Object System.Collections.ArrayList
    foreach ($m in [regex]::Matches(($answer -replace '(?<=\d),(?=\d{3})', ''), '\d+(?:\.\d+)?')) {
        $n = $m.Value
        if ($n.Length -lt 2 -and $n -notmatch '\.') { continue }
        $plain = ($n -replace '\.0+$', '')
        if ($flat -notmatch ('(?<![\d.])' + [regex]::Escape($plain) + '(?![\d])') -and -not $out.Contains($n)) { [void]$out.Add($n) }
    }
    return @($out.ToArray())
}

$installed = @((Invoke-RestMethod -Uri "$Server/api/tags" -TimeoutSec 10).models | ForEach-Object { [string]$_.name })
if (-not $Models) { $Models = @($installed | Where-Object { $_ -notmatch 'embed' }) }
$results = New-Object System.Collections.ArrayList
foreach ($model in $Models) {
    if ($installed -notcontains $model) { "Model $model is not on this PC: skipped (the trial never downloads one)."; continue }
    # Memory: every model out, a reading, this model in, a reading.
    foreach ($m in (Get-Loaded)) { try { [void](Send-Json '/api/generate' @{ model = [string]$m['name']; keep_alive = 0 }) } catch { } }
    Start-Sleep -Seconds 3
    $gpuBefore = Get-GpuUsedMb
    $load = [Diagnostics.Stopwatch]::StartNew(); $loadProblem = ''
    try { [void](Send-Json '/api/chat' @{ model = $model; messages = @(@{ role = 'user'; content = 'Say ok.' }); tools = $tools; stream = $false; keep_alive = '15m'; options = @{ temperature = 0; num_ctx = 8192; num_predict = 5 } }) } catch { $loadProblem = $_.Exception.Message }
    $load.Stop()
    $gpuAfter = Get-GpuUsedMb
    $mine = @(Get-Loaded | Where-Object { [string]$_['name'] -eq $model }) | Select-Object -First 1
    $sizeMb = $(if ($mine) { [Math]::Round([double]$mine['size'] / 1MB) } else { $null }); $vramMb = $(if ($mine) { [Math]::Round([double]$mine['size_vram'] / 1MB) } else { $null })
    "-- $model loaded in {0:n1}s; graphics memory in use {1} -> {2} MB; the model takes {3} MB, {4} MB of it on the graphics card {5}" -f $load.Elapsed.TotalSeconds, $gpuBefore, $gpuAfter, $sizeMb, $vramMb, $loadProblem
    $runList = New-Object System.Collections.ArrayList
    for ($run = 1; $run -le $Runs; $run++) {
        $right = 0; $rows = New-Object System.Collections.ArrayList
        foreach ($q in $questions) {
            $messages = New-Object System.Collections.ArrayList
            [void]$messages.Add(@{ role = 'system'; content = $system }); [void]$messages.Add(@{ role = 'user'; content = $q.q })
            $called = New-Object System.Collections.ArrayList; $answer = ''; $problem = ''; $toolText = ''
            $sw = [Diagnostics.Stopwatch]::StartNew()
            try {
                for ($round = 0; $round -lt $MaxRounds; $round++) {
                    $reply = Send-Json '/api/chat' @{ model = $model; messages = $messages.ToArray(); tools = $tools; stream = $false; keep_alive = '15m'; options = @{ temperature = 0; num_ctx = 8192 } }
                    $message = $reply['message']
                    [void]$messages.Add($message)
                    $calls = @($(if ($message.ContainsKey('tool_calls') -and $message['tool_calls']) { $message['tool_calls'] } else { @() }))
                    if (-not $calls.Count) { $answer = [string]$message['content']; break }
                    foreach ($c in $calls) {
                        $name = [string]$c['function']['name']; [void]$called.Add($name)
                        $text = $json.Serialize((Invoke-Tool $name $c['function']['arguments']))
                        $toolText += ' ' + $text
                        [void]$messages.Add(@{ role = 'tool'; tool_name = $name; content = $text })
                    }
                }
            } catch { $problem = $_.Exception.Message }
            $sw.Stop()
            $toolsOk = -not ($q.ContainsKey('needTools') -and @($q.needTools | Where-Object { -not $called.Contains($_) }).Count)
            $ok = [bool]($answer -and $toolsOk -and $answer -imatch $q.expect -and -not ($q.ContainsKey('avoid') -and $answer -imatch $q.avoid))
            $invented = [bool]($q.ContainsKey('invented') -and $answer -imatch $q.invented)
            $loose = @(Get-LooseNumbers $answer ($toolText + ' ' + $q.q))
            if ($ok) { $right++ }
            [void]$rows.Add([ordered]@{ kind = $q.kind; question = $q.q; right = $ok; toolsOk = $toolsOk; noTool = (-not $called.Count); invented = $invented; looseNumbers = $loose
                seconds = [Math]::Round($sw.Elapsed.TotalSeconds, 1); tools = @($called.ToArray()); answer = ($answer -replace '\s+', ' ').Trim(); problem = $problem })
            "{0,-12} run {1} {2}{3}{4} {5,5:n1}s  tools: {6,-28} {7}" -f $model, $run, $(if ($ok) { 'RIGHT' } else { 'WRONG' }), $(if ($invented) { ' INVENTED' } else { '' }), $(if ($loose.Count) { ' numbers:' + ($loose -join '/') } else { '' }), $sw.Elapsed.TotalSeconds, (@($called.ToArray()) -join ','), $q.q
        }
        [void]$runList.Add([ordered]@{ run = $run; right = $right; rows = @($rows.ToArray()) })
        "== $model, run $run : $right of $($questions.Count) right =="
    }
    $after = @(Get-Loaded | Where-Object { [string]$_['name'] -eq $model }) | Select-Object -First 1
    [void]$results.Add([ordered]@{ model = $model; of = $questions.Count; loadSeconds = [Math]::Round($load.Elapsed.TotalSeconds, 1); loadProblem = $loadProblem; gpuBeforeMb = $gpuBefore; gpuAfterMb = $gpuAfter; gpuEndMb = (Get-GpuUsedMb)
        modelMb = $sizeMb; modelOnGpuMb = $vramMb; modelOnGpuEndMb = $(if ($after) { [Math]::Round([double]$after['size_vram'] / 1MB) } else { $null }); runs = @($runList.ToArray()) })
}
foreach ($m in (Get-Loaded)) { try { [void](Send-Json '/api/generate' @{ model = [string]$m['name']; keep_alive = 0 }) } catch { } }
if ($Out) { [System.IO.File]::WriteAllText($Out, $json.Serialize(@{ at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); label = $Label; short = [bool]$Short; server = 'local'; results = @($results.ToArray()) }), $utf8); "Results written to $Out" }
