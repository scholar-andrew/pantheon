# Pantheon: the window on top while a Warframe update is seen through (plan 32). Windows PowerShell 5.1.
#
# A small window in the corner of the screen, above other windows, for as long as Pantheon is at work on a Warframe
# update: while the launcher fetches it, while the game files are optimized, while the PC is held awake for an update
# that is expected, and during the minute before the PC is put back to sleep. It says what is going on and has one
# button, Stop task (and Stay awake during that minute). It goes away by itself when the work is done.
# When an update is out while the PC is in use, the same window asks first: for 30 seconds it offers Go ahead and
# Not now, and only then is the launcher started.
# Closing it with the X stops nothing: it only puts the window away until the next step. It never takes the keyboard
# from the program in front.
# Like the tray icon it runs on its own thread (a runspace in single-thread apartment mode, as Windows Forms needs)
# and talks to the helper only through a synchronized table: the helper fills in Show, Step, Line and CountdownTo,
# the window sets StopPressed or StayPressed, and the helper's loop acts on them. No program is started.

Set-StrictMode -Version 2.0

$script:PanelScript = {
    param($Box)
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        if (-not ('Pantheon.QuietForm' -as [type])) {
            # A form that is shown without being made the active window, on top, and with no button on the taskbar.
            Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
namespace Pantheon {
    public class QuietForm : System.Windows.Forms.Form {
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override System.Windows.Forms.CreateParams CreateParams {
            get { System.Windows.Forms.CreateParams p = base.CreateParams; p.ExStyle |= 0x08 | 0x80; return p; }
        }
    }
}
'@
        }
        [System.Windows.Forms.Application]::EnableVisualStyles()
        $form = New-Object Pantheon.QuietForm
        $form.Text = 'Pantheon: Warframe update'
        $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedToolWindow
        $form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
        $form.ShowInTaskbar = $false
        $form.TopMost = $true
        $form.MaximizeBox = $false; $form.MinimizeBox = $false
        $form.ClientSize = New-Object System.Drawing.Size 430, 150
        $form.BackColor = [System.Drawing.Color]::FromArgb(255, 30, 26, 18)
        $form.ForeColor = [System.Drawing.Color]::FromArgb(255, 236, 226, 200)
        $form.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)
        $area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
        $form.Location = New-Object System.Drawing.Point ($area.Right - $form.Width - 16), ($area.Bottom - $form.Height - 16)

        $line = New-Object System.Windows.Forms.Label
        $line.Location = New-Object System.Drawing.Point 14, 12
        $line.Size = New-Object System.Drawing.Size 402, 58
        $form.Controls.Add($line)
        $count = New-Object System.Windows.Forms.Label
        $count.Location = New-Object System.Drawing.Point 14, 72
        $count.Size = New-Object System.Drawing.Size 402, 38
        $count.ForeColor = [System.Drawing.Color]::FromArgb(255, 201, 162, 74)
        $count.Font = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)
        $form.Controls.Add($count)
        $button = {
            param([string]$Text, [int]$Left)
            $b = New-Object System.Windows.Forms.Button
            $b.Text = $Text
            $b.Location = New-Object System.Drawing.Point $Left, 112
            $b.Size = New-Object System.Drawing.Size 120, 30
            $b.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
            $b.BackColor = [System.Drawing.Color]::FromArgb(255, 58, 48, 28)
            $form.Controls.Add($b)
            return $b
        }
        $stop = & $button 'Stop task' 296
        $stay = & $button 'Stay awake' 166
        $go = & $button 'Go ahead' 296
        $later = & $button 'Not now' 166
        $stay.Visible = $false; $go.Visible = $false; $later.Visible = $false
        $stop.add_Click({ $Box.StopPressed = $true; $stop.Enabled = $false; $stop.Text = 'Stopping' })
        $stay.add_Click({ $Box.StayPressed = $true; $stay.Enabled = $false })
        $go.add_Click({ $Box.GoPressed = $true; $go.Enabled = $false; $later.Enabled = $false })
        $later.add_Click({ $Box.LaterPressed = $true; $go.Enabled = $false; $later.Enabled = $false })

        $state = @{ step = ''; putAway = $false }
        # The X puts the window away until the next step; it stops nothing.
        $form.add_FormClosing({ param($s, $e) if (-not $Box.Stop) { $e.Cancel = $true; $state.putAway = $true; $form.Hide() } })

        $timer = New-Object System.Windows.Forms.Timer
        $timer.Interval = 400
        $timer.add_Tick({
            if ($Box.Stop) { $timer.Stop(); $form.Close(); $form.Dispose(); [System.Windows.Forms.Application]::ExitThread(); return }
            if (-not $Box.Show) {
                if ($form.Visible) { $form.Hide() }
                $Box.Visible = $false
                $state.step = ''; $state.putAway = $false
                return
            }
            if ([string]$Box.Step -ne $state.step) {
                $state.step = [string]$Box.Step; $state.putAway = $false
                $stop.Enabled = $true; $stop.Text = 'Stop task'; $stay.Enabled = $true; $go.Enabled = $true; $later.Enabled = $true
            }
            $asking = ($state.step -eq 'asking')
            $go.Visible = $asking; $later.Visible = $asking; $stop.Visible = -not $asking
            if ($line.Text -ne [string]$Box.Line) { $line.Text = [string]$Box.Line }
            $to = [long]$Box.CountdownTo
            if ($to -gt 0) {
                $left = [long][Math]::Ceiling(($to - [long]([datetime]::UtcNow - [datetime]'1970-01-01').TotalMilliseconds) / 1000.0)
                if ($left -lt 0) { $left = 0 }
                $count.Text = $(if ($asking) { "Starting the launcher in $left s." } else { "Going to sleep in $left s. Move the mouse or press a key to stay awake." })
                $stay.Visible = -not $asking
            } else { $count.Text = ''; $stay.Visible = $false }
            if (-not $state.putAway -and -not $form.Visible) { $form.Show() }
            $Box.Visible = [bool]$form.Visible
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

function Start-PantheonUpdaterPanel {
    # Starts the window's thread (the window itself stays hidden until Box.Show is set). Returns
    # @{ Box; Shell; Runspace; Handle } or throws when it did not come up.
    $box = [hashtable]::Synchronized(@{ Ready = $false; Ended = $false; Error = ''; Stop = $false; Show = $false; Visible = $false
        Step = ''; Line = ''; CountdownTo = 0L; StopPressed = $false; StayPressed = $false; GoPressed = $false; LaterPressed = $false })
    $runspace = [runspacefactory]::CreateRunspace()
    $runspace.ApartmentState = [System.Threading.ApartmentState]::STA
    $runspace.ThreadOptions = [System.Management.Automation.Runspaces.PSThreadOptions]::ReuseThread
    $runspace.Open()
    $shell = [powershell]::Create()
    $shell.Runspace = $runspace
    [void]$shell.AddScript($script:PanelScript.ToString()).AddArgument($box)
    $handle = $shell.BeginInvoke()
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while (-not $box.Ready -and -not $box.Ended -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 }
    if (-not $box.Ready) {
        $why = $(if ($box.Error) { $box.Error } else { 'it did not start in time' })
        try { $shell.Stop(); $shell.Dispose(); $runspace.Dispose() } catch { }
        throw "The update window could not start: $why"
    }
    return [pscustomobject]@{ Box = $box; Shell = $shell; Runspace = $runspace; Handle = $handle }
}

function Stop-PantheonUpdaterPanel {
    param($Panel)
    if (-not $Panel) { return }
    $Panel.Box.Stop = $true
    $deadline = [DateTime]::UtcNow.AddSeconds(3)
    while (-not $Panel.Box.Ended -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 }
    try { if (-not $Panel.Handle.IsCompleted) { $Panel.Shell.Stop() } } catch { }
    try { $Panel.Shell.Dispose(); $Panel.Runspace.Dispose() } catch { }
}

Export-ModuleMember -Function Start-PantheonUpdaterPanel, Stop-PantheonUpdaterPanel
