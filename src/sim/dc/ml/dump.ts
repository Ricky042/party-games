// War of Light ML bot (docs/ml.md): what the Python trainer needs from TypeScript, and the parity check's inputs.
//   npx tsx src/sim/dc/ml/dump.ts --out sim-out/ml/parity --games 4 --seed 1 [--weights <trained weights.bin>] [--set wol|base]
//     [--pool balanced]
// writes meta.json (the shapes), cards.bin (every card's features, float32, in the set's card space's order: encode.ts),
// weights.bin (a random net, or the --weights given)
// and decisions.jsonl (decisions from games that net played, with the logits and win shares TS gave them).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runGame } from '../runGame'
import { balancedPool } from '../setups'
import { syncWlPool } from '../../../utils/dc/wolPatch'
import { CARD_DIM, FEATURE_VERSION, cardFeatures, commanderKeys } from '../../../utils/dc/ml/features'
import { WL_HEROES } from '../../../data/dcWolCards'
import { BASE_HEROES } from '../../../utils/dc/bots/baseOps'
import { SITUATIONS } from './practice'
import { ENGINES } from '../../../utils/dc/ml/styles'
import { G, K, NK, SEATS, Z, cardSpaceFor, type MlSet } from '../../../utils/dc/ml/encode'
import { Net, PARAMS, SHAPES, randomWeights, weightsFrom } from '../../../utils/dc/ml/net'
import { netBot, type Step } from '../../../utils/dc/ml/netBot'

/** meta.json and cards.bin of `set`'s card space. War of Light's meta.json is as it always was (no `set` key); dealt as
 *  War of Light Balanced (--pool balanced) it says `pool: 'balanced'`, and the cards are Balanced's. */
export function writeMeta(dir: string, set: MlSet = 'wol') {
  mkdirSync(dir, { recursive: true })
  const balanced = set === 'wol' && balancedPool()
  // the overlay laid on the cards, so their features (and the commanders' keywords) are the ones the games play
  syncWlPool(balanced ? { wol: true, wlPool: 'balanced' } : null)
  const ids = cardSpaceFor(set).ids
  // the lists the league's practice games rotate through (ml/wolml/practice.py); the net doesn't read them. The base set
  // plays look-ahead and hero practice only (BASE_PRACTICE in practice.ts)
  const lists = set === 'wol'
    ? { heroes: WL_HEROES.map(h => h.id), commanderHeroes: WL_HEROES.filter(h => commanderKeys(h.cmd).length).map(h => h.id), situations: Object.keys(SITUATIONS), engines: Object.keys(ENGINES), lookAhead: true }
    : { set, heroes: [...BASE_HEROES], commanderHeroes: [], situations: [], engines: [], lookAhead: true, heroPractice: true }
  writeFileSync(join(dir, 'meta.json'), JSON.stringify({ featureVersion: FEATURE_VERSION, G, K, NK, Z, SEATS, CARD_DIM, nCards: ids.length, cardIds: ids, shapes: SHAPES, params: PARAMS, ...lists, ...(balanced ? { pool: 'balanced' } : {}) }, null, 1))
  writeFileSync(join(dir, 'cards.bin'), Buffer.from(cardsBin(set).buffer))
}

/** Every card's features of `set`'s card space, float32, a row a card (row 0, "no card", zero). */
export function cardsBin(set: MlSet): Float32Array {
  const ids = cardSpaceFor(set).ids
  const feats = new Float32Array(ids.length * CARD_DIM)
  for (let i = 1; i < ids.length; i++) feats.set(cardFeatures(ids[i]), i * CARD_DIM)
  return feats
}

function flat(w: Record<string, Float32Array>): Float32Array {
  const out = new Float32Array(PARAMS)
  let at = 0
  for (const [name] of SHAPES) { out.set(w[name], at); at += w[name].length }
  return out
}

if (process.argv[1]?.replace(/\\/g, '/').match(/ml\/dump\.(ts|mjs)$/)) {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
  const dir = arg('out', 'sim-out/ml/parity')
  const games = Number(arg('games', '4'))
  const seed = Number(arg('seed', '1'))
  const set = arg('set', 'wol') as MlSet
  writeMeta(dir, set)
  const from = process.argv.includes('--weights') ? arg('weights', '') : ''
  const w = from ? weightsFrom(new Float32Array(new Uint8Array(readFileSync(from)).buffer)) : randomWeights(seed)
  writeFileSync(join(dir, 'weights.bin'), Buffer.from(flat(w).buffer))
  const net = new Net(w)
  const lines: string[] = []
  const record = (s: Step) => {
    if (lines.length >= 3000 || Math.random() > 0.2) return
    const ctx = net.context(s.d)
    const players = Math.round(s.d.glob.slice(0, 4).findIndex(x => x === 1)) + 2
    lines.push(JSON.stringify({
      glob: Array.from(s.d.glob), zones: Array.from(s.d.zones), cards: Array.from(s.d.cards), players,
      options: s.d.options.map(o => ({ kind: o.kind, c1: o.c1, c2: o.c2, num: Array.from(o.num) })),
      logits: Array.from(net.logits(s.d, ctx)), value: Array.from(net.value(ctx, players)), chosen: s.chosen,
    }))
  }
  const bot = netBot(net, { sample: true, record })
  for (let g = 0; g < games; g++) runGame({ set, players: 2 + (g % 4), seed, game: g, bots: bot, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 3000 })
  writeFileSync(join(dir, 'decisions.jsonl'), lines.join('\n') + '\n')
  console.log(`${dir}: ${set}${balancedPool() ? ' (Balanced)' : ''}, ${lines.length} decisions, ${PARAMS} weights, ${cardSpaceFor(set).ids.length} cards × ${CARD_DIM}`)
}
