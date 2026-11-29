// Bring the tapes of games played against the War of Light Champion down for the trainer (docs/ml.md "Learning from the
// user's games"): reads /wolTapes with the signed-in Firebase CLI (read only; nothing in the database is changed) and
// merges it into <root>/sim-out/ml/tapes/tapes.json, by id. A tape already there stays. The caretaker runs it daily.
//   node tools/ml/fetch-tapes.mjs --root <folder that holds sim-out>
//   node tools/ml/fetch-tapes.mjs --root <dir> --from <export.json>    merge a file instead; asks nothing of Firebase
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1] ?? null }
const root = option('--root'), from = option('--from')
if (!root || (args.includes('--from') && !from)) { console.error('usage: node tools/ml/fetch-tapes.mjs --root <dir> [--from <export.json>]'); process.exit(1) }

const folder = path.resolve(root, 'sim-out', 'ml', 'tapes')
const file = path.join(folder, 'tapes.json')
mkdirSync(folder, { recursive: true })

function fetched() {
  if (from) return JSON.parse(readFileSync(path.resolve(from), 'utf8'))
  const tmp = path.join(folder, 'fetched.json')
  rmSync(tmp, { force: true })
  // (the CLI is a .cmd file, so it needs a shell; every word here is fixed but the path, which is quoted)
  execSync(`firebase database:get /wolTapes --project clocktower-host --non-interactive --output "${tmp}"`, { stdio: ['ignore', 'ignore', 'pipe'], timeout: 240_000, windowsHide: true })
  const got = JSON.parse(readFileSync(tmp, 'utf8'))
  rmSync(tmp, { force: true })
  return got
}

// no tapes yet reads as null
const got = fetched() ?? {}
// a tapes.json that can't be read stops here rather than being written over
const have = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
let added = 0
for (const [id, tape] of Object.entries(got)) {
  if (!tape || typeof tape.t !== 'string' || Object.hasOwn(have, id)) continue
  have[id] = { v: tape.v, at: tape.at, t: tape.t }
  added += 1
}
writeFileSync(`${file}.tmp`, JSON.stringify(have))
renameSync(`${file}.tmp`, file)
console.log(`tapes: ${added} new, ${Object.keys(have).length} in all (${file})`)
