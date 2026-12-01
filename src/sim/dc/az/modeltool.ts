// War of Light "az" (docs/az.md, S7): the two things only the TypeScript side can do to a model directory (model.ts),
// for the trainer that takes it up. Bundle, then run:
//   npx esbuild src/sim/dc/az/modeltool.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/model.mjs --log-level=warning
//   node A:/claude-work/az/bundle/model.mjs fresh --out <dir> [--seed 1]    a model with random weights (a run from nothing:
//                                                                          initial weights are made here only); it refuses
//                                                                          a directory that already holds weights
//   node A:/claude-work/az/bundle/model.mjs warm --model <dir>              take a saved model up under the code as it is
//                                                                          (warmStart: cards.bin and the manifest written
//                                                                          again, the weights left); before Python loads it
//                                                                          after a card, rules, engine, cap or side-scale
//                                                                          change
// Both take [--turn-cap 200] [--move-cap 6000], the caps the actors will run with (without them, the code's own).
// Each prints a line of JSON. Never writes to sim-out/. Sim and training only: the app never loads az.
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { randomWeights } from '../../../utils/dc/az/net'
import { azManifest, warmStart, writeModel, type Under } from './model'

const argv = process.argv.slice(2)
const arg = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }

function dirOf(k: string): string {
  const v = arg(k)
  if (!v) throw new Error(`az model: --${k} <dir> is needed`)
  const dir = resolve(v)
  if (/[\\/]sim-out([\\/]|$)/i.test(dir)) throw new Error('az model: sim-out/ belongs to the old training runs')
  return dir
}

/** The caps given, if any (azManifest has the code's own for the rest). */
function capsGiven(): Partial<Under> {
  const out: Partial<Under> = {}
  for (const [flag, key] of [['turn-cap', 'turnCap'], ['move-cap', 'moveCap']] as const) {
    if (!argv.includes(`--${flag}`)) continue
    const v = Number(arg(flag))
    if (!Number.isSafeInteger(v) || v < 1) throw new Error(`az model: --${flag} is a whole number above 0`)
    out[key] = v
  }
  return out
}

function main() {
  const what = argv[0]
  if (what !== 'fresh' && what !== 'warm') throw new Error('az model: fresh --out <dir> [--seed <n>] | warm --model <dir>; both [--turn-cap <n>] [--move-cap <n>]')
  const m = azManifest(capsGiven())
  const said = { cardHash: m.cardHash, rulesHash: m.rulesHash, engineHash: m.engineHash, sideScale: m.sideScale, turnCap: m.turnCap, moveCap: m.moveCap }
  if (what === 'fresh') {
    const out = dirOf('out')
    const seed = Number(arg('seed') ?? 1)
    if (!Number.isSafeInteger(seed)) throw new Error('az model: --seed is a whole number')
    if (existsSync(join(out, 'weights.bin'))) throw new Error(`az model: ${out} already holds a model`)
    writeModel(out, randomWeights(seed), m)
    console.log(JSON.stringify({ made: out, seed, params: m.params, ...said }))
  } else {
    const model = dirOf('model')
    const { changed } = warmStart(model, 'weights.bin', m)
    console.log(JSON.stringify({ warmed: model, changed, ...said }))
  }
}

main()
