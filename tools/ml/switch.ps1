# What pause.cmd and resume.cmd run (docs/ml.md, "Leaving a run"). The current run is read from sim-out\ml\current.json
# of the repo this script is in (or of -Root).
#   pause    leaves sim-out\ml\PAUSE and the run's STOP: the league ends cleanly after the iteration or test part it is in
#   pause now   also kills it and all its game workers at once (at most the iteration under way is lost)
#   resume   takes both files away and starts the run again
param(
  [Parameter(Mandatory = $true)][ValidateSet('pause', 'resume')][string]$Do,
  [ValidateSet('', 'now')][string]$Now = '',
  [string]$Root
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'run-common.ps1')

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
$look = if ($Root) { $Root } else { $repo }
$file = Join-Path $look 'sim-out\ml\current.json'
if (-not (Test-Path $file)) { throw "no run has been started from here ($file is missing): add -Root <the run's root folder>" }
$run = Get-Content $file -Raw | ConvertFrom-Json
$sim = Join-Path $run.root 'sim-out\ml'
$dir = Join-Path $sim $run.run
$pause = Join-Path $sim 'PAUSE'
$stop = Join-Path $dir 'STOP'

if ($Do -eq 'pause') {
  New-Item -ItemType Directory -Force $dir | Out-Null
  Set-PlainText $pause "paused by pause.cmd`n"
  Set-PlainText $stop "pause.cmd`n"
  $id = Get-LeaguePid $dir
  if (-not $id) { Write-Host "$($run.run) is not running. It stays paused until resume.cmd." }
  elseif ($Now) {
    & taskkill.exe /T /F /PID $id | Out-Null
    Write-Host "$($run.run) killed (process $id and its workers). resume.cmd carries on from its last checkpoint."
  }
  else { Write-Host "$($run.run) will pause after the iteration or test part it is in (a minute or a few). 'pause.cmd now' kills it at once." }
  return
}

Remove-Item -Force -ErrorAction SilentlyContinue $pause, $stop
$id = Get-LeaguePid $dir
if ($id) {
  # it may have seen the files and be on its way out
  $status = Join-Path $dir 'status.json'
  $ending = (Test-Path $status) -and (@('paused', 'stopped') -contains (Get-Content $status -Raw | ConvertFrom-Json).state)
  if ($ending) { Wait-Process -Id $id -Timeout 60 -ErrorAction SilentlyContinue }
  if (Get-LeaguePid $dir) { Write-Host "$($run.run) is still running (process $id): the pause is taken back, it carries on."; return }
}
$starter = Join-Path $run.worktree 'tools\ml\start-run.ps1'
if (-not (Test-Path $starter)) { $starter = Join-Path $PSScriptRoot 'start-run.ps1' }
& $starter -Root $run.root -Run $run.run -Resume
