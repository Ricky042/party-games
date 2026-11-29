// War of Light ML bot (docs/ml.md): what the Python trainer needs from TypeScript, and the parity check's inputs.
//   npx tsx src/sim/dc/ml/dump.ts --out sim-out/ml/parity --games 4 --seed 1 [--weights <trained weights.bin>]
// writes meta.json (the shapes), cards.bin (every card's features, float32, CARD_IDS order), weights.bin (a random net, or the --weights given)
// and decisions.jsonl (decisions from games that net played, with the logits and win shares TS gave them).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runGame } from '../runGame'
import { CARD_DIM, FEATURE_VERSION, cardFeatures, commanderKeys } from '../../../utils/dc/ml/features'
import { WL_HEROES } from '../../../data/dcWolCards'
import { SITUATIONS } from './practice'
import { ENGINES } from '../../../utils/dc/ml/styles'
import { CARD_IDS, G, K, NK, SEATS, Z } from '../../../utils/dc/ml/encode'
import { Net, PARAMS, SHAPES, randomWeights, weightsFrom } from '../../../utils/dc/ml/net'
import { netBot, type Step } from '../../../utils/dc/ml/netBot'

export function writeMeta(dir: string) {
  mkdirSync(dir, { recursive: true })
  // the lists the league's practice games rotate through (ml/wolml/practice.py); the net doesn't read them
  const lists = { heroes: WL_HEROES.map(h => h.id), commanderHeroes: WL_HEROES.filter(h => commanderKeys(h.cmd).length).map(h => h.id), situations: Object.keys(SITUATIONS), engines: Object.keys(ENGINES), lookAhead: true }
  writeFileSync(join(dir, 'meta.json'), JSON.stringify({ featureVersion: FEATURE_VERSION, G, K, NK, Z, SEATS, CARD_DIM, nCards: CARD_IDS.length, cardIds: CARD_IDS, shapes: SHAPES, params: PARAMS, ...lists }, null, 1))
  const feats = new Float32Array(CARD_IDS.length * CARD_DIM)
  for (let i = 1; i < CARD_IDS.length; i++) feats.set(cardFeatures(CARD_IDS[i]), i * CARD_DIM)
  writeFileSync(join(dir, 'cards.bin'), Buffer.from(feats.buffer))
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
  writeMeta(dir)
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
  for (let g = 0; g < games; g++) runGame({ set: 'wol', players: 2 + (g % 4), seed, game: g, bots: bot, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 3000 })
  writeFileSync(join(dir, 'decisions.jsonl'), lines.join('\n') + '\n')
  console.log(`${dir}: ${lines.length} decisions, ${PARAMS} weights, ${CARD_IDS.length} cards × ${CARD_DIM}`)
}
