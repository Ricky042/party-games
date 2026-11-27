import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { botOf } from '../bots'
import { runGame } from '../runGame'
import { Net, randomWeights } from '../../../utils/dc/ml/net'
import { netChooser, type Step } from '../../../utils/dc/ml/netBot'
import { playActors } from './actors'
import { eloOf, summarize } from './evalStats'
import { teacherBot, type TeacherStats } from './teacher'

describe('War of Light ML teacher (Master labels the net\'s decisions)', () => {
  it('plays exactly Master\'s game and labels every decision it walks', () => {
    const master = botOf('master', 'wol')
    const steps: Step[] = []
    const stats: TeacherStats = { labelled: 0, dropped: 0, studentActs: 0 }
    const play = (bots: Parameters<typeof runGame>[0]['bots']) => runGame({ set: 'wol', players: 2, seed: 3, game: 1, bots, setup: { draft: false }, roundTripEvery: 0, keepLog: false, answerFirst: 0 })
    const a = play(master)
    const b = play(teacherBot(master, { record: s => steps.push(s), stats }))
    expect([b.moves, b.winners, b.scores]).toEqual([a.moves, a.winners, a.scores])
    expect(stats.dropped).toBe(0)
    expect(steps.length).toBe(stats.labelled)
    expect(steps.length).toBeGreaterThan(100)
    for (const s of steps) {
      expect(s.d.options.length).toBeGreaterThan(1)
      expect(s.chosen).toBeLessThan(s.d.options.length)
    }
  }, 120_000)
  it('with a student (DAgger) the student acts on some decisions and the game still ends cleanly', () => {
    const stats: TeacherStats = { labelled: 0, dropped: 0, studentActs: 0 }
    const bot = teacherBot(botOf('master', 'wol'), { record: () => {}, stats, student: netChooser(new Net(randomWeights(2))), beta: 0.8 })
    const r = runGame({ set: 'wol', players: 3, seed: 5, game: 0, bots: bot, setup: { draft: false }, roundTripEvery: 5, keepLog: false, answerFirst: 0 })
    expect(r.issues.map(i => i.kind)).toEqual([])
    expect(stats.studentActs).toBeGreaterThan(10)
    expect(stats.studentActs).toBeLessThan(stats.labelled)
  }, 120_000)
})

describe('War of Light ML shards', () => {
  it('a shard\'s columns hold every decision, card and option the actor made', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 2, seed: 2, from: 0, to: 2, bots: [], netSeed: 4, out: join(dir, 't') })
      expect(row.issues).toEqual({})
      const files = readdirSync(dir)
      expect(files.length).toBe(1)
      const raw = readFileSync(join(dir, files[0]))
      expect(raw.subarray(0, 4).toString()).toBe('WLS1')
      const hlen = raw.readUInt32LE(4)
      const head = JSON.parse(raw.subarray(8, 8 + hlen).toString())
      expect((8 + hlen) % 16).toBe(0)
      const col = (name: string) => head.cols.find((c: { name: string }) => c.name === name)
      const u16 = (name: string) => { const c = col(name); return new Uint16Array(raw.buffer.slice(raw.byteOffset + 8 + hlen + c.offset, raw.byteOffset + 8 + hlen + c.offset + c.bytes)) }
      expect(head.n).toBe(row.decisions)
      expect(u16('nTok').reduce((a, b) => a + b, 0)).toBe(head.t)
      expect(u16('nOpt').reduce((a, b) => a + b, 0)).toBe(head.o)
      const nOpt = u16('nOpt'), label = u16('label')
      for (let i = 0; i < head.n; i++) expect(label[i]).toBeLessThan(nOpt[i])
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
})

describe('War of Light ML eval stats', () => {
  it('a fair seat reads 0 Elo at every count, and the 2p Elo is the usual one', () => {
    for (const n of [2, 3, 4, 5]) expect(eloOf(1 / n, n)).toBeCloseTo(0, 6)
    expect(eloOf(0.75, 2)).toBeCloseTo(190.85, 1)
    // half the share of a 3p game's other two seats each: −120 Elo
    expect(eloOf(0.2, 3)).toBeCloseTo(400 * Math.log10(0.5), 6)
  })
  it('the edge, its interval and the Elo interval', () => {
    const shares = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0.5, 0.5, 0]
    const c = summarize(shares, 3)
    expect(c.share).toBeCloseTo(4 / 12, 9)
    expect(c.edge).toBeCloseTo(0, 9)
    expect(c.ci).toBeGreaterThan(0.2)
    expect(c.eloLo).toBeLessThan(0)
    expect(c.eloHi).toBeGreaterThan(0)
  })
})
