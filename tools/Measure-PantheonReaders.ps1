# Benchmark of Pantheon's screen readers (docs/planning/15-screen-reading-plan.md, phase P2).
# Prints every field's score on the owner's answers, how sure the reader was, and whether the field is at baseline
# (score proven to its target - the low end of a 95% interval - in 3+ recordings, stopped climbing, confident
# readings right). -Save adds the run to the dataset's
# score history (only when something changed); -History prints that history.
param(
    [string]$Folder = '',          # trainer folder (default: %LOCALAPPDATA%\Pantheon\trainer)
    [switch]$Save,
    [switch]$History
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '..\trainer\Pantheon.Trainer.psm1') -Force
Import-PantheonVision
$root = Get-PantheonTrainerFolder -Folder $Folder

if ($History) {
    foreach ($h in @(Get-PantheonScoreHistory -Root $root)) {
        $icons = @($h.fields | Where-Object { $_.field -eq 'Status icons' -and -not $_.kind }) | Select-Object -First 1
        $kinds = @($h.fields | Where-Object { $_.kind -and $_.baseline }).Count
        '{0}  status icons {1,6:P1} of {2,4}   kinds at baseline {3}' -f [DateTimeOffset]::FromUnixTimeMilliseconds([long]$h.at).LocalDateTime.ToString('yyyy-MM-dd HH:mm'), $(if ($icons) { [double]$icons.score } else { 0 }), $(if ($icons) { $icons.tested } else { 0 }), $kinds
    }
    return
}

$run = Measure-PantheonReaders -Root $root -Save:$Save
'Readers {0}, measured {1}' -f $run.Readers.Substring(0, 12), [DateTimeOffset]::FromUnixTimeMilliseconds($run.At).LocalDateTime.ToString('yyyy-MM-dd HH:mm')
''
'{0,-32} {1,7} {2,8} {3,8} {4,7} {5,10} {6,9}  {7}' -f 'Field', 'Tested', 'Score', 'Proven', 'Target', 'Confident', 'Conf.ok', 'Baseline'
foreach ($f in $run.Fields) {
    $name = if ($f.Kind) { '  ' + $f.Kind } else { $f.Field }
    if (-not $f.Tested) { '{0,-32} {1,7}  {2}' -f $name, '-', $f.Why; continue }
    '{0,-32} {1,7} {2,8:P1} {3,8:P1} {4,7:P0} {5,10} {6,9:P0}  {7}' -f $name, $f.Tested, $f.Score, $f.Low, $f.Target, $f.Confident, $f.ConfidentRight, $(if ($f.AtBaseline) { 'yes' } else { 'no: ' + $f.Why })
}
''
'OCR MEASUREMENTS'
Format-PantheonOcrQuality (Measure-PantheonOcrQuality -Root $root)
if ($Save) { ''; $(if ($run.PSObject.Properties['Saved']) { 'Added to the score history.' } else { 'Unchanged since the last saved run; history not changed.' }) }
