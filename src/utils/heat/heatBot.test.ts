import { describe, expect, it } from 'vitest'
import type { HeatBotLevel, HeatState, HeatTrackId } from '../../types/heat'
import { RESULT_ADAPTERS } from '../records/adapters'
import { publicView } from '../spectate/publicView'
import { botMoveFor, botStep } from './heatBot'
import { addBot, applyHeatMove, buildInitialHeatState, normalizeHeat, startRace } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { BOT_LEVELS, TRACK_IDS, botGrid, playRace, randomMove, seeded } from './raceSim'

const TRACKS = TRACK_IDS
const LEVELS = BOT_LEVELS
const grid = (levels: HeatBotLevel[], track: HeatTrackId, rand: () => number) => botGrid(levels, track, rand)
/** Play a race to the end with `next` choosing each move; every move must be legal (and with `check`, every invariant holds). */
const play = (start: HeatState, rand: () => number, next: (st: HeatState) => HeatMove | null, check = false) =>
  playRace(start, rand, next, { check, roundTrip: check ? 5 : 0, legalEvery: check ? 9 : 0 }).state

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
