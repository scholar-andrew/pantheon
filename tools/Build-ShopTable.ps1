# Builds Pantheon's shop table from the WARFRAME Wiki (developer command; plan 24 step 5).
#
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Build-ShopTable.ps1 -GameData <folder with DE's
#            Export*.json> [-PictureList <DE's picture list, list.tsv>] [-WikiSource <saved pages>] [-SavePagesTo <folder>]
#
# Runs helper\Pantheon.ShopBuilder.ps1 (about 75 paced requests to wiki.warframe.com, a minute or so; none with
# -WikiSource), checks every ware's link a second way against DE's game data, guards against a shop that lost most of
# its wares, and writes app\data\wiki\shops.json with a report beside the builder's config
# (helper\shops\last-build-report.json): what changed against the table before, and every link the second check does
# not agree with. Read the report before committing the table. Needs AlecaFrame's item lists on this PC.

param([Parameter(Mandatory)][string]$GameData, [string]$PictureList, [string]$WikiSource, [string]$SavePagesTo, [string]$ItemLists)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Import-Module (Join-Path $repoRoot 'helper\Pantheon.Shops.psm1') -Force
$table = Join-Path $repoRoot 'app\data\wiki\shops.json'
$work = Join-Path ([System.IO.Path]::GetTempPath()) ('pantheon-shopbuild-' + [guid]::NewGuid().ToString('N'))
$build = @{ HelperRoot = (Join-Path $repoRoot 'helper'); ExportFolder = $GameData; BeforeTable = $table; OutTable = $table
    OutReport = (Join-Path $repoRoot 'helper\shops\last-build-report.json'); WorkFolder = $work; NowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
if ($PictureList) { $build['PictureList'] = $PictureList }
if ($WikiSource) { $build['WikiSource'] = $WikiSource }
if ($SavePagesTo) { $build['SavePagesTo'] = $SavePagesTo }
if ($ItemLists) { $build['ItemLists'] = $ItemLists }
try { $r = Invoke-PantheonShopBuild @build } finally { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
if (-not $r.ok) { "Not built: $($r.problem)"; exit 1 }
"Built: $($r.counts.shops) shops, $($r.counts.wares) wares, $($r.counts.linked) linked to a game item; $($r.requests) requests to the wiki."
"Second check: $(@($r.disagreements | Where-Object { $_.kind -eq 'unknownId' }).Count) links to an id DE's data does not have, $(@($r.disagreements | Where-Object { $_.kind -eq 'nameDiffers' }).Count) where the names differ."
if ($r.changes) {
    foreach ($s in @($r.changes.shops)) { "  $($s.name): $($s.before) -> $($s.after) wares (+$($s.added), -$($s.removed), changed $($s.changed))" }
    if (@($r.changes.dropped).Count) { "Kept as they were, because most of their wares went missing: $(@($r.repaired) -join ', ')" }
}
if ($r.Contains('reportProblem')) { $r['reportProblem'] } else { 'The report is in helper\shops\last-build-report.json.' }
exit 0
