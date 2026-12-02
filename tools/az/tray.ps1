# Tray light for War of Light "az" training (docs/az.md): a small icon near the clock that shows whether training is
# running on this PC. Green = training now, amber = waiting for the PC to be free / paused, red = needs you,
# grey = off. Hover for details; right-click for the menu. Start it with tools\az\tray.cmd.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$home_ = 'A:\claude-work\az'
$az = Join-Path $PSScriptRoot 'az.cmd'
$mutex = New-Object System.Threading.Mutex($false, 'Global\WolAzTray')
if (-not $mutex.WaitOne(0)) { exit }

function New-Dot($color) {
    $bmp = New-Object System.Drawing.Bitmap 32, 32
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.FillEllipse((New-Object System.Drawing.SolidBrush $color), 3, 3, 26, 26)
    $g.DrawEllipse((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(160, 0, 0, 0)), 2), 3, 3, 26, 26)
    $g.Dispose()
    [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
}
$icons = @{
    green = New-Dot ([System.Drawing.Color]::FromArgb(46, 204, 113))
    amber = New-Dot ([System.Drawing.Color]::FromArgb(243, 156, 18))
    red   = New-Dot ([System.Drawing.Color]::FromArgb(231, 76, 60))
    grey  = New-Dot ([System.Drawing.Color]::FromArgb(130, 130, 130))
}

function Read-State {
    try {
        $s = Get-Content (Join-Path $home_ 'status.json') -Raw -ErrorAction Stop | ConvertFrom-Json
        $age = ((Get-Date) - [datetime]::ParseExact($s.at, 'yyyy-MM-dd HH:mm:ss', $null)).TotalSeconds
        if ($age -gt 200) { return @{ key = 'off'; icon = 'grey'; text = 'WoL training: off' } }
        $arms = ($s.arms | ForEach-Object { '{0} {1:N1} h' -f $_.name, $_.active }) -join ', '
        $key = switch -Wildcard ($s.headline) {
            'Running' { 'running' } 'Starting' { 'running' } 'Updating' { 'running' } 'Stopping' { 'stopping' }
            'Needs you' { 'needs' } 'Stopped' { 'off' } 'Finished' { 'done' }
            default { 'waiting' }
        }
        $icon = switch ($key) { 'running' { 'green' } 'needs' { 'red' } 'off' { 'grey' } 'done' { 'grey' } default { 'amber' } }
        $text = "WoL training: $($s.headline). $arms"
        return @{ key = $key; icon = $icon; text = $text; doing = $s.doing }
    } catch { return @{ key = 'off'; icon = 'grey'; text = 'WoL training: off' } }
}

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Visible = $true
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$tray.ContextMenuStrip = $menu
function Add-Item($label, $action) {
    $i = $menu.Items.Add($label); $i.add_Click($action) | Out-Null
}
Add-Item 'Open status page' { Start-Process notepad.exe (Join-Path $home_ 'STATUS.md') }
Add-Item 'Pause training' { Start-Process -WindowStyle Hidden cmd.exe "/c `"$az`" pause" }
Add-Item 'Resume training' { Start-Process -WindowStyle Hidden cmd.exe "/c `"$az`" resume" }
$menu.Items.Add('-') | Out-Null
Add-Item 'Close this light (training keeps going)' { $tray.Visible = $false; [System.Windows.Forms.Application]::Exit() }
$tray.add_MouseClick({ if ($_.Button -eq 'Left') { Start-Process notepad.exe (Join-Path $home_ 'STATUS.md') } })

$last = $null
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 5000
$timer.add_Tick({
    $st = Read-State
    $tray.Icon = $icons[$st.icon]
    $tray.Text = $st.text.Substring(0, [Math]::Min(63, $st.text.Length))
    if ($script:last -and $script:last -ne $st.key) {
        if ($st.key -eq 'running') { $tray.ShowBalloonTip(4000, 'War of Light training', 'Training has started on this PC.', 'Info') }
        elseif ($script:last -eq 'running') { $tray.ShowBalloonTip(4000, 'War of Light training', "Training stopped: $($st.text -replace '^WoL training: ','')", 'Info') }
    }
    $script:last = $st.key
})
$timer.Start()
$timer.Interval = 5000
$timer.GetType() | Out-Null
$timer.Enabled = $true
# first reading straight away
$st0 = Read-State; $tray.Icon = $icons[$st0.icon]; $tray.Text = $st0.text.Substring(0, [Math]::Min(63, $st0.text.Length)); $last = $st0.key
[System.Windows.Forms.Application]::Run()
$tray.Dispose(); $mutex.ReleaseMutex()
