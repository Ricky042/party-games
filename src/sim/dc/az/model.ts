// War of Light "az" (docs/az.md, S5): a model on disk, as the TypeScript and the Python side (ml/wolaz/model.py) both
// read and write it. A model directory holds
//   manifest.json  netManifest(): the encoder's version and sizes, CARD_HASH, rulesHash(), the net's layout and count
//                  and cardsSha256, the cards.bin it goes with
//   weights.bin    the parameters as little-endian float32, in the layout's order
//   cards.bin      the card table (cards x cardDim float32), so Python reads the card data's one copy
// No weight's shape depends on the cards, so a model outlives a changed or added card: before it is trained on again,
// warmStart writes cards.bin and the manifest from the code as it is.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CARD_TABLE } from '../../../utils/dc/az/cards'
import { flatOf, netManifest, weightsFrom, type NetManifest, type Weights } from '../../../utils/dc/az/net'

const bytes = (a: Float32Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)

export type ModelManifest = NetManifest & { cardsSha256: string }

/** Whole or not at all: written beside, then moved into place. */
function put(file: string, data: string | Uint8Array) {
  writeFileSync(`${file}.tmp`, data)
  renameSync(`${file}.tmp`, file)
}

/** The card table and the manifest as the code has them now (the manifest last: until it is there, Python refuses the
 *  new table). */
function writeCards(dir: string) {
  const table = bytes(CARD_TABLE)
  put(join(dir, 'cards.bin'), table)
  const manifest: ModelManifest = { ...netManifest(), cardsSha256: createHash('sha256').update(table).digest('hex') }
  put(join(dir, 'manifest.json'), JSON.stringify(manifest))
}

/** Write `w` as a model for the encoder, the cards and the rules as they are now. */
export function writeModel(dir: string, w: Weights) {
  mkdirSync(dir, { recursive: true })
  put(join(dir, 'weights.bin'), bytes(flatOf(w)))
  writeCards(dir)
}

/** Take up a saved model under the code as it is now, before anything (Python above all) loads it again: its card table
 *  and manifest are written afresh, its weights left alone. It throws as readModel does; `changed` says what had moved. */
export function warmStart(dir: string, weights = 'weights.bin') {
  const read = readModel(dir, weights)
  writeCards(dir)
  return read
}

/** A model's weights. It throws when the file was made for another encoder or net layout (it can't be run); `changed`
 *  lists what has moved under it that it can still run with, as a warm start does: the cards' data, the rules. */
export function readModel(dir: string, weights = 'weights.bin'): { weights: Weights; manifest: NetManifest; changed: ('cards' | 'rules')[] } {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as NetManifest
  const now = netManifest()
  // everything that says what the weights mean (not the number of cards: no weight's shape depends on it)
  const shape = (x: NetManifest) => JSON.stringify([x.net, x.encoder, x.G, x.SEATS, x.S, x.K, x.E, x.Z, x.NK, x.cardDim, x.sizes, x.layout, x.params])
  if (shape(m) !== shape(now)) throw new Error(`az: ${dir} is net ${m.net} on encoder ${m.encoder} with ${m.params} numbers; this code is net ${now.net} on encoder ${now.encoder} with ${now.params}`)
  const b = readFileSync(join(dir, weights))
  if (b.byteLength !== m.params * 4) throw new Error(`az: ${join(dir, weights)} is ${b.byteLength} bytes, not ${m.params * 4}`)
  const flat = new Float32Array(m.params)
  new Uint8Array(flat.buffer).set(b)
  const changed: ('cards' | 'rules')[] = []
  if (m.cardHash !== now.cardHash || m.cards !== now.cards) changed.push('cards')
  if (m.rulesHash !== now.rulesHash) changed.push('rules')
  return { weights: weightsFrom(flat), manifest: m, changed }
}
