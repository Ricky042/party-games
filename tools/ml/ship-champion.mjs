// Put a self-play champion into the app (docs/ml.md, "The champion in the app"): copy its weights and say which it is.
//   node tools/ml/ship-champion.mjs ppo2 c004
//   node tools/ml/ship-champion.mjs ppo4 c000 --weights <patched.bin>
// --weights ships that file as the champion's weights: a version 3 champion brought to version 4 by ml/wolml/surgery.py
// (it plays the same, which src/utils/dc/ml/ml.test.ts proves of the shipped file).
// Only with the user's yes (#362). Commit both files; src/utils/dc/ml/champion.test.ts checks they fit the code.
import { createHash } from 'crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'

const args = process.argv.slice(2)
const at = args.indexOf('--weights')
const patched = at < 0 ? null : args.splice(at, 2)[1]
const [run, name] = args
if (!run || !name || (at >= 0 && !patched)) { console.error('usage: node tools/ml/ship-champion.mjs <run> <champion> [--weights <patched.bin>]'); process.exit(1) }
const from = `sim-out/ml/${run}/champions/${name}`
const m = JSON.parse(readFileSync(`${from}/manifest.json`, 'utf8'))
const weights = readFileSync(patched ?? `${from}/weights.bin`)
const sha = createHash('sha256').update(weights).digest('hex').slice(0, 16)
mkdirSync('src/data/ml', { recursive: true })
writeFileSync('src/data/ml/wolChampion.bin', weights)
writeFileSync('src/data/ml/wolChampion.json', JSON.stringify({
  run, name, iteration: m.iteration, featureVersion: patched ? 4 : m.featureVersion,
  ...(patched ? { surgery: 'v3→v4 new inputs zeroed' } : {}),
  cardHash: m.cardHash, weightsSha: patched ? sha : m.weightsSha, masterElo: Math.round(m.master.elo),
}, null, 2) + '\n')
console.log(`shipped ${run} ${name}${patched ? ` (weights from ${patched}, sha ${sha})` : ''}`)
