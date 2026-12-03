// What Heat's tutorial says happens does happen: the rigged tables, Priya and Moss on their script, 1 Heat paid at Turn
// One, the cooldown, the boost's flip and the slipstream in part two, no reshuffle, and the screen's patches round-tripping.
import { describe, expect, it } from 'vitest'
import { HEAT_ME, HEAT_MOSS, HEAT_PRIYA, HEAT_RULES, HEAT_TUTORIAL, HEAT_TUTORIAL_2, heatBot, heatMine, heatStart, heatStart2 } from './heat'
import { replay } from './replay'
import { applyPaths } from '../screens/labPaths'
import { heatPatch, applyHeatMove, normalizeHeat, cooldown, submitPlan } from '../utils/heat/heatLogic'
import type { HeatMove } from '../utils/heat/heatLogic'
import type { HeatCard, HeatState } from '../types/heat'

const total = (st: HeatState, id: string) => {
  const p = st.players[id]
  return p.deck.length + p.hand.length + p.discard.length + p.played.length
}

describe('the Heat tutorial, part one', () => {
  const r = replay(HEAT_TUTORIAL, HEAT_RULES)
  const at = (id: string) => r.at[id].players[HEAT_ME]
  it('starts mid-race on the USA track, your plan still to make, Priya ahead', () => {
    const st = heatStart()
    expect(st.phase).toBe('plan')
    expect(st.settings.track).toBe('usa')
    expect(Object.values(st.players).some(p => p.plan)).toBe(false)
    expect(st.players[HEAT_PRIYA].dist).toBeGreaterThan(st.players[HEAT_ME].dist)
    expect(heatMine(st)).toBe(false) // the bots still have to plan
  })
  it('has Heat in your hand to cool and your two 4s as the best two cards', () => {
    expect(r.at.hi.players[HEAT_ME].hand.filter((c: HeatCard) => c === 'H')).toHaveLength(1)
    expect(r.at.hi.players[HEAT_ME].hand.filter((c: HeatCard) => c === 's4')).toHaveLength(2)
  })
  it('has Priya move first and you second, with your turn waiting at the reveal', () => {
    const t = r.at.reveal
    expect(t.phase).toBe('resolve')
    expect(t.turn?.pid).toBe(HEAT_ME)
    expect(t.players[HEAT_PRIYA].dist).toBe(16)
    expect(t.turn?.speed).toBe(8)
  })
  it('lets you cool the Heat card back into the engine, then pays 1 Heat at Turn One', () => {
    expect(r.at.limit.players[HEAT_ME].engine).toBe(6)
    expect(r.at.limit.players[HEAT_ME].hand).not.toContain('H')
    expect(at('paid').engine).toBe(5)
    expect(at('paid').discard.filter((c: HeatCard) => c === 'H')).toHaveLength(2)
    expect(r.at.paid.turn?.paid).toBe(1)
  })
  it('offers no slipstream in this round, and no reshuffle', () => {
    expect(r.at.paid.turn?.step).toBe('discard')
    expect(r.at.next.round).toBe(4)
    expect(at('next').hand).toHaveLength(7)
    expect(at('next').deck.length).toBeGreaterThan(0)
    expect(total(r.at.next, HEAT_ME)).toBe(total(heatStart(), HEAT_ME))
  })
  it('ends on your plan in the next round with Priya and Moss locked in', () => {
    expect(r.at.next.phase).toBe('plan')
    expect(r.at.next.players[HEAT_PRIYA].plan).toBeTruthy()
    expect(r.at.next.players[HEAT_MOSS].plan).toBeTruthy()
    expect(heatMine(r.at.next)).toBe(true)
  })
  it('turns away a wrong plan', () => {
    const st = r.at.lock
    const wrong = submitPlan(st, HEAT_ME, 2, ['s4', 's3'])!
    const step = HEAT_TUTORIAL.steps.find(s => s.id === 'lock')!
    expect(step.accept!(st, wrong)).toBe(false)
  })
})

describe('the Heat tutorial, part two', () => {
  const r = replay(HEAT_TUTORIAL_2, HEAT_RULES)
  const t = (id: string) => r.at[id]
  it('has you last, with adrenaline', () => {
    const st = heatStart2()
    expect(st.adrenaline).toEqual([HEAT_ME])
    expect(Math.min(...Object.values(st.players).map(p => p.dist))).toBe(st.players[HEAT_ME].dist)
  })
  it('puts Moss and Priya side by side at 24, and you at the reveal waiting', () => {
    expect(t('adr').turn?.pid).toBe(HEAT_ME)
    expect(t('adr').turn?.adrenaline).toBe(true)
    expect(t('adr').players[HEAT_MOSS].dist).toBe(24)
    expect(t('adr').players[HEAT_PRIYA].dist).toBe(24)
    expect(t('adr').players[HEAT_ME].dist).toBe(21)
  })
  it('flips the 2 on top of your deck for the boost', () => {
    expect(t('flip').turn?.boosted).toBe(true)
    expect(t('flip').turn?.speed).toBe(7 + 1 + 2)
    expect(t('flip').players[HEAT_ME].engine).toBe(3)
  })
  it('offers the slipstream and takes it, with no corner crossed', () => {
    expect(t('slip').turn?.step).toBe('slipstream')
    expect(t('after').turn?.slipped).toBe(true)
    expect(t('after').turn?.paid).toBe(0)
    expect(t('after').players[HEAT_ME].dist).toBeGreaterThan(24)
  })
  it('ends with a new round and your seven cards, Stress still in hand', () => {
    expect(t('end').round).toBe(6)
    expect(t('end').players[HEAT_ME].hand).toHaveLength(7)
    expect(t('end').players[HEAT_ME].hand.filter((c: HeatCard) => c === 'X')).toHaveLength(2)
  })
})

describe('the screen’s writes', () => {
  it('a patch from heatPatch rebuilds the table the move made', () => {
    let st = heatStart()
    const moves: HeatMove[] = [{ t: 'plan', pid: HEAT_ME, gear: 2, cards: ['s4', 's4'] }]
    for (const m of moves) {
      const n = applyHeatMove(st, m)!
      const back = applyPaths(st, heatPatch(st, n), normalizeHeat)
      expect(back).toEqual(normalizeHeat(JSON.parse(JSON.stringify(n))))
      st = back
    }
    // the bots plan and reveal, then a cooldown on your turn, through patches
    for (let i = 0; i < 20 && !heatMine(st); i++) {
      const n = heatBot(st)!
      st = applyPaths(st, heatPatch(st, n), normalizeHeat)
    }
    expect(st.turn?.pid).toBe(HEAT_ME)
    const c = cooldown(st, HEAT_ME, 1)!
    expect(applyPaths(st, heatPatch(st, c), normalizeHeat)).toEqual(normalizeHeat(JSON.parse(JSON.stringify(c))))
  })
})
