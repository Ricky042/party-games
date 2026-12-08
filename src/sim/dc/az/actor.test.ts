// The self-play actor (docs/az.md, S6): whole games at every player count with nothing refused; the same game from the
// same seed; each recorded row found again by replaying the choices made; nothing in a row's inputs or search targets
// that the deciding seat can't know; the targets turned to the deciding seat; capped games scored as the rules score.
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { cardOf, clone } from '../../../utils/dc/core'
import { legalMoves } from '../../../utils/dc/bots/moves'
import { mulberry32 } from '../../../utils/dc/bots/rng'
import { netBrain } from '../../../utils/dc/az/brain'
import { MAX_OPT, encBytes, encode, encodeCounts } from '../../../utils/dc/az/encode'
import { azNetWith } from '../../../utils/dc/az/fastNet'
import { SIDE_AT, azBrain, randomWeights } from '../../../utils/dc/az/net'
import { gumbelSearch, softmaxOf } from '../../../utils/dc/az/search'
import { champion, rehide } from '../../../utils/dc/az/testkit'
import { answerChoices, type Point } from '../../../utils/dc/az/walker'
import { CAPPED, PLAYER_MIX, dealRoom, logOdds, playGame, playRoom, playersOf, scoredAt, seatsFor, targetsOf, type Row, type Searched } from './actor'
import { rowText } from './testrows'

const net = azBrain(azNetWith(randomWeights(1)))
const other = azBrain(azNetWith(randomWeights(2)))
const brains = { current: net }

/** What every row must be, whatever the game. */
function sound(r: Row) {
  const n = r.enc.nOpt
  expect([r.pi.length, r.prior.length, r.visits.length, r.q.length]).toEqual([n, n, n, n])
  expect(n).toBeGreaterThan(1)
  expect(r.chosen).toBeGreaterThanOrEqual(0)
  expect(r.visits[r.chosen]).toBeGreaterThan(0)
  expect(r.visits.reduce((a, b) => a + b, 0)).toBe(r.sims)
  expect(r.pi.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4)
  expect(r.prior.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4)
  expect(r.value.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5)
  expect([...r.value.slice(r.players)].every(x => x === 0)).toBe(true)
  expect(r.rootValue).toBeGreaterThanOrEqual(0)
  expect(r.rootValue).toBeLessThanOrEqual(1)
  expect(r.seat).toBeLessThan(r.players)
}

describe('az actor: the mix and the seats', () => {
  it('deals 2 and 3 players a twentieth each, 4 and 5 nine twentieths each', () => {
    const count: Record<number, number> = {}
    for (let g = 0; g < 400; g++) count[playersOf(g)] = (count[playersOf(g)] ?? 0) + 1
    expect(PLAYER_MIX.length).toBe(20)
    expect(count).toEqual({ 2: 20, 3: 20, 4: 180, 5: 180 })
  })

  it('gives about a fifth of the seats to snapshots, never all of a game\'s, and none when there are none', () => {
    const r = mulberry32(3)
    let seats = 0, snaps = 0
    for (let g = 0; g < 4000; g++) {
      const at = seatsFor(4, 3, 0.2, r)
      expect(at).toContain(-1)
      expect(at.every(i => i >= -1 && i < 3)).toBe(true)
      seats += 4
      snaps += at.filter(i => i >= 0).length
    }
    expect(snaps / seats).toBeGreaterThan(0.18)
    expect(snaps / seats).toBeLessThan(0.22)
    expect(seatsFor(5, 0, 0.2, r)).toEqual([-1, -1, -1, -1, -1])
    expect(seatsFor(3, 1, 1, r).filter(i => i === -1)).toHaveLength(1)
  })
})

describe('az actor: whole games', () => {
  it.each([2, 3, 4, 5])('plays %i players to the end with nothing refused', players => {
    const g = playGame(brains, { seed: 11, game: players, players, p: 0.06, n: 8, depth: 1, checkEvery: 1 })
    expect(g.error).toBeUndefined()
    expect([g.refusedAnswers, g.gaveUp, g.droppedRows, g.refusedSims]).toEqual([0, 0, 0, 0])
    expect(g.end.phase).toBe('ended')
    expect(g.turns).toBeGreaterThan(20)
    expect(g.rows.length).toBe(g.searched)
    expect(g.searched).toBeGreaterThan(10)
    expect(g.skipped).toBe(g.drawn - g.searched)
    // the chance of a search is p
    expect(g.drawn / g.asked).toBeGreaterThan(0.02)
    expect(g.drawn / g.asked).toBeLessThan(0.12)
    g.rows.forEach(sound)
    expect(new Set(g.rows.map(r => r.ask))).toEqual(new Set([0, 1]))
    expect(new Set(g.rows.map(r => r.seat)).size).toBe(players)
    expect(g.rows.every(r => r.capped === g.capped && r.players === players && r.game === players)).toBe(true)
  }, 120_000)

  it('records only the current net\'s seats when snapshots play the others', () => {
    const g = playGame({ current: net, snapshots: [{ name: 'older', brain: () => other }] }, { seed: 12, game: 1, p: 0.5, n: 4, depth: 0, turnCap: 25, snapshotShare: 1 })
    expect(g.error).toBeUndefined()
    expect(g.seats.filter(s => s === '')).toHaveLength(1)
    expect(g.seats.filter(s => s === 'older')).toHaveLength(g.players - 1)
    expect(g.rows.length).toBeGreaterThan(0)
    expect(new Set(g.rows.map(r => r.seat))).toEqual(new Set([g.seats.indexOf('')]))
  }, 60_000)

  it('searches the commander draft\'s picks', () => {
    const g = playGame(brains, { seed: 13, game: 3, players: 4, p: 1, n: 8, depth: 2, turnCap: 0 })
    expect(g.error).toBeUndefined()
    expect(g.capped).toBe(CAPPED.turns)
    expect(g.rows.length).toBeGreaterThanOrEqual(3)
    expect(g.rows.every(r => r.turn === 0 && r.ask === 1)).toBe(true)
    expect(new Set(g.rows.map(r => r.seat)).size).toBe(g.rows.length)
    g.rows.forEach(sound)
  }, 60_000)

  it('keeps no row of a game that fails, and says where it was', () => {
    let seen = 0
    const out = playRoom({ players: 4, seed: 14, game: 0, decide: () => {
      if (++seen > 30) throw new Error('a net that breaks')
      return { index: 0, searched: {} as Searched }
    } })
    expect(out.error).toContain('a net that breaks')
    expect(out.error).toContain('seed 14, game 0')
    expect(out.rows).toEqual([])
    expect(out.droppedRows).toBe(30)
  })
})

const GAME = { seed: 21, game: 7, players: 4, p: 0.25, n: 8, depth: 2, turnCap: 45, keepTape: true } as const

/** Replay `GAME`'s choices with no net, handing `at` each point the choice was asked at. */
function replay(tape: number[], at: (pt: Point, i: number, move: DcState | null) => void) {
  return playRoom({ ...GAME, decide: (pt, i) => { at(pt, i, null); return { index: tape[i] } } })
}

describe('az actor: determinism and replay', () => {
  const one = playGame(brains, GAME)

  it('plays the same game, rows and all, from the same seed and nets, and another from another seed', () => {
    const two = playGame({ current: azBrain(azNetWith(randomWeights(1))) }, GAME)
    expect(one.error).toBeUndefined()
    expect(one.rows.length).toBeGreaterThan(15) // a whole game's searches (19 since the v5 inputs moved the random net)
    expect(two.tape).toEqual(one.tape)
    expect(two.rows.map(rowText)).toEqual(one.rows.map(rowText))
    expect(two.end.scores).toEqual(one.end.scores)
    expect(playGame(brains, { ...GAME, seed: 22 }).tape).not.toEqual(one.tape)
  }, 60_000)

  it('records, row for row, what the encoder says at that choice of the replayed game', () => {
    const rows = new Map(one.rows.map(r => [r.at, r]))
    let found = 0
    const out = replay(one.tape!, (pt, i) => {
      const r = rows.get(i)
      if (!r) return
      found++
      const read = encode(pt.st, pt.pid, pt.ask, pt.choices)
      expect(encBytes(read.enc)).toBe(encBytes(r.enc))
      expect(read.keep[r.chosen]).toBe(one.tape![i])
      expect([r.turn, r.seat, r.ask]).toEqual([pt.st.turnCount ?? 0, pt.st.seatOrder.indexOf(pt.pid), pt.ask.kind === 'move' ? 0 : 1])
      // the targets are the replayed game's end, turned to this seat
      const want = targetsOf(one.end, r.seat, r.turn)
      expect([...r.value, ...r.side]).toEqual([...want.value, ...want.side])
    })
    expect(found).toBe(one.rows.length)
    expect([out.moves, out.turns, out.asked]).toEqual([one.moves, one.turns, one.asked])
    expect(out.end.scores).toEqual(one.end.scores)
  }, 60_000)

  it('gives the same inputs and search targets whatever the deciding seat cannot know', () => {
    const rows = new Map(one.rows.map(r => [r.at, r]))
    const points: { pt: Point; r: Row }[] = []
    replay(one.tape!, (pt, i) => { const r = rows.get(i); if (r) points.push({ pt, r }) })
    let moved = 0
    for (const [j, { pt, r }] of points.entries()) {
      const st = rehide(pt.st, pt.pid, 100 + j, j % 2 === 0)
      if (JSON.stringify(st) !== JSON.stringify({ ...pt.st, seed: st.seed })) moved++
      // the seat's own choices are the same in either deal
      const choices = pt.ask.kind === 'move' ? legalMoves(st, pt.pid) : answerChoices(pt.ask.prompt, pt.ask.picked)
      expect(choices).toEqual(pt.choices)
      expect(encBytes(encode(st, pt.pid, pt.ask, choices).enc)).toBe(encBytes(r.enc))
      const search = (room: DcState) => {
        const s = gumbelSearch(net, { ...pt, st: room }, { n: 8, depth: 2, gumbel: true }, mulberry32(500 + j))
        return { index: s.index, pi: [...s.pi], prior: [...softmaxOf(s.logits)], q: [...s.q], visits: [...s.visits], root: s.rootValue }
      }
      expect(search(st)).toEqual(search(pt.st))
    }
    expect(moved).toBeGreaterThan(points.length * 0.9)
  }, 120_000)
})

describe('az actor: recording every sampled decision (PPO)', () => {
  const ALL = { seed: 41, game: 6, players: 4, p: 0, turnCap: 30, keepTape: true } as const
  const snapshot = { name: 'older', brain: () => other }
  const both = { current: net, snapshots: [snapshot] }
  const all = playGame(both, { ...ALL, record: 'all', snapshotShare: 0.5 })

  it('plays the game it would play without recording, and leaves nothing then', () => {
    const none = playGame(both, { ...ALL, snapshotShare: 0.5 })
    expect(all.error).toBeUndefined()
    expect(none.rows).toEqual([])
    expect(all.tape).toEqual(none.tape)
    expect([all.searched, all.drawn, all.sims]).toEqual([0, 0, 0])
  }, 60_000)

  it('keeps a row for every choice among two or more that a current-net seat sampled, and for no other', () => {
    expect(all.seats).toContain('older')
    const rows = new Map(all.rows.map(r => [r.at, r]))
    let due = 0
    playRoom({ ...ALL, decide: (pt, i) => {
      const read = net.read(pt.st, pt.pid, pt.ask, pt.choices)
      const mine = all.seats[pt.st.seatOrder.indexOf(pt.pid)] === ''
      const r = rows.get(i)
      expect(!!r).toBe(mine && read.keep.length > 1)
      if (r) {
        due++
        expect(encBytes(r.enc)).toBe(encBytes(read.enc))
        expect(read.keep[r.chosen]).toBe(all.tape![i])
        expect(r.logp).toBe(logOdds(net.logits(read.enc), r.chosen))
        expect(r.rootValue).toBe(net.value(read.enc, r.players)[0])
      }
      return { index: all.tape![i] }
    } })
    expect(due).toBe(all.rows.length)
    expect(due).toBeGreaterThan(20)
    for (const r of all.rows) {
      expect([r.pi.length, r.prior.length, r.visits.length, r.q.length, r.sims]).toEqual([0, 0, 0, 0, 0])
      expect(r.logp).toBeLessThanOrEqual(0)
      expect(Number.isFinite(r.logp)).toBe(true)
      expect(r.value.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5)
    }
  }, 60_000)

  it('refuses to record sampled decisions in a game that searches', () => {
    expect(() => playGame(brains, { ...ALL, p: 0.1, record: 'all' })).toThrow('p must be 0')
  })

  it('has log odds that stay a number however small the odds', () => {
    expect(logOdds([0, 0], 1)).toBeCloseTo(Math.log(0.5), 12)
    expect(logOdds([2000, 0, -2000], 2)).toBe(-4000)
    expect(logOdds([-3000, -3000, -3000], 0)).toBeCloseTo(Math.log(1 / 3), 12)
  })
})

describe('az actor: targets', () => {
  const end = (n: number) => {
    const st = dealRoom(n, 1, 0)
    st.phase = 'ended'
    st.turnCount = 61
    st.scores = st.seatOrder.map((pid, i) => ({ pid, vp: 3 * i + 6, superVillains: i, weaknesses: 0 }))
    st.winners = st.seatOrder.slice(-2)
    return st
  }

  it('turns the shares and the side targets to the deciding seat, then clockwise', () => {
    const t = targetsOf(end(4), 2, 21)
    expect([...t.value]).toEqual([0.5, 0.5, 0, 0, 0])
    expect([...t.side.slice(SIDE_AT.vp, SIDE_AT.vp + 5)]).toEqual([12, 15, 6, 9, 0].map(v => Math.fround(v / 30)))
    expect(t.side[SIDE_AT.turns]).toBe(Math.fround(40 / 100))
    expect([...t.side.slice(SIDE_AT.beaten, SIDE_AT.beaten + 5)]).toEqual([2, 3, 0, 1, 0])
    // the next seat sees the same game from one place on
    const next = targetsOf(end(4), 3, 61)
    expect([...next.value]).toEqual([0.5, 0, 0, 0.5, 0])
    expect(next.side[SIDE_AT.turns]).toBe(0)
  })

  it('leaves the seats that are not there at nothing, and gives a lone winner the whole share', () => {
    const st = end(2)
    st.winners = [st.seatOrder[1]]
    const t = targetsOf(st, 1, 1)
    expect([...t.value]).toEqual([1, 0, 0, 0, 0])
    expect([...t.side]).toEqual([9 / 30, 6 / 30, 0, 0, 0, 60 / 100, 1, 0, 0, 0, 0].map(Math.fround))
  })
})

describe('az actor: capped games', () => {
  const e0 = netBrain(champion(), 'E0')
  /** E0 sampled at every seat: games that go somewhere, with no search. Every room the game reaches is kept (`states`:
   *  the dealt one, then one after each move); `record` makes a row of every choice. */
  const e0Play = (o: { seed: number; players?: number; moveCap?: number; moveSlack?: number; turnCap?: number; record?: boolean }) => {
    const dice = mulberry32(o.seed)
    const states: DcState[] = []
    const out = playRoom({
      players: 4, ...o, game: 0, checkEvery: 1, onState: s => { states.push(s) },
      decide: pt => {
        const r = e0.read(pt.st, pt.pid, pt.ask, pt.choices)
        let i = 0
        if (r.keep.length > 1) {
          const p = softmaxOf(e0.logits(r.enc))
          let x = dice()
          while (i < p.length - 1 && (x -= p[i]) > 0) i++
        }
        return { index: r.keep[i], ...(o.record ? { searched: {} as Searched } : {}) }
      },
    })
    return { out, states, last: states[states.length - 1] }
  }

  /** Whether the move after `states[i]` begins the first seat's turn again. */
  const roundEndsAt = (states: DcState[], i: number) => {
    const a = states[i], b = states[i + 1]
    return b.phase === 'playing' && (b.turnCount ?? 0) > (a.turnCount ?? 0) && b.turn!.pid === b.wlFirst
  }
  /** How many turns each seat has begun in these rooms, in seat order. */
  const turnsEach = (states: DcState[]) => {
    const whose = new Map(states.filter(s => s.turn).map(s => [s.turnCount, s.turn!.pid]))
    return states[0].seatOrder.map(id => [...whose.values()].filter(x => x === id).length)
  }

  it.each([[2, 21], [3, 31], [3, 30], [4, 30], [5, 33]])('stops %i players at a turn cap of %i only where the round ends, every seat with as many turns', (players, turnCap) => {
    const { out, states, last } = e0Play({ seed: 5, players, turnCap })
    const played = Math.ceil(turnCap / players) * players
    expect(out.error).toBeUndefined()
    expect(out.capped).toBe(CAPPED.turns)
    expect([out.turns, last.turnCount, out.end.turnCount]).toEqual([played, played, played])
    expect(turnsEach(states)).toEqual(Array(players).fill(played / players))
    // the room scored is the one before the move that began the next round: no turn start, no card turned over for it
    const free = e0Play({ seed: 5, players }).states
    expect(out.moves).toBe(states.length - 1)
    expect(free[out.moves]).toEqual(last)
    expect(roundEndsAt(free, out.moves)).toBe(true)
    // scored as the rules score it: the cards in play count, and someone wins
    const want = scoredAt(last)
    expect(out.end.scores).toEqual(want.scores)
    expect(out.end.winners).toEqual(want.winners)
    expect(out.end.winners!.length).toBeGreaterThan(0)
    expect(out.end.scores!.some(s => s.vp > 0)).toBe(true)
    const mover = last.turn!.pid
    expect(out.end.players[mover].discard).toEqual(expect.arrayContaining([...last.players[mover].discard, ...last.turn!.played]))
  }, 120_000)

  it('goes on from a move cap to the end of the round, and no further', () => {
    const { out, states, last } = e0Play({ seed: 5, players: 3, moveCap: 400 })
    expect(out.error).toBeUndefined()
    expect(out.capped).toBe(CAPPED.moves)
    expect(out.moves).toBeGreaterThanOrEqual(400)
    expect(turnsEach(states)).toEqual(Array(3).fill(out.turns / 3))
    const free = e0Play({ seed: 5, players: 3 }).states
    expect(free[out.moves]).toEqual(last)
    // the first round to end from the cap on
    const ends = Array.from({ length: out.moves + 1 }, (_, i) => i).filter(i => i >= 400 && roundEndsAt(free, i))
    expect(ends).toEqual([out.moves])
  }, 120_000)

  it('cuts where it stands a game that reaches no round\'s end within the slack', () => {
    const { out, last } = e0Play({ seed: 5, moveCap: 100, moveSlack: 0 })
    expect(out.error).toBeUndefined()
    expect([out.capped, out.moves, last.phase]).toEqual([CAPPED.moves, 100, 'playing'])
    expect(out.end.scores).toEqual(scoredAt(last).scores)
  }, 60_000)

  it('counts the turns left to the last turn played, capped or ended by the rules', () => {
    for (const turnCap of [31, undefined]) {
      const { out } = e0Play({ seed: 6, players: 3, record: true, ...(turnCap ? { turnCap } : {}) })
      expect(out.capped).toBe(turnCap ? CAPPED.turns : CAPPED.no)
      const finalTurn = Math.max(...out.rows.map(r => r.turn))
      expect(finalTurn).toBe(out.turns)
      expect(out.rows.every(r => r.side[SIDE_AT.turns] === Math.fround((out.turns - r.turn) / 100))).toBe(true)
      expect(out.rows.filter(r => r.turn === finalTurn).every(r => r.side[SIDE_AT.turns] === 0)).toBe(true)
    }
  }, 120_000)

  it('gives a borrowed card back to its owner before it scores a room cut off', () => {
    const { last } = e0Play({ seed: 5, turnCap: 12 })
    const st = clone(last)
    const pid = st.turn!.pid, owner = st.seatOrder.find(id => id !== pid)!
    const card = st.mainDeck.find(c => (cardOf(c).vp ?? 0) > 0)!
    const without = scoredAt(st).scores!
    st.turn!.played.push(card)
    st.turn!.wlBorrowed = [`${card}|${owner}`]
    const before = JSON.stringify(st)
    const end = scoredAt(st)
    expect(end.players[owner].crypt).toContain(card)
    const vp = (id: string, list = end.scores!) => list.find(s => s.pid === id)!.vp
    expect(vp(owner) - vp(owner, without)).toBe(cardOf(card).vp)
    expect(vp(pid)).toBe(vp(pid, without))
    // a copy is scored
    expect(JSON.stringify(st)).toBe(before)
  })

  it('plays on to the rules\' own end when no cap comes first', () => {
    const { out, last } = e0Play({ seed: 6 })
    expect(out.error).toBeUndefined()
    expect(out.capped).toBe(CAPPED.no)
    expect(last.phase).toBe('ended')
    expect(out.end.scores).toEqual(last.scores)
  }, 60_000)
})

describe('az actor: inputs cut short', () => {
  it('counts an encoding with more choices than the net takes, and says so on it', () => {
    const st = dealRoom(2, 1, 0)
    const pid = st.seatOrder.find(id => st.pending?.prompts[id])!
    const ask = { kind: 'answer' as const, prompt: st.pending!.prompts[pid], picked: [] }
    const choices = answerChoices(ask.prompt, [])
    const many = Array.from({ length: MAX_OPT + 9 }, (_, i) => choices[i % choices.length])
    const before = { ...encodeCounts }
    expect(encode(st, pid, ask, choices).enc.cut).toBeUndefined()
    expect(encode(st, pid, ask, many).enc.cut).toEqual({ tokens: 0, options: 9 })
    expect([encodeCounts.encodes - before.encodes, encodeCounts.optionCut - before.optionCut, encodeCounts.tokenCut - before.tokenCut]).toEqual([2, 1, 0])
  })
})
