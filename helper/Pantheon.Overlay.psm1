# Pantheon: toasts over the game (plan 46 C6, session s59). Windows PowerShell 5.1.
#
# The owner's rule: the overlay is only for mission notifications (a teammate downed, a mini-boss spawned, Black Rain,
# and the health and reactant alerts). Each one is a short line in a dark box near the top middle of the Warframe
# window, for a few seconds, at most three at a time. The window cannot be clicked (clicks go through to the game),
# never takes the keyboard, has no taskbar button, and draws nothing else. It does not touch the game: it is an
# ordinary window of Pantheon's own above it (a game in exclusive full screen hides it; borderless windowed shows it).
# Like the update window it runs on its own thread and talks to the helper only through a synchronized table: the
# helper adds toasts to Box.Queue (@{ text; kind }) and sets Box.Area (the game's picture area on the screen).

Set-StrictMode -Version 2.0

$script:OverlayScript = {
    param($Box)
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        if (-not ('Pantheon.ToastForm' -as [type])) {
            # On top, never active, no taskbar button, and clicked through: WS_EX_TOPMOST | TOOLWINDOW | LAYERED |
            # TRANSPARENT | NOACTIVATE.
            Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
namespace Pantheon {
    public class ToastForm : System.Windows.Forms.Form {
        public ToastForm() { this.SetStyle(System.Windows.Forms.ControlStyles.OptimizedDoubleBuffer | System.Windows.Forms.ControlStyles.AllPaintingInWmPaint, true); }
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override System.Windows.Forms.CreateParams CreateParams {
            get { System.Windows.Forms.CreateParams p = base.CreateParams; p.ExStyle |= 0x08 | 0x80 | 0x80000 | 0x20 | 0x08000000; return p; }
        }
    }
}
'@
        }
        $form = New-Object Pantheon.ToastForm
        $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
        $form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
        $form.ShowInTaskbar = $false
        $form.TopMost = $true
        $form.BackColor = [System.Drawing.Color]::FromArgb(255, 1, 2, 3)
        $form.TransparencyKey = $form.BackColor
        $form.Size = New-Object System.Drawing.Size 10, 10
        $shown = New-Object System.Collections.ArrayList   # @{ text; kind; until }
        $colours = @{ alert = @(232, 96, 64); boss = @(214, 170, 72); rain = @(150, 110, 220); squad = @(90, 170, 230); hint = @(64, 200, 220); objective = @(200, 200, 200); extra = @(140, 210, 120) }
        $fontBox = @{ px = 16; font = (New-Object System.Drawing.Font('Segoe UI', 16, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)) }
        $form.add_Paint({
            param($s, $e)
            $g = $e.Graphics; $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'ClearTypeGridFit'
            $y = 0
            foreach ($t in $shown) {
                $c = $colours[[string]$t.kind]; if (-not $c) { $c = $colours.objective }
                $h = $t.h
                $path = New-Object System.Drawing.Drawing2D.GraphicsPath
                $rad = 8; $w = $form.Width - 1
                $path.AddArc(0, $y, $rad * 2, $rad * 2, 180, 90); $path.AddArc($w - $rad * 2, $y, $rad * 2, $rad * 2, 270, 90)
                $path.AddArc($w - $rad * 2, $y + $h - $rad * 2, $rad * 2, $rad * 2, 0, 90); $path.AddArc(0, $y + $h - $rad * 2, $rad * 2, $rad * 2, 90, 90); $path.CloseFigure()
                $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 22, 24, 30))), $path)
                $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, $c[0], $c[1], $c[2]))), 0, $y + 4, 4, $h - 8)
                $g.DrawString([string]$t.text, $fontBox.font, (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 236, 236, 240))), (New-Object System.Drawing.RectangleF 14, ($y + 8), ($w - 24), ($h - 12)))
                $path.Dispose()
                $y += $h + 6
            }
        })
        $timer = New-Object System.Windows.Forms.Timer
        $timer.Interval = 200
        $timer.add_Tick({
            if ($Box.Stop) { $timer.Stop(); $form.Close(); $form.Dispose(); [System.Windows.Forms.Application]::ExitThread(); return }
            $now = [DateTime]::UtcNow
            $changed = $false
            while ($Box.Queue.Count -gt 0) {
                $q = $Box.Queue[0]; $Box.Queue.RemoveAt(0)
                $secs = $(if ($q.kind -in 'alert', 'boss', 'rain') { 7 } else { 5 })
                [void]$shown.Add(@{ text = [string]$q.text; kind = [string]$q.kind; until = $now.AddSeconds($secs); h = 0 })
                while ($shown.Count -gt 3) { $shown.RemoveAt(0) }
                $changed = $true
            }
            for ($i = $shown.Count - 1; $i -ge 0; $i--) { if ($shown[$i].until -lt $now) { $shown.RemoveAt($i); $changed = $true } }
            $Box.Showing = $shown.Count
            if ($shown.Count -eq 0) { if ($form.Visible) { $form.Hide() }; return }
            if (-not $changed -and $form.Visible) { return }
            # Size: 30% of the game's width (at least 360 px), a line or two each; placed at the top middle, under the
            # boss bar (17% down), on the game's screen.
            $area = $Box.Area
            if (-not $area -or $area.Width -le 0) { $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds }
            $w = [int][Math]::Max(360, $area.Width * 0.3)
            # Text 16 px on a 1080-high game, in step with its height (14 at least).
            $px = [int][Math]::Max(14, 16 * $area.Height / 1080.0)
            if ($px -ne $fontBox.px) { $fontBox.font.Dispose(); $fontBox.px = $px; $fontBox.font = New-Object System.Drawing.Font('Segoe UI', [single]$px, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel) }
            $g = $form.CreateGraphics()
            $total = 0
            foreach ($t in $shown) { $t.h = [int][Math]::Ceiling($g.MeasureString($t.text, $fontBox.font, $w - 24).Height) + 16; $total += $t.h + 6 }
            $g.Dispose()
            $form.Bounds = New-Object System.Drawing.Rectangle ([int]($area.X + ($area.Width - $w) / 2)), ([int]($area.Y + $area.Height * 0.17)), $w, ([int][Math]::Max(10, $total))
            if (-not $form.Visible) { $form.Show() }
            $form.Invalidate()
        })
        $timer.Start()
        $Box.Ready = $true
        [System.Windows.Forms.Application]::Run()
    } catch {
        $Box.Error = $_.Exception.Message
    } finally {
        $Box.Ended = $true
    }
}

function Start-PantheonOverlay {
    # Starts the toast window's thread (nothing shows until a toast is queued). Returns @{ Box; Shell; Runspace;
    # Handle } or throws when it did not come up.
    $box = [hashtable]::Synchronized(@{ Ready = $false; Ended = $false; Error = ''; Stop = $false; Showing = 0; Area = $null
        Queue = [System.Collections.ArrayList]::Synchronized((New-Object System.Collections.ArrayList)) })
    $runspace = [runspacefactory]::CreateRunspace()
    $runspace.ApartmentState = [System.Threading.ApartmentState]::STA
    $runspace.ThreadOptions = [System.Management.Automation.Runspaces.PSThreadOptions]::ReuseThread
    $runspace.Open()
    $shell = [powershell]::Create()
    $shell.Runspace = $runspace
    [void]$shell.AddScript($script:OverlayScript.ToString()).AddArgument($box)
    $handle = $shell.BeginInvoke()
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while (-not $box.Ready -and -not $box.Ended -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 }
    if (-not $box.Ready) {
        $why = $(if ($box.Error) { $box.Error } else { 'it did not start in time' })
        try { $shell.Stop(); $shell.Dispose(); $runspace.Dispose() } catch { }
        throw "The overlay could not start: $why"
    }
    return [pscustomobject]@{ Box = $box; Shell = $shell; Runspace = $runspace; Handle = $handle }
}

function Stop-PantheonOverlay {
    param($Overlay)
    if (-not $Overlay) { return }
    $Overlay.Box.Stop = $true
    $deadline = [DateTime]::UtcNow.AddSeconds(3)
    while (-not $Overlay.Box.Ended -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 }
    try { if (-not $Overlay.Handle.IsCompleted) { $Overlay.Shell.Stop() } } catch { }
    try { $Overlay.Shell.Dispose(); $Overlay.Runspace.Dispose() } catch { }
}

function Get-PantheonOverlayToasts {
    # The live events to show over the game since the last call: notify events of a mission, at most 20 s old, as
    # @{ text; kind }. Seen is a hashtable kept by the caller ({ id }): the first call only marks where the events are,
    # so nothing from before Pantheon was looking is shown.
    param($Live, $Seen, [long]$NowMs)
    $out = @()
    if (-not $Live) { return $out }
    $events = @($Live.events)
    $top = $(if ($events.Count) { [long]$events[$events.Count - 1].id } else { -1 })
    if ($null -eq $Seen.id) { $Seen.id = $top; return $out }
    foreach ($e in $events) {
        if ([long]$e.id -le [long]$Seen.id) { continue }
        if ($e.notify -and ($NowMs - [long]$e.at) -le 20000) { $out += @{ text = [string]$e.text; kind = [string]$e.kind } }
    }
    $Seen.id = $top
    return $out
}

Export-ModuleMember -Function Start-PantheonOverlay, Stop-PantheonOverlay, Get-PantheonOverlayToasts
