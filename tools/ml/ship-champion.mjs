// Put a self-play champion into the app (docs/ml.md, "The champion in the app"): copy its weights and say which it is.
//   node tools/ml/ship-champion.mjs ppo2 c004
//   node tools/ml/ship-champion.mjs ppo4 c000 --weights <patched.bin>
//   node tools/ml/ship-champion.mjs ppo7b c011 --slot wolb --label G11   (Emerald Dawn's slot, decision 655)
// --weights ships that file as the champion's weights: a version 3 champion brought to version 4 by ml/wolml/surgery.py
// (it plays the same, which src/utils/dc/ml/ml.test.ts proves of the shipped file).
// --slot wolb writes wolbChampion.{bin,json} (Emerald Dawn) instead of War of Light's wolChampion.
// Only with the user's yes (#362; Emerald Dawn's: "push new champs when they come in", 2026-12-15). Commit both files;
// src/utils/dc/ml/champion.test.ts checks they fit the code.
import { createHash } from 'crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'

const args = process.argv.slice(2)
const flag = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1] ?? '' }
const patched = flag('--weights')
const slot = flag('--slot') ?? 'wol'
const label = flag('--label')
const [run, name] = args
if (!run || !name || patched === '' || !['wol', 'wolb'].includes(slot)) { console.error('usage: node tools/ml/ship-champion.mjs <run> <champion> [--weights <patched.bin>] [--slot wol|wolb] [--label G11]'); process.exit(1) }
const from = `sim-out/ml/${run}/champions/${name}`
const m = JSON.parse(readFileSync(`${from}/manifest.json`, 'utf8'))
const weights = readFileSync(patched ?? `${from}/weights.bin`)
const sha = createHash('sha256').update(weights).digest('hex').slice(0, 16)
mkdirSync('src/data/ml', { recursive: true })
writeFileSync(`src/data/ml/${slot}Champion.bin`, weights)
writeFileSync(`src/data/ml/${slot}Champion.json`, JSON.stringify({
  run, name, ...(label ? { label } : {}), iteration: m.iteration, featureVersion: patched ? 4 : m.featureVersion,
  ...(patched ? { surgery: 'v3→v4 new inputs zeroed' } : {}),
  cardHash: m.cardHash, weightsSha: patched ? sha : m.weightsSha, masterElo: Math.round(m.master.elo),
}, null, 2) + '\n')
console.log(`shipped ${run} ${name}${label ? ` (${label})` : ''} to ${slot}Champion${patched ? ` (weights from ${patched}, sha ${sha})` : ''}`)
