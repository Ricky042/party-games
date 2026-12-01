// War of Light "az" (docs/az.md, S8): the loop's side of the runner, and the loop itself (ml/wolaz). The first part is
// quick. The second needs the training environment (A:\claude-work\ml-venv, torch, git) and trains a short trial for
// some minutes, so it runs only when asked, as parity.test.ts does:
//   AZ_PARITY=1 npx vitest run src/sim/dc/az/loop.test.ts     (PowerShell: $env:AZ_PARITY='1')
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseControl } from './runfiles'

const PYTHON = 'A:/claude-work/ml-venv/Scripts/python.exe'
const asked = process.env.AZ_PARITY === '1'

describe('az runner control file', () => {
  const good = { rev: 3, model: 'A:/m', snapshots: ['A:/s0'], p: 0.25, workers: 16 }
  const read = (more: object) => parseControl(JSON.stringify({ ...good, ...more }), 16)

  it('reads what the loop writes', () => {
    expect(read({})).toEqual(good)
  })

  it('keeps the workers between none and those the run was started with', () => {
    expect(read({ workers: 99 }).workers).toBe(16)
    expect(read({ workers: -1 }).workers).toBe(0)
  })

  it('refuses a half-written or wrong file', () => {
    expect(() => parseControl('{"rev": 3, "mod', 16)).toThrow()
    expect(() => parseControl('null', 16)).toThrow()
    for (const wrong of [{ rev: 1.5 }, { model: 4 }, { snapshots: 'A:/s0' }, { snapshots: [''] }, { p: 1.2 }, { p: null }, { workers: 2.5 }])
      expect(() => read(wrong)).toThrow()
  })
})

describe.skipIf(!asked)('az loop', () => {
  it('plans, builds, trains a short trial and obeys its commands', () => {
    expect(existsSync(PYTHON)).toBe(true)
    const base = existsSync('A:/claude-work/az') ? 'A:/claude-work/az' : tmpdir()
    mkdirSync(base, { recursive: true })
    const dir = mkdtempSync(join(base, 'loop-test-'))
    try {
      const r = spawnSync(PYTHON, ['-B', '-m', 'wolaz.loopchecks', resolve(dir)], { cwd: resolve('ml'), encoding: 'utf8', maxBuffer: 64e6, timeout: 1_100_000 })
      if (r.status !== 0) console.log(`${r.stdout}${r.stderr}`)
      expect(r.status).toBe(0)
      console.log(`az loop checks: ${r.stdout.trim().split('\n').pop()}`)
    } finally {
      // git marks its objects read-only, and a process just ended may still hold a file for a moment
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
    }
  }, 1_200_000)
})
