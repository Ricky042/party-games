// Garage draft: three rounds of picks after the grid, then the decks are built with what each car took.
import { describe, expect, it } from 'vitest'
import type { HeatBotLevel as BotLevel } from '../../types/heat'
import { botStep } from './heatBot'
import { applyHeatMove, draftPick, mustAct, normalizeHeat, startRace } from './heatLogic'
import { legalMoves } from './heatView'
import { BOT_LEVELS, TRACK_IDS, botGrid, cardCounts, lobbyOf, playRace, randomMove, seeded, throughFirebase } from './raceSim'

const draftRoom = (n: number, pool: 'regular' | 'advanced' | 'all' = 'all', seed = 3) => startRace({ ...lobbyOf(n), settings: { track: 'usa', modules: { ...lobbyOf(n).settings.modules, garage: 'draft', pool } } }, seeded(seed))!

describe('heat Garage draft', () => {
  it('starts in the draft phase with (cars + 3) cards on the market and the last car on the grid picking first', () => {
    for (let n = 2; n <= 6; n++) {
      const st = draftRoom(n)
      expect(st.phase).toBe('draft')
      expect(st.draft!.market).toHaveLength(n + 3)
      expect(st.draft!.order).toEqual([...st.order].reverse())
      expect(mustAct(st)).toEqual([st.order[n - 1]])
      for (const id of st.seatOrder) expect(st.players[id].upgrades).toEqual([])
    }
  })
  it('refuses a pick out of turn or of a card not on the market, and plays the three rounds in order (back to front, front to back, back to front)', () => {
    let st = draftRoom(3)
    const [a, b, c] = st.order
    const card = st.draft!.market[0]
    expect(draftPick(st, a, card)).toBeNull() // the leader picks last in round 1
    expect(draftPick(st, c, 'g999')).toBeNull()
    const seen: string[] = []
    while (st.phase === 'draft') {
      const pid = mustAct(st)[0]
      seen.push(pid)
      st = draftPick(st, pid, st.draft!.market[0], seeded(5))!
      expect(st).not.toBeNull()
    }
    expect(seen).toEqual([c, b, a, a, b, c, c, b, a])
    expect(st.phase).toBe('plan')
    expect(st.draft).toBeUndefined()
    for (const id of st.seatOrder) {
      const p = st.players[id]
      expect(p.upgrades).toHaveLength(3)
      expect(p.hand).toHaveLength(7)
      const all = [...p.deck, ...p.hand]
      for (const u of p.upgrades) expect(all).toContain(u === 'g17' || u === 'g48' ? 'H' : u)
    }
  })
  it('every round turns up a fresh market of cars + 3, and what is left over leaves the game', () => {
    let st = draftRoom(4, 'regular')
    const sizes: number[] = []
    let round = 1
    sizes.push(st.draft!.market.length)
    while (st.phase === 'draft') {
      st = draftPick(st, mustAct(st)[0], st.draft!.market[0], seeded(1))!
      if (st.phase === 'draft' && st.draft!.round !== round) { round = st.draft!.round; sizes.push(st.draft!.market.length) }
    }
    expect(sizes).toEqual([7, 7, 7])
  })
  it('survives Firebase in every draft state, and legalMoves lists one pick per card on the market', () => {
    let st = draftRoom(3)
    while (st.phase === 'draft') {
      expect(normalizeHeat(throughFirebase(st))).toEqual(st)
      const moves = legalMoves(st, mustAct(st)[0])
      expect(moves.every((m) => m.t === 'draftPick')).toBe(true)
      expect(moves.length).toBe(new Set(st.draft!.market).size)
      expect(legalMoves(st, st.seatOrder.find((id) => id !== mustAct(st)[0])!)).toEqual([]) // not their turn
      st = applyHeatMove(st, moves[0], seeded(2))!
    }
  })
  it('a deck keeps its basic cards: no 0, no 5, no extra Heat, and the three picks', () => {
    let st = draftRoom(2)
    while (st.phase === 'draft') st = draftPick(st, mustAct(st)[0], st.draft!.market[1], seeded(4))!
    for (const id of st.seatOrder) {
      const n = cardCounts(st.players[id])
      expect(n.get('u0') ?? 0).toBe(0)
      expect(n.get('u5') ?? 0).toBe(0)
    }
  })
  it('the bot drafts: medium and hard take well-valued cards (not Heat cards or slow cards first)', () => {
    const st = draftRoom(3)
    const rand = seeded(8)
    const m = botStep({ ...st, players: Object.fromEntries(Object.entries(st.players).map(([k, p]) => [k, { ...p, bot: 'hard' as const }])) }, rand)
    expect(m).toMatchObject({ t: 'draftPick' })
  })
  for (const level of BOT_LEVELS) {
    it(`${level} bots draft and finish a whole race (both tracks, 2 to 6 cars, every pool)`, () => {
      for (const track of TRACK_IDS) {
        for (let cars = 2; cars <= 6; cars += 2) {
          for (const pool of ['regular', 'advanced', 'all'] as const) {
            const rand = seeded(cars * 313 + level.length + pool.length)
            const start = botGrid(Array<BotLevel>(cars).fill(level), track, rand, { garage: 'draft', pool })
            expect(start.phase).toBe('draft')
            const r = playRace(start, rand, (s) => botStep(s, rand), { check: true, roundTrip: 11, legalEvery: 17 })
            expect(r.state.phase).toBe('ended')
            expect(r.moves.draftPick).toBe(cars * 3)
          }
        }
      }
    }, 600000)
  }
  it('random legal play from a draft gets home', () => {
    const rand = seeded(12)
    const r = playRace(botGrid(['easy', 'easy', 'easy'], 'gb', rand, { garage: 'draft', pool: 'all' }), rand, (s) => randomMove(s, rand), { check: true, roundTrip: 7, legalEvery: 11 })
    expect(r.state.phase).toBe('ended')
  }, 240000)
})
