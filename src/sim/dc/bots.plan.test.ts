import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { PAIR_KEYS } from '../../utils/dc/bots/expert'
import { playTask } from './pool'

const strip = (rows: ReturnType<typeof playTask>) => rows.map(r => ({ ...r, s: r.s.map(({ b: _b, ...s }) => s) }))

describe('plan options on the expert', () => {
  it('a plan at bias 0 with no commitments plays exactly as the plain bot', () => {
    const base = { set: 'wol' as const, players: 4, seed: 21, from: 0, to: 3 }
    const a = playTask({ ...base, bots: ['x:m=shipped,n=6,as=A'] })
    const b = playTask({ ...base, bots: ['x:m=shipped,n=6,pl=dredge,pb=0,pcx=0,as=A'] })
    expect(strip(b)).toEqual(strip(a))
  }, 120_000)
  it('whole-game commitments are recorded on the seats that made them', () => {
    const rows = playTask({ set: 'wol', players: 4, seed: 22, from: 0, to: 3, bots: ['x:m=shipped,n=6,pcx=1,pcs=red,as=A'] })
    for (const r of rows) for (const s of r.s) expect(s.pc).toBe('red')
  }, 120_000)
})

const sha = (rows: ReturnType<typeof playTask>) => createHash('sha1').update(JSON.stringify(rows.map(r => ({ ...r, s: r.s.map(({ b: _b, ...s }) => s), ...(r.d ? { d: r.d.map(({ p: _p, g: _g, ...d }) => d) } : {}) })))).digest('hex')
const GOLDEN: Record<string, string> = { 'shipped:4': '82d8a06c6625da87d8fb18ce832f624c3fd0f1d1', 'shipped:5': 'f6b5f508c0f4c42e33f2b107653fd0b7a1e7d75b', 'master:4': '8c24ec621a249310b00d9ec60f87b399ead9a708', 'master:5': 'a3b84df8cf1f56dd7633c0ab6fb437ade4a7ac8c' }
describe("golden play (play changes only on purpose: re-set for the bots' deck knowledge, decision 458)", () => {
  for (const [name, spec] of [['shipped', 'x:m=shipped,n=6,as=A'], ['master', 'x:m=src/utils/dc/bots/tuned/wolMaster.json,n=6,as=A']] as const) {
    for (const players of [4, 5]) {
      it(`${name} at ${players} players`, () => {
        const rows = playTask({ set: 'wol', players, seed: 31 + players, from: 0, to: 3, bots: [spec] })
        expect(sha(rows)).toBe(GOLDEN[`${name}:${players}`])
      }, 240_000)
    }
  }
})

describe('pair weights on the expert', () => {
  const base = { set: 'wol' as const, players: 4, seed: 41, from: 0, to: 2 }
  const withPairs = (pairs: Record<string, number>, name: string) => {
    const file = join(tmpdir(), `pairs-${process.pid}-${name}.json`)
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync('src/utils/dc/bots/tuned/wolExpert.json', 'utf8')), pairs }))
    return file
  }
  it('a model with no pairs, empty pairs, or every pair 0 plays the same rows', () => {
    const a = playTask({ ...base, bots: ['x:m=shipped,n=6,as=A'] })
    for (const [name, pairs] of [['empty', {}], ['zero', Object.fromEntries(PAIR_KEYS.map(k => [k, 0]))]] as const) {
      const b = playTask({ ...base, bots: [`x:m=${withPairs(pairs, name)},n=6,as=A`] })
      expect(strip(b)).toEqual(strip(a))
    }
  }, 240_000)
  it('the same exploring task twice gives the same rows, with their pair features', () => {
    const t = { ...base, to: 1, bots: ['x:m=shipped,n=6,eps=0.5,as=A'] }
    const a = playTask(t), b = playTask(t)
    expect(b).toEqual(a)
    const ds = a.flatMap(r => r.d ?? [])
    expect(ds.length).toBeGreaterThan(0)
    for (const d of ds) expect(d.g).toHaveLength(8)
  }, 240_000)
})
