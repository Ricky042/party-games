// War of Light ML bot (docs/ml.md, "Speed"): the network's heavy sums, for the training and eval side (fastNet.ts).
// Two kernels with the same numbers as net.ts, bit for bit: WebAssembly SIMD (f64x2), its bytes written here (no tool
// chain), and plain TypeScript in blocks for where that won't run. Exact because every output is summed in net.ts's own
// order: the numbers worked side by side are different outputs, a float32 weight is the same number as a double, and
// WebAssembly never fuses a multiply with an add. The app loads neither: only net.ts.
import { G, K } from './encode'
import { H, HO, HV, type Weights } from './net'

/** The net's working vectors and the sums over them. */
export interface Kernel {
  readonly kind: 'wasm' | 'ts'
  /** filled and read by the net, summed into here. Read them off the kernel afresh after `keep`: wasm memory moves when
   *  it grows */
  readonly pre: Float64Array
  readonly ctx: Float64Array
  readonly base: Float64Array
  readonly h: Float64Array
  readonly hid: Float64Array
  /** keep a card's projection (H numbers) and give the number `cards` knows it by */
  keep(p: Float64Array): number
  /** pre += the kept projections ids[0..n), in that order */
  cards(ids: Int32Array, n: number): void
  /** pre += glob[c] · Wg's column c, for each c that isn't zero, in order */
  globals(glob: Float32Array): void
  /** h += num[k] · Bn's row k, for each k that isn't zero, in order */
  nums(num: Float32Array): void
  /** ctx += W3 · pre */
  toCtx(): void
  /** base += A · ctx */
  toBase(): void
  /** hid += V1 · ctx */
  toHid(): void
}

// ── TypeScript ──

/** out += W · x, four rows at a time, each row summed from zero along its columns (net.ts's matvec). */
function mv4(W: Float64Array, rows: number, cols: number, x: Float64Array, out: Float64Array) {
  for (let r = 0; r < rows; r += 4) {
    const a = r * cols, b = a + cols, c = b + cols, d = c + cols
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0
    for (let i = 0; i < cols; i++) {
      const v = x[i]
      s0 += W[a + i] * v
      s1 += W[b + i] * v
      s2 += W[c + i] * v
      s3 += W[d + i] * v
    }
    out[r] += s0
    out[r + 1] += s1
    out[r + 2] += s2
    out[r + 3] += s3
  }
}

/** `WgT` and `BnT` are net.ts's transposed Wg (G rows of H) and Bn (K rows of HO). */
export function tsKernel(w: Weights, WgT: Float64Array, BnT: Float64Array): Kernel {
  const W3 = Float64Array.from(w.W3), A = Float64Array.from(w.A), V1 = Float64Array.from(w.V1)
  const pre = new Float64Array(H), ctx = new Float64Array(H), base = new Float64Array(HO), h = new Float64Array(HO), hid = new Float64Array(HV)
  const kept: Float64Array[] = []
  const on = new Int32Array(G)
  return {
    kind: 'ts', pre, ctx, base, h, hid,
    keep: p => kept.push(p) - 1,
    cards(ids, n) {
      let i = 0
      // a sum written a + b + c + d + e is added left to right: the same as one at a time
      for (; i + 4 <= n; i += 4) {
        const a = kept[ids[i]], b = kept[ids[i + 1]], c = kept[ids[i + 2]], d = kept[ids[i + 3]]
        for (let j = 0; j < H; j++) pre[j] = pre[j] + a[j] + b[j] + c[j] + d[j]
      }
      for (; i < n; i++) {
        const a = kept[ids[i]]
        for (let j = 0; j < H; j++) pre[j] += a[j]
      }
    },
    globals(glob) {
      let n = 0
      for (let c = 0; c < G; c++) if (glob[c] !== 0) on[n++] = c
      let i = 0
      for (; i + 4 <= n; i += 4) {
        const a = on[i] * H, b = on[i + 1] * H, c = on[i + 2] * H, d = on[i + 3] * H
        const x = glob[on[i]], y = glob[on[i + 1]], z = glob[on[i + 2]], u = glob[on[i + 3]]
        for (let j = 0; j < H; j++) pre[j] = pre[j] + WgT[a + j] * x + WgT[b + j] * y + WgT[c + j] * z + WgT[d + j] * u
      }
      for (; i < n; i++) {
        const a = on[i] * H, x = glob[on[i]]
        for (let j = 0; j < H; j++) pre[j] += WgT[a + j] * x
      }
    },
    nums(num) {
      for (let k = 0; k < K; k++) {
        const x = num[k]
        if (x === 0) continue
        const row = k * HO
        for (let j = 0; j < HO; j++) h[j] += BnT[row + j] * x
      }
    },
    toCtx: () => mv4(W3, H, H, pre, ctx),
    toBase: () => mv4(A, HO, H, ctx, base),
    toHid: () => mv4(V1, HV, H, ctx, hid),
  }
}

// ── WebAssembly: the module's bytes ──

/** unsigned and signed LEB128, the format's integers */
function uleb(n: number): number[] {
  const out: number[] = []
  do { const b = n & 0x7f; n >>>= 7; out.push(n ? b | 0x80 : b) } while (n)
  return out
}
function sleb(n: number): number[] {
  const out: number[] = []
  for (;;) {
    const b = n & 0x7f
    n >>= 7
    if ((n === 0 && !(b & 0x40)) || (n === -1 && b & 0x40)) { out.push(b); return out }
    out.push(b | 0x80)
  }
}

const I32 = 0x7f, F64 = 0x7c, V128 = 0x7b
const get = (i: number) => [0x20, ...uleb(i)]
const set = (i: number) => [0x21, ...uleb(i)]
const num = (n: number) => [0x41, ...sleb(n)]
const ADD = [0x6a], SHL = [0x74], LT_U = [0x49]
const simd = (op: number) => [0xfd, ...uleb(op)]
/** v128.load and .store at the address on the stack plus `at` (then the alignment hint: 2^4 bytes) */
const load = (at: number) => [...simd(0x00), 4, ...uleb(at)]
const store = (at: number) => [...simd(0x0b), 4, ...uleb(at)]
const LOAD_SPLAT = [...simd(0x0a), 3, 0]
const I32_LOAD = [0x28, 2, 0]
const ZERO = [...simd(0x0c), ...new Array<number>(16).fill(0)]
const SPLAT = simd(0x14), VADD = simd(0xf0), VMUL = simd(0xf2)
/** a loop that goes round again while `again` leaves a non-zero number (a do-while) */
const loop = (body: number[], again: number[]) => [0x03, 0x40, ...body, ...again, 0x0d, 0, 0x0b]
/** local += by */
const step = (local: number, by: number) => [...get(local), ...num(by), ...ADD, ...set(local)]
/** the four accumulators: eight doubles, a cache line */
const FOUR = [0, 1, 2, 3]

/** mv(w, rows, cols, x, out): out += W · x. W is packed for it: blocks of 8 rows, each block column by column, 8 doubles
 *  a column, so it is read straight through. Each of the 8 outputs is summed from zero along its columns, then added to
 *  out. `rows` a multiple of 8, `cols` at least 1. */
function mvCode() {
  const [w, rows, cols, x, out] = [0, 1, 2, 3, 4]
  const [xp, xEnd, outEnd] = [5, 6, 7]
  const acc = (k: number) => 8 + k
  const xv = 12
  return func([[3, I32], [5, V128]], [
    ...get(x), ...get(cols), ...num(3), ...SHL, ...ADD, ...set(xEnd),
    ...get(out), ...get(rows), ...num(3), ...SHL, ...ADD, ...set(outEnd),
    ...loop([
      ...FOUR.flatMap(k => [...ZERO, ...set(acc(k))]),
      ...get(x), ...set(xp),
      ...loop([
        ...get(xp), ...LOAD_SPLAT, ...set(xv),
        ...FOUR.flatMap(k => [...get(acc(k)), ...get(w), ...load(k * 16), ...get(xv), ...VMUL, ...VADD, ...set(acc(k))]),
        ...step(w, 64), ...step(xp, 8),
      ], [...get(xp), ...get(xEnd), ...LT_U]),
      ...FOUR.flatMap(k => [...get(out), ...get(out), ...load(k * 16), ...get(acc(k)), ...VADD, ...store(k * 16)]),
      ...step(out, 64),
    ], [...get(out), ...get(outEnd), ...LT_U]),
  ])
}

/** zs(y, list, n, len): y += the n vectors the list of addresses at `list` names, in its order. n at least 1, `len` a
 *  multiple of 8. */
function zsCode() {
  const [y, list, n, len] = [0, 1, 2, 3]
  const [end, at, lp, lpEnd, p] = [4, 5, 6, 7, 8]
  const acc = (k: number) => 9 + k
  return func([[5, I32], [4, V128]], [
    ...get(len), ...num(3), ...SHL, ...set(end),
    ...get(list), ...get(n), ...num(2), ...SHL, ...ADD, ...set(lpEnd),
    ...num(0), ...set(at),
    ...loop([
      ...get(y), ...get(at), ...ADD, ...set(p),
      ...FOUR.flatMap(k => [...get(p), ...load(k * 16), ...set(acc(k))]),
      ...get(list), ...set(lp),
      ...loop([
        ...get(lp), ...I32_LOAD, ...get(at), ...ADD, ...set(p),
        ...FOUR.flatMap(k => [...get(acc(k)), ...get(p), ...load(k * 16), ...VADD, ...set(acc(k))]),
        ...step(lp, 4),
      ], [...get(lp), ...get(lpEnd), ...LT_U]),
      ...get(y), ...get(at), ...ADD, ...set(p),
      ...FOUR.flatMap(k => [...get(p), ...get(acc(k)), ...store(k * 16)]),
      ...step(at, 64),
    ], [...get(at), ...get(end), ...LT_U]),
  ])
}

/** ax(y, w, s, len): y += w · s. `len` a multiple of 8. */
function axCode() {
  const [y, w, s, len] = [0, 1, 2, 3]
  const end = 4, sv = 5
  return func([[1, I32], [1, V128]], [
    ...get(s), ...SPLAT, ...set(sv),
    ...get(y), ...get(len), ...num(3), ...SHL, ...ADD, ...set(end),
    ...loop([
      ...FOUR.flatMap(k => [...get(y), ...get(y), ...load(k * 16), ...get(w), ...load(k * 16), ...get(sv), ...VMUL, ...VADD, ...store(k * 16)]),
      ...step(y, 64), ...step(w, 64),
    ], [...get(y), ...get(end), ...LT_U]),
  ])
}

const vec = (items: number[][]) => [...uleb(items.length), ...items.flat()]
const text = (s: string) => [...uleb(s.length), ...Array.from(s, c => c.charCodeAt(0))]
/** a function's entry in the code section: its size, its locals (count, type), its instructions */
function func(locals: [number, number][], body: number[]) {
  const code = [...vec(locals), ...body, 0x0b]
  return [...uleb(code.length), ...code]
}
const section = (id: number, body: number[]) => [id, ...uleb(body.length), ...body]

/** The module: it imports its memory (a net's own) and exports mv, zs and ax. */
export function kernelBytes(): Uint8Array<ArrayBuffer> {
  const type = (params: number[]) => [0x60, ...uleb(params.length), ...params, 0]
  return new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, vec([type([I32, I32, I32, I32, I32]), type([I32, I32, I32, I32]), type([I32, I32, F64, I32])])),
    ...section(2, vec([[...text('env'), ...text('memory'), 2, 0, 1]])),
    ...section(3, vec([[0], [1], [2]])),
    ...section(7, vec([[...text('mv'), 0, 0], [...text('zs'), 0, 1], [...text('ax'), 0, 2]])),
    ...section(10, vec([mvCode(), zsCode(), axCode()])),
  ])
}

// ── WebAssembly: the kernel ──

interface Exports {
  mv(w: number, rows: number, cols: number, x: number, out: number): void
  zs(y: number, list: number, n: number, len: number): void
  ax(y: number, w: number, s: number, len: number): void
}

const PAGE = 65536
/** memory grows by 1 MB at a time */
const GROW = 16
/** the addresses a card sum is given at once; more are summed in turns, which is the same order */
const LIST = 1024

/** A matrix (rows a multiple of 8) as mv reads it: `(r, c)` at `(r - r % 8) · cols + c · 8 + r % 8`. */
function pack(W: Float32Array, rows: number, cols: number, into: Float64Array) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) into[(r - r % 8) * cols + c * 8 + r % 8] = W[r * cols + c]
}

class WasmKernel implements Kernel {
  readonly kind = 'wasm'
  pre!: Float64Array
  ctx!: Float64Array
  base!: Float64Array
  h!: Float64Array
  hid!: Float64Array
  private list!: Int32Array
  private memory: WebAssembly.Memory
  private x: Exports
  /** where everything is, in bytes */
  private at: { W3: number; A: number; V1: number; Wg: number; Bn: number; pre: number; ctx: number; base: number; h: number; hid: number; list: number }
  /** the next free byte: kept projections go here and are never taken back */
  private top: number

  constructor(module: WebAssembly.Module, w: Weights, WgT: Float64Array, BnT: Float64Array) {
    let end = 0
    // each on a cache line of its own
    const take = (bytes: number) => { const from = end; end += Math.ceil(bytes / 64) * 64; return from }
    this.at = {
      W3: take(H * H * 8), A: take(HO * H * 8), V1: take(HV * H * 8), Wg: take(G * H * 8), Bn: take(K * HO * 8),
      pre: take(H * 8), ctx: take(H * 8), base: take(HO * 8), h: take(HO * 8), hid: take(HV * 8), list: take(LIST * 4),
    }
    this.top = end
    this.memory = new WebAssembly.Memory({ initial: Math.ceil(end / PAGE) + GROW })
    this.x = new WebAssembly.Instance(module, { env: { memory: this.memory } }).exports as unknown as Exports
    const doubles = (at: number, n: number) => new Float64Array(this.memory.buffer, at, n)
    pack(w.W3, H, H, doubles(this.at.W3, H * H))
    pack(w.A, HO, H, doubles(this.at.A, HO * H))
    pack(w.V1, HV, H, doubles(this.at.V1, HV * H))
    doubles(this.at.Wg, G * H).set(WgT)
    doubles(this.at.Bn, K * HO).set(BnT)
    this.views()
  }

  private views() {
    const b = this.memory.buffer
    this.pre = new Float64Array(b, this.at.pre, H)
    this.ctx = new Float64Array(b, this.at.ctx, H)
    this.base = new Float64Array(b, this.at.base, HO)
    this.h = new Float64Array(b, this.at.h, HO)
    this.hid = new Float64Array(b, this.at.hid, HV)
    this.list = new Int32Array(b, this.at.list, LIST)
  }

  keep(p: Float64Array): number {
    const at = this.top
    if (at + H * 8 > this.memory.buffer.byteLength) { this.memory.grow(GROW); this.views() }
    new Float64Array(this.memory.buffer, at, H).set(p)
    this.top = at + H * 8
    return at
  }

  cards(ids: Int32Array, n: number) {
    for (let from = 0; from < n; from += LIST) {
      const m = Math.min(LIST, n - from)
      for (let i = 0; i < m; i++) this.list[i] = ids[from + i]
      this.x.zs(this.at.pre, this.at.list, m, H)
    }
  }

  globals(glob: Float32Array) {
    for (let c = 0; c < G; c++) {
      const s = glob[c]
      if (s !== 0) this.x.ax(this.at.pre, this.at.Wg + c * H * 8, s, H)
    }
  }

  nums(values: Float32Array) {
    for (let k = 0; k < K; k++) {
      const s = values[k]
      if (s !== 0) this.x.ax(this.at.h, this.at.Bn + k * HO * 8, s, HO)
    }
  }

  toCtx() { this.x.mv(this.at.W3, H, H, this.at.pre, this.at.ctx) }
  toBase() { this.x.mv(this.at.A, HO, H, this.at.ctx, this.at.base) }
  toHid() { this.x.mv(this.at.V1, HV, H, this.at.ctx, this.at.hid) }
}

/** compiled once a process; null: it won't run here */
let compiled: WebAssembly.Module | null | undefined

/** The WebAssembly kernel, or null where there's no SIMD or it can't be set up (then: tsKernel). */
export function wasmKernel(w: Weights, WgT: Float64Array, BnT: Float64Array): Kernel | null {
  try {
    if (compiled === undefined) {
      const bytes = kernelBytes()
      compiled = WebAssembly.validate(bytes) ? new WebAssembly.Module(bytes) : null
    }
    return compiled ? new WasmKernel(compiled, w, WgT, BnT) : null
  } catch (e) {
    console.warn('ml: no WebAssembly kernel', e)
    return null
  }
}
