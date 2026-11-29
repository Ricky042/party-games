import { describe, expect, it } from 'vitest'
import { WL_HEROES, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcLogEntry, DcState } from '../../../types/dc'
import type { Move } from '../../../utils/dc/bots/types'
import { suits } from '../../../utils/dc/ml/features'
import { HabitWatch, commanderLift, habitsMd, meanLift, tallySeats, type SeatEnded, type Sums } from './habits'
import { playHabits } from './habitsRun'

/** A room as far as the watcher reads it, with a log that grows. */
function room(sv: string) {
  let n = 0
  const st = { wol: true, svFaceUp: true, superVillains: [`${sv}#1`], wlClock: 0, log: [] as DcLogEntry[],
    players: { a: { hand: [] as string[] }, b: { hand: [] as string[] } }, turn: { pid: 'a', power: 0 } as { pid: string; power: number; ending?: boolean } }
  const log = (kind: DcLogEntry['kind'], by: string, more: Partial<DcLogEntry> = {}) => { st.log.push({ n: ++n, kind, by, ...more } as DcLogEntry) }
  const sums: Sums = {}
  const watch = new HabitWatch(sums)
  const see = () => watch.state(st as unknown as DcState)
  /** a turn starting with this hand; the one before is counted */
  const turn = (pid: 'a' | 'b', hand: string[], ...also: [DcLogEntry['kind'], Partial<DcLogEntry>][]) => {
    st.players[pid].hand = hand
    st.turn = { pid, power: 0 }
    log('turn', pid)
    for (const [kind, more] of also) log(kind, pid, more)
    see()
  }
  return { st, log, see, turn, sums, watch }
}
const feed: Move = { kind: 'ability', pid: 'a', key: 'pv:feed' }
const end: Move = { kind: 'end', pid: 'a' }

describe('War of Light habits: the watcher', () => {
  it('the Butcher: fed of the turns it could, and with a Weakness', () => {
    const r = room('wlSvButcher')
    r.turn('a', ['weakness#1', 'punch#1'])
    r.watch.chose('a', [feed, end], feed)
    r.turn('b', ['punch#2'])
    r.watch.chose('b', [end], end)
    r.turn('a', ['weakness#2'])
    r.watch.chose('a', [{ ...feed }, end], end)
    // another seat's choices are not this turn's
    r.watch.chose('b', [feed], feed)
    r.turn('b', [])
    expect(r.sums).toMatchObject({ 'butcher.offered': 2, 'butcher.fed': 1, 'butcher.weakTurns': 2, 'butcher.weakFed': 1 })
  })

  it('Atrocitus: the Weaknesses held and the ones played on', () => {
    const r = room('wlSvAtrocitus')
    r.turn('a', ['weakness#1', 'weakness#2', 'punch#1'])
    r.log('pass', 'a', { card: 'weakness#1', to: 'b' })
    r.see()
    r.turn('b', ['punch#2'])
    expect(r.sums).toMatchObject({ 'atrocitus.weakCards': 2, 'atrocitus.passed': 1 })
  })

  it('Krona: a turn that could strike, and one that stopped one short holding cards', () => {
    const r = room('wlSvKrona')
    r.st.wlClock = 20
    r.turn('a', ['punch#1', 'punch#2', 'punch#3', 'punch#4'])
    r.log('keyword', 'a', { note: 'clock' })
    r.see()
    r.st.wlClock = 18
    r.turn('b', ['punch#5', 'punch#6'])
    r.log('play', 'b', { card: 'punch#5' })
    r.st.wlClock = 23
    r.st.players.b.hand = ['punch#6']
    r.see()
    // one short as it began, nothing played: the clock is reset, so nothing was held back
    r.turn('a', ['punch#7'])
    r.see()
    r.turn('b', [])
    expect(r.sums).toMatchObject({ 'krona.reach': 2, 'krona.reachLocked': 1, 'krona.edge': 1, 'krona.edgeHeld': 1 })
  })

  it('Parallax: what a possessed player leads with', () => {
    const r = room('wlSvParallax')
    r.turn('a', ['vulnerability#1', 'punch#1'], ['keyword', { note: 'possessed' }])
    r.log('play', 'a', { card: 'vulnerability#1' })
    r.log('play', 'a', { card: 'punch#1' })
    r.see()
    r.turn('b', ['vulnerability#2', 'punch#2'], ['keyword', { note: 'possessed' }])
    r.log('play', 'b', { card: 'punch#2' })
    r.log('keyword', 'b', { note: 'siphon', card: 'punch#2' })
    r.see()
    r.turn('a', ['punch#3'])
    expect(r.sums).toMatchObject({ 'parallax.turns': 2, 'parallax.safe': 1, 'parallax.dudTurns': 2, 'parallax.dudLed': 1 })
  })

  it('the Anti-Monitor and Nekron: used when offered; and the Power a turn leaves', () => {
    const am = room('wlSvAntiMonitor')
    const strike: Move = { kind: 'ability', pid: 'a', key: 'pv:strike' }
    am.turn('a', [])
    am.watch.chose('a', [strike, end], strike)
    am.st.turn.power = 3
    am.see()
    am.st.turn.ending = true
    am.st.turn.power = 9
    am.see()
    am.turn('b', [])
    expect(am.sums).toMatchObject({ 'antiMonitor.offered': 1, 'antiMonitor.used': 1 })
    expect(am.watch.leftover).toEqual({ a: 3, b: 0 })
    const nk = room('wlSvNekron')
    const buy: Move = { kind: 'buy', pid: 'a', buy: { from: 'crypt', owner: 'b', inst: 'punch#9' } }
    nk.turn('a', [])
    nk.watch.chose('a', [buy, end], end)
    nk.turn('b', [])
    nk.turn('a', [])
    nk.watch.chose('a', [buy, end], buy)
    nk.turn('b', [])
    expect(nk.sums).toMatchObject({ 'nekron.offered': 2, 'nekron.bought': 1 })
  })

  it('buying for the commander, calls, spoils and the tables', () => {
    const hero = WL_HEROES[0]
    const mine = WL_MAIN_DECK.find(c => suits(c.id, hero.cmd))!.id
    const plain = WL_MAIN_DECK.find(c => !suits(c.id, hero.cmd))!.id
    const other = WL_HEROES[1]
    const seat = (h: string, cards: string[], more: Partial<SeatEnded> = {}): SeatEnded =>
      ({ hero: h, buys: [...cards.map((c, i) => [i + 1, c, 3] as [number, string, number]), [9, 'vp', 8]], called: -1, spoils: [], weaknesses: 0, leftover: 0, ...more })
    const sums: Sums = {}
    tallySeats(sums, [seat(hero.id, [mine, mine, mine, plain], { called: 4, spoils: [['wlSvButcher', 1], ['wlSvKrona', 0]], leftover: 2, weaknesses: 3 }), seat(other.id, [mine, plain, plain, plain])])
    // 3 in 4 of its own buys against 1 in 4 of the other's
    expect(commanderLift(sums, hero.id)).toBeCloseTo(3)
    expect(meanLift(sums)).not.toBeNull()
    expect(sums).toMatchObject({ seats: 2, 'called.seats': 1, 'called.turn': 4, 'last.power': 2, 'last.any': 1, 'spoils.all': 2, 'spoils.trophy': 1, 'weakness.end': 3 })
    const md = habitsMd({ games: 1, errors: 0, sums }, { games: 1, errors: 0, sums: {} })
    expect(md).toContain('| Habit | this | champion before |')
    expect(md).toContain('| Commander called, share of seats | 50% of 2 | - |')
    expect(md).toContain('3.00×')
  })

  it('real games count cleanly', () => {
    const h = playHabits({ ml: 'habits', set: 'wol', players: 4, seed: 12, from: 0, to: 3, bots: ['net:src/data/ml/wolChampion.bin'] })
    expect([h.games, h.errors]).toEqual([3, 0])
    expect(h.sums.seats).toBe(12)
    expect(h.sums['spoils.all']).toBeGreaterThan(0)
  }, 120_000)
})
