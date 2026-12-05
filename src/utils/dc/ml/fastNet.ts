// War of Light ML bot (docs/ml.md, "Speed"): the same network with its heavy sums done by a kernel (kernel.ts), a few
// times faster and the same numbers bit for bit (net.test.ts). For the training and eval command line (sim/dc/ml/cli.ts);
// the app plays on net.ts's Net and doesn't load this.
import { SEATS, WOL_SPACE, type CardSpace, type Decision } from './encode'
import { tsKernel, wasmKernel, type Kernel } from './kernel'
import { E, H, HO, HV, Net, matvec, softmax, type Weights } from './net'

/** plain: net.ts as it is (the reference). ts: the TypeScript kernel. auto: WebAssembly where it runs, else ts. */
export type NetEngine = 'auto' | 'ts' | 'plain'

/** A setting (WOL_NET_ENGINE) as an engine: auto when there is none. */
export function engineOf(setting: string | undefined): NetEngine {
  if (!setting) return 'auto'
  if (setting === 'auto' || setting === 'ts' || setting === 'plain') return setting
  throw new Error(`ml: WOL_NET_ENGINE is auto, ts or plain, not ${setting}`)
}

export class FastNet extends Net {
  readonly kernel: Kernel
  /** (zone, card) → its projection's number in the kernel */
  private kept = new Map<number, number>()
  private ids = new Int32Array(512)

  constructor(w: Weights, engine: 'auto' | 'ts' = 'auto') {
    super(w)
    this.kernel = (engine === 'auto' ? wasmKernel(w, this.WgT, this.BnT) : null) ?? tsKernel(w, this.WgT, this.BnT)
  }

  protected override dropProj(key?: number) {
    if (key === undefined) this.kept.clear(); else { this.kept.delete(key); super.dropProj(key) }
  }

  private keptProj(z: number, ci: number, space: CardSpace): number {
    const key = (space.tag * 64 + z) * 65536 + ci
    let id = this.kept.get(key)
    if (id === undefined) {
      const p = new Float64Array(H)
      matvec(this.w.Wz, H, E, this.embed(ci, space), p, z * H * E)
      id = this.kernel.keep(p)
      this.kept.set(key, id)
    }
    return id
  }

  /** Net.context, step for step. A copy: a caller may hold it. */
  override context(d: Decision): Float64Array {
    const w = this.w, k = this.kernel
    if (d.cards.length > this.ids.length) this.ids = new Int32Array(d.cards.length * 2)
    let n = 0
    const space = d.space ?? WOL_SPACE
    // every projection first: keeping one may move the kernel's vectors
    for (let i = 0; i < d.cards.length; i++) if (d.cards[i] !== 0) this.ids[n++] = this.keptProj(d.zones[i], d.cards[i], space)
    const pre = k.pre
    pre.set(w.bg)
    k.globals(d.glob)
    if (n) k.cards(this.ids, n)
    let mean = 0
    for (let j = 0; j < H; j++) mean += pre[j]
    mean /= H
    let v = 0
    for (let j = 0; j < H; j++) { const x = pre[j] - mean; v += x * x }
    const inv = 1 / Math.sqrt(v / H + 1e-5)
    for (let j = 0; j < H; j++) { const x = (pre[j] - mean) * inv * w.lnG[j] + w.lnB[j]; pre[j] = x > 0 ? x : 0 }
    const ctx = k.ctx
    ctx.set(w.b3)
    k.toCtx()
    for (let j = 0; j < H; j++) if (ctx[j] < 0) ctx[j] = 0
    return ctx.slice()
  }

  override logits(d: Decision, ctx = this.context(d)): Float64Array {
    const w = this.w, k = this.kernel
    k.ctx.set(ctx)
    const base = k.base, h = k.h
    base.set(w.bo)
    k.toBase()
    const out = new Float64Array(d.options.length)
    const space = d.space ?? WOL_SPACE
    for (let i = 0; i < d.options.length; i++) {
      const o = d.options[i]
      const p1 = this.cardOpt(1, o.c1, space)
      const p2 = this.cardOpt(2, o.c2, space)
      const kb = o.kind * HO
      for (let j = 0; j < HO; j++) h[j] = base[j] + p1[j] + p2[j] + w.Bk[kb + j]
      k.nums(o.num)
      let s = w.wob[0]
      for (let j = 0; j < HO; j++) if (h[j] > 0) s += w.wo[j] * h[j]
      out[i] = s
    }
    return out
  }

  override value(ctx: Float64Array, players: number): Float64Array {
    const w = this.w, k = this.kernel
    k.ctx.set(ctx)
    const h = k.hid
    h.set(w.bv1)
    k.toHid()
    for (let j = 0; j < HV; j++) if (h[j] < 0) h[j] = 0
    const z = Float64Array.from(w.bv2)
    matvec(w.V2, SEATS, HV, h, z)
    return softmax(z.subarray(0, players))
  }
}

/** A net on the engine asked for. */
export function netWith(w: Weights, engine: NetEngine): Net {
  return engine === 'plain' ? new Net(w) : new FastNet(w, engine)
}
