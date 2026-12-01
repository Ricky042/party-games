// War of Light "az" (docs/az.md, S5): net v5 on the WebAssembly kernel (kernel.ts), for actors and the search. The same
// network as net.ts in float32, within rounding (fastNet.test.ts), a few dozen times faster. What depends on a card
// alone is worked out once and kept: e[c], B1·e[c], B2·e[c], U·e[c] + bu, a token with no extras u[c], and per zone
// Wz[z]·u[c] (such a token is then one add). A token with extras is worked out as it comes, summed with its zone's
// others of the kind, and each such zone takes its matrix once. A FastNet is one set of weights (about 22 MB of wasm
// memory): new weights, a new net. Sim and training only: the app never loads az.
import { NCARDS } from './cards'
import { E, G, K, MAX_OPT, NK, Z, type Enc } from './encode'
import { MV_ROWS, kernelOn, pack, type KernelFns, type KernelKind } from './kernel'
import { AzNet, BLOCKS, EC, H, HO, HO2, HV, SG, type Vec, type Weights } from './net'

/** plain: net.ts as it is (the reference). fma, simd: that kernel. auto: fma where it runs, else simd, else plain. */
export type AzEngine = 'auto' | KernelKind | 'plain'

const PAGE = 65536
/** the addresses a card sum is given at once; more are summed in turns */
const LIST = 1024
if (MAX_OPT > LIST) throw new Error('az: the options overflow the kernel list')
if ([H, HO, HO2, HV].some(n => n % MV_ROWS) || EC % 16) throw new Error('az: a width the kernel cannot take')

/** Where everything is in the memory, in bytes, each on a cache line of its own. */
function layout() {
  let end = 0
  const take = (floats: number) => { const from = end; end += Math.ceil(floats / 16) * 64; return from }
  const at = {
    // matrices packed for mv
    W3: take(H * H), P: Array.from({ length: BLOCKS }, () => take(H * H)), Q: Array.from({ length: BLOCKS }, () => take(H * H)),
    A: take(HO * H), O: take(HO2 * HO), Om: take(HO2 * HO), V1: take(HV * H), Wz: take(Z * H * EC),
    // columns (a matrix transposed: one vector per sparse input) and rows added as they are
    U: take(EC * EC), Wg: take(G * H), Ws: take(SG * H), X: take(E * EC), Bn: take(K * HO), T1: take(E * HO), T2: take(E * HO),
    Bk: take(NK * HO), Z1: take(Z * HO), Z2: take(Z * HO), wo: take(HO2),
    // per card, then per zone and card: filled when first asked
    emb: take(NCARDS * EC), lin: take(NCARDS * EC), plain: take(NCARDS * EC), b1e: take(NCARDS * HO), b2e: take(NCARDS * HO),
    proj: take(Z * NCARDS * H),
    // working vectors: a token, and each zone's tokens with extras summed
    u: take(EC), pool: take(Z * EC),
    pre: take(H), hid: take(H), a: take(H), norm: take(H), p: take(H), ctx: take(H), base: take(HO), mean: take(HO),
    shared: take(HO2), g: take(HO2), v: take(HV), opts: take(MAX_OPT * HO), list: take(LIST),
  }
  return { at, bytes: end }
}

export class AzFastNet extends AzNet {
  readonly kind: KernelKind
  /** whether the kernel's multiply-add is fused here (the processor's choice for relaxed_madd) */
  readonly fuses: boolean
  /** the wasm memory this net holds */
  readonly bytes: number
  private x: KernelFns
  private f: Float32Array
  private list: Int32Array
  private at: ReturnType<typeof layout>['at']
  private hasProj = new Uint8Array(Z * NCARDS)
  /** the zones of this decision with a token that has extras, and which they are */
  private pooled = new Uint8Array(Z)
  private zones = new Uint8Array(Z)
  private hasEmb = new Uint8Array(NCARDS)
  private hasOpt = new Uint8Array(NCARDS * 2)

  constructor(w: Weights, engine: 'auto' | KernelKind = 'auto') {
    super(w)
    const { at, bytes } = layout()
    const memory = new WebAssembly.Memory({ initial: Math.ceil(bytes / PAGE) })
    let kind: KernelKind = engine === 'simd' ? 'simd' : 'fma'
    let x = kernelOn(kind, memory)
    if (!x && engine === 'auto') { kind = 'simd'; x = kernelOn(kind, memory) }
    if (!x) throw new Error(`az: the ${engine} kernel doesn't run here`)
    this.x = x
    this.kind = kind
    this.at = at
    this.bytes = memory.buffer.byteLength
    // the memory never grows, so these views stay good
    this.f = new Float32Array(memory.buffer)
    this.list = new Int32Array(memory.buffer, at.list, LIST)

    // does the multiply-add fuse? (1 + 2⁻¹²)² − (1 + 2⁻¹¹) is 2⁻²⁴ fused, 0 when the product is rounded first
    const y = at.pre / 4, m = at.a / 4
    this.f.fill(-(1 + 2 ** -11), y, y + 16)
    this.f.fill(1 + 2 ** -12, m, m + 16)
    x.ax(at.pre, at.a, 1 + 2 ** -12, 16)
    this.fuses = this.f[y] !== 0

    const packed = (to: number, W: Float32Array, rows: number, cols: number, offset = 0) => pack(W, rows, cols, this.view(to, rows * cols), offset)
    packed(at.W3, w.W3, H, H)
    for (let r = 0; r < BLOCKS; r++) { packed(at.P[r], w[`R${r}P`], H, H); packed(at.Q[r], w[`R${r}Q`], H, H) }
    packed(at.A, w.A, HO, H)
    packed(at.O, w.O, HO2, HO)
    packed(at.Om, w.Om, HO2, HO)
    packed(at.V1, w.V1, HV, H)
    for (let z = 0; z < Z; z++) packed(at.Wz + z * H * EC * 4, w.Wz, H, EC, z * H * EC)
    packed(at.U, w.U, EC, EC)
    const columns = (to: number, W: Float32Array, rows: number, cols: number) => {
      const into = this.view(to, rows * cols)
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) into[c * rows + r] = W[r * cols + c]
    }
    columns(at.Wg, w.Wg, H, G)
    columns(at.Ws, w.Ws, H, SG)
    columns(at.X, w.X, EC, E)
    columns(at.Bn, w.Bn, HO, K)
    columns(at.T1, w.T1, HO, E)
    columns(at.T2, w.T2, HO, E)
    this.view(at.Bk, NK * HO).set(w.Bk)
    this.view(at.Z1, Z * HO).set(w.Z1)
    this.view(at.Z2, Z * HO).set(w.Z2)
    this.view(at.wo, HO2).set(w.wo)
  }

  private view(at: number, n: number): Float32Array {
    return this.f.subarray(at / 4, at / 4 + n)
  }

  /** e[c] in the memory (net.ts's, rounded to float32), and beside it the card's part of a token's layer (lin) and
   *  the token it is with no extras (plain: e[c] + relu(lin)). */
  private card(c: number): number {
    const at = this.at.emb + c * EC * 4
    if (!this.hasEmb[c]) {
      this.view(at, EC).set(this.embed(c))
      const lin = this.at.lin + c * EC * 4, plain = this.at.plain + c * EC * 4
      this.view(lin, EC).set(this.w.bu)
      this.x.mv(this.at.U, EC, EC, at, lin)
      this.view(plain, EC).set(this.view(lin, EC))
      this.x.relu(plain, EC)
      this.x.ax(plain, at, 1, EC)
      this.hasEmb[c] = 1
    }
    return at
  }

  /** Wz[z] · u[c], u the token with no extras. */
  private proj(z: number, c: number): number {
    const key = z * NCARDS + c
    const at = this.at.proj + key * H * 4
    if (!this.hasProj[key]) {
      this.card(c)
      this.view(at, H).fill(0)
      this.x.mv(this.at.Wz + z * H * EC * 4, H, EC, this.at.plain + c * EC * 4, at)
      this.hasProj[key] = 1
    }
    return at
  }

  /** B1 · e[c] (which 0) or B2 · e[c] (which 1). */
  private cardOpt(which: number, c: number): number {
    const key = c * 2 + which
    const at = (which ? this.at.b2e : this.at.b1e) + c * HO * 4
    if (!this.hasOpt[key]) {
      const B = which ? this.w.B2 : this.w.B1, e = this.embed(c), into = this.view(at, HO)
      for (let r = 0; r < HO; r++) { let s = 0; for (let j = 0; j < EC; j++) s += B[r * EC + j] * e[j]; into[r] = s }
      this.hasOpt[key] = 1
    }
    return at
  }

  /** out = LayerNorm(in) · gain + bias, then ReLU if asked. */
  private norm(from: number, to: number, gain: Float32Array, bias: Float32Array, relu: boolean) {
    const f = this.f, a = from / 4, b = to / 4
    let mean = 0
    for (let j = 0; j < H; j++) mean += f[a + j]
    mean /= H
    let v = 0
    for (let j = 0; j < H; j++) { const d = f[a + j] - mean; v += d * d }
    const inv = 1 / Math.sqrt(v / H + 1e-5)
    for (let j = 0; j < H; j++) f[b + j] = (f[a + j] - mean) * inv * gain[j] + bias[j]
    if (relu) this.x.relu(to, H)
  }

  /** AzNet.context on the kernel. A copy: a caller may hold it. */
  override context(d: Enc): Vec {
    const { at, x, w, list } = this
    this.view(at.pre, H).set(w.bg)
    for (let c = 0; c < G; c++) { const s = d.glob[c]; if (s !== 0) x.ax(at.pre, at.Wg + c * H * 4, s, H) }
    for (let c = 0; c < SG; c++) { const s = d.seat[c]; if (s !== 0) x.ax(at.pre, at.Ws + c * H * 4, s, H) }
    let n = 0, nz = 0
    const { pooled, zones } = this
    pooled.fill(0)
    const tokX = d.tokX
    for (let t = 0; t < d.nTok; t++) {
      const z = d.tokZone[t], c = d.tokCard[t]
      if (z >= Z || c >= NCARDS) throw new Error(`az: token ${t} is card ${c} in zone ${z}`)
      let k = 0
      while (k < E && tokX[t * E + k] === 0) k++
      if (k === E) {
        list[n++] = this.proj(z, c)
        if (n === LIST) { x.zs(at.pre, at.list, n, H); n = 0 }
        continue
      }
      const e = this.card(c)
      const lin = (at.lin + c * EC * 4) / 4
      this.f.copyWithin(at.u / 4, lin, lin + EC)
      for (; k < E; k++) { const s = tokX[t * E + k]; if (s !== 0) x.ax(at.u, at.X + k * EC * 4, s, EC) }
      x.relu(at.u, EC)
      x.ax(at.u, e, 1, EC)
      const pool = at.pool + z * EC * 4
      if (!pooled[z]) { pooled[z] = 1; zones[nz++] = z; this.view(pool, EC).fill(0) }
      x.ax(pool, at.u, 1, EC)
    }
    if (n) x.zs(at.pre, at.list, n, H)
    for (let i = 0; i < nz; i++) { const z = zones[i]; x.mv(at.Wz + z * H * EC * 4, H, EC, at.pool + z * EC * 4, at.pre) }
    this.norm(at.pre, at.hid, w.lnG0, w.lnB0, true)
    this.view(at.a, H).set(w.b3)
    x.mv(at.W3, H, H, at.hid, at.a)
    x.relu(at.a, H)
    const a = this.view(at.a, H)
    for (let r = 0; r < BLOCKS; r++) {
      this.norm(at.a, at.norm, w[`R${r}g`], w[`R${r}n`], false)
      this.view(at.p, H).set(w[`R${r}p`])
      x.mv(at.P[r], H, H, at.norm, at.p)
      x.relu(at.p, H)
      const q = w[`R${r}q`]
      for (let j = 0; j < H; j++) a[j] += q[j]
      x.mv(at.Q[r], H, H, at.p, at.a)
    }
    this.norm(at.a, at.ctx, w.lnG, w.lnB, true)
    return this.view(at.ctx, H).slice()
  }

  override logits(d: Enc, ctx: Vec = this.context(d)): Float64Array {
    const { at, x, w, list, f } = this
    const n = d.nOpt
    const out = new Float64Array(n)
    if (!n) return out
    if (n > MAX_OPT) throw new Error(`az: ${n} options, the kernel takes ${MAX_OPT}`)
    this.view(at.ctx, H).set(ctx)
    this.view(at.base, HO).set(w.bo)
    x.mv(at.A, HO, H, at.ctx, at.base)
    for (let i = 0; i < n; i++) {
      const h = at.opts + i * HO * 4
      f.copyWithin(h / 4, at.base / 4, at.base / 4 + HO)
      const kind = d.optKind[i]
      if (kind >= NK) throw new Error(`az: option ${i} is of kind ${kind}`)
      let m = 0
      list[m++] = at.Bk + kind * HO * 4
      for (let s = 0; s < 2; s++) {
        const c = d.optCard[i * 2 + s]
        if (c) list[m++] = this.cardOpt(s, c)
        const t = d.optTok[i * 2 + s]
        if (t >= 0) list[m++] = (s ? at.Z2 : at.Z1) + d.tokZone[t] * HO * 4
      }
      x.zs(h, at.list, m, HO)
      for (let s = 0; s < 2; s++) {
        const t = d.optTok[i * 2 + s]
        if (t < 0) continue
        const T = s ? at.T2 : at.T1
        for (let k = 0; k < E; k++) { const v = d.tokX[t * E + k]; if (v !== 0) x.ax(h, T + k * HO * 4, v, HO) }
      }
      for (let k = 0; k < K; k++) { const v = d.optNum[i * K + k]; if (v !== 0) x.ax(h, at.Bn + k * HO * 4, v, HO) }
      x.relu(h, HO)
    }
    const mean = this.view(at.mean, HO).fill(0)
    for (let i = 0; i < n; i++) list[i] = at.opts + i * HO * 4
    x.zs(at.mean, at.list, n, HO)
    for (let j = 0; j < HO; j++) mean[j] /= n
    this.view(at.shared, HO2).set(w.bo2)
    x.mv(at.Om, HO2, HO, at.mean, at.shared)
    const bias = w.wob[0]
    for (let i = 0; i < n; i++) {
      f.copyWithin(at.g / 4, at.shared / 4, at.shared / 4 + HO2)
      x.mv(at.O, HO2, HO, at.opts + i * HO * 4, at.g)
      x.relu(at.g, HO2)
      out[i] = bias + x.dot(at.wo, at.g, HO2)
    }
    return out
  }

  protected override headHidden(ctx: Vec): Float64Array {
    const { at, x } = this
    this.view(at.ctx, H).set(ctx)
    this.view(at.v, HV).set(this.w.bv1)
    x.mv(at.V1, HV, H, at.ctx, at.v)
    x.relu(at.v, HV)
    return Float64Array.from(this.view(at.v, HV))
  }
}

/** A net on the engine asked for. */
export function azNetWith(w: Weights, engine: AzEngine = 'auto'): AzNet {
  if (engine === 'plain') return new AzNet(w)
  if (engine !== 'auto') return new AzFastNet(w, engine)
  try { return new AzFastNet(w) } catch (e) {
    console.warn('az: no WebAssembly kernel, using the plain net', e)
    return new AzNet(w)
  }
}
