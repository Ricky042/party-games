# The Windows scheduled task that keeps a War of Light run going after reboots and crashes (docs/ml.md, "The
# caretaker"): "pythonw -m wolml.caretaker --once" at logon and every 10 minutes, as the signed-in user, never elevated.
# Registering it is the user's call: ask first.
#   powershell -File tools\ml\caretaker-task.ps1 -Show -Root <dir>        what would be registered; changes nothing
#   powershell -File tools\ml\caretaker-task.ps1 -Register -Root <dir>
#   powershell -File tools\ml\caretaker-task.ps1 -Unregister
# The code it runs is that of the repo this script is in: register it from the training worktree. ASCII only.
param(
  [switch]$Show,
  [switch]$Register,
  [switch]$Unregister,
  [string]$Root
)
$ErrorActionPreference = 'Stop'
$name = 'War of Light caretaker'

if (@($Show, $Register, $Unregister | Where-Object { $_ }).Count -ne 1) { throw 'give one of -Show, -Register, -Unregister' }
if ($Unregister) {
  if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $name -Confirm:$false
    Write-Host "'$name' removed. A run that is going carries on."
  }
  else { Write-Host "'$name' is not registered." }
  return
}
if (-not $Root) { throw 'which folder holds the runs: -Root <dir>' }

$worktree = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
$ml = Join-Path $worktree 'ml'
$Root = (Resolve-Path $Root).Path.TrimEnd('\')
$venv = $null
foreach ($line in Get-Content (Join-Path $ml 'env.sh')) {
  if ($line -match '^\s*export\s+UV_PROJECT_ENVIRONMENT=(.*)$') { $venv = $Matches[1].Trim().Trim('"') }
}
if (-not $venv) { throw 'ml\env.sh says nowhere UV_PROJECT_ENVIRONMENT' }
# the interpreter the environment was made from: the environment's own pythonw.exe starts a console python, with a window
$cfg = Join-Path $venv 'pyvenv.cfg'
if (-not (Test-Path $cfg)) { throw "no Python environment at $venv (docs/ml.md: uv sync from ml\)" }
$base = Get-Content $cfg | ForEach-Object { if ($_ -match '^home\s*=\s*(.+)$') { $Matches[1].Trim() } } | Select-Object -First 1
$pythonw = Join-Path $base 'pythonw.exe'
if (-not (Test-Path $pythonw)) { throw "no pythonw.exe at $base" }

$action = New-ScheduledTaskAction -Execute $pythonw -Argument "-m wolml.caretaker --root `"$Root`" --once" -WorkingDirectory $ml
$user = "$env:USERDOMAIN\$env:USERNAME"
$triggers = @(
  (New-ScheduledTaskTrigger -AtLogOn -User $user),
  (New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 10))
)
# priority 4 is normal: a task's default is below normal, which the league and its games would inherit
$settings = New-ScheduledTaskSettingsSet -Priority 4 -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30) `
  -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

if ($Show) {
  Write-Host "task: $name"
  Write-Host "runs: $($action.Execute) $($action.Arguments)"
  Write-Host "in: $($action.WorkingDirectory)"
  Write-Host "when: at logon of $user, and every $($triggers[1].Repetition.Interval) from then on"
  Write-Host "priority $($settings.Priority), instances $($settings.MultipleInstances), time limit $($settings.ExecutionTimeLimit), run level $($principal.RunLevel), logon $($principal.LogonType)"
  Write-Host 'nothing was registered'
  return
}
Register-ScheduledTask -TaskName $name -Action $action -Trigger $triggers -Settings $settings -Principal $principal `
  -Description 'Keeps the War of Light training run going (docs/ml.md in the repo).' -Force | Out-Null
Write-Host "'$name' registered. First call within a minute; its log is $Root\sim-out\ml\caretaker.log."
Write-Host "Check after its first restart of a run that the league is still alive 40 minutes later (the task's time limit)."
