// Weather and Road Conditions: the effective track, the sector effects, the car setup, and whole races with both on.
// The token tables are PROVISIONAL (not legible in the rulebook scan): the data test lists what is unconfirmed.
import { describe, expect, it } from 'vitest'
import type { HeatBotLevel as BotLevel, HeatRace } from '../../types/heat'
import { HEAT_ROAD, HEAT_ROAD_CONFIRMED, roadBag } from '../../data/heat/road'
import { HEAT_WEATHER, HEAT_WEATHER_CONFIRMED } from '../../data/heat/weather'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { botStep } from './heatBot'
import { applyHeatMove, normalizeHeat, startRace } from './heatLogic'
import { checkCorners } from './heatMove'
import { sectorFx, sectorIndex, trackOf } from './heatRace'
import { legalMoves } from './heatView'
import { BOT_LEVELS, TRACK_IDS, botGrid, cardCounts, lobbyOf, pass, playRace, randomMove, reveal, seeded, setUp, throughFirebase } from './raceSim'

const MODS = { weather: true, road: true }
/** a constructed race (USA) with this weather and these road tokens */
const withRace = (race: HeatRace, cars: Parameters<typeof setUp>[1], mods = MODS) => {
  const st = setUp(2, cars, mods)
  st.race = race
  return st
}

describe('heat Weather and Road: the data (weather confirmed, road counts unconfirmed)', () => {
  it('the 6 weather tokens come from the wiki; the 12 road tokens are 2 of each kind, counts unconfirmed', () => {
    expect(HEAT_WEATHER_CONFIRMED).toBe(true)
    expect(HEAT_ROAD_CONFIRMED).toBe(false)
    expect(HEAT_WEATHER).toHaveLength(6)
    expect(roadBag()).toHaveLength(12)
    for (const k of [0, 1, 2, 3, 4, 5]) expect(roadBag().filter((x) => x === k)).toHaveLength(2)
    expect(HEAT_ROAD.map((t) => t.kind)).toEqual([0, 1, 2, 3, 4, 5])
    // every one of the four setup effects and four sector effects is used
    expect(HEAT_WEATHER.map((w) => w.name)).toEqual(['Freezing Cold', 'Heavy Rain', 'Rain', 'Fog', 'Cloudy', 'Sunny'])
    expect(new Set(HEAT_WEATHER.map((w) => w.setup.kind))).toEqual(new Set(['stress', 'engine', 'heatToDeck', 'heatToDiscard']))
    expect(new Set(HEAT_WEATHER.map((w) => w.sector))).toEqual(new Set(['slip2', 'noSlip', 'cool1', 'noCool']))
  })
})

describe('heat Weather and Road: the effective track', () => {
  it('limit +1 / -1 and Overheat change the corner; no tokens leaves the printed track', () => {
    const st = setUp(2, {}, MODS)
    st.race = { weather: -1, road: [0, 1, 2, -1], wsec: -1 }
    const t = trackOf(st)
    expect(t.corners.map((c) => c.limit)).toEqual([8, 2, 3, 2])
    expect(t.corners.map((c) => !!c.overheat)).toEqual([false, false, true, false])
    expect(HEAT_TRACKS.usa.corners[0].limit).toBe(7) // the printed track is untouched
    st.race = { weather: 1, road: [3, 4, 5, 3], wsec: -1 }
    expect(trackOf(st)).toBe(HEAT_TRACKS.usa)
  })
  it('Overheat: going over the limit costs 1 more, a car at the limit pays nothing', () => {
    const st = setUp(2, {}, MODS)
    st.race = { weather: -1, road: [-1, -1, 2, -1], wsec: -1 }
    const t = trackOf(st)
    expect(checkCorners(t, 45, 52, 4, 6).paid).toBe(2) // limit 3, over by 1, +1
    expect(checkCorners(t, 45, 52, 3, 6).paid).toBe(0)
    expect(checkCorners(t, 45, 52, 5, 2).spun?.index).toBe(2) // over by 2, +1 = 3 > 2 Heat
  })
  it('a limit token changes what a car pays at the corner in a real turn', () => {
    const plain = setUp(2, { p1: { dist: 30, engine: 6, hand: ['s4', 's1', 's1', 's1', 's1', 's1', 's1'] } }, MODS)
    plain.race = { weather: -1, road: [-1, -1, -1, -1], wsec: -1 }
    const tight = JSON.parse(JSON.stringify(plain)) as typeof plain
    tight.race = { weather: -1, road: [-1, 1, -1, -1], wsec: -1 }
    const play = (s: typeof plain) => pass(reveal(s, { p1: [1, ['s4']] })).players.p1.engine
    expect(play(plain)).toBe(6 - 1) // Dust Bend limit 3, speed 4
    expect(play(tight)).toBe(6 - 2) // limit 2
  })
})

describe('heat Weather and Road: sectors', () => {
  it('a car is in the sector of the corner it last passed (before the first corner, the last corner\'s)', () => {
    const t = HEAT_TRACKS.usa
    expect([1, 12, 13, 33, 34, 49, 50, 57, 58, 69].map((s) => sectorIndex(t, s))).toEqual([3, 3, 0, 0, 1, 1, 2, 2, 3, 3])
    expect(sectorIndex(t, 69 + 13)).toBe(0) // the second lap
  })
  it('each sector effect reads from the token on the sector\'s corner', () => {
    const st = setUp(2, {}, MODS)
    const fx = (road: number[], weather = -1, wsec = -1, dist = 20) => sectorFx({ settings: st.settings, race: { weather, road, wsec } }, dist)
    expect(fx([3, -1, -1, -1]).slipAdd).toBe(1)
    expect(fx([4, -1, -1, -1]).freeBoost).toBe(true)
    expect(fx([-1, 3, -1, -1]).slipAdd).toBe(0) // another sector
    expect(fx([5, -1, -1, -1], 1).slipAdd).toBe(2) // Weather road token, Heavy Rain (slip +2)
    expect(fx([5, -1, -1, -1], 3).noSlip).toBe(true)
    expect(fx([5, -1, -1, -1], 0).coolBonus).toBe(1)
    expect(fx([5, -1, -1, -1], 4).noCool).toBe(true)
    expect(fx([5, -1, -1, -1], -1).noSlip).toBe(false)
    expect(fx([-1, -1, -1, -1], 3, 0).noSlip).toBe(true) // weather without road: its one sector
    expect(fx([-1, -1, -1, -1], 3, 1).noSlip).toBe(false)
  })
  // p2 sits at 23 and stays; p1 (20, gear 2) plays 1 + 2 to arrive at 23, beside p2, in sector 0
  const slipRoom = (race: HeatRace) => {
    const st0 = withRace(race, { p2: { dist: 23, hand: ['u0', 's1', 's1', 's1', 's1', 's1', 's1'] }, p1: { dist: 20, gear: 2, hand: ['s1', 's2', 's1', 's1', 's1', 's1', 's1'] } })
    return pass(reveal(st0, { p2: [1, ['u0']], p1: [2, ['s1', 's2']] }))
  }
  it('Slipstream token: the slipstream is 1 longer in the sector; Weather +2 (Heavy Rain): 2 longer', () => {
    let st = slipRoom({ weather: -1, road: [-1, -1, -1, -1], wsec: -1 })
    expect(st.turn!.pid).toBe('p1')
    expect(st.players.p1.dist).toBe(23)
    st = applyHeatMove(st, { t: 'endReact', pid: 'p1' })!
    expect(st.turn!.step).toBe('slipstream')
    expect(applyHeatMove(st, { t: 'slip', pid: 'p1', yes: true })!.players.p1.dist).toBe(25)
    st = applyHeatMove(slipRoom({ weather: -1, road: [3, -1, -1, -1], wsec: -1 }), { t: 'endReact', pid: 'p1' })!
    expect(applyHeatMove(st, { t: 'slip', pid: 'p1', yes: true })!.players.p1.dist).toBe(26)
    st = applyHeatMove(slipRoom({ weather: 1, road: [5, -1, -1, -1], wsec: -1 }), { t: 'endReact', pid: 'p1' })!
    expect(applyHeatMove(st, { t: 'slip', pid: 'p1', yes: true })!.players.p1.dist).toBe(27)
  })
  it('no slipstream in a sector with a No-slipstream weather: the step is skipped', () => {
    const st = applyHeatMove(slipRoom({ weather: 3, road: [5, -1, -1, -1], wsec: -1 }), { t: 'endReact', pid: 'p1' })!
    expect(st.turn?.step === 'slipstream').toBe(false)
  })
  it('Heat Control: a boost costs no Heat (still once a turn), even with an empty engine', () => {
    const room = (road: number[], engine = 6) => reveal(withRace({ weather: -1, road, wsec: -1 }, { p1: { dist: 20, engine, hand: ['s1', 's1', 's1', 's1', 's1', 's1', 's1'] } }), { p1: [1, ['s1']] })
    let st = room([4, -1, -1, -1])
    st = applyHeatMove(st, { t: 'boost', pid: 'p1' }, seeded(3))!
    expect(st.players.p1.engine).toBe(6)
    expect(applyHeatMove(st, { t: 'boost', pid: 'p1' })).toBeNull()
    const dry = room([4, -1, -1, -1], 0)
    expect(legalMoves(dry, 'p1').some((m) => m.t === 'boost')).toBe(true)
    expect(applyHeatMove(dry, { t: 'boost', pid: 'p1' }, seeded(3))!.players.p1.engine).toBe(0)
    const plain = room([-1, -1, -1, -1], 0)
    expect(applyHeatMove(plain, { t: 'boost', pid: 'p1' })).toBeNull()
  })
  it('cooldown: Freezing Cold +1, Cloudy none', () => {
    const cool = (weather: number) => reveal(withRace({ weather, road: [5, -1, -1, -1], wsec: -1 }, { p1: { dist: 20, gear: 1, hand: ['s1', 'H', 'H', 'H', 's1', 's1', 's1'], engine: 3 } }), { p1: [1, ['s1']] }).turn!.coolLeft
    expect(cool(-1)).toBe(3) // 1st gear
    expect(cool(0)).toBe(4)
    expect(cool(4)).toBe(0)
  })
})

describe('heat Weather and Road: car setup', () => {
  const seedFor = (id: number, mods: Partial<ReturnType<typeof lobbyOf>['settings']['modules']>) => {
    for (let s = 1; s < 400; s++) {
      const st = startRace({ ...lobbyOf(3), settings: { track: 'usa', modules: { ...lobbyOf(3).settings.modules, ...mods } } }, seeded(s))!
      if (st.race?.weather === id) return st
    }
    throw new Error('no seed')
  }
  const stressIn = (st: ReturnType<typeof startRace>, id: string) => cardCounts(st!.players[id]).get('X') ?? 0
  it('Stress +1 / -1 in every deck; Heat +1 in the engine; 3 Heat to the deck; 3 Heat to the discard pile', () => {
    expect(stressIn(seedFor(1, { weather: true }), 'p1')).toBe(4) // Heavy Rain
    expect(stressIn(seedFor(0, { weather: true }), 'p1')).toBe(2) // Freezing Cold
    expect(stressIn(seedFor(4, { weather: true }), 'p1')).toBe(2) // Cloudy
    expect(seedFor(3, { weather: true }).players.p1.engine).toBe(7) // Fog
    const deck = seedFor(2, { weather: true }).players.p1 // Rain
    expect(deck.engine).toBe(3)
    expect([...deck.deck, ...deck.hand].filter((c) => c === 'H')).toHaveLength(4) // the base deck's own Heat card and the 3
    const disc = seedFor(5, { weather: true }).players.p1 // Sunny
    expect(disc.engine).toBe(3)
    expect(disc.discard.filter((c) => c === 'H')).toHaveLength(3)
  })
  it('modes off: no race object, the printed setup', () => {
    const st = startRace(lobbyOf(3), seeded(2))!
    expect(st.race).toBeUndefined()
    expect(st.players.p1.engine).toBe(6)
  })
  it('weather only puts the weather in one sector; road only has road tokens on every corner; both survive Firebase', () => {
    const a = startRace({ ...lobbyOf(3), settings: { track: 'gb', modules: { ...lobbyOf(3).settings.modules, weather: true } } }, seeded(4))!
    expect(a.race!.road).toEqual([])
    expect(a.race!.wsec).toBeGreaterThanOrEqual(0)
    const b = startRace({ ...lobbyOf(3), settings: { track: 'gb', modules: { ...lobbyOf(3).settings.modules, road: true } } }, seeded(4))!
    expect(b.race!.weather).toBe(-1)
    expect(b.race!.road).toHaveLength(5)
    for (const st of [a, b]) expect(normalizeHeat(throughFirebase(st))).toEqual(st)
  })
})

describe('heat Weather and Road: whole races', () => {
  for (const level of BOT_LEVELS) {
    it(`${level} bots finish races with weather and road on (both tracks, 2 to 6 cars, with Garage)`, () => {
      for (const track of TRACK_IDS) {
        for (let cars = 2; cars <= 6; cars += 2) {
          for (const garage of ['off', 'quick', 'draft'] as const) {
            const rand = seeded(cars * 71 + level.length + garage.length)
            const r = playRace(botGrid(Array<BotLevel>(cars).fill(level), track, rand, { weather: true, road: true, garage, pool: 'all' }), rand, (s) => botStep(s, rand), { check: true, roundTrip: 13, legalEvery: 19 })
            expect(r.state.phase).toBe('ended')
          }
        }
      }
    }, 600000)
  }
  it('random legal play with weather and road gets home', () => {
    for (const track of TRACK_IDS) {
      const rand = seeded(9)
      const r = playRace(botGrid(['easy', 'easy', 'easy'], track, rand, { weather: true, road: true }), rand, (s) => randomMove(s, rand), { check: true, roundTrip: 7, legalEvery: 11 })
      expect(r.state.phase).toBe('ended')
    }
  }, 240000)
})
