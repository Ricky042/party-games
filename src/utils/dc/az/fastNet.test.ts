// Net v5's WebAssembly kernel (docs/az.md, S5) says what the reference (net.ts) says, within 1e-3 (the figures it
// prints are the real ones, far under), both builds of it (fused multiply-add and plain), over real decisions of 2 to 5
// players and over the longest lists there can be; and the same bits whatever it was asked before.
import { describe, expect, it } from 'vitest'
import { MAX_OPT, MAX_TOK, encode, type Enc } from './encode'
import { AzFastNet, ZONE_SLOTS, azNetWith } from './fastNet'
import { kernelBytes } from './kernel'
import { AzNet, randomWeights } from './net'
import { madeUpEnc, pointsOf, stressWeights } from './testkit'

const real = [2, 3, 4, 5].flatMap(n => pointsOf(n, 0))
  .filter((_, i) => i % 29 === 0)
  .map(pt => ({ d: encode(pt.st, pt.pid, pt.ask, pt.choices).enc, players: pt.st.seatOrder.length }))
const made = [
  madeUpEnc(1), madeUpEnc(2), madeUpEnc(3, MAX_TOK, 1), madeUpEnc(4, 1, MAX_OPT), madeUpEnc(5, 0, 0), madeUpEnc(6, 0, 7),
  madeUpEnc(7, 1023, 33), madeUpEnc(8, 17, 511),
].map((d, i) => ({ d, players: 2 + (i % 4) }))

const bitsOf = (v: ArrayLike<number>) => Array.from(new Uint32Array(Float32Array.from(v).buffer))

const PARTS = ['context', 'logits', 'value', 'side'] as const
type Says = Record<(typeof PARTS)[number], ArrayLike<number>>
function says(net: AzNet, d: Enc, players: number): Says {
  const context = net.context(d)
  return { context, logits: net.logits(d, context), value: net.value(context, players), side: net.sideRaw(context) }
}

/** The largest absolute difference in each output, over `sample`; and the largest size of each, to read it against. */
function apart(plain: AzNet, other: AzNet, sample: { d: Enc; players: number }[]) {
  const err = { context: 0, logits: 0, value: 0, side: 0 }, size = { context: 0, logits: 0, value: 0, side: 0 }
  for (const { d, players } of sample) {
    const a = says(plain, d, players), b = says(other, d, players)
    for (const part of PARTS) {
      expect(b[part].length).toBe(a[part].length)
      for (let i = 0; i < a[part].length; i++) {
        const e = Math.abs(a[part][i] - b[part][i])
        if (!(e <= err[part])) err[part] = e
        size[part] = Math.max(size[part], Math.abs(a[part][i]))
      }
    }
  }
  return { err, size }
}
const show = (r: ReturnType<typeof apart>) => PARTS.map(p => `${p} ${r.err[p].toExponential(1)} (of ${r.size[p].toPrecision(3)})`).join(', ')

describe('az net v5: the kernel', () => {
  it('runs on the engine asked for', () => {
    const w = randomWeights(1)
    const fma = new AzFastNet(w, 'fma'), simd = new AzFastNet(w, 'simd')
    expect([fma.kind, simd.kind, new AzFastNet(w).kind]).toEqual(['fma', 'simd', 'fma'])
    expect(WebAssembly.validate(kernelBytes('fma'))).toBe(true)
    expect(WebAssembly.validate(kernelBytes('simd'))).toBe(true)
    // the plain build rounds the product before adding, whatever the processor
    expect(simd.fuses).toBe(false)
    expect(typeof fma.fuses).toBe('boolean')
    expect(azNetWith(w, 'plain').constructor).toBe(AzNet)
    expect(azNetWith(w)).toBeInstanceOf(AzFastNet)
    expect((azNetWith(w, 'simd') as AzFastNet).kind).toBe('simd')
  })

  it.each([['blank', randomWeights(1)], ['stressed', stressWeights(8)]] as const)('says what the reference says, within 1e-3 (%s weights)', (name, w) => {
    expect(real.length).toBeGreaterThan(150)
    expect(new Set(real.map(s => s.players)).size).toBe(4)
    const plain = new AzNet(w)
    for (const kind of ['fma', 'simd'] as const) {
      const fast = new AzFastNet(w, kind)
      for (const [what, sample] of [['real', real], ['long', made]] as const) {
        const r = apart(plain, fast, sample)
        console.log(`az kernel ${kind}, ${name}, ${sample.length} ${what}: ${show(r)}`)
        for (const part of PARTS) expect(r.err[part]).toBeLessThan(1e-3)
      }
    }
  })

  it('says the same bits whatever it was asked before, and hands out a context the caller may keep', () => {
    const w = stressWeights(3)
    const a = new AzFastNet(w), b = new AzFastNet(w)
    const some = [...real.slice(0, 40), made[0]]
    const first = some.map(({ d, players }) => says(a, d, players))
    // another net, the other way round: its caches fill in another order
    const second = [...some].reverse().map(({ d, players }) => says(b, d, players)).reverse()
    expect(second).toEqual(first)
    const held = a.context(some[0].d)
    const was = held.slice()
    a.logits(some[5].d)
    a.value(a.context(some[7].d), 4)
    expect(held).toEqual(was)
    expect(a.logits(some[0].d, held)).toEqual(first[0].logits)
    expect(held).toEqual(was)
  })

  it('says the same bits with its zone products kept as without, over whole decisions in order and again', () => {
    const w = stressWeights(5)
    const sample = [...pointsOf(4, 1), ...pointsOf(2, 2)]
      .map(pt => encode(pt.st, pt.pid, pt.ask, pt.choices).enc)
      .filter((_, i) => i % 3 === 0)
      .concat(made.map(m => m.d))
    const none = new AzFastNet(w, 'auto', 0)
    const wanted = sample.map(d => none.context(d))
    expect(none.zoneHits + none.zoneMisses).toBe(0)
    // the full table, and one so small that its slots are taken from each other all the time
    for (const slots of [ZONE_SLOTS, 2]) {
      const net = new AzFastNet(w, 'auto', slots)
      for (let pass = 0; pass < 2; pass++) sample.forEach((d, i) => expect(bitsOf(net.context(d))).toEqual(bitsOf(wanted[i])))
      expect(net.zoneHits).toBeGreaterThan(0)
      expect(net.zoneMisses).toBeGreaterThan(0)
      console.log(`az zone products, ${slots} slots: ${net.zoneHits} kept, ${net.zoneMisses} worked out`)
    }
    expect(() => new AzFastNet(w, 'auto', 3)).toThrow('power of two')
  })

  it('refuses more options than the encoder gives, and cards it does not know', () => {
    const net = new AzFastNet(randomWeights(1))
    expect(() => net.logits(madeUpEnc(1, 4, MAX_OPT + 1))).toThrow('options')
    const bad = madeUpEnc(1, 4, 2)
    bad.tokCard[1] = 5000
    expect(() => net.context(bad)).toThrow('card 5000')
  })
})
