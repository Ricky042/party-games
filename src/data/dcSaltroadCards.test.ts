// Saltroad's cards (docs/games/dc-saltroad.md): the counts and shapes the rules rely on.
import { describe, expect, it } from 'vitest'
import type { DcCard } from '../types/dc'
import type { WlOp } from './dcWolCards'
import { srText } from './srText'
import { passiveKindOf } from '../utils/dc/wolPassives'
import { SR_ALL, SR_BOONS, SR_CALAMITIES, SR_HOUSES, SR_MAIN_DECK, SR_MASTERS, SR_RING } from './dcSaltroadCards'

const houseOf = (c: (typeof SR_MAIN_DECK)[number]) => c.wl?.colour as string
const neighbours = (a: string, b: string) => {
  const i = SR_RING.indexOf(a as never), j = SR_RING.indexOf(b as never)
  return i >= 0 && j >= 0 && (Math.abs(i - j) === 1 || Math.abs(i - j) === SR_RING.length - 1)
}
/** Every op, nested ones included. */
function opsIn(ops: WlOp[] | undefined, out: WlOp[] = []): WlOp[] {
  for (const op of ops ?? []) {
    out.push(op)
    for (const v of Object.values(op)) if (Array.isArray(v) && v.length && typeof v[0] === 'object' && v[0] && 'k' in v[0]) opsIn(v as WlOp[], out)
  }
  return out
}

describe('Saltroad cards', () => {
  it('180 designs, 192 copies: 40 a House (43 copies, by cost 9 / 15 / 11 / 5) and 20 pair cards', () => {
    expect(SR_MAIN_DECK).toHaveLength(180)
    expect(SR_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBe(192)
    for (const h of Object.keys(SR_HOUSES)) {
      const own = SR_MAIN_DECK.filter(c => houseOf(c) === h && !c.wl?.pair)
      expect(own.length, h).toBe(40)
      expect(own.reduce((n, c) => n + c.copies, 0), h).toBe(43)
      const band = (lo: number, hi: number) => own.filter(c => c.cost >= lo && c.cost <= hi)
      expect(band(1, 2).length, `${h} 1-2`).toBe(9)
      expect(band(1, 2).filter(c => c.copies === 2).length, `${h} 1-2 doubles`).toBe(3)
      expect(band(3, 4).length, `${h} 3-4`).toBe(15)
      expect(band(5, 6).length, `${h} 5-6`).toBe(11)
      expect(band(7, 8).length, `${h} 7-8`).toBe(5)
    }
    const pairs = SR_MAIN_DECK.filter(c => c.wl?.pair)
    expect(pairs).toHaveLength(20)
    const houses = SR_RING as string[]
    for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) {
      const a = houses[i], b = houses[j]
      expect(pairs.filter(c => [houseOf(c), c.wl!.pair].sort().join() === [a, b].sort().join()).length, `${a}+${b}`).toBe(neighbours(a, b) ? 4 : 2)
    }
  })

  it('every id starts sr and is unique', () => {
    const ids = SR_ALL.map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id.startsWith('sr'), id).toBe(true)
  })

  it('a Raid only hands out Thirst or puts a card back on top', () => {
    for (const c of SR_MAIN_DECK) for (const op of opsIn(c.wl?.fx)) {
      if (op.k !== 'attack') continue
      for (const f of opsIn((op as { foe: WlOp[] }).foe)) expect(['weakness', 'topdeckHand'], c.id).toContain(f.k)
    }
  })

  it('Caravan lines sit on Caravan cards, each trigger bounded', () => {
    for (const c of SR_MAIN_DECK) {
      if (c.wl?.caravanOnly) expect(c.wl.caravan, c.id).toBe(true)
      for (const t of c.wl?.on ?? []) expect(t.limit ?? 1, c.id).toBeLessThanOrEqual(3)
    }
  })

  it('ten Masters, each with a Vow and its own Boon; ten Calamities with a toll', () => {
    expect(SR_MASTERS).toHaveLength(10)
    const boons = new Set(SR_BOONS.map(b => b.id))
    for (const m of SR_MASTERS) { expect(m.vow.n, m.id).toBeGreaterThan(0); expect(boons.has(m.cmd as string), m.id).toBe(true) }
    expect(SR_CALAMITIES).toHaveLength(10)
    expect(SR_CALAMITIES[0].id).toBe('srcSphinx')
    for (const c of SR_CALAMITIES) {
      expect(passiveKindOf(c.id), c.id).toBeTruthy()
      expect(c.wl?.risen, c.id).toBeTruthy()
      expect(!!c.firstAppearance, c.id).toBe(c.id !== 'srcSphinx')
      expect(c.text, c.id).not.toContain('‹?')
    }
    for (const c of SR_CALAMITIES) expect(c.wl?.toll, c.id).toBeGreaterThan(0)
  })

  it('every card says what its data does (srText knows every op)', () => {
    for (const c of SR_MAIN_DECK) {
      expect(c.text, c.id).toBe(srText(c.wl!, { defense: c.defense }))
      expect(c.text, c.id).not.toMatch(/‹\?/)
      expect(c.text.length, c.id).toBeGreaterThan(5)
    }
  })
})

/** Every op on a card: its own, its Ward's, its Caravan lines' and its once-a-turn ability's. */
const allOps = (c: DcCard) => opsIn([...(c.wl?.fx ?? []), ...(c.wl?.defend ?? []), ...(c.wl?.on ?? []).flatMap(t => t.ops), ...(c.wl?.use?.ops ?? [])])
const sumOf = (ops: WlOp[], k: string) => ops.reduce((n, o) => n + (o.k === k ? ((o as { n?: number }).n ?? 1) : 0), 0)
/** Water-equivalents of the unconditional and the conditional parts of a card's own line (the spec's budget units). */
function worth(ops: WlOp[]): number {
  let w = 0
  for (const o of ops) {
    if (o.k === 'power') w += (o.n ?? 0) + (o.per ? (o.max ?? 2) / 2 : 0)
    else if (o.k === 'draw') w += 1.5 * o.n
    else if (o.k === 'omen') w += 2 * o.n
    else if (o.k === 'mirage') w += 0.8 * o.n
    else if (o.k === 'cache') w += 0.8 * o.n
    else if (o.k === 'attack') w += 1
  }
  return w
}

describe('Saltroad cards: the hard rules (docs/games/dc-saltroad.md "Effect budget")', () => {
  it('1. no card draws more than 2; draw 2 only at cost 5 or more, with at most +1 Water', () => {
    for (const c of SR_MAIN_DECK) for (const o of allOps(c)) {
      if (o.k !== 'draw') continue
      expect(o.n, c.id).toBeLessThanOrEqual(2)
      if (o.n === 2) { expect(c.cost, c.id).toBeGreaterThanOrEqual(5); expect(sumOf(c.wl?.fx ?? [], 'power'), c.id).toBeLessThanOrEqual(1) }
    }
  })

  it('2. a Caravan card draws at most 1 a turn, and at most 8 Caravan cards draw', () => {
    const drawers = SR_MAIN_DECK.filter(c => c.wl?.caravan && (c.wl.on ?? []).some(t => sumOf(opsIn(t.ops), 'draw')))
    for (const c of drawers) for (const t of c.wl!.on!) expect(sumOf(opsIn(t.ops), 'draw') * (t.limit ?? 1), c.id).toBeLessThanOrEqual(1)
    expect(drawers.length).toBeLessThanOrEqual(8)
  })

  it('3. no card both draws and makes Omens; 4. at most 1 Omen a card (2 on a 7-8 capstone)', () => {
    for (const c of SR_MAIN_DECK) {
      const ops = allOps(c)
      expect(sumOf(ops, 'draw') > 0 && sumOf(ops, 'omen') > 0, c.id).toBe(false)
      expect(sumOf(ops, 'omen'), c.id).toBeLessThanOrEqual(c.cost >= 7 ? 2 : 1)
    }
  })

  it('5. every Caravan trigger has a limit of 3 or less; no card returns itself', () => {
    for (const c of SR_MAIN_DECK) {
      for (const t of c.wl?.on ?? []) expect(t.limit ?? 1, c.id).toBeLessThanOrEqual(3)
      for (const o of allOps(c)) expect(o.k === 'take' || o.k === 'recall', c.id).toBe(false)
    }
  })

  it('6. a conditional card gives at least half its budget unconditionally', () => {
    for (const c of SR_MAIN_DECK) {
      const fx = c.wl?.fx ?? []
      const plain = fx.filter(o => o.k !== 'if' && o.k !== 'devour')
      if (plain.length === fx.length || c.wl?.caravanOnly) continue
      // half the budget, in whole Water (the spec's Road-Singer: 2 of a 4.5 budget)
      expect(worth(plain), c.id).toBeGreaterThanOrEqual(Math.floor((c.cost - 0.5) / 2))
    }
  })

  it('7. a Raid gives at most +2 Water; 8. no Legend for a count', () => {
    for (const c of SR_MAIN_DECK) {
      if (c.attack) expect(sumOf(opsIn(c.wl?.fx), 'power'), c.id).toBeLessThanOrEqual(2)
      expect(c.wl?.vp, c.id).toBeUndefined()
    }
  })
})
