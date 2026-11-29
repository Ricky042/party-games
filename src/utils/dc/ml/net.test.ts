import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import { mulberry32 } from '../bots/rng'
import { CARD_IDS, G, K, Z, type Decision } from './encode'
import { FastNet, engineOf, netWith } from './fastNet'
import { Net, SHAPES, randomWeights, type Weights } from './net'
import { netBot, type Step } from './netBot'

/** Decisions out of seeded games, 2 to 5 players, with the player count each was made at. */
function decisions(): { d: Decision; players: number }[] {
  const steps: Step[] = []
  const bot = netBot(new Net(randomWeights(4)), { sample: true, record: s => steps.push(s) })
  for (let g = 0; g < 4; g++) runGame({ set: 'wol', players: 2 + g, seed: 31, game: g, bots: bot, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 700 })
  return steps.filter((_s, i) => i % 3 === 0).map(({ d }) => ({ d, players: d.glob.slice(0, 4).indexOf(1) + 2 }))
}

/** randomWeights leaves every bias at zero (and the norm at one): these have something in every weight */
function allWeights(seed: number): Weights {
  const w = randomWeights(seed)
  const r = mulberry32(seed)
  for (const [name] of SHAPES) for (let i = 0; i < w[name].length; i++) w[name][i] += (r() - 0.5) * 0.1
  return w
}

/** Where two lists of numbers first differ in any bit, or -1. */
function differs(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) return Math.min(a.length, b.length)
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return i
  return -1
}

/** Everything a net says about a decision. */
function says(net: Net, d: Decision, players: number) {
  const context = net.context(d)
  return { context, logits: net.logits(d), given: net.logits(d, context), value: net.value(context, players) }
}

function compare(plain: Net, nets: Record<string, Net>, sample: { d: Decision; players: number }[]) {
  const wrong: string[] = []
  sample.forEach(({ d, players }, n) => {
    const want = says(plain, d, players)
    for (const [name, net] of Object.entries(nets)) {
      const got = says(net, d, players)
      for (const part of ['context', 'logits', 'given', 'value'] as const) {
        const at = differs(want[part], got[part])
        if (at >= 0 && wrong.length < 5) wrong.push(`${name} ${part}, decision ${n}, number ${at}: ${got[part][at]} for ${want[part][at]}`)
      }
    }
  })
  return wrong
}

const sample = decisions()

describe('War of Light ML: the faster net says what the plain one says, bit for bit', () => {
  it('runs on the engine asked for', () => {
    const w = randomWeights(1)
    expect(new FastNet(w).kernel.kind).toBe('wasm')
    expect(new FastNet(w, 'ts').kernel.kind).toBe('ts')
    expect(netWith(w, 'plain').constructor).toBe(Net)
    expect(netWith(w, 'auto')).toBeInstanceOf(FastNet)
    expect([engineOf(undefined), engineOf(''), engineOf('plain'), engineOf('ts')]).toEqual(['auto', 'auto', 'plain', 'ts'])
    expect(() => engineOf('fast')).toThrow('WOL_NET_ENGINE')
  })

  it.each([['seed 1', randomWeights(1)], ['seed 2', randomWeights(2)], ['seed 3', randomWeights(3)], ['every weight set', allWeights(8)]])('over real decisions (%s)', (_name, w) => {
    expect(sample.length).toBeGreaterThan(300)
    expect(new Set(sample.map(s => s.players)).size).toBe(4)
    expect(compare(new Net(w), { ts: new FastNet(w, 'ts'), wasm: new FastNet(w) }, sample)).toEqual([])
  })

  it('with more cards than one sum takes at once, while its memory grows, and with nothing at all', () => {
    const w = allWeights(9)
    const plain = new Net(w)
    const nets = { ts: new FastNet(w, 'ts'), wasm: new FastNet(w) }
    const r = mulberry32(5)
    const many = (cards: number, from: number): Decision => ({
      glob: Float32Array.from({ length: G }, () => (r() < 0.5 ? 0 : r() - 0.5)),
      zones: Uint8Array.from({ length: cards }, (_x, i) => (from + i) % Z),
      cards: Uint16Array.from({ length: cards }, (_x, i) => (i % 11 === 0 ? 0 : 1 + ((from + i) * 7) % (CARD_IDS.length - 1))),
      options: Array.from({ length: 9 }, (_x, i) => ({ kind: i, c1: (i * 17) % CARD_IDS.length, c2: i % 2, num: Float32Array.from({ length: K }, () => (r() < 0.7 ? 0 : r())) })),
    })
    const empty: Decision = { glob: new Float32Array(G), zones: new Uint8Array(0), cards: new Uint16Array(0), options: [] }
    // thousands of different zone and card pairs: several times what the memory starts with
    const big = [many(2600, 0), many(1025, 5000), many(1024, 9000), many(3000, 12000), empty, ...sample.slice(0, 5).map(s => s.d)]
    const bytes = () => nets.wasm.kernel.pre.buffer.byteLength
    const before = bytes()
    expect(compare(plain, nets, big.map(d => ({ d, players: 3 })))).toEqual([])
    expect(bytes()).toBeGreaterThan(before + 4 * 1024 * 1024)
  })

  it('hands out a context the caller may keep', () => {
    const w = randomWeights(2)
    const plain = new Net(w)
    for (const net of [new FastNet(w, 'ts'), new FastNet(w)]) {
      const [a, b] = [sample[0], sample[sample.length - 1]]
      const held = net.context(a.d)
      const was = held.slice()
      net.logits(b.d)
      net.value(net.context(b.d), b.players)
      expect(differs(held, was)).toBe(-1)
      // and asking with it changes neither it nor the answer
      expect(differs(net.logits(a.d, held), plain.logits(a.d))).toBe(-1)
      expect(differs(net.value(held, a.players), plain.value(plain.context(a.d), a.players))).toBe(-1)
      expect(differs(held, was)).toBe(-1)
    }
  })
})
