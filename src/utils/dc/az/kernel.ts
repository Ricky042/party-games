// War of Light "az" (docs/az.md, S5): net v5's heavy sums as WebAssembly SIMD (f32x4), its bytes written here (no tool
// chain; the idea and the shape of the loops are the v4 net's, src/utils/dc/ml/kernel.ts, frozen). Two builds of the
// same module: 'fma' uses relaxed SIMD's f32x4.relaxed_madd (Node 22 and current browsers; a fused multiply-add where
// the processor has one), 'simd' a multiply then an add. fastNet.ts lays out the memory and runs the net on it. Sim and
// training only: the app never loads az.

export type KernelKind = 'fma' | 'simd'

/** Every function works on float32s at byte addresses in the module's memory. `len` is a multiple of 16. */
export interface KernelFns {
  /** out += W · x. W packed by `pack`: blocks of MV_ROWS rows, each block column by column. `rows` a multiple of
   *  MV_ROWS, `cols` at least 1 */
  mv(w: number, rows: number, cols: number, x: number, out: number): void
  /** y += the n vectors the list of addresses at `list` names, in its order. n at least 1 */
  zs(y: number, list: number, n: number, len: number): void
  /** y += s · w */
  ax(y: number, w: number, s: number, len: number): void
  /** y = max(y, 0) */
  relu(y: number, len: number): void
  /** Σ a · b */
  dot(a: number, b: number, len: number): number
}

export const MV_ROWS = 32

/** The matrix at `W[offset …]` (rows × cols) as `mv` reads it: (r, c) at (r − r % 32) · cols + c · 32 + r % 32. */
export function pack(W: Float32Array, rows: number, cols: number, into: Float32Array, offset = 0) {
  if (rows % MV_ROWS) throw new Error(`az kernel: ${rows} rows, not a multiple of ${MV_ROWS}`)
  for (let r = 0; r < rows; r++) {
    const at = (r - (r % MV_ROWS)) * cols + (r % MV_ROWS)
    for (let c = 0; c < cols; c++) into[at + c * MV_ROWS] = W[offset + r * cols + c]
  }
}

// ── the module's bytes ──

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

const I32 = 0x7f, F32 = 0x7d, V128 = 0x7b
const get = (i: number) => [0x20, ...uleb(i)]
const set = (i: number) => [0x21, ...uleb(i)]
const num = (n: number) => [0x41, ...sleb(n)]
const ADD = [0x6a], SHL = [0x74], LT_U = [0x49], F32_ADD = [0x92]
const simd = (op: number) => [0xfd, ...uleb(op)]
/** v128.load and .store at the address on the stack plus `at` (then the alignment hint: 2^4 bytes) */
const load = (at: number) => [...simd(0x00), 4, ...uleb(at)]
const store = (at: number) => [...simd(0x0b), 4, ...uleb(at)]
/** one float32 from the address on the stack, in all four lanes */
const LOAD_SPLAT = [...simd(0x09), 2, 0]
const I32_LOAD = [0x28, 2, 0]
const ZERO = [...simd(0x0c), ...new Array<number>(16).fill(0)]
const SPLAT = simd(0x13), VADD = simd(0xe4), VMUL = simd(0xe6), VMAX = simd(0xe9), RELAXED_MADD = simd(0x105)
const lane = (i: number) => [...simd(0x1f), i]
/** a loop that goes round again while `again` leaves a non-zero number (a do-while) */
const loop = (body: number[], again: number[]) => [0x03, 0x40, ...body, ...again, 0x0d, 0, 0x0b]
/** local += by */
const step = (local: number, by: number) => [...get(local), ...num(by), ...ADD, ...set(local)]
/** four vectors: 16 floats, a cache line */
const FOUR = [0, 1, 2, 3]
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7]

/** c + a · b, each given as the instructions that leave it on the stack */
type Madd = (a: number[], b: number[], c: number[]) => number[]
const maddOf = (kind: KernelKind): Madd => (kind === 'fma'
  ? (a, b, c) => [...a, ...b, ...c, ...RELAXED_MADD]
  : (a, b, c) => [...c, ...a, ...b, ...VMUL, ...VADD])

const vec = (items: number[][]) => [...uleb(items.length), ...items.flat()]
const text = (s: string) => [...uleb(s.length), ...Array.from(s, c => c.charCodeAt(0))]
/** a function's entry in the code section: its size, its locals (count, type), its instructions */
function func(locals: [number, number][], body: number[]) {
  const code = [...vec(locals), ...body, 0x0b]
  return [...uleb(code.length), ...code]
}
const section = (id: number, body: number[]) => [id, ...uleb(body.length), ...body]

/** mv: eight accumulators (32 rows) read down each column once; each output is summed from zero, then added to out. */
function mvCode(madd: Madd) {
  const [w, rows, cols, x, out] = [0, 1, 2, 3, 4]
  const [xp, xEnd, outEnd] = [5, 6, 7]
  const acc = (k: number) => 8 + k
  const xv = 16
  return func([[3, I32], [9, V128]], [
    ...get(x), ...get(cols), ...num(2), ...SHL, ...ADD, ...set(xEnd),
    ...get(out), ...get(rows), ...num(2), ...SHL, ...ADD, ...set(outEnd),
    ...loop([
      ...EIGHT.flatMap(k => [...ZERO, ...set(acc(k))]),
      ...get(x), ...set(xp),
      ...loop([
        ...get(xp), ...LOAD_SPLAT, ...set(xv),
        ...EIGHT.flatMap(k => [...madd([...get(w), ...load(k * 16)], get(xv), get(acc(k))), ...set(acc(k))]),
        ...step(w, MV_ROWS * 4), ...step(xp, 4),
      ], [...get(xp), ...get(xEnd), ...LT_U]),
      ...EIGHT.flatMap(k => [...get(out), ...get(out), ...load(k * 16), ...get(acc(k)), ...VADD, ...store(k * 16)]),
      ...step(out, MV_ROWS * 4),
    ], [...get(out), ...get(outEnd), ...LT_U]),
  ])
}

function zsCode() {
  const [y, list, n, len] = [0, 1, 2, 3]
  const [end, at, lp, lpEnd, p] = [4, 5, 6, 7, 8]
  const acc = (k: number) => 9 + k
  return func([[5, I32], [4, V128]], [
    ...get(len), ...num(2), ...SHL, ...set(end),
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

function axCode(madd: Madd) {
  const [y, w, s, len] = [0, 1, 2, 3]
  const end = 4, sv = 5
  return func([[1, I32], [1, V128]], [
    ...get(s), ...SPLAT, ...set(sv),
    ...get(y), ...get(len), ...num(2), ...SHL, ...ADD, ...set(end),
    ...loop([
      ...FOUR.flatMap(k => [...get(y), ...madd([...get(w), ...load(k * 16)], get(sv), [...get(y), ...load(k * 16)]), ...store(k * 16)]),
      ...step(y, 64), ...step(w, 64),
    ], [...get(y), ...get(end), ...LT_U]),
  ])
}

function reluCode() {
  const [y, len] = [0, 1]
  const end = 2
  return func([[1, I32]], [
    ...get(y), ...get(len), ...num(2), ...SHL, ...ADD, ...set(end),
    ...loop([
      ...FOUR.flatMap(k => [...get(y), ...get(y), ...load(k * 16), ...ZERO, ...VMAX, ...store(k * 16)]),
      ...step(y, 64),
    ], [...get(y), ...get(end), ...LT_U]),
  ])
}

function dotCode(madd: Madd) {
  const [a, b, len] = [0, 1, 2]
  const end = 3
  const acc = (k: number) => 4 + k
  return func([[1, I32], [4, V128]], [
    ...get(a), ...get(len), ...num(2), ...SHL, ...ADD, ...set(end),
    ...loop([
      ...FOUR.flatMap(k => [...madd([...get(a), ...load(k * 16)], [...get(b), ...load(k * 16)], get(acc(k))), ...set(acc(k))]),
      ...step(a, 64), ...step(b, 64),
    ], [...get(a), ...get(end), ...LT_U]),
    ...get(acc(0)), ...get(acc(1)), ...VADD, ...get(acc(2)), ...VADD, ...get(acc(3)), ...VADD, ...set(acc(0)),
    ...get(acc(0)), ...lane(0), ...get(acc(0)), ...lane(1), ...F32_ADD,
    ...get(acc(0)), ...lane(2), ...F32_ADD, ...get(acc(0)), ...lane(3), ...F32_ADD,
  ])
}

/** The module: it imports its memory (a net's own) and exports mv, zs, ax, relu and dot. */
export function kernelBytes(kind: KernelKind): Uint8Array<ArrayBuffer> {
  const type = (params: number[], results: number[] = []) => [0x60, ...uleb(params.length), ...params, ...uleb(results.length), ...results]
  const madd = maddOf(kind)
  return new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, vec([type([I32, I32, I32, I32, I32]), type([I32, I32, I32, I32]), type([I32, I32, F32, I32]), type([I32, I32]), type([I32, I32, I32], [F32])])),
    ...section(2, vec([[...text('env'), ...text('memory'), 2, 0, 1]])),
    ...section(3, vec([[0], [1], [2], [3], [4]])),
    ...section(7, vec(['mv', 'zs', 'ax', 'relu', 'dot'].map((name, i) => [...text(name), 0, i]))),
    ...section(10, vec([mvCode(madd), zsCode(), axCode(madd), reluCode(), dotCode(madd)])),
  ])
}

/** compiled once a process each; null: it won't run here */
const compiled: Partial<Record<KernelKind, WebAssembly.Module | null>> = {}

/** The kernel over `memory`, or null where this build of it won't run (no SIMD; for 'fma', no relaxed SIMD). */
export function kernelOn(kind: KernelKind, memory: WebAssembly.Memory): KernelFns | null {
  let module = compiled[kind]
  if (module === undefined) {
    const bytes = kernelBytes(kind)
    module = compiled[kind] = typeof WebAssembly === 'object' && WebAssembly.validate(bytes) ? new WebAssembly.Module(bytes) : null
  }
  return module ? (new WebAssembly.Instance(module, { env: { memory } }).exports as unknown as KernelFns) : null
}
