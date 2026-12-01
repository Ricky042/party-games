// War of Light "az" (docs/az.md): Windows slows a process it takes for background work (power throttling, "efficiency
// mode"); a training worker opts out of it. bench.ts and the self-play runner (run.ts) both call this.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const SCRIPT = 'A:/claude-work/az/tools/throttle.ps1'

const THROTTLE_PS = `param([string]$Ids, [int]$Off = 1)
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class AzPT {
  [StructLayout(LayoutKind.Sequential)] public struct S { public uint Version; public uint ControlMask; public uint StateMask; }
  [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr OpenProcess(uint a, bool i, int pid);
  [DllImport("kernel32.dll", SetLastError=true)] public static extern bool SetProcessInformation(IntPtr h, int c, ref S s, int n);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
}
"@
$ok = 0
foreach ($id in $Ids.Split(',')) {
  $h = [AzPT]::OpenProcess(0x1200, $false, [int]$id)
  if ($h -eq [IntPtr]::Zero) { continue }
  $s = New-Object AzPT+S
  $s.Version = 1
  if ($Off -eq 1) { $s.ControlMask = 1; $s.StateMask = 0 } else { $s.ControlMask = 0; $s.StateMask = 0 }
  if ([AzPT]::SetProcessInformation($h, 4, [ref]$s, 12)) { $ok++ }
  [void][AzPT]::CloseHandle($h)
}
Write-Output $ok
`

/** Turn execution speed throttling off for these processes (Windows; elsewhere nothing is done). Returns how many took
 *  it. */
export function optOut(pids: number[]): number {
  if (process.platform !== 'win32' || !pids.length) return 0
  mkdirSync(dirname(SCRIPT), { recursive: true })
  writeFileSync(SCRIPT, THROTTLE_PS)
  const out = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Ids', pids.join(',')], { encoding: 'utf8', windowsHide: true })
  return Number(out.trim().split(/\s+/).pop())
}
