// How often the app's champion wins with each hero (War of Light's commanders, or the base set's heroes), 2 to 5 players,
// every seat that champion: what the Champion hints show in the draft (src/data/ml/wolDraft.json, baseDraft.json). Run
// from the repo root after shipping a champion or patching cards:
//   node tools/ml/draft-table.mjs [seats per hero per player count, default 2000] [workers, default 18] [wol|base] [--keep]
// --keep leaves the games' rows (with play detail) in sim-out/draft/<set>-rows.jsonl for tools/ml/hero-report.ts.
import { execFileSync } from 'child_process'
import { createReadStream, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { createInterface } from 'readline'

const seats = Number(process.argv[2] ?? 2000)
const workers = process.argv[3] ?? '18'
const SET = process.argv[4] === 'base' ? 'base' : 'wol'
const KEEP = process.argv.includes('--keep')
const shipped = JSON.parse(readFileSync(`src/data/ml/${SET}Champion.json`, 'utf8'))
const COUNTS = [2, 3, 4, 5]
const HEROES = SET === 'base' ? 7 : 12
const games = COUNTS.map(n => Math.ceil((seats * HEROES) / n / 10) * 10)

mkdirSync('sim-out/draft', { recursive: true })
const bundle = 'sim-out/draft/ml.mjs'
execFileSync('npx', ['esbuild', 'src/sim/dc/ml/cli.ts', '--bundle', '--platform=node', '--format=esm', `--outfile=${bundle}`, '--log-level=warning'], { stdio: 'inherit', shell: true })
const net = name => `net:src/data/ml/${SET}Champion.bin,as=${name}`
const rows = `sim-out/draft/${SET}-rows.jsonl`
execFileSync('node', [bundle, 'eval', '--cand', net('cand'), '--vs', net('field'), '--players', COUNTS.join(','), '--games', games.join(','), '--seed', '8181', '--workers', workers, '--rows', rows, '--set', SET, ...(KEEP ? ['--detail', '2'] : [])], { stdio: 'inherit' })

const sums = {}
const played = {}
let issues = 0
for await (const line of createInterface({ input: createReadStream(rows), crlfDelay: Infinity })) {
  if (!line) continue
  const r = JSON.parse(line)
  if (r.issue) { issues += 1; continue }
  played[r.n] = (played[r.n] ?? 0) + 1
  for (const s of r.s) {
    const c = ((sums[r.n] ??= {})[s.h] ??= { n: 0, w: 0 })
    c.n += 1
    c.w += s.w
  }
}
const rates = Object.fromEntries(COUNTS.map(n => [n, Object.fromEntries(Object.entries(sums[n]).sort(([a], [b]) => a.localeCompare(b)).map(([id, c]) => [id, Math.round((1000 * c.w) / c.n) / 1000]))]))
writeFileSync(`src/data/ml/${SET}Draft.json`, JSON.stringify({ run: shipped.run, name: shipped.name, weightsSha: shipped.weightsSha, cardHash: shipped.cardHash, seatsPerCell: seats, games: played, rates }, null, 2) + '\n')
if (!KEEP) rmSync(rows)
console.log(`wrote src/data/ml/${SET}Draft.json (${issues} games with a problem left out)`)
