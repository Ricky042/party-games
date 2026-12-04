import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WL_COMMANDERS, WL_HEROES, WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { RANDOM } from '../../../utils/dc/bots/random'
import type { Move } from '../../../utils/dc/bots/types'
import { baseId, clone } from '../../../utils/dc/core'
import { BASE_CARD_IDS, CARD_IDS, KIND, V3_NUMS, cardIndex, optionOpt, type Opt } from '../../../utils/dc/ml/encode'
import { dcCard } from '../../../data/dcCards'
import { commanderKeys } from '../../../utils/dc/ml/features'
import { Net, randomWeights } from '../../../utils/dc/ml/net'
import { moveItems, type Item } from '../../../utils/dc/ml/netBot'
import { passiveMove } from '../../../utils/dc/ml/rules'
import { ENGINES, engineWeight } from '../../../utils/dc/ml/styles'
import { wolPassive } from '../../../utils/dc/wolPassives'
import { runGame } from '../runGame'
import { playActors } from './actors'
import { writeMeta } from './dump'
import { SITUATIONS, heroSeat, practiceForcer, practiceStart, type Practice, type Situation } from './practice'

/** A dealt room: the first state a game shows. */
function room(players: number, seed = 1, prepare?: (st: DcState) => DcState): DcState {
  let first: DcState | null = null
  runGame({ set: 'wol', players, seed, game: 0, bots: RANDOM, setup: { draft: false }, roundTripEvery: 0, keepLog: false, moveCap: 1, prepare, onState: st => { first ??= clone(st) } })
  return first!
}

describe('War of Light practice games: the deal', () => {
  it('the practice seat is where the runner seats the first bot, with the commander asked for and no commander twice', () => {
    const wanted = WL_HEROES[2].id
    for (let n = 2; n <= 5; n++) for (let g = 0; g < 10; g++) {
      const bots = Array.from({ length: n }, (_, i) => ({ ...RANDOM, name: `b${i}` }))
      const rec = runGame({ set: 'wol', players: n, seed: 6, game: g, bots, setup: { draft: false }, roundTripEvery: 0, keepLog: false, moveCap: 1, prepare: practiceStart({ kind: 'commander', p: 1, hero: wanted }, heroSeat(n, g)) })
      expect(rec.policies[heroSeat(n, g)], `${n}p game ${g}`).toBe('b0')
      expect(rec.heroes[heroSeat(n, g)]).toBe(wanted)
      expect(new Set(rec.heroes).size).toBe(n)
    }
  }, 60_000)

  it('a seat that held the commander gets the practice seat\'s own', () => {
    const dealt = room(3)
    const [a, b] = dealt.seatOrder
    const st = practiceStart({ kind: 'commander', p: 1, hero: dealt.players[b].hero }, 0)(dealt)
    expect([st.players[a].hero, st.players[b].hero]).toEqual([dealt.players[b].hero, dealt.players[a].hero])
    expect(dealt.players[a].hero).not.toBe(st.players[a].hero)
  })

  it('a situation comes right after Nekron, who stays on top', () => {
    const ids = WL_SUPER_VILLAINS.map(c => c.id)
    for (const [kind, id] of Object.entries(SITUATIONS)) {
      expect(ids).toContain(id)
      for (let seed = 1; seed <= 12; seed++) {
        const dealt = room(2, seed)
        const st = practiceStart({ kind: 'passive', p: 1, sv: kind as Situation }, 0)(dealt)
        const pile = st.superVillains.map(c => baseId(c))
        expect(pile.slice(0, 2)).toEqual(['wlSvNekron', id])
        expect(pile.length).toBe(dealt.superVillains.length)
        expect(new Set(pile).size).toBe(pile.length)
        // once Nekron is beaten and the next turned up, its passive is the one in force
        st.superVillains.shift()
        st.svFaceUp = true
        expect(wolPassive(st)).toBe(kind)
      }
    }
    expect(() => practiceStart({ kind: 'passive', p: 1, sv: 'nekron' as Situation }, 0)(room(2))).toThrow()
  }, 60_000)

  it('games of every situation play out cleanly', () => {
    for (const sv of Object.keys(SITUATIONS) as Situation[]) {
      let met = 0
      for (let g = 0; g < 5; g++) {
        const rec = runGame({ set: 'wol', players: 2 + (g % 4), seed: 21, game: g, bots: RANDOM, setup: { draft: false }, roundTripEvery: 5, keepLog: false,
          prepare: practiceStart({ kind: 'passive', p: 1, sv }, 0), onState: st => { if (wolPassive(st) === sv) met += 1 } })
        expect(rec.issues.map(i => `${sv} ${g}: ${i.kind} ${i.message}`)).toEqual([])
      }
      expect(met, sv).toBeGreaterThan(0)
    }
  }, 120_000)

  it('meta.json lists what practice rotates through', () => {
    const dir = mkdtempSync(join(tmpdir(), 'meta-'))
    try {
      writeMeta(dir)
      const m = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
      expect(m.heroes).toEqual(WL_HEROES.map(h => h.id))
      expect(m.situations).toEqual(Object.keys(SITUATIONS))
      // every commander but those that reward no keyword (Wonder Woman)
      expect(m.commanderHeroes).toEqual(WL_HEROES.filter(h => commanderKeys(h.cmd).length).map(h => h.id))
      expect(m.commanderHeroes.length).toBeGreaterThanOrEqual(WL_COMMANDERS.length - 2)
      expect(m.commanderHeroes).not.toContain('wlhWonderWoman')
      expect(m.lookAhead).toBe(true)
      expect(m.engines).toEqual(Object.keys(ENGINES))
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

describe('War of Light practice games: the forced moves', () => {
  const st = room(2)
  const pid = st.turn!.pid
  const cards = CARD_IDS.slice(1, 6)
  const buyOf = (card: string, suitsIt = 0): Item<Move> => {
    const opt: Opt = { ...optionOpt('x'), c1: cardIndex(card), num: new Float32Array(12) }
    opt.num[V3_NUMS] = suitsIt
    return { opt, it: { kind: 'buy', pid, buy: { from: 'lineUp', inst: st.lineUp[0] } } }
  }
  const play: Item<Move> = { opt: optionOpt('p'), it: { kind: 'play', pid, inst: st.players[pid].hand[0] } }
  const end: Item<Move> = { opt: optionOpt('e'), it: { kind: 'end', pid } }
  const items = [play, buyOf(cards[0]), buyOf(cards[1], 1), buyOf(cards[2], 1), end]
  /** The end of the plays (ending the turn rated highest), and the middle of them. */
  const done = [0, 1, 2, 3, 9], playing = [9, 1, 2, 3, 0]
  const never = () => { throw new Error('nothing to force: nothing drawn') }
  const move = (p: Practice, scores: number[], rng = () => 0, offered = items, state = st) => practiceForcer(p).move!(state, pid, offered, rng, scores)

  it('commander: the highest rated buy that suits it, once the net has done playing, with chance p', () => {
    const p: Practice = { kind: 'commander', p: 0.4 }
    expect(practiceForcer(p).src).toBe(1)
    expect(move(p, done)).toBe(3)
    expect(move(p, [0, 9, 2, 1, 3])).toBe(2)
    expect(move(p, done, () => 0.4)).toBeNull()
    expect(move(p, playing, never)).toBeNull()
    expect(move(p, done, never, [play, buyOf(cards[0]), end])).toBeNull()
  })

  it('opening: any buy, evenly, in the first turns only', () => {
    const p: Practice = { kind: 'opening', p: 0.7, turns: 2 }
    const draws = (a: number, b: number) => { const xs = [a, b]; return () => xs.shift()! }
    expect([move(p, done, draws(0, 0)), move(p, done, draws(0, 0.5)), move(p, done, draws(0, 0.99))]).toEqual([1, 2, 3])
    expect(move(p, done, () => 0.7)).toBeNull()
    expect(move(p, playing, never)).toBeNull()
    const at = (turnCount: number) => move(p, done, () => 0, items, { ...st, turnCount })
    expect([at(1), at(4), at(5)]).toEqual([1, 1, null])
  })

  it('user: each card of the lesson once for each time it is listed', () => {
    const f = practiceForcer({ kind: 'user', p: 1, cards: [cards[0], cards[2], cards[0]] })
    const take = (offered = items) => f.move!(st, pid, offered, () => 0, done.slice(0, offered.length))
    expect([take(), take(), take(), take()]).toEqual([3, 1, 1, null])
    expect(move({ kind: 'user', p: 0.6, cards: [cards[0]] }, done, () => 0.6)).toBeNull()
  })

  it('engine: once the net has done playing, with chance p, the buy it rates highest with the engine\'s nudge on top', () => {
    const weighing = (w: number) => CARD_IDS.find(id => id && engineWeight('madness', id) === w)!
    // items 1, 2, 3: a card that is nothing to the engine, one that feeds it, one of its own
    const offered = [play, buyOf(weighing(0)), buyOf(weighing(0.5)), buyOf(weighing(1)), end]
    const p: Practice = { kind: 'engine', p: 0.5, engine: 'madness', turns: 6 }
    const pick = (scores: number[], rng = () => 0) => move(p, scores, rng, offered)
    expect(practiceForcer(p).src).toBe(1)
    // own: score + 1.5; a feeder: score + 0.75; nothing else is ever bought, however highly rated
    expect([pick(done), pick([0, 9, 3.6, 3, 9.5]), pick([0, 9, 3.8, 3, 9.5])]).toEqual([3, 3, 2])
    expect(pick(done, () => 0.5)).toBeNull()
    expect(move({ ...p, p: 0 }, done, () => 0, offered)).toBeNull()
    expect(move(p, playing, never, offered)).toBeNull()
    expect(move(p, done, never, [play, buyOf(weighing(0)), end])).toBeNull()
    // the first `turns` turns of each seat (two here), 6 when it isn't said
    const at = (turnCount: number, q: Practice = p) => move(q, done, () => 0, offered, { ...st, turnCount })
    expect([at(1), at(12), at(13)]).toEqual([3, 3, null])
    expect([at(4, { ...p, turns: 2 }), at(5, { ...p, turns: 2 })]).toEqual([3, null])
    expect([at(12, { ...p, turns: undefined }), at(13, { ...p, turns: undefined })]).toEqual([3, null])
    expect(() => practiceForcer({ kind: 'engine', p: 1 })).toThrow(/engine/)
    expect(() => practiceForcer({ kind: 'engine', p: 1, engine: 'nope' as 'mill' })).toThrow(/engine/)
  })

  it('passive: the move the passive rules would make, wherever the plays stand', () => {
    const butcher = practiceStart({ kind: 'passive', p: 1, sv: 'butcher' }, 0)(st)
    butcher.superVillains.shift()
    butcher.svFaceUp = true
    const feed: Item<Move> = { opt: optionOpt('f'), it: { kind: 'ability', pid, key: 'pv:feed' } }
    const offered = [play, feed, end]
    expect(passiveMove(butcher, pid, offered.map(x => x.it), { feed: 'punch' })).toBe(feed.it)
    expect(move({ kind: 'passive', p: 0.5 }, [9, 0, 0], () => 0.4, offered, butcher)).toBe(1)
    expect(move({ kind: 'passive', p: 0.5 }, [9, 0, 0], () => 0.5, offered, butcher)).toBeNull()
    // no rule applies: nothing forced, nothing drawn
    expect(move({ kind: 'passive', p: 0.5 }, done, never)).toBeNull()
  })

  it('search: marked as look-ahead, one draw a turn, and nothing when there is nothing to try', () => {
    expect(() => practiceForcer({ kind: 'search', p: 1 })).toThrow(/net/)
    const net = new Net(randomWeights(3))
    const off = practiceForcer({ kind: 'search', p: 0.3 }, net)
    expect(off.src).toBe(2)
    let draws = 0
    const rng = () => { draws += 1; return 0.5 }
    const ask = (state: DcState) => off.move!(state, pid, items, rng, done)
    expect([ask(st), ask(st), ask({ ...st, turnCount: 7 })]).toEqual([null, null, null])
    expect(draws).toBe(2)
    // a turn it thinks about, with only a buy and the end to choose between: the net's own choice
    const buys = moveItems(st, pid, [{ kind: 'buy', pid, buy: { from: 'kick' } }, { kind: 'end', pid }])
    expect(buys.length).toBe(2)
    expect(practiceForcer({ kind: 'search', p: 1, worlds: 2 }, net).move!(st, pid, buys, () => 0, [1, 0])).toBeNull()
  })
})

const turnMove = (k: number) => k <= KIND.end || (k >= 13 && k <= 22)

/** A shard's column. */
function column(path: string, name: string): number[] {
  const raw = readFileSync(path)
  const hlen = raw.readUInt32LE(4)
  const c = JSON.parse(raw.subarray(8, 8 + hlen).toString()).cols.find((x: { name: string }) => x.name === name)
  const buf = raw.buffer.slice(raw.byteOffset + 8 + hlen + c.offset, raw.byteOffset + 8 + hlen + c.offset + c.bytes)
  return Array.from(c.dtype === 'f4' ? new Float32Array(buf) : c.dtype === 'u2' ? new Uint16Array(buf) : c.dtype === 'u4' ? new Uint32Array(buf) : new Uint8Array(buf))
}

describe('War of Light practice games: the actors', () => {
  it('only the practice seat has forced moves, and each is a buy that suits its commander', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const hero = WL_HEROES.find(h => h.id === 'wlhBlackHand')!.id
      // a random net seldom rates buying above playing on, so the forced buys come in few games: the seed is one where they
      // come in two (seed 12 stopped doing so when the Super-Villains changed, 2026-12-01)
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 3, seed: 5, from: 0, to: 4, bots: [], lineup: ['learner', 'learner', 'hard'], netSeed: 4, moveCap: 1500,
        practice: { kind: 'commander', p: 1, hero }, out: join(dir, 't') })
      expect(row.lines.map(l => l.p)).toEqual(Array(4).fill('commander'))
      expect(row.issues.answerRefused ?? 0).toBe(0)
      const file = row.files[0]
      const src = column(file, 'src'), seat = column(file, 'seat'), game = column(file, 'game'), label = column(file, 'label'), nOpt = column(file, 'nOpt')
      const num = column(file, 'optNum'), K = num.length / nOpt.reduce((a, b) => a + b, 0)
      let o = 0, forced = 0
      src.forEach((s, i) => {
        if (s) {
          forced += 1
          expect(s).toBe(1)
          expect(num[(o + label[i]) * K + V3_NUMS]).toBe(1)
        }
        o += nOpt[i]
      })
      expect(forced).toBeGreaterThan(0)
      // one seat a game has them: the practice seat, which moves round the table
      const seats = new Map<number, Set<number>>()
      src.forEach((s, i) => { if (s) (seats.get(game[i]) ?? seats.set(game[i], new Set()).get(game[i])!).add(seat[i]) })
      for (const x of seats.values()) expect(x.size).toBe(1)
      expect(new Set([...seats.values()].map(x => [...x][0])).size).toBeGreaterThan(1)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)

  it('engine practice forces only the practice seat, into buys the engine has a use for, and says which engine', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      // 40 turns a seat, not the run's 6: a random net mostly ends a turn with cards left to play, so it is seldom done
      const row = playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 3, seed: 12, from: 0, to: 4, bots: [], lineup: ['learner', 'learner', 'hard'], netSeed: 4, moveCap: 1500,
        practice: { kind: 'engine', p: 1, engine: 'madness', turns: 40 }, out: join(dir, 't') })
      expect(row.lines.map(l => [l.p, l.e])).toEqual(Array(4).fill(['engine', 'madness']))
      expect(row.issues.answerRefused ?? 0).toBe(0)
      const file = row.files[0]
      const src = column(file, 'src'), seat = column(file, 'seat'), game = column(file, 'game'), turn = column(file, 'turn'), label = column(file, 'label'), nOpt = column(file, 'nOpt')
      const kind = column(file, 'optKind'), card = column(file, 'optC1'), bias = column(file, 'optBias')
      const buys: number[] = [KIND.buyLineUp, KIND.buySv, KIND.buyKick, KIND.buyCryptOwn, KIND.buyCryptFoe]
      const seats = new Map<number, Set<number>>()
      let o = 0, forced = 0
      src.forEach((s, i) => {
        if (s) {
          forced += 1
          expect(s).toBe(1)
          expect(buys).toContain(kind[o + label[i]])
          expect(engineWeight('madness', CARD_IDS[card[o + label[i]]])).toBeGreaterThan(0)
          expect(turn[i]).toBeLessThanOrEqual(40 * 3)
          ;(seats.get(game[i]) ?? seats.set(game[i], new Set()).get(game[i])!).add(seat[i])
        }
        o += nOpt[i]
      })
      expect(forced).toBeGreaterThan(0)
      for (const x of seats.values()) expect(x.size).toBe(1)
      expect(new Set([...seats.values()].map(x => [...x][0])).size).toBeGreaterThan(1)
      // forced, never nudged: nothing of the engine is in what the net's odds are recorded with
      expect(bias.some(x => x !== 0)).toBe(false)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)

  it('look-ahead records its moves as src 2, only for turn moves of the practice seat', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wls-'))
    try {
      const play = (name: string) => playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 3, seed: 12, from: 0, to: 2, bots: [], lineup: ['learner', 'learner', 'hard'], netSeed: 4, moveCap: 600,
        practice: { kind: 'search', p: 0.5, worlds: 2, top: 2, most: 3 }, out: join(dir, name) })
      const row = play('a')
      expect(row.lines.map(l => l.p)).toEqual(['search', 'search'])
      expect(row.issues.answerRefused ?? 0).toBe(0)
      const file = row.files[0]
      const src = column(file, 'src'), seat = column(file, 'seat'), game = column(file, 'game'), turn = column(file, 'turn'), label = column(file, 'label'), nOpt = column(file, 'nOpt'), kind = column(file, 'optKind')
      const perTurn = new Map<string, number>()
      let o = 0, answers = 0, ownMoves = 0
      const seats = new Map<number, Set<number>>()
      src.forEach((s, i) => {
        const offered = kind.slice(o, o + nOpt[i])
        // a turn move is a play, a buy, an ability (13 to 22) or the end; anything else offered is an answer's choice
        const answer = offered.some(k => !turnMove(k))
        if (answer) answers += 1
        if (s) {
          expect(s).toBe(2)
          expect(answer).toBe(false)
          perTurn.set(`${game[i]}:${turn[i]}`, (perTurn.get(`${game[i]}:${turn[i]}`) ?? 0) + 1)
          ;(seats.get(game[i]) ?? seats.set(game[i], new Set()).get(game[i])!).add(seat[i])
        } else if (!answer) ownMoves += 1
        o += nOpt[i]
      })
      // no more of a turn than asked
      expect(Math.max(...perTurn.values())).toBe(3)
      // one seat a game, in both games
      expect(seats.size).toBe(2)
      for (const x of seats.values()) expect(x.size).toBe(1)
      // there were answers, and turn moves left to the net
      expect(answers).toBeGreaterThan(0)
      expect(ownMoves).toBeGreaterThan(0)
      // the same seed plays the same games
      expect(column(play('b').files[0], 'label')).toEqual(label)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)

  it('a practice task needs the learner first', () => {
    expect(() => playActors({ ml: 'actors', set: 'wol', mode: 'self', players: 2, seed: 1, from: 0, to: 1, bots: [], lineup: ['hard', 'learner'], netSeed: 1, practice: { kind: 'opening', p: 1 } })).toThrow(/practice/)
  })
})

describe('base set practice games (decision 583)', () => {
  it('meta.json offers look-ahead and hero practice, and no commanders', () => {
    const dir = mkdtempSync(join(tmpdir(), 'meta-'))
    try {
      writeMeta(dir, 'base')
      const m = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'))
      expect(m.heroes).toContain('batman')
      expect(m.commanderHeroes).toEqual([])
      expect(m.lookAhead).toBe(true)
      expect(m.heroPractice).toBe(true)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })

  it('hero practice deals the hero to the practice seat and forces only buys that hero rewards', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bhp-'))
    try {
      const heroes: string[] = []
      const row = playActors({ ml: 'actors', set: 'base', mode: 'self', players: 3, seed: 7, from: 0, to: 4, bots: [], lineup: ['learner', 'learner', 'hard'], netSeed: 4, moveCap: 3000,
        practice: { kind: 'hero', p: 1, hero: 'batman' }, out: join(dir, 't') })
      expect(row.lines.map(l => l.p)).toEqual(Array(4).fill('hero'))
      expect(row.issues.answerRefused ?? 0).toBe(0)
      const file = row.files[0]
      const src = column(file, 'src'), label = column(file, 'label'), nOpt = column(file, 'nOpt'), card = column(file, 'optC1'), kind = column(file, 'optKind')
      let o = 0, forced = 0
      src.forEach((s, i) => {
        if (s) {
          forced += 1
          expect(s).toBe(1)
          expect(kind[o + label[i]]).toBe(KIND.buyLineUp)
          heroes.push(BASE_CARD_IDS[card[o + label[i]]])
        }
        o += nOpt[i]
      })
      expect(forced).toBeGreaterThan(0)
      for (const id of heroes) expect(dcCard(id).type).toBe('equipment')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)

  it('look-ahead practice plays base games and records its moves as src 2', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bsp-'))
    try {
      const row = playActors({ ml: 'actors', set: 'base', mode: 'self', players: 3, seed: 3, from: 0, to: 1, bots: [], lineup: ['learner', 'learner', 'hard'], netSeed: 4, moveCap: 3000,
        practice: { kind: 'search', p: 1, worlds: 2, top: 2, most: 2 }, out: join(dir, 't') })
      expect(row.lines.map(l => l.p)).toEqual(['search'])
      const src = column(row.files[0], 'src')
      expect(src.some(s => s === 2)).toBe(true)
      expect(src.every(s => s === 0 || s === 2)).toBe(true)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)

  it('the War of Light kinds are refused on the base set', () => {
    expect(() => playActors({ ml: 'actors', set: 'base', mode: 'self', players: 2, seed: 1, from: 0, to: 1, bots: [], lineup: ['learner', 'learner'], netSeed: 1, practice: { kind: 'passive', p: 1 } })).toThrow(/War of Light/)
  })
})
