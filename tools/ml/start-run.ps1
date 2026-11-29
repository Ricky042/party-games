# The only way a War of Light training run is launched, by a person or by the caretaker (docs/ml.md, "Leaving a run").
# The code run is that of the repo this script is in; the run's files are in <Root>\sim-out\ml\<Run>.
#   powershell -File tools\ml\start-run.ps1 -Root <dir> -Run ppo5 -Letter F -Init <weights.bin> [-Config wolml/configs/x.json]
#   powershell -File tools\ml\start-run.ps1 -Root <dir> -Run ppo5 -Resume [-Rebundle]
# -Init and -Config may be relative to where you are, or to ml\. The league runs hidden, logging to league.log and
# league.err in the run's folder; pid.txt holds its process id and sim-out\ml\current.json says which run is current.
param(
  [Parameter(Mandatory = $true)][string]$Root,
  [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Run,
  [ValidatePattern('^[A-Za-z]*$')][string]$Letter,
  [string]$Init,
  [string]$Config,
  [switch]$Resume,
  [switch]$Rebundle
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'run-common.ps1')

$worktree = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path.TrimEnd('\')
$ml = Join-Path $worktree 'ml'
$Root = (Resolve-Path $Root).Path.TrimEnd('\')
$sim = Join-Path $Root 'sim-out\ml'
$dir = Join-Path $sim $Run
$state = Join-Path $dir 'state.json'

function Find-InputFile([string]$Path) {
  if (Test-Path $Path -PathType Leaf) { return (Resolve-Path $Path).Path }
  $inMl = Join-Path $ml $Path
  if (Test-Path $inMl -PathType Leaf) { return (Resolve-Path $inMl).Path }
  throw "no such file: $Path"
}

if ($Resume) {
  if (-not (Test-Path $state)) { throw "$dir has no state.json: there is no run to resume" }
} else {
  if (Test-Path $state) { throw "$dir already holds a run: use -Resume" }
  if (-not $Init) { throw 'a new run needs -Init <weights.bin>' }
}

# one league at a time: this run, or whichever is current under the same root
$current = Join-Path $sim 'current.json'
$others = @($dir)
if (Test-Path $current) { $others += Join-Path $sim ((Get-Content $current -Raw | ConvertFrom-Json).run) }
foreach ($d in $others) {
  $alive = Get-LeaguePid $d
  if ($alive) { throw "a league is already running (process $alive, $d): pause it first" }
}
# one started from anywhere else on this machine (its lock, wolml\procs.py): said now, before the pointers below change
$held = $null
if ([Threading.Mutex]::TryOpenExisting('Global\WolLeague', [ref]$held)) {
  $held.Dispose()
  throw 'a league is already running on this machine: pause it first (tools\ml\pause.cmd in its folder)'
}

# the Python and cache variables of ml\env.sh
foreach ($line in Get-Content (Join-Path $ml 'env.sh')) {
  if ($line -match '^\s*export\s+([A-Za-z_][A-Za-z0-9_]*)=(.*)$') { Set-Item -Path "env:$($Matches[1])" -Value $Matches[2].Trim().Trim('"') }
}
$env:PYTHONUTF8 = '1'
$python = Join-Path $env:UV_PROJECT_ENVIRONMENT 'Scripts\python.exe'
if (-not (Test-Path $python)) { throw "no Python at $python (docs/ml.md: uv sync from ml\)" }

$pass = @('-m', 'wolml.league', '--run', $Run, '--root', "`"$Root`"")
if ($Letter) { $pass += @('--letter', $Letter) }
if (-not $Resume) {
  $pass += @('--init', "`"$(Find-InputFile $Init)`"")
  if ($Config) { $pass += @('--config', "`"$(Find-InputFile $Config)`"") }
}
if ($Rebundle) { $pass += '--rebundle' }

New-Item -ItemType Directory -Force $dir | Out-Null
$log = Join-Path $dir 'league.log'
$err = Join-Path $dir 'league.err'
foreach ($f in @($log, $err)) { if ((Test-Path $f) -and (Get-Item $f).Length -gt 50MB) { Move-Item -Force $f "$f.1" } }
if (Test-Path (Join-Path $sim 'PAUSE')) { Write-Warning "$sim\PAUSE is there: the league will pause at once (tools\ml\resume.cmd)" }
if (Test-Path (Join-Path $dir 'STOP')) { Write-Warning "$dir\STOP is there: the league will stop at once (tools\ml\resume.cmd)" }

# Start-Process, never Win32_Process.Create: started that way Windows keeps the game workers on the efficiency cores
$command = "cd /d `"$ml`" && `"$python`" $($pass -join ' ') >> `"$log`" 2>> `"$err`""
$p = Start-Process -FilePath 'cmd.exe' -ArgumentList "/c `"$command`"" -WindowStyle Hidden -PassThru
Set-PlainText (Join-Path $dir 'pid.txt') "$($p.Id)"

if (-not $Letter -and (Test-Path $state)) { $Letter = (Get-Content $state -Raw | ConvertFrom-Json).letter }
$json = [ordered]@{ run = $Run; letter = "$Letter"; worktree = $worktree; root = $Root } | ConvertTo-Json
Set-PlainText $current $json
# a copy beside the code too, so pause.cmd and resume.cmd find the run from either folder
if ($worktree -ne $Root) {
  $mine = Join-Path $worktree 'sim-out\ml'
  New-Item -ItemType Directory -Force $mine | Out-Null
  Set-PlainText (Join-Path $mine 'current.json') $json
}
Write-Host "$Run started (process $($p.Id)). Log: $log"
