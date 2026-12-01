// War of Light "az" net v5 (docs/az.md, S5): the forward pass in plain TypeScript, the reference. ml/wolaz/model.py is
// the same network in PyTorch; the parameter names, shapes and order here are the contract between them (a parity test
// checks the two agree). Its input is encoder v5 (encode.ts).
//
//   card:    e[c] = C3 · relu(C2 · relu(C1 · row(c) + c1) + c2) + c3           (e[0], "no card", is zero)
//   token:   u = e[card] + relu(U · e[card] + X · x + bu)                       (x: the token's E extras)
//   trunk:   pre = Σ_zones Wz[z] · (Σ_{tokens in z} u) + Wg · glob + Ws · seat + bg
//            a = relu(W3 · relu(LN0(pre)) + b3)
//            twice:  a = a + RrQ · relu(RrP · LNr(a) + Rrp) + Rrq             (RrQ starts at zero)
//            ctx = relu(LN(a))
//   option:  h = relu(A · ctx + B1 · e[c1] + B2 · e[c2] + Bk[kind] + Bn · num + bo
//                     + for each of its two tokens t: Z1|Z2[zone(t)] + T1|T2 · x(t))
//            m = the mean of h over the decision's options
//            logit = wo · relu(O · h + Om · m + bo2) + wob
//   value:   v = relu(V1 · ctx + bv1);  one logit a seat (the deciding seat first, then clockwise) from V2 · v + bv2,
//            softmax over the seats in the game: each one's win share
//   side:    S2 · v + bs2: each seat's final VP / 30, turns left / 100, each seat's Super-Villains beaten (in the
//            targets' units; training only, never in the search's utility)
//
// A zone's tokens are summed, so the relu is what keeps each card's extras its own: without it two tokens of a zone
// could trade extras unseen. A token with no extras is a function of its card alone, so it can be cached.
//
// An option's token says where its card is (hand or discard, whose), which its numbers don't: hence Z1, Z2, T1, T2.
// This file sums the tokens of a zone before the zone's matrix; fastNet.ts caches per card and zone instead, and
// model.py pools like this file: a change to the forward pass here is made in both. Sim and training only: the app never
// loads az.
import { mulberry32 } from '../bots/rng'
import type { Brain } from './brain'
import { CARD_DIM, CARD_TABLE, NCARDS } from './cards'
import { E, G, K, NK, S, SEATS, Z, encode, manifest, type Enc } from './encode'

export const NET_VERSION = 5
/** the card MLP's hidden width, the card embedding, the trunk, its residual blocks */
export const HC = 256
export const EC = 96
export const H = 256
export const BLOCKS = 2
/** the option head's two layers, the value and side heads' hidden layer */
export const HO = 128
export const HO2 = 64
export const HV = 128
/** the per-seat facts as one row */
export const SG = SEATS * S
/** the side outputs: final VP / 30 a seat, turns left / 100, Super-Villains beaten a seat */
export const SIDE = 2 * SEATS + 1
export const SIDE_AT = { vp: 0, turns: SEATS, beaten: SEATS + 1 } as const
export const SIDE_SCALE = { vp: 30, turns: 100, beaten: 1 } as const

/** How a fresh net's parameter starts: a normal draw of this spread, or one number everywhere. */
type Init = { std: number } | { fill: number }
const he = (fanIn: number, gain = 1): Init => ({ std: gain * Math.sqrt(2 / fanIn) })
const spread = (std: number): Init => ({ std })
const ZERO: Init = { fill: 0 }
const ONE: Init = { fill: 1 }

const block = (r: number): [string, number[], Init][] => [
  [`R${r}g`, [H], ONE], [`R${r}n`, [H], ZERO], [`R${r}P`, [H, H], he(H)], [`R${r}p`, [H], ZERO],
  // zero: a fresh block passes `a` through
  [`R${r}Q`, [H, H], ZERO], [`R${r}q`, [H], ZERO],
]

/** Every parameter: name, shape (row-major, out × in) and how it starts, in the order the weights file stores them.
 *  The spreads of what is summed into `pre` are set so no source drowns the others on real decisions (measured: the
 *  tokens' sum, over about a hundred of them, is the one that has to start small). The policy's and the value's last
 *  layers start small, so a blank net's odds and win shares are near uniform. */
const SPEC: [string, number[], Init][] = [
  ['C1', [HC, CARD_DIM], he(CARD_DIM)], ['c1', [HC], ZERO], ['C2', [HC, HC], he(HC)], ['c2', [HC], ZERO],
  ['C3', [EC, HC], spread(Math.sqrt(1 / HC))], ['c3', [EC], ZERO],
  ['U', [EC, EC], he(EC)], ['X', [EC, E], spread(0.5)], ['bu', [EC], ZERO], ['Wz', [Z, H, EC], spread(0.002)],
  ['Wg', [H, G], spread(0.08)], ['Ws', [H, SG], spread(0.08)], ['bg', [H], ZERO], ['lnG0', [H], ONE], ['lnB0', [H], ZERO],
  ['W3', [H, H], he(H)], ['b3', [H], ZERO],
  ...Array.from({ length: BLOCKS }, (_, r) => block(r)).flat(),
  ['lnG', [H], ONE], ['lnB', [H], ZERO],
  ['A', [HO, H], he(H)], ['B1', [HO, EC], he(EC)], ['B2', [HO, EC], he(EC)], ['Z1', [Z, HO], spread(0.1)], ['Z2', [Z, HO], spread(0.1)],
  ['T1', [HO, E], spread(0.2)], ['T2', [HO, E], spread(0.2)], ['Bk', [NK, HO], spread(0.2)], ['Bn', [HO, K], spread(0.2)], ['bo', [HO], ZERO],
  ['O', [HO2, HO], he(HO)], ['Om', [HO2, HO], he(HO, 0.5)], ['bo2', [HO2], ZERO], ['wo', [HO2], spread(0.01)], ['wob', [1], ZERO],
  ['V1', [HV, H], he(H)], ['bv1', [HV], ZERO], ['V2', [SEATS, HV], spread(0.005)], ['bv2', [SEATS], ZERO],
  ['S2', [SIDE, HV], spread(0.005)], ['bs2', [SIDE], ZERO],
]

const sizeOf = (shape: readonly number[]) => shape.reduce((a, b) => a * b, 1)

/** name → shape, in the weights file's order */
export const SHAPES: readonly (readonly [string, readonly number[]])[] = SPEC.map(([n, s]) => [n, s] as const)
export const PARAMS = SHAPES.reduce((t, [, s]) => t + sizeOf(s), 0)

export type Weights = Record<string, Float32Array>

/** Slice a flat buffer into named weights (the file's order). The views share the buffer. */
export function weightsFrom(flat: Float32Array): Weights {
  if (flat.length !== PARAMS) throw new Error(`az: ${flat.length} weights, the net has ${PARAMS}`)
  const w: Weights = {}
  let at = 0
  for (const [name, shape] of SHAPES) { const n = sizeOf(shape); w[name] = flat.subarray(at, at + n); at += n }
  return w
}

/** The weights as the one buffer the file holds (a copy, in the file's order). */
export function flatOf(w: Weights): Float32Array {
  const flat = new Float32Array(PARAMS)
  let at = 0
  for (const [name, shape] of SHAPES) { flat.set(w[name], at); at += sizeOf(shape) }
  return flat
}

/** A fresh net from a seed: the same weights for the same seed. */
export function randomWeights(seed: number): Weights {
  const rnd = mulberry32(seed)
  let spare: number | null = null
  // Box and Muller's two normals from two uniforms
  const normal = () => {
    if (spare !== null) { const x = spare; spare = null; return x }
    const r = Math.sqrt(-2 * Math.log(1 - rnd())), t = 2 * Math.PI * rnd()
    spare = r * Math.sin(t)
    return r * Math.cos(t)
  }
  const flat = new Float32Array(PARAMS)
  let at = 0
  for (const [, shape, init] of SPEC) {
    const n = sizeOf(shape)
    if ('fill' in init) flat.fill(init.fill, at, at + n)
    else for (let i = 0; i < n; i++) flat[at + i] = normal() * init.std
    at += n
  }
  return weightsFrom(flat)
}

/** What a model is trained against and made of: the encoder's version and sizes, the cards' and the rules' hashes (as
 *  the rules stand when asked), the net's sizes, layout and parameter count, and the scales the side targets are in.
 *  The weights file is PARAMS little-endian float32 in `layout`'s order. */
export const netManifest = () => ({
  ...manifest(),
  net: NET_VERSION,
  cardDim: CARD_DIM,
  sizes: { HC, EC, H, BLOCKS, HO, HO2, HV, SIDE },
  layout: SHAPES.map(([n, s]) => [n, [...s]] as [string, number[]]),
  params: PARAMS,
  sideScale: { ...SIDE_SCALE },
})
export type NetManifest = ReturnType<typeof netManifest>

// ── The forward pass ───────────────────────────────────────────────────────────────────────────────────────────────

export type Vec = Float64Array | Float32Array

/** out += W[offset …] · x */
function matvec(W: Float32Array, rows: number, cols: number, x: ArrayLike<number>, out: Float64Array, offset = 0, from = 0) {
  for (let r = 0; r < rows; r++) {
    let s = 0
    const base = offset + r * cols
    for (let c = 0; c < cols; c++) s += W[base + c] * x[from + c]
    out[r] += s
  }
}

/** out[at …] += W's column c times x[c], for each x that isn't zero (W is rows × cols) */
function addColumns(W: Float32Array, rows: number, cols: number, x: ArrayLike<number>, from: number, out: Float64Array, at = 0) {
  for (let c = 0; c < cols; c++) {
    const v = x[from + c]
    if (v === 0) continue
    for (let r = 0; r < rows; r++) out[at + r] += W[r * cols + c] * v
  }
}

const relu = (x: Float64Array) => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x }

function layerNorm(x: Float64Array, gain: Float32Array, bias: Float32Array): Float64Array {
  const n = x.length
  let mean = 0
  for (let i = 0; i < n; i++) mean += x[i]
  mean /= n
  let v = 0
  for (let i = 0; i < n; i++) { const d = x[i] - mean; v += d * d }
  const inv = 1 / Math.sqrt(v / n + 1e-5)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = (x[i] - mean) * inv * gain[i] + bias[i]
  return out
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

export interface Side { vp: Float64Array; turns: number; beaten: Float64Array }

export class AzNet {
  readonly w: Weights
  private emb: (Float64Array | undefined)[] = []
  private base: (Float64Array | undefined)[] = []

  constructor(w: Weights) {
    this.w = w
  }

  /** e[c]: the card's embedding (zero for row 0, "no card"). Worked out once a card. */
  embed(card: number): Float64Array {
    let e = this.emb[card]
    if (e) return e
    if (card < 0 || card >= NCARDS) throw new Error(`az: no card ${card}`)
    e = new Float64Array(EC)
    if (card !== 0) {
      const w = this.w
      const h = Float64Array.from(w.c1)
      matvec(w.C1, HC, CARD_DIM, CARD_TABLE, h, 0, card * CARD_DIM)
      relu(h)
      const h2 = Float64Array.from(w.c2)
      matvec(w.C2, HC, HC, h, h2)
      relu(h2)
      e.set(w.c3)
      matvec(w.C3, EC, HC, h2, e)
    }
    this.emb[card] = e
    return e
  }

  /** U · e[c] + bu: the card's part of a token's layer. Worked out once a card. */
  protected tokenBase(card: number): Float64Array {
    let b = this.base[card]
    if (b) return b
    b = Float64Array.from(this.w.bu)
    matvec(this.w.U, EC, EC, this.embed(card), b)
    this.base[card] = b
    return b
  }

  /** The context vector (H). */
  context(d: Enc): Vec {
    const w = this.w
    const pre = Float64Array.from(w.bg)
    addColumns(w.Wg, H, G, d.glob, 0, pre)
    addColumns(w.Ws, H, SG, d.seat, 0, pre)
    // each zone's tokens summed, then the zone's matrix once
    const pool = new Float64Array(Z * EC)
    const used = new Uint8Array(Z)
    const u = new Float64Array(EC)
    for (let t = 0; t < d.nTok; t++) {
      const z = d.tokZone[t]
      used[z] = 1
      const e = this.embed(d.tokCard[t])
      u.set(this.tokenBase(d.tokCard[t]))
      addColumns(w.X, EC, E, d.tokX, t * E, u)
      relu(u)
      for (let j = 0; j < EC; j++) pool[z * EC + j] += e[j] + u[j]
    }
    for (let z = 0; z < Z; z++) if (used[z]) matvec(w.Wz, H, EC, pool, pre, z * H * EC, z * EC)
    const h = relu(layerNorm(pre, w.lnG0, w.lnB0))
    const a = Float64Array.from(w.b3)
    matvec(w.W3, H, H, h, a)
    relu(a)
    for (let r = 0; r < BLOCKS; r++) {
      const p = Float64Array.from(w[`R${r}p`])
      matvec(w[`R${r}P`], H, H, layerNorm(a, w[`R${r}g`], w[`R${r}n`]), p)
      relu(p)
      const q = Float64Array.from(w[`R${r}q`])
      matvec(w[`R${r}Q`], H, H, p, q)
      for (let j = 0; j < H; j++) a[j] += q[j]
    }
    return relu(layerNorm(a, w.lnG, w.lnB))
  }

  /** One logit per option. */
  logits(d: Enc, ctx: Vec = this.context(d)): Float64Array {
    const w = this.w
    const n = d.nOpt
    const out = new Float64Array(n)
    if (!n) return out
    const base = Float64Array.from(w.bo)
    matvec(w.A, HO, H, ctx, base)
    const hs: Float64Array[] = []
    const mean = new Float64Array(HO)
    for (let i = 0; i < n; i++) {
      const h = Float64Array.from(base)
      const kind = d.optKind[i] * HO
      for (let j = 0; j < HO; j++) h[j] += w.Bk[kind + j]
      for (let s = 0; s < 2; s++) {
        const card = d.optCard[i * 2 + s]
        if (card) matvec(s ? w.B2 : w.B1, HO, EC, this.embed(card), h)
        const t = d.optTok[i * 2 + s]
        if (t < 0) continue
        const Zs = s ? w.Z2 : w.Z1, row = d.tokZone[t] * HO
        for (let j = 0; j < HO; j++) h[j] += Zs[row + j]
        addColumns(s ? w.T2 : w.T1, HO, E, d.tokX, t * E, h)
      }
      addColumns(w.Bn, HO, K, d.optNum, i * K, h)
      relu(h)
      for (let j = 0; j < HO; j++) mean[j] += h[j]
      hs.push(h)
    }
    for (let j = 0; j < HO; j++) mean[j] /= n
    const shared = Float64Array.from(w.bo2)
    matvec(w.Om, HO2, HO, mean, shared)
    for (let i = 0; i < n; i++) {
      const g = Float64Array.from(shared)
      matvec(w.O, HO2, HO, hs[i], g)
      let s = w.wob[0]
      for (let j = 0; j < HO2; j++) if (g[j] > 0) s += w.wo[j] * g[j]
      out[i] = s
    }
    return out
  }

  /** The value and side heads' hidden layer. */
  protected headHidden(ctx: Vec): Float64Array {
    const h = Float64Array.from(this.w.bv1)
    matvec(this.w.V1, HV, H, ctx, h)
    return relu(h)
  }

  /** Each seat's win share, the deciding seat first then clockwise, over the `players` seats. */
  value(ctx: Vec, players: number): Float64Array {
    const z = Float64Array.from(this.w.bv2)
    matvec(this.w.V2, SEATS, HV, this.headHidden(ctx), z)
    return softmax(z.subarray(0, players))
  }

  /** The side head's SIDE outputs as they are (every seat, present or not). */
  sideRaw(ctx: Vec): Float64Array {
    const o = Float64Array.from(this.w.bs2)
    matvec(this.w.S2, SIDE, HV, this.headHidden(ctx), o)
    return o
  }

  /** The side head for the `players` seats, in the targets' units (SIDE_SCALE). */
  side(ctx: Vec, players: number): Side {
    const o = this.sideRaw(ctx)
    return { vp: o.slice(SIDE_AT.vp, SIDE_AT.vp + players), turns: o[SIDE_AT.turns], beaten: o.slice(SIDE_AT.beaten, SIDE_AT.beaten + players) }
  }
}

/** A v5 net as a brain (brain.ts), for gumbelSearch, searchBot and the walker. The last decision's context is kept, so
 *  asking its logits and then its value works the trunk out once (an encoding is never changed after it is read). */
export function azBrain(net: AzNet, name = 'v5'): Brain<Enc> {
  let of: Enc | null = null
  let kept: Vec = new Float64Array(0)
  const ctxOf = (d: Enc) => {
    if (d !== of) { kept = net.context(d); of = d }
    return kept
  }
  return {
    name,
    read: encode,
    logits: d => net.logits(d, ctxOf(d)),
    value: (d, players) => net.value(ctxOf(d), players),
  }
}
