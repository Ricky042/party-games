import { describe, expect, it } from 'vitest'
import { WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { applyPatch, patchedCard, resetPatch } from '../patch'
import { acceptOn, ladderCandidates, newLadder, ruleCandidates, type Rework } from './ladder'
import { buildLibrary } from './library'
import { mergePatch, patchKeys, withoutKeys } from './merge'

const card = (id: string) => WL_MAIN_DECK.find(c => c.id === id)!
const lib = buildLibrary()
const ctx = (c: DcCard, over: Partial<Parameters<typeof ladderCandidates>[1]> = {}) => ({ current: c, printed: c, dir: 'nerf' as const, reworks: [] as Rework[], lib, accepts: 0, per: 99, ...over })
const at = (id: string, rung: 'cost' | 'number' | 'line' | 'makeover') => ({ ...newLadder(id), rung })

describe('ladder', () => {
  it('number rung: Amon Sur Power 2→1, the Madness Power removed, Despotellis draw removed, Soranik TWO 2→3', () => {
    const amon = ladderCandidates(at('wlAmonSur', 'number'), ctx(card('wlAmonSur'))).cands.map(c => c.label)
    expect(amon).toContain('number:fx.0.n 2→1')
    expect(amon).toContain('number:madness.0.n 1→0 (removed)')
    expect(amon).toContain('number:madness.1.n 1→0 (removed)')
    const desp = ladderCandidates(at('wlDespotellis', 'number'), ctx(card('wlDespotellis'))).cands
    const removed = desp.find(c => c.label === 'number:madness.1.n 1→0 (removed)')!
    expect(removed.patch).toEqual({ cards: { wlDespotellis: { wl: { madness: [{ k: 'power', n: 2 }] } } } })
    const sor = ladderCandidates(at('wlSoranik', 'number'), ctx(card('wlSoranik'))).cands.map(c => c.label)
    expect(sor).toContain('number:fx.2.c.min 2→3')
  })
  it('numbers stay within two of the printed value, and a cost within two', () => {
    const printed = card('wlFearGas')
    const moved = { ...printed, cost: 4, wl: { ...printed.wl!, madness: [{ k: 'power', n: 1 }] } } as DcCard
    const nums = ladderCandidates(at('wlFearGas', 'number'), ctx(moved, { printed })).cands.map(c => c.label)
    expect(nums.some(l => l.includes('madness.0.n'))).toBe(false)
    expect(ladderCandidates(at('wlFearGas', 'cost'), ctx(moved, { printed })).cands.map(c => c.label)).toEqual(['cost:copies 2→1'])
    const buff = ladderCandidates(at('wlFearGas', 'cost'), ctx(printed, { dir: 'buff' })).cands.map(c => c.label)
    expect(buff).toContain('cost:cost 2→1')
    expect(buff).not.toContain('cost:cost 2→0')
  })
  it('a candidate patch applies and changes only what it says', () => {
    const c = ladderCandidates(at('wlAmonSur', 'number'), ctx(card('wlAmonSur'))).cands.find(x => x.label === 'number:fx.0.n 2→1')!
    applyPatch(c.patch)
    expect(patchedCard('wlAmonSur').wl!.fx).toEqual([{ k: 'power', n: 1 }])
    expect(patchedCard('wlAmonSur').wl!.madness).toEqual(card('wlAmonSur').wl!.madness)
    resetPatch()
  })
  it('line rung removes a line or swaps it for a plainer op, one line a card', () => {
    const l = ladderCandidates(at('wlArkillo', 'line'), ctx(card('wlArkillo')))
    const labels = l.cands.map(c => c.label)
    expect(labels).toContain('line:drop fx.0')
    expect(labels).toContain('line:drop fx.1')
    expect(labels.some(x => x.startsWith('line:swap fx.1'))).toBe(true)
    const done = { ...at('wlArkillo', 'line'), accepted: ['line:drop fx.1'] }
    expect(ladderCandidates(done, ctx(card('wlArkillo'))).cands.every(c => c.rung !== 'line')).toBe(true)
  })
  it('makeovers come from the reworks on file; a card with none and nothing left wants one', () => {
    const rw: Rework[] = [{ card: 'wlAmonSur', label: 'plain', cost: 4, wl: { fx: [{ k: 'power', n: 3 }] } }]
    const m = ladderCandidates(at('wlAmonSur', 'makeover'), ctx(card('wlAmonSur'), { reworks: rw }))
    expect(m.cands).toHaveLength(1)
    expect(m.cands[0].patch).toEqual({ cards: { wlAmonSur: { cost: 4, wl: { fx: [{ k: 'power', n: 3 }] } } } })
    const none = ladderCandidates(at('wlAmonSur', 'makeover'), ctx(card('wlAmonSur')))
    expect(none.cands).toEqual([])
    expect(none.ladder.status).toBe('wanted')
  })
  it('escalates when a rung is tried out, and retries a rejection once after three accepts', () => {
    const c = card('wlYellowImpulse')
    let l = newLadder(c.id)
    const first = ladderCandidates(l, ctx(c))
    expect(first.cands.every(x => x.rung === 'cost')).toBe(true)
    l = first.ladder
    const second = ladderCandidates(l, ctx(c))
    expect(second.cands.every(x => x.rung !== 'cost')).toBe(true)
    expect(second.ladder.rung).not.toBe('cost')
    // after three accepts elsewhere the first rejection is eligible again, once
    const later = ladderCandidates({ ...second.ladder, rung: 'cost' }, ctx(c, { accepts: 3 }))
    expect(later.cands.map(x => x.label)).toEqual(first.cands.map(x => x.label))
    const again = ladderCandidates({ ...later.ladder, rung: 'cost' }, ctx(c, { accepts: 9 }))
    expect(again.cands.every(x => x.rung !== 'cost')).toBe(true)
    expect(acceptOn(l, 'cost:x').accepted).toEqual(['cost:x'])
  })
  it('rule levers: seed order, not in force, one value each', () => {
    const cur = { vpCost: 3, vpCopies: 60, sweep: 2, cycleCost: 1, koTax: 1, svInGame: 8, colourCap: 2, svSurcharge: 1, weaponVp: 1, vpPerTurn: 0, vpStep: 0, drawCap: 0 }
    const c = ruleCandidates(cur, ['sweep', 'vpCost'], new Set(['sweep=1']), 3)
    expect(c.map(x => x.label)).toEqual(['rule:sweep=3', 'rule:vpCost=4', 'rule:vpCopies=30'])
    expect(c[0].patch).toEqual({ rules: { sweep: 3 } })
  })
  it('merge: later wins, null stays, rules merge, the composite loads', () => {
    const a = { cards: { wlAmonSur: { cost: 4, wl: { fx: [{ k: 'power', n: 1 }], madness: null } } }, rules: { sweep: 1 } }
    const b = { cards: { wlAmonSur: { cost: 5 }, wlKryb: { copies: 1 } }, rules: { koTax: 2 } }
    const m = mergePatch(a, b)
    expect(m.cards!.wlAmonSur).toEqual({ cost: 5, wl: { fx: [{ k: 'power', n: 1 }], madness: null } })
    expect(m.rules).toEqual({ sweep: 1, koTax: 2 })
    expect(patchKeys(m).sort()).toEqual(['card:wlAmonSur', 'card:wlKryb', 'rule:koTax', 'rule:sweep'])
    applyPatch(m)
    expect(patchedCard('wlAmonSur').cost).toBe(5)
    expect(patchedCard('wlAmonSur').wl!.madness).toBeUndefined()
    expect(patchedCard('wlKryb').copies).toBe(1)
    resetPatch()
    expect(patchKeys(withoutKeys(m, ['card:wlKryb', 'rule:sweep']))).toEqual(['card:wlAmonSur', 'rule:koTax'])
    expect(JSON.parse(JSON.stringify(m))).toEqual(m)
  })
})

import { undoAccept, leavesOf } from './ladder'
describe('ladder bookkeeping', () => {
  it('undoes an accept', () => {
    const l = acceptOn(newLadder('x'), 'line:a')
    expect(undoAccept(l, 'line:a').accepted).toEqual([])
  })
  it('walks the n of a per-power op', () => {
    const leaves = leavesOf({ fx: [{ k: 'power', n: 1, per: { what: 'x' } }] } as never)
    expect(leaves.some(x => x.field === 'n' && x.op === 'power')).toBe(true)
  })
})

describe('the buff ladder mirrors the nerf one', () => {
  it('cost down by 1 or 2 (never under 1), numbers up by 1, conditions easier', () => {
    const cost = ladderCandidates(at('wlFearGas', 'cost'), ctx(card('wlFearGas'), { dir: 'buff' })).cands.map(c => c.label)
    expect(cost.every(l => !/→0|→-/.test(l))).toBe(true)
    const amon = ladderCandidates(at('wlAmonSur', 'number'), ctx(card('wlAmonSur'), { dir: 'buff' })).cands.map(c => c.label)
    expect(amon).toContain('number:fx.0.n 2→3')
    const sor = ladderCandidates(at('wlSoranik', 'number'), ctx(card('wlSoranik'), { dir: 'buff' })).cands.map(c => c.label)
    expect(sor.some(l => /c\.min 2→1/.test(l))).toBe(true)
  })
  it('line rung: swaps for a better op, or adds a line only to a card with at most one', () => {
    const lines = ladderCandidates(at('wlAmonSur', 'line'), ctx(card('wlAmonSur'), { dir: 'buff' })).cands.map(c => c.label)
    expect(lines.every(l => l.startsWith('line:swap') || l.startsWith('line:add'))).toBe(true)
    const fat = { ...card('wlAmonSur'), wl: { ...card('wlAmonSur').wl!, fx: [{ k: 'power', n: 1 }, { k: 'power', n: 1 }, { k: 'power', n: 1 }] } } as DcCard
    expect(ladderCandidates(at('wlAmonSur', 'line'), ctx(fat, { dir: 'buff' })).cands.some(c => c.label.startsWith('line:add'))).toBe(false)
  })
  it('rule levers: none when asked for none', () => {
    expect(ruleCandidates({}, [], new Set(), 0)).toEqual([])
  })
})
