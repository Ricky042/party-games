import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { answerDc, buildDcPlayer, buildInitialDcState, playCard, settleDc, startDc } from '../../../utils/dcLogic'
import { BASE_RULES } from '../../../utils/dc/base'
import { buyCard, endTurn } from '../../../utils/dc/core'
import { Ledger, type GameLedger, type PlayRec } from './ledger'
import { runGame } from '../runGame'
import { botOf } from '../bots'

function lobby(n: number): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}
function table(n: number, hands: Record<string, string[]>, hero?: string): DcState {
  const st = startDc(lobby(n), 7) as DcState
  st.turn!.pid = 'p0'
  for (const id of st.seatOrder) st.players[id].hero = id === 'p0' && hero ? hero : 'wonderWoman'
  for (const [pid, hand] of Object.entries(hands)) st.players[pid].hand = hand
  return st
}

/** Drive the engine with the ledger on: each step gets the state and returns the next. */
function drive(st: DcState, ...steps: ((s: DcState) => DcState | null)[]): { st: DcState; g: GameLedger } {
  const led = new Ledger(st.seatOrder)
  led.begin(st)
  for (const f of steps) {
    const next = led.during(() => f(st))
    if (next) st = next
    const settled = led.during(() => settleDc(st))
    if (settled) st = settled
    led.after(st)
  }
  return { st, g: led.finish(st, [], []) }
}
const recOf = (g: GameLedger, c: string, k: PlayRec['k'] = 'h') => g.recs.find(r => r.c === c && r.k === k)
const pwOf = (r?: PlayRec) => (r?.a ?? []).filter(a => a.k === 'pw').reduce((s, a) => s + (a.k === 'pw' ? a.n : 0), 0)

describe('the value ledger', () => {
  it('Kid Flash is credited its draw, a Punch its Power', () => {
    const { g } = drive(table(2, { p0: ['kidFlash#0', 'punch#0'] }), s => playCard(s, 'p0', 'kidFlash#0'), s => playCard(s, 'p0', 'punch#0'))
    expect(recOf(g, 'kidFlash')!.a).toEqual([{ k: 'dr', s: 0, n: 1 }])
    expect(recOf(g, 'punch')!.a).toEqual([{ k: 'pw', n: 1 }])
  })

  it("the hero's bonus is the hero's, not the card's", () => {
    const { g } = drive(table(2, { p0: ['utilityBelt#0'] }, 'batman'), s => playCard(s, 'p0', 'utilityBelt#0'))
    expect(pwOf(recOf(g, 'utilityBelt'))).toBe(2)
    expect(g.hero[0].pw).toBe(1)
  })

  it("X-Ray Vision: the foe's card it plays is its child", () => {
    const st0 = table(2, { p0: ['xRayVision#0'], p1: [] })
    st0.players.p1.deck.unshift('kick#9')
    const { g } = drive(st0, s => playCard(s, 'p0', 'xRayVision#0'), s => answerDc(s, 'p0', { cards: ['kick#9'] }))
    const x = g.recs.findIndex(r => r.c === 'xRayVision')
    const kick = recOf(g, 'kick', 'b')!
    expect(kick.p).toBe(x)
    expect(pwOf(kick)).toBe(2)
    expect(pwOf(g.recs[x])).toBe(0)
  })

  it('Bane: the hit and discard are its; a Lasso of Truth defence is the defender\'s', () => {
    const st0 = table(3, { p0: ['bane#0'], p1: ['lassoOfTruth#0', 'punch#20'], p2: ['punch#21', 'kidFlash#0'] })
    const { g } = drive(st0,
      s => playCard(s, 'p0', 'bane#0'),
      s => answerDc(s, 'p1', { cards: ['lassoOfTruth#0'] }),
      s => answerDc(s, 'p2', { cards: ['punch#21'] }))
    const bane = recOf(g, 'bane')!
    expect(pwOf(bane)).toBe(2)
    expect(bane.a).toContainEqual({ k: 'hit', s: 2 })
    expect(bane.a).toContainEqual({ k: 'di', s: 2, c: 'punch', f: 'h' })
    expect(bane.a.some(a => 's' in a && a.s === 1)).toBe(false)
    const d = recOf(g, 'lassoOfTruth', 'd')!
    expect(d.s).toBe(1)
    expect(d.vs).toBe('bane')
    expect(d.a).toContainEqual({ k: 'av', s: 0 })
  })

  it('High-Tech Hero gets the +2 a later Super Power sets off', () => {
    const { g } = drive(table(2, { p0: ['highTechHero#0', 'superStrength#0'] }), s => playCard(s, 'p0', 'highTechHero#0'), s => playCard(s, 'p0', 'superStrength#0'))
    expect(pwOf(recOf(g, 'highTechHero'))).toBe(3)
    expect(pwOf(recOf(g, 'superStrength'))).toBe(5)
  })

  it("Aquaman's Trident is credited the bought card it puts on top of the deck", () => {
    const st0 = table(2, { p0: ['aquamansTrident#0'] })
    st0.lineUp[0] = 'robin#90'
    st0.turn!.power = 10
    const { g } = drive(st0, s => playCard(s, 'p0', 'aquamansTrident#0'), s => buyCard(s, 'p0', { from: 'lineUp', inst: 'robin#90' }),
      s => endTurn(s, 'p0'), s => answerDc(s, 'p0', { cards: ['robin#90'] }))
    expect(recOf(g, 'aquamansTrident')!.a).toContainEqual({ k: 'tp', s: 0, c: 'robin' })
  })

  it('a Location draws on its own record', () => {
    const st0 = table(2, { p0: ['superStrength#0'] })
    st0.players.p0.locations = ['fortressOfSolitude#0']
    const { g } = drive(st0, s => playCard(s, 'p0', 'superStrength#0'))
    expect(recOf(g, 'fortressOfSolitude', 'x')!.a).toEqual([{ k: 'dr', s: 0, n: 1 }])
    expect(recOf(g, 'superStrength')!.a).toEqual([{ k: 'pw', n: 5 }])
  })

  it('plays a game the same with the ledger on, restores the rules, and credits every Power', () => {
    const play0 = BASE_RULES.play
    const step0 = BASE_RULES.step
    const off = runGame({ set: 'base', players: 3, seed: 3, game: 0, bots: [botOf('greedy', 'base')], roundTripEvery: 0 })
    const on = runGame({ set: 'base', players: 3, seed: 3, game: 0, bots: [botOf('greedy', 'base')], roundTripEvery: 0, ledger: true })
    expect(on.scores).toEqual(off.scores)
    expect(on.moves).toBe(off.moves)
    expect(BASE_RULES.play).toBe(play0)
    expect(BASE_RULES.step).toBe(step0)
    const g = on.ledger!
    expect(g.trunc).toBe(0)
    expect(g.leak).toBe(0)
    expect(g.loose / Math.max(1, g.total)).toBeLessThan(0.02)
    expect(g.recs.length).toBeGreaterThan(50)
  })
})
