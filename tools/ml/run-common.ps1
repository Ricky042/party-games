# Shared by start-run.ps1 and switch.ps1 (docs/ml.md, "Leaving a run"). Windows PowerShell 5.1 or later; ASCII only.

# The process id in a run's pid.txt if that process is still its league, else $null (ids are reused by Windows, so the
# command line is checked).
function Get-LeaguePid([string]$RunDir) {
  $file = Join-Path $RunDir 'pid.txt'
  if (-not (Test-Path $file)) { return $null }
  $id = 0
  if (-not [int]::TryParse((Get-Content $file -Raw).Trim(), [ref]$id)) { return $null }
  $p = Get-CimInstance Win32_Process -Filter "ProcessId = $id"
  $name = Split-Path $RunDir -Leaf
  if ($p -and $p.CommandLine -match ('wolml\.league .*--run "?' + [regex]::Escape($name) + '"?(\s|$)')) { return $id }
  return $null
}

# UTF-8 without a byte order mark: Python reads these files.
function Set-PlainText([string]$Path, [string]$Text) {
  [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding $false))
}
