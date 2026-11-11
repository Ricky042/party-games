// What changed in a game's card data between two commits: new, gone, and changed cards, each change classed as a
// buff, a nerf, mixed or a reword. The raw material for patch notes (.claude/skills/patch-notes).
//
//   node tools/patch-notes/diff.mjs --from <rev> [--to <rev>] --modules src/data/dcWolCards.ts[,more] [--out file.json]
//
// --to defaults to the working tree. Every exported array (or single object) of records with an `id` and a `name` is
// compared, keyed by id. Numbers: a lower `cost` is a buff, any other number going up is a buff. Text and effect-data
// changes are reported old → new for a person to judge (verdict "reword" unless numbers decide it).
import { createServer } from 'vite'
import { execSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../..')
const arg = name => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : undefined }
const from = arg('from'), to = arg('to'), out = arg('out')
const modules = (arg('modules') || '').split(',').map(s => s.trim()).filter(Boolean)
if (!from || !modules.length) { console.error('usage: --from <rev> [--to <rev>] --modules a.ts,b.ts [--out f.json]'); process.exit(1) }

const LOWER_IS_BETTER = new Set(['cost'])
const IGNORE = new Set(['id'])

function snapshot(rev) {
  if (!rev) return repo
  const dir = mkdtempSync(path.join(process.env.PN_TMP || tmpdir(), 'pn-'))
  execSync(`git archive --format=tar ${rev} src | tar -x -C "${dir.replace(/\\/g, '/')}"`, { cwd: repo, shell: 'bash' })
  return dir
}

async function load(root) {
  const s = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
  const cards = new Map()
  try {
    for (const m of modules) {
      let mod
      try { mod = await s.ssrLoadModule('/' + m.replace(/\\/g, '/')) } catch { continue } // the file didn't exist then
      for (const [exp, v] of Object.entries(mod)) {
        for (const c of Array.isArray(v) ? v : [v]) {
          if (c && typeof c === 'object' && typeof c.id === 'string' && typeof c.name === 'string' && !cards.has(c.id)) cards.set(c.id, { ...c, _set: path.basename(m).replace(/\.ts$/, ''), _list: exp })
        }
      }
    }
  } finally { await s.close() }
  return cards
}

const short = v => (typeof v === 'string' ? v : JSON.stringify(v))
function compare(a, b) {
  const fields = {}; let up = 0, down = 0, other = false
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (IGNORE.has(k) || k.startsWith('_')) continue
    const x = a[k], y = b[k]
    if (JSON.stringify(x) === JSON.stringify(y)) continue
    fields[k] = [x ?? null, y ?? null]
    if (typeof x === 'number' && typeof y === 'number') {
      const better = LOWER_IS_BETTER.has(k) ? y < x : y > x
      better ? up++ : down++
    } else other = true
  }
  if (!Object.keys(fields).length) return null
  const verdict = up && !down ? (other ? 'buff?' : 'buff') : down && !up ? (other ? 'nerf?' : 'nerf') : up && down ? 'mixed' : 'reword'
  return { fields, verdict }
}

const oldRoot = snapshot(from), newRoot = snapshot(to)
try {
  const [before, after] = [await load(oldRoot), await load(newRoot)]
  const added = [], removed = [], changed = []
  for (const [id, c] of after) {
    const o = before.get(id)
    if (!o) { added.push({ id, name: c.name, set: c._set, list: c._list, cost: c.cost, text: c.text }); continue }
    const d = compare(o, c)
    if (d) changed.push({ id, name: c.name, set: c._set, list: c._list, ...d })
  }
  for (const [id, c] of before) if (!after.has(id)) removed.push({ id, name: c.name, set: c._set, list: c._list })
  const result = { from, to: to || 'working tree', modules, counts: { added: added.length, removed: removed.length, changed: changed.length, buffs: changed.filter(c => c.verdict.startsWith('buff')).length, nerfs: changed.filter(c => c.verdict.startsWith('nerf')).length }, added, removed, changed }
  if (out) writeFileSync(out, JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result.counts))
  for (const c of changed.slice(0, Number(arg('show') ?? 8))) console.log(c.verdict.padEnd(6), c.name, Object.entries(c.fields).map(([k, [x, y]]) => `${k}: ${short(x).slice(0, 40)} → ${short(y).slice(0, 40)}`).join(' | '))
} finally {
  for (const r of [oldRoot, newRoot]) if (r !== repo) rmSync(r, { recursive: true, force: true })
}
