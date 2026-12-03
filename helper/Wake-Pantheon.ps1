# Pantheon: what the wake task runs (plan 32; made by Settings > Warframe updates, "wake the PC").
# Windows starts this at the time an update is expected, waking the PC to do so. It does two things:
#   1. writes wake.json in Pantheon's data folder: when it ran, and whether the PC had just woken from sleep
#      (Windows' own record of its last wake, in the System event log, read only), so Pantheon can put the PC back to
#      sleep afterwards only if it was asleep;
#   2. starts Pantheon if it is not running.
# It sends nothing anywhere and needs no administrator rights.
param([Parameter(Mandatory = $true)][string]$DataRoot)
$ErrorActionPreference = 'SilentlyContinue'
$now = [DateTimeOffset]::UtcNow
$wasAsleep = $false
try {
    $e = Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Power-Troubleshooter'; Id = 1 } -MaxEvents 1 -ErrorAction Stop
    if ($e -and ((Get-Date) - $e.TimeCreated).TotalMinutes -le 5) { $wasAsleep = $true }
} catch { }
try {
    if (-not (Test-Path -LiteralPath $DataRoot)) { New-Item -ItemType Directory -Path $DataRoot -Force | Out-Null }
    $note = [ordered]@{ at = $now.ToUnixTimeMilliseconds(); wasAsleep = $wasAsleep } | ConvertTo-Json
    [System.IO.File]::WriteAllText((Join-Path $DataRoot 'wake.json'), $note, (New-Object System.Text.UTF8Encoding($false)))
} catch { }
$running = @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object { $_.CommandLine -match 'helper\\Start-Pantheon\.ps1' }).Count
if (-not $running) {
    $cmd = Join-Path (Split-Path -Parent $PSScriptRoot) 'Start-Pantheon.cmd'
    # (s57) In an installed copy (<install root>\versions\<v>\Pantheon\helper) the install's own launcher starts the
    # current version, so a task made before an update never starts the old one.
    $versionDir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
    $root = Split-Path -Parent (Split-Path -Parent $versionDir)
    if ((Split-Path -Leaf (Split-Path -Parent $versionDir)) -eq 'versions' -and (Test-Path -LiteralPath (Join-Path $root 'current.txt')) -and (Test-Path -LiteralPath (Join-Path $root 'Start-Pantheon.cmd'))) {
        $cmd = Join-Path $root 'Start-Pantheon.cmd'
    }
    if (Test-Path -LiteralPath $cmd) { Start-Process -FilePath $cmd -WorkingDirectory (Split-Path -Parent $cmd) -WindowStyle Minimized }
}
