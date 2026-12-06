// War of Light ML bot (docs/ml.md): the network's forward pass in plain TypeScript, the same in the simulator's
// workers and on a phone. ml/wolml/model.py is the same network in PyTorch; the parameter names, shapes and order here
// are the contract between them (a parity test checks the two agree).
//
//   card:    e[c] = W2 · relu(W1 · features(c) + b1) + b2                      (e[0], "no card", is zero)
//   context: h = relu(LN(Σ_cards Wz[zone] · e[card] + Wg · glob + bg)); ctx = relu(W3 · h + b3)
//   option:  logit = wo · relu(A · ctx + B1 · e[c1] + B2 · e[c2] + Bk[kind] + Bn · num + bo) + wob
//   value:   one logit per seat (me first, then clockwise), softmax over the seats in the game: each one's win share
//
// Everything that depends on a card alone (e[c], Wz[z]·e[c], B1·e[c], B2·e[c]) is worked out once per card and kept.
// Only ReLU, sums and LayerNorm (Math.sqrt is exact), in a fixed order: every phone gets the same numbers.
// Net below is what the app plays on and the reference: training and eval run a faster one with the same numbers
// (fastNet.ts, net.test.ts), so a change to the forward pass here is made there too.
// A card index is a card of the decision's card space (encode.ts: War of Light's, or the base set's); the weights don't
// depend on it, and the caches below keep each space's cards apart.
import { CARD_DIM, cardFeatures } from './features'
import { onWlPatchChange } from '../wolPatch'
import { CARD_SPACES, G, K, NK, SEATS, WOL_SPACE, Z, type CardSpace, type Decision } from './encode'

export const H1 = 128
export const E = 64
export const H = 256
export const HO = 128
export const HV = 64

/** name → shape, in the order the weights file stores them (row-major, out × in) */
export const SHAPES: [string, number[]][] = [
  ['W1', [H1, CARD_DIM]], ['b1', [H1]], ['W2', [E, H1]], ['b2', [E]],
  ['Wz', [Z, H, E]], ['Wg', [H, G]], ['bg', [H]], ['lnG', [H]], ['lnB', [H]],
  ['W3', [H, H]], ['b3', [H]],
  ['A', [HO, H]], ['B1', [HO, E]], ['B2', [HO, E]], ['Bk', [NK, HO]], ['Bn', [HO, K]], ['bo', [HO]], ['wo', [HO]], ['wob', [1]],
  ['V1', [HV, H]], ['bv1', [HV]], ['V2', [SEATS, HV]], ['bv2', [SEATS]],
]
export const PARAMS = SHAPES.reduce((t, [, s]) => t + s.reduce((a, b) => a * b, 1), 0)

export type Weights = Record<string, Float32Array>

/** Slice a flat buffer into named weights (the file's order). */
export function weightsFrom(flat: Float32Array): Weights {
  if (flat.length !== PARAMS) throw new Error(`ml: ${flat.length} weights, the net has ${PARAMS}`)
  const w: Weights = {}
  let at = 0
  for (const [name, shape] of SHAPES) { const n = shape.reduce((a, b) => a * b, 1); w[name] = flat.subarray(at, at + n); at += n }
  return w
}

/** Small random weights from a seed (a fresh net, for tests and the first actors). */
export function randomWeights(seed: number): Weights {
  let s = seed | 0
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const flat = new Float32Array(PARAMS)
  let at = 0
  for (const [name, shape] of SHAPES) {
    const n = shape.reduce((a, b) => a * b, 1)
    const fanIn = shape[shape.length - 1]
    const scale = name === 'lnG' ? 0 : shape.length === 1 ? 0 : Math.sqrt(2 / fanIn)
    for (let i = 0; i < n; i++) flat[at + i] = name === 'lnG' ? 1 : (rnd() * 2 - 1) * scale * Math.sqrt(3) * 0.5
    at += n
  }
  return weightsFrom(flat)
}

export function matvec(W: Float32Array, rows: number, cols: number, x: ArrayLike<number>, out: Float64Array, offset = 0) {
  for (let r = 0; r < rows; r++) {
    let s = 0
    const base = offset + r * cols
    for (let c = 0; c < cols; c++) s += W[base + c] * x[c]
    out[r] += s
  }
}

/** Every net made once `Net.track()` has been called (the simulator does, before it makes any): a patched card is forgotten by
 *  all of them. Off in the app, so nothing keeps its nets alive. */
let LIVE: Set<Net> | null = null

onWlPatchChange(ids => Net.clearCardCaches(ids))

export class Net {
  /** Forget what every net worked out for these cards (all when none are named): the simulator's patches change card data. */
  static track() { LIVE ??= new Set() }
  static clearCardCaches(ids?: ReadonlySet<string>) { for (const n of LIVE ?? []) n.clearCards(ids) }
  readonly w: Weights
  /** by card space (its tag), then card index */
  private emb: (Float64Array | undefined)[][] = []
  private zoneProj = new Map<number, Float64Array>()
  private b1e: (Float64Array | undefined)[][] = []
  private b2e: (Float64Array | undefined)[][] = []

  /** Wg and Bn transposed: their inputs are mostly zeros, so only the columns that aren't are added */
  protected WgT: Float64Array
  protected BnT: Float64Array

  constructor(w: Weights) {
    this.w = w
    LIVE?.add(this)
    this.WgT = transpose(w.Wg, H, G)
    this.BnT = transpose(w.Bn, HO, K)
  }

  /** Drop the cached embedding and projections of these cards (every card when none are named). */
  clearCards(ids?: ReadonlySet<string>) {
    if (!ids) { this.emb = []; this.b1e = []; this.b2e = []; this.zoneProj.clear(); this.dropProj(); return }
    for (const space of CARD_SPACES) {
      for (const id of ids) {
        const ci = space.index.get(id)
        if (ci === undefined) continue
        delete this.emb[space.tag]?.[ci]
        delete this.b1e[space.tag]?.[ci]
        delete this.b2e[space.tag]?.[ci]
        for (let z = 0; z < 64; z++) this.dropProj((space.tag * 64 + z) * 65536 + ci)
      }
    }
  }
  protected dropProj(key?: number) { if (key !== undefined) this.zoneProj.delete(key) }

  /** e[c]: the card's embedding (zero for index 0, "no card") */
  embed(ci: number, space: CardSpace = WOL_SPACE): Float64Array {
    const kept = (this.emb[space.tag] ??= [])
    let e = kept[ci]
    if (e) return e
    e = new Float64Array(E)
    if (ci !== 0) {
      const f = cardFeatures(space.ids[ci])
      const h = Float64Array.from(this.w.b1)
      matvec(this.w.W1, H1, CARD_DIM, f, h)
      for (let i = 0; i < H1; i++) if (h[i] < 0) h[i] = 0
      e.set(this.w.b2)
      matvec(this.w.W2, E, H1, h, e)
    }
    kept[ci] = e
    return e
  }

  private proj(z: number, ci: number, space: CardSpace): Float64Array {
    const key = (space.tag * 64 + z) * 65536 + ci
    let p = this.zoneProj.get(key)
    if (!p) { p = new Float64Array(H); matvec(this.w.Wz, H, E, this.embed(ci, space), p, z * H * E); this.zoneProj.set(key, p) }
    return p
  }

  protected cardOpt(which: 1 | 2, ci: number, space: CardSpace = WOL_SPACE): Float64Array {
    const cache = ((which === 1 ? this.b1e : this.b2e)[space.tag] ??= [])
    let p = cache[ci]
    if (!p) { p = new Float64Array(HO); if (ci !== 0) matvec(which === 1 ? this.w.B1 : this.w.B2, HO, E, this.embed(ci, space), p); cache[ci] = p }
    return p
  }

  /** The context vector (H). */
  context(d: Decision): Float64Array {
    const w = this.w
    const pre = Float64Array.from(w.bg)
    for (let c = 0; c < G; c++) {
      const x = d.glob[c]
      if (x === 0) continue
      const row = c * H
      for (let j = 0; j < H; j++) pre[j] += this.WgT[row + j] * x
    }
    for (let i = 0; i < d.cards.length; i++) {
      if (d.cards[i] === 0) continue
      const p = this.proj(d.zones[i], d.cards[i], d.space ?? WOL_SPACE)
      for (let j = 0; j < H; j++) pre[j] += p[j]
    }
    let mean = 0
    for (let j = 0; j < H; j++) mean += pre[j]
    mean /= H
    let v = 0
    for (let j = 0; j < H; j++) { const x = pre[j] - mean; v += x * x }
    const inv = 1 / Math.sqrt(v / H + 1e-5)
    for (let j = 0; j < H; j++) { const x = (pre[j] - mean) * inv * w.lnG[j] + w.lnB[j]; pre[j] = x > 0 ? x : 0 }
    const ctx = Float64Array.from(w.b3)
    matvec(w.W3, H, H, pre, ctx)
    for (let j = 0; j < H; j++) if (ctx[j] < 0) ctx[j] = 0
    return ctx
  }

  /** One logit per option. */
  logits(d: Decision, ctx = this.context(d)): Float64Array {
    const w = this.w
    const base = Float64Array.from(w.bo)
    matvec(w.A, HO, H, ctx, base)
    const out = new Float64Array(d.options.length)
    const h = new Float64Array(HO)
    const space = d.space ?? WOL_SPACE
    for (let i = 0; i < d.options.length; i++) {
      const o = d.options[i]
      const p1 = this.cardOpt(1, o.c1, space)
      const p2 = this.cardOpt(2, o.c2, space)
      const kb = o.kind * HO
      for (let j = 0; j < HO; j++) h[j] = base[j] + p1[j] + p2[j] + w.Bk[kb + j]
      for (let k = 0; k < K; k++) {
        const x = o.num[k]
        if (x === 0) continue
        const row = k * HO
        for (let j = 0; j < HO; j++) h[j] += this.BnT[row + j] * x
      }
      let s = w.wob[0]
      for (let j = 0; j < HO; j++) if (h[j] > 0) s += w.wo[j] * h[j]
      out[i] = s
    }
    return out
  }

  /** Each seat's win share, me first then clockwise, over the `players` seats. */
  value(ctx: Float64Array, players: number): Float64Array {
    const w = this.w
    const h = Float64Array.from(w.bv1)
    matvec(w.V1, HV, H, ctx, h)
    for (let j = 0; j < HV; j++) if (h[j] < 0) h[j] = 0
    const z = Float64Array.from(w.bv2)
    matvec(w.V2, SEATS, HV, h, z)
    return softmax(z.subarray(0, players))
  }
}

function transpose(W: Float32Array, rows: number, cols: number): Float64Array {
  const t = new Float64Array(rows * cols)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) t[c * rows + r] = W[r * cols + c]
  return t
}

export function softmax(x: ArrayLike<number>): Float64Array {
  let m = -Infinity
  for (let i = 0; i < x.length; i++) if (x[i] > m) m = x[i]
  const out = new Float64Array(x.length)
  let s = 0
  for (let i = 0; i < x.length; i++) { out[i] = Math.exp(x[i] - m); s += out[i] }
  for (let i = 0; i < x.length; i++) out[i] /= s
  return out
}
