// War of Light "az" (docs/az.md, S5): a model on disk, as the TypeScript and the Python side (ml/wolaz/model.py) both
// read and write it. A model directory holds
//   manifest.json  azManifest(): netManifest() (the encoder's version and sizes, CARD_HASH, rulesHash(), the net's
//                  layout and count, the side targets' scales), the caps a game stops at, the engine's fingerprint, and
//                  cardsSha256, the cards.bin it goes with
//   weights.bin    the parameters as little-endian float32, in the layout's order
//   cards.bin      the card table (cards x cardDim float32), so Python reads the card data's one copy
// No weight's shape depends on the cards, so a model outlives a changed or added card (or rule, engine fix, cap or side
// scale): before it is trained on again, warmStart writes cards.bin and the manifest from the code as it is.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CARD_TABLE } from '../../../utils/dc/az/cards'
import { flatOf, netManifest, weightsFrom, type NetManifest, type Weights } from '../../../utils/dc/az/net'
import { MOVE_CAP, TURN_CAP } from './actor'
import { engineFingerprint } from './fingerprint'

const bytes = (a: Float32Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)

/** What rows are made under besides netManifest(): the caps a game stops at (actor.ts) and the engine's fingerprint
 *  (fingerprint.ts). A model's manifest and every shard's header carry them. */
export interface Under { turnCap: number; moveCap: number; engineHash: string }
export type AzManifest = NetManifest & Under
export type ModelManifest = AzManifest & { cardsSha256: string }

/** The manifest as the code has it now; what isn't given is the actor's own caps and this engine's fingerprint (worked
 *  out then, once a process). */
export const azManifest = (under: Partial<Under> = {}): AzManifest => ({
  ...netManifest(), turnCap: under.turnCap ?? TURN_CAP, moveCap: under.moveCap ?? MOVE_CAP,
  engineHash: under.engineHash ?? engineFingerprint(),
})

/** Whole or not at all: written beside, then moved into place. */
function put(file: string, data: string | Uint8Array) {
  writeFileSync(`${file}.tmp`, data)
  renameSync(`${file}.tmp`, file)
}

/** The card table and the manifest as the code has them now (the manifest last: until it is there, Python refuses the
 *  new table). */
function writeCards(dir: string, now: AzManifest) {
  const table = bytes(CARD_TABLE)
  put(join(dir, 'cards.bin'), table)
  const manifest: ModelManifest = { ...now, cardsSha256: createHash('sha256').update(table).digest('hex') }
  put(join(dir, 'manifest.json'), JSON.stringify(manifest))
}

/** Write `w` as a model for the encoder, the cards, the rules and the engine as they are now (azManifest). */
export function writeModel(dir: string, w: Weights, under: Partial<Under> = {}) {
  const now = azManifest(under)
  mkdirSync(dir, { recursive: true })
  put(join(dir, 'weights.bin'), bytes(flatOf(w)))
  writeCards(dir, now)
}

/** Take up a saved model under the code as it is now, before anything (Python above all) loads it again: its card table
 *  and manifest are written afresh, its weights left alone. It throws as readModel does; `changed` says what had moved. */
export function warmStart(dir: string, weights = 'weights.bin', under: Partial<Under> = {}) {
  const now = azManifest(under)
  const read = readModel(dir, weights, now)
  writeCards(dir, now)
  return read
}

export type Changed = 'cards' | 'rules' | 'engine' | 'scale' | 'caps'

/** A model's weights. It throws when the file was made for another encoder or net layout (it can't be run); `changed`
 *  lists what has moved under it that it can still run with, as a warm start does: the cards' data, the rules, the side
 *  targets' scales, and, where `under` says what to compare with, the engine and the caps. (A trainer on a manifest that
 *  differs from the shards' in any of these leaves them out: ml/wolaz.) */
export function readModel(dir: string, weights = 'weights.bin', under: Partial<Under> = {}): { weights: Weights; manifest: ModelManifest; changed: Changed[] } {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as ModelManifest
  const now = netManifest()
  // everything that says what the weights mean (not the number of cards: no weight's shape depends on it)
  const shape = (x: NetManifest) => JSON.stringify([x.net, x.encoder, x.G, x.SEATS, x.S, x.K, x.E, x.Z, x.NK, x.cardDim, x.sizes, x.layout, x.params])
  if (shape(m) !== shape(now)) throw new Error(`az: ${dir} is net ${m.net} on encoder ${m.encoder} with ${m.params} numbers; this code is net ${now.net} on encoder ${now.encoder} with ${now.params}`)
  const b = readFileSync(join(dir, weights))
  if (b.byteLength !== m.params * 4) throw new Error(`az: ${join(dir, weights)} is ${b.byteLength} bytes, not ${m.params * 4}`)
  const flat = new Float32Array(m.params)
  new Uint8Array(flat.buffer).set(b)
  const changed: Changed[] = []
  if (m.cardHash !== now.cardHash || m.cards !== now.cards) changed.push('cards')
  if (m.rulesHash !== now.rulesHash) changed.push('rules')
  if (under.engineHash !== undefined && m.engineHash !== under.engineHash) changed.push('engine')
  if (JSON.stringify(m.sideScale) !== JSON.stringify(now.sideScale)) changed.push('scale')
  if ((under.turnCap !== undefined && m.turnCap !== under.turnCap) || (under.moveCap !== undefined && m.moveCap !== under.moveCap)) changed.push('caps')
  return { weights: weightsFrom(flat), manifest: m, changed }
}
