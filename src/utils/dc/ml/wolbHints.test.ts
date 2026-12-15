// Emerald Dawn's Champion hints, win-chance bar, grades and "Why?" come from its own net (decision 656).
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import type { DcState } from '../../../types/dc'
import { RANDOM } from '../bots/random'
import { legalMoves } from '../bots/moves'
import { canAct, clone, gradesOn, hintsOn } from '../core'
import { promptOf, waitingOn } from '../../dcLogic'
import { syncWlPool } from '../wolPatch'
import { adviseTurn } from './advice'
import { gradeTurnMove } from './grades'
import { fitsNet, netSetOf, publicRoom, redactFor } from './moment'
import { Net, weightsFrom } from './net'
import { winShares } from './odds'
import { whyLines } from './why'
import { powerOutlook, turnOutlook } from './search'
import { winChange } from '../../../components/dc/ChampionHint'

afterEach(() => syncWlPool(null))

/** Emerald Dawn rooms some turns into random games. */
function rooms(n: number, players = 3): DcState[] {
  const out: DcState[] = []
  for (let g = 0; out.length < n && g < n * 3; g++) {
    let k = 0
    runGame({ set: 'wol', players: players + (g % 3), seed: 41, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 500, setup: { balanced: true },
      onState: s => { if (out.length < n && s.phase === 'playing' && s.turn && ++k % 23 === 0 && k <= 23 * 2) out.push(clone(s)) } })
  }
  return out
}

const net = () => {
  const b = readFileSync('src/data/ml/wolbChampion.bin')
  return new Net(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
}

describe('Emerald Dawn Champion hints', () => {
  const sample = rooms(8)
  it('go to Emerald Dawn\'s own net, never War of Light\'s', () => {
    const st = sample[0]
    expect(st.wlPool).toBe('balanced')
    expect(netSetOf(st)).toBe('wolb')
    expect(fitsNet(st, 'wol')).toBe(false)
    expect(netSetOf({ ...st, wlPool: undefined })).toBe('wol')
    expect(hintsOn({ ...st, champHints: true })).toBe(true)
    expect(gradesOn({ ...st, champGrades: true })).toBe(true)
    expect(hintsOn({ ...st, wlPool: 'forge', champHints: true })).toBe(false)
  })
  it('hide which villains wait in the hidden pool: two rooms that differ only there redact the same', () => {
    let checked = 0
    for (const st of sample) {
      const pool = st.wlbSvPool ?? []
      const from = st.svFaceUp ? 1 : 0
      if (!pool.length || st.superVillains.length <= from) continue
      const other = clone(st)
      // swap a face-down villain with one from the pool
      const [a, b] = [other.superVillains[from], other.wlbSvPool![0]]
      other.superVillains[from] = b
      other.wlbSvPool![0] = a
      const me = st.seatOrder[0]
      expect(redactFor(other, me)).toEqual(redactFor(st, me))
      expect(publicRoom(other)).toEqual(publicRoom(st))
      expect(redactFor(st, me).wlbSvPool).toHaveLength(pool.length)
      checked++
    }
    expect(checked).toBeGreaterThan(0)
  })
  it('advise, guess the odds, grade and explain on Emerald Dawn rooms with the shipped champion', () => {
    const champ = net()
    let advised = 0
    for (const st of sample) {
      syncWlPool(st)
      const shares = winShares(champ, publicRoom(st))
      expect(shares).not.toBeNull()
      expect(shares!.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 3)
      const me = st.turn?.pid
      if (!me) continue
      const red = redactFor(st, me)
      if (promptOf(red, me) || waitingOn(red).length || !canAct(red, me)) continue
      const a = adviseTurn(champ, red, me)
      if (!a) continue
      expect(a.rows.length).toBeGreaterThan(0)
      for (const r of a.rows) expect(r.p).toBeGreaterThanOrEqual(0)
      expect(a.win).toBeGreaterThan(0)
      const moves = legalMoves(red, me)
      const lines = whyLines(champ, red, me, moves.slice(0, 3))
      expect(lines).toHaveLength(Math.min(3, moves.length))
      const g = gradeTurnMove(champ, red, me, moves[0], undefined, { worlds: 2, minWorlds: 1, budgetMs: 2000 })
      if (g) expect(typeof g.kind).toBe('string')
      advised++
    }
    expect(advised).toBeGreaterThan(0)
  }, 120_000)
})

describe('the hints\' win change (decision 657)', () => {
  it('gives each move the seat\'s chance at the turn\'s end beside its Power, the same Power powerOutlook gives', () => {
    const champ = net()
    let checked = 0
    for (const st of rooms(6)) {
      syncWlPool(st)
      const me = st.turn?.pid
      if (!me) continue
      const red = redactFor(st, me)
      if (promptOf(red, me) || waitingOn(red).length || !canAct(red, me)) continue
      const moves = legalMoves(red, me).slice(0, 3)
      const got = turnOutlook(champ, red, me, moves, { worlds: 2, minWorlds: 2 })
      expect(got.map(x => x?.power ?? null)).toEqual(powerOutlook(champ, red, me, moves, { worlds: 2, minWorlds: 2 }))
      for (const x of got) if (x) { expect(x.win).toBeGreaterThanOrEqual(0); expect(x.win).toBeLessThanOrEqual(1) }
      checked++
    }
    expect(checked).toBeGreaterThan(0)
  }, 120_000)
  it('reads as whole points with an arrow', () => {
    expect(winChange(0.034)).toBe('▲3%')
    expect(winChange(-0.021)).toBe('▼2%')
    expect(winChange(0.004)).toBe('±0%')
  })
})
