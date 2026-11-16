import { describe, expect, it } from 'vitest'
import type { HeatBotLevel, HeatState, HeatTrackId } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { RESULT_ADAPTERS } from '../records/adapters'
import { publicView } from '../spectate/publicView'
import { botMoveFor, botStep } from './heatBot'
import { addBot, applyHeatMove, buildInitialHeatState, mustAct, normalizeHeat, removeBot, setTrack, startRace } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { spaceOf } from './heatTrack'
import { planOptions } from './heatView'

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const TRACKS: HeatTrackId[] = ['usa', 'gb']
const LEVELS: HeatBotLevel[] = ['easy', 'medium', 'hard']

/** A grid of bots only (the host's seat is dropped, or made a bot when six race, so botStep drives every car). */
function grid(levels: HeatBotLevel[], track: HeatTrackId, rand: () => number): HeatState {
  let st = buildInitialHeatState('ROOMAA', 'h', 'Host')
  for (const l of levels.slice(0, 5)) st = addBot(st, l)!
  st.players.h.bot = levels[5] ?? 'easy'
  if (levels.length < 6) st = removeBot(st, 'h')!
  return startRace(setTrack(st, track)!, rand)!
}

function checkState(st: HeatState) {
  const t = HEAT_TRACKS[st.settings.track]
  const spots = new Set<string>()
  for (const p of Object.values(st.players)) {
    // nothing is lost or made: 14 speed cards and 7 Heat a car (Stress only grows, one or two a spin out)
    const cards = [...p.deck, ...p.hand, ...p.discard, ...p.played]
    expect(cards.filter((c) => c === 'H').length + p.engine).toBe(7)
    expect(cards.filter((c) => c !== 'H' && c !== 'X')).toHaveLength(14)
    expect(cards.filter((c) => c === 'X').length).toBeGreaterThanOrEqual(3)
    expect(p.engine).toBeGreaterThanOrEqual(0)
    expect(p.gear >= 1 && p.gear <= 4).toBe(true)
    if (p.rank) continue
    // never two cars in a spot (so never three in a space), lapped cars included
    const key = `${spaceOf(t, p.dist)}-${p.lane}`
    expect(spots.has(key), `two cars in ${key}`).toBe(false)
    spots.add(key)
  }
}

/** Play a race to the end with `next` choosing each move; every move must be legal. */
function play(start: HeatState, rand: () => number, next: (st: HeatState) => HeatMove | null, check = false): HeatState {
  let st = start
  let steps = 0
  while (st.phase !== 'ended') {
    const m = next(st)
    if (!m) throw new Error(`no move at step ${steps}`)
    const after = applyHeatMove(st, m, rand)
    if (!after) throw new Error(`illegal move ${JSON.stringify(m)}`)
    st = after
    if (check) checkState(st)
    if (++steps > 60000) throw new Error('the race never ended')
  }
  expect(st.podium).toHaveLength(st.seatOrder.length)
  expect(st.seatOrder.map((id) => st.players[id].rank).sort()).toEqual(st.seatOrder.map((_, i) => i + 1))
  return st
}

/** Any legal move, at random (it cools down when it can, so a race of spin outs still gets home). */
function randomMove(st: HeatState, rand: () => number): HeatMove {
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  if (st.phase === 'plan') {
    const pid = mustAct(st)[0]
    if (!pid) return { t: 'begin' }
    const o = pick(planOptions(st.players[pid]))
    return { t: 'plan', pid, gear: o.gear, cards: o.cards }
  }
  const turn = st.turn!, p = st.players[turn.pid]
  if (turn.step === 'slipstream') return { t: 'slip', pid: p.id, yes: rand() < 0.5 }
  if (turn.step === 'discard') return { t: 'discard', pid: p.id, cards: p.hand.filter((c) => c !== 'H' && c !== 'X' && rand() < 0.2) }
  const heat = p.hand.filter((c) => c === 'H').length
  if (turn.coolLeft > 0 && heat > 0) return { t: 'cool', pid: p.id, n: 1 + Math.floor(rand() * Math.min(turn.coolLeft, heat)) }
  if (turn.adrenaline && !turn.adrUsed && rand() < 0.5) return { t: 'adr', pid: p.id }
  if (!turn.boosted && p.engine > 0 && rand() < 0.15) return { t: 'boost', pid: p.id }
  return { t: 'endReact', pid: p.id }
}

describe('heat: whole races', () => {
  for (const track of TRACKS) {
    it(`${track}: random legal play gets every car home, 2 to 6 cars`, () => {
      for (let cars = 2; cars <= 6; cars++) {
        for (let seed = 1; seed <= 12; seed++) {
          const rand = seeded(seed * 104729 + cars)
          play(grid(Array<HeatBotLevel>(cars).fill('easy'), track, rand), rand, (st) => randomMove(st, rand), seed <= 2)
        }
      }
    }, 120000)

    for (const level of LEVELS) {
      it(`${track}: ${level} bots race to the end with legal moves only, 2 to 6 cars`, () => {
        const races = level === 'hard' ? 2 : 6
        for (let cars = 2; cars <= 6; cars++) {
          for (let seed = 1; seed <= races; seed++) {
            const rand = seeded(seed * 7919 + cars * 31)
            const st = play(grid(Array<HeatBotLevel>(cars).fill(level), track, rand), rand, (s) => botStep(s, rand), seed === 1)
            // a bot that drives sensibly is home well inside this many rounds
            expect(st.round).toBeLessThan(level === 'easy' ? 80 : 40)
          }
        }
      }, 120000)
    }

    it(`${track}: a mixed grid, and the state survives Firebase at every step`, () => {
      const rand = seeded(4242)
      let st = grid(['easy', 'medium', 'hard', 'medium'], track, rand)
      let steps = 0
      while (st.phase !== 'ended' && steps++ < 20000) {
        st = applyHeatMove(st, botStep(st, rand)!, rand)!
        if (steps % 5 === 0) expect(normalizeHeat(JSON.parse(JSON.stringify(st)))).toEqual(st)
      }
      expect(st.phase).toBe('ended')
    }, 60000)
  }

  it('hard beats easy in most head-to-heads', () => {
    let wins = 0
    const races = 40
    for (let i = 0; i < races; i++) {
      const rand = seeded(i * 2971 + 17)
      const st = play(grid(['hard', 'easy'], TRACKS[i % 2], rand), rand, (s) => botStep(s, rand))
      if (st.players[st.podium[0]].bot === 'hard') wins++
    }
    expect(wins / races).toBeGreaterThan(0.6)
  }, 120000)

  it('medium beats easy in most head-to-heads', () => {
    let wins = 0
    const races = 40
    for (let i = 0; i < races; i++) {
      const rand = seeded(i * 6151 + 5)
      const st = play(grid(['medium', 'easy'], TRACKS[i % 2], rand), rand, (s) => botStep(s, rand))
      if (st.players[st.podium[0]].bot === 'medium') wins++
    }
    expect(wins / races).toBeGreaterThan(0.6)
  }, 120000)
})

describe('heat: the bot', () => {
  it('only moves for a bot, reveals once every plan is in, and can drive for a person who is away', () => {
    const rand = seeded(3)
    let st = startRace(addBot(buildInitialHeatState('ROOMAA', 'h', 'Host'), 'hard')!, rand)!
    const first = botStep(st, rand)!
    expect(first).toMatchObject({ t: 'plan', pid: 'bot1' })
    st = applyHeatMove(st, first, rand)!
    expect(botStep(st, rand)).toBeNull() // the person has still to choose
    const mine = botMoveFor(st, 'h', 'medium', rand)!
    expect(mine).toMatchObject({ t: 'plan', pid: 'h' })
    st = applyHeatMove(st, mine, rand)!
    expect(botMoveFor(st, 'h', 'medium', rand)).toBeNull()
    expect(botStep(st, rand)).toEqual({ t: 'begin' })
    st = applyHeatMove(st, { t: 'begin' }, rand)!
    if (st.turn!.pid === 'h') {
      expect(botStep(st, rand)).toBeNull()
      expect(botMoveFor(st, 'bot1', 'hard', rand)).toBeNull()
    } else expect(botStep(st, rand)).not.toBeNull()
    expect(botMoveFor(st, 'nobody', 'hard', rand)).toBeNull()
  })
  it('medium and hard hardly ever spin out, and easy never boosts', () => {
    for (const level of LEVELS) {
      const rand = seeded(99)
      let st = grid([level, level, level], 'usa', rand)
      let boosts = 0, steps = 0
      while (st.phase !== 'ended' && steps++ < 20000) {
        const m = botStep(st, rand)!
        if (m.t === 'boost') boosts++
        st = applyHeatMove(st, m, rand)!
      }
      // each spin out leaves a Stress card or two behind
      const extraStress = st.seatOrder.reduce((n, id) => n + [...st.players[id].deck, ...st.players[id].hand, ...st.players[id].discard].filter((c) => c === 'X').length - 3, 0)
      if (level === 'easy') expect(boosts).toBe(0)
      else expect(extraStress).toBeLessThanOrEqual(2)
    }
  })
})

describe('heat: records and watching', () => {
  it('ranks the finishers for the record and shows a watcher places, never cards', () => {
    const rand = seeded(11)
    let st = grid(['medium', 'medium', 'easy'], 'gb', rand)
    const mid = publicView('heat', st, 1)!
    expect(mid).toMatchObject({ game: 'heat', phase: 'plan', variant: 'gb', round: 1 })
    expect(JSON.stringify(mid)).not.toMatch(/"hand"|"deck"|"cards"|u5|s4/)
    expect(RESULT_ADAPTERS.heat.isOver(st)).toBe(false)
    st = play(st, rand, (s) => botStep(s, rand))
    expect(RESULT_ADAPTERS.heat.isOver(st)).toBe(true)
    const seats = RESULT_ADAPTERS.heat.seats(st)!
    expect(Object.values(seats).filter((s) => s.won)).toHaveLength(1)
    expect(seats[st.podium[0]]).toMatchObject({ won: true, score: 2, bot: true })
    expect(seats[st.podium[2]].score).toBe(0)
    const end = publicView('heat', st, 1)!
    expect(end.result?.title).toBe(`${st.players[st.podium[0]].name} wins`)
    expect(Object.values(end.seats).filter((s) => s.won)).toHaveLength(1)
  })
})
