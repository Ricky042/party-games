// War of Light ML bot (docs/ml.md): decisions on disk, column by column, for the Python trainer (ml/wolml/shards.py).
//
// A shard file (.wls) is "WLS1", a little-endian u32 header length, a JSON header, then each column's bytes (each column
// starting on a multiple of 16). The header lists the columns (name, dtype, shape, offset) and how many decisions (n),
// context cards (t) and options (o) the shard holds. Per decision: glob [n,G] f32, players u8, nTok u16, nOpt u16, label
// u16 (the option taken, or the teacher's), logp f32 (the acting policy's log odds of it; 0 for a teacher's label),
// value [n,SEATS] f32 (each seat's final win share, me first then clockwise; 0 past the game's seats), game u32 (the
// shard's own game number), seat u8, turn u16, end u8 (0: the game ended; 1: it stalled, every share 0). Per context
// card: tokZ u8, tokC u16. Per option: optKind u8, optC1 u16, optC2 u16, optNum [o,K] f32, optBias f32 (what was added
// to the option's score when it was chosen, netBot's `bias`; 0 as a rule). Per decision also src u8: who chose (0 the
// net's own sample or the teacher, 1 a practice forcer, 2 look-ahead). A decision's cards and options follow the ones
// before it, and a seat's decisions are in the order they were made.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { FEATURE_VERSION } from '../../../utils/dc/ml/features'
import { G, K, SEATS, type Decision } from '../../../utils/dc/ml/encode'
import type { Src } from '../../../utils/dc/ml/netBot'

interface Pending { d: Decision; label: number; logp: number; pid: string; src: Src; bias?: Float64Array }

type Arr = Float32Array | Uint8Array | Uint16Array | Uint32Array
const DT = (a: Arr) => (a instanceof Float32Array ? 'f4' : a instanceof Uint8Array ? 'u1' : a instanceof Uint16Array ? 'u2' : 'u4')

export class ShardWriter {
  private game: Pending[] = []
  private done: (Pending & { value: Float32Array; g: number; seat: number; turn: number; end: number })[] = []
  private games = 0
  private files = 0
  decisions = 0

  /** `prefix`: the file name's start (e.g. sim-out/ml/run/traj/w03); `every`: decisions to a file */
  constructor(private prefix: string, private every = 200_000, private meta: Record<string, unknown> = {}) {}

  add(d: Decision, label: number, logp: number, pid: string, src: Src = 0, bias?: Float64Array) {
    this.game.push({ d, label, logp, pid, src, bias })
  }

  /** The last `n` decisions added weren't what was played (netBot's `unrecord`). */
  unrecord(n: number) { this.game.splice(Math.max(0, this.game.length - n), n) }

  /** The game is over: `seats` in turn order, each seat's win share. Its decisions get their value targets.
   *  `end` 1: the game stalled. */
  endGame(seats: readonly string[], share: (pid: string) => number, end = 0) {
    const g = this.games++
    for (const p of this.game) {
      const at = seats.indexOf(p.pid)
      const value = new Float32Array(SEATS)
      for (let i = 0; i < seats.length; i++) value[i] = share(seats[(at + i) % seats.length])
      this.done.push({ ...p, value, g, seat: at, turn: Math.round(p.d.glob[4] * 50), end })
    }
    this.decisions += this.game.length
    this.game = []
    if (this.done.length >= this.every) this.flush()
  }

  /** A game given up on (an error): its decisions are dropped. */
  dropGame() { this.game = [] }

  /** Write what has finished to a new file; returns its path (null when there was nothing). */
  flush(): string | null {
    const rows = this.done
    if (!rows.length) return null
    this.done = []
    const n = rows.length
    let t = 0, o = 0
    for (const r of rows) { t += r.d.cards.length; o += r.d.options.length }
    const glob = new Float32Array(n * G), players = new Uint8Array(n), nTok = new Uint16Array(n), nOpt = new Uint16Array(n)
    const label = new Uint16Array(n), logp = new Float32Array(n), value = new Float32Array(n * SEATS)
    const game = new Uint32Array(n), seat = new Uint8Array(n), turn = new Uint16Array(n), end = new Uint8Array(n), src = new Uint8Array(n)
    const tokZ = new Uint8Array(t), tokC = new Uint16Array(t)
    const optKind = new Uint8Array(o), optC1 = new Uint16Array(o), optC2 = new Uint16Array(o), optNum = new Float32Array(o * K), optBias = new Float32Array(o)
    let ti = 0, oi = 0
    rows.forEach((r, i) => {
      glob.set(r.d.glob, i * G)
      players[i] = Math.round(r.d.glob.slice(0, 4).indexOf(1)) + 2
      nTok[i] = r.d.cards.length
      nOpt[i] = r.d.options.length
      label[i] = r.label
      logp[i] = r.logp
      value.set(r.value, i * SEATS)
      game[i] = r.g; seat[i] = r.seat; turn[i] = r.turn; end[i] = r.end; src[i] = r.src
      if (r.bias) optBias.set(r.bias, oi)
      tokZ.set(r.d.zones, ti); tokC.set(r.d.cards, ti); ti += r.d.cards.length
      for (const op of r.d.options) { optKind[oi] = op.kind; optC1[oi] = op.c1; optC2[oi] = op.c2; optNum.set(op.num, oi * K); oi += 1 }
    })
    const cols: [string, Arr, number[]][] = [
      ['glob', glob, [n, G]], ['players', players, [n]], ['nTok', nTok, [n]], ['nOpt', nOpt, [n]], ['label', label, [n]],
      ['logp', logp, [n]], ['value', value, [n, SEATS]], ['game', game, [n]], ['seat', seat, [n]], ['turn', turn, [n]], ['end', end, [n]], ['src', src, [n]],
      ['tokZ', tokZ, [t]], ['tokC', tokC, [t]], ['optKind', optKind, [o]], ['optC1', optC1, [o]], ['optC2', optC2, [o]], ['optNum', optNum, [o, K]], ['optBias', optBias, [o]],
    ]
    let at = 0
    const layout = cols.map(([name, a, shape]) => { const c = { name, dtype: DT(a), shape, offset: at, bytes: a.byteLength }; at += Math.ceil(a.byteLength / 16) * 16; return c })
    const header = Buffer.from(JSON.stringify({ n, t, o, featureVersion: FEATURE_VERSION, G, K, SEATS, cols: layout, ...this.meta }))
    const pad = 16 - ((8 + header.length) % 16)
    const head = Buffer.concat([Buffer.from('WLS1'), Buffer.alloc(4), header, Buffer.alloc(pad === 16 ? 0 : pad, 0x20)])
    head.writeUInt32LE(head.length - 8, 4)
    const body = Buffer.alloc(at)
    cols.forEach(([, a], i) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(body, layout[i].offset))
    const path = `${this.prefix}-${String(this.files++).padStart(4, '0')}.wls`
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, Buffer.concat([head, body]))
    return path
  }
}
