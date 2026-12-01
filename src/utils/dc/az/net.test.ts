// Net v5, the reference (docs/az.md, S5): the weights' layout and manifest, a fresh net from a seed (near-uniform
// policy and value), what the forward pass must and mustn't depend on, and the search running on it.
import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import { mulberry32 } from '../bots/rng'
import { CARD_DIM, CARD_HASH, NCARDS, rulesHash } from './cards'
import { E, G, K, S, SEATS, X, Z, encode, type Enc } from './encode'
import { AzFastNet } from './fastNet'
import { AzNet, EC, H, PARAMS, SHAPES, SIDE, azBrain, flatOf, netManifest, randomWeights, softmax, weightsFrom } from './net'
import { gumbelSearch, searchBot } from './search'
import { madeUpEnc, pointsOf, stressWeights } from './testkit'
import type { Point } from './walker'

const points = [2, 3, 4, 5].flatMap(n => pointsOf(n, 0))
const some = points.filter((_, i) => i % 37 === 0)
const sample = some.map(pt => ({ d: encode(pt.st, pt.pid, pt.ask, pt.choices).enc, players: pt.st.seatOrder.length }))
const withOptions = sample.filter(s => s.d.nOpt > 2)

/** the least a context moves by when two cards trade an extra */
const SWAP_MOVES = 1e-4

const apart = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  expect(a.length).toBe(b.length)
  let m = 0
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]))
  return m
}

/** `d` with its tokens in another order (the options pointing where their tokens went). */
function shuffledTokens(d: Enc, seed: number): Enc {
  const r = mulberry32(seed)
  const order = Array.from({ length: d.nTok }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  const tokCard = new Uint16Array(d.nTok), tokZone = new Uint8Array(d.nTok), tokX = new Float32Array(d.nTok * E), now = new Int32Array(d.nTok)
  order.forEach((from, to) => { now[from] = to; tokCard[to] = d.tokCard[from]; tokZone[to] = d.tokZone[from]; tokX.set(d.tokX.subarray(from * E, from * E + E), to * E) })
  return { ...d, tokCard, tokZone, tokX, optTok: Int16Array.from(d.optTok, t => (t < 0 ? -1 : now[t])) }
}

/** `d` with the options `which`, in that order. */
function optionsOf(d: Enc, which: number[]): Enc {
  const pairs = <T extends Uint16Array | Int16Array>(a: T, make: new (n: number) => T) => { const out = new make(which.length * 2); which.forEach((i, j) => { out[j * 2] = a[i * 2]; out[j * 2 + 1] = a[i * 2 + 1] }); return out }
  const optNum = new Float32Array(which.length * K)
  which.forEach((i, j) => optNum.set(d.optNum.subarray(i * K, i * K + K), j * K))
  return { ...d, nOpt: which.length, optKind: Uint8Array.from(which, i => d.optKind[i]), optCard: pairs(d.optCard, Uint16Array), optTok: pairs(d.optTok, Int16Array), optNum }
}

describe('az net v5: layout and manifest', () => {
  it('lays its weights out as it says', () => {
    expect(new Set(SHAPES.map(([n]) => n)).size).toBe(SHAPES.length)
    expect(SHAPES.reduce((t, [, s]) => t + s.reduce((a, b) => a * b, 1), 0)).toBe(PARAMS)
    // a change here is a new layout: model.py reads it from the manifest, but no saved weights would load
    expect(PARAMS).toBe(2_336_817)
    expect(SHAPES.find(([n]) => n === 'U')![1]).toEqual([EC, EC])
    expect(SHAPES.find(([n]) => n === 'C1')![1]).toEqual([256, CARD_DIM])
    expect(SHAPES.find(([n]) => n === 'Wz')![1]).toEqual([Z, H, EC])
    expect(SHAPES.find(([n]) => n === 'Wg')![1]).toEqual([H, G])
    expect(SHAPES.find(([n]) => n === 'Ws')![1]).toEqual([H, SEATS * S])
    expect(SHAPES.find(([n]) => n === 'S2')![1]).toEqual([SIDE, 128])
    const w = randomWeights(2)
    const flat = flatOf(w)
    expect(Buffer.from(flatOf(weightsFrom(flat)).buffer).equals(Buffer.from(flat.buffer))).toBe(true)
    expect(() => weightsFrom(flat.subarray(1))).toThrow('weights')
  })

  it('has a manifest: the encoder, the cards, the rules, the layout and the count', () => {
    const m = netManifest()
    expect(m).toMatchObject({ encoder: 5, net: 5, G, SEATS, S, K, E, Z, cards: NCARDS, cardDim: CARD_DIM, cardHash: CARD_HASH, rulesHash: rulesHash(), params: PARAMS })
    expect(m.layout.map(([n]) => n)).toEqual(SHAPES.map(([n]) => n))
    expect(JSON.parse(JSON.stringify(m))).toEqual(m)
  })

  it('starts the same from the same seed, and otherwise from another', () => {
    const bytes = (seed: number) => Buffer.from(flatOf(randomWeights(seed)).buffer)
    expect(bytes(3).equals(bytes(3))).toBe(true)
    expect(bytes(3).equals(bytes(4))).toBe(false)
    expect(flatOf(randomWeights(3)).every(Number.isFinite)).toBe(true)
  })
})

describe('az net v5: a blank net', () => {
  it.each([1, 2])('has near-uniform odds and win shares (seed %i)', seed => {
    const net = new AzFastNet(randomWeights(seed))
    const bad: string[] = []
    let leastEven = 1, widest = 0
    sample.forEach(({ d, players }, i) => {
      const ctx = net.context(d)
      if (d.nOpt > 1) {
        const p = softmax(net.logits(d, ctx))
        const even = -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0) / Math.log(d.nOpt)
        leastEven = Math.min(leastEven, even)
      }
      const v = net.value(ctx, players)
      if (v.length !== players || Math.abs(v.reduce((a, b) => a + b, 0) - 1) > 1e-9) bad.push(`value ${i}`)
      for (const x of v) widest = Math.max(widest, Math.abs(x - 1 / players))
      if (net.sideRaw(ctx).some(x => Math.abs(x) > 0.5)) bad.push(`side ${i}`)
    })
    expect(bad).toEqual([])
    expect(leastEven).toBeGreaterThan(0.999)
    expect(widest).toBeLessThan(0.05)
  })
})

describe('az net v5: the forward pass', () => {
  const net = new AzNet(stressWeights(5, 20))
  const few = [...withOptions.filter((_, i) => i % 9 === 0).map(s => s.d), madeUpEnc(1, 300, 40)]

  it('does not read the order of the tokens', () => {
    for (const [i, d] of few.entries()) {
      const other = shuffledTokens(d, i + 1)
      expect(apart(net.context(d), net.context(other))).toBeLessThan(1e-9)
      expect(apart(net.logits(d), net.logits(other))).toBeLessThan(1e-8)
    }
  })

  it('moves its logits with its options', () => {
    for (const [i, d] of few.entries()) {
      const r = mulberry32(i + 9)
      const order = Array.from({ length: d.nOpt }, (_, j) => j).sort(() => r() - 0.5)
      const l = net.logits(d)
      expect(apart(net.logits(optionsOf(d, order)), Float64Array.from(order, j => l[j]))).toBeLessThan(1e-8)
    }
  })

  it('mixes the options: with one gone, the others score otherwise', () => {
    const d = few.find(x => x.nOpt > 3)!
    const l = net.logits(d)
    const rest = Array.from({ length: d.nOpt - 1 }, (_, j) => j)
    expect(apart(net.logits(optionsOf(d, rest)), l.subarray(0, d.nOpt - 1))).toBeGreaterThan(1e-6)
  })

  it('reads where an option\'s card is, and its token\'s extras', () => {
    const d = madeUpEnc(3, 12, 4)
    d.optTok.set([2, -1, -1, -1, -1, -1, -1, -1])
    const base = net.logits(d)[0]
    const zone = Uint8Array.from(d.tokZone)
    zone[2] = (zone[2] + 1) % Z
    expect(Math.abs(net.logits({ ...d, tokZone: zone })[0] - base)).toBeGreaterThan(1e-6)
    const x = Float32Array.from(d.tokX)
    x[2 * E + 6] += 1
    expect(Math.abs(net.logits({ ...d, tokX: x })[0] - base)).toBeGreaterThan(1e-6)
    expect(Math.abs(net.logits({ ...d, optTok: Int16Array.from(d.optTok).fill(-1) })[0] - base)).toBeGreaterThan(1e-6)
  })

  it('says something at the edges: no tokens, no options, one option', () => {
    expect(net.logits(madeUpEnc(4, 0, 0)).length).toBe(0)
    expect(net.logits(madeUpEnc(4, 0, 1)).every(Number.isFinite)).toBe(true)
    const ctx = net.context(madeUpEnc(4, 0, 0))
    expect(ctx.length).toBe(H)
    expect(net.value(ctx, 2).length).toBe(2)
    const side = net.side(ctx, 3)
    expect([side.vp.length, side.beaten.length, Number.isFinite(side.turns)]).toEqual([3, 3, true])
  })
})

/** `d` with extra `k` of tokens `a` and `b` changed over. */
function swapped(d: Enc, a: number, b: number, k: number): Enc {
  const tokX = Float32Array.from(d.tokX)
  tokX[a * E + k] = d.tokX[b * E + k]
  tokX[b * E + k] = d.tokX[a * E + k]
  return { ...d, tokX }
}

/** Two tokens of one zone, of different cards, that differ in extra `k`. */
function pairOf(d: Enc, k: number): [number, number] | null {
  for (let a = 0; a < d.nTok; a++) {
    if (d.tokX[a * E + k] === 0) continue
    for (let b = 0; b < d.nTok; b++) if (d.tokZone[a] === d.tokZone[b] && d.tokCard[a] !== d.tokCard[b] && d.tokX[a * E + k] !== d.tokX[b * E + k]) return [a, b]
  }
  return null
}

/** No seeded game takes control of a borrowed card, so: the same real rooms with a card of the deciding seat's hand
 *  held that way. */
function controlled(pt: Point): Point | null {
  const t = pt.st.turn, hand = pt.st.players[pt.pid].hand
  const foe = pt.st.seatOrder.find(id => id !== pt.pid)
  if (!t || !foe || new Set(hand.map(c => c.split('#')[0])).size < 2) return null
  return { ...pt, st: { ...pt.st, turn: { ...t, borrowed: [{ inst: hand[0], slot: 0, control: true, owner: foe }] } } }
}

describe('az net v5: a token\'s extras stay with its card', () => {
  // a zone's tokens are summed, so this holds only if a card and its extras meet in something that isn't linear first
  const rooms = [...points, ...pointsOf(3, 1)]
  const found = new Map<number, { d: Enc; a: number; b: number }[]>()
  const wanted = (k: number) => (found.get(k)?.length ?? 0) < 4
  const keep = (pt: Point) => {
    const d = encode(pt.st, pt.pid, pt.ask, pt.choices).enc
    for (const k of Object.values(X)) {
      if (!wanted(k)) continue
      const p = pairOf(d, k)
      if (p) found.set(k, [...(found.get(k) ?? []), { d, a: p[0], b: p[1] }])
    }
  }
  for (let i = 0; i < rooms.length; i += 3) keep(rooms[i])
  for (const k of Object.values(X)) for (let i = 0; i < rooms.length && !found.has(k); i++) keep(rooms[i])
  for (const pt of rooms.map(controlled).filter((x): x is Point => !!x).slice(0, 40)) keep(pt)

  const nets = [
    ['reference, blank', new AzNet(randomWeights(1))], ['reference, stressed', new AzNet(stressWeights(5, 20))],
    ['kernel, blank', new AzFastNet(randomWeights(1))], ['kernel, stressed', new AzFastNet(stressWeights(5, 20))],
  ] as const

  it.each(Object.entries(X))('%s: changed over between two cards of a zone, the context changes', (name, k) => {
    const cases = found.get(k) ?? []
    expect(cases.length, name).toBeGreaterThan(0)
    for (const [what, net] of nets) {
      const moved = cases.map(({ d, a, b }) => apart(net.context(d), net.context(swapped(d, a, b, k))))
      // far over what the order of a sum can do in float32
      expect(Math.min(...moved), `${name}, ${what}`).toBeGreaterThan(SWAP_MOVES)
    }
  })
})

describe('az net v5: the search runs on it', () => {
  const w = randomWeights(11)

  it('works the trunk out once for a decision\'s logits and value', () => {
    const net = new AzFastNet(w)
    let asked = 0
    const context = net.context.bind(net)
    net.context = d => { asked++; return context(d) }
    const brain = azBrain(net)
    const pt = points.find(p => p.choices.length > 2)!
    const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
    const l = brain.logits(r.enc)
    const v = brain.value(r.enc, pt.st.seatOrder.length)
    expect(asked).toBe(1)
    expect(Array.from(l)).toEqual(Array.from(net.logits(r.enc)))
    expect(v.length).toBe(pt.st.seatOrder.length)
  })

  it('searches decisions with the reference and the kernel', () => {
    const brains = [azBrain(new AzNet(w), 'plain'), azBrain(new AzFastNet(w), 'fast')]
    const picked = points.filter(p => p.ask.kind === 'move' && p.choices.length > 3).filter((_, i) => i % 97 === 0).slice(0, 4)
    expect(picked.length).toBe(4)
    for (const pt of picked) {
      for (const brain of brains) {
        const r = gumbelSearch(brain, pt, { n: 8, depth: 1, gumbel: true }, mulberry32(2))
        expect(r.searched).toBe(true)
        expect(r.refused).toBe(0)
        expect(r.pi.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
        expect(r.index).toBeGreaterThanOrEqual(0)
        expect(r.index).toBeLessThan(pt.choices.length)
      }
    }
  })

  it('plays a game\'s first moves searched, none refused', () => {
    const bot = searchBot(azBrain(new AzFastNet(w)), { n: 4, depth: 0, gumbel: true })
    const rec = runGame({ set: 'wol', players: 4, seed: 91, game: 0, bots: bot, roundTripEvery: 0, keepLog: false, moveCap: 120 })
    expect(rec.issues.filter(i => i.kind !== 'moveCap' && i.kind !== 'noBuy')).toEqual([])
    expect(rec.answerFallbacks).toEqual([])
    expect(rec.moves).toBeGreaterThan(50)
  })
})
