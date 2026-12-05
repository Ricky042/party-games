import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { botOf } from '../bots'
import { runGame } from '../runGame'
import { Net, PARAMS, SHAPES, randomWeights } from '../../../utils/dc/ml/net'
import { netBot, netChooser, walkAnswer, type Step } from '../../../utils/dc/ml/netBot'
import { CARD_IDS, KIND } from '../../../utils/dc/ml/encode'
import { dcCard } from '../../../data/dcCards'
import type { DcState } from '../../../types/dc'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import type { Row } from '../pool'
import { RANDOM } from '../policies/random'
import { playActors } from './actors'
import { eloOf, pooled, shareOf, sprtCells, summarize } from './evalStats'
import { ShardWriter } from './shard'
import { heroStyles, styleMd, styleOf } from './style'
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
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 2, seed: 2, from: 0, to: 2, bots: [], netSeed: 4, moveCap: 40000, out: join(dir, 't') })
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

/** A shard's header and a column of it. */
function readShard(path: string) {
  const raw = readFileSync(path)
  const hlen = raw.readUInt32LE(4)
  const head = JSON.parse(raw.subarray(8, 8 + hlen).toString())
  const col = (name: string): number[] => {
    const c = head.cols.find((x: { name: string }) => x.name === name)
    const buf = raw.buffer.slice(raw.byteOffset + 8 + hlen + c.offset, raw.byteOffset + 8 + hlen + c.offset + c.bytes)
    return Array.from(c.dtype === 'f4' ? new Float32Array(buf) : c.dtype === 'u2' ? new Uint16Array(buf) : c.dtype === 'u4' ? new Uint32Array(buf) : new Uint8Array(buf))
  }
  return { head, col }
}

describe('War of Light ML league actors', () => {
  it('a line-up: only the learner is recorded, and a stalled game is kept with every share 0', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const w = randomWeights(6)
      const flat = new Float32Array(PARAMS)
      let at = 0
      for (const [name] of SHAPES) { flat.set(w[name], at); at += w[name].length }
      const snap = join(dir, 'snap.bin')
      writeFileSync(snap, Buffer.from(flat.buffer))
      const lineup = ['learner', 'hard', `net:${snap},sample=1,as=snap`]
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 3, seed: 8, from: 0, to: 2, bots: lineup, lineup, netSeed: 4, moveCap: 60, out: join(dir, 't'), meta: { iter: 3, temp: 1 } })
      expect(row.lines.map(l => [...l.b].sort())).toEqual([['hard', 'learner', 'snap'], ['hard', 'learner', 'snap']])
      expect(row.lines.map(l => l.end)).toEqual(['stall', 'stall'])
      expect(row.issues).toEqual({ moveCap: 2 })
      expect(row.learnerSeats).toBe(2)
      const { head, col } = readShard(row.files[0])
      expect([head.n, head.iter, head.temp]).toEqual([row.decisions, 3, 1])
      expect(new Set(col('end'))).toEqual(new Set([1]))
      expect(col('value').every(x => x === 0)).toBe(true)
      // one seat of each game recorded: the learner's, which moves round the table; its decisions in the order made
      const turn = col('turn'), game = col('game'), seat = col('seat')
      expect(new Set(game.map((g, i) => `${g}:${seat[i]}`)).size).toBe(2)
      for (let i = 1; i < head.n; i++) if (game[i] === game[i - 1]) expect(turn[i]).toBeGreaterThanOrEqual(turn[i - 1])
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
  it('an answer given up on says how many decisions it voids, and the shard forgets them', () => {
    let room: DcState | null = null
    runGame({ set: 'wol', players: 2, seed: 1, game: 0, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 20, onState: st => { room ??= st } })
    const st = room as unknown as DcState
    const steps: Step[] = []
    let voided = 0
    const pid = st.seatOrder[0]
    const cards = [st.players[pid].hand[0], st.lineUp.find(Boolean)!]
    // two cards offered, three asked for: one real choice (the other pick is forced), then nothing left
    const a = walkAnswer(st, pid, { kind: 'choose', cardId: 'punch', by: pid, text: '', cards, min: 3, max: 3, counts: [3] }, mulberry32(1),
      netChooser(new Net(randomWeights(1)), { record: s => steps.push(s) }), n => { voided += n })
    expect(a.cards.length).toBeLessThanOrEqual(2)
    expect(steps.length).toBe(1)
    expect(voided).toBe(1)
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const w = new ShardWriter(join(dir, 't'))
      for (let i = 0; i < 3; i++) w.add(steps[0].d, 0, -1, pid)
      w.unrecord(voided)
      w.endGame(st.seatOrder, () => 0.5)
      expect(readShard(w.flush()!).head.n).toBe(2)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
})

describe('War of Light ML who chose, and the nudges', () => {
  it('the shards keep who chose each decision and what was added to each option', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const steps: Step[] = []
      runGame({ set: 'wol', players: 2, seed: 4, game: 0, bots: netBot(new Net(randomWeights(1)), { record: s => steps.push(s) }), roundTripEvery: 0, keepLog: false, moveCap: 30 })
      const [a, b] = steps
      const w = new ShardWriter(join(dir, 't'))
      const nudge = Float64Array.from(b.d.options, (_, i) => i / 4)
      w.add(a.d, 0, -1, 'p1')
      w.add(b.d, 1, -2, 'p1', 1, nudge)
      w.add(a.d, 0, -1, 'p1', 2)
      w.endGame(['p1', 'p2'], () => 0.5)
      const { head, col } = readShard(w.flush()!)
      expect(head.n).toBe(3)
      expect(col('src')).toEqual([0, 1, 2])
      expect(col('optBias')).toEqual([...a.d.options.map(() => 0), ...nudge, ...a.d.options.map(() => 0)])
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
  it("a plan's style nudges the learner's buys, and only the nudged decisions carry it", () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 2, seed: 8, from: 0, to: 1, bots: ['learner', 'hard'], lineup: ['learner', 'hard'], netSeed: 4, moveCap: 600, style: 'colour:red', out: join(dir, 't') })
      const { head, col } = readShard(row.files[0])
      const bias = col('optBias'), kind = col('optKind')
      expect(head.n).toBe(row.decisions)
      expect(bias.some(x => x > 0)).toBe(true)
      const buys: number[] = [KIND.buyLineUp, KIND.buySv, KIND.buyKick, KIND.buyCryptOwn, KIND.buyCryptFoe]
      const c1 = col('optC1')
      bias.forEach((x, i) => expect(x).toBe(buys.includes(kind[i]) && dcCard(CARD_IDS[c1[i]]).wl?.colour === 'red' ? 1.5 : 0))
      expect(new Set(col('src'))).toEqual(new Set([0]))
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
})

describe('War of Light ML play style', () => {
  it("counts a bot's seats and sets them beside the field's", () => {
    const seat = (b: string, called: number) => ({ b, h: 'x', w: 0, vp: 0, vb: 2, sv: 0, bt: 2, tr: 1, pos: 0, own: ['weakness', 'x'],
      st: { turns: 10, peakPower: 0, peakDraws: 0, peakMoves: 0, powerTotal: 40, draws: 0, buys: [[1, 'vp', 3]] as [number, string, number][], called, conds: {} } })
    const rows: Row[] = [{ g: 0, n: 2, seed: 1, end: 'superVillains', turns: 20, moves: 100, s: [seat('cand', 4), seat('master', -1)] }]
    const a = styleOf(rows, 'cand'), b = styleOf(rows, 'master')
    expect([a.seats, a.turns, a.powerPerTurn, a.trophies, a.calledTurn, a.weaknessShare]).toEqual([1, 10, 4, 0.5, 4, 0.5])
    expect([a.calledShare, b.calledShare]).toEqual([1, 0])
    expect(a.buys).toEqual({})
    expect(styleMd(a, b, 'master')).toContain('| Power a turn | 4.00 | 4.00 |')
    const scored: Row[] = [2, 3].map(n => ({ ...rows[0], n, s: [{ ...rows[0].s[0], vp: 10 * n }, { ...rows[0].s[1], vp: 5 }] }))
    expect(styleOf(scored, 'cand').scores).toEqual({ 2: 20, 3: 30 })
    const { scores: _, ...old } = styleOf(scored, 'master')
    expect(styleMd(styleOf(scored, 'cand'), old, 'master')).toContain('| Average score, 3 players | 30.0 | – |')
    // by hero: fair share (win share x players) and score, best first
    const heroRows: Row[] = [2, 3].map(n => ({ ...rows[0], n, s: [{ ...rows[0].s[0], h: n === 2 ? 'batman' : 'cyborg', w: 1, vp: 10 * n }, { ...rows[0].s[1], vp: 5 }] }))
    const h = styleOf(heroRows, 'cand')
    expect(h.byHero).toEqual({ batman: { seats: 1, fair: 2, score: 20, buys: {} }, cyborg: { seats: 1, fair: 3, score: 30, buys: {} } })
    expect(styleMd(h, styleOf(heroRows, 'master'), 'master')).toContain('| cyborg | 1 | 3.00 | 30.0 |\n| batman | 1 | 2.00 | 20.0 |')
    // hero styles: batman all Equipment, cyborg half Equipment half Villains, so each matches the average mix by 75%
    const hs = heroStyles({ batman: { seats: 1, fair: 1, score: 0, buys: { batmobile: 2 } }, cyborg: { seats: 1, fair: 1, score: 0, buys: { batmobile: 1, bane: 1 } } })
    expect(hs.batman.shared).toBeCloseTo(0.75)
    expect(hs.cyborg.shared).toBeCloseTo(0.75)
    expect(hs.cyborg.types).toEqual({ equipment: 0.5, villain: 0.5 })
    const bought: Row[] = heroRows.map(r => ({ ...r, s: [{ ...r.s[0], st: { ...r.s[0].st!, buys: [[1, r.n === 2 ? 'batmobile' : 'bane', 2]] as [number, string, number][] } }, r.s[1]] }))
    expect(styleMd(styleOf(bought, 'cand'), styleOf(bought, 'master'), 'master')).toContain('Mean 50% shared')
  })
})

describe('War of Light ML eval stats', () => {
  it('pools the counts by their games, and the sequential test tells a stronger bot from a weaker one', () => {
    const r = mulberry32(5)
    const games = (n: number, share: number) => Array.from({ length: n }, () => (r() < share ? 1 : 0))
    const run = (elo: number) => sprtCells(new Map([2, 3, 4].map(n => [n, games(1000, shareOf(elo, n))])), 30)
    expect(run(80).verdict).toBe('accept')
    expect(run(-30).verdict).toBe('reject')
    expect(sprtCells(new Map([[2, games(100, 0.9)]]), 30).verdict).toBe('continue')
    for (const n of [2, 3, 4, 5]) expect(eloOf(shareOf(25, n), n)).toBeCloseTo(25, 6)
    const cells = [summarize(games(300, 0.5), 2), summarize(games(600, 1 / 3), 3)]
    const p = pooled(cells)
    expect(p.games).toBe(900)
    expect(p.elo).toBeCloseTo((cells[0].elo + 2 * cells[1].elo) / 3, 9)
    expect(p.eloLo).toBeLessThan(p.elo)
    expect(p.eloHi - p.eloLo).toBeLessThan(cells[1].eloHi - cells[1].eloLo)
  })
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
