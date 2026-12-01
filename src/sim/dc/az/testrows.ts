// War of Light "az": a training row as bytes, for the actor's and the shards' tests. Tests only.
import { createHash } from 'node:crypto'
import { encBytes } from '../../../utils/dc/az/encode'
import type { Row } from './actor'

const bytes = (a: ArrayBufferView) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
const sha = (parts: (Uint8Array | string)[]) => { const h = createHash('sha256'); for (const p of parts) h.update(p); return h.digest('hex') }

/** The inputs, hashed as ml/wolaz/shards.py hashes them. */
export const inputsHash = (r: Row) => {
  const d = r.enc
  return sha([`${d.nTok}/${d.nOpt}`, ...[d.glob, d.seat, d.tokCard, d.tokZone, d.tokX, d.optKind, d.optCard, d.optTok, d.optNum].map(bytes)])
}
/** The targets, the same way. */
export const targetsHash = (r: Row) => sha([r.value, r.side, r.pi, r.prior, r.q, r.visits].map(bytes))

/** Everything a row holds, for comparing two. */
export const rowText = (r: Row) => JSON.stringify({
  inputs: sha([encBytes(r.enc)]), targets: targetsHash(r), game: r.game, at: r.at, move: r.move, turn: r.turn,
  players: r.players, seat: r.seat, ask: r.ask, capped: r.capped, chosen: r.chosen, sims: r.sims,
  rootValue: Math.fround(r.rootValue), cut: r.enc.cut ?? null,
  ...(r.logp === undefined ? {} : { logp: Math.fround(r.logp) }),
})
