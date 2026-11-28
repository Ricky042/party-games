// Put a self-play champion into the app (docs/ml.md, "The champion in the app"): copy its weights and say which it is.
//   node tools/ml/ship-champion.mjs ppo2 c004
// Only with the user's yes (#362). Commit both files; src/utils/dc/ml/champion.test.ts checks they fit the code.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'fs'

const [run, name] = process.argv.slice(2)
if (!run || !name) { console.error('usage: node tools/ml/ship-champion.mjs <run> <champion>'); process.exit(1) }
const from = `sim-out/ml/${run}/champions/${name}`
const m = JSON.parse(readFileSync(`${from}/manifest.json`, 'utf8'))
mkdirSync('src/data/ml', { recursive: true })
copyFileSync(`${from}/weights.bin`, 'src/data/ml/wolChampion.bin')
writeFileSync('src/data/ml/wolChampion.json', JSON.stringify({ run, name, iteration: m.iteration, featureVersion: m.featureVersion, cardHash: m.cardHash, weightsSha: m.weightsSha, masterElo: Math.round(m.master.elo) }, null, 2) + '\n')
console.log(`shipped ${run} ${name}`)
