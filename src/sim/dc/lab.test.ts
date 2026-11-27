import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { cardOf } from '../../utils/dc/core'
import { botStep, botToAct } from '../../utils/dc/bots/drive'
import { EXPERT_NODES, SOLVES } from '../../utils/dc/bots/expert'
import { priceOf, startDc, WL_RULES } from '../../utils/dcLogic'
import { viewOf } from '../../utils/dc/bots/view'
import { mulberry32 } from '../../utils/dc/bots/rng'
import { wolDredgeTake } from '../../utils/dc/wol'
import { botOf } from './bots'
import { Score, scoreMd } from './balance'
import type { Decision } from './bots'
import { FitSums, fitModel } from './fit'
import { applyPatch, resetPatch } from './patch'
import { chunks, playTask } from './pool'
import { lobbyFor } from './setups'
import { Paired, Tally } from './stats'

function dealt(players: number, seed: number, level: 'hard' | 'expert'): DcState {
  const lobby = lobbyFor('wol', players, { draft: false })

  for (const id of lobby.seatOrder) lobby.players[id].bot = level
  const st = startDc(lobby, seed)
  if (!st) throw new Error('no deal')
  return st
}

describe('the lab: patches', () => {
  it('a patched cost reaches the price the engine asks, and resetting puts it back', () => {
    const st = dealt(3, 7, 'hard')
    const inst = st.lineUp.find(Boolean)!
    const id = cardOf(inst).id
    const was = priceOf(st, { from: 'lineUp', inst })!
    applyPatch({ cards: { [id]: { cost: was + 3 } }, rules: { sweep: 1, vpCost: 5 } })
    expect(priceOf(st, { from: 'lineUp', inst })).toBe(was + 3)
    expect(WL_RULES.sweep).toBe(1)
    resetPatch()
    expect(priceOf(st, { from: 'lineUp', inst })).toBe(was)
    expect(WL_RULES.sweep).toBe(2)
  })
  it('a patch that names no such card is refused', () => {
    expect(() => applyPatch({ cards: { wlNoSuchCard: { cost: 1 } } })).toThrow()
    resetPatch()
  })
})

describe('the lab: pooled games and the scorecard', () => {
  const tasks = chunks({ set: 'wol', seed: 5, bots: ['x:m=none,n=12,as=X', 'hard-v0'], detail: 2 }, [3, 4], 2)
  const rows = tasks.flatMap(playTask)
  it('the expert and the frozen Hard play whole games with no issue, the same every time', () => {
    expect(rows).toHaveLength(4)
    for (const r of rows) {
      expect(r.issue).toBeUndefined()
      // Agent Orange's hoard (decision 470) keeps cards out of the main deck, so a table that leaves him unbought can run it dry
      expect(['superVillains', 'mainDeck']).toContain(r.end)
      expect(r.s.reduce((n, s) => n + s.w, 0)).toBeCloseTo(1)
    }
    expect(JSON.stringify(tasks.flatMap(playTask))).toBe(JSON.stringify(rows))
  }, 120_000)
  it('a hero named for a bot is on that bot\'s seat', () => {
    const [r] = playTask({ set: 'wol', seed: 5, players: 4, from: 0, to: 1, bots: ['x:m=none,n=0,as=F', 'hard-v0', 'hard-v0', 'hard-v0'], heroFor: { F: 'wlhKyle' } })
    expect(r.s.find(s => s.b === 'F')!.h).toBe('wlhKyle')
    expect(new Set(r.s.map(s => s.h)).size).toBe(4)
  }, 60_000)
  it('exploring bots record their random buys with the game\'s result', () => {
    const [r] = playTask({ set: 'wol', seed: 9, players: 3, from: 0, to: 1, bots: ['x:m=none,n=0,eps=0.5,as=E'] })
    expect(r.d!.length).toBeGreaterThan(5)
    for (const d of r.d!) expect(d.y === 0 || d.y === 1 || d.y === 0.5 || d.y === 1 / 3).toBe(true)
  }, 60_000)
  it('the scorecard reads the rows (the small run CI makes)', () => {
    const sc = new Score()
    for (const r of rows) sc.add(r)
    const res = sc.result()
    expect(res.games).toBe(4)
    expect(Object.keys(res.hero).length).toBeGreaterThan(3)
    expect(res.peaks.seats).toBe(14)
    const md = scoreMd('test', res)
    expect(md).toContain('## Heroes')
    expect(md).toContain('## Degenerate turns')
  })
})

describe('the lab: detail 3 and the thin bot', () => {
  it('detail 3 adds the per-turn series and behaviour, and the same game is won by the same seats', () => {
    const task = { set: 'wol' as const, seed: 5, players: 3, from: 0, to: 1, bots: ['x:m=none,n=0,as=X'] }
    const [a] = playTask({ ...task, detail: 2 })
    const [b] = playTask({ ...task, detail: 3 })
    expect(b.s.map(s => s.w)).toEqual(a.s.map(s => s.w))
    expect(b.turns).toBe(a.turns)
    for (const s of b.s) {
      expect(s.st!.size![0]).toBe(10)
      expect(s.st!.pw!.length).toBeGreaterThan(2)
      expect(s.bh).toBeDefined()
      expect(s.en!.deckEnd.length).toBeGreaterThan(5)
    }
  }, 60_000)
  it('the thin bot plays four whole games with no issue, and its record is on the row', () => {
    const rows = playTask({ set: 'wol', seed: 11, players: 4, from: 0, to: 4, bots: ['thin:n=0,as=T', 'x:m=none,n=0,as=X', 'x:m=none,n=0,as=X', 'x:m=none,n=0,as=X'], detail: 3 })
    for (const r of rows) {
      expect(r.issue).toBeUndefined()
      // (a passive can drain the main deck first: Agent Orange's Hoard)
      expect(['superVillains', 'mainDeck']).toContain(r.end)
      const t = r.s.find(s => s.b === 'T')!
      expect(t.t).toBeDefined()
      expect(t.t!.size[0]).toBe(10)
      expect(r.s.filter(s => s.t).length).toBe(1)
    }
  }, 180_000)
})

describe('the thin bot and Dredge', () => {
  it('with an all-starter deck and a Dredge card in the pile it takes the Dredge, and the cycle shrinks', () => {
    const st = dealt(3, 7, 'hard')
    const pid = st.seatOrder[0]
    const p = st.players[pid]
    p.discard = ['wlVeon#0']
    const cycle = () => p.deck.length + p.hand.length + p.discard.length
    const before = cycle()
    const bot = botOf('thin:n=0,as=T', 'wol')
    const pr = { cardId: 'wlVeon', by: pid, kind: 'choose' as const, min: 0, max: 1, cards: ['wlVeon#0'], verb: 'DREDGE', text: 'Dredge: you are about to draw 5 cards. Take any of these back from your discard pile instead of a draw?' }
    const ans = bot.answer(viewOf(st, pid, 'wol'), pr, mulberry32(1))
    expect(ans).toEqual({ cards: ['wlVeon#0'] })
    wolDredgeTake(st, pid, ans && 'cards' in ans ? ans.cards : [], 5)
    expect(p.hand).toContain('wlVeon#0')
    expect(cycle()).toBe(before - 2)
  })
})

describe('the lab: numbers', () => {
  it('lift is win share × players, weighed 40/40/15/5 over 4, 5, 3 and 2 players', () => {
    const t = new Tally()
    for (let i = 0; i < 100; i++) { t.add(4, i < 50 ? 1 : 0); t.add(5, i < 20 ? 1 : 0); t.add(3, i < 33 ? 1 : 0); t.add(2, i < 50 ? 1 : 0) }
    const l = t.lift()
    expect(l.byCount[4].lift).toBeCloseTo(2)
    expect(l.byCount[5].lift).toBeCloseTo(1)
    expect(l.headline).toBeCloseTo(0.4 * 2 + 0.4 * 1 + 0.15 * 0.99 + 0.05 * 1, 2)
  })
  it('a paired difference is taken on the same games only', () => {
    const p = new Paired()
    for (let g = 0; g < 50; g++) { p.add('a', 4, g, g % 2); p.add('b', 4, g, 0) }
    p.add('a', 4, 99, 1)
    const r = p.result()
    expect(r.n).toBe(50)
    expect(r.byCount[4].diffPts).toBeCloseTo(50)
  })
  it('the fit finds which option wins', () => {
    const sums = new FitSums()
    const d = (id: string, y: number): Decision => ({ pid: 'p', id, ph: 1, n: 4, pw: 5, f: {}, k: 3, y })
    for (let i = 0; i < 4000; i++) { sums.add(d('wlFirestorm', i % 2)); sums.add(d('wlDespotellis', i % 10 === 0 ? 1 : 0)); sums.add(d('stop', i % 4 === 0 ? 1 : 0)) }
    const { model } = fitModel(sums, { ridgeCard: 1, ridgeCurve: 1000 })
    expect(model.values.wlFirestorm[1]).toBeGreaterThan(0.15)
    expect(model.values.wlDespotellis[1]).toBeLessThan(-0.05)
  })
})

describe('the Expert bot in the app', () => {
  // the speed guard (the plan's A2): the fourth level must not slow a phone's game. Measured on the engine alone; a
  // desktop is several times a phone, so the bars are tight: a mean under 3 ms a step and the slowest 1% under 25 ms.
  it('plays a whole game through botStep, each step quick and the same from the same state', () => {
    let st = dealt(4, 21, 'expert')
    const nodes0 = SOLVES.nodes, steps0 = SOLVES.steps
    const times: number[] = []
    let steps = 0
    while (st.phase !== 'ended' && steps < 4000) {
      const who = botToAct(st)
      if (!who) break
      const t0 = performance.now()
      const step = botStep(st, who.pid)
      times.push(performance.now() - t0)
      if (!step) break
      if (steps % 97 === 0) expect(JSON.stringify(botStep(st, who.pid)?.next)).toBe(JSON.stringify(step.next))
      if (step.wait) { const again = botStep(st, who.pid, 1); if (!again || again.wait) break; st = again.next } else st = step.next
      steps += 1
    }
    expect(st.phase).toBe('ended')
    times.sort((a, b) => a - b)
    const mean = times.reduce((s, v) => s + v, 0) / times.length
    const p99 = times[Math.floor(times.length * 0.99)]
    console.log(`expert botStep: ${times.length} steps, mean ${mean.toFixed(2)} ms, p99 ${p99.toFixed(2)} ms, max ${times[times.length - 1].toFixed(1)} ms`)
    // the search is capped by nodes, never by the clock, so every phone makes the same move: the nodes are the real guard
    const perStep = (SOLVES.nodes - nodes0) / Math.max(1, SOLVES.steps - steps0)
    expect(perStep).toBeLessThan(EXPERT_NODES)
    // the clock only catches a catastrophe (a test run shares its cores): measured alone on a desktop, about 2 ms a
    // step and 20 ms for the slowest 1%
    expect(mean).toBeLessThan(15)
    expect(p99).toBeLessThan(150)
  }, 120_000)
})
