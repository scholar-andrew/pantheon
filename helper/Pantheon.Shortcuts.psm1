# Pantheon's icon and shortcuts (Session 6). Windows PowerShell 5.1.
#
# The icon: three styles drawn by tools\New-PantheonIcons.ps1 into app\icons (tile, disc, temple), chosen in
# Settings; the tray, the browser tab and the shortcuts all use the chosen one.
# The shortcuts: "Pantheon" on the Desktop and in the Start menu, made once on the first real start and again from
# the Settings button. Windows lets no program pin to the taskbar, so the player pins the Start menu entry
# (right-click > More > Pin to taskbar); a pinned copy is found and its icon follows the setting like the others.
# Shortcuts run Windows' own cmd.exe with Start-Pantheon.cmd (a shortcut straight to a .cmd cannot be pinned).
# Locations come from Windows, or from PANTHEON_SHORTCUT_DESKTOP / _STARTMENU / _TASKBAR (tests use scratch folders).

Set-StrictMode -Version 2.0

$script:IconStyles = @('tile', 'disc', 'temple')
$script:ShortcutName = 'Pantheon.lnk'

function Get-PantheonIconStyles { return $script:IconStyles }

function Get-PantheonIconPath {
    # The .ico for a style (the default style when the name is unknown).
    param($Settings, [string]$Style)
    if ($script:IconStyles -notcontains $Style) { $Style = $script:IconStyles[0] }
    return (Join-Path $Settings.AppRoot "icons\pantheon-$Style.ico")
}

function Get-PantheonShortcutPlaces {
    # Where the shortcuts go: desktop, startMenu (made by Pantheon) and taskbar (pinned by the player; read only).
    $desktop = $env:PANTHEON_SHORTCUT_DESKTOP
    if (-not $desktop) { $desktop = [Environment]::GetFolderPath('Desktop') }
    $startMenu = $env:PANTHEON_SHORTCUT_STARTMENU
    if (-not $startMenu) { $startMenu = [Environment]::GetFolderPath('Programs') }
    $taskbar = $env:PANTHEON_SHORTCUT_TASKBAR
    if (-not $taskbar) { $taskbar = Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar' }
    return [ordered]@{ desktop = $desktop; startMenu = $startMenu; taskbar = $taskbar }
}

function Get-PantheonLauncher {
    param($Settings)
    return (Join-Path $Settings.RepoRoot 'Start-Pantheon.cmd')
}

function Test-PantheonShortcutTarget {
    # True when a shortcut starts this copy of Pantheon (directly or through cmd.exe).
    param($Link, $Settings)
    $launcher = Get-PantheonLauncher -Settings $Settings
    if ([string]::Equals([string]$Link.TargetPath, $launcher, [System.StringComparison]::OrdinalIgnoreCase)) { return $true }
    return ([string]$Link.Arguments).IndexOf($launcher, [System.StringComparison]::OrdinalIgnoreCase) -ge 0
}

function Find-PantheonShortcuts {
    # Every .lnk in the three places that starts this Pantheon: @{ place; path }.
    param($Settings)
    $shell = New-Object -ComObject WScript.Shell
    $places = Get-PantheonShortcutPlaces
    $found = New-Object System.Collections.ArrayList
    foreach ($place in $places.Keys) {
        $dir = $places[$place]
        if (-not $dir -or -not (Test-Path -LiteralPath $dir -PathType Container)) { continue }
        foreach ($file in @(Get-ChildItem -LiteralPath $dir -Filter '*.lnk' -File -ErrorAction SilentlyContinue)) {
            try {
                $link = $shell.CreateShortcut($file.FullName)
                if (Test-PantheonShortcutTarget -Link $link -Settings $Settings) { [void]$found.Add([pscustomobject]@{ place = $place; path = $file.FullName }) }
            } catch { }
        }
    }
    return @($found)
}

function Get-PantheonShortcutStatus {
    # For Settings: which shortcuts exist now.
    param($Settings)
    $found = @(Find-PantheonShortcuts -Settings $Settings)
    return [ordered]@{
        desktop   = [bool]($found | Where-Object { $_.place -eq 'desktop' })
        startMenu = [bool]($found | Where-Object { $_.place -eq 'startMenu' })
        taskbar   = [bool]($found | Where-Object { $_.place -eq 'taskbar' })
    }
}

function New-PantheonShortcuts {
    # Makes (or remakes) Pantheon.lnk on the Desktop and in the Start menu with the chosen icon.
    # Returns @{ made = @(places); problems = @(text) }.
    param($Settings, [string]$Style)
    $shell = New-Object -ComObject WScript.Shell
    $places = Get-PantheonShortcutPlaces
    $icon = Get-PantheonIconPath -Settings $Settings -Style $Style
    $launcher = Get-PantheonLauncher -Settings $Settings
    $cmd = Join-Path $env:SystemRoot 'System32\cmd.exe'
    $made = New-Object System.Collections.ArrayList
    $problems = New-Object System.Collections.ArrayList
    foreach ($place in @('desktop', 'startMenu')) {
        $dir = $places[$place]
        try {
            if (-not (Test-Path -LiteralPath $dir -PathType Container)) { throw "the folder $dir is not there" }
            $link = $shell.CreateShortcut((Join-Path $dir $script:ShortcutName))
            $link.TargetPath = $cmd
            $link.Arguments = '/c "' + $launcher + '"'
            $link.WorkingDirectory = $Settings.RepoRoot
            $link.IconLocation = "$icon,0"
            $link.Description = 'Pantheon: Warframe build and loadout planner'
            $link.WindowStyle = 7   # minimised: the helper window puts itself away once the tray icon is up
            $link.Save()
            [void]$made.Add($place)
        } catch { [void]$problems.Add("$place`: $($_.Exception.Message)") }
    }
    return [ordered]@{ made = @($made); problems = @($problems) }
}

function Set-PantheonShortcutIcons {
    # Points every existing Pantheon shortcut (Desktop, Start menu, a taskbar pin) at the chosen icon.
    # Returns how many were changed.
    param($Settings, [string]$Style)
    $shell = New-Object -ComObject WScript.Shell
    $icon = Get-PantheonIconPath -Settings $Settings -Style $Style
    $changed = 0
    foreach ($s in @(Find-PantheonShortcuts -Settings $Settings)) {
        try {
            $link = $shell.CreateShortcut($s.path)
            if ($link.IconLocation -ne "$icon,0") { $link.IconLocation = "$icon,0"; $link.Save(); $changed++ }
        } catch { }
    }
    return $changed
}

Export-ModuleMember -Function Get-PantheonIconStyles, Get-PantheonIconPath, Get-PantheonShortcutPlaces, Find-PantheonShortcuts, Get-PantheonShortcutStatus, New-PantheonShortcuts, Set-PantheonShortcutIcons
