// War of Light "az" (docs/az.md, S6): WLS2, the shard of training rows the actors write and ml/wolaz/shards.py reads.
//
//   "WLS2"                      4 bytes
//   header length H             u32
//   header                      H bytes of JSON, padded with spaces so that the body starts on a multiple of 16
//   body                        the columns, each starting on a multiple of 16 (from the body's start), all
//                               little-endian; the whole body is then one zlib stream (about a tenth of its size, and
//                               its checksum tells a damaged file)
//
// The header: format, rows, the manifest the rows were made under (model.ts azManifest(): versions, sizes, card and
// rules hashes, the side targets' scales, the caps, the engine's fingerprint), `info` from the writer (who wrote it, from which weights, how searched), the columns (name, type, count,
// offset), the body's length unpacked (`raw`) and in the file (`bytes`). A column holds one number a row, or a flat
// list over the rows' tokens or options in order (nTok and nOpt say how many each row has).
//
// A shard holds one kind of row (actor.ts `record`): searched ones, with the per-option columns pi, prior, q and visits;
// or sampled ones (for PPO), with none of those and one column more, logp (the log odds of the move made when it was
// drawn). The columns say which. A writer's games are whole in its shard: a game's rows are never split over two (run.ts).
//
// The four float inputs that are mostly zero (glob, seat, tokX, optNum) are packed without loss: for each row of w
// numbers (a decision's globals or seat facts, a token's extras, an option's numbers) ceil(w / 8) mask bytes, bit i
// (little-endian) set where number i isn't all zero bits, and then, in a column of their own, just those numbers as they
// are, bit for bit. Everything else is stored as encode.ts makes it.
//
// A shard is written to <file>.tmp, flushed, and renamed: a process killed or suspended at any moment leaves a whole
// shard or only a .tmp, which no reader takes. Sim and training only: the app never loads az.
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, writeSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'
import { E, G, K, S, SEATS } from '../../../utils/dc/az/encode'
import { SIDE } from '../../../utils/dc/az/net'
import type { Capped, Row } from './actor'
import { azManifest, type AzManifest, type Under } from './model'

const MAGIC = 'WLS2'
export const SHARD_EXT = '.wls2'

const TYPES = { u8: Uint8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array } as const
export type ColumnType = keyof typeof TYPES
type Column = Uint8Array | Uint16Array | Int16Array | Uint32Array | Float32Array

export interface ShardHeader {
  format: 'WLS2'
  rows: number
  manifest: AzManifest
  info: Record<string, unknown>
  columns: { name: string; type: ColumnType; length: number; offset: number }[]
  /** the body's length unpacked, and as it is in the file */
  raw: number
  bytes: number
}

const align = (n: number) => Math.ceil(n / 16) * 16
const maskBytes = (w: number) => Math.ceil(w / 8)

/** Each row's `w` numbers of `parts` as a mask and the numbers the mask names (bit for bit). */
function pack(parts: readonly Float32Array[], w: number): { mask: Uint8Array; values: Float32Array } {
  let rows = 0
  for (const p of parts) rows += p.length / w
  const mb = maskBytes(w)
  const mask = new Uint8Array(rows * mb)
  const values = new Uint32Array(rows * w)
  let row = 0, n = 0
  for (const p of parts) {
    const bits = new Uint32Array(p.buffer, p.byteOffset, p.length)
    for (let at = 0; at < p.length; at += w, row++) {
      for (let i = 0; i < w; i++) {
        const v = bits[at + i]
        if (v === 0) continue
        mask[row * mb + (i >> 3)] |= 1 << (i & 7)
        values[n++] = v
      }
    }
  }
  return { mask, values: new Float32Array(values.buffer, 0, n) }
}

/** `pack` undone: rows × w numbers. */
function unpack(mask: Uint8Array, values: Float32Array, rows: number, w: number): Float32Array {
  const mb = maskBytes(w)
  if (mask.length !== rows * mb) throw new Error(`WLS2: a mask of ${mask.length} bytes for ${rows} rows of ${w}`)
  const out = new Uint32Array(rows * w)
  const v = new Uint32Array(values.buffer, values.byteOffset, values.length)
  let n = 0
  for (let r = 0; r < rows; r++) for (let i = 0; i < w; i++) if (mask[r * mb + (i >> 3)] & (1 << (i & 7))) out[r * w + i] = v[n++]
  if (n !== v.length) throw new Error(`WLS2: the masks name ${n} numbers, the column holds ${v.length}`)
  return new Float32Array(out.buffer)
}

/** `parts` end to end in a new array of `Type` (bit for bit: each part is of that type). */
function join<T extends Column>(Type: { new (n: number): T }, parts: readonly T[]): T {
  const out = new Type(parts.reduce((a, p) => a + p.length, 0))
  const bytes = new Uint8Array(out.buffer)
  let at = 0
  for (const p of parts) { bytes.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), at); at += p.byteLength }
  return out
}

/** The rows as a shard's bytes; `under` is what they were made under (azManifest). */
export function encodeShard(rows: readonly Row[], info: Record<string, unknown> = {}, under: Partial<Under> = {}): Uint8Array {
  const sampled = rows[0]?.logp !== undefined
  for (const r of rows) {
    if ((r.logp !== undefined) !== sampled) throw new Error('WLS2: searched and sampled rows in one shard')
    if (sampled && !Number.isFinite(r.logp)) throw new Error(`WLS2: a row of game ${r.game} (choice ${r.at}) has a logp that isn't a number`)
    const per = sampled ? 0 : r.enc.nOpt
    const d = r.enc
    const bad = d.glob.length !== G || d.seat.length !== SEATS * S || d.tokX.length !== d.nTok * E || d.tokCard.length !== d.nTok
      || d.tokZone.length !== d.nTok || d.optKind.length !== d.nOpt || d.optNum.length !== d.nOpt * K || d.optCard.length !== d.nOpt * 2
      || d.optTok.length !== d.nOpt * 2 || r.value.length !== SEATS || r.side.length !== SIDE
      || r.pi.length !== per || r.prior.length !== per || r.visits.length !== per || r.q.length !== per
    if (bad) throw new Error(`WLS2: a row of game ${r.game} (choice ${r.at}) has a list of the wrong length`)
  }
  const per = <T extends Column>(Type: { from(x: number[]): T }, of: (r: Row) => number) => Type.from(rows.map(of))
  const glob = pack(rows.map(r => r.enc.glob), G)
  const seat = pack(rows.map(r => r.enc.seat), SEATS * S)
  const tokX = pack(rows.map(r => r.enc.tokX), E)
  const optNum = pack(rows.map(r => r.enc.optNum), K)
  const columns: [string, ColumnType, Column][] = [
    ['game', 'u32', per(Uint32Array, r => r.game)],
    ['at', 'u32', per(Uint32Array, r => r.at)],
    ['move', 'u32', per(Uint32Array, r => r.move)],
    ['turn', 'u16', per(Uint16Array, r => r.turn)],
    ['players', 'u8', per(Uint8Array, r => r.players)],
    ['seatAt', 'u8', per(Uint8Array, r => r.seat)],
    ['ask', 'u8', per(Uint8Array, r => r.ask)],
    ['capped', 'u8', per(Uint8Array, r => r.capped)],
    ['chosen', 'u16', per(Uint16Array, r => r.chosen)],
    ['sims', 'u16', per(Uint16Array, r => r.sims)],
    ['nTok', 'u16', per(Uint16Array, r => r.enc.nTok)],
    ['nOpt', 'u16', per(Uint16Array, r => r.enc.nOpt)],
    ['cutTok', 'u16', per(Uint16Array, r => r.enc.cut?.tokens ?? 0)],
    ['cutOpt', 'u16', per(Uint16Array, r => r.enc.cut?.options ?? 0)],
    ['rootValue', 'f32', per(Float32Array, r => r.rootValue)],
    ['value', 'f32', join(Float32Array, rows.map(r => r.value))],
    ['side', 'f32', join(Float32Array, rows.map(r => r.side))],
    ['globMask', 'u8', glob.mask], ['globVal', 'f32', glob.values],
    ['seatMask', 'u8', seat.mask], ['seatVal', 'f32', seat.values],
    ['tokCard', 'u16', join(Uint16Array, rows.map(r => r.enc.tokCard))],
    ['tokZone', 'u8', join(Uint8Array, rows.map(r => r.enc.tokZone))],
    ['tokXMask', 'u8', tokX.mask], ['tokXVal', 'f32', tokX.values],
    ['optKind', 'u8', join(Uint8Array, rows.map(r => r.enc.optKind))],
    ['optCard', 'u16', join(Uint16Array, rows.map(r => r.enc.optCard))],
    ['optTok', 'i16', join(Int16Array, rows.map(r => r.enc.optTok))],
    ['optNumMask', 'u8', optNum.mask], ['optNumVal', 'f32', optNum.values],
    ...(sampled
      ? [['logp', 'f32', per(Float32Array, r => r.logp!)]] as [string, ColumnType, Column][]
      : [
        ['pi', 'f32', join(Float32Array, rows.map(r => r.pi))],
        ['prior', 'f32', join(Float32Array, rows.map(r => r.prior))],
        ['q', 'f32', join(Float32Array, rows.map(r => r.q))],
        ['visits', 'u16', join(Uint16Array, rows.map(r => r.visits))],
      ] as [string, ColumnType, Column][]),
  ]
  let bytes = 0
  const listed = columns.map(([name, type, data]) => {
    const offset = bytes
    bytes = align(offset + data.byteLength)
    return { name, type, length: data.length, offset }
  })
  const body = new Uint8Array(bytes)
  columns.forEach(([, , data], i) => body.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), listed[i].offset))
  const packed = deflateSync(body)
  const header: ShardHeader = { format: MAGIC, rows: rows.length, manifest: azManifest(under), info, columns: listed, raw: bytes, bytes: packed.length }
  const text = new TextEncoder().encode(JSON.stringify(header))
  const headerLength = align(8 + text.length) - 8
  const out = new Uint8Array(8 + headerLength + packed.length)
  out.set(new TextEncoder().encode(MAGIC), 0)
  new DataView(out.buffer).setUint32(4, headerLength, true)
  out.fill(32, 8, 8 + headerLength)
  out.set(text, 8)
  out.set(packed, 8 + headerLength)
  return out
}

/** Write `rows` as the shard `file`, whole or not at all. Returns its size. */
export function writeShard(file: string, rows: readonly Row[], info: Record<string, unknown> = {}, under: Partial<Under> = {}): number {
  const data = encodeShard(rows, info, under)
  writeWhole(file, data)
  return data.length
}

/** `data` as `file`, on the disk, whole or not at all: written beside it, flushed, renamed over it. */
export function writeWhole(file: string, data: Uint8Array) {
  const tmp = `${file}.tmp`
  const fd = openSync(tmp, 'w')
  try {
    for (let at = 0; at < data.length;) at += writeSync(fd, data, at, data.length - at)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  // another process (a virus scanner) may hold the new file for a moment
  for (let i = 0; ; i++) {
    try { renameSync(tmp, file); return } catch (e) {
      if (i >= 50 || !['EPERM', 'EACCES', 'EBUSY'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}

/** A shard's bytes as its header and rows. It throws on anything that isn't a whole shard. */
export function decodeShard(data: Uint8Array): { header: ShardHeader; rows: Row[] } {
  if (data.length < 8 || new TextDecoder().decode(data.subarray(0, 4)) !== MAGIC) throw new Error('WLS2: not a shard')
  const headerLength = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(4, true)
  if (data.length < 8 + headerLength) throw new Error('WLS2: cut short in the header')
  const header = JSON.parse(new TextDecoder().decode(data.subarray(8, 8 + headerLength))) as ShardHeader
  if (data.length !== 8 + headerLength + header.bytes) throw new Error(`WLS2: ${data.length} bytes, not ${8 + headerLength + header.bytes}`)
  let unpacked: Uint8Array
  try { unpacked = inflateSync(data.subarray(8 + headerLength)) } catch (e) { throw new Error(`WLS2: the body is damaged (${e})`) }
  if (unpacked.length !== header.raw) throw new Error(`WLS2: a body of ${unpacked.length} bytes, not ${header.raw}`)
  // a copy that starts on the body, so every column is aligned (a Buffer's own slice would only be a view)
  const body = new Uint8Array(unpacked)
  const col = <T extends ColumnType>(name: string, type: T) => {
    const c = header.columns.find(x => x.name === name)
    if (!c || c.type !== type) throw new Error(`WLS2: no ${type} column ${name}`)
    return new TYPES[type](body.buffer, c.offset, c.length) as InstanceType<(typeof TYPES)[T]>
  }
  const n = header.rows
  const game = col('game', 'u32'), at = col('at', 'u32'), move = col('move', 'u32'), turn = col('turn', 'u16')
  const players = col('players', 'u8'), seatAt = col('seatAt', 'u8'), ask = col('ask', 'u8'), capped = col('capped', 'u8')
  const chosen = col('chosen', 'u16'), sims = col('sims', 'u16'), nTok = col('nTok', 'u16'), nOpt = col('nOpt', 'u16')
  const cutTok = col('cutTok', 'u16'), cutOpt = col('cutOpt', 'u16'), rootValue = col('rootValue', 'f32')
  const value = col('value', 'f32'), side = col('side', 'f32')
  let tokens = 0, options = 0
  for (let i = 0; i < n; i++) { tokens += nTok[i]; options += nOpt[i] }
  const glob = unpack(col('globMask', 'u8'), col('globVal', 'f32'), n, G)
  const seat = unpack(col('seatMask', 'u8'), col('seatVal', 'f32'), n, SEATS * S)
  const tokX = unpack(col('tokXMask', 'u8'), col('tokXVal', 'f32'), tokens, E)
  const optNum = unpack(col('optNumMask', 'u8'), col('optNumVal', 'f32'), options, K)
  const tokCard = col('tokCard', 'u16'), tokZone = col('tokZone', 'u8')
  const optKind = col('optKind', 'u8'), optCard = col('optCard', 'u16'), optTok = col('optTok', 'i16')
  const logp = header.columns.some(c => c.name === 'logp') ? col('logp', 'f32') : null
  const pi = logp ? new Float32Array(0) : col('pi', 'f32'), prior = logp ? new Float32Array(0) : col('prior', 'f32')
  const q = logp ? new Float32Array(0) : col('q', 'f32'), visits = logp ? new Uint16Array(0) : col('visits', 'u16')
  if (tokCard.length !== tokens || optKind.length !== options || (logp ? logp.length !== n : pi.length !== options)) throw new Error('WLS2: the columns disagree with nTok and nOpt')
  const rows: Row[] = []
  let t = 0, o = 0
  for (let i = 0; i < n; i++) {
    const tn = nTok[i], on = nOpt[i]
    rows.push({
      enc: {
        glob: glob.slice(i * G, (i + 1) * G), seat: seat.slice(i * SEATS * S, (i + 1) * SEATS * S),
        nTok: tn, tokCard: tokCard.slice(t, t + tn), tokZone: tokZone.slice(t, t + tn), tokX: tokX.slice(t * E, (t + tn) * E),
        nOpt: on, optKind: optKind.slice(o, o + on), optCard: optCard.slice(o * 2, (o + on) * 2), optTok: optTok.slice(o * 2, (o + on) * 2),
        optNum: optNum.slice(o * K, (o + on) * K),
        ...(cutTok[i] || cutOpt[i] ? { cut: { tokens: cutTok[i], options: cutOpt[i] } } : {}),
      },
      game: game[i], at: at[i], move: move[i], turn: turn[i], players: players[i], seat: seatAt[i], ask: ask[i] as 0 | 1,
      capped: capped[i] as Capped, chosen: chosen[i], sims: sims[i], rootValue: rootValue[i],
      value: value.slice(i * SEATS, (i + 1) * SEATS), side: side.slice(i * SIDE, (i + 1) * SIDE),
      pi: pi.slice(o, o + on), prior: prior.slice(o, o + on), q: q.slice(o, o + on), visits: visits.slice(o, o + on),
      ...(logp ? { logp: logp[i] } : {}),
    })
    t += tn
    o += on
  }
  return { header, rows }
}

export const readShard = (file: string) => decodeShard(readFileSync(file))
